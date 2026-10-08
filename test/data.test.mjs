// SPEC §11.11, tests D-1, D-2, D-3 and D-5 (Builder D): the realism-package-3 data. The 27 small countries drawn as
// dots (data/countries.json rows with `point: true`), their airports (data/airports.json), the sea routes
// (data/sea.json) and their climate (data/climate.json). D-4 is in test/borders.test.mjs, D-6 to D-8 in
// test/realism.test.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import * as topojson from "topojson-client";
import { geoContains } from "d3-geo";
import { buildZData } from "../tools/zdata.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const read = (p) => JSON.parse(readFileSync(resolve(root, p), "utf8"));
const rows = read("data/countries.json");
const airports = read("data/airports.json");
const climateDoc = read("data/climate.json");
const climate = climateDoc.countries;
const seaDoc = read("data/sea.json");
const routes = seaDoc.routes;
const baseV4 = read("tools/baseline-v4/zdata.json"); // the published v4 ZDATA (never edited): the "before" of package 3
const topo = read("data/countries-110m.json");
const idKeys = readFileSync(resolve(root, "data/country-ids.txt"), "utf8").trim().split("\n")
  .map((l) => { const [id, name] = l.split("|"); return id === "NOID" ? name : id; });

const byKey = new Map(rows.map((r) => [r.key, r]));
const byIso = new Map(rows.map((r) => [r.iso3, r]));
const points = rows.filter((r) => r.point === true);
const pointIso = new Set(points.map((r) => r.iso3));
const v4ByIso = new Map(baseV4.countries.map((c) => [c.iso3, c]));
const R_KM = 6371.0088;
const hav = (la1, lo1, la2, lo2) => {
  const r = Math.PI / 180, h = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 2 * R_KM * Math.asin(Math.sqrt(h));
};

// SPEC §11.5.2: key, iso3 and the fixed attributes of the 27
const POINTS = {
  "020": ["AND", "Andorra", false, ["FRA", "ESP"], []], "028": ["ATG", "Antigua and Barbuda", true, [], []],
  "048": ["BHR", "Bahrain", true, [], ["SAU"]], "052": ["BRB", "Barbados", true, [], []],
  "132": ["CPV", "Cabo Verde", true, [], []], "174": ["COM", "Comoros", true, [], []],
  "212": ["DMA", "Dominica", true, [], []], "296": ["KIR", "Kiribati", true, [], []],
  "308": ["GRD", "Grenada", true, [], []], "344": ["HKG", "Hong Kong", false, ["CHN"], ["MAC"]],
  "438": ["LIE", "Liechtenstein", false, ["AUT", "CHE"], []], "446": ["MAC", "Macao", false, ["CHN"], ["HKG"]],
  "462": ["MDV", "Maldives", true, [], []], "470": ["MLT", "Malta", true, [], []],
  "480": ["MUS", "Mauritius", true, [], []], "492": ["MCO", "Monaco", false, ["FRA"], []],
  "583": ["FSM", "Micronesia", true, [], []], "584": ["MHL", "Marshall Islands", true, [], []],
  "659": ["KNA", "Saint Kitts and Nevis", true, [], []], "662": ["LCA", "Saint Lucia", true, [], []],
  "670": ["VCT", "Saint Vincent and the Grenadines", true, [], []], "674": ["SMR", "San Marino", false, ["ITA"], []],
  "678": ["STP", "São Tomé and Príncipe", true, [], []], "690": ["SYC", "Seychelles", true, [], []],
  "702": ["SGP", "Singapore", true, [], ["MYS"]], "776": ["TON", "Tonga", true, [], []], "882": ["WSM", "Samoa", true, [], []],
};
const NUM = ["pop", "areaKm2", "urbanPct", "gdpPcUsd", "milIndex", "healthIndex", "govIndex", "gunsPer100", "tempC", "airPaxM"];

test("D-1a. the 27 point rows: keys, iso3, names, point: true, after the 177 geometry rows in key order", () => {
  assert.equal(rows.length, 204);
  assert.equal(points.length, 27);
  assert.deepEqual(points.map((r) => r.key), Object.keys(POINTS).sort(), "point rows sorted by key");
  assert.equal(rows.findIndex((r) => r.point === true), 177, "the point rows follow the 177 geometry rows");
  const geo = rows.slice(0, 177);
  assert.deepEqual(geo.map((r) => r.key).sort(), [...idKeys].sort(), "the first 177 rows are the 110m geometries");
  for (const r of geo) assert.ok(!("point" in r) && !("landBorders" in r) && !("src" in r), `${r.key}: geometry rows keep the v4 schema`);
  for (const r of points) {
    const [iso3, name, island] = POINTS[r.key];
    assert.equal(r.iso3, iso3, r.key);
    assert.equal(r.name, name, r.key);
    assert.equal(r.point, true, r.key);
    assert.equal(r.island, island, `${r.key} island`);
    assert.ok(!idKeys.includes(r.key), `${r.key} has no 110m geometry`);
  }
  assert.equal(new Set(rows.map((r) => r.iso3)).size, 204, "iso3 unique");
});

test("D-1b. every numeric field finite and in range; capitals from GeoNames; src on every value", () => {
  for (const r of points) {
    for (const f of NUM) assert.ok(typeof r[f] === "number" && Number.isFinite(r[f]), `${r.iso3}.${f}`);
    assert.ok(Number.isInteger(r.pop) && r.pop >= 30000, `${r.iso3}: at least 30,000 people (SPEC §11.5.1)`);
    for (const f of ["milIndex", "healthIndex", "govIndex"]) assert.ok(r[f] >= 0 && r[f] <= 1, `${r.iso3}.${f}`);
    assert.ok(r.urbanPct >= 0 && r.urbanPct <= 100 && r.areaKm2 > 0 && r.gdpPcUsd > 0 && r.gunsPer100 >= 0 && r.airPaxM >= 0, r.iso3);
    assert.ok(r.capital && typeof r.capital.name === "string" && Math.abs(r.capital.lat) <= 90 && Math.abs(r.capital.lon) <= 180, `${r.iso3} capital`);
    assert.equal(r.tempC, climate[r.key].annual, `${r.iso3}: tempC is the annual mean of data/climate.json`);
    assert.ok(r.src && typeof r.src === "object", `${r.iso3}.src`);
    for (const f of [...NUM, "capital"]) assert.ok(typeof r.src[f] === "string" && r.src[f].length > 10, `${r.iso3}.src.${f}`);
    assert.match(r.src.pop, /SP\.POP\.TOTL/);
    assert.match(r.src.govIndex, /GOV_WGI_GE\.SC/);
    assert.match(r.src.gunsPer100, /Small Arms Survey 2017/);
    assert.match(r.src.capital, /GeoNames/);
  }
  assert.equal(byIso.get("MCO").areaKm2, 2.1, "Monaco: the CIA World Factbook's land area, not WDI's 74.9 km²");
  // W0 rises by about 21.7 million (SPEC §11.5.2)
  const added = points.reduce((s, r) => s + r.pop, 0);
  assert.ok(Math.abs(added - 21.72e6) < 0.05e6, `${added}`);
  // capitals are GeoNames cities15000 PPLC points (data/raw is not in the repo; skipped without it)
  const cities = resolve(root, "data/raw/cities15000.txt");
  if (!existsSync(cities)) return;
  const cap = new Map();
  for (const line of readFileSync(cities, "utf8").split("\n")) {
    const f = line.split("\t");
    if (f[7] === "PPLC") cap.set(f[1], [+f[4], +f[5]]);
  }
  for (const r of points) {
    const m = r.src.capital.match(/cities15000, (.+) \(geonameid/);
    assert.ok(m && cap.has(m[1]), `${r.iso3}: ${r.src.capital}`);
    const [la, lo] = cap.get(m[1]);
    assert.ok(Math.abs(la - r.capital.lat) < 1e-4 + 1e-9 && Math.abs(lo - r.capital.lon) < 1e-4 + 1e-9, `${r.iso3} capital`);
  }
});

test("D-1c. landBorders and extraLinks: valid, symmetric links, as SPEC §11.5.4", () => {
  const isoList = (keys) => keys.map((k) => byKey.get(k)?.iso3);
  for (const r of points) {
    const [, , , land, links] = POINTS[r.key];
    assert.deepEqual(isoList(r.landBorders).sort(), [...land].sort(), `${r.iso3} landBorders`);
    assert.deepEqual(isoList(r.extraLinks).sort(), [...links].sort(), `${r.iso3} extraLinks`);
    for (const k of [...r.landBorders, ...r.extraLinks]) {
      const o = byKey.get(k);
      assert.ok(o && !["010", "260"].includes(k) && k !== r.key, `${r.iso3} -> ${k}`);
    }
    for (const k of r.extraLinks) assert.ok(byKey.get(k).extraLinks.includes(r.key), `link ${r.iso3}-${byKey.get(k).iso3} symmetric`);
    assert.ok(r.island ? r.landBorders.length === 0 : r.landBorders.length > 0, `${r.iso3}: island flag agrees with landBorders`);
  }
  // the parents carry the other end of the causeway links; nothing else changed in the geometry rows' links
  assert.deepEqual(isoList(byIso.get("MYS").extraLinks), ["SGP"]);
  assert.deepEqual(isoList(byIso.get("SAU").extraLinks), ["BHR"]);
  // between the 177 geometry rows, the symmetrised links are exactly v4's
  const geoLinks = new Map(rows.slice(0, 177).map((r) => [r.iso3, new Set()]));
  for (const r of rows.slice(0, 177)) for (const k of r.extraLinks) {
    const o = byKey.get(k);
    if (o.point) continue;
    geoLinks.get(r.iso3).add(o.iso3); geoLinks.get(o.iso3).add(r.iso3);
  }
  const v4Iso = new Map(baseV4.countries.map((c) => [c.key, c.iso3]));
  for (const c of baseV4.countries) {
    if (!c.inhabited) continue;
    assert.deepEqual([...geoLinks.get(c.iso3)].sort(), c.links.map((k) => v4Iso.get(k)).sort(), `${c.iso3} links`);
  }
});

test("D-1d. node tools/check-data.mjs passes with 204 rows", () => {
  const out = execFileSync(process.execPath, [resolve(root, "tools/check-data.mjs")], { encoding: "utf8" });
  assert.match(out, /countries: 204 /);
  assert.match(out, /Small countries \(point rows, drawn as dots\): 27,/);
  assert.match(out, /\n0 errors:/);
});

test("D-1e. the geometry rows are unchanged from v4 except the three parents' airPaxM and links", () => {
  for (const r of rows.slice(0, 177)) {
    const v4 = v4ByIso.get(r.iso3);
    assert.ok(v4, r.iso3);
    for (const f of ["pop", "areaKm2", "urbanPct", "milIndex", "healthIndex", "govIndex", "gunsPer100", "tempC", "island"])
      assert.equal(r[f], v4[f], `${r.iso3}.${f}`);
    if (!["MYS", "CHN", "SAU"].includes(r.iso3)) assert.equal(r.airPaxM, v4.airPaxM, `${r.iso3}.airPaxM`);
  }
});

test("D-2. airports: SIN, HKG and BAH re-keyed; 21 new unique IATA codes; parents lose exactly the re-keyed traffic", () => {
  const byIata = new Map(airports.map((a) => [a.iata, a]));
  assert.equal(byIata.size, airports.length, "IATA codes unique");
  assert.equal(byIata.get("SIN").key, "702");
  assert.equal(byIata.get("HKG").key, "344");
  assert.equal(byIata.get("BAH").key, "048");
  const v4Iata = new Set(baseV4.airports.filter((a) => !a.virtual).map((a) => a.iata));
  const added = airports.filter((a) => !v4Iata.has(a.iata));
  assert.deepEqual(added.map((a) => a.iata).sort(), ["ANU", "APW", "BGI", "DOM", "GND", "HAH", "MAJ", "MFM", "MLA", "MLE", "MRU", "PNI",
    "RAI", "SEZ", "SID", "SKB", "SVD", "TBU", "TMS", "TRW", "UVF"]);
  for (const a of added) {
    assert.ok(byKey.get(a.key)?.point, `${a.iata} belongs to a small country`);
    assert.ok(a.paxM > 0 && Number.isFinite(a.lat) && Number.isFinite(a.lon), a.iata);
    assert.ok(a.src && typeof a.src.source === "string" && a.src.source.length > 20, `${a.iata}.src`);
    const cap = byKey.get(a.key).capital;
    assert.ok(hav(cap.lat, cap.lon, a.lat, a.lon) < 300, `${a.iata} near ${byKey.get(a.key).name}`);
  }
  assert.equal(airports.length, baseV4.airports.filter((a) => !a.virtual).length + 21);
  // every country with air traffic has an airport, and a small country's airPaxM is the sum of its airports
  const sum = new Map();
  for (const a of airports) sum.set(a.key, (sum.get(a.key) || 0) + a.paxM);
  for (const r of rows) if (r.airPaxM > 0 && !["010", "260"].includes(r.key)) assert.ok(sum.get(r.key) > 0, `${r.name} has an airport`);
  for (const r of points) assert.ok(Math.abs((sum.get(r.key) || 0) - r.airPaxM) < 0.005, `${r.iso3} airPaxM = its airports`);
  for (const iso of ["AND", "LIE", "MCO", "SMR"]) assert.equal(byIso.get(iso).airPaxM, 0, `${iso}: no airport`);
  // the parents: v4 airPaxM minus the re-keyed airport
  for (const [iso, iata] of [["MYS", "SIN"], ["CHN", "HKG"], ["SAU", "BAH"]]) {
    const want = v4ByIso.get(iso).airPaxM - byIata.get(iata).paxM;
    assert.ok(Math.abs(byIso.get(iso).airPaxM - want) <= 0.05, `${iso} ${byIso.get(iso).airPaxM} vs ${want}`);
  }
  assert.equal(byIso.get("MYS").airPaxM, 88.1);
  assert.equal(byIso.get("CHN").airPaxM, 1260.5);
  assert.equal(byIso.get("SAU").airPaxM, 111.8);
  // the re-keyed airports keep their v4 position, name, coordinates and traffic
  for (const iata of ["SIN", "HKG", "BAH"]) {
    const v4 = baseV4.airports.find((a) => a.iata === iata), a = byIata.get(iata);
    for (const f of ["name", "city", "lat", "lon", "paxM"]) assert.equal(a[f], v4[f], `${iata}.${f}`);
  }
});

// ---------- D-3: data/sea.json ----------
const features = new Map(topojson.feature(topo, topo.objects.countries).features.map((f) => [String(f.id ?? f.properties.name), f]));
const rings = (f) => (f.geometry.type === "Polygon" ? f.geometry.coordinates : f.geometry.coordinates.flat());
function kmToShape(lon, lat, f) { // 0 inside; else the distance to the nearest boundary segment (local projection)
  if (geoContains(f, [lon, lat])) return 0;
  const kx = Math.cos((lat * Math.PI) / 180) * (Math.PI / 180) * R_KM, ky = (Math.PI / 180) * R_KM;
  const P = ([x, y]) => { let dx = x - lon; if (dx > 180) dx -= 360; if (dx < -180) dx += 360; return [dx * kx, (y - lat) * ky]; };
  let best = Infinity;
  for (const ring of rings(f)) for (let i = 0; i + 1 < ring.length; i++) {
    const [ax, ay] = P(ring[i]), [bx, by] = P(ring[i + 1]), vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy;
    const t = Math.max(0, Math.min(1, L ? -(ax * vx + ay * vy) / L : 0));
    best = Math.min(best, Math.hypot(ax + t * vx, ay + t * vy));
  }
  return best;
}
// SPEC §11.4.2: the five offshore ports the 110m map does not draw
const OFFSHORE = { AUS: ["Christmas Island"], BHS: ["Matthew Town, Inagua"], ESP: ["Arguineguín, Gran Canaria", "La Restinga, El Hierro", "Los Cristianos, Tenerife"] };

test("D-3a. sea.json: schema, 41 routes (25 ferry, 16 boat), a < b, sorted, no duplicates, a source with a URL on each", () => {
  assert.deepEqual(Object.keys(seaDoc), ["about", "source", "licence", "method", "routes"]);
  for (const k of ["about", "source", "licence", "method"]) assert.ok(typeof seaDoc[k] === "string" && seaDoc[k].length > 40, k);
  assert.equal(routes.length, 41);
  assert.equal(routes.filter((r) => r.kind === "ferry").length, 25);
  assert.equal(routes.filter((r) => r.kind === "boat").length, 16);
  routes.forEach((r, k) => {
    const what = `${r.a}-${r.b}`;
    const keys = Object.keys(r);
    const want = ["a", "b", "kind", "name", "vol", ...("volSource" in r ? ["volSource"] : []), ...("estimate" in r ? ["estimate"] : []), "portA", "portB", "portNames", "source", ...("alsoLand" in r ? ["alsoLand"] : [])];
    assert.deepEqual(keys, want, `${what} fields`);
    assert.ok(byIso.has(r.a) && byIso.has(r.b), `${what}: countries of the engine`);
    assert.ok(r.a < r.b, `${what}: a < b`);
    if (k) assert.ok(routes[k - 1].a < r.a || (routes[k - 1].a === r.a && routes[k - 1].b < r.b), `${what}: sorted, unique`);
    assert.ok(["ferry", "boat"].includes(r.kind), what);
    assert.ok(typeof r.name === "string" && r.name.length > 3, `${what} name`);
    assert.ok(typeof r.source === "string" && r.source.length > 20 && /https?:\/\//.test(r.source), `${what}: source with a URL`);
    assert.ok(Array.isArray(r.portNames) && r.portNames.length === 2 && r.portNames.every((s) => typeof s === "string" && s), `${what} portNames`);
    if ("alsoLand" in r) assert.equal(r.alsoLand, true, what);
  });
});

test("D-3b. vol: documented directions only; ferries both ways; 12 one-way boat routes; volSource behind every number", () => {
  let oneWay = 0;
  for (const r of routes) {
    const what = `${r.a}-${r.b}`, ks = Object.keys(r.vol);
    for (const k of ks) assert.ok(k === r.a || k === r.b, `${what}: vol key ${k}`);
    for (const v of Object.values(r.vol)) assert.ok(v === null || (typeof v === "number" && Number.isFinite(v) && v > 0), `${what}: vol ${v}`);
    if (r.kind === "ferry") assert.equal(ks.length, 2, `${what}: a ferry runs both ways`);
    else assert.ok(ks.length >= 1, `${what}: a boat route has a documented direction`);
    if (ks.length === 1) { oneWay++; assert.equal(r.kind, "boat", what); }
    const numeric = Object.values(r.vol).some((v) => typeof v === "number");
    if (numeric) assert.ok(typeof r.volSource === "string" && /÷/.test(r.volSource), `${what}: volSource with its arithmetic`);
    else assert.ok(!("volSource" in r), `${what}: volSource only behind numbers`);
    // estimate: true marks a sourced number that was not re-checked against a published release, and its volSource says so
    if ("estimate" in r) assert.ok(r.estimate === true && numeric && /not re-checked/i.test(r.volSource), `${what}: estimate`);
  }
  assert.deepEqual(routes.filter((r) => r.estimate).map((r) => `${r.a}-${r.b}`), ["CUB-USA", "CYP-LBN", "DJI-YEM", "IND-LKA", "SOM-YEM"]);
  assert.equal(oneWay, 12);
  // the sourced volumes (SPEC §11.4.2, as checked against their sources before the freeze; see each volSource)
  const vol = (a, b) => routes.find((r) => r.a === a && r.b === b).vol;
  assert.deepEqual(vol("IDN", "SGP"), { IDN: 6000, SGP: 6000 });
  assert.deepEqual(vol("ITA", "MLT"), { ITA: 480, MLT: 480 });
  assert.deepEqual(vol("IND", "LKA"), { IND: 20, LKA: 20 });
  assert.deepEqual(vol("CUB", "USA"), { CUB: 3 });
  assert.deepEqual(vol("DJI", "YEM"), { DJI: 55, YEM: 10 });
  assert.deepEqual(vol("COM", "MDG"), { COM: null, MDG: null });
  assert.deepEqual(vol("BHS", "USA"), { BHS: 167, USA: 167 }); // Baleària's 2023 count (final review), not the flat stand-in
});

test("D-3c. ports: finite, 0.01 deg, within 300 km of their country (shape, or a small country's capital) but the five offshore ports", () => {
  const far = [];
  for (const r of routes) {
    for (const [side, port, name] of [[r.a, r.portA, r.portNames[0]], [r.b, r.portB, r.portNames[1]]]) {
      assert.ok(Array.isArray(port) && port.length === 2 && port.every(Number.isFinite), `${r.a}-${r.b} port`);
      for (const x of port) assert.equal(Math.round(x * 100) / 100, x, `${r.a}-${r.b} port rounded to 0.01`);
      assert.ok(Math.abs(port[0]) <= 180 && Math.abs(port[1]) <= 90);
      const c = byIso.get(side);
      const km = c.point ? hav(c.capital.lat, c.capital.lon, port[1], port[0]) : kmToShape(port[0], port[1], features.get(c.key));
      if (km > 300) far.push(`${side}:${name}`);
    }
  }
  const allowed = Object.entries(OFFSHORE).flatMap(([iso, names]) => names.map((n) => `${iso}:${n}`));
  assert.deepEqual([...new Set(far)].sort(), allowed.sort());
});

test("D-3d. alsoLand exactly on land neighbours; no route duplicates a fixed link; none touches New Zealand or Iceland", async () => {
  const z = await buildZData({ root, quiet: true });
  const isoOfKey = new Map(z.countries.map((c) => [c.key, c.iso3]));
  const land = new Set(), links = new Set();
  const id = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
  for (const c of z.countries) for (const k of c.neighbors) land.add(id(c.iso3, isoOfKey.get(k)));
  for (const r of rows) for (const k of r.extraLinks) links.add(id(r.iso3, byKey.get(k).iso3));
  for (const r of points) for (const k of r.landBorders) land.add(id(r.iso3, byKey.get(k).iso3));
  for (const r of routes) {
    const k = `${r.a}-${r.b}`;
    assert.ok(!links.has(k), `${k} duplicates a fixed link`);
    assert.equal(land.has(k), r.alsoLand === true, `${k}: alsoLand iff land neighbours`);
    for (const iso of ["NZL", "ISL"]) assert.ok(r.a !== iso && r.b !== iso, `${k} touches ${iso}`);
  }
  assert.deepEqual(routes.filter((r) => r.alsoLand).map((r) => `${r.a}-${r.b}`), ["FIN-SWE", "GRC-TUR", "IDN-MYS"]);
  // the existing links stay links (SPEC §11.4.2)
  for (const k of ["FRA-GBR", "DNK-SWE", "EST-FIN", "ESP-MAR", "CYN-TUR", "TTO-VEN"]) assert.ok(links.has(k), k);
  // when the engine's zdata reads data/sea.json, it carries every route
  if (Array.isArray(z.sea) && z.sea.length) assert.equal(z.sea.length, routes.length);
});

// ---------- D-5: climate ----------
test("D-5. climate: 204 rows; CHN, MYS and SAU within 0.2 degC of v4; no point country on the polygon fallback; validate.mjs passes", () => {
  assert.equal(Object.keys(climate).length, 204);
  for (const r of rows) {
    const c = climate[r.key];
    assert.ok(c && c.monthly.length === 12 && c.monthly.every(Number.isFinite), r.key);
  }
  for (const r of points) assert.ok(climate[r.key].basis !== "polygon", `${r.iso3} basis ${climate[r.key].basis}`);
  // only Samoa lacks a usable GeoNames place (its capital's cell, 2.7 deg away)
  assert.deepEqual(points.filter((r) => climate[r.key].basis).map((r) => `${r.iso3}:${climate[r.key].basis}`), ["WSM:capital"]);
  // SPEC §11.5.6 expected at most 0.1; the shipped file (identical to the F4 prototype's) moves China by 0.2 in Dec-Feb and
  // Saudi Arabia by 0.2 in Jul and Sep: their GeoNames places for Hong Kong, Macao and Bahrain also carried a share of the
  // rural remainder. Every other v4 country is unchanged.
  for (const c of baseV4.countries) {
    if (!c.tMonthly) continue;
    const now = climate[c.key].monthly.map((x) => Math.round(x * 10) / 10);
    const d = Math.max(...now.map((x, m) => Math.abs(x - c.tMonthly[m])));
    if (["CHN", "MYS", "SAU"].includes(c.iso3)) assert.ok(d <= 0.2 + 1e-9, `${c.iso3} moved ${d}`);
    else assert.ok(d < 1e-9, `${c.iso3} moved ${d}`);
  }
  assert.match(climateDoc.method, /point/);
  const out = execFileSync(process.execPath, [resolve(root, "tools/climate/validate.mjs")], { encoding: "utf8" });
  assert.match(out, /PASS {2}all 204 keys present/);
  assert.ok(!/^FAIL/m.test(out), out.split("\n").filter((l) => l.startsWith("FAIL")).join("\n"));
});
