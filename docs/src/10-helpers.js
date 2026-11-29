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

