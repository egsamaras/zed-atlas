// Scans seeds for ZSim.DEMO (SPEC §3.1). Usage: node tools/pick-demo.mjs [maxSeed=500] [--show SEED[:DAY]]
// Hard criteria: at startDay (15..25) 8-16 mapped countries reached on >= 2 continents, >= 1 detected,
// >= 1 air arrival within the last 3 days; >= 6 `fallen` events by day 120; the run ends `fell`.
// Preferred (SPEC §3.1): the first frame shows air arrivals on >= 2 continents outside South America, and the
// run ends `fell` between days 100 and 130 (realism package 1; it was 100-160).
// Soft ranking: startDay close to 20, more continents and infected-flight arcs on the first frame,
// ~12 countries tinted, fall day close to 115 (the middle of the window).
// "Countries reached" counts mapped countries (SPEC §11.5.8): the point countries drawn as dots do not count, so a small
// country reached early neither helps nor breaks the frame. `node tools/pick-demo.mjs 3` scans seeds 1-3 only. Never
// reads a held-out reference (SPEC §11.2.1). Package 4 (SPEC §12.6.4): "region" means a sub-national region, so the frame
// counts continents (UN regions, the Americas split): `continents` is that count, `airContinentNames` the continents
// with an air arrival on the frame.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "./zdata.mjs";
const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");

export const FELL_WINDOW = [100, 130];
export const FELL_TARGET = 115;

// Continent of a country row: the UN region, with the Americas split at South America.
export const continentOf = (c) =>
  c.region === "Americas" ? (c.subregion === "South America" ? "South America" : "North America") : c.region;

// First-frame facts at the current day of `sim`.
function frameFacts(world, sim) {
  const d = sim.day, st = sim.state, continents = new Set(), airCont = new Set();
  let reached = 0, reachedAll = 0, detected = 0;
  for (let i = 0; i < sim.n; i++) {
    const c = world.countries[i];
    if (st.firstDay[i] >= 0) {
      reachedAll++; if (!(world.point && world.point[i])) reached++;
      continents.add(c.region);
      if (st.via[i] === 2 && continentOf(c) !== "South America") airCont.add(continentOf(c));
    }
    if (st.detectDay[i] >= 0) detected++;
  }
  const airArrivals = sim.events.filter((e) => e.type === "arrival" && e.data.via === "air" && e.day > d - 3).length;
  const arcList = sim.flightsSince(d - 3).filter((f) => f.mode === "air" && f.fromAirport >= 0 && f.toAirport >= 0);
  const arcCont = new Set(arcList.map((f) => continentOf(world.countries[f.to])).filter((c) => c !== "South America"));
  const ok = reached >= 8 && reached <= 16 && continents.size >= 2 && detected >= 1 && airArrivals >= 1;
  return { startDay: d, ok, reached, reachedAll, continents: continents.size, detected, airArrivals, arcs: arcList.length,
    airContinents: airCont.size, arcContinents: arcCont.size, airContinentNames: [...airCont].sort(), dispatches: sim.events.length };
}

// Metrics of the first frame for every candidate startDay (15..25) from one run.
export function demoMetrics(world, seed, { patientZero = "076", preset = "sprinter", seedCount = 5 } = {}) {
  const params = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[preset].params };
  const sim = ZSim.createSim(world, params, seed, { history: false });
  sim.seedOutbreak(patientZero, seedCount);
  const days = [];
  for (let d = 15; d <= 25; d++) {
    sim.runTo(d);
    if (sim.day !== d) break;
    days.push(frameFacts(world, sim));
  }
  sim.runTo(120);
  const fallen120 = sim.events.filter((e) => e.type === "fallen" && e.day <= 120).length;
  sim.runTo(sim.params.maxDays);
  const o = sim.outcome;
  const runOk = fallen120 >= 6 && !!o && o.type === "fell";
  const inWindow = runOk && o.day >= FELL_WINDOW[0] && o.day <= FELL_WINDOW[1];
  return { seed, days, fallen120, outcome: o && o.type, endDay: o && o.day, runOk, inWindow };
}

export function checkDemo(world, demo) {
  const m = demoMetrics(world, demo.seed, demo);
  const d = m.days.find((x) => x.startDay === demo.startDay);
  return { ok: !!(d && d.ok && m.runOk), preferred: !!(d && d.ok && m.inWindow && d.airContinents >= 2), ...m, frame: d };
}

// What the first frame of (seed, startDay) shows: countries reached with how, arcs and the dispatches so far.
export function describeFrame(world, seed, startDay, { patientZero = "076", preset = "sprinter", seedCount = 5 } = {}) {
  const sim = ZSim.createSim(world, { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[preset].params }, seed, { history: false });
  sim.seedOutbreak(patientZero, seedCount);
  sim.runTo(startDay);
  const st = sim.state, reached = [];
  for (let i = 0; i < sim.n; i++) if (st.firstDay[i] >= 0)
    reached.push({ name: world.countries[i].name, continent: continentOf(world.countries[i]), day: st.firstDay[i], via: ZSim.VIA[st.via[i]],
      from: st.source[i] >= 0 ? world.countries[st.source[i]].name : null, detected: st.detectDay[i] >= 0 });
  reached.sort((a, b) => a.day - b.day);
  const arcs = sim.flightsSince(startDay - 3).filter((f) => f.mode === "air" && f.fromAirport >= 0 && f.toAirport >= 0)
    .map((f) => `${f.day} ${world.countries[f.from].iso3}->${world.countries[f.to].iso3} x${Math.round(f.count)}`);
  return { facts: frameFacts(world, sim), reached, arcs, events: sim.events.map((e) => `D${e.day} ${e.text}`) };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const world = ZSim.createWorld(await buildZData({ root, quiet: true }));
  const args = process.argv.slice(2);
  const si = args.indexOf("--show");
  if (si >= 0) {
    const [seed, day] = String(args[si + 1] || "").split(":").map(Number);
    const D = { ...ZSim.DEMO, seed: seed || ZSim.DEMO.seed, startDay: day || ZSim.DEMO.startDay };
    const c = checkDemo(world, D);
    console.log(`seed ${D.seed} startDay ${D.startDay}: SPEC §3.1 ${c.ok ? "ok" : "FAILS"}, preferred ${c.preferred}, ` +
      `ends ${c.outcome} on day ${c.endDay}, ${c.fallen120} fallen by day 120`);
    console.log(JSON.stringify(describeFrame(world, D.seed, D.startDay, D), null, 1));
    process.exit(0);
  }
  const maxSeed = +(args.find((a) => /^\d+$/.test(a)) || 500);
  const found = [];
  for (let seed = 1; seed <= maxSeed; seed++) {
    const m = demoMetrics(world, seed);
    if (!m.runOk) continue;
    for (const d of m.days) {
      if (!d.ok) continue;
      const preferred = m.inWindow && d.airContinents >= 2;
      const score = Math.abs(d.startDay - 20) * 2 - Math.min(d.arcs, 8) - Math.min(d.continents, 4) * 1.5 -
        Math.min(d.airContinents, 4) * 2 - Math.min(d.arcContinents, 3) + Math.abs(d.reached - 12) * 0.5 + Math.abs(m.endDay - FELL_TARGET) / 10;
      found.push({ seed, preferred, ...d, fallen120: m.fallen120, endDay: m.endDay, score: +score.toFixed(2) });
    }
  }
  const seeds = new Set(found.map((f) => f.seed)), pref = new Set(found.filter((f) => f.preferred).map((f) => f.seed));
  found.sort((a, b) => (b.preferred - a.preferred) || a.score - b.score || a.seed - b.seed);
  console.log(`${seeds.size} of ${maxSeed} seeds meet SPEC §3.1 for some startDay; ${pref.size} also meet the preferences. Best:`);
  for (const r of found.slice(0, 15)) console.log(JSON.stringify(r));
  const cur = checkDemo(world, ZSim.DEMO);
  console.log(`current DEMO seed ${ZSim.DEMO.seed} startDay ${ZSim.DEMO.startDay}: §3.1 ${cur.ok ? "ok" : "FAILS"}, preferred ${cur.preferred}`);
}
