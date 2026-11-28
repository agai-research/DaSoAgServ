"""Builds the processed data of the six domains of the running example.

Sources (all downloaded from GitHub mirrors, the only network reachable from
the execution environment; see data/README.md):
  d2, d3  eICU Collaborative Research Database Demo v2.0.1 (ODbL), 2,520 ICU
          stays from 20 hospitals, split by US census region into two networks.
  d4      Synthea COVID-19 10k synthetic patients (Apache 2.0): SARS-CoV-2 tests.
  d5      Google COVID-19 Community Mobility Reports (France, Belgium),
          expanded into device-level trip records (calibrated synthetic).
  d6      supplier stock levels (synthetic).
  d1      public reference series: JHU CSSE confirmed cases (CC BY 4.0).
  BIRD Mini-Dev questions (CC BY-NC 4.0): 500 SQL goals with schemas.
"""
from __future__ import annotations
import io, json, os, re, sys, zipfile
import numpy as np
import pandas as pd

RAW = os.path.join(os.path.dirname(__file__), "raw")
OUT = os.path.join(os.path.dirname(__file__), "processed")
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(2026)


def eicu():
    p = pd.read_csv(f"{RAW}/eicu_demo/patient.csv")
    h = pd.read_csv(f"{RAW}/eicu_demo/hospital.csv")
    ap = pd.read_csv(f"{RAW}/eicu_demo/apachepatientresult.csv")
    lab = pd.read_csv(f"{RAW}/eicu_demo/lab.csv", usecols=["patientunitstayid", "labname", "labresult", "labresultoffset"])
    note = pd.read_csv(f"{RAW}/eicu_demo/note.csv", usecols=["patientunitstayid", "notetype", "notetext"])
    p["age_n"] = pd.to_numeric(p["age"].replace("> 89", "90"), errors="coerce")
    p["los_days"] = p["unitdischargeoffset"] / 1440.0
    # unknown discharge status (28 stays) is kept as missing, not coded as survival
    p["died"] = np.where(p["hospitaldischargestatus"].isna(), np.nan, (p["hospitaldischargestatus"] == "Expired").astype(float))
    ap = ap[ap["apacheversion"] == "IV"].groupby("patientunitstayid")[["apachescore", "predictedhospitalmortality"]].first()
    lact = lab[lab["labname"] == "lactate"].groupby("patientunitstayid")["labresult"].mean().rename("lactate")
    df = p.merge(h, on="hospitalid", how="left").join(ap, on="patientunitstayid").join(lact, on="patientunitstayid")
    df["region"] = df["region"].fillna("Unknown")
    df["network"] = np.where(df["region"].isin(["Midwest", "Northeast"]), "A", "B")
    df["domain"] = np.where(df["network"] == "A", "d2", "d3")
    df["unit"] = df["uniquepid"]
    df["record_id"] = df["patientunitstayid"]
    cols = ["record_id", "unit", "domain", "network", "hospitalid", "region", "numbedscategory", "teachingstatus",
            "gender", "age_n", "unittype", "unitadmitsource", "los_days", "died", "apachescore",
            "predictedhospitalmortality", "lactate", "hospitaldischargeyear"]
    df = df[cols]
    df.to_csv(f"{OUT}/eicu_stays.csv.gz", index=False)
    note = note.rename(columns={"patientunitstayid": "record_id"})
    note.to_csv(f"{OUT}/eicu_notes.csv.gz", index=False)
    print("eICU stays", df.shape, df["domain"].value_counts().to_dict(), "hospitals", df["hospitalid"].nunique())


def synthea():
    z = zipfile.ZipFile(f"{RAW}/synthea_covid10k.zip")
    base = "10k_synthea_covid19_csv/"
    pats = pd.read_csv(z.open(base + "patients.csv"), usecols=["Id", "BIRTHDATE", "GENDER", "CITY", "COUNTY"])
    keep = []
    for ch in pd.read_csv(z.open(base + "observations.csv"), usecols=["DATE", "PATIENT", "CODE", "DESCRIPTION", "VALUE"],
                          chunksize=400_000, dtype=str):
        keep.append(ch[ch["CODE"] == "94531-1"])
    obs = pd.concat(keep)
    obs["date"] = pd.to_datetime(obs["DATE"]).dt.tz_localize(None).dt.normalize()
    obs["positive"] = obs["VALUE"].str.contains("Detected", case=False) & ~obs["VALUE"].str.contains("Not", case=False)
    obs = obs.merge(pats, left_on="PATIENT", right_on="Id", how="left")
    t = pd.DataFrame({"record_id": np.arange(len(obs)), "unit": obs["PATIENT"].values, "date": obs["date"].values,
                      "county": obs["COUNTY"].values, "city": obs["CITY"].values, "gender": obs["GENDER"].values,
                      "positive": obs["positive"].astype(int).values, "domain": "d4"})
    t.to_csv(f"{OUT}/synthea_covid_tests.csv.gz", index=False)
    pats.to_csv(f"{OUT}/synthea_patients.csv.gz", index=False)
    print("Synthea tests", t.shape, "positivity", round(t["positive"].mean(), 3), "counties", t["county"].nunique(),
          "dates", t["date"].min(), t["date"].max())


def mobility():
    z = zipfile.ZipFile(f"{RAW}/mob_europe.zip")
    rows = []
    for ch in pd.read_csv(z.open("mobility_report_europe.csv"), chunksize=300_000, low_memory=False):
        ch = ch[ch["country"].isin(["France", "Belgium"]) & (ch["sub region 1"] != "Total") & (ch["sub region 2"] == "Total")]
        rows.append(ch)
    m = pd.concat(rows).rename(columns={"sub region 1": "region", "transit stations": "transit",
                                        "retail and recreation": "retail", "workplaces": "work"})
    m["date"] = pd.to_datetime(m["date"])
    m = m[(m["date"] >= "2020-03-01") & (m["date"] <= "2020-06-30")]
    m = m[["country", "region", "date", "retail", "transit", "work"]]
    m.to_csv(f"{OUT}/mobility_regions.csv.gz", index=False)
    # device-level cross-border trip records calibrated on the transit index (synthetic expansion)
    fr = sorted(m.loc[m["country"] == "France", "region"].unique())[:6]
    be = sorted(m.loc[m["country"] == "Belgium", "region"].unique())[:3]
    sub = m[m["region"].isin(fr + be)]
    trips = []
    for _, r in sub.iterrows():
        idx = 1 + (0 if pd.isna(r["transit"]) else r["transit"]) / 100.0
        n = rng.poisson(max(0.05, idx) * 40)
        if n:
            trips.append(pd.DataFrame({"unit": rng.integers(0, 20000, n), "date": r["date"], "origin": r["region"],
                                       "country": r["country"], "dest": rng.choice(be if r["country"] == "France" else fr, n)}))
    tr = pd.concat(trips, ignore_index=True)
    tr["record_id"] = np.arange(len(tr)); tr["domain"] = "d5"
    tr.to_csv(f"{OUT}/mobility_trips.csv.gz", index=False)
    print("mobility regions", m.shape, "regions", m["region"].nunique(), "trips", tr.shape)


def supplier():
    rng = np.random.default_rng(2026)          # own generator: result independent of the order of the steps
    items = ["ventilator", "oxygen_concentrator", "icu_bed_kit", "ppe_box", "infusion_pump"]
    sites = [f"warehouse_{i}" for i in range(8)]
    days = pd.date_range("2020-03-01", "2020-06-30")
    recs = []
    for s in sites:
        for it in items:
            level = rng.integers(50, 300)
            for d in days:
                level = max(0, level + int(rng.normal(-2, 12)))
                recs.append((s, it, d, level))
    df = pd.DataFrame(recs, columns=["site", "item", "date", "stock"])
    df["unit"] = df["site"]; df["record_id"] = np.arange(len(df)); df["domain"] = "d6"
    df.to_csv(f"{OUT}/supplier_stock.csv.gz", index=False)
    print("supplier", df.shape)


def public_reference():
    j = pd.read_csv(f"{RAW}/jhu_confirmed_global.csv")
    j = j[j["Country/Region"].isin(["France", "Belgium"]) & j["Province/State"].isna()]
    s = j.drop(columns=["Province/State", "Lat", "Long"]).set_index("Country/Region").T
    s.index = pd.to_datetime(s.index, format="%m/%d/%y")
    s = s.diff().clip(lower=0).loc["2020-03-01":"2020-06-30"]
    s.to_csv(f"{OUT}/public_cases.csv.gz")
    print("public cases", s.shape)


def bird():
    qs = [json.loads(l) for l in open(f"{RAW}/bird_mini_dev_prompt.jsonl")]
    out = []
    for q in qs:
        tabs = []
        for line in q["schema"].splitlines():
            line = line.strip()
            if line.upper().startswith("CREATE TABLE"):
                tabs.append(line.split()[2].strip("`\"(").lower())
        out.append({"question_id": q["question_id"], "db_id": q["db_id"], "difficulty": q["difficulty"],
                    "question": q["question"], "sql": q["SQL"], "tables": tabs})
    json.dump(out, open(f"{OUT}/bird_minidev.json", "w"), indent=0)
    schemas = {}
    for q in qs:                                  # schema text and columns per database (for the LLM study X1)
        if q["db_id"] in schemas:
            continue
        cols = {}
        for t, body in re.findall(r"CREATE TABLE\s+`?(\w+)`?\s*\((.*?)\n\);", q["schema"], re.S):
            cs = []
            for line in body.splitlines():
                line = line.strip()
                m = re.match(r"`?([A-Za-z_][\w ]*?)`?\s+\w+", line)
                if m and not line.upper().startswith(("PRIMARY", "FOREIGN", "CONSTRAINT")):
                    cs.append(m.group(1))
            cols[t.lower()] = cs
        schemas[q["db_id"]] = {"text": q["schema"], "columns": cols}
    json.dump(schemas, open(f"{OUT}/bird_schemas.json", "w"))
    print("BIRD", len(out), "databases", len({o['db_id'] for o in out}))


if __name__ == "__main__":
    steps = sys.argv[1:] or ["eicu", "synthea", "mobility", "supplier", "public_reference", "bird"]
    for s in steps:
        globals()[s]()
