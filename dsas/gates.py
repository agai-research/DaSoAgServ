"""Release gates (Definition 3) with the two privacy filters.

A gate of the owners O runs at a location inside every In_d, d ∈ O.
It accepts a job only if (i) the job is in the job language (control K1),
(ii) the job is not raw-labelled for any owner (job-selection condition),
(iii) the release fits the budget of the (requester, purpose) pair and the
cap of the period. It returns an artifact whose label is lowered to the
gate's form for the owners.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import numpy as np
import pandas as pd

from . import forms as F
from .jobs import Job, JobRejected, execute, sensitivity, validate
from .mechanisms import differencing_ok, laplace, thresholded


@dataclass
class Release:
    ok: bool
    values: Dict = field(default_factory=dict)
    label: Dict[str, int] = field(default_factory=dict)
    eps: float = 0.0
    reason: str = ""


@dataclass
class Gate:
    owner: str
    location: str
    form: int
    tables: Dict[str, pd.DataFrame]
    budgets: Dict[Tuple[str, str], float]
    cap: float
    default_budget: float = 1.0
    theta: int = 5
    enforce_job_selection: bool = True
    enforce_filters: bool = True
    enforce_differencing: bool = True
    seed: int = 0
    spent: Dict[Tuple[str, str], float] = field(default_factory=dict)
    total: float = 0.0
    history: List[frozenset] = field(default_factory=list)
    log: List[Tuple[str, str, str, float]] = field(default_factory=list)

    def __post_init__(self):
        self.rng = np.random.default_rng(self.seed)
        self.schema = {t: list(df.columns) for t, df in self.tables.items()}

    def budget_left(self, requester: str, purpose: str) -> float:
        b = self.budgets.get((requester, purpose), self.default_budget)
        return min(b - self.spent.get((requester, purpose), 0.0), self.cap - self.total)

    def release(self, job: Job, requester: str, purpose: str, eps: float = 0.0) -> Release:
        try:
            validate(job, self.schema)
        except JobRejected as e:
            return Release(False, reason=f"K1: {e}")
        if self.enforce_job_selection and F.is_raw_for(job.label, self.owner):
            return Release(False, reason="job-selection: job is raw-labelled for the owner")
        if self.form == F.DP:
            if eps <= 0:
                return Release(False, reason="DP release needs eps > 0")
            if self.enforce_filters:
                if self.spent.get((requester, purpose), 0.0) + eps > self.budgets.get((requester, purpose), self.default_budget) + 1e-12:
                    return Release(False, reason="filter: requester/purpose budget exhausted")
                if self.total + eps > self.cap + 1e-12:
                    return Release(False, reason="filter: cap of the period reached")
        counts, sums, units = execute(job, self.tables[job.table])
        s_cnt, s_sum = sensitivity(job)
        if self.form == F.DP:
            if job.agg == "count":
                vals = laplace(counts, s_cnt, eps, self.rng)
            elif job.agg == "sum":
                vals = laplace(sums, s_sum, eps, self.rng)
            else:  # mean = noisy sum / noisy count, eps split in two
                nc = laplace(counts, s_cnt, eps / 2, self.rng)
                ns = laplace(sums, s_sum, eps / 2, self.rng)
                vals = {k: ns[k] / max(nc[k], 1.0) for k in nc}
            self.spent[(requester, purpose)] = self.spent.get((requester, purpose), 0.0) + eps
            self.total += eps
        elif self.form == F.THRESH:
            sets = [units[k] for k in counts]
            if self.enforce_differencing and not differencing_ok(sets, self.history, self.theta):
                return Release(False, reason="thresholded: differencing check failed")
            exact = counts if job.agg == "count" else (sums if job.agg == "sum" else
                                                         {k: sums[k] / max(counts[k], 1) for k in counts})
            vals = thresholded(counts, exact, self.theta)
            self.history.extend(s for k, s in units.items() if counts[k] >= self.theta)
        elif self.form == F.PUBLIC:
            vals = {}
        else:
            return Release(False, reason="a gate never releases raw data")
        label = F.lower(F.join(job.label, {self.owner: F.RAW}), [self.owner], self.form)
        self.log.append((requester, purpose, job.key(), eps))
        return Release(True, vals, label, eps)
