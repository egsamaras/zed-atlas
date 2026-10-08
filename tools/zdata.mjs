// tools/zdata.mjs: builds the ZDATA object (SPEC §4.1) from the files in data/.
// Usage as a module: `const zdata = await buildZData({root})`.
// Usage as a script: `node tools/zdata.mjs [--json out.json]` prints a summary.
import { readFileSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import topojson from "topojson-client";
import { geoCentroid, geoArea } from "d3-geo";

const UNINHABITED = ["010", "260"];
const NUMERIC = ["pop", "areaKm2", "urbanPct", "gdpPcUsd", "milIndex", "healthIndex", "govIndex", "gunsPer100", "tempC", "airPaxM"];
const R_EARTH = 6371;

// International share of airport passengers (SPEC §2.8): the engine's daily international departures are
// D_i = 1e6 · airPaxM_i / 730 · intlShare_i. Where an open national statistic is known it sets intlShare (international
// passengers / all passengers at the country's airports, arrivals plus departures, 2019); every other country keeps the
// area formula 1/(1 + (areaKm2/1.5e6)^0.8). The table fixes the outliers the realism study found (Japan was modelled at
// 267k departures a day against about 140k, Canada at 36k against about 95k) and the other large air markets where the
// formula is off by more than about 1.4x. It becomes `countries[i].intlShare`.
export const INTL_SHARE = Object.freeze({
  USA: 0.13, // BTS, 2019 traffic data for U.S. and foreign airlines: 811M domestic, 241M international passengers -> 241/(2·811+241)
  CAN: 0.43, // Statistics Canada, Airport activity 2019 (51-004-X): 162M enplaned+deplaned, 32.2M transborder + 37.3M other international
  JPN: 0.33, // MLIT airport management survey 2019 (空港管理状況調書): 103.3M international of about 310M airport passengers
  RUS: 0.30, // Rosaviatsia 2019: Russian airlines 73.0M domestic, 55.3M international passengers (foreign airlines add international traffic)
  BRA: 0.11, // ANAC 2019: 95.3M domestic passengers; 119.4M including foreign airlines -> 24.1M international, 24.1/(2·95.3+24.1)
  AUS: 0.25, // BITRE 2019: 64.1M domestic passengers, 42.5M international -> 42.5/(2·64.1+42.5)
  IND: 0.20, // Airports Authority of India, traffic 2019-20: 341.1M airport passengers, about 67M of them international
});

// Overseas-territory borders (SPEC §4.1 step 4). A neighbour pair whose shared border lies only on a minor
// polygon of one country, more than OVERSEAS_KM from that country's largest polygon, is a map artefact: the
// 110m France feature includes French Guiana, so France "touched" Brazil and Suriname and a South American
// outbreak walked straight into Europe. Such pairs are dropped from `neighbors` unless BORDER_ALLOW keeps them.
// Every off-main border in the 110m data (distance from the border's polygon to the main landmass):
//   FRA-BRA, FRA-SUR   6517 km  French Guiana, an overseas department across the Atlantic: DROPPED.
//   IDN-PNG            1298 km  Papua, on New Guinea: kept (allow-listed). An integral, populated province.
//   IDN-TLS            1045 km  West Timor: kept (allow-listed), as above.
//   MYS-THA             603 km  Peninsular Malaysia (Malaysian Borneo is the larger polygon): kept.
//   RUS-POL, RUS-LTU    371 km  Kaliningrad: kept. A real Russian land border a few hundred km from Russia proper.
//   GBR-IRL              59 km  Northern Ireland: kept.
//   AGO-COG              38 km  Cabinda: kept.
//   TUR-BGR, TUR-GRC     23 km  East Thrace: kept.
// USA-CAN is never flagged: besides Alaska, the US border with Canada runs along the contiguous states, which are
// the main polygon. Allow-listed pairs are kept whatever the distance, so lowering OVERSEAS_KM cannot cut Indonesia
// off from New Guinea or Timor.
export const OVERSEAS_KM = 1500;
export const BORDER_ALLOW = new Set(["IDN-PNG", "IDN-TLS"]);

// Countries whose name takes the definite article in running text ("in the United States", "The Netherlands
// confirms ..."), by iso3, decided from the names in data/countries.json. Becomes `countries[i].the` (SPEC §4.1)
// and drives ZSim.nameOf. Names that read without an article are left off on purpose: Czechia, Côte d'Ivoire,
// Western Sahara, Northern Cyprus, Sudan, Ukraine, Lebanon, Palestine and Somaliland.
export const THE_ISO3 = Object.freeze([
  "BHS", // the Bahamas
  "CAF", // the Central African Republic
  "COD", // the Democratic Republic of the Congo
  "COG", // the Republic of the Congo
  "DOM", // the Dominican Republic
  "FLK", // the Falkland Islands
  "ATF", // the French Southern and Antarctic Lands (uninhabited; named on the map only)
  "GMB", // the Gambia
  "NLD", // the Netherlands
  "PHL", // the Philippines
  "SLB", // the Solomon Islands
  "ARE", // the United Arab Emirates
  "GBR", // the United Kingdom
  "USA", // the United States
]);

// Land border openness classes (SPEC §10.4.2), the values of `cls` in data/borders.json and ZDATA `borders`.
export const BORDER_CLASSES = Object.freeze(["open", "normal", "restricted", "closed"]);

// SPEC §10.4.3: once any ZDATA border pair carries a class, the pairs of class "closed" must be exactly the closed
// list (`closedBorders`, which carries the multipliers); throws otherwise. Pairs are ZDATA rows ({a, b} keys).
export function checkClosedClass(borders, closedBorders) {
  if (!borders.some((b) => b.cls != null)) return;
  const id = (x) => `${x.a}|${x.b}`;
  const byCls = new Set(borders.filter((b) => b.cls === "closed").map(id)), byList = new Set(closedBorders.map(id));
  const onlyCls = [...byCls].filter((k) => !byList.has(k)), onlyList = [...byList].filter((k) => !byCls.has(k));
  if (onlyCls.length || onlyList.length)
    throw new Error(`zdata: closed-class pairs and the closed list differ (class only: ${onlyCls.join(" ") || "none"}; list only: ${onlyList.join(" ") || "none"})`);
}

const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const round = (x, d) => { const k = 10 ** d; return Math.round(x * k) / k; };

function median(values) {
  const v = values.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLa = (lat2 - lat1) * r, dLo = (lon2 - lon1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}

function readCountryRows(root, log) {
  const main = join(root, "data/countries.json");
  if (existsSync(main)) return readJSON(main);
  const dir = join(root, "data");
  const parts = readdirSync(dir).filter((f) => /^countries\.part.*\.json$/.test(f)).sort();
  if (!parts.length) throw new Error("zdata: data/countries.json not found (and no data/countries.part*.json)");
  log(`zdata: countries.json missing, concatenating ${parts.join(", ")}`);
  return parts.flatMap((f) => readJSON(join(dir, f)));
}

// Polygons of a Polygon/MultiPolygon feature as coordinate arrays (one entry per polygon, rings inside).
const polygonsOf = (feature) => {
  const g = feature.geometry;
  return !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
};

// Index of the largest polygon (by spherical area) of a Polygon/MultiPolygon feature, or -1.
function largestPolygonIndex(feature) {
  let best = -1, bestA = -1;
  polygonsOf(feature).forEach((coords, k) => {
    let a = geoArea({ type: "Polygon", coordinates: coords });
    if (a > 2 * Math.PI) a = 4 * Math.PI - a; // defensive: wrongly wound ring
    if (a > bestA) { bestA = a; best = k; }
  });
  return best;
}

// Largest polygon (by spherical area) of a Polygon/MultiPolygon feature.
function largestPolygon(feature) {
  const k = largestPolygonIndex(feature);
  return k < 0 ? null : { type: "Polygon", coordinates: polygonsOf(feature)[k] };
}

// Shortest great-circle distance (km) between the outer-ring vertices of two polygons. The 110m rings are coarse,
// so vertex-to-vertex is close enough for a 1500 km threshold.
function polygonGapKm(a, b) {
  let m = Infinity;
  for (const [lon1, lat1] of a[0]) for (const [lon2, lat2] of b[0]) {
    const d = haversineKm(lat1, lon1, lat2, lon2);
    if (d < m) m = d;
  }
  return m;
}

// Neighbour pairs whose whole shared border lies on polygons of `side` other than its largest one, with the
// distance (km) from those polygons to that largest polygon. `side` and `other` are geometry indices; a pair can
// appear once per side. Order: side ascending, then other in topojson.neighbors order.
export function offMainBorders(topo) {
  const geoms = topo.objects.countries.geometries;
  const features = topojson.feature(topo, topo.objects.countries).features;
  const norm = (a) => (a < 0 ? ~a : a);
  const arcSets = geoms.map((g) => {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    return polys.map((poly) => new Set(poly.flat().map(norm)));
  });
  const nb = topojson.neighbors(geoms);
  const out = [];
  for (let i = 0; i < geoms.length; i++) {
    const main = largestPolygonIndex(features[i]);
    if (arcSets[i].length < 2 || main < 0) continue;
    for (const j of [...new Set(nb[i])]) {
      if (j === i) continue;
      const shared = new Set();
      for (const s of arcSets[j]) for (const a of s) shared.add(a);
      const polys = arcSets[i].map((s, k) => ([...s].some((a) => shared.has(a)) ? k : -1)).filter((k) => k >= 0);
      if (!polys.length || polys.includes(main)) continue;
      const coords = polygonsOf(features[i]);
      const km = Math.min(...polys.map((k) => polygonGapKm(coords[k], coords[main])));
      out.push({ side: i, other: j, polygons: polys, km: Math.round(km) });
    }
  }
  return out;
}

export async function buildZData({ root = process.cwd(), quiet = false } = {}) {
  root = resolve(root);
  const log = quiet ? () => {} : (m) => console.log(m);
  const warn = quiet ? () => {} : (m) => console.warn(m);

  // 1. inputs
  const topo = readJSON(join(root, "data/countries-110m.json"));
  const rows = readCountryRows(root, log);
  const aptPath = join(root, "data/airports.json");
  let aptRows = [];
  if (existsSync(aptPath)) aptRows = readJSON(aptPath);
  else warn("zdata: data/airports.json missing; using virtual airports only");

  // 2. order
  const geoms = topo.objects.countries.geometries;
  const keyOf = (g) => (g.id != null ? String(g.id) : g.properties.name);
  const rowByKey = new Map();
  for (const r of rows) {
    if (rowByKey.has(r.key)) throw new Error(`zdata: duplicate country row for key ${r.key}`);
    rowByKey.set(r.key, r);
  }
  const keys = geoms.map(keyOf);
  const keyToIndex = new Map();
  keys.forEach((k, i) => {
    if (keyToIndex.has(k)) throw new Error(`zdata: duplicate geometry key ${k}`);
    keyToIndex.set(k, i);
  });
  const missing = keys.filter((k) => !rowByKey.has(k));
  if (missing.length) throw new Error(`zdata: no country row for geometry key(s) ${missing.join(", ")}`);
  for (const k of rowByKey.keys()) if (!keyToIndex.has(k)) warn(`zdata: country row ${k} has no geometry; ignored`);

  const n = geoms.length;
  const inhabited = keys.map((k) => !UNINHABITED.includes(k));

  // 3. countries, with median fills for missing numeric attributes
  const base = keys.map((k) => ({ ...rowByKey.get(k) }));
  const groupMedian = (field, pred) => median(base.filter(pred).map((r) => r[field]));
  for (const r of base) {
    for (const f of NUMERIC) {
      if (typeof r[f] === "number" && Number.isFinite(r[f])) continue;
      let v = groupMedian(f, (o) => o.subregion === r.subregion && o !== r), from = `subregion ${r.subregion}`;
      if (v == null) { v = groupMedian(f, (o) => o.region === r.region && o !== r); from = `region ${r.region}`; }
      if (v == null) { v = groupMedian(f, (o) => o !== r); from = "world"; }
      if (v == null) v = 0;
      log(`zdata: fill ${r.key} ${r.name || ""} ${f} = ${v} (median of ${from})`);
      r[f] = v;
    }
    if (typeof r.island !== "boolean") r.island = false;
    if (!Array.isArray(r.extraLinks)) r.extraLinks = [];
  }

  // 4. neighbors (inhabited pairs only, sorted by index), minus overseas-territory borders
  const nb = topojson.neighbors(geoms);
  const isoOf = (i) => base[i].iso3 || keys[i];
  const cut = keys.map(() => new Set());
  for (const b of offMainBorders(topo)) {
    const i = b.side, j = b.other, id = [isoOf(i), isoOf(j)].sort().join("-");
    const where = `${isoOf(i)}-${isoOf(j)} lies only on a minor ${isoOf(i)} polygon, ${b.km} km from its main landmass`;
    if (BORDER_ALLOW.has(id)) { log(`zdata: border ${where}; kept (allow-list)`); continue; }
    if (b.km <= OVERSEAS_KM) { log(`zdata: border ${where}; kept (under ${OVERSEAS_KM} km)`); continue; }
    log(`zdata: border ${where}; dropped from neighbors`);
    cut[i].add(j); cut[j].add(i);
  }
  const neighborIdx = nb.map((list, i) =>
    inhabited[i] ? [...new Set(list)].filter((j) => j !== i && inhabited[j] && !cut[i].has(j)).sort((a, b) => a - b) : []);

  // 5. links: symmetrised extraLinks, minus neighbors, inhabited only
  const linkSets = keys.map(() => new Set());
  base.forEach((r, i) => {
    for (const k of r.extraLinks) {
      const j = keyToIndex.get(k);
      if (j == null) { warn(`zdata: ${r.key} extraLink to unknown key ${k}; dropped`); continue; }
      if (j === i) continue;
      if (!inhabited[i] || !inhabited[j]) { warn(`zdata: link ${r.key}-${k} touches an uninhabited country; dropped`); continue; }
      if (neighborIdx[i].includes(j)) continue;
      linkSets[i].add(j); linkSets[j].add(i);
    }
  });
  const linkIdx = linkSets.map((s) => [...s].sort((a, b) => a - b));

  // 6. centroids of the largest polygon
  const features = topojson.feature(topo, topo.objects.countries).features;
  const centroids = features.map((f, i) => {
    const poly = largestPolygon(f);
    let c = poly ? geoCentroid(poly) : [NaN, NaN];
    if (!Number.isFinite(c[0]) || !Number.isFinite(c[1])) {
      const cap = base[i].capital || {};
      c = [cap.lon ?? 0, cap.lat ?? 0];
    }
    return [round(c[0], 3), round(c[1], 3)];
  });
  for (const r of base) {
    if (!r.capital || typeof r.capital.lat !== "number" || typeof r.capital.lon !== "number") {
      const c = centroids[keyToIndex.get(r.key)];
      log(`zdata: ${r.key} has no capital; using centroid`);
      r.capital = { name: r.name, lat: c[1], lon: c[0] };
    }
  }

  // 7. airports
  const airports = aptRows
    .filter((a) => {
      if (keyToIndex.has(a.key)) return true;
      warn(`zdata: airport ${a.iata || a.name} has unknown key ${a.key}; dropped`);
      return false;
    })
    .map((a, order) => ({ a, order }))
    .sort((x, y) => (y.a.paxM - x.a.paxM) || (x.order - y.order))
    .map(({ a }) => ({ ...a, country: keyToIndex.get(a.key), virtual: false }));
  const aptsOf = keys.map(() => []);
  airports.forEach((a, k) => aptsOf[a.country].push(k));
  base.forEach((r, i) => {
    if (inhabited[i] && r.airPaxM > 0 && aptsOf[i].length === 0) {
      const k = airports.length;
      airports.push({ iata: "", name: r.capital.name, city: r.capital.name, key: r.key,
        lat: r.capital.lat, lon: r.capital.lon, paxM: r.airPaxM, country: i, virtual: true });
      aptsOf[i].push(k);
      log(`zdata: virtual airport for ${r.key} ${r.name} at ${r.capital.name}`);
    }
  });

  // 8. Air network: none at build time. ZSim.createWorld builds the dense gravity network from the airports and the
  // countries' airPaxM / intlShare (SPEC §2.8), which keeps about 360 KB of edges out of the page.

  // 9. climate: 12 monthly mean temperatures per country (data/climate.json, population-weighted 1991-2020 normals).
  // A country without them keeps the engine's annual tempC + latitude cosine.
  const climPath = join(root, "data/climate.json");
  const tMonthly = keys.map(() => null);
  if (existsSync(climPath)) {
    const clim = readJSON(climPath);
    const table = (clim && clim.countries) || {};
    const isoKey = new Map(base.map((r, i) => [r.iso3, keys[i]]));
    for (const [k0, v] of Object.entries(table)) {
      const k = keyToIndex.has(k0) ? k0 : isoKey.get(k0);
      if (k == null) { warn(`zdata: climate row ${k0} has no country; ignored`); continue; }
      const m = v && v.monthly;
      if (!Array.isArray(m) || m.length !== 12 || !m.every((x) => typeof x === "number" && Number.isFinite(x))) {
        warn(`zdata: climate row ${k0} has no 12 finite monthly values; ignored`);
        continue;
      }
      tMonthly[keyToIndex.get(k)] = m.map((x) => round(x, 1));
    }
    const lacking = base.filter((r, i) => inhabited[i] && !tMonthly[i]).map((r) => r.iso3);
    if (lacking.length) log(`zdata: no monthly climate for ${lacking.join(", ")}; the engine uses tempC and a latitude cosine there`);
  } else log("zdata: data/climate.json missing; every country uses tempC and a latitude cosine");

  // 10. land borders (data/borders.json): population near each side of each land border, and closed borders.
  // Pairs are stored with country keys; pairs that are not land neighbours here (overseas cuts, links) are dropped.
  // Realism package 2 (SPEC §10.4.3): each pair also carries, when the source pair has them, its openness class
  // (`cls`), shared border length (`lenKm`), terrain factor (`terrain`) and BTS crossing volume (`vol`, persons/day).
  // A file without them still builds (the engine then falls back to package 1). `elev80`, `bloc` and `volSrc` stay in
  // data/borders.json only.
  const isoToIdx = new Map(base.map((r, i) => [r.iso3, i]));
  const borders = [], closedBorders = [];
  const bPath = join(root, "data/borders.json");
  if (existsSync(bPath)) {
    const bj = readJSON(bPath);
    const pairOf = (x, what) => {
      const i = isoToIdx.get(x.a), j = isoToIdx.get(x.b);
      if (i == null || j == null) { warn(`zdata: ${what} ${x.a}-${x.b} names an unknown country; dropped`); return null; }
      if (!neighborIdx[i].includes(j)) { log(`zdata: ${what} ${x.a}-${x.b} is not a land border here; dropped`); return null; }
      return i < j ? [i, j, false] : [j, i, true];
    };
    for (const x of bj.pairs || []) {
      const p = pairOf(x, "border");
      if (!p) continue;
      const pa = Math.max(0, Math.round(+x.popA || 0)), pb = Math.max(0, Math.round(+x.popB || 0));
      const row = { a: keys[p[0]], b: keys[p[1]], popA: p[2] ? pb : pa, popB: p[2] ? pa : pb };
      if (x.cls != null) {
        if (!BORDER_CLASSES.includes(x.cls)) throw new Error(`zdata: border ${x.a}-${x.b} has cls ${x.cls}; expected ${BORDER_CLASSES.join(", ")}`);
        row.cls = x.cls;
      }
      for (const f of ["lenKm", "terrain", "vol"]) {
        if (x[f] == null) continue;
        const v = +x[f];
        if (!(v > 0 && Number.isFinite(v))) throw new Error(`zdata: border ${x.a}-${x.b} has ${f} ${x[f]}; expected a positive number`);
        row[f] = v;
      }
      borders.push(row);
    }
    for (const x of bj.closed || []) {
      const p = pairOf(x, "closed border");
      if (!p) continue;
      const mult = +x.mult;
      if (!(mult >= 0 && mult <= 1)) throw new Error(`zdata: closed border ${x.a}-${x.b} has mult ${x.mult}; expected 0..1`);
      closedBorders.push({ a: keys[p[0]], b: keys[p[1]], mult, reason: String(x.reason || "") });
    }
    const cmp = (x, y) => (keyToIndex.get(x.a) - keyToIndex.get(y.a)) || (keyToIndex.get(x.b) - keyToIndex.get(y.b));
    borders.sort(cmp); closedBorders.sort(cmp);
    checkClosedClass(borders, closedBorders);
  } else log("zdata: data/borders.json missing; land coupling uses the reach-based estimate everywhere");

  // 3 (assembly)
  const theSet = new Set(THE_ISO3);
  const countries = base.map((r, i) => {
    const c = {
      ...r,
      index: i,
      key: keys[i],
      shortName: geoms[i].properties?.name ?? r.name,
      the: theSet.has(r.iso3),
      inhabited: inhabited[i],
      neighbors: neighborIdx[i].map((j) => keys[j]),
      links: linkIdx[i].map((j) => keys[j]),
      centroid: centroids[i],
      airports: aptsOf[i].slice(),
    };
    if (tMonthly[i]) c.tMonthly = tMonthly[i];
    if (Object.prototype.hasOwnProperty.call(INTL_SHARE, r.iso3)) c.intlShare = INTL_SHARE[r.iso3];
    return c;
  });

  return { version: 3, topo, countries, airports, borders, closedBorders, builtAt: new Date().toISOString() };
}

// CLI: summary (and optional JSON dump)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const z = await buildZData({ root });
  const inh = z.countries.filter((c) => c.inhabited).length;
  const nVirtual = z.airports.filter((a) => a.virtual).length;
  const nClim = z.countries.filter((c) => c.tMonthly).length;
  console.log(`countries ${z.countries.length} (inhabited ${inh}, monthly climate ${nClim}), airports ${z.airports.length} (virtual ${nVirtual}), ` +
    `border pairs ${z.borders.length}, closed borders ${z.closedBorders.length}`);
  const cls = {};
  for (const b of z.borders) if (b.cls) cls[b.cls] = (cls[b.cls] || 0) + 1;
  const withLen = z.borders.filter((b) => b.lenKm).length, withVol = z.borders.filter((b) => b.vol).length;
  console.log(Object.keys(cls).length
    ? `border classes ${Object.entries(cls).map(([k, v]) => `${k} ${v}`).join(", ")}; with length ${withLen}; with volumes ${withVol}`
    : "border classes: none in data/borders.json (the engine uses package-1 land coupling)");
  const i = process.argv.indexOf("--json");
  if (i > 0 && process.argv[i + 1]) {
    writeFileSync(process.argv[i + 1], JSON.stringify(z));
    console.log(`wrote ${process.argv[i + 1]}`);
  }
}
