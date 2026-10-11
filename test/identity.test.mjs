// SPEC §7.3: P5-1, the identity test of package 5 (owner S). src/sim.js must give tools/baseline-v6/sim.js's results
// under the identity criterion of §7.3: the fixed set F and 20 scenarios generated from meta-seed 20261010
// (tools/identity.mjs). After package 5 it stays as a regression test ("src/sim.js has v6's results"); a later package
// that intends to change results re-points it to that package's frozen baseline, with its own approval.
// The count: §7.3 names 40 and a budget of 30 s alone, to be lowered to fit and never below 20. Measured alone with
// B = A (a byte copy of v6) on 2026-10-11, 1-minute load 2.5-2.8: F alone 28.2 s, F + 20 32.2 s, F + 40 36.2 s, so the
// count is the floor, 20 (F, the fixed set the spec lists, takes most of the budget). With the package-5 engine: F + 20
// 27.6 s, F + 40 31.1 s. The acceptance runs (tools/identity.mjs --runs 600, meta-seeds 1 and 2) are unaffected.
import test from "node:test";
import assert from "node:assert/strict";
import { runIdentity, summary } from "../tools/identity.mjs";

const RUNS = 20, META_SEED = 20261010;

test(`P5-1. identity (SPEC §7.3): src/sim.js gives tools/baseline-v6/sim.js's results on the fixed set F and ${RUNS} generated scenarios (meta-seed ${META_SEED})`, async () => {
  const res = await runIdentity({ runs: RUNS, metaSeed: META_SEED });
  for (const line of summary(res, { runs: RUNS, metaSeed: META_SEED }).split("\n")) console.log(`# ${line}`);
  assert.equal(res.diff, null, res.diff || "");
  assert.equal(res.stats.scenarios, RUNS);
});
