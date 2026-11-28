"""Federations, workflows and candidate services for composition experiments.

QoS values are calibrated on the published statistics of the WS-DREAM
dataset (response time: mean 0.91 s, heavy right tail up to 20 s;
throughput: mean 47.6 kbps), since the dataset itself could not be
downloaded in the execution environment (see the data README).
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import networkx as nx
import numpy as np

from . import forms as F
from .federation import Envelope, Federation, Location


@dataclass
class Candidate:
    name: str
    loc: str
    p: float                    # success probability (from availability x reliability)
    cost: float
    lat: float                  # minutes
    eps: float = 0.0            # privacy budget consumed (DP sources)
    releases: Dict[str, int] = field(default_factory=dict)  # domain -> form of its output (sources)
    qod: float = 0.9            # data quality estimate (accuracy x completeness x freshness)
    goal: str = ""


@dataclass
class Instance:
    fed: Federation
    nodes: List[str]
    edges: List[Tuple[str, str]]
    sources: Dict[str, str]                  # node -> domain it reads
    cands: Dict[str, List[Candidate]]
    chi: Dict[Tuple[str, str, int, int], float]
    orch_locs: List[str]
    req_loc: str
    B: float
    T: float
    beta_rem: Dict[str, float]

    def graph(self) -> nx.DiGraph:
        g = nx.DiGraph(); g.add_nodes_from(self.nodes); g.add_edges_from(self.edges); return g


def qos_sample(rng: np.random.Generator, n: int, provider: bool = False):
    """Response time (s) lognormal with WS-DREAM mean 0.91 s; availability/reliability Beta."""
    mu, sigma = np.log(0.55), 1.0             # mean = exp(mu + sigma^2/2) ≈ 0.91 s
    rt = np.minimum(rng.lognormal(mu, sigma, n), 20.0)
    avail = rng.beta(30, 1.5, n)              # mean ≈ 0.95
    rel = rng.beta(40, 1.2, n)
    if provider:
        rt = rt * 0.6
    return rt, avail * rel


def make_federation(n_domains: int, restrictiveness: float, rng: np.random.Generator,
                    n_providers: int = 2, n_enclaves: int = 2, jurisdictions: int = 2) -> Federation:
    """Domain d0 hosts the orchestrator and the requester. restrictiveness ∈ [0,1]
    is the probability that a domain refuses each non-home location for DP/thresholded forms."""
    doms = [f"d{i}" for i in range(n_domains)]
    locs: Dict[str, Location] = {}
    for i, d in enumerate(doms):
        locs[f"L_{d}"] = Location(f"L_{d}", "domain", frozenset({d}), "AB"[i % jurisdictions])
    for p in range(n_providers):
        locs[f"P{p}"] = Location(f"P{p}", "provider", frozenset(), "C")
    for e in range(n_enclaves):
        owners = frozenset(rng.choice(doms, size=min(3, n_domains), replace=False).tolist())
        locs[f"E{e}"] = Location(f"E{e}", "enclave", owners, "A")
    envs = {}
    others = list(locs)
    for d in doms:
        home = f"L_{d}"
        raw = {home} | {n for n, l in locs.items() if l.kind == "enclave" and d in l.owners and rng.random() > restrictiveness}
        thresh = set(raw) | {"L_d0"}
        dp = set(thresh)
        for n in others:
            if n in dp:
                continue
            if rng.random() > restrictiveness:
                (thresh if rng.random() < 0.5 else dp).add(n)
        dp |= thresh
        pub = set(others)
        envs[d] = Envelope(d, {F.RAW: raw, F.THRESH: thresh, F.DP: dp, F.PUBLIC: pub},
                           obligations={F.DP: {"no-transfer-to-other-requester"}}, cap=10.0)
    return Federation(doms, locs, envs, {"r0": "d0"})


def make_dag(n: int, topology: str, rng: np.random.Generator) -> List[Tuple[int, int]]:
    """Edges oriented from sources to the sink (node n-1)."""
    if topology == "chain":
        return [(i, i + 1) for i in range(n - 1)]
    if topology == "tree":       # in-tree: every node has at most one successor
        return [(i, int(rng.integers(i + 1, n))) for i in range(n - 1)]
    edges = set((i, int(rng.integers(i + 1, n))) for i in range(n - 1))
    for _ in range(n // 2):      # extra edges make shared inputs (general DAG)
        a, b = sorted(rng.choice(n, 2, replace=False).tolist())
        edges.add((a, b))
    return sorted(edges)


def make_instance(n_nodes: int = 10, topology: str = "tree", n_domains: int = 6, n_cands: int = 4,
                  restrictiveness: float = 0.3, seed: int = 0, budget_slack: float = 1.5,
                  deadline_slack: float = 1.5, eps_per_release: float = 0.5,
                  provider_share: float = 0.35) -> Instance:
    rng = np.random.default_rng(seed)
    fed = make_federation(n_domains, restrictiveness, rng)
    edges_i = make_dag(n_nodes, topology, rng)
    nodes = [f"s{i}" for i in range(n_nodes)]
    edges = [(nodes[a], nodes[b]) for a, b in edges_i]
    preds = {v: [] for v in nodes}
    for a, b in edges:
        preds[b].append(a)
    sources = {}
    for v in nodes:
        if not preds[v]:
            sources[v] = fed.domains[1 + int(rng.integers(0, len(fed.domains) - 1))] if len(fed.domains) > 1 else fed.domains[0]
    locs = list(fed.locations)
    providers = [n for n, l in fed.locations.items() if l.kind == "provider"]
    cands: Dict[str, List[Candidate]] = {}
    for v in nodes:
        lst = []
        for c in range(n_cands):
            if v in sources:
                d = sources[v]
                inside = sorted(fed.inside(d))
                loc = inside[int(rng.integers(0, len(inside)))] if rng.random() < 0.85 else locs[int(rng.integers(0, len(locs)))]
                form = F.DP if rng.random() < 0.7 else (F.THRESH if rng.random() < 0.8 else F.RAW)
                rel = {d: form}
                eps = eps_per_release if form == F.DP else 0.0
            else:
                loc = providers[int(rng.integers(0, len(providers)))] if rng.random() < provider_share else locs[int(rng.integers(0, len(locs)))]
                rel, eps = {}, 0.0
            rt, p = qos_sample(rng, 1, fed.locations[loc].kind == "provider")
            kind = fed.locations[loc].kind
            cost = float(rng.uniform(1, 3) * (0.6 if kind == "provider" else 1.0))
            lst.append(Candidate(f"{v}.{c}", loc, float(np.clip(p[0], 0.5, 0.999)), cost,
                                 float(rt[0] * 10), eps, rel, float(rng.beta(12, 2)), goal=v))
        cands[v] = lst
    chi = {}
    for a, b in edges:
        for i in range(n_cands):
            for j in range(n_cands):
                chi[(a, b, i, j)] = float(rng.uniform(0.9, 1.0))
    mean_cost = np.mean([c.cost for v in nodes for c in cands[v]])
    B = budget_slack * mean_cost * n_nodes
    g = nx.DiGraph(); g.add_edges_from(edges); g.add_nodes_from(nodes)
    depth = nx.dag_longest_path_length(g) + 1
    mean_lat = np.mean([c.lat for v in nodes for c in cands[v]])
    T = deadline_slack * mean_lat * depth
    beta = {d: eps_per_release * max(1, sum(1 for s in sources.values() if s == d)) * 1.0 for d in fed.domains}
    orch = ["L_d0"] + [n for n in providers]
    return Instance(fed, nodes, edges, sources, cands, chi, orch, "L_d0", float(B), float(T), beta)


def make_3col_instance(n_vertices: int, avg_degree: float, seed: int = 0) -> Tuple[Instance, nx.Graph]:
    """Reduction of Proposition 3(ii): a feasible binding exists iff G is 3-colourable.

    Vertex subtask u has one candidate per colour c, releasing data of domain d_{u,c};
    edge subtask (u,v) has one candidate per pair of distinct colours. The residency
    of d_{u,c} admits only the edge candidates that give u colour c, plus the
    orchestrator and the requester.
    """
    rng = np.random.default_rng(seed)
    p = min(1.0, avg_degree / max(1, n_vertices - 1))
    G = nx.gnp_random_graph(n_vertices, p, seed=int(seed))
    locs = {"L_orch": Location("L_orch", "domain", frozenset({"d_o"}))}
    doms, envs = ["d_o"], {}
    for u in G.nodes:
        for c in range(3):
            locs[f"V{u}_{c}"] = Location(f"V{u}_{c}", "domain", frozenset({f"d{u}_{c}"}))
    for (u, v) in G.edges:
        for c in range(3):
            for c2 in range(3):
                if c != c2:
                    locs[f"E{u}_{v}_{c}{c2}"] = Location(f"E{u}_{v}_{c}{c2}", "domain", frozenset())
    for u in G.nodes:
        for c in range(3):
            d = f"d{u}_{c}"; doms.append(d)
            allowed = {f"V{u}_{c}", "L_orch"}
            for (a, b) in G.edges:
                for c1 in range(3):
                    for c2 in range(3):
                        if c1 != c2 and ((a == u and c1 == c) or (b == u and c2 == c)):
                            allowed.add(f"E{a}_{b}_{c1}{c2}")
            raw = {f"V{u}_{k}" for k in range(3)}
            envs[d] = Envelope(d, {F.RAW: raw, F.THRESH: raw, F.DP: allowed | raw, F.PUBLIC: set(locs)})
    envs["d_o"] = Envelope("d_o", {F.RAW: {"L_orch"}, F.THRESH: {"L_orch"}, F.DP: {"L_orch"}, F.PUBLIC: set(locs)})
    fed = Federation(doms, locs, envs, {"r": "d_o"})
    nodes, edges, sources, cands, chi = [], [], {}, {}, {}
    for u in G.nodes:
        nodes.append(f"v{u}"); sources[f"v{u}"] = f"d{u}_0"
        cands[f"v{u}"] = [Candidate(f"v{u}.{c}", f"V{u}_{c}", 0.99, 1.0, 1.0, 0.0, {f"d{u}_{c}": F.DP}) for c in range(3)]
    for (u, v) in G.edges:
        e = f"e{u}_{v}"; nodes.append(e)
        pairs = [(c1, c2) for c1 in range(3) for c2 in range(3) if c1 != c2]
        cands[e] = [Candidate(f"{e}.{c1}{c2}", f"E{u}_{v}_{c1}{c2}", 0.99, 1.0, 1.0) for c1, c2 in pairs]
        for src in (f"v{u}", f"v{v}"):
            edges.append((src, e))
            for i in range(3):
                for j in range(6):
                    chi[(src, e, i, j)] = 1.0
    for u in G.nodes:                       # isolated vertices still need the colour constraints only
        envs[f"d{u}_0"].residency[F.RAW] |= {f"V{u}_{k}" for k in range(3)}
    inst = Instance(fed, nodes, edges, sources, cands, chi, ["L_orch"], "L_orch", 1e9, 1e9,
                    {d: 1e9 for d in doms})
    return inst, G
