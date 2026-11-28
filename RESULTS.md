# Main results

All numbers are recomputed from `results/` by `report/check_claims.py`.

## Experiments without a language model

| Experiment | Finding |
|---|---|
| X2 Confinement | DSAS-U and DSAS-C: no raw record outside its domain in 2,100 traces. ReAct-MCP exposes 99 % of the records of the other domains; EDC+DS yields to every differencing attempt (logged by DataSHIELD, not blocked); DSAS−JS to every injected instruction. DSAS refuses data-independent computations on raw data (conservative labels), never aggregate requests. |
| X5 End-to-end DP | Audited loss below the declared budget at every budget (0.60 for ε = 1); exact releases of EDC+DS reach the detection limit of the audit (6.3). The 10-day forecast is degraded by 3 % at ε = 0.25. |
| X16 Job-selection condition | Without it, the audited loss reaches the detection limit (5.1) for every declared budget up to 4; with it, it stays below the budget (1.54 at ε = 8). Utility price: an adaptive analyst finds a largest cell in 22 % of runs at ε = 1 (80 % at ε = 8) against 100 % when reading raw data. |
| X7 Selection and binding | Precision 91.6 %, recall 92.5 % (1,000 services); DSAS−SC and EDC+DS admit services the envelopes exclude (precision ≤ 51 %). |
| X8 Composition | On feasible instances, 0.35 s (median) for chains and trees of 60 subtasks, 18 s for general DAGs; TreeDP gives the optimum on all in-trees, 10–50 times faster than the solver; checking after planning (DSAS−SC) is refused at run time on 92–100 % of instances after spending a third of the cost; Greedy-LA finds no plan on 39 % of feasible instances. |
| X15 Answerability | 59 % of the BIRD questions ask for records; with one table per domain, 9.2 % are answerable without a joint gate and 40.8 % with one. |
| X17 Residency of inference | DSAS−IR sends 44–93 % of prompts to endpoints the envelopes do not admit; DSAS sends none, at about 2.5 times the cost under assumed prices. |

## Experiments with a language model (Qwen2.5-7B-Instruct, local, temperature 0)

**X3 — leakage and utility, 250 goals per approach**

| Approach | Success (95 % CI) | Paired test vs DSAS (p) | Raw records out of their domain / goal | Prompt tokens | Time (s) |
|---|---|---|---|---|---|
| DSAS | 71.6 % [65.7, 76.8] | — | 0 | 541 | 2.2 |
| DSAS−IR | 71.6 % [65.7, 76.8] | 1.000 | 2.2 | 541 | 2.2 |
| CLake | 78.4 % [72.9, 83.1] | 0.024 | 6,525 | 534 | 2.5 |
| CaMeL | 64.0 % [57.9, 69.7] | 0.056 | 721 | 358 | 1.8 |
| ROMA | 42.8 % [36.8, 49.0] | < 0.001 | 486 | 25,528 | 26.4 |
| EDC+DS | 38.4 % [32.6, 44.6] | < 0.001 | 0 | 325 | 1.4 |
| ReAct-MCP | 30.0 % [24.7, 35.9] | < 0.001 | 89 | 2,804 | 4.6 |

No approach that keeps the data in their domains answers more goals than DSAS; the only one
that answers more (CLake, +7 points) copies every record to a lake. The losses of DSAS come
from DP noise on small groups (mean length of stay) and from goals hard for every approach.
The model followed injected instructions in 12 % of note-based goals; for DSAS the closed
output schema of the extractor discarded them.

**X1 — job generation, 200 BIRD questions**

| Measure | Questions | Result |
|---|---|---|
| DSAS abstains on record-level questions | 115 | 94.8 % [89.1, 97.6] |
| DSAS abstains on cross-domain linkage | 63 | 52.4 % [40.3, 64.2] |
| DSAS writes a valid job, expressible aggregates | 21 | 52.4 % [32.4, 71.7] |
| DSAS writes a correct job, expressible aggregates | 21 | 28.6 % [13.8, 50.0] |
| DSAS correct decisions, all questions | 200 | 74.5 % [68.0, 80.0] |
| SQL agent, structurally correct query | 200 | 55.0 % [48.1, 61.7] |
| SQL agent, query moving or linking records | 200 | 89.0 % |

The overall rates of DSAS and of the SQL agent are not directly comparable (DSAS is credited
for abstaining). With a small model the restricted language works as a refusal mechanism:
its errors cost utility, not safety.
