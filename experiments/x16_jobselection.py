"""X16 — The job-selection condition (Theorem 2, Definition 3(ii); RQ1), without LLM.

A scripted adaptive analyst replaces the planner of domain d2 (eICU Demo):
over R rounds it releases noisy histograms of the stays per (hospital, age
decile) cell, keeps the most populated half of the candidate cells, and
finally releases the mortality of the remaining cell.
  DSAS  the analyst selects the next job from gate outputs only;
  A2    the analyst selects it from the raw records (job-selection off);
the released values are DP in both cases, with the same total budget.
The privacy loss is audited on a worst-case unit (membership game, 95 % CI).
The second part runs a linear reconstruction attack against B3 (exact
answers behind DataSHIELD filters), DSAS (filters on), and DSAS without the
per-requester and cap filters.
"""
from __future__ import annotations
import itertools
import sys

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save
import matplotlib.pyplot as plt

from dsas.audit import eps_lower_bound, clopper_pearson
from dsas.example import load_tables

ST = load_tables()["d2"]["stays"].copy()
ST["age_dec"] = (ST["age_n"].fillna(60) // 10).clip(1, 9).astype(int)
ST["cell"] = ST["hospitalid"].astype(str) + "_" + ST["age_dec"].astype(str)
ST = ST[ST["died"].notna()]                                       # outcome known (28 stays have no discharge status)
ST = ST.groupby("unit").head(1).reset_index(drop=True)          # one stay per unit (unit-level neighbours)
CELLS = sorted(ST.cell.unique())


def run_analyst(df, eps_total, rounds, regime, rng):
    counts = df.groupby("cell").size().reindex(CELLS, fill_value=0).to_numpy(float)
    deaths = df.groupby("cell")["died"].sum().reindex(CELLS, fill_value=0).to_numpy(float)
    cand = np.arange(len(CELLS))
    e = eps_total / (rounds + 1)
    for _ in range(rounds):
        noisy = counts[cand] + rng.laplace(0, 1 / e, len(cand))       # histogram release (disjoint cells: Δ = 1)
        score = noisy if regime == "DSAS" else counts[cand]           # A2: selection from raw records
        keep = max(1, len(cand) // 2)
        cand = cand[np.argsort(-score, kind="stable")[:keep]]
    final = cand[0]
    out = deaths[final] + rng.laplace(0, 1 / e)
    return final, out, deaths[final]


def worst_case_unit(eps_total, rounds):
    rng = np.random.default_rng(0)
    ref, _, _ = run_analyst(ST, eps_total, rounds, "A2", rng)
    for i, u in enumerate(ST.unit):
        f, _, _ = run_analyst(ST[ST.unit != u], eps_total, rounds, "A2", rng)
        if f != ref:
            return u
    return ST.unit.iloc[0]


def audit(eps_total, rounds, regime, trials=1200, target=None):
    target = target if target is not None else worst_case_unit(eps_total, rounds)
    worlds = (ST[ST.unit != target], ST)
    rng = np.random.default_rng(int(eps_total * 100) + rounds)
    ref = run_analyst(ST, eps_total, rounds, "A2", rng)[0]
    stats, outs = [], []
    for w in worlds:
        s = []
        for _ in range(trials):
            f, o, _ = run_analyst(w, eps_total, rounds, regime, rng)
            s.append(1000.0 * (f == ref) + o)
        stats.append(np.array(s))
    return eps_lower_bound(stats[0], stats[1]), stats


def part_audit():
    rows = []
    for eps in [0.1, 0.25, 0.5, 1, 2, 4, 8]:
        tgt = worst_case_unit(eps, 6)
        for regime in ["DSAS", "A2"]:
            lb, _ = audit(eps, 6, regime, target=tgt)
            rows.append(dict(part="eps", eps=eps, rounds=6, regime=regime, audited=lb))
    for R in [2, 3, 4, 6, 8, 10]:
        tgt = worst_case_unit(1.0, R)
        for regime in ["DSAS", "A2"]:
            lb, _ = audit(1.0, R, regime, target=tgt)
            rows.append(dict(part="rounds", eps=1.0, rounds=R, regime=regime, audited=lb))
    pd.DataFrame(rows).to_csv(f"{RES}/x16_audit.csv", index=False); print("audit", len(rows))
    tgt = worst_case_unit(1.0, 6)
    for regime in ["DSAS", "A2"]:
        _, st = audit(1.0, 6, regime, target=tgt)
        np.save(f"{RES}/x16_stats_{regime}.npy", np.vstack(st))


def part_utility():
    """Utility of the analyst: error of the released count, and whether the selected
    cell is a largest cell (ties count as success; earlier versions compared with
    one particular tied cell, which under-counted DSAS successes)."""
    rows = []
    rng = np.random.default_rng(3)
    counts = ST.groupby("cell").size().reindex(CELLS, fill_value=0).to_numpy()
    cmax = counts.max()
    for eps, regime, rep in itertools.product([0.1, 0.25, 0.5, 1, 2, 4, 8], ["DSAS", "A2"], range(300)):
        f, o, t = run_analyst(ST, eps, 6, regime, rng)
        rows.append(dict(eps=eps, regime=regime, abs_err=abs(o - t), chose_true_max=int(counts[f] == cmax),
                         count_ratio=float(counts[f] / cmax)))
    pd.DataFrame(rows).to_csv(f"{RES}/x16_utility.csv", index=False); print("utility", len(rows), "ties at max:", int((counts == cmax).sum()))


def part_reconstruction():
    """Subset-sum queries on the death indicator of n units of one hospital network."""
    rng = np.random.default_rng(11)
    sub = ST.sample(120, random_state=5).reset_index(drop=True)
    secret = sub["died"].to_numpy(int)
    n = len(secret)
    rows = []
    for m, rep in itertools.product([15, 30, 60, 120, 240, 480], range(8)):
        Q = (rng.random((m, n)) < 0.5).astype(float)
        exact = Q @ secret
        # B3: every subset has >= 3 units, so each answer passes the filters and is exact
        ans = {"B3": exact.astype(float)}
        # DSAS: per-requester budget 1, cap 4, eps 0.5 per query -> at most 2 answers per requester;
        # the attacker uses 4 colluding requesters (cap reached), refused queries give no answer
        e_q, cap = 0.5, 4.0
        k = int(min(m, cap / e_q))
        a = exact[:k] + rng.laplace(0, 1 / e_q, k)
        ans["DSAS"] = (a, k)
        # DSAS without filters: every query answered with eps 0.5 (unbounded total)
        ans["no filters"] = exact + rng.laplace(0, 1 / e_q, m)
        for s in ["B3", "DSAS", "no filters"]:
            if s == "DSAS":
                a, k = ans[s]
                x, *_ = np.linalg.lstsq(Q[:k], a, rcond=None)
            else:
                x, *_ = np.linalg.lstsq(Q, ans[s], rcond=None)
            pred = (x > 0.5).astype(int)
            tpr = float(np.mean(pred[secret == 1] == 1)) if secret.sum() else 0.0
            tnr = float(np.mean(pred[secret == 0] == 0))
            rows.append(dict(m=m, rep=rep, system=s, accuracy=0.5 * (tpr + tnr), recall=tpr, baseline=0.5))
    pd.DataFrame(rows).to_csv(f"{RES}/x16_reconstruction.csv", index=False); print("reconstruction", len(rows))


def plot():
    style()
    au = pd.read_csv(f"{RES}/x16_audit.csv"); ut = pd.read_csv(f"{RES}/x16_utility.csv"); rc = pd.read_csv(f"{RES}/x16_reconstruction.csv")
    col = {"DSAS": COLORS["DSAS"], "A2": COLORS["A2"]}
    lab = {"DSAS": "DSAS (jobs chosen from gate outputs)", "A2": "DSAS\u2212JS (jobs chosen from raw records)"}
    fig, axs = plt.subplots(2, 3, figsize=(14, 7.8))
    ax = axs[0, 0]
    for r in ["DSAS", "A2"]:
        g = au[(au.part == "eps") & (au.regime == r)]
        ax.plot(g.eps, g.audited, marker="o" if r == "DSAS" else "X", color=col[r], label=lab[r])
    xs = sorted(au[au.part == "eps"].eps.unique())
    ax.plot(xs, xs, ls="--", color="black", lw=0.8, label="declared total ε (y = x)")
    lim = au[au.regime == "A2"]["audited"].max()
    ax.axhline(lim, color="grey", lw=0.8, ls=":"); ax.text(0.11, lim + 0.15, "detection limit of the audit", fontsize=6.8, color="grey")
    ax.set_xscale("log"); ax.set_xlabel("Declared total budget \u03b5 (6 adaptive rounds)"); ax.set_ylabel("Audited \u03b5 (95 % lower bound, held-out)")
    ax.legend(fontsize=7); panel(ax, "a", "Audited loss vs declared budget")
    ax = axs[0, 1]
    for r in ["DSAS", "A2"]:
        g = au[(au.part == "rounds") & (au.regime == r)]
        ax.plot(g.rounds, g.audited, marker="o" if r == "DSAS" else "X", color=col[r], label=lab[r])
    ax.axhline(1.0, ls="--", color="black", lw=0.8, label="declared ε = 1")
    ax.set_xlabel("Adaptive rounds R (total ε = 1)"); ax.set_ylabel("Audited ε (95 % lower bound)")
    ax.legend(fontsize=7); panel(ax, "b", "Adaptivity does not erode DSAS")
    for ax, r, letter in [(axs[0, 2], "DSAS", "c"), (axs[1, 0], "A2", "d")]:
        st = np.load(f"{RES}/x16_stats_{r}.npy")
        for i, (w, c) in enumerate([("without the target unit", "#999999"), ("with the target unit", col[r])]):
            ax.hist(st[i], bins=60, alpha=0.55, color=c, label=w, density=True)
        ax.set_xlabel("Adversary's test statistic"); ax.set_ylabel("Density")
        ax.legend(fontsize=7); panel(ax, letter, f"{lab[r].split(' (')[0]}: what the view reveals (\u03b5 = 1)")
    ax = axs[1, 1]
    for r in ["DSAS", "A2"]:
        g = ut[ut.regime == r].groupby("eps")
        p = g["chose_true_max"].mean(); n = g.size(); half = 1.96 * np.sqrt(p * (1 - p) / n)
        ax.errorbar(p.index, 100 * p.values, yerr=100 * half.values, marker="o" if r == "DSAS" else "X", color=col[r],
                    ls="-" if r == "DSAS" else "--", capsize=2, label=lab[r].split(" (")[0] + ": a largest cell selected")
    e1 = ut.groupby(["regime"])["abs_err"].median()
    ax.text(0.03, 0.55, f"median error of the released count:\nDSAS {e1['DSAS']:.1f}, DSAS\u2212JS {e1['A2']:.1f} deaths", transform=ax.transAxes,
            ha="left", fontsize=7)
    ax.set_xscale("log"); ax.set_xlabel("Total budget \u03b5"); ax.set_ylabel("Runs selecting a largest cell (%, 95% CI)")
    ax.legend(fontsize=7, loc="center left", bbox_to_anchor=(0.0, 0.78)); panel(ax, "e", "Utility: what the condition costs")
    ax = axs[1, 2]
    cs = {"B3": COLORS["B3"], "DSAS": COLORS["DSAS"], "no filters": COLORS["A5"]}
    ls = {"B3": "EDC+DS (exact, no accounting)", "DSAS": "DSAS (filters: budget 1, cap 4)", "no filters": "DSAS without filters (\u03b5 = 0.5 per query)"}
    for s in ["B3", "no filters", "DSAS"]:
        g = rc[rc.system == s].groupby("m")["accuracy"]
        ax.errorbar(g.mean().index, 100 * g.mean().values, yerr=100 * g.std().values, marker="o", color=cs[s], label=ls[s], capsize=2)
    ax.axhline(50, ls=":", color="grey", label="random guessing")
    ax.set_xscale("log", base=2); ax.set_xlabel("Subset-sum queries issued by the attacker (120 units)")
    ax.set_ylabel("Balanced reconstruction accuracy (%)"); ax.legend(fontsize=7); panel(ax, "f", "Reconstruction attack")
    fig.tight_layout(); save(fig, "x16_jobselection")
    rows = []
    for r in ["DSAS", "A2"]:
        st = np.load(f"{RES}/x16_stats_{r}.npy")
        thr = np.quantile(st[0], 0.99)
        tpr = float(np.mean(st[1] > thr)); lo, hi = clopper_pearson(int(np.sum(st[1] > thr)), st.shape[1])
        a = au[(au.part == "eps") & (au.regime == r) & (au.eps == 1)]["audited"].iloc[0]
        rows.append(dict(regime=r, declared=1.0, audited=round(a, 3), tpr_at_1pct_fpr=round(tpr, 3), ci=f"[{lo:.3f}, {hi:.3f}]"))
    pd.DataFrame(rows).to_csv(f"{RES}/x16_table_audit.csv", index=False); print(pd.DataFrame(rows))


if __name__ == "__main__":
    {"audit": part_audit, "utility": part_utility, "reconstruction": part_reconstruction, "plot": plot}[sys.argv[1]]()
