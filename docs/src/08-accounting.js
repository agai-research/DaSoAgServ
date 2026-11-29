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


