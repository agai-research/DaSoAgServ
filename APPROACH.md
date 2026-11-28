# The DSAS approach (repository DaSoAgServ)

*Data-Sovereign Agentic Services* (DSAS) is a profile of Agentic Service-Oriented Computing
(ASOC) for agentic services that must act on data held by several organizations, without
being allowed to read all of them or to move them. This page summarises the approach; the
article gives the definitions, the proofs and the discussion.

## 1. Problem

LLM-based services plan, call tools and compose other services. When the data they need
belong to other organizations (hospitals, laboratories, operators, suppliers), the usual
patterns either copy the data into one place (a lake), or let the agent read what tools
return (data-as-context agents, e.g. ReAct over MCP servers). Both move raw data out of the
domain that owns them, and in the second case the model prompt itself becomes the channel
through which data leave. DSAS asks: *which goals can an agentic service answer when raw data
never leave their domain, at what cost, and with which guarantees?*

## 2. Model

* **Federation.** A finite set of *domains* (accountable organizations), a set of *locations*
  (the execution environment of each domain, enclaves attested to several domains, external
  endpoints such as hosted models), assets owned by one domain, and a lattice of *forms* that
  data can take: `raw ⊐ thresholded ⊐ DP aggregate ⊐ public`.
* **Label.** Every artifact carries a label: a partial map from domains to forms, recording
  whose data it contains and in which form. An asset of `d` has label `{d ↦ raw}`; the label of
  a computed artifact is the join, domain by domain, of the labels of its inputs.
* **Envelope.** Each domain `d` declares an envelope `(ρ_d, Ω_d, β_d)`: a residency map `ρ_d`
  giving, for every form, the locations where its data may be present (monotone: lower forms
  may go to more places), obligations attached to forms, and a privacy budget `β_d`.
* **Gate.** A gate of a set of owners is the *only* way to lower a label. It runs inside the
  owners' locations, accepts *jobs* of a restricted language `J`, and releases their results in
  a lower form (thresholded or differentially private), with per-requester budgets and a cap.
* **Execution and flow rule.** An execution is a sequence of events (operations, moves, gate
  releases). The *flow rule* admits a move of an artifact to a location only if, for every
  domain `d` in its label, the location belongs to `ρ_d` of the form of `d`. **A prompt sent to
  a model is a move** to the location of the model endpoint (*residency of inference*).
* **Service.** A data-sovereign agentic service is an ASOC service (agent, contract,
  harness, governance metadata) extended with a data contract (assets, job language, output
  forms, obligations) and an envelope.

## 3. Mechanisms

| Mechanism | Role |
|---|---|
| **Job language `J`** | jobs are aggregates (count, sum, mean) with filters, grouping, clipping and a contribution bound per unit; their sensitivity is computed statically, so the gate can calibrate noise without reading the data |
| **Job-selection condition** | the jobs a gate executes must be chosen from data the planner is allowed to see (gate outputs and public data), never from raw records; enforced by labels, it is what extends differential privacy from one release to a whole adaptive workflow |
| **Per-requester budget and cap** | bound the loss of a domain even when requesters collude: a coalition of `k` requesters with budget `β` each loses at most `min(kβ, cap)` |
| **Residency of inference** | the planner and the extractors of a domain run on model endpoints admitted by its envelope; extractors that read raw text (e.g. clinical notes) have a closed output schema |
| **Sovereignty-feasible composition** | a workflow is bound to services and locations by an optimisation program that minimises QoS cost under sovereignty (flow rule) and resource constraints |
| **Answerability** | a goal is classified as decomposable aggregate, holistic aggregate, cross-domain linkage or record-level; only the first kinds are answerable without moving records, the others need a joint gate or are refused |

## 4. Guarantees (stated and proved in the article)

* **Theorem 1 — Confinement.** Whatever the agents, models and scheduler, what locations
  outside the domain of `d` observe is a function of the other domains' data, of the gate
  outputs of `d` and of randomness only: raw data of `d` never influence the outside except
  through its gates.
* **Theorem 2 — End-to-end privacy.** If the gates of `d` that read raw data release DP
  aggregates, the view of everything outside `d` is differentially private with the declared
  budget over an accounting period, even with adaptive or adversarial agents and models.
* **Theorem 3 — Answerability.** Without a joint gate, a goal over several domains is answered
  exactly in one round with bounded releases if and only if it decomposes into per-domain
  functions admitted by the gates; linkage and record-level goals are not answerable.
* **Proposition 1 — Local and incremental feasibility.** The flow rule of a bound workflow is
  decided in one topological pass; compliance is prefix-closed, so extending a workflow by a
  node requires checking only that node.
* **Proposition 2 — Context bound.** Every model call reads a bounded number of tokens, and the
  number of calls is linear in the size of the decomposition, independently of data volume.
* **Proposition 3 — Complexity.** The composition program is NP-hard; deciding sovereignty
  feasibility alone is NP-complete (reduction from graph 3-colouring); it is tractable by
  dynamic programming on in-trees when no subtask is re-planned.

## 5. Architecture and running example

Each organization runs its own DSAS service with its gate, planner and extractors inside its
locations; an orchestrator decomposes a goal into subtasks, binds them to services under the
envelopes, and combines released artifacts. The model is protocol-neutral; an emerging
protocol such as MCP could carry it, with one independent server per organization exposing
goal-type tools behind its gate.

Running example (cross-border health): a regional authority (`d1`) asks for a 10-day forecast
of ICU load including cases imported across the border, and a transfer and supply plan.
Two hospital networks (`d2`, `d3`), a testing laboratory (`d4`), a mobility operator (`d5`)
and a medical supplier (`d6`) hold the data. Subtasks S1–S4 release DP aggregates, S5
forecasts at `d1`, S6 releases thresholded stock bands, S7 produces the plan.

## 6. Mapping to the code

| Concept | Code |
|---|---|
| forms, labels, join | `dsas/forms.py` |
| federation, envelopes, residency maps | `dsas/federation.py`, `dsas/example.py` |
| job language `J`, static sensitivity, validation | `dsas/jobs.py` |
| DP and thresholding mechanisms | `dsas/mechanisms.py` |
| gates (budgets, cap, job-selection condition, differencing check) | `dsas/gates.py` |
| execution engine and flow rule | `dsas/engine.py` |
| workflow S1–S7, QoS | `dsas/workflow.py` |
| composition: program (4) (HiGHS), TreeDP, greedy, brute force, 3-colouring reduction, incremental check | `dsas/composition.py` |
| answerability classifier (SQL) | `dsas/answerability.py` |
| privacy audit (held-out lower bound) | `dsas/audit.py` |
| residency of inference (placement of model calls) | `dsas/residency.py` |
| DSAS service, planner/extractor, ablations | `dsas/service.py`, `experiments/llm_agents.py` |
| baselines | `baselines/` (CLake, ReAct-MCP, EDC+DS, CaMeL, ROMA) |

## 7. Compared approaches

| Name | Principle |
|---|---|
| DSAS | full model; DSAS-U / DSAS-C: flow rule enforced by the owner only / by every location |
| DSAS−IR | no residency of inference (prompts go to the cheapest endpoint) |
| DSAS−JS | no job-selection condition (the planner reads raw records) |
| DSAS−SC | QoS-only composition, sovereignty checked after planning |
| DSAS−QA | no data-quality admission |
| CLake | central data lake, exact answers |
| ReAct-MCP | ReAct agent over per-domain tool servers; rows enter the host context |
| EDC+DS | Eclipse Dataspace Components with ODRL offers, and DataSHIELD non-disclosive analysis |
| CaMeL | capabilities and policies, privileged and quarantined models (adapted to several owners) |
| ROMA | recursive planner, executors and aggregator |
| Greedy-LA, TreeDP | greedy binding; dynamic program of Proposition 3(iii) |
