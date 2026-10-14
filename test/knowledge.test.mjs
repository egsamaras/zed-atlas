// SPEC §7.1 (package 9, "governments act on their own figures"; docs/package-9-plan.md sections 3, 4 and 10; owner E): the
// government's own count (src/sim.js, Sim.prototype._knowStep) and the decisions that read it, P9-0 … P9-6.
//  - P9-0 (L1, the option off) and P9-1 (L2, responses off) compare src/sim.js with tools/baseline-v7/sim.js. They run in
//    a child process under V8's --no-maglev-escape-analysis (SPEC Appendix A24; NODE_OPTIONS refuses it), which states
//    its flags on its first line, as P5-1's child does; the child also runs under tools/heldout-guard.mjs and uses no
//    held-out origin (P9-1 seeds COVID's and H1N1's instrument origins only). The child also runs P9-4's option-on event
//    comparison, which this process runs at V8's defaults: a difference at the defaults only is the V8 fault reaching
//    the shipped engine (docs/v8-maglev-fault.md), to be stopped and reported, never masked with the flag.
//  - P9-1b, P9-2 … P9-6 run here, at V8's defaults like every other test.
//  - P9-5's mechanisms use hand-set simulations: a one-pool world (regions: false) without international movement
//    (intl: false), so a country's outbreak can be zeroed by hand and stays zero, with a second outbreak elsewhere so
//    the world is not empty (except where the empty world is the case under test).
// Budget: ≤ 25 s alone (plan §7).
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { buildZData } from "../tools/zdata.mjs";

const require = createRequire(import.meta.url);
const root = resolve(fileURLToPath(import.meta.url), "../..");
const THIS = fileURLToPath(import.meta.url);
const FLAG = "--no-maglev-escape-analysis";
const CHILD = process.env.ZED_P9_CHILD === "1";
const ZSim = require("../src/sim.js");
const zdata = await buildZData({ root, quiet: true });
const zText = JSON.stringify(zdata);
const world = ZSim.createWorld(JSON.parse(zText));
const K = ZSim.CONSTANTS, ST = ZSim.STATUS, LOCK_Z = K.LOCK_Z;
const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
const KN = ["_knRing", "_knN", "_knPub", "_knAsOf", "_knT0", "_knAct", "_knDown", "_knDownPrev", "_knSeed", "_knOff", "_knLag",
  "_knBase", "_knLockPub", "_knLockAsOf", "_knLockAct", "_knLast"];
const knKeys = (sim) => Object.keys(sim).filter((k) => k.startsWith("_kn"));
const sha = (s) => createHash("sha256").update(s).digest("hex");
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const idx = (key) => world.indexOf(key);

// ------------------------------------------------------------------ shared by the child and this process
// A digest of an object graph: typed arrays by bytes, numbers exactly, objects by keys in order, Maps by entries; the
// simulation's own keys for which skip(key) holds are left out (P9-6), and the world by reference.
function digest(sim, skip = () => false) {
  const h = createHash("sha256"), seen = new Map();
  const walk = (v) => {
    const t = typeof v;
    if (v === null || v === undefined) { h.update(String(v)); return; }
    if (t === "number") { h.update("n" + (Object.is(v, -0) ? "-0" : String(v))); return; }
    if (t === "string") { h.update(`s${v.length}:${v}`); return; }
    if (t === "boolean") { h.update(v ? "T" : "F"); return; }
    if (t === "function") { h.update("f"); return; }
    if (v === sim.world) { h.update("world"); return; }
    if (seen.has(v)) { h.update("@" + seen.get(v)); return; }
    seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) { h.update(`${v.constructor.name}${v.length}`); h.update(bytes(v)); return; }
    if (v instanceof Map) { h.update("M" + v.size); for (const [k, x] of v) { walk(k); walk(x); } return; }
    if (Array.isArray(v)) { h.update("A" + v.length); for (const x of v) walk(x); return; }
    const keys = Object.keys(v);
    h.update("O" + keys.join(","));
    for (const k of keys) { if (v === sim && skip(k)) continue; walk(v[k]); }
  };
  walk(sim);
  return h.digest("hex");
}

// Two runs stepped in lockstep to their outcomes, compared (P9-0, P9-1): outcome, flight records, history, hist, events
// and event data, the streams; returns the first difference or null.
function compareRuns(a, b, tag) {
  const fl = (f) => JSON.stringify(f);
  const ha = createHash("sha256"), hb = createHash("sha256");
  let guard = 0;
  while (!a.outcome || !b.outcome) {
    if (++guard > 6000) return `${tag}: no outcome`;
    a._stepOne(); b._stepOne();
    ha.update(a.flights.map(fl).join(";") + "|"); hb.update(b.flights.map(fl).join(";") + "|");
  }
  if (JSON.stringify(a.outcome) !== JSON.stringify(b.outcome)) return `${tag}: outcome ${a.outcome.type}/${a.outcome.day} vs ${b.outcome.type}/${b.outcome.day}`;
  if (ha.digest("hex") !== hb.digest("hex")) return `${tag}: flight records`;
  if (JSON.stringify(a.params) !== JSON.stringify(b.params)) return `${tag}: params`;
  for (const k of Object.keys(b.history)) if (Buffer.compare(bytes(a.history[k]), bytes(b.history[k])) !== 0) return `${tag}: history.${k}`;
  if (!!a.hist !== !!b.hist) return `${tag}: hist present in one only`;
  if (b.hist) for (const k of Object.keys(b.hist)) if (b.hist[k] && Buffer.compare(bytes(a.hist[k]), bytes(b.hist[k])) !== 0) return `${tag}: hist.${k}`;
  const ev = (s) => s.events.map((e) => [e.day, e.type, e.key, e.text, e.pri].join("|")).join("\n");
  if (ev(a) !== ev(b)) return `${tag}: events`;
  if (JSON.stringify(a.events.map((e) => e.data)) !== JSON.stringify(b.events.map((e) => e.data))) return `${tag}: event data`;
  for (const k of ["_arng", "_rng", "_orng", "_drng", "_grng", "_rrng"]) if (b[k] && Buffer.compare(bytes(a[k]), bytes(b[k])) !== 0) return `${tag}: stream ${k}`;
  for (const k of Object.keys(b.state)) if (ArrayBuffer.isView(b.state[k]) && Buffer.compare(bytes(a.state[k]), bytes(b.state[k])) !== 0) return `${tag}: state.${k}`;
  return null;
}

// P9-4's option-on event comparison: each preset from Brazil, seed 1, run to day 40, cloned, and both run to the outcome.
// The events (with the lockdown basis) are compared between the run and its clone, and with their JSON taken right after
// each step that emitted them (an event rewritten after it was emitted, the V8 fault's signature, shows there).
function eventRuns(Z, w) {
  const out = {};
  const snap = (s, arr) => { for (let k = arr.length; k < s.events.length; k++) arr.push(JSON.stringify(s.events[k])); };
  for (const id of Z.PRESET_ORDER) {
    const a = Z.createSim(w, { ...Z.DEFAULT_PARAMS, ...Z.PRESETS[id].params }, 1, { history: false });
    a.seedOutbreak("076", 5);
    const sa = [];
    snap(a, sa);
    while (a.day < 40 && !a.outcome) { a._stepOne(); snap(a, sa); }
    const c = a.clone(), sc = sa.slice();
    while (!a.outcome || !c.outcome) {
      if (!a.outcome) { a._stepOne(); snap(a, sa); }
      if (!c.outcome) { c._stepOne(); snap(c, sc); }
    }
    const ja = JSON.stringify(a.events), jc = JSON.stringify(c.events);
    const kn = KN.every((k) => (k === "_knLast" ? a[k] === c[k] : Buffer.compare(bytes(a[k]), bytes(c[k])) === 0));
    out[id] = { hash: sha(ja), events: a.events.length, lockdowns: a.events.filter((e) => e.type === "lockdown").length,
      withBasis: a.events.filter((e) => e.type === "lockdown" && e.data.basis).length, cloneSame: ja === jc && kn,
      asEmitted: ja === `[${sa.join(",")}]` && jc === `[${sc.join(",")}]`, outcome: `${a.outcome.type}/${a.outcome.day}` };
  }
  return out;
}

// ------------------------------------------------------------------ the child (P9-0, P9-1, P9-4 under the V8 flag)
async function childMain() {
  console.log(`knowledge: running under ${process.execArgv.includes(FLAG) ? FLAG : "V8's defaults"} (process.execArgv ${JSON.stringify(process.execArgv)}; node ${process.version}, V8 ${process.versions.v8})`);
  const V7 = require("../tools/baseline-v7/sim.js");
  const wN = ZSim.createWorld(JSON.parse(zText)), wO = V7.createWorld(JSON.parse(zText));
  const out = { p90: { runs: 0, diffs: [], members: 0 }, p91: { runs: 0, diffs: [], members: 0, origins: [] }, p94: null };
  // P9-0: ownFigures false, every preset × Brazil, India, Nigeria × seeds 1-2, full history
  for (const id of ZSim.PRESET_ORDER) for (const pz of ["076", "356", "566"]) for (const seed of [1, 2]) {
    const p = P(id, { ownFigures: false });
    const a = ZSim.createSim(wN, p, seed), b = V7.createSim(wO, p, seed);
    a.seedOutbreak(pz, 5); b.seedOutbreak(pz, 5);
    if (a.params.ownFigures !== false) out.p90.diffs.push(`${id}/${pz}/${seed}: params.ownFigures ${a.params.ownFigures}`);
    const d = compareRuns(a, b, `P9-0 ${id}/${pz}/${seed}`);
    if (d) out.p90.diffs.push(d);
    out.p90.members += knKeys(a).length + (a._knowStep(a.day) === false ? 0 : 1);
    out.p90.runs++;
  }
  // P9-1: ownFigures true, responses off: the COVID and H1N1 instrument settings (tools/realism.mjs: EPI_STRAIN, Lax travel,
  // 20 bitten in the origin's documented region, 450 days), seeds 1-3; and every preset from Brazil
  const { EPI_STRAIN, ORIGIN_UNITS, context, originRegion } = await import(pathToFileURL(resolve(root, "tools/realism.mjs")).href);
  const ctx = context({ ZSim, world: wN, root });
  for (const [name, iso, month] of [["covid", "CHN", 12], ["h1n1", "MEX", 4]]) {
    const o = originRegion(ctx, iso, ORIGIN_UNITS[name]);
    out.p91.origins.push(`${name}: ${iso} region ${o.region} (${o.name}; ${o.status})`);
    const key = wN.countries[wN.indexOf(ctx.isoKey.get(iso))].key;
    for (let seed = 1; seed <= 3; seed++) {
      const p = { ...ZSim.DEFAULT_PARAMS, ...EPI_STRAIN, responses: false, travelPolicy: 0, startMonth: month, maxDays: 450, ownFigures: true };
      const a = ZSim.createSim(wN, p, seed, { history: false }), b = V7.createSim(wO, p, seed, { history: false });
      const reg = o.r >= 0 ? { region: o.region } : undefined;
      a.seedOutbreak(key, 20, reg); b.seedOutbreak(key, 20, reg);
      const d = compareRuns(a, b, `P9-1 ${name}/seed ${seed}`);
      if (d) out.p91.diffs.push(d);
      out.p91.members += knKeys(a).length + (a._knowStep(a.day) === false ? 0 : 1);
      out.p91.runs++;
    }
  }
  for (const id of ZSim.PRESET_ORDER) {
    const p = P(id, { responses: false, ownFigures: true });
    const a = ZSim.createSim(wN, p, 1), b = V7.createSim(wO, p, 1);
    a.seedOutbreak("076", 5); b.seedOutbreak("076", 5);
    const d = compareRuns(a, b, `P9-1 ${id}/076/1`);
    if (d) out.p91.diffs.push(d);
    out.p91.members += knKeys(a).length + (a._knowStep(a.day) === false ? 0 : 1);
    out.p91.runs++;
  }
  out.p94 = eventRuns(ZSim, wN);
  console.log(JSON.stringify(out));
}

if (CHILD) await childMain();
else registerTests((await import("node:test")).default);

// ------------------------------------------------------------------ this process
function registerTests(test) {
  // the child starts at once and runs beside the in-process tests
  let childRun = null;
  const child = () => childRun || (childRun = new Promise((done) => {
    const env = { ...process.env, ZED_P9_CHILD: "1" };
    delete env.NODE_TEST_CONTEXT;
    const args = [FLAG, "--import", pathToFileURL(resolve(root, "tools/heldout-guard.mjs")).href, THIS];
    execFile(process.execPath, args, { cwd: root, env, maxBuffer: 1 << 26, timeout: 300000 },
      (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut }));
  }));
  child();
  const childResult = async () => {
    const { code, stdout, stderr } = await child();
    const lines = stdout.trimEnd().split("\n");
    assert.match(lines[0] || "", /^knowledge: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"/,
      `the child does not report running under ${FLAG} (exit ${code}):\n${stdout}${stderr}`);
    let res = null;
    try { res = JSON.parse(lines[lines.length - 1]); } catch { /* reported below */ }
    assert.ok(res, `no result line from the child (exit ${code}):\n${stdout}${stderr}`);
    assert.equal(code, 0, `the child exited with ${code}:\n${stderr}`);
    return res;
  };

  // ---------------------------------------------------------------- L1, L2 (the child)
  test("P9-0. option off (L1, under the V8 flag): ownFigures: false gives tools/baseline-v7/sim.js's results (every preset × Brazil, India, Nigeria × seeds 1-2: outcome, flights, history, hist, events and data, streams); no _kn* member", async () => {
    const r = (await childResult()).p90;
    console.log(`# P9-0: ${r.runs} runs, ${r.diffs.length} differences`);
    assert.equal(r.runs, 24);
    assert.deepEqual(r.diffs, []);
    assert.equal(r.members, 0, "_kn* members or a working _knowStep with the option off");
  });

  test("P9-1. responses off (L2, under the V8 flag): with ownFigures on, the COVID and H1N1 instrument settings (seeds 1-3) and every preset from Brazil give tools/baseline-v7/sim.js's results; no _kn* member", async () => {
    const r = (await childResult()).p91;
    console.log(`# P9-1: ${r.runs} runs, ${r.diffs.length} differences; origins ${r.origins.join("; ")}`);
    assert.equal(r.runs, 10);
    assert.deepEqual(r.diffs, []);
    assert.equal(r.members, 0, "_kn* members or a working _knowStep with responses off");
    for (const o of r.origins) assert.match(o, /the region holding (CHN-1807|MEX-2734)/, "the instrument's documented origin region");
  });

  test("P9-1b. responses off, in-process (structural): for every inhabited origin, no _kn* own property exists and _knowStep returns at once leaving the simulation unchanged; ownFigures off likewise; neither flag can change mid-run", () => {
    let origins = 0;
    for (let i = 0; i < world.n; i++) {
      if (!world.inhabited[i]) continue;
      const key = world.countries[i].key;
      const s = ZSim.createSim(world, P("lurker", { responses: false }), 1 + (i % 3), { history: false });
      s.seedOutbreak(key, 20);
      s.step(3);
      assert.deepEqual(knKeys(s), [], `${key}: _kn* members with responses off`);
      const before = origins % 20 === 0 ? digest(s) : null; // the deep comparison on every 20th origin
      assert.equal(s._knowStep(s.day), false, `${key}: _knowStep did not return at once`);
      if (before) assert.equal(digest(s), before, `${key}: _knowStep changed the simulation`);
      origins++;
    }
    assert.equal(origins, world.inhabitedCount);
    const off = ZSim.createSim(world, P("shambler", { ownFigures: false }), 1, { history: false });
    off.seedOutbreak("076", 5); off.step(5);
    assert.deepEqual(knKeys(off), []);
    assert.equal(off._knowStep(off.day), false);
    const on = ZSim.createSim(world, P("shambler"), 1, { history: false });
    assert.deepEqual(knKeys(on).sort(), [...KN].sort(), "the option on holds exactly the plan's members");
    for (const k of ["ownFigures", "responses"]) assert.throws(() => on.setParams({ [k]: false }), /cannot be changed mid-run/, k);
  });

  // ---------------------------------------------------------------- L3 the independent check
  // The observer (src/official.js, unmodified) on a façade of the simulation whose state.announceDay is state.detectDay
  // (P9-2a), and on the simulation itself (P9-2b), both sampled as the page samples: on day 0, after every seedOutbreak
  // and after every step(1).
  function facade(sim) {
    const st = {};
    for (const k of Object.keys(sim.state)) Object.defineProperty(st, k, { enumerable: true, get: () => sim.state[k === "announceDay" ? "detectDay" : k] });
    return { get day() { return sim.day; }, get seed() { return sim.seed; }, get params() { return sim.params; }, get _govDown() { return sim._govDown; },
      get outcome() { return sim.outcome; }, get endedAt() { return sim.endedAt; }, get hist() { return sim.hist; }, get world() { return sim.world; },
      state: st };
  }
  const ZOfficial = require("../src/official.js");
  const tally = { runs: 0, countryDays: 0, mismatchA: 0, firstA: [], reports: 0, kinds: [0, 0, 0, 0, 0], resamples: 0, reseeded: 0,
    sameDay: 0, sameDayDays: 0, mismatchB: 0, firstB: [], detected: 0, handSet: [] };
  function knowRun(params, seed, pz, { count = 5, midSeed = null, reseedCleared = false, also = null, onDay = null } = {}) {
    const sim = ZSim.createSim(world, params, seed, { history: false });
    const oA = ZOfficial.observe(facade(sim)), oB = ZOfficial.observe(sim);
    const n = world.n, inh = world.inhabited, badB = new Int32Array(n), days = new Int32Array(n);
    const sample = (resample) => {
      const before = oA._nrep.slice();
      oA.sample(); oB.sample();
      if (resample) tally.resamples++;
      for (let i = 0; i < n; i++) {
        if (!inh[i]) continue;
        tally.countryDays++; days[i]++;
        if (oA._nrep[i] > before[i]) { tally.reports++; tally.kinds[oA._kind[i]]++; }
        const a = oA._nrep[i] !== sim._knN[i] || oA._pubDay[i] !== sim._knPub[i] || oA._asOf[i] !== sim._knAsOf[i] ||
          oA._t0[i] !== sim._knT0[i] || !Object.is(oA._active[i], sim._knAct[i]);
        if (a) { tally.mismatchA++; if (tally.firstA.length < 5) tally.firstA.push(`${world.countries[i].key} day ${sim.day}: observer ${oA._nrep[i]}/${oA._pubDay[i]}/${oA._asOf[i]}/${oA._active[i]} vs count ${sim._knN[i]}/${sim._knPub[i]}/${sim._knAsOf[i]}/${sim._knAct[i]}`); }
        const b = oB._nrep[i] !== sim._knN[i] || oB._pubDay[i] !== sim._knPub[i] || oB._asOf[i] !== sim._knAsOf[i] || !Object.is(oB._active[i], sim._knAct[i]);
        if (b) badB[i]++;
      }
    };
    sample(false);                    // day 0, before the seeding
    sim.seedOutbreak(pz, count); sample(true);
    if (also) { sim.seedOutbreak(also, 1000); sample(true); }
    let reseeded = false;
    while (!sim.outcome) {
      sim.step(1); sample(false);
      if (midSeed && sim.day === midSeed.day && !sim.outcome) { sim.seedOutbreak(midSeed.key, 5); sample(true); }
      if (onDay && !sim.outcome && onDay(sim)) sample(true); // a hand-set change between days (true: it seeded, so re-sample)
      if (reseedCleared && !reseeded && !sim.outcome) {
        for (let i = 0; i < n; i++) {
          if (sim.state.status[i] !== ST.CLEARED || sim.state.detectDay[i] < 0) continue;
          sim.seedOutbreak(world.countries[i].key, 5);
          assert.equal(sim.state.status[i], ST.DETECTED, "a re-seeded Cleared country that had detected knows at once");
          sample(true); reseeded = true; tally.reseeded++;
          break;
        }
      }
    }
    // P9-2b: countries that announced on their detection day
    const st = sim.state;
    for (let i = 0; i < n; i++) {
      if (!inh[i] || st.detectDay[i] < 0) continue;
      tally.detected++;
      if (st.announceDay[i] !== st.detectDay[i]) continue;
      tally.sameDay++; tally.sameDayDays += days[i];
      if (badB[i]) { tally.mismatchB += badB[i]; if (tally.firstB.length < 5) tally.firstB.push(`${world.countries[i].key}: ${badB[i]} days`); }
    }
    tally.runs++;
    return sim;
  }

  test("P9-2. independent check (L3): (a) the count equals ZOfficial on a façade whose announceDay is detectDay (reports, day, data day, ramp start, active, bitwise) on every country-day; (b) for countries that announced on their detection day it equals the unmodified fog view", () => {
    for (const id of ZSim.PRESET_ORDER) for (const pz of ["076", "356"]) for (const seed of [1, 2]) knowRun(P(id), seed, pz);
    knowRun(P("shambler"), 1, "076", { midSeed: { day: 30, key: "356" } });
    knowRun(P("lurker"), 3, "076", { reseedCleared: true });
    // contact lost and regained (rule d), hand-set in a one-pool world without international movement (as P9-5): Italy is
    // set COLLAPSED three days into martial law, (1) with its outbreak zeroed, so it clears (a resumption report) and is
    // then re-seeded, and (2) as it is (it falls while collapsed: contact is never regained)
    const it = idx("380");
    for (const zero of [true, false]) {
      let at = -1, phase = 0;
      knowRun(P("shambler", { regions: false, intl: false }), 1, "380", { count: 200, also: "076", onDay: (sim) => {
        const s_ = sim.state.status[it];
        if (phase === 0 && s_ === ST.LOCKDOWN && at < 0) at = sim.day + 3;
        if (phase === 0 && sim.day === at) {
          sim.state.status[it] = ST.COLLAPSED; sim.state.collapseDay[it] = sim.day; sim._lowDays[it] = 0;
          if (zero) { sim._nE1[it] = 0; sim._nE2[it] = 0; sim._nZ[it] = 0; sim._nC[it] = 0; }
          phase = 1;
        } else if (phase === 1 && s_ !== ST.COLLAPSED) {
          tally.handSet.push(`${zero ? "zeroed" : "as it was"}: ${ZSim.STATUS_LABEL[s_]} on day ${sim.day}`);
          phase = 2;
          if (s_ === ST.CLEARED) { sim.seedOutbreak("380", 200); return true; }
        }
        return false;
      } });
    }
    const t = tally;
    console.log(`# P9-2: ${t.runs} runs, ${t.countryDays} country-days, ${t.reports} reports (a ${t.kinds[1]}, d ${t.kinds[2]}, c ${t.kinds[3]}, b ${t.kinds[4]}), ` +
      `${t.resamples} re-samples, ${t.reseeded} re-seeded Cleared; (a) ${t.mismatchA} mismatches; (b) ${t.sameDay} of ${t.detected} detected countries ` +
      `announced that day, ${t.sameDayDays} country-days, ${t.mismatchB} mismatches; hand-set: ${t.handSet.join(", ")}`);
    assert.equal(t.mismatchA, 0, t.firstA.join("\n"));
    assert.equal(t.mismatchB, 0, t.firstB.join("\n"));
    assert.equal(t.runs, 20);
    assert.equal(t.handSet.length, 2, "both hand-set collapses ended");
    assert.equal(t.reseeded, 1, "a Cleared country that had detected was re-seeded");
    assert.ok(t.kinds[1] > 100 && t.kinds[4] > 1000 && t.kinds[3] > 0 && t.kinds[2] > 0, `report kinds ${t.kinds.join(",")}`);
    assert.ok(t.sameDay > 100 && t.sameDay < t.detected, "both announcements on the detection day and cover-ups occur");
  });

  // ---------------------------------------------------------------- L4 constants
  test("P9-3. constants (L4): _internal.REPORT's 13 copied keys equal ZOfficial.CONSTANTS; RING (16) > LAG_MAX; frozen; VERSION 5; the hidden hook ownFigures", () => {
    const R = ZSim._internal.REPORT, C = ZOfficial.CONSTANTS;
    const COPIED = ["CADENCE", "LAG_MIN", "LAG_MAX", "A_LO", "A_HI", "A_POW", "STEALTH_K", "SURV_POW", "A_CAP", "RAMP0_C", "RAMP_DAYS", "NOISE", "SALT"];
    assert.deepEqual(Object.keys(R), [...COPIED, "RING"]);
    for (const k of COPIED) assert.ok(Object.is(R[k], C[k]), `${k}: ${R[k]} vs ${C[k]}`);
    assert.equal(R.RING, 16);
    assert.ok(R.RING > R.LAG_MAX);
    assert.ok(Object.isFrozen(R));
    assert.equal(ZSim.VERSION, "5");
    // the hidden hook: last in DEFAULT_PARAMS, normalised with `!== false`, not a lever, not in scenario codes
    assert.equal(ZSim.DEFAULT_PARAMS.ownFigures, true);
    assert.equal(Object.keys(ZSim.DEFAULT_PARAMS).at(-1), "ownFigures");
    assert.ok(!ZSim.PARAM_META.some((m) => m.key === "ownFigures"));
    const mk = (x) => ZSim.createSim(world, { ...P("shambler"), ...x }, 1, { history: false }).params.ownFigures;
    assert.equal(mk({ ownFigures: false }), false);
    assert.equal(mk({ ownFigures: undefined }), true);
    assert.equal(mk({ ownFigures: "false" }), true, "only the boolean false turns it off");
    assert.equal(ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker", { ownFigures: false }) }), ZSim.encode({ patientZero: "076", seed: 3, params: P("lurker") }));
    // the per-country values equal the observer's
    const s = ZSim.createSim(world, P("shambler"), 4242, { history: false }), o = ZOfficial.observe(s);
    for (let i = 0; i < world.n; i++) {
      assert.equal(s._knSeed[i], o._seedI[i]); assert.equal(s._knOff[i], o._off[i]);
      if (world.inhabited[i]) { assert.equal(s._knLag[i], o._lagC[i]); assert.ok(Object.is(s._knBase[i], o._baseC[i]), `${i} base`); }
    }
  });

  // ---------------------------------------------------------------- L5 clones and paths
  test("P9-4. clones and paths (L5): a clone on day 40 continues identically, its _kn* arrays included (copies, not shared); events as emitted (V8 defaults here, the flag in the child); runHeadless equals createSim with step(1); the count's memory ≤ 40 KB", async () => {
    const here = eventRuns(ZSim, world);
    for (const [id, r] of Object.entries(here)) {
      console.log(`# P9-4 ${id}: ${r.outcome}, ${r.events} events, ${r.lockdowns} lockdowns (${r.withBasis} with basis), clone ${r.cloneSame}, as emitted ${r.asEmitted}`);
      assert.ok(r.lockdowns > 0 && r.withBasis === r.lockdowns, `${id}: every lockdown carries its basis`);
    }
    const there = (await childResult()).p94;
    for (const id of ZSim.PRESET_ORDER) {
      assert.ok(there[id].cloneSame && there[id].asEmitted, `${id}: the child (under ${FLAG}) differs: ${JSON.stringify(there[id])}`);
      const ok = here[id].cloneSame && here[id].asEmitted && here[id].hash === there[id].hash;
      assert.ok(ok, `${id}: the event comparison differs at V8's defaults only (here ${JSON.stringify(here[id])}, under the flag ${JSON.stringify(there[id])}): ` +
        "the V8 fault may have reached the shipped engine (docs/v8-maglev-fault.md); stop and report, never mask it with the flag (plan §4)");
    }
    // the clone's arrays are its own
    const a = ZSim.createSim(world, P("lurker"), 2, { history: false });
    a.seedOutbreak("076", 5); a.runTo(60);
    const c = a.clone();
    for (const k of KN) if (k !== "_knLast") { assert.notEqual(c[k], a[k], k); assert.ok(Buffer.compare(bytes(c[k]), bytes(a[k])) === 0, k); }
    const keep = a._knAct.slice();
    c._knAct.fill(123);
    assert.ok(Buffer.compare(bytes(a._knAct), bytes(keep)) === 0, "writing the clone's count leaves the original's");
    // runHeadless = createSim + seedOutbreak + step(1) until the outcome
    for (const id of ZSim.PRESET_ORDER) {
      const h = ZSim.runHeadless(world, P(id), 1, "076");
      const s = ZSim.createSim(world, P(id), 1, { history: false });
      s.seedOutbreak("076", 5);
      while (!s.outcome) s.step(1);
      const o = s.outcome.summary;
      assert.deepEqual(h, { outcome: s.outcome.type, humansLeftFrac: o.humansLeftFrac, zombiesPeak: o.zombiesPeak, countriesReached: o.countriesReached,
        countriesFallen: o.countriesFallen, endDay: s.outcome.day, countriesReachedRule: o.countriesReachedRule, countriesFallenRule: o.countriesFallenRule,
        regionsOverrun: h.regionsOverrun, regionsFallen: h.regionsFallen }, id);
    }
    // memory: the count's arrays
    const m = KN.filter((k) => k !== "_knLast").reduce((t, k) => t + a[k].byteLength, 0);
    console.log(`# P9-4 memory: ${m} bytes (n ${world.n})`);
    assert.ok(m <= 40000, `${m} bytes`);
  });

  // ---------------------------------------------------------------- the mechanisms (hand-set simulations)
  // A one-pool world without international movement: country X (seeded with 200) and Y (Brazil, 1000), seed 1.
  const scenario = (id, X, { seed = 1, withY = true } = {}) => {
    const s = ZSim.createSim(world, P(id, { regions: false, intl: false }), seed, { history: false });
    s.seedOutbreak(X, 200);
    if (withY) s.seedOutbreak("076", 1000);
    return s;
  };
  const zeroOut = (s, i) => { s._nE1[i] = 0; s._nE2[i] = 0; s._nZ[i] = 0; s._nC[i] = 0; };
  const open = (s, i) => s._nS[i] + s._nE1[i] + s._nE2[i];
  const stepTo = (s, day) => { while (s.day < day) assert.ok(s._stepOne(), `stepped to day ${s.day} of ${day}`); };
  // the first day ≥ from with day ≡ r (mod 7)
  const nextMod = (from, r) => from + ((((r - from) % 7) + 7) % 7);

  test("P9-5 (i)-(iii). martial law reads the count, not the truth: true Z/P above LOCK_Z with the count below orders nothing; a count above orders it (the report recorded); collapse still fires on the truth; a denying government whose count crosses orders martial law and the announcement is forced", () => {
    const X = "380", i = idx("380");
    const s = scenario("shambler", X);
    while (!(s.state.detectDay[i] >= 0 && s._knN[i] >= 1)) assert.ok(s._stepOne());
    assert.equal(s.state.status[i], ST.DETECTED);
    assert.equal(s._lockAt[i], -1);
    const d = s.day, pop0 = world.pop0[i];
    // (i) the truth above LOCK_Z (Z/P 1e-3), the count 0: no order
    const c1 = s.clone();
    c1._knAct[i] = 0; c1._nZ[i] = 1e-3 * open(c1, i) / (1 - 1e-3);
    assert.ok(c1._nZ[i] / (open(c1, i) + c1._nZ[i]) > LOCK_Z);
    c1._stepOne();
    assert.equal(c1._lockAt[i], -1, "no martial law on the truth");
    assert.equal(c1.state.status[i], ST.DETECTED);
    // (i) control: the count above LOCK_Z with no zombies at all orders it, on that report
    const c2 = s.clone();
    const act = 2 * LOCK_Z * pop0, pub = c2._knPub[i], asOf = c2._knAsOf[i];
    c2._knAct[i] = act; c2._nZ[i] = 0;
    c2._stepOne();
    assert.equal(c2._lockAt[i], d + 1 + world.lockLag[i], "martial law scheduled on the count");
    assert.deepEqual([c2._knLockPub[i], c2._knLockAsOf[i], c2._knLockAct[i]], [pub, asOf, act]);
    stepTo(c2, c2._lockAt[i]);
    const ev = c2.events.find((e) => e.type === "lockdown" && e.key === X);
    assert.ok(ev && ev.day === d + 1 + world.lockLag[i], "declared on its day");
    assert.deepEqual(ev.data, { basis: { pub, asOf, active: act } });
    // (i) control: the basis is the report martial law was ordered on, not the latest report at the declaration. Ordered
    // on day e, a weekly report day (e ≡ off mod 7): that day's report is made after the order, so at the declaration
    // (e + lockLag, 1 ≤ lockLag ≤ 5) the latest report is e's, and the event still carries the earlier one
    const c5 = s.clone(), e5 = nextMod(d + 1, c5._knOff[i]), lag5 = world.lockLag[i];
    assert.ok(lag5 >= 1 && lag5 < 7, `lockLag ${lag5}`);
    stepTo(c5, e5 - 1);
    assert.ok(c5.state.status[i] === ST.DETECTED && c5._lockAt[i] < 0, `DETECTED without martial law on day ${e5 - 1}`);
    const act5 = 2 * LOCK_Z * pop0, pub5 = c5._knPub[i], asOf5 = c5._knAsOf[i];
    c5._knAct[i] = act5;
    c5._stepOne();
    assert.equal(c5._lockAt[i], e5 + lag5, "martial law scheduled on day e");
    assert.equal(c5._knPub[i], e5, "day e's weekly report, made after the order");
    stepTo(c5, e5 + lag5);
    const ev5 = c5.events.find((e) => e.type === "lockdown" && e.key === X);
    assert.ok(ev5 && ev5.day === e5 + lag5, "declared on its day");
    const latest = { pub: c5._knPub[i], asOf: c5._knAsOf[i], active: c5._knAct[i] }, recorded = { pub: pub5, asOf: asOf5, active: act5 };
    assert.equal(latest.pub, e5, "the latest report at the declaration is day e's");
    assert.notDeepEqual(latest, recorded, "and it differs from the report the order was made on");
    assert.deepEqual(ev5.data, { basis: recorded }, `the basis is the order's report, not the latest at the declaration (${JSON.stringify(latest)})`);
    console.log(`# P9-5 (i) basis control: ${X} ordered on day ${e5} on the report of day ${pub5}, declared day ${e5 + lag5}; the latest report then: day ${latest.pub}`);
    // (i) and with the option off, the same truth orders it (the v7 rule)
    const off = ZSim.createSim(world, P("shambler", { regions: false, intl: false, ownFigures: false }), 1, { history: false });
    off.seedOutbreak(X, 200); off.seedOutbreak("076", 1000);
    while (!(off.state.detectDay[i] >= 0)) assert.ok(off._stepOne());
    if (off._lockAt[i] < 0 && off.state.status[i] === ST.DETECTED) {
      off._nZ[i] = 1e-3 * open(off, i) / (1 - 1e-3);
      off._stepOne();
      assert.equal(off._lockAt[i], off.day + world.lockLag[i], "the option off orders on the truth");
      const d0 = off.day;
      stepTo(off, off._lockAt[i]);
      assert.deepEqual(off.events.find((e) => e.type === "lockdown" && e.key === X && e.day >= d0).data, {}, "no basis with the option off");
    } else assert.fail("the option-off control has no DETECTED country without martial law");
    // (iii) collapse on the truth (Z/P 0.5) with the count 0
    const c3 = s.clone();
    c3._knAct[i] = 0; c3._nZ[i] = open(c3, i);
    c3._stepOne();
    assert.equal(c3.state.status[i], ST.COLLAPSED, "collapse reads the truth");
    assert.equal(c3.state.collapseDay[i], d + 1);
    assert.equal(c3._lockAt[i], -1);
    // (ii) natural runs: every martial law that forced the announcement was ordered on the government's count while it
    // was still unannounced (its report published on or after detection, before the announcement)
    let forced = 0;
    for (const seed of [1, 2]) {
      const r = ZSim.createSim(world, P("lurker"), seed, { history: false });
      r.seedOutbreak("076", 5);
      while (!r.outcome) r._stepOne();
      for (const e of r.events) {
        if (e.type !== "detected" || e.data.forced !== "lockdown") continue;
        const j = idx(e.key);
        const l = r.events.find((x) => x.type === "lockdown" && x.key === e.key && x.day === e.day);
        assert.ok(l, `${e.key}: a forced announcement on day ${e.day} without martial law`);
        const b = l.data.basis;
        assert.ok(b.active / world.pop0[j] > LOCK_Z, `${e.key}: basis ${JSON.stringify(b)}`);
        assert.ok(b.pub >= r.state.detectDay[j] && b.pub < e.day, `${e.key}: the report of day ${b.pub} (detected ${r.state.detectDay[j]}, martial law ${e.day})`);
        assert.equal(r.state.announceDay[j], e.day, `${e.key}: announced by martial law`);
        forced++;
      }
    }
    console.log(`# P9-5 (ii): ${forced} martial-law orders forced the announcement (Lurker from Brazil, seeds 1-2)`);
    assert.ok(forced >= 5, `${forced} forced announcements`);
    // (ii) hand-set: a denying government whose count is set above LOCK_Z schedules martial law the next day
    const r = ZSim.createSim(world, P("lurker"), 1, { history: false });
    r.seedOutbreak("076", 5);
    let j = -1;
    while (j < 0 && !r.outcome) {
      r._stepOne();
      for (let q = 0; q < world.n; q++) if (r._denying(q) && r._lockAt[q] < 0 && r._knN[q] > 0 && r._knAct[q] / world.pop0[q] <= LOCK_Z) { j = q; break; }
    }
    assert.ok(j >= 0, "a denying country");
    const c4 = r.clone();
    c4._knAct[j] = 3 * LOCK_Z * world.pop0[j];
    c4._stepOne();
    assert.equal(c4._lockAt[j], r.day + 1 + world.lockLag[j], "a denying government orders martial law on its count");
    assert.ok(c4.state.announceDay[j] < 0 || c4.state.announceDay[j] === c4.day, "scheduled while denying (or leaked that day)");
    r._stepOne();
    assert.equal(r._lockAt[j], -1, "the same government without the hand-set count orders nothing");
  });

  test("P9-5 (iv), (v). clearing (D3a): a DETECTED government waits for a zero report whose data day is inside the zero streak (the report made after a day's sweep counts from the next day), also when the latest zero report reads a day before a blip just ahead of the streak; at the boundary, a zero report reading the streak's first day clears and one reading the day before (only the dead) waits; the stale and blip case after martial law: no report after clearing reads the blip, and a reinfected country orders nothing until its count crosses again", () => {
    // (v) DETECTED, before martial law: zeroed at the end of day d chosen so that a weekly report falls on d + 14 (data day
    // d + 14 − lag, inside the streak) and the one before on d + 7 (data day ≤ d, outside): the truth rule clears on
    // d + 14; the count's rule on d + 15, the day after that report. Run for Italy (lag 7) and for Syria (lag 13). With
    // lag 13 the report of d + 14 reads day d + 1, the streak's first day, and on d + 15 the streak is 15 days long: the
    // zero-streak rule (`_knAsOf ≥ t − zeroDays + 1`, from d + 1) clears, while a rule on "the last CLEAR_DAYS days"
    // (`_knAsOf ≥ t − CLEAR_DAYS + 1`, from d + 2) would wait for the report of d + 21. With lag 7 the two agree.
    for (const [X, lag] of [["380", 7], ["760", 13]]) {
      const i = idx(X);
      const s = scenario("shambler", X);
      while (!(s.state.detectDay[i] >= 0 && s._knN[i] >= 1)) assert.ok(s._stepOne());
      const L = s._knLag[i], off = s._knOff[i];
      assert.equal(L, lag, `${X}: lag ${L}`);
      const d = nextMod(s.day, off - 14);
      stepTo(s, d);
      assert.equal(s.state.status[i], ST.DETECTED, `${X}: still DETECTED, no martial law`);
      assert.ok(s._lockAt[i] < 0 && s._knAct[i] / world.pop0[i] <= LOCK_Z, `${X}: no martial law scheduled, the count at or below LOCK_Z`);
      zeroOut(s, i);
      stepTo(s, d + 13);
      assert.equal(s.state.status[i], ST.DETECTED, `${X}: DETECTED on day d + 13`);
      assert.ok(s._knAsOf[i] <= d && s._knAct[i] > 0, `${X}: the latest report reads day ${s._knAsOf[i]} ≤ ${d}`);
      stepTo(s, d + 14);
      assert.equal(s._zeroDays[i], 14, `${X}: 14 empty sweeps: the truth rule would clear today`);
      assert.equal(s.state.status[i], ST.DETECTED, `${X}: not cleared: no report from inside the streak yet`);
      assert.deepEqual([s._knPub[i], s._knAsOf[i], s._knAct[i]], [d + 14, d + 14 - L, 0], `${X}: today's report, made after the sweep`);
      stepTo(s, d + 15);
      assert.equal(s.state.status[i], ST.CLEARED, `${X}: cleared the day after the zero report (it reads day d + ${14 - L}; the streak runs from d + 1)`);
      assert.equal(s._clearDay[i], d + 15);
      assert.ok(s.events.some((e) => e.type === "cleared" && e.key === X && e.day === d + 15));
      console.log(`# P9-5 (v) first block: ${X} lag ${L}, zeroed at the end of day ${d}, the zero report of day ${d + 14} reads day ${d + 14 - L}; cleared day ${d + 15}`);
    }
    // (v) a zero report from before a blip (the data-day clause, D3a as amended): a country with lag 8-13 (Peru, lag 10;
    // Italy's 7 is too short), zeroed at the end of day b + 5 − L with b a weekly report day, a one-day blip on day b, zero
    // again from b + 1. The report of day b + 7 reads day b + 7 − L, inside the first zero period and before the blip: it
    // shows 0 but predates the streak, so on day b + 14 (14 empty sweeps) the government still waits; the report made
    // after that sweep reads day b + 14 − L, inside the streak, and it clears on b + 15. A rule that read the zero alone,
    // or accepted a data day 4 or more days before the streak (b + 7 − L = b − 3 with L = 10), would clear on b + 14; the
    // clause's boundary itself is pinned by the next block.
    {
      const X = "604", i = idx(X), n = world.n;
      const s = scenario("shambler", X);
      while (!(s.state.detectDay[i] >= 0 && s._knN[i] >= 1)) assert.ok(s._stepOne());
      const L = s._knLag[i], off = s._knOff[i];
      assert.ok(L >= 8 && L <= 13, `lag ${L}`);
      const b = nextMod(s.day + 20, off), a = b + 5 - L;
      stepTo(s, a);
      zeroOut(s, i);
      stepTo(s, b - 1);
      assert.equal(s._zeroDays[i], b - 1 - a, "empty since day a + 1");
      s._nE1[i] = 50000;
      stepTo(s, b);
      assert.ok(s._knRing[(b % ZSim._internal.REPORT.RING) * n + i] > 0 && s._zeroDays[i] === 0, "the blip, on day b");
      zeroOut(s, i);
      stepTo(s, b + 13);
      assert.deepEqual([s._knPub[i], s._knAsOf[i], s._knAct[i]], [b + 7, b + 7 - L, 0],
        "the latest report shows 0 but reads a day of the first zero period, before the blip");
      assert.ok(b + 7 - L > a && b + 7 - L < b);
      stepTo(s, b + 14);
      assert.ok(s.state.status[i] === ST.DETECTED || s.state.status[i] === ST.LOCKDOWN,
        `not cleared on day ${b + 14}: the latest zero report predates the streak (status ${s.state.status[i]}, cleared on ${s._clearDay[i]})`);
      assert.equal(s._zeroDays[i], 14, "14 empty sweeps: the truth rule, or a zero report alone, would clear today");
      assert.deepEqual([s._knPub[i], s._knAsOf[i], s._knAct[i]], [b + 14, b + 14 - L, 0], "today's report, from inside the streak");
      stepTo(s, b + 15);
      assert.equal(s.state.status[i], ST.CLEARED, "cleared the day after the report from inside the streak");
      assert.equal(s._clearDay[i], b + 15);
      console.log(`# P9-5 (v) blip: ${X} lag ${L}, zero from day ${a + 1}, blip day ${b}, streak from ${b + 1}, the zero report of day ${b + 7} reads day ${b + 7 - L}; cleared day ${b + 15}`);
    }
    // (v) the clause's boundary, `_knAsOf ≥ t − zeroDays + 1`: the streak's first day counts, the day before does not. Day c
    // holds only the dead (C > 0, E1 = E2 = Z = 0): the count reads 0 for it, but the sweep is not empty, so the streak
    // starts on c + 1 (an outbreak's natural tail: the day before a streak often holds only the dead). Peru, lag L with
    // 7 ≤ L ≤ 12, in the same scenario:
    //  - (A) c + L is a weekly report day: that report reads day c and is still the latest on c + 14 (14 empty sweeps). It
    //    shows 0 but reads the day before the streak, so the government waits; the report of c + L + 7 reads c + 7, and it
    //    clears on c + L + 8. A rule that accepted the day before the streak, or any earlier day, would clear on c + 14.
    //  - (B) c + L + 1 is a weekly report day: that report reads day c + 1, the streak's first day, so it clears on c + 14,
    //    with the truth rule. A rule that wanted a data day after the streak's first day would wait for the next report.
    {
      const X = "604", i = idx(X), n = world.n, RING = ZSim._internal.REPORT.RING, seen = [];
      let lag = -1;
      for (const kase of ["A", "B"]) {
        const s = scenario("shambler", X);
        while (!(s.state.detectDay[i] >= 0 && s._knN[i] >= 1)) assert.ok(s._stepOne());
        const L = s._knLag[i], off = s._knOff[i], k = kase === "A" ? 0 : 1;
        assert.ok(L >= 7 && L <= 12, `lag ${L}`);
        lag = L;
        const c = nextMod(s.day + 20, off - L - k);
        stepTo(s, c - 1);
        s._nE1[i] = 0; s._nE2[i] = 0; s._nZ[i] = 0; s._nC[i] = 1;   // only the dead remain for day c
        stepTo(s, c);
        assert.equal(s._knRing[(c % RING) * n + i], 0, `${kase}: the count reads 0 for day ${c}`);
        assert.ok(s._nC[i] > 0 && s._zeroDays[i] === 0, `${kase}: only the dead on day ${c}, so the sweep is not empty (C ${s._nC[i]}, zeroDays ${s._zeroDays[i]})`);
        zeroOut(s, i);
        stepTo(s, c + 13);
        assert.equal(s._zeroDays[i], 13, `${kase}: the streak starts on day c + 1`);
        assert.ok(s.state.status[i] === ST.DETECTED || s.state.status[i] === ST.LOCKDOWN, `${kase}: status ${s.state.status[i]} on day c + 13`);
        assert.deepEqual([s._knPub[i], s._knAsOf[i], s._knAct[i]], [c + L + k, c + k, 0],
          kase === "A" ? "A: the latest report shows 0 and reads day c, the day before the streak" : "B: the latest report shows 0 and reads day c + 1, the streak's first day");
        stepTo(s, c + 14);
        if (kase === "B") {
          assert.equal(s.state.status[i], ST.CLEARED, "B: cleared on c + 14: the latest zero report reads the streak's first day");
          assert.equal(s._clearDay[i], c + 14);
          assert.ok(s.events.some((e) => e.type === "cleared" && e.key === X && e.day === c + 14));
          seen.push(`B: c ${c}, the report of day ${c + L + 1} reads day ${c + 1}; cleared day ${c + 14}`);
          continue;
        }
        assert.ok(s.state.status[i] === ST.DETECTED || s.state.status[i] === ST.LOCKDOWN,
          `A: not cleared on c + 14: the latest zero report reads the day before the streak (status ${s.state.status[i]}, cleared on ${s._clearDay[i]})`);
        assert.equal(s._zeroDays[i], 14, "A: 14 empty sweeps: the truth rule would clear today");
        stepTo(s, c + L + 7);
        assert.ok(s.state.status[i] === ST.DETECTED || s.state.status[i] === ST.LOCKDOWN, `A: not cleared by c + L + 7 (status ${s.state.status[i]})`);
        assert.deepEqual([s._knPub[i], s._knAsOf[i], s._knAct[i]], [c + L + 7, c + 7, 0], "A: the next report, made after the sweep of c + L + 7, reads day c + 7");
        stepTo(s, c + L + 8);
        assert.equal(s.state.status[i], ST.CLEARED, "A: cleared the day after the report from inside the streak");
        assert.equal(s._clearDay[i], c + L + 8);
        seen.push(`A: c ${c}, the report of day ${c + L} reads day ${c}; waits on day ${c + 14}, cleared day ${c + L + 8}`);
      }
      console.log(`# P9-5 (v) boundary: ${X} lag ${lag}, only the dead on day c, streak from c + 1; ${seen.join("; ")}`);
    }
    // (iv) the stale report and the blip, after martial law: zeroed at the end of day d chosen so that a weekly report falls
    // on d + L (data day d: the last positive day, the blip); it is above LOCK_Z, so a truth-only clearing on d + 14 would
    // leave a reinfected country ordering martial law at once
    {
      const X = "380", i = idx(X);
      const s = scenario("shambler", X);
      while (s.state.status[i] !== ST.LOCKDOWN) assert.ok(s._stepOne());
      const L = s._knLag[i], off = s._knOff[i], pop0 = world.pop0[i];
      let d = nextMod(s.day + 1, off - L);
      stepTo(s, d);
      zeroOut(s, i);
      stepTo(s, d + L);
      assert.deepEqual([s._knPub[i], s._knAsOf[i]], [d + L, d], "the report of day d + L reads the blip, day d");
      assert.ok(s._knAct[i] / pop0 > LOCK_Z, `the blip report is above LOCK_Z: ${s._knAct[i]}`);
      const clearDay = Math.max(d + 14, d + L + 7 + 1);
      stepTo(s, clearDay - 1);
      assert.equal(s.state.status[i], ST.LOCKDOWN, `not cleared before day ${clearDay}`);
      assert.ok(s._zeroDays[i] >= 13);
      stepTo(s, clearDay);
      assert.equal(s.state.status[i], ST.CLEARED, `cleared on day ${clearDay}`);
      assert.ok(s._knAct[i] === 0 && s._knAsOf[i] >= d + 1, `at clearing the latest report reads day ${s._knAsOf[i]} inside the streak (from ${d + 1}) and shows 0`);
      // reinfected: DETECTED at once (it had detected); martial law only once the count crosses again, on a report whose data
      // day is on or after the reinfection
      s.seedOutbreak(X, 200);
      const r = s.day;
      assert.equal(s.state.status[i], ST.DETECTED);
      assert.equal(s._lockAt[i], -1);
      let ordered = -1;
      for (let t = 0; t < 120 && !s.outcome && ordered < 0; t++) {
        const prev = { act: s._knAct[i], asOf: s._knAsOf[i] };
        s._stepOne();
        assert.ok(s._knAsOf[i] >= d + 1, `day ${s.day}: a report reads day ${s._knAsOf[i]}, before the streak`);
        if (s._lockAt[i] >= 0) {
          ordered = s.day;
          assert.ok(prev.act / pop0 > LOCK_Z && prev.asOf >= r, `ordered on day ${s.day} on a report of data day ${prev.asOf} (reinfected on day ${r})`);
        }
      }
      assert.ok(ordered > r + 1, `martial law re-earned on day ${ordered}, not at once (reinfected on day ${r})`);
      console.log(`# P9-5 (iv): lag ${L}, zeroed on day ${d}, blip report day ${d + L}, cleared day ${clearDay}, reinfected day ${r}, martial law re-ordered day ${ordered}`);
    }
  });

  test("P9-5 (v), (vi). an empty world, COLLAPSED and HIDDEN clear as before (the truth rule); COLLAPSED → CLEARED → reinfected: the resumption report (rule d) zeroes the count, so no martial law follows on a pre-collapse report", () => {
    const X = "380", i = idx(X);
    // an empty world: X alone, zeroed while DETECTED with a positive count: cleared on the next sweep, and contained
    {
      const s = scenario("shambler", X, { withY: false });
      while (!(s.state.detectDay[i] >= 0 && s._knN[i] >= 1 && s._knAct[i] > 0)) assert.ok(s._stepOne());
      const d = s.day;
      zeroOut(s, i);
      s._stepOne();
      assert.equal(s.state.status[i], ST.CLEARED, "an empty world clears at once");
      assert.equal(s._clearDay[i], d + 1);
      assert.equal(s.outcome && s.outcome.type, "contained");
    }
    // HIDDEN: seeded and zeroed before detection: fizzles after exactly 14 sweeps
    {
      const s = scenario("shambler", X);
      stepTo(s, 10);
      const j = idx("826");
      s.seedOutbreak("826", 1);
      assert.equal(s.state.status[j], ST.HIDDEN);
      zeroOut(s, j);
      const d = s.day;
      stepTo(s, d + 13);
      assert.equal(s.state.status[j], ST.HIDDEN);
      stepTo(s, d + 14);
      assert.equal(s.state.status[j], ST.CLEARED, "HIDDEN clears on the truth");
      assert.ok(s.events.some((e) => e.type === "fizzled" && e.key === "826" && e.day === d + 14));
    }
    // COLLAPSED (hand-set) with a stale positive count: clears after exactly 14 sweeps; then (vi)
    {
      const s = scenario("shambler", X);
      while (s.state.status[i] !== ST.LOCKDOWN) assert.ok(s._stepOne());
      stepTo(s, s.day + 3);
      const d = s.day, stale = s._knAct[i], n0 = s._knN[i];
      assert.ok(stale / world.pop0[i] > LOCK_Z, "a count above LOCK_Z before the collapse");
      s.state.status[i] = ST.COLLAPSED; s.state.collapseDay[i] = d; s._lowDays[i] = 0;
      zeroOut(s, i);
      stepTo(s, d + 13);
      assert.equal(s.state.status[i], ST.COLLAPSED);
      assert.equal(s._knAct[i], stale, "no report while contact is lost");
      assert.equal(s._knN[i], n0);
      stepTo(s, d + 14);
      assert.equal(s.state.status[i], ST.CLEARED, "COLLAPSED clears on the truth");
      // (vi) the clearing day's sample: contact is back, so the resumption report (d): data of today, the ramp restarted, 0
      assert.deepEqual([s._knN[i], s._knPub[i], s._knAsOf[i], s._knT0[i], s._knAct[i]], [n0 + 1, d + 14, d + 14, d + 14, 0]);
      s.seedOutbreak(X, 200);
      assert.equal(s.state.status[i], ST.DETECTED);
      const r = s.day;
      s._stepOne();
      assert.equal(s._lockAt[i], -1, "no martial law on the pre-collapse report");
      for (let t = 0; t < 60 && !s.outcome && s._lockAt[i] < 0; t++) {
        const prev = { act: s._knAct[i], asOf: s._knAsOf[i] };
        s._stepOne();
        if (s._lockAt[i] >= 0) assert.ok(prev.act / world.pop0[i] > LOCK_Z && prev.asOf >= r, `ordered on day ${s.day} on data day ${prev.asOf}`);
      }
    }
  });

  // ---------------------------------------------------------------- L6 purity
  test("P9-6. purity of the count (L6): every own property but _kn* is deep-identical before and after a same-day _knowStep(t), on 10 days per preset; the _kn* arrays too (a re-sample of an unchanged day publishes nothing new)", () => {
    for (const id of ZSim.PRESET_ORDER) {
      const s = ZSim.createSim(world, P(id), 5);
      s.seedOutbreak("356", 5);
      let checks = 0;
      while (!s.outcome && checks < 10) {
        s.step(7);
        if (s.outcome) break;
        const all = digest(s), rest = digest(s, (k) => k.startsWith("_kn"));
        assert.equal(s._knowStep(s.day), true);
        assert.equal(digest(s, (k) => k.startsWith("_kn")), rest, `${id}: day ${s.day}: _knowStep changed the simulation`);
        assert.equal(digest(s), all, `${id}: day ${s.day}: a same-day re-sample changed the count`);
        checks++;
      }
      assert.ok(checks >= 10 || s.outcome, `${id}: ${checks} checks`);
    }
  });
}
