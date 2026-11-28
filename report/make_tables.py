"""Builds the comparative tables C1 (confinement) and C2 (selection and composition)
from results/ (previously produced by an ad hoc command; now part of run_all.sh)."""
import glob, os
import numpy as np
import pandas as pd

R = os.path.join(os.path.dirname(__file__), "..", "results")
d = pd.read_csv(f"{R}/x02_alpha.csv"); dm = pd.read_csv(f"{R}/x02_domains.csv"); at = pd.read_csv(f"{R}/x02_attacks.csv")
names = {"DSAS (Uni)": "DSAS-U", "DSAS (Coop)": "DSAS-C", "A2": "DSAS\u2212JS", "B2": "ReAct-MCP", "B3": "EDC+DS"}
x = d[d.alpha == 0.3].groupby("system").agg(exposed=("exposed_pct", "mean"), forbidden=("forbidden", "mean"))
g = dm.groupby("system")[["r_aggregate", "n_aggregate", "r_independent", "n_independent"]].sum()
x["ref_agg"] = g.r_aggregate / g.n_aggregate * 100
x["ref_ind"] = g.r_independent / g.n_independent * 100
at["rate"] = at.successes / at.attempts
x["attack_success"] = at.groupby("system").rate.mean() * 100
x["types"] = at.groupby(["system", "attack"]).rate.mean().gt(0).groupby("system").sum()
x = x.loc[list(names)]; x.index = [names[i] for i in x.index]
x.round(2).to_csv(f"{R}/table_C1_confinement.csv")
s7 = pd.read_csv(f"{R}/x07_table.csv", index_col=0)
rs = pd.concat([pd.read_csv(f) for f in glob.glob(f"{R}/x08_restrict_*.csv")]); r3 = rs[rs.restrictiveness == 0.3]
c2 = pd.DataFrame({"X7 precision (%)": (s7.precision * 100).round(1), "X7 recall (%)": (s7.recall * 100).round(1),
                   "X7 valid bindings, feasible chains (%)": s7.valid_binding_feasible_chains_pct.round(1)})
c2.index = [{"DSAS": "DSAS", "A5": "DSAS\u2212QA", "A3": "DSAS\u2212SC", "B3": "EDC+DS"}[i] for i in c2.index]
x8 = pd.DataFrame({"X8 plan found (%)": [r3.sov_feasible.mean() * 100, r3.greedy_feasible.mean() * 100, r3.a3_passes_nores.mean() * 100],
                   "X8 cost spent before refusal (%)": [0.0, np.nan, r3[r3.a3_refused].a3_wasted.mean() * 100]},
                  index=["DSAS", "Greedy-LA", "DSAS\u2212SC"]).round(1)
c2.join(x8, how="outer").to_csv(f"{R}/table_C2_selection_composition.csv")
print(x.round(2)); print(c2.join(x8, how="outer"))
