  /* ================================================================== measures and query specification */
  const MEASURES = {
    deaths: { label: "ICU deaths", orgs: ["d2", "d3"], stats: ["count"], groups: ["none", "hospital"], filters: ["none", "hospital", "except"], sens: 1 },
    stays: { label: "ICU stays", orgs: ["d2", "d3"], stats: ["count"], groups: ["none", "hospital", "unit"], filters: ["none", "hospital", "except", "age75"], sens: 1 },
    los: { label: "Length of ICU stay (days)", orgs: ["d2", "d3"], stats: ["mean", "median"], groups: ["none", "unit"], filters: ["none"], sens: 30 },
    ed: { label: "Emergency admissions read from clinical notes", orgs: ["d2", "d3"], stats: ["count"], groups: ["none"], filters: ["none"], sens: 1, extractor: true },
    positives: { label: "Positive SARS-CoV-2 tests", orgs: ["d4"], stats: ["sum"], groups: ["none", "county"], filters: ["none"], sens: 3 },
    trips: { label: "Cross-border trips", orgs: ["d5"], stats: ["count"], groups: ["none", "origin"], filters: ["none"], sens: 2 },
    stock: { label: "Ventilator availability", orgs: ["d6"], stats: ["bands"], groups: ["warehouse"], filters: ["none"], sens: 0, form: "thresholded" },
    forecast: { label: "10-day ICU load forecast (workflow S1–S7)", orgs: ["d2", "d3", "d4", "d5", "d6"], stats: ["forecast"], groups: ["none"], filters: ["none"], composite: true }
  };
  const GROUP = { none: "No grouping", hospital: "Hospital", unit: "Unit type", county: "County", origin: "Origin region", warehouse: "Warehouse" };
  const FILTER = { none: "No filter", hospital: "One hospital", except: "All hospitals except one", age75: "Patients older than 75" };
  const OUTPUT = { aggregate: "Aggregate numbers", records: "Rows with patient identifiers", linked: "Patients matched across organisations" };
  const STAT = { count: "Count", sum: "Sum", mean: "Mean", median: "Median", bands: "Thresholded bands", forecast: "Forecast" };

  function classify(spec) {
    const m = MEASURES[spec.measure];
    if (spec.output === "records") return "record";
    if (spec.output === "linked") return "linkage";
    if (m.composite) return "composite";
    if (spec.stat === "median") return "holistic";
    return "aggregate";
  }
  const CLS = {
    aggregate: { label: "decomposable aggregate", color: COL.dp }, composite: { label: "multi-organisation workflow", color: COL.dp },
    holistic: { label: "holistic aggregate", color: COL.thresholded }, linkage: { label: "cross-organisation linkage", color: COL.raw },
    record: { label: "record-level request", color: COL.raw }
  };
  function describeSpec(s) {
    const m = MEASURES[s.measure], who = s.orgs.map((d) => D.orgs[d].short).join(" + ");
    const low = (t) => t.replace(/\b([A-Z][a-z]+)/g, (w) => w.toLowerCase());
    if (s.output === "records") return `List the individual records of ${low(m.label)} in ${who}${s.filter.type === "age75" ? " for patients older than 75" : ""}`;
    if (s.output === "linked") return `Count the patients present in both ${who}`;
    if (m.composite) return "Forecast regional ICU load for the next 10 days, accounting for imported cases, and plan supplies";
    let t = `${STAT[s.stat]} of ${low(m.label)} in ${who}`;
    if (s.group !== "none") t += ` by ${low(GROUP[s.group])}`;
    if (s.filter.type === "hospital") t += `, hospital ${s.filter.h}`;
    if (s.filter.type === "except") t += `, all hospitals except ${s.filter.h}`;
    if (s.filter.type === "age75") t += `, patients older than 75`;
    return t;
  }

