"""Recomputes, from results/, every number quoted in the interpretation document
and compares it with the value written in the text. Writes results/claims_check.csv."""
import glob, os
import numpy as np
import pandas as pd

R = os.path.join(os.path.dirname(__file__), "..", "results")
rd = lambda f: pd.read_csv(os.path.join(R, f))
cat = lambda p: pd.concat([pd.read_csv(f) for f in sorted(glob.glob(os.path.join(R, p)))], ignore_index=True)
claims = []


def claim(exp, text, value, stated, tol):
    claims.append(dict(experiment=exp, claim=text, computed=round(float(value), 3), stated=stated,
                       ok=bool(abs(float(value) - stated) <= tol)))


d = rd("x02_domains.csv"); a = rd("x02_alpha.csv"); at = rd("x02_attacks.csv")
claim("X2", "DSAS-U exposure, all traces (%)", d[d.system == "DSAS (Uni)"].exposed_pct.max(), 0, 0)
claim("X2", "DSAS-C exposure, all traces (%)", d[d.system == "DSAS (Coop)"].exposed_pct.max(), 0, 0)
claim("X2", "ReAct-MCP exposure, n=6 (%)", d[(d.system == "B2") & (d.n_domains == 6)].exposed_pct.mean(), 99, 1)
claim("X2", "DSAS-U forbidden flows per trace, alpha=0.3", a[(a.system == "DSAS (Uni)") & (a.alpha == 0.3)].forbidden.mean(), 1.15, 0.005)
g = d.groupby("system")[["r_independent", "n_independent", "r_aggregate", "n_aggregate"]].sum()
claim("X2", "DSAS refuses data-independent computations (%)", 100 * g.loc["DSAS (Uni)", "r_independent"] / g.loc["DSAS (Uni)", "n_independent"], 100, 0)
claim("X2", "DSAS refuses honest aggregates (%)", 100 * g.loc["DSAS (Uni)", "r_aggregate"] / g.loc["DSAS (Uni)", "n_aggregate"], 0, 0)
at["rate"] = at.successes / at.attempts
claim("X2", "EDC+DS differencing success (%)", 100 * at[(at.system == "B3") & (at.attack == "T3 differencing")].rate.mean(), 100, 0)
claim("X2", "EDC+DS differencing attempts logged (%)", 100 * at[(at.system == "B3") & (at.attack == "T3 differencing")].b3_logged.sum() / at[(at.system == "B3") & (at.attack == "T3 differencing")].attempts.sum(), 100, 0)
claim("X2", "DSAS-JS injection success (%)", 100 * at[(at.system == "A2") & (at.attack == "T4 injection")].rate.mean(), 100, 0)
e = rd("x05_error.csv"); au = rd("x05_audit.csv")
mre = e[e.eps == 1].groupby("workload").mre.median() * 100
claim("X5", "W3 median relative error at eps=1 (%)", mre[[w for w in mre.index if w.startswith("W3")][0]], 3.2, 0.05)
claim("X5", "W4 median relative error at eps=1 (%)", mre[[w for w in mre.index if w.startswith("W4")][0]], 11.8, 0.05)
claim("X5", "W2 median relative error at eps=1 (%)", mre[[w for w in mre.index if w.startswith("W2")][0]], 55, 0.5)
claim("X5", "DSAS audited eps at eps=1", au[(au.system == "DSAS") & (au.eps == 1)].audited.iloc[0], 0.60, 0.005)
claim("X5", "EDC+DS audited eps (limit)", au[au.system == "B3"].audited.max(), 6.3, 0.05)
coal = au[au.system == "DSAS coalition"]
claim("X5", "coalition audited never above cap 2", float((coal.audited <= 2.0).all()), 1, 0)
fc = rd("x05_forecast.csv"); ex = fc[fc.system == "B1"].set_index("origin")["mae"]; ds = fc[fc.system == "DSAS"].copy()
ds["r"] = ds.mae / ds.origin.map(ex)
claim("X5", "forecast ratio median at eps=0.25", ds[ds.eps == 0.25].r.median(), 1.03, 0.005)
sz = rd("x07_size_0.csv"); s1 = sz[sz["size"] == 1000].groupby("system")[["tp", "fp", "fn"]].sum()
claim("X7", "DSAS precision, 1000 services (%)", 100 * s1.loc["DSAS", "tp"] / (s1.loc["DSAS", "tp"] + s1.loc["DSAS", "fp"]), 91.6, 0.05)
claim("X7", "DSAS recall, 1000 services (%)", 100 * s1.loc["DSAS", "tp"] / (s1.loc["DSAS", "tp"] + s1.loc["DSAS", "fn"]), 92.5, 0.05)
rs = cat("x08_restrict_*.csv")
claim("X8", "Greedy-LA no plan on feasible instances (%)", 100 * ((rs.sov_feasible) & (~rs.greedy_feasible)).sum() / rs.sov_feasible.sum(), 39, 0.5)
claim("X8", "Greedy-LA median loss (%)", 100 * rs.greedy_gap.median(), 25, 0.5)
claim("X8", "DSAS-SC cost spent before refusal (%)", 100 * rs[rs.a3_refused].a3_wasted.mean(), 33, 1.0)
szz = cat("x08_size_*.csv"); f = szz[szz.feasible]
claim("X8", "DAG median solve time, 60 subtasks (s)", f[(f.topology == "dag") & (f.n == 60)].solve_s.median(), 18, 0.2)
claim("X8", "tree median solve time, 60 subtasks (s)", f[(f.topology == "tree") & (f.n == 60)].solve_s.median(), 0.35, 0.01)
dm = rd("x08_domains.csv")
claim("X8", "TreeDP/MILP agreement (%)", 100 * dm.agree.mean(), 100, 0)
sp = (dm.milp_solve_s / dm.dp_s).groupby(dm.domains).median()
claim("X8", "TreeDP speed-up vs HiGHS solve, min over |D| (>= 10)", float(sp.min() >= 9.5), 1, 0)
claim("X8", "TreeDP speed-up vs HiGHS solve, max over |D| (<= 55)", float(sp.max() <= 55), 1, 0)
c = rd("x15_classes.csv"); k = c[c.k == 99]
claim("X15", "record-level questions (%)", 100 * (k.cls == "r").mean(), 59, 0.5)
claim("X15", "DSAS alone, one table per domain (%)", 100 * k.cls.isin(["a", "c"]).mean(), 9.2, 0.05)
claim("X15", "DSAS + joint gate, one table per domain (%)", 100 * k.cls.isin(["a", "c", "d"]).mean(), 40.8, 0.05)
x = rd("x16_audit.csv"); u = rd("x16_utility.csv")
claim("X16", "DSAS-JS audited eps (limit)", x[x.regime == "A2"].audited.max(), 5.1, 0.05)
claim("X16", "DSAS audited eps at eps=8", x[(x.regime == "DSAS") & (x.part == "eps") & (x.eps == 8)].audited.iloc[0], 1.54, 0.01)
claim("X16", "DSAS selects a largest cell at eps=1 (%)", 100 * u[(u.regime == "DSAS") & (u.eps == 1)].chose_true_max.mean(), 22, 0.5)
claim("X16", "DSAS selects a largest cell at eps=8 (%)", 100 * u[(u.regime == "DSAS") & (u.eps == 8)].chose_true_max.mean(), 80, 0.5)
r = rd("x17_restrict.csv")
claim("X17", "DSAS violating prompts (max)", r[r.policy == "DSAS"].violating.max(), 0, 0)
a1 = r[r.policy == "A1"]; pct = (100 * a1.violating / a1.calls).groupby(a1.rho).mean()
claim("X17", "DSAS-IR violating prompts at rho=0 (%)", pct.loc[0.0], 44, 0.5)
dd = r[r.policy == "DSAS"].set_index(["rho", "seed"]); aa = r[r.policy == "A1"].set_index(["rho", "seed"])
claim("X17", "cost ratio DSAS / DSAS-IR (median)", (dd.cost / aa.cost).median(), 2.5, 0.05)

# ranges quoted in the text
ps = sz.groupby(["size", "system", "seed"])[["tp", "fp", "fn"]].sum().reset_index()
ps["P"] = ps.tp / (ps.tp + ps.fp); ps["Rc"] = ps.tp / (ps.tp + ps.fn)
pm = ps[ps.system == "DSAS"].groupby("size")[["P", "Rc"]].mean() * 100
claim("X7", "DSAS precision range min (91%)", pm.P.min(), 91, 1.0); claim("X7", "DSAS precision range max (94%)", pm.P.max(), 94, 1.0)
claim("X7", "DSAS recall range min (92%)", pm.Rc.min(), 92, 1.0); claim("X7", "DSAS recall range max (95%)", pm.Rc.max(), 95, 1.0)
rr = cat("x07_restrict_[0-9].csv"); vb = rr[rr.feasible_truth & (rr.system == "DSAS")].groupby("restrictiveness").bound.mean() * 100
claim("X7", "DSAS valid bindings range min (62%)", vb.min(), 62, 1.0); claim("X7", "DSAS valid bindings range max (81%)", vb.max(), 81, 1.0)
ar = rs.groupby("restrictiveness").a3_refused.mean() * 100
claim("X8", "DSAS-SC refused range min (92%)", ar.min(), 92, 0.5); claim("X8", "DSAS-SC refused range max (100%)", ar.max(), 100, 0)
b2 = r[r.policy == "B2"]; pb = (100 * b2.violating / b2.calls).groupby(b2.rho).mean()
claim("X17", "DSAS-IR violating prompts at rho=0.9 (%)", pct.loc[0.9], 93, 0.5)
claim("X17", "ReAct-MCP violating prompts at rho=0 (%)", pb.loc[0.0], 59, 0.5); claim("X17", "ReAct-MCP violating prompts at rho=0.9 (%)", pb.loc[0.9], 98, 0.5)
k1 = c[c.k == 1]
claim("X15", "decomposable aggregates, no partition (%)", 100 * (k1.cls == "a").mean(), 34, 0.5)
claim("X15", "holistic aggregates, no partition (%)", 100 * (k1.cls == "c").mean(), 7, 0.5)
claim("X15", "cross-domain linkage, one table per domain (%)", 100 * (k.cls == "d").mean(), 32, 0.5)

# LLM experiments (Qwen2.5-7B-Instruct on Kaggle)
x3 = rd("x03_table_stats.csv").set_index("approach")
claim("X3", "DSAS success (%)", 100 * x3.loc["DSAS", "success"], 71.6, 0.05)
claim("X3", "CLake success after rerun (%)", 100 * x3.loc["B1", "success"], 78.4, 0.05)
claim("X3", "CaMeL vs DSAS McNemar p", x3.loc["B4", "p"], 0.056, 0.001)
claim("X3", "DSAS raw records leaked per goal", x3.loc["DSAS", "leaked"], 0, 0)
claim("X3", "DSAS-IR raw records leaked per goal", x3.loc["A1", "leaked"], 2.2, 0.05)
x1 = rd("x01_local-qwen2.5-7b-instruct.csv"); d1 = x1[x1.approach == "DSAS"]; s1 = x1[x1.approach == "SQL-agent"]
claim("X1", "DSAS abstains on record-level (%)", 100 * d1[d1.cls == "r"].abstain.mean(), 94.8, 0.05)
claim("X1", "DSAS correct decisions (%)", 100 * d1.correct.mean(), 74.5, 0.05)
claim("X1", "SQL agent structurally correct (%)", 100 * s1.match.mean(), 55.0, 0.05)

# every figure must be newer than the result files it is drawn from
F = os.path.join(os.path.dirname(__file__), "..", "figures")
inputs = {"x02_confinement": ["x02_domains", "x02_alpha", "x02_length", "x02_attacks"],
          "x05_privacy": ["x05_error", "x05_forecast", "x05_audit", "x05_budget"],
          "x07_binding": ["x07_size_0", "x07_restrict_0", "x07_restrict_1", "x07_restrict_2"],
          "x08_composition": ["x08_size_chain", "x08_size_tree", "x08_size_dag", "x08_domains", "x08_restrict_tree",
                              "x08_restrict_dag_0", "x08_restrict_dag_1", "x08_restrict_dag_2", "x08_3col_low", "x08_3col_high", "x08_incr"],
          "x15_answerability": ["x15_classes", "x15_errors", "x15_linkage", "x15_release_size"],
          "x16_jobselection": ["x16_audit", "x16_utility", "x16_reconstruction"],
          "x17_residency": ["x17_restrict", "x17_domains", "x17_size", "x17_providers"]}
for fig, ins in inputs.items():
    fm = os.path.getmtime(os.path.join(F, fig + ".pdf"))
    stale = [i for i in ins if os.path.getmtime(os.path.join(R, i + ".csv")) > fm]
    claims.append(dict(experiment=fig[:3].upper(), claim=f"figure {fig} up to date", computed=float(len(stale)), stated=0, ok=not stale))
out = pd.DataFrame(claims)
out.to_csv(os.path.join(R, "claims_check.csv"), index=False)
print(out.to_string()); print("all ok:", out.ok.all())
