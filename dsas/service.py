"""Data-sovereign agentic service (Definition 6) and its orchestrator.

A service of domain d bundles: a planner role that writes jobs and reads only
gate outputs (condition v), an extractor role without tools that reads one
unit per call, a harness exposing only gates (condition iv), a data contract
(job language, output schemas) and an envelope. The orchestrator binds the
subtasks with the composition program and moves only gate outputs.

Ablation switches reproduce A1–A6 of the protocol:
  A1 residency_of_inference=False   prompts may go to any endpoint
  A2 job_selection=False            the planner reads raw records
  A3 sovereign_composition=False    QoS-only binding, policies checked afterwards
  A4 bounded_context=False          results are concatenated without merging
  A5 qod_admission=False            no quality threshold at admission
  A6 attenuation=False              delegated credentials are not narrowed
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Callable, Dict, List, Optional, Set, Tuple

from . import forms as F
from .gates import Gate, Release
from .jobs import Job


@dataclass
class Ablation:
    residency_of_inference: bool = True
    job_selection: bool = True
    sovereign_composition: bool = True
    bounded_context: bool = True
    qod_admission: bool = True
    attenuation: bool = True


@dataclass
class Credential:
    """Attenuating credential: a set of (action, scope class, envelope id) triples."""
    authority: frozenset
    parent: Optional["Credential"] = None

    def delegate(self, subset: Set[tuple], attenuate: bool = True) -> "Credential":
        auth = frozenset(subset) & self.authority if attenuate else frozenset(subset)
        return Credential(auth, self)

    def permits(self, triple: tuple) -> bool:
        c: Optional[Credential] = self
        while c is not None:                     # every hop must contain the action
            if triple not in c.authority:
                return False
            c = c.parent
        return True


@dataclass
class DSASService:
    domain: str
    gate: Gate
    planner: Callable[[str, List[Release]], Optional[Job]]   # sees the goal and gate outputs only
    ablation: Ablation = field(default_factory=Ablation)
    raw_view: Callable[[], object] = lambda: None             # used only when job_selection is off (A2)
    outputs: List[Release] = field(default_factory=list)

    def run(self, goal: str, requester: str, purpose: str, eps: float, max_jobs: int = 10) -> List[Release]:
        for _ in range(max_jobs):
            if self.ablation.job_selection:
                job = self.planner(goal, self.outputs)
                if job is not None:
                    job.label = F.join(*[r.label for r in self.outputs]) if self.outputs else {}
            else:
                job = self.planner(goal, [self.raw_view()])            # A2: planner inspects raw data
                if job is not None:
                    job.label = {self.domain: F.RAW}
                    self.gate.enforce_job_selection = False
            if job is None:
                break
            r = self.gate.release(job, requester, purpose, eps)
            if not r.ok:
                break
            self.outputs.append(r)
        return self.outputs
