// SPEC §10.10 (Builder B): data/borders.json and data/reference/bts-border-crossings.json, built by tools/borders.mjs.
// Realism package 3 (SPEC §11.11 D-4): the 8 land pairs of the small countries drawn as dots (point rows of
// data/countries.json), POINT_BORDERS and the open group "Open by agreement": 319 pairs, 53 open.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { execFileSync } from "node:child_process";
import { buildZData } from "../tools/zdata.mjs";
import {
  CLOSED, RESTRICTED, OPEN_GROUPS, NORMAL_BLOCS, TERRAIN_OVERRIDES, VOLUMES, POINT_BORDERS, buildBorders, formatBorders,
} from "../tools/borders.mjs";

const root = resolve(fileURLToPath(import.meta.url), "../..");
const FILE = resolve(root, "data/borders.json");
const REF = resolve(root, "data/reference/bts-border-crossings.json");
const RAW = resolve(root, "data/raw/bts-border-crossings.json");
const text = readFileSync(FILE, "utf8");
const bj = JSON.parse(text);
const ref = JSON.parse(readFileSync(REF, "utf8"));
const byId = new Map(bj.pairs.map((p) => [`${p.a}-${p.b}`, p]));
const id = (a, b) => (a < b ? `${a}-${b}` : `${b}-${a}`);
const idsOf = (cls) => bj.pairs.filter((p) => p.cls === cls).map((p) => `${p.a}-${p.b}`).sort();
const sortedPairs = (list) => list.every((x, k) => x.a < x.b && (k === 0 || list[k - 1].a < x.a || (list[k - 1].a === x.a && list[k - 1].b < x.b)));
const SCHENGEN = OPEN_GROUPS.find((g) => g.name === "Schengen").members;
const OPEN_LISTED = ["GBR-IRL", "BLR-RUS", "IND-NPL", "BTN-IND", "GTM-SLV", "GTM-HND", "HND-SLV", "HND-NIC"];
const OPEN_BY_AGREEMENT = ["FRA-MCO", "ITA-SMR"];
const rows = JSON.parse(readFileSync(resolve(root, "data/countries.json"), "utf8"));
const rowByKey = new Map(rows.map((r) => [r.key, r]));
const POINT_ISO = new Set(rows.filter((r) => r.point === true).map((r) => r.iso3));
const POINT_IDS = ["AND-ESP", "AND-FRA", "AUT-LIE", "CHE-LIE", "CHN-HKG", "CHN-MAC", "FRA-MCO", "ITA-SMR"];
const isPointPair = (p) => POINT_ISO.has(p.a) || POINT_ISO.has(p.b);

test("B1. every pair carries a, b, popA, popB, cls, bloc, lenKm, elev80, terrain (and vol, volSrc) in that order", async () => {
  assert.deepEqual(Object.keys(bj), ["about", "source", "licence", "method", "pairs", "closed", "restricted", "openGroups",
    "normalBlocs", "terrainOverrides", "volumeSources", "pointBorders"]);
  const base = ["a", "b", "popA", "popB", "cls", "bloc", "lenKm", "elev80", "terrain"];
  for (const p of bj.pairs) {
    const keys = Object.keys(p), what = `${p.a}-${p.b}`;
    assert.deepEqual(keys, p.vol != null ? [...base, "vol", "volSrc"] : base, `${what} fields`);
    assert.match(p.a, /^[A-Z]{3}$/);
    assert.match(p.b, /^[A-Z]{3}$/);
    assert.ok(["open", "normal", "restricted", "closed"].includes(p.cls), `${what} cls ${p.cls}`);
    assert.ok(p.bloc === null || (typeof p.bloc === "string" && p.bloc.length > 0), `${what} bloc`);
    assert.ok(Number.isInteger(p.popA) && p.popA >= 0 && Number.isInteger(p.popB) && p.popB >= 0, `${what} populations`);
    assert.ok(Number.isInteger(p.lenKm) && p.lenKm > 0, `${what} lenKm ${p.lenKm}`);
    assert.ok(Number.isInteger(p.elev80) && p.elev80 >= 0 && p.elev80 < 7000, `${what} elev80 ${p.elev80}`);
    assert.ok(p.terrain >= 0.2 && p.terrain <= 1 && Math.round(p.terrain * 100) / 100 === p.terrain, `${what} terrain ${p.terrain}`);
  }
  assert.ok(sortedPairs(bj.pairs), "pairs: a < b, sorted by a then b, no duplicates");
  // exactly the engine's land border pairs: ZDATA neighbours between countries drawn as shapes, plus the small
  // countries' landBorders (from data/countries.json, whether or not tools/zdata.mjs already reads point rows)
  const z = await buildZData({ root, quiet: true });
  const isoOf = new Map(z.countries.map((c) => [c.key, c.iso3]));
  const ids = new Set(), zPoint = new Set();
  for (const c of z.countries) for (const k of c.neighbors) {
    const pid = id(c.iso3, isoOf.get(k));
    if (POINT_ISO.has(c.iso3) || POINT_ISO.has(isoOf.get(k))) zPoint.add(pid); else ids.add(pid);
  }
  const fromRows = new Set();
  for (const r of rows) for (const k of r.landBorders || []) fromRows.add(id(r.iso3, rowByKey.get(k).iso3));
  assert.deepEqual([...fromRows].sort(), POINT_IDS);
  if (z.countries.some((c) => c.point)) assert.deepEqual([...zPoint].sort(), POINT_IDS, "ZDATA's point neighbours are the landBorders pairs");
  for (const k of fromRows) ids.add(k);
  assert.deepEqual([...byId.keys()].sort(), [...ids].sort());
  assert.equal(bj.pairs.length, 319);
  assert.equal(bj.pairs.filter((p) => !isPointPair(p)).length, 311, "the v4 pairs between countries drawn as shapes");
});

test("B2. open class: exactly 53 pairs, the 43 Schengen pairs (41 + Liechtenstein's 2), the 8 listed and the 2 open by agreement", () => {
  const s = new Set(SCHENGEN);
  const schengen = bj.pairs.filter((p) => s.has(p.a) && s.has(p.b)).map((p) => `${p.a}-${p.b}`);
  assert.equal(schengen.length, 43);
  assert.deepEqual(schengen.filter((k) => k.includes("LIE")), ["AUT-LIE", "CHE-LIE"]);
  for (const k of [...OPEN_LISTED, ...OPEN_BY_AGREEMENT]) assert.ok(byId.has(k), `${k} is a land pair`);
  assert.deepEqual(idsOf("open"), [...schengen, ...OPEN_LISTED, ...OPEN_BY_AGREEMENT].sort());
  assert.equal(idsOf("open").length, 53);
  for (const k of OPEN_BY_AGREEMENT) assert.equal(byId.get(k).bloc, "Open by agreement", k);
  assert.deepEqual(bj.openGroups.at(-1), { name: "Open by agreement", pairs: [["FRA", "MCO"], ["ITA", "SMR"]], reason: OPEN_GROUPS.at(-1).reason });
  for (const k of schengen) assert.equal(byId.get(k).bloc, "Schengen", k);
  assert.equal(byId.get("GBR-IRL").bloc, "Common Travel Area");
  assert.equal(byId.get("BLR-RUS").bloc, "Union State");
  assert.equal(byId.get("IND-NPL").bloc, byId.get("BTN-IND").bloc);
  assert.equal(byId.get("HND-NIC").bloc, "CA-4");
  // members as of 2025 (Bulgaria and Romania in; Cyprus and Ireland out)
  for (const m of ["BGR", "ROU", "HRV", "LIE", "CHE", "NOR", "ISL"]) assert.ok(SCHENGEN.includes(m), m);
  for (const m of ["CYP", "IRL", "GBR"]) assert.ok(!SCHENGEN.includes(m), m);
  assert.deepEqual(bj.openGroups.map((g) => g.name), OPEN_GROUPS.map((g) => g.name));
  for (const g of bj.openGroups) {
    assert.deepEqual(Object.keys(g).filter((k) => k !== "members" && k !== "pairs"), ["name", "reason"]);
    assert.ok(g.members || g.pairs, g.name);
    assert.ok(typeof g.reason === "string" && g.reason.length > 20, `${g.name} reason`);
  }
});

test("B3. restricted: exactly 17 pairs, each with its reason", () => {
  assert.equal(bj.restricted.length, 17);
  assert.equal(RESTRICTED.length, 17);
  assert.ok(sortedPairs(bj.restricted));
  assert.deepEqual(idsOf("restricted"), bj.restricted.map((r) => `${r.a}-${r.b}`).sort());
  for (const r of bj.restricted) {
    assert.deepEqual(Object.keys(r), ["a", "b", "reason"]);
    assert.ok(typeof r.reason === "string" && r.reason.length > 20, `${r.a}-${r.b} reason`);
  }
  for (const k of ["EST-RUS", "LVA-RUS", "LTU-RUS", "POL-RUS", "BLR-POL", "BLR-LTU", "BLR-LVA", "SYR-TUR", "SAU-YEM",
    "EGY-ISR", "ISR-PSE", "JOR-PSE", "AZE-GEO", "AZE-IRN", "AZE-RUS", "NOR-RUS", "DJI-ERI"]) assert.equal(byId.get(k).cls, "restricted", k);
});

test("B4. closed: the closed pairs equal the closed list (21), package 1's 17 unchanged plus FIN-RUS, RUS-UKR, BLR-UKR, KHM-THA at 0.05", () => {
  assert.equal(bj.closed.length, 21);
  assert.equal(CLOSED.length, 21);
  assert.ok(sortedPairs(bj.closed));
  assert.deepEqual(idsOf("closed"), bj.closed.map((c) => `${c.a}-${c.b}`).sort());
  const mult = new Map(bj.closed.map((c) => [`${c.a}-${c.b}`, c.mult]));
  const pkg1 = { "KOR-PRK": 0.01, "CHN-PRK": 0.1, "PRK-RUS": 0.05, "CHN-IND": 0.05, "BTN-CHN": 0.05, "CHN-NPL": 0.1,
    "AFG-CHN": 0.05, "CHN-PAK": 0.1, "CHN-TJK": 0.1, "IND-PAK": 0.05, "ARM-TUR": 0.05, "ARM-AZE": 0.05, "DZA-MAR": 0.05,
    "ISR-LBN": 0.05, "ISR-SYR": 0.05, "GUY-VEN": 0.05, "ERI-ETH": 0.1 };
  for (const [k, m] of Object.entries(pkg1)) assert.equal(mult.get(k), m, k);
  for (const k of ["FIN-RUS", "RUS-UKR", "BLR-UKR", "KHM-THA"]) assert.equal(mult.get(k), 0.05, k);
  for (const c of bj.closed) {
    assert.deepEqual(Object.keys(c), ["a", "b", "mult", "reason"]);
    assert.ok(c.mult > 0 && c.mult <= 0.1, `${c.a}-${c.b} mult`);
    assert.ok(typeof c.reason === "string" && c.reason.length > 20, `${c.a}-${c.b} reason`);
  }
  // no pair is both closed and restricted
  const r = new Set(bj.restricted.map((x) => `${x.a}-${x.b}`));
  for (const k of mult.keys()) assert.ok(!r.has(k), k);
});

test("B5. vol and volSrc sit on exactly CAN-USA and MEX-USA, from the BTS 2024 totals", () => {
  const withVol = bj.pairs.filter((p) => "vol" in p || "volSrc" in p).map((p) => `${p.a}-${p.b}`);
  assert.deepEqual(withVol, ["CAN-USA", "MEX-USA"]);
  const y = ref.years["2024"];
  for (const [k, side] of [["CAN-USA", "CAN"], ["MEX-USA", "MEX"]]) {
    const p = byId.get(k);
    assert.equal(p.vol, Math.round(y[side] / y.days), k);
    assert.equal(p.volSrc, "bts2024");
  }
  // tools/borders.mjs carries the same numbers
  assert.deepEqual(VOLUMES.map((v) => [...v]), [["CAN", "USA", byId.get("CAN-USA").vol, "bts2024"], ["MEX", "USA", byId.get("MEX-USA").vol, "bts2024"]]);
  assert.equal(bj.volumeSources.length, 1);
  const s = bj.volumeSources[0];
  assert.deepEqual(Object.keys(s), ["id", "name", "url", "licence", "measure", "year"]);
  assert.equal(s.id, "bts2024");
  assert.equal(s.year, 2024);
  assert.equal(s.url, ref.url);
  assert.match(s.licence, /public domain/i);
  // the two US borders keep their geometry and class like any other pair
  assert.equal(byId.get("CAN-USA").cls, "normal");
  assert.equal(byId.get("MEX-USA").cls, "normal");
});

test("B6. the BTS reference file: fields, 2024 ratio 3.9-4.0, and the raw query responses add up to it", () => {
  for (const k of ["source", "url", "licence", "query", "measures", "unit", "years"]) assert.ok(k in ref, k);
  assert.match(ref.source, /Bureau of Transportation Statistics/);
  assert.match(ref.licence, /Public domain/);
  assert.match(ref.query, /keg4-3bc2\.json\?\$select=border,measure,sum\(value\)/);
  assert.match(ref.query, /2024-01-01/);
  assert.deepEqual(ref.measures, ["Personal Vehicle Passengers", "Bus Passengers", "Pedestrians", "Train Passengers"]);
  const y = ref.years["2024"];
  assert.ok(Number.isInteger(y.MEX) && Number.isInteger(y.CAN) && y.days === 366);
  const ratio = y.MEX / y.CAN;
  assert.ok(ratio >= 3.9 && ratio <= 4.0, `2024 ratio ${ratio}`);
  for (const [yr, v] of Object.entries(ref.years)) assert.equal(v.days, +yr % 4 === 0 ? 366 : 365, yr);
  if (!existsSync(RAW)) return;
  const raw = JSON.parse(readFileSync(RAW, "utf8"));
  assert.match(raw.fetched, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(raw.query, ref.query);
  assert.deepEqual(Object.keys(raw.years).sort(), Object.keys(ref.years).sort());
  for (const [yr, rows] of Object.entries(raw.years)) {
    for (const [side, border] of [["MEX", "US-Mexico Border"], ["CAN", "US-Canada Border"]]) {
      const sum = rows.filter((r) => r.border === border && ref.measures.includes(r.measure)).reduce((s, r) => s + Number(r.sum_value), 0);
      assert.equal(sum, ref.years[yr][side], `${yr} ${side}`);
    }
  }
});

test("B7. length, elevation and terrain checkpoints", () => {
  const len = { "CAN-USA": 7661, "MEX-USA": 2429, "KAZ-RUS": 4720, "NOR-RUS": 114, "DEU-FRA": 316, "CHN-IND": 1748,
    "ARG-CHL": 4279, "CHE-ITA": 386, "COL-PAN": 222, "KOR-PRK": 241 };
  for (const [k, km] of Object.entries(len)) assert.ok(Math.abs(byId.get(k).lenKm - km) <= 0.01 * km, `${k} ${byId.get(k).lenKm} km`);
  for (const [k, m] of [["CHN-IND", 4978], ["ARG-CHL", 4031], ["CHE-ITA", 2240]]) assert.ok(Math.abs(byId.get(k).elev80 - m) <= 100, `${k} elev80 ${byId.get(k).elev80}`);
  assert.equal(byId.get("CHN-IND").terrain, 0.2);
  assert.ok(Math.abs(byId.get("ARG-CHL").terrain - 0.28) <= 0.01);
  assert.ok(Math.abs(byId.get("CHE-ITA").terrain - 0.69) <= 0.01);
  assert.equal(byId.get("COL-PAN").terrain, 0.2);
  assert.deepEqual(bj.terrainOverrides, [{ a: "COL", b: "PAN", terrain: 0.2, reason: TERRAIN_OVERRIDES[0][3] }]);
  assert.match(bj.terrainOverrides[0].reason, /Dari[eé]n/);
  // every other pair follows the elevation rule
  const over = new Set(bj.terrainOverrides.map((o) => `${o.a}-${o.b}`));
  for (const p of bj.pairs) {
    if (over.has(`${p.a}-${p.b}`)) continue;
    const t = Math.round(Math.max(0.2, Math.exp(-Math.max(0, p.elev80 - 1500) / 2000)) * 100) / 100;
    assert.equal(p.terrain, t, `${p.a}-${p.b}`);
  }
  // LEN_REF_KM (414) is the median shared border between countries drawn as shapes (the engine's normalisers are set
  // over polygon pairs only, SPEC §11.5.5; the small countries' 3-63 km borders do not move them)
  const L = bj.pairs.filter((p) => !isPointPair(p)).map((p) => p.lenKm).sort((x, y) => x - y), med = L[L.length >> 1];
  assert.ok(Math.abs(med - 414) <= 0.02 * 414, `median ${med} km`);
});

test("D-4. the small countries' 8 land pairs: Factbook lengths (POINT_BORDERS), capital-cell elevation, terrain 1.0, classes", () => {
  assert.deepEqual(bj.pairs.filter(isPointPair).map((p) => `${p.a}-${p.b}`), POINT_IDS);
  assert.deepEqual(POINT_BORDERS.map(([a, b]) => id(a, b)).sort(), POINT_IDS);
  assert.deepEqual(bj.pointBorders, POINT_BORDERS.map(([a, b, lenKm, source]) => ({ a, b, lenKm, source })));
  const len = { "AND-ESP": 63, "AND-FRA": 55, "AUT-LIE": 34, "CHE-LIE": 41, "CHN-HKG": 33, "CHN-MAC": 3, "FRA-MCO": 6, "ITA-SMR": 37 };
  const cls = { "AND-ESP": "normal", "AND-FRA": "normal", "AUT-LIE": "open", "CHE-LIE": "open", "CHN-HKG": "normal", "CHN-MAC": "normal",
    "FRA-MCO": "open", "ITA-SMR": "open" };
  for (const k of POINT_IDS) {
    const p = byId.get(k);
    assert.equal(p.lenKm, len[k], `${k} lenKm`);
    assert.equal(p.terrain, 1, `${k} terrain (with the shipped grid)`);
    assert.equal(p.cls, cls[k], `${k} cls`);
    const point = POINT_ISO.has(p.a) ? p.a : p.b;
    assert.ok((point === p.a ? p.popA : p.popB) > 0, `${k}: the small country's own places`);
  }
  assert.equal(byId.get("AND-ESP").elev80, 1358, "Andorra's cell");
  assert.equal(byId.get("AND-FRA").elev80, 1358);
  for (const x of bj.pointBorders) assert.match(x.source, /CIA World Factbook/);
  assert.match(bj.method, /point: ?true/);
  assert.match(bj.source, /CIA World Factbook/);
  // directed edges by class (SPEC §11.11 P3-9b): 106 open, 34 restricted, 42 closed
  assert.deepEqual([idsOf("open").length * 2, idsOf("restricted").length * 2, idsOf("closed").length * 2], [106, 34, 42]);
});

test("B8. blocs and curated lists: sorted, iso3, the normal blocs as specified", () => {
  assert.deepEqual(bj.normalBlocs.map((g) => g.name), ["ECOWAS", "Alliance of Sahel States", "Mercosur", "EAEU", "GCC", "EAC"]);
  assert.deepEqual(bj.normalBlocs.map((g) => g.name), NORMAL_BLOCS.map((g) => g.name));
  for (const g of bj.normalBlocs) {
    assert.deepEqual(Object.keys(g), ["name", "members"]);
    assert.deepEqual(g.members, [...g.members].sort());
    for (const m of g.members) assert.match(m, /^[A-Z]{3}$/);
  }
  assert.ok(sortedPairs(bj.terrainOverrides));
  // bloc: the open group, else the first normal bloc with both countries, else null; information only
  assert.equal(byId.get("KAZ-RUS").bloc, "EAEU");
  assert.equal(byId.get("ARG-BRA").bloc, "Mercosur");
  assert.equal(byId.get("GHA-TGO").bloc, "ECOWAS");
  assert.equal(byId.get("CAN-USA").bloc, null);
  for (const p of bj.pairs) if (p.cls === "normal" && p.bloc) assert.ok(bj.normalBlocs.some((g) => g.name === p.bloc), `${p.a}-${p.b}`);
  // the ZDATA check (SPEC §10.4.3): the closed class matches the closed list
  assert.deepEqual(idsOf("closed"), CLOSED.map(([a, b]) => id(a, b)).sort());
});

test("B9. header names every source and licence; the file stays small", () => {
  assert.match(bj.source, /GeoNames/);
  assert.match(bj.source, /Natural Earth/);
  assert.match(bj.source, /ETOPO1/);
  assert.match(bj.source, /Bureau of Transportation Statistics/);
  assert.match(bj.licence, /CC BY 4\.0/);
  assert.match(bj.licence, /public-domain/);
  for (const f of ["popA", "cls", "lenKm", "elev80", "terrain", "vol"]) assert.ok(bj.about.includes(f) && bj.source.includes(f.replace("popA", "popA/popB")), f);
  assert.ok(Buffer.byteLength(text) < 60e3, `${Buffer.byteLength(text)} bytes`);
});

test("B10. buildBorders() then formatBorders() equals data/borders.json byte for byte; --check also covers the BTS reference", async () => {
  assert.equal(formatBorders(await buildBorders({ root })), text, "run node tools/borders.mjs");
  const out = execFileSync(process.execPath, [resolve(root, "tools/borders.mjs"), "--check"], { encoding: "utf8" });
  assert.match(out, /data\/borders\.json is up to date/);
  assert.match(out, /bts-border-crossings\.json is up to date/);
});
