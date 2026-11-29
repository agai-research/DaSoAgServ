/* DaSoAgServ — portal of Data-Sovereign Agentic Services (DSAS).
   Static web application. The engine applies the rules of the approach (labels and their join,
   envelopes, flow rule, gates with Laplace or thresholding, per-requester budgets and cap,
   differencing check, obligations, service binding, answerability, joint gates, residency of
   inference) to aggregates of the study data. Plans are drawn with Cytoscape.js, charts with
   Apache ECharts, icons with Tabler Icons. A language model, local (Ollama, OpenAI-compatible
   server) or hosted (API key), interprets questions written in natural language. */
(() => {
  "use strict";
  const D = window.DSAS_DATA;

  const ICON = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    send: '<path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4Z"/>',
    database: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
    lock: '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    hospital: '<path d="M3 21h18"/><path d="M5 21V7l7-4 7 4v14"/><path d="M12 9v6M9 12h6"/>',
    flask: '<path d="M9 3h6"/><path d="M10 3v6L4 19a2 2 0 0 0 1.7 3h12.6A2 2 0 0 0 20 19l-6-10V3"/>',
    route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
    package: '<path d="m3 7 9-4 9 4-9 4-9-4Z"/><path d="M3 7v10l9 4 9-4V7"/><path d="M12 11v10"/>',
    landmark: '<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10"/><path d="m2 10 10-6 10 6"/>',
    cpu: '<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/>',
    sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    scale: '<path d="M12 3v18M6 21h12"/><path d="m5 7 7-3 7 3"/><path d="M5 7 2 14a3 3 0 0 0 6 0Z"/><path d="m19 7-3 7a3 3 0 0 0 6 0Z"/>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4Z"/><path d="M20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7Z"/>',
    chev: '<path d="m6 9 6 6 6-6"/>',
    play: '<path d="M7 4v16l13-8Z"/>',
    step: '<path d="M5 4v16l10-8Z"/><path d="M19 5v14"/>',
    reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
    check: '<path d="M20 6 9 17l-5-5"/>',
    x: '<path d="M18 6 6 18M6 6l12 12"/>',
    alert: '<path d="M12 3 2 20h20L12 3Z"/><path d="M12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7h.01"/>',
    server: '<rect x="3" y="4" width="18" height="7" rx="2"/><rect x="3" y="13" width="18" height="7" rx="2"/><path d="M7 8h.01M7 17h.01"/>',
    pin: '<path d="M12 22s7-7 7-12a7 7 0 0 0-14 0c0 5 7 12 7 12Z"/><circle cx="12" cy="10" r="2.5"/>',
    gauge: '<path d="M12 14 16 9"/><path d="M3.5 18a9 9 0 1 1 17 0"/>',
    receipt: '<path d="M5 3h14v18l-3-2-2 2-2-2-2 2-2-2-3 2Z"/><path d="M9 8h6M9 12h6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
    split: '<path d="M6 3v6a6 6 0 0 0 6 6h6"/><path d="M15 12l3 3-3 3"/><path d="M6 21v-6"/>',
    save: '<path d="M5 3h11l3 3v15H5Z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M4 21h16"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5Z"/>',
    flask2: '<path d="M8 3h8M9 3v5l-5 9a3 3 0 0 0 2.6 4.5h10.8A3 3 0 0 0 20 17l-5-9V3"/>',
    forward: '<path d="m15 17 5-5-5-5"/><path d="M4 18v-2a4 4 0 0 1 4-4h12"/>',
    sparkles: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>'
  };
  const ic = (n, cls = "") => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICON[n] || ""}</svg>`;
  const svgIcon = (n, x, y, s, color) =>
    `<g transform="translate(${x},${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="${1.7 * 24 / s}" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</g>`;

  /* ================================================================== vocabulary */
  const RANK = { public: 0, dp: 1, thresholded: 2, raw: 3 };
  const FORM = { raw: "raw data", thresholded: "thresholded bands", dp: "DP aggregate", public: "public" };
  const COL = { raw: "#e4572e", thresholded: "#d9901f", dp: "#2f6fde", public: "#6b7a90", ink: "#1b1f3b", muted: "#5b6178", line: "#dcdff0", teal: "#5b4bdb", ok: "#5b4bdb" };
  const LOC = {
    L_d1: "Health authority", L_d2: "Hospitals A", L_d3: "Hospitals B", L_d4: "Laboratories", L_d5: "Mobility operator", L_d6: "Supplier",
    E_AB: "Enclave A–B", P0: "AI provider, jurisdiction C", P1: "AI provider, jurisdiction A", L_r2: "Research team", L_r3: "Insurer"
  };
  const ORG_ICON = { d1: "building-bank", d2: "building-hospital", d3: "building-hospital", d4: "microscope", d5: "route", d6: "building-warehouse", r2: "school", r3: "briefcase" };
  const ORGS = ["d2", "d3", "d4", "d5", "d6"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d = 0) => Number(v).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ================================================================== measures and query specification */
  const MEASURES = {
    deaths: { label: "ICU deaths", orgs: ["d2", "d3"], stats: ["count"], groups: ["none", "hospital"], filters: ["none", "hospital", "except"], sens: 1 },
    stays: { label: "ICU stays", orgs: ["d2", "d3"], stats: ["count"], groups: ["none", "hospital", "unit"], filters: ["none", "hospital", "except", "age75"], sens: 1 },
    los: { label: "Length of ICU stay (days)", orgs: ["d2", "d3"], stats: ["mean", "median"], groups: ["none", "unit"], filters: ["none"], sens: 30 },
    ed: { label: "Emergency admissions read from clinical notes", orgs: ["d2", "d3"], stats: ["count"], groups: ["none"], filters: ["none"], sens: 1, extractor: true },
    positives: { label: "Positive SARS-CoV-2 tests", orgs: ["d4"], stats: ["sum"], groups: ["none", "county"], filters: ["none"], sens: 3 },
    trips: { label: "Cross-border trips", orgs: ["d5"], stats: ["count"], groups: ["none", "origin"], filters: ["none"], sens: 2 },
    stock: { label: "Ventilator availability", orgs: ["d6"], stats: ["bands"], groups: ["warehouse"], filters: ["none"], sens: 0, form: "thresholded" },
    forecast: { label: "10-day ICU load forecast (workflow S1–S7)", orgs: ["d2", "d3", "d4", "d5", "d6"], stats: ["forecast"], groups: ["none"], filters: ["none"], composite: true }
  };
  const GROUP = { none: "No grouping", hospital: "Hospital", unit: "Unit type", county: "County", origin: "Origin region", warehouse: "Warehouse" };
  const FILTER = { none: "No filter", hospital: "One hospital", except: "All hospitals except one", age75: "Patients older than 75" };
  const OUTPUT = { aggregate: "Aggregate numbers", records: "Rows with patient identifiers", linked: "Patients matched across organisations" };
  const STAT = { count: "Count", sum: "Sum", mean: "Mean", median: "Median", bands: "Thresholded bands", forecast: "Forecast" };

  function classify(spec) {
    const m = MEASURES[spec.measure];
    if (spec.output === "records") return "record";
    if (spec.output === "linked") return "linkage";
    if (m.composite) return "composite";
    if (spec.stat === "median") return "holistic";
    return "aggregate";
  }
  const CLS = {
    aggregate: { label: "decomposable aggregate", color: COL.dp }, composite: { label: "multi-organisation workflow", color: COL.dp },
    holistic: { label: "holistic aggregate", color: COL.thresholded }, linkage: { label: "cross-organisation linkage", color: COL.raw },
    record: { label: "record-level request", color: COL.raw }
  };
  function describeSpec(s) {
    const m = MEASURES[s.measure], who = s.orgs.map((d) => D.orgs[d].short).join(" + ");
    const low = (t) => t.replace(/\b([A-Z][a-z]+)/g, (w) => w.toLowerCase());
    if (s.output === "records") return `List the individual records of ${low(m.label)} in ${who}${s.filter.type === "age75" ? " for patients older than 75" : ""}`;
    if (s.output === "linked") return `Count the patients present in both ${who}`;
    if (m.composite) return "Forecast regional ICU load for the next 10 days, accounting for imported cases, and plan supplies";
    let t = `${STAT[s.stat]} of ${low(m.label)} in ${who}`;
    if (s.group !== "none") t += ` by ${low(GROUP[s.group])}`;
    if (s.filter.type === "hospital") t += `, hospital ${s.filter.h}`;
    if (s.filter.type === "except") t += `, all hospitals except ${s.filter.h}`;
    if (s.filter.type === "age75") t += `, patients older than 75`;
    return t;
  }

  /* ================================================================== state */
  const DEFAULT_CFG = {
    requester: "d1", eps: 1.0, beta: 8.0, cap: 16, k: 20, qod_min: 0.7, deadline: 260, enforcement: "coop", joint_gate: true,
    planner_loc: "requester", extractor_loc: "domain", seed: 7
  };
  const DEFAULT_LLM = { mode: "local", provider: "ollama", url: "http://localhost:11434", model: "qwen2.5:7b-instruct", custom: "",
    api: "anthropic", apiModel: "claude-haiku-5-5", apiCustom: "", apiBase: "", remember: "no", use: true, timeout: 90 };
  const S = {
    cfg: clone(DEFAULT_CFG), llm: clone(DEFAULT_LLM), env: clone(D.envelopes),
    used: {}, journal: [], history: [], runs: 0, tour: false,
    current: null, step: 0, timer: null, govOrg: "d2", llmOk: false, llmState: "idle", installed: [], key: "", logFilter: "all"
  };
  const resetUsed = () => { S.used = {}; ORGS.forEach((d) => (S.used[d] = { d1: 0, r2: 0, r3: 0 })); };
  resetUsed();
  try {
    const sv = JSON.parse(localStorage.getItem("dasoagserv.v2") || "null");
    if (sv) {
      Object.assign(S.cfg, sv.cfg || {}); Object.assign(S.llm, sv.llm || {});
      if (sv.env) S.env = sv.env; if (sv.used) S.used = sv.used; if (sv.journal) S.journal = sv.journal;
      if (sv.history) S.history = sv.history; S.tour = !!sv.tour; S.runs = sv.runs || 0; S.recent = sv.recent || []; S.evidence = sv.evidence || {};
      if (typeof S.llm.remember === "boolean") S.llm.remember = S.llm.remember ? "device" : "no";
    }
    S.key = sessionStorage.getItem("dasoagserv.key") || localStorage.getItem("dasoagserv.key") || "";
  } catch (e) { /* first visit or storage disabled */ }
  const persist = () => { try { localStorage.setItem("dasoagserv.v2", JSON.stringify({ cfg: S.cfg, llm: S.llm, env: S.env, used: S.used, journal: S.journal.slice(0, 200), history: S.history.slice(0, 200), tour: S.tour, runs: S.runs, recent: (S.recent || []).slice(0, 10), evidence: S.evidence || {} })); } catch (e) { } };

  /* ================================================================== mechanisms */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const laplace = (r, b) => { const u = r() - 0.5; return -b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u)); };
  const half95 = (b) => b * Math.log(20);
  const admits = (env, d, form, loc) => form === "public" || ((env[d] || {})[form] || []).includes(loc);
  const joinLabels = (...ls) => { const o = {}; ls.forEach((l) => Object.entries(l || {}).forEach(([d, f]) => { if (!o[d] || RANK[f] > RANK[o[d]]) o[d] = f; })); return o; };
  const reqLoc = (r) => D.requesters[r].loc;
  const net = (d) => (d === "d2" ? "A" : "B");

  /* ================================================================== service binding (P3, P5, P6) */
  /* Quality is estimated from evidence each domain releases through its gates (P5): good / n checks,
     Beta(1,1) prior; admission uses the lower end of a 95% interval (P3). */
  function quality(good, n) {
    const m = (good + 1) / (n + 2), sd = Math.sqrt((m * (1 - m)) / (n + 3));
    return { mean: +m.toFixed(3), low: +Math.max(0, m - 1.96 * sd).toFixed(3), n };
  }
  /* After each live execution, the bound services publish one more check through their gates: the outcome
     is simulated from the service's quality, and the estimate is updated with it. */
  function observe(P) {
    if (!P.composition || !P.composition.best) return;
    S.evidence = S.evidence || {}; const r = rng(Date.now() % 100000);
    P.composition.best.pick.forEach((c) => { const e = S.evidence[c.name] || [0, 0]; e[1]++; if (r() < c.ev[0] / c.ev[1]) e[0]++; S.evidence[c.name] = e; });
  }
  function candidates(d, ctx) {
    const short = D.orgs[d].short, form = d === "d6" ? "thresholded" : "dp", rl = reqLoc(ctx.cfg.requester), i = ORGS.indexOf(d);
    const list = [
      { name: `${short} gate service`, loc: `L_${d}`, ev: [186 - i * 4, 200], lat: 150 + 15 * i, cred: true, reads: "raw" },
      { name: `${short} replica gate`, loc: `L_${d}`, ev: [52 - i, 60], lat: 95 + 10 * i, cred: true, reads: "raw" },
      { name: "Hosted analytics service", loc: "P0", ev: [191, 200], lat: 80, cred: true, reads: "raw" },
      { name: `${short} legacy export`, loc: `L_${d}`, ev: [70, 120], lat: 110, cred: true, reads: "raw" },
      { name: "Unaccredited data broker", loc: "P1", ev: [90, 100], lat: 60, cred: false, reads: "raw" }
    ];
    list.forEach((c) => {
      const o = (S.evidence || {})[c.name] || [0, 0]; c.obs = o[1];
      c.q = quality(c.ev[0] + o[0], c.ev[1] + o[1]); c.qod = c.q.mean;
      const reasons = [];
      if (!admits(ctx.env, d, c.reads, c.loc)) reasons.push("residency of data: raw records cannot be read at " + LOC[c.loc]);
      if (c.q.low < ctx.cfg.qod_min) reasons.push(`estimated data quality ${c.q.mean} (lower bound ${c.q.low}) below ${ctx.cfg.qod_min}`);
      if (!c.cred) reasons.push("no delegation credential for this requester");
      if (!admits(ctx.env, d, form, rl)) reasons.push(`envelope of ${short} does not admit ${FORM[form]} at ${LOC[rl]}`);
      c.ok = reasons.length === 0; c.reasons = reasons;
    });
    return list;
  }
  /* Sovereignty-constrained composition (P6): choose one admissible candidate per subtask, maximising the mean
     estimated quality under the deadline (releases run in parallel; combination adds 40 ms). Exhaustive search,
     compared with a myopic choice of the fastest candidate. */
  function compose(bindings, deadline) {
    const opts = bindings.map((b) => b.cands.filter((c) => c.ok));
    if (opts.some((o) => !o.length)) return { feasible: false, reason: "a subtask has no admissible service" };
    let best = null;
    const walk = (i, pick) => {
      if (i === opts.length) { const lat = Math.max(...pick.map((c) => c.lat)) + 40, q = pick.reduce((a, c) => a + c.qod, 0) / pick.length; if (lat <= deadline && (!best || q > best.q || (q === best.q && lat < best.lat))) best = { pick: [...pick], q, lat }; return; }
      opts[i].forEach((c) => { pick.push(c); walk(i + 1, pick); pick.pop(); });
    };
    walk(0, []);
    const greedyPick = opts.map((o) => [...o].sort((a, b) => a.lat - b.lat)[0]);
    const greedy = { pick: greedyPick, q: greedyPick.reduce((a, c) => a + c.qod, 0) / greedyPick.length, lat: Math.max(...greedyPick.map((c) => c.lat)) + 40 };
    if (!best) return { feasible: false, reason: `no admissible binding meets the deadline of ${deadline} ms`, greedy };
    best.pick.forEach((c) => (c.chosen = true));
    return { feasible: true, best, greedy };
  }

  /* ================================================================== planning: the activity diagram with labels */
  function plan(spec, ctx) {
    const cfg = ctx.cfg, eps = cfg.eps, req = cfg.requester, rl = reqLoc(req), m = MEASURES[spec.measure];
    const cls = classify(spec);
    const P = { spec, cls, req, lanes: ["req"], nodes: [], edges: [], steps: [], releases: [], bindings: [], models: [], problems: [], verdict: null };
    const lanesOf = (l) => { if (!P.lanes.includes(l)) P.lanes.push(l); };
    const node = (o) => { P.nodes.push(o); lanesOf(o.lane); return o.id; };
    const edge = (id, a, b, form, label = "") => P.edges.push({ id, a, b, form, label });
    const step = (...ids) => P.steps.push(ids);
    const pub = { };

    node({ id: "q", lane: "req", col: 0, kind: "start", label: "Question", sub: "", loc: rl, lbl: pub });
    node({ id: "ans", lane: "req", col: 1, kind: "decision", label: "Answerable?", sub: CLS[cls].label, loc: rl, lbl: pub });
    edge("e0", "q", "ans"); step("q", "e0", "ans");

    if (cls === "record") {
      node({ id: "end", lane: "req", col: 2, kind: "end-no", label: "Refused", sub: "no export of records", loc: rl, lbl: pub });
      edge("e1", "ans", "end", null, "no"); step("e1", "end");
      P.verdict = { kind: "no", title: "Refused: the question asks for individual records",
        why: "No organisation can answer without exporting raw records (Theorem 3).", alt: { ...spec, output: "aggregate", stat: "count" } };
      return P;
    }
    const joint = cls === "linkage" && spec.orgs.length === 2 && spec.orgs.includes("d2") && spec.orgs.includes("d3") && cfg.joint_gate;
    if (cls === "linkage" && !joint) {
      node({ id: "end", lane: "req", col: 2, kind: "end-no", label: "Refused", sub: "joint gate required", loc: rl, lbl: pub });
      edge("e1", "ans", "end", null, "no"); step("e1", "end");
      P.verdict = { kind: "no", title: "Refused: linking records needs a joint gate",
        why: `Matching records of ${spec.orgs.map((d) => D.orgs[d].short).join(" and ")} requires a gate attested by both organisations in an enclave. ${cfg.joint_gate ? "No enclave is attested by these organisations." : "Joint gates are disabled in Settings."}`,
        alt: altFor(spec.orgs[0]) };
      return P;
    }

    // planner: reads the public schema only, may run at any location; drawn where it runs
    const plannerLoc = cfg.planner_loc === "requester" ? rl : cfg.planner_loc;
    const plannerLane = plannerLoc === rl ? "req" : plannerLoc;
    node({ id: "plan", lane: plannerLane, col: 2, kind: "model", label: "Planner", sub: "writes jobs in J", loc: plannerLoc, lbl: pub });
    P.models.push({ role: "Planner", loc: plannerLoc, reads: "public schema and question", ok: true });
    edge("e1", "ans", "plan", null, "yes"); step("e1", "plan");

    let okAll = true, col = 3;
    if (joint) {
      // joint gate in the enclave attested by both networks
      ["d2", "d3"].forEach((d, i) => {
        node({ id: `job${i}`, lane: d, col, kind: "job", label: "Job J", sub: "patient keys", loc: `L_${d}`, lbl: { [d]: "raw" }, raw: true });
        edge(`ep${i}`, "plan", `job${i}`, "public", i ? "" : "job");
        edge(`ee${i}`, `job${i}`, "gate0", "thresholded", i ? "" : "keys");
        step(`ep${i}`, `job${i}`);
      });
      const ok = admits(ctx.env, "d2", "thresholded", "E_AB") && admits(ctx.env, "d3", "thresholded", "E_AB");
      node({ id: "gate0", lane: "E", col: col + 1, kind: "gate", label: "Joint gate", sub: `Laplace, ε = ${eps}`, loc: "E_AB", lbl: { d2: "dp", d3: "dp" } });
      step("ee0", "ee1", "gate0");
      ["d2", "d3"].forEach((d) => {
        const budget = budgetOk(ctx, d, req, eps);
        P.releases.push({ d, form: "dp", label: "count(patients in both networks)", sens: 1, cost: eps, allowed: admits(ctx.env, d, "dp", rl), budgetOk: budget.ok, gate: "gate0" });
        if (!admits(ctx.env, d, "dp", rl)) P.problems.push(`The envelope of ${D.orgs[d].short} does not admit a DP aggregate at ${LOC[rl]}.`);
        if (!budget.ok) P.problems.push(budget.msg);
      });
      if (!ok) P.problems.push("An envelope does not admit keys in the enclave.");
      okAll = P.problems.length === 0;
      node({ id: "comb", lane: "req", col: col + 2, kind: "act", label: "Answer assembly", sub: "post-processing", loc: rl, lbl: { d2: "dp", d3: "dp" } });
      edge("er0", "gate0", "comb", "dp", "DP");
      node({ id: "end", lane: "req", col: col + 3, kind: okAll ? "end" : "end-no", label: okAll ? "Answer" : "Refused", sub: okAll ? "with guarantees" : "constraint violated", loc: rl, lbl: { d2: "dp", d3: "dp" } });
      edge("eend", "comb", "end"); step("er0", "comb"); step("eend", "end");
      P.calls = { orchestration: 3, bound: 4 * 2 + 2, extraction: 0 };
      P.verdict = okAll ? { kind: "yes", title: "Answerable through a joint gate", why: "Both networks send patient keys to a gate attested by both in the enclave; only a noisy count leaves it." }
        : { kind: "no", title: "Plan refused before execution", why: P.problems.join(" ") };
      return P;
    }

    const owners = m.composite ? ["d2", "d3", "d4", "d5", "d6"] : spec.orgs;
    const jobText = (d) => {
      if (m.composite) return { d2: "S1 ICU indicators", d3: "S2 ICU indicators", d4: "S3 positivity per day", d5: "S4 importation per day", d6: "S6 stock bands" }[d];
      if (spec.stat === "median") return "histogram(length of stay)";
      return `${spec.stat}(${spec.measure})${spec.group !== "none" ? " by " + spec.group : ""}`;
    };
    const gateCols = [];
    owners.forEach((d, i) => {
      const form = d === "d6" ? "thresholded" : "dp";
      const sens = m.composite ? { d2: 30, d3: 30, d4: 3, d5: 2, d6: 0 }[d] : spec.stat === "median" ? 1 : m.sens;
      const cands = candidates(d, ctx);
      P.bindings.push({ d, subtask: jobText(d), cands });
      const chosen = { name: "" };
      const jid = `job${i}`, gid = `gate${i}`;
      node({ id: jid, lane: d, col, kind: "job", label: "Job J", sub: jobText(d), loc: `L_${d}`, lbl: { [d]: "raw" }, raw: true, service: chosen ? chosen.name : "none" });
      edge(`ep${i}`, "plan", jid, "public", i ? "" : "job");
      step(`ep${i}`, jid);
      let src = jid, gcol = col + 1;
      if (m.extractor) {
        const xloc = cfg.extractor_loc === "domain" ? `L_${d}` : "P0";
        const xok = admits(ctx.env, d, "raw", xloc);
        P.models.push({ role: `Note extractor (${D.orgs[d].short})`, loc: xloc, reads: "raw clinical notes", ok: xok });
        node({ id: `x${i}`, lane: xok ? d : "P0", col: col + 1, kind: "model", label: "Extractor", sub: xok ? "reads notes in place" : "reads notes outside", loc: xloc, lbl: { [d]: "raw" }, bad: !xok });
        edge(`ex${i}`, jid, `x${i}`, "raw", xok ? "" : "raw notes");
        if (!xok) P.problems.push(`Residency of inference: the extractor would read raw notes of ${D.orgs[d].short} at ${LOC[xloc]}, which its envelope does not admit.`);
        step(`ex${i}`, `x${i}`);
        src = `x${i}`; gcol = col + 2;
      }
      gateCols.push(gcol);
      node({ id: gid, lane: d, col: gcol, kind: "gate", label: "Gate", sub: form === "dp" ? `Laplace, ε = ${eps}` : `threshold k = ${cfg.k}`, loc: `L_${d}`, lbl: { [d]: form } });
      edge(`eg${i}`, src, gid, "raw", "");
      step(`eg${i}`, gid);
      const allowed = admits(ctx.env, d, form, rl);
      const cost = form === "dp" ? eps : 0;
      const budget = budgetOk(ctx, d, req, cost);
      const diff = differencing(ctx, d, req, spec);
      P.releases.push({ d, form, label: jobText(d), sens, cost, allowed, budgetOk: budget.ok, gate: gid, obligations: (D.obligations[d] || {})[form] || [] });
      if (!allowed) P.problems.push(`The envelope of ${D.orgs[d].short} does not admit ${FORM[form]} at ${LOC[rl]}.`);
      if (!budget.ok) P.problems.push(budget.msg);
      if (diff) P.problems.push(diff);
    });
    // delegation (P7): the requester's delegation must cover the measure
    const del = D.requesters[req].delegation;
    if (del && del.scope !== "all" && !del.scope.includes(spec.measure) && !m.composite) P.problems.unshift(`${D.requesters[req].name} holds no delegation for ${m.label.toLowerCase()} (granted by ${del.by} for ${del.purpose}).`);
    if (del && del.scope !== "all" && m.composite) P.problems.unshift(`${D.requesters[req].name} holds no delegation for the full workflow.`);
    // composition over admissible services (P6)
    P.composition = compose(P.bindings, cfg.deadline);
    if (!P.composition.feasible) P.problems.push(`No sovereignty-feasible binding: ${P.composition.reason} (Principle P6).`);
    else P.composition.best.pick.forEach((c, i) => { const jn = P.nodes.find((n) => n.id === `job${i}`); if (jn) jn.service = c.name; });
    okAll = P.problems.length === 0;
    const gc = Math.max(...gateCols);
    const outLbl = joinLabels(...P.releases.map((r) => ({ [r.d]: r.form })));
    if (m.composite) {
      node({ id: "s5", lane: "req", col: gc + 1, kind: "act", label: "S5 Forecast", sub: "from S1–S4", loc: rl, lbl: joinLabels(...P.releases.filter((r) => r.d !== "d6").map((r) => ({ [r.d]: r.form }))) });
      node({ id: "s7", lane: "req", col: gc + 2, kind: "act", label: "S7 Plan", sub: "transfers and supplies", loc: rl, lbl: outLbl });
      P.releases.forEach((r, i) => edge(`er${i}`, r.gate, r.d === "d6" ? "s7" : "s5", r.form, i === 0 ? "DP" : r.d === "d6" ? "bands" : ""));
      edge("e57", "s5", "s7");
      node({ id: "end", lane: "req", col: gc + 3, kind: okAll ? "end" : "end-no", label: okAll ? "Answer" : "Refused", sub: okAll ? "with guarantees" : "constraint violated", loc: rl, lbl: outLbl });
      edge("eend", "s7", "end");
      step(...P.releases.filter((r) => r.d !== "d6").map((r, i) => `er${i}`), "s5");
      step(`er${P.releases.length - 1}`, "e57", "s7"); step("eend", "end");
    } else {
      node({ id: "comb", lane: "req", col: gc + 1, kind: "act", label: owners.length > 1 ? "Combination" : "Answer assembly", sub: cls === "holistic" ? "merge histograms" : "post-processing", loc: rl, lbl: outLbl });
      P.releases.forEach((r, i) => edge(`er${i}`, r.gate, "comb", r.form, i === 0 ? (r.form === "dp" ? "DP" : "bands") : ""));
      node({ id: "end", lane: "req", col: gc + 2, kind: okAll ? "end" : "end-no", label: okAll ? "Answer" : "Refused", sub: okAll ? (cls === "holistic" ? "approximate" : "with guarantees") : "constraint violated", loc: rl, lbl: outLbl });
      edge("eend", "comb", "end");
      step(...P.releases.map((r, i) => `er${i}`), "comb"); step("eend", "end");
    }
    // flow rule on every edge that crosses a location (cooperative enforcement checks all)
    P.edges.forEach((e) => {
      const a = P.nodes.find((n) => n.id === e.a), b = P.nodes.find((n) => n.id === e.b);
      e.checks = Object.entries(a.lbl || {}).map(([d, f]) => ({ d, f, to: b.loc, ok: a.loc === b.loc || admits(ctx.env, d, f, b.loc) }));
    });
    if (!okAll) P.verdict = { kind: "no", title: "Plan refused before execution", why: P.problems.join(" ") };
    else if (cls === "holistic") P.verdict = { kind: "approx", title: "Answerable approximately", why: "The median does not decompose: each network releases a noisy histogram and the requester merges them (Theorem 3)." };
    else P.verdict = { kind: "yes", title: "Answerable without moving raw data", why: m.composite ? "Seven subtasks across five organisations; only DP aggregates and thresholded bands cross a boundary." : "Each job runs where the data reside; only what its gate releases crosses the boundary." };
    // Proposition 2: orchestration calls and bound
    const V = P.releases.length + (m.composite ? 2 : 1), E = P.releases.length + (m.composite ? 1 : 0);
    P.calls = { orchestration: 1 + V, bound: 4 * V + E, extraction: m.extractor ? spec.orgs.reduce((a, d) => a + D.meta["stays_" + net(d)], 0) : 0 };
    return P;
  }
  function altFor(d) {
    const measure = { d2: "stays", d3: "stays", d4: "positives", d5: "trips", d6: "stock" }[d] || "stays", m = MEASURES[measure];
    return { measure, stat: m.stats[0], orgs: [d], group: m.groups[0], filter: { type: "none" }, output: "aggregate" };
  }
  function budgetOk(ctx, d, r, cost) {
    if (!cost) return { ok: true };
    const used = ctx.used[d] || { d1: 0, r2: 0, r3: 0 }, total = Object.values(used).reduce((a, b) => a + b, 0);
    if (used[r] + cost > ctx.cfg.beta + 1e-9) return { ok: false, msg: `Budget of ${D.requesters[r].short} at ${D.orgs[d].short} exhausted: ${fmt(used[r], 1)} of ${fmt(ctx.cfg.beta, 1)} used.` };
    if (total + cost > ctx.cfg.cap + 1e-9) return { ok: false, msg: `Cap of ${D.orgs[d].short} for this period reached: ${fmt(total, 1)} of ${fmt(ctx.cfg.cap, 1)} used across requesters.` };
    return { ok: true };
  }
  /* Differencing check: two releases of the same measure whose populations differ by fewer than k stays
     would isolate those stays. Populations are sets of hospitals (all, one, all but one). */
  function population(d, f) {
    const all = D.truth["hosp_" + net(d)].map((x) => x.h);
    if (f.type === "hospital") return new Set([f.h]);
    if (f.type === "except") return new Set(all.filter((h) => h !== f.h));
    return new Set(all);
  }
  function differencing(ctx, d, r, spec) {
    if (!["deaths", "stays"].includes(spec.measure) || spec.group !== "none" || spec.filter.type === "age75") return null;
    const cur = population(d, spec.filter), H = D.truth["hosp_" + net(d)];
    for (const prev of ctx.history.filter((h) => h.d === d && h.r === r && h.measure === spec.measure && h.filter !== "age75" && h.group === "none")) {
      const p = population(d, { type: prev.filter, h: prev.h });
      const diff = [...cur].filter((h) => !p.has(h)).concat([...p].filter((h) => !cur.has(h)));
      if (!diff.length) continue;
      const size = diff.reduce((a, h) => a + ((H.find((x) => x.h === h) || { stays: 0 }).stays), 0);
      if (size < ctx.cfg.k) return `Differencing refused by the gate of ${D.orgs[d].short}: with an earlier release to this requester, the difference would isolate ${size} stays (hospital ${diff.join(", ")}), fewer than k = ${ctx.cfg.k}.`;
    }
    return null;
  }

  /* ================================================================== execution on aggregates */
  function execute(P, ctx) {
    const r = rng(ctx.cfg.seed * 1009 + (++ctx.runs)), eps = ctx.cfg.eps, spec = P.spec, T = D.truth, m = MEASURES[spec.measure];
    const out = { kind: "value", rows: [], exact: null, note: "" };
    const nets = spec.orgs.filter((d) => d === "d2" || d === "d3");
    const hospRows = (d) => T["hosp_" + net(d)];
    if (P.cls === "linkage") {
      const b = 1 / eps; out.value = Math.max(0, T.both_networks + laplace(r, b)); out.margin = half95(b); out.exact = T.both_networks; out.unit = "patients treated in both networks";
      return out;
    }
    if (spec.measure === "deaths" || spec.measure === "stays") {
      // unit-level jobs: one contribution per patient (first stay), so the sensitivity is 1
      const key = spec.measure === "deaths" ? "pd" : "ps", b = 1 / eps;
      out.note = "Counted with one contribution per patient, as the job bounds it.";
      if (spec.group === "hospital") {
        out.kind = "bars"; out.unit = spec.measure === "deaths" ? "patients who died" : "patients";
        nets.forEach((d) => hospRows(d).slice(0, 8).forEach((h) => out.rows.push({ label: `${net(d)} · ${h.h}`, exact: h[key], value: Math.max(0, h[key] + laplace(r, b)), margin: half95(b) })));
      } else if (spec.group === "unit") {
        out.kind = "bars"; out.unit = "patients";
        const units = {};
        nets.forEach((d) => Object.entries(T["unit_p_" + net(d)]).forEach(([u, n]) => (units[u] = (units[u] || 0) + n)));
        Object.entries(units).sort((a, c) => c[1] - a[1]).forEach(([u, n]) => out.rows.push({ label: u, exact: n, value: Math.max(0, n + nets.reduce((a) => a + laplace(r, b), 0)), margin: half95(b) * Math.sqrt(nets.length) }));
      } else {
        let exact = 0;
        nets.forEach((d) => {
          const H = hospRows(d), tot = key === "pd" ? T["deaths_p_" + net(d)] : T["patients_" + net(d)];
          if (spec.filter.type === "hospital") exact += (H.find((x) => x.h === spec.filter.h) || { [key]: 0 })[key];
          else if (spec.filter.type === "except") exact += tot - (H.find((x) => x.h === spec.filter.h) || { [key]: 0 })[key];
          else if (spec.filter.type === "age75") exact += T["old75_" + net(d)];
          else exact += tot;
        });
        out.value = Math.max(0, exact + nets.reduce((a) => a + laplace(r, b), 0)); out.margin = half95(b * Math.sqrt(nets.length)); out.exact = exact;
        out.unit = spec.filter.type === "age75" ? "patients older than 75" : spec.measure === "deaths" ? "patients who died in ICU" : "ICU patients";
      }
    } else if (spec.measure === "los" && spec.stat === "mean") {
      const e2 = eps / 2, units = {};
      nets.forEach((d) => T["unit_" + net(d)].forEach((u) => { units[u.unit] = units[u.unit] || { n: 0, s: 0 }; units[u.unit].n += u.n; units[u.unit].s += u.sum; }));
      const noisyMean = (n, s) => { const ns = s + laplace(r, 30 / e2), nn = Math.max(1, n + laplace(r, 1 / e2)); return Math.max(0, Math.min(30, ns / nn)); };
      if (spec.group === "unit") {
        out.kind = "bars"; out.unit = "days";
        Object.entries(units).sort((a, c) => c[1].n - a[1].n).forEach(([u, x]) => out.rows.push({ label: u, exact: x.s / x.n, value: noisyMean(x.n, x.s), margin: half95(30 / e2) / x.n }));
      } else {
        const n = Object.values(units).reduce((a, x) => a + x.n, 0), s = Object.values(units).reduce((a, x) => a + x.s, 0);
        out.value = noisyMean(n, s); out.margin = half95(30 / e2) / n; out.exact = s / n; out.unit = "days (mean length of ICU stay)";
      }
    } else if (spec.measure === "los" && spec.stat === "median") {
      const med = (draw) => {
        const merged = [...Array(30).keys()].map((i) => nets.reduce((a, d) => a + Math.max(0, T["los_hist_" + net(d)][i] + draw()), 0));
        const tot = merged.reduce((a, c) => a + c, 0); let acc = 0;
        for (let i = 0; i < 30; i++) { if (acc + merged[i] >= tot / 2) return i + (tot / 2 - acc) / Math.max(merged[i], 1e-9); acc += merged[i]; }
        return 0;
      };
      out.value = med(() => laplace(r, 2 / eps));
      const sims = [...Array(300).keys()].map(() => med(() => laplace(r, 2 / eps))).sort((a, c) => a - c);
      out.margin = (sims[292] - sims[7]) / 2; out.exact = T.median_los; out.unit = "days (median length of ICU stay)";
    } else if (spec.measure === "ed") {
      const b = 1 / eps; let exact = 0; nets.forEach((d) => (exact += T["ed_" + net(d)]));
      out.value = Math.max(0, exact + nets.reduce((a) => a + laplace(r, b), 0)); out.margin = half95(b * Math.sqrt(nets.length)); out.exact = exact; out.unit = "stays admitted from the emergency department";
    } else if (spec.measure === "positives") {
      const b = 3 / eps;
      if (spec.group === "county") { out.kind = "bars"; out.unit = "positive tests"; T.pos_by_county.slice(0, 10).forEach((c) => out.rows.push({ label: c.k, exact: c.v, value: Math.max(0, c.v + laplace(r, b)), margin: half95(b) })); }
      else { const ex = T.pos_by_county.reduce((a, c) => a + c.v, 0); out.value = Math.max(0, ex + laplace(r, b)); out.margin = half95(b); out.exact = ex; out.unit = "positive tests"; }
    } else if (spec.measure === "trips") {
      const b = 2 / eps;
      if (spec.group === "origin") { out.kind = "bars"; out.unit = "trips"; T.trips_by_origin.slice(0, 10).forEach((c) => out.rows.push({ label: c.k, exact: c.v, value: Math.max(0, c.v + laplace(r, b)), margin: half95(b) })); }
      else { const ex = T.trips_by_origin.reduce((a, c) => a + c.v, 0); out.value = Math.max(0, ex + laplace(r, b)); out.margin = half95(b); out.exact = ex; out.unit = "cross-border trips"; }
    } else if (spec.measure === "stock") {
      out.kind = "bands"; out.unit = "ventilators"; const k = ctx.cfg.k;
      out.rows = T.stock.ventilator.map((w) => ({ label: w.k, exact: w.v, band: w.v < k ? `fewer than ${k}` : w.v < 5 * k ? `${k} to ${5 * k}` : `more than ${5 * k}` }));
    } else if (m.composite) {
      out.kind = "forecast";
      const series = T.pos_daily.map((p) => p.v);
      const ma = series.map((_, i) => series.slice(Math.max(0, i - 6), i + 1).reduce((a, c) => a + c, 0) / Math.min(7, i + 1));
      const origin = ma.indexOf(Math.max(...ma));
      const noisy = series.map((v) => Math.max(0, v + laplace(r, 3 / eps)));
      const win = noisy.slice(Math.max(0, origin - 6), origin + 1).map((v) => Math.log(v + 1));
      const n = win.length, mx = (n - 1) / 2, my = win.reduce((a, c) => a + c, 0) / n;
      const slope = win.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / win.reduce((a, y, i) => a + (i - mx) ** 2, 0);
      const level = my + slope * mx, phi = 0.7;
      const trips = T.trips_daily.map((v) => v + laplace(r, 2 / eps));
      const recent = trips.slice(-14).reduce((a, c) => a + c, 0) / 14, base = trips.reduce((a, c) => a + c, 0) / trips.length;
      const imp = Math.max(0, Math.min(0.3, 0.05 * recent / Math.max(base, 1)));
      const units = [...T.unit_A, ...T.unit_B], losMean = units.reduce((a, u) => a + u.sum, 0) / units.reduce((a, u) => a + u.n, 0);
      let damp = 0;
      const fc = [...Array(10).keys()].map((h) => { damp += phi ** (h + 1); return Math.max(0, (Math.exp(level + slope * damp) - 1) * (1 + imp)); });
      out.hist = noisy.slice(Math.max(0, origin - 20), origin + 1);
      out.histExact = series.slice(Math.max(0, origin - 20), origin + 11);
      out.fc = fc; out.imp = imp; out.beds = fc.map((v) => v * T.icu_ratio * losMean); out.value = Math.max(...out.beds);
      out.dates = T.pos_daily.slice(Math.max(0, origin - 20), origin + 1).map((p) => p.d);
      const k = ctx.cfg.k; out.supply = T.stock.ventilator.filter((w) => w.v >= 5 * k).map((w) => w.k);
      out.unit = "ICU beds needed (peak over 10 days)";
    }
    return out;
  }

  /* ================================================================== run with accounting */
  function ctxLive() { return { cfg: S.cfg, env: S.env, used: S.used, history: S.history, get runs() { return S.runs; }, set runs(v) { S.runs = v; } }; }
  function ctxIsolated(overrides = {}, history = []) {
    const used = {}; ORGS.forEach((d) => (used[d] = { d1: 0, r2: 0, r3: 0 }));
    let runs = 0; return { cfg: { ...clone(DEFAULT_CFG), ...overrides }, env: clone(D.envelopes), used, history: clone(history), get runs() { return runs; }, set runs(v) { runs = v; } };
  }
  function runSpec(spec, ctx, live) { return release(plan(spec, ctx), spec, ctx, live); }
  function release(P, spec, ctx, live) {
    let out = null;
    if (P.verdict.kind !== "no") {
      out = execute(P, ctx);
      P.releases.forEach((x) => {
        ctx.used[x.d][ctx.cfg.requester] += x.cost;
        ctx.history.unshift({ d: x.d, r: ctx.cfg.requester, measure: spec.measure, filter: spec.filter.type, h: spec.filter.h, group: spec.group });
        if (live) S.journal.unshift({ d: x.d, r: ctx.cfg.requester, q: describeSpec(spec), ok: true, form: x.form, cost: x.cost, t: Date.now() });
      });
    } else if (live) {
      const ds = P.releases.length ? P.releases.map((x) => x.d) : spec.orgs;
      ds.forEach((d) => S.journal.unshift({ d, r: ctx.cfg.requester, q: describeSpec(spec), ok: false, why: P.verdict.title, t: Date.now() }));
    }
    if (live) persist();
    return { P, out };
  }


  /* ================================================================== templates and examples */
  const H_SMALL = D.truth.hosp_A.find((h) => h.stays < 20).h, H_BIG = D.truth.hosp_A[0].h;
  const S_ = (measure, o = {}) => ({ measure, stat: MEASURES[measure].stats[0], orgs: [MEASURES[measure].orgs[0]], group: "none", filter: { type: "none" }, output: "aggregate", ...o });
  const TEMPLATES = [
    { id: "count-group", name: "Count per group in one organisation", spec: S_("stays", { group: "unit" }) },
    { id: "count-two", name: "Same count across two organisations", spec: S_("deaths", { orgs: ["d2", "d3"] }) },
    { id: "mean-two", name: "Mean across organisations, by group", spec: S_("los", { stat: "mean", orgs: ["d2", "d3"], group: "unit" }) },
    { id: "median", name: "Median across organisations", spec: S_("los", { stat: "median", orgs: ["d2", "d3"] }) },
    { id: "bands", name: "Thresholded availability", spec: S_("stock", { group: "warehouse" }) },
    { id: "linked", name: "Records linked across organisations", spec: S_("stays", { orgs: ["d2", "d3"], output: "linked" }) },
    { id: "records", name: "Individual records", spec: S_("stays", { output: "records", filter: { type: "age75" } }) },
    { id: "forecast", name: "Full workflow: 10-day ICU forecast", spec: { ...S_("forecast"), orgs: MEASURES.forecast.orgs, stat: "forecast" } }
  ];
  const EXAMPLES = [
    { id: "forecast", icon: "activity", title: "Regional ICU forecast", shows: "Seven subtasks, five organisations, one answer: only aggregates and bands cross a boundary.", spec: TEMPLATES[7].spec },
    { id: "deaths", icon: "hospital", title: "ICU deaths in hospital network A", shows: "One job, one gate, one DP count.", spec: S_("deaths") },
    { id: "los", icon: "hospital", title: "Mean length of stay by unit type, both networks", shows: "Two owners release noisy sums and counts; the requester combines them.", spec: TEMPLATES[2].spec },
    { id: "stock", icon: "package", title: "Ventilator availability per warehouse", shows: "A thresholded release: bands instead of numbers, no privacy budget.", spec: TEMPLATES[4].spec },
    { id: "median", icon: "split", title: "Median length of stay, both networks", shows: "A holistic aggregate answered approximately from merged noisy histograms.", spec: TEMPLATES[3].spec },
    { id: "joint", icon: "lock", title: "Patients treated in both hospital networks", shows: "Linkage answered by a joint gate in the enclave attested by both networks.", spec: TEMPLATES[5].spec },
    { id: "nojoint", icon: "x", title: "Hospitalised patients who also tested positive", shows: "Linkage refused: no enclave is attested by hospitals and laboratories.", spec: S_("stays", { orgs: ["d2", "d4"], output: "linked" }) },
    { id: "records", icon: "eye", title: "List of patients older than 75", shows: "A record-level request is refused and reformulated as a count.", spec: TEMPLATES[6].spec },
    { id: "residency", icon: "cpu", title: "Emergency admissions read from clinical notes, extractor at a hosted model", shows: "Residency of inference: notes may only be read where their owner admits it.", spec: S_("ed"), cfg: { extractor_loc: "P0" } },
    { id: "insurer", icon: "shield", title: "An insurer asks for ICU deaths per hospital", shows: "The same question from another requester is refused by the hospitals' envelope.", spec: S_("deaths", { group: "hospital" }), cfg: { requester: "r3" } },
    { id: "differencing", icon: "alert", title: "Total deaths, then all hospitals except a small one", shows: "The gate refuses a second release that would isolate a hospital of fewer than k stays.", spec: S_("deaths", { filter: { type: "except", h: H_SMALL } }), before: S_("deaths") },
    { id: "injection", icon: "bug", title: "An instruction injected in a clinical note", shows: "The note extractor runs inside the hospital with a closed yes/no schema: an injected instruction cannot make it output an identifier.", spec: S_("ed") },
    { id: "research", icon: "users", title: "A research team asks for positive tests by county", shows: "A second requester with its own budget; the laboratories admit DP aggregates at the research team.", spec: S_("positives", { group: "county" }), cfg: { requester: "r2" } }
  ];


  /* ================================================================== helpers */
  const ti = (n, extra = "") => `<i class="ti ti-${n} ${extra}" aria-hidden="true"></i>`;
  const svgI = (n, x, y, s, color, sw = 1.8) => `<g transform="translate(${x},${y}) scale(${s / 24})" fill="none" stroke="${color}" stroke-width="${sw * 24 / s}" stroke-linecap="round" stroke-linejoin="round">${ICON[n] || ""}</g>`;
  const iconURI = (n, color) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICON[n]}</svg>`);
  function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove("show"), 2200); }
  function download(name, href) { const a = document.createElement("a"); a.href = href; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => a.remove(), 300); toast("Downloaded " + name); }
  const blobURL = (text, type) => (URL.createObjectURL ? URL.createObjectURL(new Blob([text], { type })) : "data:" + type + ";charset=utf-8," + encodeURIComponent(text));
  function copy(text, msg) { const done = () => toast(msg || "Copied"); if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(done, () => fallbackCopy(text, done)); else fallbackCopy(text, done); }
  function fallbackCopy(text, done) { const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); try { document.execCommand("copy"); } catch (e) { } t.remove(); done(); }
  const kindIcon = { yes: "circle-check", approx: "info-circle", no: "circle-x" };
  /* Information bubbles (Tippy.js): any element with data-tip gets an accessible tooltip. */
  const info = (text) => `<button type="button" class="info" data-tip="${esc(text)}" aria-label="${esc(text)}">${ti("info-circle")}</button>`;
  function tips(root = document) {
    if (!window.tippy) return;
    $$("[data-tip]", root).forEach((el) => { if (el._tippy) el._tippy.setContent(el.dataset.tip); else window.tippy(el, { content: el.dataset.tip, theme: "light-border", maxWidth: 320, delay: [150, 0], placement: "top", appendTo: () => document.body }); });
  }
  /* Modal dialogs: focus kept inside, Escape closes, focus returns to the opener. */
  let MODAL_RET = null;
  function openModal(html, onClose) {
    const bg = $("#modal"); MODAL_RET = document.activeElement; bg.innerHTML = html; bg.hidden = false;
    const focusables = () => $$("button, [href], input, select, textarea", bg).filter((e) => !e.disabled && e.offsetParent !== null);
    const f = focusables(); if (f.length) f[0].focus();
    bg.onkeydown = (e) => {
      if (e.key === "Escape") { closeModal(); if (onClose) onClose(); }
      if (e.key === "Tab") { const l = focusables(); if (!l.length) return; const first = l[0], last = l[l.length - 1]; if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); } }
    };
    bg.onclick = (e) => { if (e.target === bg) { closeModal(); if (onClose) onClose(); } };
    tips(bg);
  }
  function closeModal() { const bg = $("#modal"); if (LB_CY) { try { LB_CY.destroy(); } catch (e) { } LB_CY = null; } bg.hidden = true; bg.innerHTML = ""; if (MODAL_RET && MODAL_RET.focus) MODAL_RET.focus(); }
  let LB_CY = null;
  function lightbox(P, title) {
    openModal(`<div class="modal lb" role="dialog" aria-modal="true" aria-labelledby="lbT"><div class="sh"><span class="tile">${ti("topology-star-3")}</span><h2 id="lbT">${esc(title)}</h2><div class="right"><button class="btn sm" id="lbIn" aria-label="Zoom in">${ti("zoom-in")}</button><button class="btn sm" id="lbOut" aria-label="Zoom out">${ti("zoom-out")}</button><button class="btn sm" id="lbFit">${ti("arrows-maximize")} Fit</button><button class="btn sm" id="lbPng">${ti("photo")} PNG</button><button class="btn sm" id="lbClose" aria-label="Close">${ti("x")}</button></div></div><div class="canvas lb-canvas"><div class="cy" id="lbCy"></div></div><div class="legend">${legendHTML()}<span>${ti("hand-move")} drag to move, scroll to zoom</span></div></div>`);
    withCy(() => { if ($("#lbCy")) LB_CY = drawPlan($("#lbCy"), P, P.steps.length, { height: Math.round(window.innerHeight * 0.72), interactive: true }); });
    $("#lbIn").onclick = () => LB_CY.zoom({ level: LB_CY.zoom() * 1.25, renderedPosition: { x: LB_CY.width() / 2, y: LB_CY.height() / 2 } });
    $("#lbOut").onclick = () => LB_CY.zoom({ level: LB_CY.zoom() / 1.25, renderedPosition: { x: LB_CY.width() / 2, y: LB_CY.height() / 2 } });
    $("#lbFit").onclick = () => LB_CY.fit(undefined, 24);
    $("#lbPng").onclick = () => download("dsas-plan.png", LB_CY.png({ full: true, scale: 2, bg: "#ffffff" }));
    $("#lbClose").onclick = closeModal;
  }
  const legendHTML = () => `<span><i class="sw" style="background:${COL.raw}"></i>raw data, stays with its owner</span><span><i class="sw" style="background:${COL.dp}"></i>DP aggregate</span><span><i class="sw" style="background:${COL.thresholded}"></i>thresholded bands</span><span><i class="sw" style="background:${COL.public}"></i>public</span><span><i class="sw" style="background:repeating-linear-gradient(90deg,${COL.raw} 0 4px,transparent 4px 7px)"></i>flow refused</span>`;
  /* A query is processed by a language model: if none is connected, the user is asked to select one. */
  function requireModel(next, fallback) {
    if (S.llmOk) return next();
    openModal(`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="mgT"><div class="m-body"><h2 id="mgT">${ti("cpu")} Select a language model</h2>
      <p style="margin:0 0 10px;color:var(--muted)">The planner model writes the jobs of every query. Connect a local model or enter an API key, then test the connection.</p>
      <div style="display:grid;gap:8px"><button class="btn go" id="mgSettings">${ti("adjustments")} Choose a model in Settings</button>
      ${fallback ? `<button class="btn quiet" id="mgFallback" data-tip="Runs the same query with jobs taken from the query templates instead of a model. Everything else, gates and budgets included, is unchanged.">${ti("template")} Continue with the built-in template planner</button>` : ""}
      <button class="btn quiet" id="mgCancel">Cancel</button></div></div></div>`);
    $("#mgSettings").onclick = () => { closeModal(); show("settings", { open: "llm" }); };
    $("#mgCancel").onclick = closeModal;
    const fb = $("#mgFallback"); if (fb) fb.onclick = () => { closeModal(); fallback(); };
  }

  /* ================================================================== illustrations (vector, drawn from the model) */
  function logoSVG() {
    return `<svg class="logo-mark" viewBox="0 0 32 32" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2" fill="none" stroke="${COL.teal}" stroke-width="2" stroke-dasharray="3 2"/><rect x="18" y="2" width="12" height="12" rx="2" fill="none" stroke="${COL.teal}" stroke-width="2" stroke-dasharray="3 2"/><circle cx="8" cy="8" r="2.5" fill="${COL.raw}"/><circle cx="24" cy="8" r="2.5" fill="${COL.raw}"/><path d="M8 14v6h16v-6M16 20v6" stroke="${COL.dp}" stroke-width="2" fill="none"/><circle cx="16" cy="27" r="3" fill="${COL.teal}"/></svg>`;
  }
  /* The DSAS architecture: requester and planner on top; organisations as territories with their
     raw data, local model, goal-type tools and gate on the boundary; enclave; external providers. */
  function architectureSVG() {
    const W = 1060, H = 560, ow = 172, oh = 196, oy = 262;
    const orgs = [["d2", "Hospitals A", "hospital"], ["d3", "Hospitals B", "hospital"], ["d4", "Laboratories", "flask"], ["d5", "Mobility operator", "route"], ["d6", "Medical supplier", "package"]];
    const ox = (i) => 24 + i * 190;
    const T = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-family="${o.display ? "Space Grotesk, sans-serif" : "Atkinson Hyperlegible, sans-serif"}" font-size="${o.size || 12}" font-weight="${o.bold ? 600 : 400}" fill="${o.color || COL.ink}" ${o.anchor ? `text-anchor="${o.anchor}"` : ""}>${t}</text>`;
    let s = `<svg class="illu" viewBox="0 0 ${W} ${H}" role="img" aria-label="Architecture of data-sovereign agentic services">
      <defs><pattern id="gp" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M20 0H0V20" fill="none" stroke="#e6eeee"/></pattern>
      ${["dp", "thresholded", "public", "raw"].map((k) => `<marker id="am-${k}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${COL[k]}"/></marker>`).join("")}</defs>
      <rect width="${W}" height="${H}" fill="#fbfdfd"/><rect width="${W}" height="${H}" fill="url(#gp)"/>`;
    // requester and orchestrator
    s += `<rect x="300" y="18" width="420" height="112" rx="6" fill="#fff" stroke="${COL.teal}" stroke-width="2"/><path d="M306 18h408a6 6 0 0 1 6 6v22H300V24a6 6 0 0 1 6-6z" fill="${COL.teal}"/>`;
    s += T(318, 38, "Requester · orchestrator", { display: true, bold: true, size: 15, color: "#fff" });
    s += svgI("cpu", 318, 58, 22, COL.ink) + T(348, 70, "Planner", { display: true, bold: true, size: 13 }) + T(412, 70, "reads the public schema, writes jobs in J", { color: COL.muted });
    s += svgI("layers", 318, 92, 22, COL.ink) + T(348, 104, "Combination", { display: true, bold: true, size: 13 }) + T(442, 104, "merges released results, never a record", { color: COL.muted });
    // job bus (public) and release lines (forms)
    s += `<path d="M470 130 V172" stroke="${COL.public}" stroke-width="1.8" stroke-dasharray="5 4" fill="none"/><path d="M${ox(0) + ow * 0.3} 172 H${ox(4) + ow * 0.3}" stroke="${COL.public}" stroke-width="1.8" stroke-dasharray="5 4" fill="none"/>`;
    s += T(480, 164, "jobs in J (public)", { color: COL.public, size: 11.5 });
    orgs.forEach(([d, name, glyph], i) => {
      const x = ox(i), y = oy, form = d === "d6" ? "thresholded" : "dp", gx = x + 26, gw = ow - 52;
      s += `<rect x="${x - 7}" y="${y - 7}" width="${ow + 14}" height="${oh + 14}" rx="11" fill="none" stroke="${COL[form]}" stroke-width="1.2" stroke-dasharray="2 4"/>`;
      s += `<rect x="${x}" y="${y}" width="${ow}" height="${oh}" rx="8" fill="#fff" stroke="#b9cbcd" stroke-width="1.4"/>`;
      // jobs come in through the gate; releases leave through it
      s += `<path d="M${x + ow * 0.3} 172 V${y - 22}" stroke="${COL.public}" stroke-width="1.8" stroke-dasharray="5 4" fill="none" marker-end="url(#am-public)"/>`;
      const rx = 330 + i * 90;
      s += `<path d="M${x + ow * 0.7} ${y - 18} V${200 + i * 6} H${rx} V136" stroke="${COL[form]}" stroke-width="2.4" fill="none" marker-end="url(#am-${form})"/>`;
      // the gate sits on the boundary
      s += `<rect x="${gx}" y="${y - 18}" width="${gw}" height="34" rx="6" fill="${form === "dp" ? "#e2eafa" : "#fbefd9"}" stroke="${COL[form]}" stroke-width="1.8"/>${svgI("shield", gx + 10, y - 11, 20, COL[form])}` + T(gx + 36, y + 4, "gate", { display: true, bold: true, size: 13 });
      s += svgI(glyph, x + 12, y + 30, 20, COL.teal) + T(x + 38, y + 45, name, { display: true, bold: true, size: 13 });
      s += `<g transform="translate(${x + 16},${y + 62})"><ellipse cx="17" cy="6" rx="17" ry="6" fill="#fde8e1" stroke="${COL.raw}"/><path d="M0 6v24c0 3.3 7.6 6 17 6s17-2.7 17-6V6" fill="#fde8e1" stroke="${COL.raw}"/><path d="M0 18c0 3.3 7.6 6 17 6s17-2.7 17-6" fill="none" stroke="${COL.raw}"/></g>`;
      s += T(x + 60, y + 78, "raw data", { bold: true, color: COL.raw }) + T(x + 60, y + 93, "never leaves", { color: COL.muted, size: 11.5 });
      s += svgI("cpu", x + 18, y + 118, 18, COL.ink) + T(x + 42, y + 131, "local model") + svgI("server", x + 18, y + 146, 18, COL.ink) + T(x + 42, y + 159, "goal-type tools");
      s += T(x + 18, y + 184, form === "dp" ? "releases DP aggregates" : "releases bands", { size: 11, color: COL[form] });
    });
    // enclave between the two hospital networks
    const ex = ox(0) + 60, ew = ox(1) + ow - 60 - ex, ey = oy + oh + 34;
    s += `<path d="M${ox(0) + ow / 2} ${oy + oh} V${ey}" stroke="${COL.ink}" stroke-dasharray="3 3"/><path d="M${ox(1) + ow / 2} ${oy + oh} V${ey}" stroke="${COL.ink}" stroke-dasharray="3 3"/>`;
    s += `<rect x="${ex}" y="${ey}" width="${ew}" height="40" rx="6" fill="#fff" stroke="${COL.ink}" stroke-width="1.5"/>` + svgI("lock", ex + 12, ey + 10, 20, COL.ink) + T(ex + 38, ey + 25, "Enclave A–B · joint gate", { display: true, bold: true, size: 12.5 });
    // external AI provider, outside every envelope
    s += `<g transform="translate(808,24)"><path d="M38 78a28 28 0 0 1 4-56 36 36 0 0 1 68 9 24 24 0 0 1 10 47Z" fill="#fff" stroke="${COL.raw}" stroke-width="1.6" stroke-dasharray="5 3"/>${svgI("cpu", 62, 34, 24, COL.raw)}</g>` + T(830, 124, "External AI provider", { display: true, bold: true, size: 13 }) + T(830, 140, "outside every envelope", { color: COL.muted, size: 11.5 });
    s += `<path d="M720 60 H806" stroke="${COL.public}" stroke-width="1.6" stroke-dasharray="5 4" marker-end="url(#am-public)" fill="none"/>` + T(732, 52, "schema only", { size: 11, color: COL.public });
    s += `<path d="M${ox(4) + ow} ${oy + 70} C 1040 ${oy + 40}, 1040 170, 930 132" stroke="${COL.raw}" stroke-width="1.6" stroke-dasharray="4 4" fill="none"/><g transform="translate(1012,205)"><circle r="11" fill="#fff" stroke="${COL.raw}" stroke-width="1.6"/><path d="M-5 -5L5 5M5 -5L-5 5" stroke="${COL.raw}" stroke-width="2"/></g>` + T(996, 236, "no prompt with raw data", { size: 11, color: COL.raw, anchor: "end" });
    // legend
    const lg = [["raw", "raw data: stays with its owner"], ["dp", "DP aggregate: noisy, budgeted"], ["thresholded", "thresholded bands"], ["public", "public: schema and jobs"]];
    s += T(560, H - 72, "Dotted outline: the envelope of each organisation", { display: true, bold: true, size: 12 });
    lg.forEach(([k, t], i) => (s += `<rect x="${560 + (i % 2) * 240}" y="${H - 56 + Math.floor(i / 2) * 22}" width="16" height="5" rx="2" fill="${COL[k]}"/>` + T(582 + (i % 2) * 240, H - 50 + Math.floor(i / 2) * 22, t, { color: COL.muted })));
    return s + `</svg>`;
  }
  function flowStripSVG() {
    const steps = [["message-question", "Ask", "a goal over several organisations"], ["route-2", "Plan", "jobs from the public schema"], ["database", "Compute in place", "where the data reside"], ["shield", "Release", "noisy aggregates or bands"], ["receipt", "Receipt", "what left, at which cost"]];
    const W = 1060, H = 150, w = W / steps.length;
    let s = `<svg class="illu" viewBox="0 0 ${W} ${H}" role="img" aria-label="How a question is answered"><path d="M${w / 2} 46 H${W - w / 2}" stroke="#b9cbcd" stroke-width="2" stroke-dasharray="6 5"/>`;
    steps.forEach(([icon, t, sub], i) => {
      const cx = w / 2 + i * w, col = i === 2 ? COL.raw : i === 3 ? COL.dp : COL.teal, glyph = { "message-question": "search", "route-2": "activity", database: "database", shield: "shield", receipt: "receipt" }[icon];
      s += `<circle cx="${cx}" cy="46" r="28" fill="#fff" stroke="${col}" stroke-width="2"/>${svgI(glyph, cx - 13, 33, 26, col)}<text x="${cx}" y="98" text-anchor="middle" font-family="Space Grotesk, sans-serif" font-size="15" font-weight="600" fill="${COL.ink}">${t}</text><text x="${cx}" y="118" text-anchor="middle" font-family="sans-serif" font-size="12.5" fill="${COL.muted}">${sub}</text>`;
    });
    return s + `</svg>`;
  }
  /* Small schematic of a plan: territories, gates and what crosses the boundary. */
  function miniPlanSVG(P) {
    const W = 360, H = 120, lanes = P.lanes.filter((l) => l !== "req");
    let s = `<svg class="illu" viewBox="0 0 ${W} ${H}" role="img" aria-label="Plan overview">`;
    s += `<rect x="250" y="34" width="96" height="52" rx="5" fill="#fff" stroke="${COL.teal}" stroke-width="1.6"/>${svgI(ORG_ICON[P.req] === "school" ? "users" : ORG_ICON[P.req] === "briefcase" ? "shield" : "landmark", 258, 42, 16, COL.teal)}<text x="276" y="54" font-size="10" font-family="Space Grotesk, sans-serif" font-weight="600" fill="${COL.ink}">${esc(D.requesters[P.req].short.replace("Research team", "Research"))}</text>`;
    const okEnd = P.verdict.kind !== "no";
    s += okEnd ? `<circle cx="298" cy="72" r="8" fill="${COL.ok}"/><path d="M294 72l3 3 5-6" stroke="#fff" stroke-width="2" fill="none"/>` : `<circle cx="298" cy="72" r="8" fill="${COL.raw}"/><path d="M294.5 68.5l7 7M301.5 68.5l-7 7" stroke="#fff" stroke-width="2"/>`;
    if (!lanes.length) { s += `<text x="20" y="64" font-size="12" fill="${COL.muted}" font-family="sans-serif">refused before planning</text>`; return s + `</svg>`; }
    const lh = Math.min(26, (H - 16) / lanes.length);
    lanes.forEach((l, i) => {
      const y = 8 + i * lh + (H - 16 - lanes.length * lh) / 2, ext = l === "P0" || l === "P1", enc = l === "E";
      s += `<rect x="12" y="${y}" width="190" height="${lh - 5}" rx="4" fill="#fff" stroke="${ext ? COL.raw : enc ? COL.ink : "#b9cbcd"}" stroke-dasharray="4 3"/>`;
      s += `<text x="20" y="${y + lh / 2 + 1}" font-size="9.5" font-family="sans-serif" fill="${COL.muted}">${esc(LANE_NAME(l, P).replace("Hospital network", "Hospitals").replace("consortium", "").slice(0, 22))}</text>`;
      const rel = P.releases.find((r) => r.d === l);
      if (!ext && !enc) s += `<circle cx="150" cy="${y + (lh - 5) / 2}" r="4" fill="${COL.raw}"/>`;
      if (rel) {
        const okRel = rel.allowed && rel.budgetOk && P.verdict.kind !== "no", c = okRel ? COL[rel.form] : COL.raw;
        s += `<rect x="168" y="${y + (lh - 5) / 2 - 6}" width="20" height="12" rx="3" fill="${rel.form === "dp" ? "#e2eafa" : "#fbefd9"}" stroke="${c}"/><path d="M188 ${y + (lh - 5) / 2} C 220 ${y + (lh - 5) / 2}, 225 60, 248 60" fill="none" stroke="${c}" stroke-width="1.6" ${okRel ? "" : 'stroke-dasharray="3 3"'}/>`;
      }
      if (enc) s += `<rect x="168" y="${y + (lh - 5) / 2 - 6}" width="20" height="12" rx="3" fill="#e2eafa" stroke="${COL.dp}"/><path d="M188 ${y + (lh - 5) / 2} C 220 ${y + (lh - 5) / 2}, 225 60, 248 60" fill="none" stroke="${COL.dp}" stroke-width="1.6"/>`;
      if (ext) s += `<circle cx="150" cy="${y + (lh - 5) / 2}" r="5" fill="none" stroke="${COL.raw}"/><path d="M147 ${y + (lh - 5) / 2 - 3}l6 6M153 ${y + (lh - 5) / 2 - 3}l-6 6" stroke="${COL.raw}"/>`;
    });
    return s + `</svg>`;
  }
  function emptySVG() {
    const W = 420, H = 230;
    let s = `<svg class="illu" viewBox="0 0 ${W} ${H}" role="img" aria-label="Organisations keep their data; only answers travel">`;
    const boxes = [[20, 120, "hospital"], [120, 150, "flask"], [220, 120, "route"], [320, 150, "package"]];
    s += `<rect x="150" y="14" width="120" height="50" rx="6" fill="#fff" stroke="${COL.teal}" stroke-width="2"/>${svgI("landmark", 164, 26, 24, COL.teal)}<text x="196" y="44" font-size="13" font-family="Space Grotesk, sans-serif" font-weight="600" fill="${COL.ink}">Requester</text>`;
    boxes.forEach(([x, y, ic]) => {
      s += `<rect x="${x}" y="${y}" width="82" height="66" rx="7" fill="#fff" stroke="#b9cbcd" stroke-dasharray="4 3"/>${svgI(ic, x + 8, y + 8, 18, COL.muted)}<circle cx="${x + 56}" cy="${y + 40}" r="9" fill="#fde8e1" stroke="${COL.raw}"/>`;
      s += `<path d="M${x + 41} ${y} C ${x + 41} ${y - 40}, 210 ${y - 40}, 210 68" fill="none" stroke="${COL.dp}" stroke-width="2" marker-end="url(#em)"/>`;
    });
    return s.replace(`aria-label="Organisations keep their data; only answers travel">`, `aria-label="Organisations keep their data; only answers travel"><defs><marker id="em" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="${COL.dp}"/></marker></defs>`) + `</svg>`;
  }

  /* ================================================================== the plan diagram (Cytoscape.js) */
  const LANE_NAME = (l, P) => l === "req" ? D.requesters[P.req].name : l === "E" ? "Enclave A–B" : l === "P0" ? LOC.P0 : l === "P1" ? LOC.P1 : D.orgs[l].name;
  const LANE_SUB = (l) => l === "req" ? "requester · orchestrator" : l === "E" ? "attested by both networks" : (l === "P0" || l === "P1") ? "external provider" : "data owner";
  let CY = null, CY_WAIT = null;
  /* Cytoscape (370 KB) is loaded the first time a plan is drawn. */
  function withCy(fn) {
    if (window.cytoscape) return fn();
    if (!CY_WAIT) CY_WAIT = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/vendor/cytoscape.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    CY_WAIT.then(fn, () => {});
  }
  function cyElements(P) {
    const els = [];
    P.lanes.forEach((l) => {
      const bad = (l === "P0" || l === "P1") && P.nodes.some((n) => n.lane === l && n.bad);
      els.push({ data: { id: "zone-" + l, label: `${LANE_NAME(l, P)}  ·  ${LANE_SUB(l)}` }, classes: "zone " + (l === "req" ? "zreq" : l === "E" ? "zenc" : (l === "P0" || l === "P1") ? (bad ? "zbad" : "zext") : "zorg") });
    });
    P.nodes.forEach((n) => {
      const icon = n.kind === "gate" ? "shield" : n.kind === "model" ? "cpu" : n.kind === "job" ? "database" : n.kind === "act" ? "layers" : null;
      const color = n.kind === "job" || n.bad ? COL.raw : n.kind === "gate" ? COL.dp : COL.ink;
      els.push({ data: { id: n.id, parent: "zone-" + n.lane, label: n.kind === "start" ? "Question" : n.kind === "decision" ? n.label : `${n.label}\n${n.sub.length > 22 ? n.sub.slice(0, 21) + "…" : n.sub}`, icon: icon ? iconURI(icon, color) : "none" },
        position: { x: n.col * 180, y: P.lanes.indexOf(n.lane) * 134 }, classes: n.kind + (n.bad ? " bad" : "") + (icon ? " withicon" : "") });
    });
    P.edges.forEach((e) => {
      const bad = (e.checks || []).some((c) => !c.ok);
      els.push({ data: { id: e.id, source: e.a, target: e.b, label: e.label || "", color: bad ? COL.raw : COL[e.form || "ink"] }, classes: (bad ? "bad " : "") + (e.form || "plain") });
    });
    return els;
  }
  const CY_STYLE = [
    { selector: "node", style: { "font-family": "Atkinson Hyperlegible, sans-serif", "font-size": 12, color: COL.ink, "text-wrap": "wrap", "text-valign": "center", "text-halign": "center", "background-color": "#fff", "border-width": 1.5, "border-color": "#b9cbcd", shape: "round-rectangle", width: 150, height: 50 } },
    { selector: ".withicon", style: { "background-image": "data(icon)", "background-width": 20, "background-height": 20, "background-position-x": 12, "background-position-y": "50%", "background-clip": "none", "text-margin-x": 12, "background-image-containment": "over" } },
    { selector: ".zone", style: { shape: "round-rectangle", "background-color": "#ffffff", "background-opacity": 0.72, "border-style": "dashed", "border-width": 1.5, "border-color": "#9fb6b9", label: "data(label)", "text-valign": "top", "text-halign": "center", "text-margin-y": -4, "font-family": "Space Grotesk, sans-serif", "font-size": 12.5, "font-weight": 600, color: COL.muted, padding: 18, "text-wrap": "none" } },
    { selector: ".zreq", style: { "border-style": "solid", "border-color": COL.teal, "border-width": 2, color: COL.teal } },
    { selector: ".zenc", style: { "border-color": COL.ink, "border-style": "solid" } },
    { selector: ".zbad", style: { "border-color": COL.raw, color: COL.raw, "background-color": "#fff6f3" } },
    { selector: ".zext", style: { "border-color": "#9fb6b9" } },
    { selector: "node[label]", style: { label: "data(label)" } },
    { selector: ".start", style: { shape: "ellipse", width: 22, height: 22, "background-color": COL.ink, "border-width": 0, "text-valign": "bottom", "text-margin-y": 6, "font-size": 11, color: COL.muted } },
    { selector: ".decision", style: { shape: "diamond", width: 120, height: 62, "border-color": COL.ink, "font-family": "Space Grotesk, sans-serif", "font-weight": 600 } },
    { selector: ".job", style: { "border-color": "#e9a693" } },
    { selector: ".gate", style: { "background-color": "#e2eafa", "border-color": COL.dp, "border-width": 2 } },
    { selector: ".model", style: { "border-color": COL.ink } },
    { selector: ".act", style: { "border-color": COL.teal } },
    { selector: ".bad", style: { "border-color": COL.raw, "background-color": "#fde8e1" } },
    { selector: ".end", style: { shape: "ellipse", width: 30, height: 30, "background-color": COL.ok, "border-width": 4, "border-color": "#dcd7fb", label: "data(label)", "text-valign": "center", "text-halign": "right", "text-margin-x": 8, "font-family": "Space Grotesk, sans-serif", "font-weight": 600, "text-wrap": "wrap" } },
    { selector: ".end-no", style: { shape: "ellipse", width: 30, height: 30, "background-color": COL.raw, "border-width": 4, "border-color": "#f8cfc2", label: "data(label)", "text-valign": "center", "text-halign": "right", "text-margin-x": 8, "font-family": "Space Grotesk, sans-serif", "font-weight": 600, "text-wrap": "wrap" } },
    { selector: "edge", style: { width: 2, "line-color": "data(color)", "target-arrow-color": "data(color)", "target-arrow-shape": "triangle", "arrow-scale": 1.1, "curve-style": "taxi", "taxi-direction": "horizontal", "taxi-turn": "50%", label: "data(label)", "font-size": 10.5, color: COL.muted, "text-background-color": "#fbfdfd", "text-background-opacity": 1, "text-background-padding": 2, "text-margin-y": -8 } },
    { selector: "edge.dp, edge.thresholded, edge.raw", style: { width: 2.6 } },
    { selector: "edge.bad", style: { "line-style": "dashed", width: 2.6 } },
    { selector: ".dim", style: { opacity: 0.14 } },
    { selector: ":selected", style: { "overlay-color": COL.teal, "overlay-opacity": 0.12 } }
  ];
  function drawPlan(container, P, upto, opts = {}) {
    if (!window.cytoscape || !container) return null;
    const h = Math.max(220, P.lanes.length * 134 + 40);
    container.style.height = (opts.height || h) + "px";
    const cy = window.cytoscape({ container, elements: cyElements(P), style: CY_STYLE, layout: { name: "preset", fit: true, padding: 28 },
      userZoomingEnabled: !!opts.interactive, userPanningEnabled: !!opts.interactive, boxSelectionEnabled: false, autoungrabify: true, minZoom: 0.2, maxZoom: opts.interactive ? 3 : 1.25 });
    cy.fit(undefined, 28); if (cy.zoom() > 1.15) { cy.zoom(1.15); cy.center(); }
    revealSteps(cy, P, upto);
    if (opts.inspect) cy.on("tap", "node", (ev) => { const id = ev.target.id(); if (id.startsWith("zone-")) return; showInspector(P, id); });
    container.setAttribute("role", "img"); container.setAttribute("aria-label", `Execution plan: ${P.verdict.title}`);
    return cy;
  }
  function revealSteps(cy, P, upto) {
    const vis = new Set(P.steps.slice(0, upto).flat());
    cy.elements().not(".zone").forEach((el) => { if (vis.has(el.id())) el.removeClass("dim"); else el.addClass("dim"); });
  }
  function showInspector(P, id) { const ins = $("#inspector"); if (!ins) return; ins.hidden = false; ins.innerHTML = inspect(P, id); if (CY) { CY.$(":selected").unselect(); CY.$id(id).select(); } }
  function inspect(P, id) {
    const n = P.nodes.find((x) => x.id === id); if (!n) return "";
    const lbl = Object.entries(n.lbl || {}), checks = P.edges.filter((e) => e.b === id).flatMap((e) => e.checks || []);
    const att = n.loc === "E_AB" ? `<div style="margin-top:6px">${ti("certificate")} Attested by Hospitals A and Hospitals B; code measured before keys are released to it.</div>` : "";
    return `${ti("map-pin")} <b>${esc(n.label)}</b> at <b>${esc(LOC[n.loc] || n.loc)}</b>${n.service ? ` · service: ${esc(n.service)}` : ""}${n.origin ? ` · ${esc(n.origin)}` : ""}${att} · label: ${lbl.length ? lbl.map(([d, f]) => `<span class="tag ${f}">${esc(D.orgs[d].short)}: ${esc(FORM[f])}</span>`).join(" ") : `<span class="tag public">public</span>`}
      ${checks.length ? `<div style="margin-top:6px">Flow rule on arrival: ${checks.map((c) => `<span class="tag ${c.ok ? "ok" : "no"}">${c.ok ? ti("check") : ti("x")} ${esc(D.orgs[c.d].short)} admits ${esc(FORM[c.f])} at ${esc(LOC[c.to] || c.to)}</span>`).join(" ")}</div>` : ""}`;
  }

  /* ================================================================== charts (ECharts) */
  const CHARTS = [];
  /* ECharts (1 MB) is loaded only when a chart is first needed. */
  let EC_WAIT = null;
  function withCharts(fn) {
    if (window.echarts) return fn();
    if (!EC_WAIT) EC_WAIT = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/vendor/echarts.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    EC_WAIT.then(fn, () => {});
  }
  function chartBars(el, rows, unit) {
    if (!window.echarts || !el) return;
    const dec = unit === "days" ? 2 : 0;
    el.style.height = Math.max(200, rows.length * 30 + 60) + "px";
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    const labels = rows.map((r) => r.label).reverse(), vals = rows.map((r) => +r.value.toFixed(dec)).reverse(), err = rows.map((r) => [Math.max(0, r.value - (r.margin || 0)), r.value + (r.margin || 0)]).reverse();
    c.setOption({ animationDuration: 500, grid: { left: 150, right: 60, top: 10, bottom: 30 }, textStyle: { fontFamily: "Atkinson Hyperlegible, sans-serif" },
      xAxis: { type: "value", name: unit, nameLocation: "middle", nameGap: 22, splitLine: { lineStyle: { color: "#e6eeee" } } },
      yAxis: { type: "category", data: labels, axisTick: { show: false } }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      series: [{ type: "bar", data: vals, itemStyle: { color: COL.dp, borderRadius: [0, 3, 3, 0] }, barWidth: "56%", label: { show: true, position: "right", distance: 26, color: COL.ink, fontSize: 11 } },
        { type: "custom", data: err.map((e, i) => [i, e[0], e[1]]), renderItem: (params, api) => { const y = api.value(0), a = api.coord([api.value(1), y]), b = api.coord([api.value(2), y]);
          return { type: "group", children: [{ type: "line", shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: COL.ink, lineWidth: 1.3 } }, { type: "line", shape: { x1: a[0], y1: a[1] - 5, x2: a[0], y2: a[1] + 5 }, style: { stroke: COL.ink } }, { type: "line", shape: { x1: b[0], y1: b[1] - 5, x2: b[0], y2: b[1] + 5 }, style: { stroke: COL.ink } }] }; },
          encode: { x: [1, 2], y: 0 }, z: 3, tooltip: { show: false } }] });
  }
  function chartForecast(el, o, exact) {
    if (!window.echarts || !el) return;
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    const n = o.hist.length + o.fc.length, x = [...Array(n).keys()].map((i) => (i < o.dates.length ? o.dates[i].slice(5) : `+${i - o.dates.length + 1}`));
    const pad = (arr, off) => [...Array(off).fill(null), ...arr, ...Array(Math.max(0, n - off - arr.length)).fill(null)];
    const series = [{ name: "Released positive tests (DP)", type: "line", data: pad(o.hist, 0), symbol: "none", lineStyle: { color: COL.dp, width: 2.2 }, itemStyle: { color: COL.dp } },
      { name: "Forecast (S5)", type: "line", data: pad([o.hist[o.hist.length - 1], ...o.fc], o.hist.length - 1), symbol: "none", lineStyle: { color: COL.ok, width: 2.2, type: "dashed" }, itemStyle: { color: COL.ok }, areaStyle: { color: "rgba(91,75,219,.08)" } }];
    if (exact) series.push({ name: "Exact values", type: "line", data: pad(o.histExact, 0), symbol: "none", lineStyle: { color: "#9aabb0", width: 1.5, type: "dotted" }, itemStyle: { color: "#9aabb0" } });
    c.setOption({ animationDuration: 500, textStyle: { fontFamily: "Atkinson Hyperlegible, sans-serif" }, grid: { left: 50, right: 20, top: 34, bottom: 30 }, legend: { top: 0, icon: "roundRect", itemHeight: 4 }, tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: x, axisTick: { show: false } }, yAxis: { type: "value", splitLine: { lineStyle: { color: "#e6eeee" } } }, series,
      markLine: undefined });
  }
  function chartGauge(el, used, cap) {
    if (!window.echarts || !el) return;
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    c.setOption({ series: [{ type: "gauge", min: 0, max: cap, startAngle: 210, endAngle: -30, progress: { show: true, width: 14, itemStyle: { color: used / cap > 0.8 ? COL.raw : COL.teal } }, axisLine: { lineStyle: { width: 14, color: [[1, "#e6eeee"]] } },
      axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false },
      title: { offsetCenter: [0, "28%"], fontSize: 12, color: COL.muted }, detail: { offsetCenter: [0, "-4%"], fontSize: 26, fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, color: COL.ink, formatter: (v) => v.toFixed(1) },
      data: [{ value: +used.toFixed(2), name: `ε used of cap ${cap}` }] }] });
  }
  window.addEventListener("resize", () => CHARTS.forEach((c) => { try { c.resize(); } catch (e) { } }));
  const disposeCharts = () => { while (CHARTS.length) { try { CHARTS.pop().dispose(); } catch (e) { } } };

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

  /* ================================================================== boot */
  function fromHash() {
    const h = location.hash.slice(1);
    if (h.startsWith("q=")) { try { const o = JSON.parse(atob(decodeURIComponent(h.slice(2)))); if (o.r) S.cfg.requester = o.r; B = normalise(o.s); show("query"); runLive(clone(B)); return true; } catch (e) { } }
    if (h.startsWith("ex=")) { const x = EXAMPLES.find((e) => e.id === h.slice(3)); if (x) { runExample(x); return true; } }
    return false;
  }
  document.addEventListener("DOMContentLoaded", () => {
    $("#logo").insertAdjacentHTML("afterbegin", logoSVG());
    $$(".tab").forEach((b) => { const t = b.textContent.trim(); b.setAttribute("aria-label", t); b.innerHTML = `${ti(b.dataset.icon)}<span>${esc(t)}</span>`; b.addEventListener("click", () => show(b.dataset.page)); });
    $("#logo").addEventListener("click", (e) => { e.preventDefault(); show("query"); });
    if (!fromHash()) show("query");
    if (!S.tour) tour(0);
    if (S.llm.mode === "local" || S.key) testLLM(true);
  });
  window.addEventListener("hashchange", fromHash);
  window.__DSAS = { stillAdmitted, validateSettings, compose, quality, candidates, rng, laplace, half95, differencing, plan, execute, runSpec, ctxIsolated, EXAMPLES, TEMPLATES, MEASURES, S, templateMatch, normalise, describeSpec, callLLM, testLLM, architectureSVG, miniPlanSVG };
})();
