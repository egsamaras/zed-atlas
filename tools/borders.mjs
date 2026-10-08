#!/usr/bin/env node
// tools/borders.mjs: builds data/borders.json, the land-border data behind the engine's land coupling (SPEC §2.8, §10.4),
// and data/reference/bts-border-crossings.json, the BTS totals the realism harness and the tests check against.
//
// Usage: node tools/borders.mjs [--check]
//   (no flag)  writes data/borders.json and data/reference/bts-border-crossings.json
//   --check    rebuilds both in memory and exits non-zero when either file differs (test/borders.test.mjs runs it)
//
// Inputs, all in the repo (none is inlined into the page; tools/zdata.mjs copies the fields the engine needs into ZDATA):
//   data/raw/cities15000.txt            GeoNames places with 15,000+ people (CC BY 4.0, https://www.geonames.org/)
//   data/raw/countryInfo.txt            GeoNames country codes (ISO 3166 alpha-2 -> alpha-3)
//   data/countries-110m.json            Natural Earth 110m admin-0 (public domain), the map the engine uses
//   data/countries.json                 geometry key -> iso3
//   data/raw/ghcncams_elev.i16          mean NOAA ETOPO1 elevation (public domain) of each 0.5° GHCN_CAMS cell, sea = 0 m
//                                       (Int16 LE, 360 rows from 90°N x 720 columns from 0°E; tools/climate/grid.py)
//   data/raw/bts-border-crossings.json  U.S. BTS Border Crossing/Entry Data, the unedited query responses for 2019, 2023
//                                       and 2024 (public domain). Fetched with, per year Y:
//     curl -G https://data.bts.gov/resource/keg4-3bc2.json --data-urlencode '$select=border,measure,sum(value)' \
//       --data-urlencode "\$where=date between 'Y-01-01T00:00:00' and 'Y-12-31T23:59:59'" --data-urlencode '$group=border,measure'
//
// Fields of each pairs[] row (SPEC §10.4.2), with source and licence:
//   popA, popB  people in GeoNames cities (15,000+) within 50 km of the shared border, on side a and side b (GeoNames,
//               CC BY 4.0). Every GeoNames city is assigned to the nearest sample of a border of its own country (arcs
//               sampled every 0.1°) and counts towards that pair's side when it lies within 50 km. A side with no such
//               city gets 0 (the engine floors it). Every land border pair of the engine is written (ZDATA neighbours: the
//               110m neighbours minus overseas-territory borders, tools/zdata.mjs), including those with no town on
//               either side: leaving them out made the engine fall back to its reach-based estimate there, which coupled
//               the emptiest borders (Arctic, Sahara, Pamir) more strongly than populated ones.
//   cls         openness class: in CLOSED -> closed; else in RESTRICTED -> restricted; else in an open group -> open;
//               else normal (curated below from public reporting on each border, each entry with its reason).
//   bloc        the open group's name, else the first NORMAL_BLOCS group holding both countries, else null (a tag only).
//   lenKm       Σ haversine length (R = 6371 km) over consecutive points of every 110m arc owned by exactly this pair's
//               two geometries (Natural Earth, public domain).
//   elev80      80th percentile (sorted index floor(0.8·(m−1))) of elevation samples along those arcs: on each segment,
//               max(1, ceil(hypot(Δlon, Δlat)/0.1)) points at fractions s/steps, each read from its 0.5° cell (ETOPO1).
//   terrain     TERRAIN_OVERRIDES[pair] ?? max(0.2, exp(−max(0, elev80 − 1500)/2000)), 2 decimals.
//   vol, volSrc measured inbound persons per day, data pairs only (VOLUMES; BTS, public domain).
//
// Small countries (realism package 3, SPEC §11.5.4). The 27 small countries drawn as dots (data/countries.json rows with
// `point: true`) have no 110m shape, so their land pairs come from the rows' `landBorders` (not from buildZData, whose
// polygon pairs are used for every other pair) and get the point rule instead of the arc rule:
//   popA/popB   the point side: every GeoNames place (15,000+) of the point country, at any distance (none of these
//               countries is more than about 50 km across); the other side: the neighbour's places within 50 km of
//               the point country's capital.
//   lenKm       POINT_BORDERS: CIA World Factbook, "Land boundaries" (public domain).
//   elev80      the elevation of the 0.5° cell that holds the point country's capital (the same grid); terrain by the
//               same formula.
//   cls, bloc   the same curated lists: the Schengen group lists LIE, and the open group "Open by agreement" holds
//               FRA-MCO and ITA-SMR; AND and the Chinese SARs keep their border posts (normal).
//
// Not used: OpenStreetMap or OpenFlights data (ODbL); nothing derived from them is shipped or sets a class. Eurostat has
// no pair-level land-crossing counts inside Schengen (internal borders are not counted), so the open class is a
// calibration constant judged against the proxy, not data.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildZData } from "./zdata.mjs";

const ROOT = resolve(fileURLToPath(import.meta.url), "../..");
const NEAR_KM = 50, SAMPLE_DEG = 0.1, R_KM = 6371;
const OUT_FILE = "data/borders.json";
const BTS_RAW = "data/raw/bts-border-crossings.json";
const BTS_REF = "data/reference/bts-border-crossings.json";

// [a, b, mult, reason]: borders with no regular crossing; mult multiplies every land crossing of the pair (bitten and
// zombie). The DMZ is lower than the rest: over 64 seeds a Shambler from South Korea walks into North Korea 5 times at
// 0.01 and 15 times at 0.05 (the realism target is at most 2 in 16). The last four were added by realism package 2
// (KHM-THA moved here from RESTRICTED in its review: its reason says the crossings are shut).
export const CLOSED = Object.freeze([
  ["KOR", "PRK", 0.01, "Korean Demilitarized Zone: minefields and fences, no civilian crossing since the 1953 armistice (a handful of defections a year), so lower than the other closed borders"],
  ["CHN", "PRK", 0.1, "North Korea seals its borders: crossings limited to a few guarded bridges (Dandong-Sinuiju), closed to ordinary travel"],
  ["PRK", "RUS", 0.05, "17 km Tumen river border with one rail bridge and no road crossing"],
  ["CHN", "IND", 0.05, "Himalayan Line of Actual Control: militarised, no regular passenger crossing"],
  ["BTN", "CHN", 0.05, "Himalayan border with no official crossing"],
  ["CHN", "NPL", 0.1, "High Himalaya: a few passes (Kerung, Tatopani), often closed"],
  ["AFG", "CHN", 0.05, "Wakhan Corridor above 4,000 m: no crossing open to travellers"],
  ["CHN", "PAK", 0.1, "Karakoram: the only road is the Khunjerab Pass (4,693 m), closed in winter"],
  ["CHN", "TJK", 0.1, "Pamir: the only road is the Kulma Pass (4,362 m), seasonal"],
  ["IND", "PAK", 0.05, "Militarised border and Line of Control: Attari-Wagah is the only regular road crossing"],
  ["ARM", "TUR", 0.05, "Closed by Turkey since 1993"],
  ["ARM", "AZE", 0.05, "Closed and militarised since the Nagorno-Karabakh war"],
  ["DZA", "MAR", 0.05, "Land border closed since 1994"],
  ["ISR", "LBN", 0.05, "Blue Line: closed, no crossing"],
  ["ISR", "SYR", 0.05, "Golan ceasefire line: closed, patrolled by UN observers"],
  ["GUY", "VEN", 0.05, "Disputed rainforest border with no road crossing"],
  ["ERI", "ETH", 0.1, "Militarised border; crossings closed again since 2019 after a brief reopening in 2018"],
  ["FIN", "RUS", 0.05, "Closed by Finland to all travellers since late 2023"],
  ["RUS", "UKR", 0.05, "War since 2022: a front line and a mined border, no civilian crossing"],
  ["BLR", "UKR", 0.05, "Closed by Ukraine since February 2022; mined"],
  ["KHM", "THA", 0.05, "Thailand shut every land crossing with Cambodia during the 2025 border clashes; a militarised line with landmines and no regular crossing since"],
]);

// [a, b, reason]: open but cut back (as of 2025): crossings closed or reduced, few crossing points, or many travellers
// turned back. The class multiplies bitten crossings by CLASS_RESTRICTED (0.3, a judgment call, not fitted to data).
export const RESTRICTED = Object.freeze([
  ["EST", "RUS", "Crossings cut back since 2022: Estonia bars most Russian citizens (since September 2022) and the Narva-Ivangorod crossing is open to pedestrians only since 2024"],
  ["LVA", "RUS", "Crossings cut back since 2022: Latvia bars most Russian citizens (since September 2022); a few crossing points with long checks"],
  ["LTU", "RUS", "Kaliningrad border, cut back since 2022: Lithuania bars most Russian citizens (since September 2022); a few crossing points with long checks"],
  ["POL", "RUS", "Kaliningrad border, cut back since 2022: Poland bars most Russian citizens (since September 2022); a few crossing points with long checks"],
  ["BLR", "POL", "Cut back since the 2021 migrant crisis: Poland fenced the border and closed most crossings; Terespol-Brest is the main one left for travellers"],
  ["BLR", "LTU", "Cut back since the 2021 migrant crisis: Lithuania fenced the border and closed two of its six crossings in 2023"],
  ["BLR", "LVA", "Cut back since the 2021 migrant crisis: Latvia fenced the border and closed the Silene crossing in 2023, leaving Paternieki"],
  ["SYR", "TUR", "Turkey walled most of the border after 2015; a few crossings (Bab al-Hawa, Bab al-Salam) for aid, trade and returning refugees"],
  ["SAU", "YEM", "War since 2015: a fenced, militarised border; al-Wadiah is the only regular crossing"],
  ["EGY", "ISR", "Fenced border: Taba is the only regular passenger crossing"],
  ["ISR", "PSE", "West Bank: Israeli permit regime and checkpoints; few crossing points open to Palestinians"],
  ["JOR", "PSE", "Allenby (King Hussein) Bridge, the only crossing for West Bank Palestinians, under an Israeli permit regime and often closed"],
  ["AZE", "GEO", "Azerbaijan has kept its land borders shut to most passenger traffic since March 2020 (renewed repeatedly; freight and a few categories of traveller still cross). Restricted, not closed: an administrative closure holds back travellers but not the dead"],
  ["AZE", "IRN", "Azerbaijan has kept its land borders shut to most passenger traffic since March 2020 (renewed repeatedly; freight and a few categories of traveller still cross). Restricted, not closed: an administrative closure holds back travellers but not the dead"],
  ["AZE", "RUS", "Azerbaijan has kept its land borders shut to most passenger traffic since March 2020 (renewed repeatedly; freight and a few categories of traveller still cross). Restricted, not closed: an administrative closure holds back travellers but not the dead"],
  ["NOR", "RUS", "Storskog, the only crossing: Norway has turned back most Russian visitors since it barred Russian tourists in May 2023"],
  ["DJI", "ERI", "Disputed and militarised since the 2008 Ras Doumeira clashes; little regular traffic between the two"],
]);

// Open groups (no routine border checks): class open, bitten crossings ×CLASS_OPEN (2.0, a judgment call). A group
// lists members (every engine land pair between two members is open) or explicit pairs.
export const OPEN_GROUPS = Object.freeze([
  { name: "Schengen", members: ["AUT", "BEL", "BGR", "HRV", "CZE", "DNK", "EST", "FIN", "FRA", "DEU", "GRC", "HUN", "ISL", "ITA", "LVA", "LIE", "LTU", "LUX", "MLT", "NLD", "NOR", "POL", "PRT", "ROU", "SVK", "SVN", "ESP", "SWE", "CHE"],
    reason: "Schengen area, members as of 2025 (Bulgaria and Romania fully since January 2025): no routine checks at most internal borders, though several members run temporary checks (Germany at all its land borders since September 2024, the Netherlands since December 2024, Poland on its German and Lithuanian borders since July 2025). Liechtenstein and Malta are small countries drawn as dots: Liechtenstein's borders with Austria and Switzerland are Schengen borders, and Malta has none" },
  { name: "Common Travel Area", members: ["GBR", "IRL"],
    reason: "Common Travel Area: no routine passport checks between Ireland and Northern Ireland" },
  { name: "Union State", members: ["BLR", "RUS"],
    reason: "Union State of Russia and Belarus: no border controls between the two" },
  { name: "Open by treaty", pairs: [["IND", "NPL"], ["BTN", "IND"]],
    reason: "Open borders by treaty: India-Nepal Treaty of Peace and Friendship (1950) and India-Bhutan Friendship Treaty (1949, renewed 2007); citizens cross without passport or visa" },
  { name: "CA-4", members: ["GTM", "SLV", "HND", "NIC"],
    reason: "CA-4 Border Control Agreement (2006): citizens of Guatemala, El Salvador, Honduras and Nicaragua cross with an identity card" },
  { name: "Open by agreement", pairs: [["FRA", "MCO"], ["ITA", "SMR"]],
    reason: "Open by bilateral agreement, though Monaco and San Marino are not Schengen members: France and Monaco (the Franco-Monegasque treaties; France carries out Monaco's Schengen controls, and there are none at the land border) and Italy and San Marino (the Convention of Friendship and Good Neighbourliness of 1939; no border controls)" },
]);

// Visa-free blocs that keep border posts: class normal, a tag only (the engine ignores bloc).
export const NORMAL_BLOCS = Object.freeze([
  { name: "ECOWAS", members: ["BEN", "CPV", "CIV", "GMB", "GHA", "GIN", "GNB", "LBR", "NGA", "SEN", "SLE", "TGO"] },
  { name: "Alliance of Sahel States", members: ["MLI", "BFA", "NER"] },
  { name: "Mercosur", members: ["ARG", "BRA", "PRY", "URY", "BOL"] },
  { name: "EAEU", members: ["RUS", "BLR", "KAZ", "KGZ", "ARM"] },
  { name: "GCC", members: ["SAU", "ARE", "KWT", "QAT", "OMN"] },
  { name: "EAC", members: ["KEN", "UGA", "TZA", "RWA", "BDI", "SSD", "COD", "SOM"] },
]);

// [a, b, terrain, reason]: replaces the elevation rule where the border is impassable for another reason.
export const TERRAIN_OVERRIDES = Object.freeze([
  ["COL", "PAN", 0.2, "Darién Gap: roadless rainforest, no road crossing"],
]);

// [a, b, lenKm, source]: the land borders of the small countries drawn as dots (SPEC §11.5.4), which the 110m map cannot
// measure. Every pair here must be a `landBorders` pair of data/countries.json, and every such pair must be here.
const FACTBOOK = "CIA World Factbook, Land boundaries (public domain)";
export const POINT_BORDERS = Object.freeze([
  ["AND", "ESP", 63, `${FACTBOOK}: Andorra, border countries France 55 km, Spain 63 km`],
  ["AND", "FRA", 55, `${FACTBOOK}: Andorra, border countries France 55 km, Spain 63 km`],
  ["AUT", "LIE", 34, `${FACTBOOK}: Liechtenstein, border countries Austria 34 km, Switzerland 41 km`],
  ["CHE", "LIE", 41, `${FACTBOOK}: Liechtenstein, border countries Austria 34 km, Switzerland 41 km`],
  ["CHN", "HKG", 33, `${FACTBOOK}: Hong Kong, border countries China 33 km`],
  ["CHN", "MAC", 3, `${FACTBOOK}: Macau, border countries China 3 km`],
  ["FRA", "MCO", 6, `${FACTBOOK}: Monaco, border countries France 6 km`],
  ["ITA", "SMR", 37, `${FACTBOOK}: San Marino, border countries Italy 37 km`],
]);

// [a, b, persons per day, source id]. U.S. BTS Border Crossing/Entry Data, inbound persons in 2024 (Personal Vehicle
// Passengers + Bus Passengers + Pedestrians + Train Passengers) / 366 days; US-Canada 46,398,443 and US-Mexico
// 182,851,245 a year. Query: https://data.bts.gov/resource/keg4-3bc2.json?$select=border,measure,sum(value)
//   &$where=date between '2024-01-01T00:00:00' and '2024-12-31T23:59:59'&$group=border,measure
// buildBorders checks these against data/raw/bts-border-crossings.json (or the reference file) and throws on a mismatch.
export const VOLUMES = Object.freeze([
  ["CAN", "USA", 126772, "bts2024"],
  ["MEX", "USA", 499594, "bts2024"],
]);

const BTS = Object.freeze({
  source: "U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data",
  url: "https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2",
  licence: "Public domain (U.S. federal government work)",
  measures: ["Personal Vehicle Passengers", "Bus Passengers", "Pedestrians", "Train Passengers"],
  unit: "inbound persons per calendar year",
  borders: { MEX: "US-Mexico Border", CAN: "US-Canada Border" },
  design2024: { MEX: 182851245, CAN: 46398443 }, // the totals SPEC §10.4.1 was designed with
});
const VOLUME_SOURCES = Object.freeze({
  bts2024: { year: "2024", pairs: { "CAN-USA": "CAN", "MEX-USA": "MEX" } },
});

function haversineKm(la1, lo1, la2, lo2) {
  const r = Math.PI / 180;
  const h = Math.sin((la2 - la1) * r / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin((lo2 - lo1) * r / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
}
const pairId = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const sortPair = (a, b) => (a < b ? [a, b] : [b, a]);
const byPair = (x, y) => (x.a < y.a ? -1 : x.a > y.a ? 1 : x.b < y.b ? -1 : x.b > y.b ? 1 : 0);
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;

// The BTS reference object (schema: SPEC §10.12, B -> H), built from the raw query responses when they are in the
// repo, else read back from the reference file; null when neither exists.
function btsReference(root) {
  const rawPath = join(root, BTS_RAW), refPath = join(root, BTS_REF);
  if (!existsSync(rawPath)) return existsSync(refPath) ? JSON.parse(readFileSync(refPath, "utf8")) : null;
  const raw = JSON.parse(readFileSync(rawPath, "utf8"));
  const years = {};
  for (const [y, rows] of Object.entries(raw.years)) {
    const t = { MEX: 0, CAN: 0 };
    for (const [k, border] of Object.entries(BTS.borders)) for (const m of BTS.measures) {
      const r = rows.filter((x) => x.border === border && x.measure === m);
      if (r.length !== 1) throw new Error(`borders: ${BTS_RAW} ${y} has ${r.length} rows for ${border} / ${m}`);
      const v = Number(r[0].sum_value);
      if (!Number.isInteger(v) || v < 0) throw new Error(`borders: ${BTS_RAW} ${y} ${border} / ${m} = ${r[0].sum_value}`);
      t[k] += v;
    }
    years[y] = { MEX: t.MEX, CAN: t.CAN, days: leap(+y) ? 366 : 365 };
  }
  if (!years["2024"]) throw new Error(`borders: ${BTS_RAW} has no 2024 totals`);
  const y24 = years["2024"], d = BTS.design2024;
  const others = Object.keys(years).filter((y) => y !== "2024");
  const revision = y24.MEX === d.MEX && y24.CAN === d.CAN
    ? "The 2024 totals equal those the design used (SPEC §10.4.1): no revision."
    : `BTS has revised the 2024 totals since the design (MEX ${d.MEX}, CAN ${d.CAN}); the new numbers are used everywhere.`;
  return {
    source: BTS.source,
    url: BTS.url,
    licence: BTS.licence,
    query: raw.query,
    measures: BTS.measures.slice(),
    unit: BTS.unit,
    years,
    note: `MEX is the US-Mexico border and CAN the US-Canada border; BTS counts inbound crossings into the US only. ` +
      `Fetched ${raw.fetched} from the BTS open-data API; the unedited responses are in ${BTS_RAW}` +
      (others.length ? `, and ${others.join(" and ")} use the same query with their own dates. ` : ". ") + revision,
  };
}

function formatReference(ref) {
  return JSON.stringify(ref, null, 2) + "\n";
}

export async function buildBorders({ root = ROOT } = {}) {
  const read = (f) => readFileSync(join(root, f), "utf8");
  const topo = JSON.parse(read("data/countries-110m.json"));
  const rows = JSON.parse(read("data/countries.json"));
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const geoms = topo.objects.countries.geometries;
  const keyOf = (g) => (g.id != null ? String(g.id) : g.properties.name);
  const isoOfGeom = geoms.map((g) => byKey.get(keyOf(g)).iso3);

  // GeoNames alpha-2 -> alpha-3 (Kosovo is XK -> XKX there, as in ZDATA)
  const iso2to3 = new Map();
  for (const line of read("data/raw/countryInfo.txt").split("\n")) {
    if (!line || line[0] === "#") continue;
    const f = line.split("\t");
    if (f[0] && f[1]) iso2to3.set(f[0], f[1]);
  }
  const knownIso = new Set([...iso2to3.values(), ...isoOfGeom]);

  // elevation grid: 0.5° cells, row 0 at 90°N, column 0 at 0°E, Int16 LE, sea = 0 m
  const elevBuf = readFileSync(join(root, "data/raw/ghcncams_elev.i16"));
  if (elevBuf.length !== 360 * 720 * 2) throw new Error(`borders: ghcncams_elev.i16 has ${elevBuf.length} bytes; expected ${360 * 720 * 2}`);
  const elevAt = (lon, lat) => {
    const r = Math.min(359, Math.max(0, Math.floor((90 - lat) / 0.5)));
    const c = Math.floor((((lon % 360) + 360) % 360) / 0.5) % 720;
    return elevBuf.readInt16LE(2 * (r * 720 + c));
  };

  // border arcs shared by exactly two countries: length, elevation samples every SAMPLE_DEG, and the same samples
  // bucketed by 1° cell for the city search
  const norm = (a) => (a < 0 ? ~a : a);
  const owners = new Map();
  geoms.forEach((g, gi) => {
    const polys = g.type === "Polygon" ? [g.arcs] : g.type === "MultiPolygon" ? g.arcs : [];
    for (const p of polys) for (const ring of p) for (const a of ring) {
      const k = norm(a);
      if (!owners.has(k)) owners.set(k, new Set());
      owners.get(k).add(gi);
    }
  });
  const [sx, sy] = topo.transform.scale, [tx, ty] = topo.transform.translate;
  const arcs = topo.arcs.map((arc) => { let x = 0, y = 0; return arc.map(([dx, dy]) => { x += dx; y += dy; return [x * sx + tx, y * sy + ty]; }); });
  const cells = new Map();
  const geo = new Map(); // "AAA-BBB" -> {len: km, elev: [m]}
  for (const [a, set] of owners) {
    if (set.size !== 2) continue;
    const [i, j] = [...set], A = isoOfGeom[i], B = isoOfGeom[j], pk = [A, B].sort().join("-");
    if (!geo.has(pk)) geo.set(pk, { len: 0, elev: [] });
    const g = geo.get(pk);
    const arc = arcs[a];
    for (let k = 0; k < arc.length - 1; k++) {
      const [x0, y0] = arc[k], [x1, y1] = arc[k + 1];
      g.len += haversineKm(y0, x0, y1, x1);
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / SAMPLE_DEG));
      for (let s = 0; s < steps; s++) {
        const p = [x0 + (x1 - x0) * s / steps, y0 + (y1 - y0) * s / steps, pk, A, B];
        g.elev.push(elevAt(p[0], p[1]));
        const c = `${Math.floor(p[0])},${Math.floor(p[1])}`;
        if (!cells.has(c)) cells.set(c, []);
        cells.get(c).push(p);
      }
    }
  }

  // each city -> the nearest sample on one of its own country's borders, if within NEAR_KM
  const side = new Map(); // "AAA-BBB" -> {AAA: pop, BBB: pop}
  for (const line of read("data/raw/cities15000.txt").split("\n")) {
    const f = line.split("\t");
    if (f.length < 15) continue;
    const la = +f[4], lo = +f[5], pop = +f[14], iso = iso2to3.get(f[8]);
    if (!iso) continue;
    let best = Infinity, bp = null;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const L = cells.get(`${Math.floor(lo) + dx},${Math.floor(la) + dy}`);
      if (!L) continue;
      for (const p of L) {
        if (p[3] !== iso && p[4] !== iso) continue;
        const d = haversineKm(la, lo, p[1], p[0]);
        if (d < best) { best = d; bp = p; }
      }
    }
    if (bp && best < NEAR_KM) {
      if (!side.has(bp[2])) side.set(bp[2], {});
      const s = side.get(bp[2]);
      s[iso] = (s[iso] || 0) + pop;
    }
  }

  // every land border pair of the engine (ZDATA neighbours; links are not land borders). Pairs between two countries
  // drawn as shapes come from buildZData; the small countries' pairs from data/countries.json `landBorders`, so this
  // tool does not depend on whether tools/zdata.mjs already reads point rows.
  const pointRows = rows.filter((r) => r.point === true);
  const pointIso = new Set(pointRows.map((r) => r.iso3));
  const z = await buildZData({ root, quiet: true });
  const isoOfKey = new Map(z.countries.map((c) => [c.key, c.iso3]));
  const ids = new Set();
  for (const c of z.countries) for (const k of c.neighbors) {
    const other = isoOfKey.get(k);
    if (!pointIso.has(c.iso3) && !pointIso.has(other)) ids.add(pairId(c.iso3, other));
  }
  const pointIds = new Set();
  for (const r of pointRows) for (const k of r.landBorders || []) {
    const o = byKey.get(k);
    if (!o) throw new Error(`borders: ${r.iso3} landBorders names an unknown key ${k}`);
    pointIds.add(pairId(r.iso3, o.iso3));
  }
  const pointLen = new Map();
  for (const [a, b, lenKm, source] of POINT_BORDERS) {
    const id = pairId(a, b);
    if (!pointIds.has(id)) throw new Error(`borders: POINT_BORDERS ${id} is not a landBorders pair of data/countries.json`);
    if (pointLen.has(id)) throw new Error(`borders: POINT_BORDERS lists ${id} twice`);
    if (!(Number.isInteger(lenKm) && lenKm > 0) || !source) throw new Error(`borders: POINT_BORDERS ${id} needs a length and a source`);
    pointLen.set(id, lenKm);
  }
  for (const id of pointIds) {
    if (!pointLen.has(id)) throw new Error(`borders: point pair ${id} has no POINT_BORDERS entry`);
    if (ids.has(id)) throw new Error(`borders: point pair ${id} is also a map pair`);
    ids.add(id);
  }
  // point side: all the point country's GeoNames places; other side: the neighbour's places within NEAR_KM of the
  // point country's capital
  const capOf = new Map(pointRows.map((r) => [r.iso3, r.capital]));
  const pointSide = new Map(); // id -> {iso: pop}
  for (const id of pointIds) pointSide.set(id, {});
  for (const line of read("data/raw/cities15000.txt").split("\n")) {
    const f = line.split("\t");
    if (f.length < 15) continue;
    const la = +f[4], lo = +f[5], pop = +f[14], iso = iso2to3.get(f[8]);
    if (!iso) continue;
    for (const id of pointIds) {
      const [a, b] = id.split("-"), p = pointIso.has(a) ? a : b, o = p === a ? b : a, s = pointSide.get(id);
      if (iso === p) s[p] = (s[p] || 0) + pop;
      else if (iso === o && haversineKm(la, lo, capOf.get(p).lat, capOf.get(p).lon) < NEAR_KM) s[o] = (s[o] || 0) + pop;
    }
  }

  // curated lists -> per-pair class, bloc, terrain override, volume
  const listed = new Map(); // pair id -> which curated list claimed it (closed / restricted), to catch double entries
  const landPair = (a, b, what) => {
    const id = pairId(a, b);
    if (!ids.has(id)) throw new Error(`borders: ${what} pair ${id} is not a land border pair of the engine`);
    return id;
  };
  const claim = (id, what) => {
    if (listed.has(id)) throw new Error(`borders: ${id} is listed as ${listed.get(id)} and as ${what}`);
    listed.set(id, what);
  };
  const closedMult = new Map(), restrictedSet = new Set();
  const closed = CLOSED.map(([a, b, mult, reason]) => {
    const id = landPair(a, b, "closed");
    claim(id, "closed");
    if (!(mult > 0 && mult <= 1)) throw new Error(`borders: closed pair ${id} has mult ${mult}`);
    closedMult.set(id, mult);
    const [x, y] = sortPair(a, b);
    return { a: x, b: y, mult, reason };
  }).sort(byPair);
  const restricted = RESTRICTED.map(([a, b, reason]) => {
    const id = landPair(a, b, "restricted");
    claim(id, "restricted");
    restrictedSet.add(id);
    const [x, y] = sortPair(a, b);
    return { a: x, b: y, reason };
  }).sort(byPair);
  const checkIso = (iso, what) => { if (!knownIso.has(iso)) throw new Error(`borders: ${what} names an unknown country ${iso}`); };
  const openOf = new Map(); // pair id -> open group name
  const openGroups = OPEN_GROUPS.map((g) => {
    const out = { name: g.name };
    const add = (id) => {
      if (openOf.has(id)) throw new Error(`borders: ${id} is in open groups ${openOf.get(id)} and ${g.name}`);
      openOf.set(id, g.name);
    };
    if (g.members) {
      g.members.forEach((m) => checkIso(m, `open group ${g.name}`));
      out.members = g.members.slice().sort();
      const set = new Set(g.members);
      for (const id of ids) { const [a, b] = id.split("-"); if (set.has(a) && set.has(b)) add(id); }
    }
    if (g.pairs) {
      out.pairs = g.pairs.map(([a, b]) => { add(landPair(a, b, `open group ${g.name}`)); return sortPair(a, b); })
        .sort((p, q) => byPair({ a: p[0], b: p[1] }, { a: q[0], b: q[1] }));
    }
    out.reason = g.reason;
    return out;
  });
  const normalBlocs = NORMAL_BLOCS.map((g) => {
    g.members.forEach((m) => checkIso(m, `bloc ${g.name}`));
    return { name: g.name, members: g.members.slice().sort() };
  });
  const blocOf = (a, b) => {
    const id = pairId(a, b);
    if (openOf.has(id)) return openOf.get(id);
    const g = NORMAL_BLOCS.find((x) => x.members.includes(a) && x.members.includes(b));
    return g ? g.name : null;
  };
  const terrainOf = new Map();
  const terrainOverrides = TERRAIN_OVERRIDES.map(([a, b, terrain, reason]) => {
    const id = landPair(a, b, "terrain override");
    if (terrainOf.has(id)) throw new Error(`borders: two terrain overrides for ${id}`);
    if (!(terrain >= 0.2 && terrain <= 1)) throw new Error(`borders: terrain override ${id} = ${terrain}; expected 0.2..1`);
    terrainOf.set(id, terrain);
    const [x, y] = sortPair(a, b);
    return { a: x, b: y, terrain, reason };
  }).sort(byPair);

  // volumes, checked against the BTS totals in the repo
  const ref = btsReference(root);
  const volOf = new Map();
  for (const [a, b, vol, src] of VOLUMES) {
    const id = landPair(a, b, "volume");
    const vs = VOLUME_SOURCES[src];
    if (!vs || !vs.pairs[id]) throw new Error(`borders: volume ${id} names an unknown source ${src}`);
    if (ref) {
      const y = ref.years[vs.year], want = Math.round(y[vs.pairs[id]] / y.days);
      if (want !== vol) throw new Error(`borders: VOLUMES ${id} = ${vol} but ${BTS_REF} gives ${want}; update VOLUMES`);
    }
    if (!Number.isInteger(vol) || vol <= 0) throw new Error(`borders: volume ${id} = ${vol}`);
    volOf.set(id, [vol, src]);
  }

  const pairs = [...ids].sort().map((id) => {
    const [a, b] = id.split("-");
    let s, lenKm, elev80;
    if (pointIds.has(id)) {
      s = pointSide.get(id);
      const cap = capOf.get(pointIso.has(a) ? a : b);
      lenKm = pointLen.get(id);
      elev80 = elevAt(cap.lon, cap.lat);
    } else {
      s = side.get(id) || {};
      const g = geo.get(id);
      if (!g || !g.elev.length) throw new Error(`borders: ${id} has no shared 110m border arc`);
      const elev = g.elev.slice().sort((x, y) => x - y);
      elev80 = elev[Math.floor(0.8 * (elev.length - 1))];
      lenKm = Math.round(g.len);
    }
    const terrain = terrainOf.has(id) ? terrainOf.get(id)
      : Math.round(Math.max(0.2, Math.exp(-Math.max(0, elev80 - 1500) / 2000)) * 100) / 100;
    const cls = closedMult.has(id) ? "closed" : restrictedSet.has(id) ? "restricted" : openOf.has(id) ? "open" : "normal";
    const row = { a, b, popA: Math.round(s[a] || 0), popB: Math.round(s[b] || 0), cls, bloc: blocOf(a, b),
      lenKm, elev80, terrain };
    if (volOf.has(id)) { row.vol = volOf.get(id)[0]; row.volSrc = volOf.get(id)[1]; }
    return row;
  });

  const volumeSources = Object.keys(VOLUME_SOURCES).map((id) => ({
    id,
    name: BTS.source,
    url: BTS.url,
    licence: BTS.licence,
    measure: `Inbound persons per day in ${VOLUME_SOURCES[id].year}: ${BTS.measures.join(" + ")}, summed over the calendar year ` +
      `and divided by its days (366); CAN-USA from the US-Canada border, MEX-USA from the US-Mexico border. Totals and the ` +
      `query: ${BTS_REF}`,
    year: +VOLUME_SOURCES[id].year,
  }));

  return {
    about: "Land-border data for the Zed Atlas engine (tools/zdata.mjs, src/sim.js), built by tools/borders.mjs " +
      "(node tools/borders.mjs --check rebuilds it byte for byte). pairs: every land border pair of the engine (Natural " +
      "Earth 110m neighbours minus overseas-territory borders, plus the land borders of the small countries drawn as dots, " +
      "from their landBorders in data/countries.json), iso3 with a < b. Fields: popA/popB, people in cities of " +
      "15,000 or more within 50 km of the shared border on side a and side b (0 when none; for a small country, all its " +
      "places on its own side and the neighbour's places within 50 km of its capital on the other); cls, the openness class " +
      "(open: no routine border checks; normal; restricted: crossings cut back; closed: no regular crossing); bloc, the " +
      "open group or visa-free bloc both sides belong to (a tag; the engine ignores it); lenKm, the length of the shared " +
      "border; elev80, the 80th percentile of its elevation in metres (for a small country, the elevation of the cell " +
      "holding its capital); terrain, how passable it is on foot (0.2-1, from elev80 or an override); vol, measured " +
      "persons crossing per day, with volSrc naming the source (CAN-USA and MEX-USA only). closed: the closed pairs, with " +
      "the multiplier applied to every land crossing of the pair. restricted, openGroups, normalBlocs and " +
      "terrainOverrides: the curated lists behind cls, bloc and terrain, each with its reason. volumeSources: where vol " +
      "comes from. pointBorders: the small countries' border lengths, each with its source.",
    source: "popA/popB: GeoNames cities15000 (https://www.geonames.org/, CC BY 4.0), snapped to the shared Natural Earth " +
      "110m border arcs (public domain). lenKm: the same Natural Earth arcs. elev80, terrain: NOAA ETOPO1 global relief " +
      "(public domain), as 0.5 deg cell means built by tools/climate/grid.py. vol, volSrc: U.S. Bureau of Transportation " +
      "Statistics, Border Crossing/Entry Data 2024 (https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2, " +
      "public domain). lenKm of the small countries' borders (pointBorders): CIA World Factbook, Land boundaries (public " +
      "domain). cls, bloc, closed, restricted, openGroups, normalBlocs, terrainOverrides: curated from public " +
      "reporting on each border and bloc (see each reason). Not used: OpenStreetMap or OpenFlights data (ODbL); Eurostat " +
      "(no pair-level land-crossing counts inside Schengen).",
    licence: "popA/popB derived from GeoNames (CC BY 4.0): attribution GeoNames, https://www.geonames.org/. lenKm (Natural " +
      "Earth; the CIA World Factbook for the small countries), elev80 and terrain (NOAA ETOPO1) and vol (U.S. BTS) derive " +
      "from public-domain data. The curated lists are this project's own.",
    method: `Arcs: every Natural Earth 110m arc owned by exactly the pair's two countries, decoded with the topology ` +
      `transform and sampled every ${SAMPLE_DEG} deg (on each segment, max(1, ceil(hypot(dlon, dlat)/${SAMPLE_DEG})) points ` +
      `at fractions s/steps). popA/popB: each GeoNames city (population >= 15,000) is assigned to the nearest sample of a ` +
      `border of its own country and counts towards that pair's side when it lies within ${NEAR_KM} km. lenKm: sum of ` +
      `haversine lengths (R = ${R_KM} km) between consecutive arc points. elev80: sorted samples, index floor(0.8*(m-1)), ` +
      `each read from its 0.5 deg elevation cell (sea = 0 m). terrain: the override if any, else ` +
      `max(0.2, exp(-max(0, elev80 - 1500)/2000)), 2 decimals. cls: closed if listed in closed, else restricted if listed ` +
      `in restricted, else open if in an open group, else normal. bloc: the open group, else the first normal bloc ` +
      `holding both countries, else null. vol: round(inbound persons in 2024 / 366). Small countries (rows with point: ` +
      `true, pairs from their landBorders): popA/popB, every place of the small country on its side (GeoNames lists ` +
      `districts as places, so this can exceed the country's population; the engine caps that side at it) and the ` +
      `neighbour's places within ${NEAR_KM} km of its capital on the other; lenKm from pointBorders; elev80, the 0.5 deg ` +
      `cell holding the capital; terrain, cls and bloc by the same rules.`,
    pairs,
    closed,
    restricted,
    openGroups,
    normalBlocs,
    terrainOverrides,
    volumeSources,
    pointBorders: POINT_BORDERS.map(([a, b, lenKm, source]) => ({ a, b, lenKm, source })).sort(byPair),
  };
}

// One line per row for the lists of objects (pairs, closed, restricted, ...), everything else compact.
export function formatBorders(out) {
  const parts = Object.keys(out).map((k) => {
    const v = out[k];
    const rows = Array.isArray(v) && v.length > 0 && v.every((x) => x && typeof x === "object" && !Array.isArray(x));
    return JSON.stringify(k) + ":" + (rows ? "[\n" + v.map((x) => JSON.stringify(x)).join(",\n") + "]" : JSON.stringify(v));
  });
  return "{" + parts.join(",") + "}\n";
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const out = await buildBorders();
  const text = formatBorders(out);
  const ref = btsReference(ROOT);
  const refText = ref ? formatReference(ref) : null;
  const file = join(ROOT, OUT_FILE), refFile = join(ROOT, BTS_REF);
  const count = (c) => out.pairs.filter((p) => p.cls === c).length;
  const empty = out.pairs.filter((p) => !p.popA && !p.popB).length, oneSide = out.pairs.filter((p) => !p.popA !== !p.popB).length;
  const summary = `${out.pairs.length} pairs (${empty} with no town on either side, ${oneSide} on one side only; ` +
    `${count("open")} open, ${count("normal")} normal, ${count("restricted")} restricted, ${count("closed")} closed; ` +
    `${out.pairs.filter((p) => p.vol).length} with measured volumes), ${text.length} bytes`;
  if (process.argv.includes("--check")) {
    const same = existsSync(file) && readFileSync(file, "utf8") === text;
    const refSame = !refText || (existsSync(refFile) && readFileSync(refFile, "utf8") === refText);
    console.log(`borders: ${summary}; ${OUT_FILE} ${same ? "is up to date" : "DIFFERS"}` +
      (refText ? `; ${BTS_REF} ${refSame ? "is up to date" : "DIFFERS"}` : `; no BTS totals in the repo`));
    process.exit(same && refSame ? 0 : 1);
  }
  writeFileSync(file, text);
  if (refText) writeFileSync(refFile, refText);
  console.log(`borders: wrote ${OUT_FILE}, ${summary}` + (refText ? `; wrote ${BTS_REF}` : ""));
}
