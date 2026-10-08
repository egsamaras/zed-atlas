// SPEC §7: tools/zdata.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, mkdtempSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve, join } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
import { buildZData, offMainBorders, OVERSEAS_KM, BORDER_ALLOW, THE_ISO3, INTL_SHARE, BORDER_CLASSES, checkClosedClass } from "../tools/zdata.mjs";
import { buildBorders, formatBorders } from "../tools/borders.mjs";

const ZSim = createRequire(import.meta.url)("../src/sim.js");

const root = resolve(fileURLToPath(import.meta.url), "../..");
const zdata = await buildZData({ root, quiet: true });
const topo = JSON.parse(readFileSync(resolve(root, "data/countries-110m.json"), "utf8"));
const geoms = topo.objects.countries.geometries;
const keyOf = (g) => (g.id != null ? String(g.id) : g.properties.name);
const byKey = new Map(zdata.countries.map((c) => [c.key, c]));
const byIso = new Map(zdata.countries.map((c) => [c.iso3, c]));

const world = ZSim.createWorld(zdata);

test("shape: version, topo, builtAt, JSON-serialisable; no air block (the engine builds the network)", () => {
  assert.equal(zdata.version, 3);
  assert.ok(!("air" in zdata), "ZDATA.air is gone: createWorld builds the air network");
  assert.ok(Array.isArray(zdata.borders) && Array.isArray(zdata.closedBorders));
  const bytes = JSON.stringify(zdata).length;
  assert.ok(bytes < 400e3, `ZDATA ${bytes} bytes`);
  assert.ok(zdata.topo && zdata.topo.objects && zdata.topo.objects.countries);
  assert.ok(!Number.isNaN(Date.parse(zdata.builtAt)));
  const round = JSON.parse(JSON.stringify(zdata));
  assert.equal(round.countries.length, zdata.countries.length);
});

test("1. geometry order is kept: 177 countries, countries[i].key === key of geometry i", () => {
  assert.equal(zdata.countries.length, 177);
  assert.equal(geoms.length, 177);
  zdata.countries.forEach((c, i) => {
    assert.equal(c.key, keyOf(geoms[i]), `country ${i}`);
    assert.equal(c.index, i);
    assert.equal(c.shortName, geoms[i].properties.name);
  });
});

test("2. 175 countries are inhabited (Antarctica and Fr. S. Antarctic Lands are not)", () => {
  assert.equal(zdata.countries.filter((c) => c.inhabited).length, 175);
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
  assert.deepEqual(withThe, [...THE_ISO3].sort());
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
    assert.equal(zd.version, 3);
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
