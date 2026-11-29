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

