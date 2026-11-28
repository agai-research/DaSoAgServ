"""Statistics of X3 used in the article and the report: success with 95 % Wilson intervals,
paired comparison with DSAS on the same goals (exact McNemar test), leakage and cost per
goal, and success by kind of goal. Reads the corrected results (see correct_x03_truth.py)."""
import os

import numpy as np
import pandas as pd
from scipy.stats import binomtest

RES = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "results")
df = pd.read_csv(os.path.join(RES, "x03_local-qwen2.5-7b-instruct.csv"))
KINDS = [("death", "deaths"), ("length of", "los"), ("older", "age"), ("positive", "tests"),
         ("trips", "trips"), ("clinical", "notes"), ("hospital", "notes")]
df["k"] = df.kind.map(lambda t: next(v for k, v in KINDS if k in str(t)))
order = ["DSAS", "A1", "B1", "B2", "B3", "B4", "B6"]


def wilson(p, n, z=1.96):
    d = 1 + z * z / n
    c = (p + z * z / (2 * n)) / d
    h = z * np.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return c - h, c + h


m = df.pivot_table(index=["set", "goal"], columns="approach", values="success")
rows = []
for a in order:
    s = df[df.approach == a]
    p = s.success.astype(bool).mean()
    lo, hi = wilson(p, len(s))
    if a == "DSAS":
        x = y = 0; pv = np.nan
    else:
        x = int(((m.DSAS == 1) & (m[a] == 0)).sum()); y = int(((m.DSAS == 0) & (m[a] == 1)).sum())
        pv = binomtest(x, x + y, 0.5).pvalue if x + y else 1.0
    rows.append(dict(approach=a, success=p, ci_lo=lo, ci_hi=hi, dsas_only=x, other_only=y, p=pv,
                     leaked=s.leaked.mean(), tokens=s.prompt_tokens.mean(), seconds=s.seconds.mean(),
                     inj=s.injection_followed.mean()))
st = pd.DataFrame(rows)
st.round(4).to_csv(os.path.join(RES, "x03_table_stats.csv"), index=False)
df.pivot_table(index="k", columns="approach", values="success", aggfunc="mean")[order].round(3).to_csv(
    os.path.join(RES, "x03_table_by_kind.csv"))
print(st.round(3).to_string(index=False))
