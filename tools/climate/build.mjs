// Build data/climate.json: 12 monthly mean near-surface air temperatures (degC, Jan..Dec) per
// country key in data/countries.json, weighted by where people live, for 1991-2020 normals.
//
// Inputs (all in data/raw/, made by `sh tools/climate/fetch.sh` then `python3 tools/climate/grid.py`):
//   ghcncams_1991-2020.i16/.json  NOAA PSL GHCN_CAMS 0.5 deg land 2 m air temperature, 1991-2020 normals
//   ghcncams_elev.i16             mean elevation of each of those cells, sea = 0 m (NOAA NGDC ETOPO1)
//   ncep_r1_2m_1991-2020.i16/.json NOAA PSL NCEP/NCAR Reanalysis 1 2 m air, 1991-2020 (Antarctica only)
//   cities15000.txt               GeoNames populated places >= 15,000 people, and capitals (CC BY 4.0)
//   countryInfo.txt               GeoNames ISO2 -> ISO3 table and national populations (CC BY 4.0)
// plus data/countries.json (keys, iso3, pop, capital) and data/countries-110m.json (polygon fallback).
//
// Method
//  1. Grid: a cell is usable when all 12 months are present and no monthly mean exceeds 42 degC
//     (the hottest real monthly means are ~39 degC; this drops two known interpolation blobs, one in
//     the central Algerian Sahara and one in the Colombian Amazon, both away from towns).
//  2. Cities: every GeoNames place except sections, historical, abandoned and destroyed places
//     (PPLX/PPLH/PPLQ/PPLW, which double count or no longer exist). ISO2 -> ISO3 -> our key.
//     French Guiana is folded into France (the 110m map draws it as part of France). Since realism
//     package 3 (SPEC §11.5.6) Hong Kong, Macao, Singapore, Bahrain and the other small countries
//     drawn as dots (rows with point: true) have keys of their own, so their places count for them.
//     Split by location: Cyprus north of the Green Line -> N. Cyprus; Somalia north of 8N and west
//     of the old British/Italian Somaliland line (8N 48E to 11.5N 49E) -> Somaliland.
//     Places in territories that have no key of their own (Reunion, Aruba, Guadeloupe, ...) are dropped.
//  3. City weight = GeoNames population, scaled down per ISO2 code when its places sum to more than
//     GeoNames' national population (Hong Kong's districts list 17M people for a 7.5M city).
//  4. Rural remainder: R = max(0, country pop - sum of city weights) is spread over the same cities
//     in proportion to sqrt(city pop). The 15,000+ town network traces the settled farmland, so
//     sqrt spreading puts rural people near market towns, and favours small towns over the big
//     cities. The alternative, an area-weighted polygon mean, would weight empty land (Siberia,
//     the Canadian Arctic, the Sahara, the outback) and undo the population weighting.
//  5. Each city takes the grid cell it lies in; if that cell is missing (sea, or dropped in step 1)
//     the nearest usable cell centre within 1.5 deg of arc; otherwise the city is skipped. The cell
//     value stands for the cell's mean elevation (ETOPO1, sea = 0 m), so it is moved to the town's own
//     elevation (GeoNames dem) at 6.0 degC/km, |dz| capped at 2500 m. This fixes towns in valleys
//     below mountain cells (Dushanbe, Bishkek, Tehran, Mexico City, Cochabamba, Los Angeles).
//     A town whose annual mean still exceeds 30.5 degC (no real town does) is shifted down to it.
//  6. Country monthly = weighted mean over its cities. Countries with no usable city fall back to
//     their capital point (nearest usable cell within 3 deg), else to the area-weighted mean of the
//     usable cells inside the 110m polygon, else (Antarctica: GHCN_CAMS stops at 60S) to the NCEP R1
//     reanalysis point nearest the capital (McMurdo). A point country has no polygon, so it goes
//     straight from its capital's cell to the reanalysis point.
//  Known residual: GHCN_CAMS 1991-2020 runs warm on some tropical coasts below high ground (Peru's
//  coast +4..+10 degC: Lima +5; Durban +4; Santa Cruz de la Sierra +5; Delhi and Chennai +2). The
//  2012 release of its 1981-2010 normals is better there but far worse in data-poor highlands
//  (Sanaa +12, Mount Hagen +12), so this build stays with the current release.
// Usage: node tools/climate/build.mjs            (writes data/climate.json)
//        node tools/climate/build.mjs --cities   (also writes data/raw/city_cells.json for diagnostics)

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as d3 from "d3-geo";
import * as topojson from "topojson-client";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const RAW = path.join(ROOT, "data", "raw");
const OUT = path.join(ROOT, "data", "climate.json");

const MAX_PLAUSIBLE_C = 42; // monthly mean; anything hotter is an interpolation artefact
const NEAREST_DEG = 1.5; // search radius for coastal / missing cells
// Lapse rate from a cell's mean elevation (sea counted as 0 m) to a town's own elevation. 6.0 degC/km
// is the slope that best fits ERA5 minus GHCN_CAMS against (cell - town) elevation at the 147 ERA5
// check cities (r = 0.69; see validate.mjs); the cap keeps a bad elevation from doing much harm.
const LAPSE_C_PER_M = 6.0 / 1000;
const MAX_DZ_M = 2500;
// No town anywhere has an annual mean above ~30.5 degC (the hottest, Djibouti, Massawa, Assab, Port
// Sudan, Khartoum, sit at 29.5-30.5). GHCN_CAMS 1991-2020 has warm artefacts in some lowland cells
// next to high ground (Al Hudaydah 38, Djibouti 35, Acapulco 34, Chennai 31); a town hotter than the
// cap is shifted down, all twelve months alike, until its annual mean is the cap.
const MAX_TOWN_ANNUAL_C = 30.5;
const CAPITAL_DEG = 3; // search radius for the capital-point fallback
const SKIP_FEATURES = new Set(["PPLX", "PPLH", "PPLQ", "PPLW"]);
const FOLD = { GF: "FRA" }; // package 3: HK, MO, SG and BH are countries of their own (point rows)
const RAD = Math.PI / 180;

const read = (f) => fs.readFileSync(f, "utf8");
const need = (f) => {
  if (!fs.existsSync(f)) throw new Error(`missing ${path.relative(ROOT, f)}: run sh tools/climate/fetch.sh && python3 tools/climate/grid.py`);
  return f;
};

// ---------- grid ----------
/** Load a grid written by grid.py. Rows run north to south, columns east from lon[0]. */
export function loadGrid(name = "ghcncams_1991-2020", { maxPlausible = Infinity } = {}) {
  const hdr = JSON.parse(read(need(path.join(RAW, `${name}.json`))));
  const buf = fs.readFileSync(need(path.join(RAW, `${name}.i16`)));
  const [nm, nlat, nlon] = hdr.shape;
  const n = nlat * nlon;
  const t = new Float32Array(nm * n);
  for (let k = 0; k < nm * n; k++) {
    const v = buf.readInt16LE(2 * k);
    t[k] = v === -32768 ? NaN : v / 10;
  }
  const ok = new Uint8Array(n);
  let dropped = 0;
  for (let c = 0; c < n; c++) {
    let good = true, max = -Infinity;
    for (let m = 0; m < nm; m++) {
      const v = t[m * n + c];
      if (!Number.isFinite(v)) { good = false; break; }
      if (v > max) max = v;
    }
    if (good && max > maxPlausible) { good = false; dropped++; }
    ok[c] = good ? 1 : 0;
  }
  const lats = hdr.lat, lons = hdr.lon;
  const dlat = (lats[nlat - 1] - lats[0]) / (nlat - 1); // negative
  const dlon = (lons[nlon - 1] - lons[0]) / (nlon - 1);
  const g = { name, source: hdr.source, nm, nlat, nlon, n, t, ok, dropped, dlat, dlon };
  g.latOf = (i) => lats[i];
  g.lonOf = (j) => (lons[j] > 180 ? lons[j] - 360 : lons[j]);
  // Nearest row / column centre (exact for the regular 0.5 deg grid; nearest for the Gaussian one).
  g.rowOf = (lat) => {
    let i = Math.min(nlat - 1, Math.max(0, Math.round((lat - lats[0]) / dlat)));
    while (i > 0 && Math.abs(lats[i - 1] - lat) < Math.abs(lats[i] - lat)) i--;
    while (i < nlat - 1 && Math.abs(lats[i + 1] - lat) < Math.abs(lats[i] - lat)) i++;
    return i;
  };
  g.colOf = (lon) => ((Math.round((lon - lons[0]) / dlon) % nlon) + nlon) % nlon;
  g.monthly = (c) => Array.from({ length: nm }, (_, m) => t[m * n + c]);
  return g;
}

/** Mean elevation (m, sea = 0) of each GHCN_CAMS cell, from ETOPO1 (grid.py). */
export function loadCellElevation(g) {
  const buf = fs.readFileSync(need(path.join(RAW, "ghcncams_elev.i16")));
  if (buf.length !== 2 * g.n) throw new Error("ghcncams_elev.i16 does not match the GHCN_CAMS grid");
  const z = new Int16Array(g.n);
  for (let c = 0; c < g.n; c++) z[c] = buf.readInt16LE(2 * c);
  return z;
}

/**
 * Monthly normals for a town at elevation zTown (m) that takes cell c: lapse-adjusted from the
 * cell's mean elevation, then held to the annual-mean cap. Sets out.capped when the cap applied.
 */
export function townMonthly(g, zCell, c, zTown, out = {}) {
  let v = g.monthly(c);
  if (zTown != null && Number.isFinite(zTown)) {
    const dz = Math.max(-MAX_DZ_M, Math.min(MAX_DZ_M, zCell[c] - zTown));
    v = v.map((x) => x + LAPSE_C_PER_M * dz);
  }
  const excess = v.reduce((s, x) => s + x, 0) / v.length - MAX_TOWN_ANNUAL_C;
  out.capped = excess > 0;
  return excess > 0 ? v.map((x) => x - excess) : v;
}

const arcDeg = (la1, lo1, la2, lo2) => {
  const h = Math.sin(((la2 - la1) * RAD) / 2) ** 2 + Math.cos(la1 * RAD) * Math.cos(la2 * RAD) * Math.sin(((lo2 - lo1) * RAD) / 2) ** 2;
  return (2 * Math.asin(Math.min(1, Math.sqrt(h)))) / RAD;
};

/** Usable cell for a point: its own cell, else the nearest usable centre within maxDeg. */
export function cellFor(g, lat, lon, maxDeg = NEAREST_DEG) {
  const i0 = g.rowOf(lat), j0 = g.colOf(lon);
  const own = i0 * g.nlon + j0;
  if (g.ok[own]) return { cell: own, dist: 0 };
  const di = Math.ceil(maxDeg / -g.dlat) + 1;
  const dj = Math.min(g.nlon >> 1, Math.ceil(maxDeg / g.dlon / Math.max(0.05, Math.cos(Math.min(89, Math.abs(lat) + maxDeg) * RAD))) + 1);
  let best = null;
  for (let i = Math.max(0, i0 - di); i <= Math.min(g.nlat - 1, i0 + di); i++) {
    for (let k = -dj; k <= dj; k++) {
      const j = (((j0 + k) % g.nlon) + g.nlon) % g.nlon;
      const c = i * g.nlon + j;
      if (!g.ok[c]) continue;
      const d = arcDeg(lat, lon, g.latOf(i), g.lonOf(j));
      if (d <= maxDeg && (!best || d < best.dist)) best = { cell: c, dist: d };
    }
  }
  return best;
}

// ---------- countries and cities ----------
export function loadCountries() {
  const rows = JSON.parse(read(path.join(ROOT, "data", "countries.json")));
  return { rows, byIso3: new Map(rows.map((r) => [r.iso3, r])) };
}

function loadCountryInfo() {
  const m = new Map();
  for (const line of read(need(path.join(RAW, "countryInfo.txt"))).split("\n")) {
    if (!line || line[0] === "#") continue;
    const f = line.split("\t");
    m.set(f[0], { iso3: f[1], pop: +f[7] || 0 });
  }
  return m;
}

const inNorthCyprus = (lat, lon) => lat > 35.18 || (lon > 33.7 && lat > 35.1);
// Former British/Italian Somaliland boundary: 8N 48E to the coast at about 11.5N 49E.
const inSomaliland = (lat, lon) => lat >= 8 && lon < 48 + (lat - 8) / 3.5;

/** Parse cities15000 and assign each place to one of our ISO3 codes. */
export function loadCities(countries) {
  const info = loadCountryInfo();
  const cities = [];
  const dropped = new Map();
  for (const line of read(need(path.join(RAW, "cities15000.txt"))).split("\n")) {
    const f = line.split("\t");
    if (f.length < 15 || SKIP_FEATURES.has(f[7])) continue;
    const pop = +f[14];
    if (!(pop > 0)) continue;
    const lat = +f[4], lon = +f[5], cc = f[8];
    let iso3 = FOLD[cc] ?? info.get(cc)?.iso3;
    if (cc === "XK") iso3 = "XKX";
    if (cc === "CY" && inNorthCyprus(lat, lon)) iso3 = "CYN";
    if (cc === "SO" && inSomaliland(lat, lon)) iso3 = "SOL";
    if (!iso3 || !countries.byIso3.has(iso3)) {
      dropped.set(cc, (dropped.get(cc) || 0) + pop);
      continue;
    }
    // GeoNames dem: SRTM3 / GTOPO30 elevation of the point (m); -9999 or blank when unknown.
    const dem = f[16] === "" ? NaN : +f[16], elev = f[15] === "" ? NaN : +f[15];
    const z = dem > -1000 ? dem : elev > -1000 ? elev : null;
    cities.push({ id: +f[0], name: f[1], lat, lon, pop, cc, iso3, z });
  }
  // Scale down ISO2 groups whose places sum to more than the national population.
  const sum = new Map();
  for (const c of cities) sum.set(c.cc, (sum.get(c.cc) || 0) + c.pop);
  const scale = new Map();
  for (const [cc, s] of sum) {
    const p = info.get(cc)?.pop || 0;
    scale.set(cc, p > 0 && s > p ? p / s : 1);
  }
  for (const c of cities) c.w = c.pop * scale.get(c.cc);
  return { cities, dropped, scale };
}

// ---------- polygon fallback ----------
function polygonMean(g, feature) {
  const [[x0, y0], [x1, y1]] = d3.geoBounds(feature);
  const acc = new Array(g.nm).fill(0);
  let wsum = 0;
  for (let i = g.rowOf(y1); i <= g.rowOf(y0); i++) {
    const lat = g.latOf(i);
    const w = Math.cos(lat * RAD);
    const span = x1 >= x0 ? [x0, x1] : [x0, x1 + 360];
    for (let lon = span[0]; lon <= span[1] + g.dlon; lon += g.dlon) {
      const j = g.colOf(lon);
      const c = i * g.nlon + j;
      if (!g.ok[c] || !d3.geoContains(feature, [g.lonOf(j), lat])) continue;
      const v = g.monthly(c);
      v.forEach((x, m) => (acc[m] += w * x));
      wsum += w;
    }
  }
  return wsum > 0 ? acc.map((x) => x / wsum) : null;
}

const r1 = (x) => Math.round(x * 10) / 10;
const r2 = (x) => Math.round(x * 100) / 100;

// ---------- build ----------
export function buildClimate({ writeCities = false, log = console.log } = {}) {
  const g = loadGrid("ghcncams_1991-2020", { maxPlausible: MAX_PLAUSIBLE_C });
  const zCell = loadCellElevation(g);
  const countries = loadCountries();
  const { cities, dropped } = loadCities(countries);
  const topo = JSON.parse(read(path.join(ROOT, "data", "countries-110m.json")));
  const features = new Map(topojson.feature(topo, topo.objects.countries).features.map((f) => [String(f.id ?? f.properties.name), f]));

  let moved = 0, lost = [];
  for (const c of cities) {
    const hit = cellFor(g, c.lat, c.lon);
    if (!hit) { lost.push(c); continue; }
    c.cell = hit.cell;
    if (hit.dist > 0) moved++;
  }
  const byIso3 = new Map();
  for (const c of cities) if (c.cell != null) (byIso3.get(c.iso3) || byIso3.set(c.iso3, []).get(c.iso3)).push(c);

  const out = {};
  const notes = [];
  const capped = [];
  let reanalysis = null;
  for (const r of countries.rows) {
    const list = byIso3.get(r.iso3) || [];
    let monthly = null, basis = "cities", popCovered = 0;
    if (list.length) {
      const S = list.reduce((s, c) => s + c.w, 0);
      const R = Math.max(0, r.pop - S);
      const Q = list.reduce((s, c) => s + Math.sqrt(c.w), 0);
      const acc = new Array(g.nm).fill(0);
      let W = 0;
      for (const c of list) {
        const w = c.w + (R * Math.sqrt(c.w)) / Q;
        const flag = {};
        townMonthly(g, zCell, c.cell, c.z, flag).forEach((x, m) => (acc[m] += w * x));
        if (flag.capped) capped.push(c);
        W += w;
      }
      monthly = acc.map((x) => x / W);
      popCovered = Math.min(1, S / r.pop);
    } else {
      const cap = r.capital && cellFor(g, r.capital.lat, r.capital.lon, CAPITAL_DEG);
      let how = "";
      if (cap) {
        monthly = g.monthly(cap.cell); basis = "capital";
        how = ` (${r.capital.name}, GHCN_CAMS cell ${cap.dist.toFixed(2)} deg away)`;
      } else if (!r.point && (monthly = polygonMean(g, features.get(r.key)))) {
        basis = "polygon";
      } else if (r.capital) {
        // GHCN_CAMS stops at 60S: use the reanalysis grid point nearest the capital.
        const rg = (reanalysis ||= loadGrid("ncep_r1_2m_1991-2020"));
        const c = rg.rowOf(r.capital.lat) * rg.nlon + rg.colOf(r.capital.lon);
        monthly = rg.monthly(c); basis = "reanalysis";
        how = ` (${r.capital.name}, NCEP R1 point ${rg.latOf(Math.floor(c / rg.nlon)).toFixed(2)}, ${rg.lonOf(c % rg.nlon).toFixed(2)})`;
      }
      notes.push(`${r.name} (${r.key}): no usable city; using ${basis}${how}`);
    }
    if (!monthly || monthly.some((x) => !Number.isFinite(x))) throw new Error(`no climate for ${r.key} ${r.name}`);
    const annual = monthly.reduce((s, x) => s + x, 0) / monthly.length;
    const row = { monthly: monthly.map(r1), annual: r1(annual), nCities: list.length, popCovered: r2(popCovered) };
    if (basis !== "cities") row.basis = basis;
    out[r.key] = row;
  }

  const doc = {
    version: 1,
    source:
      "NOAA PSL GHCN_CAMS 0.5 deg land 2 m air temperature, long-term monthly mean 1991-2020 (air.mon.ltm.1991-2020.nc); " +
      "GeoNames cities15000 and countryInfo; NOAA NGDC ETOPO1 relief (cell elevations); " +
      "Antarctica only: NOAA PSL NCEP/NCAR Reanalysis 1 2 m air temperature, 1991-2020 (air.2m.mon.ltm.1991-2020.nc)",
    licence: "Temperature and relief: NOAA data, no restrictions on use. Population weights: GeoNames, CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/).",
    attribution: "Temperature: NOAA PSL GHCN_CAMS 1991–2020 normals. Population weights: GeoNames (CC BY 4.0).",
    credit: "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov",
    method:
      "Monthly mean near-surface air temperature (degC, Jan..Dec), 1991-2020, averaged over each country's GeoNames places of 15,000+ people, weighted by population. " +
      "The population not living in those places is spread over the same places in proportion to sqrt(place population). " +
      "Each place takes its 0.5 deg grid cell, or the nearest usable cell within 1.5 deg (cells with a monthly mean above 42 degC are treated as artefacts), " +
      "adjusted by 6.0 degC/km from the cell's mean elevation (ETOPO1, sea = 0 m) to the place's own (GeoNames), and held to an annual mean of at most 30.5 degC. " +
      "French Guiana counts as France; Hong Kong, Macao, Singapore, Bahrain and the other small countries drawn as dots (point rows) count for themselves; N. Cyprus and Somaliland are split from Cyprus and Somalia by location. " +
      "A country with no place uses its capital (basis: capital), else its polygon (basis: polygon; never for a point country, which has none); Antarctica, outside the grid, uses the reanalysis point nearest McMurdo (basis: reanalysis). " +
      "annual is the mean of the 12 months; nCities counts the places used; popCovered is their share of the population (capped at 1).",
    countries: out,
  };
  // One country per line, in data/countries.json order.
  const json = "{" + Object.entries(doc).map(([k, v]) => k === "countries"
    ? `"countries":{\n` + countries.rows.map((r) => `${JSON.stringify(r.key)}:${JSON.stringify(v[r.key])}`).join(",\n") + "\n}"
    : `${JSON.stringify(k)}:${JSON.stringify(v)}`).join(",\n") + "}\n";
  fs.writeFileSync(OUT, json);

  log(`grid: ${g.ok.reduce((s, x) => s + x, 0)} usable cells (${g.dropped} dropped as > ${MAX_PLAUSIBLE_C} degC)`);
  const withZ = cities.filter((c) => c.cell != null && c.z != null);
  const dzs = withZ.map((c) => zCell[c.cell] - c.z).sort((a, b) => a - b);
  log(`lapse: ${withZ.length} towns with an elevation; cell minus town elevation median ${dzs[dzs.length >> 1]} m, 5th..95th pct ${dzs[Math.floor(dzs.length * 0.05)]}..${dzs[Math.floor(dzs.length * 0.95)]} m (${LAPSE_C_PER_M * 1000} degC/km)`);
  log(`cap: ${capped.length} towns (${(capped.reduce((s, c) => s + c.pop, 0) / 1e6).toFixed(1)}M people) held to an annual mean of ${MAX_TOWN_ANNUAL_C} degC; largest: ${capped.sort((a, b) => b.pop - a.pop).slice(0, 8).map((c) => `${c.name} ${c.cc}`).join(", ")}`);
  log(`cities: ${cities.length} assigned, ${moved} moved to a nearby cell, ${lost.length} with no usable cell within ${NEAREST_DEG} deg` +
    (lost.length ? ` (largest: ${lost.sort((a, b) => b.pop - a.pop).slice(0, 8).map((c) => `${c.name} ${c.cc} ${Math.round(c.pop / 1e3)}k`).join(", ")})` : ""));
  const dl = [...dropped].sort((a, b) => b[1] - a[1]);
  log(`dropped territories without a key: ${dl.length} codes, ${Math.round(dl.reduce((s, x) => s + x[1], 0) / 1e3)}k people (largest: ${dl.slice(0, 8).map(([cc, p]) => `${cc} ${Math.round(p / 1e3)}k`).join(", ")})`);
  for (const n of notes) log(`fallback: ${n}`);
  log(`wrote ${path.relative(ROOT, OUT)}: ${Object.keys(out).length} countries, ${Buffer.byteLength(json)} bytes`);

  if (writeCities) {
    const rows = cities.filter((c) => c.cell != null).map((c) => [c.iso3, c.name, c.lat, c.lon, Math.round(c.w), c.z, zCell[c.cell], ...townMonthly(g, zCell, c.cell, c.z).map(r1)]);
    fs.writeFileSync(path.join(RAW, "city_cells.json"), JSON.stringify(rows));
  }
  return doc;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildClimate({ writeCities: process.argv.includes("--cities") });
}
