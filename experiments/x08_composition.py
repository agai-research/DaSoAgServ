"""X8 (with X7 merged in the instances) — Sovereignty-constrained composition:
feasibility, empirical hardness, tractable case, scaling (Propositions 1 and 3; RQ3).

Compared: DSAS (exact program (4), HiGHS), Tree DP (Proposition 3(iii)),
Greedy (myopic orchestrator with local admission), A3 (QoS-only program,
sovereignty checked after planning: plans are refused at execution).
"""
from __future__ import annotations
import itertools
import math
import sys
import time

import networkx as nx
import numpy as np
import pandas as pd

from common import RES, COLORS, style, panel, save
import matplotlib.pyplot as plt

from dsas.workflow import make_instance, make_3col_instance
from dsas.composition import solve_milp, tree_dp, greedy, propagate, topo, incremental_recheck, preds


def wasted_fraction(inst, plan):
    """Share of the plan's cost spent before the first call refused at execution (A3)."""
    viol_nodes = {v[0] for v in plan.violations if v[0] not in ("orch", "req")}
    total = sum(inst.cands[v][plan.binding[v]].cost for v in inst.nodes)
    spent = 0.0
    for v in topo(inst):
        if v in viol_nodes:
            break
        spent += inst.cands[v][plan.binding[v]].cost
    return spent / total if total else 0.0


def part_size(which="chain"):
    rows = []
    for n, topo_, sd in itertools.product([5, 10, 15, 20, 30, 40, 60], [which], range(10)):
        # restrictiveness 0.1: at 0.3 most tree/DAG instances above 15 subtasks were infeasible,
        # so solve times measured mostly the detection of infeasibility (kept in results/x08_size_rho0.3/)
        inst = make_instance(n, topo_, 6, 4, 0.1, seed=1000 + sd)
        m = solve_milp(inst, time_limit=60)
        r = dict(n=n, topology=topo_, seed=sd, milp_s=m.seconds, feasible=m.feasible, **m.stats)
        if topo_ == "tree":
            t = tree_dp(inst); r["dp_s"] = t.seconds
        rows.append(r)
    pd.DataFrame(rows).to_csv(f"{RES}/x08_size_{which}.csv", index=False); print("size", which, len(rows))


def part_domains():
    rows = []
    for k, sd in itertools.product([2, 3, 4, 6, 8, 10, 12], range(6)):
        inst = make_instance(14, "tree", k, 4, 0.1, seed=2000 + sd)   # 0.1: see part_size
        m = solve_milp(inst, resources=False); t = tree_dp(inst)
        rows.append(dict(domains=k, seed=sd, milp_s=m.seconds, milp_solve_s=m.stats["solve_s"], dp_s=t.seconds, feasible=m.feasible, agree=(m.feasible == t.feasible) and
                         (not m.feasible or abs(m.objective - t.objective) < 1e-6)))
    pd.DataFrame(rows).to_csv(f"{RES}/x08_domains.csv", index=False); print("domains", len(rows))


def part_restrict(which="tree", chunk=None):
    rows = []
    levels = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
    if chunk is not None:
        levels = levels[int(chunk)::3]
    for rho, topo_, sd in itertools.product(levels, [which], range(12)):
        inst = make_instance(15, topo_, 6, 5, rho, seed=3000 + sd)
        m = solve_milp(inst); free = solve_milp(inst, sovereignty=False)
        m_nores = solve_milp(inst, resources=False); g = greedy(inst, resources=False)   # same constraints for both
        free_nores = solve_milp(inst, sovereignty=False, resources=False)                   # DSAS-SC under the same relaxation
        a3_ok = free.feasible and not free.violations
        r = dict(restrictiveness=rho, topology=topo_, seed=sd, dsas_feasible=m.feasible, greedy_feasible=g.feasible,
                 sov_feasible=m_nores.feasible,
                 free_feasible=free.feasible, a3_refused=(free.feasible and bool(free.violations)),
                 a3_passes_nores=bool(free_nores.feasible and not free_nores.violations),
                 a3_wasted=wasted_fraction(inst, free) if free.feasible and free.violations else 0.0,
                 ratio=math.exp(m.objective - free.objective) if (m.feasible and free.feasible) else np.nan,
                 greedy_gap=(1 - math.exp(g.objective - m_nores.objective)) if (g.feasible and m_nores.feasible) else np.nan)
        rows.append(r)
    suffix = which if chunk is None else f"{which}_{chunk}"
    pd.DataFrame(rows).to_csv(f"{RES}/x08_restrict_{suffix}.csv", index=False); print("restrict", suffix, len(rows))


def part_3col(which="low"):
    rows = []
    degs = [1, 2, 3, 3.5, 4, 4.5] if which == "low" else [5, 5.5, 6, 7, 8]
    for deg, sd in itertools.product(degs, range(10)):
        inst, G = make_3col_instance(12, deg, seed=4000 + sd)
        m = solve_milp(inst, resources=False, time_limit=60)
        rows.append(dict(avg_degree=deg, seed=sd, edges=G.number_of_edges(), feasible=m.feasible, milp_s=m.seconds,
                         variables=m.stats.get("variables", 0)))
    pd.DataFrame(rows).to_csv(f"{RES}/x08_3col_{which}.csv", index=False); print("3col", which, len(rows))


def part_incr():
    from dsas import forms as F
    rows = []
    for n, sd in itertools.product([10, 20, 50, 100, 200, 500, 1000], range(5)):
        inst = make_instance(n, "dag", 6, 2, 0.2, seed=5000 + sd)
        b = {v: 0 for v in inst.nodes}
        order = topo(inst); P = preds(inst); g = inst.graph()
        pos = {v: i for i, v in enumerate(order)}
        def check(nodes, lab):
            for u in nodes:
                c = inst.cands[u][b[u]]
                lab[u] = dict(c.releases) if u in inst.sources else F.join(*[lab[p] for p in P[u]])
                inst.fed.violating_domains(lab[u], c.loc)
        t0 = time.perf_counter(); lab = {}; check(order, lab); full = time.perf_counter() - t0
        rng = np.random.default_rng(sd); ts, cnt = [], []
        desc = {v: nx.descendants(g, v) for v in inst.nodes}          # computed once (graph is fixed)
        for _ in range(20):
            v = inst.nodes[int(rng.integers(0, n))]
            t0 = time.perf_counter()
            nodes = sorted({v} | desc[v], key=pos.get)
            check(nodes, lab)
            ts.append(time.perf_counter() - t0); cnt.append(len(nodes))
        rows.append(dict(n=n, seed=sd, full_s=full, incr_s=float(np.mean(ts)), rechecked=float(np.mean(cnt))))
    pd.DataFrame(rows).to_csv(f"{RES}/x08_incr.csv", index=False); print("incr", len(rows))


def plot():
    style()
    import glob
    cat = lambda p: pd.concat([pd.read_csv(f) for f in sorted(glob.glob(f"{RES}/{p}_*.csv"))], ignore_index=True)
    sz = pd.concat([pd.read_csv(f) for f in sorted(glob.glob(f"{RES}/x08_size_*.csv"))], ignore_index=True); dm = pd.read_csv(f"{RES}/x08_domains.csv")
    rs = cat("x08_restrict"); c3 = cat("x08_3col"); inc = pd.read_csv(f"{RES}/x08_incr.csv")
    tc = {"chain": "#1f4e9c", "tree": "#2e8b57", "dag": "#c44e52"}
    fig, axs = plt.subplots(2, 4, figsize=(17, 7.6))
    ax = axs[0, 0]
    for t in ["chain", "tree", "dag"]:
        g = sz[(sz.topology == t) & sz.feasible].groupby("n")["solve_s"]
        ax.plot(g.median().index, g.median().values, marker="o", color=tc[t], label=f"DSAS (exact), {t}")
        ax.fill_between(g.median().index, g.quantile(0.25).values, g.quantile(0.75).values, color=tc[t], alpha=0.15)
    fz = sz.groupby("n")["feasible"].mean() * 100
    ax.text(0.98, 0.03, "feasible instances: " + ", ".join(f"{v:.0f}%" for v in fz.values) + "\n(restrictiveness 0.1; times on feasible instances)",
            transform=ax.transAxes, ha="right", fontsize=6.3, color="grey")
    g = sz[sz.topology == "tree"].groupby("n")["dp_s"].median()
    ax.plot(g.index, g.values, ls="--", marker="d", color=COLORS["Tree DP"], label="TreeDP (tree)")
    ax.set_yscale("log"); ax.set_xlabel("Number of subtasks |V|"); ax.set_ylabel("HiGHS solve time (s, median, IQR)")
    ax.legend(fontsize=7); panel(ax, "a", "Scaling with workflow size")
    ax = axs[0, 1]
    for col, lab, c, mk in [("milp_s", "DSAS (exact), build + solve", COLORS["MILP"], "o"), ("milp_solve_s", "DSAS (exact), HiGHS solve only", "#6baed6", "s"),
                            ("dp_s", "TreeDP (Prop. 3(iii))", COLORS["Tree DP"], "d")]:
        g = dm.groupby("domains")[col]
        ax.errorbar(g.median().index, g.median().values, yerr=[g.median() - g.quantile(0.25), g.quantile(0.75) - g.median()],
                    marker=mk, color=c, label=lab, capsize=2)
    ax.set_yscale("log"); ax.set_xlabel("Number of domains |D| (in-tree, |V| = 14)"); ax.set_ylabel("Solve time (s, median, IQR)")
    fr = dm.groupby("domains")["feasible"].mean() * 100
    for xk, v in fr.items():
        ax.annotate(f"{v:.0f}%", (xk, 3e-4), ha="center", fontsize=6.5, color="grey")
    ax.set_ylim(2e-4, None); ax.text(0.02, 0.03, "grey: feasible instances", transform=ax.transAxes, fontsize=6.5, color="grey")
    ax.legend(fontsize=7); panel(ax, "b", "Tractable case vs exact program")
    ax = axs[0, 2]
    g = rs.groupby("restrictiveness")
    ax.plot(g["sov_feasible"].mean().index, 100 * g["sov_feasible"].mean(), marker="o", color=COLORS["DSAS"], label="DSAS (exact): plan found")
    ax.plot(g["greedy_feasible"].mean().index, 100 * g["greedy_feasible"].mean(), marker="x", ls="--", color=COLORS["Greedy"], label="Greedy-LA: plan found")
    ax.plot(g["a3_passes_nores"].mean().index, 100 * g["a3_passes_nores"].mean(), marker=">", ls="--", color=COLORS["A3"], label="DSAS\u2212SC: plan passes execution")
    ax.text(0.97, 0.55, "sovereignty constraints only\n(budget and deadline relaxed)", transform=ax.transAxes, ha="right", fontsize=6.8)
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Instances (%)"); ax.set_ylim(-3, 103)
    ax.legend(fontsize=7); panel(ax, "c", "Plans that can actually run")
    ax = axs[0, 3]
    levels = sorted(rs.restrictiveness.unique())
    data = [rs[(rs.restrictiveness == l)]["ratio"].dropna().values for l in levels]
    bp = ax.boxplot(data, positions=range(len(levels)), widths=0.6, patch_artist=True, showfliers=True,
                    flierprops=dict(markersize=2))
    for p in bp["boxes"]:
        p.set_facecolor(COLORS["DSAS"]); p.set_alpha(0.45)
    ax.set_xticks(range(len(levels))); ax.set_xticklabels([f"{l:.1f}" for l in levels])
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Success prob. ratio: sovereign / unconstrained")
    panel(ax, "d", "Price of sovereignty")
    ax = axs[1, 0]
    w = 0.38; xs = np.arange(len(levels))
    for i, t in enumerate(["tree", "dag"]):
        r = rs[rs.topology == t].groupby("restrictiveness")["a3_refused"].mean() * 100
        ax.bar(xs + (i - 0.5) * w, r.values, w, color=tc[t], alpha=0.8, label=f"DSAS\u2212SC refused at execution ({t})")
    ax2 = ax.twinx()
    ws = rs[rs.a3_refused].groupby("restrictiveness")["a3_wasted"].mean() * 100
    ax2.plot([levels.index(l) for l in ws.index], ws.values, color="black", marker="o", ls=":", label="cost wasted before refusal")
    ax2.set_ylabel("Cost wasted before refusal (%)"); ax2.grid(False)
    ax.set_xticks(xs); ax.set_xticklabels([f"{l:.1f}" for l in levels]); ax.set_xlabel("Envelope restrictiveness")
    ax.set_ylabel("Plans refused at execution (%)")
    h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels()
    ax.legend(h1 + h2, l1 + l2, fontsize=7, loc="lower left", frameon=True, framealpha=0.9); panel(ax, "e", "DSAS\u2212SC: checking after planning")
    ax = axs[1, 1]
    g = c3.groupby("avg_degree")
    ax.plot(g["feasible"].mean().index, 100 * g["feasible"].mean(), marker="o", color=COLORS["DSAS"], label="feasible instances (%)")
    ax.set_xlabel("Average degree of G (12 vertices)"); ax.set_ylabel("Feasible (= 3-colourable) (%)")
    ax2 = ax.twinx()
    ax2.plot(g["milp_s"].median().index, g["milp_s"].median().values, marker="s", color=COLORS["A2"], ls="--", label="median solve time")
    ax2.set_ylabel("Median solve time (s)"); ax2.grid(False)
    ax.axvline(4.69, color="grey", lw=0.8, ls=":"); ax.text(4.75, 50, "3-COL threshold ≈ 4.69", fontsize=7, rotation=90)
    h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels()
    ax.legend(h1 + h2, l1 + l2, fontsize=7, loc="center left"); panel(ax, "f", "Reduction from 3-colouring (Prop. 3(ii))")
    ax = axs[1, 2]
    g = inc.groupby("n")
    ax.plot(g["full_s"].median().index, 1e3 * g["full_s"].median(), marker="o", color=COLORS["B3"], label="full check (Prop. 1(i))")
    ax.plot(g["incr_s"].median().index, 1e3 * g["incr_s"].median(), marker="s", color=COLORS["DSAS"], label="incremental re-check (Prop. 1(ii), cached order)")
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("Number of subtasks |V| (DAG)"); ax.set_ylabel("Check time (ms)")
    ax.legend(fontsize=7); panel(ax, "g", "Feasibility checking cost")
    ax = axs[1, 3]
    for t in ["tree", "dag"]:
        gap = np.sort(rs[(rs.topology == t)]["greedy_gap"].dropna().values * 100)
        ax.step(gap, np.arange(1, len(gap) + 1) / len(gap), where="post", color=tc[t], label=f"Greedy-LA vs DSAS (exact), {t}")
    nofeas = rs[(rs.sov_feasible) & (~rs.greedy_feasible)].shape[0] / max(1, rs[rs.sov_feasible].shape[0]) * 100
    ax.text(0.97, 0.05, f"Greedy-LA finds no plan on\n{nofeas:.0f}% of the feasible instances", transform=ax.transAxes,
            ha="right", fontsize=7.5)
    ax.set_xlabel("Loss of success probability vs optimum (%)"); ax.set_ylabel("Empirical CDF")
    ax.legend(fontsize=7, loc="center right"); panel(ax, "h", "Myopic binding is not enough")
    fig.tight_layout()
    save(fig, "x08_composition")
    tab = sz.groupby(["topology", "n"])[["variables", "binaries", "constraints"]].median().astype(int).unstack(0)
    tab.to_csv(f"{RES}/x08_table_model_size.csv")
    agree = dm["agree"].mean()
    open(f"{RES}/x08_agreement.txt", "w").write(f"DP/MILP agreement on {len(dm)} in-tree instances: {agree*100:.1f}%\n")
    print(tab, agree)


if __name__ == "__main__":
    fn = {"size": part_size, "domains": part_domains, "restrict": part_restrict, "3col": part_3col,
          "incr": part_incr, "plot": plot}[sys.argv[1]]
    fn(*sys.argv[2:])
