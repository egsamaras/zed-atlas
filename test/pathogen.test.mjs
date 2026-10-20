// SPEC §7.1 (package 11, pathogen mode; docs/package-11-plan.md §3, §4, §5.2, §5.3 and plan section 9; owner E): the engine's pathogen
// mode (src/sim.js, ZSim.PATHOGEN) and the zombie engine left as it was.
//  - L0, identity. P11-0 runs in a child process under V8's --no-maglev-escape-analysis (SPEC Appendix A24) and
//    tools/heldout-guard.mjs, which states its flags on its first line as P5-1's child does: zombie params, with no
//    `model` key and no hook, give tools/baseline-v8/sim.js's results bit for bit, and a zombie simulation has v8's own
//    keys before and after a clone. P11-0b repeats its Shambler and Lurker runs in this process at V8's defaults: a
//    difference only here is the A24 fault reaching the shipped engine, to be stopped and reported, never masked with the
//    flag. P11-1 (statics), P11-S (the edit manifest of plan section 3.14, frozen below), P11-D4 (one world, two modes).
//  - The presets and derive(): P11-D1 … D5 (the plan's id P11-D4 names both plan section 9's step check and §4's L0e; both run).
//    Determinism: P11-C. The observer contract: P11-O. Event texts and types: P11-T1, T2. Kernel checks K1-K9 (plan §5.2)
//    and mechanisms M1-M10 (§5.3); P11-A pins the awareness rule (J12, in the held-out dependency set of §5.7). Cost:
//    P11-perf, which npm test runs on its own after the rest of the suite, with test 12 and P6-12 (package.json
//    "test:perf", one file at a time; A30's rule: in the parallel phase it read 342.6-434.8 ms under load at acceptance, alone 106.4-129.0 ms).
//    P11-F (the freeze, plan §5.8 step 1): the files the measurement depends on equal tools/pathogen-freeze.json.
//  - Held-out discipline (plan §5.7, H2 and EF-18): world runs use the COVID-like and H1N1-like presets and synthetic
//    diseases only. The SARS-like and mpox-like presets appear only in D1-D5 and in K6's isolated-pool invariants (travel
//    off), which assert with assert.ok and value-free labels and print nothing.
// Budget: ≤ 40 s alone (plan §7).
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { resolve } from "node:path";
import assert from "node:assert/strict";
import { buildZData } from "../tools/zdata.mjs";

const require = createRequire(import.meta.url);
const root = resolve(fileURLToPath(import.meta.url), "../..");
const THIS = fileURLToPath(import.meta.url);
const FLAG = "--no-maglev-escape-analysis";
const CHILD = process.env.ZED_P11_CHILD === "1";
const ZSim = require("../src/sim.js");
const zdata = await buildZData({ root, quiet: true });
const zText = JSON.stringify(zdata);
const newWorld = () => ZSim.createWorld(JSON.parse(zText));
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// ------------------------------------------------------------------ shared by the child and this process
// The first difference between two values (numbers by Object.is, typed arrays by constructor, length and bytes, arrays
// element by element, Maps by entries, objects by their keys in order and then their values), or null.
function firstDiff(x, y, path = "") {
  if (typeof x === "number") return typeof y === "number" && Object.is(x, y) ? null : `${path}: ${x} vs ${y}`;
  if (x === null || typeof x !== "object") return x === y ? null : `${path}: ${String(x)} vs ${String(y)}`;
  if (y === null || typeof y !== "object") return `${path}: an object vs ${String(y)}`;
  if (ArrayBuffer.isView(x)) {
    return ArrayBuffer.isView(y) && x.constructor === y.constructor && x.length === y.length && Buffer.compare(bytes(x), bytes(y)) === 0
      ? null : `${path}: typed arrays differ`;
  }
  if (x instanceof Map) {
    if (!(y instanceof Map) || x.size !== y.size) return `${path}: maps differ in size`;
    const ex = [...x], ey = [...y];
    for (let k = 0; k < ex.length; k++) { const d = firstDiff(ex[k], ey[k], `${path}<${k}>`); if (d) return d; }
    return null;
  }
  if (Array.isArray(x)) {
    if (!Array.isArray(y) || x.length !== y.length) return `${path}: arrays differ in length`;
    for (let k = 0; k < x.length; k++) { const d = firstDiff(x[k], y[k], `${path}[${k}]`); if (d) return d; }
    return null;
  }
  const kx = Object.keys(x), ky = Object.keys(y);
  if (kx.join() !== ky.join()) return `${path}: keys ${kx.join(",")} vs ${ky.join(",")}`;
  for (const k of kx) { const d = firstDiff(x[k], y[k], path ? `${path}.${k}` : k); if (d) return d; }
  return null;
}
// Every own member of two simulations but the world (each holds its own): state, history, hist, events and their data,
// flights, outcome, behaviour, every top-level typed array (all six random streams included), the caches' values.
function compareSims(a, b) {
  const d0 = firstDiff(Object.keys(a), Object.keys(b), "own keys");
  if (d0) return d0;
  for (const k of Object.keys(a)) {
    if (k === "world") continue;
    const d = firstDiff(a[k], b[k], k);
    if (d) return d;
  }
  return null;
}
// P11-0 (and P11-0b on `presets`): engine N (src/sim.js) against engine O (tools/baseline-v8/sim.js) on zombie params,
// each with its own world: every preset × Brazil, India, Nigeria × seeds 1-2, full history, one day per call; the flight
// list every day; at the end every own member (compareSims), explain for three countries and massError; the own keys on
// day 0, at the end and of a clone taken on day 60, and no own `_pg`; then runHeadless for every preset × seeds 1-2.
function zombieIdentity(N, O, presets) {
  const wN = N.createWorld(JSON.parse(zText)), wO = O.createWorld(JSON.parse(zText));
  const out = { runs: 0, headless: 0, diffs: [], keys: [] };
  const P = (Z, id) => ({ ...Z.DEFAULT_PARAMS, ...Z.PRESETS[id].params });
  for (const id of presets) for (const pz of ["076", "356", "566"]) for (const seed of [1, 2]) {
    const tag = `${id}/${pz}/seed ${seed}`, pa = P(N, id), pb = P(O, id);
    if (hasOwn(pa, "model") || hasOwn(pb, "model")) out.keys.push(`${tag}: params carry model`);
    const a = N.createSim(wN, pa, seed), b = O.createSim(wO, pb, seed);
    const keys = (when, x, y) => {
      if (Object.keys(x).join() !== Object.keys(y).join()) out.keys.push(`${tag}, ${when}: own keys differ`);
      if (hasOwn(x, "_pg")) out.keys.push(`${tag}, ${when}: an own _pg`);
    };
    keys("day 0", a, b);
    a.seedOutbreak(pz, 5); b.seedOutbreak(pz, 5);
    const ha = createHash("sha256"), hb = createHash("sha256");
    let guard = 0;
    while (!a.outcome || !b.outcome) {
      if (++guard > 6000) { out.diffs.push(`${tag}: no outcome`); break; }
      a.step(1); b.step(1);
      ha.update(JSON.stringify(a.flights) + "|"); hb.update(JSON.stringify(b.flights) + "|");
      if (a.day === 60) keys("a clone of day 60", a.clone(), b.clone());
    }
    keys("the end", a, b);
    if (ha.digest("hex") !== hb.digest("hex")) out.diffs.push(`${tag}: flight lists`);
    const d = compareSims(a, b);
    if (d) out.diffs.push(`${tag}: ${d}`);
    for (const key of ["076", "156", "840"]) { const e = firstDiff(a.explain(key), b.explain(key), `explain(${key})`); if (e) out.diffs.push(`${tag}: ${e}`); }
    if (!Object.is(a.massError(), b.massError())) out.diffs.push(`${tag}: massError`);
    out.runs++;
  }
  for (const id of presets) for (const seed of [1, 2]) {
    const d = firstDiff(N.runHeadless(wN, P(N, id), seed, "076"), O.runHeadless(wO, P(O, id), seed, "076"), `runHeadless ${id}/076/seed ${seed}`);
    if (d) out.diffs.push(d);
    out.headless++;
  }
  return out;
}

// ------------------------------------------------------------------ the child (P11-0 under the V8 flag and the guard)
async function childMain() {
  console.log(`pathogen: running under ${process.execArgv.includes(FLAG) ? FLAG : "V8's defaults"} (process.execArgv ${JSON.stringify(process.execArgv)}; node ${process.version}, V8 ${process.versions.v8})`);
  const V8E = require("../tools/baseline-v8/sim.js");
  console.log(JSON.stringify(zombieIdentity(ZSim, V8E, ZSim.PRESET_ORDER)));
}

// The edit manifest of plan section 3.14 (P11-S): every hunk of the line diff outside the marked pathogen block, old text then new,
// with its row of the plan's table. Frozen at G1; an amendment is recorded in A35 and re-reviewed by R-O.
const MANIFEST = [
  {"item":1,"at":1731,"old":["  s.params = clampParams(params);"],"new":["  s.params = params && params.model === \"pathogen\" ? PATHOGEN.clamp(params) : clampParams(params);"]},
  {"item":2,"at":1739,"old":[],"new":["  if (s.params.model === \"pathogen\") s._pg = 1;"]},
  {"item":3,"at":1740,"old":[],"new":["  if (s._pg) pgAlloc(s, world, opts);"]},
  {"item":4,"at":1743,"old":[],"new":["  if (s._pg) pgAtRisk(s);"]},
  {"item":5,"at":1784,"old":["  s._tp = turnProbs(world, s.params.incubDays);  // per-air-edge in-flight turning probabilities (shared, read-only)","  s._air = airData(world, s.params.incubDays);   // package 5: the same, interleaved with each edge's volume (shared)"],"new":["  s._tp = s._pg ? pgTurn(world) : turnProbs(world, s.params.incubDays);  // per-air-edge in-flight turning probabilities (shared, read-only)","  s._air = s._pg ? pgAir(world) : airData(world, s.params.incubDays);   // package 5: the same, interleaved with each edge's volume (shared)"]},
  {"item":18,"at":2057,"old":["    } else text = `Video of attacks in ${this._name(i)} spreads online; the government admits its outbreak`;"],"new":["    } else text = this._pg ? `Reports from hospitals in ${this._name(i)} spread online; the government admits its outbreak` : `Video of attacks in ${this._name(i)} spreads online; the government admits its outbreak`;"]},
  {"item":18,"at":2081,"old":["    this._emit(\"coverup\", i, `Officials in ${this._name(i)} deny reports of attacks`, this.world.pop0[i] >= 5e7 ? 40 : 20,"],"new":["    this._emit(\"coverup\", i, this._pg ? `Officials in ${this._name(i)} deny reports of an unusual illness` : `Officials in ${this._name(i)} deny reports of attacks`, this.world.pop0[i] >= 5e7 ? 40 : 20,"]},
  {"item":18,"at":2217,"old":["  this._emit(\"outbreak\", i, `Patient zero: ${k} people bitten in ${where}`, 90, {n: k, region: rg});"],"new":["  this._emit(\"outbreak\", i, this._pg ? `First infections: ${k} people infected in ${where}` : `Patient zero: ${k} people bitten in ${where}`, 90, {n: k, region: rg});"]},
  {"item":6,"at":2235,"old":[],"new":["  if (this._pg) pgSumCountry(this, i, r0, r1);"]},
  {"item":7,"at":2385,"old":["  stepLocal(this, P, day);"],"new":["  if (this._pg) stepLocalP(this, P, day); else stepLocal(this, P, day);"]},
  {"item":8,"at":2401,"old":["    this._emit(\"milestone\", -1, `World zombie count passes ${label}`, 60, {threshold: thr});"],"new":["    this._emit(\"milestone\", -1, this._pg ? `People ill worldwide pass ${label}` : `World zombie count passes ${label}`, 60, {threshold: thr});"]},
  {"item":9,"at":2403,"old":["  if (!this._hidingSent && sums.hidden >= 1e8) {"],"new":["  if (!this._pg && !this._hidingSent && sums.hidden >= 1e8) {"]},
  {"item":9,"at":2407,"old":["  if (!this._crossover && zom + sums.dead > sums.humans) {"],"new":["  if (!this._pg && !this._crossover && zom + sums.dead > sums.humans) {"]},
  {"item":10,"at":2487,"old":["        else if (rnd(orng, i) < 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + Z[i])))) s._announce(i, \"leak\");"],"new":["        else if (rnd(orng, i) < 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + (s._pg ? s._pgH[i] : Z[i]))))) s._announce(i, \"leak\");"]},
  {"item":11,"at":2491,"old":["        const haz = K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * (1 - 0.8 * P.stealth) * P.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));"],"new":["        const haz = s._pg ? K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * P.surveillance * s._pgH[i] : K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * (1 - 0.8 * P.stealth) * P.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));"]},
  {"item":12,"at":2529,"old":["      if (s_ === DETECTED && (kOn ? knAct[i] / pop0[i] > K.LOCK_Z : zp > K.LOCK_Z) && lockAt[i] < 0) {","        lockAt[i] = day + w.lockLag[i];"],"new":["      if (s_ === DETECTED && (s._pg ? pgWantsOrder(s, P, i, kOn, knAct, pop0) : (kOn ? knAct[i] / pop0[i] > K.LOCK_Z : zp > K.LOCK_Z)) && lockAt[i] < 0) {","        lockAt[i] = day + (s._pg && s._ovLock[i] === 1 ? 0 : w.lockLag[i]);"]},
  {"item":13,"at":2537,"old":["        s._emit(\"lockdown\", i, `Martial law declared in ${s._name(i)}`, 30,"],"new":["        if (s._pg) s._pgLS[i] = day;","        s._emit(\"lockdown\", i, s._pg ? `${s._name(i, CAP)} orders people to stay at home` : `Martial law declared in ${s._name(i)}`, 30,"]},
  {"item":14,"at":2541,"old":[],"new":["      if (s._pg && s_ === LOCKDOWN) s_ = pgLift(s, P, i, day, kOn, knAct, pop0);"]},
  {"item":15,"at":2542,"old":["      if ((s_ === DETECTED || s_ === LOCKDOWN) && zp > 0.03 + 0.12 * g + 0.05 * mil[i]) {"],"new":["      if (!s._pg && (s_ === DETECTED || s_ === LOCKDOWN) && zp > 0.03 + 0.12 * g + 0.05 * mil[i]) {"]},
  {"item":16,"at":2923,"old":["      if (respOn && !down) {"],"new":["      if (respOn && !down && !s._pg) {"]},
  {"item":17,"at":2973,"old":["  const rt = regionTurn(w, P.incubDays), g1A = rt.g1, g2A = rt.g2, dp1 = rt.p1, dp2 = rt.p2, dq12 = rt.q12;"],"new":["  const rt = s._pg ? pgRegionTurn(w) : regionTurn(w, P.incubDays), g1A = rt.g1, g2A = rt.g2, dp1 = rt.p1, dp2 = rt.p2, dq12 = rt.q12;"]},
  {"item":19,"at":3815,"old":["      if ((++zeroDays[i] >= K.CLEAR_DAYS && !(kOn && (s_ === DETECTED || s_ === LOCKDOWN) &&"],"new":["      if ((++zeroDays[i] >= (s._pg ? PGK.PG_CLEAR_DAYS : K.CLEAR_DAYS) && !(kOn && (s_ === DETECTED || s_ === LOCKDOWN) &&"]},
  {"item":19,"at":3820,"old":[],"new":["        if (s._pg) s._pgLow[i] = 0;"]},
  {"item":20,"at":3829,"old":["          s._emit(\"cleared\", i, `${s._name(i, CAP)} declares itself zombie-free`, 35, {});"],"new":["          s._emit(\"cleared\", i, s._pg ? `${s._name(i, CAP)} declares its outbreak over` : `${s._name(i, CAP)} declares itself zombie-free`, 35, {});"]},
  {"item":21,"at":3835,"old":["    if (status[i] !== FALLEN && S[i] + E1[i] + E2[i] < K.FALL_FRAC * pop0[i]) {"],"new":["    if (!s._pg && status[i] !== FALLEN && S[i] + E1[i] + E2[i] < K.FALL_FRAC * pop0[i]) {"]},
  {"item":20,"at":3858,"old":["    s._emit(\"fear\", i, `Streets empty in ${s._name(i)} as fear of the dead spreads`, 15, {level: Fl[i]});"],"new":["    s._emit(\"fear\", i, s._pg ? `Streets empty in ${s._name(i)} as fear of the disease spreads` : `Streets empty in ${s._name(i)} as fear of the dead spreads`, 15, {level: Fl[i]});"]},
  {"item":22,"at":4015,"old":["      if (rOD[r] < 0 && open < K.REG_OVERRUN * p) rOD[r] = day;","      if (rFaD[r] < 0 && open < K.FALL_FRAC * p) {"],"new":["      if (!this._pg && rOD[r] < 0 && open < K.REG_OVERRUN * p) rOD[r] = day;","      if (!this._pg && rFaD[r] < 0 && open < K.FALL_FRAC * p) {"]},
  {"item":22,"at":4025,"old":["    if (r1 - r0 >= 3 && this._lastR[i] === 0 && s >= HIDDEN && s <= FALLEN) {"],"new":["    if (!this._pg && r1 - r0 >= 3 && this._lastR[i] === 0 && s >= HIDDEN && s <= FALLEN) {"]},
  {"item":23,"at":4055,"old":[],"new":["    if (this._pg) hum += this._nQ[i];"]},
  {"item":23,"at":4092,"old":[],"new":["  if (this._pg) pgWriteRow(this, d);"]},
  {"item":24,"at":4139,"old":[],"new":["  if (this._pg) summary.pathogen = pgSummary(this, sums);"]},
  {"item":24,"at":4142,"old":["  const text = type === \"fell\" ? `The world fell. Day ${day}.`"],"new":["  const text = this._pg ? pgOutcomeText(this, type, day) : type === \"fell\" ? `The world fell. Day ${day}.`"]},
  {"item":27,"at":4220,"old":[],"new":["  if (this._pg) return pgSetParams(this, partial);"]},
  {"item":27,"at":4264,"old":[],"new":["  if (this._pg) return pgSetOverride(this, key, o);"]},
  {"item":27,"at":4291,"old":[],"new":["  if (this._pg) return explainP(this, key);"]},
  {"item":25,"at":4418,"old":[],"new":["    if (this._pg) sum += this._nQ[i];"]},
  {"item":25,"at":4421,"old":[],"new":["    if (this._pg) for (let k = n; k < this.N; k++) sum += this._nQ[k];"]},
  {"item":26,"at":4441,"old":[],"new":["  if (this._pg) err += pgRegionError(this);"]},
  {"item":28,"at":4573,"old":["  _internal: {mulberry32, hash32, rnd, poisson, binom, monthBlend, haversineKm, MONTH_MID, fnv1a32, regionTurn, AIR_MINOR_PER_DAY, REPORT}"],"new":["  _internal: {mulberry32, hash32, rnd, poisson, binom, monthBlend, haversineKm, MONTH_MID, fnv1a32, regionTurn, AIR_MINOR_PER_DAY, REPORT},","  // package 11 (SPEC §2.14): pathogen mode","  PATHOGEN"]}
];

if (CHILD) await childMain();
else await registerTests((await import("node:test")).default);

// ------------------------------------------------------------------ this process
async function registerTests(test) {
  const { P11_ADDED, newRec, recLive, checkObserver } = await import(pathToFileURL(resolve(root, "tools/identity.mjs")).href);
  const ZOfficial = require("../src/official.js");
  const V8E = require("../tools/baseline-v8/sim.js");
  const world = newWorld();
  const PG = ZSim.PATHOGEN, K = ZSim.CONSTANTS, ST = ZSim.STATUS, PK = PG.CONSTANTS;
  const DKEYS = ["R0", "incubation", "generation", "presym", "subclinical", "ifr", "ihr", "onsetDeath", "atRisk"];
  const IN_SAMPLE = ["covid", "h1n1"], HELD_OUT = ["sars", "mpox"];
  const idx = (key) => world.indexOf(key);
  const near = (a, b, rel) => Math.abs(a - b) <= rel * Math.max(1, Math.abs(b));
  // a pathogen params object: a preset (or disease keys) with levers and hooks
  const PP = (disease, extra = {}) => ({ ...(typeof disease === "string" ? PG.PRESETS[disease].params : disease), model: "pathogen", ...extra });
  // isolated: one country as one pool with nothing moving (travel, international movement and regions off)
  const ISO = { travel: false, intl: false, regions: false };

  // the child starts at once, when P11-0 is selected (--test-name-pattern / --test-skip-pattern, as in
  // test/realism.test.mjs), and runs beside the in-process tests; P11-0 awaits it (starting it then if it was not started).
  // So `npm run test:perf`, which selects P11-perf alone, starts no child beside the timing (SPEC §7.2).
  const P11_0 = "P11-0. zombie identity (L0a, under the V8 flag and the held-out guard): src/sim.js gives tools/baseline-v8/sim.js's results for every preset × Brazil, India, Nigeria × seeds 1-2 (flights every day, every own member, explain, massError) and 8 runHeadless; own keys equal v8's on day 0, at the end and after a clone; no own _pg";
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
  let childRun = null;
  const child = () => childRun || (childRun = new Promise((done) => {
    const env = { ...process.env, ZED_P11_CHILD: "1" };
    delete env.NODE_TEST_CONTEXT;
    const args = [FLAG, "--import", pathToFileURL(resolve(root, "tools/heldout-guard.mjs")).href, THIS];
    execFile(process.execPath, args, { cwd: root, env, maxBuffer: 1 << 26, timeout: 300000 },
      (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut }));
  }));
  if (selected(P11_0)) child();

  // ---------------------------------------------------------------- L0: identity
  test(P11_0, async () => {
    const { code, stdout, stderr } = await child();
    const lines = stdout.trimEnd().split("\n");
    assert.match(lines[0] || "", /^pathogen: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"[^\]]*"--import"/,
      `the child does not report running under ${FLAG} and the guard (exit ${code}):\n${stdout}${stderr}`);
    assert.ok(lines[0].includes("heldout-guard.mjs"), "the child runs under tools/heldout-guard.mjs");
    let r = null;
    try { r = JSON.parse(lines[lines.length - 1]); } catch { /* reported below */ }
    assert.ok(r, `no result line from the child (exit ${code}):\n${stdout}${stderr}`);
    assert.equal(code, 0, `the child exited with ${code}:\n${stderr}`);
    console.log(`# P11-0: ${r.runs} runs and ${r.headless} runHeadless, ${r.diffs.length} differences, ${r.keys.length} own-key findings`);
    assert.equal(r.runs, 24);
    assert.equal(r.headless, 8);
    assert.deepEqual(r.diffs, []);
    assert.deepEqual(r.keys, []);
  });

  test("P11-0b. zombie identity at V8's defaults (in this process): P11-0's Shambler and Lurker runs", () => {
    const r = zombieIdentity(ZSim, V8E, ["shambler", "lurker"]);
    console.log(`# P11-0b: ${r.runs} runs and ${r.headless} runHeadless at V8's defaults, ${r.diffs.length} differences`);
    assert.equal(r.runs, 12);
    assert.equal(r.headless, 4);
    assert.deepEqual(r.diffs, [], "a difference at V8's defaults only: stop and report (plan section 11.2), never mask it with the flag");
    assert.deepEqual(r.keys, []);
  });

  test("P11-1. statics (L0c): VERSION \"5\"; DEFAULT_PARAMS, PARAM_META, PRESETS, PRESET_ORDER, CONSTANTS, DEMO, STATUS_LABEL, FLAG, VIA and _internal equal v8's; ZSim's members are v8's plus PATHOGEN; P11_ADDED is exactly [\"PATHOGEN\"]", () => {
    assert.equal(ZSim.VERSION, "5");
    for (const k of ["VERSION", "STATUS", "STATUS_LABEL", "FLAG", "VIA", "CONSTANTS", "PARAM_META", "DEFAULT_PARAMS", "PRESETS", "PRESET_ORDER", "DEMO"])
      assert.equal(firstDiff(ZSim[k], V8E[k], `ZSim.${k}`), null);
    assert.deepEqual(Object.keys(ZSim._internal), Object.keys(V8E._internal));
    for (const [k, v] of Object.entries(V8E._internal)) {
      if (typeof v === "function") assert.equal(ZSim._internal[k].toString(), v.toString(), `_internal.${k}`);
      else assert.equal(firstDiff(ZSim._internal[k], v, `_internal.${k}`), null);
    }
    for (const k of Object.keys(V8E)) if (typeof V8E[k] === "function") assert.equal(typeof ZSim[k], "function", k);
    assert.deepEqual(Object.keys(ZSim), [...Object.keys(V8E), "PATHOGEN"]);
    assert.deepEqual([...P11_ADDED], ["PATHOGEN"]);
    assert.ok(Object.isFrozen(P11_ADDED) && Object.isFrozen(PG) && Object.isFrozen(PG.CONSTANTS) && Object.isFrozen(PG.PARAM_META) && Object.isFrozen(PG.PRESETS));
    assert.equal(PG.VERSION, "1");
    assert.deepEqual(Object.keys(PG), ["VERSION", "PARAM_META", "PRESETS", "PRESET_ORDER", "DEFAULT_PARAMS", "CONSTANTS", "STATUS_LABEL", "derive", "check",
      "clamp", "psi", "ordersFor", "presetOf", "encode", "decode"]);
    assert.deepEqual([...PG.STATUS_LABEL], ["Untouched", "Undetected", "Outbreak", "Stay at home", "Collapsed", "Fallen", "Cleared", "Uninhabited"]);
    // PARAM_META: 15 entries in meta()'s shape, 9 disease, 5 response, 1 scenario; the shared levers keep the zombie steps
    assert.equal(PG.PARAM_META.length, 15);
    assert.deepEqual(PG.PARAM_META.map((m) => m.key), [...DKEYS, "surveillance", "military", "travelPolicy", "cordons", "orders", "startMonth"]);
    assert.deepEqual(PG.PARAM_META.map((m) => m.group), [...DKEYS.map(() => "disease"), "response", "response", "response", "response", "response", "scenario"]);
    for (const m of PG.PARAM_META) {
      assert.ok(Object.isFrozen(m) && Object.isFrozen(m.steps) && m.steps.length <= 36, `${m.key}: frozen, at most 36 steps`);
      assert.deepEqual(Object.keys(m).slice(0, 8), ["key", "label", "group", "advanced", "unit", "steps", "decimals", "help"]);
      for (let k = 1; k < m.steps.length; k++) assert.ok(m.steps[k] > m.steps[k - 1], `${m.key}: steps increase`);
      const z = ZSim.PARAM_META.find((x) => x.key === m.key);
      if (z) assert.deepEqual([...m.steps], [...z.steps], `${m.key}: the zombie steps`);
    }
    assert.equal(PG.PARAM_META.find((m) => m.key === "military").label, "Public-health capacity");
    assert.deepEqual([...PG.PARAM_META.find((m) => m.key === "orders").labels], ["Never", "Late", "On the count", "Early"]);
  });

  // ---------------------------------------------------------------- P11-S: the edit manifest
  // A line diff (Myers) of src/sim.js, its marked pathogen block removed, against tools/baseline-v8/sim.js: the hunks
  // must be exactly MANIFEST's (old and new text frozen here; `at` is the old line number; `item` plan section 3.14's row).
  const MARK_START = "// ---------------------------------------------------------------- pathogen mode (package 11, SPEC §2.14)";
  const MARK_END = "// ---------------------------------------------------------------- end of pathogen mode (package 11)";
  function lineDiff(a, b) {
    const N = a.length, M = b.length, MAX = N + M, off = MAX + 1;
    const v = new Int32Array(2 * MAX + 3), trace = [];
    let D = -1;
    outer: for (let d = 0; d <= MAX; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
        let y = x - k;
        while (x < N && y < M && a[x] === b[y]) { x++; y++; }
        v[off + k] = x;
        if (x >= N && y >= M) { D = d; break outer; }
      }
    }
    const ops = [];
    let x = N, y = M;
    for (let d = D; d > 0; d--) {
      const vv = trace[d], k = x - y;
      const pk = k === -d || (k !== d && vv[off + k - 1] < vv[off + k + 1]) ? k + 1 : k - 1;
      const px = vv[off + pk], py = px - pk;
      while (x > px && y > py) { ops.push(["=", x - 1, y - 1]); x--; y--; }
      if (x === px) ops.push(["+", x, y - 1]); else ops.push(["-", x - 1, y]);
      x = px; y = py;
    }
    while (x > 0 && y > 0) { ops.push(["=", x - 1, y - 1]); x--; y--; }
    ops.reverse();
    const hunks = [];
    let cur = null;
    for (const [op, i, j] of ops) {
      if (op === "=") { cur = null; continue; }
      if (!cur) { cur = { at: i + 1, old: [], new: [] }; hunks.push(cur); }
      if (op === "-") cur.old.push(a[i]); else cur.new.push(b[j]);
    }
    return hunks;
  }
  // The freeze's header record (plan §5.10 step 4 and plan section 10 step 7, added at the freeze; recorded in A35): comment lines
  // appended at the end of the header comment, before its closing " */", as package 9's record was. They are checked
  // here as comment lines only, and the diff below runs with v8's header in their place, so the manifest is unchanged.
  const HEADER_END = " */";
  test("P11-S. the edit manifest (L0d): outside the marked pathogen block, src/sim.js differs from tools/baseline-v8/sim.js by exactly plan section 3.14's edits (old and new text frozen in this test)", () => {
    const a = readFileSync(resolve(root, "tools/baseline-v8/sim.js"), "utf8").split("\n");
    const bH = readFileSync(resolve(root, "src/sim.js"), "utf8").split("\n");
    const hA = a.indexOf(HEADER_END), hB = bH.indexOf(HEADER_END);
    assert.ok(hA > 0 && hB >= hA, "the header comment ends with its own line in both files");
    assert.deepEqual(bH.slice(0, hA), a.slice(0, hA), "v8's header comment, unchanged, then the header record");
    const record = bH.slice(hA, hB);
    assert.ok(record.every((l) => /^ \*( |$)/.test(l) && !l.includes("*/")), "the header record: comment lines only");
    const b0 = a.slice(0, hA).concat(bH.slice(hB));
    const s0 = b0.indexOf(MARK_START), s1 = b0.indexOf(MARK_END);
    assert.ok(s0 > 0 && s1 > s0 && b0.indexOf(MARK_START, s0 + 1) < 0 && b0.indexOf(MARK_END, s1 + 1) < 0 && b0[s1 + 1] === "",
      "one marked pathogen block, followed by an empty line");
    const b = b0.slice(0, s0).concat(b0.slice(s1 + 2));
    const hunks = lineDiff(a, b);
    console.log(`# P11-S: ${hunks.length} hunks, ${hunks.reduce((t, h) => t + h.old.length, 0)} lines changed, ${hunks.reduce((t, h) => t + h.new.length - h.old.length, 0)} added outside the block (${s1 - s0 + 2} lines in it); the header record ${record.length} comment lines`);
    assert.deepEqual(hunks, MANIFEST.map(({ item, ...h }) => h));
    assert.deepEqual([...new Set(MANIFEST.map((h) => h.item))].sort((p, q) => p - q), Array.from({ length: 28 }, (_, k) => k + 1),
      "every row of plan section 3.14 has its hunks");
  });

  // ---------------------------------------------------------------- the presets and derive()
  test("P11-D1. the presets equal data/pathogens.json (the table commit): order, keys, values, labels and routes", () => {
    const T = JSON.parse(readFileSync(resolve(root, "data/pathogens.json"), "utf8"));
    assert.deepEqual([...PG.PRESET_ORDER], T.presetOrder);
    assert.deepEqual(T.keys, DKEYS);
    assert.deepEqual(Object.keys(PG.PRESETS), T.presetOrder);
    for (const id of T.presetOrder) {
      const t = T.presets[id], p = PG.PRESETS[id];
      assert.ok(p.id === id && p.label === t.label && p.route === t.route, `preset ${id}: id, label and route equal the table`);
      assert.ok(Object.keys(p.params).join() === T.keys.join(), `preset ${id}: its keys`);
      for (const k of T.keys) {
        assert.ok(Object.is(p.params[k], t.params[k]), `preset ${id}: ${k} equals the table`);
        assert.ok(Object.is(t.provenance[k].value, t.params[k]), `table ${id}: ${k} equals its provenance row`);
      }
      assert.ok(Object.isFrozen(p) && Object.isFrozen(p.params) && Object.isFrozen(p.sources) && p.sources.length > 0, `preset ${id}: frozen, with sources`);
      assert.ok(typeof p.blurb === "string" && p.blurb.startsWith("Modelled on published estimates for"), `preset ${id}: its blurb`);
      assert.ok(p.caveat === null || typeof p.caveat === "string", `preset ${id}: its caveat`);
      assert.ok(Object.keys(p).join() === "id,label,blurb,route,caveat,sources,params", `preset ${id}: its shape`);
    }
    assert.equal(PG.PRESETS.mpox.route, "contact");
  });

  // derive() of the four presets, computed independently in exact rational arithmetic (rounded to doubles), checked by
  // R-O against plan §2.3's rounded values (the table commit's SARS-like and mpox-like onsetDeath give Dh 38.634, 60.766)
  const DERIVED = Object.freeze({
    covid: { L: 2.6, P: 2.6, D: 4.107142857142857, eps: 0.9929356357927787, beta: 0.3749565217391304, hs: 0.03625, fc: 0.22758620689655173, Dh: 13.692857142857143, cfr: 0.00825, psi: 3, nSub: 8 },
    h1n1: { L: 0.7, P: 0.7, D: 0.85, eps: 0.5415714285714286, beta: 1.5826958586125033, hs: 0.009566517189835576, fc: 0.0049375, Dh: 11.15, cfr: 4.723467862481315e-05, psi: 1, nSub: 8 },
    sars: { L: 3.2, P: 3.2, D: 2.1164021164021163, eps: 0.03849276336048823, beta: 1.29488625, hs: 1.0, fc: 0.17, Dh: 38.633597883597886, cfr: 0.17, psi: 5, nSub: 8 },
    mpox: { L: 4.55, P: 4.55, D: 7.23404255319149, eps: 1.7928653510364692, beta: 0.1578785294117647, hs: 0.1, fc: 0.013, Dh: 60.765957446808514, cfr: 0.0013, psi: 2, nSub: 8 },
  });
  // plan §2.3, as printed (rounded), and the orders pre-selected (J8)
  const TABLE_2_3 = {
    covid: { D: [4.107, 3], eps: [0.9929, 4], beta: [0.3750, 4], hs: [0.03625, 5], fc: [0.2276, 4], Dh: [13.69, 2], orders: 1 },
    h1n1: { D: [0.850, 3], eps: [0.5416, 4], beta: [1.583, 3], hs: [0.009567, 6], fc: [0.004938, 6], Dh: [11.15, 2], orders: 0 },
    sars: { D: [2.116, 3], eps: [0.03849, 5], beta: [1.295, 3], hs: [1, 0], fc: [0.17, 2], Dh: [38.634, 3], orders: 2 },
    mpox: { D: [7.234, 3], eps: [1.793, 3], beta: [0.1579, 4], hs: [0.10, 2], fc: [0.013, 3], Dh: [60.766, 3], orders: 0 },
  };
  test("P11-D2. derive() equals a frozen literal object to 1e-12 for the four presets (and plan §2.3's rounded values); psi and the pre-selected orders", () => {
    for (const id of PG.PRESET_ORDER) {
      const d = PG.derive(PG.PRESETS[id].params), want = DERIVED[id];
      assert.ok(Object.isFrozen(d) && Object.keys(d).join() === "L,P,D,eps,beta,hs,fc,Dh,cfr,psi,nSub", `preset ${id}: derive()'s shape`);
      for (const k of Object.keys(want)) assert.ok(near(d[k], want[k], 1e-12), `preset ${id}: derive().${k} equals the literal to 1e-12`);
      for (const [k, v] of Object.entries(TABLE_2_3[id])) {
        if (k === "orders") { assert.ok(PG.ordersFor(PG.PRESETS[id].params).level === v, `preset ${id}: the pre-selected orders level`); continue; }
        const [x, dec] = v;
        assert.ok(Math.abs(d[k] - x) <= 0.5 * 10 ** -dec * (1 + 1e-6), `preset ${id}: derive().${k} rounds to plan §2.3's value`);
      }
      assert.ok(PG.psi(d.cfr) === d.psi, `preset ${id}: psi`);
    }
    // the PSI bounds (CDC 2007) and ordersFor's mapping
    assert.deepEqual([0, 0.00099, 0.001, 0.004999, 0.005, 0.0099, 0.01, 0.0199, 0.02, 0.5].map((c) => PG.psi(c)), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    assert.equal(PG.ordersFor(PG.PRESETS.covid.params).level, 1);
    assert.match(PG.ordersFor(PG.PRESETS.covid.params).reason, /^Case fatality 0\.825%: Pandemic Severity Index category 3/);
    assert.match(PG.ordersFor(PG.PRESETS.mpox.params).reason, /close, mostly sexual, contact/);
    const custom = { ...PG.PRESETS.covid.params, ifr: 0.03, ihr: 0.1 };
    assert.equal(PG.presetOf(custom), "custom");
    assert.equal(PG.ordersFor(custom).level, 2); // CFR 3.75%: category 5, On the count
    assert.equal(PG.ordersFor({ ...custom, atRisk: 0.013 }).level, 2); // a custom disease is never a close-contact preset
    for (const id of PG.PRESET_ORDER) assert.ok(PG.presetOf({ ...PG.PRESETS[id].params, orders: 3 }) === id, `presetOf(${id})`);
    // the anchored constants (plan §2.4)
    assert.ok(Math.abs(PK.ORDER_SCALE - 2.2501) < 5e-5 && PK.ORDER_CAP === 0.9 && PK.ISO_DELAY === 2.7 && PK.LIFT_FRAC === 0.25 && PK.LIFT_DAYS === 21 &&
      PK.PG_CLEAR_DAYS === 28 && PK.CONTAINED_FRAC === 0.01);
    assert.deepEqual([...PK.ORDER_LEVELS], [Infinity, 10, 1, 0.1]);
    assert.deepEqual([...PK.PSI_CFR], [0.001, 0.005, 0.01, 0.02]);
  });

  test("P11-D3. the round trip (A7): R0 = β(εP + (1 − a)D), θ = εP/(εP + (1 − a)D) and G = L + P + (1 − θ)D from derive()'s result equal the inputs to 1e-12", () => {
    const synth = [{ ...PG.PRESETS.covid.params, presym: 0.05 }, { ...PG.PRESETS.covid.params, presym: 0.7, subclinical: 0.5, generation: 9 }];
    for (const [label, p] of [...PG.PRESET_ORDER.map((id) => [`preset ${id}`, PG.PRESETS[id].params]), ["synthetic 1", synth[0]], ["synthetic 2", synth[1]]]) {
      const d = PG.derive(p), a = p.subclinical, inf = d.eps * d.P + (1 - a) * d.D;
      assert.ok(PG.check(p).ok, `${label}: feasible`);
      assert.ok(near(d.beta * inf, p.R0, 1e-12), `${label}: R0 round trip`);
      assert.ok(near(d.eps * d.P / inf, p.presym, 1e-12), `${label}: presymptomatic share round trip`);
      assert.ok(near(d.L + d.P + (1 - p.presym) * d.D, p.generation, 1e-12), `${label}: generation interval round trip`);
      assert.ok(near(d.L + d.P, p.incubation, 1e-12) && near(d.D + d.Dh, p.onsetDeath, 1e-12), `${label}: incubation and onset to death`);
      assert.ok(near((1 - a) * d.hs, p.ihr, 1e-12) && near((1 - a) * d.hs * d.fc, p.ifr, 1e-12), `${label}: hospital and death shares per infection`);
      assert.ok(Object.values(d).every(Number.isFinite) && d.D > 0 && d.Dh >= 1 && d.hs <= 1 && d.fc <= 1 && d.eps >= 0, `${label}: finite and feasible`);
    }
    assert.equal(PG.derive({ ...PG.PRESETS.covid.params, substeps: 16 }).nSub, 16, "the substeps hook");
  });

  // The plan gives the id P11-D4 two meanings: plan section 9 and plan section 3.12's "every preset value is a step of its key" (this test) and §4's
  // L0e, one world and two modes (the next). Both run under it.
  test("P11-D4 (plan section 9, plan section 3.12). every preset value is a step of its key (the four presets × the nine disease keys, value-free labels); every key of PATHOGEN.DEFAULT_PARAMS in PARAM_META is a step", () => {
    const meta = Object.fromEntries(PG.PARAM_META.map((m) => [m.key, m]));
    let checked = 0;
    for (const id of PG.PRESET_ORDER) for (const k of DKEYS) {
      assert.ok(meta[k] && meta[k].steps.some((v) => Object.is(v, PG.PRESETS[id].params[k])), `preset ${id}: ${k} is a step`);
      checked++;
    }
    for (const m of PG.PARAM_META) assert.ok(m.steps.some((v) => Object.is(v, PG.DEFAULT_PARAMS[m.key])), `DEFAULT_PARAMS: ${m.key} is a step`);
    assert.equal(checked, 36);
  });

  test("P11-D4. one world, two modes (L0e): a COVID-like run, then the zombie presets × 2 seeds give a fresh world's results; the zombie caches gain no entry; the cold table for coldTol 1 equals a fresh world's; alternating createSim calls", () => {
    const wD = newWorld(), wF = newWorld();
    const pg = ZSim.createSim(wD, PP("covid"), 1, { history: false });
    pg.seedOutbreak("156", 5);
    pg.step(200);
    assert.equal(wD._turnCache.size, 0, "_turnCache");
    assert.equal(wD._airData, undefined, "_airData");
    assert.equal(wD._rTurnCache.size, 0, "_rTurnCache");
    assert.ok(wD._pgTurn && wD._pgAir && wD._pgRT, "the pathogen caches live under their own keys");
    for (const id of ZSim.PRESET_ORDER) for (const seed of [1, 2]) {
      const p = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params };
      const a = ZSim.createSim(wD, p, seed, { history: false }), b = ZSim.createSim(wF, p, seed, { history: false });
      a.seedOutbreak("076", 5); b.seedOutbreak("076", 5);
      while (!a.outcome) a.step(1);
      while (!b.outcome) b.step(1);
      assert.equal(compareSims(a, b), null, `${id}/seed ${seed}`);
    }
    // the cold table of coldTol 1 (shared with zombie strains of cold tolerance 1) equals a fresh world's, row for row
    const wC = newWorld(), zc = ZSim.createSim(wC, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.shambler.params, coldTol: 1 }, 1, { history: false });
    zc.seedOutbreak("156", 5);
    zc.step(200);
    const cD = wD._clim.cold.get(1), cC = wC._clim.cold.get(1), N = wD._clim.N;
    let rows = 0;
    for (let doy = 0; doy < 365; doy++) {
      if (!cC.done[doy]) continue;
      rows++;
      assert.equal(cD.done[doy], 1);
      assert.equal(Buffer.compare(bytes(cD.v.subarray(doy * N, (doy + 1) * N)), bytes(cC.v.subarray(doy * N, (doy + 1) * N))), 0, `cold row ${doy}`);
      assert.equal(Buffer.compare(bytes(wD._clim.T.subarray(doy * N, (doy + 1) * N)), bytes(wC._clim.T.subarray(doy * N, (doy + 1) * N))), 0, `temperature row ${doy}`);
    }
    assert.ok(rows >= 200);
    // alternating createSim calls and steps of both modes on one world
    const wA = newWorld(), wB = newWorld();
    const z1 = ZSim.createSim(wA, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.lurker.params }, 3);
    const p1 = ZSim.createSim(wA, PP("h1n1"), 3);
    const z2 = ZSim.createSim(wA, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.sprinter.params }, 4);
    const p2 = ZSim.createSim(wA, PP("covid", { orders: 3 }), 4);
    const r1 = ZSim.createSim(wB, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.lurker.params }, 3);
    const r2 = ZSim.createSim(wB, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.sprinter.params }, 4);
    for (const [s, k] of [[z1, "356"], [p1, "484"], [z2, "076"], [p2, "156"], [r1, "356"], [r2, "076"]]) s.seedOutbreak(k, 5);
    for (let d = 0; d < 80; d++) for (const s of [z1, p1, z2, p2]) s.step(1);
    r1.step(80); r2.step(80);
    assert.equal(compareSims(z1, r1), null, "lurker beside pathogen runs");
    assert.equal(compareSims(z2, r2), null, "sprinter beside pathogen runs");
    assert.ok(!hasOwn(z1, "_pg") && p1._pg === 1 && hasOwn(p1, "_pg"));
  });

  test("P11-D5. clamp and check: each refusal code on a hand-made case; every carrier finite and in its zombie range; the result frozen, with no nested object; orders, defaults and the carriers' override", () => {
    const base = { ...PG.PRESETS.covid.params };
    const cases = [
      ["missing", "R0", (() => { const p = { ...base }; delete p.R0; return p; })()],
      ["missing", "ifr", { ...base, ifr: "x" }],
      ["missing", "atRisk", { ...base, atRisk: null }],
      ["range", "R0", { ...base, R0: 99 }],
      ["range", "atRisk", { ...base, atRisk: 0 }],
      ["gen", "generation", { ...base, incubation: 7, generation: 6 }],
      ["gen", "generation", { ...base, incubation: 1.495, generation: 1.5, presym: 0 }], // D 0.005 d, below 4/48: in range, off the steps
      ["ifr", "ifr", { ...base, ifr: 0.1, ihr: 0.05 }],
      ["ihr", "ihr", { ...base, subclinical: 0.6, ihr: 0.5 }],
      ["death", "onsetDeath", { ...base, incubation: 1, generation: 30, presym: 0, onsetDeath: 5 }],
    ];
    for (const [code, key, p] of cases) {
      assert.deepEqual(PG.check(p), { ok: false, code, key }, `${code} ${key}`);
      if (code === "range") assert.ok(PG.clamp({ ...p, model: "pathogen" }), "clamp clamps a value out of range");
      else assert.throws(() => PG.clamp(p), new RegExp(`^Error: ZSim\\.PATHOGEN: ${code} ${key}$`));
    }
    assert.throws(() => ZSim.createSim(world, { model: "pathogen" }, 1), /ZSim\.PATHOGEN: missing R0/);
    assert.deepEqual(PG.check(base), { ok: true });
    // gen's least D, 4/48 d (derive()'s cap of 48 sub-steps at 4 per unit rate): no step combination falls below it (the
    // steps' least D is 0.1 d), and a disease just above it runs with every exit probability at most 1/4 per sub-step
    const stepsOf = (k) => PG.PARAM_META.find((m) => m.key === k).steps;
    let least = Infinity;
    for (const I of stepsOf("incubation")) for (const G of stepsOf("generation")) for (const th of stepsOf("presym")) if (G > I) least = Math.min(least, (G - I) / (1 - th));
    assert.ok(least >= 4 / 48 && Math.abs(least - 0.1) < 1e-12, `the steps' least D ${least}`);
    const quick = { ...base, incubation: 1.41, generation: 1.5, presym: 0 }, dq = PG.derive(quick);
    assert.ok(PG.check(quick).ok && dq.nSub === 48 && 1 / (dq.D * dq.nSub) <= 0.25 && 2 / (quick.incubation * dq.nSub) <= 0.25 && 1 / (dq.Dh * dq.nSub) <= 0.25, "D 0.09 d: accepted, exits ≤ 1/4");
    const qs = ZSim.createSim(world, PP(quick, { ...ISO, responses: false, maxDays: 60 }), 1, { history: false });
    qs.seedOutbreak("250", 1000);
    let qOk = true;
    while (!qs.outcome) {
      qs.step(1);
      if (!(qs.massError() <= 1e-12)) qOk = false;
      for (const a of [qs._nS, qs._nE1, qs._nE2, qs._nZ, qs._pgH, qs._nX, qs._nQ]) if (!a.every((x) => Number.isFinite(x) && x >= 0)) qOk = false;
    }
    assert.ok(qOk && qs.outcome.type !== "fell", "D 0.09 d on an isolated pool: mass kept, nothing negative or infinite");
    const zMeta = Object.fromEntries(ZSim.PARAM_META.map((m) => [m.key, m]));
    const carriers = ZSim.PARAM_META.filter((m) => m.group === "strain").map((m) => m.key);
    for (const [label, p] of [...PG.PRESET_ORDER.map((id) => [`preset ${id}`, PG.clamp(PG.PRESETS[id].params)]), ["DEFAULT_PARAMS", PG.DEFAULT_PARAMS]]) {
      assert.ok(Object.isFrozen(p) && p.model === "pathogen", `${label}: frozen, model pathogen`);
      for (const k of carriers) {
        const m = zMeta[k];
        assert.ok(Number.isFinite(p[k]) && p[k] >= m.steps[0] && p[k] <= m.steps[m.steps.length - 1], `${label}: carrier ${k} finite and in range`);
      }
      assert.ok(Object.values(p).every((v) => v === null || typeof v !== "object"), `${label}: no nested object`);
      assert.ok(p.stealth === p.subclinical && p.mobility === 0 && p.coldTol === 1 && p.lethality === 0 && p.reanim === 0, `${label}: the carriers`);
    }
    const d = PG.DEFAULT_PARAMS;
    assert.ok(d.orders === 2 && d.surveillance === 1 && d.military === 1 && d.travelPolicy === 1 && d.cordons === 0 && d.startMonth === 3 && d.maxDays === 730);
    assert.equal(PG.presetOf(d), "covid");
    const c = PG.clamp({ ...base, beta0: 9, mobility: 1, stealth: 0.9, orders: 1.6, junk: { a: 1 }, fn: () => 1, note: "kept", fear: false, R0: 0.1 });
    assert.ok(c.beta0 === 0.55 && c.mobility === 0 && c.stealth === 0.2 && c.orders === 2 && !("junk" in c) && !("fn" in c) && c.note === "kept" && c.fear === false && c.R0 === 0.8);
    assert.equal(PG.clamp({ ...base, orders: 9 }).orders, 3);
    assert.equal(PG.clamp({ ...base, orders: -2 }).orders, 0);
    assert.equal(PG.clamp({ ...base }).fear, true);
    // createSim with model "pathogen" uses clamp; zombie params never gain a model key
    const s = ZSim.createSim(world, PP("covid"), 1, { history: false });
    assert.equal(firstDiff(s.params, PG.clamp(PP("covid")), "params"), null);
    assert.ok(!hasOwn(ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS }, 1, { history: false }).params, "model"));
  });

  // ---------------------------------------------------------------- determinism
  // every own member of a simulation but the world and the phases' scratch (rebuilt by clone), as one digest
  const SCRATCH = new Set([...Object.getPrototypeOf(ZSim.createSim(world, {}, 1, { history: false }))._allocScratch.toString()
    .matchAll(/this\.(_[A-Za-z0-9]+) =/g)].map((m) => m[1]).concat(["_pgPP", "_pgR"]));
  function digest(sim) {
    const h = createHash("sha256");
    for (const k of Object.keys(sim)) {
      if (k === "world" || SCRATCH.has(k)) continue;
      h.update(k + "=");
      const v = sim[k];
      if (ArrayBuffer.isView(v)) h.update(bytes(v));
      else h.update(JSON.stringify(v, (key, x) => (ArrayBuffer.isView(x) ? Buffer.from(bytes(x)).toString("base64") : (x instanceof Map ? [...x] : x))) ?? "u");
    }
    return h.digest("hex");
  }
  test("P11-C. determinism (L1): the same seed twice; a clone on day 120 continued; runHeadless against createSim with step(1); setParams({orders}) and setOverride({lock}) mid-run, replayed; P1 and P2 codes round-trip; the memory of the pathogen extras", () => {
    const run = (calls, cloneAt) => {
      const s = ZSim.createSim(world, PP("covid", { orders: 1 }), 3);
      s.seedOutbreak("156", 5);
      let c = null;
      for (let d = 1; d <= 200; d++) {
        if (calls[d]) calls[d](s);
        s.step(1);
        if (d === cloneAt) { c = s.clone(); assert.ok(hasOwn(c, "_pg") && c._pg === 1, "a pathogen clone keeps its own _pg"); }
      }
      return { s, c };
    };
    const a = run({}), b = run({});
    assert.equal(digest(a.s), digest(b.s), "the same seed twice");
    const { s: o, c } = run({}, 120);
    for (let d = 121; d <= 200; d++) c.step(1);
    assert.equal(digest(c), digest(o), "a clone of day 120 continued to day 200");
    // mid-run decisions, replayed
    const calls = {
      30: (s) => s.setParams({ orders: 3 }), 45: (s) => s.setOverride("250", { lock: "off" }), 60: (s) => s.setOverride("840", { lock: "on", air: "closed" }),
      90: (s) => s.setParams({ orders: 0, travelPolicy: 2 }), 120: (s) => s.setOverride("250", { lock: "auto" }), 150: (s) => s.setParams({ orders: 1 }),
    };
    const x = run(calls), y = run(calls);
    assert.equal(digest(x.s), digest(y.s), "setParams and setOverride mid-run, replayed");
    assert.notEqual(digest(x.s), digest(a.s));
    const kinds = x.s.events.filter((e) => e.type === "intervention").map((e) => e.text);
    assert.ok(kinds.includes("Stay-at-home orders: Early") && kinds.includes("France: stay-at-home barred by decision") &&
      kinds.includes("The United States: flights grounded by order, stay-at-home ordered by decision") && kinds.includes("France: stay-at-home back under normal policy"), kinds.join("; "));
    // runHeadless against createSim stepped one day at a time
    for (const [id, pz, seed] of [["covid", "156", 2], ["h1n1", "484", 1]]) {
      const p = PP(id, { maxDays: 300 });
      const s = ZSim.createSim(world, p, seed, { history: false });
      s.seedOutbreak(pz, 5);
      while (!s.outcome) s.step(1);
      const o2 = s.outcome;
      let rO = 0, rF = 0;
      for (let r = 0; r < world.nR; r++) { if (s.rOverDay[r] >= 0) rO++; if (s.rFallDay[r] >= 0) rF++; }
      assert.deepEqual(ZSim.runHeadless(world, p, seed, pz), { outcome: o2.type, humansLeftFrac: o2.summary.humansLeftFrac, zombiesPeak: o2.summary.zombiesPeak,
        countriesReached: o2.summary.countriesReached, countriesFallen: o2.summary.countriesFallen, endDay: o2.day,
        countriesReachedRule: o2.summary.countriesReachedRule, countriesFallenRule: o2.summary.countriesFallenRule, regionsOverrun: rO, regionsFallen: rF });
      assert.deepEqual(Object.keys(o2.summary.pathogen), ["everInfected", "deaths", "peakIll", "peakIllDay", "peakHospital", "peakHospitalDay"]);
    }
    // P1 and P2 codes (plan section 3.12)
    const cn = idx("156"), def = ZSim.defaultRegion(world, "156");
    const scn = { patientZero: "156", seed: 77, params: PP("covid", { orders: 3, surveillance: 1.4, cordons: 1, startMonth: 12 }) };
    const p1 = PG.encode(scn, world), p2 = PG.encode({ ...scn, region: def === 0 ? 1 : 0 }, world);
    assert.match(p1, /^P1-CHN-25-[0-9A-Z]{15}$/);
    assert.match(p2, /^P2-CHN-25-[0-9A-Z]{15}-[0-9A-Z]{3}$/);
    for (const code of [p1, p2]) {
      const dcd = PG.decode(code, world);
      assert.ok(dcd && dcd.patientZero === "156" && dcd.seed === 77 && dcd.params.model === "pathogen");
      assert.equal(PG.encode(dcd, world), code, "round trip");
      assert.equal(PG.presetOf(dcd.params), "covid");
      assert.ok(dcd.params.orders === 3 && dcd.params.surveillance === 1.4 && dcd.params.cordons === 1 && dcd.params.startMonth === 12);
      assert.equal(ZSim.decode(code, world), null, "ZSim.decode refuses P codes");
    }
    assert.equal(PG.decode(p1, world).region, def);
    assert.equal(PG.decode(p1.toLowerCase(), world).seed, 77);
    assert.equal(PG.decode(ZSim.encode({ patientZero: "076" }, world), world), null, "PATHOGEN.decode refuses Z codes");
    for (const bad of ["P1-CHN-1-0", "P3-CHN-1-" + "0".repeat(15), p1 + "-0AA", p2.slice(0, -3), "P1-ATA-1-" + p1.slice(-15), 42, null])
      assert.equal(PG.decode(bad, world), null, String(bad));
    // an infeasible step combination (generation 1.5 with incubation 21) decodes to null
    const digits = p1.slice(-15).split(""), G = PG.PARAM_META.findIndex((m) => m.key === "generation"), I = PG.PARAM_META.findIndex((m) => m.key === "incubation");
    digits[G] = "0"; digits[I] = (PG.PARAM_META[I].steps.length - 1).toString(36).toUpperCase();
    assert.equal(PG.decode(p1.slice(0, -15) + digits.join(""), world), null);
    assert.throws(() => PG.encode({ patientZero: "156", params: { orders: 1 } }, world), /missing R0/);
    // memory: the pathogen extras of a simulation with history (plan §7: ≤ 1.5 MB)
    const mem = ZSim.createSim(world, PP("covid"), 1);
    const extra = ["_nQ", "_pgH", "_pgLS", "_pgLow", "_ovLock", "_pgDK", "_pgPP", "_pgR", "_pgHQ", "_pgHH", "_pgHV", "_pgHA", "_pgHistQ", "_pgHistH"]
      .reduce((t, k) => t + mem[k].byteLength, 0);
    console.log(`# P11-C: pathogen extras ${extra} bytes with history (730 days)`);
    assert.ok(extra <= 1.5e6, `${extra} bytes`);
    const zsim = ZSim.createSim(world, {}, 1);
    assert.deepEqual(Object.keys(mem).filter((k) => !hasOwn(zsim, k)).sort(),
      ["_nQ", "_ovLock", "_pg", "_pgAdm", "_pgC", "_pgDK", "_pgH", "_pgHA", "_pgHH", "_pgHQ", "_pgHV", "_pgHistH", "_pgHistQ", "_pgLS", "_pgLow", "_pgPP", "_pgR"]);
    assert.equal(mem.pathogenView(0).Q.length, world.n);
    assert.equal(ZSim.createSim(world, PP("covid"), 1, { history: false }).pathogenView(0), null);
    assert.equal(zsim.pathogenView(0), null);
    assert.equal(zsim.pathogenSeries(), null);
  });

  // ---------------------------------------------------------------- world runs of the in-sample presets (P11-O, T1, T2, M6, M8)
  // COVID-like from China (default levers, orders On the count) and H1N1-like from Mexico (its pre-selection, Never),
  // seeds 1-2, 400 days, full history, an observer sampled every day; and both responses off, seed 1.
  let worldRunsMemo = null;
  const RING = ZOfficial.CONSTANTS.RING;
  function worldRuns() {
    if (worldRunsMemo) return worldRunsMemo;
    const runs = [];
    const specs = [];
    for (const seed of [1, 2]) specs.push(["covid", "156", seed, {}], ["h1n1", "484", seed, { orders: PG.ordersFor(PG.PRESETS.h1n1.params).level }]);
    specs.push(["covid", "156", 1, { responses: false }], ["h1n1", "484", 1, { responses: false }]);
    const n = world.n;
    for (const [id, pz, seed, extra] of specs) {
      const s = ZSim.createSim(world, PP(id, { maxDays: 400, ...extra }), seed);
      const obs = ZOfficial.observe(s), rec = newRec(s);
      recLive(rec, s, 0);
      s.seedOutbreak(pz, 5);
      obs.sample(); recLive(rec, s, 0);
      const f = { tag: `${id}/${pz}/seed ${seed}${extra.responses === false ? "/responses off" : ""}`, s, obs, rec, truth: 0, members: [], flights: [],
        travelZH: 0, statuses: new Set(), samples: 0 };
      const runV = new Float64Array(n), runD = new Float64Array(n);
      const check = () => {
        const st = s.state, t = s.day, o = (t % RING) * n;
        for (let i = 0; i < n; i++) {
          const v = world.pop0[i] - st.S[i] - st.R[i], dd = st.C[i] + st.X[i];
          if (v > runV[i]) runV[i] = v;
          if (dd > runD[i]) runD[i] = dd;
          if (!Object.is(obs._curV[i], runV[i]) || !Object.is(obs._curD[i], runD[i]) || !Object.is(obs._rA[o + i], st.E1[i] + st.E2[i] + st.Z[i])) f.truth++;
          f.statuses.add(st.status[i]);
        }
        f.samples++;
      };
      check();
      while (!s.outcome) {
        const st = s.state, idle = [];
        for (let i = 0; i < n; i++) if (world.inhabited[i] && st.E1[i] + st.E2[i] + st.Z[i] === 0) idle.push([i, st.X[i]]);
        s.step(1);
        obs.sample(); recLive(rec, s, s.day);
        for (const [i, x] of idle) if (st.Z[i] !== 0 || s._pgH[i] !== 0 || st.X[i] !== x) f.travelZH++;
        for (const fl of s.flights) f.flights.push([fl.zombies, fl.contained]);
        check();
      }
      f.violations = checkObserver(ZOfficial, obs, rec, s);
      runs.push(f);
    }
    worldRunsMemo = runs;
    return runs;
  }
  test("P11-O. the observer contract (plan section 3.13, L2): every member present with its type and length; the observer's V, Dt and A equal the engine's running maxima of pop0 − S − R and C + X and E1 + E2 + Z on every sample; 0 invariant violations; codes equal ZOfficial._internal's (COVID-like and H1N1-like from China and Mexico, seeds 1-2, 400 days)", () => {
    const n = world.n;
    for (const f of worldRuns()) {
      const s = f.s, st = s.state, T = s.params.maxDays + 1;
      assert.ok(Number.isInteger(s.day) && Number.isInteger(s.seed) && typeof s.params.stealth === "number" && s.params.stealth >= 0 && s.params.stealth <= 1 &&
        typeof s.params.surveillance === "number" && s.params.surveillance > 0 && s.params.maxDays === 400, `${f.tag}: day, seed and params`);
      assert.ok(s._govDown instanceof Uint8Array && s._govDown.length === n && s._govDown.every((x) => x === 0), `${f.tag}: _govDown, all 0`);
      for (const k of ["S", "E1", "E2", "Z", "C", "X", "R"]) assert.ok(st[k] instanceof Float64Array && st[k].length === n, `${f.tag}: state.${k}`);
      assert.ok(st.C.every((x) => x === 0), `${f.tag}: C all 0`);
      for (const k of ["status", "flags"]) assert.ok(st[k] instanceof Uint8Array && st[k].length === n, `${f.tag}: state.${k}`);
      for (const k of ["firstDay", "detectDay", "announceDay", "fallDay"]) assert.ok(st[k] instanceof Int16Array && st[k].length === n, `${f.tag}: state.${k}`);
      assert.ok(st.fallDay.every((x) => x === -1), `${f.tag}: fallDay all −1`);
      for (const k of ["S", "E", "Z", "D", "R", "status"]) assert.ok(s.hist[k] && s.hist[k].length === T * n, `${f.tag}: hist.${k}`);
      assert.ok(s.outcome && Number.isInteger(s.outcome.day) && s.endedAt === null, `${f.tag}: outcome`);
      assert.equal(f.truth, 0, `${f.tag}: the observer's truth differs from the engine's on ${f.truth} country-samples`);
      assert.equal(f.obs._viol, 0, `${f.tag}: announced countries found CLEAN or HIDDEN`);
      assert.equal(f.violations.violations, 0, `${f.tag}: ${f.violations.msgs.join(" | ")}`);
      assert.ok(f.violations.days >= 300 && f.samples >= 300, `${f.tag}: days checked`);
      // the published figures exist and the truth is exact: the world's ever infected equals the observer's ΣV
      const series = s.pathogenSeries();
      assert.ok(Math.abs(f.obs._tV[s.day] - series.everInfected[s.day]) <= 1e-6 * Math.max(1, series.everInfected[s.day]), `${f.tag}: Σ V`);
    }
    assert.deepEqual({ ...ZSim.STATUS }, { ...ZOfficial._internal.STATUS });
    assert.deepEqual({ ...ZSim.FLAG }, Object.fromEntries(Object.entries(ZOfficial._internal.FLAG)));
    const rs = worldRuns().filter((f) => f.s.params.responses);
    console.log(`# P11-O: ${rs.map((f) => `${f.tag}: ${f.s.outcome.type} day ${f.s.outcome.day}, reported cases ${Math.round(f.obs._wCases[f.s.day])} of ${Math.round(f.s.pathogenSeries().everInfected[f.s.day])} infected`).join("; ")}`);
  });

  const ZOMBIE_WORDS = /zombie|undead|\bbites?\b|\bbitten\b|attack|martial law|patient zero|\bstrain\b|humans left|hiding|the dead\b|survivors|the living/i;
  test("P11-T1. no event text of the in-sample world runs contains a zombie word", () => {
    let n = 0;
    for (const f of worldRuns()) for (const e of f.s.events) {
      n++;
      assert.ok(!ZOMBIE_WORDS.test(e.text), `${f.tag}: ${e.type} "${e.text}"`);
    }
    assert.ok(n > 1000);
  });

  test("P11-T2. the event types of those runs are the zombie engine's plus lifted (and lifted occurs)", () => {
    const v8Types = new Set([...readFileSync(resolve(root, "tools/baseline-v8/sim.js"), "utf8").matchAll(/_emit\("([A-Za-z]+)"/g)].map((m) => m[1]));
    const seen = new Set();
    for (const f of worldRuns()) for (const e of f.s.events) seen.add(e.type);
    for (const t of seen) assert.ok(v8Types.has(t) || t === "lifted", t);
    assert.ok(seen.has("lifted") && seen.has("lockdown") && seen.has("cleared") && seen.has("outcome"), [...seen].join(", "));
    const pgTypes = new Set([...readFileSync(resolve(root, "src/sim.js"), "utf8").matchAll(/_emit\("([A-Za-z]+)"/g)].map((m) => m[1]));
    assert.deepEqual([...pgTypes].filter((t) => !v8Types.has(t)), ["lifted"]);
  });

  // ---------------------------------------------------------------- L1: kernel checks on isolated pools (§5.2)
  // China as one pool, travel, international movement, regions and responses off, fear off (the hidden hook), 1,000
  // seeded, maxDays 2,000: per day the people ever infected V = pop0 − S − R, the infections (seeds on day 0 and
  // history.newBites), deaths (history.newDeaths) and admissions to H (pathogenSeries().admissions).
  function isoRun(disease, extra = {}, key = "156", seedCount = 1000) {
    const s = ZSim.createSim(world, PP(disease, { ...ISO, responses: false, fear: false, maxDays: 2000, ...extra }), 1, { history: false });
    s.seedOutbreak(key, seedCount);
    const i = idx(key), V = [world.pop0[i] - s.state.S[i] - s.state.R[i]];
    let mErr = s.massError(), R0 = s.state.R[i], rConst = true;
    while (!s.outcome) {
      s.step(1);
      V.push(world.pop0[i] - s.state.S[i] - s.state.R[i]);
      mErr = Math.max(mErr, s.massError());
      if (s.state.R[i] !== R0) rConst = false;
    }
    const inf = Array.from(s.history.newBites.subarray(0, s.day + 1)); inf[0] = seedCount;
    const deaths = Array.from(s.history.newDeaths.subarray(0, s.day + 1));
    const adm = Array.from(s.pathogenSeries().admissions);
    const sum = (a) => a.reduce((t, x) => t + x, 0), mean = (a) => a.reduce((t, x, d) => t + d * x, 0) / sum(a);
    const pool = world.pop0[i] * s.params.atRisk;
    return { s, i, V, mErr, rConst, pool, final: V[V.length - 1] / pool, infections: sum(inf), deaths: sum(deaths), admissions: sum(adm),
      meanInf: mean(inf), meanDeath: mean(deaths) };
  }
  function growth(V, pool) {
    const pts = [];
    V.forEach((v, t) => { if (v >= 1e4 && v <= 0.01 * pool) pts.push([t, Math.log(v)]); });
    const n = pts.length, mx = pts.reduce((t, p) => t + p[0], 0) / n, my = pts.reduce((t, p) => t + p[1], 0) / n;
    return pts.reduce((t, p) => t + (p[0] - mx) * (p[1] - my), 0) / pts.reduce((t, p) => t + (p[0] - mx) ** 2, 0);
  }
  const TARGET = { covid: { r: 0.1279, z: 0.8437 }, h1n1: { r: 0.2323, z: 0.5828 } };
  const isoMemo = {};
  const iso = (id) => isoMemo[id] || (isoMemo[id] = isoRun(id));
  test("K1-K5. kernel checks against analytic values (isolated pool, China, COVID-like and H1N1-like): early growth within ±5% of plan §2.3's r; final size within ±1 point; deaths and H entries per infection within ±2% of IFR and IHR; mean death day − mean onset day within ±5% of OD", () => {
    const rows = [];
    for (const id of IN_SAMPLE) {
      const p = PG.PRESETS[id].params, x = iso(id), r = growth(x.V, x.pool);
      const onsetToDeath = x.meanDeath - (x.meanInf + p.incubation); // a case's onset follows its infection by L + P = I
      rows.push(`${id}: r ${r.toFixed(4)} (${TARGET[id].r}), final ${x.final.toFixed(4)} (${TARGET[id].z}), deaths/infection ${(x.deaths / x.V.at(-1)).toPrecision(4)} (${p.ifr}), ` +
        `H/infection ${(x.admissions / x.V.at(-1)).toPrecision(4)} (${p.ihr}), onset to death ${onsetToDeath.toFixed(2)} (${p.onsetDeath}), day ${x.s.day}`);
      assert.ok(Math.abs(r / TARGET[id].r - 1) <= 0.05, `K1 ${id}: r ${r}`);
      assert.ok(Math.abs(x.final - TARGET[id].z) <= 0.01, `K2 ${id}: final size ${x.final}`);
      assert.ok(Math.abs(x.deaths / x.V.at(-1) / p.ifr - 1) <= 0.02, `K3 ${id}: deaths per infection`);
      assert.ok(Math.abs(x.admissions / x.V.at(-1) / p.ihr - 1) <= 0.02, `K4 ${id}: H entries per infection`);
      assert.ok(Math.abs(onsetToDeath / p.onsetDeath - 1) <= 0.05, `K5 ${id}: onset to death ${onsetToDeath}`);
      assert.ok(Math.abs(x.infections - x.V.at(-1)) <= 1e-6 * x.V.at(-1), `${id}: infections counted = V`);
      assert.equal(x.s.outcome.type, "contained", `${id}: the epidemic ends`);
      assert.match(x.s.events.at(-1).text, /^The epidemic is over\. Day \d+\.$/);
    }
    console.log(`# K1-K5: ${rows.join("; ")}`);
  });

  test("K6. massError ≤ 1e-12 every day (the K1 runs; India with regions on, regionError too); the SARS-like and mpox-like presets: invariants only on a 100-day isolated pool, nothing printed", () => {
    for (const id of IN_SAMPLE) assert.ok(iso(id).mErr <= 1e-12, `${id}: massError ${iso(id).mErr}`);
    const s = ZSim.createSim(world, PP("covid", { intl: false, responses: false, maxDays: 200 }), 1, { history: false });
    s.seedOutbreak("356", 1000);
    let mE = 0, rE = 0;
    while (!s.outcome) { s.step(1); mE = Math.max(mE, s.massError()); rE = Math.max(rE, s.regionError()); }
    assert.ok(mE <= 1e-12 && rE <= 1e-12, `India: massError ${mE}, regionError ${rE}`);
    assert.ok(s.rFirstDay.filter((d) => d >= 0).length > 3, "India: several regions reached by road and domestic flight");
    // held-out presets: invariants only (assert.ok, value-free labels, nothing printed); one isolated pool, no travel
    const fr = idx("250");
    for (const id of HELD_OUT) {
      const h = ZSim.createSim(world, PP(id, { ...ISO, responses: false, maxDays: 100 }), 1);
      h.seedOutbreak("250", 1000);
      let ok = true, okNaN = true;
      while (!h.outcome) {
        h.step(1);
        if (!(h.massError() <= 1e-12)) ok = false;
        for (const a of [h._nS, h._nE1, h._nE2, h._nZ, h._nX, h._nR, h._nQ, h._pgH]) if (!Number.isFinite(a[fr]) || a[fr] < 0) okNaN = false;
      }
      for (const k of Object.keys(h.history)) if (!h.history[k].every(Number.isFinite)) okNaN = false;
      assert.ok(ok, `held-out preset ${id}: massError at most 1e-12 every day`);
      assert.ok(okNaN, `held-out preset ${id}: no NaN, nothing negative`);
      assert.ok(h.day === 100 || h.outcome.type === "contained", `held-out preset ${id}: the run ends normally`);
    }
  });

  test("K7. sub-step convergence (A6): r and final size at nSub against 2·nSub (the substeps hook) within 1% (relative) and 0.5 point", () => {
    const rows = [];
    for (const id of IN_SAMPLE) {
      const x = iso(id), y = isoRun(id, { substeps: 2 * PG.derive(PG.PRESETS[id].params).nSub });
      const r1 = growth(x.V, x.pool), r2 = growth(y.V, y.pool);
      rows.push(`${id}: r ${r1.toFixed(4)} vs ${r2.toFixed(4)}, final ${x.final.toFixed(4)} vs ${y.final.toFixed(4)}`);
      assert.ok(Math.abs(r1 / r2 - 1) <= 0.01, `${id}: r ${r1} vs ${r2}`);
      assert.ok(Math.abs(x.final - y.final) <= 0.005, `${id}: final size ${x.final} vs ${y.final}`);
    }
    console.log(`# K7: ${rows.join("; ")}`);
  });

  test("K8. a small discrete pool (Iceland, 10 seeded): integer compartments, none negative, mass exact while discrete", () => {
    let checked = 0;
    for (const seed of [1, 2, 3]) {
      const s = ZSim.createSim(world, PP("covid", { ...ISO, responses: false, maxDays: 300 }), seed, { history: false });
      s.seedOutbreak("352", 10);
      const i = idx("352"), pop = world.pop0[i];
      while (!s.outcome && s._nMode[i] === 1) {
        s.step(1);
        if (s._nMode[i] !== 1) break;
        const v = [s._nS[i], s._nE1[i], s._nE2[i], s._nZ[i], s._pgH[i], s._nX[i], s._nQ[i], s._nR[i], s._nC[i]];
        assert.ok(v.every((x) => Number.isInteger(x) && x >= 0), `seed ${seed}, day ${s.day}: ${v.join(", ")}`);
        assert.equal(v[0] + v[1] + v[2] + v[3] + v[5] + v[6] + v[7], pop, `seed ${seed}, day ${s.day}: mass`);
        assert.ok(s.massError() <= 1e-12);
        checked++;
      }
    }
    assert.ok(checked >= 20, `${checked} discrete days`);
  });

  test("K9. a synthetic at-risk disease (share 0.02, R0 2.0; not a preset): the attack inside the at-risk group within ±1 point of z(2.0); R constant; the observer's V equals the infections", () => {
    const syn = { ...PG.PRESETS.covid.params, R0: 2.0, atRisk: 0.02 };
    assert.equal(PG.presetOf(syn), "custom");
    let z = 0.5;
    for (let k = 0; k < 200; k++) z = 1 - Math.exp(-2 * z);
    const x = isoRun(syn);
    assert.ok(x.rConst, "R constant");
    assert.ok(Math.abs(x.s.state.R[x.i] - 0.98 * world.pop0[x.i]) <= 1e-6 * world.pop0[x.i], "R holds the people outside the network");
    const attack = x.V.at(-1) / x.pool;
    console.log(`# K9: attack inside the at-risk group ${attack.toFixed(4)} (z(2.0) ${z.toFixed(4)}), day ${x.s.day}`);
    assert.ok(Math.abs(attack - z) <= 0.01, `attack ${attack}`);
    // the observer, on the same run with responses off: its truth V equals the infections counted
    const s = ZSim.createSim(world, PP(syn, { ...ISO, responses: false, fear: false, maxDays: 2000 }), 1, { history: false });
    const obs = ZOfficial.observe(s);
    s.seedOutbreak("156", 1000);
    obs.sample();
    // equal up to rounding: the mode switch's residue of at most one person per compartment goes to S (plan §3.5)
    let infections = 1000, worst = 0;
    while (!s.outcome) {
      s.step(1); obs.sample();
      infections += s.history.newBites[s.day];
      worst = Math.max(worst, Math.abs(obs._curV[x.i] - infections) - 1e-9 * infections);
    }
    assert.ok(worst <= 4, `the observer's V against the infections: ${worst} people apart`);
  });

  // ---------------------------------------------------------------- L3: mechanisms (§5.3)
  // M1 as the plan words it (responses at full strength: hand-set detection, health 1, gov 1, and no other condition) FAILS
  // with a correct kernel: with the tracers unsaturated the ordering reverses. At a fixed generation interval a low θ gives a
  // short D (3.16 d against 5.45 d), so isolation after a 2.7-day delay removes less of it (qZ 0.539 against 0.669), while the
  // tracers quarantine about half of the presymptomatic people either way. That is plan section 11.2's stop "M1 fails with a correct
  // kernel", resolved by its bracket: recorded in A35 and B.1 (isolation with ISO_DELAY 2.7 d does not reproduce Fraser's
  // ordering under full responses), the constants kept, and the guide does not claim the ordering. The test pins qZ =
  // σ/(σ + 1/D); each run's Rt equal to the plan's formula R0(1 − π)(θ(1 − qE) + (1 − θ)(1 − qZ))·S/N with π, κ, Zcap, qE and
  // qZ computed here from §3.6, not read back from explainP (so the reversal is derive()'s arithmetic, not a kernel fault);
  // the reversal itself (the record); and, as an extra check, the ordering with the tracers saturated (1,000,000 community
  // cases hand-set on day 0 beside the 1,000 seeded overwhelm them, κ_eff → 0), which J7's anchor assumes.
  test("M1. Fraser's ordering (J6): synthetic diseases R0 2.5, I 5, G 8, a 0, θ 0.05 or 0.45 on one pool, responses at full strength (hand-set detection, health 1, gov 1): qZ = σ/(σ + 1/D) and Rt equal the plan's formulas; as worded the ordering fails with a correct kernel (plan section 11.2's stop, recorded); with the tracers saturated the post-onset disease has the lower Rt and final attack", () => {
    const wM = newWorld(), fr = wM.indexOf("250");
    wM.health[fr] = 1; wM.gov[fr] = 1;
    const out = {};
    for (const big of [true, false]) for (const th of [0.05, 0.45]) {
      const dis = { R0: 2.5, incubation: 5, generation: 8, presym: th, subclinical: 0, ifr: 0.0066, ihr: 0.029, onsetDeath: 17.8, atRisk: 1 };
      const s = ZSim.createSim(wM, PP(dis, { ...ISO, orders: 0, fear: false, ownFigures: false, maxDays: 2000 }), 1, { history: false });
      s.seedOutbreak("250", 1000);
      if (big) { s._nS[fr] -= 1e6; s._nZ[fr] += 1e6; }
      s.state.status[fr] = ST.DETECTED; s.state.detectDay[fr] = 0; s.state.announceDay[fr] = 0;
      s.step(20);
      const e = s.explain("250"), D = PG.derive(dis).D, st = s.state;
      // §3.6 at health 1, gov 1, no order, no cordon, fear off, military 1, a 0: resp, π, σ and qZ, κ, Zcap, κ_eff and qE
      const resp = Math.max(K.PREP_WEIGHT * e.readiness, 1 - Math.exp(-20 / 3)), pi = Math.min(PK.ORDER_CAP, PK.ORDER_SCALE * 0.15 * resp);
      const sigma = resp / PK.ISO_DELAY, qZ = sigma / (sigma + 1 / D);
      const zc = st.Z[fr] - s._pgH[fr], kap = K.KAPPA_MAX * resp, cap = K.CAP_COEF * wM.pop0[fr] * 1.2 * 1.2;
      const ke = kap / (1 + zc / cap), qE = ke / (ke + 2 / 5), sN = st.S[fr] / (st.S[fr] + st.E1[fr] + st.E2[fr] + zc + s._nQ[fr]);
      assert.ok(e.resp === resp && e.beta.fear === 0 && e.cordon === 0, `θ ${th}: resp, no fear, no cordon`);
      assert.ok(near(e.isolation, qZ, 1e-15), `θ ${th}: qZ`);
      assert.ok(near(e.Rt, 2.5 * (1 - pi) * (th * (1 - qE) + (1 - th) * (1 - qZ)) * sN, 1e-9), `θ ${th}: Rt equals the plan's formula`);
      while (!s.outcome) s.step(1);
      out[`${big ? "big" : "small"} ${th}`] = { Rt: e.Rt, qE: e.tracing, attack: (wM.pop0[fr] - s.state.S[fr] - s.state.R[fr]) / wM.pop0[fr], qZ: e.isolation };
    }
    const f = (k) => `Rt ${out[k].Rt.toFixed(3)} (qZ ${out[k].qZ.toFixed(3)}, qE ${out[k].qE.toFixed(3)}), attack ${out[k].attack.toPrecision(4)}`;
    console.log(`# M1 as worded (tracers unsaturated): θ 0.05: ${f("small 0.05")}; θ 0.45: ${f("small 0.45")}: the ordering fails (plan section 11.2, recorded in A35 and B.1)`);
    console.log(`# M1, extra check (tracers saturated): θ 0.05: ${f("big 0.05")}; θ 0.45: ${f("big 0.45")}`);
    assert.ok(out["small 0.05"].qE > 0.4 && out["small 0.45"].qE > 0.4, "as worded: the tracers are not saturated");
    assert.ok(out["small 0.05"].Rt > out["small 0.45"].Rt && out["small 0.05"].attack > out["small 0.45"].attack,
      "the record: as worded, the post-onset disease has the higher Rt and the higher final attack");
    assert.ok(out["big 0.05"].qE < 0.05 && out["big 0.45"].qE < 0.05, "tracing saturated");
    assert.ok(out["big 0.05"].Rt < out["big 0.45"].Rt, "saturated: the post-onset disease has the lower Rt");
    assert.ok(out["big 0.05"].attack < out["big 0.45"].attack, "saturated: the post-onset disease has the lower final attack");
  });

  // a hand-set French clone: one pool, nothing moving, COVID-like, day 300, detected on day 50, an order of day 50
  function franceClone(wF, extra = {}) {
    const fr = wF.indexOf("250");
    const s = ZSim.createSim(wF, PP("covid", { ...ISO, ownFigures: false, runOn: true, maxDays: 400, ...extra }), 1, { history: false });
    s.seedOutbreak("250", 5);
    s.step(1);
    const c = s.clone();
    c.day = 300; c.globalAlertDay = -1;
    c.state.status[fr] = ST.LOCKDOWN; c.state.detectDay[fr] = 50; c.state.announceDay[fr] = 50; c.state.lockDay[fr] = 50; c._pgLS[fr] = 50; c._lockAt[fr] = 50;
    c.behaviour.F[fr] = 0; c.behaviour.cordon[fr] = 0;
    return { c, fr };
  }
  // hand-set: `ill` people ill in country fr, all in H (not infectious), nobody latent; S takes up the difference
  function setIll(s, fr, ill) {
    s._nS[fr] -= ill - (s._nE1[fr] + s._nE2[fr] + s._nZ[fr]); s._nE1[fr] = 0; s._nE2[fr] = 0; s._nZ[fr] = ill; s._pgH[fr] = ill;
  }
  // M2's pass condition, restated (recorded in A35 beside M1 and M4): the plan asks for explainP's Rt/R0 with tracing
  // saturated (qE = 0). qE is never exactly 0 on a clone with S/N = 1, so the test checks the identity
  // (1 − π)(θ + (1 − θ)(1 − qZ)) = 0.67/2.90 from explainP's π and qZ, and explainP's Rt against the plan's formula with its qE.
  test("M2. order strength (J7): France (gov 0.75, health 0.85), resp 1, a fully ramped order, S/N = 1, fear below π: explainP's π is 0.6750 and (1 − π)(θ + (1 − θ)(1 − qZ)) = 0.67/2.90 to 1e-9; Rt/R0 is that cut with explainP's qE and S/N; with gov 1 the cut is capped at 0.9", () => {
    const wF = newWorld(), { c, fr } = franceClone(wF);
    assert.ok(wF.gov[fr] === 0.75 && wF.health[fr] === 0.85);
    const e = c.explain("250"), cov = PG.PRESETS.covid.params, d = PG.derive(cov), th = cov.presym;
    const sigma = 0.85 * (0.3 + 0.7 * 0.75) / 2.7, qZ = sigma / (sigma + 1 / d.D);
    const piFull = 1 - (0.67 / 2.9) / (th + (1 - th) * (1 - qZ));
    console.log(`# M2: π ${e.beta.pi.toFixed(6)} (π_full ${piFull.toFixed(6)}), qZ ${e.isolation.toFixed(6)}, ORDER_SCALE ${PK.ORDER_SCALE.toFixed(6)}, Rt ${e.Rt.toFixed(4)}`);
    assert.equal(e.resp, 1);
    assert.ok(Math.abs(e.beta.pi - piFull) <= 1e-9 && Math.abs(e.beta.pi - 0.6750) < 5e-5, `π ${e.beta.pi}`);
    assert.ok(Math.abs(e.isolation - qZ) <= 1e-15 && Math.abs(qZ - 0.5161) < 5e-5);
    assert.ok(Math.abs((1 - e.beta.pi) * (th + (1 - th) * (1 - e.isolation)) - 0.67 / 2.9) <= 1e-9, "the whole stack's cut equals Salje's 0.67/2.90");
    assert.ok(e.beta.cut === e.beta.pi && e.beta.fear === 0 && e.beta.cordon === 1, "fear below π, no cordon");
    const rtWant = cov.R0 * (1 - e.beta.pi) * (th * (1 - e.tracing) + (1 - th) * (1 - e.isolation)) * e.susceptibleShare;
    assert.ok(near(e.Rt, rtWant, 1e-12), `Rt ${e.Rt} vs ${rtWant}`);
    assert.ok(e.susceptibleShare > 0.999999, "S/N = 1");
    // the response-side rates from their own formulas (§3.6), not read back from explainP (M10 compares the kernel with
    // explainP): under the order, tracing κ with LOCK_RESP_MULT and the subclinical share, and β_i; then a clone under
    // guidance only, with public-health capacity 1.7, a hot-zone cordon and fear hand-set above π: κ, Zcap, φF = FEAR_MAX·F
    // as the cut, the cordon factors and β_i
    const kap = (lockM, cord) => K.KAPPA_MAX * 0.85 * (0.3 + 0.7 * 0.75) * lockM * (1 - 0.7 * cov.subclinical) * (1 - K.CORDON_KAPPA * cord);
    const capOf = (mil) => K.CAP_COEF * wF.pop0[fr] * (0.2 + 0.75) * (0.2 + 0.85) * mil;
    assert.ok(near(e.tracingRate.kappa, kap(K.LOCK_RESP_MULT, 0), 1e-12) && near(e.tracingRate.capacity, capOf(1), 1e-12), "under the order: κ and Zcap");
    assert.ok(near(e.beta.total, d.beta * (1 - piFull), 1e-9), "under the order: β_i");
    const { c: cg } = franceClone(wF, { military: 1.7 });
    cg.state.status[fr] = ST.DETECTED; cg._lockAt[fr] = -1; cg.behaviour.F[fr] = 0.9; cg.behaviour.cordon[fr] = 1;
    const eg = cg.explain("250"), piG = PK.ORDER_SCALE * 0.15 * 0.75, phiF = K.FEAR_MAX * 0.9;
    assert.ok(eg.resp === 1 && phiF > piG && near(eg.beta.pi, piG, 1e-12) && eg.beta.orders === 0, "guidance only: π");
    assert.ok(near(eg.beta.fear, phiF, 1e-12) && near(eg.beta.cut, phiF, 1e-12), "fear: φF = FEAR_MAX·F, the larger cut acts");
    assert.ok(near(eg.beta.cordon, 1 - K.CORDON_BETA, 1e-12) && near(eg.beta.total, d.beta * (1 - phiF) * (1 - K.CORDON_BETA), 1e-12), "the cordon factor and β_i");
    assert.ok(near(eg.tracingRate.kappa, kap(1, 1), 1e-12), "guidance only, a cordon: κ");
    assert.ok(near(eg.tracingRate.capacity, capOf(1.7), 1e-12), "public-health capacity 1.7: Zcap");
    // before detection and before the global alert, resp is 0 and no response acts (§3.6)
    cg.state.status[fr] = ST.HIDDEN; cg.state.detectDay[fr] = -1; cg.state.announceDay[fr] = -1; cg.behaviour.F[fr] = 0; cg.behaviour.cordon[fr] = 0;
    const eh = cg.explain("250");
    assert.ok(eh.readiness === 0 && eh.resp === 0 && eh.beta.pi === 0 && eh.isolation === 0 && eh.tracingRate.kappa === 0 && eh.beta.total === d.beta, "no response before detection and the alert");
    // the cap
    const wG = newWorld(), fg = wG.indexOf("250");
    wG.gov[fg] = 1;
    const g = franceClone(wG).c.explain("250");
    assert.equal(g.beta.pi, 0.9);
    assert.ok(PK.ORDER_SCALE * 0.4 * 1 > 0.9 && PK.ORDER_SCALE * 0.4 * 0.99994 < 0.9 + 1e-9);
  });

  test("M3. lifting (J9): a count below a quarter of the threshold lifts on the 21st day (not the 20th): DETECTED, lockAt −1, one lifted event; a later order ramps from its own start; hot-zone cordons stop", () => {
    const wF = newWorld(), fr = wF.indexOf("250");
    const s = ZSim.createSim(wF, PP("covid", { ...ISO, ownFigures: false, orders: 1, cordons: 1, maxDays: 400 }), 1, { history: false });
    s.seedOutbreak("250", 5);
    s.step(1);
    const st = s.state, d0 = s.day, thr = 10 * K.LOCK_Z;
    st.status[fr] = ST.LOCKDOWN; st.detectDay[fr] = d0; st.announceDay[fr] = d0; st.lockDay[fr] = d0; s._pgLS[fr] = d0; s._lockAt[fr] = d0;
    const ill = Math.floor(0.2 * thr * wF.pop0[fr]); // H only: not infectious, below a quarter of the Late threshold
    s._nS[fr] -= ill - (s._nE1[fr] + s._nE2[fr] + s._nZ[fr]); s._nE1[fr] = 0; s._nE2[fr] = 0; s._nZ[fr] = ill; s._pgH[fr] = ill;
    for (let d = 1; d <= 20; d++) {
      s.step(1);
      assert.equal(st.status[fr], ST.LOCKDOWN, `pass ${d}`);
      assert.equal(s._pgLow[fr], d);
      assert.ok(s.behaviour.cordon[fr] > 0, "hot-zone cordons under the order");
    }
    s.step(1);
    const lifted = s.events.filter((e) => e.type === "lifted");
    assert.equal(lifted.length, 1);
    assert.ok(lifted[0].day === d0 + 21 && lifted[0].key === "250" && lifted[0].text === "France lifts its stay-at-home order" && !lifted[0].data.byOrder);
    assert.ok(st.status[fr] === ST.DETECTED && s._lockAt[fr] === -1 && s._pgLow[fr] === 0 && s.behaviour.cordon[fr] === 0);
    // a later order: its own start day, the first declaration kept in lockDay
    s._nS[fr] -= 1e6; s._nZ[fr] += 1e6;
    let guard = 0;
    while (st.status[fr] !== ST.LOCKDOWN && guard++ < 10) s.step(1);
    const e = s.explain("250");
    assert.ok(st.status[fr] === ST.LOCKDOWN && s._pgLS[fr] === s.day && st.lockDay[fr] === d0 && e.orders.startDay === s.day, "the new order's start");
    assert.equal(e.beta.orders, 0, "it ramps from its own start (ramp 0 on its first day)");
    assert.equal(s.events.filter((x) => x.type === "lockdown" && x.key === "250").length, 1);
    // the lifting line is LIFT_FRAC × the threshold: a count at 0.3 of the threshold resets the low days on every pass, and
    // back at 0.2 they count again
    const lockedClone = (extra) => {
      const x = ZSim.createSim(wF, PP("covid", { ...ISO, orders: 1, maxDays: 400, ...extra }), 1, { history: false });
      x.seedOutbreak("250", 5);
      x.step(1);
      const dx = x.day, sx = x.state;
      sx.status[fr] = ST.LOCKDOWN; sx.detectDay[fr] = dx; sx.announceDay[fr] = dx; sx.lockDay[fr] = dx; x._pgLS[fr] = dx; x._lockAt[fr] = dx;
      return x;
    };
    const pop = wF.pop0[fr], s2 = lockedClone({ ownFigures: false });
    for (const [frac, want] of [[0.2, 1], [0.2, 2], [0.2, 3], [0.3, 0], [0.3, 0], [0.2, 1]]) {
      setIll(s2, fr, Math.floor(frac * thr * pop));
      s2.step(1);
      assert.ok(s2.state.status[fr] === ST.LOCKDOWN && s2._pgLow[fr] === want, `a count at ${frac} of the threshold: ${want} low days`);
    }
    // with ownFigures on the count is the government's own (_knAct, J9), never the true Z: its own count below the line with
    // the true count above it counts a low day; the reverse resets
    const s3 = lockedClone({});
    assert.ok(s3._knAct instanceof Float64Array, "ownFigures on");
    for (const [kn, z, want] of [[0.1, 0.5, 1], [0.1, 0.5, 2], [0.5, 0.1, 0], [0.1, 0.5, 1]]) {
      setIll(s3, fr, Math.floor(z * thr * pop)); s3._knAct[fr] = kn * thr * pop;
      s3.step(1);
      assert.ok(s3.state.status[fr] === ST.LOCKDOWN && s3._pgLow[fr] === want, `own count ${kn}, true count ${z} of the threshold: ${want} low days`);
    }
  });

  // The registered scenario is COVID-like from China, seed 1. China's government contains that outbreak with guidance,
  // isolation and tracing before its own count reaches even Early's threshold, so it orders at no level (a never-day counts
  // as later than any day, and the ordering holds trivially); the same check from Brazil, seed 1, whose government does order,
  // carries the content (a deviation reported to the orchestrator at G1).
  test("M4. the orders lever (J8): Never gives no order; the origin's order day is Early ≤ On the count ≤ Late (COVID-like, China and Brazil, seed 1); setParams({orders}) acts at the next policy pass; Never under an order lifts at the next pass", () => {
    const sims = {}, days = {};
    for (const pz of ["156", "076"]) {
      const o = idx(pz);
      days[pz] = {};
      for (const lvl of [3, 2, 1]) {
        const s = ZSim.createSim(world, PP("covid", { orders: lvl }), 1, { history: false });
        s.seedOutbreak(pz, 5);
        while (!s.outcome && s.state.lockDay[o] < 0 && s.day < 400) s.step(1);
        days[pz][lvl] = s.state.lockDay[o] < 0 ? Infinity : s.state.lockDay[o];
        sims[`${pz}/${lvl}`] = s;
      }
    }
    console.log(`# M4: the origin's order day, Early / On the count / Late: China ${[3, 2, 1].map((l) => days["156"][l]).join(" / ")}; Brazil ${[3, 2, 1].map((l) => days["076"][l]).join(" / ")}`);
    for (const pz of ["156", "076"]) assert.ok(days[pz][3] <= days[pz][2] && days[pz][2] <= days[pz][1], JSON.stringify(days[pz]));
    assert.ok(Number.isFinite(days["076"][1]), "Brazil orders at every level");
    const bz = idx("076");
    const waitCount = (s) => {
      let guard = 0;
      while (!(s.state.status[bz] === ST.DETECTED && s._knAct[bz] / world.pop0[bz] > K.LOCK_Z) && guard++ < 400) s.step(1);
      assert.ok(s.state.status[bz] === ST.DETECTED && s._knAct[bz] / world.pop0[bz] > K.LOCK_Z, "Brazil's own count passes LOCK_Z");
    };
    const nv = ZSim.createSim(world, PP("covid", { orders: 0 }), 1, { history: false });
    nv.seedOutbreak("076", 5);
    waitCount(nv);
    nv.step(1);
    assert.equal(nv._lockAt[bz], -1, "Never schedules nothing");
    nv.step(60);
    assert.equal(nv.events.filter((e) => e.type === "lockdown").length, 0, "Never: no order anywhere");
    const nv2 = ZSim.createSim(world, PP("covid", { orders: 0 }), 1, { history: false });
    nv2.seedOutbreak("076", 5);
    waitCount(nv2);
    nv2.setParams({ orders: 2 });
    assert.equal(nv2.events.at(-1).text, "Stay-at-home orders: On the count");
    nv2.step(1);
    assert.ok(nv2._lockAt[bz] >= 0, "the order is scheduled on the next policy pass");
    const on = sims["076/2"];
    assert.equal(on.state.status[bz], ST.LOCKDOWN);
    on.setParams({ orders: 0 });
    const n0 = on.events.length;
    on.step(1);
    const lift = on.events.slice(n0).filter((e) => e.type === "lifted" && e.key === "076");
    assert.ok(lift.length === 1 && on.state.status[bz] === ST.DETECTED, "Never under an order lifts at the next pass");
    // the count an order reads (J9): with ownFigures on, the government's own (_knAct), never the true Z (a hand-set France
    // under On the count: one count above the threshold and the other below, each way round)
    const fr = idx("250"), thr = PK.ORDER_LEVELS[2] * K.LOCK_Z, pop = world.pop0[fr];
    for (const [kn, z, want] of [[2, 0.5, true], [0.5, 2, false]]) {
      const s = ZSim.createSim(world, PP("covid", { ...ISO, orders: 2, maxDays: 400 }), 1, { history: false });
      s.seedOutbreak("250", 5);
      s.state.status[fr] = ST.DETECTED; s.state.detectDay[fr] = 0; s.state.announceDay[fr] = 0;
      setIll(s, fr, Math.floor(z * thr * pop)); s._knAct[fr] = kn * thr * pop;
      s.step(1);
      assert.equal(s._lockAt[fr] >= 0, want, `own count ${kn}, true count ${z} × the threshold: ${want ? "an order" : "no order"}`);
    }
    // pgSetParams (plan section 3.14): response keys only; a lower travel policy cancels pending closures, as in zombie mode
    const sp = ZSim.createSim(world, PP("covid"), 1, { history: false });
    sp.seedOutbreak("156", 5);
    sp.step(5);
    for (const k of ["R0", "atRisk", "startMonth", "beta0"]) assert.throws(() => sp.setParams({ [k]: 1 }), new RegExp(`^Error: ZSim\\.setParams: ${k} cannot be changed mid-run`));
    assert.throws(() => sp.setParams({ orders: "x" }), /orders must be a number/);
    sp._airAt[fr] = sp.day + 4; sp._borderAt[fr] = sp.day + 6;
    sp.setParams({ travelPolicy: 0 });
    assert.ok(sp._airAt[fr] === -1 && sp._borderAt[fr] === -1 && sp._airPend[fr] === sp.day + 4 && sp._borderPend[fr] === sp.day + 6, "pending closures cancelled");
    assert.equal(sp.events.at(-1).text, "World adopts " + PG.PARAM_META.find((m) => m.key === "travelPolicy").labels[0] + " travel policy");
  });

  test("M5. clearing (J16): 28 zero sweeps in pathogen mode, 14 in zombie mode", () => {
    for (const [mode, days] of [["pathogen", 28], ["zombie", 14]]) {
      const p = mode === "pathogen" ? PP("covid", { ...ISO, responses: false }) : { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.shambler.params, ...ISO, responses: false };
      const s = ZSim.createSim(world, p, 1, { history: false });
      const fr = idx("250");
      s.seedOutbreak("250", 5); s.seedOutbreak("276", 1000);
      s.step(1);
      const moved = s._nE1[fr] + s._nE2[fr] + s._nZ[fr] + s._nC[fr];
      s._nE1[fr] = 0; s._nE2[fr] = 0; s._nZ[fr] = 0; s._nC[fr] = 0; s._nX[fr] += moved;
      if (mode === "pathogen") s._pgH[fr] = 0;
      const d0 = s.day;
      while (s.state.status[fr] !== ST.CLEARED && s.day < d0 + 60) s.step(1);
      assert.equal(s.day - d0, days, `${mode}: cleared after ${s.day - d0} zero sweeps`);
    }
  });

  test("M6. H and travel: X rises only as H falls; no Z or H crosses a border or flies (flight records, idle countries); the transit tables are identities, so an E1 traveller lands as E1", () => {
    // a pool holding only H: deaths are fc of the people leaving H, the rest recover
    const fr = idx("250"), s = ZSim.createSim(world, PP("covid", { ...ISO, responses: false }), 1, { history: false });
    s.seedOutbreak("250", 5);
    s.step(1);
    s._nS[fr] -= 1e6 - (s._nE1[fr] + s._nE2[fr] + s._nZ[fr]); s._nE1[fr] = 0; s._nE2[fr] = 0; s._nZ[fr] = 1e6; s._pgH[fr] = 1e6;
    const x0 = s._nX[fr], q0 = s._nQ[fr], fc = PG.derive(PG.PRESETS.covid.params).fc;
    s.step(1);
    const out = 1e6 - s._pgH[fr];
    assert.ok(out > 0 && Math.abs(s._nX[fr] - x0 - fc * out) <= 1e-9 * 1e6 && Math.abs(s._nQ[fr] - q0 - (1 - fc) * out) <= 1e-9 * 1e6);
    assert.ok(s._nE1[fr] === 0 && s._nE2[fr] === 0 && s._nZ[fr] === s._pgH[fr], "nobody infected, nobody admitted");
    // the world runs: no record carries Z, and a country with nobody infected at the start of a day has no Z, H or new X at its end
    for (const f of worldRuns()) {
      assert.ok(f.flights.length > 0 && f.flights.every(([z, c]) => z === 0 && c === 0), `${f.tag}: flight records`);
      assert.equal(f.travelZH, 0, `${f.tag}: Z, H or X arrived in an idle country`);
    }
    assert.ok(worldRuns().reduce((t, f) => t + f.flights.length, 0) > 1000);
    // the identity tables
    const p = ZSim.createSim(world, PP("h1n1"), 1, { history: false });
    assert.ok(p._tp === world._pgTurn && p._air === world._pgAir);
    for (const k of ["p1", "p2", "q12"]) assert.ok(world._pgTurn[k].every((v) => v === 0) && world._pgRT[k].every((v) => v === 0), k);
    assert.ok(world._pgRT.g1.every((v) => v === 1) && world._pgRT.g2.every((v) => v === 1));
    const pack = world._pgAir.pack;
    for (let e = 0; e < world.airTo.length; e++)
      assert.ok(pack[4 * e] === world.airPerDay[e] && pack[4 * e + 1] === 0 && pack[4 * e + 2] === 0 && pack[4 * e + 3] === 0, `air edge ${e}`);
  });

  test("M7. detection reads H (J10): a hand-set country with Zc > 0 and H = 0 has hazard 0 and stays undetected; it detects once H > 0; the leak hazard reads H", () => {
    const fr = idx("250"), s = ZSim.createSim(world, PP("covid", { ...ISO, ownFigures: false }), 1, { history: false });
    s.seedOutbreak("250", 5);
    s._nS[fr] -= 1e6 - 5; s._nE1[fr] = 0; s._nE2[fr] = 0; s._nZ[fr] = 1e6; s._pgH[fr] = 0;
    assert.equal(s.explain("250").detection, 0);
    s.step(1);
    assert.equal(s.state.status[fr], ST.HIDDEN, "no detection with H = 0");
    assert.ok(s._pgH[fr] > 0 && s.explain("250").detection > 0);
    s.step(1);
    assert.equal(s.state.status[fr], ST.DETECTED, "detected once H > 0");
    // the leak hazard of a denying government
    s.state.announceDay[fr] = -1; s._annAt[fr] = s.day + 50;
    const leak = (h) => 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + h)));
    s._pgH[fr] = 0;
    assert.equal(s.explain("250").announce.leak, leak(0));
    s._pgH[fr] = 1e6;
    assert.equal(s.explain("250").announce.leak, leak(1e6));
  });

  test("M8. rules off (§3.9): in the COVID-like and H1N1-like world runs, responses on and off, no FALLEN or COLLAPSED status, no region overrun or fall, none of the never-emitted types, no outcome fell", () => {
    const never = new Set(["hideout", "reemerged", "learned", "exodus", "collapse", "rebuilt", "fallen", "regionFallen", "lastRegion", "crossover", "hiding", "zombieFlight"]);
    const rs = worldRuns();
    assert.ok(rs.some((f) => !f.s.params.responses) && rs.some((f) => f.s.params.responses));
    for (const f of rs) {
      const s = f.s;
      assert.ok(!f.statuses.has(ST.FALLEN) && !f.statuses.has(ST.COLLAPSED), `${f.tag}: statuses`);
      assert.ok(s.rOverDay.every((d) => d === -1) && s.rFallDay.every((d) => d === -1) && s.history.regionsOverrun.every((x) => x === 0), `${f.tag}: regions`);
      const bad = s.events.filter((e) => never.has(e.type)).map((e) => e.type);
      assert.deepEqual(bad, [], f.tag);
      assert.notEqual(s.outcome.type, "fell", f.tag);
      assert.ok(s.state.collapseDay.every((d) => d === -1) && s._govDown.every((x) => x === 0), f.tag);
    }
    const off = rs.find((f) => f.tag === "covid/156/seed 1/responses off");
    assert.ok(off.s.history.hidden.every((x) => x === 0), "atRisk 1: nobody outside the network");
    // without the guards these runs would mark countries FALLEN and regions overrun: the open people fall below a tenth
    assert.ok(Math.min(...Array.from({ length: world.nR }, (_, r) => (off.s._nS[world.n + r] + off.s._nE1[world.n + r] + off.s._nE2[world.n + r]) / world.rPop0[r])) < 0.5);
  });

  test("M9. the home override (EF-17): on orders at the next pass with no lockLag and blocks lifting by the count; off lifts the current order (byOrder) and blocks orders; auto restores the standing rules; in zombie mode a lock field is ignored as today", () => {
    const fr = idx("250"), s = ZSim.createSim(world, PP("covid", { ...ISO, ownFigures: false, orders: 1 }), 1, { history: false });
    s.seedOutbreak("250", 5);
    s._nS[fr] -= 1000; s._nZ[fr] += 1000; // 1,000 community cases: below the lifting line of Late (2.5e-5 per head)
    const st = s.state;
    st.status[fr] = ST.DETECTED; st.detectDay[fr] = 0; st.announceDay[fr] = 0;
    assert.ok(world.lockLag[fr] > 0);
    assert.deepEqual(s.setOverride("250", { lock: "on" }), { air: "auto", border: "auto", lock: "on" });
    assert.equal(s.events.at(-1).text, "France: stay-at-home ordered by decision");
    assert.deepEqual(s.overrides.get("250"), { air: "auto", border: "auto", lock: "on" });
    s.step(1);
    assert.ok(st.status[fr] === ST.LOCKDOWN && st.lockDay[fr] === 1, "ordered on the next pass, no lockLag");
    s.step(30);
    assert.ok(st.status[fr] === ST.LOCKDOWN && s._pgLow[fr] === 0, "on: no lift by the count");
    s.setOverride("250", { lock: "off" });
    const n0 = s.events.length;
    s.step(1);
    const lifted = s.events.slice(n0).filter((e) => e.type === "lifted");
    assert.ok(lifted.length === 1 && lifted[0].data.byOrder === true && st.status[fr] === ST.DETECTED && s._lockAt[fr] === -1, "off lifts at the next pass");
    s._nS[fr] -= 1e6; s._nZ[fr] += 1e6;
    s.step(5);
    assert.ok(st.status[fr] === ST.DETECTED && s._lockAt[fr] === -1, "off: no order however high the count");
    assert.deepEqual(s.setOverride("250", { lock: "auto" }), { air: "auto", border: "auto", lock: "auto" });
    assert.equal(s.overrides.has("250"), false);
    s.step(1);
    assert.equal(s._lockAt[fr], s.day + world.lockLag[fr], "auto: the standing rule, with lockLag");
    s.step(world.lockLag[fr]);
    assert.equal(st.status[fr], ST.LOCKDOWN);
    assert.throws(() => s.setOverride("250", { lock: "maybe" }), /lock must be 'auto', 'on' or 'off'/);
    // zombie mode: a lock field is ignored, as in v8
    const wO = V8E.createWorld(JSON.parse(zText));
    const zp = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.shambler.params };
    const a = ZSim.createSim(world, zp, 1), b = V8E.createSim(wO, zp, 1);
    for (const z of [a, b]) { z.seedOutbreak("250", 5); z.step(3); }
    assert.equal(firstDiff(a.setOverride("250", { lock: "on" }), b.setOverride("250", { lock: "on" }), "setOverride"), null);
    assert.equal(firstDiff(a.setOverride("250", { lock: "off", air: "closed" }), b.setOverride("250", { lock: "off", air: "closed" }), "setOverride"), null);
    assert.equal(firstDiff(a.events, b.events, "events"), null);
    assert.ok(!hasOwn(a, "_ovLock"));
  });

  test("M10. explainP parity: the kernel and explainP use one rate function; one sub-step's infections equal S·(1 − e^(−λ·dt)) with λ from explainP's fields, to 1e-9", () => {
    const fr = idx("250"), s = ZSim.createSim(world, PP("covid", { ...ISO, ownFigures: false, substeps: 1, cordons: 2, orders: 3 }), 1, { history: false });
    s.seedOutbreak("250", 1000);
    s.state.status[fr] = ST.DETECTED; s.state.detectDay[fr] = 0; s.state.announceDay[fr] = 0;
    const d = PG.derive(s.params);
    assert.equal(d.nSub, 1);
    let checked = 0, ordered = 0, cordoned = 0;
    for (let day = 1; day <= 60; day++) {
      const S0 = s._nS[fr], E2 = s._nE2[fr], Zc = s._nZ[fr] - s._pgH[fr], N0 = S0 + s._nE1[fr] + E2 + Zc + s._nQ[fr], cont = s._nMode[fr] === 0 || E2 + Zc + s._nE1[fr] + s._pgH[fr] > K.DISC_EXIT;
      s.step(1);
      const e = s.explain("250");
      if (!cont || day < 10) continue;
      if (e.beta.orders > 0) ordered++;
      if (e.cordon > 0) cordoned++;
      const ke = e.tracingRate.kappa / (1 + Zc / e.tracingRate.capacity), qE = ke / (ke + 2 / s.params.incubation);
      const lam = e.beta.total * (d.eps * (1 - qE) * E2 + (1 - e.isolation) * Zc) / N0;
      const want = S0 * (1 - Math.exp(-lam * 1));
      assert.ok(near(s.history.newBites[s.day], want, 1e-9), `day ${s.day}: ${s.history.newBites[s.day]} vs ${want}`);
      checked++;
    }
    assert.ok(checked >= 20 && ordered > 0 && cordoned > 0, `checked ${checked} days, ${ordered} under an order, ${cordoned} with cordons`);
  });

  // ---------------------------------------------------------------- awareness (J12; in the held-out dependency set, plan §5.7)
  test("P11-A. awareness (J12, §3.5 step 4): each day A moves toward the day's symptomatic onsets (E2 → Zc, the subclinical excepted) per head of pop0, rising over FEAR_RISE days and fading over FEAR_MEMORY; with nobody infected, or with the fear hook off, it fades (one pool, France; a split country, India; one sub-step a day, so the onsets are E2·(2/I)·(1 − a))", () => {
    const cov = PG.PRESETS.covid.params, pE = 2 / cov.incubation, n = world.n;
    const toward = (A0, x) => A0 + (x - A0) / (x >= A0 ? K.FEAR_RISE : K.FEAR_MEMORY);
    let rose = 0, faded = 0, idleFaded = 0;
    for (const [key, regions] of [["250", false], ["356", true]]) {
      const s = ZSim.createSim(world, PP("covid", { travel: false, intl: false, regions, responses: false, substeps: 1, maxDays: 400 }), 1, { history: false });
      s.seedOutbreak(key, 1000);
      const i = idx(key), Aw = s.behaviour.A, idle = idx("036");
      const nodes = regions ? Array.from({ length: world.rFirst[i + 1] - world.rFirst[i] }, (_, r) => n + world.rFirst[i] + r) : [i];
      assert.ok((nodes.length > 1) === regions && !!s._regOn === regions, `${key}: its pools`);
      let checked = 0;
      for (let d = 1; d <= 30; d++) {
        if (d === 20) Aw[i] = 0.01; // above any day's onsets per head here: the fading branch
        if (d === 25) Aw[idle] = 0.3; // a country with nobody infected
        let on = 0, cont = true;
        for (const k of nodes) {
          const m = s._nE1[k] + s._nE2[k] + s._nZ[k];
          if (m === 0) continue;
          if (!(s._nMode[k] === 0 || m > K.DISC_EXIT)) cont = false;
          const f2 = s._nE2[k] * pE;
          on += f2 - f2 * cov.subclinical;
        }
        const A0 = Aw[i], I0 = Aw[idle];
        s.step(1);
        assert.ok(Math.abs(Aw[idle] - toward(I0, 0)) <= 1e-15, `${key}, day ${s.day}: a country with nobody infected`);
        if (I0 > 0) idleFaded++;
        if (!cont) continue;
        const x = on / world.pop0[i], want = toward(A0, x);
        assert.ok(Math.abs(Aw[i] - want) <= 1e-12 * Math.abs(want), `${key}, day ${s.day}: awareness ${Aw[i]} vs ${want}`);
        if (x >= A0) rose++; else faded++;
        checked++;
      }
      assert.ok(checked >= 25, `${key}: ${checked} days checked`);
    }
    assert.ok(rose >= 30 && faded >= 2 && idleFaded >= 2, `rising ${rose}, fading ${faded}, idle ${idleFaded}`);
    // the hidden hook fear: false: onsets do not reach awareness, which only fades
    const fr = idx("250"), h = ZSim.createSim(world, PP("covid", { ...ISO, responses: false, fear: false, substeps: 1, maxDays: 400 }), 1, { history: false });
    h.seedOutbreak("250", 1000);
    h.step(5);
    h.behaviour.A[fr] = 0.2;
    assert.ok(h._nE2[fr] > 100);
    h.step(1);
    assert.ok(Math.abs(h.behaviour.A[fr] - toward(0.2, 0)) <= 1e-15, "the fear hook off: awareness only fades");
  });

  // ---------------------------------------------------------------- cost
  test("P11-perf. the COVID-like 730-day run: runHeadless ≤ 300 ms and full history ≤ 1,000 ms (best of 3, plan §7)", () => {
    const p = PG.DEFAULT_PARAMS, best = (f) => { let b = Infinity, out; for (let k = 0; k < 3; k++) { const t0 = performance.now(); out = f(); b = Math.min(b, performance.now() - t0); } return { ms: b, out }; };
    const full = best(() => { const s = ZSim.createSim(world, p, 1); s.seedOutbreak("156", 5); s.step(730); return s; });
    const head = best(() => ZSim.runHeadless(world, p, 1, "156"));
    console.log(`# P11-perf: full history ${full.ms.toFixed(1)} ms (day ${full.out.day}), runHeadless ${head.ms.toFixed(1)} ms (best of 3)`);
    assert.ok(full.ms <= 1000, `full ${full.ms} ms`);
    assert.ok(head.ms <= 300, `runHeadless ${head.ms} ms`);
  });

  // ---------------------------------------------------------------- P11-F: the freeze (plan §5.8 step 1, plan section 10 step 7)
  // tools/pathogen-freeze.json holds the sha256 of the files the held-out measurement depends on, written at the freeze.
  // The two held-out references of DATA_FILES are not read here (plan H1): their freeze is D-6d's (tools/heldout-ladder.json,
  // without their exposure logs), which the measurement wrapper runs beside this test. The wrapper's text lives outside
  // the repository (its path is in the freeze; A35 records the text): it is checked when ZED_P11_WRAPPER names it (the
  // wrapper does so for its own file, and then a missing or changed file fails) or when the recorded path exists.
  test("P11-F. the freeze: src/sim.js, tools/baseline-v9/, src/official.js, the ZDATA, data/pathogens.json, the other DATA_FILES, tools/realism.mjs, tools/heldout-guard.mjs and the measurement wrapper's text equal tools/pathogen-freeze.json", async () => {
    const { DATA_FILES, HELD_OUT_FILES } = await import(pathToFileURL(resolve(root, "tools/realism.mjs")).href);
    const { zdataHash } = await import(pathToFileURL(resolve(root, "tools/zdata.mjs")).href);
    const F = JSON.parse(readFileSync(resolve(root, "tools/pathogen-freeze.json"), "utf8"));
    const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
    assert.equal(F.version, 1);
    assert.deepEqual(F.dataFiles, [...DATA_FILES], "the freeze's DATA_FILES are tools/realism.mjs's");
    const heldOut = DATA_FILES.filter((f) => Object.values(HELD_OUT_FILES).some((h) => f.endsWith(`/${h}`)));
    assert.equal(heldOut.length, 2);
    assert.deepEqual(Object.keys(F.notHashed), heldOut, "the two held-out references, frozen by D-6d and not read here");
    const want = ["src/sim.js", "tools/baseline-v9/sim.js", "src/official.js", "tools/baseline-v9/zdata.json", "data/pathogens.json",
      ...DATA_FILES.filter((f) => !heldOut.includes(f) && f !== "data/pathogens.json"), "tools/realism.mjs", "tools/heldout-guard.mjs"];
    assert.deepEqual(Object.keys(F.files), want);
    for (const f of want) assert.equal(sha(resolve(root, f)), F.files[f], `${f} changed since the freeze`);
    assert.equal(F.files["src/sim.js"], F.files["tools/baseline-v9/sim.js"], "src/sim.js is tools/baseline-v9/sim.js");
    assert.match(F.files["src/official.js"], /^20917397/);
    assert.match(F.files["data/pathogens.json"], /^7229fbee/);
    assert.equal(zdataHash(zdata), F.zdata.zdataHash, "the ZDATA changed since the freeze");
    assert.equal(zdataHash(JSON.parse(readFileSync(resolve(root, "tools/baseline-v9/zdata.json"), "utf8"))), F.zdata.zdataHash);
    assert.match(F.zdata.zdataHash, /^e125cde4/);
    assert.match(F.wrapper.sha256, /^[0-9a-f]{64}$/);
    const wp = process.env.ZED_P11_WRAPPER;
    let wrapper = "not on this machine (its text is in A35)";
    if (wp) {
      assert.ok(existsSync(wp), "ZED_P11_WRAPPER names no file");
      assert.equal(sha(wp), F.wrapper.sha256, "the measurement wrapper's text changed since the freeze");
      wrapper = "checked (ZED_P11_WRAPPER)";
    } else if (existsSync(F.wrapper.path)) {
      assert.equal(sha(F.wrapper.path), F.wrapper.sha256, "the measurement wrapper's text changed since the freeze");
      wrapper = "checked";
    }
    console.log(`# P11-F: ${want.length} files and the ZDATA equal the freeze; the wrapper's text ${wrapper}; the 2 held-out references are D-6d's, not read here`);
  });
}
