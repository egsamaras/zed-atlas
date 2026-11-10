// Package 14 (plan 4.2): unit tests of what the page's start relies on. Stage 1: P14-1 and P14-2. Only the zombie
// strains Shambler and Sprinter and the disease presets 0 and 1 of PRESET_ORDER (COVID-19-like and 2009 H1N1-like) run;
// every P code is made here from one of those two, and each decoded one is checked to map back to index 0 or 1.
// The page's own region and code helpers are evaluated from src/app.js (sliced by their opening lines), as terms.test
// evaluates renderStart. P14-1 runs in a child process under SPEC A24's --no-maglev-escape-analysis; the child's first
// line states the flags in effect, which the test checks, as test/identity.test.mjs does. Stage 2 (plan 4.2): P14-3 to P14-6,
// the result of a change, luck, the change log and the outcomes; P14-4 and P14-5 share one child under the same flag.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { buildZData } from '../tools/zdata.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FLAG = '--no-maglev-escape-analysis';
const ZSim = createRequire(import.meta.url)('../src/sim.js'), PG = ZSim.PATHOGEN;
const world = ZSim.createWorld(await buildZData({ root: ROOT, quiet: true }));
const app = readFileSync(new URL('../src/app.js', import.meta.url), 'utf8').split('\n');
const at = (p) => { const i = app.findIndex((l) => l.startsWith(p)); assert.ok(i >= 0, `src/app.js has ${p.trim()}`); return i; };
const fn = (name) => { const i = at(`  function ${name}(`); return app.slice(i, app.indexOf('  }', i) + 1).join('\n'); };
const page = { ZSim, PGE: PG, world };
vm.runInNewContext([`let NR = ${world.nR};`, ...['isPgParams', 'isSplit', 'rFirstOf', 'rEndOf', 'rCount'].map((n) => app[at(`  const ${n} = `)]),
  ...['defRegion', 'startRegion', 'toKey', 'decodeCode', 'encodeCode'].map(fn),
  'Object.assign(globalThis, { decodeCode, encodeCode, defRegion, rCount });'].join('\n'), page);

// Stage 2 (plan 2.2.1, plan 2.2.5): the batch's helpers, "Was it luck?"'s replay and the end card's categories, evaluated
// from src/app.js into the same context, with ZTerms (zombie mode's words are the page's own ZW, equal to its zombie values).
const ZT = createRequire(import.meta.url)('../src/terms.js');
const blk = (p) => { const i = at(p); return app.slice(i, app.indexOf('  };', i) + 1).join('\n'); };
Object.assign(page, { PGK: PG.CONSTANTS, ZT, MODE: 'zombie' });
vm.runInContext(["const pg = () => MODE === 'pathogen', T = (k, p) => ZT.t('pathogen', k, p);",
  ...['MINUS', 'clamp', 'clamp01', 'cap1', 'simDone', 'applyCh', 'PF_RNG', 'pfFut', 'pfAt', 'pfMed', 'pfPts', 'W'].map((n) => app[at(`  const ${n} = `)]), blk('  const ZW = {'),
  ...['fmtPct', 'pfLuck', 'pfCmp', 'pfOut', 'pfSay', 'pfOne', 'endCat', 'endTitle', 'replayOf', 'seedOpts'].map(fn),
  'Object.assign(globalThis, { pfLuck, pfCmp, pfOut, pfSay, pfOne, endCat, endTitle, replayOf, applyCh, pfFut, W, ZW, simDone, PF_RNG });'].join('\n'), page);
// A light copy, as the page's lightClone makes the ghost and the snapshot (no per-country history).
const light = (s) => { const h = s.hist; s.hist = null; try { return s.clone(); } finally { s.hist = h; } };
// Array-like members two sims share (Map, Set and arrays, typed or not), walked through their plain objects; the world's
// own read-only caches, which any two sims of one world share, are what two fresh sims share.
function shared(a, b, path = '', out = [], seen = new Set()) {
  if (!a || typeof a !== 'object' || seen.has(a)) return out;
  seen.add(a);
  for (const k of Object.keys(a)) {
    const v = a[k];
    if (!v || typeof v !== 'object' || k === 'world' || !b) continue;
    if (Array.isArray(v) || ArrayBuffer.isView(v) || v instanceof Map || v instanceof Set) { if (b[k] === v) out.push(path + k); }
    else shared(v, b[k], path + k + '.', out, seen);
  }
  return out;
}

const LEVERS = { zombie: ['surveillance', 'military', 'travelPolicy', 'cordons'], pathogen: ['surveillance', 'military', 'travelPolicy', 'cordons', 'orders'] };
const META = (mode, k) => (mode === 'pathogen' ? PG.PARAM_META : ZSim.PARAM_META).find((m) => m.key === k);
const IN = [PG.PRESET_ORDER[0], PG.PRESET_ORDER[1]];
const inSample = (params) => [0, 1].includes(PG.PRESET_ORDER.indexOf(PG.presetOf(params)));
const BRA = '076', bra = world.indexOf(BRA), DEF = page.defRegion(bra), OTHER = (DEF + 1) % page.rCount(bra);
// A form's params as setupParams makes them: a strain or a preset, the start month and the defaults' World response
// (a disease's Stay-at-home is its pre-selection).
function form(mode, id) {
  const lv = (D) => Object.fromEntries(LEVERS[mode].map((k) => [k, D[k]]));
  if (mode === 'zombie') return { ...ZSim.PRESETS[id].params, startMonth: 3, ...lv(ZSim.DEFAULT_PARAMS) };
  return { model: 'pathogen', ...PG.PRESETS[id].params, startMonth: 3, ...lv(PG.DEFAULT_PARAMS), orders: PG.ordersFor(PG.PRESETS[id].params).level };
}

if (process.env.P14_CHILD === 'P14-1') {
  // P14-1's work, in the child: for each lever, one step up from its default and down to its lowest step (Travel policy
  // Open, Stay-at-home Never), a run rebuilt at day 0 as the page's rebuild0 does (the run's params0 with the new level,
  // its seed, patient zero, region and seed count) against a fresh start from the rebuilt run's params0 and one from the
  // code that the page encodes for it, over 200 days: each day's totals and statuses, then the final state. (G1-RI-22) With
  // day-0 orders re-applied in their order after the seeding, as startRun does for Replay, New seed and the rebuild, the
  // rebuild also equals a Replay (a fresh start from its params0 with the same orders), and the orders change most runs.
  if (process.execArgv.includes(FLAG)) console.log(`p14: running under ${FLAG} (process.execArgv ${JSON.stringify(process.execArgv)})`);
  const t0 = Date.now(), bad = [];
  let cases = 0, days = 0, moved = 0, ordMoved = 0;
  const ORDERS0 = [{ key: BRA, kind: 'air', v: 'closed' }, { key: '356', kind: 'border', v: 'closed' }];
  const withOrders = (params, seed, region) => { const s = build(params, seed, region); ORDERS0.forEach((o) => s.setOverride(o.key, { [o.kind]: o.v })); return s; };
  const build = (params, seed, region) => { const s = ZSim.createSim(world, params, seed >>> 0, { history: true }); s.seedOutbreak(BRA, 5, { region }); return s; };
  const today = (s) => [s.day, ...Object.keys(s.history).map((k) => s.history[k][s.day]), ...s.state.status, ...s.state.flags].join();
  const hash = (s) => {
    const h = createHash('sha256');
    for (const k of Object.keys(s.history).sort()) h.update(Buffer.from(s.history[k].buffer));
    for (const k of Object.keys(s.hist || {}).sort()) if (s.hist[k]) h.update(Buffer.from(s.hist[k].buffer));
    return h.update(JSON.stringify(s.events)).digest('hex');
  };
  for (const [mode, ids] of [['zombie', ['sprinter', 'shambler']], ['pathogen', IN]]) {
    for (const key of LEVERS[mode]) {
      for (const dir of [1, -1]) {
        const id = ids[dir > 0 ? 0 : 1], steps = META(mode, key).steps, P = form(mode, id), seed = 20261024 + cases, region = cases % 2 ? OTHER : DEF;
        let from = steps.indexOf(P[key]), to = dir > 0 ? from + 1 : 0;
        if (to >= steps.length) { from--; to--; }
        if (to === from) from = 1;
        const tag = `${mode} ${key} ${steps[from]} to ${steps[to]}`;
        const old = build({ ...P, [key]: steps[from] }, seed, region);
        const re = build({ ...old.params, [key]: steps[to] }, old.seed, region);
        const fresh = build({ ...re.params }, re.seed, region);
        const code = page.encodeCode(BRA, re.seed, { ...re.params }, region), dec = page.decodeCode(code);
        if (!dec || (mode === 'pathogen' && !inSample(dec.params))) { bad.push(`${tag}: the code does not decode to preset 0 or 1`); continue; }
        if (re.params[key] !== steps[to] || old.params[key] !== steps[from]) bad.push(`${tag}: the level did not change`);
        const coded = build(dec.params, dec.seed, dec.region);
        const reO = withOrders({ ...old.params, [key]: steps[to] }, old.seed, region), rpO = withOrders({ ...reO.params }, reO.seed, region);
        cases++;
        for (let d = 0; d <= 200; d++) {
          if (d) for (const s of [old, re, fresh, coded, reO, rpO]) if (!s.outcome) s.step();
          const a = today(re);
          if (a !== today(fresh) || a !== today(coded)) { bad.push(`${tag}: day ${re.day} differs`); break; }
          if (today(reO) !== today(rpO)) { bad.push(`${tag}: with day-0 orders, day ${reO.day} differs`); break; }
          days++;
        }
        const h = hash(re);
        if (h !== hash(fresh) || h !== hash(coded)) bad.push(`${tag}: the final state differs`);
        if (hash(reO) !== hash(rpO)) bad.push(`${tag}: with day-0 orders, the final state differs`);
        if (h !== hash(old)) moved++;
        if (hash(reO) !== h) ordMoved++;
      }
    }
  }
  console.log(JSON.stringify({ cases, days, moved, ordMoved, bad, ms: Date.now() - t0 }));
} else if (process.env.P14_CHILD === 'P14-45') {
  // P14-4's and P14-5's work, in one child under A24's flag (each test checks the flag line and its own part). P14-4: from
  // a run at day 30, the page's pfLuck pairs are the same twice; a pair's two sides start with equal streams (each element)
  // and no shared array object, and step alike for 60 days without the change; the rewritten streams differ from the
  // snapshot's, element from element and pair from pair. P14-5: a run with day-0 orders and three changes on later days
  // (World response levels and orders), replayed by the page's replayOf with the run's seed, equals the run on every day
  // (world totals) and at its end (outcome and state); on another seed it does not.
  if (process.execArgv.includes(FLAG)) console.log(`p14: running under ${FLAG} (process.execArgv ${JSON.stringify(process.execArgv)})`);
  const t0 = Date.now(), p4 = { cases: 0, bad: [], diff: 0 }, p5 = { cases: 0, bad: [], days: 0, other: 0 };
  const build = (params, seed) => { const s = ZSim.createSim(world, params, seed >>> 0, { history: true }); s.seedOutbreak(BRA, 5, { region: DEF }); return s; };
  const totals = (s) => Object.keys(s.history).map((k) => s.history[k][s.day]).join();
  const state = (s) => JSON.stringify([s.day, ...Object.keys(s.state).sort().map((k) => (s.state[k] ? Array.from(s.state[k]) : null))]);
  const fresh = shared(build(form('zombie', 'sprinter'), 1), build(form('zombie', 'sprinter'), 2)).sort().join();
  const CASES = [['zombie', 'sprinter', { key: 'travelPolicy', kind: 'p', v: 3 }], ['zombie', 'shambler', { key: '356', kind: 'air', v: 'closed' }],
    ['pathogen', IN[0], { key: 'orders', kind: 'p', v: 3 }], ['pathogen', IN[1], { key: BRA, kind: 'border', v: 'closed' }]];
  for (const [mode, id, ch] of CASES) {
    const tag = `${mode} ${mode === 'zombie' ? id : 'preset ' + IN.indexOf(id)}`, live = build(form(mode, id), 20261101 + p4.cases);
    if (mode === 'pathogen' && !inSample(live.params)) { p4.bad.push(tag + ': not preset 0 or 1'); continue; }
    live.runTo(30);
    const snap = light(live), seed = live.seed, step = (s, n) => { for (let d = 0; d < n && !page.simDone(s); d++) s.step(1); return s; };
    const pair = (p) => { const A = page.pfLuck(snap, seed, 3, p), B = A.clone(); page.applyCh(B, ch); return [step(A, 120), step(B, 120)].map((s) => totals(s) + '|' + state(s)); };
    for (const p of [0, 1]) if (pair(p).join() !== pair(p).join()) p4.bad.push(`${tag}: pair ${p} differs between two batches`);
    const A = page.pfLuck(snap, seed, 3, 0), B = A.clone(), A1 = page.pfLuck(snap, seed, 3, 1);
    for (const k of page.PF_RNG) {
      const a = A[k], b = B[k], s0 = snap[k], a1 = A1[k];
      if (!a.length) continue;
      if (a === b || a.join() !== b.join()) p4.bad.push(`${tag}: ${k} not equal and apart on the two sides`);
      let same0 = 0, same1 = 0;
      for (let i = 0; i < a.length; i++) { if (a[i] === s0[i]) same0++; if (a[i] === a1[i]) same1++; }
      if (same0 > a.length / 100 || same1 > a.length / 100 || new Set(a).size < a.length * 0.99) p4.bad.push(`${tag}: ${k} not rewritten element by element and pair by pair`);
    }
    const sh = shared(A, B).sort().join();
    if (sh !== fresh) p4.bad.push(`${tag}: the two sides share ${sh || 'nothing'} (two fresh sims share ${fresh})`);
    step(A, 60); step(B, 60);
    if (totals(A) + state(A) !== totals(B) + state(B)) p4.bad.push(`${tag}: the two sides part without the change`);
    const C = page.pfLuck(snap, seed, 3, 0), D = C.clone(); page.applyCh(D, ch); step(C, 120); step(D, 120);
    if (totals(C) + state(C) !== totals(D) + state(D)) p4.diff++;
    p4.cases++;
    // P14-5: the run's log replayed with its seed
    const r = { params0: { ...form(mode, id) }, pz: BRA, region: DEF, seedCount: 5, seed: 7000 + p5.cases, log: [] };
    const run = build(r.params0, r.seed), add = (c) => { page.applyCh(run, c); r.log.push({ day: run.day, ...c }); };
    add({ key: BRA, kind: 'air', v: 'closed' });
    const plan = { 12: { key: 'military', kind: 'p', v: 2 }, 25: { key: '356', kind: 'border', v: 'closed' }, 40: { key: 'travelPolicy', kind: 'p', v: 0 } };
    const x = page.replayOf(r, r.seed), y = page.replayOf(r, r.seed + 1);
    let ok = true, apart = false;
    for (;;) {
      if (plan[run.day]) add(plan[run.day]);
      const a = !page.simDone(run) && run.step(1), b = x.step();
      y.step();
      if (a !== b || totals(run) !== totals(x.s)) { ok = false; p5.bad.push(`${tag}: the replay parts on day ${run.day}`); break; }
      if (totals(run) !== totals(y.s)) apart = true;
      if (!a) break;
      p5.days++;
    }
    if (ok && (JSON.stringify(run.outcome) !== JSON.stringify(x.s.outcome) || state(run) !== state(x.s))) p5.bad.push(`${tag}: the replay's end differs`);
    if (r.log.length !== 4 || r.log.some((c, k) => k && c.day !== +Object.keys(plan)[k - 1])) p5.bad.push(`${tag}: the log is not the four changes on their days`);
    if (apart) p5.other++;
    p5.cases++;
  }
  console.log(JSON.stringify({ p4, p5, ms: Date.now() - t0 }));
} else {
  // P14-4 and P14-5 share one child run under A24's flag.
  let child = null;
  const p45 = () => child || (child = new Promise((done) => execFile(process.execPath, [FLAG, fileURLToPath(import.meta.url)],
    { cwd: ROOT, env: Object.fromEntries(Object.entries({ ...process.env, P14_CHILD: 'P14-45' }).filter(([k]) => k !== 'NODE_TEST_CONTEXT')), maxBuffer: 1 << 24, timeout: 120000 },
    (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut }))));
  const flagged = async () => {
    const { code, stdout, stderr } = await p45(), lines = stdout.trimEnd().split('\n');
    assert.match(lines[0], /^p14: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"/,
      `the child does not report running under ${FLAG} (exit ${code}):\n${stdout}${stderr}`);
    assert.equal(code, 0, stderr);
    return JSON.parse(lines[lines.length - 1]);
  };
  test('P14-1. day 0: for each World response lever, both ways, a day-0 rebuild with the new starting level equals a fresh start from the new params0 and from the code it encodes, over 200 days (daily totals, statuses, final state), and with day-0 orders re-applied a rebuild equals a Replay; under A24\'s flag', async () => {
    const { code, stdout, stderr } = await new Promise((done) => execFile(process.execPath, [FLAG, fileURLToPath(import.meta.url)],
      { cwd: ROOT, env: Object.fromEntries(Object.entries({ ...process.env, P14_CHILD: 'P14-1' }).filter(([k]) => k !== 'NODE_TEST_CONTEXT')), maxBuffer: 1 << 24, timeout: 120000 },
      (err, out, errOut) => done({ code: err ? (err.code ?? err.signal) : 0, stdout: out, stderr: errOut })));
    const lines = stdout.trimEnd().split('\n');
    assert.match(lines[0], /^p14: running under --no-maglev-escape-analysis \(process\.execArgv \[[^\]]*"--no-maglev-escape-analysis"/,
      `the child does not report running under ${FLAG} (exit ${code}):\n${stdout}${stderr}`);
    const res = JSON.parse(lines[lines.length - 1]);
    console.log(`# P14-1: ${res.cases} cases, ${res.days} compared days, ${res.moved} differing from the run before the change, ${res.ordMoved} changed by the day-0 orders, ${res.ms} ms`);
    assert.deepEqual(res.bad, []);
    assert.equal(res.cases, 2 * (LEVERS.zombie.length + LEVERS.pathogen.length));
    assert.ok(res.moved > res.cases / 2, 'the new levels change most runs');
    assert.ok(res.ordMoved > res.cases / 2, 'the day-0 orders change most runs');
    assert.equal(code, 0, stderr);
  });

  test('P14-2. codes: every starting level round-trips through the page\'s encoder and decoder in Z2, Z3, P1 and P2; Z1 decodes Cordons as Off; invalid codes stay refused', () => {
    let n = 0;
    const kinds = [['zombie', 'shambler', DEF, 'Z2'], ['zombie', 'sprinter', OTHER, 'Z3'], ['pathogen', IN[0], DEF, 'P1'], ['pathogen', IN[1], OTHER, 'P2']];
    const refused = [];
    for (const [mode, id, region, fmt] of kinds) {
      for (const key of LEVERS[mode]) {
        for (const v of META(mode, key).steps) {
          const p = { ...form(mode, id), [key]: v }, code = page.encodeCode(BRA, 77, p, region), d = page.decodeCode(code);
          assert.match(code, new RegExp(`^${fmt}-BRA-`), `${mode} ${key} ${v}`);
          assert.ok(d && d.pz === BRA && d.seed === 77 && d.region === region, code);
          if (mode === 'pathogen') assert.ok(inSample(d.params), `${code}: preset 0 or 1`);
          for (const k of LEVERS[mode]) assert.equal(d.params[k], p[k], `${code}: ${k}`);
          assert.equal(page.encodeCode(d.pz, d.seed, d.params, d.region), code, `${code}: round trip`);
          n++;
        }
      }
      // a World response digit past its lever's last step (Travel policy's, the twelfth digit) is refused
      const code = page.encodeCode(BRA, 77, form(mode, id), region), parts = code.split('-');
      parts[3] = parts[3].slice(0, 11) + 'Z' + parts[3].slice(12);
      refused.push(parts.join('-'));
    }
    const steps = (mode) => LEVERS[mode].reduce((t, k) => t + META(mode, k).steps.length, 0);
    assert.equal(n, 2 * steps('zombie') + 2 * steps('pathogen'));
    const z1 = page.decodeCode('Z1-ISL-5-7556225324512');
    assert.equal(z1.params.cordons, 0);
    assert.equal(page.encodeCode(z1.pz, z1.seed, z1.params, z1.region), 'Z2-ISL-5-75562253245102');
    for (const bad of [...refused, 'Z2-ISL-5-7556225324510', 'Z1-ISL-5-755622532451', 'Z4-ISL-5-75562253245102', 'Z2-ATA-5-75562253245102', 'P1-BRA-5-0', '', null])
      assert.equal(page.decodeCode(bad), null, String(bad));
  });

  test('P14-3. the wording rule: the common day (ended futures keep their final figure), rounded figures, the 5-of-5 rule and both templates in both modes, the points deciding the direction and figures shown alike being no change, on fixed inputs (the page\'s own helpers)', () => {
    const W0 = world.W0;
    const fut = (t, day, f, c = t === 'fell' ? 0 : t === 'contained' ? 3 : 1) => ({ t, c, day, y: Float64Array.from({ length: day + 1 }, (_, d) => f(d) * W0) });
    const mode = (m) => { page.MODE = m; return m === 'pathogen'; };
    const one = (p1, what, kept) => page.pfOne({ what, kept, P: page.MODE === 'pathogen', p1 });
    // zombie mode's words are ZTerms' zombie values
    for (const [k, v] of Object.entries(page.ZW)) assert.equal(v, ZT.STRINGS.zombie[k], k);
    // the common day: the first day a future fell (not each future's own end) ...
    let P = mode('zombie'), r = page.pfCmp([[fut('fell', 100, () => 0.52), fut('fell', 180, (d) => (d <= 100 ? 0.74 : 0.4))]], P);
    assert.deepEqual([r.D, r.pp[0].pts, r.pp[0].dir], [100, 22, 1], 'compared on day 100, not at each end (−12)');
    // ... else the latest end day, a future that ended sooner keeping its final figure, and a change of outcome moves the pair
    r = page.pfCmp([[fut('contained', 200, () => 0.99), fut('survived', 730, (d) => (d < 300 ? 0.99 : 0.5))]], P);
    assert.deepEqual([r.D, r.pp[0].a, r.pp[0].b, r.pp[0].dir], [730, 99, 50, -1]);
    r = page.pfCmp([[fut('fell', 90, () => 0.52), fut('survived', 730, () => 0.52)]], P);
    assert.deepEqual([r.D, r.pp[0].pts, r.pp[0].dir], [90, 0, 1], 'up: the world did not fall, its figure the same');
    assert.equal(one([fut('fell', 105, () => 0.5165), fut('fell', 105, () => 0.5245)], "Mongolia's flight ban"),
      "Mongolia's flight ban, in this one future: 52% of humans left by day 105, against 52% without it (no change). One future can differ by luck alone.");
    assert.equal(one([fut('fell', 99, () => 0.52), fut('fell', 99, () => 0.47)], 'Hot-zone cordons', 'with nationwide cordons kept'),
      'Hot-zone cordons, in this one future: 47% of humans left by day 99, against 52% with nationwide cordons kept (−5 points). One future can differ by luck alone.');
    assert.equal(one([fut('fell', 106, () => 0.52), fut('fell', 187, (d) => (d <= 106 ? 0.74 : 0.4))], 'Nationwide cordons'),
      'Nationwide cordons, in this one future: 74% of humans left by day 106, against 52% without it (+22 points). The world still fell, 81 days later. One future can differ by luck alone.');
    // five pairs: all fell, the first on day 106; with the plan's figures, in its two zombie templates
    const five = (P2, aT, aDays, aF, bT, bDays, bF) => [0, 1, 2, 3, 4].map((k) => [fut(aT, aDays[k], () => aF[k]), fut(bT, bDays[k], () => bF[k])]);
    const say = (what, from, pairs) => { const b = { what, from, P, pairs }; return page.pfSay(b, page.pfCmp(pairs, P)); };
    let pairs = five(P, 'fell', [106, 110, 108, 107, 109], [0.52, 0.52, 0.52, 0.52, 0.52], 'fell', [107, 106, 109, 108, 110], [0.49, 0.51, 0.52, 0.54, 0.57]);
    assert.equal(say("Iceland's flight ban", 20, pairs), "Iceland's flight ban: not clear from 5 futures. Run with and without it on the same luck from day 20, it changed humans left by day 106 by −3 to +5 points (2 up, 2 down, 1 within a point). Its effect was not the same in every future: it may be small, or depend on luck.");
    pairs = five(P, 'fell', [106, 107, 108, 106, 109], [0.52, 0.52, 0.52, 0.52, 0.52], 'fell', [186, 187, 188, 186, 189], [0.71, 0.73, 0.74, 0.75, 0.76]);
    assert.equal(say('Nationwide cordons', 20, pairs), 'Nationwide cordons: in 5 of 5 futures from day 20, more humans were left by day 106: +19 to +24 points (median +22). The world still fell in all 5, about 80 days later.');
    // the 5-of-5 rule: four up and one within a point is not clear; five down is; a change of outcome counts as a move
    const rule = (bF, bT = 'fell') => page.pfCmp(five(P, 'fell', [100, 100, 100, 100, 100], [0.5, 0.5, 0.5, 0.5, 0.5], bT, [120, 120, 120, 120, 120], bF), P).clear;
    assert.deepEqual([rule([0.51, 0.52, 0.53, 0.54, 0.502]), rule([0.49, 0.48, 0.47, 0.46, 0.45]), rule([0.51, 0.52, 0.53, 0.54, 0.5], 'survived')], [false, true, true]);
    // disease mode: replays, the share ever infected, deaths and peaks not compared; down is fewer infected
    P = mode('pathogen');
    pairs = five(P, 'survived', [730, 730, 730, 730, 730], [0.3, 0.3, 0.3, 0.3, 0.3], 'survived', [730, 730, 730, 730, 730], [0.16, 0.25, 0.27, 0.29, 0.3]);
    assert.equal(say('Fortress travel policy', 30, pairs), 'Fortress travel policy: not clear from 5 replays. Run with and without it on the same luck from day 30, it changed the share ever infected by day 730 by −14 to 0 points (4 down, 1 within a point; deaths and peaks not compared). Its effect was not the same in every replay: it may be small, or depend on luck.');
    pairs = five(P, 'survived', [730, 730, 730, 730, 730], [0.3, 0.3, 0.3, 0.3, 0.3], 'contained', [300, 280, 310, 290, 305], [0.05, 0.05, 0.05, 0.05, 0.05]);
    assert.equal(say('Stay-at-home orders set to Early', 30, pairs), 'Stay-at-home orders set to Early: in 5 of 5 replays from day 30, the share ever infected was lower by day 730: −25 points (median −25; deaths and peaks not compared). With it: contained 5; without it: still spreading 5.');
    assert.equal(one([fut('survived', 730, () => 0.16), fut('survived', 730, () => 0.14)], 'Fortress travel policy'),
      'Fortress travel policy, in this one replay: 14% of people ever infected by day 730, against 16% without it (−2 points; deaths and peaks not compared). One replay can differ by luck alone.');
    // (RI-G2R0-1) the points decide the direction whenever they differ: an epidemic over with a larger share against one still
    // spreading reads higher, and the dead gone with fewer humans against a long night reads fewer; with the same rounded
    // figure, a change between two categories of one engine type at the bound still moves the pair
    const futc = (t, c, day, v) => fut(t, day, () => v, c), same5 = (a, b) => [0, 1, 2, 3, 4].map(() => [a, b]);
    assert.equal(say('Fortress travel policy', 30, same5(futc('survived', 1, 730, 0.4), futc('contained', 2, 400, 0.6))),
      'Fortress travel policy: in 5 of 5 replays from day 30, the share ever infected was higher by day 730: +20 points (median +20; deaths and peaks not compared). With it: epidemic over 5; without it: still spreading 5.');
    r = page.pfCmp([[futc('contained', 3, 200, 0.0099), futc('contained', 2, 300, 0.0101)]], P);
    assert.deepEqual([r.pp[0].pts, r.pp[0].dir], [0, 1], 'Contained against Epidemic over at the bound');
    // (RI-G2R0-4) two figures shown alike at the bound are no change
    assert.equal(one([futc('contained', 3, 200, 0.004), futc('contained', 3, 200, 0.006)], 'A flight ban'),
      'A flight ban, in this one replay: <1% of people ever infected by day 200, against <1% without it (no change; deaths and peaks not compared). One replay can differ by luck alone.');
    P = mode('zombie');
    assert.equal(say('Military response ×2', 6, same5(futc('survived', 1, 730, 0.6), futc('contained', 2, 400, 0.4))),
      'Military response ×2: in 5 of 5 futures from day 6, fewer humans were left by day 730: −20 points (median −20). With it: the dead are gone 5; without it: long night 5.');
    r = page.pfCmp([[futc('contained', 3, 200, 0.991), futc('contained', 2, 200, 0.989)]], P);
    assert.deepEqual([r.pp[0].pts, r.pp[0].dir], [0, -1], 'Contained against The dead are gone at the bound');
    assert.equal(one([futc('contained', 3, 200, 0.994), futc('contained', 3, 200, 0.996)], 'A flight ban'),
      'A flight ban, in this one future: >99% of humans left by day 200, against >99% without it (no change). One future can differ by luck alone.');
    // (stage 5, SK1-3, RF-2, RI-G2R0-5, rcU1-1) every pair within a point: no difference, no talk of luck; one pair off by a point or by an
    // outcome stays not clear; the later fall still said
    pairs = five(P, 'fell', [106, 106, 106, 106, 106], [0.52, 0.52, 0.52, 0.52, 0.52], 'fell', [106, 106, 106, 106, 106], [0.524, 0.518, 0.52, 0.52, 0.52]);
    assert.equal(say("The Falkland Islands' flight ban", 20, pairs), "The Falkland Islands' flight ban: no difference seen in 5 futures. Run with and without it on the same luck from day 20, humans left by day 106 stayed within a point in all 5.");
    pairs = five(P, 'fell', [106, 106, 106, 106, 106], [0.52, 0.52, 0.52, 0.52, 0.52], 'fell', [110, 111, 112, 110, 111], [0.52, 0.52, 0.52, 0.52, 0.52]);
    assert.equal(say('A flight ban', 20, pairs), 'A flight ban: no difference seen in 5 futures. Run with and without it on the same luck from day 20, humans left by day 106 stayed within a point in all 5. The world still fell in all 5, about 5 days later.');
    pairs = five(P, 'fell', [106, 106, 106, 106, 106], [0.52, 0.52, 0.52, 0.52, 0.52], 'fell', [106, 106, 106, 106, 106], [0.52, 0.52, 0.52, 0.52, 0.53]);
    assert.match(say('A flight ban', 20, pairs), /^A flight ban: not clear from 5 futures\. .*\(1 up, 4 within a point\)\. Its effect was not the same in every future/);
    assert.match(say('Fortress', 30, same5(futc('contained', 3, 200, 0.991), futc('contained', 2, 200, 0.989))), /^Fortress: in 5 of 5 futures from day 30, fewer humans were left/, 'a change of outcome at the same rounded figure is a move');
    P = mode('pathogen');
    assert.equal(say('Lax travel policy', 30, same5(futc('survived', 1, 730, 0.3), futc('survived', 1, 730, 0.3))), 'Lax travel policy: no difference seen in 5 replays. Run with and without it on the same luck from day 30, the share ever infected by day 730 stayed within a point in all 5 (deaths and peaks not compared).');
    P = mode('zombie');
    // the ghost's labels and their note, and the running state, in both modes
    const words = (m) => { mode(m); return [page.W('ghost.label', { what: 'nationwide cordons', pct: '52%' }) + page.W('ghost.note'), page.W('ghost.kept', { kept: 'with nationwide cordons kept', pct: '86%' }), page.W('pf.wait', { what: 'Nationwide cordons', k: 3 })]; };
    assert.deepEqual(words('zombie'), ['This future without nationwide cordons: 52% left (one future; see the result for five)', 'This future with nationwide cordons kept: 86% left', 'Nationwide cordons: checking against luck (3 of 5 futures)…']);
    assert.deepEqual(words('pathogen'), ['This replay without nationwide cordons: 52% infected (one replay; see the result for five)', 'This replay with nationwide cordons kept: 86% infected', 'Nationwide cordons: checking against luck (3 of 5 replays)…']);
    page.MODE = 'zombie';
  });

  test('P14-4. luck: in both modes the paired futures are deterministic, the two sides of a pair share luck up to the change and no array object, and the rewritten streams differ by element and by pair; under A24\'s flag', async () => {
    const { p4 } = await flagged();
    console.log(`# P14-4: ${p4.cases} cases, ${p4.diff} in which the change parts the two sides within 120 days`);
    assert.deepEqual(p4.bad, []);
    assert.equal(p4.cases, 4);
    assert.ok(p4.diff >= 3, 'the change parts the sides');
  });

  test('P14-5. the change log: replaying a run\'s log (day-0 orders, World response levels and orders on later days) with its own seed reproduces the run, day by day and at its end; under A24\'s flag', async () => {
    const { p5, ms } = await flagged();
    console.log(`# P14-5: ${p5.cases} runs, ${p5.days} compared days, ${p5.other} parted by another seed; the child took ${ms} ms`);
    assert.deepEqual(p5.bad, []);
    assert.equal(p5.cases, 4);
    assert.equal(p5.other, 4, 'another seed is another run');
  });

  test('P14-6. outcomes: DM-2\'s classification of fixed end states into the end card\'s own categories (endTitle\'s rule), in both modes', () => {
    const W0 = world.W0, C = PG.CONSTANTS.CONTAINED_FRAC;
    const o = (type, day, s) => ({ type, day, summary: s });
    const cases = {
      zombie: [[o('fell', 99, { humansLeftFrac: 0.4 }), 0, 'The world fell.'], [o('survived', 730, { humansLeftFrac: 0.5 }), 1, 'The long night.'],
        [o('contained', 200, { humansLeftFrac: 0.6 }), 2, 'The dead are gone.'], [o('contained', 150, { humansLeftFrac: 0.995 }), 3, 'Contained.']],
      pathogen: [[o('fell', 18, { pathogen: { everInfected: 0.95 * W0 } }), 0, 'Run stopped.'], [o('survived', 730, { pathogen: { everInfected: 0.3 * W0 } }), 1, 'Still spreading.'],
        [o('contained', 300, { pathogen: { everInfected: 2 * C * W0 } }), 2, 'The epidemic is over.'], [o('contained', 188, { pathogen: { everInfected: C * W0 } }), 3, 'Contained.'],
        [o('contained', 60, { pathogen: { everInfected: 0.1 * C * W0 } }), 3, 'Contained.']],
    };
    const names = { zombie: ['Fell', 'Long night', 'The dead are gone', 'Contained'], pathogen: ['Run stopped', 'Still spreading', 'Epidemic over', 'Contained'] };
    for (const [m, list] of Object.entries(cases)) {
      page.MODE = m;
      for (const [x, cat, title] of list) {
        assert.equal(page.endCat(x, m === 'pathogen'), cat, `${m} ${x.type}`);
        assert.equal(page.endTitle(x), `${title} Day ${x.day}.`, `${m} ${x.type}: the end card's title`);
      }
      assert.deepEqual([0, 1, 2, 3].map((i) => page.W('odds.s' + i)), names[m], m + ': the categories\' names');
    }
    page.MODE = 'zombie';
  });
}
