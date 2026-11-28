"""X17 — Residency of inference at scale (principles P1, P4; Definition 4), without LLM.

Thousands of simulated workflows are placed on model endpoints (in-domain,
attested enclave, shared hosted providers). Prompt labels follow the flow of
data: extraction prompts at a source carry raw records of its owner; planning
and aggregation prompts carry released forms. Record volumes per domain are
taken from the federation data (eICU Demo, Synthea, mobility trips).
Policies: DSAS, A1 (cheapest endpoint), A3 (cheapest, checked at run time),
B2 (tools return records to a host whose hosted model reads every prompt).
"""
from __future__ import annotations
import itertools
import sys

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save
import matplotlib.pyplot as plt

from dsas import forms as F
from dsas.residency import Call, place
from dsas.workflow import make_federation, make_dag

VOLUMES = np.array([966, 1554, 12150, 23322, 4880])     # records per domain in the federation data
POL = ["DSAS", "A1", "A3", "B2"]


def make_calls(fed, n_nodes, rng):
    edges = make_dag(n_nodes, "dag", rng)
    preds = {i: [] for i in range(n_nodes)}
    for a, b in edges:
        preds[b].append(a)
    labels, calls = {}, []
    for v in range(n_nodes):
        if not preds[v]:
            d = fed.domains[int(rng.integers(1, len(fed.domains)))]
            recs = int(rng.choice(VOLUMES) * rng.uniform(0.02, 0.1))
            calls.append(Call(f"s{v}x", {d: F.RAW}, min(60000, 40 * recs), recs, f"L_{d}"))       # extraction
            form = F.DP if rng.random() < 0.75 else F.THRESH
            labels[v] = {d: form}
            calls.append(Call(f"s{v}p", dict(labels[v]), 1500, 0, f"L_{d}"))                    # planning on gate outputs
        else:
            labels[v] = F.join(*[labels[u] for u in preds[v]])
            home = fed.domains[int(rng.integers(0, len(fed.domains)))]
            calls.append(Call(f"s{v}a", dict(labels[v]), 3000, 0, f"L_{home}"))                 # aggregation
    return calls


def b2_calls(calls):
    """B2: tools return the records themselves, so every prompt of a source carries raw records."""
    out = []
    for c in calls:
        if c.node.endswith("p"):
            continue
        out.append(c)
    return out


PRICE_RANGE = {"domain": (1.0, 4.0), "enclave": (2.0, 5.0), "provider": (0.4, 2.0)}   # per 1k tokens
SPEED_RANGE = {"domain": (0.6, 1.5), "enclave": (0.5, 1.2), "provider": (1.5, 3.5)}   # relative throughput


def evaluate(fed, calls, rng):
    prices = {n: float(rng.uniform(*PRICE_RANGE[l.kind])) for n, l in fed.locations.items()}
    speeds = {n: float(rng.uniform(*SPEED_RANGE[l.kind])) for n, l in fed.locations.items()}
    return {p: place(fed, b2_calls(calls) if p == "B2" else calls, p, prices=prices, speeds=speeds) for p in POL}


def part(which):
    rows = []
    if which == "restrict":
        grid = [dict(rho=r, nd=8, nn=20, npv=2) for r in [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9]]
    elif which == "domains":
        grid = [dict(rho=0.4, nd=d, nn=20, npv=2) for d in [3, 5, 8, 12, 20, 30, 40]]
    elif which == "size":
        grid = [dict(rho=0.4, nd=8, nn=n, npv=2) for n in [5, 10, 20, 50, 100, 200]]
    else:
        grid = [dict(rho=r, nd=8, nn=20, npv=k) for r in [0.0, 0.2, 0.4, 0.6, 0.8] for k in [1, 2, 3, 4, 6]]
    for cfg, sd in itertools.product(grid, range(60)):
        rng = np.random.default_rng(sd * 31 + int(cfg["rho"] * 100) + cfg["nd"] * 7 + cfg["nn"])
        fed = make_federation(cfg["nd"], cfg["rho"], rng, n_providers=cfg["npv"])
        # an endpoint is admitted for DP/thresholded forms only if the envelope lists it (restrictiveness)
        calls = make_calls(fed, cfg["nn"], rng)
        res = evaluate(fed, calls, rng)
        for p, o in res.items():
            rows.append(dict(**cfg, seed=sd, policy=p, calls=len(b2_calls(calls)) if p == 'B2' else len(calls), violating=o.violating_calls, raw_sent=o.raw_records_sent,
                             feasible=o.feasible, refused=o.refused_at_runtime, cost=o.cost, latency=o.latency, wasted=o.wasted))
    pd.DataFrame(rows).to_csv(f"{RES}/x17_{which}.csv", index=False); print(which, len(rows))


def plot():
    style()
    R = {k: pd.read_csv(f"{RES}/x17_{k}.csv") for k in ["restrict", "domains", "size", "providers"]}
    mk = {"DSAS": "o", "A1": "<", "A3": ">", "B2": "^"}
    fig, axs = plt.subplots(2, 4, figsize=(17.5, 7.8))
    for ax, key, x, xl, letter in [(axs[0, 0], "restrict", "rho", "Envelope restrictiveness", "a"),
                                    (axs[0, 1], "domains", "nd", "Number of domains", "b"),
                                    (axs[0, 2], "size", "nn", "Subtasks per workflow", "c")]:
        df = R[key]
        for p in POL:
            sub = df[df.policy == p]
            g = (100 * sub["violating"] / sub["calls"]).groupby(sub[x]).mean()
            ax.plot(g.index, g.values, marker=mk[p], color=COLORS[p], label=LABELS.get(p, p))
        if key == "size":
            ax.set_xscale("log")
        ax.set_xlabel(xl); ax.set_ylabel("Prompts sent to a non-admitted endpoint (%)"); ax.set_ylim(-3, 103)
        panel(ax, letter, "Residency violations")
    axs[0, 0].legend(fontsize=7, loc="center right")
    ax = axs[0, 3]
    df = R["restrict"]; lev = sorted(df.rho.unique())[::2]; w = 0.27
    for i, p in enumerate(["A1", "B2", "DSAS"]):
        v = [df[(df.policy == p) & (df.rho == l)]["raw_sent"].mean() + 1 for l in lev]
        ax.bar(np.arange(len(lev)) + (i - 1) * w, v, w, color=COLORS[p], label=LABELS.get(p, p))
    ax.set_yscale("log"); ax.set_xticks(range(len(lev))); ax.set_xticklabels([f"{l:.1f}" for l in lev])
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Raw records sent to non-admitted endpoints (+1)")
    ax.legend(fontsize=7); panel(ax, "d", "Records leaving through prompts")
    for ax, met, yl, letter, ttl in [(axs[1, 0], "cost", "Cost ratio DSAS / DSAS\u2212IR (assumed prices)", "e", "Price of in-domain inference"),
                                      (axs[1, 1], "latency", "Latency ratio DSAS / DSAS\u2212IR (assumed speeds)", "f", "Latency of in-domain inference")]:
        d = df[df.policy == "DSAS"].set_index(["rho", "seed"])[met]; a = df[df.policy == "A1"].set_index(["rho", "seed"])[met]
        ok = df[(df.policy == "DSAS") & df.feasible].set_index(["rho", "seed"]).index
        ratio = (d.loc[ok] / a.loc[ok]).rename("r").reset_index()
        levels = sorted(ratio.rho.unique())
        bp = ax.boxplot([ratio[ratio.rho == l]["r"].values for l in levels], positions=range(len(levels)), widths=0.6,
                        patch_artist=True, showfliers=False)
        for pch in bp["boxes"]:
            pch.set_facecolor(COLORS["DSAS"]); pch.set_alpha(0.45)
        ax.axhline(1, color="grey", ls="--", lw=0.8)
        ax.set_xticks(range(len(levels))); ax.set_xticklabels([f"{l:.1f}" for l in levels], fontsize=7)
        ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel(yl); panel(ax, letter, ttl)
    ax = axs[1, 2]
    pv = R["providers"]; a1 = pv[pv.policy == "A1"]
    a1 = a1.assign(pct=100 * a1["violating"] / a1["calls"])
    mat = a1.groupby(["rho", "npv"])["pct"].mean().unstack()
    im = ax.imshow(mat.values, origin="lower", aspect="auto", cmap="OrRd", vmin=0, vmax=100)
    ax.set_xticks(range(len(mat.columns))); ax.set_xticklabels(mat.columns); ax.set_yticks(range(len(mat.index)))
    ax.set_yticklabels([f"{r:.1f}" for r in mat.index]); ax.grid(False)
    for i in range(mat.shape[0]):
        for j in range(mat.shape[1]):
            ax.text(j, i, f"{mat.values[i, j]:.0f}", ha="center", va="center", fontsize=7)
    ax.set_xlabel("Shared model providers"); ax.set_ylabel("Envelope restrictiveness")
    fig.colorbar(im, ax=ax, fraction=0.045, label="DSAS\u2212IR prompts violating residency (%)")
    panel(ax, "g", "DSAS\u2212IR violations (DSAS: 0 by construction)")
    ax = axs[1, 3]
    g1 = df[df.policy == "DSAS"].groupby("rho")["feasible"].apply(lambda s: (1 - s.mean()) * 100)
    g2 = df[df.policy == "A3"].groupby("rho")["refused"].mean() * 100
    g3 = df[(df.policy == "A3") & df.refused].groupby("rho")["wasted"].mean()
    ax.plot(g1.index, g1.values, marker="o", color=COLORS["DSAS"], label="DSAS: no admissible endpoint (before execution)")
    ax.plot(g2.index, g2.values, marker=">", color=COLORS["A3"], label="DSAS\u2212SC: refused at run time")
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Workflows (%)"); ax.set_ylim(-5, 115); ax.legend(fontsize=7, loc="center left", bbox_to_anchor=(0.0, 0.62))
    ax2 = ax.twinx(); ax2.plot(g3.index, g3.values, ls=":", marker="s", color="black", label="DSAS\u2212SC cost spent before refusal")
    ax2.set_ylabel("Cost spent before refusal (relative units)"); ax2.grid(False); ax2.legend(fontsize=7, loc="center right")
    panel(ax, "h", "Infeasibility found early vs late")
    fig.tight_layout(); save(fig, "x17_residency")
    t = R["restrict"][R["restrict"].rho == 0.4].groupby("policy").agg(
        violating_workflows_pct=("violating", lambda s: round((s > 0).mean() * 100, 1)),
        violating_calls_mean=("violating", "mean"), raw_records_sent_mean=("raw_sent", "mean"),
        cost_mean=("cost", "mean"), latency_mean=("latency", "mean")).round(2)
    t.to_csv(f"{RES}/x17_table.csv"); print(t)


if __name__ == "__main__":
    part(sys.argv[1]) if sys.argv[1] != "plot" else plot()
