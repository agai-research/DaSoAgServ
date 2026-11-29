# DaSoAgServ — Data-Sovereign Agentic Services (DSAS)

Implementation, data and experiments of the article
**“Data-Sovereign Agentic Services”** (Mokhtar Sellami, Haithem Mezni — SMART Lab, University of Jendouba).
The repository is named **DaSoAgServ**; the approach is called **DSAS** in the article and in the code.

DSAS lets LLM-based agentic services answer goals over data held by several organizations
**without moving raw data out of their domains**: every artifact carries a label recording
whose data it holds and in which form, each organization declares an envelope of locations
admitted per form, gates are the only way to lower a label, and a prompt sent to a model is
treated as a move of data. See **[APPROACH.md](APPROACH.md)** for a description of the approach.

## Demo

https://github.com/user-attachments/assets/a537f958-1a93-40eb-9896-cdd564b943ab

| Document | Content |
|---|---|
| [APPROACH.md](APPROACH.md) | the approach: model, mechanisms, guarantees, architecture, mapping to the code |
| [PROTOCOL.md](PROTOCOL.md) | the experimental protocol as executed: questions, data, approaches, parameters, metrics |
| [RESULTS.md](RESULTS.md) | the main results, with the numbers reported in the article |
| [DATA.md](DATA.md) | datasets, provenance, preparation and licences |
| `report/dsas_experiments.pdf` | full report (French): every experiment with figure, tables, observations, interpretation |
| `report/audit_DSAS.pdf` | the six audits of the experiments (French): 50 anomalies, origin, status, correction |
| `docs/protocol/` | the protocol documents (French) and the plan of the LLM-based study |

## Repository layout

```
dsas/          the model: forms and labels, federation and envelopes, job language J, mechanisms,
               gates, execution engine (flow rule), workflow, composition (program (4), TreeDP,
               3-colouring reduction), answerability, privacy audit, residency of inference
baselines/     CLake, ReAct-MCP, EDC+DS (EDC/ODRL + DataSHIELD), CaMeL, ROMA; model clients
experiments/   one script per experiment (xNN_*.py), LLM agents and harness, completeness check
data/          raw downloads, processed data (ready to use), preparation scripts, checksums
results/       raw results (CSV) and tables;  figures/  multi-panel figures (PDF, PNG)
report/        report and audit (PDF) and the scripts that build them and check every number
notebooks/     Kaggle notebook for the LLM-based experiments (local open model, no API key)
tests/         unit and pipeline tests (pytest)
history/       results, figures and reports before each audit
docs/          protocol documents and plan of the LLM-based study (French)
```


## Web portal

An interactive portal shows the approach at work: questions over several organisations, execution plans,
release gates, privacy budgets, receipts and governance. It runs entirely in the browser.

* Online: https://agai-research.github.io/DaSoAgServ/ (GitHub Pages, from `docs/`)
* Locally: open `docs/index.html`
* Sources, build and tests: `docs/src/`, `docs/build.py`, `docs/tests/` (see `docs/README.md`)

## Quick start

```bash
pip install -r requirements.txt
python -m pytest -q tests                 # 40 tests
bash run_all.sh                           # experiments without a language model (several hours on one CPU)
```

Each experiment can be run part by part, e.g. `cd experiments && python x08_composition.py size chain`
then `python x08_composition.py plot`. `report/check_claims.py` recomputes every number quoted in
the report from `results/` and checks that each figure is newer than its data.

### Experiments with a language model (X3, X1, X13, X9)

They run with an open-weight model served locally through an OpenAI-compatible endpoint
(Ollama or vLLM), so no API key is needed:

```bash
ollama serve & ollama pull qwen2.5:7b-instruct
cd experiments
python x03_agentic.py pilot --llm local --model qwen2.5:7b-instruct
python x03_agentic.py full  --llm local --model qwen2.5:7b-instruct
python check_progress.py x03 full --model qwen2.5:7b-instruct
python x03_agentic.py plot  --llm local --model qwen2.5:7b-instruct
```

Runs are resumable (an interrupted run continues where it stopped; runs that failed for a
technical reason are retried). `--llm claude` uses the Anthropic API instead (`ANTHROPIC_API_KEY`).
`notebooks/DSAS_LLM_Kaggle.ipynb` runs everything on a free Kaggle GPU (T4 x2).
The reported runs used Qwen2.5-7B-Instruct at temperature 0 on Kaggle; after the runs,
`experiments/correct_x03_truth.py` and `experiments/x03_stats.py` produce the corrected
results and the statistics of X3 (see PROTOCOL.md, “Corrections after the runs”).

## Reproducibility

* exact environment: `requirements-lock.txt`; SHA-256 of all data files: `data/CHECKSUMS.txt`;
* seeds are fixed in every script; re-running a part gives identical CSV files except timings;
* `data/raw/` contains the raw downloads used to build `data/processed/` (`data/prepare.py`);
* `history/` keeps the results, figures and reports before each of the six audits
  (`history/results_v1` … `results_v6`, `history/figures_v1` … `figures_v6`, `history/report_versions/`).

## Rights and citation

Code and documentation: all rights reserved (see `LICENSE`); they are made available for
consultation and for the reproduction of the results of the article. Data keep the licence
of their source (see `DATA.md`): in particular the eICU-CRD Demo files and their derivatives
are under ODbL 1.0 and BIRD Mini-Dev under CC BY-NC 4.0. Please cite the article (see `CITATION.cff`).
