// SPEC §2.13 and §3.8 (package 6, fog of war): src/official.js, the official-figures observer ZOfficial (owner O).
// Tests P6-0 … P6-13 and P6-2b of the package-6 plan (docs/package-6-plan.md, section 9). The world is built once with buildZData.
//
// P6-0 pinned the engine for package 6 (src/sim.js byte-identical to tools/baseline-v7/sim.js); package 9 re-pointed it to
// tools/baseline-v8/ and package 11 at its freeze (docs/package-11-plan.md §4 L0f, plan section 10 step 7): src/sim.js is byte-identical
// to tools/baseline-v9/sim.js and the ZDATA hash is tools/baseline-v9/zdata.json's. It stays as a regression check; a later
// package that intends to change src/sim.js re-points or retires P6-0, with its own approval, as P5-1's header says.
//
// The invariants of plan section 4.2 are checked by tools/identity.mjs's checkObserver, against a truth record that the test
// writes at every sample from the simulation's state, independently of the observer (recLive, recFill, recJump), with I9:
// the user's decision U1 (plan section 0.2), reported cases are max(1, counted cases, reported dead), so never below the
// reported dead.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { buildZData, zdataHash } from "../tools/zdata.mjs";
import { checkObserver, diffObservers, newRec, recLive, recFill, recJump, cloneRec } from "../tools/identity.mjs";

const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const ZOfficial = require("../src/official.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");
const zdata = await buildZData({ root, quiet: true });
const world = ZSim.createWorld(zdata);
const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
const ST = ZSim.STATUS, OS = ZOfficial.OSTATUS;
const hash32 = ZSim._internal.hash32; // the test may call the engine; the observer may not
const idx = (key) => world.indexOf(key);

// ------------------------------------------------------------------ helpers
// A run watched by an observer, with the truth record: seedOutbreak, observe, then step(1) and sample() each day.
function watched(params, seed, pz, opts, count = 5) {
  const sim = ZSim.createSim(world, params, seed, opts);
  sim.seedOutbreak(pz, count);
  const obs = ZOfficial.observe(sim);
  const rec = newRec(sim);
  recLive(rec, sim, sim.day);
  return {
    sim, obs, rec,
    step() { sim.step(1); obs.sample(); recLive(rec, sim, sim.day); },
    to(day) { while (sim.day < day && !sim.outcome) this.step(); return this; },
    run() { while (!sim.outcome) this.step(); return this; },
  };
}
function checked(obs, rec, sim, label = "") {
  const r = checkObserver(ZOfficial, obs, rec, sim, label);
  assert.equal(r.violations, 0, `${r.violations} invariant violations:\n${r.msgs.join("\n")}`);
  return r;
}
// The 24 runs of P6-4: every preset × Brazil, India, Nigeria × seeds 1-2, run on to day 730 (no history), checked once.
let runs24 = null;
function theRuns() {
  if (runs24) return runs24;
  runs24 = [];
  for (const id of ZSim.PRESET_ORDER) for (const pz of ["076", "356", "566"]) for (const seed of [1, 2]) {
    const w = watched(P(id, { runOn: true, maxDays: 730 }), seed, pz, { history: false }).run();
    runs24.push({ id, pz, seed, ...w, res: checkObserver(ZOfficial, w.obs, w.rec, w.sim, `${id}/${pz}/${seed}: `) });
  }
  return runs24;
}
// The kind of report k of country i, from the log: (a) the first, (d) data of its own day, (c) on the fall day, (b).
function kindOf(obs, sim, i, k) {
  const q = i * obs._cap + k, pub = obs._logPub[q];
  if (k === 0) return "a";
  if (obs._logAsOf[q] === pub) return "d";
  if (sim.state.fallDay[i] === pub) return "c";
  return "b";
}
// A fixture simulation object (plan section 9, P6-6 and P6-7): the members of plan section 3.2 only, set by hand day by day.
function fixture(rows, { seed = 7, maxDays = 120, stealth = 0.2, surveillance = 1 } = {}) {
  const n = rows.length, f64 = () => new Float64Array(n), i16 = () => new Int16Array(n).fill(-1);
  const w = {
    n, W0: rows.reduce((s, r) => s + (r.inhabited === false ? 0 : r.pop0), 0), countries: rows.map((r) => ({ key: r.key })),
    inhabited: Uint8Array.from(rows.map((r) => (r.inhabited === false ? 0 : 1))), point: Uint8Array.from(rows.map((r) => (r.point ? 1 : 0))),
    pop0: Float64Array.from(rows.map((r) => (r.inhabited === false ? 0 : r.pop0))), health: Float64Array.from(rows.map((r) => r.health)),
    gov: Float64Array.from(rows.map((r) => r.gov)), split: new Uint8Array(n), rFirst: new Int32Array(n + 1),
  };
  const st = { S: Float64Array.from(w.pop0), E1: f64(), E2: f64(), Z: f64(), C: f64(), X: f64(), R: f64(),
    status: Uint8Array.from(rows.map((r) => (r.inhabited === false ? ST.UNINHABITED : ST.CLEAN))), flags: new Uint8Array(n),
    firstDay: i16(), detectDay: i16(), announceDay: i16(), fallDay: i16() };
  return { day: 0, seed, params: { stealth, surveillance, maxDays }, _govDown: new Uint8Array(n), outcome: null, endedAt: null, hist: null,
    world: w, state: st };
}
// Sets country i's truth on the fixture: victims V (as pop0 − S, R 0), dead C, active Z.
function setTruth(sim, i, V, dead, active) {
  const st = sim.state;
  st.S[i] = sim.world.pop0[i] - V; st.R[i] = 0; st.C[i] = dead; st.X[i] = 0; st.Z[i] = active; st.E1[i] = 0; st.E2[i] = 0;
}
const sha = (p) => createHash("sha256").update(readFileSync(resolve(root, p))).digest("hex");
// A digest of an object graph: typed arrays by bytes, numbers exactly, objects by keys in order, Maps by entries.
function digest(rootObj, skipKey) {
  const h = createHash("sha256"), seen = new Map();
  const walk = (v) => {
    const t = typeof v;
    if (v === null || v === undefined) { h.update(String(v)); return; }
    if (t === "number") { h.update("n" + (Object.is(v, -0) ? "-0" : String(v))); return; }
    if (t === "string") { h.update(`s${v.length}:${v}`); return; }
    if (t === "boolean") { h.update(v ? "T" : "F"); return; }
    if (t === "function") { h.update("f"); return; }
    if (seen.has(v)) { h.update("@" + seen.get(v)); return; }
    seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) { h.update(`${v.constructor.name}${v.length}`); h.update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)); return; }
    if (v instanceof Map) { h.update("M" + v.size); for (const [k, x] of v) { walk(k); walk(x); } return; }
    if (v instanceof Set) { h.update("S" + v.size); for (const x of v) walk(x); return; }
    if (Array.isArray(v)) { h.update("A" + v.length); for (const x of v) walk(x); return; }
    const keys = Object.keys(v);
    h.update("O" + keys.join(","));
    for (const k of keys) { if (skipKey && v === rootObj && k === skipKey) { h.update("skip"); continue; } walk(v[k]); }
  };
  walk(rootObj);
  return h.digest("hex");
}

// ------------------------------------------------------------------ P6-0
test("P6-0. the engine is package 11's: src/sim.js is byte-identical to tools/baseline-v9/sim.js (5bc81557…), the ZDATA hash is tools/baseline-v9/zdata.json's (e125cde4…)", () => {
  const a = sha("src/sim.js"), b = sha("tools/baseline-v9/sim.js");
  assert.equal(a, b, "src/sim.js differs from tools/baseline-v9/sim.js");
  assert.match(a, /^5bc81557/);
  const want = zdataHash(JSON.parse(readFileSync(resolve(root, "tools/baseline-v9/zdata.json"), "utf8")));
  assert.equal(zdataHash(zdata), want);
  assert.match(want, /^e125cde4/);
});

// ------------------------------------------------------------------ P6-1
test("P6-1. API shape: members, CONSTANTS (plan section 3.4, frozen), OSTATUS and labels, the helpers; own hash32, status and flag codes equal ZSim's", () => {
  assert.deepEqual(Object.keys(ZOfficial), ["VERSION", "CONSTANTS", "OSTATUS", "OSTATUS_LABEL", "observe", "lagOf", "caseShare", "deathShare", "_internal"]);
  assert.equal(ZOfficial.VERSION, "1");
  assert.ok(Object.isFrozen(ZOfficial.CONSTANTS));
  assert.deepEqual({ ...ZOfficial.CONSTANTS }, { CADENCE: 7, LAG_MIN: 3, LAG_MAX: 14, LAG_DEATH: 7, A_LO: 0.03, A_HI: 0.75, A_POW: 1.5,
    STEALTH_K: 0.5, SURV_POW: 0.5, A_CAP: 0.95, D_LO: 0.05, D_HI: 0.95, D_POW: 1, RAMP0_C: 0.3, RAMP0_D: 0.7, RAMP_DAYS: 30, NOISE: 0.2,
    RING: 32, SALT: 0x0FF1C1A1 });
  assert.ok(Object.isFrozen(ZOfficial.OSTATUS) && Object.isFrozen(ZOfficial.OSTATUS_LABEL));
  assert.deepEqual({ ...OS }, { NONE: 0, OUTBREAK: 1, LOCKDOWN: 2, NODATA: 3, FALLEN: 4, CLEARED: 5, UNINHABITED: 6 });
  assert.deepEqual([...ZOfficial.OSTATUS_LABEL], ["No reports", "Outbreak", "Martial law", "No data", "Fallen", "Cleared", "Uninhabited"]);
  for (const f of ["observe", "lagOf", "caseShare", "deathShare"]) assert.equal(typeof ZOfficial[f], "function", f);
  // the observer's own copies against the engine's
  const I = ZOfficial._internal;
  assert.notEqual(I.hash32, ZSim._internal.hash32);
  for (const a of [0, 1, 2, 7, 436, 999, 0x0FF1C1A1, 2 ** 31, 4294967295]) for (const b of [0, 1, 3, 203, 204, 612, 0x0FF1C1A1, 4294967295])
    assert.equal(I.hash32(a, b), ZSim._internal.hash32(a, b), `hash32(${a}, ${b})`);
  assert.deepEqual({ ...I.STATUS }, { ...ZSim.STATUS });
  assert.deepEqual({ ...I.FLAG }, { ...ZSim.FLAG });
  // the plan's example table (section 3.4): shares at full ramp and surveillance ×1, case lags
  const table = { "840": [0.535, 0.327, 0.770, 5], "276": [0.562, null, 0.788, 5], "156": [0.390, null, 0.698, 6], "076": [0.328, null, 0.455, 9],
    "356": [0.242, null, 0.518, 8], "566": [0.133, null, 0.275, 11], "180": [0.085, null, 0.158, 13], "887": [0.065, null, 0.122, 13] };
  for (const [key, [sh, lu, de, lag]] of Object.entries(table)) {
    const i = idx(key);
    assert.equal(+ZOfficial.caseShare(world, i, P("shambler")).toFixed(3), sh, `${key} Shambler share`);
    if (lu !== null) assert.equal(+ZOfficial.caseShare(world, i, P("lurker")).toFixed(3), lu, `${key} Lurker share`);
    assert.equal(+ZOfficial.deathShare(world, i).toFixed(3), de, `${key} death share`);
    assert.deepEqual(ZOfficial.lagOf(world, i), { cases: lag, deaths: lag + 7 });
  }
  // ramps, surveillance and the cap
  const us = idx("840"), full = ZOfficial.caseShare(world, us, P("shambler"));
  assert.ok(Math.abs(ZOfficial.caseShare(world, us, P("shambler"), 0) - 0.3 * full) < 1e-15);
  assert.ok(Math.abs(ZOfficial.deathShare(world, us, 0) - 0.7 * ZOfficial.deathShare(world, us)) < 1e-15);
  assert.ok(Math.abs(ZOfficial.caseShare(world, us, P("shambler", { surveillance: 0.25 })) - 0.5 * full) < 1e-15);
  assert.equal(ZOfficial.caseShare(world, us, P("sprinter", { surveillance: 4 })), 0.95);
  let lo = 99, hi = 0;
  for (let i = 0; i < world.n; i++) if (world.inhabited[i]) { const l = ZOfficial.lagOf(world, i).cases; lo = Math.min(lo, l); hi = Math.max(hi, l); }
  assert.deepEqual([lo, hi], [4, 13], "case lags 4–13 on the shipped data");
  // the observer's members
  const w = watched(P("sprinter"), 1, "076").to(5);
  const o = w.obs;
  assert.equal(o.sim, w.sim);
  assert.deepEqual([o.firstDay, o.lastDay, o.approx], [0, 5, false]);
  for (const f of ["sample", "view", "reports", "reveal", "clone"]) assert.equal(typeof o[f], "function", f);
  assert.deepEqual(Object.keys(o.world), ["cases", "deaths", "active", "humans", "reporting", "noData", "knownFallen", "knownFallenRule"]);
  for (const a of Object.values(o.world)) assert.ok(a instanceof Float64Array && a.length === w.sim.params.maxDays + 1);
  const v = o.view(5);
  assert.deepEqual(Object.keys(v), ["cases", "deaths", "active", "humans", "status", "flags", "asOf", "pub"]);
  for (const k of ["cases", "deaths", "active", "humans"]) assert.ok(v[k] instanceof Float64Array && v[k].length === world.n, k);
  for (const k of ["status", "flags"]) assert.ok(v[k] instanceof Uint8Array && v[k].length === world.n, k);
  for (const k of ["asOf", "pub"]) assert.ok(v[k] instanceof Int16Array && v[k].length === world.n, k);
  assert.equal(o.view(5), v, "cached per day");
  const r = o.reports("076");
  assert.deepEqual(Object.keys(r), ["pub", "asOf", "cases", "deaths", "active"]);
  assert.throws(() => o.reports("zzz"), /unknown country key/);
  assert.deepEqual(Object.keys(o.reveal()), ["day", "world", "gaps", "coverups", "silent", "frozen"]);
  assert.throws(() => ZOfficial.observe(null), /simulation/);
});

// ------------------------------------------------------------------ P6-2
// P6-2's seed is outcome-dependent: every run must last beyond day 100 (the 20 purity days are drawn from days 1-100).
// Re-picked in package 9 (the user's decision U2, docs/package-9-plan.md §0.2; SPEC Appendix A32) under that criterion:
// seed 3 -> 27, the smallest seed with which all four runs end after day 100. On the package-9 engine, Sprinter from
// Brazil (regions off) ends on or before day 100 with every seed from 1 to 26 (seed 3: day 90); with seed 27 the runs end
// on days 730 (Shambler), 102 (Sprinter), 730 (Lurker) and 433 (Revenant).
test("P6-2. purity (L4): sim and world are deep-identical before and after sample() on 20 random days per preset; a run with an observer equals one without at days 50, 200 and the end", () => {
  const configs = [["shambler", "076", {}, undefined], ["sprinter", "076", { regions: false }, undefined],
    ["lurker", "076", { runOn: true, maxDays: 730 }, undefined], ["revenant", "076", {}, { history: false }]];
  assert.equal(world.split[idx("076")], 1, "Brazil is a split country");
  for (const [id, pz, extra, opts] of configs) {
    const a = ZSim.createSim(world, P(id, extra), 27, opts), b = ZSim.createSim(world, P(id, extra), 27, opts);
    a.seedOutbreak(pz, 5); b.seedOutbreak(pz, 5);
    const obs = ZOfficial.observe(a);
    const rnd = ZSim._internal.mulberry32(hash32(20261012, id.length));
    const end = a.params.maxDays, days = new Set();
    while (days.size < 20) days.add(1 + Math.floor(rnd() * 100)); // every run lasts beyond day 100
    let snaps = 0;
    while (!a.outcome) {
      a.step(1); b.step(1);
      if (days.has(a.day)) {
        const before = digest(a);
        obs.sample();
        assert.equal(digest(a), before, `${id}: sample() on day ${a.day} changed the simulation or the world`);
        snaps++;
      } else obs.sample();
      if (a.day === 50 || a.day === 200 || a.outcome) assert.equal(digest(a, "world"), digest(b, "world"), `${id}: day ${a.day} differs from the run without an observer`);
    }
    assert.equal(snaps, 20, `${id}: ${snaps} purity checks`);
    assert.ok(a.day <= end);
    assert.equal(obs.lastDay, a.day);
  }
});

// ------------------------------------------------------------------ P6-2b
test("P6-2b. access: the observer reads only plan section 3.2's members through a Proxy (no function, no write) and its records equal an unproxied observer's", () => {
  const allow = {
    sim: ["day", "seed", "params", "_govDown", "outcome", "endedAt", "hist", "world", "state"],
    params: ["stealth", "surveillance", "maxDays"], outcome: ["day"], endedAt: ["day"], hist: ["S", "E", "Z", "D", "R", "status"],
    world: ["n", "W0", "countries", "inhabited", "point", "pop0", "health", "gov", "split", "rFirst"], country: ["key"],
    state: ["S", "E1", "E2", "Z", "C", "X", "R", "status", "flags", "firstDay", "detectDay", "announceDay", "fallDay"],
  };
  const childKind = { sim: { params: "params", outcome: "outcome", endedAt: "endedAt", hist: "hist", world: "world", state: "state", _govDown: "array" },
    world: { countries: "list" }, list: "country" };
  const reads = new Map();
  const index = /^(0|[1-9][0-9]*)$/;
  const wrap = (target, kind) => new Proxy(target, {
    get(t, k) {
      if (typeof k !== "string") throw new Error(`${kind}: a symbol key ${String(k)} was read`);
      const ok = kind === "array" || kind === "list" ? index.test(k) : allow[kind].includes(k);
      if (!ok) throw new Error(`${kind}.${k} is not a member of plan section 3.2`);
      const v = t[k];
      if (typeof v === "function") throw new Error(`${kind}.${k} is a function`);
      reads.set(`${kind}.${kind === "array" || kind === "list" ? "[i]" : k}`, (reads.get(`${kind}.${k}`) || 0) + 1);
      if (v === null || typeof v !== "object") return v;
      const ck = kind === "list" ? "country" : (childKind[kind] && childKind[kind][k]) || "array";
      return wrap(v, ck);
    },
    set(t, k) { throw new Error(`${kind}.${String(k)} was written`); },
    defineProperty(t, k) { throw new Error(`${kind}.${String(k)} was defined`); },
    deleteProperty(t, k) { throw new Error(`${kind}.${String(k)} was deleted`); },
    has(t, k) { throw new Error(`${kind}: 'in' ${String(k)}`); },
    ownKeys() { throw new Error(`${kind}: keys were enumerated`); },
  });
  const sim = ZSim.createSim(world, P("lurker"), 2);
  sim.seedOutbreak("356", 5);
  const px = wrap(sim, "sim");
  const oP = ZOfficial.observe(px), oU = ZOfficial.observe(sim);
  while (sim.day < 200 && !sim.outcome) { sim.step(1); oP.sample(); oU.sample(); }
  assert.equal(sim.day, 200);
  oP.view(120); oP.view(200); oP.reports("356"); oP.reveal(); oP.clone(px);
  assert.equal(diffObservers(oP, oU), null);
  // a late attach through the Proxy reads the history rows (the gap path)
  const late = ZOfficial.observe(wrap(sim, "sim"));
  assert.equal(late.approx, true);
  assert.ok(reads.has("hist.S") && reads.has("state.announceDay") && reads.has("sim._govDown"), [...reads.keys()].join(" "));
  assert.ok(reads.has("params.surveillance") && reads.has("country.key"));
});

// ------------------------------------------------------------------ P6-3
test("P6-3. I1, nothing before the announcement: cleared while denying, an undetected fall (hand-set clone), responses: false", () => {
  // (1) a real run with a country cleared while denying: Shambler from Brazil, seed 32. Re-picked in package 9 (the user's
  // decision U2, docs/package-9-plan.md §0.2; SPEC Appendix A32) under that criterion: seed 3 -> 32, the smallest seed
  // with such a run. A government covering up now rarely clears while denying: on the package-9 engine, Shambler from
  // Brazil, searched from seed 1 upward, gives no such clearing with seeds 1-31; seed 32 gives Suriname (740), cleared
  // while denying on day 401.
  const w1 = watched(P("shambler"), 32, "076", { history: false }).run();
  checked(w1.obs, w1.rec, w1.sim, "shambler/076/32: ");
  const cd = w1.sim.events.filter((e) => e.type === "cleared" && e.data.denied);
  assert.ok(cd.length >= 1, "a country is cleared while denying");
  for (const e of cd) {
    const i = idx(e.key), a = w1.sim.state.announceDay[i], until = a >= 0 ? a - 1 : w1.sim.day;
    assert.ok(until >= e.day, `${e.key} announces only after its clearing`);
    const r = w1.obs.reports(e.key);
    assert.ok(r.pub.length === 0 || r.pub[0] >= a);
    for (let d = 0; d <= until; d++) {
      const v = w1.obs.view(d);
      assert.equal(v.status[i], OS.NONE, `${e.key} day ${d}`);
      assert.deepEqual([v.cases[i], v.deaths[i], v.active[i], v.asOf[i], v.pub[i], v.humans[i]], [0, 0, 0, -1, -1, world.pop0[i]]);
    }
  }
  // (2) a hand-set clone: an undetected (HIDDEN) one-pool country loses its people in the open and falls unannounced
  const w2 = watched(P("lurker", { surveillance: 0.25 }), 1, "076", { history: false }).to(70);
  let done = false;
  for (let i = 0; i < world.n && !done; i++) {
    const s = w2.sim.state;
    if (world.split[i] || s.status[i] !== ST.HIDDEN || s.announceDay[i] >= 0 || !(s.Z[i] + s.E1[i] + s.E2[i] > 0) || world.pop0[i] < 1e5) continue;
    const c = w2.sim.clone(), oc = w2.obs.clone(c), rc = cloneRec(w2.rec);
    const st = c.state, keep = 0.05 * world.pop0[i] - st.E1[i] - st.E2[i];
    if (!(keep > 0)) continue;
    st.X[i] += st.S[i] - keep; st.S[i] = keep; // hand-set: the people in the open are gone (dead), the mass is kept
    c.step(1); oc.sample(); recLive(rc, c, c.day);
    if (!(st.status[i] === ST.FALLEN && st.announceDay[i] < 0)) continue;
    while (!c.outcome) { c.step(1); oc.sample(); recLive(rc, c, c.day); }
    const r = checked(oc, rc, c, "hand-set clone: ");
    assert.ok(r.cov.unannouncedFalls >= 1);
    const key = world.countries[i].key;
    assert.ok(c.events.some((e) => e.type === "fallen" && e.key === key), "the fall happened");
    assert.equal(c.state.announceDay[i], -1, "and was never announced");
    assert.equal(oc.reports(key).pub.length, 0);
    for (let d = 0; d <= c.day; d++) assert.equal(oc.view(d).status[i], OS.NONE, `${key} day ${d}`);
    assert.ok(oc.reveal().silent.fell >= 1);
    done = true;
  }
  assert.ok(done, "no candidate for the hand-set undetected fall");
  // (3) responses: false: no government ever announces, so nothing is ever reported
  const w3 = watched(P("sprinter", { responses: false }), 1, "076", { history: false }).run();
  checked(w3.obs, w3.rec, w3.sim, "responses false: ");
  for (let i = 0; i < world.n; i++) assert.equal(w3.obs._nrep[i], 0);
  for (let d = 0; d <= w3.sim.day; d++) {
    for (const k of ["cases", "deaths", "active", "reporting", "noData", "knownFallen", "knownFallenRule"]) assert.equal(w3.obs.world[k][d], 0, `${k}[${d}]`);
    assert.equal(w3.obs.world.humans[d], world.W0);
    const v = w3.obs.view(d);
    for (let i = 0; i < world.n; i++) assert.equal(v.status[i], world.inhabited[i] ? OS.NONE : OS.UNINHABITED);
  }
  assert.ok(w3.sim.state.fallDay.some((d) => d >= 0), "countries fell, unannounced");
});

// ------------------------------------------------------------------ P6-4
test("P6-4. I2, I3, I7 and I9 over every preset × Brazil, India, Nigeria × seeds 1-2, run on to day 730", () => {
  let reports = 0, days = 0, fromDead = 0;
  for (const r of theRuns()) {
    assert.equal(r.res.violations, 0, `${r.id}/${r.pz}/${r.seed}: ${r.res.msgs.join("\n")}`);
    assert.equal(r.sim.day, 730);
    assert.equal(r.obs._viol, 0);
    reports += r.res.cov.reports; days += r.res.days; fromDead += r.res.cov.casesFromDead;
    // all values finite and ≥ 0; counts never decrease (the checker's I2 per report, here per day of the view); reported
    // cases never below reported dead, per country and for the world (the checker's I9 per report, here per day)
    let prev = null;
    for (const d of [100, 300, 730]) {
      const v = r.obs.view(d);
      for (let i = 0; i < world.n; i++) {
        for (const k of ["cases", "deaths", "active", "humans"]) assert.ok(Number.isFinite(v[k][i]) && v[k][i] >= 0, `${k}[${i}] day ${d}`);
        if (prev) { assert.ok(v.cases[i] >= prev.cases[i] && v.deaths[i] >= prev.deaths[i] && v.asOf[i] >= prev.asOf[i]); }
        assert.ok(v.cases[i] >= v.deaths[i], `${world.countries[i].key} day ${d}: cases ${v.cases[i]} < dead ${v.deaths[i]} (I9)`);
      }
      prev = { cases: v.cases.slice(), deaths: v.deaths.slice(), asOf: v.asOf.slice() };
    }
    for (let d = 0; d <= 730; d++) assert.ok(r.obs.world.cases[d] >= r.obs.world.deaths[d], `world day ${d} (I9)`);
  }
  assert.ok(reports > 100000, `${reports} reports`);
  assert.ok(fromDead > 1000, `the dead set the reported cases in ${fromDead} reports (U1 binds)`);
  assert.equal(days, 24 * 731);
});

// ------------------------------------------------------------------ P6-5
test("P6-5. I5: publication rules and precedence, weekday offsets, data days and lags", () => {
  const SALT = 0x0FF1C1A1;
  let b = 0, a = 0;
  for (const r of theRuns()) {
    assert.equal(r.res.violations, 0, r.res.msgs.join("\n")); // the checker's per-day rule, precedence and data-day checks
    const base = hash32(r.sim.seed >>> 0, SALT);
    for (let i = 0; i < world.n; i++) {
      const off = hash32(base, i) % 7, m = r.obs._nrep[i], { cases: lagC, deaths: lagD } = ZOfficial.lagOf(world, i);
      assert.equal(r.obs._off[i], off);
      assert.equal(lagC, Math.round(3 + 11 * (1 - world.gov[i])));
      let prevAsOf = -1, prevAsOfD = -1;
      for (let k = 0; k < m; k++) {
        const q = i * r.obs._cap + k, pub = r.obs._logPub[q], asOf = r.obs._logAsOf[q], asOfD = r.obs._logAsOfD[q], kind = kindOf(r.obs, r.sim, i, k);
        if (k > 0) assert.ok(pub > r.obs._logPub[q - 1], "at most one report a day");
        if (kind === "b") { b++; assert.equal(pub % 7, off, "regular reports on the country's weekday"); }
        if (kind === "a") { a++; assert.equal(pub, r.sim.state.announceDay[i], "the first report on the announcement day (every day sampled)"); }
        if (kind === "a" || kind === "d") assert.deepEqual([asOf, asOfD], [pub, pub]);
        else {
          assert.equal(asOf, Math.max(prevAsOf, pub - lagC));
          assert.equal(asOfD, Math.max(prevAsOfD, pub - lagD));
          assert.ok(pub - asOf <= lagC);
        }
        prevAsOf = asOf; prevAsOfD = asOfD;
      }
    }
  }
  assert.ok(a > 1000 && b > 50000, `${a} first reports, ${b} regular`);
  // different seeds give different weekday offset vectors
  const o1 = watched(P("shambler"), 1, "076").obs, o2 = watched(P("shambler"), 2, "076").obs;
  assert.notDeepEqual([...o1._off], [...o2._off]);
});

// ------------------------------------------------------------------ P6-6
test("P6-6. I4 and contact lost, on a fixture: collapse, rebuild, COLLAPSED → CLEARED, collapse and fall, rebuild and fall, the final report, a first report while down and on a CLEARED day, a re-sample announcement, unannounced falls", () => {
  const keys = ["COL", "REB", "CLR", "CFA", "RFA", "FIN", "ADN", "ACL", "RES", "UNF", "UNI"];
  const rows = keys.map((key, k) => ({ key, pop0: 1e7 * (k + 1), health: 0.3 + 0.05 * k, gov: 0.2 + 0.06 * k }));
  rows[keys.indexOf("UNI")].inhabited = false;
  const sim = fixture(rows, { maxDays: 120 });
  const I = Object.fromEntries(keys.map((k, i) => [k, i]));
  const st = sim.state, gd = sim._govDown;
  const S = (i, s) => { st.status[i] = s; };
  const announce = (i, d) => { if (st.announceDay[i] < 0) st.announceDay[i] = d; };
  const fall = (i, d, down) => { S(i, ST.FALLEN); st.fallDay[i] = d; gd[i] = down ? 1 : 0; };
  // each country's script, applied at the start of day t (the engine's state after day t's step)
  const script = (t) => {
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] === "UNI") continue;
      if (t >= 2 && st.firstDay[i] < 0) { st.firstDay[i] = 2; S(i, ST.HIDDEN); }
      setTruth(sim, i, 100 * t * t * (i + 1), 30 * t * t * (i + 1), 40 * t * (i + 1));
    }
    const det = (key, d) => { const i = I[key]; if (t === d) { S(i, ST.DETECTED); st.detectDay[i] = d; } };
    for (const key of ["COL", "REB", "CLR", "CFA", "RFA", "FIN", "ADN", "ACL", "RES"]) det(key, 5);
    for (const key of ["COL", "REB", "CLR", "CFA", "RFA", "FIN"]) if (t === 8) announce(I[key], 8);
    if (t === 20) for (const key of ["COL", "REB", "CLR", "RFA"]) S(I[key], ST.COLLAPSED);
    if (t === 56) S(I.REB, ST.LOCKDOWN);                         // rebuild after 36 days
    if (t === 41) S(I.CLR, ST.CLEARED);                          // COLLAPSED → CLEARED
    if (t === 30) fall(I.CFA, 30, true);                         // collapse and fall on the same day
    if (t === 50) fall(I.RFA, 50, false);                        // rebuild (or clearing) and fall on the same day
    if (t === 40) fall(I.FIN, 40, false);                        // a fall while the government stands
    if (t === 25) { S(I.ADN, ST.COLLAPSED); announce(I.ADN, 25); } // announced at the collapse: a first report while down
    if (t === 30) { S(I.ACL, ST.CLEARED); announce(I.ACL, 30); }  // the announcement and the clearing on the same day
    if (t === 25) S(I.RES, ST.CLEARED);                          // cleared while denying (never announced)
    if (t === 35) fall(I.UNF, 35, false);                        // an undetected fall
  };
  script(0);
  const obs = ZOfficial.observe(sim), rec = newRec(sim);
  recLive(rec, sim, 0);
  let resampled = 0;
  for (let t = 1; t <= 120; t++) {
    sim.day = t; script(t); obs.sample(); recLive(rec, sim, t);
    if (t === 45) { // seedOutbreak on the cleared-while-denying country, which announces at once: the re-sample publishes (a)
      const i = I.RES;
      assert.equal(obs.view(45).status[i], OS.NONE);
      S(i, ST.DETECTED); announce(i, 45); setTruth(sim, i, sim.world.pop0[i] - st.S[i] + 5, st.C[i], st.Z[i] + 5);
      obs.sample(); recLive(rec, sim, t); resampled++;
    }
  }
  const r = checked(obs, rec, sim, "fixture: ");
  assert.equal(resampled, 1);
  const rep = (key) => obs.reports(key), kinds = (key) => { const i = I[key]; return Array.from({ length: obs._nrep[i] }, (_, k) => `${kindOf(obs, sim, i, k)}${obs._logPub[i * obs._cap + k]}`); };
  const between = (key, a, b) => Array.from(rep(key).pub).filter((d) => d >= a && d <= b);
  // collapse freeze: no report from day 20 on, the values stand, the map shows No data
  assert.deepEqual(between("COL", 20, 120), []);
  const vCol = obs.view(19), i0 = I.COL;
  for (const d of [20, 60, 120]) {
    const v = obs.view(d);
    assert.equal(v.status[i0], OS.NODATA);
    assert.deepEqual([v.cases[i0], v.deaths[i0], v.active[i0], v.asOf[i0], v.pub[i0]], [vCol.cases[i0], vCol.deaths[i0], vCol.active[i0], vCol.asOf[i0], vCol.pub[i0]]);
  }
  assert.equal(obs._downDay[i0], 20, "down since day 20");
  // rebuild resumption on day 56, data of that day, ramp restarted
  assert.deepEqual(between("REB", 20, 56), [56]);
  assert.ok(kinds("REB").includes("d56"));
  assert.equal(obs.view(56).status[I.REB], OS.LOCKDOWN);
  // COLLAPSED → CLEARED resumption on day 41
  assert.deepEqual(between("CLR", 20, 41), [41]);
  assert.ok(kinds("CLR").includes("d41"));
  assert.equal(obs.view(41).status[I.CLR], OS.CLEARED);
  // collapse and fall on the same day: down, no final report, FALLEN public, frozen since the last report
  assert.deepEqual(between("CFA", 30, 120), []);
  assert.equal(obs.view(30).status[I.CFA], OS.FALLEN);
  // rebuild and fall on the same day: not down, so (d) wins over (c), with the day's data; then frozen
  assert.deepEqual(between("RFA", 20, 120), [50]);
  assert.ok(kinds("RFA").includes("d50"));
  // a fall while the government stands: one final report (c) on the fall day, lagged data; then frozen
  assert.deepEqual(between("FIN", 40, 120), [40]);
  assert.ok(kinds("FIN").includes("c40"));
  const qf = I.FIN * obs._cap + obs._nrep[I.FIN] - 1;
  assert.equal(obs._logAsOf[qf], 40 - ZOfficial.lagOf(sim.world, I.FIN).cases);
  // a first report (a) while down, then nothing until contact returns
  assert.deepEqual(kinds("ADN"), ["a25"]);
  assert.equal(obs.view(25).status[I.ADN], OS.NODATA);
  // a first report on a day that ends CLEARED, then regular reports (a cleared country keeps reporting)
  assert.equal(kinds("ACL")[0], "a30");
  assert.ok(kinds("ACL").slice(1).every((k) => k[0] === "b") && kinds("ACL").length > 5);
  assert.equal(obs.view(30).status[I.ACL], OS.CLEARED);
  // the re-sample announcement: (a) on day 45, published in the re-sample, data of day 45
  assert.equal(kinds("RES")[0], "a45");
  assert.equal(obs.view(45).status[I.RES], OS.OUTBREAK);
  assert.equal(obs.view(44).status[I.RES], OS.NONE);
  // the unannounced fall: nothing, ever
  assert.equal(obs._nrep[I.UNF], 0);
  for (let d = 0; d <= 120; d++) assert.equal(obs.view(d).status[I.UNF], OS.NONE);
  assert.equal(obs._nrep[I.UNI], 0);
  // the checker saw each case
  for (const k of ["resumeRebuild", "resumeClear", "resumeFall", "finalReports", "collapseFallSameDay", "rebuildFallSameDay", "firstWhileDown", "firstOnCleared", "unannouncedFalls"])
    assert.ok(r.cov[k] >= 1, `coverage ${k}`);
});

// ------------------------------------------------------------------ P6-7
test("P6-7. the formulas: each report's shares, ramps, jitters (3k, 3k+1, 3k+2), caps and increments equal plan section 3.5 to 1e-12; the published cases are max(1, counted, dead) (U1)", () => {
  const rows = [{ key: "AAA", pop0: 5e7, health: 0.62, gov: 0.41 }, { key: "BBB", pop0: 2e6, health: 0.95, gov: 0.93 }, { key: "CCC", pop0: 9e5, health: 0.1, gov: 0.07 }];
  const sim = fixture(rows, { seed: 4242, maxDays: 160, stealth: 0.3, surveillance: 4 });
  const st = sim.state, n = 3;
  const truth = (i, t) => ({ V: Math.floor(1000 * (i + 1) * Math.pow(1.06, t)) * (t > 70 && t < 80 ? 0.999 : 1), D: 20 * (i + 1) * t * t, A: 700 * (i + 1) * (1 + Math.sin(t / 9)) * t });
  const days = [];
  const apply = (t) => {
    for (let i = 0; i < n; i++) {
      const x = truth(i, t);
      setTruth(sim, i, x.V, x.D, x.A);
      if (t === 3 + 4 * i) { st.status[i] = ST.DETECTED; st.detectDay[i] = t; st.announceDay[i] = t; st.firstDay[i] = 1; }
    }
    if (t === 60) st.status[0] = ST.COLLAPSED;
    if (t === 95) st.status[0] = ST.LOCKDOWN; // (d) on day 95: the ramp restarts
    if (t === 40) sim.params = { stealth: 0.3, surveillance: 0.5, maxDays: 160 }; // the live lever, down
    if (t === 110) sim.params = { stealth: 0.3, surveillance: 4, maxDays: 160 };  // and up again
    days[t] = { V: Array.from({ length: n }, (_, i) => sim.world.pop0[i] - st.S[i] - st.R[i]), D: Array.from(st.C), A: Array.from(st.Z),
      surv: sim.params.surveillance };
  };
  apply(0);
  const obs = ZOfficial.observe(sim), rec = newRec(sim);
  recLive(rec, sim, 0);
  for (let t = 1; t <= 160; t++) { sim.day = t; apply(t); obs.sample(); recLive(rec, sim, t); }
  checked(obs, rec, sim, "P6-7: ");
  // the plan's formulas, written out here independently (section 3.4's numbers as literals); the fixture's true dead
  // exceed its victims from day 10 to day 85, so its published cases are often its reported dead (U1)
  const base = hash32(4242, 0x0FF1C1A1);
  const close = (x, y, what) => assert.ok(Math.abs(x - y) <= 1e-12 * Math.max(1, Math.abs(y)), `${what}: ${x} vs ${y}`);
  let capsC = 0, capsA = 0, checkedReports = 0, fromDead = 0;
  for (let i = 0; i < n; i++) {
    const h = rows[i].health, g = rows[i].gov, lagC = Math.round(3 + 11 * (1 - g)), lagD = lagC + 7, si = hash32(base, i);
    const j = (m) => Math.exp(0.2 * (2 * (hash32(si, m) / 2 ** 32) - 1));
    let V = 0, D = 0;
    const Vmax = [], Dmax = [];
    for (let t = 0; t <= 160; t++) { V = Math.max(V, days[t].V[i]); D = Math.max(D, days[t].D[i]); Vmax[t] = V; Dmax[t] = D; }
    const r = obs.reports(rows[i].key);
    let t0 = -1, dd = -1, ddD = -1, Vrep = 0, Drep = 0, casesRaw = 0, deaths = 0;
    for (let k = 0; k < r.pub.length; k++) {
      const t = r.pub[k], kind = kindOf(obs, sim, i, k);
      if (kind === "a" || kind === "d") { t0 = t; dd = t; ddD = t; } else { dd = Math.max(dd, t - lagC); ddD = Math.max(ddD, t - lagD); }
      const e = Math.exp(-(t - t0) / 30);
      const ac0 = (0.03 + 0.72 * Math.pow(h, 1.5)) * (1 - 0.5 * 0.3) * Math.pow(days[t].surv, 0.5) * (1 - 0.7 * e);
      const ac = Math.min(0.95, ac0), ad = Math.min(0.95, (0.05 + 0.9 * g) * (1 - 0.3 * e));
      const dV = Math.max(0, Vmax[dd] - Vrep), dD = Math.max(0, Dmax[ddD] - Drep);
      const ic = Math.min(dV, ac * dV * j(3 * k)), id = Math.min(dD, ad * dD * j(3 * k + 1));
      if (ac * j(3 * k) > 1 && dV > 0) capsC++;
      casesRaw += ic; deaths += id;
      const Ad = days[dd].A[i], active = Math.min(0.95 * Ad, ac * Ad * j(3 * k + 2));
      if (ac * j(3 * k + 2) > 0.95) capsA++;
      Vrep = Math.max(Vrep, Vmax[dd]); Drep = Math.max(Drep, Dmax[ddD]);
      close(r.asOf[k], dd, `${rows[i].key} report ${k} data day`);
      close(r.cases[k], Math.max(1, casesRaw, deaths), `${rows[i].key} report ${k} cases`);
      if (deaths > Math.max(1, casesRaw)) fromDead++;
      close(r.deaths[k], deaths, `${rows[i].key} report ${k} deaths`);
      close(r.active[k], active, `${rows[i].key} report ${k} active`);
      close(obs._logAsOfD[i * obs._cap + k], ddD, `${rows[i].key} report ${k} death data day`);
      checkedReports++;
    }
  }
  assert.ok(checkedReports > 40, `${checkedReports} reports`);
  assert.ok(capsC >= 1 && capsA >= 1, `the caps bind (cases ${capsC}, active ${capsA})`);
  assert.ok(fromDead >= 5, `the dead set the published cases in ${fromDead} reports`);
});

// ------------------------------------------------------------------ P6-8
test("P6-8. I6, determinism: the same seed gives identical records, two observers on one simulation agree, different seeds give different offsets", () => {
  const a = watched(P("revenant"), 5, "356", { history: false }).to(300), b = watched(P("revenant"), 5, "356", { history: false }).to(300);
  assert.equal(diffObservers(a.obs, b.obs), null);
  const s = ZSim.createSim(world, P("sprinter"), 9);
  s.seedOutbreak("566", 5);
  const o1 = ZOfficial.observe(s), o2 = ZOfficial.observe(s);
  while (!s.outcome) { s.step(1); o1.sample(); o2.sample(); }
  assert.equal(diffObservers(o1, o2), null);
  assert.deepEqual(o1.reveal(), o2.reveal());
  const offs = new Set();
  for (const seed of [1, 2, 3, 4]) offs.add([...watched(P("shambler"), seed, "076").obs._off].join(""));
  assert.equal(offs.size, 4);
});

// ------------------------------------------------------------------ P6-9
test("P6-9. view(d), reports(key) and the world series agree with the log; a scrubbed view equals the live view of its day", () => {
  const w = watched(P("revenant"), 1, "356");
  const live = [];
  const keep = (v) => Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x.slice()]));
  live[0] = keep(w.obs.view(0));
  while (!w.sim.outcome) { w.step(); live[w.sim.day] = keep(w.obs.view(w.sim.day)); }
  checked(w.obs, w.rec, w.sim);
  const o = w.obs, n = world.n;
  for (let d = 0; d <= w.sim.day; d++) {
    const v = o.view(d);
    for (const k of Object.keys(v)) assert.deepEqual(v[k], live[d][k], `view(${d}).${k}`);
    let c = 0, de = 0, ac = 0;
    for (let i = 0; i < n; i++) { c += v.cases[i]; de += v.deaths[i]; ac += v.active[i]; }
    assert.equal(o.world.cases[d], c); assert.equal(o.world.deaths[d], de); assert.equal(o.world.active[d], ac);
    assert.equal(o.world.humans[d], world.W0 - c);
  }
  for (const key of ["356", "076", "840", "566", "010"]) {
    const i = idx(key), r = o.reports(key), m = o._nrep[i];
    assert.equal(r.pub.length, m);
    for (let k = 0; k < m; k++) {
      const v = o.view(r.pub[k]);
      assert.deepEqual([r.cases[k], r.deaths[k], r.active[k], r.asOf[k], r.pub[k]], [v.cases[i], v.deaths[i], v.active[i], v.asOf[i], v.pub[i]], `${key} report ${k}`);
    }
    r.pub[0] = -99; // copies
    assert.notEqual(o.reports(key).pub[0], -99);
  }
  assert.equal(o.view(-5), o.view(0));
  assert.deepEqual(o.view(5000).cases, o.view(w.sim.day).cases);
});

// ------------------------------------------------------------------ P6-10
test("P6-10. I8, clone continuity: obs.clone on day d, both runs continued, equals the uncloned observer", () => {
  const w = watched(P("lurker"), 3, "076", { history: false }).to(90);
  const c = w.sim.clone(), oc = w.obs.clone(c);
  assert.equal(oc.sim, c);
  assert.notEqual(oc._casesRaw, w.obs._casesRaw);
  assert.throws(() => w.obs.clone({ day: 89 }), /clone/);
  w.run();
  while (!c.outcome) { c.step(1); oc.sample(); }
  assert.equal(diffObservers(w.obs, oc), null);
  assert.deepEqual(w.obs.reveal(), oc.reveal());
  // the clone's record is its own
  assert.notEqual(oc.world.cases, w.obs.world.cases);
});

// ------------------------------------------------------------------ P6-11
test("P6-11. the gap path: a late attach with history (approx, invariants, contact lost on filled FALLEN days) and without", () => {
  // with history: Sprinter from Brazil, attached on day 70 (collapses and falls in the filled days)
  const s = ZSim.createSim(world, P("sprinter"), 1);
  s.seedOutbreak("076", 5);
  s.runTo(70);
  const o = ZOfficial.observe(s), rec = newRec(s);
  recFill(rec, s, 0, 69); recLive(rec, s, 70);
  assert.deepEqual([o.approx, o.firstDay, o.lastDay, o._gapDays], [true, 0, 70, 70]);
  while (!s.outcome) { s.step(1); o.sample(); recLive(rec, s, s.day); }
  const r = checked(o, rec, s, "late with history: ");
  assert.ok(r.cov.reports > 100);
  // contact lost on filled FALLEN days reads _govDown: a country that collapsed and then fell in the filled days has no
  // final report and shows FALLEN
  let tested = 0;
  for (let i = 0; i < world.n; i++) {
    const fd = s.state.fallDay[i];
    if (!(fd >= 0 && fd < 70 && s._govDown[i] === 1 && s.state.announceDay[i] >= 0 && s.state.announceDay[i] < fd)) continue;
    assert.ok(!Array.from(o.reports(world.countries[i].key).pub).includes(fd), `${world.countries[i].key}: no final report while down`);
    assert.equal(o.view(fd).status[i], OS.FALLEN);
    tested++;
  }
  assert.ok(tested >= 1, "a collapse then a fall in the filled days");
  // without history: the record jumps; nothing is published before the attach day
  const h = ZSim.createSim(world, P("lurker"), 2, { history: false });
  h.seedOutbreak("356", 5);
  h.runTo(100);
  const oj = ZOfficial.observe(h), rj = newRec(h);
  recJump(rj, 0, 99); recLive(rj, h, 100);
  assert.deepEqual([oj.approx, oj.firstDay, oj._jumpDays], [true, 100, 100]);
  for (let i = 0; i < world.n; i++) for (const d of oj.reports(world.countries[i].key).pub) assert.ok(d >= 100);
  assert.deepEqual([...oj.view(50).status].filter((x) => x !== OS.NONE && x !== OS.UNINHABITED), []);
  assert.equal(oj.world.humans[50], world.W0);
  while (!h.outcome) { h.step(1); oj.sample(); recLive(rj, h, h.day); }
  checked(oj, rj, h, "late without history: ");
  // a mid-run gap with history (two days skipped) and one without (40 days jumped: values stand, nothing published)
  const g = watched(P("shambler"), 4, "076").to(40);
  g.sim.step(3); g.obs.sample(); recFill(g.rec, g.sim, 41, 42); recLive(g.rec, g.sim, 43);
  assert.equal(g.obs.approx, true);
  g.run();
  checked(g.obs, g.rec, g.sim, "mid-run gap: ");
  const jw = watched(P("revenant"), 2, "356", { history: false }).to(60);
  const before = jw.obs.view(60);
  jw.sim.step(40); jw.obs.sample(); recJump(jw.rec, 61, 99); recLive(jw.rec, jw.sim, 100);
  assert.deepEqual([jw.obs.approx, jw.obs._jumpDays], [true, 39]);
  for (const d of [61, 80, 99]) {
    const v = jw.obs.view(d);
    for (const k of ["cases", "status", "pub"]) assert.deepEqual(v[k], before[k], `view(${d}).${k} stands`);
    assert.equal(jw.obs.world.cases[d], jw.obs.world.cases[60]);
  }
  jw.run();
  checked(jw.obs, jw.rec, jw.sim, "mid-run jump: ");
  // a simulation behind the observer
  const back = { ...g.sim, day: g.sim.day - 1 };
  const ob = ZOfficial.observe(g.sim);
  ob.sim = back;
  assert.throws(() => ob.sample(), /before the observer's day/);
});

// ------------------------------------------------------------------ P6-12
// Measured in a fresh node process: this file's Proxy and fixture tests make the observer's property accesses
// polymorphic, which the page and the bench never see (they observe real simulations only).
// npm test runs it on its own, after the rest of the suite, as it runs test 12 (package.json "test:perf", one file at
// a time): beside the parallel files a Shambler's self-time read 6.2-15.5 ms, alone about 3 ms.
test("P6-12. cost and memory: observer self-time per 730-day full-history run (Brazil, seed 1) best of 3 < 15 ms per preset; arrays ≤ 1.5 MB", () => {
  const code = `
    import { createRequire } from "node:module";
    const require = createRequire(${JSON.stringify(resolve(root, "package.json"))});
    const { buildZData } = await import(${JSON.stringify(pathToFileURL(resolve(root, "tools/zdata.mjs")).href)});
    const ZSim = require("./src/sim.js"), ZOfficial = require("./src/official.js");
    const world = ZSim.createWorld(await buildZData({ root: ${JSON.stringify(root)}, quiet: true }));
    const out = {};
    for (const id of ZSim.PRESET_ORDER) {
      let best = Infinity, bytes = 0, day = 0;
      for (let k = 0; k < 3; k++) {
        const s = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params }, 1);
        s.seedOutbreak("076", 5);
        let t = performance.now();
        const o = ZOfficial.observe(s);
        let self = performance.now() - t;
        while (!s.outcome) { s.step(1); t = performance.now(); o.sample(); self += performance.now() - t; }
        best = Math.min(best, self); day = s.day;
        bytes = 0;
        for (const v of Object.values(o)) if (ArrayBuffer.isView(v)) bytes += v.byteLength;
      }
      out[id] = { best, bytes, day };
    }
    process.stdout.write(JSON.stringify(out));`;
  const out = JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", code], { cwd: root, encoding: "utf8", timeout: 120000 }));
  console.log(`# P6-12: ${Object.entries(out).map(([id, r]) => `${id} ${r.best.toFixed(2)} ms (to day ${r.day}), ${r.bytes} bytes`).join("; ")}`);
  for (const [id, r] of Object.entries(out)) {
    assert.ok(r.best < 15, `${id}: ${r.best.toFixed(2)} ms`);
    assert.ok(r.bytes <= 1.5e6, `${id}: ${r.bytes} bytes`);
  }
});

// ------------------------------------------------------------------ P6-13
test("P6-13. reveal(): plan section 3.9's definitions (day E, true dead, sums, gaps, cover-ups, silent, frozen; reported dead as cases, U1)", () => {
  // E = outcome.day: the true dead equal the end card's summary.dead
  const w = watched(P("lurker"), 1, "076", { history: false }).run();
  const o = w.obs, s = w.sim, r = o.reveal(), E = s.outcome.day;
  assert.equal(r.day, E);
  assert.ok(Math.abs(r.world.deaths[1] - s.outcome.summary.dead) <= 1e-9 * s.outcome.summary.dead);
  assert.deepEqual([r.world.cases[0], r.world.deaths[0], r.world.fallen[0], r.world.fallenRule[0]],
    [o.world.cases[E], o.world.deaths[E], o.world.knownFallen[E], o.world.knownFallenRule[E]]);
  let V = 0, tf = 0, tfr = 0;
  const st = s.state;
  for (let i = 0; i < world.n; i++) {
    if (!world.inhabited[i]) continue;
    V += o._curV[i];
    if (st.fallDay[i] >= 0 && st.fallDay[i] <= E) { tf++; if (!world.point[i]) tfr++; }
  }
  assert.ok(Math.abs(r.world.cases[1] - V) <= 1e-9 * V);
  assert.deepEqual([r.world.fallen[1], r.world.fallenRule[1]], [tf, tfr]);
  // gaps: announced countries of 1M+, never silent ones, by victims − cases, at most 5
  assert.ok(r.gaps.length >= 1 && r.gaps.length <= 5);
  let prev = Infinity;
  for (const g of r.gaps) {
    const i = idx(g.key);
    assert.ok(world.pop0[i] >= 1e6 && st.announceDay[i] >= 0 && st.announceDay[i] <= E, g.key);
    assert.ok(g.victims - g.cases <= prev); prev = g.victims - g.cases;
    assert.equal(g.cases, o.view(E).cases[i]);
    assert.equal(g.ratio, g.victims / g.cases);
  }
  // cover-ups only where announceDay > detectDay, all of them
  const want = [];
  for (let i = 0; i < world.n; i++) if (st.detectDay[i] >= 0 && st.announceDay[i] > st.detectDay[i] && st.announceDay[i] <= E) want.push(world.countries[i].key);
  assert.deepEqual(r.coverups.map((c) => c.key).sort(), want.sort());
  for (const c of r.coverups) { assert.equal(c.days, c.announceDay - c.detectDay); assert.ok(c.victims >= 0 && c.firstReport >= 1); }
  // silent: reached by E and never announced; coveredUp counts detectDay ≥ 0
  let sc = 0, cu = 0, fell = 0;
  for (let i = 0; i < world.n; i++) {
    if (!world.inhabited[i] || !(st.firstDay[i] >= 0) || (st.announceDay[i] >= 0 && st.announceDay[i] <= E)) continue;
    sc++; if (st.detectDay[i] >= 0) cu++; if (st.fallDay[i] >= 0) fell++;
  }
  assert.deepEqual([r.silent.count, r.silent.coveredUp, r.silent.fell], [sc, cu, fell]);
  assert.equal(r.frozen.count, o.world.noData[E]);
  // E under runOn is endedAt.day
  const ro = watched(P("sprinter", { runOn: true, maxDays: 400 }), 1, "076", { history: false }).run();
  assert.ok(ro.sim.endedAt && ro.sim.outcome.day === 400 && ro.sim.endedAt.day < 400);
  const rr = ro.obs.reveal();
  assert.equal(rr.day, ro.sim.endedAt.day);
  assert.equal(rr.world.deaths[1], ro.obs._tD[rr.day]);
  assert.deepEqual(rr.world.cases[0], ro.obs.world.cases[rr.day]);
  // true dead is Σ(C + X) on day E, not the sum of each country's running maximum: on Revenant from Brazil, seed 1, the
  // two differ (a corpse that rises again leaves C + X), so this check tells them apart (R-O review, S3)
  const rv = watched(P("revenant"), 1, "076", { history: false }).run();
  const rvR = rv.obs.reveal(), rvDead = rv.sim.outcome.summary.dead;
  assert.equal(rvR.day, rv.sim.outcome.day);
  assert.ok(Math.abs(rvR.world.deaths[1] - rvDead) <= 1e-9 * rvDead, `${rvR.world.deaths[1]} against ${rvDead}`);
  let rvMax = 0;
  for (let i = 0; i < world.n; i++) rvMax += rv.obs._snapD[i];
  assert.ok(Math.abs(rvMax - rvDead) > 1e-9 * rvDead, "the running-maximum sum must differ here, or the check above proves nothing");
  // a floor-only country: its only report is the 1-case floor, so its ratio is null; gaps are ranked by victims − cases
  // with no filter (plan section 3.9), so an announced country whose only case was imported (V 0) still ranks, last
  const fx = fixture([{ key: "FLO", pop0: 3e6, health: 0.1, gov: 0.1 }, { key: "BIG", pop0: 4e7, health: 0.8, gov: 0.8 },
    { key: "IMP", pop0: 2e6, health: 0.5, gov: 0.5 }], { maxDays: 60 });
  const fs = fx.state;
  const apply = (t) => {
    setTruth(fx, 0, t < 10 ? 1 : 2e5, 0, t < 10 ? 1 : 5e4); setTruth(fx, 1, 1e4 * t, 100 * t, 500 * t); setTruth(fx, 2, 0, 0, 0);
    if (t === 2) for (const i of [0, 1, 2]) { fs.status[i] = ST.DETECTED; fs.detectDay[i] = 2; fs.announceDay[i] = 2; fs.firstDay[i] = 1; }
    if (t === 3) fs.status[0] = ST.COLLAPSED; // frozen at its first report
  };
  apply(0);
  const ox = ZOfficial.observe(fx);
  for (let t = 1; t <= 60; t++) { fx.day = t; apply(t); ox.sample(); }
  fx.outcome = { day: 60 };
  const rx = ox.reveal();
  const flo = rx.gaps.find((g) => g.key === "FLO");
  assert.ok(flo && flo.ratio === null && flo.cases === 1, JSON.stringify(rx.gaps));
  assert.ok(rx.gaps.find((g) => g.key === "BIG").ratio > 1);
  assert.deepEqual(rx.gaps.map((g) => g.key), ["BIG", "FLO", "IMP"]);
  assert.deepEqual(rx.gaps[2], { key: "IMP", cases: 1, victims: 0, ratio: null });
  assert.deepEqual(rx.frozen, { count: 1, cases: 1, victims: 2e5 });
  // U1: a country whose counted cases stay 0 (no victims of its own: V 0) while it reports dead (zombies and travellers
  // from abroad die there) publishes its dead as its cases; humans left subtract them, and its ratio is 0, not null
  const fdx = fixture([{ key: "DTH", pop0: 2e6, health: 0.5, gov: 0.5 }], { maxDays: 40 });
  const ds = fdx.state;
  const applyD = (t) => {
    setTruth(fdx, 0, 0, 300 * t, 0);
    if (t === 2) { ds.status[0] = ST.DETECTED; ds.detectDay[0] = 2; ds.announceDay[0] = 2; ds.firstDay[0] = 1; }
  };
  applyD(0);
  const od = ZOfficial.observe(fdx), recD = newRec(fdx);
  recLive(recD, fdx, 0);
  for (let t = 1; t <= 40; t++) { fdx.day = t; applyD(t); od.sample(); recLive(recD, fdx, t); }
  checked(od, recD, fdx, "U1 fixture: ");
  fdx.outcome = { day: 40 };
  const vd = od.view(40), rdx = od.reveal(), rpd = od.reports("DTH");
  assert.ok(od._casesRaw[0] === 0 && vd.deaths[0] > 1, `counted ${od._casesRaw[0]}, dead ${vd.deaths[0]}`);
  assert.deepEqual([vd.cases[0], vd.humans[0], od.world.cases[40], od.world.humans[40]], [vd.deaths[0], 2e6 - vd.deaths[0], vd.deaths[0], 2e6 - vd.deaths[0]]);
  for (let k = 0; k < rpd.pub.length; k++) assert.equal(rpd.cases[k], Math.max(1, rpd.deaths[k]), `report ${k}`);
  assert.deepEqual(rdx.gaps, [{ key: "DTH", cases: vd.deaths[0], victims: 0, ratio: 0 }]);
  assert.equal(rdx.world.cases[0], vd.deaths[0]);
  // a cover-up's victims are V at announceDay: a re-sample on the announcement day (a mid-run seedOutbreak) refreshes
  // them after the first report was published; the first report itself stands (R-O review, S1)
  const fc = fixture([{ key: "COV", pop0: 5e6, health: 0.5, gov: 0.5 }], { maxDays: 40 });
  const cs = fc.state;
  const applyC = (t) => {
    setTruth(fc, 0, t > 5 ? 1500 + 100 * t : 100 * t, 0, t > 5 ? 900 + 50 * t : 50 * t);
    if (t === 1) cs.firstDay[0] = 1;
    if (t === 2) { cs.status[0] = ST.DETECTED; cs.detectDay[0] = 2; }
    if (t === 5) cs.announceDay[0] = 5;
  };
  applyC(0);
  const oc = ZOfficial.observe(fc);
  for (let t = 1; t <= 40; t++) {
    fc.day = t; applyC(t); oc.sample();
    if (t === 5) { setTruth(fc, 0, 1500, 0, 900); oc.sample(); } // the re-sample of day 5, with more victims
  }
  fc.outcome = { day: 40 };
  const rc = oc.reveal();
  assert.equal(rc.coverups.length, 1);
  assert.equal(rc.coverups[0].victims, 1500);
  assert.equal(rc.coverups[0].days, 3);
  assert.equal(rc.coverups[0].firstReport, oc.reports("COV").cases[0]);
  assert.ok(rc.coverups[0].firstReport <= 500, "the first report was published before the re-sample, from V 500");
});
