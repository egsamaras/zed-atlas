// Calibration prototype (not the deliverable). Mirrors the SPEC model closely.
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = require('node:url').fileURLToPath(new URL('..', import.meta.url)).replace(/[\\/]$/, ''); // the repository root, found from this file's own location
const topojson = require(ROOT + '/node_modules/topojson-client');

const topo = JSON.parse(fs.readFileSync(ROOT + '/data/countries-110m.json'));
const rows = JSON.parse(fs.readFileSync(ROOT + '/data/countries.json'));
const geoms = topo.objects.countries.geometries;
const keyOf = g => g.id ?? g.properties.name;
const rowBy = Object.fromEntries(rows.map(r => [r.key, r]));
const C = geoms.map((g, i) => ({ ...rowBy[keyOf(g)], index: i }));
const n = C.length;
const nb = topojson.neighbors(geoms);
const idx = Object.fromEntries(C.map((c, i) => [c.key, i]));
const UNINH = new Set(['010', '260']);
const inhab = C.map(c => !UNINH.has(c.key));

function hav(a, b) { const R = 6371, r = Math.PI / 180; const dLa = (b.lat - a.lat) * r, dLo = (b.lon - a.lon) * r; const h = Math.sin(dLa / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLo / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); }

// land edges
const land = C.map(() => new Map());
nb.forEach((list, i) => list.forEach(j => { if (inhab[i] && inhab[j]) { land[i].set(j, 'land'); } }));
C.forEach((c, i) => (c.extraLinks || []).forEach(k => { const j = idx[k]; if (j == null || !inhab[i] || !inhab[j]) return; if (!land[i].has(j)) land[i].set(j, 'link'); if (!land[j].has(i)) land[j].set(i, 'link'); }));
// air (real airports)
const APT = JSON.parse(fs.readFileSync(ROOT + '/data/airports.json'));
const aptsOf = C.map(c => APT.filter(a => a.key === c.key));
C.forEach((c, i) => { if (!aptsOf[i].length && c.airPaxM > 0) aptsOf[i] = [{ iata: '', lat: c.capital.lat, lon: c.capital.lon, paxM: c.airPaxM }]; });
const air = C.map(() => []);
const TOPK = +(process.env.TOPK || 24);
for (let i = 0; i < n; i++) {
  if (!inhab[i] || !(C[i].airPaxM > 0)) continue;
  const ws = [];
  for (let j = 0; j < n; j++) { if (j === i || !inhab[j] || !(C[j].airPaxM > 0)) continue; let w = 0, best = 0, bd = 0; for (const p of aptsOf[i]) for (const q of aptsOf[j]) { const d = hav(p, q); const k = p.paxM * q.paxM / (d + 300); w += k; if (k > best) { best = k; bd = d; } } ws.push([j, w, bd]); }
  ws.sort((a, b) => b[1] - a[1]); const top = ws.slice(0, TOPK); const tot = top.reduce((s, x) => s + x[1], 0);
  const fI = 1 / (1 + Math.pow(C[i].areaKm2 / 1.5e6, 0.8)); const D = 1e6 * C[i].airPaxM / 730 * fI;
  air[i] = top.map(([j, w, d]) => ({ j, perDay: D * w / tot, km: d }));
}
function mulberry(s) { return function () { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function poisson(rng, l) { if (l <= 0) return 0; if (l < 30) { const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= rng(); } while (p > L); return k - 1; } const u1 = rng() || 1e-12, u2 = rng(); const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); return Math.max(0, Math.round(l + Math.sqrt(l) * z)); }
function binom(rng, nn, p) { if (nn <= 0 || p <= 0) return 0; if (p >= 1) return nn; if (nn < 64) { let k = 0; for (let t = 0; t < nn; t++) if (rng() < p) k++; return k; } const m = nn * p, sd = Math.sqrt(m * (1 - p)); const u1 = rng() || 1e-12, u2 = rng(); const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); return Math.min(nn, Math.max(0, Math.round(m + sd * z))); }

export const PRESETS = {
  shambler: { beta0: 0.55, incubDays: 1, toughness: 1, halfLife: 120, coldTol: 0.2, stealth: 0.2, mobility: 0.5, lethality: 0.15, reanim: 0.02 },
  sprinter: { beta0: 1.1, incubDays: 0.05, toughness: 0.7, halfLife: 21, coldTol: 0.3, stealth: 0, mobility: 1, lethality: 0.1, reanim: 0.0 },
  lurker: { beta0: 0.85, incubDays: 8, toughness: 1.1, halfLife: 150, coldTol: 0.4, stealth: 0.9, mobility: 0.3, lethality: 0.05, reanim: 0.02 },
  revenant: { beta0: 0.55, incubDays: 2, toughness: 1.5, halfLife: 365, coldTol: 0.8, stealth: 0.3, mobility: 0.4, lethality: 0.4, reanim: 0.1 },
};
const RESP = { surveillance: 1, military: 1, travelPolicy: 1 };

export function run(P, seed, pzKey, opts = {}) {
  const K = Object.assign({ fellCountries: 0.5, fellFrac: 0.1, smax: 0.12, capCoef: 2e-5, prepDays: 20, prepW: 0.6, alpha0: 0.30, h: 0.6, omega0: 0.15, kmax: 0.5, theta0: 0.01, sub: 4, maxDays: 730, startMonth: 3, verbose: false }, opts);
  const pr = Object.assign({}, RESP, P);
  const S = new Float64Array(n), E1 = new Float64Array(n), E2 = new Float64Array(n), Z = new Float64Array(n), Cc = new Float64Array(n), X = new Float64Array(n);
  const status = new Uint8Array(n), disc = new Uint8Array(n).fill(1), first = new Int16Array(n).fill(-1), det = new Int16Array(n).fill(-1);
  const airClosedAt = new Int16Array(n).fill(-1), borderClosedAt = new Int16Array(n).fill(-1), lockAt = new Int16Array(n).fill(-1), fallDay = new Int16Array(n).fill(-1);
  const lowDays = new Int16Array(n);
  const rngs = C.map((_, i) => mulberry((seed * 2654435761 + (i + 1) * 0x9E3779B9) >>> 0));
  const pop0 = C.map((c, i) => inhab[i] ? c.pop : 0);
  for (let i = 0; i < n; i++) { S[i] = pop0[i]; if (!inhab[i]) status[i] = 7; }
  const W = pop0.reduce((a, b) => a + b, 0);
  const pz = idx[pzKey]; const n0 = K.n0 || 5; S[pz] -= n0; E1[pz] += n0; status[pz] = 1; first[pz] = 0;
  const cc = C.map(c => { const u = c.urbanPct / 100, dens = c.pop / Math.max(c.areaKm2, 1); return Math.min(1.8, Math.max(0.5, (0.55 + 0.9 * u) * Math.pow(dens / 60, 0.12))); });
  const q = C.map(c => 0.3 + 0.7 * (1 - c.urbanPct / 100));
  const G = C.map(c => Math.log(1 + c.gunsPer100 / 10) / Math.log(13));
  const reach = C.map(c => Math.min(1, 300 / Math.sqrt(c.areaKm2 / Math.PI)));
  const amp = C.map(c => Math.min(16, Math.max(0, 0.28 * Math.abs(c.capital.lat) - 2)) * (c.island ? 0.5 : 1));
  const startDoy = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334][K.startMonth - 1];
  let globalAlertDay = -1, outcome = null;
  const rho2 = 2 / pr.incubDays;
  let maxZ = 0, peakDay = 0; const events = [];
  const ramp = (t0, t) => t0 < 0 || t < t0 ? 0 : 1 - Math.exp(-(t - t0) / 3);
  for (let day = 1; day <= K.maxDays; day++) {
    const doy = (startDoy + day) % 365;
    // policy
    for (let i = 0; i < n; i++) {
      if (!inhab[i]) continue;
      const P_ = S[i] + E1[i] + E2[i] + Z[i] || 1; const z = Z[i] / P_; const c = C[i]; const g = c.govIndex;
      if (status[i] === 1) {
        const rdd = globalAlertDay >= 0 && day > globalAlertDay ? 1 - Math.exp(-(day - globalAlertDay) * (0.2 + g) / K.prepDays) : 0; const alert = 1 + 3 * rdd;
        const haz = K.theta0 * (0.15 + c.healthIndex) * alert * (1 - 0.8 * pr.stealth) * pr.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));
        if (rngs[i]() < 1 - Math.exp(-haz)) { status[i] = 2; det[i] = day; if (globalAlertDay < 0) globalAlertDay = day + 2; events.push([day, 'det', c.iso3]); }
      }
      const lag = Math.round(2 + 8 * (1 - g));
      if (status[i] >= 2 && status[i] <= 4) {
        if (pr.travelPolicy >= 1 && airClosedAt[i] < 0) airClosedAt[i] = det[i] + lag;
      }
      if (pr.travelPolicy >= 3 && globalAlertDay >= 0 && airClosedAt[i] < 0) airClosedAt[i] = globalAlertDay + lag;
      if (pr.travelPolicy >= 1 && borderClosedAt[i] < 0) { for (const [j] of land[i]) if (status[j] >= 2 && status[j] <= 6 && det[j] >= 0) { borderClosedAt[i] = day + lag; break; } }
      if (status[i] === 2 && z > 1e-5 && lockAt[i] < 0) { lockAt[i] = day + Math.round(1 + 4 * (1 - g)); }
      if (status[i] === 2 && lockAt[i] >= 0 && day >= lockAt[i]) { status[i] = 3; events.push([day, 'lock', c.iso3]); }
      if ((status[i] === 2 || status[i] === 3) && z > 0.03 + 0.12 * g + 0.05 * c.milIndex) { status[i] = 4; lowDays[i] = 0; events.push([day, 'collapse', c.iso3]); }
      if (status[i] === 4) { if (z < 1e-3) { if (++lowDays[i] >= 30) { status[i] = 3; events.push([day, 'rebuild', c.iso3]); } } else lowDays[i] = 0; }
    }
    // local
    for (let i = 0; i < n; i++) {
      if (!inhab[i]) continue;
      const M = E1[i] + E2[i] + Z[i] + Cc[i];
      if (M === 0) continue;
      const c = C[i], g = c.govIndex, H = c.healthIndex;
      const T = c.tempC - amp[i] * Math.sign(c.capital.lat) * Math.cos(2 * Math.PI * (doy - 15) / 365);
      const freeze = 1 / (1 + Math.exp(T / 3)); const cold = 1 - 0.85 * (1 - pr.coldTol) * freeze;
      const mu = Math.LN2 / pr.halfLife * Math.pow(2, (Math.max(T, -10) - 15) / 10);
      const st = status[i]; const collapsed = st === 4;
      const rd = globalAlertDay >= 0 && day > globalAlertDay ? 1 - Math.exp(-(day - globalAlertDay) * (0.2 + g) / K.prepDays) : 0;
      const resp = Math.max(K.prepW * rd, ramp(det[i], day));
      const pi = 0.15 * g * resp + (st === 3 ? 0.25 * g * ramp(lockAt[i], day) : 0);
      const panic = collapsed ? 1.15 : 1;
      const beta = pr.beta0 * cc[i] * cold * (1 - pi) * panic;
      const m = st === 3 ? 1 : 0.3 + 0.3 * rd;
      const F = collapsed ? 0.5 + 0.5 * G[i] : 0.8 + 0.45 * G[i] + 0.5 * c.milIndex * m * pr.military;
      const alpha = K.alpha0 * F / pr.toughness;
      const kappa = collapsed ? 0 : K.kmax * H * (0.3 + 0.7 * g) * resp * (st === 3 ? 1.5 : 1) * (1 - 0.7 * pr.stealth);
      const sig = collapsed ? 0 : K.smax * (0.3 + 0.7 * g) * resp * (st === 3 ? 1.5 : 1); const zcap = K.capCoef * pop0[i] * (0.2 + g) * (0.2 + H) * pr.military;
      const omega = K.omega0 * (collapsed ? 0.15 : (0.3 + 0.7 * g));
      const zeta = pr.reanim, phi = pr.lethality, h = K.h;
      const dt = 1 / K.sub; const rng = rngs[i];
      if (disc[i] && M > 100) disc[i] = 0;
      for (let s = 0; s < K.sub; s++) {
        const Pm = S[i] + E1[i] + E2[i] + Z[i]; if (Pm <= 0) break;
        const Hm = S[i] + E1[i] + E2[i];
        const lamS = beta * (Z[i] / Pm) * Math.pow(S[i] / pop0[i], q[i]);
        const kz = alpha * Hm / Pm;
        if (!disc[i]) {
          const fS = S[i] * (1 - Math.exp(-lamS * dt));
          const r1 = rho2 + kappa, f1 = E1[i] * (1 - Math.exp(-r1 * dt));
          const f2 = E2[i] * (1 - Math.exp(-r1 * dt));
          const cap = sig / (1 + Z[i] / zcap); const rz = kz + mu + cap, fz = Z[i] * (1 - Math.exp(-rz * dt));
          const rc = zeta + omega, fc = Cc[i] * (1 - Math.exp(-rc * dt));
          S[i] -= fS; E1[i] += (1 - phi) * fS - f1; E2[i] += f1 * rho2 / r1 - f2; Z[i] += f2 * rho2 / r1 - fz + (rc > 0 ? fc * zeta / rc : 0);
          Cc[i] += phi * fS + (rz > 0 ? fz * (1 - h) * kz / rz : 0) - fc;
          X[i] += f1 * kappa / r1 + f2 * kappa / r1 + (rz > 0 ? fz * (h * kz + mu + cap) / rz : 0) + (rc > 0 ? fc * omega / rc : 0);
        } else {
          const kS = Math.min(S[i], poisson(rng, S[i] * (1 - Math.exp(-lamS * dt)))); const kSC = binom(rng, kS, phi);
          const r1 = rho2 + kappa; const l1 = binom(rng, E1[i], 1 - Math.exp(-r1 * dt)), l1x = binom(rng, l1, kappa / r1);
          const l2 = binom(rng, E2[i], 1 - Math.exp(-r1 * dt)), l2x = binom(rng, l2, kappa / r1);
          const cap = sig / (1 + Z[i] / zcap); const rz = kz + mu + cap; const lz = binom(rng, Z[i], 1 - Math.exp(-rz * dt)); const lzc = rz > 0 ? binom(rng, lz, (1 - h) * kz / rz) : 0;
          const rc = zeta + omega; const lc = binom(rng, Cc[i], 1 - Math.exp(-rc * dt)); const lcz = rc > 0 ? binom(rng, lc, zeta / rc) : 0;
          S[i] -= kS; E1[i] += kS - kSC - l1; E2[i] += l1 - l1x - l2; Z[i] += l2 - l2x - lz + lcz; Cc[i] += kSC + lzc - lc; X[i] += l1x + l2x + (lz - lzc) + (lc - lcz);
        }
      }
      const M2 = E1[i] + E2[i] + Z[i] + Cc[i];
      if (!disc[i] && M2 < 30) { // stochastic rounding, residue into S
        disc[i] = 1;
        for (const A of [E1, E2, Z, Cc]) { const f = Math.floor(A[i]); const r = A[i] - f; const v = rng() < r ? f + 1 : f; S[i] += A[i] - v; A[i] = v; }
        if (S[i] < 0) S[i] = 0;
      }
      if (disc[i] && E1[i] + E2[i] + Z[i] + Cc[i] === 0 && status[i] !== 6 && status[i] !== 5) { events.push([day, status[i] === 1 ? 'fizzle' : 'clear', c.iso3]); status[i] = 6; }
      if (status[i] !== 5 && S[i] + E1[i] + E2[i] < 0.01 * pop0[i]) { status[i] = 5; fallDay[i] = day; events.push([day, 'fall', c.iso3]); }
    }
    // travel
    if (K.noTravel) { let zz=0; for (let i=0;i<n;i++) zz+=Z[i]; if (zz>maxZ){maxZ=zz;peakDay=day;} continue; }
    const dE1 = new Float64Array(n), dE2 = new Float64Array(n), dZ = new Float64Array(n);
    const intro = (i, j, mode, k1, k2, kz) => {
      dE1[i] -= k1; dE2[i] -= k2; dZ[i] -= kz; dE1[j] += k1; dE2[j] += k2; dZ[j] += kz;
      if ((k1 + k2 + kz) > 0 && (status[j] === 0 || (status[j] === 6))) { if (status[j] === 0) { status[j] = 1; first[j] = day; events.push([day, 'seed-' + mode, C[j].iso3, C[i].iso3]); } else { status[j] = det[j] >= 0 ? 2 : 1; } }
    };
    for (let i = 0; i < n; i++) {
      if (!inhab[i]) continue; const Ei = E1[i] + E2[i]; const st = status[i];
      if (Ei <= 0 && Z[i] <= 0) continue;
      const g = C[i].govIndex;
      const aOut = st === 4 ? 0.02 : (airClosedAt[i] >= 0 && day >= airClosedAt[i] ? 1 - (0.7 + 0.29 * g) : 1);
      if (Ei > 0) for (const e of air[i]) {
        const j = e.j; const cj = C[j]; const sj = status[j];
        const aIn = sj === 4 ? 0.02 : (airClosedAt[j] >= 0 && day >= airClosedAt[j] ? 1 - (0.7 + 0.29 * cj.govIndex) : 1);
        const rdj = globalAlertDay >= 0 && day > globalAlertDay ? 1 - Math.exp(-(day - globalAlertDay) * (0.2 + cj.govIndex) / K.prepDays) : 0; const scr = rdj * (pr.travelPolicy >= 2 ? 0.6 : 0.35) * cj.healthIndex * (1 - pr.stealth);
        const rate = e.perDay / pop0[i] * aOut * aIn * (1 - scr);
        if (rate <= 0) continue;
        if (disc[i] || disc[j]) { const k = Math.min(Math.floor(Ei), poisson(rngs[j], rate * Ei)); if (k > 0) { const k2 = Math.min(k, Math.floor(E2[i])); intro(i, j, 'air', k - k2, k2, 0); } }
        else intro(i, j, 'air', rate * E1[i], rate * E2[i], 0);
      }
      const deg = land[i].size; if (!deg) continue;
      for (const [j, mode] of land[i]) {
        const cj = C[j]; const bc = borderClosedAt[j] >= 0 && day >= borderClosedAt[j];
        const refugee = st === 4 ? 3 : 1;
        const rE = 2e-3 * reach[i] / deg * refugee * (bc ? 1 - (0.6 + 0.35 * cj.govIndex) : 1);
        const rZ = 0.004 * pr.mobility * reach[i] / deg * (mode === 'link' ? 0.25 : 1) * (bc ? (status[j] === 3 ? 1 - 0.6 * cj.milIndex : 1 - 0.25 * cj.milIndex) : 1);
        if (disc[i] || disc[j]) {
          const kE = Math.min(Math.floor(Ei), poisson(rngs[j], rE * Ei)); const kZ = Math.min(Math.floor(Z[i]), poisson(rngs[j], rZ * Z[i]));
          if (kE + kZ > 0) { const k2 = Math.min(kE, Math.floor(E2[i])); intro(i, j, mode, kE - k2, k2, kZ); }
        } else intro(i, j, mode, rE * E1[i], rE * E2[i], rZ * Z[i]);
      }
    }
    for (let i = 0; i < n; i++) { E1[i] = Math.max(0, E1[i] + dE1[i]); E2[i] = Math.max(0, E2[i] + dE2[i]); Z[i] = Math.max(0, Z[i] + dZ[i]); if (dE1[i] || dE2[i] || dZ[i]) { if (disc[i]) { /* integer flows keep ints */ } } }
    // world
    let hum = 0, zz = 0, M = 0;
    for (let i = 0; i < n; i++) { hum += S[i] + E1[i] + E2[i]; zz += Z[i]; M += E1[i] + E2[i] + Z[i] + Cc[i]; }
    if (zz > maxZ) { maxZ = zz; peakDay = day; }
    if (K.trace && day % K.trace === 0) console.log(day, (hum / W).toFixed(3), (zz / 1e6).toFixed(2) + 'M', status.reduce((a, s) => a + (s > 0 && s !== 7 ? 1 : 0), 0), status.reduce((a, s) => a + (s === 5), 0), status.reduce((a, s) => a + (s === 4), 0));
    if (M === 0) { outcome = { type: 'contained', day }; break; }
    let nf = 0; for (let i = 0; i < n; i++) if (status[i] === 5) nf++;
    if (hum < K.fellFrac * W || nf >= K.fellCountries * 175) { outcome = { type: 'fell', day }; break; }
  }
  let hum = 0; for (let i = 0; i < n; i++) hum += S[i] + E1[i] + E2[i];
  const reached = status.reduce((a, s, i) => a + (first[i] >= 0 ? 1 : 0), 0);
  return { outcome: outcome || { type: 'survived', day: K.maxDays }, humFrac: hum / W, maxZ, peakDay, reached, fallen: status.reduce((a, s) => a + (s === 5), 0), events, first, det, status };
}
export { C, idx };
