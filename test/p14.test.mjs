// Package 14 (plan 4.2): unit tests of what the page's start relies on. Stage 1: P14-1 and P14-2. Only the zombie
// strains Shambler and Sprinter and the disease presets 0 and 1 of PRESET_ORDER (COVID-19-like and 2009 H1N1-like) run;
// every P code is made here from one of those two, and each decoded one is checked to map back to index 0 or 1.
// The page's own region and code helpers are evaluated from src/app.js (sliced by their opening lines), as terms.test
// evaluates renderStart. P14-1 runs in a child process under SPEC A24's --no-maglev-escape-analysis; the child's first
// line states the flags in effect, which the test checks, as test/identity.test.mjs does.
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
} else {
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
}
