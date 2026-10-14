// SPEC §4.4 and §7.1, tests R-1 to R-6 (Builder R): data/regions.json, the sub-national regions of the 37 largest
// countries, built by tools/regions/ (fetch.sh, grid.py, build.py, build.mjs; curation in tools/regions/curation.json).
// Tests that need the raw inputs (data/raw/: Natural Earth admin-1, data/raw/regions/regions-geo.json, the climate grid)
// skip with a note when they are absent; everything else runs on the committed files alone.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { buildZData } from "../tools/zdata.mjs";
import { regionDebits, ORIGIN_UNITS, haversineKm, GEO_FILE, staleInputs, buildRegions } from "../tools/regions/build.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const require = createRequire(import.meta.url);
const read = (p) => JSON.parse(readFileSync(resolve(root, p), "utf8"));
const doc = read("data/regions.json");
const rows = read("data/countries.json");
const airports = read("data/airports.json");
const routes = read("data/sea.json").routes;
const climate = read("data/climate.json").countries;
const curation = read("tools/regions/curation.json");
const byIso = new Map(rows.map((r) => [r.iso3, r]));
const engineIso = new Set(rows.map((r) => r.iso3));
const UNINHABITED = ["010", "260"];
const SPLIT = rows.filter((r) => r.point !== true && !UNINHABITED.includes(r.key) &&
  ((r.areaKm2 >= 1e6 && r.pop >= 1e6) || r.pop >= 8e7)).map((r) => r.iso3).sort();
const regions = doc.regions;
const byId = new Map(regions.map((r) => [r.id, r]));
const regionsOf = (iso3) => regions.filter((r) => r.iso3 === iso3);
const unitRegion = new Map();
for (const r of regions) for (const u of r.units) unitRegion.set(u, r);
const NE_DBF = resolve(root, "data/raw/ne_admin1/ne_10m_admin_1_states_provinces.dbf");
const HAVE_GEO = existsSync(GEO_FILE);
const HAVE_NE = existsSync(NE_DBF);
const zdataP = buildZData({ root, quiet: true });

// Natural Earth's dBASE table (fields adm1_code, adm0_a3, name, name_en): fixed-width records after the field list.
function readNE() {
  const b = readFileSync(NE_DBF);
  const n = b.readUInt32LE(4), headLen = b.readUInt16LE(8), recLen = b.readUInt16LE(10);
  const fields = [];
  for (let off = 32, pos = 1; b[off] !== 0x0d; off += 32) {
    const name = b.toString("latin1", off, off + 11).replace(/\0.*$/, "");
    const len = b[off + 16];
    fields.push({ name, pos, len });
    pos += len;
  }
  const want = ["adm1_code", "adm0_a3", "name", "name_en"].map((f) => fields.find((x) => x.name === f));
  const out = [];
  for (let k = 0; k < n; k++) {
    const r0 = headLen + k * recLen;
    const rec = {};
    for (const f of want) rec[f.name] = b.toString("utf8", r0 + f.pos, r0 + f.pos + f.len).replace(/\0/g, "").trim();
    out.push(rec);
  }
  return out;
}

test("R-1. schema: fields in order, method constants, sources and credit, 37 countries of 2-24 regions, at most 300", () => {
  assert.deepEqual(Object.keys(doc), ["about", "sources", "method", "version", "regions", "adj", "borders", "links", "seaLinks", "excluded", "unassigned"]);
  assert.equal(doc.version, 1);
  assert.deepEqual(doc.method, { SPLIT_AREA_KM2: 1e6, SPLIT_MIN_POP: 1e6, SPLIT_POP: 8e7, K_MIN: 4, K_MAX: 20, K_CAP: 24, MAX_REGIONS: 300,
    RES_DEG: 0.05, URBAN_DENS: 1500, SMALL_UNIT_KM2: 3000, STRAIT_KM: 25, REMOTE_KM: 500, SNAP_CELLS: 3, BAND_KM: 50, BORDER_FLOOR_PER_KM: 1000 });
  for (const s of doc.sources) {
    assert.deepEqual(Object.keys(s), ["name", "url", "licence", "sha256"]);
    assert.match(s.sha256, /^[0-9a-f]{64}$/, s.name);
    assert.match(s.url, /^https:\/\//, s.name);
  }
  const ghs = doc.sources.find((s) => /GHS-POP R2023A/.test(s.name));
  assert.equal(ghs.licence, "CC BY 4.0");
  assert.match(ghs.url, /GHS_POP_GLOBE_R2023A\/GHS_POP_E2020_GLOBE_R2023A_4326_30ss\/V1-0\//, "a release-specific URL");
  assert.equal(ghs.sha256, "579fb7477b33d9be61e9562b170ea108a670b85ef6fe23b61a22d17200929636");
  const ne = doc.sources.filter((s) => /Natural Earth 10m admin-1/.test(s.name));
  assert.equal(ne.length, 5);
  for (const s of ne) { assert.equal(s.licence, "public domain"); assert.match(s.url, /natural-earth-vector\/v5\.1\.1\//); }
  assert.ok(doc.about.includes("Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0"));
  assert.ok(doc.about.includes("Natural Earth admin-1 states and provinces v5.1.1, public domain"));
  // the split rule of §2.2.6 gives exactly these 37
  assert.deepEqual(SPLIT, ["AGO", "ARG", "AUS", "BGD", "BOL", "BRA", "CAN", "CHN", "COD", "COL", "DEU", "DZA", "EGY", "ETH", "IDN", "IND", "IRN",
    "JPN", "KAZ", "LBY", "MEX", "MLI", "MNG", "MRT", "NER", "NGA", "PAK", "PER", "PHL", "RUS", "SAU", "SDN", "TCD", "TUR", "USA", "VNM", "ZAF"]);
  assert.deepEqual([...new Set(regions.map((r) => r.iso3))].sort(), SPLIT);
  for (const s of SPLIT) assert.ok(regionsOf(s).length >= 2 && regionsOf(s).length <= 24, `${s}: ${regionsOf(s).length} regions`);
  assert.ok(regions.length <= 300, `${regions.length} regions`);
  // rows: field order and types; sorted by iso3, then people descending (ties: id)
  regions.forEach((r, k) => {
    assert.deepEqual(Object.keys(r), ["id", "iso3", "name", "units", "pop", "areaKm2", "urbanPct", "lat", "lon", "capital", "airports", "tMonthly", "ports"]);
    assert.ok(r.units.includes(r.id), `${r.id}: the id is one of its units`);
    assert.ok(Number.isInteger(r.pop) && r.pop > 0 && Number.isInteger(r.areaKm2) && r.areaKm2 > 0, r.id);
    assert.ok(r.urbanPct > 0 && r.urbanPct < 100 && Math.round(r.urbanPct * 100) / 100 === r.urbanPct, `${r.id} urbanPct ${r.urbanPct}`);
    assert.ok(Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180 && Math.round(r.lat * 100) / 100 === r.lat && Math.round(r.lon * 100) / 100 === r.lon, r.id);
    assert.equal(typeof r.capital, "boolean");
    if (k) {
      const p = regions[k - 1];
      assert.ok(p.iso3 < r.iso3 || (p.iso3 === r.iso3 && (p.pop > r.pop || (p.pop === r.pop && p.id < r.id))), `order at ${r.id}`);
    }
  });
  assert.equal(new Set(regions.map((r) => r.id)).size, regions.length, "ids unique");
  // adjacency rows
  const seen = new Set();
  doc.adj.forEach((a, k) => {
    assert.equal(a.length, 7);
    const [ia, ib, lenKm, km, bandA, bandB, kind] = a;
    const ra = byId.get(ia), rb = byId.get(ib);
    assert.ok(ra && rb && ia < ib && ra.iso3 === rb.iso3, `adj ${ia}-${ib}`);
    assert.ok(kind === 0 || kind === 1);
    assert.ok(kind === 0 ? lenKm > 0 : lenKm === 0, `adj ${ia}-${ib} lenKm ${lenKm} kind ${kind}`);
    assert.equal(km, Math.round(haversineKm(ra.lat, ra.lon, rb.lat, rb.lon) * 10) / 10, `adj ${ia}-${ib} kmCentroid`);
    assert.ok(Number.isInteger(bandA) && Number.isInteger(bandB) && bandA >= 0 && bandB >= 0, `adj ${ia}-${ib} bands`);
    assert.ok(bandA <= ra.pop && bandB <= rb.pop, `adj ${ia}-${ib}: a band holds no more than its side's people`);
    assert.ok(!seen.has(`${ia}|${ib}`));
    seen.add(`${ia}|${ib}`);
    if (k) assert.ok(doc.adj[k - 1][0] < ia || (doc.adj[k - 1][0] === ia && doc.adj[k - 1][1] < ib), "adj sorted");
  });
  for (const [id, nb, f] of doc.borders) assert.ok(byId.has(id) && engineIso.has(nb) && f > 0 && f <= 1 && Math.round(f * 1e4) / 1e4 === f, `border ${id} ${nb} ${f}`);
  for (const [id, partner] of doc.links) assert.ok(byId.has(id) && engineIso.has(partner), `link ${id} ${partner}`);
  for (const [ua, ub, km] of doc.seaLinks) {
    const ra = unitRegion.get(ua), rb = unitRegion.get(ub);
    assert.ok(ra && rb && ra.iso3 === rb.iso3 && ua < ub && km > 0, `sea link ${ua}-${ub}`);
  }
  assert.deepEqual(Object.keys(doc.unassigned).sort(), SPLIT);
  for (const [iso3, list] of Object.entries(doc.excluded)) assert.ok(SPLIT.includes(iso3) && list.length, iso3);
});

test("R-2. people sum exactly; units in exactly one region, none of another engine country; names; origin units", () => {
  for (const s of SPLIT) {
    const rs = regionsOf(s), c = byIso.get(s);
    assert.equal(rs.reduce((a, r) => a + r.pop, 0), c.pop, `${s} people`);
    assert.ok(Math.abs(rs.reduce((a, r) => a + r.areaKm2, 0) - c.areaKm2) <= 1, `${s} area`);
    assert.equal(rs.filter((r) => r.capital).length, 1, `${s}: one capital region`);
    const mean = rs.reduce((a, r) => a + r.pop * r.urbanPct, 0) / c.pop;
    assert.ok(Math.abs(mean - c.urbanPct) < 0.01, `${s}: population-weighted urbanPct ${mean} against ${c.urbanPct}`);
    // names: display-ready, unique within the country, curated for every multi-unit region
    const names = rs.map((r) => r.name);
    assert.equal(new Set(names).size, names.length, `${s}: names unique`);
    for (const r of rs) {
      assert.ok(r.name && r.name === r.name.trim() && !/^\?|\bregion$/i.test(r.name), `${r.id}: name "${r.name}"`);
      if (r.units.length > 1) assert.equal(curation.names[r.id]?.name, r.name, `${r.id}: multi-unit region named in the curation file`);
    }
  }
  // every unit in exactly one region; no unit of another engine country (Hong Kong, Macao, every point country)
  const all = regions.flatMap((r) => r.units);
  assert.equal(new Set(all).size, all.length, "a unit in two regions");
  for (const r of regions) for (const u of r.units) {
    const pre = u.slice(0, 3);
    assert.ok(!(engineIso.has(pre) && pre !== r.iso3), `${r.id}: unit ${u} looks like a unit of ${pre}`);
  }
  assert.ok(["HKG", "MAC"].every((p) => doc.excluded.CHN.some((u) => u.startsWith(p))), "Hong Kong's and Macao's units are excluded from China");
  assert.equal(doc.excluded.CHN.filter((u) => u.startsWith("HKG-")).length, 18, "Hong Kong's 18 districts");
  for (const list of Object.values(doc.excluded)) for (const u of list) assert.ok(!unitRegion.has(u), `excluded ${u} sits in a region`);
  // the instrument origin units of §7.5, each in exactly one region of its country
  assert.deepEqual({ ...ORIGIN_UNITS }, { covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180" });
  for (const [u, iso3] of [["CHN-1807", "CHN"], ["MEX-2734", "MEX"], ["CHN-1180", "CHN"]]) {
    const hits = regions.filter((r) => r.units.includes(u));
    assert.equal(hits.length, 1, u);
    assert.equal(hits[0].iso3, iso3, u);
  }
  // curation entries carry their reasons, and no curated name is left unused
  for (const e of curation.join) assert.ok(e.units.length >= 2 && e.reason, "join entry");
  for (const e of curation.pin) assert.ok(e.unit && e.reason, "pin entry");
  for (const [id, e] of Object.entries(curation.names)) {
    assert.ok(e.name && e.reason, `name entry ${id}`);
    assert.equal(byId.get(id)?.name, e.name, `curated name ${id} is a region's id and name`);
  }
});

test("R-2b. Natural Earth: every unit of a split country is in one region or excluded, and no region unit belongs to another engine country", { skip: !HAVE_NE && "data/raw/ne_admin1/ is absent (run sh tools/regions/fetch.sh)" }, () => {
  const ne = readNE();
  assert.equal(ne.length, 4596);
  const EXC = { SDS: "SSD", SAH: "ESH", PSX: "PSE", KOS: "XKX" };
  const isoOf = (a) => (engineIso.has(a) ? a : EXC[a] || null);
  const byCode = new Map(ne.map((x) => [x.adm1_code, x]));
  for (const r of regions) for (const u of r.units) {
    const x = byCode.get(u);
    assert.ok(x, `unit ${u} is a Natural Earth adm1_code`);
    const e = isoOf(x.adm0_a3);
    assert.ok(e === r.iso3 || e === null, `${r.id}: unit ${u} has adm0_a3 ${x.adm0_a3}`);
    if (r.units.length === 1 && !curation.names[r.id]) assert.equal(r.name, x.name_en || x.name, `${r.id}: a one-unit region takes NE name_en`);
  }
  for (const x of ne) {
    const e = isoOf(x.adm0_a3);
    if (!SPLIT.includes(e)) continue;
    const inRegion = unitRegion.get(x.adm1_code);
    const excl = (doc.excluded[e] || []).includes(x.adm1_code);
    assert.ok((inRegion && inRegion.iso3 === e) !== excl, `${x.adm1_code} (${x.adm0_a3}): in exactly one of a region of ${e} and excluded`);
  }
});

test("R-3. connectivity, rule C1 (Alaska, Hawaii, Kaliningrad, Cabinda), pins and the isolated-region rule", () => {
  const z = byIso; void z;
  // C1: remote parts with an airport, a sea route or a land border are regions of their own
  for (const [u, iso3, name] of [["USA-3563", "USA", "Alaska"], ["USA-3517", "USA", "Hawaii"], ["RUS-2324", "RUS", "Kaliningrad"], ["AGO-1885", "AGO", "Cabinda"]]) {
    const r = unitRegion.get(u);
    assert.ok(r && r.iso3 === iso3 && r.units.length === 1 && r.name === name, `${name} is a region of its own`);
  }
  // C3: the Himalayan pins stay out of dense regions
  for (const u of ["IND-20012", "IND-3259", "IND-3299", "CHN-1662", "PAK-1111"]) {
    const r = unitRegion.get(u);
    assert.ok(r.pop / r.areaKm2 <= 100, `${u} is in ${r.name}, ${(r.pop / r.areaKm2).toFixed(0)} people per km2`);
  }
  // every region has a way in: an internal land or strait adjacency, an airport, a sea port, a land or link attachment
  const way = new Set();
  for (const [a, b] of doc.adj) { way.add(a); way.add(b); }
  for (const [id] of doc.borders) way.add(id);
  for (const [id] of doc.links) way.add(id);
  for (const r of regions) if (r.airports.length || r.ports.length) way.add(r.id);
  for (const r of regions) assert.ok(way.has(r.id), `${r.id} ${r.name} has no way in`);
});

test("R-3b. every region's units are connected by land, a strait, a C1 sea link or a too-small unit's attachment", { skip: !HAVE_GEO && "data/raw/regions/regions-geo.json is absent (run the region pipeline)" }, () => {
  const geo = JSON.parse(readFileSync(GEO_FILE, "utf8"));
  for (const s of SPLIT) {
    const C = geo.countries[s];
    const links = C.unitAdj;
    for (const r of regionsOf(s)) {
      const ms = new Set(r.units), parent = new Map(r.units.map((u) => [u, u]));
      const find = (u) => { while (parent.get(u) !== u) u = parent.get(u); return u; };
      for (const [a, b] of links) if (ms.has(a) && ms.has(b)) parent.set(find(a), find(b));
      assert.equal(new Set(r.units.map(find)).size, 1, `${r.id} ${r.name}: units not connected`);
    }
    const sl = C.seaLinks.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)).sort();
    assert.deepEqual(doc.seaLinks.filter(([a]) => unitRegion.get(a).iso3 === s).map(([a, b]) => `${a}|${b}`), sl, `${s} sea links`);
  }
});

test("R-4. border attachments sum to 1, links, sea ports and airports resolve; the worst-case debit shares are below 0.5", async () => {
  const z = await zdataP;
  const isoOfKey = new Map(z.countries.map((c) => [c.key, c.iso3]));
  for (const s of SPLIT) {
    const c = z.countries.find((x) => x.iso3 === s);
    const nbs = c.neighbors.map((k) => isoOfKey.get(k));
    const rows_ = doc.borders.filter(([id]) => byId.get(id).iso3 === s);
    assert.deepEqual([...new Set(rows_.map((x) => x[1]))].sort(), [...nbs].sort(), `${s}: attachments for exactly its land neighbours`);
    for (const nb of nbs) {
      const sum = rows_.filter((x) => x[1] === nb).reduce((a, x) => a + x[2], 0);
      assert.ok(Math.abs(sum - 1) <= 1e-4, `${s}-${nb}: f sums to ${sum}`);
    }
    const links = c.links.map((k) => isoOfKey.get(k));
    assert.deepEqual(doc.links.filter(([id]) => byId.get(id).iso3 === s).map((x) => x[1]).sort(), links.sort(), `${s} links`);
  }
  // every sea route touching a split country has its port region on that side
  for (const rt of routes) {
    const key = `${rt.a}-${rt.b}`;
    for (const side of [rt.a, rt.b]) {
      const holders = regions.filter((r) => r.ports.includes(key));
      const mine = holders.filter((r) => r.iso3 === side);
      assert.equal(mine.length, SPLIT.includes(side) ? 1 : 0, `${key}: port region on the ${side} side`);
      assert.ok(holders.every((r) => r.iso3 === rt.a || r.iso3 === rt.b), `${key}: held by a region of another country`);
    }
  }
  // every airport of a split country is in exactly one of its regions
  const iataRegion = new Map();
  for (const r of regions) for (const a of r.airports) { assert.ok(!iataRegion.has(a), `${a} in two regions`); iataRegion.set(a, r); }
  const keyIso = new Map(rows.map((r) => [r.key, r.iso3]));
  for (const a of airports) {
    const iso3 = keyIso.get(a.key);
    if (SPLIT.includes(iso3)) assert.equal(iataRegion.get(a.iata)?.iso3, iso3, `${a.iata} (${iso3})`);
    else assert.ok(!iataRegion.has(a.iata), `${a.iata} of ${iso3} in a region`);
  }
  // the worst-case daily debit shares of SPEC §2.8.6 with the shipped constants, on the national world of the engine
  const V5 = require("../tools/baseline-v5/sim.js");
  const d = regionDebits(V5, V5.createWorld(z), z, doc);
  assert.ok(d.bitten < 0.5, `worst bitten share ${d.bitten} (${d.rows[d.rBitten].name})`);
  assert.ok(d.zombies < 0.5, `worst zombie share ${d.zombies} (${d.rows[d.rZombies].name})`);
  // with the package-4 engine, createWorld reports the same maxima from its own arrays
  const Z = require("../src/sim.js");
  if (z.regions && (Z.VERSION === "4" || Z.VERSION === "5")) { // package 9 changed the version, not the world
    const w = Z.createWorld(z);
    if (w.rDebitMax) {
      const d4 = regionDebits(Z, w, z, doc);
      assert.ok(Math.abs(w.rDebitMax.bitten - d4.bitten) < 1e-9 && Math.abs(w.rDebitMax.zombies - d4.zombies) < 1e-9,
        `engine ${JSON.stringify(w.rDebitMax)} against the data check ${d4.bitten} / ${d4.zombies}`);
      assert.ok(w.rDebitMax.bitten < 0.5 && w.rDebitMax.zombies < 0.5);
    }
  }
});

test("R-5. climate: 12 months at 0.1 degC whose population-weighted mean is the country's; unassigned under 0.5%", () => {
  for (const s of SPLIT) {
    const rs = regionsOf(s), c = byIso.get(s), nat = climate[c.key].monthly.map((x) => Math.round(x * 10) / 10);
    for (const r of rs) {
      assert.equal(r.tMonthly.length, 12, r.id);
      for (const t of r.tMonthly) assert.ok(Number.isFinite(t) && t > -50 && t < 45 && Math.round(t * 10) / 10 === t, `${r.id} ${t}`);
    }
    for (let m = 0; m < 12; m++) {
      const mean = rs.reduce((a, r) => a + r.pop * r.tMonthly[m], 0) / c.pop;
      assert.ok(Math.abs(mean - nat[m]) <= 0.05 + 1e-9, `${s} month ${m + 1}: ${mean.toFixed(3)} against ${nat[m]}`);
    }
    assert.ok(doc.unassigned[s] >= 0 && doc.unassigned[s] < 0.005 * c.pop, `${s}: ${doc.unassigned[s]} unassigned`);
  }
});

test("R-6. node tools/regions/build.mjs --check rebuilds data/regions.json byte for byte; the climate shift stays within 1.5 degC", { skip: !HAVE_GEO && "data/raw/regions/ is absent (run the region pipeline: tools/regions/build.mjs header)" }, async () => {
  const geo = JSON.parse(readFileSync(GEO_FILE, "utf8"));
  assert.deepEqual(await staleInputs(geo), [], "regions-geo.json was built from the current inputs");
  const out = execFileSync(process.execPath, [join(root, "tools/regions/build.mjs"), "--check"], { encoding: "utf8" });
  assert.match(out, /byte-exact/);
  const res = await buildRegions({ log: () => {} });
  assert.ok(res.climateDeltaMax <= 1.5, `climate shift ${res.climateDeltaMax}`);
});
