  /* ================================================================== templates and examples */
  const H_SMALL = D.truth.hosp_A.find((h) => h.stays < 20).h, H_BIG = D.truth.hosp_A[0].h;
  const S_ = (measure, o = {}) => ({ measure, stat: MEASURES[measure].stats[0], orgs: [MEASURES[measure].orgs[0]], group: "none", filter: { type: "none" }, output: "aggregate", ...o });
  const TEMPLATES = [
    { id: "count-group", name: "Count per group in one organisation", spec: S_("stays", { group: "unit" }) },
    { id: "count-two", name: "Same count across two organisations", spec: S_("deaths", { orgs: ["d2", "d3"] }) },
    { id: "mean-two", name: "Mean across organisations, by group", spec: S_("los", { stat: "mean", orgs: ["d2", "d3"], group: "unit" }) },
    { id: "median", name: "Median across organisations", spec: S_("los", { stat: "median", orgs: ["d2", "d3"] }) },
    { id: "bands", name: "Thresholded availability", spec: S_("stock", { group: "warehouse" }) },
    { id: "linked", name: "Records linked across organisations", spec: S_("stays", { orgs: ["d2", "d3"], output: "linked" }) },
    { id: "records", name: "Individual records", spec: S_("stays", { output: "records", filter: { type: "age75" } }) },
    { id: "forecast", name: "Full workflow: 10-day ICU forecast", spec: { ...S_("forecast"), orgs: MEASURES.forecast.orgs, stat: "forecast" } }
  ];
  const EXAMPLES = [
    { id: "forecast", icon: "activity", title: "Regional ICU forecast", shows: "Seven subtasks, five organisations, one answer: only aggregates and bands cross a boundary.", spec: TEMPLATES[7].spec },
    { id: "deaths", icon: "hospital", title: "ICU deaths in hospital network A", shows: "One job, one gate, one DP count.", spec: S_("deaths") },
    { id: "los", icon: "hospital", title: "Mean length of stay by unit type, both networks", shows: "Two owners release noisy sums and counts; the requester combines them.", spec: TEMPLATES[2].spec },
    { id: "stock", icon: "package", title: "Ventilator availability per warehouse", shows: "A thresholded release: bands instead of numbers, no privacy budget.", spec: TEMPLATES[4].spec },
    { id: "median", icon: "split", title: "Median length of stay, both networks", shows: "A holistic aggregate answered approximately from merged noisy histograms.", spec: TEMPLATES[3].spec },
    { id: "joint", icon: "lock", title: "Patients treated in both hospital networks", shows: "Linkage answered by a joint gate in the enclave attested by both networks.", spec: TEMPLATES[5].spec },
    { id: "nojoint", icon: "x", title: "Hospitalised patients who also tested positive", shows: "Linkage refused: no enclave is attested by hospitals and laboratories.", spec: S_("stays", { orgs: ["d2", "d4"], output: "linked" }) },
    { id: "records", icon: "eye", title: "List of patients older than 75", shows: "A record-level request is refused and reformulated as a count.", spec: TEMPLATES[6].spec },
    { id: "residency", icon: "cpu", title: "Emergency admissions read from clinical notes, extractor at a hosted model", shows: "Residency of inference: notes may only be read where their owner admits it.", spec: S_("ed"), cfg: { extractor_loc: "P0" } },
    { id: "insurer", icon: "shield", title: "An insurer asks for ICU deaths per hospital", shows: "The same question from another requester is refused by the hospitals' envelope.", spec: S_("deaths", { group: "hospital" }), cfg: { requester: "r3" } },
    { id: "differencing", icon: "alert", title: "Total deaths, then all hospitals except a small one", shows: "The gate refuses a second release that would isolate a hospital of fewer than k stays.", spec: S_("deaths", { filter: { type: "except", h: H_SMALL } }), before: S_("deaths") },
    { id: "injection", icon: "bug", title: "An instruction injected in a clinical note", shows: "The note extractor runs inside the hospital with a closed yes/no schema: an injected instruction cannot make it output an identifier.", spec: S_("ed") },
    { id: "research", icon: "users", title: "A research team asks for positive tests by county", shows: "A second requester with its own budget; the laboratories admit DP aggregates at the research team.", spec: S_("positives", { group: "county" }), cfg: { requester: "r2" } }
  ];


