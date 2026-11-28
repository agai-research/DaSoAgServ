"""Integrity audit of the processed data: counts, missing values, duplicates,
ranges and domain split. Writes results/data_audit.csv."""
import os
import pandas as pd

P = os.path.join(os.path.dirname(__file__), "processed")
R = os.path.join(os.path.dirname(__file__), "..", "results")
rows = []


def add(name, df, unit, date=None, note=""):
    r = dict(dataset=name, rows=len(df), units=df[unit].nunique() if unit in df else None,
             duplicate_rows=int(df.duplicated().sum()),
             missing_cells_pct=round(100 * df.isna().mean().mean(), 2),
             note=note)
    if date and date in df:
        d = pd.to_datetime(df[date])
        r["first_date"], r["last_date"] = str(d.min().date()), str(d.max().date())
    rows.append(r)


st = pd.read_csv(f"{P}/eicu_stays.csv.gz")
add("eICU stays d2", st[st.domain == "d2"], "unit", note=f"hospitals={st[st.domain=='d2'].hospitalid.nunique()}")
add("eICU stays d3", st[st.domain == "d3"], "unit", note=f"hospitals={st[st.domain=='d3'].hospitalid.nunique()}; region Unknown={int((st.region=='Unknown').sum())} stays (assigned to d3)")
miss = st[["age_n", "apachescore", "lactate", "los_days"]].isna().mean().mul(100).round(1).to_dict()
rows.append(dict(dataset="eICU missing values (%)", rows=len(st), note=str(miss)))
t = pd.read_csv(f"{P}/synthea_covid_tests.csv.gz")
add("Synthea tests d4", t, "unit", "date", note=f"positivity={t.positive.mean():.3f}; tests/person max={t.groupby('unit').size().max()}")
tr = pd.read_csv(f"{P}/mobility_trips.csv.gz")
add("Mobility trips d5 (synthetic expansion)", tr, "unit", "date", note=f"origins={tr.origin.nunique()}; trips/device mean={tr.groupby('unit').size().mean():.2f}")
mr = pd.read_csv(f"{P}/mobility_regions.csv.gz")
add("Mobility regions (Google, real)", mr, "region", "date", note=f"transit missing={mr.transit.isna().mean()*100:.1f}%")
sk = pd.read_csv(f"{P}/supplier_stock.csv.gz")
add("Supplier stock d6 (synthetic)", sk, "unit", "date")
pc = pd.read_csv(f"{P}/public_cases.csv.gz")
add("JHU cases d1 (real)", pc, "Unnamed: 0" if "Unnamed: 0" in pc else pc.columns[0])
import json
b = json.load(open(f"{P}/bird_minidev.json"))
bd = pd.DataFrame(b)
rows.append(dict(dataset="BIRD Mini-Dev", rows=len(bd), units=bd.db_id.nunique(), note=str(bd.difficulty.value_counts().to_dict())))
out = pd.DataFrame(rows)
out.to_csv(f"{R}/data_audit.csv", index=False)
print(out.to_string())
