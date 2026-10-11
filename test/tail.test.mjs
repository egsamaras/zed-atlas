// P5-2 (SPEC §7.1): the survivor tail, re-based on 72 seeds. It replaces the seeds 1-3 loop of P2-2 in
// test/sim.test.mjs. The statistic is restated here from SPEC §7.4 (not imported from the harness, whose
// `tail.brazil` row computes the same thing), so the two implementations check each other.
//  - Runs: Sprinter (DEFAULT_PARAMS + PRESETS.sprinter.params), patient zero Brazil in its default region, 5 bitten,
//    seeds 1-72, {runOn: true, maxDays: 730}, {history: false}, run to day 730.
//  - Per seed: x = (S + E1 + E2 + R)[Brazil] / pop0[Brazil] at day 730; x = 1 (100%) when Brazil never fell.
//  - Pass: the median (the mean of the 36th and 37th smallest) in [1%, 5%]; every seed ≥ 1%; every seed in which Brazil
//    fell ≤ 10%.
//  - Modes (reported): never fell (fallDay −1); high (fell, collapseDay −1); low (collapseDay ≤ 100); middle (> 100).
// Its own file, so it runs beside test/sim.test.mjs in npm test's parallel phase. Budget: ≤ 40 s alone.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "../tools/zdata.mjs";

const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");

test("P5-2. survivor tail (re-based P2-2 tail, SPEC §7.4): Sprinter from Brazil, seeds 1-72, day 730: median of Brazil's humans left in 1-5%, every seed at least 1%, every seed where Brazil fell at most 10%", async () => {
  const t0 = performance.now();
  const world = ZSim.createWorld(await buildZData({ root, quiet: true }));
  const params = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS.sprinter.params, runOn: true, maxDays: 730 };
  const bra = world.indexOf("076");
  const x = [], mode = [];
  for (let seed = 1; seed <= 72; seed++) {
    const sim = ZSim.createSim(world, params, seed, { history: false });
    sim.seedOutbreak("076", 5);
    sim.runTo(730);
    assert.equal(sim.day, 730, `seed ${seed} runs to day 730`);
    const st = sim.state, fell = st.fallDay[bra] >= 0;
    x.push(fell ? (st.S[bra] + st.E1[bra] + st.E2[bra] + st.R[bra]) / world.pop0[bra] : 1);
    mode.push(!fell ? "never" : st.collapseDay[bra] < 0 ? "high" : st.collapseDay[bra] <= 100 ? "low" : "middle");
  }
  const sorted = [...x].sort((a, b) => a - b);
  const median = (sorted[35] + sorted[36]) / 2, min = sorted[0];
  const fallen = x.filter((_, k) => mode[k] !== "never");
  const maxFallen = fallen.length ? Math.max(...fallen) : null;
  const above5 = x.filter((v) => v > 0.05).length;
  const count = (m) => mode.filter((y) => y === m).length;
  const pc = (v) => (v == null ? "none" : `${(100 * v).toFixed(2)}%`);
  console.log(`# P5-2 tail: median ${pc(median)}, minimum ${pc(min)}, maximum where Brazil fell ${pc(maxFallen)}, ${above5} of 72 above 5%; ` +
    `modes low ${count("low")}, middle ${count("middle")}, high ${count("high")}, never fell ${count("never")} ` +
    `(${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  console.log(`# P5-2 per seed (%): ${x.map((v) => (100 * v).toFixed(2)).join(" ")}`);
  assert.ok(median >= 0.01 && median <= 0.05, `median of Brazil's humans left ${pc(median)}, want 1-5%`);
  assert.ok(min >= 0.01, `every seed at least 1%: seed ${x.indexOf(min) + 1} has ${pc(min)}`);
  assert.ok(maxFallen == null || maxFallen <= 0.10, `every seed where Brazil fell at most 10%: seed ${x.indexOf(maxFallen) + 1} has ${pc(maxFallen)}`);
});
