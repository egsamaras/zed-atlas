// Cheap structural checks for the realism harness (tools/realism.mjs). The full harness run is `npm run realism`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { runRealism, loadReferences, loadBts, btsRatio, compareResults, formatTable, spearman, waveStats, parseArgs,
  METRICS, BASELINE, BASELINE_V3 } from "../tools/realism.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const iso3 = new Set(JSON.parse(readFileSync(resolve(root, "data/countries.json"), "utf8")).map((c) => c.iso3));
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s));
const PACKAGE1 = ["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf"];
const PACKAGE2 = ["tail", "waves", "cordons", "behaviour"];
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
  assert.deepEqual(f, { runOn: false, hiders: false, volumes: false, flows: false, cordons: false, behaviour: false });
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
  assert.deepEqual([...METRICS], [...PACKAGE1, ...PACKAGE2]);
  assert.throws(() => parseArgs(["--only", "tail,nope"]), /unknown metric nope/);
  const cli = resolve(root, "tools/realism.mjs");
  const ok = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tail,waves,cordons,behaviour", "--help"], { encoding: "utf8" });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /--baseline-v3/);
  const bad = spawnSync(process.execPath, [cli, "--baseline-v3", "--only", "tails"], { encoding: "utf8" });
  assert.equal(bad.status, 2);
  assert.match(bad.stderr, /unknown metric tails/);
});
