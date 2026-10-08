#!/usr/bin/env node
// Zed Atlas smoke test: drives dist/preview.html in headless Chrome.
//
//   node tools/smoke.mjs [--shots DIR] [--no-shots] [--url URL] [--chrome PATH] [--headful]
//
// It builds nothing: run `npm run build` first. It loads the page from file://
// with the real CDN scripts and Google Fonts, checks the demo, layout at three
// widths, reduced motion, an interaction script and the end card, saves
// screenshots, prints one PASS/FAIL line per check and exits non-zero on any FAIL.
// Realism package 3 (SPEC §11.11 U-2 to U-5): small countries' dots, the counts over the
// mapped countries, Denying and sea crossings, and the "How it works" guide.

import puppeteer from 'puppeteer-core';
import { mkdir } from 'node:fs/promises';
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
    else if (a === '-h' || a === '--help') {
      console.log('usage: node tools/smoke.mjs [--shots DIR] [--no-shots] [--url URL] [--chrome PATH] [--headful]');
      process.exit(0);
    } else { console.error('unknown argument: ' + a); process.exit(2); }
  }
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

async function openPage(browser, label, { view = VIEW.desktop, dark = false, reduced = false, hash = '', instrument = false, block = null } = {}) {
  const page = await browser.newPage();
  if (instrument) await page.evaluateOnNewDocument(instrumentRaf);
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
  await page.goto(opt.url + hash, { waitUntil: 'load', timeout: 60000 });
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

  // 11. Odds.
  await attempt('odds: 20 futures', async () => {
    // Before a run: the empty state says what 20 futures are, with the placeholder bar and the button.
    const e = await page.evaluate(() => ({
      fig: document.getElementById('odds-figure').className, num: document.getElementById('odds-num').textContent,
      blurb: document.getElementById('odds-blurb').textContent, bar: document.getElementById('odds-bar').children.length,
      btn: !!document.querySelector('#odds .odds-stage #odds-run'),
    }));
    check('odds: empty state (outlined "20 futures", one sentence, placeholder bar, button)',
      /is-empty/.test(e.fig) && e.num === '20' && /20 times/.test(e.blurb) && e.bar === 0 && e.btn, JSON.stringify(e));
    const t0 = Date.now();
    await page.click('#odds-run');
    const ok = await waitFor(page, () => /^In \d+ futures/.test(document.getElementById('odds-text').textContent), null, 30000);
    const s = await page.evaluate(() => ({ text: document.getElementById('odds-text').textContent, segs: document.querySelectorAll('#odds-bar .seg').length,
      num: document.getElementById('odds-num').textContent, unit: document.getElementById('odds-unit').textContent }));
    check('odds: 20 futures', ok && /^In 20 futures/.test(s.text) && s.segs >= 1 && /^\d+%$/.test(s.num) && /^of futures /.test(s.unit),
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
    ended: document.body.classList.contains('is-ended'),
    playing: document.body.classList.contains('is-playing'),
  }));
  check(`[${label}] runToEnd -> end card`, s.type && e.visible && e.title && e.ended && !e.playing && e.chain >= 1 && e.stats === 5 + (e.hid ? 1 : 0) && e.hidRow === e.hid,
    `${s.type} day ${s.day}: "${e.title}" / "${e.kicker}", chain ${e.chain}, ${e.stats} rows${e.hid ? ' with "In hiding"' : ''}`);
  // The chart closes in on a finished run: the last day sits in the right part of the plot.
  const xMax = await page.evaluate(() => window.ZedDebug.timelineMax);
  const full = s.day > 330 ? 730 : 365;
  check(`[${label}] timeline domain fits the finished run`, xMax >= Math.min(full, s.day + 5) && xMax <= full && (xMax === full || xMax <= Math.max(60, s.day * 1.8 + 10)),
    `day ${s.day}, domain 0-${xMax}`);
  const L = await timelineLabels(page);
  check(`[${label}] timeline end labels: no overlaps, ticks shown, inside the chart`, L.bad.length === 0 && L.n >= 1, L.bad.join('; ') || `${L.n} labels`);
  // The holdout row: never patient zero, and a contained run names the last country to clear instead.
  const r = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#ec-stats > div')].map((d) => [d.querySelector('dt').textContent, d.querySelector('dd').textContent]);
    const sim = window.ZedDebug.sim, pz = sim.outcome.summary.patientZero;
    return { rows, type: sim.outcome.type, pzName: sim.world.countries[sim.world.indexOf(pz)].name };
  });
  const last = r.rows[r.rows.length - 1] || ['', ''];
  const okRow = r.type === 'contained' ? last[0] === 'Last to clear' && /, on day \d+$/.test(last[1])
    : last[0] === 'Toughest holdout' && !last[1].replace(/^The /, '').startsWith(r.pzName + ',');
  check(`[${label}] end card's last row fits the outcome (${r.type})`, okRow, last.join(': '));
}

// Running text names countries with their article ("the Gambia"); links keep the bare name.
async function articleChecks(page, label) {
  const r = await page.evaluate(() => {
    const w = window.ZedDebug.world, bad = [];
    let seen = 0;
    for (const b of document.querySelectorAll('#feed .is-group .dispatch-text button[data-key], #cp-origin button[data-key]')) {
      const c = w.countries[w.indexOf(b.getAttribute('data-key'))];
      if (!c || !c.the) continue;
      seen++;
      const prev = b.previousSibling ? b.previousSibling.textContent : '';
      if (!/(^|\s)[Tt]he $/.test(prev)) bad.push(`${c.name} after "${prev.slice(-12)}"`);
    }
    // Every sentence on the page: a name that takes the article never appears bare. Longer names go
    // first and are blanked once seen ("the Republic of the Congo" inside "the Democratic Republic…").
    const names = w.countries.filter((c) => c.the).map((c) => c.name).sort((a, b) => b.length - a.length);
    const sel = '#headline, #ts-day, #feed .dispatch-text, #ec-sub, #ec-stats dd, #ec-chain-title, #cp-origin, #cp-note, #cp-why-text, #resp-result, #callout, #live, #timeline-svg .ghost-label';
    for (const el of document.querySelectorAll(sel)) {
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

// ---------------------------------------------------------------- realism package 3 (SPEC §11.11)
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
  const W = { inhabitedCount: inh.length, ruleCount: rule, points: inh.length - rule, airEdges: w.airTo.length, airports: ZD.airports.length,
    landPairs: land / 2, linkPairs: link / 2, restrictedPairs: restricted / 2 };
  const ZZ = { seaRoutes: (ZD.sea || []).length, seaFerryMin: Math.min(...vol.ferry), seaFerryMax: Math.max(...vol.ferry), seaBoatMin: Math.min(...vol.boat),
    seaBoatMax: Math.max(...vol.boat), closedBorders: (ZD.closedBorders || []).length, closedMultMin: Math.min(...mult), closedMultMax: Math.max(...mult) };
  const DV = { annTypical: K.ANN_MEAN * (1 - med), annBest: K.ANN_MEAN * (1 - Math.max(...gov)), worldFallsAt: Math.ceil(K.WORLD_FELL_COUNTRIES * rule),
    prepBest: K.PREP_DAYS / (0.2 + Math.max(...gov)), prepTypical: K.PREP_DAYS / (0.2 + med), prepWorst: K.PREP_DAYS / (0.2 + Math.min(...gov)),
    seaExodusMin: K.SEA_BOAT_VOL * K.SEA_EXODUS, kappaLock: K.KAPPA_MAX * K.LOCK_RESP_MULT, sigmaLock: K.SIGMA_MAX * K.LOCK_RESP_MULT };
  const val = (src) => {
    const p = src.split('.');
    if (p[0] === 'CONSTANTS') return K[p[1]];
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
    if (f === 'x') return '×' + num(Math.round(v * 100) / 100);
    if (f === 'inv') return Math.round(1 / v).toLocaleString('en-US');
    if (f === 'int') return Math.round(v).toLocaleString('en-US');
    if (f === 'days') return String(Math.round(v));
    return num(v).replace(/^-(?=\d)/, '\u2212');
  };
  const SRC = /^(CONSTANTS\.\w+|PARAM_META\.\w+\.\w+|PRESETS\.\w+\.params\.\w+|DEFAULT_PARAMS\.\w+|world\.c\.[A-Z]{3}|world\.\w+|zdata\.\w+|derived\.\w+)$/;
  const bad = [];
  const spans = [...document.querySelectorAll('#guide-body .gv')];
  for (const el of spans) {
    const src = el.getAttribute('data-src'), f = el.getAttribute('data-fmt');
    if (!SRC.test(src || '') || !['n', 'pct', 'x', 'inv', 'int', 'days'].includes(f)) { bad.push(`bad source ${src} ${f}`); continue; }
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
    o.open && o.focus === 'guide-title' && !o.playing && o.exp === 'true' && o.modal === 'true' && o.built === 8, JSON.stringify(o));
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

// ---------------------------------------------------------------- main
async function main() {
  if (opt.shots) await mkdir(opt.shots, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: opt.chrome,
    headless: opt.headless,
    args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'],
  });
  try {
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
      await tab.click('#country-search', { clickCount: 3 });
      await tab.type('#country-search', 'Brazil');
      await tab.keyboard.press('Enter');
      await waitFor(tab, () => document.getElementById('cp-name').textContent === 'Brazil');
      await sleep(300);
      const r = await tab.evaluate(() => {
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
        const s = window.ZedDebug.sim, st = s.state.status[s.world.indexOf('076')];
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
      });
      check('[tablet] demo end: a fallen country\'s panel shows "In hiding", its why-text and fear meter',
        r.fallen && /^In hiding ?[\d.]+[KMB]? · [\d.]+%$/.test(r.row) && /people hide\.$/.test(r.why) && /^Fear/.test(r.meters),
        `${r.row} | ${r.why.slice(-40)} | ${r.meters}`);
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
      // While scrubbing, the why-text's head count of hiders is the view day's, like the "In hiding" row.
      const sc = await tab.evaluate(() => {
        const s = window.ZedDebug.sim, i = s.world.indexOf('076'), fd = s.state.fallDay[i];
        window.ZedDebug.view(fd + 5);
        const row = document.getElementById('cp-hidden').textContent, why = document.getElementById('cp-why-text').textContent;
        const R = s.dayView(fd + 5).R[i];
        window.ZedDebug.view(s.day);
        return { row, why, want: `${window.ZSim.fmtPop(R)} people hide.`, day: fd + 5 };
      });
      check('[tablet] scrubbing a fallen country: the why-text\'s hiders match the "In hiding" row of the view day',
        sc.why.toLowerCase().includes(sc.want.toLowerCase()) && /\(Rates as of day \d+\.\)$/.test(sc.why), `day ${sc.day}: row ${sc.row} | ${sc.why.slice(-70)}`);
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
      check('[perf] 20 futures while playing: done, no long tasks from the batch', ok && lt.filter((x) => x > 50).length <= 2, `long tasks [${lt.join(', ')}]`);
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
    // Zombie flights (realism package 1) on the demo's paused first frame, which is deterministic (seed 441, realism
    // package 3 engine): India (day 14, the run's first zombie flight), Thailand (15), China (16), Algeria (17), Russia (19)
    // and the United States (20) receive flights with zombies aboard. Each landing is one dispatch: the arrival hosts the
    // zombie-flight notice and the detection it caused. No day of the first frame has two such landings, so the grouped
    // line is checked on a later day of the same run.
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
      check('[reduced-motion] the first zombie-flight landing is one high-priority dispatch with its flight; a later one is one plain line',
        z.hi.includes('India confirms its first cases as zombies walk off a flight from São Paulo (GRU)') &&
        z.plain.includes('Thailand confirms its first cases as zombies walk off a flight from São Paulo (GRU)'),
        `high: ${z.hi.join(' | ')}; plain: ${z.plain.join(' | ')}`);
      check('[reduced-motion] one dispatch per landing: no country named twice on a day, no separate zombie-flight line',
        z.dup.length === 0 && z.zf.length === 0, `duplicates ${z.dup.join(', ') || 'none'}; separate ${z.zf.join(' | ') || 'none'}`);
      check('[reduced-motion] grouped dispatches keep "the" with its country name', z.orphan.length === 0, z.orphan.join(' | ') || 'none');
      const pt = await countryPoint(rm, '764');
      await rm.mouse.move(pt.x, pt.y);
      await waitFor(rm, () => !document.getElementById('tooltip').hidden);
      const tt = await rm.evaluate(() => document.getElementById('tooltip').textContent);
      await rm.mouse.move(5, 5);
      check('[reduced-motion] tooltip first case: "flight GRU→BKK · arrived as zombies"', /Day 15, flight GRU→BKK · arrived as zombies/.test(tt), tt.replace(/\s+/g, ' ').slice(0, 120));
      await rm.focus('#country-search');
      await rm.keyboard.type('Thailand');
      await rm.keyboard.press('Enter');
      await waitFor(rm, () => !document.getElementById('country').hidden);
      const org = await rm.evaluate(() => document.getElementById('cp-origin').textContent);
      check('[reduced-motion] panel origin: "flight GRU→BKK · arrived as zombies"', /^Infected via Brazil · flight GRU→BKK · arrived as zombies · Day 15$/.test(org), org);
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

    // A Sprinter run mid-way: bitten passengers turn in flight, so arcs carry zombies (hollow-square heads).
    const sp = await openPage(browser, 'sprinter', { view: VIEW.desktop, hash: '#Z1-USA-2-I02130A204512' });
    await attempt('[sprinter] zombie-flight arcs', async () => {
      await sp.evaluate(() => { window.ZedDebug.runTo(30); window.ZedDebug.setSpeed(1); });
      await sp.evaluate(() => document.activeElement && document.activeElement.blur());
      await sp.keyboard.press('.');
      const st = await sp.evaluate(() => window.ZedDebug.fxStats());
      check('[sprinter] flights with zombies aboard get their own arcs', st.kinds[1] >= 1 && st.kinds[1] >= st.kinds[0], JSON.stringify(st));
      await sleep(700);
      await shot(sp, 'sprinter-zombie-flights');
    });
    reportLog(sp);
    await sp.close();
  } finally {
    await browser.close();
  }

  const fails = results.filter((x) => !x.ok);
  console.log(`\n${results.length - fails.length}/${results.length} checks passed${fails.length ? '; FAILED: ' + fails.map((f) => f.name).join('; ') : ''}`);
  process.exit(fails.length ? 1 : 0);
}

main().catch((e) => { console.error('smoke: fatal', e); process.exit(1); });
