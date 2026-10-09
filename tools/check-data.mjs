// Sanity checks for data/countries.json, data/airports.json and data/sea.json.
// Usage: node tools/check-data.mjs          (prints report; exit code 1 on hard errors)
//
// Realism package 3 (SPEC §11.5): data/countries.json holds the 177 rows of the 110m geometries (data/country-ids.txt)
// plus the small countries the map is too coarse to draw, rows with `point: true` (keys outside country-ids.txt). A point
// row also carries `landBorders` (its land neighbours, keys; the map cannot give them) and `src` (the source of each
// value); neither reaches ZDATA. Geometry checks (polygon area, map neighbours, capital inside its polygon) apply to the
// geometry rows only; point rows get their own checks (no geometry, island flag against landBorders, airports near
// the capital).
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import * as topojson from "topojson-client";
import { geoContains, geoArea } from "d3-geo";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));

const topo = read("data/countries-110m.json");
const countries = read("data/countries.json");
const airports = read("data/airports.json");
const seaPath = join(root, "data/sea.json");
const sea = existsSync(seaPath) ? read("data/sea.json") : null;
const idLines = readFileSync(join(root, "data/country-ids.txt"), "utf8").trim().split("\n");

const errors = [];
const warns = [];
const err = (m) => errors.push(m);
const warn = (m) => warns.push(m);
const fmt = (n) => n.toLocaleString("en-US", { maximumFractionDigits: 2 });
const R = 6371.0088;
const haversineKm = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180, h = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

// ---------- keys ----------
const geoms = topo.objects.countries.geometries;
const keyOf = (g) => (g.id != null ? String(g.id) : g.properties.name);
const topoKeys = geoms.map(keyOf);
const listKeys = idLines.map((l) => {
  const [id, name] = l.split("|");
  return id === "NOID" ? name : id;
});
if (JSON.stringify([...topoKeys].sort()) !== JSON.stringify([...listKeys].sort()))
  err("country-ids.txt does not match topojson keys");

const byKey = new Map();
for (const c of countries) {
  if (byKey.has(c.key)) err(`duplicate key ${c.key}`);
  byKey.set(c.key, c);
}
const isPoint = (c) => c.point === true;
const geoRows = countries.filter((c) => !isPoint(c)), pointRows = countries.filter(isPoint);
for (const k of listKeys) if (!byKey.has(k)) err(`missing country ${k}`);
for (const c of countries) {
  if (c.point != null && c.point !== true) err(`${c.key}.point must be true or absent`);
  if (isPoint(c)) { if (listKeys.includes(c.key)) err(`point row ${c.key} has a map geometry`); }
  else if (!listKeys.includes(c.key)) err(`unknown country key ${c.key} (a row without geometry needs point: true)`);
}
if (geoRows.length !== listKeys.length) err(`geometry rows ${geoRows.length} != ${listKeys.length}`);
if (countries.length !== listKeys.length + pointRows.length) err(`count ${countries.length} != ${listKeys.length} + ${pointRows.length}`);
// rows of the file: the geometry rows (in name order, as before), then the point rows sorted by key (SPEC §11.5.2)
const sortedByKey = pointRows.every((c, i) => i === 0 || pointRows[i - 1].key < c.key);
if (!sortedByKey || (pointRows.length && countries.findIndex(isPoint) !== geoRows.length))
  err("the point rows must follow the geometry rows, sorted by key");

// ---------- schema ----------
const NUM = ["pop", "areaKm2", "urbanPct", "gdpPcUsd", "milIndex", "healthIndex", "govIndex", "gunsPer100", "tempC", "airPaxM"];
const STR = ["key", "name", "iso3", "region", "subregion"];
const iso3Seen = new Set();
for (const c of countries) {
  for (const f of STR) if (typeof c[f] !== "string" || !c[f]) err(`${c.key}.${f} not a non-empty string`);
  for (const f of NUM) if (typeof c[f] !== "number" || !Number.isFinite(c[f])) err(`${c.key}.${f} not a finite number`);
  if (!Number.isInteger(c.pop) || c.pop <= 0) err(`${c.key}.pop not a positive integer`);
  if (typeof c.island !== "boolean") err(`${c.key}.island not boolean`);
  for (const f of ["milIndex", "healthIndex", "govIndex"]) if (c[f] < 0 || c[f] > 1) err(`${c.key}.${f} out of [0,1]`);
  if (c.urbanPct < 0 || c.urbanPct > 100) err(`${c.key}.urbanPct out of range`);
  if (c.areaKm2 <= 0 || c.gdpPcUsd <= 0 || c.gunsPer100 < 0 || c.airPaxM < 0) err(`${c.key} negative/zero numeric`);
  const cap = c.capital;
  if (!cap || typeof cap.name !== "string" || typeof cap.lat !== "number" || typeof cap.lon !== "number" ||
      Math.abs(cap.lat) > 90 || Math.abs(cap.lon) > 180) err(`${c.key}.capital invalid`);
  if (!Array.isArray(c.extraLinks)) err(`${c.key}.extraLinks not array`);
  if (!/^[A-Z]{3}$/.test(c.iso3)) err(`${c.key}.iso3 bad format ${c.iso3}`);
  if (iso3Seen.has(c.iso3)) err(`duplicate iso3 ${c.iso3}`);
  iso3Seen.add(c.iso3);
  const known = [...NUM, ...STR, "island", "capital", "extraLinks", ...(isPoint(c) ? ["point", "landBorders", "src"] : [])];
  const extra = Object.keys(c).filter((k) => !known.includes(k));
  if (extra.length) warn(`${c.key} has extra fields ${extra}`);
}

// ---------- point rows: landBorders, src ----------
const UNINHABITED = ["010", "260"];
for (const c of pointRows) {
  if (!Array.isArray(c.landBorders)) { err(`${c.key}.landBorders not array`); continue; }
  if (new Set(c.landBorders).size !== c.landBorders.length) err(`${c.key} duplicate landBorders`);
  for (const k of c.landBorders) {
    if (!byKey.has(k)) err(`${c.key} landBorder to unknown ${k}`);
    else if (UNINHABITED.includes(k)) err(`${c.key} landBorder to uninhabited ${k}`);
    if (k === c.key) err(`${c.key} borders itself`);
    if (c.extraLinks.includes(k)) err(`${c.key}: ${k} is both a land border and a link`);
  }
  if (c.island && c.landBorders.length) err(`${c.name}: island=true but has landBorders ${c.landBorders}`);
  if (!c.island && !c.landBorders.length) warn(`${c.name}: island=false with no landBorders`);
  if (!c.src || typeof c.src !== "object") err(`${c.key}.src missing`);
  else for (const f of [...NUM.filter((f) => f !== "tempC"), "capital"]) if (typeof c.src[f] !== "string" || !c.src[f]) err(`${c.key}.src.${f} missing`);
}
for (const c of geoRows) if ("landBorders" in c || "src" in c) err(`${c.key}: landBorders and src belong to point rows only`);

// ---------- extraLinks ----------
for (const c of countries) {
  for (const k of c.extraLinks) {
    if (!byKey.has(k)) err(`${c.key} extraLink to unknown ${k}`);
    else if (!byKey.get(k).extraLinks.includes(c.key)) err(`extraLink ${c.key}->${k} not symmetric`);
    if (k === c.key) err(`${c.key} links to itself`);
  }
  if (new Set(c.extraLinks).size !== c.extraLinks.length) err(`${c.key} duplicate extraLinks`);
}

// ---------- geometry helpers ----------
const features = new Map(topojson.feature(topo, topo.objects.countries).features.map((f) => [keyOf(f), f]));
const nbIdx = topojson.neighbors(geoms);
const neighbors = new Map(geoms.map((g, i) => [keyOf(g), nbIdx[i].map((j) => keyOf(geoms[j]))]));

function rings(f) {
  const g = f.geometry;
  return g.type === "Polygon" ? g.coordinates : g.coordinates.flat();
}
// distance (km) from point to feature boundary, 0 if inside (local equirectangular approx)
function distToFeature(lon, lat, f) {
  if (geoContains(f, [lon, lat])) return 0;
  const kx = Math.cos((lat * Math.PI) / 180) * (Math.PI / 180) * R;
  const ky = (Math.PI / 180) * R;
  const P = ([x, y]) => {
    let dx = x - lon;
    if (dx > 180) dx -= 360;
    if (dx < -180) dx += 360;
    return [dx * kx, (y - lat) * ky];
  };
  let best = Infinity;
  for (const ring of rings(f)) {
    for (let i = 0; i + 1 < ring.length; i++) {
      const [ax, ay] = P(ring[i]);
      const [bx, by] = P(ring[i + 1]);
      const vx = bx - ax, vy = by - ay;
      const L = vx * vx + vy * vy;
      let t = L ? -(ax * vx + ay * vy) / L : 0;
      t = Math.max(0, Math.min(1, t));
      const d = Math.hypot(ax + t * vx, ay + t * vy);
      if (d < best) best = d;
    }
  }
  return best;
}
function containingKey(lon, lat) {
  for (const [k, f] of features) if (geoContains(f, [lon, lat])) return k;
  return null;
}

// ---------- stats ----------
const sum = (a, f) => a.reduce((s, x) => s + f(x), 0);
console.log(`countries: ${countries.length}   airports: ${airports.length}`);
console.log(`total pop: ${fmt(sum(countries, (c) => c.pop) / 1e9)} B   total airPaxM: ${fmt(sum(countries, (c) => c.airPaxM))}`);

const top = (f, n) => [...countries].sort((a, b) => b[f] - a[f]).slice(0, n);
console.log("\nTop 25 by pop:");
top("pop", 25).forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)} ${c.name.padEnd(28)} ${fmt(c.pop / 1e6).padStart(9)} M`));
console.log("\nTop 15 by airPaxM:");
top("airPaxM", 15).forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)} ${c.name.padEnd(28)} ${fmt(c.airPaxM).padStart(9)}`));
console.log("\nTop 15 by gunsPer100:");
top("gunsPer100", 15).forEach((c, i) => console.log(`  ${String(i + 1).padStart(2)} ${c.name.padEnd(28)} ${fmt(c.gunsPer100).padStart(9)}`));

console.log("\nRegion totals (pop M / countries / airPaxM):");
const regions = {};
for (const c of countries) {
  const r = (regions[c.region] ??= { pop: 0, n: 0, air: 0, subs: {} });
  r.pop += c.pop; r.n++; r.air += c.airPaxM;
  r.subs[c.subregion] = (r.subs[c.subregion] || 0) + c.pop;
}
for (const [r, v] of Object.entries(regions).sort((a, b) => b[1].pop - a[1].pop)) {
  console.log(`  ${r.padEnd(12)} ${fmt(v.pop / 1e6).padStart(9)} M  n=${String(v.n).padStart(3)}  air=${fmt(v.air)}`);
  for (const [s, p] of Object.entries(v.subs).sort((a, b) => b[1] - a[1])) console.log(`      ${s.padEnd(28)} ${fmt(p / 1e6).padStart(9)} M`);
}

console.log("\nMin / max per numeric field:");
for (const f of NUM) {
  const s = [...countries].sort((a, b) => a[f] - b[f]);
  const lo = s[0], hi = s[s.length - 1];
  console.log(`  ${f.padEnd(12)} min ${String(lo[f]).padStart(10)} (${lo.name})   max ${String(hi[f]).padStart(10)} (${hi.name})`);
}

// ---------- outliers ----------
console.log("\nOutliers / consistency warnings:");
// gdp vs health/gov: regress index on log10(gdp)
function fitResid(f) {
  const xs = countries.map((c) => Math.log10(c.gdpPcUsd)), ys = countries.map((c) => c[f]);
  const n = xs.length, mx = sum(xs, (x) => x) / n, my = sum(ys, (y) => y) / n;
  let sxy = 0, sxx = 0;
  xs.forEach((x, i) => { sxy += (x - mx) * (ys[i] - my); sxx += (x - mx) ** 2; });
  const b = sxy / sxx, a = my - b * mx;
  const res = countries.map((c, i) => ys[i] - (a + b * xs[i]));
  const sd = Math.sqrt(sum(res, (r) => r * r) / n);
  return { a, b, res, sd };
}
for (const f of ["healthIndex", "govIndex"]) {
  const { a, b, res, sd } = fitResid(f);
  countries.forEach((c, i) => {
    if (Math.abs(res[i]) > 2.2 * sd)
      warn(`${f} vs GDP: ${c.name} ${f}=${c[f]} gdp=${c.gdpPcUsd} expected~${(a + b * Math.log10(c.gdpPcUsd)).toFixed(2)}`);
  });
}
// tempC vs latitude of capital (crude: T ~ 28 - k*(|lat|-15)+)
for (const c of countries) {
  const al = Math.abs(c.capital.lat);
  const exp = al < 15 ? 26.5 : 26.5 - 0.62 * (al - 15);
  if (Math.abs(c.tempC - exp) > 11) warn(`tempC vs latitude: ${c.name} tempC=${c.tempC} capital lat=${c.capital.lat} crude expected~${exp.toFixed(1)}`);
}
// density sanity (geometry rows; the small countries are dense by nature and listed below)
for (const c of geoRows) {
  const d = c.pop / c.areaKm2;
  if (d > 1500 || (d < 0.5 && c.key !== "010" && c.key !== "260")) warn(`density: ${c.name} ${d.toFixed(1)}/km2`);
}
// polygon area vs areaKm2
for (const c of geoRows) {
  const f = features.get(c.key);
  const a = geoArea(f) * R * R;
  const ratio = a / c.areaKm2;
  if (ratio < 0.6 || ratio > 1.6) warn(`area: ${c.name} areaKm2=${fmt(c.areaKm2)} map polygon=${fmt(Math.round(a))} (x${ratio.toFixed(2)})`);
}
// island flag vs neighbors
for (const c of geoRows) {
  const nb = neighbors.get(c.key);
  if (c.island && nb.length) warn(`island=true but has map neighbors: ${c.name} -> ${nb.map((k) => byKey.get(k)?.name)}`);
  if (!c.island && nb.length === 0) warn(`island=false with zero map neighbors: ${c.name} (extraLinks: ${c.extraLinks})`);
}
// capital location
for (const c of geoRows) {
  const d = distToFeature(c.capital.lon, c.capital.lat, features.get(c.key));
  if (d > 60) {
    const inK = containingKey(c.capital.lon, c.capital.lat);
    warn(`capital ${c.capital.name} (${c.name}) is ${d.toFixed(0)} km from its polygon${inK ? `; inside ${byKey.get(inK)?.name}` : ""}`);
  } else if (d > 5) {
    const inK = containingKey(c.capital.lon, c.capital.lat);
    if (inK) warn(`capital ${c.capital.name} (${c.name}) falls inside ${byKey.get(inK)?.name} polygon (${d.toFixed(0)} km from own)`);
  }
}
// sum checks
const totalPop = sum(countries, (c) => c.pop);
if (totalPop < 7.85e9 || totalPop > 8.15e9) warn(`total pop ${fmt(totalPop / 1e9)}B outside 7.85-8.15B`);

// ---------- airports ----------
const iataSeen = new Set();
const apSum = new Map();
const apCount = new Map();
for (const a of airports) {
  for (const f of ["iata", "name", "city", "key"]) if (typeof a[f] !== "string" || !a[f]) err(`airport ${a.iata}.${f} invalid`);
  for (const f of ["lat", "lon", "paxM"]) if (typeof a[f] !== "number" || !Number.isFinite(a[f])) err(`airport ${a.iata}.${f} invalid`);
  if (!/^[A-Z]{3}$/.test(a.iata)) err(`airport bad iata ${a.iata}`);
  if (iataSeen.has(a.iata)) err(`duplicate iata ${a.iata}`);
  iataSeen.add(a.iata);
  if (!byKey.has(a.key)) { err(`airport ${a.iata} unknown key ${a.key}`); continue; }
  if (!(a.paxM > 0)) err(`airport ${a.iata} paxM <= 0`);
  if (a.src != null && (typeof a.src !== "object" || typeof a.src.source !== "string")) err(`airport ${a.iata}.src must be {source, ...}`);
  apSum.set(a.key, (apSum.get(a.key) || 0) + a.paxM);
  apCount.set(a.key, (apCount.get(a.key) || 0) + 1);
  if (isPoint(byKey.get(a.key))) {
    // a small country has no polygon: the airport must lie near its capital (Cabo Verde's Sal is 200 km from Praia)
    const cap = byKey.get(a.key).capital;
    const km = haversineKm(cap.lat, cap.lon, a.lat, a.lon);
    if (km > 300) err(`airport ${a.iata} (${a.city}) is ${km.toFixed(0)} km from ${byKey.get(a.key).name}'s capital`);
    continue;
  }
  const d = distToFeature(a.lon, a.lat, features.get(a.key));
  if (d > 60) {
    const inK = containingKey(a.lon, a.lat);
    warn(`airport ${a.iata} (${a.city}) ${d.toFixed(0)} km from ${byKey.get(a.key).name} polygon${inK ? `; inside ${byKey.get(inK).name}` : ""}`);
  }
}
for (const c of countries) {
  if (c.airPaxM >= 0.5 && !apCount.get(c.key)) err(`${c.name} airPaxM=${c.airPaxM} but no airport`);
  if (isPoint(c) && c.airPaxM > 0 && !apCount.get(c.key)) err(`${c.name} (small country) airPaxM=${c.airPaxM} but no airport`);
  if (isPoint(c) && apCount.get(c.key) && Math.abs((apSum.get(c.key) || 0) - c.airPaxM) > 0.005) err(`${c.name}: airPaxM ${c.airPaxM} is not the sum of its airports (${fmt(apSum.get(c.key))})`);
  const s = apSum.get(c.key) || 0;
  if (s > c.airPaxM + 1e-9) err(`${c.name}: airports sum ${fmt(s)} > airPaxM ${c.airPaxM}`);
}
console.log(`\nairports: ${airports.length}, countries with airports: ${apCount.size}, paxM total ${fmt(sum(airports, (a) => a.paxM))}`);
console.log("Countries without airports:", countries.filter((c) => !apCount.get(c.key)).map((c) => `${c.name}(${c.airPaxM})`).join(", "));
console.log("Airport share of country airPaxM (lowest 10):");
countries.filter((c) => apSum.get(c.key)).map((c) => [c, apSum.get(c.key) / c.airPaxM])
  .sort((a, b) => a[1] - b[1]).slice(0, 10)
  .forEach(([c, r]) => console.log(`  ${c.name.padEnd(28)} ${(r * 100).toFixed(0)}% (${fmt(apSum.get(c.key))} / ${c.airPaxM})`));

// ---------- small countries ----------
console.log(`\nSmall countries (point rows, drawn as dots): ${pointRows.length}, ${fmt(sum(pointRows, (c) => c.pop) / 1e6)} M people, airPaxM ${fmt(sum(pointRows, (c) => c.airPaxM))}`);
for (const c of pointRows) console.log(`  ${c.key} ${c.iso3} ${c.name.padEnd(32)} ${fmt(c.pop).padStart(10)}  ${fmt(c.pop / c.areaKm2).padStart(7)}/km2  air ${String(c.airPaxM).padStart(5)}` +
  `${c.landBorders.length ? `  land ${c.landBorders.map((k) => byKey.get(k)?.iso3).join(",")}` : ""}${c.extraLinks.length ? `  link ${c.extraLinks.map((k) => byKey.get(k)?.iso3).join(",")}` : ""}`);

// ---------- sea routes (data/sea.json, SPEC §11.4.1; test/data.test.mjs checks them in full) ----------
if (sea) {
  const iso = new Set(countries.map((c) => c.iso3));
  const routes = Array.isArray(sea.routes) ? sea.routes : [];
  for (const f of ["about", "source", "licence", "method"]) if (typeof sea[f] !== "string" || !sea[f]) err(`sea.json: ${f} missing`);
  routes.forEach((r, k) => {
    const what = `sea route ${r.a}-${r.b}`;
    if (!iso.has(r.a) || !iso.has(r.b)) err(`${what}: unknown country`);
    if (!(r.a < r.b)) err(`${what}: a must sort before b`);
    if (k && !(routes[k - 1].a < r.a || (routes[k - 1].a === r.a && routes[k - 1].b < r.b))) err(`${what}: routes not sorted / duplicate`);
    if (!["ferry", "boat"].includes(r.kind)) err(`${what}: kind ${r.kind}`);
    const v = r.vol || {}, ks = Object.keys(v);
    if (!ks.length || ks.some((x) => x !== r.a && x !== r.b)) err(`${what}: vol keys ${ks}`);
    if (r.kind === "ferry" && ks.length !== 2) err(`${what}: a ferry lists both directions`);
    for (const x of ks) if (!(v[x] === null || (typeof v[x] === "number" && Number.isFinite(v[x]) && v[x] > 0))) err(`${what}: vol ${x} = ${v[x]}`);
    if (ks.some((x) => typeof v[x] === "number") && !(typeof r.volSource === "string" && r.volSource)) err(`${what}: volSource missing`);
    if ("estimate" in r && !(r.estimate === true && typeof r.volSource === "string")) err(`${what}: estimate must be true and sit beside a volSource`);
    for (const p of [r.portA, r.portB]) if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) err(`${what}: bad port`);
    if (typeof r.source !== "string" || !r.source) err(`${what}: source missing`);
  });
  const nk = (k) => routes.filter((r) => r.kind === k).length;
  console.log(`\nsea routes: ${routes.length} (${nk("ferry")} ferry, ${nk("boat")} boat; ${routes.filter((r) => Object.keys(r.vol || {}).length === 1).length} one-way; ` +
    `${routes.filter((r) => Object.values(r.vol || {}).some((x) => typeof x === "number")).length} with a sourced volume, ` +
    `${routes.filter((r) => r.estimate === true).length} of them design estimates not re-checked)`);
} else warn("data/sea.json missing");

// ---------- sub-national regions (data/regions.json, SPEC §12.2; test/regions.test.mjs checks them in full) ----------
const regPath = join(root, "data/regions.json");
if (existsSync(regPath)) {
  const rd = read("data/regions.json");
  const regs = Array.isArray(rd.regions) ? rd.regions : [];
  const byIso3 = new Map(countries.map((c) => [c.iso3, c]));
  const iata = new Map(airports.map((a) => [a.iata, a]));
  const routeKeys = new Set(sea ? sea.routes.map((r) => `${r.a}-${r.b}`) : []);
  const ids = new Map();
  const per = new Map();
  for (const r of regs) {
    const c = byIso3.get(r.iso3);
    if (!c) { err(`region ${r.id}: unknown country ${r.iso3}`); continue; }
    if (c.point === true) err(`region ${r.id}: ${r.iso3} is a point country`);
    if (ids.has(r.id)) err(`region id ${r.id} repeated`);
    ids.set(r.id, r);
    if (!Array.isArray(r.units) || !r.units.includes(r.id)) err(`region ${r.id}: its id is not one of its units`);
    if (typeof r.name !== "string" || !r.name.trim()) err(`region ${r.id}: no name`);
    if (!Number.isInteger(r.pop) || r.pop <= 0 || !Number.isInteger(r.areaKm2) || r.areaKm2 <= 0) err(`region ${r.id}: pop/areaKm2`);
    if (!Array.isArray(r.tMonthly) || r.tMonthly.length !== 12 || !r.tMonthly.every(Number.isFinite)) err(`region ${r.id}: tMonthly`);
    for (const a of r.airports || []) if (iata.get(a)?.key !== c.key) err(`region ${r.id}: airport ${a} is not one of ${r.iso3}'s`);
    for (const p of r.ports || []) if (!routeKeys.has(p) || !p.split("-").includes(r.iso3)) err(`region ${r.id}: port ${p} is not a sea route of ${r.iso3}`);
    (per.get(r.iso3) || per.set(r.iso3, []).get(r.iso3)).push(r);
  }
  for (const [iso3, rs] of per) {
    const c = byIso3.get(iso3);
    const sumPop = rs.reduce((s, r) => s + r.pop, 0), sumArea = rs.reduce((s, r) => s + r.areaKm2, 0);
    if (sumPop !== c.pop) err(`regions of ${iso3}: people ${sumPop} != ${c.pop}`);
    if (Math.abs(sumArea - c.areaKm2) > 1) err(`regions of ${iso3}: area ${sumArea} != ${c.areaKm2}`);
    if (rs.length < 2 || rs.length > 24) err(`${iso3}: ${rs.length} regions (2-24)`);
    if (new Set(rs.map((r) => r.name)).size !== rs.length) err(`${iso3}: region names repeat`);
    if (rs.filter((r) => r.capital).length !== 1) err(`${iso3}: ${rs.filter((r) => r.capital).length} capital regions`);
  }
  if (regs.length > 300) err(`${regs.length} regions (at most 300)`);
  const units = regs.flatMap((r) => r.units || []);
  if (new Set(units).size !== units.length) err("a unit sits in two regions");
  for (const [a, b, , , bandA, bandB, kind] of rd.adj || []) {
    if (!ids.has(a) || !ids.has(b) || !(a < b)) err(`adj ${a}-${b}: unknown or unordered`);
    else if (bandA > ids.get(a).pop || bandB > ids.get(b).pop) err(`adj ${a}-${b}: band above its side's people`);
    if (kind !== 0 && kind !== 1) err(`adj ${a}-${b}: kind ${kind}`);
  }
  const fsum = new Map();
  for (const [id, nb, f] of rd.borders || []) {
    if (!ids.has(id) || !byIso3.has(nb)) { err(`border ${id} ${nb}: unknown`); continue; }
    const k = `${ids.get(id).iso3}-${nb}`;
    fsum.set(k, (fsum.get(k) || 0) + f);
  }
  for (const [k, s] of fsum) if (Math.abs(s - 1) > 1e-4) err(`border attachments ${k} sum to ${s}`);
  const big = [...per].sort((a, b) => b[1].length - a[1].length).slice(0, 6).map(([k, rs]) => `${k} ${rs.length}`).join(", ");
  console.log(`\nregions: ${regs.length} in ${per.size} split countries (most: ${big}); ${(rd.adj || []).length} internal adjacencies ` +
    `(${(rd.adj || []).filter((a) => a[6] === 1).length} straits), ${(rd.borders || []).length} border attachments, ${(rd.links || []).length} links, ` +
    `${regs.filter((r) => r.airports.length).length} regions with an airport, ${regs.filter((r) => r.ports.length).length} with a sea port; ` +
    `${Object.values(rd.excluded || {}).flat().length} units excluded; ${Buffer.byteLength(readFileSync(regPath))} bytes`);
}

console.log(`\n${warns.length} warnings:`);
warns.forEach((w) => console.log("  W " + w));
console.log(`\n${errors.length} errors:`);
errors.forEach((e) => console.log("  E " + e));
process.exitCode = errors.length ? 1 : 0;
