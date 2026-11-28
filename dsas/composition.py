"""Sovereignty-constrained composition (program (4), Proposition 3) and the
feasibility checker of Proposition 1.

Solvers
-------
solve_milp   exact program (4) with constraints (c1)-(c9), HiGHS through scipy
tree_dp      dynamic program of Proposition 3(iii) for in-trees (no re-planning)
brute_force  exhaustive search, for validation on tiny instances
greedy       myopic orchestrator: binds node by node in topological order
A3 (ablation) = solve_milp(sovereignty=False) followed by a post-hoc check
"""
from __future__ import annotations
import itertools
import math
import time
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Tuple

import networkx as nx
import numpy as np
from scipy.optimize import Bounds, LinearConstraint, milp
from scipy.sparse import lil_matrix

from . import forms as F
from .workflow import Instance

TRACKED = (F.RAW, F.THRESH, F.DP)


@dataclass
class Plan:
    feasible: bool
    binding: Dict[str, int] = field(default_factory=dict)
    orch: Optional[str] = None
    objective: float = -math.inf
    seconds: float = 0.0
    status: str = ""
    violations: List[Tuple] = field(default_factory=list)
    stats: Dict[str, int] = field(default_factory=dict)


# ------------------------------------------------------------------ helpers
def topo(inst: Instance) -> List[str]:
    return list(nx.topological_sort(inst.graph()))


def preds(inst: Instance) -> Dict[str, List[str]]:
    p = {v: [] for v in inst.nodes}
    for a, b in inst.edges:
        p[b].append(a)
    return p


def sinks(inst: Instance) -> List[str]:
    out = {a for a, _ in inst.edges}
    return [v for v in inst.nodes if v not in out]


def objective(inst: Instance, binding: Dict[str, int]) -> float:
    s = sum(math.log(inst.cands[v][binding[v]].p) for v in inst.nodes)
    s += sum(math.log(inst.chi[(a, b, binding[a], binding[b])]) for a, b in inst.edges)
    return s


def propagate(inst: Instance, binding: Dict[str, int], orch: str,
              order: Optional[List[str]] = None) -> Tuple[Dict[str, Dict[str, int]], List[Tuple]]:
    """Proposition 1(i): labels in one topological pass, flow rule per edge of E+."""
    fed, P = inst.fed, preds(inst)
    labels: Dict[str, Dict[str, int]] = {}
    viol: List[Tuple] = []
    for v in (order or topo(inst)):
        c = inst.cands[v][binding[v]]
        if v in inst.sources:
            d = inst.sources[v]
            if not fed.envelopes[d].admits(F.RAW, c.loc):
                viol.append((v, d, F.RAW, c.loc))
            labels[v] = dict(c.releases)
        else:
            lab = F.join(*[labels[u] for u in P[v]])
            for d in fed.violating_domains(lab, c.loc):
                viol.append((v, d, lab[d], c.loc))
            labels[v] = lab
    for v in inst.nodes:                                   # orchestrator reads every output
        for d in fed.violating_domains(labels[v], orch):
            viol.append(("orch", d, labels[v][d], orch))
    for s in sinks(inst):                                  # requester reads the result
        for d in fed.violating_domains(labels[s], inst.req_loc):
            viol.append(("req", d, labels[s][d], inst.req_loc))
    return labels, viol


def resources_ok(inst: Instance, binding: Dict[str, int]) -> bool:
    cost = sum(inst.cands[v][binding[v]].cost for v in inst.nodes)
    if cost > inst.B + 1e-9:
        return False
    P, fin = preds(inst), {}
    for v in topo(inst):
        fin[v] = max([fin[u] for u in P[v]], default=0.0) + inst.cands[v][binding[v]].lat
    if max(fin.values()) > inst.T + 1e-9:
        return False
    used: Dict[str, float] = {}
    for v, d in inst.sources.items():
        used[d] = used.get(d, 0.0) + inst.cands[v][binding[v]].eps
    return all(used[d] <= inst.beta_rem[d] + 1e-9 for d in used)


# ------------------------------------------------------------------ program (4)
def solve_milp(inst: Instance, sovereignty: bool = True, resources: bool = True,
               time_limit: float = 60.0) -> Plan:
    t0 = time.perf_counter()
    fed, P = inst.fed, preds(inst)
    doms = sorted(set(inst.sources.values()) | {d for v in inst.nodes for c in inst.cands[v] for d in c.releases})
    # domains whose data may reach each node (pruning of z variables)
    reach: Dict[str, set] = {}
    for v in topo(inst):
        r = {d for c in inst.cands[v] for d in c.releases}
        for u in P[v]:
            r |= reach[u]
        reach[v] = r
    idx = {}
    n = 0
    for v in inst.nodes:
        for a in range(len(inst.cands[v])):
            idx[("x", v, a)] = n; n += 1
    for o in inst.orch_locs:
        idx[("o", o)] = n; n += 1
    for (a, b) in inst.edges:
        for i in range(len(inst.cands[a])):
            for j in range(len(inst.cands[b])):
                idx[("y", a, b, i, j)] = n; n += 1
    if sovereignty:
        for v in inst.nodes:
            for d in sorted(reach[v]):
                for f in TRACKED:
                    idx[("z", v, d, f)] = n; n += 1
    if resources:
        for v in inst.nodes:
            idx[("t", v)] = n; n += 1
    c = np.zeros(n)
    lb, ub = np.zeros(n), np.ones(n)
    integ = np.zeros(n)
    for k, i in idx.items():
        if k[0] in ("x", "o"):
            integ[i] = 1
        if k[0] == "x":
            c[i] = -math.log(inst.cands[k[1]][k[2]].p)
        if k[0] == "y":
            c[i] = -math.log(inst.chi[(k[1], k[2], k[3], k[4])])
        if k[0] == "t":
            ub[i] = np.inf
    rows: List[Tuple[Dict[int, float], float, float]] = []
    for v in inst.nodes:                                              # (c1)
        rows.append(({idx[("x", v, a)]: 1.0 for a in range(len(inst.cands[v]))}, 1, 1))
    rows.append(({idx[("o", o)]: 1.0 for o in inst.orch_locs}, 1, 1))
    for (a, b) in inst.edges:                                          # linearised products
        for i in range(len(inst.cands[a])):
            for j in range(len(inst.cands[b])):
                y = idx[("y", a, b, i, j)]
                rows.append(({y: 1.0, idx[("x", a, i)]: -1.0, idx[("x", b, j)]: -1.0}, -1, np.inf))
    if resources:
        rows.append(({idx[("x", v, a)]: inst.cands[v][a].cost for v in inst.nodes
                      for a in range(len(inst.cands[v]))}, -np.inf, inst.B))  # (c2)
        for v in inst.nodes:
            lat = {idx[("x", v, a)]: -inst.cands[v][a].lat for a in range(len(inst.cands[v]))}
            rows.append(({idx[("t", v)]: 1.0, **lat}, 0, np.inf))          # (c3)
            for u in P[v]:
                rows.append(({idx[("t", v)]: 1.0, idx[("t", u)]: -1.0, **lat}, 0, np.inf))  # (c4)
            ub[idx[("t", v)]] = inst.T                                     # (c5)
        for d in doms:                                                     # (c9)
            row = {idx[("x", v, a)]: inst.cands[v][a].eps for v, dd in inst.sources.items() if dd == d
                   for a in range(len(inst.cands[v])) if inst.cands[v][a].eps > 0}
            if row:
                rows.append((row, -np.inf, inst.beta_rem[d]))
    if sovereignty:
        for v, d in inst.sources.items():                                  # raw inputs stay in In_d
            for a, cand in enumerate(inst.cands[v]):
                if not fed.envelopes[d].admits(F.RAW, cand.loc):
                    ub[idx[("x", v, a)]] = 0
                for dd, f in cand.releases.items():                        # (c6)
                    rows.append(({idx[("z", v, dd, f)]: 1.0, idx[("x", v, a)]: -1.0}, 0, np.inf))
        for (a, b) in inst.edges:                                          # (c7) and (c8) on E
            for d in sorted(reach[a]):
                for f in TRACKED:
                    rows.append(({idx[("z", b, d, f)]: 1.0, idx[("z", a, d, f)]: -1.0}, 0, np.inf))
                    for j, cb in enumerate(inst.cands[b]):
                        if not fed.envelopes[d].admits(f, cb.loc):
                            rows.append(({idx[("x", b, j)]: 1.0, idx[("z", a, d, f)]: 1.0}, -np.inf, 1))
        for v in inst.nodes:                                               # (c8) on edges (k, 0)
            for d in sorted(reach[v]):
                for f in TRACKED:
                    for o in inst.orch_locs:
                        if not fed.envelopes[d].admits(f, o):
                            rows.append(({idx[("o", o)]: 1.0, idx[("z", v, d, f)]: 1.0}, -np.inf, 1))
        for s in sinks(inst):                                              # requester node
            for d in sorted(reach[s]):
                for f in TRACKED:
                    if not fed.envelopes[d].admits(f, inst.req_loc):
                        ub[idx[("z", s, d, f)]] = 0
    A = lil_matrix((len(rows), n))
    lo, hi = np.empty(len(rows)), np.empty(len(rows))
    for r, (coefs, l, h) in enumerate(rows):
        for j, val in coefs.items():
            A[r, j] += val
        lo[r], hi[r] = l, h
    t_build = time.perf_counter() - t0
    res = milp(c, constraints=LinearConstraint(A.tocsr(), lo, hi), integrality=integ,
               bounds=Bounds(lb, ub), options={"time_limit": time_limit, "disp": False})
    dt = time.perf_counter() - t0
    stats = {"variables": int(n), "binaries": int(integ.sum()), "constraints": int(len(rows)),
             "build_s": t_build, "solve_s": dt - t_build}
    if res.x is None or res.status not in (0, 1):
        return Plan(False, seconds=dt, status="infeasible" if res.status == 2 else f"status{res.status}", stats=stats)
    x = res.x
    binding = {v: int(np.argmax([x[idx[("x", v, a)]] for a in range(len(inst.cands[v]))])) for v in inst.nodes}
    orch = inst.orch_locs[int(np.argmax([x[idx[("o", o)]] for o in inst.orch_locs]))]
    plan = Plan(True, binding, orch, objective(inst, binding), dt, "optimal" if res.status == 0 else "time-limit", stats=stats)
    if not sovereignty:
        plan.violations = propagate(inst, binding, orch)[1]
    return plan


# ------------------------------------------------------------------ Proposition 3(iii)
def tree_dp(inst: Instance) -> Plan:
    """Exact DP for in-trees, without resource constraints (c2, c5, c9)."""
    t0 = time.perf_counter()
    fed, P = inst.fed, preds(inst)
    succ = {}
    for a, b in inst.edges:
        succ.setdefault(a, []).append(b)
    assert all(len(s) <= 1 for s in succ.values()), "tree_dp requires an in-tree"
    order = topo(inst)
    best_plan: Optional[Plan] = None
    for orch in inst.orch_locs:
        table: Dict[str, Dict[Tuple[int, Tuple], Tuple[float, Dict[str, int]]]] = {}
        for v in order:
            tv: Dict[Tuple[int, Tuple], Tuple[float, Dict[str, int]]] = {}
            for a, cand in enumerate(inst.cands[v]):
                if v in inst.sources:
                    d = inst.sources[v]
                    if not fed.envelopes[d].admits(F.RAW, cand.loc):
                        continue
                    lab = dict(cand.releases)
                    if fed.violating_domains(lab, orch):
                        continue
                    tv[(a, tuple(sorted(lab.items())))] = (math.log(cand.p), {v: a})
                    continue
                acc = {(): (math.log(cand.p), {v: a})}       # accumulated vector -> best
                for u in P[v]:
                    new = {}
                    for vec, (val, bnd) in acc.items():
                        for (au, lab_u), (val_u, bnd_u) in table[u].items():
                            lu = dict(lab_u)
                            if fed.violating_domains(lu, cand.loc):
                                continue
                            nv = tuple(sorted(F.join(dict(vec), lu).items()))
                            s = val + val_u + math.log(inst.chi[(u, v, au, a)])
                            if nv not in new or s > new[nv][0]:
                                new[nv] = (s, {**bnd, **bnd_u})
                    acc = new
                for vec, (val, bnd) in acc.items():
                    if fed.violating_domains(dict(vec), orch):
                        continue
                    key = (a, vec)
                    if key not in tv or val > tv[key][0]:
                        tv[key] = (val, bnd)
            table[v] = tv
        for s in sinks(inst):
            for (a, vec), (val, bnd) in table[s].items():
                if fed.violating_domains(dict(vec), inst.req_loc):
                    continue
                if best_plan is None or val > best_plan.objective:
                    best_plan = Plan(True, bnd, orch, val, 0.0, "optimal")
    dt = time.perf_counter() - t0
    if best_plan is None:
        return Plan(False, seconds=dt, status="infeasible")
    best_plan.seconds = dt
    return best_plan


def brute_force(inst: Instance, sovereignty: bool = True, resources: bool = True) -> Plan:
    t0 = time.perf_counter()
    best = Plan(False, status="infeasible")
    for combo in itertools.product(*[range(len(inst.cands[v])) for v in inst.nodes]):
        b = dict(zip(inst.nodes, combo))
        if resources and not resources_ok(inst, b):
            continue
        for o in inst.orch_locs:
            if sovereignty and propagate(inst, b, o)[1]:
                continue
            val = objective(inst, b)
            if val > best.objective:
                best = Plan(True, b, o, val, 0.0, "optimal")
    best.seconds = time.perf_counter() - t0
    return best


def greedy(inst: Instance, resources: bool = True) -> Plan:
    """Myopic orchestrator: in topological order, binds each node to its best
    candidate that is admissible given the labels already fixed.
    resources=False ignores budget and deadline (comparison on sovereignty only)."""
    t0 = time.perf_counter()
    fed, P = inst.fed, preds(inst)
    labels, b = {}, {}
    orch = inst.orch_locs[0]
    for v in topo(inst):
        order = sorted(range(len(inst.cands[v])), key=lambda a: -inst.cands[v][a].p)
        chosen = None
        for a in order:
            cand = inst.cands[v][a]
            if v in inst.sources:
                d = inst.sources[v]
                if not fed.envelopes[d].admits(F.RAW, cand.loc):
                    continue
                lab = dict(cand.releases)
            else:
                lab = F.join(*[labels[u] for u in P[v]])
                if fed.violating_domains(lab, cand.loc):
                    continue
            if fed.violating_domains(lab, orch):
                continue
            chosen, labels[v] = a, lab
            break
        if chosen is None:
            return Plan(False, b, orch, seconds=time.perf_counter() - t0, status="dead-end")
        b[v] = chosen
    viol = propagate(inst, b, orch)[1]
    ok = not viol and (not resources or resources_ok(inst, b))
    return Plan(ok, b, orch, objective(inst, b) if ok else -math.inf, time.perf_counter() - t0,
                "ok" if ok else "violates-or-resources", viol)


def incremental_recheck(inst: Instance, binding: Dict[str, int], orch: str, changed: str,
                        labels: Dict[str, Dict[str, int]], order: Optional[List[str]] = None) -> Tuple[int, List[Tuple]]:
    """Proposition 1(ii): after re-binding `changed`, recompute the labels of `changed` and
    its descendants only, reusing the cached labels of the other nodes (updated in place).
    Returns the number of nodes re-checked and the violations of the whole plan."""
    fed, P = inst.fed, preds(inst)
    order = order or topo(inst)
    affected = {changed} | nx.descendants(inst.graph(), changed)
    redo = [v for v in order if v in affected]
    for v in redo:
        c = inst.cands[v][binding[v]]
        labels[v] = dict(c.releases) if v in inst.sources else F.join(*[labels[u] for u in P[v]])
    viol: List[Tuple] = []
    for v in order:                                       # flow rule on the (cached) labels
        c = inst.cands[v][binding[v]]
        if v in inst.sources:
            d = inst.sources[v]
            if not fed.envelopes[d].admits(F.RAW, c.loc):
                viol.append((v, d, F.RAW, c.loc))
        else:
            lab = F.join(*[labels[u] for u in P[v]])
            for d in fed.violating_domains(lab, c.loc):
                viol.append((v, d, lab[d], c.loc))
    for v in inst.nodes:
        for d in fed.violating_domains(labels[v], orch):
            viol.append(("orch", d, labels[v][d], orch))
    for snk in sinks(inst):
        for d in fed.violating_domains(labels[snk], inst.req_loc):
            viol.append(("req", d, labels[snk][d], inst.req_loc))
    return len(redo), viol
