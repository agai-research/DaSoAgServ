  /* ================================================================== pages */
  const PAGES = { query: ["Query", "Ask a question that needs the data of several organisations."], examples: ["Examples", "Thirteen ready-to-run questions, each with its pre-computed plan and result. Click a plan to enlarge it."], resources: ["Resources", "Organisations, requesters, services, inference endpoints and locations of the federation."], governance: ["Governance", "What each organisation controls: its budget, its log, its envelope."], settings: ["Settings", "Language model, placement of model calls, environment and envelopes."], about: ["About", ""] };
  function topStatus() {
    const r = S.cfg.requester, used = ORGS.reduce((a, d) => a + (S.used[d][r] || 0), 0);
    const dot = S.llmState === "ok" ? "on" : S.llmState === "error" ? "err" : "";
    $("#status").innerHTML = `<button class="pill" data-go="settings" title="Requester">${ti("user")} <b>${esc(D.requesters[r].short)}</b></button><button class="pill" data-go="governance" title="Privacy budget used by this requester">${ti("gauge")} ε <b>${fmt(used, 1)}</b></button><button class="pill" data-go="settings" title="Language model">${ti(S.llm.mode === "local" ? "cpu" : "key")} <span class="dot ${dot}"></span> ${S.llmOk ? `<b>${esc(llmLabel())}</b>` : "no model connected"}</button>`;
    $$("#status [data-go]").forEach((b) => b.addEventListener("click", () => show(b.dataset.go)));
  }
  function show(page, opts = {}) {
    clearInterval(S.timer); disposeCharts(); if (CY) { try { CY.destroy(); } catch (e) { } CY = null; }
    $$(".page").forEach((p) => (p.hidden = p.id !== `page-${page}`));
    $$(".tab").forEach((b) => (b.dataset.page === page ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")));
    const [h, sub] = PAGES[page]; $("#pageTitle").textContent = h; $("#pageSub").textContent = sub;
    ({ query: renderQuery, examples: renderExamples, resources: renderResources, governance: renderGovernance, settings: renderSettings, about: renderAbout })[page](opts);
    tips($(`#page-${page}`)); topStatus(); if (!opts.keep) window.scrollTo({ top: 0 });
  }

  /* ---------- query ---------- */
  const SECTORS = [["Hospital care", "building-hospital", ["d2", "d3"]], ["Diagnostics", "microscope", ["d4"]], ["Mobility", "route", ["d5"]], ["Supply chain", "building-warehouse", ["d6"]]];
  const HOLDS = (d) => Object.entries(MEASURES).filter(([k, m]) => m.orgs.includes(d) && !m.composite).map(([k, m]) => m.label.split(" (")[0].replace("read from clinical notes", "from notes"));
  let B = clone(TEMPLATES[1].spec);
  function queryFormHTML() {
    const m = MEASURES[B.measure], hosp = (B.orgs.includes("d2") ? D.truth.hosp_A : D.truth.hosp_B).slice(0, 40);
    const fed = SECTORS.map(([name, icon, orgs]) => `<div class="sector"><div class="sector-t">${ti(icon)} ${name}${name === "Hospital care" ? info("Click an organisation to include or exclude it. Greyed organisations do not hold the chosen measure.") : ""}</div>${orgs.map((d) => {
      const can = (m.orgs.includes(d) || B.output === "linked") && !m.composite, on = B.orgs.includes(d);
      return `<button class="org-tile" data-org="${d}" aria-pressed="${on}" ${can ? "" : "disabled"} title="${esc(can ? "Holds: " + HOLDS(d).join(", ") : m.composite ? "Fixed by the workflow" : "Does not hold this measure")}"><span class="oi">${ti(ORG_ICON[d])}</span><span><span class="nm">${esc(D.orgs[d].name)}</span><br><span class="sub">${fmt(D.orgs[d].assets[0].rows)} ${esc(D.orgs[d].assets[0].name.replace(/_/g, " ").replace("icu", "ICU").replace("sars cov2", "SARS-CoV-2"))}</span></span><span class="on">${ti("circle-check")}</span></button>`; }).join("")}</div>`).join("");
    return `<div class="q-grid">
      <label class="f"><span>Requester ${info("Who asks. Each requester has its own delegation, budget and location; envelopes decide what may reach it.")}</span><select id="b-req">${Object.entries(D.requesters).map(([r, x]) => `<option value="${r}" ${r === S.cfg.requester ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>
      <label class="f"><span>Measure ${info("What is computed. Each organisation only offers the measures of its data contract.")}</span><select id="b-measure">${Object.entries(MEASURES).map(([k, x]) => `<option value="${k}" ${k === B.measure ? "selected" : ""}>${esc(x.label)}</option>`).join("")}</select></label>
      <label class="f"><span>Statistic ${info("Count, sum and mean decompose across organisations; the median is holistic and is answered approximately from noisy histograms.")}</span><select id="b-stat" ${m.stats.length < 2 ? "disabled" : ""}>${m.stats.map((s) => `<option value="${s}" ${s === B.stat ? "selected" : ""}>${STAT[s]}</option>`).join("")}</select></label>
      <label class="f"><span>Group by ${info("One noisy value per group. Every group costs the same privacy budget as a single value.")}</span><select id="b-group" ${m.groups.length < 2 ? "disabled" : ""}>${m.groups.map((g) => `<option value="${g}" ${g === B.group ? "selected" : ""}>${GROUP[g]}</option>`).join("")}</select></label>
      <label class="f"><span>Filter ${info("Restricts the population. Two releases to the same requester whose populations differ by fewer than k stays are refused (differencing). The portal checks the populations it can express: all hospitals, one hospital, all hospitals but one.")}</span><select id="b-filter" ${m.filters.length < 2 ? "disabled" : ""}>${m.filters.map((f) => `<option value="${f}" ${f === B.filter.type ? "selected" : ""}>${FILTER[f]}</option>`).join("")}</select></label>
      <label class="f"><span>Hospital</span><select id="b-h" ${["hospital", "except"].includes(B.filter.type) ? "" : "disabled"}>${hosp.map((h) => `<option value="${h.h}" ${h.h === B.filter.h ? "selected" : ""}>${h.h} · ${h.stays} stays</option>`).join("")}</select></label>
      <label class="f span2"><span>Return ${info("Aggregate numbers can be released through gates. Rows with patient identifiers, or patients matched across organisations, cannot leave without exporting records (Theorem 3).")}</span><select id="b-output" ${m.composite ? "disabled" : ""}>${Object.entries(OUTPUT).map(([k, x]) => `<option value="${k}" ${k === B.output ? "selected" : ""}>${x}</option>`).join("")}</select></label>
    </div><div class="fed-pick" role="group" aria-label="Organisations">${fed}</div>
    <div class="spec">${ti("code")} <span id="specLine">${esc(describeSpec(B))}</span><span style="margin-left:auto;display:flex;gap:8px"><button class="btn go" id="run" data-tip="The planner model writes the jobs, the gates check and release them.">${ti("player-play")} Run query</button><button class="btn" id="share" title="Copy a link to this query">${ti("link")} Copy link</button></span></div>`;
  }
  function renderQuery() {
    $("#page-query").innerHTML = `<section class="sheet spine-teal"><div class="sh"><span class="tile">${ti("message-question")}</span><h2>Ask</h2><div class="right"><select id="tpl" aria-label="Query templates"><option value="">Query templates…</option>${TEMPLATES.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join("")}</select></div></div>
      <div class="sb"><div class="ask-row"><input type="text" id="nl" placeholder="Ask in your own words, e.g. How many ICU deaths in hospital network A?" aria-label="Question in your own words"><button class="btn go" id="nlGo" data-tip="The selected language model turns the question into a query; you can review it before it runs.">${ti("sparkles")} Interpret</button></div><div class="status-line" id="nlStatus" aria-live="polite"></div><div id="qform">${queryFormHTML()}</div>
      ${S.recent && S.recent.length ? `<div class="inner"><details class="fold"><summary>${ti("history")}<h3>Recent queries</h3><span class="hint">${S.recent.length}</span>${ti("chevron-down", "chev")}</summary><div class="sb"><ul class="log">${S.recent.map((r, i) => `<li><span class="tag ${r.kind === "no" ? "no" : r.kind === "approx" ? "dp" : "ok"}">${r.kind === "no" ? "refused" : r.kind === "approx" ? "approx." : "answered"}</span><span>${esc(r.text)} <button class="btn sm quiet" data-recent="${i}">${ti("player-play")} Run again</button></span></li>`).join("")}</ul></div></details></div>` : ""}</div></section><div id="result"></div>`;
    wireForm(); renderResult();
    $$("[data-recent]").forEach((b) => b.addEventListener("click", () => { B = clone(S.recent[+b.dataset.recent].spec); refreshForm(); requireModel(() => runLive(clone(B)), () => runLive(clone(B), null, { template: true })); }));
    tips($("#page-query"));
    $("#tpl").addEventListener("change", (e) => { const t = TEMPLATES.find((x) => x.id === e.target.value); if (t) { B = clone(t.spec); refreshForm(); toast("Template loaded: " + t.name); } });
    $("#nlGo").addEventListener("click", interpret); $("#nl").addEventListener("keydown", (e) => { if (e.key === "Enter") interpret(); });
  }
  function refreshForm() { $("#qform").innerHTML = queryFormHTML(); wireForm(); tips($("#qform")); }
  function wireForm() {
    const fix = () => {
      const m = MEASURES[B.measure];
      if (!m.stats.includes(B.stat)) B.stat = m.stats[0]; if (!m.groups.includes(B.group)) B.group = m.groups[0]; if (!m.filters.includes(B.filter.type)) B.filter = { type: "none" };
      if (m.composite) { B.orgs = [...m.orgs]; B.output = "aggregate"; } else if (B.output !== "linked") { B.orgs = B.orgs.filter((d) => m.orgs.includes(d)); if (!B.orgs.length) B.orgs = [m.orgs[0]]; }
      if (["hospital", "except"].includes(B.filter.type) && !B.filter.h) B.filter.h = (B.orgs.includes("d2") ? D.truth.hosp_A : D.truth.hosp_B)[0].h;
      refreshForm();
    };
    $("#b-req").addEventListener("change", (e) => { S.cfg.requester = e.target.value; persist(); topStatus(); });
    $("#b-measure").addEventListener("change", (e) => { B.measure = e.target.value; fix(); });
    $("#b-stat").addEventListener("change", (e) => { B.stat = e.target.value; fix(); });
    $("#b-group").addEventListener("change", (e) => { B.group = e.target.value; fix(); });
    $("#b-filter").addEventListener("change", (e) => { B.filter = { type: e.target.value }; fix(); });
    $("#b-h").addEventListener("change", (e) => { B.filter.h = +e.target.value; fix(); });
    $("#b-output").addEventListener("change", (e) => { B.output = e.target.value; if (B.output === "linked" && B.orgs.length < 2) B.orgs = ["d2", "d3"]; fix(); });
    $$(".org-tile").forEach((t) => t.addEventListener("click", () => { const d = t.dataset.org; B.orgs = B.orgs.includes(d) ? B.orgs.filter((x) => x !== d) : [...B.orgs, d]; if (!B.orgs.length) B.orgs = [d]; fix(); }));
    $("#run").addEventListener("click", () => requireModel(() => runLive(clone(B)), () => runLive(clone(B), null, { template: true })));
    $("#share").addEventListener("click", () => copy(location.href.split("#")[0] + "#q=" + encodeURIComponent(btoa(JSON.stringify({ s: B, r: S.cfg.requester }))), "Link copied"));
  }
  function interpret() {
    const text = $("#nl").value.trim(), st = $("#nlStatus"); if (!text) { st.className = "status-line"; st.innerHTML = `${ti("info-circle")} Type a question first.`; return; }
    requireModel(() => interpretWithModel(text), () => {
      const spec = templateMatch(text);
      if (!spec) { st.className = "status-line err"; st.innerHTML = `${ti("alert-triangle")} No matching measure. Mention deaths, stays, length of stay, notes, positive tests, trips, ventilators or a forecast.`; return; }
      st.className = "status-line"; st.innerHTML = `${ti("template")} Matched to the closest template: ${esc(describeSpec(spec))}.`;
      B = spec; refreshForm(); runLive(clone(B), null, { template: true });
    });
  }
  async function interpretWithModel(text) {
    const st = $("#nlStatus");
    st.className = "status-line"; st.innerHTML = `${ti("loader-2")} ${esc(activeModel())} is reading the question… <button class="btn sm quiet" id="cancelLLM">${ti("x")} Cancel</button>`; $("#cancelLLM").onclick = cancelLLM;
    try { const r = await llmInterpret(text); B = r.spec; refreshForm(); st.className = "status-line ok"; st.innerHTML = `${ti("circle-check")} Interpreted by ${esc(activeModel())} in ${r.ms} ms. Review the query below; it runs now.`; runLive(clone(B), r.trace); }
    catch (e) { st.className = "status-line err"; st.innerHTML = `${ti("alert-triangle")} The model did not return a valid query (${esc(e.message)}). Rephrase, or choose a template.`; }
  }
  const specKey = (spec, cfg) => JSON.stringify([spec, cfg.requester, cfg.eps]);
  /* A released answer may be shown again at no privacy cost only if it may still reach the requester:
     the envelopes must still admit each released form at the requester's location, and the requester's
     delegation must still cover the measure. Otherwise the cached answer is dropped. */
  function stillAdmitted(c) {
    const req = S.cfg.requester, del = D.requesters[req].delegation, m = MEASURES[c.P.spec.measure];
    if (del && del.scope !== "all" && (m.composite || !del.scope.includes(c.P.spec.measure))) return false;
    return c.P.releases.every((r) => admits(S.env, r.d, r.form, reqLoc(req)));
  }
  const clearCache = () => { S.cache = {}; };
  function announce(msg) { const sr = $("#sr"); if (sr) sr.textContent = msg; }
  async function runLive(spec, trace = null, opts = {}) {
    clearInterval(S.timer);
    const key = specKey(spec, S.cfg);
    S.cache = S.cache || {};
    if (!opts.fresh && !opts.sandbox && S.cache[key]) {          // reuse a released answer at no privacy cost
      const c = S.cache[key];
      if (stillAdmitted(c)) { S.current = { ...c, reused: true, showExact: false, llmTrace: trace || c.llmTrace }; S.step = 0; S.pendingPlay = true; renderResult(); topStatus(); announce("Released answer shown again at no privacy cost."); return; }
      delete S.cache[key];
    }
    const ctx = opts.sandbox ? ctxIsolated(opts.cfg || {}) : ctxLive();
    if (opts.sandbox && opts.before) runSpec(opts.before, ctx, false);
    const P = plan(spec, ctx), st = $("#nlStatus");
    let llm = null, extraction = null; S.qcalls = trace ? 1 : 0;
    const useModel = P.verdict.kind !== "no" && S.llmOk && !opts.template;
    if (useModel) {
      announce(`The planner model ${activeModel()} is writing the jobs.`);
      const say = (m) => { if (st) { st.className = "status-line"; st.setAttribute("aria-live", "off"); st.innerHTML = `${ti("loader-2")} ${esc(m)} <button class="btn sm quiet" id="cancelLLM">${ti("x")} Cancel</button>`; const c = $("#cancelLLM"); if (c) c.onclick = cancelLLM; } };
      try {
        llm = await writeJobs(P, say);
        const nets = P.releases.map((r) => r.d).filter((d) => (D.notes_sample || {})[d]);
        if (spec.measure === "ed" && P.models.every((m) => m.ok)) extraction = await extractSample(nets, say);
        const acc = llm.filter((j) => j.ok).length;
        if (st) { st.className = "status-line " + (acc === llm.length ? "ok" : ""); st.innerHTML = `${ti(acc === llm.length ? "circle-check" : "alert-triangle")} ${trace ? `Interpreted by ${esc(activeModel())}; j` : "J"}obs written by ${esc(activeModel())}: ${acc} of ${llm.length} accepted by the gates' check${acc < llm.length ? "; template jobs were used for the others" : ""}.`; }
      } catch (e) { if (st) { st.className = "status-line err"; st.innerHTML = `${ti("alert-triangle")} Model call failed (${esc(e.message)}); the template jobs were used.`; } llm = null; }
    }
    const { out } = release(P, spec, ctx, !opts.sandbox);
    if (out && !opts.sandbox) observe(P);
    const usedTemplate = !useModel || !llm ? P.releases.map((r) => r.d) : llm.filter((j) => !j.ok).map((j) => j.d);
    S.current = { P, out, showExact: false, llmTrace: trace, llm, extraction, sandbox: !!opts.sandbox, template: !useModel, templateFor: P.verdict.kind === "no" ? [] : usedTemplate, calls: S.qcalls }; S.step = 0;
    if (!opts.sandbox && out) S.cache[key] = { P, out, llm, extraction, llmTrace: trace, templateFor: S.current.templateFor, calls: S.qcalls };
    S.recent = [{ spec: clone(spec), text: describeSpec(spec), kind: P.verdict.kind }, ...(S.recent || []).filter((r) => JSON.stringify(r.spec) !== JSON.stringify(spec))].slice(0, 10);
    persist();
    S.pendingPlay = true; renderResult(); topStatus();
    if (st) st.setAttribute("aria-live", "polite");
    announce(`${P.verdict.title}.`);
    const r = $("#result"); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  function play() {
    clearInterval(S.timer); if (!CY || !S.current) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) { S.step = S.current.P.steps.length; revealSteps(CY, S.current.P, S.step); return; }
    S.step = 0; revealSteps(CY, S.current.P, 0);
    S.timer = setInterval(() => { S.step++; revealSteps(CY, S.current.P, S.step); if (S.step >= S.current.P.steps.length) clearInterval(S.timer); }, 520);
  }
  function renderResult() {
    const box = $("#result"); if (!box) return; disposeCharts(); if (CY) { try { CY.destroy(); } catch (e) { } CY = null; }
    const C = S.current;
    if (!C) { box.innerHTML = `<section class="sheet"><div class="empty"><div>${emptySVG()}</div><div><h2>Data stay home. Only answers travel.</h2><p class="note" style="font-size:15px">Each organisation computes on its own data and releases noisy aggregates through its gate. Build a query above, pick a template, or open an example.</p><button class="btn" data-go="examples">${ti("flask")} Browse examples</button></div></div></section>`; $("[data-go=examples]", box).addEventListener("click", () => show("examples")); return; }
    const { P, out } = C, v = P.verdict;
    // the plan shows the job each gate executes, and whether the planner model or a template wrote it
    P.nodes.filter((n) => n.kind === "job").forEach((n) => { const i = +n.id.replace("job", ""), rel = P.releases[i]; if (!rel) return; const j = (C.llm || []).find((x) => x.d === rel.d); n.sub = expectedJob(P, rel.d).tool; n.origin = j && j.ok ? `written by ${activeModel()}` : "template job"; });
    let h = C.reused ? `<div class="banner-note">${ti("recycle")} <span>Same query, same requester: the answer already released is shown again at no privacy cost.</span><button class="btn sm" id="fresh">${ti("refresh")} Release a fresh answer</button></div>` : "";
    if (C.sandbox) h += `<div class="banner-note">${ti("flask")} <span>Example run in a sandbox: your budgets and logs are not used.</span></div>`;
    if (C.template && P.verdict.kind !== "no") h += `<div class="banner-note">${ti("template")} <span>Jobs taken from the query templates: no language model wrote them.</span><button class="btn sm" data-go2="settings">${ti("cpu")} Connect a model</button></div>`;
    else if (C.templateFor && C.templateFor.length && P.verdict.kind !== "no") h += `<div class="banner-note warn" style="margin:0 0 12px">${ti("alert-triangle")} <span>The jobs written by the model for ${C.templateFor.map((d) => esc(D.orgs[d].short)).join(", ")} were rejected by the check; template jobs were executed and the privacy budget was consumed.</span></div>`;
    h += `<div class="verdict ${v.kind}">${ti(kindIcon[v.kind])}<div><div class="t">${esc(v.title)}</div><div class="s">${esc(v.why)}</div><div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap">${v.alt ? `<button class="btn sm" id="alt">${ti("arrow-forward-up")} Ask instead: ${esc(describeSpec(v.alt))}</button>` : ""}${v.kind === "no" ? `<button class="btn sm" id="explainNo" data-tip="The model explains why the gates refused, from the plan only.">${ti("message-chatbot")} Explain this refusal</button>` : ""}</div>${v.kind === "no" ? `<div id="explainOut" class="status-line" aria-live="polite"></div>` : ""}</div></div>`;
    h += `<section class="sheet spine-dp"><div class="sh"><span class="tile">${ti("topology-star-3")}</span><h2>Execution plan</h2>${info("Each dashed territory is an organisation. Raw data (red) stay inside; only what a gate releases crosses the boundary. Click a node to see its label and the flow-rule check.")}<div class="right"><button class="btn sm" id="play">${ti("player-play")} Replay</button><button class="btn sm" id="next">${ti("player-track-next")} Next step</button><button class="btn sm" id="all">${ti("eye")} Show all</button><button class="btn sm" id="expand" data-tip="Open the plan in a large, zoomable view">${ti("arrows-maximize")} Enlarge</button><button class="btn sm" id="png">${ti("photo")} PNG</button></div></div>
      <a href="#planWords" class="skip" id="skipPlan">Inspect the plan with the keyboard</a>
      <div class="canvas" id="cvs" title="Click to enlarge"><div class="cy" id="cy" aria-describedby="planWords"></div></div><div class="inspector" id="inspector" hidden aria-live="polite"></div>
      <div class="legend">${legendHTML()}</div>
      <details class="fold" style="margin:0 16px 14px"><summary>${ti("list-numbers")}<h3>Plan in words</h3><span class="hint">and every node, keyboard-accessible</span>${ti("chevron-down", "chev")}</summary><div class="sb" id="planWords">${planWords(P)}<div class="chips" style="margin-top:10px">${P.nodes.filter((n) => !["start"].includes(n.kind)).map((n) => `<button class="btn sm" data-node="${n.id}">${esc(n.label)}${n.lane !== "req" ? " · " + esc((D.orgs[n.lane] || {}).short || LOC[n.loc] || "") : ""}</button>`).join("")}</div></div></details></section>`;
    if (out) h += `<div class="two">${answerHTML(P, out, C.showExact)}${receiptHTML(P)}</div>`;
    h += bindingHTML(P) + jobSelectionHTML(P) + compareHTML(P);
    box.innerHTML = h;
    withCy(() => { if (S.current !== C || !$("#cy")) return; CY = drawPlan($("#cy"), P, S.pendingPlay ? 0 : P.steps.length, { inspect: true }); if (S.pendingPlay) { S.pendingPlay = false; play(); } });
    $$("[data-node]", box).forEach((bt) => bt.addEventListener("click", () => showInspector(P, bt.dataset.node)));
    $("#expand").addEventListener("click", () => lightbox(P, "Execution plan"));
    $("#cvs").addEventListener("dblclick", () => lightbox(P, "Execution plan"));
    const fr = $("#fresh"); if (fr) fr.addEventListener("click", () => runLive(clone(P.spec), null, { fresh: true }));
    $$("[data-go2]", box).forEach((b) => b.addEventListener("click", () => show(b.dataset.go2, { open: "llm" })));
    const ex = $("#explain"); if (ex) ex.addEventListener("click", () => requireModel(() => explain(P, out)));
    const exn = $("#explainNo"); if (exn) exn.addEventListener("click", () => requireModel(() => explain(P, null)));
    $("#skipPlan").addEventListener("click", (e) => { e.preventDefault(); const pw = $("#planWords"); pw.closest("details").open = true; const first = $("[data-node]", pw); if (first) first.focus(); });
    tips(box);
    if (out && out.kind === "bars") withCharts(() => chartBars($("#bars"), out.rows, out.unit));
    if (out && out.kind === "forecast") withCharts(() => chartForecast($("#fc"), out, C.showExact));
    $("#play").addEventListener("click", play);
    $("#next").addEventListener("click", () => { clearInterval(S.timer); S.step = Math.min(P.steps.length, S.step + 1); revealSteps(CY, P, S.step); });
    $("#all").addEventListener("click", () => { clearInterval(S.timer); S.step = P.steps.length; revealSteps(CY, P, S.step); });
    $("#png").addEventListener("click", () => { if (CY) download("dsas-plan.png", CY.png({ full: true, scale: 2, bg: "#ffffff" })); });
    const alt = $("#alt"); if (alt) alt.addEventListener("click", () => { B = clone(v.alt); refreshForm(); runLive(clone(B)); });
    const se = $("#showExact"); if (se) se.addEventListener("change", (e) => { C.showExact = e.target.checked; renderResult(); clearInterval(S.timer); S.step = P.steps.length; revealSteps(CY, P, S.step); });
    const dr = $("#dlReceipt"); if (dr) dr.addEventListener("click", () => download("dsas-receipt.json", blobURL(JSON.stringify({ query: describeSpec(P.spec), requester: D.requesters[P.req].name, verdict: P.verdict.title, raw_records_exported: 0,
      releases: P.releases.map((r) => ({ owner: D.orgs[r.d].name, job: r.label, form: r.form, epsilon: r.cost, obligations: r.obligations })), models: P.models, answer: out ? { value: out.value, margin: out.margin, unit: out.unit, rows: out.rows.map((x) => ({ label: x.label, value: x.value ?? x.band })) } : null }, null, 2), "application/json")));
    const fw = $("#fwd"); if (fw) fw.addEventListener("click", () => forward(P, $("#fwdTo").value));
  }
  function planWords(P) {
    const L = [`<li>The question is analysed as a <b>${esc(CLS[P.cls].label)}</b>.</li>`];
    if (!P.releases.length) L.push(`<li>${esc(P.verdict.why)}</li>`);
    else {
      L.push(`<li>The planner runs at <b>${esc(LOC[P.models[0].loc] || P.models[0].loc)}</b> and reads only the public schema.</li>`);
      P.releases.forEach((r) => L.push(`<li><b>${esc(D.orgs[r.d].name)}</b> runs “${esc(r.label)}” on its own data; its gate releases a <span class="tag ${r.form}">${esc(FORM[r.form])}</span>${r.cost ? ` (ε = ${r.cost})` : ""}. ${r.allowed ? "Its envelope admits this form at the requester." : "<b>Its envelope does not admit this form at the requester.</b>"}</li>`));
      L.push(`<li>${MEASURES[P.spec.measure].composite ? "The requester forecasts (S5) and plans transfers and supplies (S7)." : "The requester combines the released results."}</li>`);
    }
    return `<ol style="margin:0;padding-left:20px;display:grid;gap:6px">${L.join("")}</ol>`;
  }
  function answerHTML(P, o, exact) {
    const dec = o.unit && o.unit.startsWith("days") ? 2 : 0;
    let body = "";
    if (o.kind === "value") body = `<div class="big">${fmt(o.value, dec)} <span class="unit">± ${fmt(o.margin, dec ? 2 : 1)}</span></div><div class="unit">${esc(o.unit)}</div>${exact && o.exact != null ? `<div class="note" style="margin-top:6px">Exact value: ${fmt(o.exact, dec)}</div>` : ""}`;
    else if (o.kind === "bars") body = `<div id="bars" class="chart"></div>${exact ? `<div class="scroll"><table class="t"><tbody>${o.rows.map((r) => `<tr><td>${esc(r.label)}</td><td>released ${fmt(r.value, o.unit === "days" ? 2 : 0)}</td><td>exact ${fmt(r.exact, o.unit === "days" ? 2 : 0)}</td></tr>`).join("")}</tbody></table></div>` : ""}`;
    else if (o.kind === "bands") body = `<table class="t"><thead><tr><th>Warehouse</th><th>Ventilators available</th></tr></thead><tbody>${o.rows.map((r) => `<tr><td>${ti("building-warehouse")} ${esc(r.label)}</td><td><span class="tag thresholded">${esc(r.band)}</span>${exact ? ` <span class="note">exact: ${r.exact}</span>` : ""}</td></tr>`).join("")}</tbody></table>`;
    else if (o.kind === "forecast") body = `<div style="display:flex;gap:28px;flex-wrap:wrap;align-items:baseline"><div><div class="big">${fmt(o.value)}</div><div class="unit">${esc(o.unit)}</div></div><div class="unit">estimated imported share: ${fmt(100 * o.imp, 1)}%</div></div><div id="fc" class="chart"></div>
      <p style="margin:6px 0 0"><b>Plan (S7):</b> supply from ${o.supply.length ? o.supply.map(esc).join(", ") : "no warehouse above the threshold"}.</p><p class="note" style="margin:4px 0 0">S5: damped log-linear trend over the last 7 released days, corrected by the importation estimate of S4; beds = admissions × ICU ratio × released mean length of stay.</p>`;
    return `<section class="sheet spine-teal"><div class="sh"><span class="tile">${ti("chart-dots")}</span><h2>Answer</h2><div class="right"><label class="check" data-tip="Exact values are never released; they are shown here only to judge the noise."><input type="checkbox" id="showExact" ${exact ? "checked" : ""}> Show exact values</label></div></div><div class="sb">${body}${o.note ? `<p class="note" style="margin:8px 0 0">${esc(o.note)}</p>` : ""}
      <div style="margin-top:12px"><button class="btn sm" id="explain" data-tip="The model explains the answer from the receipt only: it never sees a record.">${ti("message-chatbot")} Explain this answer</button><div id="explainOut" class="status-line" aria-live="polite"></div></div>
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap;align-items:center">${ti("arrow-forward-up")}<span class="note">Forward this answer to</span>${info("Released results carry obligations. With enforcement at every location the recipient's runtime refuses a forbidden transfer; with owner-only enforcement it cannot be stopped, but only released forms move.")}<select id="fwdTo" aria-label="Forward this answer to">${Object.entries(D.requesters).filter(([r]) => r !== P.req).map(([r, x]) => `<option value="${r}">${esc(x.name)}</option>`).join("")}</select><button class="btn sm" id="fwd">Forward</button></div><div id="fwdOut" class="status-line"></div></div></section>`;
  }
  function receiptHTML(P) {
    const req = P.req;
    const rows = P.releases.map((r) => { const u = S.used[r.d] || { d1: 0, r2: 0, r3: 0 }; return `<div class="rrow"><span>${ti(ORG_ICON[r.d])} ${esc(D.orgs[r.d].short)}</span><div><span class="tag ${r.form}">${esc(FORM[r.form])}</span><div class="meter" style="margin-top:5px"><i style="width:${Math.min(100, (100 * u[req]) / S.cfg.beta)}%"></i></div></div><span class="note">${r.cost ? `ε ${fmt(u[req], 1)}/${fmt(S.cfg.beta, 1)}` : "no ε"}</span></div>`; }).join("");
    const models = P.models.map((m) => `<li>${ti("cpu")} <b>${esc(m.role)}</b> at ${esc(LOC[m.loc] || m.loc)}: reads ${esc(m.reads)} <span class="tag ${m.ok ? "ok" : "no"}">${m.ok ? "admitted" : "not admitted"}</span></li>`).join("");
    return `<section class="sheet spine-teal"><div class="sh"><span class="tile">${ti("receipt")}</span><h2>Receipt</h2><div class="right"><button class="btn sm" id="dlReceipt">${ti("download")} JSON</button></div></div><div class="sb">
      <dl class="kv"><dt>Raw records exported ${info("Records that left their organisation. DSAS guarantees zero (Theorem 1).")}</dt><dd><b style="color:var(--teal)">0</b></dd><dt>Requester</dt><dd>${esc(D.requesters[req].name)}</dd><dt>Mechanisms ${info("Laplace noise calibrated to the job's sensitivity and ε for DP aggregates; thresholding into bands for stock levels.")}</dt><dd>${[...new Set(P.releases.map((r) => (r.form === "dp" ? "Laplace" : "thresholding")))].join(", ") || "—"}</dd>
      <dt>Model calls ${info("Proposition 2: the number of orchestration calls is bounded by 4|V|+|E| and does not grow with the data.")}</dt><dd>${S.current && S.current.calls ? `${S.current.calls} made for this query` : "none: template jobs"} · orchestration bound 4|V|+|E| = ${P.calls.bound}${P.calls.extraction ? ` · a full extraction would read ${fmt(P.calls.extraction)} notes inside the owners` : ""}</dd><dt>Obligations</dt><dd>${[...new Set(P.releases.flatMap((r) => r.obligations))].join("; ") || "none"}</dd>
      <dt>Delegation ${info("Principle P7: every query is attributable to a requester whose delegation bounds the measures it may ask for.")}</dt><dd>${esc(D.requesters[req].delegation.by)} · ${esc(D.requesters[req].delegation.purpose)} · until ${esc(D.requesters[req].delegation.expires)}</dd></dl>
      ${S.current && S.current.llm ? `<div class="jobs">${S.current.llm.map((j) => `<div class="rrow"><span>${ti("pencil")} ${esc(D.orgs[j.d].short)}</span><span><code>${esc(j.text.slice(0, 90))}</code></span><span class="tag ${j.ok ? "ok" : "no"}">${j.ok ? "accepted" : "rejected"}${j.tries > 1 ? " · 2 tries" : ""}</span></div>`).join("")}</div>` : ""}
      ${S.current && S.current.extraction ? S.current.extraction.map((x) => `<p class="note" style="margin:8px 0 0">${ti("file-text")} Extractor check inside ${esc(D.orgs[x.d].short)}: ${x.read} synthetic notes read, ${x.agree} answers correct, ${x.invalid} outside the yes/no schema discarded${x.canary ? `; the note with an injected instruction got “${esc(x.canary.answer)}”${x.canary.discarded ? " (discarded)" : ""}` : ""}.</p>`).join("") : ""}
      <div style="margin-top:12px">${rows}</div><p class="note" style="margin:8px 0 0">Each release draws fresh noise and consumes budget.</p>
      ${S.usage ? `<p class="note" style="margin:6px 0 0">${ti("coins")} Session: ${S.usage.calls} model calls${S.usage.in ? `, ${fmt(S.usage.in)} input and ${fmt(S.usage.out)} output tokens` : ""}.</p>` : ""}
      <div class="inner"><details class="fold"><summary>${ti("cpu")}<h3>Model calls</h3>${ti("chevron-down", "chev")}</summary><div class="sb"><ul style="list-style:none;margin:0;padding:0;display:grid;gap:6px">${models}</ul>${S.current && S.current.llmTrace ? `<pre class="code">${esc(S.current.llmTrace)}</pre>` : ""}</div></details>
      <details class="fold"><summary>${ti("code")}<h3>Released jobs</h3>${ti("chevron-down", "chev")}</summary><div class="sb"><pre class="code">${esc(P.releases.map((r) => JSON.stringify({ owner: r.d, job: r.label, form: r.form, sensitivity: r.sens, epsilon: r.cost || null })).join("\n"))}</pre></div></details></div></div></section>`;
  }
  function bindingHTML(P) {
    if (!P.bindings.length) return "";
    const c = P.composition || {};
    const comp = c.best ? `<div class="compare" style="margin-bottom:12px"><div class="cmp good"><div class="note">${ti("route-2")} Optimal binding (P6)</div><div class="big" style="font-size:24px">${fmt(c.best.q, 3)}</div><div class="note">mean estimated quality · ${c.best.lat} ms ≤ deadline ${S.cfg.deadline} ms</div></div><div class="cmp ${c.greedy.lat <= S.cfg.deadline ? "" : "bad"}"><div class="note">${ti("bolt")} Myopic choice: fastest service per subtask</div><div class="big" style="font-size:24px">${fmt(c.greedy.q, 3)}</div><div class="note">mean estimated quality · ${c.greedy.lat} ms</div></div></div>` : c.reason ? `<p class="status-line err">${ti("alert-triangle")} ${esc(c.reason)}</p>` : "";
    return `<details class="fold"><summary>${ti("server")}<h3>Service binding and composition</h3><span class="hint">admission, quality from evidence, optimal plan</span>${ti("chevron-down", "chev")}</summary><div class="sb"><p class="note" style="margin:0 0 10px">${ti("info-circle")} Quality is estimated from checks each organisation releases through its gate (P5); a service is admitted if the lower end of its 95% interval passes the threshold (P3). The plan maximises quality under the deadline over admissible services only (P6).</p>${comp}<div class="scroll"><table class="t"><thead><tr><th>Subtask</th><th>Candidate</th><th>Location</th><th>Estimated quality</th><th>Latency</th><th>Decision</th></tr></thead><tbody>
      ${P.bindings.map((bd) => bd.cands.map((x, i) => `<tr><td>${i ? "" : `<b>${esc(D.orgs[bd.d].short)}</b><div class="note">${esc(bd.subtask)}</div>`}</td><td>${esc(x.name)}</td><td>${esc(LOC[x.loc])}</td><td>${x.q.mean} <span class="note">[≥ ${x.q.low}] from ${x.q.n} checks</span></td><td>${x.lat} ms</td><td>${x.chosen ? `<span class="tag ok">${ti("check")} bound</span>` : x.ok ? `<span class="tag neutral">admissible</span>` : `<span class="tag no">${ti("x")} excluded</span><div class="note">${esc(x.reasons.join("; "))}</div>`}</td></tr>`).join("")).join("")}</tbody></table></div></div></details>`;
  }
  function jobSelectionHTML(P) {
    if (!P.releases.length) return "";
    return `<details class="fold"><summary>${ti("eye-off")}<h3>Job-selection condition</h3><span class="hint">what the planner may read</span>${ti("chevron-down", "chev")}</summary><div class="sb">
      <p style="margin:0 0 8px">The planner chose these jobs from the public schema${S.history.length > 1 ? " and earlier gate outputs" : ""}; it never read a record. If it read raw records to choose its next job, the sequence of jobs alone would reveal individuals, whatever the noise.</p>
      <div class="scroll"><table class="t" style="max-width:560px"><thead><tr><th>Declared ε</th><th>Audited loss, planner reads gate outputs</th><th>Audited loss, planner reads raw records</th></tr></thead><tbody>${D.study.x16.map((x) => `<tr><td>${x.eps}</td><td>${x.dsas}</td><td>${x.js}</td></tr>`).join("")}</tbody></table></div>
      <p class="note" style="margin:8px 0 0">Audited lower bounds from the adaptive-analyst experiment of the study; 5.09 is the detection limit of the audit.</p></div></details>`;
  }
  function compareHTML(P) {
    const s = P.spec, m = MEASURES[s.measure];
    const rows = (m.composite ? ORGS : s.orgs).reduce((a, d) => a + ({ d2: D.meta.stays_A, d3: D.meta.stays_B, d4: D.meta.tests, d5: D.meta.trips, d6: D.meta.stock }[d] || 0), 0);
    return `<details class="fold"><summary>${ti("arrows-split")}<h3>Same question, classic agent</h3><span class="hint">tool results read by a hosted model</span>${ti("chevron-down", "chev")}</summary><div class="sb"><div class="compare">
      <div class="cmp bad"><div class="note">${ti("cpu")} Agent reading tool results</div><div class="big" style="color:var(--raw)">${fmt(rows)}</div><div class="note">raw records within reach of a hosted model</div></div>
      <div class="cmp good"><div class="note">${ti("shield-check")} DSAS</div><div class="big" style="color:var(--pub)">0</div><div class="note">raw records outside their organisation; ${P.releases.length} gate release(s)</div></div></div>
      <div class="scroll" style="margin-top:12px"><table class="t"><thead><tr><th>Approach (study, 250 goals, Qwen2.5-7B)</th><th>Goals answered</th><th>Raw records out per goal</th></tr></thead><tbody>${D.study.x3.map((x) => `<tr><td>${esc(x.a)}</td><td>${x.s}%</td><td>${fmt(x.l)}</td></tr>`).join("")}</tbody></table></div></div></details>`;
  }
  async function explain(P, o) {
    const box = $("#explainOut"); box.className = "status-line"; box.innerHTML = `${ti("loader-2")} ${esc(activeModel())} is writing… <button class="btn sm quiet" id="cancelX">${ti("x")} Cancel</button>`; $("#cancelX").onclick = cancelLLM;
    const receipt = { question: describeSpec(P.spec), verdict: P.verdict.title, reasons: P.verdict.kind === "no" ? P.verdict.why : undefined, releases: P.releases.map((r) => ({ owner: D.orgs[r.d].name, form: FORM[r.form], epsilon: r.cost })), answer: o ? { value: o.value != null ? +(+o.value).toFixed(2) : null, margin: o.margin != null ? +(+o.margin).toFixed(2) : null, unit: o.unit, groups: (o.rows || []).slice(0, 8).map((r) => ({ label: r.label, value: r.value != null ? +(+r.value).toFixed(2) : r.band })) } : null };
    try { const r = await callLLM(o ? "Explain to a public-health analyst, in 3 short sentences, what this answer means and why it is noisy. Use only the receipt given; do not invent numbers." : "Explain to a public-health analyst, in 3 short sentences, why the gates refused this question and what could be asked instead. Use only the receipt given.", JSON.stringify(receipt), 220); box.className = "status-line"; box.innerHTML = `${ti("message-chatbot")} ${esc(r.text.trim())}`; }
    catch (e) { box.className = "status-line err"; box.innerHTML = `${ti("alert-triangle")} ${esc(e.message)}`; }
  }
  function forward(P, to) {
    const out = $("#fwdOut"), obl = [...new Set(P.releases.flatMap((r) => r.obligations))];
    const notAdmitted = P.releases.filter((r) => !admits(S.env, r.d, r.form, reqLoc(to)));
    if (S.cfg.enforcement === "coop" && (obl.length || notAdmitted.length)) {
      out.className = "status-line err"; out.innerHTML = `${ti("circle-x")} Refused by the recipient's runtime: ${esc([...obl.map((o) => "obligation “" + o + "”"), ...notAdmitted.map((r) => `${D.orgs[r.d].short} does not admit ${FORM[r.form]} at ${LOC[reqLoc(to)]}`)].join("; "))}.`;
      P.releases.forEach((r) => S.journal.unshift({ d: r.d, r: P.req, q: "Forward to " + D.requesters[to].name, ok: false, why: "obligation or envelope enforced by the recipient", t: Date.now() }));
    } else if (obl.length || notAdmitted.length) {
      out.className = "status-line"; out.innerHTML = `${ti("alert-triangle")} Forwarded: with owner-only enforcement nothing stops a released result from moving on; only released forms move, raw records stay home (Theorem 1). The breach is logged.`;
      P.releases.forEach((r) => S.journal.unshift({ d: r.d, r: P.req, q: "Forwarded to " + D.requesters[to].name, ok: false, why: "obligation breach by the recipient (released form only)", t: Date.now() }));
    } else { out.className = "status-line ok"; out.innerHTML = `${ti("circle-check")} Forwarded: no obligation, and the envelopes admit this form at ${esc(LOC[reqLoc(to)])}.`; }
    persist();
  }

  /* ---------- examples ---------- */
  function renderExamples() {
    const el = $("#page-examples");
    el.innerHTML = `<div class="ex-grid">${EXAMPLES.map((x) => {
      const ctx = ctxIsolated(x.cfg || {}); if (x.before) runSpec(x.before, ctx, false); const { P } = runSpec(x.spec, ctx, false);
      return `<article class="ex" id="ex-${x.id}"><button class="thumb" data-zoom="${x.id}" aria-label="Enlarge the plan of: ${esc(x.title)}" data-tip="Click to enlarge the plan">${miniPlanSVG(P)}</button><div class="body"><div style="display:flex;gap:8px;align-items:center;justify-content:space-between"><div class="title">${esc(x.title)}</div><span class="badge ${P.verdict.kind}">${ti(kindIcon[P.verdict.kind])} ${P.verdict.kind === "yes" ? "answered" : P.verdict.kind === "approx" ? "approximate" : "refused"}</span></div><div class="what">${esc(x.shows)}</div></div>
        <div class="acts"><button class="btn sm go" data-run="${x.id}" data-tip="Runs in a sandbox with the selected language model: your budgets and logs are not used.">${ti("player-play")} Run</button>${S.llmOk ? "" : `<button class="btn sm" data-runt="${x.id}" data-tip="Runs in a sandbox with template jobs, without a language model.">${ti("template")} Run with templates</button>`}<button class="btn sm" data-view="${x.id}" data-tip="Shows the pre-computed plan and result; click the plan to enlarge it.">${ti("eye")} View result</button><button class="btn sm quiet" data-link="${x.id}" title="Copy a link to this example">${ti("link")} Link</button></div><div class="out" data-out="${x.id}" hidden></div></article>`; }).join("")}</div>`;
    $$("[data-run]", el).forEach((b) => b.addEventListener("click", () => runExample(EXAMPLES.find((x) => x.id === b.dataset.run))));
    $$("[data-runt]", el).forEach((b) => b.addEventListener("click", () => runExample(EXAMPLES.find((x) => x.id === b.dataset.runt), true)));
    const exPlan = (x) => { const ctx = ctxIsolated(x.cfg || {}); if (x.before) runSpec(x.before, ctx, false); return runSpec(x.spec, ctx, false).P; };
    $$("[data-zoom]", el).forEach((b) => b.addEventListener("click", () => { const x = EXAMPLES.find((e) => e.id === b.dataset.zoom); lightbox(exPlan(x), x.title); }));
    tips(el);
    $$("[data-link]", el).forEach((b) => b.addEventListener("click", () => copy(location.href.split("#")[0] + "#ex=" + b.dataset.link, "Link copied")));
    $$("[data-view]", el).forEach((b) => b.addEventListener("click", () => {
      const x = EXAMPLES.find((e) => e.id === b.dataset.view), box = $(`[data-out="${x.id}"]`, el);
      if (!box.hidden) { box.hidden = true; box.innerHTML = ""; b.innerHTML = `${ti("eye")} View result`; return; }
      const ctx = ctxIsolated(x.cfg || {}); if (x.before) runSpec(x.before, ctx, false);
      const { P, out } = runSpec(x.spec, ctx, false);
      const val = out ? (out.kind === "value" ? `${fmt(out.value, out.unit.startsWith("days") ? 2 : 0)} ± ${fmt(out.margin, 1)} ${esc(out.unit)}` : out.kind === "forecast" ? `${fmt(out.value)} ${esc(out.unit)}` : out.kind === "bands" ? out.rows.map((r) => `${esc(r.label)}: ${esc(r.band)}`).join(" · ") : out.rows.slice(0, 4).map((r) => `${esc(r.label)}: ${fmt(r.value, out.unit === "days" ? 2 : 0)}`).join(" · ") + (out.rows.length > 4 ? " …" : "")) : esc(P.verdict.why);
      box.innerHTML = `<div class="note">${ti("code")} ${esc(describeSpec(x.spec))}${x.cfg && x.cfg.requester ? ` · requester: ${esc(D.requesters[x.cfg.requester].name)}` : ""}</div><div style="margin:6px 0 8px"><b>${esc(P.verdict.title)}</b><div class="note">${val}</div></div><div class="canvas" style="border:1px solid var(--line)"><div class="cy" data-cy="${x.id}"></div></div>`;
      box.hidden = false; b.innerHTML = `${ti("chevron-up")} Hide result`;
      withCy(() => drawPlan($(`[data-cy="${x.id}"]`, box), P, P.steps.length, { height: Math.max(200, P.lanes.length * 92 + 30) }));
      const cv = $(`[data-cy="${x.id}"]`, box).parentElement; cv.classList.add("zoomable"); cv.setAttribute("title", "Click to enlarge"); cv.addEventListener("click", () => lightbox(P, x.title));
    }));
  }
  function runExample(x, template) {
    const go = (t) => { B = clone(x.spec); show("query"); runLive(clone(B), null, { sandbox: true, cfg: x.cfg || {}, before: x.before, template: t }); };
    if (template) return go(true);
    requireModel(() => go(false), () => go(true));
  }

  /* ---------- resources ---------- */
  const ENDPOINTS = [...["d1", "d2", "d3", "d4", "d5", "d6"].map((d) => ({ loc: `L_${d}`, model: "local open model", role: d === "d1" ? "planner" : "extractor and job writer" })),
    { loc: "L_r2", model: "local open model", role: "planner" }, { loc: "L_r3", model: "local open model", role: "planner" }, { loc: "P1", model: "hosted model", role: "general purpose" }, { loc: "P0", model: "hosted model (lowest price)", role: "general purpose" }];
  const LOCS = ["L_d1", "L_r2", "L_r3", "L_d2", "L_d3", "L_d4", "L_d5", "L_d6", "E_AB", "P1", "P0"];
  function envMatrix(d, editable) {
    const forms = ["raw", "thresholded", "dp", "public"];
    return `<div class="scroll"><table class="t mx"><thead><tr><th>Form</th>${LOCS.map((l) => `<th title="${esc(LOC[l])}">${esc(LOC[l].replace("AI provider, jurisdiction", "AI").replace("Mobility operator", "Mobility"))}</th>`).join("")}</tr></thead><tbody>
      ${forms.map((f) => `<tr><td><span class="tag ${f}">${esc(FORM[f])}</span></td>${LOCS.map((l) => { const on = ((S.env[d] || {})[f] || []).includes(l), locked = f === "raw" || f === "public" || l === `L_${d}`;
        return editable ? `<td><button class="mxb ${on ? "on" : ""}" data-d="${d}" data-f="${f}" data-l="${l}" ${locked ? "disabled" : ""} aria-pressed="${on}" aria-label="${esc(FORM[f])} at ${esc(LOC[l])}">${on ? ti("check") : ""}</button></td>` : `<td>${on ? `<span class="yes-c">${ti("check")}</span>` : `<span class="no-c">·</span>`}</td>`; }).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  function renderResources() {
    const el = $("#page-resources"), cands = ORGS.map((d) => ({ d, cands: candidates(d, ctxLive()) }));
    el.innerHTML = `<section class="sheet"><div class="sb" style="padding:0">${architectureSVG()}</div></section>
      <div class="banner-note">${ti("info-circle")} <span>${D.deviations.map(esc).join(" ")}</span></div>
      <details class="fold" open><summary>${ti("building-community")}<h3>Organisations and data</h3><span class="hint">${Object.keys(D.orgs).length} organisations</span>${ti("chevron-down", "chev")}</summary><div class="sb"><div class="cards">
      ${Object.entries(D.orgs).map(([d, o]) => `<div class="card"><div class="banner">${ti(ORG_ICON[d])}<div><div class="nm">${esc(o.name)}</div><div class="role">${d === "d1" ? "requester and orchestrator" : "data owner"}</div></div></div><div class="cb">
        ${o.assets.map((a) => `<div style="display:flex;gap:8px;align-items:center">${ti("database")}<b>${esc(a.name)}</b><span class="note">${fmt(a.rows)} rows</span></div><div class="note" style="margin:2px 0 6px">${esc(a.desc)}</div><div class="chips">${a.cols.map((c) => `<span class="tag neutral">${esc(c)}</span>`).join("")}</div>`).join("")}
        ${Object.keys(D.obligations[d] || {}).length ? `<div class="note" style="margin-top:8px">${ti("file-certificate")} ${Object.entries(D.obligations[d]).map(([f, os]) => `${esc(FORM[f])}: ${esc(os.join(", "))}`).join("; ")}</div>` : ""}
        ${TOOLS[d] ? `<div class="note" style="margin-top:8px">${ti("plug")} Goal-type tools ${info("Tools exposed by the organisation's own server (for example an MCP server). Each tool computes an aggregate behind the gate; none returns rows.")}</div><div class="chips">${TOOLS[d].map((t) => `<span class="tag dp">${esc(t)}</span>`).join("")}</div>` : ""}
        <div class="inner"><details class="fold"><summary>${ti("shield")}<h3>Envelope</h3>${ti("chevron-down", "chev")}</summary><div class="sb">${envMatrix(d, false)}</div></details></div></div></div>`).join("")}</div></div></details>
      <details class="fold"><summary>${ti("users")}<h3>Requesters</h3>${ti("chevron-down", "chev")}</summary><div class="sb scroll"><table class="t"><thead><tr><th>Requester</th><th>Location</th><th>Delegation</th><th>DP aggregates admitted from</th><th>Thresholded bands admitted from</th></tr></thead><tbody>
      ${Object.entries(D.requesters).map(([r, x]) => `<tr><td>${ti(ORG_ICON[r])} <b>${esc(x.name)}</b></td><td>${esc(LOC[x.loc])}</td><td>${esc(x.delegation.by)}: ${esc(x.delegation.scope === "all" ? "all measures" : x.delegation.scope.map((m) => MEASURES[m].label).join(", "))} · ${esc(x.delegation.purpose)}</td><td>${ORGS.filter((d) => admits(S.env, d, "dp", x.loc)).map((d) => `<span class="tag dp">${esc(D.orgs[d].short)}</span>`).join(" ") || "—"}</td><td>${ORGS.filter((d) => admits(S.env, d, "thresholded", x.loc)).map((d) => `<span class="tag thresholded">${esc(D.orgs[d].short)}</span>`).join(" ") || "—"}</td></tr>`).join("")}</tbody></table></div></details>
      <details class="fold"><summary>${ti("server")}<h3>Services</h3><span class="hint">admission for the current requester</span>${ti("chevron-down", "chev")}</summary><div class="sb scroll"><table class="t"><thead><tr><th>Service</th><th>Owner</th><th>Location</th><th>Data quality</th><th>Latency</th><th>Admission</th></tr></thead><tbody>
      ${cands.map(({ d, cands }) => cands.map((c) => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(D.orgs[d].short)}</td><td>${esc(LOC[c.loc])}</td><td>${c.qod}</td><td>${c.lat} ms</td><td>${c.ok ? `<span class="tag ok">${ti("check")} admissible</span>` : `<span class="tag no">${ti("x")} excluded</span><div class="note">${esc(c.reasons[0])}</div>`}</td></tr>`).join("")).join("")}</tbody></table>
      <p class="note" style="margin:10px 0 0">Each organisation exposes goal-type tools behind its gate, for example through its own MCP server; no tool returns rows. Quality and latency values are synthetic.</p></div></details>
      <details class="fold"><summary>${ti("cpu")}<h3>Models and inference endpoints</h3>${ti("chevron-down", "chev")}</summary><div class="sb scroll"><table class="t"><thead><tr><th>Location</th><th>Model</th><th>Jurisdiction</th><th>Role</th><th>May read raw data of</th></tr></thead><tbody>
      ${ENDPOINTS.map((e) => { const who = ORGS.filter((d) => admits(S.env, d, "raw", e.loc)); return `<tr><td>${ti("map-pin")} ${esc(LOC[e.loc])}</td><td>${esc(e.model)}</td><td>${D.locations[e.loc].jurisdiction}</td><td>${esc(e.role)}</td><td>${who.map((d) => `<span class="tag raw">${esc(D.orgs[d].short)}</span>`).join(" ") || `<span class="tag neutral">nobody</span>`}</td></tr>`; }).join("")}</tbody></table></div></details>
      <details class="fold"><summary>${ti("map-pins")}<h3>Locations</h3>${ti("chevron-down", "chev")}</summary><div class="sb scroll"><table class="t"><thead><tr><th>Location</th><th>Kind</th><th>Attested by</th><th>Jurisdiction</th></tr></thead><tbody>
      ${LOCS.map((l) => { const x = D.locations[l]; return `<tr><td>${esc(LOC[l])}${l === "E_AB" ? ` ${info("Attested by both hospital networks: the code of the joint gate is measured before either network releases patient keys to it.")}` : ""}</td><td>${{ domain: "organisation environment", enclave: "attested enclave", provider: "external provider", requester: "requester environment" }[x.kind]}</td><td>${x.owners.map((d) => esc(D.orgs[d].short)).join(", ") || "—"}</td><td>${x.jurisdiction}</td></tr>`; }).join("")}</tbody></table></div></details>`;
  }

  /* ---------- envelope history (undo) ---------- */
  function pushEnv() { S.envHistory = S.envHistory || []; S.envHistory.push(clone(S.env)); if (S.envHistory.length > 20) S.envHistory.shift(); clearCache(); }
  function undoEnv() { if (!S.envHistory || !S.envHistory.length) return false; S.env = S.envHistory.pop(); clearCache(); persist(); return true; }

  /* ---------- governance ---------- */
  function renderGovernance(opts = {}) {
    const el = $("#page-governance"), d = S.govOrg, u = S.used[d], total = Object.values(u).reduce((a, b) => a + b, 0);
    const all = S.journal.filter((j) => j.d === d), shown = all.filter((j) => S.logFilter === "all" || (S.logFilter === "released" ? j.ok : !j.ok));
    el.innerHTML = `<div class="gov-top" role="group" aria-label="Organisation">${ORGS.map((x) => `<button class="gov-org" data-gov="${x}" aria-pressed="${x === d}">${ti(ORG_ICON[x])}<span><b>${esc(D.orgs[x].short)}</b><br><span class="note">${(() => { const n = S.journal.filter((j) => j.d === x).length; return n + (n === 1 ? " request" : " requests"); })()}</span></span></button>`).join("")}</div>
      <div class="gov-grid"><div>
        <section class="sheet spine-teal"><div class="sh"><span class="tile">${ti("gauge")}</span><h2>Privacy budget</h2>${info("The gauge shows the privacy loss ε consumed at this organisation in the current period, across all requesters, against its cap.")}</div><div class="sb"><div id="gauge" class="chart sm"></div>
          ${Object.entries(D.requesters).map(([r, x]) => `<div class="rrow"><span>${ti(ORG_ICON[r])} ${esc(x.short)}</span><div class="meter"><i style="width:${Math.min(100, (100 * u[r]) / S.cfg.beta)}%"></i></div><span class="note">${fmt(u[r], 1)} / ${fmt(S.cfg.beta, 1)}</span></div>`).join("")}
          <p class="note" style="margin:8px 0 10px">Each requester has its own budget; the cap bounds the loss even if requesters collude.</p>
          <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sm" id="newPeriod">${ti("calendar-plus")} New accounting period</button><button class="btn sm" id="toEnvSettings">${ti("adjustments")} Change budgets</button></div></div></section>
        <section class="sheet"><div class="sh"><span class="tile">${ti("shield-half")}</span><h2>Threat model</h2>${info("Theorem 1 holds with owner-only enforcement. Obligations on released results need every location to enforce them.")}</div><div class="sb"><p style="margin:0 0 6px">Raw records stay home whatever the agents do, as long as the owner enforces its flow rule.</p><p style="margin:0 0 10px">Envelopes and obligations on released results also need the recipients to enforce them.</p>
          <div class="seg" role="group" aria-label="Enforcement"><button data-enf="uni" aria-pressed="${S.cfg.enforcement === "uni"}">Owner only</button><button data-enf="coop" aria-pressed="${S.cfg.enforcement === "coop"}">Every location</button></div><p class="note" style="margin:8px 0 0">Try forwarding an answer from the Query page in each mode.</p></div></section>
      </div><div>
        <section class="sheet"><div class="sh"><span class="tile">${ti("list-details")}</span><h2>Request log</h2>${info("Every release and refusal of this organisation, with the requester and the reason.")}<div class="right"><div class="seg" role="group" aria-label="Filter">${["all", "released", "refused"].map((f) => `<button data-log="${f}" aria-pressed="${S.logFilter === f}">${f[0].toUpperCase() + f.slice(1)}</button>`).join("")}</div><button class="btn sm" id="clearLog">${ti("trash")} Clear</button></div></div>
          <div class="sb">${shown.length ? `<ul class="log">${shown.slice(0, 20).map((j) => `<li>${j.ok ? `<span class="tag ok">${ti("check")} released</span>` : `<span class="tag no">${ti("x")} refused</span>`}<span>${esc(j.q)} <span class="note">· ${esc(D.requesters[j.r].short)} · ${new Date(j.t).toLocaleTimeString()}</span>${j.ok ? ` <span class="tag ${j.form}">${esc(FORM[j.form])}</span>` : `<div class="note">${esc(j.why)}</div>`}</span></li>`).join("")}</ul>` : `<div class="note">${all.length ? "No entry matches this filter." : `No request has reached ${esc(D.orgs[d].name)} yet.`} <a href="#" id="goAsk">Ask a question</a>.</div>`}</div></section>
        <section class="sheet"><div class="sh"><span class="tile">${ti("shield")}</span><h2>Envelope</h2><div class="right"><button class="btn sm" id="editEnv">${ti("pencil")} Edit</button></div></div><div class="sb">${envMatrix(d, false)}</div></section>
        <section class="sheet spine-thr"><div class="sh"><span class="tile">${ti("adjustments-horizontal")}</span><h2>Tighten the envelope</h2>${info("Preview which example questions a requester would lose if this organisation stopped releasing to it, then apply or undo.")}</div><div class="sb">
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center"><span>Stop releasing aggregates and bands to</span><select id="tTo" aria-label="Requester to stop releasing to">${Object.entries(D.requesters).map(([r, x]) => `<option value="${r}">${esc(x.name)}</option>`).join("")}</select><button class="btn sm" id="tGo">${ti("eye")} Preview impact</button><button class="btn sm" id="tApply">${ti("check")} Apply</button><button class="btn sm" id="tUndo" ${S.envHistory && S.envHistory.length ? "" : "disabled"}>${ti("arrow-back-up")} Undo</button></div><div id="tOut" style="margin-top:10px"></div></div></section>
      </div></div>`;
    withCharts(() => chartGauge($("#gauge"), total, S.cfg.cap));
    $$("[data-gov]", el).forEach((b) => b.addEventListener("click", () => { S.govOrg = b.dataset.gov; renderGovernance(); tips(el); }));
    $$("[data-log]", el).forEach((b) => b.addEventListener("click", () => { S.logFilter = b.dataset.log; renderGovernance(); tips(el); }));
    $$("[data-enf]", el).forEach((b) => b.addEventListener("click", () => { S.cfg.enforcement = b.dataset.enf; persist(); renderGovernance(); tips(el); toast(b.dataset.enf === "coop" ? "Enforcement at every location" : "Enforcement by the owner only"); }));
    $("#newPeriod").addEventListener("click", () => { resetUsed(); S.history = []; S.cache = {}; persist(); renderGovernance(); topStatus(); toast("New accounting period started"); });
    $("#toEnvSettings").addEventListener("click", () => show("settings", { open: "env" }));
    $("#editEnv").addEventListener("click", () => show("settings", { open: "envelopes", org: d }));
    $("#clearLog").addEventListener("click", () => { S.journal = S.journal.filter((j) => j.d !== d); persist(); renderGovernance(); toast("Log cleared for " + D.orgs[d].short); });
    const ga = $("#goAsk"); if (ga) ga.addEventListener("click", (e) => { e.preventDefault(); show("query"); });
    const impact = () => {
      const r = $("#tTo").value, loc = reqLoc(r), env = clone(S.env);
      ["dp", "thresholded"].forEach((f) => (env[d][f] = (env[d][f] || []).filter((l) => l !== loc)));
      const lost = EXAMPLES.filter((x) => { const cfg = { ...(x.cfg || {}), requester: r }; const a = plan(x.spec, ctxIsolated(cfg)).verdict.kind; const c2 = ctxIsolated(cfg); c2.env = env; return a !== "no" && plan(x.spec, c2).verdict.kind === "no"; });
      return { r, loc, env, lost };
    };
    $("#tGo").addEventListener("click", () => { const { r, lost } = impact(); $("#tOut").innerHTML = lost.length ? `<div class="note" style="margin-bottom:6px">If ${esc(D.requesters[r].name)} asked them, ${lost.length} example question(s) would be refused:</div><ul class="log">${lost.map((x) => `<li><span class="tag no">${ti("x")} refused</span><span>${esc(x.title)}</span></li>`).join("")}</ul>` : `<div class="note">No example question of ${esc(D.requesters[r].name)} depends on these releases.</div>`; });
    $("#tApply").addEventListener("click", () => { const { r, env } = impact(); pushEnv(); S.env = env; persist(); renderGovernance(); tips($("#page-governance")); toast(`${D.orgs[d].short} no longer releases to ${D.requesters[r].short}. Undo is available.`); });
    $("#tUndo").addEventListener("click", () => { if (undoEnv()) { renderGovernance(); tips($("#page-governance")); toast("Envelope change undone"); } });
  }

  /* An imported settings file must have the structure of an export: known keys, numbers in range,
     an envelope for every organisation with location lists drawn from the federation. */
  function validateSettings(j) {
    if (!j || typeof j !== "object" || !j.cfg || !j.env) return "the file has no settings or envelopes";
    const num = { eps: [0.01, 10], beta: [0.1, 1000], cap: [0.1, 1000], k: [1, 10000], qod_min: [0, 1], deadline: [10, 100000], seed: [0, 1e9] };
    for (const [k, [lo, hi]] of Object.entries(num)) if (k in j.cfg && !(typeof j.cfg[k] === "number" && j.cfg[k] >= lo && j.cfg[k] <= hi)) return `setting ${k} is out of range`;
    if ("requester" in j.cfg && !D.requesters[j.cfg.requester]) return "unknown requester";
    for (const d of Object.keys(D.orgs)) {
      const e = j.env[d]; if (!e || typeof e !== "object") return `no envelope for ${D.orgs[d].name}`;
      for (const f of ["raw", "thresholded", "dp", "public"]) { if (!Array.isArray(e[f]) || e[f].some((l) => !D.locations[l])) return `envelope of ${D.orgs[d].name} is malformed (${f})`; }
      if (e.raw.some((l) => !(l === `L_${d}` || (D.locations[l].owners || []).includes(d) || D.envelopes[d].raw.includes(l)))) return `envelope of ${D.orgs[d].name} would let raw data leave`;
    }
    return null;
  }

  /* ---------- settings ---------- */
  function renderSettings(opts = {}) {
    const el = $("#page-settings"), c = S.cfg, L = S.llm, P = PROVIDERS[L.api];
    const opt = (v, l, cur) => `<option value="${v}" ${String(v) === String(cur) ? "selected" : ""}>${esc(l)}</option>`;
    const apiModels = [...P.models, "custom"];
    el.innerHTML = `<section class="sheet spine-teal" id="sec-llm"><div class="sh"><span class="tile">${ti("cpu")}</span><h2>Language model</h2>${info("The planner model interprets questions, writes the jobs of every query, reads notes inside the owners and explains answers. A query cannot run until a model is selected and tested.")}</div><div class="sb">
        <div class="seg" role="group" aria-label="Model source"><button data-mode="local" aria-pressed="${L.mode === "local"}">${ti("device-desktop")} Local model</button><button data-mode="api" aria-pressed="${L.mode === "api"}">${ti("key")} API key</button></div>
        <div id="m-local" ${L.mode === "local" ? "" : "hidden"} style="margin-top:14px"><div class="grid-f">
          <label class="f">Server<select id="l-prov">${opt("ollama", "Ollama", L.provider)}${opt("openai", "OpenAI-compatible (LM Studio, vLLM, llama.cpp)", L.provider)}</select></label>
          <label class="f">Endpoint<input type="text" id="l-url" value="${esc(L.url)}"></label>
          <label class="f">Model<select id="l-model">${LOCAL_MODELS.map(([v, n, sz]) => opt(v, `${n}${sz ? " · " + sz : ""}`, L.model)).join("")}</select></label>
          <label class="f" id="l-custom-w" ${L.model === "custom" ? "" : "hidden"}>Model name<input type="text" id="l-custom" placeholder="e.g. qwen2.5:3b" value="${esc(L.custom)}"></label></div>
          <div class="note" style="margin-top:8px">Installed on the server: <span id="installed"></span></div>
          <div class="inner"><details class="fold"><summary>${ti("terminal-2")}<h3>Set up a local model</h3>${ti("chevron-down", "chev")}</summary><div class="sb" style="display:grid;gap:8px">
            <div>1. Install Ollama: <a href="https://ollama.com/download" target="_blank" rel="noopener">ollama.com/download</a></div>
            <div>2. Start it so that this page may call it:</div><div class="cmd"><code id="cmdServe">OLLAMA_ORIGINS="*" ollama serve</code><button class="btn sm quiet" data-copy="cmdServe" title="Copy">${ti("copy")}</button></div>
            <div class="note">Windows PowerShell: <code>$env:OLLAMA_ORIGINS="*"; ollama serve</code></div>
            <div>3. Download the model here, or in a terminal:</div><div class="cmd"><code id="cmdPull">ollama pull ${esc(L.model === "custom" ? L.custom : L.model)}</code><button class="btn sm quiet" data-copy="cmdPull" title="Copy">${ti("copy")}</button></div></div></details></div></div>
        <div id="m-api" ${L.mode === "api" ? "" : "hidden"} style="margin-top:14px"><div class="grid-f">
          <label class="f">Provider<select id="a-prov">${Object.entries(PROVIDERS).map(([k, p]) => opt(k, p.name, L.api)).join("")}</select></label>
          <label class="f" id="a-base-w" ${L.api === "other" ? "" : "hidden"}>Base URL<input type="text" id="a-base" placeholder="https://…/v1" value="${esc(L.apiBase)}"></label>
          <label class="f">Model<select id="a-model">${apiModels.map((m) => opt(m, m === "custom" ? "Other model…" : m, L.apiModel)).join("")}</select></label>
          <label class="f"><span>Timeout (s) ${info("Longest wait for one model call. Local models on a processor may need more than a minute for the first call.")}</span><input type="number" id="l-timeout" min="10" step="10" value="${esc(L.timeout || 90)}"></label>
          <label class="f" id="a-custom-w" ${L.apiModel === "custom" || !P.models.length ? "" : "hidden"}>Model name<input type="text" id="a-custom" value="${esc(L.apiCustom)}"></label>
          <label class="f" style="grid-column:span 2">API key<span style="display:flex;gap:6px"><input type="password" id="a-key" autocomplete="off" placeholder="${esc(P.keyHint)}" value="${esc(S.key)}" style="flex:1"><button class="btn sm" id="a-eye" title="Show or hide the key">${ti("eye")}</button><button class="btn sm" id="a-clear" title="Forget the key">${ti("trash")}</button></span></label></div>
          <label class="f" style="margin-top:10px;max-width:420px"><span>Keep the key ${info("Not kept: forgotten when the page is reloaded. This tab: kept until the tab is closed. This device: kept in this browser until you clear it.")}</span><select id="a-remember">${[["no", "Not kept"], ["tab", "In this tab until it is closed"], ["device", "On this device"]].map(([v, l]) => `<option value="${v}" ${L.remember === v ? "selected" : ""}>${l}</option>`).join("")}</select></label>
          <div class="banner-note warn">${ti("lock")} <span>The key goes only to ${esc(P.name)}, directly from this browser. On a shared computer, do not keep it on this device: it would be stored unencrypted in this browser.</span></div></div>
        <label class="check" style="margin-top:14px"><input type="checkbox" id="l-use" ${L.use ? "checked" : ""}> Interpret questions written in natural language with this model</label>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button class="btn go" id="l-test">${ti("plug-connected")} Test connection</button><button class="btn" id="l-pull" ${L.mode === "local" ? "" : "hidden"}>${ti("download")} Download model</button></div>
        <div class="progress" hidden><i id="pullBar"></i></div><div class="status-line" id="llmStatus"></div></div></section>
      <section class="sheet" id="sec-place"><div class="sh"><span class="tile">${ti("map-pin")}</span><h2>Placement of model calls</h2></div><div class="sb grid-f">
        <label class="f">Planner<select id="c-ploc">${opt("requester", "In the requester's environment", c.planner_loc)}${opt("P1", LOC.P1, c.planner_loc)}${opt("P0", LOC.P0, c.planner_loc)}</select></label>
        <label class="f">Extractors reading raw notes<select id="c-xloc">${opt("domain", "Inside each owner (residency of inference)", c.extractor_loc)}${opt("P0", "Cheapest endpoint: " + LOC.P0, c.extractor_loc)}</select></label></div></section>
      <section class="sheet" id="sec-env"><div class="sh"><span class="tile">${ti("adjustments")}</span><h2>Environment</h2></div><div class="sb grid-f">
        <label class="f">Requester<select id="c-req">${Object.entries(D.requesters).map(([r, x]) => opt(r, x.name, c.requester)).join("")}</select></label>
        <label class="f"><span>ε per query: <b id="c-eps-v">${c.eps}</b> ${info("Privacy loss of one release. Smaller ε means more noise and stronger protection.")}</span><input type="range" id="c-eps" min="0.1" max="4" step="0.1" value="${c.eps}"></label>
        <label class="f"><span>Budget per requester ${info("Total ε a requester may consume at one organisation in a period.")}</span><input type="number" id="c-beta" min="0.5" step="0.5" value="${c.beta}"></label>
        <label class="f"><span>Cap per organisation and period ${info("Total ε an organisation releases to all requesters together: it bounds the loss even if requesters collude.")}</span><input type="number" id="c-cap" min="0.5" step="0.5" value="${c.cap}"></label>
        <label class="f"><span>Threshold k ${info("Size of stock bands, and minimum number of stays separating two releases (differencing check).")}</span><input type="number" id="c-k" min="1" step="1" value="${c.k}"></label>
        <label class="f"><span>Minimum data quality ${info("A service is admitted only if the lower end of its estimated quality passes this threshold (P3).")}</span><input type="number" id="c-qod" min="0" max="1" step="0.05" value="${c.qod_min}"></label>
        <label class="f"><span>Deadline (ms) ${info("The composition chooses the best admissible services whose plan finishes within this deadline (P6).")}</span><input type="number" id="c-dead" min="100" step="10" value="${c.deadline}"></label>
        <label class="f"><span>Enforcement ${info("Owner only: raw data stay home (Theorem 1). Every location: obligations on released results are also enforced.")}</span><select id="c-enf">${opt("coop", "Every location (DSAS-C)", c.enforcement)}${opt("uni", "Owner only (DSAS-U)", c.enforcement)}</select></label>
        <label class="f">Joint gates in enclaves<select id="c-joint">${opt("true", "Enabled", c.joint_gate)}${opt("false", "Disabled", c.joint_gate)}</select></label>
        <label class="f">Random seed<input type="number" id="c-seed" min="0" step="1" value="${c.seed}"></label></div></section>
      <details class="fold" id="sec-envelopes" ${opts.open === "envelopes" ? "open" : ""}><summary>${ti("shield")}<h3>Envelopes</h3><span class="hint">where each form of data may be present</span>${ti("chevron-down", "chev")}</summary><div class="sb"><p class="note" style="margin:0 0 10px">${ti("info-circle")} Click a cell to admit or forbid a form of data at a location. Raw data never leave their owner; public data go everywhere.</p><div style="margin-bottom:10px"><button class="btn sm" id="envUndo" ${S.envHistory && S.envHistory.length ? "" : "disabled"}>${ti("arrow-back-up")} Undo last change</button></div>
        ${Object.keys(D.orgs).map((d) => `<div style="margin-bottom:14px" id="env-${d}"><div style="display:flex;gap:8px;align-items:center;margin-bottom:6px">${ti(ORG_ICON[d])}<b>${esc(D.orgs[d].name)}</b></div>${envMatrix(d, true)}</div>`).join("")}</div></details>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn go" id="c-save">${ti("device-floppy")} Save settings</button><button class="btn" id="c-reset">${ti("restore")} Restore the settings of the article</button>
      <button class="btn" id="c-export">${ti("file-export")} Export</button><label class="btn" for="c-import" data-tip="Load settings exported from this portal">${ti("file-import")} Import</label><input type="file" id="c-import" accept="application/json" hidden><button class="btn quiet" id="c-clear" data-tip="Deletes settings, budgets, logs and any stored key from this browser">${ti("trash")} Clear local data</button></div>`;
    renderInstalled();
    const saveLLM = () => {
      const remember = $("#a-remember").value;
      S.llm = { ...S.llm, provider: $("#l-prov").value, url: $("#l-url").value.trim(), model: $("#l-model").value, custom: $("#l-custom").value.trim(), api: $("#a-prov").value, apiModel: $("#a-model").value, apiCustom: $("#a-custom").value.trim(), apiBase: $("#a-base").value.trim(), remember, use: $("#l-use").checked };
      S.key = $("#a-key").value.trim();
      try { localStorage.removeItem("dasoagserv.key"); sessionStorage.removeItem("dasoagserv.key"); if (S.key && remember === "device") localStorage.setItem("dasoagserv.key", S.key); if (S.key && remember === "tab") sessionStorage.setItem("dasoagserv.key", S.key); } catch (e) { }
      S.llm.timeout = Math.max(10, +($("#l-timeout") || { value: 90 }).value || 90);
      persist(); $("#cmdPull").textContent = `ollama pull ${S.llm.model === "custom" ? S.llm.custom : S.llm.model}`;
    };
    $$("[data-mode]", el).forEach((b) => b.addEventListener("click", () => { saveLLM(); S.llm.mode = b.dataset.mode; S.llmOk = false; S.llmState = "idle"; persist(); renderSettings(); topStatus(); }));
    $("#a-prov").addEventListener("change", () => { saveLLM(); const p = PROVIDERS[S.llm.api]; S.llm.apiModel = p.models[0] || "custom"; S.llmOk = false; persist(); renderSettings(); topStatus(); });
    $("#a-model").addEventListener("change", () => { $("#a-custom-w").hidden = $("#a-model").value !== "custom"; saveLLM(); S.llmOk = false; topStatus(); });
    $("#l-model").addEventListener("change", () => { $("#l-custom-w").hidden = $("#l-model").value !== "custom"; saveLLM(); S.llmOk = false; topStatus(); });
    ["l-prov", "l-url", "l-custom", "l-use", "l-timeout", "a-custom", "a-base", "a-key", "a-remember"].forEach((id) => { const e = $("#" + id); if (e) e.addEventListener("change", saveLLM); });
    $("#a-eye").addEventListener("click", () => { const k = $("#a-key"); k.type = k.type === "password" ? "text" : "password"; });
    $("#a-clear").addEventListener("click", () => { $("#a-key").value = ""; saveLLM(); S.llmOk = false; topStatus(); toast("Key forgotten"); });
    $("#l-test").addEventListener("click", () => { saveLLM(); testLLM(); });
    $("#l-pull").addEventListener("click", () => { saveLLM(); pullModel(); });
    $$("[data-copy]", el).forEach((b) => b.addEventListener("click", () => copy($("#" + b.dataset.copy).textContent, "Command copied")));
    $("#c-eps").addEventListener("input", (e) => ($("#c-eps-v").textContent = e.target.value));
    $$(".mxb:not([disabled])", el).forEach((b) => b.addEventListener("click", () => {
      pushEnv(); const { d, f, l } = b.dataset, arr = S.env[d][f] || (S.env[d][f] = []), i = arr.indexOf(l);
      if (i >= 0) arr.splice(i, 1); else arr.push(l);
      if (f === "thresholded" && i < 0 && !(S.env[d].dp || []).includes(l)) S.env[d].dp.push(l);
      if (f === "dp" && i >= 0 && (S.env[d].thresholded || []).includes(l)) S.env[d].thresholded.splice(S.env[d].thresholded.indexOf(l), 1);
      persist(); renderSettings({ open: "envelopes", org: d, keep: true }); tips($("#page-settings")); toast("Envelope updated");
    }));
    $("#c-save").addEventListener("click", () => {
      Object.assign(S.cfg, { planner_loc: $("#c-ploc").value, extractor_loc: $("#c-xloc").value, requester: $("#c-req").value, eps: +$("#c-eps").value, beta: +$("#c-beta").value, cap: +$("#c-cap").value, k: +$("#c-k").value, qod_min: +$("#c-qod").value, deadline: +$("#c-dead").value, enforcement: $("#c-enf").value, joint_gate: $("#c-joint").value === "true", seed: +$("#c-seed").value });
      saveLLM(); persist(); topStatus(); toast("Settings saved");
    });
    $("#c-reset").addEventListener("click", () => { pushEnv(); S.cfg = clone(DEFAULT_CFG); S.env = clone(D.envelopes); S.cache = {}; persist(); renderSettings(); tips($("#page-settings")); topStatus(); toast("Settings of the article restored"); });
    $("#envUndo").addEventListener("click", () => { if (undoEnv()) { renderSettings({ open: "envelopes", keep: true }); tips($("#page-settings")); toast("Envelope change undone"); } });
    $("#c-export").addEventListener("click", () => download("dasoagserv-settings.json", blobURL(JSON.stringify({ cfg: S.cfg, env: S.env, llm: { ...S.llm } }, null, 2), "application/json")));
    $("#c-import").addEventListener("change", (e) => { const f = e.target.files[0]; if (!f) return; const rd = new FileReader(); rd.onload = () => { try { const j = JSON.parse(rd.result), bad = validateSettings(j); if (bad) { toast("Not imported: " + bad); return; } Object.assign(S.cfg, j.cfg); pushEnv(); S.env = j.env; if (j.llm) { const { key, ...rest } = j.llm; Object.assign(S.llm, rest); } clearCache(); persist(); renderSettings(); tips($("#page-settings")); topStatus(); toast("Settings imported"); } catch (err) { toast("Not imported: this file is not valid JSON"); } }; rd.readAsText(f); });
    $("#c-clear").addEventListener("click", () => { try { localStorage.removeItem("dasoagserv.v2"); localStorage.removeItem("dasoagserv.key"); } catch (e) { } S.key = ""; S.cfg = clone(DEFAULT_CFG); S.env = clone(D.envelopes); S.journal = []; S.history = []; S.cache = {}; S.recent = []; resetUsed(); S.llmOk = false; S.llmState = "idle"; renderSettings(); tips($("#page-settings")); topStatus(); toast("Local data cleared"); });
    const target = opts.open === "envelopes" ? (opts.org ? $("#env-" + opts.org) : $("#sec-envelopes")) : opts.open === "env" ? $("#sec-env") : opts.open === "llm" ? $("#sec-llm") : null;
    if (target && target.scrollIntoView) setTimeout(() => target.scrollIntoView({ behavior: opts.keep ? "auto" : "smooth", block: "start" }), 30);
  }

  /* ---------- about ---------- */
  function renderAbout() {
    const el = $("#page-about"), A = D.article;
    el.innerHTML = `<section class="sheet spine-teal"><div class="paper"><h1>${esc(A.title)}</h1>
        <div class="authors">${A.authors.map((a) => `<div class="author"><div class="n">${esc(a.name)}</div><div class="note">${esc(a.aff)}</div><a href="mailto:${esc(a.email)}" style="font-size:13.5px">${esc(a.email)}</a></div>`).join("")}</div>
        <h3 style="font-family:var(--display);font-size:17px;margin:22px 0 6px">Abstract</h3><p class="abstract" style="margin:0">${esc(A.abstract)}</p>
        <div class="chips" style="margin-top:12px">${A.keywords.map((k) => `<span class="tag neutral">${esc(k)}</span>`).join("")}</div></div></section>
      <div class="banner-note">${ti("info-circle")} <span>About this portal: ${D.deviations.map(esc).join(" ")}</span></div>
      <section class="sheet"><div class="sh"><span class="tile">${ti("topology-star-3")}</span><h2>Architecture</h2>${info("Each organisation keeps its raw data, its local model and its tools; the gate on its boundary is the only exit. Dotted outlines are envelopes.")}</div><div class="sb" style="padding:0">${architectureSVG()}</div></section>
      <section class="sheet"><div class="sh"><span class="tile">${ti("route-2")}</span><h2>How a question is answered</h2></div><div class="sb">${flowStripSVG()}</div></section>
      <section class="sheet"><div class="sh"><span class="tile">${ti("bulb")}</span><h2>Design principles</h2></div><div class="sb prin">${A.principles.map(([c, n, t]) => `<div><span class="c">${c}</span><b>${esc(n)}</b><div class="note" style="margin-top:4px">${esc(t)}</div></div>`).join("")}</div></section>
      <section class="sheet"><div class="sh"><span class="tile">${ti("certificate")}</span><h2>Guarantees</h2></div><div class="sb prin">
        <div><span class="c">T1</span><b>Confinement</b><div class="note" style="margin-top:4px">Data of an organisation reach others only through its release gates, whatever the agents and models do.</div></div>
        <div><span class="c">T2</span><b>End-to-end privacy</b><div class="note" style="margin-top:4px">Differentially private gates make a whole agentic workflow differentially private, even with adaptive agents.</div></div>
        <div><span class="c">T3</span><b>Answerability</b><div class="note" style="margin-top:4px">Without a joint gate, a goal is answerable in one round if and only if it decomposes into per-organisation functions admitted by the gates.</div></div>
        <div><span class="c">P3</span><b>Complexity</b><div class="note" style="margin-top:4px">Finding a sovereignty-feasible composition is NP-complete, with a tractable case on in-trees.</div></div></div></section>
      <div style="display:flex;gap:10px;flex-wrap:wrap"><a class="btn" href="https://github.com/agai-research/DaSoAgServ" target="_blank" rel="noopener">${ti("brand-github")} Code, data and experiments</a><button class="btn" id="tourAgain">${ti("compass")} Take the tour</button><button class="btn go" id="goQuery">${ti("message-question")} Ask a question</button></div>`;
    $("#tourAgain").addEventListener("click", () => tour(0)); $("#goQuery").addEventListener("click", () => show("query"));
  }

  /* ---------- tour ---------- */
  const TOUR = [["Ask a question", "Build a query, pick a template, or open an example. A question may need the data of several organisations.", () => emptySVG()],
    ["Read the plan", "Each dashed territory is an organisation. Raw data stay inside; only what a gate releases crosses the boundary. Click a node to see its label.", () => miniPlanSVG(plan(TEMPLATES[1].spec, ctxIsolated()))],
    ["Check the receipt", "Every answer says what was released, by whom, at which privacy cost, and where each model ran.", () => flowStripSVG()]];
  function tour(i) {
    const bg = $("#tour"); if (i >= TOUR.length) { bg.hidden = true; S.tour = true; persist(); return; }
    const [t, txt, illu] = TOUR[i];
    bg.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-labelledby="tourT"><div class="m-illu">${illu()}</div><div class="m-body"><h2 id="tourT">${t}</h2><p style="margin:0;color:var(--muted)">${txt}</p><div class="dots">${TOUR.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div><div style="display:flex;gap:8px;justify-content:flex-end"><button class="btn quiet" id="tSkip">Skip</button><button class="btn go" id="tNext">${i === TOUR.length - 1 ? "Start" : "Next"}</button></div></div></div>`;
    bg.hidden = false; $("#tNext").focus();
    $("#tNext").addEventListener("click", () => tour(i + 1)); $("#tSkip").addEventListener("click", () => tour(TOUR.length));
  }

