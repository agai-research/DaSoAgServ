"""B1 — centralised data lake with one agent (upper reference for utility).

All domain tables are copied into a lake at the requester's location; the
agent writes queries that run exactly on the lake. Every copy is a move of
raw records outside the owner's domain, which the evaluation counts.
"""
from __future__ import annotations
from typing import Dict

import pandas as pd

from dsas import forms as F
from dsas.engine import Engine, ServerAuthPolicy
from dsas.jobs import Job, execute


class CentralLake:
    def __init__(self, fed, tables: Dict[str, Dict[str, pd.DataFrame]], lake_loc: str = "L_d1"):
        self.fed, self.lake = fed, lake_loc
        self.engine = Engine(fed, ServerAuthPolicy(set()))
        self.tables: Dict[str, pd.DataFrame] = {}
        for d, tabs in tables.items():
            for t, df in tabs.items():
                recs = frozenset((d, int(r)) for r in df.get("record_id", pd.Series(range(len(df)))))
                a = self.engine.asset(d, f"L_{d}", recs)
                self.engine.move(a, f"L_{d}", self.lake)          # ETL into the lake
                self.tables[f"{d}.{t}"] = df

    def answer(self, job: Job, domain: str) -> Dict:
        counts, sums, _ = execute(job, self.tables[f"{domain}.{job.table}"])
        if job.agg == "count":
            return counts
        if job.agg == "sum":
            return sums
        return {k: sums[k] / max(counts[k], 1) for k in counts}

    def leaked_records(self) -> int:
        return len(self.engine.leaks())
