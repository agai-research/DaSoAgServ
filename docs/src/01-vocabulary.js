  /* ================================================================== vocabulary */
  const RANK = { public: 0, dp: 1, thresholded: 2, raw: 3 };
  const FORM = { raw: "raw data", thresholded: "thresholded bands", dp: "DP aggregate", public: "public" };
  const COL = { raw: "#e4572e", thresholded: "#d9901f", dp: "#2f6fde", public: "#6b7a90", ink: "#1b1f3b", muted: "#5b6178", line: "#dcdff0", teal: "#5b4bdb", ok: "#5b4bdb" };
  const LOC = {
    L_d1: "Health authority", L_d2: "Hospitals A", L_d3: "Hospitals B", L_d4: "Laboratories", L_d5: "Mobility operator", L_d6: "Supplier",
    E_AB: "Enclave A–B", P0: "AI provider, jurisdiction C", P1: "AI provider, jurisdiction A", L_r2: "Research team", L_r3: "Insurer"
  };
  const ORG_ICON = { d1: "building-bank", d2: "building-hospital", d3: "building-hospital", d4: "microscope", d5: "route", d6: "building-warehouse", r2: "school", r3: "briefcase" };
  const ORGS = ["d2", "d3", "d4", "d5", "d6"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (v, d = 0) => Number(v).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

