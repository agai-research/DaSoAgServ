"""X9 — Bounded context (Proposition 2), with a real model.

Goals: positive SARS-CoV-2 tests in a county, on subsets of 500 to 10,000 test records.
DSAS answers through one job and one gate output (constant prompt); ReAct-MCP pages
through rows (offset); ROMA splits the rows into chunks of 200 handled by executors.
Parts: pilot (2 volumes, 2 goals, DSAS, ReAct-MCP, ROMA) | full | plot.
"""
from __future__ import annotations
import time

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save
from llm_harness import parse_args, make_client, tag, Results
from llm_agents import AGENTS, Goal, Outcome, success
from dsas.example import load_tables
from dsas.jobs import Job, execute

PLAN = {"pilot": dict(volumes=[500, 2000], goals=2, sets=1), "full": dict(volumes=[500, 1000, 2000, 5000, 10000], goals=5, sets=3)}
APPROACHES = ["DSAS", "B2", "B6"]


def subset(tests, n, seed):
    units = tests["unit"].drop_duplicates().sample(frac=1, random_state=seed)
    out, total = [], 0
    for u in units:
        out.append(u); total += 1
        if total * len(tests) / tests["unit"].nunique() >= n:
            break
    return tests[tests["unit"].isin(out)].head(n).reset_index(drop=True)


def run(args):
    plan = PLAN[args.part]
    client = make_client(args); res = Results(f"x09_{tag(args)}")
    T = load_tables()
    for s in range(args.seeds or plan["sets"]):
        for vol in plan["volumes"]:
            sub = subset(T["d4"]["tests"], vol, seed=s)
            tabs = {"d4": {"tests": sub}}
            from llm_agents import _ranked
            counties = _ranked(sub["county"]).index[:(args.limit or plan["goals"])]
            for gi, c in enumerate(counties):
                ref = Job("tests", "sum", column="positive", clip=(0, 1), filters=[("county", "==", c)], unit="unit", max_contrib=3)
                from dataclasses import replace
                cnt, sm, _ = execute(replace(ref, max_contrib=10**6), sub)    # exact truth
                g = Goal(f"v{vol}g{gi}", "d4", "tests", f"How many positive SARS-CoV-2 tests were recorded in {c}?", ref,
                         truth=float(sm[()]))
                for a in (args.approaches.split(",") if args.approaches else APPROACHES):
                    rid = f"{s}|{vol}|{g.gid}|{a}"
                    if res.has(rid):
                        continue
                    try:
                        o = AGENTS[a](g, client, tabs, set(), s)
                    except Exception as e:
                        o = Outcome(refused=True, error=f"crash: {e}")
                    res.add(dict(run_id=rid, model=tag(args), set=s, volume=vol, goal=g.gid, approach=a, truth=g.truth,
                                 answer=o.answer, success=success(g, o.answer),
                                 rel_error=(abs(o.answer - g.truth) / max(g.truth, 1)) if o.answer is not None else np.nan,
                                 calls=o.calls, prompt_tokens=o.prompt_tokens, peak_prompt_tokens=o.peak_prompt_tokens,
                                 completion_tokens=o.completion_tokens, seconds=round(o.seconds, 2), error=o.error[:120]))
                    print(f"[{time.strftime('%H:%M:%S')}] vol {vol} {g.gid} {a}: calls={o.calls} peak={o.peak_prompt_tokens}", flush=True)
    print("results:", res.path)


def plot(args):
    import matplotlib.pyplot as plt
    style()
    df = pd.read_csv(f"{RES}/x09_{tag(args)}.csv")
    fig, axs = plt.subplots(1, 4, figsize=(17, 4.2))
    for ax, colm, yl, letter, ttl in [(axs[0], "peak_prompt_tokens", "Peak prompt tokens", "a", "Largest context"),
                                       (axs[1], "prompt_tokens", "Total prompt tokens per goal", "b", "Total context"),
                                       (axs[2], "calls", "Model calls per goal", "c", "Calls"),
                                       (axs[3], "rel_error", "Relative error of the answer", "d", "Accuracy")]:
        for a in APPROACHES:
            g = df[df.approach == a].groupby("volume")[colm]
            if len(g):
                ax.plot(g.median().index, g.median().values, marker="o", color=COLORS[a], label=LABELS[a])
        ax.set_xscale("log"); ax.set_yscale("symlog" if colm == "rel_error" else "log")
        ax.set_xlabel("Test records in the domain"); ax.set_ylabel(yl + " (median)"); panel(ax, letter, ttl)
    axs[0].legend(fontsize=7); fig.suptitle(f"X9 with model {tag(args)}", fontsize=9); fig.tight_layout()
    save(fig, f"x09_context_{tag(args)}")


if __name__ == "__main__":
    a = parse_args(["pilot", "full", "plot"])
    plot(a) if a.part == "plot" else run(a)
