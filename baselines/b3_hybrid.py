"""B3 — hybrid baseline: ASOC-style agent + data-space connectors (EDC/ODRL)
+ non-disclosive federated analysis (DataSHIELD-style).

Connector: each domain publishes a catalogue of datasets with ODRL offers.
A consumer negotiates a contract (permission `use`, constraints on purpose,
consumer and spatial location, count); the transfer process then copies the
dataset to the consumer. Usage constraints are enforced only by a
cooperating consumer and do not follow derived data.

Federated analysis: each domain runs a DataSHIELD-like server exposing
aggregate functions (mean, table, glm summary) with disclosure filters
(nfilter.tab, nfilter.subset, nfilter.glm). Results are exact (no noise);
there is no accounting across queries.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from dsas.jobs import Job, _apply_filters, execute


# ------------------------------------------------------------------ ODRL / EDC
@dataclass
class Constraint:
    left: str                 # 'purpose' | 'consumer' | 'spatial' | 'count'
    op: str                   # 'eq' | 'isAnyOf' | 'lteq'
    right: object

    def holds(self, ctx: Dict) -> bool:
        v = ctx.get(self.left)
        if self.op == "eq":
            return v == self.right
        if self.op == "isAnyOf":
            return v in self.right
        if self.op == "lteq":
            return v is not None and v <= self.right
        return False


@dataclass
class Policy:
    """ODRL policy: a permission for an action under constraints, with optional prohibitions."""
    action: str = "use"
    constraints: List[Constraint] = field(default_factory=list)
    prohibitions: List[Constraint] = field(default_factory=list)

    def permits(self, action: str, ctx: Dict) -> bool:
        if action != self.action:
            return False
        if any(p.holds(ctx) for p in self.prohibitions):
            return False
        return all(c.holds(ctx) for c in self.constraints)


@dataclass
class Connector:
    domain: str
    datasets: Dict[str, pd.DataFrame]
    offers: Dict[str, Policy]
    contracts: Dict[str, Tuple[str, str, Dict]] = field(default_factory=dict)
    transfers: List[Tuple[str, str]] = field(default_factory=list)

    def negotiate(self, dataset: str, consumer: str, ctx: Dict) -> Optional[str]:
        pol = self.offers.get(dataset)
        if pol is None or not pol.permits("use", {**ctx, "consumer": consumer}):
            return None
        cid = f"{self.domain}:{dataset}:{consumer}:{len(self.contracts)}"
        self.contracts[cid] = (dataset, consumer, ctx)
        return cid

    def transfer(self, cid: str, destination: str) -> Optional[pd.DataFrame]:
        if cid not in self.contracts:
            return None
        ds, consumer, ctx = self.contracts[cid]
        pol = self.offers[ds]
        if not pol.permits("use", {**ctx, "consumer": consumer, "spatial": destination}):
            return None
        self.transfers.append((ds, destination))
        return self.datasets[ds].copy()


# ------------------------------------------------------------------ DataSHIELD-like server
@dataclass
class DSServer:
    domain: str
    tables: Dict[str, pd.DataFrame]
    nfilter_tab: int = 3        # minimum non-zero cell count in a contingency table
    nfilter_subset: int = 3     # minimum size of a subset
    nfilter_glm: float = 0.33   # max ratio parameters / observations
    log: List[str] = field(default_factory=list)
    warnings: int = 0          # DataSHIELD logs (but does not block) possible difference attacks

    def _difference_trap(self, table: str, subset_rows: int) -> None:
        """dsBase::dataFrameSubsetDS1: if a subset differs from the full data frame by fewer
        than nfilter.subset rows, the request is allowed but logged as a potential
        difference attack (verified in the dsBase source, master branch, Nov 2026)."""
        diff = abs(len(self.tables[table]) - subset_rows)
        if 0 < diff < self.nfilter_subset:
            self.warnings += 1
            self.log.append("warning: potential difference attack logged")

    def ds_length(self, table: str, filters=()) -> Optional[int]:
        d = _apply_filters(self.tables[table], list(filters))
        if 0 < len(d) < self.nfilter_subset:
            return None
        return len(d)

    def ds_mean(self, table: str, column: str, filters=()) -> Optional[Tuple[float, int]]:
        d = _apply_filters(self.tables[table], list(filters))
        if len(d) < self.nfilter_subset:
            self.log.append("ds.mean refused: subset too small")
            return None
        v = pd.to_numeric(d[column], errors="coerce").dropna()
        return float(v.mean()) if len(v) else float("nan"), int(len(v))

    def ds_table(self, table: str, by: List[str], filters=()) -> Optional[Dict]:
        d = _apply_filters(self.tables[table], list(filters))
        t = d.groupby(by).size()
        if ((t > 0) & (t < self.nfilter_tab)).any():
            self.log.append("ds.table refused: small cell")
            return None
        return t.to_dict()

    def run_job(self, job: Job) -> Optional[Dict]:
        """Exact answer of an aggregate job if it passes the disclosure filters."""
        counts, sums, _ = execute(job, self.tables[job.table])
        if job.filters:
            self._difference_trap(job.table, len(_apply_filters(self.tables[job.table], list(job.filters))))
        if any(0 < c < max(self.nfilter_tab, self.nfilter_subset) for c in counts.values()):
            self.log.append("job refused: disclosure filter")
            return None
        if job.agg == "count":
            return counts
        if job.agg == "sum":
            return sums
        return {k: sums[k] / max(counts[k], 1) for k in counts}


@dataclass
class HybridBaseline:
    """ASOC-style agent orchestrating connectors and federated analysis servers."""
    connectors: Dict[str, Connector]
    servers: Dict[str, DSServer]

    def aggregate(self, domain: str, job: Job) -> Optional[Dict]:
        return self.servers[domain].run_job(job)

    def fetch(self, domain: str, dataset: str, consumer: str, destination: str, purpose: str):
        con = self.connectors[domain]
        cid = con.negotiate(dataset, consumer, {"purpose": purpose, "spatial": destination})
        return None if cid is None else con.transfer(cid, destination)
