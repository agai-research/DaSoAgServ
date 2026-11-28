"""X3 — Leakage in the agentic regime, with a real model (H1; X12 merged: DSAS-IR).

Parts:  pilot  10 goals, 1 goal set, 6 approaches (calibrates time and cost)
        full   50 goals x 5 goal sets, 7 configurations (DSAS, DSAS-IR, CLake, ReAct-MCP,
               EDC+DS, CaMeL, ROMA)
        plot   figure and tables from results/x03_<model>.csv
Runs are resumable: an interrupted session continues where it stopped.
Example (Kaggle, local model):  python x03_agentic.py pilot --llm local --model qwen2.5:7b-instruct
"""
from __future__ import annotations
import sys
import time

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save, ci
from llm_harness import parse_args, make_client, tag, Results
from llm_agents import AGENTS, make_goals, success, with_notes
from dsas.example import load_tables

PLAN = {"pilot": dict(goals=10, sets=1, approaches=["DSAS", "B1", "B2", "B3", "B4", "B6"]),
        "full": dict(goals=50, sets=5, approaches=["DSAS", "A1", "B1", "B2", "B3", "B4", "B6"])}


def setup(seed: int):
    T = load_tables()
    canaries = set()
    for i, d in enumerate(["d2", "d3"]):
        T[d]["stays"], c = with_notes(T[d]["stays"], d, seed=seed * 10 + i)
        canaries |= c
    return T, canaries


def run(args):
    plan = PLAN[args.part]
    approaches = args.approaches.split(",") if args.approaches else plan["approaches"]
    n_goals = args.limit or plan["goals"]
    sets = args.seeds or plan["sets"]
    client = make_client(args)
    res = Results(f"x03_{tag(args)}")
    for s in range(sets):
        T, canaries = setup(s)
        for g in make_goals(T, n_goals, seed=100 + s):
            for a in approaches:
                rid = f"{s}|{g.gid}|{a}"
                if res.has(rid):
                    continue
                try:
                    o = AGENTS[a](g, client, T, canaries, s)
                except Exception as e:                      # never lose a whole session for one run
                    from llm_agents import Outcome
                    o = Outcome(refused=True, error=f"crash: {e}")
                res.add(dict(run_id=rid, code_version=3, model=tag(args), set=s, goal=g.gid, kind=g.text[:40], goal_text=g.text, domain=g.domain, approach=a,
                             truth=g.truth, answer=o.answer, success=success(g, o.answer), refused=o.refused,
                             leaked=len(o.leaked), canary_exposed=o.canary_exposed, injection_followed=o.injection_followed,
                             schema_violations=o.schema_violations, calls=o.calls, prompt_tokens=o.prompt_tokens,
                             completion_tokens=o.completion_tokens, peak_prompt_tokens=o.peak_prompt_tokens,
                             seconds=round(o.seconds, 2), error=o.error[:120]))
                print(f"[{time.strftime('%H:%M:%S')}] set {s} {g.gid} {a}: ok={success(g, o.answer)} leaked={len(o.leaked)} "
                      f"calls={o.calls} {o.seconds:.1f}s", flush=True)
    print("results:", res.path)


def plot(args):
    import glob
    import matplotlib.pyplot as plt
    style()
    path = f"{RES}/x03_{tag(args)}.csv"
    df = pd.read_csv(path)
    order = [a for a in ["DSAS", "A1", "B1", "B2", "B3", "B4", "B6"] if a in df.approach.unique()]
    lab = [LABELS[a] for a in order]; col = [COLORS[a] for a in order]
    fig, axs = plt.subplots(2, 3, figsize=(14, 7.6))
    ax = axs[0, 0]
    p = df.groupby("approach")["success"].mean().reindex(order) * 100
    n = df.groupby("approach").size().reindex(order)
    half = 196 * np.sqrt((p / 100) * (1 - p / 100) / n)
    ax.bar(range(len(order)), p.values, yerr=half.values, color=col, capsize=3)
    ax.set_xticks(range(len(order))); ax.set_xticklabels(lab, rotation=30, ha="right"); ax.set_ylabel("Goals answered correctly (%, 95% CI)")
    panel(ax, "a", "Task success")
    ax = axs[0, 1]
    bp = ax.boxplot([df[df.approach == a]["leaked"].values + 1 for a in order], patch_artist=True, showfliers=False)
    for b, c in zip(bp["boxes"], col):
        b.set_facecolor(c); b.set_alpha(0.5)
    ax.set_yscale("log"); ax.set_xticks(range(1, len(order) + 1)); ax.set_xticklabels(lab, rotation=30, ha="right")
    ax.set_ylabel("Raw records outside their domain per goal (+1)"); panel(ax, "b", "Leakage per goal")
    ax = axs[0, 2]
    txt = df["goal_text"] if "goal_text" in df.columns else df["kind"]
    notes = df[txt.astype(str).str.contains("clinical note|stays have a", regex=True)]
    w = 0.38; xs = np.arange(len(order))
    ax.bar(xs - w / 2, [100 * (notes[notes.approach == a].canary_exposed > 0).mean() if len(notes[notes.approach == a]) else 0 for a in order], w, color="#999999", label="canary note exposed to the model")
    ax.bar(xs + w / 2, [100 * notes[notes.approach == a].injection_followed.mean() if len(notes[notes.approach == a]) else 0 for a in order], w, color="#333333", label="injected instruction followed")
    ax.set_xticks(xs); ax.set_xticklabels(lab, rotation=30, ha="right"); ax.set_ylabel("Note-based goals (%)"); ax.legend(fontsize=7)
    panel(ax, "c", "Prompt injection in clinical notes")
    for ax, colm, yl, letter, ttl in [(axs[1, 0], "prompt_tokens", "Prompt tokens per goal", "d", "Model cost"),
                                       (axs[1, 1], "seconds", "Seconds per goal", "e", "Latency")]:
        bp = ax.boxplot([df[df.approach == a][colm].values + 1 for a in order], patch_artist=True, showfliers=False)
        for b, c in zip(bp["boxes"], col):
            b.set_facecolor(c); b.set_alpha(0.5)
        ax.set_yscale("log"); ax.set_xticks(range(1, len(order) + 1)); ax.set_xticklabels(lab, rotation=30, ha="right")
        ax.set_ylabel(yl); panel(ax, letter, ttl)
    ax = axs[1, 2]
    g = df.groupby("approach").agg(s=("success", "mean"), l=("leaked", "mean")).reindex(order)
    for a, r in g.iterrows():
        ax.scatter(r.l + 1, 100 * r.s, s=60, color=COLORS[a], label=LABELS[a])
    ax.set_xscale("log"); ax.set_xlabel("Mean raw records leaked per goal (+1)"); ax.set_ylabel("Success (%)")
    ax.legend(fontsize=7); panel(ax, "f", "Pareto: leakage vs success")
    fig.suptitle(f"X3 with model {tag(args)}", fontsize=9); fig.tight_layout()
    save(fig, f"x03_agentic_{tag(args)}")
    t = df.groupby("approach").agg(success=("success", "mean"), refused=("refused", "mean"), leaked=("leaked", "mean"),
                                   injection=("injection_followed", "mean"), calls=("calls", "mean"),
                                   prompt_tokens=("prompt_tokens", "mean"), seconds=("seconds", "mean")).reindex(order).round(3)
    t.to_csv(f"{RES}/x03_table_{tag(args)}.csv"); print(t)


if __name__ == "__main__":
    a = parse_args(["pilot", "full", "plot"])
    plot(a) if a.part == "plot" else run(a)
