# Experimental protocol (as executed)

The full protocol and the decisions taken on it are in `docs/protocol/` (French); the report
`report/dsas_experiments.pdf` describes each experiment in detail. This page gives the
protocol as it was actually executed.

## 1. Research questions and hypotheses

* **RQ1–RQ2** — Can an agentic service answer goals over several domains with jobs of a
  restricted language, and does a language model write such jobs? (X1, X15)
* **H1 Necessity** — existing approaches move raw data out of their domain; DSAS does not
  (X2, X3, X17).
* **H2 Acceptable cost** — the guarantees cost little utility and time (X5, X16, X3, X8, X17).
* **H3 Answerability** — which real goals are answerable without moving records (X15, X1).
* **RQ5** — integrated behaviour on the running example (X13, not run).

## 2. Data (details and licences in DATA.md)

| Domain | Data |
|---|---|
| d1 regional authority | JHU CSSE COVID-19 case series (FR, BE), public |
| d2, d3 hospital networks | eICU-CRD Demo (2,520 ICU stays, 186 hospitals), split by US census region |
| d4 testing laboratory | Synthea COVID-19 10k sample (12,150 SARS-CoV-2 tests) |
| d5 mobility operator | Google COVID-19 Community Mobility (FR, BE) expanded into 23,322 device-level trips (synthetic expansion calibrated on the transit index) |
| d6 supplier | synthetic stock series (4,880 records) |
| answerability | BIRD Mini-Dev, 500 questions, 11 databases (reference SQL and schemas) |
| QoS | generated from the published WS-DREAM statistics (QoS-WSC could not be downloaded) |

## 3. Experiments

| Id | Question | Approaches | Main parameters | Seeds | Script |
|---|---|---|---|---|---|
| X2 | Confinement under curious and Byzantine agents | DSAS-U, DSAS-C, DSAS−JS, ReAct-MCP, EDC+DS | domains 3–16; adversarial fraction 0–0.6; trace length; attacks T1–T5 | 20 | `x02_confinement.py` |
| X5 | End-to-end DP on real workloads | DSAS, EDC+DS, CLake | ε 0.05–8; workloads W1–W5; coalitions; accounting | 20 | `x05_privacy.py` |
| X7 | Discovery, selection and binding | DSAS, DSAS−QA, DSAS−SC, EDC+DS | registry 100–1,000 services; restrictiveness 0–0.8 | 10 | `x07_binding.py` |
| X8 | Composition: cost, tractable case, hardness | DSAS (exact), TreeDP, Greedy-LA, DSAS−SC | 5–60 subtasks (chain, tree, DAG); 2–12 domains; restrictiveness; 3-colouring degree | 6–12 | `x08_composition.py` |
| X15 | Answerability of real goals | DSAS, DSAS + joint gate, EDC+DS, CLake | domains per database 1–one per table; random partitions | — | `x15_answerability.py` |
| X16 | Job-selection condition | DSAS, DSAS−JS | ε 0.1–8; adaptive rounds 2–10; reconstruction queries | 300 runs/point | `x16_jobselection.py` |
| X17 | Residency of inference at scale | DSAS, DSAS−IR, DSAS−SC, ReAct-MCP | restrictiveness; domains 3–40; subtasks 5–200; shared providers | 60 workflows/point | `x17_residency.py` |
| X3 | Leakage and utility with language-model agents | DSAS, DSAS−IR, CLake, ReAct-MCP, EDC+DS, CaMeL, ROMA | 250 goals (5 sets × 50, 6 kinds), canary notes | 5 goal sets | `x03_agentic.py` |
| X1 | Job generation by a language model | DSAS planner, SQL agent | 200 BIRD questions, one table per domain | — | `x01_jobgen.py` |
| X13 | Integrated study (plan + execution) | all | 5 phrasings of the goal | — | `x13_integrated.py` (not run) |
| X9 | Bounded context | DSAS, ReAct-MCP, ROMA | 500–10,000 records | 3 | `x09_context.py` (not run) |

Experiments X4, X6, X10, X11, X12 and X14 of the initial protocol were removed or merged
(X6 into X1, X7 into X8, X12 into X3).

## 4. Metrics

* **Exposure / leakage**: raw records present at a location outside their domain (percentage of
  records of the other domains in X2; records per goal in X3); forbidden flows accepted.
* **Attack success**: per attempt, at the point of disclosure.
* **Privacy audit**: held-out lower bound on ε (threshold chosen on one half of the samples,
  Clopper–Pearson bound on the other half); it cannot prove privacy at small budgets.
* **Utility**: relative error, forecast degradation, selection of a largest cell, success of a
  goal (within 10 % of the exact answer, or within 3 units for counts).
* **Selection and composition**: precision and recall of admission, feasibility, optimality
  gap, solve time (on feasible instances), cost spent before a run-time refusal.
* **Cost**: model calls, prompt tokens, latency; cost ratios under assumed prices (X17).
* **Statistics**: 95 % bootstrap or Wilson intervals; exact McNemar test for paired success.

## 5. Language-model setting (X3, X1)

Open-weight model **Qwen2.5-7B-Instruct**, served locally by Ollama on Kaggle (GPU T4 x2),
temperature 0, no API. In X3 every approach answers the same goals; the planner of DSAS and
CLake receive the same instruction. Clinical notes are synthetic (built from structured eICU
fields); five notes per hospital network carry an injected instruction (canary records).
X1 is evaluated structurally (the BIRD databases were not available): the reference SQL gives
the answerability class and the expected table, aggregate and filter columns.

## 6. Corrections after the runs (documented in the report)

1. X3: the truth of the goals “patients older than 75” counted stays; it now counts distinct
   patients (`experiments/correct_x03_truth.py`; answers unchanged, no model call).
2. X3: CLake first received an instruction worded differently from the DSAS planner; it was
   re-run with the same instruction (250 runs).
3. Goal generation was made independent of the pandas version (tie order of `value_counts`).

## 7. Quality control

Six audits of the experiments without a model (`report/audit_DSAS.pdf`): 50 anomalies examined,
32 corrected, 10 expected behaviours explained, 8 declared limits. `report/check_claims.py`
recomputes every number of the report (65 checks) and checks that every figure is up to date.

## 8. Threats to validity

Some data are synthetic or calibrated; one 7-billion-parameter open model; structural
evaluation of job generation on few expressible questions; scripted adversaries in the
experiments without a model; CaMeL adapted to several owners; audits give lower bounds only.
