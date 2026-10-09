// tools/zdata.mjs: builds the ZDATA object (SPEC §4.1, §11.5.7) from the files in data/.
// Usage as a module: `const zdata = await buildZData({root})`; `zdataHash(zdata)` is its sha256 without `builtAt`.
// Usage as a script: `node tools/zdata.mjs [--json out.json]` prints a summary.
//
// ZDATA version 4 (realism package 3): geometry i stays country index i (0-176); the rows of data/countries.json with
// `point: true` (small countries the 110m map does not draw) follow, sorted by key, with their centroid at their
// capital; and `sea` lists the curated sea routes of data/sea.json with country keys. Without point rows and without
// data/sea.json the countries are exactly those of version 3 and `sea` is empty.
// ZDATA version 5 (package 4, SPEC §12.15): a new top-level `regions` block from data/regions.json (step 13), in engine
// order with indices into its own rows, `airports` and `sea`. Every version-4 field is unchanged. Without
// data/regions.json the block is empty and the engine runs every country as one pool. A region row's 12th element is
// its article flag (THE_REGION_IDS).
import { readFileSync, existsSync, readdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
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
  "MDV", // the Maldives (a point country, realism package 3)
  "MHL", // the Marshall Islands (a point country)
]);

// Regions whose name takes the definite article in running text ("Patient zero in the Northeast", "The Urals is the
// last free region of Russia"), by region id (the anchor unit's Natural Earth adm1_code, data/regions.json), decided
// from the region names (package 4 final review). A region not listed reads without one ("in Siberia", "in São Paulo").
// Becomes the 12th element of a ZDATA region row (1 or 0) and drives ZSim.regionNameOf. An id that names no region
// is ignored.
export const THE_REGION_IDS = Object.freeze([
  "AGO-1879", // the Central Highlands and Lunda
  "ARG-1305", // the Northwest (Argentina)
  "AUS-2650", // the Northern Territory
  "CAN-635", // the Northwest Territories
  "COL-1412", // the Caribbean and Santander
  "DEU-1573", // the Southwest (Germany)
  "EGY-1537", // the Eastern Delta and Sinai
  "ETH-3129", // the Southern Nations and Gambela
  "IRN-3238", // the Caspian and the West
  "IRN-3247", // the Gulf Coast and Baluchestan
  "MEX-2706", // the Northwest (Mexico)
  "MEX-2708", // the North Central
  "MEX-2731", // the Valley of Mexico
  "MEX-2734", // the Gulf and Southeast
  "MNG-3298", // the Gobi and Khangai
  "MRT-2791", // the Senegal Valley and Tagant
  "NGA-2844", // the Niger Delta and Anambra
  "NGA-2846", // the Middle Belt and Southeast
  "NGA-2858", // the Northeast (Nigeria)
  "PAK-1112", // the Federally Administered Tribal Areas
  "PHL-2514", // the Visayas, Mindoro and Palawan
  "RUS-2354", // the European North
  "RUS-2369", // the Lower Volga
  "RUS-2386", // the Urals
  "RUS-2394", // the Middle Volga
  "RUS-2417", // the North Caucasus
  "RUS-2611", // the Far East
  "RUS-2612", // the Sakha Republic
  "SAU-886", // the Southwest (Saudi Arabia)
  "SAU-1098", // the Eastern Province
  "USA-3514", // the Upper Midwest
  "USA-3519", // the Northwest (United States)
  "USA-3520", // the Southwest (United States)
  "USA-3531", // the Central Plains
  "USA-3536", // the South Central
  "USA-3543", // the South Atlantic
  "USA-3550", // the Great Lakes
  "USA-3551", // the Mid-South
  "USA-3559", // the Northeast (United States)
  "ZAF-1188", // the Northern Cape
  "ZAF-1189", // the Western and Eastern Cape
]);

// Sea-route kinds (SPEC §11.4.1), the values of `kind` in data/sea.json and ZDATA `sea`.
export const SEA_KINDS = Object.freeze(["ferry", "boat"]);

// sha256 (hex) of JSON.stringify of a ZDATA object without `builtAt` (SPEC §11.5.7): the harness stores it with its
// results and build.mjs compares it, so scores measured on other data are flagged as stale.
export function zdataHash(zdata) {
  const { builtAt, ...rest } = zdata || {};
  void builtAt;
  return createHash("sha256").update(JSON.stringify(rest)).digest("hex");
}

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
  // Point countries (SPEC §11.5.7): rows with `point: true` and no geometry follow the geometries, sorted by key.
  const nGeo = geoms.length, pointKeys = [];
  for (const [k, r] of rowByKey) {
    if (keyToIndex.has(k)) {
      if (r.point === true) throw new Error(`zdata: country row ${k} is marked point but has a geometry`);
      continue;
    }
    if (r.point === true) pointKeys.push(k);
    else warn(`zdata: country row ${k} has no geometry; ignored`);
  }
  pointKeys.sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const k of pointKeys) { keyToIndex.set(k, keys.length); keys.push(k); }
  const isPoint = (i) => i >= nGeo;

  const n = keys.length;
  const inhabited = keys.map((k) => !UNINHABITED.includes(k));

  // 3. countries, with median fills for missing numeric attributes (medians over the geometry rows, so point rows
  // never change a polygon country's values). src and landBorders stay in data/countries.json.
  const base = keys.map((k) => {
    const { src, landBorders, ...r } = rowByKey.get(k);
    void src; void landBorders;
    return r;
  });
  const geoBase = base.slice(0, nGeo);
  const groupMedian = (field, pred) => median(geoBase.filter(pred).map((r) => r[field]));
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
  const neighborSets = keys.map((k, i) =>
    new Set(i < nGeo && inhabited[i] ? nb[i].filter((j) => j !== i && inhabited[j] && !cut[i].has(j)) : []));
  // A point country's land neighbours are its `landBorders` (keys; an iso3 is accepted too), which must be inhabited
  // countries; they are symmetrised into the other side's list.
  const isoIdx = new Map(base.map((r, i) => [r.iso3, i]));
  for (let i = nGeo; i < n; i++) {
    const r = rowByKey.get(keys[i]), lb = r.landBorders == null ? [] : r.landBorders;
    if (!Array.isArray(lb)) throw new Error(`zdata: point country ${keys[i]} has invalid landBorders`);
    for (const k of lb) {
      const j = keyToIndex.has(k) ? keyToIndex.get(k) : isoIdx.get(k);
      if (j == null) throw new Error(`zdata: point country ${keys[i]} borders unknown country ${k}`);
      if (j === i || !inhabited[i] || !inhabited[j]) throw new Error(`zdata: point country ${keys[i]} land border ${k} must join two inhabited countries`);
      neighborSets[i].add(j); neighborSets[j].add(i);
    }
  }
  const neighborIdx = neighborSets.map((set) => [...set].sort((a, b) => a - b));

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
  // a point country's centroid is its capital
  for (let i = nGeo; i < n; i++) {
    const cap = base[i].capital;
    if (!cap || !Number.isFinite(cap.lat) || !Number.isFinite(cap.lon)) throw new Error(`zdata: point country ${keys[i]} has no capital lat/lon`);
    centroids.push([round(cap.lon, 3), round(cap.lat, 3)]);
  }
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
    // `src` (package 3: the provenance of a row's passenger count) stays in data/airports.json (SPEC §11.15).
    .map(({ a }) => { const { src, ...r } = a; void src; return { ...r, country: keyToIndex.get(a.key), virtual: false }; });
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
      shortName: isPoint(i) ? r.name : (geoms[i].properties?.name ?? r.name),
      the: theSet.has(r.iso3),
      inhabited: inhabited[i],
      neighbors: neighborIdx[i].map((j) => keys[j]),
      links: linkIdx[i].map((j) => keys[j]),
      centroid: centroids[i],
      airports: aptsOf[i].slice(),
    };
    if (tMonthly[i]) c.tMonthly = tMonthly[i];
    if (Object.prototype.hasOwnProperty.call(INTL_SHARE, r.iso3)) c.intlShare = INTL_SHARE[r.iso3];
    if (isPoint(i)) c.point = true; else delete c.point;
    return c;
  });

  // 11. sea routes (data/sea.json, SPEC §11.4.1): rows with country keys, a before b by index, sorted; vol[0] is the
  // a -> b direction and vol[1] b -> a: a number (documented persons a day), null (documented, the engine's flat
  // stand-in) or 0 (not documented). Ports swap with a and b when the index order differs from the iso3 order.
  const sea = [];
  const seaPath = join(root, "data/sea.json");
  if (existsSync(seaPath)) {
    const sj = readJSON(seaPath);
    const seen = new Set();
    for (const x of sj.routes || []) {
      const tag = `sea route ${x.a}-${x.b}`;
      const i = isoToIdx.get(x.a), j = isoToIdx.get(x.b);
      if (i == null || j == null) throw new Error(`zdata: ${tag} names an unknown country`);
      if (i === j || !inhabited[i] || !inhabited[j]) throw new Error(`zdata: ${tag} must join two inhabited countries`);
      if (!SEA_KINDS.includes(x.kind)) throw new Error(`zdata: ${tag} has kind ${x.kind}; expected ${SEA_KINDS.join(" or ")}`);
      const id = i < j ? `${i}|${j}` : `${j}|${i}`;
      if (seen.has(id)) throw new Error(`zdata: ${tag} is listed twice`);
      seen.add(id);
      if (linkIdx[i].includes(j)) throw new Error(`zdata: ${tag} duplicates a fixed link`);
      if (neighborIdx[i].includes(j) && x.alsoLand !== true) throw new Error(`zdata: ${tag} joins land neighbours without alsoLand`);
      const vol = x.vol || {};
      for (const k of Object.keys(vol)) {
        if (k !== x.a && k !== x.b) throw new Error(`zdata: ${tag} has a volume for ${k}`);
        const v = vol[k];
        if (v !== null && !(typeof v === "number" && Number.isFinite(v) && v > 0)) throw new Error(`zdata: ${tag} has volume ${v} for ${k}`);
      }
      const dir = (iso) => (Object.prototype.hasOwnProperty.call(vol, iso) ? vol[iso] : 0);
      if (x.kind === "ferry" && (dir(x.a) === 0 || dir(x.b) === 0)) throw new Error(`zdata: ${tag} is a ferry without both directions`);
      if (dir(x.a) === 0 && dir(x.b) === 0) throw new Error(`zdata: ${tag} has no documented direction`);
      const port = (p, which) => {
        if (p == null) return undefined;
        if (!Array.isArray(p) || p.length !== 2 || !p.every(Number.isFinite)) throw new Error(`zdata: ${tag} has an invalid ${which}`);
        return [round(p[0], 2), round(p[1], 2)];
      };
      const pa = port(x.portA, "portA"), pb = port(x.portB, "portB");
      const swap = i > j;
      const row = { a: keys[swap ? j : i], b: keys[swap ? i : j], kind: x.kind, name: String(x.name || ""),
        vol: swap ? [dir(x.b), dir(x.a)] : [dir(x.a), dir(x.b)] };
      if (pa || pb) { row.portA = swap ? pb : pa; row.portB = swap ? pa : pb; }
      sea.push(row);
    }
    sea.sort((x, y) => (keyToIndex.get(x.a) - keyToIndex.get(y.a)) || (keyToIndex.get(x.b) - keyToIndex.get(y.b)));
  } else log("zdata: data/sea.json missing; no sea routes");

  // 13. regions (package 4, SPEC §12.2.5 -> §12.15): data/regions.json rows {id, iso3, name, units, pop, areaKm2,
  // urbanPct, lat, lon, capital, airports (IATA), tMonthly, ports ("A-B" route keys)} become rows
  // [countryKey, id, name, pop, areaKm2, urbanPct, lon, lat, capital0or1, [airport indices], [12 tMonthly]] in engine
  // order (country index, then people descending, then id); adj [ra, rb, kmCentroid, bandA, bandB, kind] with ra < rb;
  // borders [r, neighbourKey, f]; links [r, partnerKey]; sea [r, seaRouteIndex]. Unknown references (countries,
  // airports, routes, neighbours, regions) are dropped with a warning; a split country left with one region is
  // dropped whole with a warning. units, lenKm, seaLinks, excluded and unassigned stay in data/regions.json.
  const regions = buildRegionsBlock(join(root, "data/regions.json"), { keys, base, isoToIdx, inhabited, isPoint, neighborIdx, linkIdx, airports, sea, keyToIndex, warn, log });

  return { version: 5, topo, countries, airports, borders, closedBorders, sea, regions, builtAt: new Date().toISOString() };
}

// Step 13 of buildZData (package 4): the ZDATA `regions` block from data/regions.json (or an empty block without it).
function buildRegionsBlock(path, ctx) {
  const { keys, base, isoToIdx, inhabited, isPoint, neighborIdx, linkIdx, airports, sea, keyToIndex, warn, log } = ctx;
  const block = { version: 1, rows: [], adj: [], borders: [], links: [], sea: [] };
  if (!existsSync(path)) { log("zdata: data/regions.json missing; no regions (every country is one pool)"); return block; }
  const rj = readJSON(path);
  const fin = (v) => typeof v === "number" && Number.isFinite(v);
  // airports by country and IATA; sea routes by their iso3 pair
  const aptIdx = new Map();
  airports.forEach((a, k) => { if (!a.virtual && a.iata) aptIdx.set(`${a.country}|${a.iata}`, k); });
  const seaIdx = new Map();
  sea.forEach((r, k) => {
    const ia = base[keyToIndex.get(r.a)].iso3, ib = base[keyToIndex.get(r.b)].iso3;
    seaIdx.set(`${ia}-${ib}`, k); seaIdx.set(`${ib}-${ia}`, k);
  });
  // rows
  const kept = [];
  for (const x of Array.isArray(rj.regions) ? rj.regions : []) {
    const tag = `region ${x && x.id}`;
    const i = x ? isoToIdx.get(x.iso3) : undefined;
    if (i == null) { warn(`zdata: ${tag} names an unknown country ${x && x.iso3}; dropped`); continue; }
    if (!inhabited[i] || isPoint(i)) { warn(`zdata: ${tag} belongs to ${x.iso3}, which is uninhabited or a point country; dropped`); continue; }
    if (typeof x.id !== "string" || !x.id || !fin(x.pop) || !(x.pop > 0) || !fin(x.areaKm2) || !fin(x.urbanPct) || !fin(x.lat) || !fin(x.lon) ||
        !Array.isArray(x.tMonthly) || x.tMonthly.length !== 12 || !x.tMonthly.every(fin)) {
      warn(`zdata: ${tag} has invalid fields; dropped`); continue;
    }
    const apts = [];
    for (const code of Array.isArray(x.airports) ? x.airports : []) {
      const k = aptIdx.get(`${i}|${code}`);
      if (k == null) warn(`zdata: ${tag} lists airport ${code}, which ${x.iso3} does not have; dropped`);
      else apts.push(k);
    }
    apts.sort((a, b) => a - b);
    const ports = [];
    for (const key of Array.isArray(x.ports) ? x.ports : []) {
      const k = seaIdx.get(key);
      const r = k == null ? null : sea[k];
      if (r == null || (r.a !== keys[i] && r.b !== keys[i])) warn(`zdata: ${tag} lists sea route ${key}, unknown for ${x.iso3}; dropped`);
      else ports.push(k);
    }
    kept.push({ i, x, apts, ports: [...new Set(ports)].sort((a, b) => a - b) });
  }
  const ids = new Set();
  const byCountry = new Map();
  for (const k of kept) {
    if (ids.has(k.x.id)) { warn(`zdata: region ${k.x.id} is listed twice; the second is dropped`); continue; }
    ids.add(k.x.id);
    if (!byCountry.has(k.i)) byCountry.set(k.i, []);
    byCountry.get(k.i).push(k);
  }
  const order = [];
  for (const i of [...byCountry.keys()].sort((a, b) => a - b)) {
    const list = byCountry.get(i);
    if (list.length < 2) { warn(`zdata: ${base[i].iso3} has ${list.length} region left; dropped whole (one pool)`); continue; }
    list.sort((a, b) => (b.x.pop - a.x.pop) || (a.x.id < b.x.id ? -1 : a.x.id > b.x.id ? 1 : 0));
    order.push(...list);
  }
  const rIndex = new Map(order.map((k, r) => [k.x.id, r]));
  const round = (v, d) => { const f = 10 ** d; return Math.round(v * f) / f; };
  const theSet = new Set(THE_REGION_IDS);
  block.rows = order.map(({ i, x, apts }) => [keys[i], x.id, String(x.name || x.id), Math.round(x.pop), round(x.areaKm2, 1),
    round(x.urbanPct, 2), round(x.lon, 3), round(x.lat, 3), x.capital ? 1 : 0, apts, x.tMonthly.map((t) => round(t, 1)),
    theSet.has(x.id) ? 1 : 0]);
  // adjacency: both regions kept and of one country
  for (const a of Array.isArray(rj.adj) ? rj.adj : []) {
    const [ida, idb, , km, bA, bB, kind] = Array.isArray(a) ? a : [];
    let ra = rIndex.get(ida), rb = rIndex.get(idb);
    if (ra == null || rb == null) { warn(`zdata: adjacency ${ida}-${idb} names a region not kept; dropped`); continue; }
    if (order[ra].i !== order[rb].i || ra === rb) { warn(`zdata: adjacency ${ida}-${idb} does not join two regions of one country; dropped`); continue; }
    let ba = bA, bb = bB;
    if (rb < ra) { [ra, rb] = [rb, ra]; [ba, bb] = [bb, ba]; }
    if (!fin(km) || !fin(ba) || !fin(bb)) { warn(`zdata: adjacency ${ida}-${idb} has invalid values; dropped`); continue; }
    block.adj.push([ra, rb, round(km, 1), Math.round(ba), Math.round(bb), kind === 1 ? 1 : 0]);
  }
  block.adj.sort((p, q) => (p[0] - q[0]) || (p[1] - q[1]));
  // international border attachments: a land neighbour of the region's country here
  for (const b of Array.isArray(rj.borders) ? rj.borders : []) {
    const [id, iso, f] = Array.isArray(b) ? b : [];
    const r = rIndex.get(id), j = isoToIdx.get(iso);
    if (r == null || j == null) { warn(`zdata: border row ${id}-${iso} names an unknown region or country; dropped`); continue; }
    if (!neighborIdx[order[r].i].includes(j)) { warn(`zdata: border row ${id}-${iso}: ${iso} is not a land neighbour of ${base[order[r].i].iso3} here; dropped`); continue; }
    if (!fin(f) || f < 0) { warn(`zdata: border row ${id}-${iso} has f ${f}; dropped`); continue; }
    block.borders.push([r, keys[j], round(f, 4)]);
  }
  block.borders.sort((p, q) => (p[0] - q[0]) || (keyToIndex.get(p[1]) - keyToIndex.get(q[1])));
  for (const l of Array.isArray(rj.links) ? rj.links : []) {
    const [id, iso] = Array.isArray(l) ? l : [];
    const r = rIndex.get(id), j = isoToIdx.get(iso);
    if (r == null || j == null) { warn(`zdata: link row ${id}-${iso} names an unknown region or country; dropped`); continue; }
    if (!linkIdx[order[r].i].includes(j)) { warn(`zdata: link row ${id}-${iso}: ${iso} is not a link partner of ${base[order[r].i].iso3} here; dropped`); continue; }
    block.links.push([r, keys[j]]);
  }
  block.links.sort((p, q) => (p[0] - q[0]) || (keyToIndex.get(p[1]) - keyToIndex.get(q[1])));
  order.forEach((k, r) => { for (const s of k.ports) block.sea.push([r, s]); });
  log(`zdata: regions ${block.rows.length} in ${new Set(order.map((k) => k.i)).size} countries; adjacencies ${block.adj.length}, border rows ${block.borders.length}, links ${block.links.length}, ports ${block.sea.length}`);
  return block;
}

// CLI: summary (and optional JSON dump)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = resolve(fileURLToPath(import.meta.url), "../..");
  const z = await buildZData({ root });
  const inh = z.countries.filter((c) => c.inhabited).length;
  const nVirtual = z.airports.filter((a) => a.virtual).length;
  const nClim = z.countries.filter((c) => c.tMonthly).length;
  const nPoint = z.countries.filter((c) => c.point).length;
  console.log(`countries ${z.countries.length} (inhabited ${inh}, point ${nPoint}, monthly climate ${nClim}), airports ${z.airports.length} (virtual ${nVirtual}), ` +
    `border pairs ${z.borders.length}, closed borders ${z.closedBorders.length}`);
  const kinds = {};
  for (const r of z.sea) kinds[r.kind] = (kinds[r.kind] || 0) + 1;
  const oneWay = z.sea.filter((r) => r.vol[0] === 0 || r.vol[1] === 0).length;
  console.log(`sea routes ${z.sea.length} (${SEA_KINDS.map((k) => `${k} ${kinds[k] || 0}`).join(", ")}; one-way ${oneWay}); zdataHash ${zdataHash(z).slice(0, 12)}…`);
  console.log(`regions ${z.regions.rows.length} in ${new Set(z.regions.rows.map((r) => r[0])).size} split countries; adjacencies ${z.regions.adj.length}`);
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
