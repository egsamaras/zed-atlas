// tools/identity.mjs: the identity suite of package 5 (SPEC §7.3; owner S).
//
//   node tools/identity.mjs [--runs 600] [--meta-seed 1] [--a tools/baseline-v6/sim.js] [--b src/sim.js] [--no-fixed]
//                           [--quiet] [--json] [--observer src/official.js (package 6: needs an explicit --a; see the end)]
//                           [--hook name=value ... (package 9: a hidden option merged into every createSim and runHeadless)]
//
// Prints IDENTITY: identical or the first difference; the runs, calls, days stepped, events and flight records compared;
// the coverage counts; the event types seen (and any `_emit` type of src/sim.js not seen); the restructured fields. Exit
// code 1 on a difference. --json also prints the result as one JSON line; --quiet drops the progress lines on stderr.
//
// A (tools/baseline-v6/sim.js) and B (src/sim.js) load in one process, each with its own world built from a separate
// JSON.parse copy of buildZData()'s output, whose zdataHash must equal that of tools/baseline-v6/zdata.json. Both engines
// get the same calls, and every observable of §7.3 is compared under its comparison rules: numbers by Object.is,
// typed arrays by constructor, length and bytes, arrays element by element, plain objects by their keys in order and then
// their values, Maps by their entries in insertion order. The first difference stops the run and is reported with its
// path, e.g. `scenario 17 (lurker/356/seed 9), day 214, hist.Z[38120]: 1532.25 vs 1532.2501`.
//
// What runs: the static members (observable 1), the worlds (2, before the runs and again after them, when the engines'
// caches are filled), the error list (8), the fixed set F of §7.3, and `runs` scenarios drawn from the meta-seed
// (mulberry32 per scenario index). Every call on a pair of simulations is followed by the lockstep check (3); the deep
// check (4 and 7) runs on two random days and at the end of every run; runHeadless results are compared whole (5); a
// clone is checked when it is taken and replayed with the calls its original received afterwards (6).
//
// Fields that S restructured (observable 7's exceptions) are listed in RESTRUCTURED with the reason and the observable
// that still covers what they held; the reviewer of SPEC-HISTORY §13.6.2 step 3b checks the list.
//
// Package 9 (docs/package-9-plan.md, §4 and D5b-D5c). --hook name=value (repeatable; the value is parsed as JSON, so
// `ownFigures=false` is the boolean false, never the string "false", which an engine's `!== false` would read as on) is
// merged into the parameters of every createSim and runHeadless call on both sides. An engine that does not know the
// name keeps it as an unknown parameter (clampParams), so both sides' params stay equal. The CLI's second line states the
// hook and the effective params.ownFigures of a simulation on each side; P5-1 checks it (`--hook ownFigures=false`:
// src/sim.js with the option off against v6). The static members that B may add or change are listed in P9_ADDED, a
// frozen list that names each exempted member exactly; a longer list needs a decision record.
//
// Package 11 (docs/package-11-plan.md §4, J1). src/sim.js gains pathogen mode, chosen only by params.model === "pathogen";
// zombie params never carry `model`, so no hook is needed. The one static member it adds, ZSim.PATHOGEN, is exempted from
// the ZSim member comparison by P11_ADDED (frozen, exactly ["PATHOGEN"]). The CLI's third line reports that no params
// carry `model` (A's DEFAULT_PARAMS, its presets and the hook), and every createSim and runHeadless call is checked: a
// params object with a `model` key is a difference.
//
// Exported: runIdentity({runs, metaSeed, a, b, fixed, observer, hook}) → {diff, stats}; observer mode: FOG_ADDED, checkObserver, the records; P9_ADDED; P11_ADDED. P5-1 runs the CLI in a child (V8 note at the CLI).
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildZData, zdataHash } from "./zdata.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

// Observable 7's exceptions: own properties of A's instance that B restructured, each with its reason and the observable
// that still covers what it held. B may also add `_`-prefixed properties, which are not compared.
export const RESTRUCTURED = Object.freeze({
  _rateBuf: "scratch: one source's integer air routes (their rates), rewritten by every source that walks its routes and read only " +
    "by that source's draws. B skips the walk for a discrete source whose Poisson draw is proved to be 0 (discreteAirZero in " +
    "src/sim.js), so the buffer keeps an earlier source's values. What it fed is covered by observable 4 (_arng: the one draw " +
    "made; state, history) and observable 3 (flight records, events).",
  _edgeBuf: "scratch: the routes of _rateBuf (same reason and coverage).",
});

// ---------------------------------------------------------------- RNG of the generator (not the engine's)
function mulberry32(s) {
  return function () {
    s |= 0; s = s + 0x6D2B79F5 | 0;
    let t = Math.imul(s ^ s >>> 15, 1 | s);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hash32(a, b) {
  let h = (a ^ Math.imul(b + 1, 0x9E3779B9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35);
  return (h ^ (h >>> 16)) >>> 0;
}

// ---------------------------------------------------------------- comparison (§7.3)
export class IdentityDiff extends Error {}
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function fmt(v) {
  if (typeof v === "number") return Object.is(v, -0) ? "-0" : String(v);
  if (typeof v === "string") return JSON.stringify(v.length > 120 ? v.slice(0, 120) + "…" : v);
  if (v === null || v === undefined || typeof v === "boolean") return String(v);
  if (typeof v === "function") return "function";
  if (Array.isArray(v)) return `Array(${v.length})`;
  if (ArrayBuffer.isView(v)) return `${v.constructor.name}(${v.length})`;
  if (v instanceof Map) return `Map(${v.size})`;
  return Object.prototype.toString.call(v);
}
function fail(where, path, a, b) {
  throw new IdentityDiff(`${where}${path ? `, ${path}` : ""}: ${a} vs ${b}`);
}
const join = (path, k) => (path ? `${path}.${k}` : String(k));

// cx: {where, worldA, worldB, simA, simB}; a reference to the world (or the simulation itself) compares by identity
// with its counterpart.
function cmp(a, b, path, cx) {
  const ta = typeof a;
  if (ta === "number") { if (typeof b !== "number" || !Object.is(a, b)) fail(cx.where, path, fmt(a), fmt(b)); return; }
  if (a === null || ta !== "object") {
    if (ta === "function") { if (typeof b !== "function") fail(cx.where, path, "function", fmt(b)); return; }
    if (a !== b) fail(cx.where, path, fmt(a), fmt(b));
    return;
  }
  if (cx.worldA !== undefined && a === cx.worldA) { if (b !== cx.worldB) fail(cx.where, path, "the world", fmt(b)); return; }
  if (cx.simA !== undefined && a === cx.simA) { if (b !== cx.simB) fail(cx.where, path, "the simulation", fmt(b)); return; }
  if (b === null || typeof b !== "object") fail(cx.where, path, fmt(a), fmt(b));
  if (ArrayBuffer.isView(a)) {
    if (!ArrayBuffer.isView(b) || a.constructor !== b.constructor || a.length !== b.length) fail(cx.where, path, fmt(a), fmt(b));
    const ba = Buffer.from(a.buffer, a.byteOffset, a.byteLength), bb = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
    if (Buffer.compare(ba, bb) === 0) return;
    for (let k = 0; k < a.length; k++) {
      const x = a[k], y = b[k];
      if (typeof x === "number" ? !Object.is(x, y) || x !== x : x !== y) {
        if (x !== x && y !== y) continue; // NaN payloads: reported below if nothing else differs
        fail(cx.where, `${path}[${k}]`, fmt(x), fmt(y));
      }
    }
    fail(cx.where, path, "bytes differ", "(NaN payloads)");
  }
  if (Array.isArray(a)) {
    if (!Array.isArray(b)) fail(cx.where, path, fmt(a), fmt(b));
    if (a.length !== b.length) fail(cx.where, `${path}.length`, a.length, b.length);
    for (let k = 0; k < a.length; k++) cmp(a[k], b[k], `${path}[${k}]`, cx);
    return;
  }
  if (a instanceof Map) {
    if (!(b instanceof Map)) fail(cx.where, path, fmt(a), fmt(b));
    if (a.size !== b.size) fail(cx.where, `${path}.size`, a.size, b.size);
    const ea = [...a], eb = [...b];
    for (let k = 0; k < ea.length; k++) {
      cmp(ea[k][0], eb[k][0], `${path}<key ${k}>`, cx);
      cmp(ea[k][1], eb[k][1], `${path}.get(${fmt(ea[k][0])})`, cx);
    }
    return;
  }
  if (a instanceof Set) {
    if (!(b instanceof Set) || a.size !== b.size) fail(cx.where, path, fmt(a), fmt(b));
    cmp([...a], [...b], path, cx);
    return;
  }
  if (Array.isArray(b) || ArrayBuffer.isView(b) || b instanceof Map) fail(cx.where, path, fmt(a), fmt(b));
  const ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length || ka.some((k, j) => k !== kb[j])) fail(cx.where, `${path} (keys)`, ka.join(","), kb.join(","));
  for (const k of ka) cmp(a[k], b[k], join(path, k), cx);
}

// A call on both engines: the same error (constructor and message), or results identical under cmp. A call that
// succeeds in A may not throw in B.
function both(cx, label, fa, fb, noResult) {
  let ra, rb, ea = null, eb = null;
  try { ra = fa(); } catch (e) { ea = e; }
  try { rb = fb(); } catch (e) { eb = e; }
  if (ea || eb) {
    const d = (e) => (e ? `throws ${e.constructor && e.constructor.name}: ${e.message}` : "returns");
    if (!ea || !eb || ea.constructor.name !== eb.constructor.name || ea.message !== eb.message) fail(cx.where, label, d(ea), d(eb));
    return { threw: true, message: ea.message };
  }
  if (!noResult) cmp(ra, rb, `${label} → result`, cx);
  return { threw: false, ra, rb };
}

// ---------------------------------------------------------------- engines and worlds
export async function loadEngines({ a = "tools/baseline-v6/sim.js", b = "src/sim.js", observer = null, hook = {} } = {}) {
  const A = require(resolve(ROOT, a)), B = require(resolve(ROOT, b));
  if (A === B) throw new Error("identity: A and B are the same module");
  const zd = await buildZData({ root: ROOT, quiet: true }), ref = observer ? "tools/baseline-v7/zdata.json" : "tools/baseline-v6/zdata.json";
  const want = zdataHash(JSON.parse(readFileSync(resolve(ROOT, ref), "utf8")));
  const got = zdataHash(zd);
  if (got !== want) throw new Error(`identity: buildZData's zdataHash ${got.slice(0, 8)}… differs from ${ref}'s ${want.slice(0, 8)}…`);
  const text = JSON.stringify(zd);
  const zA = JSON.parse(text), zB = JSON.parse(text);
  const wA = A.createWorld(zA), wB = B.createWorld(zB);
  return { A, B, wA, wB, text, hash: got, obs: observer ? loadObserver(observer) : null, hook: Object.freeze({ ...hook }) };
}

const STATIC = ["VERSION", "STATUS", "STATUS_LABEL", "FLAG", "VIA", "CONSTANTS", "PARAM_META", "DEFAULT_PARAMS", "PRESETS", "PRESET_ORDER", "DEMO"];

// Package 9 (docs/package-9-plan.md D5c): the static members that package 9's src/sim.js adds or changes, exempted from
// observable 1 by name and nothing else: VERSION ("4" → "5"), DEFAULT_PARAMS.ownFigures (the hidden hook's default, a
// key A lacks; B places it last, so the other keys keep their order), _internal.REPORT (the reporting constants copied
// from ZOfficial) and DEMO (re-picked, seed 436 → 184, plan §5.3 step 4). A bare member name (`VERSION`) skips that static
// member's comparison; a `<member>.<key>` entry drops that key from B's member, and an `_internal.<key>` entry from B's
// _internal members, where A lacks it. Frozen at D5c's list: a longer list needs a decision record.
export const P9_ADDED = Object.freeze(["VERSION", "DEFAULT_PARAMS.ownFigures", "_internal.REPORT", "DEMO"]);
// Package 11 (docs/package-11-plan.md §4): the static member that package 11's src/sim.js adds, exempted from the ZSim
// member comparison by name (where A lacks it) and nothing else. Frozen: a longer list needs a decision record.
export const P11_ADDED = Object.freeze(["PATHOGEN"]);
// A params object with a `model` key would run B in another mode (package 11): never in this suite.
function noModel(where, p) { if (p && hasOwn(p, "model")) fail(where, "params.model", "absent", fmt(p.model)); return p; }
// B's member `name` (an object) without the keys P9_ADDED exempts under that name and A's member lacks.
function withoutAdded(name, a, b) {
  const drop = P9_ADDED.filter((x) => x.startsWith(`${name}.`)).map((x) => x.slice(name.length + 1)).filter((k) => !hasOwn(a, k));
  if (!drop.length || b === null || typeof b !== "object") return b;
  const out = {};
  for (const k of Object.keys(b)) if (!drop.includes(k)) out[k] = b[k];
  return out;
}

// Observable 1: static members, and the functions' outputs on a fixed input list.
function compareStatic(E, stats) {
  const { A, B, wA, wB } = E;
  const cx = { where: "static", worldA: wA, worldB: wB };
  cmp(Object.keys(A), Object.keys(B).filter((k) => !P11_ADDED.includes(k) || hasOwn(A, k)), "ZSim (members)", cx);
  cmp(Object.keys(A._internal), Object.keys(withoutAdded("_internal", A._internal, B._internal)), "ZSim._internal (members)", cx);
  for (const k of STATIC) if (!P9_ADDED.includes(k)) cmp(A[k], withoutAdded(k, A[k], B[k]), `ZSim.${k}`, cx);
  const n = wA.n;
  const P = (id) => ({ ...A.DEFAULT_PARAMS, ...A.PRESETS[id].params });
  const calls = [];
  const add = (label, f) => calls.push([label, f]);
  // strainOf
  for (const id of A.PRESET_ORDER) add(`strainOf(${id})`, (Z) => Z.strainOf(P(id)));
  for (const x of [null, undefined, {}, { ...P("lurker"), beta0: 0.9 }, { ...P("sprinter"), surveillance: 4 }]) add(`strainOf(${fmt(x)})`, (Z) => Z.strainOf(x));
  // formatting
  const nums = [0, -0, 0.4, 0.5, 1, 9.5, 999, 999.4, 999.5, 1000, 1049, 1050, 12345, 99949, 99950, 999499, 999500, 999999, 1e6, 1.5e6,
    9.995e6, 1e8, 999.5e6, 999.95e6, 1e9, 1.234e9, 7.9e9, 1e12, -5, -1234, -2.5e6, NaN, Infinity, -Infinity, "12", null];
  for (const x of nums) { add(`fmtCount(${fmt(x)})`, (Z) => Z.fmtCount(x)); add(`fmtPop(${fmt(x)})`, (Z) => Z.fmtPop(x)); }
  // names
  for (const opts of [undefined, { cap: true }, { article: false }, { cap: true, article: false }])
    add(`nameOf(every country, ${fmt(opts)})`, (Z, w) => { const o = []; for (let i = 0; i < n; i++) o.push(Z.nameOf(w, i, opts), Z.nameOf(w, w.countries[i].key, opts)); return o; });
  add("nameOf(invalid)", (Z, w) => [Z.nameOf(w, -1), Z.nameOf(w, n), Z.nameOf(w, 1.5), Z.nameOf(w, "nope"), Z.nameOf(null, 1), Z.nameOf(w, null), Z.nameOf({ countries: w.countries }, "076")]);
  for (const opts of [undefined, { cap: true }, { article: false }])
    add(`regionNameOf(every region, ${fmt(opts)})`, (Z, w) => { const o = []; for (let r = 0; r < (w.nR || 0); r++) o.push(Z.regionNameOf(w, r, opts)); return o; });
  add("regionNameOf(invalid)", (Z, w) => [Z.regionNameOf(w, -1), Z.regionNameOf(w, w.nR), Z.regionNameOf(w, 0.5), Z.regionNameOf(null, 0)]);
  // scenario codes
  const scns = [];
  const rnd = mulberry32(20261010);
  for (let k = 0; k < 60; k++) {
    let i;
    do { i = Math.floor(rnd() * n); } while (!wA.inhabited[i]);
    const params = {};
    for (const m of A.PARAM_META) params[m.key] = m.steps[Math.floor(rnd() * m.steps.length)];
    const sp = wA.split && wA.split[i] === 1, nr = sp ? wA.rFirst[i + 1] - wA.rFirst[i] : 0;
    const region = sp && rnd() < 0.5 ? Math.floor(rnd() * nr) : (rnd() < 0.2 ? 0 : undefined);
    scns.push({ patientZero: wA.countries[i].key, seed: Math.floor(rnd() * 4294967296), params, region });
  }
  scns.push({ patientZero: "076" }, { patientZero: "076", seed: -1, params: { beta0: 99, startMonth: 0.4 } }, { patientZero: "010" }, { patientZero: "zzz" },
    { patientZero: "840", region: 14 }, { patientZero: "840", region: 15 }, { patientZero: "840", region: 1.5 }, { patientZero: "250", region: 1 });
  for (const s of scns) add(`encode(${JSON.stringify(s).slice(0, 80)})`, (Z, w) => Z.encode(s, w));
  for (const s of scns.slice(0, 60)) add(`decode(encode(…))`, (Z, w) => Z.decode(Z.encode(s, w), w));
  for (const c of ["Z1-BRA-K3J9Q-7556225324512", "Z2-BRA-1-75562253245120", "Z3-USA-5-75562253245120-0XX", "z2-bra-1-75562253245120", "", "Z9-BRA-1-1",
    "Z2-ATA-1-75562253245120", "Z2-BRA-ZZZZZZZ-75562253245120", "Z2-BRA-1-7556225324512", 42, null])
    add(`decode(${fmt(c)})`, (Z, w) => Z.decode(c, w));
  for (const inc of [0.05, 0.25, 1, 8, 14]) for (const km of [0, 500, 1000, 12000, -5, "x"]) add(`flightTurn(${inc}, ${km})`, (Z) => Z.flightTurn(inc, km));
  add("defaultRegion(every country)", (Z, w) => { const o = []; for (let i = 0; i < n; i++) o.push(Z.defaultRegion(w, i), Z.defaultRegion(w, w.countries[i].key)); return o; });
  // _internal: the RNG helpers on seeded state copies (the draws and the states after them)
  add("_internal.mulberry32", (Z) => { const o = []; for (const s of [0, 1, 7, 436, 2 ** 31, 4294967295]) { const f = Z._internal.mulberry32(s); for (let k = 0; k < 40; k++) o.push(f()); } return o; });
  add("_internal.hash32", (Z) => { const o = []; for (const a of [0, 1, 2, 999, 4294967295]) for (const b of [0, 1, 203, 204, 612, 1089, 4294967295]) o.push(Z._internal.hash32(a, b)); return o; });
  const st0 = () => Uint32Array.from([1, 2, 3, 0x9E3779B9, 4294967295]);
  add("_internal.rnd", (Z) => { const s = st0(), o = []; for (let k = 0; k < 200; k++) o.push(Z._internal.rnd(s, k % 5)); return [o, s]; });
  add("_internal.poisson", (Z) => {
    const s = st0(), o = [];
    for (const lam of [0, -1, NaN, 1e-9, 0.1, 1, 5, 29.999, 30, 100, 1e6, 1e12]) for (let k = 0; k < 15; k++) o.push(Z._internal.poisson(s, k % 5, lam));
    return [o, s];
  });
  add("_internal.binom", (Z) => {
    const s = st0(), o = [];
    for (const nn of [0, -3, 1, 5, 63, 64, 1000, 1e6]) for (const p of [0, -0.1, NaN, 1e-6, 0.1, 0.5, 0.999, 1, 2]) for (let k = 0; k < 3; k++) o.push(Z._internal.binom(s, k, nn, p));
    return [o, s];
  });
  add("_internal.monthBlend", (Z) => { const o = []; for (let d = -400; d <= 800; d += 7) o.push(Array.from(Z._internal.monthBlend(d, [0, 0, 0]))); return o; });
  add("_internal.haversineKm", (Z) => { const o = []; for (const a of [-89, -33.3, 0, 12.5, 89.9]) for (const b of [-179, -45, 0, 45.5, 180]) o.push(Z._internal.haversineKm(a, b, -a / 2, b / 3 + 1)); return o; });
  add("_internal.MONTH_MID", (Z) => Z._internal.MONTH_MID);
  add("_internal.fnv1a32", (Z, w) => { const o = []; for (let r = 0; r < (w.nR || 0); r++) o.push(Z._internal.fnv1a32(w.rId[r])); o.push(Z._internal.fnv1a32(""), Z._internal.fnv1a32("é∑")); return o; });
  add("_internal.regionTurn", (Z, w) => [0.05, 1, 8].map((inc) => Z._internal.regionTurn(w, inc)));
  add("_internal.AIR_MINOR_PER_DAY", (Z) => Z._internal.AIR_MINOR_PER_DAY);
  for (const [label, f] of calls) { both(cx, label, () => f(A, wA), () => f(B, wB)); stats.staticCalls++; }
}

// Observable 2: every own property of A's world exists in B's and is identical (B may add `_`-prefixed ones only);
// methods by behaviour.
function compareWorld(E, label) {
  const { wA, wB } = E;
  const cx = { where: `world (${label})`, worldA: undefined, worldB: undefined };
  for (const k of Object.keys(wA)) {
    if (!hasOwn(wB, k)) fail(cx.where, `world.${k}`, "present", "missing");
    if (typeof wA[k] === "function") { if (typeof wB[k] !== "function") fail(cx.where, `world.${k}`, "function", fmt(wB[k])); continue; }
    cmp(wA[k], wB[k], `world.${k}`, cx);
  }
  for (const k of Object.keys(wB)) if (!hasOwn(wA, k) && (!k.startsWith("_") || (E.obs && !FOG_ADDED.world.includes(k)))) fail(cx.where, `world.${k}`, "missing", "present (a public property added)");
  const keys = wA.countries.map((c) => c.key).concat(["nope", "", "XXX", "76"]);
  cmp(keys.map((k) => wA.indexOf(k)), keys.map((k) => wB.indexOf(k)), "world.indexOf(every key)", cx);
  for (const d of [0, 100, 200]) {
    const ta = [], tb = [];
    for (let i = 0; i < wA.n; i++) { ta.push(wA.tempAt(i, d)); tb.push(wB.tempAt(i, d)); }
    cmp(ta, tb, `world.tempAt(every country, ${d})`, cx);
    if (wA.rTempAt) {
      const ra = [], rb = [];
      for (let r = 0; r < wA.nR; r++) { ra.push(wA.rTempAt(r, d)); rb.push(wB.rTempAt(r, d)); }
      cmp(ra, rb, `world.rTempAt(every region, ${d})`, cx);
    }
  }
}

// Observable 8: the fixed list of invalid calls.
function compareErrors(E, stats) {
  const { A, B, wA, wB, text } = E;
  const cx = { where: "errors", worldA: wA, worldB: wB };
  const P = { ...A.DEFAULT_PARAMS, ...A.PRESETS.lurker.params, ...E.hook };
  const usa = wA.indexOf("840"), nUSA = wA.split && wA.split[usa] ? wA.rFirst[usa + 1] - wA.rFirst[usa] : 1;
  const sim = (Z, w) => Z.createSim(w, { ...P }, 1);
  const list = [
    ["createSim()", (Z) => Z.createSim()],
    ["createSim(null)", (Z) => Z.createSim(null, {}, 1)],
    ["createSim({})", (Z) => Z.createSim({}, {}, 1)],
    ["seedOutbreak(unknown key)", (Z, w) => sim(Z, w).seedOutbreak("zzz", 5)],
    ["seedOutbreak(uninhabited key)", (Z, w) => sim(Z, w).seedOutbreak("010", 5)],
    ["seedOutbreak(uninhabited key 260)", (Z, w) => sim(Z, w).seedOutbreak("260", 5)],
    ["seedOutbreak(840, region outside)", (Z, w) => sim(Z, w).seedOutbreak("840", 5, { region: nUSA })],
    ["seedOutbreak(840, region -1)", (Z, w) => sim(Z, w).seedOutbreak("840", 5, { region: -1 })],
    ["seedOutbreak(840, region 1.5)", (Z, w) => sim(Z, w).seedOutbreak("840", 5, { region: 1.5 })],
    ["seedOutbreak(840, region name)", (Z, w) => sim(Z, w).seedOutbreak("840", 5, { region: "Atlantis" })],
    ["seedOutbreak(840, region true)", (Z, w) => sim(Z, w).seedOutbreak("840", 5, { region: true })],
    ["seedOutbreak(one-pool country, region 1)", (Z, w) => sim(Z, w).seedOutbreak("250", 5, { region: 1 })],
    ["seedOutbreak(840, regions false, region 3)", (Z, w) => Z.createSim(w, { ...P, regions: false }, 1).seedOutbreak("840", 5, { region: 3 })],
    ["setOverride(unknown key)", (Z, w) => sim(Z, w).setOverride("zzz", { air: "closed" })],
    ["setOverride(uninhabited key)", (Z, w) => sim(Z, w).setOverride("010", { air: "closed" })],
    ["setOverride(invalid air)", (Z, w) => sim(Z, w).setOverride("076", { air: "shut" })],
    ["setOverride(invalid border)", (Z, w) => sim(Z, w).setOverride("076", { border: 1 })],
    ["setParams(strain key)", (Z, w) => sim(Z, w).setParams({ beta0: 1 })],
    ["setParams(not a number)", (Z, w) => sim(Z, w).setParams({ military: "lots" })],
    ["explain(unknown key)", (Z, w) => sim(Z, w).explain("zzz")],
    ["countryHistory(unknown key)", (Z, w) => sim(Z, w).countryHistory("zzz")],
    ["regionHistory(unknown region)", (Z, w) => sim(Z, w).regionHistory(-1)],
    ["regionHistory(nR)", (Z, w) => sim(Z, w).regionHistory(w.nR)],
    ["encode(unknown patient zero)", (Z, w) => Z.encode({ patientZero: "zzz" }, w)],
  ];
  const zd = () => JSON.parse(text);
  const malformed = [
    ["missing countries", (z) => { delete z.countries; }],
    ["empty countries", (z) => { z.countries = []; }],
    ["a duplicate key", (z) => { z.countries[5].key = z.countries[4].key; }],
    ["a country without a key", (z) => { z.countries[3].key = ""; }],
    ["an air edge to an uninhabited country", (z) => { z.air = [{ from: 0, to: z.countries.findIndex((c) => c.key === "010"), perDay: 5, km: 100 }]; }],
    ["an air edge with invalid endpoints", (z) => { z.air = [{ from: 1, to: 1, perDay: 5, km: 100 }]; }],
    ["an invalid border class", (z) => { const b = (z.borders || []).find((x) => x.cls); if (b) b.cls = "porous"; else z.borders = [{ a: "076", b: "032", popA: 1, popB: 1, cls: "porous" }]; }],
    ["an invalid closed-border mult", (z) => { z.closedBorders = [{ a: "076", b: "032", mult: 2 }]; }],
    ["an unknown neighbour key", (z) => { z.countries[10].neighbors = ["zzz"]; }],
    ["an invalid pop", (z) => { const c = z.countries.find((x) => x.key === "076"); c.pop = -1; }],
    ["an invalid airport country", (z) => { if (z.airports && z.airports.length) z.airports[0].country = -1; }],
    ["a malformed region row", (z) => { if (z.regions && z.regions.rows) z.regions.rows[0] = [1, 2]; }],
    ["a sea route with an unknown kind", (z) => { if (z.sea && z.sea.length) z.sea[0].kind = "raft"; }],
  ];
  for (const [label, edit] of malformed) list.push([`createWorld(${label})`, (Z) => { const z = zd(); edit(z); return Z.createWorld(z); }]);
  for (const [label, f] of list) {
    const r = both(cx, label, () => f(A, wA), () => f(B, wB));
    if (!r.threw && /^create(Sim|World)\(|seedOutbreak\(|setOverride\(|setParams\(|explain\(|History\(/.test(label) && !/regions false/.test(label)) fail("errors", label, "expected an error", "no error in either engine");
    stats.errorCalls++;
  }
  // createWorld above replaced each engine's lastWorld (encode/decode's default world); restore it identically
  A.createWorld(JSON.parse(text)); B.createWorld(JSON.parse(text));
}

// ---------------------------------------------------------------- simulation pairs
const COV = ["discretePoolDays", "splitPatientZeros", "explicitRegions", "regionsFalse", "intlFalse", "runOn", "substeps", "cordons",
  "overrides", "midRunSeeds", "clones", "seaArrivals", "seaRecords", "historyFalse", "threwCalls"];

class Pair {
  constructor(E, a, b, label, rnd, stats, snaps) {
    this.E = E; this.a = a; this.b = b; this.label = label; this.rnd = rnd; this.stats = stats;
    this.checkDays = []; this.snaps = snaps || [structuredClone(a.events), structuredClone(b.events)]; // see attribution()
  }
  cx(path) { return { where: `${this.label}, day ${this.a.day}${path ? `, ${path}` : ""}`, worldA: this.E.wA, worldB: this.E.wB, simA: this.a, simB: this.b }; }
  // one call on both simulations, then the lockstep check (observable 3)
  call(name, args, ret) {
    const a = this.a, b = this.b, d0 = a.day, e0 = a.events.length;
    const cx = this.cx(`${name}(${args.map((x) => (typeof x === "object" && x ? JSON.stringify(x) : fmt(x))).join(", ")})`);
    const r = both(cx, "call", () => drive(this, a, name, args), () => drive(this, b, name, args));
    if (r.threw) this.stats.cov.threwCalls++;
    this.stats.calls++;
    this.lockstep(d0, e0);
    if (ret === "pair" && !r.threw) return r;
    return r;
  }
  lockstep(d0, e0) {
    const a = this.a, b = this.b, cx = this.cx("");
    cmp(a.day, b.day, "day", cx);
    cmp(a.outcome, b.outcome, "outcome", cx);
    cmp(a.endedAt, b.endedAt, "endedAt", cx);
    cmp(a.globalAlertDay, b.globalAlertDay, "globalAlertDay", cx);
    const fa = a.flightsSince(d0), fb = b.flightsSince(d0);
    cmp(fa, fb, `flightsSince(${d0})`, cx);
    if (a.events.length !== b.events.length) fail(cx.where, "events.length", a.events.length, b.events.length);
    for (let k = e0; k < a.events.length; k++) cmp(a.events[k], b.events[k], `events[${k}]`, cx);
    const st = this.stats; snapshot(this, e0);
    st.days += a.day - d0; st.events += a.events.length - e0; st.flights += fa.length;
    for (let k = e0; k < a.events.length; k++) {
      const e = a.events[k];
      st.types.add(e.type);
      if (e.type === "arrival" && e.data && e.data.via === "sea") st.cov.seaArrivals++;
    }
    for (const f of fa) if (f.mode === "sea") st.cov.seaRecords++;
    // discrete pools holding an outbreak at this call boundary
    const M = a._nMode;
    if (M) for (let k = 0; k < M.length; k++) if (M[k] === 1 && a._nE1[k] + a._nE2[k] + a._nZ[k] + a._nC[k] > 0) st.cov.discretePoolDays++;
    // the deep check on the run's two random days (the first call boundary on or after each)
    while (this.checkDays.length && a.day >= this.checkDays[0]) { this.checkDays.shift(); this.deep(); }
  }
  // observables 4 and 7
  deep() {
    const a = this.a, b = this.b, rnd = this.rnd, cx = this.cx("");
    this.stats.deep++;
    for (const k of Object.keys(a)) {
      if (hasOwn(RESTRUCTURED, k)) continue;
      if (!hasOwn(b, k)) fail(cx.where, `sim.${k}`, "present", "missing");
      if (k === "events") cmpEvents(this, cx); else cmp(a[k], b[k], k, cx);
    }
    for (const k of Object.keys(b)) if (!hasOwn(a, k) && (!k.startsWith("_") || (this.E.obs && !FOG_ADDED.sim.includes(k)))) fail(cx.where, `sim.${k}`, "missing", "present (a public property added)");
    const day = a.day, w = this.E.wA, n = w.n;
    const k1 = day >= 1 ? 1 + Math.floor(rnd() * day) : 0;
    for (const d of [0, k1, day - 3]) cmp(a.flightsSince(d), b.flightsSince(d), `flightsSince(${d})`, cx);
    for (let i = 0; i < n; i++) {
      if (!w.inhabited[i]) continue;
      const key = w.countries[i].key;
      cmp(a.explain(key), b.explain(key), `explain(${key})`, cx);
    }
    for (let t = 0; t < 3; t++) {
      const d = Math.floor(rnd() * (day + 1));
      let i;
      do { i = Math.floor(rnd() * n); } while (!w.inhabited[i]);
      const key = w.countries[i].key, r = w.nR ? Math.floor(rnd() * w.nR) : -1;
      cmp(a.dayView(d), b.dayView(d), `dayView(${d})`, cx);
      cmp(a.regionView(d), b.regionView(d), `regionView(${d})`, cx);
      cmp(a.countryHistory(key), b.countryHistory(key), `countryHistory(${key})`, cx);
      if (r >= 0) cmp(a.regionHistory(r), b.regionHistory(r), `regionHistory(${r})`, cx);
    }
    cmp(a.massError(), b.massError(), "massError()", cx);
    cmp(a.regionError(), b.regionError(), "regionError()", cx);
    cmp(a.monthOf(day), b.monthOf(day), "monthOf(day)", cx);
  }
}

function makePair(E, label, params, seed, opts, rnd, stats) {
  const cx = { where: `${label}, createSim`, worldA: E.wA, worldB: E.wB };
  const args = () => [noModel(cx.where, { ...params, ...E.hook }), seed, opts === undefined ? undefined : { ...opts }];
  let a, b;
  // the instances are compared by observable 7 (deep), which lets B add `_`-prefixed properties
  const r = both(cx, "createSim", () => (a = E.A.createSim(E.wA, ...args())), () => (b = E.B.createSim(E.wB, ...args())), true);
  if (r.threw) throw new Error(`identity: createSim threw in both engines for ${label}: ${r.message}`);
  const p = new Pair(E, a, b, label, rnd, stats); if (E.obs) attachObserver(E, b, stats);
  stats.runs++;
  p.deep();
  return p;
}

// ---------------------------------------------------------------- the fixed set F (§7.3)
const P7 = ["076", "356", "566", "276", "392"];

function runFixed(E, stats, log) {
  const { A, wA } = E;
  const P = (id, extra = {}) => ({ ...A.DEFAULT_PARAMS, ...A.PRESETS[id].params, ...extra, ...E.hook });
  const rndFor = (tag) => mulberry32(hash32(0x5EED, [...tag].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261)));
  const withDays = (p, max) => { const r = p.rnd; p.checkDays = [1 + Math.floor(r() * max), 1 + Math.floor(r() * max)].sort((x, y) => x - y); return p; };
  const finish = (p) => { p.deep(); if (E.obs) endRun(E, p, stats); };
  // 1. the §7 set: 4 presets × 5 patient zeros, seed 1, 730 days, full history, one day per call
  for (const id of A.PRESET_ORDER) for (const pz of P7) {
    const label = `F §7 set (${id}/${pz}/seed 1)`;
    const p = withDays(makePair(E, label, P(id), 1, undefined, rndFor(label), stats), 730);
    p.call("seedOutbreak", [pz, 5]);
    while (!p.a.outcome) p.call("step", [1]);
    finish(p);
  }
  log && log("F: §7 set done");
  // 2. §7 test 12's configuration: step(730) in one call, and runHeadless
  for (const id of A.PRESET_ORDER) {
    const label = `F test 12 (${id}/076/seed 1)`;
    const p = makePair(E, label, P(id), 1, undefined, rndFor(label), stats);
    p.call("seedOutbreak", ["076", 5]);
    p.call("step", [730]);
    finish(p);
  }
  // 3. runHeadless (observable 5): every preset × Brazil, India and Nigeria × seeds 1-2 (and test 12's Brazil seed 1 among them)
  for (const id of A.PRESET_ORDER) for (const pz of ["076", "356", "566"]) for (const seed of [1, 2]) {
    const cx = { where: `F runHeadless (${id}/${pz}/seed ${seed})`, worldA: E.wA, worldB: E.wB };
    both(cx, "runHeadless", () => A.runHeadless(E.wA, noModel(cx.where, P(id)), seed, pz), () => E.B.runHeadless(E.wB, P(id), seed, pz));
    stats.headless++;
  }
  // runHeadless with its options (maxDays, seedCount, region)
  for (const [pz, o] of [["840", { region: 0, seedCount: 2, maxDays: 200 }]]) {
    const cx = { where: `F runHeadless (lurker/${pz}/${JSON.stringify(o)})`, worldA: E.wA, worldB: E.wB };
    both(cx, "runHeadless", () => A.runHeadless(E.wA, noModel(cx.where, P("lurker")), 3, pz, { ...o }), () => E.B.runHeadless(E.wB, P("lurker"), 3, pz, { ...o }));
    stats.headless++;
  }
  log && log("F: test 12 and runHeadless done");
  // 4. DEMO: to its startDay, then to its outcome
  {
    const D = A.DEMO, label = `F DEMO (${D.preset}/${D.patientZero}/seed ${D.seed})`;
    const p = withDays(makePair(E, label, P(D.preset), D.seed, undefined, rndFor(label), stats), 130);
    p.call("seedOutbreak", [D.patientZero, D.seedCount]);
    p.call("runTo", [D.startDay]);
    p.deep();
    while (!p.a.outcome) p.call("step", [1]);
    finish(p);
  }
  // 5. the C configuration (§7.4), seeds 1-3: Sprinter from Brazil, runOn to day 730, no history
  for (const seed of [1, 2, 3]) {
    const label = `F C configuration (sprinter/076/seed ${seed})`;
    const p = withDays(makePair(E, label, P("sprinter", { runOn: true, maxDays: 730 }), seed, { history: false }, rndFor(label), stats), 730);
    p.call("seedOutbreak", ["076", 5]);
    p.call("runTo", [730]);
    finish(p);
    stats.cov.runOn++; stats.cov.historyFalse++;
  }
  // 6. a Revenant run with runOn to day 730 (full history, in calls of a week)
  {
    const label = "F Revenant runOn (revenant/076/seed 1)";
    const p = withDays(makePair(E, label, P("revenant", { runOn: true, maxDays: 730 }), 1, undefined, rndFor(label), stats), 730);
    p.call("seedOutbreak", ["076", 5]);
    while (!p.a.outcome) p.call("step", [7]);
    finish(p);
    stats.cov.runOn++;
  }
  log && log("F: DEMO, C configuration and Revenant done");
  // 7. the page's futures path (runOdds in src/app.js): createSim(world, {...params}, seed, {history: false}),
  // seedOutbreak(pz, sc, {region}), then step(1) until the run ends. Lurker from Brazil, seeds 6-15, 5 bitten (U4-8), at
  // its default region; and one split country with an explicit region other than its default: the United States from
  // region 0 (the Northeast; its default is the South Atlantic), seed 6.
  const fut = [];
  for (let s = 6; s <= 15; s++) fut.push(["076", s, A.defaultRegion(wA, "076")]);
  fut.push(["840", 6, 0]);
  for (const [pz, seed, region] of fut) {
    const label = `F futures (lurker/${pz}/seed ${seed}/region ${region})`;
    const p = makePair(E, label, P("lurker"), seed, { history: false }, rndFor(label), stats);
    p.call("seedOutbreak", [pz, 5, wA.split && wA.split[wA.indexOf(pz)] ? { region } : undefined]);
    while (!p.a.outcome) p.call("step", [1]);
    finish(p);
    stats.cov.historyFalse++;
    if (pz === "840") stats.cov.explicitRegions++;
  }
  log && log("F: futures done");
}

// ---------------------------------------------------------------- generated scenarios (§7.3)
const STRAIN_KEYS = ["beta0", "incubDays", "toughness", "halfLife", "coldTol", "stealth", "mobility", "lethality", "reanim"];
const LEVERS = ["surveillance", "military", "travelPolicy", "cordons"];

export function genScenario(A, w, metaSeed, idx) {
  const rnd = mulberry32(hash32(metaSeed >>> 0, idx));
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const meta = Object.fromEntries(A.PARAM_META.map((m) => [m.key, m]));
  const inh = [];
  for (let i = 0; i < w.n; i++) if (w.inhabited[i]) inh.push(i);
  const p = { ...A.DEFAULT_PARAMS };
  const sIdx = Math.floor(rnd() * 5);
  const strain = sIdx < 4 ? A.PRESET_ORDER[sIdx] : "custom";
  if (sIdx < 4) Object.assign(p, A.PRESETS[strain].params);
  else for (const k of STRAIN_KEYS) p[k] = pick(meta[k].steps);
  for (const k of LEVERS) p[k] = pick(meta[k].steps);
  p.startMonth = 1 + Math.floor(rnd() * 12);
  for (const h of ["responses", "travel", "intl", "sea", "imports", "denial"]) p[h] = !(rnd() < 0.1);
  p.regions = !(rnd() < 0.15);
  p.runOn = rnd() < 0.2;
  p.substeps = rnd() < 0.8 ? 0 : pick([1, 2, 4, 8, 16]);
  p.maxDays = pick([60, 120, 200, 365, 730]);
  const nRegions = (i) => (w.split && w.split[i] === 1 ? w.rFirst[i + 1] - w.rFirst[i] : 0);
  const pzI = pick(inh);
  const region = nRegions(pzI) > 0 && rnd() < 0.3 ? Math.floor(rnd() * nRegions(pzI)) : undefined;
  const seedCount = pick([1, 2, 5, 20, 1000]);
  const seed = Math.floor(rnd() * 4294967296) >>> 0;
  const history = rnd() < 0.8;
  const nInt = Math.floor(rnd() * 5);
  const ints = [];
  let cloned = false;
  for (let k = 0; k < nInt; k++) {
    const day = 1 + Math.floor(rnd() * Math.max(1, p.maxDays - 1));
    let kind = pick(["setParams", "setOverride", "seedOutbreak", "clone"]);
    if (kind === "clone" && cloned) kind = "setParams";
    if (kind === "clone") { cloned = true; ints.push({ day, kind }); continue; }
    if (kind === "setParams") {
      const part = {};
      for (const l of LEVERS) if (rnd() < 0.5) part[l] = pick(meta[l].steps);
      if (!Object.keys(part).length) part[pick(LEVERS)] = pick(meta[pick(LEVERS)].steps);
      ints.push({ day, kind, args: [part] });
    } else if (kind === "setOverride") {
      const modes = ["auto", "closed", "open"];
      ints.push({ day, kind, args: [w.countries[pick(inh)].key, { air: pick(modes), border: pick(modes) }] });
    } else {
      let j;
      do { j = pick(inh); } while (j === pzI && inh.length > 1);
      const rg = nRegions(j) > 0 && rnd() < 0.5 ? Math.floor(rnd() * nRegions(j)) : undefined;
      ints.push({ day, kind, args: [w.countries[j].key, pick([1, 2, 5, 20, 1000]), rg === undefined ? undefined : { region: rg }] });
    }
  }
  ints.sort((x, y) => x.day - y.day);
  const checkDays = [1 + Math.floor(rnd() * p.maxDays), 1 + Math.floor(rnd() * p.maxDays)].sort((x, y) => x - y);
  return { idx, strain, key: w.countries[pzI].key, pzI, region, seedCount, seed, history, params: p, ints, checkDays,
    stepSeed: Math.floor(rnd() * 4294967296) >>> 0, label: `scenario ${idx} (${strain}/${w.countries[pzI].key}/seed ${seed})` };
}

function runScenario(E, scn, stats) {
  const w = E.wA, cov = stats.cov;
  const rnd = mulberry32(scn.stepSeed);
  const p = makePair(E, scn.label, scn.params, scn.seed, scn.history ? undefined : { history: false }, rnd, stats);
  p.checkDays = scn.checkDays.slice();
  if (w.split && w.split[scn.pzI] === 1) cov.splitPatientZeros++;
  if (scn.region !== undefined) cov.explicitRegions++;
  if (!scn.params.regions) cov.regionsFalse++;
  if (!scn.params.intl) cov.intlFalse++;
  if (scn.params.runOn) cov.runOn++;
  if (scn.params.substeps) cov.substeps++;
  if (scn.params.cordons > 0) cov.cordons++;
  if (!scn.history) cov.historyFalse++;
  // patient zero (an explicit region refused while regions are off: the same error in both, then the default region)
  const r0 = p.call("seedOutbreak", [scn.key, scn.seedCount, scn.region === undefined ? undefined : { region: scn.region }]);
  if (r0.threw) p.call("seedOutbreak", [scn.key, scn.seedCount]);
  const ints = scn.ints.slice();
  let clone = null;
  const ops = (pair, log) => {
    let guard = 0;
    while (!pair.a.outcome) {
      if (++guard > 20000) throw new Error(`identity: ${scn.label} does not end`);
      while (ints.length && ints[0].day <= pair.a.day) {
        const it = ints.shift();
        if (it.kind === "clone") {
          const cx = pair.cx("clone()");
          let ca, cb;
          both(cx, "clone", () => (ca = pair.a.clone()), () => (cb = pair.b.clone()), true); if (E.obs) cloneObserver(E, pair.b, cb, stats);
          cov.clones++;
          clone = new Pair(E, ca, cb, `${scn.label} [clone of day ${pair.a.day}]`, mulberry32(scn.stepSeed ^ 0xC10E), stats,
            cloneSnaps(pair, ca, cb));
          clone.checkDays = pair.checkDays.slice();
          clone.deep();
          pair.deep();
          clone.log = [];
          continue;
        }
        if (it.kind === "setOverride") cov.overrides++;
        if (it.kind === "seedOutbreak") cov.midRunSeeds++;
        pair.call(it.kind, it.args);
        if (clone && log) clone.log.push([it.kind, it.args]);
      }
      const nextInt = ints.length ? ints[0].day : Infinity;
      const u = rnd();
      let name, args;
      if (u < 0.02) { name = "step"; args = [0]; }
      else if (u < 0.5) { name = "step"; args = [1]; }
      else if (u < 0.8) { name = "step"; args = [Math.max(1, Math.min(1 + Math.floor(rnd() * 30), nextInt - pair.a.day))]; }
      else { name = "runTo"; args = [Math.min(pair.a.day + 1 + Math.floor(rnd() * 60), Math.max(pair.a.day + 1, nextInt))]; }
      pair.call(name, args);
      if (clone && log) clone.log.push([name, args]);
    }
  };
  ops(p, true);
  p.deep(); if (E.obs) endRun(E, p, stats);
  // the clone, run on with the calls its original received after the clone was taken
  if (clone) {
    for (const [name, args] of clone.log) clone.call(name, args);
    while (!clone.a.outcome) clone.call("step", [1]);
    clone.deep(); if (E.obs) endRun(E, clone, stats, p);
  }
}

// ---------------------------------------------------------------- attribution of an events difference (Appendix A24)
// Each pair keeps, for both engines, a structuredClone of every event as it stood when the call that emitted it ended
// (taken by the lockstep check once the new events compared equal; a clone pair starts from its original's copies,
// since clone() copies the events). When a deep check finds a difference in `events`, the report adds whether A's and
// B's live events still equal those copies, naming the engine, the index, the type and the first changed path, so a
// V8 fault that rewrites an event after it was emitted (docs/v8-maglev-fault.md) reads "A's live events changed since
// creation". It only adds to the message of a difference already found and never changes whether the suite passes.
// Not attributed: an event that differs when it is new (the lockstep check), including one rewritten later in the same
// call that emitted it (inside a step(k) with k > 1 or a runTo), since no copy of it exists from before the call ended.
function snapshot(p, e0) {
  for (let s = 0; s < 2; s++) {
    const ev = (s ? p.b : p.a).events;
    if (ev.length > e0) for (const e of structuredClone(ev.slice(e0))) p.snaps[s].push(e);
  }
}
function cloneSnaps(p, ca, cb) {
  return [ca, cb].map((c, s) => p.snaps[s].slice(0, c.events.length).concat(structuredClone(c.events.slice(p.snaps[s].length))));
}
function cmpEvents(p, cx) {
  try { cmp(p.a.events, p.b.events, "events", cx); }
  catch (e) { if (e instanceof IdentityDiff) e.message += `; ${attribution(p)}`; throw e; }
}
function attribution(p) {
  try {
    return "attribution: " + ["A", "B"].map((name, s) => {
      const live = (s ? p.b : p.a).events, made = p.snaps[s], changed = [];
      for (let k = 0; k < Math.max(live.length, made.length); k++) {
        if (k >= live.length || k >= made.length) { changed.push(`events.length ${made.length} as created, ${live.length} now`); break; }
        const d = firstDiff(made[k], live[k]), e = live[k] || {};
        if (d) changed.push(`events[${k}] (${e.type}, key ${e.key}, day ${e.day})${d} (as created vs now)`);
      }
      return changed.length ? `${name}'s live events changed since creation: ${changed.slice(0, 3).join("; ")}` +
        `${changed.length > 3 ? `; and ${changed.length - 3} more` : ""}` : `${name}'s live events are unchanged since creation`;
    }).join("; ");
  } catch (e) { return `attribution failed: ${e && e.message}`; }
}
function firstDiff(made, live) {
  try { cmp(made, live, "", { where: "" }); return null; }
  catch (e) { if (e instanceof IdentityDiff) return e.message; throw e; }
}

// ---------------------------------------------------------------- observer mode (package 6: docs/package-6-plan.md sections 4.1, 4.2, 9)
//
//   node tools/identity.mjs --observer src/official.js --a tools/baseline-v7/sim.js [--runs 600] [--meta-seed 1] ...
//
// The fog-of-war observer (src/official.js, ZOfficial) must leave the engine's results bit-identical. --observer needs an
// explicit --a (the default --a stays tools/baseline-v6/sim.js, so P5-1 is unchanged); the ZDATA hash is then checked
// against tools/baseline-v7/zdata.json. B is the engine (--b, src/sim.js) with a ZOfficial observer attached to every B
// simulation when it is created and to every B clone (obs.clone of the original's); a clone also gets a second, late
// observer (ZOfficial.observe on the clone's day), which fills the days before it from the history rows, or jumps
// without them (the gap path). On both sides the driver expands step(k) and runTo(d) into consecutive step(1) calls with
// step's and runTo's own argument handling and return values (step: Math.floor, ≤ 0 → false, true when a day ran; runTo
// returns the simulation), so A and B make the same calls and any difference can come only from the observer. B's
// observers sample after each step(1) and after every seedOutbreak. Every other comparison is the identity suite's, and
// in this mode no property may be added to ZSim, a world or a simulation, private ones included, but those listed in
// FOG_ADDED (empty: a non-empty list needs a decision record; P6-1I pins it).
// After each B run the observers' records are checked against the invariants of the plan's section 4.2 (checkObserver): the truth is
// recorded by this tool at every sample from B's state (the history rows on filled days), independently of the
// observer. I1–I5, I7 and I9 for every observer, I7's contact-lost equality on every live sample, and I8 for clones (the
// clone's observer, continued with the original's calls, equals the original's observer). I9 is the user's decision U1
// (plan section 0.2): reported cases are never below reported dead. The print-out adds the
// observer's coverage counts, and a run with any invariant violation exits 1 like a difference.
export const FOG_ADDED = Object.freeze({ zsim: Object.freeze([]), world: Object.freeze([]), sim: Object.freeze([]) });
const OBS_COV = ["reports", "casesFromDead", "freezes", "resumeRebuild", "resumeClear", "resumeFall", "finalReports", "collapseFallSameDay",
  "rebuildFallSameDay", "firstWhileDown", "firstOnCleared", "firstWhileFallen", "resampleAnnouncements", "unannouncedFalls", "coverups",
  "gapFillDays", "jumpDays"];
const ST_NAME = ["CLEAN", "HIDDEN", "DETECTED", "LOCKDOWN", "COLLAPSED", "FALLEN", "CLEARED", "UNINHABITED"];
const KIND_NAME = ["none", "(a) first", "(d) resumption", "(c) final", "(b) regular"];

function loadObserver(path) {
  const Zo = require(resolve(ROOT, path));
  if (!Zo || typeof Zo.observe !== "function" || !Zo.CONSTANTS) throw new Error(`identity: ${path} is not a ZOfficial module`);
  return { Zo, path, map: new WeakMap() };
}
function obsStats() {
  return { observers: 0, late: 0, samples: 0, resamples: 0, daysChecked: 0, violations: 0, first: [], exceptions: 0,
    cov: Object.fromEntries(OBS_COV.map((k) => [k, 0])) };
}
function obsViolation(st, msg) { st.violations++; if (st.first.length < 10) st.first.push(msg); }

// The truth record of one observer, written by this tool at every sample (independently of the observer): per day and
// country V = max(V(t−1), pop0 − S − R), Dt = max(Dt(t−1), C + X), A = E1 + E2 + Z, the status and the public flag bits;
// kind[t]: 1 live, 2 filled from the history rows, 3 jumped (no history).
export function newRec(sim) {
  const n = sim.world.n, T = sim.params.maxDays + 1;
  return { n, T, V: new Float64Array(T * n), D: new Float64Array(T * n), A: new Float64Array(T * n), st: new Uint8Array(T * n),
    fl: new Uint8Array(T * n), kind: new Uint8Array(T), first: -1, last: -1 };
}
function recRow(rec, t, S, R, CX, Aof, stA, h, fl, w) {
  const n = rec.n, o = t * n, p = (t - 1) * n, prev = t > 0 && rec.kind[t - 1] !== 0;
  for (let i = 0; i < n; i++) {
    const v = w.pop0[i] - S[h + i] - R[h + i], pv = prev ? rec.V[p + i] : 0;
    const d = CX(h + i), pd = prev ? rec.D[p + i] : 0;
    rec.V[o + i] = v > pv ? v : pv; rec.D[o + i] = d > pd ? d : pd; rec.A[o + i] = Aof(h + i);
    rec.st[o + i] = stA[h + i]; rec.fl[o + i] = fl ? fl[i] & 15 : 0;
  }
  if (rec.first < 0) rec.first = t;
  rec.last = t;
}
export function recLive(rec, sim, t) {
  const s = sim.state;
  recRow(rec, t, s.S, s.R, (k) => s.C[k] + s.X[k], (k) => s.E1[k] + s.E2[k] + s.Z[k], s.status, 0, s.flags, sim.world);
  rec.kind[t] = 1;
}
export function recFill(rec, sim, a, b) {
  const H = sim.hist, n = rec.n;
  for (let t = a; t <= b; t++) {
    recRow(rec, t, H.S, H.R, (k) => H.D[k], (k) => H.E[k] + H.Z[k], H.status, t * n, null, sim.world);
    rec.kind[t] = 2;
  }
}
export function recJump(rec, a, b) {
  const n = rec.n;
  for (let t = a; t <= b; t++) {
    if (t > 0 && rec.kind[t - 1] !== 0) for (const X of [rec.V, rec.D, rec.A, rec.st, rec.fl]) X.copyWithin(t * n, (t - 1) * n, t * n);
    rec.kind[t] = 3;
    if (rec.first < 0) rec.first = t;
    rec.last = t;
  }
}
export function cloneRec(rec) {
  const c = { ...rec };
  for (const k of ["V", "D", "A", "st", "fl", "kind"]) c[k] = rec[k].slice();
  return c;
}

function obsExc(where, late, e) {
  return new IdentityDiff(`${where}: observer exception (${late ? "late" : "attached"} observer): ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`);
}
function attachObserver(E, b, stats) {
  let obs;
  try { obs = E.obs.Zo.observe(b); } catch (e) { stats.obs.exceptions++; throw obsExc(`observe on day ${b.day}`, false, e); }
  const rec = newRec(b);
  recLive(rec, b, b.day);
  E.obs.map.set(b, [{ obs, rec, late: false }]);
  stats.obs.observers++;
}
function cloneObserver(E, b, cb, stats) {
  const main = E.obs.map.get(b)[0];
  let obs2, late;
  try { obs2 = main.obs.clone(cb); } catch (e) { stats.obs.exceptions++; throw obsExc(`obs.clone on day ${cb.day}`, false, e); }
  try { late = E.obs.Zo.observe(cb); } catch (e) { stats.obs.exceptions++; throw obsExc(`observe (late) on day ${cb.day}`, true, e); }
  const recL = newRec(cb);
  if (cb.day > 0) { if (cb.hist) recFill(recL, cb, 0, cb.day - 1); else recJump(recL, 0, cb.day - 1); }
  recLive(recL, cb, cb.day);
  E.obs.map.set(cb, [{ obs: obs2, rec: cloneRec(main.rec), late: false }, { obs: late, rec: recL, late: true }]);
  stats.obs.observers += 2; stats.obs.late++;
}
// B's observers sample (resample: after a seedOutbreak, on the same day), the truth is recorded, and contact lost is
// compared with the engine's govDown (I7).
function sampleAll(p, list, resample) {
  const sim = p.b, so = p.stats.obs, t = sim.day, n = sim.world.n, inh = sim.world.inhabited;
  for (const en of list) {
    const before = resample ? en.obs._nrep.slice() : null;
    try { en.obs.sample(); } catch (e) { so.exceptions++; throw obsExc(`${p.label}, day ${t}`, en.late, e); }
    recLive(en.rec, sim, t);
    so.samples++;
    if (resample) {
      so.resamples++;
      if (!en.late) for (let i = 0; i < n; i++) if (before[i] === 0 && en.obs._nrep[i] > 0) so.cov.resampleAnnouncements++;
    }
    const S = sim.state.status, gd = sim._govDown, dn = en.obs._down;
    for (let i = 0; i < n; i++) {
      if (!inh[i]) continue;
      const e = S[i] === 4 || (S[i] === 5 && gd[i] === 1) ? 1 : 0;
      if (dn[i] !== e) obsViolation(so, `${p.label}, day ${t}, ${sim.world.countries[i].key}: I7 contact lost ${dn[i]} but the engine's govDown is ${e}`);
    }
  }
}
// The calls of a pair. Without --observer, the call itself. With it, step(k) and runTo(d) become consecutive step(1)
// calls on both sides, and B's observers sample after each step(1) and after each seedOutbreak.
function drive(p, sim, name, args) {
  const O = p.E.obs;
  if (!O) return sim[name](...args);
  const list = sim === p.b ? O.map.get(sim) : null;
  if (name === "step") {
    const days = args[0];
    let d = days === undefined ? 1 : Math.floor(+days);
    if (!(d > 0)) return false;
    let ran = false;
    while (d-- > 0 && !sim.outcome) { sim.step(1); ran = true; if (list) sampleAll(p, list, false); }
    return ran;
  }
  if (name === "runTo") {
    const day = args[0];
    while (sim.day < day && !sim.outcome) { sim.step(1); if (list) sampleAll(p, list, false); }
    return sim;
  }
  const r = sim[name](...args);
  if (name === "seedOutbreak" && list) sampleAll(p, list, true);
  return r;
}
// The end of a B run: every observer checked (I1–I5, I7, I9); for a clone (orig: the pair it was cloned from), I8.
function endRun(E, p, stats, orig) {
  const so = stats.obs, list = E.obs.map.get(p.b);
  for (const en of list) {
    const r = checkObserver(E.obs.Zo, en.obs, en.rec, p.b, `${p.label}${en.late ? " [late observer]" : ""}: `);
    so.daysChecked += r.days;
    so.violations += r.violations;
    for (const m of r.msgs) if (so.first.length < 10) so.first.push(m);
    if (!en.late) { for (const k of OBS_COV) if (k in r.cov) so.cov[k] += r.cov[k]; }
    so.cov.gapFillDays += en.obs._gapDays; so.cov.jumpDays += en.obs._jumpDays;
  }
  if (orig) {
    const d = diffObservers(E.obs.map.get(orig.b)[0].obs, list[0].obs);
    if (d) obsViolation(so, `${p.label}: I8 the clone's observer differs from the original's at the end: ${d}`);
  }
}
// I8: two observers of identical runs hold identical records (every own field but the simulation and the caches).
export function diffObservers(o1, o2) {
  for (const k of Object.keys(o1)) {
    if (k === "sim" || k === "world" || k === "_vObj" || k === "_vDay" || k === "_keys" || k === "_keyIndex") continue;
    const x = o1[k], y = o2[k];
    if (ArrayBuffer.isView(x)) {
      if (!ArrayBuffer.isView(y) || x.constructor !== y.constructor || x.length !== y.length) return `${k}: ${fmt(x)} vs ${fmt(y)}`;
      if (Buffer.compare(Buffer.from(x.buffer, x.byteOffset, x.byteLength), Buffer.from(y.buffer, y.byteOffset, y.byteLength)) !== 0) {
        for (let j = 0; j < x.length; j++) if (!Object.is(x[j], y[j])) return `${k}[${j}]: ${fmt(x[j])} vs ${fmt(y[j])}`;
        return `${k}: bytes differ`;
      }
    } else if (!Object.is(x, y)) return `${k}: ${fmt(x)} vs ${fmt(y)}`;
  }
  return null;
}

// The invariants of the plan's section 4.2 on one observer, against a truth record (newRec … recLive/recFill/recJump) and the
// simulation's own stamps (announceDay, fallDay, detectDay, _govDown: fixed once set, and _govDown exact on FALLEN days).
// Recomputed independently of the observer: the public status by the plan's ordered table (section 3.5), the publication each day should
// carry (precedence (a) > (d) > (c) > (b), the weekday offset hash32(hash32(seed, SALT), i) mod CADENCE, the lags from
// govIndex), its data days, the bounds against the truth, monotonicity and the world sums (index order, exact).
// I9 (the user's decision U1, plan section 0.2): every report's published cases (obs.reports) are max(1, counted cases,
// reported dead), so never below its reported dead, and the world's reported cases are never below its reported dead.
// With U1, I3's bound on the published cases is max(1, V_i(asOf_i), deaths_i): the counted cases stay ≤ V on their data
// day and the dead ≤ Dt on theirs, and a country's true dead can exceed its own victims (zombies and travellers from
// abroad die there too), so the published cases may exceed V by the dead as by the 1-case floor; the same holds for
// humans left (pop0 − the published cases). cov.casesFromDead counts the reports whose published cases are their dead.
// Returns {violations, msgs (the first 10), days (recorded days checked, jumped ones excluded), cov}.
export function checkObserver(Zo, obs, rec, sim, label = "") {
  const K = Zo.CONSTANTS, OS = Zo.OSTATUS;
  const w = sim.world, st = sim.state, n = w.n, gd = sim._govDown, T = rec.T;
  const out = { violations: 0, msgs: [], days: 0, cov: Object.fromEntries(OBS_COV.map((k) => [k, 0])) };
  const bad = (msg) => { out.violations++; if (out.msgs.length < 10) out.msgs.push(label + msg); };
  const first = rec.first, last = rec.last;
  if (obs.lastDay !== last) bad(`the observer's last day ${obs.lastDay}, the record's ${last}`);
  if (obs._viol) bad(`the observer counted ${obs._viol} announced countries found CLEAN or HIDDEN (I7)`);
  const base = hash32(sim.seed >>> 0, K.SALT);
  const cap = obs._cap, LP = obs._logPub, LA = obs._logAsOf, LAD = obs._logAsOfD, LC = obs._logCases, LD = obs._logDeaths, LX = obs._logActive;
  const OST = obs._ost, nrep = obs._nrep;
  const wC = new Float64Array(T), wD = new Float64Array(T), wA = new Float64Array(T), wRep = new Float64Array(T), wNod = new Float64Array(T);
  const wKf = new Float64Array(T), wKfr = new Float64Array(T);
  for (let d = first; d <= last; d++) if (rec.kind[d] !== 3) out.days++;
  for (let i = 0; i < n; i++) {
    const key = w.countries[i].key, m = nrep[i], q0 = i * cap, RP = m > 0 ? obs.reports(key) : null;
    if (!w.inhabited[i]) {
      if (m !== 0) bad(`${key}: uninhabited with ${m} reports`);
      for (let d = first; d <= last; d++) if ((OST[d * n + i] & 15) !== OS.UNINHABITED) { bad(`${key}: uninhabited, public status ${OST[d * n + i] & 15} on day ${d}`); break; }
      continue;
    }
    const a = st.announceDay[i], fd = st.fallDay[i], gdi = gd[i], dt = st.detectDay[i], isPoint = w.point ? w.point[i] === 1 : false;
    const lagC = Math.round(K.LAG_MIN + (K.LAG_MAX - K.LAG_MIN) * (1 - w.gov[i])), lagD = lagC + K.LAG_DEATH;
    const off = hash32(base, i) % K.CADENCE;
    for (let k = 1; k < m; k++) if (!(LP[q0 + k] > LP[q0 + k - 1])) bad(`${key}: report ${k} published on day ${LP[q0 + k]}, after one on day ${LP[q0 + k - 1]} (I5)`);
    let ptr = 0, prevDown = 0, prevS = -1, frozenPrev = false, has = false;
    let asOf = -1, asOfD = -1, cRaw = 0, de = 0, ac = 0, pcPrev = 0;
    for (let d = first; d <= last; d++) {
      const kd = rec.kind[d], row = d * n + i, ob = OST[row], os = ob & 15, of = ob >> 4;
      if (kd === 3) { // jumped: nothing is published and every value stands
        if (ptr < m && LP[q0 + ptr] === d) bad(`${key}: a report on day ${d}, a jumped day`);
        const pd = d > 0 && rec.kind[d - 1] !== 0 ? d - 1 : -1;
        if (pd >= 0 ? ob !== OST[pd * n + i] : os !== OS.NONE) bad(`${key}: day ${d} (jumped) does not stand`);
        continue;
      }
      const s = rec.st[row], dn = s === 4 || (s === 5 && gdi === 1) ? 1 : 0;
      const ann = a >= 0 && a <= d, reporting = ann && !dn && !(s === 5 && fd < d);
      let eo;
      if (!ann) eo = OS.NONE;
      else if (s === 4) eo = OS.NODATA;
      else if (s === 5) eo = OS.FALLEN;
      else if (s === 3) eo = OS.LOCKDOWN;
      else if (s === 6) eo = OS.CLEARED;
      else { eo = OS.OUTBREAK; if (s !== 2) bad(`${key}: announced on day ${a} but ${ST_NAME[s]} on day ${d} (I7)`); }
      if (os !== eo) bad(`${key}: public status ${os} on day ${d}, the ordered table gives ${eo} (status ${ST_NAME[s]}, announced ${ann}) (I7)`);
      const efl = kd === 1 ? rec.fl[row] : 0;
      if (of !== efl) bad(`${key}: public flags ${of} on day ${d}, the engine's ${efl}`);
      let ek = 0;
      if (ann) {
        if (!has) ek = 1;
        else if (prevDown && !dn && reporting) ek = 2;
        else if (s === 5 && fd === d && !dn) ek = 3;
        else if (reporting && d % K.CADENCE === off) ek = 4;
      }
      const pub = ptr < m && LP[q0 + ptr] === d;
      if ((ek !== 0) !== pub) bad(`${key}: day ${d}: ${pub ? "a report" : "no report"}, the rules give ${KIND_NAME[ek]} (status ${ST_NAME[s]}, announced ${ann}, down ${dn}, down the day before ${prevDown}, fall day ${fd}) (I1/I4/I5)`);
      if (pub) {
        const q = q0 + ptr;
        let dd, ddD;
        if (ek === 1 || ek === 2 || ek === 0) { dd = d; ddD = d; } else { dd = asOf > d - lagC ? asOf : d - lagC; ddD = asOfD > d - lagD ? asOfD : d - lagD; }
        if (ek === 0) { dd = LA[q]; ddD = LAD[q]; }
        if (LA[q] !== dd) bad(`${key}: report of day ${d} (${KIND_NAME[ek]}) has data day ${LA[q]}, the rules give ${dd} (I5)`);
        if (LAD[q] !== ddD) bad(`${key}: report of day ${d} (${KIND_NAME[ek]}) has death data day ${LAD[q]}, the rules give ${ddD} (I5)`);
        const c = LC[q], x = LD[q], y = LX[q], pc = RP.cases[ptr];
        if (!(Number.isFinite(c) && Number.isFinite(x) && Number.isFinite(y) && c >= 0 && x >= 0 && y >= 0)) bad(`${key}: report of day ${d} has a value that is not finite or < 0 (I7)`);
        // I9 (U1): the published cases are max(1, the counted cases, the reported dead), so never below the dead
        if (!(pc >= x)) bad(`${key}: report of day ${d}: published cases ${pc} < reported dead ${x} (I9)`);
        if (!Object.is(pc, Math.max(1, c, x))) bad(`${key}: report of day ${d}: published cases ${pc}, not max(1, counted ${c}, dead ${x}) (I9)`);
        if (x > c && x > 1) out.cov.casesFromDead++;
        if (dd >= first && dd <= last) {
          const Vd = rec.V[dd * n + i], Ad = rec.A[dd * n + i];
          if (!(c <= Vd)) bad(`${key}: report of day ${d}: cases before the floor ${c} > V(${dd}) ${Vd} (I3)`);
          if (!(pc <= Math.max(1, Vd, x))) bad(`${key}: report of day ${d}: published cases ${pc} > max(1, V(${dd}) ${Vd}, dead ${x}) (I3)`);
          if (!(y <= K.A_CAP * Ad)) bad(`${key}: report of day ${d}: active ${y} > A_CAP·A(${dd}) ${K.A_CAP * Ad} (I3)`);
        }
        if (ddD >= first && ddD <= last) { const Dd = rec.D[ddD * n + i]; if (!(x <= Dd)) bad(`${key}: report of day ${d}: dead ${x} > Dt(${ddD}) ${Dd} (I3)`); }
        if (!(c >= cRaw) || !(x >= de) || !(pc >= pcPrev)) bad(`${key}: report of day ${d}: a cumulative count fell (I2)`);
        if (!(dd >= asOf) || !(ddD >= asOfD)) bad(`${key}: report of day ${d}: a data day went back (I2)`);
        const cv = out.cov;
        cv.reports++;
        if (ek === 2) { if (s === 3) cv.resumeRebuild++; else if (s === 6) cv.resumeClear++; else if (s === 5) cv.resumeFall++; }
        if (ek === 3) cv.finalReports++;
        if (ek === 1) { if (dn) cv.firstWhileDown++; if (s === 6) cv.firstOnCleared++; if (s === 5) cv.firstWhileFallen++; if (dt >= 0 && a > dt) cv.coverups++; }
        asOf = dd; asOfD = ddD; cRaw = c; de = x; ac = y; pcPrev = pc; has = true; ptr++;
      }
      if (s === 5 && fd === d && prevS >= 0) {
        if (gdi === 1 && prevS !== 4) out.cov.collapseFallSameDay++;
        if (gdi === 0 && prevS === 4) out.cov.rebuildFallSameDay++;
      }
      if (fd === d && !ann) out.cov.unannouncedFalls++;
      const frozen = ann && !reporting;
      if (frozen && !frozenPrev) out.cov.freezes++;
      frozenPrev = frozen;
      if (ann) {
        wC[d] += has ? Math.max(1, cRaw, de) : 0; wD[d] += de; wA[d] += ac;
        if (reporting) wRep[d]++; else wNod[d]++;
        if (eo === OS.FALLEN) { wKf[d]++; if (!isPoint) wKfr[d]++; }
      }
      prevDown = dn; prevS = s;
    }
    if (ptr !== m) bad(`${key}: ${m - ptr} reports on days the record does not hold`);
  }
  // the world series: the sums over countries in index order (exact), humans W0 − Σcases, finite and ≥ 0; the
  // cumulative ones never fall (I2, I7); reported cases never below reported dead (I9)
  const series = [["cases", obs._wCases, wC], ["deaths", obs._wDeaths, wD], ["active", obs._wActive, wA], ["reporting", obs._wReporting, wRep],
    ["noData", obs._wNoData, wNod], ["knownFallen", obs._wKnownFallen, wKf], ["knownFallenRule", obs._wKnownFallenRule, wKfr]];
  let prev = -1;
  for (let d = first; d <= last; d++) {
    if (rec.kind[d] === 3) {
      for (const [name, X] of [...series, ["humans", obs._wHumans]]) {
        const want = prev >= 0 ? X[prev] : (name === "humans" ? w.W0 : 0);
        if (!Object.is(X[d], want)) { bad(`world.${name}[${d}] (jumped) ${X[d]}, not ${want}`); break; }
      }
      continue;
    }
    for (const [name, X, Y] of series) if (!Object.is(X[d], Y[d])) { bad(`world.${name}[${d}] ${X[d]}, the sum over countries ${Y[d]} (I7)`); break; }
    if (!Object.is(obs._wHumans[d], w.W0 - wC[d])) bad(`world.humans[${d}] ${obs._wHumans[d]}, not W0 − Σcases ${w.W0 - wC[d]} (I7)`);
    for (const [name, X] of [...series, ["humans", obs._wHumans]]) if (!(Number.isFinite(X[d]) && X[d] >= 0)) { bad(`world.${name}[${d}] ${X[d]} (I7)`); break; }
    if (prev >= 0 && (!(obs._wCases[d] >= obs._wCases[prev]) || !(obs._wDeaths[d] >= obs._wDeaths[prev]))) bad(`world cases or deaths fell on day ${d} (I2)`);
    if (!(obs._wCases[d] >= obs._wDeaths[d])) bad(`world.cases[${d}] ${obs._wCases[d]} < world.deaths[${d}] ${obs._wDeaths[d]} (I9)`);
    prev = d;
  }
  return out;
}

// ---------------------------------------------------------------- driver
export async function runIdentity({ runs = 40, metaSeed = 20261010, a, b, fixed = true, observer = null, hook = {}, log = null, onHook = null } = {}) {
  const t0 = performance.now();
  const stats = { runs: 0, scenarios: 0, calls: 0, days: 0, events: 0, flights: 0, deep: 0, headless: 0, staticCalls: 0, errorCalls: 0,
    types: new Set(), cov: Object.fromEntries(COV.map((k) => [k, 0])), ms: 0 };
  if (observer) { stats.obs = obsStats(); stats.observer = observer; stats.fogAdded = FOG_ADDED; }
  let diff = null;
  try {
    const E = await loadEngines({ a, b, observer, hook });
    stats.zdataHash = E.hash;
    compareStatic(E, stats);
    compareWorld(E, "after createWorld");
    compareErrors(E, stats);
    // package 9: the hook and the effective params.ownFigures on each side (simulations made after the error list's, so
    // the worlds' caches are compared "after createWorld" as before); onHook receives the line the CLI prints second
    stats.hook = E.hook;
    stats.effective = { ownFigures: [[E.A, E.wA], [E.B, E.wB]].map(([Z, w]) => Z.createSim(w, { ...E.A.DEFAULT_PARAMS, ...E.hook }, 1, { history: false }).params.ownFigures) };
    if (onHook) onHook(hookLine(stats));
    // package 11: no params carry `model` (A's DEFAULT_PARAMS, its presets, the hook); every call is checked (noModel)
    stats.model = [E.A.DEFAULT_PARAMS, ...E.A.PRESET_ORDER.map((id) => E.A.PRESETS[id].params), E.hook].filter((p) => hasOwn(p, "model")).length;
    if (stats.model) fail("static", "params.model", "absent", `present in ${stats.model} of A's DEFAULT_PARAMS, presets and the hook`);
    if (onHook) onHook(modelLine());
    if (fixed) runFixed(E, stats, log);
    for (let k = 0; k < runs; k++) {
      const scn = genScenario(E.A, E.wA, metaSeed, k);
      runScenario(E, scn, stats);
      stats.scenarios++;
      if (log && (k + 1) % 50 === 0) log(`scenarios: ${k + 1} of ${runs}`);
    }
    compareWorld(E, "after the runs");
  } catch (e) {
    if (!(e instanceof IdentityDiff)) throw e;
    diff = e.message;
  }
  stats.ms = performance.now() - t0;
  return { diff, stats };
}

// The model line (package 11): zombie params only.
export function modelLine() {
  return "identity: params.model: none (A's DEFAULT_PARAMS, its presets and the hook carry no model key; every createSim and runHeadless call is checked); ZSim members exempted: P11_ADDED [" + P11_ADDED.join(", ") + "]";
}
// The hook line: the hook (JSON, or "none") and each side's effective params.ownFigures ("undefined" when the engine has none).
export function hookLine(stats) {
  const h = stats.hook && Object.keys(stats.hook).length ? JSON.stringify(stats.hook) : "none";
  const [ea, eb] = stats.effective ? stats.effective.ownFigures : [undefined, undefined];
  return `identity: hook ${h}; effective params.ownFigures: A ${ea}, B ${eb}`;
}

export const EMITTED_TYPES = () => {
  const src = readFileSync(resolve(ROOT, "src/sim.js"), "utf8");
  return [...new Set([...src.matchAll(/_emit\("([A-Za-z]+)"/g)].map((m) => m[1]))].sort();
};

export function summary({ diff, stats }, { runs, metaSeed }) {
  const lines = [];
  lines.push(diff ? `IDENTITY: DIFFERENT\n  first difference: ${diff}` : "IDENTITY: identical");
  lines.push(`  meta-seed ${metaSeed}; F${stats.runs - stats.scenarios ? "" : " (skipped)"} + ${stats.scenarios} of ${runs} generated scenarios; ${(stats.ms / 1000).toFixed(1)} s`);
  lines.push(`  runs ${stats.runs} (pairs of simulations, clones included), calls ${stats.calls}, days stepped ${stats.days}, events compared ${stats.events}, flight records compared ${stats.flights}, deep checks ${stats.deep}, runHeadless ${stats.headless}, static calls ${stats.staticCalls}, error calls ${stats.errorCalls}`);
  lines.push(`  coverage: ${Object.entries(stats.cov).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  const all = EMITTED_TYPES(), seen = [...stats.types].sort();
  lines.push(`  event types seen ${seen.length} of ${all.length}: ${seen.join(", ")}`);
  const missing = all.filter((t) => !stats.types.has(t));
  if (missing.length) lines.push(`  event types NOT seen: ${missing.join(", ")}`);
  lines.push(`  restructured fields (observable 7 exceptions): ${Object.keys(RESTRUCTURED).length ? Object.keys(RESTRUCTURED).join(", ") : "none"}`);
  if (stats.obs) {
    const o = stats.obs;
    lines.push(`  observer ${stats.observer} on every B simulation and clone (ZDATA checked against tools/baseline-v7/zdata.json; both sides one day per call): ` +
      `observers ${o.observers} (late ${o.late}), samples ${o.samples} (re-samples ${o.resamples}), observer exceptions ${o.exceptions}`);
    lines.push(`  OBSERVER INVARIANTS (I1–I5, I7, I8, I9): ${o.violations ? `${o.violations} VIOLATIONS; first: ${o.first.join(" || ")}` : "0 violations"} over ${o.daysChecked} observer-days`);
    lines.push(`  observer coverage: ${Object.entries(o.cov).map(([k, v]) => `${k} ${v}`).join(", ")}`);
    lines.push(`  FOG_ADDED: zsim [${FOG_ADDED.zsim.join(", ")}], world [${FOG_ADDED.world.join(", ")}], sim [${FOG_ADDED.sim.join(", ")}]`);
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------- CLI
// V8 (SPEC Appendix A24): the suite runs under --no-maglev-escape-analysis. Without it, the V8 of Node v24.14.0
// (13.6.233.17-node.41) can rewrite a `hideout` event that tools/baseline-v6/sim.js (A) has already emitted: when
// Maglev code of `_stepOne` bails out between creating a new event's {hidden, share} literal and storing `hidden`, the
// object it rematerialises can share its number boxes with an earlier event's data, which the new values then
// overwrite (docs/v8-maglev-fault.md). Under heavy parallel
// load P5-1 failed about 3 times in 54, always on A's side; probes of A alone: 9 of 420 runs affected without the flag,
// 0 of 420 with it. The flag changes no comparison. NODE_OPTIONS refuses it, so a run without it re-executes itself
// with it on the command line (the acceptance runs get it too), P5-1 passes it, and every other test keeps V8's
// defaults. The first line printed states the flags in effect; P5-1 checks it.
export const V8_FLAG = "--no-maglev-escape-analysis";
if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  if (!process.execArgv.includes(V8_FLAG)) {
    if (process.env.ZED_IDENTITY_REEXEC) throw new Error(`identity: re-executed with ${V8_FLAG}, but process.execArgv lacks it`);
    const { spawnSync } = await import("node:child_process");
    const argv = [...process.execArgv, V8_FLAG, process.argv[1], ...process.argv.slice(2)];
    if (!process.argv.includes("--quiet")) console.error(`# identity: re-executing under ${V8_FLAG}: ${process.execPath} ${argv.join(" ")}`);
    const r = spawnSync(process.execPath, argv, { stdio: "inherit", env: { ...process.env, ZED_IDENTITY_REEXEC: "1" } });
    if (r.error) throw r.error;
    if (r.signal) console.error(`# identity: the re-executed run ended by ${r.signal}`);
    process.exit(r.status === null ? 1 : r.status);
  }
  console.log(`identity: running under ${V8_FLAG} (process.execArgv ${JSON.stringify(process.execArgv)}; node ${process.version}, V8 ${process.versions.v8})`);
  const args = process.argv.slice(2);
  const opt = (name, def) => { const k = args.indexOf(name); return k >= 0 ? args[k + 1] : def; };
  const runs = +opt("--runs", 600), metaSeed = +opt("--meta-seed", 1), observer = opt("--observer", null);
  // --hook name=value (repeatable): the value is JSON (false, true, numbers, strings in double quotes)
  const hook = {};
  for (let k = 0; k < args.length; k++) {
    if (args[k] !== "--hook") continue;
    const m = /^([A-Za-z_$][\w$]*)=(.+)$/.exec(args[k + 1] || "");
    let v;
    try { if (!m) throw new Error("not name=value"); v = JSON.parse(m[2]); }
    catch (e) { console.error(`identity: --hook ${args[k + 1]}: ${e.message} (expected name=value, the value in JSON, e.g. ownFigures=false)`); process.exit(2); }
    hook[m[1]] = v;
  }
  // observer mode compares against an engine named on purpose: the default A (v6) stays P5-1's
  if (observer && !opt("--a")) { console.error("identity: --observer needs an explicit --a (e.g. --a tools/baseline-v7/sim.js)"); process.exit(2); }
  const res = await runIdentity({ runs, metaSeed, a: opt("--a"), b: opt("--b"), fixed: !args.includes("--no-fixed"), observer, hook,
    log: args.includes("--quiet") ? null : (m) => console.error(`# ${m}`), onHook: (line) => console.log(line) });
  console.log(summary(res, { runs, metaSeed }));
  if (args.includes("--json")) console.log(JSON.stringify({ ...res, stats: { ...res.stats, types: [...res.stats.types].sort() } }));
  process.exitCode = res.diff || (res.stats.obs && (res.stats.obs.violations || res.stats.obs.exceptions)) ? 1 : 0;
}
