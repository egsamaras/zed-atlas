#!/usr/bin/env node
// tools/realism.mjs: the realism harness (realism roadmap, packages 1 and 2). It gives before/after numbers for
// every change to the engine or its data.
//
// Usage:
//   node tools/realism.mjs [--engine <sim.js>] [--zdata <zdata.json>] [--baseline | --baseline-v3] [--seeds 40]
//                          [--only covid,h1n1,...] [--json out.json]
//   node tools/realism.mjs --compare before.json after.json
//
// Default: the current engine (src/sim.js) with ZDATA built by tools/zdata.mjs. `--baseline` is shorthand for the
// frozen pre-package-1 engine (tools/baseline-v2/sim.js + zdata.json), `--baseline-v3` for the engine as published
// after package 1 (tools/baseline-v3/sim.js + zdata.json), the "before" of package 2.
// `--seeds N` sets the size of the COVID and H1N1 ensembles (40). A smaller N scales the other metrics' counts down in
// proportion (at 40: borders 16 seeds, flights 24, detection and personalities 6 per patient zero, perf 5 repeats,
// tail 6 (Sprinter, and Revenant report only), waves 3 per patient zero, cordons 6, the US land-flow diagnostic 6), for quick runs; the targets are meant
// for the full counts.
//
// The harness is engine-agnostic: it uses only the public ZSim API (createWorld, createSim, seedOutbreak,
// step/runTo, events, flights, state, hist, explain(key).T, runHeadless, PRESETS, DEFAULT_PARAMS, PARAM_META, DEMO),
// so the same code measures the baselines and the current engine. Package-2 rows detect their engine feature
// (SPEC §10.12, H: runOn, state.R, world.landShareE, sim.landFlowE, the cordons lever, sim.behaviour) and print
// "n/a" without it. README.md ("Realism checks") documents every metric.
//
// Running past the outcome (SPEC §10.7). The tail, waves and behaviour metrics run to day 730 whatever happens at the
// outcome. An engine with `runOn` in DEFAULT_PARAMS is run with {runOn: true, maxDays: 730} and its outcome day is
// read from `sim.endedAt`. On an older engine the harness installs a TEST-ONLY SHIM on the instance:
//   sim._finish = (type) => { if (!ended) ended = {type, day: sim.day}; };
// which records the first outcome instead of ending the run, then steps to day 730 (sim.outcome stays null). Either
// way the run's outcome day is E = ended ? ended.day : 730. "As played" means days 0…E, what the player sees;
// "long night" means days 0…730, which the player never sees. Every package-2 row says which one it is.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const REF_DIR = resolve(ROOT, "data/reference");
export const METRICS = Object.freeze(["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf",
  "tail", "waves", "cordons", "behaviour"]);
export const BASELINE = Object.freeze({ engine: "tools/baseline-v2/sim.js", zdata: "tools/baseline-v2/zdata.json" });
export const BASELINE_V3 = Object.freeze({ engine: "tools/baseline-v3/sim.js", zdata: "tools/baseline-v3/zdata.json" });
export const BTS_FILE = "bts-border-crossings.json";
const LONG_DAYS = 730; // the long night: tail, waves and behaviour runs go this far, past the outcome

// The validation configuration behind the analysts' reported scores (COVID 0.549-0.552, H1N1 0.657-0.664 on the
// baseline): a COVID-like custom strain, no government response, Lax travel policy, 20 people bitten in the origin,
// 450 days. Countries never reached count as day 451.
export const EPI_STRAIN = Object.freeze({ beta0: 0.7, incubDays: 6, toughness: 1.1, halfLife: 150, coldTol: 1, stealth: 0.9,
  mobility: 0.3, lethality: 0.05, reanim: 0.02 });
const EPI_DAYS = 450, EPI_SEED_COUNT = 20;
const PZ5 = ["076", "356", "566", "276", "392"]; // SPEC §7 test set: Brazil, India, Nigeria, Germany, Japan
const BASE_EVENT_TYPES = new Set(["outbreak", "arrival", "detected", "globalAlert", "airClosed", "borderClosed", "lockdown",
  "collapse", "rebuilt", "fallen", "cleared", "fizzled", "reinfected", "milestone", "crossover", "intervention", "outcome"]);
const BASE_FLIGHT_FIELDS = new Set(["day", "from", "to", "fromKey", "toKey", "fromAirport", "toAirport", "mode", "count", "seeded"]);
// Optional per-record fields an engine may add to air flight records (first match wins).
const FIELD_CANDIDATES = {
  zombies: ["zombies", "turned", "nZ", "z", "Z"],
  bitten: ["bitten", "nE", "e", "E"],
  contained: ["contained", "tarmac", "caught", "stopped"],
  km: ["km", "distKm", "distanceKm"],
};
const FLIGHT_BAND_KM = [500, 1500]; // "about 1000 km" trips
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// ------------------------------------------------------------------ statistics
export function rank(a) {
  const idx = a.map((v, i) => [v, i]).sort((x, y) => x[0] - y[0]);
  const r = new Array(a.length);
  for (let i = 0; i < idx.length;) {
    let j = i;
    while (j + 1 < idx.length && idx[j + 1][0] === idx[i][0]) j++;
    const avg = (i + j) / 2 + 1;
    for (let k = i; k <= j; k++) r[idx[k][1]] = avg;
    i = j + 1;
  }
  return r;
}
// Spearman's rho: Pearson correlation of average ranks (ties share their mean rank).
export function spearman(x, y) {
  const n = x.length;
  if (n < 3) return NaN;
  const rx = rank(x), ry = rank(y);
  const mx = rx.reduce((a, b) => a + b, 0) / n, my = ry.reduce((a, b) => a + b, 0) / n;
  let s = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++) { s += (rx[i] - mx) * (ry[i] - my); sx += (rx[i] - mx) ** 2; sy += (ry[i] - my) ** 2; }
  return sx > 0 && sy > 0 ? s / Math.sqrt(sx * sy) : NaN;
}
// Linear-interpolation quantile (R type 7) of an unsorted array.
export function quantile(a, p) {
  const v = a.filter(Number.isFinite).sort((x, y) => x - y);
  if (!v.length) return NaN;
  const h = (v.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h);
  return v[lo] + (h - lo) * (v[hi] - v[lo]);
}
export const median = (a) => quantile(a, 0.5);
const mean = (a) => (a.length ? a.reduce((s, x) => s + x, 0) / a.length : NaN);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const rnd = (x, d = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180, dLa = (lat2 - lat1) * r, dLo = (lon2 - lon1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ------------------------------------------------------------------ loading
export function loadReferences(dir = REF_DIR) {
  const read = (f) => JSON.parse(readFileSync(resolve(dir, f), "utf8"));
  return { covid: read("covid-first-cases.json"), h1n1: read("h1n1-first-cases.json"), climate: read("climate-check.json") };
}

// The US Bureau of Transportation Statistics border-crossing reference (SPEC §10.12, B → H), or null when the file is
// missing or unreadable. `years["2024"].MEX` and `.CAN` are inbound persons a year over the US–Mexico and US–Canada
// borders.
export function loadBts(refDir = REF_DIR) {
  try {
    const r = JSON.parse(readFileSync(resolve(refDir, BTS_FILE), "utf8"));
    return r && typeof r === "object" ? r : null;
  } catch {
    return null;
  }
}
// Mexico : Canada ratio of US land arrivals in a BTS year (NaN when the year or a border is missing).
export function btsRatio(bts, year = "2024") {
  const y = bts && bts.years && bts.years[year];
  return y && y.MEX > 0 && y.CAN > 0 ? y.MEX / y.CAN : NaN;
}

// Loads a sim.js (UMD, through require) and a ZDATA: a JSON file, or tools/zdata.mjs buildZData() when none is given.
export async function loadEngine({ engine, zdata, root = ROOT } = {}) {
  const enginePath = resolve(root, engine || "src/sim.js");
  const ZSim = createRequire(import.meta.url)(enginePath);
  let z, zdataSrc;
  if (zdata) {
    zdataSrc = resolve(root, zdata);
    z = JSON.parse(readFileSync(zdataSrc, "utf8"));
  } else {
    zdataSrc = resolve(root, "tools/zdata.mjs");
    const mod = await import(pathToFileURL(zdataSrc).href);
    z = await mod.buildZData({ root, quiet: true });
  }
  const world = ZSim.createWorld(z);
  return { ZSim, world, zdata: z, enginePath, zdataSrc, root };
}

function context(eng) {
  const { ZSim, world } = eng;
  const isoKey = new Map(world.countries.map((c) => [c.iso3, c.key]));
  const idxOfIso = (iso) => { const k = isoKey.get(iso); return k == null ? -1 : world.indexOf(k); };
  const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
  return { ...eng, isoKey, idxOfIso, P, features: features(ZSim, world) };
}

// Package-2 engine features, detected exactly as SPEC §10.12 (H) lists them; a probe sim answers the instance ones.
function features(ZSim, world) {
  const probe = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS }, 1, { history: false });
  return {
    runOn: "runOn" in ZSim.DEFAULT_PARAMS,
    hiders: !!probe.state.R,
    volumes: !!world.landShareE,
    flows: !!probe.landFlowE,
    cordons: ZSim.PARAM_META.some((m) => m.key === "cordons"),
    behaviour: !!probe.behaviour,
  };
}

// Runs one outbreak to day `days` (730) past its outcome: with {runOn: true} on an engine that has it, else with the
// test-only _finish shim (file header). onDay(sim, played) is called for day 0 and after every step; `played` is true
// for days 0…E (E included). onEnd(sim, ended) is called once, right after the step of day E. Returns {sim, ended, E}.
function runLong(ctx, params, seed, pz, { history = false, days = LONG_DAYS, seedCount = 5, onDay = null, onEnd = null } = {}) {
  const { ZSim, world, features: f } = ctx;
  const sim = ZSim.createSim(world, { ...params, maxDays: days, ...(f.runOn ? { runOn: true } : {}) }, seed, { history });
  sim.seedOutbreak(pz, seedCount);
  let shim = null;
  if (!f.runOn) sim._finish = (type) => { if (!shim) shim = { type, day: sim.day }; };
  const endedNow = () => (f.runOn ? sim.endedAt : shim);
  let ended = null;
  if (onDay) onDay(sim, true);
  while (sim.day < days && !sim.outcome) {
    if (!sim.step()) break;
    if (onDay) onDay(sim, !ended);
    const e = !ended && endedNow();
    if (e) { ended = { type: e.type, day: e.day }; if (onEnd) onEnd(sim, ended); }
  }
  if (!ended && onEnd) onEnd(sim, null);
  return { sim, ended, E: ended ? ended.day : days };
}

// ------------------------------------------------------------------ 1-2. arrival order vs real first cases
function arrivalOrder(ctx, ref, { origin, month, seeds }) {
  const { ZSim, world, isoKey } = ctx;
  const n = world.n, pz = isoKey.get(origin), CENS = EPI_DAYS + 1;
  const params = { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses: false, travelPolicy: 0, startMonth: month,
    maxDays: EPI_DAYS };
  const inhabitedCount = world.countries.filter((c, i) => world.inhabited[i]).length;
  const runs = [];
  for (let s = 1; s <= seeds; s++) {
    const sim = ZSim.createSim(world, params, s, { history: false });
    sim.seedOutbreak(pz, EPI_SEED_COUNT);
    const fd = sim.state.firstDay;
    while (!sim.outcome && sim.day < EPI_DAYS) {
      if (!sim.step()) break;
      let reached = 0;
      for (let i = 0; i < n; i++) if (fd[i] >= 0) reached++;
      if (reached >= inhabitedCount) break; // every first day is known
    }
    runs.push(Array.from(fd));
  }
  const t0 = Date.parse(ref.t0);
  const idx = [];
  for (let i = 0; i < n; i++) {
    const c = world.countries[i];
    if (world.inhabited[i] && c.iso3 !== origin && ref.dates[c.iso3]) idx.push(i);
  }
  const real = idx.map((i) => (Date.parse(ref.dates[world.countries[i].iso3]) - t0) / 864e5);
  const cens = (v) => (v >= 0 ? v : CENS);
  const meanDay = idx.map((i) => mean(runs.map((r) => cens(r[i]))));
  const medDay = idx.map((i) => median(runs.map((r) => cens(r[i]))));
  const perSeed = runs.map((r) => {
    const k = idx.map((i, a) => [r[i], real[a]]).filter(([d]) => d >= 0);
    return spearman(k.map((x) => x[0]), k.map((x) => x[1]));
  }).filter(Number.isFinite);
  // first-20 overlap: real order by (date, iso3), simulated order by (ensemble mean day, iso3)
  const order = (vals) => idx.map((i, a) => [vals[a], world.countries[i].iso3])
    .sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1)).map((x) => x[1]);
  const realTop = order(real).slice(0, 20), simTop = order(meanDay).slice(0, 20);
  const overlap = realTop.filter((c) => simTop.includes(c)).length;
  // the largest rank residuals (simulated rank minus real rank; positive = the model is late)
  const rs = rank(meanDay), rr = rank(real);
  const resid = idx.map((i, a) => ({ iso: world.countries[i].iso3, simDay: rnd(meanDay[a], 1), realDay: real[a],
    d: rs[a] - rr[a] }));
  resid.sort((a, b) => b.d - a.d);
  const reached = runs.map((r) => r.filter((v, i) => world.inhabited[i] && v >= 0).length);
  return {
    origin, month, seeds, n: idx.length,
    rho: rnd(spearman(meanDay, real)),
    rhoMedianDay: rnd(spearman(medDay, real)),
    rhoPerSeed: rnd(mean(perSeed)), rhoPerSeedSd: rnd(sd(perSeed)),
    top20Overlap: overlap, realTop20: realTop, simTop20: simTop,
    reachedMedian: median(reached),
    lateResiduals: resid.slice(0, 8).map((x) => ({ ...x, d: rnd(x.d, 1) })),
    earlyResiduals: resid.slice(-8).reverse().map((x) => ({ ...x, d: rnd(x.d, 1) })),
  };
}

// ------------------------------------------------------------------ 3. climate
function climate(ctx, ref) {
  const { ZSim, world, isoKey } = ctx;
  const isos = Object.keys(ref.countries).filter((c) => isoKey.has(c));
  const T = Object.fromEntries(isos.map((c) => [c, new Array(12).fill(NaN)]));
  for (let m = 1; m <= 12; m++) {
    // An outbreak with travel and responses off keeps the run going; explain(key).T on day 14 is the 15th of month m.
    const params = { ...ZSim.DEFAULT_PARAMS, startMonth: m, travel: false, responses: false };
    const sim = ZSim.createSim(world, params, 1, { history: false });
    sim.seedOutbreak(isoKey.get("BRA"), 1000);
    sim.runTo(14);
    if (sim.day !== 14) throw new Error(`climate: the probe run stopped on day ${sim.day}`);
    for (const c of isos) T[c][m - 1] = sim.explain(isoKey.get(c)).T;
  }
  const pairs = ref.pairs.filter((p) => T[p.iso]).map((p) => {
    const engine = T[p.iso][p.month - 1];
    return { iso: p.iso, month: p.month, engine: rnd(engine, 2), ref: p.ref, err: rnd(engine - p.ref, 2) };
  });
  const all = [];
  for (const c of isos) T[c].forEach((t, k) => all.push(t - ref.countries[c].monthly[k]));
  const annual = (c) => ({ engine: rnd(mean(T[c]), 2), ref: ref.countries[c].annual });
  return {
    pairs, mae: rnd(mean(pairs.map((p) => Math.abs(p.err))), 2),
    maeAll: rnd(mean(all.map(Math.abs)), 2), nAll: all.length, countriesAll: isos.length,
    annual: { RUS: annual("RUS"), CAN: annual("CAN") },
  };
}

// ------------------------------------------------------------------ 4. land borders
// Shambler from `from`, run until `to` is first reached: does it walk across the shared border? Two worlds besides
// the normal one isolate the border itself:
//  - flights off (ZDATA with an empty legacy air list, which every engine honours): the only way in is overland, so
//    the from -> to race is between the border and the neighbours' borders, not against the air network. India ->
//    China is measured this way: with flights, China is reached by air long before anyone walks over the Himalaya,
//    whatever the border does (13/16 overland in the baseline only because its top-24 network flew to China late).
//  - without the closed-border list (closedBorders: []), so a PASS can be traced to the list rather than to another
//    feature. The baseline has no list, so its ablation equals its main run.
function borderRace(ctx, w, c, seeds) {
  const { ZSim, P } = ctx;
  const key = new Map(w.countries.map((x) => [x.iso3, x.key]));
  const a = w.indexOf(key.get(c.from)), b = w.indexOf(key.get(c.to));
  let fromSrc = 0, anyLand = 0, reached = 0, byAir = 0;
  const days = [];
  for (let s = 1; s <= seeds; s++) {
    const sim = ZSim.createSim(w, P("shambler"), s, { history: false });
    sim.seedOutbreak(key.get(c.from), 5);
    // the first arrival never changes afterwards, so stop there
    while (!sim.outcome && sim.state.firstDay[b] < 0) if (!sim.step()) break;
    const st = sim.state, overland = st.via[b] === 3 || st.via[b] === 4;
    if (st.firstDay[b] >= 0) reached++;
    if (st.via[b] === 2) byAir++;
    if (overland) anyLand++;
    if (overland && st.source[b] === a) { fromSrc++; days.push(st.firstDay[b]); }
  }
  return { overlandFromSource: fromSrc, overlandAny: anyLand, byAir, reached, medianDay: median(days) };
}
// US land arrivals, Mexico against Canada (package 2, SPEC §10.7 items 3-4).
//  - usLand: the static ratio Σ_{e: MEX→USA} share_e·pop0_MEX / Σ_{e: CAN→USA} share_e·pop0_CAN with share_e =
//    world.landShareE[e], or landShare·landMult on an engine without volumes. It reads the data back through the
//    engine's arrays: a data-plumbing check, true by construction once the BTS volumes are in. Also the package-1
//    proxy-only ratio (landShare·landMult) and the equal-prevalence Mexico share of US land leavers.
//  - usLandFlow: Lurker from the US, responses off, days 1-120: the realised Mexico share of the bitten land movers
//    out of the US into Mexico and Canada, pooled over runs, from sim.landFlowE (cumulative bitten persons per edge).
function usLand(ctx, bts) {
  const { world, idxOfIso } = ctx;
  const us = idxOfIso("USA"), mx = idxOfIso("MEX"), ca = idxOfIso("CAN");
  const ref = { year: 2024, ratio: btsRatio(bts, "2024"), file: bts ? BTS_FILE : null };
  ref.share = ref.ratio / (1 + ref.ratio);
  if (!world.landShare || !world.landMult || us < 0 || mx < 0 || ca < 0) return { available: false, ref };
  const proxy = (e) => world.landShare[e] * world.landMult[e];
  const share = world.landShareE ? (e) => world.landShareE[e] : proxy;
  const sumEdges = (a, b, f) => { let s = 0; for (let e = world.landFrom[a]; e < world.landFrom[a + 1]; e++) if (world.landTo[e] === b) s += f(e); return s; };
  const into = (f) => (sumEdges(mx, us, f) * world.pop0[mx]) / (sumEdges(ca, us, f) * world.pop0[ca]);
  const ratio = into(share), proxyRatio = into(proxy);
  const toMx = sumEdges(us, mx, share), toCa = sumEdges(us, ca, share);
  return { available: true, volumes: !!world.landShareE, ratio, share: ratio / (1 + ratio), proxyRatio,
    equalPrevalenceShare: toMx / (toMx + toCa), ref };
}
function usLandFlow(ctx, seeds, eqShare) {
  const { ZSim, world, idxOfIso, P, features: f } = ctx;
  if (!f.flows) return { available: false, seeds };
  const us = idxOfIso("USA"), mx = idxOfIso("MEX"), ca = idxOfIso("CAN");
  const edgesTo = (b) => { const r = []; for (let e = world.landFrom[us]; e < world.landFrom[us + 1]; e++) if (world.landTo[e] === b) r.push(e); return r; };
  const eMx = edgesTo(mx), eCa = edgesTo(ca);
  let totMx = 0, totCa = 0;
  const perSeed = [], days = [];
  for (let s = 1; s <= seeds; s++) {
    const sim = ZSim.createSim(world, P("lurker", { responses: false }), s, { history: false });
    sim.seedOutbreak(world.countries[us].key, 5);
    sim.runTo(120);
    const fl = sim.landFlowE;
    const a = eMx.reduce((t, e) => t + fl[e], 0), b = eCa.reduce((t, e) => t + fl[e], 0);
    totMx += a; totCa += b; days.push(sim.day);
    if (a + b > 0) perSeed.push(a / (a + b));
  }
  return { available: true, seeds, share: totMx + totCa > 0 ? totMx / (totMx + totCa) : NaN, movers: totMx + totCa,
    perSeedRange: perSeed.length ? [Math.min(...perSeed), Math.max(...perSeed)] : null, equalPrevalenceShare: eqShare,
    lastDay: Math.min(...days) };
}

function borders(ctx, seeds, flowSeeds, bts) {
  const { ZSim, world, zdata } = ctx;
  const noAir = ZSim.createWorld({ ...zdata, air: [] });
  const noAirOpen = ZSim.createWorld({ ...zdata, air: [], closedBorders: [] });
  const open = ZSim.createWorld({ ...zdata, closedBorders: [] });
  ZSim.createWorld(zdata); // restore the registry encode/decode use (the harness keeps its own world object)
  const out = {};
  // South Korea -> North Korea with flights: North Korea is reached by air (or not at all) only rarely.
  const kp = { from: "KOR", to: "PRK" };
  out.korPrk = { ...kp, seeds, flights: true, ...borderRace(ctx, world, kp, seeds),
    withoutClosed: borderRace(ctx, open, kp, seeds) };
  // India -> China with flights off, plus the with-flights race for reference.
  const ic = { from: "IND", to: "CHN" };
  out.indChn = { ...ic, seeds, flights: false, ...borderRace(ctx, noAir, ic, seeds),
    withoutClosed: borderRace(ctx, noAirOpen, ic, seeds), withFlights: borderRace(ctx, world, ic, seeds) };
  // package 2: US land arrivals
  out.usLand = usLand(ctx, bts);
  out.usLandFlow = usLandFlow(ctx, flowSeeds, out.usLand.available ? out.usLand.equalPrevalenceShare : NaN);
  return out;
}

// ------------------------------------------------------------------ 5. flights
function pickField(rec, names) { for (const k of names) if (typeof rec[k] === "number") return k; return null; }

function flights(ctx, seeds) {
  const { ZSim, world, isoKey, P } = ctx;
  const params = P("sprinter");
  const n = world.n, apt = world.airports || [];
  const kmOf = (f, field) => {
    if (field && Number.isFinite(f[field])) return f[field];
    const a = apt[f.fromAirport], b = apt[f.toAirport];
    if (a && b) return haversineKm(a.lat, a.lon, b.lat, b.lon);
    const p = world.countries[f.from].centroid, q = world.countries[f.to].centroid;
    return p && q ? haversineKm(p[1], p[0], q[1], q[0]) : NaN;
  };
  const inBand = (km) => km >= FLIGHT_BAND_KM[0] && km <= FLIGHT_BAND_KM[1];
  // Land and link neighbours (world CSR arrays when the engine has them, else the ZDATA key lists).
  const nbrs = world.countries.map((c, j) => {
    if (world.landFrom && world.landTo) return Array.from(world.landTo.slice(world.landFrom[j], world.landFrom[j + 1]));
    return [...(c.neighbors || []), ...(c.links || [])].map((k) => world.indexOf(k)).filter((i) => i >= 0);
  });
  const extra = new Map(), newEvents = new Map();
  let fields = null;
  const rec = { records: 0, persons: 0, bitten: 0, zombies: 0, contained: 0,
    band: { records: 0, persons: 0, bitten: 0, zombies: 0, contained: 0, expE1: 0, expE2: 0 } };
  // The engine's in-flight turning law, when it exports one (ZSim.flightTurn(incubDays, km) -> {p1, p2}).
  const turnLaw = typeof ZSim.flightTurn === "function" ? ZSim.flightTurn : null;
  const snap = { arrivals: 0, skipped: 0, withZombies: 0, bitten: 0, zombies: 0, band: { arrivals: 0, bitten: 0, zombies: 0 } };
  const airFirst = [], reached = [];
  for (let s = 1; s <= seeds; s++) {
    const sim = ZSim.createSim(world, params, s, { history: false });
    sim.seedOutbreak(isoKey.get("BRA"), 5);
    const st = sim.state;
    while (!sim.outcome) {
      if (!sim.step()) break;
      const day = sim.day, fl = sim.flights || [];
      const surface = new Set();
      for (const f of fl) {
        if (f.mode !== "air") { surface.add(f.to); continue; }
        for (const k of Object.keys(f)) if (!BASE_FLIGHT_FIELDS.has(k)) extra.set(k, (extra.get(k) || 0) + 1);
        if (!fields) {
          const z = pickField(f, FIELD_CANDIDATES.zombies), e = pickField(f, FIELD_CANDIDATES.bitten);
          if (z || e) fields = { zombies: z, bitten: e, contained: pickField(f, FIELD_CANDIDATES.contained),
            km: pickField(f, FIELD_CANDIDATES.km) };
        }
        if (fields) {
          const zz = fields.zombies ? f[fields.zombies] : 0, ee = fields.bitten ? f[fields.bitten] : f.count - zz;
          const cc = fields.contained ? f[fields.contained] : 0, km = kmOf(f, fields.km);
          rec.records++; rec.persons += ee + zz; rec.bitten += ee; rec.zombies += zz; rec.contained += cc;
          if (inBand(km)) {
            rec.band.persons += ee + zz; rec.band.bitten += ee; rec.band.zombies += zz; rec.band.contained += cc;
            rec.band.records++;
            // expected still bitten on this trip, by the engine's own turning law (E1/E2 boarders half each)
            if (turnLaw) {
              const t = turnLaw(params.incubDays, km);
              rec.band.expE1 += (ee + zz) * (1 - t.p1); rec.band.expE2 += (ee + zz) * (1 - t.p2);
            }
          }
        }
      }
      // First arrivals by air: local dynamics run before travel, so on its first day a country holds only what
      // arrived. Zombies, corpses or removed people there came off the plane, provided nothing could have crossed
      // a land border or link that day: no surface record into it and no infected land or link neighbour (the
      // flight list is capped, so a walk-in's record can be missing).
      for (let j = 0; j < n; j++) {
        if (st.firstDay[j] !== day || st.via[j] !== 2 || surface.has(j)) continue;
        if (nbrs[j].some((i) => st.E1[i] + st.E2[i] + st.Z[i] + st.C[i] > 0)) { snap.skipped++; continue; }
        const e = st.E1[j] + st.E2[j], z = st.Z[j] + st.C[j] + st.X[j];
        snap.arrivals++; snap.bitten += e; snap.zombies += z; if (z > 0) snap.withZombies++;
        const a = apt[st.viaFromAirport[j]], b = apt[st.viaToAirport[j]];
        if (a && b && inBand(haversineKm(a.lat, a.lon, b.lat, b.lon))) {
          snap.band.arrivals++; snap.band.bitten += e; snap.band.zombies += z;
        }
      }
    }
    for (const ev of sim.events) if (!BASE_EVENT_TYPES.has(ev.type)) newEvents.set(ev.type, (newEvents.get(ev.type) || 0) + 1);
    let a = 0, r = 0;
    for (let i = 0; i < n; i++) if (st.firstDay[i] >= 0) { r++; if (st.via[i] === 2) a++; }
    airFirst.push(a); reached.push(r);
  }
  // Analytic: a bitten flyer is still bitten on landing if the Erlang-2 incubation (stage rate 2/incubDays) has not
  // finished during the flight, flight time 3 h + km/800 h (roadmap). E1 boarders need two stages, E2 boarders one.
  const rho2 = 2 / params.incubDays, tDays = (3 + 1000 / 800) / 24, x = rho2 * tDays;
  const analytic = { km: 1000, flightHours: rnd(tDays * 24, 2), stageRate: rho2, e2: rnd(Math.exp(-x), 6),
    e1: rnd(Math.exp(-x) * (1 + x), 6) };
  analytic.mix = rnd((analytic.e1 + analytic.e2) / 2, 6);
  const turningSeen = snap.withZombies > 0 || !!(fields && fields.zombies) ||
    [...newEvents.keys()].some((t) => /flight|tarmac|plane|turn/i.test(t));
  // Surviving-bitten share, best source first: the expected share over the 500-1500 km trips in the flight records
  // under the engine's own turning law (the sampled share of a few hundred integer passengers is mostly 0 by
  // chance, so it is shown next to it, with the count the law expects), then the sampled split, then the analytic
  // survival when zombies are seen arriving by air, then what the first air arrivals actually carried.
  let bitten1000, method;
  const share = (b, z) => (b + z > 0 ? b / (b + z) : NaN);
  const B = rec.band;
  const expected = fields && turnLaw && B.persons > 0 ? {
    mix: (B.expE1 + B.expE2) / 2 / B.persons, e1: B.expE1 / B.persons, e2: B.expE2 / B.persons,
    persons: B.persons, sampledBitten: B.bitten, expectedBitten: (B.expE1 + B.expE2) / 2 } : null;
  if (expected) {
    bitten1000 = expected.mix; method = "expected: engine turning law over the 500-1500 km trips in the flight records";
  } else if (fields && rec.band.persons > 0) {
    bitten1000 = rec.band.bitten / rec.band.persons; method = "flight records, 500-1500 km trips";
  } else if (fields && rec.persons > 0) {
    bitten1000 = rec.bitten / rec.persons; method = "flight records, all trips (none of 500-1500 km)";
  } else if (turningSeen) {
    bitten1000 = analytic.mix; method = "analytic: zombies arrive by air, but flight records carry no bitten/zombie split";
  } else if (snap.band.bitten + snap.band.zombies > 0) {
    bitten1000 = share(snap.band.bitten, snap.band.zombies);
    method = "observed: no zombie ever arrived by air, so every bitten flyer survives the trip (first arrivals, 500-1500 km)";
  } else {
    bitten1000 = share(snap.bitten, snap.zombies); method = "observed: first air arrivals, all trips";
  }
  return {
    seeds, airFirstMedian: median(airFirst), airFirstRange: [Math.min(...airFirst), Math.max(...airFirst)],
    reachedMedian: median(reached), inFlightTurning: turningSeen, recordFields: fields,
    extraRecordFields: Object.fromEntries(extra), newEventTypes: Object.fromEntries(newEvents),
    records: fields ? { ...rec, zombieShare: rnd(rec.zombies / rec.persons, 4), bittenShare: rnd(rec.bitten / rec.persons, 4) } : null,
    firstArrivals: { ...snap, zombieShare: rnd(snap.zombies / (snap.bitten + snap.zombies), 4), band: { ...snap.band } },
    zombieShare: fields ? rnd(rec.zombies / rec.persons, 4) : null,
    survivingBitten1000: rnd(bitten1000, 4), method, analytic,
    expected: expected && { mix: rnd(expected.mix, 5), e1: rnd(expected.e1, 5), e2: rnd(expected.e2, 5),
      persons: rnd(expected.persons, 1), sampledBitten: rnd(expected.sampledBitten, 1), expectedBitten: rnd(expected.expectedBitten, 2) },
  };
}

// ------------------------------------------------------------------ 6. detection lag
function detection(ctx, seedsPer) {
  const { ZSim, world, P } = ctx;
  const lags = {}, undetected = {}, reachedBy = {}, pzLag = [];
  const push = (o, k, v) => (o[k] ||= []).push(v);
  for (const pz of PZ5) for (let s = 1; s <= seedsPer; s++) {
    const sim = ZSim.createSim(world, P("shambler"), s, { history: false });
    sim.seedOutbreak(pz, 5);
    while (!sim.outcome) if (!sim.step()) break;
    const st = sim.state, p = world.indexOf(pz);
    for (let i = 0; i < world.n; i++) {
      if (st.firstDay[i] < 0) continue;
      if (i === p) { if (st.detectDay[i] >= 0) pzLag.push(st.detectDay[i] - st.firstDay[i]); continue; }
      const reg = world.countries[i].region;
      reachedBy[reg] = (reachedBy[reg] || 0) + 1;
      if (st.detectDay[i] >= 0) { const l = st.detectDay[i] - st.firstDay[i]; push(lags, reg, l); push(lags, "World", l); }
      else { undetected[reg] = (undetected[reg] || 0) + 1; undetected.World = (undetected.World || 0) + 1; }
    }
  }
  reachedBy.World = Object.values(reachedBy).reduce((a, v) => a + v, 0);
  const regions = Object.keys(lags).filter((r) => r !== "World").sort().concat("World");
  const byRegion = {};
  for (const r of regions) {
    const a = lags[r];
    byRegion[r] = { n: a.length, median: median(a), q1: quantile(a, 0.25), q3: quantile(a, 0.75),
      undetectedShare: rnd((undetected[r] || 0) / reachedBy[r], 3) };
  }
  return { runs: PZ5.length * seedsPer, byRegion, patientZeroMedian: median(pzLag) };
}

// ------------------------------------------------------------------ 7. personalities (SPEC §7 test 5)
// HLnc = median humans left in runs that were not contained.
export const PERSONALITY_BANDS = Object.freeze([
  { preset: "shambler", stat: "contained", op: ">=", v: 0.10, show: "cont ≥ 10%" },
  { preset: "shambler", stat: "fell", op: "<=", v: 0.10, show: "fell ≤ 10%" },
  { preset: "shambler", stat: "hlNonContained", op: ">=", v: 0.65, show: "HLnc ≥ 0.65" },
  { preset: "sprinter", stat: "fell", op: ">=", v: 0.60, show: "fell ≥ 60%" },
  { preset: "sprinter", stat: "fellDay", op: "<=", v: 220, show: "fellDay ≤ 220" },
  { preset: "lurker", stat: "reached", op: ">=", v: 120, show: "reached ≥ 120" },
  { preset: "lurker", stat: "contained", op: "<=", v: 0.25, show: "cont ≤ 25%" },
  { preset: "revenant", stat: "fell", op: ">=", v: 0.40, show: "fell ≥ 40%" },
  { preset: "revenant", stat: "hlNonContained", op: "<=", v: 0.50, show: "HLnc ≤ 0.5" },
]);
function personalities(ctx, seedsPer) {
  const { ZSim, world, P } = ctx;
  const out = {};
  for (const id of ZSim.PRESET_ORDER) {
    const rs = [];
    for (const pz of PZ5) for (let s = 1; s <= seedsPer; s++) rs.push(ZSim.runHeadless(world, P(id), s, pz));
    const fell = rs.filter((r) => r.outcome === "fell"), cont = rs.filter((r) => r.outcome === "contained");
    const nc = rs.filter((r) => r.outcome !== "contained");
    out[id] = {
      runs: rs.length, fell: rnd(fell.length / rs.length), contained: rnd(cont.length / rs.length),
      survived: rnd(rs.filter((r) => r.outcome === "survived").length / rs.length),
      fellDay: fell.length ? median(fell.map((r) => r.endDay)) : null,
      reached: median(rs.map((r) => r.countriesReached)),
      humansLeft: rnd(median(rs.map((r) => r.humansLeftFrac))),
      hlNonContained: nc.length ? rnd(median(nc.map((r) => r.humansLeftFrac))) : null,
    };
  }
  return out;
}

// ------------------------------------------------------------------ 8. demo
function demo(ctx) {
  const { ZSim, world, P } = ctx;
  const D = ZSim.DEMO;
  const sim = ZSim.createSim(world, P(D.preset), D.seed, { history: false });
  sim.seedOutbreak(D.patientZero, D.seedCount);
  sim.runTo(D.startDay);
  const st = sim.state, d = sim.day, regions = new Set();
  let reached = 0, detected = 0;
  for (let i = 0; i < world.n; i++) {
    if (st.firstDay[i] >= 0) { reached++; regions.add(world.countries[i].region); }
    if (st.detectDay[i] >= 0) detected++;
  }
  const air3 = sim.events.filter((e) => e.type === "arrival" && e.data && e.data.via === "air" && e.day > d - 3).length;
  const airCountries = [];
  for (let i = 0; i < world.n; i++) if (st.firstDay[i] >= 0 && st.via[i] === 2) airCountries.push(world.countries[i].iso3);
  sim.runTo(120);
  const fallen120 = sim.events.filter((e) => e.type === "fallen" && e.day <= 120).length;
  sim.runTo(sim.params.maxDays);
  const o = sim.outcome;
  const frameOk = reached >= 8 && reached <= 16 && regions.size >= 2 && detected >= 1 && air3 >= 1;
  return { patientZero: D.patientZero, preset: D.preset, seed: D.seed, startDay: D.startDay,
    frame: { reached, regions: regions.size, regionNames: [...regions].sort(), detected, airArrivalsLast3: air3,
      airCountries: airCountries.sort(), ok: frameOk },
    fallenBy120: fallen120, outcome: o ? o.type : null, endDay: o ? o.day : null };
}

// ------------------------------------------------------------------ 9. perf
function perf(ctx, reps) {
  const { ZSim, world, P } = ctx;
  const one = (id) => {
    const t0 = performance.now();
    const sim = ZSim.createSim(world, P(id), 1);
    sim.seedOutbreak("076", 5);
    sim.step(730);
    return [performance.now() - t0, sim.day];
  };
  one("shambler"); // warm-up
  const out = {};
  for (const id of ZSim.PRESET_ORDER) {
    const ts = []; let days = 0;
    for (let k = 0; k < reps; k++) { const [t, d] = one(id); ts.push(t); days = d; }
    out[id] = { ms: rnd(median(ts), 1), days, reps };
  }
  return out;
}

// ------------------------------------------------------------------ 10. survivor tail (long night; SPEC §10.7 item 1)
// Sprinter from Brazil, 5 bitten, seeds 1…N, run to day 730 past the outcome, history off. Read at day 730; a
// country's humans are S+E1+E2+R (R = 0 on an engine without hiders). The targets are Sprinter's. The same runs for
// Revenant (report only, `tail.rev*`) show the limit of the tail: its zombies rot slowly (half-life 365 days), so the
// horde in a fallen country stays large and keeps finding the hideouts; the bigFallen share is also read at the
// outcome day (as played), when most of its fallen countries have only just fallen.
function tailRuns(ctx, preset, seeds) {
  const { world, P, idxOfIso, features: f } = ctx;
  const n = world.n, bra = idxOfIso("BRA"), W0 = world.W0;
  const runs = [];
  for (let s = 1; s <= seeds; s++) {
    let peakHidden = f.hiders ? 0 : NaN;
    const onDay = f.hiders ? (sim) => {
      const R = sim.state.R; let t = 0;
      for (let i = 0; i < n; i++) t += R[i];
      if (t / W0 > peakHidden) peakHidden = t / W0;
    } : null;
    // Humans share of the fallen countries of 50M+ people, median (NaN when there are none).
    const bigOf = (st) => {
      const big = [];
      for (let i = 0; i < n; i++) {
        if (!world.inhabited[i] || st.fallDay[i] < 0 || world.pop0[i] < 5e7) continue;
        big.push((st.S[i] + st.E1[i] + st.E2[i] + (st.R ? st.R[i] : 0)) / world.pop0[i]);
      }
      return { share: median(big), n: big.length };
    };
    let atOutcome = null;
    const onEnd = (sim, ended) => { if (ended) atOutcome = bigOf(sim.state); };
    const { sim, ended, E } = runLong(ctx, P(preset), s, world.countries[bra].key, { onDay, onEnd });
    const st = sim.state, R = st.R;
    const hum = (i) => st.S[i] + st.E1[i] + st.E2[i] + (R ? R[i] : 0);
    let H = 0, Rt = 0, fallenN = 0;
    for (let i = 0; i < n; i++) {
      H += hum(i); if (R) Rt += R[i];
      if (world.inhabited[i] && st.fallDay[i] >= 0) fallenN++;
    }
    const big = bigOf(st);
    runs.push({ seed: s, day: sim.day, outcome: ended ? ended.type : null, E, brazil: hum(bra) / world.pop0[bra],
      world: H / W0, bigFallen: big.share, bigFallenN: big.n, bigFallenAtOutcome: atOutcome ? atOutcome.share : NaN,
      peakHidden, hiddenEnd: R ? Rt / W0 : NaN, fallenN });
  }
  const col = (k) => runs.map((r) => r[k]);
  const range = (k) => { const v = col(k).filter(Number.isFinite); return v.length ? [Math.min(...v), Math.max(...v)] : null; };
  return {
    preset, brazil: median(col("brazil")), brazilRange: range("brazil"),
    world: median(col("world")), worldRange: range("world"),
    bigFallen: median(col("bigFallen")), bigFallenRange: range("bigFallen"),
    bigFallenAtOutcome: median(col("bigFallenAtOutcome").filter(Number.isFinite)), bigFallenAtOutcomeRange: range("bigFallenAtOutcome"),
    peakHidden: f.hiders ? median(col("peakHidden")) : null,
    hiddenEnd: f.hiders ? median(col("hiddenEnd")) : null,
    fallenN: median(col("fallenN")), fallenNRange: range("fallenN"),
    outcomeDay: median(col("E")),
    runs: runs.map((r) => ({ ...r, brazil: rnd(r.brazil, 7), world: rnd(r.world, 5), bigFallen: rnd(r.bigFallen, 7),
      bigFallenAtOutcome: rnd(r.bigFallenAtOutcome, 7), peakHidden: rnd(r.peakHidden, 5), hiddenEnd: rnd(r.hiddenEnd, 7) })),
  };
}
function tail(ctx, seeds) {
  const { ZSim, world, features: f } = ctx;
  const sp = tailRuns(ctx, "sprinter", seeds), rev = tailRuns(ctx, "revenant", seeds);
  const { preset, ...rest } = sp;
  return {
    seeds, preset, patientZero: "BRA", days: LONG_DAYS, hiders: f.hiders, runOn: f.runOn, ...rest,
    worldFellCount: Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * world.inhabitedCount),
    revenant: rev,
  };
}

// ------------------------------------------------------------------ 11. waves and epidemic widths (SPEC §10.7 item 2)
// A country's zombie series z[0…T]: is there a second wave, and how wide is the epidemic?
//  zs(d) = mean of z over days max(0, d−3)…min(T, d+3); mx = max zs; thr = max(1000, 1e-4·pop0); epidemic = mx ≥ thr;
//  wave: some d in 1…T−1 with lo = min(max_{t≤d} zs, max_{d≤t≤T} zs) ≥ max(thr, 0.1·mx) and zs(d) < 0.5·lo (two humps,
//    each at least 10% of the country's peak, with a trough under half the smaller one);
//  width: the number of days d in 0…T with zs(d) ≥ 0.5·mx (a full width at half maximum: how long the peak lasts, not
//    evidence that a plateau appeared; v3 had widths too).
// `wave` and `width` only mean something when `epidemic` is true. T truncates the series (days after T are ignored).
export function waveStats(z, T, pop0) {
  T = Math.min(Math.floor(T), z.length - 1);
  if (!(T >= 0)) return { epidemic: false, wave: false, width: 0 };
  const zs = new Float64Array(T + 1);
  let mx = -Infinity;
  for (let d = 0; d <= T; d++) {
    const a = Math.max(0, d - 3), b = Math.min(T, d + 3);
    let s = 0;
    for (let t = a; t <= b; t++) s += z[t];
    zs[d] = s / (b - a + 1);
    if (zs[d] > mx) mx = zs[d];
  }
  const thr = Math.max(1000, 1e-4 * pop0), epidemic = mx >= thr;
  let width = 0;
  for (let d = 0; d <= T; d++) if (zs[d] >= 0.5 * mx) width++;
  let wave = false;
  if (epidemic && T >= 2) {
    const suf = new Float64Array(T + 1);
    suf[T] = zs[T];
    for (let d = T - 1; d >= 0; d--) suf[d] = Math.max(suf[d + 1], zs[d]);
    const hump = Math.max(thr, 0.1 * mx);
    let pre = zs[0];
    for (let d = 1; d <= T - 1 && !wave; d++) {
      if (zs[d] > pre) pre = zs[d];
      const lo = Math.min(pre, suf[d]);
      if (lo >= hump && zs[d] < 0.5 * lo) wave = true;
    }
  }
  return { epidemic, wave, width };
}

// The waves runs: each preset × the 5 §7 patient zeros × seeds 1…N, to day 730 past the outcome, history on. One run
// gives both views (as played: T = E; long night: T = 730) and, on an engine with sim.behaviour, the behaviour numbers
// (as played): the median learning factor at day E over the countries reached by then, and the largest fear F over
// countries and days ≤ E.
function longRuns(ctx, seedsPer, { waves: doWaves = true } = {}) {
  const { ZSim, world, features: f } = ctx;
  const n = world.n, z = new Float64Array(LONG_DAYS + 1);
  const presets = {};
  for (const id of ZSim.PRESET_ORDER) {
    const acc = { runs: 0, endDays: [], played: { epidemics: 0, waves: 0, countries: new Map(), widths: [] },
      night: { epidemics: 0, waves: 0, countries: new Map(), widths: [] }, learn: [], peakF: [] };
    for (const pz of PZ5) for (let s = 1; s <= seedsPer; s++) {
      let peakF = 0, learnE = NaN;
      const onDay = f.behaviour ? (sim, played) => {
        if (!played) return;
        const F = sim.behaviour.F;
        for (let i = 0; i < n; i++) if (world.inhabited[i] && F[i] > peakF) peakF = F[i];
      } : null;
      const onEnd = f.behaviour ? (sim) => {
        const st = sim.state, L = [];
        for (let i = 0; i < n; i++) if (world.inhabited[i] && st.firstDay[i] >= 0) L.push(sim.behaviour.learn[i]);
        learnE = median(L);
      } : null;
      const { sim, E } = runLong(ctx, ctx.P(id), s, pz, { history: doWaves, onDay, onEnd });
      acc.runs++; acc.endDays.push(E);
      if (f.behaviour) { acc.learn.push(learnE); acc.peakF.push(peakF); }
      if (!doWaves) continue;
      const H = sim.hist, fd = sim.state.firstDay;
      for (let i = 0; i < n; i++) {
        if (!world.inhabited[i] || fd[i] < 0) continue;
        for (let d = 0; d <= LONG_DAYS; d++) z[d] = H.Z[d * n + i];
        const iso = world.countries[i].iso3;
        for (const [view, T] of [["played", E], ["night", LONG_DAYS]]) {
          if (fd[i] > T) continue;
          const w = waveStats(z, T, world.pop0[i]), a = acc[view];
          if (!w.epidemic) continue;
          a.epidemics++; a.widths.push(w.width);
          if (w.wave) { a.waves++; a.countries.set(iso, (a.countries.get(iso) || 0) + 1); }
        }
      }
    }
    presets[id] = acc;
  }
  return presets;
}
function wavesOf(runs, seedsPer) {
  const view = (a) => ({ epidemics: a.epidemics, waves: a.waves, share: a.epidemics ? a.waves / a.epidemics : NaN,
    countries: [...a.countries.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).map((x) => x[0]),
    width: median(a.widths) });
  const out = { seedsPer, patientZeros: PZ5, presets: {} };
  let ep = 0, wv = 0;
  for (const [id, a] of Object.entries(runs)) {
    out.presets[id] = { runs: a.runs, outcomeDay: median(a.endDays), played: view(a.played), night: view(a.night) };
    ep += a.played.epidemics; wv += a.played.waves;
  }
  out.pooled = { epidemics: ep, waves: wv, share: ep ? wv / ep : NaN };
  return out;
}
function behaviourOf(ctx, runs, seedsPer) {
  if (!ctx.features.behaviour) return { available: false, presetOrder: [...ctx.ZSim.PRESET_ORDER] };
  const out = { available: true, seedsPer, presets: {} };
  for (const [id, a] of Object.entries(runs)) {
    out.presets[id] = { runs: a.runs, learn: median(a.learn), learnRange: [Math.min(...a.learn), Math.max(...a.learn)],
      peakF: median(a.peakF), peakFRange: [Math.min(...a.peakF), Math.max(...a.peakF)] };
  }
  return out;
}

// ------------------------------------------------------------------ 12. cordons (SPEC §10.7 item 5)
// Each preset from Brazil, seeds 1…N, the cordons lever Off (0) against Nationwide (2), runHeadless.
function cordons(ctx, seeds) {
  const { ZSim, world, P, features: f } = ctx;
  if (!f.cordons) return { available: false, seeds, presetOrder: [...ZSim.PRESET_ORDER] };
  const out = { available: true, seeds, patientZero: "BRA", presets: {} };
  const one = (id, level) => {
    const rs = [];
    for (let s = 1; s <= seeds; s++) rs.push(ZSim.runHeadless(world, P(id, { cordons: level }), s, "076"));
    return { humansLeft: mean(rs.map((r) => r.humansLeftFrac)), reached: median(rs.map((r) => r.countriesReached)),
      fell: rs.filter((r) => r.outcome === "fell").length, runs: rs.length };
  };
  for (const id of ZSim.PRESET_ORDER) {
    const off = one(id, 0), on = one(id, 2);
    out.presets[id] = { off, nationwide: on, delta: on.humansLeft - off.humansLeft };
  }
  return out;
}

// ------------------------------------------------------------------ rows (table and --compare)
const fmt = (v, d = 3) => (v == null || Number.isNaN(v) ? "n/a" : typeof v === "number" ? String(rnd(v, d)) : String(v));
const pct = (v) => (v == null || Number.isNaN(v) ? "n/a" : `${rnd(100 * v, 1)}%`);
const sign = (x) => (x > 0 ? "+" : "");
function check(value, op, target) {
  if (value == null || Number.isNaN(value)) return "FAIL";
  const ok = { ">=": value >= target, "<=": value <= target, ">": value > target, "<": value < target }[op];
  return ok ? "PASS" : "FAIL";
}
const checkRange = (value, lo, hi) => (value == null || !Number.isFinite(value) ? "FAIL" : value >= lo && value <= hi ? "PASS" : "FAIL");
// A share in percent with enough decimals for tiny values (0.001%, 1.93%, 29.1%).
const pctS = (v) => {
  if (v == null || !Number.isFinite(v)) return "n/a";
  const x = 100 * v, d = x >= 10 ? 1 : x >= 0.1 ? 2 : x >= 0.001 ? 3 : 4;
  return `${rnd(x, d)}%`;
};
const seedsN = (k) => `${k} seed${k === 1 ? "" : "s"}`;
const PRESET_IDS = (m) => (m.presets ? Object.keys(m.presets) : m.presetOrder || []);

// One row per number. `value` is what --compare subtracts; `display` is what the table prints.
function rowsFor(key, m) {
  const R = [];
  const row = (id, label, value, display, target = "", status = null, extra = {}) =>
    R.push({ id: `${key}.${id}`, metric: key, label, value: value ?? null, display, target, status, ...extra });
  if (key === "covid" || key === "h1n1") {
    row("rho", `ρ arrival order, ensemble mean day (n=${m.n}, ${m.seeds} seeds)`, m.rho, fmt(m.rho),
      "≥ 0.70", check(m.rho, ">=", 0.70));
    row("rhoMedianDay", "ρ, ensemble-median day", m.rhoMedianDay, fmt(m.rhoMedianDay));
    row("rhoPerSeed", "ρ per seed, mean ± sd (reached in both)", m.rhoPerSeed, `${fmt(m.rhoPerSeed)} ± ${fmt(m.rhoPerSeedSd)}`);
    row("top20", "real first 20 ∩ simulated first 20", m.top20Overlap, `${m.top20Overlap}/20`);
    row("reached", "countries reached (median)", m.reachedMedian, fmt(m.reachedMedian));
  } else if (key === "climate") {
    row("mae", `T error, ${m.pairs.length} sample country-months, mean |Δ| °C`, m.mae, fmt(m.mae, 2));
    row("maeAll", `T error, ${m.countriesAll} countries × 12 months, mean |Δ| °C`, m.maeAll, fmt(m.maeAll, 2));
    for (const c of ["RUS", "CAN"]) {
      const v = m.annual[c];
      row(`annual${c}`, `${c === "RUS" ? "Russia" : "Canada"} annual mean T, °C (ref ${fmt(v.ref, 1)})`, v.engine, fmt(v.engine, 1),
        "> 0 °C", check(v.engine, ">", 0));
    }
    for (const p of m.pairs) {
      row(`${p.iso}.${p.month}`, `T ${p.iso} ${MONTHS[p.month - 1]}, °C (ref ${fmt(p.ref, 1)}; Δ)`, p.engine,
        `${fmt(p.engine, 1)} (${sign(p.err)}${fmt(p.err, 1)})`);
    }
  } else if (key === "borders") {
    for (const [id, v] of Object.entries(m)) {
      if (!v || !v.from) continue; // the overland races (korPrk, indChn); the US rows follow
      const lim = 2 * v.seeds / 16, N = v.seeds;
      row(id, `Shambler ${v.from}${v.flights ? "" : ", flights off"}: ${v.to} first reached overland from ${v.from}`,
        v.overlandFromSource, `${v.overlandFromSource}/${N}`, `≤ ${fmt(lim, 2)}/${N}`, check(v.overlandFromSource, "<=", lim));
      row(`${id}Reached`, `  ${v.to} reached · overland from anywhere · from ${v.from} of those reached`, v.reached,
        `${v.reached}/${N} · ${v.overlandAny} · ${v.overlandFromSource}/${v.reached}`);
      if (v.withoutClosed) {
        row(`${id}Open`, `  same, without the closed-border list: overland from ${v.from} (reached)`,
          v.withoutClosed.overlandFromSource, `${v.withoutClosed.overlandFromSource}/${N} (${v.withoutClosed.reached})`);
      }
      if (v.withFlights) {
        const f = v.withFlights;
        row(`${id}Flights`, `  with flights (air network, not the border): ${v.to} by air · overland from ${v.from}`,
          f.overlandFromSource, `${f.byAir}/${N} · ${f.overlandFromSource}/${N}`);
      }
    }
    const u = m.usLand, uf = m.usLandFlow;
    if (u) {
      const r = u.ref, lo = r.ratio / 2, hi = r.ratio * 2, hasRef = Number.isFinite(r.ratio);
      const na = u.available ? null : "n/a (engine has no land shares)";
      row("usLand", "US land arrivals, Mexico : Canada (data plumbing, true by construction)", u.available ? u.ratio : null,
        na || `${fmt(u.ratio, 2)}${u.volumes ? "" : " (proxy: no volumes)"} · BTS ${r.year} ${fmt(r.ratio, 2)}`,
        hasRef ? `${fmt(lo, 2)}–${fmt(hi, 2)} (BTS ×2)` : `BTS ×2 (no ${BTS_FILE})`,
        u.available && hasRef ? checkRange(u.ratio, lo, hi) : "FAIL", { note: "static: reads the BTS volumes back through world.landShareE" });
      row("usLandShare", `  Mexico's share of US land arrivals (BTS ${r.year} ${pct(r.share)})`, u.available ? u.share : null,
        na || pct(u.share));
      row("usLandProxy", "  package-1 proxy only (landShare·landMult): Mexico : Canada", u.available ? u.proxyRatio : null,
        na || fmt(u.proxyRatio, 2));
    }
    if (uf) {
      row("usLandFlow", `  Lurker USA, responses off, days 1–120 (${seedsN(uf.seeds)}): Mexico's share of bitten land movers`,
        uf.available ? uf.share : null,
        uf.available ? `${pct(uf.share)} [${uf.perSeedRange ? uf.perSeedRange.map((x) => pct(x)).join("–") : "n/a"}] ` +
          `(equal prevalence ${pct(uf.equalPrevalenceShare)})` : "n/a (engine has no sim.landFlowE)");
    }
  } else if (key === "tail") {
    const lab = `Sprinter BRA, day 730 (long night, ${seedsN(m.seeds)})`;
    const rg = (r) => (r ? ` [${pctS(r[0])}–${pctS(r[1])}]` : "");
    row("brazil", `${lab}: Brazil humans left, median [range]`, m.brazil, `${pctS(m.brazil)}${rg(m.brazilRange)}`, "1%–5%",
      checkRange(m.brazil, 0.01, 0.05));
    row("world", "  world humans left, median [range]", m.world, `${pctS(m.world)}${rg(m.worldRange)}`, "20%–35%",
      checkRange(m.world, 0.20, 0.35));
    row("bigFallen", "  fallen countries of 50M+: humans share (median of the run medians) [range]", m.bigFallen,
      `${pctS(m.bigFallen)}${rg(m.bigFallenRange)}`, "1%–5%", checkRange(m.bigFallen, 0.01, 0.05));
    const noR = "n/a (engine has no hiders)";
    row("peakHidden", "  largest daily world hidden share (median)", m.peakHidden, m.hiders ? pctS(m.peakHidden) : noR);
    row("hiddenEnd", "  world hidden share at day 730 (median)", m.hiddenEnd, m.hiders ? pctS(m.hiddenEnd) : noR);
    row("fallenN", `  countries fallen by day 730, median [range] (world-fell count ${m.worldFellCount}; keep ≥ 95)`, m.fallenN,
      `${fmt(m.fallenN, 1)}${m.fallenNRange ? ` [${m.fallenNRange.join("–")}]` : ""}`);
    // Report only: the same runs for Revenant, whose slow-rotting horde keeps finding the hideouts (SPEC §10.8.4).
    const v = m.revenant;
    if (v) {
      const rl = `Revenant BRA, day 730 (long night, ${seedsN(m.seeds)}; report only)`;
      row("revBrazil", `${rl}: Brazil humans left, median [range]`, v.brazil, `${pctS(v.brazil)}${rg(v.brazilRange)}`, "report only");
      row("revWorld", "  world humans left, median [range]", v.world, `${pctS(v.world)}${rg(v.worldRange)}`);
      row("revBigFallen", "  fallen countries of 50M+: humans share at day 730 [range]", v.bigFallen,
        `${pctS(v.bigFallen)}${rg(v.bigFallenRange)}`, "report only");
      row("revBigFallenOutcome", `  same at the outcome (as played, median day ${fmt(v.outcomeDay, 1)}) [range]`, v.bigFallenAtOutcome,
        `${pctS(v.bigFallenAtOutcome)}${rg(v.bigFallenAtOutcomeRange)}`);
    }
  } else if (key === "waves") {
    const one = (v) => `${v.waves}/${v.epidemics} · ${v.countries.length} ${v.countries.length === 1 ? "country" : "countries"}` +
      `${v.countries.length ? ` (${v.countries.slice(0, 5).join(", ")}${v.countries.length > 5 ? ", …" : ""})` : ""} · ` +
      `width ${fmt(v.width, 1)} d`;
    for (const [id, v] of Object.entries(m.presets)) {
      row(id, `${id.padEnd(8)} as played (to the outcome, median day ${fmt(v.outcomeDay, 1)}): waves/epidemics · countries · width`,
        v.played.share, one(v.played));
      row(`${id}Night`, `${id.padEnd(8)} long night (to day 730): waves/epidemics · countries · width`, v.night.share, one(v.night));
    }
    row("pooled", `all strains, as played (5 patient zeros × ${seedsN(m.seedsPer)} each): waves / country-epidemics`, m.pooled.share,
      `${m.pooled.waves}/${m.pooled.epidemics} (${pctS(m.pooled.share)})`, "report only");
  } else if (key === "cordons") {
    const na = "n/a (engine has no cordons lever)";
    for (const id of PRESET_IDS(m)) {
      const v = m.available ? m.presets[id] : null;
      row(id, `${id.padEnd(8)} BRA, cordons Off → Nationwide (${seedsN(m.seeds)}): mean humans left · median reached · fell`,
        v ? v.delta : null,
        v ? `${fmt(v.off.humansLeft)} → ${fmt(v.nationwide.humansLeft)} (${sign(v.delta)}${fmt(v.delta)}) · ` +
          `${fmt(v.off.reached, 1)} → ${fmt(v.nationwide.reached, 1)} · ${v.off.fell} → ${v.nationwide.fell} of ${v.off.runs}` : na);
    }
  } else if (key === "behaviour") {
    const na = "n/a (engine has no sim.behaviour)";
    for (const id of PRESET_IDS(m)) {
      const v = m.available ? m.presets[id] : null;
      row(id, `${id.padEnd(8)} as played (the waves runs): learning factor at the outcome · largest fear F (medians)`,
        v ? v.learn : null,
        v ? `×${fmt(v.learn)} · F ${fmt(v.peakF)}` : na);
      if (v) row(`${id}.peakF`, `${id} largest fear F (median of runs)`, v.peakF, fmt(v.peakF), "", null, { hidden: true });
    }
  } else if (key === "flights") {
    const tag = /^expected/.test(m.method) ? "expected" : /^flight records/.test(m.method) ? "records" :
      /^analytic/.test(m.method) ? "analytic" : "observed";
    const fa = m.firstArrivals, an = m.analytic, ex = m.expected;
    const pct2 = (v) => (v == null || Number.isNaN(v) ? "n/a" : `${rnd(100 * v, v < 0.01 ? 2 : 1)}%`);
    row("airFirst", "Sprinter BRA: first reached by air, median [range]", m.airFirstMedian,
      `${fmt(m.airFirstMedian)} [${m.airFirstRange.join("–")}]`);
    row("bitten1000", "surviving-bitten share, ~1000 km air trips", m.survivingBitten1000,
      ex ? `${pct2(ex.mix)} (${tag}; E1 ${pct2(ex.e1)}, E2 ${pct2(ex.e2)})` : `${pct(m.survivingBitten1000)} (${tag})`,
      "< 1%", check(m.survivingBitten1000, "<", 0.01), { note: m.method });
    if (ex) {
      row("bitten1000Sampled", "  sampled: still bitten of those aboard, 500–1500 km (law expects)", ex.sampledBitten,
        `${fmt(ex.sampledBitten, 1)} of ${fmt(ex.persons, 0)} (${fmt(ex.expectedBitten, 1)})`);
    }
    row("zombieShare", "zombie share of air arrivals (flight records)", m.zombieShare, pct(m.zombieShare));
    row("firstArrZombie", "first air arrivals with zombies aboard", fa.withZombies, `${fa.withZombies}/${fa.arrivals}`);
    row("analytic", "analytic still-bitten after 1000 km (E1/E2 50/50)", an.mix,
      `${pct(an.mix)} (E1 ${pct(an.e1)}, E2 ${pct(an.e2)})`);
  } else if (key === "detection") {
    for (const [r, v] of Object.entries(m.byRegion)) {
      row(r, `lag ${r}: median [IQR] n, never detected`, v.median,
        `${fmt(v.median, 1)} [${fmt(v.q1, 1)}–${fmt(v.q3, 1)}] n=${v.n}, ${pct(v.undetectedShare)}`);
    }
    row("patientZero", "lag at patient zero (median)", m.patientZeroMedian, fmt(m.patientZeroMedian, 1));
  } else if (key === "personalities") {
    for (const [id, v] of Object.entries(m)) {
      const bands = PERSONALITY_BANDS.filter((b) => b.preset === id);
      const failed = bands.filter((b) => check(v[b.stat], b.op, b.v) !== "PASS");
      const status = bands.length ? (failed.length ? `FAIL ${failed.map((b) => b.show.split(" ")[0]).join(",")}` : "PASS") : null;
      row(id, `${id.padEnd(8)} fell/cont/surv · fellDay · reached · HL · HLnc`, v.fell,
        `${pct(v.fell)}/${pct(v.contained)}/${pct(v.survived)} · ${fmt(v.fellDay, 0)} · ${fmt(v.reached, 0)} · ` +
        `${fmt(v.humansLeft)} · ${fmt(v.hlNonContained)}`, bands.map((b) => b.show).join(", "), status);
      for (const s of ["contained", "survived", "fellDay", "reached", "humansLeft", "hlNonContained"]) {
        row(`${id}.${s}`, `${id} ${s}`, v[s], fmt(v[s]), "", null, { hidden: true });
      }
    }
  } else if (key === "demo") {
    const inWindow = m.outcome === "fell" && m.endDay >= 100 && m.endDay <= 130;
    row("end", `DEMO ${m.preset} ${m.patientZero} seed ${m.seed}: end`, m.endDay, `${m.outcome} day ${m.endDay}`,
      "fell, day 100–130", inWindow ? "PASS" : "FAIL");
    row("frame", `day ${m.startDay}: reached · regions · detected · air ≤ 3 d`, m.frame.reached,
      `${m.frame.reached} · ${m.frame.regions} · ${m.frame.detected} · ${m.frame.airArrivalsLast3}`, "SPEC §3.1",
      m.frame.ok ? "PASS" : "FAIL");
    row("fallen120", "fallen events by day 120", m.fallenBy120, fmt(m.fallenBy120), "≥ 6", check(m.fallenBy120, ">=", 6));
  } else if (key === "perf") {
    for (const [id, v] of Object.entries(m)) {
      row(id, `${id}: ms per run to day 730, full history (median of ${v.reps})`, v.ms, `${fmt(v.ms, 1)} ms (${v.days} d)`,
        "< 250 (hard 1000)", v.ms < 250 ? "PASS" : v.ms < 1000 ? "WARN" : "FAIL");
    }
  }
  return R;
}

// ------------------------------------------------------------------ main entry
export async function runRealism({ engine, zdata, seeds = 40, only, root = ROOT, log = () => {} } = {}) {
  const t0 = performance.now();
  const eng = await loadEngine({ engine, zdata, root });
  const ctx = context(eng);
  const refDir = resolve(root, "data/reference");
  const refs = loadReferences(refDir), bts = loadBts(refDir);
  const want = only && only.length ? METRICS.filter((m) => only.includes(m)) : METRICS;
  // The defaults are the counts at --seeds 40; fewer seeds scale every metric down in proportion (quick runs).
  const cap = (k) => Math.max(1, Math.min(k, Math.round(k * seeds / 40)));
  const metrics = {}, timings = {};
  // The waves runs feed both `waves` and `behaviour`; they are made once (with history only when waves is wanted),
  // and only for behaviour when the engine has sim.behaviour.
  let long = null;
  const longRunsOnce = () => (long ||= longRuns(ctx, cap(3), { waves: want.includes("waves") }));
  const runners = {
    covid: () => arrivalOrder(ctx, refs.covid, { origin: "CHN", month: 12, seeds }),
    h1n1: () => arrivalOrder(ctx, refs.h1n1, { origin: "MEX", month: 4, seeds }),
    climate: () => climate(ctx, refs.climate),
    borders: () => borders(ctx, cap(16), cap(6), bts),
    flights: () => flights(ctx, cap(24)),
    detection: () => detection(ctx, cap(6)),
    personalities: () => personalities(ctx, cap(6)),
    demo: () => demo(ctx),
    perf: () => perf(ctx, cap(5)),
    tail: () => tail(ctx, cap(6)),
    waves: () => wavesOf(longRunsOnce(), cap(3)),
    cordons: () => cordons(ctx, cap(6)),
    behaviour: () => (ctx.features.behaviour ? behaviourOf(ctx, longRunsOnce(), cap(3)) : behaviourOf(ctx, null, cap(3))),
  };
  for (const k of want) {
    const t = performance.now();
    metrics[k] = runners[k]();
    timings[k] = Math.round(performance.now() - t);
    log(`${k} ${timings[k]} ms`);
  }
  const rows = want.flatMap((k) => rowsFor(k, metrics[k]));
  const { ZSim, world, zdata: z } = eng;
  const rel = (p) => { const r = relative(root, p); return r && !r.startsWith("..") ? r : p; };
  return {
    harness: "zed-atlas-realism", version: 2,
    engine: {
      sim: rel(eng.enginePath), zdata: zdata ? rel(eng.zdataSrc) : `${rel(eng.zdataSrc)} buildZData()`, zsimVersion: ZSim.VERSION,
      zdataVersion: z.version ?? null,
      countries: world.n, airEdges: world.airTo ? world.airTo.length : null, landEdges: world.landTo ? world.landTo.length : null,
      zdataKB: rnd(JSON.stringify(z).length / 1024, 1), zdataAirKB: z.air ? rnd(JSON.stringify(z.air).length / 1024, 1) : 0,
      constants: ZSim.CONSTANTS ? Object.keys(ZSim.CONSTANTS).length : null,
      features: ctx.features,
    },
    references: { bts: bts ? { file: `data/reference/${BTS_FILE}`, ratio2024: rnd(btsRatio(bts, "2024"), 4) } : null },
    options: { seeds, only: want },
    runtimeMs: Math.round(performance.now() - t0), timings,
    rows,
    metrics,
  };
}

// ------------------------------------------------------------------ output
const pad = (x, w) => String(x).padEnd(w);
const width = (rows, f, cap = 99) => Math.min(cap, Math.max(0, ...rows.map((r) => f(r).length)));
const describe = (e) => `${e.sim} + ${e.zdata}: ${e.airEdges} air edges, ZDATA ${e.zdataKB} KB (air block ${e.zdataAirKB} KB)`;

export function formatTable(res) {
  const vis = res.rows.filter((r) => !r.hidden);
  const wL = width(vis, (r) => r.label), wV = width(vis, (r) => r.display, 44), wT = width(vis, (r) => r.target);
  const lines = [`Zed Atlas realism · ${describe(res.engine)} · seeds ${res.options.seeds} · ${(res.runtimeMs / 1000).toFixed(1)} s`];
  let last = null;
  for (const r of vis) {
    const m = r.metric !== last ? r.metric : "";
    last = r.metric;
    lines.push(`${pad(m, 13)} ${pad(r.label, wL)}  ${pad(r.display, wV)}  ${pad(r.target, wT)}  ${r.status || ""}`.trimEnd());
  }
  const st = vis.filter((r) => r.status), n = (f) => st.filter(f).length;
  lines.push(`${n((r) => r.status === "PASS")} PASS, ${n((r) => r.status === "WARN")} WARN, ${n((r) => r.status.startsWith("FAIL"))} FAIL ` +
    `of ${st.length} rows with a target`);
  return lines.join("\n");
}

// before → after for every row (rows hidden from the table are listed only when they changed).
// A row whose label changed between the two runs (the demo seed) shows the change in place: "seed 483 → 401: end".
function mergeLabel(p, q) {
  if (!p || !q || p === q) return q || p;
  let i = 0, j = 0;
  while (i < p.length && i < q.length && p[i] === q[i]) i++;
  while (i > 0 && /\w/.test(p[i - 1])) i--;
  while (j < p.length - i && j < q.length - i && p[p.length - 1 - j] === q[q.length - 1 - j]) j++;
  while (j > 0 && /\w/.test(p[p.length - j])) j--;
  return `${q.slice(0, i)}${p.slice(i, p.length - j)} → ${q.slice(i, q.length - j)}${q.slice(q.length - j)}`;
}

export function compareResults(a, b) {
  const A = new Map(a.rows.map((r) => [r.id, r])), B = new Map(b.rows.map((r) => [r.id, r]));
  const out = [];
  // the after run's row order (rows only one side has stay next to their metric), then rows only the before run has
  for (const id of new Set([...B.keys(), ...A.keys()])) {
    const x = A.get(id), y = B.get(id), r = y || x;
    const num = x && y && typeof x.value === "number" && typeof y.value === "number";
    const d = num ? y.value - x.value : null;
    if (r.hidden && (!x || !y || d === 0 || x.display === y.display)) continue;
    const st = [x && x.status, y && y.status];
    const label = mergeLabel(x && x.label, y && y.label);
    out.push({ metric: r.metric, label: r.hidden ? `  ${label}` : label, change: `${x ? x.display : "—"} → ${y ? y.display : "—"}`,
      delta: d == null ? "" : d === 0 ? "=" : `${sign(d)}${fmt(d, Math.abs(d) >= 10 ? 1 : 3)}`, target: r.target,
      status: st[0] || st[1] ? `${st[0] || "—"} → ${st[1] || "—"}` : "" });
  }
  const wL = width(out, (r) => r.label), wC = width(out, (r) => r.change, 40), wD = width(out, (r) => r.delta), wT = width(out, (r) => r.target);
  const lines = [`before: ${describe(a.engine)} · seeds ${a.options.seeds}`, `after:  ${describe(b.engine)} · seeds ${b.options.seeds}`];
  let last = null;
  for (const r of out) {
    const m = r.metric !== last ? r.metric : "";
    last = r.metric;
    lines.push(`${pad(m, 13)} ${pad(r.label, wL)}  ${pad(r.change, wC)}  ${r.delta.padStart(wD)}  ${pad(r.target, wT)}  ${r.status}`.trimEnd());
  }
  return lines.join("\n");
}

// ------------------------------------------------------------------ CLI
export function parseArgs(argv) {
  const o = { seeds: 40 };
  for (let k = 0; k < argv.length; k++) {
    const a = argv[k], v = () => { if (k + 1 >= argv.length) throw new Error(`${a} needs a value`); return argv[++k]; };
    if (a === "--engine") o.engine = resolve(process.cwd(), v());
    else if (a === "--zdata") o.zdata = resolve(process.cwd(), v());
    else if (a === "--baseline") { o.engine = resolve(ROOT, BASELINE.engine); o.zdata = resolve(ROOT, BASELINE.zdata); }
    else if (a === "--baseline-v3") { o.engine = resolve(ROOT, BASELINE_V3.engine); o.zdata = resolve(ROOT, BASELINE_V3.zdata); }
    else if (a === "--seeds") o.seeds = Math.max(1, parseInt(v(), 10) || 40);
    else if (a === "--only") o.only = v().split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--json") o.json = v();
    else if (a === "--compare") { o.compare = [v(), v()]; }
    else if (a === "-h" || a === "--help") o.help = true;
    else throw new Error(`unknown argument ${a}`);
  }
  for (const m of o.only || []) if (!METRICS.includes(m)) throw new Error(`unknown metric ${m} (one of ${METRICS.join(", ")})`);
  return o;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (err) { console.error(String(err.message)); process.exit(2); }
  if (o.help) {
    console.log(`node tools/realism.mjs [--engine sim.js] [--zdata zdata.json] [--baseline | --baseline-v3] [--seeds 40]
                       [--only ${METRICS.join(",")}] [--json out.json]
node tools/realism.mjs --compare before.json after.json
  --baseline     the frozen pre-package-1 engine (${BASELINE.engine} + ${BASELINE.zdata})
  --baseline-v3  the engine as published after package 1 (${BASELINE_V3.engine} + ${BASELINE_V3.zdata})`);
    process.exit(0);
  }
  if (o.compare) {
    const [a, b] = o.compare.map((f) => JSON.parse(readFileSync(resolve(process.cwd(), f), "utf8")));
    console.log(compareResults(a, b));
    process.exit(0);
  }
  let res;
  try {
    res = await runRealism({ ...o, root: ROOT, log: (s) => process.stderr.write(`  ${s}\n`) });
  } catch (err) {
    console.error(`realism: ${err && err.stack || err}`);
    if (!o.engine) console.error("(the current engine or tools/zdata.mjs failed; `--baseline-v3` runs the frozen one)");
    process.exit(1);
  }
  console.log(formatTable(res));
  if (o.json) {
    writeFileSync(resolve(process.cwd(), o.json), JSON.stringify(res, null, 1) + "\n");
    console.log(`wrote ${o.json}`);
  }
}
