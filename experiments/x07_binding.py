"""X7 — Discovery, selection and binding under sovereignty (RQ3, H5), without LLM.

A registry of agentic services (goal type, owner, execution location, model
endpoint, QoS calibrated on WS-DREAM statistics, data quality, release form)
answers chain requests of 5 goal types. Admission decisions are compared with
a ground truth computed from the true data quality and the full label
propagation along the chain:
  DSAS  functional match + authority + QoD (Beta-shrunk estimate from noisy
        evidence) + residency of data and inference for the propagated label
  A5    DSAS without the QoD admission
  A3    functional match + authority only (QoS ranking; policies after binding)
  B3    functional match + authority + one-hop ODRL contract towards the requester
"""
from __future__ import annotations
import itertools
import sys
import time
from collections import Counter

import numpy as np
import pandas as pd

from common import RES, COLORS, LABELS, style, panel, save
import matplotlib.pyplot as plt

from dsas import forms as F
from dsas.workflow import make_federation, qos_sample

GOALS = [f"g{i}" for i in range(20)]
SOURCE_GOALS = set(GOALS[:8])


def make_registry(fed, n_services, rng):
    locs = list(fed.locations)
    provs = [n for n, l in fed.locations.items() if l.kind == "provider"]
    rows = []
    rt, p = qos_sample(rng, n_services)
    for i in range(n_services):
        g = GOALS[int(rng.integers(0, len(GOALS)))]
        owner = fed.domains[int(rng.integers(1, len(fed.domains)))]
        if g in SOURCE_GOALS:
            loc = f"L_{owner}" if rng.random() < 0.8 else locs[int(rng.integers(0, len(locs)))]
            form = F.DP if rng.random() < 0.7 else F.THRESH
        else:
            loc = locs[int(rng.integers(0, len(locs)))]
            form = None
        endpoint = loc if rng.random() < 0.5 else provs[int(rng.integers(0, len(provs)))]
        q_true = float(rng.beta(8, 2))
        obs = rng.binomial(20, q_true)                              # noisy evidence (20 observations)
        q_est = (obs + 0.8 * 4) / (20 + 4)                          # Beta-shrunk estimate, prior mean 0.8, strength 4
        rows.append(dict(sid=i, goal=g, owner=owner, loc=loc, endpoint=endpoint, form=form, rt=float(rt[i]),
                         p=float(p[i]), q_true=q_true, q_est=q_est, scope=int(rng.integers(0, 4))))
    return pd.DataFrame(rows)


def admissible(fed, s, label, theta, cred_scope, use_q="true", check_residency=True, check_q=True, one_hop=False):
    reasons = []
    if s["scope"] > cred_scope:
        reasons.append("authority")
    q = s["q_true"] if use_q == "true" else s["q_est"]
    if check_q and q < theta:
        reasons.append("data quality")
    if not pd.isna(s["form"]):
        out = F.join(label, {s["owner"]: int(s["form"])})
        if check_residency and not fed.envelopes[s["owner"]].admits(F.RAW, s["loc"]):
            reasons.append("residency of data")
    else:
        out = dict(label)
    if one_hop:
        if not pd.isna(s["form"]) and not fed.envelopes[s["owner"]].admits(int(s["form"]), "L_d0"):
            reasons.append("contract")
        return (not reasons), reasons, out
    if check_residency:
        if fed.violating_domains(label, s["loc"]):
            reasons.append("residency of data")
        if fed.violating_domains(out, s["endpoint"]) or fed.violating_domains(label, s["endpoint"]):
            reasons.append("residency of inference")
        if fed.violating_domains(out, "L_d0"):
            reasons.append("residency of data")
    return (not reasons), reasons, out


SYSTEMS = {"DSAS": dict(use_q="est"), "A5": dict(use_q="est", check_q=False),
           "A3": dict(use_q="est", check_q=False, check_residency=False),
           "B3": dict(use_q="est", check_q=False, one_hop=True)}


def run_request(fed, reg, rng, theta=0.7):
    """Precision / recall are measured on the SAME state for every system: at each
    stage, admission is evaluated with the ground-truth upstream label (common state).
    Binding success follows each system's own path (its own choices and labels)."""
    chain = [GOALS[int(rng.integers(0, 8))]] + [GOALS[int(rng.integers(8, 20))] for _ in range(4)]
    cred = int(rng.integers(1, 4))
    out = {s: dict(tp=0, fp=0, fn=0, bound=True, rt=0.0, t=0.0) for s in SYSTEMS}
    reasons = Counter()
    label_true, feasible_truth, rt_truth = {}, True, 0.0
    labels = {s: {} for s in SYSTEMS}
    for g in chain:
        cand = list(reg[reg.goal == g].to_dict("records"))
        truth = {}
        for srow in cand:
            ok, why, o = admissible(fed, srow, label_true, theta, cred)
            truth[srow["sid"]] = (ok, o)
            for w in why:
                reasons[w] += 1
        for s, kw in SYSTEMS.items():
            t0 = time.perf_counter()
            for srow in cand:                                   # decisions on the common state
                ok, _, _ = admissible(fed, srow, label_true, theta, cred, **kw)
                tr = truth[srow["sid"]][0]
                out[s]["tp"] += ok and tr; out[s]["fp"] += ok and not tr; out[s]["fn"] += (not ok) and tr
            out[s]["t"] += time.perf_counter() - t0
            chosen, best = None, None                           # binding on the system's own path
            for srow in cand:
                ok, _, o = admissible(fed, srow, labels[s], theta, cred, **kw)
                if ok and (best is None or srow["rt"] < best):
                    best, chosen = srow["rt"], (srow, o)
            if chosen is None:
                out[s]["bound"] = False
            else:
                tr_ok, _, _ = admissible(fed, chosen[0], labels[s], theta, cred)   # truly admissible on its path?
                if not tr_ok:
                    out[s]["bound"] = False
                labels[s] = chosen[1]; out[s]["rt"] += chosen[0]["rt"]
        oks = [(sr["rt"], truth[sr["sid"]][1]) for sr in cand if truth[sr["sid"]][0]]
        if oks:
            best_rt, label_true = min(oks, key=lambda x: x[0]); rt_truth += best_rt
        else:
            feasible_truth = False
    for s in out:
        out[s]["feasible_truth"] = feasible_truth
        out[s]["rt_truth"] = rt_truth
    return out, reasons


def part(which, chunk="0"):
    rows, rs = [], []
    if which == "size":
        grid = [(n, 0.3) for n in [100, 250, 500, 1000, 2500, 5000]]
        seeds = range(10)
    else:
        levels = [0.0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8]
        grid = [(1000, r) for r in levels[int(chunk)::3]]
        seeds = range(15)
    for (n, rho), sd in itertools.product(grid, seeds):
        rng = np.random.default_rng(sd * 97 + n)
        fed = make_federation(8, rho, rng, n_providers=3)
        reg = make_registry(fed, n, rng)
        for q in range(6):
            out, reasons = run_request(fed, reg, rng)
            for s, o in out.items():
                rows.append(dict(size=n, restrictiveness=rho, seed=sd, req=q, system=s, **o))
            rs.append(dict(size=n, restrictiveness=rho, **reasons))
    pd.DataFrame(rows).to_csv(f"{RES}/x07_{which}_{chunk}.csv", index=False)
    pd.DataFrame(rs).to_csv(f"{RES}/x07_{which}_{chunk}_reasons.csv", index=False); print(which, chunk, len(rows))


def plot():
    import glob
    from common import LS, ci
    style()
    sz = pd.read_csv(f"{RES}/x07_size_0.csv")
    rs = pd.concat([pd.read_csv(f) for f in sorted(glob.glob(f"{RES}/x07_restrict_[0-9].csv"))], ignore_index=True)
    rr = pd.concat([pd.read_csv(f) for f in sorted(glob.glob(f"{RES}/x07_restrict_[0-9]_reasons.csv"))], ignore_index=True).fillna(0)
    sysn = list(SYSTEMS); mk = {"DSAS": "o", "A5": "*", "A3": ">", "B3": "D"}
    per_seed = sz.groupby(["size", "system", "seed"])[["tp", "fp", "fn"]].sum().reset_index()
    per_seed["precision"] = per_seed.tp / (per_seed.tp + per_seed.fp)
    per_seed["recall"] = per_seed.tp / (per_seed.tp + per_seed.fn)
    fig, axs = plt.subplots(2, 3, figsize=(14, 7.8))
    for ax, met, letter, ttl in [(axs[0, 0], "precision", "a", "Precision of admission"), (axs[0, 1], "recall", "b", "Recall of admission")]:
        for s_ in sysn:
            x = per_seed[per_seed.system == s_].groupby("size")[met]
            m = x.mean() * 100; band = [ci(v * 100) for _, v in x]
            ax.plot(m.index, m.values, marker=mk[s_], color=COLORS[s_], ls=LS.get(s_, "-"), label=LABELS.get(s_, s_))
            ax.fill_between(m.index, [b[0] for b in band], [b[1] for b in band], color=COLORS[s_], alpha=0.15)
        ax.set_xscale("log"); ax.set_xlabel("Registry size (services)"); ax.set_ylabel(f"{met.capitalize()} vs ground truth (%, mean, 95% CI)")
        panel(ax, letter, ttl)
    axs[0, 0].legend(fontsize=7, loc="lower left")
    ax = axs[0, 2]
    f = rs[rs.feasible_truth]
    for s_ in sysn:
        g = f[f.system == s_].groupby("restrictiveness")["bound"]
        p = g.mean(); n = g.size()
        half = 1.96 * np.sqrt(p * (1 - p) / n)
        ax.errorbar(p.index, 100 * p.values, yerr=100 * half.values, marker=mk[s_], color=COLORS[s_], ls=LS.get(s_, "-"), capsize=2, label=LABELS.get(s_, s_))
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Feasible chains bound validly (%, 95% CI)")
    ax.legend(fontsize=7, loc="lower right", bbox_to_anchor=(1.0, 0.1)); panel(ax, "c", "Binding success (90 chains per point)")
    ax = axs[1, 0]
    for s_ in sysn:
        x = sz[sz.system == s_].groupby("size")["t"].median() * 1e3
        ax.plot(x.index, x.values, marker=mk[s_], color=COLORS[s_], ls=LS.get(s_, "-"), label=LABELS.get(s_, s_))
    ax.set_xscale("log"); ax.set_yscale("log"); ax.set_xlabel("Registry size (services)"); ax.set_ylabel("Admission time per chain (ms, median)")
    ax.legend(fontsize=7); panel(ax, "d", "Cost of admission checks")
    ax = axs[1, 1]
    lev = [0.0, 0.2, 0.4, 0.6, 0.8]; pos = np.arange(len(lev))
    piv = f.pivot_table(index=["restrictiveness", "seed", "req"], columns="system", values="rt").reset_index()
    tru = f[f.system == "DSAS"].set_index(["restrictiveness", "seed", "req"])["rt_truth"]
    piv = piv.join(tru, on=["restrictiveness", "seed", "req"])
    for i, s_ in enumerate(["DSAS", "A3"]):
        data = [(piv[piv.restrictiveness == l][s_] / piv[piv.restrictiveness == l]["rt_truth"]).replace([np.inf], np.nan).dropna().values for l in lev]
        bp = ax.boxplot(data, positions=pos + (i - 0.5) * 0.35, widths=0.3, patch_artist=True, showfliers=False, medianprops=dict(color="black"))
        for p_ in bp["boxes"]:
            p_.set_facecolor(COLORS[s_]); p_.set_alpha(0.5)
        ax.plot([], [], color=COLORS[s_], lw=6, alpha=0.5, label=LABELS.get(s_, s_) + (" (valid binding)" if s_ == "DSAS" else " (QoS-only, before check)"))
    ax.axhline(1, color="grey", ls="--", lw=0.8)
    ax.set_xticks(pos); ax.set_xticklabels([str(l) for l in lev]); ax.set_xlabel("Envelope restrictiveness")
    ax.set_ylabel("Chain response time / oracle admissible chain"); ax.legend(fontsize=7, loc="upper left"); panel(ax, "e", "QoS of the chains (same feasible chains)")
    ax = axs[1, 2]
    cats = ["authority", "data quality", "residency of data", "residency of inference"]
    shares = rr.groupby("restrictiveness")[[c for c in cats if c in rr.columns]].sum()
    shares = shares.div(shares.sum(axis=1), axis=0) * 100
    bottom = np.zeros(len(shares)); cm = ["#9e9e9e", "#d9d9d9", "#1f4e9c", "#6baed6"]; hatch = ["", "//", "", ".."]
    for c, colr, h in zip(cats, cm, hatch):
        if c in shares:
            ax.bar(range(len(shares)), shares[c].values, bottom=bottom, color=colr, hatch=h, label=c, edgecolor="white", lw=0.4)
            bottom += shares[c].values
    ax.set_xticks(range(len(shares))); ax.set_xticklabels([f"{x:.1f}" for x in shares.index])
    ax.set_xlabel("Envelope restrictiveness"); ax.set_ylabel("Share of exclusion reasons (%)")
    ax.legend(fontsize=7, loc="upper center", bbox_to_anchor=(0.5, -0.16), ncol=2); panel(ax, "f", "Why services are not admissible")
    fig.tight_layout(); save(fig, "x07_binding")
    g = sz[sz["size"] == 1000].groupby("system")[["tp", "fp", "fn"]].sum()
    tab = pd.DataFrame({"precision": g.tp / (g.tp + g.fp), "recall": g.tp / (g.tp + g.fn)})
    tab["valid_binding_feasible_chains_pct"] = f[f.restrictiveness == 0.3].groupby("system")["bound"].mean() * 100
    tab.round(3).to_csv(f"{RES}/x07_table.csv"); print(tab.round(3))


if __name__ == "__main__":
    part(*sys.argv[1:]) if sys.argv[1] != "plot" else plot()
