"""Answerability analysis (Theorem 3).

Given a SQL goal and a partition of the database tables between domains,
classifies the goal into the cases of Theorem 3:

  a  decomposable aggregate (distributive/algebraic) answerable from
     per-domain releases — exactly with noise-free forms, with bounded
     error under DP (case b of the theorem);
  c  holistic aggregate (extremes, distinct counts, top-k, nested extreme)
     — answerable only approximately through mergeable summaries;
  d  needs record linkage across domains (cross-domain join or nested
     cross-domain selection) — needs a joint gate or a coarsened key;
  r  record-level answer — not answerable by any non-raw release.
"""
from __future__ import annotations
import math
from typing import Dict, List, Tuple

import sqlglot
from sqlglot import exp

DISTRIBUTIVE = (exp.Count, exp.Sum, exp.Avg)
HOLISTIC = (exp.Max, exp.Min)


def tables_of(tree) -> List[str]:
    return sorted({t.name.lower() for t in tree.find_all(exp.Table)})


def partition(tables: List[str], k: int) -> Dict[str, int]:
    """Round-robin assignment of the tables of one database to k domains
    (the order of the CREATE TABLE statements is kept)."""
    return {t: i % max(1, k) for i, t in enumerate(tables)}


IDENT = ("id", "name", "first_name", "last_name", "phone", "email", "address", "code", "url", "zip")


def _is_identifier(e) -> bool:
    cols = list(e.find_all(exp.Column))
    return bool(cols) and all(c.name.lower() in IDENT or c.name.lower().endswith("id") or c.name.lower().endswith("name")
                              for c in cols)


def _outer_expr_has_agg(e) -> bool:
    """Aggregate in the expression itself, not inside a nested subquery."""
    for node in e.walk():
        n = node[0] if isinstance(node, tuple) else node
        if isinstance(n, exp.Subquery) or (isinstance(n, exp.Select) and n is not e):
            continue
        if isinstance(n, exp.AggFunc):
            return True
    return False


def classify(sql: str, part: Dict[str, int]) -> Tuple[str, Dict]:
    try:
        tree = sqlglot.parse_one(sql, read="sqlite")
    except Exception:
        return "unparsed", {}
    tabs = tables_of(tree)
    doms = {part.get(t, 0) for t in tabs}
    cross = len(doms) > 1
    outer = tree if isinstance(tree, exp.Select) else next(tree.find_all(exp.Select), None)
    has_agg = any(True for _ in tree.find_all(exp.AggFunc))
    holistic = any(True for _ in tree.find_all(*HOLISTIC))
    distinct_count = any(isinstance(c.this, exp.Distinct) for c in tree.find_all(exp.Count))
    limit = outer is not None and outer.args.get("limit") is not None
    order = outer is not None and outer.args.get("order") is not None
    record_level = False
    if outer is not None:
        gb = outer.args.get("group")
        gcols = {g.sql() for g in gb.expressions} if gb else set()
        for e in outer.expressions:
            inner = e.this if isinstance(e, exp.Alias) else e
            if isinstance(inner, exp.Literal) or _outer_expr_has_agg(inner):
                continue
            # a non-aggregated output is record-level unless it is a (non-identifying) group key
            if inner.sql() not in gcols or _is_identifier(inner):
                record_level = True
    feats = dict(tables=len(tabs), domains=len(doms), cross=cross, agg=has_agg, holistic=holistic,
                 distinct=distinct_count, topk=bool(limit and order), record_level=record_level)
    if record_level:
        return "r", feats
    if cross:
        return "d", feats
    if holistic or distinct_count or (limit and order):
        return "c", feats
    if has_agg:
        return "a", feats
    return "r", feats


def answerable_by(system: str, cls: str) -> bool:
    """Which classes each system can answer without moving raw records."""
    if system == "B1":          # centralised lake: everything, but data leave their domains
        return cls in "acdr"
    if system == "B3":          # non-disclosive federated analysis: per-site distributive aggregates
        return cls == "a"
    if system == "DSAS":        # a exactly/noisily, c approximately; d needs a joint gate
        return cls in "ac"
    if system == "DSAS+joint":  # with a joint gate (MPC or attested enclave)
        return cls in "acd"
    raise ValueError(system)


def theorem3b_bound(L: float, dims: List[int], sens: List[float], eps: List[float]) -> float:
    """Expected error due to noise <= L * sum_i dim_i * Delta_i / eps_i."""
    return L * sum(k * s / e for k, s, e in zip(dims, sens, eps))


def linkage_lower_bound(eps: float) -> float:
    """Theorem 3(d): any eps-DP protocol errs on one of two neighbouring inputs w.p. >= 1/(1+e^eps)."""
    return 1.0 / (1.0 + math.exp(eps))


def linkage_budget(xi: float) -> float:
    """Budget needed to decide one link with error at most xi."""
    return math.log((1 - xi) / xi)
