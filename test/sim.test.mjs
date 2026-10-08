// SPEC §7: src/sim.js
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "../tools/zdata.mjs";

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
  if (sim.hist) for (const k of Object.keys(sim.hist).sort()) h.update(Buffer.from(sim.hist[k].buffer));
  h.update(JSON.stringify(sim.events));
  return h.digest("hex");
}

// ------------------------------------------------------------------ 1. API shape
test("1. API shape: static members", () => {
  assert.equal(ZSim.VERSION, "2");
  assert.deepEqual({ ...ZSim.STATUS }, { CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6, UNINHABITED: 7 });
  assert.deepEqual([...ZSim.STATUS_LABEL], ["Untouched", "Undetected", "Outbreak", "Martial law", "Collapsed", "Fallen", "Cleared", "Uninhabited"]);
  assert.deepEqual({ ...ZSim.FLAG }, { AIR_CLOSED: 1, BORDER_CLOSED: 2, AIR_FORCED: 4, BORDER_FORCED: 8 });
  assert.deepEqual([...ZSim.VIA], ["none", "origin", "air", "land", "link"]);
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
    assert.deepEqual(back, scn);
  }
  // all 177 iso3 values are unique, including CYN, SOL, XKX
  const isos = new Set(zdata.countries.map((c) => c.iso3));
  assert.equal(isos.size, 177);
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

test("createWorld validates and precomputes", () => {
  assert.equal(world.n, 177);
  assert.equal(world.inhabitedCount, 175);
  assert.equal(world.indexOf("076"), zdata.countries.findIndex((c) => c.key === "076"));
  assert.equal(world.indexOf("nope"), -1);
  assert.equal(world.airFrom.length, 178);
  assert.equal(world.airFrom[177], world.airTo.length);
  assert.ok(!("air" in zdata), "the air network is built by createWorld");
  assert.equal(world.top5Air.length, 177 * 5);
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
      medReached: median(rs.map((r) => r.countriesReached)) };
  }
  console.log("# calibration", JSON.stringify(res));
  assert.ok(res.shambler.contained >= 0.10, `Shambler contained ${res.shambler.contained}`);
  assert.ok(res.shambler.fell <= 0.10, `Shambler fell ${res.shambler.fell}`);
  assert.ok(res.shambler.medHumansNonContained >= 0.65, `Shambler humans ${res.shambler.medHumansNonContained}`);
  assert.ok(res.sprinter.fell >= 0.60, `Sprinter fell ${res.sprinter.fell}`);
  assert.ok(res.sprinter.medFellDay <= 220, `Sprinter fell day ${res.sprinter.medFellDay}`);
  assert.ok(res.lurker.medReached >= 120, `Lurker reached ${res.lurker.medReached}`);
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
test("8. levers matter: military, surveillance, travel policy", () => {
  const runs = (extra) => { const rs = []; for (let seed = 1; seed <= 6; seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, "076")); return rs; };
  const hl = (rs) => mean(rs.map((r) => r.humansLeftFrac));
  const cont = (rs) => rs.filter((r) => r.outcome === "contained").length;
  const m05 = runs({ military: 0.5 }), m2 = runs({ military: 2 });
  const s025 = runs({ surveillance: 0.25 }), s4 = runs({ surveillance: 4 });
  const t0 = runs({ travelPolicy: 0 }), t3 = runs({ travelPolicy: 3 });
  console.log(`# levers military ${hl(m05).toFixed(3)} -> ${hl(m2).toFixed(3)}; surveillance contained ${cont(s025)} -> ${cont(s4)}; travel ${hl(t0).toFixed(3)} -> ${hl(t3).toFixed(3)}`);
  assert.ok(hl(m2) - hl(m05) >= 0.15, `military ${hl(m05)} -> ${hl(m2)}`);
  assert.ok(cont(s4) >= cont(s025), `surveillance ${cont(s025)} -> ${cont(s4)}`);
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
      if (typeof v === "object" && v !== null) checkFinite(v, `${path}.${k}`);
      else if (typeof v !== "boolean") assert.ok(Number.isFinite(v), `${path}.${k} = ${v}`);
    }
  };
  const sim = run(P("shambler"), 2, "076");
  sim.runTo(60);
  for (const c of zdata.countries) checkFinite(sim.explain(c.key), c.key);
  const x = sim.explain("076");
  for (const f of ["key", "day", "status", "T", "humansLeftFrac", "openFrac", "beta", "alpha", "isolation", "capture", "decay", "readiness", "resp", "Rt",
    "attrs", "hiding", "fear", "cordon"])
    assert.ok(f in x, f);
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
  assert.equal(sim.n, 177);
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
  assert.equal(v.S.length, 177);
  const ch = sim.countryHistory("076");
  assert.equal(ch.S.length, 41);
  assert.equal(ch.Z[20], v.Z[world.indexOf("076")]);
  for (const f of sim.flights) {
    assert.equal(f.day, 40);
    for (const k of ["from", "to", "fromKey", "toKey", "fromAirport", "toAirport", "mode", "count", "seeded"]) assert.ok(k in f, k);
    assert.ok(["air", "land", "link"].includes(f.mode));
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
    "hidden", "humansOpen"])
    assert.ok(k in s, k);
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
  assert.equal(ZSim.nameOf(world, 177), "");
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
  const seen = { start: 0, mid: 0, modifier: 0 };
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
        else problems.push(`${tag} "${name}" without its article: ${t}`);
      }
    }
  };
  // Patient zeros whose names take the article, plus Brazil; every preset; overrides on article-taking countries.
  const PZ = ["840", "528", "608", "826", "180", "076"];
  for (const id of ZSim.PRESET_ORDER) for (const pz of PZ) for (let seed = 1; seed <= 2; seed++) {
    const sim = run(P(id), seed, pz, { history: false });
    sim.runTo(10);
    sim.setOverride("840", { air: "closed" });
    sim.setOverride("528", { border: "closed" });
    sim.runTo(sim.params.maxDays);
    for (const e of sim.events) check(e, `${id} ${pz}/${seed}`);
  }
  console.log(`# articles: ${seen.start} sentence-initial, ${seen.mid} mid-sentence, ${seen.modifier} border modifiers`);
  assert.deepEqual(problems.slice(0, 20), []);
  assert.ok(seen.start > 50 && seen.mid > 50 && seen.modifier > 0, JSON.stringify(seen));
});

test("closure dispatches only for countries with something to close", () => {
  // An island's border flag still turns on (martial law seals it), but "X seals its borders" would
  // describe nothing: no dispatch without land borders or links, as with no flights to ground.
  let islandsSealed = 0, sealed = 0;
  for (const pz of ["076", "392", "036"]) for (let seed = 1; seed <= 3; seed++) {
    const sim = run(P("sprinter", { travelPolicy: 3 }), seed, pz, { history: false });
    sim.runTo(200);
    for (const e of sim.events) {
      const i = world.indexOf(e.key);
      if (e.type === "borderClosed") { sealed++; assert.ok(world.landFrom[i + 1] > world.landFrom[i], `${e.text}: no land borders or links`); }
      if (e.type === "airClosed") assert.ok(world.airFrom[i + 1] > world.airFrom[i], `${e.text}: no air routes`);
    }
    for (let i = 0; i < world.n; i++) if (world.inhabited[i] && world.landFrom[i + 1] === world.landFrom[i] && (sim.state.flags[i] & ZSim.FLAG.BORDER_CLOSED)) islandsSealed++;
  }
  assert.ok(sealed > 50, `${sealed} seal dispatches`);
  assert.ok(islandsSealed > 0, "some island's border flag is on (the flag is unchanged; only its dispatch is skipped)");
});

// ------------------------------------------------------------------ 12. Performance
test("12. performance: 730 days with full history < 1000 ms; runHeadless < 200 ms", () => {
  const times = {};
  for (const id of ZSim.PRESET_ORDER) {
    const t0 = performance.now();
    const sim = ZSim.createSim(world, P(id), 1);
    sim.seedOutbreak("076", 5);
    sim.step(730);
    const t = performance.now() - t0;
    const t1 = performance.now();
    ZSim.runHeadless(world, P(id), 1, "076");
    const th = performance.now() - t1;
    times[id] = { full: +t.toFixed(1), headless: +th.toFixed(1), days: sim.day };
    assert.ok(t < 1000, `${id} full run ${t} ms`);
    assert.ok(th < 200, `${id} headless ${th} ms`);
  }
  console.log("# perf ms (target < 250)", JSON.stringify(times));
});

// ------------------------------------------------------------------ 13. Demo
// DEMO is re-picked by tools/pick-demo.mjs whenever the engine changes (seed 441 since realism package 2; it was 401 after
// realism package 1 and 483 before it, which on the package-1 engine reaches only South America by day 20). The
// preferred fall window is days 100-130.
test("13. DEMO meets the first-frame criteria", () => {
  const D = ZSim.DEMO;
  const sim = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[D.preset].params }, D.seed);
  sim.seedOutbreak(D.patientZero, D.seedCount);
  const t0 = performance.now();
  sim.runTo(D.startDay);
  const dt = performance.now() - t0;
  assert.equal(sim.day, D.startDay);
  const regions = new Set();
  let reached = 0, detected = 0;
  for (let i = 0; i < sim.n; i++) {
    if (sim.state.firstDay[i] >= 0) { reached++; regions.add(world.countries[i].region); }
    if (sim.state.detectDay[i] >= 0) detected++;
  }
  assert.ok(reached >= 8 && reached <= 16, `reached ${reached}`);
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
  console.log(`# demo seed ${D.seed} startDay ${D.startDay}: ${reached} reached, ${regions.size} regions, ${detected} detected, ` +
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
  // in most runs once the closed-border list is removed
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
  // China overland in at most 2 of 16 runs; China is still reached overland, through Myanmar.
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
  assert.ok(closed <= 2, `KOR -> PRK overland ${closed}/16`);
  assert.ok(open >= 10, `without the closed list ${open}/16`);
  assert.ok(hk <= 2 && hany >= 12, `flights off: IND -> CHN overland ${hk}/16, China reached overland ${hany}/16`);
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
            assert.equal(st.status[prt], f.count > f.zombies ? ZSim.STATUS.HIDDEN : ZSim.STATUS.CLEAN, "contained zombies infect no one");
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
    const sim = run(P("shambler", { travelPolicy: 3 }), seed, "076");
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
    laxStart.push(ZSim.runHeadless(world, P("shambler", { travelPolicy: 0 }), seed, "076").humansLeftFrac);
  }
  console.log(`# ENG-1 humans left: Fortress->Lax at alert+1 ${mean(lax).toFixed(3)}, stay Fortress ${mean(stay).toFixed(3)}, Lax from start ${mean(laxStart).toFixed(3)}`);
  assert.ok(Math.abs(mean(lax) - mean(laxStart)) < Math.abs(mean(lax) - mean(stay)), "the switch behaves like Lax, not like Fortress");

  // Fortress -> Measured: closures whose trigger still holds (own detection) keep their original date.
  const sim = run(P("shambler", { travelPolicy: 3 }), 1, "076");
  stepToAlertPlus1(sim);
  const d0 = sim.day, before = Int16Array.from(sim._airAt);
  sim.setParams({ travelPolicy: 1 });
  sim.step();
  let kept = 0;
  for (let i = 0; i < sim.n; i++) {
    if (!(before[i] > d0)) continue;
    const s = sim.state.status[i];
    const own = s === ZSim.STATUS.DETECTED || s === ZSim.STATUS.LOCKDOWN || s === ZSim.STATUS.COLLAPSED;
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
          assert.ok(!cleared[i] || hot[i], `${id}/${seed} ${e.text} on day ${e.day} without Z/P > LOCK_Z since clearing`);
          if (firstLock[i] < 0) firstLock[i] = e.day;
        }
        if (e.type === "rebuilt" && firstLock[i] < 0) firstLock[i] = e.day;
      }
      for (let i = 0; i < n; i++) {
        const M = st.E1[i] + st.E2[i] + st.Z[i] + st.C[i], H = st.S[i] + st.E1[i] + st.E2[i] + st.Z[i];
        zero[i] = M === 0 ? zero[i] + 1 : 0;
        if (H > 0 && st.Z[i] / H > LOCK_Z) hot[i] = 1;
      }
    }
    for (let i = 0; i < n; i++) if (firstLock[i] >= 0) assert.equal(st.lockDay[i], firstLock[i], `${id}/${seed} lockDay of ${world.countries[i].key}`);
  }
  // The flip-flop is gone: Canada no longer cycles dozens of times (it did 28 before hysteresis).
  const sim = run(P("shambler"), 1, "076", { history: false });
  sim.runTo(730);
  const can = sim.events.filter((e) => e.key === "124" && (e.type === "cleared" || e.type === "reinfected")).length;
  assert.ok(can <= 12, `Canada cleared/reinfected ${can} times`);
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
  const sim = run(P("shambler"), 1, "076", { history: false });
  sim.runTo(730);
  const arr = new Map(), fizzled = new Set();
  let returned = 0;
  for (const e of sim.events) {
    if (e.type === "outbreak" || e.type === "arrival" || e.type === "reinfected") arr.set(e.key, e.day);
    if (e.type === "fizzled") fizzled.add(e.key);
    if (e.type === "detected") {
      assert.equal(e.data.lagDays, e.day - arr.get(e.key), e.text);
      assert.equal(/after the infection returned$/.test(e.text), fizzled.has(e.key), e.text);
      if (fizzled.has(e.key)) returned++;
    }
  }
  assert.ok(returned >= 1, "at least one detection after a fizzle");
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

// ------------------------------------------------------------------ realism package 2 (SPEC §10.10, engine tests P2-1..P2-9)
const K2 = ZSim.CONSTANTS, ST = ZSim.STATUS;
const ix = (iso) => world.indexOf(world.isoToKey.get(iso));
const landEdge = (w, a, b) => { for (let e = w.landFrom[a]; e < w.landFrom[a + 1]; e++) if (w.landTo[e] === b) return e; return -1; };
const firstContainedIceland = () => {
  let s = 1;
  while (s < 20 && ZSim.runHeadless(world, P("shambler"), s, "352", { maxDays: 200 }).outcome !== "contained") s++;
  return s;
};

test("P2-1. API: VERSION 2, new constants, cordons in PARAM_META, Z2 codes written, Z1 codes still read", () => {
  assert.equal(ZSim.VERSION, "2");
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
  assert.deepEqual(ZSim.decode("Z1-BRA-K3J9Q-7556225324512"), { patientZero: "076", seed: parseInt("K3J9Q", 36), params: old });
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
    const s = ZSim.createSim(world, P("shambler", { travel }), 1);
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

test("P2-2. hiding: FALLEN on the first day fewer than 1 in 10 are left in the open; the tail; explain and views", () => {
  const sim = run(P("sprinter"), 1, "076");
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
  // the survivor tail: Sprinter from Brazil kept running to day 730 leaves Brazil 1-5% of its people (v3: 0.001%)
  const shares = [];
  for (let seed = 1; seed <= 3; seed++) {
    const s = run(P("sprinter", { runOn: true }), seed, "076", { history: false });
    s.runTo(730);
    shares.push((s.state.S[bra] + s.state.E1[bra] + s.state.E2[bra] + s.state.R[bra]) / world.pop0[bra]);
  }
  console.log(`# P2-2 tail: Brazil keeps ${shares.map((x) => (100 * x).toFixed(2) + "%").join(", ")} of its people at day 730 (Sprinter, seeds 1-3)`);
  for (const x of shares) assert.ok(x >= 0.01 && x <= 0.05, `Brazil at day 730: ${x}`);
});

test("P2-3. encounters divide by Pd = max(P, DENS_FLOOR·pop0) (density floor isolated from hiding)", () => {
  const bra = world.indexOf("076"), p0 = world.pop0[bra], q = world.q[bra];
  for (const [sFrac, density, floored] of [[0.0998, 3, true], [0.5, 1, false]]) {
    const sim = ZSim.createSim(world, P("shambler", { travel: false, substeps: 1 }), 1);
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
          const want = lvl === 2 || sim._lockAt[i] >= 0 ? full : 0;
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
  const w = ZSim.createWorld({ ...zdata, borders });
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
    sumBase += sh(e) * w.pop0[i]; sumZ += w.landShareZ[e] * w.pop0[i];
  }
  assert.ok(Math.abs(sumZ - sumBase) <= 1e-9 * sumBase, "total zombie coupling unchanged");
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

  // fallbacks (SPEC §10.4.6)
  // no data pairs at all: proxyK 1
  const noVol = borders.map(({ vol, ...p }) => p);
  const w1 = ZSim.createWorld({ ...zdata, borders: noVol });
  assert.equal(w1.proxyK, 1);
  assert.equal(w1.landShareE[E("MEX", "USA")], w1.landShare[E("MEX", "USA")]);
  // a pair missing from the border list: floor on both sides (package 1), normal, LZ = 1
  const k = find(borders, "BRA", "PRY"), missing = borders.filter((_, j) => j !== k);
  const w2 = ZSim.createWorld({ ...zdata, borders: missing }), m2 = E("BRA", "PRY");
  const floorB = Math.min(w2.pop0[ix("PRY")], w2.borderScale * K2.BORDER_POP_FLOOR);
  assert.ok(Math.abs(w2.landShare[m2] * w2.pop0[ix("BRA")] - Math.min(floorB, w2.borderScale * K2.BORDER_POP_FLOOR)) < 1e-6);
  assert.equal(w2.landClass[m2], 0);
  assert.equal(w2.landShareE[m2], w2.landShare[m2] * w2.landMult[m2]);
  assert.ok(Math.abs(w2.landShareZ[m2] - w2.landShare[m2] * w2.zLenNorm) <= 1e-15 * w2.landShareZ[m2]);
  // ZDATA without any of the new fields: exactly package 1
  const w3 = ZSim.createWorld({ ...zdata, borders: strip });
  assert.equal(w3.proxyK, 1); assert.equal(w3.zLenNorm, 1);
  for (let e = 0; e < w3.landTo.length; e++) {
    assert.equal(w3.landShareE[e], w3.landShare[e] * w3.landMult[e]);
    assert.equal(w3.landShareZ[e], w3.landShare[e] * w3.landMult[e]);
    assert.equal(w3.landClass[e], !w3.landIsLink[e] && w3.landMult[e] < 1 ? 3 : 0);
  }
  // ZDATA with no border data at all: the reach-based estimate, as before
  const w4 = ZSim.createWorld({ ...zdata, borders: [], closedBorders: [] });
  for (let e = 0; e < w4.landTo.length; e++) {
    assert.equal(w4.landShareE[e], w4.landShare[e]); assert.equal(w4.landShareZ[e], w4.landShare[e]); assert.equal(w4.landClass[e], 0);
  }
  // invalid fields are refused
  assert.throws(() => ZSim.createWorld({ ...zdata, borders: borders.map((p, j) => (j === 0 ? { ...p, cls: "porous" } : p)) }), /invalid cls/);
  assert.throws(() => ZSim.createWorld({ ...zdata, borders: borders.map((p, j) => (j === 0 ? { ...p, lenKm: -5 } : p)) }), /invalid lenKm/);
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
  const cls = [0, 0, 0, 0];
  for (let e = 0; e < world.landTo.length; e++) if (!world.landIsLink[e]) cls[world.landClass[e]]++;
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
  const sim = run(P("lurker", { responses: false }), 1, "840", { history: false });
  sim.runTo(120);
  const fm = sim.landFlowE[landEdge(world, usa, mex)], fc = sim.landFlowE[landEdge(world, usa, can)];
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
  const sim = run(P("sprinter"), 1, "076");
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
