// Package-3 test fixture (SPEC-HISTORY §11.0 "Working in parallel"): today's data with four point countries (Singapore, Hong
// Kong, Monaco and Malta, with the SPEC §2.2.5 values) and four sea routes (CUB–USA, a boat from Cuba at 3 a day;
// IND–LKA, a ferry at 20 a day each way; ITA–MLT, a ferry at 480; IDN–SGP, a ferry with no published count), built by
// tools/zdata.mjs from a temporary copy of data/. Point rows, airports, border pairs and sea routes the repo's data may
// already carry are replaced, so the fixture is the same before and after the shipped data land. Not a test file:
// test/sim.test.mjs and test/zdata.test.mjs import it.
import { readFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { buildZData } from "../tools/zdata.mjs";

export const FIXTURE_POINTS = [
  { key: "344", name: "Hong Kong", iso3: "HKG", region: "Asia", subregion: "Eastern Asia", pop: 7498900, areaKm2: 1110, urbanPct: 100,
    gdpPcUsd: 57000, milIndex: 0.35, healthIndex: 0.88, govIndex: 0.85, gunsPer100: 0.4, tempC: 23.2, airPaxM: 39.5, island: false,
    capital: { name: "Hong Kong", lat: 22.2793, lon: 114.1628 }, extraLinks: [], point: true, landBorders: ["156"], src: { note: "fixture" } },
  { key: "470", name: "Malta", iso3: "MLT", region: "Europe", subregion: "Southern Europe", pop: 579704, areaKm2: 320, urbanPct: 95.7,
    gdpPcUsd: 47900, milIndex: 0.2, healthIndex: 0.85, govIndex: 0.65, gunsPer100: 28.3, tempC: 20.1, airPaxM: 7.8, island: true,
    capital: { name: "Valletta", lat: 35.8989, lon: 14.5146 }, extraLinks: [], point: true, landBorders: [], src: { note: "fixture" } },
  { key: "492", name: "Monaco", iso3: "MCO", region: "Europe", subregion: "Western Europe", pop: 38341, areaKm2: 2.1, urbanPct: 100,
    gdpPcUsd: 288000, milIndex: 0.1, healthIndex: 0.85, govIndex: 0.85, gunsPer100: 19, tempC: 14.4, airPaxM: 0, island: false,
    capital: { name: "Monaco", lat: 43.7384, lon: 7.4246 }, extraLinks: [], point: true, landBorders: ["250"], src: { note: "fixture" } },
  { key: "702", name: "Singapore", iso3: "SGP", region: "Asia", subregion: "South-eastern Asia", pop: 6111175, areaKm2: 728, urbanPct: 100,
    gdpPcUsd: 98800, milIndex: 0.6, healthIndex: 0.9, govIndex: 0.93, gunsPer100: 0.3, tempC: 27.7, airPaxM: 58.9, island: true,
    capital: { name: "Singapore", lat: 1.2903, lon: 103.852 }, extraLinks: ["458"], point: true, landBorders: [], src: { note: "fixture" } },
];
// Given in iso3 order, as data/sea.json has them (a < b).
export const FIXTURE_SEA = [
  { a: "CUB", b: "USA", kind: "boat", name: "Florida Straits", vol: { CUB: 3 }, portA: [-82.36, 23.14], portB: [-81.8, 24.56],
    portNames: ["Havana", "Key West"], source: "fixture" },
  { a: "IDN", b: "SGP", kind: "ferry", name: "Singapore Strait", vol: { IDN: null, SGP: null }, portA: [104.05, 1.13], portB: [103.82, 1.26],
    portNames: ["Batam Centre", "HarbourFront"], source: "fixture" },
  { a: "IND", b: "LKA", kind: "ferry", name: "Palk Strait", vol: { IND: 20, LKA: 20 }, portA: [79.85, 10.77], portB: [80.05, 9.82],
    portNames: ["Nagapattinam", "Kankesanthurai"], source: "fixture" },
  { a: "ITA", b: "MLT", kind: "ferry", name: "Strait of Sicily", vol: { ITA: 480, MLT: 480 }, portA: [14.85, 36.72], portB: [14.51, 35.9],
    portNames: ["Pozzallo", "Valletta"], source: "fixture" },
];
const POINT_PAIRS = [
  { a: "CHN", b: "HKG", popA: 2500000, popB: 7000000, cls: "normal", lenKm: 33, terrain: 1 },
  { a: "FRA", b: "MCO", popA: 450000, popB: 38000, cls: "open", lenKm: 6, terrain: 1 },
];
const MONTHLY = { HKG: 23.2, MLT: 20.1, MCO: 14.4, SGP: 27.7 };

const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));

// Builds the fixture ZDATA. opts.points / opts.sea (default true) choose which parts are added; opts.edit(files) may
// change the JSON objects ({countries, airports, borders, climate, sea}) before they are written.
export async function buildP3Fixture(root, opts = {}) {
  const { points = true, sea = true, edit } = opts;
  const dir = mkdtempSync(join(tmpdir(), "zed-p3-"));
  try {
    mkdirSync(join(dir, "data"));
    const src = (f) => resolve(root, "data", f);
    copyFileSync(src("countries-110m.json"), join(dir, "data/countries-110m.json"));
    const countries = readJSON(src("countries.json")).filter((r) => r.point !== true);
    const keys = new Set(countries.map((r) => r.key));
    const isos = new Set(countries.map((r) => r.iso3));
    if (points) for (const p of FIXTURE_POINTS) { countries.push(JSON.parse(JSON.stringify(p))); keys.add(p.key); isos.add(p.iso3); }
    // airports: SIN and HKG fly for their own countries; the parents lose them (SPEC §4.3)
    let airports = existsSync(src("airports.json")) ? readJSON(src("airports.json")) : [];
    if (points) {
      airports = airports.map((a) => (a.iata === "SIN" ? { ...a, key: "702" } : a.iata === "HKG" ? { ...a, key: "344" } : a));
      if (!airports.some((a) => a.iata === "MLA"))
        airports.push({ iata: "MLA", name: "Malta International", city: "Valletta", key: "470", lat: 35.8575, lon: 14.4775, paxM: 7.8 });
      const fix = { MYS: 88.1, CHN: 1260.5 };
      for (const r of countries) if (fix[r.iso3] != null) r.airPaxM = fix[r.iso3];
    } else airports = airports.map((a) => (a.iata === "SIN" ? { ...a, key: "458" } : a.iata === "HKG" ? { ...a, key: "156" } : a));
    airports = airports.filter((a) => keys.has(a.key));
    let borders = existsSync(src("borders.json")) ? readJSON(src("borders.json")) : null;
    if (borders) {
      borders = { ...borders, pairs: borders.pairs.filter((p) => isos.has(p.a) && isos.has(p.b)) };
      delete borders.pointBorders;
      if (points) for (const p of POINT_PAIRS) if (!borders.pairs.some((q) => q.a === p.a && q.b === p.b)) borders.pairs.push({ ...p });
    }
    let climate = existsSync(src("climate.json")) ? readJSON(src("climate.json")) : null;
    if (climate) {
      const keep = {};
      for (const [k, v] of Object.entries(climate.countries || {})) if (keys.has(k) || isos.has(k)) keep[k] = v;
      if (points) for (const p of FIXTURE_POINTS) keep[p.key] = { monthly: new Array(12).fill(MONTHLY[p.iso3]), annual: MONTHLY[p.iso3] };
      climate = { ...climate, countries: keep };
    }
    const seaJson = sea ? { about: "fixture", source: "fixture", licence: "fixture", method: "fixture",
      routes: FIXTURE_SEA.filter((r) => isos.has(r.a) && isos.has(r.b)).map((r) => JSON.parse(JSON.stringify(r))) } : null;
    const files = { countries, airports, borders, climate, sea: seaJson };
    if (edit) edit(files);
    writeFileSync(join(dir, "data/countries.json"), JSON.stringify(files.countries));
    writeFileSync(join(dir, "data/airports.json"), JSON.stringify(files.airports));
    if (files.borders) writeFileSync(join(dir, "data/borders.json"), JSON.stringify(files.borders));
    if (files.climate) writeFileSync(join(dir, "data/climate.json"), JSON.stringify(files.climate));
    if (files.sea) writeFileSync(join(dir, "data/sea.json"), JSON.stringify(files.sea));
    return await buildZData({ root: dir, quiet: true });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
