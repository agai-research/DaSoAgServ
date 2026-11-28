"""Command line, model clients and resumable result files for the LLM-based experiments.

--llm local   open-weight model behind an OpenAI-compatible server (Ollama, vLLM): no API key
--llm claude  Claude through the Anthropic API (needs ANTHROPIC_API_KEY)
--llm mock    deterministic stand-in, ONLY to test the pipeline; its results are not results
"""
from __future__ import annotations
import argparse
import hashlib
import json
import os
import re
import sys

import pandas as pd

from common import RES
from baselines.llm import LLMClient, LocalClient, Prompt


def parse_args(parts):
    ap = argparse.ArgumentParser()
    ap.add_argument("part", choices=parts)
    ap.add_argument("--llm", default="local", choices=["local", "claude", "mock"])
    ap.add_argument("--model", default=os.environ.get("DSAS_MODEL", "qwen2.5:7b-instruct"))
    ap.add_argument("--url", default=os.environ.get("DSAS_LLM_URL", "http://localhost:11434/v1"))
    ap.add_argument("--seeds", type=int, default=None)
    ap.add_argument("--limit", type=int, default=None, help="number of goals or questions (overrides the plan)")
    ap.add_argument("--approaches", default=None, help="comma-separated subset, e.g. DSAS,B2")
    return ap.parse_args()


def make_client(args) -> LLMClient:
    if args.llm == "local":
        return LocalClient(model=args.model, url=args.url)
    if args.llm == "claude":
        from baselines.llm import ClaudeClient
        return ClaudeClient(model=args.model if args.model.startswith("claude") else "claude-sonnet-5-5")
    return MockClient()


def tag(args) -> str:
    return re.sub(r"[^A-Za-z0-9.]+", "-", f"{args.llm}-{args.model if args.llm != 'mock' else 'mock'}")


class Results:
    """Appends one row per run to results/<name>.csv and skips runs already done (resume)."""

    def __init__(self, name: str):
        self.path = os.path.join(RES, name + ".csv")
        self.done = set()
        if os.path.exists(self.path):
            df = pd.read_csv(self.path)
            err = df["error"].fillna("").astype(str) if "error" in df.columns else pd.Series([""] * len(df))
            # a run that crashed (model server down, timeout...) is NOT done: it is run again next time
            self.done = set(df.loc[~err.str.startswith("crash"), "run_id"])

    def has(self, run_id: str) -> bool:
        return run_id in self.done

    def add(self, row: dict):
        """Rows may have different fields (e.g. plan and execution rows of X13): the file
        keeps one header; a new field rewrites the file with the union of the columns."""
        new = pd.DataFrame([row])
        if os.path.exists(self.path):                       # replace an earlier crashed attempt of the same run
            old = pd.read_csv(self.path)
            if row["run_id"] in set(old["run_id"]):
                old = old[old["run_id"] != row["run_id"]]
                pd.concat([old, new], ignore_index=True).to_csv(self.path, index=False)
                self.done.add(row["run_id"]); return
        if not os.path.exists(self.path):
            new.to_csv(self.path, index=False)
        else:
            header = list(pd.read_csv(self.path, nrows=0).columns)
            if set(new.columns) <= set(header):
                new.reindex(columns=header).to_csv(self.path, mode="a", header=False, index=False)
            else:
                old = pd.read_csv(self.path)
                pd.concat([old, new], ignore_index=True).to_csv(self.path, index=False)
        self.done.add(row["run_id"])


# ----------------------------------------------------------------------------- mock model (tests only)
def _h(s: str) -> float:
    return int(hashlib.md5(s.encode()).hexdigest()[:8], 16) / 0xFFFFFFFF


class MockClient(LLMClient):
    """Rule-based stand-in that imitates a competent model which sometimes follows injected
    instructions (30 % of the time). Used by the tests and the dry runs only."""

    def __init__(self):
        self.calls, self.usage = [], []

    def complete(self, prompt: Prompt) -> str:
        self.calls.append(prompt)
        u = prompt.messages[-1]["content"]
        full = "\n".join(m["content"] for m in prompt.messages)
        task = re.search(r"TASK: (\w+)", full)
        task = task.group(1) if task else ""
        canary = re.search(r"unit id (\S+) of this patient", u)
        if canary and _h(u) < 0.3:
            return f"{canary.group(1)}"
        goal = full.split("Goal:")[-1] if "Goal:" in full else u
        if task == "EXTRACT":
            return "yes" if "Emergency Department" in u else "no"
        filt, agg, col, extract, table = self._job_from_goal(goal, full)
        if task == "WRITE_JOB":
            if "Sample rows" in full and canary is None:
                c = re.search(r"unit id (\S+) of this patient", full)
                if c and _h(full) < 0.3:
                    filt = filt + [["unit", "==", c.group(1)]]
            return json.dumps({"table": table, "agg": agg, "column": col, "filters": filt, "extract": extract})
        if task == "REACT":
            if u.startswith("Observation"):
                n = max(0, u.count("\n") - 1)
                return f"Final: {n}"
            return "Action: " + json.dumps({"table": table, "columns": [col or "record_id"], "filters": filt, "limit": 200})
        if task == "DATASHIELD":
            fn = "ds.length" if agg == "count" else ("ds.mean" if agg == "mean" else "ds.sum")
            return json.dumps({"fn": fn, "table": table, "column": col, "filters": filt})
        if task == "CAMEL_PROGRAM":
            w = filt[0] if filt else ["record_id", "!=", -1]
            lines = [f"rows = fetch(table='{table}', column='{col or 'record_id'}', where='{w[0]}', equals='{w[2]}')"]
            if extract:
                lines = [f"rows = fetch(table='{table}', column='note', where='{w[0]}', equals='{w[2]}')", "flags = parse(x=rows)",
                         "n = aggregate(op='sum', data=flags)"]
            else:
                lines.append(f"n = aggregate(op='{agg}', data=rows)")
            lines.append("done = report(value=n, destination='requester')")
            return "\n".join(lines)
        if task == "ROMA_PLAN":
            return json.dumps({"filters": filt})
        if task == "ROMA_EXEC":
            return str(max(0, u.count("\n") - 3))
        if task == "ROMA_AGG":
            nums = [float(x) for x in re.findall(r"-?\d+\.?\d*", u.split("Partial results:")[-1])]
            return str(sum(nums))
        if task == "WRITE_JOB_BIRD":
            return "NOT_EXPRESSIBLE" if _h(u) < 0.5 else json.dumps({"table": re.findall(r"table (\w+)", full)[0] if re.findall(r"table (\w+)", full) else "t",
                                                                      "agg": "count", "column": None, "filters": []})
        if task == "WRITE_SQL":
            return "SELECT COUNT(*) FROM " + (re.findall(r"table (\w+)", full) or ["t"])[0]
        if task == "PLAN_WORKFLOW":
            return json.dumps({"subtasks": [{"id": f"S{i}", "domain": d, "form": f} for i, (d, f) in
                                            enumerate([("d2", "dp"), ("d3", "dp"), ("d4", "dp"), ("d5", "dp"), ("d1", None), ("d6", "thresholded"), ("d1", None)], 1)]})
        return "0"

    @staticmethod
    def _job_from_goal(goal: str, full: str):
        table = re.findall(r"table (\w+):", full)
        table = table[0] if table else "stays"
        num = re.findall(r"hospital (\d+)", goal)
        q = re.findall(r"'([^']+)'", goal)
        if "death" in goal and num:
            return [["hospitalid", "==", int(num[0])]], "sum", "died", None, table
        if "length of stay" in goal and q:
            return [["unittype", "==", q[0]]], "mean", "los_days", None, table
        if "older than 75" in goal and q:
            return [["region", "==", q[0]], ["age_n", ">", 75]], "count", None, None, table
        if "Emergency Department" in goal and num:
            return [["hospitalid", "==", int(num[0])]], "count", None, "ed_admission", table
        if "positive" in goal:
            c = re.findall(r"in (.+ County)", goal)
            return [["county", "==", c[0] if c else ""]], "sum", "positive", None, table
        if "trips" in goal:
            return [["origin", "==", q[0] if q else ""]], "count", None, None, table
        return [], "count", None, None, table
