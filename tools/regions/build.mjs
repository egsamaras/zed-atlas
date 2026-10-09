// tools/regions/build.mjs: the last step of the region pipeline (SPEC §12.2.4) and the engine-side helpers it needs.
//
//   sh tools/regions/fetch.sh                              # raw inputs into data/raw/ (sha256-checked)
//   data/raw/regions/venv/bin/python -I tools/regions/grid.py   # GHS-POP -> data/raw/regions/grid005.npz
//   data/raw/regions/venv/bin/python -I tools/regions/build.py  # units, grouping, attributes -> data/raw/regions/regions-geo.json
//   node tools/regions/build.mjs                           # climate, scaling, rounding, sorting -> data/regions.json
//   node tools/regions/build.mjs --check                   # byte-exact against the committed data/regions.json
//
// Modes
//   (none)    reads data/raw/regions/regions-geo.json (build.py) and the package-1 climate inputs (data/raw/: GHCN_CAMS
//             1991-2020 normals, ETOPO1 cell elevations, GeoNames cities15000 and countryInfo), writes data/regions.json
//             and prints the checks of SPEC §12.2.6 that need no test runner (sums, climate shift, debit bound).
//   --check   builds the same text in memory and compares it with data/regions.json byte for byte (exit 1 on a
//             difference, 2 when the raw inputs are missing).
//   --base    writes data/raw/regions/base.json for build.py: the engine's countries (tools/zdata.mjs: order, iso3,
//             pop, area, capital, centroid, land neighbours and links), their 110m polygons, the airports and the
//             sea routes, so that build.py sees exactly the countries and edges the engine builds.
//
// What this step does (build.py does the geometry; see its header for the grouping rules):
//   - people: each region's raster people scaled so the country's regions sum exactly to its `pop` in
//     data/countries.json (integers; the last region, the smallest, takes the rounding);
//   - areaKm2: raster cell area scaled to the country's `areaKm2` (integers; the last region takes the rounding);
//   - urbanPct: raster urban share (people in 30" cells of >= 1,500/km2) logit-shifted by one delta per country
//     (bisection, shares clamped to 0.5-99.5% first) so the population-weighted mean is the country's urbanPct;
//     rounded to 0.01 (a share to 1e-4);
//   - tMonthly: the package-1 climate pipeline (tools/climate/build.mjs) per region: the region's GeoNames places
//     weighted by population plus the region's people outside them spread in proportion to sqrt(place population),
//     each place's GHCN_CAMS cell moved to the place's elevation at 6.0 degC/km; a region without a place uses the
//     usable cell nearest its centroid. Then shifted month by month by delta_m = national tMonthly[m] -
//     sum_r pop_r T_r[m] / pop, so the population-weighted mean equals the country's shipped climate (|delta| must be
//     <= 1.5 degC); rounded to 0.1 degC;
//   - lat, lon rounded to 0.01 deg; kmCentroid (great circle between the rounded centroids), lenKm and seaLinks km to
//     0.1 km; band people scaled like people and capped at the side's people; f to 1e-4 with the largest share taking
//     the rounding so that every neighbour's shares sum to exactly 1;
//   - sorting: regions by iso3, then pop descending (ties: id); adj by idA (< idB), then idB; borders by id, then
//     neighbour; one record per line.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import topojson from "topojson-client";
import { buildZData } from "../zdata.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
export const ROOT = resolve(HERE, "..", "..");
export const FILE = join(ROOT, "data", "regions.json");
export const RAW_REGIONS = join(ROOT, "data", "raw", "regions");
export const GEO_FILE = join(RAW_REGIONS, "regions-geo.json");
const BASE_FILE = join(RAW_REGIONS, "base.json");

// Engine and harness origin units (SPEC §12.5.1): each must sit in exactly one region of its country.
export const ORIGIN_UNITS = Object.freeze({ covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180" });
// Design values of the REG_* constants (SPEC §12.3.2), used for the debit bound when the engine does not carry them.
export const REG_DESIGN = Object.freeze({ REG_OPEN_E: 2.0, REG_WALK: 1.0, REG_AIR_MIX: 0.25, REG_DOM_AIR: 1 });

const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const R_EARTH = 6371; // as tools/zdata.mjs haversineKm
export function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLa = (lat2 - lat1) * r, dLo = (lon2 - lon1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(h)));
}
const round = (x, d) => { const k = 10 ** d; return Math.round(x * k) / k; };

// ---------------------------------------------------------------- --base
export async function writeBase(out = BASE_FILE) {
  const text = await baseText();
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
  return JSON.parse(text);
}

export async function baseText() {
  const z = await buildZData({ root: ROOT, quiet: true });
  const geoms = z.topo.objects.countries.geometries;
  const features = topojson.feature(z.topo, z.topo.objects.countries).features;
  const isoOf = new Map(z.countries.map((c) => [c.key, c.iso3]));
  const polys = (f) => { const g = f && f.geometry; return !g ? [] : g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : []; };
  const sea = readJSON(join(ROOT, "data", "sea.json")).routes.map((r) => ({ a: r.a, b: r.b, key: `${r.a}-${r.b}`, portA: r.portA, portB: r.portB }));
  const base = {
    note: "Written by node tools/regions/build.mjs --base for tools/regions/build.py: the engine's countries (tools/zdata.mjs order), their 110m polygons, airports and sea routes.",
    countries: z.countries.map((c, i) => ({
      index: i, key: c.key, iso3: c.iso3, name: c.name, point: !!c.point, inhabited: c.inhabited, pop: c.pop, areaKm2: c.areaKm2,
      urbanPct: c.urbanPct, airPaxM: c.airPaxM, capital: c.capital, centroid: c.centroid,
      neighbors: c.neighbors.map((k) => isoOf.get(k)), links: c.links.map((k) => isoOf.get(k)),
      polygons: i < geoms.length ? polys(features[i]) : [],
    })),
    airports: z.airports.filter((a) => !a.virtual).map((a) => ({ iata: a.iata, iso3: isoOf.get(a.key), lat: a.lat, lon: a.lon, paxM: a.paxM })),
    sea,
  };
  return JSON.stringify(base);
}

// Inputs whose current sha256 differs from the one build.py recorded in regions-geo.json (empty when up to date).
export async function staleInputs(geo) {
  const shaOf = (buf) => createHash("sha256").update(buf).digest("hex");
  const now = {
    "tools/regions/grid.py": shaOf(readFileSync(join(HERE, "grid.py"))),
    "tools/regions/build.py": shaOf(readFileSync(join(HERE, "build.py"))),
    "tools/regions/curation.json": shaOf(readFileSync(join(HERE, "curation.json"))),
    "data/borders.json": shaOf(readFileSync(join(ROOT, "data", "borders.json"))),
    "data/raw/regions/base.json": shaOf(await baseText()),
    "data/raw/cities15000.txt": shaOf(readFileSync(join(ROOT, "data", "raw", "cities15000.txt"))),
    "data/raw/countryInfo.txt": shaOf(readFileSync(join(ROOT, "data", "raw", "countryInfo.txt"))),
  };
  const rec = geo.inputs || {};
  return Object.keys(now).filter((k) => rec[k] !== now[k]);
}

// ---------------------------------------------------------------- climate (package-1 pipeline per region)
async function regionClimate(geo, countries, climateDoc) {
  const clim = await import("../climate/build.mjs");
  const g = clim.loadGrid("ghcncams_1991-2020", { maxPlausible: 42 });
  const zCell = clim.loadCellElevation(g);
  const { cities } = clim.loadCities(clim.loadCountries());
  const byId = new Map(cities.map((c) => [c.id, c]));
  const out = new Map();
  const notes = [];
  for (const [iso3, C] of Object.entries(geo.countries)) {
    const row = countries.get(iso3);
    const nat = climateDoc.countries[row.key].monthly;
    const T = [], P = [];
    for (const r of C.regions) {
      const list = (r.places || []).map((id) => byId.get(id)).filter((c) => c && c.iso3 === iso3);
      let monthly = null;
      const usable = [];
      for (const c of list) { const h = clim.cellFor(g, c.lat, c.lon); if (h) usable.push({ c, cell: h.cell }); }
      if (usable.length) {
        const S = usable.reduce((s, x) => s + x.c.w, 0), R = Math.max(0, r.pop - S), Q = usable.reduce((s, x) => s + Math.sqrt(x.c.w), 0);
        const acc = new Array(12).fill(0);
        let W = 0;
        for (const { c, cell } of usable) {
          const w = c.w + (R * Math.sqrt(c.w)) / Q;
          clim.townMonthly(g, zCell, cell, c.z).forEach((x, m) => (acc[m] += w * x));
          W += w;
        }
        monthly = acc.map((x) => x / W);
      } else {
        const h = clim.cellFor(g, r.lat, r.lon) || clim.cellFor(g, r.lat, r.lon, 3);
        if (!h) throw new Error(`regions: no climate cell near ${r.id} ${r.name} (${r.lat}, ${r.lon})`);
        monthly = g.monthly(h.cell);
        notes.push(`${r.id} ${r.name}: no GeoNames place, centroid cell ${h.dist.toFixed(2)} deg away`);
      }
      T.push(monthly); P.push(r.pop);
    }
    const pop = P.reduce((s, x) => s + x, 0);
    const delta = nat.map((t, m) => t - T.reduce((s, x, k) => s + P[k] * x[m], 0) / pop);
    C.regions.forEach((r, k) => out.set(r.id, T[k].map((x, m) => round(x + delta[m], 1))));
    out.set(`delta:${iso3}`, delta);
  }
  return { tm: out, notes };
}

// ---------------------------------------------------------------- scaling and rounding helpers
// Integers proportional to w summing exactly to total; the last entry takes the rounding (SPEC §12.2.3).
function scaleInts(w, total) {
  const s = w.reduce((a, x) => a + x, 0);
  const v = w.map((x) => Math.round((x * total) / s));
  v[v.length - 1] += total - v.reduce((a, x) => a + x, 0);
  return v;
}
// Shares of w to 1e-4 summing to exactly 1 (the largest share takes the rounding; zero shares dropped by the caller).
function shares4(w) {
  const s = w.reduce((a, x) => a + x, 0);
  const v = w.map((x) => Math.round((x / s) * 1e4));
  let big = 0;
  v.forEach((x, k) => { if (x > v[big]) big = k; });
  v[big] += 1e4 - v.reduce((a, x) => a + x, 0);
  return v.map((x) => x / 1e4);
}
const logit = (p) => Math.log(p / (1 - p));
const expit = (x) => 1 / (1 + Math.exp(-x));
// One delta per country on the logit scale so the population-weighted mean share equals target (SPEC §12.2.3).
function shiftUrban(shares, pops, target) {
  const s = shares.map((u) => logit(Math.min(0.995, Math.max(0.005, u))));
  const P = pops.reduce((a, x) => a + x, 0);
  const mean = (d) => s.reduce((a, x, k) => a + pops[k] * expit(x + d), 0) / P;
  let lo = -20, hi = 20;
  for (let it = 0; it < 200; it++) { const mid = (lo + hi) / 2; if (mean(mid) < target) lo = mid; else hi = mid; }
  const d = (lo + hi) / 2;
  return { u: s.map((x) => expit(x + d)), delta: d };
}

// ---------------------------------------------------------------- the build
export async function buildRegions({ geoFile = GEO_FILE, log = console.log } = {}) {
  if (!existsSync(geoFile)) throw Object.assign(new Error(`missing ${relative(ROOT, geoFile)}: run the region pipeline (tools/regions/build.mjs header)`), { code: "NORAW" });
  const geo = readJSON(geoFile);
  const rows = readJSON(join(ROOT, "data", "countries.json"));
  const countries = new Map(rows.map((r) => [r.iso3, r]));
  const climateDoc = readJSON(join(ROOT, "data", "climate.json"));
  const sha = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");

  // people, area, urban share per country (raw -> scaled)
  for (const [iso3, C] of Object.entries(geo.countries)) {
    const row = countries.get(iso3);
    const order = C.regions.map((r, k) => k).sort((a, b) => (C.regions[b].rawPop - C.regions[a].rawPop) || (C.regions[a].id < C.regions[b].id ? -1 : 1));
    C.regions = order.map((k) => C.regions[k]);
    const pops = scaleInts(C.regions.map((r) => r.rawPop), row.pop);
    const areas = scaleInts(C.regions.map((r) => r.rawArea), row.areaKm2);
    C.scale = row.pop / C.regions.reduce((s, r) => s + r.rawPop, 0);
    C.regions.forEach((r, k) => { r.pop = pops[k]; r.areaKm2 = areas[k]; r.lat = round(r.rawLat, 2); r.lon = round(r.rawLon, 2); });
    const sh = shiftUrban(C.regions.map((r) => (r.rawPop > 0 ? r.rawUrban / r.rawPop : 0)), pops, row.urbanPct / 100);
    C.urbanDelta = sh.delta;
    C.regions.forEach((r, k) => { r.urbanPct = round(100 * sh.u[k], 2); });
  }
  const { tm, notes } = await regionClimate(geo, countries, climateDoc);

  // regions, sorted by iso3 then pop descending
  const isos = Object.keys(geo.countries).sort();
  const regions = [];
  for (const iso3 of isos) {
    for (const r of geo.countries[iso3].regions) {
      regions.push({ id: r.id, iso3, name: r.name, units: r.units, pop: r.pop, areaKm2: r.areaKm2, urbanPct: r.urbanPct, lat: r.lat, lon: r.lon,
        capital: !!r.capital, airports: r.airports.slice().sort(), tMonthly: tm.get(r.id), ports: r.ports.slice().sort() });
    }
  }
  const byId = new Map(regions.map((r) => [r.id, r]));
  const adj = [], borders = [], links = [], seaLinks = [], excluded = {}, unassigned = {};
  for (const iso3 of isos) {
    const C = geo.countries[iso3];
    for (const [a, b, lenKm, bandA, bandB, kind] of C.adj) {
      const [ra, rb] = a < b ? [byId.get(a), byId.get(b)] : [byId.get(b), byId.get(a)];
      const [ba, bb] = a < b ? [bandA, bandB] : [bandB, bandA];
      adj.push([ra.id, rb.id, round(lenKm, 1), round(haversineKm(ra.lat, ra.lon, rb.lat, rb.lon), 1),
        Math.min(ra.pop, Math.round(ba * C.scale)), Math.min(rb.pop, Math.round(bb * C.scale)), kind]);
    }
    for (const [nb, list] of Object.entries(C.borders)) {
      const f = shares4(list.map((x) => x[1]));
      list.forEach(([id], k) => { if (f[k] > 0) borders.push([id, nb, f[k]]); });
    }
    for (const [id, partner] of C.links) links.push([id, partner]);
    for (const [ua, ub, km] of C.seaLinks) seaLinks.push(ua < ub ? [ua, ub, round(km, 1)] : [ub, ua, round(km, 1)]);
    if (C.excluded.length) excluded[iso3] = C.excluded.slice().sort();
    unassigned[iso3] = Math.round(C.unassigned);
  }
  const cmp = (x, y) => (x < y ? -1 : x > y ? 1 : 0);
  adj.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1]));
  borders.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1]));
  links.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1]));
  seaLinks.sort((x, y) => cmp(x[0], y[0]) || cmp(x[1], y[1]));

  const doc = {
    about: "Sub-national regions of the 37 largest countries for the Zed Atlas engine (SPEC §12.2): groups of Natural Earth 10m admin-1 units " +
      "(states, provinces, oblasts), built by tools/regions/ (fetch.sh, grid.py, build.py, build.mjs; curation in tools/regions/curation.json) " +
      "and rebuilt byte for byte by `node tools/regions/build.mjs --check`. Every regional number comes from GHS-POP R2023A (epoch 2020) on one " +
      "0.05-degree raster, scaled to the country rows of data/countries.json; climate from the package-1 pipeline (data/climate.json). " +
      "Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0. " +
      "Administrative units: Natural Earth admin-1 states and provinces v5.1.1, public domain. " +
      "Fields: regions (by iso3, then pop descending; region 0 of a country is its most populous): id, the anchor unit's NE adm1_code; units, " +
      "NE adm1_code values; pop (people, summing exactly to the country's pop); areaKm2 (summing to its areaKm2); urbanPct (share of people in " +
      "30\" cells of at least 1,500 per km2, logit-shifted so the population-weighted mean is the country's urbanPct); lat, lon (population-weighted " +
      "centroid, snapped to the most populous cell when outside the region); capital; airports (IATA codes of data/airports.json rows in the region); " +
      "tMonthly (degC, Jan..Dec, shifted so the population-weighted mean is the country's data/climate.json row); ports (data/sea.json route keys " +
      "a-b whose port on this country's side lies in the region). adj: [idA, idB, lenKm (shared boundary, raster cell edges; 0 for a strait pair), " +
      "kmCentroid, bandA, bandB (people within 50 km of the shared boundary on each side, or of the other side across a strait), kind (0 land, " +
      "1 strait of at most 25 km)], idA < idB. borders: [id, neighbourIso3, f], each land neighbour's attachment shares (people within 50 km of " +
      "that border plus 1,000 per border km), summing to 1. links: [id, partnerIso3], the region nearest the fixed-link partner. seaLinks: " +
      "[unitA, unitB, km], the grouping links between island components (no movement). excluded: units removed from a split country, rule 2 " +
      "(units of other engine countries inside its map polygon, such as Hong Kong's districts) and rule 3 (its own units whose people lie mostly " +
      "in another engine country or in none). unassigned: raster people of the country's map polygon that no unit covers within 3 cells.",
    sources: geo.sources.concat([
      { name: "GeoNames cities15000 (climate weights, as data/climate.json)", url: "https://download.geonames.org/export/dump/cities15000.zip", licence: "CC BY 4.0", sha256: sha(join(ROOT, "data", "raw", "cities15000.txt")) },
      { name: "NOAA PSL GHCN_CAMS 1991-2020 normals (as data/climate.json, via tools/climate/grid.py)", url: "https://downloads.psl.noaa.gov/Datasets/ghcncams/Derived/air.mon.ltm.1991-2020.nc", licence: "NOAA data, no restrictions on use", sha256: sha(join(ROOT, "data", "raw", "air.mon.ltm.1991-2020.nc")) },
    ]),
    method: geo.method,
    version: 1,
    regions, adj, borders, links, seaLinks, excluded, unassigned,
  };
  const line = (x) => JSON.stringify(x);
  const text = "{" + [
    `"about":${line(doc.about)}`, `"sources":[\n${doc.sources.map(line).join(",\n")}\n]`, `"method":${line(doc.method)}`, `"version":1`,
    `"regions":[\n${regions.map(line).join(",\n")}\n]`, `"adj":[\n${adj.map(line).join(",\n")}\n]`, `"borders":[\n${borders.map(line).join(",\n")}\n]`,
    `"links":${line(links)}`, `"seaLinks":[\n${seaLinks.map(line).join(",\n")}\n]`, `"excluded":${line(excluded)}`, `"unassigned":${line(unassigned)}`,
  ].join(",\n") + "}\n";

  // report
  const dmax = Math.max(...isos.map((iso3) => Math.max(...tm.get(`delta:${iso3}`).map(Math.abs))));
  if (dmax > 1.5) throw new Error(`regions: climate shift ${dmax.toFixed(2)} degC exceeds 1.5 (SPEC §12.2.3)`);
  const worst = isos.map((iso3) => [iso3, Math.max(...tm.get(`delta:${iso3}`).map(Math.abs))]).sort((a, b) => b[1] - a[1]).slice(0, 5);
  log(`regions: ${regions.length} in ${isos.length} countries; adj ${adj.length}; borders ${borders.length}; links ${links.length}; seaLinks ${seaLinks.length}; ${Buffer.byteLength(text)} bytes`);
  log(`climate shift: max |delta| ${dmax.toFixed(2)} degC (${worst.map(([k, v]) => `${k} ${v.toFixed(2)}`).join(", ")}); ${notes.length} regions without a GeoNames place`);
  for (const n of notes) log(`  ${n}`);
  return { doc, text, climateDeltaMax: dmax };
}

// ---------------------------------------------------------------- worst-case daily debit shares (SPEC §12.3.8)
// From the national world of the engine (createWorld on ZDATA) and the region file, with every daily factor at its
// maximum: bitten = sum riG*REFUGEE_MULT + sum riA + a_r * sum_e airPerDay_e / pop0_i + sum_land LAND_E*REFUGEE_MULT*
// landShareE_e*b_er + sum_sea LAND_E*max(seaShareE_e, seaExShareE_e)*b_er; zombies = sum riZ + sum_land LAND_Z*
// landShareZ_e*(link ? LINK_Z_MULT : 1)*b_er. The REG_* constants come from ZSim.CONSTANTS when the engine has them,
// else the §12.3.2 design values. Returns {bitten, zombies, rBitten, rZombies, rows}.
export function regionDebits(ZSim, world, zdata, doc) {
  const K = ZSim.CONSTANTS, RK = { ...REG_DESIGN };
  for (const k of Object.keys(RK)) if (typeof K[k] === "number") RK[k] = K[k];
  const idxOfIso = new Map(zdata.countries.map((c, i) => [c.iso3, i]));
  const aptIdx = new Map();
  zdata.airports.forEach((a, k) => { if (!a.virtual) aptIdx.set(`${a.country}:${a.iata}`, k); });
  const regs = doc.regions.map((r) => ({ ...r, i: idxOfIso.get(r.iso3) }));
  const rOf = new Map(regs.map((r, k) => [r.id, k]));
  const pop0 = (i) => world.pop0[i];
  // per-region terms
  const road = new Float64Array(regs.length), walk = new Float64Array(regs.length), dom = new Float64Array(regs.length);
  for (const [a, b, , , bandA, bandB] of doc.adj) {
    const ra = rOf.get(a), rb = rOf.get(b), m = Math.min(bandA, bandB);
    const kind = doc.adj.find((x) => x[0] === a && x[1] === b)[6];
    for (const [r, s] of [[ra, rb], [rb, ra]]) {
      road[r] += K.LAND_E * RK.REG_OPEN_E * m / regs[r].pop;
      walk[r] += K.LAND_Z * RK.REG_WALK * m / regs[r].pop * (kind === 1 ? K.LINK_Z_MULT : 1);
      void s;
    }
  }
  // domestic air: Ddom_i K_rs / W_i / pop_r
  const byCountry = new Map();
  regs.forEach((r, k) => { (byCountry.get(r.i) || byCountry.set(r.i, []).get(r.i)).push(k); });
  for (const [i, ks] of byCountry) {
    const c = zdata.countries[i];
    const apts = [];
    for (const k of ks) for (const iata of regs[k].airports) { const a = zdata.airports[aptIdx.get(`${i}:${iata}`)]; apts.push({ k, a }); }
    let W = 0;
    const Kr = new Float64Array(regs.length);
    for (const p of apts) for (const q of apts) {
      if (p === q) continue;
      const v = (p.a.paxM * q.a.paxM) / (haversineKm(p.a.lat, p.a.lon, q.a.lat, q.a.lon) + K.AIR_D0_KM);
      W += v;
      if (p.k !== q.k) Kr[p.k] += v;
    }
    const Ddom = (1e6 * c.airPaxM * (1 - world.intlShare[i])) / 730;
    if (W > 0) for (const k of ks) dom[k] = (RK.REG_DOM_AIR * Ddom * Kr[k]) / W / regs[k].pop;
  }
  // air access a_r
  const airOut = new Float64Array(zdata.countries.length);
  for (let i = 0; i < world.n; i++) { let s = 0; for (let e = world.airFrom[i]; e < world.airFrom[i + 1]; e++) s += world.airPerDay[e]; airOut[i] = s / pop0(i); }
  const acc = new Float64Array(regs.length);
  for (const [i, ks] of byCountry) {
    let pax = 0;
    const w = ks.map((k) => regs[k].airports.reduce((s, iata) => s + zdata.airports[aptIdx.get(`${i}:${iata}`)].paxM, 0));
    pax = w.reduce((s, x) => s + x, 0);
    ks.forEach((k, j) => {
      const share = pax > 0 ? w[j] / pax : regs[k].pop / pop0(i);
      acc[k] = RK.REG_AIR_MIX + (1 - RK.REG_AIR_MIX) * share * pop0(i) / regs[k].pop;
    });
  }
  // land / link and sea attachments
  const land = new Float64Array(regs.length), landZ = new Float64Array(regs.length), sea = new Float64Array(regs.length);
  const fOf = new Map();
  for (const [id, nb, f] of doc.borders) fOf.set(`${id}|${nb}`, f);
  for (const [id, nb] of doc.links) fOf.set(`${id}|${nb}`, 1);
  for (let k = 0; k < regs.length; k++) {
    const i = regs[k].i, b = (f) => (f * pop0(i)) / regs[k].pop;
    for (let e = world.landFrom[i]; e < world.landFrom[i + 1]; e++) {
      const nb = zdata.countries[world.landTo[e]].iso3;
      const f = fOf.get(`${regs[k].id}|${nb}`) || 0;
      if (!f) continue;
      land[k] += K.LAND_E * K.REFUGEE_MULT * world.landShareE[e] * b(f);
      landZ[k] += K.LAND_Z * world.landShareZ[e] * (world.landIsLink[e] ? K.LINK_Z_MULT : 1) * b(f);
    }
    if (world.seaFrom) for (let e = world.seaFrom[i]; e < world.seaFrom[i + 1]; e++) {
      const j = world.seaTo[e], ia = zdata.countries[i].iso3, ja = zdata.countries[j].iso3;
      const key = ia < ja ? `${ia}-${ja}` : `${ja}-${ia}`;
      if (!regs[k].ports.includes(key)) continue;
      sea[k] += K.LAND_E * Math.max(world.seaShareE[e], world.seaExShareE[e]) * b(1);
    }
  }
  const rows = regs.map((r, k) => ({ id: r.id, iso3: r.iso3, name: r.name,
    bitten: road[k] * K.REFUGEE_MULT + dom[k] + acc[k] * airOut[r.i] + land[k] + sea[k], zombies: walk[k] + landZ[k],
    road: road[k] * K.REFUGEE_MULT, dom: dom[k], air: acc[k] * airOut[r.i], land: land[k], sea: sea[k], walk: walk[k], landZ: landZ[k] }));
  let rb = 0, rz = 0;
  rows.forEach((x, k) => { if (x.bitten > rows[rb].bitten) rb = k; if (x.zombies > rows[rz].zombies) rz = k; });
  return { bitten: rows[rb].bitten, zombies: rows[rz].zombies, rBitten: rb, rZombies: rz, rows };
}

// ---------------------------------------------------------------- CLI
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  if (args.includes("--base")) {
    const b = await writeBase();
    console.log(`wrote ${relative(ROOT, BASE_FILE)}: ${b.countries.length} countries, ${b.airports.length} airports, ${b.sea.length} sea routes`);
  } else {
    let res;
    try {
      res = await buildRegions({ log: args.includes("--check") ? () => {} : console.log });
    } catch (e) {
      if (e.code === "NORAW") { console.error(`regions: ${e.message}`); process.exit(2); }
      throw e;
    }
    const stale = await staleInputs(readJSON(GEO_FILE));
    if (stale.length) {
      console.error(`regions: data/raw/regions/regions-geo.json is stale (changed since build.py ran: ${stale.join(", ")}); ` +
        "run data/raw/regions/venv/bin/python -I tools/regions/build.py");
      if (args.includes("--check")) process.exit(1);
    }
    if (args.includes("--check")) {
      const cur = existsSync(FILE) ? readFileSync(FILE, "utf8") : "";
      if (cur === res.text) console.log(`data/regions.json: byte-exact (${Buffer.byteLength(cur)} bytes)`);
      else { console.error("data/regions.json differs from the pipeline's output: run node tools/regions/build.mjs"); process.exit(1); }
    } else {
      writeFileSync(FILE, res.text);
      console.log(`wrote ${relative(ROOT, FILE)}`);
      // the national world of the engine: package 4 changes no national field (SPEC §12.3.3), so the frozen v5 engine
      // gives the same airPerDay, landShareE/Z and seaShareE; the REG_* constants are the §12.3.2 design values
      const ZSim = (await import("../baseline-v5/sim.js")).default;
      const z = await buildZData({ root: ROOT, quiet: true });
      const d = regionDebits(ZSim, ZSim.createWorld(z), z, res.doc);
      const top = (k) => d.rows.slice().sort((a, b) => b[k] - a[k]).slice(0, 3).map((x) => `${x.name} (${x.iso3}) ${x[k].toFixed(3)}`).join(", ");
      console.log(`debit bound (worst daily share, must be < 0.5): bitten ${d.bitten.toFixed(3)} [${top("bitten")}]; zombies ${d.zombies.toFixed(3)} [${top("zombies")}]`);
    }
  }
}
