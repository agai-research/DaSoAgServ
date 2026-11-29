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

