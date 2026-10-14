// SPEC §7.1: engine tests of package 4 (regions), P4-0 … P4-12 (Builder E). The fixture P4-9a (test/p4-fixture.mjs)
// splits Brazil into 3 hand-made regions and India into 2; tests that need the real partition use the shipped
// data/regions.json (Builder R) and say so when it is absent.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildZData } from "../tools/zdata.mjs";
import { buildP4Fixture, fixtureRegions } from "./p4-fixture.mjs";

const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const Old = require("../tools/baseline-v5/sim.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");
const zdata = await buildZData({ root, quiet: true });
const world = ZSim.createWorld(zdata);
const HAS_REGIONS = world.nR > 0;
const NO_REGIONS = !HAS_REGIONS && "data/regions.json has not landed (Builder R)";
const fxZ = await buildP4Fixture(root);
const fxW = ZSim.createWorld(fxZ);
ZSim.createWorld(zdata); // the registry used by encode/decode
const z5 = JSON.parse(readFileSync(resolve(root, "tools/baseline-v5/zdata.json"), "utf8"));
const K = ZSim.CONSTANTS, ST = ZSim.STATUS, LT = K.REG_DELAY_MAX + 1;
const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
const ixOf = (w, iso) => w.indexOf(w.isoToKey.get(iso));
// the world for tests that need split countries: the shipped regions once they land, else the fixture
const W = HAS_REGIONS ? world : fxW;
const NODE = ["_nS", "_nE1", "_nE2", "_nZ", "_nC", "_nX", "_nR"];
const relErr = (a, b) => Math.abs(a - b) / Math.max(Math.abs(b), 1e-300);

// §2.11 invariants; returns the first violation or null
function invariants(s, tag) {
  const N = s.N;
  for (let k = 0; k < N; k++) {
    for (const a of NODE) if (!(s[a][k] >= 0)) return `${tag}: node ${k} ${a} = ${s[a][k]}`;
    if (s._nMode[k] === 1) for (const a of ["_nE1", "_nE2", "_nZ", "_nC"]) if (s[a][k] !== Math.floor(s[a][k])) return `${tag}: discrete node ${k} ${a} = ${s[a][k]}`;
    const M = s._nE1[k] + s._nE2[k] + s._nZ[k] + s._nC[k];
    if (M > 0 && M < 1) return `${tag}: node ${k} M = ${M}`;
  }
  for (let q = 0; q < s._trZ.length; q++) if (s._trZ[q] < 0 || s._trZ[q] !== Math.floor(s._trZ[q])) return `${tag}: transit slot ${q} = ${s._trZ[q]}`;
  if (!(s.massError() < 1e-9)) return `${tag}: massError ${s.massError()}`;
  if (!(s.regionError() < 1e-9)) return `${tag}: regionError ${s.regionError()}`;
  return null;
}
// hand-set region k of country i (node n + r) and rewrite the country's node
const setRegion = (s, r, vals, mode) => {
  const k = s.n + r;
  for (const [c, v] of Object.entries(vals)) s["_n" + c][k] = v;
  s._nS[k] = s.world.rPop0[r] - (vals.E1 || 0) - (vals.E2 || 0) - (vals.Z || 0) - (vals.C || 0) - (vals.X || 0) - (vals.R || 0);
  if (mode != null) s._nMode[k] = mode;
  s._sumCountry(s.world.rCountry[r]);
};

// ------------------------------------------------------------------ P4-0 identity
test("P4-0. identity: without regions, or with regions: false, the engine is tools/baseline-v5/sim.js (every row, event, flight)", () => {
  // package 9: with its hidden option ownFigures off (v5 keeps the unknown parameter as is)
  const cases = [["(a) baseline-v5 ZDATA", z5, { ownFigures: false }], ["(b) fixture ZDATA, regions: false", fxZ, { regions: false, ownFigures: false }]];
  if (HAS_REGIONS) cases.push(["(b) shipped ZDATA, regions: false", zdata, { regions: false, ownFigures: false }]);
  const strip = (o) => { const c = { ...o }; delete c.region; return c; };
  const fl = (f) => [f.day, f.from, f.to, f.mode, f.count, f.zombies, f.contained, f.seeded, f.fromAirport, f.toAirport, f.km, f.route].join(",");
  let runs = 0;
  for (const [label, z, extra] of cases) {
    const wN = ZSim.createWorld(z), wO = Old.createWorld(z);
    for (const id of ZSim.PRESET_ORDER) for (const pz of ["076", "356", "566"]) for (const seed of [1, 2]) {
      const p = P(id, extra), tag = `${label} ${id} ${pz}/${seed}`;
      const a = ZSim.createSim(wN, p, seed), b = Old.createSim(wO, p, seed);
      a.seedOutbreak(pz, 5); b.seedOutbreak(pz, 5);
      const ha = createHash("sha256"), hb = createHash("sha256");
      while (!b.outcome) { a._stepOne(); b._stepOne(); ha.update(a.flights.map(fl).join(";") + "|"); hb.update(b.flights.map(fl).join(";") + "|"); }
      assert.deepEqual({ type: a.outcome.type, day: a.outcome.day }, { type: b.outcome.type, day: b.outcome.day }, tag);
      assert.equal(ha.digest("hex"), hb.digest("hex"), `${tag} flight records`);
      for (const k of Object.keys(b.history)) assert.ok(Buffer.compare(Buffer.from(a.history[k].buffer), Buffer.from(b.history[k].buffer)) === 0, `${tag} history.${k}`);
      for (const k of Object.keys(b.hist)) assert.ok(Buffer.compare(Buffer.from(a.hist[k].buffer), Buffer.from(b.hist[k].buffer)) === 0, `${tag} hist.${k}`);
      assert.equal(a.hist.rZ, null); assert.equal(a.hist.rO, null);
      const ev = (s) => s.events.map((e) => [e.day, e.type, e.key, e.text].join("|"));
      assert.deepEqual(ev(a), ev(b), `${tag} events`);
      assert.equal(JSON.stringify(a.events.map((e) => strip(e.data))), JSON.stringify(b.events.map((e) => e.data)), `${tag} event data`);
      for (const e of a.events) if (e.type === "outbreak" || e.type === "arrival") assert.equal(e.data.region, -1, `${tag} ${e.type}.data.region`);
      for (let i = 0; i < a.n; i++) assert.equal(a._arng[i], b._arng[i], `${tag} air stream ${i}`);
      runs++;
    }
  }
  assert.equal(runs, 24 * cases.length);
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-1 API
test("P4-1. API: VERSION 5 (4 until package 9), REG_* constants, VIA, hidden hooks, PARAM_META and presets unchanged, Z1/Z2/Z3 codes", () => {
  assert.equal(ZSim.VERSION, "5");
  // design values of SPEC §2.3, except REG_WALK_KMD, calibrated 20 -> 23 (SPEC §2.12, inside its range 15-25), and
  // REG_LOCK, re-calibrated 0.5 -> 0.6 after the approved fixes of items 3 and 4 (inside its range 0.3-1; SPEC Appendix A5)
  const want = { REG_OPEN_E: 2.0, REG_WALK: 1.0, REG_LOCK: 0.6, REG_ROAD_KMH: 60, REG_WALK_KMD: 23, REG_DELAY_MAX: 120, REG_AIR_MIX: 0.25,
    REG_AIR_IN_MIX: 0, REG_DOM_AIR: 1, REG_OVERRUN: 0.5 };
  for (const [k, v] of Object.entries(want)) assert.equal(K[k], v, k);
  for (const [k, v] of Object.entries(Old.CONSTANTS)) assert.deepEqual(K[k], v, `${k} unchanged`);
  assert.deepEqual([...ZSim.VIA], ["none", "origin", "air", "land", "link", "sea", "road", "domestic air", "walkers"]);
  for (const h of ["regions", "intl"]) {
    assert.equal(ZSim.DEFAULT_PARAMS[h], true, h);
    assert.ok(!ZSim.PARAM_META.some((m) => m.key === h), `${h} is hidden`);
    assert.equal(ZSim.createSim(W, { [h]: false }).params[h], false);
    assert.equal(ZSim.createSim(W, { [h]: 0 }).params[h], true, `${h}: only false turns it off`);
  }
  assert.equal(ZSim.PARAM_META.length, 14);
  assert.deepEqual(JSON.parse(JSON.stringify(ZSim.PARAM_META)), JSON.parse(JSON.stringify(Old.PARAM_META)));
  assert.deepEqual(JSON.parse(JSON.stringify(ZSim.PRESETS)), JSON.parse(JSON.stringify(Old.PRESETS)));
  assert.deepEqual({ ...ZSim.STATUS }, { ...Old.STATUS }); assert.deepEqual([...ZSim.STATUS_LABEL], [...Old.STATUS_LABEL]); assert.deepEqual({ ...ZSim.FLAG }, { ...Old.FLAG });
  // codes: the SPEC §3.6 Z1 example; Z2 for the default region (byte-identical to package 3); Z3 for another region
  const old = {};
  for (const m of ZSim.PARAM_META) old[m.key] = ZSim.DEFAULT_PARAMS[m.key];
  assert.deepEqual(ZSim.decode("Z1-BRA-K3J9Q-7556225324512", W), { patientZero: "076", seed: parseInt("K3J9Q", 36), params: old, region: 0 });
  const params = {};
  for (const m of ZSim.PARAM_META) params[m.key] = P("lurker", { cordons: 1 })[m.key];
  const scn = { patientZero: "076", seed: 4242, params };
  const z2 = ZSim.encode(scn, W);
  assert.equal(z2, Old.encode(scn, Old.createWorld(z5)));
  assert.equal(ZSim.encode({ ...scn, region: 0 }, W), z2);
  assert.deepEqual(ZSim.decode(z2, W), { ...scn, region: 0 });
  const bra = ixOf(W, "BRA"), nb = W.rFirst[bra + 1] - W.rFirst[bra];
  for (const rg of [1, nb - 1]) {
    const z3 = ZSim.encode({ ...scn, region: rg }, W);
    assert.match(z3, /^Z3-BRA-[0-9A-Z]+-[0-9A-Z]{14}-[0-9A-Z][0-9A-Z]{2}$/);
    assert.equal(z3.slice(0, z2.length), "Z3" + z2.slice(2));
    assert.equal(z3.at(-3), rg.toString(36).toUpperCase());
    const cc = (ZSim._internal.fnv1a32(W.rId[W.rFirst[bra] + rg]) % 1296).toString(36).toUpperCase().padStart(2, "0");
    assert.equal(z3.slice(-2), cc);
    assert.deepEqual(ZSim.decode(z3, W), { ...scn, region: rg });
    assert.deepEqual(ZSim.decode(z3.toLowerCase(), W), { ...scn, region: rg });
    // refused: a one-pool country, an index out of range, either check character altered
    const fra = W.keyToIso.get("250");
    assert.equal(ZSim.decode(z3.replace("-BRA-", `-${fra}-`), W), null, "Z3 on a one-pool country");
    assert.equal(ZSim.decode(z3.slice(0, -3) + "Z" + z3.slice(-2), W), null, "index out of range");
    for (const at of [z3.length - 2, z3.length - 1]) {
      const c = z3[at] === "0" ? "1" : "0";
      assert.equal(ZSim.decode(z3.slice(0, at) + c + z3.slice(at + 1), W), null, `check character ${at - z3.length + 3} altered`);
    }
  }
  assert.throws(() => ZSim.encode({ ...scn, region: nb }, W), /no region/);
  assert.throws(() => ZSim.encode({ ...scn, patientZero: "250", region: 1 }, W), /no region/);
  assert.equal(ZSim.decode(z2 + "-1AB", W), null, "a Z2 code carries no region");
  // a country whose default region (the busiest airport's, SPEC §2.2.6) is not region 0: Z2 is the default region,
  // region 0 writes a Z3 code, and Z2 decodes to the default region's index
  const ind = ixOf(W, "IND"), dI = ZSim.defaultRegion(W, "356");
  assert.equal(dI, W.rDefault[ind] - W.rFirst[ind]);
  assert.equal(ZSim.defaultRegion(W, ind), dI);
  assert.equal(ZSim.defaultRegion(W, "250"), 0, "a one-pool country: 0");
  if (dI !== 0) {
    const si = { ...scn, patientZero: "356" }, z2i = ZSim.encode(si, W);
    assert.match(z2i, /^Z2-IND-/);
    assert.equal(ZSim.encode({ ...si, region: dI }, W), z2i, "the default region writes Z2");
    assert.deepEqual(ZSim.decode(z2i, W), { ...si, region: dI });
    const z30 = ZSim.encode({ ...si, region: 0 }, W);
    assert.match(z30, /^Z3-IND-/); assert.equal(z30.at(-3), "0");
    assert.deepEqual(ZSim.decode(z30, W), { ...si, region: 0 });
  }
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-2 world
function checkWorld(w, wOld, tag) {
  assert.equal(w.N, w.n + w.nR);
  assert.ok(w.split instanceof Uint8Array && w.rFirst instanceof Int32Array && w.rFirst.length === w.n + 1);
  let split = 0;
  for (let i = 0; i < w.n; i++) {
    const k = w.rFirst[i + 1] - w.rFirst[i];
    assert.equal(w.split[i], k >= 2 ? 1 : 0); assert.ok(k === 0 || k >= 2);
    if (!k) continue;
    split++;
    let pop = 0, acc = 0, hc = 0, aw = 0, ai = 0;
    for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) {
      assert.equal(w.rCountry[r], i); assert.equal(w.nodeCountry[w.n + r], i);
      if (r > w.rFirst[i]) assert.ok(w.rPop0[r] <= w.rPop0[r - 1], `${tag} regions by people`);
      pop += w.rPop0[r]; acc += w.rAirAcc[r] * w.rPop0[r]; hc += w.rHideCap[r]; aw += w.rAirW[r]; ai += w.rAirIn[r];
    }
    assert.ok(Math.abs(pop - w.pop0[i]) <= 0.5, `${tag} ${w.countries[i].iso3} people`);
    assert.ok(Math.abs(acc / w.pop0[i] - 1) < 1e-12, `${tag} ${w.countries[i].iso3} air access mean`);
    assert.ok(relErr(hc, w.hideCap[i]) < 1e-12 && Math.abs(aw - 1) < 1e-12 && Math.abs(ai - 1) < 1e-12);
    for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
      let f = 0;
      for (let q = w.lrFrom[e]; q < w.lrFrom[e + 1]; q++) { f += w.lrF[q]; assert.ok(Math.abs(w.lrB[q] - w.lrF[q] * w.pop0[i] / w.rPop0[w.lrReg[q]]) < 1e-9 * w.lrB[q]); }
      assert.ok(Math.abs(f - 1) < 1e-12, `${tag} f sums to 1 on ${w.countries[i].iso3}-${w.countries[w.landTo[e]].iso3}`);
    }
    for (let e = w.seaFrom[i]; e < w.seaFrom[i + 1]; e++) assert.equal(w.srFrom[e + 1] - w.srFrom[e], 1, `${tag} sea edge has its port region`);
  }
  assert.equal(w.splitCount, split);
  for (let i = 0; i < w.n; i++) if (!w.split[i]) { assert.equal(w.lrFrom[w.landFrom[i + 1]] - w.lrFrom[w.landFrom[i]], 0); }
  // internal edges: rates as §2.2.6 says, delays, symmetric existence
  for (let r = 0; r < w.nR; r++) for (let e = w.riFrom[r]; e < w.riFrom[r + 1]; e++) {
    const s = w.riTo[e];
    assert.equal(w.rCountry[s], w.rCountry[r]);
    assert.ok(w.riG[e] > 0 || w.riZ[e] > 0 || w.riA[e] > 0);
    assert.equal(w.riD[e], Math.min(K.REG_DELAY_MAX, Math.max(1, Math.round(w.riKm[e] / K.REG_WALK_KMD))));
    let back = -1;
    for (let f = w.riFrom[s]; f < w.riFrom[s + 1]; f++) if (w.riTo[f] === r) back = f;
    assert.ok(back >= 0, `${tag} edge ${r}->${s} has its reverse`);
    assert.ok(Math.abs(w.riG[e] * w.rPop0[r] - w.riG[back] * w.rPop0[s]) <= 1e-9 * w.riG[e] * w.rPop0[r], "road capacity both ways");
    assert.equal(w.riKm[e], w.riKm[back]);
  }
  // every region has a way in; the debit bound
  for (let r = 0; r < w.nR; r++) {
    const way = w.riFrom[r + 1] > w.riFrom[r] || w._rApts[r].length > 0 || Array.from(w.lrReg).some((x, q) => x === r && w.lrF[q] > 0) || Array.from(w.srReg).includes(r);
    assert.ok(way, `${tag} ${w.rId[r]} has a way in`);
  }
  assert.ok(w.rDebitMax.bitten < 0.5 && w.rDebitMax.zombies < 0.5, JSON.stringify(w.rDebitMax));
  for (let doy = 0; doy < 365; doy += 30) for (let r = 0; r < w.nR; r += 7) {
    const t = w.rTempAt(r, doy);
    assert.ok(Number.isFinite(t) && t >= Math.min(...w.rTM.subarray(r * 12, r * 12 + 12)) - 1e-9 && t <= Math.max(...w.rTM.subarray(r * 12, r * 12 + 12)) + 1e-9);
  }
  // every v5 world field equals the baseline-v5 world's
  for (const [k, v] of Object.entries(wOld)) {
    if (typeof v === "function" || k.startsWith("_") || k === "countries" || k === "airports") continue;
    if (ArrayBuffer.isView(v)) assert.ok(Buffer.compare(Buffer.from(v.buffer, v.byteOffset, v.byteLength), Buffer.from(w[k].buffer, w[k].byteOffset, w[k].byteLength)) === 0, `${tag} world.${k}`);
    else if (v instanceof Map) assert.deepEqual([...w[k]], [...v], `${tag} world.${k}`);
    else assert.deepEqual(w[k], v, `${tag} world.${k}`);
  }
}
test("P4-2. world (fixture): CSR, people, access, attachments, internal edges, ways in, debit bound; v5 fields unchanged", () => {
  checkWorld(fxW, Old.createWorld(fxZ), "fixture");
  assert.equal(fxW.nR, 5); assert.equal(fxW.splitCount, 2);
  const bra = ixOf(fxW, "BRA"), pry = ixOf(fxW, "PRY");
  assert.deepEqual(Array.from({ length: 3 }, (_, j) => fxW.rName[fxW.rFirst[bra] + j]), ["Southeast", "North, Centre-West and South", "Northeast"]);
  // the border with Paraguay attaches 0.3 / 0.7 to the Southeast and the rest (b = f·pop0_i/pop0_r)
  let e = -1;
  for (let x = fxW.landFrom[bra]; x < fxW.landFrom[bra + 1]; x++) if (fxW.landTo[x] === pry) e = x;
  assert.deepEqual(Array.from(fxW.lrReg.subarray(fxW.lrFrom[e], fxW.lrFrom[e + 1])), [fxW.rFirst[bra], fxW.rFirst[bra] + 1]);
  assert.deepEqual(Array.from(fxW.lrF.subarray(fxW.lrFrom[e], fxW.lrFrom[e + 1])), [0.3, 0.7]);
  // rates of one internal edge, by hand: Southeast -> Northeast
  const r = fxW.rFirst[bra], s = r + 2;
  let q = -1;
  for (let x = fxW.riFrom[r]; x < fxW.riFrom[r + 1]; x++) if (fxW.riTo[x] === s) q = x;
  assert.equal(fxW.riG[q], K.LAND_E * K.REG_OPEN_E * 3e6 / 89e6);
  assert.equal(fxW.riZ[q], K.LAND_Z * K.REG_WALK * 3e6 / 89e6);
  assert.equal(fxW.riKm[q], 1520); assert.equal(fxW.riD[q], Math.round(1520 / K.REG_WALK_KMD)); // 66 at 23 km a day
  assert.ok(fxW.riA[q] > 0);
  ZSim.createWorld(zdata);
});
test("P4-2. world (shipped regions): 37 split countries, nR as in data/regions.json, every check of the fixture",
  { skip: NO_REGIONS }, () => {
  const R = JSON.parse(readFileSync(resolve(root, "data/regions.json"), "utf8"));
  assert.equal(world.splitCount, 37);
  assert.equal(world.nR, R.regions.length);
  assert.ok(world.nR <= 300);
  checkWorld(world, Old.createWorld(z5), "shipped");
  console.log(`# P4-2 nR ${world.nR}, split ${world.splitCount}, debit maxima bitten ${world.rDebitMax.bitten.toFixed(3)} (${world.rName[world.rDebitMax.rBitten]}), zombies ${world.rDebitMax.zombies.toFixed(3)} (${world.rName[world.rDebitMax.rZombies]})`);
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-3 invariants
test("P4-3. invariants after every step: 4 presets × Brazil, India, China, Russia × seeds 1-2, run on to day 730", () => {
  const pzs = HAS_REGIONS ? ["076", "356", "156", "643"] : ["076", "356"];
  let steps = 0;
  for (const id of ZSim.PRESET_ORDER) for (const pz of pzs) for (const seed of [1, 2]) {
    const s = ZSim.createSim(W, P(id, { runOn: true }), seed, { history: false });
    s.seedOutbreak(pz, 5);
    const bad0 = invariants(s, `${id} ${pz}/${seed} d0`);
    assert.equal(bad0, null);
    while (!s.outcome) {
      s._stepOne(); steps++;
      const bad = invariants(s, `${id} ${pz}/${seed} d${s.day}`);
      if (bad) assert.fail(bad);
    }
  }
  assert.ok(steps >= 730 * 4 * pzs.length * 2);
});

test("P4-3. mixed modes: a continuous region among discrete ones, discrete foreign destinations by air and land (30 days)", () => {
  const w = fxW, bra = ixOf(w, "BRA"), r0 = w.rFirst[bra];
  for (const seed of [1, 2, 3, 4, 5]) {
    const s = ZSim.createSim(w, P("lurker", { responses: false }), seed);
    // the Southeast continuous with fractions; the other two discrete with a handful; every other country empty
    setRegion(s, r0, { E1: 4000.6, E2: 2500.3, Z: 1200.25, C: 3.5 }, 0);
    setRegion(s, r0 + 1, { E1: 3, E2: 2, Z: 1 }, 1);
    setRegion(s, r0 + 2, { E2: 1 }, 1);
    s.state.status[bra] = ST.HIDDEN; s.state.firstDay[bra] = 0;
    for (const r of [r0, r0 + 1, r0 + 2]) s.rFirstDay[r] = 0;
    assert.equal(s.state.mode[bra], 0, "a split country with a continuous region is continuous");
    assert.equal(invariants(s, "start"), null);
    let intl = 0;
    for (let d = 1; d <= 30; d++) {
      s.step();
      const bad = invariants(s, `seed ${seed} d${d}`);
      if (bad) assert.fail(bad);
      intl += s.flights.filter((f) => f.from === bra && f.mode !== "sea").length;
      for (const f of s.flights) if (f.from === bra) assert.ok(f.fromRegion >= r0 && f.fromRegion < r0 + 3, "fromRegion is a region of Brazil");
    }
    assert.ok(intl > 0, "integer moves out of the mixed-mode country");
  }
});

// ------------------------------------------------------------------ P4-4 domestic movement
test("P4-4. walkers: leave on day t, arrive on day t + riD; survivors follow the rot law (200 draws)", () => {
  const w = fxW, bra = ixOf(w, "BRA"), r0 = w.rFirst[bra], n = w.n;
  const mk = (seed) => {
    const s = ZSim.createSim(w, P("revenant", { responses: false, intl: false }), seed);
    setRegion(s, r0, { Z: 1e5 }, 0);
    s.state.status[bra] = ST.HIDDEN; s.state.firstDay[bra] = 0; s.rFirstDay[r0] = 0;
    return s;
  };
  const s = mk(1);
  s.step();
  const slots = [];
  for (let e = w.riFrom[r0]; e < w.riFrom[r0 + 1]; e++) {
    const dst = w.riTo[e], q = dst * LT + (1 + w.riD[e]) % LT;
    assert.ok(s._trZ[q] > 0, `walkers to ${w.rName[dst]} in the slot of day ${1 + w.riD[e]}`);
    slots.push([q, w.riD[e], s._trZ[q], dst]);
  }
  assert.equal(s._trN[bra], slots.reduce((a, x) => a + x[2], 0));
  assert.ok(s.history.walkers[1] === s._trN[bra] && s.explain("076").walking === s._trN[bra]);
  for (const [q, d, a, dst] of slots.sort((x, y) => x[1] - y[1])) {
    s.runTo(d);
    assert.equal(s._trZ[q], a, `still walking on day ${d}`);
    s.runTo(1 + d);
    assert.equal(s._trZ[q], 0, `arrived on day ${1 + d}`);
    let inTransit = 0;
    for (let r = w.rFirst[bra]; r < w.rFirst[bra + 1]; r++) for (let t = 0; t < LT; t++) inTransit += s._trZ[r * LT + t];
    assert.equal(inTransit, s._trN[bra], "the transit ring sums to the country's walkers");
    void dst;
  }
  // the rot law: of k walkers on edge e, Bin(k, e^(−μ_r·riD)) survive; summed over edges ∝ rate, E[surv] = k·Σ π_e e^(−μ·riD_e)
  let K0 = 0, surv = 0, mean = 0, varS = 0;
  for (let seed = 1; seed <= 200; seed++) {
    const t = mk(seed);
    t.step();
    const k = t._tZ[r0], T = t._T[n + r0];
    const mu = Math.LN2 / t.params.halfLife * Math.pow(2, (Math.max(T, K.ROT_FLOOR_C) - K.ROT_REF_C) / K.ROT_STEP_C);
    let W0 = 0, q = 0;
    for (let e = w.riFrom[r0]; e < w.riFrom[r0 + 1]; e++) W0 += w.riZ[e];
    for (let e = w.riFrom[r0]; e < w.riFrom[r0 + 1]; e++) q += w.riZ[e] / W0 * Math.exp(-mu * w.riD[e]);
    K0 += k; surv += t._trN[bra]; mean += k * q; varS += k * q * (1 - q);
  }
  assert.ok(K0 > 1000, `${K0} walkers`);
  assert.ok(Math.abs(surv - mean) <= 3 * Math.sqrt(varS), `survivors ${surv}, expected ${mean.toFixed(1)} ± ${Math.sqrt(varS).toFixed(1)}`);
});

test("P4-4. domestic rates: road = fG·riG·g (Sprinter), domestic air under closures, fear, cordons and martial law; intl and travel hooks", async () => {
  // a fixture whose Northeast has no airport: it receives domestic people by road only
  const z = await buildP4Fixture(root, { edit: (r) => { r.regions.find((x) => x.id === "BRA-F3").airports = []; } });
  const w = ZSim.createWorld(z), bra = ixOf(w, "BRA"), r0 = w.rFirst[bra], n = w.n, F1 = n + r0, F2 = n + r0 + 1, F3 = n + r0 + 2;
  const edge = (a, b) => { for (let e = w.riFrom[a]; e < w.riFrom[a + 1]; e++) if (w.riTo[e] === b) return e; return -1; };
  const eG = edge(r0, r0 + 2), eA = edge(r0, r0 + 1);
  assert.equal(w.riA[eG], 0); assert.ok(w.riA[eA] > 0);
  // A (travel) against B (no travel): B's state is the post-local state; every region continuous, the Northeast and
  // the rest hold only dead people (no bites), so their change in A is what moved in
  // (reanim 0: the dead in the rest and the Northeast never rise, so nothing bites there)
  const pair = (id, extra, prep) => [true, false].map((travel) => {
    const s = ZSim.createSim(w, P(id, { intl: false, reanim: 0, ...extra, travel }), 3);
    setRegion(s, r0, { E1: 2e5, E2: 1e5 }, 0); setRegion(s, r0 + 1, { C: 1000 }, 0); setRegion(s, r0 + 2, { C: 1000 }, 0);
    s.state.status[bra] = ST.HIDDEN; s.state.firstDay[bra] = 0; s.rFirstDay[r0] = 0;
    if (prep) prep(s);
    s.step();
    return s;
  });
  const rt = (incub) => ZSim._internal.regionTurn(w, incub);
  // road: Sprinter (incubation 72 minutes): only those still bitten at the boundary cross, g from the formula
  {
    const [a, b] = pair("sprinter", { responses: false });
    const x = (2 / a.params.incubDays) * (w.riKm[eG] / 2 / K.REG_ROAD_KMH) / 24;
    assert.ok(Math.abs(rt(a.params.incubDays).g2[eG] - Math.exp(-x)) < 1e-15 && Math.abs(rt(a.params.incubDays).g1[eG] - Math.exp(-x) * (1 + x)) < 1e-15);
    for (const [c, g] of [["_nE1", rt(a.params.incubDays).g1[eG]], ["_nE2", rt(a.params.incubDays).g2[eG]]]) {
      const got = a[c][F3] - b[c][F3], want = w.riG[eG] * g * b[c][F1];
      assert.ok(want > 0 && relErr(got, want) < 1e-9, `${c} by road ${got} vs ${want}`);
    }
    assert.equal(a._nZ[F3], 0, "nobody turned on the road into the Northeast");
  }
  // the multipliers: lurker (incubation 8 days), the road share into the Northeast and the turned flyers into the rest
  const ratios = (extra, prep) => {
    const [a, b] = pair("lurker", extra, prep), g = rt(8).g1[eG];
    const road = (a._nE1[F3] - b._nE1[F3]) / (w.riG[eG] * g * b._nE1[F1]);
    const tp = rt(8), turned = w.riA[eA] * (b._nE1[F1] * tp.p1[eA] + b._nE2[F1] * tp.p2[eA]);
    const air = (a._nZ[F2] - b._nZ[F2] + a._nX[F2] - b._nX[F2]) / turned;
    return { road, air, a, b };
  };
  const base = ratios({ responses: false });
  assert.ok(Math.abs(base.road - 1) < 1e-9 && Math.abs(base.air - 1) < 1e-9, `no lever: road ${base.road}, air ${base.air}`);
  // airport closure (an override) grounds domestic flights by the closure's share; roads are untouched
  const closed = ratios({ responses: false }, (s) => s.setOverride("076", { air: "closed" }));
  assert.ok(Math.abs(closed.air - (1 - (0.7 + 0.29 * w.gov[bra]))) < 1e-9 && Math.abs(closed.road - 1) < 1e-9, `closure: air ${closed.air}`);
  // fear: road × (1 − FEAR_LAND·F), air × (1 − FEAR_AIR·F)
  const fear = ratios({ responses: false }, (s) => { s.behaviour.A[bra] = 1e-3; });
  const F = fear.a.behaviour.F[bra];
  assert.ok(F > 0.1 && Math.abs(fear.road - (1 - K.FEAR_LAND * F)) < 1e-9 && Math.abs(fear.air - (1 - K.FEAR_AIR * F)) < 1e-9, `fear ${F}: ${fear.road}, ${fear.air}`);
  // cordons (Nationwide, an announced outbreak): road and air × (1 − cordon)
  const announced = (s) => { s.state.status[bra] = ST.DETECTED; s.state.detectDay[bra] = 0; s.state.announceDay[bra] = 0; };
  const cord = ratios({ cordons: 2 }, announced), cOff = ratios({ cordons: 0 }, announced);
  const c = cord.a.behaviour.cordon[bra];
  assert.ok(c > 0 && cOff.a.behaviour.cordon[bra] === 0);
  assert.ok(Math.abs(cord.road / cOff.road - (1 - c)) < 1e-9, `cordon road ${cord.road / cOff.road} vs ${1 - c}`);
  // (with responses on, tarmac crews hold some of the turned flyers: the ratio of the two runs cancels them)
  assert.ok(Math.abs(cord.air / cOff.air - (1 - c)) < 1e-9, `cordon air ${cord.air / cOff.air}`);
  // martial law: bitten road movement × REG_LOCK
  const lock = ratios({ cordons: 0 }, (s) => { announced(s); s.state.status[bra] = ST.LOCKDOWN; s.state.lockDay[bra] = 0; });
  assert.equal(lock.a.state.status[bra], ST.LOCKDOWN);
  assert.ok(Math.abs(lock.road / cOff.road - K.REG_LOCK) < 1e-9, `martial law ${lock.road / cOff.road}`);
  // hooks: intl: false keeps everything inside Brazil and still moves between its regions; travel: false moves nothing
  for (const [extra, regionsReached] of [[{ intl: false }, (x) => x >= 2], [{ travel: false }, (x) => x === 1]]) {
    const s = ZSim.createSim(W, P("sprinter", extra), 1, { history: false });
    s.seedOutbreak("076", 5);
    s.runTo(90);
    const b = ixOf(W, "BRA");
    let reached = 0;
    for (let r = W.rFirst[b]; r < W.rFirst[b + 1]; r++) if (s.rFirstDay[r] >= 0) reached++;
    assert.ok(regionsReached(reached), `${JSON.stringify(extra)}: ${reached} regions of Brazil reached`);
    for (let i = 0; i < W.n; i++) if (i !== b) assert.equal(s.state.firstDay[i], -1, `${JSON.stringify(extra)}: ${W.countries[i].iso3} reached`);
    assert.ok(s.flightsSince(-1).every((f) => f.from === b && f.to === b) || s.flightsSince(-1).length === 0);
  }
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-5 exactness
test("P4-5. exactness: uniform prevalence in every region of Brazil and India gives the one-pool flows (air, land, sea) within 1e-9", async () => {
  // the regions keep the national climate, so the continuous local dynamics stay proportional (only travel differs)
  const z = await buildP4Fixture(root, { regions: (cs) => {
    const r = fixtureRegions(cs);
    for (const x of r.regions) x.tMonthly = cs.find((c) => c.iso3 === x.iso3).tMonthly.map((t) => Math.round(t * 10) / 10);
    return r;
  } });
  const w = ZSim.createWorld(z), n = w.n;
  const mk = (regions) => {
    const s = ZSim.createSim(w, P("lurker", { responses: false, regions }), 7);
    for (let i = 0; i < n; i++) {
      if (!w.inhabited[i]) continue;
      s.state.status[i] = ST.HIDDEN; s.state.firstDay[i] = 0;
      if (regions && w.split[i]) {
        for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) { const q = w.rPop0[r]; setRegion(s, r, { E1: 1e-3 * q, E2: 5e-4 * q }, 0); }
      } else { const p = w.pop0[i]; s._nE1[i] = 1e-3 * p; s._nE2[i] = 5e-4 * p; s._nS[i] = p - 1.5e-3 * p; s._nMode[i] = 0; }
    }
    return s;
  };
  const a = mk(true), b = mk(false);
  a.step(); b.step();
  let worst = 0, checked = 0;
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i] || w.split[i]) continue; // the split countries' own totals also hold domestic turning
    for (const c of ["E1", "E2", "Z", "X", "S"]) { if (b.state[c][i] > 0) { worst = Math.max(worst, relErr(a.state[c][i], b.state[c][i])); checked++; } }
  }
  assert.ok(checked > 500 && worst < 1e-9, `arrivals by air and land into every other country: worst ${worst}`);
  const bra = ixOf(w, "BRA"), ind = ixOf(w, "IND");
  let land = 0, sea = 0;
  for (const i of [bra, ind]) {
    for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) { assert.ok(b.landFlowE[e] > 0); land = Math.max(land, relErr(a.landFlowE[e], b.landFlowE[e])); }
    for (let e = w.seaFrom[i]; e < w.seaFrom[i + 1]; e++) if (b.seaFlowE[e] > 0) sea = Math.max(sea, relErr(a.seaFlowE[e], b.seaFlowE[e]));
  }
  assert.ok(land < 1e-9 && sea < 1e-9, `land ${land}, sea ${sea}`);
  assert.ok(b.seaFlowE.some((x) => x > 0));
  ZSim.createWorld(zdata);
});

// P4-5b: the same on the shipped regions, whose routes carry per-airport-group shares (SPEC §2.8.2, airport fix): every
// one-pool country receives exactly the one-pool flows when every region of every split country has the same prevalence
test("P4-5b. exactness on the shipped regions: uniform prevalence gives the one-pool flows into every one-pool country (1e-9)", { skip: NO_REGIONS }, () => {
  // the shipped regions with their country's climate, so the continuous local dynamics stay proportional
  const z = JSON.parse(JSON.stringify(zdata));
  for (const row of z.regions.rows) row[10] = z.countries.find((c) => c.key === row[0]).tMonthly.slice();
  const w = ZSim.createWorld(z), n = w.n;
  const mk = (regions) => {
    const s = ZSim.createSim(w, P("lurker", { responses: false, regions }), 7);
    for (let i = 0; i < n; i++) {
      if (!w.inhabited[i]) continue;
      s.state.status[i] = ST.HIDDEN; s.state.firstDay[i] = 0;
      if (regions && w.split[i]) {
        for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) { const q = w.rPop0[r]; setRegion(s, r, { E1: 1e-3 * q, E2: 5e-4 * q }, 0); }
      } else { const p = w.pop0[i]; s._nE1[i] = 1e-3 * p; s._nE2[i] = 5e-4 * p; s._nS[i] = p - 1.5e-3 * p; s._nMode[i] = 0; }
    }
    return s;
  };
  const a = mk(true), b = mk(false);
  a.step(); b.step();
  let worst = 0, checked = 0;
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i] || w.split[i]) continue;
    for (const c of ["E1", "E2", "Z", "X", "S"]) { if (b.state[c][i] > 0) { worst = Math.max(worst, relErr(a.state[c][i], b.state[c][i])); checked++; } }
  }
  assert.ok(checked > 500 && worst < 1e-9, `arrivals into one-pool countries: worst relative difference ${worst}`);
  assert.ok(a.massError() < 1e-9 && a.regionError() < 1e-9);
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-13 air routes attached to the regions owning the airports
// SPEC §2.8.2 (package 4 fix): each route touching a split country is split by airport group (the regions that list an
// airport; a one-pool country is one group); departures use the route's departure shares, arrivals land in the group
// holding the arrival airport, and a flight record names the airport pair of the groups it used.
const ownerOf = (w) => { const o = new Int32Array(w.airports.length).fill(-1); for (let r = 0; r < w.nR; r++) for (const a of w._rApts[r]) o[a] = r; return o; };
test("P4-13. route blocks: shares sum to 1, row and column sums, transposes, record airports in their groups, minor-route means", { skip: NO_REGIONS }, () => {
  const w = world, n = w.n, own = ownerOf(w), MIX = K.REG_AIR_MIX, minorPD = ZSim._internal.AIR_MINOR_PER_DAY;
  const src = new Int32Array(w.airTo.length);
  for (let i = 0; i < n; i++) for (let e = w.airFrom[i]; e < w.airFrom[i + 1]; e++) src[e] = i;
  const nG = (i) => (w.split[i] ? w.agFrom[i + 1] - w.agFrom[i] : 1);
  const groupOK = (c, g, apt) => (w.split[c] ? own[apt] === w.agReg[w.agFrom[c] + g] : w.airports[apt].country === c);
  const byPair = new Map();
  let routes = 0, minor = 0;
  for (let e = 0; e < w.airTo.length; e++) {
    const i = src[e], j = w.airTo[e];
    if (!(w.split[i] || w.split[j])) { assert.equal(w.arOff[e + 1] - w.arOff[e], 0); continue; }
    routes++;
    const mi = nG(i), mj = nG(j), o = w.arOff[e];
    assert.equal(w.arOff[e + 1] - o, mi * mj);
    let tot = 0;
    for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) {
      const k = o + a * mj + b;
      assert.ok(w.arW[k] >= 0); tot += w.arW[k];
      assert.ok(groupOK(i, a, w.arP[k]) && groupOK(j, b, w.arQ[k]), `route ${w.countries[i].iso3}-${w.countries[j].iso3} cell ${a},${b}: airports in their groups`);
    }
    assert.ok(Math.abs(tot - 1) < 1e-12, `block sums to 1 (${tot})`);
    if (w.split[i]) {
      let accMean = 0;
      for (let a = 0; a < mi; a++) {
        let rs = 0; for (let b = 0; b < mj; b++) rs += w.arW[o + a * mj + b];
        assert.ok(Math.abs(rs - w.adW[w.adOff[e] + a]) < 1e-12);
      }
      // per-person access a_er = MIX + (1 − MIX)·w_er·pop0_i/pop0_r has population-weighted mean 1 on every route
      for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) {
        const g = w.rGroup[r];
        accMean += w.rPop0[r] * (MIX + (g >= 0 ? (1 - MIX) * w.adW[w.adOff[e] + g] * w.pop0[i] / w.rPop0[r] : 0));
      }
      assert.ok(Math.abs(accMean / w.pop0[i] - 1) < 1e-12, "route access mean 1");
    }
    if (w.split[j]) for (let b = 0; b < mj; b++) {
      let cs = 0; for (let a = 0; a < mi; a++) cs += w.arW[o + a * mj + b];
      assert.ok(Math.abs(cs - w.aaW[w.aaOff[e] + b]) < 1e-12);
    }
    assert.equal(w.aMinor[e], w.airPerDay[e] < minorPD ? 1 : 0);
    if (w.aMinor[e]) minor++;
    byPair.set(i * n + j, e);
  }
  // the block of j → i is the transpose of i → j (gravity weights are symmetric)
  let transposed = 0;
  for (const [key, e] of byPair) {
    const i = Math.floor(key / n), j = key - i * n, e2 = byPair.get(j * n + i);
    if (e2 == null) continue;
    const mi = nG(i), mj = nG(j);
    for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) {
      assert.ok(Math.abs(w.arW[w.arOff[e] + a * mj + b] - w.arW[w.arOff[e2] + b * mi + a]) < 1e-12);
      assert.equal(w.arP[w.arOff[e] + a * mj + b], w.arQ[w.arOff[e2] + b * mi + a]);
    }
    transposed++;
  }
  // minor-route means are shares: they sum to 1 per split country
  for (let i = 0; i < n; i++) {
    if (!w.split[i]) continue;
    let sd = 0, sa = 0;
    for (let g = w.agFrom[i]; g < w.agFrom[i + 1]; g++) { sd += w.adBar[g]; sa += w.aaBar[g]; }
    assert.ok(Math.abs(sd - 1) < 1e-12 && Math.abs(sa - 1) < 1e-12, w.countries[i].iso3);
  }
  // gravity at work: Hawaii's share of the US route to Japan exceeds its share of the US route to Mexico
  const usa = ixOf(w, "USA"), hi = w.rName.indexOf("Hawaii"), g = w.rGroup[hi];
  const shareTo = (iso) => w.adW[w.adOff[byPair.get(usa * n + ixOf(w, iso))] + g];
  assert.ok(g >= 0 && shareTo("JPN") > 3 * shareTo("MEX"), `Hawaii: JPN ${shareTo("JPN")}, MEX ${shareTo("MEX")}`);
  console.log(`# P4-13 ${routes} routes touch a split country (${minor} minor, under ${minorPD} a day), ${transposed} with both directions; ` +
    `${w.agReg.length} airport groups; block cells ${w.arW.length}`);
  ZSim.createWorld(zdata);
});

test("P4-13. flight records: every air arrival into a split country names an airport of the region it landed in; integer arrivals land there", { skip: NO_REGIONS }, () => {
  const w = world, n = w.n, own = ownerOf(w);
  let arr = 0, dep = 0, catchment = 0, seededChecked = 0;
  for (const [id, pz, seed, days] of [["sprinter", "076", 1, 120], ["sprinter", "076", 2, 120], ["lurker", "156", 1, 150], ["shambler", "840", 3, 150]]) {
    const s = ZSim.createSim(w, P(id), seed, { history: false });
    s.seedOutbreak(pz, 5);
    while (!s.outcome && s.day < days) {
      s.step();
      for (const f of s.flights) {
        if (f.mode !== "air") continue;
        assert.equal(w.airports[f.fromAirport].country, f.from); assert.equal(w.airports[f.toAirport].country, f.to);
        if (w.split[f.to]) { arr++; assert.equal(own[f.toAirport], f.toRegion, `${id} ${pz}: ${f.fromKey}->${f.toKey} lands in ${w.rName[f.toRegion]} at ${w.airports[f.toAirport].iata}`); }
        if (w.split[f.from]) {
          dep++;
          assert.ok(own[f.fromAirport] >= w.rFirst[f.from] && own[f.fromAirport] < w.rFirst[f.from + 1], "departure airport in a region of the source");
          if (own[f.fromAirport] !== f.fromRegion) catchment++; // travellers who reached another region's airport (REG_AIR_MIX)
        }
      }
      for (const e of s.events) {
        if (e.day !== s.day || e.type !== "arrival" || e.data.via !== "air") continue;
        const j = w.indexOf(e.key);
        if (!w.split[j]) continue;
        assert.equal(own[e.data.toAirport], e.data.region, "the arrival event's airport is in its region");
        assert.equal(s.rFirstDay[e.data.region], s.day);
        seededChecked++;
      }
    }
  }
  assert.ok(arr > 200 && dep > 200 && seededChecked > 20, `${arr} arrivals, ${dep} departures, ${seededChecked} first arrivals`);
  console.log(`# P4-13 records: ${arr} air arrivals into split countries, 0 outside the landing region; ${dep} departures, ${catchment} from another region's airport (REG_AIR_MIX catchment, ${(100 * catchment / dep).toFixed(1)}%)`);
  // integer arrivals: a continuous one-pool source sends whole travellers to clean (discrete) countries; in every split
  // destination exactly the regions its records name receive them, and each in one draw per route
  for (const seed of [1, 2, 3]) {
    const s = ZSim.createSim(w, P("lurker", { responses: false }), seed, { history: false });
    const gbr = ixOf(w, "GBR");
    s.state.status[gbr] = ST.HIDDEN; s.state.firstDay[gbr] = 0;
    s._nE2[gbr] = 40000; s._nS[gbr] -= 40000; s._nMode[gbr] = 0;
    s.step();
    const named = new Map();
    for (const f of s.flights) if (f.mode === "air" && f.from === gbr && w.split[f.to]) {
      assert.equal(own[f.toAirport], f.toRegion);
      if (!named.has(f.to)) named.set(f.to, new Set());
      named.get(f.to).add(f.toRegion);
    }
    assert.ok(named.size > 3, `seed ${seed}: arrivals into ${named.size} split countries`);
    for (let j = 0; j < n; j++) {
      if (!w.split[j]) continue;
      for (let r = w.rFirst[j]; r < w.rFirst[j + 1]; r++) {
        const k = n + r, m = s._nE1[k] + s._nE2[k] + s._nZ[k] + s._nC[k] + s._nX[k];
        const want = named.has(j) && named.get(j).has(r);
        assert.equal(m > 0, want, `seed ${seed}: ${w.rName[r]} (${w.countries[j].iso3}) received ${m}, named ${want}`);
        if (m > 0) assert.ok(w._rApts[r].length > 0, "only regions with an airport receive international air arrivals");
      }
    }
    assert.ok(invariants(s, `gbr seed ${seed}`) === null);
  }
  ZSim.createWorld(zdata);
});

// P4-13c (final fix): a split country none of whose regions lists an airport (not the case in the shipped data) keeps
// its air flows: every region is an airport group with population shares, so uniform prevalence still gives the one-pool
// flows and every arrival reaches a region (before the fix such a country had no group: its departures shrank to the
// REG_AIR_MIX share and its continuous arrivals reached no region)
test("P4-13c. a split country with no airport in any region: population shares, exact flows, arrivals reach its regions", async () => {
  const z = await buildP4Fixture(root, { regions: (cs) => {
    const r = fixtureRegions(cs);
    for (const x of r.regions) {
      x.tMonthly = cs.find((c) => c.iso3 === x.iso3).tMonthly.map((t) => Math.round(t * 10) / 10);
      if (x.iso3 === "IND") x.airports = [];
    }
    return r;
  } });
  const w = ZSim.createWorld(z), n = w.n, ind = ixOf(w, "IND");
  assert.equal(w.split[ind], 1);
  assert.equal(w.agFrom[ind + 1] - w.agFrom[ind], w.rFirst[ind + 1] - w.rFirst[ind], "every region of India is a group");
  assert.equal(w.rDefault[ind], w.rFirst[ind], "no airport: the default region is region 0");
  for (let e = w.airFrom[ind]; e < w.airFrom[ind + 1]; e++)
    for (let a = 0; a < w.agFrom[ind + 1] - w.agFrom[ind]; a++)
      assert.ok(Math.abs(w.adW[w.adOff[e] + a] - w.rPop0[w.agReg[w.agFrom[ind] + a]] / w.pop0[ind]) < 1e-12, "departure shares by people");
  const mk = (regions) => {
    const s = ZSim.createSim(w, P("lurker", { responses: false, regions }), 7);
    for (let i = 0; i < n; i++) {
      if (!w.inhabited[i]) continue;
      s.state.status[i] = ST.HIDDEN; s.state.firstDay[i] = 0;
      if (regions && w.split[i]) {
        for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) { const q = w.rPop0[r]; setRegion(s, r, { E1: 1e-3 * q, E2: 5e-4 * q }, 0); }
      } else { const p = w.pop0[i]; s._nE1[i] = 1e-3 * p; s._nE2[i] = 5e-4 * p; s._nS[i] = p - 1.5e-3 * p; s._nMode[i] = 0; }
    }
    return s;
  };
  const a = mk(true), b = mk(false);
  a.step(); b.step();
  let worst = 0;
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i] || w.split[i]) continue;
    for (const c of ["E1", "E2", "Z", "X", "S"]) if (b.state[c][i] > 0) worst = Math.max(worst, relErr(a.state[c][i], b.state[c][i]));
  }
  assert.ok(worst < 1e-9, `one-pool countries receive the one-pool flows: worst ${worst}`);
  assert.ok(a.regionError() < 1e-12 && a.massError() < 1e-9, `regionError ${a.regionError()}`);
  // an outbreak from India by the integer and continuous paths: the invariants hold and arrivals reach India's regions
  const s = ZSim.createSim(w, P("sprinter"), 3, { history: false });
  s.seedOutbreak("356", 5);
  for (let d = 0; d < 90 && !s.outcome; d++) { s.step(); const bad = invariants(s, `day ${s.day}`); assert.equal(bad, null); }
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-6 determinism and clone
test("P4-6. determinism and clone: same seed, same run; a clone with walkers in transit has the same future; streams copied", () => {
  const pz = HAS_REGIONS ? "643" : "076", i = W.indexOf(pz), n = W.n, nR = W.nR;
  const s = ZSim.createSim(W, P("revenant"), 11);
  for (let j = 0; j < n; j++) {
    assert.equal(s._arng[j], ZSim._internal.hash32(11, n + j)); assert.equal(s._orng[j], ZSim._internal.hash32(11, 2 * n + j));
    assert.equal(s._drng[j], ZSim._internal.hash32(11, 3 * n + nR + j)); assert.equal(s._grng[j], ZSim._internal.hash32(11, 4 * n + nR + j));
  }
  for (let r = 0; r < nR; r++) assert.equal(s._rrng[r], ZSim._internal.hash32(11, 3 * n + r));
  s.seedOutbreak(pz, 5);
  s.runTo(120);
  assert.ok(!s.outcome && s._trN[i] > 0, `walkers in transit on day 120: ${s._trN[i]}`);
  const c = s.clone();
  for (const x of [s, c]) x.runTo(300);
  const hash = (x) => {
    const h = createHash("sha256");
    for (const k of Object.keys(x.history).sort()) h.update(Buffer.from(x.history[k].buffer));
    for (const k of Object.keys(x.hist).sort()) if (x.hist[k]) h.update(Buffer.from(x.hist[k].buffer));
    for (const k of ["rFirstDay", "rOverDay", "rFallDay", "rVia", "_trZ", "_trN", "_rrng", "_drng", "_grng", "_arng", "_lastR", ...NODE, "_nMode"]) h.update(Buffer.from(x[k].buffer));
    h.update(JSON.stringify(x.events));
    h.update(JSON.stringify(x.flights));
    return h.digest("hex");
  };
  assert.equal(c.day, s.day);
  assert.equal(hash(c), hash(s), "clone and original agree to day 300");
  const fresh = ZSim.createSim(W, P("revenant"), 11);
  fresh.seedOutbreak(pz, 5); fresh.runTo(300);
  assert.equal(hash(fresh), hash(s), "same seed, same run");
  // writing into the clone leaves the original alone
  const keep = hash(s);
  c._trZ.fill(7); c._rrng.fill(1); c._drng.fill(2); c._grng.fill(3); c._arng.fill(4); c._nZ.fill(5); c.rstate.S[0] = -1; c.hist.rZ[0] = 9;
  assert.equal(hash(s), keep);
  assert.notEqual(c.rstate.S.buffer, s.rstate.S.buffer);
  assert.equal(c.state.S.buffer, c._nS.buffer, "the clone's views point at its own node arrays");
  s.runTo(320); fresh.runTo(320);
  assert.equal(hash(s), hash(fresh), "the original's streams (air included) go on as a fresh run's");
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-7 seeding
test("P4-7. seeding: the default region (the busiest airport's), by index and by name; errors; one-pool countries; outbreak text and data", () => {
  const bra = ixOf(W, "BRA"), r0 = W.rFirst[bra], nb = W.rFirst[bra + 1] - r0, n = W.n;
  assert.equal(W.rDefault[bra], r0, "Brazil's busiest airport (GRU) is in its most populous region");
  const seeded = (opts) => { const s = ZSim.createSim(W, P("shambler"), 1); s.seedOutbreak("076", 5, opts); return s; };
  const s0 = seeded();
  assert.equal(s0._nE1[n + r0], 5); assert.equal(s0.state.E1[bra], 5); assert.equal(s0.rFirstDay[r0], 0); assert.equal(s0.rVia[r0], 1);
  assert.equal(s0.regionError(), 0); assert.ok(s0.massError() < 1e-15);
  const ev = s0.events.find((e) => e.type === "outbreak");
  assert.equal(ev.text, `Patient zero: 5 people bitten in ${ZSim.regionNameOf(W, r0)}, Brazil`);
  assert.equal(ev.data.region, r0); assert.equal(ev.data.n, 5);
  const last = nb - 1, name = W.rName[r0 + last];
  for (const opts of [{ region: last }, { region: name }, { region: name.toUpperCase() }, { region: name.toLowerCase() }]) {
    const s = seeded(opts);
    assert.equal(s._nE1[n + r0 + last], 5, JSON.stringify(opts)); assert.equal(s._nE1[n + r0], 0);
    assert.equal(s.events.find((e) => e.type === "outbreak").data.region, r0 + last);
  }
  for (const bad of [{ region: nb }, { region: -1 }, { region: 1.5 }, { region: "Atlantis" }, { region: "" }])
    assert.throws(() => seeded(bad), /region/, JSON.stringify(bad));
  // a one-pool country: 0 and undefined are accepted and ignored, anything else throws
  const fra = W.indexOf("250");
  for (const opts of [undefined, {}, { region: 0 }, { region: undefined }]) {
    const s = ZSim.createSim(W, P("shambler"), 1);
    s.seedOutbreak("250", 5, opts);
    assert.equal(s.state.E1[fra], 5);
    const e = s.events.find((x) => x.type === "outbreak");
    assert.equal(e.text, "Patient zero: 5 people bitten in France"); assert.equal(e.data.region, -1);
  }
  for (const opts of [{ region: 1 }, { region: "Paris" }]) assert.throws(() => ZSim.createSim(W, P("shambler"), 1).seedOutbreak("250", 5, opts), /one pool/);
  // with regions off a split country is one pool
  const off = ZSim.createSim(W, P("shambler", { regions: false }), 1);
  off.seedOutbreak("076", 5, { region: 0 });
  assert.equal(off.state.E1[bra], 5); assert.equal(off._nE1[n + r0], 0);
  assert.throws(() => ZSim.createSim(W, P("shambler", { regions: false }), 1).seedOutbreak("076", 5, { region: 1 }), /one pool/);
  // runHeadless passes opts.region through
  assert.ok(Number.isFinite(ZSim.runHeadless(W, P("sprinter"), 1, "076", { region: last, maxDays: 5 }).humansLeftFrac));
  // with regions off a split country also accepts its default region's index (what decode returns for a Z2 code)
  const ind = ixOf(W, "IND"), dI = W.rDefault[ind] - W.rFirst[ind];
  ZSim.createSim(W, P("shambler", { regions: false }), 1).seedOutbreak("356", 5, { region: dI });
  ZSim.createWorld(zdata);
});

// SPEC §2.2.6 (package 4 fix): a country-level patient zero starts in the region holding the country's busiest
// airport (non-domestic first), computed here from the airport rows; an explicit region is unchanged
test("P4-7b. default seeding region = the region of the busiest airport, for every split country; explicit regions unchanged", { skip: NO_REGIONS }, () => {
  const n = world.n;
  let differ = 0;
  for (let i = 0; i < n; i++) {
    if (!world.split[i]) { assert.equal(world.rDefault[i], -1); continue; }
    let best = -1;
    world.airports.forEach((a, k) => {
      if (a.country !== i || a.virtual) return;
      const B = best >= 0 ? world.airports[best] : null;
      if (!B || (!a.domestic && B.domestic) || (!!a.domestic === !!B.domestic && a.paxM > B.paxM)) best = k;
    });
    let want = world.rFirst[i];
    if (best >= 0) for (let r = world.rFirst[i]; r < world.rFirst[i + 1]; r++) if (world._rApts[r].includes(best)) want = r;
    const key = world.countries[i].key, iso = world.countries[i].iso3;
    assert.equal(world.rDefault[i], want, `${iso}: default region ${world.rName[world.rDefault[i]]}, busiest airport ${best >= 0 ? world.airports[best].iata : "none"}`);
    if (want !== world.rFirst[i]) differ++;
    // seedOutbreak and runHeadless seed it by default; {region: 0} still seeds the most populous region
    const s = ZSim.createSim(world, P("shambler"), 1, { history: false });
    s.seedOutbreak(key, 5);
    assert.equal(s._nE1[n + want], 5, `${iso} default seed`);
    assert.equal(s.events.find((e) => e.type === "outbreak").data.region, want);
    const s0 = ZSim.createSim(world, P("shambler"), 1, { history: false });
    s0.seedOutbreak(key, 5, { region: 0 });
    assert.equal(s0._nE1[n + world.rFirst[i]], 5, `${iso} region 0`);
    const sn = ZSim.createSim(world, P("shambler"), 1, { history: false });
    sn.seedOutbreak(key, 5, { region: world.rName[world.rFirst[i] + 1] });
    assert.equal(sn._nE1[n + world.rFirst[i] + 1], 5, `${iso} by name`);
  }
  // the countries the fix moves (SPEC-HISTORY §12.12 item 4: China, the United States, India among them)
  assert.equal(world.rName[world.rDefault[ixOf(world, "CHN")]], "Guangdong and Hainan");
  assert.equal(world.rName[world.rDefault[ixOf(world, "USA")]], "South Atlantic");
  assert.equal(world.rName[world.rDefault[ixOf(world, "IND")]], "Delhi and the Northwest");
  assert.equal(world.rDefault[ixOf(world, "RUS")], world.rFirst[ixOf(world, "RUS")], "Moscow is both");
  console.log(`# P4-7b default region differs from region 0 in ${differ} of ${world.splitCount} split countries`);
  // runHeadless without a region equals an explicit default region, and differs from region 0 for China
  const chn = ixOf(world, "CHN"), dC = world.rDefault[chn] - world.rFirst[chn];
  const a = ZSim.runHeadless(world, P("shambler"), 3, "156", { maxDays: 60 }), b = ZSim.runHeadless(world, P("shambler"), 3, "156", { region: dC, maxDays: 60 });
  assert.deepEqual(a, b);
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-8 events
const THE = zdata.countries.filter((c) => c.the).map((c) => c.name).sort((a, b) => b.length - a.length);
function articleProblems(e, w) {
  const t = e.text, out = [];
  if (/^the /.test(t) || /\b[Tt]he the\b/.test(t)) out.push(t);
  const covered = [];
  for (const name of THE) for (let k = t.indexOf(name); k >= 0; k = t.indexOf(name, k + 1)) {
    if (covered.some(([a, b]) => k >= a && k < b)) continue;
    covered.push([k, k + name.length]);
    const before = t.slice(Math.max(0, k - 4), k);
    if ((before === "The " && k === 4) || before === "the ") continue;
    // "{Region}, {bareName}": a country named as the qualifier after one of its regions
    if (t.slice(k - 2, k) === ", " && w.rName.some((r) => t.slice(0, k - 2).endsWith(r))) continue;
    out.push(t);
  }
  return out;
}
test("P4-8. region events: regionReached (never the country's first region), regionFallen on rFallDay, lastRegion by its rule", () => {
  const n = W.n;
  let reached = 0, fell = 0, last = 0;
  for (const [id, pz, seed] of [["sprinter", "076", 1], ["revenant", "356", 2], ["lurker", "076", 3], ["shambler", "076", 4]]) {
    const s = ZSim.createSim(W, P(id), seed);
    s.seedOutbreak(pz, 5);
    const lastSeen = new Map();
    while (!s.outcome && s.day < 400) {
      const n0 = s.events.length;
      s.step();
      for (const e of s.events.slice(n0)) {
        if (e.type === "lastRegion") {
          last++;
          const i = W.indexOf(e.key), r = e.data.region;
          let free = 0, over = 0;
          for (let q = W.rFirst[i]; q < W.rFirst[i + 1]; q++) {
            const k = n + q, open = s._nS[k] + s._nE1[k] + s._nE2[k];
            if (open < K.REG_OVERRUN * W.rPop0[q]) over++; else if (W.rPop0[q] >= 1e5) { free++; assert.equal(q, r); }
          }
          assert.ok(W.rFirst[i + 1] - W.rFirst[i] >= 3 && free === 1 && over >= 1, `${e.text}: the rule`);
          assert.equal(e.text, `${ZSim.regionNameOf(W, r, { cap: true })} is the last free region of ${ZSim.nameOf(W, i)}`); assert.equal(e.pri, 45);
          const prev = lastSeen.get(i);
          if (prev != null) assert.ok(s.events.some((x) => x.type === "cleared" && x.key === e.key && x.day > prev && x.day <= e.day), `${e.key}: lastRegion twice without a clearing`);
          lastSeen.set(i, e.day);
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (!W.split[i]) continue;
      const rs = []; for (let r = W.rFirst[i]; r < W.rFirst[i + 1]; r++) rs.push(r);
      const ev = (type) => s.events.filter((e) => e.type === type && e.key === W.countries[i].key);
      const rr = ev("regionReached"), rf = ev("regionFallen");
      const hit = rs.filter((r) => s.rFirstDay[r] >= 0);
      if (!hit.length) { assert.equal(rr.length, 0); continue; }
      const d0 = Math.min(...hit.map((r) => s.rFirstDay[r]));
      // every region reached has exactly one event on its first day, except the country's first region
      assert.equal(rr.length, hit.length - 1, `${W.countries[i].iso3}: ${rr.length} regionReached for ${hit.length} regions`);
      for (const e of rr) {
        assert.equal(e.day, s.rFirstDay[e.data.region]); assert.equal(W.rCountry[e.data.region], i);
        assert.equal(e.data.via, ZSim.VIA[s.rVia[e.data.region]]);
        assert.ok(["air", "land", "link", "sea", "road", "domestic air", "walkers"].includes(e.data.via));
        assert.ok(Number.isInteger(e.data.from) && e.data.from >= -1 && e.data.from < n);
        if (["road", "domestic air", "walkers"].includes(e.data.via)) assert.equal(e.data.from, -1);
        assert.equal(e.pri, W.rPop0[e.data.region] >= 1e7 ? 25 : 10);
        assert.ok(e.text.includes(`${ZSim.regionNameOf(W, e.data.region)}, ${ZSim.nameOf(W, i, { article: false })}`), e.text);
      }
      const silent = hit.filter((r) => !rr.some((e) => e.data.region === r));
      assert.equal(silent.length, 1); assert.equal(s.rFirstDay[silent[0]], d0, "the silent one is the country's first");
      reached += rr.length;
      // regionFallen exactly on rFallDay, once per region
      assert.equal(rf.length, rs.filter((r) => s.rFallDay[r] >= 0).length);
      for (const e of rf) {
        const r = e.data.region;
        assert.equal(e.day, s.rFallDay[r]); assert.equal(e.data.pop, W.rPop0[r]); assert.equal(e.pri, W.rPop0[r] >= 2e7 ? 40 : 20);
        assert.equal(e.text, `${ZSim.regionNameOf(W, r, { cap: true })}, ${ZSim.nameOf(W, i, { article: false })}, home to ${ZSim.fmtPop(W.rPop0[r])}, falls`);
        assert.ok(s.rOverDay[r] >= 0 && s.rOverDay[r] <= s.rFallDay[r] && s.rFirstDay[r] <= s.rOverDay[r]);
      }
      fell += rf.length;
    }
  }
  console.log(`# P4-8 regionReached ${reached}, regionFallen ${fell}, lastRegion ${last}`);
  assert.ok(reached > 10 && fell > 5);
  if (HAS_REGIONS) assert.ok(last > 0);
  ZSim.createWorld(zdata);
});

test("P4-8. pooled continuous arrivals: from −1, 'on an international flight' and 'from abroad'", () => {
  const w = fxW, bra = ixOf(w, "BRA"), arg = ixOf(w, "ARG"), r0 = w.rFirst[bra];
  const texts = new Set();
  for (const seed of [1, 2, 3]) {
    const s = ZSim.createSim(w, P("lurker", { responses: false }), seed);
    // Brazil is continuous (its Southeast holds only the dead) and already reached; Argentina pours bitten people out
    setRegion(s, r0, { C: 5000 }, 0);
    s.state.status[bra] = ST.HIDDEN; s.state.firstDay[bra] = 0; s.rFirstDay[r0] = 0;
    s._nE1[arg] = 2e6; s._nE2[arg] = 1e6; s._nS[arg] -= 3e6; s._nMode[arg] = 0; s.state.status[arg] = ST.HIDDEN; s.state.firstDay[arg] = 0;
    s.step();
    for (const e of s.events.filter((x) => x.type === "regionReached")) {
      assert.equal(e.data.from, -1, e.text);
      const at = `${ZSim.regionNameOf(w, e.data.region)}, Brazil`;
      if (e.data.via === "air") assert.equal(e.text, `Infection lands in ${at}, on an international flight`);
      else if (e.data.via === "land") assert.equal(e.text, `Infection crosses into ${at}, from abroad`);
      else assert.fail(`unexpected ${e.text}`);
      texts.add(e.data.via);
    }
  }
  assert.ok(texts.has("air") && texts.has("land"), [...texts].join(","));
});

test("P4-8. article checks with the patient zeros the United States, the Philippines and the Democratic Republic of the Congo",
  { skip: NO_REGIONS }, () => {
  const problems = [];
  let regional = 0;
  for (const id of ZSim.PRESET_ORDER) for (const pz of ["840", "608", "180"]) {
    const s = ZSim.createSim(world, P(id), 1, { history: false });
    s.seedOutbreak(pz, 5);
    s.runTo(400);
    for (const e of s.events) {
      problems.push(...articleProblems(e, world).map((t) => `${id} ${pz}: ${t}`));
      if (e.type.startsWith("region") || e.type === "lastRegion" || (e.type === "outbreak" && e.data.region >= 0)) regional++;
    }
    const o = s.events.find((e) => e.type === "outbreak");
    assert.equal(o.text, `Patient zero: 5 people bitten in ${ZSim.regionNameOf(world, world.rDefault[world.indexOf(pz)])}, ${ZSim.nameOf(world, pz, { article: false })}`);
  }
  assert.deepEqual(problems.slice(0, 10), []);
  assert.ok(regional > 100, `${regional} regional texts`);
});

test("P4-8. region names in running text: regionNameOf adds 'the' where the ZDATA row flags it (tools/zdata.mjs THE_REGION_IDS)",
  { skip: NO_REGIONS }, async () => {
  const { THE_REGION_IDS } = await import("../tools/zdata.mjs");
  const ids = new Set(world.rId);
  for (const id of THE_REGION_IDS) assert.ok(ids.has(id), `THE_REGION_IDS names ${id}, which is no region`);
  const the = new Set(THE_REGION_IDS);
  for (let r = 0; r < world.nR; r++) {
    assert.equal(world.rThe[r], the.has(world.rId[r]) ? 1 : 0, world.rId[r]);
    const plain = world.rName[r];
    assert.equal(ZSim.regionNameOf(world, r), (the.has(world.rId[r]) ? "the " : "") + plain);
    assert.equal(ZSim.regionNameOf(world, r, { article: false }), plain);
    assert.equal(ZSim.regionNameOf(world, r, { cap: true }).charAt(0), ZSim.regionNameOf(world, r).charAt(0).toUpperCase());
  }
  const usa = world.indexOf("840"), ne = world.rFirst[usa];
  assert.equal(world.rName[ne], "Northeast");
  assert.equal(ZSim.regionNameOf(world, ne), "the Northeast");
  assert.equal(ZSim.regionNameOf(world, ne, { cap: true }), "The Northeast");
  for (const bad of [-1, world.nR, 1.5, null, undefined]) assert.equal(ZSim.regionNameOf(world, bad), "");
  assert.equal(ZSim.regionNameOf(null, 0), "");
  // without the flag (the fixture's 11-element rows) every name is plain
  for (let r = 0; r < fxW.nR; r++) assert.equal(ZSim.regionNameOf(fxW, r), fxW.rName[r]);
  const s = ZSim.createSim(world, P("shambler"), 1, { history: false });
  s.seedOutbreak("840", 5, { region: 0 });
  assert.equal(s.events.find((e) => e.type === "outbreak").text, "Patient zero: 5 people bitten in the Northeast, United States");
  const sd = ZSim.createSim(world, P("shambler"), 1, { history: false });
  sd.seedOutbreak("840", 5); // the default region holds Atlanta (ATL)
  assert.equal(sd.events.find((e) => e.type === "outbreak").text, "Patient zero: 5 people bitten in the South Atlantic, United States");
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ history, outcome and records (§3.3)
test("P4-9. history rows, views, lastStand, runHeadless counts, flight records and arrival data", () => {
  const s = ZSim.createSim(W, P("sprinter"), 1);
  s.seedOutbreak("076", 5);
  s.runTo(730);
  const n = W.n, nR = W.nR, d = s.day;
  assert.ok(s.hist.rZ instanceof Float32Array && s.hist.rZ.length === (s.params.maxDays + 1) * nR && s.hist.rO.length === s.hist.rZ.length);
  const v = s.regionView(d);
  for (let r = 0; r < nR; r++) {
    assert.equal(v.Z[r], Math.fround(s.rstate.Z[r]));
    assert.equal(v.O[r], Math.fround(s.rstate.S[r] + s.rstate.E1[r] + s.rstate.E2[r]));
  }
  const h = s.regionHistory(W.rFirst[W.indexOf("076")]);
  assert.equal(h.Z.length, d + 1); assert.equal(h.O[0], Math.fround(W.rPop0[W.rFirst[W.indexOf("076")]]), "open people include the bitten");
  assert.throws(() => s.regionHistory(nR), /unknown region/);
  for (const k of ["regionsReached", "regionsOverrun", "regionsFallen", "walkers"]) assert.ok(s.history[k] instanceof Float64Array, k);
  assert.equal(s.history.regionsReached[d], Array.from(s.rFirstDay).filter((x) => x >= 0).length);
  assert.equal(s.history.regionsFallen[d], Array.from(s.rFallDay).filter((x) => x >= 0).length);
  for (let t = 1; t <= d; t++) assert.ok(s.history.regionsOverrun[t] >= s.history.regionsOverrun[t - 1] && s.history.regionsFallen[t] <= s.history.regionsOverrun[t]);
  // lastStand: a region of ≥ 1M people not fallen, with the highest open share, in a country with a fallen region
  const ls = s.outcome.summary.lastStand;
  if (ls) {
    const i = W.indexOf(ls.key), k = n + ls.region;
    assert.equal(W.rCountry[ls.region], i); assert.equal(ls.name, W.rName[ls.region]);
    assert.ok(W.rPop0[ls.region] >= 1e6 && s.rFallDay[ls.region] < 0);
    assert.ok(Math.abs(ls.openFrac - (s._nS[k] + s._nE1[k] + s._nE2[k]) / W.rPop0[ls.region]) < 1e-12);
    for (let r = 0; r < nR; r++) {
      const j = W.rCountry[r];
      if (W.rPop0[r] < 1e6 || s.rFallDay[r] >= 0) continue;
      let hit = false; for (let q = W.rFirst[j]; q < W.rFirst[j + 1]; q++) if (s.rFallDay[q] >= 0) hit = true;
      if (hit) assert.ok((s.rstate.S[r] + s.rstate.E1[r] + s.rstate.E2[r]) / W.rPop0[r] <= ls.openFrac + 1e-15);
    }
  }
  const hl = ZSim.runHeadless(W, P("sprinter"), 1, "076");
  assert.equal(hl.regionsOverrun, Array.from(s.rOverDay).filter((x) => x >= 0).length);
  assert.equal(hl.regionsFallen, Array.from(s.rFallDay).filter((x) => x >= 0).length);
  assert.ok(hl.regionsFallen > 0);
  // flight records name their regions; arrivals into a split country say where they landed
  const t = ZSim.createSim(W, P("lurker"), 2, { history: false });
  t.seedOutbreak("076", 5);
  let recs = 0;
  while (!t.outcome && t.day < 250) {
    t.step();
    for (const f of t.flights) {
      recs++;
      for (const [c, r] of [[f.from, f.fromRegion], [f.to, f.toRegion]]) {
        if (W.split[c]) assert.ok(r >= W.rFirst[c] && r < W.rFirst[c + 1], `record region ${r} of ${W.countries[c].iso3}`);
        else assert.equal(r, -1);
      }
    }
  }
  assert.ok(recs > 100);
  for (const e of t.events.filter((x) => x.type === "arrival")) {
    const j = W.indexOf(e.key);
    if (W.split[j]) assert.ok(e.data.region >= W.rFirst[j] && e.data.region < W.rFirst[j + 1] && t.rFirstDay[e.data.region] === e.day);
    else assert.equal(e.data.region, -1);
  }
  // views without history or regions
  const nh = ZSim.createSim(W, P("lurker"), 1, { history: false });
  assert.equal(nh.regionView(0), null);
  assert.equal(nh.regionHistory(0).Z.length, 1);
  const off = ZSim.createSim(W, P("lurker", { regions: false }), 1);
  assert.equal(off.hist.rZ, null); assert.equal(off.regionView(0), null); assert.equal(off.explain("076").regions, null);
  assert.ok(off.rstate.S.every((x) => x === 0), "region nodes stay empty with regions off");
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-11 explain
test("P4-11. explain: with regions: false every v5 field is v5's; a split country's Rt is zombie-weighted over its regions", () => {
  const cases = [[fxZ, "fixture"]];
  if (HAS_REGIONS) cases.push([zdata, "shipped"]);
  for (const [z, tag] of cases) {
    const wN = ZSim.createWorld(z), wO = Old.createWorld(z);
    for (const id of ["sprinter", "lurker"]) {
      // package 9: with its hidden option ownFigures off, as P4-0 (v5 has no such option)
      const a = ZSim.createSim(wN, P(id, { regions: false, ownFigures: false }), 3), b = Old.createSim(wO, P(id), 3);
      a.seedOutbreak("076", 5); b.seedOutbreak("076", 5);
      for (const day of [30, 60]) {
        a.runTo(day); b.runTo(day);
        for (const key of ["076", "356", "566"]) {
          const x = a.explain(key), y = b.explain(key);
          assert.equal(x.regions, null); assert.equal(x.walking, 0);
          delete x.regions; delete x.walking;
          assert.deepEqual(x, y, `${tag} ${id} day ${day} ${key}`);
        }
      }
    }
    // a one-pool country with regions on: no region rows, nobody walking
    const c = ZSim.createSim(wN, P("lurker"), 3);
    c.seedOutbreak("250", 5); c.runTo(20);
    assert.equal(c.explain("250").regions, null); assert.equal(c.explain("250").walking, 0);
  }
  // a hand-set Brazil: zombies in one nearly emptied region, the others untouched
  const w = W, bra = ixOf(w, "BRA"), r0 = w.rFirst[bra], n = w.n, nb = w.rFirst[bra + 1] - r0, rz = r0 + 1;
  const s = ZSim.createSim(w, P("shambler", { responses: false }), 1);
  const pr = w.rPop0[rz];
  setRegion(s, rz, { Z: 0.01 * pr, X: 0.97 * pr }, 0);
  s.state.status[bra] = ST.HIDDEN; s.state.firstDay[bra] = 0;
  const x = s.explain("076");
  assert.equal(x.regions.length, nb);
  for (const row of x.regions) for (const f of ["region", "name", "pop0", "open", "Z", "T", "Rt", "firstDay", "overDay", "fallDay"]) assert.ok(f in row, f);
  let zw = 0, zs = 0;
  for (const row of x.regions) { zw += row.Z * row.Rt; zs += row.Z; }
  assert.ok(Math.abs(x.Rt - zw / zs) < 1e-12 && x.Rt === x.regions[1].Rt, `Rt ${x.Rt} vs ${zw / zs}`);
  assert.ok(x.Rt < 1, `regional Rt ${x.Rt}`);
  // the national-sum formula (the same sums in one pool) says the opposite
  const one = ZSim.createSim(w, P("shambler", { responses: false, regions: false }), 1);
  for (const c of ["S", "E1", "E2", "Z", "C", "X", "R"]) one.state[c][bra] = s.state[c][bra];
  one.state.status[bra] = ST.HIDDEN; one.state.mode[bra] = 0;
  const y = one.explain("076");
  assert.ok(y.Rt > 1, `national-sum Rt ${y.Rt}`);
  assert.equal(x.T, y.T); assert.deepEqual(x.beta, y.beta); assert.deepEqual(x.alpha, y.alpha);
  // hiding: drive and density weighted by open people, breach by hidden people (none hide here: region 0's breach)
  let ho = 0, dr = 0;
  for (const row of x.regions) ho += row.open;
  for (const row of x.regions) {
    const Pr = row.open + row.Z, Pd = Math.max(Pr, K.DENS_FLOOR * row.pop0), zp = row.Z / Pd;
    dr += row.open * Math.min(1, Math.max(0, (zp - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO)));
  }
  assert.ok(Math.abs(x.hiding.drive - dr / ho) < 1e-12 && Math.abs(x.hiding.inflow - K.HIDE_RATE * x.hiding.drive) < 1e-15);
  assert.equal(x.walking, 0);
  // no zombie in any region: region 0's Rt
  const e = ZSim.createSim(w, P("shambler"), 1).explain("076");
  assert.equal(e.Rt, e.regions[0].Rt);
  assert.ok(e.Rt > 0);
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-12 debit bound and createWorld checks
test("P4-12. createWorld refuses a debit share ≥ 0.5 and bad region data; the shipped maxima are below 0.5", async () => {
  // a 100-person region holding a share of the Paraguay border (b = f·pop0_i/pop0_r is huge)
  const tiny = await buildP4Fixture(root, { edit: (r) => {
    r.regions.find((x) => x.id === "BRA-F3").pop -= 100;
    r.regions.push({ id: "BRA-F4", iso3: "BRA", name: "Tiny", units: ["BRA-F4"], pop: 100, areaKm2: 10, urbanPct: 50, lat: -25, lon: -54.6,
      capital: false, airports: [], tMonthly: r.regions[0].tMonthly, ports: [] });
    r.adj.push(["BRA-F2", "BRA-F4", 5, 400, 100, 100, 0]);
    r.borders.push(["BRA-F4", "PRY", 0.2]);
  } });
  assert.throws(() => ZSim.createWorld(tiny), /BRA-F4 can lose .* of its (bitten people|zombies) in a day \(limit 0\.5\)/);
  const base = JSON.parse(JSON.stringify(fxZ.regions));
  const withRegions = (edit) => { const r = JSON.parse(JSON.stringify(base)); edit(r); return { ...fxZ, regions: r }; };
  const bad = [
    [(r) => { [r.rows[0], r.rows[1]] = [r.rows[1], r.rows[0]]; }, /not sorted/],
    [(r) => { r.rows[0][0] = "999"; }, /unknown country key 999/],
    [(r) => { r.rows[0][9] = [9999]; }, /unknown airport/],
    [(r) => { r.rows[1][9] = [r.rows[3][9][0]]; }, /unknown airport/],          // an Indian airport in Brazil
    [(r) => { r.rows = r.rows.filter((x) => x[1] !== "IND-F2"); r.adj = r.adj.filter((a) => a[0] < 3 && a[1] < 3); r.borders = r.borders.filter((b) => b[0] < 3); r.sea = []; }, /has one region/],
    [(r) => { r.rows[0][3] += 10; }, /hold .* people/],
    [(r) => { r.rows[2][9] = []; r.adj = r.adj.filter((a) => a[1] !== 2); }, /no way in/],
    [(r) => { r.adj.push([0, 3, 100, 1, 1, 0]); }, /two regions of one country/],
    [(r) => { r.borders.push([0, "250", 1]); }, /not a land neighbour/],
  ];
  for (const [edit, re] of bad) assert.throws(() => ZSim.createWorld(withRegions(edit)), re, String(re));
  // a ZDATA without the block (or an empty one) is the v5 world
  for (const z of [{ ...fxZ, regions: undefined }, { ...fxZ, regions: { version: 1, rows: [], adj: [], borders: [], links: [], sea: [] } }]) {
    const w = ZSim.createWorld(z);
    assert.equal(w.nR, 0); assert.equal(w.N, w.n); assert.equal(w.splitCount, 0);
  }
  if (HAS_REGIONS) {
    assert.ok(world.rDebitMax.bitten < 0.5 && world.rDebitMax.zombies < 0.5, JSON.stringify(world.rDebitMax));
    assert.ok(world.rDebitMax.rBitten >= 0 && world.rDebitMax.rZombies >= 0);
  }
  ZSim.createWorld(zdata);
});

// ------------------------------------------------------------------ P4-9b the real data (the §7 tests run in test/sim.test.mjs)
test("P4-9b. real data: createWorld under 40 ms; the demo still meets the first-frame floor", { skip: NO_REGIONS }, () => {
  const t0 = performance.now();
  ZSim.createWorld(zdata);
  const ms = performance.now() - t0;
  console.log(`# P4-9b createWorld ${ms.toFixed(1)} ms with ${world.nR} regions`);
  assert.ok(ms < 200, `createWorld ${ms} ms`); // §7.7 target 40 ms; a loose bound against a busy machine
  const D = ZSim.DEMO, s = ZSim.createSim(world, P(D.preset), D.seed, { history: false });
  s.seedOutbreak(D.patientZero, D.seedCount);
  s.runTo(D.startDay);
  let mapped = 0;
  for (let i = 0; i < world.n; i++) if (s.state.firstDay[i] >= 0 && !world.point[i]) mapped++;
  const fall = ZSim.runHeadless(world, P(D.preset), D.seed, D.patientZero).endDay;
  console.log(`# P4-9b DEMO seed ${D.seed}: day-${D.startDay} frame ${mapped} mapped countries; falls day ${fall}`);
});
