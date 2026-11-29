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

