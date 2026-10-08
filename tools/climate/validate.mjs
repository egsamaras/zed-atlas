// Validate data/climate.json.
//  1. Against ERA5 city normals (Open-Meteo archive, 2011-2020 daily means, ~150 major cities in
//     36 countries, weighted by rough metro population; data/raw/era5_city_normals.json, a copy of
//     the realism study's reference). Per country it reports:
//       MAE    ours vs the ERA5 population-weighted mean, over the 12 months
//       bias   mean(ours - ERA5)
//       grid   the same comparison but with GHCN_CAMS read at the ERA5 cities (lapse-adjusted to
//              each city's elevation), with ERA5's weights: the gridded data's own error,
//              separated from the difference in weighting
//       before the old model (annual tempC + latitude cosine) vs ERA5
//     ERA5 2011-2020 runs about 0.2-0.4 degC warmer than a 1991-2020 normal, so a small negative
//     bias is expected.
//  2. The brief's checks (Russia and Canada annual > 0, UK Jan > 2, Japan Jul > 22, Brazil's warmest
//     month in Jan-Mar, Australia's coldest in Jun-Aug) and seasonality for every country.
// Usage: node tools/climate/validate.mjs [--all]   (exit code 1 if a check fails)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadGrid, loadCellElevation, cellFor, townMonthly } from "./build.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const J = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), "utf8"));
const climate = J("data/climate.json").countries;
const rows = J("data/countries.json");
const era5 = J("data/raw/era5_city_normals.json");
const byIso3 = new Map(rows.map((r) => [r.iso3, r]));
const g = loadGrid("ghcncams_1991-2020", { maxPlausible: 42 });
const zCell = loadCellElevation(g);

const MS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const oldModel = (r, m) => {
  const lat = r.capital.lat;
  const amp = Math.min(16, Math.max(0, 0.28 * Math.abs(lat) - 2)) * (r.island ? 0.5 : 1);
  return r.tempC - amp * Math.sign(lat) * Math.cos((2 * Math.PI * (MS[m] + 14 - 15)) / 365);
};
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const mae = (a, b) => mean(a.map((x, k) => Math.abs(x - b[k])));
const f1 = (x, w = 5) => (x >= 0 && w > 4 ? " " : "") + x.toFixed(1);
const pad = (s, n) => String(s).padStart(n);

// ---------- 1. ERA5 ----------
const agg = new Map();
const points = [];
for (const v of Object.values(era5)) {
  const a = agg.get(v.iso) || agg.set(v.iso, { w: 0, era: new Array(12).fill(0), grid: new Array(12).fill(0), raw: new Array(12).fill(0), cities: [] }).get(v.iso);
  const hit = cellFor(g, v.lat, v.lon);
  const gm = townMonthly(g, zCell, hit.cell, v.elev), raw = g.monthly(hit.cell);
  a.w += v.w;
  v.monthly.forEach((t, m) => { a.era[m] += t * v.w; a.grid[m] += gm[m] * v.w; a.raw[m] += raw[m] * v.w; });
  a.cities.push({ name: v.name, err: mean(gm.map((x, m) => x - v.monthly[m])) });
  points.push({ raw: mean(raw.map((x, m) => Math.abs(x - v.monthly[m]))), adj: mean(gm.map((x, m) => Math.abs(x - v.monthly[m]))) });
}
const res = [];
for (const [iso, a] of agg) {
  const r = byIso3.get(iso);
  const ours = climate[r.key].monthly;
  const era = a.era.map((x) => x / a.w), grid = a.grid.map((x) => x / a.w), raw = a.raw.map((x) => x / a.w);
  const old = era.map((_, m) => oldModel(r, m));
  res.push({
    iso, name: r.name, pop: r.pop, ours, era,
    mae: mae(ours, era), bias: mean(ours.map((x, m) => x - era[m])), maxErr: Math.max(...ours.map((x, m) => Math.abs(x - era[m]))),
    rawMae: mae(raw, era), gridMae: mae(grid, era), gridBias: mean(grid.map((x, m) => x - era[m])), oldMae: mae(old, era),
    worstCity: a.cities.sort((p, q) => Math.abs(q.err) - Math.abs(p.err))[0],
  });
}
res.sort((a, b) => b.mae - a.mae);
console.log(`ERA5 comparison (${res.length} countries, ${Object.keys(era5).length} cities; degC; sorted by MAE)`);
console.log("iso  country                 MAE   bias  maxErr | grid MAE  bias | before MAE | worst ERA5 city (grid - ERA5, annual)");
for (const x of res) {
  console.log(`${x.iso}  ${x.name.slice(0, 22).padEnd(22)} ${pad(x.mae.toFixed(2), 5)} ${pad(f1(x.bias), 6)} ${pad(x.maxErr.toFixed(1), 6)} | ${pad(x.gridMae.toFixed(2), 8)} ${pad(f1(x.gridBias), 5)} | ${pad(x.oldMae.toFixed(2), 10)} | ${x.worstCity.name} ${f1(x.worstCity.err)}`);
}
const W = res.reduce((s, x) => s + x.pop, 0);
const summary = (k) => [mean(res.map((x) => x[k])), res.reduce((s, x) => s + x[k] * x.pop, 0) / W];
const [m1, p1] = summary("mae"), [m2, p2] = summary("gridMae"), [m3, p3] = summary("oldMae");
console.log(`overall MAE: ours ${m1.toFixed(2)} (pop-weighted ${p1.toFixed(2)}) | grid at ERA5 cities ${m2.toFixed(2)} (${p2.toFixed(2)}) | before ${m3.toFixed(2)} (${p3.toFixed(2)})`);
console.log(`city points (${points.length}): GHCN_CAMS cell vs ERA5 MAE ${mean(points.map((p) => p.raw)).toFixed(2)} raw, ${mean(points.map((p) => p.adj)).toFixed(2)} lapse-adjusted; by country (ERA5 weights) ${summary("rawMae")[0].toFixed(2)} raw, ${m2.toFixed(2)} adjusted`);
console.log(`overall bias: ${mean(res.map((x) => x.bias)).toFixed(2)}; countries with MAE > 3: ${res.filter((x) => x.mae > 3).map((x) => x.iso).join(", ") || "none"}; |annual error| > 3: ${res.filter((x) => Math.abs(x.bias) > 3).map((x) => x.iso).join(", ") || "none"}`);

// ---------- 2. checks ----------
const C = (iso) => climate[byIso3.get(iso).key];
const argmax = (a) => a.indexOf(Math.max(...a)), argmin = (a) => a.indexOf(Math.min(...a));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const checks = [
  ["Russia annual > 0 degC", C("RUS").annual > 0, `${C("RUS").annual}`],
  ["Canada annual > 0 degC", C("CAN").annual > 0, `${C("CAN").annual}`],
  ["UK January > 2 degC", C("GBR").monthly[0] > 2, `${C("GBR").monthly[0]}`],
  ["Japan July > 22 degC", C("JPN").monthly[6] > 22, `${C("JPN").monthly[6]}`],
  ["Brazil warmest month in Jan-Mar", argmax(C("BRA").monthly) <= 2, MON[argmax(C("BRA").monthly)]],
  ["Australia coldest month in Jun-Aug", [5, 6, 7].includes(argmin(C("AUS").monthly)), MON[argmin(C("AUS").monthly)]],
  [`all ${rows.length} keys present`, rows.every((r) => climate[r.key]) && Object.keys(climate).length === rows.length, `${Object.keys(climate).length}`],
  ["every monthly value in -50..40 degC", Object.values(climate).every((c) => c.monthly.length === 12 && c.monthly.every((t) => t >= -50 && t <= 40)), ""],
];
// Seasonality: outside the tropics the coldest month falls in the local winter.
const bad = [];
for (const r of rows) {
  const c = climate[r.key], lat = r.capital.lat;
  if (Math.abs(lat) < 23.5 || r.key === "010") continue;
  const k = argmin(c.monthly);
  const winter = lat > 0 ? [11, 0, 1, 2] : [5, 6, 7, 8];
  if (!winter.includes(k)) bad.push(`${r.name} coldest ${MON[k]}`);
}
checks.push(["extratropical coldest month in local winter", bad.length === 0, bad.join("; ") || `${rows.filter((r) => Math.abs(r.capital.lat) >= 23.5).length - 1} countries`]);
console.log("\nchecks");
for (const [name, ok, detail] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `: ${detail}` : ""}`);

// ---------- 3. change from the old annual tempC ----------
const diffs = rows.filter((r) => r.key !== "010").map((r) => ({ name: r.name, old: r.tempC, now: climate[r.key].annual, d: climate[r.key].annual - r.tempC }));
diffs.sort((a, b) => Math.abs(b.d) - Math.abs(a.d));
console.log(`\nannual vs old tempC: mean |change| ${mean(diffs.map((x) => Math.abs(x.d))).toFixed(1)} degC; largest: ` +
  diffs.slice(0, process.argv.includes("--all") ? diffs.length : 12).map((x) => `${x.name} ${x.old}->${x.now}`).join(", "));
const cov = rows.map((r) => [r.name, climate[r.key].popCovered, climate[r.key].nCities]).sort((a, b) => a[1] - b[1]);
console.log(`popCovered: median ${cov[cov.length >> 1][1]}; lowest: ${cov.slice(0, 8).map(([n, p, k]) => `${n} ${p} (${k})`).join(", ")}`);
process.exitCode = checks.every((c) => c[1]) ? 0 : 1;
