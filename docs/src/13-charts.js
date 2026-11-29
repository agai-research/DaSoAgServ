  /* ================================================================== charts (ECharts) */
  const CHARTS = [];
  /* ECharts (1 MB) is loaded only when a chart is first needed. */
  let EC_WAIT = null;
  function withCharts(fn) {
    if (window.echarts) return fn();
    if (!EC_WAIT) EC_WAIT = new Promise((res, rej) => { const sc = document.createElement("script"); sc.src = "assets/vendor/echarts.min.js"; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); });
    EC_WAIT.then(fn, () => {});
  }
  function chartBars(el, rows, unit) {
    if (!window.echarts || !el) return;
    const dec = unit === "days" ? 2 : 0;
    el.style.height = Math.max(200, rows.length * 30 + 60) + "px";
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    const labels = rows.map((r) => r.label).reverse(), vals = rows.map((r) => +r.value.toFixed(dec)).reverse(), err = rows.map((r) => [Math.max(0, r.value - (r.margin || 0)), r.value + (r.margin || 0)]).reverse();
    c.setOption({ animationDuration: 500, grid: { left: 150, right: 60, top: 10, bottom: 30 }, textStyle: { fontFamily: "Atkinson Hyperlegible, sans-serif" },
      xAxis: { type: "value", name: unit, nameLocation: "middle", nameGap: 22, splitLine: { lineStyle: { color: "#e6eeee" } } },
      yAxis: { type: "category", data: labels, axisTick: { show: false } }, tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      series: [{ type: "bar", data: vals, itemStyle: { color: COL.dp, borderRadius: [0, 3, 3, 0] }, barWidth: "56%", label: { show: true, position: "right", distance: 26, color: COL.ink, fontSize: 11 } },
        { type: "custom", data: err.map((e, i) => [i, e[0], e[1]]), renderItem: (params, api) => { const y = api.value(0), a = api.coord([api.value(1), y]), b = api.coord([api.value(2), y]);
          return { type: "group", children: [{ type: "line", shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }, style: { stroke: COL.ink, lineWidth: 1.3 } }, { type: "line", shape: { x1: a[0], y1: a[1] - 5, x2: a[0], y2: a[1] + 5 }, style: { stroke: COL.ink } }, { type: "line", shape: { x1: b[0], y1: b[1] - 5, x2: b[0], y2: b[1] + 5 }, style: { stroke: COL.ink } }] }; },
          encode: { x: [1, 2], y: 0 }, z: 3, tooltip: { show: false } }] });
  }
  function chartForecast(el, o, exact) {
    if (!window.echarts || !el) return;
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    const n = o.hist.length + o.fc.length, x = [...Array(n).keys()].map((i) => (i < o.dates.length ? o.dates[i].slice(5) : `+${i - o.dates.length + 1}`));
    const pad = (arr, off) => [...Array(off).fill(null), ...arr, ...Array(Math.max(0, n - off - arr.length)).fill(null)];
    const series = [{ name: "Released positive tests (DP)", type: "line", data: pad(o.hist, 0), symbol: "none", lineStyle: { color: COL.dp, width: 2.2 }, itemStyle: { color: COL.dp } },
      { name: "Forecast (S5)", type: "line", data: pad([o.hist[o.hist.length - 1], ...o.fc], o.hist.length - 1), symbol: "none", lineStyle: { color: COL.ok, width: 2.2, type: "dashed" }, itemStyle: { color: COL.ok }, areaStyle: { color: "rgba(91,75,219,.08)" } }];
    if (exact) series.push({ name: "Exact values", type: "line", data: pad(o.histExact, 0), symbol: "none", lineStyle: { color: "#9aabb0", width: 1.5, type: "dotted" }, itemStyle: { color: "#9aabb0" } });
    c.setOption({ animationDuration: 500, textStyle: { fontFamily: "Atkinson Hyperlegible, sans-serif" }, grid: { left: 50, right: 20, top: 34, bottom: 30 }, legend: { top: 0, icon: "roundRect", itemHeight: 4 }, tooltip: { trigger: "axis" },
      xAxis: { type: "category", data: x, axisTick: { show: false } }, yAxis: { type: "value", splitLine: { lineStyle: { color: "#e6eeee" } } }, series,
      markLine: undefined });
  }
  function chartGauge(el, used, cap) {
    if (!window.echarts || !el) return;
    const c = window.echarts.init(el, null, { renderer: "svg" }); CHARTS.push(c);
    c.setOption({ series: [{ type: "gauge", min: 0, max: cap, startAngle: 210, endAngle: -30, progress: { show: true, width: 14, itemStyle: { color: used / cap > 0.8 ? COL.raw : COL.teal } }, axisLine: { lineStyle: { width: 14, color: [[1, "#e6eeee"]] } },
      axisTick: { show: false }, splitLine: { show: false }, axisLabel: { show: false }, pointer: { show: false },
      title: { offsetCenter: [0, "28%"], fontSize: 12, color: COL.muted }, detail: { offsetCenter: [0, "-4%"], fontSize: 26, fontFamily: "Space Grotesk, sans-serif", fontWeight: 700, color: COL.ink, formatter: (v) => v.toFixed(1) },
      data: [{ value: +used.toFixed(2), name: `ε used of cap ${cap}` }] }] });
  }
  window.addEventListener("resize", () => CHARTS.forEach((c) => { try { c.resize(); } catch (e) { } }));
  const disposeCharts = () => { while (CHARTS.length) { try { CHARTS.pop().dispose(); } catch (e) { } } };

