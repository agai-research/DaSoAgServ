"""Job language J (Section 4.2 of the article).

A job is a declarative aggregation over one table of a domain:
selection, filtering, optional record-local extraction, grouping, and an
aggregate of clipped values with a bound on the contribution of one unit.
Arbitrary code is not part of the language, so the sensitivity of every
job is known statically.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Any, Callable, Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

AGGS = {"count", "sum", "mean"}
OPS = {"==", "!=", "<", "<=", ">", ">=", "in", "notin"}

# record-local extraction functions (the in-domain extractor α_ex of Definition 6
# maps the text of one unit to a value of a closed schema; here deterministic stand-ins)
EXTRACTORS: Dict[str, Callable[[pd.Series], pd.Series]] = {
    "len": lambda s: s.astype(str).str.len(),
    "has_digit": lambda s: s.astype(str).str.contains(r"\d").astype(int),
}


class JobRejected(Exception):
    """Raised by the syntactic check K1 when a job is outside J."""


@dataclass
class Job:
    table: str
    agg: str
    column: Optional[str] = None
    filters: List[Tuple[str, str, Any]] = field(default_factory=list)
    group_by: List[str] = field(default_factory=list)
    clip: Tuple[float, float] = (0.0, 1.0)
    unit: str = "unit"
    max_contrib: int = 1
    extract: Optional[str] = None
    label: Dict[str, int] = field(default_factory=dict)   # label of the job artifact
    text: str = ""                                          # free-text part (comments, rationale)

    def key(self) -> str:
        return f"{self.table}|{self.agg}|{self.column}|{sorted(map(str, self.filters))}|{self.group_by}"


def validate(job: Job, schema: Dict[str, List[str]]) -> None:
    """Syntactic membership test of K1 (no code, known columns, known aggregates)."""
    if job.agg not in AGGS:
        raise JobRejected(f"aggregate {job.agg!r} not in J")
    if job.table not in schema:
        raise JobRejected(f"unknown table {job.table!r}")
    cols = set(schema[job.table])
    for c, op, _ in job.filters:
        if op not in OPS or c not in cols:
            raise JobRejected(f"filter {c} {op} not allowed")
    for g in job.group_by:
        if g not in cols:
            raise JobRejected(f"group-by column {g!r} unknown")
    if job.agg != "count" and (job.column not in cols):
        raise JobRejected("aggregate column unknown")
    if job.unit not in cols:
        raise JobRejected("unit column unknown")
    if job.extract is not None and job.extract not in EXTRACTORS:
        raise JobRejected("extraction function not registered")
    if job.max_contrib < 1 or job.clip[0] > job.clip[1]:
        raise JobRejected("invalid contribution bound")


def sensitivity(job: Job) -> Tuple[float, float]:
    """(l1-sensitivity of counts, l1-sensitivity of sums) for unit-level neighbours."""
    m = job.max_contrib
    return float(m), float(m) * max(abs(job.clip[0]), abs(job.clip[1]))


def _apply_filters(df: pd.DataFrame, filters) -> pd.DataFrame:
    for c, op, v in filters:
        if op in ("in", "notin") and not isinstance(v, (list, tuple, set)):
            v = [v]                       # a single value written without brackets (frequent in model output)
        s = df[c]
        if op == "==": df = df[s == v]
        elif op == "!=": df = df[s != v]
        elif op == "<": df = df[s < v]
        elif op == "<=": df = df[s <= v]
        elif op == ">": df = df[s > v]
        elif op == ">=": df = df[s >= v]
        elif op == "in": df = df[s.isin(v)]
        elif op == "notin": df = df[~s.isin(v)]
    return df


def execute(job: Job, df: pd.DataFrame) -> Tuple[Dict[Any, float], Dict[Any, float], Dict[Any, frozenset]]:
    """Exact evaluation inside the domain.

    Returns (counts, sums, unit-sets) per group. Contributions are bounded by
    keeping at most `max_contrib` rows per unit and clipping values.
    """
    d = _apply_filters(df, job.filters)
    d = d.groupby(job.unit, sort=False).head(job.max_contrib)
    if job.extract:
        d = d.assign(_v=EXTRACTORS[job.extract](d[job.column]))
        col = "_v"
    else:
        col = job.column
    if col is not None and job.agg != "count":
        d = d.assign(_c=pd.to_numeric(d[col], errors="coerce").fillna(0).clip(*job.clip))
    keys = job.group_by or None
    if keys:
        g = d.groupby(keys, sort=True)
        counts = g.size().to_dict()
        sums = g["_c"].sum().to_dict() if "_c" in d else {k: 0.0 for k in counts}
        units = g[job.unit].apply(lambda s: frozenset(s.tolist())).to_dict()
    else:
        counts = {(): float(len(d))}
        sums = {(): float(d["_c"].sum()) if "_c" in d else 0.0}
        units = {(): frozenset(d[job.unit].tolist())}
    return counts, sums, units
