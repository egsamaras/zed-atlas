#!/usr/bin/env node
// Zed Atlas smoke test: drives dist/preview.html in headless Chrome.
//
//   node tools/smoke.mjs [--shots DIR] [--no-shots] [--url URL] [--chrome PATH] [--headful]
//
// It builds nothing: run `npm run build` first. It loads the page from file://
// with the real CDN scripts and Google Fonts, checks the demo, layout at three
// widths, reduced motion, an interaction script and the end card, saves
// screenshots, prints one PASS/FAIL line per check and exits non-zero on any FAIL.
// Realism package 3 (SPEC §7.6 U-2 to U-5): small countries' dots, the counts over the
// mapped countries, Denying and sea crossings, and the "How it works" guide.
// Package 4 (SPEC §7.6 U4-2 to U4-8): region dots (shown, sized, inside their countries, never overlapping), the
// region tooltip and pointer rule, the Regions list, "Start in" and Z3 codes, the guide's Regions section and fresh
// scores, the wording rule (region text only inside [data-regional]) and the Odds panel's 10 futures. The four items the
// user approved (SPEC-HISTORY §12.17): a US start seeds the busiest airport's region, arcs into split countries end at the region
// holding their arrival airport, and the guide words decision D1 (the failed pre-registered slope) plainly.
// Package 5 (SPEC §5.8, SPEC-HISTORY §13.6.1): U5-1, the guide's "Near limit" pills, and U5-2, the survivor-tail row's 72 seeds.
// Both pass only on a build whose scores carry the package-5 fields (tools/realism-v7.json).
// Package 6 (SPEC §5.9): fog of war, U6-1 … U6-10, last and in a browser context of their own (so every check above runs
// with fog off): the toggle, fog off unchanged and the same outbreak either way, the map, the surfaces, the dispatches,
// the reveal, phones and themes, the guide's sub-section and frames, a leak scan, and an observer that throws.
// --fog-only runs just these, and package 7's two fog checks, U7-12 and U7-13.
// Package 7 (SPEC §5.6, §7.6): the route from patient zero. U7-1 and U7-2 in every end-card check (the chain's heading
// and its clickable steps, against the outcome's chain); U7-3 to U7-10 on pages of their own (a Sprinter from the United
// Kingdom run to its end, the same run live, the heading's two cases, a phone); U7-11 on a tablet, in a browser context
// of its own (it switches fog on); U7-12 and U7-13 last, with the fog checks: the route hidden in fog and its leak check. Package 8 (SPEC §7.6): U8-1 to U8-3 after the route checks.
// Package 9 (SPEC §7.6): U9-1, the panel's line on the report martial law was ordered on, and U9-2, the guide's new and
// changed lines, after U8-1 to U8-3; the fog leak scan (U6-9) also counts each order's reported figure as true-only.
//
//   node tools/smoke.mjs --futures N [--compare [PAGE]] [--url URL] [--chrome PATH]
//
// The paired futures mode (SPEC §7.7) runs instead of the checks. It opens N pairs of fresh headless-Chrome pages,
// one at a time: the candidate page (--url, default dist/preview.html) and a page built from the frozen v6 engine, the
// order within a pair alternating. Each page follows U4-8's steps (the demo paused at day 60, then a Lurker run from
// Brazil, seed 5, and "Run 10 futures" clicked twice); the time from the click to the batch's result line is measured
// inside the page. It prints each page's two batch times and each pair's ratios (candidate / v6), their medians, and the
// floors and goals of SPEC Appendix A18 as information. The v6 page is PAGE (a built preview.html, or the dist directory
// holding it) when given, else built here by build({root, outFile}) on a scratch copy of the page's sources outside the
// repository, with tools/baseline-v6/sim.js as src/sim.js, and deleted at the end. With --compare, each future's result
// (outcome and humans left) must also be identical between the two pages of every pair, or the run fails.

import puppeteer from 'puppeteer-core';
import { mkdir, mkdtemp, copyFile, readFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function parseArgs(argv) {
  const o = {
    shots: path.join(ROOT, 'shots'),
    url: pathToFileURL(path.join(ROOT, 'dist', 'preview.html')).href,
    chrome: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: true,
  };
  for (let k = 2; k < argv.length; k++) {
    const a = argv[k];
    if (a === '--shots') o.shots = path.resolve(argv[++k]);
    else if (a === '--no-shots') o.shots = null;
    else if (a === '--url') o.url = argv[++k];
    else if (a === '--chrome') o.chrome = argv[++k];
    else if (a === '--headful') o.headless = false;
    else if (a === '--futures') {
      o.futures = Number(argv[++k]);
      if (!Number.isInteger(o.futures) || o.futures < 1) { console.error('--futures needs a whole number of pairs, 1 or more'); process.exit(2); }
    } else if (a === '--compare') {
      o.compare = true;
      if (argv[k + 1] != null && !argv[k + 1].startsWith('--')) o.compareWith = argv[++k];
    } else if (a === '--fog-only') o.fogOnly = true;
    else if (a === '-h' || a === '--help') {
      console.log('usage: node tools/smoke.mjs [--shots DIR] [--no-shots] [--url URL] [--chrome PATH] [--headful] [--fog-only]\n' +
        '       node tools/smoke.mjs --futures N [--compare [PAGE]] [--url URL] [--chrome PATH] [--headful]');
      process.exit(0);
    } else { console.error('unknown argument: ' + a); process.exit(2); }
  }
  if (o.compare && !o.futures) { console.error('--compare is part of the paired futures mode: give --futures N too'); process.exit(2); }
  return o;
}

const opt = parseArgs(process.argv);
const results = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function check(name, ok, detail) {
  results.push({ name, ok: !!ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail != null && detail !== '' ? '  (' + detail + ')' : ''}`);
  return !!ok;
}
async function attempt(name, fn) {
  try { await fn(); } catch (e) { check(name, false, 'threw: ' + (e && e.message ? e.message.split('\n')[0] : e)); }
}

// ---------------------------------------------------------------- pages
const VIEW = {
  desktop: { width: 1440, height: 1000, deviceScaleFactor: 1 },
  tablet: { width: 1024, height: 800, deviceScaleFactor: 1 },
  phone: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};

// Counts frame() callbacks against real vsyncs, and collects long tasks (PER-1, PER-3).
function instrumentRaf() {
  const raf = window.requestAnimationFrame.bind(window);
  window.__frames = 0; window.__vsync = 0; window.__long = [];
  window.requestAnimationFrame = (cb) => raf((t) => { if (cb && cb.name === 'frame') window.__frames++; cb(t); });
  const tick = () => { window.__vsync++; raf(tick); };
  raf(tick);
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push(Math.round(e.duration)); }).observe({ type: 'longtask' }); } catch (e) { /* unsupported */ }
}

async function openPage(browser, label, { view = VIEW.desktop, dark = false, reduced = false, hash = '', instrument = false, block = null, url = opt.url, fog = null } = {}) {
  const page = await browser.newPage();
  if (instrument) await page.evaluateOnNewDocument(instrumentRaf);
  // Package 6: the viewer's fog-of-war choice before the page's first script (fog checks only, in their own context).
  if (fog != null) await page.evaluateOnNewDocument((v) => { try { localStorage.setItem('zed.fog', v); } catch (e) { /* ignore */ } }, fog ? '1' : '0');
  if (block) {
    await page.setRequestInterception(true);
    page.on('request', (r) => (r.url().includes(block) ? r.abort() : r.continue()));
  }
  const log = { errors: [], failed: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(`console.error: ${m.text()}`); });
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${e.message}`));
  page.on('requestfailed', (r) => { if (!block || !r.url().includes(block)) log.failed.push(`${r.url()} -> ${r.failure() ? r.failure().errorText : 'failed'}`); });
  page.on('response', (r) => {
    const u = r.url();
    if (!/^https?:/.test(u)) return;
    const s = r.status();
    if (s < 200 || s > 299) log.failed.push(`${u} -> HTTP ${s}`);
  });
  await page.setViewport(view);
  await page.emulateMediaFeatures([
    { name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' },
    { name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' },
  ]);
  await page.goto(url + hash, { waitUntil: 'load', timeout: 60000 });
  if (!block) await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  page._label = label;
  page._log = log;
  return page;
}

function reportLog(page) {
  const { errors, failed } = page._log;
  check(`[${page._label}] no console errors or page errors`, errors.length === 0, errors.slice(0, 3).join(' | '));
  check(`[${page._label}] every network request succeeded`, failed.length === 0, failed.slice(0, 3).join(' | '));
}

async function shot(page, name, full = false) {
  if (!opt.shots) return;
  const file = path.join(opt.shots, name + '.png');
  await page.screenshot({ path: file, fullPage: full });
  console.log(`      shot  ${path.relative(ROOT, file)}`);
}

const isVisible = (sel) => (page) => page.evaluate((s) => {
  const el = document.querySelector(s);
  return !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
}, sel);

async function waitFor(page, fn, arg, timeout = 5000) {
  try { await page.waitForFunction(fn, { timeout, polling: 50 }, arg); return true; } catch (e) { return false; }
}

async function noOverflow(page, label) {
  const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  check(`[${label}] no horizontal overflow at ${m.iw}px`, m.sw <= m.iw, `scrollWidth ${m.sw}, innerWidth ${m.iw}`);
}

// A viewport point inside the country's own path (not covered by anything else).
async function countryPoint(page, key) {
  await page.evaluate((k) => {
    const p = document.querySelector(`#map path.country[data-key="${k}"]`);
    if (!p) return;
    const r = p.getBoundingClientRect();
    if (r.top < 0 || r.bottom > window.innerHeight) p.scrollIntoView({ block: 'center' });
  }, key);
  return page.evaluate((k) => {
    const p = document.querySelector(`#map path.country[data-key="${k}"]`);
    if (!p) return null;
    const r = p.getBoundingClientRect();
    const tries = [[0.5, 0.5]];
    for (let a = 1; a < 8; a++) for (let b = 1; b < 8; b++) tries.push([a / 8, b / 8]);
    for (const [fx, fy] of tries) {
      const x = r.left + r.width * fx, y = r.top + r.height * fy;
      if (document.elementFromPoint(x, y) === p) return { x, y };
    }
    return null;
  }, key);
}

async function clickCountry(page, key) {
  const pt = await countryPoint(page, key);
  if (!pt) throw new Error(`no clickable point for country ${key}`);
  await page.mouse.click(pt.x, pt.y);
}

const simDay = (page) => page.evaluate(() => window.ZedDebug.sim.day);
// The focused element: its id, "row@KEY" for a table row button, else its class or tag.
const focusOf = (page) => page.evaluate(() => {
  const a = document.activeElement;
  if (!a || a === document.body) return 'BODY';
  const tr = a.closest('tr[data-key]');
  return a.id || (tr ? 'row@' + tr.getAttribute('data-key') : a.className || a.tagName);
});

// ---------------------------------------------------------------- checks
async function demoChecks(page) {
  const s = await page.evaluate(() => {
    const D = window.ZSim.DEMO, sim = window.ZedDebug.sim;
    const txt = (id) => (document.getElementById(id) || {}).textContent || '';
    return {
      day: sim.day, startDay: D.startDay,
      paths: document.querySelectorAll('#map path.country').length,
      antarctica: !!document.querySelector('#map path.country[data-key="010"]'),
      tinted: document.querySelectorAll('#map path.country:is(.st-1,.st-2,.st-3,.st-4,.st-5)').length,
      headline: txt('headline').trim(),
      tiles: ['tv-day', 'tv-humans', 'tv-zombies', 'tv-fallen', 'ts-day', 'ts-humans', 'ts-zombies', 'ts-fallen'].map((id) => [id, txt(id).trim()]),
      feed: document.querySelectorAll('#feed > li').length,
      demo: document.body.classList.contains('is-demo'),
      banner: !document.getElementById('demo-banner').hidden,
      playing: document.body.classList.contains('is-playing'),
      title: document.title,
      dayLabel: txt('day-label'),
    };
  });
  check('demo: sim.day >= DEMO.startDay', s.day >= s.startDay, `day ${s.day}, startDay ${s.startDay}`);
  check('map: 176 path.country, Antarctica not drawn', s.paths === 176 && !s.antarctica, `${s.paths} paths`);
  check('map: countries tinted on the first frame', s.tinted >= 8, `${s.tinted} tinted`);
  check('headline non-empty', s.headline.length > 0, s.headline);
  const empty = s.tiles.filter(([, t]) => !t).map(([id]) => id);
  check('tiles filled', empty.length === 0, empty.length ? 'empty: ' + empty.join(', ') : s.tiles.slice(0, 4).map(([, t]) => t).join(' | '));
  check('dispatch feed has items', s.feed > 0, `${s.feed} items`);
  check('demo mode: body.is-demo and banner visible', s.demo && s.banner);
  check('title is exactly "Zed Atlas"', s.title === 'Zed Atlas', s.title);
  check('day label reads "Day N · Month"', /^Day \d+ · [A-Z][a-z]+$/.test(s.dayLabel), s.dayLabel);
  check('demo autoplays', s.playing);
  const d0 = await simDay(page);
  await sleep(3000);
  const d1 = await simDay(page);
  check('day advances during 3 s of autoplay', d1 - d0 >= 5, `${d0} -> ${d1}`);
}

async function fontChecks(page) {
  await page.evaluate(() => document.fonts.ready);
  const f = await page.evaluate(() => {
    const loaded = new Set();
    document.fonts.forEach((x) => { if (x.status === 'loaded') loaded.add(x.family.replace(/["']/g, '')); });
    return [...loaded];
  });
  check('fonts: Archivo and Newsreader loaded', f.includes('Archivo') && f.includes('Newsreader'), f.join(', '));
}

async function interactionChecks(page) {
  // 1. Click a country -> panel.
  await attempt('click country -> #country panel with a name', async () => {
    await clickCountry(page, '276');
    const ok = await waitFor(page, () => !document.getElementById('country').hidden && document.getElementById('cp-name').textContent.trim().length > 0);
    const name = await page.evaluate(() => document.getElementById('cp-name').textContent);
    check('click country -> #country panel with a name', ok && name === 'Germany', name);
  });

  // 2. Start outbreak here.
  await attempt('#cp-start -> new outbreak at day 0 in that country', async () => {
    await page.click('#cp-start');
    const s = await page.evaluate(() => {
      const sim = window.ZedDebug.sim, i = sim.world.indexOf('276');
      const ev = sim.events.find((e) => e.type === 'outbreak');
      return { day: sim.day, first: sim.state.firstDay[i], via: sim.state.via[i], evKey: ev && ev.key, evDay: ev && ev.day,
        demo: document.body.classList.contains('is-demo'), banner: !document.getElementById('demo-banner').hidden };
    });
    check('#cp-start -> new outbreak at day 0 in that country',
      s.evKey === '276' && s.evDay === 0 && s.first === 0 && s.via === 1 && s.day <= 3 && !s.demo && !s.banner,
      `outbreak ${s.evKey} day ${s.evDay}, sim day ${s.day}, demo ${s.demo}`);
    // The quick start used the demo's strain; the panel keeps naming the strain on screen.
    const btn = await page.evaluate(() => document.getElementById('cp-start').textContent);
    check('after a quick start the panel still offers the strain on screen', btn === 'Start a Sprinter outbreak here', btn);
  });

  // 3. Setup drawer -> Lurker -> Start.
  await attempt('setup drawer: Lurker preset + Start', async () => {
    await page.click('#btn-setup');
    const open = await waitFor(page, () => !document.getElementById('setup').hidden);
    check('#btn-setup opens the drawer', open);
    // The form starts from the run on screen (Sprinter, patient zero Germany), not from its defaults.
    const form = await page.evaluate(() => ({ strain: (document.querySelector('#preset-options input:checked') || {}).value, pz: document.getElementById('pz-select').value }));
    check('setup drawer starts from the run on screen', form.strain === 'sprinter' && form.pz === '276', `${form.strain}, ${form.pz}`);
    await page.click('#preset-options label.preset:has(input[value="lurker"])');
    const radio = await page.evaluate(() => document.querySelector('#preset-options input[value="lurker"]').checked);
    check('Lurker preset radio checked', radio);
    await sleep(500);
    await shot(page, 'setup-drawer');
    // BEH-11: R / N / . / arrows inside the drawer must not replay, reseed or scrub the run behind it.
    await page.evaluate(() => { window.__run = window.ZedDebug.sim; });
    await page.focus('#seed-reroll');
    for (const k of ['r', 'n', '.', 'ArrowLeft']) await page.keyboard.press(k);
    const kept = await page.evaluate(() => ({ same: window.ZedDebug.sim === window.__run, view: window.ZedDebug.viewDay, day: window.ZedDebug.sim.day,
      drawer: !document.getElementById('setup').hidden }));
    check('shortcuts inside the setup drawer leave the run behind it alone', kept.same && kept.view === kept.day && kept.drawer,
      `same run ${kept.same}, view ${kept.view} of ${kept.day}`);
    // BEH-12: the scenario-code row announces load results in its own status line.
    const prev = await page.evaluate(() => ({ pz: document.getElementById('pz-select').value, seed: document.getElementById('seed-input').value }));
    await page.click('#code-input', { clickCount: 3 });
    await page.type('#code-input', 'not-a-code');
    await page.click('#code-load');
    const bad = await waitFor(page, () => /not valid/.test(document.getElementById('code-status').textContent), null, 2000);
    await page.click('#code-input', { clickCount: 3 });
    await page.type('#code-input', 'Z1-ISL-5-7556225324512');
    await page.click('#code-load');
    const good = await waitFor(page, () => /^Scenario loaded: Iceland, Shambler strain, seed 5\.$/.test(document.getElementById('code-status').textContent), null, 2000);
    check('scenario code: invalid, then loaded, both announced in #code-status', bad && good,
      await page.evaluate(() => document.getElementById('code-status').textContent));
    // Realism package 2: a Z1 code (13 digits, before the cordons lever) still loads; the field shows it as Z2.
    const z2 = await page.evaluate(() => document.getElementById('code-input').value);
    check('scenario code: a Z1 code loads and the field re-encodes it as Z2 (cordons Off)', z2 === 'Z2-ISL-5-75562253245102', z2);
    // The same with Enter in the field (it keeps focus, so the field itself must be rewritten).
    await page.click('#code-input', { clickCount: 3 });
    await page.type('#code-input', 'Z1-ISL-8-7556225324512');
    await page.keyboard.press('Enter');
    const en = await waitFor(page, () => /^Scenario loaded: Iceland, Shambler strain, seed 8\.$/.test(document.getElementById('code-status').textContent), null, 2000);
    const z2e = await page.evaluate(() => ({ v: document.getElementById('code-input').value, focus: document.activeElement && document.activeElement.id }));
    check('scenario code: Enter loads a Z1 code and the focused field shows it as Z2', en && z2e.v === 'Z2-ISL-8-75562253245102' && z2e.focus === 'code-input',
      `${z2e.v} (focus ${z2e.focus})`);
    // Back to the run this script was set up for (patient zero from step 2, its seed, Lurker).
    await page.select('#pz-select', prev.pz);
    await page.click('#seed-input', { clickCount: 3 });
    await page.type('#seed-input', prev.seed);
    await page.click('#preset-options label.preset:has(input[value="lurker"])');
    await page.click('#btn-start');
    const s = await page.evaluate(() => ({ hidden: document.getElementById('setup').hidden, strain: window.ZSim.strainOf(window.ZedDebug.sim.params), day: window.ZedDebug.sim.day }));
    check('Start outbreak: drawer closes, Lurker run at day 0', s.hidden && s.strain === 'lurker' && s.day <= 3, `strain ${s.strain}, day ${s.day}`);
    const f = await focusOf(page);
    check('Start outbreak: focus moves to Play (not <body>)', f === 'btn-play', f);
  });

  // 4. Play for 2 s.
  await attempt('play for 2 s advances the run', async () => {
    const d0 = await simDay(page);
    await page.evaluate(() => window.ZedDebug.play());
    await sleep(2000);
    const d1 = await simDay(page);
    check('play for 2 s advances the run', d1 - d0 >= 4, `${d0} -> ${d1}`);
  });

  // 5. Travel policy slider -> ghost line + intervention.
  await attempt('travel policy slider -> ghost line + intervention event', async () => {
    await page.evaluate(() => {
      const inp = document.getElementById('p-travelPolicy');
      inp.value = String(+inp.max);
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const ghost = await waitFor(page, () => document.querySelectorAll('#timeline-svg .ghost-line').length >= 1, null, 5000);
    const s = await page.evaluate(() => ({
      ev: window.ZedDebug.sim.events.filter((e) => e.type === 'intervention').map((e) => e.text),
      marker: document.querySelectorAll('#timeline-svg .intervention-marker').length,
      label: (document.querySelector('#timeline-svg .ghost-label') || {}).textContent || '',
      feed: [...document.querySelectorAll('#feed .dispatch-text')].some((x) => /travel policy/i.test(x.textContent)),
      policy: window.ZedDebug.sim.params.travelPolicy,
    }));
    check('travel policy slider -> ghost line + intervention event', ghost && s.ev.length >= 1 && s.marker >= 1 && s.policy === 3,
      `ghost ${ghost} "${s.label}", events ${JSON.stringify(s.ev)}, diamonds ${s.marker}`);
    check('intervention logged in the dispatch feed', s.feed);
    await shot(page, 'desktop-ghost');
  });

  // 5b. Realism package 2: the internal-cordons slider, three labelled steps, makes a ghost line too.
  await attempt('cordons slider: three labelled steps', async () => {
    const r = await page.evaluate(() => {
      const inp = document.getElementById('p-cordons');
      if (!inp) return { steps: 0, labels: [] };
      const labels = [];
      for (let k = 0; k <= +inp.max; k++) {
        inp.value = String(k);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        labels.push(document.getElementById('o-cordons').textContent);
      }
      return { steps: +inp.max + 1, labels, vt: inp.getAttribute('aria-valuetext'), help: document.getElementById('h-cordons').textContent,
        inResponse: !!inp.closest('#response-sliders'), label: document.querySelector('label[for="p-cordons"]').textContent };
    });
    check('cordons slider: three labelled steps in World response, value text names the lever',
      r.steps === 3 && r.labels.join(',') === 'Off,Hot zones,Nationwide' && r.vt === 'Internal cordons: Nationwide' && r.inResponse &&
      r.label === 'Internal cordons' && /^Seal infected districts .* Nationwide: /.test(r.help), `${r.labels.join(' / ')}; "${r.vt}"`);
    await page.evaluate(() => document.getElementById('p-cordons').dispatchEvent(new Event('change', { bubbles: true })));
    const ghost = await waitFor(page, () => [...document.querySelectorAll('#timeline-svg .ghost-label')]
      .some((g) => /^Without nationwide cordons: [<>]?\d+% left$/.test(g.textContent)), null, 10000);
    const s = await page.evaluate(() => ({
      ev: window.ZedDebug.sim.events.filter((e) => e.type === 'intervention' && e.data && e.data.param === 'cordons').map((e) => e.text),
      cordons: window.ZedDebug.sim.params.cordons,
      feed: [...document.querySelectorAll('#feed .dispatch-text')].some((x) => x.textContent === 'Internal cordons: Nationwide'),
      result: document.getElementById('resp-result').textContent,
    }));
    check('cordons slider -> ghost line + intervention event', ghost && s.cordons === 2 && s.ev.includes('Internal cordons: Nationwide') && s.feed,
      `ghost ${ghost}, events ${JSON.stringify(s.ev)}, feed ${s.feed}; "${s.result}"`);
    // Stepping down to Hot zones: the ghost kept nationwide cordons, and its label says so (not "Without hot-zone cordons").
    await page.evaluate(() => {
      const inp = document.getElementById('p-cordons');
      inp.value = '1';
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const kept = await waitFor(page, () => [...document.querySelectorAll('#timeline-svg .ghost-label')]
      .some((g) => /^With nationwide cordons kept: [<>]?\d+% left$/.test(g.textContent)), null, 10000);
    const k = await page.evaluate(() => ({ labels: [...document.querySelectorAll('#timeline-svg .ghost-label')].map((g) => g.textContent),
      result: document.getElementById('resp-result').textContent, cordons: window.ZedDebug.sim.params.cordons }));
    check('cordons Nationwide -> Hot zones: the ghost is labelled with the setting it kept', kept && k.cordons === 1 &&
      !k.labels.some((t) => /^Without hot-zone cordons/.test(t)) && /^Hot-zone cordons: [<>]?\d+% of humans left by day \d+, against [<>]?\d+% with nationwide cordons kept \(/.test(k.result),
      `${k.labels.join(' | ')}; "${k.result}"`);
  });

  // 6. Scrub back with the keyboard, then Back to live.
  await attempt('ArrowLeft on #scrubber -> scrubbing + #btn-live', async () => {
    await page.focus('#scrubber');
    await page.keyboard.press('ArrowLeft');
    const s = await page.evaluate(() => ({ scrub: document.body.classList.contains('is-scrubbing'), live: !document.getElementById('btn-live').hidden,
      view: window.ZedDebug.viewDay, day: window.ZedDebug.sim.day, vt: document.getElementById('scrubber').getAttribute('aria-valuetext') }));
    check('ArrowLeft on #scrubber -> scrubbing + #btn-live', s.scrub && s.live && s.view === s.day - 1, `view ${s.view} of ${s.day}; "${s.vt}"`);
    await page.click('#btn-live');
    const t = await page.evaluate(() => ({ scrub: document.body.classList.contains('is-scrubbing'), live: !document.getElementById('btn-live').hidden,
      view: window.ZedDebug.viewDay, day: window.ZedDebug.sim.day }));
    check('#btn-live returns to the live day', !t.scrub && !t.live && t.view === t.day, `view ${t.view} of ${t.day}`);
    // BEH-7: the intervention diamond's orders reach keyboard and screen-reader users via the scrubber.
    await page.evaluate(() => window.ZedDebug.pause());
    const iday = await page.evaluate(() => window.ZedDebug.sim.events.find((e) => e.type === 'intervention').day);
    await page.focus('#scrubber');
    await page.keyboard.press('Home');
    for (let k = 0; k < iday; k++) await page.keyboard.press('ArrowRight');
    const o = await page.evaluate(() => ({ vt: document.getElementById('scrubber').getAttribute('aria-valuetext'),
      tip: !document.getElementById('story-tip').hidden && /order/i.test(document.getElementById('story-tip').textContent) }));
    check('scrubber on an intervention day: orders in aria-valuetext and a visible tip', /Orders: .*travel policy/i.test(o.vt) && o.tip, o.vt);
    await page.click('#btn-live');
  });

  // 6b. BEH-6: half-typed search text must not open a country when the box loses focus.
  await attempt('search: partial text + blur opens nothing', async () => {
    await page.evaluate(() => { window.ZedDebug.pause(); if (!document.getElementById('country').hidden) document.getElementById('cp-close').click(); });
    await page.click('#country-search', { clickCount: 3 });
    await page.type('#country-search', 's');
    await page.click('#board-title');
    await sleep(100);
    const open_ = await page.evaluate(() => !document.getElementById('country').hidden);
    check('search: partial text + blur opens nothing', !open_, open_ ? await page.evaluate(() => document.getElementById('cp-name').textContent) : 'no panel');
  });

  // 7. Ground flights on a selected country.
  await attempt('#cp-air -> AIR_FORCED next day', async () => {
    await page.evaluate(() => window.ZedDebug.pause());
    await page.click('#country-search', { clickCount: 3 });
    await page.type('#country-search', 'Brazil');
    await page.keyboard.press('Enter');
    const open = await waitFor(page, () => document.getElementById('cp-name').textContent === 'Brazil');
    check('search selects a country', open);
    await page.click('#cp-air');
    const pressed = await page.evaluate(() => document.getElementById('cp-air').getAttribute('aria-pressed'));
    await page.click('#btn-step');
    const s = await page.evaluate(() => {
      const sim = window.ZedDebug.sim, i = sim.world.indexOf('076'), F = window.ZSim.FLAG;
      const f = sim.state.flags[i];
      return { air: !!(f & F.AIR_CLOSED), forced: !!(f & F.AIR_FORCED), ev: sim.events.some((e) => e.type === 'intervention' && e.key === '076') };
    });
    check('#cp-air -> AIR_FORCED next day', pressed === 'true' && s.air && s.forced && s.ev, `aria-pressed ${pressed}, flags air ${s.air} forced ${s.forced}`);
    const rings = await page.evaluate(() => document.querySelectorAll('#map circle.airport.closed').length);
    check('grounded airports drawn as slashed rings', rings >= 1, `${rings} closed airports`);
    // BEH-10: orders with nothing to act on are not offered. New Zealand has no land border, link or sea route
    // (Australia has sea routes since realism package 3, so it has something to seal).
    await page.click('#country-search', { clickCount: 3 });
    await page.type('#country-search', 'New Zealand');
    await page.keyboard.press('Enter');
    await waitFor(page, () => document.getElementById('cp-name').textContent === 'New Zealand');
    const au = await page.evaluate(() => ({ bor: document.getElementById('cp-border').disabled, air: document.getElementById('cp-air').disabled,
      note: document.getElementById('cp-note').textContent }));
    check('New Zealand: Seal borders disabled with a visible reason, Ground flights enabled', au.bor && !au.air && /No land borders, links or sea routes to seal\./.test(au.note), au.note);
    // BEH-5: closing the desktop panel from inside it puts focus back on what opened it.
    await page.focus('#cp-close');
    await page.keyboard.press('Enter');
    const f = await focusOf(page);
    check('desktop panel close: focus returns to the trigger (search box)', f === 'country-search', f);
  });

  // 8. Table view.
  await attempt('#btn-table -> table rows', async () => {
    await page.click('#btn-table');
    const s = await page.evaluate(() => ({ rows: document.querySelectorAll('#country-table tbody tr').length, want: window.ZedDebug.world.inhabitedCount,
      table: !document.getElementById('table-wrap').hidden, map: !document.getElementById('map-wrap').hidden }));
    check('#btn-table -> table rows (U-3: one per inhabited country)', s.table && !s.map && s.rows === s.want, `${s.rows} rows of ${s.want}`);
    // PER-2 / BEH-2: rows update in place, so a focused row keeps focus while the run plays.
    await page.focus('#country-table tbody tr:nth-child(3) button');
    const f0 = await focusOf(page);
    await page.evaluate(() => { window.ZedDebug.setSpeed(2); window.ZedDebug.play(); });
    const seen = [];
    for (let k = 0; k < 6; k++) { await sleep(250); seen.push(await focusOf(page)); }
    check('table: a focused row keeps focus while playing', f0.startsWith('row@') && seen.every((x) => x === f0), `${f0} -> ${[...new Set(seen)].join(', ')}`);
    await page.keyboard.press('Enter');
    const sel = await page.evaluate(() => ({ open: !document.getElementById('country').hidden, name: document.getElementById('cp-name').textContent }));
    const f1 = await focusOf(page);
    check('table: Enter on a row opens the panel and focus stays on the row', sel.open && f1 === f0, `${sel.name}, focus ${f1}`);
    await page.evaluate(() => window.ZedDebug.pause());
    await shot(page, 'desktop-table');
    await page.click('#btn-table');
    const back = await page.evaluate(() => document.getElementById('table-wrap').hidden && !document.getElementById('map-wrap').hidden);
    check('#btn-table toggles back to the map', back);
  });

  // 9. Theme cycle.
  await attempt('theme button cycles data-theme', async () => {
    const seq = [];
    for (let k = 0; k < 3; k++) {
      await page.click('#btn-theme');
      seq.push(await page.evaluate(() => document.documentElement.dataset.theme || 'system'));
    }
    check('theme button cycles data-theme', seq.join(',') === 'light,dark,system', seq.join(' -> '));
  });

  // 10. Help popover.
  await attempt('"?" opens help, Esc closes it', async () => {
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.type('?');
    const open = await isVisible('#help')(page);
    // Realism package 1 inlines data that must be credited where a visitor can read it.
    const about = await page.evaluate(() => {
      const el = document.querySelector('#help .help-about');
      const help = document.getElementById('help');
      const t = el && !el.closest('[hidden]') && el.getClientRects().length ? help.textContent.replace(/\s+/g, ' ') : '';   // \s takes in no-break spaces
      return ['Natural Earth', 'NOAA PSL', 'GeoNames', 'CC BY 4.0', 'JHU CSSE', 'H1N1',
        'U.S. Bureau of Transportation Statistics', 'Border Crossing/Entry Data 2024', 'NOAA ETOPO1', 'Border openness classes',
        // Realism package 3: small countries, sea routes and the held-out references.
        'World Development Indicators', 'Worldwide Governance Indicators', 'CIA World Factbook', 'UNHCR', 'IOM', 'U.S. Coast Guard',
        'SARS 2003', 'mpox 2022', 'CC BY-NC-SA 3.0 IGO', 'Our World in Data', 'How the simulation works'].filter((w) => !t.includes(w));
    });
    await page.keyboard.press('Escape');
    const closed = await page.evaluate(() => document.getElementById('help').hidden);
    check('"?" opens help, Esc closes it', open && closed);
    const named = await page.evaluate(() => (document.getElementById('help').getAttribute('aria-labelledby') || '').split(/\s+/));
    check('help dialog is named by its shortcuts and data headings', named.includes('help-title') && named.includes('about-title'), named.join(' '));
    check('help: "About the data" credits the sources', about.length === 0, about.length ? 'missing: ' + about.join(', ') : 'Natural Earth, NOAA PSL, GeoNames (CC BY 4.0), JHU CSSE, H1N1, BTS, ETOPO1, border classes, small countries, sea routes, SARS/mpox held out');
  });

  // 11. Odds: 10 futures on an engine with regions (20 without; SPEC §5.6, U4-8).
  await attempt('odds: 10 futures', async () => {
    // Before a run: the empty state says what 10 futures are, with the placeholder bar and the button.
    const e = await page.evaluate(() => ({
      fig: document.getElementById('odds-figure').className, num: document.getElementById('odds-num').textContent,
      blurb: document.getElementById('odds-blurb').textContent, bar: document.getElementById('odds-bar').children.length,
      btn: !!document.querySelector('#odds .odds-stage #odds-run'),
    }));
    check('odds: empty state (outlined "10 futures", one sentence, placeholder bar, button)',
      /is-empty/.test(e.fig) && e.num === '10' && /10 times/.test(e.blurb) && e.bar === 0 && e.btn, JSON.stringify(e));
    const t0 = Date.now();
    await page.click('#odds-run');
    const ok = await waitFor(page, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
    const s = await page.evaluate(() => ({ text: document.getElementById('odds-text').textContent, segs: document.querySelectorAll('#odds-bar .seg').length,
      num: document.getElementById('odds-num').textContent, unit: document.getElementById('odds-unit').textContent }));
    check('odds: 10 futures', ok && /^In 10 futures/.test(s.text) && s.segs >= 1 && /^\d+%$/.test(s.num) && /^of futures /.test(s.unit),
      `${s.num} ${s.unit} / ${s.text} (${Date.now() - t0} ms)`);
    // BEH-8: a mid-run change makes those odds stale, so they are cleared.
    await page.evaluate(() => {
      const inp = document.getElementById('p-surveillance');
      inp.value = String(Math.max(0, +inp.value - 1));
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    });
    const cleared = await page.evaluate(() => document.getElementById('odds-text').textContent === '' && document.getElementById('odds-bar').children.length === 0);
    check('odds are cleared by a later intervention', cleared);
  });
}

// The timeline's right-end labels (bands, log lines, ghosts): none overlaps another label or a
// right-axis tick label, every tick label is shown, and all of them sit inside the chart.
const timelineLabels = (page) => page.evaluate(() => {
  const svg = document.getElementById('timeline-svg'), sr = svg.getBoundingClientRect();
  const shown = (e) => !e.closest('[hidden]') && e.getClientRects().length > 0;
  const labs = [...svg.querySelectorAll('.band-label, .log-label, .ghost-label')].filter(shown);
  const ticks = [...svg.querySelectorAll('.log-tick')];
  const R = (e) => e.getBoundingClientRect();
  const over = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
  const bad = [];
  labs.forEach((l, k) => {
    const a = R(l);
    if (a.left < sr.left - 0.5 || a.right > sr.right + 0.5 || a.top < sr.top - 0.5 || a.bottom > sr.bottom + 0.5) bad.push(`${l.textContent} outside`);
    labs.slice(k + 1).forEach((m) => { if (over(a, R(m))) bad.push(`${l.textContent} x ${m.textContent}`); });
    ticks.forEach((t) => { if (shown(t) && over(a, R(t))) bad.push(`${l.textContent} x tick ${t.textContent}`); });
  });
  ticks.forEach((t) => { if (!shown(t)) bad.push(`tick ${t.textContent} hidden`); });
  return { n: labs.length, bad };
});

async function endcardChecks(page, label) {
  const s = await page.evaluate(() => {
    const o = window.ZedDebug.runToEnd();
    return { type: o && o.type, day: o && o.day };
  });
  await sleep(300);
  const e = await page.evaluate(() => ({
    visible: !document.getElementById('endcard').hidden,
    title: document.getElementById('ec-title').textContent,
    kicker: document.getElementById('ec-kicker').textContent,
    chain: document.querySelectorAll('#ec-chain > li').length,
    stats: document.querySelectorAll('#ec-stats dt').length,
    // "In hiding" joins the five rows while anyone hides at the end (realism package 2).
    hid: +(window.ZedDebug.sim.outcome.summary.hidden || 0) >= 0.5,
    hidRow: [...document.querySelectorAll('#ec-stats dt')].some((d) => d.textContent === 'In hiding'),
    // Package 4: "Last stand: {Region}, {Country} ({open}% in the open)" joins them when the summary has one.
    ls: window.ZedDebug.sim.outcome.summary.lastStand || null,
    lsRow: [...document.querySelectorAll('#ec-stats > div')].filter((d) => d.querySelector('dt').textContent === 'Last stand')
      .map((d) => ({ text: d.querySelector('dd').textContent, regional: d.hasAttribute('data-regional') }))[0] || null,
    ended: document.body.classList.contains('is-ended'),
    playing: document.body.classList.contains('is-playing'),
  }));
  check(`[${label}] runToEnd -> end card`, s.type && e.visible && e.title && e.ended && !e.playing && e.chain >= 1 &&
    e.stats === 5 + (e.hid ? 1 : 0) + (e.ls ? 1 : 0) && e.hidRow === e.hid && !!e.lsRow === !!e.ls,
    `${s.type} day ${s.day}: "${e.title}" / "${e.kicker}", chain ${e.chain}, ${e.stats} rows${e.hid ? ' with "In hiding"' : ''}${e.lsRow ? `, last stand "${e.lsRow.text}"` : ''}`);
  if (e.ls) {
    const want = await page.evaluate((ls) => {
      const w = window.ZedDebug.world, i = w.rCountry[ls.region], p = ls.openFrac * 100;
      const pct = p <= 0 ? '0%' : p >= 100 ? '100%' : (p > 99 ? '>99' : p < 1 ? '<1' : String(Math.round(p))) + '%';
      // the region with its article where it takes one, capitalised ("The Northeast, United States (…)")
      return `${window.ZSim.regionNameOf(w, ls.region, { cap: true })}, ${w.countries[i].name} (${pct} in the open)`;
    }, e.ls);
    check(`[${label}] U4: the end card's last stand names the region and its country, as region text`, e.lsRow.text === want && e.lsRow.regional, `${e.lsRow.text} (want ${want})`);
  }
  // The chart closes in on a finished run and any ghost line that ran longer, as `domainWant` does (§5.6): within its envelope at the 0.45 label cap (read once settled).
  const { xMax, ends } = await settledTimeline(page);
  const full = s.day > 330 ? 730 : 365, E = Math.max(s.day, ...ends), need = Math.max(E + 5, E / (1 - 0.45)), step = need <= 180 ? 10 : 30;
  check(`[${label}] timeline domain fits the finished run`, xMax >= Math.min(full, s.day + 5) && xMax <= Math.min(full, Math.max(60, Math.ceil(need / step) * step)),
    `day ${s.day}, domain 0-${xMax}${ends.length ? `, ghosts ending on day ${ends.join(', ')}` : ', no ghost'}`);
  const L = await timelineLabels(page);
  check(`[${label}] timeline end labels: no overlaps, ticks shown, inside the chart`, L.bad.length === 0 && L.n >= 1, L.bad.join('; ') || `${L.n} labels`);
  // The holdout row: never patient zero, and a contained run names the last country to clear instead.
  const r = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#ec-stats > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]);
    const sim = window.ZedDebug.sim, pz = sim.outcome.summary.patientZero;
    return { rows, type: sim.outcome.type, pzName: sim.world.countries[sim.world.indexOf(pz)].name };
  });
  // The country row the outcome calls for (package 4's "Last stand" region row may follow it).
  const last = r.rows.find((x) => x[0] === 'Last to clear' || x[0] === 'Toughest holdout') || ['', ''];
  const okRow = r.type === 'contained' ? last[0] === 'Last to clear' && /, on day \d+$/.test(last[1])
    : last[0] === 'Toughest holdout' && !last[1].replace(/^The /, '').startsWith(r.pzName + ',');
  check(`[${label}] end card's last row fits the outcome (${r.type})`, okRow, last.join(': '));
  // U7-1 and U7-2 (package 7): the chain's heading names the last country reached, with its bare name as titles have it
  // (or says where it began, for one country); every step is a link button to its country, read against the outcome's
  // chain (its key, "{name} · D{day}", the glyph of how it arrived and the matching screen-reader prefix).
  await attempt(`[${label}] U7-1/U7-2 the end card's chain`, async () => {
    await installRouteHelpers(page);
    const c = await page.evaluate(() => {
      const D = window.ZedDebug, R = window.__route, w = D.world, ch = (D.sim.outcome && D.sim.outcome.summary.chain) || [];
      const items = R.read(document.getElementById('ec-chain')), last = ch.length ? w.countries[w.indexOf(ch[ch.length - 1].key)].name : '';
      return { n: ch.length, title: document.getElementById('ec-chain-title').textContent, head: ch.length > 1 ? `Last country reached: ${last}` : 'Where it began',
        lis: document.querySelectorAll('#ec-chain > li').length, bad: R.stepsBad(items, R.chainWant(), false), steps: items.map((y) => y.text).join(' > ') };
    });
    check(`[${label}] U7-1: the end card's chain heading reads "Last country reached: {bare name}", or "Where it began" for one country, never "How it reached"`,
      c.title === c.head && !/How it reached/.test(c.title), `"${c.title}"${c.title === c.head ? '' : ` (want "${c.head}")`}, ${c.n} steps`);
    check(`[${label}] U7-2: one #ec-chain li per chain step, each with one button.chain-link[type=button][data-key]: its key, "{name} · D{day}", its glyph (origin first) and its screen-reader prefix`,
      c.n >= 1 && c.lis === c.n && c.bad.length === 0, c.bad.slice(0, 4).join('; ') || c.steps);
  });
}

// Running text names countries with their article ("the Gambia"); links keep the bare name.
async function articleChecks(page, label) {
  const r = await page.evaluate(() => {
    const w = window.ZedDebug.world, bad = [];
    let seen = 0;
    // Region dispatches name "{Region}, {Country}", the address form with the bare name (SPEC §2.9): exempt.
    for (const b of document.querySelectorAll('#feed .is-group .dispatch-text button[data-key], #cp-origin button[data-key]')) {
      if (b.closest('[data-regional]')) continue;
      const c = w.countries[w.indexOf(b.getAttribute('data-key'))];
      if (!c || !c.the) continue;
      seen++;
      const prev = b.previousSibling ? b.previousSibling.textContent : '';
      if (!/(^|\s)[Tt]he $/.test(prev)) bad.push(`${c.name} after "${prev.slice(-12)}"`);
    }
    // Every sentence on the page: a name that takes the article never appears bare. Longer names go
    // first and are blanked once seen ("the Republic of the Congo" inside "the Democratic Republic…").
    const names = w.countries.filter((c) => c.the).map((c) => c.name).sort((a, b) => b.length - a.length);
    const sel = '#headline, #ts-day, #feed .dispatch-text, #ec-sub, #ec-stats dd, #cp-origin, #cp-note, #cp-why-text, #resp-result, #callout, #live, #timeline-svg .ghost-label';
    for (const el of document.querySelectorAll(sel)) {
      if (el.closest('[data-regional]')) continue;
      let t = el.textContent.replace(/\s+/g, ' ');
      for (const n of names) {
        if (!t.includes(n)) continue;
        seen++;
        const parts = t.split(n);
        for (let k = 0; k < parts.length - 1; k++) if (!/(^|[\s(])[Tt]he $/.test(parts[k])) bad.push(`"${n}" bare in ${el.id || el.className.baseVal || el.className}: "${t.slice(0, 60)}"`);
        t = parts.join('#');
      }
    }
    return { seen, bad };
  });
  check(`[${label}] linked names in running text carry their article`, r.bad.length === 0, r.bad.join('; ') || `${r.seen} checked`);
}

// ---------------------------------------------------------------- realism package 3 (SPEC §7.6)
// U-2: every small country's dot is inside the plate at the world view.
async function dotsInPlate(page, label) {
  const r = await page.evaluate(() => {
    const svg = document.getElementById('map'), vb = svg.viewBox.baseVal;
    const out = [];
    for (const c of document.querySelectorAll('#map circle.country.point')) {
      const x = +c.getAttribute('cx'), y = +c.getAttribute('cy');
      if (!(x >= 0 && x <= vb.width && y >= 0 && y <= vb.height)) out.push(`${c.getAttribute('data-key')} at ${x},${y}`);
    }
    return { n: document.querySelectorAll('#map circle.country.point').length, out, w: vb.width };
  });
  check(`[${label}] U-2: every dot centre lies inside the plate at the world view`, r.n === 27 && r.out.length === 0, `${r.n} dots, plate ${r.w} px${r.out.length ? '; outside: ' + r.out.join(', ') : ''}`);
}

// U-2: the dots and the delegated pointer rule (a dot wins inside its drawn radius, else the shape under the pointer).
async function dotChecks(page, label) {
  const d = await page.evaluate(() => {
    const dots = [...document.querySelectorAll('#map circle.point')];
    return { n: dots.length, pe: dots.filter((c) => getComputedStyle(c).pointerEvents !== 'none').length, hit: document.querySelectorAll('#map circle.point-hit').length,
      keys: dots.map((c) => c.getAttribute('data-key')).sort().join(',') };
  });
  check(`[${label}] U-2: 27 circle.point, none taking pointer events, no hit circles`, d.n === 27 && d.pe === 0 && d.hit === 0, `${d.n} dots, ${d.pe} with pointer events, ${d.hit} hit circles`);
  const hover = async (key) => {
    const p = await page.evaluate((k) => window.ZedDebug.mapXY(k), key);
    if (!p) return 'no point';
    await page.mouse.move(p.x, p.y);
    await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
    return page.evaluate(() => {
      const t = document.getElementById('tooltip');
      return t.hidden ? 'hidden' : `${(t.querySelector('.tt-name') || {}).textContent || ''}|${t.querySelector('.chip') ? 'chip' : 'no chip'}`;
    });
  };
  const want = [['344', 'Hong Kong'], ['446', 'Macao'], ['634', 'Qatar'], ['048', 'Bahrain']];
  const got = [];
  for (const [k] of want) got.push(await hover(k));
  await page.mouse.move(5, 5);
  check(`[${label}] U-2: hovering Hong Kong's and Macao's dots, Qatar's centroid and Bahrain's dot names each one`,
    want.every(([, n], j) => got[j] === `${n}|chip`), got.join(' · '));
  const sg = await page.evaluate(() => window.ZedDebug.mapXY('702'));
  await page.mouse.click(sg.x, sg.y);
  const open = await waitFor(page, () => !document.getElementById('country').hidden && document.getElementById('cp-name').textContent === 'Singapore', null, 2000);
  check(`[${label}] U-2: clicking Singapore's dot opens its panel`, open, await page.evaluate(() => document.getElementById('cp-name').textContent));
  await page.evaluate(() => { if (!document.getElementById('country').hidden) document.getElementById('cp-close').click(); });
}

// U-3: the counts over the mapped countries, and the leaderboard's 1M+ rule.
async function countChecks(page, label) {
  const c = await page.evaluate(() => {
    const w = window.ZedDebug.world, K = window.ZSim.CONSTANTS;
    let rule = 0;
    for (let i = 0; i < w.n; i++) if (w.inhabited[i] && !(w.point && w.point[i])) rule++;
    return { tile: document.getElementById('tv-fallen').textContent, sub: document.getElementById('ts-fallen').textContent,
      stand: document.querySelector('.standfirst').textContent, rule, inh: w.inhabitedCount, falls: Math.ceil(K.WORLD_FELL_COUNTRIES * rule),
      cells: document.querySelectorAll('#fallen-strip .cell').length, title: document.getElementById('tile-fallen').getAttribute('title') || '' };
  });
  check(`[${label}] U-3: the tile counts the ${c.rule} mapped countries and its sub-line every country`,
    new RegExp(`^\\d+ / ${c.rule}$`).test(c.tile) && new RegExp(`^\\d+ of ${c.inh} reached · world falls at ${c.falls} of ${c.rule}( · \\d+ small fallen)?$`).test(c.sub) &&
    c.cells === c.rule && /countries drawn as shapes/.test(c.title) && /small countries drawn as dots/.test(c.title), `"${c.tile}" · "${c.sub}" · ${c.cells} strip cells`);
  check(`[${label}] U-3: the standfirst counts every inhabited country`, c.stand === `A fictional zombie virus, simulated across ${c.inh} countries.`, c.stand);
}
async function boardChecks(page, label) {
  const b = await page.evaluate(() => {
    const w = window.ZedDebug.world, out = [];
    const read = () => [...document.querySelectorAll('#board-list button[data-key]')].map((x) => x.getAttribute('data-key'));
    const small = (keys) => keys.filter((k) => +w.countries[w.indexOf(k)].pop < 1e6);
    const hit = read(), foot1 = document.getElementById('board-foot').textContent;
    document.getElementById('board-tab-hold').click();
    const hold = read(), foot2 = document.getElementById('board-foot').textContent;
    document.getElementById('board-tab-hit').click();
    // Small countries fallen by now: without the rule they would crowd the hardest-hit tab.
    let tinyFallen = 0;
    for (let i = 0; i < w.n; i++) if (w.inhabited[i] && +w.countries[i].pop < 1e6 && window.ZedDebug.sim.state.status[i] === window.ZSim.STATUS.FALLEN) tinyFallen++;
    return { hit: hit.length, hold: hold.length, small: small(hit).concat(small(hold)), foot1, foot2, tinyFallen };
  });
  check(`[${label}] U-3: the leaderboard ranks countries of 1M+ people only, and its footer says so`,
    b.hit > 0 && b.small.length === 0 && / · ranking countries of 1M\+ people$/.test(b.foot1) && / · ranking countries of 1M\+ people$/.test(b.foot2),
    `${b.hit}/${b.hold} rows, ${b.tinyFallen} countries under 1M fallen; "${b.foot1}" / "${b.foot2}"`);
}

// U-5: every .gv span against the engine, recomputed here from ZSim and ZDATA (a fresh world), not from app.js.
const gvCheck = (page) => page.evaluate(() => {
  const Z = window.ZSim, ZD = window.ZDATA, K = Z.CONSTANTS, w = Z.createWorld(ZD), N = w.n;
  const meta = {};
  Z.PARAM_META.forEach((m) => { meta[m.key] = m; });
  const isPt = (i) => !!(w.point && w.point[i]);
  const inh = [], gov = [];
  for (let i = 0; i < N; i++) if (w.inhabited[i]) { inh.push(i); gov.push(+w.gov[i]); }
  const rule = inh.filter((i) => !isPt(i)).length;
  const med = (() => { const s = gov.slice().sort((a, b) => a - b), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; })();
  let land = 0, link = 0, restricted = 0;
  for (let e = 0; e < w.landFrom[N]; e++) { if (w.landIsLink[e]) link++; else { land++; if (w.landClass[e] === 2) restricted++; } }
  const vol = { ferry: [], boat: [] };
  for (const r of ZD.sea || []) for (const v of r.vol || []) if (v != null && v > 0) vol[r.kind].push(v);
  const mult = (ZD.closedBorders || []).map((b) => b.mult);
  // Package 4: regions, split countries, those split by the 80M rule though under 1M km², regions per country.
  let splitSmall = 0, rMin = Infinity, rMax = 0;
  for (let i = 0; i < N; i++) {
    if (!(w.split && w.split[i] === 1)) continue;
    if (+w.countries[i].areaKm2 < 1e6) splitSmall++;
    const k = w.rFirst[i + 1] - w.rFirst[i];
    rMin = Math.min(rMin, k); rMax = Math.max(rMax, k);
  }
  const W = { inhabitedCount: inh.length, ruleCount: rule, points: inh.length - rule, airEdges: w.airTo.length, airports: ZD.airports.length,
    landPairs: land / 2, linkPairs: link / 2, restrictedPairs: restricted / 2,
    nR: w.nR || 0, splitCount: w.splitCount || 0, splitSmall, regionsMin: rMin, regionsMax: rMax };
  const ZZ = { seaRoutes: (ZD.sea || []).length, seaFerryMin: Math.min(...vol.ferry), seaFerryMax: Math.max(...vol.ferry), seaBoatMin: Math.min(...vol.boat),
    seaBoatMax: Math.max(...vol.boat), closedBorders: (ZD.closedBorders || []).length, closedMultMin: Math.min(...mult), closedMultMax: Math.max(...mult) };
  const DV = { annTypical: K.ANN_MEAN * (1 - med), annBest: K.ANN_MEAN * (1 - Math.max(...gov)), worldFallsAt: Math.ceil(K.WORLD_FELL_COUNTRIES * rule),
    prepBest: K.PREP_DAYS / (0.2 + Math.max(...gov)), prepTypical: K.PREP_DAYS / (0.2 + med), prepWorst: K.PREP_DAYS / (0.2 + Math.min(...gov)),
    seaExodusMin: K.SEA_BOAT_VOL * K.SEA_EXODUS, kappaLock: K.KAPPA_MAX * K.LOCK_RESP_MULT, sigmaLock: K.SIGMA_MAX * K.LOCK_RESP_MULT };
  // Package 6 (fog of war): the official-figures numbers, from window.ZOfficial (its constants and its own helpers over
  // the inhabited countries; shares for DEFAULT_PARAMS, a Shambler at surveillance ×1).
  const ZO = window.ZOfficial, mdn = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return !n ? NaN : n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
  if (ZO) {
    const cs = inh.map((i) => ZO.caseShare(w, i, Z.DEFAULT_PARAMS));
    Object.assign(DV, { obsLagTypical: mdn(inh.map((i) => ZO.lagOf(w, i).cases)), obsCaseTypical: mdn(cs), obsCaseBest: Math.max(...cs), obsCaseWorst: Math.min(...cs),
      obsDeathTypical: mdn(inh.map((i) => ZO.deathShare(w, i))) });
  }
  const val = (src) => {
    const p = src.split('.');
    if (p[0] === 'CONSTANTS') return K[p[1]];
    if (p[0] === 'OFFICIAL') return ZO && ZO.CONSTANTS ? ZO.CONSTANTS[p[1]] : undefined;
    if (p[0] === 'PARAM_META') return meta[p[1]] && meta[p[1]][p[2]];
    if (p[0] === 'PRESETS') return Z.PRESETS[p[1]].params[p[3]];
    if (p[0] === 'DEFAULT_PARAMS') return Z.DEFAULT_PARAMS[p[1]];
    if (p[0] === 'world' && p[1] === 'c') return w.c[w.countries.findIndex((c) => c.iso3 === p[2])];
    if (p[0] === 'world') return W[p[1]];
    if (p[0] === 'zdata') return ZZ[p[1]];
    if (p[0] === 'derived') return DV[p[1]];
    return undefined;
  };
  const num = (x) => { x = +(+x).toPrecision(10); return Math.abs(x) >= 1000 ? x.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(x); };
  const fmt = (v, f) => {
    if (typeof v !== 'number' || !isFinite(v)) return 'MISSING';
    if (f === 'pct') return num(v * 100) + '%';
    if (f === 'pctr') return Math.round(v * 100) + '%';
    if (f === 'x') return '×' + num(Math.round(v * 100) / 100);
    if (f === 'inv') return Math.round(1 / v).toLocaleString('en-US');
    if (f === 'int') return Math.round(v).toLocaleString('en-US');
    if (f === 'days') return String(Math.round(v));
    return num(v).replace(/^-(?=\d)/, '\u2212');
  };
  const SRC = /^(CONSTANTS\.\w+|OFFICIAL\.\w+|PARAM_META\.\w+\.\w+|PRESETS\.\w+\.params\.\w+|DEFAULT_PARAMS\.\w+|world\.c\.[A-Z]{3}|world\.\w+|zdata\.\w+|derived\.\w+)$/;
  const bad = [];
  const spans = [...document.querySelectorAll('#guide-body .gv')];
  for (const el of spans) {
    const src = el.getAttribute('data-src'), f = el.getAttribute('data-fmt');
    if (!SRC.test(src || '') || !['n', 'pct', 'pctr', 'x', 'inv', 'int', 'days'].includes(f)) { bad.push(`bad source ${src} ${f}`); continue; }
    const want = fmt(val(src), f);
    if (el.textContent !== want) bad.push(`${src} (${f}): "${el.textContent}" ≠ "${want}"`);
  }
  return { n: spans.length, bad, sources: new Set(spans.map((e) => e.getAttribute('data-src').split('.')[0])).size };
});

async function guideChecks(page, label) {
  // From the masthead: opens, takes focus, pauses playback; Esc closes and focus returns to the button, playback resumes.
  await page.evaluate(() => window.ZedDebug.play());
  await page.click('#btn-guide');
  const o = await page.evaluate(() => ({ open: window.ZedDebug.guideOpen, focus: document.activeElement && document.activeElement.id,
    playing: document.body.classList.contains('is-playing'), exp: document.getElementById('btn-guide').getAttribute('aria-expanded'),
    modal: document.getElementById('guide').getAttribute('aria-modal'), built: document.querySelectorAll('#guide-body .g-sec').length }));
  check(`[${label}] U-5: "How it works" opens from the masthead as a modal dialog, takes focus and pauses playback`,
    o.open && o.focus === 'guide-title' && !o.playing && o.exp === 'true' && o.modal === 'true' && o.built === 9, JSON.stringify(o));
  const gv = await gvCheck(page);
  check(`[${label}] U-5: every engine number in the guide (.gv) equals the engine's, the world's, ZDATA's or the derived value`,
    gv.n >= 80 && gv.bad.length === 0 && gv.sources >= 6, gv.bad.slice(0, 4).join('; ') || `${gv.n} spans from ${gv.sources} kinds of source`);
  const rt = await page.evaluate(() => ({ tables: document.querySelectorAll('#g-real .g-table').length,
    held: document.querySelectorAll('#g-real .g-held tbody tr').length, arrival: document.querySelectorAll('#g-real .g-table:not(.g-held):not(.g-other) tbody tr').length,
    other: document.querySelectorAll('#g-real .g-other tbody tr').length, stale: !!document.querySelector('#g-real .g-stale'),
    text: document.getElementById('g-real').textContent.replace(/\s+/g, ' '), Z: window.ZREALISM ? window.ZREALISM.stale : null }));
  check(`[${label}] U-5: the realism tables are rendered (arrival order, held out, other checks) and fresh scores carry no stale line`,
    rt.tables === 3 && rt.arrival === 4 && rt.held === 6 && rt.other >= 10 && rt.stale === false && rt.Z === false &&
    /the model (does not beat|beats) both naive rules/.test(rt.text) && /On COVID-19, (the naive rule|the model)/.test(rt.text),
    `${rt.arrival} arrival, ${rt.held} held-out, ${rt.other} other rows; stale ${rt.stale}`);
  // U5-1 (package 5, SPEC §5.8): a "Near limit" pill beside exactly the bundled rows the harness flags (near.warn)
  // and never on a row that does not pass; its title is the margin, its style the warning one (not the fail one), and
  // the rule's sentence follows the "Other checks" table. It needs scores that carry the flags (tools/realism-v7.json).
  const nl = await page.evaluate(() => {
    const Z = window.ZREALISM, rows = Z && Array.isArray(Z.rows) ? Z.rows : [];
    const byId = new Map(rows.map((r) => [r.id, r]));
    const flags = rows.some((r) => Object.prototype.hasOwnProperty.call(r, 'near'));
    const shown = [...document.querySelectorAll('#guide-body tr[data-row]')];
    const idOf = (tr) => tr.getAttribute('data-row');
    const want = rows.filter((r) => r.status === 'PASS' && r.near && r.near.warn === true).map((r) => r.id);
    const got = shown.filter((tr) => tr.querySelector('.g-status--near')).map(idOf);
    const onNotPass = got.filter((id) => !byId.get(id) || byId.get(id).status !== 'PASS');
    const bad = [];
    for (const tr of shown.filter((x) => x.querySelector('.g-status--near'))) {
      const r = byId.get(idOf(tr)), pills = [...tr.querySelectorAll('.g-status')], p = tr.querySelector('.g-status--near');
      if (tr.querySelectorAll('.g-status--near').length !== 1) bad.push(`${idOf(tr)}: ${tr.querySelectorAll('.g-status--near').length} pills`);
      if (p.textContent !== 'Near limit') bad.push(`${idOf(tr)}: reads "${p.textContent}"`);
      if (!r || !r.near || p.getAttribute('title') !== r.near.text || !r.near.text) bad.push(`${idOf(tr)}: title is not the margin text`);
      if (pills.length !== 2 || !pills[0].classList.contains('g-status--pass') || pills[0].textContent !== 'Pass') bad.push(`${idOf(tr)}: not beside a Pass pill`);
    }
    // The warning style: the pill's colour is --warn-text, not the fail colour, with a dashed border.
    const probe = (cls, style) => {
      const s = document.createElement('span');
      if (cls) s.className = cls;
      if (style) s.setAttribute('style', style);
      document.getElementById('guide-body').appendChild(s);
      const c = getComputedStyle(s).color;
      s.remove();
      return c;
    };
    const p0 = document.querySelector('#guide-body .g-status--near');
    const style = p0 ? { color: getComputedStyle(p0).color, border: getComputedStyle(p0).borderTopStyle, warn: probe('', 'color: var(--warn-text)'),
      fail: probe('g-status g-status--fail', ''), pass: probe('g-status g-status--pass', '') } : null;
    const rule = document.querySelector('#g-real .g-near-rule');
    const ruleAfter = !!rule && !!rule.previousElementSibling && !!rule.previousElementSibling.querySelector('table.g-other');
    return { flags, want, got, onNotPass, bad, style, missing: want.filter((id) => !shown.some((tr) => idOf(tr) === id)),
      rule: rule ? rule.textContent : null, ruleAfter };
  });
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
  const okStyle = !nl.style || (nl.style.color === nl.style.warn && nl.style.color !== nl.style.fail && nl.style.color !== nl.style.pass && nl.style.border === 'dashed');
  check(`[${label}] U5-1: a "Near limit" pill shows exactly on the bundled rows with near.warn, never on a failing row, in the warning style with the margin as its title`,
    nl.flags && sameSet(nl.want, nl.got) && nl.missing.length === 0 && nl.onNotPass.length === 0 && nl.bad.length === 0 && okStyle &&
      nl.rule === 'Near limit: the check passes, but by no more than its margin (0.03 in ρ; one run or one item; 10% of the bound; 15% for run times).' && nl.ruleAfter,
    !nl.flags ? 'the bundled scores carry no near-limit flags (a build from scores before package 5)'
      : `flagged [${nl.want.join(', ')}], pills [${nl.got.join(', ')}]${nl.missing.length ? `; not shown ${nl.missing.join(', ')}` : ''}` +
        `${nl.onNotPass.length ? `; on rows that do not pass ${nl.onNotPass.join(', ')}` : ''}${nl.bad.length ? `; ${nl.bad.slice(0, 3).join('; ')}` : ''}` +
        `${okStyle ? '' : `; style ${JSON.stringify(nl.style)}`}${nl.rule && nl.ruleAfter ? '' : '; the rule sentence is missing or misplaced'}`);
  // U5-2 (SPEC §7.4, SPEC-HISTORY §13.6.1): the survivor-tail row is the re-based check on 72 seeds, and says so.
  const tl = await page.evaluate(() => {
    const tr = document.querySelector('#g-real table.g-other tr[data-row="tail.brazil"]');
    const Z = window.ZREALISM, r = Z && Array.isArray(Z.rows) ? Z.rows.find((x) => x.id === 'tail.brazil') : null;
    return { name: tr ? tr.querySelector('th').textContent : null, n: r && typeof r.n === 'number' ? r.n : null };
  });
  check(`[${label}] U5-2: the guide's survivor-tail row says 72 seeds`, !!tl.name && /\b72 seeds\b/.test(tl.name) && tl.n === 72,
    `"${tl.name}"; bundled n ${tl.n}`);
  // The index scrolls inside the sheet and never touches the URL hash (it holds scenario codes).
  const h0 = await page.evaluate(() => location.hash);
  await page.click('#guide-toc button[data-target="g-real"]');
  await waitFor(page, () => Math.abs(document.getElementById('g-real').getBoundingClientRect().top - 108) < 40, null, 3000);
  await sleep(150);
  const t = await page.evaluate(() => ({ hash: location.hash, top: Math.round(document.getElementById('g-real').getBoundingClientRect().top),
    scrolled: document.getElementById('guide').scrollTop, focus: document.activeElement && document.activeElement.id,
    cur: (document.querySelector('#guide-toc button[aria-current="true"]') || {}).textContent || '' }));
  check(`[${label}] U-5: a TOC button scrolls to its section without changing location.hash`, t.hash === h0 && t.scrolled > 200 && t.top < 200 && t.focus === 'g-real-h',
    `hash "${t.hash}", section top ${t.top}, scrolled ${t.scrolled}, focus ${t.focus}, current "${t.cur}"`);
  await shot(page, `guide-${label}`);
  // Tab stays inside the dialog.
  const out = [];
  for (let k = 0; k < 14; k++) {
    await page.keyboard.press('Tab');
    if (!(await page.evaluate(() => document.getElementById('guide').contains(document.activeElement)))) out.push(await focusOf(page));
  }
  check(`[${label}] U-5: Tab stays inside the guide`, out.length === 0, out.length ? 'escaped to ' + out.join(', ') : '14 tabs inside');
  await page.keyboard.press('Escape');
  const c = await page.evaluate(() => ({ open: window.ZedDebug.guideOpen, focus: document.activeElement && document.activeElement.id,
    playing: document.body.classList.contains('is-playing'), exp: document.getElementById('btn-guide').getAttribute('aria-expanded') }));
  check(`[${label}] U-5: Esc closes the guide, focus returns to the masthead button and playback resumes`, !c.open && c.focus === 'btn-guide' && c.playing && c.exp === 'false', JSON.stringify(c));
  await page.evaluate(() => window.ZedDebug.pause());
  // From the help popover, and with G.
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.type('?');
  await page.click('#help-guide');
  const fh = await page.evaluate(() => ({ open: window.ZedDebug.guideOpen, help: !document.getElementById('help').hidden }));
  await page.keyboard.press('Escape');
  const fh2 = await page.evaluate(() => ({ open: window.ZedDebug.guideOpen, focus: document.activeElement && document.activeElement.id }));
  check(`[${label}] U-5: the help's "How the simulation works" opens the guide; Esc returns focus to the help button`,
    fh.open && !fh.help && !fh2.open && fh2.focus === 'btn-help', `${JSON.stringify(fh)} -> ${JSON.stringify(fh2)}`);
  await page.focus('#btn-table');
  await page.keyboard.press('g');
  const fg = await page.evaluate(() => window.ZedDebug.guideOpen);
  await page.keyboard.press('Escape');
  const fg2 = await page.evaluate(() => ({ open: window.ZedDebug.guideOpen, focus: document.activeElement && document.activeElement.id }));
  check(`[${label}] U-5: G opens the guide; Esc returns focus to where it was`, fg && !fg2.open && fg2.focus === 'btn-table', `${fg} -> ${JSON.stringify(fg2)}`);
}

// U-5 at a narrow width, in a theme, and with hand-made stale scores.
async function guideNarrowChecks(page, label, { stale = false, darkBg = null } = {}) {
  if (stale) await page.evaluate(() => { if (window.ZREALISM) window.ZREALISM.stale = true; });
  await page.click('#btn-guide');
  await sleep(300);
  const r = await page.evaluate(() => {
    const g = document.getElementById('guide');
    return { open: !g.hidden, sw: document.documentElement.scrollWidth, iw: innerWidth, gsw: g.scrollWidth, gcw: g.clientWidth,
      bg: getComputedStyle(g).backgroundColor, stale: !!document.querySelector('#g-real .g-stale'),
      staleText: (document.querySelector('#g-real .g-stale') || {}).textContent || '', label: document.querySelector('#btn-guide .guide-short').getClientRects().length > 0 };
  });
  check(`[${label}] U-5: the guide opens with no horizontal scroll (tables scroll inside themselves)`, r.open && r.sw <= r.iw && r.gsw <= r.gcw,
    `page ${r.sw}/${r.iw}, sheet ${r.gsw}/${r.gcw}`);
  if (r.iw < 480) check(`[${label}] the masthead button reads "Guide" under 480 px`, r.label);
  if (darkBg) check(`[${label}] U-5: the guide follows the dark theme`, r.bg === darkBg, r.bg);
  if (stale) check(`[${label}] U-5: with stale scores the guide says so first`, r.stale && r.staleText === 'These scores were measured on an earlier build of the engine or its data.', r.staleText);
  await shot(page, `guide-${label}`);
  await page.keyboard.press('Escape');
}

// U-4: Denying and sea crossings on a scenario code (the demo's scenario, loaded as a code), and Malta's borders.
async function scenarioChecks(page) {
  await page.evaluate(() => {
    const Z = window.ZSim, D = Z.DEMO;
    window.location.hash = Z.encode({ patientZero: D.patientZero, seed: D.seed, params: Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS[D.preset].params) });
  });
  await waitFor(page, () => window.ZedDebug.sim.day === 0 && !document.body.classList.contains('is-demo'), null, 5000);
  // Malta has no land border or link, only sea routes: it has something to seal.
  const mt = await page.evaluate(() => window.ZedDebug.mapXY('470'));
  await page.mouse.move(mt.x, mt.y);
  await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
  const m = await page.evaluate(() => [...document.querySelectorAll('#tooltip .tt-row')].map((r) => r.textContent).find((t) => /^Borders/.test(t)) || '');
  const name = await page.evaluate(() => (document.querySelector('#tooltip .tt-name') || {}).textContent);
  check('[scenario] U-4: Malta (sea routes only) shows "Borders: Open", not "None"', name === 'Malta' && m === 'BordersOpen', `${name}: ${m}`);
  await page.mouse.move(5, 5);
  // The first arrival by sea: an arc starting at the route's port of the source country, and the first-case line.
  const sea = await page.evaluate(() => {
    const D = window.ZedDebug, sim = D.sim;
    let ev = null;
    for (let d = sim.day + 1; d <= 150 && !sim.outcome; d++) {
      D.runTo(d);
      ev = sim.events.find((e) => e.day === sim.day && e.type === 'arrival' && e.data && e.data.via === 'sea');
      if (ev) break;
    }
    if (!ev) return null;
    const R = window.ZDATA.sea[ev.data.route], from = ev.data.from;
    const port = R.a === from ? R.portA : R.portB;
    return { day: ev.day, key: ev.key, from, route: R.name, kind: R.kind, port, st: D.fxStats(), text: ev.text };
  });
  if (!sea) { check('[scenario] U-4: a first arrival by sea within 150 days', false, 'none'); return; }
  const arc = sea.st.sea.find((a) => a.from === sea.from && a.to === sea.key);
  check('[scenario] U-4: a sea crossing is drawn as an arc that starts at the route\'s port', !!arc && !!arc.start && arc.start[0] === sea.port[0] && arc.start[1] === sea.port[1] && arc.seeded,
    `day ${sea.day}: ${sea.text}; arcs ${JSON.stringify(sea.st.sea.slice(0, 3))}`);
  await shot(page, 'scenario-sea');
  const p = await page.evaluate((k) => window.ZedDebug.mapXY(k), sea.key);
  await page.mouse.move(p.x, p.y);
  await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
  const fc = await page.evaluate(() => [...document.querySelectorAll('#tooltip .tt-row')].map((r) => r.textContent).find((t) => /^First case/.test(t)) || '');
  await page.mouse.move(5, 5);
  const fromName = await page.evaluate((k) => window.ZSim.nameOf(window.ZedDebug.world, window.ZedDebug.world.indexOf(k)), sea.from);
  check(`[scenario] U-4: the tooltip's first case reads "by ${sea.kind} from …" with the route`, fc === `First caseDay ${sea.day} · by ${sea.kind} from ${fromName} (${sea.route})`, fc);
  // Denying: a mapped country whose denial ended in an announcement. While it denies: the chip, the dash-dot outline and the
  // why-text; on the day it announces, the chip is gone.
  const den = await page.evaluate(() => {
    const D = window.ZedDebug, sim = D.sim, w = sim.world, F = window.ZSim.FLAG.DENYING, h = sim.hist, N = w.n;
    D.runTo(sim.day + 20);
    for (let i = 0; i < N; i++) {
      if (w.point[i] || !w.inhabited[i]) continue;
      let a = -1;
      for (let d = 0; d <= sim.day; d++) if (h.flags[d * N + i] & F) { a = d; break; }
      if (a < 0) continue;
      let b = a;
      while (b <= sim.day && (h.flags[b * N + i] & F)) b++;
      if (b - a >= 3 && b <= sim.day && sim.state.announceDay[i] === b) return { key: w.countries[i].key, name: w.countries[i].name, a, b };
    }
    return null;
  });
  if (!den) { check('[scenario] U-4: a country denies, then announces', false, 'none found'); return; }
  await page.click('#country-search', { clickCount: 3 });
  await page.type('#country-search', den.name);
  await page.keyboard.press('Enter');
  await waitFor(page, (n) => document.getElementById('cp-name').textContent === n, den.name);
  const at = (d) => page.evaluate((d, k) => {
    window.ZedDebug.view(d);
    const path = document.querySelector(`#map path.country[data-key="${k}"]`), ov = document.querySelector('#map .overlay-deny');
    const chip = document.getElementById('cp-status');
    return { chip: chip.textContent, cls: chip.className, outline: path.classList.contains('is-denying'), dash: getComputedStyle(path).strokeDasharray,
      ovDash: getComputedStyle(ov).strokeDasharray, ov: (ov.getAttribute('d') || '').length > 0, why: document.getElementById('cp-why-text').textContent,
      legend: getComputedStyle(document.querySelector('#legend .swatch .is-denying')).strokeDasharray,
      tl: [...document.querySelectorAll('#cp-timeline li')].map((l) => l.textContent),
      // sealed by its neighbours' news while denying (the dash-dot stands in for the dashes; the why-text says so)
      sealed: (() => { const s = window.ZedDebug.sim, w = s.world, i = w.indexOf(k);
        return !!(s.hist.flags[d * w.n + i] & window.ZSim.FLAG.BORDER_CLOSED) && w.landFrom[i + 1] > w.landFrom[i]; })() };
  }, d, den.key);
  const x = await at(den.a + 1);
  await shot(page, 'scenario-denying');
  check(`[scenario] U-4: ${den.name} denying on day ${den.a + 1}: "Denying" chip, dash-dot outline (4 2 1 2), why-text`,
    // (the selected country's own stroke is the selection ring; the denying overlay above it carries the dash-dot)
    x.chip === 'Denying' && /chip--denying/.test(x.cls) && x.outline && x.ov && /^4(px)?, 2(px)?, 1(px)?, 2(px)?$/.test(x.ovDash) &&
    new RegExp(`The government has known since day ${den.a} but denies it\\.`).test(x.why) && /^4(px)?, 2(px)?, 1(px)?, 2(px)?$/.test(x.legend) &&
    (!x.sealed || /It has sealed its borders( and grounded its flights)? all the same, after other countries' news\./.test(x.why)),
    `${x.chip} / overlay ${x.ovDash} / legend ${x.legend} / sealed ${x.sealed} / ${x.why.slice(-110)}`);
  const y = await at(den.b);
  check(`[${'scenario'}] U-4: on its announcement day (${den.b}) the chip is gone and the timeline shows "Admitted"`,
    y.chip !== 'Denying' && !y.outline && y.tl.some((t) => t === `Admitted Day ${den.b}`) && y.tl.some((t) => t === `Detected Day ${den.a}`), `${y.chip}; ${y.tl.join(' | ')}`);
  await page.evaluate(() => window.ZedDebug.view(window.ZedDebug.sim.day));
}


// ---------------------------------------------------------------- package 4: regions (SPEC §7.6 U4-2 … U4-8)
// The shown region dots, from the DOM: none hidden counted; overlaps beyond half the smaller radius; centres outside
// their country's polygon (SVG isPointInFill on the country's path) or off the plate.
const regionDotState = (page) => page.evaluate(() => {
  const svg = document.getElementById('map'), vb = svg.viewBox.baseVal;
  const dots = [...document.querySelectorAll('#map circle.region')].filter((c) => !c.hasAttribute('hidden'))
    .map((c) => ({ r: +c.getAttribute('data-r'), key: c.getAttribute('data-key'), x: +c.getAttribute('cx'), y: +c.getAttribute('cy'), rad: +c.getAttribute('r') }));
  const bad = [];
  for (let a = 0; a < dots.length; a++) {
    for (let b = a + 1; b < dots.length; b++) {
      const A = dots[a], B = dots[b], ov = A.rad + B.rad - Math.hypot(A.x - B.x, A.y - B.y);
      if (ov > 0.5 * Math.min(A.rad, B.rad)) bad.push(`${A.r}×${B.r} by ${ov.toFixed(2)} px`);
    }
  }
  const out = [];
  for (const D of dots) {
    const p = document.querySelector(`#map path.country[data-key="${D.key}"]`);
    const pt = svg.createSVGPoint();
    pt.x = D.x; pt.y = D.y;
    if (!p || !p.isPointInFill(pt)) out.push(`${D.r} (${D.key})`);
  }
  const off = dots.filter((D) => D.x < 0 || D.y < 0 || D.x > vb.width || D.y > vb.height).map((D) => D.r);
  const by = {};
  for (const D of dots) by[D.key] = (by[D.key] || 0) + 1;
  return { n: dots.length, by, bad, out, off, small: dots.filter((D) => D.rad < 1).length, w: vb.width,
    zoom: window.ZedDebug.world ? null : null };
});
const CHIPS = ['world', 'n-america', 's-america', 'europe', 'africa', 'asia', 'oceania'];
async function chip(page, id) {
  await page.evaluate((c) => document.querySelector(`#region-chips button[data-region="${c}"]`).click(), id);
  await sleep(750);   // the zoom tween (600 ms; instant under reduced motion)
}

// U4-2: the dots at the world view and at every continent zoom.
async function regionDotChecks(page, label, { phone = false } = {}) {
  const issues = [];
  let total = 0;
  for (const c of CHIPS) {
    await chip(page, c);
    const st = await regionDotState(page);
    total += st.n;
    if (st.bad.length) issues.push(`${c}: overlap ${st.bad.slice(0, 3).join(', ')}`);
    if (st.out.length) issues.push(`${c}: outside its country ${st.out.slice(0, 4).join(', ')}`);
    if (st.off.length) issues.push(`${c}: off the plate ${st.off.length}`);
    if (st.small) issues.push(`${c}: ${st.small} under 1 px`);
    if (c === 'world' && st.n) issues.push(`world view shows ${st.n} dots`);
    if (phone && st.n) issues.push(`${c}: ${st.n} dots on a phone with nothing selected`);
    if (!phone && c === 's-america') {
      const nb = await page.evaluate(() => { const W = window.ZedDebug.world, i = W.indexOf('076'); return W.rFirst[i + 1] - W.rFirst[i]; });
      if (st.by['076'] !== nb) issues.push(`s-america: Brazil ${st.by['076']}/${nb} dots`);
    }
    if (!phone && c === 'asia') {
      const w = await page.evaluate(() => { const W = window.ZedDebug.world, k = (key) => { const i = W.indexOf(key); return W.rFirst[i + 1] - W.rFirst[i]; }; return { chn: k('156'), ind: k('356') }; });
      if (st.by['156'] !== w.chn || st.by['356'] !== w.ind) issues.push(`asia: China ${st.by['156']}/${w.chn}, India ${st.by['356']}/${w.ind} dots`);
    }
  }
  await chip(page, 'world');
  check(`[${label}] U4-2: region dots: none at the world view${phone ? ' or on a phone with nothing selected' : ', every split country\'s at a continent zoom (Brazil, China, India all)'}; no overlap, none outside its country or under 1 px`,
    issues.length === 0 && (phone || total > 0), issues.slice(0, 4).join('; ') || `${total} dots over ${CHIPS.length} views`);
}

// U4-2 / U4-3 on a phone: only the selected country's dots, and they are display-only (a tap hits the country).
async function regionPhoneChecks(page, label) {
  await page.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await waitFor(page, () => document.getElementById('cp-name').textContent === 'Brazil');
  await sleep(400);
  const st = await regionDotState(page);
  const keys = Object.keys(st.by);
  check(`[${label}] U4-2: with Brazil selected only Brazil's region dots show, apart and inside it`,
    st.n >= 1 && keys.length === 1 && keys[0] === '076' && !st.bad.length && !st.out.length, `${st.n} dots ${JSON.stringify(st.by)}; ${st.bad.concat(st.out).slice(0, 3).join(', ')}`);
  // Tap the biggest dot that is not under the sheet: the country is hit, no region is picked.
  await page.evaluate(() => { const m = document.getElementById('map'); window.scrollTo(0, m.getBoundingClientRect().top + window.scrollY - 4); });
  await sleep(200);
  const d = await page.evaluate(() => window.ZedDebug.regionDots().filter((x) => {
    const e = document.elementFromPoint(x.x, x.y);
    return e && e.closest && e.closest('#map');
  }).sort((a, b) => b.rad - a.rad)[0] || null);
  if (!d) { check(`[${label}] U4-3: a tap on a region dot opens its country, display-only`, false, 'no dot clear of the sheet'); return; }
  await page.evaluate(() => document.getElementById('cp-close').click());
  await page.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await sleep(300);
  await page.evaluate(() => { const m = document.getElementById('map'); window.scrollTo(0, m.getBoundingClientRect().top + window.scrollY - 4); });
  await sleep(200);
  await page.touchscreen.tap(d.x, d.y);
  await sleep(300);
  const r = await page.evaluate(() => ({ name: document.getElementById('cp-name').textContent, open: !document.getElementById('country').hidden,
    sel: window.ZedDebug.selRegion, pressed: document.querySelectorAll('#cp-regions-list button[aria-pressed="true"]').length,
    tip: !document.getElementById('tooltip').hidden }));
  check(`[${label}] U4-3: a tap on a region dot opens its country's panel; dots are display-only`, r.open && r.name === 'Brazil' && r.sel === -1 && r.pressed === 0 && !r.tip,
    `${d.name}: ${JSON.stringify(r)}`);
  // The list on a phone: the 8 largest, then "Show all (13)".
  const l = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#cp-regions-list > li.rg-item')];
    const more = document.getElementById('cp-regions-more');
    return { rows: rows.length, shown: rows.filter((li) => !li.hidden).length, more: !more.hidden ? more.textContent : '' };
  });
  await page.evaluate(() => document.getElementById('cp-regions-more').click());
  const all = await page.evaluate(() => [...document.querySelectorAll('#cp-regions-list > li.rg-item')].filter((li) => !li.hidden).length);
  check(`[${label}] U4-4: on a phone the Regions list shows the 8 largest and "Show all (N)"`, l.shown === 8 && l.more === `Show all (${l.rows})` && all === l.rows,
    JSON.stringify(l) + ` -> ${all}`);
  await page.evaluate(() => document.getElementById('cp-close').click());
}

// U4-3 on a desktop: hovering a Russian region dot shows its tooltip; clicking it opens Russia with the row picked;
// a click just outside a dot's radius picks no region.
async function regionPointerChecks(page, label) {
  let d = null;
  for (const c of ['asia', 'europe']) {
    await chip(page, c);
    d = await page.evaluate(() => window.ZedDebug.regionDots().filter((x) => x.key === '643' && x.rad >= 2.5).find((x) => {
      const e = document.elementFromPoint(x.x, x.y);
      return e && (e.id === 'map' || (e.closest && e.closest('#map') && !e.closest('.points')));
    }) || null);
    if (d) break;
  }
  if (!d) { check(`[${label}] U4-3: a Russian region dot`, false, 'none shown'); return; }
  await page.mouse.move(d.x, d.y);
  await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
  const t = await page.evaluate(() => {
    const el = document.getElementById('tooltip');
    return { hidden: el.hidden, name: (el.querySelector('.tt-name') || {}).textContent || '', line: (el.querySelector('.tt-line') || {}).textContent || '',
      regional: el.hasAttribute('data-regional'), cls: (document.querySelector('#map circle.region.is-hover') || { getAttribute: () => '' }).getAttribute('data-r') };
  });
  check(`[${label}] U4-3: hovering a Russian region dot shows "{Region}, Russia · people · % in the open · reached day / untouched"`,
    !t.hidden && t.name === `${d.name}, Russia` && t.regional && /^[\d.,]+ ?\w* people · (>?\d+|<1)% in the open · (reached day \d+|untouched)/.test(t.line) && +t.cls === d.r,
    `${t.name} | ${t.line}`);
  await page.mouse.click(d.x, d.y);
  await waitFor(page, () => document.getElementById('cp-name').textContent === 'Russia', null, 2000);
  await sleep(300);
  const c = await page.evaluate((r) => ({ name: document.getElementById('cp-name').textContent, sel: window.ZedDebug.selRegion,
    row: (() => { const li = document.querySelector(`#cp-regions-list li[data-r="${r}"]`); return li ? { sel: li.classList.contains('is-sel'), pressed: li.querySelector('button').getAttribute('aria-pressed') } : null; })(),
    dot: (document.querySelector(`#map circle.region[data-r="${r}"]`) || { getAttribute: () => '' }).getAttribute('class') }), d.r);
  check(`[${label}] U4-3: clicking it opens Russia's panel with its row picked and its dot marked`,
    c.name === 'Russia' && c.sel === d.r && c.row && c.row.sel && c.row.pressed === 'true' && /\bis-sel\b/.test(c.dot), JSON.stringify(c));
  await shot(page, `regions-russia-${label}`);
  // Just outside the drawn radius (and clear of every other dot), the click goes to the shape below: no region picked.
  const miss = await page.evaluate((D) => {
    const all = window.ZedDebug.regionDots();
    for (const a of [0, 1.57, 3.14, 4.71]) {
      const x = D.x + Math.cos(a) * (D.rad + 2), y = D.y + Math.sin(a) * (D.rad + 2);
      if (all.every((o) => Math.hypot(o.x - x, o.y - y) > o.rad + 0.5)) {
        const e = document.elementFromPoint(x, y);
        if (e && e.matches && e.matches('path.country')) return { x, y, key: e.getAttribute('data-key') };
      }
    }
    return null;
  }, d);
  if (miss) {
    await page.mouse.click(miss.x, miss.y);
    await sleep(250);
    const m = await page.evaluate(() => ({ sel: window.ZedDebug.selRegion, name: document.getElementById('cp-name').textContent }));
    check(`[${label}] U4-3: a click just outside a region dot's radius picks no region`, m.sel === -1, JSON.stringify(m));
  }
  await page.evaluate(() => { if (!document.getElementById('country').hidden) document.getElementById('cp-close').click(); });
  await chip(page, 'world');
}

// U4-4: Brazil's Regions list on the view day: one row per region by people, the walking row, the zombies summing to
// the country's; a row picks its dot.
async function regionListChecks(page, label) {
  await page.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await waitFor(page, () => document.getElementById('cp-name').textContent === 'Brazil');
  await sleep(400);
  const r = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, w = s.world, i = w.indexOf('076'), d = D.viewDay;
    const box = document.getElementById('panel-regions');
    const rows = [...document.querySelectorAll('#cp-regions-list > li.rg-item')];
    const walk = document.querySelector('#cp-regions-list > li.rg-walk');
    const zs = rows.reduce((a, li) => a + +li.getAttribute('data-z'), 0) + (walk ? +walk.getAttribute('data-z') : NaN);
    const want = s.hist.Z[d * w.n + i];
    const order = rows.map((li) => +li.getAttribute('data-r'));
    return { shown: !box.hidden && box.hasAttribute('data-regional'), rows: rows.length, k: w.rFirst[i + 1] - w.rFirst[i],
      sorted: order.every((r, k) => k === 0 || w.rPop0[order[k - 1]] >= w.rPop0[r]) && order[0] === w.rFirst[i],
      walk: walk ? walk.textContent : '', zs, want, sum: document.getElementById('cp-regions-sum').textContent,
      names: rows.slice(0, 2).map((li) => li.querySelector('.rg-name').textContent) };
  });
  check(`[${label}] U4-4: Brazil's Regions list: a row per region by people, the walking row, zombies summing to the country's`,
    r.shown && r.rows === r.k && r.sorted && /^Walking between regions[\d.]+[KMB]? zombies?$/.test(r.walk) && Math.abs(r.zs - r.want) <= Math.max(0.5, 1e-5 * r.want) &&
    new RegExp(`^${r.k} regions: \\d+ reached, \\d+ overrun, \\d+ fallen`).test(r.sum), `${r.rows}/${r.k} rows (${r.names.join(', ')}…), "${r.walk}", Σ ${r.zs.toFixed(1)} vs ${r.want.toFixed(1)}; "${r.sum}"`);
  await page.click('#cp-regions-list li.rg-item:nth-child(3) button');
  const p = await page.evaluate(() => {
    const li = document.querySelector('#cp-regions-list li.rg-item:nth-child(3)'), r = +li.getAttribute('data-r');
    return { r, sel: window.ZedDebug.selRegion, pressed: li.querySelector('button').getAttribute('aria-pressed'),
      dot: (document.querySelector(`#map circle.region[data-r="${r}"]`) || { getAttribute: () => 'missing' }).getAttribute('class') };
  });
  check(`[${label}] U4-4: a row picks its region's dot on the map`, p.sel === p.r && p.pressed === 'true' && /\bis-sel\b/.test(p.dot), JSON.stringify(p));
  await shot(page, `regions-brazil-${label}`);
}

// U4-7: region text only inside [data-regional] (every visible text node and every aria-label).
const wordingScan = (page) => page.evaluate(() => {
  const RX = /\bregions?\b/i, bad = [];
  const name = (el) => el.id || (el.className && el.className.baseVal != null ? el.className.baseVal : el.className) || el.tagName;
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (!RX.test(n.textContent)) continue;
    const el = n.parentElement;
    if (!el || el.closest('script, style, [hidden]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
    if (!el.closest('[data-regional]')) bad.push(`text in ${name(el)}: "${n.textContent.trim().slice(0, 50)}"`);
  }
  for (const el of document.querySelectorAll('[aria-label]')) {
    if (RX.test(el.getAttribute('aria-label')) && !el.closest('[data-regional]')) bad.push(`aria-label on ${name(el)}: "${el.getAttribute('aria-label')}"`);
  }
  return bad;
});
async function wordingChecks(page, label) {
  const chips = await page.evaluate(() => document.getElementById('region-chips').getAttribute('aria-label'));
  await page.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await waitFor(page, () => document.getElementById('cp-name').textContent === 'Brazil');
  await page.evaluate(() => { document.getElementById('cp-regions-news').open = true; });
  await sleep(300);
  const a = await wordingScan(page);
  await page.evaluate(() => document.getElementById('cp-close').click());
  await page.click('#btn-guide');
  await sleep(300);
  const b = await wordingScan(page);
  await page.keyboard.press('Escape');
  check(`[${label}] U4-7: "Zoom to continent"; region text only inside [data-regional], with Brazil's panel open and with the guide open`,
    chips === 'Zoom to continent' && a.length === 0 && b.length === 0, `${chips}; ${a.concat(b).slice(0, 4).join('; ') || 'clean'}`);
}

// U4-5: the guide's Regions section against the engine and the bundled scores.
async function guideRegionChecks(page, label) {
  await page.click('#btn-guide');
  await sleep(300);
  await page.evaluate(() => document.querySelector('#guide-toc button[data-target="guide-regions"]').click());
  await sleep(500);
  const g = await page.evaluate(() => {
    const sec = document.getElementById('guide-regions'), Z = window.ZREALISM, w = window.ZSim.createWorld(window.ZDATA);
    if (!sec) return { missing: true };
    const badZr = [];
    for (const el of document.querySelectorAll('#guide-body .zr')) {
      const row = Z.rows.find((r) => r.id === el.dataset.zr), dg = +el.dataset.digits, sc = +(el.dataset.scale || 1);
      let v = row;
      for (const k of el.dataset.zk.split('.')) v = v != null ? v[k] : null;
      const want = typeof v === 'number' ? (Math.round(v * sc * 10 ** dg) / 10 ** dg).toFixed(dg).replace(/^-/, '−') : '—';
      if (el.textContent !== want) badZr.push(`${el.dataset.zr}.${el.dataset.zk}: ${el.textContent} ≠ ${want}`);
    }
    // The split rule as the guide states it, against the world: mapped, inhabited, and (1M km² and 1M people) or 80M.
    const rule = [...sec.querySelectorAll('[data-rule]')].map((e) => e.textContent).join(' | ');
    const ruleBad = [];
    for (let i = 0; i < w.n; i++) {
      const c = w.countries[i];
      if (!w.inhabited[i] || (w.point && w.point[i])) continue;
      if (((+c.areaKm2 >= 1e6 && +c.pop >= 1e6) || +c.pop >= 8e7) !== (w.split[i] === 1)) ruleBad.push(c.iso3);
    }
    const text = sec.textContent.replace(/\s+/g, ' '), all = document.getElementById('guide-body').textContent.replace(/\s+/g, ' ');
    const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace(/^-/, '−');
    const on = Z.rows.find((r) => r.id === 'regions.timingOn'), off = Z.rows.find((r) => r.id === 'regions.timingOff');
    const tenfold = [...all.matchAll(/([−\-\d.]+) days per tenfold area/g)].map((m) => m[1]);
    const data = document.getElementById('g-data').textContent.replace(/\s+/g, ' ');
    return {
      badZr, nZr: document.querySelectorAll('#guide-body .zr').length, rule, ruleBad, regional: sec.hasAttribute('data-regional'),
      step: /losing half the people takes a median [\d.]+ days longer than it would as one crowd \([\d.]+ with responses off\)\. That added delay is what regions claim/.test(text),
      // Decision D1 (option (a), SPEC Appendix A1): said plainly, from the bundled rows: the pre-registered target (the
      // row's preRegistered field, or the number in its target text) failed, and, when both slopes' 90% intervals reach
      // zero, "It does not grow measurably with area within the split countries."; with the step rows carrying the
      // target, that the added delay became the target after the pre-registered one failed (final fix, issue 12)
      slope: (() => {
        const pre = on && on.preRegistered && typeof on.preRegistered.target === 'number' ? on.preRegistered.target : on ? +(/≥\s*([\d.]+)/.exec(String(on.target)) || [])[1] : NaN;
        if (!on || !off || !(pre > 0)) return false;
        if (on.value >= pre || off.value >= pre) return /Within those countries the delay grows with area/.test(text);
        const zero = on.ci90[0] <= 0 && off.ci90[0] <= 0;
        // the table: a slope row that no longer carries its target shows the pre-registered one and its result
        const rowOk = (r) => {
          if (r.status || !r.preRegistered || r.preRegistered.carriesTarget) return true;
          const tr = sec.querySelector(`tr[data-row="${r.id}"]`), td = tr ? tr.querySelectorAll('td') : [];
          return td.length === 3 && td[1].textContent === `Pre-registered: ≥ ${pre} d per tenfold area (report)` && td[2].textContent === (r.preRegistered.met ? 'Met' : 'Failed');
        };
        const stepT = (r) => !!(r && r.target && r.target !== 'report' && r.status);
        const stepOn = Z.rows.find((r) => r.id === 'regions.timingStepOn'), stepOff = Z.rows.find((r) => r.id === 'regions.timingStepOff');
        return new RegExp(`${zero ? 'It does not grow measurably with area within the split countries\\.' : 'It grows far less with area than we set out to show\\.'} Before building regions we set ourselves a target of ${pre} days more for every tenfold increase in a split country's area, and that target failed: the delay changes by [−\\d.]+ days per tenfold area with responses on and [−\\d.]+ with them off`).test(text) &&
          (!zero || /the 90% intervals of both reach zero/.test(text)) && rowOk(on) && rowOk(off) &&
          (!(stepT(stepOn) && stepT(stepOff)) || /Regions add a step, not a slope, so after that failure the added delay itself became the target\./.test(text));
      })(),
      // Item 3: where it starts; item 4: where flights land (and the arcs), in the engine's terms and region names.
      starts: /A patient zero starts in the region holding the country's busiest airport, unless the setup's “Start in” picks another/.test(text) &&
        text.includes(`in China that is ${window.ZSim.regionNameOf(w, w.rFirst[w.indexOf('156')] + window.ZSim.defaultRegion(w, '156'))}`) &&
        text.includes(`in the United States ${window.ZSim.regionNameOf(w, w.rFirst[w.indexOf('840')] + window.ZSim.defaultRegion(w, '840'))}`) && !/most populous region/.test(text),
      abroad: /A flight takes off from the region holding its departure airport and lands in the region holding its arrival airport/.test(text) && !/drawn by its share of the country's airport traffic/.test(text),
      // the holdout's day-730 sentinel and the median over the runs in which every region is overrun (final review)
      sentinel: /or is never overrun by day 730, which then counts as day 730: that is the case in \d+ of those \d+ runs\. Over the \d+ runs in which every region is overrun, the median is \d+ days/.test(text),
      tenfold, tenfoldOk: tenfold.length >= 1 && tenfold.every((x) => x === fmt1(on.value)),
      pooled: document.querySelectorAll('#guide-body tr[data-row^="regions.timingPooled"]').length,
      calibrated: /set by the walking speed \(\d+ km a day\), which is calibrated, not measured/.test(text),
      usa: /the United States shows (no last stand|a last stand of \d+ days) with responses on/.test(text),
      closures: /When a country grounds its flights, its domestic flights stop too/.test(text),
      table: sec.querySelectorAll('tbody tr').length,
      credit: /Regional populations derived from GHS-POP R2023A \(European Commission, Joint Research Centre; Schiavina et al\. 2023\), CC BY 4\.0/.test(data) && /Natural Earth admin-1/.test(data),
    };
  });
  await shot(page, `guide-regions-${label}`);
  await page.keyboard.press('Escape');
  check(`[${label}] U4-5: the guide's Regions section: engine numbers, the split rule against the world, scores equal to ZREALISM, the step's words and the failed pre-registered slope (D1), the busiest airport's region, flights landing by airport, calibrated holdout, GHS-POP credit`,
    !g.missing && g.regional && g.badZr.length === 0 && g.nZr >= 5 && g.ruleBad.length === 0 && g.rule === '1 million km² | 1 million people | 80 million people' &&
    g.step && g.slope && g.starts && g.abroad && g.sentinel && g.tenfoldOk && g.pooled === 0 && g.calibrated && g.usa && g.closures && g.table === 8 && g.credit,
    JSON.stringify(Object.assign({}, g, { tenfold: g.tenfold.join(',') })).slice(0, 400));
}

// U4-4: "Start in" and Z3 codes: the default region (the busiest airport's, the approved fix of item 3) first; a
// non-default region writes a Z3 code, the run starts there, and the code replays it.
async function regionSetupChecks(page, label) {
  await page.click('#btn-setup');
  await page.select('#pz-select', '076');
  await sleep(100);
  const f = await page.evaluate(() => {
    const row = document.getElementById('setup-region-row'), sel = document.getElementById('setup-region');
    return { shown: !row.hidden && row.getClientRects().length > 0, n: sel.options.length, first: sel.options[0] ? sel.options[0].textContent : '',
      third: sel.options[2] ? sel.options[2].textContent : '', code: document.getElementById('code-input').value, value: sel.value,
      def: window.ZSim.defaultRegion(window.ZedDebug.world, '076') };
  });
  await page.select('#setup-region', '2');
  await sleep(100);
  const code = await page.evaluate(() => document.getElementById('code-input').value);
  check(`[${label}] U4-4: "Start in" lists Brazil's regions, the busiest airport's first and chosen; a non-default region writes a Z3 code`,
    f.shown && f.n === 13 && f.def === 0 && f.value === '0' && f.first === 'Busiest airport: São Paulo' && /^Z2-BRA-/.test(f.code) && /^Z3-BRA-[0-9A-Z]+-[0-9A-Z]{14}-2[0-9A-Z]{2}$/.test(code),
    `${JSON.stringify(f)} -> ${code}`);
  await page.click('#btn-start');
  await sleep(300);
  const s = await page.evaluate(() => {
    const D = window.ZedDebug, sim = D.sim, w = sim.world, ev = sim.events.find((e) => e.type === 'outbreak');
    const r = w.rFirst[w.indexOf('076')] + 2;
    const pz = document.querySelector('#map .pz-marker').getAttribute('transform') || '';
    const dot = window.ZedDebug.regionDots().find((x) => x.r === r);
    return { region: D.runRegion, evRegion: ev && ev.data.region, text: ev && ev.text, want: r, name: w.rName[r], hash: decodeURIComponent(location.hash),
      first: sim.rFirstDay[r], pz, pzAt: (() => { const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(pz); return m ? [+m[1], +m[2]] : null; })(),
      dot: dot ? [dot.px, dot.py] : null };
  });
  check(`[${label}] U4-4: the run starts in that region ("Patient zero: 5 people bitten in {Region}, Brazil"), the crosshair on it`,
    s.region === 2 && s.evRegion === s.want && s.first === 0 && s.text === `Patient zero: 5 people bitten in ${s.name}, Brazil` && s.hash === '#' + code &&
    (!s.dot || (s.pzAt && Math.hypot(s.pzAt[0] - s.dot[0], s.pzAt[1] - s.dot[1]) < 0.6)), JSON.stringify(s));
  // The code replays from its region on a fresh page; a code whose check characters do not match is refused.
  const p2 = await openPage(page.browser(), `${label}-z3`, { view: VIEW.desktop, hash: '#' + code });
  await sleep(400);
  const z = await p2.evaluate(() => ({ region: window.ZedDebug.runRegion, demo: document.body.classList.contains('is-demo'),
    ev: (window.ZedDebug.sim.events.find((e) => e.type === 'outbreak') || {}).text, sel: document.getElementById('setup-region').value }));
  const bad = code.slice(0, -1) + (code.slice(-1) === 'A' ? 'B' : 'A');
  await p2.evaluate(() => document.getElementById('btn-setup').click());
  await p2.evaluate((c) => { const i = document.getElementById('code-input'); i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); }, bad);
  await p2.click('#code-load');
  const inv = await p2.evaluate(() => document.getElementById('code-input').getAttribute('aria-invalid'));
  check(`[${label}] U4-4: a Z3 code replays from its region; a wrong check character is refused`, z.region === 2 && !z.demo && z.sel === '2' && inv === 'true',
    `${JSON.stringify(z)}; ${bad} -> aria-invalid ${inv}`);
  reportLog(p2);
  await p2.close();
}

// The approved fixes of items 3 and 4 (SPEC Appendix A3), on the page. (a) A Sprinter outbreak started in the United States
// from the setup seeds the region holding the country's busiest airport (the South Atlantic): "Start in" shows it first
// as "Busiest airport: {Region}", the code is Z2, the outbreak event, the crosshair and the Regions list name it. (b) At
// the Asia zoom, every arc into a split country ends at the dot of the region holding its arrival airport, which is the
// region the travellers landed in (toRegion), and China's first arrival lands in the region of its airport.
async function hubAndArcChecks(page, label) {
  await page.evaluate(() => window.ZedDebug.pause());
  await page.click('#btn-setup');
  await page.select('#pz-select', '840');
  await sleep(100);
  const f = await page.evaluate(() => {
    const w = window.ZedDebug.world, i = w.indexOf('840'), sel = document.getElementById('setup-region');
    // the United States' busiest airport (largest paxM; airports marked domestic only when there is no other) and its region
    let best = -1;
    w.airports.forEach((a, k) => {
      if (a.country !== i || a.virtual) return;
      const rank = (x) => (x.domestic ? 0 : 1);
      if (best < 0 || rank(a) > rank(w.airports[best]) || (rank(a) === rank(w.airports[best]) && +a.paxM > +w.airports[best].paxM)) best = k;
    });
    let hub = -1;
    window.ZDATA.regions.rows.forEach((row, r) => { if (Array.isArray(row[9]) && row[9].includes(best)) hub = r; });
    return { def: window.ZSim.defaultRegion(w, '840'), hub: hub - w.rFirst[i], hubName: hub >= 0 ? w.rName[hub] : '', iata: w.airports[best] ? w.airports[best].iata : '',
      value: sel.value, first: sel.options[0] ? sel.options[0].textContent : '', n: sel.options.length, code: document.getElementById('code-input').value };
  });
  await page.evaluate(() => document.querySelector('#preset-options input[value="sprinter"]').click());
  await page.click('#btn-start');
  await sleep(300);
  await page.evaluate(() => { window.ZedDebug.pause(); const i = document.getElementById('country-search'); i.value = 'United States'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await waitFor(page, () => document.getElementById('cp-name').textContent === 'United States');
  await sleep(400);
  const s = await page.evaluate(() => {
    const D = window.ZedDebug, sim = D.sim, w = sim.world, i = w.indexOf('840'), ev = sim.events.find((e) => e.type === 'outbreak');
    const r = w.rFirst[i] + window.ZSim.defaultRegion(w, '840');
    const pz = document.querySelector('#map .pz-marker').getAttribute('transform') || '';
    const m = /translate\(([-\d.]+),([-\d.]+)\)/.exec(pz), dot = D.regionDots().find((x) => x.r === r);
    const tag = [...document.querySelectorAll('#cp-regions-list li')].find((li) => li.querySelector('.rg-tag--pz'));
    return { region: D.runRegion, evRegion: ev && ev.data.region, want: r, text: ev && ev.text, name: window.ZSim.regionNameOf(w, r), strain: window.ZSim.strainOf(sim.params),
      hash: decodeURIComponent(location.hash), pzAt: m ? [+m[1], +m[2]] : null, dot: dot ? [dot.px, dot.py] : null, pzRow: tag ? tag.textContent.replace(/\s+/g, ' ') : '',
      origin: document.getElementById('cp-origin').textContent.replace(/\s+/g, ' ') };
  });
  await shot(page, `us-start-${label}`);
  check(`[${label}] item 3: a US Sprinter start from the setup seeds the busiest airport's region ("Busiest airport: {Region}" first, Z2, event, crosshair, Regions list)`,
    f.def >= 0 && f.def === f.hub && f.value === String(f.def) && f.first === `Busiest airport: ${f.hubName}` && f.n >= 2 && /^Z2-USA-/.test(f.code) &&
    s.strain === 'sprinter' && s.region === f.def && s.evRegion === s.want && s.text === `Patient zero: 5 people bitten in ${s.name}, United States` &&
    /^#Z2-USA-/.test(s.hash) && !!s.dot && !!s.pzAt && Math.hypot(s.pzAt[0] - s.dot[0], s.pzAt[1] - s.dot[1]) < 0.6 && s.pzRow.includes(f.hubName) &&
    s.origin.includes(`Patient zero in ${s.name}`),
    `${f.hubName} (${f.iata}) index ${f.hub}; select ${f.value} "${f.first}" ${f.code}; run ${JSON.stringify(s).slice(0, 300)}`);
  // The setup form keeps the run's region.
  const back = await page.evaluate(() => { document.getElementById('btn-setup').click(); const v = document.getElementById('setup-region').value; document.getElementById('setup-close').click(); return v; });
  check(`[${label}] item 3: after the run starts, "Start in" still shows the run's region`, back === String(f.def), back);
  await page.evaluate(() => { const c = document.getElementById('cp-close'); if (c) c.click(); });
  // (b) Arcs at the Asia zoom: the same US Sprinter scenario by code, seeds in turn until flights reach China.
  await page.evaluate(() => document.querySelector('#region-chips button[data-region="asia"]').click());
  await sleep(1000);
  let arcs = [], chn = [], seed = 0, ev = null;
  for (const sd of [3, 1, 2, 4, 5]) {
    seed = sd;
    await page.evaluate((x) => { window.location.hash = window.ZSim.encode({ patientZero: '840', seed: x, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.sprinter.params) }); }, sd);
    await waitFor(page, (x) => window.ZedDebug.sim.seed === x, sd);
    await page.evaluate(() => window.ZedDebug.pause());
    await sleep(200);
    arcs = []; chn = [];
    // to the first arc into China at a drawn dot, and 5 days on (more arcs into other split countries)
    let d0 = -1;
    for (let d = 1; d <= 60 && (d0 < 0 || d <= d0 + 5); d++) {
      const r = await page.evaluate((day) => {
        window.ZedDebug.runTo(day);
        const w = window.ZedDebug.world;
        return window.ZedDebug.arcEnds().filter((a) => w.split[w.indexOf(a.to)] === 1);
      }, d);
      arcs.push(...r);
      chn.push(...r.filter((a) => a.to === '156' && a.endR >= 0));
      if (d0 < 0 && chn.length) d0 = d;
    }
    if (chn.length) break;
  }
  ev = await page.evaluate(() => {
    const s = window.ZedDebug.sim, w = s.world, e = s.events.find((x) => x.type === 'arrival' && x.key === '156' && x.data.via === 'air');
    if (!e) return null;
    let apR = -1;
    window.ZDATA.regions.rows.forEach((row, r) => { if (Array.isArray(row[9]) && row[9].includes(e.data.toAirport)) apR = r; });
    return { region: e.data.region, apR, name: w.rName[e.data.region], apt: w.airports[e.data.toAirport] ? w.airports[e.data.toAirport].iata : '', day: e.day };
  });
  await sleep(150);
  await shot(page, `asia-arcs-${label}`);
  const near = (a, b) => !!a && !!b && Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6;
  const bad = arcs.filter((a) => !(a.toRegion >= 0 && a.aptRegion === a.toRegion && (a.endR < 0 ? near(a.end, a.apt) : a.endR === a.toRegion && near(a.end, a.dot))));
  check(`[${label}] item 4: at the Asia zoom every arc into a split country ends at the dot of the region holding its arrival airport, where the travellers land`,
    chn.length >= 1 && bad.length === 0 && !!ev && ev.region >= 0 && ev.region === ev.apR,
    `seed ${seed}: ${arcs.length} arcs into split countries, ${chn.length} into China at a drawn dot, bad ${JSON.stringify(bad.slice(0, 2))}; China's first arrival ${JSON.stringify(ev)}`);
  await page.evaluate(() => document.querySelector('#region-chips button[data-region="world"]') && document.querySelector('#region-chips button[data-region="world"]').click());
}

// U4-8: the Odds panel at 1,440 px: "Run 10 futures"; from a Lurker run in Brazil they finish in under 3 s and match
// 10 runHeadless calls with the same seeds.
async function oddsRegionChecks(page, label) {
  await page.evaluate(() => {
    window.location.hash = window.ZSim.encode({ patientZero: '076', seed: 5, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.lurker.params) });
  });
  await waitFor(page, () => window.ZSim.strainOf(window.ZedDebug.sim.params) === 'lurker' && window.ZedDebug.sim.day === 0, null, 5000);
  await page.evaluate(() => window.ZedDebug.pause());
  const b = await page.evaluate(() => [document.getElementById('odds-run').textContent, document.getElementById('ec-odds').textContent]);
  // Twice. The first batch in a fresh page also pays for the browser optimising the engine (about a second more in
  // headless Chrome): SPEC §7.7 states it as "under 5 s the first time, under 3 s after", and both are checked.
  const times = [];
  let ok = false;
  for (let k = 0; k < 2; k++) {
    if (k) await page.evaluate(() => { document.getElementById('odds-text').textContent = ''; });
    const t0 = Date.now();
    await page.click('#odds-run');
    ok = await waitFor(page, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
    times.push(Date.now() - t0);
  }
  const ms = times[1], first = times[0];
  const r = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, n = { fell: 0, survived: 0, contained: 0 }, left = [];
    for (let k = 0; k < 10; k++) {
      const h = window.ZSim.runHeadless(D.world, Object.assign({}, s.params), (s.seed + k + 1) >>> 0, '076', { seedCount: 5 });
      n[h.outcome]++; left.push(h.humansLeftFrac);
    }
    left.sort((a, b2) => a - b2);
    const med = (left[4] + left[5]) / 2, pct = (k) => Math.round(100 * k / 10);
    return { text: document.getElementById('odds-text').textContent,
      want: `In 10 futures: fell ${pct(n.fell)}%, long night ${pct(n.survived)}%, contained ${pct(n.contained)}%. Median humans left ${Math.round(med * 100)}%.` };
  });
  check(`[${label}] U4-8: "Run 10 futures"; 10 Lurker futures from Brazil in under 5 s the first time and under 3 s the second, matching 10 runHeadless calls`,
    b[0] === 'Run 10 futures' && b[1] === 'Run 10 futures' && ok && first < 5000 && ms < 3000 && r.text === r.want, `${b.join(' / ')}; ${times.join(' then ')} ms; "${r.text}" vs "${r.want}"`);
}

// ---------------------------------------------------------------- package 6: fog of war (SPEC §5.9, U6-1 … U6-10)
// The fog checks run last, in a browser context of their own: its localStorage (zed.fog) never reaches a page of the
// checks above, which all run with fog off, as a visitor first sees the page. Captures of the guide are of its fog
// sub-section (#g-official) and of section 9's line only, by selector (the guide's held-out rows are never read).
const FOG_EMPTY = 'No government has reported a case yet.';
const FOG_RESP = 'The effect of this change shows when the truth comes out.';
const ICELAND = 'Z2-ISL-8-75562253245102';   // the contained Shambler of the [hash] checks
const scenarioCode = (page, pz, preset, seed) => page.evaluate((a, b, c) => window.ZSim.encode({ patientZero: a, seed: c,
  params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS[b].params) }), pz, preset, seed);
// Loads a scenario code through the URL hash (a run of the visitor's own, paused at day 0).
async function loadCode(page, code) {
  await page.evaluate((c) => { window.location.hash = c; }, code);
  const ok = await waitFor(page, (c) => decodeURIComponent(location.hash) === '#' + c && window.ZedDebug.sim.day === 0 &&
    !document.body.classList.contains('is-demo'), code, 10000);
  await page.evaluate(() => window.ZedDebug.pause());
  return ok;
}
// The first day any government reports in a scenario: an observer-attached replay of the code inside the page (as the
// page starts a run), so the live run can stop the day before.
const firstReportDay = (page, code) => page.evaluate((c) => {
  const Z = window.ZSim, w = window.ZedDebug.world, dec = Z.decode(c), i = w.indexOf(dec.patientZero);
  const s = Z.createSim(w, Object.assign({}, Z.DEFAULT_PARAMS, dec.params), dec.seed >>> 0, { history: true });
  const reg = Number.isInteger(dec.region) ? dec.region : Z.defaultRegion(w, dec.patientZero);
  s.seedOutbreak(dec.patientZero, 5, w.split && w.split[i] === 1 ? { region: reg } : undefined);
  const o = window.ZOfficial.observe(s);
  while (!(o.world.cases[s.day] > 0) && s.day < 120 && !s.outcome) { if (!s.step(1)) break; o.sample(); }
  return o.world.cases[s.day] > 0 ? s.day : -1;
}, code);
// sha256 of a simulation's history and per-day rows (every typed array, by key), in the page.
async function installFogHelpers(page) {
  await page.evaluate(() => {
    window.__simSha = async (s) => {
      const parts = [];
      for (const k of Object.keys(s.history).sort()) { const a = s.history[k]; parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
      for (const k of Object.keys(s.hist || {}).sort()) { const a = s.hist[k]; if (a) parts.push(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); }
      let n = 0;
      for (const p of parts) n += p.length;
      const all = new Uint8Array(n);
      let o = 0;
      for (const p of parts) { all.set(p, o); o += p.length; }
      const d = await crypto.subtle.digest('SHA-256', all);
      return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
    };
    // The stage class a country takes in fog: from the official view (status, reported active cases per person).
    window.__fogStage = (i, v) => {
      const w = window.ZedDebug.world, O = window.ZOfficial.OSTATUS, o = v.status[i];
      if (!w.inhabited[i] || o === O.UNINHABITED) return 'uninhabited';
      if (o === O.NONE) return 'st-0';
      if (o === O.FALLEN) return 'st-5';
      if (o === O.CLEARED) return 'cleared';
      const p = v.active[i] / +w.countries[i].pop;
      return p >= 1e-2 ? 'st-4' : p >= 1e-4 ? 'st-3' : p >= 1e-6 ? 'st-2' : 'st-1';
    };
  });
}
// What a fog page shows of its own state.
const fogState = (page) => page.evaluate(() => ({ fog: window.ZedDebug.fog, btn: document.getElementById('btn-fog').getAttribute('aria-pressed'),
  box: document.getElementById('setup-fog').checked, stamp: !document.getElementById('fog-stamp').hidden, body: document.body.classList.contains('fog-on'),
  code: document.getElementById('code-input').value, hash: location.hash, stored: localStorage.getItem('zed.fog') }));

// U6-1: the toggle.
async function fogToggleChecks(ctx) {
  const p = await openPage(ctx, 'fog-toggle', { view: VIEW.desktop });
  await p.evaluate(() => window.ZedDebug.pause());
  const a = await fogState(p);
  check('[fog] U6-1: fog of war is off by default (button, checkbox, no stamp, nothing stored)',
    a.fog.avail && !a.fog.on && !a.fog.active && a.btn === 'false' && !a.box && !a.stamp && !a.body && a.stored === null, JSON.stringify(a));
  await p.click('#btn-fog');
  const b = await fogState(p);
  await p.evaluate(() => document.activeElement && document.activeElement.blur());
  await p.keyboard.press('f');
  const c = await fogState(p);
  const mods = [];
  for (const m of ['Shift', 'Control', 'Alt', 'Meta']) {
    await p.keyboard.down(m);
    await p.keyboard.press('KeyF');
    await p.keyboard.up(m);
    mods.push((await fogState(p)).fog.on);
  }
  await p.click('#btn-setup');
  await waitFor(p, () => !document.getElementById('setup').hidden);
  await p.click('#setup-fog');
  const d = await fogState(p);
  await p.click('#setup-close');
  const live = await waitFor(p, () => /^Fog of war on: you see only what governments report, as of their last report\.$/.test(document.getElementById('live').textContent), null, 7000);
  check('[fog] U6-1: the map tools\' button, the setup\'s checkbox and F agree; F with Shift, Ctrl, Alt or Meta does nothing; #live says so',
    b.fog.on && b.fog.active && b.btn === 'true' && b.box && b.stamp && b.body && !c.fog.on && c.btn === 'false' && !c.box && !c.stamp && !c.body &&
    mods.every((x) => x === false) && d.fog.on && d.btn === 'true' && d.box && d.stamp && live,
    `button ${b.btn}/${b.box}/${b.stamp}; F ${c.btn}/${c.box}/${c.stamp}; with modifiers ${mods.join(',')}; checkbox ${d.btn}/${d.box}/${d.stamp}; #live ${live}`);
  check('[fog] U6-1: toggling changes neither the scenario code nor the URL hash', [b, c, d].every((x) => x.code === a.code && x.hash === a.hash),
    `${a.code} "${a.hash}" -> ${[b, c, d].map((x) => `${x.code} "${x.hash}"`).join(', ')}`);
  const btnH = await p.evaluate(() => ({ text: document.getElementById('btn-fog').textContent, title: document.getElementById('btn-fog').title,
    next: document.getElementById('btn-fog').previousElementSibling && document.getElementById('btn-fog').previousElementSibling.id,
    help: [...document.querySelectorAll('#help-list > div')].map((x) => x.textContent).find((t) => /^F/.test(t)) || '' }));
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  const e = await fogState(p);
  const demo = await p.evaluate(() => document.body.classList.contains('is-demo'));
  check('[fog] U6-1: zed.fog persists across a reload and applies to the demo; the button reads "Fog of war" beside "Show humans left", with its shortcut in the help',
    e.stored === '1' && e.fog.on && e.fog.active && e.btn === 'true' && e.box && e.stamp && demo && btnH.text === 'Fog of war' &&
    btnH.title === 'Show only official figures (F)' && btnH.next === 'btn-metric' && btnH.help === 'FFog of war on or off',
    `${JSON.stringify(e.fog)}, demo ${demo}; ${JSON.stringify(btnH)}`);
  await p.evaluate(() => localStorage.setItem('zed.fog', '0'));
  reportLog(p);
  await p.close();
}

// U6-2: fog off is unchanged (no fog element shows), and the outbreak is the same with fog on, with fog off and with no
// observer at all (L5); U4-8's futures still match runHeadless with fog on.
async function fogOffChecks(ctx) {
  const off = await openPage(ctx, 'fog-off', { view: VIEW.desktop, fog: false });
  await installFogHelpers(off);
  await off.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(90); });
  await off.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await sleep(400);
  const shown = () => off.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
    const out = [];
    for (const id of ['fog-stamp', 'fog-empty', 'legend-nodata', 'cp-asof', 'ec-reveal']) if (vis(document.getElementById(id))) out.push('#' + id);
    if (document.body.classList.contains('fog-on')) out.push('body.fog-on');
    if (document.querySelector('#map .fog-nodata, #map .rg-none')) out.push('.fog-nodata');
    for (const el of document.querySelectorAll('.line-off-humans, .line-off-zombies, .line-off-cases, .fog-empty-tl')) if (vis(el) && (el.getAttribute('d') || el.tagName === 'text')) out.push(el.getAttribute('class'));
    if (/reported|official/i.test([...document.querySelectorAll('.tile-label, .cp-stats dt, #country-table th')].map((x) => x.textContent).join(' '))) out.push('"reported" labels');
    if (document.getElementById('btn-fog').getAttribute('aria-pressed') !== 'false') out.push('#btn-fog pressed');
    return out;
  });
  const s1 = await shown();
  await off.evaluate(() => { window.ZedDebug.runToEnd(); });
  await sleep(300);
  const s2 = await shown();
  check('[fog] U6-2: with fog off no fog element shows (stamp, caption, key, as-of line, official lines, reveal, "reported" labels), mid-run or at the end',
    s1.length === 0 && s2.length === 0, s1.concat(s2).join(', ') || 'none');
  reportLog(off);
  await off.close();
  // L5: one scenario code to day 60 with fog on, with fog off, and as an observer-free simulation built in the page.
  const run60 = async (fog, label) => {
    const p = await openPage(ctx, label, { view: VIEW.desktop, fog });
    await installFogHelpers(p);
    const code = await scenarioCode(p, '076', 'lurker', 5);
    await loadCode(p, code);
    await p.evaluate(() => window.ZedDebug.runTo(60));
    const r = await p.evaluate(async (c) => {
      const D = window.ZedDebug, Z = window.ZSim, w = D.world, dec = Z.decode(c), i = w.indexOf(dec.patientZero);
      const s = Z.createSim(w, Object.assign({}, Z.DEFAULT_PARAMS, dec.params), dec.seed >>> 0, { history: true });
      const reg = Number.isInteger(dec.region) ? dec.region : Z.defaultRegion(w, dec.patientZero);
      s.seedOutbreak(dec.patientZero, 5, w.split && w.split[i] === 1 ? { region: reg } : undefined);
      while (s.day < 60 && !s.outcome) if (!s.step(1)) break;
      return { day: D.sim.day, sha: await window.__simSha(D.sim), free: await window.__simSha(s), freeDay: s.day, code: document.getElementById('code-input').value,
        fog: D.fog.active, obs: !!D.obs };
    }, code);
    return { p, r, code };
  };
  const A = await run60(true, 'fog-l5-on'), B = await run60(false, 'fog-l5-off');
  check('[fog] U6-2: L5: the same scenario code at day 60 gives one history (sha256 of history and per-day rows) and one #code-input with fog on, with fog off and with no observer',
    A.r.fog && !B.r.fog && A.r.obs && B.r.obs && A.r.day === 60 && B.r.day === 60 && A.r.freeDay === 60 && A.r.sha === B.r.sha && A.r.sha === A.r.free && B.r.sha === B.r.free &&
    A.r.code === B.r.code && A.r.code === A.code, `on ${A.r.sha.slice(0, 12)}, off ${B.r.sha.slice(0, 12)}, observer-free ${A.r.free.slice(0, 12)} / ${B.r.free.slice(0, 12)}; code ${A.r.code}`);
  // U4-8 with fog on: the futures still match runHeadless. (A page behind another tab gets no animation frames, which
  // a click waits for: the page comes to the front first.)
  await A.p.bringToFront();
  await A.p.click('#odds-run');
  const ok = await waitFor(A.p, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
  const f = await A.p.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, n = { fell: 0, survived: 0, contained: 0 }, left = [];
    for (let k = 0; k < 10; k++) {
      const h = window.ZSim.runHeadless(D.world, Object.assign({}, s.params), (s.seed + k + 1) >>> 0, '076', { seedCount: 5 });
      n[h.outcome]++; left.push(h.humansLeftFrac);
    }
    left.sort((a, b) => a - b);
    const med = (left[4] + left[5]) / 2, pct = (k) => Math.round(100 * k / 10);
    return { text: document.getElementById('odds-text').textContent,
      want: `In 10 futures: fell ${pct(n.fell)}%, long night ${pct(n.survived)}%, contained ${pct(n.contained)}%. Median humans left ${Math.round(med * 100)}%.` };
  });
  check('[fog] U6-2: with fog on, the 10 futures still match 10 runHeadless calls (U4-8)', ok && f.text === f.want, `"${f.text}" vs "${f.want}"`);
  reportLog(A.p); reportLog(B.p);
  await A.p.close(); await B.p.close();
}

// U6-3: the map in fog. A country infected but unannounced is st-0, never outlined as undetected or denying; an
// announced one takes the stage of its official figures; a country whose government is lost carries .fog-nodata; dots
// likewise; the legend keys "No data".
const fogMapState = (page) => page.evaluate(() => {
  const D = window.ZedDebug, s = D.sim, w = D.world, st = s.state, d = D.viewDay, v = D.obs.view(d), O = window.ZOfficial.OSTATUS;
  const bad = [];
  let silent = 0, nodata = 0, dots = 0, checked = 0;
  const one = (el, i) => {
    const cls = (el.getAttribute('class') || '').split(/\s+/);
    if (cls.includes('is-hidden') || cls.includes('is-denying')) bad.push(`${w.countries[i].name}: a truth outline`);
    const want = window.__fogStage(i, v);
    if (!cls.includes(want)) bad.push(`${w.countries[i].name}: ${cls.join('.')} (want ${want})`);
    if (st.firstDay[i] >= 0 && st.firstDay[i] <= d && !(st.announceDay[i] >= 0 && st.announceDay[i] <= d)) { silent++; if (!cls.includes('st-0')) bad.push(`${w.countries[i].name}: silent, not st-0`); }
    if (v.status[i] === O.NODATA) { nodata++; if (!cls.includes('fog-nodata')) bad.push(`${w.countries[i].name}: no data without .fog-nodata`); }
    checked++;
  };
  for (const p of document.querySelectorAll('#map path.country')) { const i = w.indexOf(p.getAttribute('data-key')); if (i >= 0 && w.inhabited[i]) one(p, i); }
  for (const c of document.querySelectorAll('#map circle.country.point')) { const i = w.indexOf(c.getAttribute('data-key')); if (i >= 0 && w.inhabited[i]) { one(c, i); dots++; } }
  const deny = document.querySelector('#map .overlay-deny'), outlines = document.querySelectorAll('#map .pt.is-hidden, #map .pt.is-denying').length;
  if (outlines || (deny && (deny.getAttribute('d') || '').length)) bad.push(`${outlines} dots outlined undetected or denying; denial overlay ${deny ? (deny.getAttribute('d') || '').length : 0}`);
  const leg = document.getElementById('legend-nodata');
  return { day: d, bad, silent, nodata, dots, checked, legend: !!leg && !leg.closest('[hidden]') && leg.textContent === 'No data' };
});

// U6-4: tiles, tooltip, panel and table in fog.
async function fogSurfaceState(page, key) {
  await page.evaluate((k) => { const i = document.getElementById('country-search'); i.value = window.ZedDebug.world.countries[window.ZedDebug.world.indexOf(k)].name; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, key);
  await sleep(400);
  const pt = await page.evaluate((k) => window.ZedDebug.mapXY(k), key);
  await page.mouse.move(pt.x, pt.y);
  await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
  const r = await page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
    const tip = document.getElementById('tooltip');
    return {
      labels: [...document.querySelectorAll('.tile-label')].map((x) => x.textContent),
      tip: tip.innerText.replace(/\s+/g, ' '), tipRows: [...tip.querySelectorAll('.tt-row .tt-k')].map((x) => x.textContent),
      bars: vis(document.getElementById('cp-bars')), bitten: vis(document.getElementById('cp-bitten')), behaviour: vis(document.getElementById('cp-behaviour')),
      asof: vis(document.getElementById('cp-asof')) ? document.getElementById('cp-asof').textContent : '',
      origin: document.getElementById('cp-origin').textContent, chips: [...document.querySelectorAll('#cp-timeline li')].map((x) => x.textContent),
      why: document.getElementById('cp-why-text').textContent, whyTitle: document.getElementById('cp-why-title').textContent,
      dts: [...document.querySelectorAll('.cp-stats dt')].filter(vis).map((x) => x.textContent),
    };
  });
  await page.mouse.move(5, 5);
  await page.evaluate(() => { const c = document.getElementById('cp-close'); if (!document.getElementById('country').hidden) c.click(); });
  await page.click('#btn-table');
  const t = await page.evaluate(() => ({ cols: [...document.querySelectorAll('#country-table thead th')].map((x) => x.textContent),
    last: [...document.querySelectorAll('#country-table tbody tr')].slice(0, 40).map((tr) => tr.lastElementChild.textContent) }));
  await page.click('#btn-table');
  return Object.assign(r, t);
}

// U6-5: dispatches in fog: no hidden-type text, nothing of a country before it announced, region news only once a report
// covers it and without its source, announcements without their lag or denial, the reported milestones; the same for
// the story markers, the headline, #live and #cp-regions-news.
const fogDispatchState = (page) => page.evaluate(() => {
  const D = window.ZedDebug, s = D.sim, w = D.world, st = s.state, d = D.viewDay;
  const NEVER = new Set(['arrival', 'fizzled', 'coverup', 'hideout', 'milestone', 'hiding', 'crossover']);
  const IF_ANN = new Set(['fallen', 'cleared', 'reinfected', 'reemerged', 'fear', 'learned']);
  const REGION = new Set(['regionReached', 'regionFallen', 'lastRegion']);
  const ann = (i, day) => i >= 0 && st.announceDay[i] >= 0 && st.announceDay[i] <= day;
  const fe = D.fogEvents(), bad = [];
  const reps = new Map(), repOf = (k) => { if (!reps.has(k)) reps.set(k, D.obs.reports(k)); return reps.get(k); };
  let regions = 0, miles = 0;
  for (const e of fe) {
    const i = e.key ? w.indexOf(e.key) : -1;
    if (NEVER.has(e.type)) bad.push(`hidden type ${e.type}: ${e.text}`);
    if (IF_ANN.has(e.type) && !ann(i, e.day)) bad.push(`before its announcement: ${e.text}`);
    if (e.type === 'detected' && /\bdays? (after|of denial)\b|\bafter arrival\b/.test(e.text)) bad.push(`lag or denial shown: ${e.text}`);
    if (e.type === 'officialMilestone') { miles++; if (!/^Reported zombie count passes (1 thousand|1 million|100 million|1 billion)$/.test(e.text)) bad.push(`milestone text: ${e.text}`); }
    if (REGION.has(e.type)) {
      regions++;
      const r = repOf(e.key);
      let first = -1;
      for (let k = 0; k < r.pub.length; k++) if (r.asOf[k] >= e.fogDay) { first = r.pub[k]; break; }
      if (e.fogDay == null || first !== e.day) bad.push(`region news released on day ${e.day}, not on the first report covering day ${e.fogDay} (${first})`);
      if (/ from |, on a flight|, by road|, by sea|walk into/.test(e.text)) bad.push(`region news with its source: ${e.text}`);
      if (e.type === 'regionReached' && !/: first cases reported$/.test(e.text)) bad.push(`region text: ${e.text}`);
    }
  }
  // The DOM: no engine text of a hidden type or of a region arrival, and no announcement with its lag.
  const hidden = s.events.filter((e) => e.day <= d && (NEVER.has(e.type) || e.type === 'regionReached' ||
    (e.type === 'detected' && /\bdays? (after|of denial)\b/.test(e.text)))).map((e) => e.text);
  const markers = [...document.querySelectorAll('#story-bar .story-marker')].map((b) => b.getAttribute('aria-label') || '');
  const dom = [...document.querySelectorAll('#feed .dispatch-text, #feed .dispatch-text button')].map((x) => x.textContent + ' ' + (x.getAttribute('title') || ''))
    .concat([document.getElementById('headline').textContent, document.getElementById('live').textContent, document.getElementById('callout').textContent], markers);
  for (const t of hidden) if (dom.some((x) => x.includes(t))) bad.push(`shown: ${t}`);
  // (the story bar shows the whole run up to the live day, whatever day is viewed)
  const texts = new Set(D.fogEvents(s.day).map((e) => `Day ${e.day}: ${e.text}`));
  for (const m of markers) if (!texts.has(m.replace(/^\d+\. /, ''))) bad.push(`story marker not a visible dispatch: ${m}`);
  // a split country's regional dispatches (Brazil's panel)
  const news = [...document.querySelectorAll('#cp-regions-news li')].map((li) => li.textContent);
  for (const n of news) if (/Infection (reaches|lands|crosses)|walk into/.test(n)) bad.push(`regional dispatch with the truth's text: ${n}`);
  return { day: d, n: fe.length, regions, miles, markers: markers.length, news: news.length, bad };
});
async function fogMapChecks(ctx) {
  // The demo (a Sprinter with many collapses) at day 90, and a Lurker from Brazil (late announcements).
  const dm = await openPage(ctx, 'fog-demo', { view: VIEW.desktop, fog: true });
  await installFogHelpers(dm);
  await dm.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(90); });
  await sleep(300);
  const lu = await openPage(ctx, 'fog-lurker', { view: VIEW.desktop, fog: true });
  await installFogHelpers(lu);
  const code = await scenarioCode(lu, '076', 'lurker', 5);
  await loadCode(lu, code);
  // The first day any government reports (fog's empty state lasts until then); the live run stops the day before it.
  const first = await firstReportDay(lu, code);
  if (first > 0) await lu.evaluate((t) => window.ZedDebug.runTo(t), first - 1);
  await sleep(300);
  const empty = await lu.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
    const D = window.ZedDebug, s = D.sim, st = s.state;
    let reached = 0;
    for (let i = 0; i < s.world.n; i++) if (st.firstDay[i] >= 0) reached++;
    return { day: s.day, reached, map: vis(document.getElementById('fog-empty')) && document.getElementById('fog-empty').textContent,
      tiles: ['ts-humans', 'ts-zombies', 'ts-fallen'].map((id) => document.getElementById(id).textContent),
      tl: vis(document.querySelector('#timeline-svg .fog-empty-tl')) && document.querySelector('#timeline-svg .fog-empty-tl').textContent };
  });
  check(`[fog] U6-4: before any announcement (a Lurker, day ${empty.day}, ${empty.reached} countries reached) "${FOG_EMPTY}" shows on the map, the tiles and the timeline`,
    first > 0 && empty.reached >= 1 && empty.map === FOG_EMPTY && empty.tiles.every((t) => t === FOG_EMPTY) && empty.tl === FOG_EMPTY,
    `first report day ${first}; ${JSON.stringify(empty)}`);
  const m0 = await fogMapState(lu);
  await lu.evaluate(() => window.ZedDebug.runTo(70));
  await sleep(300);
  const m1 = await fogMapState(lu), m2 = await fogMapState(dm);
  check('[fog] U6-3: the map shows the reports: a silent country is st-0 with no truth outline, an announced one the stage of obs.view(d), no data .fog-nodata; dots likewise; the legend keys "No data"',
    [m0, m1, m2].every((m) => m.bad.length === 0 && m.checked > 150 && m.dots === 27) && m0.silent + m1.silent >= 1 && m2.nodata >= 1 && m2.legend,
    `Lurker day ${m0.day}: ${m0.silent} silent; day ${m1.day}: ${m1.silent} silent, ${m1.nodata} no data; demo day ${m2.day}: ${m2.silent} silent, ${m2.nodata} no data, legend ${m2.legend}; ` +
    (m0.bad.concat(m1.bad, m2.bad).slice(0, 4).join('; ') || 'clean'));
  await dm.bringToFront();
  await shot(dm, 'fog-demo-90');
  // Tiles, tooltip, panel and table: an announced country with no data on the demo (Brazil), and one reporting.
  const sv = await fogSurfaceState(dm, '076');
  const reporting = await dm.evaluate(() => {
    const D = window.ZedDebug, w = D.world, v = D.obs.view(D.viewDay), O = window.ZOfficial.OSTATUS;
    for (let i = 0; i < w.n; i++) if (w.inhabited[i] && !(w.point && w.point[i]) && (v.status[i] === O.OUTBREAK || v.status[i] === O.LOCKDOWN) && +w.countries[i].pop > 1e7) return w.countries[i].key;
    return null;
  });
  const sr = reporting ? await fogSurfaceState(dm, reporting) : null;
  const okLabels = (x) => x.labels.join('|') === 'Day|Humans left (reported)|Zombies (reported)|Countries fallen (known)' &&
    x.dts.join('|') === 'Humans left (reported)|Reported zombies|Reported dead';
  const okPanel = (x) => !x.bars && !x.bitten && !x.behaviour && /^(As of day \d+ \(report of day \d+\)|No data since day \d+ · last report day \d+)$/.test(x.asof) &&
    !/Infected via|across the border|by air from|by sea from|first cases in/.test(x.origin) && /^First reported on day \d+/.test(x.origin) &&
    !x.chips.some((c) => /^(Arrived|Detected|Burned out|Returned)\b/.test(c)) && x.whyTitle === 'What officials report' &&
    /^Officials report [\d.,]+[KMB]? cases and [\d.,]+[KMB]? dead as of day \d+\. Reports come about every 7 days, \d+ days behind\.$/.test(x.why);
  const okTip = (x) => x.tipRows.slice(0, 3).join('|') === 'Reported cases|Reported dead|Reported zombies' && x.tipRows.includes('First reported') &&
    !x.tipRows.includes('Humans left') && !x.tipRows.includes('First case') && /(As of day \d+ \(report of day \d+\)|No data since day \d+ · last report day \d+)/.test(x.tip);
  check('[fog] U6-4: tiles, panel and tooltip say "reported" or "known"; the panel has an as-of line and no rates, bitten figure or arrival lineage; the tooltip the report\'s date',
    okLabels(sv) && okPanel(sv) && okTip(sv) && !!sr && okPanel(sr) && okTip(sr) && /^No data since/.test(sv.asof),
    `Brazil: ${sv.asof} | ${sv.origin} | ${sv.chips.join(', ')} | ${sv.why} | tip ${sv.tip.slice(0, 140)}; ${reporting}: ${sr ? sr.asof + ' | ' + sr.tip.slice(0, 120) : 'none'}`);
  check('[fog] U6-4: the table\'s columns are Country, Status, Humans left % (reported), Reported zombies, Last report',
    sv.cols.join('|') === 'Country|Status|Humans left % (reported)|Reported zombies|Last report' && sv.last.every((t) => t === '—' || /^Day \d+$/.test(t)), sv.cols.join(' | '));
  // U6-5 on both pages, with Brazil's panel open (its regional dispatches)
  for (const pg of [dm, lu]) {
    await pg.bringToFront();
    await pg.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    await sleep(300);
    await pg.evaluate(() => { const n = document.getElementById('cp-regions-news'); if (n) n.open = true; });
  }
  await dm.bringToFront();
  const d1 = await fogDispatchState(dm), d2 = await fogDispatchState(lu);
  // and a past day, scrubbed
  await dm.evaluate(() => window.ZedDebug.view(45));
  await sleep(200);
  const d3 = await fogDispatchState(dm);
  await dm.evaluate(() => window.ZedDebug.view(window.ZedDebug.sim.day));
  check('[fog] U6-5: dispatches, story markers, the headline, #live and the regional dispatches show only what is public: no hidden type, nothing before an announcement, region news on the report that covers it without its source, reported milestones',
    [d1, d2, d3].every((x) => x.bad.length === 0) && d1.regions >= 1 && d1.miles >= 2 && d1.markers >= 1 && d1.news >= 1,
    `demo day ${d1.day}: ${d1.n} dispatches, ${d1.regions} region, ${d1.miles} milestones, ${d1.markers} markers, ${d1.news} regional; Lurker day ${d2.day}: ${d2.n}; demo day ${d3.day}: ${d3.n}; ` +
    (d1.bad.concat(d2.bad, d3.bad).slice(0, 4).join('; ') || 'clean'));
  reportLog(dm); reportLog(lu);
  await dm.close(); await lu.close();
}

// U6-6: the reveal, at an end where the world fell (the demo) and at a contained end (Iceland); "Show the true map";
// the truth areas and ghost lines only at the end; instant under reduced motion; fog switched off before the end still
// reveals; a run with fog never on reveals nothing.
const revealState = (page) => page.evaluate(() => {
  const D = window.ZedDebug, w = D.world, Z = window.ZSim, fc = Z.fmtCount, R = D.obs ? D.obs.reveal() : null;
  const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
  const got = [...document.querySelectorAll('#ec-reveal-list > li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim());
  const want = [];
  const nm = (k, cap) => Z.nameOf(w, w.indexOf(k), cap ? { cap: true } : undefined);
  if (R) {
    want.push(`Cases ${fc(R.world.cases[0])} reported · ${fc(R.world.cases[1])} in truth`, `Dead ${fc(R.world.deaths[0])} reported · ${fc(R.world.deaths[1])} in truth`,
      `Countries fallen ${R.world.fallenRule[0]} known · ${R.world.fallenRule[1]} in truth`);
    const phone = matchMedia('(max-width: 699px)').matches;
    for (const g of R.gaps.slice(0, phone ? 3 : 5)) {
      want.push(g.ratio == null ? `${nm(g.key, true)}: only its first case reported, ${fc(g.victims)} in truth`
        : `${nm(g.key, true)}: ${fc(g.cases)} reported, ${fc(g.victims)} in truth (${g.cases > g.victims ? 'over-reported' : `${g.ratio >= 10 ? Math.round(g.ratio).toLocaleString('en-US') : g.ratio.toFixed(1)}×`})`);
    }
    let big = null;
    for (const c of R.coverups) if (!big || c.victims > big.victims) big = c;
    if (big) want.push(`The cover-up in ${nm(big.key)} hid ${fc(big.victims)} victims for ${big.days} ${big.days === 1 ? 'day' : 'days'}`);
    if (R.silent.count > 0) want.push(`${R.silent.count} ${R.silent.count === 1 ? 'country was' : 'countries were'} hit but never reported a case` +
      (R.silent.coveredUp > 0 ? ` (${R.silent.coveredUp} of them knew and kept quiet)` : '') + (R.silent.fell > 0 ? `; ${R.silent.fell} of them fell` : ''));
    if (R.frozen.count > 0) want.push(R.frozen.count === 1 ? '1 country stopped reporting: its government fell or lost contact' : `${R.frozen.count} countries stopped reporting: their governments fell or lost contact`);
  }
  const svg = document.getElementById('timeline-svg'), hum = svg.querySelector('.area-humans');
  return { shown: vis(document.getElementById('ec-reveal')), title: (document.getElementById('ec-reveal-title') || {}).textContent, got, want, coverups: R ? R.coverups.length : 0,
    type: D.sim.outcome && D.sim.outcome.type, map: vis(document.getElementById('ec-reveal-map')), pressed: document.getElementById('ec-reveal-map').getAttribute('aria-pressed'),
    areas: (hum.getAttribute('d') || '').length > 0, fade: svg.classList.contains('fog-reveal'), anim: getComputedStyle(hum).animationName,
    ghosts: svg.querySelectorAll('.ghost-line').length, res: document.getElementById('resp-result').hidden ? '' : document.getElementById('resp-result').textContent,
    sheet: getComputedStyle(document.getElementById('endcard')).position, fog: D.fog };
});
async function fogRevealChecks(ctx) {
  const dm = await openPage(ctx, 'fog-reveal-demo', { view: VIEW.desktop, fog: true });
  await dm.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(40); });
  // a mid-run change: in fog its ghost line and its result wait for the end
  await dm.evaluate(() => {
    const inp = document.getElementById('p-travelPolicy');
    inp.value = String(+inp.max);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await sleep(2500);
  const mid = await dm.evaluate(() => ({ ghosts: document.querySelectorAll('#timeline-svg .ghost-line').length, res: document.getElementById('resp-result').textContent,
    resShown: !document.getElementById('resp-result').hidden, areas: (document.querySelector('#timeline-svg .area-humans').getAttribute('d') || '').length }));
  await dm.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(800);
  const a = await revealState(dm);
  check('[fog] U6-6: mid-run in fog no truth areas and no ghost line, the result waits; at the end they appear (the areas fading in) with the true result',
    mid.ghosts === 0 && mid.resShown && mid.res === FOG_RESP && mid.areas === 0 && a.ghosts >= 1 && a.areas && a.fade && a.anim === 'fog-reveal-in' &&
    /^Fortress travel policy: [<>]?\d+% of humans left by day \d+/.test(a.res), `mid ${JSON.stringify(mid)}; end ghosts ${a.ghosts}, areas ${a.areas}, ${a.anim}, "${a.res.slice(0, 80)}"`);
  check('[fog] U6-6: the world fell: "What the reports missed" equals obs.reveal() (totals, biggest gaps, the cover-up, the silent and the frozen countries)',
    a.type === 'fell' && a.shown && a.title === 'What the reports missed' && JSON.stringify(a.got) === JSON.stringify(a.want) && (a.coverups === 0 || a.got.some((t) => /^The cover-up in /.test(t))),
    a.got.join(' | ').slice(0, 400) + (JSON.stringify(a.got) === JSON.stringify(a.want) ? '' : ` ≠ ${a.want.join(' | ').slice(0, 300)}`));
  await shot(dm, 'fog-reveal-fell');
  const nd0 = await dm.evaluate(() => document.querySelectorAll('#map .fog-nodata').length);
  await dm.click('#ec-reveal-map');
  await sleep(200);
  const b = await dm.evaluate(() => ({ pressed: document.getElementById('ec-reveal-map').getAttribute('aria-pressed'), fog: window.ZedDebug.fog,
    stamp: !document.getElementById('fog-stamp').hidden, nd: document.querySelectorAll('#map .fog-nodata').length, label: document.querySelector('#tile-humans .tile-label').textContent,
    btn: document.getElementById('btn-fog').getAttribute('aria-pressed') }));
  await dm.click('#ec-reveal-map');
  await sleep(200);
  const c = await dm.evaluate(() => ({ pressed: document.getElementById('ec-reveal-map').getAttribute('aria-pressed'), fog: window.ZedDebug.fog,
    btn: document.getElementById('btn-fog').getAttribute('aria-pressed') }));
  check('[fog] U6-6: "Show the true map" switches the map to the truth and back',
    a.map && a.pressed === 'false' && b.pressed === 'true' && !b.fog.active && b.fog.on && !b.stamp && b.nd === 0 && nd0 > 0 && b.label === 'Humans left' && c.pressed === 'false' && c.fog.active,
    `before ${nd0} no data; pressed ${JSON.stringify(b)}; again ${JSON.stringify(c)}`);
  // While the true map shows, "Fog of war" reads not pressed, and one press of it returns to the official view
  await dm.click('#ec-reveal-map');
  await sleep(200);
  await dm.click('#btn-fog');
  await sleep(200);
  const tp = await dm.evaluate(() => ({ pressed: document.getElementById('ec-reveal-map').getAttribute('aria-pressed'), fog: window.ZedDebug.fog,
    btn: document.getElementById('btn-fog').getAttribute('aria-pressed'), stamp: !document.getElementById('fog-stamp').hidden }));
  check('[fog] U6-6: while the true map shows, "Fog of war" reads not pressed; one press of it shows the official figures again, fog still on',
    b.btn === 'false' && c.btn === 'true' && tp.btn === 'true' && tp.pressed === 'false' && tp.fog.on && tp.fog.active && !tp.fog.trueMap && tp.stamp,
    `true map ${b.btn}; back ${c.btn}; after a press ${JSON.stringify(tp)}`);
  // Replay resets it
  await dm.evaluate(() => document.getElementById('ec-reveal-map').click());
  await dm.click('#ec-replay');
  await sleep(300);
  const rp = await dm.evaluate(() => window.ZedDebug.fog);
  check('[fog] U6-6: Replay resets "Show the true map" and starts a run in fog', rp.active && !rp.trueMap && rp.everOn, JSON.stringify(rp));
  reportLog(dm);
  await dm.close();
  // The contained end (Iceland), in reduced motion: the reveal, and no fade.
  const ic = await openPage(ctx, 'fog-reveal-contained', { view: VIEW.desktop, fog: true, reduced: true, hash: '#' + ICELAND });
  await ic.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(500);
  const d = await revealState(ic);
  check('[fog] U6-6: a contained end: the reveal equals obs.reveal(); under reduced motion the truth areas appear at once',
    d.type === 'contained' && d.shown && JSON.stringify(d.got) === JSON.stringify(d.want) && d.areas && d.anim === 'none',
    `${d.type}: ${d.got.join(' | ')}; animation ${d.anim}`);
  reportLog(ic);
  await ic.close();
  // Fog on, then off before the end: the reveal still shows (without "Show the true map"); fog never on: none.
  const of = await openPage(ctx, 'fog-reveal-onoff', { view: VIEW.desktop, fog: true, hash: '#' + ICELAND });
  await of.evaluate(() => { window.ZedDebug.runTo(20); window.ZedDebug.setFog(false); window.ZedDebug.runToEnd(); });
  await sleep(400);
  const e = await revealState(of);
  reportLog(of);
  await of.close();
  const nv = await openPage(ctx, 'fog-reveal-never', { view: VIEW.desktop, fog: false, hash: '#' + ICELAND });
  await nv.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(400);
  const f = await revealState(nv);
  check('[fog] U6-6: fog on and then off before the end still reveals (without "Show the true map"); a run with fog never on reveals nothing',
    e.shown && !e.map && JSON.stringify(e.got) === JSON.stringify(e.want) && !f.shown && f.got.length === 0, `on-off: ${e.shown}, map button ${e.map}; never: ${f.shown}`);
  reportLog(nv);
  await nv.close();
}

// U6-7: widths, the phone's 44 px toggle and bottom-sheet reveal, both themes (tokens resolved, canvas recoloured).
async function fogLayoutChecks(ctx) {
  const views = [['1440', VIEW.desktop], ['390', VIEW.phone], ['375', { width: 375, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
    ['320', { width: 320, height: 700, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];
  const bad = [];
  for (const [w, view] of views) {
    const p = await openPage(ctx, `fog-${w}`, { view, fog: true });
    await p.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(90); });
    await p.evaluate(() => { const i = document.getElementById('country-search'); i.value = 'Brazil'; i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
    await sleep(500);
    const m = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bh: document.getElementById('btn-fog').getBoundingClientRect().height,
      stamp: !document.getElementById('fog-stamp').hidden }));
    if (m.sw > m.iw) bad.push(`${w}: scrollWidth ${m.sw}`);
    if (+w < 700 && m.bh < 44) bad.push(`${w}: toggle ${m.bh} px`);
    if (!m.stamp) bad.push(`${w}: no stamp`);
    await p.evaluate(() => { const c = document.getElementById('cp-close'); if (!document.getElementById('country').hidden) c.click(); });
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(500);
    const e = await p.evaluate(() => {
      const ec = document.getElementById('endcard'), rv = document.getElementById('ec-reveal');
      return { pos: getComputedStyle(ec).position, inside: ec.contains(rv) && !rv.hidden, gaps: document.querySelectorAll('#ec-reveal-list > li.rv-gap').length,
        sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    if (e.sw > e.iw) bad.push(`${w} end: scrollWidth ${e.sw}`);
    if (+w < 700 && (e.pos !== 'fixed' || !e.inside || e.gaps > 3)) bad.push(`${w}: reveal ${JSON.stringify(e)}`);
    if (+w >= 700 && !e.inside) bad.push(`${w}: no reveal`);
    if (w === '390' || w === '1440') await shot(p, `fog-end-${w}`);
    reportLog(p);
    await p.close();
  }
  check('[fog] U6-7: fog on at 1,440, 390, 375 and 320 px: no horizontal scroll, the toggle ≥ 44 px on phones, the reveal in the phone\'s bottom sheet (top 3 gaps)',
    bad.length === 0, bad.join('; ') || 'ok');
  const t = await openPage(ctx, 'fog-theme', { view: VIEW.desktop, fog: true });
  await t.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(90); });
  await sleep(500);   // the map's fills ease in over 0.3 s
  const tokens = () => t.evaluate(() => {
    const cs = getComputedStyle(document.documentElement), g = (n) => cs.getPropertyValue('--' + n).trim();
    const nd = document.querySelector('#map path.fog-nodata'), off = document.querySelector('#timeline-svg .line-off-humans');
    return { nodata: g('nodata'), official: g('official'), stamp: g('fog-stamp'), fill: nd ? getComputedStyle(nd).fill : '', line: off ? getComputedStyle(off).stroke : '',
      stampColor: getComputedStyle(document.getElementById('fog-stamp')).color, zombie: window.ZedDebug.tokens().zombie, bg: getComputedStyle(document.body).backgroundColor };
  });
  const light = await tokens();
  await t.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await sleep(400);
  const dark = await tokens();
  const hex = (h) => { const m = /^#([0-9a-f]{6})$/i.exec(h); return m ? `rgb(${parseInt(m[1].slice(0, 2), 16)}, ${parseInt(m[1].slice(2, 4), 16)}, ${parseInt(m[1].slice(4), 16)})` : h; };
  const ok = (x) => x.nodata && x.official && x.stamp && x.fill === hex(x.nodata) && x.line === hex(x.official) && x.stampColor === hex(x.stamp);
  check('[fog] U6-7: light and dark: --nodata, --official and --fog-stamp resolve and paint the no-data fill, the official line and the stamp; the canvas recolours',
    ok(light) && ok(dark) && light.nodata !== dark.nodata && light.official !== dark.official && light.stamp !== dark.stamp && light.zombie !== dark.zombie && dark.bg === 'rgb(10, 16, 20)',
    `light ${JSON.stringify(light)}; dark ${JSON.stringify(dark)}`);
  await shot(t, 'fog-dark-90');
  reportLog(t);
  await t.close();
}

// U6-8: the guide's fog sub-section (captured by its selector only) and section 9's line; one frame per vsync with fog on
// at speed 3, and toggling makes no long task.
async function fogGuideAndPerfChecks(ctx) {
  const p = await openPage(ctx, 'fog-guide', { view: VIEW.desktop, fog: true });
  await p.evaluate(() => window.ZedDebug.pause());
  await p.click('#btn-guide');
  await sleep(300);
  const g = await p.evaluate(() => {
    const sec = document.getElementById('g-official'), ZO = window.ZOfficial, Z = window.ZSim, w = Z.createWorld(window.ZDATA);
    if (!sec) return { missing: true };
    const inh = [];
    for (let i = 0; i < w.n; i++) if (w.inhabited[i]) inh.push(i);
    const mdn = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const cs = inh.map((i) => ZO.caseShare(w, i, Z.DEFAULT_PARAMS));
    const DV = { obsLagTypical: mdn(inh.map((i) => ZO.lagOf(w, i).cases)), obsCaseTypical: mdn(cs), obsCaseBest: Math.max(...cs), obsCaseWorst: Math.min(...cs),
      obsDeathTypical: mdn(inh.map((i) => ZO.deathShare(w, i))) };
    const num = (x) => { x = +(+x).toPrecision(10); return Math.abs(x) >= 1000 ? x.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(x); };
    const fmt = (v, f) => (typeof v !== 'number' || !isFinite(v) ? 'MISSING' : f === 'pct' ? num(v * 100) + '%' : f === 'pctr' ? Math.round(v * 100) + '%' : f === 'days' ? String(Math.round(v)) : num(v));
    const bad = [], srcs = new Set();
    const spans = [...sec.querySelectorAll('.gv')];
    for (const el of spans) {
      const src = el.getAttribute('data-src'), f = el.getAttribute('data-fmt'), p2 = src.split('.');
      srcs.add(p2[0] === 'OFFICIAL' ? p2[1] : src);
      const v = p2[0] === 'OFFICIAL' ? ZO.CONSTANTS[p2[1]] : p2[0] === 'derived' ? DV[p2[1]] : undefined;
      if (el.textContent !== fmt(v, f)) bad.push(`${src}: "${el.textContent}" ≠ "${fmt(v, f)}"`);
    }
    const text = sec.textContent.replace(/\s+/g, ' ');
    const unreal = [...document.querySelectorAll('#g-unreal li')].map((li) => li.textContent);
    const rulesNext = sec.previousElementSibling && sec.previousElementSibling.querySelector('h4') ? sec.previousElementSibling.querySelector('h4').textContent : '';
    return { n: spans.length, bad, consts: ['CADENCE', 'LAG_MIN', 'LAG_MAX', 'LAG_DEATH', 'A_LO', 'A_HI', 'A_CAP', 'STEALTH_K', 'SURV_POW', 'D_LO', 'D_HI', 'RAMP0_C', 'RAMP0_D', 'RAMP_DAYS', 'NOISE'].filter((k) => !srcs.has(k)),
      derived: Object.keys(DV).filter((k) => !srcs.has('derived.' + k)), title: (sec.querySelector('h4') || {}).textContent, after: rulesNext,
      surv: /Raising surveillance raises the reported figures too/.test(text), ev: sec.querySelectorAll('.g-list:last-of-type li').length,
      newLine: unreal.includes('Governments order martial law on their own under-counted figures; every other choice follows announcements or events. Fog of war changes only what you see.'),
      oldLine: unreal.some((t) => /Official figures are not modelled/.test(t)) };
  });
  await p.keyboard.press('Escape');
  check('[fog] U6-8: the guide\'s "Official figures (fog of war)" follows "Noticing, telling and covering up"; its numbers (.gv) equal ZOfficial\'s constants and helpers; the surveillance line; section 9\'s new line',
    !g.missing && g.title === 'Official figures (fog of war)' && g.after === 'Noticing, telling and covering up' && g.bad.length === 0 && g.consts.length === 0 && g.derived.length === 0 &&
    g.surv && g.ev >= 5 && g.newLine && !g.oldLine, g.missing ? 'no #g-official' : `${g.n} spans; ${g.bad.concat(g.consts.map((k) => 'missing ' + k), g.derived.map((k) => 'missing ' + k)).slice(0, 4).join('; ') || 'all equal'}; ${g.ev} evidence lines`);
  reportLog(p);
  await p.close();
  const pf = await openPage(ctx, 'fog-perf', { view: VIEW.desktop, instrument: true, fog: true });
  await pf.evaluate(() => { window.location.hash = window.ZSim.encode({ patientZero: '076', seed: 7, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.lurker.params) }); });
  await waitFor(pf, () => window.ZSim.strainOf(window.ZedDebug.sim.params) === 'lurker' && !document.body.classList.contains('is-demo'));
  await pf.evaluate(() => { window.ZedDebug.setSpeed(3); window.ZedDebug.play(); });
  await sleep(8000);
  await pf.evaluate(() => { window.__frames = 0; window.__vsync = 0; window.__long = []; });
  await sleep(2000);
  const r = await pf.evaluate(() => ({ f: window.__frames, v: window.__vsync, day: window.ZedDebug.sim.day, fog: window.ZedDebug.fog.active, long: window.__long.slice() }));
  const tg = await pf.evaluate(async () => {
    window.__long = [];
    const t = [];
    for (let k = 0; k < 6; k++) {
      const t0 = performance.now();
      document.getElementById('btn-fog').click();
      t.push(Math.round(performance.now() - t0));
      await new Promise((res) => setTimeout(res, 250));
    }
    await new Promise((res) => setTimeout(res, 300));
    return { t, long: window.__long.slice(), fog: window.ZedDebug.fog.active, day: window.ZedDebug.sim.day };
  });
  check('[fog] U6-8: fog on, Lurker at 3×: one frame() per vsync and no long task while playing; switching fog six times while playing makes no long task',
    r.fog && r.v > 30 && r.f / r.v <= 1.05 && r.long.filter((x) => x > 50).length === 0 && tg.long.filter((x) => x > 50).length === 0 && tg.fog,
    `${r.f} frame() calls / ${r.v} vsyncs by day ${r.day}, long [${r.long.join(', ')}]; toggles ${tg.t.join('/')} ms, long [${tg.long.join(', ')}]`);
  // U-6's other two checks, with fog on: 10 futures while playing leave no long tasks; a hidden tab stops playback.
  await pf.evaluate(() => { window.__long = []; });
  await pf.click('#odds-run');
  const ok = await waitFor(pf, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
  const lt = await pf.evaluate(() => window.__long.slice());
  const h = await pf.evaluate(async () => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    const d0 = window.ZedDebug.sim.day;
    window.__frames = 0;
    await new Promise((res) => setTimeout(res, 800));
    return { calls: window.__frames, days: window.ZedDebug.sim.day - d0, fog: window.ZedDebug.fog.active };
  });
  check('[fog] U6-8: fog on: 10 futures while playing leave no long tasks from the batch, and a hidden tab stops playback',
    ok && lt.filter((x) => x > 50).length <= 2 && h.calls === 0 && h.days === 0 && h.fog, `long tasks [${lt.join(', ')}]; hidden ${JSON.stringify(h)}`);
  reportLog(pf);
  await pf.close();
}

// U6-9: the leak scan. With the guide closed and fog on, on a Lurker before any announcement and on the demo (a Sprinter
// with many collapses) at several days: every visible text, title, aria-label and aria-valuetext, and the tooltips of a
// silent reached country and of an announced one, hold no true-only figure (one whose formatted string differs from
// every official figure of that day). Strings under 3 characters are skipped and listed; days ("Day 12", "D12") are
// dates, not figures, and are left out of the text first. Package 9: each scan then opens the panel of the most populous
// country ordered on its own count by then, and scans again for that count's reported figures (true-only, as above).
async function leakScan(page, day) {
  await page.evaluate((d) => window.ZedDebug.view(d), day);
  await sleep(250);
  const pick = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, w = D.world, st = s.state, d = D.viewDay;
    let silent = null, ann = null, ord = null;
    const ordered = new Set(s.events.filter((e) => e.day <= d && e.type === 'lockdown' && e.data && e.data.basis).map((e) => e.key));
    for (let i = 0; i < w.n; i++) {
      if (!w.inhabited[i] || (w.point && w.point[i]) || i === w.indexOf('010')) continue;
      const reached = st.firstDay[i] >= 0 && st.firstDay[i] <= d, a = st.announceDay[i] >= 0 && st.announceDay[i] <= d;
      if (reached && !a && (!silent || +w.countries[i].pop > +w.countries[silent].pop)) silent = i;
      if (a && (!ann || +w.countries[i].pop > +w.countries[ann].pop)) ann = i;
      if (ordered.has(w.countries[i].key) && (!ord || +w.countries[i].pop > +w.countries[ord].pop)) ord = i;
    }
    const key = (i) => (i == null ? null : w.countries[i].key);
    return { silent: key(silent), ann: key(ann), ord: key(ord) };
  });
  const tips = [];
  for (const k of [pick.silent, pick.ann]) {
    if (!k) continue;
    const pt = await page.evaluate((key) => window.ZedDebug.mapXY(key), k);
    await page.mouse.move(pt.x, pt.y);
    await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
    tips.push(await page.evaluate(() => document.getElementById('tooltip').innerText));
  }
  await page.mouse.move(5, 5);
  const sel = pick.silent || pick.ann;
  if (sel) {
    await page.evaluate((k) => { const i = document.getElementById('country-search'); i.value = window.ZedDebug.world.countries[window.ZedDebug.world.indexOf(k)].name;
      i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); }, sel);
    await sleep(350);
  }
  const scan = (tipText, selKey, basisKey) => {
    const D = window.ZedDebug, Z = window.ZSim, s = D.sim, w = D.world, d = D.viewDay, H = s.history, h = s.hist, n = w.n;
    const fmtTile = (x) => { x = Math.max(0, +x || 0); if (x < 999.5) return String(Math.round(x)); const U = ['', 'K', 'M', 'B', 'T']; let u = 0;
      while (x >= 999.5 && u < 4) { x /= 1000; u++; } for (;;) { const t = x.toFixed(x >= 99.95 ? 0 : x >= 9.995 ? 1 : 2); if (+t < 1000 || u === 4) return t + U[u]; x /= 1000; u++; } };
    const forms = (x) => [fmtTile(x), Z.fmtCount(Math.max(0, x)), Z.fmtPop(Math.max(0, x))];
    // every official figure of the day, in the page's formats
    const W = D.obs.world, v = D.obs.view(d), off = new Set();
    for (const a of [W.cases, W.deaths, W.active, W.humans, W.reporting, W.noData, W.knownFallen, W.knownFallenRule]) for (const f of forms(a[d])) off.add(f);
    for (let i = 0; i < n; i++) for (const a of [v.cases, v.deaths, v.active, v.humans]) for (const f of forms(a[i])) off.add(f);
    let announced = 0;
    for (let i = 0; i < n; i++) if (w.inhabited[i] && v.status[i] !== 0 && v.status[i] !== 6) announced++;
    off.add(String(announced));
    // the world's own numbers, the same in every run (countries, the map's countries, the world-falls threshold, small
    // countries, airports, the run's length)
    const rule = w.ruleCount > 0 ? w.ruleCount : w.inhabitedCount;
    for (const x of [w.inhabitedCount, rule, Math.ceil(window.ZSim.CONSTANTS.WORLD_FELL_COUNTRIES * rule), w.inhabitedCount - rule, w.airports.length, 365, 730]) off.add(String(x));
    // the true-only figures
    const truth = [];
    const add = (label, x, plain) => { for (const f of plain ? [String(Math.round(x))] : forms(x)) if (!off.has(f)) truth.push([label, f]); };
    add('world humans', H.humans[d]); add('world zombies', H.zombies[d]); add('world dead', H.dead[d]);
    add('reached', H.reached[d], true); add('detected', H.detected[d], true);
    // package 9: the reports the country's martial law was ordered on (its lockdown events' basis), a private count
    if (basisKey) for (const e of s.events) if (e.day <= d && e.key === basisKey && e.type === 'lockdown' && e.data && e.data.basis) add(`basis ${basisKey}`, e.data.basis.active);
    const si = selKey ? w.indexOf(selKey) : -1;
    if (si >= 0 && h) {
      const k = d * n + si;
      add('selected humans', h.S[k] + h.E[k] + h.R[k]); add('selected zombies', h.Z[k]); add('selected dead', h.D[k]); add('selected bitten', h.E[k]);
    }
    // the page's text: visible text nodes, titles, aria-labels and aria-valuetexts (the guide closed), and the tooltips
    const parts = [tipText];
    const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest('script, style, [hidden]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
      parts.push(t.textContent);
    }
    for (const el of document.querySelectorAll('[title], [aria-label], [aria-valuetext]')) {
      if (el.closest('#guide')) continue;
      for (const a of ['title', 'aria-label', 'aria-valuetext']) if (el.hasAttribute(a)) parts.push(el.getAttribute(a));
    }
    const text = parts.join(' \n ').replace(/\b(Day|day|D)\s?\d+/g, ' ');
    const skipped = [], leaks = [], T = basisKey ? truth.filter((x) => /^basis /.test(x[0])) : truth;   // the second pass: basis only
    for (const [label, f] of T) {
      if (f.length < 3) { skipped.push(`${label} ${f}`); continue; }
      const re = new RegExp(`(^|[^0-9.,])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^0-9.,%KMBT])`);
      if (re.test(text)) leaks.push(`${label} "${f}"`);
    }
    return { day: d, truth: T.length, skipped, leaks, guide: D.guideOpen, basis: truth.filter((x) => /^basis /.test(x[0])).length };
  };
  const r = await page.evaluate(scan, tips.join(' \n '), sel, null);
  // package 9: then the panel of the most populous country ordered on its own count by then, scanned the same way for
  // its orders' reported figures alone (#cp-basis shows them with fog off only)
  if (pick.ord) {
    await page.evaluate((k) => window.ZedDebug.select(k), pick.ord);
    await sleep(350);
    const b = await page.evaluate(scan, '', pick.ord, pick.ord);
    r.leaks.push(...b.leaks.map((x) => `${x} (${pick.ord}'s panel)`));
    r.skipped.push(...b.skipped.filter((x) => /^basis /.test(x)));
    Object.assign(r, { basis: b.basis, guide: r.guide || b.guide });
  }
  await page.evaluate(() => { const c = document.getElementById('cp-close'); if (!document.getElementById('country').hidden) c.click(); });
  return Object.assign(r, { pick });
}
async function fogLeakChecks(ctx) {
  const lu = await openPage(ctx, 'fog-leak-lurker', { view: VIEW.desktop, fog: true });
  const code = await scenarioCode(lu, '076', 'lurker', 5);
  await loadCode(lu, code);
  const first = await firstReportDay(lu, code);
  await lu.evaluate((t) => window.ZedDebug.runTo(Math.max(1, t - 1)), first);
  const res = [];
  for (const d of [Math.max(1, first - 1), Math.max(1, Math.floor((first - 1) / 2))]) res.push(Object.assign(await leakScan(lu, d), { page: 'Lurker' }));
  await lu.evaluate(() => window.ZedDebug.runTo(70));
  res.push(Object.assign(await leakScan(lu, 70), { page: 'Lurker' }));
  reportLog(lu);
  await lu.close();
  const dm = await openPage(ctx, 'fog-leak-demo', { view: VIEW.desktop, fog: true });
  await dm.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(100); });
  for (const d of [40, 70, 100]) res.push(Object.assign(await leakScan(dm, d), { page: 'demo' }));
  reportLog(dm);
  await dm.close();
  const leaks = res.flatMap((x) => x.leaks.map((l) => `${x.page} day ${x.day}: ${l}`));
  const skipped = [...new Set(res.flatMap((x) => x.skipped))];
  check('[fog] U6-9: leak scan (guide closed): no true-only figure in the visible text, titles, aria-labels, aria-valuetexts or tooltips, on a Lurker before any announcement and on the demo with many collapses',
    leaks.length === 0 && res.every((x) => !x.guide && x.truth >= 3) && res.slice(0, 2).every((x) => !!x.pick.silent) && res.some((x) => !!x.pick.ord),
    (leaks.slice(0, 4).join('; ') || `${res.length} scans, ${res.reduce((a, x) => a + x.truth, 0)} true-only figures; ` +
      `${res.filter((x) => x.pick.ord).length} with the panel of a country ordered on its own count, ${res.reduce((a, x) => a + (x.basis || 0), 0)} of its reported figures`) +
      `; skipped under 3 characters: ${skipped.join(', ') || 'none'}`);
}

// U6-10: an observer that throws. Its wrapper throws from sample() on day 10; a fog-off run to day 60 is then the same as an
// uninjected one in every pre-existing surface; playback goes on, nothing is uncaught, the fog controls are disabled with
// their title, and a fog-on run falls back to the truth.
async function injectFault(page) {
  await page.evaluate(() => {
    const real = window.ZOfficial;
    window.ZOfficial = Object.assign({}, real, {
      observe(sim) {
        const o = real.observe(sim);
        return new Proxy(o, { get(t, k) {
          if (k === 'sample') return function () { if (t.sim.day >= 10) throw new Error('injected observer fault (U6-10)'); return t.sample(); };
          const v = Reflect.get(t, k, t);
          return typeof v === 'function' ? v.bind(t) : v;
        } });
      },
    });
  });
}
const pageSurfaces = (page) => page.evaluate(async () => ({
  sha: await window.__simSha(window.ZedDebug.sim), code: document.getElementById('code-input').value,
  map: [...document.querySelectorAll('#map path.country, #map circle.country.point, #map g.pt')].map((e) => e.getAttribute('class')).join(';'),
  tiles: [...document.querySelectorAll('#tiles .tile-label, #tiles .tile-value, #tiles .tile-sub')].map((e) => e.textContent).join('|'),
  feed: document.getElementById('feed').textContent, headline: document.getElementById('headline').textContent,
}));
async function fogFaultChecks(ctx) {
  const go = async (label, fog, inject) => {
    const p = await openPage(ctx, label, { view: VIEW.desktop, fog });
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    if (inject) await injectFault(p);
    const code = await scenarioCode(p, '076', 'sprinter', 3);
    await loadCode(p, code);
    const at = {};
    for (const d of [30, 60]) { await p.evaluate((x) => window.ZedDebug.runTo(x), d); await sleep(150); at[d] = await pageSurfaces(p); }
    return { p, at };
  };
  const A = await go('fog-fault-ref', false, false), B = await go('fog-fault-off', false, true);
  const same = [30, 60].every((d) => ['sha', 'code', 'map', 'tiles', 'feed', 'headline'].every((k) => A.at[d][k] === B.at[d][k]));
  const diff = [30, 60].flatMap((d) => ['sha', 'code', 'map', 'tiles', 'feed', 'headline'].filter((k) => A.at[d][k] !== B.at[d][k]).map((k) => `day ${d} ${k}`));
  const ctl = await B.p.evaluate(() => ({ fog: window.ZedDebug.fog, btn: document.getElementById('btn-fog').disabled, box: document.getElementById('setup-fog').disabled,
    title: document.getElementById('btn-fog').title, boxTitle: document.getElementById('setup-fog').title }));
  // playback goes on after the fault
  const d0 = await B.p.evaluate(() => { window.ZedDebug.setSpeed(3); window.ZedDebug.play(); return window.ZedDebug.sim.day; });
  await sleep(1500);
  const d1 = await B.p.evaluate(() => { window.ZedDebug.pause(); return window.ZedDebug.sim.day; });
  for (const x of [A, B]) await x.p.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(400);
  const endA = await A.p.evaluate(() => document.getElementById('endcard').textContent), endB = await B.p.evaluate(() => document.getElementById('endcard').textContent);
  const errs = B.p._log.errors;
  check('[fog] U6-10: an observer that throws on day 10 changes nothing a fog-off visitor sees (history, code, map, tiles, feed, headline at days 30 and 60, the end card)',
    same && endA === endB && endA.length > 0, diff.join(', ') || `same; end card ${endA === endB ? 'same' : 'differs'}`);
  check('[fog] U6-10: after the fault playback goes on, nothing is uncaught (one console.error), and the fog controls are disabled with their title',
    ctl.fog.failed && !ctl.fog.active && ctl.btn && ctl.box && ctl.title === 'Fog of war is unavailable for this run' && ctl.boxTitle === ctl.title &&
    d1 > d0 && errs.length === 1 && /official figures failed/.test(errs[0]) && !errs.some((e) => /^pageerror/.test(e)),
    `${JSON.stringify(ctl)}; day ${d0} -> ${d1}; errors ${errs.join(' | ').slice(0, 200)}`);
  reportLog(A.p);
  await A.p.close(); await B.p.close();
  const C = await go('fog-fault-on', true, true);
  const f = await C.p.evaluate(() => ({ fog: window.ZedDebug.fog, stamp: !document.getElementById('fog-stamp').hidden, nd: document.querySelectorAll('#map .fog-nodata').length,
    label: document.querySelector('#tile-humans .tile-label').textContent, pressed: document.getElementById('btn-fog').getAttribute('aria-pressed'),
    live: document.getElementById('live').textContent }));
  check('[fog] U6-10: with fog on, the run falls back to the truth at the fault (the map, tiles and panels as with fog off)',
    !f.fog.active && f.fog.failed && !f.stamp && f.nd === 0 && f.label === 'Humans left' && f.pressed === 'false' && C.at[60].map === A.at[60].map && C.at[60].tiles === A.at[60].tiles,
    `${JSON.stringify(f)}; map ${C.at[60].map === A.at[60].map ? 'as with fog off' : 'differs'}`);
  await C.p.close();
}

async function fogMain(browser) {
  const ctx = await browser.createBrowserContext();
  try {
    await attempt('[fog] U6-1 toggle', () => fogToggleChecks(ctx));
    await attempt('[fog] U6-2 fog off and L5', () => fogOffChecks(ctx));
    await attempt('[fog] U6-3/4/5 map, surfaces and dispatches', () => fogMapChecks(ctx));
    await attempt('[fog] U6-6 reveal', () => fogRevealChecks(ctx));
    await attempt('[fog] U6-7 layout and themes', () => fogLayoutChecks(ctx));
    await attempt('[fog] U6-8 guide and frames', () => fogGuideAndPerfChecks(ctx));
    await attempt('[fog] U6-9 leak scan', () => fogLeakChecks(ctx));
    await attempt('[fog] U6-10 observer fault', () => fogFaultChecks(ctx));
    // Package 7: the route in fog (U7-12, U7-13), after U6-1 has read the context's untouched storage.
    await attempt('[fog] U7-12/U7-13 the route in fog', () => fogRouteChecks(ctx));
  } finally {
    await ctx.close();
  }
}

// ---------------------------------------------------------------- package 7: the route from patient zero (U7-1 … U7-13)
// A country's route is the walk up the engine's `source` from it back to patient zero (as the outcome's chain is built),
// read here from ZedDebug.sim.state, never from the page's code. Each step reads "{bare name} · D{first day}", with the
// glyph of how the country was reached (origin for the first step, then land, link or sea, and air for any other way)
// and that way as its screen-reader prefix. In a panel every step but the last is a link button and the last, the open
// country, is the current step (aria-current="true", no button); on the end card every step is a link button.
// The pages opened here add no reportLog checks (package 7's plan counts 17 new checks); the console and page errors of
// each fail the checks run on it instead.
const ROUTE_CODE = 'Z2-GBR-6-I02130A2045102';   // a Sprinter from the United Kingdom: air, land, sea, fixed link, point and split countries
async function installRouteHelpers(page) {
  await page.evaluate(() => {
    const D = () => window.ZedDebug;
    const HOW = { origin: 'Patient zero', air: 'by air', land: 'over land', sea: 'by ferry or boat', link: 'by fixed link' };
    const norm = (t) => t.replace(/\s+/g, ' ').trim();
    const glyphOf = (via, k) => {
      const v = typeof via === 'number' ? window.ZSim.VIA[via] : via;
      return k === 0 || v === 'origin' ? 'origin' : v === 'land' || v === 'link' || v === 'sea' ? v : 'air';
    };
    // country index -> the walk [patient zero, …, it], guarded by the world's size as the engine's chain is
    const walk = (i) => {
      const st = D().sim.state, n = D().world.n, out = [];
      for (let k = i, g = 0; k >= 0 && g < n; k = st.source[k], g++) out.push(k);
      return out.reverse();
    };
    const want = (i) => {
      const st = D().sim.state, w = D().world;
      return walk(i).map((k, j) => { const g = glyphOf(st.via[k], j); return { key: w.countries[k].key, text: norm(`${w.countries[k].name} · D${st.firstDay[k]}`), glyph: g, sr: `${HOW[g]}:` }; });
    };
    const chainWant = () => {
      const w = D().world, ch = (D().sim.outcome && D().sim.outcome.summary.chain) || [];
      return ch.map((c, j) => { const g = glyphOf(c.via, j); return { key: c.key, text: norm(`${w.countries[w.indexOf(c.key)].name} · D${c.day}`), glyph: g, sr: `${HOW[g]}:` }; });
    };
    // a list's steps as shown: visible text (without .sr-only), glyph, screen-reader prefix, buttons, key, aria-current
    const read = (ol) => [...ol.children].map((li) => {
      const c = li.cloneNode(true);
      c.querySelectorAll('.sr-only').forEach((x) => x.remove());
      const gs = li.querySelectorAll('svg.glyph'), kinds = gs.length === 1 ? [...gs[0].classList].filter((x) => x.startsWith('glyph-')) : [];
      const sr = li.querySelectorAll('.sr-only'), bs = li.querySelectorAll('button'), b = bs[0] || null;
      return { tag: li.tagName, step: li.classList.contains('chain-step'), text: norm(c.textContent),
        glyph: kinds.length === 1 ? kinds[0].slice(6) : `${gs.length} glyphs`, sr: sr.length === 1 ? sr[0].textContent.trim() : `${sr.length} sr-only spans`,
        buttons: bs.length, link: bs.length === 1 && b.matches('button.chain-link[type="button"][data-key]'), key: b ? b.getAttribute('data-key') : null,
        current: li.getAttribute('aria-current') };
    });
    // what differs between the shown steps and the wanted ones (panel: links, then the current step; card: all links)
    const stepsBad = (items, wanted, panel) => {
      const bad = [];
      if (items.length !== wanted.length) bad.push(`${items.length} steps for ${wanted.length}`);
      wanted.forEach((x, j) => {
        const y = items[j];
        if (!y) return;
        const cur = panel && j === wanted.length - 1;
        if (y.tag !== 'LI' || (panel && !y.step)) bad.push(`step ${j} is not an li${panel ? '.chain-step' : ''}`);
        if (y.text !== x.text) bad.push(`step ${j} reads "${y.text}", not "${x.text}"`);
        if (y.glyph !== x.glyph) bad.push(`step ${j}: glyph ${y.glyph}, not ${x.glyph}`);
        if (y.sr !== x.sr) bad.push(`step ${j}: screen-reader prefix "${y.sr}", not "${x.sr}"`);
        if (cur) { if (y.buttons !== 0 || y.current !== 'true') bad.push(`the open country's step: ${y.buttons} buttons, aria-current ${y.current}`); }
        else if (!y.link || y.key !== x.key || (panel && y.current !== null)) bad.push(`step ${j} is not one button.chain-link[type=button] for ${x.key} (${y.buttons} buttons, key ${y.key}, aria-current ${y.current})`);
      });
      const days = items.map((y) => { const m = / · D(\d+)$/.exec(y.text); return m ? +m[1] : NaN; });
      for (let j = 1; j < days.length; j++) if (!(days[j] >= days[j - 1])) bad.push(`step ${j}: day ${days[j]} after day ${days[j - 1]}`);
      return bad;
    };
    const box = () => {
      const b = document.getElementById('cp-route-box'), ol = document.getElementById('cp-route');
      return { exists: !!(b && ol), hidden: !!b && b.hidden, shown: !!b && !b.closest('[hidden]') && b.getClientRects().length > 0,
        html: ol ? ol.innerHTML : null, items: ol ? read(ol) : [], name: document.getElementById('cp-name').textContent,
        origin: document.getElementById('cp-origin').textContent, open: !document.getElementById('country').hidden };
    };
    // no route: the box hidden and the list empty
    const none = (b) => b.exists && b.hidden && b.html === '';
    const pz = () => { const e = D().sim.events.find((x) => x.type === 'outbreak'); return e ? D().world.indexOf(e.key) : -1; };
    // the country reached by the view day with the longest route (on a tie, the later first day)
    const deepest = () => {
      const st = D().sim.state, w = D().world, d = D().viewDay, p = pz();
      let best = -1, len = 0;
      for (let i = 0; i < w.n; i++) {
        if (!w.inhabited[i] || i === p || !(st.firstDay[i] >= 0 && st.firstDay[i] <= d)) continue;
        const L = walk(i).length;
        if (L > len || (L === len && st.firstDay[i] > st.firstDay[best])) { best = i; len = L; }
      }
      return best;
    };
    window.__route = { HOW, glyphOf, walk, want, chainWant, read, stepsBad, box, none, pz, deepest };
  });
}
// Loads with a scenario code in the URL hash: the run paused at day 0, not the demo.
async function routeLoad(page, code) {
  const ok = await waitFor(page, (c) => decodeURIComponent(location.hash) === '#' + c && window.ZedDebug.sim.day === 0 &&
    !document.body.classList.contains('is-demo'), code, 10000);
  await page.evaluate(() => window.ZedDebug.pause());
  await installRouteHelpers(page);
  return ok;
}
const errNote = (page) => (page._log.errors.length ? `; errors: ${page._log.errors.slice(0, 2).join(' | ')}` : '');
const noErrors = (...pages) => pages.every((p) => p._log.errors.length === 0);
// Waits for the window and the rail to stop scrolling (a smooth scrollIntoView), up to 3 s.
async function settleScroll(page) {
  let last = '', still = 0;
  for (let k = 0; k < 30 && still < 3; k++) {
    await sleep(100);
    const now = await page.evaluate(() => `${Math.round(window.scrollY)},${Math.round((document.getElementById('rail') || {}).scrollTop || 0)}`);
    still = now === last ? still + 1 : 0;
    last = now;
  }
}

// U7-3: every country of the finished run opened with ZedDebug.select. A reached one shows the walk up `source` from
// patient zero; patient zero (no route on its own panel), an unreached and an uninhabited one show none; the last
// country reached shows the end card's chain. The run shows all five glyphs, a point country and a split country.
async function routeAllChecks(page, loaded) {
  const r = await page.evaluate(() => {
    const D = window.ZedDebug, R = window.__route, s = D.sim, w = D.world, st = s.state, pz = R.pz();
    const card = R.read(document.getElementById('ec-chain'));
    const ch = (s.outcome && s.outcome.summary.chain) || [], lastKey = ch.length ? ch[ch.length - 1].key : null;
    // keys (the current step has none), visible texts and glyphs
    const sig = (items) => items.map((y, j) => `${j < items.length - 1 ? y.key : ''}|${y.text}|${y.glyph}`).join(' > ');
    const bad = [], kinds = new Set();
    let reached = 0, shown = 0, unreached = 0, uninhabited = 0, points = 0, splits = 0, last = null;
    for (let i = 0; i < w.n; i++) {
      const c = w.countries[i], hit = !!w.inhabited[i] && st.firstDay[i] >= 0;
      D.select(c.key);
      const b = R.box();
      if (b.name !== c.name) { bad.push(`${c.name}: the panel shows "${b.name}"`); continue; }
      if (!hit || i === pz) {
        if (!w.inhabited[i]) uninhabited++; else if (!hit) unreached++;
        if (!R.none(b)) bad.push(`${c.name} (${i === pz ? 'patient zero' : !w.inhabited[i] ? 'uninhabited' : 'unreached'}) shows a route`);
        continue;
      }
      reached++;
      const sb = R.stepsBad(b.items, R.want(i), true);
      if (!b.shown) sb.unshift('the box is not shown');
      if (R.walk(i)[0] !== pz) sb.unshift('the walk does not start at patient zero');
      if (sb.length) { bad.push(`${c.name}: ${sb.slice(0, 2).join(', ')}`); continue; }
      shown++;
      b.items.forEach((y) => kinds.add(y.glyph));
      if (w.point && w.point[i]) points++;
      if (w.split && w.split[i] === 1) splits++;
      if (c.key === lastKey) last = { name: c.name, same: sig(b.items) === sig(card), route: sig(b.items), card: sig(card) };
    }
    return { reached, shown, unreached, uninhabited, points, splits, kinds: [...kinds].sort(), last, bad, pz: pz >= 0 ? w.countries[pz].name : null,
      day: s.day, type: s.outcome ? s.outcome.type : null };
  });
  const five = ['air', 'land', 'link', 'origin', 'sea'].every((k) => r.kinds.includes(k));
  check('[route] U7-3: every reached country\'s panel shows its walk up "source" from patient zero (keys, days, glyphs, screen-reader prefixes; link buttons, then the open country as the current step; days never decrease), none for patient zero, an unreached or an uninhabited country; the last country reached equals #ec-chain; the run shows all five glyphs, a point and a split country',
    loaded && !!r.type && r.bad.length === 0 && r.shown > 0 && r.shown === r.reached && !!r.pz && r.unreached >= 1 && r.uninhabited >= 1 && five &&
      r.points >= 1 && r.splits >= 1 && !!r.last && r.last.same && noErrors(page),
    `${r.type} on day ${r.day}: ${r.shown} of ${r.reached} reached countries show their route; none for patient zero (${r.pz}), ${r.unreached} unreached, ` +
      `${r.uninhabited} uninhabited; glyphs ${r.kinds.join('/')}; ${r.points} point and ${r.splits} split countries; last reached ` +
      `${r.last ? `${r.last.name}: ${r.last.same ? 'equals #ec-chain' : `"${r.last.route}" ≠ "${r.last.card}"`}` : 'not found'}` +
      `${r.bad.length ? '; ' + r.bad.slice(0, 3).join('; ') : ''}${loaded ? '' : '; the code did not load'}` + errNote(page));
}

// U7-4: scrubbing. The deepest route's country (first day f) has no route on day f−1 and has it on day f; over sampled
// days and countries a route shows exactly when its country is reached; ← from a focused chip past f leaves focus on
// #cp-name.
async function routeScrubChecks(page) {
  const a = await page.evaluate(() => {
    const D = window.ZedDebug, R = window.__route, s = D.sim, w = D.world, st = s.state, pz = R.pz(), end = s.day;
    D.view(end);
    const deep = R.deepest(), f = st.firstDay[deep], key = w.countries[deep].key;
    D.select(key);
    D.view(f - 1);
    const before = R.box();
    D.view(f);
    const at = R.box(), atBad = R.stepsBad(at.items, R.want(deep), true);
    // about 16 reached countries spread over their first days (patient zero has no route), and two never reached
    const reached = [];
    for (let i = 0; i < w.n; i++) if (w.inhabited[i] && st.firstDay[i] >= 0 && i !== pz) reached.push(i);
    reached.sort((x, y) => st.firstDay[x] - st.firstDay[y]);
    const every = Math.max(1, Math.ceil(reached.length / 16)), sample = reached.filter((_, k) => k % every === 0);
    for (let i = 0, u = 0; i < w.n && u < 2; i++) if (w.inhabited[i] && st.firstDay[i] < 0) { sample.push(i); u++; }
    const bad = [], days = [];
    let on = 0, off = 0;
    for (let k = 0; k <= 8; k++) {
      const d = Math.round((k * end) / 8);
      days.push(d);
      D.view(d);
      for (const i of sample) {
        D.select(w.countries[i].key);
        const b = R.box();
        if (st.firstDay[i] >= 0 && st.firstDay[i] <= d) {
          on++;
          const sb = R.stepsBad(b.items, R.want(i), true);
          if (!b.shown || sb.length) bad.push(`${w.countries[i].name} on day ${d}: ${b.shown ? sb[0] : 'no route'}`);
        } else {
          off++;
          if (!R.none(b)) bad.push(`${w.countries[i].name} on day ${d}: a route before its first day (${st.firstDay[i]})`);
        }
      }
    }
    D.view(end);
    return { key, name: w.countries[deep].name, f, steps: R.walk(deep).length, before: { none: R.none(before), origin: before.origin },
      at: { shown: at.shown, bad: atBad }, bad, on, off, n: sample.length, days };
  });
  // a focused route chip on day f, then ← (the arrow keys scrub from a focused button)
  await page.evaluate((k, f) => { window.ZedDebug.view(f); window.ZedDebug.select(k); }, a.key, a.f);
  const focused = await page.evaluate(() => { const b = document.querySelector('#cp-route button.chain-link'); if (b) b.focus(); return !!b && document.activeElement === b; });
  await page.keyboard.press('ArrowLeft');
  await sleep(150);
  const k = await page.evaluate(() => {
    const R = window.__route, x = document.activeElement;
    return { view: window.ZedDebug.viewDay, none: R.none(R.box()), focus: !x || x === document.body ? 'BODY' : x.id || x.className || x.tagName };
  });
  await page.evaluate(() => window.ZedDebug.view(window.ZedDebug.sim.day));
  const wantOrigin = `Not reached by day ${a.f - 1}`;
  check('[route] U7-4: scrubbing: the deepest route\'s country has no route the day before its first day ("Not reached by day f−1", an empty list) and has it on that day; over sampled days and countries a route shows exactly when its country is reached; ← past that day from a focused route chip leaves focus on #cp-name',
    a.before.none && a.before.origin === wantOrigin && a.at.shown && a.at.bad.length === 0 && a.bad.length === 0 && a.on > 0 && a.off > 0 &&
      focused && k.view === a.f - 1 && k.none && k.focus === 'cp-name' && noErrors(page),
    `${a.name} (${a.steps} steps, first day ${a.f}): day ${a.f - 1} ${a.before.none ? 'no route' : 'a route'}, "${a.before.origin}"; day ${a.f} ` +
      `${a.at.shown && !a.at.bad.length ? 'its route' : a.at.bad[0] || 'no route'}; ${a.on} shown and ${a.off} hidden over days ${a.days.join(', ')} × ${a.n} countries` +
      `${a.bad.length ? ': ' + a.bad.slice(0, 3).join('; ') : ''}; ← from a ${focused ? '' : 'not '}focused chip: day ${k.view}, ${k.none ? 'no route' : 'a route'}, focus ${k.focus}` + errNote(page));
}

// U7-5: mouse clicks on panel chips. Step 0 opens patient zero (no route, focus on #cp-name); a middle step opens a
// country whose route is the old one's prefix, with focus on its last route button.
async function routeClickChecks(page) {
  const a = await page.evaluate(() => {
    const D = window.ZedDebug, R = window.__route, w = D.world;
    D.view(D.sim.day);
    const deep = R.deepest();
    D.select(w.countries[deep].key);
    return { key: w.countries[deep].key, walk: R.walk(deep).map((k) => ({ key: w.countries[k].key, name: w.countries[k].name })), items: R.box().items };
  });
  const L = a.walk.length, j = Math.floor((L - 1) / 2);   // a middle step: neither patient zero nor the open country
  await page.click('#cp-route > li:nth-child(1) button.chain-link');
  await sleep(200);
  const z = await page.evaluate(() => { const R = window.__route, b = R.box(), x = document.activeElement; return { name: b.name, none: R.none(b), focus: x ? x.id : '' }; });
  await page.evaluate((k) => window.ZedDebug.select(k), a.key);
  await page.click(`#cp-route > li:nth-child(${j + 1}) button.chain-link`);
  await sleep(200);
  const m = await page.evaluate((prev, j) => {
    const R = window.__route, b = R.box(), bs = [...document.querySelectorAll('#cp-route button.chain-link')], x = document.activeElement;
    const prefix = b.items.length === j + 1 && b.items.every((y, k) => y.text === prev[k].text && y.glyph === prev[k].glyph && (k === j || y.key === prev[k].key));
    return { name: b.name, shown: b.shown, prefix, last: bs.length > 0 && x === bs[bs.length - 1], key: x && x.getAttribute ? x.getAttribute('data-key') : null,
      steps: b.items.map((y) => y.text).join(' > ') };
  }, a.items, j);
  check('[route] U7-5: a mouse click on a panel route chip opens its country: step 0 opens patient zero (no route, focus on #cp-name), a middle step a country whose route is the old one\'s prefix, with focus on its last route button',
    L >= 3 && z.name === a.walk[0].name && z.none && z.focus === 'cp-name' && m.name === a.walk[j].name && m.shown && m.prefix && m.last &&
      m.key === a.walk[j - 1].key && noErrors(page),
    `from ${a.walk[L - 1].name} (${L} steps): step 0 -> ${z.name}, ${z.none ? 'no route' : 'a route'}, focus ${z.focus}; step ${j} -> ${m.name}: ` +
      `${m.prefix ? 'a prefix' : 'not a prefix'} (${m.steps}), focus ${m.last ? 'on its last route button' : `elsewhere (${m.key})`}` + errNote(page));
}

// U7-6: end-card chips at 1,440 × 900, 1,280 × 800 and 1,024 × 768.
const ecChipState = (page, key) => page.evaluate((k) => {
  const b = [...document.querySelectorAll('#ec-chain button.chain-link')].find((x) => x.getAttribute('data-key') === k);
  const r = b ? b.getBoundingClientRect() : null, p = document.getElementById('country').getBoundingClientRect(), H = innerHeight, W = innerWidth;
  const h = document.getElementById('cp-name').getBoundingClientRect();
  return { name: document.getElementById('cp-name').textContent, open: !document.getElementById('country').hidden, card: !document.getElementById('endcard').hidden,
    focus: !!b && document.activeElement === b, chipIn: !!r && r.top >= -0.5 && r.bottom <= H + 0.5 && r.left >= -0.5 && r.right <= W + 0.5,
    headIn: h.height > 0 && h.top >= -0.5 && h.bottom <= H + 0.5 && h.left >= -0.5 && h.right <= W + 0.5,
    chipTop: r ? Math.round(r.top) : null, panelTop: Math.round(p.top), headBottom: Math.round(h.bottom), H };
}, key);
async function routeEndcardChecks(page) {
  const out = [];
  for (const [W, H] of [[1440, 900], [1280, 800], [1024, 768]]) {
    await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
    await sleep(500);
    await page.evaluate(() => { if (!document.getElementById('country').hidden) document.getElementById('cp-close').click(); window.scrollTo(0, 0); });
    await sleep(200);
    const ch = await page.evaluate(() => {
      const D = window.ZedDebug, w = D.world;
      return ((D.sim.outcome && D.sim.outcome.summary.chain) || []).map((c) => ({ key: c.key, name: w.countries[w.indexOf(c.key)].name }));
    });
    const n = ch.length, m = Math.floor((n - 1) / 2), r = { W, n, fails: [], top: null };
    out.push(r);
    if (n < 3) { r.fails.push(`a chain of ${n} steps has no middle chip`); continue; }
    // a mouse click on a middle chip, the panel closed: the card stays, the chip keeps focus, both in the window
    await page.click(`#ec-chain > li:nth-child(${m + 1}) button.chain-link`);
    await settleScroll(page);
    const c = await ecChipState(page, ch[m].key);
    r.top = `chip y ${c.chipTop}, panel y ${c.panelTop}, #cp-name bottom ${c.headBottom} of ${c.H}`;
    if (!(c.open && c.name === ch[m].name)) r.fails.push(`click: the panel shows "${c.name}", not ${ch[m].name}`);
    if (!c.card) r.fails.push('click: the end card closed');
    if (!c.focus) r.fails.push('click: the chip lost focus');
    if (!c.chipIn) r.fails.push(`click: the chip is outside the window (${r.top})`);
    if (!(c.panelTop >= 0 && c.panelTop < c.H)) r.fails.push(`click: the panel's top is outside the window (${r.top})`);
    if (!c.headIn) r.fails.push(`click: the panel's head (#cp-name) is not wholly inside the window (${r.top})`);
    // Enter on a chip reached by Tab (the last chip, from the one before it), the panel closed
    await page.evaluate(() => document.getElementById('cp-close').click());
    await page.evaluate((k) => { const b = [...document.querySelectorAll('#ec-chain button.chain-link')].find((x) => x.getAttribute('data-key') === k); if (b) b.focus(); }, ch[n - 2].key);
    await page.keyboard.press('Tab');
    const tabbed = await page.evaluate((k) => { const x = document.activeElement; return !!x && x.matches('#ec-chain button.chain-link') && x.getAttribute('data-key') === k; }, ch[n - 1].key);
    await page.keyboard.press('Enter');
    await sleep(250);
    const e = await page.evaluate(() => ({ open: !document.getElementById('country').hidden, name: document.getElementById('cp-name').textContent }));
    if (!tabbed) r.fails.push('Tab from an end-card chip does not reach the next chip');
    if (!(e.open && e.name === ch[n - 1].name)) r.fails.push(`Enter: the panel shows "${e.name}", not ${ch[n - 1].name}`);
    // Space on a panel chip: the open country's source
    const src = await page.evaluate(() => {
      const bs = document.querySelectorAll('#cp-route button.chain-link'), b = bs[bs.length - 1];
      if (b) b.focus();
      return b && document.activeElement === b ? b.getAttribute('data-key') : null;
    });
    await page.keyboard.press('Space');
    await sleep(250);
    const sp = await page.evaluate(() => document.getElementById('cp-name').textContent);
    if (src !== ch[n - 2].key || sp !== ch[n - 2].name) r.fails.push(`Space on the panel chip ${src}: the panel shows "${sp}", not ${ch[n - 2].name}`);
    if (W !== 1440) continue;
    // At 1,440: the last chip opens its country; Enter walks up the panel chips to patient zero; Esc closes the panel
    // and focus returns to that end-card chip.
    await page.evaluate(() => document.getElementById('cp-close').click());
    await page.click(`#ec-chain > li:nth-child(${n}) button.chain-link`);
    await settleScroll(page);
    await page.evaluate(() => { const bs = document.querySelectorAll('#cp-route button.chain-link'); if (bs.length) bs[bs.length - 1].focus(); });
    let walked = 0;
    while (walked <= n && await page.evaluate(() => !!document.activeElement && !!document.activeElement.closest('#cp-route'))) {
      await page.keyboard.press('Enter');
      await sleep(150);
      walked++;
    }
    const top = await page.evaluate(() => ({ name: document.getElementById('cp-name').textContent, focus: document.activeElement ? document.activeElement.id : '' }));
    await page.keyboard.press('Escape');
    await sleep(250);
    const x = await page.evaluate((k) => {
      const a = document.activeElement;
      return { closed: document.getElementById('country').hidden, card: !document.getElementById('endcard').hidden,
        chip: !!a && a.matches('#ec-chain button.chain-link') && a.getAttribute('data-key') === k };
    }, ch[n - 1].key);
    if (!(walked === n - 1 && top.name === ch[0].name && top.focus === 'cp-name')) r.fails.push(`walk up: ${walked} steps to "${top.name}", focus ${top.focus}`);
    if (!(x.closed && x.card && x.chip)) r.fails.push(`Esc: panel ${x.closed ? 'closed' : 'open'}, card ${x.card ? 'shown' : 'hidden'}, focus ${x.chip ? 'on the chip' : 'elsewhere'}`);
  }
  const fails = out.flatMap((r) => r.fails.map((f) => `${r.W}: ${f}`));
  check('[route] U7-6: at 1,440, 1,280 and 1,024 px a mouse click on a middle end-card chip opens its country with the card still shown, the chip focused and inside the window with the panel\'s top and its head (#cp-name); Enter on a Tab-focused end-card chip and Space on a panel chip open theirs; at 1,440, after walking up by panel chips, Esc returns focus to the end-card chip',
    out.length === 3 && fails.length === 0 && noErrors(page),
    (fails.slice(0, 4).join('; ') || `chain of ${out[0].n}; ${out.map((r) => `${r.W}: ${r.top}`).join('; ')}`) + errNote(page));
}

// U7-7: live play on a fresh page of the same run.
async function routeLiveChecks(browser) {
  const p = await openPage(browser, 'route-live', { view: VIEW.desktop, hash: '#' + ROUTE_CODE });
  const loaded = await routeLoad(p, ROUTE_CODE);
  // The country: the first reached on day 2 or later (the most populous of that day), from a replay of the code in the
  // page (the engine is deterministic; the live run's own first day is read back below).
  const t = await p.evaluate((c) => {
    const Z = window.ZSim, w = window.ZedDebug.world, dec = Z.decode(c), i0 = w.indexOf(dec.patientZero);
    const s = Z.createSim(w, Object.assign({}, Z.DEFAULT_PARAMS, dec.params), dec.seed >>> 0, { history: true });
    const reg = Number.isInteger(dec.region) ? dec.region : Z.defaultRegion(w, dec.patientZero);
    s.seedOutbreak(dec.patientZero, 5, w.split && w.split[i0] === 1 ? { region: reg } : undefined);
    while (s.day < 60 && !s.outcome) { if (!s.step(1)) break; }
    const F = s.state.firstDay;
    let best = -1;
    for (let i = 0; i < w.n; i++) {
      if (i === i0 || F[i] < 2) continue;
      if (best < 0 || F[i] < F[best] || (F[i] === F[best] && +w.countries[i].pop > +w.countries[best].pop)) best = i;
    }
    return best < 0 ? null : { key: w.countries[best].key, name: w.countries[best].name, fy: F[best] };
  }, ROUTE_CODE);
  if (!t) {
    check('[route-live] U7-7: live play: a country reached on day fy ≥ 2 has no route on day fy−1, shows it 350 ms after day fy without being selected again, and a focused route chip keeps focus over 3 or more panel updates', false, 'no country reached on day 2 or later in 60 days' + errNote(p));
    await p.close();
    return;
  }
  await p.evaluate((d) => window.ZedDebug.runTo(d), t.fy - 1);
  await p.evaluate((k) => window.ZedDebug.select(k), t.key);
  const before = await p.evaluate((k) => {
    const D = window.ZedDebug, R = window.__route, i = D.world.indexOf(k);
    return { day: D.sim.day, live: D.viewDay === D.sim.day, fd: D.sim.state.firstDay[i], none: R.none(R.box()) };
  }, t.key);
  await p.evaluate((d) => window.ZedDebug.runTo(d), t.fy);
  await sleep(350);
  const after = await p.evaluate((k) => {
    const D = window.ZedDebug, R = window.__route, i = D.world.indexOf(k), b = R.box();
    return { day: D.sim.day, fd: D.sim.state.firstDay[i], name: b.name, shown: b.shown, bad: R.stepsBad(b.items, R.want(i), true), steps: b.items.map((y) => y.text).join(' > ') };
  }, t.key);
  // A route chip focused while the run plays: the panel updates (counted as mutation batches outside the route list)
  // and the same node keeps focus.
  const f0 = await p.evaluate(() => {
    const b = document.querySelector('#cp-route button.chain-link'), ol = document.getElementById('cp-route');
    if (!b) return false;
    b.focus();
    window.__chip = b;
    window.__ticks = 0;
    window.__mo = new MutationObserver((recs) => { if (recs.some((x) => !ol.contains(x.target))) window.__ticks++; });
    window.__mo.observe(document.getElementById('country'), { subtree: true, childList: true, characterData: true, attributes: true });
    return document.activeElement === b;
  });
  const d0 = await p.evaluate(() => { window.ZedDebug.setSpeed(2); window.ZedDebug.play(); return window.ZedDebug.sim.day; });
  const kept = [];
  for (let k = 0; k < 6; k++) { await sleep(250); kept.push(await p.evaluate(() => !!window.__chip && document.activeElement === window.__chip && window.__chip.isConnected)); }
  const d1 = await p.evaluate(() => { window.ZedDebug.pause(); if (window.__mo) window.__mo.disconnect(); return { day: window.ZedDebug.sim.day, ticks: window.__ticks || 0 }; });
  check('[route-live] U7-7: live play: a country reached on day fy ≥ 2 has no route on day fy−1, shows it 350 ms after day fy without being selected again, and a focused route chip keeps focus over 3 or more panel updates',
    loaded && before.live && before.day === t.fy - 1 && before.fd < 0 && before.none && after.day === t.fy && after.fd === t.fy && after.name === t.name &&
      after.shown && after.bad.length === 0 && f0 && kept.every(Boolean) && d1.day - d0 >= 3 && d1.ticks >= 3 && noErrors(p),
    `${t.name} (fy ${t.fy}): day ${before.day} first day ${before.fd}, ${before.none ? 'no route' : 'a route'}; day ${after.day} first day ${after.fd}, ` +
      `${after.shown && !after.bad.length ? `its route (${after.steps})` : after.bad[0] || 'no route'}; chip focus ${f0 ? kept.map((x) => (x ? 'kept' : 'lost')).join('/') : 'not set'} ` +
      `over days ${d0}-${d1.day}, ${d1.ticks} panel updates${loaded ? '' : '; the code did not load'}` + errNote(p));
  await p.close();
}

// U7-8: the heading's two cases, each on a page of its own that asserts it still exercises its case: the last country
// takes "the" (the heading keeps the bare name), and a chain of one country ("Where it began", one chip button).
async function routeCaseChecks(browser) {
  const out = [];
  for (const code of ['Z2-GBR-7-I02130A2045102', 'Z2-ISL-1-75562253245102']) {
    const p = await openPage(browser, `route-${code.slice(3, 8).toLowerCase()}`, { view: VIEW.desktop, hash: '#' + code });
    const loaded = await routeLoad(p, code);
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const r = await p.evaluate(() => {
      const D = window.ZedDebug, w = D.world, ch = (D.sim.outcome && D.sim.outcome.summary.chain) || [];
      const c = ch.length ? w.countries[w.indexOf(ch[ch.length - 1].key)] : null, lis = [...document.querySelectorAll('#ec-chain > li')];
      return { n: ch.length, the: !!(c && c.the), name: c ? c.name : '', title: document.getElementById('ec-chain-title').textContent, key0: ch.length ? ch[0].key : null,
        buttons: lis.map((li) => li.querySelectorAll('button').length + (li.querySelector('button.chain-link[type="button"][data-key]') ? 0 : 100)),
        keys: lis.map((li) => { const b = li.querySelector('button'); return b ? b.getAttribute('data-key') : null; }), type: D.sim.outcome ? D.sim.outcome.type : null };
    });
    out.push(Object.assign(r, { code, loaded, errors: p._log.errors.slice(0, 2) }));
    await p.close();
  }
  const [g, s] = out;
  const okG = g.loaded && g.n >= 2 && g.the && g.title === `Last country reached: ${g.name}`;
  const okS = s.loaded && s.n === 1 && s.title === 'Where it began' && s.buttons.length === 1 && s.buttons[0] === 1 && s.keys[0] === s.key0;
  check('[route-cases] U7-8: the heading keeps the bare name when the last country takes "the" (Z2-GBR-7), and a one-country chain reads "Where it began" with one chip button (Z2-ISL-1); each page still exercises its case',
    okG && okS && g.errors.length === 0 && s.errors.length === 0,
    `GBR-7: ${g.type}, ${g.n} steps, last ${g.name}${g.the ? ' (takes "the")' : ' (does not take "the")'}, "${g.title}"; ` +
      `ISL-1: ${s.type}, ${s.n} step${s.n === 1 ? '' : 's'}, "${s.title}", buttons [${s.buttons.join(',')}]` +
      `${g.errors.concat(s.errors).length ? '; errors: ' + g.errors.concat(s.errors).join(' | ') : ''}`);
}

// U7-9 and U7-10: phones.
const routePhoneState = (page) => page.evaluate(() => {
  const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
  const hs = (sel) => [...document.querySelectorAll(sel)].map((b) => Math.round(b.getBoundingClientRect().height * 10) / 10);
  const list = (id) => {
    const ol = document.getElementById(id);
    if (!vis(ol)) return null;
    const out = [...ol.children].filter((li) => { const r = li.getBoundingClientRect(); return r.left < -0.5 || r.right > innerWidth + 0.5; }).length;
    return { sw: ol.scrollWidth, cw: ol.clientWidth, out };
  };
  const cp = document.getElementById('country');
  return { w: innerWidth, sw: document.documentElement.scrollWidth, card: vis(document.getElementById('endcard')), sheet: vis(cp), pos: getComputedStyle(cp).position,
    name: document.getElementById('cp-name').textContent, cardH: hs('#ec-chain .chain-link'), sheetH: hs('#cp-route .chain-link'), ec: list('ec-chain'), cr: list('cp-route') };
});
// no sideways overflow: the page, and the shown chain and route lists (their chips wrap inside the window)
const routeFits = (m) => m.sw <= m.w && [m.ec, m.cr].every((l) => !l || (l.sw <= l.cw && l.out === 0));
const tapPoint = (page, sel, k) => page.evaluate((s, k) => {
  const b = document.querySelectorAll(s)[k];
  if (!b) return null;
  b.scrollIntoView({ block: 'center' });
  const r = b.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, e = document.elementFromPoint(x, y), w = window.ZedDebug.world;
  return { x, y, hit: !!e && b.contains(e), name: w.countries[w.indexOf(b.getAttribute('data-key'))].name };
}, sel, k);
async function routePhoneChecks(browser) {
  const p = await openPage(browser, 'route-phone', { view: VIEW.phone });
  await p.evaluate(() => window.ZedDebug.pause());
  const code = await scenarioCode(p, '840', 'sprinter', 69);
  const loaded = await loadCode(p, code);
  await installRouteHelpers(p);
  await p.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(500);
  const ch = await p.evaluate(() => {
    const D = window.ZedDebug, w = D.world;
    return ((D.sim.outcome && D.sim.outcome.summary.chain) || []).map((c) => ({ key: c.key, name: w.countries[w.indexOf(c.key)].name }));
  });
  const last = ch[ch.length - 1], at = {}, fails = [];
  // 390 px: the end card, then the chain's last country in the sheet (its route is the chain), then a tap on a route chip
  at.card390 = await routePhoneState(p);
  await p.evaluate((k) => window.ZedDebug.select(k), last.key);
  await sleep(400);
  at.sheet390 = await routePhoneState(p);
  const pt = await tapPoint(p, '#cp-route button.chain-link', Math.floor((ch.length - 1) / 2));
  if (pt) { await p.touchscreen.tap(pt.x, pt.y); await sleep(400); }
  const tap = await routePhoneState(p);
  // 375 and 320 px: the same route in the sheet, then the end card (closing the sheet brings it back)
  for (const W of [375, 320]) {
    await p.setViewport({ width: W, height: W === 375 ? 760 : 700, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
    await sleep(400);
    await p.evaluate((k) => window.ZedDebug.select(k), last.key);
    await sleep(300);
    at[`sheet${W}`] = await routePhoneState(p);
    await p.evaluate(() => document.getElementById('cp-close').click());
    await sleep(300);
    at[`card${W}`] = await routePhoneState(p);
  }
  if (!loaded || ch.length !== 7) fails.push(`${code}: a chain of ${ch.length} steps, not 7${loaded ? '' : ' (the code did not load)'}`);
  for (const [k, m] of Object.entries(at)) {
    if (k.startsWith('card') && !m.card) fails.push(`${k}: no end card`);
    if (k.startsWith('sheet') && (!m.sheet || m.card || m.name !== last.name)) fails.push(`${k}: the sheet does not show ${last.name}`);
    if (!routeFits(m)) fails.push(`${k}: overflow (page ${m.sw}/${m.w}, chain ${JSON.stringify(m.ec)}, route ${JSON.stringify(m.cr)})`);
  }
  if (at.card390.cardH.length !== ch.length || at.card390.cardH.some((h) => h < 44)) fails.push(`end-card chips ${at.card390.cardH.join('/')} px`);
  if (at.sheet390.sheetH.length !== ch.length - 1 || at.sheet390.sheetH.some((h) => h < 44)) fails.push(`route chips ${at.sheet390.sheetH.join('/')} px`);
  if (!pt || !pt.hit || tap.name !== pt.name || !tap.sheet || tap.pos !== 'fixed') fails.push(`tap: ${pt ? `the sheet shows "${tap.name}" for ${pt.name}${pt.hit ? '' : ' (the chip is covered)'}` : 'no route chip'}`);
  check('[route-phone] U7-9: a phone on a 7-step route: every .chain-link in the sheet and on the card is 44 px or taller, nothing overflows sideways at 390, 375 or 320 px, and a tap on a route chip opens its country in the sheet',
    fails.length === 0 && noErrors(p),
    (fails.slice(0, 4).join('; ') || `${ch.map((c) => c.name).join(' > ')}; chips ${Math.min(...at.card390.cardH, ...at.sheet390.sheetH)} px or taller; tap -> ${tap.name}`) + errNote(p));
  // U7-10: back at 390 px with the end card shown, a tap on one of its chips swaps it for the sheet (focus on #cp-close);
  // Esc brings the card back with focus on #ec-close.
  await p.setViewport(VIEW.phone);
  await sleep(400);
  const c0 = await tapPoint(p, '#ec-chain button.chain-link', 1);
  const shown = await p.evaluate(() => !document.getElementById('endcard').hidden);
  if (c0) {
    await p.touchscreen.tap(c0.x, c0.y);
    await waitFor(p, () => !!document.activeElement && document.activeElement.id === 'cp-close', null, 2000);
  }
  const st = () => p.evaluate(() => ({ card: !document.getElementById('endcard').hidden, sheet: !document.getElementById('country').hidden,
    pos: getComputedStyle(document.getElementById('country')).position, name: document.getElementById('cp-name').textContent,
    focus: document.activeElement && document.activeElement !== document.body ? document.activeElement.id || document.activeElement.className : 'BODY' }));
  const a1 = await st();
  await p.keyboard.press('Escape');
  await sleep(300);
  const a2 = await st();
  check('[route-phone] U7-10: on a phone a tap on an end-card chip hides the card and opens its country\'s sheet with focus on #cp-close; Esc brings the card back with focus on #ec-close',
    shown && !!c0 && c0.hit && !a1.card && a1.sheet && a1.pos === 'fixed' && a1.name === c0.name && a1.focus === 'cp-close' && a2.card && !a2.sheet && a2.focus === 'ec-close' && noErrors(p),
    `${c0 ? `tap ${c0.name}${c0.hit ? '' : ' (covered)'}` : 'no end-card chip'}: card ${a1.card ? 'shown' : 'hidden'}, sheet ${a1.sheet ? `"${a1.name}" (${a1.pos})` : 'closed'}, focus ${a1.focus}; ` +
      `Esc: card ${a2.card ? 'shown' : 'hidden'}, sheet ${a2.sheet ? 'open' : 'closed'}, focus ${a2.focus}` + errNote(p));
  await p.close();
}

// U7-11: the tablet's two-column panel at 1,024 px. Its route box in column 1 between #cp-origin and #cp-chart, clear
// of #cp-why (fog off, the demo at day 90, the deepest route); in fog, #cp-asof (its text U6-4's) between the stats and
// the origin line, for a reporting country (selectReporting, package 8), on the demo and on a normal run (ROUTE_CODE at
// day 60). A browser context of its own: fog's switch (zed.fog, in localStorage) never reaches another page.
const routeTabletRects = (page) => page.evaluate(() => {
  const rect = (el) => {
    if (!el || el.closest('[hidden]') || !el.getClientRects().length) return null;
    const r = el.getBoundingClientRect(), q = (x) => Math.round(x * 10) / 10;
    return { l: q(r.left), r: q(r.right), t: q(r.top), b: q(r.bottom) };
  };
  const $ = (id) => document.getElementById(id);
  return { name: $('cp-name').textContent, fog: window.ZedDebug.fog.active, box: rect($('cp-route-box')), origin: rect($('cp-origin')), chart: rect($('cp-chart')),
    why: rect($('cp-why')), asof: rect($('cp-asof')), stats: rect(document.querySelector('#country > .cp-stats')), asofText: $('cp-asof').textContent };
});
const fmtRect = (x) => (x ? `x ${x.l}-${x.r} y ${x.t}-${x.b}` : 'not shown');
async function routeTabletChecks(browser) {
  const ctx = await browser.createBrowserContext();
  try {
    const p = await openPage(ctx, 'route-tablet', { view: VIEW.tablet, fog: false });
    await installRouteHelpers(p);
    await p.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(90); });
    await p.evaluate(() => { const D = window.ZedDebug, i = window.__route.deepest(); D.select(D.world.countries[i].key); });
    await sleep(400);
    const off = await routeTabletRects(p);
    await p.evaluate(() => window.ZedDebug.setFog(true)); const kd = await selectReporting(p);
    await sleep(400);
    const demo = await routeTabletRects(p);
    const q = await openPage(ctx, 'route-tablet-fog', { view: VIEW.tablet, fog: true, hash: '#' + ROUTE_CODE });
    const loaded = await routeLoad(q, ROUTE_CODE);
    await q.evaluate(() => window.ZedDebug.runTo(60));
    const kr = await selectReporting(q);
    await sleep(400);
    const run = await routeTabletRects(q);
    // column 1: sharing the origin line's (or the stats') column, and wholly left of #cp-why's
    const cols = (a, b) => a.l < b.r - 0.5 && b.l < a.r - 0.5;
    const okBox = !off.fog && !!off.box && !!off.origin && !!off.chart && !!off.why && cols(off.box, off.origin) && off.box.r <= off.why.l + 0.5 &&
      off.box.t >= off.origin.b - 0.5 && off.box.b <= off.chart.t + 0.5;
    const okAsof = (x) => x.fog && !x.box && !!x.asof && !!x.stats && !!x.origin && cols(x.asof, x.stats) && cols(x.asof, x.origin) &&
      x.asof.t >= x.stats.b - 0.5 && x.asof.b <= x.origin.t + 0.5 && ASOF_RE.test(x.asofText);
    check('[route-tablet] U7-11: at 1,024 px the route box sits in column 1 between #cp-origin and #cp-chart, clear of #cp-why; in fog #cp-asof sits between the stats and the origin line, for a reporting country, in a normal run and in the demo',
      loaded && !!kd && !!kr && okBox && okAsof(demo) && okAsof(run) && noErrors(p, q),
      `fog off, ${off.name}: origin ${fmtRect(off.origin)}, route ${fmtRect(off.box)}, chart ${fmtRect(off.chart)}, why ${fmtRect(off.why)}; ` +
        `fog, demo ${demo.name}: stats ${fmtRect(demo.stats)}, as of ${fmtRect(demo.asof)}, origin ${fmtRect(demo.origin)}${demo.box ? ', a route box' : ''}; ` +
        `fog, ${ROUTE_CODE} ${run.name}: stats ${fmtRect(run.stats)}, as of ${fmtRect(run.asof)}, origin ${fmtRect(run.origin)}${run.box ? ', a route box' : ''}` +
        `${loaded ? '' : '; the code did not load'}` + errNote(p) + errNote(q));
    await p.close();
    await q.close();
  } finally {
    await ctx.close();
  }
}

// U7-3 … U7-11, after the checks above (all with fog off) and before the fog checks.
async function routeMain(browser) {
  const rp = await openPage(browser, 'route', { view: { width: 1440, height: 900, deviceScaleFactor: 1 }, hash: '#' + ROUTE_CODE });
  const loaded = await routeLoad(rp, ROUTE_CODE);
  await rp.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(300);
  await attempt('[route] U7-3 every country\'s route', () => routeAllChecks(rp, loaded));
  await attempt('[route] U7-4 scrubbing', () => routeScrubChecks(rp));
  await attempt('[route] U7-5 panel chips', () => routeClickChecks(rp));
  await attempt('[route] U7-6 end-card chips', () => routeEndcardChecks(rp));
  await shot(rp, 'route-desktop');
  await rp.close();
  await attempt('[route-live] U7-7 live play', () => routeLiveChecks(browser));
  await attempt('[route-cases] U7-8 the heading\'s cases', () => routeCaseChecks(browser));
  await attempt('[route-phone] U7-9/U7-10 phones', () => routePhoneChecks(browser));
  await attempt('[route-tablet] U7-11 tablet', () => routeTabletChecks(browser));
}

// U7-12 and U7-13 (in fogMain's context): the route in fog, on the demo at day 60. The picks: a silent reached country
// and an announced one, neither patient zero and each with a route of 2 or more steps, the most populous such (ranked as
// leakScan ranks).
const routeLeakScan = (page, key, where) => page.evaluate((k, where) => {
  const D = window.ZedDebug, w = D.world, st = D.sim.state, d = D.viewDay, i = w.indexOf(k), own = w.countries[i].name;
  const earlier = window.__route.walk(i).slice(0, -1).map((x) => w.countries[x].name);
  const root = document.getElementById('country'), parts = [];
  let regional = 0;
  // the panel's text outside [data-regional] (shown or not), and its titles, aria-labels and aria-valuetexts
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let t = tw.nextNode(); t; t = tw.nextNode()) {
    if (t.parentElement && t.parentElement.closest('[data-regional]')) { regional++; continue; }
    parts.push(t.textContent);
  }
  for (const el of [root, ...root.querySelectorAll('*')]) {
    if (el.closest('[data-regional]')) continue;
    for (const a of ['title', 'aria-label', 'aria-valuetext']) if (el.hasAttribute(a)) parts.push(el.getAttribute(a));
  }
  let t = parts.join(' \n ').replace(/\s+/g, ' ');
  const chip = (/·\s*D\d+/.exec(t) || [''])[0];
  // every country name, longest first, blanked once seen (Niger is never found inside Nigeria); only the names of the
  // route's earlier steps count (the open country's own name is shown by #cp-name and #cp-note)
  const hits = [];
  for (const n of w.countries.map((c) => c.name).sort((a, b) => b.length - a.length)) {
    const at = t.indexOf(n);
    if (at < 0) continue;
    if (earlier.includes(n)) hits.push(`"${n}" in "…${t.slice(Math.max(0, at - 30), at + n.length + 10)}…"`);
    t = t.split(n).join('#');
  }
  return { where, day: d, panel: document.getElementById('cp-name').textContent, shows: !root.hidden && document.getElementById('cp-name').textContent === own,
    silent: st.firstDay[i] >= 0 && st.firstDay[i] <= d && !(st.announceDay[i] >= 0 && st.announceDay[i] <= d), earlier, steps: root.querySelectorAll('.chain-step').length,
    chip, hits, regional };
}, key, where);
async function fogRouteChecks(ctx) {
  const N12 = '[fog] U7-12: in fog a silent and an announced country (neither patient zero, each with a route of 2+ steps) show no route, live, scrubbed and at the end; "Show the true map" shows it (the walk) and pressing it again empties it; F from a focused chip in true-map mode empties it with focus on #cp-name; setFog(false) mid-run shows it; the end card\'s chips are buttons and open a panel with no route; a closed panel keeps no route';
  const N13 = '[fog] U7-13: leak check on the silent country\'s panel in fog: no .chain-step, no "· D<n>" chip text and no earlier step\'s name in #country\'s text (outside [data-regional]), titles, aria-labels or aria-valuetexts';
  const p = await openPage(ctx, 'fog-route', { view: VIEW.desktop, fog: true });
  await installRouteHelpers(p);
  await p.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(60); });
  await sleep(300);
  const pk = await p.evaluate(() => {
    const D = window.ZedDebug, R = window.__route, w = D.world, st = D.sim.state, d = D.viewDay, pz = R.pz();
    let silent = null, ann = null;
    for (let i = 0; i < w.n; i++) {
      if (!w.inhabited[i] || (w.point && w.point[i]) || i === w.indexOf('010') || i === pz || R.walk(i).length < 2) continue;
      const reached = st.firstDay[i] >= 0 && st.firstDay[i] <= d, a = st.announceDay[i] >= 0 && st.announceDay[i] <= d;
      if (reached && !a && (silent == null || +w.countries[i].pop > +w.countries[silent].pop)) silent = i;
      if (a && (ann == null || +w.countries[i].pop > +w.countries[ann].pop)) ann = i;
    }
    const one = (i) => (i == null ? null : { key: w.countries[i].key, name: w.countries[i].name, fd: st.firstDay[i], steps: R.walk(i).length });
    return { day: d, fog: D.fog.active, silent: one(silent), ann: one(ann) };
  });
  if (!pk.silent || !pk.ann) {
    const why = `day ${pk.day}: silent ${pk.silent ? pk.silent.name : 'none found'}, announced ${pk.ann ? pk.ann.name : 'none found'}`;
    check(N12, false, why + errNote(p));
    check(N13, false, why);
    await p.close();
    return;
  }
  const sel = (k) => p.evaluate((x) => window.ZedDebug.select(x), k);
  const box = () => p.evaluate(() => { const R = window.__route, b = R.box(); return { none: R.none(b), shown: b.shown, name: b.name, open: b.open }; });
  const routeOf = (k) => p.evaluate((x) => {
    const R = window.__route, i = window.ZedDebug.world.indexOf(x), b = R.box();
    return { none: false, shown: b.shown, name: b.name, bad: R.stepsBad(b.items, R.want(i), true) };
  }, k);
  const parts = [], leaks = [];
  const want = (label, ok) => parts.push([label, !!ok]);
  // live and scrubbed (to the later of the two first days, or the day before)
  await sel(pk.ann.key);
  want(`live: no route for ${pk.ann.name}`, (await box()).none);
  await sel(pk.silent.key);
  want(`live: no route for ${pk.silent.name}`, (await box()).none);
  leaks.push(await routeLeakScan(p, pk.silent.key, `live day ${pk.day}`));
  const both = Math.max(pk.silent.fd, pk.ann.fd), sd = both < pk.day ? both : pk.day - 1;
  await p.evaluate((d) => window.ZedDebug.view(d), sd);
  await sel(pk.ann.key);
  want(`day ${sd}: no route for ${pk.ann.name}`, (await box()).none);
  await sel(pk.silent.key);
  want(`day ${sd}: no route for ${pk.silent.name}`, (await box()).none);
  leaks.push(await routeLeakScan(p, pk.silent.key, `scrubbed to day ${sd}`));
  await p.evaluate(() => window.ZedDebug.view(window.ZedDebug.sim.day));
  // fog switched off mid-run shows the route; on again hides it
  await p.evaluate(() => window.ZedDebug.setFog(false));
  await sleep(200);
  const off = await routeOf(pk.silent.key);
  want('setFog(false) mid-run shows the route', off.shown && off.bad.length === 0);
  await p.evaluate(() => window.ZedDebug.setFog(true));
  await sleep(200);
  want('fog on again hides it', (await box()).none);
  // the end, fog on
  await p.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(800);
  await sel(pk.silent.key);
  want('the end, fog on: no route', (await box()).none);
  leaks.push(await routeLeakScan(p, pk.silent.key, 'the end'));
  // the end card's chips are buttons in fog; the last opens its country's panel, with no route; closing it leaves none
  const ec = await p.evaluate(() => {
    const D = window.ZedDebug, ch = (D.sim.outcome && D.sim.outcome.summary.chain) || [], lis = [...document.querySelectorAll('#ec-chain > li')];
    return { n: ch.length, lis: lis.length, fog: D.fog.active, key: ch.length ? ch[ch.length - 1].key : null,
      buttons: lis.length > 0 && lis.every((li) => li.querySelectorAll('button').length === 1 && !!li.querySelector('button.chain-link[type="button"][data-key]')) };
  });
  want(`the end card's ${ec.n} chips are buttons in fog`, ec.n >= 2 && ec.lis === ec.n && ec.buttons && ec.fog);
  if (ec.n >= 2) {
    await p.evaluate(() => document.getElementById('cp-close').click());
    await p.click(`#ec-chain > li:nth-child(${ec.n}) button.chain-link`);
    await sleep(300);
    const eo = await p.evaluate((k) => { const R = window.__route, b = R.box(), w = window.ZedDebug.world; return { open: b.open, name: b.name, want: w.countries[w.indexOf(k)].name, none: R.none(b) }; }, ec.key);
    want(`an end-card chip opens ${eo.want} with no route (panel "${eo.name}")`, eo.open && eo.name === eo.want && eo.none);
    await p.evaluate(() => document.getElementById('cp-close').click());
    want('its closed panel keeps no route', await p.evaluate(() => document.getElementById('cp-route').innerHTML === ''));
  }
  // "Show the true map" shows the route; pressing it again empties it
  await sel(pk.silent.key);
  await p.click('#ec-reveal-map');
  await sleep(250);
  const tm = await routeOf(pk.silent.key), tmFog = await p.evaluate(() => window.ZedDebug.fog);
  want('"Show the true map" shows the route, equal to the walk', tmFog.trueMap && tm.shown && tm.bad.length === 0);
  await p.click('#ec-reveal-map');
  await sleep(250);
  want('pressing it again empties it', (await box()).none);
  // true-map mode, a route chip focused: F empties the route and focus lands on #cp-name
  await p.click('#ec-reveal-map');
  await sleep(250);
  const fFocus = await p.evaluate(() => { const b = document.querySelector('#cp-route button.chain-link'); if (b) b.focus(); return !!b && document.activeElement === b; });
  await p.keyboard.press('f');
  await sleep(250);
  const ff = await p.evaluate(() => {
    const R = window.__route, x = document.activeElement;
    return { none: R.none(R.box()), focus: !x || x === document.body ? 'BODY' : x.id || x.className, fog: window.ZedDebug.fog };
  });
  want(`F from a focused chip in true-map mode: no route, focus ${ff.focus}`, fFocus && ff.none && ff.focus === 'cp-name' && ff.fog.active && !ff.fog.trueMap);
  leaks.push(await routeLeakScan(p, pk.silent.key, 'after F'));
  // closing the panel while the true map shows its route empties the list
  await p.click('#ec-reveal-map');
  await sleep(250);
  const before = await box();
  await p.evaluate(() => document.getElementById('cp-close').click());
  const closed = await p.evaluate(() => ({ html: document.getElementById('cp-route').innerHTML, hidden: document.getElementById('cp-route-box').hidden, open: !document.getElementById('country').hidden }));
  want('a panel closed with its route shown keeps no route', before.shown && !closed.open && closed.html === '' && closed.hidden);
  const failed = parts.filter((x) => !x[1]).map((x) => x[0]);
  check(N12, pk.fog && failed.length === 0 && noErrors(p),
    `demo day ${pk.day}: silent ${pk.silent.name} (${pk.silent.steps} steps), announced ${pk.ann.name} (${pk.ann.steps} steps); ` +
      (failed.length ? 'failed: ' + failed.slice(0, 4).join('; ') : `${parts.length} steps passed`) + errNote(p));
  // U7-13 on the scans made while the country was still silent (it may announce by the end)
  const scans = leaks.filter((x) => x.silent);
  const bad = scans.flatMap((x) => [
    ...(x.shows ? [] : [`${x.where}: the panel shows "${x.panel}"`]), ...(x.steps ? [`${x.where}: ${x.steps} .chain-step`] : []),
    ...(x.chip ? [`${x.where}: chip text "${x.chip}"`] : []), ...x.hits.map((h) => `${x.where}: ${h}`)]);
  const later = leaks.filter((x) => !x.silent).map((x) => x.where);
  check(N13, scans.length >= 2 && scans.every((x) => x.earlier.length >= 1) && bad.length === 0,
    `${pk.silent.name}, earlier steps ${(scans[0] || leaks[0]).earlier.join(' > ')}: ${scans.length} scans (${scans.map((x) => x.where).join(', ')})` +
      `${later.length ? `, not at ${later.join(', ')} (announced by then)` : ''}; ` +
      (bad.length ? bad.slice(0, 4).join('; ') : `clean; exemptions: none (its own name blanked; ${scans.reduce((a, x) => a + x.regional, 0)} [data-regional] text nodes skipped)`));
  await p.close();
}

// ---------------------------------------------------------------- package 5: paired futures (SPEC §7.7)
// The v6 page: build({root, outFile}) on a scratch copy of what the build reads (src/* and the scores file), outside the
// repository, with tools/baseline-v6/sim.js as src/sim.js and the ZDATA built from the repository's data (its hash
// checked against tools/baseline-v6/zdata.json's). The page's other sources are the candidate's, so a pair differs
// only in its engine.
async function buildV6Page() {
  const { build, REALISM_FILE } = await import(pathToFileURL(path.join(ROOT, 'build.mjs')).href);
  const { buildZData, zdataHash } = await import(pathToFileURL(path.join(ROOT, 'tools', 'zdata.mjs')).href);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-smoke-v6-'));
  try {
    await mkdir(path.join(dir, 'src'), { recursive: true });
    for (const f of ['index.html', 'styles.css', 'official.js', 'app.js']) await copyFile(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
    await copyFile(path.join(ROOT, 'tools', 'baseline-v6', 'sim.js'), path.join(dir, 'src', 'sim.js'));
    try {
      await mkdir(path.dirname(path.join(dir, REALISM_FILE)), { recursive: true });
      await copyFile(path.join(ROOT, REALISM_FILE), path.join(dir, REALISM_FILE));
    } catch (e) { /* no scores file: both pages then carry none */ }
    const zdata = await buildZData({ root: ROOT, quiet: true });
    const want = zdataHash(JSON.parse(await readFile(path.join(ROOT, 'tools', 'baseline-v6', 'zdata.json'), 'utf8')));
    if (zdataHash(zdata) !== want) throw new Error(`the ZDATA hash ${zdataHash(zdata).slice(0, 8)}… is not tools/baseline-v6's ${want.slice(0, 8)}…`);
    const outFile = path.join(dir, 'dist', 'index.html');
    await build({ root: dir, outFile, zdata, quiet: true });
    return { dir, url: pathToFileURL(path.join(dir, 'dist', 'preview.html')).href };
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    throw e;
  }
}

// A page given on the command line: a URL, a built page, or the dist directory holding preview.html.
async function pageUrl(p) {
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(p)) return p;
  const abs = path.resolve(p);
  const st = await stat(abs);
  return pathToFileURL(st.isDirectory() ? path.join(abs, 'preview.html') : abs).href;
}

// U4-8's steps on a fresh page: the demo paused at day 60, then a Lurker run from Brazil (seed 5, 5 bitten) and its
// futures run twice. Each batch is timed inside the page, from the click to the result line; each future's result is
// read from ZedDebug.oddsResults.
async function futuresPage(browser, url, label) {
  const page = await openPage(browser, label, { view: VIEW.desktop, url });
  try {
    await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(60); });
    await page.evaluate(() => {
      window.location.hash = window.ZSim.encode({ patientZero: '076', seed: 5, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.lurker.params) });
    });
    const ready = await waitFor(page, () => window.ZSim.strainOf(window.ZedDebug.sim.params) === 'lurker' && window.ZedDebug.sim.day === 0, null, 10000);
    await page.evaluate(() => window.ZedDebug.pause());
    const button = await page.evaluate(() => document.getElementById('odds-run').textContent);
    const out = { label, ready, button, ms: [], wall: [], results: [], errors: [] };
    for (let k = 0; k < 2; k++) {
      await page.evaluate(() => {
        const btn = document.getElementById('odds-run'), txt = document.getElementById('odds-text');
        txt.textContent = '';
        const T = (window.__oddsT = { click: null, done: null });
        btn.addEventListener('click', () => { T.click = performance.now(); }, { once: true, capture: true });
        const mo = new MutationObserver(() => {
          if (T.done == null && /^In \d+ futures/.test(txt.textContent)) { T.done = performance.now(); mo.disconnect(); }
        });
        mo.observe(txt, { childList: true, characterData: true, subtree: true });
      });
      const t0 = Date.now();
      await page.click('#odds-run');
      const ok = await waitFor(page, () => window.__oddsT && window.__oddsT.done != null, null, 60000);
      out.wall.push(Date.now() - t0);
      const T = await page.evaluate(() => window.__oddsT);
      out.ms.push(ok && T.click != null ? T.done - T.click : NaN);
      out.results.push(await page.evaluate(() => window.ZedDebug.oddsResults));
    }
    out.errors = page._log.errors.slice();
    return out;
  } finally {
    await page.close();
  }
}

const sameResults = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, k) => {
  const y = b[k];
  return x && y && x.outcome === y.outcome && Object.is(x.humansLeftFrac, y.humansLeftFrac);
});
const median = (a) => {
  const s = a.filter((x) => Number.isFinite(x)).sort((x, y) => x - y), n = s.length;
  return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN;
};

async function futuresMain() {
  const N = opt.futures;
  const load = () => os.loadavg().map((x) => x.toFixed(2)).join(' ');
  console.log(`paired futures: ${N} pair${N === 1 ? '' : 's'}, ${2 * N} fresh pages, one at a time; load average at start ${load()}`);
  let v6 = null;
  const baseUrl = opt.compareWith ? await pageUrl(opt.compareWith) : (v6 = await buildV6Page()).url;
  console.log(`candidate page: ${opt.url}\nv6 page:        ${baseUrl}${v6 ? ' (built here from tools/baseline-v6/sim.js)' : ''}`);
  const browser = await puppeteer.launch({
    executablePath: opt.chrome,
    headless: opt.headless,
    args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
  });
  const pairs = [], problems = [];
  try {
    for (let k = 0; k < N; k++) {
      const candFirst = k % 2 === 0;
      const order = candFirst ? [['candidate', opt.url], ['v6', baseUrl]] : [['v6', baseUrl], ['candidate', opt.url]];
      const got = {};
      for (const [who, url] of order) got[who] = await futuresPage(browser, url, `${who} ${k + 1}`);
      const c = got.candidate, b = got.v6;
      const pair = { k: k + 1, candFirst, c, b, ratio: [c.ms[0] / b.ms[0], c.ms[1] / b.ms[1]],
        identical: sameResults(c.results[0], b.results[0]) && sameResults(c.results[1], b.results[1]) };
      for (const p of [c, b]) {
        if (!p.ready || p.button !== 'Run 10 futures') problems.push(`${p.label}: not ready for 10 futures ("${p.button}")`);
        if (!p.ms.every((x) => Number.isFinite(x))) problems.push(`${p.label}: a batch did not finish`);
        if (!sameResults(p.results[0], p.results[1]) || !p.results[0] || p.results[0].length !== 10) problems.push(`${p.label}: the two batches differ, or a batch is not 10 futures`);
        if (p.errors.length) problems.push(`${p.label}: ${p.errors.slice(0, 2).join(' | ')}`);
      }
      if (opt.compare && !pair.identical) problems.push(`pair ${k + 1}: the futures' results differ between the candidate and the v6 page`);
      pairs.push(pair);
      const f = (x) => (Number.isFinite(x) ? Math.round(x).toLocaleString('en-US') : 'n/a');
      console.log(`pair ${String(k + 1).padStart(2)} (${candFirst ? 'candidate first' : 'v6 first'}): candidate ${f(c.ms[0])} / ${f(c.ms[1])} ms, ` +
        `v6 ${f(b.ms[0])} / ${f(b.ms[1])} ms; ratio first ${pair.ratio[0].toFixed(3)}, second ${pair.ratio[1].toFixed(3)}; ` +
        `results ${pair.identical ? 'identical' : 'DIFFERENT'}`);
    }
  } finally {
    await browser.close();
    if (v6) await rm(v6.dir, { recursive: true, force: true });
  }
  const col = (who, i) => pairs.map((p) => p[who].ms[i]);
  const rng = (a) => `${Math.round(Math.min(...a)).toLocaleString('en-US')}–${Math.round(Math.max(...a)).toLocaleString('en-US')}`;
  const r1 = median(pairs.map((p) => p.ratio[0])), r2 = median(pairs.map((p) => p.ratio[1]));
  const c1 = col('c', 0), c2 = col('c', 1), b1 = col('b', 0), b2 = col('b', 1);
  console.log(`\nfirst click:  candidate median ${Math.round(median(c1))} ms [${rng(c1)}], v6 median ${Math.round(median(b1))} ms [${rng(b1)}]; median paired ratio ${r1.toFixed(3)}`);
  console.log(`second batch: candidate median ${Math.round(median(c2))} ms [${rng(c2)}], v6 median ${Math.round(median(b2))} ms [${rng(b2)}]; median paired ratio ${r2.toFixed(3)}`);
  const met = (ok) => (ok ? 'met' : 'NOT met');
  console.log('SPEC Appendix A18, for information (acceptance is decided on counting sessions, §7.7):');
  console.log(`  floor: median paired ratio ≤ 0.85, first click ${r1.toFixed(3)} ${met(r1 <= 0.85)}, second batch ${r2.toFixed(3)} ${met(r2 <= 0.85)}`);
  console.log(`  floor: slowest candidate page < 4,000 ms first click (${Math.round(Math.max(...c1))}) ${met(Math.max(...c1) < 4000)}, < 2,400 ms second batch (${Math.round(Math.max(...c2))}) ${met(Math.max(...c2) < 2400)}`);
  console.log(`  goal:  first click ≤ 3,000 ms (median ${Math.round(median(c1))}) ${met(median(c1) <= 3000)}, second batch ≤ 2,000 ms (median ${Math.round(median(c2))}) ${met(median(c2) <= 2000)}, ratios ≤ 0.70 ${met(r1 <= 0.7 && r2 <= 0.7)}`);
  console.log(`results: ${pairs.filter((p) => p.identical).length} of ${pairs.length} pairs identical${opt.compare ? ' (checked: --compare)' : ' (not checked without --compare)'}`);
  console.log(`load average at end ${load()}`);
  if (problems.length) console.log(`\nFAILED: ${problems.join('; ')}`);
  process.exit(problems.length ? 1 : 0);
}

// ---------------------------------------------------------------- main
async function main() {
  if (opt.shots) await mkdir(opt.shots, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: opt.chrome,
    headless: opt.headless,
    args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
  });
  try {
    if (opt.fogOnly) { await fogMain(browser); return; }
    // Desktop light: demo, fonts, overflow, screenshots, interactions, end card.
    const desk = await openPage(browser, 'desktop', { view: VIEW.desktop });
    await demoChecks(desk);
    await fontChecks(desk);
    await noOverflow(desk, 'desktop');
    await countChecks(desk, 'desktop');
    await dotsInPlate(desk, 'desktop');
    await desk.evaluate(() => window.ZedDebug.pause());
    await sleep(900);   // let the throttled leaderboard render and its FLIP moves finish
    await shot(desk, 'desktop-light', true);
    await attempt('tooltip on hover', async () => {
      const pt = await countryPoint(desk, '076');
      await desk.mouse.move(pt.x, pt.y);
      const ok = await waitFor(desk, () => !document.getElementById('tooltip').hidden && !!document.querySelector('#tooltip .tt-name'));
      check('tooltip on hover shows name and sparkline', ok && await desk.evaluate(() => !!document.querySelector('#tooltip svg.tt-spark')));
      await shot(desk, 'desktop-tooltip');
      await desk.mouse.move(5, 5);
    });
    await desk.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
    await sleep(400);
    const darkBg = await desk.evaluate(() => getComputedStyle(document.body).backgroundColor);
    check('[desktop] system dark theme applies', darkBg === 'rgb(10, 16, 20)', darkBg);
    await shot(desk, 'desktop-dark', true);
    await desk.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
    await sleep(200);
    await desk.evaluate(() => window.ZedDebug.pause());
    await attempt('[desktop] U-2 dots', () => dotChecks(desk, 'desktop'));
    await attempt('[desktop] U-2 humans mode', async () => {
      await desk.click('#btn-metric');
      const h = await desk.evaluate(() => [...document.querySelectorAll('#map circle.point')].filter((c) => /\bhum-[0-5]\b/.test(c.getAttribute('class'))).length);
      await desk.click('#btn-metric');
      check('[desktop] U-2: in the humans map mode, dots carry a hum-* class', h === 27, `${h} of 27`);
    });
    await attempt('[desktop] U-5 guide', () => guideChecks(desk, 'desktop'));
    await desk.evaluate(() => window.ZedDebug.play());
    await interactionChecks(desk);
    await endcardChecks(desk, 'desktop');
    await articleChecks(desk, 'desktop');
    await attempt('[desktop] U-3 leaderboard', () => boardChecks(desk, 'desktop'));
    await attempt('[desktop] U-3 end card counts', async () => {
      const e = await desk.evaluate(() => {
        const s = window.ZedDebug.sim.outcome.summary, row = [...document.querySelectorAll('#ec-stats > div')].find((d) => d.querySelector('dt').textContent === 'Countries fallen');
        return { row: row ? row.querySelector('dd').textContent : '', s: [s.countriesFallenRule, s.ruleCount, s.countriesFallen] };
      });
      check('[desktop] U-3: the end card counts the mapped countries and the small ones apart',
        e.row === `${e.s[0]} of the ${e.s[1]} on the map, and ${e.s[2] - e.s[0]} of 27 small countries`, e.row);
    });
    await desk.evaluate(() => window.scrollTo(0, 0));
    await shot(desk, 'endcard-desktop');
    await attempt('[desktop] Replay restores the full timeline domain', async () => {
      await desk.click('#ec-replay');
      await sleep(200);
      const r = await desk.evaluate(() => ({ xMax: window.ZedDebug.timelineMax, day: window.ZedDebug.sim.day, out: !!window.ZedDebug.sim.outcome }));
      check('[desktop] Replay restores the full timeline domain', !r.out && r.xMax === 365, `day ${r.day}, domain 0-${r.xMax}`);
      await desk.evaluate(() => window.ZedDebug.pause());
    });
    reportLog(desk);
    await desk.close();

    // U-2 at a 1,000 px window: the dots and the pointer rule, and the dots inside the plate.
    const k1 = await openPage(browser, 'desktop-1000', { view: { width: 1000, height: 800, deviceScaleFactor: 1 } });
    await k1.evaluate(() => window.ZedDebug.pause());
    await sleep(300);
    await dotsInPlate(k1, 'desktop-1000');
    await attempt('[desktop-1000] U-2 dots', () => dotChecks(k1, 'desktop-1000'));
    reportLog(k1);
    await k1.close();

    // U4-2 at 1,280 px (a map plate under 1,000 px wide): every continent chip still shows the split countries' dots.
    const k2 = await openPage(browser, 'desktop-1280', { view: { width: 1280, height: 800, deviceScaleFactor: 1 } });
    await k2.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(60); });
    await sleep(300);
    await attempt('[desktop-1280] U4-2 dots', () => regionDotChecks(k2, 'desktop-1280'));
    reportLog(k2);
    await k2.close();

    // Package 4 (U4-2 … U4-8) on the demo at day 60, at 1,440 px.
    const rg = await openPage(browser, 'regions', { view: VIEW.desktop });
    await rg.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(60); });
    await sleep(300);
    await attempt('[regions] U4-2 dots', () => regionDotChecks(rg, 'regions'));
    await attempt('[regions] U4-3 pointer', () => regionPointerChecks(rg, 'regions'));
    await attempt('[regions] U4-4 list', () => regionListChecks(rg, 'regions'));
    await attempt('[regions] U4-7 wording', () => wordingChecks(rg, 'regions'));
    await attempt('[regions] U4-5 guide', () => guideRegionChecks(rg, 'regions'));
    await attempt('[regions] U4-4 setup and Z3', () => regionSetupChecks(rg, 'regions'));
    await attempt('[regions] U4-8 odds', () => oddsRegionChecks(rg, 'regions'));
    await attempt('[regions] items 3 and 4: hub start and arcs', () => hubAndArcChecks(rg, 'regions'));
    reportLog(rg);
    await rg.close();

    // U-4: Denying and sea crossings on a scenario code.
    const sc = await openPage(browser, 'scenario', { view: VIEW.desktop });
    await attempt('[scenario] U-4', () => scenarioChecks(sc));
    reportLog(sc);
    await sc.close();

    // Tablet.
    const tab = await openPage(browser, 'tablet', { view: VIEW.tablet });
    await sleep(800);
    await noOverflow(tab, 'tablet');
    await tab.evaluate(() => window.ZedDebug.pause());
    await sleep(900);   // let the throttled leaderboard render and its FLIP moves finish
    await shot(tab, 'tablet-light', true);
    await attempt('[tablet] end card below the fold: pill points to it', async () => {
      await tab.evaluate(() => { document.activeElement && document.activeElement.blur(); window.ZedDebug.runToEnd(); });
      await sleep(300);
      const p = await tab.evaluate(() => {
        const pill = document.getElementById('final-pill'), r = pill.getBoundingClientRect(), ec = document.getElementById('endcard').getBoundingClientRect();
        return { pill: !pill.hidden && r.top >= 0 && r.bottom <= innerHeight, ecTop: Math.round(ec.top), vh: innerHeight, focus: document.activeElement && document.activeElement.id };
      });
      check('[tablet] end card below the fold: pill visible and focused', p.pill && p.ecTop > p.vh - 100 && p.focus === 'final-pill',
        `card top ${p.ecTop} of ${p.vh}, pill ${p.pill}, focus ${p.focus}`);
      await tab.keyboard.press('Enter');
      const seen = await waitFor(tab, () => { const r = document.getElementById('endcard').getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight - 100; }, null, 3000);
      const f = await focusOf(tab);
      check('[tablet] pill scrolls to the end card and focuses its title', seen && f === 'ec-title', f);
      await shot(tab, 'endcard-tablet');
    });
    // Realism package 2 on the demo's end card: survivors in hiding in the tile, the end card, a fallen country's
    // panel and the timeline (a dotted overlay inside the humans band), and the new dispatches.
    await attempt('[tablet] demo end: survivors in hiding', async () => {
      // The fallen mapped country with the most people in hiding at the end (Nigeria at the end of demo 184).
      const fk = await tab.evaluate(() => {
        const s = window.ZedDebug.sim, w = s.world, st = s.state;
        let best = null;
        for (let i = 0; i < w.n; i++) {
          if (!w.inhabited[i] || (w.point && w.point[i]) || st.status[i] !== window.ZSim.STATUS.FALLEN) continue;
          if (!best || st.R[i] > st.R[best.i]) best = { i, key: w.countries[i].key, name: w.countries[i].name };
        }
        return best;
      });
      await tab.click('#country-search', { clickCount: 3 });
      await tab.type('#country-search', fk.name);
      await tab.keyboard.press('Enter');
      await waitFor(tab, (n) => document.getElementById('cp-name').textContent === n, fk.name);
      await sleep(300);
      const r = await tab.evaluate((fkey) => {
        const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
        const txt = (id) => document.getElementById(id).textContent.replace(/\s+/g, ' ').trim();
        const ends = (el) => {
          const p = ((el && el.getAttribute('d')) || '').match(/-?\d+(?:\.\d+)?,-?\d+(?:\.\d+)?/g) || [];
          const n = p.length / 2, at = (k) => p[k].split(',').map(Number);
          return n >= 1 ? { top: at(n - 1), bot: at(n) } : null;
        };
        const svg = document.getElementById('timeline-svg');
        const hid = svg.querySelector('.area-hidden'), hum = svg.querySelector('.area-humans');
        const lab = [...svg.querySelectorAll('.band-label')].find((t) => t.textContent === 'In hiding');
        const s = window.ZedDebug.sim, st = s.state.status[s.world.indexOf(fkey)];
        return {
          fallen: st === window.ZSim.STATUS.FALLEN,
          row: vis(document.getElementById('cp-hidden-row')) ? txt('cp-hidden-row') : '',
          why: txt('cp-why-text'),
          meters: vis(document.getElementById('cp-behaviour')) ? txt('cp-behaviour') : '',
          tile: txt('ts-humans'),
          card: [...document.querySelectorAll('#ec-stats > div')].map((d) => d.textContent).find((t) => /^In hiding/.test(t)) || '',
          feed: [...document.querySelectorAll('#feed .dispatch-text')].map((x) => x.textContent).filter((t) => /survivors hold out in hiding/i.test(t)),
          hid: ends(hid), hum: ends(hum), fill: hid ? getComputedStyle(hid).fill : '', label: vis(lab),
        };
      }, fk.key);
      check(`[tablet] demo end: a fallen country's panel shows "In hiding", its why-text and fear meter (${fk.name})`,
        r.fallen && /^In hiding ?[\d.]+[KMB]? · [\d.]+%$/.test(r.row) && /people hides?\.( |$)/.test(r.why) && /^Fear/.test(r.meters),
        `${r.row} | ${r.why.slice(-70)} | ${r.meters}`);
      const inside = !!(r.hid && r.hum) && Math.abs(r.hid.top[0] - r.hum.top[0]) < 0.05 && Math.abs(r.hid.top[1] - r.hum.top[1]) < 0.05 &&
        r.hid.bot[1] - r.hid.top[1] >= 2 && r.hid.bot[1] <= r.hum.bot[1] + 0.05;
      check('[tablet] demo end: the timeline draws .area-hidden inside the humans area, labelled "In hiding"',
        inside && /hidden-pattern/.test(r.fill) && r.label, JSON.stringify({ hid: r.hid, hum: r.hum, fill: r.fill, label: r.label }));
      check('[tablet] demo end: hiders in the Humans tile, the end card and the dispatches',
        /in hiding$/.test(r.tile) && /^In hiding\d/.test(r.card) && r.feed.length >= 1, `${r.tile} | ${r.card} | ${r.feed[0] || 'no hideout dispatch'}`);
      // The end card's "still hold out in N countries" counts the people of the standing countries only; the world
      // total also holds the survivors hiding in fallen countries.
      const ec = await tab.evaluate(() => {
        const s = window.ZedDebug.sim, st = s.state, w = s.world, F = window.ZSim.STATUS.FALLEN;
        let stand = 0, fallenH = 0, standN = 0, standMap = 0;
        for (let i = 0; i < w.n; i++) {
          if (!w.inhabited[i]) continue;
          const h = st.S[i] + st.E1[i] + st.E2[i] + (st.R ? st.R[i] : 0);
          if (st.status[i] === F) fallenH += h; else { stand += h; standN++; if (!(w.point && w.point[i])) standMap++; }
        }
        const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
        return { sub: document.getElementById('ec-sub').textContent, want: `${cap(window.ZSim.fmtPop(stand))} people still hold out in ${standN} countries${standN > standMap ? ` (${standMap} of them on the map).` : '.'}`,
          total: window.ZSim.fmtPop(s.outcome.summary.humansLeft), fallenH };
      });
      check('[tablet] demo end: "still hold out in N countries" counts the standing countries\' people, not the hiders in fallen ones',
        ec.sub.includes(ec.want) && ec.fallenH > 1e6, `"${ec.sub}" (want "${ec.want}"; world ${ec.total}, ${Math.round(ec.fallenH / 1e6)}M in fallen countries)`);
      // While scrubbing, the why-text's head count of hiders is the view day's, like the "In hiding" row. The view day is
      // fall day + 5, or the day before the run's end when that is sooner: a past day on which the country has fallen,
      // so the country is the one with the most hiders among those that fell before the run's last day.
      const fs = await tab.evaluate(() => {
        const s = window.ZedDebug.sim, w = s.world, st = s.state;
        let best = null;
        for (let i = 0; i < w.n; i++) {
          if (!w.inhabited[i] || (w.point && w.point[i]) || st.status[i] !== window.ZSim.STATUS.FALLEN || !(st.fallDay[i] < s.day - 1)) continue;
          if (!best || st.R[i] > st.R[best.i]) best = { i, key: w.countries[i].key, name: w.countries[i].name };
        }
        return best;
      });
      if (fs && fs.key !== fk.key) {
        await tab.click('#country-search', { clickCount: 3 });
        await tab.type('#country-search', fs.name);
        await tab.keyboard.press('Enter');
        await waitFor(tab, (n) => document.getElementById('cp-name').textContent === n, fs.name);
        await sleep(300);
      }
      const sc = await tab.evaluate((fkey) => {
        const s = window.ZedDebug.sim, i = s.world.indexOf(fkey), fd = s.state.fallDay[i], day = Math.min(fd + 5, s.day - 1);
        window.ZedDebug.view(day);
        const row = document.getElementById('cp-hidden').textContent, why = document.getElementById('cp-why-text').textContent;
        const R = s.dayView(day).R[i];
        window.ZedDebug.view(s.day);
        return { row, why, want: `${window.ZSim.fmtPop(R)} people hide.`, day, fd, name: s.world.countries[i].name };
      }, (fs || fk).key);
      check('[tablet] scrubbing a fallen country: the why-text\'s hiders match the "In hiding" row of the view day',
        !!fs && sc.day > sc.fd && sc.why.toLowerCase().includes(sc.want.toLowerCase()) && /\(Rates as of day \d+\.\)$/.test(sc.why),
        `${sc.name}, fell day ${sc.fd}, day ${sc.day}: row ${sc.row} | ${sc.why.slice(-70)}`);
      // Same-day fear dispatches fold into one line, as other dispatches below priority 60 do.
      const g = await tab.evaluate(() => {
        const by = new Map();
        for (const e of window.ZedDebug.sim.events) if (e.type === 'fear') by.set(e.day, (by.get(e.day) || 0) + 1);
        const day = [...by].sort((a, b) => b[1] - a[1])[0][0];
        window.ZedDebug.view(day);
        const lines = [...document.querySelectorAll('#feed .is-group .dispatch-text')].map((x) => x.textContent).filter((t) => /^Streets empty in \d+ countries: /.test(t));
        window.ZedDebug.view(window.ZedDebug.sim.day);
        return { day, n: by.get(day), lines };
      });
      check('[tablet] same-day fear dispatches fold into "Streets empty in N countries"', g.lines.length >= 1, `day ${g.day} (${g.n}): ${g.lines[0] || 'none'}`);
      await sleep(600);   // the leaderboard's FLIP moves after returning to live
      await shot(tab, 'tablet-hiding', true);
    });
    reportLog(tab);
    await tab.close();

    // Phone light + dark.
    const ph = await openPage(browser, 'phone', { view: VIEW.phone });
    await sleep(800);
    await noOverflow(ph, 'phone');
    await dotsInPlate(ph, 'phone');
    await ph.evaluate(() => window.ZedDebug.pause());
    await sleep(900);   // let the throttled leaderboard render and its FLIP moves finish
    await shot(ph, 'phone-light');
    await shot(ph, 'phone-light-full', true);
    await attempt('[phone] tap country -> bottom sheet', async () => {
      await clickCountry(ph, '076');
      const ok = await waitFor(ph, () => !document.getElementById('country').hidden);
      const pos = await ph.evaluate(() => getComputedStyle(document.getElementById('country')).position);
      check('[phone] tap country -> bottom sheet', ok && pos === 'fixed', pos);
      await sleep(400);
      await shot(ph, 'phone-sheet');
      await noOverflow(ph, 'phone sheet');
      await ph.click('#cp-close');
    });
    await attempt('[phone] Tab stays inside the country sheet', async () => {
      await ph.evaluate(() => document.querySelector('#board-list button').focus());
      await ph.keyboard.press('Enter');
      await waitFor(ph, () => document.activeElement && document.activeElement.id === 'cp-close');
      const out = [];
      for (let k = 0; k < 10; k++) {
        await ph.keyboard.press('Tab');
        if (!(await ph.evaluate(() => document.getElementById('country').contains(document.activeElement)))) out.push(await focusOf(ph));
      }
      check('[phone] Tab stays inside the country sheet', out.length === 0, out.length ? 'escaped to ' + out.join(', ') : '10 tabs inside');
      await ph.keyboard.press('Escape');
      const f = await focusOf(ph);
      check('[phone] Esc on the sheet returns focus to the board row', f === 'board-row', f);
    });
    await endcardChecks(ph, 'phone');
    await articleChecks(ph, 'phone');
    await sleep(400);
    await shot(ph, 'endcard-phone');
    await attempt('[phone] end card comes back after a country sheet closes', async () => {
      await ph.evaluate(() => document.querySelector('#board-list button').focus());
      await ph.keyboard.press('Enter');
      await sleep(200);
      const a = await ph.evaluate(() => ({ ec: !document.getElementById('endcard').hidden, panel: !document.getElementById('country').hidden }));
      await ph.keyboard.press('Escape');
      await sleep(200);
      const b = await ph.evaluate(() => ({ ec: !document.getElementById('endcard').hidden, panel: !document.getElementById('country').hidden }));
      const f = await focusOf(ph);
      check('[phone] end card comes back after a country sheet closes', !a.ec && a.panel && b.ec && !b.panel && f === 'ec-close',
        `with sheet ${JSON.stringify(a)}, after ${JSON.stringify(b)}, focus ${f}`);
    });
    reportLog(ph);
    await ph.close();

    const phd = await openPage(browser, 'phone-dark', { view: VIEW.phone, dark: true });
    await sleep(800);
    await phd.evaluate(() => window.ZedDebug.pause());
    await sleep(900);   // let the throttled leaderboard render and its FLIP moves finish
    await shot(phd, 'phone-dark');
    await shot(phd, 'phone-dark-full', true);
    await attempt('[phone-dark] U-5 guide', () => guideNarrowChecks(phd, 'phone-dark', { stale: true, darkBg: 'rgb(10, 16, 20)' }));
    reportLog(phd);
    await phd.close();

    // PER-6: narrow Android widths: no overflow, and the masthead tools never cover the wordmark or day stamp.
    for (const w of [375, 360, 320]) {
      const np = await openPage(browser, `phone-${w}`, { view: { width: w, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true } });
      await sleep(500);
      await noOverflow(np, `phone-${w}`);
      if (w !== 360) await dotsInPlate(np, `phone-${w}`);
      if (w === 375) {
        await np.evaluate(() => window.ZedDebug.pause());
        await attempt('[phone-375] U4-2 dots', () => regionDotChecks(np, 'phone-375', { phone: true }));
        await attempt('[phone-375] U4-2/3 selected country', () => regionPhoneChecks(np, 'phone-375'));
      }
      if (w === 320) await attempt('[phone-320] U-5 guide', () => guideNarrowChecks(np, 'phone-320'));
      const m = await np.evaluate(() => {
        const R = (s) => document.querySelector(s).getBoundingClientRect();
        const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
        const tools = R('#btn-setup');
        return { wm: over(R('.wordmark'), tools), stamp: over(R('.day-stamp'), tools) };
      });
      check(`[phone-${w}] masthead tools clear of the wordmark and day stamp`, !m.wm && !m.stamp, JSON.stringify(m));
      reportLog(np);
      await np.close();
    }

    // PER-1 / PER-3: one frame() per vsync after 10 s of Lurker at 3x; odds and ghost work leave no long tasks.
    const pf = await openPage(browser, 'perf', { view: VIEW.desktop, instrument: true });
    await attempt('[perf] one frame() per vsync while playing', async () => {
      await pf.evaluate(() => {
        window.location.hash = window.ZSim.encode({ patientZero: '076', seed: 7, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.lurker.params) });
      });
      await waitFor(pf, () => window.ZSim.strainOf(window.ZedDebug.sim.params) === 'lurker');
      await pf.evaluate(() => { window.ZedDebug.setSpeed(3); window.ZedDebug.play(); });
      await sleep(8000);
      await pf.evaluate(() => { window.__frames = 0; window.__vsync = 0; });
      await sleep(2000);
      const r = await pf.evaluate(() => ({ f: window.__frames, v: window.__vsync, day: window.ZedDebug.sim.day }));
      check('[perf] one frame() per vsync while playing (Lurker, 3x, 10 s)', r.v > 30 && r.f / r.v <= 1.05, `${r.f} frame() calls / ${r.v} vsyncs by day ${r.day}`);
      await pf.evaluate(() => { window.__long = []; });
      await pf.click('#odds-run');
      const ok = await waitFor(pf, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
      const lt = await pf.evaluate(() => window.__long.slice());
      check('[perf] 10 futures while playing: done, no long tasks from the batch', ok && lt.filter((x) => x > 50).length <= 2, `long tasks [${lt.join(', ')}]`);
      const h = await pf.evaluate(async () => {
        Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
        document.dispatchEvent(new Event('visibilitychange'));
        const d0 = window.ZedDebug.sim.day;
        window.__frames = 0;
        await new Promise((res) => setTimeout(res, 800));
        return { calls: window.__frames, days: window.ZedDebug.sim.day - d0 };
      });
      check('[perf] hidden tab: playback stops', h.calls === 0 && h.days === 0, JSON.stringify(h));
    });
    reportLog(pf);
    await pf.close();

    // PER-5: a CDN script that fails to load leaves one notice with Reload, not a page of dead controls.
    const bf = await openPage(browser, 'boot-fail', { view: VIEW.desktop, block: 'cdnjs.cloudflare.com' });
    await sleep(300);
    const bfs = await bf.evaluate(() => {
      const vis = [...document.querySelectorAll('button, input, select, a[href], [tabindex]')].filter((e) => e.getClientRects().length > 0);
      const box = document.getElementById('boot-fail');
      return { failed: document.body.classList.contains('boot-failed'), alert: !!box && box.getAttribute('role') === 'alert', controls: vis.map((e) => e.textContent.trim() || e.id) };
    });
    check('[boot-fail] blocked d3: alert notice with only a Reload button', bfs.failed && bfs.alert && bfs.controls.length === 1 && bfs.controls[0] === 'Reload',
      JSON.stringify(bfs.controls));
    await shot(bf, 'boot-fail');
    await bf.close();

    // Scenario code in the hash: loads paused at day 0 (no demo); this one is contained.
    // Shambler, Iceland, seed 8: contained on day 80 with the realism-package-2 engine (seed 5 stopped being contained
    // with package 2, seed 9 with the cleared-status hysteresis change; re-pick with a headless scan if it moves again).
    // It is a Z1 code (13 digits, before the cordons lever): it still loads, and the app writes it back as Z2.
    const CODE = 'Z1-ISL-8-7556225324512', CODE2 = 'Z2-ISL-8-75562253245102';
    const hp = await openPage(browser, 'hash', { view: VIEW.desktop, hash: '#' + CODE });
    await sleep(600);
    const h = await hp.evaluate(() => {
      const sim = window.ZedDebug.sim, ev = sim.events.find((e) => e.type === 'outbreak');
      return { day: sim.day, seed: sim.seed, pz: ev && ev.key, strain: window.ZSim.strainOf(sim.params),
        demo: document.body.classList.contains('is-demo'), playing: document.body.classList.contains('is-playing'),
        code: document.getElementById('code-input').value };
    });
    check('[hash] Z1 scenario code loads paused at day 0, not the demo (written back as Z2)',
      h.day === 0 && h.seed === 8 && h.pz === '352' && h.strain === 'shambler' && !h.demo && !h.playing && h.code === CODE2,
      `day ${h.day}, seed ${h.seed}, pz ${h.pz}, ${h.strain}, demo ${h.demo}, playing ${h.playing}, code ${h.code}`);
    await endcardChecks(hp, 'hash');
    const ct = await hp.evaluate(() => [document.getElementById('ec-title').textContent, document.getElementById('ec-sub').textContent]);
    check('[hash] contained end card text', /^Contained\. Day \d+\.$/.test(ct[0]) && /countries hit|never left Iceland/.test(ct[1]), ct.join(' / '));
    await hp.evaluate(() => window.scrollTo(0, 0));
    await shot(hp, 'endcard-contained');
    // A Z2 code (14 digits) in the hash loads too: the same scenario with nationwide cordons.
    await attempt('[hash] Z2 scenario code loads, with its cordons level', async () => {
      await hp.evaluate(() => { window.location.hash = 'Z2-ISL-8-75562253245122'; });
      const ok = await waitFor(hp, () => window.ZedDebug.sim.params.cordons === 2 && window.ZedDebug.sim.day === 0, null, 5000);
      const z = await hp.evaluate(() => ({ seed: window.ZedDebug.sim.seed, cordons: window.ZedDebug.sim.params.cordons, slider: document.getElementById('o-cordons').textContent,
        code: document.getElementById('code-input').value, playing: document.body.classList.contains('is-playing') }));
      check('[hash] Z2 scenario code loads, with its cordons level', ok && z.seed === 8 && z.slider === 'Nationwide' && z.code === 'Z2-ISL-8-75562253245122' && !z.playing,
        JSON.stringify(z));
    });
    reportLog(hp);
    await hp.close();

    // Reduced motion: demo paused on startDay with Play focused.
    const rm = await openPage(browser, 'reduced-motion', { view: VIEW.desktop, reduced: true });
    await sleep(1500);
    const r = await rm.evaluate(() => ({
      day: window.ZedDebug.sim.day, start: window.ZSim.DEMO.startDay,
      playing: document.body.classList.contains('is-playing'),
      focus: document.activeElement && document.activeElement.id,
    }));
    check('[reduced-motion] demo paused on startDay, no autoplay', r.day === r.start && !r.playing, `day ${r.day}, playing ${r.playing}`);
    check('[reduced-motion] Play is focused', r.focus === 'btn-play', r.focus);
    await shot(rm, 'reduced-motion');
    // Zombie flights (realism package 1) on the demo's paused first frame, which is deterministic (seed 184, package 9
    // engine): airport crews contain the run's first zombie flight (the United States, day 14); zombies walk off flights
    // from São Paulo into the United States, Russia and Cyprus (16), South Africa, Iran, Latvia and the United Kingdom (17),
    // and Norway, Peru and Ireland (18). Each landing is one dispatch: the arrival hosts the zombie-flight notice and the
    // detection it caused; on day 16 Russia's and Cyprus's are high-priority, the United States' plain. The grouped line
    // is checked on a later day of the same run.
    await attempt('[reduced-motion] zombie flights', async () => {
      const z = await rm.evaluate(() => {
        const items = [...document.querySelectorAll('#feed > li')];
        const text = (li) => li.querySelector('.dispatch-text').textContent;
        // a country that zombies flew into is named by one line that day, not by the arrival, the notice and the detection
        const keysOf = (li) => new Set([...li.querySelectorAll('[data-key]')].map((b) => b.getAttribute('data-key')));
        const dup = [];
        for (const li of items.filter((x) => x.matches('.is-zflight'))) {
          for (const k of keysOf(li)) {
            const n = items.filter((x) => x._day === li._day && keysOf(x).has(k)).length;
            if (n > 1) dup.push(`day ${li._day} ${k} x${n}`);
          }
        }
        // grouped lines never leave an article at the end of a bare text node (it shares a no-wrap span with its name)
        const orphan = [...document.querySelectorAll('#feed .is-group .dispatch-text')].filter((p) =>
          [...p.childNodes].some((n) => n.nodeType === 3 && /(^|\s)the\s*$/i.test(n.textContent))).map((p) => p.textContent);
        return {
          st: window.ZedDebug.fxStats(),
          hi: items.filter((li) => li.matches('.pri-high.is-zflight')).map(text),
          plain: items.filter((li) => li.matches('.is-zflight:not(.pri-high):not(.is-group)')).map(text),
          zf: items.map(text).filter((t) => /with zombies aboard$/.test(t)),
          dup, orphan,
        };
      });
      check('[reduced-motion] zombie-flight arcs drawn still, ending in their marks', z.st.still[1] >= 1 && z.st.arrivedAsZombies >= 1, JSON.stringify(z.st));
      check('[reduced-motion] the first day of zombie-flight landings gives one dispatch per landing with its flight: a high-priority one and a plain one',
        z.hi.includes('Russia confirms its first cases as zombies walk off a flight from São Paulo (GRU)') &&
        z.plain.includes('The United States confirms its first cases as zombies walk off a flight from São Paulo (GRU)'),
        `high: ${z.hi.join(' | ')}; plain: ${z.plain.join(' | ')}`);
      check('[reduced-motion] one dispatch per landing: no country named twice on a day, no separate zombie-flight line',
        z.dup.length === 0 && z.zf.length === 0, `duplicates ${z.dup.join(', ') || 'none'}; separate ${z.zf.join(' | ') || 'none'}`);
      check('[reduced-motion] grouped dispatches keep "the" with its country name', z.orphan.length === 0, z.orphan.join(' | ') || 'none');
      const pt = await countryPoint(rm, '826');
      await rm.mouse.move(pt.x, pt.y);
      await waitFor(rm, () => !document.getElementById('tooltip').hidden);
      const tt = await rm.evaluate(() => document.getElementById('tooltip').textContent);
      await rm.mouse.move(5, 5);
      check('[reduced-motion] tooltip first case: "flight GRU→LHR · arrived as zombies"', /Day 17, flight GRU→LHR · arrived as zombies/.test(tt), tt.replace(/\s+/g, ' ').slice(0, 120));
      await rm.focus('#country-search');
      await rm.keyboard.type('United Kingdom');
      await rm.keyboard.press('Enter');
      await waitFor(rm, () => !document.getElementById('country').hidden);
      const org = await rm.evaluate(() => document.getElementById('cp-origin').textContent);
      check('[reduced-motion] panel origin: "flight GRU→LHR · arrived as zombies"', /^Infected via Brazil · flight GRU→LHR · arrived as zombies · Day 17$/.test(org), org);
      // Later zombie-flight landings on one day fold into a group ("Zombies fly into N more countries: …").
      const g = await rm.evaluate(() => {
        const D = window.ZedDebug, sim = D.sim;
        D.runTo(40);
        const by = new Map();
        for (const e of sim.events) {
          if (e.type !== 'zombieFlight' || !e.data || (+e.data.zombies || 0) - (+e.data.contained || 0) < 0.5) continue;
          const arr = sim.events.find((a) => a.type === 'arrival' && a.key === e.key && a.day === e.day && a.data && a.data.via === 'air');
          if (arr && arr.pri < 60) by.set(e.day, (by.get(e.day) || 0) + 1);
        }
        const day = [...by].filter(([, n]) => n >= 2).map(([d]) => d)[0];
        if (day == null) return { day: null };
        D.view(day);
        const lines = [...document.querySelectorAll('#feed .is-group.is-zflight .dispatch-text')].map((x) => x.textContent);
        D.view(sim.day);
        return { day, lines };
      });
      check('[reduced-motion] later zombie-flight landings on one day fold into a group', g.day != null && g.lines.some((t) => /^Zombies fly into \d+ more countries: /.test(t)),
        `day ${g.day}: ${(g.lines || []).join(' | ') || 'no grouped line'}`);
    });
    reportLog(rm);
    await rm.close();

    // A Sprinter run mid-way: bitten passengers turn in flight, so arcs carry zombies (hollow-square heads). From the
    // United Kingdom, seed 1: on day 26 sixteen flights land zombies (Z1-USA-2 now starts in the cold Northeast, whose
    // airports close on day 14).
    const sp = await openPage(browser, 'sprinter', { view: VIEW.desktop, hash: '#Z2-GBR-1-I02130A2045102' });
    await attempt('[sprinter] zombie-flight arcs', async () => {
      await sp.evaluate(() => { window.ZedDebug.runTo(25); window.ZedDebug.setSpeed(1); });
      await sp.evaluate(() => document.activeElement && document.activeElement.blur());
      await sp.keyboard.press('.');
      const st = await sp.evaluate(() => window.ZedDebug.fxStats());
      check('[sprinter] flights with zombies aboard get their own arcs', st.kinds[1] >= 1 && st.kinds[1] >= st.kinds[0], JSON.stringify(st));
      await sleep(700);
      await shot(sp, 'sprinter-zombie-flights');
    });
    reportLog(sp);
    await sp.close();

    // Package 7: the route from patient zero (U7-3 … U7-11), on pages of its own.
    await routeMain(browser);
    await p8Main(browser);
    await p9Main(browser);

    // Package 6: fog of war (U6-1 … U6-10), last and in a browser context of its own.
    await fogMain(browser);
  } finally {
    await browser.close();
    const fails = results.filter((x) => !x.ok);
    if (opt.fogOnly) console.log(`\n${results.length - fails.length}/${results.length} checks passed${fails.length ? '; FAILED: ' + fails.map((f) => f.name).join('; ') : ''}`);
    if (opt.fogOnly) process.exit(fails.length ? 1 : 0);
  }

  const fails = results.filter((x) => !x.ok);
  console.log(`\n${results.length - fails.length}/${results.length} checks passed${fails.length ? '; FAILED: ' + fails.map((f) => f.name).join('; ') : ''}`);
  process.exit(fails.length ? 1 : 0);
}

// The timeline's domain and the ghost lines' last days, once they have settled (package 8). A ghost projection runs in
// slices and can finish after runToEnd; it then eases the domain to fit the ghost (checkDomain(true), 400 ms), so a read
// 300 ms after the end could land mid-ease ("domain 0-364.55"). Both are read in one evaluate; settled: the key
// "{xMax}|{ends}" unchanged for 500 ms (compared by value, as each read returns a fresh array), read every 50 ms, for at
// most 3 s.
async function settledTimeline(page) {
  const read = () => page.evaluate(() => ({ xMax: window.ZedDebug.timelineMax, ends: window.ZedDebug.ghostEnds }));
  const key = (x) => `${x.xMax}|${x.ends.join(',')}`;
  const t0 = Date.now();
  let last = await read(), since = Date.now();
  while (Date.now() - since < 500 && Date.now() - t0 < 3000) {
    await sleep(50);
    const x = await read();
    if (key(x) !== key(last)) { last = x; since = Date.now(); }
  }
  return last;
}

// ---- Package 8 (SPEC §7.6): U8-1, U8-2, U8-3
// The fog panel's as-of line (U8-1), end-card chips on tablets (U8-2) and the end card a new run empties (U8-3). Fog on
// in a browser context of their own (zed.fog never reaches another page); U8-2's fog-off sizes on a page of the main
// browser, as U7-6's. Each U8 is one check; their pages add no reportLog checks, and their console and page errors fail
// their U8 check instead. Every pick is asserted found.
const ASOF_RE = /^(As of day \d+ \(report of day \d+\)|No data since day \d+ · last report day \d+)$/;   // U6-4's as-of line
// Opens the panel of the most populous country announced by the view day (the engine's state), neither patient zero
// nor a point (U7-11's fog half). Returns its key, or null.
async function selectReporting(page) {
  return page.evaluate(() => {
    const D = window.ZedDebug, w = D.world, st = D.sim.state, d = D.viewDay, ev = D.sim.events.find((x) => x.type === 'outbreak');
    const pz = ev ? w.indexOf(ev.key) : -1;
    let best = -1;
    for (let i = 0; i < w.n; i++) {
      if (!w.inhabited[i] || i === pz || (w.point && w.point[i]) || !(st.announceDay[i] >= 0 && st.announceDay[i] <= d)) continue;
      if (best < 0 || +w.countries[i].pop > +w.countries[best].pop) best = i;
    }
    if (best < 0) return null;
    D.select(w.countries[best].key);
    return w.countries[best].key;
  });
}

// U8-1 (SPEC §5.9): in fog, at 1,024 × 800, 1,440 × 900 and 390 px (ROUTE_CODE at day 60). The picks, from the engine's
// state as leakScan ranks them (inhabited, not a point nor Antarctica; patient zero apart): the most populous reached
// country not yet announced, unreached country and announced country. Patient zero is viewed on the day before its
// announcement (ZedDebug.view). At 1,440 the silent country's tooltip keeps its own "No reported cases".
const p8Picks = (page) => page.evaluate(() => {
  const D = window.ZedDebug, s = D.sim, w = D.world, st = s.state, d = D.viewDay, ev = s.events.find((x) => x.type === 'outbreak');
  const pz = ev ? w.indexOf(ev.key) : -1;
  let silent = -1, unreached = -1, ann = -1;
  for (let i = 0; i < w.n; i++) {
    if (!w.inhabited[i] || (w.point && w.point[i]) || i === w.indexOf('010') || i === pz) continue;
    const reached = st.firstDay[i] >= 0 && st.firstDay[i] <= d, a = st.announceDay[i] >= 0 && st.announceDay[i] <= d;
    const more = (k) => k < 0 || +w.countries[i].pop > +w.countries[k].pop;
    if (reached && !a && more(silent)) silent = i;
    if (!reached && more(unreached)) unreached = i;
    if (a && more(ann)) ann = i;
  }
  const key = (i) => (i >= 0 ? w.countries[i].key : null);
  return { day: d, silent: key(silent), unreached: key(unreached), ann: key(ann), pz: key(pz), pzAnn: pz >= 0 ? st.announceDay[pz] : -1 };
});
// Opens a country's panel and reads its name, as-of line (text, shown) and origin line.
const p8Panel = (page, key) => page.evaluate((k) => {
  window.ZedDebug.select(k);
  const $ = (id) => document.getElementById(id), a = $('cp-asof');
  return { name: $('cp-name').textContent, asof: a.textContent, shown: !a.closest('[hidden]') && a.getClientRects().length > 0, origin: $('cp-origin').textContent };
}, key);
async function p8AsofChecks(ctx) {
  const rows = [], bad = [];
  let errs = '', clean = true;
  for (const [W, view] of [[1024, { width: 1024, height: 800, deviceScaleFactor: 1 }], [1440, { width: 1440, height: 900, deviceScaleFactor: 1 }], [390, VIEW.phone]]) {
    const p = await openPage(ctx, `p8-asof-${W}`, { view, fog: true, hash: '#' + ROUTE_CODE });
    const loaded = await routeLoad(p, ROUTE_CODE);
    await p.evaluate(() => window.ZedDebug.runTo(60));
    await sleep(300);
    const k = await p8Picks(p), f = await p.evaluate(() => window.ZedDebug.fog.active);
    if (!loaded || !f) bad.push(`${W}: ${loaded ? '' : 'the code did not load; '}fog ${f ? 'on' : 'off'}`);
    const r = { W };
    for (const x of ['silent', 'unreached', 'ann']) {
      if (!k[x]) { bad.push(`${W}: no ${x} country on day ${k.day}`); continue; }
      r[x] = await p8Panel(p, k[x]);
    }
    for (const x of ['silent', 'unreached']) {
      if (r[x] && !(r[x].asof === '' && r[x].origin === 'No reported cases')) bad.push(`${W}: ${x} ${r[x].name}: as of "${r[x].asof}", origin "${r[x].origin}"`);
    }
    if (r.ann && !(r.ann.shown && ASOF_RE.test(r.ann.asof) && r.ann.origin.startsWith('First reported on day'))) {
      bad.push(`${W}: announced ${r.ann.name}: as of "${r.ann.asof}"${r.ann.shown ? '' : ' (not shown)'}, origin "${r.ann.origin}"`);
    }
    if (W === 1440 && k.silent) {
      await p.evaluate(() => window.scrollTo(0, 0));
      const pt = await p.evaluate((key) => window.ZedDebug.mapXY(key), k.silent);
      if (pt) {
        await p.mouse.move(pt.x, pt.y);
        await waitFor(p, () => !document.getElementById('tooltip').hidden, null, 1500);
        r.tip = await p.evaluate(() => (document.getElementById('tooltip').hidden ? '' : document.getElementById('tooltip').innerText));
        await p.mouse.move(5, 5);
      }
      if (!(r.tip && r.tip.includes('No reported cases'))) bad.push(`1440: ${r.silent ? r.silent.name : k.silent}'s tooltip: "${(r.tip || 'none').replace(/\s+/g, ' ').slice(0, 100)}"`);
    }
    // patient zero on the day before its announcement, then back to the live day
    if (!k.pz || !(k.pzAnn >= 1 && k.pzAnn <= k.day)) bad.push(`${W}: patient zero ${k.pz} announced on day ${k.pzAnn}: no earlier day to view`);
    else {
      const vd = await p.evaluate((d) => window.ZedDebug.view(d), k.pzAnn - 1);
      r.pz = Object.assign({ day: vd }, await p8Panel(p, k.pz));
      await p.evaluate(() => window.ZedDebug.view(window.ZedDebug.sim.day));
      if (!(vd === k.pzAnn - 1 && r.pz.asof === '' && r.pz.origin === 'Patient zero began here. No reported cases yet.')) {
        bad.push(`${W}: patient zero ${r.pz.name} on day ${vd}: as of "${r.pz.asof}", origin "${r.pz.origin}"`);
      }
    }
    rows.push(r);
    if (!noErrors(p)) { clean = false; errs += errNote(p); }
    await p.close();
  }
  const r0 = rows[0] || {}, nm = (x) => (x ? x.name : 'none');
  check('[p8-fog] U8-1: in fog a country with no report shows an empty #cp-asof and "No reported cases" in #cp-origin, not repeated in #cp-asof, as do an unreached country and patient zero before its announcement ("Patient zero began here. No reported cases yet."); an announced country keeps its as-of line; at 1,024, 1,440 and 390 px; at 1,440 the silent country\'s tooltip still reads "No reported cases"',
    rows.length === 3 && bad.length === 0 && clean,
    (bad.slice(0, 4).join('; ') || `silent ${nm(r0.silent)}, unreached ${nm(r0.unreached)}, patient zero ${nm(r0.pz)} on day ${r0.pz ? r0.pz.day : '?'}: as-of lines empty; ` +
      `${nm(r0.ann)}: "${r0.ann ? r0.ann.asof : ''}"; tooltip at 1,440: ${(rows[1] && rows[1].tip) ? 'No reported cases' : 'none'}`) + errs);
}

// U8-2 (SPEC §5.6): end-card chips on tablets (ROUTE_CODE at its end). A chip's state after a click: the panel, the
// card, its focus, and the chip, the panel's head (#cp-name) and the panel against the window.
const p8ChipState = (page, key) => page.evaluate((k) => {
  const b = [...document.querySelectorAll('#ec-chain button.chain-link')].find((x) => x.getAttribute('data-key') === k);
  const H = innerHeight, W = innerWidth, $ = (id) => document.getElementById(id);
  const box = (el) => {
    const r = el.getBoundingClientRect();
    return { t: Math.round(r.top), b: Math.round(r.bottom), bottom: r.bottom, in: r.height > 0 && r.top >= -0.5 && r.bottom <= H + 0.5 && r.left >= -0.5 && r.right <= W + 0.5 };
  };
  return { name: $('cp-name').textContent, open: !$('country').hidden, card: !$('endcard').hidden, focus: !!b && document.activeElement === b,
    chip: b ? box(b) : null, head: box($('cp-name')), panel: box($('country')), H, desktop: matchMedia('(min-width: 1100px)').matches };
}, key);
// One click on the nth chip (1-based), the panel closed first: 'click' (page.click from the window's top, as U7-6),
// 'mouse' (page.mouse.click at the chip's centre, the chip 10 px above the window's bottom) or 'enter' (Enter on the
// chip, focused there). Waits for the scroll to settle.
async function p8ChipClick(page, n, key, how) {
  await page.evaluate(() => { if (!document.getElementById('country').hidden) document.getElementById('cp-close').click(); window.scrollTo(0, 0); });
  await sleep(200);
  const sel = `#ec-chain > li:nth-child(${n}) button.chain-link`;
  if (how === 'click') await page.click(sel);
  else {
    const at = await page.evaluate((s) => {
      const b = document.querySelector(s);
      window.scrollBy(0, b.getBoundingClientRect().bottom - (innerHeight - 10));
      if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
      const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }, sel);
    await sleep(150);
    if (how === 'mouse') await page.mouse.click(at.x, at.y);
    else {
      await page.evaluate((s) => { const b = document.querySelector(s); try { b.focus({ preventScroll: true }); } catch (e) { b.focus(); } }, sel);
      await page.keyboard.press('Enter');
    }
  }
  await settleScroll(page);
  return p8ChipState(page, key);
}
const p8Chain = (page) => page.evaluate(() => {
  const D = window.ZedDebug, w = D.world;
  return ((D.sim.outcome && D.sim.outcome.summary.chain) || []).map((c) => ({ key: c.key, name: w.countries[w.indexOf(c.key)].name }));
});
// Runs a size's clicks and returns what failed. want: { head, panelBottom, desktop } (head: #cp-name wholly in the window).
async function p8ChipRows(page, ch, W, H, which, hows, want, tag) {
  const fails = [], seen = [];
  await page.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await sleep(500);
  const j = which === 'last' ? ch.length - 1 : Math.floor((ch.length - 1) / 2);
  for (const how of hows) {
    const c = await p8ChipClick(page, j + 1, ch[j].key, how);
    const at = `${W}x${H}${tag} ${how}`;
    seen.push(`${at}: chip ${c.chip ? `${c.chip.t}-${c.chip.b}` : 'none'}, #cp-name ${c.head.t}-${c.head.b}`);
    if (!(c.open && c.name === ch[j].name)) fails.push(`${at}: the panel shows "${c.name}", not ${ch[j].name}`);
    if (!c.card) fails.push(`${at}: the end card closed`);
    if (!c.focus) fails.push(`${at}: the chip lost focus`);
    if (!(c.chip && c.chip.in)) fails.push(`${at}: the chip is outside the window (${c.chip ? `${c.chip.t}-${c.chip.b}` : 'none'} of ${c.H})`);
    if (want.head && !c.head.in) fails.push(`${at}: #cp-name is not wholly in the window (${c.head.t}-${c.head.b} of ${c.H})`);
    if (want.panelBottom && !(c.panel.bottom <= c.H + 0.5)) fails.push(`${at}: the panel's bottom is below the window (${c.panel.b} of ${c.H})`);
    if (want.desktop != null && c.desktop !== want.desktop) fails.push(`${at}: ${c.desktop ? 'desktop' : 'not desktop'}`);
  }
  return { fails, seen };
}
async function p8ChipChecks(browser, ctx) {
  const fails = [], seen = [];
  let errs = '', clean = true, chainNote = '';
  // fog off (the main browser, as U7-6): two clicks a size; at 1,024 × 600 also under reduced motion and by Enter
  const p = await openPage(browser, 'p8-chips', { view: { width: 1024, height: 768, deviceScaleFactor: 1 }, hash: '#' + ROUTE_CODE });
  try {
    const loaded = await routeLoad(p, ROUTE_CODE);
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const ch = await p8Chain(p), fog = await p.evaluate(() => window.ZedDebug.fog.active);
    chainNote = `chain of ${ch.length}`;
    if (!loaded || fog || ch.length < 3) fails.push(`fog off: ${loaded ? '' : 'the code did not load; '}fog ${fog ? 'on' : 'off'}, a chain of ${ch.length} steps`);
    else {
      const both = ['click', 'mouse'];
      const sizes = [[1024, 600, 'middle', both, {}], [900, 600, 'middle', both, {}], [700, 600, 'middle', both, {}], [844, 390, 'middle', both, {}],
        [1024, 700, 'last', both, {}], [1024, 768, 'middle', both, { panelBottom: true }], [1100, 600, 'middle', both, { desktop: true }]];
      for (const [W, H, which, hows, extra] of sizes) {
        const r = await p8ChipRows(p, ch, W, H, which, hows, Object.assign({ head: true, desktop: W >= 1100 }, extra), '');
        fails.push(...r.fails); seen.push(...r.seen);
      }
      await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      const rr = await p8ChipRows(p, ch, 1024, 600, 'middle', both, { head: true, desktop: false }, ' reduced');
      fails.push(...rr.fails); seen.push(...rr.seen);
      await p.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'no-preference' }]);
      const re = await p8ChipRows(p, ch, 1024, 600, 'middle', ['enter'], { head: true, desktop: false }, '');
      fails.push(...re.fails); seen.push(...re.seen);
    }
  } finally {
    if (!noErrors(p)) { clean = false; errs += errNote(p); }
    await p.close();
  }
  // fog on (U8-1's context), by mouse on the middle chip: #cp-name in the window too at 1,024 × 768 and 1,024 × 600, not
  // at 844 × 390 (the panel's head lands below the window there: plan D2)
  const q = await openPage(ctx, 'p8-chips-fog', { view: { width: 1024, height: 768, deviceScaleFactor: 1 }, fog: true, hash: '#' + ROUTE_CODE });
  try {
    const loaded = await routeLoad(q, ROUTE_CODE);
    await q.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const ch = await p8Chain(q), fog = await q.evaluate(() => window.ZedDebug.fog.active);
    if (!loaded || !fog || ch.length < 3) fails.push(`fog on: ${loaded ? '' : 'the code did not load; '}fog ${fog ? 'on' : 'off'}, a chain of ${ch.length} steps`);
    else {
      for (const [W, H, head] of [[1024, 768, true], [1024, 600, true], [844, 390, false]]) {
        const r = await p8ChipRows(q, ch, W, H, 'middle', ['click', 'mouse'], { head, desktop: false }, ' fog');
        fails.push(...r.fails); seen.push(...r.seen);
      }
    }
  } finally {
    if (!noErrors(q)) { clean = false; errs += errNote(q); }
    await q.close();
  }
  check('[p8-tablet] U8-2: on tablets a click on an end-card chip keeps the chip in the window with focus, the card shown and its country\'s panel open, #cp-name in the window too (fog off at 1,024 × 600, 900 × 600, 700 × 600, 844 × 390, 1,024 × 700\'s last chip, 1,024 × 768 with the panel\'s bottom, 1,100 × 600 on desktop\'s branch; at 1,024 × 600 under reduced motion and by Enter; in fog at 1,024 × 768 and 1,024 × 600, the chip alone at 844 × 390)',
    fails.length === 0 && clean, (fails.slice(0, 4).join('; ') || `${chainNote}; ${seen.join('; ')}`) + errs);
}

// U8-3 (SPEC §5.6): a new run empties the hidden end card (fog on, U8-1's context; a fresh 1,440 × 900 ROUTE_CODE page).
const p8Card = (page) => page.evaluate(() => {
  const $ = (id) => document.getElementById(id);
  return { hidden: $('endcard').hidden, texts: ['ec-kicker', 'ec-title', 'ec-sub', 'ec-chain-title'].map((id) => $(id).textContent),
    nodes: ['ec-stats', 'ec-chain', 'ec-reveal-list'].map((id) => $(id).childNodes.length), links: document.querySelectorAll('#endcard .chain-link').length,
    reveal: $('ec-reveal').hidden, pressed: $('ec-reveal-map').getAttribute('aria-pressed'),
    chain: $('ec-chain').innerHTML, stats: $('ec-stats').innerHTML, items: $('ec-reveal-list').children.length,
    resp: $('resp-result').textContent, respHidden: $('resp-result').hidden };
});
const p8Empty = (x) => x.hidden && x.texts.every((t) => t === '') && x.nodes.every((k) => k === 0) && x.links === 0 && x.reveal && x.pressed === 'false';
const p8EmptyNote = (x) => `card ${x.hidden ? 'hidden' : 'shown'}, texts [${x.texts.map((t) => JSON.stringify(t.slice(0, 30))).join(', ')}], nodes [${x.nodes}], ${x.links} links, ` +
  `reveal ${x.reveal ? 'hidden' : 'shown'}, aria-pressed ${x.pressed}`;
async function p8EndcardChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p8-endcard', { view: { width: 1440, height: 900, deviceScaleFactor: 1 }, fog: true, hash: '#' + ROUTE_CODE });
  try {
    const loaded = await routeLoad(p, ROUTE_CODE);
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const a = await p8Card(p), fog = await p.evaluate(() => window.ZedDebug.fog.active);
    if (!loaded || !fog || a.hidden || !a.chain || !a.stats || a.items === 0) bad.push(`first end: ${loaded ? '' : 'the code did not load; '}fog ${fog ? 'on' : 'off'}, card ${a.hidden ? 'hidden' : 'shown'}, ${a.items} reveal items`);
    await p.click('#ec-reveal-map');
    await sleep(200);
    const pressed = await p.evaluate(() => document.getElementById('ec-reveal-map').getAttribute('aria-pressed'));
    if (pressed !== 'true') bad.push(`"Show the true map": aria-pressed ${pressed}`);
    await p.click('#ec-replay');
    await sleep(300);
    const r = await p8Card(p);
    if (!p8Empty(r)) bad.push(`after Replay: ${p8EmptyNote(r)}`);
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const b = await p8Card(p);
    if (!(!b.hidden && b.chain === a.chain && b.stats === a.stats && b.items > 0 && b.texts.every((t, k) => t === a.texts[k]))) {
      bad.push(`the replay's end: card ${b.hidden ? 'hidden' : 'shown'}, chain ${b.chain === a.chain ? 'equal' : 'differs'}, stats ${b.stats === a.stats ? 'equal' : 'differs'}, ` +
        `texts ${b.texts.every((t, k) => t === a.texts[k]) ? 'equal' : 'differ'}, ${b.items} reveal items`);
    }
    await p.click('#ec-new');
    await sleep(300);
    const n = await p8Card(p);
    if (!p8Empty(n)) bad.push(`after New seed: ${p8EmptyNote(n)}`);
    // #resp-result (plan D5): a response change on day 20 of the new seed's run (Ground flights in patient zero's
    // panel), its projection's sentence shown at the end; Replay empties it.
    const pz = await p.evaluate(() => {
      const D = window.ZedDebug, ev = D.sim.events.find((x) => x.type === 'outbreak');
      D.pause(); D.runTo(20);
      if (ev) D.select(ev.key);
      return ev ? ev.key : null;
    });
    if (!pz) bad.push('the new run has no patient zero');
    else {
      await p.click('#cp-air');
      const proj = await waitFor(p, () => window.ZedDebug.ghostEnds.length > 0, null, 15000);
      await p.evaluate(() => window.ZedDebug.runToEnd());
      await sleep(300);
      const e = await p8Card(p);
      if (!(proj && e.resp !== '' && !e.respHidden)) bad.push(`the response result at the new run's end: ${proj ? '' : 'no projection; '}"${e.resp.slice(0, 60)}"${e.respHidden ? ' (hidden)' : ''}`);
      // the new seed's end card is whole again (no empty field)
      if (!(!e.hidden && e.texts.every((t) => t !== '') && e.nodes.every((k) => k > 0) && !e.reveal)) bad.push(`the new seed's end: ${p8EmptyNote(e)}`);
      note = `result "${e.resp.slice(0, 50)}…"`;
      await p.click('#ec-replay');
      await sleep(300);
      const f = await p8Card(p);
      if (!(f.resp === '' && f.respHidden)) bad.push(`after Replay #resp-result reads "${f.resp.slice(0, 60)}"${f.respHidden ? ' (hidden)' : ''}`);
      if (!p8Empty(f)) bad.push(`after the second Replay: ${p8EmptyNote(f)}`);
    }
    note = `chain ${a.chain.length} chars, stats ${a.stats.length} chars, ${a.items} reveal items; emptied after Replay and New seed; ${note}`;
  } finally {
    await p.close();
  }
  check('[p8-endcard] U8-3: in fog, after Replay and after New seed the hidden end card is empty (kicker, title, subtitle, chain heading, stats, chain and reveal list; no .chain-link; the reveal hidden and not pressed); the replay\'s end card shows the first run\'s chain and stats again; Replay empties #resp-result',
    bad.length === 0 && noErrors(p), (bad.slice(0, 4).join('; ') || note) + errNote(p));
}

// U8-1 … U8-3, after the route checks and before the fog checks.
async function p8Main(browser) {
  const ctx = await browser.createBrowserContext();
  try {
    await attempt('[p8-fog] U8-1 the as-of line', () => p8AsofChecks(ctx));
    await attempt('[p8-tablet] U8-2 end-card chips on tablets', () => p8ChipChecks(browser, ctx));
    await attempt('[p8-endcard] U8-3 the emptied end card', () => p8EndcardChecks(ctx));
  } finally {
    await ctx.close();
  }
}

// ---- Package 9 (SPEC §7.6): U9-1, U9-2
// U9-1 (plan §8, D8a): #cp-basis names the report martial law was ordered on, the `basis` of the country's latest
// `lockdown` event by the viewed day: with fog off "Martial law declared on day {d}, ordered on its own count of {n} active cases
// as of day {asOf} (report of day {pub})." ({n} by ZSim.fmtCount; "under 1" below 0.5); in fog the words alone. P9_CODE
// run to its end, fog on, in a browser context of its own; fog switched by ZedDebug.setFog. The picks, from the engine's
// events (inhabited, not a point nor Antarctica, the most populous): a country ordered, one ordered twice and a reached
// country never ordered (on the frozen engine: India on day 394, Japan on days 411 and 677, Russia). U9-2: the guide's new and changed lines (the ladder, Cleared, "What a
// government knows", the fog sub-section, section 9), values from ZSim.CONSTANTS; the guide's realism section is never
// read. Each U9 is one check; its pages add no reportLog checks, and their console and page errors fail it instead.
const P9_FOG = 'Martial law was ordered on the government\'s own count.';
const P9_CODE = 'Z2-GBR-1-75562253245102';   // a Shambler from the United Kingdom, seed 1: 730 days, 149 countries ordered, 8 twice
const p9Line = (page, key, day) => page.evaluate((k, dd) => {
  const D = window.ZedDebug;
  D.view(dd == null ? D.sim.day : dd);
  D.select(k);
  const $ = (id) => document.getElementById(id), el = $('cp-basis'), c = $('country');
  const r = el ? el.getBoundingClientRect() : null, cr = c.getBoundingClientRect();
  return { name: $('cp-name').textContent, day: D.viewDay, fog: D.fog.active, text: el ? el.textContent : null,
    shown: !!el && !el.closest('[hidden]') && el.getClientRects().length > 0, inPanel: !!r && r.left >= cr.left - 0.5 && r.right <= cr.right + 0.5,
    sw: document.documentElement.scrollWidth, iw: innerWidth, panel: c.textContent };
}, key, day);
async function p9BasisChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p9-basis', { view: VIEW.desktop, fog: true, hash: '#' + P9_CODE });
  try {
    const loaded = await routeLoad(p, P9_CODE);
    await p.evaluate(() => window.ZedDebug.runToEnd());
    await sleep(300);
    const k = await p.evaluate(() => {
      const D = window.ZedDebug, s = D.sim, w = D.world, st = s.state, d = D.viewDay;
      const ok = (i) => i >= 0 && w.inhabited[i] && !(w.point && w.point[i]) && w.countries[i].key !== '010';
      const want = (e) => {
        const b = e.data.basis, n = b.active < 0.5 ? 'under 1' : window.ZSim.fmtCount(b.active);
        return `Martial law declared on day ${e.day}, ordered on its own count of ${n} active case${/^(1|under 1)$/.test(n) ? '' : 's'} as of day ${b.asOf} (report of day ${b.pub}).`;
      };
      const ords = new Map();
      for (const e of s.events) {
        if (e.day > d || e.type !== 'lockdown' || !e.data || !e.data.basis) continue;
        const i = w.indexOf(e.key);
        if (ok(i)) ords.set(i, (ords.get(i) || []).concat([{ day: e.day, want: want(e), b: e.data.basis }]));
      }
      const pop = (i) => +w.countries[i].pop, more = (i, j) => j < 0 || pop(i) > pop(j);
      let a = -1, two = -1, none = -1;
      for (const [i, o] of ords) { if (more(i, a)) a = i; if (o.length >= 2 && more(i, two)) two = i; }
      for (let i = 0; i < w.n; i++) if (ok(i) && !ords.has(i) && st.firstDay[i] >= 0 && st.firstDay[i] <= d && more(i, none)) none = i;
      const key = (i) => (i >= 0 ? w.countries[i].key : null);
      // every basis is a report made before its order: pub <= the order's day, asOf <= pub
      const order = [...ords.values()].flat().every((o) => o.b.pub >= 0 && o.b.pub <= o.day && o.b.asOf <= o.b.pub && o.b.active > 0);
      return { d, n: ords.size, order, a: key(a), aOrd: a >= 0 ? ords.get(a) : [], two: key(two), twoOrd: two >= 0 ? ords.get(two) : [], none: key(none) };
    });
    const f0 = await p.evaluate(() => window.ZedDebug.fog.active);
    if (!loaded || !f0) bad.push(`${loaded ? '' : 'the code did not load; '}fog ${f0 ? 'on' : 'off'}`);
    if (!k.a || !k.two || !k.none) bad.push(`picks: ordered ${k.a}, twice ${k.two}, never ordered ${k.none} (${k.n} countries ordered by day ${k.d})`);
    if (!k.order) bad.push('a basis is not a report made before its order');
    const fogOk = (r, who) => {
      if (!(r.fog && r.shown && r.text === P9_FOG && !/\d/.test(r.text) && !r.panel.includes('ordered on its own count of'))) bad.push(`fog, ${who} ${r.name}: "${r.text}"${r.shown ? '' : ' (not shown)'}`);
    };
    const offOk = (r, want, who) => {
      if (!(!r.fog && r.shown && r.inPanel && r.text === want)) bad.push(`fog off, ${who} ${r.name} day ${r.day}: "${r.text}"${r.shown ? '' : ' (not shown)'}${r.inPanel ? '' : ' (outside the panel)'}, want "${want}"`);
    };
    const hidOk = (r, who) => { if (r.shown || r.text !== '') bad.push(`${r.fog ? 'fog' : 'fog off'}, ${who} ${r.name} day ${r.day}: "${r.text}" shown`); };
    if (k.a && k.two && k.none) {
      const A = k.aOrd, last = A[A.length - 1];
      // fog on: the words alone; a country never ordered shows nothing
      fogOk(await p9Line(p, k.a), 'ordered');
      hidOk(await p9Line(p, k.none), 'never ordered');
      // fog off: the event's basis on the order's day and after; nothing the day before
      await p.evaluate(() => window.ZedDebug.setFog(false));
      offOk(await p9Line(p, k.a), last.want, 'ordered');
      offOk(await p9Line(p, k.a, A[0].day), A[0].want, 'ordered');
      if (A[0].day >= 1) hidOk(await p9Line(p, k.a, A[0].day - 1), 'ordered');
      hidOk(await p9Line(p, k.none), 'never ordered');
      const T = k.twoOrd;
      offOk(await p9Line(p, k.two, T[1].day - 1), T[0].want, 'ordered twice');
      offOk(await p9Line(p, k.two, T[1].day), T[1].want, 'ordered twice');
      // a tablet and a phone width: shown inside the panel, no sideways overflow
      for (const [W, H] of [[1024, 768], [390, 844]]) {
        await p.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
        await sleep(400);
        const r = await p9Line(p, k.a);
        offOk(r, last.want, `${W} px, ordered`);
        if (r.sw > r.iw) bad.push(`${W} px: scrollWidth ${r.sw} > ${r.iw}`);
      }
      await p.setViewport(VIEW.desktop);
      await sleep(300);
      // back to fog: the words alone again
      await p.evaluate(() => window.ZedDebug.setFog(true));
      fogOk(await p9Line(p, k.a), 'ordered, fog back on');
      note = `${k.n} countries ordered by day ${k.d}; ${k.a}: "${last.want}"; ordered twice: ${k.two} (days ${k.twoOrd.map((o) => o.day).join(', ')}); never ordered: ${k.none}`;
    }
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p9-basis] U9-1: the panel names the report martial law was ordered on: with fog off its day, the count\'s active cases, data day and report day, equal to the lockdown event\'s basis (also on a tablet and a phone, and for a country ordered twice); in fog the words alone, with no figure; nothing before the order or for a country never ordered',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}
async function p9GuideChecks(ctx) {
  const p = await openPage(ctx, 'p9-guide', { view: VIEW.desktop, fog: false });
  let g = null;
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p.click('#btn-guide');
    await sleep(300);
    // read by selector: the rules (#g-rules, its fog sub-section #g-official) and section 9 (#g-unreal) only
    g = await p.evaluate(() => {
      const K = window.ZSim.CONSTANTS, n = (t) => t.replace(/\s+/g, ' ').trim(), inv = Math.round(1 / K.LOCK_Z).toLocaleString('en-US');
      const lis = (sel) => [...document.querySelectorAll(sel)].map((li) => ({ t: n(li.textContent), gv: [...li.querySelectorAll('.gv')].map((x) => `${x.getAttribute('data-src')}:${x.getAttribute('data-fmt')}=${x.textContent}`) }));
      const ladder = lis('#g-rules .g-ladder > li'), rules = lis('#g-rules .g-rule:not(#g-official) .g-list > li'), off = lis('#g-official .g-list > li'), unreal = lis('#g-unreal li');
      const lock = ladder.find((x) => x.t.includes('Declared once')), clr = ladder.find((x) => x.t.includes('days with no infection'));
      const hid = rules.findIndex((x) => x.t.startsWith('What cannot be hidden.')), knows = rules.findIndex((x) => x.t.startsWith('What a government knows.'));
      const want = {
        lock: `Declared once the government's own count of active cases passes one in ${inv} people, after 1–5 days.`,
        clr: `After ${K.CLEAR_DAYS} days with no infection. A government that knows its outbreak also waits for a report covering those days that shows none.`,
        knows: 'What a government knows. From the day it notices, a government counts its outbreak the way it would report it (weekly, days behind, only the share of cases its health system finds), and orders martial law on that count. A government covering up counts too; only the world sees nothing.',
        off: 'The figures shown start at the announcement, so a government that covered up acted on more than the fog view shows.',
        unreal: 'Governments order martial law on their own under-counted figures; every other choice follows announcements or events. Fog of war changes only what you see.',
      };
      const bad = [];
      if (!lock || !lock.t.includes(want.lock) || !lock.gv.includes(`CONSTANTS.LOCK_Z:inv=${inv}`)) bad.push(`ladder: "${lock ? lock.t : 'none'}"`);
      if (!clr || !clr.t.endsWith(want.clr) || !clr.gv.includes(`CONSTANTS.CLEAR_DAYS:n=${K.CLEAR_DAYS}`)) bad.push(`Cleared: "${clr ? clr.t : 'none'}"`);
      if (!(hid >= 0 && knows === hid + 1 && rules[knows].t === want.knows)) bad.push(`"What a government knows": ${knows < 0 ? 'missing' : `item ${knows} after ${hid}: "${rules[knows].t}"`}`);
      if (!off.some((x) => x.t.startsWith('Nothing before the announcement.') && x.t.includes(want.off)) || off.some((x) => /act on the true state/.test(x.t))) bad.push('the fog sub-section');
      if (!unreal.some((x) => x.t === want.unreal) || unreal.some((x) => /act on the true state/.test(x.t))) bad.push(`section 9: ${unreal.map((x) => x.t).filter((t) => /Governments/.test(t)).join(' | ') || 'no line'}`);
      if (ladder.some((x) => /zombies pass one in/.test(x.t))) bad.push('the old ladder line');
      return { bad, inv, clear: K.CLEAR_DAYS };
    });
    await p.keyboard.press('Escape');
  } finally {
    if (!noErrors(p)) (g = g || { bad: [] }).bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p9-guide] U9-2: the guide\'s package-9 lines: martial law once the government\'s own count of active cases passes one in {1/LOCK_Z} people; Cleared also waits for a report showing none; "What a government knows" after "What cannot be hidden"; the fog sub-section\'s line on cover-ups; section 9\'s new line, the old one gone; values from ZSim.CONSTANTS',
    !!g && g.bad.length === 0, g ? (g.bad.slice(0, 4).join('; ') || `one in ${g.inv} people; ${g.clear} days`) : 'no reading');
}

// U9-1 and U9-2, after U8-1 … U8-3 and before the fog checks.
async function p9Main(browser) {
  const ctx = await browser.createBrowserContext();
  try {
    await attempt('[p9-basis] U9-1 the report martial law was ordered on', () => p9BasisChecks(ctx));
    await attempt('[p9-guide] U9-2 the guide\'s package-9 lines', () => p9GuideChecks(ctx));
  } finally {
    await ctx.close();
  }
}

(opt.futures ? futuresMain() : main()).catch((e) => { console.error('smoke: fatal', e); process.exit(1); });
