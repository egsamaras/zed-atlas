// Calibration report for the SPEC §7 test sets (Builder A helper).
// Usage: node tools/calibrate.mjs [--quick]
// --quick: one seed per preset and per check (a smoke run; SPEC-HISTORY §11.15, used by test D-6 under the held-out guard).
// Never reads a held-out reference (SPEC §7.5). "reached (mapped)" counts the countries the world-falls rule uses.
// Package 4 (SPEC §2.12): every §7 band is judged on the §7 set (seeds 1-6) and on the 230-run set (seeds 1-46 × the 5
// patient zeros), with PASS/FAIL. Package 5 (SPEC §7.4): the Sprinter tail (Brazil, day 730) is the re-based survivor
// check on seeds 1-72 (--quick: seed 1 only): the median, the minimum, the maximum where Brazil fell, the count above 5%
// and the four mode counts, PASS or FAIL, and each seed with its mode and Brazil's collapse and fall days.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "./zdata.mjs";
import { survivorMode, survivorStats, TAIL_SEEDS } from "./realism.mjs";
const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");
const world = ZSim.createWorld(await buildZData({ root, quiet: true }));
const P = (id, extra = {}) => ({ ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra });
const med = (a) => { const v = [...a].sort((x, y) => x - y); if (!v.length) return NaN; const m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
const pct = (k, n) => `${Math.round((100 * k) / n)}%`;

const QUICK = process.argv.includes("--quick");
const NS = (n) => (QUICK ? 1 : n); // seeds per check
const rule = (r) => (r.countriesReachedRule ?? r.countriesReached);
const PZ = ["076", "356", "566", "276", "392"];
// SPEC §7 test 5 bands (the share and median definitions of test/sim.test.mjs)
const BANDS = {
  shambler: (s) => [["contained >= 10%", s.contained >= 0.10], ["fell <= 10%", s.fell <= 0.10], ["HL non-contained >= 0.65", s.hlnc >= 0.65]],
  sprinter: (s) => [["fell >= 60%", s.fell >= 0.60], ["median fall day <= 220", s.fellDay <= 220]],
  lurker: (s) => [["median mapped reached >= 120", s.reached >= 120], ["contained <= 25%", s.contained <= 0.25]],
  revenant: (s) => [["fell >= 40%", s.fell >= 0.40], ["HL non-contained <= 0.5", s.hlnc <= 0.5]],
};
const personalities = (maxSeed, label) => {
  console.log(`Personalities, ${label} (seeds 1-${maxSeed} x`, PZ.join(","), `: ${PZ.length * maxSeed} runs per strain)`);
  const t0 = performance.now(), fails = [];
  for (const id of ZSim.PRESET_ORDER) {
    const rs = [];
    for (const pz of PZ) for (let seed = 1; seed <= maxSeed; seed++) rs.push(ZSim.runHeadless(world, P(id), seed, pz));
    const fell = rs.filter((r) => r.outcome === "fell"), cont = rs.filter((r) => r.outcome === "contained"), surv = rs.filter((r) => r.outcome === "survived");
    const nc = rs.filter((r) => r.outcome !== "contained");
    const st = { fell: fell.length / rs.length, contained: cont.length / rs.length, hlnc: med(nc.map((r) => r.humansLeftFrac)),
      fellDay: med(fell.map((r) => r.endDay)), reached: med(rs.map(rule)) };
    const bands = BANDS[id](st);
    for (const [b, ok] of bands) if (!ok) fails.push(`${id} ${b}`);
    console.log(`  ${id.padEnd(9)} fell ${pct(fell.length, rs.length).padStart(4)} contained ${pct(cont.length, rs.length).padStart(4)} survived ${pct(surv.length, rs.length).padStart(4)}` +
      ` | medHL(all) ${med(rs.map((r) => r.humansLeftFrac)).toFixed(3)} medHL(non-cont) ${st.hlnc.toFixed(3)}` +
      ` | medFellDay ${st.fellDay} | medReached ${med(rs.map((r) => r.countriesReached))} (mapped ${st.reached})` +
      ` | regions overrun ${med(rs.map((r) => r.regionsOverrun ?? 0))}, fallen ${med(rs.map((r) => r.regionsFallen ?? 0))}` +
      ` | bands ${bands.map(([b, ok]) => `${b} ${ok ? "PASS" : "FAIL"}`).join(", ")}`);
  }
  console.log(`  (${(performance.now() - t0).toFixed(0)} ms; ${fails.length ? `FAIL: ${fails.join("; ")}` : "every band passes"})`);
};
personalities(NS(6), "the §7 set");
if (!QUICK) personalities(46, "the 230-run set (§7 set plus seeds 7-46)");

// atto-zombies
{
  let worst = 0;
  for (let seed = 1; seed <= NS(10); seed++) {
    const s = ZSim.createSim(world, P("shambler"), seed, { history: false }); s.seedOutbreak("076", 5); s.runTo(3);
    let k = 0; for (let i = 0; i < s.n; i++) if (s.state.E1[i] + s.state.E2[i] + s.state.Z[i] + s.state.C[i] > 0) k++;
    worst = Math.max(worst, k);
  }
  console.log("Atto-zombies: max countries with M>0 on day 3 =", worst);
}
// islands
{
  const nz = [], py = [], jp = [];
  const i554 = world.indexOf("554"), i600 = world.indexOf("600"), i392 = world.indexOf("392");
  for (let seed = 1; seed <= NS(10); seed++) {
    const s = ZSim.createSim(world, P("shambler"), seed, { history: false }); s.seedOutbreak("076", 5); s.runTo(730);
    const fd = (i) => (s.state.firstDay[i] >= 0 ? s.state.firstDay[i] : Infinity);
    nz.push(fd(i554)); py.push(fd(i600)); jp.push(fd(i392));
  }
  const by180 = (a) => a.filter((x) => x <= 180).length;
  console.log(`Islands: by day 180 NZ ${by180(nz)}/${NS(10)} (band <= 2 of 10), Paraguay ${by180(py)}/${NS(10)} (>= 6 of 10); ever NZ ${nz.filter(Number.isFinite).length}/${NS(10)}; ` +
    `median firstDay NZ ${med(nz)}, Japan ${med(jp)}, Paraguay ${med(py)}; NZ after Paraguay in every run: ${nz.every((x, k) => !Number.isFinite(x) || x > py[k])}`);
}
// origin
{
  const c = (pz) => { let k = 0; for (let seed = 1; seed <= NS(20); seed++) if (ZSim.runHeadless(world, P("shambler"), seed, pz, { maxDays: 200 }).outcome === "contained") k++; return k; };
  console.log(`Origin (maxDays 200): Iceland contained ${c("352")}/${NS(20)}, Nigeria ${c("566")}/${NS(20)}`);
}
// the Sprinter tail, re-based (SPEC §7.4): Sprinter from Brazil (default region), 5 bitten, runOn to day 730, history
// off, seeds 1-72. Per seed: Brazil's humans left (hiders included) / pop0, 100% when Brazil never fell; the mode by the
// fixed rule (never fell; high: fell, no collapse; low: collapse ≤ day 100; middle: collapse after day 100). The
// statistic and the pass rule are the harness's (tools/realism.mjs survivorStats, the `tail.brazil` row).
{
  const bra = world.indexOf("076"), vals = [];
  for (let seed = 1; seed <= NS(TAIL_SEEDS); seed++) {
    const s = ZSim.createSim(world, P("sprinter", { runOn: true, maxDays: 730 }), seed, { history: false });
    s.seedOutbreak("076", 5); s.runTo(730);
    const st = s.state, mode = survivorMode(st.fallDay[bra], st.collapseDay[bra]);
    vals.push({ seed, mode, share: mode === "never" ? 1 : (st.S[bra] + st.E1[bra] + st.E2[bra] + st.R[bra]) / world.pop0[bra],
      collapse: st.collapseDay[bra], fall: st.fallDay[bra] });
  }
  const t = survivorStats(vals.map((v) => v.share), vals.map((v) => v.mode)), p2 = (x) => (x == null ? "none" : `${(100 * x).toFixed(2)}%`);
  console.log(`Tail (Sprinter from Brazil, day 730, seeds 1-${vals.length}): median ${p2(t.median)} (1-5%), minimum ${p2(t.min)} (>= 1%), ` +
    `maximum where Brazil fell ${p2(t.maxFallen)} (<= 10%): ${t.pass ? "PASS" : "FAIL"}; ${t.above5} of ${t.n} above 5%; ` +
    `modes low ${t.modes.low}, middle ${t.modes.middle}, high ${t.modes.high}, never fell ${t.modes.never}`);
  console.log("  " + vals.map((v) => `s${v.seed} ${(100 * v.share).toFixed(2)}% ${v.mode}${v.collapse >= 0 ? ` c${v.collapse}` : ""} f${v.fall}`).join(" | "));
}
// levers (SPEC §7 test 8): military and travel policy on Brazil, seeds 1-6; surveillance on the §7 set (the 5 patient
// zeros × seeds 1-6, 30 runs; re-based in package 4 with the user's approval), with the original Brazil 6-run count
// printed for information
{
  const run = (extra) => { const rs = []; for (let seed = 1; seed <= NS(6); seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, "076")); return rs; };
  const run7 = (extra) => { const rs = []; for (const pz of PZ) for (let seed = 1; seed <= NS(6); seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, pz)); return rs; };
  const mean = (rs) => rs.reduce((s, r) => s + r.humansLeftFrac, 0) / rs.length;
  const cont = (rs) => rs.filter((r) => r.outcome === "contained").length;
  const m05 = run({ military: 0.5 }), m2 = run({ military: 2 }), t0_ = run({ travelPolicy: 0 }), t3 = run({ travelPolicy: 3 });
  const s025 = run7({ surveillance: 0.25 }), s4 = run7({ surveillance: 4 });
  const bra = (rs) => cont(rs.slice(0, NS(6))); // Brazil comes first in PZ: its seeds 1-6 are the original 6-run check
  console.log(`Levers: military 0.5 -> 2 humans ${mean(m05).toFixed(3)} -> ${mean(m2).toFixed(3)} (diff ${(mean(m2) - mean(m05)).toFixed(3)});` +
    ` surveillance 0.25 -> 4 contained ${cont(s025)} -> ${cont(s4)} of ${s025.length} (§7 set; ${cont(s4) >= cont(s025) ? "PASS" : "FAIL"}; Brazil alone ${bra(s025)} -> ${bra(s4)} of ${NS(6)});` +
    ` travel 0 -> 3 humans ${mean(t0_).toFixed(3)} -> ${mean(t3).toFixed(3)}`);
}
