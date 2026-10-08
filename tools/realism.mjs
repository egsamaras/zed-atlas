#!/usr/bin/env node
// tools/realism.mjs: the realism harness (realism roadmap, packages 1 to 3). It gives before/after numbers for every
// change to the engine or its data.
//
// Usage:
//   node tools/realism.mjs [--engine <sim.js>] [--zdata <zdata.json>] [--baseline | --baseline-v3 | --baseline-v4 | --baseline-v5]
//                          [--seeds 40] [--only covid,h1n1,...] [--heldout] [--json out.json]
//   node tools/realism.mjs --ladder [--seeds 40] [--json tools/heldout-ladder.json]
//   node tools/realism.mjs --compare before.json after.json [--heldout]
//
// Default: the current engine (src/sim.js) with ZDATA built by tools/zdata.mjs. `--baseline` is shorthand for the
// frozen pre-package-1 engine (tools/baseline-v2/sim.js + zdata.json), `--baseline-v3` for the engine as published
// after package 1 (the "before" of package 2), `--baseline-v4` for the engine as published after package 2 (the
// "before" of package 3) and `--baseline-v5` for the engine as published after package 3 (the "before" of the next).
// `--seeds N` sets the size of the arrival-order ensembles (40). A smaller N scales the other metrics' counts down in
// proportion (at 40: borders 16 seeds, flights 24, detection, personalities, denial and sea 6 per patient zero, perf 5
// repeats, tail 6 (Sprinter, and Revenant report only), waves 3 per patient zero, cordons 6, the US land-flow
// diagnostic 6, sea reach 16, observe 20), for quick runs; the targets are meant for the full counts. The island rows
// use fixed seed counts (10, 60 and 20), because they mirror SPEC §7 tests 6 and 7.
//
// HELD-OUT ROWS (SPEC §11.2.1). The SARS 2003 and mpox 2022 arrival-order rows (`heldout.*`) are reported, never
// targeted: they have no PASS or FAIL and are not in the pass count. They are not in the default metric list
// (METRICS); they run only with --heldout (added to whatever else runs), --only heldout, or --ladder, and only then are
// data/reference/sars-2003-first-onset.json and mpox-2022-first-cases.json opened (loadHeldOut). Tuning tools run
// under tools/heldout-guard.mjs, which makes those files unreadable. Every computation of a held-out score is logged
// in the reference files' `exposures`.
//
// `--ladder` prints the COVID, H1N1 and held-out rows on four stages: the v4 baseline, then the current engine with
// {sea: false, denial: false, imports: false} ("+ small countries"), {denial: false, imports: false} ("+ sea routes")
// and as it is ("+ announcements"). The arrival-order instrument has responses off, so stages 3 and 4 must agree; a
// difference is a bug. With --json it writes {stages, generatedAt, frozen}, where `frozen` holds the sha256 of the data
// files (dataHashes), of the ZDATA (zdataHash) and of src/sim.js.
//
// The harness is engine-agnostic: it uses only the public ZSim API (createWorld, createSim, seedOutbreak,
// step/runTo, events, flights, state, hist, explain(key).T, runHeadless, PRESETS, DEFAULT_PARAMS, PARAM_META, DEMO),
// so the same code measures the baselines and the current engine. Package-2 rows detect their engine feature
// (SPEC §10.12, H: runOn, state.R, world.landShareE, sim.landFlowE, the cordons lever, sim.behaviour) and package-3 rows
// theirs (SPEC §11.8: state.announceDay, world.seaFrom, world.point, the `denial` hook in DEFAULT_PARAMS); without a
// feature a row prints "n/a" and, where it has a target, its status is "n/a" (not counted as PASS or FAIL). Two
// package-3 rows read documented private arrays when present (SPEC §11.15): sim._annAt (denial.flag, the planned
// delays of denial.coverups) and sim._govDown (who left a collapsed state, sea.exodus). README.md ("Realism checks")
// documents every metric.
//
// Running past the outcome (SPEC §10.7). The tail, waves and behaviour metrics run to day 730 whatever happens at the
// outcome. An engine with `runOn` in DEFAULT_PARAMS is run with {runOn: true, maxDays: 730} and its outcome day is
// read from `sim.endedAt`. On an older engine the harness installs a TEST-ONLY SHIM on the instance:
//   sim._finish = (type) => { if (!ended) ended = {type, day: sim.day}; };
// which records the first outcome instead of ending the run, then steps to day 730 (sim.outcome stays null). Either
// way the run's outcome day is E = ended ? ended.day : 730. "As played" means days 0…E, what the player sees;
// "long night" means days 0…730, which the player never sees. Every package-2 row says which one it is.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const REF_DIR = resolve(ROOT, "data/reference");
export const METRICS = Object.freeze(["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf",
  "tail", "waves", "cordons", "behaviour", "denial", "sea", "islands", "micro", "observe"]);
// Held-out metrics are never in the default list (SPEC §11.2.1).
export const HELD_OUT_METRICS = Object.freeze(["heldout"]);
export const ALL_METRICS = Object.freeze([...METRICS, ...HELD_OUT_METRICS]);
export const BASELINE = Object.freeze({ engine: "tools/baseline-v2/sim.js", zdata: "tools/baseline-v2/zdata.json" });
export const BASELINE_V3 = Object.freeze({ engine: "tools/baseline-v3/sim.js", zdata: "tools/baseline-v3/zdata.json" });
export const BASELINE_V4 = Object.freeze({ engine: "tools/baseline-v4/sim.js", zdata: "tools/baseline-v4/zdata.json" });
// The engine as published after package 3 (the "before" of the next package; SPEC §11.13).
export const BASELINE_V5 = Object.freeze({ engine: "tools/baseline-v5/sim.js", zdata: "tools/baseline-v5/zdata.json" });
export const BTS_FILE = "bts-border-crossings.json";
export const HELD_OUT_FILES = Object.freeze({ sars: "sars-2003-first-onset.json", mpox: "mpox-2022-first-cases.json" });
// The files whose hashes the ladder freezes (SPEC §11.8): the data the new engine reads and the four arrival references.
export const DATA_FILES = Object.freeze(["data/countries.json", "data/airports.json", "data/borders.json", "data/climate.json",
  "data/sea.json", "data/countries-110m.json", "data/reference/covid-first-cases.json", "data/reference/h1n1-first-cases.json",
  `data/reference/${HELD_OUT_FILES.sars}`, `data/reference/${HELD_OUT_FILES.mpox}`]);
const LONG_DAYS = 730; // the long night: tail, waves and behaviour runs go this far, past the outcome
const HELD_OUT_TARGET = "HELD-OUT (report only)";

// The validation configuration behind the analysts' reported scores (COVID 0.549-0.552, H1N1 0.657-0.664 on the
// baseline): a COVID-like custom strain, no government response, Lax travel policy, 20 people bitten in the origin,
// 450 days. Countries never reached count as day 451. The held-out outbreaks use it unchanged (SPEC §11.2.4).
export const EPI_STRAIN = Object.freeze({ beta0: 0.7, incubDays: 6, toughness: 1.1, halfLife: 150, coldTol: 1, stealth: 0.9,
  mobility: 0.3, lethality: 0.05, reanim: 0.02 });
const EPI_DAYS = 450, EPI_SEED_COUNT = 20, CENS = EPI_DAYS + 1;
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
// The sea-reach pairs of SPEC §11.4.5 (source -> island or coast reached), Revenant with flights off.
export const SEA_REACH_PAIRS = Object.freeze([["IND", "LKA"], ["TZA", "MDG"], ["LBN", "CYP"], ["HTI", "JAM"], ["LBY", "ITA"],
  ["MRT", "ESP"], ["IDN", "AUS"], ["ITA", "MLT"], ["MYS", "PHL"], ["CHN", "TWN"], ["KOR", "JPN"], ["USA", "CUB"]]);
const MICRO_RANKS = ["SGP", "HKG", "MAC", "BHR", "MLT"];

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

// mulberry32: the harness's own reproducible stream for the bootstraps (independent of the engine's streams).
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// 90% country bootstrap of Spearman's ρ (SPEC §11.2.5): B resamples of the n countries with replacement, drawn with
// mulberry32(seed) (index = floor(u·n)); ρ on each resample, resamples with a constant column dropped; the 5th and
// 95th percentiles (R type 7). It measures how much the score depends on which countries are in the reference.
export function bootstrapRho(sim, real, { B = 2000, seed = 1 } = {}) {
  const n = sim.length, rng = mulberry32(seed), out = [];
  if (n < 3 || real.length !== n) return [NaN, NaN];
  const x = new Array(n), y = new Array(n);
  for (let b = 0; b < B; b++) {
    for (let k = 0; k < n; k++) { const j = Math.floor(rng() * n); x[k] = sim[j]; y[k] = real[j]; }
    const r = spearman(x, y);
    if (Number.isFinite(r)) out.push(r);
  }
  return [quantile(out, 0.05), quantile(out, 0.95)];
}
// Two-stage paired bootstrap of Δρ = ρ_after − ρ_before (SPEC §11.2.5, --compare). `before` and `after` are
// {simSeeds: [seed][country], real: [country]} over the same countries in the same order. The two runs use different
// random streams, so seed noise is not paired. In each of B resamples, drawn with mulberry32(seed) in this order:
// S_before seed indices with replacement (floor(u·S)), then S_after, independently; each country's simulated day is
// its mean over the drawn seeds; then n country indices with replacement, the same for both; Δ = ρ_after − ρ_before
// (resamples where either ρ is undefined are dropped). Returns the 5th and 95th percentiles.
export function bootstrapDelta(before, after, { B = 2000, seed = 1 } = {}) {
  const A = before.simSeeds, Bs = after.simSeeds, n = before.real.length;
  if (!A || !Bs || !A.length || !Bs.length || after.real.length !== n || n < 3) return [NaN, NaN];
  const rng = mulberry32(seed), out = [];
  const meanOf = (S, draws) => {
    const m = new Float64Array(n);
    for (const s of draws) { const row = S[s]; for (let c = 0; c < n; c++) m[c] += row[c]; }
    for (let c = 0; c < n; c++) m[c] /= draws.length;
    return m;
  };
  const xa = new Array(n), xb = new Array(n), ya = new Array(n), yb = new Array(n);
  for (let b = 0; b < B; b++) {
    const da = Array.from({ length: A.length }, () => Math.floor(rng() * A.length));
    const db = Array.from({ length: Bs.length }, () => Math.floor(rng() * Bs.length));
    const ma = meanOf(A, da), mb = meanOf(Bs, db);
    for (let k = 0; k < n; k++) {
      const j = Math.floor(rng() * n);
      xa[k] = ma[j]; ya[k] = before.real[j]; xb[k] = mb[j]; yb[k] = after.real[j];
    }
    const ra = spearman(xa, ya), rb = spearman(xb, yb);
    if (Number.isFinite(ra) && Number.isFinite(rb)) out.push(rb - ra);
  }
  return [quantile(out, 0.05), quantile(out, 0.95)];
}
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };
const rnd = (x, d = 3) => (Number.isFinite(x) ? Math.round(x * 10 ** d) / 10 ** d : null);
function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180, dLa = (lat2 - lat1) * r, dLo = (lon2 - lon1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}

// ------------------------------------------------------------------ loading
// The in-sample references (COVID, H1N1, climate). The held-out files are not read here (SPEC §11.8): see loadHeldOut.
export function loadReferences(dir = REF_DIR) {
  const read = (f) => JSON.parse(readFileSync(resolve(dir, f), "utf8"));
  return { covid: read("covid-first-cases.json"), h1n1: read("h1n1-first-cases.json"), climate: read("climate-check.json") };
}
// The held-out references (SPEC §11.2.2-11.2.3). Called only when held-out rows are wanted (--heldout, --only heldout,
// --ladder): a default run never opens these files, and tools/heldout-guard.mjs makes them unreadable to tuning tools.
export function loadHeldOut(refDir = REF_DIR) {
  const read = (f) => JSON.parse(readFileSync(resolve(refDir, f), "utf8"));
  return { sars: read(HELD_OUT_FILES.sars), mpox: read(HELD_OUT_FILES.mpox) };
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
// sha256 (hex) of the files the ladder freezes (DATA_FILES), keyed by path relative to the root; null for a missing file.
// The two held-out references are hashed without their `exposures` log (sha256 of JSON.stringify(rest, null, 1)):
// the log grows by design at every held-out measurement (SPEC §11.2.7), and only the reference data must stay frozen.
export function dataHashes(root = ROOT) {
  const out = {};
  for (const f of DATA_FILES) {
    const p = resolve(root, f);
    if (!existsSync(p)) { out[f] = null; continue; }
    const buf = readFileSync(p);
    if (f.endsWith(HELD_OUT_FILES.sars) || f.endsWith(HELD_OUT_FILES.mpox)) {
      const { exposures, ...rest } = JSON.parse(buf.toString("utf8"));
      out[f] = sha256(JSON.stringify(rest, null, 1));
    } else out[f] = sha256(buf);
  }
  return out;
}
// zdataHash (SPEC §11.5.7): the sha256 (hex) of JSON.stringify of the ZDATA without `builtAt`. tools/zdata.mjs exports
// it from package 3 on and the harness uses that export when it loads; this local copy (the same definition) serves
// when the module lacks it or cannot be loaded.
export function zdataHashLocal(z) {
  const { builtAt, ...rest } = z;
  return sha256(JSON.stringify(rest));
}
async function zdataHasher(root) {
  try {
    const mod = await import(pathToFileURL(resolve(root, "tools/zdata.mjs")).href);
    if (typeof mod.zdataHash === "function") return { fn: mod.zdataHash, source: "tools/zdata.mjs zdataHash" };
  } catch { /* fall through to the local copy */ }
  return { fn: zdataHashLocal, source: "tools/realism.mjs zdataHashLocal" };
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
  const isPoint = (i) => !!(world.point && world.point[i]);
  const ruleCount = typeof world.ruleCount === "number" ? world.ruleCount : world.inhabitedCount;
  return { ...eng, isoKey, idxOfIso, P, isPoint, ruleCount, features: features(ZSim, world), cache: new Map(), instrumentExtra: {} };
}
const cached = (ctx, key, f) => { if (!ctx.cache.has(key)) ctx.cache.set(key, f()); return ctx.cache.get(key); };

// Engine features, detected exactly as SPEC §10.12 (H, package 2) and §11.8 (package 3) list them; a probe sim answers
// the instance ones.
function features(ZSim, world) {
  const probe = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS }, 1, { history: false });
  return {
    runOn: "runOn" in ZSim.DEFAULT_PARAMS,
    hiders: !!probe.state.R,
    volumes: !!world.landShareE,
    flows: !!probe.landFlowE,
    cordons: ZSim.PARAM_META.some((m) => m.key === "cordons"),
    behaviour: !!probe.behaviour,
    announce: !!probe.state.announceDay,
    sea: !!world.seaFrom,
    point: !!world.point,
    hooks: "denial" in ZSim.DEFAULT_PARAMS,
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

// ------------------------------------------------------------------ 1-2 and held out: arrival order vs real first cases
// The instrument (SPEC §11.2.4-11.2.5): EPI_STRAIN, responses off, Lax travel, 20 bitten in the origin, 450 days,
// seeds 1…N. Returns per-seed copies of state.firstDay (-1 = never reached), or null when the engine lacks the origin.
// A run stops once every inhabited country has been reached (every first day is then known), as before. With
// {observe: true} (the `observe` metric: responses on) it runs to day 450 or the outcome and also returns detectDay and
// announceDay (announceDay is null on an engine without announcements). ctx.instrumentExtra (the ladder's hooks) is
// merged into the parameters.
function instrument(ctx, { origin, month, seeds, responses = false, observe = false }) {
  const { ZSim, world, isoKey } = ctx;
  const extra = ctx.instrumentExtra || {};
  const key = `instr|${origin}|${month}|${seeds}|${responses}|${observe}|${JSON.stringify(extra)}`;
  return cached(ctx, key, () => {
    const pzKey = isoKey.get(origin), pz = pzKey == null ? -1 : world.indexOf(pzKey);
    if (pz < 0 || !world.inhabited[pz]) return null;
    const n = world.n;
    const params = { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses, travelPolicy: 0, startMonth: month, maxDays: EPI_DAYS, ...extra };
    const inhabitedCount = world.countries.filter((c, i) => world.inhabited[i]).length;
    const first = [], det = [], ann = [];
    for (let s = 1; s <= seeds; s++) {
      const sim = ZSim.createSim(world, params, s, { history: false });
      sim.seedOutbreak(pzKey, EPI_SEED_COUNT);
      const fd = sim.state.firstDay;
      while (!sim.outcome && sim.day < EPI_DAYS) {
        if (!sim.step()) break;
        if (observe) continue;
        let reached = 0;
        for (let i = 0; i < n; i++) if (fd[i] >= 0) reached++;
        if (reached >= inhabitedCount) break; // every first day is known
      }
      first.push(Array.from(fd));
      if (observe) {
        det.push(Array.from(sim.state.detectDay));
        ann.push(sim.state.announceDay ? Array.from(sim.state.announceDay) : null);
      }
    }
    return observe ? { first, det, ann } : first;
  });
}

// The scored countries of an arrival-order row, without simulating anything (SPEC §11.2.5).
//  - Dates: ref.datesFull when the reference has it (COVID, H1N1), else ref.dates (unfolded: SARS, mpox).
//  - "map" set: each reference iso3 is mapped through ref.fold ({SGP: MYS, HKG: CHN, MAC: CHN}); a target is kept when
//    it is an inhabited country of the engine that is not a point country; its real date is the earliest date folded
//    into it, and its members are the target and every country that folds into it and that the engine has (the
//    simulated day, per seed, is the minimum over the members). On v4 this is exactly the package-1 computation; on the
//    new engine it scores the same countries.
//  - "full" set: every reference iso3 that is an inhabited country of the engine, unfolded; a reference country the
//    engine lacks folds into its parent when ref.fold names one and is otherwise skipped. Members: the target alone.
//  - The origin (ref.origin) and every iso3 in `exclude` are removed. Keys are in the engine's index order.
// Returns {keys (iso3), real (days since ref.t0), members (engine indices per key), idx (the targets' indices),
// dates (the real date per key)}.
export function arrivalSet(world, ref, { set = "map", exclude = [] } = {}) {
  if (set !== "map" && set !== "full") throw new Error(`arrivalSet: unknown set ${set}`);
  const n = world.n, byIso = new Map();
  for (let i = 0; i < n; i++) if (world.countries[i].iso3) byIso.set(world.countries[i].iso3, i);
  const has = (iso) => { const i = byIso.get(iso); return i != null && world.inhabited[i] ? i : -1; };
  const isPoint = (i) => !!(world.point && world.point[i]);
  const fold = ref.fold || {}, dates = ref.datesFull || ref.dates;
  const drop = new Set([ref.origin, ...exclude]);
  const tgt = new Map(); // target iso3 -> earliest date
  for (const iso of Object.keys(dates)) {
    let t;
    if (set === "map") {
      t = fold[iso] || iso;
      const ti = has(t);
      if (ti < 0 || isPoint(ti)) continue;
    } else if (has(iso) >= 0) t = iso;
    else if (fold[iso] && has(fold[iso]) >= 0) t = fold[iso];
    else continue;
    if (drop.has(t)) continue;
    const d = dates[iso];
    if (!tgt.has(t) || d < tgt.get(t)) tgt.set(t, d);
  }
  const idx = [...tgt.keys()].map(has).sort((a, b) => a - b);
  const keys = idx.map((i) => world.countries[i].iso3);
  const t0 = Date.parse(ref.t0);
  const members = keys.map((t, k) => {
    const m = [idx[k]];
    if (set === "map") for (const [iso, parent] of Object.entries(fold)) if (parent === t && has(iso) >= 0) m.push(has(iso));
    return m;
  });
  return { keys, real: keys.map((t) => (Date.parse(tgt.get(t)) - t0) / 864e5), members, idx, dates: keys.map((t) => tgt.get(t)) };
}

// Scores instrument runs (per-seed day arrays, -1 = never) on an arrival set (SPEC §11.2.5): ρ between the
// ensemble-mean simulated day (never = day 451) and the real date, its 90% country bootstrap, and the two naive
// baselines with theirs: distance (great-circle km from the origin's capital to the target's, nearer first) and airport
// size (−Σ airPaxM over the target and its members, bigger first). {ci: false} skips the bootstraps and baselines.
export function scoreArrival(ctx, runs, ref, { set = "map", exclude = [], ci = true } = {}) {
  const { world } = ctx;
  const S = arrivalSet(world, ref, { set, exclude });
  const simSeeds = runs.map((r) => S.members.map((m) => {
    let d = CENS;
    for (const i of m) if (r[i] >= 0 && r[i] < d) d = r[i];
    return d;
  }));
  const sim = S.keys.map((_, c) => mean(simSeeds.map((row) => row[c])));
  const out = { set, n: S.keys.length, seeds: runs.length, rho: spearman(sim, S.real), keys: S.keys, sim, simSeeds, real: S.real,
    members: S.members.map((m) => m.map((i) => world.countries[i].iso3)) };
  if (!ci) return out;
  out.ci90 = bootstrapRho(sim, S.real);
  const o = world.countries[ctx.idxOfIso(ref.origin)];
  const ll = (c) => (c.capital && Number.isFinite(c.capital.lat) ? [c.capital.lat, c.capital.lon] : [c.centroid[1], c.centroid[0]]);
  const [la, lo] = ll(o);
  const dist = S.idx.map((i) => { const [b, l] = ll(world.countries[i]); return haversineKm(la, lo, b, l); });
  const pax = S.members.map((m) => -m.reduce((s, i) => s + (+world.countries[i].airPaxM || 0), 0));
  out.rhoDist = spearman(dist, S.real); out.ciDist = bootstrapRho(dist, S.real);
  out.rhoPax = spearman(pax, S.real); out.ciPax = bootstrapRho(pax, S.real);
  return out;
}
const sameSet = (a, b) => a && b && a.keys.join() === b.keys.join() && a.members.map((m) => m.join("+")).join() === b.members.map((m) => m.join("+")).join();
const scoreSummary = (s) => (s ? { set: s.set, n: s.n, seeds: s.seeds, rho: rnd(s.rho), ci90: s.ci90 && s.ci90.map((x) => rnd(x)),
  rhoDist: rnd(s.rhoDist), ciDist: s.ciDist && s.ciDist.map((x) => rnd(x)), rhoPax: rnd(s.rhoPax), ciPax: s.ciPax && s.ciPax.map((x) => rnd(x)) } : null);

// COVID-19 and H1N1 (in-sample): the map set (the package-1 rows, unchanged on v4), the full set, the naive baselines,
// and the package-1 extras on the map set.
function arrivalOrder(ctx, ref, { origin, month, seeds }) {
  const { world, isPoint } = ctx;
  const runs = instrument(ctx, { origin, month, seeds });
  const map = scoreArrival(ctx, runs, ref, { set: "map" }), full = scoreArrival(ctx, runs, ref, { set: "full" });
  const { keys, real, simSeeds, sim: meanDay } = map;
  const medDay = keys.map((_, c) => median(simSeeds.map((row) => row[c])));
  const perSeed = simSeeds.map((row) => {
    const k = row.map((d, c) => [d, real[c]]).filter(([d]) => d < CENS);
    return spearman(k.map((x) => x[0]), k.map((x) => x[1]));
  }).filter(Number.isFinite);
  // first-20 overlap: real order by (date, iso3), simulated order by (ensemble mean day, iso3)
  const order = (vals) => keys.map((iso, a) => [vals[a], iso]).sort((x, y) => x[0] - y[0] || (x[1] < y[1] ? -1 : 1)).map((x) => x[1]);
  const realTop = order(real).slice(0, 20), simTop = order(meanDay).slice(0, 20);
  const overlap = realTop.filter((c) => simTop.includes(c)).length;
  // the largest rank residuals (simulated rank minus real rank; positive = the model is late)
  const rs = rank(meanDay), rr = rank(real);
  const resid = keys.map((iso, a) => ({ iso, simDay: rnd(meanDay[a], 1), realDay: real[a], d: rs[a] - rr[a] }));
  resid.sort((a, b) => b.d - a.d);
  // mapped countries reached (on v4 every inhabited country is mapped)
  const reached = runs.map((r) => r.filter((v, i) => world.inhabited[i] && !isPoint(i) && v >= 0).length);
  return {
    origin, month, seeds, n: map.n,
    rho: rnd(map.rho),
    rhoMedianDay: rnd(spearman(medDay, real)),
    rhoPerSeed: rnd(mean(perSeed)), rhoPerSeedSd: rnd(sd(perSeed)),
    top20Overlap: overlap, realTop20: realTop, simTop20: simTop,
    reachedMedian: median(reached),
    lateResiduals: resid.slice(0, 8).map((x) => ({ ...x, d: rnd(x.d, 1) })),
    earlyResiduals: resid.slice(-8).reverse().map((x) => ({ ...x, d: rnd(x.d, 1) })),
    fullSameAsMap: sameSet(map, full),
    _map: map, _full: full, // the scores with their arrays; rowsFor puts them in the rows, the JSON metrics drop them
  };
}

// Held-out rows (SPEC §11.2): SARS 2003 and mpox 2022, each on the map and full sets, plus a sensitivity variant
// (SARS seeded in Hong Kong, February 2003, full set without CHN and HKG; mpox seeded in Nigeria, March 2022, full set).
function heldoutRows(ctx, held, seeds) {
  const one = (ref, vid, set) => {
    const v = vid ? ref.variants.find((x) => x.id === vid) : null;
    const r = v ? { ...ref, origin: v.origin, t0: v.t0 } : ref;
    const runs = instrument(ctx, { origin: r.origin, month: v ? v.month : ref.month, seeds });
    if (!runs) return { na: `n/a (the engine has no ${r.origin === "HKG" ? "Hong Kong" : r.origin} to seed)` };
    return scoreArrival(ctx, runs, r, { set, exclude: v && v.exclude ? v.exclude : [] });
  };
  const out = {
    sarsMap: one(held.sars, null, "map"), sarsFull: one(held.sars, null, "full"), sarsHK: one(held.sars, "hk", "full"),
    mpoxMap: one(held.mpox, null, "map"), mpoxFull: one(held.mpox, null, "full"), mpoxNGA: one(held.mpox, "nga", "full"),
  };
  out.sarsFullSameAsMap = sameSet(out.sarsMap, out.sarsFull);
  out.mpoxFullSameAsMap = sameSet(out.mpoxMap, out.mpoxFull);
  return out;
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
      // "reached" counts mapped countries (SPEC §11.5.8: countriesReachedRule; countriesReached on older engines)
      reached: median(rs.map((r) => (typeof r.countriesReachedRule === "number" ? r.countriesReachedRule : r.countriesReached))),
      reachedAll: median(rs.map((r) => r.countriesReached)),
      humansLeft: rnd(median(rs.map((r) => r.humansLeftFrac))),
      hlNonContained: nc.length ? rnd(median(nc.map((r) => r.humansLeftFrac))) : null,
    };
  }
  return out;
}

// ------------------------------------------------------------------ 8. demo
// The first frame's "countries reached" counts mapped countries (SPEC §11.5.8; every country on v4); regions and
// detections count every country. Fallen by day 120 is given as all · mapped (the target, ≥ 6, applies to all).
function demo(ctx) {
  const { ZSim, world, P, isPoint } = ctx;
  const D = ZSim.DEMO;
  const sim = ZSim.createSim(world, P(D.preset), D.seed, { history: false });
  sim.seedOutbreak(D.patientZero, D.seedCount);
  sim.runTo(D.startDay);
  const st = sim.state, d = sim.day, regions = new Set();
  let reached = 0, reachedAll = 0, detected = 0;
  for (let i = 0; i < world.n; i++) {
    if (st.firstDay[i] >= 0) { reachedAll++; if (!isPoint(i)) reached++; regions.add(world.countries[i].region); }
    if (st.detectDay[i] >= 0) detected++;
  }
  const air3 = sim.events.filter((e) => e.type === "arrival" && e.data && e.data.via === "air" && e.day > d - 3).length;
  const airCountries = [];
  for (let i = 0; i < world.n; i++) if (st.firstDay[i] >= 0 && st.via[i] === 2) airCountries.push(world.countries[i].iso3);
  sim.runTo(120);
  const fallenEv = sim.events.filter((e) => e.type === "fallen" && e.day <= 120);
  const fallen120 = fallenEv.length, fallen120Mapped = fallenEv.filter((e) => !isPoint(world.indexOf(e.key))).length;
  sim.runTo(sim.params.maxDays);
  const o = sim.outcome;
  const frameOk = reached >= 8 && reached <= 16 && regions.size >= 2 && detected >= 1 && air3 >= 1;
  return { patientZero: D.patientZero, preset: D.preset, seed: D.seed, startDay: D.startDay,
    frame: { reached, reachedAll, regions: regions.size, regionNames: [...regions].sort(), detected, airArrivalsLast3: air3,
      airCountries: airCountries.sort(), ok: frameOk },
    fallenBy120: fallen120, fallenBy120Mapped: fallen120Mapped, outcome: o ? o.type : null, endDay: o ? o.day : null };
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
  return cached(ctx, `tail|${preset}|${seeds}`, () => tailRunsNow(ctx, preset, seeds));
}
function tailRunsNow(ctx, preset, seeds) {
  const { world, P, idxOfIso, isPoint, features: f } = ctx;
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
    let H = 0, Rt = 0, fallenN = 0, fallenRule = 0, fallenPoint = 0;
    for (let i = 0; i < n; i++) {
      H += hum(i); if (R) Rt += R[i];
      if (world.inhabited[i] && st.fallDay[i] >= 0) { fallenN++; if (isPoint(i)) fallenPoint++; else fallenRule++; }
    }
    const big = bigOf(st);
    runs.push({ seed: s, day: sim.day, outcome: ended ? ended.type : null, E, brazil: hum(bra) / world.pop0[bra],
      world: H / W0, bigFallen: big.share, bigFallenN: big.n, bigFallenAtOutcome: atOutcome ? atOutcome.share : NaN,
      peakHidden, hiddenEnd: R ? Rt / W0 : NaN, fallenN, fallenRule, fallenPoint });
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
    fallenRule: median(col("fallenRule")), fallenRuleRange: range("fallenRule"), fallenPoint: median(col("fallenPoint")),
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
    // the world-falls count over the rule set (the mapped countries; every inhabited country before package 3)
    worldFellCount: Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * ctx.ruleCount),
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

// ------------------------------------------------------------------ 13. the SPEC §7 set, observed day by day (package 3)
// One strain, seeds 1…N × the 5 patient zeros, 5 bitten, run to the outcome with history off (as `detection`). After
// every step the observer reads, where the engine has them:
//  - announcements (state.announceDay): the lag detectDay → announceDay of every country that announced that day;
//  - the DENYING invariant (SPEC §11.3.2): flags & FLAG.DENYING set ⇔ status DETECTED, announceDay < 0, sim._annAt ≥ 0;
//  - planned delays (sim._annAt): a new planned day starts a delay of _annAt − day; when it is cleared (-1) the delay
//    ended, in a leak if that day's `detected` event for the country has data.leak;
//  - sea movers (sim.seaFlowE): each sea edge's increment, and whether its source government was down at the end of
//    the day (sim._govDown, else tracked: COLLAPSED, or FALLEN after falling while COLLAPSED). The status at the end of
//    the day is the one the travel step used except for a country cleared on that day's sweep (rare).
// At the end of the run: the `detected` events by cause, `coverup` and never-admitted `cleared` events, the global
// alert day, and each reached country's first-arrival route and arrival/detection/announcement days.
function set7(ctx, preset, seedsPer) {
  return cached(ctx, `set7|${preset}|${seedsPer}`, () => set7Now(ctx, preset, seedsPer));
}
export function classifyDetected(e) {
  const d = (e && e.data) || {};
  if (d.imported) return "imported";
  if (d.leak && d.flight) return "leakFlight";
  if (d.leak) return "leak";
  if (d.forced) return `forced:${d.forced}`;
  if (d.flight) return "flight";
  if (d.denied >= 1) return "delay";
  return "prompt";
}
function set7Now(ctx, preset, seedsPer) {
  const { ZSim, world, P, features: f } = ctx;
  const n = world.n, DET = ZSim.STATUS.DETECTED, COL = ZSim.STATUS.COLLAPSED, FAL = ZSim.STATUS.FALLEN;
  const DENY = ZSim.FLAG && ZSim.FLAG.DENYING;
  const gov = world.countries.map((c) => +c.govIndex || 0);
  const nSea = f.sea ? world.seaFrom[n] : 0, seaSrc = new Int32Array(nSea);
  for (let i = 0; i < n && f.sea; i++) for (let e = world.seaFrom[i]; e < world.seaFrom[i + 1]; e++) seaSrc[e] = i;
  const acc = { preset, runs: 0, lags: [], causes: {}, coverups: [], neverAdmitted: 0, plans: { n3: 0, leak3: 0, ended: 0 },
    alert: [], flag: { mismatch: 0, checked: 0, available: false }, firstBySea: { sea: 0, arrivals: 0 },
    seaFlow: { total: 0, down: 0 }, regional: {} };
  const reg = (r) => (acc.regional[r] ||= { ann: [], det: [] });
  for (const pz of PZ5) for (let s = 1; s <= seedsPer; s++) {
    const sim = ZSim.createSim(world, P(preset), s, { history: false });
    sim.seedOutbreak(pz, 5);
    const st = sim.state, p = world.indexOf(pz);
    const annAt = f.announce && sim._annAt instanceof Int16Array ? sim._annAt : null;
    const prevAnn = f.announce ? Int16Array.from(st.announceDay) : null;
    const prevAt = annAt ? Int16Array.from(annAt) : null, planDelay = new Int16Array(n).fill(-1);
    const flow = f.sea ? sim.seaFlowE : null, prevFlow = flow ? Float64Array.from(flow) : null;
    const gdTrack = new Uint8Array(n), prevStatus = Uint8Array.from(st.status);
    let evLen = sim.events.length;
    while (!sim.outcome) {
      if (!sim.step()) break;
      const day = sim.day, ev = sim.events, detToday = new Map();
      for (let k = evLen; k < ev.length; k++) if (ev[k].type === "detected" && ev[k].key != null) detToday.set(world.indexOf(ev[k].key), ev[k]);
      evLen = ev.length;
      const gd = sim._govDown instanceof Uint8Array ? sim._govDown : null;
      for (let i = 0; i < n; i++) {
        const sti = st.status[i];
        if (sti === FAL) { if (prevStatus[i] !== FAL) gdTrack[i] = prevStatus[i] === COL ? 1 : 0; } else gdTrack[i] = 0;
        prevStatus[i] = sti;
        if (!f.announce) continue;
        if (st.announceDay[i] >= 0 && prevAnn[i] < 0) acc.lags.push([gov[i], st.announceDay[i] - st.detectDay[i]]);
        prevAnn[i] = st.announceDay[i];
        if (!annAt) continue;
        const def = sti === DET && st.announceDay[i] < 0 && annAt[i] >= 0;
        if (DENY) { acc.flag.checked++; if (((st.flags[i] & DENY) !== 0) !== def) acc.flag.mismatch++; }
        if (annAt[i] !== prevAt[i]) {
          if (prevAt[i] >= 0 && planDelay[i] >= 0) { // the running delay ended (announced, cleared or replanned)
            acc.plans.ended++;
            if (planDelay[i] >= 3) {
              acc.plans.n3++;
              const e = detToday.get(i);
              if (annAt[i] < 0 && e && e.data && e.data.leak) acc.plans.leak3++;
            }
            planDelay[i] = -1;
          }
          if (annAt[i] >= 0) planDelay[i] = annAt[i] - day;
          prevAt[i] = annAt[i];
        }
      }
      if (flow) {
        for (let e = 0; e < nSea; e++) {
          const inc = flow[e] - prevFlow[e];
          if (inc <= 0) continue;
          prevFlow[e] = flow[e];
          const i = seaSrc[e], sti = st.status[i];
          const down = sti === COL || (sti === FAL && (gd ? gd[i] === 1 : gdTrack[i] === 1));
          acc.seaFlow.total += inc; if (down) acc.seaFlow.down += inc;
        }
      }
    }
    acc.runs++;
    if (annAt && DENY) acc.flag.available = true;
    let cov = 0;
    for (const e of sim.events) {
      if (e.type === "detected" && f.announce) { const c = classifyDetected(e); acc.causes[c] = (acc.causes[c] || 0) + 1; }
      else if (e.type === "coverup") cov++;
      else if (e.type === "cleared" && e.data && e.data.denied) acc.neverAdmitted++;
    }
    acc.coverups.push(cov);
    acc.alert.push(typeof sim.globalAlertDay === "number" ? sim.globalAlertDay : -1);
    for (let i = 0; i < n; i++) {
      if (i === p || st.firstDay[i] < 0) continue;
      if (st.via[i] >= 2) { acc.firstBySea.arrivals++; if (st.via[i] === 5) acc.firstBySea.sea++; }
      const r = reg(world.countries[i].region), w = reg("World");
      if (st.detectDay[i] >= 0) { r.det.push(st.detectDay[i] - st.firstDay[i]); w.det.push(st.detectDay[i] - st.firstDay[i]); }
      if (f.announce && st.announceDay[i] >= 0) { r.ann.push(st.announceDay[i] - st.firstDay[i]); w.ann.push(st.announceDay[i] - st.firstDay[i]); }
    }
  }
  return acc;
}

// ------------------------------------------------------------------ 14. announcements and cover-ups (SPEC §11.3, §11.8)
function denial(ctx, seedsPer) {
  const { world, features: f } = ctx;
  const govs = world.countries.filter((c, i) => world.inhabited[i]).map((c) => +c.govIndex || 0);
  const q1 = quantile(govs, 1 / 3), q2 = quantile(govs, 2 / 3);
  const terc = (g) => (g <= q1 ? 0 : g > q2 ? 2 : 1);
  const lagGov = {}, alert = {};
  for (const id of ["shambler", "lurker", "sprinter"]) {
    const a = set7(ctx, id, seedsPer);
    alert[id] = { median: median(a.alert.filter((d) => d >= 0)), never: a.alert.filter((d) => d < 0).length, runs: a.runs };
    if (id === "sprinter" || !f.announce) continue;
    const by = [[], [], []];
    for (const [g, lag] of a.lags) by[terc(g)].push(lag);
    lagGov[id] = { mean: by.map((v) => rnd(mean(v), 2)), median: by.map((v) => median(v)), n: by.map((v) => v.length) };
  }
  const sh = set7(ctx, "shambler", seedsPer);
  const regions = Object.keys(sh.regional).filter((r) => r !== "World").sort().concat(Object.keys(sh.regional).includes("World") ? ["World"] : []);
  const lagRegion = Object.fromEntries(regions.map((r) => [r, { announce: f.announce ? median(sh.regional[r].ann) : null,
    detect: median(sh.regional[r].det), n: sh.regional[r].ann.length }]));
  const per = (k) => rnd((sh.causes[k] || 0) / sh.runs, 2);
  const causes = f.announce ? { runs: sh.runs, prompt: per("prompt"), delay: per("delay"), leak: per("leak"), leakFlight: per("leakFlight"),
    forcedLockdown: per("forced:lockdown"), forcedCollapse: per("forced:collapse"), forcedFallen: per("forced:fallen"),
    flight: per("flight"), imported: per("imported"), neverAdmitted: rnd(sh.neverAdmitted / sh.runs, 2), totals: { ...sh.causes, neverAdmitted: sh.neverAdmitted } } : null;
  const coverups = f.announce ? { median: median(sh.coverups), mean: rnd(mean(sh.coverups), 2), delays3: sh.plans.n3,
    leaked3: sh.plans.leak3, share3: sh.plans.n3 ? sh.plans.leak3 / sh.plans.n3 : NaN, plansAvailable: !!sh.flag.available } : null;
  return { seedsPer, patientZeros: PZ5, available: f.announce, terciles: [rnd(q1), rnd(q2)], lagGov, lagRegion, causes, coverups, alert,
    flag: sh.flag.available ? { mismatch: sh.flag.mismatch, checked: sh.flag.checked } : null };
}

// ------------------------------------------------------------------ 15. sea routes (SPEC §11.4, §11.8)
function seaRoutes(ctx, seedsPer, reachSeeds) {
  const { ZSim, world, zdata, features: f } = ctx;
  const out = { seedsPer, reachSeeds, available: f.sea };
  if (f.sea) {
    out.firstBySea = {};
    for (const id of ["shambler", "revenant"]) { const a = set7(ctx, id, seedsPer); out.firstBySea[id] = { ...a.firstBySea, runs: a.runs }; }
    out.exodus = {};
    for (const id of ["sprinter", "revenant"]) {
      const a = set7(ctx, id, seedsPer);
      out.exodus[id] = { share: a.seaFlow.total > 0 ? a.seaFlow.down / a.seaFlow.total : NaN, perRun: a.seaFlow.total / a.runs,
        fromDown: a.seaFlow.down / a.runs, runs: a.runs };
    }
  }
  // Flights off (an empty legacy air list, which every engine honours), Revenant, 5 bitten in the source, up to day
  // 365: is the destination reached, and by sea? (On an engine without sea routes these islands are reached only by
  // land, if at all.)
  const noAir = ZSim.createWorld({ ...zdata, air: [] });
  ZSim.createWorld(zdata); // restore the registry encode/decode use
  const key = new Map(noAir.countries.map((c) => [c.iso3, c.key]));
  out.reach = SEA_REACH_PAIRS.map(([a, b]) => {
    const ka = key.get(a), kb = key.get(b);
    if (ka == null || kb == null) return { from: a, to: b, na: true };
    const j = noAir.indexOf(kb);
    let reached = 0, bySea = 0;
    const days = [];
    for (let s = 1; s <= reachSeeds; s++) {
      const sim = ZSim.createSim(noAir, ctx.P("revenant"), s, { history: false });
      sim.seedOutbreak(ka, 5);
      while (!sim.outcome && sim.day < 365 && sim.state.firstDay[j] < 0) if (!sim.step()) break;
      const st = sim.state;
      if (st.firstDay[j] >= 0) { reached++; days.push(st.firstDay[j]); if (st.via[j] === 5) bySea++; }
    }
    return { from: a, to: b, reached, bySea, medianDay: median(days), seeds: reachSeeds };
  });
  return out;
}

// ------------------------------------------------------------------ 16. islands (SPEC §7 tests 6 and 7, fixed seeds)
function islands(ctx) {
  const { ZSim, world, P } = ctx;
  const nz = world.indexOf("554"), py = world.indexOf("600");
  const fd = { nz: [], py: [] };
  for (let s = 1; s <= 60; s++) {
    const sim = ZSim.createSim(world, P("shambler"), s, { history: false });
    sim.seedOutbreak("076", 5);
    sim.runTo(180); // a first day ≤ 180 is fixed by day 180
    const d = (i) => (sim.state.firstDay[i] >= 0 && sim.state.firstDay[i] <= 180 ? 1 : 0);
    fd.nz.push(d(nz)); fd.py.push(d(py));
  }
  const sum = (a) => a.reduce((t, x) => t + x, 0);
  const contained = (pz) => {
    let k = 0;
    for (let s = 1; s <= 20; s++) if (ZSim.runHeadless(world, P("shambler"), s, pz, { maxDays: 200 }).outcome === "contained") k++;
    return k;
  };
  return { nz10: sum(fd.nz.slice(0, 10)), py10: sum(fd.py.slice(0, 10)), nz60: sum(fd.nz), py60: sum(fd.py),
    iceland: contained("352"), nigeria: contained("566"), originSeeds: 20 };
}

// ------------------------------------------------------------------ 17. small countries (SPEC §11.5, §11.8)
function micro(ctx, covidRef, seeds, tailSeeds) {
  const { ZSim, world, features: f } = ctx;
  const nPoint = f.point ? world.point.reduce((t, x) => t + x, 0) : 0;
  const rule = f.point ? { ruleCount: world.ruleCount,
    fallsAt: Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * world.ruleCount),
    inhabitedCount: world.inhabitedCount, points: nPoint } : null;
  let ranks = null;
  if (f.point) {
    const runs = instrument(ctx, { origin: "CHN", month: 12, seeds });
    const full = scoreArrival(ctx, runs, covidRef, { set: "full", ci: false });
    const rs = rank(full.sim), rr = rank(full.real);
    ranks = { n: full.n, countries: MICRO_RANKS.map((iso) => {
      const c = full.keys.indexOf(iso);
      return c < 0 ? { iso, sim: null, real: null } : { iso, sim: rs[c], real: rr[c] };
    }) };
  }
  let fallen = null;
  if (f.point) {
    const t = tailRuns(ctx, "sprinter", tailSeeds);
    fallen = { median: t.fallenPoint, of: nPoint, seeds: tailSeeds };
  }
  return { available: f.point, rule, ranks, fallen };
}

// ------------------------------------------------------------------ 18. observation (SPEC §11.3.9, §11.8)
// The COVID and H1N1 instrument with responses on (Lax), map set: ρ of each country's first arrival, detection and
// announcement (detectDay where there is no announceDay), never = day 451.
function observe(ctx, refs, seeds) {
  const out = { seeds, available: ctx.features.announce };
  for (const [name, ref, origin, month] of [["covid", refs.covid, "CHN", 12], ["h1n1", refs.h1n1, "MEX", 4]]) {
    const r = instrument(ctx, { origin, month, seeds, responses: true, observe: true });
    const annRuns = r.ann.map((a, k) => (a ? a.map((d, i) => (d >= 0 ? d : r.det[k][i])) : r.det[k]));
    const one = (runs) => scoreArrival(ctx, runs, ref, { set: "map", ci: false });
    const A = one(r.first), D = one(r.det), N = one(annRuns);
    out[name] = { n: A.n, arrival: rnd(A.rho), detection: rnd(D.rho), announcement: rnd(N.rho) };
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
const NA = "n/a"; // the status of a row with a target whose engine feature is missing (not counted as PASS or FAIL)
const ci = (c) => (c && Number.isFinite(c[0]) ? `[${fmt(c[0])}–${fmt(c[1])}]` : "[n/a]");
// The JSON fields of an arrival-order row (SPEC §11.8); --compare recomputes the paired interval from them.
const arrivalFields = (s) => ({ n: s.n, keys: s.keys, sim: s.sim.map((x) => rnd(x, 3)), simSeeds: s.simSeeds, real: s.real,
  ci90: s.ci90.map((x) => rnd(x, 4)), rhoDist: rnd(s.rhoDist, 4), ciDist: s.ciDist.map((x) => rnd(x, 4)), rhoPax: rnd(s.rhoPax, 4),
  ciPax: s.ciPax.map((x) => rnd(x, 4)) });
const heldDisplay = (s) => `ρ ${fmt(s.rho)} ${ci(s.ci90)} n=${s.n} · distance ${fmt(s.rhoDist)} · airport size ${fmt(s.rhoPax)}`;
const HELD_LABELS = {
  sarsMap: "SARS 2003 (China, Nov 2002), map set",
  sarsFull: "SARS 2003 (China, Nov 2002), full set",
  sarsHK: "SARS 2003, Hong Kong variant (Feb 2003; full set without CHN, HKG)",
  mpoxMap: "mpox 2022 (United Kingdom, Apr 2022), map set",
  mpoxFull: "mpox 2022 (United Kingdom, Apr 2022), full set",
  mpoxNGA: "mpox 2022, Nigeria variant (Mar 2022; full set)",
};
const LAG_NAMES = ["low", "mid", "high"];

// One row per number. `value` is what --compare subtracts; `display` is what the table prints.
function rowsFor(key, m) {
  const R = [];
  const row = (id, label, value, display, target = "", status = null, extra = {}) =>
    R.push({ id: `${key}.${id}`, metric: key, label, value: value ?? null, display, target, status, ...extra });
  if (key === "covid" || key === "h1n1") {
    const a = m._map, b = m._full;
    row("rho", `ρ arrival order, ensemble mean day (n=${a.n}, ${m.seeds} seeds): map set [90% country bootstrap]`, m.rho,
      `${fmt(a.rho)} ${ci(a.ci90)} (n=${a.n})`, "≥ 0.70", check(a.rho, ">=", 0.70), arrivalFields(a));
    row("full", "  full set: every reference country the engine has, unfolded", rnd(b.rho),
      `${fmt(b.rho)} ${ci(b.ci90)} (n=${b.n})${m.fullSameAsMap ? " (= map set)" : ""}`, "≥ 0.70", check(b.rho, ">=", 0.70),
      arrivalFields(b));
    row("baseDist", "  naive baseline, map set: distance from the origin (nearer first)", rnd(a.rhoDist),
      `${fmt(a.rhoDist)} ${ci(a.ciDist)}`, "report");
    row("basePax", "  naive baseline, map set: airport size (bigger first)", rnd(a.rhoPax), `${fmt(a.rhoPax)} ${ci(a.ciPax)}`, "report");
    row("rhoMedianDay", "ρ, ensemble-median day (map set)", m.rhoMedianDay, fmt(m.rhoMedianDay));
    row("rhoPerSeed", "ρ per seed, mean ± sd (reached in both)", m.rhoPerSeed, `${fmt(m.rhoPerSeed)} ± ${fmt(m.rhoPerSeedSd)}`);
    row("top20", "real first 20 ∩ simulated first 20", m.top20Overlap, `${m.top20Overlap}/20`);
    row("reached", "mapped countries reached (median)", m.reachedMedian, fmt(m.reachedMedian));
  } else if (key === "heldout") {
    // HELD OUT (SPEC §11.2.1): no target, no status, not in the pass count; heldOut: true in the JSON.
    for (const id of Object.keys(HELD_LABELS)) {
      const s = m[id], same = (id === "sarsFull" && m.sarsFullSameAsMap) || (id === "mpoxFull" && m.mpoxFullSameAsMap);
      R.push({ id: `heldout.${id}`, metric: key, label: HELD_LABELS[id],
        value: s && !s.na ? rnd(s.rho) : null, display: s && !s.na ? `${same ? "= map set: " : ""}${heldDisplay(s)}` : s.na,
        status: null, heldOut: true, ...(s && !s.na ? arrivalFields(s) : {}) });
    }
  } else if (key === "denial") {
    const na = "n/a (engine has no announcements)";
    const lg = m.lagGov, ok = m.available && ["shambler", "lurker"].every((id) => lg[id] && lg[id].mean[0] > lg[id].mean[2]);
    const lgs = (id) => `${id[0].toUpperCase()}${id.slice(1)} ${lg[id].mean.map((x) => fmt(x, 1)).join(" · ")}`;
    row("lagGov", `Shambler, Lurker (§7 set): mean days detection → announcement by govIndex tercile, ${LAG_NAMES.join(" · ")}`,
      m.available ? lg.shambler.mean[0] : null, m.available ? `${lgs("shambler")}; ${lgs("lurker")}` : na,
      "low > high, both", m.available ? (ok ? "PASS" : "FAIL") : NA, { note: `terciles of the inhabited countries' govIndex: ≤ ${m.terciles[0]}, > ${m.terciles[1]}` });
    const w = m.lagRegion.World;
    row("lagRegion", "Shambler: median days arrival → announcement (→ detection), world", m.available && w ? w.announce : null,
      m.available && w ? `${fmt(w.announce, 1)} (${fmt(w.detect, 1)}) n=${w.n}` : na, "report");
    if (m.available) {
      for (const [r, v] of Object.entries(m.lagRegion)) {
        if (r === "World") continue;
        row(`lagRegion.${r}`, `  ${r}`, v.announce, `${fmt(v.announce, 1)} (${fmt(v.detect, 1)}) n=${v.n}`);
      }
    }
    const c = m.causes;
    row("causes", "Shambler, announcements per run: prompt · delay · leak · leak by flight · forced L/C/F · flight · imported · never admitted",
      c ? c.leak : null, c ? `${fmt(c.prompt, 1)} · ${fmt(c.delay, 1)} · ${fmt(c.leak, 1)} · ${fmt(c.leakFlight, 1)} · ` +
        `${fmt(c.forcedLockdown, 1)}/${fmt(c.forcedCollapse, 1)}/${fmt(c.forcedFallen, 1)} · ${fmt(c.flight, 1)} · ${fmt(c.imported, 1)} · ` +
        `${fmt(c.neverAdmitted, 2)}` : na, "report");
    const v = m.coverups;
    row("coverups", "Shambler: coverup events per run (median) · delays of 3+ days that ended in a leak", v ? v.median : null,
      v ? `${fmt(v.median, 1)} · ${v.plansAvailable ? `${pct(v.share3)} of ${v.delays3}` : "n/a (no sim._annAt)"}` : na, "report");
    const al = m.alert;
    row("alert", "median global-alert day (§7 set): Shambler · Sprinter · Lurker", al.shambler.median,
      ["shambler", "sprinter", "lurker"].map((id) => `${fmt(al[id].median, 1)}${al[id].never ? ` (${al[id].never} never)` : ""}`).join(" · "), "report");
    row("flag", "Shambler (§7 set): country-days where the DENYING bit disagrees with its definition", m.flag ? m.flag.mismatch : null,
      m.flag ? `${m.flag.mismatch} of ${m.flag.checked}` : na, "data plumbing: 0", m.flag ? (m.flag.mismatch === 0 ? "PASS" : "FAIL") : NA);
  } else if (key === "sea") {
    const na = "n/a (engine has no sea routes)";
    const fb = m.firstBySea, ex = m.exodus;
    const one = (v) => `${v.sea}/${v.arrivals} (${pctS(v.arrivals ? v.sea / v.arrivals : NaN)})`;
    row("firstBySea", "first arrivals by sea / all first arrivals (§7 set): Shambler · Revenant",
      fb ? (fb.shambler.arrivals ? fb.shambler.sea / fb.shambler.arrivals : null) : null, fb ? `${one(fb.shambler)} · ${one(fb.revenant)}` : na, "report");
    row("exodus", "bitten sea movers who left a state whose government was down (§7 set): Sprinter · Revenant",
      ex ? ex.sprinter.share : null, ex ? ["sprinter", "revenant"].map((id) => (ex[id].perRun > 0
        ? `${pct(ex[id].share)} of ${fmt(ex[id].perRun, 0)} a run` : "no sea movers")).join(" · ") : na, "report");
    const ok = m.reach.filter((r) => !r.na);
    row("reach", `flights off, Revenant, ${seedsN(m.reachSeeds)}, 365 days: pairs reached · reached by sea (runs)`,
      ok.reduce((t, r) => t + r.bySea, 0), `${ok.filter((r) => r.reached).length}/${ok.length} pairs reached · ` +
        `${ok.reduce((t, r) => t + r.reached, 0)} runs, ${m.available ? ok.reduce((t, r) => t + r.bySea, 0) : "n/a"} by sea`, "report");
    for (const r of m.reach) {
      row(`reach.${r.from}-${r.to}`, `  ${r.from} → ${r.to}: reached · by sea (median day)`, r.na ? null : r.reached,
        r.na ? `n/a (no ${r.to})` : `${r.reached}/${r.seeds} · ${m.available ? `${r.bySea}` : "n/a"}${r.reached ? ` (day ${fmt(r.medianDay, 0)})` : ""}`);
    }
  } else if (key === "islands") {
    row("nz", "Shambler BRA, seeds 1–10: New Zealand · Paraguay reached by day 180", m.nz10, `${m.nz10}/10 · ${m.py10}/10`,
      "≤ 2 · ≥ 6", m.nz10 <= 2 && m.py10 >= 6 ? "PASS" : "FAIL");
    row("nz60", "  same, seeds 1–60", m.nz60, `${m.nz60}/60 · ${m.py60}/60`, "report");
    row("origin", "Shambler, maxDays 200, seeds 1–20: Iceland contained · Nigeria contained", m.iceland,
      `${m.iceland}/20 · ${m.nigeria}/20`, "≥ 10 · ≤ 2", m.iceland >= 10 && m.nigeria <= 2 ? "PASS" : "FAIL");
  } else if (key === "micro") {
    const na = "n/a (engine has no point countries)";
    const r = m.rule;
    row("rule", "world.ruleCount · world-falls count · inhabitedCount · point countries", r ? r.ruleCount : null,
      r ? `${r.ruleCount} · ${r.fallsAt} · ${r.inhabitedCount} · ${r.points}` : na, "data plumbing: 175 · 88",
      r ? (r.ruleCount === 175 && r.fallsAt === 88 ? "PASS" : "FAIL") : NA);
    row("ranks", `COVID full set${m.ranks ? ` (n=${m.ranks.n})` : ""}: simulated (real) rank of ${MICRO_RANKS.join(", ")}`, null,
      m.ranks ? m.ranks.countries.map((c) => `${c.iso} ${c.sim == null ? "—" : fmt(c.sim, 1)} (${c.real == null ? "—" : fmt(c.real, 1)})`).join(" · ") : na, "report");
    row("fallen", `tail runs (Sprinter BRA, day 730): small countries fallen (median)`, m.fallen ? m.fallen.median : null,
      m.fallen ? `${fmt(m.fallen.median, 1)} of ${m.fallen.of}` : na, "report");
  } else if (key === "observe") {
    for (const id of ["covid", "h1n1"]) {
      const v = m[id];
      row(id, `${id === "covid" ? "COVID" : "H1N1"} instrument with responses on (Lax, ${seedsN(m.seeds)}), map set: ρ of first arrival · detection · announcement`,
        v.arrival, `${fmt(v.arrival)} · ${fmt(v.detection)} · ${fmt(v.announcement)}${m.available ? "" : " (no announcements: = detection)"} (n=${v.n})`, "report");
      row(`${id}.detection`, `${id} detection ρ`, v.detection, fmt(v.detection), "", null, { hidden: true });
      row(`${id}.announcement`, `${id} announcement ρ`, v.announcement, fmt(v.announcement), "", null, { hidden: true });
    }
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
    const fr = m.fallenRule ?? m.fallenN, frr = m.fallenRuleRange ?? m.fallenNRange; // older JSON: every country was mapped
    row("fallenN", `  countries fallen by day 730, all · mapped (the rule set), median [mapped range] (world falls at ${m.worldFellCount}; keep mapped ≥ 95)`,
      fr, `${fmt(m.fallenN, 1)} · ${fmt(fr, 1)}${frr ? ` [${frr.join("–")}]` : ""}`);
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
      row(id, `${id.padEnd(8)} as played (to the outcome, median day ${fmt(v.outcomeDay, 1)}): waves/epidemics · countries · width, report only (decided)`,
        v.played.share, one(v.played));
      row(`${id}Night`, `${id.padEnd(8)} long night (to day 730): waves/epidemics · countries · width, report only (decided)`, v.night.share, one(v.night));
    }
    // Second waves are report-only, decided by the user in October 2026 (SPEC §11.12): no target.
    row("pooled", `all strains, as played (5 patient zeros × ${seedsN(m.seedsPer)} each): waves / country-epidemics, report only (decided)`,
      m.pooled.share, `${m.pooled.waves}/${m.pooled.epidemics} (${pctS(m.pooled.share)})`, "report only (decided)");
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
      row(id, `${id.padEnd(8)} fell/cont/surv · fellDay · reached (mapped) · HL · HLnc`, v.fell,
        `${pct(v.fell)}/${pct(v.contained)}/${pct(v.survived)} · ${fmt(v.fellDay, 0)} · ${fmt(v.reached, 0)} · ` +
        `${fmt(v.humansLeft)} · ${fmt(v.hlNonContained)}`, bands.map((b) => b.show).join(", "), status);
      for (const s of ["contained", "survived", "fellDay", "reached", "reachedAll", "humansLeft", "hlNonContained"]) {
        row(`${id}.${s}`, `${id} ${s}`, v[s], fmt(v[s]), "", null, { hidden: true });
      }
    }
  } else if (key === "demo") {
    const inWindow = m.outcome === "fell" && m.endDay >= 100 && m.endDay <= 130;
    row("end", `DEMO ${m.preset} ${m.patientZero} seed ${m.seed}: end`, m.endDay, `${m.outcome} day ${m.endDay}`,
      "fell, day 100–130", inWindow ? "PASS" : "FAIL");
    row("frame", `day ${m.startDay}: mapped countries reached · regions · detected · air ≤ 3 d`, m.frame.reached,
      `${m.frame.reached} · ${m.frame.regions} · ${m.frame.detected} · ${m.frame.airArrivalsLast3}`, "SPEC §3.1",
      m.frame.ok ? "PASS" : "FAIL");
    row("fallen120", "fallen events by day 120: all · mapped", m.fallenBy120,
      `${fmt(m.fallenBy120)} · ${fmt(m.fallenBy120Mapped ?? m.fallenBy120)}`, "≥ 6 (all)", check(m.fallenBy120, ">=", 6));
  } else if (key === "perf") {
    for (const [id, v] of Object.entries(m)) {
      row(id, `${id}: ms per run to day 730, full history (median of ${v.reps})`, v.ms, `${fmt(v.ms, 1)} ms (${v.days} d)`,
        "< 250 (hard 1000)", v.ms < 250 ? "PASS" : v.ms < 1000 ? "WARN" : "FAIL");
    }
  }
  return R;
}

// ------------------------------------------------------------------ main entry
// Which metrics a run computes: `only` (any of ALL_METRICS) or the default METRICS, plus `heldout` when asked.
export function metricList({ only, heldout = false } = {}) {
  const list = only && only.length ? ALL_METRICS.filter((m) => only.includes(m)) : [...METRICS];
  if (heldout && !list.includes("heldout")) list.push("heldout");
  return list;
}

export async function runRealism({ engine, zdata, seeds = 40, only, heldout = false, root = ROOT, log = () => {}, instrumentExtra = null } = {}) {
  const t0 = performance.now();
  const want = metricList({ only, heldout });
  const refDir = resolve(root, "data/reference");
  // Held-out references are opened only when held-out rows are wanted (SPEC §11.2.1), and before anything else, so a
  // run under tools/heldout-guard.mjs fails at once.
  const held = want.includes("heldout") ? loadHeldOut(refDir) : null;
  const refs = loadReferences(refDir), bts = loadBts(refDir);
  const eng = await loadEngine({ engine, zdata, root });
  const ctx = context(eng);
  if (instrumentExtra) ctx.instrumentExtra = { ...instrumentExtra };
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
    denial: () => denial(ctx, cap(6)),
    sea: () => seaRoutes(ctx, cap(6), cap(16)),
    islands: () => islands(ctx),
    micro: () => micro(ctx, refs.covid, seeds, cap(6)),
    observe: () => observe(ctx, refs, cap(20)),
    heldout: () => heldoutRows(ctx, held, seeds),
  };
  for (const k of want) {
    const t = performance.now();
    metrics[k] = runners[k]();
    timings[k] = Math.round(performance.now() - t);
    log(`${k} ${timings[k]} ms`);
  }
  const rows = want.flatMap((k) => rowsFor(k, metrics[k]));
  // The JSON's metrics keep summaries; the arrays (keys, sim, simSeeds, real) live in the rows.
  for (const k of ["covid", "h1n1"]) {
    if (!metrics[k]) continue;
    const { _map, _full, ...rest } = metrics[k];
    metrics[k] = { ...rest, map: scoreSummary(_map), full: scoreSummary(_full) };
  }
  if (metrics.heldout) {
    metrics.heldout = Object.fromEntries(Object.entries(metrics.heldout).map(([k, v]) =>
      [k, v && typeof v === "object" ? (v.na ? v : scoreSummary(v)) : v]));
  }
  const { ZSim, world, zdata: z } = eng;
  const hasher = await zdataHasher(root);
  const rel = (p) => { const r = relative(root, p); return r && !r.startsWith("..") ? r : p; };
  return {
    harness: "zed-atlas-realism", version: 3,
    engine: {
      sim: rel(eng.enginePath), zdata: zdata ? rel(eng.zdataSrc) : `${rel(eng.zdataSrc)} buildZData()`, zsimVersion: ZSim.VERSION,
      zdataVersion: z.version ?? null,
      simSha256: sha256(readFileSync(eng.enginePath)), zdataSha256: hasher.fn(z), zdataHash: hasher.source,
      countries: world.n, airEdges: world.airTo ? world.airTo.length : null, landEdges: world.landTo ? world.landTo.length : null,
      seaEdges: world.seaTo ? world.seaTo.length : null,
      zdataKB: rnd(JSON.stringify(z).length / 1024, 1), zdataAirKB: z.air ? rnd(JSON.stringify(z.air).length / 1024, 1) : 0,
      constants: ZSim.CONSTANTS ? Object.keys(ZSim.CONSTANTS).length : null,
      features: ctx.features,
      ...(instrumentExtra ? { instrumentParams: { ...instrumentExtra } } : {}),
    },
    references: {
      bts: bts ? { file: `data/reference/${BTS_FILE}`, ratio2024: rnd(btsRatio(bts, "2024"), 4) } : null,
      heldOut: held ? Object.values(HELD_OUT_FILES).map((f) => `data/reference/${f}`) : null,
    },
    options: { seeds, only: want, heldout: want.includes("heldout") },
    runtimeMs: Math.round(performance.now() - t0), timings,
    rows,
    metrics,
  };
}

// The held-out ladder (SPEC §11.8): the COVID, H1N1 and held-out rows on four stages. Stages 3 and 4 must agree (the
// instrument has responses off, so announcements and imported-case checks cannot act); `agree` records it.
export const LADDER_STAGES = Object.freeze([
  { name: "v4", ...BASELINE_V4, params: null },
  { name: "+ small countries", params: { sea: false, denial: false, imports: false } },
  { name: "+ sea routes", params: { denial: false, imports: false } },
  { name: "+ announcements", params: null },
]);
export async function runLadder({ seeds = 40, root = ROOT, log = () => {} } = {}) {
  const stages = [];
  let last = null;
  for (const s of LADDER_STAGES) {
    log(`stage "${s.name}"`);
    const res = await runRealism({ engine: s.engine, zdata: s.zdata, seeds, only: ["covid", "h1n1", "heldout"], root,
      instrumentExtra: s.params, log: (x) => log(`  ${x}`) });
    // simSeeds stay out of the ladder file (the per-seed arrays are in tools/realism-v4-full.json and realism-v5.json)
    const rows = res.rows.map(({ simSeeds, ...r }) => r);
    stages.push({ name: s.name, params: s.params, engine: { sim: res.engine.sim, zdata: res.engine.zdata, zsimVersion: res.engine.zsimVersion,
      simSha256: res.engine.simSha256, zdataSha256: res.engine.zdataSha256, features: res.engine.features }, rows });
    last = res;
  }
  const key = (r) => JSON.stringify([r.value, r.display, r.keys || null, r.sim || null]);
  const A = new Map(stages[2].rows.map((r) => [r.id, key(r)]));
  const diff = stages[3].rows.filter((r) => A.get(r.id) !== key(r)).map((r) => r.id);
  return {
    harness: "zed-atlas-realism-ladder", version: 1, options: { seeds, heldout: true },
    stages,
    agree: { stages: [stages[2].name, stages[3].name], ok: diff.length === 0, differing: diff },
    generatedAt: new Date().toISOString(),
    frozen: { files: dataHashes(root), zdataSha256: last.engine.zdataSha256, simSha256: last.engine.simSha256,
      note: "sha256 of each file's bytes; the two held-out references without their `exposures` log (dataHashes)" },
  };
}

// ------------------------------------------------------------------ output
const pad = (x, w) => String(x).padEnd(w);
const width = (rows, f, cap = 99) => Math.min(cap, Math.max(0, ...rows.map((r) => f(r).length)));
const describe = (e) => `${e.sim} + ${e.zdata}: ${e.airEdges} air edges, ZDATA ${e.zdataKB} KB (air block ${e.zdataAirKB} KB)`;
const targetOf = (r) => (r.heldOut ? HELD_OUT_TARGET : r.target || "");

// Pass counts over the rows with a target. Held-out rows have none (status null); "n/a" rows (a missing engine
// feature) are counted apart.
export function passCount(rows) {
  const st = rows.filter((r) => !r.hidden && r.status && !r.heldOut), n = (f) => st.filter(f).length;
  return { pass: n((r) => r.status === "PASS"), warn: n((r) => r.status === "WARN"), fail: n((r) => r.status.startsWith("FAIL")),
    na: n((r) => r.status === NA), withTarget: st.length, heldOut: rows.filter((r) => r.heldOut).length };
}

export function formatTable(res) {
  const vis = res.rows.filter((r) => !r.hidden);
  const wL = width(vis, (r) => r.label), wV = width(vis, (r) => r.display, 44), wT = width(vis, targetOf);
  const lines = [`Zed Atlas realism · ${describe(res.engine)} · seeds ${res.options.seeds} · ${(res.runtimeMs / 1000).toFixed(1)} s`];
  let last = null;
  for (const r of vis) {
    const m = r.metric !== last ? r.metric : "";
    last = r.metric;
    lines.push(`${pad(m, 13)} ${pad(r.label, wL)}  ${pad(r.display, wV)}  ${pad(targetOf(r), wT)}  ${r.status || ""}`.trimEnd());
  }
  const c = passCount(res.rows);
  lines.push(`${c.pass} PASS, ${c.warn} WARN, ${c.fail} FAIL of ${c.withTarget - c.na} rows with a target` +
    (c.na ? `; ${c.na} n/a (the engine lacks the feature)` : "") +
    (c.heldOut ? `; ${c.heldOut} held-out rows (report only, never PASS or FAIL)` : ""));
  return lines.join("\n");
}

export function formatLadder(lad) {
  const ids = [];
  for (const s of lad.stages) for (const r of s.rows) if (!r.hidden && !ids.includes(r.id) && (r.keys || r.heldOut)) ids.push(r.id);
  const cell = (r) => (!r ? "—" : r.value == null ? "n/a" : `${fmt(r.value)} ${ci(r.ci90)} n=${r.n}`);
  const head = ["row", ...lad.stages.map((s) => s.name)];
  const body = ids.map((id) => [id, ...lad.stages.map((s) => cell(s.rows.find((r) => r.id === id)))]);
  const w = head.map((h, k) => Math.max(h.length, ...body.map((b) => b[k].length)));
  const line = (cells) => cells.map((c, k) => pad(c, w[k])).join("  ").trimEnd();
  return [`Zed Atlas held-out ladder · seeds ${lad.options.seeds} · rows marked heldout.* are HELD-OUT (report only)`,
    line(head), ...body.map(line),
    `stages "${lad.agree.stages[0]}" and "${lad.agree.stages[1]}" agree on every row: ${lad.agree.ok ? "yes" : `NO (a bug): ${lad.agree.differing.join(", ")}`}`].join("\n");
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

// The paired Δρ of two arrival-order rows (SPEC §11.2.5): with the same countries, the two-stage bootstrap interval and
// "no measurable change" unless it excludes zero; otherwise the plain difference, marked as over different countries.
export function arrivalDelta(x, y) {
  if (!x || !y || !Array.isArray(x.keys) || !Array.isArray(y.keys) || typeof x.value !== "number" || typeof y.value !== "number") return null;
  const d = y.value - x.value;
  if (x.keys.join() !== y.keys.join()) return { d, ci90: null, same: false, text: `${sign(d)}${fmt(d)} (different countries, n ${x.keys.length} → ${y.keys.length})` };
  if (!x.simSeeds || !y.simSeeds) return { d, ci90: null, same: true, text: `${sign(d)}${fmt(d)} (no per-seed data: no interval)` };
  const c = bootstrapDelta({ simSeeds: x.simSeeds, real: x.real }, { simSeeds: y.simSeeds, real: y.real });
  const sig = c[0] > 0 || c[1] < 0;
  return { d, ci90: c, same: true, measurable: sig,
    text: `${sign(d)}${fmt(d)} [${sign(c[0])}${fmt(c[0])}, ${sign(c[1])}${fmt(c[1])}] ${sig ? "change" : "no measurable change"}` };
}

export function compareResults(a, b, { heldout = false } = {}) {
  const A = new Map(a.rows.map((r) => [r.id, r])), B = new Map(b.rows.map((r) => [r.id, r]));
  const out = [];
  // the after run's row order (rows only one side has stay next to their metric), then rows only the before run has
  for (const id of new Set([...B.keys(), ...A.keys()])) {
    const x = A.get(id), y = B.get(id), r = y || x;
    if (((x && x.heldOut) || (y && y.heldOut)) && !heldout) continue; // held-out rows only with --heldout
    const num = x && y && typeof x.value === "number" && typeof y.value === "number";
    const d = num ? y.value - x.value : null;
    if (r.hidden && (!x || !y || d === 0 || x.display === y.display)) continue;
    const st = [x && x.status, y && y.status];
    const label = mergeLabel(x && x.label, y && y.label);
    const ad = num ? arrivalDelta(x, y) : null;
    out.push({ metric: r.metric, label: r.hidden ? `  ${label}` : label, change: `${x ? x.display : "—"} → ${y ? y.display : "—"}`,
      delta: ad ? ad.text : d == null ? "" : d === 0 ? "=" : `${sign(d)}${fmt(d, Math.abs(d) >= 10 ? 1 : 3)}`, target: targetOf(r),
      status: st[0] || st[1] ? `${st[0] || "—"} → ${st[1] || "—"}` : "" });
  }
  const wL = width(out, (r) => r.label), wC = width(out, (r) => r.change, 40), wD = width(out, (r) => r.delta, 30), wT = width(out, (r) => r.target);
  const lines = [`before: ${describe(a.engine)} · seeds ${a.options.seeds}`, `after:  ${describe(b.engine)} · seeds ${b.options.seeds}`];
  if (heldout) lines.push("rows heldout.* are HELD-OUT (report only): never targeted, never tuned for (SPEC §11.2.1)");
  let last = null;
  for (const r of out) {
    const m = r.metric !== last ? r.metric : "";
    last = r.metric;
    lines.push(`${pad(m, 13)} ${pad(r.label, wL)}  ${pad(r.change, wC)}  ${r.delta.padStart(wD)}  ${pad(r.target, wT)}  ${r.status}`.trimEnd());
  }
  return lines.join("\n");
}

// JSON with one level of indent per object, and arrays of numbers or strings on one line (the per-seed arrays).
export function toJson(o) {
  return JSON.stringify(o, null, 1).replace(/\[\n\s*([^[\]{}]*?)\n\s*\]/g, (m, inner) => `[${inner.split(/,\n\s*/).join(",")}]`) + "\n";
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
    else if (a === "--baseline-v4") { o.engine = resolve(ROOT, BASELINE_V4.engine); o.zdata = resolve(ROOT, BASELINE_V4.zdata); }
    else if (a === "--baseline-v5") { o.engine = resolve(ROOT, BASELINE_V5.engine); o.zdata = resolve(ROOT, BASELINE_V5.zdata); }
    else if (a === "--seeds") o.seeds = Math.max(1, parseInt(v(), 10) || 40);
    else if (a === "--only") o.only = v().split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--heldout") o.heldout = true;
    else if (a === "--ladder") o.ladder = true;
    else if (a === "--json") o.json = v();
    else if (a === "--compare") { o.compare = [v(), v()]; }
    else if (a === "-h" || a === "--help") o.help = true;
    else throw new Error(`unknown argument ${a}`);
  }
  for (const m of o.only || []) if (!ALL_METRICS.includes(m)) throw new Error(`unknown metric ${m} (one of ${ALL_METRICS.join(", ")})`);
  return o;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (err) { console.error(String(err.message)); process.exit(2); }
  if (o.help) {
    console.log(`node tools/realism.mjs [--engine sim.js] [--zdata zdata.json] [--baseline | --baseline-v3 | --baseline-v4 | --baseline-v5]
                       [--seeds 40] [--only ${ALL_METRICS.join(",")}] [--heldout] [--json out.json]
node tools/realism.mjs --ladder [--seeds 40] [--json tools/heldout-ladder.json]
node tools/realism.mjs --compare before.json after.json [--heldout]
  --baseline     the frozen pre-package-1 engine (${BASELINE.engine} + ${BASELINE.zdata})
  --baseline-v3  the engine as published after package 1 (${BASELINE_V3.engine} + ${BASELINE_V3.zdata})
  --baseline-v4  the engine as published after package 2 (${BASELINE_V4.engine} + ${BASELINE_V4.zdata})
  --baseline-v5  the engine as published after package 3 (${BASELINE_V5.engine} + ${BASELINE_V5.zdata})
  --heldout      also compute the HELD-OUT rows (SARS 2003, mpox 2022): report only, never targets (SPEC §11.2.1)
  --ladder       COVID, H1N1 and held-out rows on four stages: v4, + small countries, + sea routes, + announcements
  default metrics: ${METRICS.join(", ")}`);
    process.exit(0);
  }
  if (o.compare) {
    const [a, b] = o.compare.map((f) => JSON.parse(readFileSync(resolve(process.cwd(), f), "utf8")));
    console.log(compareResults(a, b, { heldout: !!o.heldout }));
    process.exit(0);
  }
  const log = (s) => process.stderr.write(`  ${s}\n`);
  if (o.ladder) {
    let lad;
    try { lad = await runLadder({ seeds: o.seeds, root: ROOT, log }); } catch (err) {
      console.error(`realism --ladder: ${err && err.stack || err}`);
      process.exit(1);
    }
    console.log(formatLadder(lad));
    if (o.json) { writeFileSync(resolve(process.cwd(), o.json), toJson(lad)); console.log(`wrote ${o.json}`); }
    process.exit(lad.agree.ok ? 0 : 1);
  }
  let res;
  try {
    res = await runRealism({ ...o, root: ROOT, log });
  } catch (err) {
    console.error(`realism: ${err && err.stack || err}`);
    if (!o.engine && !/heldout-guard/.test(String(err && err.message))) console.error("(the current engine or tools/zdata.mjs failed; `--baseline-v4` runs the frozen one)");
    process.exit(1);
  }
  console.log(formatTable(res));
  if (o.json) {
    writeFileSync(resolve(process.cwd(), o.json), toJson(res));
    console.log(`wrote ${o.json}`);
  }
}
