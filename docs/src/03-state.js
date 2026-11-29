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

