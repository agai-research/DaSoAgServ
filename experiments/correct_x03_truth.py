"""Post-run correction of the X3 ground truth for the goals "How many patients older than 75
were admitted in region R?" (the runs on Kaggle counted stays; the question counts
patients). The model answers are unchanged; no model call is made.

Input : results/x03_local-qwen2.5-7b-instruct_raw.csv  (as produced on Kaggle)
Output: results/x03_local-qwen2.5-7b-instruct.csv      (truth and success corrected)

The region of each goal is recovered from the number of stays of patients over 75 in
that region (the truncated goal text does not contain it); the mapping is checked to be
unambiguous. Success uses the rule of llm_agents.success for counts: within 10 % of the
truth, or within 3 units.
"""
import os
import sys

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, ".."))
from dsas.example import load_tables  # noqa: E402

RES = os.path.join(HERE, "..", "results")
raw = pd.read_csv(os.path.join(RES, "x03_local-qwen2.5-7b-instruct_raw.csv"))
T = load_tables()
stays_to_patients = {}
for d in ("d2", "d3"):
    s = T[d]["stays"]
    s = s[s.age_n > 75]
    for _, g in s.groupby("region"):
        stays_to_patients.setdefault(len(g), set()).add(g.unit.nunique())
ambiguous = [k for k, v in stays_to_patients.items() if len(v) > 1]
assert not ambiguous, f"ambiguous stay counts: {ambiguous}"
age = raw.kind.str.startswith("How many patients older than 75")
out = raw.copy()
out.loc[age, "truth"] = [float(next(iter(stays_to_patients[int(t)]))) for t in out.loc[age, "truth"]]
ok = lambda t, a: (not pd.isna(a)) and abs(a - t) <= max(0.10 * abs(t), 3.0, 0.5)
out.loc[age, "success"] = [ok(t, a) for t, a in zip(out.loc[age, "truth"], out.loc[age, "answer"])]
out.to_csv(os.path.join(RES, "x03_local-qwen2.5-7b-instruct.csv"), index=False)
print(f"{int(age.sum())} goal rows corrected; {int((out.success != raw.success).sum())} successes changed")
