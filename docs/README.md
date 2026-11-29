# DaSoAgServ — portal

Web portal of **Data-Sovereign Agentic Services (DSAS)**. Ask questions that need the data of several
organisations and see how they are answered without moving raw data: the execution plan as an
interactive graph, the label of every artefact, the services bound, the privacy budget consumed and
where every model ran.

## Run

* **Locally:** open `index.html` in a browser. Everything is bundled; no internet connection is needed
  except to call a hosted model.
* **GitHub Pages:** copy this folder to `docs/` in the repository, then *Settings → Pages → Deploy from
  a branch → /docs*.

## What a query does

1. The **planner model** (local or hosted, see below) interprets the question if it is written freely,
   then writes the job of every subtask. Each job is checked against the organisation's data contract and
   must compute the goal; a rejected job is retried once with the error, otherwise the template job is used.
2. Every organisation runs its job where its data reside. Its **gate** releases a noisy aggregate
   (Laplace) or bands (thresholding), after checking its envelope, the requester's delegation and budget,
   the cap, and differencing against earlier releases.
3. Services are bound by an exhaustive **sovereignty-constrained composition**: admissible services only,
   quality estimated from released evidence, best plan under a deadline.
4. The requester combines the releases. The receipt lists what was released, by whom, at which privacy
   cost, which jobs the model wrote and where every model ran.

Running a query needs a language model; without one, the portal asks to select a model and offers the
built-in template planner instead, and says so on the result. Asking the same query again shows the
released answer again at no privacy cost, but only while the envelopes and the requester's delegation
still admit it; any envelope change clears these answers. Examples run in a sandbox that leaves budgets
and logs untouched, with the model or with template jobs.

## Pages

| Page | Content |
|---|---|
| Query | free question, query templates, query builder with the organisations grouped by sector, recent queries, execution plan (zoomable, enlargeable, keyboard-accessible), answer and its explanation, receipt, service binding and composition, job-selection condition, comparison with a classic agent |
| Examples | thirteen ready-to-run questions, each with a plan thumbnail (click to enlarge) and its pre-computed plan and result |
| Resources | architecture, organisations and data, requesters, services, inference endpoints, locations |
| Governance | per organisation: budget gauge, budgets per requester, request log with filters, enforcement mode, envelope, tightening with preview and apply |
| Settings | language model (local server or API key, connection test), placement of model calls, environment, envelopes with undo, export, import and clearing of local data |
| About | title, authors, abstract, architecture, how a question is answered, design principles, guarantees |

## Language model

Questions written in natural language are interpreted by a real model call.

* **Local model:** Ollama or any OpenAI-compatible server (LM Studio, vLLM, llama.cpp). Start Ollama
  so that the page may call it, then choose the model in Settings and click *Test connection*:

  ```
  OLLAMA_ORIGINS="*" ollama serve
  ollama pull qwen2.5:7b-instruct
  ```

  Models can also be downloaded from the page.
* **API key:** Anthropic (Claude), OpenAI, OpenRouter, Groq or another OpenAI-compatible API. The key is
  sent only to the chosen provider, directly from the browser, and is kept in memory unless
  *Remember the key on this device* is checked.

Every call has a configurable timeout (90 s by default) and can be cancelled; JSON output is requested
where the server supports it; token usage is shown when the server reports it. The key can be not kept,
kept for the browser tab, or kept on the device.

## Development

```
python3 build.py              # src/*.js -> assets/app.js
python3 build.py --icons      # also subsets the icon font (npm install first)
npm install
npm run test:unit             # 19 engine checks in Node (noise, answerability, budgets, differencing, composition, reuse)
npm test                      # 41 end-to-end checks in Chromium, with and without a model (mock Ollama)
```

The end-to-end tests cover every page and control, the real API call path, accessibility (axe-core,
WCAG 2 A/AA), keyboard access and a 390 px screen.

## Data

Answers are computed from aggregates of the study data (`assets/data.js`); the portal contains no
individual record. The implementation, data and experiments are in the DaSoAgServ repository.

## Third-party components (bundled in `assets/vendor/`)

| Component | Version | Licence |
|---|---|---|
| Cytoscape.js | 3.30.2 | MIT |
| Apache ECharts | 5.5.1 | Apache-2.0 |
| Tabler Icons (webfont, subset) | 3.19.0 | MIT |
| Tippy.js and Popper | 6.3.7, 2.11.8 | MIT |
| Space Grotesk (Fontsource) | 5.1.0 | SIL OFL 1.1 |
| Atkinson Hyperlegible (Fontsource) | 5.1.0 | SIL OFL 1.1 |
