// SPEC §7.3 and §3.8 (package 6, fog of war): P6-1I, the observer's identity test (owner O). The engine with a ZOfficial
// observer attached to every simulation and clone (tools/identity.mjs --observer) gives the results of the same engine
// without one: A is a byte copy of src/sim.js in a fresh temporary directory, so the test checks the observer's purity
// alone and never needs re-pointing. 60 generated scenarios from meta-seed 20261012, without the fixed set F; the
// observers' records must hold the invariants of the package-6 plan (docs/package-6-plan.md, section 4.2) on every
// run, and FOG_ADDED (the fields fog may add to ZSim, a world or a simulation) must be empty. Budget ≤ 20 s alone.
// V8 (SPEC Appendix A24): the tool runs in a child under --no-maglev-escape-analysis, like P5-1; its first line states
// the flags in effect, which the test checks.
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, copyFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { FOG_ADDED } from "../tools/identity.mjs";

const RUNS = 60, META_SEED = 20261012, FLAG = "--no-maglev-escape-analysis";
test(`P6-1I. identity with the observer (plan section 4.1, L3): src/sim.js with ZOfficial observers gives a byte copy's results on ${RUNS} generated scenarios (meta-seed ${META_SEED}); invariants hold; FOG_ADDED is empty`, async () => {
  const root = fileURLToPath(new URL("..", import.meta.url));
  const tool = join(root, "tools/identity.mjs");
  const dir = mkdtempSync(join(tmpdir(), "zed-p6-1i-"));
  try {
    const copy = join(dir, "sim.js");
    copyFileSync(join(root, "src/sim.js"), copy);
    assert.ok(readFileSync(copy).equals(readFileSync(join(root, "src/sim.js"))), "the copy is byte-identical");
    const args = [FLAG, tool, "--observer", "src/official.js", "--a", copy, "--no-fixed", "--runs", String(RUNS), "--meta-seed", String(META_SEED), "--quiet", "--json"];
    const { code, stdout, stderr } = await new Promise((done) => execFile(process.execPath, args,
      { cwd: root, maxBuffer: 1 << 26, timeout: 300000 },
      (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut })));
    const lines = stdout.trimEnd().split("\n");
    for (const line of lines.slice(0, -1)) console.log(`# ${line}`);
    assert.match(lines[0], /^identity: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"/,
      `the child does not report running under ${FLAG} (exit ${code}):\n${stdout}${stderr}`);
    let res = null;
    try { res = JSON.parse(lines[lines.length - 1]); } catch { /* reported below */ }
    assert.ok(res, `no result line from tools/identity.mjs (exit ${code}):\n${stdout}${stderr}`);
    assert.equal(res.diff, null, res.diff || "");
    assert.equal(res.stats.scenarios, RUNS);
    const o = res.stats.obs;
    assert.ok(o && o.observers >= RUNS && o.samples > 0, "observers attached and sampled");
    assert.equal(o.exceptions, 0);
    assert.equal(o.violations, 0, o.first.join("\n"));
    assert.ok(o.late > 0 && o.cov.gapFillDays > 0 && o.cov.reports > 0, "late observers (the gap path) and reports");
    assert.deepEqual(res.stats.fogAdded, { zsim: [], world: [], sim: [] });
    assert.deepEqual(JSON.parse(JSON.stringify(FOG_ADDED)), { zsim: [], world: [], sim: [] });
    assert.ok(Object.isFrozen(FOG_ADDED) && Object.values(FOG_ADDED).every((x) => Object.isFrozen(x) && x.length === 0));
    assert.equal(code, 0, `tools/identity.mjs exited with ${code}:\n${stderr}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
