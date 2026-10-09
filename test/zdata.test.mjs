// SPEC §7: tools/zdata.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { buildZData, offMainBorders, OVERSEAS_KM, BORDER_ALLOW, THE_ISO3, INTL_SHARE, BORDER_CLASSES, checkClosedClass, zdataHash, SEA_KINDS } from "../tools/zdata.mjs";
import { buildBorders, formatBorders } from "../tools/borders.mjs";
import { buildP3Fixture, FIXTURE_POINTS } from "./p3-fixture.mjs";

const ZSim = createRequire(import.meta.url)("../src/sim.js");

const root = resolve(fileURLToPath(import.meta.url), "../..");
const zdata = await buildZData({ root, quiet: true });
const topo = JSON.parse(readFileSync(resolve(root, "data/countries-110m.json"), "utf8"));
const geoms = topo.objects.countries.geometries;
const keyOf = (g) => (g.id != null ? String(g.id) : g.properties.name);
const byKey = new Map(zdata.countries.map((c) => [c.key, c]));
const byIso = new Map(zdata.countries.map((c) => [c.iso3, c]));

const world = ZSim.createWorld(zdata);

// Point countries (realism package 3): rows of data/countries.json with `point: true`, merged after the 177 geometries.
const NPT = zdata.countries.filter((c) => c.point === true).length;

test("shape: version, topo, builtAt, JSON-serialisable; no air block (the engine builds the network)", () => {
  assert.equal(zdata.version, 5);
  assert.ok(!("air" in zdata), "ZDATA.air is gone: createWorld builds the air network");
  assert.ok(Array.isArray(zdata.borders) && Array.isArray(zdata.closedBorders) && Array.isArray(zdata.sea));
  const bytes = JSON.stringify(zdata).length;
  assert.ok(bytes < 400e3, `ZDATA ${bytes} bytes`);
  assert.ok(zdata.topo && zdata.topo.objects && zdata.topo.objects.countries);
  assert.ok(!Number.isNaN(Date.parse(zdata.builtAt)));
  const round = JSON.parse(JSON.stringify(zdata));
  assert.equal(round.countries.length, zdata.countries.length);
});

test("1. geometry order is kept: 177 geometries are countries 0-176, countries[i].key === key of geometry i; point countries follow", () => {
  assert.equal(zdata.countries.length, 177 + NPT);
  assert.equal(geoms.length, 177);
  zdata.countries.forEach((c, i) => {
    assert.equal(c.index, i);
    if (i < 177) {
      assert.equal(c.key, keyOf(geoms[i]), `country ${i}`);
      assert.equal(c.shortName, geoms[i].properties.name);
      assert.ok(!("point" in c), `${c.key} is not a point country`);
    } else {
      assert.equal(c.point, true, `${c.key} is a point country`);
      assert.equal(c.shortName, c.name);
      if (i > 177) assert.ok(zdata.countries[i - 1].key < c.key, "point countries sorted by key");
    }
    for (const f of ["src", "landBorders"]) assert.ok(!(f in c), `${c.key}.${f} stays in data/countries.json`);
  });
});

test("2. 175 mapped countries are inhabited (Antarctica and Fr. S. Antarctic Lands are not), and every point country", () => {
  assert.equal(zdata.countries.filter((c) => c.inhabited).length, 175 + NPT);
  assert.equal(zdata.countries.filter((c) => c.inhabited && !c.point).length, 175);
  assert.equal(byKey.get("010").inhabited, false);
  assert.equal(byKey.get("260").inhabited, false);
});

test("3. neighbors and links are symmetric, valid, inhabited-only; GBR-FRA and DNK-SWE linked", () => {
  for (const c of zdata.countries) {
    for (const field of ["neighbors", "links"]) {
      const list = c[field];
      assert.ok(Array.isArray(list));
      assert.equal(new Set(list).size, list.length, `${c.key}.${field} has duplicates`);
      let prev = -1;
      for (const k of list) {
        const o = byKey.get(k);
        assert.ok(o, `${c.key}.${field} -> unknown ${k}`);
        assert.ok(c.inhabited && o.inhabited, `${c.key}.${field} -> uninhabited ${k}`);
        assert.notEqual(k, c.key);
        assert.ok(o[field].includes(c.key), `${field} ${c.key}->${k} not symmetric`);
        assert.ok(o.index > prev, `${c.key}.${field} not sorted by index`);
        prev = o.index;
      }
    }
    for (const k of c.links) assert.ok(!c.neighbors.includes(k), `${c.key} link ${k} duplicates a neighbor`);
  }
  const linked = (a, b) => byIso.get(a).links.includes(byIso.get(b).key) || byIso.get(a).neighbors.includes(byIso.get(b).key);
  assert.ok(byIso.get("GBR").links.includes(byIso.get("FRA").key), "GBR-FRA link");
  assert.ok(byIso.get("DNK").links.includes(byIso.get("SWE").key), "DNK-SWE link");
  assert.ok(linked("FRA", "GBR") && linked("SWE", "DNK"));
});

test("4. centroids are in range; France's centroid is in Europe", () => {
  for (const c of zdata.countries) {
    const [lon, lat] = c.centroid;
    assert.ok(Number.isFinite(lon) && lon >= -180 && lon <= 180, `${c.key} lon ${lon}`);
    assert.ok(Number.isFinite(lat) && lat >= -90 && lat <= 90, `${c.key} lat ${lat}`);
    assert.equal(Math.round(lon * 1000) / 1000, lon);
  }
  const fra = byIso.get("FRA").centroid;
  assert.ok(fra[0] > -5 && fra[0] < 10, `France lon ${fra[0]}`);
  assert.ok(fra[1] > 40 && fra[1] < 52, `France lat ${fra[1]}`);
  // a point country's centroid is its capital, rounded to 3 decimals
  for (const c of zdata.countries) if (c.point)
    assert.deepEqual(c.centroid, [Math.round(c.capital.lon * 1000) / 1000, Math.round(c.capital.lat * 1000) / 1000], c.iso3);
});

test("5. airports: valid keys and country indices, sorted by paxM; every flying country has one", () => {
  const n = zdata.countries.length;
  let prevReal = Infinity;
  zdata.airports.forEach((a, k) => {
    assert.ok(byKey.has(a.key), `airport ${k} key ${a.key}`);
    assert.ok(Number.isInteger(a.country) && a.country >= 0 && a.country < n);
    assert.equal(zdata.countries[a.country].key, a.key);
    assert.equal(typeof a.virtual, "boolean");
    if (!a.virtual) { assert.ok(a.paxM <= prevReal, "real airports sorted by paxM desc"); prevReal = a.paxM; }
    assert.ok(zdata.countries[a.country].airports.includes(k));
  });
  for (const c of zdata.countries) {
    for (const k of c.airports) assert.equal(zdata.airports[k].country, c.index);
    if (c.inhabited && c.airPaxM > 0) assert.ok(c.airports.length >= 1, `${c.key} ${c.name} has no airport`);
  }
});

test("6. air network built by createWorld: dense gravity edges, valid, sorted, each source sends D_i", () => {
  const n = zdata.countries.length, K = ZSim.CONSTANTS;
  const { airFrom, airTo, airPerDay, airFromApt, airToApt, airKm } = world;
  assert.equal(airFrom.length, n + 1);
  const m = airTo.length;
  assert.equal(airFrom[n], m);
  // Dense: every flying country has (nearly) every other one as a partner; the 24-partner cut is gone.
  assert.ok(m > 15000 && m < 30000, `air edges ${m}`);
  const flyer = (c) => c.inhabited && c.airPaxM > 0 && c.airports.length > 0;
  const inbound = new Int32Array(n);
  let maxDeg = 0;
  for (let i = 0; i < n; i++) {
    const c = zdata.countries[i], deg = airFrom[i + 1] - airFrom[i];
    maxDeg = Math.max(maxDeg, deg);
    if (!flyer(c)) { assert.equal(deg, 0, `${c.iso3} has no airports or traffic but flies`); continue; }
    assert.ok(deg > 0, `${c.iso3} has no outbound edges`);
    let sum = 0, prev = Infinity;
    for (let e = airFrom[i]; e < airFrom[i + 1]; e++) {
      const j = airTo[e];
      assert.ok(j >= 0 && j < n && j !== i && flyer(zdata.countries[j]), `${c.iso3} edge ${e} -> ${j}`);
      assert.ok(airPerDay[e] > 0 && airPerDay[e] <= prev, `${c.iso3}: perDay sorted descending`);
      assert.ok(airPerDay[e] >= K.AIR_MIN_PER_DAY * 0.99, `${c.iso3}: perDay ${airPerDay[e]} below the cut`);
      prev = airPerDay[e]; sum += airPerDay[e];
      assert.equal(zdata.airports[airFromApt[e]].country, i);
      assert.equal(zdata.airports[airToApt[e]].country, j);
      assert.ok(Number.isInteger(airKm[e]) && airKm[e] >= 0);
      inbound[j]++;
    }
    // perDay sums to D_i = 1e6·airPaxM/730·intlShare (renormalised over kept edges, rounded to 0.001 each)
    const D = world.airDaily[i];
    assert.ok(Math.abs(sum - D) <= 0.001 * (airFrom[i + 1] - airFrom[i]) + 1e-6 * D, `${c.iso3}: perDay sum ${sum} vs D ${D}`);
  }
  assert.ok(maxDeg >= 150, `largest out-degree ${maxDeg}`);
  // Mostly-domestic airports (Buenos Aires AEP, São Paulo CGH, New York LGA) never label an international edge
  // while their country has another airport: Argentina's routes read EZE.
  const dom = new Set(zdata.airports.flatMap((a, k) => (a.domestic ? [k] : [])));
  assert.ok(dom.size >= 3);
  for (let e = 0; e < m; e++) assert.ok(!dom.has(airFromApt[e]) && !dom.has(airToApt[e]), `edge ${e} labelled with a domestic airport`);
  // Every flying country has inbound flights (Cuba, Sri Lanka, Jamaica, Madagascar were unreachable under the top-24 cut).
  for (const c of zdata.countries) if (flyer(c)) assert.ok(inbound[c.index] > 0, `${c.iso3} has no inbound flights`);
  for (const iso of ["CUB", "LKA", "JAM", "MDG", "NZL", "ISL", "FLK"]) assert.ok(inbound[byIso.get(iso).index] > 0, iso);
  // Ukraine and Palestine have no air traffic
  for (const iso of ["UKR", "PSE"]) {
    const i = byIso.get(iso).index;
    assert.equal(airFrom[i + 1] - airFrom[i], 0, `${iso} flies`);
    assert.equal(inbound[i], 0, `${iso} receives flights`);
  }
  // top5Air: the five largest partners by perDay
  for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) {
    const e = airFrom[i] + k;
    assert.equal(world.top5Air[i * 5 + k], e < airFrom[i + 1] ? airTo[e] : -1);
  }
});

test("6a. international share: national statistics where listed, else the area formula", () => {
  for (const c of zdata.countries) {
    const want = Object.prototype.hasOwnProperty.call(INTL_SHARE, c.iso3) ? INTL_SHARE[c.iso3] : undefined;
    assert.equal(c.intlShare, want, `${c.iso3}.intlShare`);
    if (!c.inhabited) continue;
    const share = want ?? 1 / (1 + Math.pow(c.areaKm2 / 1.5e6, 0.8));
    assert.ok(Math.abs(world.intlShare[c.index] - share) < 1e-12, c.iso3);
  }
  for (const [iso, v] of Object.entries(INTL_SHARE)) assert.ok(byIso.has(iso) && v > 0 && v < 1, iso);
  // The outliers the realism study found: Japan was 267k departures a day (real ~140k), Canada 36k (real ~95k).
  const D = (iso) => world.airDaily[byIso.get(iso).index];
  assert.ok(D("JPN") > 100e3 && D("JPN") < 160e3, `Japan ${D("JPN")}`);
  assert.ok(D("CAN") > 70e3 && D("CAN") < 110e3, `Canada ${D("CAN")}`);
  assert.ok(D("USA") > 300e3 && D("USA") < 380e3, `United States ${D("USA")}`);
});

test("6b. reachability: every inhabited country is reachable from Brazil over air, land and link edges", () => {
  const n = zdata.countries.length, adj = zdata.countries.map(() => []);
  for (let i = 0; i < n; i++) for (let e = world.airFrom[i]; e < world.airFrom[i + 1]; e++) adj[i].push(world.airTo[e]);
  const idx = new Map(zdata.countries.map((c) => [c.key, c.index]));
  for (const c of zdata.countries) for (const k of [...c.neighbors, ...c.links]) adj[c.index].push(idx.get(k));
  const seen = new Uint8Array(n), stack = [byIso.get("BRA").index];
  seen[stack[0]] = 1;
  while (stack.length) for (const j of adj[stack.pop()]) if (!seen[j]) { seen[j] = 1; stack.push(j); }
  const missing = zdata.countries.filter((c) => c.inhabited && !seen[c.index]).map((c) => c.iso3);
  assert.deepEqual(missing, [], `unreachable: ${missing.join(" ")}`);
});

test("6c. an explicit zdata.air edge list (old format) is still honoured", () => {
  const air = [{ from: byIso.get("BRA").index, to: byIso.get("PRT").index, perDay: 50, km: 7000, fromAirport: zdata.countries[byIso.get("BRA").index].airports[0], toAirport: zdata.countries[byIso.get("PRT").index].airports[0] }];
  const w = ZSim.createWorld({ ...zdata, air });
  assert.equal(w.airTo.length, 1);
  assert.equal(w.airPerDay[0], 50);
  ZSim.createWorld(zdata); // restore the registry used by encode/decode
});

test("6d. borders.json: populations near each border side and the closed-border list", () => {
  const raw = JSON.parse(readFileSync(resolve(root, "data/borders.json"), "utf8"));
  assert.match(raw.source, /GeoNames/);
  assert.match(raw.licence, /CC BY 4\.0/);
  const seen = new Set();
  for (const p of raw.pairs) {
    assert.ok(byIso.has(p.a) && byIso.has(p.b) && p.a < p.b, `${p.a}-${p.b}`);
    assert.ok(Number.isInteger(p.popA) && p.popA >= 0 && Number.isInteger(p.popB) && p.popB >= 0, `${p.a}-${p.b} populations`);
    assert.ok(!seen.has(`${p.a}-${p.b}`), "duplicate pair");
    seen.add(`${p.a}-${p.b}`);
    assert.ok(byIso.get(p.a).neighbors.includes(byIso.get(p.b).key), `${p.a}-${p.b} is not a land border`);
  }
  // Every land border pair of the engine is listed, including those with no town near either side (popA = popB = 0;
  // left out, the engine would fall back to its reach-based estimate and couple the emptiest borders most strongly).
  const nb = zdata.countries.reduce((s, c) => s + c.neighbors.length, 0) / 2;
  assert.equal(raw.pairs.length, nb, `${raw.pairs.length} pairs for ${nb} land borders`);
  const empty = raw.pairs.filter((p) => !p.popA && !p.popB).map((p) => `${p.a}-${p.b}`);
  assert.ok(empty.length < 60 && empty.includes("FIN-NOR") && empty.includes("CHN-KGZ"), `empty: ${empty.join(" ")}`);
  // ZDATA carries the same pairs with country keys, a < b by index
  assert.equal(zdata.borders.length, raw.pairs.length);
  for (const b of zdata.borders) assert.ok(byKey.get(b.a).index < byKey.get(b.b).index);
  const kor = byIso.get("KOR"), prk = byIso.get("PRK");
  const kp = zdata.borders.find((b) => b.a === prk.key && b.b === kor.key);
  assert.ok(kp && kp.popB > kp.popA, "Seoul lies near the DMZ: the South Korean side is the more populous");
  // About 15-20 closed or near-impassable borders, each a land border with a reason and a small multiplier (package 1
  // listed 17; realism package 2 added FIN-RUS, RUS-UKR, BLR-UKR and KHM-THA, so 21).
  assert.ok(raw.closed.length >= 12 && raw.closed.length <= 21, `${raw.closed.length} closed borders`);
  for (const c of raw.closed) {
    assert.ok(c.mult > 0 && c.mult <= 0.1, `${c.a}-${c.b} mult ${c.mult}`);
    assert.ok(typeof c.reason === "string" && c.reason.length > 10, `${c.a}-${c.b} reason`);
    assert.ok(byIso.get(c.a).neighbors.includes(byIso.get(c.b).key), `${c.a}-${c.b} is not a land border`);
  }
  const closed = new Set(zdata.closedBorders.map((c) => [zdata.countries[byKey.get(c.a).index].iso3, zdata.countries[byKey.get(c.b).index].iso3].sort().join("-")));
  assert.equal(closed.size, raw.closed.length);
  for (const id of ["KOR-PRK", "CHN-IND", "IND-PAK", "ARM-TUR", "ARM-AZE", "DZA-MAR", "ISR-LBN", "ISR-SYR", "BTN-CHN"]) assert.ok(closed.has(id), `${id} closed`);
  const dmz = zdata.closedBorders.find((c) => (c.a === prk.key && c.b === kor.key) || (c.a === kor.key && c.b === prk.key));
  assert.ok(dmz.mult <= 0.05);
});

test("6d2. data/borders.json is rebuilt exactly by tools/borders.mjs from the repo's GeoNames and Natural Earth files", async () => {
  const text = formatBorders(await buildBorders({ root }));
  assert.equal(text, readFileSync(resolve(root, "data/borders.json"), "utf8"), "run node tools/borders.mjs");
});

test("6d3. land coupling: empty borders get the floor on both sides; a border side never holds more than its country", () => {
  const K = ZSim.CONSTANTS, w = world, ix = (iso) => byIso.get(iso).index;
  const edge = (a, b) => { for (let e = w.landFrom[a]; e < w.landFrom[a + 1]; e++) if (w.landTo[e] === b) return e; return -1; };
  const floorB = w.borderScale * K.BORDER_POP_FLOOR;
  for (const [a, b] of [["FIN", "NOR"], ["CHN", "KGZ"], ["QAT", "SAU"], ["BWA", "NAM"]]) {
    const e = edge(ix(a), ix(b));
    assert.ok(e >= 0, `${a}-${b}`);
    assert.ok(Math.abs(w.landB[e] - Math.min(w.pop0[ix(a)], floorB)) < 1e-6, `${a}-${b}: B ${w.landB[e]} vs floor ${floorB}`);
  }
  const pop = (a, b) => w.pop0[ix(a)] * w.landShare[edge(ix(a), ix(b))];
  assert.ok(pop("FIN", "NOR") < pop("FIN", "RUS") && pop("CHN", "KGZ") < pop("CHN", "VNM"), "a populated border couples more strongly than an empty one");
  for (let i = 0; i < w.n; i++) for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
    if (w.landIsLink[e]) continue;
    assert.ok(w.landB[e] <= w.pop0[i] + 1e-6 && w.landShare[e] <= 1 + 1e-12, `${zdata.countries[i].iso3} edge ${e}: B ${w.landB[e]}`);
  }
});

test("6e. monthly climate: 12 population-weighted monthly means per inhabited country",
  { skip: !existsSync(resolve(root, "data/climate.json")) && "data/climate.json is not built yet" }, () => {
  for (const c of zdata.countries) {
    if (!c.inhabited) continue;
    assert.ok(Array.isArray(c.tMonthly) && c.tMonthly.length === 12, `${c.iso3} tMonthly`);
    for (const t of c.tMonthly) assert.ok(Number.isFinite(t) && t > -45 && t < 42, `${c.iso3} ${t}`);
  }
  const annual = (iso) => byIso.get(iso).tMonthly.reduce((s, t) => s + t, 0) / 12;
  assert.ok(annual("RUS") > 0, `Russia ${annual("RUS")}`);
  assert.ok(annual("CAN") > 0, `Canada ${annual("CAN")}`);
  const jan = (iso) => byIso.get(iso).tMonthly[0], jul = (iso) => byIso.get(iso).tMonthly[6];
  assert.ok(jan("RUS") < jul("RUS") && jan("AUS") > jul("AUS"), "seasons flip across the equator");
});

test("7. overseas-territory borders: France no longer borders Brazil or Suriname; genuine borders stay", () => {
  const iso = (i) => zdata.countries[i].iso3;
  const nbr = (a, b) => byIso.get(a).neighbors.includes(byIso.get(b).key);
  const off = offMainBorders(topo);
  const ids = off.map((b) => `${iso(b.side)}-${iso(b.other)}`);
  // French Guiana is part of France's 110m feature, about 6,500 km from metropolitan France.
  for (const id of ["FRA-BRA", "FRA-SUR"]) {
    const b = off.find((x) => `${iso(x.side)}-${iso(x.other)}` === id);
    assert.ok(b, `${id} detected`);
    assert.ok(b.km > 6000, `${id} ${b.km} km`);
  }
  for (const [a, b] of [["FRA", "BRA"], ["FRA", "SUR"]]) {
    assert.ok(!nbr(a, b) && !nbr(b, a), `${a}-${b} still neighbours`);
    assert.ok(!byIso.get(a).links.includes(byIso.get(b).key), `${a}-${b} became a link`);
  }
  // France keeps its European borders; Brazil and Suriname keep theirs.
  for (const b of ["ESP", "BEL", "DEU", "ITA", "CHE", "LUX"]) assert.ok(nbr("FRA", b), `FRA-${b}`);
  assert.ok(nbr("BRA", "SUR") && nbr("SUR", "GUY"));
  // Every flagged pair is dropped exactly when it is far and not allow-listed; the rest are kept.
  let dropped = 0;
  for (const b of off) {
    const A = zdata.countries[b.side], B = zdata.countries[b.other];
    if (!A.inhabited || !B.inhabited) continue;
    const id = [A.iso3, B.iso3].sort().join("-");
    const drop = b.km > OVERSEAS_KM && !BORDER_ALLOW.has(id);
    assert.equal(A.neighbors.includes(B.key), !drop, `${A.iso3}-${B.iso3} (${b.km} km)`);
    assert.equal(B.neighbors.includes(A.key), !drop, `${B.iso3}-${A.iso3} (${b.km} km)`);
    if (drop) dropped++;
  }
  assert.equal(dropped, 2, `dropped ${ids.join(", ")}`);
  // Genuine borders on a minor polygon stay: Alaska and the 49th parallel, Kaliningrad, Northern Ireland,
  // East Thrace, Cabinda, Papua and West Timor.
  for (const [a, b] of [["USA", "CAN"], ["RUS", "POL"], ["RUS", "LTU"], ["GBR", "IRL"], ["TUR", "GRC"], ["TUR", "BGR"],
    ["AGO", "COG"], ["IDN", "PNG"], ["IDN", "TLS"], ["MYS", "THA"]]) assert.ok(nbr(a, b) && nbr(b, a), `${a}-${b} kept`);
  assert.ok(!ids.includes("USA-CAN"), "USA-CAN shares the main polygon too, so it is never flagged");
  for (const id of BORDER_ALLOW) assert.match(id, /^[A-Z]{3}-[A-Z]{3}$/);
});

test("8. articles: every country has a boolean `the`, set for the documented names only", () => {
  for (const c of zdata.countries) assert.equal(typeof c.the, "boolean", `${c.key}.the`);
  const withThe = zdata.countries.filter((c) => c.the).map((c) => c.iso3).sort();
  // MDV and MHL (the Maldives, the Marshall Islands) are point countries: listed once the package-3 rows exist
  assert.deepEqual(withThe, [...THE_ISO3].filter((iso) => byIso.has(iso)).sort());
  assert.ok(THE_ISO3.includes("MDV") && THE_ISO3.includes("MHL"));
  const names = zdata.countries.filter((c) => c.the).map((c) => c.name);
  for (const n of ["United States", "United Kingdom", "Netherlands", "Philippines", "Central African Republic",
    "Democratic Republic of the Congo", "Republic of the Congo", "Dominican Republic", "Bahamas", "Gambia",
    "Solomon Islands", "United Arab Emirates", "Falkland Islands"]) assert.ok(names.includes(n), n);
  for (const iso of ["CZE", "CIV", "ESH", "CYN", "SDN", "UKR", "BRA", "FRA"]) assert.equal(byIso.get(iso).the, false, iso);
  // Plural or "Republic"/"United"/"Islands" names are the usual suspects: each one is on the list.
  for (const c of zdata.countries) {
    if (/^(United |Republic |Democratic |Central African |Dominican )|(Islands|Lands)$|^(Netherlands|Philippines|Bahamas|Gambia)$/.test(c.name))
      assert.ok(c.the, `${c.name} should take "the"`);
  }
});

// ------------------------------------------------------------------ realism package 2 (SPEC §10.4.3, §10.10)
// A copy of the repo's data files in a temp root, with data/borders.json replaced by `borders` (an object).
function withBorders(borders, fn) {
  const dir = mkdtempSync(join(tmpdir(), "zed-zdata-"));
  try {
    mkdirSync(join(dir, "data"));
    for (const f of ["countries-110m.json", "countries.json", "airports.json", "climate.json"])
      if (existsSync(resolve(root, "data", f))) copyFileSync(resolve(root, "data", f), join(dir, "data", f));
    writeFileSync(join(dir, "data/borders.json"), JSON.stringify(borders));
    return fn(dir);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const rawBorders = JSON.parse(readFileSync(resolve(root, "data/borders.json"), "utf8"));
const P2_FIELDS = ["cls", "lenKm", "terrain", "vol"];
const hasP2 = rawBorders.pairs.some((p) => p.cls != null);

test("P2. ZDATA v3 borders: class, length, terrain and volume copied from data/borders.json when present",
  { skip: !hasP2 && "data/borders.json carries no package-2 fields yet (Builder B)" }, () => {
  const iso = (k) => byKey.get(k).iso3;
  const vols = [];
  for (const b of zdata.borders) {
    const id = [iso(b.a), iso(b.b)].sort().join("-");
    assert.ok(BORDER_CLASSES.includes(b.cls), `${id} cls ${b.cls}`);
    assert.ok(Number.isInteger(b.lenKm) && b.lenKm > 0, `${id} lenKm ${b.lenKm}`);
    assert.ok(b.terrain >= 0.2 && b.terrain <= 1, `${id} terrain ${b.terrain}`);
    for (const f of ["elev80", "bloc", "volSrc"]) assert.ok(!(f in b), `${id}: ${f} stays in data/borders.json`);
    if (b.vol != null) vols.push(id);
    const src = rawBorders.pairs.find((p) => [p.a, p.b].sort().join("-") === id);
    for (const f of P2_FIELDS) assert.equal(b[f], src[f], `${id}.${f}`);
  }
  assert.deepEqual(vols.sort(), ["CAN-USA", "MEX-USA"]);
  // the closed class is exactly the closed list
  const closedCls = new Set(zdata.borders.filter((b) => b.cls === "closed").map((b) => `${b.a}|${b.b}`));
  assert.deepEqual([...closedCls].sort(), zdata.closedBorders.map((c) => `${c.a}|${c.b}`).sort());
  assert.equal(zdata.closedBorders.length, 21);
});

test("P2. ZDATA v3 without the new border fields: still builds, the fields are absent, the engine falls back", () => {
  const strip = { ...rawBorders, pairs: rawBorders.pairs.map(({ a, b, popA, popB }) => ({ a, b, popA, popB })) };
  const z = withBorders(strip, (dir) => buildZData({ root: dir, quiet: true }));
  return z.then((zd) => {
    assert.equal(zd.version, 5);
    assert.equal(zd.borders.length, zdata.borders.length);
    for (const b of zd.borders) for (const f of P2_FIELDS) assert.ok(!(f in b), `${b.a}-${b.b} has ${f}`);
    assert.deepEqual(zd.closedBorders, zdata.closedBorders);
    const w = ZSim.createWorld(zd);
    for (let e = 0; e < w.landTo.length; e++) {
      assert.equal(w.landShareE[e], w.landShare[e] * w.landMult[e]);
      assert.equal(w.landShareZ[e], w.landShare[e] * w.landMult[e]);
    }
    assert.equal(w.proxyK, 1); assert.equal(w.zLenNorm, 1);
    ZSim.createWorld(zdata); // restore the registry used by encode/decode
  });
});

test("P2. the closed-class check throws on a mismatched fixture", async () => {
  const B = [{ a: "1", b: "2", cls: "closed" }, { a: "1", b: "3", cls: "normal" }];
  assert.doesNotThrow(() => checkClosedClass(B, [{ a: "1", b: "2", mult: 0.05 }]));
  assert.throws(() => checkClosedClass(B, [{ a: "1", b: "3", mult: 0.05 }]), /closed-class pairs and the closed list differ/);
  assert.throws(() => checkClosedClass(B, []), /class only: 1\|2/);
  assert.throws(() => checkClosedClass([{ a: "1", b: "2", cls: "normal" }], [{ a: "1", b: "2", mult: 0.05 }]), /list only: 1\|2/);
  assert.doesNotThrow(() => checkClosedClass([{ a: "1", b: "2" }], [{ a: "1", b: "2", mult: 0.05 }]), "no class anywhere: no check");
  // through the builder: a closed-list pair labelled normal
  const closed0 = rawBorders.closed[0];
  const pairs = rawBorders.pairs.map((p) => ({ ...p, cls: p.a === closed0.a && p.b === closed0.b ? "normal" : (p.cls || "normal") }));
  await assert.rejects(withBorders({ ...rawBorders, pairs }, (dir) => buildZData({ root: dir, quiet: true })), /closed-class pairs and the closed list differ/);
  // an unknown class is refused
  const bad = rawBorders.pairs.map((p, j) => (j === 0 ? { ...p, cls: "porous" } : p));
  await assert.rejects(withBorders({ ...rawBorders, pairs: bad }, (dir) => buildZData({ root: dir, quiet: true })), /cls porous/);
});

// ------------------------------------------------------------------ realism package 3 (SPEC §11.5.7, §11.4.1, §11.11 P3-9)
test("P3-9a. ZDATA v4 on a fixture: point countries merged after the geometries, symmetric neighbours and links, sea rows", async () => {
  const fx = await buildP3Fixture(root);
  const base = await buildP3Fixture(root, { points: false, sea: false });
  assert.equal(fx.version, 5);
  assert.equal(fx.topo.objects.countries.geometries.length, 177, "the topo is unchanged");
  const pts = fx.countries.slice(177);
  assert.deepEqual(pts.map((c) => c.iso3), ["HKG", "MLT", "MCO", "SGP"], "key order: 344, 470, 492, 702");
  assert.deepEqual(fx.countries.slice(0, 177).map((c) => c.key), base.countries.map((c) => c.key));
  const by = new Map(fx.countries.map((c) => [c.iso3, c]));
  for (const c of pts) {
    const src = FIXTURE_POINTS.find((p) => p.iso3 === c.iso3);
    assert.equal(c.point, true); assert.equal(c.inhabited, true); assert.equal(c.shortName, c.name);
    assert.deepEqual(c.centroid, [Math.round(src.capital.lon * 1000) / 1000, Math.round(src.capital.lat * 1000) / 1000]);
    for (const f of ["src", "landBorders"]) assert.ok(!(f in c), f);
    for (const f of ["pop", "govIndex", "healthIndex", "milIndex", "airPaxM"]) assert.equal(c[f], src[f], `${c.iso3}.${f}`);
  }
  // neighbours: a point country's landBorders, symmetrised and sorted by index; links from extraLinks
  assert.deepEqual(by.get("HKG").neighbors, [by.get("CHN").key]);
  assert.ok(by.get("CHN").neighbors.includes("344") && by.get("CHN").neighbors.at(-1) === "344");
  assert.deepEqual(by.get("MCO").neighbors, ["250"]);
  assert.ok(by.get("FRA").neighbors.includes("492"));
  assert.deepEqual(by.get("SGP").links, ["458"]); assert.ok(by.get("MYS").links.includes("702"));
  assert.deepEqual(by.get("MLT").neighbors, []); assert.deepEqual(by.get("MLT").links, []);
  for (const c of fx.countries) for (const f of ["neighbors", "links"]) {
    const idx = c[f].map((k) => fx.countries.find((o) => o.key === k).index);
    assert.deepEqual(idx, [...idx].sort((a, b) => a - b), `${c.iso3}.${f} sorted`);
    for (const k of c[f]) assert.ok(fx.countries.find((o) => o.key === k)[f].includes(c.key), `${c.iso3}.${f} -> ${k} symmetric`);
  }
  // airports re-keyed to the point countries
  const apt = (iata) => fx.airports.find((a) => a.iata === iata);
  assert.equal(fx.countries[apt("SIN").country].iso3, "SGP");
  assert.equal(fx.countries[apt("HKG").country].iso3, "HKG");
  assert.equal(fx.countries[apt("MLA").country].iso3, "MLT");
  assert.deepEqual(by.get("MCO").airports, [], "Monaco has no airport (and no virtual one: airPaxM 0)");
  // the point border pairs pass through like any land pair
  assert.ok(fx.borders.some((b) => b.a === by.get("CHN").key && b.b === "344" && b.cls === "normal" && b.lenKm === 33));
  // sea rows: country keys, a before b by index, sorted; vol and ports swap when the index order differs from iso3
  assert.deepEqual(fx.sea.map((r) => [fx.countries.find((c) => c.key === r.a).iso3, fx.countries.find((c) => c.key === r.b).iso3]),
    [["USA", "CUB"], ["IDN", "SGP"], ["IND", "LKA"], ["ITA", "MLT"]]);
  const cu = fx.sea[0];
  assert.deepEqual({ kind: cu.kind, vol: cu.vol, portA: cu.portA, portB: cu.portB }, { kind: "boat", vol: [0, 3], portA: [-81.8, 24.56], portB: [-82.36, 23.14] });
  assert.deepEqual(fx.sea[1].vol, [null, null]); assert.deepEqual(fx.sea[2].vol, [20, 20]); assert.deepEqual(fx.sea[3].vol, [480, 480]);
  for (const r of fx.sea) {
    assert.ok(fx.countries.find((c) => c.key === r.a).index < fx.countries.find((c) => c.key === r.b).index);
    assert.deepEqual(Object.keys(r), ["a", "b", "kind", "name", "vol", "portA", "portB"]);
  }
  // unchanged polygon couplings: every land and link edge between the 175 mapped countries, and the normalisers
  const w = ZSim.createWorld(fx), w0 = ZSim.createWorld(base);
  ZSim.createWorld(zdata);
  assert.equal(w.borderScale, w0.borderScale); assert.equal(w.proxyK, w0.proxyK); assert.equal(w.zLenNorm, w0.zLenNorm);
  let n = 0;
  for (let i = 0; i < 177; i++) for (let e0 = w0.landFrom[i]; e0 < w0.landFrom[i + 1]; e0++) {
    const j = w0.landTo[e0];
    let e = -1;
    for (let f = w.landFrom[i]; f < w.landFrom[i + 1]; f++) if (w.landTo[f] === j) e = f;
    for (const f of ["landIsLink", "landShare", "landMult", "landB", "landShareE", "landShareZ", "landClass"]) assert.equal(w[f][e], w0[f][e0], `${i}-${j} ${f}`);
    n++;
  }
  assert.equal(n, w0.landTo.length);
  // zdataHash: sha256 hex of the ZDATA without builtAt
  assert.match(zdataHash(fx), /^[0-9a-f]{64}$/);
  assert.equal(zdataHash(fx), zdataHash({ ...fx, builtAt: "x" }));
  assert.notEqual(zdataHash(fx), zdataHash(base));
});

test("P3-9a. ZDATA v4 refuses bad point rows and bad sea routes", async () => {
  const fails = (edit, re) => assert.rejects(buildP3Fixture(root, { edit }), re);
  await fails((f) => { f.countries.find((c) => c.iso3 === "FRA").point = true; }, /marked point but has a geometry/);
  await fails((f) => { f.countries.find((c) => c.iso3 === "MCO").landBorders = ["999"]; }, /borders unknown country 999/);
  await fails((f) => { f.countries.find((c) => c.iso3 === "MCO").landBorders = ["010"]; }, /two inhabited countries/);
  await fails((f) => { f.countries.find((c) => c.iso3 === "SGP").capital = null; }, /capital/);
  await fails((f) => { f.sea.routes.push({ a: "BRA", b: "PRY", kind: "boat", name: "x", vol: { BRA: 5 } }); }, /land neighbours without alsoLand/);
  await fails((f) => { f.sea.routes.push({ a: "ESP", b: "MAR", kind: "ferry", name: "x", vol: { ESP: null, MAR: null } }); }, /duplicates a fixed link/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "BRA", kind: "raft", name: "x", vol: { AGO: 5 } }); }, /kind raft/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "BRA", kind: "boat", name: "x", vol: { NGA: 5 } }); }, /volume for NGA/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "BRA", kind: "boat", name: "x", vol: { AGO: -1 } }); }, /volume -1/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "BRA", kind: "ferry", name: "x", vol: { AGO: 5 } }); }, /ferry without both directions/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "BRA", kind: "boat", name: "x", vol: {} }); }, /no documented direction/);
  await fails((f) => { f.sea.routes.push({ ...f.sea.routes[0] }); }, /listed twice/);
  await fails((f) => { f.sea.routes.push({ a: "AGO", b: "XXX", kind: "boat", name: "x", vol: { AGO: 1 } }); }, /unknown country/);
  // alsoLand allows a separate sea corridor between land neighbours
  const ok = await buildP3Fixture(root, { edit: (f) => { f.sea.routes.push({ a: "GRC", b: "TUR", kind: "ferry", name: "Aegean", vol: { GRC: null, TUR: null }, alsoLand: true }); } });
  assert.ok(ok.sea.some((r) => r.name === "Aegean" && !("alsoLand" in r)));
  // without data/sea.json: no routes
  const none = await buildP3Fixture(root, { sea: false });
  assert.deepEqual(none.sea, []);
  assert.deepEqual(SEA_KINDS, ["ferry", "boat"]);
});

const rawSea = existsSync(resolve(root, "data/sea.json")) ? JSON.parse(readFileSync(resolve(root, "data/sea.json"), "utf8")) : null;
test("P3-9b. the shipped data: 27 point countries, 41 sea routes, 319 border pairs",
  { skip: !(NPT > 0 && rawSea) && "the package-3 data (point countries, data/sea.json) have not landed yet (Builder D)" }, () => {
  assert.equal(NPT, 27);
  assert.deepEqual(zdata.countries.slice(177).map((c) => c.iso3),
    ["AND", "ATG", "BHR", "BRB", "CPV", "COM", "DMA", "KIR", "GRD", "HKG", "LIE", "MAC", "MDV", "MLT", "MUS", "MCO", "FSM", "MHL", "KNA", "LCA", "VCT", "SMR", "STP", "SYC", "SGP", "TON", "WSM"]);
  assert.equal(zdata.sea.length, 41);
  assert.equal(zdata.sea.filter((r) => r.kind === "ferry").length, 25);
  assert.equal(zdata.sea.filter((r) => r.kind === "boat").length, 16);
  assert.equal(zdata.sea.filter((r) => r.vol[0] === 0 || r.vol[1] === 0).length, 12);
  assert.equal(zdata.borders.length, 319);
  const open = zdata.borders.filter((b) => b.cls === "open").length;
  assert.equal(open, 53);
  const cls = [0, 0, 0, 0];
  for (let e = 0; e < world.landTo.length; e++) if (!world.landIsLink[e]) cls[world.landClass[e]]++;
  assert.deepEqual(cls.slice(1), [106, 34, 42], "open, restricted, closed directed edges");
  // the polygon land pairs are those of package 2
  const z4 = JSON.parse(readFileSync(resolve(root, "tools/baseline-v4/zdata.json"), "utf8"));
  const pairs = new Set(z4.borders.map((b) => `${b.a}|${b.b}`));
  for (const b of zdata.borders) if (!byKey.get(b.a).point && !byKey.get(b.b).point) assert.ok(pairs.has(`${b.a}|${b.b}`), `${b.a}-${b.b}`);
});

// ------------------------------------------------------------------ package 4 (SPEC §12.15, §12.10 P4-10)
// The fixture P4-9a: hand-made regions for Brazil (3) and India (2) in the data/regions.json schema.
const { buildP4Fixture } = await import("./p4-fixture.mjs");
const captured = async (fn) => {
  const warn = console.warn, log = console.log, lines = [];
  console.warn = (m) => lines.push(String(m)); console.log = (m) => lines.push(String(m));
  try { return { value: await fn(), lines }; } finally { console.warn = warn; console.log = log; }
};
test("P4-10. ZDATA v5: regions in engine order with resolved airport, sea, neighbour and link references; zdataHash", async () => {
  const fx = await buildP4Fixture(root);
  const none = await buildP4Fixture(root, { regions: null });
  assert.equal(fx.version, 5);
  assert.deepEqual(Object.keys(fx), ["version", "topo", "countries", "airports", "borders", "closedBorders", "sea", "regions", "builtAt"]);
  assert.deepEqual(none.regions, { version: 1, rows: [], adj: [], borders: [], links: [], sea: [] }, "no data/regions.json: an empty block");
  const { builtAt: b1, regions: r1, ...rest1 } = fx, { builtAt: b2, regions: r2, ...rest2 } = none;
  void b1; void b2; void r2;
  assert.deepEqual(rest1, rest2, "the block changes no other field");
  assert.notEqual(zdataHash(fx), zdataHash(none), "zdataHash changes with the block");
  const R = r1, idx = new Map(fx.countries.map((c, i) => [c.key, i]));
  assert.deepEqual(R.rows.map((x) => x[1]), ["BRA-F1", "BRA-F2", "BRA-F3", "IND-F1", "IND-F2"], "country index, then people descending");
  for (let r = 1; r < R.rows.length; r++) {
    const a = R.rows[r - 1], b = R.rows[r];
    assert.ok(idx.get(a[0]) < idx.get(b[0]) || (a[0] === b[0] && a[3] >= b[3]));
  }
  for (const [key, id, name, pop, area, urban, lon, lat, cap, apts, tm] of R.rows) {
    assert.ok(typeof id === "string" && typeof name === "string" && Number.isInteger(pop) && area > 0 && urban >= 0 && Number.isFinite(lon) && Number.isFinite(lat));
    assert.ok(cap === 0 || cap === 1); assert.equal(tm.length, 12);
    for (const a of apts) { assert.equal(fx.airports[a].country, idx.get(key), `${id} airport ${a}`); assert.ok(!fx.airports[a].virtual); }
  }
  assert.deepEqual(R.rows[0][9].map((a) => fx.airports[a].iata).sort(), ["CGH", "CNF", "GIG", "GRU", "VCP"]);
  for (const [ra, rb, km, bA, bB, kind] of R.adj) { assert.ok(ra < rb && R.rows[ra][0] === R.rows[rb][0] && km > 0 && bA >= 0 && bB >= 0 && (kind === 0 || kind === 1)); }
  assert.deepEqual(R.adj[0], [0, 1, 980, 9000000, 7000000, 0]);
  for (const [r, nk, f] of R.borders) assert.ok(fx.countries[idx.get(R.rows[r][0])].neighbors.includes(nk) && f > 0);
  for (const [r, s] of R.sea) { const x = fx.sea[s]; assert.ok(x.a === R.rows[r][0] || x.b === R.rows[r][0]); }
  assert.deepEqual(R.sea.map(([r, s]) => [R.rows[r][1], fx.countries[idx.get(fx.sea[s].a)].iso3, fx.countries[idx.get(fx.sea[s].b)].iso3].join(" ")), ["IND-F2 IND LKA"]);
  const w = ZSim.createWorld(fx);
  assert.equal(w.nR, 5); assert.equal(w.splitCount, 2);
  ZSim.createWorld(zdata);
});

test("P4-10. ZDATA v5 drops unknown references with a warning, and a split country left with one region whole", async () => {
  const { value: z, lines } = await captured(() => buildP4Fixture(root, { quiet: false, edit: (r) => {
    r.regions.push({ ...r.regions[0], id: "XXX-1", iso3: "XXX" });
    r.regions[0].airports.push("ZZZ");
    r.regions[1].ports.push("BRA-ZZZ");
    r.borders.push(["BRA-F1", "FRA", 1]);
    r.adj.push(["BRA-F1", "NOPE-1", 10, 10, 1, 1, 0]);
    r.links.push(["BRA-F2", "ARG"]);
    r.regions = r.regions.filter((x) => x.id !== "IND-F2");
  } }));
  const want = [/region XXX-1 names an unknown country XXX; dropped/, /lists airport ZZZ, which BRA does not have; dropped/,
    /lists sea route BRA-ZZZ, unknown for BRA; dropped/, /border row BRA-F1-FRA: FRA is not a land neighbour of BRA here; dropped/,
    /adjacency BRA-F1-NOPE-1 names a region not kept; dropped/, /link row BRA-F2-ARG: ARG is not a link partner of BRA here; dropped/,
    /IND has 1 region left; dropped whole/];
  for (const re of want) assert.ok(lines.some((l) => re.test(l)), String(re));
  assert.deepEqual(z.regions.rows.map((x) => x[1]), ["BRA-F1", "BRA-F2", "BRA-F3"]);
  assert.ok(z.regions.borders.every(([r]) => r < 3) && z.regions.adj.length === 3 && z.regions.sea.length === 0 && z.regions.links.length === 0);
  assert.ok(!z.regions.rows[0][9].some((a) => z.airports[a].iata === "ZZZ"));
  assert.equal(ZSim.createWorld(z).splitCount, 1);
  ZSim.createWorld(zdata);
});

const hasRegions = existsSync(resolve(root, "data/regions.json"));
test("P4-10. the shipped data/regions.json: every reference resolves; every v4 field equals tools/baseline-v5/zdata.json",
  { skip: !hasRegions && "data/regions.json has not landed (Builder R)" }, async () => {
  const R = JSON.parse(readFileSync(resolve(root, "data/regions.json"), "utf8"));
  const { lines } = await captured(() => buildZData({ root }));
  assert.deepEqual(lines.filter((l) => /^zdata: .*(region|adjacency|border row|link row).*dropped/.test(l)), [], "nothing dropped");
  assert.equal(zdata.regions.rows.length, R.regions.length);
  assert.equal(zdata.regions.adj.length, R.adj.length);
  assert.equal(zdata.regions.borders.length, R.borders.length);
  assert.equal(zdata.regions.links.length, R.links.length);
  assert.equal(zdata.regions.sea.length, R.regions.reduce((a, x) => a + x.ports.length, 0));
  assert.equal(zdata.regions.rows.reduce((a, x) => a + x[9].length, 0), R.regions.reduce((a, x) => a + x.airports.length, 0));
  assert.equal(new Set(zdata.regions.rows.map((x) => x[0])).size, 37);
  const z5 = JSON.parse(readFileSync(resolve(root, "tools/baseline-v5/zdata.json"), "utf8"));
  const { builtAt, regions, version, ...v4 } = zdata, { builtAt: bt5, version: v5, ...old } = z5;
  void builtAt; void regions; void bt5;
  assert.equal(version, 5); assert.equal(v5, 4);
  assert.deepEqual(JSON.parse(JSON.stringify(v4)), old, "package 4 changes no national field of ZDATA");
  const bytes = JSON.stringify(zdata.regions).length;
  console.log(`# P4-10 ZDATA regions block ${bytes} bytes; ZDATA ${JSON.stringify(zdata).length} bytes`);
});
