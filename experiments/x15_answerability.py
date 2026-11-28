"""X15 — Answerability map (Theorem 3; RQ2), without LLM.

Goals: the 500 BIRD Mini-Dev questions, classified from their reference SQL
for every partition of each database's tables into k domains (round-robin
rule, published in dsas/answerability.py). Errors and release sizes are
measured on the real data of the federation (eICU Demo, mobility trips).
"""
from __future__ import annotations
import itertools
import json
import math
import sys
from collections import Counter

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save, ROOT
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap

from dsas.answerability import classify, partition, answerable_by, linkage_lower_bound, theorem3b_bound
from dsas.example import load_tables

Q = json.load(open(f"{ROOT}/data/processed/bird_minidev.json"))
KS = [1, 2, 3, 4, 5, 6, 8, 99]
KLAB = {99: "one per\ntable"}
CLS = ["a", "c", "d", "r", "unparsed"]
CNAME = {"a": "(a) decomposable aggregate", "c": "(c) holistic aggregate", "d": "(d) cross-domain linkage",
         "r": "record-level answer", "unparsed": "not parsed"}


def part_classify():
    rows = []
    for q, k in itertools.product(Q, KS):
        part = partition(q["tables"], k)
        cls, feats = classify(q["sql"], part)
        rows.append(dict(qid=q["question_id"], db=q["db_id"], difficulty=q["difficulty"], k=k, cls=cls,
                         domains_used=feats.get("domains", 0), tables_used=feats.get("tables", 0)))
    pd.DataFrame(rows).to_csv(f"{RES}/x15_classes.csv", index=False)
    df = pd.DataFrame(rows)
    ex = []
    for c in CLS[:4]:
        sub = df[(df.k == 99) & (df.cls == c)].head(2)
        for _, r in sub.iterrows():
            q = next(x for x in Q if x["question_id"] == r.qid)
            ex.append(dict(cls=CNAME[c], db=q["db_id"], question=q["question"][:110], sql=q["sql"][:120]))
    pd.DataFrame(ex).to_csv(f"{RES}/x15_table_examples.csv", index=False)
    print(df[df.k == 99].cls.value_counts())


def part_errors():
    """Cross-domain total (sum of per-domain counts): measured error vs Theorem 3(b)."""
    st = pd.concat([load_tables()["d2"]["stays"], load_tables()["d3"]["stays"]])
    hosp = sorted(st.hospitalid.unique())
    rows = []
    rng = np.random.default_rng(7)
    for n, eps in itertools.product([2, 4, 8, 16, 32, 64], [0.25, 1.0, 4.0]):
        groups = np.array_split(np.array(hosp), n)
        true = [int(st[st.hospitalid.isin(g)].unit.nunique()) for g in groups]
        errs = []
        for _ in range(400):
            noisy = [t + rng.laplace(0, 1 / eps) for t in true]
            errs.append(abs(sum(noisy) - sum(true)))
        rows.append(dict(n=n, eps=eps, measured=float(np.mean(errs)),
                         bound=theorem3b_bound(1.0, [1] * n, [1.0] * n, [eps] * n)))
    pd.DataFrame(rows).to_csv(f"{RES}/x15_errors.csv", index=False)
    # linkage across two domains (Theorem 3(d)): optimal test on a noisy membership indicator
    rows = []
    for eps in [0.1, 0.25, 0.5, 1, 1.5, 2, 3, 4, 6]:
        x0 = rng.laplace(0, 1 / eps, 20000); x1 = 1 + rng.laplace(0, 1 / eps, 20000)
        err = 0.5 * (np.mean(x0 > 0.5) + np.mean(x1 <= 0.5))
        rows.append(dict(eps=eps, empirical=err, bound=linkage_lower_bound(eps)))
    pd.DataFrame(rows).to_csv(f"{RES}/x15_linkage.csv", index=False)
    # release size of the importation estimate vs data volume (independent of the number of events)
    tr = load_tables()["d5"]["trips"]
    rows = []
    for frac in [0.001, 0.003, 0.01, 0.03, 0.1, 0.3, 1.0]:
        sub = tr.sample(frac=frac, random_state=1)
        for days in [10]:
            cells = sub.origin.nunique() * sub.dest.nunique() * days
            rows.append(dict(records=len(sub), cells_released=int(tr.origin.nunique() * tr.dest.nunique() * days),
                             raw_bytes=len(sub) * 48))
    big = [dict(records=int(1e5 * 10 ** i), cells_released=rows[-1]["cells_released"], raw_bytes=int(1e5 * 10 ** i) * 48)
           for i in range(1, 4)]
    pd.DataFrame(rows + big).to_csv(f"{RES}/x15_release_size.csv", index=False)
    print("errors done")


def part_robust():
    """Sensitivity of the class shares to the partition rule: round-robin (published rule)
    versus 20 random assignments of the tables to k domains."""
    import random, zlib
    rows = []
    for k in [2, 3, 4, 6]:
        for rule in ["round-robin"] + [f"random-{i}" for i in range(20)]:
            cnt = Counter()
            for q in Q:
                if rule == "round-robin":
                    part = partition(q["tables"], k)
                else:
                    rnd = random.Random(zlib.crc32(f"{rule}|{q['db_id']}".encode()))   # deterministic across runs
                    part = {t: rnd.randrange(k) for t in q["tables"]}
                cnt[classify(q["sql"], part)[0]] += 1
            rows.append(dict(k=k, rule=rule, **{c: 100 * cnt[c] / len(Q) for c in ["a", "c", "d", "r"]}))
    df = pd.DataFrame(rows); df.to_csv(f"{RES}/x15_robust.csv", index=False)
    rr = df[df.rule == "round-robin"].set_index("k"); rnd = df[df.rule != "round-robin"].groupby("k")
    tab = pd.DataFrame({f"{c} round-robin": rr[c] for c in ["a", "d"]})
    for c in ["a", "d"]:
        tab[f"{c} random (mean ± sd)"] = [f"{m:.1f} ± {s:.1f}" for m, s in zip(rnd[c].mean(), rnd[c].std())]
    tab.round(1).to_csv(f"{RES}/x15_table_robust.csv"); print(tab)


def plot():
    style()
    df = pd.read_csv(f"{RES}/x15_classes.csv"); er = pd.read_csv(f"{RES}/x15_errors.csv")
    lk = pd.read_csv(f"{RES}/x15_linkage.csv"); rsz = pd.read_csv(f"{RES}/x15_release_size.csv")
    cc = {"a": "#1f4e9c", "c": "#6baed6", "d": "#e07b00", "r": "#bdbdbd", "unparsed": "#f0f0f0"}
    fig, axs = plt.subplots(2, 4, figsize=(17.5, 7.8))
    ax = axs[0, 0]
    bottom = np.zeros(len(KS))
    for c in CLS:
        v = np.array([(df[(df.k == k)].cls == c).mean() * 100 for k in KS])
        ax.bar(range(len(KS)), v, bottom=bottom, color=cc[c], label=CNAME[c], edgecolor="white", lw=0.5)
        bottom += v
    ax.set_xticks(range(len(KS))); ax.set_xticklabels([KLAB.get(k, str(k)) for k in KS], fontsize=7)
    ax.set_xlabel("Domains per database k"); ax.set_ylabel("Questions (%)"); ax.legend(fontsize=6.5, loc="upper right", frameon=True, framealpha=0.95)
    panel(ax, "a", "Answerability classes (500 goals)")
    ax = axs[0, 1]
    systems = ["B1", "B3", "DSAS", "DSAS+joint"]
    sc = {"B1": COLORS["B1"], "B3": COLORS["B3"], "DSAS": COLORS["DSAS"], "DSAS+joint": "#6baed6"}
    for s in systems:
        y = [df[df.k == k].cls.apply(lambda c: c != "unparsed" and answerable_by(s, c)).mean() * 100 for k in KS]
        ax.plot(range(len(KS)), y, marker="o", color=sc[s], label={"DSAS+joint": "DSAS + joint gate"}.get(s, LABELS.get(s, s)))
    ax.set_xticks(range(len(KS))); ax.set_xticklabels([KLAB.get(k, str(k)) for k in KS], fontsize=7)
    ax.set_xlabel("Domains per database k"); ax.set_ylabel("Goals answerable without moving raw records (%)")
    ax.text(0.5, 0.62, "derived from the classes of (a);\nCLake answers everything by moving all records", transform=ax.transAxes, fontsize=6.5, color="grey", ha="center")
    ax.legend(fontsize=7, loc="upper right", bbox_to_anchor=(1.0, 0.92), frameon=True, framealpha=0.95); panel(ax, "b", "What each approach can answer")
    ax = axs[0, 2]
    k99 = df[df.k == 99]
    diffs = ["simple", "moderate", "challenging"]; w = 0.2
    for i, s in enumerate(systems):
        v = [k99[k99.difficulty == d].cls.apply(lambda c: c != "unparsed" and answerable_by(s, c)).mean() * 100 for d in diffs]
        ax.bar(np.arange(3) + (i - 1.5) * w, v, w, color=sc[s], label={"DSAS+joint": "DSAS + joint gate"}.get(s, LABELS.get(s, s)))
    ax.set_xticks(range(3)); ax.set_xticklabels([f"{d}\n(n={int((k99.difficulty == d).sum())})" for d in diffs])
    ax.set_ylabel("Answerable goals (%)"); ax.set_xlabel("BIRD difficulty (one table per domain)")
    ax.legend(fontsize=7, ncol=2); panel(ax, "c", "Answerability by difficulty")
    ax = axs[0, 3]
    dbs = sorted(df.db.unique())
    mat = np.array([[(k99[k99.db == d].cls == c).mean() * 100 for c in CLS[:4]] for d in dbs])
    cmap = LinearSegmentedColormap.from_list("b", ["#ffffff", "#1f4e9c"])
    im = ax.imshow(mat, aspect="auto", cmap=cmap, vmin=0, vmax=100)
    ax.set_xticks(range(4)); ax.set_xticklabels(["(a)", "(c)", "(d)", "record"]); ax.set_yticks(range(len(dbs)))
    ax.set_yticklabels([d.replace("_", " ")[:22] for d in dbs], fontsize=6.5); ax.grid(False)
    for i in range(len(dbs)):
        for j in range(4):
            ax.text(j, i, f"{mat[i, j]:.0f}", ha="center", va="center", fontsize=6.5, color="white" if mat[i, j] > 55 else "black")
    fig.colorbar(im, ax=ax, fraction=0.04, label="Questions of the database (%)")
    panel(ax, "d", "Classes per database")
    ax = axs[1, 0]
    data = []
    for k in KS:
        sub = df[df.k == k]
        data.append([sub[sub.db == d].cls.apply(lambda c: answerable_by("DSAS", c) if c != "unparsed" else False).mean() * 100 for d in dbs])
    bp = ax.boxplot(data, positions=range(len(KS)), widths=0.6, patch_artist=True)
    for p in bp["boxes"]:
        p.set_facecolor(COLORS["DSAS"]); p.set_alpha(0.45)
    ax.set_xticks(range(len(KS))); ax.set_xticklabels([KLAB.get(k, str(k)) for k in KS], fontsize=7)
    ax.set_xlabel("Domains per database k"); ax.set_ylabel("Answerable by DSAS (%), per database")
    panel(ax, "e", "Spread across the 11 databases")
    ax = axs[1, 1]
    for i, eps in enumerate([0.25, 1.0, 4.0]):
        g = er[er.eps == eps]
        ax.plot(g.n, g.measured, marker="o", color=plt.get_cmap("viridis")(i / 2.5), label=f"measured, ε = {eps}")
        ax.plot(g.n, g.bound, ls="--", color=plt.get_cmap("viridis")(i / 2.5), lw=1)
    ax.set_xscale("log", base=2); ax.set_yscale("log"); ax.set_xlabel("Number of domains (eICU hospitals split)")
    ax.set_ylabel("Mean abs. error of the total ICU stays")
    ax.text(0.03, 0.93, "dashed: Theorem 3(b) bound Σ Δᵢ/εᵢ", transform=ax.transAxes, fontsize=7)
    ax.legend(fontsize=7, loc="lower right"); panel(ax, "f", "Case (b): noisy goal (simulated noise)")
    ax = axs[1, 2]
    ax.plot(lk.eps, lk.empirical * 100, marker="o", color=COLORS["DSAS"], label="best test on DP releases (simulated)")
    ax.plot(lk.eps, lk.bound * 100, ls="--", color="black", label="lower bound 1/(1+e^ε) (Th. 3(d))")
    ax.set_xlabel("Total budget spent on the link ε"); ax.set_ylabel("Linkage error probability (%)")
    ax.legend(fontsize=7); panel(ax, "g", "Case (d): linkage (simulation)")
    ax = axs[1, 3]
    ax.plot(rsz.records, rsz.cells_released, marker="o", color=COLORS["DSAS"], label="values released (10-day estimate)")
    ax.plot(rsz.records, rsz.records, marker="s", color=COLORS["B1"], ls="--", label="records moved by CLake")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("Trip records held by the mobility operator")
    ax.set_ylabel("Quantity sent outside the domain"); ax.legend(fontsize=7)
    ax.axvspan(1e5, 2e8, color="grey", alpha=0.08); ax.text(1.3e5, 3e1, "analytic\nextrapolation", fontsize=7, color="grey")
    panel(ax, "h", "Release size does not grow with data")
    fig.tight_layout(); save(fig, "x15_answerability")


if __name__ == "__main__":
    {"classify": part_classify, "errors": part_errors, "robust": part_robust, "plot": plot}[sys.argv[1]]()
