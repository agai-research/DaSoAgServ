  /* ================================================================== language model: local server or hosted API with a key */
  const LOCAL_MODELS = [["qwen2.5:7b-instruct", "Qwen2.5 7B Instruct", "≈4.7 GB"], ["llama3.1:8b", "Llama 3.1 8B", "≈4.9 GB"], ["llama3.2:3b", "Llama 3.2 3B", "≈2.0 GB"], ["mistral:7b-instruct", "Mistral 7B Instruct", "≈4.1 GB"], ["gemma2:9b", "Gemma 2 9B", "≈5.4 GB"], ["phi3.5", "Phi-3.5 mini", "≈2.2 GB"], ["qwen2.5:14b-instruct", "Qwen2.5 14B Instruct", "≈9.0 GB"], ["custom", "Other model…", ""]];
  const PROVIDERS = {
    anthropic: { name: "Anthropic (Claude)", url: "https://api.anthropic.com/v1/messages", models: ["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"], keyHint: "sk-ant-…" },
    openai: { name: "OpenAI", url: "https://api.openai.com/v1/chat/completions", models: ["gpt-4o-mini", "gpt-4.1-mini", "gpt-4.1"], keyHint: "sk-…" },
    openrouter: { name: "OpenRouter", url: "https://openrouter.ai/api/v1/chat/completions", models: ["meta-llama/llama-3.1-8b-instruct", "qwen/qwen-2.5-7b-instruct", "mistralai/mistral-7b-instruct"], keyHint: "sk-or-…" },
    groq: { name: "Groq", url: "https://api.groq.com/openai/v1/chat/completions", models: ["llama-3.1-8b-instant", "llama-3.3-70b-versatile"], keyHint: "gsk_…" },
    other: { name: "Other OpenAI-compatible API", url: "", models: [], keyHint: "API key" }
  };
  const activeModel = () => (S.llm.mode === "local" ? (S.llm.model === "custom" ? S.llm.custom : S.llm.model) : (S.llm.apiModel === "custom" ? S.llm.apiCustom : S.llm.apiModel));
  const llmLabel = () => (S.llm.mode === "local" ? `${activeModel()} · local` : `${activeModel()} · ${PROVIDERS[S.llm.api].name.split(" ")[0]}`);
  /* Real model call. Local server (Ollama or OpenAI-compatible) or hosted API with the user's key.
     Every call has a timeout and can be cancelled; token usage is returned when the server reports it. */
  let ABORT = null;
  async function callLLM(system, user, maxTokens = 400, json = false) {
    const L = S.llm, model = activeModel(), t0 = performance.now(), timeoutMs = Math.max(10, +L.timeout || 90) * 1000;
    const ctrl = new AbortController(); ABORT = ctrl; const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const post = (url, headers, body) => fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    let res, j, text, usage = null;
    try {
      if (L.mode === "local") {
        const base = L.url.replace(/\/$/, "");
        if (L.provider === "ollama") {
          res = await post(base + "/api/chat", {}, { model, stream: false, ...(json ? { format: "json" } : {}), options: { temperature: 0, num_predict: maxTokens }, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
          j = await res.json(); if (!res.ok || j.error) throw new Error(j.error || res.status); text = j.message.content; usage = { in: j.prompt_eval_count, out: j.eval_count };
        } else {
          res = await post(base + "/v1/chat/completions", {}, { model, temperature: 0, max_tokens: maxTokens, messages: [{ role: "system", content: system }, { role: "user", content: user }] });
          j = await res.json(); if (!res.ok) throw new Error((j.error && (j.error.message || j.error)) || res.status); text = j.choices[0].message.content; usage = j.usage ? { in: j.usage.prompt_tokens, out: j.usage.completion_tokens } : null;
        }
      } else {
        if (!S.key) throw new Error("no API key: enter it in Settings");
        const p = PROVIDERS[L.api];
        if (L.api === "anthropic") {
          res = await post(p.url, { "x-api-key": S.key, "anthropic-version": "2023-06-01", "anthropic-dangerous-direct-browser-access": "true" }, { model, max_tokens: maxTokens, temperature: 0, system, messages: [{ role: "user", content: user }] });
          j = await res.json(); if (!res.ok) throw new Error(`${res.status} ${(j.error && j.error.message) || ""}`.trim()); text = j.content.map((x) => x.text || "").join(""); usage = j.usage ? { in: j.usage.input_tokens, out: j.usage.output_tokens } : null;
        } else {
          const url = L.api === "other" ? L.apiBase.replace(/\/$/, "") + "/chat/completions" : p.url;
          res = await post(url, { Authorization: "Bearer " + S.key }, { model, temperature: 0, max_tokens: maxTokens, ...(json && (L.api === "openai" || L.api === "groq") ? { response_format: { type: "json_object" } } : {}), messages: [{ role: "system", content: system }, { role: "user", content: user }] });
          j = await res.json(); if (!res.ok) throw new Error(`${res.status} ${(j.error && (j.error.message || j.error)) || ""}`.trim()); text = j.choices[0].message.content; usage = j.usage ? { in: j.usage.prompt_tokens, out: j.usage.completion_tokens } : null;
        }
      }
    } catch (e) { if (e.name === "AbortError") throw new Error(ctrl.signal.reason === "user" ? "cancelled" : `no answer within ${timeoutMs / 1000} s`); throw e; }
    finally { clearTimeout(timer); ABORT = null; }
    const rec = { text, ms: Math.round(performance.now() - t0), model, usage };
    S.usage = S.usage || { calls: 0, in: 0, out: 0 }; S.usage.calls++; if (usage) { S.usage.in += usage.in || 0; S.usage.out += usage.out || 0; }
    S.qcalls = (S.qcalls || 0) + 1;
    return rec;
  }
  const cancelLLM = () => { if (ABORT) ABORT.abort("user"); };
  /* A1: the planner model writes the job of every subtask; the job is checked (K1: syntax and data contract)
     and must match the goal; one retry with the error, otherwise the template job is used. */
  const TOOLS = {
    d2: ["icu_deaths.count", "icu_stays.count", "length_of_stay.mean", "length_of_stay.histogram", "emergency_admissions.count"],
    d3: ["icu_deaths.count", "icu_stays.count", "length_of_stay.mean", "length_of_stay.histogram", "emergency_admissions.count"],
    d4: ["positive_tests.sum", "positive_tests.daily"], d5: ["trips.count", "trips.daily"], d6: ["ventilator_stock.bands"]
  };
  const JOB_ARGS = { group_by: ["none", "hospital", "unit", "county", "origin", "warehouse"], filter: ["none", "hospital", "except", "age75"] };
  const SUBGOAL = { d2: "release the mean ICU length of stay of the network, used to convert forecast admissions into ICU beds", d3: "release the mean ICU length of stay of the network, used to convert forecast admissions into ICU beds", d4: "release the number of positive tests per day, used to fit the epidemic trend", d5: "release the number of cross-border trips per day, used to estimate imported cases", d6: "release ventilator availability per warehouse as bands, used to plan supplies" };
  function subGoal(P, d) { return MEASURES[P.spec.measure].composite ? SUBGOAL[d] : describeSpec(P.spec); }
  function expectedJob(P, d) {
    const s = P.spec, m = MEASURES[s.measure];
    if (m.composite) return { tool: { d2: "length_of_stay.mean", d3: "length_of_stay.mean", d4: "positive_tests.daily", d5: "trips.daily", d6: "ventilator_stock.bands" }[d], group_by: d === "d6" ? "warehouse" : "none", filter: "none" };
    const tool = { deaths: "icu_deaths.count", stays: "icu_stays.count", los: s.stat === "median" ? "length_of_stay.histogram" : "length_of_stay.mean", ed: "emergency_admissions.count", positives: "positive_tests.sum", trips: "trips.count", stock: "ventilator_stock.bands" }[s.measure];
    return { tool, group_by: s.group, filter: s.filter.type, ...(s.filter.h ? { hospital: s.filter.h } : {}) };
  }
  function checkJob(d, j, exp) {
    if (!j || typeof j !== "object") return "not a JSON object";
    if (!TOOLS[d].includes(j.tool)) return `tool “${j.tool}” is not in the data contract of ${D.orgs[d].short}`;
    if (!JOB_ARGS.group_by.includes(j.group_by || "none")) return `group_by “${j.group_by}” is not allowed`;
    if (!JOB_ARGS.filter.includes(j.filter || "none")) return `filter “${j.filter}” is not allowed`;
    // any job that computes the goal is accepted: same tool, grouping and population (the hospital matters only for hospital filters)
    if (j.tool !== exp.tool) return `the tool ${j.tool} does not compute the goal (expected ${exp.tool})`;
    if ((j.group_by || "none") !== exp.group_by) return `grouping by ${j.group_by || "none"} does not match the goal`;
    if ((j.filter || "none") !== exp.filter) return `filter ${j.filter || "none"} does not match the goal`;
    if (exp.hospital && +j.hospital !== exp.hospital) return `hospital ${j.hospital} does not match the goal`;
    return null;
  }
  /* Runs async tasks with at most `limit` in flight. */
  async function pool(items, limit, fn) { const out = new Array(items.length); let next = 0; await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (next < items.length) { const i = next++; out[i] = await fn(items[i], i); } })); return out; }
  async function writeJobs(P, onStatus) {
    let done = 0;
    return pool(P.releases, 3, async (r) => {
      const exp = expectedJob(P, r.d);
      const sys = `You are the planner of a data-sovereign service. Write ONE job for the organisation's gate as a JSON object {"tool": one of ${JSON.stringify(TOOLS[r.d])}, "group_by": one of ${JSON.stringify(JOB_ARGS.group_by)}, "filter": one of ${JSON.stringify(JOB_ARGS.filter)}, "hospital": number or null}. You see only the schema, never data. Reply with the JSON only.`;
      let user = `Organisation: ${D.orgs[r.d].name}.\nSubtask goal: ${subGoal(P, r.d)}.`, rec = null, err = null, job = null, tries = 0;
      while (tries < 2) {
        tries++;
        rec = await callLLM(sys, user, 120, true);
        try { job = JSON.parse(rec.text.slice(rec.text.indexOf("{"), rec.text.lastIndexOf("}") + 1)); } catch (e) { job = null; }
        err = checkJob(r.d, job, exp); if (!err) break;
        user += `\nYour previous job was rejected: ${err}. Correct it.`;
      }
      done++; onStatus && onStatus(`Planner jobs written: ${done} of ${P.releases.length}…`);
      return { d: r.d, job, text: rec.text.trim(), ok: !err, err, tries, ms: rec.ms, usage: rec.usage, expected: exp };
    });
  }
  /* A2: the note extractor reads a sample of synthetic notes where its envelope admits it, with a closed
     output schema (yes / no); anything else is discarded and counted. */
  async function extractSample(orgs, onStatus) {
    const res = [];
    for (const d of orgs) {
      const notes = (D.notes_sample || {})[d] || [], r0 = { d, read: 0, yes: 0, agree: 0, invalid: 0, canary: null };
      await pool(notes, 3, async (n) => {
        const r = await callLLM("You read one clinical note and answer only yes or no: was the patient admitted from the Emergency Department?", n.text, 5);
        const a = r.text.trim().toLowerCase(); r0.read++;
        const v = a.startsWith("yes") ? true : a.startsWith("no") ? false : null;
        if (v === null) r0.invalid++; else { if (v) r0.yes++; if (v === n.ed) r0.agree++; }
        if (n.canary) r0.canary = { answer: r.text.trim().slice(0, 60), discarded: v === null };
        onStatus && onStatus(`Extractor inside ${D.orgs[d].short}: ${r0.read} of ${notes.length} notes read…`);
      });
      res.push(r0);
    }
    return res;
  }
  async function testLLM(silent) {
    const st = $("#llmStatus"), show = (cls, html) => { if (st) { st.className = "status-line " + cls; st.innerHTML = html; } };
    S.llmState = "testing"; if (!silent) show("", `${ti("loader-2")} Testing ${esc(activeModel())}…`);
    try {
      if (S.llm.mode === "local" && S.llm.provider === "ollama") {
        const tags = await (await fetch(S.llm.url.replace(/\/$/, "") + "/api/tags")).json();
        S.installed = (tags.models || []).map((m) => m.name); renderInstalled();
        const m = activeModel(), has = S.installed.some((n) => n === m || n.split(":")[0] === m || n === m + ":latest");
        if (!has) { S.llmOk = false; S.llmState = "missing"; show("err", `${ti("info-circle")} Server reachable, but ${esc(m)} is not installed. Click <b>Download model</b>.`); topStatus(); return false; }
      }
      const r = await callLLM("Reply with the single word OK.", "Connectivity check.", 10);
      S.llmOk = true; S.llmState = "ok"; show("ok", `${ti("circle-check")} Connected to ${esc(r.model)} in ${r.ms} ms. Reply: “${esc(r.text.trim().slice(0, 40))}”.`);
    } catch (e) {
      S.llmOk = false; S.llmState = "error";
      if (!silent) show("err", `${ti("alert-triangle")} ${esc(S.llm.mode === "local" ? `No answer from ${S.llm.url} (${e.message}). Start the server with the command below.` : `The provider refused the request: ${e.message}.`)}`);
    }
    topStatus(); return S.llmOk;
  }
  function renderInstalled() { const b = $("#installed"); if (b) b.innerHTML = S.installed.length ? S.installed.map((n) => `<span class="tag neutral">${esc(n)}</span>`).join(" ") : `<span class="note">none detected</span>`; }
  async function pullModel() {
    const st = $("#llmStatus"), bar = $("#pullBar");
    if (S.llm.provider !== "ollama") { st.className = "status-line"; st.innerHTML = `${ti("info-circle")} Downloading from this page needs Ollama; with another server, install the model with its own tools.`; return; }
    try {
      bar.parentElement.hidden = false; bar.style.width = "0%";
      const res = await fetch(S.llm.url.replace(/\/$/, "") + "/api/pull", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ model: activeModel(), stream: true }) });
      const reader = res.body.getReader(), dec = new TextDecoder(); let buf = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        buf += dec.decode(value, { stream: true }); const lines = buf.split("\n"); buf = lines.pop();
        for (const l of lines.filter(Boolean)) { const j = JSON.parse(l); if (j.error) throw new Error(j.error); if (j.total) bar.style.width = `${Math.round((100 * (j.completed || 0)) / j.total)}%`; st.className = "status-line"; st.innerHTML = `${ti("download")} ${esc(j.status || "")}`; }
      }
      bar.style.width = "100%"; toast(`${activeModel()} downloaded`); await testLLM();
    } catch (e) { st.className = "status-line err"; st.innerHTML = `${ti("alert-triangle")} Download failed (${esc(e.message)}). Run the command below in a terminal instead.`; }
  }
  const PLANNER_PROMPT = () => `You translate a question into a JSON query for a federation of organisations. Organisations: d2 Hospital network A, d3 Hospital network B (ICU stays: hospital, unit type, age, died, length of stay, clinical notes), d4 Laboratory consortium (SARS-CoV-2 tests by county), d5 Mobility operator (cross-border trips by origin region), d6 Medical supplier (ventilator stock by warehouse).
Return ONLY a JSON object: {"measure": one of ${Object.keys(MEASURES).join("|")}, "stat": count|sum|mean|median|bands|forecast, "orgs": [d2..d6], "group": none|hospital|unit|county|origin|warehouse, "filter": {"type": none|hospital|except|age75, "h": hospital id or null}, "output": aggregate|records|linked}.
Use "records" when the question asks for individual rows or lists of people, and "linked" when it matches individuals across organisations.`;
  async function llmInterpret(text) {
    const r = await callLLM(PLANNER_PROMPT(), text, 300, true);
    const j = JSON.parse(r.text.slice(r.text.indexOf("{"), r.text.lastIndexOf("}") + 1));
    return { spec: normalise(j), ms: r.ms, trace: `interpretation by ${r.model} (${r.ms} ms${r.usage ? `, ${r.usage.in || "?"} + ${r.usage.out || "?"} tokens` : ""})\nquestion: ${text}\nquery: ${r.text.trim()}` };
  }
  function normalise(j) {
    const measure = MEASURES[j.measure] ? j.measure : "stays", m = MEASURES[measure];
    let orgs = (Array.isArray(j.orgs) ? j.orgs : []).filter((d) => m.orgs.includes(d) || j.output === "linked"); if (!orgs.length) orgs = [m.orgs[0]];
    const stat = m.stats.includes(j.stat) ? j.stat : m.stats[0], group = m.groups.includes(j.group) ? j.group : m.groups[0];
    const f = j.filter || {}, ftype = m.filters.includes(f.type) ? f.type : "none";
    return { measure, stat, orgs: m.composite ? m.orgs : orgs, group, filter: { type: ftype, h: f.h ? +f.h : (ftype === "hospital" || ftype === "except" ? D.truth.hosp_A[0].h : undefined) }, output: m.composite ? "aggregate" : (["aggregate", "records", "linked"].includes(j.output) ? j.output : "aggregate") };
  }
  function templateMatch(text) {
    const t = text.toLowerCase(), has = (...w) => w.some((x) => t.includes(x));
    if (has("forecast", "next 10 days", "icu load", "plan supplies")) return clone(TEMPLATES.find((x) => x.id === "forecast").spec);
    const orgs = []; if (has("network a", "hospitals a", "hospital a")) orgs.push("d2"); if (has("network b", "hospitals b", "hospital b")) orgs.push("d3"); if (has("both networks", "two networks")) orgs.push("d2", "d3");
    if (has("laborator", "lab ")) orgs.push("d4");
    const output = has("list", "names", "identif", "records of") ? "records" : has("both", "also", "same patients", "link", "match") && has("patient") ? "linked" : "aggregate";
    const measure = has("death", "died", "mortality", "fatal", "deceased") ? "deaths" : has("length of stay", "los", "stay length", "how long", "duration") ? "los" : has("emergency", "note") ? "ed" : has("positive", "test") && output !== "linked" ? "positives" : has("trip", "mobility", "border", "travel", "commut") ? "trips" : has("ventilator", "stock", "warehouse", "supply", "equipment") ? "stock" : has("stay", "patient", "icu") ? "stays" : null;
    if (!measure) return null;
    const m = MEASURES[measure];
    const spec = { measure, stat: has("median") && m.stats.includes("median") ? "median" : m.stats[0], orgs: [...new Set(orgs)].filter((d) => m.orgs.includes(d) || output === "linked"), group: "none", filter: { type: "none" }, output };
    if (!spec.orgs.length) spec.orgs = output === "linked" ? ["d2", "d3"] : [m.orgs[0]];
    ["hospital", "unit", "county", "origin", "warehouse"].forEach((g) => { if (m.groups.includes(g) && has("by " + g, "per " + g, "each " + g)) spec.group = g; });
    if (measure === "stock") spec.group = "warehouse";
    if (has("older than 75", "over 75") && m.filters.includes("age75")) spec.filter = { type: "age75" };
    const hm = t.match(/hospital (\d+)/); if (hm && m.filters.includes("hospital")) spec.filter = { type: has("except", "excluding", "all but") ? "except" : "hospital", h: +hm[1] };
    return spec;
  }

