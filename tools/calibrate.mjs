// Calibration report for the SPEC §7 test sets (Builder A helper).
// Usage: node tools/calibrate.mjs [--quick]
// --quick: one seed per preset and per check (a smoke run; SPEC §11.15, used by test D-6 under the held-out guard).
// Never reads a held-out reference (SPEC §11.2.1). "reached (mapped)" counts the countries the world-falls rule uses.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "./zdata.mjs";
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
console.log(`Personalities (seeds 1-${NS(6)} x`, PZ.join(","), ")");
const t0 = performance.now();
for (const id of ZSim.PRESET_ORDER) {
  const rs = [];
  for (const pz of PZ) for (let seed = 1; seed <= NS(6); seed++) rs.push(ZSim.runHeadless(world, P(id), seed, pz));
  const fell = rs.filter((r) => r.outcome === "fell"), cont = rs.filter((r) => r.outcome === "contained"), surv = rs.filter((r) => r.outcome === "survived");
  const nc = rs.filter((r) => r.outcome !== "contained");
  console.log(`  ${id.padEnd(9)} fell ${pct(fell.length, rs.length).padStart(4)} contained ${pct(cont.length, rs.length).padStart(4)} survived ${pct(surv.length, rs.length).padStart(4)}` +
    ` | medHL(all) ${med(rs.map((r) => r.humansLeftFrac)).toFixed(2)} medHL(non-cont) ${med(nc.map((r) => r.humansLeftFrac)).toFixed(2)}` +
    ` | medFellDay ${med(fell.map((r) => r.endDay))} | medReached ${med(rs.map((r) => r.countriesReached))} (mapped ${med(rs.map(rule))})`);
}
console.log(`  (${(performance.now() - t0).toFixed(0)} ms for ${4 * PZ.length * NS(6)} runs)`);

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
// levers
{
  const run = (extra) => { const rs = []; for (let seed = 1; seed <= NS(6); seed++) rs.push(ZSim.runHeadless(world, P("shambler", extra), seed, "076")); return rs; };
  const mean = (rs) => rs.reduce((s, r) => s + r.humansLeftFrac, 0) / rs.length;
  const cont = (rs) => rs.filter((r) => r.outcome === "contained").length;
  const m05 = run({ military: 0.5 }), m2 = run({ military: 2 }), s025 = run({ surveillance: 0.25 }), s4 = run({ surveillance: 4 }), t0_ = run({ travelPolicy: 0 }), t3 = run({ travelPolicy: 3 });
  console.log(`Levers: military 0.5 -> 2 humans ${mean(m05).toFixed(3)} -> ${mean(m2).toFixed(3)} (diff ${(mean(m2) - mean(m05)).toFixed(3)});` +
    ` surveillance 0.25 -> 4 contained ${cont(s025)} -> ${cont(s4)}; travel 0 -> 3 humans ${mean(t0_).toFixed(3)} -> ${mean(t3).toFixed(3)}`);
}
