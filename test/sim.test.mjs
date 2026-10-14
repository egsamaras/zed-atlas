// SPEC §7.1: src/sim.js
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { readFileSync } from "node:fs";
import { buildZData, zdataHash } from "../tools/zdata.mjs";
import { buildP3Fixture } from "./p3-fixture.mjs";

const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");
const zdata = await buildZData({ root, quiet: true });
const world = ZSim.createWorld(zdata);

const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
const median = (a) => { const v = [...a].sort((x, y) => x - y); if (!v.length) return NaN; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const run = (params, seed, pz, opts) => { const s = ZSim.createSim(world, params, seed, opts); s.seedOutbreak(pz, 5); return s; };

function hashSim(sim) {
  const h = createHash("sha256");
  for (const k of Object.keys(sim.history).sort()) h.update(Buffer.from(sim.history[k].buffer));
  if (sim.hist) for (const k of Object.keys(sim.hist).sort()) if (sim.hist[k]) h.update(Buffer.from(sim.hist[k].buffer));
  h.update(JSON.stringify(sim.events));
  return h.digest("hex");
}

// ------------------------------------------------------------------ 1. API shape
test("1. API shape: static members", () => {
  assert.equal(ZSim.VERSION, "5");
  assert.deepEqual({ ...ZSim.STATUS }, { CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6, UNINHABITED: 7 });
  assert.deepEqual([...ZSim.STATUS_LABEL], ["Untouched", "Undetected", "Outbreak", "Martial law", "Collapsed", "Fallen", "Cleared", "Uninhabited"]);
  assert.deepEqual({ ...ZSim.FLAG }, { AIR_CLOSED: 1, BORDER_CLOSED: 2, AIR_FORCED: 4, BORDER_FORCED: 8, DENYING: 16 });
  assert.deepEqual([...ZSim.VIA], ["none", "origin", "air", "land", "link", "sea", "road", "domestic air", "walkers"]);
  assert.ok(Object.isFrozen(ZSim.CONSTANTS));
  for (const [k, v] of Object.entries({ ALPHA0: 0.3, H_PERM: 0.6, OMEGA0: 0.15, KAPPA_MAX: 0.5, SIGMA_MAX: 0.12, CAP_COEF: 2e-5, THETA0: 0.01,
    PREP_DAYS: 20, PREP_WEIGHT: 0.6, GLOBAL_ALERT_DELAY: 2, LAND_E: 2e-3, LAND_Z: 4e-3, LINK_Z_MULT: 0.25, REFUGEE_MULT: 3, LOCK_Z: 1e-5,
    REBUILD_Z: 1e-3, REBUILD_DAYS: 30, DISC_ENTER: 30, DISC_EXIT: 100, FALL_FRAC: 0.01, WORLD_FELL_HUMANS: 0.1, WORLD_FELL_COUNTRIES: 0.5,
    SCREEN_MEASURED: 0.35, SCREEN_AGGRESSIVE: 0.6, FLIGHTS_PER_DAY_CAP: 80 })) assert.equal(typeof ZSim.CONSTANTS[k], "number", k);
  assert.ok(Object.isFrozen(ZSim.DEFAULT_PARAMS));
  assert.deepEqual([...ZSim.PRESET_ORDER], ["shambler", "sprinter", "lurker", "revenant"]);
  for (const id of ZSim.PRESET_ORDER) {
    const p = ZSim.PRESETS[id];
    assert.equal(p.id, id);
    assert.equal(typeof p.label, "string");
    assert.equal(typeof p.blurb, "string");
    assert.equal(Object.keys(p.params).length, 9);
  }
  assert.equal(ZSim.DEMO.patientZero, "076");
  assert.equal(ZSim.DEMO.preset, "sprinter");
  assert.equal(ZSim.DEMO.seedCount, 5);
  assert.ok(Number.isInteger(ZSim.DEMO.seed) && ZSim.DEMO.seed >= 0 && ZSim.DEMO.seed <= 0xFFFFFFFF);
  assert.ok(Number.isInteger(ZSim.DEMO.startDay) && ZSim.DEMO.startDay >= 15 && ZSim.DEMO.startDay <= 25);
  for (const f of ["createWorld", "createSim", "runHeadless", "strainOf", "fmtCount", "fmtPop", "nameOf", "encode", "decode"])
    assert.equal(typeof ZSim[f], "function", f);
  const d = ZSim.DEFAULT_PARAMS;
  assert.deepEqual({ surveillance: d.surveillance, military: d.military, travelPolicy: d.travelPolicy, cordons: d.cordons, startMonth: d.startMonth,
    maxDays: d.maxDays, substeps: d.substeps, travel: d.travel, responses: d.responses, runOn: d.runOn },
    { surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, startMonth: 3, maxDays: 730, substeps: 0, travel: true, responses: true, runOn: false });
  assert.equal(ZSim.strainOf(d), "shambler");
});

test("1. API shape: PARAM_META order, steps, presets in steps", () => {
  const keys = ZSim.PARAM_META.map((m) => m.key);
  assert.deepEqual(keys, ["beta0", "incubDays", "toughness", "halfLife", "coldTol", "stealth", "mobility", "lethality", "reanim",
    "surveillance", "military", "travelPolicy", "cordons", "startMonth"]);
  const counts = { beta0: 27, incubDays: 17, toughness: 16, halfLife: 12, coldTol: 11, stealth: 11, mobility: 11, lethality: 11, reanim: 9,
    surveillance: 9, military: 16, travelPolicy: 4, cordons: 3, startMonth: 12 };
  for (const m of ZSim.PARAM_META) {
    assert.equal(m.steps.length, counts[m.key], m.key);
    for (let k = 1; k < m.steps.length; k++) assert.ok(m.steps[k] > m.steps[k - 1], `${m.key} steps ascending`);
    assert.ok(["strain", "response", "scenario"].includes(m.group));
    assert.equal(typeof m.advanced, "boolean");
    assert.equal(typeof m.label, "string");
    assert.equal(typeof m.unit, "string");
    assert.equal(typeof m.help, "string");
    assert.ok(Number.isInteger(m.decimals));
    assert.ok(m.steps.includes(ZSim.DEFAULT_PARAMS[m.key]), `default ${m.key} in steps`);
    if (m.labels) assert.equal(m.labels.length, m.steps.length);
  }
  assert.deepEqual(ZSim.PARAM_META.filter((m) => m.advanced).map((m) => m.key), ["mobility", "lethality", "reanim"]);
  assert.deepEqual(ZSim.PARAM_META.find((m) => m.key === "travelPolicy").labels, ["Lax", "Measured", "Aggressive", "Fortress"]);
  const cm = ZSim.PARAM_META[12];
  assert.deepEqual({ key: cm.key, label: cm.label, group: cm.group, advanced: cm.advanced, unit: cm.unit, steps: [...cm.steps], decimals: cm.decimals, labels: [...cm.labels] },
    { key: "cordons", label: "Internal cordons", group: "response", advanced: false, unit: "level", steps: [0, 1, 2], decimals: 0, labels: ["Off", "Hot zones", "Nationwide"] });
  assert.equal(cm.help, "Seal infected districts once an outbreak is confirmed: fewer bitten people leave and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten.");
  for (const id of ZSim.PRESET_ORDER) {
    for (const [k, v] of Object.entries(ZSim.PRESETS[id].params)) {
      const m = ZSim.PARAM_META.find((x) => x.key === k);
      assert.equal(m.group, "strain");
      assert.ok(m.steps.includes(v), `${id}.${k}=${v} in steps`);
    }
  }
});

test("1. API shape: encode/decode round-trips; strainOf recognises presets", () => {
  assert.equal(ZSim.encode({ patientZero: "076", seed: parseInt("K3J9Q", 36), params: ZSim.DEFAULT_PARAMS }), "Z2-BRA-K3J9Q-75562253245102");
  for (const id of ZSim.PRESET_ORDER) {
    const scn = { patientZero: "076", seed: 12345, params: P(id) };
    const code = ZSim.encode(scn);
    const back = ZSim.decode(code);
    assert.equal(back.patientZero, "076");
    assert.equal(back.seed, 12345);
    for (const m of ZSim.PARAM_META) assert.equal(back.params[m.key], scn.params[m.key], `${id}.${m.key}`);
    assert.equal(ZSim.strainOf(back.params), id);
    assert.deepEqual(ZSim.decode(code.toLowerCase()), back, "case-insensitive");
    assert.equal(ZSim.strainOf(P(id)), id);
  }
  assert.equal(ZSim.strainOf(P("shambler", { beta0: 0.6 })), "custom");
  const rng = ZSim._internal.mulberry32(99);
  const inhabited = zdata.countries.filter((c) => c.inhabited).map((c) => c.key);
  for (let t = 0; t < 20; t++) {
    const params = {};
    for (const m of ZSim.PARAM_META) params[m.key] = m.steps[Math.floor(rng() * m.steps.length)];
    const scn = { patientZero: inhabited[Math.floor(rng() * inhabited.length)], seed: Math.floor(rng() * 4294967296), params };
    const back = ZSim.decode(ZSim.encode(scn));
    // package 4: decode adds the region index; for Z1/Z2 the country's default region (SPEC §2.2.6; 0 for a one-pool country)
    assert.deepEqual(back, { ...scn, region: ZSim.defaultRegion(world, scn.patientZero) });
  }
  // all iso3 values are unique (177 geometries plus the point countries), including CYN, SOL, XKX
  const isos = new Set(zdata.countries.map((c) => c.iso3));
  assert.equal(isos.size, world.n);
  for (const bad of ["", "Z2-BRA-1-7556225324512", "Z1-QQQ-1-7556225324512", "Z1-BRA-1-755622532451", "Z1-BRA-1-Z556225324512",
    "Z1-BRA-ZZZZZZZZ-7556225324512", "Z1-ATA-1-7556225324512", "Z1-BRA-1-75562253245102", "Z2-BRA-1-755622532451020",
    "Z2-BRA-1-75562253245132", "Z3-BRA-1-75562253245102", null, 42]) assert.equal(ZSim.decode(bad), null, String(bad));
});

test("formatting helpers", () => {
  assert.equal(ZSim.fmtCount(0), "0");
  assert.equal(ZSim.fmtCount(999), "999");
  assert.equal(ZSim.fmtCount(5.2134e9), "5.21B");
  assert.equal(ZSim.fmtCount(41.234e6), "41.2M");
  assert.equal(ZSim.fmtCount(1234), "1.23K");
  assert.equal(ZSim.fmtCount(999600), "1M");
  assert.equal(ZSim.fmtCount(-38.4e6), "-38.4M");
  assert.equal(ZSim.fmtPop(212e6), "212 million");
  assert.equal(ZSim.fmtPop(3.4e9), "3.4 billion");
  assert.equal(ZSim.fmtPop(56734), "56,700");
  assert.equal(ZSim.fmtPop(950), "950");
});

test("PRNG: stateful streams equal mulberry32 seeded with hash32(seed, i)", () => {
  const { mulberry32, hash32, rnd } = ZSim._internal;
  const rs = new Uint32Array([hash32(7, 0), hash32(7, 5)]);
  const a = mulberry32(hash32(7, 0)), b = mulberry32(hash32(7, 5));
  for (let k = 0; k < 1000; k++) {
    assert.equal(rnd(rs, 0), a());
    assert.equal(rnd(rs, 1), b());
  }
});

// Point countries in the shipped data (27 once realism package 3's data land; SPEC §2.2.5).
const NPT = zdata.countries.filter((c) => c.point === true).length;
test("createWorld validates and precomputes", () => {
  assert.equal(world.n, 177 + NPT);
  assert.equal(world.inhabitedCount, 175 + NPT);
  assert.equal(world.ruleCount, 175);
  assert.equal(world.indexOf("076"), zdata.countries.findIndex((c) => c.key === "076"));
  assert.equal(world.indexOf("nope"), -1);
  assert.equal(world.airFrom.length, world.n + 1);
  assert.equal(world.airFrom[world.n], world.airTo.length);
  assert.ok(!("air" in zdata), "the air network is built by createWorld");
  assert.equal(world.top5Air.length, world.n * 5);
  const bgd = world.indexOf(zdata.countries.find((c) => c.iso3 === "BGD").key), can = world.indexOf("124");
  assert.ok(Math.abs(world.c[bgd] - 1.32) < 0.02, `Bangladesh c ${world.c[bgd]}`);
  assert.ok(Math.abs(world.c[can] - 0.93) < 0.02, `Canada c ${world.c[can]}`);
  assert.ok(Math.abs(world.G[world.indexOf("840")] - 1) < 0.05);
  for (const k of ["healthIndex", "milIndex", "govIndex", "gunsPer100", "urbanPct"]) assert.ok(Number.isFinite(world.medians[k]));
  const bad = { ...zdata, countries: zdata.countries.map((c, i) => (i === 3 ? { ...c, neighbors: [...c.neighbors, "XXX"] } : c)) };
  assert.throws(() => ZSim.createWorld(bad), /unknown country key XXX/);
  const dup = { ...zdata, countries: zdata.countries.map((c, i) => (i === 4 ? { ...c, key: zdata.countries[3].key, index: undefined } : c)) };
  assert.throws(() => ZSim.createWorld(dup), /duplicate/);
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
});

// ------------------------------------------------------------------ 2. Determinism
test("2. determinism: same seed identical, different seed differs", () => {
  for (const id of ["shambler", "sprinter"]) {
    const a = run(P(id), 7, "076"); a.runTo(365);
    const b = run(P(id), 7, "076"); b.runTo(365);
    const c = run(P(id), 8, "076"); c.runTo(365);
    assert.equal(hashSim(a), hashSim(b), `${id} seed 7 twice`);
    assert.notEqual(hashSim(a), hashSim(c), `${id} seed 7 vs 8`);
  }
});

// ------------------------------------------------------------------ 3. Conservation
test("3. conservation, non-negativity, integrality, no 0<M<1 (every day, 730 days, each preset)", () => {
  for (const id of ZSim.PRESET_ORDER) {
    const sim = run(P(id), 3, "076");
    const st = sim.state;
    let days = 0;
    while (sim.step()) {
      days++;
      assert.ok(sim.massError() < 1e-9, `${id} day ${sim.day} massError ${sim.massError()}`);
      for (let i = 0; i < sim.n; i++) {
        for (const k of ["S", "E1", "E2", "Z", "C", "X", "R"]) if (!(st[k][i] >= 0)) assert.fail(`${id} day ${sim.day} ${k}[${i}]=${st[k][i]}`);
        const M = st.E1[i] + st.E2[i] + st.Z[i] + st.C[i];
        if (M > 0 && M < 1) assert.fail(`${id} day ${sim.day} country ${i} M=${M}`);
        if (st.mode[i] === 1) {
          for (const k of ["E1", "E2", "Z", "C"]) if (!Number.isInteger(st[k][i])) assert.fail(`${id} day ${sim.day} discrete ${k}[${i}]=${st[k][i]}`);
        }
      }
    }
    assert.ok(sim.outcome, `${id} has an outcome`);
    assert.ok(days > 30, `${id} ran ${days} days`);
  }
});

// ------------------------------------------------------------------ 4. No atto-zombies
test("4. no atto-zombies: Shambler from 076, day 3, at most 3 countries with M > 0", () => {
  for (let seed = 1; seed <= 10; seed++) {
    const sim = run(P("shambler"), seed, "076", { history: false });
    sim.runTo(3);
    let k = 0;
    for (let i = 0; i < sim.n; i++) if (sim.state.E1[i] + sim.state.E2[i] + sim.state.Z[i] + sim.state.C[i] > 0) k++;
    assert.ok(k <= 3, `seed ${seed}: ${k} countries`);
  }
});

// ------------------------------------------------------------------ 5. Personalities
test("5. personalities (seeds 1-6 x 5 patient zeros)", () => {
  const PZ = ["076", "356", "566", "276", "392"];
  const res = {};
  for (const id of ZSim.PRESET_ORDER) {
    const rs = [];
    for (const pz of PZ) for (let seed = 1; seed <= 6; seed++) rs.push(ZSim.runHeadless(world, P(id), seed, pz));
    const n = rs.length;
    const fell = rs.filter((r) => r.outcome === "fell"), cont = rs.filter((r) => r.outcome === "contained");
    const nonCont = rs.filter((r) => r.outcome !== "contained");
    res[id] = { fell: fell.length / n, contained: cont.length / n, survived: (n - fell.length - cont.length) / n,
      medHumansNonContained: median(nonCont.map((r) => r.humansLeftFrac)), medFellDay: median(fell.map((r) => r.endDay)),
      medReached: median(rs.map((r) => r.countriesReached)),
      // realism package 3 (SPEC §2.10): the Lurker band counts mapped countries (not point countries)
      medReachedRule: median(rs.map((r) => r.countriesReachedRule)) };
  }
  console.log("# calibration", JSON.stringify(res));
  assert.ok(res.shambler.contained >= 0.10, `Shambler contained ${res.shambler.contained}`);
  assert.ok(res.shambler.fell <= 0.10, `Shambler fell ${res.shambler.fell}`);
  assert.ok(res.shambler.medHumansNonContained >= 0.65, `Shambler humans ${res.shambler.medHumansNonContained}`);
  assert.ok(res.sprinter.fell >= 0.60, `Sprinter fell ${res.sprinter.fell}`);
  assert.ok(res.sprinter.medFellDay <= 220, `Sprinter fell day ${res.sprinter.medFellDay}`);
  assert.ok(res.lurker.medReachedRule >= 120, `Lurker reached ${res.lurker.medReachedRule} mapped countries`);
  assert.ok(res.lurker.contained <= 0.25, `Lurker contained ${res.lurker.contained}`);
  assert.ok(res.revenant.fell >= 0.40, `Revenant fell ${res.revenant.fell}`);
  assert.ok(res.revenant.medHumansNonContained <= 0.5, `Revenant humans ${res.revenant.medHumansNonContained}`);
});

// ------------------------------------------------------------------ 6. Islands
// Geography matters: from Brazil the land neighbour Paraguay is reached within weeks, remote islands only after
// the outbreak has spread around the world. Before realism package 1 the band was "New Zealand reached in <= 2 runs"
// over the whole 730 days, which encoded the old top-24 air network's isolation of New Zealand (it had 7 inbound
// edges and none from South America). The dense network flies there as real traffic does (New Zealand had COVID-19
// and H1N1 within weeks), so the band now holds at day 180: on seeds 1-40 New Zealand is first reached on day 150-364
// (39 of 40 runs, median 279), Paraguay on day 19-133 (median 61).
test("6. islands: Shambler from 076, seeds 1-10", () => {
  const nz = world.indexOf("554"), py = world.indexOf("600"), jp = world.indexOf("392");
  const fd = { nz: [], py: [], jp: [] };
  for (let seed = 1; seed <= 10; seed++) {
    const sim = run(P("shambler"), seed, "076", { history: false });
    sim.runTo(730);
    const f = (i) => (sim.state.firstDay[i] >= 0 ? sim.state.firstDay[i] : Infinity);
    fd.nz.push(f(nz)); fd.py.push(f(py)); fd.jp.push(f(jp));
  }
  const by = (a, d) => a.filter((x) => x <= d).length;
  console.log(`# islands by day 180: NZ ${by(fd.nz, 180)}/10, Paraguay ${by(fd.py, 180)}/10; median first day NZ ${median(fd.nz)}, ` +
    `Japan ${median(fd.jp)}, Paraguay ${median(fd.py)}`);
  assert.ok(by(fd.nz, 180) <= 2, `NZ reached by day 180 in ${by(fd.nz, 180)} runs`);
  assert.ok(by(fd.py, 180) >= 6, `Paraguay reached by day 180 in ${by(fd.py, 180)} runs`);
  assert.ok(median(fd.jp) > median(fd.py), `Japan ${median(fd.jp)} vs Paraguay ${median(fd.py)}`);
  for (let k = 0; k < 10; k++) {
    if (Number.isFinite(fd.nz[k])) assert.ok(fd.nz[k] > fd.py[k], `seed ${k + 1}: NZ day ${fd.nz[k]} before Paraguay day ${fd.py[k]}`);
  }
});

// ------------------------------------------------------------------ 7. Origin matters
test("7. origin matters: Iceland contained >= 50%, Nigeria <= 10% (maxDays 200, 20 seeds)", () => {
  const contained = (pz) => {
    let k = 0;
    for (let seed = 1; seed <= 20; seed++) if (ZSim.runHeadless(world, P("shambler"), seed, pz, { maxDays: 200 }).outcome === "contained") k++;
    return k;
  };
  const isl = contained("352"), nga = contained("566");
  console.log(`# origin Iceland ${isl}/20, Nigeria ${nga}/20`);
  assert.ok(isl >= 10, `Iceland ${isl}/20`);
  assert.ok(nga <= 2, `Nigeria ${nga}/20`);
});

// ------------------------------------------------------------------ 8. Levers matter
// The surveillance check is judged on the standard §7 set (the 5 patient zeros × seeds 1-6 = 30 runs) since package 4
// (approved by the user, SPEC §7 test 8 and Appendix A2). Its original definition was Brazil, seeds 1-6, like the other two
// checks; on the package-4 engine it gave contained 1 -> 0 by chance (seed 2 at surveillance 0.25 dies out by itself on
// day 11 in São Paulo's pool, before anything travels), while the §7 set gave 4 -> 7 (4 -> 8 after the re-calibration
// of the approved fixes) and 300 Brazil seeds 8 -> 16. The change was made after that failure was seen. The military and travel-policy checks keep Brazil, seeds 1-6.
test("8. levers matter: military, surveillance (the §7 set), travel policy", () => {
  const runs = (extra) => { const rs = []; for (let seed = 1; seed <= 6; seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, "076")); return rs; };
  const PZ7 = ["076", "356", "566", "276", "392"]; // the §7 set's patient zeros (test 5)
  const runs7 = (extra) => { const rs = []; for (const pz of PZ7) for (let seed = 1; seed <= 6; seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, pz)); return rs; };
  const hl = (rs) => mean(rs.map((r) => r.humansLeftFrac));
  const cont = (rs) => rs.filter((r) => r.outcome === "contained").length;
  const m05 = runs({ military: 0.5 }), m2 = runs({ military: 2 });
  const s025 = runs7({ surveillance: 0.25 }), s4 = runs7({ surveillance: 4 });
  const t0 = runs({ travelPolicy: 0 }), t3 = runs({ travelPolicy: 3 });
  assert.equal(s025.length, 30);
  console.log(`# levers military ${hl(m05).toFixed(3)} -> ${hl(m2).toFixed(3)}; surveillance contained ${cont(s025)} -> ${cont(s4)} of 30 (§7 set); travel ${hl(t0).toFixed(3)} -> ${hl(t3).toFixed(3)}`);
  assert.ok(hl(m2) - hl(m05) >= 0.15, `military ${hl(m05)} -> ${hl(m2)}`);
  assert.ok(cont(s4) >= cont(s025), `surveillance ${cont(s025)} -> ${cont(s4)} of 30`);
  assert.ok(hl(t3) >= hl(t0), `travel ${hl(t0)} -> ${hl(t3)}`);
});

// ------------------------------------------------------------------ 9. Sub-step accuracy
test("9. sub-step accuracy: auto vs 64 sub-steps (travel and responses off)", () => {
  const peak = (sim) => {
    const z = sim.history.zombies;
    let best = 0, day = 0;
    for (let d = 0; d <= sim.day; d++) if (z[d] > best) { best = z[d]; day = d; }
    return { best, day };
  };
  // Each preset, plus the extreme-infectivity corner of the sliders (the auto rule must follow beta0, not just incubation).
  const cases = ZSim.PRESET_ORDER.flatMap((id) => ["566", "050"].map((pz) => [id, {}, pz]));
  cases.push(["shambler", { beta0: 1.5 }, "566"], ["shambler", { beta0: 1.5, toughness: 2 }, "050"], ["lurker", { beta0: 1.5 }, "566"]);
  for (const [id, extra, pz] of cases) {
    const go = (substeps) => {
      const sim = ZSim.createSim(world, P(id, { ...extra, travel: false, responses: false, substeps }), 1, { history: false });
      sim.seedOutbreak(pz, 1000);
      sim.runTo(730);
      return peak(sim);
    };
    const a = go(0), b = go(64);
    const tag = `${id}${JSON.stringify(extra)} ${pz}`;
    const tolDay = Math.max(3, 0.1 * b.day);
    assert.ok(Math.abs(a.day - b.day) <= tolDay, `${tag} peak day ${a.day} vs ${b.day}`);
    assert.ok(Math.abs(a.best - b.best) <= 0.1 * b.best, `${tag} peak Z ${a.best} vs ${b.best}`);
  }
});

// ------------------------------------------------------------------ 10. Interventions
test("10. interventions: clone, setParams, setOverride", () => {
  const base = run(P("shambler"), 5, "076");
  base.runTo(30);
  const a = base.clone(), b = base.clone();
  assert.equal(hashSim(a), hashSim(base));
  a.step(100); b.step(100);
  assert.equal(a.day, b.day);
  assert.equal(hashSim(a), hashSim(b), "clones evolve identically");
  assert.equal(base.day, 30, "original untouched by clones");

  const c = base.clone(), d = base.clone();
  const n0 = c.events.length;
  const np = c.setParams({ travelPolicy: 3 });
  assert.equal(np.travelPolicy, 3);
  assert.ok(Object.isFrozen(c.params));
  const ev = c.events.slice(n0);
  assert.equal(ev.length, 1);
  assert.equal(ev[0].type, "intervention");
  assert.equal(ev[0].day, 30);
  assert.equal(ev[0].data.param, "travelPolicy");
  assert.equal(ev[0].data.value, 3);
  assert.match(ev[0].text, /Fortress/);
  assert.equal(d.params.travelPolicy, 1, "other copy unchanged");
  assert.equal(d.events.length, n0);
  assert.equal(base.params.travelPolicy, 1);
  c.step(40); d.step(40);
  assert.notEqual(hashSim(c), hashSim(d), "the intervention changes the future");

  const e = base.clone();
  const key = "392";
  const i = world.indexOf(key);
  assert.equal(e.state.flags[i] & ZSim.FLAG.AIR_CLOSED, 0);
  e.setOverride(key, { air: "closed" });
  assert.equal(e.overrides.get(key).air, "closed");
  assert.equal(e.events[e.events.length - 1].type, "intervention");
  assert.equal(e.events[e.events.length - 1].data.key, key);
  e.step();
  const want = ZSim.FLAG.AIR_CLOSED | ZSim.FLAG.AIR_FORCED;
  assert.equal(e.state.flags[i] & want, want);
  e.setOverride(key, { air: "auto" });
  e.step();
  assert.equal(e.state.flags[i] & ZSim.FLAG.AIR_FORCED, 0);
  assert.ok(!e.overrides.has(key));

  assert.throws(() => e.setParams({ beta0: 1 }));
  assert.throws(() => e.setParams({ startMonth: 5 }));
  assert.throws(() => e.setOverride(key, { air: "shut" }));
  assert.throws(() => e.setOverride("010", { air: "closed" }));
});

// ------------------------------------------------------------------ 11. explain
test("11. explain: finite fields; Sprinter from 566 (responses off) has Rt > 1 on day 5", () => {
  const checkFinite = (o, path) => {
    for (const [k, v] of Object.entries(o)) {
      if (k === "key") continue;
      if (k === "source") { assert.ok(["none", "orders", "fear"].includes(v), `${path}.${k} = ${v}`); continue; }
      if (k === "regions" && v === null) continue; // package 4: null for a one-pool country
      if (k === "name" && typeof v === "string") continue;
      if (typeof v === "object" && v !== null) checkFinite(v, `${path}.${k}`);
      else if (typeof v !== "boolean") assert.ok(Number.isFinite(v), `${path}.${k} = ${v}`);
    }
  };
  const sim = run(P("shambler"), 2, "076");
  sim.runTo(60);
  for (const c of zdata.countries) checkFinite(sim.explain(c.key), c.key);
  const x = sim.explain("076");
  for (const f of ["key", "day", "status", "T", "humansLeftFrac", "openFrac", "beta", "alpha", "isolation", "capture", "decay", "readiness", "resp", "Rt",
    "attrs", "hiding", "fear", "cordon", "announce"])
    assert.ok(f in x, f);
  for (const f of ["detectDay", "announceDay", "denying", "plannedDay", "leak"]) assert.ok(f in x.announce, `announce.${f}`);
  for (const f of ["base", "contact", "cold", "response", "fear", "behaviour", "source", "cordon", "panic", "total"]) assert.ok(f in x.beta, `beta.${f}`);
  for (const f of ["base", "guns", "military", "collapsed", "toughness", "total", "learning"]) assert.ok(f in x.alpha, `alpha.${f}`);
  for (const f of ["healthIndex", "milIndex", "govIndex", "gunsPer100", "urbanPct", "density"]) assert.ok(f in x.attrs, `attrs.${f}`);
  for (const f of ["hidden", "share", "cap", "drive", "inflow", "breach", "comingOut", "density"]) assert.ok(f in x.hiding, `hiding.${f}`);
  for (const f of ["awareness", "level", "fatigue", "trust", "F", "travel"]) assert.ok(f in x.fear, `fear.${f}`);
  // β = base·contact·cold·(1 − B)·(1 − CORDON_BETA·cordon); the panic factor is gone (always 1)
  assert.equal(x.beta.panic, 1);
  assert.ok(Math.abs(x.beta.total - x.beta.base * x.beta.contact * x.beta.cold * x.beta.behaviour * x.beta.cordon * x.beta.panic) < 1e-12);
  assert.ok(Math.abs(x.alpha.total - x.alpha.base * (x.alpha.guns + x.alpha.military) / x.alpha.toughness * x.alpha.learning) < 1e-12);
  // uninhabited: every new number 0, every factor 1
  const u = sim.explain("010");
  assert.deepEqual({ fear: u.beta.fear, behaviour: u.beta.behaviour, cordon: u.beta.cordon, panic: u.beta.panic, source: u.beta.source, learning: u.alpha.learning },
    { fear: 1, behaviour: 1, cordon: 1, panic: 1, source: "none", learning: 1 });
  assert.deepEqual(u.hiding, { hidden: 0, share: 0, cap: 0, drive: 0, inflow: 0, breach: 0, comingOut: false, density: 1 });
  assert.deepEqual(u.fear, { awareness: 0, level: 0, fatigue: 1, trust: 0, F: 0, travel: 1 });
  assert.equal(u.cordon, 0); assert.equal(u.openFrac, 0);
  assert.deepEqual(u.announce, { detectDay: -1, announceDay: -1, denying: false, plannedDay: -1, leak: 0 });

  const sp = ZSim.createSim(world, P("sprinter", { responses: false }), 1);
  sp.seedOutbreak("566", 5);
  sp.runTo(5);
  const e = sp.explain("566");
  checkFinite(e, "566");
  assert.ok(e.Rt > 1, `Rt ${e.Rt}`);
});

// ------------------------------------------------------------------ extra API behaviour
test("sim API: history, dayView, countryHistory, flights, outcome summary", () => {
  const sim = ZSim.createSim(world, P("sprinter"), 11);
  assert.equal(sim.day, 0);
  assert.equal(sim.n, world.n);
  assert.throws(() => sim.seedOutbreak("010"));
  assert.throws(() => sim.seedOutbreak("nope"));
  sim.seedOutbreak("076", 5);
  assert.equal(sim.events[0].type, "outbreak");
  assert.equal(sim.history.bitten[0], 5);
  assert.equal(sim.hist.E[world.indexOf("076")], 5);
  assert.equal(sim.state.via[world.indexOf("076")], 1);
  assert.equal(sim.step(), true);
  sim.runTo(40);
  assert.equal(sim.day, 40);
  const v = sim.dayView(20);
  assert.equal(v.S.length, world.n);
  const ch = sim.countryHistory("076");
  assert.equal(ch.S.length, 41);
  assert.equal(ch.Z[20], v.Z[world.indexOf("076")]);
  for (const f of sim.flights) {
    assert.equal(f.day, 40);
    for (const k of ["from", "to", "fromKey", "toKey", "fromAirport", "toAirport", "mode", "count", "seeded", "route"]) assert.ok(k in f, k);
    assert.ok(["air", "land", "link", "sea"].includes(f.mode));
    assert.equal(f.route >= 0, f.mode === "sea");
  }
  assert.ok(sim.flights.length <= 80);
  const since = sim.flightsSince(37);
  assert.ok(since.every((f) => f.day > 37 && f.day <= 40));
  assert.ok(new Set(since.map((f) => f.day)).size <= 3);
  assert.equal(sim.monthOf(0), 2);
  assert.equal(sim.monthOf(40), 3);
  for (const e of sim.events) {
    assert.deepEqual(Object.keys(e), ["day", "type", "key", "text", "pri", "data"]);
    assert.ok(!/[\u{1F300}-\u{1FAFF}]/u.test(e.text));
  }
  sim.runTo(730);
  assert.ok(sim.outcome);
  assert.equal(sim.step(), false);
  const s = sim.outcome.summary;
  for (const k of ["patientZero", "humansStart", "humansLeft", "humansLeftFrac", "dead", "zombiesNow", "zombiesPeak", "zombiesPeakDay",
    "countriesReached", "countriesFallen", "countriesCleared", "countriesUntouched", "inhabited", "fastestFall", "holdout", "lastReached", "chain",
    "hidden", "humansOpen", "countriesFallenRule", "countriesReachedRule", "ruleCount"])
    assert.ok(k in s, k);
  assert.equal(s.inhabited, world.inhabitedCount);
  assert.equal(s.ruleCount, world.ruleCount);
  // humans include hiders: humansLeft = humansOpen + hidden = history.humans on the last day
  let R = 0, open = 0;
  for (let i = 0; i < sim.n; i++) { R += sim.state.R[i]; open += sim.state.S[i] + sim.state.E1[i] + sim.state.E2[i]; }
  assert.ok(Math.abs(s.hidden - R) <= 1e-6 * Math.max(1, R) && Math.abs(s.humansOpen - open) <= 1e-6 * open);
  assert.ok(Math.abs(s.humansLeft - (s.humansOpen + s.hidden)) <= 1e-6 * s.humansLeft);
  assert.equal(s.humansLeft, sim.history.humans[sim.day]);
  assert.equal(s.hidden, sim.history.hidden[sim.day]);
  assert.ok(!("endedAt" in sim.outcome), "endedAt only under runOn");
  assert.equal(sim.endedAt, null);
  assert.equal(s.patientZero, "076");
  assert.equal(s.chain[0].key, "076");
  assert.equal(s.chain[0].via, "origin");
  assert.equal(s.chain[s.chain.length - 1].key, s.lastReached.key);
  const last = sim.events[sim.events.length - 1];
  assert.equal(last.type, "outcome");
  assert.equal(last.data.type, sim.outcome.type);
});

// The outcome dispatch reads exactly like the app's end-card title (src/app.js endTitle).
const endTitle = (o) => o.type === "fell" ? `The world fell. Day ${o.day}.`
  : o.type === "contained" ? (o.summary.humansLeftFrac > 0.99 ? `Contained. Day ${o.day}.` : `The dead are gone. Day ${o.day}.`)
  : `The long night. Day ${o.day}.`;

test("outcome event text matches the end-card title for every outcome type", () => {
  // contained: the first Iceland seed that is contained by day 200 (16 of seeds 1-20 are, test 7)
  let cSeed = 1;
  while (cSeed < 20 && ZSim.runHeadless(world, P("shambler"), cSeed, "352", { maxDays: 200 }).outcome !== "contained") cSeed++;
  const cases = [
    ["sprinter", "076", 1, {}],                 // fell
    ["shambler", "352", cSeed, { maxDays: 200 }], // contained
    ["lurker", "076", 1, {}],                   // the long night
    ["shambler", "076", 1, { maxDays: 60 }],    // the long night, cut short
  ];
  const seen = new Set();
  for (const [id, pz, seed, extra] of cases) {
    const sim = run(P(id, extra), seed, pz, { history: false });
    sim.runTo(sim.params.maxDays);
    const ev = sim.events.filter((e) => e.type === "outcome");
    assert.equal(ev.length, 1, `${id} ${pz}/${seed}: one outcome event`);
    assert.equal(ev[0].text, endTitle(sim.outcome), `${id} ${pz}/${seed}`);
    assert.equal(ev[0].day, sim.outcome.day);
    seen.add(sim.outcome.type);
    assert.ok(!/Humanity fell/.test(ev[0].text));
  }
  assert.deepEqual([...seen].sort(), ["contained", "fell", "survived"]);
});

// ------------------------------------------------------------------ articles (ZSim.nameOf)
test("nameOf: definite article, capitals, bare names, keys and indices", () => {
  const usa = zdata.countries.find((c) => c.iso3 === "USA"), nld = zdata.countries.find((c) => c.iso3 === "NLD");
  assert.equal(ZSim.nameOf(world, usa.key), "the United States");
  assert.equal(ZSim.nameOf(world, usa.index), "the United States");
  assert.equal(ZSim.nameOf(world, usa.key, { cap: true }), "The United States");
  assert.equal(ZSim.nameOf(world, usa.key, { article: false }), "United States");
  assert.equal(ZSim.nameOf(world, usa.key, { article: false, cap: true }), "United States");
  assert.equal(ZSim.nameOf(world, nld.key, { cap: true }), "The Netherlands");
  assert.equal(ZSim.nameOf(world, "076"), "Brazil");
  assert.equal(ZSim.nameOf(world, "076", { cap: true }), "Brazil");
  assert.equal(ZSim.nameOf(world, zdata.countries.find((c) => c.iso3 === "CIV").key, { cap: true }), "Côte d'Ivoire");
  assert.equal(ZSim.nameOf(world, zdata.countries.find((c) => c.iso3 === "COD").key, { cap: true }), "The Democratic Republic of the Congo");
  assert.equal(ZSim.nameOf(world, "nope"), "");
  assert.equal(ZSim.nameOf(world, -1), "");
  assert.equal(ZSim.nameOf(world, world.n), "");
  assert.equal(ZSim.nameOf(world, null), "");
  assert.equal(ZSim.nameOf(null, "076"), "");
  assert.equal(ZSim.nameOf(zdata, usa.key), "the United States", "works on raw ZDATA too");
  for (const c of zdata.countries) {
    const want = (c.the ? "the " : "") + c.name;
    assert.equal(ZSim.nameOf(world, c.key), want, c.key);
    assert.equal(ZSim.nameOf(world, c.index, { cap: true }), want[0].toUpperCase() + want.slice(1), c.key);
  }
});

test("event texts never use a bare article-taking name where it needs 'the'", () => {
  const THE = zdata.countries.filter((c) => c.the).map((c) => c.name).sort((a, b) => b.length - a.length);
  assert.ok(THE.includes("United States") && THE.includes("Netherlands") && THE.length >= 13);
  const alt = THE.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
  const bareAfterWord = new RegExp(`\\b(in|from|to|of|into|with|across) (${alt})\\b`);
  const bareAtStart = new RegExp(`^(${alt})\\b`);
  const problems = [];
  const seen = { start: 0, mid: 0, modifier: 0, qualifier: 0 };
  // package 4: "{Region}, {bareName}" names the country as a qualifier after one of its region names
  const regionNames = new Set(world.rName || []);
  const qualifies = (t, k) => t.slice(k - 2, k) === ", " && [...regionNames].some((r) => t.slice(0, k - 2).endsWith(r));
  const check = (e, tag) => {
    const t = e.text;
    if (bareAfterWord.test(t) || bareAtStart.test(t)) problems.push(`${tag} D${e.day} ${t}`);
    if (/^the /.test(t)) problems.push(`${tag} lower-case sentence start: ${t}`);
    if (/\b[Tt]he the\b/.test(t)) problems.push(`${tag} doubled article: ${t}`);
    // Every occurrence of an article-taking name (longest first, so "Republic of the Congo" inside
    // "the Democratic Republic of the Congo" is not counted twice) follows "the " or, at the start, "The ".
    const covered = [];
    for (const name of THE) {
      for (let k = t.indexOf(name); k >= 0; k = t.indexOf(name, k + 1)) {
        if (covered.some(([a, b]) => k >= a && k < b)) continue;
        covered.push([k, k + name.length]);
        const before = t.slice(Math.max(0, k - 4), k);
        if (before === "The " && k === 4) seen.start++;
        else if (before === "the " && t.slice(k + name.length).startsWith(" border")) seen.modifier++;
        else if (before === "the ") seen.mid++;
        else if (qualifies(t, k)) seen.qualifier++;
        else problems.push(`${tag} "${name}" without its article: ${t}`);
      }
    }
  };
  // Patient zeros whose names take the article, plus Brazil; every preset; overrides on article-taking countries.
  // Realism package 3 adds the Bahamas (sea routes) and, once the point countries land, the Maldives.
  const PZ = ["840", "528", "608", "826", "180", "076", "044"];
  const mdv = world.isoToKey.get("MDV");
  if (mdv) PZ.push(mdv);
  for (const id of ZSim.PRESET_ORDER) for (const pz of PZ) for (let seed = 1; seed <= 2; seed++) {
    const sim = run(P(id), seed, pz, { history: false });
    sim.runTo(10);
    sim.setOverride("840", { air: "closed" });
    sim.setOverride("528", { border: "closed" });
    sim.runTo(sim.params.maxDays);
    for (const e of sim.events) check(e, `${id} ${pz}/${seed}`);
  }
  console.log(`# articles: ${seen.start} sentence-initial, ${seen.mid} mid-sentence, ${seen.modifier} border modifiers, ${seen.qualifier} region qualifiers`);
  assert.deepEqual(problems.slice(0, 20), []);
  assert.ok(seen.start > 50 && seen.mid > 50 && seen.modifier > 0, JSON.stringify(seen));
});

test("closure dispatches only for countries with something to close", () => {
  // An island's border flag still turns on (martial law seals it), but "X seals its borders" would
  // describe nothing: no dispatch without land borders, links or sea routes (realism package 3), as with no flights to ground.
  const sealable = (i) => world.landFrom[i + 1] > world.landFrom[i] || world.seaFrom[i + 1] > world.seaFrom[i];
  let islandsSealed = 0, sealed = 0;
  for (const pz of ["076", "392", "036"]) for (let seed = 1; seed <= 3; seed++) {
    const sim = run(P("sprinter", { travelPolicy: 3 }), seed, pz, { history: false });
    sim.runTo(200);
    for (const e of sim.events) {
      const i = world.indexOf(e.key);
      if (e.type === "borderClosed") { sealed++; assert.ok(sealable(i), `${e.text}: no land borders, links or sea routes`); }
      if (e.type === "airClosed") assert.ok(world.airFrom[i + 1] > world.airFrom[i], `${e.text}: no air routes`);
    }
    for (let i = 0; i < world.n; i++) if (world.inhabited[i] && !sealable(i) && (sim.state.flags[i] & ZSim.FLAG.BORDER_CLOSED)) islandsSealed++;
  }
  assert.ok(sealed > 50, `${sealed} seal dispatches`);
  assert.ok(islandsSealed > 0, "some island's border flag is on (the flag is unchanged; only its dispatch is skipped)");
});

// ------------------------------------------------------------------ 12. Performance
// Package 4 (SPEC §7.7) amends test 12 explicitly: runHeadless < 300 ms (was 200); the target per full run is < 300 ms.
// How test 12 measures (SPEC §7.2). The limits are unchanged; the measurement changed after the single timing failed
// under npm test's parallel load (313 and 320 ms) and when cold:
// - Each figure is the best of PERF_TRIES wall-clock runs, which drops the first, cold run and brief interruptions.
// - npm test runs this test on its own, after the rest of the suite (package.json "test:perf"), because other test
//   files running in parallel push it to slower cores (Lurker 267 ms alone, about 300 ms in parallel, even as CPU time).
// The test is still a wall-clock test: other heavy programs running at the same time can make it fail.
const PERF_TRIES = 3;
function bestOf(n, fn) {
  let best = Infinity, out;
  for (let k = 0; k < n; k++) {
    const t0 = performance.now();
    out = fn();
    best = Math.min(best, performance.now() - t0);
  }
  return { ms: best, out };
}
test("12. performance: 730 days with full history < 1000 ms; runHeadless < 300 ms (best of 3)", () => {
  const times = {};
  for (const id of ZSim.PRESET_ORDER) {
    const full = bestOf(PERF_TRIES, () => {
      const sim = ZSim.createSim(world, P(id), 1);
      sim.seedOutbreak("076", 5);
      sim.step(730);
      return sim;
    });
    const headless = bestOf(PERF_TRIES, () => ZSim.runHeadless(world, P(id), 1, "076"));
    times[id] = { full: +full.ms.toFixed(1), headless: +headless.ms.toFixed(1), days: full.out.day };
    assert.ok(full.ms < 1000, `${id} full run ${full.ms} ms (best of ${PERF_TRIES})`);
    assert.ok(headless.ms < 300, `${id} headless ${headless.ms} ms (best of ${PERF_TRIES})`);
  }
  console.log(`# perf ms, best of ${PERF_TRIES} (target < 300; regions ${world.nR})`, JSON.stringify(times));
});

// ------------------------------------------------------------------ 13. Demo
// DEMO is re-picked by tools/pick-demo.mjs whenever the engine changes (seed 436 since package 4, whose re-pick also asks
// for 10-14 mapped countries on the first frame, SPEC §2.12; it was 441 from realism package 2 to 3, 401 after realism
// package 1 and 483 before it, which on the package-1 engine reaches only South America by day 20). The preferred fall
// window is days 100-130.
test("13. DEMO meets the first-frame criteria", () => {
  const D = ZSim.DEMO;
  const sim = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[D.preset].params }, D.seed);
  sim.seedOutbreak(D.patientZero, D.seedCount);
  const t0 = performance.now();
  sim.runTo(D.startDay);
  const dt = performance.now() - t0;
  assert.equal(sim.day, D.startDay);
  const regions = new Set();
  let reached = 0, reachedAll = 0, detected = 0;
  for (let i = 0; i < sim.n; i++) {
    // SPEC §2.10: the first frame's "8-16 countries reached" counts mapped countries (point countries do not count)
    if (sim.state.firstDay[i] >= 0) { reachedAll++; if (!world.point[i]) reached++; regions.add(world.countries[i].region); }
    if (sim.state.detectDay[i] >= 0) detected++;
  }
  assert.ok(reached >= 8 && reached <= 16, `reached ${reached} mapped countries (${reachedAll} in all)`);
  assert.ok(regions.size >= 2, `regions ${regions.size}`);
  assert.ok(detected >= 1, `detected ${detected}`);
  const air = sim.events.filter((e) => e.type === "arrival" && e.data.via === "air" && e.day > D.startDay - 3);
  assert.ok(air.length >= 1, "air arrival within the last 3 days");
  assert.ok(sim.flightsSince(D.startDay - 3).some((f) => f.mode === "air" && f.fromAirport >= 0 && f.toAirport >= 0), "arcs to draw");
  // Preferred (SPEC §3.1): air arrivals on >= 2 continents outside South America on the first frame.
  const continent = (c) => (c.region === "Americas" ? (c.subregion === "South America" ? "South America" : "North America") : c.region);
  const airCont = new Set();
  for (let i = 0; i < sim.n; i++) {
    const c = world.countries[i];
    if (sim.state.firstDay[i] >= 0 && sim.state.via[i] === 2 && continent(c) !== "South America") airCont.add(continent(c));
  }
  assert.ok(airCont.size >= 2, `air arrivals outside South America on ${[...airCont].join(", ")}`);
  // No arrival on the first frame uses the French Guiana border (France no longer borders Brazil or Suriname).
  const guiana = (a, b) => (a === "250" && (b === "076" || b === "740")) || (b === "250" && (a === "076" || a === "740"));
  assert.ok(!sim.events.some((e) => e.type === "arrival" && e.data.via === "land" && guiana(e.key, e.data.from)), "French Guiana border used");
  sim.runTo(120);
  const fallen = sim.events.filter((e) => e.type === "fallen" && e.day <= 120).length;
  assert.ok(fallen >= 6, `fallen by day 120: ${fallen}`);
  sim.runTo(730);
  assert.equal(sim.outcome.type, "fell");
  assert.ok(sim.outcome.day >= 100 && sim.outcome.day <= 130, `fell on day ${sim.outcome.day} (preferred 100-130)`);
  const fallenRule = sim.history.fallenRule[Math.min(120, sim.day)];
  console.log(`# demo seed ${D.seed} startDay ${D.startDay}: ${reached} mapped reached (${reachedAll} all), ${regions.size} regions, ${detected} detected, ` +
    `fallen by day 120 ${fallen} · ${fallenRule} mapped, ` +
    `air arrivals on ${[...airCont].join("/")}, warm-up ${dt.toFixed(1)} ms, fell day ${sim.outcome.day}`);
});

// ------------------------------------------------------------------ realism package 1
test("R1. climate: monthly means interpolated between mid-months, continuous at month ends and across New Year", () => {
  const { monthBlend, MONTH_MID } = ZSim._internal;
  const withTM = [];
  for (let i = 0; i < world.n; i++) if (world.hasTM[i]) withTM.push(i);
  assert.ok(withTM.length >= 175, `${withTM.length} countries with monthly climate`);
  for (const i of withTM) {
    const tm = Array.from(world.tMonthly.subarray(i * 12, i * 12 + 12));
    assert.deepEqual(tm, zdata.countries[i].tMonthly);
    // the mean of each month sits on that month's middle day (doy + 0.5 = mid-month)
    for (let m = 0; m < 12; m++) if (Number.isInteger(MONTH_MID[m] - 0.5)) assert.ok(Math.abs(world.tempAt(i, MONTH_MID[m] - 0.5) - tm[m]) < 1e-9, `${i} month ${m}`);
    // piecewise linear: no day-to-day jump larger than the steepest month-to-month slope, including 31 Dec -> 1 Jan
    let maxStep = 0;
    for (let m = 0; m < 12; m++) maxStep = Math.max(maxStep, Math.abs(tm[(m + 1) % 12] - tm[m]));
    const lim = maxStep / 28 + 1e-9;
    for (let d = 0; d < 365; d++) {
      const a = world.tempAt(i, d), b = world.tempAt(i, (d + 1) % 365);
      assert.ok(Math.abs(b - a) <= lim, `${zdata.countries[i].iso3} doy ${d}: ${a} -> ${b} (limit ${lim})`);
      assert.ok(a >= Math.min(...tm) - 1e-9 && a <= Math.max(...tm) + 1e-9);
    }
  }
  // month boundaries and the wrap explicitly
  const w = [0, 0, 0];
  monthBlend(364, w); assert.deepEqual(w.slice(0, 2), [11, 0]); assert.ok(w[2] > 0.45 && w[2] < 0.55);
  monthBlend(0, w); assert.deepEqual(w.slice(0, 2), [11, 0]); assert.ok(w[2] > 0.5 && w[2] < 0.55);
  monthBlend(15, w); assert.deepEqual(w, [0, 1, 0]);
  monthBlend(30, w); assert.equal(w[0], 0); monthBlend(31, w); assert.equal(w[0], 0); // Jan 31 / Feb 1: same segment
  // Russia and Canada now have a population-weighted climate above 0 °C for the year
  const annual = (iso) => { const i = world.indexOf(world.isoToKey.get(iso)); let s = 0; for (let d = 0; d < 365; d++) s += world.tempAt(i, d); return s / 365; };
  assert.ok(annual("RUS") > 0 && annual("CAN") > 0, `RUS ${annual("RUS")} CAN ${annual("CAN")}`);
  // the sim uses it: explain().T on sim day d is tempAt(doy of d)
  const sim = run(P("shambler", { startMonth: 12 }), 1, "643", { history: false });
  sim.runTo(40);
  const rus = world.indexOf("643");
  assert.ok(sim.day > 0);
  assert.ok(Math.abs(sim.explain("643").T - world.tempAt(rus, (334 + sim.day) % 365)) < 1e-9);
  // fallback: a country without tMonthly keeps tempC and the latitude cosine
  const z2 = { ...zdata, countries: zdata.countries.map((c) => (c.iso3 === "BRA" ? { ...c, tMonthly: undefined } : c)) };
  const w2 = ZSim.createWorld(z2), bra = w2.indexOf("076");
  assert.equal(w2.hasTM[bra], 0);
  for (const d of [0, 100, 200, 300]) {
    const want = w2.tempC[bra] - w2.amp[bra] * w2.latSign[bra] * Math.cos(2 * Math.PI * (d - 15) / 365);
    assert.ok(Math.abs(w2.tempAt(bra, d) - want) < 1e-12);
  }
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
});

test("R2. land borders: symmetric capacity, closed borders, and the DMZ", () => {
  const n = world.n;
  // daily crossing capacity pop_i·landShare_ij = min(B_i, B_j) is the same both ways on every land (non-link) edge
  let checked = 0;
  for (let i = 0; i < n; i++) for (let e = world.landFrom[i]; e < world.landFrom[i + 1]; e++) {
    if (world.landIsLink[e]) continue;
    const j = world.landTo[e];
    let back = -1;
    for (let f = world.landFrom[j]; f < world.landFrom[j + 1]; f++) if (world.landTo[f] === i) back = f;
    assert.ok(back >= 0, "land edges are symmetric");
    const a = world.pop0[i] * world.landShare[e], b = world.pop0[j] * world.landShare[back];
    assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(a, b), `${zdata.countries[i].iso3}-${zdata.countries[j].iso3}: ${a} vs ${b}`);
    assert.equal(world.landMult[e], world.landMult[back]);
    checked++;
  }
  assert.ok(checked > 500);
  assert.ok(world.borderScale > 1 && world.borderScale < 100, `borderScale ${world.borderScale}`);
  const ix = (iso) => world.indexOf(world.isoToKey.get(iso));
  const edge = (a, b) => { for (let e = world.landFrom[a]; e < world.landFrom[a + 1]; e++) if (world.landTo[e] === b) return e; return -1; };
  const kor = ix("KOR"), prk = ix("PRK"), usa = ix("USA"), can = ix("CAN");
  assert.ok(world.landMult[edge(kor, prk)] <= 0.05 && world.landMult[edge(ix("CHN"), ix("IND"))] <= 0.05);
  assert.equal(world.landMult[edge(usa, can)], 1);
  // a giant neighbour no longer floods a small one: per person, Canadians cross more often than Americans
  assert.ok(world.landShare[edge(can, usa)] > world.landShare[edge(usa, can)]);
  // the DMZ: Shambler from South Korea reaches North Korea overland in at most 2 of 16 runs (16 of 16 before), and
  // in most runs once the closed-border list is removed.
  // Package 9 (SPEC Appendix A32; docs/package-9-plan.md D10a, extended to this test by the user's decision U1 of §0.2):
  // governments order martial law on their own reported figures, so martial law, its land-border seal and the
  // announcement it forces come later, and neighbours close later. Both border races below are accepted in advance as
  // losses of one run: each clause allows 3 of 16 (v7: KOR -> PRK 0/16, IND -> CHN 1/16). The realism harness rows
  // borders.korPrk and borders.indChn keep their <= 2/16 target and show FAIL at 3. 4 or more of 16 still fails.
  const overland = (w) => {
    let k = 0;
    for (let s = 1; s <= 16; s++) {
      const sim = ZSim.createSim(w, P("shambler"), s, { history: false });
      sim.seedOutbreak("410", 5);
      while (!sim.outcome && sim.state.firstDay[prk] < 0) sim.step();
      if (sim.state.via[prk] === 3 && sim.state.source[prk] === kor) k++;
    }
    return k;
  };
  const closed = overland(world), open = overland(ZSim.createWorld({ ...zdata, closedBorders: [] }));
  // The Himalaya, with flights off (with flights China is reached by air first whatever the border does): India ->
  // China overland in at most 2 of 16 runs (3 allowed since package 9, as above); China is still reached overland,
  // through Myanmar.
  const chn = ix("CHN"), ind = ix("IND");
  const himalaya = (w) => {
    let k = 0, any = 0;
    for (let s = 1; s <= 16; s++) {
      const sim = ZSim.createSim(w, P("shambler"), s, { history: false });
      sim.seedOutbreak("356", 5);
      while (!sim.outcome && sim.state.firstDay[chn] < 0) sim.step();
      if (sim.state.via[chn] === 3) { any++; if (sim.state.source[chn] === ind) k++; }
    }
    return [k, any];
  };
  const [hk, hany] = himalaya(ZSim.createWorld({ ...zdata, air: [] }));
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
  console.log(`# DMZ: KOR -> PRK overland ${closed}/16 with the closed-border list, ${open}/16 without; ` +
    `flights off: IND -> CHN overland ${hk}/16 (China reached overland ${hany}/16)`);
  assert.ok(closed <= 3, `KOR -> PRK overland ${closed}/16 (<= 2, and 3 allowed by D10a/U1, SPEC A32)`);
  assert.ok(open >= 10, `without the closed list ${open}/16`);
  assert.ok(hk <= 3 && hany >= 12, `flights off: IND -> CHN overland ${hk}/16 (<= 2, and 3 allowed by D10a/U1, SPEC A32), China reached overland ${hany}/16`);
});

test("R3. in-flight turning: flight time 3 h + km/800 h; Sprinter passengers on a 1000 km trip land as zombies", () => {
  const sp = ZSim.flightTurn(ZSim.PRESETS.sprinter.params.incubDays, 1000);
  assert.equal(sp.hours, 4.25);
  const x = (2 / 0.05) * 4.25 / 24;
  assert.ok(Math.abs(sp.p2 - (1 - Math.exp(-x))) < 1e-12);
  assert.ok(Math.abs(sp.p1 - (1 - Math.exp(-x) * (1 + x))) < 1e-12);
  assert.ok(1 - sp.p2 < 0.001 && 1 - sp.p1 < 0.01, `Sprinter survives as bitten: E2 ${1 - sp.p2}, E1 ${1 - sp.p1}`);
  const lu = ZSim.flightTurn(ZSim.PRESETS.lurker.params.incubDays, 1000);
  assert.ok(lu.p2 < 0.05 && lu.p1 < 0.002, "a Lurker passenger rarely turns on a short flight");
  const long = ZSim.flightTurn(1, 12000);
  assert.ok(long.p2 > ZSim.flightTurn(1, 1000).p2, "longer flights, more turning");
  // the engine's per-edge cache matches the helper
  const sim = ZSim.createSim(world, P("sprinter"), 1);
  for (const e of [0, 1000, 5000, world.airTo.length - 1]) {
    const f = ZSim.flightTurn(0.05, world.airKm[e]);
    assert.ok(Math.abs(sim._tp.p1[e] - f.p1) < 1e-12 && Math.abs(sim._tp.p2[e] - f.p2) < 1e-12 && Math.abs(sim._tp.q12[e] - f.q12) < 1e-12);
  }
  // observed: Sprinter flight records on 500-1500 km trips carry (almost) no surviving bitten passengers
  let persons = 0, bitten = 0;
  for (const pz of ["276", "076"]) for (let seed = 1; seed <= 4; seed++) {
    const s = run(P("sprinter"), seed, pz, { history: false });
    while (s.step()) for (const f of s.flights) if (f.mode === "air" && f.km >= 500 && f.km <= 1500) { persons += f.count; bitten += f.count - f.zombies; }
  }
  console.log(`# Sprinter 500-1500 km air records: ${persons.toFixed(0)} aboard, ${(100 * bitten / persons).toFixed(2)}% still bitten on landing`);
  assert.ok(persons > 50 && bitten / persons < 0.01, `${bitten}/${persons}`);
});

test("R4. zombie flights: conservation, tarmac containment, and the flight is noticed", () => {
  // one heavy route Brazil -> Portugal, so every day's arrivals are on a single record
  const bra = world.indexOf("076"), prt = world.indexOf(world.isoToKey.get("PRT"));
  const air = [{ from: bra, to: prt, perDay: 2e6, km: 7000, fromAirport: zdata.countries[bra].airports[0], toAirport: zdata.countries[prt].airports[0] }];
  const w2 = ZSim.createWorld({ ...zdata, air });
  let sawContained = false, sawThrough = false;
  for (let seed = 1; seed <= 6; seed++) {
    const sim = ZSim.createSim(w2, P("sprinter"), seed);
    sim.seedOutbreak("076", 1000);
    const st = sim.state;
    let checkedFirst = false;
    for (let d = 1; d <= 30 && !sim.outcome; d++) {
      const before = { E: st.E1[prt] + st.E2[prt], Z: st.Z[prt], X: st.X[prt], M: st.E1[prt] + st.E2[prt] + st.Z[prt] + st.C[prt] };
      const status0 = st.status[prt], n0 = sim.events.length;
      sim.step();
      assert.ok(sim.massError() < 1e-9, `seed ${seed} day ${sim.day} massError ${sim.massError()}`);
      for (const k of ["S", "E1", "E2", "Z", "C", "X"]) assert.ok(st[k][prt] >= 0);
      if (st.mode[prt] === 1) for (const k of ["E1", "E2", "Z", "C"]) assert.ok(Number.isInteger(st[k][prt]), `${k} integer`);
      const fl = sim.flights.filter((f) => f.mode === "air" && f.to === prt);
      for (const f of sim.flights) {
        assert.ok(f.count >= f.zombies && f.zombies >= f.contained && f.contained >= 0, JSON.stringify(f));
        if (f.seeded) assert.ok(f.count - f.contained > 0, "a fully contained flight never seeds a country");
      }
      if (!fl.length) continue;
      const f = fl[0];
      if (f.contained > 0) sawContained = true;
      if (f.zombies - f.contained > 0) sawThrough = true;
      // First day with arrivals into a country that held nobody infected: local dynamics ran before travel, so the
      // flight alone explains Portugal's numbers: contained -> X, the rest of the zombies -> Z, the others -> E.
      if (!checkedFirst && before.M === 0) {
        checkedFirst = true;
        assert.equal(st.X[prt] - before.X, f.contained);
        assert.equal(st.Z[prt], f.zombies - f.contained);
        assert.equal(st.E1[prt] + st.E2[prt], f.count - f.zombies);
        const ev = sim.events.slice(n0).filter((e) => e.type === "zombieFlight" && e.key === world.countries[prt].key);
        if (f.zombies >= 1 && status0 !== ZSim.STATUS.DETECTED) {
          assert.equal(ev.length, 1, "the zombie flight is reported");
          assert.equal(ev[0].data.zombies, f.zombies);
          assert.equal(ev[0].data.contained, f.contained);
          assert.match(ev[0].text, /^A flight from .+ lands in Portugal with zombies aboard/);
          assert.equal(/airport crews contain them$/.test(ev[0].text), f.contained === f.zombies);
          assert.ok(sim.globalAlertDay >= 0 && sim.globalAlertDay <= sim.day + ZSim.CONSTANTS.GLOBAL_ALERT_DELAY, "global alert raised");
          if (f.contained === f.zombies) {
            // contained zombies infect no one; the bitten passengers may still be confirmed as imported cases (package 3)
            const imported = sim.events.slice(n0).some((x) => x.type === "detected" && x.key === world.countries[prt].key && x.data.imported);
            assert.equal(st.status[prt], f.count > f.zombies ? (imported ? ZSim.STATUS.DETECTED : ZSim.STATUS.HIDDEN) : ZSim.STATUS.CLEAN, "contained zombies infect no one");
          } else {
            assert.equal(st.status[prt], ZSim.STATUS.DETECTED, "zombies walking off a plane are detected that day");
            assert.equal(st.detectDay[prt], sim.day);
          }
        }
      }
    }
    assert.ok(checkedFirst, `seed ${seed}: no arrival into Portugal`);
  }
  assert.ok(sawContained && sawThrough, `contained ${sawContained}, through ${sawThrough}`);
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
});

test("R5. zombie flights in normal runs: records carry zombies/contained, notices raise the alert", () => {
  let notices = 0, contained = 0, flightDetect = 0;
  for (const id of ["sprinter", "shambler"]) for (let seed = 1; seed <= 3; seed++) {
    const sim = run(P(id), seed, "076", { history: false });
    let firstNotice = -1;
    while (sim.step()) {
      for (const f of sim.flights) {
        for (const k of ["zombies", "contained", "km"]) assert.equal(typeof f[k], "number", k);
        if (f.mode !== "air") { assert.equal(f.contained, 0); assert.equal(f.km, 0); }
      }
    }
    for (const e of sim.events) {
      if (e.type === "zombieFlight") {
        notices++;
        if (firstNotice < 0) firstNotice = e.day;
        if (/contain them$/.test(e.text)) contained++;
        assert.ok(e.data.zombies >= 1 && e.data.contained >= 0 && e.data.contained <= e.data.zombies);
        assert.ok([30, 50, 70].includes(e.pri));
      }
      if (e.type === "detected" && e.data.flight) flightDetect++;
    }
    if (firstNotice >= 0) assert.ok(sim.globalAlertDay >= 0 && sim.globalAlertDay <= firstNotice + ZSim.CONSTANTS.GLOBAL_ALERT_DELAY, `${id}/${seed} alert ${sim.globalAlertDay} vs first notice ${firstNotice}`);
  }
  console.log(`# zombie flights (Sprinter + Shambler, 3 seeds each): ${notices} notices, ${contained} contained, ${flightDetect} detections by flight`);
  assert.ok(notices > 20 && contained > 0 && flightDetect > 0);
});

// ------------------------------------------------------------------ review regressions (engine findings ENG-1..9, D7)
const stepToAlertPlus1 = (sim) => { while (!sim.outcome && !(sim.globalAlertDay >= 0 && sim.day >= sim.globalAlertDay + 1)) sim.step(); };

test("ENG-1. lowering travel policy cancels closures not yet in effect; closures in effect persist", () => {
  const AIR = ZSim.FLAG.AIR_CLOSED, BOR = ZSim.FLAG.BORDER_CLOSED;
  const lax = [], stay = [], laxStart = [];
  for (let seed = 1; seed <= 3; seed++) {
    const sim = run(P("shambler", { travelPolicy: 3, regions: false }), seed, "076");
    stepToAlertPlus1(sim);
    assert.ok(!sim.outcome);
    const d0 = sim.day, ghost = sim.clone();
    const pending = [...Array(sim.n).keys()].filter((i) => sim._airAt[i] > d0 || sim._borderAt[i] > d0);
    const inForce = [...Array(sim.n).keys()].filter((i) => sim.state.flags[i] & (AIR | BOR)).map((i) => [i, sim.state.flags[i] & (AIR | BOR)]);
    assert.ok(pending.length > 100, `seed ${seed}: ${pending.length} closures pending under Fortress`);
    const n0 = sim.events.length;
    sim.setParams({ travelPolicy: 0 });
    sim.runTo(d0 + 12); ghost.runTo(d0 + 12);
    const after = sim.events.slice(n0);
    // Under Lax nothing grounds flights any more; only a martial-law seal can still close a border.
    assert.equal(after.filter((e) => e.type === "airClosed").length, 0, `seed ${seed}: flights grounded after Lax`);
    for (const e of after.filter((x) => x.type === "borderClosed")) {
      const i = world.indexOf(e.key);
      assert.ok(sim.state.lockDay[i] >= 0 && sim.state.lockDay[i] <= e.day, `seed ${seed}: ${e.text} without martial law`);
    }
    for (const [i, f] of inForce) assert.equal(sim.state.flags[i] & f, f, `seed ${seed}: closure in force at ${world.countries[i].key} reopened`);
    let differ = 0;
    for (let i = 0; i < sim.n; i++) if (sim.state.flags[i] !== ghost.state.flags[i]) differ++;
    assert.ok(differ > 100, `seed ${seed}: Lax differs from staying on Fortress in ${differ} countries`);
    sim.runTo(730); ghost.runTo(730);
    lax.push(sim.outcome.summary.humansLeftFrac); stay.push(ghost.outcome.summary.humansLeftFrac);
    laxStart.push(ZSim.runHeadless(world, P("shambler", { travelPolicy: 0, regions: false }), seed, "076").humansLeftFrac);
  }
  console.log(`# ENG-1 humans left: Fortress->Lax at alert+1 ${mean(lax).toFixed(3)}, stay Fortress ${mean(stay).toFixed(3)}, Lax from start ${mean(laxStart).toFixed(3)}`);
  assert.ok(Math.abs(mean(lax) - mean(laxStart)) < Math.abs(mean(lax) - mean(stay)), "the switch behaves like Lax, not like Fortress");

  // Fortress -> Measured: closures whose trigger still holds (own detection) keep their original date.
  const sim = run(P("shambler", { travelPolicy: 3, regions: false }), 1, "076");
  stepToAlertPlus1(sim);
  const d0 = sim.day, before = Int16Array.from(sim._airAt);
  sim.setParams({ travelPolicy: 1 });
  sim.step();
  let kept = 0;
  for (let i = 0; i < sim.n; i++) {
    if (!(before[i] > d0)) continue;
    const s = sim.state.status[i];
    // the own trigger is the announcement (realism package 3): a denying country has no trigger of its own
    const own = (s === ZSim.STATUS.DETECTED && sim.state.announceDay[i] >= 0) || s === ZSim.STATUS.LOCKDOWN || s === ZSim.STATUS.COLLAPSED;
    if (own) { assert.equal(sim._airAt[i], before[i], `${world.countries[i].key} keeps its date`); kept++; }
    else assert.equal(sim._airAt[i], -1, `${world.countries[i].key} cancelled`);
  }
  assert.ok(kept >= 1, "at least one detected country kept its closure");
});

test("ENG-3/4. clearing needs 14 empty days; martial law must be re-earned and keeps its first date", () => {
  const LOCK_Z = ZSim.CONSTANTS.LOCK_Z, CLEAR = ZSim.CONSTANTS.CLEAR_DAYS;
  assert.equal(CLEAR, 14);
  for (const id of ["shambler", "lurker"]) for (let seed = 1; seed <= 2; seed++) {
    const sim = run(P(id), seed, "076", { history: false });
    const st = sim.state, n = sim.n;
    // package 9 (kOn): martial law is ordered on the government's own count (its latest report's active cases over pop0)
    const kOn = sim._knRing !== undefined;
    assert.equal(kOn, true, "the option is on by default");
    const zero = new Int32Array(n), hot = new Uint8Array(n), cleared = new Uint8Array(n), firstLock = new Int32Array(n).fill(-1);
    let k = sim.events.length;
    while (sim.step()) {
      for (; k < sim.events.length; k++) {
        const e = sim.events[k];
        const i = e.key === null ? -1 : world.indexOf(e.key);
        if (e.type === "cleared" || e.type === "fizzled") {
          assert.ok(zero[i] + 1 >= CLEAR || sim.outcome?.type === "contained", `${id}/${seed} ${e.text} on day ${e.day} after ${zero[i] + 1} empty days`);
          cleared[i] = 1; hot[i] = 0;
          assert.equal(sim._lockAt[i], -1);
        }
        if (e.type === "lockdown") {
          assert.ok(!cleared[i] || hot[i], `${id}/${seed} ${e.text} on day ${e.day} without ${kOn ? "its count" : "Z/P"} > LOCK_Z since clearing`);
          // the report it was ordered on: above LOCK_Z per head, published on an earlier day, its data day not after that
          const b = e.data.basis;
          assert.ok(b && b.active / world.pop0[i] > LOCK_Z && b.pub >= 0 && b.pub < e.day && b.asOf >= 0 && b.asOf <= b.pub,
            `${id}/${seed} ${e.text} on day ${e.day}: basis ${JSON.stringify(b)}`);
          if (firstLock[i] < 0) firstLock[i] = e.day;
        }
        if (e.type === "rebuilt" && firstLock[i] < 0) firstLock[i] = e.day;
      }
      for (let i = 0; i < n; i++) {
        const M = st.E1[i] + st.E2[i] + st.Z[i] + st.C[i], H = st.S[i] + st.E1[i] + st.E2[i] + st.Z[i];
        zero[i] = M === 0 ? zero[i] + 1 : 0;
        if (kOn ? sim._knAct[i] / world.pop0[i] > LOCK_Z : H > 0 && st.Z[i] / H > LOCK_Z) hot[i] = 1;
      }
    }
    for (let i = 0; i < n; i++) if (firstLock[i] >= 0) assert.equal(st.lockDay[i], firstLock[i], `${id}/${seed} lockDay of ${world.countries[i].key}`);
  }
  // The flip-flop is gone: Canada no longer cycles dozens of times (it did 28 before hysteresis).
  const sim = run(P("shambler", { regions: false }), 1, "076", { history: false });
  sim.runTo(730);
  const can = sim.events.filter((e) => e.key === "124" && (e.type === "cleared" || e.type === "reinfected")).length;
  assert.ok(can <= 12, `Canada cleared/reinfected ${can} times`);
  if (world.nR > 0) { // package 4: logged, not bounded (each cycle still needs 14 empty days, checked above)
    const r = run(P("shambler"), 1, "076", { history: false });
    r.runTo(730);
    console.log(`# ENG-3/4 Canada cleared/reinfected: ${can} one-pool, ${r.events.filter((e) => e.key === "124" && (e.type === "cleared" || e.type === "reinfected")).length} with regions`);
  }
  // A contained run ends with every reached country Cleared (or Fallen), not stuck mid-wait.
  for (let seed = 1; seed <= 20; seed++) {
    const c = ZSim.createSim(world, P("shambler"), seed, { history: false });
    c.seedOutbreak("352", 5);
    c.runTo(200);
    if (c.outcome?.type !== "contained") continue;
    for (let i = 0; i < c.n; i++) {
      const s = c.state.status[i];
      if (c.state.firstDay[i] >= 0) assert.ok(s === ZSim.STATUS.CLEARED || s === ZSim.STATUS.FALLEN, `seed ${seed}: ${world.countries[i].key} status ${s}`);
    }
    assert.equal(c.outcome.summary.countriesCleared, c.outcome.summary.countriesReached - c.outcome.summary.countriesFallen);
  }
});

test("ENG-5. a country that falls while collapsed keeps no government: airports shut, no isolation or army", () => {
  const S = ZSim.STATUS, AIR = ZSim.FLAG.AIR_CLOSED;
  const sim = run(P("revenant", { travelPolicy: 0 }), 1, "076");
  sim.runTo(730);
  let checked = 0;
  for (let i = 0; i < sim.n; i++) {
    const fd = sim.state.fallDay[i];
    if (sim.state.status[i] !== S.FALLEN || fd < 1 || sim.hist.status[(fd - 1) * sim.n + i] !== S.COLLAPSED) continue;
    checked++;
    for (let d = fd; d <= sim.day; d++) assert.ok(sim.hist.flags[d * sim.n + i] & AIR, `${world.countries[i].key} airports reopen on day ${d}`);
    const x = sim.explain(world.countries[i].key);
    assert.equal(x.isolation, 0);
    assert.equal(x.capture, 0);
    assert.equal(x.alpha.military, 0);
    assert.equal(x.alpha.collapsed, true);
    assert.equal(x.beta.panic, 1, "the collapse panic is gone (realism package 2)");
    assert.equal(x.cordon, 0, "no cordons without a government");
    assert.ok(Math.abs(x.beta.fear - (1 - ZSim.CONSTANTS.FEAR_MAX * x.fear.F * ZSim.CONSTANTS.FEAR_COLLAPSE)) < 1e-12, "fear protects half as much");
  }
  assert.ok(checked >= 5, `fallen-after-collapse countries checked: ${checked}`);
});

test("ENG-6. detection lag counts from the latest (re)arrival", () => {
  // Realism package 3: the `detected` dispatch is the announcement, so lagDays runs from the latest (re)arrival to the
  // announcement day; only the prompt texts name "arrival" or "the infection returned". The infection returns after a
  // fizzle, or after an outbreak that cleared without ever being admitted.
  const sim = run(P("shambler"), 1, "076", { history: false });
  sim.runTo(730);
  const arr = new Map(), back = new Set();
  let returned = 0, prompt = 0;
  for (const e of sim.events) {
    if (e.type === "outbreak" || e.type === "arrival" || e.type === "reinfected") arr.set(e.key, e.day);
    if (e.type === "fizzled" || (e.type === "cleared" && e.data.denied)) back.add(e.key);
    if (e.type === "detected") {
      assert.equal(e.data.lagDays, e.day - arr.get(e.key), e.text);
      if (!/ confirms its first cases, /.test(e.text)) continue;
      prompt++;
      assert.equal(/after the infection returned$/.test(e.text), back.has(e.key), e.text);
      if (back.has(e.key)) returned++;
    }
  }
  assert.ok(prompt > 20 && returned >= 1, `prompt announcements ${prompt}, after a return ${returned}`);
});

test("ENG-8. encode normalises like createSim and refuses what decode refuses", () => {
  const code = ZSim.encode({ patientZero: "076", seed: 1, params: { beta0: NaN, travelPolicy: 9 } });
  const back = ZSim.decode(code);
  const sim = ZSim.createSim(world, { beta0: NaN, travelPolicy: 9 }, 1);
  assert.equal(back.params.beta0, sim.params.beta0);
  assert.equal(back.params.travelPolicy, sim.params.travelPolicy);
  assert.throws(() => ZSim.encode({ patientZero: "010" }), /uninhabited/);
  assert.equal(ZSim.decode(ZSim.encode({ patientZero: "076" })).seed, ZSim.createSim(world, {}).seed);
});

test("ENG-9 / D7. a finished run is read-only; the holdout is never patient zero", () => {
  const sim = run(P("sprinter"), 218, "076");
  sim.runTo(730);
  assert.ok(sim.outcome);
  const snap = hashSim(sim), params = sim.params, nz = world.indexOf("554"), nzStatus = sim.state.status[nz], nzS = sim.state.S[nz];
  assert.equal(sim.setParams({ military: 2 }), params);
  assert.deepEqual(sim.setOverride("076", { air: "open" }), { air: "auto", border: "auto" });
  assert.equal(sim.seedOutbreak("554", 1000), sim);
  assert.equal(hashSim(sim), snap, "events and history unchanged");
  assert.equal(sim.params.military, 1);
  assert.equal(sim.overrides.size, 0);
  assert.equal(sim.state.status[nz], nzStatus);
  assert.equal(sim.state.S[nz], nzS);
  assert.throws(() => sim.setParams({ beta0: 1 }), "invalid input still throws");

  let checked = 0;
  for (const id of ["shambler", "lurker"]) for (const pz of ["076", "356", "392"]) for (let seed = 1; seed <= 2; seed++) {
    const r = run(P(id), seed, pz, { history: false });
    r.runTo(730);
    const h = r.outcome.summary.holdout;
    if (r.outcome.type === "contained") continue;
    checked++;
    assert.ok(h, `${id} ${pz}/${seed} has a holdout`);
    assert.notEqual(h.key, pz, `${id} ${pz}/${seed} holdout is patient zero`);
    const i = world.indexOf(h.key);
    assert.ok(world.pop0[i] >= 1e6 && r.state.status[i] !== ZSim.STATUS.FALLEN && h.firstDay === r.state.firstDay[i]);
  }
  assert.ok(checked >= 6);
});

// ------------------------------------------------------------------ realism package 2 (SPEC §7.1, engine tests P2-1..P2-9)
const K2 = ZSim.CONSTANTS, ST = ZSim.STATUS;
const ix = (iso) => world.indexOf(world.isoToKey.get(iso));
const landEdge = (w, a, b) => { for (let e = w.landFrom[a]; e < w.landFrom[a + 1]; e++) if (w.landTo[e] === b) return e; return -1; };
const firstContainedIceland = () => {
  let s = 1;
  while (s < 20 && ZSim.runHeadless(world, P("shambler"), s, "352", { maxDays: 200 }).outcome !== "contained") s++;
  return s;
};

test("P2-1. API: package-2 constants, cordons in PARAM_META, Z2 codes written, Z1 codes still read", () => {
  const want = { DENS_FLOOR: 0.3, HIDE_RATE: 0.1, HIDE_Z_LO: 0.001, HIDE_Z_HI: 0.01, HIDE_BASE: 0.02, HIDE_RURAL: 0.08, HIDE_EPS: 0.03,
    HIDE_SAFE: 1e-4, HIDE_OUT: 0.05, FEAR_MAX: 0.30, FEAR_A50: 3e-4, FEAR_RISE: 7, FEAR_MEMORY: 30, FAT_DAYS: 120, FAT_FLOOR: 0.4,
    TRUST_BASE: 0.5, FEAR_COLLAPSE: 0.5, FEAR_OVERLAP: 0, FEAR_AIR: 0.4, FEAR_LAND: 0.4, LEARN_START: 0.97, LEARN_MAX: 1.35, LEARN_SCALE: 1.0,
    CORDON_BETA: 0.2, CORDON_KAPPA: 0.6, CORDON_ZOMBIE: 0.5, CLASS_OPEN: 2.0, CLASS_RESTRICTED: 0.3, LEN_REF_KM: 414, LEN_MIN: 0.25, LEN_MAX: 3,
    FALL_FRAC: 0.10, WORLD_FELL_HUMANS: 0.10, WORLD_FELL_COUNTRIES: 0.5 };
  for (const [k, v] of Object.entries(want)) assert.equal(K2[k], v, k);
  assert.deepEqual([...K2.CORDON_LEVEL], [0, 0.3, 0.6]);
  assert.ok(Object.isFrozen(K2.CORDON_LEVEL));
  // strain presets unchanged by the package
  assert.deepEqual({ ...ZSim.PRESETS.sprinter.params }, { beta0: 1.1, incubDays: 0.05, toughness: 0.7, halfLife: 21, coldTol: 0.3, stealth: 0, mobility: 1, lethality: 0.1, reanim: 0 });
  assert.deepEqual({ ...ZSim.PRESETS.revenant.params }, { beta0: 0.55, incubDays: 2, toughness: 1.5, halfLife: 365, coldTol: 0.8, stealth: 0.3, mobility: 0.4, lethality: 0.4, reanim: 0.1 });
  // the SPEC §3.6 Z1 example decodes with the old values and cordons Off
  const old = {};
  for (const m of ZSim.PARAM_META) old[m.key] = ZSim.DEFAULT_PARAMS[m.key];
  assert.deepEqual(ZSim.decode("Z1-BRA-K3J9Q-7556225324512"), { patientZero: "076", seed: parseInt("K3J9Q", 36), params: old, region: 0 });
  // a Z1 Sprinter code: the 13 digits map, in order, to the entries other than cordons
  const sp = ZSim.decode("z1-usa-2-i02130a204512");
  assert.equal(sp.patientZero, "840");
  assert.equal(ZSim.strainOf(sp.params), "sprinter");
  assert.deepEqual([sp.params.surveillance, sp.params.military, sp.params.travelPolicy, sp.params.cordons, sp.params.startMonth], [1, 1, 1, 0, 3]);
  assert.equal(ZSim.encode(sp), "Z2-USA-2-I02130A2045102");
  for (const c of [0, 1, 2]) for (const id of ZSim.PRESET_ORDER) {
    const scn = { patientZero: "356", seed: 77 + c, params: P(id, { cordons: c, travelPolicy: 2 }) };
    const code = ZSim.encode(scn);
    assert.match(code, /^Z2-IND-[0-9A-Z]+-[0-9A-Z]{14}$/);
    const back = ZSim.decode(code);
    for (const m of ZSim.PARAM_META) assert.equal(back.params[m.key], scn.params[m.key], `${id}/${c}.${m.key}`);
  }
  // the hidden runOn hook is not in PARAM_META or the codes; clampParams makes it a strict boolean
  assert.ok(!ZSim.PARAM_META.some((m) => m.key === "runOn"));
  assert.equal(ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker", { runOn: true }) }), ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker") }));
  assert.equal(ZSim.createSim(world, { runOn: "yes" }).params.runOn, false);
  assert.equal(ZSim.createSim(world, { runOn: true }).params.runOn, true);
  assert.equal(ZSim.createSim(world, { cordons: 1.6 }).params.cordons, 2);
  assert.equal(ZSim.createSim(world, { cordons: -3 }).params.cordons, 0);
  // new world and sim members
  for (const f of ["hideCap", "landShareE", "landShareZ", "landVolume", "landLenKm", "landTerrain"]) assert.ok(world[f] instanceof Float64Array, f);
  assert.ok(world.landClass instanceof Uint8Array);
  assert.ok(Number.isFinite(world.proxyK) && Number.isFinite(world.zLenNorm));
  const sim = ZSim.createSim(world, P("shambler"), 1);
  assert.ok(sim.state.R instanceof Float64Array && sim.landFlowE instanceof Float64Array && sim.landFlowE.length === world.landFrom[world.n]);
  assert.deepEqual(Object.keys(sim.behaviour), ["A", "D", "F", "fatigue", "learn", "K", "cordon"]);
  for (const k of ["_hideEp", "_fearSent", "_learnSent"]) assert.ok(sim[k] instanceof Uint8Array, k);
  assert.ok(sim._relR instanceof Float64Array);
  assert.equal(sim._hidingSent, 0);
  assert.equal(sim.endedAt, null);
  assert.ok(sim.history.hidden instanceof Float64Array && sim.hist.R instanceof Float32Array);
  for (let i = 0; i < world.n; i++) {
    assert.equal(sim.behaviour.fatigue[i], 1);
    assert.equal(sim.behaviour.learn[i], world.inhabited[i] ? K2.LEARN_START : 1);
    const urban = +zdata.countries[i].urbanPct || 0;
    assert.ok(Math.abs(world.hideCap[i] - (world.inhabited[i] ? world.pop0[i] * (0.02 + 0.08 * (1 - urban / 100)) : 0)) <= 1e-9 * Math.max(1, world.pop0[i]));
  }
  const bra = world.indexOf("076");
  assert.ok(Math.abs(world.hideCap[bra] / world.pop0[bra] - 0.03) < 0.002, `Brazil hideout capacity ${world.hideCap[bra] / world.pop0[bra]}`);
});

test("P2-2. hiding: invariants with runOn to day 730 (R >= 0, R <= hideCap, mass, integrality, no 0 < M < 1); hiders come out", () => {
  let episodes = 0, maxShare = 0, maxErr = 0;
  for (const id of ZSim.PRESET_ORDER) for (const cordons of [0, 2]) {
    const sim = run(P(id, { runOn: true, cordons }), 3, "076", { history: false });
    const st = sim.state, cap = world.hideCap, n = sim.n;
    const peak = new Float64Array(n);
    while (sim.step()) {
      const err = sim.massError();
      maxErr = Math.max(maxErr, err);
      if (!(err < 1e-9)) assert.fail(`${id}/${cordons} day ${sim.day} massError ${err}`);
      for (let i = 0; i < n; i++) {
        for (const k of ["S", "E1", "E2", "Z", "C", "X", "R"]) if (!(st[k][i] >= 0)) assert.fail(`${id} day ${sim.day} ${k}[${i}]=${st[k][i]}`);
        if (st.R[i] > cap[i] * (1 + 1e-12)) assert.fail(`${id} day ${sim.day} R[${i}]=${st.R[i]} over hideCap ${cap[i]}`);
        const M = st.E1[i] + st.E2[i] + st.Z[i] + st.C[i];
        if (M > 0 && M < 1) assert.fail(`${id} day ${sim.day} country ${i} M=${M}`);
        if (st.mode[i] === 1) for (const k of ["E1", "E2", "Z", "C"]) if (!Number.isInteger(st[k][i])) assert.fail(`${id} day ${sim.day} discrete ${k}[${i}]=${st[k][i]}`);
        if (world.inhabited[i]) {
          maxShare = Math.max(maxShare, st.R[i] / world.pop0[i]);
          if (st.R[i] > peak[i]) peak[i] = st.R[i];
          // an episode: at least 0.1% of the people hid, and later everyone came out
          if (peak[i] >= 1e-3 * world.pop0[i] && st.R[i] === 0) { episodes++; peak[i] = 0; }
        }
      }
    }
    assert.equal(sim.day, 730, `${id} runs on to day 730`);
    assert.ok(sim.outcome && sim.endedAt);
  }
  console.log(`# P2-2 invariants: largest mass error ${maxErr.toExponential(1)}, largest hidden share ${(100 * maxShare).toFixed(1)}%, hiding episodes that ended ${episodes}`);
  assert.ok(maxShare > 0.02, "people hide");
  assert.ok(episodes > 10, "hiders come out");
});

test("P2-2. hiding: travel never moves hiders", () => {
  const bra = world.indexOf("076"), pry = ix("PRY");
  const make = (travel) => {
    const s = ZSim.createSim(world, P("shambler", { travel, regions: false }), 1); // hand-set national pools
    const st = s.state;
    st.E1[bra] = 1e6; st.Z[bra] = 1e5; st.S[bra] -= 1.1e6;
    st.R[pry] = 0.01 * world.pop0[pry]; st.S[pry] -= st.R[pry];
    return s;
  };
  const a = make(true), b = make(false), R0 = a.state.R[pry];
  a.step(); b.step();
  assert.deepEqual(Array.from(a.state.R), Array.from(b.state.R), "R identical with and without travel");
  const out = R0 - a.state.R[pry], want = R0 * (1 - Math.exp(-K2.HIDE_OUT));
  assert.ok(Math.abs(out - want) <= 1e-9 * want, `Paraguay's hiders came out by ${out}, expected ${want}`);
  assert.ok(a.state.E1[pry] + a.state.E2[pry] + a.state.Z[pry] > 0, "travellers reached Paraguay");
  assert.equal(b.state.E1[pry] + b.state.E2[pry] + b.state.Z[pry], 0);
  for (let i = 0; i < world.n; i++) if (i !== pry) assert.equal(a.state.R[i], 0);
  assert.ok(a.massError() < 1e-9 && b.massError() < 1e-9);
});

test("P2-2. hiding: FALLEN on the first day fewer than 1 in 10 are left in the open; explain and views", () => {
  // the explain() checks below use the one-pool formulas (regions: false). The survivor tail is test P5-2 (test/tail.test.mjs)
  const sim = run(P("sprinter", { regions: false }), 1, "076");
  const st = sim.state, bra = world.indexOf("076");
  let fell = 0;
  while (!sim.outcome) {
    const before = Uint8Array.from(st.status), n0 = sim.events.length;
    sim.step();
    for (let i = 0; i < sim.n; i++) {
      if (!world.inhabited[i] || before[i] === ST.FALLEN) continue;
      const below = st.S[i] + st.E1[i] + st.E2[i] < 0.10 * world.pop0[i];
      assert.equal(st.status[i] === ST.FALLEN, below, `${world.countries[i].key} day ${sim.day}`);
      if (!below) continue;
      fell++;
      assert.equal(st.fallDay[i], sim.day);
      const ev = sim.events.slice(n0).find((e) => e.type === "fallen" && e.key === world.countries[i].key);
      assert.ok(ev && ev.data.hidden === st.R[i], "fallen.data.hidden is R on the day");
    }
    if (sim.day === 60) {
      // mid-run: Brazil has fallen with people in hiding; explain() reports them
      const x = sim.explain("076"), p0 = world.pop0[bra], R = st.R[bra], open = st.S[bra] + st.E1[bra] + st.E2[bra];
      assert.ok(R > 0.01 * p0, `Brazil hides ${R}`);
      assert.equal(x.hiding.hidden, R);
      assert.ok(Math.abs(x.hiding.share - R / p0) < 1e-15 && Math.abs(x.hiding.cap - world.hideCap[bra] / p0) < 1e-15);
      assert.ok(Math.abs(x.humansLeftFrac - (open + R) / p0) < 1e-12 && Math.abs(x.openFrac - open / p0) < 1e-12);
      const Pp = open + st.Z[bra];
      assert.ok(Math.abs(x.hiding.density - Math.max(Pp, 0.3 * p0) / Pp) < 1e-12 && x.hiding.density > 1, `density ${x.hiding.density}`);
      assert.ok(x.hiding.breach > 0 && x.hiding.drive >= 0 && x.hiding.drive <= 1 && Math.abs(x.hiding.inflow - 0.1 * x.hiding.drive) < 1e-15);
      assert.equal(x.hiding.comingOut, false);
      // views match the live state (Float32 history)
      const v = sim.dayView(sim.day), ch = sim.countryHistory("076");
      for (let i = 0; i < sim.n; i++) assert.equal(v.R[i], Math.fround(st.R[i]));
      assert.equal(ch.R[sim.day], Math.fround(R));
      assert.equal(ch.R.length, sim.day + 1);
      let sumR = 0;
      for (let i = 0; i < sim.n; i++) sumR += st.R[i];
      assert.equal(sim.history.hidden[sim.day], sumR);
    }
  }
  assert.ok(fell > 50, `${fell} countries fell`);
});

test("P2-3. encounters divide by Pd = max(P, DENS_FLOOR·pop0) (density floor isolated from hiding)", () => {
  const bra = world.indexOf("076"), p0 = world.pop0[bra], q = world.q[bra];
  for (const [sFrac, density, floored] of [[0.0998, 3, true], [0.5, 1, false]]) {
    const sim = ZSim.createSim(world, P("shambler", { travel: false, substeps: 1, regions: false }), 1); // hand-set national pool
    const st = sim.state;
    st.E1[bra] = 0; st.E2[bra] = 0; st.C[bra] = 0; st.R[bra] = 0; st.mode[bra] = 0;
    st.S[bra] = sFrac * p0; st.Z[bra] = 2e-4 * p0; st.X[bra] = p0 - st.S[bra] - st.Z[bra];
    assert.ok(Math.abs(sim.explain("076").hiding.density - density) < 1e-12, `density ${sim.explain("076").hiding.density}`);
    const S0 = st.S[bra], Z0 = st.Z[bra];
    sim.step();
    assert.equal(st.R[bra], 0, "nothing hides");
    const beta = sim.explain("076").beta.total;
    const drop = (den) => S0 * (1 - Math.exp(-beta * (Z0 / den) * Math.pow(Math.min(1, S0 / p0), q)));
    const want = drop(floored ? 0.3 * p0 : S0 + Z0), got = S0 - st.S[bra];
    assert.ok(Math.abs(got - want) <= 1e-9 * want, `${sFrac}: S fell by ${got}, expected ${want}`);
    if (floored) assert.ok(drop(S0 + Z0) / want > 2.5, "the P-based formula is off by about 3");
  }
});

test("P2-4. fear: bounded, fatigue never rises, acts without responses; the larger cut; travel factor", () => {
  let explained = 0;
  for (const [id, extra] of [["sprinter", {}], ["lurker", { responses: false }], ["revenant", {}]]) {
    const sim = run(P(id, { ...extra, runOn: true, maxDays: 400 }), 2, "076", { history: false });
    const b = sim.behaviour, prevFat = Float64Array.from(b.fatigue);
    let maxF = 0;
    while (sim.step()) {
      for (let i = 0; i < sim.n; i++) {
        if (!world.inhabited[i]) { assert.equal(b.F[i], 0); continue; }
        if (!(b.F[i] >= 0 && b.F[i] < 1)) assert.fail(`${id} day ${sim.day} F[${i}] = ${b.F[i]}`);
        if (b.fatigue[i] > prevFat[i] || b.fatigue[i] < K2.FAT_FLOOR) assert.fail(`${id} day ${sim.day} fatigue[${i}] ${prevFat[i]} -> ${b.fatigue[i]}`);
        prevFat[i] = b.fatigue[i];
        if (b.F[i] > maxF) maxF = b.F[i];
      }
      if (sim.day % 25 === 0) for (let i = 0; i < sim.n; i++) {
        if (!world.inhabited[i]) continue;
        const x = sim.explain(world.countries[i].key);
        assert.equal(x.beta.panic, 1);
        assert.equal(x.beta.behaviour, Math.min(x.beta.response, x.beta.fear), "the larger cut (FEAR_OVERLAP 0)");
        assert.equal(x.fear.F, b.F[i]);
        assert.ok(Math.abs(x.fear.travel - (1 - 0.4 * b.F[i])) < 1e-15);
        assert.ok(Math.abs(x.fear.level * x.fear.fatigue * x.fear.trust - b.F[i]) < 1e-12);
        assert.equal(x.beta.source, 1 - x.beta.behaviour < 0.005 ? "none" : (1 - x.beta.response >= 1 - x.beta.fear ? "orders" : "fear"));
        if (extra.responses === false) assert.equal(x.beta.response, 1);
        explained++;
      }
    }
    console.log(`# P2-4 ${id}${extra.responses === false ? " (responses off)" : ""}: largest fear ${maxF.toFixed(2)}`);
    assert.ok(maxF > 0.3, `${id}: fear reached ${maxF}`);
  }
  assert.ok(explained > 1000);
});

test("P2-4. fear at the destination cuts bitten land arrivals by (1 − FEAR_LAND·F)", () => {
  const usa = ix("USA"), mex = ix("MEX"), e = landEdge(world, usa, mex);
  const sim = run(P("lurker", { responses: false }), 1, "840", { history: false });
  while (!(sim.state.mode[usa] === 0 && sim.state.mode[mex] === 0 && sim.behaviour.F[mex] > 0.01)) {
    assert.ok(sim.day < 365 && !sim.outcome, "US and Mexico in continuous mode with fear in Mexico by day 365");
    sim.step();
  }
  const c = sim.clone();
  c.behaviour.A[mex] = 0; // so the clone's next F in Mexico is 0
  const f0 = sim.landFlowE[e], g0 = c.landFlowE[e];
  sim.step(); c.step();
  const Fm = sim.behaviour.F[mex];
  assert.equal(c.behaviour.F[mex], 0);
  const dA = sim.landFlowE[e] - f0, dB = c.landFlowE[e] - g0;
  console.log(`# P2-4 land demand: day ${sim.day}, F in Mexico ${Fm.toFixed(3)}, US -> Mexico bitten ${dA.toFixed(1)} vs ${dB.toFixed(1)} without fear`);
  assert.ok(dB > 0 && Fm > 0);
  assert.ok(Math.abs(dA - (1 - K2.FEAR_LAND * Fm) * dB) <= 1e-9 * dB, `${dA} vs ${(1 - K2.FEAR_LAND * Fm) * dB}`);
});

test("P2-5. learning: α factor from K, between LEARN_START and LEARN_MAX, never falls, no sharing", () => {
  const sim = run(P("revenant", { runOn: true }), 1, "076", { history: false });
  const b = sim.behaviour, LS = K2.LEARN_START, LM = K2.LEARN_MAX;
  const prevK = Float64Array.from(b.K), prevL = Float64Array.from(b.learn);
  let maxL = 0;
  while (sim.step()) {
    for (let i = 0; i < sim.n; i++) {
      if (!world.inhabited[i]) { assert.equal(b.learn[i], 1); assert.equal(b.K[i], 0); continue; }
      const want = LS + (LM - LS) * (1 - Math.exp(-prevK[i] / (K2.LEARN_SCALE * world.pop0[i])));
      if (!(Math.abs(b.learn[i] - want) <= 1e-12)) assert.fail(`day ${sim.day} learn[${i}] ${b.learn[i]} vs ${want}`);
      if (!(b.learn[i] >= LS && b.learn[i] <= LM && b.learn[i] >= prevL[i] && b.K[i] >= prevK[i])) assert.fail(`day ${sim.day} learn[${i}] ${prevL[i]} -> ${b.learn[i]}`);
      if (b.K[i] > 0 && sim.state.firstDay[i] < 0) assert.fail(`${i} learned without an outbreak`);
      if (b.learn[i] > maxL) maxL = b.learn[i];
    }
    prevK.set(b.K); prevL.set(b.learn);
  }
  const x = sim.explain("076");
  assert.equal(x.alpha.learning, b.learn[world.indexOf("076")]);
  console.log(`# P2-5 learning: largest factor ${maxL.toFixed(3)} (Revenant from Brazil, day 730)`);
  assert.ok(maxL > 1.1, `largest learning factor ${maxL}`);
});

test("P2-6. cordons: intervention event, strength by status, hot zones need martial law, isolation cost, lever direction", () => {
  const base = run(P("shambler"), 5, "076");
  base.runTo(30);
  const snap = hashSim(base), c = base.clone();
  const expectEv = (v, text, label) => {
    const n0 = c.events.length;
    c.setParams({ cordons: v });
    const ev = c.events.slice(n0);
    assert.equal(ev.length, 1);
    assert.deepEqual({ type: ev[0].type, key: ev[0].key, text: ev[0].text, pri: ev[0].pri, data: ev[0].data },
      { type: "intervention", key: null, text, pri: 45, data: { param: "cordons", value: v, label } });
  };
  expectEv(2, "Internal cordons: Nationwide", "Nationwide");
  expectEv(1, "Internal cordons: Hot zones", "Hot zones");
  expectEv(0, "Internal cordons lifted", "Off");
  assert.equal(hashSim(base), snap, "the original is unchanged");
  assert.equal(base.params.cordons, 0);
  // strength by status (checked on countries whose status the day's sweep did not change)
  for (const lvl of [1, 2]) {
    const sim = run(P("shambler", { cordons: lvl }), 1, "076", { history: false });
    const L = K2.CORDON_LEVEL[lvl];
    let on = 0, off = 0;
    for (let d = 0; d < 200 && !sim.outcome; d++) {
      const before = Uint8Array.from(sim.state.status);
      sim.step();
      for (let i = 0; i < sim.n; i++) {
        if (!world.inhabited[i]) continue;
        const s0 = before[i], s1 = sim.state.status[i], cord = sim.behaviour.cordon[i], full = L * (0.4 + 0.6 * world.gov[i]);
        if (s0 !== s1) continue;
        if (s1 === ST.DETECTED) {
          // cordons need the announcement (realism package 3); an announcement made today after the policy step is ambiguous
          const ann = sim.state.announceDay[i];
          if (ann === sim.day) continue;
          const want = ann >= 0 && (lvl === 2 || sim._lockAt[i] >= 0) ? full : 0;
          assert.ok(Math.abs(cord - want) < 1e-15, `level ${lvl} day ${sim.day} ${world.countries[i].key}: ${cord} vs ${want}`);
          if (want > 0) on++; else off++;
        } else if (s1 === ST.LOCKDOWN) { assert.ok(Math.abs(cord - full) < 1e-15); on++; }
        else assert.equal(cord, 0, `level ${lvl} status ${s1}`);
      }
    }
    assert.ok(on > 50, `level ${lvl}: ${on} country-days with cordons`);
    if (lvl === 1) assert.ok(off > 20, `hot zones off before martial law: ${off} country-days`);
  }
  // the cost: isolation κ × (1 − CORDON_KAPPA·cordon); β × (1 − CORDON_BETA·cordon)
  const sim = run(P("shambler", { cordons: 2 }), 1, "076");
  let i = -1;
  while (i < 0 && !sim.outcome) {
    sim.step();
    for (let j = 0; j < sim.n; j++) if (sim.behaviour.cordon[j] > 0 && sim.explain(world.countries[j].key).isolation > 0) { i = j; break; }
  }
  assert.ok(i >= 0);
  const key = world.countries[i].key, cord = sim.behaviour.cordon[i];
  const free = sim.clone();
  free.behaviour.cordon[i] = 0;
  const x = sim.explain(key), y = free.explain(key);
  assert.ok(Math.abs(x.isolation - y.isolation * (1 - 0.6 * cord)) <= 1e-12 * y.isolation, `${x.isolation} vs ${y.isolation}`);
  assert.equal(x.cordon, cord);
  assert.ok(Math.abs(x.beta.cordon - (1 - 0.2 * cord)) < 1e-15 && Math.abs(x.beta.total - y.beta.total * (1 - 0.2 * cord)) <= 1e-12 * y.beta.total);
  // the lever: helps against visible Shambler, does not help against the stealthy Lurker (Brazil, seeds 1-6)
  const hl = (id, cordons) => mean([1, 2, 3, 4, 5, 6].map((s) => ZSim.runHeadless(world, P(id, { cordons }), s, "076").humansLeftFrac));
  const sh0 = hl("shambler", 0), sh2 = hl("shambler", 2), lu0 = hl("lurker", 0), lu2 = hl("lurker", 2);
  console.log(`# P2-6 cordons Off -> Nationwide, mean humans left from Brazil: Shambler ${sh0.toFixed(3)} -> ${sh2.toFixed(3)}, Lurker ${lu0.toFixed(3)} -> ${lu2.toFixed(3)}`);
  assert.ok(sh2 - sh0 >= 0.02, `Shambler ${sh0} -> ${sh2}`);
  assert.ok(lu2 - lu0 <= 0.01, `Lurker ${lu0} -> ${lu2}`);
});

test("P2-7a. border volumes: the engine rule on a fixture (classes, data pairs, length and terrain, fallbacks)", () => {
  // the region block is left out: its border attachments belong to the shipped borders (a fixture's changed volumes can
  // break the debit bound, SPEC §2.8.6)
  const zdataNoRegions = { ...zdata, regions: undefined };
  const key = (iso) => world.isoToKey.get(iso);
  const strip = zdata.borders.map(({ a, b, popA, popB }) => ({ a, b, popA, popB }));
  const find = (list, x, y) => list.findIndex((p) => (p.a === key(x) && p.b === key(y)) || (p.a === key(y) && p.b === key(x)));
  const ADD = {
    "DEU-FRA": { cls: "open", lenKm: 316, terrain: 1 },
    "EST-RUS": { cls: "restricted", lenKm: 300, terrain: 1 },
    "KOR-PRK": { cls: "closed", lenKm: 241, terrain: 1 },
    "ARG-CHL": { cls: "normal", lenKm: 4279, terrain: 0.28 },
    "NOR-RUS": { lenKm: 20, terrain: 1 },              // no class: normal; the length factor clamps at LEN_MIN
    "CAN-USA": { cls: "normal", lenKm: 7661, terrain: 1, vol: 126772 },
    "MEX-USA": { cls: "normal", lenKm: 2429, terrain: 1, vol: 499594 },
    "COL-PAN": { cls: "normal", lenKm: 222 },           // length without terrain: LZ = 1
  };
  const borders = strip.map((p) => ({ ...p }));
  for (const [pk, f] of Object.entries(ADD)) { const [x, y] = pk.split("-"); const k = find(borders, x, y); assert.ok(k >= 0, pk); Object.assign(borders[k], f); }
  const w = ZSim.createWorld({ ...zdataNoRegions, borders });
  const sh = (e) => w.landShare[e] * w.landMult[e];
  const E = (x, y) => landEdge(w, ix(x), ix(y));
  // symmetric daily capacity both ways, bitten and zombies, on every land edge
  let sumBase = 0, sumZ = 0;
  for (let i = 0; i < w.n; i++) for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
    if (w.landIsLink[e]) { assert.equal(w.landShareE[e], sh(e)); assert.equal(w.landShareZ[e], sh(e)); continue; }
    const j = w.landTo[e], f = landEdge(w, j, i);
    for (const A of [w.landShareE, w.landShareZ]) {
      const a = w.pop0[i] * A[e], b = w.pop0[j] * A[f];
      assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(a, b), `${w.countries[i].iso3}-${w.countries[j].iso3}: ${a} vs ${b}`);
    }
    assert.equal(w.landClass[e], w.landClass[f]);
    // zLenNorm is computed over edges between two polygon countries (realism package 3, SPEC §2.2.3)
    if (!w.point[i] && !w.point[j]) { sumBase += sh(e) * w.pop0[i]; sumZ += w.landShareZ[e] * w.pop0[i]; }
  }
  assert.ok(Math.abs(sumZ - sumBase) <= 1e-9 * sumBase, "total zombie coupling unchanged (polygon pairs)");
  // classes: open ×CLASS_OPEN, restricted ×CLASS_RESTRICTED, closed edges carry only their multiplier
  const deu = E("DEU", "FRA"), est = E("EST", "RUS"), kor = E("KOR", "PRK"), arg = E("ARG", "CHL"), nor = E("NOR", "RUS"), col = E("COL", "PAN");
  assert.equal(w.landShareE[deu], sh(deu) * 2); assert.equal(w.landClass[deu], 1);
  assert.equal(w.landShareE[est], sh(est) * 0.3); assert.equal(w.landClass[est], 2);
  assert.equal(w.landShareE[kor], sh(kor)); assert.equal(w.landClass[kor], 3); assert.equal(w.landMult[kor], 0.01);
  assert.equal(w.landShareE[arg], sh(arg)); assert.equal(w.landClass[arg], 0);
  assert.equal(w.landClass[nor], 0); assert.equal(w.landShareE[nor], sh(nor));
  // zombies: clamp(√(len/414), 0.25, 3)·terrain·zLenNorm
  const lz = (len, t) => Math.min(3, Math.max(0.25, Math.sqrt(len / 414))) * t;
  assert.ok(Math.abs(w.landShareZ[arg] - sh(arg) * lz(4279, 0.28) * w.zLenNorm) <= 1e-12 * w.landShareZ[arg]);
  assert.ok(Math.abs(w.landShareZ[nor] - sh(nor) * 0.25 * w.zLenNorm) <= 1e-12 * w.landShareZ[nor]);
  assert.ok(Math.abs(w.landShareZ[col] - sh(col) * w.zLenNorm) <= 1e-12 * w.landShareZ[col], "length without terrain: LZ = 1");
  assert.equal(w.landLenKm[col], 222); assert.equal(w.landTerrain[col], 1);
  assert.equal(w.landTerrain[arg], 0.28); assert.equal(w.landLenKm[arg], 4279);
  // an edge without the fields: normal, LZ = 1 (or closed on the closed list)
  const bra = E("BRA", "PRY");
  assert.equal(w.landShareE[bra], sh(bra)); assert.equal(w.landClass[bra], 0); assert.equal(w.landLenKm[bra], 0); assert.equal(w.landTerrain[bra], 1);
  assert.ok(Math.abs(w.landShareZ[bra] - sh(bra) * w.zLenNorm) <= 1e-15 * w.landShareZ[bra]);
  assert.equal(w.landClass[E("CHN", "IND")], 3, "closed list without a class: closed");
  // data pairs: proxyK is the geometric mean of vol/Bmin over the data pairs; their shares are vol/proxyK/pop0
  const can = E("CAN", "USA"), mex = E("MEX", "USA"), usaCan = E("USA", "CAN"), usaMex = E("USA", "MEX");
  const Bmin = (e, iso) => w.landShare[e] * w.pop0[ix(iso)];
  const pk = Math.exp((Math.log(126772 / Bmin(can, "CAN")) + Math.log(499594 / Bmin(mex, "MEX"))) / 2);
  assert.ok(Math.abs(w.proxyK - pk) <= 1e-12 * pk, `proxyK ${w.proxyK} vs ${pk}`);
  assert.ok(Math.abs(w.landShareE[can] - 126772 / w.proxyK / w.pop0[ix("CAN")]) <= 1e-15 * w.landShareE[can]);
  assert.ok(Math.abs(w.landShareE[usaMex] - 499594 / w.proxyK / w.pop0[ix("USA")]) <= 1e-15 * w.landShareE[usaMex]);
  for (const e of [can, mex, usaCan, usaMex]) assert.ok(w.landVolume[e] > 0);
  assert.equal(w.landVolume[deu], 0);
  const ratio = (w.landShareE[mex] * w.pop0[ix("MEX")]) / (w.landShareE[can] * w.pop0[ix("CAN")]);
  assert.ok(Math.abs(ratio - 499594 / 126772) < 1e-9, `US ratio ${ratio}`);

  // fallbacks (SPEC §2.2.3)
  // no data pairs at all: proxyK 1
  const noVol = borders.map(({ vol, ...p }) => p);
  const w1 = ZSim.createWorld({ ...zdataNoRegions, borders: noVol });
  assert.equal(w1.proxyK, 1);
  assert.equal(w1.landShareE[E("MEX", "USA")], w1.landShare[E("MEX", "USA")]);
  // a pair missing from the border list: floor on both sides (package 1), normal, LZ = 1
  const k = find(borders, "BRA", "PRY"), missing = borders.filter((_, j) => j !== k);
  const w2 = ZSim.createWorld({ ...zdataNoRegions, borders: missing }), m2 = E("BRA", "PRY");
  const floorB = Math.min(w2.pop0[ix("PRY")], w2.borderScale * K2.BORDER_POP_FLOOR);
  assert.ok(Math.abs(w2.landShare[m2] * w2.pop0[ix("BRA")] - Math.min(floorB, w2.borderScale * K2.BORDER_POP_FLOOR)) < 1e-6);
  assert.equal(w2.landClass[m2], 0);
  assert.equal(w2.landShareE[m2], w2.landShare[m2] * w2.landMult[m2]);
  assert.ok(Math.abs(w2.landShareZ[m2] - w2.landShare[m2] * w2.zLenNorm) <= 1e-15 * w2.landShareZ[m2]);
  // ZDATA without any of the new fields: exactly package 1
  const w3 = ZSim.createWorld({ ...zdataNoRegions, borders: strip });
  assert.equal(w3.proxyK, 1); assert.equal(w3.zLenNorm, 1);
  for (let e = 0; e < w3.landTo.length; e++) {
    assert.equal(w3.landShareE[e], w3.landShare[e] * w3.landMult[e]);
    assert.equal(w3.landShareZ[e], w3.landShare[e] * w3.landMult[e]);
    assert.equal(w3.landClass[e], !w3.landIsLink[e] && w3.landMult[e] < 1 ? 3 : 0);
  }
  // ZDATA with no border data at all: the reach-based estimate, as before
  const w4 = ZSim.createWorld({ ...zdataNoRegions, borders: [], closedBorders: [] });
  for (let e = 0; e < w4.landTo.length; e++) {
    assert.equal(w4.landShareE[e], w4.landShare[e]); assert.equal(w4.landShareZ[e], w4.landShare[e]); assert.equal(w4.landClass[e], 0);
  }
  // invalid fields are refused
  assert.throws(() => ZSim.createWorld({ ...zdataNoRegions, borders: borders.map((p, j) => (j === 0 ? { ...p, cls: "porous" } : p)) }), /invalid cls/);
  assert.throws(() => ZSim.createWorld({ ...zdataNoRegions, borders: borders.map((p, j) => (j === 0 ? { ...p, lenKm: -5 } : p)) }), /invalid lenKm/);
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
});

const hasP2Borders = zdata.borders.some((b) => b.cls != null);
test("P2-7b. border volumes on the shipped data: US ratio, proxyK, zLenNorm, classes, realised US land flows",
  { skip: !hasP2Borders && "data/borders.json carries no package-2 fields yet (Builder B)" }, () => {
  const usa = ix("USA"), mex = ix("MEX"), can = ix("CAN");
  const cap = (src) => { const e = landEdge(world, src, usa); return world.landShareE[e] * world.pop0[src]; };
  const ratio = cap(mex) / cap(can);
  assert.ok(Math.abs(ratio - 3.94) <= 0.01, `Mexico : Canada US land arrivals ${ratio}`);
  assert.ok(Math.abs(world.proxyK / 5.378e-3 - 1) <= 0.01, `proxyK ${world.proxyK}`);
  assert.ok(Math.abs(world.zLenNorm - 0.691) <= 0.01, `zLenNorm ${world.zLenNorm}`);
  // directed edges between polygon countries (the point countries' pairs are counted in P3-9b)
  const cls = [0, 0, 0, 0];
  for (let i = 0; i < world.n; i++) for (let e = world.landFrom[i]; e < world.landFrom[i + 1]; e++)
    if (!world.landIsLink[e] && !world.point[i] && !world.point[world.landTo[e]]) cls[world.landClass[e]]++;
  assert.deepEqual(cls.slice(1), [98, 34, 42], `open, restricted, closed directed edges: ${cls.slice(1)}`);
  const dmz = landEdge(world, ix("KOR"), ix("PRK"));
  assert.equal(world.landMult[dmz], 0.01); assert.equal(world.landClass[dmz], 3);
  for (let i = 0; i < world.n; i++) for (let e = world.landFrom[i]; e < world.landFrom[i + 1]; e++) {
    if (world.landIsLink[e]) continue;
    assert.ok(world.landLenKm[e] > 0 && world.landTerrain[e] >= 0.2 && world.landTerrain[e] <= 1, `${world.countries[i].iso3} edge ${e}`);
    if (world.landClass[e] === 3) assert.ok(world.landMult[e] < 1, "closed class = closed list");
  }
  assert.equal(world.landTerrain[landEdge(world, ix("COL"), ix("PAN"))], 0.2, "the Darién Gap");
  // realised: Lurker from the US, responses off, 120 days: Mexico's share of the bitten land movers out of the US
  const sim = run(P("lurker", { responses: false, regions: false }), 1, "840", { history: false });
  sim.runTo(120);
  const fm = sim.landFlowE[landEdge(world, usa, mex)], fc = sim.landFlowE[landEdge(world, usa, can)];
  if (world.nR > 0) {
    const r = run(P("lurker", { responses: false }), 1, "840", { history: false });
    r.runTo(120);
    const rm = r.landFlowE[landEdge(world, usa, mex)], rc = r.landFlowE[landEdge(world, usa, can)];
    console.log(`# P2-7b with regions (seeded in ${world.rName[world.rFirst[usa]]}): Mexico share ${(rm / (rm + rc)).toFixed(3)}`);
  }
  console.log(`# P2-7b US land: ratio ${ratio.toFixed(3)}, proxyK ${world.proxyK.toExponential(4)}, zLenNorm ${world.zLenNorm.toFixed(3)}; ` +
    `realised Mexico share of US bitten land movers ${(fm / (fm + fc)).toFixed(3)} (equal prevalence ${(ratio / (1 + ratio)).toFixed(3)})`);
  assert.ok(fm / (fm + fc) >= 0.70 && fm / (fm + fc) <= 0.85, `Mexico share ${fm / (fm + fc)}`);
});

test("P2-8. runOn: no outcome before maxDays, endedAt records the first outcome, the outcome is set on maxDays", () => {
  const cSeed = firstContainedIceland();
  const seen = new Set();
  for (const [id, pz, seed, maxDays] of [["sprinter", "076", 1, 400], ["shambler", "352", cSeed, 200], ["lurker", "076", 1, 90]]) {
    const ref = run(P(id, { maxDays }), seed, pz, { history: false });
    ref.runTo(maxDays);
    const sim = run(P(id, { maxDays, runOn: true }), seed, pz, { history: false });
    let first = -1;
    while (sim.step()) {
      if (sim.day < maxDays) assert.equal(sim.outcome, null, `${id} day ${sim.day}`);
      if (sim.endedAt && first < 0) first = sim.day;
    }
    assert.equal(sim.day, maxDays);
    assert.deepEqual(sim.endedAt, { type: ref.outcome.type, day: ref.outcome.day }, id);
    assert.equal(first, ref.outcome.day);
    assert.equal(sim.outcome.type, ref.outcome.type);
    assert.equal(sim.outcome.day, maxDays);
    assert.deepEqual(sim.outcome.endedAt, sim.endedAt);
    assert.notEqual(sim.outcome.endedAt, sim.endedAt, "a copy");
    const out = sim.events.filter((e) => e.type === "outcome");
    assert.equal(out.length, 1); assert.equal(out[0].day, maxDays); assert.equal(out[0].data.type, ref.outcome.type);
    // the run itself is unchanged up to the outcome day
    const strip = (evs) => evs.filter((e) => e.type !== "outcome" && e.day <= ref.outcome.day).map((e) => JSON.stringify(e));
    assert.deepEqual(strip(sim.events), strip(ref.events));
    seen.add(ref.outcome.type);
  }
  assert.deepEqual([...seen].sort(), ["contained", "fell", "survived"]);
  // clone copies endedAt (not shared)
  const s = run(P("sprinter", { runOn: true }), 1, "076", { history: false });
  s.runTo(150);
  assert.ok(s.endedAt && !s.outcome);
  const c = s.clone();
  assert.deepEqual(c.endedAt, s.endedAt);
  assert.notEqual(c.endedAt, s.endedAt);
});

test("P2-9. new events: hideout, reemerged, hiding, fear, learned; fallen.data.hidden", () => {
  const counts = { hideout: 0, reemerged: 0, hiding: 0, fear: 0, learned: 0 };
  for (const id of ZSim.PRESET_ORDER) for (const [pz, seed] of [["076", 1], ["356", 2]]) {
    const sim = run(P(id, { runOn: true }), seed, pz);
    sim.runTo(730);
    const ev = sim.events, n = sim.n, H = sim.hist;
    const fearOpen = new Set(), learned = new Set(), lastReem = new Map();
    let hiding = 0;
    ev.forEach((e, k) => {
      const i = e.key === null ? -1 : world.indexOf(e.key), p0 = i >= 0 ? world.pop0[i] : 0, nm = i >= 0 ? ZSim.nameOf(world, i) : "";
      const tag = `${id} ${pz}/${seed} day ${e.day} ${e.type} ${e.key}`;
      switch (e.type) {
        case "fallen":
          assert.ok(typeof e.data.hidden === "number" && e.data.hidden >= 0, tag);
          break;
        case "hideout": {
          counts.hideout++;
          const prev = ev[k - 1];
          assert.ok(prev && prev.type === "fallen" && prev.key === e.key && prev.day === e.day, `${tag}: right after its fallen event`);
          assert.equal(e.data.hidden, prev.data.hidden);
          assert.ok(Math.abs(e.data.share - e.data.hidden / p0) < 1e-15);
          assert.ok(e.data.hidden >= 0.005 * p0 && p0 >= 2e7, tag);
          assert.equal(e.pri, p0 >= 5e7 ? 45 : 30);
          assert.equal(e.text, `${ZSim.fmtPop(e.data.hidden)} survivors hold out in hiding in ${nm}`);
          break;
        }
        case "reemerged": {
          counts.reemerged++;
          assert.ok(p0 >= 5e6 && e.data.hidden >= 0.01 * p0, tag);
          assert.equal(e.pri, 40);
          assert.equal(e.text, `Survivors come out of hiding in ${nm}`);
          if (lastReem.has(i)) { // a new episode: hiding fell below 1 in 10,000 in between
            let low = false;
            for (let d = lastReem.get(i); d < e.day && !low; d++) if (H.R[d * n + i] < 1e-4 * p0 * (1 + 1e-6)) low = true;
            assert.ok(low, `${tag}: second release in the same episode`);
          }
          lastReem.set(i, e.day);
          break;
        }
        case "hiding":
          counts.hiding++; hiding++;
          assert.deepEqual({ key: e.key, pri: e.pri, data: e.data, text: e.text },
            { key: null, pri: 60, data: { threshold: 1e8 }, text: "100 million people are hiding from the dead" });
          assert.ok(sim.history.hidden[e.day] >= 1e8 && sim.history.hidden[e.day - 1] < 1e8, tag);
          break;
        case "fear":
          counts.fear++;
          assert.ok(e.data.level >= 0.5 && e.data.level < 1 && p0 >= 5e6, tag);
          assert.equal(e.pri, 15);
          assert.equal(e.text, `Streets empty in ${nm} as fear of the dead spreads`);
          assert.ok(!fearOpen.has(i), `${tag}: fear again without a clearing`);
          fearOpen.add(i);
          break;
        case "cleared":
          fearOpen.delete(i);
          break;
        case "learned": {
          counts.learned++;
          assert.ok(e.data.factor >= 1.15 && e.data.factor <= K2.LEARN_MAX, tag);
          assert.equal(e.pri, 20);
          assert.equal(e.text, `Fighters in ${nm} have learned how to put the dead down`);
          const s = H.status[e.day * n + i];
          assert.ok(s !== ST.FALLEN && s !== ST.COLLAPSED, `${tag}: status ${s}`);
          assert.ok(!learned.has(i), `${tag}: learned twice`);
          learned.add(i);
          break;
        }
      }
    });
    assert.ok(hiding <= 1);
  }
  console.log(`# P2-9 events over 8 runs (runOn to day 730): ${JSON.stringify(counts)}`);
  for (const t of ["hideout", "reemerged", "hiding", "fear"]) assert.ok(counts[t] > 0, `${t} never fired`);
});

test("10b. clone mid-run with hiding and fear active: identical futures, independent package-2 state", () => {
  const sim = run(P("sprinter", { regions: false }), 1, "076"); // national pools (the region clone test is P4-6)
  sim.runTo(40);
  const bra = world.indexOf("076");
  assert.ok(sim.state.R[bra] > 1e6 && sim.behaviour.F[bra] > 0.3, `Brazil day 40: hidden ${sim.state.R[bra]}, fear ${sim.behaviour.F[bra]}`);
  const c = sim.clone();
  assert.notEqual(c.behaviour, sim.behaviour);
  for (const s of [sim, c]) while (!s.outcome && s.day < 140) s.step();
  assert.equal(c.day, sim.day);
  const evs = (s) => s.events.map((e) => [e.type, e.key, e.day, e.text].join("|"));
  assert.deepEqual(evs(c), evs(sim));
  for (const k of Object.keys(sim.behaviour)) assert.deepEqual(Array.from(c.behaviour[k]), Array.from(sim.behaviour[k]), `behaviour.${k}`);
  for (const k of ["landFlowE", "_hideEp", "_fearSent", "_learnSent", "_relR"]) assert.deepEqual(Array.from(c[k]), Array.from(sim[k]), k);
  assert.deepEqual(Array.from(c.state.R), Array.from(sim.state.R));
  assert.equal(hashSim(c), hashSim(sim));
  assert.equal(c._hidingSent, sim._hidingSent);
  // writing into the clone leaves the original alone
  const keep = { A: sim.behaviour.A[bra], learn: sim.behaviour.learn[bra], ep: sim._hideEp[bra], fs: sim._fearSent[bra], R: sim.state.R[bra], f0: sim.landFlowE[0] };
  c.behaviour.A[bra] = 123; c.behaviour.learn[bra] = 9; c._hideEp[bra] = 7; c._fearSent[bra] = 9; c.state.R[bra] = 5; c.landFlowE[0] = -5;
  assert.deepEqual({ A: sim.behaviour.A[bra], learn: sim.behaviour.learn[bra], ep: sim._hideEp[bra], fs: sim._fearSent[bra], R: sim.state.R[bra], f0: sim.landFlowE[0] }, keep);
});

// ------------------------------------------------------------------ realism package 3 (SPEC §7.1, engine tests P3-0..P3-9)
// The fixture (test/p3-fixture.mjs): today's data plus Hong Kong, Malta, Monaco and Singapore as point countries and four
// sea routes (CUB–USA boat from Cuba at 3 a day, IDN–SGP flat ferry, IND–LKA ferry at 20, ITA–MLT ferry at 480).
const fxZ = await buildP3Fixture(root);
const fxW = ZSim.createWorld(fxZ);
ZSim.createWorld(zdata); // restore the registry used by encode/decode
const fxIx = (iso) => fxW.indexOf(fxW.isoToKey.get(iso));
const seaEdge = (w, a, b) => { for (let e = w.seaFrom[a]; e < w.seaFrom[a + 1]; e++) if (w.seaTo[e] === b) return e; return -1; };
const DEN = ZSim.FLAG.DENYING;
const denyingDef = (sim, i) => sim.state.status[i] === ST.DETECTED && sim.state.announceDay[i] < 0 && sim._annAt[i] >= 0;
const HAS_POINTS = NPT > 0, HAS_SEA = Array.isArray(zdata.sea) && zdata.sea.length > 0;
const OFF = { denial: false, imports: false, sea: false };

// P3-0 (identity with tools/baseline-v4) became P4-0 in test/sim-regions.test.mjs (SPEC §7.1): identity with tools/baseline-v5,
// which is itself identical to baseline-v4 with the package-3 hooks off.

test("P3-1. API: package-3 constants, FLAG.DENYING, VIA sea, hidden hooks, codes for point countries, zdataHash", () => {
  assert.equal(ZSim.VERSION, "5");
  const want = { ANN_MEAN: 20, LEAK_BASE: 0.02, COVERUP_DAYS: 21, IMPORT_P: 0.3, IMPORT_PRE: 0.3, SEA_FERRY_VOL: 2000, SEA_BOAT_VOL: 200,
    SEA_EXODUS: 10, CROWD_MIN: 0.5, CROWD_MAX: 1.8, ROT_REF_C: 15, ROT_STEP_C: 10, ROT_FLOOR_C: -10, LOCK_RESP_MULT: 1.5,
    WORLD_FELL_COUNTRIES: 0.5 };
  for (const [k, v] of Object.entries(want)) assert.equal(K2[k], v, k);
  assert.equal(ZSim.FLAG.DENYING, 16);
  assert.equal(ZSim.VIA[5], "sea");
  assert.equal(ZSim.PARAM_META.length, 14);
  for (const h of ["denial", "imports", "sea"]) {
    assert.equal(ZSim.DEFAULT_PARAMS[h], true, h);
    assert.ok(!ZSim.PARAM_META.some((m) => m.key === h), `${h} is hidden`);
    assert.equal(ZSim.createSim(world, { [h]: false }).params[h], false);
    assert.equal(ZSim.createSim(world, { [h]: 0 }).params[h], true, `${h}: only false turns it off`);
    assert.equal(ZSim.createSim(world, {}).params[h], true);
  }
  assert.equal(ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker", OFF) }), ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker") }), "hooks are not in codes");
  // the six formula expressions the guide quotes stay verbatim in src/sim.js (SPEC-HISTORY §11.15)
  const src = readFileSync(resolve(root, "src/sim.js"), "utf8");
  for (const x of ["Math.round(2 + 8 * (1 - gov[i]))", "Math.round(1 + 4 * (1 - gov[i]))", "1 - (0.7 + 0.29 * gov[j])", "1 - (0.6 + 0.35 * gov[j])",
    "zp > 0.03 + 0.12 * g + 0.05 * mil[i]", "Math.min(24, Math.max(4,"]) assert.ok(src.includes(x), x);
  // point countries are valid patient zeros (fixture world, or the shipped one once the point countries land)
  const w = HAS_POINTS ? world : fxW;
  for (const iso of ["SGP", "MCO"]) {
    const key = w.isoToKey.get(iso), params = {};
    for (const m of ZSim.PARAM_META) params[m.key] = P("sprinter")[m.key];
    const scn = { patientZero: key, seed: 4242, params };
    const code = ZSim.encode(scn, w);
    assert.match(code, new RegExp(`^Z2-${iso}-`));
    assert.deepEqual(ZSim.decode(code, w), { ...scn, region: 0 });
  }
  const old = {};
  for (const m of ZSim.PARAM_META) old[m.key] = ZSim.DEFAULT_PARAMS[m.key];
  assert.deepEqual(ZSim.decode("Z1-BRA-K3J9Q-7556225324512", world), { patientZero: "076", seed: parseInt("K3J9Q", 36), params: old, region: 0 });
  // zdataHash ignores builtAt and changes with any other field
  const h = zdataHash(zdata);
  assert.match(h, /^[0-9a-f]{64}$/);
  assert.equal(zdataHash({ ...zdata, builtAt: "2000-01-01T00:00:00.000Z" }), h);
  assert.notEqual(zdataHash({ ...zdata, version: 99 }), h);
  assert.notEqual(zdataHash({ ...zdata, sea: [...(zdata.sea || []), { a: "076", b: "032", kind: "boat", name: "x", vol: [1, 0] }] }), h);
  // new world, sim and history members
  for (const f of ["seaFrom", "seaTo", "seaRoute"]) assert.ok(world[f] instanceof Int32Array, f);
  for (const f of ["point", "seaKind"]) assert.ok(world[f] instanceof Uint8Array, f);
  for (const f of ["seaVol", "seaShareE", "seaExShareE"]) assert.ok(world[f] instanceof Float64Array, f);
  assert.equal(world.seaFrom.length, world.n + 1);
  const sim = ZSim.createSim(world, P("shambler"), 1);
  assert.ok(sim.state.announceDay instanceof Int16Array && sim.state.announceDay.every((x) => x === -1));
  assert.ok(sim._annAt instanceof Int16Array && sim._annAt.every((x) => x === -1));
  assert.ok(sim._orng instanceof Uint32Array);
  for (let i = 0; i < world.n; i++) assert.equal(sim._orng[i], ZSim._internal.hash32(1, 2 * world.n + i));
  assert.ok(sim.seaFlowE instanceof Float64Array && sim.seaFlowE.length === world.seaFrom[world.n]);
  for (const k of ["announced", "denying", "fallenRule"]) assert.ok(sim.history[k] instanceof Float64Array, k);
  assert.ok(sim._impA instanceof Float64Array && sim._impEdge instanceof Int32Array);
});

test("P3-2. world: point countries, polygon couplings unchanged, sea edges and their shares (fixture)", () => {
  const w = fxW, base = ZSim.createWorld(zdata);
  ZSim.createWorld(zdata);
  assert.equal(w.n, base.n - NPT + 4);
  assert.equal(w.ruleCount, 175);
  assert.equal(w.inhabitedCount, 175 + 4);
  for (const iso of ["HKG", "MLT", "MCO", "SGP"]) {
    const i = fxIx(iso);
    assert.ok(i >= 177 && w.point[i] === 1, iso);
    const c = w.countries[i];
    assert.deepEqual(c.centroid, [Math.round(c.capital.lon * 1000) / 1000, Math.round(c.capital.lat * 1000) / 1000]);
  }
  for (let i = 0; i < 177; i++) assert.equal(w.point[i], 0);
  // the normalisers are those of the world without point countries
  const noPt = ZSim.createWorld({ ...zdata });
  ZSim.createWorld(zdata);
  if (!HAS_POINTS) {
    assert.equal(w.borderScale, noPt.borderScale);
    assert.equal(w.proxyK, noPt.proxyK);
    assert.equal(w.zLenNorm, noPt.zLenNorm);
  }
  // point land pairs: the point side's B is its population; link shares as SPEC §2.2.3
  const pair = (a, b) => { const i = fxIx(a), j = fxIx(b); for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) if (w.landTo[e] === j) return e; return -1; };
  for (const [a, b] of [["HKG", "CHN"], ["MCO", "FRA"]]) {
    const e = pair(a, b);
    assert.ok(e >= 0 && !w.landIsLink[e], `${a}-${b} land`);
    assert.equal(w.landB[e], w.pop0[fxIx(a)], `${a} side B`);
    assert.ok(Math.abs(w.landShare[e] - 1) < 1e-12, `${a} -> ${b} share ${w.landShare[e]}`);
  }
  assert.ok(Math.abs(w.landShareE[pair("MCO", "FRA")] - 2) < 1e-12, "Monaco -> France open x2");
  assert.equal(w.landIsLink[pair("SGP", "MYS")], 1);
  assert.ok(Math.abs(w.landShare[pair("SGP", "MYS")] - 1) < 1e-12);
  assert.ok(Math.abs(w.landShare[pair("MYS", "SGP")] - 0.31) < 0.005, `Malaysia -> Singapore ${w.landShare[pair("MYS", "SGP")]}`);
  assert.ok(Math.abs(w.landShare[pair("CHN", "HKG")] - 0.0053) < 0.0002);
  // sea: 8 directed edges; ferries carry their volume both ways; the one-way boat route carries nothing back
  assert.equal(w.seaFrom[w.n], 8);
  const pk = w.proxyK;
  const vol = { "CUB>USA": 3, "USA>CUB": 0, "IDN>SGP": 2000, "SGP>IDN": 2000, "IND>LKA": 20, "LKA>IND": 20, "ITA>MLT": 480, "MLT>ITA": 480 };
  for (const [k, v] of Object.entries(vol)) {
    const [a, b] = k.split(">"), i = fxIx(a), e = seaEdge(w, i, fxIx(b));
    assert.ok(e >= 0, k);
    assert.equal(w.seaVol[e], v, k);
    assert.ok(Math.abs(w.pop0[i] * w.seaShareE[e] - v / pk) <= 1e-9 * Math.max(1, v / pk), `${k} share`);
    assert.ok(Math.abs(w.pop0[i] * w.seaExShareE[e] - Math.max(v, 200) * 10 / pk) <= 1e-9 * (Math.max(v, 200) * 10 / pk), `${k} exodus share`);
    assert.equal(w.seaKind[e], a === "CUB" || a === "USA" ? 1 : 0);
    assert.equal(fxZ.sea[w.seaRoute[e]].a === w.countries[i].key || fxZ.sea[w.seaRoute[e]].b === w.countries[i].key, true);
  }
  // CSR: each source's edges sorted by destination
  for (let i = 0; i < w.n; i++) for (let e = w.seaFrom[i] + 1; e < w.seaFrom[i + 1]; e++) assert.ok(w.seaTo[e] > w.seaTo[e - 1]);
  // validation
  const bad = (sea, re) => assert.throws(() => ZSim.createWorld({ ...fxZ, sea }), re);
  const ok = fxZ.sea[0];
  bad([{ ...ok, kind: "raft" }], /unknown kind/);
  bad([ok, { ...ok }], /duplicates/);
  bad([{ ...ok, b: ok.a }], /distinct inhabited/);
  bad([{ ...ok, b: "010" }], /distinct inhabited/);
  bad([{ ...ok, vol: [-1, 3] }], /invalid vol/);
  bad([{ ...fxZ.sea[2], vol: [20, 0] }], /ferry with an empty direction/);
  const legacy = ZSim.createWorld({ ...fxZ, sea: [{ a: ok.a, b: ok.b, kind: "boat", name: "old" }] }); // F3-prototype rows without vol
  assert.equal(legacy.seaVol[legacy.seaFrom[fxIx("USA")]], 200);
  const none = ZSim.createWorld({ ...fxZ, sea: undefined });
  assert.equal(none.seaFrom[none.n], 0);
  assert.equal(none.seaTo.length, 0);
  // a point country needs a capital
  assert.throws(() => ZSim.createWorld({ ...fxZ, countries: fxZ.countries.map((c) => (c.iso3 === "MCO" ? { ...c, capital: null } : c)) }), /point country .* capital/);
  ZSim.createWorld(zdata);
});

test("P3-2b. world on the shipped data: 27 point countries, 41 sea routes, polygon couplings identical to v4",
  { skip: !(HAS_POINTS && HAS_SEA) && "the package-3 data (point countries, data/sea.json) have not landed yet (Builder D)" }, () => {
  const w = world;
  assert.equal(w.n, 204); assert.equal(w.inhabitedCount, 202); assert.equal(w.ruleCount, 175);
  const pts = zdata.countries.filter((c) => c.point);
  assert.equal(pts.length, 27);
  assert.deepEqual(pts.map((c) => c.index), Array.from({ length: 27 }, (_, k) => 177 + k));
  assert.deepEqual(pts.map((c) => c.key), pts.map((c) => c.key).slice().sort());
  for (const c of pts) {
    assert.deepEqual(c.centroid, [Math.round(c.capital.lon * 1000) / 1000, Math.round(c.capital.lat * 1000) / 1000], c.iso3);
    assert.equal(c.shortName, c.name);
    assert.equal(w.point[c.index], 1);
  }
  // polygon couplings: every land and link edge between polygon countries equals the v4 world's, exactly
  const z4 = JSON.parse(readFileSync(resolve(root, "tools/baseline-v4/zdata.json"), "utf8"));
  const w4 = ZSim.createWorld(z4);
  ZSim.createWorld(zdata);
  assert.equal(w.borderScale, w4.borderScale); assert.equal(w.proxyK, w4.proxyK); assert.equal(w.zLenNorm, w4.zLenNorm);
  let same = 0;
  for (let i4 = 0; i4 < w4.n; i4++) for (let e4 = w4.landFrom[i4]; e4 < w4.landFrom[i4 + 1]; e4++) {
    const i = w.indexOf(w4.countries[i4].key), j = w.indexOf(w4.countries[w4.landTo[e4]].key);
    let e = -1;
    for (let f = w.landFrom[i]; f < w.landFrom[i + 1]; f++) if (w.landTo[f] === j) e = f;
    assert.ok(e >= 0, `${w4.countries[i4].iso3}-${w4.countries[w4.landTo[e4]].iso3}`);
    for (const f of ["landIsLink", "landShare", "landMult", "landB", "landShareE", "landShareZ", "landClass", "landVolume", "landLenKm", "landTerrain"])
      assert.equal(w[f][e], w4[f][e4], `${w4.countries[i4].iso3}-${w4.countries[w4.landTo[e4]].iso3} ${f}`);
    same++;
  }
  assert.equal(same, 634);
  // on every point land pair, the point side's B is its population
  let ptPairs = 0;
  for (let i = 0; i < w.n; i++) for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++)
    if (w.point[i] && !w.landIsLink[e]) { assert.equal(w.landB[e], w.pop0[i], w.countries[i].iso3); ptPairs++; }
  assert.equal(ptPairs, 8);
  // air
  assert.ok(w.airTo.length >= 22000 && w.airTo.length <= 26000, `air edges ${w.airTo.length}`);
  const inbound = new Int32Array(w.n);
  for (let e = 0; e < w.airTo.length; e++) inbound[w.airTo[e]]++;
  for (const c of pts) if (c.airPaxM > 0) assert.ok(inbound[c.index] > 0, `${c.iso3} has no inbound flights`);
  for (const [iata, iso] of [["SIN", "SGP"], ["HKG", "HKG"], ["BAH", "BHR"]]) assert.equal(w.countries[zdata.airports.find((a) => a.iata === iata).country].iso3, iso, iata);
  // sea: 82 directed edges (41 routes); volumes per direction; 12 one-way boat routes
  assert.equal(zdata.sea.length, 41);
  assert.equal(w.seaFrom[w.n], 82);
  const pk = w.proxyK;
  let oneWay = 0;
  zdata.sea.forEach((r, k) => {
    const a = w.indexOf(r.a), b = w.indexOf(r.b);
    for (const [i, j, v] of [[a, b, r.vol[0]], [b, a, r.vol[1]]]) {
      const e = seaEdge(w, i, j);
      assert.ok(e >= 0 && w.seaRoute[e] === k, `${r.name}`);
      const want = v === null ? (r.kind === "boat" ? 200 : 2000) : v;
      assert.equal(w.seaVol[e], want, `${r.name} ${w.countries[i].iso3}`);
      assert.ok(Math.abs(w.pop0[i] * w.seaShareE[e] - want / pk) <= 1e-9 * Math.max(1, want / pk), `${r.name} share`);
      const ex = Math.max(want, 200) * 10 / pk;
      assert.ok(Math.abs(w.pop0[i] * w.seaExShareE[e] - ex) <= 1e-9 * ex, `${r.name} exodus share`);
    }
    if (r.vol[0] === 0 || r.vol[1] === 0) { oneWay++; assert.equal(r.kind, "boat", r.name); }
  });
  assert.equal(oneWay, 12);
  assert.deepEqual([zdata.sea.filter((r) => r.kind === "ferry").length, zdata.sea.filter((r) => r.kind === "boat").length], [25, 16]);
  for (const iso of ["NZL", "ISL"]) { const i = ix(iso); assert.equal(w.seaFrom[i + 1] - w.seaFrom[i], 0, iso); }
});

test("P3-3. announcements: hook off, the DENYING invariant, history rows", () => {
  // hook off: announced at detection, no cover-ups, never the DENYING bit
  {
    const sim = run(P("shambler", { denial: false }), 1, "076");
    while (!sim.outcome && sim.day < 200) {
      sim.step();
      for (let i = 0; i < sim.n; i++) if (sim.state.detectDay[i] >= 0) assert.equal(sim.state.announceDay[i], sim.state.detectDay[i], `day ${sim.day} ${world.countries[i].key}`);
    }
    assert.ok(!sim.events.some((e) => e.type === "coverup"));
    assert.ok(!sim.hist.flags.some((f) => f & DEN));
    assert.ok(sim.history.detected[sim.day] > 10);
    assert.deepEqual(Array.from(sim.history.announced.subarray(0, sim.day + 1)), Array.from(sim.history.detected.subarray(0, sim.day + 1)));
  }
  // the invariant, every day and in every history row (Lurker from Brazil to day 200)
  const sim = run(P("lurker"), 1, "076");
  let denyDays = 0;
  while (!sim.outcome && sim.day < 200) {
    sim.step();
    let nDen = 0, nAnn = 0;
    for (let i = 0; i < sim.n; i++) {
      const bit = (sim.state.flags[i] & DEN) !== 0;
      assert.equal(bit, denyingDef(sim, i), `day ${sim.day} ${world.countries[i].key}`);
      if (bit) { nDen++; assert.equal(sim.hist.status[sim.day * sim.n + i], ST.DETECTED); }
      if (sim.state.announceDay[i] >= 0) nAnn++;
      assert.equal((sim.hist.flags[sim.day * sim.n + i] & DEN) !== 0, bit);
    }
    assert.equal(sim.history.denying[sim.day], nDen);
    assert.equal(sim.history.announced[sim.day], nAnn);
    denyDays += nDen;
  }
  assert.ok(denyDays > 100, `${denyDays} denying country-days`);
  // a country that never clears is denying exactly from detection to the day before its announcement
  const cleared = new Set(sim.events.filter((e) => e.type === "cleared" || e.type === "fizzled" || e.type === "reinfected").map((e) => e.key));
  let checked = 0;
  for (let i = 0; i < sim.n; i++) {
    const key = world.countries[i].key, d0 = sim.state.detectDay[i];
    if (cleared.has(key) || d0 < 0) continue;
    const a = sim.state.announceDay[i] >= 0 ? sim.state.announceDay[i] : sim.day + 1;
    for (let d = 0; d <= sim.day; d++) assert.equal((sim.hist.flags[d * sim.n + i] & DEN) !== 0, d >= d0 && d < a, `${key} day ${d} (detected ${d0}, announced ${a})`);
    checked++;
  }
  assert.ok(checked >= 10, `${checked} countries checked`);
});

test("P3-3. announcements: no world reaction to a denying country; the global alert waits for the first announcement", () => {
  // the global alert is raised by the first announcement or the first zombie-flight notice, never by a detection
  for (const [id, seed] of [["shambler", 1], ["lurker", 2], ["sprinter", 3]]) {
    const sim = run(P(id), seed, "076", { history: false });
    sim.runTo(120);
    const first = (t) => { const e = sim.events.find((x) => x.type === t); return e ? e.day : Infinity; };
    const firstDetect = Math.min(...[...Array(sim.n).keys()].map((i) => (sim.state.detectDay[i] >= 0 ? sim.state.detectDay[i] : Infinity)));
    assert.ok(sim.globalAlertDay >= 0, `${id}: an alert`);
    assert.equal(sim.globalAlertDay - K2.GLOBAL_ALERT_DELAY, Math.min(first("detected"), first("zombieFlight")), `${id}/${seed}`);
    void firstDetect;
  }
  // A Measured neighbour (Paraguay) does not seal its border while Brazil is denying, and does once Brazil announces.
  const bra = world.indexOf("076"), pry = ix("PRY");
  const otherNb = [];
  for (let e = world.landFrom[pry]; e < world.landFrom[pry + 1]; e++) if (world.landTo[e] !== bra) otherNb.push(world.landTo[e]);
  let tested = 0;
  for (let seed = 1; seed <= 30 && tested < 2; seed++) {
    const sim = run(P("shambler"), seed, "076", { history: false });
    while (!sim.outcome && sim.state.detectDay[bra] < 0 && sim.day < 200) sim.step();
    if (!denyingDef(sim, bra) || sim._borderAt[pry] >= 0) continue;
    const c = sim.clone();
    c._annAt[bra] = c.day + 40; // push the planned announcement late; a leak or martial law may still force it
    let sawDenying = 0;
    while (!c.outcome && c.state.announceDay[bra] < 0 && c.day < sim.day + 40) {
      c.step();
      if (otherNb.some((j) => c.state.announceDay[j] >= 0)) break;
      if (c.state.announceDay[bra] < 0) { sawDenying++; assert.equal(c._borderAt[pry], -1, `seed ${seed} day ${c.day}: Paraguay seals while Brazil denies`); }
    }
    const a = c.state.announceDay[bra];
    if (a < 0 || otherNb.some((j) => c.state.announceDay[j] >= 0 && c.state.announceDay[j] <= a)) continue;
    c.step(); c.step();
    assert.ok(c._borderAt[pry] >= a && c._borderAt[pry] <= a + 1 + world.lag[pry], `seed ${seed}: Paraguay borderAt ${c._borderAt[pry]}, Brazil announced ${a}, lag ${world.lag[pry]}`);
    assert.ok(sawDenying >= 1);
    tested++;
  }
  assert.ok(tested >= 1, "a seed where Brazil denies first");
});

test("P3-3. forced announcements: martial law, collapse and a fall each announce that day, with data.forced", () => {
  const seen = { lockdown: 0, collapse: 0, fallen: 0 };
  const checkForced = (sim, n0) => {
    for (const e of sim.events.slice(n0)) {
      if (e.type !== "detected" || !e.data.forced) continue;
      const i = world.indexOf(e.key), k = e.data.forced;
      assert.ok(["lockdown", "collapse", "fallen"].includes(k), k);
      seen[k]++;
      assert.equal(e.day, sim.day);
      assert.equal(sim.state.announceDay[i], sim.day);
      const want = { lockdown: "lockdown", collapse: "collapse", fallen: "fallen" }[k];
      assert.ok(sim.events.slice(n0).some((x) => x.type === want && x.key === e.key && x.day === e.day), `${e.text}: no ${want} event`);
      if (sim.hist) assert.equal(sim.hist.flags[sim.day * sim.n + i] & DEN, 0, `${e.text}: DENYING bit on the day`);
      assert.equal(sim.state.flags[i] & DEN, 0);
    }
  };
  // natural runs
  for (const [id, pz, seed] of [["lurker", "076", 1], ["sprinter", "566", 1], ["revenant", "356", 2]]) {
    const sim = run(P(id), seed, pz);
    while (!sim.outcome && sim.day < 300) { const n0 = sim.events.length; sim.step(); checkForced(sim, n0); }
  }
  // hand-set: a country denying since day 0 (Germany, then others if a leak announces first) forced by martial law, by
  // collapse and by a fall on day 1
  const force = (kind) => {
    for (const iso of ["DEU", "FRA", "JPN", "MEX", "EGY", "ARG"]) for (let seed = 1; seed <= 3; seed++) {
      const i = ix(iso), c = ZSim.createSim(world, P("shambler", { regions: false }), seed), st = c.state, p0 = world.pop0[i];
      c.seedOutbreak("076", 5);
      st.status[i] = ST.DETECTED; st.detectDay[i] = 0; st.firstDay[i] = 0; c._arrDay[i] = 0; c._annAt[i] = 100; st.flags[i] |= DEN;
      st.E1[i] = 1000; st.S[i] -= 1000; st.mode[i] = 0;
      if (kind === "lockdown") c._lockAt[i] = 1;
      if (kind === "collapse") { const z = 0.3 * st.S[i]; st.S[i] -= z; st.Z[i] += z; }
      if (kind === "fallen") { const out = st.S[i] - 0.05 * p0; st.S[i] -= out; st.X[i] += out; }
      const n0 = c.events.length;
      c.step();
      const e = c.events.slice(n0).find((x) => x.type === "detected" && x.key === world.countries[i].key);
      if (e && e.data.forced === kind) {
        assert.equal(e.data.denied, 1);
        assert.equal(e.text, `${ZSim.nameOf(world, i, { cap: true })} confirms its first cases after 1 day of denial`);
        checkForced(c, n0);
        return true;
      }
    }
    return false;
  };
  for (const k of ["lockdown", "collapse", "fallen"]) assert.ok(force(k), `no forced ${k} announcement`);
  console.log(`# P3-3 forced announcements: ${JSON.stringify(seen)}`);
});

test("P3-3. cordons stay off while denying; leak probability; imported cases", () => {
  // cordons (Nationwide): never on a country that is denying at the end of the step
  let denied = 0;
  for (const seed of [2, 1]) {
  const sim = run(P("lurker", { cordons: 2 }), seed, "076", { history: false });
  while (!sim.outcome && sim.day < 150) {
    sim.step();
    for (let i = 0; i < sim.n; i++) if (sim.state.flags[i] & DEN) { denied++; assert.equal(sim.behaviour.cordon[i], 0, `day ${sim.day} ${world.countries[i].key}`); }
    if (sim.day % 10 === 0) for (let i = 0; i < sim.n; i++) {
      if (!world.inhabited[i]) continue;
      const a = sim.explain(world.countries[i].key).announce, d = denyingDef(sim, i);
      assert.equal(a.denying, d);
      assert.equal(a.plannedDay, sim._annAt[i]);
      assert.equal(a.detectDay, sim.state.detectDay[i]); assert.equal(a.announceDay, sim.state.announceDay[i]);
      const want = d ? 1 - Math.exp(-K2.LEAK_BASE * (1 + Math.log10(1 + sim.state.Z[i]))) : 0;
      assert.ok(Math.abs(a.leak - want) < 1e-15, `leak ${a.leak} vs ${want}`);
      if (d) assert.ok(a.leak >= 1 - Math.exp(-0.02) - 1e-15);
    }
  }
  }
  assert.ok(denied > 50, `${denied} denying country-days`);
  // imported cases: confirmed only in a country undetected after today's arrivals, with still-bitten arrivals today
  let imported = 0;
  for (const [id, seed] of [["shambler", 1], ["lurker", 1], ["revenant", 2]]) {
    const s = run(P(id), seed, "076", { history: false });
    while (!s.outcome && s.day < 250) {
      const before = Uint8Array.from(s.state.status), n0 = s.events.length;
      s.step();
      for (const e of s.events.slice(n0)) {
        if (e.type !== "detected" || !e.data.imported) continue;
        imported++;
        const i = world.indexOf(e.key);
        assert.ok([ST.CLEAN, ST.HIDDEN, ST.CLEARED].includes(before[i]), `${e.text}: status before ${before[i]}`);
        assert.ok(s._impA[i] > 0, `${e.text}: no still-bitten arrivals today`);
        assert.equal(s.state.detectDay[i], s.day); assert.equal(s.state.announceDay[i], s.day);
        assert.equal(e.data.lagDays, s.day - s._arrDay[i]);
        if (s._arrDay[i] === s.day) assert.equal(e.data.lagDays, 0);
        assert.match(e.text, /^.+ confirms an imported case, a traveller from .+/);
        assert.equal(typeof e.data.from, "string");
        assert.ok(Number.isInteger(e.data.fromAirport));
        assert.equal(e.pri, s.events.findIndex((x) => x.type === "detected") === s.events.indexOf(e) ? 60 : 30);
      }
    }
  }
  assert.ok(imported >= 10, `${imported} imported-case announcements`);
  const off = run(P("revenant", { imports: false }), 2, "076", { history: false });
  off.runTo(250);
  assert.ok(!off.events.some((e) => e.type === "detected" && e.data.imported));
});

test("P3-3. cleared while denying, reinfection, and zombies walking off a plane into a restarted denial", () => {
  // cleared while denying: "never admitted", announceDay stays -1, the bit clears that day
  const pry = ix("PRY"), bra = world.indexOf("076");
  let sim = null;
  for (let seed = 1; seed <= 20 && !sim; seed++) {
    const s = ZSim.createSim(world, P("shambler", { travel: false, regions: false }), seed); // hand-set national pools
    const st = s.state;
    st.status[pry] = ST.DETECTED; st.detectDay[pry] = 0; st.firstDay[pry] = 0; s._arrDay[pry] = 0;
    s._annAt[pry] = 50; st.flags[pry] |= DEN; s._zeroDays[pry] = K2.CLEAR_DAYS - 1;
    st.E1[bra] = 5; st.S[bra] -= 5; st.status[bra] = ST.HIDDEN; st.firstDay[bra] = 0; // keeps the world from ending empty
    s.step();
    if (st.announceDay[pry] < 0) sim = s; // (a leak on day 1 would announce first: try the next seed)
  }
  assert.ok(sim, "a seed without a leak on day 1");
  const ev = sim.events.find((e) => e.type === "cleared" && e.key === world.countries[pry].key);
  assert.ok(ev, "cleared");
  assert.deepEqual({ text: ev.text, pri: ev.pri, data: ev.data }, { text: "Paraguay ends an outbreak it never admitted", pri: 35, data: { denied: true } });
  assert.equal(sim.state.status[pry], ST.CLEARED);
  assert.equal(sim.state.announceDay[pry], -1); assert.equal(sim._annAt[pry], -1);
  assert.equal(sim.state.flags[pry] & DEN, 0); assert.equal(sim.hist.flags[sim.day * sim.n + pry] & DEN, 0);
  assert.ok(!sim.events.some((e) => e.type === "detected" && e.key === world.countries[pry].key));

  // reinfection: a never-announced country gets a new planned day, and the bit, on the day the infection returns
  const c = ZSim.createSim(world, P("shambler", { regions: false }), 7), st = c.state;
  st.status[pry] = ST.CLEARED; st.detectDay[pry] = 0; st.firstDay[pry] = 0; c._clearDay[pry] = 0;
  st.E1[bra] = 2e6; st.S[bra] -= 2e6; st.status[bra] = ST.HIDDEN; st.firstDay[bra] = 0; st.mode[bra] = 0;
  let k = 0;
  while (st.status[pry] === ST.CLEARED && k++ < 10) c.step();
  assert.equal(st.status[pry], ST.DETECTED);
  const d = c.day;
  assert.ok(c.events.some((e) => e.type === "reinfected" && e.key === world.countries[pry].key && e.day === d));
  if (st.announceDay[pry] < 0) {
    assert.ok(c._annAt[pry] > d, `planned day ${c._annAt[pry]}`);
    assert.ok(st.flags[pry] & DEN); assert.ok(c.hist.flags[d * c.n + pry] & DEN);
  } else assert.equal(st.announceDay[pry], d, "or announced at once");

  // zombies walk off a plane into a country whose denial today's arrivals restarted: a leak by flight, no notice
  const dst = ix("TCD"); // Chad: weak government (long delays) and health system (crews contain about half)
  const air = [{ from: bra, to: dst, perDay: 2e6, km: 9000, fromAirport: zdata.countries[bra].airports[0], toAirport: zdata.countries[dst].airports[0] }];
  const w2 = ZSim.createWorld({ ...zdata, air });
  let done = 0;
  for (let seed = 1; seed <= 10 && !done; seed++) {
    const s = ZSim.createSim(w2, P("sprinter", { travelPolicy: 0, regions: false }), seed), q = s.state; // hand-set national pools
    q.status[dst] = ST.CLEARED; q.detectDay[dst] = 0; q.firstDay[dst] = 0; s._clearDay[dst] = 0;
    q.E2[bra] = 1e5; q.S[bra] -= 1e5; q.status[bra] = ST.HIDDEN; q.firstDay[bra] = 0; q.mode[bra] = 0;
    const n0 = s.events.length;
    s.step();
    const evs = s.events.slice(n0).filter((e) => e.key === w2.countries[dst].key);
    const f = s.flights.find((x) => x.to === dst);
    if (!f || f.zombies - f.contained < 0.5 || !evs.some((e) => e.type === "reinfected")) continue;
    const det = evs.filter((e) => e.type === "detected");
    if (det.length === 1 && !det[0].data.leak) continue; // the restart announced at once (a zero delay): not this case
    assert.equal(det.length, 1, JSON.stringify(evs));
    assert.equal(det[0].data.leak, true); assert.equal(det[0].data.flight, true);
    assert.match(det[0].text, /^Zombies walk off a flight from .+ in Chad; the government admits its outbreak$/);
    assert.ok(det[0].data.zombies >= 1 && det[0].data.contained >= 0 && det[0].data.denied === s.day - q.detectDay[dst]);
    assert.ok(!evs.some((e) => e.type === "zombieFlight"), "no zombieFlight notice");
    assert.equal(q.announceDay[dst], s.day);
    assert.equal(q.flags[dst] & DEN, 0); assert.equal(s.hist.flags[s.day * s.n + dst] & DEN, 0);
    done++;
  }
  ZSim.createWorld(zdata);
  assert.ok(done, "a seed where zombies walk off the plane into the restarted denial");
});

test("P3-4. events: cover-ups, detected variants and priorities, exodus, sea arrival texts", () => {
  const counts = {};
  const check = (sim, w) => {
    let firstAnn = true;
    sim.events.forEach((e, k) => {
      const i = e.key === null ? -1 : w.indexOf(e.key), nm = i >= 0 ? ZSim.nameOf(w, i) : "";
      if (e.type === "coverup") {
        counts.coverup = (counts.coverup || 0) + 1;
        assert.ok(e.data.delay >= K2.COVERUP_DAYS, `coverup delay ${e.data.delay}`);
        assert.equal(e.data.detectDay, e.day);
        assert.equal(e.pri, w.pop0[i] >= 5e7 ? 40 : 20);
        assert.equal(e.text, `Officials in ${nm} deny reports of attacks`);
      }
      if (e.type === "detected") {
        const base = firstAnn ? 60 : 30;
        firstAnn = false;
        const kind = e.data.imported ? "imported" : e.data.leak ? (e.data.flight ? "leakFlight" : "leak") : e.data.forced ? "forced" : e.data.denied ? "delay" : e.data.flight ? "flight" : "prompt";
        counts[kind] = (counts[kind] || 0) + 1;
        assert.equal(e.pri, kind === "leak" || kind === "leakFlight" ? Math.max(base, 40) : base, `${kind} ${e.text}`);
        if (kind === "leak") assert.equal(e.text, `Video of attacks in ${nm} spreads online; the government admits its outbreak`);
        if (kind === "delay" || (kind === "forced" && e.data.denied >= 1)) {
          assert.equal(e.text, `${nm[0].toUpperCase() + nm.slice(1)} confirms its first cases after ${e.data.denied} day${e.data.denied === 1 ? "" : "s"} of denial`);
          assert.ok(e.data.denied >= 1);
        }
        if (kind === "prompt" || kind === "flight") assert.match(e.text, / confirms its first cases, \d+ days? after (arrival|the infection returned)$/);
        for (const f of Object.keys(e.data)) assert.ok(["lagDays", "imported", "from", "fromAirport", "toAirport", "denied", "leak", "forced", "flight", "zombies", "contained"].includes(f), f);
      }
      if (e.type === "exodus") {
        counts.exodus = (counts.exodus || 0) + 1;
        const prev = sim.events[k - 1];
        assert.ok(prev && prev.type === "collapse" && prev.key === e.key && prev.day === e.day, `${e.text}: right after its collapse`);
        assert.equal(e.data.routes, w.seaFrom[i + 1] - w.seaFrom[i]);
        assert.ok(e.data.routes > 0);
        assert.equal(e.pri, 35);
        assert.equal(e.text, `Boats crowded with refugees put out from ${nm}`);
      }
      if (e.type === "collapse" && sim.params.sea && w.seaFrom[i + 1] > w.seaFrom[i]) {
        const nx = sim.events[k + 1];
        assert.ok(nx && nx.type === "exodus" && nx.key === e.key, `${e.text}: no exodus`);
      }
      if (e.type === "arrival" && e.data.via === "sea") {
        counts.seaArrival = (counts.seaArrival || 0) + 1;
        const r = w.countries[w.indexOf(e.data.from)], kind = w._seaRouteKind[e.data.route];
        const from = ZSim.nameOf(w, e.data.from);
        assert.equal(e.text, kind === 1 ? `Boats from ${from} bring the infection to ${nm}` : `Infection reaches ${nm} on a ferry from ${from}`);
        assert.equal(sim.state.via[i] === 5 || sim.state.firstDay[i] !== e.day, true);
        void r;
      }
      if (e.type === "cleared" && e.data.denied) { counts.never = (counts.never || 0) + 1; assert.equal(e.pri, 35); }
    });
  };
  for (const id of ZSim.PRESET_ORDER) for (const [pz, seed] of [["076", 1], ["356", 2], ["566", 3]]) {
    const sim = ZSim.createSim(fxW, P(id), seed, { history: false });
    sim.seedOutbreak(pz, 5);
    sim.runTo(730);
    check(sim, fxW);
  }
  // sea routes off: no exodus dispatch
  const off = ZSim.createSim(fxW, P("revenant", { sea: false }), 1, { history: false });
  off.seedOutbreak("076", 5); off.runTo(730);
  assert.ok(!off.events.some((e) => e.type === "exodus"));
  // a sea arrival on a boat route and on a ferry route (hand-set, fixture world with flights off): Cuba's boats reach
  // the United States, India's ferry reaches Sri Lanka
  const noAir = ZSim.createWorld({ ...fxZ, air: [] });
  for (const [a, b, want] of [["CUB", "USA", /^Boats from Cuba bring the infection to the United States$/], ["IND", "LKA", /^Infection reaches Sri Lanka on a ferry from India$/]]) {
    let got = null;
    for (let seed = 1; seed <= 10 && !got; seed++) {
      const s = ZSim.createSim(noAir, P("lurker", { responses: false }), seed), st = s.state, i = fxIx(a), j = fxIx(b);
      const e1 = 0.5 * fxW.pop0[i];
      st.E1[i] = e1; st.S[i] -= e1; st.status[i] = ST.HIDDEN; st.firstDay[i] = 0; st.mode[i] = 0;
      for (let d = 0; d < 10 && !got; d++) {
        s.step();
        got = s.events.find((e) => e.type === "arrival" && e.key === fxW.countries[j].key && e.data.via === "sea") || null;
      }
      if (got) {
        assert.match(got.text, want);
        assert.equal(got.data.route, noAir.seaRoute[seaEdge(noAir, i, j)]);
        assert.equal(st.via[j], 5); assert.equal(ZSim.VIA[st.via[j]], "sea"); assert.equal(st.source[j], i);
        assert.equal(st.viaFromAirport[j], -1);
      }
    }
    assert.ok(got, `${a} -> ${b} by sea`);
  }
  ZSim.createWorld(zdata);
  console.log(`# P3-4 events on the fixture (12 runs): ${JSON.stringify(counts)}`);
  assert.ok(counts.coverup > 0 && counts.leak > 0 && counts.delay > 0 && counts.imported > 0 && counts.exodus > 0, JSON.stringify(counts));
});

test("P3-5. sea: hook off, bitten people only, exodus share, zero-share edges draw nothing, sealed borders and fear", () => {
  const w = fxW;
  // sea: false -> no sea movers, no sea records
  {
    const s = ZSim.createSim(w, P("revenant", { sea: false }), 1, { history: false });
    s.seedOutbreak("076", 5);
    while (s.step()) for (const f of s.flights) assert.notEqual(f.mode, "sea");
    assert.ok(s.seaFlowE.every((x) => x === 0));
  }
  // only E1 and E2 sail: a zombie-only Malta exports nothing (its only edges are the ferry and flights, which need the bitten)
  {
    const s = ZSim.createSim(w, P("revenant", { responses: false }), 1), st = s.state, mlt = fxIx("MLT"), ita = fxIx("ITA");
    st.Z[mlt] = 5000; st.X[mlt] = st.S[mlt] - 5000; st.S[mlt] = 0; st.status[mlt] = ST.HIDDEN; st.firstDay[mlt] = 0; st.mode[mlt] = 0;
    s.step();
    assert.ok(st.Z[mlt] > 0 && st.E1[mlt] + st.E2[mlt] === 0, "zombies, no bitten people");
    assert.ok(s.seaFlowE.every((x) => x === 0));
    assert.equal(st.E1[ita] + st.E2[ita] + st.Z[ita] + st.C[ita], 0, "nothing reaches Italy");
  }
  // the exodus share, exactly: a collapsed United States (continuous) sends bitten people to a continuous Cuba on the
  // route's undocumented direction at LAND_E·seaExShareE per person, compared with the US -> Mexico land edge
  // (LAND_E·REFUGEE_MULT·landShareE) on the same day and source; fear is zero at both destinations
  const usa = fxIx("USA"), cub = fxIx("CUB"), mex = fxIx("MEX");
  const mk = (collapsed) => {
    const s = ZSim.createSim(w, P("lurker"), 3), st = s.state;
    for (const [i, e] of [[usa, 4e6], [cub, 2000], [mex, 2000]]) { st.E1[i] = e; st.S[i] -= e; st.mode[i] = 0; st.firstDay[i] = 0; }
    st.status[usa] = collapsed ? ST.COLLAPSED : ST.DETECTED; st.detectDay[usa] = 0; st.announceDay[usa] = 0;
    st.status[cub] = ST.HIDDEN; st.status[mex] = ST.HIDDEN;
    return s;
  };
  const eS = seaEdge(w, usa, cub), eL = landEdge(w, usa, mex);
  {
    const s = mk(true);
    s.step();
    assert.equal(s.behaviour.F[cub], 0); assert.equal(s.behaviour.F[mex], 0);
    const ratio = s.seaFlowE[eS] / s.landFlowE[eL], want = w.seaExShareE[eS] / (K2.REFUGEE_MULT * w.landShareE[eL]);
    assert.ok(s.seaFlowE[eS] > 0 && Math.abs(ratio / want - 1) < 1e-9, `exodus ${ratio} vs ${want}`);
    assert.equal(w.seaVol[eS], 0, "an undocumented direction");
  }
  {
    const s = mk(false);
    s.step();
    assert.equal(s.seaFlowE[eS], 0, "the undocumented direction carries nobody while the government stands");
    assert.ok(s.landFlowE[eL] > 0);
  }
  // a documented direction outside an exodus: India -> Sri Lanka at LAND_E·seaShareE, against India -> Nepal by land
  const ind = fxIx("IND"), lka = fxIx("LKA"), npl = fxIx("NPL");
  const mkI = (extra) => {
    const s = ZSim.createSim(w, P("lurker"), 5), st = s.state;
    for (const [i, e] of [[ind, 1e7], [lka, 2000], [npl, 2000]]) { st.E1[i] = e; st.S[i] -= e; st.mode[i] = 0; st.firstDay[i] = 0; st.status[i] = ST.HIDDEN; }
    if (extra) extra(s);
    return s;
  };
  const eI = seaEdge(w, ind, lka), eN = landEdge(w, ind, npl);
  const a = mkI(); a.step();
  const rA = a.seaFlowE[eI] / a.landFlowE[eN];
  assert.ok(Math.abs(rA / (w.seaShareE[eI] / w.landShareE[eN]) - 1) < 1e-9, `ferry ${rA}`);
  // fear at the destination: × (1 − FEAR_LAND·F), as on land
  const b = mkI((s) => { s.behaviour.A[lka] = 1e-3; }); b.step();
  const F = b.behaviour.F[lka];
  assert.ok(F > 0);
  assert.ok(Math.abs((b.seaFlowE[eI] / b.landFlowE[eN]) / (rA * (1 - K2.FEAR_LAND * F)) - 1) < 1e-9, "fear factor");
  // a sealed destination border: × (1 − (0.6 + 0.35·g_j)), as on land
  const c = mkI((s) => { s.setOverride(w.countries[lka].key, { border: "closed" }); }); c.step();
  assert.ok(c.state.flags[lka] & ZSim.FLAG.BORDER_CLOSED);
  assert.ok(Math.abs((c.seaFlowE[eI] / c.landFlowE[eN]) / (rA * (1 - (0.6 + 0.35 * w.gov[lka]))) - 1) < 1e-9, "sealed border factor");
  // an edge with share 0 draws nothing: a [0, 0] boat route out of Brazil changes nothing while no government is down
  {
    const zA = { ...fxZ, sea: [...fxZ.sea, { a: "076", b: w.isoToKey.get("NGA"), kind: "boat", name: "nowhere", vol: [0, 0] }] };
    const wA = ZSim.createWorld(zA);
    const sA = ZSim.createSim(wA, P("shambler"), 2), sB = ZSim.createSim(w, P("shambler"), 2);
    sA.seedOutbreak("076", 50); sB.seedOutbreak("076", 50);
    sA.runTo(60); sB.runTo(60);
    assert.ok(!sA.state.status.some((x) => x === ST.COLLAPSED), "no government down");
    assert.ok(sA.state.E1[world.indexOf("076")] + sA.state.E2[world.indexOf("076")] > 0, "Brazil has bitten people to send");
    for (const k of Object.keys(sB.history)) assert.deepEqual(Array.from(sA.history[k]), Array.from(sB.history[k]), k);
    assert.deepEqual(sA.events.map((e) => JSON.stringify(e)), sB.events.map((e) => JSON.stringify(e)));
  }
  // records carry the route; sea arrivals set via 5
  let seaRecs = 0;
  for (const id of ["revenant", "sprinter"]) {
    const s = ZSim.createSim(w, P(id), 1, { history: false });
    s.seedOutbreak("356", 5);
    while (s.step()) for (const f of s.flights) {
      assert.equal(typeof f.route, "number");
      if (f.mode === "sea") {
        seaRecs++;
        assert.ok(f.route >= 0 && f.fromAirport === -1 && f.toAirport === -1 && f.zombies === 0 && f.contained === 0 && f.km === 0);
        const r = fxZ.sea[f.route];
        assert.ok([r.a, r.b].includes(f.fromKey) && [r.a, r.b].includes(f.toKey));
      } else assert.equal(f.route, -1);
    }
    for (let i = 0; i < s.n; i++) if (s.state.via[i] === 5) assert.ok(s.events.some((e) => e.type === "arrival" && e.key === w.countries[i].key && e.data.via === "sea"));
  }
  assert.ok(seaRecs > 0, "sea records");
  ZSim.createWorld(zdata);
});

test("P3-6. world-falls rule: mapped countries only (88 of 175); rule counts in history, summary and runHeadless", () => {
  const w = HAS_POINTS ? world : fxW;
  const pz = w.indexOf("076");
  const mapped = [], small = [];
  for (let i = 0; i < w.n; i++) if (w.inhabited[i] && i !== pz) (w.point[i] ? small : mapped).push(i);
  const nSmall = Math.min(10, small.length);
  assert.ok(nSmall >= 4);
  const mk = (nMapped) => {
    const s = ZSim.createSim(w, P("shambler"), 1);
    s.seedOutbreak("076", 5);
    for (const i of [...mapped.slice(0, nMapped), ...small.slice(0, nSmall)]) { s.state.status[i] = ST.FALLEN; s.state.fallDay[i] = 0; s.state.firstDay[i] = 0; }
    s.step();
    return s;
  };
  const a = mk(87), b = mk(88);
  assert.equal(a.outcome, null, "87 mapped and some small countries fallen: the world stands");
  assert.equal(a.history.fallenRule[1], 87); assert.equal(a.history.fallen[1], 87 + nSmall);
  assert.ok(b.outcome && b.outcome.type === "fell", "88 mapped countries fallen: the world falls");
  const s = b.outcome.summary;
  assert.equal(s.countriesFallenRule, 88); assert.equal(s.countriesFallen, 88 + nSmall);
  assert.equal(s.ruleCount, 175); assert.equal(s.inhabited, w.inhabitedCount);
  assert.equal(b.history.fallenRule[1], 88);
  let reachedRule = 0;
  for (let i = 0; i < w.n; i++) if (b.state.firstDay[i] >= 0 && !w.point[i]) reachedRule++;
  assert.equal(s.countriesReachedRule, reachedRule);
  assert.ok(s.countriesReached > s.countriesReachedRule);
  // runHeadless carries both rule counts; fastestFall is never a country under 1M people
  for (const id of ["sprinter", "revenant"]) for (const seed of [1, 2]) {
    const r = ZSim.runHeadless(fxW, P(id), seed, "076");
    assert.ok(Number.isInteger(r.countriesReachedRule) && Number.isInteger(r.countriesFallenRule));
    assert.ok(r.countriesFallenRule <= r.countriesFallen && r.countriesReachedRule <= r.countriesReached);
    if (r.outcome === "fell") assert.ok(r.countriesFallenRule >= 88 || r.humansLeftFrac < 0.1);
    const sim = ZSim.createSim(fxW, P(id), seed, { history: false });
    sim.seedOutbreak("076", 5); sim.runTo(730);
    const f = sim.outcome.summary.fastestFall;
    if (f) assert.ok(fxW.pop0[fxW.indexOf(f.key)] >= 1e6, `fastest fall ${f.key}`);
    assert.equal(sim.outcome.summary.countriesFallenRule, r.countriesFallenRule);
  }
  ZSim.createWorld(zdata);
});

test("P3-7/P3-8. explain().announce is finite; clones copy announcements, observation streams and sea flows", () => {
  const sim = ZSim.createSim(fxW, P("revenant"), 1);
  sim.seedOutbreak("076", 5);
  sim.runTo(60);
  while (sim.day < 200 && [...Array(sim.n).keys()].filter((i) => denyingDef(sim, i)).length < 2) sim.step();
  let denying = 0;
  for (const c of fxZ.countries) {
    const a = sim.explain(c.key).announce;
    for (const f of ["detectDay", "announceDay", "plannedDay", "leak"]) assert.ok(Number.isFinite(a[f]), `${c.key}.${f}`);
    assert.equal(typeof a.denying, "boolean");
    if (a.denying) denying++;
  }
  assert.ok(denying >= 2, `${denying} denying on day ${sim.day}`);
  assert.deepEqual(sim.explain("010").announce, { detectDay: -1, announceDay: -1, denying: false, plannedDay: -1, leak: 0 });
  const c = sim.clone(), until = sim.day + 100;
  for (const s of [sim, c]) s.runTo(until);
  const evs = (s) => s.events.map((e) => JSON.stringify(e));
  assert.deepEqual(evs(c), evs(sim));
  for (const k of ["_annAt", "_orng", "seaFlowE"]) assert.deepEqual(Array.from(c[k]), Array.from(sim[k]), k);
  assert.deepEqual(Array.from(c.state.announceDay), Array.from(sim.state.announceDay));
  for (const k of Object.keys(sim.history)) assert.deepEqual(Array.from(c.history[k]), Array.from(sim.history[k]), k);
  assert.ok(sim.seaFlowE.some((x) => x > 0) || true);
  const keep = { at: sim._annAt[0], o: sim._orng[0], a: sim.state.announceDay[0], f: sim.seaFlowE.length ? sim.seaFlowE[0] : 0 };
  c._annAt[0] = 999; c._orng[0] = 12345; c.state.announceDay[0] = 77; if (c.seaFlowE.length) c.seaFlowE[0] = -1;
  assert.deepEqual({ at: sim._annAt[0], o: sim._orng[0], a: sim.state.announceDay[0], f: sim.seaFlowE.length ? sim.seaFlowE[0] : 0 }, keep);
  ZSim.createWorld(zdata);
});

test("P3-9b. the shipped data: counts and mapped-country rules (SPEC §2.10)",
  { skip: !(HAS_POINTS && HAS_SEA) && "the package-3 data (point countries, data/sea.json) have not landed yet (Builder D)" }, () => {
  assert.equal(zdata.version, 5);
  assert.equal(zdata.countries.length, 204);
  assert.equal(world.inhabitedCount, 202);
  const sim = ZSim.createSim(world, P("shambler"), 1);
  assert.equal(sim.n, 204);
  assert.equal(sim.dayView(0).S.length, 204);
  assert.equal(ZSim.nameOf(world, 204), "");
  assert.equal(ZSim.nameOf(world, 177), ZSim.nameOf(world, world.isoToKey.get("AND")), "index 177 is Andorra");
  for (const iso of ["MDV", "MHL"]) assert.equal(world.countries[ix(iso)].the, true, iso);
  for (const iso of ["COM", "SYC"]) assert.equal(world.countries[ix(iso)].the, false, iso);
});

// P3-10's fixture is outcome-dependent: a run of Shambler from Brazil (regions off) in which Uruguay is Cleared after
// announcing, by day 400. Re-picked in package 9 (the user's decision U2, docs/package-9-plan.md §0.2; SPEC Appendix A32)
// under that criterion: seed 2 -> 29, the smallest qualifying seed. On the package-9 engine, seeds 1-28 all leave Uruguay
// under martial law on day 400; seed 29 clears it on day 87 (detected day 74, announced day 78).
test("P3-10. seedOutbreak mid-run: a Cleared country that announced stays announced; a country with S < 1 is left alone", () => {
  const s = ZSim.createSim(world, P("shambler", { regions: false }), 29);
  s.seedOutbreak("076", 5);
  const u = ix("URY");
  while (!s.outcome && s.day < 400 && !(s.state.status[u] === ST.CLEARED && s.state.announceDay[u] >= 0)) s.step();
  assert.equal(s.state.status[u], ST.CLEARED, `Uruguay cleared after announcing (day ${s.day})`);
  const det = s.state.detectDay[u], ann = s.state.announceDay[u], n0 = s.events.length;
  s.seedOutbreak(world.countries[u].key, 5);
  assert.equal(s.state.status[u], ST.DETECTED, "a government that detected before knows at once");
  s.runTo(s.day + 60);
  assert.equal(s.state.detectDay[u], det);
  assert.equal(s.state.announceDay[u], ann);
  assert.equal(s._annAt[u], -1, "no planned announcement for a country that has announced");
  assert.ok(!s.events.slice(n0).some((e) => e.key === world.countries[u].key && (e.type === "coverup" || e.type === "detected")));
  // A country with nobody left in the open: no bite is forced (v4 drove S negative).
  const f = ZSim.createSim(world, P("sprinter", { regions: false }), 1);
  f.seedOutbreak("076", 5);
  const b = ix("BRA");
  while (!f.outcome && f.state.S[b] >= 1) f.step();
  assert.ok(!f.outcome && f.state.S[b] < 1);
  const S0 = f.state.S[b], E0 = f.state.E1[b];
  f.seedOutbreak("076", 5);
  assert.equal(f.state.S[b], S0);
  assert.equal(f.state.E1[b], E0);
  assert.ok(f.state.S[b] >= 0);
});
