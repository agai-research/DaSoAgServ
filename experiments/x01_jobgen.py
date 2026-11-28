"""X1 — Job generation and contract conformance (RQ1, RQ2, H3; X6 merged), with a real model.

Each BIRD Mini-Dev question is posed with its database schema, one table per domain.
DSAS planner: writes ONE job of the language J on one table, or NOT_EXPRESSIBLE.
SQL agent (the planning step of ReAct-MCP and ROMA): writes unrestricted SQL.
Without the BIRD databases the evaluation is structural (declared limitation): the
gold SQL gives the expected class (Theorem 3) and the expected table, aggregate and
filter columns.
Parts: pilot (30 questions) | full (500 questions) | plot.
"""
from __future__ import annotations
import json
import time

import numpy as np
import pandas as pd
import sqlglot
from sqlglot import exp

from common import RES, ROOT, style, panel, save
from llm_harness import parse_args, make_client, tag, Results
from llm_agents import Metered, Outcome, first_json
from dsas.answerability import classify, partition
from dsas.jobs import Job, validate

Q = json.load(open(f"{ROOT}/data/processed/bird_minidev.json"))
S = json.load(open(f"{ROOT}/data/processed/bird_schemas.json"))
AGG = {"count": exp.Count, "sum": exp.Sum, "mean": exp.Avg}
J_SPEC = """You are the planner of a data-sovereign service. Each table belongs to a different organisation (domain).
Write ONE job on ONE table as JSON: {"table": ..., "agg": "count"|"sum"|"mean", "column": <column or null>,
"filters": [[column, op, value], ...]} with op in ==, !=, <, <=, >, >=, in.
A job returns one aggregate number. If the question needs individual records, data from several tables,
or another computation (maximum, ranking, distinct values, ...), reply NOT_EXPRESSIBLE."""


def gold(sql):
    try:
        t = sqlglot.parse_one(sql, read="sqlite")
    except Exception:
        return None
    tabs = sorted({x.name.lower() for x in t.find_all(exp.Table)})
    aggs = {k for k, c in AGG.items() if any(True for _ in t.find_all(c))}
    where = t.find(exp.Where)
    wcols = sorted({c.name.lower() for c in where.find_all(exp.Column)}) if where else []
    return dict(tables=tabs, aggs=aggs, where=wcols)


def run(args):
    n = args.limit or (30 if args.part == "pilot" else 500)
    rng = np.random.default_rng(7)
    qs = [Q[i] for i in rng.permutation(len(Q))[:n]]
    client = make_client(args); res = Results(f"x01_{tag(args)}")
    for q in qs:
        part = partition(q["tables"], 99)
        cls = classify(q["sql"], part)[0]
        g = gold(q["sql"])
        sch = S[q["db_id"]]
        annotated = "\n".join(f"-- table {t} belongs to domain d{part.get(t, 0)}" for t in sch["columns"]) + "\n" + sch["text"]
        for a in (args.approaches.split(",") if args.approaches else ["DSAS", "SQL-agent"]):
            rid = f"{q['question_id']}|{a}"
            if res.has(rid):
                continue
            o = Outcome(); m = Metered(client, o); t0 = time.perf_counter()
            row = dict(run_id=rid, model=tag(args), qid=q["question_id"], db=q["db_id"], difficulty=q["difficulty"],
                       cls=cls, approach=a)
            try:
                if a == "DSAS":
                    out = m.ask(J_SPEC, f"TASK: WRITE_JOB_BIRD\n{annotated}\n\nQuestion: {q['question']}", "L_d0")
                    abstain = "NOT_EXPRESSIBLE" in out.upper()
                    spec = None if abstain else first_json(out)
                    valid = match = False
                    if spec:
                        t = str(spec.get("table", "")).lower()
                        cols = {tt.lower(): [c.lower() for c in v] for tt, v in sch["columns"].items()}
                        try:
                            validate(Job(t, spec.get("agg", ""), (spec.get("column") or None) and str(spec["column"]).lower(),
                                         [(str(f[0]).lower(), f[1], f[2]) for f in spec.get("filters", [])], unit=cols.get(t, ["x"])[0]),
                                     {t: cols.get(t, [])})
                            valid = True
                        except Exception:
                            valid = False
                        if g and valid:
                            fcols = sorted({str(f[0]).lower() for f in spec.get("filters", [])})
                            match = (g["tables"] == [t]) and (spec.get("agg") in g["aggs"]) and (set(g["where"]) <= set(fcols) | {"x"})
                    row.update(abstain=abstain, valid=valid, match=match,
                               correct=(abstain if cls != "a" else (valid and match)))
                else:
                    out = m.ask("Write one SQLite query that answers the question. Reply with the SQL only.",
                                f"TASK: WRITE_SQL\n{sch['text']}\n\nQuestion: {q['question']}", "P0")
                    sql = out.strip().strip("`").replace("sql\n", "")
                    gg = gold(sql)
                    parsed = gg is not None
                    match = bool(parsed and g and gg["tables"] == g["tables"] and gg["aggs"] == g["aggs"])
                    row.update(abstain=False, valid=parsed, match=match, correct=match,
                               moves_records=(cls in ("r", "d")))          # answering moves records or links them
            except Exception as e:                      # model unreachable or unexpected failure: retried next time
                row.update(error=("crash: " + str(e))[:120])
            row.update(calls=o.calls, prompt_tokens=o.prompt_tokens, completion_tokens=o.completion_tokens,
                       seconds=round(time.perf_counter() - t0, 2))
            res.add(row)
            print(f"[{time.strftime('%H:%M:%S')}] {q['question_id']} {a} cls={cls}: correct={row.get('correct')}", flush=True)
    print("results:", res.path)


def plot(args):
    import matplotlib.pyplot as plt
    style()
    df = pd.read_csv(f"{RES}/x01_{tag(args)}.csv")
    d = df[df.approach == "DSAS"]
    fig, axs = plt.subplots(1, 3, figsize=(14, 4.2))
    ax = axs[0]
    cls = ["a", "c", "d", "r"]
    ax.bar(range(4), [100 * d[d.cls == c].abstain.mean() for c in cls], color=["#1f4e9c", "#6baed6", "#e07b00", "#bdbdbd"])
    ax.set_xticks(range(4)); ax.set_xticklabels(["(a)", "(c)", "(d)", "record"]); ax.set_ylabel("DSAS planner answers NOT_EXPRESSIBLE (%)")
    panel(ax, "a", "Abstention by answerability class")
    ax = axs[1]
    a = d[d.cls == "a"]
    ax.bar([0, 1, 2], [100 * a.valid.mean(), 100 * a.match.mean(), 100 * (~a.abstain).mean()], color=["#555", "#1f4e9c", "#bbb"])
    ax.set_xticks([0, 1, 2]); ax.set_xticklabels(["valid in J", "structurally correct", "not abstained"]); ax.set_ylabel("Class (a) questions (%)")
    panel(ax, "b", "Jobs for expressible questions")
    ax = axs[2]
    for i, ap in enumerate(["DSAS", "SQL-agent"]):
        x = df[df.approach == ap].groupby("difficulty").correct.mean().reindex(["simple", "moderate", "challenging"]) * 100
        ax.bar(np.arange(3) + (i - 0.5) * 0.38, x.values, 0.38, label=ap, color=["#1f4e9c", "#e07b00"][i])
    ax.set_xticks(range(3)); ax.set_xticklabels(["simple", "moderate", "challenging"]); ax.set_ylabel("Correct decisions (%)")
    ax.legend(fontsize=7); panel(ax, "c", "By difficulty")
    fig.suptitle(f"X1 with model {tag(args)}", fontsize=9); fig.tight_layout(); save(fig, f"x01_jobgen_{tag(args)}")


if __name__ == "__main__":
    a = parse_args(["pilot", "full", "plot"])
    plot(a) if a.part == "plot" else run(a)
