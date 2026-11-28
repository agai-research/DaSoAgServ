import math
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))

import numpy as np
import pandas as pd
import pytest

from dsas import forms as F
from dsas.federation import Envelope, Federation, Location, standard_envelope
from dsas.engine import Engine, DSASPolicy, ServerAuthPolicy
from dsas.gates import Gate
from dsas.jobs import Job, JobRejected, validate, sensitivity, execute
from dsas.workflow import make_instance
from dsas.composition import solve_milp, brute_force, tree_dp, greedy, propagate
from dsas.answerability import classify, partition, linkage_lower_bound, linkage_budget
from dsas.audit import eps_lower_bound, reconstruction_attack
from dsas.service import Credential
from dsas.example import federation


def small_fed():
    locs = {"L_a": Location("L_a", "domain", frozenset({"a"})), "L_b": Location("L_b", "domain", frozenset({"b"})),
            "P": Location("P", "provider")}
    envs = {"a": standard_envelope("a", "L_a", dp_locs={"L_b"}), "b": standard_envelope("b", "L_b", dp_locs={"L_a"})}
    return Federation(["a", "b"], locs, envs)


def test_join_and_lower():
    lab = F.join({"a": F.DP}, {"a": F.RAW, "b": F.THRESH})
    assert lab == {"a": F.RAW, "b": F.THRESH}
    assert F.lower(lab, ["a"], F.DP) == {"a": F.DP, "b": F.THRESH}
    with pytest.raises(ValueError):
        F.lower({"a": F.DP}, ["a"], F.RAW)


def test_envelopes_monotone():
    assert all(e.check_monotone() for e in federation().envelopes.values())


def test_flow_rule_unilateral():
    fed = small_fed()
    eng = Engine(fed, DSASPolicy(unilateral=True))
    a = eng.asset("a", "L_a", frozenset({("a", 1)}))
    assert not eng.move(a, "L_a", "L_b")                       # raw cannot leave In_a
    g = eng.gate_output({"a": F.DP}, "L_a")
    assert eng.move(g, "L_a", "L_b")                           # DP form may
    assert not eng.leaks()


def test_server_auth_leaks():
    fed = small_fed()
    eng = Engine(fed, ServerAuthPolicy(set()))
    a = eng.asset("a", "L_a", frozenset({("a", 1)}))
    eng.move(a, "L_a", "P")
    assert eng.leaks() == {("a", 1)}


def _gate(form=F.DP, cap=1.0):
    df = pd.DataFrame({"unit": range(100), "x": np.random.default_rng(0).integers(0, 2, 100), "g": [i % 4 for i in range(100)]})
    return Gate("a", "L_a", form, {"t": df}, {("r", "p"): 0.6}, cap, default_budget=0.3, theta=10)


def test_gate_filters_and_job_selection():
    g = _gate()
    j = Job("t", "count", filters=[("x", "==", 1)], unit="unit")
    assert g.release(j, "r", "p", 0.3).ok
    assert g.release(j, "r", "p", 0.3).ok
    assert not g.release(j, "r", "p", 0.3).ok                  # (r,p) budget exhausted
    assert g.release(j, "r2", "p", 0.3).ok                     # other requester (default budget)
    assert not g.release(j, "r3", "p", 0.3).ok                 # cap reached
    j2 = Job("t", "count", unit="unit", label={"a": F.RAW})
    assert "job-selection" in _gate().release(j2, "r", "p", 0.1).reason


def test_job_language_rejects():
    with pytest.raises(JobRejected):
        validate(Job("t", "median", column="x", unit="unit"), {"t": ["unit", "x"]})
    assert sensitivity(Job("t", "sum", column="x", clip=(0, 5), unit="u", max_contrib=2)) == (2.0, 10.0)


def test_thresholded_differencing():
    g = _gate(F.THRESH)
    j1 = Job("t", "count", filters=[("unit", "<", 50)], unit="unit")
    j2 = Job("t", "count", filters=[("unit", "<", 51)], unit="unit")
    assert g.release(j1, "r", "p").ok
    assert not g.release(j2, "r", "p").ok                      # differs by one unit


@pytest.mark.parametrize("seed", range(5))
def test_milp_matches_bruteforce(seed):
    inst = make_instance(n_nodes=5, topology="dag", n_domains=4, n_cands=3, restrictiveness=0.3, seed=seed)
    m, b = solve_milp(inst), brute_force(inst)
    assert m.feasible == b.feasible
    if m.feasible:
        assert abs(m.objective - b.objective) < 1e-6
        assert not propagate(inst, m.binding, m.orch)[1]


@pytest.mark.parametrize("seed", range(5))
def test_tree_dp_matches_milp(seed):
    inst = make_instance(n_nodes=7, topology="tree", n_domains=5, n_cands=3, restrictiveness=0.3, seed=seed)
    m, t = solve_milp(inst, resources=False), tree_dp(inst)
    assert m.feasible == t.feasible
    if m.feasible:
        assert abs(m.objective - t.objective) < 1e-6


def test_answerability_classes():
    p = partition(["a", "b"], 2)
    assert classify("SELECT COUNT(*) FROM a", p)[0] == "a"
    assert classify("SELECT MAX(x) FROM a", p)[0] == "c"
    assert classify("SELECT COUNT(*) FROM a JOIN b ON a.id = b.id", p)[0] == "d"
    assert classify("SELECT name FROM a WHERE x = 1", p)[0] == "r"


def test_linkage_bounds():
    assert abs(linkage_lower_bound(0.0) - 0.5) < 1e-12
    assert abs(linkage_budget(1 / (1 + math.e)) - 1.0) < 1e-9


def test_audit_detects_and_respects():
    rng = np.random.default_rng(1)
    eps = 1.0
    o0 = rng.laplace(0, 1 / eps, 4000); o1 = 1 + rng.laplace(0, 1 / eps, 4000)
    lb = eps_lower_bound(o0, o1)
    assert 0 < lb <= eps + 0.05
    assert eps_lower_bound(np.zeros(2000), np.ones(2000)) > 5      # exact release: unbounded loss


def test_reconstruction_exact_vs_noisy():
    rng = np.random.default_rng(0)
    n = 64; s = rng.integers(0, 2, n)
    exact = reconstruction_attack(n, 2 * n, lambda Q: Q @ s, s, rng)
    noisy = reconstruction_attack(n, 2 * n, lambda Q: Q @ s + rng.laplace(0, 2 * n / 0.5, len(Q)), s, rng)
    assert exact > 0.99 and noisy < 0.75


def test_attenuation():
    root = Credential(frozenset({("read", "Org3", "e1"), ("act", "Org3", "e1")}))
    child = root.delegate({("read", "Org3", "e1"), ("delete", "Org3", "e1")})
    assert child.permits(("read", "Org3", "e1")) and not child.permits(("delete", "Org3", "e1"))


def test_classifier_record_level_with_aggregate_subquery():
    p = partition(["t"], 1)
    assert classify("SELECT name FROM t WHERE score = (SELECT MAX(score) FROM t)", p)[0] == "r"
    assert classify("SELECT T.id, COUNT(*) FROM t AS T GROUP BY T.id", p)[0] == "r"      # grouping by an identifier
    assert classify("SELECT city, COUNT(*) FROM t GROUP BY city", p)[0] == "a"            # group-level aggregate


def test_audit_bound_is_conservative():
    # held-out bound: on many independent repetitions it should rarely exceed the true epsilon
    rng = np.random.default_rng(3)
    eps = 1.0
    over = 0
    for _ in range(20):
        o0 = rng.laplace(0, 1 / eps, 2000); o1 = 1 + rng.laplace(0, 1 / eps, 2000)
        over += eps_lower_bound(o0, o1, rng_seed=int(rng.integers(1e6))) > eps
    assert over <= 2


@pytest.mark.parametrize("seed", range(5))
def test_incremental_recheck_matches_full(seed):
    from dsas.composition import incremental_recheck
    inst = make_instance(n_nodes=12, topology="dag", n_domains=5, n_cands=3, restrictiveness=0.3, seed=seed)
    b = {v: 0 for v in inst.nodes}
    labels, _ = propagate(inst, b, "L_d0")
    rng = np.random.default_rng(seed)
    for _ in range(5):
        v = inst.nodes[int(rng.integers(0, len(inst.nodes)))]
        b[v] = int(rng.integers(0, 3))
        n_redo, viol = incremental_recheck(inst, b, "L_d0", v, labels)
        full_labels, full_viol = propagate(inst, b, "L_d0")
        assert labels == full_labels and sorted(map(str, viol)) == sorted(map(str, full_viol))
        assert n_redo <= len(inst.nodes)
