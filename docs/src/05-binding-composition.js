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

