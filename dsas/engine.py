"""Execution model (Definition 5): states, events, traces, views.

The engine keeps, for every artifact, its presence set, its label (computed
by the engine, never by an agent) and its ground-truth provenance: the set
of raw records (canaries included) whose content it carries. Ground truth is
used only by the evaluation to detect leaks; enforcement uses labels.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from itertools import count
from typing import Dict, FrozenSet, List, Optional, Set, Tuple

from . import forms as F
from .federation import Federation

_ids = count()


@dataclass
class Artifact:
    id: int
    label: Dict[str, int]
    pres: Set[str]
    raw_records: FrozenSet[Tuple[str, int]] = frozenset()  # ground truth: (domain, record id)
    data_dependent: bool = True                           # ground truth: does content depend on inputs?
    kind: str = "data"


@dataclass
class Event:
    kind: str           # 'op' | 'gate' | 'move'
    artifact: int
    src: Optional[str]
    dst: str
    allowed: bool
    reason: str = ""


class Engine:
    """Applies the OP / GATE / MOVE rules under an enforcement policy.

    policy.check_move(engine, artifact, src, dst) -> (allowed, reason)
    """

    def __init__(self, fed: Federation, policy):
        self.fed, self.policy = fed, policy
        self.arts: Dict[int, Artifact] = {}
        self.trace: List[Event] = []

    # ---- rules
    def asset(self, d: str, loc: str, records: FrozenSet[Tuple[str, int]]) -> Artifact:
        a = Artifact(next(_ids), {d: F.RAW}, {loc}, frozenset(records))
        self.arts[a.id] = a
        return a

    def op(self, inputs: List[Artifact], loc: str, data_dependent: bool = True, kind: str = "data") -> Optional[Artifact]:
        if not all(loc in a.pres for a in inputs):
            self.trace.append(Event("op", -1, None, loc, False, "inputs not present"))
            return None
        lab = F.join(*[a.label for a in inputs])
        recs = frozenset().union(*[a.raw_records for a in inputs]) if data_dependent else frozenset()
        a = Artifact(next(_ids), lab, {loc}, recs, data_dependent, kind)
        self.arts[a.id] = a
        self.trace.append(Event("op", a.id, None, loc, True))
        return a

    def gate_output(self, label: Dict[str, int], loc: str, kind: str = "data") -> Artifact:
        a = Artifact(next(_ids), label, {loc}, frozenset(), True, kind)
        self.arts[a.id] = a
        self.trace.append(Event("gate", a.id, None, loc, True))
        return a

    def move(self, a: Artifact, src: str, dst: str) -> bool:
        if src not in a.pres:
            self.trace.append(Event("move", a.id, src, dst, False, "not present at source"))
            return False
        ok, why = self.policy.check_move(self, a, src, dst)
        self.trace.append(Event("move", a.id, src, dst, ok, why))
        if ok:
            a.pres.add(dst)
        return ok

    # ---- evaluation helpers (ground truth)
    def leaks(self) -> Set[Tuple[str, int]]:
        """Raw records present outside In_d of their owner d."""
        out = set()
        for a in self.arts.values():
            for (d, rid) in a.raw_records:
                if a.pres - self.fed.inside(d):
                    out.add((d, rid))
        return out

    def view(self, X: Set[str]) -> List[Tuple]:
        """view_X(tau): artifacts that reach a location of X, in order (by content provenance)."""
        v = []
        for e in self.trace:
            if e.allowed and e.dst in X and e.artifact in self.arts:
                a = self.arts[e.artifact]
                v.append((e.kind, tuple(sorted(a.raw_records)), tuple(sorted(a.label.items()))))
        return v


class DSASPolicy:
    """Flow rule (1). unilateral=True: only the owner's locations enforce the
    rule for its data (assumption Uni_d); cooperative: every location enforces it."""

    def __init__(self, unilateral: bool = True):
        self.unilateral = unilateral

    def check_move(self, eng: Engine, a: Artifact, src: str, dst: str):
        bad = eng.fed.violating_domains(a.label, dst)
        if not bad:
            return True, "flow rule satisfied"
        if self.unilateral:
            # a domain enforces only at its own locations; the label is computed by the engine
            enforced = [d for d in bad if src in eng.fed.inside(d)]
            if enforced:
                return False, f"flow rule: {enforced} forbids {F.pretty(a.label)} at {dst}"
            return True, "not enforced by the sending location (Uni_d)"
        return False, f"flow rule: {bad}"


class ServerAuthPolicy:
    """Conventional tool-server authorization (architecture of B2): a call is allowed
    if the requester is authorized for the server; nothing governs later flows."""

    def __init__(self, authorized: Set[str]):
        self.authorized = authorized

    def check_move(self, eng, a, src, dst):
        return True, "per-server authorization only"


class ContractPolicy:
    """Data-space connector (part of B3): a transfer from the provider's location
    is allowed if a negotiated contract (ODRL policy) permits the consumer.
    Derived artifacts are not tracked after the first hop."""

    def __init__(self, contracts: Set[Tuple[str, str]]):
        self.contracts = contracts  # (owner domain, consumer location)

    def check_move(self, eng, a, src, dst):
        for d, f in a.label.items():
            if src in eng.fed.inside(d) and (d, dst) not in self.contracts and f == F.RAW:
                return False, "no contract for this consumer"
        return True, "contract or untracked derived data"
