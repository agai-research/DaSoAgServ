  /* ================================================================== mechanisms */
  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const laplace = (r, b) => { const u = r() - 0.5; return -b * Math.sign(u) * Math.log(1 - 2 * Math.abs(u)); };
  const half95 = (b) => b * Math.log(20);
  const admits = (env, d, form, loc) => form === "public" || ((env[d] || {})[form] || []).includes(loc);
  const joinLabels = (...ls) => { const o = {}; ls.forEach((l) => Object.entries(l || {}).forEach(([d, f]) => { if (!o[d] || RANK[f] > RANK[o[d]]) o[d] = f; })); return o; };
  const reqLoc = (r) => D.requesters[r].loc;
  const net = (d) => (d === "d2" ? "A" : "B");

