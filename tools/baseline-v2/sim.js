/* Zed Atlas simulation engine (SPEC §2, §3). UMD, no DOM, no d3, no Math.random.
 *
 * Calibration (SPEC §2.12): NO constants were tuned; CONSTANTS are the SPEC values. On the §7 set
 * (seeds 1-6 x patient zeros 076/356/566/276/392; reproduce with `node tools/calibrate.mjs`), after the
 * review fixes (reverse air edges, CLEARED hysteresis, govDown, beta-aware sub-steps) and the overseas-border
 * cut (France no longer borders Brazil and Suriname through French Guiana, SPEC §4.1):
 *   Shambler  fell 0%   contained 20% survived 80%  median humans left (non-contained) 0.77, reached 163
 *   Sprinter  fell 97%  contained 3%  survived 0%   median fall day 112, humans left 0.21
 *   Lurker    fell 0%   contained 3%  survived 97%  median reached 169, humans left 0.55
 *   Revenant  fell 97%  contained 3%  survived 0%   median fall day 592, humans left 0.30
 * (Before the border cut: Shambler 0.77 / reached 162.5, Sprinter day 110 / 0.22, Lurker 168, Revenant 93% / day 583.5.
 *  Before the review fixes: Shambler 0.79 / reached 156, Sprinter day 116 / 0.24, Lurker 162 / 0.57, Revenant 90% / day 615 / 0.32.)
 * DEMO: seed 483, startDay 20 (tools/pick-demo.mjs; 448 of seeds 1-500 meet §3.1 and 412 the preferences). It was 218,
 * whose first European case was France "across the Brazil border" (French Guiana) and which no longer qualifies.
 * The first frame of 483: 14 countries reached in 3 regions, 7 detected, air arrivals in the United States, the
 * United Kingdom, Canada and Japan (3 continents outside South America), 5 arcs; the world falls on day 115.
 *
 * Small, documented interpretations of the SPEC:
 *  - Discrete S leavers are capped at floor(S) (not S) so integer compartments stay integral.
 *  - Integer travel draws cap at floor(E1-taken)+floor(E2-taken) (identical to floor(E1+E2)-taken
 *    for discrete sources) so a continuous source can never be overdrawn by a fraction.
 *  - Entering LOCKDOWN (or rebuilding into it) sets borderAt = day even when a later closure was
 *    already scheduled (the earlier date wins).
 *  - airClosed events are not emitted for countries that have no air routes, nor while the government is down.
 *  - history.newBites = S->E1 infections; history.newDeaths = S->C + E->X + E2->Z (SPEC §3.3).
 *  - The crossover event fires when zombies + dead (C+X) exceed living humans.
 *  - Country names in event text come from nameOf: "the United States" mid-sentence, "The United States ..." at the
 *    start, and the bare name as a modifier ("across the United States border").
 *  - govDown (SPEC §2.6) is captured at the moment of the fall: a country that rebuilt and later fell
 *    without collapsing again keeps its government.
 */
(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZSim=api;})(typeof self!=='undefined'?self:this,function(){'use strict';

// ---------------------------------------------------------------- PRNG (SPEC §2.11, copied exactly)
function mulberry32(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}

// Stateful form of mulberry32: the state of stream i lives in rs[i] (Uint32Array) so clone() can copy it.
function rnd(rs, i) {
  let s = rs[i] | 0;
  s = s + 0x6D2B79F5 | 0;
  rs[i] = s;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function normal(rs, i) {
  const u1 = rnd(rs, i) || 1e-12, u2 = rnd(rs, i);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
function poisson(rs, i, lam) {
  if (!(lam > 0)) return 0;
  if (lam < 30) {
    const L = Math.exp(-lam);
    let k = 0, p = 1;
    do { k++; p *= rnd(rs, i); } while (p > L);
    return k - 1;
  }
  return Math.max(0, Math.round(lam + Math.sqrt(lam) * normal(rs, i)));
}
function binom(rs, i, nn, p) {
  if (nn <= 0 || !(p > 0)) return 0;
  if (p >= 1) return nn;
  if (nn < 64) {
    let k = 0;
    for (let t = 0; t < nn; t++) if (rnd(rs, i) < p) k++;
    return k;
  }
  const m = nn * p;
  const v = Math.round(m + Math.sqrt(m * (1 - p)) * normal(rs, i));
  return v < 0 ? 0 : (v > nn ? nn : v);
}

// ---------------------------------------------------------------- static tables
const STATUS = Object.freeze({CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7});
const STATUS_LABEL = Object.freeze(["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]);
const FLAG = Object.freeze({AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8});
const VIA = Object.freeze(["none","origin","air","land","link"]);
const CLEAN = 0, HIDDEN = 1, DETECTED = 2, LOCKDOWN = 3, COLLAPSED = 4, FALLEN = 5, CLEARED = 6, UNINHABITED = 7;
const AIR_CLOSED = 1, BORDER_CLOSED = 2, AIR_FORCED = 4, BORDER_FORCED = 8;

const CONSTANTS = Object.freeze({
  ALPHA0: 0.30, H_PERM: 0.60, OMEGA0: 0.15, KAPPA_MAX: 0.50, SIGMA_MAX: 0.12, CAP_COEF: 2e-5,
  THETA0: 0.01, PREP_DAYS: 20, PREP_WEIGHT: 0.6, GLOBAL_ALERT_DELAY: 2,
  LAND_E: 2e-3, LAND_Z: 4e-3, LINK_Z_MULT: 0.25, REFUGEE_MULT: 3,
  LOCK_Z: 1e-5, REBUILD_Z: 1e-3, REBUILD_DAYS: 30, DISC_ENTER: 30, DISC_EXIT: 100,
  FALL_FRAC: 0.01, WORLD_FELL_HUMANS: 0.10, WORLD_FELL_COUNTRIES: 0.5,
  SCREEN_MEASURED: 0.35, SCREEN_AGGRESSIVE: 0.6, FLIGHTS_PER_DAY_CAP: 80, CLEAR_DAYS: 14
});
// Largest contact factor times collapse panic (c_i <= 1.8, x1.15): bounds the per-day attack rate in the sub-step rule.
const C_MAX = 1.8 * 1.15;
const K = CONSTANTS;

function seq(a, b, step, dec) {
  const out = [], n = Math.round((b - a) / step);
  for (let k = 0; k <= n; k++) out.push(+(a + k * step).toFixed(dec));
  return out;
}
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTH_START = [0,31,59,90,120,151,181,212,243,273,304,334,365];
const POLICY_LABELS = ["Lax","Measured","Aggressive","Fortress"];

function meta(key, label, group, advanced, unit, steps, decimals, help, labels) {
  const m = {key, label, group, advanced, unit, steps: Object.freeze(steps.slice()), decimals, help};
  if (labels) m.labels = Object.freeze(labels.slice());
  return Object.freeze(m);
}
const PARAM_META = Object.freeze([
  meta("beta0","Infectivity","strain",false,"bites per zombie per day",seq(0.2,1.5,0.05,2),2,"How many successful attacks a zombie makes per day in a crowd of humans."),
  meta("incubDays","Incubation","strain",false,"days",[0.05,0.1,0.25,0.5,0.75,1,1.5,2,3,4,5,6,7,8,10,12,14],2,"Average time from bite to turning. Longer means bitten people travel further."),
  meta("toughness","Toughness","strain",false,"×",seq(0.5,2.0,0.1,1),1,"How hard a zombie is to put down. Divides human fighting power."),
  meta("halfLife","Rot half-life","strain",false,"days",[14,21,30,45,60,90,120,150,200,250,300,365],0,"How long a zombie lasts at 15 °C. Heat rots them faster and frost preserves them."),
  meta("coldTol","Cold tolerance","strain",false,"0–1",seq(0,1,0.1,1),1,"At 0 zombies freeze nearly solid below 0 °C; at 1 cold doesn't matter."),
  meta("stealth","Stealth","strain",false,"0–1",seq(0,1,0.1,1),1,"Hides bites from health authorities and airport screening."),
  meta("mobility","Roaming","strain",true,"0–1",seq(0,1,0.1,1),1,"How readily zombies wander across land borders."),
  meta("lethality","Lethality","strain",true,"share",seq(0,0.5,0.05,2),2,"Share of attacks that kill outright instead of infecting."),
  meta("reanim","Reanimation","strain",true,"per day",[0,0.01,0.02,0.03,0.05,0.08,0.1,0.15,0.2],2,"How fast the dead rise again."),
  meta("surveillance","Surveillance","response",false,"×",[0.25,0.35,0.5,0.7,1,1.4,2,2.8,4],2,"How quickly health authorities notice an outbreak."),
  meta("military","Military response","response",false,"×",seq(0.5,2.0,0.1,1),1,"Strength of armed response and of the capacity to contain small outbreaks."),
  meta("travelPolicy","Travel policy","response",false,"level",[0,1,2,3],0,"When governments ground flights and seal borders.",POLICY_LABELS),
  meta("startMonth","Start month","scenario",false,"month",seq(1,12,1,0),0,"Seasons matter: winter slows zombies in the north.",MONTHS)
]);
const META_BY_KEY = Object.create(null);
PARAM_META.forEach((m) => { META_BY_KEY[m.key] = m; });
const STRAIN_KEYS = PARAM_META.filter((m) => m.group === "strain").map((m) => m.key);

function preset(id, label, blurb, v) {
  const params = {};
  STRAIN_KEYS.forEach((k, j) => { params[k] = v[j]; });
  return Object.freeze({id, label, blurb, params: Object.freeze(params)});
}
const PRESETS = Object.freeze({
  shambler: preset("shambler","Shambler","Slow and clumsy. Fast detection and firm borders can stop it.",[0.55,1,1.0,120,0.2,0.2,0.5,0.15,0.02]),
  sprinter: preset("sprinter","Sprinter","Turns victims in minutes and overruns cities in weeks, then rots fast.",[1.10,0.05,0.7,21,0.3,0,1.0,0.10,0]),
  lurker: preset("lurker","Lurker","Bites go unnoticed for a week. By the time anyone looks, it is everywhere.",[0.85,8,1.1,150,0.4,0.9,0.3,0.05,0.02]),
  revenant: preset("revenant","Revenant","Hard to put down, slow to rot, and the dead get back up.",[0.55,2,1.5,365,0.8,0.3,0.4,0.40,0.10])
});
const PRESET_ORDER = Object.freeze(["shambler","sprinter","lurker","revenant"]);
const DEFAULT_PARAMS = Object.freeze(Object.assign({}, PRESETS.shambler.params,
  {surveillance: 1, military: 1, travelPolicy: 1, startMonth: 3, maxDays: 730, substeps: 0, travel: true, responses: true}));
// Chosen by tools/pick-demo.mjs (scan of seeds 1-500, SPEC §3.1 criteria and preferences).
const DEMO = Object.freeze({patientZero: "076", preset: "sprinter", seed: 483, startDay: 20, seedCount: 5});

// ---------------------------------------------------------------- formatting (SPEC §3.5)
function sep(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function trimZeros(s) { return s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s; }
function fmtCount(x) {
  x = +x;
  if (!Number.isFinite(x)) return "0";
  const neg = x < 0, a = Math.abs(x), r = Math.round(a);
  let out;
  if (r < 1000) out = sep(String(r));
  else {
    const units = [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
    let ui = a >= 1e9 ? 0 : (a >= 1e6 ? 1 : 2);
    let v = +(a / units[ui][0]).toPrecision(3);
    if (v >= 1000 && ui > 0) { ui--; v = +(a / units[ui][0]).toPrecision(3); }
    out = trimZeros(v >= 1000 ? String(Math.round(v)) : v.toPrecision(3)) + units[ui][1];
  }
  return (neg && out !== "0" ? "-" : "") + out;
}
function fmtPop(x) {
  x = +x;
  if (!Number.isFinite(x)) return "0";
  const neg = x < 0, a = Math.abs(x);
  let out;
  const s3 = (v) => +v.toPrecision(3);
  if (a >= 1e9 || s3(a / 1e6) >= 1000) out = trimZeros((Math.round(a / 1e8) / 10).toFixed(1)) + " billion";
  else if (a >= 1e6 || s3(a) >= 1e6) out = trimZeros(s3(a / 1e6).toPrecision(3)) + " million";
  else if (a >= 1000) out = sep(String(s3(a)));
  else out = sep(String(Math.round(a)));
  return (neg ? "-" : "") + out;
}
function fmtFactor(v, dec) { return "×" + trimZeros((+v).toFixed(dec)); }

// Display name for running text (SPEC §3.5): "the United States" when the ZDATA row has `the: true`.
// keyOrIndex is a country key (string) or index (number); world is a createWorld result (or anything with
// `countries`). opts.cap capitalises the first letter ("The United States"); opts.article === false gives the
// bare name ("across the United States border"). Unknown keys, bad indices and null give "".
function nameOf(world, keyOrIndex, opts) {
  const cs = world && world.countries;
  if (!cs) return "";
  let i = -1;
  if (typeof keyOrIndex === "number") i = Number.isInteger(keyOrIndex) ? keyOrIndex : -1;
  else if (typeof keyOrIndex === "string") {
    if (world.keyToIndex) { const j = world.keyToIndex.get(keyOrIndex); i = j == null ? -1 : j; }
    else { for (let k = 0; k < cs.length; k++) if (cs[k] && cs[k].key === keyOrIndex) { i = k; break; } }
  }
  const c = i >= 0 && i < cs.length ? cs[i] : null;
  if (!c) return "";
  const o = opts || {};
  const name = String(c.name || c.shortName || c.key || "");
  const out = o.article !== false && c.the === true ? "the " + name : name;
  return o.cap ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
const CAP = Object.freeze({cap: true}), BARE = Object.freeze({article: false});
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

// ---------------------------------------------------------------- params
function clampParams(p) {
  const out = Object.assign({}, DEFAULT_PARAMS, p || {});
  for (const m of PARAM_META) {
    let v = +out[m.key];
    if (!Number.isFinite(v)) v = DEFAULT_PARAMS[m.key];
    const lo = m.steps[0], hi = m.steps[m.steps.length - 1];
    v = v < lo ? lo : (v > hi ? hi : v);
    if (m.key === "travelPolicy" || m.key === "startMonth") v = Math.round(v);
    out[m.key] = v;
  }
  let md = Math.round(+out.maxDays);
  out.maxDays = Number.isFinite(md) ? Math.max(1, Math.min(5000, md)) : 730;
  let ss = Math.round(+out.substeps);
  out.substeps = Number.isFinite(ss) ? Math.max(0, Math.min(1000, ss)) : 0;
  out.travel = out.travel !== false;
  out.responses = out.responses !== false;
  return Object.freeze(out);
}
function nearestStep(m, v) {
  let best = 0, bd = Infinity;
  for (let k = 0; k < m.steps.length; k++) { const d = Math.abs(m.steps[k] - v); if (d < bd) { bd = d; best = k; } }
  return best;
}
function strainOf(params) {
  if (!params) return "custom";
  for (const id of PRESET_ORDER) {
    const pp = PRESETS[id].params;
    if (STRAIN_KEYS.every((k) => params[k] === pp[k])) return id;
  }
  return "custom";
}

// ---------------------------------------------------------------- world (SPEC §3.2)
let lastWorld = null; // used by encode/decode when no world is passed

function median(vals) {
  const v = vals.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return 0;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

function createWorld(zdata) {
  if (!zdata || !Array.isArray(zdata.countries)) throw new Error("ZSim.createWorld: zdata.countries is missing");
  const countries = zdata.countries, airports = zdata.airports || [], air = zdata.air || [];
  const n = countries.length;
  if (!n) throw new Error("ZSim.createWorld: zdata.countries is empty");
  if (n > 32000) throw new Error("ZSim.createWorld: too many countries");
  const keyToIndex = new Map();
  countries.forEach((c, i) => {
    if (!c || typeof c.key !== "string" || !c.key) throw new Error(`ZSim.createWorld: country ${i} has no key`);
    if (c.index != null && c.index !== i) throw new Error(`ZSim.createWorld: country ${c.key} has index ${c.index}, expected ${i}`);
    if (keyToIndex.has(c.key)) throw new Error(`ZSim.createWorld: duplicate country key ${c.key}`);
    keyToIndex.set(c.key, i);
  });
  const idxOf = (k, what) => {
    const j = keyToIndex.get(k);
    if (j == null) throw new Error(`ZSim.createWorld: ${what} refers to unknown country key ${k}`);
    return j;
  };
  const inhabited = new Uint8Array(n);
  const pop0 = new Float64Array(n), gov = new Float64Array(n), health = new Float64Array(n), mil = new Float64Array(n);
  const tempC = new Float64Array(n), latSign = new Float64Array(n);
  const c = new Float64Array(n), q = new Float64Array(n), G = new Float64Array(n), reach = new Float64Array(n), amp = new Float64Array(n);
  const lag = new Int16Array(n), lockLag = new Int16Array(n), region = new Int16Array(n);
  const regionNames = [];
  let W0 = 0, inhabitedCount = 0;
  countries.forEach((r, i) => {
    const inh = r.inhabited === undefined ? !(r.key === "010" || r.key === "260") : !!r.inhabited;
    const num = (f) => {
      const v = r[f];
      if (inh && (typeof v !== "number" || !Number.isFinite(v))) throw new Error(`ZSim.createWorld: country ${r.key} has invalid ${f}`);
      return typeof v === "number" && Number.isFinite(v) ? v : 0;
    };
    const rg = typeof r.region === "string" ? r.region : "";
    let rid = regionNames.indexOf(rg);
    if (rid < 0) { rid = regionNames.length; regionNames.push(rg); }
    region[i] = rid;
    if (!inh) return;
    inhabited[i] = 1; inhabitedCount++;
    const pop = num("pop"), area = num("areaKm2"), urban = num("urbanPct");
    const lat = r.capital && typeof r.capital.lat === "number" ? r.capital.lat : (r.centroid ? r.centroid[1] : 0);
    if (!(pop > 0)) throw new Error(`ZSim.createWorld: inhabited country ${r.key} has no population`);
    pop0[i] = pop; W0 += pop;
    gov[i] = num("govIndex"); health[i] = num("healthIndex"); mil[i] = num("milIndex");
    tempC[i] = num("tempC"); latSign[i] = Math.sign(lat);
    const u = urban / 100, dens = pop / Math.max(area, 1);
    c[i] = Math.min(1.8, Math.max(0.5, (0.55 + 0.9 * u) * Math.pow(dens / 60, 0.12)));
    q[i] = 0.3 + 0.7 * (1 - u);
    G[i] = Math.log(1 + num("gunsPer100") / 10) / Math.log(13);
    reach[i] = Math.min(1, 300 / Math.sqrt(Math.max(area, 1e-9) / Math.PI));
    amp[i] = Math.min(16, Math.max(0, 0.28 * Math.abs(lat) - 2)) * (r.island ? 0.5 : 1);
    lag[i] = Math.round(2 + 8 * (1 - gov[i]));
    lockLag[i] = Math.round(1 + 4 * (1 - gov[i]));
  });

  airports.forEach((a, k) => {
    if (!a || typeof a.country !== "number" || a.country < 0 || a.country >= n) throw new Error(`ZSim.createWorld: airport ${k} has an invalid country index`);
    if (a.key != null && countries[a.country].key !== a.key) throw new Error(`ZSim.createWorld: airport ${k} key ${a.key} does not match country ${a.country}`);
  });

  // air CSR, ZDATA order kept within each source
  const nA = air.length;
  const airFrom = new Int32Array(n + 1);
  for (let e = 0; e < nA; e++) {
    const E = air[e];
    if (!E || !Number.isInteger(E.from) || !Number.isInteger(E.to) || E.from < 0 || E.from >= n || E.to < 0 || E.to >= n || E.from === E.to)
      throw new Error(`ZSim.createWorld: air edge ${e} has invalid endpoints`);
    if (!inhabited[E.from] || !inhabited[E.to]) throw new Error(`ZSim.createWorld: air edge ${e} touches an uninhabited country`);
    if (!(E.perDay >= 0)) throw new Error(`ZSim.createWorld: air edge ${e} has invalid perDay`);
    const fa = E.fromAirport == null ? -1 : E.fromAirport, ta = E.toAirport == null ? -1 : E.toAirport;
    if (fa < -1 || fa >= airports.length || ta < -1 || ta >= airports.length) throw new Error(`ZSim.createWorld: air edge ${e} has an invalid airport index`);
    airFrom[E.from + 1]++;
  }
  for (let i = 0; i < n; i++) airFrom[i + 1] += airFrom[i];
  const airTo = new Int32Array(nA), airPerDay = new Float64Array(nA), airFromApt = new Int32Array(nA), airToApt = new Int32Array(nA), airKm = new Float64Array(nA);
  const fillA = airFrom.slice(0, n);
  for (let e = 0; e < nA; e++) {
    const E = air[e], p = fillA[E.from]++;
    airTo[p] = E.to; airPerDay[p] = E.perDay; airKm[p] = +E.km || 0;
    airFromApt[p] = E.fromAirport == null ? -1 : E.fromAirport;
    airToApt[p] = E.toAirport == null ? -1 : E.toAirport;
  }
  const top5Air = new Int32Array(n * 5).fill(-1);
  for (let i = 0; i < n; i++) {
    const es = [];
    for (let e = airFrom[i]; e < airFrom[i + 1]; e++) es.push(e);
    es.sort((a, b) => (airPerDay[b] - airPerDay[a]) || (a - b));
    for (let k = 0; k < 5 && k < es.length; k++) top5Air[i * 5 + k] = airTo[es[k]];
  }

  // land CSR: neighbors first, then links
  const lists = countries.map((r, i) => {
    const out = [];
    if (!inhabited[i]) return out;
    const seen = new Set();
    for (const k of r.neighbors || []) {
      const j = idxOf(k, `neighbors of ${r.key}`);
      if (j !== i && inhabited[j] && !seen.has(j)) { seen.add(j); out.push([j, 0]); }
    }
    for (const k of r.links || []) {
      const j = idxOf(k, `links of ${r.key}`);
      if (j !== i && inhabited[j] && !seen.has(j)) { seen.add(j); out.push([j, 1]); }
    }
    return out;
  });
  const landFrom = new Int32Array(n + 1);
  lists.forEach((l, i) => { landFrom[i + 1] = landFrom[i] + l.length; });
  const landTo = new Int32Array(landFrom[n]), landIsLink = new Uint8Array(landFrom[n]);
  lists.forEach((l, i) => l.forEach(([j, lk], k) => { landTo[landFrom[i] + k] = j; landIsLink[landFrom[i] + k] = lk; }));

  const inh = countries.filter((r, i) => inhabited[i]);
  const medians = {
    healthIndex: median(inh.map((r) => r.healthIndex)), milIndex: median(inh.map((r) => r.milIndex)),
    govIndex: median(inh.map((r) => r.govIndex)), gunsPer100: median(inh.map((r) => r.gunsPer100)),
    urbanPct: median(inh.map((r) => r.urbanPct))
  };
  const isoToKey = new Map(), keyToIso = new Map();
  countries.forEach((r) => {
    if (typeof r.iso3 === "string" && r.iso3) { isoToKey.set(r.iso3.toUpperCase(), r.key); keyToIso.set(r.key, r.iso3.toUpperCase()); }
  });

  const world = {
    n, countries, airports, keyToIndex, inhabited, inhabitedCount, W0,
    airFrom, airTo, airPerDay, airFromApt, airToApt, airKm,
    landFrom, landTo, landIsLink, top5Air,
    c, q, G, reach, amp, medians,
    // engine internals (read-only)
    pop0, gov, health, mil, tempC, latSign, lag, lockLag, region, regionNames, isoToKey, keyToIso,
    indexOf(key) { const j = keyToIndex.get(key); return j == null ? -1 : j; }
  };
  lastWorld = world;
  return world;
}

// ---------------------------------------------------------------- simulation (SPEC §3.3)
const HIST_KEYS = ["humans","bitten","zombies","dead","newBites","newDeaths","reached","infected","detected","collapsed","fallen","cleared"];
const STATE_F64 = ["S","E1","E2","Z","C","X"];
const STATE_U8 = ["mode","status","flags","via"];
const STATE_I16 = ["firstDay","detectDay","lockDay","collapseDay","fallDay","airDay","borderDay","source","viaFromAirport","viaToAirport"];
const MILESTONES = [[1e3, "1 thousand"], [1e6, "1 million"], [1e8, "100 million"], [1e9, "1 billion"]];
const OV_CODE = {auto: 0, closed: 1, open: 2};
const OV_NAME = ["auto", "closed", "open"];

function Sim() {}

function createSim(world, params, seed, opts) {
  if (!world || !world.keyToIndex) throw new Error("ZSim.createSim: a world from ZSim.createWorld is required");
  if (seed === undefined || seed === null) seed = 1;
  opts = opts || {};
  const n = world.n;
  const s = new Sim();
  s.world = world;
  s.seed = (+seed) >>> 0;
  s.params = clampParams(params);
  s.day = 0;
  s.n = n;
  const st = {};
  for (const k of STATE_F64) st[k] = new Float64Array(n);
  for (const k of STATE_U8) st[k] = new Uint8Array(n);
  for (const k of STATE_I16) st[k] = new Int16Array(n).fill(-1);
  s.state = st;
  for (let i = 0; i < n; i++) {
    st.mode[i] = 1;
    st.S[i] = world.pop0[i];
    st.status[i] = world.inhabited[i] ? CLEAN : UNINHABITED;
  }
  s.globalAlertDay = -1;
  s.events = [];
  s.flights = [];
  s.outcome = null;
  s.overrides = new Map();
  const T = s.params.maxDays + 1;
  s.history = {};
  for (const k of HIST_KEYS) s.history[k] = new Float64Array(T);
  s.hist = opts.history === false ? null : {
    S: new Float32Array(T * n), E: new Float32Array(T * n), Z: new Float32Array(T * n), D: new Float32Array(T * n),
    status: new Uint8Array(T * n), flags: new Uint8Array(T * n)
  };
  // internals
  s._rng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._rng[i] = hash32(s.seed, i);
  s._airAt = new Int16Array(n).fill(-1);
  s._borderAt = new Int16Array(n).fill(-1);
  s._lockAt = new Int16Array(n).fill(-1);
  s._lowDays = new Int16Array(n);
  s._bits = new Uint8Array(n);       // 1: airClosed emitted, 2: borderClosed emitted
  s._ovAir = new Uint8Array(n);      // 0 auto, 1 closed, 2 open
  s._ovBorder = new Uint8Array(n);
  s._seedDay = new Int16Array(n).fill(-1);
  s._airPend = new Int16Array(n).fill(-1);    // closure dates cancelled by a policy cut, honoured on the next pass only
  s._borderPend = new Int16Array(n).fill(-1);
  s._zeroDays = new Int16Array(n);            // consecutive status sweeps with M === 0 (CLEARED hysteresis)
  s._arrDay = new Int16Array(n).fill(-1);     // latest (re)arrival day: first arrival, or the day infection returned
  s._govDown = new Uint8Array(n);             // 1: fell while COLLAPSED, so the government stays gone
  s._clearDay = new Int16Array(n).fill(-1);   // latest CLEARED day (a quick return is reported quietly)
  s._regionHit = new Uint8Array(world.regionNames.length);
  s._milestones = 0;
  s._crossover = false;
  s._anyDetected = false;
  s._zPeak = 0;
  s._zPeakDay = 0;
  s._patientZero = null;
  s._nb = 0; s._nd = 0;
  s._ring = [];
  s._allocScratch();
  s._writeRow();
  return s;
}

Sim.prototype._allocScratch = function () {
  const n = this.n;
  this._T = new Float64Array(n); this._cold = new Float64Array(n); this._r = new Float64Array(n);
  this._dE1 = new Float64Array(n); this._dE2 = new Float64Array(n); this._dZ = new Float64Array(n);
};

Sim.prototype._emit = function (type, i, text, pri, data) {
  const e = {day: this.day, type, key: i >= 0 ? this.world.countries[i].key : null, text, pri, data: data || {}};
  this.events.push(e);
  return e;
};
// Event-text name: "the United States" mid-sentence; {cap: true} at the start; {article: false} as a modifier.
Sim.prototype._name = function (i, opts) { return nameOf(this.world, i, opts); };
Sim.prototype._idx = function (key, what) {
  const j = this.world.keyToIndex.get(key);
  if (j == null) throw new Error(`ZSim.${what}: unknown country key ${key}`);
  if (!this.world.inhabited[j]) throw new Error(`ZSim.${what}: ${key} is uninhabited`);
  return j;
};

Sim.prototype._startDoy = function () { return MONTH_START[this.params.startMonth - 1]; };
Sim.prototype._tempAt = function (i, day) {
  const w = this.world, doy = (this._startDoy() + day) % 365;
  return w.tempC[i] - w.amp[i] * w.latSign[i] * Math.cos(2 * Math.PI * (doy - 15) / 365);
};
Sim.prototype._readiness = function (i, day) {
  const g = this.globalAlertDay;
  if (!this.params.responses || g < 0 || !(day > g)) return 0;
  return 1 - Math.exp(-(day - g) * (0.2 + this.world.gov[i]) / K.PREP_DAYS);
};
function ramp(t0, day) { return (t0 >= 0 && day >= t0) ? 1 - Math.exp(-(day - t0) / 3) : 0; }

Sim.prototype.monthOf = function (day) {
  const doy = ((this._startDoy() + (day | 0)) % 365 + 365) % 365;
  for (let m = 0; m < 12; m++) if (doy < MONTH_START[m + 1]) return m;
  return 11;
};

Sim.prototype.seedOutbreak = function (key, count) {
  const i = this._idx(key, "seedOutbreak");
  if (this.outcome) return this; // a finished run is read-only
  const st = this.state;
  let k = count === undefined ? 5 : Math.round(+count);
  if (!Number.isFinite(k)) k = 5;
  k = Math.max(1, Math.min(1000, k, Math.floor(st.S[i])));
  st.S[i] -= k;
  st.E1[i] += k;
  if (st.status[i] === CLEAN || st.status[i] === CLEARED) { st.status[i] = HIDDEN; this._arrDay[i] = this.day; }
  if (st.firstDay[i] < 0) {
    st.firstDay[i] = this.day; st.via[i] = 1; st.source[i] = -1;
    st.viaFromAirport[i] = -1; st.viaToAirport[i] = -1;
  }
  if (this._patientZero === null) this._patientZero = key;
  this._regionHit[this.world.region[i]] = 1;
  this._emit("outbreak", i, `Patient zero: ${k} people bitten in ${this._name(i)}`, 90, {n: k});
  this._writeRow();
  return this;
};

Sim.prototype.step = function (days) {
  let d = days === undefined ? 1 : Math.floor(+days);
  if (!(d > 0)) return false;
  let ran = false;
  while (d-- > 0 && !this.outcome) { this._stepOne(); ran = true; }
  return ran;
};
Sim.prototype.runTo = function (day) {
  while (this.day < day && !this.outcome) this._stepOne();
  return this;
};

Sim.prototype._stepOne = function () {
  if (this.outcome) return false;
  const w = this.world, P = this.params, st = this.state, n = this.n, rs = this._rng;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X;
  const mode = st.mode, status = st.status, flags = st.flags;
  const inhab = w.inhabited, pop0 = w.pop0, gov = w.gov, health = w.health, mil = w.mil;
  const respOn = P.responses, L = P.travelPolicy;
  const Tt = this._T, coldA = this._cold, rA = this._r;
  // Government gone: COLLAPSED, or FALLEN while COLLAPSED (it never comes back after the fall).
  const gd = this._govDown;
  const govDown = (j) => status[j] === COLLAPSED || (status[j] === FALLEN && gd[j] === 1);

  // 1-2. day, temperature, readiness
  const day = ++this.day;
  const doy = (this._startDoy() + day) % 365;
  const cosS = Math.cos(2 * Math.PI * (doy - 15) / 365);
  const gad0 = this.globalAlertDay;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const T = w.tempC[i] - w.amp[i] * w.latSign[i] * cosS;
    Tt[i] = T;
    coldA[i] = 1 - 0.85 * (1 - P.coldTol) / (1 + Math.exp(T / 3));
    rA[i] = (respOn && gad0 >= 0 && day > gad0) ? 1 - Math.exp(-(day - gad0) * (0.2 + gov[i]) / K.PREP_DAYS) : 0;
  }

  // 3. policy (SPEC §2.6)
  if (respOn && this.globalAlertDay >= 0 && day === this.globalAlertDay)
    this._emit("globalAlert", -1, "Global alert: health authorities warn of a spreading outbreak", 85, {});
  const airAt = this._airAt, borderAt = this._borderAt, lockAt = this._lockAt, lowDays = this._lowDays;
  const airPend = this._airPend, borderPend = this._borderPend;
  const detectDay = st.detectDay;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    let s = status[i];
    if (respOn) {
      const g = gov[i];
      // 1. detection
      if (s === HIDDEN) {
        const haz = K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * (1 - 0.8 * P.stealth) * P.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));
        const u = rnd(rs, i);
        if (u < 1 - Math.exp(-haz)) {
          s = status[i] = DETECTED;
          detectDay[i] = day;
          // Lag from the latest (re)arrival: after a fizzle the clock restarts when the infection returns.
          const back = this._arrDay[i] >= 0 && this._arrDay[i] > st.firstDay[i];
          const lagD = day - (this._arrDay[i] >= 0 ? this._arrDay[i] : st.firstDay[i]);
          this._emit("detected", i, `${this._name(i, CAP)} confirms its first cases, ${plural(lagD, "day")} after ${back ? "the infection returned" : "arrival"}`,
            this._anyDetected ? 30 : 60, {lagDays: lagD});
          this._anyDetected = true;
          if (this.globalAlertDay < 0) this.globalAlertDay = day + K.GLOBAL_ALERT_DELAY;
        }
      }
      const alertOn = this.globalAlertDay >= 0 && day >= this.globalAlertDay;
      // 3. airports
      if (airAt[i] < 0) {
        let trig = L >= 1 && (s === DETECTED || s === LOCKDOWN || s === COLLAPSED);
        if (!trig && L >= 2 && alertOn) {
          for (let k = 0; k < 5; k++) { const j = w.top5Air[i * 5 + k]; if (j >= 0 && detectDay[j] >= 0) { trig = true; break; } }
        }
        if (!trig && L >= 3 && alertOn) trig = true;
        // A closure cancelled by a policy cut keeps its original date if its trigger still holds now.
        if (trig) airAt[i] = airPend[i] >= 0 ? Math.min(airPend[i], day + w.lag[i]) : day + w.lag[i];
      }
      airPend[i] = -1;
      // 4. borders
      if (borderAt[i] < 0) {
        let trig = false;
        if (L >= 1) {
          for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
            const j = w.landTo[e], sj = status[j];
            if (detectDay[j] >= 0 && sj >= DETECTED && sj <= FALLEN) { trig = true; break; }
          }
        }
        if (!trig && L >= 3 && alertOn) trig = true;
        if (trig) borderAt[i] = borderPend[i] >= 0 ? Math.min(borderPend[i], day + w.lag[i]) : day + w.lag[i];
      }
      borderPend[i] = -1;
      // 5. martial law
      const Pp = S[i] + E1[i] + E2[i] + Z[i];
      const zp = Pp > 0 ? Z[i] / Pp : 0;
      if (s === DETECTED && zp > K.LOCK_Z && lockAt[i] < 0) lockAt[i] = day + w.lockLag[i];
      if (s === DETECTED && lockAt[i] >= 0 && day >= lockAt[i]) {
        s = status[i] = LOCKDOWN;
        if (st.lockDay[i] < 0) st.lockDay[i] = day; // keep the first declaration (chip date, curfew ramp)
        this._emit("lockdown", i, `Martial law declared in ${this._name(i)}`, 30, {});
        if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
      }
      // 6. collapse
      if ((s === DETECTED || s === LOCKDOWN) && zp > 0.03 + 0.12 * g + 0.05 * mil[i]) {
        s = status[i] = COLLAPSED;
        st.collapseDay[i] = day;
        lowDays[i] = 0;
        this._emit("collapse", i, `Contact lost with the government of ${this._name(i)}`, pop0[i] >= 5e7 ? 70 : 55, {});
      }
      // 7. rebuild
      if (s === COLLAPSED) {
        if (zp < K.REBUILD_Z) lowDays[i]++; else lowDays[i] = 0;
        if (lowDays[i] >= K.REBUILD_DAYS) {
          s = status[i] = LOCKDOWN;
          lowDays[i] = 0;
          if (st.lockDay[i] < 0) st.lockDay[i] = day;
          this._emit("rebuilt", i, `${this._name(i, CAP)} restores order`, 40, {});
          if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
        }
      }
    }
    // 8. effective flags
    const ovA = this._ovAir[i], ovB = this._ovBorder[i];
    const airRoute = airAt[i] >= 0 && day >= airAt[i];
    const borderRoute = borderAt[i] >= 0 && day >= borderAt[i];
    let f = 0;
    const down = govDown(i);
    if (ovA ? ovA === 1 : (down || airRoute)) f |= AIR_CLOSED;
    if (ovB ? ovB === 1 : borderRoute) f |= BORDER_CLOSED;
    if (ovA) f |= AIR_FORCED;
    if (ovB) f |= BORDER_FORCED;
    flags[i] = f;
    if ((f & AIR_CLOSED) && st.airDay[i] < 0) st.airDay[i] = day;
    if ((f & BORDER_CLOSED) && st.borderDay[i] < 0) st.borderDay[i] = day;
    if (airRoute && !ovA && !(this._bits[i] & 1)) {
      this._bits[i] |= 1;
      if (!down && w.airFrom[i + 1] > w.airFrom[i])
        this._emit("airClosed", i, `${this._name(i, CAP)} grounds all flights`, pop0[i] >= 5e7 ? 40 : 25, {});
    }
    if (borderRoute && !ovB && !(this._bits[i] & 2)) {
      this._bits[i] |= 2;
      // An island with no land borders or links has nothing to seal: the flag is set, the dispatch is not.
      if (w.landFrom[i + 1] > w.landFrom[i])
        this._emit("borderClosed", i, `${this._name(i, CAP)} seals its borders`, pop0[i] >= 5e7 ? 35 : 20, {});
    }
  }

  // 4. local dynamics (SPEC §2.7)
  const rho2 = 2 / P.incubDays;
  // Auto sub-steps follow the fastest per-day rate: incubation (rho2/2) or attack (2·beta0·C_MAX). Presets keep 4 (Sprinter 20).
  const nSub = P.substeps || Math.min(24, Math.max(4, Math.ceil(Math.max(rho2 / 2, 2 * P.beta0 * C_MAX))));
  const dt = 1 / nSub;
  const phi = P.lethality, zeta = P.reanim, h = K.H_PERM;
  const muBase = Math.LN2 / P.halfLife;
  let nb = 0, nd = 0;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const M0 = E1[i] + E2[i] + Z[i] + C[i];
    if (M0 === 0) { mode[i] = 1; continue; }
    const s = status[i], g = gov[i], Hx = health[i], r = rA[i], T = Tt[i];
    const coll = govDown(i), lock = s === LOCKDOWN;
    const mu = muBase * Math.pow(2, (Math.max(T, -10) - 15) / 10);
    const resp = respOn ? Math.max(K.PREP_WEIGHT * r, ramp(detectDay[i], day)) : 0;
    const pi = 0.15 * g * resp + (lock ? 0.25 * g * ramp(st.lockDay[i], day) : 0);
    const beta = P.beta0 * w.c[i] * coldA[i] * (1 - pi) * (coll ? 1.15 : 1);
    const m = lock ? 1 : 0.3 + 0.3 * r;
    const F = coll ? 0.5 + 0.5 * w.G[i] : 0.8 + 0.45 * w.G[i] + 0.5 * mil[i] * m * P.military;
    const alpha = K.ALPHA0 * F / P.toughness;
    const lockM = lock ? 1.5 : 1;
    const kappa = (coll || !respOn) ? 0 : K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * lockM * (1 - 0.7 * P.stealth);
    const sigma = (coll || !respOn) ? 0 : K.SIGMA_MAX * (0.3 + 0.7 * g) * resp * lockM;
    const p0 = pop0[i];
    const Zcap = K.CAP_COEF * p0 * (0.2 + g) * (0.2 + Hx) * P.military;
    const omega = K.OMEGA0 * (coll ? 0.15 : 0.3 + 0.7 * g);
    const qi = w.q[i];
    const r1 = rho2 + kappa, pE = 1 - Math.exp(-r1 * dt), shE = rho2 / r1;
    const rc = zeta + omega, pC = 1 - Math.exp(-rc * dt), shCZ = rc > 0 ? zeta / rc : 0;

    if (mode[i] === 1 && M0 > K.DISC_EXIT) mode[i] = 0;
    let s_ = S[i], e1 = E1[i], e2 = E2[i], z = Z[i], cc = C[i], x = X[i];
    if (mode[i] === 0) {
      for (let k = 0; k < nSub; k++) {
        const Pm = s_ + e1 + e2 + z;
        if (!(Pm > 0)) break;
        const sf = s_ / p0;
        const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
        const kz = alpha * (s_ + e1 + e2) / Pm;
        const cap = sigma / (1 + z / Zcap);
        const rz = kz + mu + cap;
        const fS = lamS > 0 ? s_ * (1 - Math.exp(-lamS * dt)) : 0;
        const fSC = fS * phi, fSE = fS - fSC;
        const f1 = e1 * pE, f1E = f1 * shE, f1X = f1 - f1E;
        const f2 = e2 * pE, f2Z = f2 * shE, f2X = f2 - f2Z;
        const fz = z * (1 - Math.exp(-rz * dt)), fzC = rz > 0 ? fz * (1 - h) * kz / rz : 0, fzX = fz - fzC;
        const fc = cc * pC, fcZ = fc * shCZ, fcX = fc - fcZ;
        s_ -= fS;
        e1 = e1 - f1 + fSE;
        e2 = e2 - f2 + f1E;
        z = z - fz + f2Z + fcZ;
        cc = cc - fc + fSC + fzC;
        x = x + f1X + f2X + fzX + fcX;
        nb += fSE; nd += fSC + f1X + f2X + f2Z;
      }
    } else {
      for (let k = 0; k < nSub; k++) {
        const Pm = s_ + e1 + e2 + z;
        if (!(Pm > 0)) break;
        const sf = s_ / p0;
        const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
        const kz = alpha * (s_ + e1 + e2) / Pm;
        const cap = sigma / (1 + z / Zcap);
        const rz = kz + mu + cap;
        let kS = lamS > 0 ? poisson(rs, i, s_ * (1 - Math.exp(-lamS * dt))) : 0;
        const fl = Math.floor(s_);
        if (kS > fl) kS = fl;
        const kSC = binom(rs, i, kS, phi), kSE = kS - kSC;
        const l1 = binom(rs, i, e1, pE), l1E = binom(rs, i, l1, shE), l1X = l1 - l1E;
        const l2 = binom(rs, i, e2, pE), l2Z = binom(rs, i, l2, shE), l2X = l2 - l2Z;
        const lz = binom(rs, i, z, 1 - Math.exp(-rz * dt)), lzC = rz > 0 ? binom(rs, i, lz, (1 - h) * kz / rz) : 0, lzX = lz - lzC;
        const lc = binom(rs, i, cc, pC), lcZ = binom(rs, i, lc, shCZ), lcX = lc - lcZ;
        s_ -= kS;
        e1 = e1 - l1 + kSE;
        e2 = e2 - l2 + l1E;
        z = z - lz + l2Z + lcZ;
        cc = cc - lc + kSC + lzC;
        x = x + l1X + l2X + lzX + lcX;
        nb += kSE; nd += kSC + l1X + l2X + l2Z;
      }
    }
    if (mode[i] === 0 && e1 + e2 + z + cc < K.DISC_ENTER) {
      mode[i] = 1;
      let res = 0, v, fl;
      fl = Math.floor(e1); v = rnd(rs, i) < e1 - fl ? fl + 1 : fl; res += e1 - v; e1 = v;
      fl = Math.floor(e2); v = rnd(rs, i) < e2 - fl ? fl + 1 : fl; res += e2 - v; e2 = v;
      fl = Math.floor(z); v = rnd(rs, i) < z - fl ? fl + 1 : fl; res += z - v; z = v;
      fl = Math.floor(cc); v = rnd(rs, i) < cc - fl ? fl + 1 : fl; res += cc - v; cc = v;
      if (s_ + res >= 0) s_ += res; else x += res;
    }
    S[i] = s_; E1[i] = e1; E2[i] = e2; Z[i] = z; C[i] = cc; X[i] = x;
  }
  this._nb = nb; this._nd = nd;

  // 5. travel (SPEC §2.8)
  const recs = [];
  if (P.travel) {
    const dE1 = this._dE1, dE2 = this._dE2, dZ = this._dZ;
    dE1.fill(0); dE2.fill(0); dZ.fill(0);
    const seedDay = this._seedDay;
    const screenLvl = L >= 2 ? K.SCREEN_AGGRESSIVE : K.SCREEN_MEASURED;
    const stealthF = 1 - P.stealth;
    const ovAir = this._ovAir;
    const aFac = (j) => ovAir[j] === 2 ? 1 : (govDown(j) ? 0.02 : ((flags[j] & AIR_CLOSED) ? 1 - (0.7 + 0.29 * gov[j]) : 1));
    const record = (i, j, md, fa, ta, cnt) => {
      const sj = status[j];
      const seeded = (sj === CLEAN || sj === CLEARED) && seedDay[j] !== day;
      if (seeded) seedDay[j] = day;
      recs.push({day, from: i, to: j, fromKey: w.countries[i].key, toKey: w.countries[j].key,
        fromAirport: fa, toAirport: ta, mode: md, count: cnt, seeded});
    };
    for (let i = 0; i < n; i++) {
      if (!inhab[i]) continue;
      const e1 = E1[i], e2 = E2[i], z = Z[i], Ei = e1 + e2;
      if (!(Ei > 0) && !(z > 0)) continue;
      let t1 = 0, t2 = 0, tz = 0;
      const di = mode[i] === 1;
      if (Ei > 0) {
        const aOut = aFac(i), invPop = 1 / pop0[i];
        for (let e = w.airFrom[i]; e < w.airFrom[i + 1]; e++) {
          const j = w.airTo[e];
          const screen = rA[j] * screenLvl * health[j] * stealthF;
          const rate = w.airPerDay[e] * invPop * aOut * aFac(j) * (1 - screen);
          if (!(rate > 0)) continue;
          if (di || mode[j] === 1) {
            let k = poisson(rs, j, rate * Ei);
            if (k <= 0) continue;
            const a2 = Math.max(0, Math.floor(e2 - t2)), a1 = Math.max(0, Math.floor(e1 - t1));
            if (k > a1 + a2) k = a1 + a2;
            if (k <= 0) continue;
            const k2 = k < a2 ? k : a2, k1 = k - k2;
            t1 += k1; t2 += k2;
            dE1[i] -= k1; dE2[i] -= k2; dE1[j] += k1; dE2[j] += k2;
            record(i, j, "air", w.airFromApt[e], w.airToApt[e], k);
          } else {
            const m1 = rate * e1, m2 = rate * e2;
            t1 += m1; t2 += m2;
            dE1[i] -= m1; dE2[i] -= m2; dE1[j] += m1; dE2[j] += m2;
            if (m1 + m2 >= 1) record(i, j, "air", w.airFromApt[e], w.airToApt[e], m1 + m2);
          }
        }
      }
      const deg = w.landFrom[i + 1] - w.landFrom[i];
      if (deg > 0) {
        const baseE = K.LAND_E * w.reach[i] / deg * (govDown(i) ? K.REFUGEE_MULT : 1);
        const baseZ = K.LAND_Z * P.mobility * coldA[i] * w.reach[i] / deg;
        for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
          const j = w.landTo[e], link = w.landIsLink[e] === 1;
          const bc = (flags[j] & BORDER_CLOSED) !== 0;
          const rE = baseE * (bc ? 1 - (0.6 + 0.35 * gov[j]) : 1);
          const rZ = baseZ * (link ? K.LINK_Z_MULT : 1) * (bc ? (status[j] === LOCKDOWN ? 1 - 0.6 * mil[j] : 1 - 0.25 * mil[j]) : 1);
          const md = link ? "link" : "land";
          if (di || mode[j] === 1) {
            let kE = Ei > 0 ? poisson(rs, j, rE * Ei) : 0;
            let kZ = z > 0 ? poisson(rs, j, rZ * z) : 0;
            let k1 = 0, k2 = 0;
            if (kE > 0) {
              const a2 = Math.max(0, Math.floor(e2 - t2)), a1 = Math.max(0, Math.floor(e1 - t1));
              if (kE > a1 + a2) kE = a1 + a2;
              k2 = kE < a2 ? kE : a2; k1 = kE - k2;
            }
            if (kZ > 0) { const az = Math.max(0, Math.floor(z - tz)); if (kZ > az) kZ = az; }
            if (kE + kZ <= 0) continue;
            t1 += k1; t2 += k2; tz += kZ;
            dE1[i] -= k1; dE2[i] -= k2; dZ[i] -= kZ; dE1[j] += k1; dE2[j] += k2; dZ[j] += kZ;
            record(i, j, md, -1, -1, kE + kZ);
          } else {
            const m1 = rE * e1, m2 = rE * e2, mz = rZ * z;
            t1 += m1; t2 += m2; tz += mz;
            dE1[i] -= m1; dE2[i] -= m2; dZ[i] -= mz; dE1[j] += m1; dE2[j] += m2; dZ[j] += mz;
            if (m1 + m2 + mz >= 1) record(i, j, md, -1, -1, m1 + m2 + mz);
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (dE1[i] !== 0) E1[i] += dE1[i];
      if (dE2[i] !== 0) E2[i] += dE2[i];
      if (dZ[i] !== 0) Z[i] += dZ[i];
    }
  }

  // 6. status sweep: arrivals, cleared, fallen
  const regionHit = this._regionHit;
  for (const f of recs) {
    if (!f.seeded) continue;
    const j = f.to, i = f.from, sj = status[j];
    if (sj === CLEAN) {
      status[j] = HIDDEN;
      st.firstDay[j] = day; st.source[j] = i; this._arrDay[j] = day;
      const via = f.mode === "air" ? 2 : (f.mode === "land" ? 3 : 4);
      st.via[j] = via;
      st.viaFromAirport[j] = f.mode === "air" ? f.fromAirport : -1;
      st.viaToAirport[j] = f.mode === "air" ? f.toAirport : -1;
      const rid = w.region[j];
      let pri;
      if (!regionHit[rid]) { regionHit[rid] = 1; pri = 80; } else pri = pop0[j] >= 5e7 ? 50 : 20;
      let text;
      if (f.mode === "air") {
        const a = f.fromAirport >= 0 ? w.airports[f.fromAirport] : null;
        const city = a ? (a.city || a.name) : this._name(i);
        text = `Infection lands in ${this._name(j)} on a flight from ${city}${a && a.iata ? ` (${a.iata})` : ""}`;
      } else if (f.mode === "land") text = `${this._name(j, CAP)} reports cases across the ${this._name(i, BARE)} border`;
      else text = `Infection crosses into ${this._name(j)} from ${this._name(i)} by fixed link`;
      this._emit("arrival", j, text, pri, {from: w.countries[i].key, via: f.mode, fromAirport: f.fromAirport, toAirport: f.toAirport, n: f.count});
    } else if (sj === CLEARED) {
      status[j] = detectDay[j] >= 0 ? DETECTED : HIDDEN;
      this._arrDay[j] = day;
      const quick = this._clearDay[j] >= 0 && day - this._clearDay[j] <= 30;
      this._emit("reinfected", j, `Infection returns to ${this._name(j)}`, quick ? 15 : 30, {});
    }
  }
  // CLEARED needs CLEAR_DAYS consecutive sweeps with M === 0 (a stray import during the wait just resets the
  // count), except when the whole world is empty: the run ends 'contained' today, so clear everything now.
  let worldEmpty = true;
  for (let i = 0; i < n; i++) if (E1[i] + E2[i] + Z[i] + C[i] > 0) { worldEmpty = false; break; }
  const zeroDays = this._zeroDays;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const s = status[i];
    if (mode[i] === 1 && s >= HIDDEN && s <= COLLAPSED && E1[i] + E2[i] + Z[i] + C[i] === 0) {
      if (++zeroDays[i] >= K.CLEAR_DAYS || worldEmpty) {
        status[i] = CLEARED;
        zeroDays[i] = 0; this._clearDay[i] = day;
        lockAt[i] = -1; lowDays[i] = 0; // a returning infection must earn martial law again (Z/P > LOCK_Z)
        if (detectDay[i] >= 0) this._emit("cleared", i, `${this._name(i, CAP)} declares itself zombie-free`, 35, {});
        else this._emit("fizzled", i, `An unnoticed outbreak in ${this._name(i)} burns out`, 15, {});
      }
    } else zeroDays[i] = 0;
    if (status[i] !== FALLEN && S[i] + E1[i] + E2[i] < K.FALL_FRAC * pop0[i]) {
      gd[i] = status[i] === COLLAPSED ? 1 : 0;
      status[i] = FALLEN;
      st.fallDay[i] = day;
      this._emit("fallen", i, `${this._name(i, CAP)}, home to ${fmtPop(pop0[i])}, falls`, pop0[i] >= 5e7 ? 75 : 55, {pop: pop0[i]});
    }
  }

  // flights list (capped) and 7-day ring
  let fl = recs;
  if (fl.length > K.FLIGHTS_PER_DAY_CAP) {
    fl = recs.map((f, k) => [f, k]).sort((a, b) => (b[0].seeded - a[0].seeded) || (b[0].count - a[0].count) || (a[1] - b[1]))
      .slice(0, K.FLIGHTS_PER_DAY_CAP).map((x) => x[0]);
  }
  this.flights = fl;
  this._ring[day % 7] = {day, list: fl};

  // 7. bookkeeping
  const sums = this._writeRow();
  const zom = sums.zombies;
  while (this._milestones < MILESTONES.length && zom >= MILESTONES[this._milestones][0]) {
    const [thr, label] = MILESTONES[this._milestones++];
    this._emit("milestone", -1, `World zombie count passes ${label}`, 60, {threshold: thr});
  }
  if (!this._crossover && zom + sums.dead > sums.humans) {
    this._crossover = true;
    this._emit("crossover", -1, "The dead now outnumber the living", 100, {});
  }
  if (zom > this._zPeak) { this._zPeak = zom; this._zPeakDay = day; }
  let type = null;
  if (sums.mass === 0) type = "contained";
  else if (sums.humans < K.WORLD_FELL_HUMANS * w.W0 || sums.fallen >= K.WORLD_FELL_COUNTRIES * w.inhabitedCount) type = "fell";
  else if (day >= P.maxDays) type = "survived";
  if (type) this._finish(type, sums);
  return true;
};

// Writes history row `this.day` from the live state; returns world sums.
Sim.prototype._writeRow = function () {
  const st = this.state, n = this.n, d = this.day, w = this.world;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X, status = st.status;
  let hum = 0, bit = 0, zom = 0, dead = 0, mass = 0, reached = 0, infected = 0, detected = 0, collapsed = 0, fallen = 0, cleared = 0;
  const H = this.hist, off = d * n;
  for (let i = 0; i < n; i++) {
    const e = E1[i] + E2[i], M = e + Z[i] + C[i];
    hum += S[i] + e; bit += e; zom += Z[i]; dead += C[i] + X[i]; mass += M;
    if (st.firstDay[i] >= 0) reached++;
    if (M > 0) infected++;
    if (st.detectDay[i] >= 0) detected++;
    const s = status[i];
    if (s === COLLAPSED) collapsed++; else if (s === FALLEN) fallen++; else if (s === CLEARED) cleared++;
    if (H) {
      H.S[off + i] = S[i]; H.E[off + i] = e; H.Z[off + i] = Z[i]; H.D[off + i] = C[i] + X[i];
      H.status[off + i] = s; H.flags[off + i] = st.flags[i];
    }
  }
  const h = this.history;
  h.humans[d] = hum; h.bitten[d] = bit; h.zombies[d] = zom; h.dead[d] = dead;
  h.newBites[d] = d > 0 ? this._nb : 0; h.newDeaths[d] = d > 0 ? this._nd : 0;
  h.reached[d] = reached; h.infected[d] = infected; h.detected[d] = detected;
  h.collapsed[d] = collapsed; h.fallen[d] = fallen; h.cleared[d] = cleared;
  void w;
  return {humans: hum, bitten: bit, zombies: zom, dead, mass, reached, fallen, cleared};
};

Sim.prototype._finish = function (type, sums) {
  const w = this.world, st = this.state, n = this.n, day = this.day;
  let fastest = null, holdout = null, last = null, untouched = 0;
  const pz = this._patientZero === null ? -1 : w.keyToIndex.get(this._patientZero);
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i]) continue;
    const fd = st.firstDay[i];
    if (fd < 0) { untouched++; continue; }
    if (st.status[i] === FALLEN && st.fallDay[i] >= 0) {
      const dd = st.fallDay[i] - fd;
      if (!fastest || dd < fastest.days) fastest = {key: w.countries[i].key, days: dd};
    } else if (i !== pz && w.pop0[i] >= 1e6 && (!holdout || fd < holdout.firstDay)) { // patient zero is never the holdout
      holdout = {key: w.countries[i].key, firstDay: fd};
    }
  }
  // last reached: the latest arrival (event order breaks ties); patient zero if nothing else
  for (let k = this.events.length - 1; k >= 0; k--) {
    const e = this.events[k];
    if (e.type === "arrival") { last = {key: e.key, day: e.day}; break; }
  }
  if (!last && this._patientZero !== null) last = {key: this._patientZero, day: st.firstDay[w.keyToIndex.get(this._patientZero)]};
  const chain = [];
  if (last) {
    let i = w.keyToIndex.get(last.key), guard = 0;
    while (i >= 0 && guard++ < n) {
      chain.push({key: w.countries[i].key, day: st.firstDay[i], via: VIA[st.via[i]],
        fromAirport: st.viaFromAirport[i], toAirport: st.viaToAirport[i]});
      i = st.source[i];
    }
    chain.reverse();
  }
  const summary = {
    patientZero: this._patientZero, humansStart: w.W0, humansLeft: sums.humans, humansLeftFrac: sums.humans / w.W0,
    dead: sums.dead, zombiesNow: sums.zombies, zombiesPeak: this._zPeak, zombiesPeakDay: this._zPeakDay,
    countriesReached: sums.reached, countriesFallen: sums.fallen, countriesCleared: sums.cleared,
    countriesUntouched: untouched, inhabited: w.inhabitedCount,
    fastestFall: fastest, holdout, lastReached: last, chain
  };
  this.outcome = {type, day, summary};
  // Same words as the app's end-card title, so the headline, the dispatch and the end card agree.
  const text = type === "fell" ? `The world fell. Day ${day}.`
    : type === "survived" ? `The long night. Day ${day}.`
    : (summary.humansLeftFrac > 0.99 ? `Contained. Day ${day}.` : `The dead are gone. Day ${day}.`);
  this._emit("outcome", -1, text, 100, {type});
};

Sim.prototype.dayView = function (day) {
  const H = this.hist;
  if (!H) return null;
  day = Math.max(0, Math.min(this.day, day | 0));
  const a = day * this.n, b = a + this.n;
  return {S: H.S.subarray(a, b), E: H.E.subarray(a, b), Z: H.Z.subarray(a, b), D: H.D.subarray(a, b),
    status: H.status.subarray(a, b), flags: H.flags.subarray(a, b)};
};

Sim.prototype.countryHistory = function (key) {
  const i = this.world.keyToIndex.get(key);
  if (i == null) throw new Error(`ZSim.countryHistory: unknown country key ${key}`);
  const H = this.hist, len = this.day + 1, n = this.n;
  const out = {S: new Float32Array(len), E: new Float32Array(len), Z: new Float32Array(len), D: new Float32Array(len),
    status: new Uint8Array(len), flags: new Uint8Array(len)};
  if (!H) return out;
  for (let d = 0; d < len; d++) {
    const o = d * n + i;
    out.S[d] = H.S[o]; out.E[d] = H.E[o]; out.Z[d] = H.Z[o]; out.D[d] = H.D[o];
    out.status[d] = H.status[o]; out.flags[d] = H.flags[o];
  }
  return out;
};

Sim.prototype.flightsSince = function (day) {
  const out = [];
  const slots = this._ring.filter((r) => r && r.day > day && r.day <= this.day).sort((a, b) => a.day - b.day);
  for (const r of slots) for (const f of r.list) out.push(f);
  return out;
};

Sim.prototype.setParams = function (partial) {
  partial = partial || {};
  const keys = Object.keys(partial);
  for (const k of keys) {
    const m = META_BY_KEY[k];
    if (!m || m.group !== "response") throw new Error(`ZSim.setParams: ${k} cannot be changed mid-run (response parameters only)`);
    if (!Number.isFinite(+partial[k])) throw new Error(`ZSim.setParams: ${k} must be a number`);
  }
  if (this.outcome) return this.params; // a finished run is read-only
  const next = clampParams(Object.assign({}, this.params, partial));
  const old = this.params;
  this.params = next;
  if (next.travelPolicy < old.travelPolicy) this._cancelPendingClosures();
  for (const k of keys) {
    const v = next[k];
    if (v === old[k]) continue;
    const m = META_BY_KEY[k];
    let label, text;
    if (k === "travelPolicy") {
      label = POLICY_LABELS[v];
      text = `World adopts ${label} travel policy`;
    } else {
      label = fmtFactor(v, m.decimals);
      text = `${m.label} ${v > old[k] ? "raised" : "lowered"} to ${label}`;
    }
    this._emit("intervention", -1, text, 45, {param: k, value: v, label});
  }
  return this.params;
};

// Lowering travelPolicy cancels closures that are ordered but not yet in effect (date > today). Closures in effect
// persist (only an override reopens them), including the LOCKDOWN seal, whose date is the lockdown day. The next policy
// pass re-evaluates each cancelled closure under the new level and keeps its original date if the trigger still holds.
Sim.prototype._cancelPendingClosures = function () {
  const d = this.day, airAt = this._airAt, borderAt = this._borderAt;
  for (let i = 0; i < this.n; i++) {
    if (airAt[i] > d) { if (this._airPend[i] < 0 || airAt[i] < this._airPend[i]) this._airPend[i] = airAt[i]; airAt[i] = -1; }
    if (borderAt[i] > d) { if (this._borderPend[i] < 0 || borderAt[i] < this._borderPend[i]) this._borderPend[i] = borderAt[i]; borderAt[i] = -1; }
  }
};

Sim.prototype.setOverride = function (key, o) {
  const i = this._idx(key, "setOverride");
  o = o || {};
  const cur = this.overrides.get(key) || {air: "auto", border: "auto"};
  const next = {air: cur.air, border: cur.border};
  for (const f of ["air", "border"]) {
    if (o[f] === undefined) continue;
    if (!(o[f] in OV_CODE)) throw new Error(`ZSim.setOverride: ${f} must be 'auto', 'closed' or 'open'`);
    next[f] = o[f];
  }
  if (this.outcome) return {air: cur.air, border: cur.border}; // a finished run is read-only
  this._ovAir[i] = OV_CODE[next.air];
  this._ovBorder[i] = OV_CODE[next.border];
  if (next.air === "auto" && next.border === "auto") this.overrides.delete(key);
  else this.overrides.set(key, next);
  const parts = [];
  const words = {air: {closed: "flights grounded by order", open: "flights kept open by order", auto: "flights back under normal policy"},
    border: {closed: "borders sealed by order", open: "borders kept open by order", auto: "borders back under normal policy"}};
  if (o.air !== undefined) parts.push(words.air[next.air]);
  if (o.border !== undefined) parts.push(words.border[next.border]);
  if (parts.length) {
    this._emit("intervention", i, `${this._name(i, CAP)}: ${parts.join(", ")}`, 45,
      {key, air: o.air !== undefined ? next.air : undefined, border: o.border !== undefined ? next.border : undefined});
  }
  return next;
};

Sim.prototype.explain = function (key) {
  const w = this.world, P = this.params, st = this.state, day = this.day;
  const i = w.keyToIndex.get(key);
  if (i == null) throw new Error(`ZSim.explain: unknown country key ${key}`);
  const r0 = w.countries[i];
  const attrs = {healthIndex: +r0.healthIndex || 0, milIndex: +r0.milIndex || 0, govIndex: +r0.govIndex || 0,
    gunsPer100: +r0.gunsPer100 || 0, urbanPct: +r0.urbanPct || 0, density: (+r0.pop || 0) / Math.max(+r0.areaKm2 || 1, 1)};
  const s = st.status[i];
  if (!w.inhabited[i]) {
    return {key, day, status: s, T: 0, humansLeftFrac: 0,
      beta: {base: P.beta0, contact: 0, cold: 0, response: 1, panic: 1, total: 0},
      alpha: {base: K.ALPHA0, guns: 0, military: 0, collapsed: false, toughness: P.toughness, total: 0},
      isolation: 0, capture: 0, decay: 0, readiness: 0, resp: 0, Rt: 0, attrs};
  }
  const g = w.gov[i], Hx = w.health[i], p0 = w.pop0[i];
  const T = this._tempAt(i, day);
  const cold = 1 - 0.85 * (1 - P.coldTol) / (1 + Math.exp(T / 3));
  const mu = Math.LN2 / P.halfLife * Math.pow(2, (Math.max(T, -10) - 15) / 10);
  const r = this._readiness(i, day);
  const respOn = P.responses;
  const coll = s === COLLAPSED || (s === FALLEN && this._govDown[i] === 1), lock = s === LOCKDOWN;
  const resp = respOn ? Math.max(K.PREP_WEIGHT * r, ramp(st.detectDay[i], day)) : 0;
  const pi = 0.15 * g * resp + (lock ? 0.25 * g * ramp(st.lockDay[i], day) : 0);
  const panic = coll ? 1.15 : 1;
  const beta = P.beta0 * w.c[i] * cold * (1 - pi) * panic;
  const m = lock ? 1 : 0.3 + 0.3 * r;
  const guns = coll ? 0.5 + 0.5 * w.G[i] : 0.8 + 0.45 * w.G[i];
  const milF = coll ? 0 : 0.5 * w.mil[i] * m * P.military;
  const alpha = K.ALPHA0 * (guns + milF) / P.toughness;
  const lockM = lock ? 1.5 : 1;
  const kappa = (coll || !respOn) ? 0 : K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * lockM * (1 - 0.7 * P.stealth);
  const sigma = (coll || !respOn) ? 0 : K.SIGMA_MAX * (0.3 + 0.7 * g) * resp * lockM;
  const Zcap = K.CAP_COEF * p0 * (0.2 + g) * (0.2 + Hx) * P.military;
  const omega = K.OMEGA0 * (coll ? 0.15 : 0.3 + 0.7 * g);
  const S = st.S[i], H = S + st.E1[i] + st.E2[i], Z = st.Z[i], Pp = H + Z;
  const capture = sigma / (1 + Z / Zcap);
  const rho2 = 2 / P.incubDays;
  let Rt = 0;
  if (Pp > 0) {
    const pTurn = Math.pow(rho2 / (rho2 + kappa), 2), pRean = P.reanim / (P.reanim + omega);
    const sf = Math.min(1, S / p0);
    const num = beta * (S / Pp) * Math.pow(sf, w.q[i]) * ((1 - P.lethality) * pTurn + P.lethality * pRean);
    const den = alpha * (H / Pp) * (1 - (1 - K.H_PERM) * pRean) + mu + capture;
    Rt = den > 0 ? num / den : 0;
  }
  return {key, day, status: s, T, humansLeftFrac: H / p0,
    beta: {base: P.beta0, contact: w.c[i], cold, response: 1 - pi, panic, total: beta},
    alpha: {base: K.ALPHA0, guns, military: milF, collapsed: coll, toughness: P.toughness, total: alpha},
    isolation: kappa, capture, decay: mu, readiness: r, resp, Rt, attrs};
};

Sim.prototype.massError = function () {
  const st = this.state;
  let sum = 0;
  for (let i = 0; i < this.n; i++) sum += st.S[i] + st.E1[i] + st.E2[i] + st.Z[i] + st.C[i] + st.X[i];
  return Math.abs(sum - this.world.W0) / this.world.W0;
};

Sim.prototype.clone = function () {
  const c = new Sim();
  for (const k of Object.keys(this)) {
    const v = this[k];
    if (ArrayBuffer.isView(v)) c[k] = v.slice();
    else c[k] = v;
  }
  const st = {};
  for (const k of Object.keys(this.state)) st[k] = this.state[k].slice();
  c.state = st;
  c.history = {};
  for (const k of HIST_KEYS) c.history[k] = this.history[k].slice();
  if (this.hist) {
    c.hist = {};
    for (const k of Object.keys(this.hist)) c.hist[k] = this.hist[k].slice();
  }
  c.events = this.events.map((e) => Object.assign({}, e, {data: Object.assign({}, e.data)}));
  c.flights = this.flights.map((f) => Object.assign({}, f));
  c._ring = this._ring.map((r) => (r ? {day: r.day, list: r.list.map((f) => Object.assign({}, f))} : r));
  c.overrides = new Map([...this.overrides].map(([k, v]) => [k, Object.assign({}, v)]));
  c.outcome = this.outcome ? JSON.parse(JSON.stringify(this.outcome)) : null;
  c._allocScratch();
  return c;
};

// ---------------------------------------------------------------- batch (SPEC §3.4)
function runHeadless(world, params, seed, patientZeroKey, opts) {
  opts = opts || {};
  const p = Object.assign({}, params || {});
  if (opts.maxDays != null) p.maxDays = opts.maxDays;
  const sim = createSim(world, p, seed, {history: false});
  sim.seedOutbreak(patientZeroKey, opts.seedCount == null ? 5 : opts.seedCount);
  while (!sim.outcome) sim._stepOne();
  const o = sim.outcome;
  return {outcome: o.type, humansLeftFrac: o.summary.humansLeftFrac, zombiesPeak: o.summary.zombiesPeak,
    countriesReached: o.summary.countriesReached, countriesFallen: o.summary.countriesFallen, endDay: o.day};
}

// ---------------------------------------------------------------- scenario code (SPEC §3.6)
function encode(scn, world) {
  const w = world || lastWorld;
  if (!w) throw new Error("ZSim.encode: call ZSim.createWorld first");
  scn = scn || {};
  const iso = w.keyToIso.get(scn.patientZero);
  if (!iso) throw new Error(`ZSim.encode: unknown patient zero ${scn.patientZero}`);
  if (!w.inhabited[w.keyToIndex.get(scn.patientZero)]) throw new Error(`ZSim.encode: ${scn.patientZero} is uninhabited`);
  // Same normalisation as createSim, so the code reproduces the run that createSim would make.
  const p = clampParams(scn.params);
  const seed = scn.seed === undefined || scn.seed === null ? 1 : (+scn.seed) >>> 0;
  const digits = PARAM_META.map((m) => nearestStep(m, p[m.key]).toString(36)).join("").toUpperCase();
  return `Z1-${iso}-${seed.toString(36).toUpperCase()}-${digits}`;
}
function decode(code, world) {
  const w = world || lastWorld;
  if (!w || typeof code !== "string") return null;
  const mm = /^Z1-([A-Z]{3})-([0-9A-Z]{1,7})-([0-9A-Z]{13})$/.exec(code.trim().toUpperCase());
  if (!mm) return null;
  const key = w.isoToKey.get(mm[1]);
  if (key == null || !w.inhabited[w.keyToIndex.get(key)]) return null;
  const seed = parseInt(mm[2], 36);
  if (!Number.isFinite(seed) || seed > 0xFFFFFFFF) return null;
  const params = {};
  for (let k = 0; k < PARAM_META.length; k++) {
    const m = PARAM_META[k], d = parseInt(mm[3][k], 36);
    if (!(d >= 0 && d < m.steps.length)) return null;
    params[m.key] = m.steps[d];
  }
  return {patientZero: key, seed: seed >>> 0, params};
}

const ZSim = {
  VERSION: "1", STATUS, STATUS_LABEL, FLAG, VIA, CONSTANTS, PARAM_META, DEFAULT_PARAMS, PRESETS, PRESET_ORDER, DEMO,
  createWorld, createSim, runHeadless, strainOf, fmtCount, fmtPop, nameOf, encode, decode,
  // exposed for tests and tools
  _internal: {mulberry32, hash32, rnd, poisson, binom}
};
return ZSim;});
