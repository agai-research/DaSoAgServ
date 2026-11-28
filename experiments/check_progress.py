"""Is an LLM experiment complete? Compares the runs present in results/ with the runs
planned by the script, and lists the runs that crashed (they are re-run automatically
by launching the same command again).

Usage: python check_progress.py x03 full --model qwen2.5:7b-instruct
       python check_progress.py all full --model qwen2.5:7b-instruct
"""
from __future__ import annotations
import argparse
import os
import re

import pandas as pd

from common import RES


def expected(exp: str, part: str, limit=None, approaches=None) -> int:
    if exp == "x03":
        from x03_agentic import PLAN
        p = PLAN[part]; n = len(approaches) if approaches else len(p["approaches"])
        return (limit or p["goals"]) * p["sets"] * n
    if exp == "x01":
        n = limit or (30 if part == "pilot" else 500)
        return n * (len(approaches) if approaches else 2)
    if exp == "x09":
        from x09_context import PLAN, APPROACHES
        p = PLAN[part]; n = len(approaches) if approaches else len(APPROACHES)
        return p["sets"] * len(p["volumes"]) * (limit or p["goals"]) * n
    if exp == "x13":
        from x13_integrated import CONFIGS
        from llm_agents import make_goals
        from x03_agentic import setup
        T, _ = setup(0)
        goals = make_goals(T, 30, seed=900)
        per = 3 if part == "full" else 1
        n_exec = sum(min(per, len([g for g in goals if g.domain == d])) for d in ["d2", "d3", "d4", "d5"])
        return (5 if part == "full" else 1) + n_exec * (len(approaches) if approaches else len(CONFIGS))
    raise ValueError(exp)


def report(exp, part, model, limit=None, approaches=None):
    tagm = re.sub(r"[^A-Za-z0-9.]+", "-", f"local-{model}")
    path = os.path.join(RES, f"{exp}_{tagm}.csv")
    exp_n = expected(exp, part, limit, approaches)
    if not os.path.exists(path):
        print(f"{exp} ({part}) : aucun résultat — 0 / {exp_n} runs"); return False
    df = pd.read_csv(path)
    if approaches and "approach" in df.columns:
        mask = df["approach"].isin(approaches)
        if "part" in df.columns:
            mask = mask | df["part"].eq("plan")
        df = df[mask]
    err = df["error"].fillna("").astype(str) if "error" in df.columns else pd.Series([""] * len(df), index=df.index)
    crashed = df[err.str.startswith("crash")]
    ok = len(df) - len(crashed)
    complete = ok >= exp_n and len(crashed) == 0
    print(f"{exp} ({part}) : {ok} / {exp_n} runs réussis, {len(crashed)} en échec technique -> "
          + ("COMPLÈTE" if complete else "INCOMPLÈTE : relancez la même commande"))
    if len(crashed):
        print(crashed[["run_id", "error"]].head(10).to_string(index=False))
    return complete


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("exp", choices=["x03", "x01", "x13", "x09", "all"])
    ap.add_argument("part", choices=["pilot", "full"])
    ap.add_argument("--model", default=os.environ.get("DSAS_MODEL", "qwen2.5:7b-instruct"))
    ap.add_argument("--limit", type=int, default=None)
    ap.add_argument("--approaches", default=None)
    a = ap.parse_args()
    apps = a.approaches.split(",") if a.approaches else None
    for e in (["x03", "x01", "x13", "x09"] if a.exp == "all" else [a.exp]):
        report(e, a.part, a.model, a.limit, apps)
