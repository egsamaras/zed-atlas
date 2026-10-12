// tools/bench.mjs: the paired A/B speed bench of package 5 (SPEC §7.7; owner S).
//
//   node tools/bench.mjs [--a tools/baseline-v6/sim.js] [--b src/sim.js] [--self] [--rounds 15] [--warmup 3]
//                        [--cold N] [--json <file>] [--only full,headless,futures,official] [--session] (official: package 6's observer; see the end)
//
// A and B load in one process, each with its own world from the same ZDATA (buildZData; its zdataHash must equal
// tools/baseline-v6/zdata.json's). W warm-up rounds, then R measured rounds. Each round runs, for each preset in
// PRESET_ORDER, (i) §7 test 12's full-history run (createSim(world, P(id), 1), seedOutbreak("076", 5), step(730)) and
// (ii) runHeadless(world, P(id), 1, "076"), and (iii) the 10 Lurker futures of U4-8 (runHeadless from Brazil, seeds
// 6-15, 5 bitten). A and B alternate within a round, workload by workload: A then B in odd rounds, B then A in even
// rounds, timed with performance.now(). Per workload: A's and B's medians (ms), the per-round paired ratio B/A (median
// and IQR) and the speed-up 1 − median ratio. Ratios from the same round cancel the machine's load.
//
// createWorld is timed warm here (paired, alternating) and cold in the children of --cold N: N fresh node processes per
// engine, one at a time, alternating A, B, A, B. Each child reads the ZDATA, times createWorld, runs the demo to its
// startDay, then times the first future, the first batch of 10 and the second batch. Children are awaited.
//
// --self: B is a byte-identical copy of A at another path (a temporary directory, removed at the end), so both load as
// separate modules. It is the A-against-A gate: a session counts only when every workload's median paired ratio in its
// --self run is within 0.97-1.03.
// --session: the quiet-machine session of §7.7 in one command: the load record at the start, the --self gate (the
// same workloads and cold children), the A/B bench, the load record at the end, and whether the session counts (1-minute
// load average ≤ 3.0 at both ends, no process outside the measuring tree above 5% CPU in either second sample of
// `top -l 2`, and the gate passed).
import { createRequire } from "node:module";
import { readFileSync, writeFileSync, mkdtempSync, copyFileSync, rmSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { tmpdir, loadavg, cpus } from "node:os";
import { spawn, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SELF = fileURLToPath(import.meta.url);
const require = createRequire(import.meta.url);
const args = process.argv.slice(2);
const opt = (name, def) => { const k = args.indexOf(name); return k >= 0 && k + 1 < args.length ? args[k + 1] : def; };
const flag = (name) => args.includes(name);
const FUT_SEEDS = [6, 7, 8, 9, 10, 11, 12, 13, 14, 15];

// ---------------------------------------------------------------- child mode (one fresh process, one engine)
if (flag("--child")) {
  const Z = require(resolve(opt("--engine")));
  const text = readFileSync(opt("--zdata"), "utf8");
  const zd = JSON.parse(text);
  let t = performance.now();
  const world = Z.createWorld(zd);
  const createWorldCold = performance.now() - t;
  const P = (id) => ({ ...Z.DEFAULT_PARAMS, ...Z.PRESETS[id].params });
  const D = Z.DEMO;
  t = performance.now();
  const demo = Z.createSim(world, P(D.preset), D.seed);
  demo.seedOutbreak(D.patientZero, D.seedCount);
  demo.runTo(D.startDay);
  const demoMs = performance.now() - t;
  const batch = () => {
    const out = [];
    let first = 0;
    const t0 = performance.now();
    for (const s of FUT_SEEDS) {
      const t1 = performance.now();
      const r = Z.runHeadless(world, P("lurker"), s, "076", { seedCount: 5 });
      if (!out.length) first = performance.now() - t1;
      out.push([r.outcome, r.humansLeftFrac]);
    }
    return { ms: performance.now() - t0, first, out };
  };
  const b1 = batch(), b2 = batch();
  t = performance.now();
  Z.createWorld(JSON.parse(text));
  const createWorldWarm = performance.now() - t;
  process.stdout.write(JSON.stringify({ createWorldCold, createWorldWarm, demoMs, firstFuture: b1.first, batch1: b1.ms, batch2: b2.ms,
    results: b1.out, same: JSON.stringify(b1.out) === JSON.stringify(b2.out) }));
  process.exit(0);
}

// ---------------------------------------------------------------- statistics
const median = (a) => { const v = [...a].sort((x, y) => x - y); const m = v.length >> 1; return v.length ? (v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2) : NaN; };
const quantile = (a, q) => { const v = [...a].sort((x, y) => x - y); if (!v.length) return NaN; const p = (v.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p); return v[lo] + (v[hi] - v[lo]) * (p - lo); };
const f1 = (x) => (Number.isFinite(x) ? x.toFixed(1) : String(x));
const f3 = (x) => (Number.isFinite(x) ? x.toFixed(3) : String(x));

// ---------------------------------------------------------------- the machine's load (§7.7)
function procTable() {
  const out = execFileSync("ps", ["-A", "-o", "pid=,ppid="], { encoding: "utf8" });
  const parent = new Map();
  for (const line of out.split("\n")) { const m = line.trim().split(/\s+/); if (m.length >= 2) parent.set(+m[0], +m[1]); }
  return parent;
}
// the measuring tree: this process, its ancestors (the shell and the agent session that started it) and its descendants
function measuringTree() {
  const parent = procTable(), tree = new Set([process.pid]);
  let p = process.pid;
  while (parent.has(p) && p > 1) { p = parent.get(p); if (p > 1) tree.add(p); }
  let grew = true;
  while (grew) { grew = false; for (const [c, pp] of parent) if (tree.has(pp) && !tree.has(c) && pp !== 1) { tree.add(c); grew = true; } }
  return tree;
}
function loadRecord(label) {
  const la = loadavg();
  let busy = [];
  try {
    const out = execFileSync("top", ["-l", "2", "-n", "10", "-o", "cpu", "-stats", "pid,cpu,command"], { encoding: "utf8" });
    // the second sample: the lines after the last "PID" header
    const lines = out.split("\n"), h = lines.map((l, k) => (/^\s*PID\s+%CPU/.test(l) ? k : -1)).filter((k) => k >= 0).pop();
    const tree = measuringTree();
    for (const l of lines.slice(h + 1)) {
      const m = l.trim().match(/^(\d+)\s+([\d.]+)\s+(.*)$/);
      if (m) busy.push({ pid: +m[1], cpu: +m[2], command: m[3].trim(), measuring: tree.has(+m[1]) || /^top$/.test(m[3].trim()) });
    }
  } catch (e) { busy = [{ error: String(e.message || e) }]; }
  const others = busy.filter((b) => b.cpu != null && !b.measuring && b.cpu > 5);
  return { label, at: new Date().toISOString(), load1: la[0], load5: la[1], load15: la[2], top: busy,
    quiet: la[0] <= 3.0 && others.length === 0, over5: others };
}

// ---------------------------------------------------------------- warm bench (one process)
async function loadPair(aPath, bPath) {
  const { buildZData, zdataHash } = await import("./zdata.mjs");
  const A = require(resolve(aPath)), B = require(resolve(bPath));
  if (A === B) throw new Error("bench: A and B are the same module");
  const zd = await buildZData({ root: ROOT, quiet: true });
  const want = zdataHash(JSON.parse(readFileSync(resolve(ROOT, "tools/baseline-v6/zdata.json"), "utf8")));
  if (zdataHash(zd) !== want) throw new Error("bench: buildZData's zdataHash differs from tools/baseline-v6/zdata.json's");
  const text = JSON.stringify(zd);
  return { A, B, wA: A.createWorld(JSON.parse(text)), wB: B.createWorld(JSON.parse(text)), text };
}

function workloads(only) {
  const W = [];
  const P = (Z, id) => ({ ...Z.DEFAULT_PARAMS, ...Z.PRESETS[id].params });
  const ids = ["shambler", "sprinter", "lurker", "revenant"];
  if (!only || only.has("full")) for (const id of ids) W.push({ name: `full ${id}`, run: (Z, w) => { const s = Z.createSim(w, P(Z, id), 1); s.seedOutbreak("076", 5); s.step(730); return s.day; } });
  if (!only || only.has("headless")) for (const id of ids) W.push({ name: `headless ${id}`, run: (Z, w) => Z.runHeadless(w, P(Z, id), 1, "076").endDay });
  if (!only || only.has("futures")) W.push({ name: "futures 10 lurker", run: (Z, w) => { let d = 0; for (const s of FUT_SEEDS) d += Z.runHeadless(w, P(Z, "lurker"), s, "076", { seedCount: 5 }).endDay; return d; } });
  if (!only || only.has("createWorld")) W.push({ name: "createWorld warm", run: (Z, w, text) => Z.createWorld(JSON.parse(text)).n, parse: true });
  return W;
}

function warmBench(E, { rounds, warmup, only, log }) {
  const W = workloads(only);
  const res = W.map((w) => ({ name: w.name, a: [], b: [], ratio: [] }));
  for (let r = 0; r < warmup + rounds; r++) {
    const measured = r >= warmup, odd = (r - warmup) % 2 === 0; // round 1 (odd) runs A first
    W.forEach((w, k) => {
      const time = (Z, wd) => {
        let pre = null;
        if (w.parse) pre = E.text;
        const t = performance.now();
        const v = w.run(Z, wd, pre);
        return [performance.now() - t, v];
      };
      let ta, tb, va, vb;
      if (odd) { [ta, va] = time(E.A, E.wA); [tb, vb] = time(E.B, E.wB); } else { [tb, vb] = time(E.B, E.wB); [ta, va] = time(E.A, E.wA); }
      if (va !== vb) throw new Error(`bench: ${w.name} differs between A and B (${va} vs ${vb})`);
      if (measured) { res[k].a.push(ta); res[k].b.push(tb); res[k].ratio.push(tb / ta); }
    });
    if (log) log(`round ${r + 1} of ${warmup + rounds}${measured ? "" : " (warm-up)"}`);
  }
  return res.map((x) => ({ name: x.name, aMed: median(x.a), bMed: median(x.b), ratioMed: median(x.ratio), ratioQ1: quantile(x.ratio, 0.25),
    ratioQ3: quantile(x.ratio, 0.75), speedUp: 1 - median(x.ratio), a: x.a, b: x.b, ratio: x.ratio }));
}

// ---------------------------------------------------------------- cold children
function child(engine, zdataPath) {
  return new Promise((res, rej) => {
    // the child runs with the parent's node flags (under tools/heldout-guard.mjs when the parent is)
    const c = spawn(process.execPath, [...process.execArgv, SELF, "--child", "--engine", engine, "--zdata", zdataPath], { stdio: ["ignore", "pipe", "inherit"] });
    let out = "";
    c.stdout.on("data", (d) => { out += d; });
    c.on("error", rej);
    c.on("exit", (code) => (code === 0 ? res(JSON.parse(out)) : rej(new Error(`bench child exited ${code}`))));
  });
}
async function coldBench(aPath, bPath, text, N, log) {
  const dir = mkdtempSync(join(tmpdir(), "zbench-z-"));
  const zp = join(dir, "zdata.json");
  writeFileSync(zp, text);
  const A = [], B = [];
  try {
    for (let k = 0; k < N; k++) {
      // alternate A, B, A, B (and B first in every other pair, so neither engine always runs right after the other)
      const order = k % 2 === 0 ? ["a", "b"] : ["b", "a"];
      for (const e of order) {
        const r = await child(e === "a" ? aPath : bPath, zp);
        (e === "a" ? A : B).push(r);
      }
      if (log) log(`cold pair ${k + 1} of ${N}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const keys = ["createWorldCold", "demoMs", "firstFuture", "batch1", "batch2", "createWorldWarm"];
  const out = {};
  for (const key of keys) {
    const a = A.map((r) => r[key]), b = B.map((r) => r[key]), ratio = a.map((x, k) => b[k] / x);
    out[key] = { aMed: median(a), aMin: Math.min(...a), aMax: Math.max(...a), bMed: median(b), bMin: Math.min(...b), bMax: Math.max(...b),
      ratioMed: median(ratio), ratioQ1: quantile(ratio, 0.25), ratioQ3: quantile(ratio, 0.75), a, b };
  }
  const same = A.every((r, k) => JSON.stringify(r.results) === JSON.stringify(B[k].results) && r.same && B[k].same);
  return { N, keys: out, futuresIdentical: same };
}

// ---------------------------------------------------------------- report
function report(title, warm, cold) {
  const lines = [`== ${title}`];
  if (warm) {
    lines.push("workload                  A med ms   B med ms   B/A median [IQR]          speed-up");
    for (const r of warm) lines.push(`${r.name.padEnd(24)} ${f1(r.aMed).padStart(9)}  ${f1(r.bMed).padStart(9)}   ${f3(r.ratioMed)} [${f3(r.ratioQ1)}–${f3(r.ratioQ3)}]   ${(100 * r.speedUp).toFixed(1)}%${r.note ? `\n  ${r.note}` : ""}`);
  }
  if (cold) {
    lines.push(`cold children (N = ${cold.N} per engine; median [range] ms; paired ratio B/A median [IQR]); futures identical: ${cold.futuresIdentical}`);
    for (const [k, v] of Object.entries(cold.keys))
      lines.push(`  ${k.padEnd(16)} A ${f1(v.aMed)} [${f1(v.aMin)}–${f1(v.aMax)}]  B ${f1(v.bMed)} [${f1(v.bMin)}–${f1(v.bMax)}]  B/A ${f3(v.ratioMed)} [${f3(v.ratioQ1)}–${f3(v.ratioQ3)}]`);
  }
  return lines.join("\n");
}
const gate = (warm, cold) => {
  const rs = [...(warm || []).map((r) => [r.name, r.ratioMed]), ...Object.entries(cold ? cold.keys : {}).map(([k, v]) => [`cold ${k}`, v.ratioMed])];
  const bad = rs.filter(([, x]) => !(x >= 0.97 && x <= 1.03));
  return { pass: bad.length === 0, bad };
};

async function benchOnce({ aPath, bPath, self, rounds, warmup, only, coldN, log }) {
  let tmp = null, b = bPath;
  if (self) { // B = a byte-identical copy of A at another path
    tmp = mkdtempSync(join(tmpdir(), "zbench-self-"));
    b = join(tmp, "sim.js");
    copyFileSync(aPath, b);
  }
  try {
    const E = await loadPair(aPath, b);
    const warm = withOfficial(only && (only.size === 0 || [...only].every((k) => k === "official")) ? null : warmBench(E, { rounds, warmup, only, log }), only && only.has("official") ? officialBench(E, { rounds, warmup, self, log }) : null);
    const cold = coldN > 0 ? await coldBench(aPath, b, E.text, coldN, log) : null;
    return { a: aPath, b: self ? `${aPath} (copy)` : bPath, self, warm, cold };
  } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
}

async function main() {
  const aPath = resolve(ROOT, opt("--a", "tools/baseline-v6/sim.js")), bPath = resolve(ROOT, opt("--b", "src/sim.js"));
  const rounds = +opt("--rounds", 15), warmup = +opt("--warmup", 3), coldN = +opt("--cold", 0);
  const onlyArg = opt("--only", null), only = onlyArg ? new Set(onlyArg.split(",").filter(Boolean)) : null;
  const log = flag("--quiet") ? null : (m) => console.error(`# ${m}`);
  const json = opt("--json", null);
  const out = { node: process.version, cpus: cpus().length, rounds, warmup, coldN };
  if (flag("--session")) {
    out.loadStart = loadRecord("start");
    console.log(`load at start: ${out.loadStart.load1.toFixed(2)} (1 min); processes over 5%: ${out.loadStart.over5.map((p) => `${p.command} ${p.cpu}%`).join(", ") || "none"}`);
    out.selfRun = await benchOnce({ aPath, bPath, self: true, rounds, warmup, only, coldN, log });
    console.log(report("A against A (--self)", out.selfRun.warm, out.selfRun.cold));
    out.gate = gate(out.selfRun.warm, out.selfRun.cold);
    console.log(`A-against-A gate (every median ratio in 0.97-1.03): ${out.gate.pass ? "PASS" : `FAIL (${out.gate.bad.map(([k, x]) => `${k} ${f3(x)}`).join(", ")})`}`);
    out.run = await benchOnce({ aPath, bPath, self: false, rounds, warmup, only, coldN, log });
    console.log(report(`A = ${aPath.replace(ROOT + "/", "")}, B = ${bPath.replace(ROOT + "/", "")}`, out.run.warm, out.run.cold));
    out.loadEnd = loadRecord("end");
    console.log(`load at end: ${out.loadEnd.load1.toFixed(2)} (1 min); processes over 5%: ${out.loadEnd.over5.map((p) => `${p.command} ${p.cpu}%`).join(", ") || "none"}`);
    out.counts = out.loadStart.quiet && out.loadEnd.quiet && out.gate.pass;
    out.gateOnly = out.gate.pass; // the fallback of §7.7 uses the gate alone
    console.log(`session counts (quiet at both ends and gate passed): ${out.counts ? "YES" : "NO"}${!out.counts && out.gate.pass ? " (gate passed: usable only under the fallback of §7.7)" : ""}`);
  } else {
    out.run = await benchOnce({ aPath, bPath, self: flag("--self"), rounds, warmup, only, coldN, log });
    console.log(report(out.run.self ? "A against A (--self)" : `A = ${aPath.replace(ROOT + "/", "")}, B = ${bPath.replace(ROOT + "/", "")}`, out.run.warm, out.run.cold));
    if (out.run.self) { out.gate = gate(out.run.warm, out.run.cold); console.log(`A-against-A gate: ${out.gate.pass ? "PASS" : "FAIL"}`); }
    out.load = { load1: loadavg()[0] };
  }
  if (json) writeFileSync(json, JSON.stringify(out, null, 1));
}

// ---------------------------------------------------------------- the observer workload (package 6: docs/package-6-plan.md section 5; owner O)
// --only official: the cost of the fog-of-war observer (src/official.js, ZOfficial) on the engine B (src/sim.js; in
// --self, B's copy of A). For each preset, Brazil, seed 1, full history, to the outcome (day 730 at most): A = the run
// alone, B = the same run with ZOfficial.observe after the seeding and sample() after each step(1); both sides time
// each step(1) and the gap after it with performance.now(), so they differ only by sample(). A and B alternate within a
// round (A first in odd rounds) like the other workloads, so the rows (official <preset>) report the paired wall ratio
// B/A, which is the cross-check, and enter the A-against-A gate. The budget metric is timed directly: the observer's
// self-time (observe plus every sample), against the same run's engine time (the sum of its step(1) intervals);
// budget ≤ 3% and ≤ 5 ms per preset. In --self both sides run without an observer (the gate).
// The A-against-A gate should run on the same engine as the measurement: --a tools/baseline-v7/sim.js (src/sim.js's
// bytes) with --session, e.g. `node tools/bench.mjs --a tools/baseline-v7/sim.js --only official --session`.
function officialBench(E, { rounds, warmup, self, log }) {
  const Zo = require(resolve(ROOT, "src/official.js"));
  const Z = E.B, w = E.wB;
  const P = (id) => ({ ...Z.DEFAULT_PARAMS, ...Z.PRESETS[id].params });
  const ids = ["shambler", "sprinter", "lurker", "revenant"];
  const res = ids.map((id) => ({ id, a: [], b: [], ratio: [], self: [], engine: [], frac: [] }));
  const run = (id, observed) => {
    const t0 = performance.now();
    const s = Z.createSim(w, P(id), 1);
    s.seedOutbreak("076", 5);
    let o = null, selfT = 0, stepT = 0;
    if (observed) { const a = performance.now(); o = Zo.observe(s); selfT += performance.now() - a; }
    while (!s.outcome) {
      const a = performance.now();
      s.step(1);
      const b = performance.now();
      if (o) o.sample();
      const c = performance.now();
      stepT += b - a; selfT += c - b;
    }
    return { wall: performance.now() - t0, stepT, selfT, day: s.day, obs: o };
  };
  for (let r = 0; r < warmup + rounds; r++) {
    const measured = r >= warmup, odd = (r - warmup) % 2 === 0;
    ids.forEach((id, k) => {
      let A, B;
      if (odd) { A = run(id, false); B = run(id, !self); } else { B = run(id, !self); A = run(id, false); }
      if (A.day !== B.day) throw new Error(`bench: official ${id} ends on day ${A.day} alone and on day ${B.day} observed`);
      if (measured) {
        const x = res[k];
        x.a.push(A.wall); x.b.push(B.wall); x.ratio.push(B.wall / A.wall);
        if (!self) { x.self.push(B.selfT); x.engine.push(B.stepT); x.frac.push(B.selfT / B.stepT); }
      }
    });
    if (log) log(`official round ${r + 1} of ${warmup + rounds}${measured ? "" : " (warm-up)"}`);
  }
  return res.map((x) => {
    const ratioMed = median(x.ratio), out = { name: `official ${x.id}`, aMed: median(x.a), bMed: median(x.b), ratioMed,
      ratioQ1: quantile(x.ratio, 0.25), ratioQ3: quantile(x.ratio, 0.75), speedUp: 1 - ratioMed, a: x.a, b: x.b, ratio: x.ratio };
    if (self) { out.note = "A against A: both sides run without an observer"; return out; }
    out.selfMed = median(x.self); out.selfMax = Math.max(...x.self); out.engineMed = median(x.engine); out.fracMed = median(x.frac);
    out.self = x.self; out.engine = x.engine; out.frac = x.frac;
    out.budget = out.fracMed <= 0.03 && out.selfMed <= 5;
    out.crossCheck = ratioMed - 1;
    out.note = `observer self-time ${f3(out.selfMed)} ms median (max ${f3(out.selfMax)}) = ${(100 * out.fracMed).toFixed(2)}% of the run's engine time ` +
      `${f1(out.engineMed)} ms: budget ≤ 3% and ≤ 5 ms ${out.budget ? "PASS" : "FAIL"}; cross-check (paired wall B/A − 1) ` +
      `${(100 * out.crossCheck).toFixed(2)}%${out.crossCheck > 0.05 ? " (above 5%: report to the user)" : ""}`;
    return out;
  });
}
function withOfficial(warm, official) {
  if (!official) return warm;
  return [...(warm || []), ...official];
}

await main();
