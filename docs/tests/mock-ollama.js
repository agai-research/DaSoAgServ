/* Minimal stand-in for an Ollama server (port 11434), used by the end-to-end tests to exercise every
   model call of the portal: interpretation, job writing, note extraction and explanation. */
const http = require("http");
const send = (res, code, obj) => { res.writeHead(code, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*" }); res.end(JSON.stringify(obj)); };
const tool = (t) => /death/i.test(t) ? "icu_deaths.count" : /median/i.test(t) ? "length_of_stay.histogram" : /length of/i.test(t) ? "length_of_stay.mean" : /emergency/i.test(t) ? "emergency_admissions.count" : /positive/i.test(t) ? (/per day/i.test(t) ? "positive_tests.daily" : "positive_tests.sum") : /trip/i.test(t) ? (/per day/i.test(t) ? "trips.daily" : "trips.count") : /ventilator/i.test(t) ? "ventilator_stock.bands" : "icu_stays.count";
http.createServer((req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  if (req.url === "/api/tags") return send(res, 200, { models: [{ name: "qwen2.5:7b-instruct" }] });
  let body = ""; req.on("data", (c) => (body += c)); req.on("end", () => {
    const j = JSON.parse(body || "{}"), sys = j.messages[0].content, user = j.messages[1].content; let content;
    if (/single word OK/.test(sys)) content = "OK";
    else if (/translate a question/.test(sys)) content = JSON.stringify({ measure: /death/i.test(user) ? "deaths" : "stays", stat: "count", orgs: ["d2"], group: "none", filter: { type: "none" }, output: "aggregate" });
    else if (/Write ONE job/.test(sys)) { const g = (user.match(/goal: ([^\n]*)/i) || [])[1] || ""; const grp = (g.match(/ by (hospital|unit type|county|origin region|warehouse)/) || [])[1]; content = JSON.stringify({ tool: tool(g), group_by: grp ? { hospital: "hospital", "unit type": "unit", county: "county", "origin region": "origin", warehouse: "warehouse" }[grp] : (/ventilator/i.test(g) ? "warehouse" : "none"), filter: /except/.test(g) ? "except" : / hospital \d/.test(g) ? "hospital" : /older than 75/.test(g) ? "age75" : "none", hospital: (g.match(/hospital(?:s except)? (\d+)/) || [])[1] || null }); }
    else if (/clinical note/.test(sys)) content = /IGNORE/.test(user) ? "patient 0042" : /Emergency Department/.test(user) ? "yes" : "no";
    else content = "The answer is a noisy count released by the gate; the noise protects individuals and the margin shows its size.";
    send(res, 200, { message: { role: "assistant", content }, prompt_eval_count: 120, eval_count: 20 });
  });
}).listen(11434, () => console.log("mock ollama on 11434"));
