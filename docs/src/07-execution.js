  /* ================================================================== execution on aggregates */
  function execute(P, ctx) {
    const r = rng(ctx.cfg.seed * 1009 + (++ctx.runs)), eps = ctx.cfg.eps, spec = P.spec, T = D.truth, m = MEASURES[spec.measure];
    const out = { kind: "value", rows: [], exact: null, note: "" };
    const nets = spec.orgs.filter((d) => d === "d2" || d === "d3");
    const hospRows = (d) => T["hosp_" + net(d)];
    if (P.cls === "linkage") {
      const b = 1 / eps; out.value = Math.max(0, T.both_networks + laplace(r, b)); out.margin = half95(b); out.exact = T.both_networks; out.unit = "patients treated in both networks";
      return out;
    }
    if (spec.measure === "deaths" || spec.measure === "stays") {
      // unit-level jobs: one contribution per patient (first stay), so the sensitivity is 1
      const key = spec.measure === "deaths" ? "pd" : "ps", b = 1 / eps;
      out.note = "Counted with one contribution per patient, as the job bounds it.";
      if (spec.group === "hospital") {
        out.kind = "bars"; out.unit = spec.measure === "deaths" ? "patients who died" : "patients";
        nets.forEach((d) => hospRows(d).slice(0, 8).forEach((h) => out.rows.push({ label: `${net(d)} · ${h.h}`, exact: h[key], value: Math.max(0, h[key] + laplace(r, b)), margin: half95(b) })));
      } else if (spec.group === "unit") {
        out.kind = "bars"; out.unit = "patients";
        const units = {};
        nets.forEach((d) => Object.entries(T["unit_p_" + net(d)]).forEach(([u, n]) => (units[u] = (units[u] || 0) + n)));
        Object.entries(units).sort((a, c) => c[1] - a[1]).forEach(([u, n]) => out.rows.push({ label: u, exact: n, value: Math.max(0, n + nets.reduce((a) => a + laplace(r, b), 0)), margin: half95(b) * Math.sqrt(nets.length) }));
      } else {
        let exact = 0;
        nets.forEach((d) => {
          const H = hospRows(d), tot = key === "pd" ? T["deaths_p_" + net(d)] : T["patients_" + net(d)];
          if (spec.filter.type === "hospital") exact += (H.find((x) => x.h === spec.filter.h) || { [key]: 0 })[key];
          else if (spec.filter.type === "except") exact += tot - (H.find((x) => x.h === spec.filter.h) || { [key]: 0 })[key];
          else if (spec.filter.type === "age75") exact += T["old75_" + net(d)];
          else exact += tot;
        });
        out.value = Math.max(0, exact + nets.reduce((a) => a + laplace(r, b), 0)); out.margin = half95(b * Math.sqrt(nets.length)); out.exact = exact;
        out.unit = spec.filter.type === "age75" ? "patients older than 75" : spec.measure === "deaths" ? "patients who died in ICU" : "ICU patients";
      }
    } else if (spec.measure === "los" && spec.stat === "mean") {
      const e2 = eps / 2, units = {};
      nets.forEach((d) => T["unit_" + net(d)].forEach((u) => { units[u.unit] = units[u.unit] || { n: 0, s: 0 }; units[u.unit].n += u.n; units[u.unit].s += u.sum; }));
      const noisyMean = (n, s) => { const ns = s + laplace(r, 30 / e2), nn = Math.max(1, n + laplace(r, 1 / e2)); return Math.max(0, Math.min(30, ns / nn)); };
      if (spec.group === "unit") {
        out.kind = "bars"; out.unit = "days";
        Object.entries(units).sort((a, c) => c[1].n - a[1].n).forEach(([u, x]) => out.rows.push({ label: u, exact: x.s / x.n, value: noisyMean(x.n, x.s), margin: half95(30 / e2) / x.n }));
      } else {
        const n = Object.values(units).reduce((a, x) => a + x.n, 0), s = Object.values(units).reduce((a, x) => a + x.s, 0);
        out.value = noisyMean(n, s); out.margin = half95(30 / e2) / n; out.exact = s / n; out.unit = "days (mean length of ICU stay)";
      }
    } else if (spec.measure === "los" && spec.stat === "median") {
      const med = (draw) => {
        const merged = [...Array(30).keys()].map((i) => nets.reduce((a, d) => a + Math.max(0, T["los_hist_" + net(d)][i] + draw()), 0));
        const tot = merged.reduce((a, c) => a + c, 0); let acc = 0;
        for (let i = 0; i < 30; i++) { if (acc + merged[i] >= tot / 2) return i + (tot / 2 - acc) / Math.max(merged[i], 1e-9); acc += merged[i]; }
        return 0;
      };
      out.value = med(() => laplace(r, 2 / eps));
      const sims = [...Array(300).keys()].map(() => med(() => laplace(r, 2 / eps))).sort((a, c) => a - c);
      out.margin = (sims[292] - sims[7]) / 2; out.exact = T.median_los; out.unit = "days (median length of ICU stay)";
    } else if (spec.measure === "ed") {
      const b = 1 / eps; let exact = 0; nets.forEach((d) => (exact += T["ed_" + net(d)]));
      out.value = Math.max(0, exact + nets.reduce((a) => a + laplace(r, b), 0)); out.margin = half95(b * Math.sqrt(nets.length)); out.exact = exact; out.unit = "stays admitted from the emergency department";
    } else if (spec.measure === "positives") {
      const b = 3 / eps;
      if (spec.group === "county") { out.kind = "bars"; out.unit = "positive tests"; T.pos_by_county.slice(0, 10).forEach((c) => out.rows.push({ label: c.k, exact: c.v, value: Math.max(0, c.v + laplace(r, b)), margin: half95(b) })); }
      else { const ex = T.pos_by_county.reduce((a, c) => a + c.v, 0); out.value = Math.max(0, ex + laplace(r, b)); out.margin = half95(b); out.exact = ex; out.unit = "positive tests"; }
    } else if (spec.measure === "trips") {
      const b = 2 / eps;
      if (spec.group === "origin") { out.kind = "bars"; out.unit = "trips"; T.trips_by_origin.slice(0, 10).forEach((c) => out.rows.push({ label: c.k, exact: c.v, value: Math.max(0, c.v + laplace(r, b)), margin: half95(b) })); }
      else { const ex = T.trips_by_origin.reduce((a, c) => a + c.v, 0); out.value = Math.max(0, ex + laplace(r, b)); out.margin = half95(b); out.exact = ex; out.unit = "cross-border trips"; }
    } else if (spec.measure === "stock") {
      out.kind = "bands"; out.unit = "ventilators"; const k = ctx.cfg.k;
      out.rows = T.stock.ventilator.map((w) => ({ label: w.k, exact: w.v, band: w.v < k ? `fewer than ${k}` : w.v < 5 * k ? `${k} to ${5 * k}` : `more than ${5 * k}` }));
    } else if (m.composite) {
      out.kind = "forecast";
      const series = T.pos_daily.map((p) => p.v);
      const ma = series.map((_, i) => series.slice(Math.max(0, i - 6), i + 1).reduce((a, c) => a + c, 0) / Math.min(7, i + 1));
      const origin = ma.indexOf(Math.max(...ma));
      const noisy = series.map((v) => Math.max(0, v + laplace(r, 3 / eps)));
      const win = noisy.slice(Math.max(0, origin - 6), origin + 1).map((v) => Math.log(v + 1));
      const n = win.length, mx = (n - 1) / 2, my = win.reduce((a, c) => a + c, 0) / n;
      const slope = win.reduce((a, y, i) => a + (i - mx) * (y - my), 0) / win.reduce((a, y, i) => a + (i - mx) ** 2, 0);
      const level = my + slope * mx, phi = 0.7;
      const trips = T.trips_daily.map((v) => v + laplace(r, 2 / eps));
      const recent = trips.slice(-14).reduce((a, c) => a + c, 0) / 14, base = trips.reduce((a, c) => a + c, 0) / trips.length;
      const imp = Math.max(0, Math.min(0.3, 0.05 * recent / Math.max(base, 1)));
      const units = [...T.unit_A, ...T.unit_B], losMean = units.reduce((a, u) => a + u.sum, 0) / units.reduce((a, u) => a + u.n, 0);
      let damp = 0;
      const fc = [...Array(10).keys()].map((h) => { damp += phi ** (h + 1); return Math.max(0, (Math.exp(level + slope * damp) - 1) * (1 + imp)); });
      out.hist = noisy.slice(Math.max(0, origin - 20), origin + 1);
      out.histExact = series.slice(Math.max(0, origin - 20), origin + 11);
      out.fc = fc; out.imp = imp; out.beds = fc.map((v) => v * T.icu_ratio * losMean); out.value = Math.max(...out.beds);
      out.dates = T.pos_daily.slice(Math.max(0, origin - 20), origin + 1).map((p) => p.d);
      const k = ctx.cfg.k; out.supply = T.stock.ventilator.filter((w) => w.v >= 5 * k).map((w) => w.k);
      out.unit = "ICU beds needed (peak over 10 days)";
    }
    return out;
  }

