/* Unit tests of the portal's engine, run in Node with jsdom (no browser, no network).
   Usage: node tests/unit.js */
const fs = require("fs"), path = require("path"), { JSDOM } = require("jsdom");
const root = path.resolve(__dirname, "..");
const dom = new JSDOM(`<!doctype html><body><div id="status"></div><div id="pageTitle"></div><div id="pageSub"></div><div id="toast"></div><div id="tour"></div><div id="modal"></div><div id="logo"></div></body>`, { runScripts: "outside-only", url: "http://localhost/" });
const w = dom.window; w.matchMedia = () => ({ matches: false }); w.scrollTo = () => {}; w.fetch = () => Promise.reject(new Error("offline"));
w.eval(fs.readFileSync(path.join(root, "assets/data.js"), "utf8")); w.eval(fs.readFileSync(path.join(root, "assets/app.js"), "utf8"));
const X = w.__DSAS, D = w.DSAS_DATA;
let fails = 0; const ok = (c, m) => { console.log((c ? "  pass  " : "  FAIL  ") + m); if (!c) fails++; };
const S_ = (measure, o = {}) => ({ measure, stat: X.MEASURES[measure].stats[0], orgs: [X.MEASURES[measure].orgs[0]], group: "none", filter: { type: "none" }, output: "aggregate", ...o });

// Laplace mechanism: the half-width of the 95% interval is b ln 20
{ const r = X.rng(1), b = 2, n = 40000, xs = Array.from({ length: n }, () => Math.abs(X.laplace(r, b))).sort((a, c) => a - c);
  const q95 = xs[Math.floor(0.95 * n)]; ok(Math.abs(q95 - X.half95(b)) / X.half95(b) < 0.03, `Laplace 95% half-width ${q95.toFixed(3)} ≈ b·ln20 = ${X.half95(b).toFixed(3)}`); }
// answerability
{ const c = X.ctxIsolated();
  ok(X.plan(S_("stays", { output: "records" }), c).verdict.kind === "no", "rows with identifiers are refused (Theorem 3)");
  ok(X.plan(S_("stays", { orgs: ["d2", "d4"], output: "linked" }), c).verdict.kind === "no", "linkage without a joint gate is refused");
  ok(X.plan(S_("stays", { orgs: ["d2", "d3"], output: "linked" }), c).verdict.kind === "yes", "linkage through the enclave's joint gate is answered");
  ok(X.plan(S_("los", { stat: "median", orgs: ["d2", "d3"] }), c).verdict.kind === "approx", "the median is answered approximately"); }
// delegation and envelopes
{ const c = X.ctxIsolated({ requester: "r3" }), P = X.plan(S_("deaths"), c);
  ok(P.verdict.kind === "no" && /delegation/.test(P.verdict.why), "the insurer has no delegation for ICU deaths"); }
// budgets and cap
{ const c = X.ctxIsolated({ beta: 2, eps: 1 }); X.runSpec(S_("deaths"), c, false); X.runSpec(S_("stays"), c, false);
  ok(X.plan(S_("deaths", { group: "hospital" }), c).verdict.kind === "no", "the requester's budget at an organisation is enforced");
  const c2 = X.ctxIsolated({ beta: 8, cap: 2 }); c2.used.d2.r2 = 1.5; ok(X.plan(S_("deaths"), c2).verdict.kind === "no", "the organisation's cap is enforced across requesters"); }
// differencing
{ const small = D.truth.hosp_A.filter((h) => h.stays < 20), c = X.ctxIsolated({ k: 20 });
  X.runSpec(S_("deaths"), c, false);
  ok(X.plan(S_("deaths", { filter: { type: "except", h: small[0].h } }), c).verdict.kind === "no", "total, then all but a small hospital: refused");
  const c2 = X.ctxIsolated({ k: 20 }); X.runSpec(S_("deaths", { filter: { type: "except", h: small[0].h } }), c2, false);
  const big = D.truth.hosp_A.filter((h) => h.stays + small[0].stays >= 20 && h.h !== small[0].h)[0];
  ok(X.plan(S_("deaths", { filter: { type: "except", h: big.h } }), c2).verdict.kind === "yes", "two releases differing by at least k stays: allowed"); }
// composition
{ const c = X.ctxIsolated({ deadline: 50 }), P = X.plan(S_("deaths"), c);
  ok(P.verdict.kind === "no" && /deadline/.test(P.verdict.why), "no binding meets an impossible deadline");
  const c2 = X.ctxIsolated({ deadline: 1000 }), P2 = X.plan(S_("deaths"), c2);
  const adm = P2.bindings[0].cands.filter((x) => x.ok), best = Math.max(...adm.map((x) => x.qod));
  ok(P2.composition.best.pick[0].qod === best, "with a loose deadline the composition binds the best admissible service"); }
// quality estimate
{ const q = X.quality(90, 100); ok(q.low < q.mean && q.mean < 0.91 && q.mean > 0.88, `quality estimate ${q.mean} with lower bound ${q.low}`); }
// reuse of a released answer is revalidated against the current envelopes
{ const c = X.ctxIsolated(), r = X.runSpec(S_("deaths"), c, false), entry = { P: r.P, out: r.out };
  ok(X.stillAdmitted(entry), "a released answer may be reused while the envelope admits it");
  const saved = JSON.stringify(X.S.env); X.S.env.d2.dp = X.S.env.d2.dp.filter((l) => l !== "L_d1");
  ok(!X.stillAdmitted(entry), "after the envelope is tightened the answer may not be reused");
  X.S.env = JSON.parse(saved); }
// imported settings are validated
{ ok(X.validateSettings({ cfg: { eps: 1 }, env: JSON.parse(JSON.stringify(D.envelopes)) }) === null, "a valid export is accepted");
  const env = JSON.parse(JSON.stringify(D.envelopes)); env.d2.raw.push("P0");
  ok(/raw data leave/.test(X.validateSettings({ cfg: {}, env }) || ""), "an envelope letting raw data leave is rejected");
  ok(X.validateSettings({ cfg: { eps: -3 }, env: D.envelopes }) !== null, "an out-of-range setting is rejected"); }
// every example plans without error
{ let n = 0; X.EXAMPLES.forEach((x) => { const c = X.ctxIsolated(x.cfg || {}); if (x.before) X.runSpec(x.before, c, false); const r = X.runSpec(x.spec, c, false); if (r.P.verdict) n++; }); ok(n === X.EXAMPLES.length, `all ${n} examples plan and execute`); }
console.log(fails ? `${fails} unit test(s) failed` : "all unit tests passed"); process.exit(fails ? 1 : 0);
