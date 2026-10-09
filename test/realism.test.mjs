// Cheap structural checks for the realism harness (tools/realism.mjs). The full harness run is `npm run realism`.
// Package 3 adds D-6 (held-out hygiene), D-7 (references) and D-8 (harness) of SPEC §11.11; package 4 adds H-1 to H-7 of
// SPEC §12.10 (H-1 in D-6b, H-4 in D-8e, H-5 in D-6c). The tests that touch the held-out rows assert structure and
// agreement only and never print a held-out value (SPEC §11.2.1); the computations they make are logged in the
// references' exposure log ("Test suite (npm test)").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { runRealism, loadReferences, loadBts, btsRatio, compareResults, formatTable, spearman, waveStats, parseArgs,
  METRICS, HELD_OUT_METRICS, ALL_METRICS, BASELINE, BASELINE_V3, BASELINE_V4, BASELINE_V5, BASELINE_V6, bootstrapRho, bootstrapDelta, mulberry32,
  quantile, arrivalSet, scoreArrival, loadHeldOut, dataHashes, loadEngine, metricList, passCount, runLadder, EPI_STRAIN,
  DATA_FILES, ORIGIN_UNITS, TIMING_TARGET, SPLIT_RULE, LADDER_STAGES, REGIONS_FILE, timingStats, holdoutStats, holdoutOne,
  theilSen, olsSlope, olsSplit, bootstrapStat, countryValue, splitInfo, originRegion, context } from "../tools/realism.mjs";
import { foldDates, SARS_TABLE, MPOX_ENDEMIC } from "../tools/heldout-refs.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const iso3 = new Set(JSON.parse(readFileSync(resolve(root, "data/countries.json"), "utf8")).map((c) => c.iso3));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const PACKAGE1 = ["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf"];
const PACKAGE2 = ["tail", "waves", "cordons", "behaviour"];
const PACKAGE3 = ["denial", "sea", "islands", "micro", "observe"];
const PACKAGE4 = ["regions"];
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

// Builder B's file (SPEC §10.12, B → H); this test fails until it lands.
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
  assert.deepEqual([...METRICS], [...PACKAGE1, ...PACKAGE2, ...PACKAGE3, ...PACKAGE4]);
  assert.throws(() => parseArgs(["--only", "tail,nope"]), /unknown metric nope/);
  const cli = resolve(root, "tools/realism.mjs");
  const ok = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tail,waves,cordons,behaviour", "--help"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /--baseline-v3/);
  const bad = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tails"], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown metric tails/);
});

// ------------------------------------------------------------------ package 3 (SPEC §11.11, D-6 to D-8)
const REF = (f) => JSON.parse(readFileSync(resolve(root, "data/reference", f), "utf8"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const canon = (o) => JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
// sha256 of the canonical JSON (sorted [key, date] pairs) of v4's `dates` (git show v4:data/reference/<file>)
const V4_DATES_SHA = { covid: "6e09eac87974c4b5dd807f38ef7db0442e375b9e40b9759a7ce7d411abddaa92",
  h1n1: "b23c16541e36af39beba3c66054b271627cd81be4dc353573f030575cddcf7af" };
const SMALL = ["AND", "ATG", "BHR", "BRB", "CPV", "COM", "DMA", "KIR", "GRD", "HKG", "LIE", "MAC", "MDV", "MLT", "MUS", "MCO", "FSM",
  "MHL", "KNA", "LCA", "VCT", "SMR", "STP", "SYC", "SGP", "TON", "WSM"];
const GUARD = ["--import", "./tools/heldout-guard.mjs"];
// The package-4 row ids (SPEC §12.5.2-§12.5.5, §12.15), and the 34 rows with a target (SPEC §12.5.5).
const REGION_ROWS = ["regions.timingOff", "regions.timingOn", "regions.timingStepOff", "regions.timingStepOn", "regions.timingPooledOff",
  "regions.timingPooledOn", "regions.timingDetail", "regions.holdout", "regions.holdoutDetail", "regions.world", "regions.data",
  "waves.split", "perf.futures"];
// The timing pair that carries the target follows decision D1 (TIMING_TARGET, SPEC §12.5.3): "step" since 2026-10-09.
// targetRows(t) gives the list for a given setting, so a result file written under the other setting (tools/regions-v5.json,
// written while TIMING_TARGET was still "slope") is checked against the setting it records (metrics.regions.timingTarget).
const targetRows = (t) => ["covid.rho", "covid.full", "h1n1.rho", "h1n1.full", "climate.annualRUS", "climate.annualCAN", "borders.korPrk",
  "borders.indChn", "borders.usLand", "flights.bitten1000", "personalities.shambler", "personalities.sprinter", "personalities.lurker",
  "personalities.revenant", "demo.end", "demo.frame", "demo.fallen120", "perf.shambler", "perf.sprinter", "perf.lurker", "perf.revenant",
  "tail.brazil", "tail.world", "tail.bigFallen", "denial.lagGov", "denial.flag", "islands.nz", "islands.origin", "micro.rule",
  t === "step" ? "regions.timingStepOff" : "regions.timingOff", t === "step" ? "regions.timingStepOn" : "regions.timingOn",
  "regions.holdout", "regions.data", "perf.futures"];
const TARGET_ROWS = targetRows(TIMING_TARGET);
const runNode = (args) => new Promise((done) => {
  const p = spawn(process.execPath, args, { cwd: root });
  let out = "", err = "";
  p.stdout.on("data", (d) => { out += d; });
  p.stderr.on("data", (d) => { err += d; });
  p.on("close", (code) => done({ code, out, err }));
});
const q7 = (sorted, p) => { const h = (sorted.length - 1) * p, lo = Math.floor(h), hi = Math.ceil(h); return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]); };

test("D-6a held-out rows are not in the default metric list; the CLI takes --heldout, --ladder, --baseline-v4", () => {
  assert.ok(!METRICS.includes("heldout"));
  assert.deepEqual([...HELD_OUT_METRICS], ["heldout"]);
  assert.deepEqual([...ALL_METRICS], [...METRICS, "heldout"]);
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
  // the engine as published after package 3, frozen for the next package (SPEC §11.13)
  const v5 = parseArgs(["--baseline-v5"]);
  assert.equal(v5.engine, resolve(root, "tools/baseline-v5/sim.js"));
  assert.equal(v5.zdata, resolve(root, "tools/baseline-v5/zdata.json"));
  assert.ok(existsSync(v5.engine) && existsSync(v5.zdata), "tools/baseline-v5/ holds sim.js and zdata.json");
  // the engine as published after package 4 (SPEC §12.11 step 9)
  const v6 = parseArgs(["--baseline-v6"]);
  assert.equal(v6.engine, resolve(root, BASELINE_V6.engine));
  assert.equal(v6.zdata, resolve(root, BASELINE_V6.zdata));
  assert.ok(existsSync(v6.engine) && existsSync(v6.zdata), "tools/baseline-v6/ holds sim.js and zdata.json");
  assert.deepEqual(parseArgs(["--compare", "a.json", "b.json", "--heldout"]).compare, ["a.json", "b.json"]);
});

test("D-6b / H-1 the guard: tuning tools run without reading a held-out file; a held-out run under it fails", async () => {
  const tmp = mkdtempSync(join(tmpdir(), "zed-d6-")), json = join(tmp, "default.json");
  try {
    const calQuick = /--quick/.test(readFileSync(resolve(root, "tools/calibrate.mjs"), "utf8"));
    // The default-list run (1 seed, SPEC §12.10 H-1, `regions` included) is both the guard check and the default run
    // whose JSON must hold no held-out row.
    assert.ok(METRICS.includes("regions"), "METRICS contains regions");
    const [pick, def, ctl, cal] = await Promise.all([
      runNode([...GUARD, "tools/pick-demo.mjs", "3"]),
      runNode([...GUARD, "tools/realism.mjs", "--seeds", "1", "--json", json]),
      runNode([...GUARD, "tools/realism.mjs", "--only", "heldout", "--seeds", "1"]),
      calQuick ? runNode([...GUARD, "tools/calibrate.mjs", "--quick"]) : Promise.resolve(null),
    ]);
    assert.equal(pick.code, 0, `pick-demo 3 under the guard: ${pick.err.slice(-600)}`);
    assert.equal(def.code, 0, `realism (default list) under the guard: ${def.err.slice(-600)}`);
    if (cal) assert.equal(cal.code, 0, `calibrate --quick under the guard: ${cal.err.slice(-600)}`);
    else console.log("# tools/calibrate.mjs has no --quick yet (Builder E): its guard check is skipped");
    // the control: the held-out rows cannot be computed under the guard (its output is never printed)
    assert.notEqual(ctl.code, 0, "realism --only heldout must fail under the guard");
    assert.match(ctl.err, /heldout-guard/);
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
    // SPEC §12.6.6: the design stage's one text search over a held-out file, and the origin rule, logged before step 1
    const design = r.exposures.find((e) => e.stage === "package-4 design");
    assert.ok(design && design.files.includes("tools/realism-v5.json") && /no held-out value was seen/.test(design.note), `${name}: package-4 design entry`);
    const k = r.exposures.findIndex((e) => e.stage === ORIGIN_STAGE);
    assert.ok(k >= 0, `${name}: the origin-rule entry`);
    assert.match(r.exposures[k].note, /CHN-1180/);
    assert.match(r.exposures[k].note, /Nigeria variant in region 0/);
    // SPEC §12.6.5: the first held-out measurement on the package-4 engine (tools/realism-v6.json and the three-stage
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
  if (!existsSync(p)) { t.skip("no tools/heldout-ladder.json yet (written at SPEC §12.11 step 6)"); return; }
  const lad = JSON.parse(readFileSync(p, "utf8")), now = dataHashes(root);
  // The package-3 ladder (version 1) predates data/regions.json; the package-4 ladder (SPEC §12.5.6) freezes it too.
  const want = lad.version >= 2 ? [...DATA_FILES] : DATA_FILES.filter((f) => f !== REGIONS_FILE);
  assert.deepEqual(Object.keys(lad.frozen.files).sort(), want.sort());
  for (const f of want) {
    assert.equal(now[f], lad.frozen.files[f], `${f} changed after the held-out measurement: repeat SPEC §12.11 steps 6 and 8 ` +
      "(tools/realism-v6.json, tools/heldout-ladder.json, the README results) and log the exposure in both held-out references");
  }
  if (lad.version < 2) console.log("# tools/heldout-ladder.json is the package-3 ladder: data/regions.json is frozen by the package-4 ladder (SPEC §12.11 step 6)");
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

// ------------------------------------------------------------------ package 4 (SPEC §12.10, H-2, H-3, H-6, H-7)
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
  // pooled: the judge's v5 values (SPEC §12.0: 8.0 off, 9.4 on), and the row values are timingStats on the stored runs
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
  assert.equal(TIMING_TARGET, "step", "decision D1 (SPEC §12.5.3) is option (a)");
  for (const id of ["timingOff", "timingOn"]) {
    assert.equal(byId.get(`regions.${id}`).target, slope ? "≥ 15 d per tenfold area" : "report (pre-registered target ≥ 15 d per tenfold area)", "n/a on v5");
    assert.equal(byId.get(`regions.${id}`).status, slope ? "n/a" : null);
  }
  for (const id of ["timingStepOff", "timingStepOn"]) assert.equal(byId.get(`regions.${id}`).target, slope ? "report" : "≥ 15 days");
  // the split rule names the 37 countries of SPEC §12.2.1 on the v5 data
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
  assert.deepEqual(j.options.only, [...METRICS]);
  assert.equal(j.engine.sim, BASELINE_V5.engine);
  assert.equal(j.engine.simSha256, sha(readFileSync(resolve(root, BASELINE_V5.engine))), "measured on tools/baseline-v5/sim.js");
  const ids = new Set(j.rows.map((r) => r.id));
  for (const m of METRICS) assert.ok(j.rows.some((r) => r.metric === m), `rows for ${m}`);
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

test("H-8 tools/baseline-v6/ is the engine and ZDATA that tools/realism-v6.json and the ladder measured (SPEC §12.11 step 9)", async () => {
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
  // the current engine and data, once they have regions (SPEC §12.11 steps 2-3)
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
