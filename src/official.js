/* Zed Atlas official figures: the fog-of-war observer (package 6; SPEC §2.13 and §3.8). UMD, no DOM, no d3, no
 * Math.random.
 *
 * ZOfficial.observe(sim) attaches an observer to a ZSim simulation. Sampled once per simulated day (obs.sample(), after
 * the day's step and after every seedOutbreak), it keeps each government's official figures: cumulative reported cases
 * and dead, reported active cases and the estimate of humans left, published weekly with a lag, under-counted by a share
 * that follows the country's health and governance indices, frozen while contact with the government is lost and after
 * a fall, and absent until the country announces its outbreak. obs.reveal() compares them with the truth at the outcome.
 *
 * Observation only (decision D2): the observer reads the simulation by property access and array index, only these
 * members, and never writes to the simulation or the world:
 *   sim: day, seed, params (stealth, surveillance, maxDays), _govDown, outcome.day, endedAt.day, hist (S, E, Z, D, R,
 *        status; the gap path only), world, state;
 *   world: n, W0, countries[i].key, inhabited, point, pop0, health, gov (split and rFirst are also allowed; national node
 *        values already hold a split country's sums, so they are not needed);
 *   state: S, E1, E2, Z, C, X, R, status, flags, firstDay, detectDay, announceDay, fallDay.
 * It calls no engine function: hash32 below is the line of SPEC §2.11, byte for byte, and the status and flag codes are
 * its own copies (test P6-1 checks all three against ZSim). Sharing an engine function would share its V8 compiled-code
 * state with the live engine (SPEC Appendix A24). Every changing number lives in a typed array; objects are built only
 * for returned results (view, reports, reveal).
 *
 * The model (the package-6 plan, docs/package-6-plan.md, sections 3.3–3.9; constants pre-registered, decision A27):
 *  - truth, per inhabited country and day: victims V = max(V(t−1), pop0 − S − R), dead Dt = max(Dt(t−1), C + X), active
 *    A = E1 + E2 + Z; held in a RING-day ring for the lagged reads, with the world's ΣV and Σ(C + X) per day;
 *  - announced(t): announceDay ≥ 0 and ≤ t; down(t) = status COLLAPSED, or FALLEN with _govDown 1 (the engine's govDown);
 *  - public status: UNINHABITED; NONE (not announced); NODATA (COLLAPSED); FALLEN; LOCKDOWN; CLEARED; OUTBREAK (DETECTED);
 *  - reporting(t) = announced, not down, and not FALLEN before today;
 *  - publications, at most one per country and day, the first rule that applies winning: (a) the first report, on the
 *    first sampled day on which the country is announced, whatever its status; (d) a resumption, on a day on which down
 *    ended, while reporting; (c) the final report, on the fall day when not down; (b) the regular weekly report, while
 *    reporting, on days t with t mod CADENCE = off_i. (a) and (d) report data of day t and restart the counting ramp;
 *    (b) and (c) report data lagC_i (cases, active) and lagD_i (dead) days old, never older than the previous report's;
 *  - report k adds min(ΔV, a_c·ΔV·j(i, 3k)) cases and min(ΔD, a_d·ΔD·j(i, 3k + 1)) dead, and sets active to
 *    min(A_CAP·A, a_c·A·j(i, 3k + 2)); the jitter j is a pure function of the seed, the country and the index;
 *  - the published cases are max(1, casesRaw, deaths): an announced country confirms at least its one case, and every
 *    reported death is also a reported case (the user's decision U1, plan section 0.2), so after each report a country's
 *    reported cases are never below its reported dead. casesRaw, the counted cases alone, is kept as it was (≤ V on its
 *    data day); the published value is formed from casesRaw and the dead wherever it is read (pubCases): the view, the
 *    reports, the world sums and humans left, the first report and the reveal. Both terms never decrease, so neither
 *    does the published value.
 */
(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZOfficial=api;})(typeof self!=='undefined'?self:this,function(){'use strict';

// ---------------------------------------------------------------- own copies (SPEC §2.11; ZSim.STATUS, ZSim.FLAG)
function hash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}
const STATUS = Object.freeze({CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7});
const FLAG = Object.freeze({AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8,DENYING:16});
const S_DETECTED = 2, S_LOCKDOWN = 3, S_COLLAPSED = 4, S_FALLEN = 5, S_CLEARED = 6;
// The public flag bits: grounding flights and sealing borders are public acts (SPEC §2.6.3); DENYING never is.
const PUBLIC_FLAGS = FLAG.AIR_CLOSED | FLAG.BORDER_CLOSED | FLAG.AIR_FORCED | FLAG.BORDER_FORCED;

// ---------------------------------------------------------------- constants (plan section 3.4, decision A27; frozen)
const CONSTANTS = Object.freeze({
  CADENCE: 7,            // days between regular reports, on a per-country weekday
  LAG_MIN: 3, LAG_MAX: 14, // case data lag round(LAG_MIN + (LAG_MAX − LAG_MIN)·(1 − govIndex)) days
  LAG_DEATH: 7,          // the dead lag a further week
  A_LO: 0.03, A_HI: 0.75, A_POW: 1.5, // case ascertainment A_LO + (A_HI − A_LO)·healthIndex^A_POW
  STEALTH_K: 0.5,        // × (1 − STEALTH_K·stealth)
  SURV_POW: 0.5,         // × surveillance^SURV_POW (the live lever)
  A_CAP: 0.95,           // no share above 95% of the truth
  D_LO: 0.05, D_HI: 0.95, D_POW: 1, // death ascertainment D_LO + (D_HI − D_LO)·govIndex^D_POW
  RAMP0_C: 0.3, RAMP0_D: 0.7, RAMP_DAYS: 30, // ramp 1 − (1 − RAMP0)·exp(−(t − t0)/RAMP_DAYS) after (a) and (d)
  NOISE: 0.2,            // jitter exp(NOISE·(2u − 1))
  RING: 32,              // truth ring length (> the largest death lag, 20)
  SALT: 0x0FF1C1A1       // salt of the observer's own hashes
});
const K = CONSTANTS;
const CADENCE = K.CADENCE, RING = K.RING, A_CAP = K.A_CAP, NOISE = K.NOISE, RAMP_DAYS = K.RAMP_DAYS;
const RAMP0_C = K.RAMP0_C, RAMP0_D = K.RAMP0_D;
const OSTATUS = Object.freeze({NONE:0, OUTBREAK:1, LOCKDOWN:2, NODATA:3, FALLEN:4, CLEARED:5, UNINHABITED:6});
const OSTATUS_LABEL = Object.freeze(["No reports","Outbreak","Martial law","No data","Fallen","Cleared","Uninhabited"]);
const O_NONE = 0, O_OUTBREAK = 1, O_LOCKDOWN = 2, O_NODATA = 3, O_FALLEN = 4, O_CLEARED = 5, O_UNINHABITED = 6;
// Publication kinds (plan section 3.5), as stored in obs._kind (the latest publication of each country)
const KIND_A = 1, KIND_D = 2, KIND_C = 3, KIND_B = 4;
const TWO32 = 4294967296;

// The published cases of a report from its counted cases cr and its dead de: max(1, cr, de). The 1-case floor (an
// announced country confirms at least one case) and U1 (every reported death is also a reported case).
function pubCases(cr, de) { const c = cr > 1 ? cr : 1; return de > c ? de : c; }

// ---------------------------------------------------------------- pure helpers (the guide, tooltips and tests)
function caseBase(h) { return K.A_LO + (K.A_HI - K.A_LO) * Math.pow(h, K.A_POW); }
function deathBase(g) { return K.D_LO + (K.D_HI - K.D_LO) * Math.pow(g, K.D_POW); }
function lagCases(g) { return Math.round(K.LAG_MIN + (K.LAG_MAX - K.LAG_MIN) * (1 - g)); }
// Report lags of country i in days: {cases (and active), deaths}.
function lagOf(world, i) { const c = lagCases(world.gov[i]); return {cases: c, deaths: c + K.LAG_DEATH}; }
// Case share a_c of country i under params (stealth, surveillance), sinceStart days after its reporting (re)started;
// Infinity (the default) is the full ramp.
function caseShare(world, i, params, sinceStart) {
  const since = sinceStart === undefined ? Infinity : sinceStart;
  const v = caseBase(world.health[i]) * (1 - K.STEALTH_K * params.stealth) * Math.pow(params.surveillance, K.SURV_POW)
    * (1 - (1 - RAMP0_C) * Math.exp(-since / RAMP_DAYS));
  return v < A_CAP ? v : A_CAP;
}
// Death share a_d of country i, sinceStart days after its reporting (re)started (Infinity: the full ramp).
function deathShare(world, i, sinceStart) {
  const since = sinceStart === undefined ? Infinity : sinceStart;
  const v = deathBase(world.gov[i]) * (1 - (1 - RAMP0_D) * Math.exp(-since / RAMP_DAYS));
  return v < A_CAP ? v : A_CAP;
}

// exp(−k/RAMP_DAYS) for whole days k = t − t0 (the ramps' decay), filled once with the same operation on the same operand
let RAMPE = new Float64Array(0);
function rampE(k) {
  if (k >= RAMPE.length) {
    const T = new Float64Array(Math.max(k + 1, 2 * RAMPE.length, 1024));
    T.set(RAMPE);
    for (let j = RAMPE.length; j < T.length; j++) T[j] = Math.exp(-j / RAMP_DAYS);
    RAMPE = T;
  }
  return RAMPE[k];
}

// ---------------------------------------------------------------- the observer
function Observer(sim) {
  if (!sim || typeof sim !== "object") throw new Error("ZOfficial.observe: a simulation is required");
  const w = sim.world, st = sim.state, params = sim.params;
  if (!w || !st || !params) throw new Error("ZOfficial.observe: a ZSim simulation is required");
  if (!st.announceDay) throw new Error("ZOfficial.observe: the engine has no announcements (state.announceDay)");
  const n = w.n, T = params.maxDays + 1;
  if (!(n > 0) || !(T >= 1)) throw new Error("ZOfficial.observe: invalid world or maxDays");
  this.sim = sim;
  this.firstDay = -1;
  this.lastDay = -1;
  this.approx = false;
  this._n = n;
  this._T = T;
  this._W0 = w.W0;
  // static per-country values, copied once (the world never changes)
  const pop0 = new Float64Array(n), inhab = new Uint8Array(n), point = new Uint8Array(n);
  const lagC = new Int16Array(n), lagD = new Int16Array(n), off = new Uint8Array(n), seedI = new Uint32Array(n);
  const baseC = new Float64Array(n), baseD = new Float64Array(n);
  const keys = new Array(n), keyIndex = new Map();
  const wInh = w.inhabited, wPoint = w.point, wPop0 = w.pop0, wHealth = w.health, wGov = w.gov, wCountries = w.countries;
  const base = hash32(sim.seed >>> 0, K.SALT);
  for (let i = 0; i < n; i++) {
    const key = wCountries[i].key;
    keys[i] = key;
    keyIndex.set(key, i);
    inhab[i] = wInh[i] ? 1 : 0;
    point[i] = wPoint && wPoint[i] ? 1 : 0;
    pop0[i] = wPop0[i];
    const g = wGov[i], l = lagCases(g);
    lagC[i] = l;
    lagD[i] = l + K.LAG_DEATH;
    baseC[i] = caseBase(wHealth[i]);
    baseD[i] = deathBase(g);
    const s = hash32(base, i);
    seedI[i] = s;
    off[i] = s % CADENCE;
  }
  this._keys = keys; this._keyIndex = keyIndex;
  this._pop0 = pop0; this._inhab = inhab; this._point = point;
  this._lagC = lagC; this._lagD = lagD; this._off = off; this._seedI = seedI; this._baseC = baseC; this._baseD = baseD;
  // truth: the running maxima now (cur) and on the previous day (prev), and the ring of V, Dt and A by day mod RING
  this._curV = new Float64Array(n); this._curD = new Float64Array(n);
  this._prevV = new Float64Array(n); this._prevD = new Float64Array(n);
  this._rV = new Float64Array(RING * n); this._rD = new Float64Array(RING * n); this._rA = new Float64Array(RING * n);
  // contact lost: now, on the previous sampled day, and the first sampled day of the current down period (−1)
  this._down = new Uint8Array(n); this._downPrev = new Uint8Array(n); this._downDay = new Int16Array(n).fill(-1);
  // the current report of each country
  this._nrep = new Int32Array(n);              // reports published so far
  this._pubDay = new Int16Array(n).fill(-1);   // publication day of the latest report
  this._asOf = new Int16Array(n).fill(-1);     // its data day (cases and active)
  this._asOfD = new Int16Array(n).fill(-1);    // its data day for the dead
  this._t0 = new Int16Array(n).fill(-1);       // the ramp's start: the latest (a) or (d)
  this._kind = new Uint8Array(n);              // its rule: 1 (a), 2 (d), 3 (c), 4 (b)
  this._casesRaw = new Float64Array(n);        // cumulative counted cases, before the 1-case floor and the dead (pubCases)
  this._deaths = new Float64Array(n);
  this._active = new Float64Array(n);
  this._vRep = new Float64Array(n);            // the truth the reports so far were based on (V, Dt)
  this._dRep = new Float64Array(n);
  this._vAnn = new Float64Array(n);            // V at announceDay: on the first report's data day, refreshed by a re-sample
  this._firstCases = new Float64Array(n);      // published cases in the first report
  // the report log, country by country (capacity _cap per country; grows if ever needed)
  const cap = Math.ceil(T / CADENCE) + Math.ceil(T / 30) + 2;
  this._cap = cap;
  this._logPub = new Int16Array(n * cap); this._logAsOf = new Int16Array(n * cap); this._logAsOfD = new Int16Array(n * cap);
  this._logCases = new Float64Array(n * cap); this._logDeaths = new Float64Array(n * cap); this._logActive = new Float64Array(n * cap);
  // per day: the public status (low 4 bits) and the public flags (high 4 bits), index day·n + i
  this._ost = new Uint8Array(T * n);
  // world series
  this._wCases = new Float64Array(T); this._wDeaths = new Float64Array(T); this._wActive = new Float64Array(T);
  this._wHumans = new Float64Array(T); this._wReporting = new Float64Array(T); this._wNoData = new Float64Array(T);
  this._wKnownFallen = new Float64Array(T); this._wKnownFallenRule = new Float64Array(T);
  // truth series (the reveal and the harness only) and the snapshot on the outcome day E
  this._tV = new Float64Array(T); this._tD = new Float64Array(T);
  this._snapV = new Float64Array(n); this._snapD = new Float64Array(n); this._snapDay = -1;
  // diagnostics for tools: filled (gap) and jumped days; announced countries found CLEAN or HIDDEN (invariant I7)
  this._gapDays = 0; this._jumpDays = 0; this._viol = 0;
  this._vDay = -1; this._vObj = null;
  this.world = null;
  this._linkWorld();
}

Observer.prototype._linkWorld = function () {
  this.world = {cases: this._wCases, deaths: this._wDeaths, active: this._wActive, humans: this._wHumans,
    reporting: this._wReporting, noData: this._wNoData, knownFallen: this._wKnownFallen, knownFallenRule: this._wKnownFallenRule};
};

// The latest day the observer has, after the simulation stepped or was seeded.
Observer.prototype.sample = function () {
  const sim = this.sim, t = sim.day, last = this.lastDay;
  if (!(t >= 0) || t !== Math.floor(t)) throw new Error("ZOfficial: invalid simulation day " + t);
  if (t >= this._T) throw new Error("ZOfficial: day " + t + " is past maxDays");
  if (t < last) throw new Error("ZOfficial: the simulation is on day " + t + ", before the observer's day " + last);
  this._vDay = -1; this._vObj = null;
  const ended = sim.endedAt, out = sim.outcome;
  const E = ended ? ended.day : (out ? out.day : -1);
  if (t === last) { this._live(t, true, E); return; }
  if (t > last + 1) {
    const H = sim.hist;
    if (H) this._fill(last + 1, t - 1, H, E); else this._jump(last + 1, t - 1);
    this.approx = true;
  }
  this._live(t, false, E);
};

// Day t from the live state (resample: the same day again, after a mid-run seedOutbreak).
Observer.prototype._live = function (t, resample, E) {
  const sim = this.sim, st = sim.state, n = this._n;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X, R = st.R;
  const pop0 = this._pop0, curV = this._curV, curD = this._curD, prevV = this._prevV, prevD = this._prevD;
  if (!resample) { prevV.set(curV); prevD.set(curD); }
  const o = (t % RING) * n, rV = this._rV, rD = this._rD, rA = this._rA;
  let sv = 0, sd = 0;
  for (let i = 0; i < n; i++) {
    const v = pop0[i] - S[i] - R[i], pv = prevV[i], V = v > pv ? v : pv;
    const d = C[i] + X[i], pd = prevD[i], Dt = d > pd ? d : pd;
    curV[i] = V; curD[i] = Dt;
    rV[o + i] = V; rD[o + i] = Dt; rA[o + i] = E1[i] + E2[i] + Z[i];
    sv += V; sd += d;
  }
  this._tV[t] = sv; this._tD[t] = sd;
  if (t === E) this._snap(t);
  if (this.firstDay < 0) this.firstDay = t;
  // A re-sample refreshes day t's truth, so a first report published earlier today keeps V at announceDay current
  if (resample) { const nrep = this._nrep, pubDay = this._pubDay, vAnn = this._vAnn; for (let i = 0; i < n; i++) if (nrep[i] === 1 && pubDay[i] === t) vAnn[i] = curV[i]; }
  this._pass(t, resample, st.status, 0, st.flags, sim._govDown, st);
  this.lastDay = t;
};

// Days a … b filled from the history rows (Float32; obs.approx).
Observer.prototype._fill = function (a, b, H, E) {
  const sim = this.sim, st = sim.state, n = this._n, gd = sim._govDown;
  const HS = H.S, HE = H.E, HZ = H.Z, HD = H.D, HR = H.R, Hst = H.status;
  const pop0 = this._pop0, curV = this._curV, curD = this._curD, prevV = this._prevV, prevD = this._prevD;
  const rV = this._rV, rD = this._rD, rA = this._rA;
  for (let t = a; t <= b; t++) {
    prevV.set(curV); prevD.set(curD);
    const o = (t % RING) * n, h = t * n;
    let sv = 0, sd = 0;
    for (let i = 0; i < n; i++) {
      const v = pop0[i] - HS[h + i] - HR[h + i], pv = prevV[i], V = v > pv ? v : pv;
      const d = HD[h + i], pd = prevD[i], Dt = d > pd ? d : pd;
      curV[i] = V; curD[i] = Dt;
      rV[o + i] = V; rD[o + i] = Dt; rA[o + i] = HE[h + i] + HZ[h + i];
      sv += V; sd += d;
    }
    this._tV[t] = sv; this._tD[t] = sd;
    if (t === E) this._snap(t);
    if (this.firstDay < 0) this.firstDay = t;
    this._pass(t, false, Hst, h, null, gd, st);
    this.lastDay = t;
    this._gapDays++;
  }
};

// Days a … b without history: the record jumps. Nothing is published; every value stands as on day a − 1.
Observer.prototype._jump = function (a, b) {
  const n = this._n, ost = this._ost, rV = this._rV, rD = this._rD, rA = this._rA, inhab = this._inhab;
  const p = a - 1;
  const series = [this._wCases, this._wDeaths, this._wActive, this._wHumans, this._wReporting, this._wNoData,
    this._wKnownFallen, this._wKnownFallenRule, this._tV, this._tD];
  for (let t = a; t <= b; t++) {
    const o = t * n;
    if (p >= 0) {
      ost.copyWithin(o, p * n, p * n + n);
      for (let k = 0; k < series.length; k++) series[k][t] = series[k][p];
    } else {
      for (let i = 0; i < n; i++) ost[o + i] = inhab[i] ? O_NONE : O_UNINHABITED;
      this._wHumans[t] = this._W0;
    }
    if (t > b - RING) {
      const r = (t % RING) * n;
      if (p >= 0) { const q = (p % RING) * n; rV.copyWithin(r, q, q + n); rD.copyWithin(r, q, q + n); rA.copyWithin(r, q, q + n); }
      else { rV.fill(0, r, r + n); rD.fill(0, r, r + n); rA.fill(0, r, r + n); }
    }
    this._jumpDays++;
  }
};

Observer.prototype._snap = function (t) {
  this._snapV.set(this._curV); this._snapD.set(this._curD); this._snapDay = t;
};

// The status, publication and world-sum pass of day t. stA[stO + i] is country i's engine status that day; flA its
// flags (null on a filled day: unknown, stored as 0).
Observer.prototype._pass = function (t, resample, stA, stO, flA, gd, st) {
  const n = this._n, inhab = this._inhab, point = this._point, off = this._off, ost = this._ost;
  const annDay = st.announceDay, fallDay = st.fallDay;
  const down = this._down, downPrev = this._downPrev, downDay = this._downDay;
  const nrep = this._nrep, pubDay = this._pubDay, casesRaw = this._casesRaw, deaths = this._deaths, active = this._active;
  const row = t * n, wd = t % CADENCE;
  let sumC = 0, sumD = 0, sumA = 0, rep = 0, nod = 0, kf = 0, kfr = 0;
  let stF = -1, svF = 0;
  if (!resample) downPrev.set(down);
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) { ost[row + i] = O_UNINHABITED; continue; }
    const s = stA[stO + i];
    const dn = s === S_COLLAPSED || (s === S_FALLEN && gd[i] === 1) ? 1 : 0;
    down[i] = dn;
    if (dn) { if (!downPrev[i]) downDay[i] = t; } else if (downDay[i] >= 0) downDay[i] = -1;
    const a = annDay[i];
    const ann = a >= 0 && a <= t;
    let o;
    if (!ann) o = O_NONE;
    else if (s === S_COLLAPSED) o = O_NODATA;
    else if (s === S_FALLEN) o = O_FALLEN;
    else if (s === S_LOCKDOWN) o = O_LOCKDOWN;
    else if (s === S_CLEARED) o = O_CLEARED;
    else { o = O_OUTBREAK; if (s !== S_DETECTED) this._viol++; } // announced and CLEAN or HIDDEN: invariant I7 fails
    ost[row + i] = o | (flA ? (flA[i] & PUBLIC_FLAGS) << 4 : 0);
    if (!ann) continue;
    const fd = fallDay[i];
    const reporting = !dn && !(s === S_FALLEN && fd < t);
    if (pubDay[i] !== t) {
      let kind = 0;
      if (nrep[i] === 0) kind = KIND_A;
      else if (downPrev[i] && !dn && reporting) kind = KIND_D;
      else if (s === S_FALLEN && fd === t && !dn) kind = KIND_C;
      else if (reporting && wd === off[i]) kind = KIND_B;
      if (kind) {
        if (stF < 0) {
          const P = this.sim.params; // read on each report day: surveillance can change mid-run
          stF = 1 - K.STEALTH_K * P.stealth;
          svF = Math.pow(P.surveillance, K.SURV_POW);
        }
        this._publish(i, t, kind, stF, svF);
      }
    }
    const de = deaths[i];
    sumC += pubCases(casesRaw[i], de); sumD += de; sumA += active[i];
    if (reporting) rep++; else nod++;
    if (o === O_FALLEN) { kf++; if (!point[i]) kfr++; }
  }
  this._wCases[t] = sumC; this._wDeaths[t] = sumD; this._wActive[t] = sumA; this._wHumans[t] = this._W0 - sumC;
  this._wReporting[t] = rep; this._wNoData[t] = nod; this._wKnownFallen[t] = kf; this._wKnownFallenRule[t] = kfr;
};

// Report k of country i, published on day t under rule `kind` (plan section 3.5).
Observer.prototype._publish = function (i, t, kind, stF, svF) {
  const n = this._n, k = this._nrep[i];
  let dd, ddD;
  if (kind === KIND_A || kind === KIND_D) { dd = t; ddD = t; this._t0[i] = t; }
  else {
    dd = t - this._lagC[i]; if (dd < this._asOf[i]) dd = this._asOf[i];
    ddD = t - this._lagD[i]; if (ddD < this._asOfD[i]) ddD = this._asOfD[i];
  }
  const e = rampE(t - this._t0[i]);
  let ac = this._baseC[i] * stF * svF * (1 - (1 - RAMP0_C) * e);
  if (!(ac < A_CAP)) ac = A_CAP;
  let ad = this._baseD[i] * (1 - (1 - RAMP0_D) * e);
  if (!(ad < A_CAP)) ad = A_CAP;
  const si = this._seedI[i], m = 3 * k;
  const jc = Math.exp(NOISE * (2 * (hash32(si, m) / TWO32) - 1));
  const jd = Math.exp(NOISE * (2 * (hash32(si, m + 1) / TWO32) - 1));
  const ja = Math.exp(NOISE * (2 * (hash32(si, m + 2) / TWO32) - 1));
  const sl = (dd % RING) * n + i, slD = (ddD % RING) * n + i;
  const Vd = this._rV[sl], Dd = this._rD[slD], Ad = this._rA[sl];
  let dV = Vd - this._vRep[i]; if (!(dV > 0)) dV = 0;
  let dD = Dd - this._dRep[i]; if (!(dD > 0)) dD = 0;
  let ic = ac * dV * jc; if (!(ic < dV)) ic = dV;
  let id = ad * dD * jd; if (!(id < dD)) id = dD;
  const cap = A_CAP * Ad;
  let act = ac * Ad * ja; if (!(act < cap)) act = cap;
  const cr = this._casesRaw[i] + ic, de = this._deaths[i] + id;
  this._casesRaw[i] = cr; this._deaths[i] = de; this._active[i] = act;
  if (Vd > this._vRep[i]) this._vRep[i] = Vd;
  if (Dd > this._dRep[i]) this._dRep[i] = Dd;
  this._asOf[i] = dd; this._asOfD[i] = ddD; this._pubDay[i] = t; this._kind[i] = kind;
  if (k === 0) { this._vAnn[i] = Vd; this._firstCases[i] = pubCases(cr, de); }
  if (k >= this._cap) this._grow();
  const q = i * this._cap + k;
  this._logPub[q] = t; this._logAsOf[q] = dd; this._logAsOfD[q] = ddD; this._logCases[q] = cr; this._logDeaths[q] = de; this._logActive[q] = act;
  this._nrep[i] = k + 1;
};

// Doubles the log's capacity per country (never needed on the shipped engine: plan section 3.8's bound).
Observer.prototype._grow = function () {
  const n = this._n, c0 = this._cap, c1 = 2 * c0;
  const re = (A) => { const B = new A.constructor(n * c1); for (let i = 0; i < n; i++) B.set(A.subarray(i * c0, i * c0 + c0), i * c1); return B; };
  this._logPub = re(this._logPub); this._logAsOf = re(this._logAsOf); this._logAsOfD = re(this._logAsOfD);
  this._logCases = re(this._logCases); this._logDeaths = re(this._logDeaths); this._logActive = re(this._logActive);
  this._cap = c1;
};

// The latest report of country i published on or before day d: its log index, or −1.
Observer.prototype._at = function (i, d) {
  const m = this._nrep[i], q0 = i * this._cap, P = this._logPub;
  if (m === 0 || P[q0] > d) return -1;
  let lo = 0, hi = m - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (P[q0 + mid] <= d) lo = mid; else hi = mid - 1; }
  return lo;
};

// What the public saw on `day` (clamped to the observer's days): every country's latest report published on or before
// it, the public status and the public flags. Cached until the next sample.
Observer.prototype.view = function (day) {
  let d = Math.floor(+day);
  if (!(d <= this.lastDay)) d = this.lastDay;
  if (!(d >= 0)) d = 0;
  if (this._vObj && this._vDay === d) return this._vObj;
  const n = this._n, pop0 = this._pop0, ost = this._ost, row = d * n;
  const cases = new Float64Array(n), deaths = new Float64Array(n), active = new Float64Array(n), humans = new Float64Array(n);
  const status = new Uint8Array(n), flags = new Uint8Array(n), asOf = new Int16Array(n), pub = new Int16Array(n);
  const cur = d === this.lastDay;
  for (let i = 0; i < n; i++) {
    const b = ost[row + i];
    status[i] = b & 15; flags[i] = b >> 4;
    let cr = 0, de = 0, ac = 0, ao = -1, pb = -1, any = false;
    if (cur) {
      if (this._nrep[i] > 0) { any = true; cr = this._casesRaw[i]; de = this._deaths[i]; ac = this._active[i]; ao = this._asOf[i]; pb = this._pubDay[i]; }
    } else {
      const k = this._at(i, d);
      if (k >= 0) {
        const q = i * this._cap + k;
        any = true; cr = this._logCases[q]; de = this._logDeaths[q]; ac = this._logActive[q]; ao = this._logAsOf[q]; pb = this._logPub[q];
      }
    }
    const c = any ? pubCases(cr, de) : 0, hu = pop0[i] - c;
    cases[i] = c; deaths[i] = de; active[i] = ac; humans[i] = hu > 0 ? hu : 0; asOf[i] = ao; pub[i] = pb;
  }
  this._vDay = d;
  this._vObj = {cases, deaths, active, humans, status, flags, asOf, pub};
  return this._vObj;
};

// Every report of a country (copies, in order). Throws for an unknown key; a country without reports gives empty arrays.
Observer.prototype.reports = function (key) {
  const i = this._keyIndex.get(key);
  if (i === undefined) throw new Error("ZOfficial: unknown country key " + key);
  const m = this._nrep[i], q0 = i * this._cap;
  const pub = this._logPub.slice(q0, q0 + m), asOf = this._logAsOf.slice(q0, q0 + m);
  const cases = this._logCases.slice(q0, q0 + m), deaths = this._logDeaths.slice(q0, q0 + m), active = this._logActive.slice(q0, q0 + m);
  for (let k = 0; k < m; k++) cases[k] = pubCases(cases[k], deaths[k]);
  return {pub, asOf, cases, deaths, active};
};

// A deep copy for a clone of the simulation taken on the observer's latest day.
Observer.prototype.clone = function (sim2) {
  if (!sim2 || typeof sim2 !== "object" || sim2.day !== this.lastDay)
    throw new Error("ZOfficial: obs.clone needs a clone of the simulation taken on the observer's day " + this.lastDay);
  const o = Object.create(Observer.prototype);
  for (const k of Object.keys(this)) { const v = this[k]; o[k] = ArrayBuffer.isView(v) ? v.slice() : v; }
  o.sim = sim2;
  o._vDay = -1; o._vObj = null;
  o._linkWorld();
  return o;
};

// The truth against the reports on the outcome day E (plan section 3.9).
Observer.prototype.reveal = function () {
  const sim = this.sim, st = sim.state, n = this._n, ended = sim.endedAt, out = sim.outcome;
  let E = ended ? ended.day : (out ? out.day : sim.day);
  if (E > this.lastDay) E = this.lastDay;
  if (E < 0) E = 0;
  // V and Dt of every country on day E
  let V, Dt;
  if (this._snapDay === E) { V = this._snapV; Dt = this._snapD; }
  else if (E === this.lastDay) { V = this._curV; Dt = this._curD; }
  else if (E > this.lastDay - RING) { const o = (E % RING) * n; V = this._rV.subarray(o, o + n); Dt = this._rD.subarray(o, o + n); }
  else { V = this._curV; Dt = this._curD; }
  const annDay = st.announceDay, fallDay = st.fallDay, firstDay = st.firstDay, detectDay = st.detectDay, gd = sim._govDown;
  const inhab = this._inhab, point = this._point, pop0 = this._pop0, keys = this._keys, ost = this._ost, row = E * n;
  let tf = 0, tfr = 0;
  const gaps = [], coverups = [];
  const silent = {count: 0, victims: 0, fell: 0, coveredUp: 0}, frozen = {count: 0, cases: 0, victims: 0};
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const fd = fallDay[i], fell = fd >= 0 && fd <= E;
    if (fell) { tf++; if (!point[i]) tfr++; }
    const a = annDay[i], ann = a >= 0 && a <= E;
    if (!ann) {
      const f0 = firstDay[i];
      if (f0 >= 0 && f0 <= E) {
        silent.count++; silent.victims += V[i];
        if (fell) silent.fell++;
        const dt = detectDay[i];
        if (dt >= 0 && dt <= E) silent.coveredUp++;
      }
      continue;
    }
    const k = this._at(i, E);
    const q = i * this._cap + k;
    const cr = k >= 0 ? this._logCases[q] : 0, de = k >= 0 ? this._logDeaths[q] : 0, c = k >= 0 ? pubCases(cr, de) : 0;
    // ratio null: the published cases are the 1-case floor alone (neither the counted cases nor the dead reach 1)
    if (pop0[i] >= 1e6) gaps.push({key: keys[i], cases: c, victims: V[i], ratio: cr < 1 && de < 1 ? null : V[i] / c, _i: i});
    const dt = detectDay[i];
    if (dt >= 0 && a > dt) coverups.push({key: keys[i], detectDay: dt, announceDay: a, days: a - dt, victims: this._vAnn[i], firstReport: this._firstCases[i], _i: i});
    // frozen on day E: announced and not reporting (contact lost, or fallen before E), as the world's noData counts
    const o = ost[row + i] & 15;
    if (o === O_NODATA || (o === O_FALLEN && (fd < E || gd[i] === 1))) { frozen.count++; frozen.cases += c; frozen.victims += V[i]; }
  }
  gaps.sort((x, y) => (y.victims - y.cases) - (x.victims - x.cases) || x._i - y._i);
  coverups.sort((x, y) => y.victims - x.victims || x._i - y._i);
  const strip = (r) => { delete r._i; return r; };
  let sv = 0;
  for (let i = 0; i < n; i++) sv += V[i];
  const trueDead = this._tD[E];
  return {day: E,
    world: {cases: [this._wCases[E], sv], deaths: [this._wDeaths[E], trueDead],
      fallen: [this._wKnownFallen[E], tf], fallenRule: [this._wKnownFallenRule[E], tfr]},
    gaps: gaps.slice(0, 5).map(strip), coverups: coverups.map(strip), silent, frozen};
};

function observe(sim) {
  const obs = new Observer(sim);
  obs.sample();
  return obs;
}

const ZOfficial = {
  VERSION: "1", CONSTANTS, OSTATUS, OSTATUS_LABEL,
  observe, lagOf, caseShare, deathShare,
  // exposed for tests (P6-1): the observer's own hash32 and its copies of the engine's status and flag codes
  _internal: {hash32, STATUS, FLAG, PUBLIC_FLAGS}
};
return ZOfficial;});
