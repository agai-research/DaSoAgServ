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
