"""Federation, locations and sovereignty envelopes (Definition 4).

An envelope E_d = (rho_d, Omega_d, beta_d) gives, for every release form,
the locations where data of d in that form may be present (residency),
the obligations attached to that form, and the release budgets per
(requester, purpose), with a cap per accounting period.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, FrozenSet, Iterable, List, Set, Tuple

from .forms import FORMS, RAW, DP, THRESH, PUBLIC


@dataclass(frozen=True)
class Location:
    """An execution environment or a model endpoint.

    kind: 'domain'   — environment of one domain,
          'enclave'  — enclave attested to a set of domains,
          'provider' — hosted model provider (possibly shared).
    """
    name: str
    kind: str
    owners: FrozenSet[str] = frozenset()
    jurisdiction: str = "A"


@dataclass
class Envelope:
    domain: str
    residency: Dict[int, Set[str]]
    obligations: Dict[int, Set[str]] = field(default_factory=dict)
    budgets: Dict[Tuple[str, str], float] = field(default_factory=dict)
    cap: float = float("inf")

    def admits(self, form: int, loc: str) -> bool:
        return loc in self.residency.get(form, set())

    def check_monotone(self) -> bool:
        """rho_d(f) ⊇ rho_d(g) whenever f ⊑ g (less revealing forms go further)."""
        for f in FORMS:
            for g in FORMS:
                if f <= g and not self.residency.get(g, set()) <= self.residency.get(f, set()):
                    return False
        return True

    def within(self, other: "Envelope") -> bool:
        """E ⪯ E': fewer locations, more obligations, smaller budgets."""
        for f in FORMS:
            if not self.residency.get(f, set()) <= other.residency.get(f, set()):
                return False
            if not other.obligations.get(f, set()) <= self.obligations.get(f, set()):
                return False
        for k, b in self.budgets.items():
            if b > other.budgets.get(k, 0.0):
                return False
        return self.cap <= other.cap


@dataclass
class Federation:
    domains: List[str]
    locations: Dict[str, Location]
    envelopes: Dict[str, Envelope]
    requesters: Dict[str, str] = field(default_factory=dict)  # requester -> domain

    def inside(self, d: str) -> Set[str]:
        """In_d = rho_d(raw)."""
        return set(self.envelopes[d].residency.get(RAW, set()))

    def loc_of(self, e: str) -> Set[str]:
        """loc(e): locations that e controls alone."""
        return {n for n, l in self.locations.items()
                if (l.kind == "domain" and e in l.owners) or (l.kind == "enclave" and l.owners == frozenset({e}))}

    def flow_ok(self, label: Dict[str, int], loc: str) -> bool:
        """Flow rule (1): loc ∈ rho_d(lambda(a)(d)) for every d in dom(lambda(a))."""
        return all(self.envelopes[d].admits(f, loc) for d, f in label.items() if d in self.envelopes)

    def violating_domains(self, label: Dict[str, int], loc: str) -> List[str]:
        return [d for d, f in label.items() if d in self.envelopes and not self.envelopes[d].admits(f, loc)]


def standard_envelope(d: str, home: str, dp_locs: Iterable[str] = (), thresh_locs: Iterable[str] = (),
                      public_locs: Iterable[str] = (), cap: float = 10.0) -> Envelope:
    """Monotone envelope: raw stays home; less revealing forms may go further."""
    raw = {home}
    thresh = raw | set(thresh_locs)
    dp = thresh | set(dp_locs)
    pub = dp | set(public_locs)
    return Envelope(d, {RAW: raw, THRESH: thresh, DP: dp, PUBLIC: pub},
                    obligations={DP: {"no-transfer-to-other-requester"}}, cap=cap)
