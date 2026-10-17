#!/usr/bin/env node
// tools/realism.mjs: the realism harness (realism roadmap, packages 1 to 4). It gives before/after numbers for every
// change to the engine or its data.
//
// Usage:
//   node tools/realism.mjs [--engine <sim.js>] [--zdata <zdata.json>] [--baseline | --baseline-v3 | --baseline-v4 | --baseline-v5 | --baseline-v6 | --baseline-v7 | --baseline-v8]
//                          [--seeds 40] [--only covid,h1n1,...] [--heldout] [--pathogen] [--json out.json]
//   node tools/realism.mjs --ladder --heldout [--seeds 40] [--json tools/heldout-ladder.json]
//   node tools/realism.mjs --compare before.json after.json [--heldout]
// A run that computes held-out rows also needs ZED_HELDOUT_AUTHORISED=package-11-step-8 (THE HELD-OUT INTERLOCK, below).
//
// Default: the current engine (src/sim.js) with ZDATA built by tools/zdata.mjs. `--baseline` is shorthand for the
// frozen pre-package-1 engine (tools/baseline-v2/sim.js + zdata.json), `--baseline-v3` for the engine as published
// after package 1 (the "before" of package 2), `--baseline-v4` for the engine as published after package 2 (the
// "before" of package 3), `--baseline-v5` for the engine as published after package 3 (the "before" of package 4) and
// `--baseline-v6` for the engine as published after package 4 (the "before" of package 5) and `--baseline-v7` for the
// engine as published after package 5 (SPEC-HISTORY §13.6.2 step 4.4).
// `--baseline-v8` is the engine as published after package 9 (docs/package-9-plan.md §5.3 step 5, which writes tools/baseline-v8/).
// `--seeds N` sets the size of the arrival-order ensembles (40). A smaller N scales the other metrics' counts down in
// proportion (at 40: borders 16 seeds, flights 24, detection, personalities, denial and sea 6 per patient zero, perf 5
// repeats and the page's 20 or 10 futures, tail 6 (Sprinter, and Revenant report only; `tail.brazil` always uses
// seeds 1-72), waves 3 per patient zero,
// cordons 6, the US land-flow diagnostic 6, sea reach 16, observe 20), for quick runs; the targets are meant for the
// full counts. The island rows use fixed seed counts (10, 60 and 20), because they mirror SPEC §7 tests 6 and 7, and
// the isolated instrument of the `regions` rows uses its fixed 5 seeds (SPEC §7.4).
//
// PACKAGE 4, REGIONS (SPEC §7.4). The `regions` metric runs the isolated instrument (every mapped country of 1M+
// people alone: Sprinter, March, 5 bitten in the default region, seeds 1-5, to day 730, responses off and on; the split countries
// again with {regions: false}) and gives the timing rows (the paired added delay within split countries, its slope on
// log10(area) and its median; pooled cross-country slopes as report rows), the holdout rows (days between a big
// country's first and last regional overrun) and two report rows (regions.world from the waves runs, regions.data,
// data plumbing). TIMING_TARGET (decision D1, SPEC Appendix A1) selects which timing pair carries the ≥ 15 target. The
// arrival-order instruments seed a split origin in the region holding the documented first-case unit (ORIGIN_UNITS,
// the pre-registered rule of SPEC §7.5), read from data/regions.json. On an engine without regions (v5) the paired,
// holdout, world and data rows print "n/a"; the pooled rows and waves.split use the countries the split rule names.
//
// HELD-OUT ROWS (SPEC §7.5). The SARS 2003 and mpox 2022 arrival-order rows (`heldout.*`) are reported, never
// targeted: they have no PASS or FAIL and are not in the pass count. They are not in the default metric list
// (METRICS); they run only with --heldout (added to whatever else runs), --only heldout, or --ladder, and only then are
// data/reference/sars-2003-first-onset.json and mpox-2022-first-cases.json opened (loadHeldOut). Tuning tools run
// under tools/heldout-guard.mjs, which makes those files unreadable. Every computation of a held-out score is logged
// in the reference files' `exposures`.
//
// `--ladder` prints the COVID, H1N1 and held-out rows on three stages (SPEC §7.5): the v5 baseline ("v5"), the
// current engine with {regions: false} ("regions off") and as it is, with the origin rule ("+ regions"). Stages "v5"
// and "regions off" must agree on every arrival row (identity); a difference is a bug. With --json it writes {stages,
// generatedAt, frozen}, where `frozen` holds the sha256 of the data files (dataHashes), of the ZDATA (zdataHash) and of
// src/sim.js.
//
// THE HELD-OUT INTERLOCK (package 11, R-H's second review; docs/package-11-plan.md H1, H2 and section 5.8). A command
// line that would compute held-out rows against the references, that is, any that reaches loadHeldOut (a metric list
// holding heldout or pathogenHeldout: --heldout, --only heldout, --only pathogenHeldout, --heldout --pathogen; and
// --ladder), is refused before anything is read, with exit code 2 and a message that names the interlock, unless both
// --heldout is given and the environment variable ZED_HELDOUT_AUTHORISED equals the literal "package-11-step-8"
// (HELD_OUT_AUTHORISATION, heldOutInterlock). The orchestrator sets it for one command only, package 11's single held-out
// measurement (plan section 5.8 step 2, launched by the measurement wrapper):
//   ZED_HELDOUT_AUTHORISED=package-11-step-8 node tools/realism.mjs --heldout --pathogen --seeds 40 --json tools/realism-v9.json
// No test, tool or agent sets it for this repository's references: test H-18 sets it only for a copy of this file in a
// stand-in tree, under tools/heldout-guard.mjs, where the references are stand-ins. So `--only heldout`,
// `--only pathogenHeldout` and `--ladder` need --heldout too. --help and --compare compute nothing and are not refused.
// The in-process API (runRealism, runLadder, loadHeldOut) is not interlocked: the test suite's held-out checks call it
// (the standing "Test suite (npm test)" exposure entry of SPEC §7.5), and a tuning tool that imports it runs under
// tools/heldout-guard.mjs. A later package that measures held-out rows again sets its own literal and records it.
//
// The harness is engine-agnostic: it uses only the public ZSim API (createWorld, createSim, seedOutbreak,
// step/runTo, events, flights, state, hist, explain(key).T, runHeadless, PRESETS, DEFAULT_PARAMS, PARAM_META, DEMO),
// so the same code measures the baselines and the current engine. Package-2 rows detect their engine feature
// (SPEC-HISTORY §10.12, H: runOn, state.R, world.landShareE, sim.landFlowE, the cordons lever, sim.behaviour) and package-3 rows
// theirs (SPEC §7.4: state.announceDay, world.seaFrom, world.point, the `denial` hook in DEFAULT_PARAMS) and package-4
// rows theirs (SPEC §7.4: regions world.nR > 0, the `regions` and `intl` hooks in DEFAULT_PARAMS); without a
// feature a row prints "n/a" and, where it has a target, its status is "n/a" (not counted as PASS or FAIL). Two
// package-3 rows read documented private arrays when present (SPEC-HISTORY §11.15): sim._annAt (denial.flag, the planned
// delays of denial.coverups) and sim._govDown (who left a collapsed state, sea.exodus). README.md ("Realism checks")
// documents every metric.
//
// PACKAGE 5 (SPEC §7.4). `tail.brazil` is re-based on seeds 1-72 (TAIL_SEEDS, never scaled by --seeds): the median
// of Brazil's humans left at day 730 in 1-5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10%, with the seeds' modes
// (survivorMode); each seed's tail run is computed once and cached per seed, so the 72 runs also serve the 6-seed tail
// rows and micro.fallen. Every row with a target declares its checks (quantity, quantity type, value, operator, bound);
// after the statuses are set, the near-limit pass (applyNear) writes `checks` and `near` and flags a PASS row within the
// margin of a bound ("WARN: near limit"). The flag is information only: it never changes a status or a count.
//
// Running past the outcome (SPEC §7.4). The tail, waves and behaviour metrics run to day 730 whatever happens at the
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
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const REF_DIR = resolve(ROOT, "data/reference");
export const METRICS = Object.freeze(["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf",
  "tail", "waves", "cordons", "behaviour", "denial", "sea", "islands", "micro", "observe", "regions", "official"]); // official: package 6, report only (section 20)
// Held-out metrics are never in the default list (SPEC §7.5).
export const HELD_OUT_METRICS = Object.freeze(["heldout", "pathogenHeldout"]); // pathogenHeldout: package 11 (section 22)
export const ALL_METRICS = Object.freeze([...METRICS, "pathogen", ...HELD_OUT_METRICS, "knowledge"]); // pathogen: package 11, --only or --pathogen (section 22); knowledge: package 9, report only, --only (section 21)
export const BASELINE = Object.freeze({ engine: "tools/baseline-v2/sim.js", zdata: "tools/baseline-v2/zdata.json" });
export const BASELINE_V3 = Object.freeze({ engine: "tools/baseline-v3/sim.js", zdata: "tools/baseline-v3/zdata.json" });
export const BASELINE_V4 = Object.freeze({ engine: "tools/baseline-v4/sim.js", zdata: "tools/baseline-v4/zdata.json" });
// The engine as published after package 3 (the "before" of the next package; SPEC-HISTORY §11.13).
export const BASELINE_V5 = Object.freeze({ engine: "tools/baseline-v5/sim.js", zdata: "tools/baseline-v5/zdata.json" });
// The engine as published after package 4 (SPEC-HISTORY §12.11 step 9, SPEC-HISTORY §12.16): the engine and ZDATA tools/realism-v6.json measured.
export const BASELINE_V6 = Object.freeze({ engine: "tools/baseline-v6/sim.js", zdata: "tools/baseline-v6/zdata.json" });
// The engine as published after package 5 (SPEC-HISTORY §13.6.2 step 4.4): the engine and ZDATA tools/realism-v7.json measured.
export const BASELINE_V7 = Object.freeze({ engine: "tools/baseline-v7/sim.js", zdata: "tools/baseline-v7/zdata.json" });
// The engine as published after package 9 (docs/package-9-plan.md §5.3 step 5, the freeze): the engine and ZDATA tools/realism-v8.json measures.
export const BASELINE_V8 = Object.freeze({ engine: "tools/baseline-v8/sim.js", zdata: "tools/baseline-v8/zdata.json" });
export const BTS_FILE = "bts-border-crossings.json";
export const HELD_OUT_FILES = Object.freeze({ sars: "sars-2003-first-onset.json", mpox: "mpox-2022-first-cases.json" });
// The files whose hashes the ladder freezes (SPEC §7.5): the data the new engine reads (data/regions.json from
// package 4 on), the four arrival references and, from package 11, data/pathogens.json (its freeze hashes it; plan §5.8).
export const DATA_FILES = Object.freeze(["data/countries.json", "data/airports.json", "data/borders.json", "data/climate.json",
  "data/sea.json", "data/countries-110m.json", "data/reference/covid-first-cases.json", "data/reference/h1n1-first-cases.json",
  `data/reference/${HELD_OUT_FILES.sars}`, `data/reference/${HELD_OUT_FILES.mpox}`, "data/regions.json", "data/pathogens.json"]);
export const REGIONS_FILE = "data/regions.json";
// The documented first-case unit of each in-sample and held-out reference whose origin is a split country (SPEC §7.5,
// pre-registered before any held-out measurement on the package-4 engine; never revisited). NE admin-1 `adm1_code`s.
export const ORIGIN_UNITS = Object.freeze({ covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180" });
// Decision D1 (SPEC Appendix A1): which pair of timing rows carries the "≥ 15" target. "slope" is the pre-registered
// definition (options b and c); "step" is option (a). Recorded by the user on 2026-10-09: option (a), "step". The slope
// rows (regions.timingOff/On) stay as report rows whose target column says that the pre-registered target failed (or was
// met) and by how much: they are never counted as PASS or FAIL.
export const TIMING_TARGET = "step";
// SPEC §2.2.6: a country is split when mapped, inhabited and (area ≥ 1M km² and pop ≥ 1M) or pop ≥ 80M. The harness uses
// the rule only on an engine without regions, to name the same 37 countries there (the engine splits what its data says).
export const SPLIT_RULE = Object.freeze({ areaKm2: 1e6, minPop: 1e6, pop: 8e7 });
const LONG_DAYS = 730; // the long night: tail, waves and behaviour runs go this far, past the outcome
const HELD_OUT_TARGET = "HELD-OUT (report only)";
// The re-based survivor check (SPEC §7.4): Sprinter from Brazil, seeds 1…TAIL_SEEDS, never scaled by --seeds.
export const TAIL_SEEDS = 72;
// Near-limit warnings (SPEC §7.4). A check's kind follows from its quantity type by this fixed mapping; the rows of
// NEAR_EXEMPT (fixed by data or exact invariants; a new entry needs a decision record) have kind "exempt" on every check.
export const NEAR_KIND = Object.freeze({ rho: "rho", count: "count", real: "continuous", ms: "perf" });
export const NEAR_THRESHOLD = Object.freeze({ rho: 0.03, count: 1, continuous: 0.10, perf: 0.15 });
export const NEAR_EXEMPT = Object.freeze(["climate.annualRUS", "climate.annualCAN", "borders.usLand", "denial.flag", "micro.rule",
  "regions.data"]);

// The validation configuration behind the analysts' reported scores (COVID 0.549-0.552, H1N1 0.657-0.664 on the
// baseline): a COVID-like custom strain, no government response, Lax travel policy, 20 people bitten in the origin,
// 450 days. Countries never reached count as day 451. The held-out outbreaks use it unchanged (SPEC §7.5).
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
// The sea-reach pairs of SPEC-HISTORY §11.4.5 (source -> island or coast reached), Revenant with flights off.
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
// 90% country bootstrap of Spearman's ρ (SPEC §7.4): B resamples of the n countries with replacement, drawn with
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
// Two-stage paired bootstrap of Δρ = ρ_after − ρ_before (SPEC §7.4, --compare). `before` and `after` are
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
// The in-sample references (COVID, H1N1, climate). The held-out files are not read here (SPEC §7.5): see loadHeldOut.
export function loadReferences(dir = REF_DIR) {
  const read = (f) => JSON.parse(readFileSync(resolve(dir, f), "utf8"));
  return { covid: read("covid-first-cases.json"), h1n1: read("h1n1-first-cases.json"), climate: read("climate-check.json") };
}
// The held-out references (SPEC §7.5). Called only when held-out rows are wanted (--heldout, --only heldout,
// --ladder and, package 11, --only pathogenHeldout and --heldout --pathogen): a default run never opens these files, and
// tools/heldout-guard.mjs makes them unreadable to tuning tools.
export function loadHeldOut(refDir = REF_DIR) {
  const read = (f) => JSON.parse(readFileSync(resolve(refDir, f), "utf8"));
  return { sars: read(HELD_OUT_FILES.sars), mpox: read(HELD_OUT_FILES.mpox) };
}

const sha256 = (data) => createHash("sha256").update(data).digest("hex");
// sha256 (hex) of the files the ladder freezes (DATA_FILES), keyed by path relative to the root; null for a missing file.
// The two held-out references are hashed without their `exposures` log (sha256 of JSON.stringify(rest, null, 1)):
// the log grows by design at every held-out measurement (SPEC-HISTORY §11.2.7), and only the reference data must stay frozen.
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
// zdataHash (SPEC §4.1): the sha256 (hex) of JSON.stringify of the ZDATA without `builtAt`. tools/zdata.mjs exports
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

// The US Bureau of Transportation Statistics border-crossing reference (SPEC-HISTORY §10.12, B → H), or null when the file is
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

// The harness context of a loaded engine (loadEngine): lookups, feature flags, the split countries, caches.
export function context(eng) {
  const { ZSim, world } = eng;
  const isoKey = new Map(world.countries.map((c) => [c.iso3, c.key]));
  const idxOfIso = (iso) => { const k = isoKey.get(iso); return k == null ? -1 : world.indexOf(k); };
  const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
  const isPoint = (i) => !!(world.point && world.point[i]);
  const ruleCount = typeof world.ruleCount === "number" ? world.ruleCount : world.inhabitedCount;
  return { ...eng, isoKey, idxOfIso, P, isPoint, ruleCount, features: features(ZSim, world), cache: new Map(), instrumentExtra: {},
    split: splitInfo(world), origins: new Map(), warnings: [] };
}
const cached = (ctx, key, f) => { if (!ctx.cache.has(key)) ctx.cache.set(key, f()); return ctx.cache.get(key); };

// Engine features, detected exactly as SPEC-HISTORY §10.12 (H, package 2) and §7.4 (package 3) list them; a probe sim answers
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
    // package 4 (SPEC §7.4): sub-national regions in this world, and the two hidden hooks
    regions: world.nR > 0 && !!world.rFirst && !!probe.rstate,
    regionsHook: "regions" in ZSim.DEFAULT_PARAMS,
    intl: "intl" in ZSim.DEFAULT_PARAMS,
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
// The instrument (SPEC §7.5, §7.4): EPI_STRAIN, responses off, Lax travel, 20 bitten in the origin, 450 days,
// seeds 1…N. Returns per-seed copies of state.firstDay (-1 = never reached), or null when the engine lacks the origin.
// A run stops once every inhabited country has been reached (every first day is then known), as before. With
// {observe: true} (the `observe` metric: responses on) it runs to day 450 or the outcome and also returns detectDay and
// announceDay (announceDay is null on an engine without announcements). ctx.instrumentExtra (the ladder's hooks) is
// merged into the parameters. `unit` (ORIGIN_UNITS) is the reference's documented first-case unit: with regions on, a
// split origin is seeded in the region holding it (originRegion, SPEC §7.5); without one, in region 0.
function instrument(ctx, { origin, month, seeds, responses = false, observe = false, unit = null }) {
  const { ZSim, world, isoKey } = ctx;
  const extra = ctx.instrumentExtra || {};
  const o = originRegion(ctx, origin, unit, { regions: extra.regions !== false });
  const key = `instr|${origin}|${month}|${seeds}|${responses}|${observe}|${o.r}|${JSON.stringify(extra)}`;
  return cached(ctx, key, () => {
    const pzKey = isoKey.get(origin), pz = pzKey == null ? -1 : world.indexOf(pzKey);
    if (pz < 0 || !world.inhabited[pz]) return null;
    const n = world.n;
    const params = { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses, travelPolicy: 0, startMonth: month, maxDays: EPI_DAYS, ...extra };
    const inhabitedCount = world.countries.filter((c, i) => world.inhabited[i]).length;
    const first = [], det = [], ann = [];
    for (let s = 1; s <= seeds; s++) {
      const sim = ZSim.createSim(world, params, s, { history: false });
      seedOrigin(sim, pzKey, EPI_SEED_COUNT, o);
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

// The instrument origins (SPEC §7.5). With regions on (world.nR > 0 and no {regions: false} in the run), a split origin
// is seeded in the region of data/regions.json whose `units` hold `unit`, found in the world through its id
// (world.rId) as the index within the country; without a unit (a reference that documents no sub-national place), in
// region 0. With regions off, on an engine without regions or in a one-pool country, the country is seeded as before.
// Returns {iso3, unit, region (index within the country), r (global region index; -1 = seed the country), name, status}
// and records it in ctx.origins (the JSON's `instrumentOrigins`). A unit that cannot be resolved falls back to region 0
// with a warning in ctx.warnings: on the package-4 engine and data that is a bug (R-2 puts each unit in one region).
function regionsFile(ctx) {
  if (ctx.regionsFile === undefined) {
    try { ctx.regionsFile = JSON.parse(readFileSync(resolve(ctx.root || ROOT, REGIONS_FILE), "utf8")); } catch { ctx.regionsFile = null; }
  }
  return ctx.regionsFile;
}
export function originRegion(ctx, origin, unit = null, { regions = true } = {}) {
  const { world } = ctx;
  const i = ctx.idxOfIso(origin);
  const out = { iso3: origin, unit: unit || null, region: 0, r: -1, name: null, status: "one pool" };
  const done = (o) => {
    const k = `${origin}|${o.unit}|${regions}`;
    if (!ctx.origins.has(k)) {
      ctx.origins.set(k, o);
      if (/^unresolved/.test(o.status)) ctx.warnings.push(`origin rule: ${origin} ${o.unit}: ${o.status}`);
    }
    return o;
  };
  if (i < 0) return done({ ...out, status: "not in the engine" });
  if (!(world.nR > 0) || !world.rFirst) return done({ ...out, status: "no regions" });
  const a = world.rFirst[i], b = world.rFirst[i + 1];
  if (b - a < 2) return done(out);
  if (regions === false) return done({ ...out, status: "regions off" });
  const nameOf = (r) => (world.rName ? String(world.rName[r]) : `region ${r - a}`);
  const zero = { ...out, region: 0, r: a, name: nameOf(a) };
  if (!unit) return done({ ...zero, status: "region 0 (no documented unit)" });
  const data = regionsFile(ctx);
  const rows = data && Array.isArray(data.regions)
    ? data.regions.filter((x) => x && x.iso3 === origin && Array.isArray(x.units) && x.units.includes(unit)) : [];
  if (rows.length !== 1) return done({ ...zero, status: `unresolved: ${unit} is in ${rows.length} regions of ${REGIONS_FILE}; region 0` });
  let r = -1;
  if (world.rId) for (let q = a; q < b; q++) if (String(world.rId[q]) === String(rows[0].id)) { r = q; break; }
  if (r < 0) return done({ ...zero, status: `unresolved: region ${rows[0].id} is not a region of ${origin} in this world; region 0` });
  return done({ ...out, region: r - a, r, name: nameOf(r), status: `the region holding ${unit}` });
}
// Seeds an instrument run: {region} only for a split origin with regions on (o.r ≥ 0), else exactly as before.
function seedOrigin(sim, key, count, o) {
  if (o && o.r >= 0) sim.seedOutbreak(key, count, { region: o.region });
  else sim.seedOutbreak(key, count);
}

// The scored countries of an arrival-order row, without simulating anything (SPEC §7.4).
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

// Scores instrument runs (per-seed day arrays, -1 = never) on an arrival set (SPEC §7.4): ρ between the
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
function arrivalOrder(ctx, ref, { origin, month, seeds, unit = null }) {
  const { world, isPoint } = ctx;
  const runs = instrument(ctx, { origin, month, seeds, unit });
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

// Held-out rows (SPEC §7.5): SARS 2003 and mpox 2022, each on the map and full sets, plus a sensitivity variant
// (SARS seeded in Hong Kong, February 2003, full set without CHN and HKG; mpox seeded in Nigeria, March 2022, full set).
// Origins under the pre-registered rule of SPEC §7.5: SARS in the region holding Guangdong (ORIGIN_UNITS.sars), the
// Hong Kong and United Kingdom origins one pool, the Nigeria variant in region 0 (no documented place).
function heldoutRows(ctx, held, seeds) {
  const one = (ref, vid, set) => {
    const v = vid ? ref.variants.find((x) => x.id === vid) : null;
    const r = v ? { ...ref, origin: v.origin, t0: v.t0 } : ref;
    const unit = !v && ref === held.sars ? ORIGIN_UNITS.sars : null;
    const runs = instrument(ctx, { origin: r.origin, month: v ? v.month : ref.month, seeds, unit });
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
// US land arrivals, Mexico against Canada (package 2, SPEC-HISTORY §10.7 items 3-4).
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
      // fellN and containedN: the counts behind the shares (the near-limit rule judges a share band over N runs as a
      // count, SPEC §7.4)
      runs: rs.length, fellN: fell.length, containedN: cont.length, fell: rnd(fell.length / rs.length), contained: rnd(cont.length / rs.length),
      survived: rnd(rs.filter((r) => r.outcome === "survived").length / rs.length),
      fellDay: fell.length ? median(fell.map((r) => r.endDay)) : null,
      // "reached" counts mapped countries (SPEC §2.10: countriesReachedRule; countriesReached on older engines)
      reached: median(rs.map((r) => (typeof r.countriesReachedRule === "number" ? r.countriesReachedRule : r.countriesReached))),
      reachedAll: median(rs.map((r) => r.countriesReached)),
      humansLeft: rnd(median(rs.map((r) => r.humansLeftFrac))),
      hlNonContained: nc.length ? rnd(median(nc.map((r) => r.humansLeftFrac))) : null,
    };
  }
  return out;
}

// ------------------------------------------------------------------ 8. demo
// The first frame's "countries reached" counts mapped countries (SPEC §2.10; every country on v4); continents
// (world.region, the UN regions) and detections count every country. Fallen by day 120 is given as all · mapped (the
// target, ≥ 6, applies to all).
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
// Per strain: ms for createSim, seeding and 730 steps with full history from Brazil, median of `reps`. Package 4 adds the
// Odds panel's futures (SPEC §7.4, §7.7): from Brazil, one thread, runHeadless with seeds 1…K, K = 10 on an engine
// with regions and 20 without (as the page runs them); per strain the total ms after one warm-up run (seed 999), and
// the slowest strain's total. A quick run (`futures` < K) measures that many and scales the total to K (an estimate).
function perf(ctx, reps, futuresN = null) {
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
  const K = world.nR > 0 ? 10 : 20, k = Math.max(1, Math.min(K, futuresN == null ? K : futuresN(K)));
  const fut = { futures: K, measured: k, patientZero: "BRA", presets: {} };
  for (const id of ZSim.PRESET_ORDER) {
    ZSim.runHeadless(world, P(id), 999, "076"); // warm-up
    const t0 = performance.now();
    for (let s = 1; s <= k; s++) ZSim.runHeadless(world, P(id), s, "076");
    const ms = performance.now() - t0;
    fut.presets[id] = { ms: rnd(ms * K / k, 0), measuredMs: rnd(ms, 0) };
  }
  const slow = ZSim.PRESET_ORDER.reduce((a, b) => (fut.presets[b].ms > fut.presets[a].ms ? b : a));
  fut.slowest = slow; fut.ms = fut.presets[slow].ms;
  out.futures = fut;
  return out;
}

// ------------------------------------------------------------------ 10. survivor tail (long night; SPEC-HISTORY §10.7 item 1)
// Sprinter from Brazil, 5 bitten, seeds 1…N, run to day 730 past the outcome, history off. Read at day 730; a
// country's humans are S+E1+E2+R (R = 0 on an engine without hiders). The targets are Sprinter's. The same runs for
// Revenant (report only, `tail.rev*`) show the limit of the tail: its zombies rot slowly (half-life 365 days), so the
// horde in a fallen country stays large and keeps finding the hideouts; the bigFallen share is also read at the
// outcome day (as played), when most of its fallen countries have only just fallen.
// Package 5 (SPEC §7.4): each seed's run is computed once and cached per seed (tailRun), so the 72 runs of
// `tail.brazil` (survivor) also serve the 6-seed rows (tailRuns) and micro.fallen. A run also records Brazil's
// collapseDay and fallDay at day 730, which set its mode (survivorMode).
function tailRun(ctx, preset, s) {
  return cached(ctx, `tailRun|${preset}|${s}`, () => tailRunNow(ctx, preset, s));
}
function tailRuns(ctx, preset, seeds) {
  return cached(ctx, `tail|${preset}|${seeds}`, () => {
    const runs = [];
    for (let s = 1; s <= seeds; s++) runs.push(tailRun(ctx, preset, s));
    return tailSummary(ctx, preset, runs);
  });
}
function tailRunNow(ctx, preset, s) {
  const { world, P, idxOfIso, isPoint, features: f } = ctx;
  const n = world.n, bra = idxOfIso("BRA"), W0 = world.W0;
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
  return { seed: s, day: sim.day, outcome: ended ? ended.type : null, E, brazil: hum(bra) / world.pop0[bra],
    world: H / W0, bigFallen: big.share, bigFallenN: big.n, bigFallenAtOutcome: atOutcome ? atOutcome.share : NaN,
    peakHidden, hiddenEnd: R ? Rt / W0 : NaN, fallenN, fallenRule, fallenPoint,
    brazilCollapseDay: st.collapseDay ? st.collapseDay[bra] : null, brazilFallDay: st.fallDay ? st.fallDay[bra] : null };
}
function tailSummary(ctx, preset, runs) {
  const { features: f } = ctx;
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
// The survivor check re-based on 72 seeds (SPEC §7.4, amendment U1). Per seed, x = Brazil's humans left (hiders
// included) / pop0 at day 730, and x = 1 (100%) when Brazil never fell (fallDay −1). The mode, by a fixed rule from
// Brazil's collapseDay and fallDay at day 730: never fell; high (fell, the government never collapsed); low (collapse
// on day ≤ 100); middle (collapse after day 100). Reported, never targeted.
export function survivorMode(fallDay, collapseDay) {
  if (!(fallDay >= 0)) return "never";
  if (!(collapseDay >= 0)) return "high";
  return collapseDay <= 100 ? "low" : "middle";
}
export const SURVIVOR_MODES = Object.freeze(["low", "middle", "high", "never"]);
// The statistic over per-seed values `x` and modes: the median (for an even count, the mean of the two middle values),
// the minimum over all seeds, the range over the seeds in which Brazil fell (null when none fell), the count above 5%
// and the mode counts. PASS when (1) the median is in [1%, 5%], (2) every seed is ≥ 1% and (3) every seed in which
// Brazil fell is ≤ 10%.
export function survivorStats(x, modes) {
  const n = x.length, v = [...x].sort((a, b) => a - b);
  const med = n ? (n % 2 ? v[(n - 1) / 2] : (v[n / 2 - 1] + v[n / 2]) / 2) : NaN;
  const fallen = x.filter((_, k) => modes[k] !== "never");
  const minFallen = fallen.length ? Math.min(...fallen) : null, maxFallen = fallen.length ? Math.max(...fallen) : null;
  const min = n ? v[0] : NaN;
  const count = Object.fromEntries(SURVIVOR_MODES.map((m) => [m, modes.filter((y) => y === m).length]));
  const parts = { median: med >= 0.01 && med <= 0.05, min: min >= 0.01, maxFallen: maxFallen == null || maxFallen <= 0.10 };
  return { n, median: med, min, minFallen, maxFallen, above5: x.filter((y) => y > 0.05).length, modes: count, parts,
    pass: n > 0 && parts.median && parts.min && parts.maxFallen };
}
// The tail runs of `seeds` not yet cached, shared between this thread and `workers` worker threads (SPEC §7.4: still
// one run per seed, cached per seed). Each worker loads the same engine file, builds its own world from the same ZDATA
// and runs its share of the seeds; a run depends only on its seed, so the records are those this thread would compute.
// This thread runs its own share meanwhile (its engine code is already warm; a fresh worker pays the JIT warm-up, so
// a few workers save the most CPU). Workers inherit the held-out guard (--import) when the process runs under it. On
// any worker failure the missing runs fall back to this thread, with a warning. runRealism awaits this just before the
// tail metric, so no worker runs beside the perf rows.
const TAIL_WORKER = "zed-atlas-realism-tail";
export const tailThreads = () => Math.max(0, Math.min(2, availableParallelism() - 2));
async function prefetchTail(ctx, preset, seeds, workers = tailThreads()) {
  const todo = seeds.filter((s) => !ctx.cache.has(`tailRun|${preset}|${s}`));
  const k = Math.min(workers, Math.floor(todo.length / 8) - 1); // at least 8 runs per thread
  if (k < 1 || !ctx.enginePath || !ctx.zdata) return; // the tail metric runs them in this thread
  const parts = Array.from({ length: k + 1 }, (_, w) => todo.filter((_, i) => i % (k + 1) === w));
  const execArgv = [];
  for (let i = 0; i < process.execArgv.length; i++) {
    const a = process.execArgv[i];
    if ((a === "--import" || a === "--require") && i + 1 < process.execArgv.length) execArgv.push(a, process.execArgv[++i]);
    else if (a.startsWith("--import=") || a.startsWith("--require=")) execArgv.push(a);
  }
  const got = new Map(), threads = [];
  const done = Promise.all(parts.slice(1).map((part) => new Promise((ok, fail) => {
    const wk = new Worker(new URL(import.meta.url), { execArgv,
      workerData: { kind: TAIL_WORKER, enginePath: ctx.enginePath, zdata: ctx.zdata, root: ctx.root, preset, seeds: part } });
    threads.push(wk);
    wk.on("message", (m) => got.set(m.s, m.rec));
    wk.on("error", fail);
    wk.on("exit", (code) => (code === 0 && part.every((s) => got.has(s)) ? ok() : fail(new Error(`a tail worker exited with code ${code}`))));
  })));
  done.catch(() => {}); // handled below, after this thread's share
  for (const s of parts[0]) tailRun(ctx, preset, s);
  try {
    await done;
  } catch (err) {
    for (const wk of threads) wk.terminate();
    ctx.warnings.push(`tail runs: a worker thread failed (${err && err.message}); the missing runs ran in the main thread`);
  }
  for (const s of todo) if (!ctx.cache.has(`tailRun|${preset}|${s}`) && got.has(s)) ctx.cache.set(`tailRun|${preset}|${s}`, got.get(s));
}
function survivor(ctx) {
  const runs = [];
  for (let s = 1; s <= TAIL_SEEDS; s++) runs.push(tailRun(ctx, "sprinter", s));
  const modes = runs.map((r) => survivorMode(r.brazilFallDay, r.brazilCollapseDay));
  const x = runs.map((r, k) => (modes[k] === "never" ? 1 : r.brazil));
  // per-seed values rounded to 7 decimals (the row's JSON); the statistic is computed on the exact values
  const perSeed = x.map((y) => rnd(y, 7));
  const st = survivorStats(x, modes);
  return { seeds: TAIL_SEEDS, preset: "sprinter", patientZero: "BRA", days: LONG_DAYS, ...st,
    min: rnd(st.min, 7), minFallen: st.minFallen == null ? null : rnd(st.minFallen, 7), maxFallen: st.maxFallen == null ? null : rnd(st.maxFallen, 7),
    perSeed, perSeedMode: modes, collapseDay: runs.map((r) => r.brazilCollapseDay), fallDay: runs.map((r) => r.brazilFallDay) };
}
function tail(ctx, seeds) {
  const { ZSim, world, features: f } = ctx;
  const sv = survivor(ctx);
  const sp = tailRuns(ctx, "sprinter", seeds), rev = tailRuns(ctx, "revenant", seeds);
  const { preset, ...rest } = sp;
  return {
    // `brazil` and `brazilRange` here are the 6-seed summary (seeds 1…seeds); the `tail.brazil` row reads `survivor`
    seeds, preset, patientZero: "BRA", days: LONG_DAYS, hiders: f.hiders, runOn: f.runOn, ...rest,
    survivor: sv,
    // the world-falls count over the rule set (the mapped countries; every inhabited country before package 3)
    worldFellCount: Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * ctx.ruleCount),
    revenant: rev,
  };
}

// ------------------------------------------------------------------ 11. waves and epidemic widths (SPEC-HISTORY §10.7 item 2)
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
function longRuns(ctx, seedsPer, { waves: doWaves = true, regions: doRegions = false } = {}) {
  const { ZSim, world, features: f } = ctx;
  const n = world.n, z = new Float64Array(LONG_DAYS + 1), split = ctx.split.split;
  // regions.world (SPEC §7.4): the split countries of 2M km² or more, on an engine with regions
  const big = [];
  if (doRegions && f.regions) for (let i = 0; i < n; i++) if (engineSplit(ctx, i) && +world.countries[i].areaKm2 >= 2e6) big.push(i);
  const view0 = () => ({ epidemics: 0, waves: 0, countries: new Map(), widths: [], split: { epidemics: 0, waves: 0 }, onePool: { epidemics: 0, waves: 0 } });
  const presets = {};
  for (const id of ZSim.PRESET_ORDER) {
    const acc = { runs: 0, endDays: [], played: view0(), night: view0(), learn: [], peakF: [],
      world: big.length ? { played: holdAcc(), night: holdAcc() } : null };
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
      const { sim, E } = runLong(ctx, ctx.P(id), s, pz, { history: doWaves || big.length > 0, onDay, onEnd });
      acc.runs++; acc.endDays.push(E);
      if (f.behaviour) { acc.learn.push(learnE); acc.peakF.push(peakF); }
      if (acc.world && sim.hist && sim.hist.rO) worldHoldout(ctx, sim, E, big, acc.world);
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
          const g = split[i] ? a.split : a.onePool;
          g.epidemics++;
          if (w.wave) { a.waves++; g.waves++; a.countries.set(iso, (a.countries.get(iso) || 0) + 1); }
        }
      }
    }
    presets[id] = acc;
  }
  return presets;
}
function wavesOf(runs, seedsPer, splitBy = "rule") {
  const view = (a) => ({ epidemics: a.epidemics, waves: a.waves, share: a.epidemics ? a.waves / a.epidemics : NaN,
    countries: [...a.countries.entries()].sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)).map((x) => x[0]),
    width: median(a.widths), split: { ...a.split }, onePool: { ...a.onePool } });
  const out = { seedsPer, patientZeros: PZ5, presets: {} };
  let ep = 0, wv = 0;
  const sp = { epidemics: 0, waves: 0 }, op = { epidemics: 0, waves: 0 };
  for (const [id, a] of Object.entries(runs)) {
    out.presets[id] = { runs: a.runs, outcomeDay: median(a.endDays), played: view(a.played), night: view(a.night) };
    ep += a.played.epidemics; wv += a.played.waves;
    sp.epidemics += a.played.split.epidemics; sp.waves += a.played.split.waves;
    op.epidemics += a.played.onePool.epidemics; op.waves += a.played.onePool.waves;
  }
  out.pooled = { epidemics: ep, waves: wv, share: ep ? wv / ep : NaN };
  // SPEC §7.4 waves.split: as played, all strains, split countries against one-pool countries (on an engine without
  // regions, the countries the split rule names)
  out.split = { by: splitBy, split: { ...sp, share: sp.epidemics ? sp.waves / sp.epidemics : NaN },
    onePool: { ...op, share: op.epidemics ? op.waves / op.epidemics : NaN } };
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

// ------------------------------------------------------------------ 12. cordons (SPEC-HISTORY §10.7 item 5)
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
//  - the DENYING invariant (SPEC §2.6.2): flags & FLAG.DENYING set ⇔ status DETECTED, announceDay < 0, sim._annAt ≥ 0;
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

// ------------------------------------------------------------------ 14. announcements and cover-ups (SPEC §2.6.2, §7.4)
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

// ------------------------------------------------------------------ 15. sea routes (SPEC §2.2.4, §7.4)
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

// ------------------------------------------------------------------ 17. small countries (SPEC §2.2.5, §7.4)
function micro(ctx, covidRef, seeds, tailSeeds) {
  const { ZSim, world, features: f } = ctx;
  const nPoint = f.point ? world.point.reduce((t, x) => t + x, 0) : 0;
  const rule = f.point ? { ruleCount: world.ruleCount,
    fallsAt: Math.ceil(((ZSim.CONSTANTS && ZSim.CONSTANTS.WORLD_FELL_COUNTRIES) || 0.5) * world.ruleCount),
    inhabitedCount: world.inhabitedCount, points: nPoint } : null;
  let ranks = null;
  if (f.point) {
    const runs = instrument(ctx, { origin: "CHN", month: 12, seeds, unit: ORIGIN_UNITS.covid });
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

// ------------------------------------------------------------------ 18. observation (SPEC Appendix B, §7.4)
// The COVID and H1N1 instrument with responses on (Lax), map set: ρ of each country's first arrival, detection and
// announcement (detectDay where there is no announceDay), never = day 451.
function observe(ctx, refs, seeds) {
  const out = { seeds, available: ctx.features.announce };
  for (const [name, ref, origin, month] of [["covid", refs.covid, "CHN", 12], ["h1n1", refs.h1n1, "MEX", 4]]) {
    const r = instrument(ctx, { origin, month, seeds, responses: true, observe: true, unit: ORIGIN_UNITS[name] });
    const annRuns = r.ann.map((a, k) => (a ? a.map((d, i) => (d >= 0 ? d : r.det[k][i])) : r.det[k]));
    const one = (runs) => scoreArrival(ctx, runs, ref, { set: "map", ci: false });
    const A = one(r.first), D = one(r.det), N = one(annRuns);
    out[name] = { n: A.n, arrival: rnd(A.rho), detection: rnd(D.rho), announcement: rnd(N.rho) };
  }
  return out;
}

// ------------------------------------------------------------------ 19. regions (package 4, SPEC §7.4)
const ISO_DAYS = 730, ISO_CENS = ISO_DAYS + 1, ISO_SEEDS = 5;
const TIMING_MIN = 15, HOLDOUT_MIN = 120;
const DETAIL_ISO = ["CHN", "IND", "USA", "RUS", "BRA", "NLD"]; // regions.timingDetail's countries (SPEC §7.4)
const overrunShare = (ZSim) => (ZSim.CONSTANTS && Number.isFinite(ZSim.CONSTANTS.REG_OVERRUN) ? ZSim.CONSTANTS.REG_OVERRUN : 0.5);
// Is country i split into regions in this world (two or more)? Engines without regions: never.
const engineSplit = (ctx, i) => !!(ctx.world.nR > 0 && ctx.world.rFirst && ctx.world.rFirst[i + 1] - ctx.world.rFirst[i] >= 2);

// The split countries: the engine's (two or more regions) when the world has regions, else the countries the split rule
// of SPEC §2.2.6 names (mapped, inhabited, area ≥ 1M km² and pop ≥ 1M, or pop ≥ 80M: 37 on the v5 data), so the
// pooled rows and waves.split measure the same countries on v5. {split: Uint8Array(n), by: "engine" | "rule", count}.
export function splitInfo(world) {
  const n = world.n, split = new Uint8Array(n), engine = world.nR > 0 && !!world.rFirst;
  for (let i = 0; i < n; i++) {
    if (engine) { if (world.rFirst[i + 1] - world.rFirst[i] >= 2) split[i] = 1; continue; }
    if (!world.inhabited[i] || (world.point && world.point[i])) continue;
    const a = +world.countries[i].areaKm2 || 0, p = world.pop0[i];
    if ((a >= SPLIT_RULE.areaKm2 && p >= SPLIT_RULE.minPop) || p >= SPLIT_RULE.pop) split[i] = 1;
  }
  return { split, by: engine ? "engine" : "rule", count: split.reduce((t, x) => t + x, 0) };
}

// The isolated instrument (SPEC §7.4): every mapped (not point), inhabited country with pop0 ≥ 1e6, alone.
function isoCountries(ctx) {
  const { world, isPoint } = ctx, out = [];
  for (let i = 0; i < world.n; i++) if (world.inhabited[i] && !isPoint(i) && world.pop0[i] >= 1e6) out.push(i);
  return out;
}
// One country's runs: Sprinter preset values, startMonth 3, runOn, maxDays 730, international movement off ({intl:
// false}, or {travel: false} on an engine without the hook, the same thing on a one-pool engine), responses off or on,
// no history, 5 bitten in the country's default region (seedOutbreak(key, 5) without a region: since the package-4 fix of
// item 3 the region holding its busiest airport, before it region 0; SPEC §7.4), seeds 1…S. Each run steps until day
// 730, or until its national half-loss day and every region's overrun day are known (nothing later changes them).
// Half-loss: the first day with S+E1+E2+R < 0.5·pop0 (national; R = 0 without hiders), 731 if none. Overrun of region r
// (split countries, regions on): the first day with S_r+E1_r+E2_r < REG_OVERRUN·pop0_r, -1 if none.
function isoCountry(ctx, i, { responses, seeds, regions }) {
  return cached(ctx, `iso1|${i}|${responses}|${seeds}|${regions}`, () => {
    const { ZSim, world, features: f } = ctx;
    const c = world.countries[i], p0 = world.pop0[i];
    const reg = regions !== false && f.regions && engineSplit(ctx, i);
    const a = reg ? world.rFirst[i] : 0, m = reg ? world.rFirst[i + 1] - a : 0;
    const thr = overrunShare(ZSim), rPop0 = world.rPop0;
    const params = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.sprinter.params, startMonth: 3, maxDays: ISO_DAYS, responses,
      ...(f.runOn ? { runOn: true } : {}), ...(f.intl ? { intl: false } : { travel: false }), ...(regions === false ? { regions: false } : {}) };
    const half = [], over = reg ? [] : null;
    for (let s = 1; s <= seeds; s++) {
      const sim = ZSim.createSim(world, params, s, { history: false });
      sim.seedOutbreak(c.key, 5);
      if (!f.runOn) sim._finish = () => {}; // older engines: the test-only shim (file header) keeps the run going
      const st = sim.state, R = st.R, rs = reg ? sim.rstate : null;
      const ov = reg ? new Array(m).fill(-1) : null;
      let hd = ISO_CENS, left = m;
      while (sim.day < ISO_DAYS) {
        if (!sim.step()) break;
        if (hd === ISO_CENS && st.S[i] + st.E1[i] + st.E2[i] + (R ? R[i] : 0) < 0.5 * p0) hd = sim.day;
        if (left) {
          for (let k = 0; k < m; k++) {
            if (ov[k] >= 0) continue;
            const r = a + k;
            if (rs.S[r] + rs.E1[r] + rs.E2[r] < thr * rPop0[r]) { ov[k] = sim.day; left--; }
          }
        }
        if (hd !== ISO_CENS && left === 0) break;
      }
      half.push(hd);
      if (reg) over.push(ov);
    }
    return { key: c.key, iso3: c.iso3, area: +c.areaKm2, pop: p0, split: !!ctx.split.split[i], half, over,
      regPop: reg ? Array.from(rPop0.subarray(a, a + m)) : null };
  });
}
// SPEC-HISTORY §12.15: [{key, iso3, area, pop, split, half: [S], over: [[overrun day per region, -1 none] per seed] | null,
// regPop: [people per region] | null}] in the world's country order. With {regions: false} (the paired runs): null on
// an engine without the `regions` hook; a one-pool country reuses its regions-on runs (identical by P4-0).
export function isolatedRuns(ctx, { responses = false, seeds = ISO_SEEDS, regions = true } = {}) {
  if (regions === false && !ctx.features.regionsHook) return null;
  return isoCountries(ctx).map((i) => isoCountry(ctx, i, { responses, seeds,
    regions: regions === false && !engineSplit(ctx, i) ? true : regions }));
}

// A country's value: the median of its runs' half-loss days (the 3rd smallest of 5; the lower middle for an even count).
export const countryValue = (half) => { const v = [...half].sort((a, b) => a - b); return v[(v.length - 1) >> 1]; };
// Theil–Sen: the median of the pairwise slopes over the pairs with distinct x (an even count takes the mean of the two
// middle values). pts: [[x, y]]. NaN with no such pair.
export function theilSen(pts) {
  const s = [];
  for (let a = 0; a < pts.length; a++) for (let b = a + 1; b < pts.length; b++) {
    if (pts[b][0] !== pts[a][0]) s.push((pts[b][1] - pts[a][1]) / (pts[b][0] - pts[a][0]));
  }
  return s.length ? median(s) : NaN;
}
// Ordinary least squares slope of y on x. NaN with fewer than 2 points or no spread in x.
export function olsSlope(pts) {
  const n = pts.length;
  if (n < 2) return NaN;
  let mx = 0, my = 0;
  for (const [x, y] of pts) { mx += x; my += y; }
  mx /= n; my /= n;
  let sxy = 0, sxx = 0;
  for (const [x, y] of pts) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; }
  return sxx > 0 ? sxy / sxx : NaN;
}
// OLS of y on x and a 0/1 indicator s: y = a + slope·x + step·s. pts: [[x, y, s]]. NaNs when the design is singular
// (s constant, or too few points).
export function olsSplit(pts) {
  const n = pts.length;
  if (n < 3) return { slope: NaN, step: NaN };
  let mx = 0, my = 0, ms = 0;
  for (const [x, y, s] of pts) { mx += x; my += y; ms += s; }
  mx /= n; my /= n; ms /= n;
  let sxx = 0, sss = 0, sxs = 0, sxy = 0, ssy = 0;
  for (const [x, y, s] of pts) {
    const dx = x - mx, dy = y - my, ds = s - ms;
    sxx += dx * dx; sss += ds * ds; sxs += dx * ds; sxy += dx * dy; ssy += ds * dy;
  }
  const det = sxx * sss - sxs * sxs;
  if (!(Math.abs(det) > 1e-12 * Math.max(1, sxx * sss))) return { slope: NaN, step: NaN };
  return { slope: (sxy * sss - ssy * sxs) / det, step: (ssy * sxx - sxy * sxs) / det };
}
// 90% interval of a statistic over country resamples (SPEC §7.4): B resamples of the items with replacement, drawn
// with mulberry32(seed) (index = floor(u·n)), the statistic recomputed on each (non-finite results dropped), and the
// 5th and 95th percentiles (R type 7).
export function bootstrapStat(items, stat, { B = 1000, seed = 1 } = {}) {
  const n = items.length, rng = mulberry32(seed), out = [];
  if (!n) return [NaN, NaN];
  const sample = new Array(n);
  for (let b = 0; b < B; b++) {
    for (let k = 0; k < n; k++) sample[k] = items[Math.floor(rng() * n)];
    const v = stat(sample);
    if (Number.isFinite(v)) out.push(v);
  }
  return [quantile(out, 0.05), quantile(out, 0.95)];
}

// The timing statistics (SPEC §7.4) of one response set. `runs`: isolatedRuns with regions on; `pairedRuns`: the
// same with {regions: false} (null on an engine without the hook). A country's value v is countryValue(half); it is
// censored when v = 731.
//  paired (split countries with a paired run): Δ = v(regions on) − v(regions: false), defined when both are uncensored;
//    theilSen of Δ on log10(area) [ci90], n, censored (iso3 of the split countries censored in either), step (median Δ)
//    [stepCi90], ge15 (countries with Δ ≥ 15), theilSenBig (countries of 1M km² or more), and the points;
//  pooled (every country, a cross-country association, not growth with area): OLS of v on log10(area) over the
//    uncensored [olsCi90]; theilSen; split: OLS with a split indicator {slope, step}; theilSen731 (censored at 731);
//    without80M (without the split countries under 1M km², split by the 80M rule): {ols, theilSen}; regionsFalse: the
//    OLS with the split countries' paired values (null without paired runs).
export function timingStats(runs, pairedRuns = null, { B = 1000, seed = 1 } = {}) {
  const x = (r) => Math.log10(r.area);
  const P = pairedRuns ? new Map(pairedRuns.map((r) => [r.key, r])) : null;
  const pts = [], censored = [], censoredOn = [], censoredOff = [];
  let splitN = 0;
  for (const r of runs) {
    if (!r.split || !P || !P.has(r.key)) continue;
    splitN++;
    const on = countryValue(r.half), off = countryValue(P.get(r.key).half);
    if (on > ISO_DAYS) censoredOn.push(r.iso3);
    if (off > ISO_DAYS) censoredOff.push(r.iso3);
    if (on <= ISO_DAYS && off <= ISO_DAYS) pts.push({ iso3: r.iso3, area: r.area, x: x(r), on, off, delta: on - off });
    else censored.push(r.iso3);
  }
  const ts = (s) => theilSen(s.map((p) => [p.x, p.delta])), med = (s) => median(s.map((p) => p.delta));
  const big = pts.filter((p) => p.area >= 1e6);
  const paired = {
    available: splitN > 0, theilSen: ts(pts), ci90: bootstrapStat(pts, ts, { B, seed }), n: pts.length, censored,
    step: med(pts), stepCi90: bootstrapStat(pts, med, { B, seed }), ge15: pts.filter((p) => p.delta >= TIMING_MIN).length,
    theilSenBig: ts(big), nBig: big.length, splitCountries: splitN, censoredOn, censoredOff, points: pts,
  };
  const all = runs.map((r) => ({ iso3: r.iso3, area: r.area, x: x(r), v: countryValue(r.half), s: r.split ? 1 : 0 }));
  const unc = all.filter((p) => p.v <= ISO_DAYS);
  const ols = (s) => olsSlope(s.map((p) => [p.x, p.v]));
  const tsv = (s) => theilSen(s.map((p) => [p.x, p.v]));
  const w8 = unc.filter((p) => !(p.s && p.area < 1e6));
  let regionsFalse = null;
  if (P) {
    const alt = runs.map((r) => ({ x: x(r), v: r.split && P.has(r.key) ? countryValue(P.get(r.key).half) : countryValue(r.half) }))
      .filter((p) => p.v <= ISO_DAYS);
    regionsFalse = { ols: ols(alt), n: alt.length };
  }
  const pooled = {
    n: unc.length, countries: all.length, ols: ols(unc), olsCi90: bootstrapStat(unc, ols, { B, seed }), theilSen: tsv(unc),
    split: olsSplit(unc.map((p) => [p.x, p.v, p.s])), theilSen731: tsv(all.map((p) => ({ ...p, v: Math.min(ISO_CENS, p.v) }))),
    without80M: { ols: ols(w8), theilSen: tsv(w8), n: w8.length, excluded: all.filter((p) => p.s && p.area < 1e6).map((p) => p.iso3) },
    regionsFalse, censored: all.filter((p) => p.v > ISO_DAYS).map((p) => p.iso3),
    censoredSplit: all.filter((p) => p.s && p.v > ISO_DAYS).map((p) => p.iso3),
  };
  return { paired, pooled };
}

// One holdout measurement (SPEC §7.4) of one run of a split country, over days 0…T: over (overrun day per region, -1
// none; a day after T counts as none), regPop (people per region), pop (the country's people), half (its half-loss day,
// 731 none). Runs with no overrun region by T: {skip: "noOverrun"}; with one but no national half-loss by T (with
// needHalf): {skip: "censored"}. Otherwise F1 = the first overrun day of any region; Last = the latest overrun day among
// the regions of ≥ minRegionPop people, T for one never overrun; H = Last − F1; standing = the share of the country's
// people in regions not overrun at F1 + 120 (overrun after that day, or never); never = true when some region of
// ≥ minRegionPop people is never overrun by T, so that Last is the day-T sentinel rather than an overrun day.
export function holdoutOne(over, regPop, pop, half, { T = ISO_DAYS, minRegionPop = 1e5, needHalf = true } = {}) {
  const day = (d) => (d >= 0 && d <= T ? d : -1);
  let F1 = Infinity;
  for (const d0 of over) { const d = day(d0); if (d >= 0 && d < F1) F1 = d; }
  if (F1 === Infinity) return { skip: "noOverrun" };
  if (needHalf && !(half >= 0 && half <= T)) return { skip: "censored" };
  let last = -Infinity, standing = 0, never = false;
  for (let k = 0; k < over.length; k++) {
    const d = day(over[k]);
    if (regPop[k] >= minRegionPop) { last = Math.max(last, d < 0 ? T : d); if (d < 0) never = true; }
    if (d < 0 || d > F1 + 120) standing += regPop[k];
  }
  if (last === -Infinity) return { skip: "noRegion" };
  return { H: last - F1, F1, last, standing: standing / pop, never };
}
// Holdout accumulators: per measurement {H, standing, never} or a skip, tallied over runs and by country. Hall holds
// the H of the runs in which every region of ≥ minRegionPop people is overrun (no day-T sentinel).
const holdAcc = () => ({ H: [], Hall: [], stand: [], never: 0, censored: 0, noOverrun: 0, noRegion: 0, by: {}, standBy: {},
  neverBy: {}, censoredBy: {}, noOverrunBy: {} });
function holdAdd(acc, iso, o) {
  if (o.skip) {
    acc[o.skip] = (acc[o.skip] || 0) + 1;
    if (o.skip === "censored") acc.censoredBy[iso] = (acc.censoredBy[iso] || 0) + 1;
    if (o.skip === "noOverrun") acc.noOverrunBy[iso] = (acc.noOverrunBy[iso] || 0) + 1;
    return;
  }
  acc.H.push(o.H); acc.stand.push(o.standing);
  (acc.by[iso] ||= []).push(o.H); (acc.standBy[iso] ||= []).push(o.standing);
  if (o.never) { acc.never++; acc.neverBy[iso] = (acc.neverBy[iso] || 0) + 1; } else acc.Hall.push(o.H);
}
function holdSummary(acc) {
  const countries = [...new Set([...Object.keys(acc.by), ...Object.keys(acc.censoredBy), ...Object.keys(acc.noOverrunBy)])].sort();
  const byCountry = Object.fromEntries(countries.map((c) => [c, { median: acc.by[c] ? median(acc.by[c]) : null,
    n: acc.by[c] ? acc.by[c].length : 0, never: acc.neverBy[c] || 0, censored: acc.censoredBy[c] || 0, noOverrun: acc.noOverrunBy[c] || 0 }]));
  return {
    median: median(acc.H), n: acc.H.length, ge120: acc.H.filter((h) => h >= HOLDOUT_MIN).length,
    // the runs whose last region of 100,000+ people is never overrun (Last = the day-T sentinel), and the median over
    // the runs in which every such region is overrun
    never: acc.never, neverBy: { ...acc.neverBy },
    allOverrun: { median: acc.Hall.length ? median(acc.Hall) : null, n: acc.Hall.length, ge120: acc.Hall.filter((h) => h >= HOLDOUT_MIN).length },
    censored: acc.censored, noOverrun: acc.noOverrun, censoredBy: { ...acc.censoredBy }, noOverrunBy: { ...acc.noOverrunBy },
    byCountry, standing120: { median: median(acc.stand), byCountry: Object.fromEntries(Object.entries(acc.standBy).map(([c, v]) => [c, median(v)])) },
    H: acc.H,
  };
}
// SPEC-HISTORY §12.15: the holdout over isolatedRuns, split countries with area ≥ minArea, every run (seed) as one measurement.
// {median, n, ge120, censored, noOverrun, byCountry: {iso3: {median, n, censored, noOverrun}}, standing120: {median,
// byCountry}} (plus the H values and the iso3 counts behind `censored` and `noOverrun`).
export function holdoutStats(runs, { minArea = 2e6, minRegionPop = 1e5, needHalf = true } = {}) {
  const acc = holdAcc();
  for (const r of runs || []) {
    if (!r.split || !r.over || !(r.area >= minArea)) continue;
    r.over.forEach((ov, s) => holdAdd(acc, r.iso3, holdoutOne(ov, r.regPop, r.pop, r.half[s], { minRegionPop, needHalf })));
  }
  return holdSummary(acc);
}
// regions.world (SPEC §7.4): one waves run (history on). Per split country of 2M km² or more: each region's overrun
// day from hist.rO and the national half-loss day from hist (S+E+R), then the holdout as played (T = E) and over the
// long night (T = 730).
function worldHoldout(ctx, sim, E, big, acc) {
  const { ZSim, world } = ctx, H = sim.hist, n = world.n, nR = world.nR, thr = overrunShare(ZSim);
  const last = Math.min(LONG_DAYS, sim.day);
  for (const i of big) {
    const a = world.rFirst[i], m = world.rFirst[i + 1] - a, over = new Array(m).fill(-1), regPop = new Array(m);
    for (let k = 0; k < m; k++) {
      const r = a + k, lim = thr * world.rPop0[r];
      regPop[k] = world.rPop0[r];
      for (let d = 0; d <= last; d++) if (H.rO[d * nR + r] < lim) { over[k] = d; break; }
    }
    let half = LONG_DAYS + 1;
    for (let d = 0; d <= last; d++) {
      const o = d * n + i;
      if (H.S[o] + H.E[o] + (H.R ? H.R[o] : 0) < 0.5 * world.pop0[i]) { half = d; break; }
    }
    const iso = world.countries[i].iso3;
    holdAdd(acc.played, iso, holdoutOne(over, regPop, world.pop0[i], half, { T: E }));
    holdAdd(acc.night, iso, holdoutOne(over, regPop, world.pop0[i], half, { T: LONG_DAYS }));
  }
}

// regions.data (SPEC §7.4, data plumbing): nR, the split countries, the largest |Σ rPop0 − pop0| over them, the
// regions with no way in (no internal edge into them, no international land or link attachment, no sea route and no
// airport: the region's airports in ZDATA, else rAirIn > 0) and world.rDebitMax.
function regionsDataCheck(ctx) {
  const { world, zdata } = ctx;
  if (!ctx.features.regions) return { available: false };
  const n = world.n, nR = world.nR, rf = world.rFirst;
  let split = 0, maxErr = 0, errIso = null;
  for (let i = 0; i < n; i++) {
    if (rf[i + 1] - rf[i] < 2) continue;
    split++;
    let t = 0;
    for (let r = rf[i]; r < rf[i + 1]; r++) t += world.rPop0[r];
    const e = Math.abs(t - world.pop0[i]);
    if (e > maxErr) { maxErr = e; errIso = world.countries[i].iso3; }
  }
  const way = new Uint8Array(nR), rates = [world.riG, world.riZ, world.riA].filter(Boolean);
  // an internal edge exists when any of its rates is > 0 (SPEC §2.2.6)
  if (world.riTo) for (let e = 0; e < world.riTo.length; e++) if (!rates.length || rates.some((x) => x[e] > 0)) way[world.riTo[e]] = 1;
  if (world.lrReg) for (const r of world.lrReg) way[r] = 1;
  if (world.srReg) for (const r of world.srReg) way[r] = 1;
  const rows = zdata && zdata.regions && Array.isArray(zdata.regions.rows) && zdata.regions.rows.length === nR ? zdata.regions.rows : null;
  for (let r = 0; r < nR; r++) {
    if (way[r]) continue;
    if (rows ? Array.isArray(rows[r][9]) && rows[r][9].length > 0 : world.rAirIn && world.rAirIn[r] > 0) way[r] = 1;
  }
  const noWay = [];
  for (let r = 0; r < nR; r++) if (!way[r]) noWay.push(`${world.rName ? world.rName[r] : r} (${world.countries[world.rCountry ? world.rCountry[r] : 0].iso3})`);
  const d = world.rDebitMax || null, nm = (r) => (r >= 0 && world.rName ? String(world.rName[r]) : null);
  return { available: true, nR, splitCount: typeof world.splitCount === "number" ? world.splitCount : split, splitFound: split,
    maxSumError: maxErr, maxSumErrorIso: errIso, noWayIn: noWay,
    debit: d ? { bitten: d.bitten, zombies: d.zombies, rBitten: d.rBitten, rZombies: d.rZombies, nameBitten: nm(d.rBitten), nameZombies: nm(d.rZombies) } : null };
}

// regions.origins (report; added at the package-4 final review): how regions change the outcome of an outbreak that
// starts in one of the biggest split countries. Per origin (ORIGIN_ISO) and preset, runHeadless from the default region
// with seeds 1…S, once as the engine is and once with {regions: false} (one pool, which is v5 by P4-0): the shares of
// runs contained and fallen. On an engine without regions only the one-pool runs exist. The default region is the
// engine's (ZSim.defaultRegion: the region holding the country's busiest airport since the package-4 fix of item 3;
// region 0, the most populous, on an engine without it), and the row names it.
export const ORIGIN_ISO = Object.freeze(["CHN", "USA", "IND", "RUS"]);
function regionOrigins(ctx, seeds) {
  const { ZSim, world, P, features: f } = ctx;
  const tally = (key, id, extra) => {
    let c = 0, fl = 0;
    for (let s = 1; s <= seeds; s++) {
      const r = ZSim.runHeadless(world, P(id, extra), s, key);
      if (r.outcome === "contained") c++; else if (r.outcome === "fell") fl++;
    }
    return { contained: c / seeds, fell: fl / seeds };
  };
  const origins = {};
  for (const iso of ORIGIN_ISO) {
    const key = ctx.isoKey.get(iso), i = key == null ? -1 : world.indexOf(key);
    if (i < 0) continue;
    const split = f.regions && engineSplit(ctx, i);
    const dr = split && typeof ctx.ZSim.defaultRegion === "function" ? ctx.ZSim.defaultRegion(world, key) : 0;
    const o = { region: split ? String(world.rName[world.rFirst[i] + dr]) : null, regionIndex: split ? dr : null, presets: {} };
    for (const id of ZSim.PRESET_ORDER) {
      o.presets[id] = { regions: split ? tally(key, id, {}) : null, onePool: tally(key, id, f.regionsHook ? { regions: false } : {}) };
    }
    origins[iso] = o;
  }
  return { seeds, origins };
}

// The `regions` metric: the isolated instrument (off and on, with the paired runs), the timing and holdout statistics,
// regions.world from the waves runs, the outcome by origin and the data plumbing.
function regionsMetric(ctx, longRunsOnce, originSeeds = 15) {
  const { features: f } = ctx;
  const paired = f.regions && f.regionsHook;
  const sets = {};
  for (const [name, responses] of [["off", false], ["on", true]]) {
    const runs = isolatedRuns(ctx, { responses });
    const pr = paired ? isolatedRuns(ctx, { responses, regions: false }) : null;
    sets[name] = { runs, paired: pr, timing: timingStats(runs, pr) };
  }
  const hold = (name, minArea) => (f.regions ? holdoutStats(sets[name].runs, { minArea }) : null);
  const holdout = { on: hold("on", 2e6), off: hold("off", 2e6), on1M: hold("on", 1e6), off1M: hold("off", 1e6) };
  let world = null;
  if (f.regions) {
    const long = longRunsOnce();
    world = { presets: {} };
    const pooled = holdAcc();
    for (const [id, a] of Object.entries(long)) {
      if (!a.world) continue;
      world.presets[id] = { played: holdSummary(a.world.played), night: holdSummary(a.world.night) };
      for (const k of ["H", "stand"]) pooled[k].push(...a.world.played[k]);
    }
    world.pooledPlayed = { median: median(pooled.H), n: pooled.H.length, ge120: pooled.H.filter((h) => h >= HOLDOUT_MIN).length };
  }
  const detail = {};
  for (const iso of DETAIL_ISO) {
    const one = (name) => {
      const s = sets[name], r = s.runs.find((x) => x.iso3 === iso);
      if (!r) return null;
      const p = s.paired ? s.paired.find((x) => x.iso3 === iso) : null;
      const v = countryValue(r.half), w = p ? countryValue(p.half) : null;
      return { v, vOnePool: w, delta: w != null && v <= ISO_DAYS && w <= ISO_DAYS ? v - w : null };
    };
    detail[iso] = { off: one("off"), on: one("on") };
  }
  return {
    available: { regions: f.regions, paired, intl: f.intl }, splitBy: ctx.split.by, splitCount: ctx.split.count,
    countries: sets.off.runs.length, seeds: ISO_SEEDS, timingTarget: TIMING_TARGET, overrunShare: overrunShare(ctx.ZSim),
    timing: { off: sets.off.timing, on: sets.on.timing }, detail, holdout, world, origins: regionOrigins(ctx, originSeeds),
    data: regionsDataCheck(ctx),
    runs: { off: sets.off.runs, on: sets.on.runs, offPaired: sets.off.paired, onPaired: sets.on.paired },
  };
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
// The JSON fields of an arrival-order row (SPEC §7.4); --compare recomputes the paired interval from them.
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

// ------------------------------------------------------------------ near-limit warnings (SPEC §7.4)
// Every row with a target declares its checks: {quantity, type, value, op, bound, unit?}. type is the quantity type
// (NEAR_KIND: rho, count, real, ms); op is ">=", "<=", ">", "<", "=" or "in" (an inclusive range, bound [lo, hi]); unit
// is optional and only shapes the text: "%" (a share, printed as a percentage), "ms", or for a count "run" (runs out of
// N) or "item" (items in one run). The declarations stay off the JSON until the near-limit pass writes them.
const CHECKS = Symbol("checks");
export function declareChecks(row, checks) {
  Object.defineProperty(row, CHECKS, { value: checks, enumerable: false, configurable: true });
  return row;
}
const ck = (quantity, type, value, op, bound, unit = null) => ({ quantity, type, value, op, bound, ...(unit ? { unit } : {}) });
// A share band "x of N runs" as a count bound: ⌈x·N⌉ for ≥ and ⌊x·N⌋ for ≤ (x·N rounded to 9 decimals first, so that
// 0.1 × 30 is 3, not 3.0000000000000004).
export function shareBound(x, N, op) {
  const v = Math.round(x * N * 1e9) / 1e9;
  return op === ">=" || op === ">" ? Math.ceil(v) : Math.floor(v);
}
const hasTarget = (r) => !r.hidden && !!r.status && !r.heldOut;
const isNum = (x) => typeof x === "number" && Number.isFinite(x);
const NEAR_OPS = new Set([">=", "<=", ">", "<", "=", "in"]);
// A check's margin: the distance from its value to its bound on the passing side, rounded to 4 decimals; for a range
// the nearer bound counts. rho: value − bound (absolute). count: the number of units between the value and the
// inclusive integer bound (⌊b⌋ for ≤ b, ⌈b⌉ for ≥ b, ⌈b⌉ − 1 for < b, ⌊b⌋ + 1 for > b). continuous and perf:
// relative, |value − bound| / |bound| (for an ordering "a > b", (a − b) / |b|; for a run time, (target − value) /
// target). null when the value or a bound is not a finite number, for an exempt check, for "=" (exempt rows only) and
// when the result is not finite (a relative margin from a bound of 0).
export function nearMargin(c) {
  if (!c || c.kind === "exempt" || !NEAR_KIND[c.type] || !isNum(c.value)) return null;
  const range = c.op === "in";
  if (range ? !(Array.isArray(c.bound) && c.bound.length === 2 && c.bound.every(isNum)) : !isNum(c.bound)) return null;
  const v = c.value, kind = c.kind || NEAR_KIND[c.type];
  const up = c.op === ">=" || c.op === ">", down = c.op === "<=" || c.op === "<";
  let m = NaN;
  if (kind === "count") {
    const B = (op, b) => (op === "<=" ? Math.floor(b) : op === ">=" ? Math.ceil(b) : op === "<" ? Math.ceil(b) - 1 : Math.floor(b) + 1);
    if (range) m = Math.min(v - Math.ceil(c.bound[0]), Math.floor(c.bound[1]) - v);
    else if (up) m = v - B(c.op, c.bound);
    else if (down) m = B(c.op, c.bound) - v;
  } else if (kind === "rho") {
    if (range) m = Math.min(v - c.bound[0], c.bound[1] - v);
    else if (up) m = v - c.bound;
    else if (down) m = c.bound - v;
  } else {
    const rel = (d, b) => d / Math.abs(b);
    if (range) m = Math.min(rel(v - c.bound[0], c.bound[0]), rel(c.bound[1] - v, c.bound[1]));
    else if (up) m = rel(v - c.bound, c.bound);
    else if (down) m = rel(c.bound - v, c.bound);
  }
  return Number.isFinite(m) ? Math.round(m * 1e4) / 1e4 : null;
}
const OP_TEXT = { ">=": "≥", "<=": "≤", ">": ">", "<": "<", "=": "=" };
const trim = (x, d) => String(rnd(x, d));
function nearQty(x, c) {
  if (!isNum(x)) return "n/a";
  if (c.unit === "%") return `${trim(100 * x, 2)}%`;
  if (c.unit === "ms") return `${trim(x, 1)} ms`;
  return trim(x, 3);
}
// The text of a near object: "<quantity> <value> vs <op> <bound>, margin <m>; WARN at ≤ <threshold>" (a range prints
// "vs lo–hi").
function nearText(c, m, t) {
  const rho = c.kind === "rho";
  const val = rho ? c.value.toFixed(3) : nearQty(c.value, c);
  const bnd = (b) => (rho ? b.toFixed(2) : nearQty(b, c));
  const vs = c.op === "in" ? `${bnd(c.bound[0])}–${bnd(c.bound[1])}` : `${OP_TEXT[c.op] || c.op} ${bnd(c.bound)}`;
  const mg = rho ? m.toFixed(3) : c.kind === "count" ? `${m} ${c.unit || "unit"}${Math.abs(m) === 1 ? "" : "s"}` : `${(100 * m).toFixed(1)}%`;
  const th = rho || c.kind === "count" ? String(t) : `${trim(100 * t, 1)}%`;
  return `${c.quantity} ${val} vs ${vs}, margin ${mg}; WARN at ≤ ${th}`;
}
// The near object of a row (SPEC §7.4), from its status and `checks` alone (so the JSON reproduces it): null unless
// the row is a PASS; else the check with the smallest margin relative to its kind's threshold (the first on a tie),
// with warn = margin ≤ threshold; null when no check has a margin (every check exempt or not finite). A non-exempt
// check without a margin is named in `warnings` (when given).
export function nearOf(row, warnings = null) {
  if (!row || row.status !== "PASS" || !Array.isArray(row.checks)) return null;
  let best = null;
  for (const c of row.checks) {
    if (c.kind === "exempt") continue;
    const m = nearMargin(c);
    if (m == null) {
      if (warnings) warnings.push(`near-limit: ${row.id}: check "${c.quantity}" has no finite margin (value ${c.value}, bound ${JSON.stringify(c.bound)}); it cannot raise the flag (SPEC §7.4)`);
      continue;
    }
    const t = NEAR_THRESHOLD[c.kind], score = m / t;
    if (!best || score < best.score) best = { c, m, t, score };
  }
  if (!best) return null;
  const { c, m, t } = best;
  return { warn: m <= t, kind: c.kind, quantity: c.quantity, value: c.value, op: c.op, bound: c.bound, margin: m, threshold: t,
    text: nearText(c, m, t) };
}
// The near-limit pass (SPEC §7.4). It runs after every status is set, reads only each check's value and bound, and
// writes only `checks` and `near` on the rows with a target (held-out and report rows get neither). A row with a target
// and no declared checks, or a check without a valid quantity type or operator, throws.
export function applyNear(rows, warnings = []) {
  for (const r of rows) {
    if (!hasTarget(r)) continue;
    const decl = r[CHECKS];
    if (!Array.isArray(decl) || !decl.length) throw new Error(`realism: row ${r.id} has a target but declares no checks (SPEC §7.4)`);
    const exempt = NEAR_EXEMPT.includes(r.id);
    r.checks = decl.map((c) => {
      if (!c || !Object.hasOwn(NEAR_KIND, c.type)) throw new Error(`realism: row ${r.id}: check "${c && c.quantity}" has no valid quantity type (${c && c.type}; one of ${Object.keys(NEAR_KIND).join(", ")})`);
      if (!NEAR_OPS.has(c.op)) throw new Error(`realism: row ${r.id}: check "${c.quantity}" has an invalid operator ${c.op}`);
      const value = isNum(c.value) ? c.value : null;
      return { quantity: c.quantity, type: c.type, value, op: c.op, bound: c.bound, kind: exempt ? "exempt" : NEAR_KIND[c.type], ...(c.unit ? { unit: c.unit } : {}) };
    });
    r.near = nearOf(r, warnings);
  }
  return rows;
}
// The rows of the metrics `want` (in that order); with near (the default) after the near-limit pass.
export function rowsOf(want, metrics, { near = true, warnings = [] } = {}) {
  const rows = want.flatMap((k) => rowsFor(k, metrics[k]));
  if (near) applyNear(rows, warnings);
  return rows;
}

// One row per number. `value` is what --compare subtracts; `display` is what the table prints. A row with a target
// declares its checks (declareChecks; SPEC §7.4).
function rowsFor(key, m) {
  const R = []; if (key === "official") return officialRows(m); // package 6 (section 20 at the end of the file)
  if (key === "knowledge") return knowledgeRows(m); if (key === "pathogen" || key === "pathogenHeldout") return pathogenRows(key, m); // packages 9 and 11 (sections 21, 22)
  const row = (id, label, value, display, target = "", status = null, extra = {}) => {
    const r = { id: `${key}.${id}`, metric: key, label, value: value ?? null, display, target, status, ...extra };
    R.push(r);
    return r;
  };
  const rowC = (checks, ...args) => declareChecks(row(...args), checks);
  if (key === "covid" || key === "h1n1") {
    const a = m._map, b = m._full;
    // ρ ≥ 0.70 (rho), judged on the stored 3-decimal value
    const rhoCk = (s) => [ck("ρ", "rho", rnd(s.rho, 3), ">=", 0.70)];
    rowC(rhoCk(a), "rho", `ρ arrival order, ensemble mean day (n=${a.n}, ${m.seeds} seeds): map set [90% country bootstrap]`, m.rho,
      `${fmt(a.rho)} ${ci(a.ci90)} (n=${a.n})`, "≥ 0.70", check(a.rho, ">=", 0.70), arrivalFields(a));
    rowC(rhoCk(b), "full", "  full set: every reference country the engine has, unfolded", rnd(b.rho),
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
    // HELD OUT (SPEC §7.5): no target, no status, not in the pass count; heldOut: true in the JSON.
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
    // two orderings, low tercile > high tercile (continuous: (a − b) / |b|)
    const lagCk = (id, name) => ck(`${name}: low-tercile mean lag (> high tercile)`, "real", m.available && lg[id] ? lg[id].mean[0] : null, ">",
      m.available && lg[id] ? lg[id].mean[2] : null);
    rowC([lagCk("shambler", "Shambler"), lagCk("lurker", "Lurker")],
      "lagGov", `Shambler, Lurker (§7 set): mean days detection → announcement by govIndex tercile, ${LAG_NAMES.join(" · ")}`,
      m.available ? lg.shambler.mean[0] : null, m.available ? `${lgs("shambler")}; ${lgs("lurker")}` : na,
      "low > high, both", m.available ? (ok ? "PASS" : "FAIL") : NA, { note: `terciles of the inhabited countries' govIndex: ≤ ${m.terciles[0]}, > ${m.terciles[1]}` });
    const w = m.lagRegion.World;
    row("lagRegion", "Shambler: median days arrival → announcement (→ detection) by continent; world", m.available && w ? w.announce : null,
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
    rowC([ck("country-days disagreeing", "count", m.flag ? m.flag.mismatch : null, "=", 0, "item")],
      "flag", "Shambler (§7 set): country-days where the DENYING bit disagrees with its definition", m.flag ? m.flag.mismatch : null,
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
    rowC([ck("New Zealand", "count", m.nz10, "<=", 2, "run"), ck("Paraguay", "count", m.py10, ">=", 6, "run")],
      "nz", "Shambler BRA, seeds 1–10: New Zealand · Paraguay reached by day 180", m.nz10, `${m.nz10}/10 · ${m.py10}/10`,
      "≤ 2 · ≥ 6", m.nz10 <= 2 && m.py10 >= 6 ? "PASS" : "FAIL");
    row("nz60", "  same, seeds 1–60", m.nz60, `${m.nz60}/60 · ${m.py60}/60`, "report");
    rowC([ck("Iceland contained", "count", m.iceland, ">=", 10, "run"), ck("Nigeria contained", "count", m.nigeria, "<=", 2, "run")],
      "origin", "Shambler, maxDays 200, seeds 1–20: Iceland contained · Nigeria contained", m.iceland,
      `${m.iceland}/20 · ${m.nigeria}/20`, "≥ 10 · ≤ 2", m.iceland >= 10 && m.nigeria <= 2 ? "PASS" : "FAIL");
  } else if (key === "micro") {
    const na = "n/a (engine has no point countries)";
    const r = m.rule;
    rowC([ck("world.ruleCount", "count", r ? r.ruleCount : null, "=", 175, "item"), ck("world-falls count", "count", r ? r.fallsAt : null, "=", 88, "item")],
      "rule", "world.ruleCount · world-falls count · inhabitedCount · point countries", r ? r.ruleCount : null,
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
      rowC([ck(`${c === "RUS" ? "Russia" : "Canada"} annual mean T (°C)`, "real", v.engine, ">", 0)],
        `annual${c}`, `${c === "RUS" ? "Russia" : "Canada"} annual mean T, °C (ref ${fmt(v.ref, 1)})`, v.engine, fmt(v.engine, 1),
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
      rowC([ck(`${v.from} → ${v.to} overland${v.flights ? "" : ", flights off"} (runs)`, "count", v.overlandFromSource, "<=", lim, "run")],
        id, `Shambler ${v.from}${v.flights ? "" : ", flights off"}: ${v.to} first reached overland from ${v.from}`,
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
      rowC([ck("Mexico : Canada", "real", u.available ? u.ratio : null, "in", [lo, hi])],
        "usLand", "US land arrivals, Mexico : Canada (data plumbing, true by construction)", u.available ? u.ratio : null,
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
    const rg = (r) => (r ? ` [${pctS(r[0])}–${pctS(r[1])}]` : "");
    // SPEC §7.4: the survivor check on seeds 1-72 (the range covers only the seeds in which Brazil fell; the
    // never-fell count is always printed)
    const sv = m.survivor;
    rowC([ck("median", "real", sv.median, "in", [0.01, 0.05], "%"), ck("minimum", "real", sv.min, ">=", 0.01, "%"),
      ck("maximum where Brazil fell", "real", sv.maxFallen, "<=", 0.10, "%")],
    "brazil", `Sprinter BRA, day 730 (long night, ${seedsN(sv.n)}): Brazil humans left, median [range where Brazil fell] · seeds above 5% · modes`,
    sv.median, `${pctS(sv.median)} ${sv.maxFallen == null ? "[Brazil never fell]" : `[${pctS(sv.minFallen)}–${pctS(sv.maxFallen)}]`} · ` +
      `${sv.above5} of ${sv.n} above 5% · modes low ${sv.modes.low}, middle ${sv.modes.middle}, high ${sv.modes.high}, never fell ${sv.modes.never}`,
    "median 1%–5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10%", sv.pass ? "PASS" : "FAIL",
    { n: sv.n, perSeed: sv.perSeed, perSeedMode: sv.perSeedMode, modes: sv.modes, above5: sv.above5, min: sv.min, maxFallen: sv.maxFallen });
    // the other tail rows keep seeds 1…seeds (6 at --seeds 40)
    rowC([ck("world humans left (median)", "real", m.world, "in", [0.20, 0.35], "%")],
      "world", `  Sprinter BRA, ${seedsN(m.seeds)}: world humans left, median [range]`, m.world, `${pctS(m.world)}${rg(m.worldRange)}`, "20%–35%",
      checkRange(m.world, 0.20, 0.35));
    rowC([ck("50M+ fallen humans share (median)", "real", m.bigFallen, "in", [0.01, 0.05], "%")],
      "bigFallen", "  fallen countries of 50M+: humans share (median of the run medians) [range]", m.bigFallen,
      `${pctS(m.bigFallen)}${rg(m.bigFallenRange)}`, "1%–5%", checkRange(m.bigFallen, 0.01, 0.05));
    const noR = "n/a (engine has no hiders)";
    row("peakHidden", "  largest daily world hidden share (median)", m.peakHidden, m.hiders ? pctS(m.peakHidden) : noR);
    row("hiddenEnd", "  world hidden share at day 730 (median)", m.hiddenEnd, m.hiders ? pctS(m.hiddenEnd) : noR);
    const fr = m.fallenRule ?? m.fallenN, frr = m.fallenRuleRange ?? m.fallenNRange; // older JSON: every country was mapped
    row("fallenN", `  countries fallen by day 730, all · mapped (the rule set), median [mapped range] (world falls at ${m.worldFellCount}; keep mapped ≥ 95)`,
      fr, `${fmt(m.fallenN, 1)} · ${fmt(fr, 1)}${frr ? ` [${frr.join("–")}]` : ""}`);
    // Report only: the same runs for Revenant, whose slow-rotting horde keeps finding the hideouts (SPEC Appendix B).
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
    // Second waves are report-only, decided by the user in October 2026 (SPEC Appendix A9): no target.
    row("pooled", `all strains, as played (5 patient zeros × ${seedsN(m.seedsPer)} each): waves / country-epidemics, report only (decided)`,
      m.pooled.share, `${m.pooled.waves}/${m.pooled.epidemics} (${pctS(m.pooled.share)})`, "report only (decided)");
    // Package 4 (SPEC §7.4): the same, split countries against one-pool countries (report only, decided).
    const sp = m.split;
    if (sp) {
      const one = (v) => `${v.waves}/${v.epidemics} (${pctS(v.share)})`;
      row("split", `  as played: waves / epidemics in split countries${sp.by === "rule" ? " (named by the split rule: no regions)" : ""} · in one-pool countries`,
        sp.split.share, `${one(sp.split)} · ${one(sp.onePool)}`, "report only (decided)");
    }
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
    rowC([ck("surviving-bitten share", "real", m.survivingBitten1000, "<", 0.01, "%")],
      "bitten1000", "surviving-bitten share, ~1000 km air trips", m.survivingBitten1000,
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
      // the bands as checks: a share of the N runs (fell, contained) is a count bound (SPEC §7.4), the rest continuous
      const counts = { fell: v.fellN, contained: v.containedN }, names = { fell: "fell", contained: "contained", hlNonContained: "HLnc",
        fellDay: "median fall day", reached: "median mapped reached" };
      const checks = bands.map((b) => (b.stat in counts
        ? ck(`${names[b.stat]} (runs of ${v.runs})`, "count", counts[b.stat], b.op, shareBound(b.v, v.runs, b.op), "run")
        : ck(names[b.stat] || b.stat, "real", v[b.stat], b.op, b.v)));
      rowC(checks, id, `${id.padEnd(8)} fell/cont/surv · fellDay · reached (mapped) · HL · HLnc`, v.fell,
        `${pct(v.fell)}/${pct(v.contained)}/${pct(v.survived)} · ${fmt(v.fellDay, 0)} · ${fmt(v.reached, 0)} · ` +
        `${fmt(v.humansLeft)} · ${fmt(v.hlNonContained)}`, bands.map((b) => b.show).join(", "), status);
      for (const s of ["contained", "survived", "fellDay", "reached", "reachedAll", "humansLeft", "hlNonContained"]) {
        row(`${id}.${s}`, `${id} ${s}`, v[s], fmt(v[s]), "", null, { hidden: true });
      }
    }
  } else if (key === "demo") {
    const inWindow = m.outcome === "fell" && m.endDay >= 100 && m.endDay <= 130;
    // the outcome "fell" is not graded (no margin); the fall day is
    rowC([ck("fall day", "real", m.endDay, "in", [100, 130])],
      "end", `DEMO ${m.preset} ${m.patientZero} seed ${m.seed}: end`, m.endDay, `${m.outcome} day ${m.endDay}`,
      "fell, day 100–130", inWindow ? "PASS" : "FAIL");
    const fr = m.frame;
    rowC([ck("mapped countries reached", "count", fr.reached, "in", [8, 16], "item"), ck("continents", "count", fr.regions, ">=", 2, "item"),
      ck("countries detected", "count", fr.detected, ">=", 1, "item"), ck("air arrivals in the last 3 days", "count", fr.airArrivalsLast3, ">=", 1, "item")],
    "frame", `day ${m.startDay}: mapped countries reached · continents · detected · air ≤ 3 d`, m.frame.reached,
    `${m.frame.reached} · ${m.frame.regions} · ${m.frame.detected} · ${m.frame.airArrivalsLast3}`, "SPEC §3.1",
    m.frame.ok ? "PASS" : "FAIL");
    rowC([ck("fallen events by day 120", "count", m.fallenBy120, ">=", 6, "item")],
      "fallen120", "fallen events by day 120: all · mapped", m.fallenBy120,
      `${fmt(m.fallenBy120)} · ${fmt(m.fallenBy120Mapped ?? m.fallenBy120)}`, "≥ 6 (all)", check(m.fallenBy120, ">=", 6));
  } else if (key === "regions") {
    regionRows(m, row);
  } else if (key === "perf") {
    // SPEC §7.7: the budget is restated to < 300 ms (hard limit 1000 ms) for package 4.
    for (const [id, v] of Object.entries(m)) {
      if (id === "futures") continue;
      // the target (300 ms) is the bound; the hard 1000 ms limit is not used by the near-limit rule
      rowC([ck("run time", "ms", v.ms, "<", 300, "ms")],
        id, `${id}: ms per run to day 730, full history (median of ${v.reps})`, v.ms, `${fmt(v.ms, 1)} ms (${v.days} d)`,
        "< 300 (hard 1000)", v.ms < 300 ? "PASS" : v.ms < 1000 ? "WARN" : "FAIL");
    }
    const f = m.futures;
    if (f) {
      const est = f.measured < f.futures ? `, est. from ${f.measured}` : "";
      rowC([ck(`${f.futures} futures`, "ms", f.ms, "<", 3000, "ms")],
        "futures", `Odds panel: ${f.futures} futures from Brazil (runHeadless, one thread, engine time in Node after a warm-up run; a fresh browser page takes longer the first time, SPEC §7.7), total ms: slowest strain (Shambler · Sprinter · Lurker · Revenant)`,
        f.ms, `${fmt(f.ms, 0)} ms ${f.slowest}${est} (${Object.values(f.presets).map((p) => fmt(p.ms, 0)).join(" · ")})`,
        "< 3000", f.ms < 3000 ? "PASS" : "WARN");
    }
  }
  return R;
}

// The `regions` rows (SPEC §7.4). Targets: the timing pair TIMING_TARGET selects (≥ 15), regions.holdout
// (≥ 120 days) and regions.data (data plumbing); the others report. Without the feature a targeted row is "n/a".
const f1 = (v) => (v == null || !Number.isFinite(v) ? "n/a" : v.toFixed(1));
const ci1 = (c) => (c && Number.isFinite(c[0]) ? `[${f1(c[0])}–${f1(c[1])}]` : "[n/a]");
const isoList = (a) => (a && a.length ? a.join(" ") : "none");
const isoCounts = (o) => { const k = Object.keys(o || {}).sort(); return k.length ? `: ${k.map((c) => (o[c] > 1 ? `${c} ×${o[c]}` : c)).join(" ")}` : ""; };
function regionRows(m, row) {
  const av = m.available || {};
  const naPaired = !av.regions ? "n/a (engine has no regions)" : "n/a (engine has no `regions` hook)";
  const naReg = "n/a (engine has no regions)";
  const slopeT = TIMING_TARGET === "slope", stepT = TIMING_TARGET === "step";
  const tgt = (on, text) => (on ? text : "report");
  const st = (on, ok, v, op, lim) => (on ? (ok ? check(v, op, lim) : NA) : null);
  // 1. the paired slope (Theil–Sen of the added delay on log10 area, within split countries). Under D1 option (a)
  // (TIMING_TARGET "step") it is a report row, and its target column keeps the pre-registered target with its result.
  const preReg = (ok, v) => (ok && Number.isFinite(v) ? `report (pre-registered target ≥ 15 d per tenfold area: ${v >= TIMING_MIN ? "met" : "failed"})`
    : "report (pre-registered target ≥ 15 d per tenfold area)");
  for (const set of ["off", "on"]) {
    const p = m.timing[set].paired, ok = av.paired;
    // checks are declared on both timing pairs; only the pair TIMING_TARGET selects has a target (and so `checks`)
    declareChecks(row(`timing${set === "off" ? "Off" : "On"}`, set === "off"
      ? "isolated, responses off: regions' added delay per tenfold area, within split countries (Theil–Sen) [90%]"
      : "  same, responses on",
    ok ? rnd(p.theilSen, 3) : null, ok ? `${f1(p.theilSen)} ${ci1(p.ci90)} (n ${p.n}; censored: ${isoList(p.censored)})` : naPaired,
    slopeT ? "≥ 15 d per tenfold area" : preReg(ok, p.theilSen), st(slopeT, ok, p.theilSen, ">=", TIMING_MIN),
    ok ? { ci90: p.ci90.map((x) => rnd(x, 3)), n: p.n, censored: p.censored,
      preRegistered: { target: TIMING_MIN, met: Number.isFinite(p.theilSen) ? p.theilSen >= TIMING_MIN : null, carriesTarget: slopeT } } : {}),
    [ck("Theil–Sen slope (days per tenfold area)", "real", ok ? p.theilSen : null, ">=", TIMING_MIN)]);
  }
  // 2. the step (median added delay)
  for (const set of ["off", "on"]) {
    const p = m.timing[set].paired, ok = av.paired;
    declareChecks(row(`timingStep${set === "off" ? "Off" : "On"}`, set === "off" ? "  regions' added delay in split countries, median days [90%], responses off" : "  same, responses on",
      ok ? p.step : null, ok ? `${f1(p.step)} ${ci1(p.stepCi90)} (n ${p.n}; ${p.ge15} of ${p.n} gain ≥ 15 d)` : naPaired,
      tgt(stepT, "≥ 15 days"), st(stepT, ok, p.step, ">=", TIMING_MIN),
      ok ? { ci90: p.stepCi90.map((x) => rnd(x, 3)), n: p.n, ge15: p.ge15 } : {}),
    [ck("median added delay (days)", "real", ok ? p.step : null, ">=", TIMING_MIN)]);
  }
  // 3. the pooled cross-country association (report)
  for (const set of ["off", "on"]) {
    const q = m.timing[set].pooled, by = m.splitBy === "rule" ? " (by the split rule)" : "";
    row(`timingPooled${set === "off" ? "Off" : "On"}`, set === "off"
      ? "  days to half-loss on log10(area), all countries: cross-country association (not growth with area), responses off"
      : "  same, responses on",
    rnd(q.ols, 3), `OLS ${f1(q.ols)} ${ci1(q.olsCi90)} (n ${q.n} of ${q.countries}) · split${by} ${f1(q.split.slope)}, step ${f1(q.split.step)} · ` +
      `TS ${f1(q.theilSen)} · 731: ${f1(q.theilSen731)} · w/o 8: OLS ${f1(q.without80M.ols)}, TS ${f1(q.without80M.theilSen)} · ` +
      `regions: false OLS ${q.regionsFalse ? f1(q.regionsFalse.ols) : "n/a"}`, "report", null,
    { ci90: q.olsCi90.map((x) => rnd(x, 3)), n: q.n });
  }
  // 4. detail (report)
  {
    const p0 = m.timing.off.paired, p1 = m.timing.on.paired, ok = av.paired;
    const dv = (iso) => {
      const d = m.detail[iso];
      if (!d || !d.off) return `${iso} —`;
      const one = (x) => `${x.v > ISO_DAYS ? "731" : x.v}${x.delta == null ? (ok && x.vOnePool != null ? " (Δ —)" : "") : ` (Δ ${x.delta})`}`;
      return `${iso} ${one(d.off)} · ${one(d.on)}`;
    };
    // censored split countries: with regions / as one pool (the paired runs); without regions, the one-pool runs themselves
    const cen = (set) => (ok ? `${isoList(m.timing[set].paired.censoredOn)} / one pool ${isoList(m.timing[set].paired.censoredOff)}`
      : `${isoList(m.timing[set].pooled.censoredSplit)} (one pool)`);
    row("timingDetail", "  split countries ≥ 1M km², Theil–Sen off · on; censored split countries, off; on; v (Δ) off · on",
      ok ? rnd(p0.theilSenBig, 3) : null,
      `≥ 1M km² ${ok ? `${f1(p0.theilSenBig)} (n ${p0.nBig}) · ${f1(p1.theilSenBig)} (n ${p1.nBig})` : "n/a"}; censored off: ${cen("off")}; on: ${cen("on")}; ` +
      DETAIL_ISO.map(dv).join("; "), "report", null, { detail: m.detail });
  }
  // 5. holdout
  const h = m.holdout || {}, okH = av.regions && h.on;
  // The display says how many runs take Last from a region never overrun (day 730, the sentinel), the median over the runs
  // in which every region of 100,000+ people is overrun, and which countries are left out (censored, no overrun).
  const hd = (x) => `${f1(x.median)} (n ${x.n}; ${x.ge120} ≥ 120; last never overrun, counted as day 730: ${x.never}${isoCounts(x.neverBy)}; ` +
    `all overrun: ${f1(x.allOverrun.median)} (n ${x.allOverrun.n}); censored ${x.censored}${isoCounts(x.censoredBy)}; no overrun ${x.noOverrun}${isoCounts(x.noOverrunBy)})`;
  declareChecks(row("holdout", "isolated, responses on, split ≥ 2M km², runs with half-loss: days first → last regional overrun (100k+; day 730 if never), median",
    okH ? h.on.median : null, okH ? hd(h.on) : naReg, "≥ 120 days", okH ? check(h.on.median, ">=", HOLDOUT_MIN) : NA,
    okH ? { n: h.on.n, ge120: h.on.ge120, never: h.on.never, neverBy: h.on.neverBy, allOverrun: h.on.allOverrun,
      censored: h.on.censored, noOverrun: h.on.noOverrun, byCountry: h.on.byCountry } : {}),
  [ck("median days first → last overrun", "real", okH ? h.on.median : null, ">=", HOLDOUT_MIN)]);
  {
    const usa = (x) => {
      const c = x && x.byCountry.USA;
      return c ? { median: c.median, n: c.n, censored: c.censored, noOverrun: c.noOverrun } : null;
    };
    const us = (c) => (!c ? "—" : c.n ? `${f1(c.median)} (n ${c.n})` : `none (${c.noOverrun} no overrun, ${c.censored} censored)`);
    const extra = okH ? { usa: { on: usa(h.on), off: usa(h.off) }, off: { median: h.off.median, n: h.off.n, ge120: h.off.ge120,
      never: h.off.never, allOverrun: h.off.allOverrun },
      on1M: { median: h.on1M.median, n: h.on1M.n }, off1M: { median: h.off1M.median, n: h.off1M.n },
      standing120: { on: h.on.standing120, off: h.off.standing120 }, byCountry: { on: h.on.byCountry, off: h.off.byCountry } } : {};
    row("holdoutDetail", "  responses off · split ≥ 1M km² on · off · the United States on · off · people standing at F1 + 120 d on · off",
      okH ? h.off.median : null,
      okH ? `off ${f1(h.off.median)} (n ${h.off.n}; ${h.off.ge120} ≥ 120; ${h.off.never} never overrun; all overrun ${f1(h.off.allOverrun.median)}) · ≥ 1M km² ${f1(h.on1M.median)} (n ${h.on1M.n}) · ${f1(h.off1M.median)} (n ${h.off1M.n}) · ` +
        `USA ${us(extra.usa.on)} · ${us(extra.usa.off)} · standing ${pctS(h.on.standing120.median)} · ${pctS(h.off.standing120.median)}` : naReg,
      "report", null, extra);
  }
  // 6. regions.world (report)
  {
    const w = m.world, short = { shambler: "Sha", sprinter: "Spr", lurker: "Lur", revenant: "Rev" };
    const one = (x) => (x.n ? `${f1(x.median)} (${x.ge120}/${x.n})` : "— (0)");
    row("world", "waves runs (§7 set), split ≥ 2M km² with half-loss: last-stand days, median (≥ 120/n), as played · long night",
      w ? w.pooledPlayed.median : null,
      w ? Object.entries(w.presets).map(([id, v]) => `${short[id] || id} ${one(v.played)} · ${one(v.night)}`).join("; ") : naReg,
      "report", null, w ? { presets: Object.fromEntries(Object.entries(w.presets).map(([id, v]) => [id,
        { played: { median: v.played.median, n: v.played.n, ge120: v.played.ge120 }, night: { median: v.night.median, n: v.night.n, ge120: v.night.ge120 } }])) } : {});
  }
  // 6b. regions.origins (report): contained · fell per preset, with regions / as one pool
  {
    const o = m.origins, short = { shambler: "Sha", sprinter: "Spr", lurker: "Lur", revenant: "Rev" };
    const p = (x) => (x ? `${Math.round(100 * x.contained)}·${Math.round(100 * x.fell)}` : "—");
    let big = null;
    if (o) for (const v of Object.values(o.origins)) for (const c of Object.values(v.presets)) {
      if (c.regions && c.onePool) big = Math.max(big ?? 0, Math.abs(c.regions.contained - c.onePool.contained), Math.abs(c.regions.fell - c.onePool.fell));
    }
    row("origins", `outbreaks from the biggest split countries, default region (named), seeds 1–${o ? o.seeds : "?"}: % contained · % fell, with regions / one pool (largest shift in the value)`,
      big == null ? null : rnd(big, 3),
      o ? Object.entries(o.origins).map(([iso, v]) => `${iso}${v.region ? ` (${v.region})` : ""}: ` +
        Object.entries(v.presets).map(([id, c]) => `${short[id] || id} ${p(c.regions)} / ${p(c.onePool)}`).join(", ")).join("; ") : naReg,
      "report", null, o ? { seeds: o.seeds, origins: o.origins } : {});
  }
  // 7. regions.data (data plumbing)
  {
    const d = m.data || {}, ok = av.regions && d.available;
    const db = d.debit;
    const good = ok && d.maxSumError < 0.5 && d.noWayIn.length === 0 && db && db.bitten < 0.5 && db.zombies < 0.5;
    declareChecks(row("data", "nR · split countries · max |Σ rPop0 − pop0| · regions with no way in · worst debit share, bitten · zombies",
      ok && db ? rnd(Math.max(db.bitten, db.zombies), 4) : null,
      ok ? `${d.nR} · ${d.splitCount} · ${fmt(d.maxSumError, 2)} · ${d.noWayIn.length}${d.noWayIn.length ? ` (${d.noWayIn.slice(0, 4).join(", ")})` : ""} · ` +
        (db ? `${fmt(db.bitten, 3)} (${db.nameBitten}) · ${fmt(db.zombies, 3)} (${db.nameZombies})` : "n/a (no world.rDebitMax)") : naReg,
      "data plumbing: 0 · 0 · both < 0.5", ok ? (good ? "PASS" : "FAIL") : NA),
    [ck("max |Σ rPop0 − pop0|", "real", ok ? d.maxSumError : null, "<", 0.5), ck("regions with no way in", "count", ok ? d.noWayIn.length : null, "=", 0, "item"),
      ck("worst debit share, bitten", "real", ok && db ? db.bitten : null, "<", 0.5), ck("worst debit share, zombies", "real", ok && db ? db.zombies : null, "<", 0.5)]);
  }
}

// ------------------------------------------------------------------ main entry
// Which metrics a run computes: `only` (any of ALL_METRICS) or the default METRICS, plus `heldout` when asked.
export function metricList({ only, heldout = false, pathogen = false } = {}) {
  const list = only && only.length ? ALL_METRICS.filter((m) => only.includes(m)) : [...METRICS];
  if (heldout && !list.includes("heldout")) list.push("heldout");
  return pathogen ? pathogenList(list) : list; // package 11: --pathogen (section 22)
}

// The held-out interlock (package 11; the header's THE HELD-OUT INTERLOCK): given the command line's options (parseArgs)
// and the environment, null when the run may go ahead, else the refusal's message. A run that computes no held-out row
// (no heldout or pathogenHeldout metric in its list, and no --ladder) is never refused. The message names what is missing
// and never echoes the environment's value.
export const HELD_OUT_AUTHORISATION = Object.freeze({ env: "ZED_HELDOUT_AUTHORISED", value: "package-11-step-8" });
export function heldOutInterlock(o, env = process.env) {
  const held = [...(o.ladder ? ["the ladder"] : []), ...metricList(o).filter((m) => HELD_OUT_METRICS.includes(m))];
  if (!held.length) return null;
  const flag = !!o.heldout, auth = !!env && env[HELD_OUT_AUTHORISATION.env] === HELD_OUT_AUTHORISATION.value;
  if (flag && auth) return null;
  const lacks = [...(flag ? [] : ["--heldout"]), ...(auth ? [] : [`${HELD_OUT_AUTHORISATION.env} set to the authorised value`])];
  return `realism: refused by the held-out interlock, before anything was read: this run would compute held-out rows (${held.join(", ")}) ` +
    `and lacks ${lacks.join(" and ")}; only package 11's single held-out measurement has both (docs/package-11-plan.md section 5.8; ` +
    "the header of tools/realism.mjs)";
}

// `near: false` leaves out the near-limit pass (no `checks`, no `near`); the statuses are the same either way (SPEC
// §7.4). The result carries, not enumerable (so not in its JSON), `_raw` = {want, metrics}: the metrics before the
// arrival summaries replace their arrays, from which rowsOf() rebuilds the rows (test H-9).
// `tailThreads` (default tailThreads(): 2 on a machine with 4 or more cores) is the number of worker threads that share
// the 72 tail runs with this thread; 0 runs them all in this thread. The results are the same either way.
export async function runRealism({ engine, zdata, seeds = 40, only, heldout = false, root = ROOT, log = () => {}, instrumentExtra = null, near = true,
  tailThreads: threads = tailThreads(), pathogen = false, heldOutRefs = null, pathogenHeldoutPresets = null } = {}) {
  const t0 = performance.now();
  const want = metricList({ only, heldout, pathogen });
  const refDir = resolve(root, "data/reference");
  // Held-out references are opened only when held-out rows are wanted (SPEC §7.5), and before anything else, so a
  // run under tools/heldout-guard.mjs fails at once. heldOutRefs, pathogenHeldoutPresets: tests only (section 22).
  const held = want.some((m) => HELD_OUT_METRICS.includes(m)) ? (heldOutRefs || loadHeldOut(refDir)) : null;
  const refs = loadReferences(refDir), bts = loadBts(refDir);
  const eng = await loadEngine({ engine, zdata, root });
  const ctx = context(eng);
  if (instrumentExtra) ctx.instrumentExtra = { ...instrumentExtra };
  // The defaults are the counts at --seeds 40; fewer seeds scale every metric down in proportion (quick runs).
  const cap = (k) => Math.max(1, Math.min(k, Math.round(k * seeds / 40)));
  const metrics = {}, timings = {};
  // The waves runs feed `waves`, `behaviour` and regions.world; they are made once (with history only when waves is
  // wanted, or regions on an engine with regions), and only for behaviour when the engine has sim.behaviour.
  let long = null;
  const longRunsOnce = () => (long ||= longRuns(ctx, cap(3), { waves: want.includes("waves"), regions: want.includes("regions") }));
  const runners = {
    covid: () => arrivalOrder(ctx, refs.covid, { origin: "CHN", month: 12, seeds, unit: ORIGIN_UNITS.covid }),
    h1n1: () => arrivalOrder(ctx, refs.h1n1, { origin: "MEX", month: 4, seeds, unit: ORIGIN_UNITS.h1n1 }),
    climate: () => climate(ctx, refs.climate),
    borders: () => borders(ctx, cap(16), cap(6), bts),
    flights: () => flights(ctx, cap(24)),
    detection: () => detection(ctx, cap(6)),
    personalities: () => personalities(ctx, cap(6)),
    demo: () => demo(ctx),
    perf: () => perf(ctx, cap(5), cap),
    tail: () => tail(ctx, cap(6)),
    waves: () => wavesOf(longRunsOnce(), cap(3), ctx.split.by),
    cordons: () => cordons(ctx, cap(6)),
    behaviour: () => (ctx.features.behaviour ? behaviourOf(ctx, longRunsOnce(), cap(3)) : behaviourOf(ctx, null, cap(3))),
    denial: () => denial(ctx, cap(6)),
    sea: () => seaRoutes(ctx, cap(6), cap(16)),
    islands: () => islands(ctx),
    micro: () => micro(ctx, refs.covid, seeds, cap(6)),
    observe: () => observe(ctx, refs, cap(20)),
    heldout: () => heldoutRows(ctx, held, seeds),
    regions: () => regionsMetric(ctx, longRunsOnce, cap(15)), official: () => officialMetric(ctx, cap(6)),
    knowledge: () => knowledgeMetric(ctx, cap(6)), // package 9: report only, not in the default list (section 21)
    pathogen: () => pathogenMetric(ctx, refs, seeds), // package 11, not in the default list (section 22)
    pathogenHeldout: () => pathogenHeldoutMetric(ctx, held, seeds, { synthetic: !!heldOutRefs, presets: pathogenHeldoutPresets }),
  };
  for (const k of want) {
    const t = performance.now();
    if (k === "tail") await prefetchTail(ctx, "sprinter", Array.from({ length: TAIL_SEEDS }, (_, i) => i + 1), threads);
    metrics[k] = runners[k]();
    timings[k] = Math.round(performance.now() - t);
    log(`${k} ${timings[k]} ms`);
  }
  const raw = { ...metrics };
  const rows = rowsOf(want, metrics, { near, warnings: ctx.warnings });
  for (const w of ctx.warnings) log(`warning: ${w}`);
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
  for (const k of ["pathogen", "pathogenHeldout"]) if (metrics[k]) metrics[k] = pathogenSummary(metrics[k]); // section 22
  const { ZSim, world, zdata: z } = eng;
  const hasher = await zdataHasher(root);
  const rel = (p) => { const r = relative(root, p); return r && !r.startsWith("..") ? r : p; };
  const res = {
    harness: "zed-atlas-realism", version: 4,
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
      heldOut: held ? (heldOutRefs ? ["synthetic in-memory reference (tests)"] : Object.values(HELD_OUT_FILES).map((f) => `data/reference/${f}`)) : null,
    },
    options: { seeds, only: want, heldout: want.some((m) => HELD_OUT_METRICS.includes(m)) },
    // SPEC §7.5: where each arrival-order instrument seeded its origin (region index within the country, or -1 r)
    instrumentOrigins: [...ctx.origins.values()].filter((o) => o.unit || o.r >= 0),
    warnings: [...ctx.warnings],
    runtimeMs: Math.round(performance.now() - t0), timings,
    rows,
    metrics,
  };
  Object.defineProperty(res, "_raw", { value: { want, metrics: raw }, enumerable: false });
  return res;
}

// The held-out ladder (SPEC §7.5): the COVID, H1N1 and held-out rows on three stages: the v5 baseline, this
// engine with {regions: false} and this engine as it is (the origin rule of §7.5). Stages "v5" and "regions off" must
// agree (identity: package 4 changes nothing without regions); `agree` records it.
export const LADDER_STAGES = Object.freeze([
  { name: "v5", ...BASELINE_V5, params: null },
  { name: "regions off", params: { regions: false } },
  { name: "+ regions", params: null },
]);
export async function runLadder({ seeds = 40, root = ROOT, log = () => {} } = {}) {
  const stages = [];
  let last = null;
  for (const s of LADDER_STAGES) {
    log(`stage "${s.name}"`);
    const res = await runRealism({ engine: s.engine, zdata: s.zdata, seeds, only: ["covid", "h1n1", "heldout"], root,
      instrumentExtra: s.params, log: (x) => log(`  ${x}`) });
    // simSeeds stay out of the ladder file (the per-seed arrays are in the realism-v<N>.json files)
    const rows = res.rows.map(({ simSeeds, ...r }) => r);
    stages.push({ name: s.name, params: s.params, engine: { sim: res.engine.sim, zdata: res.engine.zdata, zsimVersion: res.engine.zsimVersion,
      simSha256: res.engine.simSha256, zdataSha256: res.engine.zdataSha256, features: res.engine.features },
      instrumentOrigins: res.instrumentOrigins, rows });
    last = res;
  }
  const key = (r) => JSON.stringify([r.value, r.display, r.keys || null, r.sim || null]);
  const A = new Map(stages[0].rows.map((r) => [r.id, key(r)]));
  const diff = stages[1].rows.filter((r) => A.get(r.id) !== key(r)).map((r) => r.id);
  return {
    harness: "zed-atlas-realism-ladder", version: 2, options: { seeds, heldout: true },
    stages,
    agree: { stages: [stages[0].name, stages[1].name], ok: diff.length === 0, differing: diff },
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
// feature) are counted apart. `near` (package 5) counts the near-limit flags, which are never part of the other counts.
// `tally` (package 11): rows with their own pass count (tally "pathogen", section 22) are counted only by
// passCount(rows, "pathogen"), so the zombie counts never include them.
export function passCount(rows, tally = null) {
  rows = rows.filter((r) => (r.tally || null) === tally);
  const st = rows.filter(hasTarget), n = (f) => st.filter(f).length;
  return { pass: n((r) => r.status === "PASS"), warn: n((r) => r.status === "WARN"), fail: n((r) => r.status.startsWith("FAIL")),
    na: n((r) => r.status === NA), withTarget: st.length, heldOut: rows.filter((r) => r.heldOut).length,
    near: n((r) => !!(r.near && r.near.warn)) };
}
// The ids of the rows with a near-limit flag, in row order.
export const nearRows = (rows, tally = null) => rows.filter((r) => (r.tally || null) === tally && hasTarget(r) && r.near && r.near.warn).map((r) => r.id);
// A status cell: "PASS (WARN: near limit: …)" for a flagged row (SPEC §7.4).
const statusCell = (r) => (r.near && r.near.warn ? `${r.status} (WARN: near limit: ${r.near.text})` : r.status || "");

export function formatTable(res) {
  const vis = res.rows.filter((r) => !r.hidden);
  const wL = width(vis, (r) => r.label), wV = width(vis, (r) => r.display, 44), wT = width(vis, targetOf);
  const lines = [`Zed Atlas realism · ${describe(res.engine)} · seeds ${res.options.seeds} · ${(res.runtimeMs / 1000).toFixed(1)} s`];
  let last = null;
  for (const r of vis) {
    const m = r.metric !== last ? r.metric : "";
    last = r.metric;
    lines.push(`${pad(m, 13)} ${pad(r.label, wL)}  ${pad(r.display, wV)}  ${pad(targetOf(r), wT)}  ${statusCell(r)}`.trimEnd());
  }
  const c = passCount(res.rows), near = nearRows(res.rows);
  lines.push(`${c.pass} PASS, ${c.warn} WARN, ${c.fail} FAIL of ${c.withTarget - c.na} rows with a target` +
    (c.na ? `; ${c.na} n/a (the engine lacks the feature)` : "") +
    (c.heldOut ? `; ${c.heldOut} held-out rows (report only, never PASS or FAIL)` : ""));
  lines.push(`Near-limit WARN (passing rows within the margin of a bound; never a failure): ${near.length} row${near.length === 1 ? "" : "s"}` +
    (near.length ? `: ${near.join(", ")}` : ""));
  if (res.rows.some((r) => r.tally === "pathogen")) lines.push(pathogenCountLine(res.rows)); // package 11 (section 22)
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

// The paired Δρ of two arrival-order rows (SPEC §7.4): with the same countries, the two-stage bootstrap interval and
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
    // the near-limit flag on either side: "PASS → PASS (near)" (SPEC §7.4)
    const nr = (z) => (z && z.near && z.near.warn ? " (near)" : "");
    const st = [x && x.status && `${x.status}${nr(x)}`, y && y.status && `${y.status}${nr(y)}`];
    const label = mergeLabel(x && x.label, y && y.label);
    const ad = num ? arrivalDelta(x, y) : null;
    out.push({ metric: r.metric, label: r.hidden ? `  ${label}` : label, change: `${x ? x.display : "—"} → ${y ? y.display : "—"}`,
      delta: ad ? ad.text : d == null ? "" : d === 0 ? "=" : `${sign(d)}${fmt(d, Math.abs(d) >= 10 ? 1 : 3)}`, target: targetOf(r),
      status: st[0] || st[1] ? `${st[0] || "—"} → ${st[1] || "—"}` : "" });
  }
  const wL = width(out, (r) => r.label), wC = width(out, (r) => r.change, 40), wD = width(out, (r) => r.delta, 30), wT = width(out, (r) => r.target);
  const lines = [`before: ${describe(a.engine)} · seeds ${a.options.seeds}`, `after:  ${describe(b.engine)} · seeds ${b.options.seeds}`];
  if (heldout) lines.push("rows heldout.* are HELD-OUT (report only): never targeted, never tuned for (SPEC §7.5)");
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
    else if (a === "--baseline-v6") { o.engine = resolve(ROOT, BASELINE_V6.engine); o.zdata = resolve(ROOT, BASELINE_V6.zdata); }
    else if (a === "--baseline-v7") { o.engine = resolve(ROOT, BASELINE_V7.engine); o.zdata = resolve(ROOT, BASELINE_V7.zdata); }
    else if (a === "--baseline-v8") { o.engine = resolve(ROOT, BASELINE_V8.engine); o.zdata = resolve(ROOT, BASELINE_V8.zdata); }
    else if (a === "--seeds") o.seeds = Math.max(1, parseInt(v(), 10) || 40);
    else if (a === "--only") o.only = v().split(",").map((s) => s.trim()).filter(Boolean);
    else if (a === "--heldout") o.heldout = true;
    else if (a === "--pathogen") o.pathogen = true;
    else if (a === "--ladder") o.ladder = true;
    else if (a === "--json") o.json = v();
    else if (a === "--compare") { o.compare = [v(), v()]; }
    else if (a === "-h" || a === "--help") o.help = true;
    else throw new Error(`unknown argument ${a}`);
  }
  for (const m of o.only || []) if (!ALL_METRICS.includes(m)) throw new Error(`unknown metric ${m} (one of ${ALL_METRICS.join(", ")})`);
  return o;
}

// (not in a tail worker thread, which shares process.argv)
if (isMainThread && process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  let o;
  try { o = parseArgs(process.argv.slice(2)); } catch (err) { console.error(String(err.message)); process.exit(2); }
  if (o.help) {
    console.log(`node tools/realism.mjs [--engine sim.js] [--zdata zdata.json] [--baseline | --baseline-v3 | --baseline-v4 | --baseline-v5 | --baseline-v6 | --baseline-v7 | --baseline-v8]
                       [--seeds 40] [--only ${ALL_METRICS.join(",")}] [--heldout] [--pathogen] [--json out.json]
node tools/realism.mjs --ladder --heldout [--seeds 40] [--json tools/heldout-ladder.json]
node tools/realism.mjs --compare before.json after.json [--heldout]
  --baseline     the frozen pre-package-1 engine (${BASELINE.engine} + ${BASELINE.zdata})
  --baseline-v3  the engine as published after package 1 (${BASELINE_V3.engine} + ${BASELINE_V3.zdata})
  --baseline-v4  the engine as published after package 2 (${BASELINE_V4.engine} + ${BASELINE_V4.zdata})
  --baseline-v5  the engine as published after package 3 (${BASELINE_V5.engine} + ${BASELINE_V5.zdata})
  --baseline-v6  the engine as published after package 4 (${BASELINE_V6.engine} + ${BASELINE_V6.zdata})
  --baseline-v7  the engine as published after package 5 (${BASELINE_V7.engine} + ${BASELINE_V7.zdata})
  --baseline-v8  the engine as published after package 9 (${BASELINE_V8.engine} + ${BASELINE_V8.zdata}; written at its freeze)
  --heldout      also compute the HELD-OUT rows (SARS 2003, mpox 2022): report only, never targets (SPEC §7.5)
  --pathogen     also compute the pathogen-mode rows (package 11): the in-sample metric pathogen (COVID-19-like and 2009
                 H1N1-like presets on the arrival instrument; its own pass count), and with --heldout the pathogen
                 held-out rows (pathogenHeldout, SARS-like and mpox-like: HELD-OUT, report only)
  --ladder       COVID, H1N1 and held-out rows on three stages: v5, regions off, + regions
  default metrics: ${METRICS.join(", ")}
  outside the default list, with --only: heldout (HELD-OUT) and knowledge (package 9: the governments' own figures, report only)
  and, package 11, pathogen and pathogenHeldout (HELD-OUT)
  the held-out interlock (package 11): a run that would compute held-out rows (heldout, pathogenHeldout, --ladder) is
  refused, reading nothing, unless --heldout is given and ZED_HELDOUT_AUTHORISED holds the value that only package 11's
  single held-out measurement sets (the header of tools/realism.mjs)`);
    process.exit(0);
  }
  if (o.compare) {
    const [a, b] = o.compare.map((f) => JSON.parse(readFileSync(resolve(process.cwd(), f), "utf8")));
    console.log(compareResults(a, b, { heldout: !!o.heldout }));
    process.exit(0);
  }
  // the held-out interlock (the header), before anything is read: exit 2, as a bad command line
  const refusal = heldOutInterlock(o);
  if (refusal) { console.error(refusal); process.exit(2); }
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
    if (!o.engine && !/heldout-guard/.test(String(err && err.message))) console.error("(the current engine or tools/zdata.mjs failed; `--baseline-v5` runs the frozen one)");
    process.exit(1);
  }
  console.log(formatTable(res));
  if (o.json) {
    writeFileSync(resolve(process.cwd(), o.json), toJson(res));
    console.log(`wrote ${o.json}`);
  }
}

// ------------------------------------------------------------------ tail worker thread (prefetchTail)
if (!isMainThread && workerData && workerData.kind === TAIL_WORKER) {
  const { enginePath, zdata, root, preset, seeds } = workerData;
  const ZSim = createRequire(import.meta.url)(enginePath);
  const ctx = context({ ZSim, world: ZSim.createWorld(zdata), zdata, enginePath, root });
  for (const s of seeds) parentPort.postMessage({ s, rec: tailRunNow(ctx, preset, s) });
}

// ------------------------------------------------------------------ 20. official figures (package 6; report only)
// The `official` metric measures the fog-of-war observer, src/official.js (ZOfficial), against the truth it hides. Its
// runs and rows are pre-registered in docs/package-6-plan.md (section 7; the constants in its section 3.4, the
// publication rules in its section 3.5, the outcome day E in its section 3.9). Every row is report only: no target, no
// status, outside the pass count, so the 34 rows with a target are unchanged. The code sits at the end of this file so
// that the lines the citation ledger pins (tools/spec-cite-ledger.json) keep their numbers, and it is written as
// function declarations only: they are hoisted, so the CLI's top-level await reaches them before their lines run.
//
// Runs: each preset × the §7 set's patient zeros × seeds 1…cap(6) (120 runs at --seeds 40): createSim(world, P(id),
// seed, {history: false}), seedOutbreak(pz, 5), ZOfficial.observe(sim), then step(1) and obs.sample() to the outcome.
// "At the outcome" means day E: sim.endedAt.day under runOn, else sim.outcome.day (these runs have no runOn).
// The harness keeps its own truth, read from the engine after every step: victims V_i(t) = max(V_i(t−1), pop0_i −
// S_i − R_i), dead Dt_i(t) = max(Dt_i(t−1), C_i + X_i), active A_i = E1_i + E2_i + Z_i, the status, and down_i(t) =
// COLLAPSED, or FALLEN with the documented private sim._govDown[i] = 1. Terciles are over the inhabited countries'
// world.health and world.gov (the indices the observer reads), as `denial` cuts them: ≤ the 1/3 quantile is low,
// > the 2/3 quantile is high.
//
// official.invariants re-derives every country's publications from the plan's rules, (a) the first report, (d) a
// resumption, (c) a final report, (b) the weekly report on the days t with t mod CADENCE = off_i (off_i from the
// plan's hash of the seed, with a copy of the engine's one-line hash32), and their data days, and compares them with
// obs.reports(key); then it checks every day's obs.view(t) and obs.world against those reports and the truth. It counts
// the violations of I1 to I5 and I7 (I6 and I8, determinism and clones, are the unit tests' alone) and keeps the first
// examples. Reported cases are max(1, counted cases, reported dead) (the user's decision U1, plan section 0.2): every
// reported death is also a reported case, and a country's true dead can exceed its own victims (zombies and travellers
// from abroad die there too), so I3 bounds the reported cases by max(1, V(asOf), the reported dead), and humans left
// below by pop0 − that bound; the dead stay bounded by Dt on their own data day. An observer exception is not caught:
// it stops the harness. On an engine without state.announceDay (baseline-v2 to baseline-v4), or without
// src/official.js, every row is n/a.

// The observer module (UMD, loaded like sim.js), once per context; {missing} when the file is not there.
function officialModule(ctx) {
  if (ctx.officialModule !== undefined) return ctx.officialModule;
  const root = ctx.root || ROOT, p = resolve(root, "src/official.js");
  if (!existsSync(p)) return (ctx.officialModule = { missing: "no src/official.js" });
  const Z = createRequire(import.meta.url)(p);
  return (ctx.officialModule = { Z, file: relative(root, p), sha256: sha256(readFileSync(p)) });
}
// The engine's hash32, the same one line as src/sim.js's: the harness re-derives the weekday offsets with it.
function officialHash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}
// Type-7 quantile that keeps +Infinity (a ratio over a zero denominator) and drops null and NaN.
function officialQ(a, p) {
  const v = a.filter((x) => typeof x === "number" && !Number.isNaN(x)).sort((x, y) => (x === y ? 0 : x - y));
  if (!v.length) return NaN;
  const h = (v.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h), f = h - lo;
  if (f === 0 || v[lo] === v[hi]) return v[lo];
  if (v[hi] === Infinity) return Infinity;
  return v[lo] + f * (v[hi] - v[lo]);
}
// A number for the JSON: rounded, "inf" for +Infinity, null otherwise.
function officialJ(x, d = 4) { return Number.isFinite(x) ? rnd(x, d) : x === Infinity ? "inf" : null; }
// {median, q1, q3, n} of the numbers in `a` (n counts the values that entered, Infinity included).
function officialStat(a, d = 4) {
  const v = a.filter((x) => typeof x === "number" && !Number.isNaN(x));
  return { median: officialJ(officialQ(v, 0.5), d), q1: officialJ(officialQ(v, 0.25), d), q3: officialJ(officialQ(v, 0.75), d), n: v.length };
}
// Tercile cut points of an index over the inhabited countries: of(x) is 0 (≤ q1), 1 or 2 (> q2).
function officialTerciles(world, arr) {
  const v = [];
  for (let i = 0; i < world.n; i++) if (world.inhabited[i]) v.push(+arr[i] || 0);
  const q1 = quantile(v, 1 / 3), q2 = quantile(v, 2 / 3);
  return { q: [rnd(q1, 4), rnd(q2, 4)], of: (x) => (x <= q1 ? 0 : x > q2 ? 2 : 1) };
}
// The truth buffers, (T + 1)·n per series, reused across runs.
function officialScratch(ctx, T, n) {
  const need = (T + 1) * n;
  let s = ctx.officialScratch;
  if (!s || s.need < need) {
    s = ctx.officialScratch = { need, V: new Float64Array(need), Dt: new Float64Array(need), A: new Float64Array(need),
      stat: new Uint8Array(need), down: new Uint8Array(need), sumV: new Float64Array(T + 1), sumA: new Float64Array(T + 1),
      sumZ: new Float64Array(T + 1) };
  }
  return s;
}
// The invariants the harness counts (I6 and I8 are the unit tests' alone). A function, not a const: see the header.
function officialKeys() { return ["I1", "I2", "I3", "I4", "I5", "I7"]; }
// The violation counters shared by a metric's runs.
export function officialInvariants() {
  const z = () => Object.fromEntries(officialKeys().map((k) => [k, 0]));
  return { violations: z(), checks: z(), examples: [], approxRuns: 0 };
}

// One run (see the section header). aux = {hT, gT, inv}: the health and gov terciles and the violation counters.
// Returns the run's numbers for the rows; the violations go into aux.inv.
export function officialRun(ctx, Z, preset, pz, seed, aux) {
  const { ZSim, world, P } = ctx;
  const n = world.n, inh = world.inhabited, pop0 = world.pop0, pt = world.point, gov = world.gov, health = world.health;
  const ST = ZSim.STATUS, OS = Z.OSTATUS, K = Z.CONSTANTS, inv = aux.inv, ck = inv.checks;
  const COL = ST.COLLAPSED, FAL = ST.FALLEN;
  const sim = ZSim.createSim(world, P(preset), seed, { history: false });
  sim.seedOutbreak(pz, 5);
  const obs = Z.observe(sim);
  const T = sim.params.maxDays, { V, Dt, A, stat, down, sumV, sumA, sumZ } = officialScratch(ctx, T, n);
  // ---- the truth of the day just stepped (day 0: after the seeding)
  const truth = () => {
    const t = sim.day, st = sim.state, S = st.S, R = st.R, E1 = st.E1, E2 = st.E2, Zs = st.Z, C = st.C, X = st.X, s = st.status;
    const gd = sim._govDown instanceof Uint8Array ? sim._govDown : null;
    const o = t * n, p = o - n;
    let v0 = 0, a0 = 0, z0 = 0;
    for (let i = 0; i < n; i++) {
      const k = o + i, si = s[i];
      stat[k] = si;
      if (!inh[i]) { V[k] = 0; Dt[k] = 0; A[k] = 0; down[k] = 0; continue; }
      const v = pop0[i] - S[i] - (R ? R[i] : 0), d = C[i] + X[i], pv = t > 0 ? V[p + i] : 0, pd = t > 0 ? Dt[p + i] : 0;
      V[k] = v > pv ? v : pv; Dt[k] = d > pd ? d : pd;
      const a = E1[i] + E2[i] + Zs[i];
      A[k] = a;
      down[k] = si === COL || (si === FAL && gd !== null && gd[i] === 1) ? 1 : 0;
      v0 += V[k]; a0 += a; z0 += Zs[i];
    }
    sumV[t] = v0; sumA[t] = a0; sumZ[t] = z0;
  };
  truth();
  while (!sim.outcome) {
    if (!sim.step(1)) break;
    obs.sample();
    truth();
  }
  const E = sim.endedAt ? sim.endedAt.day : sim.outcome ? sim.outcome.day : sim.day;
  const st = sim.state, ann = st.announceDay, fallDay = st.fallDay, firstDay = st.firstDay, detectDay = st.detectDay;
  const where = `${preset}/${pz}/seed ${seed}`;
  const name = (i) => world.countries[i].iso3 || world.countries[i].key;
  const bad = (I, t, i, msg) => {
    inv.violations[I]++;
    if (inv.examples.length < 12) inv.examples.push(`${I} ${where}${t >= 0 ? `, day ${t}` : ""}${i >= 0 ? `, ${name(i)}` : ""}: ${msg}`);
  };
  if (obs.approx) inv.approxRuns++;
  const tol = (x) => 1e-9 * Math.max(1, Math.abs(x));
  // ---- 1. publications: the rules re-derived from the truth, against obs.reports(key) (I1, I2, I3, I4, I5)
  const CAD = K.CADENCE, base = officialHash32(sim.seed >>> 0, K.SALT), RULE = ["", "a", "d", "c", "b"];
  const logs = new Array(n).fill(null), everDown = new Uint8Array(n);
  let reports = 0;
  for (let i = 0; i < n; i++) {
    if (!inh[i]) continue;
    const L = obs.reports(world.countries[i].key), m = L.pub.length;
    logs[i] = L; reports += m;
    const lagC = Math.round(K.LAG_MIN + (K.LAG_MAX - K.LAG_MIN) * (1 - gov[i])), lagD = lagC + K.LAG_DEATH;
    const lg = Z.lagOf(world, i);
    ck.I5++;
    if (!lg || lg.cases !== lagC || lg.deaths !== lagD) bad("I5", -1, i, `lagOf ${JSON.stringify(lg)}, expected ${lagC}/${lagD}`);
    const off = officialHash32(base, i) % CAD, a0 = ann[i], fd = fallDay[i];
    let k = 0, prevDD = -1, prevDDd = -1;
    for (let t = 0; t <= E; t++) {
      const o = t * n + i, s = stat[o], dn = down[o];
      if (dn) everDown[i] = 1;
      const announced = a0 >= 0 && a0 <= t, frozen = s === FAL && fd >= 0 && fd < t, reporting = announced && !dn && !frozen;
      const type = !announced ? 0 : t === a0 ? 1 : t > 0 && down[o - n] === 1 && !dn && reporting ? 2
        : s === FAL && fd === t && !dn ? 3 : reporting && t % CAD === off ? 4 : 0;
      const has = k < m && L.pub[k] === t;
      if (!type) {
        const I = !announced ? "I1" : dn || frozen ? "I4" : "I5";
        ck[I]++;
        if (has) { bad(I, t, i, "a report no rule makes"); k++; }
      } else if (!has) {
        ck.I5++;
        bad("I5", t, i, `no report (${RULE[type]})`);
      } else {
        ck.I5++;
        const dd = type <= 2 ? t : Math.max(prevDD, t - lagC), ddD = type <= 2 ? t : Math.max(prevDDd, t - lagD), q = L.asOf[k];
        if (q !== dd) bad("I5", t, i, `report (${RULE[type]}) with asOf ${q}, expected ${dd}`);
        if (k > 0) {
          ck.I2 += 3;
          if (L.cases[k] < L.cases[k - 1]) bad("I2", t, i, `cases fell ${L.cases[k - 1]} → ${L.cases[k]}`);
          if (L.deaths[k] < L.deaths[k - 1]) bad("I2", t, i, `deaths fell ${L.deaths[k - 1]} → ${L.deaths[k]}`);
          if (q < L.asOf[k - 1]) bad("I2", t, i, `asOf fell ${L.asOf[k - 1]} → ${q}`);
        }
        if (q >= 0 && q <= t) {
          ck.I3 += 3;
          const vq = Math.max(1, V[q * n + i], L.deaths[k]), dq = Dt[ddD * n + i], aq = K.A_CAP * A[q * n + i];
          if (!(L.cases[k] <= vq + tol(vq))) bad("I3", t, i, `cases ${L.cases[k]} > max(1, V(${q}), deaths) = ${vq}`);
          if (!(L.deaths[k] <= dq + tol(dq))) bad("I3", t, i, `deaths ${L.deaths[k]} > Dt(${ddD}) = ${dq}`);
          if (!(L.active[k] <= aq + tol(aq))) bad("I3", t, i, `active ${L.active[k]} > A_CAP·A(${q}) = ${aq}`);
        }
        prevDD = q; prevDDd = ddD; k++;
        while (k < m && L.pub[k] === t) { ck.I5++; bad("I5", t, i, "a second report on one day"); k++; }
      }
    }
    if (k < m) { ck.I5++; bad("I5", L.pub[k], i, `${m - k} report(s) out of order or after the outcome`); }
  }
  // ---- 2. every day's view and world series (I1, I2, I3, I4, I7)
  const W = obs.world, W0 = world.W0, kp = new Int32Array(n).fill(-1);
  const close = (x, y) => Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
  let prevC = 0, prevD = 0, casesE = null, deathsE = null;
  for (let t = 0; t <= E; t++) {
    const v = obs.view(t);
    let sC = 0, sD = 0, sA = 0, nRep = 0, nNo = 0, nKF = 0, nKFR = 0;
    for (let i = 0; i < n; i++) {
      const vs = v.status[i];
      if (!inh[i]) { ck.I7++; if (vs !== OS.UNINHABITED) bad("I7", t, i, `status ${vs} for an uninhabited country`); continue; }
      const L = logs[i], m = L.pub.length;
      let k = kp[i];
      while (k + 1 < m && L.pub[k + 1] <= t) k++;
      kp[i] = k;
      const o = t * n + i, s = stat[o], dn = down[o], a0 = ann[i];
      const announced = a0 >= 0 && a0 <= t, frozen = s === FAL && fallDay[i] >= 0 && fallDay[i] < t;
      const c = v.cases[i], d = v.deaths[i], ac = v.active[i], h = v.humans[i];
      ck.I7 += 2;
      if (!(c >= 0 && d >= 0 && ac >= 0 && h >= 0 && Number.isFinite(c + d + ac + h))) bad("I7", t, i, `a value not finite or negative: ${c}, ${d}, ${ac}, ${h}`);
      if (announced && (s === ST.CLEAN || s === ST.HIDDEN)) bad("I7", t, i, `announced, and the engine's status is ${s}`);
      const want = !announced ? OS.NONE : s === COL ? OS.NODATA : s === FAL ? OS.FALLEN : s === ST.LOCKDOWN ? OS.LOCKDOWN
        : s === ST.CLEARED ? OS.CLEARED : s === ST.DETECTED ? OS.OUTBREAK : -1;
      const I = !announced ? "I1" : "I7";
      if (want >= 0) { ck[I]++; if (vs !== want) bad(I, t, i, `public status ${vs}, expected ${want}`); }
      if (k < 0) {
        ck[I]++;
        if (c !== 0 || d !== 0 || ac !== 0 || v.asOf[i] !== -1 || v.pub[i] !== -1) bad(I, t, i, "figures without a report");
      } else {
        const J = dn || frozen ? "I4" : "I7";
        ck[J]++;
        if (v.pub[i] !== L.pub[k] || v.asOf[i] !== L.asOf[k] || !close(c, L.cases[k]) || !close(d, L.deaths[k]) || !close(ac, L.active[k]))
          bad(J, t, i, `the view differs from the report of day ${L.pub[k]}`);
      }
      if (announced) {
        ck.I7++; ck.I3++;
        if (!close(h, Math.max(0, pop0[i] - c))) bad("I7", t, i, `humans ${h}, pop0 − cases ${pop0[i] - c}`);
        const q = v.asOf[i];
        if (q >= 0 && q <= t) { const lo = pop0[i] - Math.max(1, V[q * n + i], d); if (!(h >= lo - tol(pop0[i]))) bad("I3", t, i, `humans ${h} < pop0 − max(1, V(${q}), deaths) = ${lo}`); }
        if (!dn && !frozen) nRep++; else nNo++;
        if (s === FAL) { nKF++; if (!(pt && pt[i])) nKFR++; }
      }
      sC += c; sD += d; sA += ac;
    }
    ck.I7 += 8; ck.I2 += 2;
    const wc = W.cases[t], wd = W.deaths[t];
    if (!close(wc, sC)) bad("I7", t, -1, `world cases ${wc}, sum ${sC}`);
    if (!close(wd, sD)) bad("I7", t, -1, `world deaths ${wd}, sum ${sD}`);
    if (!close(W.active[t], sA)) bad("I7", t, -1, `world active ${W.active[t]}, sum ${sA}`);
    if (!close(W.humans[t], W0 - sC)) bad("I7", t, -1, `world humans ${W.humans[t]}, W0 − sum of cases ${W0 - sC}`);
    if (W.reporting[t] !== nRep) bad("I7", t, -1, `reporting ${W.reporting[t]}, counted ${nRep}`);
    if (W.noData[t] !== nNo) bad("I7", t, -1, `noData ${W.noData[t]}, counted ${nNo}`);
    if (W.knownFallen[t] !== nKF) bad("I7", t, -1, `knownFallen ${W.knownFallen[t]}, counted ${nKF}`);
    if (W.knownFallenRule[t] !== nKFR) bad("I7", t, -1, `knownFallenRule ${W.knownFallenRule[t]}, counted ${nKFR}`);
    if (wc < prevC) bad("I2", t, -1, `world cases fell ${prevC} → ${wc}`);
    if (wd < prevD) bad("I2", t, -1, `world deaths fell ${prevD} → ${wd}`);
    prevC = wc; prevD = wd;
    if (t === E) { casesE = Float64Array.from(v.cases); deathsE = Float64Array.from(v.deaths); }
  }
  // ---- 3. the rows' numbers
  const ratio = (a, b) => (b > 0 ? a / b : a > 0 ? Infinity : NaN);
  const asc = { outcome: W.cases[E] / sumV[E] };
  for (const d of [30, 60, 120]) asc[`d${d}`] = d <= E ? W.cases[d] / sumV[d] : null;
  const oE = E * n, cg = [[0, 0], [0, 0], [0, 0]], dg = { world: [0, 0], standing: [0, 0], terc: [[0, 0], [0, 0], [0, 0]] };
  const lags = [];
  let censored = 0;
  for (let i = 0; i < n; i++) {
    if (!inh[i]) continue;
    const vi = V[oE + i], di = Dt[oE + i];
    if (vi >= 100) { const g = cg[aux.hT.of(health[i])]; g[0] += vi; g[1] += casesE[i]; }
    dg.world[0] += di; dg.world[1] += deathsE[i];
    const g = dg.terc[aux.gT.of(gov[i])]; g[0] += di; g[1] += deathsE[i];
    if (ann[i] >= 0 && ann[i] <= E && !everDown[i] && stat[oE + i] !== FAL) { dg.standing[0] += di; dg.standing[1] += deathsE[i]; }
    const f0 = firstDay[i];
    if (f0 >= 0 && f0 <= E) { if (logs[i].pub.length) lags.push([aux.gT.of(gov[i]), logs[i].pub[0] - f0]); else censored++; }
  }
  // peaks: the true active peak (ΣA), the true zombie peak (the engine's, as the end card reports it), the reported one
  let tA = 0, tR = -1, mR = 0, tZ = 0;
  for (let t = 0; t <= E; t++) {
    if (sumA[t] > sumA[tA]) tA = t;
    if (sumZ[t] > sumZ[tZ]) tZ = t;
    if (W.active[t] > mR) { mR = W.active[t]; tR = t; }
  }
  const sum = sim.outcome && sim.outcome.summary;
  if (sum && Number.isInteger(sum.zombiesPeakDay) && sum.zombiesPeakDay >= 0 && sum.zombiesPeakDay <= E) tZ = sum.zombiesPeakDay;
  // no current figures on the true zombie peak day: reached and silent, or announced and down or frozen after a fall
  let reached = 0, silent = 0, dark = 0;
  for (let i = 0; i < n; i++) {
    if (!inh[i] || firstDay[i] < 0 || firstDay[i] > tZ) continue;
    reached++;
    if (!(ann[i] >= 0 && ann[i] <= tZ)) { silent++; continue; }
    const o = tZ * n + i;
    if (down[o] || (stat[o] === FAL && fallDay[i] >= 0 && fallDay[i] < tZ)) dark++;
  }
  // cover-ups: announceDay > detectDay; planned delays ≥ COVERUP_DAYS are the `coverup` dispatches
  const victims = [], first = [], planned = new Set();
  for (let i = 0; i < n; i++) {
    if (!inh[i] || !(ann[i] >= 0 && ann[i] <= E && detectDay[i] >= 0 && ann[i] > detectDay[i])) continue;
    victims.push(V[ann[i] * n + i]);
    first.push(logs[i].pub.length ? logs[i].cases[0] : NaN);
  }
  for (const e of sim.events) if (e.type === "coverup" && e.day <= E && e.key != null) planned.add(e.key);
  return { preset, pz, seed, E, outcome: sim.outcome ? sim.outcome.type : null, reports, asc,
    caseGap: cg.map(([a, b]) => ratio(a, b)),
    deathGap: { world: ratio(...dg.world), standing: ratio(...dg.standing), terc: dg.terc.map(([a, b]) => ratio(a, b)) },
    lags, censored, trail: tR >= 0 ? tR - tA : null, trailZ: tR >= 0 ? tR - tZ : null,
    noData: { day: tZ, reached, silent, dark, share: reached ? (silent + dark) / reached : NaN, silentShare: reached ? silent / reached : NaN },
    coverup: { n: victims.length, planned: planned.size, victims, first } };
}

// The metric: every run, then the per-preset summaries. opts (tests only): Z (an observer module to use instead of
// src/official.js), presets, patientZeros.
export function officialMetric(ctx, seedsPer, opts = {}) {
  const { ZSim, world, features: f } = ctx;
  const presets = opts.presets || Object.keys(ZSim.PRESETS), pzs = opts.patientZeros || PZ5;
  const out = { seedsPer, patientZeros: [...pzs], presets: null, presetOrder: [...presets], available: false };
  if (!f.announce) return { ...out, na: "n/a (engine has no announcements)" };
  const mod = opts.Z ? { Z: opts.Z, file: "(injected)", sha256: null } : officialModule(ctx);
  if (mod.missing) return { ...out, na: `n/a (${mod.missing})` };
  const Z = mod.Z;
  const aux = { hT: officialTerciles(world, world.health), gT: officialTerciles(world, world.gov), inv: officialInvariants() };
  const t0 = performance.now();
  const per = {};
  let runs = 0;
  for (const id of presets) {
    const rs = [];
    for (const pz of pzs) for (let s = 1; s <= seedsPer; s++) rs.push(officialRun(ctx, Z, id, pz, s, aux));
    per[id] = officialSummary(rs);
    runs += rs.length;
  }
  const v = aux.inv.violations;
  return { ...out, available: true, presets: per, runs, runsPerPreset: pzs.length * seedsPer,
    observer: { file: mod.file, sha256: mod.sha256, version: Z.VERSION ?? null, constants: Z.CONSTANTS ? { ...Z.CONSTANTS } : null },
    coverupDays: ZSim.CONSTANTS && Number.isFinite(ZSim.CONSTANTS.COVERUP_DAYS) ? ZSim.CONSTANTS.COVERUP_DAYS : null,
    terciles: { health: aux.hT.q, gov: aux.gT.q },
    invariants: { total: officialKeys().reduce((t, k) => t + v[k], 0), ...aux.inv },
    ms: Math.round(performance.now() - t0) };
}
function officialSummary(rs) {
  const S = officialStat, by = (f) => rs.map(f);
  const lagBy = [[], [], []];
  for (const r of rs) for (const [g, l] of r.lags) lagBy[g].push(l);
  const outcomes = {};
  for (const r of rs) outcomes[r.outcome] = (outcomes[r.outcome] || 0) + 1;
  const victims = rs.flatMap((r) => r.coverup.victims), first = rs.flatMap((r) => r.coverup.first);
  return {
    runs: rs.length, outcomes, outcomeDay: S(by((r) => r.E), 1), reports: rs.reduce((t, r) => t + r.reports, 0),
    ascertainment: { d30: S(by((r) => r.asc.d30)), d60: S(by((r) => r.asc.d60)), d120: S(by((r) => r.asc.d120)), outcome: S(by((r) => r.asc.outcome)) },
    caseGap: { low: S(by((r) => r.caseGap[0])), mid: S(by((r) => r.caseGap[1])), high: S(by((r) => r.caseGap[2])) },
    deathGap: { world: S(by((r) => r.deathGap.world)), standing: S(by((r) => r.deathGap.standing)),
      low: S(by((r) => r.deathGap.terc[0])), mid: S(by((r) => r.deathGap.terc[1])), high: S(by((r) => r.deathGap.terc[2])) },
    lag: { low: S(lagBy[0], 1), mid: S(lagBy[1], 1), high: S(lagBy[2], 1), all: S(lagBy.flat(), 1),
      censored: rs.reduce((t, r) => t + r.censored, 0), peakTrail: S(by((r) => r.trail), 1), peakTrailZombies: S(by((r) => r.trailZ), 1) },
    noData: { share: S(by((r) => r.noData.share)), silent: S(by((r) => r.noData.silentShare)), peakDay: S(by((r) => r.noData.day), 1) },
    coverup: { perRun: S(by((r) => r.coverup.n), 1), planned: S(by((r) => r.coverup.planned), 1), countries: victims.length,
      victims: S(victims, 0), firstReport: S(first, 0), shown: S(victims.map((x, k) => (x > 0 ? first[k] / x : NaN))) },
  };
}

// The seven rows (report only: target "report only", status null).
function officialRows(m) {
  const R = [];
  const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  const row = (id, label, value, display, extra = {}) =>
    R.push({ id: `official.${id}`, metric: "official", label, value: num(value), display, target: "report only", status: null, ...extra });
  const runsTxt = `${m.runsPerPreset ?? (m.patientZeros || PZ5).length * m.seedsPer} runs per strain (§7 set, ${seedsN(m.seedsPer)} per patient zero)`;
  const ids = m.presetOrder || [], Name = (id) => `${id[0].toUpperCase()}${id.slice(1)}`;
  const P = (id) => m.presets[id];
  const pc = (x) => (x === "inf" ? "∞" : pctS(x));
  const rt = (x) => (x === "inf" ? "∞" : typeof x !== "number" ? "n/a" : x >= 100 ? String(Math.round(x)) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
  const dy = (x) => (typeof x === "number" ? fmt(x, 1) : "n/a");
  const pp = (x) => (typeof x === "number" ? Math.round(x).toLocaleString("en-US") : "n/a");
  const each = (f) => ids.map((id) => `${Name(id)} ${f(P(id))}`).join("; ");
  const first = (f) => (m.available && ids.length ? f(P(ids[0])) : null);
  const na = m.available ? null : m.na;
  const labels = {
    ascertainment: `World reported / true cases (Σcases / ΣV) on days 30 · 60 · 120 · at the outcome, median [IQR] of ${runsTxt}; ` +
      "benchmark COVID-19: about 1.9% (Q3 2020) → about 9.5% (Q3 2021)",
    caseGap: "True / reported cases at the outcome (ΣV / Σcases over countries with V ≥ 100) by healthIndex tercile, low · mid · high, " +
      "median of runs; benchmark COVID-19 Q3 2021: high-income Americas 1.8, African region 176.7; Ebola 1.5–2.5",
    deathGap: "True / reported dead at the outcome (ΣDt / Σdeaths): all countries (standing countries: announced, never down, not " +
      "fallen; diagnostic) · by govIndex tercile, low · mid · high, median of runs; benchmark COVID-19, all countries: 2.74 (WHO), " +
      "3.07 (IHME); India about 10",
    lag: "Days from a country's first true case to its first report by govIndex tercile, low · mid · high (median over the reached " +
      "countries that reported by the outcome) · days the reported world-active peak trails the true one (median of runs); " +
      "benchmark outbreak start to public communication: 32 days (1996–2014)",
    noData: "Reached countries with no current figures on the day of the true world zombie peak: silent, down or frozen after a fall " +
      "(of them silent), median of runs",
    coverup: `Cover-ups per run, announceDay > detectDay (of them a planned delay ≥ ${m.coverupDays ?? "COVERUP_DAYS"} days), median · ` +
      "median true victims at the announcement against the first report; benchmark Beijing SARS 2003: 37 shown against 339",
    invariants: "Invariant violations I1–I5 and I7 over every run (data plumbing, expected 0; the unit tests enforce it)",
  };
  const cell = (s, runs) => (!s || s.n === 0 ? "ended" : `${pc(s.median)} [${pc(s.q1)}–${pc(s.q3)}]${s.n < runs ? ` (n=${s.n})` : ""}`);
  row("ascertainment", labels.ascertainment, first((p) => p.ascertainment.outcome.median),
    na || each((p) => ["d30", "d60", "d120", "outcome"].map((d) => cell(p.ascertainment[d], p.runs)).join(" · ")));
  row("caseGap", labels.caseGap, first((p) => p.caseGap.low.median),
    na || each((p) => ["low", "mid", "high"].map((g) => rt(p.caseGap[g].median)).join(" · ")));
  row("deathGap", labels.deathGap, first((p) => p.deathGap.world.median),
    na || each((p) => `${rt(p.deathGap.world.median)} (standing ${rt(p.deathGap.standing.median)}) · ` +
      ["low", "mid", "high"].map((g) => rt(p.deathGap[g].median)).join(" · ")));
  row("lag", labels.lag, first((p) => p.lag.low.median),
    na || each((p) => `${["low", "mid", "high"].map((g) => dy(p.lag[g].median)).join(" · ")} d · peak ` +
      `${typeof p.lag.peakTrail.median === "number" && p.lag.peakTrail.median > 0 ? "+" : ""}${dy(p.lag.peakTrail.median)} d`));
  row("noData", labels.noData, first((p) => p.noData.share.median),
    na || each((p) => `${pc(p.noData.share.median)} (silent ${pc(p.noData.silent.median)})`));
  row("coverup", labels.coverup, first((p) => p.coverup.perRun.median),
    na || each((p) => `${dy(p.coverup.perRun.median)} (${dy(p.coverup.planned.median)}) · ${pp(p.coverup.victims.median)} vs ${pp(p.coverup.firstReport.median)}`));
  const iv = m.available ? m.invariants : null;
  row("invariants", labels.invariants, iv ? iv.total : null,
    na || `${iv.total} in ${officialKeys().reduce((t, k) => t + iv.checks[k], 0).toLocaleString("en-US")} checks over ${m.runs} runs ` +
      `(${officialKeys().map((k) => `${k} ${iv.violations[k]}`).join(" · ")})${iv.approxRuns ? `; ${iv.approxRuns} runs with gap fills` : ""}`,
    iv ? { violations: iv.violations, checked: iv.checks, examples: iv.examples } : {}); // `checked`, not `checks` (the near-limit field)
  return R;
}

// ------------------------------------------------------------------ 21. the governments' own figures (package 9; report only)
// The `knowledge` metric reports what package 9 changed: with the hidden `ownFigures` hook on (the default), a government
// orders martial law when its own count of active cases per head of census population passes LOCK_Z, and the count is
// made by the published figures' rules from its detection day (SPEC §2.13). Its runs and rows are pre-registered in
// docs/package-9-plan.md section 5.4. Every row is report only: no target, no status, outside the pass count. It is not
// in the default list (METRICS, whose members test/realism.test.mjs pins): ALL_METRICS holds it after heldout, so it
// runs only with --only knowledge. Like section 20, the code sits at the end of the file and is written as function
// declarations only.
//
// Runs: each preset × the §7 set's patient zeros × seeds 1…cap(6) (30 runs per preset at --seeds 40), each run once with
// the option on and once off: createSim(world, P(id, {ownFigures}), seed, {history: false}), seedOutbreak(pz, 5), then
// step(1) to the outcome. After every step the harness reads sim._lockAt (the private martial-law schedule, set on the
// day of the order to that day + lockLag, reset to -1 when the country clears): a country's order day is the day its
// _lockAt turns from -1 to a day. The rest is public: state.detectDay and state.announceDay, and the events.
// Per preset, pooled over the preset's runs:
//  - knowledge.delay: the median and 90th percentile (type 7) of the days from a country's detectDay (its first
//    detection, never reset) to its first martial-law order, option on (off). Each delay is measured within its own run:
//    calendar days are never compared between on and off runs, which diverge. An order counts even if its declaration
//    never came (the outcome, a collapse or a fall came first); the JSON also gives the days to the first declaration
//    (the `lockdown` event) and the number of first orders never declared.
//  - knowledge.forced: the share of martial-law declarations (`lockdown` events) that forced the announcement (a
//    `detected` event whose data.forced is "lockdown": the government was still denying), option on (off).
//  - knowledge.coverup: with the option on, the share of the countries announced by the outcome that had detected
//    earlier (announceDay > detectDay): the countries whose government's count differs from the fog view (plan §3.6).
//    The JSON also gives the share with the option off.
// The JSON's `basis` counts the `lockdown` events that carry data.basis (the report martial law was ordered on): every
// declaration with the option on, none with it off. On an engine without announcements, without the ownFigures hook
// (tools/baseline-v7/ and older) or without sim._lockAt, every row is n/a.

// One run: the first order day of every country, the declarations, and the announced countries.
export function knowledgeRun(ctx, preset, pz, seed, on) {
  const { ZSim, world, P } = ctx;
  const n = world.n, inh = world.inhabited;
  const sim = ZSim.createSim(world, P(preset, { ownFigures: on }), seed, { history: false });
  sim.seedOutbreak(pz, 5);
  const order = new Int32Array(n).fill(-1), prev = new Int32Array(n).fill(-1);
  let orders = 0;
  while (!sim.outcome) {
    if (!sim.step(1)) break;
    const la = sim._lockAt, day = sim.day;
    for (let i = 0; i < n; i++) {
      const a = la[i];
      if (a >= 0 && prev[i] < 0) { orders++; if (order[i] < 0) order[i] = day; }
      prev[i] = a;
    }
  }
  const E = sim.endedAt ? sim.endedAt.day : sim.outcome ? sim.outcome.day : sim.day;
  const st = sim.state, det = st.detectDay, ann = st.announceDay;
  const declDay = new Int32Array(n).fill(-1);
  let declarations = 0, forced = 0, basis = 0;
  for (const e of sim.events) {
    if (e.key == null || e.day > E) continue;
    if (e.type === "lockdown") {
      declarations++;
      if (e.data && e.data.basis) basis++;
      const i = world.indexOf(e.key);
      if (declDay[i] < 0) declDay[i] = e.day;
    } else if (e.type === "detected" && e.data && e.data.forced === "lockdown") forced++;
  }
  const delays = [], declared = [];
  let undeclared = 0, announced = 0, coverups = 0;
  for (let i = 0; i < n; i++) {
    if (!inh[i]) continue;
    if (order[i] >= 0) { delays.push(order[i] - det[i]); if (declDay[i] < 0) undeclared++; }
    if (declDay[i] >= 0) declared.push(declDay[i] - det[i]);
    if (ann[i] >= 0 && ann[i] <= E) { announced++; if (det[i] >= 0 && ann[i] > det[i]) coverups++; }
  }
  return { preset, pz, seed, on, E, outcome: sim.outcome ? sim.outcome.type : null, orders, delays, declared, undeclared,
    declarations, forced, basis, announced, coverups };
}

// The metric: every run, then the per-preset summaries. opts (tests only): presets, patientZeros.
export function knowledgeMetric(ctx, seedsPer, opts = {}) {
  const { ZSim, world, features: f } = ctx;
  const presets = opts.presets || Object.keys(ZSim.PRESETS), pzs = opts.patientZeros || PZ5;
  const out = { seedsPer, patientZeros: [...pzs], presets: null, presetOrder: [...presets], available: false };
  if (!f.announce) return { ...out, na: "n/a (engine has no announcements)" };
  if (!("ownFigures" in ZSim.DEFAULT_PARAMS)) return { ...out, na: "n/a (engine has no ownFigures hook)" };
  const probe = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS }, 1, { history: false });
  if (!(probe._lockAt instanceof Int16Array || probe._lockAt instanceof Int32Array) || probe._lockAt.length !== world.n)
    return { ...out, na: "n/a (engine has no sim._lockAt)" };
  const t0 = performance.now();
  const per = {};
  for (const id of presets) {
    const side = (on) => {
      const rs = [];
      for (const pz of pzs) for (let s = 1; s <= seedsPer; s++) rs.push(knowledgeRun(ctx, id, pz, s, on));
      return knowledgeSummary(rs);
    };
    per[id] = { on: side(true), off: side(false) };
  }
  return { ...out, available: true, presets: per, runsPerPreset: pzs.length * seedsPer, runs: 2 * presets.length * pzs.length * seedsPer,
    ms: Math.round(performance.now() - t0) };
}
function knowledgeSummary(rs) {
  const sum = (k) => rs.reduce((t, r) => t + r[k], 0), all = (k) => rs.flatMap((r) => r[k]);
  const stat = (a) => ({ median: a.length ? rnd(quantile(a, 0.5), 1) : null, p90: a.length ? rnd(quantile(a, 0.9), 1) : null, n: a.length,
    min: a.length ? a.reduce((x, y) => (y < x ? y : x)) : null });
  const share = (a, b) => (b > 0 ? rnd(a / b, 4) : null);
  const outcomes = {};
  for (const r of rs) outcomes[r.outcome] = (outcomes[r.outcome] || 0) + 1;
  const decl = sum("declarations"), fo = sum("forced"), an = sum("announced"), co = sum("coverups");
  return {
    runs: rs.length, outcomes, outcomeDay: rnd(median(rs.map((r) => r.E)), 1), orders: sum("orders"),
    delay: stat(all("delays")), declared: { ...stat(all("declared")), undeclared: sum("undeclared") },
    forced: { forced: fo, declarations: decl, share: share(fo, decl) }, basis: sum("basis"),
    coverup: { coverups: co, announced: an, share: share(co, an) },
  };
}

// The three rows (report only: target "report only", status null).
function knowledgeRows(m) {
  const R = [];
  const num = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
  const row = (id, label, value, display) =>
    R.push({ id: `knowledge.${id}`, metric: "knowledge", label, value: num(value), display, target: "report only", status: null });
  const runsTxt = `${m.runsPerPreset ?? (m.patientZeros || PZ5).length * m.seedsPer} runs per strain and side (§7 set, ${seedsN(m.seedsPer)} per patient zero)`;
  const ids = m.presetOrder || [], Name = (id) => `${id[0].toUpperCase()}${id.slice(1)}`;
  const P = (id) => m.presets[id];
  const each = (f) => ids.map((id) => `${Name(id)} ${f(P(id))}`).join("; ");
  const first = (f) => (m.available && ids.length ? f(P(ids[0])) : null);
  const na = m.available ? null : m.na;
  const dy = (x) => (typeof x === "number" ? fmt(x, 1) : "n/a");
  const sh = (x) => (typeof x === "number" ? pctS(x) : "n/a");
  const delay = (d) => `${dy(d.median)} · ${dy(d.p90)}, n=${d.n}`;
  row("delay", `Days from detection to the martial-law order (each country's first; sim._lockAt), median · 90th percentile, ${runsTxt}: ` +
    "ownFigures on (off)", first((p) => p.on.delay.median),
  na || each((p) => `${delay(p.on.delay)} (${delay(p.off.delay)})`));
  row("forced", "Martial-law declarations that forced the announcement (the government was denying): ownFigures on (off)",
    first((p) => p.on.forced.share),
    na || each((p) => `${sh(p.on.forced.share)} of ${p.on.forced.declarations} (${sh(p.off.forced.share)} of ${p.off.forced.declarations})`));
  row("coverup", "Announced countries that had detected earlier (announceDay > detectDay): the government's count differs from the fog " +
    "view, ownFigures on", first((p) => p.on.coverup.share),
  na || each((p) => `${sh(p.on.coverup.share)} (${p.on.coverup.coverups} of ${p.on.coverup.announced})`));
  return R;
}

// ------------------------------------------------------------------ 22. pathogen mode (package 11; report rows and its own pass line)
// Two metrics measure the engine's pathogen mode (ZSim.PATHOGEN, SPEC §2.14) with the arrival instrument of section
// "1-2", changing nothing but the strain (docs/package-11-plan.md §5.5, §5.7, §5.8). Neither is in the default list
// (METRICS, whose members test/realism.test.mjs pins). Every row carries tally "pathogen": passCount(rows) and nearRows(rows)
// leave them out, so the 34 rows with a target and the zombie counts are unchanged, and passCount(rows, "pathogen") gives
// their own count (plan J23).
//  - `pathogen` (--only pathogen, or --pathogen), in-sample, plan §5.5. COVID-19 with the COVID-19-like preset (China,
//    December, the region holding ORIGIN_UNITS.covid) and H1N1 with the 2009 H1N1-like preset (Mexico, April, the region
//    holding ORIGIN_UNITS.h1n1); everything else is the zombie instrument's: the t0s, 20 seeded, 450 days, seeds 1…N,
//    responses off, Lax travel, the map and full sets, the fold, the exclusions, never reached = day 451, the bootstraps
//    (B = 2000). Rows pathogen.<covid|h1n1>.*:
//      map, full     ρ with its 90% country bootstrap, the distance and airport-size baselines, and Δρ against the
//                    airport-size baseline with its paired 90% country bootstrap;
//      deltaZombie   the paired Δρ, preset − zombie instrument, on the same countries (bootstrapDelta), "no measurable
//                    change" when its interval holds 0, on both sets;
//      originSkill   ρ from the true origin − the median ρ from the control origins Brazil, India, Nigeria, Germany and
//                    Japan (the §7 set, each seeded in its default region; a control that is the row's origin is
//                    dropped), each control scored with itself and the true origin removed from the set;
//      timing        the median over the scored countries of (simulated mean day − real day), and the ratio of the
//                    interquartile spans (simulated / real);
//      firstReport   secondary: responses on at the orders level PATHOGEN.ordersFor(preset) (COVID-19-like Late, H1N1-like
//                    Never; plan §5.1), every other lever the zombie instrument's responses-on setting and ownFigures at
//                    its default, to day 450 or the outcome, src/official.js sampling every day; a country's day is its
//                    first official report (never = day 451); ρ against the real dates;
//      ni            the verdict (J23): the 90% lower bound of deltaZombie ≥ −0.05 on the map set and on the full set;
//      rho70         ρ ≥ 0.70 on both sets, near-limit flagged; a miss while ni passes is a limit of the inherited
//                    network, never a reason for a change.
//  - `pathogenHeldout`, HELD-OUT (plan §5.7, §5.8): pathogen.heldout.{sarsMap, sarsFull, sarsHK, mpoxMap, mpoxFull,
//    mpoxNGA}, the zombie held-out rows' sets, origins, months, t0s and exclusions (heldoutRows) with the SARS-like and
//    mpox-like presets, each followed by its deltaZombie, originSkill, timing and firstReport sub-rows (orders SARS-like On
//    the count, mpox-like Never), and pathogen.rep.sars (plan §5.6: true infections per reported case and true deaths per
//    reported death at the end of the SARS-like firstReport runs). Each is "HELD-OUT (report only)": heldOut: true, no
//    target, no status, outside every pass count, with a display string. They run only with --heldout and --pathogen
//    together (the single measurement, plan §5.8) or --only pathogenHeldout; the references are then opened before
//    anything else, so a run under tools/heldout-guard.mjs fails at once. Before the measurement this code runs only on a
//    synthetic in-memory reference (runRealism's heldOutRefs; plan H7) with in-sample presets in place of the held-out ones
//    (pathogenHeldoutPresets; EF-18: no SARS-like or mpox-like world run before the measurement): the one without the
//    other throws, and a synthetic run refuses the SARS-like and mpox-like presets. A reference is synthetic when it is
//    passed in memory or when either one carries the `synthetic` marker (files under the held-out names in a scratch
//    root). Its labels then begin "[synthetic reference]".
// On an engine without ZSim.PATHOGEN (tools/baseline-v8/ and older) every row is n/a and nothing runs. Like sections 20
// and 21 the code sits at the end of the file and is written as function declarations only.

// --pathogen (metricList): the in-sample metric, and with held-out rows (--heldout) the pathogen held-out rows.
function pathogenList(list) {
  if (!list.includes("pathogen")) list.push("pathogen");
  if (list.includes("heldout") && !list.includes("pathogenHeldout")) list.push("pathogenHeldout");
  return list;
}
// The control origins of originSkill: the SPEC §7 test set (PZ5: Brazil, India, Nigeria, Germany, Japan), as iso3.
function pgControls(ctx) {
  return PZ5.map((k) => { const i = ctx.world.indexOf(k); return i >= 0 ? ctx.world.countries[i].iso3 : null; }).filter(Boolean);
}
function pgOrderLabel(ctx, level) {
  const m = ctx.ZSim.PATHOGEN.PARAM_META.find((x) => x.key === "orders");
  return m && m.labels && m.labels[level] != null ? m.labels[level] : `level ${level}`;
}
// A disease: a PATHOGEN preset id, or (tests only) an object holding the nine disease keys. {id (presetOf), label, params}.
function pgDisease(ctx, d) {
  const PG = ctx.ZSim.PATHOGEN;
  if (typeof d === "string") {
    const p = PG.PRESETS[d];
    if (!p) throw new Error(`realism: no pathogen preset ${d}`);
    return { id: d, label: p.label, params: { ...p.params } };
  }
  if (!d || typeof d !== "object") throw new Error("realism: a pathogen disease is a preset id or an object of its disease keys");
  const params = {};
  for (const m of PG.PARAM_META) if (m.group === "disease") params[m.key] = d[m.key];
  const id = PG.presetOf(params);
  return { id, label: id === "custom" ? "custom disease" : PG.PRESETS[id].label, params };
}

// The instrument with a pathogen preset: section "1-2"'s instrument with the disease's parameters in place of EPI_STRAIN
// (PATHOGEN.DEFAULT_PARAMS + the disease + responses off, Lax, the month, 450 days, ctx.instrumentExtra), seeded with 20
// in the origin by the origin rule (originRegion, unit) or, with {deflt: true}, in the engine's default region (the
// controls of originSkill); a run stops once every inhabited country is reached. {report: true}: responses on at
// PATHOGEN.ordersFor(params), to day 450 or the outcome, src/official.js sampling every day; it returns per seed each
// country's first official report day (-1: none) and the world's truth and published totals on the last day. Cached
// per context. Returns {first, rep, tot, preset (presetOf of the run's params), orders}, or null without the origin.
function pgInstrument(ctx, { disease, origin, month, seeds, unit = null, deflt = false, report = false }) {
  const { ZSim, world, isoKey } = ctx, PG = ZSim.PATHOGEN;
  const extra = ctx.instrumentExtra || {};
  const o = deflt ? null : originRegion(ctx, origin, unit, { regions: extra.regions !== false });
  const key = `pg|${JSON.stringify(disease.params)}|${origin}|${month}|${seeds}|${report}|${deflt ? "default" : o.r}|${JSON.stringify(extra)}`;
  return cached(ctx, key, () => {
    const pzKey = isoKey.get(origin), pz = pzKey == null ? -1 : world.indexOf(pzKey);
    if (pz < 0 || !world.inhabited[pz]) return null;
    const params = { ...PG.DEFAULT_PARAMS, ...disease.params, responses: report, travelPolicy: 0, startMonth: month, maxDays: EPI_DAYS, ...extra };
    if (report) params.orders = PG.ordersFor(params).level;
    const Z = report ? officialModule(ctx).Z : null;
    const n = world.n, inh = world.inhabited, pop0 = world.pop0;
    let inhabitedCount = 0;
    for (let i = 0; i < n; i++) if (inh[i]) inhabitedCount++;
    const first = [], rep = [], tot = [];
    for (let s = 1; s <= seeds; s++) {
      const sim = ZSim.createSim(world, params, s, { history: false });
      if (deflt) sim.seedOutbreak(pzKey, EPI_SEED_COUNT); else seedOrigin(sim, pzKey, EPI_SEED_COUNT, o);
      const obs = Z ? Z.observe(sim) : null;
      const fd = sim.state.firstDay;
      while (!sim.outcome && sim.day < EPI_DAYS) {
        if (!sim.step()) break;
        if (obs) { obs.sample(); continue; }
        let reached = 0;
        for (let i = 0; i < n; i++) if (fd[i] >= 0) reached++;
        if (reached >= inhabitedCount) break; // every first day is known
      }
      first.push(Array.from(fd));
      if (obs) {
        const fr = new Array(n).fill(-1);
        for (let i = 0; i < n; i++) if (inh[i]) { const L = obs.reports(world.countries[i].key); if (L.pub.length) fr[i] = L.pub[0]; }
        rep.push(fr);
        const st = sim.state, t = sim.day, W = obs.world;
        let infected = 0, dead = 0;
        for (let i = 0; i < n; i++) if (inh[i]) { infected += pop0[i] - st.S[i] - (st.R ? st.R[i] : 0); dead += st.C[i] + st.X[i]; }
        tot.push({ day: t, infected, dead, cases: W.cases[t], deaths: W.deaths[t] });
      }
    }
    return { first, rep: report ? rep : null, tot: report ? tot : null, preset: PG.presetOf(params), orders: report ? params.orders : null };
  });
}

// The airport-size baseline of a scored set, as scoreArrival ranks it (bigger first).
function pgPax(ctx, S) {
  return S.members.map((m) => -m.reduce((t, iso) => t + (+ctx.world.countries[ctx.idxOfIso(iso)].airPaxM || 0), 0));
}
// The paired 90% country bootstrap of ρ(a, real) − ρ(b, real): B resamples of the countries with replacement drawn with
// mulberry32(seed) (index floor(u·n), the same for both), resamples where either ρ is undefined dropped; the 5th and 95th
// percentiles.
function pgPairBoot(a, b, real, B = 2000, seed = 1) {
  const n = real.length, rng = mulberry32(seed), out = [];
  if (n < 3 || a.length !== n || b.length !== n) return [NaN, NaN];
  const xa = new Array(n), xb = new Array(n), y = new Array(n);
  for (let k = 0; k < B; k++) {
    for (let i = 0; i < n; i++) { const j = Math.floor(rng() * n); xa[i] = a[j]; xb[i] = b[j]; y[i] = real[j]; }
    const ra = spearman(xa, y), rb = spearman(xb, y);
    if (Number.isFinite(ra) && Number.isFinite(rb)) out.push(ra - rb);
  }
  return [quantile(out, 0.05), quantile(out, 0.95)];
}

// One reference row (ref with its origin and t0; the origin's month and unit; exclusions) on the given sets: the runs,
// then per set the score and the sub-rows' numbers. Returns {na} when the engine lacks the origin.
function pgArrival(ctx, { ref, disease, origin, month, unit = null, seeds, sets, exclude = [] }) {
  const runs = pgInstrument(ctx, { disease, origin, month, seeds, unit });
  if (!runs) return { na: `n/a (the engine has no ${origin} to seed)` };
  const zruns = instrument(ctx, { origin, month, seeds, unit }); // the zombie row's own runs (cached: the same runs)
  const controls = pgControls(ctx).filter((c) => c !== origin);
  const cruns = controls.map((c) => [c, pgInstrument(ctx, { disease, origin: c, month, seeds, deflt: true })]);
  const mod = ctx.features.announce ? officialModule(ctx) : { missing: "engine has no announcements" };
  const rruns = mod.missing ? null : pgInstrument(ctx, { disease, origin, month, seeds, unit, report: true });
  const runPresets = [...new Set([runs, rruns, ...cruns.map((c) => c[1])].filter(Boolean).map((r) => r.preset))];
  const out = { preset: disease.id, label: disease.label, origin, month, unit, seeds, exclude: [...exclude], controls, runPresets,
    orders: rruns ? rruns.orders : null, ordersLabel: rruns ? pgOrderLabel(ctx, rruns.orders) : null,
    firstReportNa: mod.missing ? `n/a (${mod.missing})` : null, sets: {} };
  for (const set of sets) {
    const P = scoreArrival(ctx, runs.first, ref, { set, exclude });
    const pax = pgPax(ctx, P);
    const s = { score: P, deltaPax: { d: P.rho - P.rhoPax, ci90: pgPairBoot(P.sim, pax, P.real) } };
    if (zruns) {
      const Zs = scoreArrival(ctx, zruns, ref, { set, exclude, ci: false });
      if (Zs.keys.join() !== P.keys.join()) throw new Error(`realism: pathogen and zombie rows score different countries (${set})`);
      const c = bootstrapDelta({ simSeeds: Zs.simSeeds, real: Zs.real }, { simSeeds: P.simSeeds, real: P.real });
      s.deltaZombie = { zombieRho: Zs.rho, d: P.rho - Zs.rho, ci90: c, measurable: c[0] > 0 || c[1] < 0 };
    } else s.deltaZombie = { na: `n/a (the engine has no ${origin} to seed)` };
    const ctl = cruns.map(([iso, r]) => {
      if (!r) return { iso3: iso, na: true };
      const C = scoreArrival(ctx, r.first, ref, { set, exclude: [...exclude, iso], ci: false });
      return { iso3: iso, rho: C.rho, n: C.n };
    });
    const cr = ctl.filter((c) => !c.na && Number.isFinite(c.rho)).map((c) => c.rho);
    s.originSkill = { trueRho: P.rho, controls: ctl, median: median(cr), skill: P.rho - median(cr), k: cr.length };
    const iq = (v) => quantile(v, 0.75) - quantile(v, 0.25);
    const iqS = iq(P.sim), iqR = iq(P.real);
    s.timing = { median: median(P.sim.map((x, k) => x - P.real[k])), iqrSim: iqS, iqrReal: iqR, ratio: iqR > 0 ? iqS / iqR : NaN, n: P.n };
    if (rruns) {
      const F = scoreArrival(ctx, rruns.rep, ref, { set, exclude, ci: false });
      const reported = mean(F.simSeeds.map((row) => row.filter((d) => d < CENS).length / Math.max(1, row.length)));
      s.firstReport = { rho: F.rho, ci90: bootstrapRho(F.sim, F.real), n: F.n, reported };
    } else s.firstReport = { na: out.firstReportNa };
    out.sets[set] = s;
  }
  return out;
}

// The in-sample metric (plan §5.5).
export function pathogenMetric(ctx, refs, seeds) {
  const out = { seeds, available: false };
  if (!ctx.ZSim.PATHOGEN) return { ...out, na: "n/a (engine has no pathogen mode)" };
  for (const [d, ref, origin, month, unit] of [["covid", refs.covid, "CHN", 12, ORIGIN_UNITS.covid], ["h1n1", refs.h1n1, "MEX", 4, ORIGIN_UNITS.h1n1]]) {
    out[d] = pgArrival(ctx, { ref, disease: pgDisease(ctx, d), origin, month, unit, seeds, sets: ["map", "full"] });
    out[d].fullSameAsMap = !out[d].na && sameSet(out[d].sets.map.score, out[d].sets.full.score);
  }
  return { ...out, available: true };
}

// The held-out metric (plan §5.7, §5.8). opts (tests only): synthetic (held is runRealism's heldOutRefs) and presets
// ({sars, mpox}: preset ids or disease objects run in place of the SARS-like and mpox-like presets). A reference is also
// synthetic when either one carries the `synthetic` marker, however it arrived (in memory, or from files under the
// held-out names in another root): the refusals below go by what the reference is, not by how it was passed (R-H).
export function pathogenHeldoutMetric(ctx, held, seeds, { synthetic = false, presets = null } = {}) {
  synthetic = !!synthetic || !!(held && ((held.sars && held.sars.synthetic) || (held.mpox && held.mpox.synthetic)));
  if (synthetic && !presets) throw new Error("realism: a synthetic held-out reference needs pathogenHeldoutPresets (plan EF-18: no SARS-like or mpox-like world run before the measurement)");
  if (presets && !synthetic) throw new Error("realism: pathogenHeldoutPresets is for a synthetic held-out reference only (the measurement runs the registered presets, plan §5.8)");
  const out = { seeds, synthetic, available: false };
  if (!ctx.ZSim.PATHOGEN) return { ...out, na: "n/a (engine has no pathogen mode)" };
  const dis = { sars: pgDisease(ctx, presets ? presets.sars : "sars"), mpox: pgDisease(ctx, presets ? presets.mpox : "mpox") };
  if (synthetic && [dis.sars.id, dis.mpox.id].some((id) => id === "sars" || id === "mpox")) {
    throw new Error("realism: a synthetic held-out run takes no SARS-like or mpox-like preset (plan EF-18)");
  }
  out.presets = { sars: dis.sars.id, mpox: dis.mpox.id };
  out.presetLabels = { sars: dis.sars.label, mpox: dis.mpox.label };
  // as heldoutRows: a variant's origin, t0, month and exclusions; the documented unit for SARS from its own origin only
  const one = (name, vid, set) => {
    const ref = held[name], v = vid ? ref.variants.find((x) => x.id === vid) : null;
    const r = v ? { ...ref, origin: v.origin, t0: v.t0 } : ref;
    const unit = !v && name === "sars" ? ORIGIN_UNITS.sars : null;
    return pgArrival(ctx, { ref: r, disease: dis[name], origin: r.origin, month: v ? v.month : ref.month, unit, seeds, sets: [set],
      exclude: v && v.exclude ? v.exclude : [] });
  };
  out.rows = { sarsMap: one("sars", null, "map"), sarsFull: one("sars", null, "full"), sarsHK: one("sars", "hk", "full"),
    mpoxMap: one("mpox", null, "map"), mpoxFull: one("mpox", null, "full"), mpoxNGA: one("mpox", "nga", "full") };
  const sm = out.rows.sarsMap, sf = out.rows.sarsFull, mm = out.rows.mpoxMap, mf = out.rows.mpoxFull;
  out.sarsFullSameAsMap = !sm.na && !sf.na && sameSet(sm.sets.map.score, sf.sets.full.score);
  out.mpoxFullSameAsMap = !mm.na && !mf.na && sameSet(mm.sets.map.score, mf.sets.full.score);
  // plan §5.6's SARS reporting row, from the SARS-like firstReport runs from the reference's own origin (cached)
  out.repSars = { na: sm.na || sm.firstReportNa || null };
  if (!out.repSars.na) {
    const R = pgInstrument(ctx, { disease: dis.sars, origin: held.sars.origin, month: held.sars.month, seeds, unit: ORIGIN_UNITS.sars, report: true });
    const q = (a) => ({ median: quantile(a, 0.5), q1: quantile(a, 0.25), q3: quantile(a, 0.75), n: a.filter(Number.isFinite).length });
    const ratio = (a, b) => (b > 0 ? a / b : NaN);
    out.repSars = { orders: R.orders, ordersLabel: pgOrderLabel(ctx, R.orders), runs: R.tot.length,
      perCase: q(R.tot.map((t) => ratio(t.infected, t.cases))), perDeath: q(R.tot.map((t) => ratio(t.dead, t.deaths))),
      infected: median(R.tot.map((t) => t.infected)), cases: median(R.tot.map((t) => t.cases)) };
  }
  out.runPresets = [...new Set(Object.values(out.rows).flatMap((a) => a.runPresets || []))];
  return { ...out, available: true };
}

// The rows of both metrics.
function pathogenRows(key, m) {
  const R = [], heldOutRows = key === "pathogenHeldout";
  const sg = (x) => (x > 0 ? "+" : "");
  const dci = (c) => (c && Number.isFinite(c[0]) ? `[${sg(c[0])}${fmt(c[0])}, ${sg(c[1])}${fmt(c[1])}]` : "[n/a]");
  const dz = (z) => (!z || z.na ? (z && z.na) || "n/a" : `${sg(z.d)}${fmt(z.d)} ${dci(z.ci90)} ${z.measurable ? "change" : "no measurable change"}`);
  const skill = (o) => `${sg(o.skill)}${fmt(o.skill)} (ρ ${fmt(o.trueRho)} − median ${fmt(o.median)} of ${o.k}: ` +
    `${o.controls.map((c) => `${c.iso3} ${c.na ? "n/a" : fmt(c.rho)}`).join(" · ")})`;
  const timing = (t) => `${sg(t.median)}${fmt(t.median, 1)} d · span ratio ${fmt(t.ratio, 2)} (${fmt(t.iqrSim, 1)} d / ${fmt(t.iqrReal, 1)} d)`;
  const report = (f) => (f.na ? f.na : `ρ ${fmt(f.rho)} ${ci(f.ci90)} n=${f.n}, ${pct(f.reported)} reported`);
  const main = (s, same) => `${same ? "= map set: " : ""}ρ ${fmt(s.score.rho)} ${ci(s.score.ci90)} n=${s.score.n} · distance ` +
    `${fmt(s.score.rhoDist)} · airport size ${fmt(s.score.rhoPax)} · Δ airport ${sg(s.deltaPax.d)}${fmt(s.deltaPax.d)} ${dci(s.deltaPax.ci90)}`;
  const r4 = (x) => rnd(x, 4), ci4 = (c) => (c ? c.map(r4) : null);
  const zf = (z) => (z.na ? { na: z.na } : { zombieRho: r4(z.zombieRho), d: r4(z.d), ci90: ci4(z.ci90), measurable: z.measurable });
  const kf = (o) => ({ trueRho: r4(o.trueRho), median: r4(o.median), skill: r4(o.skill), controls: o.controls.map((c) => (c.na ? c : { ...c, rho: r4(c.rho) })) });
  const tf = (t) => ({ median: rnd(t.median, 2), iqrSim: rnd(t.iqrSim, 2), iqrReal: rnd(t.iqrReal, 2), ratio: r4(t.ratio), n: t.n });
  const ff = (f) => (f.na ? { na: f.na } : { rho: r4(f.rho), ci90: ci4(f.ci90), n: f.n, reported: r4(f.reported) });
  const mainFields = (a, s) => ({ preset: a.preset, ...arrivalFields(s.score), deltaPax: { d: r4(s.deltaPax.d), ci90: ci4(s.deltaPax.ci90) } });
  const na = m.na || null;
  if (!heldOutRows) {
    const row = (id, label, value, display, target, status, extra = {}) => {
      const r = { id: `pathogen.${id}`, metric: key, label, value: value ?? null, display, target, status, tally: "pathogen", ...extra };
      R.push(r);
      return r;
    };
    for (const d of ["covid", "h1n1"]) {
      const a = na ? null : m[d], bad = na || (a && a.na) || null;
      const M = bad ? null : a.sets.map, F = bad ? null : a.sets.full;
      const head = bad ? `${d === "covid" ? "COVID-19" : "2009 H1N1"} preset` : `${a.label} preset from ${a.origin}, ${MONTHS[a.month - 1]}`;
      row(`${d}.map`, `${head}, responses off: ρ arrival order, ensemble mean day (n=${M ? M.score.n : "n/a"}, ${seedsN(m.seeds)}): map set [90% country bootstrap]`,
        M && rnd(M.score.rho), bad || main(M, false), "report", null, M ? mainFields(a, M) : {});
      row(`${d}.full`, "  full set: every reference country the engine has, unfolded", F && rnd(F.score.rho),
        bad || main(F, a.fullSameAsMap), "report", null, F ? mainFields(a, F) : {});
      row(`${d}.deltaZombie`, "  paired Δρ, preset − zombie instrument, same countries [90% two-stage bootstrap]: map · full",
        M && !M.deltaZombie.na ? rnd(M.deltaZombie.d) : null, bad || `map ${dz(M.deltaZombie)} · full ${dz(F.deltaZombie)}`, "report", null,
        M ? { map: zf(M.deltaZombie), full: zf(F.deltaZombie) } : {});
      row(`${d}.originSkill`, "  origin skill: ρ from the true origin − median ρ from Brazil, India, Nigeria, Germany, Japan (default regions; " +
        "each control and the origin unscored): map · full", M && rnd(M.originSkill.skill), bad || `map ${skill(M.originSkill)} · full ${skill(F.originSkill)}`,
        "report", null, M ? { map: kf(M.originSkill), full: kf(F.originSkill) } : {});
      row(`${d}.timing`, "  timing: median (simulated mean day − real day) · interquartile span ratio, simulated / real: map · full",
        M && rnd(M.timing.median, 1), bad || `map ${timing(M.timing)} · full ${timing(F.timing)}`, "report", null,
        M ? { map: tf(M.timing), full: tf(F.timing) } : {});
      row(`${d}.firstReport`, `  first official report (secondary: responses on, orders ${a && !bad ? a.ordersLabel || "n/a" : "n/a"}, src/official.js): ρ, map · full`,
        M && !M.firstReport.na ? rnd(M.firstReport.rho) : null, bad || `map ${report(M.firstReport)} · full ${report(F.firstReport)}`, "report", null,
        M ? { orders: a.orders, map: ff(M.firstReport), full: ff(F.firstReport) } : {});
      // the pass line (J23), its own count (tally "pathogen")
      const lo = (s) => (s && !s.deltaZombie.na ? s.deltaZombie.ci90[0] : NaN);
      const loM = lo(M), loF = lo(F), niOk = Number.isFinite(loM) && Number.isFinite(loF) && loM >= -0.05 && loF >= -0.05;
      const ni = declareChecks(row(`${d}.ni`, "non-inferiority (J23): 90% lower bound of the paired Δρ (preset − zombie instrument) ≥ −0.05, map and full sets",
        bad ? null : rnd(Math.min(loM, loF)), bad || `map ${fmt(loM)} · full ${fmt(loF)}`, "≥ −0.05 on both sets",
        bad ? NA : niOk ? "PASS" : "FAIL"), [ck("90% lower bound of Δρ, map set", "rho", bad ? null : r4(loM), ">=", -0.05),
        ck("90% lower bound of Δρ, full set", "rho", bad ? null : r4(loF), ">=", -0.05)]);
      const rM = M ? M.score.rho : NaN, rF = F ? F.score.rho : NaN, rhoOk = rM >= 0.70 && rF >= 0.70;
      const r70 = row(`${d}.rho70`, "ρ ≥ 0.70 on the map and full sets (J23: near-limit flagged; a miss while non-inferiority holds is a limit of the inherited network)",
        bad ? null : rnd(Math.min(rM, rF)), bad || `map ${fmt(rM)} · full ${fmt(rF)}`, "≥ 0.70 on both sets", bad ? NA : rhoOk ? "PASS" : "FAIL",
        !bad && !rhoOk && ni.status === "PASS" ? { note: "a limit of the inherited network (J23): non-inferiority holds; never a reason for any change" } : {});
      declareChecks(r70, [ck("ρ, map set", "rho", bad ? null : rnd(rM, 3), ">=", 0.70), ck("ρ, full set", "rho", bad ? null : rnd(rF, 3), ">=", 0.70)]);
    }
    return R;
  }
  // HELD OUT (plan §5.7, §5.8): no target, no status, outside every pass count; heldOut: true
  const pre = m.synthetic ? "[synthetic reference] " : "";
  const hrow = (id, label, value, display, extra = {}) => R.push({ id: `pathogen.${id}`, metric: key, label: `${pre}${label}`, value: value ?? null,
    display, status: null, heldOut: true, tally: "pathogen", ...extra });
  for (const id of Object.keys(HELD_LABELS)) {
    const a = na ? null : m.rows[id], bad = na || (a && a.na) || null, s = bad ? null : a.sets[id.endsWith("Map") ? "map" : "full"];
    const same = (id === "sarsFull" && m.sarsFullSameAsMap) || (id === "mpoxFull" && m.mpoxFullSameAsMap);
    hrow(`heldout.${id}`, `${a && !bad ? a.label : id.startsWith("sars") ? "SARS-like" : "mpox-like"} preset · ${HELD_LABELS[id]}`,
      s && rnd(s.score.rho), bad || main(s, same), s ? mainFields(a, s) : {});
    hrow(`heldout.${id}.deltaZombie`, "  paired Δρ, preset − zombie instrument, same countries [90% two-stage bootstrap]",
      s && !s.deltaZombie.na ? rnd(s.deltaZombie.d) : null, bad || dz(s.deltaZombie), s ? zf(s.deltaZombie) : {});
    hrow(`heldout.${id}.originSkill`, `  origin skill: ρ from the true origin − median ρ from the §7 set's countries other than the origin (default regions)`,
      s && rnd(s.originSkill.skill), bad || skill(s.originSkill), s ? kf(s.originSkill) : {});
    hrow(`heldout.${id}.timing`, "  timing: median (simulated mean day − real day) · interquartile span ratio, simulated / real",
      s && rnd(s.timing.median, 1), bad || timing(s.timing), s ? tf(s.timing) : {});
    hrow(`heldout.${id}.firstReport`, `  first official report (secondary: responses on, orders ${a && !bad ? a.ordersLabel || "n/a" : "n/a"}, src/official.js): ρ`,
      s && !s.firstReport.na ? rnd(s.firstReport.rho) : null, bad || report(s.firstReport), s ? { orders: a.orders, ...ff(s.firstReport) } : {});
  }
  const rp = na ? { na } : m.repSars, rbad = rp.na || null;
  const qd = (x) => `${fmt(x.median, 2)} [${fmt(x.q1, 2)}–${fmt(x.q3, 2)}]`;
  hrow("rep.sars", `${m.presetLabels ? m.presetLabels.sars : "SARS-like"} preset from the SARS 2003 origin, responses on ` +
    `(orders ${rbad ? "n/a" : rp.ordersLabel}), src/official.js: true infections per reported case · true deaths per reported death on the last day, ` +
    "median [quartiles] over seeds (plan §5.6)", rbad ? null : rnd(rp.perCase.median, 2),
  rbad || `${qd(rp.perCase)} infections per reported case · ${qd(rp.perDeath)} deaths per reported death (${rp.runs} runs)`,
  rbad ? {} : { orders: rp.orders, perCase: Object.fromEntries(Object.entries(rp.perCase).map(([k, v]) => [k, r4(v)])),
    perDeath: Object.fromEntries(Object.entries(rp.perDeath).map(([k, v]) => [k, r4(v)])) });
  return R;
}

// The JSON's metric summaries (the arrays live in the rows).
function pathogenSummary(m) {
  if (!m || m.na) return m;
  const r4 = (x) => rnd(x, 4), ci4 = (c) => (c ? c.map(r4) : null);
  const set = (s) => ({ score: scoreSummary(s.score), deltaPax: { d: r4(s.deltaPax.d), ci90: ci4(s.deltaPax.ci90) },
    deltaZombie: s.deltaZombie.na ? s.deltaZombie : { zombieRho: r4(s.deltaZombie.zombieRho), d: r4(s.deltaZombie.d), ci90: ci4(s.deltaZombie.ci90), measurable: s.deltaZombie.measurable },
    originSkill: { trueRho: r4(s.originSkill.trueRho), median: r4(s.originSkill.median), skill: r4(s.originSkill.skill), k: s.originSkill.k,
      controls: s.originSkill.controls.map((c) => (c.na ? c : { ...c, rho: r4(c.rho) })) },
    timing: Object.fromEntries(Object.entries(s.timing).map(([k, v]) => [k, k === "n" ? v : r4(v)])),
    firstReport: s.firstReport.na ? s.firstReport : { rho: r4(s.firstReport.rho), ci90: ci4(s.firstReport.ci90), n: s.firstReport.n, reported: r4(s.firstReport.reported) } });
  const arr = (a) => (!a || a.na ? a : { ...a, sets: Object.fromEntries(Object.entries(a.sets).map(([k, s]) => [k, set(s)])) });
  const out = { ...m };
  for (const d of ["covid", "h1n1"]) if (out[d]) out[d] = arr(out[d]);
  if (out.rows) out.rows = Object.fromEntries(Object.entries(out.rows).map(([k, a]) => [k, arr(a)]));
  if (out.repSars && !out.repSars.na) {
    const q = (x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, r4(v)]));
    out.repSars = { ...out.repSars, perCase: q(out.repSars.perCase), perDeath: q(out.repSars.perDeath) };
  }
  return out;
}
// The table's line for the pathogen rows: their own pass count (plan J23).
function pathogenCountLine(rows) {
  const c = passCount(rows, "pathogen"), near = nearRows(rows, "pathogen");
  return `Pathogen mode, its own pass count (plan J23): ${c.pass} PASS, ${c.warn} WARN, ${c.fail} FAIL of ${c.withTarget - c.na} rows with a target` +
    (c.na ? `; ${c.na} n/a (the engine lacks the feature)` : "") +
    (c.heldOut ? `; ${c.heldOut} held-out rows (report only, never PASS or FAIL)` : "") +
    `; near-limit WARN: ${near.length ? near.join(", ") : "none"}`;
}
