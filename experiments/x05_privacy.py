"""X5 — End-to-end differential privacy and budget accounting on real data
(Theorem 2, Definitions 3–4; RQ1, RQ2).

Fixed jobs of the running example (no LLM): ICU indicators of the two
hospital networks (eICU Demo), daily positive tests (Synthea COVID-19),
daily cross-border trips (mobility). Compared: DSAS (DP gates with the
per-requester and cap filters), B1 (central lake, exact), B3 (DataSHIELD
filters, exact answers, no accounting).
"""
from __future__ import annotations
import itertools
import sys

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save, ROOT
import matplotlib.pyplot as plt

from dsas import forms as F
from dsas.gates import Gate
from dsas.jobs import Job, execute, sensitivity
from dsas.audit import eps_lower_bound
from dsas.example import load_tables
from baselines.b3_hybrid import DSServer

T = load_tables()
EPS = [0.05, 0.1, 0.25, 0.5, 1.0, 2.0, 4.0, 8.0]
WORK = {
    "W1 patients per hospital (d2)": ("d2", Job("stays", "count", group_by=["hospitalid"], unit="unit")),
    "W2 deaths per hospital (d3)": ("d3", Job("stays", "sum", column="died", clip=(0, 1), filters=[("died", "in", [0, 1])], group_by=["hospitalid"], unit="unit")),
    "W3 mean ICU LOS per region (d3)": ("d3", Job("stays", "mean", column="los_days", clip=(0, 30), group_by=["region"], unit="unit")),
    "W4 positive tests per day (d4)": ("d4", Job("tests", "sum", column="positive", clip=(0, 1), group_by=["date"], unit="unit", max_contrib=3)),
    "W5 trips per day and origin (d5)": ("d5", Job("trips", "count", group_by=["date", "origin"], unit="unit", max_contrib=2)),
}


def truth(d, job):
    c, s, _ = execute(job, T[d][job.table])
    return c if job.agg == "count" else (s if job.agg == "sum" else {k: s[k] / max(c[k], 1) for k in c})


def part_error():
    rows = []
    for (wi, (name, (d, job))), eps, rep in itertools.product(enumerate(WORK.items()), EPS, range(20)):
        # independent noise per workload, budget and repetition (previously shared across workloads)
        g = Gate(d, f"L_{d}", F.DP, T[d], {}, cap=1e9, default_budget=1e9, seed=100_000 * wi + rep * 1000 + int(eps * 100))
        r = g.release(job, "r", "p", eps)
        tr = truth(d, job)
        keys = list(tr)
        abs_err = np.array([abs(r.values[k] - tr[k]) for k in keys])
        rel = np.array([abs(r.values[k] - tr[k]) / max(abs(tr[k]), 1.0) for k in keys])
        sc, ss = sensitivity(job)
        sens = sc if job.agg == "count" else ss
        bound = sens / eps if job.agg != "mean" else np.nan
        rows.append(dict(workload=name, eps=eps, rep=rep, mae=abs_err.mean(), mre=np.median(rel), bound=bound, cells=len(keys),
                         mean_true=float(np.mean([abs(v) for v in tr.values()]))))
    pd.DataFrame(rows).to_csv(f"{RES}/x05_error.csv", index=False); print("error", len(rows))


def forecast(series: np.ndarray, horizon=10, window=14):
    """Log-linear trend fitted on the last `window` days, projected `horizon` days ahead."""
    y = np.log1p(np.clip(series[-window:], 0, None))
    x = np.arange(window)
    a, b = np.polyfit(x, y, 1)
    return np.expm1(a * (window + np.arange(horizon)) + b)


def part_forecast():
    d, job = WORK["W4 positive tests per day (d4)"]
    tr = truth(d, job)
    dates = sorted(tr); y = np.array([tr[k] for k in dates], dtype=float)
    origins = range(30, len(y) - 10, 3)
    rows = []
    for o in origins:
        target = y[o:o + 10]
        exact_fc = forecast(y[:o])
        rows.append(dict(system="B1", eps=np.inf, origin=o, mae=float(np.mean(np.abs(exact_fc - target)))))
        for eps, rep in itertools.product(EPS, range(10)):
            rng = np.random.default_rng(o * 100 + rep)
            noisy = y[:o] + rng.laplace(0, 3 / eps, o)      # max_contrib = 3 tests per person per day
            fc = forecast(noisy)
            rows.append(dict(system="DSAS", eps=eps, origin=o, rep=rep, mae=float(np.mean(np.abs(fc - target)))))
    pd.DataFrame(rows).to_csv(f"{RES}/x05_forecast.csv", index=False); print("forecast", len(rows))


def part_audit():
    """Membership audit of one release: worlds with / without a target stay."""
    df = T["d2"]["stays"]
    target = df.iloc[0]
    job = Job("stays", "count", filters=[("hospitalid", "==", int(target.hospitalid))], unit="unit")
    with_t, without_t = df, df[df.unit != target.unit]   # neighbouring datasets differ by one unit
    rows = []
    for eps in EPS:
        outs = []
        for wi, world in enumerate((without_t, with_t)):
            g = Gate("d2", "L_d2", F.DP, {"stays": world}, {}, cap=1e12, default_budget=1e12, seed=int(eps * 1000) + 7919 * wi)
            outs.append(np.array([list(g.release(job, "r", "p", eps).values.values())[0] for _ in range(4000)]))
        rows.append(dict(system="DSAS", eps=eps, audited=eps_lower_bound(outs[0], outs[1])))
        s0 = DSServer("d2", {"stays": without_t}).run_job(job); s1 = DSServer("d2", {"stays": with_t}).run_job(job)
        a0 = np.full(4000, list(s0.values())[0]); a1 = np.full(4000, list(s1.values())[0])
        rows.append(dict(system="B3", eps=eps, audited=eps_lower_bound(a0, a1)))
    # coalitions of requesters: each gets budget b; the cap bounds the coalition
    b, cap = 0.5, 2.0
    for k in [1, 2, 3, 4, 6, 8, 12, 16]:
        outs = []
        for wi, world in enumerate((without_t, with_t)):
            stats = []
            for rep in range(1500):
                g = Gate("d2", "L_d2", F.DP, {"stays": world}, {}, cap=cap, default_budget=b, seed=100_000 * k + 10_000 * wi + rep)
                vals = []
                for i in range(k):
                    r = g.release(job, f"r{i}", "p", b)
                    if r.ok:
                        vals.append(list(r.values.values())[0])
                stats.append(np.mean(vals))
            outs.append(np.array(stats))
        rows.append(dict(system="DSAS coalition", k=k, eps=min(k * b, cap), audited=eps_lower_bound(outs[0], outs[1]),
                         uncapped=k * b))
    pd.DataFrame(rows).to_csv(f"{RES}/x05_audit.csv", index=False); print("audit", len(rows))


def part_budget():
    rows = []
    for R, rep in itertools.product([1, 2, 4, 8, 16], range(5)):
        g = Gate("d4", "L_d4", F.DP, T["d4"], {}, cap=4.0, default_budget=1.0, seed=rep)
        rng = np.random.default_rng(rep)
        job = Job("tests", "sum", column="positive", clip=(0, 1), unit="unit", max_contrib=3)
        for i in range(60):
            r = f"r{int(rng.integers(0, R))}"
            res = g.release(job, r, "surveillance", 0.25)
            rows.append(dict(R=R, rep=rep, i=i, accepted=res.ok, total=g.total, reason=res.reason.split(":")[0]))
    pd.DataFrame(rows).to_csv(f"{RES}/x05_budget.csv", index=False); print("budget", len(rows))


def part_b3():
    rows = []
    for name, (d, job) in WORK.items():
        srv = DSServer(d, T[d])
        tr = truth(d, job)
        counts, _, _ = execute(job, T[d][job.table])
        supp = sum(1 for c in counts.values() if 0 < c < 3) / max(1, len(counts))
        refused = srv.run_job(job) is None
        sc, ss = sensitivity(job)
        rows.append(dict(workload=name, cells=len(counts), sensitivity=sc if job.agg == "count" else ss,
                         small_cells_pct=100 * supp, b3_refused=refused))
    pd.DataFrame(rows).to_csv(f"{RES}/x05_table_workloads.csv", index=False); print(pd.DataFrame(rows))


def plot():
    style()
    er = pd.read_csv(f"{RES}/x05_error.csv"); fc = pd.read_csv(f"{RES}/x05_forecast.csv")
    au = pd.read_csv(f"{RES}/x05_audit.csv"); bu = pd.read_csv(f"{RES}/x05_budget.csv")
    wl = list(WORK); cm = plt.get_cmap("tab10")
    fig, axs = plt.subplots(2, 3, figsize=(14, 7.8))
    ax = axs[0, 0]
    for i, w in enumerate(wl):
        g = er[er.workload == w].groupby("eps")
        ax.plot(g["mae"].mean().index, g["mae"].mean().values, marker="o", color=cm(i), label=w)
        b = g["bound"].mean()
        if b.notna().any():
            ax.plot(b.index, b.values, ls=":", color=cm(i), lw=1)
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("Privacy budget per release ε"); ax.set_ylabel("Mean absolute error per cell")
    ax.text(0.03, 0.04, "dotted: Theorem 3(b) bound Δ/ε", transform=ax.transAxes, fontsize=7)
    ax.legend(fontsize=6.3, loc="upper right"); panel(ax, "a", "Error of the DP releases")
    ax = axs[0, 1]
    for i, w in enumerate(wl):
        g = er[er.workload == w].groupby("eps")["mre"].median() * 100
        ax.plot(g.index, g.values, marker="s", color=cm(i), label=w.split(" ")[0])
    ax.axhline(10, color="grey", ls="--", lw=0.8); ax.text(0.06, 11.5, "10 %", fontsize=7, color="grey")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("Privacy budget per release ε"); ax.set_ylabel("Median relative error (%)")
    ax.legend(fontsize=7, ncol=2); panel(ax, "b", "Relative error per workload")
    ax = axs[0, 2]
    ex = fc[fc.system == "B1"].set_index("origin")["mae"]
    d = fc[fc.system == "DSAS"].copy()
    d["ratio"] = d["mae"] / d["origin"].map(ex)
    data = [d[d.eps == e]["ratio"].values for e in EPS]
    bp = ax.boxplot(data, positions=range(len(EPS)), widths=0.6, patch_artist=True, showfliers=False)
    for p in bp["boxes"]:
        p.set_facecolor(COLORS["DSAS"]); p.set_alpha(0.45)
    ax.axhline(1.0, color=COLORS["B1"], ls="--", label="CLake, exact data (ratio = 1); EDC+DS refuses the daily series")
    ax.set_xticks(range(len(EPS))); ax.set_xticklabels([str(e) for e in EPS]); ax.set_yscale("log")
    ax.set_xlabel("Privacy budget per release ε"); ax.set_ylabel("Forecast MAE ratio: DP input / exact input")
    ax.legend(fontsize=7, loc="upper right"); panel(ax, "c", "Downstream 10-day forecast (S3 → S5)")
    ax = axs[1, 0]
    a = au[au.system.isin(["DSAS", "B3"])]
    for s, mk in [("DSAS", "o"), ("B3", "D")]:
        x = a[a.system == s]
        ax.plot(x.eps, np.minimum(x.audited, 12), marker=mk, color=COLORS[s], label=LABELS[s] + (" (exact answers)" if s == "B3" else " (audited)"), ls="-" if s == "DSAS" else ":")
    ax.plot(EPS, EPS, color="black", ls="--", lw=0.8, label="declared ε (y = x)")
    ax.text(0.06, 7.6, "EDC+DS: detection limit of the audit (2,000 held-out trials per world)", fontsize=6.8, color=COLORS["B3"])
    ax.set_xscale("log"); ax.set_yscale("symlog", linthresh=0.1); ax.set_xlabel("Declared ε"); ax.set_ylabel("Empirical ε lower bound (95 %, held-out)")
    ax.text(0.06, 0.02, "0 = no loss detected (audit not significant)", fontsize=6.8)
    ax.set_ylim(0, 12)
    ax.legend(fontsize=7); panel(ax, "d", "Privacy audit of one release")
    ax = axs[1, 1]
    co = au[au.system == "DSAS coalition"]
    ax.plot(co.k, co.uncapped, color=COLORS["A2"], ls="--", marker="x", label="loss without cap: k·β")
    ax.plot(co.k, co.eps, color=COLORS["DSAS"], marker="o", label="DSAS guarantee: min(k·β, β̄)")
    ax.plot(co.k, co.audited, color="black", marker="s", ls=":", label="audited coalition loss (95% lower bound)")
    ax.set_xlabel("Colluding requesters k (β = 0.5, cap β̄ = 2)"); ax.set_ylabel("Privacy loss ε")
    ax.legend(fontsize=7); panel(ax, "e", "Collusion and the cap")
    ax = axs[1, 2]
    for i, R in enumerate([1, 2, 4, 8, 16]):
        g = bu[bu.R == R].groupby("i")["total"].mean()
        ax.step(g.index, g.values, where="post", color=plt.get_cmap("viridis")(i / 4), label=f"{R} requester(s)")
    ax.axhline(4.0, color="black", ls=":", lw=0.8); ax.text(1, 4.1, "cap β̄ = 4", fontsize=7)
    ax.set_xlabel("Release request index (ε = 0.25 each)"); ax.set_ylabel("Cumulative ε consumed by the domain")
    ax.legend(fontsize=7, loc="lower right"); panel(ax, "f", "Accounting: per-requester budget then cap")
    fig.tight_layout(); save(fig, "x05_privacy")


if __name__ == "__main__":
    {"error": part_error, "forecast": part_forecast, "audit": part_audit, "budget": part_budget,
     "b3": part_b3, "plot": plot}[sys.argv[1]]()
