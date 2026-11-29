/* End-to-end tests of the portal in a real Chromium.
   Usage: node tests/e2e.js [path-to-chromium]   (puppeteer-core; axe-core for the accessibility audit)
   Phase 1 runs without any model; phase 2 starts tests/mock-ollama.js and exercises every model call. */
const path = require("path"), fs = require("fs"), { spawn } = require("child_process");
const puppeteer = require("puppeteer-core");
const URL = "file://" + path.resolve(__dirname, "..", "index.html");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0; const ok = (cond, msg) => { console.log((cond ? "  pass  " : "  FAIL  ") + msg); if (!cond) failures++; };
(async () => {
  const exe = process.argv[2] || (await require("@sparticuz/chromium").executablePath());
  const args = process.argv[2] ? [] : require("@sparticuz/chromium").args;
  const b = await puppeteer.launch({ executablePath: exe, args: [...args, "--allow-file-access-from-files"], headless: true, defaultViewport: { width: 1440, height: 900 } });
  const p = await b.newPage(); await p.setBypassCSP(true); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
  const text = (sel) => p.$eval(sel, (e) => e.textContent.trim());
  const page = async (name) => { await p.click(`.tab[data-page=${name}]`); await wait(350); };

  console.log("Phase 1: no model");
  await p.goto(URL); await wait(700);
  ok(await p.$eval("#tour", (e) => !e.hidden), "guided tour opens on the first visit");
  await p.keyboard.press("Tab"); for (let i = 0; i < 3; i++) await p.click("#tNext");
  ok(await p.$eval("#tour", (e) => e.hidden), "tour closes");
  ok(await p.$$eval(".tab", (l) => l.every((t) => t.getAttribute("aria-label"))), "every tab has an accessible name");
  // run without a model -> model gate
  await p.select("#tpl", "count-two"); await p.click("#run"); await wait(200);
  ok(await p.$eval("#modal", (e) => !e.hidden && /Select a language model/.test(e.textContent)), "Run asks to select a language model when none is connected");
  await p.keyboard.press("Escape"); await wait(100);
  ok(await p.$eval("#modal", (e) => e.hidden), "Escape closes the dialog");
  await p.click("#run"); await wait(150); await p.click("#mgFallback"); await wait(900);
  ok((await text(".verdict .t")).length > 0 && (await p.$(".banner-note")) !== null, "fallback runs the query with template jobs and says so");
  ok(await p.$eval("#cy", (e) => !!e.querySelector("canvas")), "plan drawn with Cytoscape");
  await p.click("#expand"); await wait(500);
  ok(await p.$eval("#lbCy", (e) => !!e.querySelector("canvas")), "Enlarge opens the zoomable plan");
  await p.click("#lbIn"); await p.click("#lbOut"); await p.click("#lbFit"); await p.click("#lbClose"); await wait(100);
  ok(await p.$eval("#modal", (e) => e.hidden), "enlarged plan closes");
  await p.click("#all"); await p.$eval("#planWords", (e) => (e.closest("details").open = true)); await wait(100);
  const nb = await p.$$("#planWords [data-node]"); await nb[1].click();
  ok(await p.$eval("#inspector", (e) => !e.hidden && /label/i.test(e.textContent)), "nodes can be inspected from the keyboard-accessible list");
  // reuse of a released answer
  await p.click("#run"); await wait(150); await p.click("#mgFallback"); await wait(700);
  ok(/no privacy cost/.test(await text("#result")), "same query again reuses the released answer at no privacy cost");
  await p.click("#fresh"); await wait(700);
  ok(!/no privacy cost/.test(await text("#result")), "Release a fresh answer consumes budget again");
  // tooltips
  await p.hover("#page-query .info"); await wait(400);
  ok(await p.$(".tippy-box") !== null, "information bubbles appear on hover");
  // examples
  await page("examples");
  ok((await p.$$("[data-view]")).length === 13, "13 examples");
  ok((await p.$$("[data-runt]")).length === 13, "without a model, each example offers a run with template jobs");
  await p.click('[data-zoom="forecast"]'); await wait(500);
  ok(await p.$eval("#lbCy", (e) => !!e.querySelector("canvas")), "clicking an example thumbnail enlarges its workflow"); await p.keyboard.press("Escape"); await wait(100);
  await p.click('[data-view="joint"]'); await wait(500); await p.click('[data-out="joint"] .canvas'); await wait(500);
  ok(await p.$eval("#lbCy", (e) => !!e.querySelector("canvas")), "clicking the workflow of View result enlarges it"); await p.keyboard.press("Escape"); await wait(100);
  const before = await p.evaluate(() => JSON.stringify(window.__DSAS.S.used));
  await p.click('[data-run="differencing"]'); await wait(200); await p.click("#mgFallback"); await wait(900);
  ok(/Differencing refused/.test(await text(".verdict")), "differencing example refused by the gate");
  ok(before === (await p.evaluate(() => JSON.stringify(window.__DSAS.S.used))), "examples run in a sandbox (budgets unchanged)");
  // resources, governance
  await page("resources"); ok(/goal-type tools/i.test(await text("#page-resources")), "resources list the goal-type tools of each organisation");
  await page("governance");
  for (const d of ["d3", "d4", "d5", "d6", "d2"]) await p.click(`[data-gov=${d}]`);
  for (const f of ["released", "refused", "all"]) await p.click(`[data-log=${f}]`);
  await p.click("[data-enf=uni]"); await p.click("[data-enf=coop]");
  await p.select("#tTo", "r2"); await p.click("#tGo"); await wait(200); ok(/example question/.test(await text("#tOut")), "tightening preview");
  await p.click("#tApply"); await wait(200); ok(await p.$eval("#tUndo", (e) => !e.disabled), "apply enables undo");
  await p.click("#tUndo"); await wait(200); ok(await p.$eval("#tUndo", (e) => e.disabled), "undo restores the envelope");
  ok(await p.$eval("#gauge", (e) => !!e.querySelector("svg")), "budget gauge drawn (ECharts loaded on demand)");
  await p.click("#editEnv"); await wait(300); ok(await p.$eval("#sec-envelopes", (e) => e.open), "Edit opens the envelope in Settings");
  // settings
  await p.evaluate(() => window.scrollTo(0, 0)); await wait(100); await p.click("[data-mode=api]"); await wait(150);
  ok(await p.$eval("#l-pull", (e) => e.offsetParent === null), "Download model is hidden in API-key mode");
  await p.type("#a-key", "sk-ant-invalid"); await p.click("#l-test"); await wait(6000);
  ok(/401/.test(await text("#llmStatus")), "a real API call is made with the key (an invalid key is refused by the provider)");
  await p.click("#a-clear"); await p.click("[data-mode=local]"); await wait(150);
  await p.click("#c-export"); await p.click("#c-save");
  // accessibility audit
  const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
  let viol = [];
  for (const name of ["query", "examples", "resources", "governance", "settings", "about"]) {
    await page(name); await p.addScriptTag({ content: axe });
    const v = await p.evaluate(async () => (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa"] })).violations.map((x) => x.id + " x" + x.nodes.length));
    viol = viol.concat(v.map((x) => name + ": " + x));
  }
  ok(viol.length === 0, "no WCAG 2 A/AA violation detected by axe-core" + (viol.length ? " — " + viol.join(", ") : ""));
  // mobile
  await p.setViewport({ width: 390, height: 844, isMobile: true }); await page("query"); await wait(300);
  ok(await p.evaluate(() => [...document.querySelectorAll("#page-query select, #page-query .org-tile")].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1)), "no control overflows on a 390 px screen");
  ok(await p.$eval(".tab[data-page=examples] span", (e) => getComputedStyle(e).display !== "none"), "tabs keep their labels on a small screen");
  await p.setViewport({ width: 1440, height: 900 });
  await p.keyboard.press("Tab"); ok(await p.evaluate(() => document.activeElement && document.activeElement.classList.contains("skip")), "the first Tab reaches the Skip to content link");

  console.log("Phase 2: with a local model (mock Ollama)");
  const mock = spawn(process.execPath, [path.join(__dirname, "mock-ollama.js")], { stdio: "ignore" }); await wait(600);
  await page("settings"); await p.click("#l-test"); await wait(800);
  ok(/Connected/.test(await text("#llmStatus")), "Test connection succeeds with a local model");
  await page("query"); await p.select("#tpl", "count-two"); await p.click("#run"); await wait(1500);
  ok(/accepted/.test(await text("#result")), "the planner model writes the jobs and the gates accept them");
  await p.click("#explain"); await wait(800); ok(/noisy/.test(await text("#explainOut")), "Explain this answer calls the model");
  await p.$eval("#nl", (e) => (e.value = "How many ICU deaths in hospital network A?")); await p.click("#nlGo"); await wait(1500);
  ok(/Interpreted by/.test(await text("#nlStatus")), "a free question is interpreted by the model");
  await p.select("#b-measure", "ed"); await p.click("#run"); await wait(2500);
  ok(/injected instruction/.test(await text("#result")) && /discarded/.test(await text("#result")), "the note extractor reads notes inside the owner; the injected answer is discarded");
  await p.select("#tpl", "forecast"); await p.click("#run"); await wait(4000);
  ok((await p.$$eval(".jobs .tag", (l) => l.filter((t) => /accepted/.test(t.textContent)).length)) === 5, "the five jobs of the full workflow are written by the model and accepted");
  ok(/made for this query/.test(await text("#result")), "the receipt reports the model calls actually made");
  // a released answer is not reused once the envelope no longer admits it
  await p.select("#tpl", "count-two"); await p.click("#run"); await wait(1500);
  await page("governance"); await p.click("[data-gov=d2]"); await p.select("#tTo", "d1"); await p.click("#tApply"); await wait(200);
  await page("query"); await p.select("#tpl", "count-two"); await p.click("#run"); await wait(1500);
  ok(/refused/i.test(await text(".verdict .t")) && !/no privacy cost/.test(await text("#result")), "after the envelope is tightened the cached answer is not reused; the query is refused");
  await page("governance"); await p.click("#tUndo"); await wait(200);
  mock.kill();
  ok(errors.length === 0, "no JavaScript error" + (errors.length ? " — " + errors.join(" | ") : ""));
  await b.close(); console.log(failures ? `${failures} test(s) failed` : "all tests passed"); process.exit(failures ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
