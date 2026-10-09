// Package-4 test fixture P4-9a (SPEC §12.10): today's data with hand-made regions for Brazil (3) and India (2) in the
// data/regions.json schema of SPEC §12.2.5, built by tools/zdata.mjs from a temporary copy of data/. Any regions file
// the repo may carry is replaced, so the fixture is the same before and after the region data land. Not a test file:
// test/sim-regions.test.mjs and test/zdata.test.mjs import it.
import { readFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { buildZData } from "../tools/zdata.mjs";

const readJSON = (p) => JSON.parse(readFileSync(p, "utf8"));
const shift = (tm, d) => tm.map((t) => Math.round((t + d) * 10) / 10);

// The fixture's regions (R's schema). Brazil: 212,000,000 people on 8,515,767 km²; India: 1,450,935,791 on 3,287,263.
// Rows in iso3 order, then people descending. ids are made up (BRA-F1 …); the Southeast holds most of Brazil's airports.
export function fixtureRegions(countries) {
  const by = new Map(countries.map((c) => [c.iso3, c]));
  const bra = by.get("BRA"), ind = by.get("IND");
  const tm = (c) => (Array.isArray(c.tMonthly) ? c.tMonthly : new Array(12).fill(c.tempC));
  return {
    about: "test fixture P4-9a", sources: [], method: {}, version: 1,
    regions: [
      { id: "BRA-F1", iso3: "BRA", name: "Southeast", units: ["BRA-F1"], pop: 89000000, areaKm2: 924600, urbanPct: 93, lat: -21.5, lon: -45.5,
        capital: false, airports: ["GRU", "CGH", "VCP", "GIG", "CNF"], tMonthly: shift(tm(bra), -1.5), ports: [] },
      { id: "BRA-F2", iso3: "BRA", name: "North, Centre-West and South", units: ["BRA-F2"], pop: 66000000, areaKm2: 6037167, urbanPct: 85,
        lat: -14, lon: -53, capital: true, airports: ["BSB", "MAO"], tMonthly: shift(tm(bra), 0.3), ports: [] },
      { id: "BRA-F3", iso3: "BRA", name: "Northeast", units: ["BRA-F3"], pop: 57000000, areaKm2: 1554000, urbanPct: 73, lat: -8, lon: -38.5,
        capital: false, airports: ["REC", "FOR"], tMonthly: shift(tm(bra), 1.2), ports: [] },
      { id: "IND-F1", iso3: "IND", name: "North and West", units: ["IND-F1"], pop: 860935791, areaKm2: 1900000, urbanPct: 36, lat: 25.5, lon: 78,
        capital: true, airports: ["DEL", "BOM", "AMD", "GOI"], tMonthly: shift(tm(ind), 0.5), ports: [] },
      { id: "IND-F2", iso3: "IND", name: "South and East", units: ["IND-F2"], pop: 590000000, areaKm2: 1387263, urbanPct: 38.5, lat: 17, lon: 81,
        capital: false, airports: ["BLR", "HYD", "MAA", "CCU", "COK", "GAU"], tMonthly: shift(tm(ind), -0.7), ports: ["IND-LKA"] },
    ],
    // [idA, idB, lenKm, kmCentroid, bandA, bandB, kind]
    adj: [
      ["BRA-F1", "BRA-F2", 2200, 980, 9000000, 7000000, 0],
      ["BRA-F1", "BRA-F3", 900, 1520, 3000000, 4500000, 0],
      ["BRA-F2", "BRA-F3", 2500, 1650, 3000000, 4000000, 0],
      ["IND-F1", "IND-F2", 2600, 1000, 60000000, 55000000, 0],
    ],
    borders: [
      ["BRA-F1", "PRY", 0.3], ["BRA-F2", "PRY", 0.7],
      ["BRA-F2", "ARG", 1], ["BRA-F2", "URY", 1], ["BRA-F2", "BOL", 1], ["BRA-F2", "PER", 1], ["BRA-F2", "COL", 1], ["BRA-F2", "VEN", 1],
      ["BRA-F2", "GUY", 1], ["BRA-F2", "SUR", 1],
      ["IND-F1", "PAK", 1], ["IND-F1", "NPL", 0.6], ["IND-F2", "NPL", 0.4], ["IND-F1", "CHN", 0.7], ["IND-F2", "CHN", 0.3],
      ["IND-F2", "BTN", 1], ["IND-F2", "BGD", 1], ["IND-F2", "MMR", 1],
    ],
    links: [], seaLinks: [], excluded: {}, unassigned: {},
  };
}

// Builds the fixture ZDATA. opts.regions (default: fixtureRegions) may be a regions.json object, a function of the
// countries rows returning one, or null (no data/regions.json); opts.edit(r) may change the regions object first.
export async function buildP4Fixture(root, opts = {}) {
  const dir = mkdtempSync(join(tmpdir(), "zed-p4-"));
  try {
    mkdirSync(join(dir, "data"));
    for (const f of readdirSync(resolve(root, "data")))
      if (f.endsWith(".json") && f !== "regions.json") copyFileSync(resolve(root, "data", f), join(dir, "data", f));
    const countries = readJSON(join(dir, "data/countries.json"));
    const clim = existsSync(join(dir, "data/climate.json")) ? readJSON(join(dir, "data/climate.json")) : { countries: {} };
    const withTM = countries.map((c) => {
      const row = (clim.countries || {})[c.iso3] || (clim.countries || {})[c.key];
      return row && Array.isArray(row.monthly) ? { ...c, tMonthly: row.monthly } : c;
    });
    let reg = opts.regions === undefined ? fixtureRegions(withTM) : (typeof opts.regions === "function" ? opts.regions(withTM) : opts.regions);
    if (reg && opts.edit) { reg = JSON.parse(JSON.stringify(reg)); opts.edit(reg); }
    if (reg) writeFileSync(join(dir, "data/regions.json"), JSON.stringify(reg));
    return await buildZData({ root: dir, quiet: opts.quiet !== false });
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
