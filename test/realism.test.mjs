// Cheap structural checks for the realism harness (tools/realism.mjs). The full harness run is `npm run realism`.
// Package 3 adds D-6 (held-out hygiene), D-7 (references) and D-8 (harness) of SPEC §7.1; package 4 adds H-1 to H-7 of
// SPEC §7.1 (H-1 in D-6b, H-4 in D-8e, H-5 in D-6c); package 5 adds H-9 (the near-limit rule, SPEC §7.1, and the
// 72-seed shape of tail.brazil, §7.4) and H-10 (tools/baseline-v7/, SPEC-HISTORY §13.6.1). The tests that touch the held-out rows
// assert structure and agreement only and never print a held-out value (SPEC §7.5); the computations they make are
// logged in the references' exposure log ("Test suite (npm test)").
//
// The two long child runs (D-6b's default-list run under the guard, H-9's 2-seed default run) start when the file
// loads, when their test is selected (--test-name-pattern / --test-skip-pattern), so they overlap with the in-process
// tests instead of adding to the file's time; each test awaits its own run (starting it then if it was not started).
// An `after` hook kills any child still running and removes D-6b's scratch folder.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { runRealism, loadReferences, loadBts, btsRatio, compareResults, formatTable, spearman, waveStats, parseArgs,
  METRICS, HELD_OUT_METRICS, ALL_METRICS, BASELINE, BASELINE_V3, BASELINE_V4, BASELINE_V5, BASELINE_V6, bootstrapRho, bootstrapDelta, mulberry32,
  quantile, arrivalSet, scoreArrival, loadHeldOut, dataHashes, loadEngine, metricList, passCount, runLadder, EPI_STRAIN,
  DATA_FILES, ORIGIN_UNITS, TIMING_TARGET, SPLIT_RULE, LADDER_STAGES, REGIONS_FILE, timingStats, holdoutStats, holdoutOne,
  theilSen, olsSlope, olsSplit, bootstrapStat, countryValue, splitInfo, originRegion, context, BASELINE_V7, NEAR_KIND, NEAR_THRESHOLD,
  NEAR_EXEMPT, nearOf, nearMargin, applyNear, declareChecks, shareBound, nearRows, TAIL_SEEDS, survivorMode, survivorStats,
  SURVIVOR_MODES, BASELINE_V8 } from "../tools/realism.mjs";
import { foldDates, SARS_TABLE, MPOX_ENDEMIC } from "../tools/heldout-refs.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const iso3 = new Set(JSON.parse(readFileSync(resolve(root, "data/countries.json"), "utf8")).map((c) => c.iso3));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const PACKAGE1 = ["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf"];
const PACKAGE2 = ["tail", "waves", "cordons", "behaviour"];
const PACKAGE3 = ["denial", "sea", "islands", "micro", "observe"];
const PACKAGE4 = ["regions"], PACKAGE6 = ["official"]; // package 6: the report-only official metric (H-11 at the end)
const PRESETS = ["shambler", "sprinter", "lurker", "revenant"];

test("reference files load, carry provenance and cover enough countries", () => {
  const ref = loadReferences();
  for (const [name, r] of Object.entries(ref)) {
    for (const k of ["source", "licence", "url"]) assert.ok(typeof r[k] === "string" && r[k].length > 10, `${name}.${k}`);
  }
  for (const [name, r, min] of [["covid", ref.covid, 120], ["h1n1", ref.h1n1, 60]]) {
    const keys = Object.keys(r.dates);
    assert.ok(keys.length >= min, `${name}: ${keys.length} countries (want >= ${min})`);
    assert.ok(keys.every((k) => iso3.has(k)), `${name}: every key is a model iso3`);
    assert.ok(keys.every((k) => isDate(r.dates[k])), `${name}: every value is a date`);
    assert.ok(r.dates[r.origin], `${name}: origin ${r.origin} has a date`);
  }
  const c = ref.climate;
  assert.equal(c.pairs.length, 12);
  for (const p of c.pairs) {
    assert.ok(c.countries[p.iso] && c.countries[p.iso].monthly.length === 12, `climate ${p.iso}`);
    assert.equal(p.ref, c.countries[p.iso].monthly[p.month - 1]);
  }
  for (const k of ["RUS", "CAN"]) assert.ok(c.countries[k].annual > 0, `${k} population-weighted annual mean is above 0 °C`);
});

// Builder B's file (SPEC-HISTORY §10.12, B → H); this test fails until it lands.
test("the BTS border-crossing reference loads, names its source and licence, and gives a 2024 ratio of 3.9-4.0", () => {
  const bts = loadBts();
  assert.ok(bts, "data/reference/bts-border-crossings.json is missing or not JSON");
  assert.match(bts.source, /Bureau of Transportation Statistics/);
  assert.match(bts.licence, /public domain/i);
  for (const k of ["url", "query", "unit"]) assert.ok(typeof bts[k] === "string" && bts[k].length > 10, k);
  assert.ok(Array.isArray(bts.measures) && bts.measures.length === 4, "measures");
  const y = bts.years["2024"];
  assert.ok(y && y.MEX > 0 && y.CAN > 0 && y.days === 366, "years.2024 has MEX, CAN and days");
  const r = btsRatio(bts, "2024");
  assert.ok(r >= 3.9 && r <= 4.0, `2024 Mexico : Canada ${r}`);
});

test("spearman handles ties and perfect orders", () => {
  assert.equal(spearman([1, 2, 3, 4], [10, 20, 30, 40]), 1);
  assert.equal(spearman([1, 2, 3, 4], [4, 3, 2, 1]), -1);
  assert.ok(Math.abs(spearman([1, 1, 2, 3], [1, 2, 3, 4]) - 0.9487) < 1e-3);
});

test("waveStats: two humps are a wave, a shoulder is not, T truncates, width counts days at half the peak", () => {
  const T = 300, pop0 = 1e7; // thr = max(1000, 1e-4·pop0) = 1000
  const hump = (d, at, peak, sd) => peak * Math.exp(-(((d - at) / sd) ** 2) / 2);
  const series = (f) => Array.from({ length: T + 1 }, (_, d) => f(d));
  const two = series((d) => hump(d, 60, 1e5, 10) + hump(d, 180, 4e4, 10));
  let w = waveStats(two, T, pop0);
  assert.equal(w.epidemic, true);
  assert.equal(w.wave, true, "two humps with a deep trough");
  // the second hump comes after T: no wave
  assert.equal(waveStats(two, 120, pop0).wave, false, "T = 120 cuts off the second hump");
  // one hump with a shoulder at 60% of the peak: no trough under half the smaller hump
  const shoulder = series((d) => hump(d, 60, 1e5, 10) + (d > 60 ? 6e4 * Math.exp(-(d - 60) / 400) : 0));
  w = waveStats(shoulder, T, pop0);
  assert.equal(w.epidemic, true);
  assert.equal(w.wave, false, "a shoulder is not a wave");
  // a second hump under 10% of the peak does not count
  assert.equal(waveStats(series((d) => hump(d, 60, 1e5, 10) + hump(d, 180, 8e3, 10)), T, pop0).wave, false);
  // below the threshold: no epidemic
  const small = series((d) => hump(d, 60, 900, 10) + hump(d, 180, 900, 10));
  assert.deepEqual([waveStats(small, T, pop0).epidemic, waveStats(small, T, pop0).wave], [false, false]);
  assert.equal(waveStats(small, T, 1e8).epidemic, false, "thr scales with pop0 (1e-4·pop0 = 10,000)");
  // width: a block of 20 days at 1e5; the 7-day mean is at or above half the peak on exactly 20 days
  const block = series((d) => (d >= 10 && d <= 29 ? 1e5 : 0));
  w = waveStats(block, T, pop0);
  assert.equal(w.width, 20);
  assert.equal(w.wave, false);
  // T truncates the width too: days after T are not counted
  assert.equal(waveStats(block, 19, pop0).width, 10 + 0, "days 10…19 only (the window is cut at T)");
});

test("runRealism on the v2 baseline (seeds 2) returns every package-1 metric and row", async () => {
  const t0 = performance.now();
  const res = await runRealism({ ...BASELINE, seeds: 2, only: PACKAGE1 });
  const ms = performance.now() - t0;
  assert.deepEqual(Object.keys(res.metrics), PACKAGE1);
  for (const m of PACKAGE1) assert.ok(res.rows.some((r) => r.metric === m), `rows for ${m}`);
  for (const r of res.rows) {
    assert.ok(typeof r.id === "string" && typeof r.label === "string" && typeof r.display === "string", `row ${r.id}`);
    assert.ok(r.status === null || /^(PASS|WARN|FAIL)/.test(r.status), `row ${r.id} status ${r.status}`);
  }
  const ids = new Set(res.rows.map((r) => r.id));
  for (const id of ["covid.rho", "h1n1.rho", "climate.annualRUS", "climate.annualCAN", "borders.korPrk", "borders.indChn",
    "flights.bitten1000", "detection.World", "personalities.shambler", "demo.end", "perf.shambler"]) assert.ok(ids.has(id), id);
  assert.ok(res.metrics.covid.n >= 120 && res.metrics.h1n1.n >= 60);
  assert.ok(Number.isFinite(res.metrics.covid.rho) && Number.isFinite(res.metrics.h1n1.rho));
  assert.equal(res.metrics.climate.pairs.length, 12);
  // the frozen baseline has no in-flight turning: every bitten flyer lands still bitten
  assert.equal(res.metrics.flights.inFlightTurning, false);
  // v2 has no land shares: the US rows are there, as n/a
  assert.equal(res.rows.find((r) => r.id === "borders.usLand").value, null);
  assert.ok(formatTable(res).includes("covid"));
  assert.ok(compareResults(res, res).includes("→"));
  console.log(`# realism harness, v2, seeds 2: ${ms.toFixed(0)} ms`);
});

test("runRealism on the v3 baseline (seeds 2) returns every package-2 row, through the run-on shim", async () => {
  const t0 = performance.now();
  const res = await runRealism({ ...BASELINE_V3, seeds: 2, only: ["borders", ...PACKAGE2] });
  const ms = performance.now() - t0;
  assert.deepEqual(Object.keys(res.metrics), ["borders", ...PACKAGE2]);
  const f = res.engine.features;
  assert.deepEqual(f, { runOn: false, hiders: false, volumes: false, flows: false, cordons: false, behaviour: false,
    announce: false, sea: false, point: false, hooks: false, regions: false, regionsHook: false, intl: false });
  const byId = new Map(res.rows.map((r) => [r.id, r]));
  const want = ["tail.brazil", "tail.world", "tail.bigFallen", "tail.peakHidden", "tail.hiddenEnd", "tail.fallenN",
    "tail.revBrazil", "tail.revWorld", "tail.revBigFallen", "tail.revBigFallenOutcome", "waves.pooled", "borders.usLand", "borders.usLandShare", "borders.usLandProxy", "borders.usLandFlow"];
  for (const p of PRESETS) want.push(`waves.${p}`, `waves.${p}Night`, `cordons.${p}`, `behaviour.${p}`);
  for (const id of want) assert.ok(byId.has(id), id);
  for (const r of res.rows) assert.ok(r.status === null || /^(PASS|WARN|FAIL)/.test(r.status), `row ${r.id} status ${r.status}`);
  // the shim kept the run going to day 730 after the world fell
  const t = res.metrics.tail;
  assert.ok(t.runs.every((r) => r.day === 730 && r.outcome === "fell" && r.E < 200), JSON.stringify(t.runs));
  // the report-only Revenant tail runs the same way (no target, so no status)
  assert.ok(t.revenant.runs.every((r) => r.day === 730), JSON.stringify(t.revenant.runs));
  assert.equal(byId.get("tail.revBrazil").status, null);
  assert.ok(t.brazil < 0.001, `v3 Brazil keeps ${t.brazil} of its people`);
  assert.equal(byId.get("tail.brazil").status, "FAIL");
  assert.ok(t.fallenN > 88);
  assert.match(byId.get("tail.peakHidden").display, /^n\/a/);
  // US land arrivals: the package-1 proxy ratio (no volumes), outside the BTS band
  const us = byId.get("borders.usLand");
  assert.ok(Math.abs(us.value - 1.28) <= 0.02, `usLand ${us.value}`);
  assert.equal(us.status, "FAIL");
  assert.ok(Math.abs(byId.get("borders.usLandProxy").value - us.value) < 1e-12);
  assert.match(byId.get("borders.usLandFlow").display, /^n\/a/);
  // waves: both views, as played never longer than the long night
  for (const p of PRESETS) {
    const w = res.metrics.waves.presets[p];
    assert.ok(w.runs === 5 && w.played.epidemics > 0 && w.played.epidemics <= w.night.epidemics, p);
    assert.ok(w.outcomeDay > 0 && w.outcomeDay <= 730, p);
  }
  for (const p of PRESETS) {
    assert.match(byId.get(`cordons.${p}`).display, /^n\/a/);
    assert.match(byId.get(`behaviour.${p}`).display, /^n\/a/);
  }
  // --compare lines up an old harness file (version 1, no package-2 rows) with this one
  const before = JSON.parse(readFileSync(resolve(root, "tools/realism-v3.json"), "utf8"));
  const cmp = compareResults(before, res);
  assert.ok(cmp.includes("— →") && cmp.includes("tail"));
  console.log(`# realism harness, v3, package-2 rows, seeds 2: ${ms.toFixed(0)} ms`);
});

test("the CLI accepts --baseline-v3 and --only with the package-2 metrics", () => {
  const o = parseArgs(["--baseline-v3", "--only", "tail,waves,cordons,behaviour"]);
  assert.equal(o.engine, resolve(root, BASELINE_V3.engine));
  assert.equal(o.zdata, resolve(root, BASELINE_V3.zdata));
  assert.deepEqual(o.only, PACKAGE2);
  assert.deepEqual([...METRICS], [...PACKAGE1, ...PACKAGE2, ...PACKAGE3, ...PACKAGE4, ...PACKAGE6]);
  assert.throws(() => parseArgs(["--only", "tail,nope"]), /unknown metric nope/);
  const cli = resolve(root, "tools/realism.mjs");
  const ok = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tail,waves,cordons,behaviour", "--help"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /--baseline-v3/);
  const bad = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tails"], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown metric tails/);
});

// ------------------------------------------------------------------ package 3 (SPEC §7.1, D-6 to D-8)
const REF = (f) => JSON.parse(readFileSync(resolve(root, "data/reference", f), "utf8"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const canon = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
// sha256 of the canonical JSON (sorted [key, date] pairs) of v4's `dates` (git show v4:data/reference/<file>)
const V4_DATES_SHA = { covid: "6e09eac87974c4b5dd807f38ef7db0442e375b9e40b9759a7ce7d411abddaa92",
  h1n1: "b23c16541e36af39beba3c66054b271627cd81be4dc353573f030575cddcf7af" };
const SMALL = ["AND", "ATG", "BHR", "BRB", "CPV", "COM", "DMA", "KIR", "GRD", "HKG", "LIE", "MAC", "MDV", "MLT", "MUS", "MCO", "FSM",
  "MHL", "KNA", "LCA", "VCT", "SMR", "STP", "SYC", "SGP", "TON", "WSM"];
const GUARD = ["--import", "./tools/heldout-guard.mjs"];
// The package-4 row ids (SPEC §7.4, SPEC-HISTORY §12.15), and the 34 rows with a target (SPEC §7.4).
const REGION_ROWS = ["regions.timingOff", "regions.timingOn", "regions.timingStepOff", "regions.timingStepOn", "regions.timingPooledOff",
  "regions.timingPooledOn", "regions.timingDetail", "regions.holdout", "regions.holdoutDetail", "regions.world", "regions.data",
  "waves.split", "perf.futures"];
// The timing pair that carries the target follows decision D1 (TIMING_TARGET, SPEC Appendix A1): "step" since 2026-10-09.
// targetRows(t) gives the list for a given setting, so a result file written under the other setting (tools/regions-v5.json,
// written while TIMING_TARGET was still "slope") is checked against the setting it records (metrics.regions.timingTarget).
const targetRows = (t) => ["covid.rho", "covid.full", "h1n1.rho", "h1n1.full", "climate.annualRUS", "climate.annualCAN", "borders.korPrk",
  "borders.indChn", "borders.usLand", "flights.bitten1000", "personalities.shambler", "personalities.sprinter", "personalities.lurker",
  "personalities.revenant", "demo.end", "demo.frame", "demo.fallen120", "perf.shambler", "perf.sprinter", "perf.lurker", "perf.revenant",
  "tail.brazil", "tail.world", "tail.bigFallen", "denial.lagGov", "denial.flag", "islands.nz", "islands.origin", "micro.rule",
  t === "step" ? "regions.timingStepOff" : "regions.timingOff", t === "step" ? "regions.timingStepOn" : "regions.timingOn",
  "regions.holdout", "regions.data", "perf.futures"];
const TARGET_ROWS = targetRows(TIMING_TARGET);
// Child processes still running are killed by the `after` hook below (none is left behind).
const children = new Set(), scratch = new Set();
const runNode = (args) => new Promise((done) => {
  const p = spawn(process.execPath, args, { cwd: root });
  children.add(p);
  let out = "", err = "";
  p.stdout.on("data", (d) => { out += d; });
  p.stderr.on("data", (d) => { err += d; });
  p.on("close", (code) => { children.delete(p); done({ code, out, err }); });
});
after(() => {
  for (const p of children) p.kill();
  for (const d of scratch) rmSync(d, { recursive: true, force: true });
});
// Whether a top-level test with this title runs under the file's --test-name-pattern / --test-skip-pattern (a long
// child run starts at load only for a selected test; any mistake here only costs the overlap, not correctness).
const patterns = (flag) => {
  const out = [], a = process.execArgv;
  for (let k = 0; k < a.length; k++) {
    if (a[k].startsWith(`${flag}=`)) out.push(a[k].slice(flag.length + 1));
    else if (a[k] === flag && k + 1 < a.length) out.push(a[++k]);
  }
  return out.map((p) => { const m = /^\/(.*)\/([a-z]*)$/.exec(p); return m ? new RegExp(m[1], m[2]) : new RegExp(p); });
};
const selected = (title) => {
  const want = patterns("--test-name-pattern"), skip = patterns("--test-skip-pattern");
  return (!want.length || want.some((r) => r.test(title))) && !skip.some((r) => r.test(title));
};
const q7 = (sorted, p) => { const h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); };

test("D-6a held-out rows are not in the default metric list; the CLI takes --heldout, --ladder, --baseline-v4", () => {
  assert.ok(!METRICS.includes("heldout"));
  assert.deepEqual([...HELD_OUT_METRICS], ["heldout", "pathogenHeldout"]); // package 11: pathogenHeldout (H-16)
  assert.deepEqual([...ALL_METRICS], [...METRICS, "pathogen", "heldout", "pathogenHeldout", "knowledge"]); // package 9: knowledge last (H-12); package 11: pathogen, pathogenHeldout (H-16)
  assert.ok(!metricList({}).includes("heldout"));
  assert.deepEqual(metricList({ heldout: true }), [...METRICS, "heldout"]);
  assert.deepEqual(metricList({ only: ["heldout"] }), ["heldout"]);
  assert.deepEqual(metricList({ only: ["covid"], heldout: true }), ["covid", "heldout"]);
  const o = parseArgs(["--baseline-v4", "--heldout", "--only", "covid,heldout"]);
  assert.equal(o.engine, resolve(root, BASELINE_V4.engine));
  assert.equal(o.zdata, resolve(root, BASELINE_V4.zdata));
  assert.equal(o.heldout, true);
  assert.deepEqual(o.only, ["covid", "heldout"]);
  assert.equal(parseArgs(["--ladder"]).ladder, true);
  // the engine as published after package 3, frozen for the next package (SPEC-HISTORY §11.13)
  const v5 = parseArgs(["--baseline-v5"]);
  assert.equal(v5.engine, resolve(root, "tools/baseline-v5/sim.js"));
  assert.equal(v5.zdata, resolve(root, "tools/baseline-v5/zdata.json"));
  assert.ok(existsSync(v5.engine) && existsSync(v5.zdata), "tools/baseline-v5/ holds sim.js and zdata.json");
  // the engine as published after package 4 (SPEC-HISTORY §12.11 step 9)
  const v6 = parseArgs(["--baseline-v6"]);
  assert.equal(v6.engine, resolve(root, BASELINE_V6.engine));
  assert.equal(v6.zdata, resolve(root, BASELINE_V6.zdata));
  assert.ok(existsSync(v6.engine) && existsSync(v6.zdata), "tools/baseline-v6/ holds sim.js and zdata.json");
  assert.deepEqual(parseArgs(["--compare", "a.json", "b.json", "--heldout"]).compare, ["a.json", "b.json"]);
});

const D6B = "D-6b / H-1 the guard: tuning tools run without reading a held-out file; a held-out run under it fails";
// The guard check's four child runs (the default-list run takes the longest: it includes the 72 tail runs, SPEC §7.4).
let d6b = null;
const startD6b = () => (d6b ||= (() => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-d6-")), json = join(tmp, "default.json");
  scratch.add(tmp);
  const calQuick = /--quick/.test(readFileSync(resolve(root, "tools/calibrate.mjs"), "utf8"));
  // The default-list run (1 seed, SPEC §7.1 H-1, `regions` included) is both the guard check and the default run
  // whose JSON must hold no held-out row.
  const runs = Promise.all([
    runNode([...GUARD, "tools/pick-demo.mjs", "3"]),
    runNode([...GUARD, "tools/realism.mjs", "--seeds", "1", "--json", json]),
    runNode([...GUARD, "tools/realism.mjs", "--only", "heldout", "--seeds", "1"]),
    calQuick ? runNode([...GUARD, "tools/calibrate.mjs", "--quick"]) : Promise.resolve(null),
  ]);
  return { tmp, json, calQuick, runs };
})());
if (selected(D6B)) startD6b();

// H-9's 2-seed default run (SPEC §7.1 item 2), in a child under the guard: the rows as the harness writes them (near
// pass on), and the same metrics' rows rebuilt with the near pass off (rowsOf on the run's `_raw` metrics), so the
// statuses are compared on one computation (two runs would differ in the perf rows' timings).
const H9 = "H-9 near-limit warnings (SPEC §7.4): the rule by kind, never a status change, reproducible from the JSON, the fixed mapping; tail.brazil's 72-seed shape";
const H9_SCRIPT = `
import { runRealism, rowsOf, passCount } from ${JSON.stringify(pathToFileURL(resolve(root, "tools/realism.mjs")).href)};
const res = await runRealism({ seeds: 2 });
const off = rowsOf(res._raw.want, res._raw.metrics, { near: false });
process.stdout.write(JSON.stringify({ options: res.options, warnings: res.warnings, rows: res.rows, countOn: passCount(res.rows),
  countOff: passCount(off), off: off.map((r) => ({ id: r.id, status: r.status, checks: "checks" in r, near: "near" in r })) }));
`;
let h9 = null;
const startH9 = () => (h9 ||= runNode([...GUARD, "--input-type=module", "-e", H9_SCRIPT]));
if (selected(H9)) startH9();

test("D-6f the guard resolves paths and blocks the stored held-out rows: '..' paths, links, the harness outputs, the page", () => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-d6f-"));
  try {
    const link = join(tmp, "link.dat"), copy = join(tmp, "copy.json");
    symlinkSync(resolve(root, "data/reference/mpox-2022-first-cases.json"), link);
    writeFileSync(copy, JSON.stringify({ rows: [{ id: "x", heldOut: true }] }));
    const blocked = ["./data/reference/../reference/mpox-2022-first-cases.json", "data/reference/sars-2003-first-onset.json", link, copy,
      "tools/realism-v4-full.json", "tools/heldout-ladder.json", "./tools/../tools/realism-v5.json", "tools/realism-v5.json"]
      .filter((p) => p.startsWith(tmp) || existsSync(resolve(root, p)));
    if (existsSync(resolve(root, "dist/index.html"))) blocked.push("dist/index.html");
    const open = ["data/countries.json", "data/sea.json", "data/reference/covid-first-cases.json", "data/reference/h1n1-first-cases.json"];
    const script = `const fs = require("fs"); const out = {};
      for (const p of JSON.parse(process.argv[1])) { try { fs.readFileSync(p); out[p] = "read"; } catch (e) { out[p] = /heldout-guard/.test(e.message) ? "blocked" : e.code; } }
      console.log(JSON.stringify(out));`;
    const r = spawnSync(process.execPath, [...GUARD, "-e", script, JSON.stringify([...blocked, ...open])], { cwd: root, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    for (const p of blocked) assert.equal(out[p], "blocked", p);
    for (const p of open) assert.equal(out[p], "read", p);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("D-6c / H-5 both held-out references carry heldOut and an exposure log naming every file that holds held-out rows", () => {
  const { sars, mpox } = loadHeldOut();
  const ORIGIN_STAGE = "package-4 design: instrument origin rule";
  for (const [name, r] of [["sars", sars], ["mpox", mpox]]) {
    assert.equal(r.heldOut, true, name);
    assert.ok(Array.isArray(r.exposures) && r.exposures.length >= 4, `${name}: exposures`);
    assert.deepEqual(r.exposures.slice(0, 3).map((e) => e.stage), ["Design prototype", "Design review", "Design finalisation"]);
    for (const e of r.exposures) {
      assert.ok(typeof e.stage === "string" && e.stage && isDate(e.date) && typeof e.note === "string" && e.note, `${name}: ${e.stage}`);
      assert.ok(Array.isArray(e.configs) && e.configs.every((c) => typeof c === "string"), `${name}: ${e.stage} configs`);
      assert.ok(Array.isArray(e.files) && e.files.every((c) => typeof c === "string"), `${name}: ${e.stage} files`);
    }
    // SPEC-HISTORY §12.6.6: the design stage's one text search over a held-out file, and the origin rule, logged before step 1
    const design = r.exposures.find((e) => e.stage === "package-4 design");
    assert.ok(design && design.files.includes("tools/realism-v5.json") && /no held-out value was seen/.test(design.note), `${name}: package-4 design entry`);
    const k = r.exposures.findIndex((e) => e.stage === ORIGIN_STAGE);
    assert.ok(k >= 0, `${name}: the origin-rule entry`);
    assert.match(r.exposures[k].note, /CHN-1180/);
    assert.match(r.exposures[k].note, /Nigeria variant in region 0/);
    // SPEC §7.5: the first held-out measurement on the package-4 engine (tools/realism-v6.json and the three-stage
    // ladder) is logged after the origin rule, once those files exist
    const later = r.exposures.slice(k + 1).flatMap((e) => e.files);
    if (existsSync(resolve(root, "tools/realism-v6.json"))) assert.ok(later.includes("tools/realism-v6.json"), `${name}: tools/realism-v6.json is not logged after the origin rule`);
    const ladP = resolve(root, "tools/heldout-ladder.json");
    if (existsSync(ladP) && JSON.parse(readFileSync(ladP, "utf8")).version >= 2) {
      assert.ok(later.includes("tools/heldout-ladder.json"), `${name}: the package-4 tools/heldout-ladder.json is not logged after the origin rule`);
    }
  }
  const holders = readdirSync(resolve(root, "tools")).filter((f) => f.endsWith(".json"))
    .filter((f) => /"heldout\.[A-Za-z]+"/.test(readFileSync(resolve(root, "tools", f), "utf8")));
  assert.ok(holders.includes("realism-v4-full.json"), "tools/realism-v4-full.json holds the v4 held-out rows");
  assert.ok(!holders.includes("regions-v5.json"), "tools/regions-v5.json holds no held-out row");
  for (const f of holders) {
    for (const [name, r] of [["sars", sars], ["mpox", mpox]]) {
      assert.ok(r.exposures.some((e) => e.files.includes(`tools/${f}`)), `tools/${f} holds held-out rows but ${name}'s exposure log does not name it`);
    }
  }
});

test("D-6d data frozen before the held-out measurement: tools/heldout-ladder.json's hashes equal the current files'", (t) => {
  const p = resolve(root, "tools/heldout-ladder.json");
  if (!existsSync(p)) { t.skip("no tools/heldout-ladder.json yet (written at SPEC-HISTORY §12.11 step 6)"); return; }
  const lad = JSON.parse(readFileSync(p, "utf8")), now = dataHashes(root);
  // The package-3 ladder (version 1) predates data/regions.json; the package-4 ladder (SPEC §7.5) freezes it too.
  const want = (lad.version >= 2 ? [...DATA_FILES] : DATA_FILES.filter((f) => f !== REGIONS_FILE)).filter((f) => f !== "data/pathogens.json"); // package 11's table postdates every ladder (H-16)
  assert.deepEqual(Object.keys(lad.frozen.files).sort(), want.sort());
  for (const f of want) {
    assert.equal(now[f], lad.frozen.files[f], `${f} changed after the held-out measurement: repeat SPEC-HISTORY §12.11 steps 6 and 8 ` +
      "(tools/realism-v6.json, tools/heldout-ladder.json, the README results) and log the exposure in both held-out references");
  }
  if (lad.version < 2) console.log("# tools/heldout-ladder.json is the package-3 ladder: data/regions.json is frozen by the package-4 ladder (SPEC-HISTORY §12.11 step 6)");
});

test("D-6e a --heldout run labels its held-out rows: heldOut, no target, no status, outside the pass count", async () => {
  const res = await runRealism({ seeds: 2, only: ["covid"], heldout: true });
  assert.equal(res.options.heldout, true);
  const held = res.rows.filter((r) => r.id.startsWith("heldout."));
  assert.deepEqual(held.map((r) => r.id), ["sarsMap", "sarsFull", "sarsHK", "mpoxMap", "mpoxFull", "mpoxNGA"].map((x) => `heldout.${x}`));
  for (const r of held) {
    assert.equal(r.heldOut, true, r.id);
    assert.ok(!("target" in r), `${r.id} has no target`);
    assert.equal(r.status, null, r.id);
  }
  const c = passCount(res.rows);
  assert.equal(c.heldOut, 6);
  assert.equal(c.withTarget, res.rows.filter((r) => !r.hidden && !r.heldOut && r.status).length);
  assert.match(formatTable(res), /HELD-OUT \(report only\)/);
  // --compare lists held-out rows only with --heldout
  assert.ok(!compareResults(res, res).includes("SARS 2003"));
  assert.ok(compareResults(res, res, { heldout: true }).includes("SARS 2003"));
});

test("D-7a SARS 2003 reference: WHO's 29 rows, China on 16 November 2002, totals summing to 8,096", () => {
  const { sars } = loadHeldOut();
  assert.equal(Object.keys(sars.dates).length, 29);
  assert.equal(SARS_TABLE.length, 29);
  assert.equal(sars.dates.CHN, "2002-11-16");
  assert.equal(Object.values(sars.totals).reduce((a, b) => a + b, 0), 8096);
  assert.deepEqual(Object.keys(sars.names).sort(), Object.keys(sars.dates).sort());
  assert.match(sars.url, /^https:\/\/www\.who\.int\/publications\//);
  assert.match(sars.urlLegacy, /table2004_04_21/);
  for (const [k, d] of Object.entries(sars.dates)) assert.ok(isDate(d) && d >= "2002-11-16" && d <= "2003-07-31", `${k} ${d}`);
  assert.deepEqual([sars.origin, sars.month, sars.t0, sars.asOf], ["CHN", 11, "2002-11-01", "2003-12-31"]);
  assert.deepEqual(sars.variants.map((v) => [v.id, v.origin, v.month, v.t0, v.exclude]), [["hk", "HKG", 2, "2003-02-01", ["CHN", "HKG"]]]);
  assert.deepEqual(sars.fold, { SGP: "MYS", HKG: "CHN", MAC: "CHN" });
  assert.match(sars.licence, /WHO terms of use/);
});

test("D-7b mpox 2022 reference: 100 first dates in the window, no endemic country, no China, WHO's licence", () => {
  const { mpox } = loadHeldOut();
  const d = mpox.dates;
  assert.equal(Object.keys(d).length, 100);
  for (const [k, v] of Object.entries(d)) assert.ok(isDate(v) && v >= "2022-05-01" && v <= "2022-12-31", `${k} ${v}`);
  for (const k of MPOX_ENDEMIC) assert.ok(!d[k], `${k} is endemic`);
  assert.ok(!d.CHN, "CHN is aggregated");
  assert.deepEqual(mpox.excluded.endemic, [...MPOX_ENDEMIC]);
  assert.deepEqual(mpox.excluded.aggregated, ["CHN"]);
  assert.ok(Object.values(mpox.excluded.afterWindow).every((v) => v > "2022-12-31"));
  assert.match(mpox.licence, /CC BY-NC-SA 3\.0 IGO/);
  assert.equal(mpox.credit, "WHO, via Our World in Data");
  assert.deepEqual(mpox.censoredAtStart, ["CAN"]);
  assert.equal(d.CAN, "2022-05-01");
  assert.deepEqual(Object.keys(mpox.knownDiscrepancies).sort(), ["BRA", "MEX", "USA", "ZAF"]);
  assert.deepEqual([mpox.origin, mpox.month, mpox.t0], ["GBR", 4, "2022-04-01"]);
  assert.deepEqual(mpox.variants.map((v) => [v.id, v.origin, v.month, v.t0]), [["nga", "NGA", 3, "2022-03-01"]]);
  assert.deepEqual(mpox.window, ["2022-05-01", "2022-12-31"]);
  assert.match(mpox.sha256, /^[0-9a-f]{64}$/);
});

test("D-7c tools/heldout-refs.mjs --check rebuilds the reference files byte for byte", () => {
  const r = spawnSync(process.execPath, ["tools/heldout-refs.mjs", "--check"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  for (const f of ["sars-2003-first-onset.json", "h1n1-first-cases.json"]) assert.match(r.stdout, new RegExp(`ok +data/reference/${f}`));
  if (!existsSync(resolve(root, "data/raw/owid-mpox.csv"))) console.log("# data/raw/owid-mpox.csv is absent: the mpox file was not rebuilt");
  if (!existsSync(resolve(root, "data/raw/jhu_confirmed_global.csv"))) console.log("# data/raw/jhu_confirmed_global.csv is absent: the COVID file was not rebuilt");
});

test("D-7d COVID and H1N1: `dates` unchanged since v4, and `datesFull` folds back onto it", () => {
  for (const [name, f] of [["covid", "covid-first-cases.json"], ["h1n1", "h1n1-first-cases.json"]]) {
    const r = REF(f);
    assert.equal(sha(canon(r.dates)), V4_DATES_SHA[name], `${name}: dates changed since v4`);
    assert.deepEqual(r.fold, { SGP: "MYS", HKG: "CHN", MAC: "CHN" });
    for (const k of Object.keys(r.dates)) assert.ok(r.datesFull[k], `${name}: datesFull lacks ${k}`);
    const folded = foldDates(r.datesFull, r.fold);
    for (const [k, v] of Object.entries(r.dates)) assert.equal(folded[k], v, `${name}: folding datesFull gives ${k} ${folded[k]}`);
    for (const k of Object.keys(r.dateSourceFull)) assert.ok(r.datesFull[k] && r.datesFull[k] !== r.dates[k], `${name}: dateSourceFull ${k}`);
    for (const v of Object.values(r.datesFull)) assert.ok(isDate(v));
    assert.ok(typeof r.notesFull === "string" && r.notesFull.length > 50);
  }
  const covid = REF("covid-first-cases.json"), h1n1 = REF("h1n1-first-cases.json");
  assert.deepEqual(SMALL.filter((k) => !covid.datesFull[k]), []);
  assert.deepEqual(SMALL.filter((k) => !h1n1.datesFull[k]).sort(), ["COM", "SMR", "STP"]);
  assert.equal(covid.datesFull.MYS, "2020-01-25");
  assert.equal(h1n1.datesFull.CHN, "2009-05-11");
});

test("D-8a bootstrapRho: deterministic, and equal to the bootstrap written out by hand", () => {
  const sim = [3, 1, 4, 1.5, 9, 2.6, 5, 3.5, 8, 7], real = [2, 1, 6, 3, 10, 4, 5, 7, 9, 8];
  const a = bootstrapRho(sim, real, { B: 400 });
  assert.deepEqual(a, bootstrapRho(sim, real, { B: 400 }));
  const rng = mulberry32(1), rs = [];
  for (let b = 0; b < 400; b++) {
    const idx = Array.from({ length: 10 }, () => Math.floor(rng() * 10));
    const r = spearman(idx.map((i) => sim[i]), idx.map((i) => real[i]));
    if (Number.isFinite(r)) rs.push(r);
  }
  rs.sort((x, y) => x - y);
  assert.deepEqual(a, [q7(rs, 0.05), q7(rs, 0.95)]);
  assert.ok(a[0] <= spearman(sim, real) && spearman(sim, real) <= a[1]);
  // a perfect order gives ρ = 1 on every resample with two or more distinct values
  assert.deepEqual(bootstrapRho([1, 2, 3, 4, 5, 6], [10, 20, 30, 40, 50, 60]), [1, 1]);
  assert.equal(quantile([1, 2, 3, 4], 0.5), 2.5);
});

test("D-8b bootstrapDelta: [0, 0] on identical inputs, and equal to the two-stage bootstrap written out by hand", () => {
  const one = { simSeeds: [[5, 3, 9, 1, 7, 2]], real: [4, 2, 8, 1, 9, 3] };
  assert.deepEqual(bootstrapDelta(one, one), [0, 0]);
  const before = { simSeeds: [[5, 3, 9, 1, 7, 2], [6, 2, 8, 2, 9, 1], [4, 4, 7, 1, 8, 3]], real: [4, 2, 8, 1, 9, 3] };
  const after = { simSeeds: [[3, 5, 9, 1, 6, 2], [4, 2, 9, 3, 8, 1], [5, 3, 8, 2, 7, 4]], real: [4, 2, 8, 1, 9, 3] };
  const B = 300, got = bootstrapDelta(before, after, { B });
  const rng = mulberry32(1), ds = [];
  const avg = (S, draws) => S[0].map((_, c) => draws.reduce((t, s) => t + S[s][c], 0) / draws.length);
  for (let b = 0; b < B; b++) {
    const da = [0, 1, 2].map(() => Math.floor(rng() * 3)), db = [0, 1, 2].map(() => Math.floor(rng() * 3));
    const ma = avg(before.simSeeds, da), mb = avg(after.simSeeds, db);
    const idx = [0, 1, 2, 3, 4, 5].map(() => Math.floor(rng() * 6));
    const ra = spearman(idx.map((i) => ma[i]), idx.map((i) => before.real[i])), rb = spearman(idx.map((i) => mb[i]), idx.map((i) => after.real[i]));
    if (Number.isFinite(ra) && Number.isFinite(rb)) ds.push(rb - ra);
  }
  ds.sort((x, y) => x - y);
  assert.deepEqual(got, [q7(ds, 0.05), q7(ds, 0.95)]);
  assert.ok(got[0] < got[1]);
});

test("D-8c on the v4 baseline the map-set ρ is the package-1 computation (2 seeds)", async () => {
  const ZSim = createRequire(import.meta.url)(resolve(root, BASELINE_V4.engine));
  const world = ZSim.createWorld(JSON.parse(readFileSync(resolve(root, BASELINE_V4.zdata), "utf8")));
  const isoKey = new Map(world.countries.map((c) => [c.iso3, c.key]));
  // the package-1 harness's arrivalOrder, written out (tools/realism.mjs as published with v4)
  const old = (ref, origin, month, seeds) => {
    const n = world.n, params = { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses: false, travelPolicy: 0, startMonth: month, maxDays: 450 };
    const inh = world.countries.filter((c, i) => world.inhabited[i]).length, runs = [];
    for (let s = 1; s <= seeds; s++) {
      const sim = ZSim.createSim(world, params, s, { history: false });
      sim.seedOutbreak(isoKey.get(origin), 20);
      const fd = sim.state.firstDay;
      while (!sim.outcome && sim.day < 450) {
        if (!sim.step()) break;
        let r = 0;
        for (let i = 0; i < n; i++) if (fd[i] >= 0) r++;
        if (r >= inh) break;
      }
      runs.push(Array.from(fd));
    }
    const t0 = Date.parse(ref.t0), idx = [];
    for (let i = 0; i < n; i++) if (world.inhabited[i] && world.countries[i].iso3 !== origin && ref.dates[world.countries[i].iso3]) idx.push(i);
    const real = idx.map((i) => (Date.parse(ref.dates[world.countries[i].iso3]) - t0) / 864e5);
    const meanDay = idx.map((i) => runs.reduce((t, r) => t + (r[i] >= 0 ? r[i] : 451), 0) / runs.length);
    return { rho: spearman(meanDay, real), keys: idx.map((i) => world.countries[i].iso3) };
  };
  const res = await runRealism({ ...BASELINE_V4, seeds: 2, only: ["covid", "h1n1"] });
  const refs = loadReferences();
  for (const [k, origin, month] of [["covid", "CHN", 12], ["h1n1", "MEX", 4]]) {
    const o = old(refs[k], origin, month, 2), r = res.rows.find((x) => x.id === `${k}.rho`);
    assert.deepEqual(r.keys, o.keys, `${k}: the same countries`);
    assert.ok(Math.abs(spearman(r.sim, r.real) - o.rho) < 1e-12, `${k}: ρ ${spearman(r.sim, r.real)} vs ${o.rho}`);
    assert.equal(r.value, Math.round(o.rho * 1000) / 1000);
    const full = res.rows.find((x) => x.id === `${k}.full`);
    assert.deepEqual(full.keys, r.keys, `${k}: on v4 the full set is the map set`);
    assert.match(full.display, /\(= map set\)/);
  }
});

test("D-8d same countries: the current engine's map sets are exactly v4's, computed without simulating", async () => {
  const v4 = await loadEngine({ ...BASELINE_V4 }), cur = await loadEngine({});
  const refs = { ...loadReferences(), ...loadHeldOut() };
  const want = { covid: 170, h1n1: 128, sars: 25, mpox: 85 };
  const isPoint = (i) => !!(cur.world.point && cur.world.point[i]);
  for (const [name, n] of Object.entries(want)) {
    const ref = refs[name], a = arrivalSet(v4.world, ref, { set: "map" }), b = arrivalSet(cur.world, ref, { set: "map" });
    assert.equal(a.keys.length, n, `${name}: v4 map set`);
    assert.deepEqual(b.keys, a.keys, `${name}: the current engine scores v4's countries, in v4's order`);
    assert.deepEqual(b.real, a.real, `${name}: with v4's dates`);
    assert.ok(b.idx.every((i) => !isPoint(i)), `${name}: no small country in a map set`);
    const dates = ref.datesFull || ref.dates;
    for (const t of ["MYS", "CHN"]) {
      const k = b.keys.indexOf(t);
      if (k < 0) continue; // the origin, or absent from the reference
      const folded = Object.keys(dates).filter((iso) => (ref.fold[iso] || iso) === t).map((iso) => dates[iso]).sort()[0];
      assert.equal(b.dates[k], folded, `${name}: ${t} has the earliest folded date`);
      if (ref.datesFull) assert.equal(b.dates[k], ref.dates[t], `${name}: ${t} keeps the original date`);
    }
    // the full set holds every reference country the engine has, unfolded
    const full = arrivalSet(cur.world, ref, { set: "full" });
    assert.ok(full.keys.length >= a.keys.length, `${name}: full set`);
  }
  // a 2-seed COVID scoring on the current engine uses exactly those keys
  const res = await runRealism({ seeds: 2, only: ["covid"] });
  assert.deepEqual(res.rows.find((r) => r.id === "covid.rho").keys, arrivalSet(cur.world, refs.covid, { set: "map" }).keys);
});

test("D-8e / H-4 --ladder (2 seeds): three stages, and stages \"v5\" and \"regions off\" agree on every arrival row", async () => {
  const lad = await runLadder({ seeds: 2 });
  assert.deepEqual(lad.stages.map((s) => s.name), ["v5", "regions off", "+ regions"]);
  assert.deepEqual(LADDER_STAGES.map((s) => s.name), ["v5", "regions off", "+ regions"]);
  assert.equal(lad.stages[0].engine.sim, BASELINE_V5.engine);
  assert.deepEqual(lad.agree.stages, ["v5", "regions off"]);
  assert.ok(lad.agree.ok, `stages "v5" and "regions off" differ on: ${lad.agree.differing.join(", ")}`);
  for (const s of lad.stages) {
    assert.ok(s.rows.some((r) => r.id === "covid.rho") && s.rows.filter((r) => r.heldOut).length === 6, s.name);
    assert.ok(s.rows.every((r) => !r.simSeeds), `${s.name}: no per-seed arrays in the ladder`);
  }
  assert.equal(lad.version, 2);
  assert.deepEqual(Object.keys(lad.frozen.files), [...DATA_FILES]);
  assert.ok(DATA_FILES.includes("data/regions.json"));
  assert.match(lad.frozen.simSha256, /^[0-9a-f]{64}$/);
  assert.match(lad.frozen.zdataSha256, /^[0-9a-f]{64}$/);
  assert.ok(isDate(lad.generatedAt.slice(0, 10)));
});

test("D-8f --baseline-v4 --only heldout returns the six rows, with the Hong Kong variant n/a", async () => {
  const res = await runRealism({ ...BASELINE_V4, seeds: 2, only: ["heldout"] });
  const byId = new Map(res.rows.map((r) => [r.id, r]));
  assert.deepEqual([...byId.keys()], ["sarsMap", "sarsFull", "sarsHK", "mpoxMap", "mpoxFull", "mpoxNGA"].map((x) => `heldout.${x}`));
  assert.equal(byId.get("heldout.sarsHK").value, null);
  assert.match(byId.get("heldout.sarsHK").display, /^n\/a/);
  for (const id of ["sarsMap", "sarsFull", "mpoxMap", "mpoxFull", "mpoxNGA"]) {
    const r = byId.get(`heldout.${id}`);
    assert.ok(typeof r.value === "number" && Array.isArray(r.keys) && r.simSeeds.length === 2, id);
  }
  assert.deepEqual(["sarsMap", "mpoxMap", "mpoxNGA"].map((id) => byId.get(`heldout.${id}`).n), [25, 85, 86]);
});

// ------------------------------------------------------------------ package 4 (SPEC §7.1, H-2, H-3, H-6, H-7)
test("H-2 the instrument statistics against hand computations: median of 5, censoring, Δ, Theil–Sen, step, OLS, holdout", () => {
  // a country's value: the 3rd smallest of 5; 731 = censored
  assert.equal(countryValue([5, 1, 4, 2, 3]), 3);
  assert.equal(countryValue([731, 731, 10, 20, 731]), 731);
  assert.equal(countryValue([731, 731, 10, 20, 30]), 30);
  // Theil–Sen: even pair count → mean of the two middle slopes; pairs with equal x skipped
  assert.ok(Math.abs(theilSen([[0, 0], [1, 3], [3, 4], [4, 10]]) - 29 / 12) < 1e-12);
  assert.ok(Math.abs(theilSen([[0, 0], [1, 3], [1, 5], [3, 4]]) - 4 / 3) < 1e-12);
  assert.ok(Number.isNaN(theilSen([[1, 1], [1, 2]])));
  // OLS, and OLS with a split indicator on an exact plane y = 2 + 3x + 10s
  assert.ok(Math.abs(olsSlope([[0, 1], [1, 3], [2, 5], [5, 11]]) - 2) < 1e-12);
  const plane = [[0, 2, 0], [1, 5, 0], [2, 8, 0], [1, 15, 1], [3, 21, 1], [4, 24, 1]];
  const sp = olsSplit(plane);
  assert.ok(Math.abs(sp.slope - 3) < 1e-9 && Math.abs(sp.step - 10) < 1e-9, JSON.stringify(sp));
  assert.ok(Number.isNaN(olsSplit(plane.map(([x, y]) => [x, y, 0])).step), "a constant indicator is singular");
  // the paired added delay: Δ defined only when both values are uncensored
  const R = (iso3, area, split, on, off, extra = {}) => ({ on: { key: iso3, iso3, area, pop: 1e7, split, half: on, over: null, regPop: null, ...extra },
    off: { key: iso3, iso3, area, pop: 1e7, split, half: off, over: null, regPop: null } });
  const five = (v) => [v, v, v, v, v];
  const L = [R("AAA", 1e6, true, [40, 41, 42, 43, 44], five(30)), R("BBB", 1e7, true, five(80), five(50)),
    R("CCC", 3e6, true, [731, 731, 731, 100, 100], five(60)), R("DDD", 2e6, true, five(70), five(731)),
    R("EEE", 1e5, false, five(20), five(20)), R("FFF", 5e5, true, five(50), five(45))];
  const t = timingStats(L.map((x) => x.on), L.map((x) => x.off), { B: 200 });
  const p = t.paired;
  assert.equal(p.n, 3);
  assert.deepEqual(p.censored, ["CCC", "DDD"]);
  assert.deepEqual(p.points.map((q) => [q.iso3, q.delta]), [["AAA", 12], ["BBB", 30], ["FFF", 5]]);
  assert.ok(Math.abs(p.theilSen - 25 / (7 - Math.log10(5e5))) < 1e-9, `TS ${p.theilSen}`); // slopes 18, 19.2, 23.3
  assert.equal(p.step, 12);
  assert.equal(p.ge15, 1);
  assert.ok(Math.abs(p.theilSenBig - 18) < 1e-9, "countries of 1M km² or more: AAA and BBB");
  assert.deepEqual(p.ci90, bootstrapStat(p.points, (s) => theilSen(s.map((q) => [q.x, q.delta])), { B: 200 }));
  // the pooled rows: OLS over the uncensored countries, by hand
  const unc = [[6, 42], [7, 80], [Math.log10(2e6), 70], [5, 20], [Math.log10(5e5), 50]];
  const mx = unc.reduce((a, q) => a + q[0], 0) / 5, my = unc.reduce((a, q) => a + q[1], 0) / 5;
  const ols = unc.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / unc.reduce((a, q) => a + (q[0] - mx) ** 2, 0);
  assert.ok(Math.abs(t.pooled.ols - ols) < 1e-9);
  assert.equal(t.pooled.n, 5);
  assert.deepEqual(t.pooled.censored, ["CCC"]);
  assert.deepEqual(t.pooled.without80M.excluded, ["FFF"]);
  assert.equal(t.pooled.without80M.n, 4);
  const sp2 = olsSplit([[6, 42, 1], [7, 80, 1], [Math.log10(2e6), 70, 1], [5, 20, 0], [Math.log10(5e5), 50, 1]]);
  assert.ok(Math.abs(t.pooled.split.slope - sp2.slope) < 1e-9 && Math.abs(t.pooled.split.step - sp2.step) < 1e-9);
  assert.ok(Math.abs(t.pooled.theilSen731 - theilSen([[6, 42], [7, 80], [Math.log10(3e6), 731], [Math.log10(2e6), 70], [5, 20], [Math.log10(5e5), 50]])) < 1e-12);
  // regions: false OLS: the split countries' one-pool values (DDD censored there)
  const alt = [[6, 30], [7, 50], [Math.log10(3e6), 60], [5, 20], [Math.log10(5e5), 45]];
  assert.ok(Math.abs(t.pooled.regionsFalse.ols - olsSlope(alt)) < 1e-9);
  // without paired runs (v5): no paired values, the pooled rows still compute
  const t5 = timingStats(L.map((x) => x.on), null, { B: 50 });
  assert.equal(t5.paired.available, false);
  assert.equal(t5.paired.n, 0);
  assert.equal(t5.pooled.regionsFalse, null);
  assert.ok(Math.abs(t5.pooled.ols - ols) < 1e-9);
  // the holdout: F1, Last over regions of 100k+, 730 for one never overrun, runs without half-loss left out
  const regPop = [5e6, 4e6, 9e5, 5e4, 5e4];
  const G = { key: "GGG", iso3: "GGG", area: 3e6, pop: 1e7, split: true, regPop, half: [40, 30, 731, 731, 6],
    over: [[10, 50, 200, -1, 30], [20, -1, 60, 25, 25], [15, 30, -1, -1, -1], [-1, -1, -1, -1, -1], [5, 6, 7, 8, 9]] };
  const K = { key: "KKK", iso3: "KKK", area: 1.5e6, pop: 1e6, split: true, regPop: [6e5, 4e5], half: [15], over: [[10, 20]] };
  const N = { key: "NNN", iso3: "NNN", area: 9e6, pop: 1e8, split: false, regPop: null, half: [50], over: null };
  const h = holdoutStats([G, K, N]);
  assert.deepEqual(h.H, [190, 710, 2]);
  assert.deepEqual([h.median, h.n, h.ge120, h.censored, h.noOverrun], [190, 3, 2, 1, 1]);
  assert.deepEqual(h.byCountry, { GGG: { median: 190, n: 3, never: 1, censored: 1, noOverrun: 1 } });
  // the day-730 sentinel (final review): seed 2's region 1 is never overrun, so its Last is 730 and it counts as `never`;
  // the median over the runs in which every region of 100k+ is overrun takes seeds 1 and 5 (190 and 2)
  assert.deepEqual([h.never, h.neverBy], [1, { GGG: 1 }]);
  assert.deepEqual(h.allOverrun, { median: 96, n: 2, ge120: 1 });
  assert.equal(holdoutOne([20, -1, 60], [5e6, 4e6, 9e5], 1e7, 30).never, true);
  assert.equal(holdoutOne([20, 40, 60], [5e6, 4e6, 9e5], 1e7, 30).never, false);
  assert.equal(holdoutOne([20, 40, -1], [5e6, 4e6, 5e4], 1e7, 30).never, false, "a region under 100k people never sets the sentinel");
  // people standing at F1 + 120: seed 1 day 130 → regions 2 and 3 (9e5 + 5e4); seed 2 day 140 → region 1; seed 5 none
  assert.ok(Math.abs(h.standing120.median - 0.095) < 1e-12);
  assert.deepEqual(holdoutStats([G, K]).H, h.H);
  assert.deepEqual(holdoutStats([G], { needHalf: false }).H, [190, 710, 715, 2]);
  assert.equal(holdoutStats([G], { needHalf: false }).median, 450);
  assert.equal(holdoutStats([G, K], { minArea: 1e6 }).median, 100); // adds K's 10
  assert.deepEqual(holdoutStats([G], { minRegionPop: 0 }).H, [720, 710, 4]);
  // as played: an overrun after T counts as none, and its region stands until T
  assert.deepEqual(holdoutOne([10, 50, 200], [5e6, 4e6, 9e5], 1e7, 40, { T: 100 }).H, 90);
  assert.equal(holdoutOne([10, 50, 200], [5e6, 4e6, 9e5], 1e7, 120, { T: 100 }).skip, "censored");
  assert.equal(holdoutOne([150, -1], [5e6, 5e6], 1e7, 40, { T: 100 }).skip, "noOverrun");
  // the bootstrap: deterministic, mulberry32(1), 5th and 95th percentiles of the resampled statistic
  const items = [3, 1, 4, 1, 5, 9, 2, 6], mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const got = bootstrapStat(items, mean, { B: 300 });
  const rng = mulberry32(1), ms = [];
  for (let b = 0; b < 300; b++) ms.push(mean(items.map(() => items[Math.floor(rng() * items.length)])));
  ms.sort((x, y) => x - y);
  assert.deepEqual(got, [q7(ms, 0.05), q7(ms, 0.95)]);
});

test("H-3 --baseline-v5: the pooled rows compute (OLS 8.0 and 9.4), the paired, holdout, world and data rows are n/a", async () => {
  const res = await runRealism({ ...BASELINE_V5, seeds: 1, only: ["regions"] });
  const byId = new Map(res.rows.map((r) => [r.id, r]));
  // regions.origins (report, added at the final review) sits before regions.data; tools/regions-v5.json predates it
  const want = REGION_ROWS.filter((id) => id.startsWith("regions."));
  want.splice(want.indexOf("regions.data"), 0, "regions.origins");
  assert.deepEqual(res.rows.map((r) => r.id), want);
  const m = res.metrics.regions;
  assert.deepEqual([m.splitBy, m.splitCount, m.countries, m.seeds], ["rule", 37, 157, 5]);
  assert.deepEqual(m.available, { regions: false, paired: false, intl: false });
  for (const id of ["timingOff", "timingOn", "timingStepOff", "timingStepOn", "holdout", "holdoutDetail", "world", "data"]) {
    const r = byId.get(`regions.${id}`);
    assert.match(r.display, /^n\/a/, id);
    assert.equal(r.value, null, id);
    assert.ok(r.status === null || r.status === "n/a", `${id}: ${r.status}`);
  }
  const c = passCount(res.rows);
  assert.deepEqual([c.withTarget, c.na, c.pass + c.fail + c.warn], [4, 4, 0], "the targeted region rows are n/a on v5");
  // pooled: the judge's v5 values (SPEC-HISTORY §12.0: 8.0 off, 9.4 on), and the row values are timingStats on the stored runs
  const off = byId.get("regions.timingPooledOff"), on = byId.get("regions.timingPooledOn");
  assert.ok(Math.abs(off.value - 8.0) < 0.05 && Math.abs(on.value - 9.4) < 0.05, `${off.value} ${on.value}`);
  assert.equal(off.status, null);
  assert.equal(off.value, Math.round(timingStats(m.runs.off, null).pooled.ols * 1000) / 1000);
  assert.deepEqual([...m.timing.off.pooled.without80M.excluded].sort(), ["BGD", "DEU", "JPN", "NGA", "PAK", "PHL", "TUR", "VNM"]);
  assert.match(off.display, /by the split rule/);
  assert.match(byId.get("regions.timingDetail").display, /CHN \d+ · \d+; IND/);
  assert.equal(m.runs.offPaired, null);
  // regions.origins on v5: only the one-pool runs (which are v5's), no regions side, no shift value
  const og = byId.get("regions.origins");
  assert.equal(og.value, null);
  assert.equal(og.status, null);
  assert.deepEqual(Object.keys(m.origins.origins), ["CHN", "USA", "IND", "RUS"]);
  for (const o of Object.values(m.origins.origins)) {
    assert.equal(o.region, null);
    for (const c of Object.values(o.presets)) { assert.equal(c.regions, null); assert.ok(c.onePool.contained >= 0 && c.onePool.fell <= 1); }
  }
  assert.match(og.display, /^CHN: Sha — \/ \d+·\d+/);
  assert.ok(m.runs.off.every((r) => r.over === null && r.half.length === 5));
  // H-7: TIMING_TARGET selects the targeted pair
  // (decision D1 recorded 2026-10-09: option (a), "step"; the slope rows report the pre-registered target and its result)
  const slope = TIMING_TARGET === "slope";
  assert.equal(TIMING_TARGET, "step", "decision D1 (SPEC Appendix A1) is option (a)");
  for (const id of ["timingOff", "timingOn"]) {
    assert.equal(byId.get(`regions.${id}`).target, slope ? "≥ 15 d per tenfold area" : "report (pre-registered target ≥ 15 d per tenfold area)", "n/a on v5");
    assert.equal(byId.get(`regions.${id}`).status, slope ? "n/a" : null);
  }
  for (const id of ["timingStepOff", "timingStepOn"]) assert.equal(byId.get(`regions.${id}`).target, slope ? "report" : "≥ 15 days");
  // the split rule names the 37 countries of SPEC §2.2.6 on the v5 data
  const v5 = await loadEngine({ ...BASELINE_V5 }), si = splitInfo(v5.world);
  const names = v5.world.countries.filter((_, i) => si.split[i]).map((x) => x.iso3).sort();
  assert.deepEqual(names, ["AGO", "ARG", "AUS", "BGD", "BOL", "BRA", "CAN", "CHN", "COD", "COL", "DEU", "DZA", "EGY", "ETH", "IDN", "IND",
    "IRN", "JPN", "KAZ", "LBY", "MEX", "MLI", "MNG", "MRT", "NER", "NGA", "PAK", "PER", "PHL", "RUS", "SAU", "SDN", "TCD", "TUR", "USA", "VNM", "ZAF"]);
  assert.deepEqual(SPLIT_RULE, { areaKm2: 1e6, minPop: 1e6, pop: 8e7 });
});

test("H-6 tools/regions-v5.json: every default row, no held-out row, the baseline-v5 engine, readable under the guard", () => {
  const p = resolve(root, "tools/regions-v5.json"), text = readFileSync(p, "utf8"), j = JSON.parse(text);
  assert.ok(!/"heldOut"\s*:\s*true/.test(text), "no held-out row");
  assert.equal(j.options.heldout, false);
  assert.deepEqual(j.options.only, [...PACKAGE1, ...PACKAGE2, ...PACKAGE3, ...PACKAGE4]); // the default list it was written with (package 4; official came in package 6)
  assert.equal(j.engine.sim, BASELINE_V5.engine);
  assert.equal(j.engine.simSha256, sha(readFileSync(resolve(root, BASELINE_V5.engine))), "measured on tools/baseline-v5/sim.js");
  const ids = new Set(j.rows.map((r) => r.id));
  for (const m of [...PACKAGE1, ...PACKAGE2, ...PACKAGE3, ...PACKAGE4]) assert.ok(j.rows.some((r) => r.metric === m), `rows for ${m}`);
  for (const id of [...REGION_ROWS, ...TARGET_ROWS]) assert.ok(ids.has(id), id);
  assert.ok(!j.rows.some((r) => r.id.startsWith("heldout.")));
  const c = passCount(j.rows);
  assert.deepEqual([c.withTarget, c.na], [34, 4], "34 rows with a target, the 4 package-4 ones n/a on v5");
  const withTarget = j.rows.filter((r) => !r.hidden && r.status && !r.heldOut).map((r) => r.id).sort();
  // written before decision D1 was recorded: its targeted timing pair is the one its own TIMING_TARGET named
  assert.ok(["slope", "step"].includes(j.metrics.regions.timingTarget));
  assert.deepEqual(withTarget, [...targetRows(j.metrics.regions.timingTarget)].sort());
  const r = spawnSync(process.execPath, [...GUARD, "-e", "require('fs').readFileSync('tools/regions-v5.json'); console.log('read')"], { cwd: root, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /^read/);
});

test("H-8 tools/baseline-v6/ is the engine and ZDATA that tools/realism-v6.json and the ladder measured (SPEC-HISTORY §12.11 step 9)", async () => {
  const j = JSON.parse(readFileSync(resolve(root, "tools/realism-v6.json"), "utf8")).engine;
  assert.equal(sha(readFileSync(resolve(root, BASELINE_V6.engine))), j.simSha256, "tools/baseline-v6/sim.js");
  const { zdataHash } = await import("../tools/zdata.mjs");
  assert.equal(zdataHash(JSON.parse(readFileSync(resolve(root, BASELINE_V6.zdata), "utf8"))), j.zdataSha256, "tools/baseline-v6/zdata.json");
  const lad = JSON.parse(readFileSync(resolve(root, "tools/heldout-ladder.json"), "utf8"));
  assert.deepEqual([lad.frozen.simSha256, lad.frozen.zdataSha256], [j.simSha256, j.zdataSha256], "the ladder measured the same engine");
});

test("H-7 the origin rule: ORIGIN_UNITS, resolution through data/regions.json and world.rId, and the instrument's seed", async (t) => {
  assert.deepEqual(ORIGIN_UNITS, { covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180" });
  assert.ok(Object.isFrozen(ORIGIN_UNITS));
  assert.ok(["slope", "step"].includes(TIMING_TARGET));
  // a hand-made world: CHN split into 3 regions, LUX one pool
  const world = { n: 2, nR: 4, rFirst: Int32Array.from([0, 3, 4]), rId: ["CHN-1", "CHN-2", "CHN-3", "LUX-1"],
    rName: ["Henan", "Central", "Guangdong", "Luxembourg"] };
  const mk = (regions) => ({ world, idxOfIso: (iso) => ({ CHN: 0, LUX: 1 })[iso] ?? -1, origins: new Map(), warnings: [], regionsFile: regions });
  const file = { regions: [{ id: "CHN-1", iso3: "CHN", units: ["CHN-1", "CHN-9"] }, { id: "CHN-2", iso3: "CHN", units: ["CHN-2", "CHN-1807"] },
    { id: "CHN-3", iso3: "CHN", units: ["CHN-3", "CHN-1180"] }] };
  let ctx = mk(file);
  assert.deepEqual(originRegion(ctx, "CHN", ORIGIN_UNITS.covid), { iso3: "CHN", unit: "CHN-1807", region: 1, r: 1, name: "Central", status: "the region holding CHN-1807" });
  assert.equal(originRegion(ctx, "CHN", ORIGIN_UNITS.sars).region, 2);
  assert.deepEqual([originRegion(ctx, "CHN", null).region, originRegion(ctx, "CHN", null).r], [0, 0], "no documented unit: region 0");
  assert.equal(originRegion(ctx, "CHN", ORIGIN_UNITS.covid, { regions: false }).r, -1, "regions off: the country is seeded");
  assert.equal(originRegion(ctx, "LUX", null).r, -1, "a one-pool country is seeded as before");
  assert.deepEqual(ctx.warnings, []);
  assert.equal(originRegion(ctx, "CHN", "CHN-0000").region, 0);
  assert.match(ctx.warnings[0], /unresolved/);
  ctx = mk(null);
  assert.match(originRegion(ctx, "CHN", ORIGIN_UNITS.covid).status, /^unresolved/, "no data/regions.json: region 0, with a warning");
  // on an engine without regions every origin seeds the country
  const v5 = context(await loadEngine({ ...BASELINE_V5 }));
  assert.equal(originRegion(v5, "CHN", ORIGIN_UNITS.covid).r, -1);
  // the current engine and data, once they have regions (SPEC-HISTORY §12.11 steps 2-3)
  const eng = await loadEngine({});
  const dataP = resolve(root, REGIONS_FILE);
  if (!(eng.world.nR > 0) || !existsSync(dataP)) { t.diagnostic("the current engine has no regions yet: the real-data origin check is skipped"); return; }
  const cur = context(eng), { ZSim } = eng;
  const data = JSON.parse(readFileSync(dataP, "utf8"));
  for (const [name, iso] of [["covid", "CHN"], ["h1n1", "MEX"], ["sars", "CHN"]]) {
    const rows = data.regions.filter((x) => x.iso3 === iso && x.units.includes(ORIGIN_UNITS[name]));
    assert.equal(rows.length, 1, `${ORIGIN_UNITS[name]} in exactly one region`);
    const o = originRegion(cur, iso, ORIGIN_UNITS[name]);
    assert.equal(String(eng.world.rId[o.r]), String(rows[0].id), name);
    assert.equal(o.region, o.r - eng.world.rFirst[eng.world.indexOf(cur.isoKey.get(iso))]);
    // the instrument's seed lands in that region; with regions off, in the country
    const sim = ZSim.createSim(eng.world, { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses: false, travelPolicy: 0, maxDays: 450 }, 1, { history: false });
    sim.seedOutbreak(cur.isoKey.get(iso), 20, { region: o.region });
    assert.equal(sim.rstate.E1[o.r], 20, `${name}: 20 bitten in ${o.name}`);
  }
  const res = await runRealism({ seeds: 1, only: ["h1n1"] });
  const og = res.instrumentOrigins.find((x) => x.unit === ORIGIN_UNITS.h1n1);
  assert.equal(og.status, `the region holding ${ORIGIN_UNITS.h1n1}`);
  const off = await runRealism({ seeds: 1, only: ["h1n1"], instrumentExtra: { regions: false } });
  assert.equal(off.instrumentOrigins.find((x) => x.unit === ORIGIN_UNITS.h1n1).status, "regions off");
});

// D-6b and H-9 come last: their child runs started when the file loaded, so the in-process tests above overlap with them.
test(D6B, async () => {
  const { tmp, json, runs } = startD6b();
  try {
    assert.ok(METRICS.includes("regions"), "METRICS contains regions");
    const [pick, def, ctl, cal] = await runs;
    assert.equal(pick.code, 0, `pick-demo 3 under the guard: ${pick.err.slice(-600)}`);
    assert.equal(def.code, 0, `realism (default list) under the guard: ${def.err.slice(-600)}`);
    if (cal) assert.equal(cal.code, 0, `calibrate --quick under the guard: ${cal.err.slice(-600)}`);
    else console.log("# tools/calibrate.mjs has no --quick yet (Builder E): its guard check is skipped");
    // the controls (never printed): the CLI's held-out interlock refuses first, opening nothing (H-18); the API's run fails at the guard (its engine does not exist, so a guard that ever regressed would compute nothing)
    assert.ok(ctl.code === 2 && /held-out interlock/.test(ctl.err) && !/heldout-guard/.test(ctl.err), `realism --only heldout must be refused by the interlock before the guard: ${ctl.err.slice(-300)}`);
    const api = await runNode([...GUARD, "--input-type=module", "-e", `import { runRealism } from ${JSON.stringify(pathToFileURL(resolve(root, "tools/realism.mjs")).href)}; await runRealism({ only: ["heldout"], seeds: 1, engine: "tools/no-such-engine.js" });`]); assert.ok(api.code !== 0 && /heldout-guard: \S+sars-2003-first-onset\.json is a held-out reference/.test(api.err), `runRealism({only: ["heldout"]}) must fail at the guard: ${api.err.slice(-300)}`);
    const j = JSON.parse(readFileSync(json, "utf8"));
    assert.equal(j.options.heldout, false);
    assert.ok(!j.rows.some((r) => r.id.startsWith("heldout.") || r.heldOut), "a default run has no held-out row");
    assert.deepEqual(j.options.only, [...METRICS]);
    for (const id of REGION_ROWS) assert.ok(j.rows.some((r) => r.id === id), `default run has ${id}`);
    assert.match(j.engine.simSha256, /^[0-9a-f]{64}$/);
    assert.match(j.engine.zdataSha256, /^[0-9a-f]{64}$/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

// ------------------------------------------------------------------ package 5 (SPEC §7.4, SPEC-HISTORY §13.6.1: H-9, H-10)
// The fixed mapping and the frozen exempt list (SPEC §7.4), pinned here: changing either changes this test.
const KIND_OF_TYPE = { rho: "rho", count: "count", real: "continuous", ms: "perf" };
const EXEMPT_IDS = ["climate.annualRUS", "climate.annualCAN", "borders.usLand", "denial.flag", "micro.rule", "regions.data"];
const TAIL_TARGET = "median 1%–5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10%";
// tail.brazil's 72-seed shape (SPEC §7.4), on a row as the harness writes it.
function tailShape(r) {
  assert.ok(r, "tail.brazil");
  assert.equal(TAIL_SEEDS, 72);
  assert.equal(r.n, 72);
  assert.match(r.label, /^Sprinter BRA, day 730 \(long night, 72 seeds\): Brazil humans left, median \[range where Brazil fell\] · seeds above 5% · modes$/);
  assert.equal(r.target, TAIL_TARGET);
  assert.ok(Array.isArray(r.perSeed) && r.perSeed.length === 72 && r.perSeed.every((x) => Number.isFinite(x) && x >= 0 && x <= 1), "perSeed: 72 fractions");
  assert.ok(r.perSeed.every((x) => Math.round(x * 1e7) / 1e7 === x), "perSeed rounded to 7 decimals");
  assert.ok(Array.isArray(r.perSeedMode) && r.perSeedMode.length === 72 && r.perSeedMode.every((m) => SURVIVOR_MODES.includes(m)), "perSeedMode");
  assert.deepEqual(Object.keys(r.modes), ["low", "middle", "high", "never"]);
  for (const m of SURVIVOR_MODES) assert.equal(r.modes[m], r.perSeedMode.filter((x) => x === m).length, `modes.${m}`);
  r.perSeedMode.forEach((m, k) => { if (m === "never") assert.equal(r.perSeed[k], 1, `seed ${k + 1} never fell: 100%`); });
  assert.equal(r.above5, r.perSeed.filter((x) => x > 0.05).length);
  assert.equal(r.min, Math.min(...r.perSeed));
  const fallen = r.perSeed.filter((_, k) => r.perSeedMode[k] !== "never");
  assert.equal(r.maxFallen, fallen.length ? Math.max(...fallen) : null);
  const v = [...r.perSeed].sort((a, b) => a - b), med = (v[35] + v[36]) / 2;
  assert.ok(Math.abs(r.value - med) < 1e-7, `median ${r.value} vs ${med} (the mean of the 36th and 37th smallest)`);
  const ok = r.value >= 0.01 && r.value <= 0.05 && r.min >= 0.01 && (r.maxFallen == null || r.maxFallen <= 0.10);
  assert.equal(r.status, ok ? "PASS" : "FAIL");
  // the harness's percentage format (pctS): 2 decimals from 0.1% to 10%, 1 decimal from 10%
  const p2 = (v) => { const x = 100 * v, d = x >= 10 ? 1 : x >= 0.1 ? 2 : x >= 0.001 ? 3 : 4; return `${Math.round(x * 10 ** d) / 10 ** d}%`; };
  assert.match(r.display, /^\d+(\.\d+)?% \[(\d+(\.\d+)?%–\d+(\.\d+)?%|Brazil never fell)\] · \d+ of 72 above 5% · modes low \d+, middle \d+, high \d+, never fell \d+$/);
  assert.ok(r.display.endsWith(` · ${r.above5} of 72 above 5% · modes low ${r.modes.low}, middle ${r.modes.middle}, high ${r.modes.high}, never fell ${r.modes.never}`), r.display);
  if (fallen.length) assert.ok(r.display.includes(`–${p2(r.maxFallen)}]`), `${r.display}: the range ends at the maximum where Brazil fell`);
  assert.deepEqual(r.checks.map((c) => [c.quantity, c.type, c.op, c.bound]), [["median", "real", "in", [0.01, 0.05]], ["minimum", "real", ">=", 0.01],
    ["maximum where Brazil fell", "real", "<=", 0.10]]);
}

test(H9, async () => {
  // ---- 1. the rule on hand-made rows
  assert.deepEqual({ ...NEAR_KIND }, KIND_OF_TYPE);
  assert.deepEqual({ ...NEAR_THRESHOLD }, { rho: 0.03, count: 1, continuous: 0.10, perf: 0.15 });
  assert.deepEqual([...NEAR_EXEMPT], EXEMPT_IDS);
  assert.ok(Object.isFrozen(NEAR_EXEMPT) && Object.isFrozen(NEAR_KIND) && Object.isFrozen(NEAR_THRESHOLD));
  const C = (quantity, type, value, op, bound, unit) => ({ quantity, type, value, op, bound, kind: KIND_OF_TYPE[type], ...(unit ? { unit } : {}) });
  const R = (id, status, ...checks) => ({ id, status, checks });
  const flag = (row) => { const n = nearOf(row); return n && n.warn; };
  const M = (c) => nearMargin(c);
  // rho: absolute, on the 3-decimal value; a margin equal to the threshold WARNs (0.73 − 0.70 rounds to 0.03)
  assert.equal(M(C("ρ", "rho", 0.712, ">=", 0.70)), 0.012);
  assert.equal(flag(R("x.a", "PASS", C("ρ", "rho", 0.73, ">=", 0.70))), true);
  assert.equal(flag(R("x.a", "PASS", C("ρ", "rho", 0.731, ">=", 0.70))), false);
  assert.equal(nearOf(R("x.a", "PASS", C("ρ", "rho", 0.712, ">=", 0.70))).text, "ρ 0.712 vs ≥ 0.70, margin 0.012; WARN at ≤ 0.03");
  // count: units to the inclusive integer bound; ⌊b⌋ for ≤ b, ⌈b⌉ for ≥ b, strict bounds one unit in; ranges; share bands
  assert.equal(M(C("Paraguay", "count", 7, ">=", 6, "run")), 1);
  assert.equal(nearOf(R("x.b", "PASS", C("Paraguay", "count", 7, ">=", 6, "run"))).text, "Paraguay 7 vs ≥ 6, margin 1 run; WARN at ≤ 1");
  assert.equal(flag(R("x.b", "PASS", C("q", "count", 8, ">=", 6, "run"))), false);
  assert.equal(M(C("q", "count", 1, "<=", 2.5, "run")), 1, "≤ 2.5 is ≤ 2");
  assert.equal(M(C("q", "count", 4, ">=", 2.5, "run")), 1, "≥ 2.5 is ≥ 3");
  assert.equal(M(C("q", "count", 1, "<", 3, "run")), 1, "< 3 is ≤ 2");
  assert.equal(M(C("q", "count", 1, "<", 2.5, "run")), 1, "< 2.5 is ≤ 2");
  assert.equal(M(C("q", "count", 5, ">", 3, "run")), 1, "> 3 is ≥ 4");
  assert.equal(M(C("q", "count", 6, ">", 3, "run")), 2);
  assert.equal(M(C("q", "count", 9, "in", [8, 16], "item")), 1);
  assert.equal(M(C("q", "count", 15, "in", [8, 16], "item")), 1);
  assert.equal(M(C("q", "count", 12, "in", [8, 16], "item")), 4);
  assert.equal(M(C("q", "count", 3, "<=", 3, "run")), 0, "on the bound: margin 0, still a PASS");
  assert.deepEqual([shareBound(0.10, 30, ">="), shareBound(0.10, 30, "<="), shareBound(0.25, 30, "<="), shareBound(0.60, 30, ">="),
    shareBound(0.40, 30, ">="), shareBound(0.10, 5, ">=")], [3, 3, 7, 18, 12, 1]);
  // continuous: relative to the bound; an ordering a > b is (a − b) / |b|; a range takes the nearer bound
  assert.equal(M(C("q", "real", 132, ">=", 120)), 0.1);
  assert.equal(flag(R("x.c", "PASS", C("q", "real", 132, ">=", 120))), true, "10% WARNs (inclusive)");
  assert.equal(flag(R("x.c", "PASS", C("q", "real", 133, ">=", 120))), false);
  assert.equal(M(C("HLnc", "real", 0.482, "<=", 0.5)), 0.036);
  assert.equal(M(C("q", "real", 0.009, "<", 0.01, "%")), 0.1);
  assert.equal(M(C("fall day", "real", 110, "in", [100, 130])), 0.1);
  assert.equal(nearOf(R("x.c", "PASS", C("fall day", "real", 110, "in", [100, 130]))).text, "fall day 110 vs 100–130, margin 10.0%; WARN at ≤ 10%");
  assert.equal(flag(R("x.c", "PASS", C("fall day", "real", 111, "in", [100, 130]))), false, "one day later it would not WARN");
  assert.equal(M(C("q", "real", 0.308, "in", [0.20, 0.35], "%")), 0.12);
  assert.equal(M(C("a > b", "real", 11, ">", 10)), 0.1);
  assert.equal(M(C("a > b", "real", 12, ">", 10)), 0.2);
  assert.equal(M(C("q", "real", 0.1000049, ">=", 0.0909136)), 0.1, "margins are rounded to 4 decimals before the comparison");
  // perf: (target − value) / target
  assert.equal(M(C("run time", "ms", 255, "<", 300, "ms")), 0.15);
  assert.equal(flag(R("perf.x", "PASS", C("run time", "ms", 255, "<", 300, "ms"))), true);
  assert.equal(flag(R("perf.x", "PASS", C("run time", "ms", 254, "<", 300, "ms"))), false);
  assert.equal(nearOf(R("perf.x", "PASS", C("run time", "ms", 268.1, "<", 300, "ms"))).text, "run time 268.1 ms vs < 300 ms, margin 10.6%; WARN at ≤ 15%");
  // the check with the smallest margin relative to its threshold sets `near` (count 2 = 2.0, continuous 0.15 = 1.5)
  let n = nearOf(R("x.d", "PASS", C("q", "count", 8, ">=", 6, "run"), C("p", "real", 0.575, "<=", 0.5 / 0.74)));
  assert.equal(n.quantity, "p");
  n = nearOf(R("x.d", "PASS", C("q", "count", 7, ">=", 6, "run"), C("p", "real", 112, ">=", 100)));
  assert.deepEqual([n.quantity, n.warn, n.margin, n.threshold, n.kind], ["q", true, 1, 1, "count"]);
  // exempt checks never flag; FAIL, n/a and perf-WARN rows get null
  assert.equal(nearOf(R("micro.rule", "PASS", { ...C("q", "count", 175, "=", 175, "item"), kind: "exempt" })), null);
  assert.equal(nearOf(R("x.e", "PASS", { ...C("q", "real", 1.01, ">", 1), kind: "exempt" })), null);
  for (const st of ["FAIL", "FAIL fell", "n/a", "WARN", null]) assert.equal(nearOf(R("x.f", st, C("q", "count", 7, ">=", 6, "run"))), null, `${st}`);
  // a check whose value or bound is not finite has no margin: it cannot flag, and it is named in the warnings
  for (const [v, b] of [[NaN, 1], [null, 1], [Infinity, 1], [1, null], [1, NaN], [1, -Infinity]]) assert.equal(M(C("q", "real", v, ">=", b)), null, `${v} ${b}`);
  assert.equal(M(C("q", "real", 1, "in", [0, null])), null);
  assert.equal(M(C("q", "real", 1, ">", 0)), null, "a relative margin from a bound of 0 is not finite");
  const warnings = [];
  assert.equal(nearOf(R("x.g", "PASS", C("q", "real", null, ">=", 1)), warnings), null, "every check without a margin: null");
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /x\.g.*"q"/);
  n = nearOf(R("x.g", "PASS", C("q", "real", null, ">=", 1), C("p", "count", 7, ">=", 6, "run")), warnings);
  assert.deepEqual([n.quantity, n.warn, warnings.length], ["p", true, 2]);
  // the pass: only rows with a target get checks and near; statuses untouched; undeclared checks or a bad type throw
  const rows = [declareChecks({ id: "islands.nz", status: "PASS" }, [{ quantity: "Paraguay", type: "count", value: 7, op: ">=", bound: 6, unit: "run" }]),
    declareChecks({ id: "micro.rule", status: "PASS" }, [{ quantity: "world.ruleCount", type: "count", value: 175, op: "=", bound: 175 }]),
    declareChecks({ id: "demo.end", status: "FAIL" }, [{ quantity: "fall day", type: "real", value: 131, op: "in", bound: [100, 130] }]),
    { id: "x.report", status: null, target: "report" }, { id: "heldout.x", status: null, heldOut: true }, { id: "x.hidden", status: null, hidden: true }];
  const w2 = [];
  applyNear(rows, w2);
  assert.deepEqual(rows.map((r) => r.status), ["PASS", "PASS", "FAIL", null, null, null]);
  assert.deepEqual(rows[0].checks, [{ quantity: "Paraguay", type: "count", value: 7, op: ">=", bound: 6, kind: "count", unit: "run" }]);
  assert.equal(rows[0].near.warn, true);
  assert.deepEqual([rows[1].checks[0].kind, rows[1].near, rows[2].near], ["exempt", null, null]);
  for (const r of rows.slice(3)) assert.ok(!("checks" in r) && !("near" in r), r.id);
  assert.deepEqual(nearRows(rows), ["islands.nz"]);
  assert.equal(passCount(rows).near, 1);
  assert.throws(() => applyNear([{ id: "x.none", status: "PASS" }]), /declares no checks/);
  assert.throws(() => applyNear([declareChecks({ id: "x.t", status: "FAIL" }, [{ quantity: "q", type: "share", value: 1, op: ">=", bound: 1 }])]), /no valid quantity type/);
  assert.throws(() => applyNear([declareChecks({ id: "x.o", status: "PASS" }, [{ quantity: "q", type: "real", value: 1, op: "≈", bound: 1 }])]), /invalid operator/);
  // the survivor statistic (SPEC §7.4): the fixed mode rule, the even-count median, the three parts
  assert.deepEqual([survivorMode(-1, 50), survivorMode(97, -1), survivorMode(97, 100), survivorMode(127, 101)], ["never", "high", "low", "middle"]);
  const st = survivorStats([0.03, 0.02, 1, 0.06], ["low", "low", "never", "high"]);
  assert.deepEqual([st.median, st.min, st.minFallen, st.maxFallen, st.above5, st.pass], [0.045, 0.02, 0.02, 0.06, 2, true]);
  assert.deepEqual(st.modes, { low: 2, middle: 0, high: 1, never: 1 });
  assert.equal(survivorStats([0.03, 0.009, 0.04], ["low", "low", "low"]).parts.min, false);
  assert.equal(survivorStats([0.03, 0.11, 0.04], ["low", "high", "low"]).parts.maxFallen, false);
  assert.equal(survivorStats([0.03, 1, 1], ["low", "never", "never"]).parts.median, false);

  // ---- 2-4. a 2-seed default run (started when the file loaded)
  const out = await startH9();
  assert.equal(out.code, 0, `the 2-seed default run under the guard: ${out.err.slice(-800)}`);
  const j = JSON.parse(out.out);
  assert.equal(j.options.seeds, 2);
  assert.deepEqual(j.options.only, [...METRICS]);
  const hasT = (r) => !r.hidden && !!r.status && !r.heldOut;
  // 2. statuses and the existing counts are identical with the near pass on and off; only PASS rows are flagged
  assert.deepEqual(j.rows.map((r) => [r.id, r.status]), j.off.map((r) => [r.id, r.status]));
  const keep = ({ near, ...rest }) => rest;
  assert.deepEqual(keep(j.countOn), keep(j.countOff));
  assert.equal(j.countOn.near, j.rows.filter((r) => hasT(r) && r.near && r.near.warn).length);
  assert.equal(j.countOff.near, 0);
  assert.ok(j.off.every((r) => !r.checks && !r.near), "with the pass off no row has checks or near");
  for (const r of j.rows) {
    if (hasT(r)) {
      assert.ok(Array.isArray(r.checks) && r.checks.length > 0, `${r.id} declares its checks`);
      assert.ok("near" in r, `${r.id} has near`);
      if (r.near && r.near.warn) assert.equal(r.status, "PASS", `${r.id}: only a PASS row is near its limit`);
      if (r.status !== "PASS") assert.equal(r.near, null, `${r.id}: ${r.status} has near null`);
    } else assert.ok(!("checks" in r) && !("near" in r), `${r.id} has no target: no checks, no near`);
  }
  assert.equal(j.rows.filter(hasT).length, 34);
  // 3. the flags recomputed from the JSON alone (each row's status and checks)
  for (const r of j.rows.filter(hasT)) assert.deepEqual(nearOf(r), r.near, r.id);
  // 4. the fixed mapping, integer counts, the exempt list
  for (const r of j.rows.filter(hasT)) {
    const exempt = EXEMPT_IDS.includes(r.id);
    for (const c of r.checks) {
      assert.ok(Object.hasOwn(KIND_OF_TYPE, c.type), `${r.id}: ${c.quantity} has a valid type`);
      assert.equal(c.kind, exempt ? "exempt" : KIND_OF_TYPE[c.type], `${r.id}: ${c.quantity}`);
      if (c.type === "count") assert.ok(Number.isInteger(c.value), `${r.id}: ${c.quantity} is an integer (${c.value})`);
    }
  }
  assert.deepEqual(EXEMPT_IDS.filter((id) => !j.rows.some((r) => r.id === id && hasT(r))), [], "every exempt id is a row with a target");
  // tail.brazil keeps seeds 1-72 at --seeds 2 (never scaled), and its shape
  const tb = j.rows.find((r) => r.id === "tail.brazil");
  tailShape(tb);
  const tw = j.rows.find((r) => r.id === "tail.world");
  assert.match(tw.label, /Sprinter BRA, 1 seed: world humans left/, "the other tail rows keep cap(6) seeds");
  console.log(`# H-9 (2-seed default run): ${j.countOn.pass} PASS, ${j.countOn.warn} WARN, ${j.countOn.fail} FAIL of ${j.countOn.withTarget}; near-limit ${j.countOn.near}: ` +
    `${nearRows(j.rows).join(", ") || "none"}; tail.brazil ${tb.display}`);
});

test("H-10 tools/baseline-v7/ is the engine and ZDATA that tools/realism-v7.json measured (SPEC-HISTORY §13.6.1); --baseline-v7", async (t) => {
  const o = parseArgs(["--baseline-v7"]);
  assert.deepEqual([o.engine, o.zdata], [resolve(root, "tools/baseline-v7/sim.js"), resolve(root, "tools/baseline-v7/zdata.json")]);
  assert.deepEqual({ ...BASELINE_V7 }, { engine: "tools/baseline-v7/sim.js", zdata: "tools/baseline-v7/zdata.json" });
  const missing = [BASELINE_V7.engine, BASELINE_V7.zdata, "tools/realism-v7.json"].filter((f) => !existsSync(resolve(root, f)));
  if (missing.length) { t.skip(`no ${missing.join(", ")} yet (written at SPEC-HISTORY §13.6.2 steps 4.3-4.4)`); return; }
  // only the engine block and the non-held-out rows are read; no held-out value is printed
  const j = JSON.parse(readFileSync(resolve(root, "tools/realism-v7.json"), "utf8"));
  assert.equal(sha(readFileSync(resolve(root, BASELINE_V7.engine))), j.engine.simSha256, "tools/baseline-v7/sim.js");
  const { zdataHash } = await import("../tools/zdata.mjs");
  assert.equal(zdataHash(JSON.parse(readFileSync(resolve(root, BASELINE_V7.zdata), "utf8"))), j.engine.zdataSha256, "tools/baseline-v7/zdata.json");
  // written by the package-5 harness: the rows with a target carry checks and near, and tail.brazil has its 72 seeds
  const rows = j.rows.filter((r) => !r.heldOut);
  for (const r of rows.filter((x) => !x.hidden && x.status)) assert.ok(Array.isArray(r.checks) && "near" in r, `${r.id}: checks and near`);
  tailShape(rows.find((r) => r.id === "tail.brazil"));
});

// ------------------------------------------------------------------ package 6 (H-11: the report-only `official` metric)
// docs/package-6-plan.md, section 9: a 2-seed --only official run returns the seven rows, with official.invariants 0;
// on --baseline-v3 the rows are n/a; the default list contains official and no held-out row. Added here: the rows
// stay out of the pass count, and the invariant counter is not vacuous (a planted over-report and a dropped report are
// counted). Appended at the end of the file so that no line the citation ledger pins moves.
const OFFICIAL_IDS = ["ascertainment", "caseGap", "deathGap", "lag", "noData", "coverup", "invariants"].map((k) => `official.${k}`);
test("H-11 official (report only): seven rows, invariants 0 on a 2-seed run, n/a on --baseline-v3, in the default list without a held-out row", async () => {
  // the default list holds official (last) and no held-out metric; --only takes it
  assert.equal(METRICS[METRICS.length - 1], "official");
  assert.deepEqual(metricList({}), [...METRICS]);
  assert.ok(!metricList({}).some((m) => HELD_OUT_METRICS.includes(m)));
  assert.deepEqual(parseArgs(["--only", "official"]).only, ["official"]);
  assert.ok(existsSync(resolve(root, "src/official.js")), "src/official.js (the observer the metric measures)");
  // a 2-seed --only official run: 4 presets × the 5 patient zeros × cap(6) = 1 seed
  const t0 = performance.now();
  const res = await runRealism({ seeds: 2, only: ["official"] });
  const ms = performance.now() - t0;
  assert.deepEqual(res.rows.map((r) => r.id), OFFICIAL_IDS);
  for (const r of res.rows) {
    assert.equal(r.status, null, `${r.id} has no status`);
    assert.equal(r.target, "report only", r.id);
    assert.ok(!r.heldOut && !("checks" in r) && !("near" in r), `${r.id}: no target, so no checks or near`);
    assert.ok(typeof r.display === "string" && !/^n\/a/.test(r.display), `${r.id}: ${r.display}`);
  }
  assert.deepEqual([passCount(res.rows).withTarget, passCount(res.rows).heldOut], [0, 0]);
  const m = res.metrics.official;
  assert.equal(m.available, true);
  assert.deepEqual([m.runs, m.runsPerPreset, m.seedsPer], [20, 5, 1]);
  assert.deepEqual(m.presetOrder, ["shambler", "sprinter", "lurker", "revenant"]);
  assert.match(m.observer.sha256, /^[0-9a-f]{64}$/);
  const inv = res.rows.find((r) => r.id === "official.invariants");
  assert.equal(inv.value, 0, `official.invariants: ${inv.display}\n${(inv.examples || []).join("\n")}`);
  assert.deepEqual(Object.keys(inv.checked), ["I1", "I2", "I3", "I4", "I5", "I7"]);
  for (const [k, c] of Object.entries(inv.checked)) assert.ok(c > 0, `${k} was checked`);
  // the numbers are shares and ratios in range (no NaN reaches a row)
  for (const id of m.presetOrder) {
    const p = m.presets[id];
    assert.equal(p.runs, 5, id);
    for (const d of ["d30", "d60", "outcome"]) { const v = p.ascertainment[d].median; assert.ok(v >= 0 && v <= 1, `${id} ascertainment ${d} ${v}`); }
    const w = p.deathGap.world.median;
    assert.ok(w === "inf" || w >= 1, `${id}: reported deaths never exceed the truth (world ratio ${w})`);
    assert.ok(p.noData.share.median >= p.noData.silent.median, id);
    assert.ok(p.reports > 0, id);
  }
  // the counter is not vacuous: an observer whose reports over-report, or drop the first report, is caught
  const { officialMetric } = await import("../tools/realism.mjs");
  const ctx = context(await loadEngine({}));
  const Z = createRequire(import.meta.url)(resolve(root, "src/official.js"));
  const planted = (edit) => ({ ...Z, observe(sim) {
    const o = Z.observe(sim);
    return new Proxy(o, { get(target, p) {
      if (p === "reports") return (key) => edit(target.reports(key));
      const v = target[p];
      return typeof v === "function" ? v.bind(target) : v;
    } });
  } });
  const one = (Zx) => officialMetric(ctx, 1, { Z: Zx, presets: ["sprinter"], patientZeros: ["076"] }).invariants;
  assert.equal(one(Z).total, 0, "the plain observer, one run");
  const over = one(planted((L) => { for (let k = 0; k < L.cases.length; k++) L.cases[k] *= 1e6; return L; }));
  assert.ok(over.violations.I3 > 0, `an over-report is counted under I3: ${JSON.stringify(over.violations)}`);
  const drop = (a) => a.slice(1);
  const dropped = one(planted((L) => ({ pub: drop(L.pub), asOf: drop(L.asOf), cases: drop(L.cases), deaths: drop(L.deaths), active: drop(L.active) })));
  assert.ok(dropped.violations.I5 > 0, `a missing first report is counted under I5: ${JSON.stringify(dropped.violations)}`);
  // an engine without announcements: every row n/a
  const v3 = await runRealism({ ...BASELINE_V3, seeds: 2, only: ["official"] });
  assert.deepEqual(v3.rows.map((r) => r.id), OFFICIAL_IDS);
  for (const r of v3.rows) assert.ok(r.value === null && /^n\/a \(engine has no announcements\)$/.test(r.display), `${r.id}: ${r.display}`);
  assert.equal(v3.metrics.official.available, false);
  console.log(`# H-11 official, 2 seeds (20 runs): ${ms.toFixed(0)} ms; ${inv.display}`);
});

// ------------------------------------------------------------------ package 9 (H-12: the report-only `knowledge` metric, --baseline-v8)
// docs/package-9-plan.md, sections 5.4 and 10: ALL_METRICS holds knowledge after heldout (D-6a's pin) and the default
// list does not (METRICS' pins above and in H-11 are unchanged); a 2-seed --only knowledge run gives the three report-only
// rows, from runs with the option on and off; on an engine without the ownFigures hook (tools/baseline-v7/) they are n/a.
// --baseline-v8 names tools/baseline-v8/; once the freeze has written it (plan §5.3 step 5) and the held-out measurement
// has written tools/realism-v8.json (step 6), they are the engine and ZDATA that file measured (as H-10 for v7).
// Appended at the end of the file so that no line the citation ledger pins moves.
const KNOWLEDGE_IDS = ["delay", "forced", "coverup"].map((k) => `knowledge.${k}`);
test("H-12 knowledge (report only): three rows on a 2-seed --only knowledge run, option on and off; n/a on --baseline-v7; not in the default list", async () => {
  // --only takes it; the default list does not hold it
  assert.ok(!METRICS.includes("knowledge") && !metricList({}).includes("knowledge"));
  assert.equal(ALL_METRICS[ALL_METRICS.length - 1], "knowledge");
  assert.deepEqual(metricList({ only: ["knowledge"] }), ["knowledge"]);
  assert.deepEqual(parseArgs(["--only", "knowledge"]).only, ["knowledge"]);
  // a 2-seed run: 4 presets × the 5 patient zeros × cap(6) = 1 seed, each with the option on and off
  const t0 = performance.now();
  const res = await runRealism({ seeds: 2, only: ["knowledge"] });
  const ms = performance.now() - t0;
  assert.deepEqual(res.rows.map((r) => r.id), KNOWLEDGE_IDS);
  for (const r of res.rows) {
    assert.equal(r.status, null, `${r.id} has no status`);
    assert.equal(r.target, "report only", r.id);
    assert.ok(!r.heldOut && !("checks" in r) && !("near" in r), `${r.id}: no target, so no checks or near`);
    assert.ok(typeof r.display === "string" && !/^n\/a/.test(r.display) && typeof r.value === "number", `${r.id}: ${r.display}`);
  }
  assert.deepEqual([passCount(res.rows).withTarget, passCount(res.rows).heldOut], [0, 0]);
  assert.deepEqual(res.options.only, ["knowledge"]);
  const m = res.metrics.knowledge;
  assert.equal(m.available, true);
  assert.deepEqual([m.runs, m.runsPerPreset, m.seedsPer], [40, 5, 1]);
  assert.deepEqual(m.presetOrder, PRESETS);
  for (const id of PRESETS) {
    const p = m.presets[id];
    for (const side of ["on", "off"]) {
      const s = p[side], w = `${id} ${side}`;
      assert.equal(s.runs, 5, w);
      assert.equal(Object.values(s.outcomes).reduce((a, b) => a + b, 0), 5, w);
      // every first order was declared or not; a declaration follows an order; shares over their own counts
      assert.ok(s.delay.n > 0, `${w}: martial law was ordered`);
      assert.equal(s.delay.n, s.declared.n + s.declared.undeclared, w);
      assert.ok(s.delay.n <= s.orders && s.forced.declarations <= s.orders, w);
      assert.ok(s.delay.min >= 0 && s.delay.median >= s.delay.min && s.delay.p90 >= s.delay.median, `${w}: ${JSON.stringify(s.delay)}`);
      assert.ok(s.forced.forced <= s.forced.declarations && s.forced.share >= 0 && s.forced.share <= 1, w);
      assert.ok(s.coverup.announced > 0 && s.coverup.coverups <= s.coverup.announced, w);
    }
    // the option took effect: every declaration with it on carries the report it was ordered on, none with it off;
    // and with it on the count is the end of an earlier day, so martial law comes a day after detection at the earliest
    assert.equal(p.on.basis, p.on.forced.declarations, `${id}: basis on every declaration with the option on`);
    assert.equal(p.off.basis, 0, `${id}: no basis with the option off`);
    assert.ok(p.on.delay.min >= 1, `${id}: an order on the day of detection with the option on (${p.on.delay.min})`);
  }
  // an engine without the ownFigures hook: every row n/a, nothing run
  const v7 = await runRealism({ ...BASELINE_V7, seeds: 2, only: ["knowledge"] });
  assert.deepEqual(v7.rows.map((r) => r.id), KNOWLEDGE_IDS);
  for (const r of v7.rows) assert.ok(r.value === null && /^n\/a \(engine has no ownFigures hook\)$/.test(r.display), `${r.id}: ${r.display}`);
  assert.equal(v7.metrics.knowledge.available, false);
  console.log(`# H-12 knowledge, 2 seeds (40 runs): ${ms.toFixed(0)} ms; ${res.rows.map((r) => `${r.id}: ${r.display}`).join(" | ")}`);
});

test("H-12 --baseline-v8 names tools/baseline-v8/, the engine and ZDATA that tools/realism-v8.json measured (docs/package-9-plan.md §5.3 steps 5-6)", async (t) => {
  const o = parseArgs(["--baseline-v8"]);
  assert.deepEqual([o.engine, o.zdata], [resolve(root, "tools/baseline-v8/sim.js"), resolve(root, "tools/baseline-v8/zdata.json")]);
  assert.deepEqual({ ...BASELINE_V8 }, { engine: "tools/baseline-v8/sim.js", zdata: "tools/baseline-v8/zdata.json" });
  assert.ok(Object.isFrozen(BASELINE_V8));
  const help = spawnSync(process.execPath, [resolve(root, "tools/realism.mjs"), "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--baseline-v8 +the engine as published after package 9 \(tools\/baseline-v8\/sim\.js \+ tools\/baseline-v8\/zdata\.json/);
  assert.match(help.stdout, /--only: heldout \(HELD-OUT\) and knowledge/);
  const missing = [BASELINE_V8.engine, BASELINE_V8.zdata, "tools/realism-v8.json"].filter((f) => !existsSync(resolve(root, f)));
  if (missing.length) { t.skip(`no ${missing.join(", ")} yet (written at docs/package-9-plan.md §5.3 steps 5-6)`); return; }
  // the frozen engine has the hook; only the engine block and the non-held-out rows are read; no held-out value is printed
  assert.ok("ownFigures" in createRequire(import.meta.url)(resolve(root, BASELINE_V8.engine)).DEFAULT_PARAMS, "tools/baseline-v8/sim.js has the ownFigures hook");
  const j = JSON.parse(readFileSync(resolve(root, "tools/realism-v8.json"), "utf8"));
  assert.equal(sha(readFileSync(resolve(root, BASELINE_V8.engine))), j.engine.simSha256, "tools/baseline-v8/sim.js");
  const { zdataHash } = await import("../tools/zdata.mjs");
  assert.equal(zdataHash(JSON.parse(readFileSync(resolve(root, BASELINE_V8.zdata), "utf8"))), j.engine.zdataSha256, "tools/baseline-v8/zdata.json");
  const rows = j.rows.filter((r) => !r.heldOut);
  for (const r of rows.filter((x) => !x.hidden && x.status)) assert.ok(Array.isArray(r.checks) && "near" in r, `${r.id}: checks and near`);
  tailShape(rows.find((r) => r.id === "tail.brazil"));
});

// ------------------------------------------------------------------ package 11 (H-13 to H-17: pathogen mode, plan §5.5, §5.7, §5.8, plan section 9)
// docs/package-11-plan.md. H-13: a 2-seed --only pathogen run (in a child under tools/heldout-guard.mjs) gives the
// in-sample rows and the pass-line rows with their ids; no value is pinned. H-14: the pathogen held-out rows on a synthetic
// in-memory reference (made-up countries and dates; plan H7), with the COVID-19-like and H1N1-like presets in place of
// the held-out ones (EF-18: no SARS-like or mpox-like world run before the measurement), in a child under the guard:
// labels, heldOut, no target, outside every pass count; the refusals fail closed (0 seeds, a context that cannot run a
// world, and EF-18's trap on the engine: no SARS-like or mpox-like world can be made even if a refusal regressed) and go
// by the reference's synthetic marker, however it arrives (H-17b). H-15: the guard's package-11 extensions (J25), the
// plain read of tools/heldout-refs.mjs and every held-out name in any case of its letters, the variants on a stand-in
// tree, and (R-H's second review) no copy, move or link of a held-out file, and no file made under a held-out name, by
// every fs call that can (on the stand-in tree only). H-16: the metric lists, DATA_FILES and the flags. H-18: the
// harness's held-out interlock (--heldout and ZED_HELDOUT_AUTHORISED), on a stand-in tree. H-17: harness non-regression: (a)
// under the guard, the edited harness's default-list rows on engine v8 equal the guard-safe default-list rows of engine
// v8 (tools/realism-p9-after.json, 40 seeds; the procedure of SPEC.md "What may be tuned" step 2), the perf rows'
// timings apart; (b) on H-14's synthetic reference, the zombie held-out row code of the plan commit's
// tools/realism.mjs (git show) and of the edited one give byte-identical rows. No test here reads a real held-out
// reference or computes a pathogen held-out row from one. Appended at the end of the file so that no line the
// citation ledger pins moves.
const P11_PLAN_COMMIT = "37edf92a95cf3feeac1abba2c944adde4d7d9e9b"; // docs/package-11-plan.md committed; tools/realism.mjs as package 10 accepted it
const REALISM_URL = pathToFileURL(resolve(root, "tools/realism.mjs")).href;
const PG_SUB = ["deltaZombie", "originSkill", "timing", "firstReport"];
const PG_IDS = ["covid", "h1n1"].flatMap((d) => ["map", "full", ...PG_SUB, "ni", "rho70"].map((k) => `pathogen.${d}.${k}`));
const PG_PASS_IDS = ["covid", "h1n1"].flatMap((d) => [`pathogen.${d}.ni`, `pathogen.${d}.rho70`]);
const HELD_IDS6 = ["sarsMap", "sarsFull", "sarsHK", "mpoxMap", "mpoxFull", "mpoxNGA"];
const PG_HELD_IDS = [...HELD_IDS6.flatMap((id) => [`pathogen.heldout.${id}`, ...PG_SUB.map((k) => `pathogen.heldout.${id}.${k}`)]), "pathogen.rep.sars"];
// The synthetic held-out reference (plan H7): the shape of the held-out references (origin, month, t0, dates, fold,
// variants "hk" and "nga" with their origin, month, t0 and exclusions), with made-up dates in 2041, an arbitrary set of
// countries, two made-up codes (QZA folds into ARG; QZB folds into the made-up QZC and is never scored) and origins
// unrelated to SARS or mpox. The "nga" slot's origin is Germany, one of the §7 set's control origins, so that originSkill
// drops it there.
function syntheticHeldOut() {
  const day = (base, k) => new Date(Date.parse(base) + k * 864e5).toISOString().slice(0, 10);
  const pick = (isos, base, mul) => Object.fromEntries(isos.map((iso, k) => [iso, day(base, (k * mul) % 89)]));
  const A = ["ARG", "AUS", "AUT", "BEL", "BRA", "CAN", "CHL", "COL", "CZE", "DNK", "EGY", "ESP", "FIN", "FRA", "GRC", "HUN", "IDN",
    "IND", "IRL", "ISR", "ITA", "JPN", "KEN", "KOR", "MAR", "MYS", "NGA", "NOR", "NZL", "PER", "PHL", "POL", "ROU", "SWE", "THA", "TUR",
    "UKR", "USA", "VNM", "ZAF"];
  const B = ["ARG", "AUS", "BEL", "BRA", "CAN", "COL", "DEU", "DNK", "ESP", "FRA", "GBR", "IND", "IRL", "ITA", "JPN", "MEX", "NGA", "NLD",
    "NOR", "PER", "POL", "PRT", "SWE", "THA", "USA", "ZAF"];
  const note = "synthetic (test/realism.test.mjs H-14, H-17b): made-up countries and dates, not a reference";
  return {
    sars: { synthetic: note, origin: "NZL", month: 2, t0: "2041-02-01", dates: { ...pick(A, "2041-02-10", 37), QZA: "2041-02-11", QZB: "2041-03-30" },
      fold: { QZA: "ARG", QZB: "QZC" }, variants: [{ id: "hk", origin: "CHL", month: 5, t0: "2041-05-01", exclude: ["NZL", "CHL"] }] },
    mpox: { synthetic: note, origin: "PRT", month: 7, t0: "2041-07-01", dates: pick(B, "2041-07-05", 23), fold: {},
      variants: [{ id: "nga", origin: "DEU", month: 6, t0: "2041-06-01" }] },
  };
}
// EF-18's trap (R-H's second review): it makes the refusal probes of H-14 and H-17b fail closed. It wraps the engine's
// two world-making entry points on its module object (createSim, and runHeadless, which calls the engine's own
// createSim), so that a world in pathogen mode whose disease is not an in-sample preset (COVID-19-like, H1N1-like),
// a SARS-like or mpox-like one above all, throws before it is made, whatever code path asks for it; zombie worlds pass.
// Returns {hits, restore}. Its source is also run in H-14's child (Function.prototype.toString), on the module object the
// harness's loadEngine then gets from the require cache.
function ef18Trap(ZSim) {
  const PG = ZSim.PATHOGEN, keys = PG.PARAM_META.filter((m) => m.group === "disease").map((m) => m.key);
  const inSample = (p) => !(p && (p.model === PG.DEFAULT_PARAMS.model || keys.some((k) => k in p))) || ["covid", "h1n1"].includes(PG.presetOf(p));
  const orig = { createSim: ZSim.createSim, runHeadless: ZSim.runHeadless }, state = { hits: 0 };
  for (const name of Object.keys(orig)) {
    ZSim[name] = function ef18(world, params, ...rest) {
      if (!inSample(params)) { state.hits++; throw new Error(`EF-18 trap: ${name} would have made a world with a disease other than the in-sample presets`); }
      return orig[name].call(this, world, params, ...rest);
    };
  }
  state.restore = () => { Object.assign(ZSim, orig); };
  return state;
}
// The trap's own check, failing closed: each call passes no world (null), so that a trap that ever missed would meet the
// engine's refusal of a missing world on its first line ("a world from ZSim.createWorld is required"), never a world.
// Returns {"createSim sars": "trapped" | …}.
function ef18SelfTest(ZSim) {
  const PG = ZSim.PATHOGEN, out = {};
  for (const id of ["sars", "mpox"]) {
    const p = { ...PG.DEFAULT_PARAMS, ...PG.PRESETS[id].params };
    for (const [name, call] of [["createSim", () => ZSim.createSim(null, p, 1, { history: false })], ["runHeadless", () => ZSim.runHeadless(null, p, 1, "CHN")]]) {
      try { call(); out[`${name} ${id}`] = "made"; } catch (e) { out[`${name} ${id}`] = /^EF-18 trap/.test(e.message) ? "trapped" : `error ${e.name}`; }
    }
  }
  return out;
}
const EF18_SELF = { "createSim sars": "trapped", "runHeadless sars": "trapped", "createSim mpox": "trapped", "runHeadless mpox": "trapped" };

// H-17a's 40-seed default-list run on engine v8, under the guard, started at load when selected. It runs as three children,
// each a group of the default list (the waves runs' three metrics together, as they share their runs; tail with micro, which
// reads the tail runs), so that it takes about as long as the regions metric, not the whole list: every metric's rows
// depend only on the engine, the data and the seed count, so the groups' rows, in METRICS order, are the list's rows.
const H17A = "H-17a harness non-regression: under the guard the edited harness's default-list rows on engine v8 equal tools/realism-p9-after.json's (40 seeds), perf timings apart";
const H17A_GROUPS = [["waves", "behaviour", "regions"], ["personalities", "perf", "tail", "micro", "official"],
  ["covid", "h1n1", "climate", "borders", "flights", "detection", "demo", "cordons", "denial", "sea", "islands", "observe"]];
const H17A_SCRIPT = (only) => `
import { runRealism, BASELINE_V8 } from ${JSON.stringify(REALISM_URL)};
const res = await runRealism({ engine: BASELINE_V8.engine, zdata: BASELINE_V8.zdata, seeds: 40, only: ${JSON.stringify(only)} });
process.stdout.write(JSON.stringify({ engine: res.engine, options: res.options, rows: res.rows }));
`;
let h17a = null;
const startH17a = () => (h17a ||= Promise.all(H17A_GROUPS.map((g) => runNode([...GUARD, "--input-type=module", "-e", H17A_SCRIPT(g)]))));
if (selected(H17A)) startH17a();

test("H-13 pathogen (in-sample): a 2-seed --only pathogen run under the guard gives the in-sample and pass-line rows; zombie counts unchanged; n/a on --baseline-v8", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-h13-")), json = join(tmp, "pathogen.json");
  try {
    const r = await runNode([...GUARD, "tools/realism.mjs", "--only", "pathogen", "--seeds", "2", "--json", json]);
    assert.equal(r.code, 0, `realism --only pathogen under the guard: ${r.err.slice(-600)}`);
    assert.match(r.out, /Pathogen mode, its own pass count \(plan J23\): \d+ PASS, \d+ WARN, \d+ FAIL of 4 rows with a target/);
    assert.match(r.out, /^0 PASS, 0 WARN, 0 FAIL of 0 rows with a target$/m);
    const j = JSON.parse(readFileSync(json, "utf8"));
    assert.deepEqual(j.options.only, ["pathogen"]);
    assert.equal(j.options.heldout, false);
    assert.equal(j.references.heldOut, null);
    assert.ok(!/"heldOut"\s*:\s*true/.test(readFileSync(json, "utf8")), "the in-sample file is guard-safe");
    assert.deepEqual(j.rows.map((x) => x.id), PG_IDS);
    for (const x of j.rows) {
      assert.equal(x.tally, "pathogen", x.id);
      assert.equal(x.metric, "pathogen", x.id);
      assert.ok(!x.heldOut, `${x.id} is in-sample`);
      assert.ok(typeof x.display === "string" && x.display && !/^n\/a/.test(x.display), `${x.id}: ${x.display}`);
      assert.ok(typeof x.value === "number" && Number.isFinite(x.value), `${x.id}: a value`);
      if (PG_PASS_IDS.includes(x.id)) {
        assert.ok(["PASS", "FAIL"].includes(x.status), `${x.id}: ${x.status}`);
        assert.ok(Array.isArray(x.checks) && x.checks.length === 2 && x.checks.every((c) => c.type === "rho" && c.kind === "rho"), `${x.id}: checks`);
        assert.ok("near" in x, `${x.id}: near`);
      } else {
        assert.equal(x.status, null, x.id);
        assert.equal(x.target, "report", x.id);
        assert.ok(!("checks" in x) && !("near" in x), `${x.id}: no checks`);
      }
    }
    // the main rows carry the arrival fields and the preset; the sub-rows both sets
    for (const d of ["covid", "h1n1"]) {
      for (const s of ["map", "full"]) {
        const x = j.rows.find((y) => y.id === `pathogen.${d}.${s}`);
        assert.equal(x.preset, d);
        assert.ok(x.keys.length === x.n && x.simSeeds.length === 2 && x.real.length === x.n && x.ci90.length === 2, `${x.id}: arrival fields`);
        assert.ok(Array.isArray(x.deltaPax.ci90) && typeof x.deltaPax.d === "number", `${x.id}: Δ against the airport baseline`);
      }
      const dz = j.rows.find((y) => y.id === `pathogen.${d}.deltaZombie`), ni = j.rows.find((y) => y.id === `pathogen.${d}.ni`);
      assert.equal(ni.status, dz.map.ci90[0] >= -0.05 && dz.full.ci90[0] >= -0.05 ? "PASS" : "FAIL", `${d}: ni follows the lower bounds`);
      const os = j.rows.find((y) => y.id === `pathogen.${d}.originSkill`);
      assert.deepEqual(os.map.controls.map((c) => c.iso3), ["BRA", "IND", "NGA", "DEU", "JPN"]);
      const fr = j.rows.find((y) => y.id === `pathogen.${d}.firstReport`);
      assert.equal(fr.orders, d === "covid" ? 1 : 0, `${d}: orders at PATHOGEN.ordersFor (COVID-19-like Late, H1N1-like Never; plan §5.1)`);
      assert.deepEqual(j.metrics.pathogen[d].runPresets, [d], `${d}: every run used its own preset`);
      assert.ok(!("simSeeds" in j.metrics.pathogen[d].sets.map.score), "the JSON metrics keep summaries");
    }
    assert.equal(passCount(j.rows).withTarget, 0, "the zombie count holds no pathogen row");
    assert.deepEqual(nearRows(j.rows), []);
    const pc = passCount(j.rows, "pathogen");
    assert.deepEqual([pc.withTarget, pc.heldOut, pc.pass + pc.fail + pc.warn], [4, 0, 4]);
    // deltaZombie pairs each preset row with the zombie instrument's row on the same countries (2 seeds, this engine)
    const z = await runRealism({ seeds: 2, only: ["covid", "h1n1"] });
    for (const d of ["covid", "h1n1"]) {
      const dz = j.rows.find((y) => y.id === `pathogen.${d}.deltaZombie`);
      assert.equal(rnd3(dz.map.zombieRho), z.rows.find((y) => y.id === `${d}.rho`).value, `${d}: the zombie map-set ρ`);
      assert.equal(rnd3(dz.full.zombieRho), z.rows.find((y) => y.id === `${d}.full`).value, `${d}: the zombie full-set ρ`);
      assert.deepEqual(j.rows.find((y) => y.id === `pathogen.${d}.map`).keys, z.rows.find((y) => y.id === `${d}.rho`).keys, `${d}: same countries`);
    }
    // an engine without pathogen mode: every row n/a, the pass-line rows n/a, nothing run
    const v8 = await runRealism({ ...BASELINE_V8, seeds: 2, only: ["pathogen"] });
    assert.deepEqual(v8.rows.map((x) => x.id), PG_IDS);
    for (const x of v8.rows) assert.ok(x.value === null && x.display === "n/a (engine has no pathogen mode)", `${x.id}: ${x.display}`);
    assert.deepEqual(passCount(v8.rows, "pathogen").na, 4);
    console.log(`# H-13 pathogen, 2 seeds: ${j.runtimeMs} ms; ${j.rows.filter((x) => x.status).map((x) => `${x.id} ${x.status}`).join(", ")}`);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});
const rnd3 = (x) => Math.round(x * 1e3) / 1e3;

test("H-14 pathogenHeldout on a synthetic in-memory reference (under the guard; in-sample presets only): labels, heldOut, no target, outside every pass count", async () => {
  const script = `
import { createRequire } from "node:module";
import { runRealism, passCount, nearRows, formatTable, compareResults, pathogenHeldoutMetric, loadEngine, context } from ${JSON.stringify(REALISM_URL)};
// EF-18's trap, set on the engine's module object before anything runs: loadEngine (here and in runRealism) takes that
// object from the require cache, so no SARS-like or mpox-like world can be made in this child, whatever regressed
const engine = createRequire(${JSON.stringify(REALISM_URL)})(${JSON.stringify(resolve(root, "src/sim.js"))});
const ef18 = (${ef18Trap.toString()})(engine);
const ef18Self = (${ef18SelfTest.toString()})(engine), selfHits = ef18.hits;
const syn = ${JSON.stringify(syntheticHeldOut())};
const errors = {};
const ctx = context(await loadEngine({}));
const sarsLike = ctx.ZSim.PATHOGEN.PRESETS.sars.params;
// The refusal probes fail closed (R-H): 0 seeds, a context whose createSim and runHeadless throw, and EF-18's trap
// beneath it, so that a refusal that ever regressed could not run a world (EF-18) before the assertion fails.
const noWorld = () => { throw new Error("H-14 trap: a world would have run"); };
const trap = { ...ctx, cache: new Map(), ZSim: Object.create(ctx.ZSim, { createSim: { value: noWorld }, runHeadless: { value: noWorld } }) };
const marked = { sars: syn.sars, mpox: { ...syn.mpox, synthetic: undefined } }; // the marker on one reference only
for (const [name, held, opts] of [["synthetic without presets", syn, { synthetic: true }], ["presets without synthetic", null, { presets: { sars: "covid", mpox: "h1n1" } }],
  ["a SARS-like preset", syn, { synthetic: true, presets: { sars: "sars", mpox: "h1n1" } }], ["an mpox-like preset", syn, { synthetic: true, presets: { sars: "covid", mpox: "mpox" } }],
  ["SARS-like values as an object", syn, { synthetic: true, presets: { sars: { ...sarsLike }, mpox: "h1n1" } }],
  // a reference that carries the synthetic marker is synthetic however it arrives (not passed as heldOutRefs)
  ["marked reference, registered presets", syn, {}], ["one reference marked, registered presets", marked, {}],
  ["marked reference, a SARS-like preset", syn, { presets: { sars: "sars", mpox: "h1n1" } }],
  ["marked reference, an mpox-like preset", marked, { presets: { sars: "covid", mpox: "mpox" } }]]) {
  try { pathogenHeldoutMetric(trap, held, 0, opts); errors[name] = "ran"; } catch (e) { errors[name] = String(e.message); }
}
const res = await runRealism({ seeds: 2, only: ["heldout", "pathogenHeldout"], heldOutRefs: syn, pathogenHeldoutPresets: { sars: "covid", mpox: "h1n1" } });
process.stdout.write(JSON.stringify({ ef18: { self: ef18Self, hits: ef18.hits - selfHits, sameEngine: ctx.ZSim === engine },
  errors, options: res.options, references: res.references, rows: res.rows, metrics: res.metrics.pathogenHeldout,
  countZ: passCount(res.rows), countP: passCount(res.rows, "pathogen"), nearZ: nearRows(res.rows), nearP: nearRows(res.rows, "pathogen"),
  table: formatTable(res), cmpNo: compareResults(res, res), cmpYes: compareResults(res, res, { heldout: true }) }));
`;
  const r = await runNode([...GUARD, "--input-type=module", "-e", script]);
  assert.equal(r.code, 0, `the synthetic run under the guard: ${r.err.slice(-800)}`);
  const j = JSON.parse(r.out);
  // EF-18 and H7: a synthetic reference runs only with in-sample presets, and in-sample presets only on a synthetic reference
  assert.match(j.errors["synthetic without presets"], /needs pathogenHeldoutPresets .*EF-18/);
  assert.match(j.errors["presets without synthetic"], /for a synthetic held-out reference only/);
  for (const k of ["a SARS-like preset", "an mpox-like preset", "SARS-like values as an object", "marked reference, a SARS-like preset",
    "marked reference, an mpox-like preset"]) assert.match(j.errors[k], /no SARS-like or mpox-like preset \(plan EF-18\)/, k);
  for (const k of ["marked reference, registered presets", "one reference marked, registered presets"]) assert.match(j.errors[k], /needs pathogenHeldoutPresets .*EF-18/, k);
  assert.ok(!Object.values(j.errors).some((e) => /H-14 trap|EF-18 trap/.test(e)), "no refusal probe reached a world run");
  // EF-18's trap held: it stops a SARS-like and an mpox-like world before it is made; the harness ran on the trapped
  // engine; and nothing in this child asked for such a world
  assert.deepEqual(j.ef18.self, EF18_SELF);
  assert.equal(j.ef18.sameEngine, true, "the harness's engine is the trapped module object");
  assert.equal(j.ef18.hits, 0, "no SARS-like or mpox-like world was asked for");
  assert.deepEqual(j.metrics.presets, { sars: "covid", mpox: "h1n1" });
  assert.deepEqual([...j.metrics.runPresets].sort(), ["covid", "h1n1"], "no SARS-like or mpox-like run");
  assert.equal(j.metrics.synthetic, true);
  assert.deepEqual(j.references.heldOut, ["synthetic in-memory reference (tests)"]);
  assert.equal(j.options.heldout, true);
  // the rows: the zombie held-out rows, then the pathogen held-out rows and their sub-rows, then the SARS reporting row
  assert.deepEqual(j.rows.map((x) => x.id), [...HELD_IDS6.map((id) => `heldout.${id}`), ...PG_HELD_IDS]);
  for (const x of j.rows.filter((y) => y.id.startsWith("pathogen."))) {
    assert.equal(x.heldOut, true, x.id);
    assert.ok(!("target" in x), `${x.id} has no target`);
    assert.equal(x.status, null, x.id);
    assert.ok(!("checks" in x) && !("near" in x), `${x.id}: no checks`);
    assert.equal(x.tally, "pathogen", x.id);
    assert.equal(x.metric, "pathogenHeldout", x.id);
    assert.ok(x.label.startsWith("[synthetic reference] "), `${x.id}: ${x.label}`);
    assert.ok(typeof x.display === "string" && x.display && !/^n\/a/.test(x.display), `${x.id}: ${x.display}`);
    assert.ok(typeof x.value === "number" && Number.isFinite(x.value), `${x.id}: a value`);
  }
  for (const id of HELD_IDS6) {
    const x = j.rows.find((y) => y.id === `pathogen.heldout.${id}`), zr = j.rows.find((y) => y.id === `heldout.${id}`);
    assert.match(x.display, /^(= map set: )?ρ -?\d\.\d{1,3} \[/, `${id}: the display leads with ρ (spec-check item 15)`);
    assert.ok(x.label.includes(id.startsWith("sars") ? "COVID-19-like (2020) preset" : "2009 H1N1-like preset"), x.label);
    assert.deepEqual(x.keys, zr.keys, `${id}: the zombie row's countries`);
    assert.equal(rnd3(j.rows.find((y) => y.id === `pathogen.heldout.${id}.deltaZombie`).zombieRho), zr.value, `${id}: paired with the zombie row`);
    const ctl = j.rows.find((y) => y.id === `pathogen.heldout.${id}.originSkill`).controls.map((c) => c.iso3);
    assert.deepEqual(ctl, id === "mpoxNGA" ? ["BRA", "IND", "NGA", "JPN"] : ["BRA", "IND", "NGA", "DEU", "JPN"], `${id}: the control that is the origin is dropped`);
    assert.equal(j.rows.find((y) => y.id === `pathogen.heldout.${id}.firstReport`).orders, id.startsWith("sars") ? 1 : 0, `${id}: ordersFor (synthetic presets)`);
  }
  // the variants: the made-up codes are never scored; the "hk" slot drops its exclusions
  const hk = j.rows.find((y) => y.id === "pathogen.heldout.sarsHK"), sm = j.rows.find((y) => y.id === "pathogen.heldout.sarsMap");
  assert.ok(!hk.keys.includes("NZL") && !hk.keys.includes("CHL") && sm.keys.includes("CHL") && !sm.keys.includes("NZL"));
  assert.ok(![...hk.keys, ...sm.keys].some((k) => /^QZ/.test(k)));
  const rep = j.rows.find((y) => y.id === "pathogen.rep.sars");
  assert.ok(rep.perCase.median > 0 && rep.perDeath.n >= 0 && rep.orders === 1, JSON.stringify(rep));
  // outside every pass count; the table and --compare treat them as held out
  assert.deepEqual([j.countZ.withTarget, j.countZ.heldOut, j.countP.withTarget, j.countP.heldOut], [0, 6, 0, PG_HELD_IDS.length]);
  assert.deepEqual([j.nearZ, j.nearP], [[], []]);
  assert.match(j.table, /HELD-OUT \(report only\)/);
  assert.match(j.table, new RegExp(`Pathogen mode, its own pass count \\(plan J23\\): 0 PASS, 0 WARN, 0 FAIL of 0 rows with a target; ${PG_HELD_IDS.length} held-out rows`));
  assert.ok(!j.cmpNo.includes("[synthetic reference]") && j.cmpYes.includes("[synthetic reference]"));
});

test("H-15 the guard (J25): data/raw/owid-mpox* is unreadable; tools/heldout-refs.mjs cannot be read, imported or required, also from a worker thread or in another case; no held-out file can be copied, moved or linked", () => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-h15-"));
  try {
    const link = join(tmp, "refs-link.mjs");
    symlinkSync(resolve(root, "tools/heldout-refs.mjs"), link);
    // A scratch tree laid out like the repository, with stand-ins (no held-out flag, no held-out byte) under the held-out
    // names: the case-variant probes (R-H) and the plain read of the module run here, so that a guard that ever regressed
    // would open a stand-in, never a held-out file.
    const { mkdirSync } = createRequire(import.meta.url)("node:fs");
    const tree = join(tmp, "tree");
    for (const d of ["data/raw", "data/reference", "tools", "clean", "flagged", "out/tools"]) mkdirSync(join(tree, d), { recursive: true });
    // clean/ holds no held-out name or flag; flagged/ a made-up file with the held-out flag (rule 2); out/ receives copies
    const stand = { "data/raw/owid-mpox.csv": "stand-in,1\n", "data/raw/other.csv": "stand-in,1\n",
      "data/reference/sars-2003-first-onset.json": "{\"standIn\": 1}", "data/reference/mpox-2022-first-cases.json": "{\"standIn\": 1}",
      "tools/realism-v9.json": "{\"standIn\": 1}", "tools/heldout-ladder.json": "{\"standIn\": 1}",
      "tools/heldout-refs.mjs": "export const standIn = 1;\n", "tools/other.mjs": "export const standIn = 1;\n",
      "clean/a.csv": "a,1\n", "clean/b.json": "{\"b\": 1}", "flagged/rows.json": "{\"rows\": [{\"id\": \"made-up\", \"heldOut\": true}]}" };
    for (const [f, text] of Object.entries(stand)) writeFileSync(join(tree, f), text);
    // whether this volume ignores case (macOS's APFS by default): then every case variant below names the stand-in
    const ci = existsSync(join(tree, "TOOLS/Other.mjs"));
    // the child prints only "read", "loaded", "blocked" or an error code per case, never a byte of a file
    const script = `
import fs from "node:fs";
import { copyFileSync as copyFileSyncNamed } from "node:fs";
import { rename as renameNamed } from "node:fs/promises";
import { createRequire } from "node:module";
import { Worker } from "node:worker_threads";
import { pathToFileURL } from "node:url";
const root = process.cwd(), refs = pathToFileURL(root + "/tools/heldout-refs.mjs").href, out = {};
const st = (e) => (/heldout-guard/.test(e.message) ? "blocked" : "error " + (e.code || e.message.slice(0, 40)));
const imp = async (k, spec) => { try { await import(spec); out[k] = "loaded"; } catch (e) { out[k] = st(e); } };
const rd = async (k, f) => { try { await f(); out[k] = "read"; } catch (e) { out[k] = st(e); } };
await rd("readFileSync data/raw/owid-mpox.csv", () => fs.readFileSync("data/raw/owid-mpox.csv"));
await rd("promises.readFile data/raw/./owid-mpox.csv", () => fs.promises.readFile(root + "/data/raw/./owid-mpox.csv"));
await rd("openSync data/raw/owid-mpox.csv", () => fs.closeSync(fs.openSync("data/raw/owid-mpox.csv", "r")));
await imp("import tools/heldout-refs.mjs", refs);
await imp("import with a query", refs + "?h15");
await imp("import through ..", pathToFileURL(root + "/tools/../tools/heldout-refs.mjs").href);
await imp("import through a link", pathToFileURL(process.argv[1]).href);
try { createRequire(root + "/x.cjs")("./tools/heldout-refs.mjs"); out["require"] = "loaded"; } catch (e) { out["require"] = st(e); }
// a worker from code is refused (Node never preloads the guard there); one from a URL with its own flags gets the guard
for (const [k, o] of [["worker from code", { eval: true }], ["worker from code, own execArgv", { eval: true, execArgv: [] }]]) {
  try { const w = new Worker("1", o); await w.terminate(); out[k] = "started"; } catch (e) { out[k] = st(e); }
}
const src = "import { parentPort } from 'node:worker_threads'; import(" + JSON.stringify(refs) + ").then(() => parentPort.postMessage('loaded'), " +
  "(e) => parentPort.postMessage(/heldout-guard/.test(e.message) ? 'blocked' : 'error'))";
for (const [k, o] of [["worker from a URL", {}], ["worker from a URL, own execArgv", { execArgv: [] }]]) {
  const w = new Worker(new URL("data:text/javascript," + encodeURIComponent(src)), o);
  out[k] = await new Promise((r) => { w.on("message", r); w.on("error", (e) => r("error " + e.message.slice(0, 40))); });
  await w.terminate();
}
await rd("readFileSync data/countries.json", () => fs.readFileSync("data/countries.json"));
await imp("import tools/realism.mjs", pathToFileURL(root + "/tools/realism.mjs").href);
// the stand-in tree (process.argv[2]): other cases of the held-out names, and the module read as text; each message
// names the rule that refused it
const tree = process.argv[2], T = (f) => tree + "/" + f;
const RULES = / (is a held-out reference|holds held-out rows|is the raw series of a held-out reference|builds the held-out references)$/;
const why = (e) => (/heldout-guard/.test(e.message) ? "blocked: " + (RULES.test(e.message) ? e.message.match(RULES)[1] : e.message) : "error " + (e.code || e.message.slice(0, 40)));
const rdw = async (k, f) => { try { await f(); out[k] = "read"; } catch (e) { out[k] = why(e); } };
const impw = async (k, spec) => { try { await import(spec); out[k] = "loaded"; } catch (e) { out[k] = why(e); } };
await rdw("tree: readFileSync data/raw/OWID-mpox.csv", () => fs.readFileSync(T("data/raw/OWID-mpox.csv")));
await rdw("tree: readFileSync data/RAW/owid-mpox.csv", () => fs.readFileSync(T("data/RAW/owid-mpox.csv")));
await rdw("tree: promises.readFile Data/Raw/Owid-Mpox.csv", () => fs.promises.readFile(T("Data/Raw/Owid-Mpox.csv")));
await rdw("tree: readFileSync DATA/Reference/SARS-2003-first-onset.json", () => fs.readFileSync(T("DATA/Reference/SARS-2003-first-onset.json")));
await rdw("tree: openSync data/reference/Mpox-2022-first-cases.json", () => fs.closeSync(fs.openSync(T("data/reference/Mpox-2022-first-cases.json"), "r")));
await rdw("tree: readFileSync TOOLS/Realism-V9.json", () => fs.readFileSync(T("TOOLS/Realism-V9.json")));
await rdw("tree: readFileSync tools/HELDOUT-LADDER.json", () => fs.readFileSync(T("tools/HELDOUT-LADDER.json")));
await rdw("tree: readFileSync tools/heldout-refs.mjs", () => fs.readFileSync(T("tools/heldout-refs.mjs")));
await rdw("tree: createReadStream TOOLS/Heldout-Refs.mjs", () => new Promise((ok, no) => { try { const s = fs.createReadStream(T("TOOLS/Heldout-Refs.mjs")); s.on("error", no); s.on("end", ok); s.resume(); } catch (e) { no(e); } }));
await impw("tree: import TOOLS/heldout-refs.mjs", pathToFileURL(T("TOOLS/heldout-refs.mjs")).href);
await impw("tree: import tools/Heldout-Refs.mjs", pathToFileURL(T("tools/Heldout-Refs.mjs")).href);
try { createRequire(T("x.cjs"))("./TOOLS/HELDOUT-REFS.MJS"); out["tree: require TOOLS/HELDOUT-REFS.MJS"] = "loaded"; } catch (e) { out["tree: require TOOLS/HELDOUT-REFS.MJS"] = why(e); }
await rdw("tree: readFileSync data/RAW/other.csv", () => fs.readFileSync(T("data/RAW/other.csv")));
await impw("tree: import TOOLS/Other.mjs", pathToFileURL(T("TOOLS/Other.mjs")).href);
// R-H's second review: no copy, move or link gives a held-out file another name, and no file is made under a held-out
// name; each call on the stand-in tree, with the rule that refuses it ("inside": a folder that holds such a file); the
// controls act on other files as before
const whyA = (e) => (/heldout-guard/.test(e.message) ? (/ holds .+, which /.test(e.message) ? "blocked inside: " : "blocked: ") +
  (RULES.test(e.message) ? e.message.match(RULES)[1] : e.message) : "error " + (e.code || e.message.slice(0, 40)));
const cb = (f) => new Promise((ok, no) => { try { f((e) => (e ? no(e) : ok())); } catch (e) { no(e); } });
const act = async (k, f) => { try { await f(); out["alias: " + k] = "done"; } catch (e) { out["alias: " + k] = whyA(e); } };
await act("openAsBlob data/raw/owid-mpox.csv", () => fs.openAsBlob(T("data/raw/owid-mpox.csv")));
await act("readFile data/reference/mpox-2022-first-cases.json", () => cb((d) => fs.readFile(T("data/reference/mpox-2022-first-cases.json"), d)));
await act("open tools/realism-v9.json", () => cb((d) => fs.open(T("tools/realism-v9.json"), "r", (e, fd) => (e ? d(e) : fs.close(fd, d)))));
await act("promises.open tools/heldout-ladder.json", async () => { const h = await fs.promises.open(T("tools/heldout-ladder.json"), "r"); await h.close(); });
await act("copyFileSync data/reference/sars-2003-first-onset.json", () => fs.copyFileSync(T("data/reference/sars-2003-first-onset.json"), T("out/a.json")));
await act("copyFile tools/heldout-refs.mjs", () => cb((d) => fs.copyFile(T("tools/heldout-refs.mjs"), T("out/b.mjs"), d)));
await act("promises.copyFile tools/heldout-ladder.json", () => fs.promises.copyFile(T("tools/heldout-ladder.json"), T("out/c.json")));
await act("cpSync tools/realism-v9.json", () => fs.cpSync(T("tools/realism-v9.json"), T("out/d.json")));
await act("cpSync data/raw (a folder)", () => fs.cpSync(T("data/raw"), T("out/raw"), { recursive: true }));
await act("cp data/reference (a folder)", () => cb((d) => fs.cp(T("data/reference"), T("out/ref"), { recursive: true }, d)));
await act("promises.cp flagged (a folder; rule 2)", () => fs.promises.cp(T("flagged"), T("out/flagged"), { recursive: true }));
await act("linkSync data/reference/mpox-2022-first-cases.json", () => fs.linkSync(T("data/reference/mpox-2022-first-cases.json"), T("out/h.dat")));
await act("link data/raw/owid-mpox.csv", () => cb((d) => fs.link(T("data/raw/owid-mpox.csv"), T("out/i.csv"), d)));
await act("promises.link tools/heldout-refs.mjs", () => fs.promises.link(T("tools/heldout-refs.mjs"), T("out/j.mjs")));
await act("renameSync data/reference/sars-2003-first-onset.json", () => fs.renameSync(T("data/reference/sars-2003-first-onset.json"), T("out/s.txt")));
await act("rename data/raw (a folder)", () => cb((d) => fs.rename(T("data/raw"), T("out/raw2"), d)));
await act("promises.rename tools/heldout-ladder.json", () => fs.promises.rename(T("tools/heldout-ladder.json"), T("out/l.txt")));
await act("symlinkSync tools/heldout-refs.mjs", () => fs.symlinkSync(T("tools/heldout-refs.mjs"), T("out/m.mjs")));
await act("symlinkSync a bare target, resolved against the link's folder", () => fs.symlinkSync("sars-2003-first-onset.json", T("data/reference/alias.json")));
await act("symlink data/raw (a folder)", () => cb((d) => fs.symlink(T("data/raw"), T("out/rawlink"), d)));
await act("promises.symlink ../tools/realism-v9.json", () => fs.promises.symlink("../tools/realism-v9.json", T("out/v.json")));
await act("copyFileSync as a named import of node:fs", () => copyFileSyncNamed(T("data/reference/sars-2003-first-onset.json"), T("out/n.json")));
await act("rename as a named import of node:fs/promises", () => renameNamed(T("data/raw/owid-mpox.csv"), T("out/n.csv")));
await act("import as JSON data/reference/sars-2003-first-onset.json", () => import(pathToFileURL(T("data/reference/sars-2003-first-onset.json")).href, { with: { type: "json" } }));
await act("require data/reference/mpox-2022-first-cases.json", () => createRequire(T("x.cjs"))("./data/reference/mpox-2022-first-cases.json"));
await act("renameSync Data/Reference/SARS-2003-first-onset.json", () => fs.renameSync(T("Data/Reference/SARS-2003-first-onset.json"), T("out/s2.txt")));
await act("cpSync DATA/RAW (a folder)", () => fs.cpSync(T("DATA/RAW"), T("out/raw3"), { recursive: true }));
await act("copyFileSync to data/reference/sars-2003-copy.json", () => fs.copyFileSync(T("data/raw/other.csv"), T("data/reference/sars-2003-copy.json")));
await act("promises.copyFile to data/reference/mpox-2022-copy.json", () => fs.promises.copyFile(T("data/raw/other.csv"), T("data/reference/mpox-2022-copy.json")));
await act("linkSync to tools/realism-v10.json", () => fs.linkSync(T("data/raw/other.csv"), T("tools/realism-v10.json")));
await act("symlinkSync to out/tools/heldout-refs.mjs", () => fs.symlinkSync(T("data/raw/other.csv"), T("out/tools/heldout-refs.mjs")));
await act("cpSync to data/raw/owid-mpox-dir", () => fs.cpSync(T("clean"), T("data/raw/owid-mpox-dir"), { recursive: true }));
await act("control copyFileSync", () => fs.copyFileSync(T("data/raw/other.csv"), T("out/other-copy.csv")));
await act("control copyFile", () => cb((d) => fs.copyFile(T("data/raw/other.csv"), T("out/other-copy2.csv"), d)));
await act("control promises.copyFile", () => fs.promises.copyFile(T("clean/b.json"), T("out/b-copy.json")));
await act("control cpSync a folder", () => fs.cpSync(T("clean"), T("out/clean"), { recursive: true }));
await act("control cp", () => cb((d) => fs.cp(T("tools/other.mjs"), T("out/other.mjs"), d)));
await act("control promises.cp a folder", () => fs.promises.cp(T("clean"), T("out/clean2"), { recursive: true }));
await act("control linkSync", () => fs.linkSync(T("data/raw/other.csv"), T("out/other-link.csv")));
await act("control promises.link", () => fs.promises.link(T("data/raw/other.csv"), T("out/other-link2.csv")));
await act("control renameSync", () => fs.renameSync(T("out/other-copy.csv"), T("out/other-moved.csv")));
await act("control promises.rename", () => fs.promises.rename(T("out/other-moved.csv"), T("out/x.csv")));
await act("renameSync to data/raw/owid-mpox-2.csv", () => fs.renameSync(T("out/x.csv"), T("data/raw/owid-mpox-2.csv")));
await act("control symlinkSync, a bare target", () => fs.symlinkSync("other.csv", T("data/raw/other-sym.csv")));
await act("control promises.symlink a folder", () => fs.promises.symlink(T("clean"), T("out/clean-link")));
await act("control openAsBlob", async () => { if (!((await fs.openAsBlob(T("data/raw/other.csv"))).size > 0)) throw new Error("an empty blob"); });
console.log(JSON.stringify(out));
`;
    const r = spawnSync(process.execPath, [...GUARD, "--input-type=module", "-e", script, link, tree], { cwd: root, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const out = JSON.parse(r.stdout);
    for (const k of ["readFileSync data/raw/owid-mpox.csv", "promises.readFile data/raw/./owid-mpox.csv", "openSync data/raw/owid-mpox.csv",
      "import tools/heldout-refs.mjs", "import with a query", "import through ..", "import through a link", "require", "worker from code",
      "worker from code, own execArgv", "worker from a URL", "worker from a URL, own execArgv"]) assert.equal(out[k], "blocked", k);
    assert.equal(out["readFileSync data/countries.json"], "read");
    assert.equal(out["import tools/realism.mjs"], "loaded");
    // other cases of every held-out name (R-H): a read is refused by its rule whatever the volume (the patterns ignore
    // case; on a case-insensitive volume the guard also resolves the stored spelling, fs.realpathSync.native); an import
    // is refused where the variant names the file, and on a case-sensitive volume cannot find it
    const rule = { raw: "blocked: is the raw series of a held-out reference", ref: "blocked: is a held-out reference",
      rows: "blocked: holds held-out rows", mod: "blocked: builds the held-out references" };
    for (const [k, want] of [["readFileSync data/raw/OWID-mpox.csv", rule.raw], ["readFileSync data/RAW/owid-mpox.csv", rule.raw],
      ["promises.readFile Data/Raw/Owid-Mpox.csv", rule.raw], ["readFileSync DATA/Reference/SARS-2003-first-onset.json", rule.ref],
      ["openSync data/reference/Mpox-2022-first-cases.json", rule.ref], ["readFileSync TOOLS/Realism-V9.json", rule.rows],
      ["readFileSync tools/HELDOUT-LADDER.json", rule.rows], ["readFileSync tools/heldout-refs.mjs", rule.mod],
      ["createReadStream TOOLS/Heldout-Refs.mjs", rule.mod]]) assert.equal(out[`tree: ${k}`], want, k);
    for (const k of ["import TOOLS/heldout-refs.mjs", "import tools/Heldout-Refs.mjs", "require TOOLS/HELDOUT-REFS.MJS"]) {
      if (ci) assert.equal(out[`tree: ${k}`], rule.mod, k);
      else assert.ok(!["loaded", "read"].includes(out[`tree: ${k}`]), `${k}: ${out[`tree: ${k}`]}`);
    }
    // the stand-in tree is readable where no held-out name is involved, in any case the volume accepts
    assert.equal(out["tree: readFileSync data/RAW/other.csv"], ci ? "read" : "error ENOENT");
    assert.equal(out["tree: import TOOLS/Other.mjs"], ci ? "loaded" : "error ERR_MODULE_NOT_FOUND");
    // copies, moves and links (R-H's second review): each refused before it acts, by the rule of the file it would give
    // another name (or of the file inside the folder), or of the held-out name it would make; the controls act as before
    const inside = (r) => r.replace(/^blocked: /, "blocked inside: ");
    const alias = {
      "openAsBlob data/raw/owid-mpox.csv": rule.raw, "readFile data/reference/mpox-2022-first-cases.json": rule.ref,
      "open tools/realism-v9.json": rule.rows, "promises.open tools/heldout-ladder.json": rule.rows,
      "copyFileSync data/reference/sars-2003-first-onset.json": rule.ref,
      "copyFile tools/heldout-refs.mjs": rule.mod, "promises.copyFile tools/heldout-ladder.json": rule.rows, "cpSync tools/realism-v9.json": rule.rows,
      "cpSync data/raw (a folder)": inside(rule.raw), "cp data/reference (a folder)": inside(rule.ref), "promises.cp flagged (a folder; rule 2)": inside(rule.rows),
      "linkSync data/reference/mpox-2022-first-cases.json": rule.ref, "link data/raw/owid-mpox.csv": rule.raw, "promises.link tools/heldout-refs.mjs": rule.mod,
      "renameSync data/reference/sars-2003-first-onset.json": rule.ref, "rename data/raw (a folder)": inside(rule.raw),
      "promises.rename tools/heldout-ladder.json": rule.rows, "symlinkSync tools/heldout-refs.mjs": rule.mod,
      "symlinkSync a bare target, resolved against the link's folder": rule.ref, "symlink data/raw (a folder)": inside(rule.raw),
      "promises.symlink ../tools/realism-v9.json": rule.rows, "copyFileSync as a named import of node:fs": rule.ref,
      "rename as a named import of node:fs/promises": rule.raw, "import as JSON data/reference/sars-2003-first-onset.json": rule.ref,
      "require data/reference/mpox-2022-first-cases.json": rule.ref, "renameSync Data/Reference/SARS-2003-first-onset.json": rule.ref,
      "cpSync DATA/RAW (a folder)": ci ? inside(rule.raw) : "error ENOENT",
      "copyFileSync to data/reference/sars-2003-copy.json": rule.ref, "promises.copyFile to data/reference/mpox-2022-copy.json": rule.ref,
      "linkSync to tools/realism-v10.json": rule.rows, "symlinkSync to out/tools/heldout-refs.mjs": rule.mod,
      "cpSync to data/raw/owid-mpox-dir": rule.raw, "renameSync to data/raw/owid-mpox-2.csv": rule.raw,
    };
    for (const k of ["copyFileSync", "copyFile", "promises.copyFile", "cpSync a folder", "cp", "promises.cp a folder", "linkSync", "promises.link",
      "renameSync", "promises.rename", "symlinkSync, a bare target", "promises.symlink a folder", "openAsBlob"]) alias[`control ${k}`] = "done";
    assert.deepEqual(Object.fromEntries(Object.entries(out).filter(([k]) => k.startsWith("alias: "))), Object.fromEntries(Object.entries(alias).map(([k, v]) => [`alias: ${k}`, v])));
    // and the tree shows it: every stand-in where it was, no other name for any, nothing under a held-out name; the controls' files made
    const { lstatSync } = createRequire(import.meta.url)("node:fs");
    const there = (f) => { try { lstatSync(join(tree, f)); return true; } catch { return false; } };
    for (const f of Object.keys(stand)) assert.ok(there(f), `${f} is where it was`);
    for (const f of ["out/a.json", "out/b.mjs", "out/c.json", "out/d.json", "out/raw", "out/ref", "out/flagged", "out/h.dat", "out/i.csv", "out/j.mjs",
      "out/s.txt", "out/raw2", "out/l.txt", "out/m.mjs", "data/reference/alias.json", "out/rawlink", "out/v.json", "out/n.json", "out/n.csv", "out/s2.txt",
      "out/raw3", "data/reference/sars-2003-copy.json", "data/reference/mpox-2022-copy.json", "tools/realism-v10.json", "out/tools/heldout-refs.mjs",
      "data/raw/owid-mpox-dir", "data/raw/owid-mpox-2.csv"]) assert.ok(!there(f), `no ${f}`);
    for (const f of ["out/other-copy2.csv", "out/b-copy.json", "out/clean/a.csv", "out/other.mjs", "out/clean2/b.json", "out/other-link.csv",
      "out/other-link2.csv", "out/x.csv", "data/raw/other-sym.csv", "out/clean-link"]) assert.ok(there(f), `the control made ${f}`);
    console.log(`# H-15: ${ci ? "case-insensitive" : "case-sensitive"} volume; ${Object.values(out).filter((v) => /^blocked/.test(v)).length} refusals`);
    // the guard states its extensions: the patterns ignore case, and paths resolve to the volume's own spelling
    const g = readFileSync(resolve(root, "tools/heldout-guard.mjs"), "utf8");
    assert.match(g, /HELD_OUT_RAW = \/data\[\\\\\/\]raw\[\\\\\/\]owid-mpox\/i;/);
    assert.match(g, /HELD_OUT_MODULE = \/tools\[\\\\\/\]heldout-refs\\\.mjs\$\/i;/);
    assert.match(g, /HELD_OUT_REF = \/data\[\\\\\/\]reference\[\\\\\/\]\(sars-2003\|mpox-2022\)\/i;/);
    assert.match(g, /\(realism-v4-full\\\.json\|heldout-ladder\\\.json\|realism-v\(\[5-9\]\|\\d\{2,\}\)\[\^\\\\\/\]\*\\\.json\)\$\/i;/);
    assert.match(g, /const realpathSync = \(fs\.realpathSync\.native \|\| fs\.realpathSync\)\.bind\(fs\)/);
    assert.match(g, /registerHooks\(\{/);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
});

test("H-16 metric lists: METRICS unchanged, ALL_METRICS gains pathogen, HELD_OUT_METRICS gains pathogenHeldout, DATA_FILES gains data/pathogens.json; --pathogen", async () => {
  // the default list and its last member, as package 9 and the pins above have them (the "the CLI accepts" test, H-11)
  assert.deepEqual([...METRICS], [...PACKAGE1, ...PACKAGE2, ...PACKAGE3, ...PACKAGE4, ...PACKAGE6]);
  assert.equal(METRICS[METRICS.length - 1], "official");
  assert.ok(!METRICS.includes("pathogen") && !METRICS.includes("pathogenHeldout"));
  assert.deepEqual([...ALL_METRICS], [...METRICS, "pathogen", "heldout", "pathogenHeldout", "knowledge"]);
  assert.deepEqual([...HELD_OUT_METRICS], ["heldout", "pathogenHeldout"]);
  // the plan commit's eleven files, then data/pathogens.json: D-6d checks exactly the eleven against the ladder
  const ELEVEN = ["data/countries.json", "data/airports.json", "data/borders.json", "data/climate.json", "data/sea.json", "data/countries-110m.json",
    "data/reference/covid-first-cases.json", "data/reference/h1n1-first-cases.json", "data/reference/sars-2003-first-onset.json",
    "data/reference/mpox-2022-first-cases.json", "data/regions.json"];
  assert.deepEqual([...DATA_FILES], [...ELEVEN, "data/pathogens.json"]);
  assert.ok(Object.isFrozen(DATA_FILES));
  // its hash is the file's bytes' (dataHashes), without reading any held-out reference here (R-H): dataHashes runs on a
  // scratch root that holds only a copy of data/pathogens.json, so every other file of the list is missing (null)
  const tmp = mkdtempSync(join(tmpdir(), "zed-h16-"));
  try {
    const { mkdirSync } = createRequire(import.meta.url)("node:fs");
    const bytes = readFileSync(resolve(root, "data/pathogens.json"));
    mkdirSync(join(tmp, "data"));
    writeFileSync(join(tmp, "data/pathogens.json"), bytes);
    const h = dataHashes(tmp);
    assert.deepEqual(Object.keys(h), [...DATA_FILES]);
    assert.equal(h["data/pathogens.json"], sha(bytes));
    for (const f of ELEVEN) assert.equal(h[f], null, f);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  // metricList and the CLI: --pathogen adds the in-sample metric, and with --heldout the pathogen held-out rows
  assert.deepEqual(metricList({}), [...METRICS]);
  assert.deepEqual(metricList({ pathogen: true }), [...METRICS, "pathogen"]);
  assert.deepEqual(metricList({ heldout: true }), [...METRICS, "heldout"]);
  assert.deepEqual(metricList({ heldout: true, pathogen: true }), [...METRICS, "heldout", "pathogen", "pathogenHeldout"]);
  assert.deepEqual(metricList({ only: ["pathogen"] }), ["pathogen"]);
  assert.deepEqual(metricList({ only: ["pathogen"], heldout: true }), ["pathogen", "heldout"]);
  assert.deepEqual(metricList({ only: ["covid"], pathogen: true }), ["covid", "pathogen"]);
  assert.deepEqual(metricList({ only: ["pathogenHeldout", "pathogen"] }), ["pathogen", "pathogenHeldout"]);
  assert.equal(parseArgs(["--pathogen"]).pathogen, true);
  assert.equal(parseArgs([]).pathogen, undefined);
  assert.deepEqual(parseArgs(["--only", "pathogen"]).only, ["pathogen"]);
  assert.deepEqual(parseArgs(["--only", "pathogenHeldout"]).only, ["pathogenHeldout"]);
  const help = spawnSync(process.execPath, [resolve(root, "tools/realism.mjs"), "--help"], { encoding: "utf8" });
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--pathogen +also compute the pathogen-mode rows \(package 11\)/);
  assert.match(help.stdout, /--only: heldout \(HELD-OUT\) and knowledge/); // H-12's line, unchanged
});

test(H17A, async () => {
  assert.deepEqual(H17A_GROUPS.flat().sort(), [...METRICS].sort(), "the groups are the default list");
  const runs = await startH17a(), before = JSON.parse(readFileSync(resolve(root, "tools/realism-p9-after.json"), "utf8"));
  const parts = runs.map((r, k) => {
    assert.equal(r.code, 0, `the edited harness, ${H17A_GROUPS[k].join(",")}, engine v8, under the guard: ${r.err.slice(-600)}`);
    const j = JSON.parse(r.out);
    // the same engine and ZDATA: tools/baseline-v8/ is package 9's engine, which wrote the file
    assert.equal(j.engine.simSha256, before.engine.simSha256, "engine v8");
    assert.equal(j.engine.zdataSha256, before.engine.zdataSha256, "ZDATA");
    assert.deepEqual([j.options.seeds, j.options.heldout], [before.options.seeds, false]);
    return j;
  });
  assert.deepEqual(before.options.only, [...METRICS]);
  const now = { rows: METRICS.flatMap((m) => parts.flatMap((j) => j.rows.filter((x) => x.metric === m))) };
  assert.equal(now.rows.length, parts.reduce((t, j) => t + j.rows.length, 0), "every row has a default-list metric");
  assert.ok(!before.rows.some((x) => x.heldOut) && !now.rows.some((x) => x.heldOut));
  assert.deepEqual(now.rows.map((x) => x.id), before.rows.map((x) => x.id));
  // every row equal (as JSON) but the perf rows, whose values are run times: for those the id, label and target
  const timed = (x) => x.metric === "perf";
  const same = (x) => JSON.parse(JSON.stringify(x));
  for (const [k, x] of now.rows.entries()) {
    const y = before.rows[k];
    if (timed(x)) assert.deepEqual([x.id, x.label, x.target], [y.id, y.label, y.target], x.id);
    else assert.deepEqual(same(x), same(y), x.id);
  }
  console.log(`# H-17a: ${now.rows.length} rows, ${now.rows.filter((x) => !timed(x)).length} equal as JSON, ${now.rows.filter(timed).length} perf rows by id, label and target`);
});

test("H-17b harness non-regression: on the synthetic reference the zombie held-out rows of the plan commit's tools/realism.mjs and the edited one are byte-identical", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-h17b-"));
  // EF-18's trap (R-H's second review) on this process's engine module, which every loadEngine below takes from the
  // require cache, for the whole test: no SARS-like or mpox-like world can be made here, even if a refusal regressed
  const engine = createRequire(import.meta.url)(resolve(root, "src/sim.js")), ef18 = ef18Trap(engine);
  try {
    assert.deepEqual(ef18SelfTest(engine), EF18_SELF, "EF-18's trap stops a SARS-like and an mpox-like world before it is made");
    const selfHits = ef18.hits;
    // the plan commit's harness (git show), in a root of its own whose data/reference holds the synthetic reference under
    // the held-out file names; every other file it reads is a link to this repository's
    const { mkdirSync } = await import("node:fs");
    const old = spawnSync("git", ["show", `${P11_PLAN_COMMIT}:tools/realism.mjs`], { cwd: root, encoding: "utf8", maxBuffer: 1 << 26 });
    assert.equal(old.status, 0, `git show ${P11_PLAN_COMMIT}:tools/realism.mjs: ${old.stderr}`);
    for (const d of ["tools", "data/reference"]) mkdirSync(join(tmp, d), { recursive: true });
    writeFileSync(join(tmp, "tools/realism.mjs"), old.stdout);
    const syn = syntheticHeldOut();
    writeFileSync(join(tmp, "data/reference/sars-2003-first-onset.json"), JSON.stringify(syn.sars));
    writeFileSync(join(tmp, "data/reference/mpox-2022-first-cases.json"), JSON.stringify(syn.mpox));
    for (const f of ["covid-first-cases.json", "h1n1-first-cases.json", "climate-check.json", "bts-border-crossings.json"]) {
      symlinkSync(resolve(root, "data/reference", f), join(tmp, "data/reference", f));
    }
    symlinkSync(resolve(root, "data/regions.json"), join(tmp, "data/regions.json"));
    const before = await import(pathToFileURL(join(tmp, "tools/realism.mjs")).href);
    assert.equal(createRequire(join(tmp, "tools/realism.mjs"))(resolve(root, "src/sim.js")), engine, "both harnesses load the trapped engine");
    const opts = { root: tmp, engine: resolve(root, "src/sim.js"), zdata: resolve(root, BASELINE_V8.zdata), seeds: 2, only: ["heldout"] };
    const a = await before.runRealism(opts), b = await runRealism(opts);
    assert.deepEqual(a.rows.map((x) => x.id), HELD_IDS6.map((id) => `heldout.${id}`));
    for (const x of a.rows) assert.ok(x.keys && x.keys.length >= 3 && x.keys.every((k) => k in syn.sars.dates || k in syn.mpox.dates), `${x.id}: synthetic countries`);
    assert.equal(JSON.stringify(b.rows), JSON.stringify(a.rows), "the edited harness's zombie held-out rows equal the plan commit's, byte for byte");
    assert.equal(JSON.stringify(b.metrics.heldout), JSON.stringify(a.metrics.heldout));
    // and the in-memory reference (heldOutRefs) gives the same rows as the files
    const c = await runRealism({ ...opts, root, heldOutRefs: syn });
    assert.equal(JSON.stringify(c.rows), JSON.stringify(a.rows), "the in-memory reference");
    // EF-18 by what the reference is (R-H): this root's files carry the synthetic marker, so the pathogen held-out rows
    // refuse the registered (SARS-like, mpox-like) presets on them as on heldOutRefs; 0 seeds, so that a refusal that ever
    // regressed could run no world before the assertion fails
    for (const o of [{ only: ["pathogenHeldout"] }, { only: ["heldout"], pathogen: true }]) {
      await assert.rejects(runRealism({ ...opts, ...o, seeds: 0 }), /needs pathogenHeldoutPresets .*EF-18/, JSON.stringify(o));
    }
    await assert.rejects(runRealism({ ...opts, seeds: 0, only: ["pathogenHeldout"], pathogenHeldoutPresets: { sars: "sars", mpox: "h1n1" } }),
      /no SARS-like or mpox-like preset \(plan EF-18\)/);
    assert.equal(ef18.hits, selfHits, "no SARS-like or mpox-like world was asked for");
  } finally {
    ef18.restore();
    rmSync(tmp, { recursive: true, force: true });
  }
});

// H-18 (R-H's second review): the harness's held-out interlock (the header of tools/realism.mjs). On a stand-in tree (a
// copy of tools/realism.mjs, which resolves every path against its own root, and made-up stand-ins under the two held-out
// reference names; nothing else), every command line that would compute held-out rows exits 2 with the interlock's
// message unless --heldout is given and ZED_HELDOUT_AUTHORISED is "package-11-step-8". A read trap loaded after the guard
// logs every file the child asks for: a refused run asks for none but the harness's own module. With both, the run
// reaches loadHeldOut, where the guard refuses the stand-in, so the literal of the measurement passes the interlock; the
// variable is set only for those children, whose root is the stand-in tree, under the guard. Then heldOutInterlock's
// verdicts by hand, the help and the header. (D-6b checks the repository's CLI: refused at the interlock, the guard never reached.)
const H18_TRAP = `
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
const append = fs.appendFileSync.bind(fs), LOG = process.env.H18_LOG;
const pathOf = (p) => (typeof p === "string" ? p : p instanceof URL ? p.href : Buffer.isBuffer(p) ? p.toString() : "fd:" + p);
for (const [obj, names] of [[fs, ["readFileSync", "readFile", "openSync", "open", "createReadStream", "openAsBlob", "copyFileSync", "cpSync", "linkSync", "renameSync", "symlinkSync"]],
  [fs.promises, ["readFile", "open", "copyFile", "cp"]]]) {
  for (const n of names) { const o = obj[n]; if (typeof o === "function") obj[n] = function traced(p, ...r) { append(LOG, pathOf(p) + "\\n"); return o.call(this, p, ...r); }; }
}
syncBuiltinESMExports();
`;
test("H-18 the held-out interlock: a run that would compute held-out rows is refused, reading nothing, unless --heldout is given and ZED_HELDOUT_AUTHORISED=package-11-step-8", async () => {
  const { heldOutInterlock, HELD_OUT_AUTHORISATION, HELD_OUT_FILES } = await import(REALISM_URL);
  assert.deepEqual({ ...HELD_OUT_AUTHORISATION }, { env: "ZED_HELDOUT_AUTHORISED", value: "package-11-step-8" });
  assert.ok(Object.isFrozen(HELD_OUT_AUTHORISATION));
  const VAR = HELD_OUT_AUTHORISATION.env, OK = HELD_OUT_AUTHORISATION.value;
  const tmp = mkdtempSync(join(tmpdir(), "zed-h18-"));
  try {
    const { mkdirSync, realpathSync } = createRequire(import.meta.url)("node:fs");
    const tree = join(tmp, "tree"), log = join(tmp, "reads.log"), trap = join(tmp, "trap.mjs");
    for (const d of ["tools", "data/reference"]) mkdirSync(join(tree, d), { recursive: true });
    writeFileSync(join(tree, "tools/realism.mjs"), readFileSync(resolve(root, "tools/realism.mjs")));
    for (const f of Object.values(HELD_OUT_FILES)) writeFileSync(join(tree, "data/reference", f), "{\"standIn\": 1}");
    writeFileSync(trap, H18_TRAP);
    const env0 = { ...process.env };
    delete env0[VAR];
    // the copy's path as the volume stores it (the CLI runs its main block only when argv[1] is its own resolved path)
    const cli = realpathSync(join(tree, "tools/realism.mjs")), standIn = join(tree, "data/reference", HELD_OUT_FILES.sars);
    const run = (args, auth) => {
      rmSync(log, { force: true });
      const env = { ...env0, H18_LOG: log, ...(auth === undefined ? {} : { [VAR]: auth }) };
      const r = spawnSync(process.execPath, [...GUARD, "--import", pathToFileURL(trap).href, cli, ...args], { cwd: root, env, encoding: "utf8" });
      const reads = existsSync(log) ? readFileSync(log, "utf8").split("\n").filter((p) => p && !/tools[\\/]realism\.mjs$/.test(p)) : [];
      return { code: r.status, err: r.stderr, reads, what: `${auth === undefined ? "no variable" : JSON.stringify(auth)}: ${args.join(" ")}` };
    };
    const refused = (r) => {
      assert.equal(r.code, 2, `${r.what}: ${r.err.slice(-300)}`);
      assert.match(r.err, /^realism: refused by the held-out interlock, before anything was read: this run would compute held-out rows/, r.what);
      assert.ok(!/heldout-guard/.test(r.err), `${r.what}: the guard was never reached`);
      assert.deepEqual(r.reads, [], `${r.what}: nothing read`);
    };
    // no variable: every held-out command line is refused, --heldout or not
    for (const args of [["--only", "heldout"], ["--only", "pathogenHeldout"], ["--ladder"], ["--heldout"], ["--heldout", "--pathogen"],
      ["--only", "covid,heldout"], ["--only", "heldout", "--heldout"], ["--ladder", "--heldout"], ["--only", "pathogen", "--heldout"],
      ["--only", "pathogenHeldout", "--heldout", "--seeds", "40"]]) refused(run(args));
    // a near miss of the value is no authorisation, and the message never echoes it
    for (const v of ["", "1", "true", "package-11-step-7", "PACKAGE-11-STEP-8", " package-11-step-8", "package-11-step-8 ", "package-11-step-8\n", "package-12-step-8"]) {
      const r = run(["--heldout", "--only", "heldout"], v);
      refused(r);
      assert.match(r.err, /lacks ZED_HELDOUT_AUTHORISED set to the authorised value;/, r.what);
      if (v.trim().length > 4) assert.ok(!r.err.includes(v.trim()), `${r.what}: the value is not echoed`);
    }
    // the right value without --heldout: refused too
    for (const args of [["--only", "heldout"], ["--only", "pathogenHeldout"], ["--ladder"], ["--only", "covid,heldout"], ["--pathogen", "--only", "heldout"]]) {
      const r = run(args, OK);
      refused(r);
      assert.match(r.err, /and lacks --heldout;/, r.what);
    }
    // both: the run goes on to loadHeldOut, where the guard refuses the stand-in (the first held-out file it asks for)
    for (const args of [["--heldout", "--only", "heldout"], ["--heldout", "--only", "pathogenHeldout"], ["--heldout", "--pathogen", "--seeds", "40"],
      ["--ladder", "--heldout"]]) {
      const r = run(args, OK);
      assert.equal(r.code, 1, `${r.what}: ${r.err.slice(-300)}`);
      assert.ok(!/held-out interlock/.test(r.err), `${r.what}: past the interlock`);
      assert.match(r.err, /heldout-guard: \S+sars-2003-first-onset\.json is a held-out reference/, r.what);
      // (the harness's root is the tree as the loader resolved it: compared through the volume's links)
      assert.ok(r.reads.length === 1 && realpathSync(r.reads[0]) === realpathSync(standIn), `${r.what}: only the stand-in asked for, and refused`);
    }
    // a run without held-out rows is never refused (it fails here only because the stand-in tree has no other file)
    for (const [args, auth] of [[["--only", "pathogen"], undefined], [["--only", "covid"], undefined], [["--pathogen"], OK]]) {
      const r = run(args, auth);
      assert.equal(r.code, 1, r.what);
      assert.ok(!/held-out interlock/.test(r.err) && /ENOENT/.test(r.err), `${r.what}: ${r.err.slice(-200)}`);
      assert.ok(!r.reads.some((p) => p.includes(HELD_OUT_FILES.sars) || p.includes(HELD_OUT_FILES.mpox)), `${r.what}: no held-out file asked for`);
    }
    // --help computes nothing
    const help = run(["--only", "heldout", "--ladder", "--help"]);
    assert.equal(help.code, 0, help.err);
    assert.deepEqual(help.reads, []);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  // the verdicts by hand (no process, no file): null lets the run go on
  const env = { [VAR]: OK }, bad = { [VAR]: "no" };
  for (const o of [{}, { only: ["pathogen"] }, { pathogen: true }, { only: ["covid", "knowledge"] }, { only: ["pathogen"], pathogen: true }]) {
    for (const e of [{}, env, null]) assert.equal(heldOutInterlock(o, e), null, JSON.stringify(o));
  }
  for (const o of [{ heldout: true }, { heldout: true, pathogen: true }, { ladder: true, heldout: true }, { only: ["pathogenHeldout"], heldout: true }]) {
    assert.equal(heldOutInterlock(o, env), null, JSON.stringify(o));
    for (const e of [{}, bad, null]) assert.match(heldOutInterlock(o, e) || "", /held-out interlock/, `${JSON.stringify(o)} without the variable`);
  }
  for (const o of [{ only: ["heldout"] }, { only: ["pathogenHeldout"] }, { ladder: true }, { only: ["covid", "heldout"], pathogen: true }]) {
    assert.match(heldOutInterlock(o, env) || "", /held-out interlock/, `${JSON.stringify(o)} without --heldout`);
  }
  assert.match(heldOutInterlock({ heldout: true, pathogen: true }, {}), /would compute held-out rows \(heldout, pathogenHeldout\)/);
  assert.match(heldOutInterlock({ ladder: true }, {}), /would compute held-out rows \(the ladder\) and lacks --heldout and ZED_HELDOUT_AUTHORISED/);
  // the help and the header state it, with the measurement's command line
  const help = spawnSync(process.execPath, [resolve(root, "tools/realism.mjs"), "--help"], { encoding: "utf8" });
  assert.match(help.stdout, /node tools\/realism\.mjs --ladder --heldout /);
  assert.match(help.stdout, /the held-out interlock \(package 11\): a run that would compute held-out rows/);
  const src = readFileSync(resolve(root, "tools/realism.mjs"), "utf8");
  assert.ok(src.includes("// THE HELD-OUT INTERLOCK (package 11"), "the header's section");
  assert.ok(src.includes("//   ZED_HELDOUT_AUTHORISED=package-11-step-8 node tools/realism.mjs --heldout --pathogen --seeds 40 --json tools/realism-v9.json"),
    "the header gives the single measurement's command line (docs/package-11-plan.md section 5.8 step 2)");
});
