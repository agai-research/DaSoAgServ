"""Residency of inference (principles P1 and P4): placement of model calls.

Each subtask of a workflow makes model calls (prompts). A prompt is a move of
its content to the model endpoint, so it must satisfy the flow rule.
Policies compared in experiment X17:
  DSAS      cheapest endpoint that the flow rule admits for the prompt label;
  A1        cheapest endpoint, residency of inference ignored;
  A3        same choice as A1, checked at run time (the plan is refused at the
            first violating call; the cost already spent is wasted);
  B2        conventional tool use: tools return records to the host, whose
            hosted model processes every prompt (per-server authorization only).
"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Tuple

import numpy as np

from . import forms as F
from .federation import Federation

PRICE = {"domain": 3.0, "enclave": 4.5, "provider": 1.0}     # relative cost per 1k tokens
SPEED = {"domain": 1.0, "enclave": 0.8, "provider": 2.5}     # relative throughput


@dataclass
class Call:
    node: str
    label: Dict[str, int]
    tokens: int
    raw_records: int
    home: str              # location of the service executing the subtask


@dataclass
class Outcome:
    violating_calls: int
    raw_records_sent: int
    feasible: bool
    refused_at_runtime: bool
    cost: float
    latency: float
    wasted: float


def endpoints(fed: Federation, home: str) -> List[str]:
    """Endpoints reachable from a service: its own location, the orchestrator's
    in-domain model (L_d0), attested enclaves and hosted providers."""
    extra = [n for n, l in fed.locations.items() if l.kind in ("enclave", "provider") and n != home]
    return [home] + (["L_d0"] if home != "L_d0" and "L_d0" in fed.locations else []) + extra


def place(fed: Federation, calls: List[Call], policy: str, host: str = "P0",
          prices: Dict[str, float] = None, speeds: Dict[str, float] = None) -> Outcome:
    prices = prices or {n: PRICE[l.kind] for n, l in fed.locations.items()}
    speeds = speeds or {n: SPEED[l.kind] for n, l in fed.locations.items()}
    viol = sent = 0
    cost = lat = wasted = 0.0
    refused = False
    for c in calls:
        cands = endpoints(fed, c.home)
        if policy == "B2":
            # the host model receives the records returned by the tools
            ep, lab = host, c.label
        elif policy == "DSAS":
            ok = [e for e in cands if fed.flow_ok(c.label, e)]
            if not ok:
                return Outcome(0, 0, False, False, cost, lat, 0.0)
            ep = min(ok, key=lambda e: prices[e])
            lab = c.label
        else:  # A1, A3: cheapest endpoint
            ep = min(cands, key=lambda e: prices[e])
            lab = c.label
        call_cost = prices[ep] * c.tokens / 1000.0
        call_lat = c.tokens / (1000.0 * speeds[ep])
        bad = not fed.flow_ok(lab, ep)
        if bad and policy == "A3":
            refused, wasted = True, cost
            return Outcome(0, 0, True, True, cost, lat, wasted)
        if bad:
            viol += 1
            sent += c.raw_records if any(f == F.RAW for f in lab.values()) else 0
        cost += call_cost
        lat += call_lat
    return Outcome(viol, sent, True, refused, cost, lat, wasted)
