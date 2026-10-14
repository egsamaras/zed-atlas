// SPEC §7.3: P5-1, the identity test of package 5 (owner S). src/sim.js must give tools/baseline-v6/sim.js's results
// under the identity criterion of §7.3: the fixed set F and 20 scenarios generated from meta-seed 20261010
// (tools/identity.mjs). After package 5 it stays as a regression test ("src/sim.js has v6's results"); a later package
// that intends to change results re-points it to that package's frozen baseline, with its own approval. Package 9
// changes results only through its hidden option ownFigures (on by default), so P5-1 keeps v6 with the option off (the
// user's D5b): the tool runs with --hook ownFigures=false, and its second line, the effective option on each side, is checked.
// The count: §7.3 names 40 and a budget of 30 s alone, to be lowered to fit and never below 20. Measured alone with
// B = A (a byte copy of v6) on 2026-10-11, 1-minute load 2.5-2.8: F alone 28.2 s, F + 20 32.2 s, F + 40 36.2 s, so the
// count is the floor, 20 (F takes most of the budget). With the package-5 engine: F + 20 27.6 s, F + 40 31.1 s.
// V8 (SPEC Appendix A24): the tool runs in a child process under --no-maglev-escape-analysis; its first line states the
// flags in effect, which the test checks. Every comparison is the tool's; every other test keeps V8's defaults.
import test from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { fileURLToPath } from "node:url";
const RUNS = 20, META_SEED = 20261010, FLAG = "--no-maglev-escape-analysis";
test(`P5-1. identity (SPEC §7.3): src/sim.js with the option ownFigures off gives tools/baseline-v6/sim.js's results on the fixed set F and ${RUNS} generated scenarios (meta-seed ${META_SEED})`, async () => {
  const tool = fileURLToPath(new URL("../tools/identity.mjs", import.meta.url));
  const args = [FLAG, tool, "--hook", "ownFigures=false", "--runs", String(RUNS), "--meta-seed", String(META_SEED), "--quiet", "--json"];
  const { code, stdout, stderr } = await new Promise((done) => execFile(process.execPath, args,
    { cwd: fileURLToPath(new URL("..", import.meta.url)), maxBuffer: 1 << 26, timeout: 300000 },
    (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut })));
  const lines = stdout.trimEnd().split("\n");
  for (const line of lines.slice(0, -1)) console.log(`# ${line}`);
  // the child's own statement of its flags, its first line (tools/identity.mjs prints it only under the flag)
  assert.match(lines[0], /^identity: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"/,
    `the child does not report running under ${FLAG} (exit ${code}):\n${stdout}${stderr}`);
  let res = null;
  try { res = JSON.parse(lines[lines.length - 1]); } catch { /* reported below */ }
  assert.ok(res, `no result line from tools/identity.mjs (exit ${code}):\n${stdout}${stderr}`);
  assert.equal(res.diff, null, res.diff || "");
  // package 9 (D5b): the hook reached both sides as the boolean false
  assert.equal(lines[1], 'identity: hook {"ownFigures":false}; effective params.ownFigures: A false, B false', `the tool's hook line:\n${stdout}`);
  assert.deepEqual(res.stats.hook, { ownFigures: false });
  assert.deepEqual(res.stats.effective, { ownFigures: [false, false] });
  assert.equal(res.stats.scenarios, RUNS);
  assert.equal(code, 0, `tools/identity.mjs exited with ${code}:\n${stderr}`);
});
