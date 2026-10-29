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
// changed lines, after U8-1 to U8-3; the fog leak scan (U6-9) also counts each order's reported figure as true-only. Package 10 (SPEC §5.10): the exercise checks (U10-x) after U9-1 and U9-2, each in a browser context of its own; --exercise-only runs just these.
// Package 11 (SPEC §5.11, §7.6): pathogen mode's checks (U11-1 … U11-11) after the exercise checks, each in a browser context
// of its own; --pathogen-only runs just these. They run only the in-sample presets (COVID-19-like, 2009 H1N1-like).
// Package 12 (plan §8): request interception on every page of every run (U12-2: a page of the fragment may reach only the
// two pinned CDN scripts and Google Fonts, the offline file nothing; the run's last check counts what was refused), and
// the package-12 checks after the package-11 checks: U12-2 per output, U12-3's static parts (the offline file booted from
// file:// with the network aborted, its notices, its damaged-file notice), U12-3's runtime parts (its boot time, storage
// keys, the report sheet's Print, Copy and Save with their fallbacks: no clipboard, a refused write, downloads denied; a
// profile that blocks site data; one JIT-less boot for K14's slow-engine notice), U12-9 (the same records in both outputs)
// and U12-10 (the slow-engine notice through its debug override), K4's screenshot guard (every screenshot, shot() included,
// goes through tools/en-identity.mjs's k4Screenshot), then U12-1's three English-identity runs;
// --p12-only runs just these. The offline file is the zed-atlas-offline.html beside --url. Step 4 (builder A, plan section 4.5, §8):
// U12-4, axe-core 4.13.0 over plan section 4.5's matrix (both outputs, both themes, 1,440 and 390 px, the states in both modes, the
// error and fallback states; #z-damaged; a saved report), U12-5 the keyboard (the single-key shortcuts switch and K10's
// matcher, Esc on the tips, the hoverable story tip, focus not obscured), U12-6 the Table as the map's equivalent (tasks
// from the accessibility tree), U12-7 forced colours, U12-8 text spacing, 200% and 400% zoom and reduced motion.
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
// Package 12: U12-1's runs are child processes; U12-3's damaged copies are written to a temporary folder. The allow-list of
// each output is build.mjs's (netVerdict), the same rule tools/en-identity.mjs's sessions apply; a U12-1 run reports its own
// interception count on one line (parseNetLine), and its CSP violations and its console and page errors outside the
// baseline on another (parseLogLine; review round 2).
import { writeFile, readdir } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { NET_ALLOW, isOfflineDoc, netVerdict, NOTICES } from '../build.mjs';
import { parseNetLine, parseLogLine, k4Check, k4Guard, k4Unhide, k4Screenshot, k4Note, k4Selectors, k4Release, diffEntries, remapBaseline, allowed as identityAllowed } from './en-identity.mjs';
// Package 12, step 4 (builder A): axe.min.js's sha256 against the manifest (U12-4), and U12-7's slider pixels (a PNG's IDAT).
import { createHash } from 'node:crypto';
import { inflateSync } from 'node:zlib';
// (G3 review round 2: the diff-hygiene check skips the protected ranges of src/app.js, located by name and token)
import { locateProtected } from './protected.mjs';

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
    } else if (a === '--fog-only') o.fogOnly = true; else if (a === '--exercise-only') o.exOnly = true; else if (a === '--pathogen-only') o.pgOnly = true; else if (a === '--p12-only') o.p12Only = true; else if (a === '--p14-only') o.p14Only = true;
    // (final review: with --p12-only, only the package-12 groups whose name matches, for working on one check)
    else if (a === '--p12-pick') { o.p12Pick = new RegExp(argv[++k] || '.'); }
    else if (a === '-h' || a === '--help') {
      console.log('usage: node tools/smoke.mjs [--shots DIR] [--no-shots] [--url URL] [--chrome PATH] [--headful] [--fog-only] [--exercise-only] [--pathogen-only] [--p12-only [--p12-pick REGEX]] [--p14-only]\n' +
        '       node tools/smoke.mjs --futures N [--compare [PAGE]] [--url URL] [--chrome PATH] [--headful]');
      process.exit(0);
    } else { console.error('unknown argument: ' + a); process.exit(2); }
  }
  if (o.compare && !o.futures) { console.error('--compare is part of the paired futures mode: give --futures N too'); process.exit(2); }
  if (o.p12Pick && !o.p12Only) { console.error('--p12-pick works with --p12-only'); process.exit(2); }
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
const attemptAll = attempt;

// ---------------------------------------------------------------- package 12: request interception on every page (U12-2)
// Every page of every run (each one a browser or a browser context opens) intercepts its requests (the one-page graft,
// plan §8): file:, data:, blob: and about: go through; a page of the fragment may reach only the two pinned CDN scripts and
// Google Fonts (fonts.googleapis.com/css2 and fonts.gstatic.com); the offline file (a document named
// zed-atlas-offline*.html) may reach nothing. Anything else is aborted and counted, and the run's last check fails on it.
// The rule is build.mjs's netVerdict. With an http(s) --url, a page of the fragment may also reach that page's own origin
// (its own document first; counted apart), and the offline file served there only a reload of its own document (review
// round 1: before, the document itself was aborted). U12-1's runs, child processes with browsers of their own, apply the
// same rule and report their counts, which are added here. A check's own deliberate block (openPage's `block`) is aborted
// and not counted.
const NET = { pages: 0, requests: 0, external: 0, own: 0, refused: [], csp: 0 };
const NET_ORIGIN = /^https?:\/\//i.test(opt.url) ? new URL(opt.url).origin : null;
async function netGuard(page) {
  NET.pages++;
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    NET.requests++;
    if (/^(?:file|data|blob|about):/i.test(u)) { r.continue().catch(() => {}); return; }
    if (page._block && u.includes(page._block)) { r.abort().catch(() => {}); return; }
    let doc = page.url();
    try { const fr = r.frame(); if (fr && fr.url()) doc = fr.url(); } catch (e) { /* a detached frame: the page's own URL */ }
    let nav = false;
    try { nav = r.isNavigationRequest(); } catch (e) { nav = false; }
    const v = netVerdict(u, { doc: [doc, page.url()], origin: NET_ORIGIN, navigation: nav });
    if (v === 'allowed' || v === 'own-origin' || v === 'local') {
      if (v === 'allowed') NET.external++; else if (v === 'own-origin') NET.own++;
      r.continue().catch(() => {});
      return;
    }
    NET.refused.push(`${page._label || 'a page'}${isOfflineDoc(doc) || isOfflineDoc(page.url()) ? ' (the offline file)' : ''}: ${u.slice(0, 120)}`);
    r.abort().catch(() => {});
  });
}
function guardBrowser(browser) {
  const wrap = (o) => { const np = o.newPage.bind(o); o.newPage = async (...a) => { const p = await np(...a); await netGuard(p); return p; }; return o; };
  wrap(browser);
  const cc = browser.createBrowserContext.bind(browser);
  browser.createBrowserContext = async (...a) => wrap(await cc(...a));
  return browser;
}
// NET.csp: the CSP violations of U12-1's runs (review round 2: a load the offline file's CSP blocks never reaches the
// interception, so those runs count them; U12-3's damaged copies, which must raise some, are checked on their own).
function netSummary() {
  check('[p12-net] U12-2: request interception on every page of this run: the fragment reached only the two pinned CDN scripts and Google Fonts, the offline file nothing',
    NET.refused.length === 0 && NET.pages > 0 && NET.csp === 0, `${NET.pages} pages, ${NET.requests} requests, ${NET.external} to the CDNs and Google Fonts${NET.own ? `, ${NET.own} to the page's own origin (${NET_ORIGIN})` : ''}${NET.refused.length ? `; ${NET.refused.length} refused: ${NET.refused.slice(0, 3).join(' | ')}` : ''}; ${NET.csp} CSP violation${NET.csp === 1 ? '' : 's'} in U12-1's runs`);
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
  if (block) page._block = block;   // package 12: aborted by netGuard (every page intercepts its requests), not counted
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
  // package 12 (K4, plan section 4.6; review G2 round 1): through the screenshot guard, which hides #g-real and the held-out preset
  // surfaces, checks them with getComputedStyle, refuses a full-page shot of the open guide, and restores the page after;
  // a shot it refuses is withheld (named, with counts only) and changes no check
  try { await k4Screenshot(page, { path: file, fullPage: full }); } catch (e) {
    console.log(`      shot  ${name} withheld: ${String(e && e.message).split('\n')[0].slice(0, 200)}`);
    return;
  }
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
      stand: document.querySelector('.standfirst').textContent, n: document.getElementById('standfirst-n').textContent, rule, inh: w.inhabitedCount, falls: Math.ceil(K.WORLD_FELL_COUNTRIES * rule),
      cells: document.querySelectorAll('#fallen-strip .cell').length, title: document.getElementById('tile-fallen').getAttribute('title') || '' };
  });
  check(`[${label}] U-3: the tile counts the ${c.rule} mapped countries and its sub-line every country`,
    new RegExp(`^\\d+ / ${c.rule}$`).test(c.tile) && new RegExp(`^\\d+ of ${c.inh} reached · world falls at ${c.falls} of ${c.rule}( · \\d+ small fallen)?$`).test(c.sub) &&
    c.cells === c.rule && /countries drawn as shapes/.test(c.title) && /small countries drawn as dots/.test(c.title), `"${c.tile}" · "${c.sub}" · ${c.cells} strip cells`);
  // (package 14, D1: zombie mode's line names the five simulations; #standfirst-n keeps the count for disease mode's line)
  check(`[${label}] U-3: the standfirst counts every inhabited country`, c.stand === 'Five simulations, one of them a fictional zombie virus.' && c.n === String(c.inh), `${c.stand} · ${c.n}`);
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
    // (package 12, E5: the Last report column is the fifth; the Measures column follows it)
    last: [...document.querySelectorAll('#country-table tbody tr')].slice(0, 40).map((tr) => tr.children[4].textContent) }));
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
    // (package 12, E5: the Table's Measures column follows them; the expected value changed with the fix, the name did not)
    sv.cols.join('|') === 'Country|Status|Humans left % (reported)|Reported zombies|Last report|Measures' && sv.last.every((t) => t === '—' || /^Day \d+$/.test(t)), sv.cols.join(' | '));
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
    for (const f of ['index.html', 'styles.css', 'official.js', 'exercise.js', 'app.js']) await copyFile(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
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
  guardBrowser(browser);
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
  if (NET.refused.length) problems.push(`requests outside the allow-list (U12-2): ${NET.refused.slice(0, 3).join(' | ')}`);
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
  guardBrowser(browser);
  try {
    if (opt.fogOnly) { await fogMain(browser); return; } else if (opt.exOnly) { await p10Main(browser); return; } else if (opt.pgOnly) { await p11Main(browser); return; } else if (opt.p12Only) { await p12Main(browser); return; } else if (opt.p14Only) { await p14Main(browser); return; }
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
    await p10Main(browser);
    await p11Main(browser);
    await p12Main(browser);
    // Package 14 (SPEC §7.6): U14-1 … U14-8 (stage 1), each group in a browser context of its own.
    await p14Main(browser);

    // Package 6: fog of war (U6-1 … U6-10), last and in a browser context of its own.
    await fogMain(browser);
  } finally {
    netSummary();
    await browser.close();
    const fails = results.filter((x) => !x.ok);
    if (opt.fogOnly || opt.exOnly || opt.pgOnly || opt.p12Only || opt.p14Only) console.log(`\n${results.length - fails.length}/${results.length} checks passed${fails.length ? '; FAILED: ' + fails.map((f) => f.name).join('; ') : ''}`);
    if (opt.fogOnly || opt.exOnly || opt.pgOnly || opt.p12Only || opt.p14Only) process.exit(fails.length ? 1 : 0);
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

// ---- Package 10 (SPEC §5.10): exercise mode, U10-1 to U10-13 (plan section 4.3): the entry and the planner, turns, decisions,
// injects, the ministry's count and requests, the guards and the engine-write audit, the leak scan and the visibility
// rule's parity, the reveal and the report, Copy and Save, persistence, layout and access, non-interference, strings. Each U10 is one check, in a browser context of its own (the saved exercise, zed.exercise, and
// zed.fog never reach another page); its pages' console and page errors fail it, and they add no reportLog checks.
// The plans: the planner's case (plan section 1.3), a Lurker from India, seed 3, with the United Arab Emirates as the home and
// week 1 on day 98, while its government covers up; and a Sprinter from Brazil, seed 1, whose government is officially
// No data on day 72 (from the frozen engine). Most checks start an exercise through ZedDebug.exercise.start (newPlan, then
// ZExercise.begin: the same path as "Start this plan"); U10-1 and U10-12 go through the planner's own controls.
const P10_UAE = { preset: 'lurker', pz: '356', seed: 3, home: '784', day: 98 };
const P10_NODATA = { preset: 'sprinter', pz: '076', seed: 1, home: '076', day: 72 };
const P10_NEWS = { week: 1, kind: 'news', text: 'Hospitals report unusual admissions', truth: 'true' };
async function p10Start(page, o, extra, begin = true) {
  const r = await page.evaluate((o, extra) => {
    const Z = window.ZSim, P = Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS[o.preset].params), params = {};
    for (const m of Z.PARAM_META) params[m.key] = P[m.key];
    return window.ZedDebug.exercise.start(Object.assign({ title: 'Smoke exercise', scenario: { pz: o.pz, seed: o.seed, params },
      cell: o.home ? { kind: 'country', home: o.home } : { kind: 'international' }, start: { rule: 'chosen', day: o.day }, weeks: 3, injects: [] }, extra || {}));
  }, o, extra || null);
  if (!r || !r.ok) throw new Error('the exercise did not start: ' + JSON.stringify(r));
  if (!begin) return;
  await page.click('#ex-begin');
  if (!await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide')) throw new Error('week 1 did not begin');
}
const p10State = (page) => page.evaluate(() => Object.assign(window.ZedDebug.exercise.state, { simDay: window.ZedDebug.sim.day,
  playing: document.body.classList.contains('is-playing'), tr: document.getElementById('transport-status').textContent }));
// "No change this week" (with a reason) staged for the cell's first role, then Commit.
async function p10CommitNone(page) {
  await page.evaluate(() => { const X = window.ZedDebug.exercise; X.stage({ role: X.recordObj.plan.cell.kind === 'country' ? 'health' : 'emergencies', kind: 'none', reason: 'Watching the figures' }); });
  await page.click('#ex-commit');
  if (!await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready')) throw new Error('the commit did not take');
}
async function p10Play(page, weeks) {
  if (weeks) await page.select('#ex-weeks', String(weeks));
  await page.click('#ex-play');
  return waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 30000);
}
const p10Blur = (page) => page.evaluate(() => document.activeElement && document.activeElement.blur());
// A page as openPage opens one, with a script run before the page's own (U10-10's blocked storage).
async function p10Open(ctx, label, init) {
  const page = await ctx.newPage();
  const log = { errors: [], failed: [] };
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(`console.error: ${m.text()}`); });
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${e.message}`));
  await page.evaluateOnNewDocument(init);
  await page.setViewport(VIEW.desktop);
  await page.goto(opt.url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  page._label = label;
  page._log = log;
  return page;
}

// U10-2: turns. "Play 1 week" stops exactly 7 days on, paused; a 2-week turn stops 14 days on; Space pauses and resumes
// inside the turn and never passes the boundary; "." is blocked; under reduced motion a turn is played at once. Fix
// round 6: with the briefing closed before week 1, Play, Space and a press on Play say why they wait.
async function p10TurnChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-turns', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 4 });
    const b = (await p10State(p)).simDay;
    await p10Blur(p);
    await p.keyboard.press('.');
    let s = await p10State(p);
    if (s.simDay !== b || s.tr !== '. is off during the exercise.') bad.push(`"." in week 1: day ${s.simDay}, "${s.tr}"`);
    await p10CommitNone(p);
    const lab = await p.evaluate(() => [document.getElementById('ex-play').textContent, document.getElementById('btn-play').getAttribute('aria-label'),
      document.getElementById('ex-weeks').options.length]);
    if (lab[0] !== 'Play 1 week' || lab[1] !== 'Play 1 week' || lab[2] !== 4) bad.push(`ready: ${lab.join(' / ')}`);
    await p10Play(p);
    s = await p10State(p);
    if (s.simDay !== b + 7 || s.phase !== 'decide' || s.playing || s.week !== 2 || s.tr !== await p10T(p, 'tr.commitFirst', { week: 2 })) bad.push(`1 week: ${JSON.stringify(s)}`);
    await p10CommitNone(p);
    await p.select('#ex-weeks', '2');
    await p.click('#ex-play');
    await sleep(500);
    await p10Blur(p);
    await p.keyboard.press('Space');
    const m1 = await p10State(p);
    await sleep(700);
    const m2 = await p10State(p);
    if (m1.phase !== 'play' || m1.playing || m2.simDay !== m1.simDay || !(m1.simDay > b + 7 && m1.simDay < b + 21) || !/^Week 2 · day \d+ · playing$/.test(m1.tr))
      bad.push(`Space inside the turn: ${JSON.stringify(m1)}, then day ${m2.simDay}`);
    await p.keyboard.press('Space');
    await waitFor(p, () => window.ZedDebug.exercise.state.phase === 'decide', null, 30000);
    s = await p10State(p);
    if (s.simDay !== b + 21 || s.playing || s.week !== 4) bad.push(`2 weeks: ${JSON.stringify(s)}`);
    await p10Blur(p);
    await p.keyboard.press('Space');
    await sleep(600);
    const s2 = await p10State(p);
    if (s2.simDay !== b + 21 || s2.phase !== 'decide' || s2.playing) bad.push(`Space at the boundary: ${JSON.stringify(s2)}`);
    // the plan's last week caps the turn
    const cap = await p.evaluate(() => document.getElementById('ex-weeks').options.length);
    if (cap !== 1) bad.push(`weeks offered in the last week: ${cap}`);
    note = `day ${b} → ${b + 7} → ${b + 21}; paused on day ${m1.simDay}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  const r = await openPage(ctx, 'p10-turns-reduced', { view: VIEW.desktop, reduced: true });
  try {
    await r.evaluate(() => window.ZedDebug.pause());
    // the briefing closed by Esc before week 1 (fix round 6): Play is disabled with its reason in #transport-status, and
    // Space and a press on Play say it in #ex-status as well (plan sections 3.4, 3.17)
    await p10Start(r, P10_UAE, null, false);
    await r.keyboard.press('Escape');
    const say = () => r.evaluate(() => new Promise((ok) => setTimeout(() => ok(['transport-status', 'ex-status'].map((id) => document.getElementById(id).textContent).join(' | ')), 200)));
    const br = [await r.evaluate(() => [window.ZedDebug.exercise.state.phase, document.getElementById('btn-play').getAttribute('aria-disabled'), document.getElementById('transport-status').textContent].join(' | '))];
    await p10Blur(r);
    await r.keyboard.press('Space');
    br.push(await say());
    await r.evaluate(() => { document.getElementById('ex-status').textContent = ''; });
    await r.click('#btn-play');
    br.push(await say());
    const wait = 'Begin week 1 from the briefing first';
    if (br.join(' / ') !== `brief | true | ${wait} / ${wait} | ${wait} / ${wait} | ${wait}`) bad.push(`the briefing closed: ${br.join(' / ')}`);
    await r.click('#ex-again');
    await r.click('#ex-begin');
    if (!await waitFor(r, () => window.ZedDebug.exercise.state.phase === 'decide')) throw new Error('week 1 did not begin');
    await p10CommitNone(r);
    const x = await r.evaluate(() => { const b = window.ZedDebug.sim.day; document.getElementById('ex-play').click(); return { b, day: window.ZedDebug.sim.day, ph: window.ZedDebug.exercise.state.phase }; });
    if (x.day !== x.b + 7 || x.ph !== 'decide') bad.push(`reduced motion: ${JSON.stringify(x)}`);
  } finally {
    if (!noErrors(r)) bad.push('reduced: errors' + errNote(r));
    await r.close();
  }
  check('[p10-turns] U10-2: "Play 1 week" stops 7 days on, paused; a 2-week turn 14 days on; Space pauses and resumes inside a turn and never passes the boundary; "." is blocked; under reduced motion the turn is instant',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-3: decisions. Each engine decision applies at the commit on the boundary, logged with its reason and chips, its
// public dispatch visible, its flag in force from the next day; missing reasons take a second press; "Reopen week 1"
// before Play restores the boundary's state exactly and logs the withdrawn decisions; after an inject follows the commit
// Reopen is refused with its reason; the International cell's world levers; orders refused once the home is No data.
async function p10DecisionChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-decide', { view: VIEW.desktop });
  try {
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 2, injects: [P10_NEWS] });
    await p.select('#ex-f-kind', 'public');
    await p.type('#ex-f-reason', 'Our own count shows cases');
    await p.click('#ex-f-fields input[value="own"]');
    await p.click('#ex-f-fields input[value="trust"]');
    await p.click('#ex-f-stage');
    await p.click('#ex-tab-border');
    await p.select('#ex-f-kind', 'air');
    await p.select('#ex-f-value', 'closed');
    await p.type('#ex-f-reason', 'A neighbour closed');
    await p.click('#ex-f-fields input[value="precaution"]');
    await p.click('#ex-f-stage');
    await p.select('#ex-f-kind', 'border');
    await p.select('#ex-f-value', 'closed');
    await p.click('#ex-f-stage');
    await p.click('#ex-staged [data-ex="edit"]');   // an Edit left open over the commit and Reopen (fix round 2, below)
    const sha0 = await p.evaluate(() => window.__simSha(window.ZedDebug.sim));
    await p.click('#ex-commit');
    const c1 = await p.evaluate(() => [window.ZedDebug.exercise.state.phase, document.getElementById('ex-commit').textContent]);
    if (c1[0] !== 'decide' || c1[1] !== 'Commit without a reason for 1 decision') bad.push(`the first press: ${c1.join(', ')}`);
    await p.click('#ex-commit');
    const look = () => p.evaluate(() => {
      const D = window.ZedDebug, s = D.sim, rec = D.exercise.recordObj, tn = rec.session.turns[0], i = D.world.indexOf('784'), b = s.day;
      const feed = document.getElementById('feed').innerText;
      return { ph: D.exercise.state.phase, b, acts: tn.acts.filter((a) => a.t === 'decision').map((a) => `${a.kind}:${a.value || ''}:${a.out.applied}`).join(','),
        feed: ['The United Arab Emirates: flights grounded by order', 'The United Arab Emirates: borders sealed by order', 'The United Arab Emirates confirms its first cases'].map((x) => feed.includes(x)),
        flagB: s.dayView(b).flags[i], pub: D.obs.view(b).pub[i], den: s.history.denying[b] };
    });
    const a = await look();
    if (a.ph !== 'ready' || a.acts !== 'public::true,air:closed:true,border:closed:true' || a.feed.includes(false) || a.pub !== a.b || a.den !== 0 || (a.flagB & 3)) bad.push(`the commit: ${JSON.stringify(a)}`);
    await p.click('#ex-tab-log');
    const lg = await p.evaluate(() => document.getElementById('ex-log').innerText);
    for (const w of ['Our own count shows cases', 'Ministry\'s own count · Public trust', 'A neighbour closed', 'Precaution', 'No reason recorded', 'Applied']) if (!lg.includes(w)) bad.push(`the log lacks "${w}"`);
    // Reopen before Play and before any later act: the boundary exactly as before the commit
    await p.click('#ex-reopen');
    const ro = await p.evaluate(async () => ({ ph: window.ZedDebug.exercise.state.phase, staged: window.ZedDebug.exercise.state.staged, sha: await window.__simSha(window.ZedDebug.sim),
      log: document.getElementById('ex-log') ? document.getElementById('ex-log').innerText : '' }));
    if (ro.ph !== 'decide' || ro.staged !== 3 || ro.sha !== sha0) bad.push(`Reopen: ${ro.ph}, ${ro.staged} staged, history ${ro.sha === sha0 ? 'restored' : 'differs'}`);
    if ((ro.log.match(/Withdrawn on reopening the week/g) || []).length !== 3) bad.push('the log does not list the 3 withdrawn decisions');
    await p.click('#ex-commit');
    await p.click('#ex-commit');
    await p.click('#ex-issue-next');
    const rb = await p.evaluate(() => [document.getElementById('ex-reopen').disabled, document.getElementById('ex-desk-note').textContent, window.ZedDebug.exercise.state.phase]);
    if (!rb[0] || rb[1] !== 'An inject followed the commit: decisions stand' || rb[2] !== 'ready') bad.push(`Reopen after an inject: ${rb.join(', ')}`);
    const wk = await p.evaluate(() => document.getElementById('ex-weeks').options.length);
    await p10Play(p);
    const f = await p.evaluate(() => { const s = window.ZedDebug.sim, i = window.ZedDebug.world.indexOf('784'), b = s.day - 7; return [s.dayView(b).flags[i] & 3, s.dayView(b + 1).flags[i] & 3, document.getElementById('ex-weeks').options.length]; });
    if (f[0] !== 0 || f[1] !== 3 || wk !== 2 || f[2] !== 1) bad.push(`flags on the boundary and the next day: ${f[0]}, ${f[1]}; weeks offered ${wk} then ${f[2]}`);
    // an edit never outlives the commit or its role (R-P, fix round 2): week 2's Stage stages; Health's Edit, then the
    // Border tab, gives Border a blank form whose Stage adds its decision beside Health's
    await p.click('#ex-tab-health');
    await p.select('#ex-f-kind', 'none');
    await p.type('#ex-f-reason', 'Health A');
    await p.click('#ex-f-stage');
    const e1 = await p.evaluate(() => [window.ZedDebug.exercise.state.staged, document.getElementById('ex-f-why').textContent]);
    const ed = await p.$('#ex-staged [data-ex="edit"]');
    if (ed) await ed.click();
    await p.click('#ex-tab-border');
    await p.select('#ex-f-kind', 'none');
    const pre = await p.evaluate(() => document.getElementById('ex-f-reason').value);
    await p.type('#ex-f-reason', 'Border B');
    await p.click('#ex-f-stage');
    const e2 = await p.evaluate(() => window.ZedDebug.exercise.recordObj.session.staged.map((x) => `${x.role}:${x.kind}:${x.reason}`).join(','));
    if (e1.join() !== '1,' || pre !== '' || e2 !== 'health:none:Health A,border:none:Border B') bad.push(`week 2's edits: staged ${e1.join(', ')}; Border's form "${pre}"; ${e2}`);
    note = `boundary ${a.b}: ${a.acts}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  // The International cell: the world levers (PARAM_META steps), each with its public dispatch.
  const q = await openPage(ctx, 'p10-decide-intl', { view: VIEW.desktop });
  try {
    await q.evaluate(() => window.ZedDebug.pause());
    await p10Start(q, Object.assign({}, P10_UAE, { home: null }));
    await q.select('#ex-f-kind', 'world.surveillance');
    await q.select('#ex-f-value', '2');
    await q.type('#ex-f-reason', 'Find the silent outbreaks');
    await q.click('#ex-f-stage');
    await q.select('#ex-f-kind', 'world.cordons');
    await q.select('#ex-f-value', '2');
    await q.type('#ex-f-reason', 'Contain the hot zones');
    await q.click('#ex-f-stage');
    await q.click('#ex-tab-travel');
    await q.select('#ex-f-kind', 'world.travelPolicy');
    await q.select('#ex-f-value', '2');
    await q.type('#ex-f-reason', 'Slow the spread');
    await q.click('#ex-f-stage');
    await q.click('#ex-commit');
    const w = await q.evaluate(() => { const s = window.ZedDebug.sim, feed = document.getElementById('feed').innerText;
      return { ph: window.ZedDebug.exercise.state.phase, p: [s.params.surveillance, s.params.cordons, s.params.travelPolicy],
        feed: ['Surveillance raised to ×2', 'Internal cordons: Nationwide', 'World adopts Aggressive travel policy'].map((x) => feed.includes(x)) }; });
    if (w.ph !== 'ready' || w.p.join(',') !== '2,2,2' || w.feed.includes(false)) bad.push(`International cell: ${JSON.stringify(w)}`);
  } finally {
    if (!noErrors(q)) bad.push('international: errors' + errNote(q));
    await q.close();
  }
  // A home officially No data: its orders are refused, on the desk and in the country panel.
  const n = await openPage(ctx, 'p10-decide-nodata', { view: VIEW.desktop });
  try {
    await n.evaluate(() => window.ZedDebug.pause());
    await p10Start(n, P10_NODATA);
    await n.click('#ex-tab-border');
    await n.select('#ex-f-kind', 'air');
    await n.evaluate(() => window.ZedDebug.select('076'));
    await waitFor(n, () => document.getElementById('cp-name').textContent === 'Brazil');
    const lost = 'Your government has lost control: orders cannot be carried out.';
    const x = await n.evaluate(() => ({ st: window.ZedDebug.obs.view(window.ZedDebug.sim.day).status[window.ZedDebug.world.indexOf('076')], stage: document.getElementById('ex-f-stage').disabled,
      why: document.getElementById('ex-f-why').textContent, air: document.getElementById('cp-air').disabled, cp: document.getElementById('cp-note').textContent }));
    if (x.st !== 3 || !x.stage || x.why !== lost || !x.air || x.cp !== lost) bad.push(`No data: ${JSON.stringify(x)}`);
  } finally {
    if (!noErrors(n)) bad.push('No data: errors' + errNote(n));
    await n.close();
  }
  check('[p10-decide] U10-3: engine decisions apply at the commit (reasons and chips logged, dispatches shown, flags from the next day); missing reasons take a second press; Reopen restores the boundary and logs the withdrawn; an inject after the commit blocks Reopen; world levers; orders refused when the home is No data',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-6: the guards (plan section 3.14). R, N, S, F, "." and #btn-setup during an exercise, the URL hash, #odds, no ghost line,
// typing in a reason, keys behind #ex-sheet; and the engine-write audit: the live sim's setOverride, setParams,
// seedOutbreak and step, wrapped for one scripted turn (the panel's orders clicked and pressed, a #response slider moved,
// R, N and S pressed), log only the record's engine acts and the played days, in order and with their arguments. Fix
// round 5: a plan pasted mid-exercise cannot open the planner.
async function p10GuardChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-guards', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    const fog0 = await p.evaluate(() => localStorage.getItem('zed.fog'));
    await p10Start(p, P10_UAE);
    const code = await scenarioCode(p, '076', 'lurker', 5);
    await p.evaluate(() => { window.__run = window.ZedDebug.sim; window.__day = window.ZedDebug.sim.day; });
    const k = await p.evaluate(() => ({ setup: document.getElementById('btn-setup').textContent, exp: document.getElementById('btn-setup').hasAttribute('aria-expanded') }));
    if (k.setup !== 'Exercise' || k.exp) bad.push(`#btn-setup: "${k.setup}", aria-expanded ${k.exp}`);
    for (const key of ['r', 'n', 's', 'f', '.']) {
      await p10Blur(p);
      await p.keyboard.press(key);
      const t = await p.evaluate(() => document.getElementById('transport-status').textContent);
      if (t !== `${key.toUpperCase()} is off during the exercise.`) bad.push(`${key}: "${t}"`);
    }
    await p.click('#btn-setup');
    const g = await p.evaluate(() => ({ same: window.ZedDebug.sim === window.__run, day: window.ZedDebug.sim.day, setup: !document.getElementById('setup').hidden,
      fog: window.ZedDebug.fog.active, stored: localStorage.getItem('zed.fog'), focus: document.activeElement && document.activeElement.id,
      odds: !!document.getElementById('odds').closest('[hidden]'), ghosts: window.ZedDebug.ghostEnds.length, btnFog: document.getElementById('btn-fog').disabled,
      fogTitle: document.getElementById('btn-fog').title }));
    if (!g.same || g.day !== await p.evaluate(() => window.__day) || g.setup || !g.fog || g.stored !== fog0 || g.focus !== 'ex-fac-title' || !g.odds || g.ghosts || !g.btnFog || g.fogTitle !== 'Locked during the exercise')
      bad.push(`after R, N, S, F, ".", #btn-setup: ${JSON.stringify(g)}`);
    await p.evaluate((c) => { window.location.hash = c; }, code);
    await sleep(800);
    const h = await p.evaluate(() => ({ same: window.ZedDebug.sim === window.__run, hash: decodeURIComponent(location.hash) }));
    if (!h.same || h.hash !== '#' + code) bad.push(`hashchange: same run ${h.same}, hash ${h.hash}`);
    // typing in a reason fires no shortcut
    await p.click('#ex-f-reason');
    await p.keyboard.type('rns. fg/');
    const ty = await p.evaluate(() => ({ v: document.getElementById('ex-f-reason').value, same: window.ZedDebug.sim === window.__run, setup: !document.getElementById('setup').hidden, guide: window.ZedDebug.guideOpen }));
    if (ty.v !== 'rns. fg/' || !ty.same || ty.setup || ty.guide) bad.push(`typing a reason: ${JSON.stringify(ty)}`);
    // #ex-sheet is modal: Space, the arrows, "/", G, R and N do nothing behind it
    await p.click('#ex-new-inject');
    const v0 = await p.evaluate(() => window.ZedDebug.viewDay);
    for (const key of ['Space', 'ArrowLeft', '/', 'g', 'r', 'n']) await p.keyboard.press(key);
    const sh = await p.evaluate(() => ({ open: !document.getElementById('ex-sheet').hidden, view: window.ZedDebug.viewDay, guide: window.ZedDebug.guideOpen,
      same: window.ZedDebug.sim === window.__run, focus: document.activeElement && document.activeElement.id }));
    if (!sh.open || sh.view !== v0 || sh.guide || !sh.same || sh.focus === 'country-search') bad.push(`keys behind #ex-sheet: ${JSON.stringify(sh)}`);
    await p.keyboard.press('Escape');
    // a plan pasted mid-exercise (fix round 5): the planner, which shows the true course, opens only in phase plan (plan
    // section 3.11): no "Edit this plan", and no other way in; "Start this plan" takes a second press
    const planText = await p.evaluate(() => { const Z = window.ZExercise, A = Z.adapter(window.ZSim, window.ZOfficial); return Z.encode(Z.newRecord(window.ZedDebug.exercise.recordObj.plan, A, window.ZedDebug.world), A.cadence); });
    await p.click('#ex-open-rec');
    await p.evaluate((x) => { document.getElementById('ex-paste').value = x; }, planText);
    await p.click('#ex-paste-open');
    const ed = await p.evaluate(() => ({ edit: !!document.getElementById('ex-edit-plan'), start: !!document.getElementById('ex-start-plan'), sheet: window.ZedDebug.exercise.sheet('plan'),
      planner: !!document.getElementById('ex-pl'), ph: window.ZedDebug.exercise.state.phase }));
    await p.evaluate(() => window.ZedDebug.exercise.sheet('record'));
    await p.click('#ex-start-plan');
    const armed = await p.evaluate(() => [document.getElementById('ex-start-plan').textContent, window.ZedDebug.exercise.state.phase, window.ZedDebug.sim === window.__run]);
    await p.evaluate(() => window.ZedDebug.exercise.sheet('record'));
    await p.keyboard.press('Escape');
    if (ed.edit || !ed.start || ed.sheet !== 'record' || ed.planner || ed.ph !== 'decide' || armed.join() !== 'Press again to confirm,decide,true') bad.push(`a plan pasted mid-exercise: ${JSON.stringify(ed)}, ${armed.join(', ')}`);
    // the engine-write audit
    await p.evaluate(() => {
      const s = window.ZedDebug.sim;
      window.__calls = [];
      window.__seq0 = window.ZedDebug.exercise.recordObj.session.turns.reduce((m, t) => Math.max(m, ...t.acts.map((a) => a.seq), 0), 0);
      for (const m of ['setOverride', 'setParams', 'seedOutbreak', 'step']) { const f = s[m]; s[m] = function (...a) { window.__calls.push(m + JSON.stringify(a)); return f.apply(this, a); }; }
    });
    await p.evaluate(() => window.ZedDebug.select('784'));
    await waitFor(p, () => document.getElementById('cp-name').textContent === 'United Arab Emirates');
    const prop = await p.evaluate(() => [document.getElementById('cp-air').textContent, document.getElementById('cp-border').textContent]);
    if (prop.join(' / ') !== 'Propose: ground flights / Propose: seal borders') bad.push(`the panel's orders: ${prop.join(' / ')}`);
    await p.click('#cp-air');
    const pre = await p.evaluate(() => [window.ZedDebug.exercise.state.role, document.getElementById('ex-f-kind').value, document.getElementById('ex-f-value').value]);
    if (pre.join(',') !== 'border,air,closed') bad.push(`#cp-air proposes: ${pre.join(',')}`);
    await p.click('#ex-f-stage');
    await p.focus('#cp-border');
    await p.keyboard.press('Enter');
    await p.click('#ex-f-stage');
    await p.focus('#cp-air');
    await p.keyboard.press('Enter');
    await p.evaluate(() => { const el = document.getElementById('p-surveillance'); if (el) { el.value = String(+el.max || 8); el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } });
    for (const key of ['r', 'n', 's']) { await p10Blur(p); await p.keyboard.press(key); }
    await p.click('#ex-commit');
    await p.click('#ex-commit');
    await p10Play(p);
    const au = await p.evaluate(() => {
      const rec = window.ZedDebug.exercise.recordObj, want = [];
      for (const t of rec.session.turns) for (const a of t.acts) {
        if (a.seq <= window.__seq0 || a.effect !== 'engine') continue;
        if (a.t === 'decision' && (a.kind === 'air' || a.kind === 'border')) want.push('setOverride' + JSON.stringify([a.key, { [a.kind]: a.value }]));
        else if (a.t === 'decision' && a.kind.startsWith('world.')) want.push('setParams' + JSON.stringify([{ [a.kind.slice(6)]: a.value }]));
        else want.push('unexpected ' + a.kind);
      }
      for (let d = 0; d < 7; d++) want.push('step[1]');
      return { want, got: window.__calls, same: window.ZedDebug.sim === window.__run };
    });
    if (!au.same || au.got.join(' ') !== au.want.join(' ')) bad.push(`engine writes: ${au.got.join(' ')} (expected ${au.want.join(' ')})`);
    note = `${au.got.length} engine calls, as the record says: ${au.want.slice(0, 2).join(', ')} and 7 days`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-guards] U10-6: R, N, S, F, "." and #btn-setup refused with their reason; zed.fog, the run and the URL hash untouched; #odds hidden, no ghost line; typing and #ex-sheet hold the keys; the engine-write audit matches the record',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-10: persistence (D15). A reload right after an inject is issued, before any commit, and a reload after the commit
// both offer Resume and rebuild the same state (history and desk); a reload during play returns to the boundary; Discard
// takes two presses; paste-to-resume works; a record from another browser whose sum was altered is refused with the
// browser note; with localStorage throwing, the blocked note shows. Fix round 5: the banner sits in the page frame, and
// Discard leaves the focus on Play in view. Fix round 6: a reload with the page scrolled down shows the offer and says
// it; the banner's buttons show their focus ring in both themes. Fix round 7: what is said with no exercise locked (the
// offer, the armed Discard, a refused paste) reaches assistive technology; with no offer (a record that does not decode,
// or one Left in another tab) the browser's scroll restoring is on again; a refused paste leaves no record text on
// screen; a staged decision is saved when the page is hidden or reloaded within the save's 400 ms.
async function p10PersistChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-persist', { view: VIEW.desktop });
  const shaDesk = () => p.evaluate(async () => ({ sha: await window.__simSha(window.ZedDebug.sim), desk: document.getElementById('ex-desk').innerText,
    ph: window.ZedDebug.exercise.state.phase, day: window.ZedDebug.sim.day }));
  const reloadResume = async (what) => {
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    const ban = await p.evaluate(() => (document.getElementById('ex-resume').hidden ? null : document.getElementById('ex-resume').querySelector('p').textContent));
    if (ban !== 'An exercise is saved on this device: Smoke exercise, week 1.') bad.push(`${what}: the banner reads ${JSON.stringify(ban)}`);
    await p.click('#ex-resume-go');
    await waitFor(p, () => window.ZedDebug.exercise.state.lock);
  };
  try {
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { injects: [P10_NEWS, { week: 1, kind: 'leak', key: '586' }] });
    await p.click('#ex-issue-next');
    const a0 = await shaDesk();
    await reloadResume('after an inject');
    const a1 = await shaDesk();
    const has = await p.evaluate(() => window.ZedDebug.exercise.recordObj.session.turns[0].acts.some((a) => a.t === 'inject' && a.id === 'i1'));
    if (!has || a1.ph !== 'decide' || a1.sha !== a0.sha || a1.desk !== a0.desk) bad.push(`after an inject: inject kept ${has}, ${a1.ph}, history ${a1.sha === a0.sha}, desk ${a1.desk === a0.desk}`);
    await p10CommitNone(p);
    const b0 = await shaDesk();
    await reloadResume('after the commit');
    const b1 = await shaDesk();
    if (b1.ph !== 'ready' || b1.sha !== b0.sha || b1.desk !== b0.desk) bad.push(`after the commit: ${b1.ph}, history ${b1.sha === b0.sha}, desk ${b1.desk === b0.desk}`);
    await p.click('#ex-play');
    await sleep(400);
    const mid = await p.evaluate(() => [window.ZedDebug.exercise.state.phase, window.ZedDebug.sim.day]);
    await reloadResume('during play');
    const c1 = await shaDesk();
    if (mid[0] !== 'play' || c1.ph !== 'ready' || c1.day !== b0.day || c1.sha !== b0.sha) bad.push(`during play (${mid.join(' day ')}): back to ${c1.ph} on day ${c1.day}, history ${c1.sha === b0.sha}`);
    // the record for the paste and for the altered copy: one played week
    await p10Play(p);
    const text = await p.evaluate(() => window.ZedDebug.exercise.record());
    const forged = await p.evaluate(() => {
      const rec = window.ZedDebug.exercise.recordObj;
      rec.meta.browser = 'gecko';
      rec.session.turns[0].sum = (rec.session.turns[0].sum[0] === 'a' ? 'b' : 'a') + rec.session.turns[0].sum.slice(1);
      return window.ZExercise.encode(rec);
    });
    const d0 = await shaDesk();
    // a reload with the page scrolled down (to the desk, where a boundary leaves it on tablets and phones) opens at the
    // top with the offer in view, and says it in #ex-status (plan section 3.3; fix round 6): at 1440 px from the exercise, and
    // at 390 px from the offer with the browser's scroll restoring on (as a page saved by an older build left it)
    const offer = [];
    for (const wd of [1440, 390]) {
      await p.setViewport({ width: wd, height: wd < 700 ? 844 : 1000, deviceScaleFactor: 1 });
      const y = await p.evaluate((auto) => { if (auto) history.scrollRestoration = 'auto'; window.scrollTo(0, Math.min(1200, document.documentElement.scrollHeight - window.innerHeight)); return Math.round(window.scrollY); }, wd < 700);
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
      for (const ms of [300, 1500]) {
        await sleep(ms);
        const o = await p.evaluate(() => { const b = document.getElementById('ex-resume'), r = b.getBoundingClientRect();
          return { seen: !b.hidden && r.top >= -1 && r.bottom <= window.innerHeight + 1, y: Math.round(window.scrollY), said: document.getElementById('ex-status').textContent === b.querySelector('p').textContent }; });
        o.exposed = (await p10Said(p)).exposed;
        if (y < 400 || !o.seen || !o.said || !o.exposed) offer.push(`${wd} px, scrolled to ${y}, ${ms} ms on: ${JSON.stringify(o)}`);
      }
    }
    if (offer.length) bad.push(`the offer after a reload: ${offer.join('; ')}`);
    await p.setViewport(VIEW.desktop);
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    // the banner's Resume and Discard show the keyboard focus, and the armed Discard its dashed ring, in both themes: the
    // ring drawn outside the button on the banner, never in the button's own colour (WCAG 2.4.7; fix round 6)
    const ring = [];
    for (const dark of [false, true]) {
      await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: dark ? 'dark' : 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }]);
      await p.evaluate(() => window.scrollTo(0, 0));
      await p10Blur(p);
      await sleep(200);
      const clip = await p.evaluate(() => { const r = document.getElementById('ex-resume').getBoundingClientRect(); return { x: Math.floor(r.left), y: Math.floor(r.top), width: Math.ceil(r.width), height: Math.ceil(r.height) }; });
      const base = await p.screenshot({ clip, encoding: 'base64' });
      const ringOf = () => p.evaluate(() => {
        const a = document.activeElement, cs = getComputedStyle(a), bg = getComputedStyle(document.getElementById('ex-resume')).backgroundColor;
        const lum = (c) => { const v = c.match(/[\d.]+/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const l1 = lum(cs.outlineColor), l2 = lum(bg);
        return { id: a.id, style: cs.outlineStyle, off: parseFloat(cs.outlineOffset), cr: Math.round((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05) * 10) / 10, label: a.textContent };
      });
      for (const [from, id] of [['btn-help', 'ex-resume-go'], ['ex-resume-go', 'ex-resume-discard']]) {
        await p.focus('#' + from);
        await p.keyboard.press('Tab');
        await sleep(150);
        const st = await ringOf();
        const same = (await p.screenshot({ clip, encoding: 'base64' })) === base;
        if (st.id !== id || same || st.style !== 'solid' || st.off < 0 || st.cr < 3) ring.push(`${dark ? 'dark' : 'light'} ${id}: ${JSON.stringify(st)}${same ? ', the same pixels as unfocused' : ''}`);
      }
      await p.keyboard.press('Enter');
      const armed = await ringOf();
      await p.keyboard.press('Escape');
      await p10Blur(p);
      if (armed.label !== 'Press again to discard' || armed.style !== 'dashed' || armed.off < 0 || armed.cr < 3) ring.push(`${dark ? 'dark' : 'light'} armed: ${JSON.stringify(armed)}`);
    }
    await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }]);
    if (ring.length) bad.push(`the banner's focus: ${ring.join('; ')}`);
    // the banner sits in the page's frame, as the demo banner and the tiles do (plan section 3.4; fix round 5)
    const frame = [];
    for (const wd of [1920, 1440, 1024, 390]) {
      await p.setViewport({ width: wd, height: 900, deviceScaleFactor: 1 });
      const fr = await p.evaluate(() => [document.getElementById('ex-resume'), document.getElementById('tiles')].map((el) => { const r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.right)]; }));
      if (fr[0].join() !== fr[1].join()) frame.push(`${wd}: ${fr[0].join('–')} against ${fr[1].join('–')}`);
    }
    if (frame.length) bad.push(`the resume banner outside the page frame: ${frame.join('; ')}`);
    // (at 1280 × 720 and 150%, where Play is below the fold: the focus Discard leaves on it is brought into view)
    await p.setViewport({ width: 853, height: 480, deviceScaleFactor: 1 });
    await p.evaluate(() => window.scrollTo(0, 0));
    await p.click('#ex-resume-discard');
    const dis1 = await p.evaluate(() => [document.getElementById('ex-resume').hidden, document.getElementById('ex-resume-discard').textContent, localStorage.getItem('zed.exercise') != null]);
    const disSaid = await p10Said(p);
    if (disSaid.text !== 'Press again to discard' || !disSaid.exposed) bad.push(`the armed Discard said ${JSON.stringify(disSaid)}`);
    await p.click('#ex-resume-discard');
    // Play in view with its focus ring (2 px outline 2 px out: 4 px clear of the window's edge), and the confirmation's
    // words gone from #ex-status (final fix round)
    const dis2 = await p.evaluate(() => { const a = document.activeElement, r = a.getBoundingClientRect();
      return [document.getElementById('ex-resume').hidden, localStorage.getItem('zed.exercise'), a.id, r.top >= 3 && r.bottom <= window.innerHeight - 3, history.scrollRestoration]; });
    const disSaid2 = await p10Said(p);
    await p.setViewport(VIEW.desktop);
    if (dis1[0] || dis1[1] !== 'Press again to discard' || !dis1[2] || !dis2[0] || dis2[1] !== null || dis2[2] !== 'btn-play' || !dis2[3] || dis2[4] !== 'auto') bad.push(`Discard: ${JSON.stringify(dis1)} then ${JSON.stringify(dis2)}`);
    if (disSaid2.text !== '' || !disSaid2.exposed) bad.push(`#ex-status after Discard: ${JSON.stringify(disSaid2)}`);
    // no offer, the scroll restoring on again (fix round 7): each reload from "manual", as a page with a saved exercise
    // leaves it; a saved text that does not decode, then a record saved (the offer, "manual") and Left in another tab
    // (gone from the shared storage) before the next reload
    const sr = [];
    for (const [what, val, want] of [['undecodable', 'ZED-EXERCISE 1\nnot a record', 'auto'], ['saved', text, 'manual'], ['Left elsewhere', null, 'auto']]) {
      await p.evaluate((v) => { history.scrollRestoration = 'manual'; if (v == null) localStorage.removeItem('zed.exercise'); else localStorage.setItem('zed.exercise', v); }, val);
      await p.reload({ waitUntil: 'load' });
      await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
      const r = await p.evaluate(() => [history.scrollRestoration, !document.getElementById('ex-resume').hidden]);
      if (r[0] !== want || r[1] !== (want === 'manual')) sr.push(`${what}: ${r[0]}, offer ${r[1]}`);
    }
    if (sr.length) bad.push(`scroll restoring with no offer: ${sr.join('; ')}`);
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    // paste-to-resume, through the setup drawer's "Open a plan or record"
    const paste = async (t) => {
      await p.click('#btn-setup');
      await waitFor(p, () => !document.getElementById('setup').hidden);
      await sleep(400);   // the drawer's entrance and its first focus settle
      await p.click('#ex-open');
      await p.evaluate((x) => { document.getElementById('ex-paste').value = x; }, t);
      await p.click('#ex-paste-open');
      return p.evaluate(() => ({ masked: (document.querySelector('#ex-sheet-body .ex-masked') || {}).textContent || '', box: !!document.getElementById('ex-paste') }));
    };
    // a refused paste (one character changed): the reason shown and said, and the pasted text gone from the box (it may
    // hold unplayed injects, on the projector), as an accepted one's is (fix round 7)
    let at = Math.floor(text.length / 2);
    while (!/[A-Za-z0-9]/.test(text[at])) at++;
    await paste(text.slice(0, at) + (text[at] === 'A' ? 'B' : 'A') + text.slice(at + 1));
    const rf = await p.evaluate(() => { const m = document.getElementById('ex-paste-msg'), ta = document.getElementById('ex-paste');
      return { box: ta ? ta.value : null, msg: m && !m.hidden ? m.textContent : '', masked: !!document.querySelector('#ex-sheet-body .ex-masked') }; });
    const rfSaid = await p10Said(p);
    if (rf.box !== '' || !/^This record /.test(rf.msg) || rf.masked || rfSaid.text !== rf.msg || !rfSaid.exposed) bad.push(`a refused paste: ${JSON.stringify(Object.assign(rf, { box: rf.box && rf.box.length, said: rfSaid }))}`);
    await p.keyboard.press('Escape');
    const m = await paste(text);
    await p.click('#ex-resume-rec');
    await waitFor(p, () => window.ZedDebug.exercise.state.lock);
    const e1 = await shaDesk();
    if (m.masked !== 'Record pasted: Smoke exercise, week 2' || m.box || e1.ph !== 'decide' || e1.sha !== d0.sha || e1.day !== d0.day) bad.push(`paste-to-resume: "${m.masked}", ${e1.ph} day ${e1.day}, history ${e1.sha === d0.sha}`);
    // a staged decision is written within the save's 400 ms when the page goes: a reload 100 ms after Stage resumes with
    // it (pagehide), and a page hidden right after Stage has it saved at once (visibilitychange; fix round 7)
    const stage = (r) => p.evaluate((x) => window.ZedDebug.exercise.stage({ role: 'health', kind: 'hm.guidance', text: x, reason: x }).ok, r);
    const st1 = await stage('Before a reload');
    await sleep(100);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
    await p.evaluate(() => window.ZedDebug.pause());
    await p.click('#ex-resume-go');
    await waitFor(p, () => window.ZedDebug.exercise.state.lock);
    const fl1 = await p.evaluate(() => window.ZedDebug.exercise.recordObj.session.staged.map((d) => d.reason).join('|'));
    const st2 = await stage('Before the page is hidden');
    const fl2 = await p.evaluate(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
      delete document.visibilityState;
      const d = window.ZExercise.decode(localStorage.getItem('zed.exercise'), { adapter: window.ZExercise.adapter(window.ZSim, window.ZOfficial), world: window.ZedDebug.world });
      return d.record ? d.record.session.staged.map((x) => x.reason).join('|') : 'refused';
    });
    if (!st1 || !st2 || fl1 !== 'Before a reload' || fl2 !== 'Before a reload|Before the page is hidden') bad.push(`the staged decisions saved on leaving the page: after a reload "${fl1}", hidden "${fl2}"`);
    await p.click('#ex-leave');
    await p.click('#ex-leave');
    await waitFor(p, () => !window.ZedDebug.exercise.state.lock);
    await p.evaluate(() => window.ZedDebug.pause());
    await paste(forged);
    await p.click('#ex-resume-rec');
    await sleep(300);
    const f = await p.evaluate(() => ({ lock: window.ZedDebug.exercise.state.lock, msg: document.getElementById('ex-paste-msg').textContent }));
    if (f.lock || f.msg !== 'This record does not replay on this page (week 1 differs). It was saved in another browser (gecko); resume it there.') bad.push(`the altered record: ${JSON.stringify(f)}`);
    note = `resumed on day ${a1.day}, ${b1.day} and ${c1.day}; pasted to day ${e1.day}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  const q = await p10Open(ctx, 'p10-persist-blocked', () => {
    const t = () => { throw new Error('storage blocked'); };
    Storage.prototype.setItem = t; Storage.prototype.getItem = t; Storage.prototype.removeItem = t;
  });
  try {
    await q.evaluate(() => window.ZedDebug.pause());
    await p10Start(q, P10_UAE);
    const s = await q.evaluate(() => [document.getElementById('ex-desk-saved').textContent, document.getElementById('ex-store-note').textContent, window.ZedDebug.exercise.state.store, history.scrollRestoration]);
    const want = 'This browser blocks saving: copy the record at the end of each week.';
    if (s[0] !== want || s[1] !== want || s[2] !== false || s[3] !== 'auto') bad.push(`blocked storage: ${JSON.stringify(s)}`);
  } finally {
    if (!noErrors(q)) bad.push('blocked: errors' + errNote(q));
    await q.close();
  }
  check('[p10-persist] U10-10: a reload after an inject and after the commit resumes the same state; a reload during play returns to the boundary; Discard takes two presses; paste-to-resume; an altered record from another browser refused with the browser note; blocked storage noted',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-12: non-interference. Opening the planner, rehearsing, finding a scenario and closing leaves a scenario's day-60
// history and #code-input as on a page that never opened it, and the live run gains no own property; a page built
// without src/exercise.js hides the entry and fog's toggle still works; after a 2-turn exercise and Leave, a New outbreak
// from setup is the fresh page's, and every lock is released and every label restored. Fix round 7 (R-F): after Leave
// and that New outbreak, every element of the page's markup carries the attributes it carries on a fresh page that ran
// the same New outbreak (Play's title included), and #ex-status still speaks.
// The attributes of every element of src/index.html's markup (by id), and of <html> and <body>, as "name=value" lists.
const p10Attrs = (page, ids) => page.evaluate((list) => {
  const one = (el) => (el ? [...el.attributes].map((a) => `${a.name}=${a.value}`).sort().join(' ') : '(absent)');
  const out = { html: one(document.documentElement), body: one(document.body) };
  for (const id of list) out['#' + id] = one(document.getElementById(id));
  return out;
}, ids);
// From the demo: the panel opened and closed, then a New outbreak of `code` from the setup drawer, paused on day 60.
async function p10NewOutbreak(page, code) {
  await page.evaluate(() => window.ZedDebug.select('076'));
  await page.evaluate(() => document.getElementById('cp-close').click());
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await page.evaluate((x) => { const i = document.getElementById('code-input'); i.value = x; }, code);
  await page.click('#code-load');
  await page.click('#btn-start');
  await waitFor(page, () => !document.body.classList.contains('is-demo') && document.getElementById('setup').hidden);
  await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(60); });
  await p10Blur(page);
}
async function p10BuildNoExercise() {
  const { build, REALISM_FILE } = await import(pathToFileURL(path.join(ROOT, 'build.mjs')).href);
  const { buildZData } = await import(pathToFileURL(path.join(ROOT, 'tools', 'zdata.mjs')).href);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-smoke-noex-'));
  try {
    await mkdir(path.join(dir, 'src'), { recursive: true });
    for (const f of ['index.html', 'styles.css', 'sim.js', 'official.js', 'app.js']) await copyFile(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
    try {
      await mkdir(path.dirname(path.join(dir, REALISM_FILE)), { recursive: true });
      await copyFile(path.join(ROOT, REALISM_FILE), path.join(dir, REALISM_FILE));
    } catch (e) { /* no scores file: the page carries none */ }
    const zdata = await buildZData({ root: ROOT, quiet: true });
    await build({ root: dir, outFile: path.join(dir, 'dist', 'index.html'), zdata, quiet: true });
    return { dir, url: pathToFileURL(path.join(dir, 'dist', 'preview.html')).href };
  } catch (e) {
    await rm(dir, { recursive: true, force: true });
    throw e;
  }
}
async function p10NonInterference(browser) {
  const bad = [];
  let note = '';
  const day60 = (page, code) => page.evaluate(async (c) => ({ sha: await window.__simSha(window.ZedDebug.sim), day: window.ZedDebug.sim.day, code: document.getElementById('code-input').value, hash: decodeURIComponent(location.hash) }), code);
  const ctxA = await browser.createBrowserContext(), ctxB = await browser.createBrowserContext();
  const ids = [...(await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  let A = null, code = '', attrs0 = null;
  try {
    const a = await openPage(ctxA, 'p10-fresh', { view: VIEW.desktop });
    try {
      await installFogHelpers(a);
      code = await scenarioCode(a, '076', 'lurker', 5);
      await loadCode(a, code);
      await a.evaluate(() => window.ZedDebug.runTo(60));
      A = await day60(a, code);
      if (!noErrors(a)) bad.push('fresh page: errors' + errNote(a));
    } finally { await a.close(); }
    // a fresh page's attributes after the same New outbreak as the one after Leave below
    const a2 = await openPage(ctxA, 'p10-fresh-attrs', { view: VIEW.desktop });
    try {
      await a2.evaluate(() => window.ZedDebug.pause());
      await p10NewOutbreak(a2, code);
      attrs0 = await p10Attrs(a2, ids);
      if (!noErrors(a2)) bad.push('fresh page (attributes): errors' + errNote(a2));
    } finally { await a2.close(); }
    const b = await openPage(ctxB, 'p10-planner-closed', { view: VIEW.desktop });
    try {
      await installFogHelpers(b);
      await b.evaluate(() => window.ZedDebug.pause());
      const k0 = await b.evaluate(() => ({ keys: Object.keys(window.ZedDebug.sim).join(','), code: document.getElementById('code-input').value }));
      await b.click('#btn-setup');
      await waitFor(b, () => !document.getElementById('setup').hidden);
      const entry = await b.evaluate(() => { const s = document.getElementById('setup-ex'); return !s.hidden && s.previousElementSibling && s.previousElementSibling.id === 'btn-start'; });
      if (!entry) bad.push('the "Tabletop exercise" block is not after #btn-start');
      await b.click('#ex-plan');
      await b.click('input[name="ex-pl-src"][value="code"]');
      await p10Set(b, '#ex-pl-code', await scenarioCode(b, '356', 'lurker', 3));
      await b.select('#ex-pl-home', '784');
      await b.click('#ex-pl-rehearse');
      await waitFor(b, () => /The exercise runs from day/.test(document.getElementById('ex-pl-facts').textContent), null, 20000);
      const start = await b.evaluate(() => +(document.getElementById('ex-pl-facts').textContent.match(/runs from day (\d+)/) || [0, -1])[1]);
      await b.click('#ex-pl-find');
      await waitFor(b, () => document.getElementById('ex-pl-find').textContent !== 'Stop', null, 3000);
      if (await b.evaluate(() => document.getElementById('ex-pl-find').textContent === 'Stop')) await b.click('#ex-pl-find');
      const r = await b.evaluate(() => ({ sheet: window.ZedDebug.exercise.state.sheet, tried: document.getElementById('ex-pl-findst').textContent, found: document.querySelectorAll('#ex-pl-found li').length }));
      r.start = start;
      await b.keyboard.press('Escape');
      const k1 = await b.evaluate(() => ({ keys: Object.keys(window.ZedDebug.sim).join(','), code: document.getElementById('code-input').value, open: !document.getElementById('ex-sheet').hidden, lock: window.ZedDebug.exercise.state.lock }));
      if (r.sheet !== 'plan' || !(r.start > 0) || !(r.found > 0 || /^(Trying seed|No seed)/.test(r.tried)) || k1.open || k1.lock || k1.keys !== k0.keys || k1.code !== k0.code) bad.push(`the planner: ${JSON.stringify(r)}, ${JSON.stringify(k1)}`);
      await loadCode(b, code);
      await b.evaluate(() => window.ZedDebug.runTo(60));
      const B = await day60(b, code);
      if (B.sha !== A.sha || B.code !== A.code || B.day !== 60) bad.push(`after the planner: day-60 history ${B.sha === A.sha ? 'same' : 'differs'}, code ${B.code} vs ${A.code}`);
      if (!noErrors(b)) bad.push('planner page: errors' + errNote(b));
    } finally { await b.close(); }
    // a 2-turn exercise, Leave, then a New outbreak from setup
    const c = await openPage(ctxB, 'p10-after-leave', { view: VIEW.desktop });
    try {
      await installFogHelpers(c);
      await c.evaluate(() => window.ZedDebug.pause());
      const fog0 = await c.evaluate(() => localStorage.getItem('zed.fog'));
      await p10Start(c, P10_UAE, { weeks: 2 });
      // a country panel during the exercise (its orders become proposals, with their reasons as titles)
      await c.evaluate(() => window.ZedDebug.select('682'));
      await waitFor(c, () => document.getElementById('cp-name').textContent === 'Saudi Arabia');
      await c.evaluate(() => document.getElementById('cp-close').click());
      await p10CommitNone(c);
      await p10Play(c);
      await p10CommitNone(c);
      await p10Play(c);
      const ended = await c.evaluate(() => window.ZedDebug.exercise.state.phase);
      await c.keyboard.press('Escape');
      await c.click('#ex-leave');
      await c.click('#ex-leave');
      await waitFor(c, () => !window.ZedDebug.exercise.state.lock);
      await c.evaluate(() => window.ZedDebug.pause());
      const L = await c.evaluate(() => {
        window.ZedDebug.select('076');
        const vis = (id) => { const el = document.getElementById(id); return !!el && !el.closest('[hidden]') && el.getClientRects().length > 0; };
        return { lock: window.ZedDebug.exercise.state.lock, demo: document.body.classList.contains('is-demo'), odds: vis('odds'), resp: vis('response'), start: vis('cp-start'), strain: vis('cp-strain'),
          setup: document.getElementById('btn-setup').textContent, exp: document.getElementById('btn-setup').getAttribute('aria-expanded'), stamp: document.getElementById('fog-stamp').textContent,
          tile: document.getElementById('ts-day').textContent, step: vis('btn-step'), stored: localStorage.getItem('zed.fog'), saved: localStorage.getItem('zed.exercise') };
      });
      if (ended !== 'reveal' || L.lock || !L.demo || !L.odds || !L.resp || !L.start || !L.strain || L.setup !== 'New outbreak' || L.exp !== 'false' || L.stamp !== 'Official figures' ||
        !/^Began in /.test(L.tile) || !L.step || L.stored !== fog0 || L.saved !== null) bad.push(`after Leave: ${ended}, ${JSON.stringify(L)}`);
      await c.evaluate(() => document.getElementById('cp-close').click());
      await p10NewOutbreak(c, code);
      const C = await day60(c, code);
      if (C.sha !== A.sha || C.code !== A.code || C.hash !== '#' + code) bad.push(`New outbreak after Leave: day-60 history ${C.sha === A.sha ? 'same' : 'differs'}, hash ${C.hash}`);
      // no attribute is left over from the exercise (Play's title, a lock's disabled or inert, a label): the markup's
      // elements as on the fresh page; and #ex-status still reaches assistive technology
      const attrs1 = await p10Attrs(c, ids), diff = Object.keys(attrs0).filter((k) => attrs0[k] !== attrs1[k]);
      if (diff.length) bad.push(`attributes after Leave unlike a fresh page's: ${diff.slice(0, 3).map((k) => `${k} "${attrs1[k]}" (fresh "${attrs0[k]}")`).join('; ')}`);
      const said = await p10Said(c);
      if (!said.exposed || said.text !== '') bad.push(`#ex-status after Leave (exposed, and empty of the exercise's words): ${JSON.stringify(said)}`);
      const fe = await c.evaluate(() => { window.ZedDebug.setFog(true); const e = window.ZedDebug.fogEvents(window.ZedDebug.sim.day).some((x) => x.type === 'outbreak'); window.ZedDebug.setFog(false); return e; });
      if (!fe) bad.push('`outbreak` is not visible in fog after Leave');
      await p10Blur(c);
      const d0 = await c.evaluate(() => window.ZedDebug.sim.day);
      await c.keyboard.press('.');
      const d1 = await c.evaluate(() => window.ZedDebug.sim.day);
      await c.keyboard.press('f');
      const fon = await c.evaluate(() => window.ZedDebug.fog.on);
      await c.keyboard.press('f');
      await c.keyboard.press('s');
      const so = await c.evaluate(() => !document.getElementById('setup').hidden);
      await c.keyboard.press('Escape');
      await c.evaluate(() => { window.__r = window.ZedDebug.sim; });
      await p10Blur(c);
      await c.keyboard.press('n');
      const nn = await c.evaluate(() => window.ZedDebug.sim !== window.__r);
      await c.evaluate(() => { window.ZedDebug.pause(); window.__r = window.ZedDebug.sim; });
      await p10Blur(c);
      await c.keyboard.press('r');
      const rr = await c.evaluate(() => window.ZedDebug.sim !== window.__r);
      if (d1 !== d0 + 1 || !fon || !so || !nn || !rr) bad.push(`keys after Leave: "." ${d0}→${d1}, F ${fon}, S ${so}, N ${nn}, R ${rr}`);
      note = `day-60 history ${A.sha.slice(0, 12)} on a fresh page, after the planner and after an exercise; code ${A.code}`;
      if (!noErrors(c)) bad.push('after Leave: errors' + errNote(c));
    } finally { await c.close(); }
  } finally {
    await ctxA.close();
    await ctxB.close();
  }
  // a build without src/exercise.js: the entry hidden, fog's toggle unchanged (U6-1's clicks)
  const nb = await p10BuildNoExercise();
  const ctxC = await browser.createBrowserContext();
  try {
    const n = await openPage(ctxC, 'p10-no-module', { view: VIEW.desktop, url: nb.url });
    try {
      await n.evaluate(() => window.ZedDebug.pause());
      const s0 = await n.evaluate(() => ({ mod: typeof window.ZExercise, entry: document.getElementById('setup-ex').hidden, avail: window.ZedDebug.exercise.state.avail }));
      await n.click('#btn-fog');
      const on = await n.evaluate(() => [window.ZedDebug.fog.active, document.getElementById('btn-fog').getAttribute('aria-pressed')]);
      await n.click('#btn-fog');
      const off = await n.evaluate(() => [window.ZedDebug.fog.active, document.getElementById('btn-fog').getAttribute('aria-pressed')]);
      if (s0.mod !== 'undefined' || !s0.entry || s0.avail || on.join() !== 'true,true' || off.join() !== 'false,false') bad.push(`without the module: ${JSON.stringify(s0)}, fog ${on} then ${off}`);
      if (!noErrors(n)) bad.push('without the module: errors' + errNote(n));
    } finally { await n.close(); }
  } finally {
    await ctxC.close();
    await rm(nb.dir, { recursive: true, force: true });
  }
  check('[p10-noninterference] U10-12: the planner opened, rehearsed and closed leaves the day-60 history, #code-input and the run as on a fresh page; a page without src/exercise.js hides the entry and keeps fog\'s toggle; after an exercise and Leave every lock is released and every label restored',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// Step 4 (plan section 6): U10-1 (the entry and the planner), U10-4 (injects), U10-5 (the ministry's count, going public, shared
// figures), U10-7 (the leak scan and the visibility rule's parity), U10-8 (the reveal and the report), U10-9 (Copy and
// Save), U10-11 (layout and access) and U10-13 (strings).
// The clipboard, replaced: it keeps what is written (window.__clip), or rejects every write.
const p10Clip = (page, reject) => page.evaluate((rej) => {
  window.__clip = null;
  const c = { writeText: (t) => { if (rej) return Promise.reject(new Error('blocked')); window.__clip = t; return Promise.resolve(); } };
  Object.defineProperty(navigator, 'clipboard', { value: c, configurable: true });
}, !!reject);
const p10T = (page, key, p) => page.evaluate((k, q) => window.ZExercise.t(k, q), key, p || null);
// #ex-status as assistive technology meets it, after exSay's beat: its words, and whether it is exposed (not hidden, not
// display: none or visibility: hidden, in no hidden, aria-hidden or inert subtree) and polite (role status), with or
// without an exercise (R-F, fix round 7).
const p10Said = (page) => page.evaluate(() => new Promise((ok) => setTimeout(() => {
  const el = document.getElementById('ex-status'), cs = getComputedStyle(el);
  ok({ text: el.textContent, exposed: !el.closest('[hidden], [aria-hidden="true"], [inert]') && cs.display !== 'none' && cs.visibility !== 'hidden' &&
    el.getAttribute('role') === 'status' && (el.getAttribute('aria-live') || 'polite') === 'polite' });
}, 250)));
// A field set as a person sets it: its value, then input and change.
const p10Set = (page, sel, v) => page.evaluate((s, x) => { const el = document.querySelector(s); el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v);
// "No change this week" and Play, until the reveal (each turn one week).
async function p10ToEnd(page) {
  for (let k = 0; k < 12 && (await p10State(page)).phase !== 'reveal'; k++) { await p10CommitNone(page); await p10Play(page); }
  return (await p10State(page)).phase === 'reveal';
}
// The report on screen once its baseline is computed.
async function p10Aar(page) {
  await page.click('#ex-rv-aar');
  return waitFor(page, () => { const a = window.ZedDebug.exercise.aar(); return !!a && a.base && !a.busy && window.ZedDebug.exercise.state.sheet === 'report'; }, null, 30000);
}
// The report built from a replay of a copied record, inside the page (U10-8): the same sections, and the on-demand ones
// asked for (leave-one-out of a decision, the continuation).
const p10ReplayAar = (page, text, o) => page.evaluate((t, o) => {
  const X = window.ZExercise, w = window.ZedDebug.world, A = X.adapter(window.ZSim, window.ZOfficial), d = X.decode(t, { adapter: A, world: w });
  if (!d.record) return { error: JSON.stringify(d.error) };
  const rp = X.replay(A, w, d.record), base = X.replay(A, w, d.record, { skip: X.SKIP_BASELINE }), input = { adapter: A, world: w, record: d.record, exercise: rp, baseline: base };
  if (o.loo != null) input.loo = [{ seq: o.loo, result: X.replay(A, w, d.record, { skip: X.skipOne(o.loo) }) }];
  if (o.next) { const c = X.continuation(A, rp); while (!c.sim.outcome) A.step(c.sim, c.obs); input.next = c; }
  return { text: X.aarText(X.aar(input), window.ZedDebug.exercise.fmt()), div: rp.divergence, verify: X.verify(A, w, d.record).ok, summary: !!d.record.session.summary,
    endSum: !!(d.record.session.end && d.record.session.end.sum) };
}, text, o || {});

// U10-1: the entry and the planner. The "Tabletop exercise" block after #btn-start (the drawer still opens on
// #pz-select); a Country cell planned in the form, its automatic start against a hand computation, the rehearsal's
// facts; a plan whose run ends before its start refused; the warning with denial off; Copy plan; the briefing's cards
// in order with the statement verbatim (on the planner too); a pasted plan's "Start this plan" straight to the briefing
// with the paste box masked; the guide's third g-what paragraph, the statement verbatim, and its 9 sections. Fix round 7
// (R-F): the planner's rehearsal result and its refusal, from the setup drawer with no exercise, reach assistive
// technology through #ex-status.
async function p10PlannerChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-planner', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Clip(p, false);
    const USE = await p.evaluate(() => window.ZExercise.USE);
    await p.click('#btn-guide');
    await sleep(300);
    const g = await p.evaluate(() => ({ use: (document.querySelector('#guide-body .g-use') || {}).textContent || '', secs: document.querySelectorAll('#guide-body .g-sec').length,
      inWhat: !!document.querySelector('#g-what .g-use') }));
    await p.keyboard.press('Escape');
    if (!g.use.startsWith(USE + ' ') || g.secs !== 9 || !g.inWhat) bad.push(`the guide: ${g.secs} sections, g-use in g-what ${g.inWhat}, starts with the statement ${g.use.startsWith(USE)}`);
    await p.click('#btn-setup');
    await waitFor(p, () => !document.getElementById('setup').hidden);
    await sleep(400);
    const e = await p.evaluate(() => { const s = document.getElementById('setup-ex');
      return { after: s.previousElementSibling ? s.previousElementSibling.id : '', focus: document.activeElement ? document.activeElement.id : '',
        text: [...s.querySelectorAll('h3, p, button')].map((x) => x.textContent).join(' | '), shown: !s.hidden }; });
    if (!e.shown || e.after !== 'btn-start' || e.focus !== 'pz-select' || e.text !== 'Tabletop exercise | For training and exercises, not forecasting. | Plan an exercise | Open a plan or record')
      bad.push(`the entry: ${JSON.stringify(e)}`);
    await p.click('#ex-plan');
    await waitFor(p, () => window.ZedDebug.exercise.state.sheet === 'plan');
    const code = await scenarioCode(p, '356', 'lurker', 3);
    const s0 = await p.evaluate(() => ({ use: (document.querySelector('#ex-sheet-body > .ex-use') || {}).textContent, stamp: document.getElementById('ex-sheet-stamp').textContent,
      steps: [...document.querySelectorAll('#ex-pl legend')].map((l) => l.textContent).join('|'), ph: window.ZedDebug.exercise.state.phase }));
    if (s0.use !== USE || s0.stamp !== await p10T(p, 'planner.stamp') || s0.ph !== 'plan' ||
      s0.steps !== '1. Scenario|2. Cell|3. Teams|4. Timing|5. Injects|6. Disclosure|7. Review') bad.push(`the planner: ${JSON.stringify(Object.assign(s0, { use: s0.use === USE }))}`);
    await p.click('input[name="ex-pl-src"][value="code"]');
    await p10Set(p, '#ex-pl-code', code);
    await p.select('#ex-pl-home', '784');
    await p10Set(p, '#ex-pl-weeks', '4');
    await p10Set(p, '#ex-pl-title', 'Planner exercise');
    await p.click('#ex-pl-rehearse');
    await waitFor(p, () => /The exercise runs from day/.test(document.getElementById('ex-pl-facts').textContent), null, 20000);
    // the start rule by hand: max(the first report anywhere, the home's first true infection − 14)
    const hand = await p.evaluate((c) => {
      const Z = window.ZSim, w = window.ZedDebug.world, dec = Z.decode(c), i = w.indexOf(dec.patientZero), h = w.indexOf('784');
      const s = Z.createSim(w, Object.assign({}, Z.DEFAULT_PARAMS, dec.params), dec.seed >>> 0, { history: true });
      s.seedOutbreak(dec.patientZero, 5, w.split && w.split[i] === 1 ? { region: Number.isInteger(dec.region) ? dec.region : Z.defaultRegion(w, dec.patientZero) } : undefined);
      const o = window.ZOfficial.observe(s);
      while (s.day < 400 && !s.outcome) { if (!s.step(1)) break; o.sample(); }
      let first = -1;
      for (let d = 0; d <= s.day; d++) if (o.world.reporting[d] > 0) { first = d; break; }
      const hf = s.state.firstDay[h];
      return { first, hf, start: hf < 0 ? first : Math.max(first, hf - 14) };
    }, code);
    const f1 = await p.evaluate(() => ({ facts: [...document.querySelectorAll('#ex-pl-facts li')].map((x) => x.textContent), lead: document.getElementById('ex-pl-lead').value,
      sum: document.querySelector('#ex-pl .ex-pl-step:last-of-type p').textContent }));
    const want = [`The exercise runs from day ${hand.start} to day ${hand.start + 28}.`, `First official report anywhere: day ${hand.first}`,
      `First true infection in the United Arab Emirates: day ${hand.hf}`];
    if (want.some((x) => !f1.facts.includes(x)) || f1.lead !== '14' || !f1.sum.startsWith(`Planner exercise: Country cell: the government of the United Arab Emirates, 4 weeks from day ${hand.start}`))
      bad.push(`the rehearsal: ${JSON.stringify(f1.facts.slice(0, 3))}, lead ${f1.lead}, "${f1.sum}" (by hand ${JSON.stringify(hand)})`);
    const said1 = await p10Said(p);
    if (said1.text !== want[0] || !said1.exposed) bad.push(`the rehearsal said ${JSON.stringify(said1)}`);
    // the warning with denial off (the rehearsal's hooks)
    await p.evaluate(() => window.ZedDebug.exercise.hooks({ denial: false }));
    await p.click('#ex-pl-rehearse');
    await waitFor(p, () => /Denial is off/.test(document.getElementById('ex-pl-facts').textContent), null, 20000);
    const w6 = await p.evaluate(() => document.getElementById('ex-pl-facts').innerText);
    if (!w6.includes('Denial is off in this scenario: going public and a cover-up admission are not available.') || !w6.includes('Not available: denial is off in this scenario.')) bad.push(`denial off: ${w6.slice(0, 200)}`);
    await p.evaluate(() => window.ZedDebug.exercise.hooks(null));
    // Copy plan, then Start: the briefing
    await p.click('#ex-pl-copy');
    await waitFor(p, () => !!window.__clip, null, 20000);
    const plan = await p.evaluate(() => window.__clip);
    if (!plan || !plan.startsWith('ZED-EXERCISE 1\n' + USE + '\n')) bad.push('Copy plan: ' + String(plan).slice(0, 40));
    await p.click('#ex-pl-start');
    await waitFor(p, () => window.ZedDebug.exercise.state.sheet === 'brief', null, 20000);
    const cardsOf = () => p.evaluate(() => ({ ph: window.ZedDebug.exercise.state.phase, day: window.ZedDebug.sim.day,
      heads: [...document.querySelectorAll('#ex-sheet-body .ex-card h3')].map((x) => x.textContent).join('|'),
      use: (document.querySelector('#ex-sheet-body .ex-card:first-of-type .ex-use') || {}).textContent, begin: !!document.getElementById('ex-begin') }));
    const b1 = await cardsOf();
    if (b1.ph !== 'brief' || b1.day !== hand.start || b1.heads !== 'The exercise|Your cell and roles|How a turn works|Objectives and rules' || b1.use !== USE || !b1.begin)
      bad.push(`the briefing: ${JSON.stringify(Object.assign(b1, { use: b1.use === USE }))}`);
    // a pasted plan: masked, then "Start this plan" straight to the briefing
    await p.keyboard.press('Escape');
    await p.click('#ex-leave');
    await p.click('#ex-leave');
    await waitFor(p, () => !window.ZedDebug.exercise.state.lock);
    await p.evaluate(() => window.ZedDebug.pause());
    await p.click('#btn-setup');
    await waitFor(p, () => !document.getElementById('setup').hidden);
    await sleep(400);
    await p.click('#ex-open');
    await p.evaluate((x) => { document.getElementById('ex-paste').value = x; }, plan);
    await p.click('#ex-paste-open');
    const m = await p.evaluate(() => ({ masked: (document.querySelector('#ex-sheet-body .ex-masked') || {}).textContent || '', box: !!document.getElementById('ex-paste'),
      body: document.getElementById('ex-sheet-body').innerText.includes('ZED-EXERCISE') }));
    await p.click('#ex-start-plan');
    await waitFor(p, () => window.ZedDebug.exercise.state.sheet === 'brief', null, 20000);
    const b2 = await cardsOf();
    if (m.masked !== 'Plan pasted: Planner exercise, 0 injects' || m.box || m.body || b2.ph !== 'brief' || b2.day !== hand.start || b2.use !== USE) bad.push(`"Start this plan": ${JSON.stringify(m)}, ${b2.ph} day ${b2.day}`);
    await p.keyboard.press('Escape');
    // a plan whose run ends before its start is refused: a scenario that ends early, its start chosen after the end
    const early = await p.evaluate(() => {
      const Z = window.ZSim, w = window.ZedDebug.world;
      for (const preset of ['sprinter', 'revenant', 'shambler']) for (let seed = 1; seed <= 6; seed++) {
        const params = Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS[preset].params), s = Z.createSim(w, params, seed, { history: false });
        s.seedOutbreak('076', 5, w.split && w.split[w.indexOf('076')] === 1 ? { region: Z.defaultRegion(w, '076') } : undefined);
        while (!s.outcome && s.day < 600) if (!s.step(1)) break;
        if (s.outcome && s.outcome.day < 600) return { code: Z.encode({ patientZero: '076', seed, params }), day: s.outcome.day };
      }
      return null;
    });
    await p.click('#ex-leave');
    await p.click('#ex-leave');
    await waitFor(p, () => !window.ZedDebug.exercise.state.lock);
    await p.evaluate(() => window.ZedDebug.pause());
    if (!early) bad.push('no scenario ends before day 600');
    else {
      await p.click('#btn-setup');
      await waitFor(p, () => !document.getElementById('setup').hidden);
      await sleep(400);
      await p.click('#ex-plan');
      await p.click('input[name="ex-pl-src"][value="code"]');
      await p10Set(p, '#ex-pl-code', early.code);
      await p.click('input[name="ex-pl-rule"][value="chosen"]');
      await p10Set(p, '#ex-pl-day', String(early.day + 1));
      await p.click('#ex-pl-start');
      await waitFor(p, () => !document.getElementById('ex-pl-msg').hidden, null, 20000);
      const r = await p.evaluate(() => ({ msg: document.getElementById('ex-pl-msg').textContent, lock: window.ZedDebug.exercise.state.lock, sheet: window.ZedDebug.exercise.state.sheet }));
      r.said = await p10Said(p);
      if (r.lock || r.sheet !== 'plan' || r.msg !== `The run ends on day ${early.day}, before the exercise would start. Choose another start or scenario.` || r.said.text !== r.msg || !r.said.exposed)
        bad.push(`a plan ending before its start: ${JSON.stringify(r)}`);
      await p.keyboard.press('Escape');
    }
    note = `start day ${hand.start} (first report ${hand.first}, the home's first infection ${hand.hf}, lead 14)${early ? `; a run ending on day ${early.day} refused` : ''}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-planner] U10-1: the "Tabletop exercise" block after #btn-start; the planner\'s steps, rehearsal facts and automatic start (by hand); a run ending before the start refused; the warning with denial off; Copy plan; the briefing\'s cards with the statement; a pasted plan starts at the briefing, masked; the guide\'s g-use paragraph and 9 sections',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-4: injects. Every kind's room text and effect, issued from opaque labels ("Inject 1 of 9 due"); the audience and a
// silent inject; a live inject flagged; the cover-up's three branches (an admission, the neutral line, the public
// refusal); an import never says "Patient zero", and after the reveal the true map (its callout too) says "Seeded by the
// facilitator".
const P10_INJ = [
  { week: 1, kind: 'news', text: 'Hospitals report unusual admissions', audience: 'border', truth: 'true' },
  { week: 1, kind: 'leak', key: '586' },
  { week: 1, kind: 'silence', key: '682' },
  { week: 1, kind: 'order', key: '512', value: 'air:closed' },
  { week: 1, kind: 'posture', value: 'surveillance:2' },
  { week: 1, kind: 'coverup', key: '784' },
  { week: 1, kind: 'coverup', key: '242' },
  { week: 1, kind: 'coverup', key: '356' },
  { week: 1, kind: 'news', text: 'A quiet item', announced: false },
  { week: 2, kind: 'import', key: '242', n: 1000 },
];
const p10Items = (page, role) => page.evaluate((r) => {
  if (r) document.getElementById('ex-tab-' + r).click();
  return [...document.querySelectorAll('#ex-brief .ex-bf-items li')].map((li) => li.textContent);
}, role || null);
const p10Pz = (page) => page.evaluate(() => {
  const RX = /patient zero/i, out = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('script, style, [hidden]') || !el.getClientRects().length) continue;
    if (RX.test(n.textContent)) out.push(n.textContent.trim().slice(0, 60));
  }
  for (const el of document.querySelectorAll('[title], [aria-label]')) if (!el.closest('[hidden]')) for (const a of ['title', 'aria-label']) if (RX.test(el.getAttribute(a) || '')) out.push(`${a}: ${el.getAttribute(a).slice(0, 60)}`);
  return out;
});
async function p10InjectChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-injects', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 2, injects: P10_INJ });
    const f0 = await p.evaluate(() => ({ label: document.getElementById('ex-inj-label').textContent, next: document.getElementById('ex-issue-next').disabled,
      all: document.getElementById('ex-issue-all').disabled, text: document.getElementById('ex-fac').innerText }));
    const secret = ['Pakistan', 'Saudi', 'Oman', 'Fiji', 'India', 'Hospitals report', 'A quiet item', 'Leaked', 'Cover-up', 'Silence', 'Imported', 'posture'];
    const shown = secret.filter((x) => f0.text.includes(x));
    if (f0.label !== 'Inject 1 of 9 due' || f0.next || f0.all || shown.length) bad.push(`the panel before issuing: "${f0.label}", disabled ${f0.next}/${f0.all}, shows ${shown.join(', ')}`);
    await p.click('#ex-issue-all');
    const a = await p.evaluate(() => {
      const D = window.ZedDebug, s = D.sim, acts = D.exercise.recordObj.session.turns[0].acts, by = (id) => acts.find((x) => x.id === id) || {};
      return { n: acts.length, adm: by('i6').out.branch, neu: by('i7').out.branch, ann: [by('i8').out.branch, by('i8').out.applied], order: by('i4').out.applied,
        oman: (s.overrides.get('512') || {}).air, surv: s.params.surveillance, fac: document.getElementById('ex-fac-note').textContent,
        feed: ['Video of attacks in the United Arab Emirates spreads online; the government admits its outbreak', 'Surveillance raised to ×2'].map((x) => document.getElementById('feed').innerText.includes(x)),
        label: document.getElementById('ex-inj-label').textContent };
    });
    if (a.n !== 9 || a.adm !== 'admitted' || a.neu !== 'neutral' || a.ann.join() !== 'announced,false' || !a.order || a.oman !== 'closed' || a.surv !== 2 ||
      a.fac !== 'India has already announced' || a.feed.includes(false) || a.label !== 'No injects due') bad.push(`issued: ${JSON.stringify(a)}`);
    const health = await p10Items(p, 'health'), border = await p10Items(p, 'border');
    const lk = await p.evaluate(() => { const o = window.ZedDebug.exercise.recordObj.session.turns[0].acts.find((x) => x.id === 'i2').out; return o; });
    const fmt = (x) => p.evaluate((v) => window.ZedDebug.exercise.fmt().count(v), x);
    const leak = lk.src === 'own' ? `A leaked ministry report from Pakistan puts active cases at ${await fmt(lk.fig)} as of day ${lk.asOf}`
      : lk.fig > 0 ? `Aid workers in Pakistan estimate about ${await fmt(lk.fig)} people infected` : 'Aid workers in Pakistan see no sign of infection';
    const hw = [leak, 'Reports of hidden attacks in Fiji; the government denies them'];
    if (hw.some((x) => !health.includes(x)) || health.some((x) => /Hospitals report|A quiet item/.test(x)) || !health.some((x) => /^Saudi Arabia (has|last)/.test(x)))
      bad.push(`the ministry's items: ${JSON.stringify(health)}`);
    if (!border.includes('Hospitals report unusual admissions') || border.includes('A quiet item')) bad.push(`the border authority's items: ${JSON.stringify(border)}`);
    // a live inject; its "Facilitator details" disclosure shows its marker, which turns when it opens (R-P, fix round 2)
    await p.click('#ex-new-inject');
    const mk = await p.evaluate(() => {
      const d = document.querySelector('#ex-sheet details.ex-details'), m = () => { const c = getComputedStyle(d.querySelector('summary')); return c.display === 'list-item' ? c.listStyleType : ''; };
      const shut = m();
      d.open = true;
      const open = m();
      d.open = false;
      return { shut, open };
    });
    if (!mk.shut || !mk.open || mk.shut === mk.open || mk.shut === 'none') bad.push(`the details marker, closed and open: ${JSON.stringify(mk)}`);
    await p.type('#ex-i-text', 'Live news item');
    await p.click('#ex-i-issue');
    const lv = await p.evaluate(() => { const acts = window.ZedDebug.exercise.recordObj.session.turns[0].acts, x = acts[acts.length - 1]; return { live: x.live, kind: x.kind, text: x.text, sheet: window.ZedDebug.exercise.state.sheet }; });
    const lvItems = await p10Items(p, 'health');
    if (!lv.live || lv.kind !== 'news' || lv.text !== 'Live news item' || lv.sheet !== '' || !lvItems.includes('Live news item')) bad.push(`the live inject: ${JSON.stringify(lv)}`);
    await p10CommitNone(p);
    await p10Play(p);
    await p.click('#ex-issue-next');
    const im = await p.evaluate(() => {
      const D = window.ZedDebug, acts = D.exercise.recordObj.session.turns[1].acts, x = acts.find((y) => y.id === 'i10') || { out: {} };
      return { applied: x.out.applied, day: D.sim.day, ev: D.sim.events.some((e) => e.type === 'outbreak' && e.key === '242' && e.day === D.sim.day), headline: document.getElementById('headline').textContent };
    });
    const imItems = await p10Items(p, 'health');
    const pz = await p10Pz(p);
    if (!im.applied || !im.ev || !imItems.includes('Unconfirmed reports of infected travellers arriving in Fiji') || pz.length || /patient zero/i.test(im.headline)) bad.push(`the import: ${JSON.stringify(im)}, "Patient zero" in ${pz.slice(0, 2).join(' | ')}`);
    if (!await p10ToEnd(p)) bad.push('the exercise did not end');
    await p.click('#ex-rv-map');
    const tm = await p.evaluate(() => ({ sheet: window.ZedDebug.exercise.state.sheet, map: window.ZedDebug.fog.trueMap }));
    await p.click('#ex-again');
    const tm2 = await p.evaluate(() => ({ sheet: window.ZedDebug.exercise.state.sheet, label: document.getElementById('ex-rv-map').textContent }));
    await p.keyboard.press('Escape');
    if (tm.sheet || !tm.map || tm2.sheet !== 'reveal' || tm2.label !== 'Hide the true map') bad.push(`"Show the true map": ${JSON.stringify(tm)}, reopened ${JSON.stringify(tm2)}`);
    // the feed, the headline, the story markers and the map's callout on the true map: Fiji's arrivals are the
    // facilitator's, never "Patient zero" (the headline is Fiji's import, so the callout points at Fiji; R-F, fix round 1)
    const tf = await p.evaluate(() => {
      const co = document.getElementById('callout'), ls = [document.getElementById('feed').innerText, document.getElementById('headline').textContent].join('\n').split('\n')
        .concat([...document.querySelectorAll('.story-marker')].map((b) => b.getAttribute('aria-label') || ''), co.textContent);
      return { pz: ls.filter((l) => /patient zero/i.test(l) && /Fiji/.test(l)), seeded: ls.filter((l) => /Seeded by the facilitator on day \d+: 1000 people bitten in Fiji/.test(l)).length,
        callout: co.hidden ? null : co.textContent };
    });
    if (tf.pz.length || !tf.seeded || tf.callout !== `Seeded by the facilitator on day ${im.day}: Fiji`) bad.push(`the true map's dispatches: ${JSON.stringify(tf)}`);
    await p.evaluate(() => window.ZedDebug.select('242'));
    await waitFor(p, () => document.getElementById('cp-name').textContent === 'Fiji');
    const og = await p.evaluate(() => document.getElementById('cp-origin').textContent);
    if (og !== `Seeded by the facilitator on day ${im.day}`) bad.push(`Fiji's origin on the true map: "${og}"`);
    // the country panel's route: one from Fiji's import is headed as the facilitator's seeding, one from India as patient
    // zero's; Leave restores the heading (R-F, fix round 2)
    const from = await p.evaluate(() => {
      const w = window.ZedDebug.world, src = window.ZedDebug.sim.state.source, o = {};
      for (let i = 0; i < src.length; i++) { let k = i; for (let g = 0; src[k] >= 0 && g < src.length; g++) k = src[k]; const r = w.countries[k].key; if (k !== i && !o[r]) o[r] = w.countries[i].key; }
      return [o['242'], o['356']];
    });
    const heads = [];
    for (const key of from) {
      await p.evaluate((k) => window.ZedDebug.select(k), key);
      await sleep(150);
      heads.push(await p.evaluate(() => (document.getElementById('cp-route-box').hidden ? null : document.getElementById('cp-route-title').textContent)));
    }
    await p.click('#ex-leave');
    await p.click('#ex-leave');
    await waitFor(p, () => !window.ZedDebug.exercise.state.lock);
    heads.push(await p.evaluate(() => document.getElementById('cp-route-title').textContent));
    if (heads.join('|') !== "Route from the facilitator's seeding|Route from patient zero|Route from patient zero") bad.push(`the route headings from ${from.join(', ')}, then after Leave: ${JSON.stringify(heads)}`);
    note = `9 scheduled and 1 live inject in week 1; Fiji seeded on day ${im.day}; "${og}"; ${tf.seeded} dispatches or markers say so; routes from ${from.join(' and ')}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-injects] U10-4: every inject kind\'s room text and effect from opaque labels; audience, silent and live; the cover-up\'s admission, neutral line and public refusal; an import never says "Patient zero" and the true map, its feed and its markers say "Seeded by the facilitator"',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-5: the ministry's own count ("Not public") equals _knAct and _knAsOf; "Go public now" offered while the home
// denies and refused once it has announced, publishing the home's first report that day; "Share your figures" answered
// by rule at the next boundary (a country that announced shares its count; one that did not has no cases to report).
async function p10MinistryChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-ministry', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 3 });
    const own = await p.evaluate(() => {
      const D = window.ZedDebug, s = D.sim, i = D.world.indexOf('784'), f = D.exercise.fmt(), X = window.ZExercise;
      // the count is the row's figure, at the desk's 20 px (plan section 3.16), and its as-of day the note (R-P, fix round 1)
      const want = s._knPub[i] >= 0 ? [f.count(Math.round(s._knAct[i])), X.t('bf.ownAsOf', { day: s._knAsOf[i], pub: s._knPub[i] })] : [X.t('bf.ownNone'), ''];
      const sec = document.querySelector('#ex-brief .ex-bf-own'), v = sec ? sec.querySelector('dd .ex-v') : null, n = sec ? sec.querySelector('dd .ex-bf-note') : null;
      return { want: want.join(' / '), got: v ? v.textContent + ' / ' + (n ? n.textContent : '') : null, px: v ? parseFloat(getComputedStyle(v).fontSize) : 0,
        chip: sec ? (sec.querySelector('.ex-chip--private') || {}).textContent : null, pub: s._knPub[i] };
    });
    if (own.got !== own.want || own.px < 20 || own.chip !== 'Not public' || !(own.pub >= 0)) bad.push(`the ministry's count: ${JSON.stringify(own)}`);
    await p.select('#ex-f-kind', 'public');
    const g1 = await p.evaluate(() => [document.getElementById('ex-f-stage').disabled, document.getElementById('ex-f-why').hidden]);
    await p.type('#ex-f-reason', 'We know');
    await p.click('#ex-f-stage');
    await p.click('#ex-tab-foreign');
    await p.select('#ex-f-kind', 'req.share');
    await p.select('#ex-f-key', '356');
    await p.type('#ex-f-reason', 'Compare');
    await p.click('#ex-f-stage');
    await p.select('#ex-f-kind', 'req.share');
    await p.select('#ex-f-key', '242');
    await p.type('#ex-f-reason', 'Ask');
    await p.click('#ex-f-stage');
    await p.click('#ex-commit');
    const pb = await p.evaluate(() => { const D = window.ZedDebug, b = D.sim.day, i = D.world.indexOf('784'); return { b, pub: D.obs.view(b).pub[i], ph: D.exercise.state.phase }; });
    if (g1[0] || !g1[1] || pb.ph !== 'ready' || pb.pub !== pb.b) bad.push(`going public: offered ${!g1[0]}, published ${pb.pub} on day ${pb.b}`);
    await p10Play(p);
    const sh = await p.evaluate(() => {
      const D = window.ZedDebug, s = D.sim, b = s.day, f = D.exercise.fmt(), X = window.ZExercise, acts = D.exercise.recordObj.session.turns[1].acts;
      const want = (key) => { const i = D.world.indexOf(key), a = s.state.announceDay[i], N = f.nameStart(key);
        if (!(a >= 0 && a <= b)) return X.t('answer.share.no', { Country: N });
        const n = s._knPub[i] >= 0 ? Math.round(s._knAct[i]) : Math.round(D.obs.view(b).active[i]), d = s._knPub[i] >= 0 ? s._knAsOf[i] : D.obs.view(b).asOf[i];
        return X.t('answer.share.yes', { Country: N, n: f.count(n), day: d }); };
      return { first: acts.slice(0, 2).map((x) => x.t + ':' + x.key).join(','), want: [want('356'), want('242')] };
    });
    const items = await p10Items(p, 'foreign');
    if (sh.first !== 'rule:356,rule:242' || sh.want.some((x) => !items.includes(x))) bad.push(`shared figures: ${sh.first}, ${JSON.stringify(sh.want)} in ${JSON.stringify(items)}`);
    await p.click('#ex-tab-health');
    await p.select('#ex-f-kind', 'public');
    const g2 = await p.evaluate(() => [document.getElementById('ex-f-stage').disabled, document.getElementById('ex-f-why').textContent]);
    if (!g2[0] || g2[1] !== 'Your government has already announced.') bad.push(`"Go public now" after announcing: ${g2.join(', ')}`);
    note = `the ministry's count "${own.got}"; public on day ${pb.b}; ${sh.want.join(' / ')}`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-ministry] U10-5: the ministry\'s own count ("Not public") equals _knAct and _knAsOf; "Go public now" only while denying, publishing the first report that day; "Share your figures" answered by rule at the next boundary',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-7: the leak scan (leakScan, with the desk, the facilitator panel, a country panel and a tooltip open) on a Lurker
// exercise while the home denies and after 3 turns; no "Patient zero", "Began in" or strain name before disclosure (the
// name scan skips hidden elements); no unplayed inject's content on the facilitator panel; with the clipboard
// rejecting, Copy the record shows no record before its second press; Truth now takes two presses and is stamped. The
// parity part: at every boundary the visibility rule the briefs and the report read (ZExercise.visibleEvents, through
// adapter.pub) lists the page's fogEvents(), texts included, and the desk's news list is the week's part of it.
const p10Names = (page, strain) => page.evaluate((st) => {
  const RX = new RegExp(`patient zero|began in|\\b${st}\\b`, 'i'), out = [];
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest('script, style, [hidden]') || !el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
    if (RX.test(n.textContent)) out.push(n.textContent.trim().slice(0, 60));
  }
  for (const el of document.querySelectorAll('[title], [aria-label]')) if (!el.closest('[hidden]')) for (const a of ['title', 'aria-label']) if (RX.test(el.getAttribute(a) || '')) out.push(`${a}: ${el.getAttribute(a).slice(0, 60)}`);
  return out;
}, strain);
const p10Parity = (page) => page.evaluate(() => {
  const D = window.ZedDebug, X = window.ZExercise, s = D.sim, b = s.day, rec = D.exercise.recordObj, A = X.adapter(window.ZSim, window.ZOfficial);
  const pub = A.pub(s, D.obs, null, { cell: rec.plan.cell, since: -1, fmt: D.exercise.fmt() });
  const mod = pub.news.map((x) => `${x.day}|${x.type}|${x.key || ''}|${x.text}`), page = D.fogEvents(b).map((e) => `${e.day}|${e.type}|${e.key || ''}|${e.text}`);
  const turns = rec.session.turns, since = turns.length > 1 ? turns[turns.length - 2].day : b - 7;
  const week = D.fogEvents(b).filter((e) => e.day > since).map((e) => `D${e.day} ${e.text}`);
  const desk = [...document.querySelectorAll('#ex-brief .ex-bf-news li')].map((li) => li.textContent);
  const same = mod.length === page.length && mod.every((x, k) => x === page[k]);
  return { b, n: page.length, same, first: same ? null : [mod.find((x, k) => x !== page[k]), page.find((x, k) => x !== mod[k])],
    desk: week.length ? desk.length === week.length && desk.every((x, k) => x === week[k]) : desk.length === 1 && desk[0] === X.t('bf.noNews') };
});
// D23, patient zero's country (key, named name) on the official map: every region its reports show reached either came
// in with its first report (no dispatch of its own, and the same stamp as the rest of that batch) or has exactly one
// "first cases reported" dispatch; the seeded region is in that first batch, its row and its dot's tooltip with no
// day 0 (round 2: the regional dispatches and an early start named it). → {bad, stamp, tip, n}
async function p10OriginRegions(page, key, name) {
  await page.evaluate((k) => window.ZedDebug.select(k), key);
  await waitFor(page, (nm) => document.getElementById('cp-name').textContent === nm, name);
  await sleep(300);
  const o = await page.evaluate((k) => {
    const D = window.ZedDebug, w = D.world, s = D.sim, i = w.indexOf(k), c = D.obs.reports(k).asOf[0], pz = w.rFirst[i] + D.runRegion;
    const ev = D.fogEvents().filter((e) => e.key === k && e.type === 'regionReached'), out = { bad: [], first: [], later: 0, pz, stamp: null };
    for (const li of document.querySelectorAll('#cp-regions-list li[data-r]')) {
      const r = +li.getAttribute('data-r'), ch = [...li.querySelectorAll('.chip')].find((x) => /^Reached/.test(x.textContent));
      if (!ch) continue;
      const st = ch.querySelector('.chip-day').textContent, n = ev.filter((e) => e.region === r).length, first = s.rFirstDay[r] <= c;
      if (first) { out.first.push(st); if (n) out.bad.push(`region ${r} of the first report has ${n} dispatches`); } else { out.later++; if (n !== 1) out.bad.push(`region ${r} has ${n} dispatches`); }
      if (r === pz) { out.stamp = st; if (!first) out.bad.push('the seeded region is not in the first report'); }
    }
    if (new Set(out.first).size !== 1 || !/^(by|before) D\d+$/.test(out.first[0])) out.bad.push(`the first report's stamps: ${out.first.join(', ')}`);
    return out;
  }, key);
  const dot = await page.evaluate((r) => window.ZedDebug.regionDots().find((x) => x.r === r) || null, o.pz);
  let tip = '';
  if (dot) {
    await page.mouse.move(dot.x, dot.y);
    await waitFor(page, () => !document.getElementById('tooltip').hidden, null, 1500);
    tip = (await page.evaluate(() => document.getElementById('tooltip').innerText)).replace(/\s+/g, ' ');
    await page.mouse.move(5, 5);
  }
  await page.evaluate(() => { const c = document.getElementById('cp-close'); if (!document.getElementById('country').hidden) c.click(); });
  if (o.stamp == null || !dot || /\bday 0\b/.test(tip) || !tip.includes(`reached ${o.stamp.replace(' D', ' day ')}`)) o.bad.push(`the seeded region: row "${o.stamp}", tooltip "${tip.slice(0, 100)}"${dot ? '' : ' (no dot)'}`);
  return { bad: o.bad.map((x) => `${name}: ${x}`), stamp: o.stamp, tip, n: `${o.first.length} + ${o.later}` };
}
async function p10LeakChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-leak', { view: VIEW.desktop });
  try {
    await installFogHelpers(p);
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 4, injects: P10_INJ.filter((x) => !(x.kind === 'coverup' && x.key === '784')).map((x) => Object.assign({}, x, { week: x.week + 1 })) });
    const strain = await p.evaluate(() => window.ZSim.PRESETS.lurker.label);
    const fac = await p.evaluate(() => document.getElementById('ex-fac').innerText);
    const shown = ['Pakistan', 'Saudi', 'Oman', 'Fiji', 'Hospitals report', 'A quiet item'].filter((x) => fac.includes(x));
    if (shown.length) bad.push(`the panel shows unplayed injects: ${shown.join(', ')}`);
    const scans = [];
    for (let k = 1; k <= 4; k++) {
      const par = await p10Parity(p);
      if (!par.same || !par.desk) bad.push(`parity on day ${par.b}: rule ${par.same} (${JSON.stringify(par.first)}), desk ${par.desk}`);
      if (k === 1 || k === 4) {
        const den = await p.evaluate(() => { const s = window.ZedDebug.sim, i = window.ZedDebug.world.indexOf('784'); return !(s.state.announceDay[i] >= 0 && s.state.announceDay[i] <= s.day); });
        const r = await leakScan(p, await p.evaluate(() => window.ZedDebug.sim.day));
        const nm = await p10Names(p, strain);
        scans.push(`day ${r.day}: ${r.truth} true-only figures${k === 1 ? `, the home ${den ? 'silent' : 'announced'}` : ''}`);
        if (r.leaks.length || nm.length || r.guide || (k === 1 && !den)) bad.push(`day ${r.day}: leaks ${r.leaks.slice(0, 3).join(', ')}; names ${nm.slice(0, 3).join(' | ')}${k === 1 && !den ? '; the home had announced' : ''}`);
      }
      if (k === 4) {
        // patient zero's region (Delhi and the Northwest, reached on day 0): its Regions row and its dot's tooltip carry
        // no "D0" or "reached day 0"; every stamp before week 1 reads "before day 98" alike; no region stands out by its
        // dispatches
        const og = await p10OriginRegions(p, '356', 'India');
        bad.push(...og.bad);
        if (og.stamp !== 'before D98') bad.push(`patient zero's region: "${og.stamp}"`);
        scans.push(`India's regions ${og.n} (first report + later), the seeded one "${og.stamp}"`);
      }
      if (k < 4) {
        await p.click('#ex-issue-all');
        await p10CommitNone(p);
        await p10Play(p);
      }
    }
    // Copy with the clipboard rejecting: nothing on screen before the second press
    await p10Clip(p, true);
    await p.click('#ex-copy');
    await sleep(200);
    const c1 = await p.evaluate(() => ({ label: document.getElementById('ex-copy').textContent, sheet: window.ZedDebug.exercise.state.sheet, text: document.body.innerText.includes('ZED-EXERCISE') }));
    await p.click('#ex-copy');
    await sleep(200);
    const c2 = await p.evaluate(() => ({ sheet: window.ZedDebug.exercise.state.sheet, stamp: document.getElementById('ex-sheet-stamp').textContent, rec: (document.getElementById('ex-rt') || {}).value || '' }));
    if (c1.sheet || c1.text || c1.label !== 'Show the record on this screen' || c2.sheet !== 'recordtext' || c2.stamp !== 'Facilitator only' || !c2.rec.startsWith('ZED-EXERCISE 1')) bad.push(`Copy: ${JSON.stringify(c1)} then ${JSON.stringify(Object.assign(c2, { rec: c2.rec.slice(0, 14) }))}`);
    await p.keyboard.press('Escape');
    await p.click('#ex-truth');
    const t1 = await p.evaluate(() => [window.ZedDebug.exercise.state.sheet, document.getElementById('ex-truth').textContent]);
    await p.click('#ex-truth');
    const t2 = await p.evaluate(() => [window.ZedDebug.exercise.state.sheet, document.getElementById('ex-sheet-stamp').textContent, document.getElementById('fog-stamp').textContent]);
    if (t1[0] || t1[1] !== 'Show the truth on this screen' || t2.join('|') !== 'truth|Facilitator view: shows the true state|Facilitator view') bad.push(`Truth now: ${t1.join(', ')} then ${t2.join(', ')}`);
    await p.keyboard.press('Escape');
    note = scans.join('; ');
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  // an early start (chosen day 0 or 3; Lurker from India, seed 3, an International cell, played to day 49 or 52, after
  // India's first report on day 42): the regions that report brought in read alike, the seeded one included
  for (const day of [0, 3]) {
    const e = await openPage(ctx, `p10-leak-early-${day}`, { view: VIEW.desktop, reduced: true });
    try {
      await e.evaluate(() => window.ZedDebug.pause());
      await p10Start(e, { preset: 'lurker', pz: '356', seed: 3, day }, { weeks: 8 });
      for (const w of [4, 3]) { await p10CommitNone(e); await p10Play(e, w); }
      const og = await p10OriginRegions(e, '356', 'India');
      bad.push(...og.bad.map((x) => `start ${day}: ${x}`));
      note += `; start ${day}: India's regions ${og.n}, the seeded one "${og.stamp}"`;
    } finally {
      if (!noErrors(e)) bad.push(`start ${day}: errors` + errNote(e));
      await e.close();
    }
  }
  // the parity part, texts included, where detections come off zombie flights (a Sprinter from Brazil, seed 1, an
  // International cell from day 20): "… as zombies walk off a flight from São Paulo (GRU)"
  const q = await openPage(ctx, 'p10-leak-flight', { view: VIEW.desktop });
  try {
    await q.evaluate(() => window.ZedDebug.pause());
    await p10Start(q, { preset: 'sprinter', pz: '076', seed: 1, day: 20 });
    let flights = 0;
    for (let k = 1; k <= 3; k++) {
      const par = await p10Parity(q);
      flights = await q.evaluate(() => window.ZedDebug.fogEvents().filter((e) => / walk off a flight from /.test(e.text)).length);
      if (!par.same || !par.desk) bad.push(`the flight case's parity on day ${par.b}: rule ${par.same} (${JSON.stringify(par.first)}), desk ${par.desk}`);
      if (k < 3) { await p10CommitNone(q); await p10Play(q); }
    }
    if (!flights) bad.push('the flight case shows no detection off a flight');
    note += `; ${flights} detections off flights, the briefs' texts equal at 3 boundaries`;
  } finally {
    if (!noErrors(q)) bad.push('flight case: errors' + errNote(q));
    await q.close();
  }
  check('[p10-leak] U10-7: the leak scan finds no true-only figure, origin or strain name while the home denies and after 3 turns; no unplayed inject on the panel; Copy needs a second press; Truth now takes two and is stamped; the briefs\' visibility rule equals the page\'s fogEvents at every boundary',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-8: the reveal and the report. The reveal's figures are obs.reveal()'s on the end day; the report's text equals
// ZExercise.aarText built from a replay of the copied record in the page (its fixed sections, then with a leave-one-out
// and the continuation); the end sum and the summary verify; the baseline shown; a second cell's record compared and
// "verified here", one with an altered summary "not verifiable", one without a summary or from another plan refused;
// hostile record text inert.
async function p10ReportChecks(ctx) {
  const bad = [];
  let note = '';
  const plan = { weeks: 2, injects: [{ week: 1, kind: 'leak', key: '586' }, { week: 2, kind: 'coverup', key: '356' }] };
  const other = await openPage(ctx, 'p10-report-b', { view: VIEW.desktop });
  let rec2 = '', open2 = '', plan3 = '';
  try {
    await other.evaluate(() => window.ZedDebug.pause());
    await p10Start(other, P10_UAE, plan);
    await other.click('#ex-issue-all');
    open2 = await other.evaluate(() => window.ZedDebug.exercise.record());
    if (!await p10ToEnd(other)) bad.push('the second cell did not end');
    rec2 = await other.evaluate(() => window.ZedDebug.exercise.record());
    await other.keyboard.press('Escape');
    await other.click('#ex-leave');
    await other.click('#ex-leave');
    await p10Start(other, P10_UAE, { weeks: 3 });
    plan3 = await other.evaluate(() => window.ZedDebug.exercise.record());
  } finally {
    if (!noErrors(other)) bad.push('the second cell: errors' + errNote(other));
    await other.close();
  }
  const p = await openPage(ctx, 'p10-report', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, plan);
    await p.click('#ex-issue-all');
    await p.evaluate(() => { const X = window.ZedDebug.exercise; X.stage({ role: 'border', kind: 'air', value: 'closed', reason: 'Close the airports' }); X.stage({ role: 'health', kind: 'public' }); });
    await p.click('#ex-commit');
    await p.click('#ex-commit');
    await p10Play(p);
    await p.click('#ex-issue-all');
    await p10CommitNone(p);
    await p10Play(p);
    const rv = await p.evaluate(() => {
      const D = window.ZedDebug, r = D.obs.reveal(), f = D.exercise.fmt(), X = window.ZExercise, c = (x) => f.count(Math.round(x));
      return { ph: D.exercise.state.phase, sheet: D.exercise.state.sheet, want: [X.t('rv.cases', { rep: c(r.world.cases[0]), tru: c(r.world.cases[1]) }), X.t('rv.dead', { rep: c(r.world.deaths[0]), tru: c(r.world.deaths[1]) })],
        got: [...document.querySelectorAll('#ex-sheet-body li')].map((x) => x.textContent), day: r.day, end: D.sim.day };
    });
    if (rv.ph !== 'reveal' || rv.sheet !== 'reveal' || rv.day !== rv.end || rv.want.some((x) => !rv.got.includes(x))) bad.push(`the reveal: ${JSON.stringify({ ph: rv.ph, want: rv.want, got: rv.got.slice(0, 3) })}`);
    if (!await p10Aar(p)) bad.push('the report did not open');
    const text = await p.evaluate(() => window.ZedDebug.exercise.record());
    const live0 = await p.evaluate(() => window.ZedDebug.exercise.aar());
    const r0 = await p10ReplayAar(p, text);
    if (r0.error || r0.div || r0.text !== live0.text || !r0.verify || !r0.summary || !r0.endSum || !/\nThe baseline\n/.test(live0.text) || !live0.text.includes('With the same injects and none of your decisions'))
      bad.push(`the report against its replay: ${JSON.stringify({ err: r0.error, div: r0.div, same: r0.text === live0.text, verify: r0.verify, summary: r0.summary, endSum: r0.endSum })}`);
    // leave-one-out and the continuation, on demand
    const seq = await p.evaluate(() => +document.querySelector('[data-loo]').getAttribute('data-loo'));
    await p.click(`[data-loo="${seq}"]`);
    await waitFor(p, () => { const a = window.ZedDebug.exercise.aar(); return a.loo.length === 1 && !a.busy; }, null, 30000);
    await sleep(100);
    const lf = await p.evaluate(() => { const a = document.activeElement; return { tag: a ? a.tagName : '', sec: !!(a && a.closest('.ex-aar-decisions')), text: a ? a.textContent : '' }; });
    if (lf.tag !== 'P' || !lf.sec || !/^In this run, without this order/.test(lf.text)) bad.push(`the focus after leave-one-out: ${JSON.stringify(lf).slice(0, 160)}`);
    await p.click('#ex-aar-next');
    await waitFor(p, () => { const a = window.ZedDebug.exercise.aar(); return a.next && !a.busy; }, null, 60000);
    const live1 = await p.evaluate(() => window.ZedDebug.exercise.aar());
    const r1 = await p10ReplayAar(p, text, { loo: seq, next: true });
    if (r1.text !== live1.text || !/In this run, without this order, the United Arab Emirates would have had [\d.,KMB]+ victims by day \d+ instead of [\d.,KMB]+\. Decisions interact; this is one run, not a forecast\./.test(live1.text) ||
      !live1.text.includes('The simulation\'s own story, not a forecast.')) bad.push(`leave-one-out and the continuation: same as the replay's ${r1.text === live1.text}`);
    // comparison: a second cell's record verified, an altered summary not verifiable, refusals, hostile text
    const forged = await p.evaluate((t) => {
      const X = window.ZExercise, d = X.decode(t).record, h = X.decode(t).record;
      d.session.summary.end.world.victims += 1;
      h.plan.title = 'Cell <img src=x onerror="window.__pwned=1"></script><script>window.__pwned=2</script>';
      return [X.encode(d), X.encode(h)];
    }, rec2);
    await p.click('#ex-aar-cmp');
    const add = async (t) => { await p.evaluate((x) => { document.getElementById('ex-paste').value = x; }, t); await p.click('#ex-cmp-add'); return p.evaluate(() => document.getElementById('ex-paste-msg').hidden ? '' : document.getElementById('ex-paste-msg').textContent); };
    const msgs = [await add(open2), await add(plan3), await add(rec2), await add(forged[0]), await add(forged[1])];
    const imgs = await p.evaluate(() => document.querySelectorAll('#ex-sheet-body img, #ex-sheet-body script').length);
    await p.click('#ex-cmp-go');
    await waitFor(p, () => { const a = window.ZedDebug.exercise.aar(); return a && a.cmp && !a.busy && window.ZedDebug.exercise.state.sheet === 'report'; }, null, 60000);
    const cm = await p.evaluate(() => ({ text: window.ZedDebug.exercise.aar().text, imgs: document.querySelectorAll('#ex-sheet-body img, #ex-sheet-body script').length, pw: window.__pwned }));
    const sec = cm.text.slice(cm.text.indexOf('Comparison with other teams'));
    const cells = sec.split('\nCell ').slice(1).map((x) => x.split('\n').slice(0, 3).join(' / '));
    if (msgs.join('|') !== 'This team\'s exercise has not ended yet.|This record is from another plan.|||' || imgs || cm.imgs || cm.pw !== undefined || cells.length !== 3 ||
      !/verified here/.test(cells[0]) || !/not verifiable in this browser/.test(cells[1]) || /another browser/.test(cells[1]) || !cells[2].includes('<img src=x onerror="window.__pwned=1">'))
      bad.push(`comparison: ${JSON.stringify({ msgs, imgs, cmImgs: cm.imgs, pw: cm.pw, cells })}`);
    // every sheet opens at its top: at a projector's 1024 × 480, the report scrolled down and closed, then the reveal
    await p.setViewport({ width: 1024, height: 480, deviceScaleFactor: 1 });
    await p.evaluate(() => { document.getElementById('ex-sheet').scrollTop = 1200; });
    const st0 = await p.evaluate(() => document.getElementById('ex-sheet').scrollTop);
    await p.keyboard.press('Escape');
    await p.evaluate(() => window.ZedDebug.exercise.sheet('reveal'));
    const st1 = await p.evaluate(() => { const el = document.getElementById('ex-sheet'); return { top: el.scrollTop, room: el.scrollHeight - el.clientHeight }; });
    await p.keyboard.press('Escape');
    await p.setViewport(VIEW.desktop);
    if (!(st0 > 0) || st1.top !== 0 || st1.room < 100) bad.push(`the reveal opened at ${st1.top} (of ${st1.room}) after the report at ${st0}`);
    note = `the report (${live0.text.length} characters) equals its replay's, with leave-one-out of #${seq} and the continuation; 3 cells compared`;
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-report] U10-8: the reveal is obs.reveal()\'s; the report equals the replayed record\'s (fixed sections, then with leave-one-out and the continuation); the end sum and summary verify; the baseline shown; comparison verified, not verifiable and refused; hostile record text inert',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-9: Copy and Save. With the clipboard rejecting, Copy selects its text box (the record before the reveal only in
// the stamped sheet after a second press; after it, the report and the record at once); on a top-level page Save writes
// the report and the record (the files' bytes checked through CDP); in a sandboxed frame without allow-downloads, as in
// the artifact viewer, Save is hidden and the note says to use Copy. The download folder and the frame's wrapper live in
// a temporary directory outside the repository.
async function p10SaveChecks(ctx, browser) {
  const bad = [];
  let note = '';
  const { readdir, writeFile } = await import('node:fs/promises');
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-smoke-save-'));
  try {
    const p = await openPage(ctx, 'p10-save', { view: VIEW.desktop });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p10Start(p, P10_UAE, { weeks: 1 });
      await p10Clip(p, true);
      await p.click('#ex-copy');
      await sleep(200);
      const pre = await p.evaluate(() => [window.ZedDebug.exercise.state.sheet, !!document.getElementById('ex-rt')]);
      await p.click('#ex-copy');
      await sleep(200);
      const sel = await p.evaluate(() => { const ta = document.getElementById('ex-rt'); return { sheet: window.ZedDebug.exercise.state.sheet, focus: document.activeElement === ta, all: !!ta && ta.selectionEnd - ta.selectionStart === ta.value.length && ta.value.length > 0 }; });
      if (pre[0] || pre[1] || sel.sheet !== 'recordtext' || !sel.focus || !sel.all) bad.push(`Copy before the reveal: ${JSON.stringify(pre)} then ${JSON.stringify(sel)}`);
      await p.keyboard.press('Escape');
      if (!await p10ToEnd(p) || !await p10Aar(p)) bad.push('the report did not open');
      for (const id of ['ex-aar-copy', 'ex-aar-rec']) {
        await p.click('#' + id);
        await sleep(200);
        const c = await p.evaluate(() => { const ta = document.getElementById('ex-aar-rt'); return { shown: !ta.hidden, focus: document.activeElement === ta, all: ta.selectionEnd - ta.selectionStart === ta.value.length, head: ta.value.slice(0, 20) }; });
        const want = id === 'ex-aar-copy' ? 'After-action report:' : 'ZED-EXERCISE 1\nZed A';
        if (!c.shown || !c.focus || !c.all || c.head !== want) bad.push(`${id} after the reveal: ${JSON.stringify(c)}`);
      }
      const cdp = await p.target().createCDPSession();
      await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: ctx.id });
      const ph = await p.evaluate(() => window.ZExercise.planHash(window.ZedDebug.exercise.recordObj));
      await p.click('#ex-aar-save');
      await p.click('#ex-aar-saverec');
      const files = [`zed-atlas-report-${ph}.html`, `zed-atlas-record-${ph}.txt`];
      let got = [];
      for (let k = 0; k < 50; k++) { got = await readdir(dir); if (files.every((f) => got.includes(f))) break; await sleep(200); }
      const html = await readFile(path.join(dir, files[0]), 'utf8').catch(() => '');
      const recTxt = await readFile(path.join(dir, files[1]), 'utf8').catch(() => '');
      const w = await p.evaluate((t) => {
        const X = window.ZExercise, rep = window.ZedDebug.exercise, now = rep.record(), d = X.decode(t);
        const check = (s) => (s.match(/\nCHECK [0-9a-f]{8}\n/) || [''])[0];
        return { ok: !!d.record, same: check(t) === check(now) && check(t) !== '' };
      }, recTxt);
      const title = await p.evaluate(() => window.ZedDebug.exercise.aar().text.split('\n')[0]);
      if (!html.startsWith('<!doctype html>') || /<script|\b(src|href)=/i.test(html) || !html.includes('<title>' + title + '</title>') || !html.includes('class="ex-aar"') || !w.ok || !w.same)
        bad.push(`Save: ${got.join(', ')}; report ${html.length} bytes, record decodes ${w.ok}, same check ${w.same}`);
      note = `${files.join(' and ')} saved (${html.length} and ${recTxt.length} bytes)`;
      await cdp.detach();
    } finally {
      if (!noErrors(p)) bad.push('errors' + errNote(p));
      await p.close();
    }
    // the framed page: a local wrapper, sandboxed without allow-downloads
    const wrap = path.join(dir, 'frame.html');
    await writeFile(wrap, `<!doctype html><meta charset="utf-8"><iframe id="f" sandbox="allow-scripts allow-same-origin" src="${opt.url}" style="width:1400px;height:900px;border:0"></iframe>`);
    const q = await ctx.newPage();
    const qlog = { errors: [], failed: [] };
    q.on('pageerror', (e) => qlog.errors.push(`pageerror: ${e.message}`));
    q._label = 'p10-save-frame';
    q._log = qlog;
    try {
      await q.setViewport({ width: 1440, height: 960 });
      await q.goto(pathToFileURL(wrap).href, { waitUntil: 'load', timeout: 60000 });
      const fh = await q.$('#f');
      const fr = await fh.contentFrame();
      await fr.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
      await fr.evaluate(() => window.ZedDebug.pause());
      const st = await fr.evaluate((o) => {
        const Z = window.ZSim, P = Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS[o.preset].params), params = {};
        for (const m of Z.PARAM_META) params[m.key] = P[m.key];
        const X = window.ZedDebug.exercise, r = X.start({ title: 'Framed', scenario: { pz: o.pz, seed: o.seed, params }, cell: { kind: 'country', home: o.home }, start: { rule: 'chosen', day: o.day }, weeks: 1, injects: [] });
        X.begin(); X.stage({ role: 'health', kind: 'none', reason: 'r' }); X.commit(); X.play(1);
        return r;
      }, P10_UAE);
      await fr.waitForFunction(() => window.ZedDebug.exercise.state.phase === 'reveal', { timeout: 30000 });
      await fr.click('#ex-rv-aar');
      await fr.waitForFunction(() => window.ZedDebug.exercise.state.sheet === 'report', { timeout: 10000 });
      const fm = await fr.evaluate(() => ({ top: window.self === window.top, save: !!document.getElementById('ex-aar-save') || !!document.getElementById('ex-aar-saverec'),
        note: [...document.querySelectorAll('#ex-sheet-body .ex-note')].map((x) => x.textContent) }));
      if (!st.ok || fm.top || fm.save || !fm.note.includes('Saving files is blocked in this viewer. Use Copy, then paste into a document.')) bad.push(`framed: ${JSON.stringify(fm)}`);
    } finally {
      if (qlog.errors.length) bad.push('framed: errors' + errNote(q));
      await q.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  check('[p10-save] U10-9: Copy falls back to selecting its text box (before the reveal only after the second press, stamped); Save writes the report and the record on a top-level page; in a sandboxed frame Save is hidden and the note says to use Copy',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-11: layout and access. 1440, 1280, 1024, 390 and 320 px in both themes: no horizontal page scroll, with the desk
// and with the briefing open; 44 px targets on phones. A keyboard-only turn (the "Go to the desk" link, the tabs, a
// decision, Commit, #ex-play, never tabbing backwards); a two-press control stays armed past 10 s until Esc; at 1024 px a
// boundary scrolls the desk into view; #ex-status speaks; the phone's docked transport steps aside while a reason has
// focus; printing shows only the open sheet. Fix round 1: the brief's figures at 20 px, Enter in a form's field never
// stages or issues, and the halt cover works by keyboard alone.
// Fix round 2 (R-P): at 320 px the teams have names near LIMITS.name (60). Fix round 5: a tab selected by a tap or a
// proposal is brought into the phone's strip; #ex-sheet's sticky head covers no focused control; the reveal closed by
// keyboard and a staged decision's Edit leave the focus in view. Fix round 7: on phones (320, 360, 390 px) the
// transport's reasons wrap beside Play, never cut, in 1 to 3 lines (R-P); at 1280 × 720 a keyboard Commit, a keyboard
// Reopen and the skip link leave their focus, ring included, inside the desk's own scroll box (R-P); #ex-status is
// exposed during the keyboard turn (R-F); Esc on the halt cover acts on nothing behind it, and leaving it leaves no inert
// or aria-hidden on the page.
const P10_LONG = { kind: 'country', home: '784', teams: [{ name: 'Ministry of Health and Prevention Emergency Operations Unit' },
  { name: 'General Civil Aviation Authority and Federal Border Command' }, { name: 'Ministry of Foreign Affairs and International Cooperation' }] };
async function p10LayoutChecks(ctx) {
  const bad = [];
  let note = '';
  const sizes = [[1440, 1000], [1280, 800], [1024, 800], [390, 844], [320, 640]];
  for (const [wd, ht] of sizes) for (const dark of [false, true]) {
    const phone = wd < 700, view = phone ? { width: wd, height: ht, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: wd, height: ht, deviceScaleFactor: 1 };
    const p = await openPage(ctx, `p10-layout-${wd}${dark ? '-dark' : ''}`, { view, dark });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p10Start(p, P10_UAE, wd === 320 ? { cell: P10_LONG } : null);
      const m = await p.evaluate((ph) => {
        const sw = () => document.documentElement.scrollWidth, iw = window.innerWidth, small = [];
        if (ph) for (const el of document.querySelectorAll('#ex-desk button, #ex-desk select, #ex-desk .ex-chk, #ex-fac button, #ex-fac select')) {
          const r = el.getBoundingClientRect();
          if (r.width && r.height && !el.closest('[hidden]') && r.height < 43.5) small.push(`${el.id || el.textContent.trim().slice(0, 16)} ${Math.round(r.height)}`);
        }
        // the brief's figures (the ministry's own count and the changes included): each a row's value at 20 px (18 on
        // phones), never inside a label (plan section 3.16; R-P, fix round 1)
        const figs = [...document.querySelectorAll('#ex-brief dl > div')].filter((r) => r.getClientRects().length).flatMap((r) => {
          const v = r.querySelector('.ex-v'), dt = r.querySelector('dt').textContent, px = v ? parseFloat(getComputedStyle(v).fontSize) : 0;
          return (/\d/.test(dt.replace(/\bday \d+/g, '')) ? [dt] : []).concat(v && /\d/.test(v.textContent) && px < (ph ? 18 : 20) ? [`${v.textContent} ${px}px`] : []);
        });
        return { desk: sw() <= iw, iw, sw: sw(), small, figs };
      }, phone);
      // the role tabs: all in view where they wrap (700 px and up); End selects Log, and ArrowRight from the first the
      // second, each focused and in view everywhere, its focus ring too where the strip scrolls (fix round 2)
      const tabs = () => p.evaluate(() => {
        const strip = document.querySelector('#ex-desk .ex-tabs'), sr = strip.getBoundingClientRect(), sel = strip.querySelector('[aria-selected="true"]'), cs = getComputedStyle(sel);
        const ring = getComputedStyle(strip).overflowX === 'visible' || document.activeElement !== sel ? 0 : Math.max(0, parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset) || 0);
        const shown = [...strip.querySelectorAll('[role="tab"]')].map((b) => { const r = b.getBoundingClientRect(), o = b === sel ? ring : 0; return r.left - o >= sr.left - 1 && r.right + o <= sr.right + 1 && r.top - o >= sr.top - 1 && r.bottom + o <= sr.bottom + 1; });
        return { shown, id: sel.id, focus: document.activeElement === sel, selShown: shown[[...strip.querySelectorAll('[role="tab"]')].indexOf(sel)] };
      });
      const tabsAll = (await tabs()).shown;
      await p.focus('#ex-tab-health');
      await p.keyboard.press('End');
      const tabsEnd = await tabs();
      await p.keyboard.press('Home');
      await p.keyboard.press('ArrowRight');
      const tabsNext = await tabs();
      await p.keyboard.press('Home');
      if ((!phone && tabsAll.some((x) => !x)) || tabsEnd.id !== 'ex-tab-log' || !tabsEnd.focus || !tabsEnd.selShown || tabsNext.id !== 'ex-tab-border' || !tabsNext.focus || !tabsNext.selShown)
        bad.push(`${wd}${dark ? ' dark' : ''}: the role tabs ${JSON.stringify({ tabsAll, tabsEnd, tabsNext })}`);
      // phones: no keyboard stop from the role tabs to Leave, nor the wrap back to Leave from the page's top, is under
      // the docked transport (WCAG 2.4.11; fix round 2)
      if (phone && !dark) {
        const stop = () => p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
          const a = document.activeElement, tr = document.getElementById('transport'), r = a.getBoundingClientRect(), t = tr.getBoundingClientRect();
          const on = document.body.classList.contains('transport-docked') && getComputedStyle(tr).display !== 'none';
          ok({ id: a.id || a.getAttribute('data-ex') || a.textContent.trim().slice(0, 16), hid: on && r.bottom > t.top + 0.5 && r.top < t.bottom - 0.5 });
        }))));
        const under = [];
        let u = { id: '' };
        for (let n = 0; n < 80 && u.id !== 'ex-leave'; n++) { await p.keyboard.press('Tab'); u = await stop(); if (u.hid) under.push(u.id); }
        await p.keyboard.press('Tab');
        await p.keyboard.press('Tab');
        await stop();
        await p.keyboard.down('Shift');
        await p.keyboard.press('Tab');
        await p.keyboard.up('Shift');
        const w = await stop();
        if (u.id !== 'ex-leave' || w.hid || under.length) bad.push(`${wd}: focused under the docked transport: ${under.join(', ')}${w.hid ? ', ' + w.id + ' (the wrap)' : ''}${u.id !== 'ex-leave' ? ' (Leave not reached)' : ''}`);
        // Reopen rebuilds the desk on the role in use: its tab is brought into the strip
        await p.evaluate(() => document.getElementById('ex-tab-foreign').click());
        await p10CommitNone(p);
        await p.evaluate(() => document.getElementById('ex-reopen').click());
        await waitFor(p, () => window.ZedDebug.exercise.state.phase === 'decide');
        const ro = await tabs();
        if (ro.id !== 'ex-tab-foreign' || !ro.selShown) bad.push(`${wd}: the tabs after Reopen ${JSON.stringify(ro)}`);
        // whatever selects a tab brings it into the strip, sideways only (fix round 5): a tap on a partly shown tab (the
        // page does not move, the strip's top 8 px above the view), a proposal from another country's panel, and the
        // home's own; each from the strip's start
        const fromStart = (id) => p.evaluate((x) => { document.querySelector('#ex-desk .ex-tabs').scrollLeft = 0; document.getElementById(x).click(); }, id);
        const stripTop = () => p.evaluate(() => Math.round(document.querySelector('#ex-desk .ex-tabs').getBoundingClientRect().top));
        await p.evaluate(() => window.scrollBy(0, document.querySelector('#ex-desk .ex-tabs').getBoundingClientRect().top + 8));
        const y0 = await stripTop();
        await fromStart('ex-tab-border');
        const tap = Object.assign(await tabs(), { moved: (await stripTop()) - y0 });
        await p.evaluate(() => window.ZedDebug.select('682'));
        await waitFor(p, () => document.getElementById('cp-name').textContent === 'Saudi Arabia');
        await fromStart('cp-border');
        const other = await tabs();
        await p.evaluate(() => window.ZedDebug.select('784'));
        await waitFor(p, () => document.getElementById('cp-name').textContent === 'United Arab Emirates');
        await fromStart('cp-air');
        const own = await tabs();
        if (tap.id !== 'ex-tab-border' || !tap.selShown || tap.moved || other.id !== 'ex-tab-foreign' || !other.selShown || own.id !== 'ex-tab-border' || !own.selShown)
          bad.push(`${wd}: a tab selected out of the strip ${JSON.stringify({ tap, other, own })}`);
      }
      await p.evaluate(() => window.ZedDebug.exercise.sheet('brief'));
      await sleep(150);
      const s = await p.evaluate(() => ({ sheet: document.documentElement.scrollWidth <= window.innerWidth, open: window.ZedDebug.exercise.state.sheet }));
      if (!m.desk || !s.sheet || s.open !== 'brief' || m.small.length || m.figs.length) bad.push(`${wd}${dark ? ' dark' : ''}: scrollWidth ${m.sw} at ${m.iw}, briefing ${s.sheet}, small ${m.small.slice(0, 3).join(', ')}, figures ${m.figs.slice(0, 3).join(', ')}`);
      // the projector's layout (850–1090 px): every heading on the desk, its Log's weeks included, and on the panel is
      // 16 px or more (plan section 3.16; fix round 2)
      if (wd === 1024 && !dark) {
        await p.keyboard.press('Escape');
        await p10CommitNone(p);
        await p.click('#ex-tab-log');
        const hs = await p.evaluate(() => [...document.querySelectorAll('#ex-desk :is(h2, h3, h4), #ex-fac :is(h2, h3, h4)')].filter((h) => h.getClientRects().length)
          .map((h) => [h.textContent.trim().slice(0, 16), parseFloat(getComputedStyle(h).fontSize)]));
        const small = hs.filter((h) => h[1] < 16);
        if (small.length || !hs.some((h) => /^Week 1/.test(h[0]))) bad.push(`1024: headings under 16 px: ${JSON.stringify(small)}`);
      }
    } finally {
      if (!noErrors(p)) bad.push(`${wd}: errors` + errNote(p));
      await p.close();
    }
  }
  // a keyboard-only turn, a two-press control armed past 10 s, #ex-status, printing; the facilitator's acts by keyboard
  // (week 2: two injects due and a request waiting)
  const k = await openPage(ctx, 'p10-keyboard', { view: VIEW.desktop });
  try {
    await k.evaluate(() => window.ZedDebug.pause());
    await p10Start(k, P10_UAE, { injects: [{ week: 2, kind: 'news', text: 'A first item' }, { week: 2, kind: 'news', text: 'A second item' }] });
    await k.evaluate(() => window.ZedDebug.exercise.stage({ role: 'foreign', kind: 'req.close', key: '682', value: 'border', reason: 'A neighbour' }));
    await k.evaluate(() => window.scrollTo(0, 0));
    await k.focus('#btn-guide');   // the masthead's first tool: from here on only Tab, forwards
    const tabTo = async (pred, max) => { for (let n = 0; n < max; n++) { await k.keyboard.press('Tab'); if (await k.evaluate(pred)) return n + 1; } return -1; };
    const t1 = await tabTo(() => document.activeElement && document.activeElement.id === 'ex-skip', 20);
    await k.keyboard.press('Enter');
    const f1 = await k.evaluate(() => document.activeElement && document.activeElement.id);
    const t2 = await tabTo(() => document.activeElement && document.activeElement.getAttribute('role') === 'tab', 4);
    await k.keyboard.press('ArrowRight');
    const f2 = await k.evaluate(() => [document.activeElement.id, document.activeElement.getAttribute('aria-selected')].join(':'));
    const t3 = await tabTo(() => document.activeElement && document.activeElement.id === 'ex-f-stage', 30);
    await k.keyboard.press('Enter');
    const st = await k.evaluate(() => window.ZedDebug.exercise.state.staged);
    const t4 = await tabTo(() => document.activeElement && document.activeElement.id === 'ex-commit', 30);
    await k.keyboard.press('Enter');
    await k.keyboard.press('Enter');
    await sleep(200);
    const c = await k.evaluate(() => ({ ph: window.ZedDebug.exercise.state.phase, focus: document.activeElement && document.activeElement.id, said: document.getElementById('ex-status').textContent }));
    c.exposed = (await p10Said(k)).exposed;
    await k.keyboard.press('Enter');
    const pf = await k.evaluate(() => document.activeElement && document.activeElement.id);
    const played = await waitFor(k, () => window.ZedDebug.exercise.state.phase === 'decide' && window.ZedDebug.exercise.state.week === 2, null, 30000);
    const bf = await k.evaluate(() => document.activeElement && document.activeElement.id);
    if (t1 < 0 || f1 !== 'ex-desk-title' || t2 < 0 || f2 !== 'ex-tab-border:true' || t3 < 0 || st !== 2 || t4 < 0 || c.ph !== 'ready' || c.focus !== 'ex-play' ||
      c.said !== 'Decisions committed for week 1.' || !c.exposed || !played || pf !== 'btn-play' || bf !== 'ex-desk-title') bad.push(`the keyboard turn: ${JSON.stringify({ t1, f1, t2, f2, t3, st, t4, c, played, pf, bf })}`);
    // the focus after each act: an Issue in the run sheet moves on to the next; the last due inject issued from the
    // panel leaves it on the inject label; an answered request (the last) on the Requests heading; never on the body
    const at = () => k.evaluate(() => { const a = document.activeElement; return a ? a.id || a.getAttribute('data-issue') || a.getAttribute('data-ex') || a.tagName : ''; });
    await k.focus('#ex-fac-title');
    const t5 = await tabTo(() => document.activeElement && document.activeElement.id === 'ex-runsheet', 40);
    await k.keyboard.press('Enter');
    await k.keyboard.press('Enter');
    const t6 = await tabTo(() => document.activeElement && document.activeElement.hasAttribute('data-issue'), 40);
    await k.keyboard.press('Enter');
    const g1 = { at: await at(), sheet: (await p10State(k)).sheet };
    await k.keyboard.press('Escape');
    await k.focus('#ex-fac-title');
    const t7 = await tabTo(() => document.activeElement && document.activeElement.id === 'ex-issue-next', 10);
    await k.keyboard.press('Enter');
    const g2 = await at();
    const t8 = await tabTo(() => document.activeElement && document.activeElement.getAttribute('data-ex') === 'agree', 10);
    await k.keyboard.press('Enter');
    const g3 = await at();
    const acts = await k.evaluate(() => window.ZedDebug.exercise.recordObj.session.turns[1].acts.map((a) => a.t).join(','));
    if (t5 < 0 || t6 < 0 || g1.at !== 'i2' || g1.sheet !== 'runsheet' || t7 < 0 || g2 !== 'ex-inj-label' || t8 < 0 || g3 !== 'ex-req-h' || acts !== 'inject,inject,answer')
      bad.push(`the facilitator's keys: ${JSON.stringify({ t5, t6, g1, t7, g2, t8, g3, acts })}`);
    await k.focus('#ex-end');
    await k.keyboard.press('Enter');
    const a0 = await k.evaluate(() => document.getElementById('ex-end').textContent);
    await sleep(10500);
    const a1 = await k.evaluate(() => [document.getElementById('ex-end').textContent, window.ZedDebug.exercise.state.phase]);
    await k.keyboard.press('Escape');
    const a2 = await k.evaluate(() => document.getElementById('ex-end').textContent);
    if (a0 !== 'Press again to end the exercise' || a1[0] !== a0 || a1[1] !== 'decide' || a2 !== 'End now') bad.push(`a two-press control: "${a0}", after 10.5 s "${a1.join(', ')}", after Esc "${a2}"`);
    // printing: only the open sheet
    await k.click('#ex-runsheet');
    await k.click('#ex-runsheet');
    await k.emulateMediaType('print');
    const pr = await k.evaluate(() => {
      const shown = [...document.body.children].filter((el) => el.id !== 'ex-sheet' && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0).map((el) => el.id || el.tagName);
      const sheet = document.getElementById('ex-sheet'), btns = [...sheet.querySelectorAll('button')].filter((b) => b.getClientRects().length > 0).length;
      return { shown, sheet: sheet.getClientRects().length > 0 && getComputedStyle(sheet).position === 'static', btns };
    });
    await k.emulateMediaType(null);
    if (pr.shown.length || !pr.sheet || pr.btns) bad.push(`print: ${JSON.stringify(pr)}`);
    await k.keyboard.press('Escape');
    note = `Tab ${t1}, ${t2}, ${t3}, ${t4} presses forward only; the facilitator's focus ${g1.at}, ${g2}, ${g3}`;
  } finally {
    if (!noErrors(k)) bad.push('keyboard: errors' + errNote(k));
    await k.close();
  }
  // 1024 px: "Issue all" keeps the focus (on the inject label); a boundary scrolls the desk into view
  const t = await openPage(ctx, 'p10-tablet', { view: VIEW.tablet });
  try {
    await t.evaluate(() => window.ZedDebug.pause());
    await p10Start(t, P10_UAE, { injects: [P10_NEWS] });
    await t.focus('#ex-issue-all');
    await t.keyboard.press('Enter');
    const ia = await t.evaluate(() => document.activeElement && document.activeElement.id);
    if (ia !== 'ex-inj-label') bad.push(`1024 px: "Issue all" left the focus on "${ia}"`);
    await p10CommitNone(t);
    await p10Play(t);
    await sleep(900);
    const d = await t.evaluate(() => { const r = document.getElementById('ex-desk').getBoundingClientRect(); return { top: Math.round(r.top), h: window.innerHeight }; });
    if (!(d.top >= -2 && d.top < d.h / 2)) bad.push(`1024 px: the desk's top at ${d.top} of ${d.h} after the boundary`);
    // week 2: Enter in a field (Chrome's implicit submission) stages or issues nothing, while Stage is enabled; only the
    // Stage and Issue buttons act, as the keyboard turn above does with Enter on Stage (R-P, fix round 1)
    await t.click('#ex-tab-health');
    await t.select('#ex-f-kind', 'none');
    const on = await t.evaluate(() => !document.getElementById('ex-f-stage').disabled);
    for (const sel of ['#ex-f-kind', '#ex-f-conf', '#ex-desk .ex-chips input']) { await t.focus(sel); await t.keyboard.press('Enter'); }
    await t.click('#ex-new-inject');
    await t.type('#ex-i-text', 'An item');
    await t.focus('#ex-i-kind');
    await t.keyboard.press('Enter');
    await sleep(100);
    const en = Object.assign(await p10State(t), { acts: await t.evaluate(() => window.ZedDebug.exercise.recordObj.session.turns[1].acts.length) });
    await t.keyboard.press('Escape');
    if (!on || en.staged || en.acts || en.sheet !== 'inject' || (await p10State(t)).sheet) bad.push(`1024 px: Enter in a field staged ${en.staged} and issued ${en.acts} (Stage enabled ${on}), the sheet "${en.sheet}"`);
  } finally {
    if (!noErrors(t)) bad.push('tablet: errors' + errNote(t));
    await t.close();
  }
  // 1366 × 768: "Propose: seal borders" in a country panel below the desk brings the desk's reason field into view and
  // says so in #ex-status (round 2)
  const q = await openPage(ctx, 'p10-propose', { view: { width: 1366, height: 768, deviceScaleFactor: 1 } });
  try {
    await q.evaluate(() => window.ZedDebug.pause());
    await p10Start(q, P10_UAE);
    await q.evaluate(() => window.ZedDebug.select('682'));
    await waitFor(q, () => document.getElementById('cp-name').textContent === 'Saudi Arabia');
    await q.focus('#cp-border');
    const y0 = await q.evaluate(() => Math.round(window.scrollY));
    await q.keyboard.press('Enter');
    await sleep(1200);
    const pr = await q.evaluate(() => {
      const a = document.activeElement, r = a.getBoundingClientRect();
      return { id: a.id, top: Math.round(r.top), bottom: Math.round(r.bottom), h: window.innerHeight, role: window.ZedDebug.exercise.state.role,
        kind: document.getElementById('ex-f-kind').value, said: document.getElementById('ex-status').textContent };
    });
    if (pr.id !== 'ex-f-reason' || pr.top < 0 || pr.bottom > pr.h || pr.role !== 'foreign' || pr.kind !== 'req.close' || pr.said !== 'Proposal prefilled for Foreign affairs.')
      bad.push(`1366 px, a proposal from the panel (scrolled to ${y0}): ${JSON.stringify(pr)}`);
  } finally {
    if (!noErrors(q)) bad.push('1366 px: errors' + errNote(q));
    await q.close();
  }
  // #ex-sheet's sticky head (stamp, title, close) never covers the focused control or its ring, walking the planner with
  // an inject added backwards from the close button and then forwards (WCAG 2.4.11; fix round 5); and the reveal, closed
  // by keyboard, leaves the focus in view (WCAG 2.4.7): Esc on the desk's "The truth revealed", "Show the true map" on
  // Play beside the map. 1366 × 768, 1280 × 720 at 150% (853 × 480), 390 and 320 px.
  const at = (x) => x.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
    const a = document.activeElement, head = document.querySelector('#ex-sheet .ex-sheet-head'), r = a.getBoundingClientRect(), h = window.innerHeight;
    const cs = getComputedStyle(a), ring = cs.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset) || 0);
    const m = document.getElementById('map').getBoundingClientRect();
    ok({ id: a.id || a.getAttribute('data-f') || a.name || a.tagName, inHead: head.contains(a), under: r.top - ring < head.getBoundingClientRect().bottom - 0.5,
      top: Math.round(r.top), seen: r.height > 0 && r.top >= -1 && r.bottom <= h + 1, map: Math.round(Math.max(0, Math.min(m.bottom, h) - Math.max(m.top, 0)) / Math.min(m.height, h) * 100) });
  }))));
  for (const [wd, ht] of [[1366, 768], [853, 480], [390, 844], [320, 640]]) {
    const view = wd < 700 ? { width: wd, height: ht, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: wd, height: ht, deviceScaleFactor: 1 };
    const s = await openPage(ctx, `p10-sheet-focus-${wd}`, { view, reduced: true });
    try {
      await s.evaluate(() => window.ZedDebug.pause());
      await s.evaluate(() => document.getElementById('ex-plan').click());
      await waitFor(s, () => window.ZedDebug.exercise.state.sheet === 'plan');
      await s.evaluate(() => document.getElementById('ex-pl-add').click());
      await s.focus('#ex-sheet-close');
      const under = [];
      let n = 0;
      for (const back of [true, false]) {
        for (let k = 0; k < 150; k++) {
          if (back) await s.keyboard.down('Shift');
          await s.keyboard.press('Tab');
          if (back) await s.keyboard.up('Shift');
          const u = await at(s);
          if (u.inHead) break;
          n++;
          if (u.under) under.push(`${back ? '←' : '→'}${u.id}@${u.top}`);
        }
      }
      if (under.length || n < 20) bad.push(`${wd} px: ${under.length} of ${n} planner stops under the sheet's head: ${under.slice(0, 4).join(', ')}`);
      await s.keyboard.press('Escape');
      // the reveal: a 1-week exercise played through by keyboard; first, a staged decision's Edit at the foot of a long
      // desk brings the form above it into view
      await p10Start(s, P10_UAE, { weeks: 1 });
      await s.evaluate(() => { for (const t of ['A', 'B', 'C', 'D', 'E', 'F']) window.ZedDebug.exercise.stage({ role: 'health', kind: 'hm.guidance', text: t, reason: t }); });
      await s.evaluate(() => { const b = [...document.querySelectorAll('#ex-staged [data-ex="edit"]')].pop(); b.scrollIntoView({ block: 'end' }); b.focus({ preventScroll: true }); b.click(); });
      const edit = await at(s);
      if (edit.id !== 'ex-f-kind' || !edit.seen) bad.push(`${wd} px: a staged decision's Edit left the focus at ${JSON.stringify(edit)}`);
      await p10CommitNone(s);
      await s.focus('#ex-play');
      await s.keyboard.press('Enter');
      await waitFor(s, () => window.ZedDebug.exercise.state.sheet === 'reveal', null, 30000);
      await s.keyboard.press('Escape');
      const esc = await at(s);
      await s.keyboard.press('Enter');
      if (!await s.evaluate(() => window.ZedDebug.exercise.state.sheet)) await s.evaluate(() => document.getElementById('ex-again').click());
      for (let k = 0; k < 20 && !await s.evaluate(() => document.activeElement.id === 'ex-rv-map'); k++) await s.keyboard.press('Tab');
      await s.keyboard.press('Enter');
      const map = await at(s);
      if (esc.id !== 'ex-again' || !esc.seen || map.id !== 'btn-play' || !map.seen || map.map < 50) bad.push(`${wd} px: the reveal closed by keyboard: Esc ${JSON.stringify(esc)}, the true map ${JSON.stringify(map)}`);
    } finally {
      if (!noErrors(s)) bad.push(`${wd} px, the sheet's focus: errors` + errNote(s));
      await s.close();
    }
  }
  // phones, 320, 360 and 390 px: the transport's reasons wrap beside Play, never cut with an ellipsis, in 1 to 3 lines,
  // no taller than Play (the transport keeps its height): the briefing's wait, the decisions' wait, a key refused and the
  // boundary's wait as they come, then each status at its longest (week 12, day 182) (R-P, fix round 7)
  for (const wd of [320, 360, 390]) {
    const t7 = await openPage(ctx, `p10-transport-${wd}`, { view: { width: wd, height: 740, deviceScaleFactor: 1, isMobile: true, hasTouch: true } });
    try {
      await t7.evaluate(() => window.ZedDebug.pause());
      await p10Start(t7, P10_UAE, null, false);
      await t7.keyboard.press('Escape');
      const fit = (key, q) => t7.evaluate((k, x) => {
        const el = document.getElementById('transport-status');
        if (k) el.textContent = window.ZExercise.t(k, x);
        const r = el.getBoundingClientRect(), pl = document.getElementById('btn-play').getBoundingClientRect(), lh = parseFloat(getComputedStyle(el).lineHeight);
        return { text: el.textContent, cut: el.scrollWidth > el.clientWidth + 0.5 || el.scrollHeight > el.clientHeight + 0.5, lines: lh ? Math.round(r.height / lh) : 1, tall: r.height > pl.height + 0.5 };
      }, key || null, q || null);
      const got = [await fit()];
      await t7.evaluate(() => window.ZedDebug.exercise.begin());
      got.push(await fit());
      await p10Blur(t7);
      await t7.keyboard.press('r');
      got.push(await fit());
      // (Commit pressed in the page: the docked transport may cover the button's centre at this height)
      await t7.evaluate(() => { window.ZedDebug.exercise.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }); document.getElementById('ex-commit').click(); });
      if (!await waitFor(t7, () => window.ZedDebug.exercise.state.phase === 'ready')) throw new Error('the commit did not take');
      got.push(await fit());
      for (const [k, q] of [['tr.beginFirst'], ['tr.commitFirst', { week: 12 }], ['tr.waiting', { week: 12, day: 182 }], ['tr.playing', { week: 12, day: 182 }],
        ['tr.keyOff', { key: 'Space' }], ['status.ended'], ['phase.halted']]) got.push(await fit(k, q));
      const w = got.filter((g) => !g.text || g.cut || g.lines > 3 || g.tall);
      if (w.length || got.length !== 11) bad.push(`${wd} px, the transport's status: ${w.slice(0, 3).map((g) => `"${g.text}"${g.cut ? ' cut' : ''}, ${g.lines} lines${g.tall ? ', taller than Play' : ''}`).join('; ')}`);
    } finally {
      if (!noErrors(t7)) bad.push(`${wd} px, the transport: errors` + errNote(t7));
      await t7.close();
    }
  }
  // 1280 × 720 at 100%, with and without reduced motion, where the desk scrolls in its own box: Commit by keyboard leaves
  // the focus on Play, and Reopen by keyboard on Commit, each inside the box and the view with its focus ring; and the
  // skip link's target, the desk's title, with the box scrolled to its foot (R-P, fix round 7)
  for (const red of [false, true]) {
    const k7 = await openPage(ctx, `p10-commit-focus${red ? '-reduced' : ''}`, { view: { width: 1280, height: 720, deviceScaleFactor: 1 }, reduced: red });
    try {
      await k7.evaluate(() => window.ZedDebug.pause());
      await p10Start(k7, P10_UAE);
      const inBox = () => k7.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => {
        const a = document.activeElement, r = a.getBoundingClientRect(), d = document.getElementById('ex-desk'), dr = d.getBoundingClientRect();
        const cs = getComputedStyle(a), ring = cs.outlineStyle === 'none' ? 0 : Math.max(0, parseFloat(cs.outlineWidth) + parseFloat(cs.outlineOffset) || 0);
        const top = Math.max(0, dr.top + d.clientTop), bot = Math.min(window.innerHeight, dr.top + d.clientTop + d.clientHeight);
        ok({ id: a.id, cut: Math.round(Math.max(0, r.bottom + ring - bot, top - (r.top - ring))) });
      }))));
      await k7.evaluate(() => { window.ZedDebug.exercise.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }); document.getElementById('ex-tab-health').click(); window.scrollTo(0, 0); });
      await k7.focus('#ex-tab-health');
      for (let n = 0; n < 40 && !await k7.evaluate(() => document.activeElement.id === 'ex-commit'); n++) await k7.keyboard.press('Tab');
      await k7.keyboard.press('Enter');
      const cm = await inBox();
      await k7.keyboard.down('Shift');
      await k7.keyboard.press('Tab');
      await k7.keyboard.up('Shift');
      const back = (await inBox()).id;
      await k7.keyboard.press('Enter');
      await waitFor(k7, () => window.ZedDebug.exercise.state.phase === 'decide');
      const ro = await inBox();
      await k7.evaluate(() => { document.getElementById('ex-desk').scrollTop = 1e6; window.scrollTo(0, 0); });
      await k7.focus('#btn-guide');
      for (let n = 0; n < 20 && !await k7.evaluate(() => document.activeElement.id === 'ex-skip'); n++) await k7.keyboard.press('Tab');
      await k7.keyboard.press('Enter');
      await sleep(red ? 200 : 1200);
      const sk = await inBox();
      if (cm.id !== 'ex-play' || cm.cut || back !== 'ex-reopen' || ro.id !== 'ex-commit' || ro.cut || sk.id !== 'ex-desk-title' || sk.cut)
        bad.push(`1280 × 720${red ? ', reduced motion' : ''}: the focus cut off by ${JSON.stringify({ commit: cm, back, reopen: ro, skip: sk })}`);
    } finally {
      if (!noErrors(k7)) bad.push(`1280 × 720${red ? ' reduced' : ''}: errors` + errNote(k7));
      await k7.close();
    }
  }
  // a phone: the docked transport steps aside while a reason has focus
  const f = await openPage(ctx, 'p10-phone-dock', { view: VIEW.phone });
  try {
    await f.evaluate(() => window.ZedDebug.pause());
    await p10Start(f, P10_UAE);
    await f.evaluate(() => { document.getElementById('ex-f-reason').scrollIntoView({ block: 'center' }); });
    await sleep(400);
    await f.focus('#ex-f-reason');
    await sleep(200);
    const dk = await f.evaluate(() => ({ typing: document.body.classList.contains('ex-typing'), docked: document.body.classList.contains('transport-docked'), tr: getComputedStyle(document.getElementById('transport')).display }));
    await f.evaluate(() => document.activeElement.blur());
    await sleep(100);
    const dk2 = await f.evaluate(() => ({ typing: document.body.classList.contains('ex-typing'), tr: getComputedStyle(document.getElementById('transport')).display }));
    if (!dk.typing || !dk.docked || dk.tr !== 'none' || dk2.typing || dk2.tr === 'none') bad.push(`the phone's dock: ${JSON.stringify(dk)} then ${JSON.stringify(dk2)}`);
  } finally {
    if (!noErrors(f)) bad.push('phone: errors' + errNote(f));
    await f.close();
  }
  // the halt cover by keyboard alone (plan section 3.17): the observer fails during a turn; Enter on "Copy the record" copies
  // it, Tab reaches Leave and Space on it leaves (R-F, fix round 1); its two console errors are the expected ones. Fix
  // round 6: the fault comes on the turn's fourth day, after a true arrival that no government has reported (day 102);
  // from the halt on, nothing reaches #live (polite, outside the inert page), the headline or the feed, also after
  // #live's 5 s spacing (plan section 3.14: never a fall back to the truth)
  const h = await p10Open(ctx, 'p10-halt', () => {
    let real;
    window.__failAfter = 1e9;
    Object.defineProperty(window, 'ZOfficial', { configurable: true, get() { return real; }, set(v) {
      real = Object.assign({}, v, { observe(sim) {
        return new Proxy(v.observe(sim), { get(t, k) {
          if (k === 'sample') return function () { if (t.sim.day > window.__failAfter) throw new Error('injected observer fault (U10-11)'); return t.sample(); };
          const x = Reflect.get(t, k, t);
          return typeof x === 'function' ? x.bind(t) : x;
        } });
      } });
    } });
  });
  try {
    await h.evaluate(() => window.ZedDebug.pause());
    const held = () => h.evaluate(() => [...document.body.children].filter((el) => el.inert || el.hasAttribute('aria-hidden')).map((el) => el.id || el.tagName).join(','));
    const held0 = await held();
    await p10Start(h, P10_UAE);
    await p10Clip(h, false);
    await h.evaluate(() => {
      window.__failAfter = window.ZedDebug.sim.day + 3;
      window.__afterHalt = [];
      const mo = new MutationObserver((rs) => { if (window.ZedDebug.exercise.state.halted) for (const r of rs) window.__afterHalt.push(`${r.target.id || r.target.parentNode.id || r.target.nodeName}: ${(r.target.textContent || '').slice(0, 80)}`); });
      for (const id of ['live', 'headline', 'feed']) mo.observe(document.getElementById(id), { childList: true, characterData: true, subtree: true });
    });
    await p10CommitNone(h);
    // a country panel stays open behind the cover (Esc on the cover must not close it; fix round 7)
    await h.evaluate(() => window.ZedDebug.select('682'));
    await waitFor(h, () => document.getElementById('cp-name').textContent === 'Saudi Arabia');
    await h.evaluate(() => document.getElementById('ex-play').click());
    const halted = await waitFor(h, () => window.ZedDebug.exercise.state.halted, null, 30000);
    await sleep(5300);
    const quiet = await h.evaluate(() => ({ day: window.ZedDebug.sim.day, writes: window.__afterHalt, live: document.getElementById('live').textContent }));
    if (quiet.day !== 102 || quiet.writes.length) bad.push(`after the halt on day ${quiet.day}: ${quiet.writes.length} writes (${quiet.writes.slice(0, 2).join('; ')}), #live "${quiet.live}"`);
    const at = () => h.evaluate(() => document.activeElement && document.activeElement.id);
    const h0 = await at();
    await h.keyboard.press('Escape');
    const he = await h.evaluate(() => ({ country: !document.getElementById('country').hidden, cover: !document.getElementById('ex-halt').hidden, focus: document.activeElement && document.activeElement.id }));
    if (!he.country || !he.cover || he.focus !== 'ex-halt-copy') bad.push(`Esc on the halt cover: ${JSON.stringify(he)}`);
    await h.keyboard.press('Enter');
    const said = await waitFor(h, () => document.getElementById('ex-status').textContent === 'Copied.', null, 3000);
    const clip = await h.evaluate(() => (window.__clip || '').length);
    await h.keyboard.press('Tab');
    const h1 = await at();
    await h.keyboard.press('Space');
    await sleep(300);
    const h2 = await h.evaluate(() => ({ lock: window.ZedDebug.exercise.state.lock, cover: !document.getElementById('ex-halt').hidden, focus: document.activeElement && document.activeElement.id }));
    const held1 = await held();
    if (held1 !== held0) bad.push(`inert or aria-hidden after leaving the halt cover: "${held1}" (before "${held0}")`);
    const errs = h._log.errors;
    if (!halted || h0 !== 'ex-halt-copy' || !said || clip < 100 || h1 !== 'ex-halt-leave' || h2.lock || h2.cover || h2.focus !== 'btn-play' || errs.length !== 2 ||
      !/official figures failed/.test(errs[0]) || !/the exercise cannot continue/.test(errs[1])) bad.push(`the halt cover by keyboard: ${JSON.stringify({ halted, h0, said, clip, h1, h2, errs: errs.length })}`);
  } finally {
    await h.close();
  }
  check('[p10-layout] U10-11: no horizontal scroll at 1440, 1280, 1024, 390 and 320 px in both themes, 44 px phone targets; a keyboard-only turn, the facilitator\'s injects and answers keeping the focus; a two-press control armed past 10 s until Esc; a boundary scrolls the desk in at 1024 px; a proposal brings its reason into view at 1366 px; #ex-status; the phone dock steps aside; printing shows only the open sheet',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U10-13: strings. In the pseudo locale every exercise text on the desk, the facilitator panel and the sheets (the
// briefing, a new inject, the run sheet, the reveal and the report) is bracketed, except formatter output and engine
// texts (marked data-ex-fmt, or the countries' names, numbers, the plan's own words and the engine's labels); and the
// U4-7 wording scan passes with the desk and the report open.
const p10Unbracketed = (page, roots, extra) => page.evaluate((roots, extra) => {
  const D = window.ZedDebug, w = D.world, f = D.exercise.fmt(), Z = window.ZSim, rec = D.exercise.recordObj;
  const ok = new Set(extra.concat([window.ZExercise.USE]));
  for (const c of w.countries) { ok.add(c.name); ok.add(f.name(c.key)); ok.add(f.nameStart(c.key)); }
  for (const id of Object.keys(Z.PRESETS)) ok.add(Z.PRESETS[id].label);
  for (const m of Z.PARAM_META) { ok.add(m.label); if (m.labels) for (const k of Object.keys(m.labels)) ok.add(m.labels[k]); }
  if (rec) { ok.add(rec.plan.title); for (const t of rec.plan.cell.teams) ok.add(t.name); }
  const words = [...ok].filter(Boolean).sort((a, b) => b.length - a.length);
  const out = [];
  for (const sel of roots) {
    const root = document.querySelector(sel);
    if (!root) continue;
    const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest('[hidden], [data-ex-fmt], option, script, style') || !el.getClientRects().length) continue;
      let s = n.textContent;
      for (let k = 0; k < 6 && /[⟦⟧]/.test(s); k++) s = s.replace(/⟦[^⟦⟧]*⟧/g, ' ');
      for (const x of words) if (s.includes(x)) s = s.split(x).join(' ');
      if (!/^[\s\d.,:;·×%+\-−–—#()…/'"KMBTD|~]*$/.test(s)) out.push(`${sel} ${el.tagName.toLowerCase()}: "${s.trim().slice(0, 50)}"`);
    }
  }
  return out;
}, roots, extra || []);
async function p10StringChecks(ctx) {
  const bad = [];
  let note = '';
  const p = await openPage(ctx, 'p10-strings', { view: VIEW.desktop });
  try {
    await p.evaluate(() => window.ZedDebug.pause());
    await p10Start(p, P10_UAE, { weeks: 1, injects: [{ week: 1, kind: 'leak', key: '586' }] });
    await p.evaluate(() => window.ZedDebug.exercise.locale('pseudo'));
    const desk = ['#ex-desk', '#ex-fac'], sheet = ['#ex-sheet-title', '#ex-sheet-stamp', '#ex-sheet-body'], found = [];
    for (const role of ['health', 'border', 'foreign', 'log']) {
      await p.click(`#ex-tab-${role}`);
      found.push(...(await p10Unbracketed(p, desk)).map((x) => `${role}: ${x}`));
    }
    const sheets = [];
    for (const [open, mode] of [[() => p.evaluate(() => window.ZedDebug.exercise.sheet('brief')), 'brief'], [() => p.click('#ex-new-inject'), 'inject'], [async () => { await p.click('#ex-runsheet'); await p.click('#ex-runsheet'); }, 'runsheet'],
      [async () => { await p.click('#ex-truth'); await p.click('#ex-truth'); }, 'truth']]) {
      await open();
      await sleep(100);
      sheets.push(await p.evaluate(() => window.ZedDebug.exercise.state.sheet));
      found.push(...(await p10Unbracketed(p, sheet)).map((x) => `${mode}: ${x}`));
      await p.keyboard.press('Escape');
    }
    await p.click('#ex-issue-all');
    await p.evaluate(() => { const X = window.ZedDebug.exercise; X.stage({ role: 'border', kind: 'air', value: 'closed', reason: 'r' }); X.commit(); X.play(1); });
    await waitFor(p, () => window.ZedDebug.exercise.state.phase === 'reveal', null, 30000);
    found.push(...(await p10Unbracketed(p, sheet)).map((x) => `reveal: ${x}`));
    if (!await p10Aar(p)) bad.push('the report did not open');
    found.push(...(await p10Unbracketed(p, sheet)).map((x) => `report: ${x}`));
    if (found.length) bad.push(`unbracketed: ${found.slice(0, 4).join(' | ')} (${found.length})`);
    if (sheets.join() !== 'brief,inject,runsheet,truth') bad.push(`sheets ${sheets.join()}`);
    // the U4-7 wording scan, in English, with the desk and the report open
    await p.evaluate(() => window.ZedDebug.exercise.locale('en'));
    await p.click('#ex-sheet-close');
    await p.click('#ex-again');
    await sleep(200);
    const w = await wordingScan(p);
    await p.keyboard.press('Escape');
    const w2 = await wordingScan(p);
    if (w.length || w2.length) bad.push(`U4-7: ${w.concat(w2).slice(0, 3).join('; ')}`);
    note = 'desk (4 tabs), panel, briefing, new inject, run sheet, Truth now, reveal and report bracketed';
  } finally {
    if (!noErrors(p)) bad.push('errors' + errNote(p));
    await p.close();
  }
  check('[p10-strings] U10-13: in the pseudo locale every exercise text on the desk, the panel and the sheets is bracketed (formatter output and engine texts exempt); the U4-7 wording scan passes with the desk and the report open',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// The package-10 checks, after U9-1 and U9-2 and before the fog checks (or alone with --exercise-only).
async function p10Main(browser) {
  const each = async (name, fn) => {
    const ctx = await browser.createBrowserContext();
    try { await attempt(name, () => fn(ctx)); } finally { await ctx.close(); }
  };
  await each('[p10-planner] U10-1 entry and planner', p10PlannerChecks);
  await each('[p10-turns] U10-2 turns', p10TurnChecks);
  await each('[p10-decide] U10-3 decisions', p10DecisionChecks);
  await each('[p10-injects] U10-4 injects', p10InjectChecks);
  await each('[p10-ministry] U10-5 the ministry\'s count and requests', p10MinistryChecks);
  await each('[p10-guards] U10-6 guards', p10GuardChecks);
  await each('[p10-leak] U10-7 leak scan', p10LeakChecks);
  await each('[p10-report] U10-8 reveal and report', p10ReportChecks);
  await each('[p10-save] U10-9 Copy and Save', p10SaveChecks);
  await each('[p10-persist] U10-10 persistence', p10PersistChecks);
  await each('[p10-layout] U10-11 layout and access', p10LayoutChecks);
  await attempt('[p10-noninterference] U10-12 non-interference', () => p10NonInterference(browser));
  await each('[p10-strings] U10-13 strings', p10StringChecks);
}

// ---------------------------------------------------------------- package 11: pathogen mode (U11-1 … U11-11)
// Package 11 (SPEC §5.11, §7.6; docs/package-11-plan.md section 9): pathogen mode in the page, after the package-10 checks and
// before the fog checks (or alone with --pathogen-only), each in a browser context of its own and failing on page
// errors. Only the in-sample presets ever run (EF-18): COVID-19-like and 2009 H1N1-like. The SARS-like and mpox-like
// presets are only selected in the setup (U11-2), never started, and nothing of theirs is printed. No screenshot shows
// the guide.
const P11_RUN = new Set(['covid', 'h1n1']);
// A pathogen scenario code of an in-sample preset, at the page's pre-selected orders level unless `extra` sets one.
async function p11Code(page, id, pz, seed, extra) {
  if (!P11_RUN.has(id)) throw new Error(`U11: the ${id} preset is never run before the held-out measurement`);
  return page.evaluate((a, b, c, x) => {
    const P = window.ZSim.PATHOGEN, pr = P.PRESETS[a].params;
    return P.encode({ patientZero: b, seed: c, params: Object.assign({}, pr, { surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, orders: P.ordersFor(pr).level, startMonth: 3 }, x || {}) });
  }, id, pz, seed, extra || null);
}
// Loads a code through the URL hash (a run of the visitor's own, paused at day 0) and waits for its mode.
async function p11Load(page, code) {
  await page.evaluate((c) => { window.location.hash = c; }, code);
  const ok = await waitFor(page, (c) => window.ZedDebug.mode === (c[0] === 'P' ? 'pathogen' : 'zombie') && window.ZedDebug.sim.day === 0 &&
    decodeURIComponent(location.hash) === '#' + c && !document.body.classList.contains('is-demo'), code, 15000);
  await page.evaluate(() => window.ZedDebug.pause());
  if (!ok) throw new Error('the code did not load: ' + code);
}
// What a visitor can read under `root` (the page by default): visible text nodes (outside [data-regional] when asked,
// and outside `not` when given), the text of SVG titles (tooltips), every title, aria-label, aria-valuetext,
// placeholder and alt outside hidden parts, and the CSS generated text (::before, ::after) of every visible element
// (R-P round 4: the odds' empty bar said the zombie outcomes through CSS content, which the text scans never saw).
const p11Text = (page, root, noRegional, not) => page.evaluate((r, nr, x) => {
  const base = r ? document.querySelector(r) : document.body, out = [];
  if (!base) return out;
  const skip = (el) => !!el.closest('script, style, [hidden]') || (nr && !!el.closest('[data-regional]')) || (x && !!el.closest(x));
  const tw = document.createTreeWalker(base, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement;
    if (!el || skip(el)) continue;
    const tip = el.tagName.toLowerCase() === 'title' && el.parentElement && el.parentElement.closest('svg') && el.parentElement.getClientRects().length > 0;
    if (!tip && (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden')) continue;
    if (n.textContent.trim()) out.push(n.textContent.trim());
  }
  for (const el of base.querySelectorAll('[title], [aria-label], [aria-valuetext], [placeholder], [alt]')) {
    if (skip(el)) continue;
    for (const a of ['title', 'aria-label', 'aria-valuetext', 'placeholder', 'alt']) if (el.hasAttribute(a)) out.push(el.getAttribute(a));
  }
  for (const el of [base, ...base.querySelectorAll('*')]) {
    if (skip(el) || !el.getClientRects().length) continue;
    for (const ps of ['::before', '::after']) {
      const c = getComputedStyle(el, ps).content, q = c && c !== 'none' && c !== 'normal' ? [...c.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((m) => m[1]).join('').trim() : '';
      if (/[A-Za-z]/.test(q)) out.push(q);
    }
  }
  return out;
}, root || null, !!noRegional, not || null);
// The zombie outcome words pathogen mode never says (M8: no outcome `fell`; the long night is "Still spreading"), which
// ZTerms.BAN does not list: the run, the odds and the end card are scanned for them too.
const P11_ZOUT = ['fell', 'long night'];
const p11Ban = (page) => page.evaluate(() => window.ZTerms.BAN.slice());
const p11Banned = (texts, words) => texts.filter((t) => words.some((w) => new RegExp('\\b' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '\\s+'), 'i').test(t)));
const p11Errs = (page) => (page._log.errors.length ? `; errors: ${page._log.errors.slice(0, 2).join(' | ')}` : '');
const p11Vis = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); return !!el && !el.closest('[hidden]') && el.getClientRects().length > 0; }, sel);

// U11-1: the mode switch and the default state.
async function p11ModeChecks(ctx) {
  const page = await openPage(ctx, 'p11-mode', { view: VIEW.desktop });
  await installFogHelpers(page);
  const store = () => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));
  const zText = () => page.evaluate(() => ({
    sf: document.querySelector('.standfirst').textContent, tiles: [...document.querySelectorAll('#tiles .tile-label')].map((e) => e.textContent),
    metric: document.getElementById('btn-metric').textContent, cp: [...document.querySelectorAll('#country .cp-stats dt')].map((e) => e.textContent),
    route: document.getElementById('cp-route-title').textContent, note: document.getElementById('resp-note').textContent,
    odds: ['odds-run', 'ec-odds', 'odds-blurb', 'odds-unit'].map((id) => document.getElementById(id).textContent),
    tl: [...document.querySelectorAll('#timeline-svg text.band-label, #timeline-svg text.log-label')].map((e) => e.textContent),
    paths: document.querySelectorAll('#timeline-svg path, #cp-chart path').length, pz: document.querySelector('label[for="pz-select"]').textContent,
    fogHelp: document.getElementById('setup-fog-help').textContent, legend: document.getElementById('legend').textContent,
    levers: [...document.querySelectorAll('#response-sliders label')].map((e) => e.textContent), stamp: !!document.querySelector('#pg-stamp:not([hidden])'),
    strip: document.getElementById('fallen-strip').hasAttribute('hidden'), body: document.body.className.includes('is-pathogen'),
    // (the odds' empty bar, CSS generated text: the zombie outcomes in zombie mode, the pathogen segments in pathogen mode)
    oddsPh: getComputedStyle(document.getElementById('odds-bar'), '::before').content,
  }));
  const s0 = await page.evaluate(() => ({ mode: window.ZedDebug.mode, demo: document.body.classList.contains('is-demo'), model: 'model' in window.ZedDebug.sim.params, avail: window.ZedDebug.pathogen }));
  const z0 = await zText(), st0 = await store();
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await sleep(150);
  const f0 = await page.evaluate(() => ({ focus: document.activeElement && document.activeElement.id, grp: !document.getElementById('outbreak-group').hidden,
    z: document.querySelector('#outbreak-group input[value="zombie"]').checked }));
  await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
  const f1 = await page.evaluate(() => ({ mode: window.ZedDebug.setupMode, pg: !document.getElementById('pg-setup').hidden, zp: document.getElementById('preset-group').hidden,
    covid: document.querySelector('#pg-preset-options input[value="covid"]').checked, code: document.getElementById('code-input').value }));
  await page.click('#btn-start');
  const started = await waitFor(page, () => window.ZedDebug.mode === 'pathogen' && document.getElementById('setup').hidden, null, 10000);
  await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(30); });
  const p1 = await zText();
  const pz = await page.evaluate(() => ({ preset: window.ZSim.PATHOGEN.presetOf(window.ZedDebug.sim.params), model: window.ZedDebug.sim.params.model }));
  // back to the zombie outbreak with U6-2's scenario code, to day 60: package 10's history hash
  const code = await scenarioCode(page, '076', 'lurker', 5);
  await loadCode(page, code);
  await page.evaluate(() => window.ZedDebug.runTo(60));
  const back = await page.evaluate(async (c) => {
    const D = window.ZedDebug, Z = window.ZSim, w = D.world, dec = Z.decode(c), i = w.indexOf(dec.patientZero);
    const s = Z.createSim(w, Object.assign({}, Z.DEFAULT_PARAMS, dec.params), dec.seed >>> 0, { history: true });
    s.seedOutbreak(dec.patientZero, 5, w.split && w.split[i] === 1 ? { region: Number.isInteger(dec.region) ? dec.region : Z.defaultRegion(w, dec.patientZero) } : undefined);
    while (s.day < 60 && !s.outcome) if (!s.step(1)) break;
    return { mode: D.mode, day: D.sim.day, sha: await window.__simSha(D.sim), free: await window.__simSha(s), model: 'model' in D.sim.params, setup: D.setupMode };
  }, code);
  const z1 = await zText(), st1 = await store();
  // a fresh load with no hash: the zombie demo, whatever was chosen before (the mode is never stored)
  await page.goto(opt.url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  const s2 = await page.evaluate(() => ({ mode: window.ZedDebug.mode, setup: window.ZedDebug.setupMode, demo: document.body.classList.contains('is-demo'), model: 'model' in window.ZedDebug.sim.params }));
  // What a disease run leaves in place (R-P round 3): a COVID-19-like run with China's panel open and fog turned on and off,
  // then U6-2's zombie code to day 60 with Brazil's panel open, against the same zombie code on a fresh page. The panel,
  // tiles, timeline, legend, board, World response, masthead, map tools, odds, dispatches, extras and transport must be the
  // same, as a visitor sees them (hidden parts skipped, an empty path the same as none; compared as multisets of element
  // lines).
  const snapZ = () => page.evaluate(() => {
    const out = {}, ATTRS = ['d', 'class', 'title', 'aria-label', 'aria-valuetext', 'aria-pressed', 'x', 'y', 'x1', 'x2', 'y1', 'y2', 'width', 'height', 'style', 'data-z'];
    for (const sel of ['#tiles', '#country', '#timeline-svg', '#legend', '#board', '#response', '#masthead', '#map-tools', '#odds', '#dispatches', '#extras', '#transport']) {
      const lines = [], walk = (el, depth) => {
        if (el.hasAttribute('hidden')) return;
        const a = ATTRS.filter((k) => el.hasAttribute(k) && el.getAttribute(k) !== '').map((k) => `${k}=${el.getAttribute(k)}`).join(' ');
        const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
        lines.push(`${depth} ${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''} ${a}${own ? ' "' + own + '"' : ''}`);
        for (const c of el.children) walk(c, depth + 1);
      };
      const root = document.querySelector(sel);
      if (root) walk(root, 0);
      out[sel] = lines;
    }
    return out;
  });
  const zombie60 = async () => {
    if (!await loadCode(page, code)) throw new Error('the zombie code did not load');
    await page.evaluate(() => { window.ZedDebug.runTo(60); window.ZedDebug.select('076'); });
    await sleep(900);
    return snapZ();
  };
  await p11Load(page, await p11Code(page, 'covid', '156', 2));
  await page.evaluate(() => { window.ZedDebug.runTo(150); window.ZedDebug.select('156'); });
  await sleep(400);
  await page.evaluate(() => window.ZedDebug.setFog(true));
  await sleep(400);
  await page.evaluate(() => window.ZedDebug.setFog(false));
  await sleep(400);
  const afterPg = await zombie60();
  await page.goto(opt.url, { waitUntil: 'load', timeout: 60000 });
  await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  const freshZ = await zombie60();
  const left = [];
  for (const k of Object.keys(freshZ)) {
    const m = new Map();
    for (const l of freshZ[k]) m.set(l, (m.get(l) || 0) + 1);
    for (const l of afterPg[k]) { if (m.get(l)) m.set(l, m.get(l) - 1); else left.push(`${k} +${l.slice(0, 90)}`); }
    for (const [l, n] of m) if (n > 0) left.push(`${k} −${l.slice(0, 90)}`);
  }
  const same = JSON.stringify(z0) === JSON.stringify(z1), changed = p1.sf !== z0.sf && p1.stamp && p1.body && p1.strip && JSON.stringify(p1.tiles) !== JSON.stringify(z0.tiles) &&
    p1.oddsPh !== z0.oddsPh;
  check('[p11-mode] U11-1: the page opens in zombie mode with the demo; the setup offers the outbreak choice (first focus #pz-select); a disease run switches every surface; a zombie code restores every zombie text exactly, with U6-2\'s day-60 history hash and no `model` key; nothing is stored; a fresh load is the zombie demo again; after a disease run with a panel open and fog turned on and off, a zombie run\'s panel, tiles, timeline, legend, board, World response, masthead, map tools, odds and dispatches are a fresh page\'s',
    s0.avail && s0.mode === 'zombie' && s0.demo && !s0.model && !z0.stamp && f0.focus === 'pz-select' && f0.grp && f0.z && f1.mode === 'pathogen' && f1.pg && f1.zp && f1.covid &&
    /^P[12]-/.test(f1.code) && started && pz.preset === 'covid' && pz.model === 'pathogen' && changed && back.mode === 'zombie' && back.day === 60 &&
    back.sha === back.free && back.sha.startsWith('d54e7f84b9e2') && !back.model && back.setup === 'zombie' && same && st0 === st1 && s2.mode === 'zombie' &&
    s2.setup === 'zombie' && s2.demo && !s2.model && freshZ['#country'].length > 100 && left.length === 0 && page._log.errors.length === 0,
    `demo ${JSON.stringify(s0)}; setup ${JSON.stringify(f0)} → ${JSON.stringify(f1)}; run ${pz.preset}, texts switched ${changed}; back ${back.sha.slice(0, 12)} (free ${back.free.slice(0, 12)}), same texts ${same}` +
    `${same ? '' : ` (${JSON.stringify(z0).slice(0, 200)} vs ${JSON.stringify(z1).slice(0, 200)})`}; stored same ${st0 === st1}; reload ${JSON.stringify(s2)}; ` +
    `after a disease run: ${left.length ? left.length + ' element lines differ from a fresh page (' + left.slice(0, 4).join(' | ') + ')' : `same as a fresh page (${Object.values(freshZ).reduce((a, x) => a + x.length, 0)} element lines)`}${p11Errs(page)}`);
  await page.close();
}

// U11-2: the setup's disease block: the derived values, the orders pre-selection and its words, the close-contact preset's
// pre-selection and caveat (selected, never started), an infeasible disease refused with its reason.
async function p11SetupChecks(ctx) {
  const page = await openPage(ctx, 'p11-setup', { view: VIEW.desktop });
  await page.evaluate(() => window.ZedDebug.pause());
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
  const bad = [];
  const read = (id) => page.evaluate((x) => {
    const P = window.ZSim.PATHOGEN, T = (k, p) => window.ZTerms.t('pathogen', k, p), d = window.ZedDebug;
    document.querySelector(`#pg-preset-options input[value="${x}"]`).click();
    document.getElementById('su-about').open = true;   // (package 14: the disease's settings fold, opened first)
    const pr = P.PRESETS[x].params, D = P.derive(pr), o = P.ordersFor(pr), cfr = pr.ifr / (1 - pr.subclinical);
    const share = (v) => { const p = +v * 100; return !(p > 0) ? '0%' : (p >= 10 ? String(Math.round(p)) : p >= 1 ? String(+p.toFixed(1)) : String(+p.toPrecision(3))) + '%'; };
    const days = (v) => `${+v.toFixed(1)} ${+v.toFixed(1) === 1 ? 'day' : 'days'}`;
    const want = { derived: T('setup.derived', { L: days(D.L), P: days(D.P), theta: share(pr.presym), D: days(D.D), hs: share(D.hs), Dh: days(D.Dh), cfr: share(D.cfr), psi: D.psi }),
      note: P.PRESETS[x].route === 'contact' ? T('setup.orders.contact') : T('setup.orders.psi', { level: P.PARAM_META.find((m) => m.key === 'orders').labels[o.level], cfr: share(cfr), psi: P.psi(cfr) }),
      sources: T('setup.sources', { list: P.PRESETS[x].sources.join('; ') }), caveat: P.PRESETS[x].caveat || '', level: o.level,
      // (R-T step 9, round 3: the totals sentence under every preset; the admission share's help)
      totals: T('caveat.totals'), ihr: T('help.ihr'), ihrLabel: T('label.ihr') };
    const vis = (id) => { const el = document.getElementById(id); return !!el && !el.hidden && el.getClientRects().length > 0; };
    const got = { derived: document.getElementById('pg-derived').textContent, note: document.getElementById('pg-orders-note').textContent,
      sources: document.getElementById('pg-sources').textContent, caveat: vis('pg-caveat') ? document.getElementById('pg-caveat').textContent : '',
      level: P.PARAM_META.find((m) => m.key === 'orders').steps[+document.getElementById('sp-orders').value],
      check: vis('pg-check'), start: document.getElementById('btn-start').disabled, mode: d.setupMode,
      totals: vis('pg-totals') ? document.getElementById('pg-totals').textContent : '', ihr: (document.getElementById('sh-ihr') || {}).textContent,
      // (R-T step 9, round 4: the setting's label as an admission share)
      ihrLabel: (document.querySelector('#pg-setup label[for="sp-ihr"]') || {}).textContent };
    return { ok: got.derived === want.derived && vis('pg-derived') && got.note === want.note && got.sources === want.sources && got.caveat === want.caveat &&
      got.level === want.level && !got.check && !got.start && got.mode === 'pathogen' && got.totals === want.totals && got.ihr === want.ihr && got.ihrLabel === want.ihrLabel,
      got: x === 'covid' || x === 'h1n1' ? got : { level: got.level, note: got.note } };
  }, id);
  // the in-sample presets (their words printed), then the held-out presets, selected only (their values never printed)
  const c = await read('covid'), h = await read('h1n1');
  if (!c.ok) bad.push('covid ' + JSON.stringify(c.got));
  if (!h.ok) bad.push('h1n1 ' + JSON.stringify(h.got));
  const s = await read('sars'), m = await read('mpox');
  if (!s.ok) bad.push('the SARS-like preset\'s lines differ');
  if (!m.ok) bad.push('the mpox-like preset\'s lines differ');
  // (R-T step 9, round 3: and that governments still close travel by the same rules for every disease)
  const contact = m.got.level === 0 && /close, mostly sexual, contact/.test(m.got.note) && /still close flights and borders by the World response's travel policy, by the same rules for every disease/.test(m.got.note);
  // back to the COVID-19-like preset; its orders lever set by hand to another level, the note says it is the visitor's choice
  // and names the pre-selected level (R-T); set back, the pre-selection's own note again
  await read('covid');
  const hand = await page.evaluate(() => {
    const P = window.ZSim.PATHOGEN, T = (k, p) => window.ZTerms.t('pathogen', k, p), o = P.ordersFor(P.PRESETS.covid.params).level;
    const labels = P.PARAM_META.find((m) => m.key === 'orders').labels, inp = document.getElementById('sp-orders'), note = () => document.getElementById('pg-orders-note').textContent;
    const set = (k) => { inp.value = String(k); inp.dispatchEvent(new Event('input', { bubbles: true })); };
    const before = note();
    set(o === 0 ? 1 : 0);
    const changed = note();
    set(o);
    const back = note();
    return { level: labels[o], before, changed, back, ok: before.startsWith('Pre-selected: ' + labels[o] + ', ') && changed === T('setup.orders.changed', { level: labels[o] }) && back === before };
  });
  // then an infeasible disease: a generation interval no longer than the incubation
  const inf = await page.evaluate(() => {
    const inp = document.getElementById('sp-generation');
    inp.value = '0';
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    const T = (k, p) => window.ZTerms.t('pathogen', k, p), el = document.getElementById('pg-check');
    const r = { shown: !el.hidden, text: el.textContent, want: T('check.off', { why: T('check.gen') }), start: document.getElementById('btn-start').disabled, code: document.getElementById('code-input').value,
      derived: !document.getElementById('pg-derived').hidden, preset: (document.querySelector('#pg-preset-options input:checked') || {}).value };
    inp.value = String(window.ZSim.PATHOGEN.PARAM_META.find((x) => x.key === 'generation').steps.indexOf(7.5));
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    r.after = { shown: !el.hidden, start: document.getElementById('btn-start').disabled, code: document.getElementById('code-input').value, preset: (document.querySelector('#pg-preset-options input:checked') || {}).value };
    return r;
  });
  const refused = inf.shown && inf.text === inf.want && inf.start && inf.code === '' && !inf.derived && inf.preset === 'custom' && !inf.after.shown && !inf.after.start &&
    /^P[12]-/.test(inf.after.code) && inf.after.preset === 'covid';
  await page.keyboard.press('Escape');
  const shut = await waitFor(page, () => document.getElementById('setup').hidden);
  const still = await page.evaluate(() => ({ mode: window.ZedDebug.mode, demo: document.body.classList.contains('is-demo') }));
  check('[p11-setup] U11-2: the disease block shows each preset\'s derived values, sources and pre-selected orders level with its words (the level named, CDC 2007\'s index, a design choice; Never for the close-contact preset, with its caveat and the same travel rules for every disease; a level set by hand called the visitor\'s choice), and under every preset that its totals are the model\'s, its hospital setting labelled and explained as an admission share; an infeasible disease shows the engine\'s reason, disables Start and writes no code',
    bad.length === 0 && contact && hand.ok && refused && shut && still.mode === 'zombie' && still.demo && page._log.errors.length === 0,
    `${bad.join('; ') || 'presets ok'}; covid ${c.got.level}: "${c.got.note}"; changed by hand: "${hand.changed}"${hand.ok ? '' : ` (before "${hand.before}", back "${hand.back}")`}; close contact ${contact}; refused ${refused} ("${inf.text}")${p11Errs(page)}`);
  await page.close();
}

// U11-3: a COVID-19-like run from China: the tiles, the five bands, the legend, the feed, the stamp; no zombie word in any
// text, title or aria-label; the hospital line in the truth view only.
async function p11RunChecks(ctx) {
  const page = await openPage(ctx, 'p11-run', { view: VIEW.desktop });
  await p11Load(page, await p11Code(page, 'covid', '156', 2));
  // the odds' empty bar (CSS generated text) before any replay names pathogen mode's own segments (R-P round 4), at day 0
  // and below at day 200
  const oddsPh = () => page.evaluate(() => {
    const b = document.getElementById('odds-bar'), T = (k) => window.ZTerms.t('pathogen', k);
    return { empty: !b.firstChild, vis: !b.closest('[hidden]') && b.getClientRects().length > 0, ph: getComputedStyle(b, '::before').content,
      want: JSON.stringify([T('odds.seg.spreading'), T('odds.seg.over')].join(' · ')) };
  });
  const ph0 = await oddsPh();
  // R-T step 9, round 4: on day 1 every untouched country's panel reads no infections acquired there, live and scrubbed
  // back to from day 2 (the per-day history's Float32 rounding read 1 to 3 in seven of them, beside "Not reached")
  const phantom = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, CLEAN = window.ZSim.STATUS.CLEAN, out = [];
    D.runTo(1);
    const v = s.dayView(1), keys = [];
    for (let i = 0; i < s.world.countries.length; i++) if (s.world.inhabited[i] && v.status[i] === CLEAN) keys.push(i);
    const scan = async (how) => {
      for (const i of keys) {
        D.select(s.world.countries[i].key);
        await new Promise((r) => setTimeout(r, 0));
        const t = document.getElementById('cp-humans').textContent;
        if (!/^0 · 0%$/.test(t)) out.push(`${s.world.countries[i].name} ${t} (${how})`);
      }
    };
    await scan('live');
    // (R-T round 2: every reached country's figure on days 1, 14 and 60, live, for the scrubbed reading below; the
    // Hardest hit tab on day 1)
    const reached = {}, board1 = [...document.querySelectorAll('#board-list .val')].map((e) => e.textContent), tile1 = document.getElementById('tv-humans').textContent;
    const read = async (d) => {
      const vd = s.dayView(d), m = {};
      for (let i = 0; i < s.world.countries.length; i++) {
        if (!s.world.inhabited[i] || vd.status[i] === CLEAN) continue;
        D.select(s.world.countries[i].key);
        await new Promise((r) => setTimeout(r, 0));
        m[s.world.countries[i].key] = document.getElementById('cp-humans').textContent;
      }
      return { m, tile: document.getElementById('tv-humans').textContent };
    };
    reached[1] = await read(1);
    D.runTo(2); D.view(1);
    await scan('scrubbed');
    D.view(s.day);
    D.runTo(14);
    reached[14] = await read(14);
    D.runTo(60);
    reached[60] = await read(60);
    document.getElementById('cp-close').click();
    return { n: keys.length, out, reached, board1, tile1 };
  });
  await page.evaluate(() => { window.ZedDebug.runTo(200); window.ZedDebug.select('156'); });
  await sleep(600);
  // R-T round 2: scrubbed back to days 1, 14 and 60 from day 200, every reached country's "Infections acquired here" reads
  // as it did live (round 4's rule set reached countries to 0 on the per-day history's Float32 rows: SARS-like from China
  // on day 14 read 0 in China beside "Infected so far 39"), China's above 0 while the world's tile is; no figure that
  // rounds to nobody beside a share above 0 (SHOULD); and on day 200 and scrubbed to day 150 a reached country, not yet
  // declared clear, with nobody infected reads "If it returns", never "Still spreading"; the share-ever-infected map's
  // strongest shade is the most infected (its countries and China's region dots), as its legend says
  const r2 = await page.evaluate(async (live) => {
    const D = window.ZedDebug, s = D.sim, ST = window.ZSim.STATUS, W = s.world, PT = window.ZTerms.PATHOGEN;
    const tick = () => new Promise((r) => setTimeout(r, 0)), o = { mism: [], zero: [], why: [], whyBad: [], cls: [], dots: [], china: {} };
    for (const d of [1, 14, 60]) {
      D.view(d); await tick();
      for (const [k, want] of Object.entries(live[d].m)) {
        D.select(k); await tick();
        const t = document.getElementById('cp-humans').textContent;
        if (t !== want) o.mism.push(`day ${d} ${k}: live "${want}", scrubbed "${t}"`);
        if (/^0 · (?!0%)/.test(t) || /^0 · (?!0%)/.test(want)) o.zero.push(`day ${d} ${k}: "${t}"`);
      }
      o.china[d] = { panel: live[d].m['156'], tile: document.getElementById('tv-humans').textContent, liveTile: live[d].tile };
    }
    for (const d of [s.day, 150]) {
      D.view(d); await tick();
      const v = s.dayView(d);
      for (let i = 0; i < W.countries.length; i++) {
        const vs = v.status[i];
        if (!W.inhabited[i] || vs === ST.CLEAN || vs === ST.CLEARED || Math.round(v.E[i] + v.Z[i]) !== 0) continue;
        D.select(W.countries[i].key); await tick();
        const h = document.getElementById('cp-why-title').textContent, t = document.getElementById('cp-why-text').textContent;
        o.why.push(W.countries[i].key);
        // (R-T round 3: scrubbed back, the sentence names the view day and the live day the rates are from)
        const want = d === s.day ? window.ZTerms.t('pathogen', 'why.rt.none', { n: window.ZSim.PATHOGEN.CONSTANTS.PG_CLEAR_DAYS })
          : window.ZTerms.t('pathogen', 'why.rt.noneOn', { vday: d, day: s.day, n: window.ZSim.PATHOGEN.CONSTANTS.PG_CLEAR_DAYS });
        if (h !== PT['why.head.none'] || t.includes(PT['why.up']) || !t.startsWith(want.split(' If ')[0])) o.whyBad.push(`day ${d} ${W.countries[i].name}: ${h} | ${t.slice(0, 80)}`);
      }
    }
    // R-T round 3: scrubbed back to day 150 from the live day, a reached country with people infected that day reads "Rates
    // on day {live day}" with the live day's rates and no verdict (growing, shrinking, the depleted pool, the knife edge),
    // never "Why it is shrinking … Fewer people are left to catch it" over a day it was growing; live, the same countries keep
    // the live day's heading; no sentence ends "(Rates as of day N.)"
    o.rates = { n: 0, bad: [], live: 0, liveBad: [] };
    const VERD = [PT['why.up'], PT['why.down'], PT['why.downDepleted'], PT['why.downDepletedRisk'], PT['why.knife']], rk = [];
    D.view(150); await tick();
    const v150 = s.dayView(150);
    for (let i = 0; i < W.countries.length; i++) {
      const vs = v150.status[i];
      if (!W.inhabited[i] || vs === ST.CLEAN || vs === ST.CLEARED || Math.round(v150.E[i] + v150.Z[i]) === 0) continue;
      D.select(W.countries[i].key); await tick();
      const h = document.getElementById('cp-why-title').textContent, t = document.getElementById('cp-why-text').textContent;
      o.rates.n++; rk.push(W.countries[i].key);
      if (h !== window.ZTerms.t('pathogen', 'why.head.rates', { day: s.day }) || !t.startsWith(`On day ${s.day}, each infectious person here infects `) || VERD.some((w) => t.includes(w)) || /\(Rates as of day/.test(t)) o.rates.bad.push(`${W.countries[i].name}: ${h} | ${t.slice(0, 90)}`);
    }
    D.view(s.day); await tick();
    const vl = s.dayView(s.day);
    for (const k of rk) {
      const i = W.indexOf(k);
      if (vl.status[i] === ST.CLEARED || Math.round(vl.E[i] + vl.Z[i]) === 0) continue;
      D.select(k); await tick();
      const h = document.getElementById('cp-why-title').textContent;
      o.rates.live++;
      if (![PT['why.head.up'], PT['why.head.down'], PT['why.head.knife']].includes(h)) o.rates.liveBad.push(`${W.countries[i].name}: ${h}`);
    }
    D.view(s.day); await tick();
    D.select('156'); await tick();
    document.getElementById('btn-metric').click(); await tick();
    const band = (g) => 'hum-' + (g >= 0.8 ? 5 : g >= 0.6 ? 4 : g >= 0.4 ? 3 : g >= 0.2 ? 2 : 1);
    for (let i = 0; i < W.countries.length; i++) {
      const el = document.querySelector(`#map path.country[data-key="${W.countries[i].key}"]`);
      if (!W.inhabited[i] || !el) continue;
      const g = s.state.status[i] === ST.CLEAN ? 0 : (W.pop0[i] - s.state.S[i] - s.state.R[i]) / W.pop0[i], c = (el.getAttribute('class').match(/hum-\d/) || [''])[0];
      if (c !== band(g < 1e-7 ? 0 : g)) o.cls.push(`${W.countries[i].name} ${c} at ${(100 * g).toFixed(2)}%`);
    }
    const rv = s.regionView(s.day);
    for (const x of D.regionDots().filter((x) => x.key === '156')) {
      const p = W.rPop0[x.r], fd = s.rFirstDay[x.r], g = fd >= 0 && fd <= s.day ? Math.max(0, 1 - (rv.O[x.r] + s.rstate.R[x.r]) / p) : 0;
      o.dots.push((x.cls.match(/hum-\d/) || [''])[0] === band(g < 1e-7 ? 0 : g));
    }
    o.legend = [...document.querySelectorAll('#legend .legend-item')].slice(0, 5).map((e) => (e.querySelector('rect') || { getAttribute: () => '' }).getAttribute('class') + ' ' + e.textContent.trim());
    // (R-T round 3, SHOULD: the share map's key has a head in the truth view, as fog's has; no at-risk line here)
    o.legendHead = [...document.querySelectorAll('#legend .legend-head')].map((e) => e.textContent).join(' | ');
    o.legendNote = document.querySelectorAll('#legend .legend-note').length;
    o.legendW = Math.round(document.getElementById('legend').getBoundingClientRect().width);
    document.getElementById('btn-metric').click(); await tick();
    return o;
  }, phantom.reached);
  // R-T round 3: (a) under a reached country's figures, in the truth view, one line says that only "Infections acquired
  // here" leaves imported cases out (an untouched country's panel has none); the tooltip says it of infected now where that
  // figure is above the infections acquired there, and not where it is not; (b) the Hardest hit tab leaves out countries of
  // 1M+ people reached with no infection acquired there (an imported case alone had put them among the hardest hit at "0%
  // infected")
  const r3 = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, W = s.world, ST = window.ZSim.STATUS, T = (k, p) => window.ZTerms.t('pathogen', k, p);
    const tick = () => new Promise((r) => setTimeout(r, 0)), o = { imp: 0, impBad: [], over: null, board: [], excluded: 0, boardBad: [] };
    for (const d of [30, 45, 65, 90]) {
      D.view(d); await tick();
      const v = s.dayView(d), acq0 = new Set();
      for (let i = 0; i < W.countries.length; i++) {
        if (!W.inhabited[i]) continue;
        const reached = v.status[i] !== ST.CLEAN;
        if (!reached && i % 25) continue;   // (a sample of the untouched)
        D.select(W.countries[i].key); await tick();
        const el = document.getElementById('cp-imp'), shown = !!el && !el.hidden && el.getClientRects().length > 0;
        if (reached) o.imp++;
        if (shown !== reached || (shown && el.textContent !== T('cp.imported'))) o.impBad.push(`day ${d} ${W.countries[i].name}: ${reached ? 'reached' : 'untouched'}, line ${shown}`);
        const acq = document.getElementById('cp-humans').textContent;
        if (reached && /^0 · /.test(acq) && W.pop0[i] >= 1e6) acq0.add(W.countries[i].key);
        // (a country drawn as a shape, which the pointer can find)
        if (reached && !o.over && Math.round(v.E[i] + v.Z[i]) > 0 && /^0 · /.test(acq) && document.querySelector(`#map path.country[data-key="${W.countries[i].key}"]`)) o.over = { key: W.countries[i].key, day: d, name: W.countries[i].name };
      }
      document.getElementById('board-tab-hit').click(); await tick();
      const rows = [...document.querySelectorAll('#board-list li button')].map((b) => ({ key: b.getAttribute('data-key'), val: b.querySelector('.val').textContent }));
      o.excluded += acq0.size;
      o.board.push(`day ${d}: ${rows.length} rows, ${acq0.size} reached with none acquired`);
      for (const x of rows) if (acq0.has(x.key) || /^0% /.test(x.val)) o.boardBad.push(`day ${d} ${x.key} ${x.val}`);
    }
    document.getElementById('cp-close').click();
    return o;
  });
  const tipImp = async (key, day) => {
    await page.evaluate((d) => window.ZedDebug.view(d), day);
    await page.mouse.move(5, 5);
    const pt = await countryPoint(page, key);
    if (pt) await page.mouse.move(pt.x, pt.y);
    await waitFor(page, (k) => !document.getElementById('tooltip').hidden && !!document.querySelector('#tooltip .tt-row'), key);
    const t = await page.evaluate(() => { const n = document.querySelector('#tooltip .tt-imp'); return { name: (document.querySelector('#tooltip .tt-name') || {}).textContent, note: n ? n.textContent : null }; });
    await page.mouse.move(5, 5);
    return t;
  };
  const impTip = r3.over ? await tipImp(r3.over.key, r3.over.day) : null, chinaTip = r3.over ? await tipImp('156', r3.over.day) : null;
  await page.evaluate(() => { window.ZedDebug.view(window.ZedDebug.sim.day); window.ZedDebug.select('156'); });
  const r3Ok = r3.imp > 0 && r3.impBad.length === 0 && !!r3.over && !!impTip && impTip.note === (await page.evaluate(() => window.ZTerms.t('pathogen', 'tip.imported'))) && !!chinaTip && chinaTip.note === null &&
    r3.excluded > 0 && r3.boardBad.length === 0;
  // R-T round 4: (a) the table's share column reads as the panel's figure ("Infections acquired here"; in fog "Cases
  // (reported)"): on days 30, 60 and 200, in the truth view and in fog, every reached country's cell is the panel's share, so
  // never "0%" beside an infection acquired there (leftFrac's snap read "0%" beside the panel's "29 · <0.1%"); the column is
  // named "Acquired here %" with its title in the truth view, fog's as before; (b) SHOULD: no tile's change reads "−0" or
  // "+0" (every second day to 200, in both views)
  const r4 = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, W = s.world, ST = window.ZSim.STATUS, T = (k) => window.ZTerms.t('pathogen', k), PT = window.ZTerms.PATHOGEN;
    const tick = () => new Promise((r) => setTimeout(r, 0)), o = { n: 0, small: 0, fine: 0, coarse: 0, bad: [], heads: {}, zero: [], days: 0 };
    const btn = document.getElementById('btn-table'), redraw = async () => { btn.click(); await tick(); btn.click(); await tick(); };
    btn.click(); await tick();
    for (const fogOn of [false, true]) {
      D.setFog(fogOn); await tick();
      for (const d of [30, 60, s.day]) {
        D.view(d); await tick(); await redraw();
        const v = s.dayView(d);
        for (let i = 0; i < W.countries.length; i++) {
          if (!W.inhabited[i] || v.status[i] === ST.CLEAN) continue;
          const k = W.countries[i].key;
          D.select(k); await tick();
          const panel = document.getElementById('cp-humans').textContent, td = document.querySelector(`#country-table tbody tr[data-key="${k}"] td:nth-child(3)`), cell = td ? td.textContent : null;
          const [cnt, share] = panel.split(' · ');
          o.n++;
          if (cnt !== '0' && share === '<0.1%') o.small++;
          // (R-T round 5, SHOULD: below 1% the cell keeps the board's two significant figures, so it agrees with the panel's
          // one-decimal share to within its rounding, and never reads "<0.1%")
          const fine = share === '<0.1%' ? /^(0\.0\d*|<0\.00001)%$/.test(cell || '') : share === '0%' || !(parseFloat(share) <= 1) ? cell === share
            : Math.abs(parseFloat(cell) - parseFloat(share)) <= 0.05 + 1e-9;
          if (share === '<0.1%' && fine) o.fine++;
          if (cell === '<0.1%') o.coarse++;
          if (!fine || (cnt !== '0' && cell === '0%')) o.bad.push(`${fogOn ? 'fog' : 'truth'} day ${d} ${W.countries[i].name}: cell "${cell}", panel "${panel}"`);
        }
      }
      const th = document.querySelector('#country-table thead button[data-col="humans"]');
      o.heads[fogOn ? 'fog' : 'truth'] = { label: th.textContent, title: th.getAttribute('title') };
      for (let d = 0; d <= s.day; d += 2) {
        D.view(d); await tick();
        const t = document.getElementById('ts-humans').textContent + ' | ' + document.getElementById('ts-zombies').textContent;
        o.days++;
        if (/[−+]0 (today|this week)/.test(t)) o.zero.push(`${fogOn ? 'fog' : 'truth'} day ${d}: ${t}`);
      }
    }
    D.setFog(false); await tick();
    D.view(s.day); await tick();
    btn.click(); await tick();
    o.want = { label: T('tbl.people'), title: PT['tbl.people.title'], fog: T('tbl.people.fog') };
    return o;
  });
  await page.evaluate(() => { window.ZedDebug.view(window.ZedDebug.sim.day); window.ZedDebug.select('156'); });
  const r4Ok = r4.n > 0 && r4.small > 0 && r4.fine > 0 && r4.coarse === 0 && r4.bad.length === 0 && r4.heads.truth.label === 'Acquired here %' && r4.heads.truth.label === r4.want.label && r4.heads.truth.title === r4.want.title &&
    r4.heads.fog.label === r4.want.fog && r4.heads.fog.title === null && r4.days > 0 && r4.zero.length === 0;
  await sleep(300);
  const ph1 = await oddsPh();
  const r = await page.evaluate(() => {
    const T = (k) => window.ZTerms.t('pathogen', k), vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0;
    const rec = document.querySelector('#timeline-svg path.area-recovered'), hosp = document.querySelector('#timeline-svg path.line-hosp-log');
    return { tiles: [...document.querySelectorAll('#tiles .tile-label')].map((e) => e.textContent), strip: !vis(document.getElementById('fallen-strip')),
      bands: [...document.querySelectorAll('#timeline-svg text.band-label')].map((e) => e.textContent).filter((t) => t && t !== 'In hiding' && !/reported/.test(t)),
      rec: !!(rec && rec.getAttribute('d')), hosp: !!(hosp && hosp.getAttribute('d')), legend: document.getElementById('legend').textContent,
      feed: document.querySelectorAll('#feed li').length, stamp: vis(document.getElementById('pg-stamp')) && document.getElementById('pg-stamp').textContent === window.ZTerms.STAMP,
      sf: document.querySelector('.standfirst').textContent === T('mast.standfirst').replace('{n}', document.getElementById('standfirst-n').textContent),
      hospRow: vis(document.getElementById('cp-hosp-row')), recRow: document.querySelector('#cp-hidden-row dt').textContent,
      // (R-T step 9, round 3: the hospital figures' words, and the travel policy's help in disease words)
      hospWords: document.querySelector('#cp-hosp-row dt').textContent === T('cp.hospital') && (document.querySelector('#timeline-svg text.log-label--hosp') || {}).textContent === T('tl.log.hospital') &&
        / people need hospital care \(no limit on beds\)\.$/.test(document.getElementById('tile-fallen').getAttribute('title') || ''),
      travel: (document.getElementById('h-travelPolicy') || {}).textContent || '', travelWant: T('resp.travel.same'),
      // (R-T round 5: and a grounding cuts most flights, not all of them)
      travelAir: T('resp.travel.air'),
      // (R-T step 9, round 4: the Hardest hit tab ranks by two significant figures below 1%, never "<1% infected")
      board: [...document.querySelectorAll('#board-list .val')].map((e) => e.textContent), hitTab: document.getElementById('board-tab-hit').getAttribute('aria-selected') };
  });
  const texts = await p11Text(page), banned = p11Banned(texts, (await p11Ban(page)).concat(P11_ZOUT));
  await shot(page, 'pathogen-covid-desktop');
  // the map's tooltip over China gives the panel's figure for the people ever infected there, in the same format (R-T)
  const pt = await countryPoint(page, '156');
  if (pt) await page.mouse.move(pt.x, pt.y);
  await waitFor(page, () => !document.getElementById('tooltip').hidden && !!document.querySelector('#tooltip .tt-row'));
  const tip = await page.evaluate(() => {
    const k = window.ZTerms.t('pathogen', 'tip.people'), row = [...document.querySelectorAll('#tooltip .tt-row')].find((x) => x.querySelector('.tt-k').textContent === k);
    return { tip: row ? row.querySelector('.tt-v').textContent : '', panel: document.getElementById('cp-humans').textContent };
  });
  await page.mouse.move(5, 5);
  // fog on: no hospital line, no hospital or recovered rows (the truth view only)
  await page.evaluate(() => window.ZedDebug.setFog(true));
  await sleep(400);
  const f = await page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0, hosp = document.querySelector('#timeline-svg path.line-hosp-log');
    return { active: window.ZedDebug.fog.active, hosp: !!(hosp && hosp.getAttribute('d')), hospRow: vis(document.getElementById('cp-hosp-row')), recRow: vis(document.getElementById('cp-hidden-row')),
      offLines: [...document.querySelectorAll('#cp-chart path[class^="line-off"]')].filter((p) => p.getAttribute('d')).length,
      // (R-T round 3: the reported active cases named as an estimate, with the reason in the tile's and the row's title;
      // the imported-cases line is the truth view's only)
      est: document.querySelector('#tile-zombies .tile-label').textContent === window.ZTerms.t('pathogen', 'tile.active.fog') && window.ZTerms.t('pathogen', 'tile.active.fog') === 'Active cases (reported estimate)' &&
        document.getElementById('cp-zombies').previousElementSibling.textContent === 'Active cases (reported estimate)' &&
        [document.getElementById('tile-zombies'), document.getElementById('cp-zombies').previousElementSibling].every((el) => el.getAttribute('title') === window.ZTerms.t('pathogen', 'active.fogTitle')),
      imp: vis(document.getElementById('cp-imp')) };
  });
  // fog off again (R-P round 3): the truth view shows no reported line, on the panel's chart or the timeline, and the
  // hospital and recovered rows are back
  await page.evaluate(() => window.ZedDebug.setFog(false));
  await sleep(400);
  const t = await page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && el.getClientRects().length > 0, drawn = (sel) => [...document.querySelectorAll(sel)].filter((p) => p.getAttribute('d')).length;
    return { active: window.ZedDebug.fog.active, cp: drawn('#cp-chart path[class^="line-off"]'), tl: drawn('#timeline-svg path[class^="line-off"]'),
      hospRow: vis(document.getElementById('cp-hosp-row')), recRow: vis(document.getElementById('cp-hidden-row')),
      noTitle: !document.getElementById('tile-zombies').hasAttribute('title') && !document.getElementById('cp-zombies').previousElementSibling.hasAttribute('title'),
      imp: vis(document.getElementById('cp-imp')) && document.getElementById('cp-imp').textContent === window.ZTerms.t('pathogen', 'cp.imported') };
  });
  const legendOk = /Widespread/.test(r.legend) && !/Overrun|Collapsed|Fallen|Zombies walk off|Held on landing/.test(r.legend);
  const bandsOk = ['Not infected', 'Incubating', 'Ill', 'Died', 'Recovered'].every((b) => r.bands.includes(b)) && r.bands.length === 5;
  const boardOk = r.hitTab === 'true' && r.board.length > 0 && r.board.every((x) => / infected$/.test(x) && !/^<1%/.test(x));
  const phOk = [ph0, ph1].every((x) => x.empty && x.vis && x.ph === x.want);
  // (R-T round 2)
  const chinaOk = [1, 14, 60].every((d) => r2.china[d] && !/^0 · /.test(r2.china[d].panel) && r2.china[d].tile === r2.china[d].liveTile && r2.china[d].tile !== '0');
  const board1Ok = phantom.tile1 !== '0' && phantom.board1.length > 0 && phantom.board1.every((x) => x !== '0% infected');
  const legendHum = JSON.stringify(r2.legend) === JSON.stringify(['hum-5 80%+', 'hum-4 60–80%', 'hum-3 40–60%', 'hum-2 20–40%', 'hum-1 Under 20%']);
  const r2Ok = r2.mism.length === 0 && r2.zero.length === 0 && chinaOk && board1Ok && r2.why.length > 0 && r2.whyBad.length === 0 && r2.cls.length === 0 && r2.dots.length > 0 && r2.dots.every(Boolean) && legendHum;
  // (R-T round 3)
  const ratesOk = r2.rates.n > 0 && r2.rates.bad.length === 0 && r2.rates.live > 0 && r2.rates.liveBad.length === 0;
  const legendHeadOk = r2.legendHead === (await page.evaluate(() => window.ZTerms.t('pathogen', 'legend.metric.head'))) && r2.legendNote === 0;
  // R-T round 3, SHOULD: a disease only part of the population can catch (a COVID-19-like disease with 10% at risk: a custom
  // disease, not a preset) shows the at-risk line in the share map's key, inside the key and adding no width to it
  await p11Load(page, await p11Code(page, 'covid', '156', 2, { atRisk: 0.1 }));
  const risk = await page.evaluate(async () => {
    const tick = () => new Promise((r) => setTimeout(r, 50)), L = document.getElementById('legend');
    document.getElementById('btn-metric').click(); await tick();
    const n = L.querySelector('.legend-note'), lr = L.getBoundingClientRect(), nr = n ? n.getBoundingClientRect() : null;
    const out = { text: n ? n.textContent : '', want: window.ZTerms.t('pathogen', 'legend.metric.atRisk', { pct: '10%' }), inside: !!nr && nr.width > 0 && nr.left >= lr.left - 0.5 && nr.right <= lr.right + 0.5, w: Math.round(lr.width),
      head: [...L.querySelectorAll('.legend-head')].map((e) => e.textContent).join(' | ') };
    document.getElementById('btn-metric').click(); await tick();
    // (R-T round 4, SHOULD: in fog's key too, under its own head)
    window.ZedDebug.setFog(true); await tick();
    document.getElementById('btn-metric').click(); await tick();
    const nf = L.querySelector('.legend-note'), lf = L.getBoundingClientRect(), fr = nf ? nf.getBoundingClientRect() : null;
    out.fog = { text: nf ? nf.textContent : '', inside: !!fr && fr.width > 0 && fr.left >= lf.left - 0.5 && fr.right <= lf.right + 0.5, head: [...L.querySelectorAll('.legend-head')].map((e) => e.textContent).join(' | '),
      wantHead: window.ZTerms.t('pathogen', 'legend.metric.fogHead') };
    document.getElementById('btn-metric').click(); await tick();
    window.ZedDebug.setFog(false); await tick();
    return out;
  });
  const riskOk = risk.text === risk.want && risk.inside && Math.abs(risk.w - r2.legendW) <= 1 && risk.head === r2.legendHead && risk.fog.text === risk.want && risk.fog.inside && risk.fog.head === risk.fog.wantHead;
  // R-T round 4, SHOULD: the panel's quick-start button names the disease chosen in the setup mid-sentence, with its article
  // ("Start an mpox-like (2022) outbreak here", never "Start a Mpox-like (2022)"). Each preset is only selected in the
  // setup, never started, and the button's words are compared, not printed.
  const qs = [];
  for (const [id, want] of [['covid', 'Start a COVID-19-like (2020) outbreak here'], ['h1n1', 'Start a 2009 H1N1-like outbreak here'], ['sars', 'Start a SARS-like outbreak here'], ['mpox', 'Start an mpox-like (2022) outbreak here']]) {
    await page.click('#btn-setup');
    await waitFor(page, () => !document.getElementById('setup').hidden);
    await page.evaluate((x) => {
      const m = document.querySelector('#outbreak-group input[value="pathogen"]');
      if (!m.checked) m.click();
      const r = document.querySelector(`#pg-preset-options input[value="${x}"]`);
      if (!r.checked) r.click();
    }, id);
    await page.keyboard.press('Escape');
    await waitFor(page, () => document.getElementById('setup').hidden);
    await page.evaluate(() => window.ZedDebug.select('156'));
    await sleep(150);
    const got = await page.evaluate(() => ({ text: document.getElementById('cp-start').textContent, day: window.ZedDebug.sim.day, mode: window.ZedDebug.mode, preset: window.ZSim.PATHOGEN.presetOf(window.ZedDebug.sim.params) }));
    qs.push({ id, ok: got.text === want, still: got.day === 0 && got.mode === 'pathogen' && got.preset === 'custom' });
  }
  const qsOk = qs.length === 4 && qs.every((x) => x.ok && x.still);
  check('[p11-run] U11-3: a COVID-19-like run from China shows its tiles, five bands, legend, feed and stamp, no zombie word (nor a zombie outcome) in any text, title, aria-label or CSS generated text, the odds\' empty bar naming the pathogen segments, and the hospital line and rows only with fog off (as hospital care with no limit on beds); the travel policy\'s help says its rules are the same for every disease; the tooltip\'s people ever infected read as the panel\'s; fog off again leaves no reported line on the panel\'s chart or the timeline; on day 1 no untouched country reads an infection acquired there; the bands say "Not infected", and the Hardest hit tab never "<1% infected" (nor on day 1 "0% infected"); scrubbed back to days 1, 14 and 60, every reached country reads the infections acquired there as it did live (China\'s above 0), and no count of nobody sits beside a share above 0; a reached country with nobody infected, not yet declared clear, reads "If it returns", never "Still spreading"; the share-ever-infected map\'s strongest shade is the most infected (countries, region dots, legend); R-T round 3: scrubbed back, a country with people infected reads "Rates on day N" with no verdict; a reached country\'s panel says that only its infections acquired there leave imported cases out, and the tooltip says it where infected now is above them; the Hardest hit tab leaves out countries with no infection acquired there; in fog the reported active cases are named as an estimate, with the reason in their title; the share map\'s key has a head, and the at-risk line for a disease only part of the population can catch; R-T round 4: the table\'s share column reads as the panel\'s figure (never "0%" beside an infection acquired there), named "Acquired here %" with its title; no tile\'s change reads "−0" or "+0"; the at-risk line in fog\'s key too; the quick-start button names the disease mid-sentence with its article; R-T round 5: the travel policy\'s help says a grounding cuts a country\'s flights by 70–99%, not all of them; the table\'s share column keeps the board\'s two significant figures below 1% (never "<0.1%"), within the panel\'s rounding',
    phantom.n > 0 && phantom.out.length === 0 && boardOk && r2Ok && ratesOk && legendHeadOk && r3Ok && r4Ok && riskOk && qsOk && f.est && !f.imp && t.noTitle && t.imp && JSON.stringify(r.tiles) === JSON.stringify(['Day', 'Infected so far', 'Infected now', 'Deaths']) && r.strip && bandsOk && r.rec && r.hosp && legendOk && r.feed > 5 && r.stamp && r.sf &&
    r.hospRow && r.recRow === 'Recovered' && r.hospWords && r.travel.endsWith(' ' + r.travelWant + ' ' + r.travelAir) && / by \d+–\d+%/.test(r.travelAir) && banned.length === 0 && phOk && f.active && !f.hosp && !f.hospRow && !f.recRow && f.offLines >= 2 && !!tip.tip && tip.tip === tip.panel &&
    !t.active && t.cp === 0 && t.tl === 0 && t.hospRow && t.recRow && page._log.errors.length === 0,
    `tiles ${r.tiles.join(' · ')}; bands ${r.bands.join(', ')}; legend ok ${legendOk}; feed ${r.feed}; hospital words ${r.hospWords}; travel help "${r.travel.slice(-60)}"; banned ${banned.slice(0, 3).join(' | ') || 'none'} (${texts.length} texts); ` +
    `odds' empty bar ${ph0.ph} at day 0, ${ph1.ph} at day 200${phOk ? '' : ` (want ${ph0.want}; empty ${ph0.empty}/${ph1.empty}, shown ${ph0.vis}/${ph1.vis})`}; fog ${JSON.stringify(f)}; ` +
    `tooltip "${tip.tip}", panel "${tip.panel}"; fog off again ${JSON.stringify(t)}; day 1: ${phantom.n} untouched, ${phantom.out.length} readings of an infection (live and scrubbed)${phantom.out.length ? ' (' + phantom.out.slice(0, 3).join('; ') + ')' : ''}; ` +
    `Hardest hit ${r.hitTab === 'true' ? 'tab' : 'not shown'}: ${r.board.slice(0, 3).join(' | ')}; day 1 board ${phantom.board1.slice(0, 2).join(' | ')} (tile ${phantom.tile1}); ` +
    `scrubbed against live: ${r2.mism.length} differ${r2.mism.length ? ' (' + r2.mism.slice(0, 3).join('; ') + ')' : ''} of ${[1, 14, 60].map((d) => Object.keys(phantom.reached[d].m).length).join(' + ')} reached, China ${JSON.stringify(r2.china)}; ` +
    `count 0 beside a share: ${r2.zero.length}${r2.zero.length ? ' (' + r2.zero.slice(0, 2).join('; ') + ')' : ''}; nobody infected, not clear: ${r2.why.length}, wrong words ${r2.whyBad.length}${r2.whyBad.length ? ' (' + r2.whyBad.slice(0, 2).join('; ') + ')' : ''}; ` +
    `map classes off their share: ${r2.cls.length}${r2.cls.length ? ' (' + r2.cls.slice(0, 3).join('; ') + ')' : ''}; China's dots ${r2.dots.filter(Boolean).length}/${r2.dots.length}; legend ${r2.legend.join(', ')}; ` +
    `round 3: scrubbed to day 150, ${r2.rates.n} countries with people infected read "Rates on day 200"${r2.rates.bad.length ? ', wrong ' + r2.rates.bad.slice(0, 2).join('; ') : ''} (live: ${r2.rates.live}, headings ${r2.rates.liveBad.length ? 'wrong ' + r2.rates.liveBad.slice(0, 2).join('; ') : 'the live verdict'}); ` +
    `the imported line in ${r3.imp} reached panels${r3.impBad.length ? ', wrong ' + r3.impBad.slice(0, 2).join('; ') : ''}, in fog ${f.imp ? 'shown' : 'hidden'}; tooltip ${r3.over ? `${r3.over.name} day ${r3.over.day}: "${impTip && impTip.note}", China: ${chinaTip && chinaTip.note === null ? 'no note' : JSON.stringify(chinaTip)}` : 'no country with infected now above its acquired'}; ` +
    `Hardest hit ${r3.board.join(', ')}${r3.boardBad.length ? ', ranked ' + r3.boardBad.slice(0, 3).join('; ') : ''}; fog's estimate labels and titles ${f.est}, none with fog off ${t.noTitle}; ` +
    `key head "${r2.legendHead}" (no at-risk line: ${r2.legendNote === 0}), at 10% at risk "${risk.text}" inside ${risk.inside}, width ${risk.w} against ${r2.legendW}; ` +
    `round 4: the table against the panel in ${r4.n} readings (${r4.small} at "<0.1%" in the panel, ${r4.fine} of them finer in the table, ${r4.coarse} cells at "<0.1%")${r4.bad.length ? ', wrong ' + r4.bad.slice(0, 3).join('; ') : ', all equal'}; heads ${JSON.stringify(r4.heads)}; ` +
    `"−0"/"+0" on the tiles in ${r4.zero.length} of ${r4.days} days${r4.zero.length ? ' (' + r4.zero.slice(0, 2).join('; ') + ')' : ''}; fog's key at 10% at risk: line ${risk.fog.text === risk.want}, inside ${risk.fog.inside}, head "${risk.fog.head}"; ` +
    `the quick-start button: ${qs.map((x) => `${x.id} ${x.ok ? 'ok' : 'wrong'}${x.still ? '' : ' (the run changed)'}`).join(', ')}${p11Errs(page)}`);
  await page.close();
}

// U11-4: fog on: the official figures and their labels, "Stay at home", the official milestone, lifted orders visible, and a
// leak scan with the people in hospital and the recovered among the truth-only figures.
async function p11FogChecks(ctx) {
  const page = await openPage(ctx, 'p11-fog', { view: VIEW.desktop, fog: true });
  // The headline with no news claims no detection (R-T round 5): until a government has announced its outbreak by the
  // view day it reads "No outbreak reported yet" (as the fog tiles say no government has reported a case), after that
  // the exercise desk's "No new official reports"; no headline says "confirm" before the first announcement. Every
  // second day to 200, scrubbed, in fog and in the truth view, of a COVID-19-like run from China with seed 1 (whose
  // headline has no news both before and after its first announcement, in both views); then the run below, seed 2.
  await p11Load(page, await p11Code(page, 'covid', '156', 1));
  await page.evaluate(() => window.ZedDebug.runTo(200));
  const hl = await page.evaluate(() => {
    const D = window.ZedDebug, T = (k) => window.ZTerms.t('pathogen', k), a = D.sim.state.announceDay, out = [];
    for (const fogOn of [true, false]) {
      D.setFog(fogOn);
      for (let d = 0; d <= 200; d += 2) {
        D.view(d);
        let ann = false;
        for (let i = 0; i < a.length; i++) if (a[i] >= 0 && a[i] <= d) ann = true;
        out.push({ fog: fogOn, d, ann, hl: document.getElementById('headline').textContent, empty: fogOn && !document.getElementById('fog-empty').hidden });
      }
      D.view(D.sim.day);
    }
    D.setFog(true);
    return { out, none: T('headline.none'), quiet: T('headline.quiet'), desk: window.ZExercise.t('headline.none', null, 'en', 'pathogen'), fog: D.fog.active };
  });
  const hlBad = hl.out.filter((x) => (!x.ann && /\bconfirm/i.test(x.hl)) || ((x.hl === hl.none || x.hl === hl.quiet) && (x.hl === hl.none) === x.ann) || (x.empty && x.hl === hl.quiet))
    .map((x) => `${x.fog ? 'fog' : 'truth'} day ${x.d}${x.ann ? ' (announced)' : ''}: "${x.hl}"`);
  const hlN = (fogOn, h) => hl.out.filter((x) => x.fog === fogOn && x.hl === h).length;
  const hlOk = hl.fog && hlBad.length === 0 && hl.quiet === hl.desk && !/\bconfirm/i.test(hl.none) && [true, false].every((f) => hlN(f, hl.none) > 0 && hlN(f, hl.quiet) > 0);
  await p11Load(page, await p11Code(page, 'covid', '156', 2));
  // R-T step 9, round 4 (SHOULD): after a jump on a paused run (to a later day, or back to an earlier one) the board shows
  // that day at once, as it does 0.7 s later (it read "0 countries have reported cases" beside a tile's 5 for a second)
  const fresh = await page.evaluate(async () => {
    const D = window.ZedDebug, wait = () => new Promise((r) => setTimeout(r, 700)), out = [];
    const snap = () => document.getElementById('board-foot').textContent + ' | ' + [...document.querySelectorAll('#board-list .val')].map((x) => x.textContent).join(' / ');
    D.runTo(30); D.runTo(120);
    let a = snap(); await wait(); out.push({ jump: 'to day 120', at: a, later: snap() });
    D.view(60);
    a = snap(); await wait(); out.push({ jump: 'back to day 60', at: a, later: snap() });
    D.view(D.sim.day);
    return { fog: D.fog.active, out };
  });
  const freshOk = fresh.fog && fresh.out.every((x) => x.at === x.later);
  await page.evaluate(() => window.ZedDebug.runTo(400));
  await sleep(400);
  const r = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, d = s.day, O = window.ZOfficial.OSTATUS, v = D.obs.view(d), w = D.world;
    let lock = null;
    for (let i = 0; i < w.n && !lock; i++) if (v.status[i] === O.LOCKDOWN) lock = w.countries[i].key;
    const fe = D.fogEvents(d), lifted = s.events.filter((e) => e.type === 'lifted' && e.day <= d);
    // (R-T round 3: the reported active cases named as an estimate on the tile, the timeline's label and the scrubber's
    // value text, with the tile's title saying why)
    const tl = [...document.querySelectorAll('#timeline-svg text.log-label--zombies')].find((e) => /reported/.test(e.textContent)), sc = document.getElementById('scrubber');
    return { active: D.fog.active, d, tiles: [...document.querySelectorAll('#tiles .tile-label')].map((e) => e.textContent),
      miles: fe.filter((e) => e.type === 'officialMilestone').map((e) => e.text), lifted: lifted.length, fogLifted: fe.filter((e) => e.type === 'lifted').length, lock,
      est: { title: document.getElementById('tile-zombies').getAttribute('title') === window.ZTerms.t('pathogen', 'active.fogTitle'), tl: tl ? tl.textContent : null,
        vt: sc ? sc.getAttribute('aria-valuetext') : null } };
  });
  let chip = '', rows = null;
  if (r.lock) {
    await page.evaluate((k) => window.ZedDebug.select(k), r.lock);
    await sleep(400);
    chip = await page.evaluate(() => document.getElementById('cp-status').textContent);
    rows = await page.evaluate(() => ({ hosp: !document.getElementById('cp-hosp-row').hidden, rec: !document.getElementById('cp-hidden-row').hidden,
      est: document.getElementById('cp-zombies').previousElementSibling.textContent === 'Active cases (reported estimate)' && document.getElementById('cp-zombies').previousElementSibling.getAttribute('title') === window.ZTerms.t('pathogen', 'active.fogTitle'),
      imp: !!document.getElementById('cp-imp') && !document.getElementById('cp-imp').hidden }));
  }
  // the leak scan: the truth that fog never shows (people in hospital and recovered, worldwide and in the open panel's
  // country; people ever infected, ill now and incubating there), in the page's own number formats
  const leak = await page.evaluate((key) => {
    const D = window.ZedDebug, s = D.sim, d = s.day, Z = window.ZSim, ser = s.pathogenSeries(), pv = s.pathogenView(d), i = key ? D.world.indexOf(key) : -1, h = s.hist, N = D.world.n;
    const truth = [['world in hospital', ser.hospital[d]], ['world recovered', ser.recovered[d]], ['world ever infected', ser.everInfected[d]]];
    if (i >= 0) truth.push(['in hospital', pv.H[i]], ['recovered', pv.Q[i]], ['ill', h.Z[d * N + i]], ['incubating', h.E[d * N + i]], ['ever infected', D.world.pop0[i] - h.S[d * N + i] - h.R[d * N + i]]);
    const figs = [];
    for (const [label, x] of truth) for (const f of [Z.fmtCount(x), Z.fmtPop(x)]) if (f.length >= 3) figs.push([label, f]);
    return figs;
  }, r.lock);
  const text = (await p11Text(page)).join(' \n ').replace(/\b(Day|day|D)\s?\d+/g, ' ');
  const leaks = leak.filter(([, f]) => new RegExp(`(^|[^0-9.,])${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}($|[^0-9.,%KMBT])`).test(text)).map(([l, f]) => `${l} ${f}`);
  // R-T round 4, SHOULD: in fog a region's first day is the true one, shown once a report covers the region, so China's
  // Regions list dates it back ("First case (dated back) D{n}"), never "Reached D{n}" as if officials knew it that day
  const rg = await page.evaluate(async () => {
    const D = window.ZedDebug, T = (k) => window.ZTerms.t('pathogen', k);
    D.select('156');
    await new Promise((r) => setTimeout(r, 300));
    const chips = [...document.querySelectorAll('#cp-regions-list .chip')].filter((c) => c.querySelector('.chip-day')).map((c) => c.textContent);
    const out = { n: chips.length, dated: chips.filter((c) => /^ ?D\d+$/.test(c.slice(T('rg.reachedFog').length)) && c.startsWith(T('rg.reachedFog'))).length, reached: chips.filter((c) => /^Reached\b/.test(c)).length };
    document.getElementById('cp-close').click();
    return out;
  });
  const rgOk = rg.n > 0 && rg.dated === rg.n && rg.reached === 0;
  // The leaderboard's Holding out tab in fog (R-T round 5): each value says "not reported as cases", as its aria-label
  // does, never "uninfected"; and no fog surface (text, title, aria-label) says uninfected or never infected
  await page.evaluate(() => document.getElementById('board-tab-hold').click());
  await sleep(300);
  const hold = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('#board-list li')].map((li) => ({ val: li.querySelector('.val').textContent, aria: li.querySelector('button').getAttribute('aria-label') }));
    const unit = window.ZTerms.t('pathogen', 'board.hold.fog', { txt: '' }).trim();
    return { rows, unit, ok: rows.length > 0 && rows.every((r) => r.val.endsWith(' ' + unit) && r.aria.endsWith(`: ${r.val.slice(0, -unit.length - 1)} of people ${unit}`)) };
  });
  const uninf = p11Banned(await p11Text(page), ['uninfected', 'never infected']);
  await page.evaluate(() => document.getElementById('board-tab-hit').click());
  // at the end, the reveal sets the reported cases against the infections in truth, never against "cases" in truth (R-T
  // round 3): the world's total as the gaps below it
  await page.evaluate(() => window.ZedDebug.runToEnd());
  await waitFor(page, () => !document.getElementById('ec-reveal').hidden && !!document.querySelector('#ec-reveal-list .rv-total'), null, 20000);
  const rv = await page.evaluate(() => {
    const T = (k, p) => window.ZTerms.t('pathogen', k, p), truth = T('rv.cases.truth'), tot = [...document.querySelectorAll('#ec-reveal-list .rv-total')];
    const cases = tot.find((li) => li.querySelector('.rv-k').textContent === 'Cases'), gaps = [...document.querySelectorAll('#ec-reveal-list .rv-gap')].map((li) => li.textContent);
    // (R-T step 9, round 3: each gap names imported cases and the infections acquired there, never "over-reported"; the late
    // announcement and the silent countries in neutral words; under the totals, the model's sentence)
    const rest = [...document.querySelectorAll('#ec-reveal-list .rv-coverup, #ec-reveal-list .rv-silent')].map((li) => li.textContent), note = document.getElementById('ec-pg-note');
    return { cases: cases ? cases.textContent : '', ok: !!cases && cases.querySelector('.rv-t').textContent.endsWith(' ' + truth), gaps: gaps.length,
      gapsOk: gaps.every((g) => /: (reported cases, imported ones included: [^;]+|only its first case reported); infections acquired there, in truth: /.test(g) && !/over-reported/.test(g)),
      rest: rest.length, restOk: rest.every((x) => !/\b(cover-up|hid|kept quiet|den(y|ies|ied|ial))\b/i.test(x)),
      note: !!note && !note.hidden && note.getClientRects().length > 0 && note.textContent === T('caveat.totals') && note.previousElementSibling === document.getElementById('ec-stats'),
      hosp: [...document.querySelectorAll('#ec-stats dt')].some((dt) => dt.textContent === T('ec.hospital')) };
  });
  check('[p11-fog] U11-4: fog on in a COVID-19-like run: the reported labels (the active cases named as a reported estimate, with the reason in their title: R-T round 3), "Stay at home" for a country under an order, the official milestone in pathogen words, every lifted order visible, and no figure of the hospital, the recovered or any other truth-only count in the page; the headline with no news claims no detection before a government announces (in fog and in the truth view), and the Holding out tab says "not reported as cases", never uninfected; at the end the reveal sets reported cases against infections in truth (each country\'s gap naming imported cases and infections acquired there, late announcements without accusation) and the end card says its totals are the model\'s; on a paused run the board shows a jump\'s day at once; a region\'s first day in the Regions list is dated back, never "Reached" (R-T round 4)',
    freshOk && rgOk && r.active && JSON.stringify(r.tiles) === JSON.stringify(['Day', 'Cases (reported)', 'Active cases (reported estimate)', 'Deaths (reported)']) && r.miles.length > 0 &&
    r.est.title && r.est.tl === 'Active cases (reported estimate)' && / active cases \(reported estimate\)(\. Orders: .*)?$/.test(r.est.vt || '') && rows && rows.est && !rows.imp &&
    r.miles.every((t) => /^Reported active cases pass /.test(t)) && r.lifted > 0 && r.fogLifted === r.lifted && !!r.lock && chip === 'Stay at home' && rows && !rows.hosp && !rows.rec &&
    leaks.length === 0 && hlOk && hold.ok && uninf.length === 0 && rv.ok && rv.gaps > 0 && rv.gapsOk && rv.restOk && rv.note && rv.hosp && page._log.errors.length === 0,
    `day ${r.d}; tiles ${r.tiles.join(' · ')} (the estimate's title ${r.est.title}, timeline "${r.est.tl}", scrubber "${r.est.vt}", panel row ${rows && rows.est}, imported line ${rows && rows.imp ? 'shown' : 'hidden'}); milestones ${r.miles.join(' | ')}; lifted ${r.fogLifted}/${r.lifted}; ${r.lock || 'no country'} under an order: "${chip}"; leaks ${leaks.join(', ') || 'none'} of ${leak.length} figures; ` +
    `headline with no news: "${hl.none}" ${hlN(true, hl.none)}/${hlN(false, hl.none)} and "${hl.quiet}" ${hlN(true, hl.quiet)}/${hlN(false, hl.quiet)} of ${hl.out.length / 2} days (fog/truth)` +
    `${hlBad.length ? `, wrong ${hlBad.slice(0, 3).join(' | ')}` : ''}${hl.quiet === hl.desk ? '' : ` (the desk says "${hl.desk}")`}; ` +
    `Holding out in fog: ${hold.rows.length} rows${hold.rows[0] ? ` ("${hold.rows[0].val}" · "${hold.rows[0].aria}")` : ''}${hold.ok ? '' : ` not all "… ${hold.unit}"`}; uninfected ${uninf.slice(0, 2).join(' | ') || 'nowhere'}; ` +
    `the reveal: "${rv.cases}" (${rv.ok ? 'infections in truth' : 'not infections'}), ${rv.gaps} gaps ${rv.gapsOk ? 'naming imported cases and infections acquired there' : 'not all in those words'}, ` +
    `${rv.rest} late-announcement and silent lines ${rv.restOk ? 'in neutral words' : 'with an accusation'}; the totals sentence ${rv.note}; the hospital row ${rv.hosp}; ` +
    `the board after a jump ${fresh.out.map((x) => `${x.jump}: ${x.at === x.later ? 'at once' : `"${x.at.slice(0, 60)}", 0.7 s later "${x.later.slice(0, 60)}"`}`).join(', ')}; ` +
    `China's region stamps: ${rg.dated} of ${rg.n} dated back, ${rg.reached} "Reached"${p11Errs(page)}`);
  await page.close();
}

// U11-5: every event type a 400-day COVID-19-like run emits has a callout and a feed group (keyed types below priority 60
// fold into groups), and the page's fog rule and ZExercise.visibleEvents agree that a lifted order is public.
async function p11ClassChecks(ctx) {
  const page = await openPage(ctx, 'p11-class', { view: VIEW.desktop });
  await p11Load(page, await p11Code(page, 'covid', '156', 2));
  await page.evaluate(() => window.ZedDebug.runTo(400));
  const r = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, X = window.ZExercise, bad = [], types = new Map();
    for (const e of s.events) if (!types.has(e.type)) types.set(e.type, e);
    for (const [t, e] of types) {
      const c = D.classify(t);
      if (e.key && !c.callout) bad.push(t + ': no callout');
      if (e.key && e.pri < 60 && !c.group) bad.push(t + ': no feed group');
    }
    const lifted = s.events.filter((e) => e.type === 'lifted');
    const vis = X.visibleEvents(s.events, { rules: X._internal.ZOMBIE_FOG, texts: X._internal.PATHOGEN_TEXT, reports: (k) => D.obs.reports(k) }, s.day);
    D.setFog(true);
    const fe = D.fogEvents(s.day).filter((e) => e.type === 'lifted');
    D.setFog(false);
    const xl = vis.filter((x) => x.type === 'lifted');
    return { types: [...types.keys()], bad, lifted: lifted.length, page: D.classify('lifted').fog, ex: !X._internal.ZOMBIE_FOG.never.includes('lifted') && !X._internal.ZOMBIE_FOG.ifAnnounced.includes('lifted') ? 'visible' : 'hidden',
      fog: fe.length, vis: xl.length, same: fe.length === xl.length && fe.every((e, k) => e.key === xl[k].key && e.day === xl[k].day && e.text === xl[k].text) };
  });
  // R-T step 9, round 3: in the truth view, the feed words a late announcement ("{X} confirms its first cases after N days of
  // denial") and a cover-up dispatch ("Officials in {X} deny reports …") in neutral words: the feed on the day of the first
  // of each (its line, or a group member's title) carries the disease-mode words, and no feed text or title says denial
  const late = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, T = (k, p) => window.ZTerms.t('pathogen', k, p), out = [];
    const firstLate = s.events.find((e) => e.type === 'detected' && e.key && e.data && e.data.denied >= 1 && !e.data.leak && !e.data.imported && !e.data.flight);
    const firstCov = s.events.find((e) => e.type === 'coverup' && e.key);
    for (const [kind, e, want] of [['late', firstLate, (x) => x.includes(T('ev.detectedLate', { country: '', n: firstLate ? firstLate.data.denied : 0 }).trim())],
      ['coverup', firstCov, (x) => /^Reports of an unusual illness in .+; no outbreak announced$/.test(x)]]) {
      if (!e) { out.push({ kind, none: true }); continue; }
      D.view(e.day);
      // (a single dispatch's own text, or a group member's title: the event's words as evText gives them)
      const lines = [...document.querySelectorAll('#feed li:not(.is-group) .dispatch-text')].map((x) => x.textContent).concat([...document.querySelectorAll('#feed li [title]')].map((b) => b.getAttribute('title')));
      const all = [...document.querySelectorAll('#feed li')].map((li) => li.textContent).concat(lines);
      out.push({ kind, day: e.day, found: lines.some(want), accuse: all.filter((x) => /\bdays? of denial\b|\bdeny reports\b|\bdenies an outbreak\b/i.test(x)).length });
    }
    D.view(s.day);
    return out;
  });
  const lateOk = late.every((x) => x.none || (x.found && x.accuse === 0)) && late.some((x) => x.kind === 'late' && !x.none);
  // R-T round 3: in the truth view a land arrival is an infection crossing unseen, "Infection crosses into {X} over land from
  // {Y}" (in the feed's line or a group member's title), and no feed, story or headline text says a country "reports cases
  // across the {Y} border" (the engine's text, zombie mode's)
  const land = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, W = s.world, T = (k, p) => window.ZTerms.t('pathogen', k, p), out = { n: 0, found: 0, miss: [], says: [] };
    for (const e of s.events.filter((x) => x.type === 'arrival' && x.key && x.data && x.data.via === 'land').slice(0, 10)) {
      out.n++;
      D.view(e.day); await new Promise((r) => setTimeout(r, 0));
      const want = T('ev.landArrival', { country: window.ZSim.nameOf(W, W.indexOf(e.key)), from: window.ZSim.nameOf(W, W.indexOf(e.data.from)) });
      const lines = [...document.querySelectorAll('#feed li:not(.is-group) .dispatch-text')].map((x) => x.textContent).concat([...document.querySelectorAll('#feed li [title]')].map((b) => b.getAttribute('title')));
      const all = lines.concat([...document.querySelectorAll('#feed li')].map((li) => li.textContent), [...document.querySelectorAll('.story-marker')].map((b) => b.getAttribute('aria-label') || ''),
        [document.getElementById('headline').textContent, document.getElementById('story-tip') ? document.getElementById('story-tip').textContent : '']);
      if (lines.includes(want)) out.found++; else out.miss.push(`day ${e.day}: ${want}`);
      for (const x of all) if (/reports cases across/.test(x)) out.says.push(x);
    }
    D.view(s.day);
    return out;
  });
  const landOk = land.n > 0 && land.found === land.n && land.says.length === 0;
  // R-T step 9, round 4 (SHOULD): the day before that late announcement the country's panel chip and the map legend say
  // "Not announced", and from that day its panel's chip "Outbreak announced", never "Denying" or "admitted"; a leak
  // dispatch says the government announces its outbreak (the engine's text says "admits"), in the truth view and in fog
  const den = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, T = (k, p) => window.ZTerms.t('pathogen', k, p), out = {};
    const wait = () => new Promise((r) => setTimeout(r, 50));
    const e = s.events.find((x) => x.type === 'detected' && x.key && x.data && x.data.denied >= 1 && !x.data.leak && !x.data.imported && !x.data.flight);
    if (e) {
      D.view(e.day - 1); D.select(e.key); await wait();
      const chip = document.getElementById('cp-status');
      out.before = { chip: chip.textContent, cls: /chip--denying/.test(chip.className), legend: [...document.querySelectorAll('#legend .legend-item, #legend [title]')].map((x) => x.textContent + ' ' + (x.getAttribute('title') || '')).join(' | ') };
      D.view(e.day); await wait();
      out.after = [...document.querySelectorAll('#cp-timeline li')].map((li) => li.textContent);
      document.getElementById('cp-close').click();
    }
    const lk = s.events.find((x) => x.type === 'detected' && x.key && x.data && x.data.leak && !x.data.flight);
    if (lk) {
      out.leak = {};
      for (const f of [false, true]) {
        D.setFog(f); D.view(lk.day); await wait();
        const lines = [...document.querySelectorAll('#feed li .dispatch-text')].map((x) => x.textContent).concat([...document.querySelectorAll('#feed li [title]')].map((b) => b.getAttribute('title')));
        out.leak[f ? 'fog' : 'truth'] = { found: lines.some((x) => x === T('ev.leak', { country: x.slice(26, x.indexOf(' spread online')) })), admits: lines.filter((x) => /\badmits? (its|their) outbreak/.test(x)).length };
      }
      D.setFog(false);
    }
    D.view(s.day);
    return out;
  });
  const denOk = !!den.before && den.before.chip === 'Not announced' && den.before.cls && /Not announced/.test(den.before.legend) && !/Denying|denies/.test(den.before.legend) &&
    den.after.some((x) => /^Outbreak announced/.test(x)) && !den.after.some((x) => /admitted|Denying/i.test(x)) && (!den.leak || ['truth', 'fog'].every((k) => den.leak[k].found && den.leak[k].admits === 0));
  // R-T round 5: a grounding cuts most flights, never all of them (the engine keeps 1–30% of a grounded country's flights):
  // on the day of each of the first groundings, in the truth view and in fog, the feed words it "{X} grounds most flights"
  // (its line, or a group member's title), and no feed, story or headline text says "all flights"; in fog the page's
  // dispatches and ZExercise.visibleEvents word every grounding alike, and a return of infection (if the run has one) says
  // its figures follow; the map's key, a grounded country's panel chip and its tooltip say most flights are grounded
  const gr = await page.evaluate(async () => {
    const D = window.ZedDebug, s = D.sim, X = window.ZExercise, T = (k, p) => window.ZTerms.t('pathogen', k, p), PT = window.ZTerms.PATHOGEN, f = D.exercise.fmt();
    const wait = () => new Promise((r) => setTimeout(r, 30)), out = { n: 0, found: 0, miss: [], says: [], vis: { n: 0, same: true, back: 0, backOk: true }, legend: {}, chip: null };
    const lines = () => [...document.querySelectorAll('#feed li:not(.is-group) .dispatch-text')].map((x) => x.textContent).concat([...document.querySelectorAll('#feed li [title]')].map((b) => b.getAttribute('title')));
    const air = s.events.filter((e) => e.type === 'airClosed' && e.key);
    out.total = air.length;
    for (const fogOn of [false, true]) {
      D.setFog(fogOn); await wait();
      for (const e of air.slice(0, 6)) {
        D.view(e.day); await wait();
        const want = T('ev.airClosed', { country: f.nameStart(e.key) }), L = lines();
        const all = L.concat([...document.querySelectorAll('#feed li')].map((li) => li.textContent), [...document.querySelectorAll('.story-marker')].map((b) => b.getAttribute('aria-label') || ''),
          [document.getElementById('headline').textContent, document.getElementById('story-tip') ? document.getElementById('story-tip').textContent : '']);
        out.n++;
        if (L.includes(want)) out.found++; else out.miss.push(`${fogOn ? 'fog' : 'truth'} day ${e.day}: ${want}`);
        for (const x of all) if (/\ball flights\b/.test(x)) out.says.push(x);
      }
      const key = [...document.querySelectorAll('#legend .legend-item')].find((x) => /^Slashed ring/.test(x.getAttribute('title') || ''));
      out.legend[fogOn ? 'fog' : 'truth'] = key ? [key.textContent, key.getAttribute('title')] : null;
    }
    D.view(s.day); await wait();
    const fe = D.fogEvents(s.day).filter((e) => e.type === 'airClosed' || e.type === 'reinfected');
    const vis = X.visibleEvents(s.events, { rules: X._internal.ZOMBIE_FOG, texts: X._internal.PATHOGEN_TEXT, reports: (k) => D.obs.reports(k), nameStart: f.nameStart }, s.day).filter((x) => x.type === 'airClosed' || x.type === 'reinfected');
    out.vis.n = fe.length;
    out.vis.same = fe.length === vis.length && fe.every((e, k) => e.key === vis[k].key && e.day === vis[k].day && e.text === vis[k].text);
    for (const e of fe.filter((x) => x.type === 'reinfected')) { out.vis.back++; if (e.text !== T('ev.reinfectedFog', { country: f.nameStart(e.key) })) out.vis.backOk = false; }
    D.setFog(false); await wait();
    // the first grounded country's panel, on the last day
    if (air.length) {
      D.select(air[0].key); await wait();
      const chips = [...document.querySelectorAll('#cp-timeline li')].map((li) => li.textContent);
      out.chip = { key: air[0].key, has: chips.some((x) => x.startsWith(PT['cp.chip.air'])), old: chips.some((x) => x.startsWith('Flights grounded')) };
      document.getElementById('cp-close').click(); await wait();
    }
    out.want = [PT['legend.air'], PT['legend.air.title']];
    return out;
  });
  let grTip = null;
  if (gr.chip) {
    const pt = await countryPoint(page, gr.chip.key);
    if (pt) {
      await page.mouse.move(pt.x, pt.y);
      await waitFor(page, () => !document.getElementById('tooltip').hidden && !!document.querySelector('#tooltip .tt-row'));
      grTip = await page.evaluate(() => { const row = [...document.querySelectorAll('#tooltip .tt-row')].find((x) => x.querySelector('.tt-k').textContent === 'Flights'); return row ? row.querySelector('.tt-v').textContent : null; });
      await page.mouse.move(5, 5);
    }
  }
  const grOk = gr.total > 0 && gr.found > 0 && gr.says.length === 0 && gr.vis.n > 0 && gr.vis.same && gr.vis.backOk && ['truth', 'fog'].every((k) => JSON.stringify(gr.legend[k]) === JSON.stringify(gr.want)) &&
    !!gr.chip && gr.chip.has && !gr.chip.old && grTip === (await page.evaluate(() => window.ZTerms.PATHOGEN['tip.air.closed']));
  check('[p11-class] U11-5: every type a 400-day COVID-19-like run emits has a callout and a feed group, and the page\'s fog rule and ZExercise.visibleEvents agree that a lifted order is public (same dispatches, same words); the feed words a late announcement and a cover-up dispatch without accusation; a country that has not announced reads "Not announced" on its chip and the legend, then "Outbreak announced", and a leak dispatch announces; a land arrival reads as an infection crossing the border unseen, never a country that "reports cases across" it (R-T round 3); a grounding reads "{X} grounds most flights" in the truth view and in fog, never "all flights" in the feed, story or headline, alike in the page\'s fog and ZExercise.visibleEvents, with the key, the panel\'s chip and the tooltip saying most flights are grounded, and in fog a return of infection says its figures follow (R-T round 5)',
    grOk && denOk && landOk && r.bad.length === 0 && r.types.includes('lifted') && r.page === 'visible' && r.ex === 'visible' && r.lifted > 0 && r.fog === r.lifted && r.same && lateOk && page._log.errors.length === 0,
    `${r.types.length} types (${r.types.join(', ')}); ${r.bad.join('; ') || 'all classified'}; lifted ${r.lifted}: page ${r.fog} (${r.page}), visibleEvents ${r.vis} (${r.ex}); ` +
    `late announcements ${late.map((x) => x.none ? `${x.kind} none` : `${x.kind} day ${x.day}: found ${x.found}, accusing ${x.accuse}`).join(', ')}; ` +
    `not announced: chip "${den.before ? den.before.chip : 'none'}", legend ${den.before ? /Not announced/.test(den.before.legend) : 'none'}, then ${den.after ? den.after.filter((x) => /announced|admitted/i.test(x)).join(' | ') : 'none'}; leak ${den.leak ? JSON.stringify(den.leak) : 'none'}; ` +
    `groundings: ${gr.total}, ${gr.found}/${gr.n} worded as most flights${gr.miss.length ? ' (missing ' + gr.miss.slice(0, 2).join('; ') + ')' : ''}, "all flights" ${gr.says.length ? [...new Set(gr.says)].slice(0, 2).join(' | ') : 'nowhere'}; fog and visibleEvents ${gr.vis.n} alike ${gr.vis.same} (returns ${gr.vis.back}, worded ${gr.vis.backOk}); key ${JSON.stringify(gr.legend)}; chip ${JSON.stringify(gr.chip)}; tooltip "${grTip}"; ` +
    `land arrivals ${land.found}/${land.n} worded as crossings${land.miss.length ? ' (missing ' + land.miss.slice(0, 2).join('; ') + ')' : ''}, "reports cases across" ${land.says.length ? [...new Set(land.says)].slice(0, 2).join(' | ') : 'nowhere'}${p11Errs(page)}`);
  await page.close();
}

// U11-6: the framing: the stamp on the masthead, the setup's disease block, the end card and the guide; no pathogen
// surface says forecast, prediction, projection or futures (the stamp itself and the intended-use statement aside).
async function p11FrameChecks(ctx) {
  const page = await openPage(ctx, 'p11-frame', { view: VIEW.desktop });
  await p11Load(page, await p11Code(page, 'covid', '156', 1));
  const consts = await page.evaluate(() => ({ stamp: window.ZTerms.STAMP, use: window.ZExercise ? window.ZExercise.USE : '' }));
  const RX = /\b(forecast|prediction|projection|futures)/i;
  // (the stamp, the intended-use statement and every other denial of forecasting are the framing itself)
  const scrub = (t) => t.split(consts.stamp).join(' ').split(consts.use).join(' ').replace(/\bnot (a )?forecast\w*( tool)?/gi, ' ');
  const found = [];
  // (the guide's realism section, "What was checked", is scanned too, but a hit there is only counted: its text is never printed)
  const scan = async (where, root, not, quiet) => { for (const t of await p11Text(page, root, false, not)) if (RX.test(scrub(t))) found.push(quiet ? `${where}: a line (not printed)` : `${where}: ${t.slice(0, 60)}`); };
  const stamps = {};
  stamps.mast = await page.evaluate((s) => { const el = document.getElementById('pg-stamp'); return !!el && !el.hidden && el.getClientRects().length > 0 && el.textContent === s; }, consts.stamp);
  await page.evaluate(() => window.ZedDebug.runTo(60));
  await scan('page');
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  stamps.setup = await page.evaluate((s) => { const el = document.querySelector('#pg-setup .pg-stamp-line'); return !!el && el.getClientRects().length > 0 && el.textContent === s; }, consts.stamp);
  await scan('setup', '#setup');
  await page.keyboard.press('Escape');
  await waitFor(page, () => document.getElementById('setup').hidden);
  await page.click('#btn-guide');
  await waitFor(page, () => !document.getElementById('guide').hidden);
  stamps.guide = await page.evaluate((s) => { const el = document.querySelector('#guide-body .pg-stamp-line'); return !!el && el.getClientRects().length > 0 && el.textContent === s; }, consts.stamp);
  await scan('guide', '#guide', '#g-real');
  await scan('guide #g-real', '#g-real', null, true);
  await page.keyboard.press('Escape');
  await waitFor(page, () => document.getElementById('guide').hidden);
  await page.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(500);
  stamps.end = await page.evaluate((s) => { const el = document.getElementById('ec-stamp'); return !!el && !el.hidden && el.getClientRects().length > 0 && el.textContent === s; }, consts.stamp);
  await scan('end');
  check('[p11-frame] U11-6: "Illustrative scenario: not a forecast" on the masthead, the setup\'s disease block, the end card and the guide, and no pathogen text says forecast, prediction, projection or futures',
    stamps.mast && stamps.setup && stamps.guide && stamps.end && found.length === 0 && page._log.errors.length === 0,
    `stamps ${JSON.stringify(stamps)}; ${found.slice(0, 4).join(' | ') || 'no such word'}${p11Errs(page)}`);
  await page.close();
}

// U11-7: the end card and "Run 10 replays": an H1N1-like run from Mexico to its end; the card's title is the engine's own
// words, its rows the pathogen ones from the outcome's summary; the replays match 10 runs made in the page.
async function p11EndChecks(ctx) {
  const page = await openPage(ctx, 'p11-end', { view: VIEW.desktop });
  await p11Load(page, await p11Code(page, 'h1n1', '484', 1));
  await page.evaluate(() => window.ZedDebug.runToEnd());
  await sleep(600);
  const e = await page.evaluate(() => {
    const D = window.ZedDebug, o = D.sim.outcome, P = o.summary.pathogen, ev = D.sim.events.find((x) => x.type === 'outcome');
    return { title: document.getElementById('ec-title').textContent, want: ev ? ev.text : '', type: o.type, end: o.day, illDay: P.peakIllDay, hospDay: P.peakHospitalDay,
      rising: [window.ZTerms.t('pathogen', 'ec.atDayRising', { n: 'N', day: 'D' }), window.ZTerms.t('pathogen', 'ec.atDayBedsRising', { n: 'N', day: 'D' })],
      dts: [...document.querySelectorAll('#ec-stats dt')].map((x) => x.textContent), dds: [...document.querySelectorAll('#ec-stats dd')].map((x) => x.textContent),
      ever: window.ZSim.fmtCount(P.everInfected), dead: window.ZSim.fmtCount(o.summary.dead), odds: [document.getElementById('odds-run').textContent, document.getElementById('ec-odds').textContent],
      // (R-T step 9, round 3: under the totals, that they are the model's; the H1N1-like preset has no caveat of its own)
      note: (() => { const el = document.getElementById('ec-pg-note'); return !!el && !el.hidden && el.getClientRects().length > 0 && el.previousElementSibling === document.getElementById('ec-stats') &&
        el.textContent === window.ZTerms.t('pathogen', 'caveat.totals'); })() };
  });
  const banned = p11Banned((await p11Text(page, '#endcard')).concat(await p11Text(page, '#odds')), (await p11Ban(page)).concat(P11_ZOUT));
  await page.bringToFront();
  await page.click('#odds-run');
  const ran = await waitFor(page, () => /^In \d+ replays/.test(document.getElementById('odds-text').textContent), null, 60000);
  const f = await page.evaluate(() => {
    const D = window.ZedDebug, s = D.sim, w = D.world, n = { survived: 0, contained: 0 }, inf = [], i = w.indexOf('484');
    for (let k = 0; k < 10; k++) {
      const x = window.ZSim.createSim(w, Object.assign({}, s.params), (s.seed + k + 1) >>> 0, { history: false });
      x.seedOutbreak('484', 5, w.split && w.split[i] === 1 ? { region: D.runRegion } : undefined);
      while (!x.outcome && x.step(1));
      n[x.outcome.type]++;
      inf.push(x.outcome.summary.pathogen.everInfected / w.W0);
    }
    inf.sort((a, b) => a - b);
    const pct = (k) => Math.round(100 * k / 10);
    // the median share in the end card's share format (R-T step 9, round 3: "<0.1%", never "0%" for a run that infected people)
    const share = (f) => { const p = f * 100; return !(p > 0) ? '0%' : p >= 100 ? '100%' : p < 0.1 ? '<0.1%' : (p > 99.9 ? '>99.9' : p.toFixed(1)) + '%'; };
    return { text: document.getElementById('odds-text').textContent, unit: document.getElementById('odds-unit').textContent,
      want: window.ZTerms.t('pathogen', 'odds.text', { total: 10, c: pct(n.contained), b: pct(n.survived), m: share((inf[4] + inf[5]) / 2) }) };
  });
  // (R-T step 9, round 4: the hospital label short for its column, the rule in its value)
  const rows = ['Peak ill', 'Infected in all', 'Deaths', 'Peak needing hospital care', 'Countries reached', 'Hardest hit'];
  // (R-T round 5, SHOULD: a peak on the run's last day says it is the highest so far and still rising at the end; one before
  // it reads "N on day D", the hospital's with "(no limit on beds)")
  const peakRe = (rising, beds) => (rising ? new RegExp('^[\\d.,]+[KMBT]? on day ' + e.end + ': the highest so far, still rising at the end' + (beds ? ' \\(no limit on beds\\)' : '') + '$') : new RegExp('^[\\d.,]+[KMBT]? on day \\d+' + (beds ? ' \\(no limit on beds\\)' : '') + '$'));
  const peaksOk = e.rising[0] === 'N on day D: the highest so far, still rising at the end' &&
    e.rising[1] === 'N on day D: the highest so far, still rising at the end (no limit on beds)' &&
    (e.dds[0] === 'None' || peakRe(e.illDay === e.end, false).test(e.dds[0])) && (e.dds[3] === 'None' || peakRe(e.hospDay === e.end, true).test(e.dds[3]));
  check('[p11-end] U11-7: an H1N1-like run\'s end card reads the engine\'s own outcome words and the pathogen rows (no zombie word) with the sentence that its totals are the model\'s, and "Run 10 replays" gives what 10 runs made in the page give (the median share in the end card\'s format); a peak on the run\'s last day says it is still rising at the end (R-T round 5)',
    banned.length === 0 && e.title === e.want && /^(Contained|The epidemic is over|Still spreading)\. Day \d+\.$/.test(e.title) && rows.every((x, k) => e.dts[k] === x) && e.dds[1].startsWith(e.ever + ' (') && peaksOk &&
    e.dds[2] === e.dead && e.note && e.odds.every((x) => x === 'Run 10 replays') && ran && f.text === f.want && /^of replays /.test(f.unit) && page._log.errors.length === 0,
    `${banned.length ? 'banned ' + banned.slice(0, 2).join(' | ') + '; ' : ''}"${e.title}" (${e.type}); peaks on days ${e.illDay}/${e.hospDay} of ${e.end} worded ${peaksOk}; ${e.dts.map((x, k) => `${x}: ${e.dds[k]}`).join('; ')}; the totals sentence ${e.note}; ${e.odds[0]}; "${f.text}" vs "${f.want}"${p11Errs(page)}`);
  await page.close();
}

// The pathogen guide's numbers: every .gv span against its source, recomputed here from ZSim.PATHOGEN, ZSim.CONSTANTS,
// ZOfficial and the world (the pathogen derived numbers by their own formulas).
const p11GvCheck = (page) => page.evaluate(() => {
  const Z = window.ZSim, P = Z.PATHOGEN, K = Z.CONSTANTS, PK = P.CONSTANTS, w = Z.createWorld(window.ZDATA), N = w.n, ZO = window.ZOfficial;
  const inh = [];
  for (let i = 0; i < N; i++) if (w.inhabited[i]) inh.push(i);
  const rule = inh.filter((i) => !(w.point && w.point[i])).length;
  const W = { inhabitedCount: inh.length, ruleCount: rule, points: inh.length - rule, airports: window.ZDATA.airports.length, nR: w.nR || 0, splitCount: w.splitCount || 0 };
  const cv = P.PRESETS.covid.params, A = PK.ANCHOR, Dc = (cv.generation - cv.incubation) / (1 - cv.presym), sg = A.HEALTH * (0.3 + 0.7 * A.GOV) / PK.ISO_DELAY, qZ = sg / (sg + 1 / Dc);
  const th = cv.presym, iso = th + (1 - th) * (1 - qZ);
  const DV = { qZFrance: qZ, guidance: (1 - PK.ORDER_SCALE * 0.15 * A.GOV) * iso, fullOrder: (1 - Math.min(PK.ORDER_CAP, PK.ORDER_SCALE * 0.4 * A.GOV)) * iso,
    capGov: PK.ORDER_CAP / (0.4 * PK.ORDER_SCALE), halfClear: PK.PG_CLEAR_DAYS / 2,
    lateInv: 1 / (PK.ORDER_LEVELS[1] * K.LOCK_Z), countInv: 1 / (PK.ORDER_LEVELS[2] * K.LOCK_Z), earlyInv: 1 / (PK.ORDER_LEVELS[3] * K.LOCK_Z) };
  const val = (src) => {
    const p = src.split('.');
    if (p[0] === 'CONSTANTS') return K[p[1]];
    if (p[0] === 'OFFICIAL') return ZO && ZO.CONSTANTS ? ZO.CONSTANTS[p[1]] : undefined;
    if (p[0] === 'DEFAULT_PARAMS') return Z.DEFAULT_PARAMS[p[1]];
    if (p[0] === 'world') return W[p[1]];
    if (p[0] !== 'PG') return undefined;
    if (p[1] === 'CONSTANTS') { const v = PK[p[2]]; return p.length > 3 ? v[p[3]] : v; }
    if (p[1] === 'PRESETS') return P.PRESETS[p[2]].params[p[4]];
    if (p[1] === 'derive') return P.derive(P.PRESETS[p[2]].params)[p[3]];
    if (p[1] === 'derived') return DV[p[2]];
    return undefined;
  };
  const num = (x) => { x = +(+x).toPrecision(10); return Math.abs(x) >= 1000 ? x.toLocaleString('en-US', { maximumFractionDigits: 6 }) : String(x); };
  const share = (v) => { const q = +v * 100; return !(q > 0) ? '0%' : (q >= 10 ? String(Math.round(q)) : q >= 1 ? String(+q.toFixed(1)) : String(+q.toPrecision(3))) + '%'; };
  const fmt = (v, f) => {
    if (typeof v !== 'number' || !isFinite(v)) return 'MISSING';
    if (f === 'pct') return num(v * 100) + '%';
    if (f === 'pctr') return Math.round(v * 100) + '%';
    if (f === 'x') return '×' + num(Math.round(v * 100) / 100);
    if (f === 'inv') return Math.round(1 / v).toLocaleString('en-US');
    if (f === 'int') return Math.round(v).toLocaleString('en-US');
    if (f === 'days') return String(Math.round(v));
    if (f === 'share') return share(v);
    if (f === 'd1') return String(+v.toFixed(1));
    if (f === 'd3') return String(+v.toFixed(3));
    if (f === 'd5') return String(+v.toFixed(5));
    return num(v).replace(/^-(?=\d)/, '\u2212');
  };
  const bad = [], spans = [...document.querySelectorAll('#guide-body .gv')];
  for (const el of spans) {
    const src = el.getAttribute('data-src'), f = el.getAttribute('data-fmt'), want = fmt(val(src), f);
    // (a held-out preset's numbers are never printed: EF-18)
    if (el.textContent !== want) bad.push(/\b(sars|mpox)\b/.test(src) ? `${src} differs` : `${src} (${f}): "${el.textContent}" ≠ "${want}"`);
  }
  return { n: spans.length, pg: spans.filter((e) => /^PG\./.test(e.getAttribute('data-src'))).length, bad };
});

// U11-8: the guide in pathogen mode: the same 9 sections with pathogen bodies and index; every number equals its source;
// no score of pathogen mode in "What was checked".
async function p11GuideChecks(ctx) {
  const page = await openPage(ctx, 'p11-guide', { view: VIEW.desktop });
  await p11Load(page, await p11Code(page, 'covid', '156', 1));
  await page.click('#btn-guide');
  await waitFor(page, () => !document.getElementById('guide').hidden);
  const g = await page.evaluate(() => {
    const T = (k) => window.ZTerms.t('pathogen', k), secs = [...document.querySelectorAll('#guide-body > section.g-sec')];
    return { ids: secs.map((s) => s.id), toc: [...document.querySelectorAll('#guide-toc button')].map((b) => [b.getAttribute('data-target'), b.textContent]),
      want: (id) => T('guide.toc.' + id), heads: secs.map((s) => s.querySelector('h3').textContent),
      real: !!document.querySelector('#g-real .g-status, #g-real table'), readme: /README/.test((document.getElementById('g-real') || {}).textContent || ''),
      stamp: (document.querySelector('#guide-body > .pg-stamp-line') || {}).textContent === window.ZTerms.STAMP,
      // the intended-use statement (it says the virus is fictional) followed by disease mode's sentence
      use: (() => { const el = document.querySelector('#g-what .g-use'), X = window.ZExercise; return !!el && !!X && el.textContent.startsWith(X.USE + ' ' + X.t('use.disease') + ' '); })(),
      tocOk: [...document.querySelectorAll('#guide-toc button')].every((b) => b.textContent === T('guide.toc.' + b.getAttribute('data-target'))),
      // (R-T round 3: the hospital stay of every admission, survivors too, and one death rate per infection everywhere,
      // each named as a limit; the derived row says it is every admission's stay)
      limits: [/\bsurvivors too\b.*\bhospital figures run high\b/, /\bsame everywhere\b.*\bage profile\b/].map((x) => [...document.querySelectorAll('#g-unreal li')].some((li) => x.test(li.textContent))),
      dh: [...document.querySelectorAll('#g-strains th[scope="row"]')].some((th) => th.textContent.startsWith('In hospital (every admission)')),
      // (R-T round 5: "The rules"' Travel rule says a grounding cuts a country's flights by the engine's 70–99%, as the travel
      // policy's help does, and that the rest still fly; read in #g-rules only)
      travel: (() => { const p = [...document.querySelectorAll('#g-rules p')].find((x) => /^Only infected people who are not yet ill travel/.test(x.textContent)), t = p ? p.textContent.replace(/\s+/g, ' ') : '', m = / by (\d+–\d+%)/.exec(window.ZTerms.PATHOGEN['resp.travel.air'] || '');
        return !!p && !!m && t.includes(`Grounding a country's flights cuts them by ${m[1]}, more for a more effective government; the rest still fly, so infected travellers can still leave and arrive.`) && !/\ball flights\b/.test(t); })() };
  });
  const v = await p11GvCheck(page);
  // The provenance paragraph of "The diseases" claims no more than data/pathogens.json's verdicts (R-T round 5): every
  // value checked where its source could be reached; each value of the table's "unverified" list named (its preset, its
  // setting and its value, a .gv of the preset) as not confirmed and marked unverified; each of its "transcriptionFixes"
  // named as a correction made at the check. (The table is read here outside the held-out guard, as P11-D1 reads it;
  // nothing of it is printed.)
  const tbl = JSON.parse(await readFile(path.join(ROOT, 'data', 'pathogens.json'), 'utf8'));
  const pv = await page.evaluate((un, fx) => {
    const PG = window.ZSim.PATHOGEN, p = [...document.querySelectorAll('#g-strains p')].find((x) => /provenance table/.test(x.textContent));
    const t = p ? p.textContent.replace(/\s+/g, ' ') : '', sents = t.split(/(?<=\.) (?=[A-Z])/);
    const name = (id) => PG.PRESETS[id].label.replace(/ \(\d{4}\)$/, '').toLowerCase(), setting = (k) => PG.PARAM_META.find((m) => m.key === k).label.toLowerCase();
    const says = (re, pairs) => { const s = sents.find((x) => re.test(x)) || '', l = s.toLowerCase(); return !!s && pairs.every(([id, k]) => l.includes(name(id)) && l.includes(setting(k))); };
    const gvs = p ? [...p.querySelectorAll('.gv')].map((g) => g.getAttribute('data-src')) : [];
    return { found: !!p, reach: /\bwhere the source could be reached\b/.test(t) && !/\bEvery value was checked\b/.test(t),
      unverified: says(/\bcould not be confirmed\b/, un) && /\bmarked unverified\b/.test(t) && un.every(([id, k]) => gvs.includes(`PG.PRESETS.${id}.params.${k}`)),
      fixes: says(/\bcorrected at that check\b/, fx), n: [un.length, fx.length] };
  }, tbl.unverified.map((x) => [x.preset, x.key]), tbl.transcriptionFixes.map((x) => [x.preset, x.key]));
  // the pathogen bodies in pathogen words: no banned word (ZTerms.BAN) in any section. "What was checked", the guide's
  // realism section, is scanned too, but a hit there is only counted: its text is never printed (R-H reviews its words)
  const words = p11Banned(await p11Text(page, '#guide', false, '#g-real'), await p11Ban(page));
  const realWords = p11Banned(await p11Text(page, '#g-real'), await p11Ban(page)).length;
  await page.keyboard.press('Escape');
  const ids = ['g-what', 'g-day', 'g-people', 'g-rules', 'guide-regions', 'g-strains', 'g-data', 'g-real', 'g-unreal'];
  check('[p11-guide] U11-8: the guide in pathogen mode keeps its 9 sections, with pathogen bodies (no banned word in any section, "What was checked" counted without printing) and index and the stamp, the intended-use statement followed by disease mode\'s sentence; every number (.gv) equals PATHOGEN.CONSTANTS, the presets, derive() or its source; "What was checked" carries no score and points to the README; "The diseases" claims no more checking than the provenance table records (its unverified values and transcription fixes named); the Travel rule says a grounding cuts a country\'s flights by 70–99%, and the rest still fly (R-T round 5)',
    JSON.stringify(g.ids) === JSON.stringify(ids) && g.tocOk && g.toc.length === 9 && g.stamp && g.use && !g.real && g.readme && v.bad.length === 0 && v.pg >= 40 && words.length === 0 && realWords === 0 &&
    g.limits.every(Boolean) && g.dh && g.travel && pv.found && pv.reach && pv.unverified && pv.fixes && page._log.errors.length === 0,
    `${g.ids.length} sections (${g.heads.join(', ')}); ${v.n} numbers, ${v.pg} from PATHOGEN; ${v.bad.slice(0, 3).join('; ') || 'all equal'}; words ${words.slice(0, 2).map((t) => t.slice(0, 60)).join(' | ') || 'clean'}; ` +
    `limits (hospital stay, deaths per infection) ${g.limits.join('/')}, hospital row ${g.dh}; the Travel rule's grounding ${g.travel}; statement and disease sentence ${g.use}; ` +
    `provenance: checked where the source could be reached ${pv.reach}, the table's ${pv.n[0]} unverified values named ${pv.unverified}, its ${pv.n[1]} transcription fixes named as corrections ${pv.fixes}; ` +
    `"What was checked": ${realWords} ${realWords === 1 ? 'line' : 'lines'} with a banned word (not printed)${p11Errs(page)}`);
  await page.close();
}

// U11-9: P codes: the run's code in the setup, Copy, a pasted P2 code loaded and started, a code in the hash; Z codes
// unchanged, and each decoder refusing the other's codes and an infeasible P code.
async function p11CodeChecks(ctx) {
  const page = await openPage(ctx, 'p11-codes', { view: VIEW.desktop });
  const c1 = await p11Code(page, 'covid', '156', 7);
  await p11Load(page, c1);
  const a = await page.evaluate(() => document.getElementById('code-input').value);
  await p10Clip(page);
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await page.click('#code-copy');
  await sleep(200);
  const copied = await page.evaluate(() => [document.getElementById('code-copy').textContent, window.__clip]);
  // a P2 code: China from its least populous region, pasted in the setup and started
  const c2 = await page.evaluate(() => {
    const w = window.ZedDebug.world, i = w.indexOf('156'), k = w.rFirst[i + 1] - w.rFirst[i] - 1, P = window.ZSim.PATHOGEN;
    return P.encode({ patientZero: '156', seed: 9, region: k, params: Object.assign({}, P.PRESETS.covid.params, { surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, orders: 2, startMonth: 5 }) });
  });
  await page.evaluate((x) => { const i = document.getElementById('code-input'); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); }, c2);
  await page.click('#code-load');
  await sleep(200);
  const loaded = await page.evaluate(() => ({ mode: window.ZedDebug.setupMode, code: document.getElementById('code-input').value, region: document.getElementById('setup-region').value }));
  await page.click('#btn-start');
  await waitFor(page, (x) => decodeURIComponent(location.hash) === '#' + x, c2, 10000);
  const run2 = await page.evaluate(() => { const D = window.ZedDebug; return { mode: D.mode, region: D.runRegion, orders: D.sim.params.orders, month: D.sim.params.startMonth, code: document.getElementById('code-input').value, seed: D.sim.seed }; });
  // a code in the hash: the H1N1-like preset from Mexico
  const c3 = await p11Code(page, 'h1n1', '484', 3);
  await p11Load(page, c3);
  const run3 = await page.evaluate(() => ({ preset: window.ZSim.PATHOGEN.presetOf(window.ZedDebug.sim.params), code: document.getElementById('code-input').value }));
  // Z codes unchanged, decoders apart, an infeasible P code refused
  await p11Load(page, ICELAND);
  const z = await page.evaluate((p, zc) => {
    // the infeasible code: the run's own with the generation interval at its first step (1.5 days, under the incubation period)
    const P = window.ZSim.PATHOGEN, gi = P.PARAM_META.findIndex((m) => m.key === 'generation'), q = p.split('-'), inf = q.slice(0, 3).join('-') + '-' + q[3].slice(0, gi) + '0' + q[3].slice(gi + 1);
    return { mode: window.ZedDebug.mode, code: document.getElementById('code-input').value, model: 'model' in window.ZedDebug.sim.params, zp: window.ZSim.decode(p), pz: P.decode(zc),
      inf: P.decode(inf), infCode: inf };
  }, c1, ICELAND);
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await page.evaluate((x) => { const i = document.getElementById('code-input'); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); }, z.infCode);
  await page.click('#code-load');
  await sleep(150);
  const refused = await page.evaluate(() => ({ invalid: document.getElementById('code-input').getAttribute('aria-invalid') === 'true', mode: window.ZedDebug.setupMode }));
  await page.keyboard.press('Escape');
  check('[p11-codes] U11-9: a disease run\'s P1 code is in the setup and Copy takes it; a pasted P2 code loads into pathogen mode with its region and starts; a P code in the hash runs; Z codes are unchanged, ZSim.decode refuses P codes, PATHOGEN.decode Z codes and an infeasible P code',
    a === c1 && /^P1-CHN-/.test(c1) && copied[0] === 'Copied' && copied[1] === c1 && loaded.mode === 'pathogen' && loaded.code === c2 && /^P2-CHN-/.test(c2) && run2.mode === 'pathogen' &&
    run2.code === c2 && run2.orders === 2 && run2.month === 5 && run2.seed === 9 && String(run2.region) === loaded.region && run3.preset === 'h1n1' && run3.code === c3 &&
    z.mode === 'zombie' && z.code === ICELAND && !z.model && z.zp === null && z.pz === null && z.inf === null && refused.invalid && refused.mode === 'zombie' && page._log.errors.length === 0,
    `${c1} (copy: ${copied[0]}); pasted ${c2} → ${JSON.stringify(run2)}; hash ${c3} → ${run3.preset}; Z ${z.code}; infeasible ${z.infCode} refused ${refused.invalid}${p11Errs(page)}`);
  await page.close();
}

// U11-10: a 2-turn COVID-19-like exercise: the pathogen adapter's desk (its strings pass the ban list, Stay-at-home policy
// offered and applied, the import's wording), the record's engine block and stamp, the copied record replaying exactly,
// and Leave restoring zombie mode. Under the strain lock the extended leak scan passes and the setup's PSI note, derived
// values and caveat never show. Its second part (p11ExerciseRoutes) takes the visitor's routes: the planner, a pasted
// record replacing a running exercise, and a pasted record resumed.
async function p11ExerciseChecks(ctx) {
  const page = await openPage(ctx, 'p11-ex', { view: VIEW.desktop });
  await page.evaluate(() => window.ZedDebug.pause());
  const r0 = await page.evaluate(() => {
    const P = window.ZSim.PATHOGEN, params = {};
    for (const m of P.PARAM_META) params[m.key] = Object.assign({}, P.DEFAULT_PARAMS, P.PRESETS.covid.params, { orders: P.ordersFor(P.PRESETS.covid.params).level })[m.key];
    return window.ZedDebug.exercise.start({ title: 'Smoke disease exercise', scenario: { pz: '156', seed: 2, params }, cell: { kind: 'international' }, start: { rule: 'chosen', day: 50 }, weeks: 3, injects: [] });
  });
  const lock = await waitFor(page, () => window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'pathogen');
  const X = await page.evaluate(() => ({ ban: window.ZExercise.BAN.pathogen.slice(), labels: Object.values(window.ZSim.PATHOGEN.PRESETS).map((p) => p.label) }));
  const leakWords = X.ban.concat(X.labels, ['COVID', 'H1N1', 'influenza', 'SARS', 'mpox']);
  const bad = [];
  const scan = async (where) => { for (const sel of ['#ex-desk', '#ex-fac', '#ex-sheet']) for (const t of p11Banned(await p11Text(page, sel, true), leakWords)) bad.push(`${where} ${sel}: ${t.slice(0, 60)}`); };
  await scan('brief');
  // the strain lock: the setup cannot open, so the PSI note, the derived values and the caveat never show
  // (package 14, a step only, G1-RI-R3-3 and G1-RI-R4-2: the notes now sit in New outbreak's folds, "Why this level?" and
  // "About this disease and its settings". The exercise's run leaves the form in zombie mode, whose disease block is hidden, so
  // the form is first put in disease mode (its preset read by PRESET_ORDER index, 0 or 1 only, plan 1.5 rule 12) and the folds
  // are opened: the lock alone then hides the notes, and each read can fail)
  const hidden = async () => {
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await sleep(150);
    const k = await page.evaluate(() => { const c = document.querySelector('#pg-preset-options input:checked'); return c && c.value !== 'custom' ? window.ZSim.PATHOGEN.PRESET_ORDER.indexOf(c.value) : -1; });
    if (k !== 0 && k !== 1) throw new Error('plan 1.5 rule 12 stop: the form\'s preset is not 0 or 1');
    await page.evaluate(() => { for (const id of ['su-why', 'su-about']) document.getElementById(id).open = true; });
    return !(await p11Vis(page, '#pg-orders-note')) && !(await p11Vis(page, '#pg-derived')) && !(await p11Vis(page, '#pg-caveat')) && !(await p11Vis(page, '#pg-totals'));
  };
  let lockOk = await hidden();
  await page.click('#ex-begin');
  await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide');
  await page.evaluate(() => document.activeElement && document.activeElement.blur());
  await page.keyboard.press('s');
  await sleep(150);
  lockOk = lockOk && (await page.evaluate(() => document.getElementById('setup').hidden)) && await hidden();
  // R-T step 9, round 3: a brief that discloses a close-contact disease says, after its blurb and caveat, that governments
  // still close travel by the same rules for every disease; another disease's blurb does not (the page's own formatter, on
  // the presets' settings; no run of the close-contact preset, and its words are never printed)
  const blurb = await page.evaluate(() => {
    const P = window.ZSim.PATHOGEN, f = window.ZedDebug.exercise.fmt(), line = ' ' + window.ZTerms.t('pathogen', 'travel.contact');
    const ids = Object.keys(P.PRESETS), contact = ids.filter((id) => P.PRESETS[id].route === 'contact');
    return { contact: contact.length > 0 && contact.every((id) => { const b = f.strainBlurb(P.PRESETS[id].params); return b.endsWith(line) && (!P.PRESETS[id].caveat || b.includes(P.PRESETS[id].caveat)); }),
      other: ids.filter((id) => P.PRESETS[id].route !== 'contact').every((id) => { const b = f.strainBlurb(P.PRESETS[id].params); return !!b && !b.includes(line); }) };
  });
  await scan('week 1');
  // the Stay-at-home policy on the desk (the International cell's Health emergencies), staged and applied
  const desk = await page.evaluate(() => {
    document.getElementById('ex-tab-emergencies').click();
    const k = document.getElementById('ex-f-kind'), o = k ? [...k.options].find((x) => x.value === 'world.orders') : null;
    return { offered: !!o, label: o ? o.textContent : '' };
  });
  const st1 = await page.evaluate(() => window.ZedDebug.exercise.stage({ role: 'emergencies', kind: 'world.orders', value: 3, reason: 'Order early', chips: ['precaution'] }));
  await page.click('#ex-commit');
  await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready');
  await page.evaluate(() => window.ZedDebug.exercise.play(1));
  const turn1 = await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide', null, 30000);
  const orders = await page.evaluate(() => window.ZedDebug.sim.params.orders);
  await scan('week 2');
  // R-T round 3: the exercise's tile (fog is locked on) and the desk name the reported active cases as the estimate they are,
  // the tile's title says why, and the desk never says "Reported active cases"
  const est = await page.evaluate(() => {
    const T = (k) => window.ZTerms.t('pathogen', k), desk = document.getElementById('ex-desk').textContent;
    return { tile: document.querySelector('#tile-zombies .tile-label').textContent, title: document.getElementById('tile-zombies').getAttribute('title') === T('active.fogTitle'),
      deskEst: (desk.match(/active cases \(reported estimates?\)/gi) || []).length, deskOld: /Reported active cases|Most reported active/.test(desk) };
  });
  const estOk = est.tile === 'Active cases (reported estimate)' && est.title && !est.deskOld;
  // the import's wording, on the facilitator's live inject form
  const imp = await page.evaluate(() => {
    window.ZedDebug.exercise.sheet('inject');
    const k = document.getElementById('ex-i-kind');
    k.value = 'import';
    k.dispatchEvent(new Event('change', { bubbles: true }));
    const t = document.getElementById('ex-i-fields').textContent;
    return t;
  });
  await page.keyboard.press('Escape');
  await page.evaluate(() => { const X = window.ZedDebug.exercise; X.stage({ role: 'emergencies', kind: 'none', reason: 'Watching the figures' }); });
  await page.click('#ex-commit');
  await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready');
  await page.evaluate(() => window.ZedDebug.exercise.play(1));
  const turn2 = await waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 30000);
  // the record: its engine block and stamp, and the copied record replayed exactly
  const rec = await page.evaluate(() => {
    const D = window.ZedDebug, Xm = window.ZExercise, text = D.exercise.record(), o = D.exercise.recordObj, P = window.ZSim.PATHOGEN;
    const A = Xm.adapter(window.ZSim, window.ZOfficial, { mode: 'pathogen' }), d = Xm.decode(text, { adapter: A, world: D.world });
    const r = d.record ? Xm.replay(A, D.world, d.record) : null;
    return { engine: o.engine, want: { mode: 'pathogen', sim: window.ZSim.VERSION + '/P' + P.VERSION, official: window.ZOfficial.VERSION, exercise: Xm.VERSION },
      stamp: text.includes(window.ZTerms.STAMP), decoded: !d.error, replayed: !!(r && !r.divergence && r.sim), same: !!(r && r.sim && A.sum(r.sim, r.obs) === A.sum(D.sim, D.obs)),
      // the intended-use statement says the virus is fictional: disease mode's sentence follows it (use.disease)
      use: text.split('\n').slice(1, 3).join('\n') === Xm.USE + '\n' + Xm.t('use.disease', null, 'en', 'pathogen'),
      day: D.sim.day, code: o.plan.scenario.code, zombieRefuses: !!Xm.decode(text, { adapter: Xm.adapter(window.ZSim, window.ZOfficial), world: D.world }).error };
  });
  // R-T round 2: ended and revealed, "Show the true map" and scrubbed back, China's "Infections acquired here" on days 0,
  // 1, 14 and 40 of the exercise's run (built before the page adopted it) reads a plain run's exact figure (round 4's
  // rule read 0 · 0% on days 0 to 14)
  const exScrub = await page.evaluate(async () => {
    const D = window.ZedDebug, W = D.world, tick = () => new Promise((r) => setTimeout(r, 0)), i = W.keyToIndex.get('156');
    if (D.exercise.state.phase !== 'reveal') D.exercise.end();
    await tick();
    const btn = document.getElementById('ex-rv-map');
    if (btn) btn.click();
    await tick();
    const A = window.ZExercise.adapter(window.ZSim, window.ZOfficial, { mode: 'pathogen' }), o = D.exercise.recordObj.plan.scenario;
    const plain = A.start(W, { pz: o.pz, seed: o.seed, seedCount: o.seedCount, params: o.params, region: o.region }), out = [];
    for (const d of [0, 1, 14, 40]) {
      while (plain.sim.day < d) A.step(plain.sim, plain.obs);
      D.view(d); await tick(); D.select('156'); await tick();
      const want = window.ZSim.fmtCount(Math.max(0, W.pop0[i] - plain.sim.state.S[i] - plain.sim.state.R[i]));
      out.push({ d, panel: document.getElementById('cp-humans').textContent, want });
    }
    D.view(D.sim.day);
    const c = document.getElementById('cp-close'); if (c) c.click();
    return { trueMap: !!btn && !D.fog.active, out };
  });
  const exScrubOk = exScrub.trueMap && exScrub.out.length === 4 && exScrub.out.every((x) => x.panel.startsWith(x.want + ' · ') && x.want !== '0');
  // Leave: the demo in zombie mode, with no `model` key
  await page.evaluate(() => window.ZedDebug.exercise.leave());
  const left = await waitFor(page, () => !window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'zombie' && document.body.classList.contains('is-demo'));
  const after = await page.evaluate(() => ({ model: 'model' in window.ZedDebug.sim.params, sf: document.querySelector('.standfirst').textContent, stamp: !!document.querySelector('#pg-stamp:not([hidden])') }));
  const engOk = JSON.stringify([rec.engine.mode, rec.engine.sim, rec.engine.official, rec.engine.exercise]) === JSON.stringify([rec.want.mode, rec.want.sim, rec.want.official, rec.want.exercise]);
  const errs = page._log.errors.length, errText = p11Errs(page);
  await page.close();
  const routes = await p11ExerciseRoutes(ctx).catch((e) => ({ ok: false, detail: 'routes threw: ' + (e && e.message ? e.message.split('\n')[0] : e) }));
  const home = await p11ExerciseHome(ctx).catch((e) => ({ ok: false, detail: 'the Country cell threw: ' + (e && e.message ? e.message.split('\n')[0] : e) }));
  check('[p11-ex] U11-10: a 2-turn COVID-19-like exercise: the desk\'s strings pass the ban list and, under the strain lock, the extended leak scan (no preset or disease named) with no PSI note, derived values, caveat or totals sentence; "Stay-at-home policy" is offered and applied; imports enter as infected people; the record\'s engine block is pathogen mode\'s, stamped, its intended-use statement followed by disease mode\'s sentence, and replays exactly; Leave restores zombie mode; and started from the planner, replaced by its pasted record and resumed from one, the exercise keeps the pathogen adapter, its sheets carry the stamp, a zombie record is refused as the other mode\'s, and #live keeps no zombie text after the resume; the planner changes mode with a pasted code, redrawn whole with or without the stamp; the planner (in pathogen mode only) and briefing card 1 follow the intended-use statement with disease mode\'s sentence; a disclosed close-contact disease\'s brief says governments close travel by the same rules for every disease; revealed, on the true map scrubbed back to days 0 to 40, the run\'s infections acquired in China read a plain run\'s; the tile and the desk name the reported active cases as an estimate (R-T round 3); R-T round 4: in a Country cell the desk\'s ministry\'s count says it counts active cases, an estimate a later count can revise, the fog tile prints the week\'s reported cases as the desk does, and the reveal and the report name the home\'s reported active cases as an estimate (never "Active cases: N reported"), the decisions\' "Seen" lines too, with the ministry\'s count as an estimate and the line that a later report can re-estimate the same day; R-T round 5: the desk never says a grounding stops all flights, and the report\'s hospital figure on the last day played is the highest so far and still rising, never "at the peak"',
    routes.ok && home.ok && r0 && r0.ok && lock && bad.length === 0 && lockOk && blurb.contact && blurb.other && desk.offered && desk.label === 'Stay-at-home policy' && st1 && st1.ok && turn1 && orders === 3 && /imported cases enter as infected people/.test(imp) &&
    turn2 && engOk && rec.stamp && rec.use && rec.decoded && rec.replayed && rec.same && /^P[12]-/.test(rec.code) && rec.zombieRefuses && left && !after.model && !after.stamp &&
    /zombie/.test(after.sf) && exScrubOk && estOk && errs === 0,
    `start ${JSON.stringify(r0)}; leak ${bad.slice(0, 3).join(' | ') || 'clean'}; lock ${lockOk}; a close-contact disease's brief names the travel rules ${blurb.contact}, others not ${blurb.other}; desk "${desk.label}", staged ${st1 && st1.ok}, orders ${orders}; import "${imp.slice(0, 80)}"; ` +
    `engine ${JSON.stringify(rec.engine)}; stamp ${rec.stamp}; statement and disease sentence ${rec.use}; replay ${rec.replayed}/${rec.same} at day ${rec.day}; zombie adapter refuses ${rec.zombieRefuses}; left ${left}; true map ${exScrub.trueMap}, China scrubbed ${exScrub.out.map((x) => `day ${x.d} "${x.panel}" (plain run ${x.want})`).join(', ')}; ` +
    `the estimate: tile "${est.tile}" (title ${est.title}), desk ${est.deskEst} label(s) as an estimate, the old words ${est.deskOld ? 'present' : 'absent'}${errText}; ${routes.detail}; ${home.detail}`);
}

// U11-10's third part (R-T round 4): a COVID-19-like exercise with a Country cell (China, from day 50, 3 weeks, ended after
// week 2). At each boundary the Health ministry's desk names its own count as the government's count of active cases, an
// estimate a later count can revise, and the fog tile prints the world's reported cases and the week's change as the desk
// does; at the end the reveal and the report name the home's reported active cases as an estimate (never the zombie words
// "Active cases: N reported"), each decision's "Seen" line too, and the report's table gives the ministry's count as an
// estimate with the line that a later report can re-estimate the same day. Returns {ok, detail} for U11-10's one check.
async function p11ExerciseHome(ctx) {
  const page = await openPage(ctx, 'p11-ex-home', { view: VIEW.desktop });
  await page.evaluate(() => window.ZedDebug.pause());
  const r0 = await page.evaluate(() => {
    const P = window.ZSim.PATHOGEN, params = {};
    for (const m of P.PARAM_META) params[m.key] = Object.assign({}, P.DEFAULT_PARAMS, P.PRESETS.covid.params, { orders: P.ordersFor(P.PRESETS.covid.params).level })[m.key];
    return window.ZedDebug.exercise.start({ title: 'Smoke disease exercise, a Country cell', scenario: { pz: '156', seed: 2, params }, cell: { kind: 'country', home: '156' }, start: { rule: 'chosen', day: 50 }, weeks: 3, injects: [] });
  });
  const lock = await waitFor(page, () => window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'pathogen');
  await page.click('#ex-begin');
  await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide');
  // the desk at a boundary: the Health ministry's own count, and the world's reported cases and change against the fog tile
  const desk = () => page.evaluate(() => {
    const X = window.ZExercise, T = (k, p) => X.t(k, p, 'en', 'pathogen'), tab = document.getElementById('ex-tab-health');
    if (tab) tab.click();
    const rows = (sel) => [...document.querySelectorAll(sel + ' dl > div')].map((d) => ({ k: d.querySelector('dt').textContent, v: d.querySelector('.ex-v').textContent, n: (d.querySelector('.ex-bf-note') || {}).textContent || '' }));
    const sec = document.querySelector('#ex-brief .ex-bf-own'), own = sec ? { head: sec.querySelector('h4').firstChild.textContent.trim(), rows: rows('#ex-brief .ex-bf-own') } : null;
    const world = rows('#ex-brief .ex-bf-world'), cases = world.find((r) => r.k === T('bf.worldCases')), chg = world.find((r) => r.k.startsWith(T('bf.change', { day: 0 }).replace(/0$/, '')));
    // (R-T round 5: the desk's news and partners never say a grounding stops all flights)
    const dt = ['ex-desk', 'ex-brief'].map((id) => (document.getElementById(id) || {}).textContent || '').join(' ');
    return { day: window.ZedDebug.sim.day, own, head: T('bf.own'), half: T('bf.ownAsOf', { day: 1, pub: 2 }).split('; ')[1], none: T('bf.ownNone'), allFlights: /\ball flights\b/.test(dt), most: (dt.match(/ grounds most flights\b/g) || []).length,
      cases: cases ? cases.v : null, chg: chg ? chg.v : null, tile: document.getElementById('tv-humans').textContent, sub: document.getElementById('ts-humans').textContent };
  });
  // "1.60K" (the tile keeps three figures) and "1.6K" (the desk trims its zeros) are the same figure
  const same = (a, b) => { const m = (x) => /^([\d.,]+)([KMBT]?)$/.exec(String(x)); const p = m(a), q = m(b); return !!p && !!q && p[2] === q[2] && parseFloat(p[1].replace(/,/g, '')) === parseFloat(q[1].replace(/,/g, '')); };
  const seen = [], bad = [];
  for (let k = 1; k <= 2; k++) {
    const d = await desk();
    seen.push(d);
    if (!d.own || d.own.head !== d.head || !d.own.rows.length || d.own.rows[0].k !== d.head || (d.own.rows[0].v !== d.none && !d.own.rows[0].n.endsWith('; ' + d.half))) bad.push(`week ${k}: own count ${JSON.stringify(d.own)}`);
    if (!same(d.tile, d.cases) || (d.chg != null && !d.sub.endsWith(` · ${d.chg} this week`))) bad.push(`week ${k} (day ${d.day}): tile "${d.tile}" / "${d.sub}", desk "${d.cases}" / "${d.chg}"`);
    if (d.allFlights) bad.push(`week ${k}: the desk says "all flights"`);
    await page.evaluate(() => window.ZedDebug.exercise.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }));
    await page.click('#ex-commit');
    await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready');
    await page.evaluate(() => window.ZedDebug.exercise.play(1));
    await waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000);
  }
  if (!seen.some((d) => d.chg != null)) bad.push('no week with a change row');
  await page.evaluate(() => window.ZedDebug.exercise.end());
  const rv = await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'reveal', null, 20000);
  const reveal = await page.evaluate(() => [...document.querySelectorAll('#ex-sheet-body li')].map((li) => li.textContent));
  const est = reveal.filter((l) => /^Active cases \(reported estimate\): [\d.,]+[KMBT]?; in truth: [\d.,]+[KMBT]?$/.test(l)).length, old = reveal.filter((l) => /^Active cases: /.test(l)).length;
  if (!rv || est !== 1 || old !== 0) bad.push(`the reveal: ${est} lines of the estimate, ${old} in the zombie words`);
  await waitFor(page, () => !!window.ZedDebug.exercise.aar(), null, 20000);
  const rep = await page.evaluate(() => {
    const X = window.ZExercise, T = (k) => X.t(k, null, 'en', 'pathogen'), a = window.ZedDebug.exercise.aar(), lines = a.text.split('\n'), sn = lines.filter((l) => l.startsWith('Seen'));
    return { old: /Active cases: [\d.,]+[KMBT]? reported/.test(a.text), est: lines.filter((l) => /^Active cases \(reported estimate\): /.test(l)).length, seen: sn.length,
      seenOk: sn.every((l) => /^Seen( in [^:]+)?: (active cases as of day \d+ \(reported estimate\): |no report yet\.)/.test(l)) && !sn.some((l) => /reported active cases/.test(l)),
      own: a.text.includes(T('aar.col.own')) && !/Ministry's count(?! \(estimate\))/.test(a.text), note: a.text.includes(T('aar.asOfNote')) && a.html.includes(T('aar.asOfNote').replace(/'/g, '&#39;')),
      // (R-T round 5, SHOULD: the reveal's hospital figure on the last day played is the highest so far and still rising,
      // never "at the peak"; before it, "at the peak", on the series' own peak day)
      hosp: (() => {
        const hl = lines.find((l) => /^Needing hospital care/.test(l)) || '', end = +((/ to day (\d+);/.exec(a.text) || [])[1]), H = window.ZedDebug.sim.pathogenSeries().hospital;
        let n = 0, day = -1;
        for (let d = 0; d <= end && d < H.length; d++) if (H[d] > n) { n = H[d]; day = d; }
        const rising = new RegExp('^Needing hospital care worldwide on day ' + end + ', the last day played \\(no limit on beds\\): [\\d.,]+[KMBT]? (person|people), the highest so far and still rising$').test(hl);
        const atPeak = new RegExp('^Needing hospital care worldwide at the peak \\(no limit on beds\\): [\\d.,]+[KMBT]? (person|people), on day ' + day + '$').test(hl);
        return { line: hl, end, day, ok: day === end ? rising : atPeak };
      })() };
  });
  if (rep.old || rep.est !== 1 || !rep.seen || !rep.seenOk || !rep.own || !rep.note || !rep.hosp.ok) bad.push(`the report: ${JSON.stringify(rep)}`);
  await page.evaluate(() => window.ZedDebug.exercise.leave());
  const errs = page._log.errors.length, errText = p11Errs(page);
  await page.close();
  return { ok: !!(r0 && r0.ok) && lock && bad.length === 0 && errs === 0,
    detail: `the Country cell: ${seen.map((d) => `day ${d.day}: own "${d.own && d.own.rows[0] ? d.own.rows[0].v : '-'}", tile "${d.tile}" / desk "${d.cases}", change "${d.chg}"`).join('; ')}; reveal ${est} estimate line(s); report ${rep.seen} "Seen" lines; the hospital line on day ${rep.hosp.day} of ${rep.hosp.end} worded ${rep.hosp.ok}; groundings in the news ${seen.reduce((t, d) => t + d.most, 0)}` +
      `${bad.length ? '; wrong ' + bad.slice(0, 3).join(' | ') : ''}${errText}` };
}

// U11-10's second part, the visitor's routes (in a page of its own, after the first part's): a COVID-19-like exercise
// started from the planner ("Plan an exercise", "Start the exercise", #ex-pl-start), replaced while it runs by its own
// pasted record (the facilitator's "Open a plan or record", #ex-open-rec, a second press), and, after Leave, resumed from
// the setup's "Open a plan or record" (#ex-open, #ex-paste-open, #ex-resume-rec) keeps the pathogen adapter on every
// route: "Stay-at-home policy" offered, the replay check of a played week ok, and the desk, brief and reveal in pathogen
// words. (The first part starts through ZedDebug with no sheet open.) Returns {ok, detail} for U11-10's one check.
async function p11ExerciseRoutes(ctx) {
  const page = await openPage(ctx, 'p11-ex-routes', { view: VIEW.desktop });
  await page.evaluate(() => window.ZedDebug.pause());
  const ban = await page.evaluate(() => window.ZExercise.BAN.pathogen.slice());
  const bad = [];
  const scan = async (where) => { for (const sel of ['#ex-desk', '#ex-fac', '#ex-sheet']) for (const t of p11Banned(await p11Text(page, sel, true), ban)) bad.push(`${where} ${sel}: ${t.slice(0, 60)}`); };
  const exSt = () => page.evaluate(() => { const s = window.ZedDebug.exercise.state; return { lock: s.lock, phase: s.phase, week: s.week, check: s.check }; });
  // the International cell's Health emergencies kinds on the desk
  const kinds = () => page.evaluate(() => {
    const t = document.getElementById('ex-tab-emergencies');
    if (t) t.click();
    const k = document.getElementById('ex-f-kind');
    return k ? [...k.options].map((o) => o.value) : [];
  });
  // one played week ("No change"), then the replay check of the record (plan section 3.4's check) and the panel's line
  const week = async () => {
    if ((await exSt()).phase === 'brief') { await page.click('#ex-begin'); await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide'); }
    const k = await kinds();
    const st = await page.evaluate(() => window.ZedDebug.exercise.stage({ role: 'emergencies', kind: 'none', reason: 'Watching the figures' }));
    await page.click('#ex-commit');
    await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready');
    await page.evaluate(() => window.ZedDebug.exercise.play(1));
    await waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000);
    await waitFor(page, () => !!window.ZedDebug.exercise.state.check, null, 30000);
    const s = await exSt();
    const failLine = await page.evaluate(() => /does not replay/.test(document.getElementById('ex-fac').textContent));
    return { orders: k.includes('world.orders'), staged: !!(st && st.ok), check: s.check, ok: !!(s.check && s.check.ok) && !failLine };
  };
  const paste = async (text, open) => {
    await page.click(open);
    await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'record');
    await page.evaluate((t) => { const ta = document.getElementById('ex-paste'); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, text);
    await page.click('#ex-paste-open');
    return waitFor(page, () => !!document.getElementById('ex-resume-rec'));
  };
  // a zombie record, for the other-mode refusal below (R-P round 3): a zombie exercise started, its record copied, left
  await p10Start(page, { preset: 'lurker', pz: '076', seed: 5, day: 30 }, null, false);
  const zRec = await page.evaluate(() => window.ZedDebug.exercise.record());
  await page.evaluate(() => { window.ZedDebug.exercise.leave(); try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await waitFor(page, () => !window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'zombie' && document.body.classList.contains('is-demo'));
  await page.evaluate(() => window.ZedDebug.pause());
  // the framing stamp on a sheet of the disease exercise (R-P round 3: every sheet; the report's header has its own)
  const sheetStamp = () => page.evaluate(() => { const el = document.querySelector('#ex-sheet-body > .pg-stamp-line'); return !!el && el.textContent === window.ZTerms.STAMP && el.getClientRects().length > 0; });
  // A: the setup's disease outbreak (COVID-19-like from China, seed 2), "Plan an exercise", International, day 50, 3 weeks
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
  await page.evaluate(() => {
    const cv = document.querySelector('#pg-preset-options input[value="covid"]');
    if (!cv.checked) cv.click();
    const sel = document.getElementById('pz-select');
    sel.value = '156';
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    const si = document.getElementById('seed-input');
    si.value = '2';
    for (const ev of ['input', 'change']) si.dispatchEvent(new Event(ev, { bubbles: true }));
  });
  await page.click('#ex-plan');
  await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'plan');
  // the planner keeps the stamp when its form is redrawn (R-P round 4): on opening, after the cell and after the start rule
  const planStamp = [await sheetStamp()];
  // A change of the planner's mode by any path redraws it all (R-P round 5): "Or paste a scenario code" with the code
  // still empty keeps the disease form; a P code typed (then Tab) keeps the stamp and the disease words, with its scenario
  // line; a Z code typed over it redraws the planner in zombie words without the stamp; the P code again, and "Use the
  // outbreak set in New outbreak", restore the disease form.
  const pCode = await p11Code(page, 'covid', '156', 2);
  const zCode = await page.evaluate(() => window.ZSim.encode({ patientZero: '156', seed: 2, params: Object.assign({}, window.ZSim.DEFAULT_PARAMS, window.ZSim.PRESETS.lurker.params) }));
  const plForm = () => page.evaluate(() => {
    const X = window.ZExercise, ds = document.getElementById('ex-pl-ds'), st = document.querySelector('#ex-sheet-body > .pg-stamp-line');
    const use = (document.querySelector('#ex-sheet-body > .ex-use') || {}).textContent;
    return { stamp: !!st && st.textContent === window.ZTerms.STAMP && st.getClientRects().length > 0, ds: ds ? ds.closest('label').textContent : '',
      // the intended-use statement: in pathogen mode followed by disease mode's sentence, in zombie mode alone
      use: use === X.USE + ' ' + X.t('use.disease', null, 'en', 'pathogen') ? 'pathogen' : use === X.USE ? 'zombie' : 'other',
      scen: (document.getElementById('ex-pl-scen') || {}).textContent || '',
      pgDs: X.t('planner.discloseStrain', null, 'en', 'pathogen'), zDs: X.t('planner.discloseStrain', null, 'en', 'zombie'),
      pgScen: X.t('planner.scenario', { strain: window.ZSim.PATHOGEN.PRESETS.covid.label, country: 'China', seed: '2' }, 'en', 'pathogen') };
  });
  const plType = async (c) => {
    await page.evaluate(() => { const el = document.getElementById('ex-pl-code'); el.focus(); el.select(); });
    await page.keyboard.type(c);
    await page.keyboard.press('Tab');
    await sleep(150);
  };
  const plSrc = async (v) => { await page.evaluate((x) => document.querySelector(`input[name="ex-pl-src"][value="${x}"]`).click(), v); await sleep(150); };
  const plSeen = [];
  await plSrc('code');
  plSeen.push(['code (empty)', 'pathogen', await plForm()]);
  await plType(pCode);
  plSeen.push(['P code', 'pathogen', await plForm()]);
  await scan('planner P code');
  await plType(zCode);
  plSeen.push(['Z code', 'zombie', await plForm()]);
  await plType(pCode);
  plSeen.push(['P code again', 'pathogen', await plForm()]);
  await plSrc('setup');
  plSeen.push(['setup', 'pathogen', await plForm()]);
  // (with the code still empty the scenario line says the code is not valid; every other line names the scenario)
  const plBad = plSeen.filter(([, m, f], k) => f.use !== m || (m === 'pathogen' ? !f.stamp || f.ds !== f.pgDs || (k > 0 && f.scen !== f.pgScen) : f.stamp || f.ds !== f.zDs || !/ strain, beginning in /.test(f.scen)))
    .map(([k, , f]) => `${k}: stamp ${f.stamp}, statement ${f.use}, "${f.ds}", "${f.scen}"`);
  await page.evaluate(() => { const r = document.querySelector('input[name="ex-pl-kind"][value="international"]'); r.click(); r.dispatchEvent(new Event('change', { bubbles: true })); });
  await sleep(150);
  planStamp.push(await sheetStamp());
  await page.evaluate(() => {
    const r = document.querySelector('input[name="ex-pl-rule"][value="chosen"]');
    r.click();
    r.dispatchEvent(new Event('change', { bubbles: true }));
    for (const [id, v] of [['ex-pl-day', '50'], ['ex-pl-weeks', '3']]) {
      const el = document.getElementById(id);
      el.value = v;
      for (const ev of ['input', 'change']) el.dispatchEvent(new Event(ev, { bubbles: true }));
    }
  });
  await sleep(150);
  planStamp.push(await sheetStamp());
  await page.click('#ex-pl-start');
  const lockA = await waitFor(page, () => window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'pathogen', null, 60000);
  const engA = await page.evaluate(() => { const o = window.ZedDebug.exercise.recordObj; return o ? o.engine.mode : ''; });
  const briefStamp = (await page.evaluate(() => window.ZedDebug.exercise.state.sheet)) === 'brief' && await sheetStamp();
  // briefing card 1: the intended-use statement followed by disease mode's sentence
  const briefUse = await page.evaluate(() => { const X = window.ZExercise, el = document.querySelector('#ex-sheet-body .ex-card:first-of-type .ex-use');
    return !!el && el.textContent === X.USE + ' ' + X.t('use.disease', null, 'en', 'pathogen'); });
  await scan('planner brief');
  const A = await week();
  await scan('planner week 2');
  const text = await page.evaluate(() => window.ZedDebug.exercise.record());
  // C: the running exercise replaced by its own record (the facilitator's "Open a plan or record"; a second press)
  const pastedC = await paste(text, '#ex-open-rec');
  await page.evaluate(() => { const b = document.getElementById('ex-resume-rec'); if (b) { b.click(); b.click(); } });
  const lockC = await waitFor(page, () => window.ZedDebug.exercise.state.lock && window.ZedDebug.exercise.state.sheet === '' && window.ZedDebug.mode === 'pathogen', null, 60000);
  const C = { orders: (await kinds()).includes('world.orders') };
  // a zombie record pasted into the running disease exercise: refused, and the reason says it is the other outbreak mode's
  await page.click('#ex-open-rec');
  await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'record');
  await page.evaluate((t) => { const ta = document.getElementById('ex-paste'); ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true })); }, zRec);
  await page.click('#ex-paste-open');
  await waitFor(page, () => { const m = document.getElementById('ex-paste-msg'); return !!m && !m.hidden; });
  const otherMode = await page.evaluate(() => ({ msg: (document.getElementById('ex-paste-msg') || {}).textContent || '', want: window.ZExercise.t('refuse.otherMode'),
    lock: window.ZedDebug.exercise.state.lock, mode: window.ZedDebug.mode }));
  await page.keyboard.press('Escape');
  const shutC = await waitFor(page, () => window.ZedDebug.exercise.state.sheet === '' && window.ZedDebug.mode === 'pathogen');
  // B: Leave, then the setup's "Open a plan or record": the pasted record resumed, a week played, the reveal
  await page.evaluate(() => { window.ZedDebug.exercise.leave(); try { localStorage.clear(); } catch (e) { /* ignore */ } });
  await waitFor(page, () => !window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'zombie');
  await page.click('#btn-setup');
  await waitFor(page, () => !document.getElementById('setup').hidden);
  const pastedB = await paste(text, '#ex-open');
  await page.evaluate(() => { const b = document.getElementById('ex-resume-rec'); if (b) b.click(); });
  const lockB = await waitFor(page, () => window.ZedDebug.exercise.state.lock && window.ZedDebug.mode === 'pathogen', null, 60000);
  // #live (polite) keeps nothing of the zombie demo that ran before the resume (R-P round 3)
  await sleep(300);
  const liveB = await page.evaluate(() => document.getElementById('live').textContent);
  const liveBad = p11Banned([liveB], ban).length > 0;
  await scan('resumed');
  const B = await week();
  await page.evaluate(() => window.ZedDebug.exercise.end());
  const rv = await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'reveal', null, 20000);
  const reveal = await page.evaluate(() => document.getElementById('ex-sheet').textContent);
  // the reveal sets reported cases against people infected in truth (R-T round 3): no line but the deaths' and the active
  // cases' (active cases are people infected now, by the desk's own definition) ends in a bare "true"
  const rvBare = await page.evaluate(() => [...document.querySelectorAll('#ex-sheet-body li')].map((li) => li.textContent).filter((l) => / true$/.test(l) && !/^(Deaths|Active cases):/.test(l)));
  const revealStamp = await sheetStamp();
  await scan('reveal');
  await page.evaluate(() => window.ZedDebug.exercise.leave());
  const otherOk = otherMode.msg === otherMode.want && otherMode.lock && otherMode.mode === 'pathogen' && shutC;
  const ok = lockA && engA === 'pathogen' && A.orders && A.staged && A.ok && pastedC && lockC && C.orders && otherOk && pastedB && lockB && !liveBad && B.orders && B.staged && B.ok &&
    rv && /\bdisease\b/i.test(reveal) && rvBare.length === 0 && planStamp.every(Boolean) && plBad.length === 0 && briefStamp && briefUse && revealStamp && bad.length === 0 && page._log.errors.length === 0;
  const detail = `routes: planner lock ${lockA}, engine ${engA}, orders ${A.orders}, check ${JSON.stringify(A.check)}; replaced: pasted ${pastedC}, lock ${lockC}, orders ${C.orders}; ` +
    `a zombie record pasted: "${otherMode.msg}"${otherOk ? '' : ` (want "${otherMode.want}", lock ${otherMode.lock}, mode ${otherMode.mode}, closed ${shutC})`}; ` +
    `resumed: pasted ${pastedB}, lock ${lockB}, #live "${liveB.slice(0, 60)}", orders ${B.orders}, check ${JSON.stringify(B.check)}; reveal ${rv}${rvBare.length ? ` (cases against a bare "true": ${rvBare.slice(0, 2).join(' | ')})` : ''}; ` +
    `stamp on the planner (opened, after the cell, after the start rule) ${planStamp.join('/')}, the brief ${briefStamp}, the reveal ${revealStamp}; briefing card 1's statement and disease sentence ${briefUse}; ` +
    `the planner's mode by its code (empty, P, Z, P, the setup's): ${plBad.length ? 'wrong ' + plBad.join(' | ') : plSeen.map(([, , f]) => (f.stamp ? 'stamped' : 'unstamped') + ' "' + f.ds + '", statement ' + f.use).join(' / ')}; ` +
    `words ${bad.slice(0, 3).join(' | ') || 'clean'}${p11Errs(page)}`;
  await page.close();
  return { ok, detail };
}

// U11-11: layout: a COVID-19-like run at 1,440, 1,024, 390 and 320 px in both themes: no horizontal scroll, the masthead's
// stamp inside the window, and with the setup open in pathogen mode (all its disease settings shown) neither the page nor the
// drawer scrolls sideways; on a phone the leaderboard's country names are readable (the value under the name, under 480 px).
async function p11LayoutChecks(ctx) {
  const probe = await openPage(ctx, 'p11-layout', { view: VIEW.desktop });
  const code = await p11Code(probe, 'covid', '156', 1);
  await probe.close();
  const bad = [], seen = [];
  let errs = 0;
  for (const [w, h] of [[1440, 1000], [1024, 800], [390, 844], [320, 640]]) {
    for (const dark of [false, true]) {
      const view = w < 700 ? { width: w, height: h, deviceScaleFactor: 1, isMobile: true, hasTouch: true } : { width: w, height: h, deviceScaleFactor: 1 };
      const page = await openPage(ctx, `p11-layout-${w}${dark ? '-dark' : ''}`, { view, dark, hash: '#' + code });
      await waitFor(page, () => window.ZedDebug.mode === 'pathogen');
      await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(150); });
      await sleep(400);
      const m = await page.evaluate(() => {
        const st = document.getElementById('pg-stamp').getBoundingClientRect();
        return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, stamp: st.width > 0 && st.left >= 0 && st.right <= window.innerWidth + 0.5, bg: getComputedStyle(document.body).backgroundColor };
      });
      if (m.sw > m.iw) bad.push(`${w}${dark ? ' dark' : ''}: page ${m.sw}/${m.iw}`);
      if (!m.stamp) bad.push(`${w}${dark ? ' dark' : ''}: stamp outside`);
      // (final review: from 1,440 px the metric button's longer label squeezed the search until "Find country" slid left
      // over the Oceania chip, 3 px; the label stays clear of the region chips whenever they share a row, here and across the
      // desktop widths from 1,366 to 1,920 px)
      if (w === 1440 && !dark) {
        const gapOf = () => page.evaluate(() => {
          const lab = document.querySelector('#map-tools .search > span').getBoundingClientRect(), ch = document.getElementById('region-chips').getBoundingClientRect();
          const same = lab.top < ch.bottom && lab.bottom > ch.top;
          return { same, gap: Math.round((lab.left - ch.right) * 10) / 10, input: Math.round(document.getElementById('country-search').getBoundingClientRect().width) };
        });
        const gs = [];
        for (const vw of [1366, 1400, 1405, 1410, 1415, 1420, 1440, 1600, 1920]) {
          await page.setViewport({ width: vw, height: h, deviceScaleFactor: 1 });
          await sleep(120);
          gs.push([vw, await gapOf()]);
        }
        await page.setViewport(view);
        await sleep(150);
        const over = gs.filter(([, g]) => g.same && g.gap < 0);
        if (over.length) bad.push(`map tools: "Find country" over the region chips at ${over.map(([vw, g]) => `${vw} (${g.gap} px)`).join(', ')}`);
        seen.push(`"Find country" clear of the chips: ${gs.map(([vw, g]) => `${vw} ${g.same ? g.gap + ' px' : 'next row'}`).join(', ')}`);
      }
      // R-T round 3: in fog the tile's "Active cases (reported estimate)" wraps to more lines than its neighbours' labels;
      // the tiles of a row still set their figures on one line (in fog and in the truth view), with no horizontal scroll
      if (!dark) {
        for (const fogOn of [true, false]) {
          const a = await page.evaluate(async (f) => {
            window.ZedDebug.setFog(f); await new Promise((r) => setTimeout(r, 250));
            const rows = new Map();
            for (const t of document.querySelectorAll('#tiles .tile')) {
              const k = Math.round(t.getBoundingClientRect().top), v = Math.round(t.querySelector('.tile-value').getBoundingClientRect().top);
              rows.set(k, (rows.get(k) || []).concat(v));
            }
            return { off: [...rows.values()].filter((vs) => Math.max(...vs) - Math.min(...vs) > 1).map((vs) => vs.join('/')), sw: document.documentElement.scrollWidth, iw: window.innerWidth,
              label: document.querySelector('#tile-zombies .tile-label').textContent };
          }, fogOn);
          if (a.off.length || a.sw > a.iw) bad.push(`${w} ${fogOn ? 'fog' : 'truth'}: the tiles' figures at ${a.off.join(', ') || 'one height'}, page ${a.sw}/${a.iw}`);
          if (fogOn) seen.push(`tiles at ${w} in fog ("${a.label}"): figures ${a.off.length ? 'apart' : 'in line'}`);
        }
      }
      if (w === 390 || w === 1440) await shot(page, `pathogen-${w}-${dark ? 'dark' : 'light'}`);
      await page.click('#btn-setup');
      await waitFor(page, () => !document.getElementById('setup').hidden);
      // (G1-RI-R3-5: on a phone the compact row's button first, so that Random, "Start in", Start month and the hint are scanned)
      await page.evaluate(() => { for (const id of ['su-about', 'su-why', 'pg-advanced']) document.getElementById(id).open = true; const m = document.getElementById('su-more'); if (m.getClientRects().length && m.getAttribute('aria-expanded') !== 'true') m.click(); });
      await sleep(200);
      // (the drawer's content box: nothing of the outbreak choice, the disease block, the four diseases (package 14: moved
      // beside the chooser) or World response at the start reaches past it)
      const s = await page.evaluate(() => {
        const d = document.getElementById('setup'), R = d.getBoundingClientRect(), cs = getComputedStyle(d), right = R.left + d.clientLeft + d.clientWidth - parseFloat(cs.paddingRight) + 0.5, out = [];
        for (const el of d.querySelectorAll('#su-cols, #su-cols *, #su-foot, #su-adjust, #su-adjust *, #pg-setup, #pg-setup *')) {
          const r = el.getBoundingClientRect();
          if (r.width && !el.closest('[hidden]') && r.right > right) out.push(el.id || el.className || el.tagName);
        }
        return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, out: out.slice(0, 3), pg: !document.getElementById('pg-setup').hidden };
      });
      if (s.sw > s.iw || s.out.length || !s.pg) bad.push(`${w}${dark ? ' dark' : ''}: setup page ${s.sw}/${s.iw}, past the drawer ${s.out.join(', ') || 'nothing'}, disease block ${s.pg}`);
      if (w === 390 && !dark) await shot(page, 'pathogen-setup-390');
      // On a phone the end card's title, each of the three pathogen titles at a three-digit day, stays clear of its ×
      // (R-P round 4: "Still spreading. Day 730." ran under it at 320 px). At every width the end card's figures stay
      // readable: every value at least 60 px wide (R-T step 9, round 4: a label of 46 characters in the nowrap column took
      // the whole card and squeezed every figure to 0 px, 7 px on a phone)
      if (!dark) {
        await page.keyboard.press('Escape');
        await waitFor(page, () => document.getElementById('setup').hidden);
        await page.evaluate(() => window.ZedDebug.runToEnd());
        await waitFor(page, () => !document.getElementById('endcard').hidden, null, 30000);
        await sleep(500);
        const dd = await page.evaluate(() => {
          const rows = [...document.querySelectorAll('#ec-stats > div')].filter((x) => x.getClientRects().length || x.querySelector('dd').getClientRects().length);
          const ws = rows.map((x) => Math.floor(x.querySelector('dd').getBoundingClientRect().width));
          return { n: rows.length, min: ws.length ? Math.min(...ws) : 0, narrow: rows.filter((x, k) => ws[k] < 60).map((x, k) => x.querySelector('dt').textContent) };
        });
        if (dd.n < 6 || dd.min < 60) bad.push(`${w}: the end card's figures ${dd.n} rows, narrowest ${dd.min} px (${dd.narrow.slice(0, 2).join(' | ') || 'none'})`);
        seen.push(`end card at ${w}: figures at least ${dd.min} px`);
        // and the timeline's end labels at the run's end (day 730 here) stay off the day's rule: a label pulled back over
        // it read "ncubating (log)" (R-T step 9, round 4)
        const lb = await page.evaluate(() => {
          const rule = document.querySelector('#timeline-svg line.today-rule'), x = rule ? rule.getBoundingClientRect().left : NaN, out = [];
          for (const t of document.querySelectorAll('#timeline-svg text.log-label, #timeline-svg text.band-label')) {
            if (t.closest('[hidden]') || t.hasAttribute('hidden') || !t.getClientRects().length) continue;
            const r = t.getBoundingClientRect();
            if (r.width && r.left < x - 0.5 && r.right > x + 0.5) out.push(t.textContent);
          }
          return { rule: !!rule, out };
        });
        if (!lb.rule || lb.out.length) bad.push(`${w}: the timeline's labels across the day's rule: ${lb.rule ? lb.out.join(' | ') : 'no rule'}`);
      }
      if (w < 700 && !dark) {
        const ec = await page.evaluate(() => {
          const t = document.getElementById('ec-title'), x = document.getElementById('ec-close').getBoundingClientRect(), was = t.textContent, out = [];
          for (const k of ['contained', 'big', 'night']) {
            t.textContent = window.ZTerms.t('pathogen', 'ec.title.' + k, { day: 730 });
            const rg = document.createRange();
            rg.selectNodeContents(t);
            if ([...rg.getClientRects()].some((r) => r.width > 0 && r.left < x.right && r.right > x.left && r.top < x.bottom && r.bottom > x.top)) out.push(t.textContent);
          }
          t.textContent = was;
          return { shown: x.width > 0, out };
        });
        if (!ec.shown || ec.out.length) bad.push(`${w}: the end card's × ${ec.shown ? 'under ' + ec.out.join(' | ') : 'not shown'}`);
        if (w === 320) await shot(page, 'pathogen-endcard-320');
      }
      // The leaderboard's Holding out tab, whose pathogen values are longer ("100% uninfected", in fog "… not reported as
      // cases"), in the truth view and in fog: every value inside its row and no horizontal scroll (R-T round 5: the
      // values ran past the board, and at 390 px the page scrolled sideways)
      if (!(await page.evaluate(() => document.getElementById('setup').hidden))) {
        await page.keyboard.press('Escape');
        await waitFor(page, () => document.getElementById('setup').hidden);
      }
      const bd = await page.evaluate(async () => {
        const D = window.ZedDebug, out = [], b = document.getElementById('board'), was = D.fog.on;
        document.getElementById('board-tab-hold').click();
        for (const f of [false, true]) {
          D.setFog(f);
          await new Promise((r) => setTimeout(r, 250));
          const vals = [...b.querySelectorAll('#board-list .val')], row = (el) => el.closest('.board-row').getBoundingClientRect();
          const past = vals.filter((el) => el.scrollWidth > el.clientWidth + 1 || [...el.getClientRects()].some((r) => r.right > row(el).right + 0.5)).map((el) => el.textContent);
          // (the country names: on a phone the value goes under the name, so no name is cut short at 320 px)
          const names = [...b.querySelectorAll('#board-list .name')];
          out.push({ fog: f, rows: vals.length, past, sw: document.documentElement.scrollWidth, iw: window.innerWidth, first: vals[0] ? vals[0].textContent : '',
            nameW: names.length ? Math.floor(Math.min(...names.map((el) => el.clientWidth))) : 0, cut: names.filter((el) => el.scrollWidth > el.clientWidth + 1).map((el) => el.textContent) });
        }
        D.setFog(was);
        document.getElementById('board-tab-hit').click();
        return out;
      });
      for (const x of bd) if (!x.rows || x.past.length || x.sw > x.iw) bad.push(`${w}${dark ? ' dark' : ''}: Holding out${x.fog ? ' in fog' : ''}: ${x.rows} rows, past the row ${x.past.slice(0, 2).join(' | ') || 'none'}, page ${x.sw}/${x.iw}`);
      if (w < 700) for (const x of bd) if (x.nameW < 120 || x.cut.length) bad.push(`${w}${dark ? ' dark' : ''}: Holding out${x.fog ? ' in fog' : ''}: names ${x.nameW} px wide, cut short ${x.cut.slice(0, 2).join(' | ') || 'none'}`);
      if (w === 320 && !dark) seen.push(`names at 320: at least ${Math.min(...bd.map((x) => x.nameW))} px, none cut short`);
      if (w === 390 && !dark) seen.push(`Holding out at 390: "${bd[0].first}" / "${bd[1].first}"`);
      seen.push(`${w}${dark ? 'd' : ''} ${m.bg}`);
      errs += page._log.errors.length;
      if (page._log.errors.length) bad.push(`${w}: ${page._log.errors[0]}`);
      await page.close();
    }
  }
  check('[p11-layout] U11-11: a COVID-19-like run at 1,440, 1,024, 390 and 320 px, light and dark: no horizontal scroll, the stamp inside the window, the map tools\' "Find country" clear of the region chips from 1,366 to 1,920 px, and with the setup\'s disease block open (every setting shown) no horizontal scroll and nothing of it past the drawer; on a phone the end card\'s title clear of its ×; at every width the end card\'s figures readable (each at least 60 px wide) and the timeline\'s end labels off the day\'s rule; the leaderboard\'s Holding out values inside their rows, in the truth view and in fog, with no horizontal scroll, and on a phone its country names readable (each at least 120 px wide, none cut short); the tiles of a row set their figures on one line, in fog (where "Active cases (reported estimate)" wraps) and in the truth view (R-T round 3)',
    bad.length === 0 && errs === 0, bad.slice(0, 4).join('; ') || seen.join(', '));
}

// The package-11 checks, after the package-10 checks and before the fog checks (or alone with --pathogen-only).
async function p11Main(browser) {
  const each = async (name, fn) => {
    const ctx = await browser.createBrowserContext();
    try { await attempt(name, () => fn(ctx)); } finally { await ctx.close(); }
  };
  await each('[p11-mode] U11-1 the mode switch and the default state', p11ModeChecks);
  await each('[p11-setup] U11-2 the setup', p11SetupChecks);
  await each('[p11-run] U11-3 a COVID-19-like run', p11RunChecks);
  await each('[p11-fog] U11-4 fog on', p11FogChecks);
  await each('[p11-class] U11-5 classification', p11ClassChecks);
  await each('[p11-frame] U11-6 framing', p11FrameChecks);
  await each('[p11-end] U11-7 the end card and replays', p11EndChecks);
  await each('[p11-guide] U11-8 the guide', p11GuideChecks);
  await each('[p11-codes] U11-9 P codes', p11CodeChecks);
  await each('[p11-ex] U11-10 a COVID-19-like exercise', p11ExerciseChecks);
  await each('[p11-layout] U11-11 layout', p11LayoutChecks);
}

// ---------------------------------------------------------------- package 12 (plan §8: U12-1, U12-2, U12-3's static parts)
// Builder V's parts, after the package-11 checks and before the fog checks (or alone with --p12-only), each in a browser
// context of its own: the network of each output (U12-2; request interception itself runs on every page of every run,
// netGuard above), the offline file's boot from file:// with every network request aborted, its static notices and its
// damaged-file notice (U12-3's static parts), and U12-1's three English-identity runs (tools/en-identity.mjs's compare
// mode, run as a child process with its own browser while this one waits). The offline file is the one beside --url
// (zed-atlas-offline.html next to preview.html). Only the COVID-19-like preset is loaded here (K4); no screenshot is taken.
const P12_OFFLINE = 'zed-atlas-offline.html';
function p12Files() {
  if (!/^file:/i.test(opt.url)) return null;
  const preview = fileURLToPath(opt.url.replace(/[?#].*$/, ''));
  return { preview, offline: path.join(path.dirname(preview), P12_OFFLINE) };
}
// A page of the run's own (request interception from netGuard), with a CSP-violation log installed before any script, its
// http(s) requests recorded, and, unless `js` is false or `boot` is false, the page booted.
// (step 3: `init`, functions run before the page's own scripts, as evaluateOnNewDocument runs them)
async function p12Open(ctx, label, url, { js = true, boot = true, view = VIEW.desktop, init = [] } = {}) {
  const page = await ctx.newPage();
  for (const [fn, ...args] of init) await page.evaluateOnNewDocument(fn, ...args);
  const log = { errors: [], failed: [], http: [], console: [] };
  page.on('console', (m) => { log.console.push(m.text()); if (m.type() === 'error') log.errors.push(`console.error: ${m.text().slice(0, 160)}`); });
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${e.message.slice(0, 160)}`));
  page.on('request', (r) => { if (/^https?:/i.test(r.url())) log.http.push(r.url()); });
  page.on('requestfailed', (r) => log.failed.push(r.url().slice(0, 120)));
  await page.evaluateOnNewDocument(() => {
    window.__p12csp = [];
    document.addEventListener('securitypolicyviolation', (e) => window.__p12csp.push(`${e.violatedDirective} ${e.blockedURI || ''}`.trim()));
  });
  if (!js) await page.setJavaScriptEnabled(false);
  await page.setViewport(view);
  page._label = label;
  page._log = log;
  await page.goto(url, { waitUntil: 'load', timeout: 60000 });
  if (js && boot) await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
  return page;
}
const p12Csp = (page) => page.evaluate(() => (window.__p12csp || []).slice()).then((v) => v.concat(page._log.console.filter((t) => /Content Security Policy/i.test(t))));
const p12Refused = (from) => NET.refused.slice(from);

// U12-2 for the fragment: at top level and framed in a local sandboxed wrapper, the only external requests are the two
// pinned CDN scripts and Google Fonts.
async function p12FragmentNet(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-net] U12-2: the fragment\'s requests (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href;
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-net-'));
  try {
    const wrap = path.join(dir, 'framed.html');
    await writeFile(wrap, `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>framed</title></head><body style="margin:0"><iframe id="f" sandbox="allow-scripts" src="${url}" style="width:1400px;height:900px;border:0"></iframe></body></html>`);
    for (const [label, how] of [['at top level (preview.html)', 'top'], ['framed in a local <iframe sandbox="allow-scripts"> wrapper', 'framed']]) {
      const from = NET.refused.length;
      const page = await p12Open(ctx, `p12-net-${how}`, how === 'top' ? url : pathToFileURL(wrap).href, { boot: how === 'top' });
      let booted = true;
      if (how === 'framed') {
        const fr = await (await page.$('#f')).contentFrame();
        booted = await fr.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim && document.querySelectorAll('path.country').length === 176, { timeout: 30000 }).then(() => true, () => false);
      }
      await sleep(1500);   // the fonts' files
      const http = [...new Set(page._log.http.map((u) => u.replace(/\?.*$/, '?…')))];
      const outside = page._log.http.filter((u) => !NET_ALLOW.fragment.some((a) => (typeof a === 'string' ? u === a : a.test(u))));
      const cdn = NET_ALLOW.fragment.filter((a) => typeof a === 'string').every((a) => page._log.http.includes(a));
      const css2 = page._log.http.some((u) => /^https:\/\/fonts\.googleapis\.com\/css2\?/.test(u));
      const refused = p12Refused(from);
      check(`[p12-net] U12-2: the fragment ${label} requests only the two pinned CDN scripts and Google Fonts (fonts.googleapis.com/css2, fonts.gstatic.com)`,
        booted && cdn && css2 && outside.length === 0 && refused.length === 0 && page._log.errors.length === 0,
        `${http.length} external URLs: ${http.map((u) => u.replace(/^https:\/\//, '')).slice(0, 8).join(', ')}${outside.length ? '; OUTSIDE: ' + outside.slice(0, 3).join(', ') : ''}${refused.length ? '; refused: ' + refused.slice(0, 3).join(', ') : ''}${page._log.errors.length ? '; errors: ' + page._log.errors.slice(0, 2).join(' | ') : ''}`);
      await page.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// U12-3 (static parts) and U12-2 for the offline file: it boots from file:// with every network request aborted, and makes
// no request through a COVID-19-like run, help, the Table and the guide (opened and closed, never read).
async function p12OfflineBoot(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-offline] U12-3: the offline file (needs a file: --url)', false, opt.url); return; }
  const from = NET.refused.length;
  const page = await p12Open(ctx, 'p12-offline', pathToFileURL(f.offline).href);
  const st = await page.evaluate(() => {
    const disp = (id) => { const el = document.getElementById(id); return el ? getComputedStyle(el).display : 'absent'; };
    return { paths: document.querySelectorAll('path.country').length, ex: typeof window.ZExercise, terms: typeof window.ZTerms,
      zboot: window.ZBOOT ? `${window.ZBOOT.out} ${window.ZBOOT.ver} ${window.ZBOOT.prefix}` : 'none', cls: document.documentElement.className,
      legacy: disp('z-legacy'), damaged: disp('z-damaged'), noscript: disp('z-noscript'), src: document.querySelectorAll('[src], [srcset]').length,
      csp: !!document.querySelector('meta[http-equiv="Content-Security-Policy"]') };
  });
  const csp1 = await p12Csp(page);
  check('[p12-offline] U12-3: the offline file boots from file:// with every network request aborted: 176 country paths, ZExercise, ZTerms and ZBOOT (offline, 12, zed-offline-12.), its CSP meta; no request, no console or page error, no CSP violation; the static notices hidden; no element with src or srcset',
    st.paths === 176 && st.ex === 'object' && st.terms === 'object' && st.zboot === 'offline 12 zed-offline-12.' && st.csp && st.legacy === 'none' && st.damaged === 'none' &&
      st.noscript === 'absent' && st.src === 0 && page._log.http.length === 0 && p12Refused(from).length === 0 && page._log.errors.length === 0 && csp1.length === 0,
    `${JSON.stringify(st)}; ${page._log.http.length} requests; CSP violations ${csp1.length}${csp1.length ? ': ' + csp1.slice(0, 2).join(' | ') : ''}${page._log.errors.length ? '; errors: ' + page._log.errors.slice(0, 2).join(' | ') : ''}`);
  const steps = [];
  try {
    await p11Load(page, await p11Code(page, 'covid', '156', 1));
    steps.push('COVID-19-like code');
    await page.evaluate(() => window.ZedDebug.runTo(60));
    steps.push('day 60');
    for (const [btn, panel] of [['#btn-help', 'help'], ['#btn-guide', 'guide']]) {
      await page.click(btn);
      await waitFor(page, (id) => !document.getElementById(id).hidden, panel);
      await page.keyboard.press('Escape');
      await waitFor(page, (id) => document.getElementById(id).hidden, panel);
      steps.push(panel);
    }
    await page.click('#btn-table');
    await sleep(300);
    await page.click('#btn-table');
    steps.push('Table');
    await loadCode(page, 'Z2-GBR-6-I02130A2045102');
    await page.evaluate(() => window.ZedDebug.runTo(30));
    steps.push('a zombie code, day 30');
  } catch (e) {
    steps.push('threw: ' + (e && e.message ? e.message.split('\n')[0] : e));
  }
  await sleep(500);
  const csp2 = await p12Csp(page);
  check('[p12-net] U12-2: the offline file attempts no network request (every non-file:, data:, blob: request is aborted and counted) through a COVID-19-like run, help, the guide, the Table and a zombie run',
    steps.length === 6 && page._log.http.length === 0 && p12Refused(from).length === 0 && csp2.length === 0 && page._log.errors.length === 0,
    `${steps.join(', ')}; ${page._log.http.length} requests${page._log.http.length ? ': ' + page._log.http.slice(0, 3).join(', ') : ''}; CSP violations ${csp2.length}${page._log.errors.length ? '; errors: ' + page._log.errors.slice(0, 2).join(' | ') : ''}`);
  await page.close();
}

// U12-3 (static parts): JavaScript off shows the <noscript> notice and not #z-damaged; #z-damaged shows, with no script
// of the page needed, for a truncated copy and for copies with one altered script byte (in ZBOOT, which the CSP then
// blocks, so the CSS rule shows it; in the app, which the CSP blocks, so ZBOOT flags it at load), and not for the file.
// (Final review, MUST and SHOULD: a copy with one altered byte in each of the 10 scripts, so a blocked observer, strings,
// exercise module or scores script is caught too (ZBOOT checks each later script's global at load), and copies cut in the
// head before the notices and inside the notice, where ZBOOT writes the notice itself: each shows the notice's whole text.
// The scores script's byte is its first letter; nothing of any script is read or printed.)
async function p12OfflineNotices(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-offline] U12-3: the offline file\'s notices (needs a file: --url)', false, opt.url); return; }
  const off = pathToFileURL(f.offline).href;
  const ns = await p12Open(ctx, 'p12-noscript', off, { js: false });
  const n = await ns.evaluate(() => {
    const vis = (id) => { const el = document.getElementById(id); return !!el && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0; };
    return { noscript: vis('z-noscript'), damaged: vis('z-damaged'), legacy: vis('z-legacy'), text: (document.getElementById('z-noscript') || {}).textContent || '' };
  });
  check('[p12-offline] U12-3: with JavaScript off, the <noscript> notice shows and #z-damaged (and #z-legacy) does not',
    n.noscript && !n.damaged && !n.legacy && /^Zed Atlas needs JavaScript\./.test(n.text), JSON.stringify({ ...n, text: n.text.slice(0, 40) }));
  await ns.close();
  const html = await readFile(f.offline, 'utf8');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const zb = scripts[0], app = scripts[scripts.length - 1];
  const flipAt = (at) => { const c = html[at]; return html.slice(0, at) + (c === 'e' ? 'f' : 'e') + html.slice(at + 1); };
  const zbAt = zb.index + '<script>'.length + zb[1].indexOf('documentElement') + 3;
  let appAt = app.index + '<script>'.length + Math.floor(app[1].length / 2);
  while (!/[A-Za-z]/.test(html[appAt])) appAt++;
  const head = '<div id="z-damaged" class="z-notice" role="alert">';
  const copies = { real: html, truncated: html.slice(0, app.index + '<script>'.length + Math.floor(app[1].length / 2)), 'altered-zboot': flipAt(zbAt), 'altered-app': flipAt(appAt),
    'cut-at-100000': html.slice(0, 100000), 'cut-before-the-notices': html.slice(0, html.indexOf('<div id="z-legacy"')), 'cut-inside-the-notice': html.slice(0, html.indexOf(head) + head.length + 40) };
  // each later script, its first letter changed (1 d3, 2 topojson, 3 ZDATA, 4 the scores, 5 SIM, 6 OFFICIAL, 7 TERMS, 8 EXERCISE)
  const NAMES = ['zboot', 'd3', 'topojson', 'zdata', 'scores', 'sim', 'official', 'terms', 'exercise', 'app'];
  if (scripts.length !== NAMES.length) throw new Error(`the offline file has ${scripts.length} inline scripts, not ${NAMES.length}`);
  for (let k = 1; k < NAMES.length - 1; k++) {
    let at = scripts[k].index + '<script>'.length;
    while (!/[A-Za-z]/.test(html[at])) at++;
    copies['altered-' + NAMES[k]] = flipAt(at);
  }
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-dmg-'));
  const got = {};
  try {
    for (const [k, text] of Object.entries(copies)) {
      const file = path.join(dir, k === 'real' ? P12_OFFLINE : `zed-atlas-offline-${k}.html`);
      await writeFile(file, text);
      const p = await p12Open(ctx, `p12-damaged-${k}`, pathToFileURL(file).href, { boot: false });
      await sleep(400);
      const s = await p.evaluate((want) => { const z = document.getElementById('z-damaged'); return { shown: !!z && getComputedStyle(z).display !== 'none' && z.getClientRects().length > 0,
        whole: !!z && z.textContent === want, cls: document.documentElement.className, app: !!window.ZedDebug }; }, NOTICES.damaged);
      got[k] = { ...s, csp: (await p12Csp(p)).length, http: p._log.http.length };
      await p.close();
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  const bad = Object.keys(copies).filter((k) => k !== 'real' && (!got[k].shown || !got[k].whole || (/^altered-/.test(k) && got[k].csp === 0)));
  const ok = !got.real.shown && got.real.app && got.real.csp === 0 && !bad.length && !got.truncated.app && !/zboot/.test(got['altered-zboot'].cls) && !got['altered-app'].app &&
    Object.values(got).every((g) => g.http === 0);
  check('[p12-offline] U12-3: #z-damaged shows, its whole text, for truncated copies (cut in the app, in the head before the notices, inside the notice: ZBOOT writes it) and for a copy with one altered byte in each of the offline file\'s 10 scripts (in ZBOOT: no script of it runs, the CSS rule shows it; in any later script: the CSP blocks it, ZBOOT finds its global or the end marker missing at load and flags it), and not for the real file; none of them makes a request',
    ok, (bad.length ? 'NOT SHOWN WHOLE: ' + bad.join(', ') + '; ' : '') + Object.entries(got).map(([k, g]) => `${k}: ${g.shown ? 'shown' : 'hidden'}${g.shown && !g.whole ? ' (text cut)' : ''} (class "${g.cls}", app ${g.app ? 'ran' : 'did not run'}, ${g.csp} CSP violation${g.csp === 1 ? '' : 's'}, ${g.http} requests)`).join('; '));
}

// U12-1: the three English-identity runs against G0's baseline (test/fixtures/en-identity.json), each by
// tools/en-identity.mjs --compare in a child process (about 7 minutes each). The child intercepts every request of its own
// browser by the same rule (U12-2) and prints its count (parseNetLine): the check fails without that line or on any refused
// request, and the counts join this run's (netSummary). It also prints its CSP violations and its console and page errors
// outside the baseline (parseLogLine; review round 2): the check fails without that line or when either count is above
// zero ("Every check fails on page errors"), and the CSP count joins this run's.
async function p12Identity(run, file, label) {
  const t0 = Date.now();
  const r = await new Promise((resolve) => {
    const ch = spawn(process.execPath, [path.join(ROOT, 'tools', 'en-identity.mjs'), '--compare', run, '--page', file], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    ch.stdout.on('data', (d) => { out += d; });
    ch.stderr.on('data', (d) => { out += d; });
    const timer = setTimeout(() => ch.kill('SIGTERM'), 45 * 60000);
    ch.on('error', (e) => { clearTimeout(timer); resolve({ code: -1, out: String(e) }); });
    ch.on('close', (code) => { clearTimeout(timer); resolve({ code, out }); });
  });
  const sum = (r.out.match(/en-identity run \([abc]\): \d+ differences? outside the allow-list, \d+ allowed/) || [])[0];
  const diffs = r.out.split('\n').filter((l) => l.startsWith('DIFF ')).slice(0, 3).map((l) => l.slice(0, 160));
  const net = parseNetLine(r.out);
  if (net && net.run === run) {
    NET.pages += net.pages; NET.requests += net.requests; NET.external += net.external;
    const lines = r.out.split('\n').filter((l) => l.startsWith('DIFF request refused (U12-2): ')).map((l) => `U12-1 (${run}) ${l.slice('DIFF request refused (U12-2): '.length)}`);
    NET.refused.push(...lines);
    for (let k = lines.length; k < net.refused; k++) NET.refused.push(`U12-1 (${run}): a refused request`);
  }
  const netOk = !!net && net.run === run && net.pages > 0 && net.refused === 0;
  const lg = parseLogLine(r.out);
  if (lg && lg.run === run) NET.csp += lg.csp;
  const logOk = !!lg && lg.run === run && lg.csp === 0 && lg.errors === 0;
  // (step 3: the run-specific additions, G-top in runs (b) and (c), K20's in run (c); the run itself fails when one is due
  // and never seen)
  const adds = (r.out.match(/^en-identity run \([abc]\): run-specific additions: .*$/m) || [])[0];
  check(label, r.code === 0 && !!sum && /: 0 differences outside the allow-list/.test(sum) && netOk && logOk && !!adds,
    `${sum || `no summary (exit ${r.code}): ${r.out.trim().split('\n').slice(-2).join(' | ').slice(0, 200)}`}; ` +
    `${adds ? adds.replace(/^en-identity run \([abc]\): /, '') : 'NO run-specific additions line'}; ` +
    `${net ? `request interception on ${net.pages} pages, ${net.external} requests to the CDNs and Google Fonts, ${net.refused} refused` : 'NO request-interception line from the run'}; ` +
    `${lg ? `${lg.csp} CSP violation${lg.csp === 1 ? '' : 's'}, ${lg.errors} console or page error${lg.errors === 1 ? '' : 's'} outside the baseline` : 'NO error line from the run'}; ` +
    `${Math.round((Date.now() - t0) / 1000)} s${diffs.length ? '; ' + diffs.join(' | ') : ''}`);
}
async function p12IdentityRuns() {
  const f = p12Files();
  if (!f) { check('[p12-identity] U12-1 (needs a file: --url)', false, opt.url); return; }
  await p12Identity('a', f.preview, '[p12-identity] U12-1 (a): the fragment framed in a local <iframe sandbox="allow-scripts"> wrapper against baseline (a): no difference outside the allow-list');
  await p12Identity('b', f.preview, '[p12-identity] U12-1 (b): preview.html at top level against baseline (b): no difference outside the allow-list');
  await p12Identity('c', f.offline, '[p12-identity] U12-1 (c): the offline file at top level against baseline (b): no difference outside the allow-list');
}

// ---------------------------------------------------------------- package 12, step 3 (plan §8: U12-3's runtime parts, U12-9, U12-10)
// Builder O's parts, after V's, each in a browser context (or a browser) of its own: the offline file's runtime from
// file:// (its boot time, its storage keys, the report sheet's Saves, Copy and Print, the clipboard and download fallbacks,
// the scenario code's Copy fallback, a profile that blocks site data, and one JIT-less boot that calibrates K14's
// slow-engine notice), the same exercise records in both outputs (U12-9), and the slow-engine notice through its debug
// override (U12-10). Pathogen mode runs the COVID-19-like preset only (K4); no screenshot is taken. Downloads and the
// blocking profile live in temporary folders outside the repository, removed in finally, and the JIT-less and blocking
// browsers are closed in finally (each with this run's request interception, guardBrowser).
const P12_ZEX = { preset: 'lurker', pz: '356', seed: 3, home: '784', day: 98 };
const P12_PEX = { pz: '156', seed: 2, day: 50 };
const P12_TITLE = 'Offline record check';
// An exercise started as the planner's "Start this plan" does (ZedDebug.exercise.start), then week 1 begun: a Country
// cell (the United Arab Emirates, a Lurker from India) or, pathogen, an International cell (COVID-19-like from China).
async function p12ExStart(page, pg, title = P12_TITLE) {
  const r = await page.evaluate((pg, title, Z, P) => {
    const X = window.ZedDebug.exercise;
    if (pg) {
      const G = window.ZSim.PATHOGEN, base = Object.assign({}, G.DEFAULT_PARAMS, G.PRESETS.covid.params, { orders: G.ordersFor(G.PRESETS.covid.params).level }), params = {};
      for (const m of G.PARAM_META) params[m.key] = base[m.key];
      return X.start({ title, scenario: { pz: P.pz, seed: P.seed, params }, cell: { kind: 'international' }, start: { rule: 'chosen', day: P.day }, weeks: 2, injects: [] });
    }
    const S = window.ZSim, base = Object.assign({}, S.DEFAULT_PARAMS, S.PRESETS[Z.preset].params), params = {};
    for (const m of S.PARAM_META) params[m.key] = base[m.key];
    return X.start({ title, scenario: { pz: Z.pz, seed: Z.seed, params }, cell: { kind: 'country', home: Z.home }, start: { rule: 'chosen', day: Z.day }, weeks: 2,
      injects: [{ week: 1, kind: 'news', text: 'Hospitals report unusual admissions', truth: 'true' }] });
  }, !!pg, title, P12_ZEX, P12_PEX);
  if (!r || !r.ok) throw new Error('the exercise did not start: ' + JSON.stringify(r));
  await page.click('#ex-begin');
  if (!await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide', null, 30000)) throw new Error('week 1 did not begin');
}
// Two turns with the same acts and the same free text in any output: week 1 every due inject issued and one decision
// with its reason, week 2 no change with a reason; then the reveal and the report. (p12ExTurn: one of them, G3 review)
async function p12ExTwoTurns(page) {
  for (let week = 1; week <= 2; week++) await p12ExTurn(page, week);
  if ((await page.evaluate(() => window.ZedDebug.exercise.state.phase)) !== 'reveal') throw new Error('no reveal after two turns');
  await page.click('#ex-rv-aar');
  if (!await waitFor(page, () => { const a = window.ZedDebug.exercise.aar(); return !!a && a.base && !a.busy && window.ZedDebug.exercise.state.sheet === 'report'; }, null, 60000)) throw new Error('the report did not open');
}
async function p12ExTurn(page, week) {
  {
    if (await page.evaluate(() => { const b = document.getElementById('ex-issue-all'); return !!b && !b.disabled; })) await page.click('#ex-issue-all');
    const ok = await page.evaluate((week) => {
      const X = window.ZedDebug.exercise, kind = X.recordObj.plan.cell.kind;
      const d = week === 1 ? (kind === 'country' ? { role: 'border', kind: 'air', value: 'closed', reason: 'Precaution: the ministry asked for it' }
        : { role: 'emergencies', kind: 'none', reason: 'Watching the figures, as agreed' }) : { role: kind === 'country' ? 'health' : 'emergencies', kind: 'none', reason: 'No change this week' };
      const s = X.stage(d);
      if (!s || !s.ok) return 'stage: ' + JSON.stringify(s);
      const c = X.commit();
      return c && c.ok === false ? 'commit: ' + JSON.stringify(c) : '';
    }, week);
    if (ok) throw new Error(`week ${week}: ${ok}`);
    if (!await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'ready', null, 10000)) throw new Error(`week ${week}: not ready to play`);
    await page.evaluate(() => window.ZedDebug.exercise.play(1));
    if (!await waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000)) throw new Error(`week ${week}: the turn did not end`);
  }
}
// The exercise's record as text with its meta fixed (the time saved, the clock and the browser family are the session's
// own, never the output's), its hashes and the report's text: what U12-9 compares across outputs.
const p12Rec = (page) => page.evaluate(() => {
  const X = window.ZExercise, D = window.ZedDebug, w = D.world, raw = D.exercise.record();
  const Az = X.adapter(window.ZSim, window.ZOfficial), Ap = window.ZSim.PATHOGEN ? X.adapter(window.ZSim, window.ZOfficial, { mode: 'pathogen' }) : null;
  let A = Az, d = X.decode(raw, { adapter: Az, world: w });
  if (d.error && d.error.code === 'engine' && Ap) { A = Ap; d = X.decode(raw, { adapter: Ap, world: w }); }
  if (!d.record) return { error: JSON.stringify(d.error) };
  const r = d.record;
  r.meta = { saved: '2026-01-01T00:00:00.000Z', clock: 0, browser: 'blink' };
  const a = D.exercise.aar();
  return { text: X.encode(r, A.cadence), planHash: X.planHash(r), turnsHash: X.turnsHash(r), mode: A.mode, aar: a ? a.text : null,
    numbers: a ? (a.text.match(/\d[\d,.]*/g) || []).join(' ') : null, turns: r.session.turns.length };
});
// A record's text decoded, verified and replayed in this page, and its report rebuilt from the replay with this page's
// formatters (the page's own exercise is of the same mode): U12-9's "replays identically in the other output".
const p12Replay = (page, text) => page.evaluate((t) => {
  const X = window.ZExercise, D = window.ZedDebug, w = D.world;
  const Az = X.adapter(window.ZSim, window.ZOfficial), Ap = window.ZSim.PATHOGEN ? X.adapter(window.ZSim, window.ZOfficial, { mode: 'pathogen' }) : null;
  let A = Az, d = X.decode(t, { adapter: Az, world: w });
  if (d.error && d.error.code === 'engine' && Ap) { A = Ap; d = X.decode(t, { adapter: Ap, world: w }); }
  if (!d.record) return { error: JSON.stringify(d.error) };
  const rp = X.replay(A, w, d.record), base = X.replay(A, w, d.record, { skip: X.SKIP_BASELINE });
  return { verify: X.verify(A, w, d.record).ok, div: rp.divergence, aar: X.aarText(X.aar({ adapter: A, world: w, record: d.record, exercise: rp, baseline: base }), D.exercise.fmt()) };
}, text);
// The page's storage keys (names only).
const p12Keys = (page) => page.evaluate(() => { try { return Object.keys(window.localStorage).sort(); } catch (e) { return ['(storage throws)']; } });
// #ex-status's words a beat after it was written (exSay writes 80 ms after clearing).
const p12Said = (page) => page.evaluate(() => new Promise((ok) => setTimeout(() => ok(document.getElementById('ex-status').textContent), 300)));
// A clipboard for the page: 'missing' (no navigator.clipboard, as on a plain-http: intranet server), 'reject' (writeText
// refuses, as under DefaultClipboardSetting 2) or 'keep' (writeText keeps the text in window.__clip).
const p12Clip = (page, how) => page.evaluate((h) => {
  window.__clip = null;
  const c = h === 'missing' ? undefined : { writeText: (t) => { if (h === 'reject') return Promise.reject(new Error('blocked by policy')); window.__clip = t; return Promise.resolve(); } };
  Object.defineProperty(navigator, 'clipboard', { value: c, configurable: true });
}, how);
// Before the page's scripts: the time window.ZedDebug is set (the page is ready), against the navigation's start.
function p12BootClock() {
  let real;
  Object.defineProperty(window, 'ZedDebug', { configurable: true, enumerable: true, get() { return real; }, set(v) { real = v; window.__p12ready = performance.now(); } });
}
// Before the page's scripts: K14's debug override (true shows the notice, false holds it off).
function p12SlowOverride(v) { window.ZedSlowOverride = v; }
// Before the page's scripts: when #slow-note enters the page, the length of its words at that moment (announced only if
// they arrive after the region, plan K14).
function p12SlowWatch() {
  window.__p12slowAt = null;
  const mo = new MutationObserver(() => { const n = document.getElementById('slow-note'); if (n && window.__p12slowAt === null) { window.__p12slowAt = n.querySelector('p').textContent.length; mo.disconnect(); } });
  document.addEventListener('DOMContentLoaded', () => mo.observe(document.body, { childList: true, subtree: true }));
}
const p12Median = (a) => { const s = a.slice().sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
// A browser of its own (U12-3 (d) and (e)): this run's request interception on its pages; closed by the caller.
async function p12Browser(args = [], userDataDir) {
  const b = await puppeteer.launch({ executablePath: opt.chrome, headless: opt.headless, userDataDir, args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars', ...args] });
  guardBrowser(b);
  // (the default context's pages too: a profile's own settings, such as blocked site data, hold there)
  const dc = b.defaultBrowserContext(), np = dc.newPage.bind(dc);
  dc.newPage = async (...a) => { const p = await np(...a); await netGuard(p); return p; };
  return b;
}

// U12-3's runtime parts in the offline file from file://: its boot time (median of 3, §6's budget), K14's reference timing,
// its storage keys, the scenario code's Copy and its fallbacks, the report sheet's Print, Copy (and its fallbacks), Save
// (both files, through CDP's download events) and Save with downloads denied (K20's hint, shown and said).
async function p12OfflineRuntime(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-offline] U12-3: the offline file\'s runtime (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.offline).href;
  // boot: three fresh pages, the time to window.ZedDebug; K14's measurement on each
  const boots = [], slows = [];
  for (let k = 0; k < 3; k++) {
    const p = await p12Open(ctx, `p12-boot-${k + 1}`, url, { init: [[p12BootClock]] });
    const b = await p.evaluate(() => ({ ready: window.__p12ready, slow: window.ZedDebug.slow, note: !!document.getElementById('slow-note') }));
    boots.push(Math.round(b.ready));
    slows.push(b.slow);
    if (p._log.errors.length) boots.push(Infinity);
    await p.close();
  }
  const med = p12Median(boots.slice(0, 3));
  check('[p12-offline] U12-3: the offline file is ready from file:// within 500 ms (median of 3, plan §6), and K14\'s probe finds this machine\'s engine fast (no notice)',
    med <= 500 && boots.length === 3 && slows.every((s) => s && s.slow === false && s.forced === null && !s.shown && s.ms > 0 && s.ms < s.threshold),
    `ready at ${boots.join(', ')} ms (median ${med}); K14: createWorld ${slows.map((s) => (s ? s.ms : 'none')).join(', ')} ms against ${slows[0] ? slows[0].threshold : '?'} ms`);
  // the run: storage keys, the scenario code's Copy, an exercise and its report sheet
  const page = await p12Open(ctx, 'p12-runtime', url);
  const bad = [];
  let note = '';
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-dl-'));
  // (the browser's own session: Browser.* download events are the browser target's)
  const cdp = await page.browser().target().createCDPSession();
  try {
    // storage: a theme, a speed, the demo banner dismissed, fog on and off
    await page.evaluate(() => window.ZedDebug.pause());
    await page.click('#btn-theme');
    await page.click('#speed [data-speed="3"]');
    if (await isVisible('#demo-dismiss')(page)) await page.click('#demo-dismiss');
    await page.evaluate(() => { window.ZedDebug.setFog(true); window.ZedDebug.setFog(false); });
    // the scenario code's Copy (setup): a kept write, then the two fallbacks (its outcome through #code-status is E10's, step 4)
    await page.click('#btn-setup');
    await waitFor(page, () => !document.getElementById('setup').hidden);
    for (const how of ['keep', 'missing', 'reject']) {
      await p12Clip(page, how);
      await page.click('#code-copy');
      await sleep(250);
      const c = await page.evaluate(() => { const i = document.getElementById('code-input'), b = document.getElementById('code-copy');
        return { label: b.textContent, clip: window.__clip, code: i.value, sel: document.activeElement === i && i.selectionStart === 0 && i.selectionEnd === i.value.length && i.value.length > 0,
          said: document.getElementById('code-status').textContent }; });
      // (step 4, E10: the outcome is also said in the row's visible status line, #code-status)
      const ok = how === 'keep' ? c.label === 'Copied' && c.clip === c.code && c.code.length > 0 && c.said === 'Copied.'
        : c.label === 'Selected' && c.sel && c.clip === null && c.said === 'Selected: press Ctrl+C or \u2318C';
      if (!ok) bad.push(`scenario code Copy (${how}): ${JSON.stringify({ label: c.label, sel: c.sel, kept: c.clip === c.code })}`);
      await sleep(1700);   // the label flashes back (flashButton, 1.6 s)
    }
    await page.click('#setup-close');
    // an exercise to its report (zombie mode)
    await p12ExStart(page, false);
    await p12ExTwoTurns(page);
    const ph = await page.evaluate(() => window.ZExercise.planHash(window.ZedDebug.exercise.recordObj));
    // Print: in the report sheet only, at top level; its press prints (window.print, counted)
    const pr = await page.evaluate(() => { const b = document.getElementById('ex-aar-print'); return { shown: !!b && !b.closest('[hidden]') && b.getClientRects().length > 0, label: b ? b.textContent : '' }; });
    await page.evaluate(() => { window.__printed = 0; window.print = () => { window.__printed++; }; });
    await page.click('#ex-aar-print');
    const printed = await page.evaluate(() => window.__printed);
    const other = [];
    for (const m of ['brief', 'record']) {
      await page.evaluate((x) => window.ZedDebug.exercise.sheet(x), m);
      await sleep(150);
      if (await page.evaluate(() => !!document.getElementById('ex-aar-print'))) other.push(m);
    }
    await page.evaluate(() => window.ZedDebug.exercise.sheet('report'));
    await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'report' && !!document.getElementById('ex-aar-print'));
    if (!pr.shown || pr.label !== 'Print / Save as PDF' || printed !== 1 || other.length) bad.push(`Print: ${JSON.stringify({ ...pr, printed, alsoOn: other })}`);
    // Copy: kept, then with no clipboard and with writeText refused: the text box shown and selected, and said
    const selected = await page.evaluate(() => window.ZExercise.t('status.selected'));
    for (const how of ['keep', 'missing', 'reject']) {
      for (const id of ['ex-aar-copy', 'ex-aar-rec']) {
        await page.evaluate(() => { const ta = document.getElementById('ex-aar-rt'); if (ta) ta.hidden = true; });
        await p12Clip(page, how);
        await page.click('#' + id);
        const said = await p12Said(page);
        const c = await page.evaluate(() => { const ta = document.getElementById('ex-aar-rt'); return { shown: !ta.hidden, focus: document.activeElement === ta, all: ta.value.length > 0 && ta.selectionEnd - ta.selectionStart === ta.value.length, head: ta.value.slice(0, 20), clip: (window.__clip || '').slice(0, 20) }; });
        const want = id === 'ex-aar-copy' ? 'After-action report:' : 'ZED-EXERCISE 1\nZed A';
        const ok = how === 'keep' ? c.clip === want && said === 'Copied.' : c.shown && c.focus && c.all && c.head === want && said === selected && c.clip === '';
        if (!ok) bad.push(`Copy ${id} (${how}): ${JSON.stringify({ ...c, said })}`);
      }
    }
    // Save with downloads denied (DownloadRestrictions): no file; K20's hint shown and said
    const hint = await page.evaluate(() => window.ZExercise.t('out.saveHint'));
    const events = [];
    cdp.on('Browser.downloadWillBegin', (e) => events.push({ file: e.suggestedFilename, guid: e.guid, state: 'begin' }));
    cdp.on('Browser.downloadProgress', (e) => { if (e.state !== 'inProgress') events.push({ guid: e.guid, state: e.state }); });
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId: ctx.id, eventsEnabled: true });
    const before = await page.evaluate(() => { const h = document.getElementById('ex-save-hint'); return { exists: !!h, hidden: !h || h.hidden }; });
    await page.click('#ex-aar-save');
    const saidDenied = await p12Said(page);
    await sleep(500);
    const denied = await page.evaluate(() => { const h = document.getElementById('ex-save-hint'); return { shown: !!h && !h.hidden && h.getClientRects().length > 0, text: h ? h.textContent : '' }; });
    const deniedFiles = (await readdir(dir)).length;
    if (!before.exists || !before.hidden || !denied.shown || denied.text !== hint || saidDenied !== hint || deniedFiles) bad.push(`Save, downloads denied: ${JSON.stringify({ before, denied: denied.shown, text: denied.text === hint, said: saidDenied === hint, files: deniedFiles })}`);
    // Save with downloads allowed: both files complete, named by the plan's hash
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: ctx.id, eventsEnabled: true });
    const from = events.length;
    await page.click('#ex-aar-save');
    await page.click('#ex-aar-saverec');
    const files = [`zed-atlas-report-${ph}.html`, `zed-atlas-record-${ph}.txt`];
    let got = [];
    for (let k = 0; k < 50; k++) { got = await readdir(dir); if (files.every((x) => got.includes(x)) && events.slice(from).filter((e) => e.state === 'completed').length >= 2) break; await sleep(200); }
    const ev = events.slice(from), begun = ev.filter((e) => e.state === 'begin').map((e) => e.file).sort(), done = ev.filter((e) => e.state === 'completed').length;
    const saidSaved = await p12Said(page);
    const html = await readFile(path.join(dir, files[0]), 'utf8').catch(() => '');
    const rec = await readFile(path.join(dir, files[1]), 'utf8').catch(() => '');
    if (!files.every((x) => got.includes(x)) || done < 2 || JSON.stringify(begun) !== JSON.stringify(files.slice().sort()) || saidSaved !== hint ||
      !html.includes('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'">') || !rec.startsWith('ZED-EXERCISE 1\n'))
      bad.push(`Save: ${JSON.stringify({ got, begun, completed: done, said: saidSaved === hint, csp: html.includes('Content-Security-Policy'), record: rec.slice(0, 12) })}`);
    // the storage keys: every one under the offline prefix
    const keys = await p12Keys(page);
    const want = ['theme', 'speed', 'demoDismissed', 'fog', 'exercise'].map((k) => 'zed-offline-12.' + k);
    if (!keys.length || keys.some((k) => !k.startsWith('zed-offline-12.')) || want.some((k) => !keys.includes(k))) bad.push(`storage keys: ${keys.join(', ')}`);
    const src = await page.evaluate(() => document.querySelectorAll('[src], [srcset]').length);
    if (src) bad.push(`${src} elements with src or srcset`);
    note = `boot ok; scenario code Copy kept, then selected (no clipboard, refused); Print in the report sheet only; Copy kept, then selected and said (no clipboard, refused); ` +
      `Save denied: hint shown and said, no file; Save allowed: ${begun.join(' and ')} (${done} completed); keys ${keys.join(', ')}`;
  } catch (e) {
    bad.push('threw: ' + (e && e.message ? e.message.split('\n')[0] : e));
  } finally {
    const csp = await p12Csp(page).catch(() => ['(unread)']);
    if (csp.length) bad.push(`CSP violations: ${csp.slice(0, 2).join(' | ')}`);
    if (page._log.errors.length) bad.push('errors' + errNote(page));
    if (page._log.http.length) bad.push(`requests: ${page._log.http.slice(0, 2).join(', ')}`);
    await cdp.detach().catch(() => {});
    await page.close();
    await rm(dir, { recursive: true, force: true });
  }
  check('[p12-offline] U12-3: in the offline file from file://, the report sheet\'s Print shows there only and prints; Copy works and, with no clipboard or a refused write, selects its text and says "Selected: press Ctrl+C or ⌘C"; the scenario code\'s Copy selects its code the same way; Save with downloads denied shows and says K20\'s hint; Save writes zed-atlas-report-<planHash>.html (with its CSP) and zed-atlas-record-<planHash>.txt (CDP download events); every storage key is zed-offline-12.*',
    bad.length === 0, bad.slice(0, 4).join('; ') || note);
}

// U12-3 (d): a temporary profile that blocks site data (so localStorage throws): the offline file boots, an exercise runs
// and the desk says the browser blocks saving (desk.storageBlocked). (e): one boot with --js-flags=--jitless, whose K14
// timing is compared with the reference boot's and shows the slow-engine notice. Each in a browser of its own.
async function p12OfflineHostile() {
  const f = p12Files();
  if (!f) { check('[p12-offline] U12-3: blocked storage and a JIT-less engine (need a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.offline).href;
  // (d) blocked site data
  const prof = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-noprofile-'));
  let b = null;
  const bad = [];
  let note = '';
  try {
    await mkdir(path.join(prof, 'Default'), { recursive: true });
    await writeFile(path.join(prof, 'Default', 'Preferences'), JSON.stringify({ profile: { default_content_setting_values: { cookies: 2 } } }));
    b = await p12Browser([], prof);
    const ctx = b.defaultBrowserContext();
    const page = await p12Open(ctx, 'p12-blocked-storage', url);
    try {
      const throws = await page.evaluate(() => { try { window.localStorage.getItem('x'); return false; } catch (e) { return true; } });
      await page.evaluate(() => window.ZedDebug.pause());
      await p12ExStart(page, false);
      await page.evaluate(() => { const X = window.ZedDebug.exercise; X.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }); X.commit(); X.play(1); });
      await waitFor(page, () => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000);
      const st = await page.evaluate(() => ({ store: window.ZedDebug.exercise.state.store, desk: (document.getElementById('ex-desk-saved') || {}).textContent || '', want: window.ZExercise.t('desk.storageBlocked'),
        week: window.ZedDebug.exercise.state.week }));
      if (!throws || st.store !== false || st.desk !== st.want || st.week !== 2) bad.push(`blocked storage: ${JSON.stringify({ throws, store: st.store, desk: st.desk === st.want, week: st.week })}`);
      if (page._log.errors.length) bad.push('errors' + errNote(page));
      note = `(d) localStorage throws; an exercise ran to week ${st.week}; the desk says "${st.desk}"`;
    } finally { await page.close(); }
  } catch (e) {
    bad.push('(d) threw: ' + (e && e.message ? e.message.split('\n')[0] : e));
  } finally {
    if (b) await b.close();
    await rm(prof, { recursive: true, force: true });
  }
  check('[p12-offline] U12-3 (d): in a profile that blocks site data (localStorage throws), the offline file boots, an exercise runs and the desk says the browser blocks saving', bad.length === 0, bad.slice(0, 3).join('; ') || note);
  // (e) a JIT-less engine, against the reference boot of this machine
  const bad2 = [];
  let note2 = '';
  let jb = null;
  try {
    // the reference: a normal boot in this run's own browser is p12OfflineRuntime's; here, two more for the comparison
    const ref = [];
    const rb = await p12Browser();
    try {
      for (let k = 0; k < 2; k++) {
        const p = await p12Open(rb.defaultBrowserContext(), `p12-reference-${k + 1}`, url);
        ref.push(await p.evaluate(() => window.ZedDebug.slow));
        await p.close();
      }
    } finally { await rb.close(); }
    jb = await p12Browser(['--js-flags=--jitless']);
    const t0 = Date.now();
    const p = await p12Open(jb.defaultBrowserContext(), 'p12-jitless', url, { init: [[p12SlowWatch]] });
    await sleep(300);
    const s = await p.evaluate(() => { const n = document.getElementById('slow-note'), b = document.getElementById('slow-dismiss');
      return { slow: window.ZedDebug.slow, shown: !!n && n.getClientRects().length > 0, role: n ? n.getAttribute('role') : null, text: n ? n.querySelector('p').textContent : '',
        want: window.ZExercise.t('slow.text', null, 'en', window.ZedDebug.mode), btn: b ? b.textContent : '', at: window.__p12slowAt }; });
    const wall = Date.now() - t0;
    if (!s.slow || !s.slow.slow || s.slow.forced !== null || !s.shown || s.role !== 'status' || s.text !== s.want || s.btn !== 'Dismiss notice' || s.at !== 0) bad2.push(`JIT-less: ${JSON.stringify({ ...s, text: s.text === s.want })}`);
    if (ref.some((r) => !r || r.slow) || !(s.slow && ref.every((r) => r.ms < s.slow.threshold && s.slow.ms > s.slow.threshold))) bad2.push(`calibration: reference ${ref.map((r) => r && r.ms).join(', ')} ms, JIT-less ${s.slow && s.slow.ms} ms, threshold ${s.slow && s.slow.threshold} ms`);
    if (p._log.errors.length) bad2.push('errors' + errNote(p));
    note2 = `createWorld at boot: reference ${ref.map((r) => r && r.ms).join(' and ')} ms, JIT-less ${s.slow && s.slow.ms} ms (×${s.slow && ref[0] ? (s.slow.ms / ref[0].ms).toFixed(1) : '?'}), threshold ${s.slow && s.slow.threshold} ms; the notice shown (role status, its words after the region), the page ready in ${wall} ms`;
    await p.close();
  } catch (e) {
    bad2.push('(e) threw: ' + (e && e.message ? e.message.split('\n')[0] : e));
  } finally {
    if (jb) await jb.close();
  }
  check('[p12-offline] U12-3 (e): one boot under --js-flags=--jitless shows the slow-engine notice; its K14 timing sits above the threshold and this machine\'s reference boots below it', bad2.length === 0, bad2.slice(0, 3).join('; ') || note2);
}

// U12-9: records across outputs. In one browser context (so the two outputs share file://'s one store, as two local files
// of one profile do), a 2-turn zombie exercise and a 2-turn COVID-19-like exercise with the same acts and free text in
// preview.html and in the offline file: identical record text (meta fixed), planHash, turnsHash and report; each record
// verifies and replays in the other output to the same report; the offline file does not offer the fragment's saved
// exercise, and each output resumes its own from its own key (zed.exercise, zed-offline-12.exercise); the saved report
// carries its CSP, and opened from file:// it raises no CSP violation, makes no request and runs no script.
async function p12Records(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-records] U12-9 (needs a file: --url)', false, opt.url); return; }
  const bad = [];
  const notes = [];
  const pv = await p12Open(ctx, 'p12-records-preview', pathToFileURL(f.preview).href);
  const off = await p12Open(ctx, 'p12-records-offline', pathToFileURL(f.offline).href);
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-rec-'));
  try {
    // (two pages of one context: the one acted on is brought to the front first, since a page in the background may be
    // frozen and never answer)
    const front = (p) => p.bringToFront();
    for (const p of [pv, off]) await p.evaluate(() => window.ZedDebug.pause());
    for (const pg of [false, true]) {
      const label = pg ? 'COVID-19-like' : 'zombie';
      await front(pv);
      await p12ExStart(pv, pg);
      await p12ExTwoTurns(pv);
      const a = await p12Rec(pv);
      await front(off);
      if (!pg) {
        // the offline file, reloaded with the fragment's exercise saved: no offer (its own key is empty)
        await off.reload({ waitUntil: 'load' });
        await off.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
        await off.evaluate(() => window.ZedDebug.pause());
        const iso = await off.evaluate(() => ({ offer: !document.getElementById('ex-resume').hidden, keys: Object.keys(localStorage).sort() }));
        if (iso.offer || !iso.keys.includes('zed.exercise') || iso.keys.includes('zed-offline-12.exercise')) bad.push(`isolation: ${JSON.stringify(iso)}`);
      }
      await p12ExStart(off, pg);
      await p12ExTwoTurns(off);
      const b = await p12Rec(off);
      if (a.error || b.error) { bad.push(`${label}: ${a.error || b.error}`); continue; }
      const same = !!a.aar && a.text === b.text && a.planHash === b.planHash && a.turnsHash === b.turnsHash && a.aar === b.aar && a.numbers === b.numbers && a.mode === (pg ? 'pathogen' : 'zombie') && a.turns === 2;
      if (!same) bad.push(`${label}: ${JSON.stringify({ text: a.text === b.text, plan: a.planHash === b.planHash, turns: a.turnsHash === b.turnsHash, report: a.aar === b.aar, mode: a.mode, n: a.turns })}`);
      const rb = await p12Replay(off, a.text);
      await front(pv);
      const ra = await p12Replay(pv, b.text);
      for (const [where, r, want] of [['the fragment\'s record in the offline file', rb, a.aar], ['the offline file\'s record in the fragment', ra, b.aar]]) {
        if (r.error || !r.verify || r.div || r.aar !== want) bad.push(`${label}, ${where}: ${JSON.stringify({ error: r.error, verify: r.verify, div: r.div, report: r.aar === want })}`);
      }
      notes.push(`${label}: planHash ${a.planHash}, turnsHash ${a.turnsHash}, ${a.text.length} bytes, identical; cross-replayed`);
      // resume: each output offers and resumes its own saved exercise
      for (const [p, key] of [[pv, 'zed.exercise'], [off, 'zed-offline-12.exercise']]) {
        await front(p);
        await p.reload({ waitUntil: 'load' });
        await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
        await p.evaluate(() => window.ZedDebug.pause());
        const offer = await p.evaluate((k) => ({ shown: !document.getElementById('ex-resume').hidden, has: !!localStorage.getItem(k) }), key);
        if (offer.shown) { await p.click('#ex-resume-go'); await waitFor(p, () => window.ZedDebug.exercise.state.lock, null, 30000); }
        const after = await p.evaluate(() => ({ lock: window.ZedDebug.exercise.state.lock, phase: window.ZedDebug.exercise.state.phase }));
        const r = await p12Rec(p);
        if (!offer.shown || !offer.has || !after.lock || r.text !== a.text) bad.push(`${label}, resume in ${p._label}: ${JSON.stringify({ ...offer, ...after, same: r.text === a.text })}`);
      }
      // the saved report (the offline file's Save): its policy, and opened from file:// with no violation, request or script
      if (pg) {
        const cdp = await off.browser().target().createCDPSession();
        try {
          await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: ctx.id });
          if (await off.evaluate(() => window.ZedDebug.exercise.state.sheet !== 'report')) await off.evaluate(() => window.ZedDebug.exercise.sheet('report'));
          await waitFor(off, () => { const a = window.ZedDebug.exercise.aar(); return !!a && a.base && !a.busy && !!document.getElementById('ex-aar-save'); }, null, 60000);
          await off.click('#ex-aar-save');
          let got = [];
          for (let k = 0; k < 50 && !got.some((x) => /^zed-atlas-report-[0-9a-f]+\.html$/.test(x)); k++) { got = await readdir(dir); await sleep(200); }
          const name = got.find((x) => /^zed-atlas-report-[0-9a-f]+\.html$/.test(x));
          const html = name ? await readFile(path.join(dir, name), 'utf8') : '';
          const rp = await p12Open(ctx, 'p12-saved-report', pathToFileURL(path.join(dir, name || 'missing.html')).href, { boot: false });
          await sleep(300);
          const v = await rp.evaluate(() => ({ scripts: document.scripts.length, meta: (document.querySelector('meta[http-equiv="Content-Security-Policy"]') || {}).content || '', lang: document.documentElement.lang, aar: !!document.querySelector('article.ex-aar') }));
          const csp = await p12Csp(rp);
          if (!name || !html.includes('<meta http-equiv="Content-Security-Policy"') || v.meta !== "default-src 'none'; style-src 'unsafe-inline'" || v.scripts || v.lang !== 'en' || !v.aar || csp.length || rp._log.http.length || rp._log.errors.length)
            bad.push(`saved report: ${JSON.stringify({ name, ...v, csp: csp.length, requests: rp._log.http.length, errors: rp._log.errors.length })}`);
          else notes.push(`the saved report ${name}: its CSP meta; opened from file:// with 0 CSP violations, 0 requests, no script`);
          await rp.close();
        } finally { await cdp.detach().catch(() => {}); }
      }
      // leave both exercises before the next mode (each output drops its own key only)
      for (const p of [pv, off]) { await front(p); await p.evaluate(() => { window.ZedDebug.exercise.leave(); window.ZedDebug.pause(); }); }
      const keys = await p12Keys(pv);
      if (keys.includes('zed.exercise') || keys.includes('zed-offline-12.exercise')) bad.push(`${label}: after Leave the saved exercises remain: ${keys.join(', ')}`);
    }
  } catch (e) {
    bad.push('threw: ' + (e && e.message ? e.message.split('\n')[0] : e));
  } finally {
    for (const p of [pv, off]) {
      const csp = await p12Csp(p).catch(() => ['(unread)']);
      if (csp.length) bad.push(`${p._label}: CSP violations: ${csp.slice(0, 2).join(' | ')}`);
      if (p._log.errors.length) bad.push(p._label + ': errors' + errNote(p));
      await p.close();
    }
    await rm(dir, { recursive: true, force: true });
  }
  check('[p12-records] U12-9: a 2-turn zombie and a 2-turn COVID-19-like exercise with the same acts and free text give the same record text, planHash, turnsHash and report in preview.html and in the offline file; each record replays identically in the other output; each output resumes only its own saved exercise (zed.exercise, zed-offline-12.exercise); the saved report carries its CSP and, opened from file://, raises no violation',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
}

// U12-10: the slow-engine notice through its debug override (window.ZedSlowOverride, set before the page's scripts): in
// the offline file a role=status panel whose words arrive after the region, with a named dismiss button that removes it
// and leaves the focus on Play; the fragment, with the same override, has no probe and no notice; the offline file with
// the override off shows none.
async function p12SlowNotice(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-slow] U12-10 (needs a file: --url)', false, opt.url); return; }
  const bad = [];
  const off = await p12Open(ctx, 'p12-slow-offline', pathToFileURL(f.offline).href, { init: [[p12SlowOverride, true], [p12SlowWatch]] });
  let note = '';
  try {
    await sleep(300);
    const s = await off.evaluate(() => {
      const n = document.getElementById('slow-note'), b = document.getElementById('slow-dismiss'), rail = document.getElementById('rail');
      return { slow: window.ZedDebug.slow, shown: !!n && !n.closest('[hidden]') && n.getClientRects().length > 0, first: !!n && rail.firstElementChild === n, role: n ? n.getAttribute('role') : null,
        text: n ? n.querySelector('p').textContent : '', want: window.ZExercise.t('slow.text', null, 'en', window.ZedDebug.mode), name: b ? (b.getAttribute('aria-label') || b.textContent) : '', type: b ? b.type : '', at: window.__p12slowAt };
    });
    if (!s.slow || s.slow.forced !== true || !s.slow.slow || !s.shown || !s.first || s.role !== 'status' || s.text !== s.want || s.name !== 'Dismiss notice' || s.type !== 'button' || s.at !== 0)
      bad.push(`offline, override on: ${JSON.stringify({ ...s, text: s.text === s.want, slow: s.slow })}`);
    await off.focus('#slow-dismiss');
    await off.keyboard.press('Enter');
    await sleep(150);
    const gone = await off.evaluate(() => ({ gone: !document.getElementById('slow-note'), focus: document.activeElement ? document.activeElement.id : '' }));
    if (!gone.gone || gone.focus !== 'btn-play') bad.push(`dismissed: ${JSON.stringify(gone)}`);
    if (off._log.errors.length) bad.push('errors' + errNote(off));
    note = `offline: shown first in the rail (role status, "${s.name}"), its words after the region, dismissed by keyboard with the focus on Play; createWorld ${s.slow && s.slow.ms} ms (forced)`;
  } finally { await off.close(); }
  const pv = await p12Open(ctx, 'p12-slow-fragment', pathToFileURL(f.preview).href, { init: [[p12SlowOverride, true]] });
  try {
    await sleep(300);
    const s = await pv.evaluate(() => ({ slow: window.ZedDebug.slow, note: !!document.getElementById('slow-note'), out: window.ZedDebug.output.out }));
    if (s.slow !== null || s.note || s.out !== 'fragment') bad.push(`fragment: ${JSON.stringify(s)}`);
    if (pv._log.errors.length) bad.push('fragment: errors' + errNote(pv));
  } finally { await pv.close(); }
  // pathogen mode on screen at boot (a COVID-19-like code in the hash): the notice in disease mode's words ("Replays")
  const code = await (async () => { const q = await p12Open(ctx, 'p12-slow-code', pathToFileURL(f.offline).href); try { return await p11Code(q, 'covid', '156', 1); } finally { await q.close(); } })();
  const pgp = await p12Open(ctx, 'p12-slow-pathogen', pathToFileURL(f.offline).href + '#' + code, { init: [[p12SlowOverride, true]] });
  try {
    await sleep(300);
    const s = await pgp.evaluate(() => ({ mode: window.ZedDebug.mode, text: (document.querySelector('#slow-note p') || {}).textContent || '', want: window.ZExercise.t('slow.text', null, 'en', 'pathogen') }));
    if (s.mode !== 'pathogen' || s.text !== s.want || /futures/i.test(s.text) || !/^Scripts are running slowly/.test(s.text)) bad.push(`pathogen mode: ${JSON.stringify(s)}`);
    if (pgp._log.errors.length) bad.push('pathogen mode: errors' + errNote(pgp));
  } finally { await pgp.close(); }
  const quiet = await p12Open(ctx, 'p12-slow-off', pathToFileURL(f.offline).href, { init: [[p12SlowOverride, false]] });
  try {
    await sleep(300);
    const s = await quiet.evaluate(() => ({ slow: window.ZedDebug.slow, note: !!document.getElementById('slow-note') }));
    if (!s.slow || s.slow.forced !== false || s.slow.slow || s.note) bad.push(`offline, override off: ${JSON.stringify(s)}`);
  } finally { await quiet.close(); }
  check('[p12-slow] U12-10: the slow-engine notice through its debug override: in the offline file a role=status panel with a named dismiss button ("Dismiss notice") that removes it, focus to Play, in the words of the mode on screen; the fragment, overridden alike, has no probe and no notice; the override off shows none',
    bad.length === 0, bad.slice(0, 3).join('; ') || note + '; in disease mode in its words (Replays); the fragment: no probe, no notice; override off: none');
}

// K4's screenshot guard (plan section 4.6, K4 (a); review G2 round 1, finding 2): tools/en-identity.mjs's k4Guard, which every
// screenshot of package 12 goes through (shot() above, R-P's presentation shots, K3's font comparison, scratch scripts), in
// the two states where the held-out preset surfaces render without being run: the setup's pathogen block (every preset's
// label and blurb, the selected preset's sources and totals) and a COVID-19-like run's guide (#g-strains, and #g-real), in
// the offline file at 1,440 and 390 px and in the fragment at 1,440. In each: before any hiding something held-out shows (the
// state is the one K4 is about); the hiding builder O's first step-3 screenshots used (#g-real, .about-note and the text
// nodes matching /sars|mpox|held/i, made reversible here) leaves surfaces showing, which the guard's getComputedStyle check
// reports (the negative control: the finding's case); the guard hides every one; k4Unhide restores the page; and a
// full-page shot of the open guide is refused. Counts only, never text; #g-real's text is never walked; no screenshot is
// saved and no SARS-like or mpox-like world is run (only a COVID-19-like code is loaded).
const P12_OLD_HIDE = `(function () {
  const st = document.createElement('style'); st.id = 'p12-oldhide';
  st.textContent = '#g-real{display:none!important}.about-note{visibility:hidden!important}[data-p12-old]{visibility:hidden!important}';
  document.head.appendChild(st);
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t = tw.nextNode(); t; t = tw.nextNode()) if (t.parentElement && !t.parentElement.closest('#g-real') && /sars|mpox|held/i.test(t.textContent)) t.parentElement.setAttribute('data-p12-old', '');
  return true;
})()`;
const P12_OLD_UNHIDE = `(function () {
  const st = document.getElementById('p12-oldhide'); if (st) st.remove();
  for (const el of document.querySelectorAll('[data-p12-old]')) el.removeAttribute('data-p12-old');
  return true;
})()`;
async function p12K4Guard(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-k4] K4: the screenshot guard (needs a file: --url)', false, opt.url); return; }
  const bad = [], notes = [];
  const code = await (async () => { const q = await p12Open(ctx, 'p12-k4-code', pathToFileURL(f.offline).href); try { return await p11Code(q, 'covid', '156', 1); } finally { await q.close(); } })();
  for (const [out, file, view] of [['offline', f.offline, VIEW.desktop], ['offline', f.offline, VIEW.phone], ['fragment', f.preview, VIEW.desktop]]) {
    for (const state of ['setup', 'guide']) {
      const tag = `${out} ${view.width} ${state}`;
      const p = await p12Open(ctx, `p12-k4-${out}-${view.width}-${state}`, pathToFileURL(file).href + (state === 'guide' ? '#' + code : ''), { view });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        if (state === 'setup') {
          await p.evaluate(() => document.getElementById('btn-setup').click());
          if (!await waitFor(p, () => !document.getElementById('setup').hidden)) throw new Error(tag + ': the setup did not open');
          if (!await p.evaluate(() => { const r = document.querySelector('#outbreak-group input[value="pathogen"]'); if (r) r.click(); return !!r; })) throw new Error(tag + ': no pathogen tab');
          if (!await waitFor(p, () => !!document.querySelector('#pg-preset-options .preset-blurb'))) throw new Error(tag + ': the preset group did not render');
        } else {
          if (!await waitFor(p, () => window.ZedDebug.mode === 'pathogen' && !document.body.classList.contains('is-demo'), null, 15000)) throw new Error(tag + ': the COVID-19-like code did not load');
          await p.evaluate(() => { window.ZedDebug.pause(); document.getElementById('btn-guide').click(); });
          if (!await waitFor(p, () => !document.getElementById('guide').hidden && !!document.getElementById('g-strains'))) throw new Error(tag + ': the guide did not open with its preset list');
        }
        await sleep(250);
        const before = await k4Check(p);
        await p.evaluate(P12_OLD_HIDE);
        const old = await k4Check(p);
        await p.evaluate(P12_OLD_UNHIDE);
        const g = await k4Guard(p);
        await k4Unhide(p);
        let refused = null;
        if (state === 'guide') {
          try { await k4Screenshot(p, { fullPage: true, encoding: 'base64' }); refused = false; } catch (e) { refused = /no full-page screenshot while the guide is open/.test(String(e && e.message)); }
        }
        const after = await k4Check(p);
        if (before.ok || before.unhidden + before.textHits === 0) bad.push(`${tag}: before any hiding nothing held-out showed (${k4Note(before)}): not the state K4 is about`);
        if (old.ok) bad.push(`${tag}: the step-3 hiding left nothing showing (${k4Note(old)}): the negative control did not fail`);
        if (!g.ok || g.invalid || g.matched === 0) bad.push(`${tag}: the guard left something showing (${k4Note(g)})`);
        if (state === 'guide' && refused !== true) bad.push(`${tag}: a full-page shot of the open guide was not refused`);
        if (after.marked || after.styled || after.matched !== before.matched || after.unhidden !== before.unhidden || after.textHits !== before.textHits || after.gRealShown !== before.gRealShown)
          bad.push(`${tag}: not restored after the guard (${k4Note(after)}; ${after.marked} marks, ${after.styled} guard styles left)`);
        if (p._log.errors.length) bad.push(tag + ': errors' + errNote(p));
        notes.push(`${tag}: ${before.unhidden} surfaces and ${before.textHits} texts showing before, ${old.unhidden} and ${old.textHits} under the step-3 hiding, ` +
          `${g.unhidden} and ${g.textHits} under the guard (${g.matched} elements by ${g.selectors} selectors, ${g.newlyMarked} marked by text, #g-real shown in ${g.gRealShown})${state === 'guide' ? ', the full-page shot refused' : ''}; restored`);
      } finally { await p.close(); }
    }
  }
  check('[p12-k4] K4: the screenshot guard (tools/en-identity.mjs k4Guard, k4Screenshot) hides #g-real and every held-out preset surface of test/fixtures/protected.json, checked by getComputedStyle, in the setup\'s pathogen block and a COVID-19-like guide (offline 1,440 and 390, fragment 1,440); the hiding of the step-3 screenshots fails that check; the page is restored after; a full-page shot of the open guide is refused',
    bad.length === 0, bad.slice(0, 3).join('; ') || notes.join('; '));
}

// ---------------------------------------------------------------- package 12, step 4 (plan section 4.5, §8: U12-4 to U12-8)
// Builder A's checks, each in a browser context of its own, after O's: axe over plan section 4.5's matrix (U12-4), keyboard (U12-5),
// the Table as the map's equivalent (U12-6), forced colours (U12-7), text spacing, zoom and reduced motion (U12-8). Pathogen
// mode runs the COVID-19-like preset only (K4); #g-real and the held-out preset surfaces are hidden by K4's guard and left
// out of every scan; axe's output is rule ids, impacts and selectors only (never html, failureSummary or page text).
//
// U12-4: axe-core 4.13.0 from node_modules (its sha256 checked against vendor/manifest.json first), evaluated through the
// DevTools protocol (page.evaluate: the offline file's CSP governs neither it nor its run). One run per state and theme with
// runOnly tags wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa and best-practice, and every rule that carries a WCAG A or AA tag
// but is off by default (found from axe.getRules() at run time: the tagged rules a plain tag run leaves out, such as
// target-size and the experimental label-content-name-mismatch and css-orientation-lock) enabled by name, each asserted to
// have run; the results are then split: a rule with a WCAG A or AA tag is a WCAG rule, any other is best practice. Pass:
// no violation of a WCAG rule that is not experimental, at any impact, and no serious or critical best-practice violation,
// outside the waiver list (W1). Experimental-rule violations and `incomplete` results are counted per rule id, cell and
// state for R-A (docs/accessibility.md records each resolution).
const AXE_TAGS = Object.freeze(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']);
const AXE_LEVEL = /^wcag2(?:1|2)?a{1,2}$/;
// The waiver list (plan section 4.5; R-A agrees each; no other): W1, target-size on the timeline's story markers, 2.5.8's Equivalent
// exception (the scrubber and its keys reach every day; each marker's story is in the dispatches).
const AXE_WAIVERS = Object.freeze([Object.freeze({ id: 'W1', rule: 'target-size', cls: /(^|\s)story-marker(\s|$)/ })]);
let p12AxeSrc = null;
async function p12AxeText() {
  if (p12AxeSrc) return p12AxeSrc;
  const buf = await readFile(path.join(ROOT, 'node_modules', 'axe-core', 'axe.min.js'));
  const man = JSON.parse(await readFile(path.join(ROOT, 'vendor', 'manifest.json'), 'utf8'));
  const ent = (man.files || []).find((f) => f.name === 'axe.min.js' && f.role === 'tool');
  const sha = createHash('sha256').update(buf).digest('hex');
  if (!ent || ent.sha256 !== sha || ent.version !== '4.13.0') throw new Error(`axe.min.js: sha256 ${sha.slice(0, 12)}… is not the manifest's (${ent ? ent.sha256.slice(0, 12) + '…, ' + ent.version : 'no entry'})`);
  p12AxeSrc = buf.toString('utf8');
  return p12AxeSrc;
}
// The context: the whole document but #g-real and the held-out preset surfaces (test/fixtures/protected.json's selectors,
// and what K4's guard marks by a preset's own string). (G3 review: the about-the-data note and what the guard hides by text
// only because it names a held-out dataset or says "held" are scanned, plan section 4.5: k4Release lifts their hiding first; axe's
// output is selectors only, and a selector that holds a held-out name is withheld, p12AxeSel.)
const p12AxeExclude = () => [['#g-real'], ['[data-p12-k4]']].concat(k4Selectors().map((s) => [s]));
let p12AxeOff = null;   // the off-by-default WCAG A/AA rules, found once
// One axe run in the page: the whole document (include null) or one scroller, the WCAG tags and best practice with the
// off-by-default WCAG A/AA rules enabled (or `only`, a list of rule ids), violations and incomplete results only.
const P12_AXE_RUN = async (tags, off, lvl, exclude, include, only) => {
  const L = new RegExp(lvl), A = window.axe, info = new Map(A.getRules().map((r) => [r.ruleId, r.tags]));
  const rules = {};
  for (const id of off) rules[id] = { enabled: true };
  const ctx = include ? { include: [[include]], exclude } : { exclude };
  const r = await A.run(ctx, only ? { runOnly: { type: 'rule', values: only }, rules: { 'target-size': { enabled: true } }, resultTypes: ['violations'] }
    : { runOnly: { type: 'tag', values: tags.concat(['best-practice']) }, rules, resultTypes: ['violations', 'incomplete'] });
  const ran = new Set([].concat(r.passes, r.violations, r.incomplete, r.inapplicable).map((x) => x.id));
  // (a selector or family that holds a held-out name, as an attribute's value can, is withheld: a hash of it only)
  const HO = /sars|mpox|held/i, hide = (t) => { if (!HO.test(t)) return t; let h = 0; for (let k = 0; k < t.length; k++) h = (Math.imul(h, 31) + t.charCodeAt(k)) | 0; return '(withheld selector ' + (h >>> 0).toString(16) + ')'; };
  // (per node: its selector, its element's class (W1 is the story markers'), and for an incomplete result the reason axe
  // gives, its check's messageKey: rule ids, keys and selectors only, never html or page text)
  const pick = (x) => {
    const tg = info.get(x.id) || x.tags || [];
    return { id: x.id, wcag: tg.some((t) => L.test(t)), exp: tg.includes('experimental'), impact: x.impact || null,
      nodes: x.nodes.map((n) => {
        const sel = [].concat(n.target).map((t) => (Array.isArray(t) ? t.join(' >>> ') : String(t))).join(' | ');
        let el = null;
        try { el = document.querySelector(sel); } catch (e) { el = null; }
        const why = [].concat(n.any || [], n.all || [], n.none || []).map((k) => (k && k.data && k.data.messageKey) || '').filter(Boolean)[0] || '';
        // (its family for R-A's record: tag, id or first class, and the nearest ancestor with an id)
        const anc = el && el.parentElement ? el.parentElement.closest('[id]') : null;
        const fam = el ? el.tagName.toLowerCase() + (el.id ? '#' + el.id : typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : '') + (anc ? ' in #' + anc.id : '') : sel.slice(0, 60);
        return { impact: n.impact || x.impact || null, sel: hide(sel.slice(0, 160)), raw: sel, cls: el && typeof el.className === 'string' ? el.className.slice(0, 60) : '', why, fam: hide(fam.slice(0, 90)) };
      }) };
  };
  return { violations: r.violations.map(pick), incomplete: (r.incomplete || []).map(pick), notRun: off.filter((id) => !ran.has(id)) };
};
// G3 review (finding 2): axe reaches only what is on screen, so one scan per state never saw most of the guide, the setup
// drawer or an exercise sheet. Every scroller the state shows (the document too) is moved through its height and width, a
// step of 80% of its view at a time, its end included, and scanned at each place (the same rules, the scroller's subtree);
// a node found there that the state's own scan did not report joins its result. A target-size violation seen only there
// is checked again with the target brought to the middle of its scroller: one that passes there was only half under a
// sticky head or foot at that place (it is counted, not reported). Scroll places are restored after.
const P12_SCROLLERS = () => {
  const out = [], doc = document.scrollingElement, seen = new Set();
  const scrolls = (el, cs) => (el === doc ? true : /(auto|scroll)/.test(cs.overflowY + cs.overflowX));
  for (const el of [doc, ...document.body.querySelectorAll('*')]) {
    if (!el || seen.has(el)) continue;
    if (el !== doc && el.closest('#g-real, [data-p12-k4], .sr-only, [aria-hidden="true"], [hidden], [inert]')) continue;
    const cs = getComputedStyle(el);
    if (!scrolls(el, cs) || (el !== doc && (cs.display === 'none' || cs.visibility !== 'visible' || !el.getClientRects().length))) continue;
    const v = el.scrollHeight > el.clientHeight + 8 && (el === doc || /(auto|scroll)/.test(cs.overflowY)), h = el.scrollWidth > el.clientWidth + 8 && (el === doc || /(auto|scroll)/.test(cs.overflowX));
    if (!v && !h) continue;
    seen.add(el);
    const k = out.length;
    if (el !== doc) el.setAttribute('data-p12-sc', String(k));
    const step = (n, view) => { const at = []; const max = Math.max(0, n - view), st = Math.max(100, Math.floor(view * 0.8)); for (let x = 0; x < max; x += st) at.push(x); at.push(max); return [...new Set(at)].slice(0, 80); };
    out.push({ q: el === doc ? null : `[data-p12-sc="${k}"]`, doc: el === doc, ys: v ? step(el.scrollHeight, el.clientHeight) : [el.scrollTop], xs: h ? step(el.scrollWidth, el.clientWidth) : [el.scrollLeft], y0: el.scrollTop, x0: el.scrollLeft,
      nested: el !== doc && !!el.parentElement && !!el.parentElement.closest('[data-p12-sc]') });
  }
  return out;
};
// One axe run on the page as it is (K4's guard first, then its release; the page restored after), with every scroll place of
// every scroller. Returns rule ids, impacts and selectors, the scroll scan's counts, and whether the about-the-data note was
// scanned (when it shows).
async function p12Axe(page) {
  const src = await p12AxeText();
  if (!await page.evaluate(() => !!(window.axe && window.axe.run))) await page.evaluate(src);
  // (the leaderboard's moves and every transition settle first: a row caught mid-move overlaps its neighbour)
  await page.evaluate(() => new Promise((ok) => { const t0 = performance.now(); const f = () => (document.getAnimations().some((a) => a.playState === 'running') && performance.now() - t0 < 2000 ? setTimeout(f, 50) : ok()); f(); }));
  const g = await k4Guard(page);
  try {
    if (!g.ok) throw new Error(`K4: not hidden (${k4Note(g)})`);
    const rel = await k4Release(page);
    // (K4: the SARS-like and mpox-like presets' option cards whole, radio and all, with their hidden name and blurb: a scan
    // of the radio alone would read its hidden label as missing)
    await page.evaluate(() => { for (const i of document.querySelectorAll('input[value="sars"], input[value="mpox"]')) { const l = i.closest('label'); if (l) l.setAttribute('data-p12-k4', ''); } });
    const exclude = p12AxeExclude();
    if (!p12AxeOff) {
      // (the same context as every scan: #g-real and the held-out surfaces are never scanned, even to list the rules)
      p12AxeOff = await page.evaluate(async (tags, lvl, excl) => {
        const L = new RegExp(lvl), cand = window.axe.getRules().filter((r) => r.tags.some((t) => L.test(t))).map((r) => r.ruleId);
        const r = await window.axe.run({ exclude: excl }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
        const ran = new Set([].concat(r.passes, r.violations, r.incomplete, r.inapplicable).map((x) => x.id));
        return cand.filter((id) => !ran.has(id)).sort();
      }, AXE_TAGS, AXE_LEVEL.source, exclude);
    }
    const res = await page.evaluate(P12_AXE_RUN, AXE_TAGS, p12AxeOff, AXE_LEVEL.source, exclude, null, null);
    // the about-the-data note, when it shows: scanned (color-contrast reached it) in the scans' own context, the whole document
    // with the same exclusions (G3 review round 1: an `include` of the note alone would override an exclusion of it, so a
    // context that left it out again would still have passed); a contrast violation in it fails the cell
    res.about = await page.evaluate(async (excl) => {
      const n = document.querySelector('.about-note');
      if (!n || !n.getClientRects().length || n.closest('[hidden]')) return null;
      const box = n.closest('#help'), y = box ? box.scrollTop : 0;
      n.scrollIntoView({ block: 'center' });
      await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
      const r = await window.axe.run({ exclude: excl }, { runOnly: { type: 'rule', values: ['color-contrast'] } });
      if (box) box.scrollTop = y;
      const inNote = (x) => x.nodes.filter((nd) => { let el = null; try { el = document.querySelector(String([].concat(nd.target)[0])); } catch (e) { el = null; } return !!el && !!el.closest('.about-note'); }).length;
      const seen = [].concat(r.passes, r.violations, r.incomplete).reduce((s, x) => s + inNote(x), 0);
      return !seen ? false : r.violations.reduce((s, x) => s + inNote(x), 0) ? 'violation' : true;
    }, exclude);
    res.release = rel;
    // every scroll place of every scroller
    const key = (kind, x, n) => `${kind}|${x.id}|${n.raw}|${kind === 'i' ? n.why : ''}`;
    const have = new Set();
    for (const v of res.violations) for (const n of v.nodes) have.add(key('v', v, n));
    for (const v of res.incomplete) for (const n of v.nodes) have.add(key('i', v, n));
    const merge = (list, x, n) => { let e = list.find((y) => y.id === x.id); if (!e) { e = { ...x, nodes: [] }; list.push(e); } e.nodes.push(n); };
    res.scroll = { scrollers: 0, places: 0, added: 0, halfHidden: 0 };
    const scs = await page.evaluate(P12_SCROLLERS);
    try {
      for (const sc of scs) {
        res.scroll.scrollers++;
        if (sc.nested) await page.evaluate((q) => { const el = document.querySelector(q); if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }, sc.q);
        for (const x of sc.xs) for (const y of sc.ys) {
          await page.evaluate(async (q, x, y) => { const el = q ? document.querySelector(q) : document.scrollingElement; if (!el) return; el.scrollLeft = x; el.scrollTop = y; await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))); }, sc.q, x, y);
          res.scroll.places++;
          const r = await page.evaluate(P12_AXE_RUN, AXE_TAGS, p12AxeOff, AXE_LEVEL.source, exclude, sc.q, null);
          for (const v of r.violations) for (const n of v.nodes) {
            const k = key('v', v, n);
            if (have.has(k)) continue;
            if (v.id === 'target-size') {
              // (brought to the middle of its scroller: still too small, or only half under a sticky part at that place?)
              const again = await page.evaluate(async (sel, excl, run) => {
                let el = null; try { el = document.querySelector(sel); } catch (e) { el = null; }
                if (!el) return null;
                el.scrollIntoView({ block: 'center', inline: 'center' });
                await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
                const rr = await window.axe.run({ include: [[sel]], exclude: excl }, { runOnly: { type: 'rule', values: ['target-size'] }, rules: { 'target-size': { enabled: true } }, resultTypes: ['violations'] });
                return rr.violations.length > 0;
              }, n.raw, exclude);
              if (again === false) { res.scroll.halfHidden++; continue; }
            }
            have.add(k); merge(res.violations, v, n); res.scroll.added++;
          }
          for (const v of r.incomplete) for (const n of v.nodes) { const k = key('i', v, n); if (have.has(k)) continue; have.add(k); merge(res.incomplete, v, n); res.scroll.added++; }
        }
      }
    } finally {
      await page.evaluate((list) => {
        for (const sc of list) { const el = sc.q ? document.querySelector(sc.q) : document.scrollingElement; if (el) { el.scrollLeft = sc.x0; el.scrollTop = sc.y0; } }
        for (const el of document.querySelectorAll('[data-p12-sc]')) el.removeAttribute('data-p12-sc');
      }, scs).catch(() => {});
    }
    for (const v of res.violations.concat(res.incomplete)) for (const n of v.nodes) delete n.raw;
    return res;
  } finally { await k4Unhide(page); }
}
// A cell of the matrix: every state's result, and the verdict (plan section 4.5's pass rule).
function p12Cell(name) {
  const c = { name, states: 0, bad: [], exp: new Map(), inc: new Map(), waived: new Map(), notRun: new Set(), errors: [], fam: new Map(),
    about: { ok: 0, bad: [] }, scroll: { scrollers: 0, places: 0, added: 0, halfHidden: 0 } };
  // (R-A's record, not the log: each incomplete result's and experimental-rule violation's nodes by rule, reason and family)
  const famAdd = (k, n) => { const f = `${k} | ${n.fam || n.sel}`; c.fam.set(f, (c.fam.get(f) || 0) + 1); };
  c.add = (state, r) => {
    c.states++;
    // (G3 review: the about-the-data note scanned wherever it shows; the scroll places' counts)
    if (r.about === true) c.about.ok++; else if (r.about === false) c.about.bad.push(state); else if (r.about === 'violation') c.about.bad.push(`${state} (a contrast violation)`);
    if (r.scroll) for (const k of Object.keys(c.scroll)) c.scroll[k] += r.scroll[k] || 0;
    for (const id of r.notRun) c.notRun.add(`${id} (${state})`);
    for (const v of r.violations) {
      if (v.wcag && v.exp) { const k = v.id; c.exp.set(k, (c.exp.get(k) || 0) + v.nodes.length); for (const n of v.nodes) famAdd('experimental ' + k, n); continue; }
      const serious = (n) => n.impact === 'serious' || n.impact === 'critical';
      const nodes = v.wcag ? v.nodes : v.nodes.filter(serious);
      for (const n of nodes) {
        const w = AXE_WAIVERS.find((x) => x.rule === v.id && x.cls.test(n.cls));
        if (w) { c.waived.set(w.id, (c.waived.get(w.id) || 0) + 1); famAdd('waived ' + w.id + ' ' + v.id, n); continue; }
        c.bad.push(`${state}: ${v.id}${v.wcag ? '' : ' (best practice)'} ${n.impact || '?'} ${n.sel}`);
      }
      if (!v.wcag && nodes.length < v.nodes.length) {
        c.inc.set(`${v.id} (best practice, minor or moderate)`, (c.inc.get(`${v.id} (best practice, minor or moderate)`) || 0) + v.nodes.length - nodes.length);
        for (const n of v.nodes) if (!nodes.includes(n)) famAdd(`best practice ${v.id} ${n.impact || '?'}`, n);
      }
    }
    for (const v of r.incomplete) for (const n of v.nodes) { const k = v.id + (n.why ? ':' + n.why : ''); c.inc.set(k, (c.inc.get(k) || 0) + 1); famAdd('incomplete ' + k, n); }
  };
  c.fail = (state, e) => c.errors.push(`${state}: ${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 140)}`);
  c.note = () => {
    const m = (x) => [...x].map(([k, n]) => `${k} ${n}`).join(', ') || 'none';
    return `${c.states} scans (${c.scroll.scrollers} scrollers scanned at ${c.scroll.places} scroll places, ${c.scroll.added} nodes found only there, ${c.scroll.halfHidden} targets only half under a sticky part there); ` +
      `the about-the-data note scanned in ${c.about.ok} state${c.about.ok === 1 ? '' : 's'}${c.about.bad.length ? ', NOT SCANNED (or failed) in ' + c.about.bad.join(', ') : ''}; ` +
      `WCAG and serious best-practice violations ${c.bad.length}${c.bad.length ? ': ' + c.bad.slice(0, 6).join('; ') : ''}; ` +
      `waived ${m(c.waived)}; experimental-rule violations (nodes) ${m(c.exp)}; incomplete (nodes) ${m(c.inc)}` +
      `${c.notRun.size ? '; OFF-BY-DEFAULT RULES NOT RUN: ' + [...c.notRun].slice(0, 4).join(', ') : ''}${c.errors.length ? '; STATES THAT FAILED: ' + c.errors.slice(0, 4).join('; ') : ''}`;
  };
  return c;
}
// The record of every cell, for R-A and docs/accessibility.md (rule ids, impacts, selectors and counts only).
const P12_AXE = { cells: [], log: [] };
// Before the page's scripts: the exercise halt cover's injection (package 10's U10-11): the observer fails after __failAfter.
function p12HaltInit() {
  let real;
  window.__failAfter = 1e9;
  Object.defineProperty(window, 'ZOfficial', { configurable: true, get() { return real; }, set(v) {
    real = Object.assign({}, v, { observe(sim) {
      return new Proxy(v.observe(sim), { get(t, k) {
        if (k === 'sample') return function () { if (t.sim.day > window.__failAfter) throw new Error('injected observer fault (U12-4 halt state)'); return t.sample(); };
        const x = Reflect.get(t, k, t);
        return typeof x === 'function' ? x.bind(t) : x;
      } });
    } });
  } });
}
const p12Do = (page, fn, ...a) => page.evaluate(fn, ...a);
// A resource that failed to load over the network (the fragment's fonts come from Google's servers): the network's failure,
// noted in the check's detail, not one of the page's errors.
const P12_NETFAIL = /^console\.error: Failed to load resource: net::ERR_/;
const p12Press = async (page, sel) => { await page.evaluate((q) => { const el = document.querySelector(q); if (!el) throw new Error('no ' + q); el.click(); }, sel); await sleep(150); };
const p12Want = async (page, fn, arg, what, t = 8000) => { if (!await waitFor(page, fn, arg, t)) throw new Error(what); };
// The states of one mode on one page (plan section 4.5): the main surfaces, then the error and fallback states. `scan(name)` scans
// the page as it is in both themes.
async function p12AxeStates(page, ctx, cdp, P, scan, offline) {
  const pre = P ? 'covid/' : 'zombie/';
  const closeSetup = () => p12Do(page, () => { if (!document.getElementById('setup').hidden) document.getElementById('setup-close').click(); });
  const closePanel = () => p12Do(page, () => { const b = document.getElementById('cp-close'); if (b && !document.getElementById('country').hidden) b.click(); });
  const openSetup = async () => { if (await p12Do(page, () => document.getElementById('setup').hidden)) { await p12Press(page, '#btn-setup'); await p12Want(page, () => !document.getElementById('setup').hidden, null, 'the setup did not open'); } };
  const at = async (name, setup, after) => {
    try { if (setup) await setup(); await sleep(250); await scan(pre + name); } catch (e) { scan.fail(pre + name, e); }
    if (after) { try { await after(); await sleep(150); } catch (e) { /* the next state sets itself up */ } }
  };
  if (P) {
    await p11Load(page, await p11Code(page, 'covid', '156', 1));
    await at('main', () => p12Do(page, () => window.ZedDebug.runTo(60)));
  } else {
    await at('demo', () => p12Do(page, () => window.ZedDebug.pause()));
  }
  await at('setup', async () => { await openSetup(); if (P) await p12Do(page, () => { const r = document.querySelector('#outbreak-group input[value="pathogen"]'); if (r) r.click(); }); }, closeSetup);
  if (!P) await at('help', () => p12Press(page, '#btn-help'), () => page.keyboard.press('Escape'));
  // a country panel: in pathogen mode a reached country in the truth view (its hidden and hospital rows)
  await at('country', () => p12Do(page, (pg) => window.ZedDebug.select(pg ? '156' : '076'), P), closePanel);
  await at('table', () => p12Press(page, '#btn-table'), () => p12Press(page, '#btn-table'));
  await at('fog', () => p12Do(page, () => window.ZedDebug.setFog(true)), () => p12Do(page, () => window.ZedDebug.setFog(false)));
  await at('guide', async () => { await p12Press(page, '#btn-guide'); await p12Want(page, () => !document.getElementById('guide').hidden, null, 'the guide did not open'); }, () => page.keyboard.press('Escape'));
  // the error and fallback states (both modes)
  await at('search/nomatch', () => p12Do(page, () => { const i = document.getElementById('country-search'); i.focus(); i.value = 'Xyzzyq'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); }),
    () => p12Do(page, () => { const i = document.getElementById('country-search'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); i.blur(); }));
  await at('code/invalid', async () => { await openSetup(); await p12Do(page, () => { const i = document.getElementById('code-input'); i.value = 'not-a-code'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('code-load').click(); }); });
  await at('seed/invalid', async () => { await openSetup(); await p12Do(page, () => { const i = document.getElementById('seed-input'); i.focus(); i.value = 'no way!'; i.dispatchEvent(new Event('input', { bubbles: true })); }); },
    async () => { await p12Do(page, () => document.getElementById('seed-input').blur()); await closeSetup(); });
  await at('planner', async () => { await openSetup(); await p12Press(page, '#ex-plan'); await p12Want(page, () => window.ZedDebug.exercise.state.sheet === 'plan', null, 'no planner'); },
    async () => { await p12Do(page, () => { const b = document.getElementById('ex-sheet-close'); if (b) b.click(); }); await sleep(150); await closeSetup(); });
  if (offline) await at('slow-notice', () => p12Do(page, () => { if (!window.ZedDebug.slowNotice()) throw new Error('no slow-engine notice'); }),
    () => p12Do(page, () => { const b = document.getElementById('slow-dismiss'); if (b) b.click(); }));
  // the end card (truth), then the exercise: desk, facilitator panel (injects issued), brief, two turns, the report, the
  // Save hint (downloads denied), the resume banner after a reload
  await at('endcard', async () => { await p12Do(page, () => window.ZedDebug.runToEnd()); await sleep(500); });
  await p12Do(page, () => { const b = document.getElementById('ec-close'); if (b && !document.getElementById('endcard').hidden) b.click(); });
  await at('ex/desk', () => p12ExStart(page, P, 'Accessibility scan'));
  await at('ex/fac', async () => { if (await p12Do(page, () => { const b = document.getElementById('ex-issue-all'); return !!b && !b.disabled; })) await p12Press(page, '#ex-issue-all'); });
  await at('ex/brief', async () => { await p12Do(page, () => window.ZedDebug.exercise.sheet('brief')); }, () => p12Do(page, () => { const b = document.getElementById('ex-sheet-close'); if (b) b.click(); }));
  await at('ex/report', () => p12ExTwoTurns(page));
  await at('savehint', async () => {
    await cdp.send('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId: ctx.id, eventsEnabled: false });
    await p12Press(page, '#ex-aar-save');
    await p12Want(page, () => { const h = document.getElementById('ex-save-hint'); return !!h && !h.hidden; }, null, 'no Save hint');
  });
  await at('resume', async () => {
    await page.reload({ waitUntil: 'load', timeout: 60000 });
    await page.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
    await p12Do(page, () => window.ZedDebug.pause());
    await p12Want(page, () => !document.getElementById('ex-resume').hidden, null, 'no resume banner');
  });
  await p12Do(page, () => { try { window.ZedDebug.exercise.leave(); } catch (e) { /* none */ } try { localStorage.clear(); } catch (e) { /* none */ } });
}
// The halt cover in both modes, on a page with the observer-fault injection.
async function p12AxeHalt(page, scan) {
  for (const P of [false, true]) {
    const name = (P ? 'covid' : 'zombie') + '/halt';
    try {
      await p12Do(page, () => window.ZedDebug.pause());
      await p12ExStart(page, P, 'Accessibility scan');
      await p12Do(page, () => { window.__failAfter = window.ZedDebug.sim.day + 3; const X = window.ZedDebug.exercise, kind = X.recordObj.plan.cell.kind; X.stage({ role: kind === 'country' ? 'health' : 'emergencies', kind: 'none', reason: 'Watching the figures' }); X.commit(); });
      await p12Want(page, () => window.ZedDebug.exercise.state.phase === 'ready', null, 'not ready');
      await p12Do(page, () => window.ZedDebug.exercise.play(1));
      await p12Want(page, () => window.ZedDebug.exercise.state.halted, null, 'no halt', 30000);
      await sleep(400);
      await scan(name);
    } catch (e) { scan.fail(name, e); }
    await p12Do(page, () => { window.__failAfter = 1e9; try { window.ZedDebug.exercise.leave(); } catch (e) { /* none */ } try { localStorage.clear(); } catch (e) { /* none */ } });
    await sleep(300);
  }
}
// One pass: an output at a width, each state scanned in the light and the dark theme (two cells of the matrix).
async function p12AxePass(ctx, out, file, width) {
  const view = width === 390 ? VIEW.phone : VIEW.desktop, cells = { light: p12Cell(`${out} light ${width}`), dark: p12Cell(`${out} dark ${width}`) };
  const scan = async (page, name) => {
    for (const th of ['light', 'dark']) {
      await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: th }]);
      await sleep(120);
      try { cells[th].add(name, await p12Axe(page)); } catch (e) { cells[th].fail(name, e); }
    }
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  };
  const url = pathToFileURL(file).href, offline = out === 'offline';
  const cdp = await ctx.browser().target().createCDPSession();
  const errs = [], netNotes = [];
  try {
    for (const P of [false, true]) {
      const page = await p12Open(ctx, `p12-axe-${out}-${width}-${P ? 'covid' : 'zombie'}`, url, { view });
      const sc = (name) => scan(page, name);
      sc.fail = (name, e) => { cells.light.fail(name, e); cells.dark.fail(name, e); };
      try { await p12AxeStates(page, ctx, cdp, P, sc, offline); } catch (e) { sc.fail(P ? 'covid' : 'zombie', e); }
      const pe = page._log.errors.filter((x) => !P12_NETFAIL.test(x));
      if (pe.length) errs.push(`${P ? 'covid' : 'zombie'}: ${pe.slice(0, 2).join(' | ')}`);
      if (pe.length < page._log.errors.length) netNotes.push(`${P ? 'covid' : 'zombie'}: ${page._log.failed.slice(0, 2).join(', ') || 'a resource'} failed to load (the network)`);
      await page.close();
    }
    const hp = await p12Open(ctx, `p12-axe-${out}-${width}-halt`, url, { view, init: [[p12HaltInit]] });
    const sh = (name) => scan(hp, name);
    sh.fail = (name, e) => { cells.light.fail(name, e); cells.dark.fail(name, e); };
    await p12AxeHalt(hp, sh);
    // (the halt's own console.error is deliberate, package 10's U10-11)
    const herr = hp._log.errors.filter((x) => !/cannot continue|injected observer fault|official figures failed/.test(x) && !P12_NETFAIL.test(x));
    if (herr.length) errs.push(`halt: ${herr.slice(0, 2).join(' | ')}`);
    await hp.close();
  } finally {
    await cdp.detach().catch(() => {});
  }
  for (const th of ['light', 'dark']) {
    const c = cells[th];
    if (errs.length) c.errors.push(...errs);
    P12_AXE.cells.push({ name: c.name, states: c.states, bad: c.bad, waived: [...c.waived], exp: [...c.exp], inc: [...c.inc], notRun: [...c.notRun], errors: c.errors, fam: [...c.fam], about: c.about, scroll: c.scroll });
    check(`[p12-axe] U12-4: axe 4.13.0 (WCAG 2.2 A and AA tags, every off-by-default WCAG A/AA rule enabled and run, best practice apart) on the ${out === 'offline' ? 'offline file' : 'fragment (preview.html)'}, ${th} theme, ${width} px, over plan section 4.5's states in zombie and COVID-19-like pathogen mode, every scroller at every scroll place, the about-the-data note included: no WCAG violation at any impact and no serious or critical best-practice violation outside the waivers`,
      c.bad.length === 0 && c.notRun.size === 0 && c.errors.length === 0 && c.states === (offline ? 39 : 37) && c.about.ok > 0 && c.about.bad.length === 0 && c.scroll.places > c.states,
      c.note() + (netNotes.length ? '; NETWORK: ' + netNotes.join('; ') : ''));
  }
}
// U12-4: the matrix ({fragment, offline} × {light, dark} × {1440, 390}), #z-damaged on a truncated copy in each theme, and a
// saved report opened from file://.
async function p12AxeMatrix(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-axe] U12-4: axe over the matrix (needs a file: --url)', false, opt.url); return; }
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    for (const width of [1440, 390]) await attempt(`[p12-axe] U12-4 ${out} ${width}`, () => p12AxePass(ctx, out, file, width));
  }
  await p12AxeRecord();
}
// The matrix's record for R-A and docs/accessibility.md (rule ids, impacts, selectors and counts only), written where
// P12_AXE_OUT names (a file outside the repository), and summed on one line of the log.
async function p12AxeRecord() {
  const sum = new Map();
  for (const c of P12_AXE.cells) for (const [k, n] of c.inc.concat(c.exp.map(([k2, n2]) => ['experimental ' + k2, n2]))) sum.set(k, (sum.get(k) || 0) + n);
  console.log(`      axe   ${P12_AXE.cells.length} cells; incomplete and experimental (nodes, all cells): ${[...sum].map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`);
  if (process.env.P12_AXE_OUT) await writeFile(process.env.P12_AXE_OUT, JSON.stringify(P12_AXE, null, 1));
}
async function p12AxeExtras(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-axe] U12-4: #z-damaged and the saved report (need a file: --url)', false, opt.url); return; }
  const dir = await mkdtemp(path.join(os.tmpdir(), 'zed-p12-axe-'));
  const cell = p12Cell('extras');
  try {
    // #z-damaged on a truncated copy, light and dark (no script of the page runs)
    const html = await readFile(f.offline, 'utf8');
    const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)], app = scripts[scripts.length - 1];
    const cut = path.join(dir, 'zed-atlas-offline-truncated.html');
    await writeFile(cut, html.slice(0, app.index + '<script>'.length + Math.floor(app[1].length / 2)));
    const p = await p12Open(ctx, 'p12-axe-damaged', pathToFileURL(cut).href, { boot: false });
    await sleep(400);
    const shown = await p.evaluate(() => getComputedStyle(document.getElementById('z-damaged')).display !== 'none');
    for (const th of ['light', 'dark']) {
      await p.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: th }]);
      await sleep(120);
      try { cell.add(`z-damaged/${th}`, await p12Axe(p)); } catch (e) { cell.fail(`z-damaged/${th}`, e); }
    }
    if (!shown) cell.fail('z-damaged', 'not shown on the truncated copy');
    await p.close();
    // a saved report (the report sheet's "Save report": aarHTML's standalone page, with its CSP) opened from file://
    const q = await p12Open(ctx, 'p12-axe-report-src', pathToFileURL(f.preview).href);
    const cdp = await q.browser().target().createCDPSession();
    let rf = null;
    try {
      await p12ExStart(q, false, 'Accessibility scan');
      await p12ExTwoTurns(q);
      const ph = await q.evaluate(() => window.ZExercise.planHash(window.ZedDebug.exercise.recordObj));
      await cdp.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: dir, browserContextId: ctx.id, eventsEnabled: false });
      await q.click('#ex-aar-save');
      const want = `zed-atlas-report-${ph}.html`;
      for (let k = 0; k < 50 && !rf; k++) { if ((await readdir(dir)).includes(want)) rf = path.join(dir, want); else await sleep(200); }
    } finally { await cdp.detach().catch(() => {}); await q.close(); }
    if (!rf) throw new Error('the report was not saved');
    await sleep(300);
    const r = await p12Open(ctx, 'p12-axe-report', pathToFileURL(rf).href, { boot: false });
    await sleep(300);
    try { cell.add('saved-report', await p12Axe(r)); } catch (e) { cell.fail('saved-report', e); }
    const csp = await p12Csp(r);
    if (csp.length) cell.fail('saved-report', `CSP violations ${csp.length}`);
    await r.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  P12_AXE.cells.push({ name: cell.name, states: cell.states, bad: cell.bad, waived: [...cell.waived], exp: [...cell.exp], inc: [...cell.inc], notRun: [...cell.notRun], errors: cell.errors, fam: [...cell.fam] });
  check('[p12-axe] U12-4: axe on #z-damaged (a truncated offline file, light and dark) and on a saved report opened from file://: no WCAG violation and no serious or critical best-practice violation',
    cell.bad.length === 0 && cell.notRun.size === 0 && cell.errors.length === 0 && cell.states === 3, cell.note());
  await p12AxeRecord();
}

// U12-5: the keyboard. A key event as a layout sends it (key, code, Shift), dispatched on the page's body.
const p12Key = (page, key, code, shift = false) => page.evaluate((k, c, s) => {
  const e = new KeyboardEvent('keydown', { key: k, code: c, shiftKey: s, bubbles: true, cancelable: true });
  document.body.dispatchEvent(e);
  return e.defaultPrevented;
}, key, code, shift);
const p12Speed = (page) => page.evaluate(() => { const b = document.querySelector('#speed [aria-checked="true"]'); return b ? b.getAttribute('data-speed') : null; });
// Focus not obscured (WCAG 2.4.11): the focused element is in the viewport and some point of it (its centre or an inset
// corner) hit-tests to it, to a descendant or to an ancestor (a 1 px radio inside its card hit-tests to the card), never
// to something drawn over it (the docked transport, a sticky head or foot).
const P12_OBSCURED = `(function () {
  const el = document.activeElement;
  if (!el || el === document.body) return { none: true };
  const r = el.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  const tag = el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === 'string' ? '.' + el.className.split(/\\s+/)[0] : '');
  if (r.width < 1 && r.height < 1) return { tag, zero: true };
  const x0 = Math.max(0, r.left), x1 = Math.min(vw, r.right), y0 = Math.max(0, r.top), y1 = Math.min(vh, r.bottom);
  if (x1 <= x0 || y1 <= y0) return { tag, out: true, top: Math.round(r.top), bottom: Math.round(r.bottom) };
  const pts = [[(x0 + x1) / 2, (y0 + y1) / 2], [x0 + 2, y0 + 2], [x1 - 2, y0 + 2], [x0 + 2, y1 - 2], [x1 - 2, y1 - 2]];
  for (const [x, y] of pts) { const h = document.elementFromPoint(x, y); if (h && (h === el || el.contains(h) || h.contains(el))) return { tag, ok: true }; }
  const h = document.elementFromPoint((x0 + x1) / 2, (y0 + y1) / 2);
  return { tag, covered: h ? (h.id ? '#' + h.id : h.tagName.toLowerCase() + (typeof h.className === 'string' && h.className ? '.' + h.className.trim().split(/\\s+/)[0] : '')) : 'nothing', at: Math.round(r.top) + '..' + Math.round(r.bottom) + ' of ' + vh };
})()`;
// Tab through a part of the page (at most `max` stops, or until focus leaves `within` or comes back to its first stop).
async function p12TabPass(page, within, max) {
  const seen = [], bad = [];
  let first = null;
  for (let k = 0; k < max; k++) {
    await page.keyboard.press('Tab');
    await sleep(60);
    const o = await page.evaluate(P12_OBSCURED);
    const inside = await page.evaluate((w) => !w || (document.activeElement && !!document.activeElement.closest(w)), within);
    if (!inside) break;
    const key = await page.evaluate(() => { const a = document.activeElement; return a ? (a.id || '') + '|' + a.tagName + '|' + Math.round(a.getBoundingClientRect().top + window.scrollY) : ''; });
    if (first === null) first = key; else if (key === first) break;
    seen.push(o.tag);
    if (!o.ok && !o.zero && !o.none) bad.push(`${o.tag} ${o.out ? 'out of view' : 'under ' + o.covered + ' (' + o.at + ')'}`);
  }
  return { n: seen.length, bad };
}
async function p12Keyboard(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-keys] U12-5: the keyboard (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href;
  const page = await p12Open(ctx, 'p12-keys', url, { view: VIEW.desktop });
  const bad = [], notes = [];
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    // K10's matcher, the switch on (as by default): no key reads differently on QWERTY
    await p12Key(page, '"', 'Digit3');
    if (await p12Speed(page) !== '3') bad.push(`AZERTY unshifted Digit3 ("): speed ${await p12Speed(page)}, not 3`);
    await p12Key(page, '1', 'Digit1');
    await p12Key(page, '!', 'Digit1', true);
    if (await p12Speed(page) !== '1') bad.push(`QWERTY Shift+Digit1 (!) changed the speed to ${await p12Speed(page)}`);
    await page.evaluate(() => { window.__p12s = window.ZedDebug.sim; });
    await p12Key(page, 'ق', 'KeyR');
    await sleep(200);
    if (await page.evaluate(() => window.ZedDebug.sim === window.__p12s)) bad.push('an Arabic layout\'s KeyR (ق) did not replay');
    await page.evaluate(() => window.ZedDebug.pause());
    await p12Key(page, '!', 'Slash', true);
    if (await page.evaluate(() => document.activeElement && document.activeElement.id === 'country-search')) bad.push('AZERTY\'s ! on the US Slash key opened the search');
    await p12Key(page, 'ظ', 'Slash');
    if (!await page.evaluate(() => document.activeElement && document.activeElement.id === 'country-search')) bad.push('an Arabic layout\'s Slash (ظ) did not open the search');
    await page.evaluate(() => { document.activeElement.blur(); window.ZedDebug.pause(); });
    const d0 = await simDay(page);
    await p12Key(page, 'ز', 'Period');
    if (await simDay(page) !== d0 + 1) bad.push('an Arabic layout\'s Period (ز) did not step a day');
    notes.push('matcher: AZERTY Digit3 → speed 3, QWERTY ! → nothing, Arabic KeyR → replay, AZERTY ! → no search, Arabic Slash → search, Arabic Period → step');
    // the switch off: character keys do nothing; Space and the arrows act; nothing advertises a dead key
    await page.click('#btn-help');
    await waitFor(page, () => !document.getElementById('help').hidden);
    await page.click('#opt-keys');
    const sw = await page.evaluate(() => ({ checked: document.getElementById('opt-keys').checked, role: document.getElementById('opt-keys').getAttribute('role'),
      stored: localStorage.getItem('zed.shortcuts'), off: document.getElementById('help-list').classList.contains('keys-off'),
      caps: [...document.querySelectorAll('#help-list [data-char]')].map((r) => { const o = r.querySelector('.key-off'); return !!o && !o.hidden && o.getClientRects().length > 0; }),
      titles: ['btn-guide', 'btn-help', 'btn-fog', 'btn-theme'].map((id) => document.getElementById(id).title),
      // (every title on the page: none may advertise a character key while the switch is off)
      hints: [...document.querySelectorAll('[title]')].map((el) => el.getAttribute('title')).filter((t) => /\((?:[A-Z0-9]|\?|\/|\.)\)\s*$/.test(t)) }));
    await page.keyboard.press('Escape');
    if (sw.checked || sw.role !== 'switch' || sw.stored !== '0' || !sw.off || !sw.caps.length || sw.caps.some((x) => !x)) bad.push(`switch off: ${JSON.stringify({ ...sw, caps: sw.caps.length })}`);
    if (sw.titles.some((t) => /\((?:G|\?|F|T)\)/.test(t)) || sw.hints.length) bad.push(`switch off: a title still advertises a key: ${sw.titles.concat(sw.hints).join(' | ')}`);
    await page.evaluate(() => { window.__p12s = window.ZedDebug.sim; window.ZedDebug.pause(); });
    const d1 = await simDay(page);
    await p12Key(page, 'n', 'KeyN');
    await p12Key(page, '.', 'Period');
    await p12Key(page, '3', 'Digit3');
    await p12Key(page, 'g', 'KeyG');
    await sleep(150);
    const off = await page.evaluate(() => ({ same: window.ZedDebug.sim === window.__p12s, day: window.ZedDebug.sim.day, guide: window.ZedDebug.guideOpen }));
    if (!off.same || off.day !== d1 || off.guide || await p12Speed(page) !== '1') bad.push(`switch off: a character key acted (${JSON.stringify(off)}, speed ${await p12Speed(page)})`);
    await p12Key(page, ' ', 'Space');
    const played = await page.evaluate(() => document.body.classList.contains('is-playing'));
    await p12Key(page, ' ', 'Space');
    await page.evaluate(() => window.ZedDebug.pause());
    const d2 = await simDay(page);
    await p12Key(page, 'ArrowLeft', 'ArrowLeft');
    const vd = await page.evaluate(() => window.ZedDebug.viewDay);
    if (!played || vd !== d2 - 1) bad.push(`switch off: Space ${played ? 'played' : 'did nothing'}, ArrowLeft viewed day ${vd} of ${d2}`);
    await page.evaluate(() => { const b = document.getElementById('btn-live'); if (b && !b.hidden) b.click(); });
    // in an exercise, the switch off: R, N, S, "." and F neither act nor announce anything
    await p12ExStart(page, false, 'Keyboard check');
    const said0 = await p12Said(page), n0 = await page.evaluate(() => window.ZedDebug.exercise.state.notice);
    for (const [k, c] of [['r', 'KeyR'], ['n', 'KeyN'], ['s', 'KeyS'], ['.', 'Period'], ['f', 'KeyF']]) await p12Key(page, k, c);
    const said1 = await p12Said(page), n1 = await page.evaluate(() => ({ notice: window.ZedDebug.exercise.state.notice, setup: !document.getElementById('setup').hidden }));
    if (said1 !== said0 || n1.notice !== n0 || n1.setup) bad.push(`exercise, switch off: a key was announced or acted (${JSON.stringify({ said0, said1, n0, n1 })})`);
    // the switch on again: the matcher's "off" message names the Latin key (R, not the Arabic letter)
    await page.evaluate(() => { const b = document.getElementById('opt-keys'); b.click(); });
    await p12Key(page, 'ق', 'KeyR');
    const said2 = await p12Said(page), want = await page.evaluate(() => window.ZExercise.t('tr.keyOff', { key: 'R' }));
    if (said2 !== want) bad.push(`exercise, Arabic KeyR: said "${said2}", not "${want}"`);
    await page.evaluate(() => window.ZedDebug.exercise.leave());
    await sleep(200);
    const on = await page.evaluate(() => ({ stored: localStorage.getItem('zed.shortcuts'), titles: ['btn-guide', 'btn-help', 'btn-theme'].map((id) => document.getElementById(id).title) }));
    if (on.stored !== '1' || !/\(G\)$/.test(on.titles[0]) || !/\(\?\)$/.test(on.titles[1]) || !/\(T\)$/.test(on.titles[2])) bad.push(`switch on again: ${JSON.stringify(on)}`);
    notes.push(`switch off: n . 3 g did nothing, Space played, ArrowLeft viewed ${vd}; exercise: R N S . F neither acted nor announced; on again: "${said2}"`);
    // E2: Esc dismisses the map's tooltip, which stays away until the pointer leaves that country, then the story tip
    await page.evaluate(() => { window.ZedDebug.pause(); window.scrollTo(0, 0); });
    const pt = await countryPoint(page, '076'), pt2 = await countryPoint(page, '124');
    if (!pt || !pt2) throw new Error('no point on Brazil or Canada');
    await page.mouse.move(pt.x, pt.y);
    const tipOn = await waitFor(page, () => !document.getElementById('tooltip').hidden);
    await page.keyboard.press('Escape');
    const tipOff = await page.evaluate(() => document.getElementById('tooltip').hidden);
    await page.mouse.move(pt.x + 1, pt.y + 1);
    await sleep(150);
    const stays = await page.evaluate(() => document.getElementById('tooltip').hidden);
    await page.mouse.move(pt2.x, pt2.y);
    const back = await waitFor(page, () => !document.getElementById('tooltip').hidden);
    if (!tipOn || !tipOff || !stays || !back) bad.push(`map tooltip: shown ${tipOn}, Esc hid it ${tipOff}, stayed hidden on the country ${stays}, back on another ${back}`);
    await page.mouse.move(5, 5);
    // the story tip: Esc hides it; E2b: it stays while the pointer moves from its marker onto it, and goes once the pointer has left both
    const mk = await page.evaluate(() => { const b = document.querySelector('#story-bar .story-marker'); if (!b) return null; b.scrollIntoView({ block: 'center' }); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    if (!mk) throw new Error('no story marker');
    await page.mouse.move(mk.x, mk.y);
    const st1 = await waitFor(page, () => !document.getElementById('story-tip').hidden);
    await page.keyboard.press('Escape');
    const st2 = await page.evaluate(() => document.getElementById('story-tip').hidden);
    await page.mouse.move(mk.x + 30, mk.y - 40);
    await page.mouse.move(mk.x, mk.y);
    const st3 = await waitFor(page, () => !document.getElementById('story-tip').hidden);
    const tp = await page.evaluate(() => { const r = document.getElementById('story-tip').getBoundingClientRect(); return { x: r.left + Math.min(r.width / 2, 40), y: r.top + r.height / 2 }; });
    await page.mouse.move(tp.x, tp.y, { steps: 6 });
    await sleep(450);
    const st4 = await page.evaluate(() => !document.getElementById('story-tip').hidden);
    await page.mouse.move(5, 5, { steps: 3 });
    await sleep(450);
    const st5 = await page.evaluate(() => document.getElementById('story-tip').hidden);
    if (!st1 || !st2 || !st3 || !st4 || !st5) bad.push(`story tip: shown ${st1}, Esc hid it ${st2}, shown again ${st3}, kept on the tip ${st4}, gone after ${st5}`);
    notes.push('Esc hid the map tooltip (kept away on its country, back on another) and the story tip; the story tip held under the pointer and went after it left');
  } catch (e) {
    bad.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]);
  } finally {
    if (page._log.errors.length) bad.push('errors' + errNote(page));
    await page.close();
  }
  check('[p12-keys] U12-5: single-key shortcuts: K10\'s matcher (AZERTY Digit3, QWERTY Shift+Digit1, an Arabic layout\'s KeyR, Slash and Period, AZERTY\'s ! on Slash) and the switch (off: character keys do nothing, also in an exercise, unannounced; Space and the arrows act; no title or key cap advertises a dead key; stored); Esc dismisses the map tooltip (until the pointer leaves the country) and the story tip; the story tip can be hovered (E2b)',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  // halted, Esc acts only on the cover (the tips' branch comes after the halted one)
  const hp = await p12Open(ctx, 'p12-keys-halt', url, { view: VIEW.desktop, init: [[p12HaltInit]] });
  let hb = '';
  try {
    await hp.evaluate(() => window.ZedDebug.pause());
    await p12ExStart(hp, false, 'Keyboard check');
    await hp.evaluate(() => { window.__failAfter = window.ZedDebug.sim.day + 3; const X = window.ZedDebug.exercise; X.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }); X.commit(); });
    await waitFor(hp, () => window.ZedDebug.exercise.state.phase === 'ready');
    await hp.evaluate(() => window.ZedDebug.exercise.play(1));
    if (!await waitFor(hp, () => window.ZedDebug.exercise.state.halted, null, 30000)) throw new Error('no halt');
    const tips = await hp.evaluate(() => ({ map: document.getElementById('tooltip').hidden, story: document.getElementById('story-tip').hidden }));
    await hp.evaluate(() => { document.getElementById('story-tip').hidden = false; });
    await hp.keyboard.press('Escape');
    const after = await hp.evaluate(() => ({ story: document.getElementById('story-tip').hidden, cover: !document.getElementById('ex-halt').hidden, halted: window.ZedDebug.exercise.state.halted }));
    if (!tips.map || !tips.story || after.story || !after.cover || !after.halted) hb = JSON.stringify({ tips, after });
  } catch (e) { hb = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; } finally { await hp.close(); }
  check('[p12-keys] U12-5: halting an exercise hides both tips, and halted, Esc acts only on the cover (the tips\' branch comes after the halted one)', !hb, hb || 'tips hidden at the halt; Esc left a tip shown behind the cover alone');
  // focus not obscured (E8, WCAG 2.4.11) at 390 px and at 320 × 256 (400% zoom): the page, the setup drawer and the guide
  for (const [label, view] of [['390', VIEW.phone], ['320x256', { width: 320, height: 256, deviceScaleFactor: 1 }]]) {
    const p = await p12Open(ctx, `p12-focus-${label}`, url, { view });
    const res = [];
    let err = '';
    try {
      await p.evaluate(() => { window.ZedDebug.pause(); window.scrollTo(0, 0); document.activeElement && document.activeElement.blur(); });
      const a = await p12TabPass(p, null, 260);
      res.push(`page ${a.n} stops${a.bad.length ? ': ' + a.bad.slice(0, 4).join(', ') : ''}`);
      await p.evaluate(() => { window.scrollTo(0, 0); document.getElementById('btn-setup').click(); });
      await waitFor(p, () => !document.getElementById('setup').hidden);
      await p.evaluate(() => document.getElementById('setup').focus && document.getElementById('setup-close').focus());
      const b = await p12TabPass(p, '#setup', 120);
      res.push(`setup ${b.n} stops${b.bad.length ? ': ' + b.bad.slice(0, 4).join(', ') : ''}`);
      await p.keyboard.press('Escape');
      await p.evaluate(() => document.getElementById('btn-guide').click());
      await waitFor(p, () => !document.getElementById('guide').hidden);
      const g = await k4Guard(p);   // #g-real display: none first (plan section 4.6); restored after
      const c = await p12TabPass(p, '#guide', 200);
      await k4Unhide(p);
      res.push(`guide ${c.n} stops${c.bad.length ? ': ' + c.bad.slice(0, 4).join(', ') : ''}`);
      if (!g.ok) err = 'K4: the guide was not hidden';
      if (a.bad.length || b.bad.length || c.bad.length || a.n < 40 || b.n < 10 || c.n < 10) err = err || 'obscured or too few stops';
    } catch (e) { err = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; } finally {
      if (p._log.errors.length) err = err || 'errors' + errNote(p);
      await p.close();
    }
    check(`[p12-keys] U12-5: focus is never hidden at ${label === '390' ? '390 px' : '320 × 256 (400% zoom)'} (E8, WCAG 2.4.11): a Tab pass through the page, the setup drawer and the guide (#g-real hidden), each stop in view and not under the docked transport or a sticky head or foot`,
      !err, `${err ? err + '; ' : ''}${res.join('; ')}`);
  }
}

// U12-5 backwards (E8, WCAG 2.4.11; G3 review round 2): Shift+Tab, which a forward pass never tries (the browser centres a
// target it scrolls to going forwards, and only brings one to the nearest edge going backwards). (a) Up through the Table
// from its last row: every row header that takes focus is scrolled clear of the sticky column heads (the region's scroll
// padding, measured), at 1,440 × 900, 1,024 × 768, 720 × 450 (200% zoom; zombie mode and COVID-19-like), 390 × 844 and
// 320 × 256 (400% zoom). (b) On a phone, the page entered backwards from its end while the transport is still in the flow
// (Shift+Tab from the page's first stop, which wraps to its last control; focus() on that control, as entering from the
// browser's toolbar): the scroll docks the transport, and the focused control is not left under it.
const p12ShiftTab = async (page) => { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); };
async function p12FocusBack(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-keys] U12-5: focus going backwards (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, small = { width: 320, height: 256, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
  const tb = [], tn = [];
  const views = [['1440x900', { width: 1440, height: 900, deviceScaleFactor: 1 }, false], ['1024x768', { width: 1024, height: 768, deviceScaleFactor: 1 }, false],
    ['720x450', { width: 720, height: 450, deviceScaleFactor: 1 }, false], ['720x450', { width: 720, height: 450, deviceScaleFactor: 1 }, true], ['390x844', VIEW.phone, false], ['320x256', small, false]];
  for (const [label, view, P] of views) {
    const tag = `${P ? 'covid' : 'zombie'} ${label}`;
    const p = await p12Open(ctx, `p12-tableback-${tag.replace(' ', '-')}`, url, { view });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p11Load(p, P ? await p11Code(p, 'covid', '156', 1) : 'Z2-GBR-6-I02130A2045102');
      await p.evaluate(() => window.ZedDebug.runTo(70));
      await p.evaluate(() => { window.scrollTo(0, 0); if (document.getElementById('table-wrap').hidden) document.getElementById('btn-table').click(); });
      await p12Want(p, () => !document.getElementById('table-wrap').hidden && document.querySelectorAll('#country-table tbody button').length > 100, null, 'the Table did not open');
      await sleep(400);
      await p.evaluate(() => { const bs = document.querySelectorAll('#country-table tbody button'); bs[bs.length - 1].focus(); });
      await sleep(150);
      let n = 0;
      const hid = [];
      for (let k = 0; k < 240; k++) {
        await p12ShiftTab(p);
        await sleep(40);
        if (!await p.evaluate(() => !!(document.activeElement && document.activeElement.closest('#country-table tbody')))) break;
        n++;
        const o = await p.evaluate(P12_OBSCURED);
        if (!o.ok) hid.push(`${o.tag} ${o.out ? 'out of view' : 'under ' + o.covered + ' (' + o.at + ')'}`);
      }
      if (n < 150 || hid.length) tb.push(`${tag}: ${hid.length} of ${n} stops hidden${hid.length ? ': ' + hid.slice(0, 2).join(', ') : ''}`);
      tn.push(`${tag} ${n} stops`);
    } catch (e) { tb.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (p._log.errors.length) tb.push(`${tag}: errors` + errNote(p));
      await p.close();
    }
  }
  check('[p12-keys] U12-5: focus is never hidden going backwards (Shift+Tab) up through the Table from its last row, at 1,440 × 900, 1,024 × 768, 720 × 450 (zombie and COVID-19-like), 390 × 844 and 320 × 256: each row header in view and clear of the sticky column heads (E8, WCAG 2.4.11)',
    tb.length === 0, tb.slice(0, 4).join('; ') || tn.join(', '));
  const eb = [], en = [];
  for (const [label, view] of [['390x844', VIEW.phone], ['320x256', small]]) {
    const p = await p12Open(ctx, `p12-pageback-${label}`, url, { view });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p11Load(p, 'Z2-GBR-6-I02130A2045102');
      await p.evaluate(() => window.ZedDebug.runTo(70));
      // (1) the page at its top, focus on its first stop, then Shift+Tab: headless Chrome passes the document once, then wraps
      await p.evaluate(() => { window.scrollTo(0, 0); document.querySelector('.skip-link').focus(); });
      await sleep(400);
      const docked0 = await p.evaluate(() => document.body.classList.contains('transport-docked'));
      let o = null;
      for (let k = 0; k < 3 && !o; k++) {
        await p12ShiftTab(p);
        await sleep(500);
        if (await p.evaluate(() => !!document.activeElement && document.activeElement !== document.body)) o = await p.evaluate(P12_OBSCURED);
      }
      const docked1 = await p.evaluate(() => document.body.classList.contains('transport-docked'));
      if (docked0 || !docked1 || !o || !o.ok) eb.push(`${label}, Shift+Tab from the first stop: ${JSON.stringify({ docked0, docked1, o })}`);
      // (2) the page at its top, focus() on its last control
      await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
      await sleep(500);
      const last = await p.evaluate(() => {
        const els = [...document.querySelectorAll('a[href], button, input, select, textarea, [tabindex="0"]')].filter((e) => e.getClientRects().length && !e.disabled && !e.closest('[hidden], [inert], #guide, #setup, #help, #country, #endcard'));
        const e = els[els.length - 1]; e.focus(); return e.id || e.tagName.toLowerCase();
      });
      await sleep(600);
      const o2 = await p.evaluate(P12_OBSCURED);
      if (!o2.ok) eb.push(`${label}, focus() on the last control (#${last}) from the page's top: ${JSON.stringify(o2)}`);
      en.push(`${label}: ${o ? o.tag : 'nothing'} after Shift+Tab, #${last} after focus(), each in view above the docked transport`);
    } catch (e) { eb.push(`${label} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (p._log.errors.length) eb.push(`${label}: errors` + errNote(p));
      await p.close();
    }
  }
  check('[p12-keys] U12-5: on a phone (390 × 844, 320 × 256) the page entered backwards from its end while the transport is in the flow (Shift+Tab from the first stop; focus on the last control): the scroll docks the transport and the focused control is not left under it (E8, WCAG 2.4.11)',
    eb.length === 0, eb.slice(0, 4).join('; ') || en.join('; '));
}

// U12-5 (final review, MUST; WCAG 2.4.11): the setup drawer and the help are non-modal layers fixed over the page. With
// either open, Tab past its last control (on through the page, and round through the document's end) and Shift+Tab past its
// first never stop on a control hidden under it: keyboard focus that leaves the layer closes it, and focus stays where it
// went. Real Tab and Shift+Tab presses, both outputs, 1,440 × 900 and 390 × 844; P12_OBSCURED at every stop.
async function p12LayerFocus(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-keys] U12-5: focus leaving the setup drawer and the help (needs a file: --url)', false, opt.url); return; }
  const bad = [], notes = [];
  const LAYERS = { setup: { open: '#btn-setup', first: '#setup-close', last: '#btn-start' }, help: { open: '#btn-help', first: null, last: '#help-guide' } };   // (the help backwards: from where opening it put focus, the popover itself)
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    for (const [vl, view] of [['1440', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['390', VIEW.phone]]) {
      const p = await p12Open(ctx, `p12-layerfocus-${out}-${vl}`, pathToFileURL(file).href, { view });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        for (const [name, L] of Object.entries(LAYERS)) {
          for (const dir of ['forward', 'backward']) {
            const tag = `${out} ${vl} ${name} ${dir}`;
            await p.evaluate(() => { if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
            if (await p.evaluate((id) => document.getElementById(id).hidden, name)) await p12Press(p, L.open);
            await p12Want(p, (id) => !document.getElementById(id).hidden, name, `${tag}: the layer did not open`);
            await sleep(300);
            const from = dir === 'forward' ? L.last : L.first;
            if (from) await p.evaluate((q) => document.querySelector(q).focus(), from);
            await sleep(100);
            let n = 0, left = false;
            const hid = [];
            for (let k = 0; k < (dir === 'forward' ? 30 : 12); k++) {
              if (dir === 'forward') await p.keyboard.press('Tab'); else await p12ShiftTab(p);
              await sleep(60);
              const o = await p.evaluate(P12_OBSCURED);
              const st = await p.evaluate((id) => ({ inside: !!(document.activeElement && document.activeElement.closest('#' + id)), open: !document.getElementById(id).hidden }), name);
              if (!st.inside) left = true;
              if (o.none || o.zero) continue;
              n++;
              if (!o.ok) hid.push(`${o.tag} ${o.out ? 'out of view' : 'under ' + o.covered}${st.open ? ' (the ' + name + ' open)' : ''}`);
            }
            const still = await p.evaluate((id) => !document.getElementById(id).hidden, name);
            if (hid.length || !left || still) bad.push(`${tag}: ${hid.length} of ${n} stops hidden${hid.length ? ' (' + hid.slice(0, 3).join(', ') + ')' : ''}${!left ? '; focus never left it' : ''}${still ? '; still open after focus left' : ''}`);
            notes.push(`${tag} ${n} stops`);
            await p.evaluate((id) => { if (!document.getElementById(id).hidden) document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); }, name);
            await sleep(150);
          }
        }
      } catch (e) { bad.push(`${out} ${vl} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${out} ${vl}: errors` + errNote(p));
        await p.close();
      }
    }
  }
  check('[p12-keys] U12-5: with the setup drawer or the help open, Tab past its last control and Shift+Tab past its first never stop on a control hidden under it: keyboard focus that leaves the layer closes it (both outputs, 1,440 × 900 and 390 × 844; final review, WCAG 2.4.11)',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join(', '));
}

// U12-6: the Table as the map's equivalent, from the accessibility tree alone (CDP), against the page's own state.
async function p12AxTable(page) {
  const h = await page.$('#country-table');
  const snap = await page.accessibility.snapshot({ root: h, interestingOnly: false });
  const rows = [], head = [];
  const walk = (n, inRow) => {
    if (!n) return;
    if (n.role === 'row') {
      const cells = [];
      const cellWalk = (c) => { for (const k of c.children || []) { if (/^(cell|gridcell|rowheader|columnheader)$/.test(k.role)) cells.push({ role: k.role, name: (k.name || '').trim() }); else cellWalk(k); } };
      cellWalk(n);
      if (cells.length && cells.every((c) => c.role === 'columnheader')) head.push(...cells.map((c) => c.name)); else rows.push(cells);
      return;
    }
    for (const k of n.children || []) walk(k, inRow);
  };
  walk(snap, false);
  return { head, rows };
}
async function p12TableChecks(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-table] U12-6: the Table (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href;
  for (const P of [false, true]) {
    const page = await p12Open(ctx, `p12-table-${P ? 'covid' : 'zombie'}`, url, { view: VIEW.desktop });
    const bad = [], notes = [];
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      if (P) await p11Load(page, await p11Code(page, 'covid', '156', 1));
      await page.evaluate((d) => window.ZedDebug.runTo(d), P ? 90 : 160);
      // the day to ask about: the latest day whose 7 days before it saw a status change of the kind asked (zombie: fell;
      // pathogen: announced an outbreak)
      const task = await page.evaluate((pg) => {
        const D = window.ZedDebug, s = D.sim, w = D.world, ST = window.ZSim.STATUS, F = window.ZSim.FLAG.DENYING || 0;
        const is = (v, i) => (pg ? v.status[i] === ST.DETECTED && !(v.flags[i] & F) : v.status[i] === ST.FALLEN);
        for (let d = s.day; d >= 7; d--) {
          const a = s.dayView(d), b = s.dayView(d - 7), keys = [];
          for (let i = 0; i < w.n; i++) if (w.inhabited[i] && is(a, i) && !is(b, i)) keys.push(w.countries[i].name);
          if (keys.length) return { d, names: keys.sort() };
        }
        return null;
      }, P);
      if (!task) throw new Error('no week with a change to ask about');
      const want = P ? (await page.evaluate(() => window.ZSim.PATHOGEN.STATUS_LABEL[window.ZSim.STATUS.DETECTED])) : 'Fallen';
      await page.click('#btn-table');
      const read = async (d) => { await page.evaluate((x) => window.ZedDebug.view(x), d); await sleep(700); return p12AxTable(page); };
      const t1 = await read(task.d), t0 = await read(task.d - 7);
      // (Chrome's tree carries the rendered text: the heads and the status chips are upper case on screen, so names compare
      // without case)
      const hi = (t, h) => t.head.findIndex((x) => x.toLowerCase() === h.toLowerCase()), same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase();
      // (final review: a Status cell names the map's stage after the status, "Outbreak Spreading"; the task reads the status)
      const status = (x) => String(x || '').replace(/\s+(Trace|Spreading|Epidemic|Overrun|Widespread)$/i, '');
      const si = hi(t1, 'Status'), m0 = new Map(t0.rows.map((r) => [r[0] && r[0].name, r[si] && status(r[si].name)]));
      if (si < 0) throw new Error('no Status column in the tree: ' + t1.head.join(' | '));
      const got = t1.rows.filter((r) => r[si] && same(status(r[si].name), want) && !same(m0.get(r[0].name), want)).map((r) => r[0].name).sort();
      if (JSON.stringify(got) !== JSON.stringify(task.names)) bad.push(`(a) day ${task.d}: the tree says ${got.join(', ') || 'none'}, the page ${task.names.join(', ')}`);
      notes.push(`(a) "${want}" in the 7 days to day ${task.d}: ${got.length} countries, as the page`);
      // structure: every body row has one row header naming its country, then status, the figures and Measures
      const hdrOk = t1.rows.every((r) => r.length === t1.head.length && r[0].role === 'rowheader' && r.slice(1).every((c) => c.role === 'cell'));
      if (!hdrOk || !same(t1.head[t1.head.length - 1], 'Measures') || t1.rows.length < 190) bad.push(`structure: ${t1.rows.length} rows, heads ${t1.head.join(' | ')}, row headers ${hdrOk}`);
      // (b) the measures in force in a named country, against the page's flags (fog off: with the truth-only flags)
      const live = await page.evaluate(() => window.ZedDebug.sim.day);
      const tb = await read(live);
      const mi = hi(tb, 'Measures');
      const exp = await page.evaluate((pg) => {
        const D = window.ZedDebug, s = D.sim, w = D.world, v = s.dayView(s.day), ST = window.ZSim.STATUS, FL = window.ZSim.FLAG, T = (k) => window.ZTerms.t('pathogen', k);
        const sealDeg = (i) => w.landFrom[i + 1] - w.landFrom[i] + (w.seaFrom ? w.seaFrom[i + 1] - w.seaFrom[i] : 0);
        const airDeg = (i) => { let n = w.airFrom[i + 1] - w.airFrom[i]; for (let e = 0; e < w.airTo.length; e++) if (w.airTo[e] === i) n++; return n; };
        const out = {};
        for (let i = 0; i < w.n; i++) {
          if (!w.inhabited[i]) continue;
          const m = [], f = v.flags[i], st = v.status[i];
          if (sealDeg(i) && (f & FL.BORDER_CLOSED)) m.push('Borders sealed');
          if (airDeg(i) && (f & FL.AIR_CLOSED)) m.push(pg ? T('cp.chip.air') : 'Flights grounded');
          if (st === ST.LOCKDOWN) m.push(pg ? T('cp.chip.lockdown') : 'Martial law');
          if (st === ST.DETECTED && (f & FL.DENYING)) m.push(pg ? T('cp.chip.notAnnounced') : 'Denying');
          else if (st === ST.HIDDEN) m.push('Undetected');
          if (m.length >= 2) out[w.countries[i].name] = m.join(', ');
        }
        return out;
      }, P);
      const named = Object.keys(exp).sort()[0];
      const row = named ? tb.rows.find((r) => r[0].name === named) : null;
      if (!named || !row || !same(row[mi].name, exp[named])) bad.push(`(b) ${named || 'no country with two measures'}: the tree says "${row ? row[mi].name : '?'}", the page "${named ? exp[named] : ''}"`);
      notes.push(`(b) ${named}: "${row ? row[mi].name : ''}"`);
      // (c) the official count under fog, and the fog rule of Measures
      await page.evaluate(() => window.ZedDebug.setFog(true));
      await sleep(700);
      const tf = await p12AxTable(page);
      const zi = 3, cand = await page.evaluate(() => {   // (the fourth column: reported zombies, or reported active cases)
        const D = window.ZedDebug, w = D.world, v = D.obs.view(D.viewDay), out = [];
        for (let i = 0; i < w.n; i++) if (w.inhabited[i] && v.active[i] >= 1) out.push([w.countries[i].name, window.ZSim.fmtCount(Math.max(0, v.active[i]))]);
        return out.sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(0, 3);
      });
      for (const [nm, n] of cand) { const r = tf.rows.find((x) => x[0].name === nm); if (!r || !same(r[zi].name, n)) bad.push(`(c) ${nm}: the tree says ${r ? r[zi].name : '?'} under "${tf.head[zi]}", the page ${n}`); }
      const leak = tf.rows.filter((r) => /Denying|Undetected|Not announced/.test(r[mi] ? r[mi].name : '')).map((r) => r[0].name);
      if (!cand.length || leak.length) bad.push(`(c) fog: ${cand.length} reporting countries; truth-only measures shown for ${leak.slice(0, 3).join(', ')}`);
      notes.push(`(c) "${tf.head[zi]}" for ${cand.map((c) => c[0] + ' ' + c[1]).join(', ')}`);
      await page.evaluate(() => window.ZedDebug.setFog(false));
      // the selected row is the current one; the order holds while focus is in the table; the map's name names the viewed day
      await page.evaluate(() => { const b = document.querySelector('#country-table tbody tr button'); b.click(); });
      await sleep(300);
      const cur = await page.evaluate(() => { const r = document.querySelectorAll('#country-table tbody tr[aria-current="true"]'); return { n: r.length, sel: document.querySelectorAll('#country-table tbody tr[aria-selected]').length }; });
      if (cur.n !== 1 || cur.sel) bad.push(`aria-current: ${JSON.stringify(cur)}`);
      await page.evaluate(() => { const b = document.getElementById('cp-close'); if (b) b.click(); document.querySelector('#country-table tbody tr:nth-child(5) button').focus(); });
      const order = () => page.evaluate(() => [...document.querySelectorAll('#country-table tbody tr')].map((r) => r.getAttribute('data-key')).join(','));
      const o1 = await order();
      await page.evaluate(() => { window.ZedDebug.setSpeed(3); window.ZedDebug.play(); });
      await sleep(2500);
      await page.evaluate(() => window.ZedDebug.pause());
      const o2 = await order(), inT = await page.evaluate(() => document.getElementById('country-table').contains(document.activeElement));
      await page.evaluate(() => document.getElementById('btn-table').focus());
      await sleep(700);
      const o3 = await order();
      if (o1 !== o2 || !inT) bad.push(`the order moved while focus was in the table (${inT ? 'focus kept' : 'focus lost'})`);
      notes.push(`order held while focused${o3 !== o2 ? ', re-sorted once focus left' : ''}`);
      const vday = await page.evaluate(() => { const D = window.ZedDebug; D.view(D.sim.day - 30); return D.viewDay; });
      await sleep(200);
      const name = await page.evaluate(() => document.getElementById('map').getAttribute('aria-label'));
      if (!name.startsWith(`Day ${vday}`) || !name.endsWith('The Table button lists every country.')) bad.push(`the map's name after scrubbing back to day ${vday}: "${name.slice(0, 80)}"`);
      await page.evaluate(() => { const b = document.getElementById('btn-live'); if (b && !b.hidden) b.click(); });
      // the weekly tables: rows appended in place while playing (the same body, weeks only), the last day added on pause
      // (on a run that is still going: a fresh one at day 30 when this one has ended)
      await page.click('#btn-table');
      if (await page.evaluate(() => !!window.ZedDebug.sim.outcome)) {
        if (P) await p11Load(page, await p11Code(page, 'covid', '156', 2)); else await loadCode(page, 'Z2-GBR-6-I02130A2045102');
        await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.runTo(30); });
      }
      await page.evaluate(() => window.ZedDebug.select(window.ZedDebug.sim.events.find((e) => e.type === 'outbreak').key));
      await sleep(400);
      const wk = await page.evaluate(async () => {
        const D = window.ZedDebug, tl = document.querySelector('#tl-table tbody'), cp = document.querySelector('#cp-chart-table tbody');
        const days = (b) => [...b.rows].map((r) => +r.cells[0].textContent);
        const out = { tl0: !!tl, cp0: !!cp };
        if (!tl || !cp) return out;
        const before = tl.rows.length;
        D.setSpeed(3); D.play();
        await new Promise((r) => setTimeout(r, 2500));
        out.sameTl = document.querySelector('#tl-table tbody') === tl;
        out.sameCp = document.querySelector('#cp-chart-table tbody') === cp;
        out.playDays = days(tl);
        out.added = out.playDays.slice(before);
        D.pause();
        await new Promise((r) => setTimeout(r, 400));
        out.pauseDays = days(tl).slice(-2);
        out.day = D.sim.day;
        out.cpDays = days(document.querySelector('#cp-chart-table tbody')).slice(-2);
        out.caps = [document.querySelector('#tl-table caption').textContent, document.querySelector('#cp-chart-table caption').textContent];
        out.heads = [...document.querySelectorAll('#tl-table thead th')].map((t) => t.textContent);
        return out;
      });
      // (every row a later day than the one before it; the rows added while playing are weeks, days 0, 7, 14 …)
      const weekly = !!wk.playDays && wk.playDays.every((d, k, a) => k === 0 || d > a[k - 1]) && wk.added.length > 0 && wk.added.every((d) => d % 7 === 0);
      if (!wk.tl0 || !wk.cp0 || !wk.sameTl || !wk.sameCp || !weekly || wk.pauseDays[wk.pauseDays.length - 1] !== wk.day || wk.cpDays[wk.cpDays.length - 1] !== wk.day) bad.push(`weekly tables: ${JSON.stringify({ ...wk, playDays: (wk.playDays || []).slice(-4) })}`);
      notes.push(`weekly tables: "${(wk.caps || []).join('", "')}", heads ${(wk.heads || []).join(' | ')}`);
    } catch (e) {
      bad.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]);
    } finally {
      if (page._log.errors.length) bad.push('errors' + errNote(page));
      await page.close();
    }
    check(`[p12-table] U12-6: the Table is the map's equivalent (${P ? 'COVID-19-like pathogen mode' : 'zombie mode'}), from the accessibility tree alone: (a) which countries ${P ? 'announced an outbreak' : 'fell'} in the 7 days to a day, (b) the measures in force in a named country, (c) the official count under fog, each equal to the page's; row headers, Measures (no truth-only flag in fog), aria-current on the selected row, the order held while focus is inside, the map's name naming the viewed day, the weekly tables appended in place`,
      bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  }
  // phones: every column in #table-wrap's own scroller, which takes focus and is named; no horizontal page scroll
  const ph = await p12Open(ctx, 'p12-table-390', url, { view: VIEW.phone });
  let pb = '', pn = '';
  try {
    await ph.evaluate(() => window.ZedDebug.pause());
    await ph.click('#btn-table');
    await sleep(400);
    const s = await ph.evaluate(() => {
      const w = document.getElementById('table-wrap'), cap = document.getElementById(w.getAttribute('aria-labelledby'));
      const heads = [...document.querySelectorAll('#country-table thead th')].map((t) => t.getClientRects().length > 0 && getComputedStyle(t).display !== 'none');
      const cells = [...document.querySelector('#country-table tbody tr').children].map((t) => t.getClientRects().length > 0 && getComputedStyle(t).display !== 'none');
      return { tab: w.tabIndex, role: w.getAttribute('role'), name: cap ? cap.textContent : '', heads, cells, scroll: w.scrollWidth > w.clientWidth, page: document.documentElement.scrollWidth <= window.innerWidth };
    });
    pn = JSON.stringify({ ...s, heads: s.heads.length, cells: s.cells.length });
    if (s.tab !== 0 || s.role !== 'region' || s.name !== 'Countries' || s.heads.length !== 6 || s.heads.some((x) => !x) || s.cells.some((x) => !x) || !s.page) pb = pn;
  } catch (e) { pb = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; } finally { await ph.close(); }
  check('[p12-table] U12-6: on a phone (390 px) the Table keeps every column (6) inside #table-wrap, which takes focus (tabindex 0) and is a region named by the caption ("Countries"); the page does not scroll sideways (K19)', !pb, pb || pn);
}

// U12-7: forced colours (a Windows contrast theme, emulated): states, the map and key, focus, the sliders.
async function p12ForcedColours(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-forced] U12-7: forced colours (needs a file: --url)', false, opt.url); return; }
  const css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  // every selector whose rule suppresses the outline (outline: none), with the :focus part taken off: the controls to try
  const sup = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{[^{}]*outline:\s*none[^{}]*\}/g)].flatMap((m) => m[1].split(',')).map((s) => s.trim().replace(/:focus(-visible)?(:not\([^)]*\))?/g, '').replace(/\s+/g, ' ')).filter((s) => s && !/^(\*|)$/.test(s));
  const page = await p12Open(ctx, 'p12-forced', pathToFileURL(f.offline).href, { view: VIEW.desktop });
  const bad = [], notes = [];
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    const normalFill = await page.evaluate(() => { const p = document.querySelector('#map path.country.st-5, #map path.country[class*="st-"]') || document.querySelector('#map path.country'); return getComputedStyle(p).fill; });
    const fcdp = await page.createCDPSession();
    await fcdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await sleep(300);
    if (!await page.evaluate(() => window.matchMedia('(forced-colors: active)').matches)) throw new Error('forced colours were not emulated');
    const st = await page.evaluate(() => {
      const outl = (el) => { const c = getComputedStyle(el); return c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 1; };
      const pick = (q) => [...document.querySelectorAll(q)].filter((el) => el.getClientRects().length > 0);
      const states = pick('[aria-pressed="true"], [aria-selected="true"], [aria-checked="true"], [aria-current]:not([aria-current="false"])');
      const p = document.querySelector('#map path.country.st-5, #map path.country[class*="st-"]') || document.querySelector('#map path.country');
      return { n: states.length, missing: states.filter((el) => !outl(el)).map((el) => el.id || el.tagName.toLowerCase() + '.' + (el.className || '')).slice(0, 4),
        adjust: ['map', 'legend', 'timeline-svg', 'cp-chart', 'odds-bar'].map((id) => getComputedStyle(document.getElementById(id)).forcedColorAdjust), fill: getComputedStyle(p).fill };
    });
    if (!st.n || st.missing.length) bad.push(`pressed, selected, checked or current states without an outline: ${st.missing.join(', ') || 'none found'}`);
    if (st.adjust.some((a) => a !== 'none') || st.fill !== normalFill) bad.push(`the map and charts: forced-color-adjust ${st.adjust.join(', ')}, fill ${st.fill} (normal ${normalFill})`);
    notes.push(`${st.n} pressed/selected/checked/current states outlined; the map, key and charts keep their colours`);
    // focus: every control whose CSS suppresses the outline, and the sliders, the scrubber, the speed radios, the story markers,
    // each where it shows: the sliders in the open setup drawer, the page's controls with it closed, the guide's heads in the
    // open guide (#g-real hidden first, K4; its heads take focus from the index, tabindex -1). (The country chart and the odds
    // bar take no focus: aria-hidden graphics.)
    const focusOne = async (q) => {
      await page.keyboard.press('Shift');   // keyboard modality first, so a programmatic focus shows its ring as after a Tab
      return page.evaluate(async (sel) => {
        let el = null;
        try { el = [...document.querySelectorAll(sel)].find((x) => x.getClientRects().length > 0 && (x.tabIndex >= 0 || x.hasAttribute('tabindex')) && !x.closest('#g-real')); } catch (e) { return { sel, skip: 'bad selector' }; }
        if (!el) return { sel, skip: 'none shown' };
        el.focus();
        await new Promise((r) => setTimeout(r, 30));
        const c = getComputedStyle(el), on = document.activeElement === el && el.matches(':focus-visible');
        return { sel, on, ok: on && c.outlineStyle !== 'none' && parseFloat(c.outlineWidth) >= 1 };
      }, q);
    };
    const inGuide = (q) => /^(#guide|\.g-)/.test(q);
    const foc = [];
    await page.evaluate(() => { document.getElementById('btn-setup').click(); });
    await waitFor(page, () => !document.getElementById('setup').hidden);
    foc.push(await focusOne('#setup input[type="range"]'));
    await page.evaluate(() => { document.getElementById('setup-close').click(); });
    await waitFor(page, () => document.getElementById('setup').hidden);
    for (const q of [...new Set(sup.filter((s) => !inGuide(s)).concat(['#scrubber', '#speed [role="radio"]', '.story-marker']))]) foc.push(await focusOne(q));
    await page.evaluate(() => { document.getElementById('btn-guide').click(); });
    await waitFor(page, () => !document.getElementById('guide').hidden);
    const gk = await k4Guard(page);
    try { for (const q of [...new Set(sup.filter(inGuide).concat(['#guide-title']))]) foc.push(await focusOne(q)); } finally { await k4Unhide(page); }
    if (!gk.ok) bad.push('K4: the guide was not hidden');
    for (let k = 0; k < 3 && await page.evaluate(() => !document.getElementById('guide').hidden); k++) { await page.keyboard.press('Escape'); await sleep(100); }
    const failed = foc.filter((r) => r.skip || !r.ok);
    if (failed.length) bad.push(`focus not visible: ${failed.map((r) => r.sel + (r.skip ? ' (' + r.skip + ')' : r.on ? '' : ' (no :focus-visible)')).slice(0, 5).join(', ')}`);
    notes.push(`focus ring on ${foc.filter((r) => r.ok).length} of ${foc.length} controls (${foc.map((r) => r.sel).join(', ')})`);
    // the sliders: a CanvasText track border and a Highlight thumb (a clipped screenshot through K4's guard: the track's own pixels)
    await page.evaluate(() => { if (document.getElementById('setup').hidden) document.getElementById('btn-setup').click(); });
    await waitFor(page, () => !document.getElementById('setup').hidden);
    const box = await page.evaluate(() => { const i = document.querySelector('#setup input[type="range"]'); i.scrollIntoView({ block: 'center' }); const r = i.getBoundingClientRect(); return { x: r.left, y: r.top, width: r.width, height: r.height }; });
    const png = await k4Screenshot(page, { clip: box, encoding: 'binary' });
    const ink = p12PngInk(png);
    if (ink < 0.04) bad.push(`the slider is not visible in a contrast theme (${(ink * 100).toFixed(1)}% of its box differs from the background)`);
    notes.push(`the slider: ${(ink * 100).toFixed(1)}% of its box drawn`);
  } catch (e) {
    bad.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]);
  } finally {
    if (page._log.errors.length) bad.push('errors' + errNote(page));
    await page.close();
  }
  check('[p12-forced] U12-7: forced colours (forced-colors: active, the offline file): pressed, selected, checked and current states have a visible outline; the map, its key and the charts keep their colours; focus is visible on every control whose CSS suppresses the outline, the range sliders, the scrubber, the speed radios and the story markers; the sliders\' track and thumb stay visible',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
}
// The share of a PNG's pixels that differ from its first pixel (an uncompressed scan of the IDAT stream through zlib).
function p12PngInk(buf) {
  const { w, h, bpp, px } = p12PngPixels(buf);
  let diff = 0;
  for (let k = 0; k < w * h; k++) { for (let j = 0; j < Math.min(3, bpp); j++) if (Math.abs(px[k * bpp + j] - px[j]) > 40) { diff++; break; } }
  return diff / (w * h);
}
// A PNG's pixels: width, height, bytes per pixel and the unfiltered rows (G3 review: shared with the strain card's gauge check).
function p12PngPixels(buf) {
  const b = Buffer.from(buf);
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), depth = b[24], type = b[25];
  const parts = [];
  for (let o = 8; o < b.length;) { const len = b.readUInt32BE(o), t = b.toString('ascii', o + 4, o + 8); if (t === 'IDAT') parts.push(b.subarray(o + 8, o + 8 + len)); o += 12 + len; }
  const raw = inflateSync(Buffer.concat(parts));
  const bpp = (type === 6 ? 4 : type === 2 ? 3 : type === 0 ? 1 : 4) * (depth / 8), stride = w * bpp;
  const px = Buffer.alloc(h * stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? px[y * stride + x - bpp] : 0, up = y ? px[(y - 1) * stride + x] : 0, c = x >= bpp && y ? px[(y - 1) * stride + x - bpp] : 0;
      let v = line[x];
      if (ft === 1) v += a; else if (ft === 2) v += up; else if (ft === 3) v += (a + up) >> 1;
      else if (ft === 4) { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c; }
      px[y * stride + x] = v & 255;
    }
  }
  return { w, h, bpp, px };
}

// U12-8: text spacing, zoom and reduced motion, over U12-4's states in both modes (both outputs).
// WCAG 1.4.12's overrides, before the page's scripts: line height 1.5, letter spacing 0.12em, word spacing 0.16em, paragraph
// spacing 2em.
function p12Spacing() {
  const add = () => { const s = document.createElement('style'); s.id = 'p12-spacing'; s.textContent = '*{line-height:1.5!important;letter-spacing:0.12em!important;word-spacing:0.16em!important}p{margin-bottom:2em!important}'; document.head.appendChild(s); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', add); else add();
}
// Text cut off: an element that clips (overflow hidden or clip) whose own text runs past its box. Visually hidden text,
// #g-real, the held-out surfaces and aria-hidden graphics are not looked at.
const P12_CLIPPED = `(function () {
  const out = [];
  const name = (el) => el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\\s+/)[0] : '') + (el.parentElement && el.parentElement.id ? ' in #' + el.parentElement.id : '');
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('[hidden], #g-real, [data-p12-k4], .sr-only, svg, script, style, [aria-hidden="true"], #ex-halt[hidden]')) continue;
    const cs = getComputedStyle(el);
    const cx = cs.overflowX === 'hidden' || cs.overflowX === 'clip', cy = cs.overflowY === 'hidden' || cs.overflowY === 'clip';
    if (!cx && !cy) continue;
    if (cs.display === 'none' || cs.visibility !== 'visible' || !el.getClientRects().length) continue;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) continue;
    const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let cut = 0;
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      if (!n.textContent.trim()) continue;
      const p = n.parentElement;
      if (p !== el && p.closest('[hidden], .sr-only, [aria-hidden="true"]') ) continue;
      // text inside a scroller of its own below el is that scroller's, not el's
      let own = true;
      for (let a = p; a && a !== el; a = a.parentElement) { const s = getComputedStyle(a); if (/(auto|scroll|hidden|clip)/.test(s.overflowX + s.overflowY)) { own = false; break; } }
      if (!own) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      for (const q of rg.getClientRects()) {
        if (cx && (q.right > r.right + 1.5 || q.left < r.left - 1.5)) cut = Math.max(cut, Math.round(Math.max(q.right - r.right, r.left - q.left)));
        if (cy && (q.bottom > r.bottom + 1.5 || q.top < r.top - 1.5)) cut = Math.max(cut, Math.round(Math.max(q.bottom - r.bottom, r.top - q.top)));
      }
    }
    if (cut > 1) out.push(name(el) + ' ' + cut + 'px');
  }
  return [...new Set(out)];
})()`;
// One pass of U12-8 over U12-4's states (both modes, and the halt cover in both): `probe` reads each state.
async function p12StatePass(ctx, out, file, view, init, probe, label) {
  const res = { states: 0, bad: [], errors: [] };
  const url = pathToFileURL(file).href, cdp = await ctx.browser().target().createCDPSession();
  const scanner = (page) => {
    const sc = async (name) => { res.states++; const b = await probe(page, name); for (const x of b) res.bad.push(`${name}: ${x}`); };
    sc.fail = (name, e) => res.errors.push(`${name}: ${String(e && e.message ? e.message : e).split('\n')[0].slice(0, 120)}`);
    return sc;
  };
  try {
    for (const P of [false, true]) {
      const page = await p12Open(ctx, `p12-${label}-${out}-${P ? 'covid' : 'zombie'}`, url, { view, init });
      const sc = scanner(page);
      try { await p12AxeStates(page, ctx, cdp, P, sc, out === 'offline'); } catch (e) { sc.fail(P ? 'covid' : 'zombie', e); }
      const pe = page._log.errors.filter((x) => !P12_NETFAIL.test(x));
      if (pe.length) res.errors.push(`${P ? 'covid' : 'zombie'}: ${pe.slice(0, 2).join(' | ')}`);
      await page.close();
    }
    // (the halt cover, zombie and COVID-19-like, as U12-4 scans it; its own console.error is deliberate, package 10's U10-11)
    const hp = await p12Open(ctx, `p12-${label}-${out}-halt`, url, { view, init: init.concat([[p12HaltInit]]) });
    await p12AxeHalt(hp, scanner(hp));
    const herr = hp._log.errors.filter((x) => !/cannot continue|injected observer fault|official figures failed/.test(x) && !P12_NETFAIL.test(x));
    if (herr.length) res.errors.push(`halt: ${herr.slice(0, 2).join(' | ')}`);
    await hp.close();
  } finally { await cdp.detach().catch(() => {}); }
  return res;
}
// 1.4.10 (G3 review, findings 6 and 7): the page's width, and every element that scrolls sideways (overflow-x auto or scroll,
// which a vertical scroller such as the setup drawer also computes to) with more than its width to show; a scroller whose
// overflow is a table wider than it (the Table, the report's and the guide's table frames) is a data table's, exempt.
const P12_SIDEWAYS = () => {
  const scrollers = [];
  const name = (el) => el.id ? '#' + el.id : el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className ? '.' + el.className.trim().split(/\s+/)[0] : '') + (el.parentElement && el.parentElement.closest('[id]') ? ' in #' + el.parentElement.closest('[id]').id : '');
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('[hidden], #g-real, .sr-only, [aria-hidden="true"]')) continue;
    const cs = getComputedStyle(el);
    if (!/(auto|scroll)/.test(cs.overflowX) || el.scrollWidth <= el.clientWidth + 1 || cs.display === 'none' || cs.visibility !== 'visible' || !el.getClientRects().length) continue;
    if ([...el.querySelectorAll('table')].some((t) => t.getBoundingClientRect().width > el.clientWidth + 1)) continue;
    scrollers.push(`${name(el)} scrolls sideways (${el.scrollWidth} > ${el.clientWidth})`);
  }
  return { sw: document.documentElement.scrollWidth, iw: window.innerWidth, scrollers };
};
// G0's re-audit (1.4.12): the surfaces that clipped under the overrides before package 12 (E9, E18, E19), each checked by
// name wherever it shows: its text runs past neither its own box (when that clips) nor the box of an ancestor that clips.
const P12_NAMED_CLIP = ['#ts-humans', '#ts-fallen', '#ts-zombies', '#transport-status', '.board-row .name', '#cp-humans', '#cp-hidden'];
const P12_NAMED = `(function (sels) {
  const seen = {}, cut = [];
  const clips = (s) => /^(hidden|clip)$/.test(s.overflowX) || /^(hidden|clip)$/.test(s.overflowY);
  for (const q of sels) {
    for (const el of document.querySelectorAll(q)) {
      if (el.closest('[hidden], [aria-hidden="true"], .sr-only') || !el.getClientRects().length || !el.textContent.trim()) continue;
      const cs = getComputedStyle(el);
      if (cs.visibility !== 'visible') continue;
      seen[q] = (seen[q] || 0) + 1;
      let worst = 0;
      if (clips(cs)) worst = Math.max(worst, el.scrollWidth - el.clientWidth, el.scrollHeight - el.clientHeight);
      let box = null;
      for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) if (clips(getComputedStyle(a))) { box = a.getBoundingClientRect(); break; }
      if (box) {
        const rg = document.createRange(); rg.selectNodeContents(el);
        for (const r of rg.getClientRects()) worst = Math.max(worst, r.right - box.right, box.left - r.left, r.bottom - box.bottom, box.top - r.top);
      }
      if (worst > 1.5) cut.push(q + ' ' + Math.round(worst) + 'px');
    }
  }
  return { seen, cut: [...new Set(cut)] };
})`;
async function p12SpacingZoom(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-spacing] U12-8: text spacing and zoom (needs a file: --url)', false, opt.url); return; }
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    // text spacing at 1,440, 1,024 and 390 px: nothing clipped (and G0's named surfaces checked wherever they show). (G3
    // review: 1,024 px, in the 1,000–1,240 px band where the masthead's standfirst shows beside the brand and lost its end;
    // and the about-the-data note and what K4's guard hides by text only are looked at too, after k4Release)
    for (const [w, view] of [['1440', VIEW.desktop], ['1024', VIEW.tablet], ['390', VIEW.phone]]) {
      const seen = {};
      const r = await p12StatePass(ctx, out, file, view, [[p12Spacing]], async (page) => {
        await k4Guard(page);
        await k4Release(page);
        try {
          const named = await page.evaluate(`${P12_NAMED}(${JSON.stringify(P12_NAMED_CLIP)})`);
          for (const [q, n] of Object.entries(named.seen)) seen[q] = (seen[q] || 0) + n;
          return (await page.evaluate(P12_CLIPPED)).concat(named.cut.map((x) => 'named ' + x));
        } finally { await k4Unhide(page); }
      }, `spacing-${w}`);
      // (each named surface must have been seen in some state of the pass; #transport-status shows at both widths, the tiles'
      // sub-lines, the board's names and the country panel's figures too, #cp-hidden in pathogen mode's country panel)
      const unseen = P12_NAMED_CLIP.filter((q) => !seen[q]);
      check(`[p12-spacing] U12-8: under WCAG 1.4.12's text-spacing overrides no text is clipped, on the ${out === 'offline' ? 'offline file' : 'fragment (preview.html)'} at ${w} px, over U12-4's states in both modes`,
        r.bad.length === 0 && r.errors.length === 0 && unseen.length === 0 && r.states === (out === 'offline' ? 39 : 37), `${r.states} states; G0's surfaces (E9, E18, E19) seen: ${P12_NAMED_CLIP.map((q) => `${q} ${seen[q] || 0}`).join(', ')}${r.bad.length ? '; CLIPPED: ' + [...new Set(r.bad)].slice(0, 6).join('; ') : ''}${r.errors.length ? '; FAILED: ' + r.errors.slice(0, 3).join('; ') : ''}`);
    }
    // 200% (720 × 450, 640 × 400) and 400% (320 × 256) zoom: no horizontal scroll, of the page or (G3 review) of any scroller
    // in it, a dialog's or a sheet's own included, but for a data table's (WCAG 1.4.10's two-dimensional exception)
    for (const [w, view] of [['720x450', { width: 720, height: 450, deviceScaleFactor: 1 }], ['640x400', { width: 640, height: 400, deviceScaleFactor: 1 }], ['320x256', { width: 320, height: 256, deviceScaleFactor: 1 }]]) {
      const r = await p12StatePass(ctx, out, file, view, [], async (page) => {
        const m = await page.evaluate(P12_SIDEWAYS);
        return (m.sw > m.iw ? [`scrollWidth ${m.sw} > ${m.iw}`] : []).concat(m.scrollers);
      }, `zoom-${w}`);
      check(`[p12-spacing] U12-8: at ${w.replace('x', ' × ')} (${w === '320x256' ? '400%' : '200%'} zoom) the ${out === 'offline' ? 'offline file' : 'fragment (preview.html)'} has no horizontal scroll, of the page or of any scroller in it but a data table's, over U12-4's states in both modes`,
        r.bad.length === 0 && r.errors.length === 0 && r.states === (out === 'offline' ? 39 : 37), `${r.states} states${r.bad.length ? '; ' + r.bad.slice(0, 6).join('; ') : ''}${r.errors.length ? '; FAILED: ' + r.errors.slice(0, 3).join('; ') : ''}`);
    }
  }
}
// Reduced motion (offline file): after the E-fix interactions no animation runs, and no scroll call asks for smooth.
function p12ScrollWatch() {
  window.__p12smooth = [];
  const wrap = (o, k) => { const f = o[k]; if (!f) return; o[k] = function (...a) { const x = a[0]; if (x && typeof x === 'object' && x.behavior === 'smooth') window.__p12smooth.push(k); return f.apply(this, a); }; };
  wrap(Element.prototype, 'scrollIntoView'); wrap(Element.prototype, 'scrollTo'); wrap(Element.prototype, 'scrollBy'); wrap(window, 'scrollTo'); wrap(window, 'scrollBy'); wrap(window, 'scroll');
}
async function p12Reduced(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-spacing] U12-8: reduced motion (needs a file: --url)', false, opt.url); return; }
  const bad = [], seen = [];
  for (const view of [VIEW.desktop, VIEW.phone]) {
    const page = await p12Open(ctx, `p12-reduced-${view.width}`, pathToFileURL(f.offline).href, { view, init: [[p12ScrollWatch]] });
    try {
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.evaluate(() => window.ZedDebug.pause());
      const anim = async (what) => { await sleep(120); const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length); seen.push(`${what} ${n}`); if (n) bad.push(`${view.width} ${what}: ${n} animations`); };
      const mk = await page.evaluate(() => { const b = document.querySelector('#story-bar .story-marker'); b.scrollIntoView(); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
      await page.mouse.move(mk.x, mk.y);
      await anim('story tip');
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.ZedDebug.select('076'));
      await anim('country panel or sheet');
      await page.evaluate(() => document.getElementById('cp-close').click());
      await page.click('#btn-table');
      await anim('Table');
      await page.click('#btn-table');
      await page.evaluate(() => document.getElementById('btn-guide').click());
      await page.evaluate(() => { const b = document.querySelector('#guide-toc button'); if (b) b.click(); });
      await anim('guide and its index');
      await page.keyboard.press('Escape');
      for (let k = 0; k < 25; k++) await page.keyboard.press('Tab');
      await anim('focus scrolled into view');
      const sm = await page.evaluate(() => window.__p12smooth.slice());
      if (sm.length) bad.push(`${view.width}: smooth scroll calls ${sm.join(', ')}`);
    } catch (e) { bad.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (page._log.errors.length) bad.push('errors' + errNote(page));
      await page.close();
    }
  }
  check('[p12-spacing] U12-8: with prefers-reduced-motion: reduce (the offline file, 1,440 and 390 px), after the story tip, a country panel (the phone\'s sheet), the Table, the guide\'s index and focus moving, document.getAnimations() is empty and no scroll call asks for smooth',
    bad.length === 0, bad.slice(0, 4).join('; ') || seen.join(', '));
}

// ---------------------------------------------------------------- package 12, G3 review round 1 (builder A)
// The review's findings that a check can show, each where it shows (each of these failed before its fix): the map's name on
// the day on screen (E5), the Regions rows' names (E22), the fields' status lines (E10), the setup drawer's Start on a short
// screen (E21), the tiles' row (E19), the phone Table's first view (E5), the offline help's heading (K20), the strain card's
// gauge (E3), and U12-1's E5 key mapping. Pathogen mode runs the COVID-19-like preset only (K4); no screenshot is kept.

// E5 (WCAG 1.1.1): the map's name names the day on screen wherever the run stops: paused at a day that is not a tenth day,
// after a step, and at each turn's end of an exercise (a zombie Country cell, a COVID-19-like International cell).
async function p12MapDay(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-table] U12-6: the map\'s name and the day on screen (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, bad = [], notes = [];
  const named = (page) => page.evaluate(() => { const D = window.ZedDebug, m = (document.getElementById('map').getAttribute('aria-label') || '').match(/^Day (\d+)\b/); return { day: D.viewDay, live: D.sim.day, named: m ? +m[1] : null }; });
  for (const P of [false, true]) {
    const tag = P ? 'covid' : 'zombie';
    const page = await p12Open(ctx, `p12-mapday-${tag}`, url, { view: VIEW.desktop });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      if (P) await p11Load(page, await p11Code(page, 'covid', '156', 1));
      await page.evaluate(() => { window.ZedDebug.setSpeed(3); window.ZedDebug.play(); });
      if (!await waitFor(page, () => window.ZedDebug.sim.day >= 23, null, 20000)) throw new Error('the run did not play');
      await page.evaluate(() => window.ZedDebug.pause());
      if (await page.evaluate(() => window.ZedDebug.sim.day % 10 === 0)) await page.click('#btn-step');
      await sleep(150);
      const a = await named(page);
      await page.click('#btn-step');
      await sleep(150);
      const b = await named(page);
      if (a.named !== a.day || a.day % 10 === 0) bad.push(`${tag}: paused at day ${a.day}, the name says day ${a.named}`);
      if (b.named !== b.day || b.day !== a.day + 1) bad.push(`${tag}: stepped to day ${b.day}, the name says day ${b.named}`);
      const turns = [];
      await p12ExStart(page, P, 'Map name check');
      for (let week = 1; week <= 2; week++) {
        await p12ExTurn(page, week);
        await sleep(150);
        const x = await named(page);
        turns.push(`${x.live} named ${x.named}`);
        if (x.named !== x.live || x.day !== x.live) bad.push(`${tag}: turn ${week} ended at day ${x.live}, the name says day ${x.named}`);
      }
      notes.push(`${tag}: paused at ${a.day} named ${a.named}, stepped to ${b.day} named ${b.named}, turns' ends ${turns.join(', ')}`);
    } catch (e) { bad.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (page._log.errors.length) bad.push(tag + ': errors' + errNote(page));
      await page.close();
    }
  }
  check('[p12-table] U12-6: the map\'s name names the day on screen wherever the run stops: paused at a day that is not a tenth day, after a step, and at each turn\'s end of an exercise (zombie Country cell, COVID-19-like International cell)',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
}

// E22 (WCAG 2.5.3, 1.3.1): a Regions row's name starts with the region's name and holds every figure the row shows, in the
// row's order (its population, its count, each chip's day, a chip's "D12" read as "day 12"): pathogen mode's rows and the
// fog's rows in both modes (zombie mode's truth rows too, as before).
async function p12RegionNames(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-names] E22: the Regions rows\' names (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, bad = [], notes = [];
  const read = (page) => page.evaluate(() => [...document.querySelectorAll('#cp-regions-list button.rg-row')].filter((b) => b.getClientRects().length).map((b) => {
    const vis = b.innerText.replace(/\bD(\d+)\b/g, 'day $1'), name = b.getAttribute('aria-label') || '', nums = (t) => t.match(/\d+(?:[.,]\d+)*/g) || [];
    const v = nums(vis), n = nums(name);
    let k = 0;
    for (const x of n) if (k < v.length && x === v[k]) k++;
    const rn = (b.querySelector('.rg-name') || {}).textContent || '';
    return { ok: k === v.length && !!rn && name.startsWith(rn), r: b.getAttribute('data-r'), v: v.join(' '), n: n.join(' ') };
  }));
  for (const [P, fog] of [[false, false], [false, true], [true, false], [true, true]]) {
    const tag = `${P ? 'covid' : 'zombie'}${fog ? ' fog' : ''}`;
    const page = await p12Open(ctx, `p12-rgnames-${tag.replace(' ', '-')}`, url, { view: VIEW.desktop });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      if (P) await p11Load(page, await p11Code(page, 'covid', '156', 1));
      await page.evaluate((pg) => window.ZedDebug.runTo(pg ? 120 : 90), P);
      // (fog stated each time: the preference is kept in the context's storage)
      await page.evaluate((x) => window.ZedDebug.setFog(x), fog);
      await page.evaluate((pg) => window.ZedDebug.select(pg ? '156' : '076'), P);
      await sleep(700);
      const rows = await read(page);
      const off = rows.filter((x) => !x.ok);
      if (rows.length < 5 || off.length) bad.push(`${tag}: ${rows.length} rows, ${off.length} names without the row's figures${off.length ? ` (region ${off[0].r}: shows ${off[0].v}; name ${off[0].n})` : ''}`);
      notes.push(`${tag}: ${rows.length} rows`);
    } catch (e) { bad.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (page._log.errors.length) bad.push(tag + ': errors' + errNote(page));
      await page.close();
    }
  }
  check('[p12-names] E22 (WCAG 2.5.3, 1.3.1): every Regions row\'s name starts with the region\'s name and holds the figures the row shows, in its order (the population, the count, each chip\'s day), in zombie and COVID-19-like mode, fog off and on',
    bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
}

// E10 (WCAG 3.3.1, 3.3.2, 4.1.3): the fields' status lines. The seed's format is stated before anything is typed (its
// field's visible description, in the help look); while the value is not valid its status line says so in words, written
// once, not on every keystroke, and the field is marked by more than colour, under forced colours too; the "kept" message
// goes when the seed or the scenario is set from elsewhere (G3 review round 2); a scenario code's refusal stays while the
// field keeps its error state, Copy included, and goes with it; the search's "No country matches." starts under its field,
// at every width.
async function p12FieldLines(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-status] E10: the fields\' status lines (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, RULE = 'A seed is 1 to 7 letters or digits.', BAD = 'That scenario code is not valid.';
  const SEED_BAD = 'That seed is not valid: use 1 to 7 letters or digits.';
  const seed = [], code = [], notes = [], mark = [], rest = [];
  const page = await p12Open(ctx, 'p12-fields', url, { view: VIEW.desktop });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p12Press(page, '#btn-setup');
    await p12Want(page, () => !document.getElementById('setup').hidden, null, 'the setup did not open');
    // (G3 review round 2: the format is the field's description, #seed-rule, in the drawer's help look (a slider's line's
    // colour, regular weight, no bar); the status line, #seed-status, has words only for a message, and while the value is
    // not valid its words say so, so the two states differ in text, not only in colour)
    const line = () => page.evaluate(() => {
      const s = document.getElementById('seed-status'), u = document.getElementById('seed-rule'), i = document.getElementById('seed-input'), r = s.getBoundingClientRect();
      const ur = u ? u.getBoundingClientRect() : { width: 0, height: 0 }, cu = u ? getComputedStyle(u) : null, help = document.querySelector('#strain-sliders .slider-row > .help');
      const d = (i.getAttribute('aria-describedby') || '').split(/\s+/);
      return { text: s.textContent, shown: r.width > 40 && r.height > 8, err: s.classList.contains('is-error'), inv: i.getAttribute('aria-invalid') === 'true',
        rule: u ? u.textContent : null, ruleShown: ur.width > 40 && ur.height > 8,
        helpLook: !!cu && !!help && cu.color === getComputedStyle(help).color && +cu.fontWeight < 600 && parseFloat(cu.borderInlineStartWidth || '0') === 0 && parseFloat(cu.fontSize) <= 13,
        desc: d.includes('seed-rule') && d.includes('seed-status'), writes: (window.__p12w || []).length };
    });
    const s0 = await line();
    if (s0.rule !== RULE || !s0.ruleShown || !s0.helpLook || s0.text || s0.shown || s0.err || !s0.desc) seed.push(`before any input: ${JSON.stringify(s0)}`);
    // typing "abc!defg": the value turns invalid at "!" and stays so; the line says it is not valid, written once
    await page.evaluate(() => { const s = document.getElementById('seed-status'); window.__p12w = []; new MutationObserver(() => { if (s.textContent) window.__p12w.push(s.textContent); }).observe(s, { childList: true, characterData: true, subtree: true }); const i = document.getElementById('seed-input'); i.value = ''; i.focus(); });
    await page.keyboard.type('abc!defg', { delay: 130 });
    await sleep(300);
    const s1 = await line();
    if (s1.writes !== 1 || s1.text !== SEED_BAD || !s1.shown || !s1.err || !s1.inv || s1.rule !== RULE) seed.push(`after typing "abc!defg": ${JSON.stringify(s1)}`);
    // valid again ("abc"): the message goes (an empty line is not said), the format stays, and nothing more is said
    for (let k = 0; k < 5; k++) await page.keyboard.press('Backspace');
    await sleep(300);
    const s2 = await line();
    if (s2.writes !== 1 || s2.text || s2.err || s2.inv || s2.rule !== RULE || s2.text === s1.text) seed.push(`valid again: ${JSON.stringify(s2)}`);
    notes.push(`seed: format "${s0.rule}" in the help look, line empty before any input; "${s1.text}" written ${s1.writes} time${s1.writes === 1 ? '' : 's'} while "abc!defg" was typed, error ${s1.err}; line empty again at "abc"`);
    // the scenario code: refused, then Copy (a clipboard that keeps the text), then a change in the form replaces the words
    await p12Clip(page, 'keep');
    const cs = () => page.evaluate(() => { const s = document.getElementById('code-status'), i = document.getElementById('code-input'); return { text: s.textContent, err: s.classList.contains('is-error'), inv: i.getAttribute('aria-invalid') === 'true' }; });
    await page.evaluate(() => { const i = document.getElementById('code-input'); i.focus(); i.value = 'not-a-code'; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('code-load').click(); });
    await sleep(300);
    const c0 = await cs();
    await page.evaluate(() => document.getElementById('code-copy').click());
    await sleep(400);
    const c1 = await cs();
    await page.evaluate(() => { document.getElementById('code-input').blur(); const m = document.getElementById('month-select'); m.value = m.value === '5' ? '6' : '5'; m.dispatchEvent(new Event('change', { bubbles: true })); });
    await sleep(300);
    const c2 = await cs();
    if (c0.text !== BAD || !c0.err || !c0.inv) code.push(`refused: ${JSON.stringify(c0)}`);
    if (!c1.inv || !c1.err || !c1.text.includes(BAD) || !/^Copied\.|^Selected/.test(c1.text)) code.push(`Copy on the refused field: ${JSON.stringify(c1)}`);
    if (c2.inv || c2.err || c2.text) code.push(`the field replaced by the scenario's code: ${JSON.stringify(c2)}`);
    notes.push(`code: "${c0.text}", Copy "${c1.text}" (error ${c1.err}, field invalid ${c1.inv}), replaced: line "${c2.text}", field invalid ${c2.inv}`);
    // (G3 review round 2, WCAG 1.4.1, F81) the seed field in error is marked by more than colour, and so under forced
    // colours too (which repaint every border in one system colour and drop a box-shadow): its border's widths change, and
    // its line's words
    const look = () => page.evaluate(() => { const c = getComputedStyle(document.getElementById('seed-input')); return { top: c.borderTopWidth, start: c.borderLeftWidth, colour: c.borderTopColor, shadow: c.boxShadow, line: document.getElementById('seed-status').textContent }; });
    const fcdp = await page.createCDPSession();
    for (const forced of [false, true]) {
      if (forced) {
        await fcdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
        await sleep(300);
        if (!await page.evaluate(() => window.matchMedia('(forced-colors: active)').matches)) throw new Error('forced colours were not emulated');
      }
      await page.evaluate(() => { const i = document.getElementById('seed-input'); i.focus(); i.select(); });
      await page.keyboard.type('ab', { delay: 60 });
      await sleep(300);
      const ok = await look();
      await page.keyboard.type('!', { delay: 60 });
      await sleep(300);
      const no = await look();
      const tag = forced ? 'forced colours' : 'default colours';
      if ((ok.top === no.top && ok.start === no.start) || ok.line === no.line) mark.push(`${tag}: valid ${JSON.stringify(ok)}; not valid ${JSON.stringify(no)}`);
      notes[2] = (notes[2] ? notes[2] + '; ' : '') + `${tag}: border ${ok.top}/${ok.start} valid, ${no.top}/${no.start} not valid, line "${ok.line}" then "${no.line}"`;
      await page.keyboard.press('Backspace');
      await sleep(200);
    }
    await fcdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
    await fcdp.detach().catch(() => {});
    // (G3 review round 2, WCAG 3.3.2, 1.3.1) the "kept" message, the field's description, goes as soon as the seed or the
    // scenario is set from anywhere else: a scenario code loaded (Enter) with another seed, the drawer closed and opened,
    // another strain, New seed; so the line never names a seed the field does not hold
    const kept = async () => {
      await page.evaluate(() => { const i = document.getElementById('seed-input'); i.focus(); i.select(); });
      await page.keyboard.type('abc!', { delay: 60 });
      await page.keyboard.press('Tab');
      await sleep(300);
      return page.evaluate(() => document.getElementById('seed-status').textContent);
    };
    const now = () => page.evaluate(() => ({ line: document.getElementById('seed-status').textContent, field: document.getElementById('seed-input').value, open: !document.getElementById('setup').hidden }));
    const steps = [
      ['a scenario code loaded with Enter', async () => { await page.evaluate(() => { const i = document.getElementById('code-input'); i.focus(); i.select(); }); await page.keyboard.type('Z2-GBR-6-I02130A2045102', { delay: 10 }); await page.keyboard.press('Enter'); }],
      ['the drawer closed and opened', async () => { await p12Press(page, '#setup-close'); await p12Press(page, '#btn-setup'); }],
      ['another strain', async () => { await page.evaluate(() => { const r = [...document.querySelectorAll('#preset-options input[name="preset"]:not(:checked):not(:disabled)')][0]; r.click(); }); }],
      ['New seed', async () => { await p12Press(page, '#seed-reroll'); }],
    ];
    for (const [what, act] of steps) {
      const before = await kept();
      await act();
      await sleep(300);
      const after = await now();
      if (!/kept/.test(before) || after.line || !after.open) rest.push(`${what}: before "${before}", after ${JSON.stringify(after)}`);
      notes[3] = (notes[3] ? notes[3] + '; ' : '') + `${what}: "${before}" then "${after.line}" (field ${after.field})`;
    }
  } catch (e) { seed.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
    if (page._log.errors.length) seed.push('errors' + errNote(page));
    await page.close();
  }
  check('[p12-status] E10 (WCAG 3.3.1, 3.3.2, 4.1.3): the seed\'s format is stated before anything is typed, as the field\'s visible description in the drawer\'s help look; while the value is not valid its status line says so in words ("That seed is not valid", in the error style), written once, not on every keystroke, and the words go when the value is valid again',
    seed.length === 0, seed.slice(0, 3).join('; ') || notes[0]);
  check('[p12-status] E10 (WCAG 1.4.1, F81): the seed field in error is marked by more than colour: its border\'s widths and its line\'s words change, with default colours and under forced colours',
    mark.length === 0 && seed.every((x) => !/^threw/.test(x)) && !!notes[2], mark.slice(0, 2).join('; ') || notes[2] || 'not reached');
  check('[p12-status] E10 (WCAG 3.3.2, 1.3.1): the seed\'s "kept" message goes when the seed or the scenario is set from anywhere else (a scenario code loaded, the drawer closed and opened, another strain, New seed), so the field\'s description never names a seed it does not hold',
    rest.length === 0 && seed.every((x) => !/^threw/.test(x)) && !!notes[3], rest.slice(0, 2).join('; ') || notes[3] || 'not reached');
  check('[p12-status] E10 (WCAG 3.3.1): a refused scenario code keeps its refusal while the field keeps its error state, Copy included ("Copied." or "Selected" said with it), and the refusal goes when the field is valid again',
    code.length === 0, code.slice(0, 3).join('; ') || notes[1] || '');
  // the search's line under its field
  const sb = [], sn = [];
  for (const [w, view] of [['1440', VIEW.desktop], ['1024', VIEW.tablet], ['720', { width: 720, height: 900, deviceScaleFactor: 1 }], ['390', VIEW.phone]]) {
    const p = await p12Open(ctx, `p12-search-${w}`, url, { view });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p.evaluate(() => { const i = document.getElementById('country-search'); i.scrollIntoView({ block: 'center' }); i.focus(); i.value = 'Xyzzyq'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); });
      await sleep(400);
      const g = await p.evaluate(() => { const i = document.getElementById('country-search').getBoundingClientRect(), s = document.getElementById('search-status'), r = s.getBoundingClientRect(); return { il: Math.round(i.left), ib: Math.round(i.bottom), sl: Math.round(r.left), st: Math.round(r.top), text: s.textContent }; });
      if (g.text !== 'No country matches.' || Math.abs(g.sl - g.il) > 2 || g.st < g.ib - 1 || g.st - g.ib > 30) sb.push(`${w} px: field at x ${g.il} (bottom ${g.ib}), line at x ${g.sl} (top ${g.st}) "${g.text}"`);
      sn.push(`${w} px: x ${g.sl} under ${g.il}, ${g.st - g.ib} px below`);
    } catch (e) { sb.push(`${w} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (p._log.errors.length) sb.push(w + ': errors' + errNote(p));
      await p.close();
    }
  }
  check('[p12-status] E10: the search\'s "No country matches." starts under its field, at 1,440, 1,024, 720 and 390 px', sb.length === 0, sb.slice(0, 4).join('; ') || sn.join('; '));
}

// E21, E19, E5, K20, E3: the setup drawer's Start never over its sticky head, the tiles' row at one height through a run,
// the phone Table's first view, the offline help's heading, the strain card's gauge.
async function p12Presentation(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-present] the review\'s presentation checks (needs a file: --url)', false, opt.url); return; }
  // E21 (WCAG 1.4.10, 2.4.11, 2.5.8): the drawer scrolled to its end on short screens (400% zoom of 1,280 × 1,024 and of
  // 1,920 × 1,080, a phone held sideways, a desktop): its head's title and Close take the pointer there, and Start does; at
  // its top the stuck Start stands on the cover (a point under it is the cover's)
  const db = [], dn = [];
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    for (const [w, h] of [[320, 256], [480, 270], [390, 300], [1440, 900]]) {
      const p = await p12Open(ctx, `p12-drawer-${out}-${w}`, pathToFileURL(file).href, { view: { width: w, height: h, deviceScaleFactor: 1 } });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        await p12Press(p, '#btn-setup');
        await p12Want(p, () => !document.getElementById('setup').hidden, null, 'the setup did not open');
        await sleep(500);
        const r = await p.evaluate(async () => {
          const d = document.getElementById('setup'), st = document.getElementById('btn-start'), two = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
          const at = (el, dy = 0) => { const b = el.getBoundingClientRect(), e = document.elementFromPoint(b.left + b.width / 2, dy ? b.bottom + dy : b.top + b.height / 2); return e === el || el.contains(e) ? 'self' : e ? (e.id || e.className || e.tagName) : 'none'; };
          d.scrollTop = 0; await two(); await two();
          const scrolls = d.scrollHeight > d.clientHeight + 8, under = scrolls ? at(st, 6) : 'drawer-cover';
          d.scrollTop = d.scrollHeight; await two(); await two();
          return { scrolls, under, close: at(document.getElementById('setup-close')), title: at(document.getElementById('setup-title')), start: at(st) };
        });
        if (r.close !== 'self' || r.title !== 'self' || r.start !== 'self' || r.under !== 'drawer-cover') db.push(`${out} ${w}×${h}: ${JSON.stringify(r)}`);
        dn.push(`${out} ${w}×${h} ok`);
      } catch (e) { db.push(`${out} ${w}×${h} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) db.push(`${out} ${w}: errors` + errNote(p));
        await p.close();
      }
    }
  }
  check('[p12-present] E21: the setup drawer scrolled to its end at 320 × 256, 480 × 270, 390 × 300 and 1,440 × 900 (both outputs): its title, its Close and Start each take the pointer, so Start never covers the sticky head; at its top the stuck Start stands on the cover',
    db.length === 0, db.slice(0, 4).join('; ') || dn.length + ' views');
  // E19: the tiles' row keeps one height through a zombie demo run (fog off and on) at 1,100–1,600 px, so the map, the
  // transport and the timeline never move down mid-run
  const url = pathToFileURL(f.preview).href, tb = [], tn = [];
  for (const w of [1100, 1280, 1366, 1439, 1440, 1600]) {
    const p = await p12Open(ctx, `p12-tiles-${w}`, url, { view: { width: w, height: 800, deviceScaleFactor: 1 } });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      for (const fog of [false, true]) {
        await p.evaluate((x) => { window.ZedDebug.setFog(x); window.ZedDebug.view(window.ZedDebug.sim.day); }, fog);
        const hs = [], tops = [];
        for (const d of [20, 40, 60, 90, 120, 160]) {
          await p.evaluate((x) => { const D = window.ZedDebug; if (D.sim.day < x) D.runTo(x); else D.view(x); }, d);
          await sleep(150);
          const m = await p.evaluate(() => ({ h: Math.round(document.getElementById('tiles').getBoundingClientRect().height), t: Math.round(document.getElementById('transport').getBoundingClientRect().top + window.scrollY) }));
          hs.push(m.h); tops.push(m.t);
        }
        const spread = Math.max(...hs) - Math.min(...hs), moved = Math.max(...tops) - Math.min(...tops);
        if (spread > 1 || moved > 1) tb.push(`${w} px${fog ? ' fog' : ''}: the tiles' row ${hs.join('/')} px, the transport's top ${tops.join('/')}`);
        tn.push(`${w}${fog ? ' fog' : ''} ${hs[0]} px`);
      }
    } catch (e) { tb.push(`${w} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) tb.push(`${w}: errors` + errNote(p));
      await p.close();
    }
  }
  check('[p12-present] E19: the tiles\' row keeps one height through a zombie demo run (days 20 to 160, fog off and on) at 1,100, 1,280, 1,366, 1,439, 1,440 and 1,600 px, so the map, the transport and the timeline never move down mid-run',
    tb.length === 0, tb.slice(0, 4).join('; ') || tn.join(', '));
  // E5 on phones: the first view holds the Table's first three columns whole (zombie mode, and COVID-19-like and H1N1-like
  // fog off and on; zombie mode's fog heads were wider than the view before package 12 too), and Measures keeps to one line,
  // so its words never set the rows' heights. (G3 review round 2: at 360, 375, 384, 390 and 412 px, the common phone widths,
  // in both outputs; before, the row headers' fixed width cut the third column under 390 px in pathogen mode and under 375
  // px in zombie mode.)
  const pb = [], pn = [];
  const PW = [360, 375, 384, 390, 412];
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    for (const [st, fog] of [['demo', false], ['zombie', false], ['covid', false], ['covid', true], ['h1n1', false], ['h1n1', true]]) {
      const tag = `${out} ${st}${fog ? ' fog' : ''}`;
      const p = await p12Open(ctx, `p12-ptable-${tag.replace(/ /g, '-')}`, pathToFileURL(file).href, { view: VIEW.phone });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        if (st === 'zombie') await p11Load(p, 'Z2-GBR-6-I02130A2045102');
        if (st === 'covid' || st === 'h1n1') await p11Load(p, await p11Code(p, st, '156', 1));
        await p.evaluate((d) => window.ZedDebug.runTo(d), st === 'demo' ? 60 : st === 'zombie' ? 160 : 120);
        // (fog stated each time: the preference is kept in the context's storage, and the tiles' check above left it on)
        await p.evaluate((x) => window.ZedDebug.setFog(x), fog);
        await p12Press(p, '#btn-table');
        await p12Want(p, () => !document.getElementById('table-wrap').hidden && document.getElementById('table-wrap').clientWidth > 0, null, 'the Table did not open');
        const at = [];
        for (const w of PW) {
          await p.setViewport(Object.assign({}, VIEW.phone, { width: w }));
          await sleep(700);
          const m = await p.evaluate(() => {
            const w = document.getElementById('table-wrap'), wr = w.getBoundingClientRect(), c3 = document.querySelector('#country-table thead th:nth-child(3)').getBoundingClientRect();
            const lines = [...document.querySelectorAll('#country-table td.measures')].slice(0, 80).filter((c) => c.textContent.trim()).map((c) => {
              const tops = new Set();
              for (const n of c.childNodes) if (n.nodeType === 3) { const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) tops.add(Math.round(q.top)); }
              return tops.size;
            });
            return { right: Math.round(c3.right - wr.left - w.clientLeft), client: w.clientWidth, cells: lines.length, two: lines.filter((x) => x > 1).length };
          });
          if (!m.client || !m.cells || m.right > m.client + 1 || m.two) pb.push(`${tag} ${w} px: the third column ends at ${m.right} px in a ${m.client} px view; ${m.two} of ${m.cells} Measures cells on two lines or more`);
          at.push(`${w} ${m.right}/${m.client}`);
        }
        pn.push(`${tag}: ${at.join(', ')}`);
      } catch (e) { pb.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) pb.push(`${tag}: errors` + errNote(p));
        await p.close();
      }
    }
  }
  check('[p12-present] E5 on a phone (360, 375, 384, 390 and 412 px, both outputs): the Table\'s first view holds its first three columns whole (the zombie demo and a zombie run; COVID-19-like and H1N1-like modes, fog off and on), and Measures keeps to one line, so its words never set the rows\' heights',
    pb.length === 0, pb.slice(0, 4).join('; ') || pn.join('; '));
  // E23 (G3 review round 2): at the page's own spacing zombie mode's standfirst keeps to one line or is dropped (as under
  // 1,000 px), so switching fog of war never changes the brand row's height or moves the map: the demo and a zombie run,
  // 1,000 to 1,440 px, both outputs (before, beside the fog's stamp it wrapped to two to four lines and the page moved down)
  const sb = [], sn = [];
  for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
    for (const st of ['demo', 'zombie']) {
      const tag = `${out} ${st}`;
      const p = await p12Open(ctx, `p12-standfirst-${out}-${st}`, pathToFileURL(file).href, { view: VIEW.desktop });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        if (st === 'zombie') await p11Load(p, 'Z2-GBR-6-I02130A2045102');
        await p.evaluate(() => window.ZedDebug.runTo(40));
        const at = [];
        for (const w of [1000, 1040, 1080, 1120, 1160, 1200, 1220, 1240, 1300, 1440]) {
          await p.setViewport({ width: w, height: 900, deviceScaleFactor: 1 });
          const m = [];
          for (const fog of [false, true]) {
            await p.evaluate((x) => window.ZedDebug.setFog(x), fog);
            await sleep(150);
            m.push(await p.evaluate(() => {
              const sf = document.querySelector('.standfirst'), cs = getComputedStyle(sf), shown = cs.display !== 'none' && sf.getClientRects().length > 0;
              return { row: Math.round(document.querySelector('.brand').getBoundingClientRect().height), map: Math.round(document.getElementById('map-wrap').getBoundingClientRect().top + window.scrollY),
                lines: shown ? Math.round(sf.getBoundingClientRect().height / parseFloat(cs.lineHeight)) : 0 };
            }));
          }
          if (m[0].row !== m[1].row || m[0].map !== m[1].map || m[0].lines > 1 || m[1].lines > 1) sb.push(`${tag} ${w} px: fog off ${JSON.stringify(m[0])}, fog on ${JSON.stringify(m[1])}`);
          at.push(`${w} ${m[0].lines}/${m[1].lines}`);
        }
        await p.evaluate(() => window.ZedDebug.setFog(false));
        sn.push(`${tag}: the standfirst's lines (fog off/on; 0 dropped) ${at.join(', ')}`);
      } catch (e) { sb.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) sb.push(`${tag}: errors` + errNote(p));
        await p.close();
      }
    }
  }
  check('[p12-present] E23: at the page\'s own spacing zombie mode\'s standfirst keeps to one line or is dropped, so switching fog of war never changes the brand row\'s height or moves the map (the demo and a zombie run, 1,000 to 1,440 px, both outputs)',
    sb.length === 0, sb.slice(0, 4).join('; ') || sn.join('; '));
  // K20 (G3 review round 2): the offline help's verify commands break only at their spaces: a cmdlet, an option and the file
  // name each keep to one line (before, they broke after a hyphen: "certutil -" then "hashfile", "zed-atlas-" then
  // "offline.html"), inside the help's text column, with the full stop after a command on the command's line, at 1,440,
  // 1,024, 390 and 320 px (the help opened at each width; a zero box fails)
  const vb = [], vn = [];
  const vp = await p12Open(ctx, 'p12-offline-verify', pathToFileURL(f.offline).href, { view: VIEW.desktop });
  try {
    await vp.evaluate(() => window.ZedDebug.pause());
    for (const [w, view] of [[1440, VIEW.desktop], [1024, VIEW.tablet], [390, VIEW.phone], [320, { width: 320, height: 640, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]]) {
      await vp.setViewport(view);
      await sleep(300);
      if (await vp.evaluate(() => document.getElementById('help').hidden)) await p12Press(vp, '#btn-help');
      await p12Want(vp, () => !document.getElementById('help').hidden && !document.getElementById('help-offline').hidden, null, `the offline help did not open at ${w} px`);
      await sleep(200);
      const m = await vp.evaluate(() => {
        const out = { tokens: 0, codes: 0, broken: [], over: [] };
        const box = (n, k) => { const g = document.createRange(); g.setStart(n, k); g.setEnd(n, k + 1); return g.getBoundingClientRect(); };
        for (const c of document.querySelectorAll('#help-offline code')) {
          c.scrollIntoView({ block: 'center' });
          const dd = c.closest('dd').getBoundingClientRect(), chars = [];
          if (c.getBoundingClientRect().width < 20 || dd.width < 60) { out.broken.push('a command has no box'); continue; }
          out.codes++;
          const walk = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
          for (let n = walk.nextNode(); n; n = walk.nextNode()) for (let k = 0; k < n.data.length; k++) chars.push([n, k]);
          const text = chars.map(([n, k]) => n.data[k]).join('');
          for (const t of text.matchAll(/\S*-\S*/g)) {
            out.tokens++;
            const tops = new Set();
            let right = 0;
            for (let i = t.index; i < t.index + t[0].length; i++) { const r = box(chars[i][0], chars[i][1]); tops.add(Math.round(r.top)); right = Math.max(right, r.right); }
            if (tops.size > 1) out.broken.push(`${t[0]} on ${tops.size} lines`);
            if (right > dd.right + 1) out.over.push(`${t[0]} past the help's text column by ${Math.round(right - dd.right)} px`);
          }
          // the full stop after the command stays on its last line
          const after = c.nextSibling, last = chars[chars.length - 1];
          if (after && after.nodeType === 3 && after.data[0] === '.' && Math.abs(box(after, 0).top - box(last[0], last[1]).top) > 2) out.broken.push(`the full stop after "${text.slice(0, 8)}…" on a line of its own`);
        }
        return out;
      });
      if (m.codes !== 2 || m.tokens !== 5 || m.broken.length || m.over.length) vb.push(`${w} px: ${m.codes} commands, ${m.tokens} tokens; ${m.broken.concat(m.over).join(', ') || 'none broken'}`);
      vn.push(`${w} px: ${m.tokens} tokens whole`);
    }
  } catch (e) { vb.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
    if (vp._log.errors.length) vb.push('errors' + errNote(vp));
    await vp.close();
  }
  check('[p12-present] K20: the offline help\'s verify commands break only at their spaces (Get-FileHash, -Algorithm, -hashfile and zed-atlas-offline.html each on one line, inside the help\'s text column, the full stop after a command on its line) at 1,440, 1,024, 390 and 320 px',
    vb.length === 0, vb.slice(0, 4).join('; ') || vn.join('; '));
  // K20: the offline help's own section has a visible heading, styled as "About the data"'s
  let hb = '', hn = '';
  const hp = await p12Open(ctx, 'p12-offline-help', pathToFileURL(f.offline).href, { view: VIEW.desktop });
  try {
    await hp.evaluate(() => window.ZedDebug.pause());
    await p12Press(hp, '#btn-help');
    const m = await hp.evaluate(() => {
      const t = document.getElementById('offline-title'), a = document.getElementById('about-title');
      t.scrollIntoView({ block: 'center' });
      const r = t.getBoundingClientRect(), ct = getComputedStyle(t), ca = getComputedStyle(a);
      const same = ['fontSize', 'fontWeight', 'textTransform', 'letterSpacing', 'color'].filter((k) => ct[k] !== ca[k]);
      return { w: Math.round(r.width), h: Math.round(r.height), text: t.textContent, shown: !document.getElementById('help-offline').hidden, differs: same };
    });
    hn = JSON.stringify(m);
    if (!m.shown || m.w < 60 || m.h < 10 || m.differs.length || m.text !== 'This offline file') hb = hn;
  } catch (e) { hb = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; } finally {
    if (hp._log.errors.length) hb += ' errors' + errNote(hp);
    await hp.close();
  }
  check('[p12-present] K20: in the offline file the help\'s own section ("This offline file") has a visible heading, styled as "About the data"\'s, so its steps never read as part of the data list', !hb, hb || hn);
  // E3: the strain card's gauge ticks at 25, 50 and 75% only: the pixels just inside each track's right border are the track's
  // own (its ground or its fill), not a stripe of the page's background, light and dark
  const gb = [], gn = [];
  const gp = await p12Open(ctx, 'p12-gauge', url, { view: VIEW.desktop });
  try {
    await gp.evaluate(() => window.ZedDebug.pause());
    await p12Press(gp, '#btn-setup');
    await p12Want(gp, () => !document.getElementById('setup').hidden, null, 'the setup did not open');
    await gp.evaluate(() => { document.getElementById('su-adjust').open = true; });   // (package 14: the strain settings fold, opened first)
    for (const th of ['light', 'dark']) {
      await gp.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: th }]);
      await sleep(600);
      const n = await gp.evaluate(() => document.querySelectorAll('#strain-card .bar-track').length);
      for (let k = 0; k < n; k++) {
        const box = await gp.evaluate((i) => { const t = document.querySelectorAll('#strain-card .bar-track')[i]; t.scrollIntoView({ block: 'center' }); const r = t.getBoundingClientRect(), fl = t.querySelector('.bar-fill'); return { x: Math.round(r.left), y: Math.round(r.top), width: Math.round(r.width), height: Math.round(r.height), fill: fl ? Math.round(fl.getBoundingClientRect().right - r.left) : 0 }; }, k);
        const png = await k4Screenshot(gp, { clip: { x: box.x, y: box.y, width: box.width, height: box.height }, encoding: 'binary' });
        const img = p12PngPixels(png), y = Math.floor(img.h / 2), at = (x) => [0, 1, 2].map((j) => img.px[(y * img.w + x) * img.bpp + j]);
        const near = (a, b) => a.every((v, j) => Math.abs(v - b[j]) <= 6);
        // (just inside the right border, against 4 px further in; skipped where the fill's own edge falls between them)
        const xi = img.w - 3, xr = img.w - 7;
        if (box.fill >= img.w - 9 && box.fill <= img.w - 2) { gn.push(`${th} bar ${k + 1}: the fill's edge at the end, skipped`); continue; }
        if (!near(at(xi), at(xr))) gb.push(`${th} bar ${k + 1}: just inside its right border rgb(${at(xi).join(', ')}), its own colour rgb(${at(xr).join(', ')})`);
        else gn.push(`${th} bar ${k + 1} clean`);
      }
    }
    await gp.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  } catch (e) { gb.push('threw: ' + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
    if (gp._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) gb.push('errors' + errNote(gp));
    await gp.close();
  }
  check('[p12-present] E3: the strain card\'s gauges tick at 25, 50 and 75% only: just inside each track\'s right border the track keeps its own colour, light and dark (no stripe of the page\'s background)',
    gb.length === 0 && gn.length > 0, gb.slice(0, 4).join('; ') || gn.join(', '));
}

// E27 (WCAG 1.4.3; G3 review round 1, builder A): what axe leaves `incomplete` in the guide over a gradient, the table frames'
// cells and status pills (the frames draw scroll shadows) and the striped chips, measured from the computed colours: each
// text's colour composited over its own background, down to the first opaque one, with every stop of a gradient under it
// (an opaque striped chip: its stripes alone), but the table frames' scroll shadows, which show only at an edge with more
// to show (at rest the frame's covers hide them). Zombie and COVID-19-like guides, light and dark, #g-real and the held-out
// preset surfaces hidden (K4) and skipped. Families and ratios only, never text.
async function p12GuideContrast(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-contrast] E27: the guide\'s table cells, status pills and chips (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, bad = [], notes = [];
  for (const P of [false, true]) {
    const tag = P ? 'covid' : 'zombie';
    const page = await p12Open(ctx, `p12-gcontrast-${tag}`, url, { view: VIEW.desktop });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      if (P) await p11Load(page, await p11Code(page, 'covid', '156', 1));
      await p12Press(page, '#btn-guide');
      await p12Want(page, () => !document.getElementById('guide').hidden, null, 'the guide did not open');
      for (const th of ['light', 'dark']) {
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: th }]);
        await sleep(300);
        const g = await k4Guard(page);
        try {
          if (!g.ok) throw new Error(`K4: not hidden (${k4Note(g)})`);
          const r = await page.evaluate(() => {
            const parse = (str) => { const out = [], re = /rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/g; let m; while ((m = re.exec(str))) { if (m[1]) { const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); out.push([p[0], p[1], p[2], p.length > 3 ? p[3] : 1]); } else { const p = m[2].split(/[ /]+/).filter(Boolean).map(Number); out.push([p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]); } } return out; };
            const over = (a, b) => { const al = a[3] + b[3] * (1 - a[3]); return al ? [0, 1, 2].map((i) => (a[i] * a[3] + b[i] * b[3] * (1 - a[3])) / al).concat([al]) : [0, 0, 0, 0]; };
            const lum = (c) => { const q = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * q(c[0]) + 0.7152 * q(c[1]) + 0.0722 * q(c[2]); };
            const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
            const fams = {};
            const els = document.querySelectorAll('#guide .g-table-wrap th, #guide .g-table-wrap td, #guide .g-table-wrap span, #guide .g-status, #guide .chip');
            for (const el of els) {
              if (!el.getClientRects().length || el.closest('#g-real, [data-p12-k4], .sr-only, [aria-hidden="true"], [hidden]')) continue;
              if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
              const layers = []; let base = [255, 255, 255, 1];
              for (let a = el; a; a = a.parentElement) {
                const cs = getComputedStyle(a), bc = parse(cs.backgroundColor)[0] || [0, 0, 0, 0];
                const stops = cs.backgroundImage !== 'none' && !a.classList.contains('g-table-wrap') ? parse(cs.backgroundImage) : [];
                if (bc[3] >= 1 && !stops.length) { base = bc; break; }
                layers.push({ bc, stops });
              }
              let cands = [base];
              for (const L of layers.reverse()) {
                cands = cands.map((c) => over(L.bc, c));
                if (L.stops.length) { const st = cands.flatMap((c) => L.stops.map((s) => over(s, c))); cands = L.stops.every((s) => s[3] >= 1) ? st : cands.concat(st); }
              }
              const cs = getComputedStyle(el), fg = parse(cs.color)[0], size = parseFloat(cs.fontSize), w = +cs.fontWeight;
              const need = size >= 24 || (w >= 700 && size >= 18.66) ? 3 : 4.5;
              const worst = Math.min(...cands.map((c) => ratio(over(fg, c), c)));
              const fam = `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/).pop() : ''} in #${(el.closest('.g-sec, [id]') || {}).id || '?'}`;
              const e = fams[fam] = fams[fam] || { n: 0, min: Infinity, need, below: 0 };
              e.n++; e.min = Math.min(e.min, worst); if (worst < need) e.below++;
            }
            return fams;
          });
          const fams = Object.entries(r);
          for (const [fam, e] of fams) if (e.below) bad.push(`${tag} ${th}: ${fam} ${e.below} of ${e.n} below ${e.need}:1 (lowest ${e.min.toFixed(2)})`);
          const low = fams.reduce((m, [fam, e]) => (e.min / e.need < m.v ? { v: e.min / e.need, s: `${fam} ${e.min.toFixed(2)}:1` } : m), { v: Infinity, s: '' });
          notes.push(`${tag} ${th}: ${fams.reduce((s, [, e]) => s + e.n, 0)} texts in ${fams.length} families, closest to its threshold ${low.s}`);
        } finally { await k4Unhide(page); }
      }
    } catch (e) { bad.push(`${tag} threw: ` + String(e && e.message ? e.message : e).split('\n')[0]); } finally {
      if (page._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(tag + ': errors' + errNote(page));
      await page.close();
    }
  }
  check('[p12-contrast] E27 (WCAG 1.4.3): in the guide, the table frames\' cells, the status pills and the chips, which axe leaves incomplete over a gradient, each meet 4.5:1 (3:1 when large) over their own background, measured from the computed colours, zombie and COVID-19-like, light and dark',
    bad.length === 0 && notes.length === 4, bad.slice(0, 4).join('; ') || notes.join('; '));
}

// Diff hygiene (plan section 4.7; G3 review round 2): every custom property that src/app.js sets on an element (setPad(el, '--x', …)
// or style.setProperty('--x', …)) is read by a rule of src/styles.css (var(--x)), so no measured value is left set and unused
// (the setup drawer's --start-foot was, after E21's cover stopped reading it). The protected ranges (± 10 lines) are skipped,
// located by tools/protected.mjs; only the properties' names are printed.
async function p12CssVars() {
  let bad = '', note = '';
  try {
    const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
    const { ranges } = locateProtected({ src: app });
    const set = new Set();
    app.split('\n').forEach((ln, k) => {
      if (ranges.some((r) => k + 1 >= r.start - 10 && k + 1 <= r.end + 10)) return;
      for (const m of ln.matchAll(/(?:\bsetPad\([^,()]+,\s*|\.setProperty\()'(--[\w-]+)'/g)) set.add(m[1]);
    });
    const unread = [...set].filter((v) => !new RegExp(`var\\(\\s*${v.replace(/-/g, '\\-')}\\b`).test(css)).sort();
    note = `${set.size} set by app.js, each read by a rule: ${[...set].sort().join(', ')}`;
    if (set.size < 3 || unread.length) bad = `set by app.js and read by no rule of src/styles.css: ${unread.join(', ') || 'none'} (${set.size} found)`;
  } catch (e) { bad = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; }
  check('[p12-present] diff hygiene: every custom property src/app.js sets (setPad, style.setProperty) is read by a rule of src/styles.css, so no measured value is left set and unused',
    !bad, bad || note);
}

// U12-1's E5 key mapping (G3 review, finding 11): with the fixture's allow-list, a Table cell under its moved key with its old
// text is no difference, a Measures cell and a phone's newly shown column are allowed additions, and a cell whose text
// changed or that was lost is a difference (before, one allow entry covered every key of the Table).
async function p12IdentityAllow() {
  let bad = '', note = '';
  try {
    const fx = JSON.parse(await readFile(path.join(ROOT, 'test', 'fixtures', 'en-identity.json'), 'utf8'));
    const T = '#country-table>tbody:1>';
    const base = [[T + 'tr:1>td:1>button:1|t', 'Belgium'], [T + 'tr:1>td:2>span:1|t', 'Fallen'], [T + 'tr:1>td:3|t', '0.3%'], [T + 'tr:2>td:1>button:1|t', 'Chad'],
      [T + 'tr:2>td:4|t', 'Day 31'], ['#country-table>caption:1|t', 'Countries']];
    const now = [[T + 'tr:1>th:1>button:1|t', 'Belgium'], [T + 'tr:1>td:1>span:1|t', 'Fallen'], [T + 'tr:1>td:2|t', '0.4%'], [T + 'tr:1>td:5|t', 'Borders sealed'],
      [T + 'tr:2>th:1>button:1|t', 'Chad'], ['#table-caption|t', 'Countries'], ['#table-wrap|name[region]', 'Countries']];
    const left = (state, b, n) => diffEntries(remapBaseline(fx.allow, b), n).filter((d) => !identityAllowed(fx.allow, 'a', state, d)).map((d) => `${d.k.replace(T, '')} ${d.old == null ? 'added' : d.new == null ? 'lost' : 'changed'}`).sort();
    const wide = left('1440/zombie/table', base, now);
    const want = ['tr:1>td:2|t changed', 'tr:2>td:3|t lost'];
    // a phone: the two columns it hid before show (added), and nothing else differs
    const phone = left('390/zombie/table', base.slice(0, 4), now.slice(0, 5).concat([[T + 'tr:1>td:3|t', '1.03M'], [T + 'tr:1>td:4|t', 'Day 12']]).filter(([k]) => !k.endsWith('td:2|t')).concat([[T + 'tr:1>td:2|t', '0.3%']]));
    note = `the wide Table: ${wide.join(', ') || 'none'}; a phone's: ${phone.join(', ') || 'none'}`;
    if (JSON.stringify(wide) !== JSON.stringify(want) || phone.length) bad = note;
  } catch (e) { bad = 'threw: ' + String(e && e.message ? e.message : e).split('\n')[0]; }
  check('[p12-identity] U12-1\'s allow-list (E5): the baseline\'s Table cells are compared under their moved keys (td:1 to th:1, td:k to td:k-1), so a changed or a lost cell is a difference; only Measures and a phone\'s newly shown columns are allowed, as additions',
    !bad, bad || note);
}

// The final review's checks (each fails on the tree the review read, 37ea7c0, and passes after its fix): the Table's order
// after a mouse click (E5), the stage beside each status (U12-6), the scenario code's line (E10), a search that finds a
// country (E10), the skip link and the address (U12-5), the sort arrow under forced colours (U12-7), a long country name
// in the dispatch feed and a zombie exercise's leaderboard under the text-spacing overrides (U12-8), and (G3 review round 3)
// the standfirst beside the widest day stamp (E23), pathogen mode's row headers and the phone Measures head (E5), and the
// offline help's verify commands under the overrides (K20). Pathogen mode runs the COVID-19-like preset only (K4).
const p12Num = `(t) => { const m = /^([\\d.]+)\\s*([KMB]?)$/.exec(String(t).trim()); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]] || 1) : 0; }`;
async function p12FinalReview(ctx) {
  const f = p12Files();
  if (!f) { check('[p12-final] the final review\'s checks (needs a file: --url)', false, opt.url); return; }
  const url = pathToFileURL(f.preview).href, err = (e) => String(e && e.message ? e.message : e).split('\n')[0];
  // (1) E5: the Table's order after a mouse click on a sort head and on a row while the run plays; a keyboard's focus on a
  // row still holds it
  {
    const bad = [], notes = [];
    const p = await p12Open(ctx, 'p12-final-tablehold', url, { view: { width: 1440, height: 900, deviceScaleFactor: 1 } });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p.evaluate(() => window.ZedDebug.runTo(30));
      await p12Press(p, '#btn-table');
      await p12Want(p, () => !document.getElementById('table-wrap').hidden && document.querySelectorAll('#country-table tbody tr').length > 100, null, 'the Table did not open');
      await p.evaluate(() => document.querySelector('#speed [data-speed="3"]').click());
      const read = () => p.evaluate((num) => {
        const v = eval(num), th = document.querySelector('#country-table thead th[aria-sort]'), a = document.activeElement;
        const trs = [...document.querySelectorAll('#country-table tbody tr')].slice(0, 12), rows = trs.map((tr) => v(tr.cells[3].textContent));
        return { sort: th ? th.querySelector('button').dataset.col + ' ' + th.getAttribute('aria-sort') : '', sorted: rows.every((x, k) => k === 0 || rows[k - 1] >= x),
          keys: [...document.querySelectorAll('#country-table tbody tr')].map((tr) => tr.dataset.key).join(','), day: window.ZedDebug.sim.day,
          focus: a ? (a.closest('#country-table thead') ? 'head' : a.closest('#country-table tbody') ? 'row' : a.id || a.tagName) : '', rows: rows.slice(0, 5).join('|') };
      }, p12Num);
      const playFor = async (ms) => { await p.evaluate(() => window.ZedDebug.play()); await sleep(ms); await p.evaluate(() => window.ZedDebug.pause()); await sleep(400); };
      const box = await (await p.$('#country-table thead button[data-col="zombies"]')).boundingBox();
      await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await sleep(200);
      const d0 = (await read()).day;
      await playFor(2500);
      const a = await read();
      const brief = (x) => JSON.stringify({ sort: x.sort, focus: x.focus, day: x.day, sorted: x.sorted, first: x.rows });
      if (a.sort !== 'zombies descending' || a.focus !== 'head' || !a.sorted || a.day <= d0) bad.push(`after a click on the Zombies head: ${brief(a)}`);
      notes.push(`head click: ${a.sort}, focus on the ${a.focus}, days ${d0}-${a.day}, sorted ${a.sorted}`);
      const rb = await (await p.$('#country-table tbody tr:nth-child(6) th button')).boundingBox();
      await p.mouse.click(rb.x + 10, rb.y + rb.height / 2);
      await sleep(300);
      const d1 = (await read()).day;
      await playFor(2500);
      const b = await read();
      if (b.focus !== 'row' || !b.sorted || b.day <= d1) bad.push(`after a click on a row: ${brief(b)}`);
      notes.push(`row click: focus on a ${b.focus}, days ${d1}-${b.day}, sorted ${b.sorted}`);
      // a keyboard's focus on a row: the order holds while the values move (E5)
      await p.keyboard.press('Tab');
      await sleep(200);
      const c0 = await read();
      await playFor(2500);
      const c1 = await read();
      if (c0.focus !== 'row' || c1.focus !== 'row' || c0.keys !== c1.keys || c1.day <= c0.day) bad.push(`keyboard focus on a row: before ${JSON.stringify({ focus: c0.focus, day: c0.day })}, after ${JSON.stringify({ focus: c1.focus, day: c1.day, same: c0.keys === c1.keys })}`);
      notes.push(`Tab to a row: the order held over days ${c0.day}-${c1.day}`);
    } catch (e) { bad.push('threw: ' + err(e)); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push('errors' + errNote(p));
      await p.close();
    }
    check('[p12-table] E5 (final review, WCAG 1.3.1): after a mouse click on a column head or on a row while the run plays, the Table keeps sorting, so the sorted column is never shown out of order under its aria-sort; a keyboard\'s focus on a row still holds the order',
      bad.length === 0, bad.slice(0, 3).join('; ') || notes.join('; '));
  }
  // (2) U12-6: the stage of each country on the map, from the accessibility tree alone: its Status cell names it in the
  // legend's words, against the map's own class (zombie demo, fog off and on; COVID-19-like, fog off and on)
  {
    const bad = [], notes = [], seen = new Set();
    for (const [tag, P] of [['zombie', false], ['covid', true]]) {
      const p = await p12Open(ctx, `p12-final-stage-${tag}`, url, { view: VIEW.desktop });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        if (P) await p11Load(p, await p11Code(p, 'covid', '156', 1));
        await p.evaluate((d) => window.ZedDebug.runTo(d), P ? 150 : 60);
        await p12Press(p, '#btn-table');
        await p12Want(p, () => !document.getElementById('table-wrap').hidden && document.querySelectorAll('#country-table tbody tr').length > 100, null, 'the Table did not open');
        for (const fog of [false, true]) {
          await p.evaluate((x) => { window.ZedDebug.setFog(x); window.ZedDebug.view(window.ZedDebug.sim.day); }, fog);
          await sleep(500);
          // the page's state: the legend's word for each stage class, and each country's class on the map, by name
          const st = await p.evaluate(() => {
            const words = {};
            // (the first key of each stage class: the collapse hatch's key reuses st-4's swatch)
            for (const it of document.querySelectorAll('#legend .legend-item')) { const r = it.querySelector('rect[class^="st-"]'), c = r && r.getAttribute('class'); if (/^st-[1-4]$/.test(c) && !(c in words)) words[c] = it.textContent.trim(); }
            const byName = {};
            for (const tr of document.querySelectorAll('#country-table tbody tr[data-key]')) {
              // (a country's path, or a small country's dot)
              const path = document.querySelector(`#map .country[data-key="${tr.dataset.key}"]`), c = path ? (path.getAttribute('class').match(/\bst-[1-4]\b/) || [''])[0] : '';
              byName[tr.cells[0].textContent.trim()] = c ? words[c] || '?' + c : '';
            }
            return { words, byName };
          });
          const ax = await p12AxTable(p);
          const W = Object.values(st.words);
          let n = 0, staged = 0;
          const wrong = [];
          for (const r of ax.rows) {
            const name = (r.find((c) => c.role === 'rowheader') || {}).name, cell = r[1] ? r[1].name : '';
            if (!name || !(name in st.byName)) continue;
            n++;
            const said = W.filter((w) => new RegExp(`(^|\\s)${w}$`).test(cell));
            const want = st.byName[name];
            if (want) staged++;
            if ((want && (said.length !== 1 || said[0] !== want)) || (!want && said.length)) wrong.push(`${name}: map "${want}", Table "${cell}"`);
          }
          const label = `${tag}${fog ? ' fog' : ''}`;
          for (const w of Object.values(st.byName)) if (w) seen.add(w);
          if (n < 150 || staged < 1 || Object.keys(st.words).length !== 4 || wrong.length) bad.push(`${label}: ${wrong.length} of ${n} rows wrong (${staged} staged)${wrong.length ? ': ' + wrong.slice(0, 3).join('; ') : ''}; legend ${JSON.stringify(st.words)}`);
          notes.push(`${label}: ${n} rows, ${staged} with a stage, each as on the map`);
        }
      } catch (e) { bad.push(`${tag} threw: ` + err(e)); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${tag}: errors` + errNote(p));
        await p.close();
      }
    }
    if (seen.size < 4) bad.push(`only ${seen.size} stages seen in the four states (${[...seen].join(', ')})`);
    check('[p12-table] U12-6 (final review, WCAG 1.1.1, 1.4.1): the Table names each country\'s stage on the map in the legend\'s words beside its status, read from the accessibility tree and checked against the map\'s own colour class (zombie and COVID-19-like, fog off and on)',
      bad.length === 0, bad.slice(0, 3).join('; ') || notes.join('; ') + `; stages seen: ${[...seen].join(', ')}`);
  }
  // (3) E10: the scenario code's line: a second Load is said again; its message goes when the code changes or the drawer is
  // opened again
  {
    const bad = [], notes = [];
    const p = await p12Open(ctx, 'p12-final-code', url, { view: VIEW.desktop });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p12Clip(p, 'keep');
      await p12Press(p, '#btn-setup');
      await p12Want(p, () => !document.getElementById('setup').hidden, null, 'the setup did not open');
      await p.evaluate(() => { const s = document.getElementById('code-status'); window.__cw = []; new MutationObserver(() => window.__cw.push(s.textContent)).observe(s, { childList: true, characterData: true, subtree: true }); });
      const line = () => p.evaluate(() => { const s = document.getElementById('code-status'); return { text: s.textContent, field: document.getElementById('code-input').value, writes: window.__cw.filter(Boolean).length }; });
      const load = async (code) => { await p.evaluate((c) => { const i = document.getElementById('code-input'); i.value = c; i.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('btn-start').focus(); document.getElementById('code-load').click(); }, code); await sleep(300); };
      const CODE = 'Z2-GBR-6-I02130A2045102';
      await load(CODE);
      const l1 = await line();
      await p.evaluate(() => document.getElementById('code-load').click());
      await sleep(300);
      const l2 = await line();
      if (!/^Scenario loaded: /.test(l1.text) || l2.text !== l1.text || l2.writes !== l1.writes + 1) bad.push(`a second Load: first ${JSON.stringify(l1)}, second ${JSON.stringify(l2)}`);
      notes.push(`a second Load said again (${l1.writes} then ${l2.writes} writes)`);
      const steps = [
        ['New seed', async () => { await p12Press(p, '#seed-reroll'); }],
        ['Copy, then New seed', async () => { await p12Press(p, '#code-copy'); await sleep(300); const c = await line(); if (c.text !== 'Copied.') bad.push(`Copy said "${c.text}"`); await p12Press(p, '#seed-reroll'); }],
        ['another strain', async () => { await p.evaluate(() => { const r = [...document.querySelectorAll('#preset-options input[name="preset"]:not(:checked):not(:disabled)')][0]; r.click(); }); }],
        ['Start, then the drawer opened again', async () => { await p12Press(p, '#btn-start'); await p.evaluate(() => window.ZedDebug.pause()); await p12Press(p, '#btn-setup'); await p12Want(p, () => !document.getElementById('setup').hidden, null, 'the setup did not open again'); }],
      ];
      for (const [what, act] of steps) {
        await load(CODE);
        const before = await line();
        await act();
        await sleep(300);
        const after = await line();
        if (!before.text || after.text) bad.push(`${what}: before "${before.text}", after "${after.text}" (field ${after.field})`);
        notes.push(`${what}: "${after.text}"`);
      }
    } catch (e) { bad.push('threw: ' + err(e)); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push('errors' + errNote(p));
      await p.close();
    }
    check('[p12-status] E10 (final review, WCAG 4.1.3, 3.3.2): the scenario code\'s line says a second Load of the same code again, and its message ("Scenario loaded", "Copied.") goes when the code changes (New seed, another strain) or the drawer is opened again, so it never names a scenario the form no longer holds',
      bad.length === 0, bad.slice(0, 3).join('; ') || notes.join('; '));
  }
  // (4) E10: a search that finds a country says which one it opened; (5) U12-5: the skip link keeps the address's code
  {
    const bad = [], notes = [];
    const p = await p12Open(ctx, 'p12-final-search', url, { view: VIEW.desktop });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p.evaluate(() => { const i = document.getElementById('country-search'); i.scrollIntoView({ block: 'center' }); i.focus(); });
      await p.keyboard.type('Fran', { delay: 30 });
      await p.keyboard.press('Enter');
      await sleep(500);
      const s1 = await p.evaluate(() => ({ line: document.getElementById('search-status').textContent, panel: document.getElementById('cp-name').textContent, focus: document.activeElement.id }));
      if (s1.line !== 'Showing France.' || s1.panel !== 'France') bad.push(`search "Fran": ${JSON.stringify(s1)}`);
      notes.push(`"Fran" + Enter: "${s1.line}", the panel ${s1.panel}`);
    } catch (e) { bad.push('search threw: ' + err(e)); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push('errors' + errNote(p));
      await p.close();
    }
    check('[p12-status] E10 (final review): a search that finds a country says which one it opened in its status line ("Fran" and Enter: "Showing France."), as a miss says "No country matches."',
      bad.length === 0, bad.slice(0, 2).join('; ') || notes.join('; '));
    const kb = [], kn = [];
    for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
      const CODE = 'Z2-GBR-6-I02130A2045102';
      const p = await p12Open(ctx, `p12-final-skip-${out}`, pathToFileURL(file).href + '#' + CODE, { view: VIEW.desktop });
      try {
        await p12Want(p, () => !document.body.classList.contains('is-demo'), null, 'the code did not load');
        await p.evaluate(() => { window.ZedDebug.pause(); if (document.activeElement) document.activeElement.blur(); window.scrollTo(0, 0); });
        await p.keyboard.press('Tab');
        await sleep(150);
        const on = await p.evaluate(() => document.activeElement && document.activeElement.classList.contains('skip-link'));
        await p.keyboard.press('Enter');
        await sleep(400);
        const a = await p.evaluate(() => ({ hash: decodeURIComponent(location.hash), focus: document.activeElement ? document.activeElement.id || document.activeElement.tagName : '' }));
        await p.keyboard.press('Tab');
        await sleep(150);
        const next = await p.evaluate(() => !!(document.activeElement && document.activeElement.closest('#main')));
        await p.reload({ waitUntil: 'load' });
        await p.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 30000 });
        await sleep(300);
        const demo = await p.evaluate(() => document.body.classList.contains('is-demo'));
        if (!on || a.hash !== '#' + CODE || a.focus !== 'main' || !next || demo) kb.push(`${out}: ${JSON.stringify({ on, ...a, next, demo })}`);
        kn.push(`${out}: hash kept, focus on #main, then into it; after a reload the run, not the demo`);
      } catch (e) { kb.push(`${out} threw: ` + err(e)); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) kb.push(`${out}: errors` + errNote(p));
        await p.close();
      }
    }
    check('[p12-keys] U12-5 (final review): the skip link moves focus to the simulation (#main, then Tab goes into it) without writing over the address\'s scenario code, so a reload opens the same run, both outputs',
      kb.length === 0, kb.slice(0, 2).join('; ') || kn.join('; '));
  }
  // (6) U12-7: the sort arrow keeps its shape under forced colours
  {
    const bad = [], notes = [];
    const p = await p12Open(ctx, 'p12-final-arrow', url, { view: VIEW.desktop });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p12Press(p, '#btn-table');
      await p12Want(p, () => !document.getElementById('table-wrap').hidden, null, 'the Table did not open');
      const cdp = await p.createCDPSession();
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
      await sleep(300);
      const arrow = () => p.evaluate(() => {
        const th = document.querySelector('#country-table thead th[aria-sort]'), cs = getComputedStyle(th.querySelector('button'), '::after');
        const clear = (c) => /rgba\(0, 0, 0, 0\)|transparent/.test(c);
        return { sort: th.getAttribute('aria-sort'), sides: clear(cs.borderLeftColor) && clear(cs.borderRightColor), top: !clear(cs.borderTopColor) && parseFloat(cs.borderTopWidth) > 0, bottom: !clear(cs.borderBottomColor) && parseFloat(cs.borderBottomWidth) > 0, forced: matchMedia('(forced-colors: active)').matches };
      });
      const a1 = await arrow();
      await p.evaluate(() => document.querySelector('#country-table thead th[aria-sort] button').click());
      await sleep(300);
      const a2 = await arrow();
      const shape = (a) => (a.top && !a.bottom ? 'down' : a.bottom && !a.top ? 'up' : 'bar');
      if (!a1.forced || !a1.sides || !a2.sides || shape(a1) === 'bar' || shape(a2) === 'bar' || shape(a1) === shape(a2)) bad.push(`${JSON.stringify(a1)} then ${JSON.stringify(a2)}`);
      notes.push(`${a1.sort}: ${shape(a1)}, ${a2.sort}: ${shape(a2)}, the sides transparent`);
      await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
      await cdp.detach().catch(() => {});
    } catch (e) { bad.push('threw: ' + err(e)); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push('errors' + errNote(p));
      await p.close();
    }
    check('[p12-forced] U12-7 (final review, WCAG 1.4.1): under forced colours the sorted column\'s arrow keeps its shape (its transparent sides stay transparent), so ascending and descending still differ',
      bad.length === 0, bad.slice(0, 2).join('; ') || notes.join('; '));
  }
  // (7) U12-8: a long country name in the dispatch feed never scrolls it sideways (720 × 450 with the Table open, both
  // outputs; 1,440 × 900 under the text-spacing overrides); a zombie exercise's leaderboard under the overrides at 390 × 844
  {
    const bad = [], notes = [];
    for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
      for (const [view, spacing] of [[{ width: 720, height: 450, deviceScaleFactor: 1 }, false], [{ width: 1440, height: 900, deviceScaleFactor: 1 }, true]]) {
        const tag = `${out} ${view.width}${spacing ? ' spacing' : ''}`;
        const p = await p12Open(ctx, `p12-final-feed-${out}-${view.width}`, pathToFileURL(file).href, { view, init: spacing ? [[p12Spacing]] : [] });
        try {
          await p.evaluate(() => window.ZedDebug.pause());
          await p.evaluate(() => window.ZedDebug.runTo(60));
          if (view.width === 720) await p12Press(p, '#btn-table');
          await sleep(600);
          const m = await p.evaluate(() => { const fd = document.getElementById('feed'), w = [...fd.querySelectorAll('.dispatch-text .nw')].map((x) => Math.round(x.getBoundingClientRect().width)); return { sw: fd.scrollWidth, cw: fd.clientWidth, widest: Math.max(0, ...w), long: [...fd.querySelectorAll('.dispatch-text .nw')].some((x) => /Democratic Republic of the Congo/.test(x.textContent)) }; });
          if (!m.long || m.sw > m.cw + 1) bad.push(`${tag}: the feed ${m.sw} wide in ${m.cw}${m.long ? '' : ' (no long name in view: the state changed)'}; widest kept-together span ${m.widest}`);
          notes.push(`${tag}: ${m.sw}/${m.cw}`);
        } catch (e) { bad.push(`${tag} threw: ` + err(e)); } finally {
          if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${tag}: errors` + errNote(p));
          await p.close();
        }
      }
      const tag = `${out} 390 exercise spacing`;
      const p = await p12Open(ctx, `p12-final-board-${out}`, pathToFileURL(file).href, { view: VIEW.phone, init: [[p12Spacing]] });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        await p12ExStart(p, false);
        await sleep(800);
        for (const where of ['top', 'end']) {
          if (where === 'end') { await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight)); await sleep(800); }
          const m = await p.evaluate(() => {
            const vw = document.documentElement.clientWidth, t = document.getElementById('transport').getBoundingClientRect();
            const vals = [...document.querySelectorAll('#board-list .val')].map((v) => { const g = document.createRange(); g.selectNodeContents(v); return Math.max(0, ...[...g.getClientRects()].map((q) => q.right)); });
            return { sw: document.documentElement.scrollWidth, vw, transport: Math.round(t.width), docked: document.body.classList.contains('transport-docked'), vals: vals.length, valRight: Math.round(Math.max(0, ...vals)) };
          });
          if (m.sw > m.vw || m.transport > m.vw || m.valRight > m.vw || !m.vals) bad.push(`${tag} ${where}: ${JSON.stringify(m)}`);
          notes.push(`${tag} ${where}: page ${m.sw}/${m.vw}, transport ${m.transport}${m.docked ? ' docked' : ''}, values end at ${m.valRight}`);
        }
      } catch (e) { bad.push(`${tag} threw: ` + err(e)); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${tag}: errors` + errNote(p));
        await p.close();
      }
    }
    check('[p12-spacing] U12-8 (final review, WCAG 1.4.10, 1.4.12): a long country name in the dispatch feed wraps rather than scroll it sideways (720 × 450 with the Table open; 1,440 × 900 under the text-spacing overrides), and under the overrides at 390 × 844 a zombie exercise\'s leaderboard values wrap inside their column, so the page and the docked transport stay the view\'s width, both outputs',
      bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  }
  // (8) E23 (G3 review round 3): the standfirst beside the widest day stamp ("Day 730 · September", set in place), a zombie
  // run, fog off and on, 1,000 to 1,100 px, both outputs: one line or dropped, and the brand row the same height either way
  {
    const bad = [], notes = [];
    for (const [out, file] of [['fragment', f.preview], ['offline', f.offline]]) {
      const p = await p12Open(ctx, `p12-final-standfirst-${out}`, pathToFileURL(file).href, { view: { width: 1100, height: 900, deviceScaleFactor: 1 } });
      try {
        await p.evaluate(() => window.ZedDebug.pause());
        await p11Load(p, 'Z2-GBR-6-I02130A2045102');
        await p.evaluate(() => window.ZedDebug.runTo(40));
        const at = [];
        for (let w = 1000; w <= 1100; w += 4) {
          await p.setViewport({ width: w, height: 900, deviceScaleFactor: 1 });
          const m = [];
          for (const fog of [false, true]) {
            await p.evaluate((x) => window.ZedDebug.setFog(x), fog);
            await sleep(80);
            m.push(await p.evaluate(() => {
              document.getElementById('day-label').textContent = 'Day 730 · September';
              const sf = document.querySelector('.standfirst'), cs = getComputedStyle(sf), shown = cs.display !== 'none' && sf.getClientRects().length > 0;
              return { row: Math.round(document.querySelector('.brand').getBoundingClientRect().height), lines: shown ? Math.round(sf.getBoundingClientRect().height / parseFloat(cs.lineHeight)) : 0 };
            }));
          }
          if (m[0].lines > 1 || m[1].lines > 1 || m[0].row !== m[1].row) bad.push(`${out} ${w} px: fog off ${JSON.stringify(m[0])}, on ${JSON.stringify(m[1])}`);
          if (m[0].lines) at.push(w);
        }
        await p.evaluate(() => window.ZedDebug.setFog(false));
        notes.push(`${out}: one line from ${at[0] || 'none'} px, dropped below`);
      } catch (e) { bad.push(`${out} threw: ` + err(e)); } finally {
        if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${out}: errors` + errNote(p));
        await p.close();
      }
    }
    check('[p12-present] E23 (G3 review round 3): beside the widest day stamp ("Day 730 · September") zombie mode\'s standfirst keeps to one line or is dropped at 1,000 to 1,100 px, fog off and on, both outputs, so the page never moves as the months change',
      bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  }
  // (9) E5 (G3 review round 3): on a phone, pathogen mode's row headers keep "Turkmenistan" whole at 390 to 600 px, and the
  // Measures head starts where its cells do at 320 to 412 px
  {
    const bad = [], notes = [];
    const p = await p12Open(ctx, 'p12-final-phonetable', url, { view: VIEW.phone });
    try {
      await p.evaluate(() => window.ZedDebug.pause());
      await p11Load(p, await p11Code(p, 'covid', '156', 1));
      await p.evaluate(() => window.ZedDebug.runTo(120));
      await p12Press(p, '#btn-table');
      await p12Want(p, () => !document.getElementById('table-wrap').hidden && document.getElementById('table-wrap').clientWidth > 0, null, 'the Table did not open');
      for (const w of [320, 360, 379, 390, 412, 430, 600]) {
        await p.setViewport(Object.assign({}, VIEW.phone, { width: w }));
        await sleep(600);
        const m = await p.evaluate(() => {
          const tr = document.querySelector('#country-table tbody tr[data-key="795"]'), b = tr ? tr.querySelector('th button') : null;
          let lines = 0;
          if (b) { const g = document.createRange(); g.selectNodeContents(b); lines = new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size; }
          const left = (el) => { const g = document.createRange(); g.selectNodeContents(el); const q = g.getClientRects()[0]; return q ? Math.round(q.left) : null; };
          const th = document.querySelector('#country-table thead th.measures'), td = document.querySelector('#country-table tbody td.measures');
          return { tk: lines, head: left(th), cell: left(td) };
        });
        if ((w >= 390 && m.tk !== 1) || m.head == null || Math.abs(m.head - m.cell) > 1) bad.push(`${w} px: Turkmenistan on ${m.tk} line(s); Measures head at ${m.head}, its cells at ${m.cell}`);
        notes.push(`${w}: ${m.tk} line, Measures ${m.head}/${m.cell}`);
      }
    } catch (e) { bad.push('threw: ' + err(e)); } finally {
      if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push('errors' + errNote(p));
      await p.close();
    }
    check('[p12-present] E5 (G3 review round 3): on a phone pathogen mode\'s row header keeps "Turkmenistan" on one line at 390 to 600 px, and the Measures head starts where its cells do at 320 to 600 px',
      bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  }
  // (10) K20 (G3 review round 3): under the text-spacing overrides the offline help's verify commands never scroll the help
  // sideways at 320 × 568 and 320 × 256, and at the page's own spacing each token still keeps to one line
  {
    const bad = [], notes = [];
    for (const spacing of [false, true]) {
      for (const view of [{ width: 320, height: 568, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, { width: 320, height: 256, deviceScaleFactor: 1, isMobile: true, hasTouch: true }, { width: 1440, height: 900, deviceScaleFactor: 1 }]) {
        const tag = `${view.width}x${view.height}${spacing ? ' spacing' : ''}`;
        const p = await p12Open(ctx, `p12-final-verify-${view.width}-${view.height}-${spacing}`, pathToFileURL(f.offline).href, { view, init: spacing ? [[p12Spacing]] : [] });
        try {
          await p.evaluate(() => window.ZedDebug.pause());
          await p12Press(p, '#btn-help');
          await p12Want(p, () => !document.getElementById('help').hidden && !document.getElementById('help-offline').hidden, null, 'the offline help did not open');
          await sleep(300);
          const m = await p.evaluate(() => {
            const h = document.getElementById('help'), dd = document.querySelector('#help-offline code').closest('dd').getBoundingClientRect();
            const toks = [...document.querySelectorAll('#help-offline code .nw')].map((s) => { const g = document.createRange(); g.selectNodeContents(s); const rs = [...g.getClientRects()]; return { lines: new Set(rs.map((q) => Math.round(q.top))).size, right: Math.max(...rs.map((q) => q.right)) }; });
            return { hsw: h.scrollWidth, hcw: h.clientWidth, over: Math.round(Math.max(...toks.map((t) => t.right)) - dd.right), split: toks.filter((t) => t.lines > 1).length, n: toks.length };
          });
          if (m.hsw > m.hcw + 1 || m.over > 1 || (!spacing && m.split)) bad.push(`${tag}: ${JSON.stringify(m)}`);
          notes.push(`${tag}: help ${m.hsw}/${m.hcw}, ${m.split} of ${m.n} tokens split`);
        } catch (e) { bad.push(`${tag} threw: ` + err(e)); } finally {
          if (p._log.errors.filter((x) => !P12_NETFAIL.test(x)).length) bad.push(`${tag}: errors` + errNote(p));
          await p.close();
        }
      }
    }
    check('[p12-present] K20 (G3 review round 3, WCAG 1.4.12 with 1.4.10): the offline help\'s verify commands stay inside its column and never scroll the help sideways, under the text-spacing overrides too (320 × 568, 320 × 256 and 1,440 × 900); at the page\'s own spacing each token keeps to one line',
      bad.length === 0, bad.slice(0, 4).join('; ') || notes.join('; '));
  }
}

// The package-12 checks, after the package-11 checks and before the fog checks (or alone with --p12-only).
async function p12Main(browser) {
  // (final review: --p12-pick runs only the groups whose name matches)
  const pick = (name) => !opt.p12Pick || opt.p12Pick.test(name);
  const each = async (name, fn) => {
    if (!pick(name)) return;
    const ctx = await browser.createBrowserContext();
    try { await attempt(name, () => fn(ctx)); } finally { await ctx.close(); }
  };
  const attempt = (name, fn) => (pick(name) ? attemptAll(name, fn) : Promise.resolve());
  await each('[p12-net] U12-2 the fragment\'s network', p12FragmentNet);
  await each('[p12-offline] U12-3 the offline file\'s boot and network', p12OfflineBoot);
  await each('[p12-offline] U12-3 the offline file\'s notices', p12OfflineNotices);
  // step 3 (builder O): the offline runtime, the records across outputs and the slow-engine notice
  await each('[p12-offline] U12-3 the offline file\'s runtime', p12OfflineRuntime);
  await attempt('[p12-offline] U12-3 blocked storage and a JIT-less engine', p12OfflineHostile);
  await each('[p12-records] U12-9 records across outputs', p12Records);
  await each('[p12-slow] U12-10 the slow-engine notice', p12SlowNotice);
  // step 4 (builder A): axe over plan section 4.5's matrix, the keyboard, the Table, forced colours, text spacing, zoom, reduced motion
  await each('[p12-axe] U12-4 axe over the matrix', p12AxeMatrix);
  await each('[p12-axe] U12-4 #z-damaged and a saved report', p12AxeExtras);
  await each('[p12-keys] U12-5 the keyboard', p12Keyboard);
  await each('[p12-keys] U12-5 focus going backwards', p12FocusBack);
  await each('[p12-keys] U12-5 focus leaving the setup drawer and the help', p12LayerFocus);
  await each('[p12-table] U12-6 the Table', p12TableChecks);
  await each('[p12-forced] U12-7 forced colours', p12ForcedColours);
  await each('[p12-spacing] U12-8 text spacing and zoom', p12SpacingZoom);
  await each('[p12-spacing] U12-8 reduced motion', p12Reduced);
  // G3 review round 1 (builder A): the findings a check can show, each where it shows
  await each('[p12-table] U12-6 the map\'s name and the day on screen', p12MapDay);
  await each('[p12-names] E22 the Regions rows\' names', p12RegionNames);
  await each('[p12-status] E10 the fields\' status lines', p12FieldLines);
  await each('[p12-present] the review\'s presentation checks', p12Presentation);
  await attempt('[p12-present] diff hygiene', p12CssVars);
  await each('[p12-contrast] E27 the guide\'s contrast under gradients', p12GuideContrast);
  await each('[p12-final] the final review\'s checks', p12FinalReview);
  await attempt('[p12-identity] U12-1\'s allow-list (E5)', p12IdentityAllow);
  // review G2 round 1 (builder O): K4's screenshot guard
  await each('[p12-k4] K4 the screenshot guard', p12K4Guard);
  await attempt('[p12-identity] U12-1 the English-identity runs', p12IdentityRuns);
}

// ---------------------------------------------------------------- package 14 (SPEC §7.6): U14-1 … U14-8, stage 1
// Package 14 (plan 2.1, plan 4.1, plan 5.4): New outbreak's chooser of five, World response at the start, Ready, the day-0 rule,
// the carry-over, old codes, the banner and the run label; each group in a browser context of its own, after the
// package-12 checks (or alone with --p14-only). Only the zombie strains and presets 0 and 1 of PRESET_ORDER are chosen or
// run: after every choice the checked preset's and the run's PRESET_ORDER index are read (numbers only), and anything but
// 0 or 1 stops the group (plan 1.5 rule 12); the other two are read by `.label` only. Every layout read follows k4Guard
// (rule 14), so visibility is read from the hidden attribute or class state, never from computed style. Stage 1's second
// part adds U14-7 (the planner and the exercise links), U14-8's drawer cover (RS-5), U14-20 (setting up during a run: ZM-3,
// ZM-4, RS-3) and U14-27 (the smaller items).
const P14_SIZES = [['1440×900', { width: 1440, height: 900, deviceScaleFactor: 1 }], ['1280×720', { width: 1280, height: 720, deviceScaleFactor: 1 }],
  ['768×1024 touch', { width: 768, height: 1024, deviceScaleFactor: 1, isMobile: true, hasTouch: true }],
  ['375×760 touch', { width: 375, height: 760, deviceScaleFactor: 1, isMobile: true, hasTouch: true }]];
const P14_SHORT = { width: 375, height: 667, deviceScaleFactor: 1, isMobile: true, hasTouch: true };
async function p14Rule12(page) {
  const k = await page.evaluate(() => {
    const P = window.ZSim.PATHOGEN, c = document.querySelector('#pg-preset-options input:checked'), p = window.ZedDebug.sim.params;
    return [c && c.value !== 'custom' ? P.PRESET_ORDER.indexOf(c.value) : -1, p.model === 'pathogen' ? P.PRESET_ORDER.indexOf(P.presetOf(p)) : -1];
  });
  if (k.some((x) => x > 1)) throw new Error('plan 1.5 rule 12 stop: a preset other than COVID-19-like or 2009 H1N1-like is checked or running');
}
async function p14Guard(page) {
  const g = await k4Guard(page);
  if (!g.ok) throw new Error('K4: not hidden, so no layout read (' + k4Note(g) + ')');
}
async function p14Open(page, sel = '#btn-setup') {
  await page.evaluate((s) => { if (document.getElementById('setup').hidden) document.querySelector(s).click(); }, sel);
  if (!await waitFor(page, () => !document.getElementById('setup').hidden)) throw new Error('New outbreak did not open');
  await sleep(450);
}
// The page's scrolling settled (a smooth scroll over): scrollY unchanged over 4 reads 100 ms apart, at most 4 s.
const p14Settle = async (page) => { for (let y = null, n = 0, k = 0; k < 40 && n < 4; k++) { await sleep(100); const z = await page.evaluate(() => scrollY); n = z === y ? n + 1 : 0; y = z; } };
// A range input moved to step `k` (or by `d` steps), as a pointer does: input, and with `change` the panel's change too.
const p14Set = (page, id, k, change, d) => page.evaluate((i, v, c, dv) => {
  const r = document.getElementById(i);
  r.value = String(dv ? Math.max(+r.min, Math.min(+r.max, +r.value + dv)) : v);
  r.dispatchEvent(new Event('input', { bubbles: true }));
  if (c) r.dispatchEvent(new Event('change', { bubbles: true }));
}, id, k, !!change, d || 0);
// (plan 5.4, U14-20's seed) One fixed live seed for the runs that stage 1's p14 steps start and run forward: about 1 in 100
// random seeds end the demo's run before day 40. On this seed each such run (zombie mode, and preset 0 as set) goes on past
// day 90, well past day 47, the latest day a step uses. Start sets it, and so do the steps that run a demo's quick start.
const P14_SEED = 'D1SEED';
const p14Seed = (page) => page.evaluate((s) => { const i = document.getElementById('seed-input'); i.value = s; i.dispatchEvent(new Event('input', { bubbles: true })); }, P14_SEED);
const p14Start = async (page) => {
  await p14Seed(page);
  await page.evaluate(() => document.getElementById('btn-start').click());
  if (!await waitFor(page, () => window.ZedDebug.ready)) throw new Error('Start did not open Ready');
};
// A disease preset by its PRESET_ORDER index, 0 or 1 only.
const p14Pick = async (page, k) => {
  if (k !== 0 && k !== 1) throw new Error('plan 1.5 rule 12: presets 0 and 1 only');
  await page.evaluate((x) => document.querySelector(`#pg-preset-options input[value="${window.ZSim.PATHOGEN.PRESET_ORDER[x]}"]`).click(), k);
  await sleep(150);
  await p14Rule12(page);
};
// plan 2.1's worst case: your own run, a custom strain or disease, paused at day 47 after a mid-run change, Brazil (split).
async function p14Worst(page, mode) {
  await p14Open(page);
  if (mode === 'disease') {
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await p14Rule12(page);
    await p14Set(page, 'sp-R0', 0, false, 1);
  } else await page.evaluate(() => { const r = document.querySelector('#strain-sliders input[type=range]'); r.value = String(Math.min(+r.max, +r.value + 1)); r.dispatchEvent(new Event('input', { bubbles: true })); });
  await p14Rule12(page);
  await p14Start(page);
  await page.evaluate(() => window.ZedDebug.runTo(47));
  await p14Set(page, 'p-military', 0, true, 1);
  await page.evaluate(() => window.ZedDebug.pause());
  await sleep(300);
  await p14Open(page);
  await p14Rule12(page);
}
// The drawer as it stands (rule 14 applied first): U14-1's chooser and U14-2's levers.
const P14_DRAWER = () => {
  const $ = (id) => document.getElementById(id), d = $('setup'), P = window.ZSim.PATHOGEN, D = window.ZedDebug;
  const shown = (el) => !!el && !el.closest('[hidden]');
  const inView = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5; };
  const dis = D.setupMode === 'pathogen';
  const order = [$('su-ch-h'), ...d.querySelectorAll('#outbreak-group .mode-opt'), ...[...d.querySelectorAll('#preset-options .preset')].filter(shown),
    d.querySelector('#su-chooser > .pg-stamp-line'), ...[...d.querySelectorAll('#pg-preset-options .preset')].filter(shown)];
  let reading = order.every(Boolean);
  for (let k = 1; reading && k < order.length; k++) {
    const a = order[k - 1].getBoundingClientRect(), b = order[k].getBoundingClientRect();
    if (!(b.top >= a.bottom - 1 || (Math.abs(b.top - a.top) <= 2 && b.left >= a.right - 1))) reading = false;
  }
  const zr = d.querySelector('#outbreak-group input[value="zombie"]'), ins = [...d.querySelectorAll('#pg-preset-options input[name="pg-preset"]:not([value="custom"])')];
  const named = zr.getAttribute('aria-label') === 'Zombie outbreak (fictional), simulation 1 of 5' && ins.length === 4 && ins.every((i, k) => {
    const c = i.closest('.preset');
    return i.value === P.PRESET_ORDER[k] && i.getAttribute('aria-label') === `${P.PRESETS[i.value].label}, simulation ${k + 2} of 5` && shown(c) &&
      c.querySelector('.su-n').textContent === String(k + 2) && c.querySelector('.preset-name').textContent === P.PRESETS[i.value].label;
  });
  const ch = $('su-chooser'), pg = $('pg-preset-group');
  const groups = !!ch && ch.getAttribute('role') === 'group' && ch.getAttribute('aria-labelledby') === 'su-ch-h' && $('su-ch-h').textContent === 'Simulation: choose 1 of 5' &&
    ch.contains($('outbreak-group')) && ch.contains(pg) && pg.tagName === 'FIELDSET' && pg.querySelector('legend').textContent === 'Disease outbreak (illustrative): 4 diseases' &&
    shown(ch.querySelector('.pg-stamp-line'));
  const none = dis || (!d.querySelector('#pg-preset-options input:checked') && [...d.querySelectorAll('#pg-preset-options .preset-blurb')].every((b) => b.hidden) && $('pg-caveat').hidden);
  const tap = !matchMedia('(pointer: coarse)').matches || ['#su-ex button', '#su-use button', '#sp-orders'].every((s) => { const e = d.querySelector(s); return !e || !!e.closest('[hidden]') || e.getBoundingClientRect().height >= 43.5; });
  const levers = [...d.querySelectorAll('#su-levers .slider-row')].concat(dis ? [$('sp-orders').closest('.slider-row')] : []);
  const L = P.PARAM_META.find((m) => m.key === 'orders').labels, tk = dis ? $('sp-orders').closest('.slider-row').querySelector('.su-ticks') : null;
  const help = !d.querySelector('[id^="rh-"], #sh-orders') && [...$('su-resp').querySelectorAll('.help')].every((h) => ['su-source', 'su-use', 'su-fixed'].includes(h.id) || !!h.closest('#su-why'));
  const last = levers.length ? levers[levers.length - 1].getBoundingClientRect().bottom : 0, pz = D.world.indexOf($('pz-select').value);
  const hit = (el) => { const b = el.getBoundingClientRect(), h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!h && (h === el || el.contains(h)); };
  return { dis, reading, named, groups, none, tap, chooser: order.every(inView), levers: levers.length === (dis ? 5 : 4) && levers.every(inView) && inView($('btn-start')),
    hits: levers.every((r) => hit(r.querySelector('input[type=range]'))) && hit($('btn-start')), help, ticks: !dis || (!!tk && [...tk.children].map((s) => s.textContent).join('|') === L.join('|')), top: d.scrollTop,
    slack: Math.round(($('su-foot').getBoundingClientRect().top - last) * 10) / 10, split: D.world.split[pz] === 1 };
};
async function p14Fit(ctx, name, vp, state, mode) {
  const page = await openPage(ctx, `p14-fit-${vp.width}-${state}-${mode}`, { view: vp });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    if (state === 'worst') await p14Worst(page, mode);
    else {
      await p14Open(page);
      if (mode === 'disease') { await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click()); await sleep(150); }
    }
    await p14Rule12(page);
    await p14Guard(page);
    const r = await page.evaluate(P14_DRAWER);
    r.errors = page._log.errors.length;
    return r;
  } finally { await page.close(); }
}
// U14-1 (R-A): at 375 × 760 with touch the checked card's description is a disclosure, by keyboard: Enter and Space on
// #su-dsc show and hide the strain's #su-sdesc and, in disease mode (preset 0), that card's own description only; the checked
// radio is described by it only while it shows. The hidden state is read, never the text.
async function p14Desc(ctx, vp) {
  const page = await openPage(ctx, 'p14-desc-375', { view: vp }), bad = [];
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const st = () => page.evaluate(() => {
      const b = document.getElementById('su-dsc'), c = document.getElementById(b.getAttribute('aria-controls') || 'x'), sh = [...document.querySelectorAll('#setup .preset-blurb')].filter((e) => !e.hidden);
      const ins = [...document.querySelectorAll('#setup .preset input[aria-describedby]')];
      return { btn: !b.hidden, exp: b.getAttribute('aria-expanded'), ctl: !!c, open: !!c && !c.hidden, shown: sh.length, only: sh.every((e) => e === c),
        desc: ins.length === (c && !c.hidden ? 1 : 0) && ins.every((i) => i.checked && i.getAttribute('aria-describedby') === c.id) };
    });
    for (const mode of ['zombie', 'pathogen']) {
      if (mode === 'pathogen') { await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click()); await sleep(150); }
      await p14Rule12(page);
      const a = await st();
      await page.focus('#su-dsc');
      await page.keyboard.press('Enter');
      await sleep(100);
      const b = await st();
      await page.keyboard.press('Space');
      await sleep(100);
      const c = await st();
      await p14Rule12(page);
      if (!a.btn || a.exp !== 'false' || !a.ctl || a.open || a.shown || !a.desc || !b.btn || b.exp !== 'true' || !b.open || b.shown !== 1 || !b.only || !b.desc || c.exp !== 'false' || c.open || c.shown || !c.desc)
        bad.push(`${mode} ${JSON.stringify([a, b, c])}`);
    }
    if (page._log.errors.length) bad.push('errors' + errNote(page));
  } finally { await page.close(); }
  check('[p14-drawer] U14-1: at 375 × 760 with touch the checked card\'s description is a disclosure ("Description", with aria-expanded and aria-controls): by keyboard, Enter shows and Space hides the strain\'s description and, in disease mode, that card\'s own description only; the checked radio is described by it only while it shows',
    bad.length === 0, bad.slice(0, 2).join('; '));
}
async function p14Drawer(ctx) {
  for (const [name, vp] of P14_SIZES) {
    const b1 = [], b2 = [], notes = [];
    for (const state of ['demo', 'worst']) {
      for (const mode of ['zombie', 'disease']) {
        const r = await p14Fit(ctx, name, vp, state, mode), tag = `${state} ${mode}`;
        if (r.dis !== (mode === 'disease') || !r.reading || !r.named || !r.groups || !r.none || !r.chooser || r.top || r.errors) b1.push(`${tag}: ${JSON.stringify(r)}`);
        if (!r.levers || !r.hits || r.slack < 0 || (state === 'worst' && !r.split) || !r.help || !r.ticks || !r.tap || r.top || r.errors)
          b2.push(`${tag}: levers ${r.levers}, hit ${r.hits}, slack ${r.slack}, split ${r.split}, no help ${r.help}, ticks ${r.ticks}, 44 px ${r.tap}, scrolled ${r.top}, errors ${r.errors}`);
        if (state === 'worst' && mode === 'disease') notes.push(`worst disease, Brazil (split ${r.split}): ${r.slack} px below the last lever`);
      }
    }
    if (vp.width === 375) {
      await p14Desc(ctx, vp);
      for (const [state, mode] of [['demo', 'zombie'], ['worst', 'disease']]) { const r = await p14Fit(ctx, name, P14_SHORT, state, mode); notes.push(`375×667 ${state} ${mode} (information): ${r.slack} px`); }
    }
    check(`[p14-drawer] U14-1: at ${name}, New outbreak just opened, from the demo and in the worst case, both modes: "Simulation: choose 1 of 5", the zombie choice and the four disease labels (PRESET_ORDER's, numbered 2 to 5, with the stamp) all in view without scrolling, in reading order as in the page; the group's name, the nested group's and the five "simulation k of 5" names; in zombie mode no preset checked and no disease description shown`,
      b1.length === 0, b1.slice(0, 2).join('; '));
    check(`[p14-drawer] U14-2: at ${name}, both modes, from the demo and in the worst case: every lever of World response at the start and Start in view without scrolling, each hit at its centre, the last lever above the pinned footer (in the worst case with a split country); no rh-* or sh-orders node in #setup and no help text outside "Why this level?" but the source, the link and the fixed line; Stay-at-home's four tick labels in its row; on touch, the exercise line's and the link's buttons and Stay-at-home's slider 44 px tall`,
      b2.length === 0, b2.slice(0, 2).join('; ') || notes.join('; '));
  }
}
// U14-1's choices and U14-2's digits, at 1,440 px: a preset click, the last preset back, Custom's "Back to", the code.
async function p14Choices(ctx) {
  const page = await openPage(ctx, 'p14-choices', { view: P14_SIZES[0][1] });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const st = () => page.evaluate(() => {
      const c = document.querySelector('#pg-preset-options input:checked'), P = window.ZSim.PATHOGEN;
      return { mode: window.ZedDebug.setupMode, k: c ? P.PRESET_ORDER.indexOf(c.value) : -1, code: document.getElementById('code-input').value,
        blurbs: [...document.querySelectorAll('#pg-preset-options .preset-blurb')].filter((b) => !b.hidden).length, custom: !document.getElementById('su-custom').hidden,
        back: document.getElementById('su-back').textContent, live: document.getElementById('live').textContent,
        strain: (document.querySelector('#preset-options input:checked') || {}).value };
    });
    const bad = [], L = await page.evaluate(() => [0, 1].map((k) => window.ZSim.PATHOGEN.PRESETS[window.ZSim.PATHOGEN.PRESET_ORDER[k]].label));
    const a = await st();
    if (a.mode !== 'zombie' || a.k !== -1 || a.blurbs) bad.push('zombie at first ' + JSON.stringify(a));
    await p14Pick(page, 0);
    await waitFor(page, (t) => document.getElementById('live').textContent.includes(t), `Disease outbreak: ${L[0]}`, 7000);   // (the live region speaks once in 5 s)
    const b = await st();
    if (b.mode !== 'pathogen' || b.k !== 0 || !/^P[12]-/.test(b.code) || !b.live.includes(`Disease outbreak: ${L[0]}`)) bad.push('a preset click ' + JSON.stringify([b.mode, b.k, b.code.slice(0, 3)]));
    await p14Pick(page, 1);
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="zombie"]').click());
    await sleep(150);
    const c = await st();
    if (c.mode !== 'zombie' || c.k !== -1 || c.blurbs || !/^Z[23]-/.test(c.code)) bad.push('back to zombie ' + JSON.stringify([c.mode, c.k, c.blurbs]));
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await sleep(150);
    await p14Rule12(page);
    const e = await st();
    if (e.mode !== 'pathogen' || e.k !== 1) bad.push('the last preset back ' + JSON.stringify([e.mode, e.k]));
    await p14Set(page, 'sp-R0', 0, false, 1);
    const f = await st();
    if (!f.custom || f.back !== `Back to ${L[1]}`) bad.push('a custom disease ' + JSON.stringify([f.custom, f.back === `Back to ${L[1]}`]));
    await page.evaluate(() => document.getElementById('su-back').click());
    await sleep(150);
    await p14Rule12(page);
    const g = await st();
    if (g.custom || g.k !== 1) bad.push('Back to the disease ' + JSON.stringify([g.custom, g.k]));
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="zombie"]').click());
    await page.evaluate(() => { const r = document.querySelector('#strain-sliders input[type=range]'); r.value = String(+r.value + 1); r.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(150);
    const h = await st();
    await page.evaluate(() => document.getElementById('su-back').click());
    await sleep(150);
    const i = await st();
    if (!h.custom || h.back !== 'Back to Sprinter' || i.custom || i.strain !== 'sprinter') bad.push('Back to the strain ' + JSON.stringify([h.custom, h.back, i.custom, i.strain]));
    check('[p14-choices] U14-1: a preset click sets disease mode, that preset and a P1 or P2 code, and is announced; zombie mode leaves the four unchecked with no description; the last preset returns with disease mode; Custom\'s "Back to" returns to the disease and to the strain (Sprinter, the demo\'s)',
      bad.length === 0 && page._log.errors.length === 0, bad.slice(0, 3).join('; ') || errNote(page));
    // U14-2: Military ×1.5 and Travel policy Fortress move the code's digits (the 11th and 12th), in both modes
    const dg = [];
    for (const mode of ['zombie', 'pathogen']) {
      await page.evaluate((m) => document.querySelector(`#outbreak-group input[value="${m}"]`).click(), mode);
      await sleep(150);
      await p14Rule12(page);
      const r = await page.evaluate(() => {
        const D = window.ZedDebug, M = (D.setupMode === 'pathogen' ? window.ZSim.PATHOGEN : window.ZSim).PARAM_META, ix = (k, v) => M.find((m) => m.key === k).steps.indexOf(v);
        const set = (k, v) => { const r = document.getElementById('rp-' + k); r.value = String(ix(k, v)); r.dispatchEvent(new Event('input', { bubbles: true })); };
        const before = document.getElementById('code-input').value.split('-')[3];
        set('military', 1.5); set('travelPolicy', 3);
        const after = document.getElementById('code-input').value.split('-')[3];
        return { before: before.slice(10, 12), after: after.slice(10, 12), want: ix('military', 1.5).toString(36).toUpperCase() + '3', lv: [D.setupLevels.levels.military, D.setupLevels.levels.travelPolicy] };
      });
      if (r.after !== r.want || r.before === r.after || r.lv[0] !== 1.5 || r.lv[1] !== 3) dg.push(`${mode} ${JSON.stringify(r)}`);
      await page.evaluate(() => document.getElementById('su-reset').click());
      await sleep(100);
    }
    check('[p14-choices] U14-2: in New outbreak, Military response ×1.5 and Travel policy Fortress change the scenario code\'s digits (zombie and disease)', dg.length === 0, dg.join('; '));
    // (G1-RI-R3-1) Custom's "Back to" after a loaded code, not a click: a Z3 code of a strain other than the last one chosen
    // (Sprinter), and a P2 code made from preset 1 (its index read first) after a click on preset 0; one slider step each, then
    // Back. (RA-G1R3-5) The status line is each mode's own: Reset's message in zombie mode is not disease mode's.
    const lc = [];
    const cd = await page.evaluate(() => {
      const Z = window.ZSim, P = Z.PATHOGEN, w = window.ZedDebug.world, bra = w.indexOf('076'), other = (Z.defaultRegion(w, bra) + 1) % (w.rFirst[bra + 1] - w.rFirst[bra]);
      const s = Object.keys(Z.PRESETS).find((k) => k !== 'sprinter' && k !== 'shambler');
      const p = P.encode({ patientZero: '076', seed: 9, region: other, params: Object.assign({ model: 'pathogen' }, P.DEFAULT_PARAMS, P.PRESETS[P.PRESET_ORDER[1]].params) }, w);
      return { s, label: s ? Z.PRESETS[s].label : '', z: s ? Z.encode({ patientZero: '076', seed: 9, region: other, params: Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS[s].params) }) : '', p,
        k: P.PRESET_ORDER.indexOf(P.presetOf(P.decode(p, w).params)) };
    });
    if (cd.k !== 1) throw new Error('plan 1.5 rule 12 stop: a P code that is not preset 1');
    const load = async (c) => { await page.evaluate((x) => { const i = document.getElementById('code-input'); i.value = x; document.getElementById('code-load').click(); }, c); await sleep(150); await p14Rule12(page); };
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="zombie"]').click());
    await load(cd.z);
    await page.evaluate(() => { const r = document.querySelector('#strain-sliders input[type=range]'); r.value = String(+r.value < +r.max ? +r.value + 1 : +r.value - 1); r.dispatchEvent(new Event('input', { bubbles: true })); });
    await sleep(150);
    const zl = await st();
    await page.evaluate(() => document.getElementById('su-back').click());
    await sleep(150);
    const zb = await st();
    if (!cd.s || !/^Z3-/.test(cd.z) || zl.mode !== 'zombie' || !zl.custom || zl.back !== `Back to ${cd.label}` || zb.custom || zb.strain !== cd.s) lc.push('a Z3 code ' + JSON.stringify([cd.z.slice(0, 2), zl.mode, zl.custom, zl.back === `Back to ${cd.label}`, zb.custom, zb.strain === cd.s]));
    await p14Pick(page, 0);
    await load(cd.p);
    await p14Set(page, 'sp-R0', 0, false, 1);
    await sleep(150);
    const pl = await st();
    await page.evaluate(() => document.getElementById('su-back').click());
    await sleep(150);
    await p14Rule12(page);
    const pb = await st();
    if (!/^P2-/.test(cd.p) || pl.mode !== 'pathogen' || !pl.custom || pl.back !== `Back to ${L[1]}` || pb.custom || pb.k !== 1) lc.push('a P2 code ' + JSON.stringify([cd.p.slice(0, 2), pl.mode, pl.custom, pl.back === `Back to ${L[1]}`, pb.custom, pb.k]));
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="zombie"]').click());
    await sleep(150);
    await p14Set(page, 'rp-military', 0, false, 1);
    await page.evaluate(() => document.getElementById('su-reset').click());
    const m1 = await page.evaluate(() => document.getElementById('su-source').textContent);
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await sleep(150);
    await p14Rule12(page);
    const m2 = await page.evaluate(() => document.getElementById('su-source').textContent);
    if (m1 !== 'Reset to defaults.' || m2 === m1) lc.push('the status line by mode ' + JSON.stringify([m1 === 'Reset to defaults.', m2 === m1]));
    check('[p14-choices] U14-1: after a loaded code Custom\'s "Back to" names and returns to the code\'s own strain (a Z3 code of a strain not chosen before) and preset (a 2009 H1N1-like P2 code, after a COVID-19-like click), one slider step each; Reset\'s status line in zombie mode is not shown in disease mode',
      lc.length === 0 && page._log.errors.length === 0, lc.slice(0, 3).join('; ') || errNote(page));
  } finally { await page.close(); }
}
// U14-3: Start gives Ready at each size, with and without reduced motion; keyboard steps just before Start and Play;
// the demo's quick start and its Ready cue's Set on tablet and phone.
async function p14Ready(ctx) {
  for (const [name, vp] of P14_SIZES) {
    for (const reduced of [false, true]) {
      const page = await openPage(ctx, `p14-ready-${vp.width}${reduced ? '-rm' : ''}`, { view: vp, reduced });
      let r = null;
      try {
        await page.evaluate(() => window.ZedDebug.pause());
        await p14Open(page);
        await page.evaluate(() => { const M = window.ZSim.PARAM_META.find((m) => m.key === 'military'), r = document.getElementById('rp-military'); r.value = String(M.steps.indexOf(1.5)); r.dispatchEvent(new Event('input', { bubbles: true })); });
        await page.evaluate(() => document.getElementById('btn-start').click());
        await sleep(2000);
        await p14Guard(page);
        r = await page.evaluate(() => {
          const D = window.ZedDebug, $ = (id) => document.getElementById(id), p0 = D.run.params0, lv = D.setupLevels.levels, play = $('btn-play').getBoundingClientRect(), set = $('rc-set').getBoundingClientRect();
          const keys = ['surveillance', 'military', 'travelPolicy', 'cordons'];
          return { day: D.sim.day, ready: D.ready, playing: document.body.classList.contains('is-playing'), tr: $('transport-status').textContent === 'Ready · day 0 · press Play',
            focus: document.activeElement === $('btn-play'), inView: play.top >= -0.5 && play.bottom <= innerHeight + 0.5, setIn: set.top >= -0.5 && set.bottom <= innerHeight + 0.5, form: keys.every((k) => p0[k] === lv[k]) && p0.military === 1.5,
            panel: keys.every((k) => +$('p-' + k).value === window.ZSim.PARAM_META.find((m) => m.key === k).steps.indexOf(p0[k])),
            ints: D.sim.events.filter((e) => e.type === 'intervention').length, ghosts: D.ghostEnds.length, result: $('resp-result').hidden && !$('resp-result').textContent,
            hash: location.hash.slice(1) === $('code-input').value, say: /Ready at day 0: press Play to begin\. World response at the start: Military response ×1\.5\./.test($('live').textContent) };
        });
        r.errors = page._log.errors.length;
      } finally { await page.close(); }
      check(`[p14-ready] U14-3: at ${name}${reduced ? ' with reduced motion' : ''}, Start gives Ready: day 0, still paused after 2 s, "Ready · day 0 · press Play", focus on Play, and Play and the Ready cue's Set in view; the run's levels are the form's and the panel shows them; no intervention event, no ghost, an empty #resp-result; the hash is the code; the announcement names Military response ×1.5`,
        r && r.day === 0 && r.ready && !r.playing && r.tr && r.focus && r.inView && r.setIn && r.form && r.panel && !r.ints && !r.ghosts && r.result && r.hash && r.say && !r.errors, JSON.stringify(r));
    }
  }
  const page = await openPage(ctx, 'p14-ready-keys', { view: P14_SIZES[0][1] });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    await p14Seed(page);   // (plan 5.4: before the key step, so that Start still follows it at once; the run is played below)
    await page.focus('#rp-surveillance');
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => document.getElementById('btn-start').click());
    await waitFor(page, () => window.ZedDebug.ready);
    const a = await page.evaluate(() => { const D = window.ZedDebug; return { s: D.run.params0.surveillance, hash: location.hash.slice(1) === document.getElementById('code-input').value, code: document.getElementById('code-input').value.split('-')[3].slice(9, 10) }; });
    await page.focus('#p-cordons');
    await page.keyboard.press('ArrowRight');
    await page.evaluate(() => document.getElementById('btn-play').click());
    await sleep(200);
    await page.evaluate(() => window.ZedDebug.pause());
    const b = await page.evaluate(() => { const D = window.ZedDebug; return { c: D.run.params0.cordons, now: D.sim.params.cordons, ints: D.sim.events.filter((e) => e.type === 'intervention').length, ghosts: D.ghostEnds.length,
      hash: decodeURIComponent(location.hash.slice(1)) === document.getElementById('code-input').value, digit: document.getElementById('code-input').value.split('-')[3].slice(12, 13) }; });
    check('[p14-ready] U14-3: a keyboard step on a New outbreak lever followed at once by Start, and one on a panel lever in Ready followed at once by Play, are in the run\'s starting levels, the hash and the code (no intervention, no ghost)',
      a.s === 1.4 && a.hash && a.code === '5' && b.c === 1 && b.now === 1 && !b.ints && !b.ghosts && b.hash && b.digit === '1' && page._log.errors.length === 0, JSON.stringify([a, b]));
  } finally { await page.close(); }
  for (const [name, vp] of P14_SIZES.slice(2)) {
    const r = await p14Cue(ctx, vp);
    check(`[p14-ready] U14-3: at ${name}, after the demo's quick start, with the form then made to differ from the run (Kenya by ZM-3's quick start, disease mode, another seed) and New outbreak left scrolled by a Tab walk to Start, Esc returns to the country with focus on its quick start, and the Ready cue's Set pressed by keyboard opens New outbreak for this run (Brazil, zombie mode, the run's code) with every lever and Start in view and focus on the first lever, every lever and Start hit at its centre; its Start reopens the outbreak in Ready with the new level`,
      r && r.differ && r.esc && r.focus && r.hit && r.inView && r.same && r.pz === '076' && r.ready && r.pz2 === '076' && r.mil === 1.2 && !r.demo && !r.errors, JSON.stringify(r));
  }
}
// U14-3's and U14-27's cue: after the demo's quick start (Brazil), the Ready cue's Set opens New outbreak for this run with every
// lever and Start in view and focus on the first lever; its Start reopens the outbreak in Ready with the new level.
async function p14Cue(ctx, vp) {
  const page = await openPage(ctx, `p14-ready-set-${vp.width}`, { view: vp });
  let r = null;
  try {
    await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.select('076'); });
    await waitFor(page, () => !document.getElementById('country').hidden && !!document.getElementById('cp-start'));
    await page.evaluate(() => document.getElementById('cp-start').click());
    if (!await waitFor(page, () => window.ZedDebug.ready)) throw new Error('the quick start did not open Ready');
    await sleep(300);
    // (G1-RI-3, RA-G1-1) the form made to differ from the run (ZM-3's quick start on Kenya, disease mode with preset 0, another
    // seed), New outbreak left scrolled by a Tab walk to Start, then Esc; then Set by keyboard
    await page.evaluate(() => window.ZedDebug.select('404'));
    await waitFor(page, () => !document.getElementById('country').hidden);
    await page.evaluate(() => document.getElementById('cp-start').click());
    if (!await waitFor(page, () => !document.getElementById('setup').hidden)) throw new Error('the quick start did not open New outbreak');
    await sleep(300);
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await sleep(150);
    await p14Rule12(page);
    await page.evaluate(() => { const i = document.getElementById('seed-input'); i.value = 'P14X'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    await page.focus('#code-input');
    for (let k = 0; k < 40 && !await page.evaluate(() => document.activeElement === document.getElementById('btn-start')); k++) await page.keyboard.press('Tab');
    const differ = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id);
      return document.activeElement === $('btn-start') && $('setup').scrollTop > 0 && $('pz-select').value === '404' && window.ZedDebug.setupMode === 'pathogen' && $('code-input').value !== decodeURIComponent(location.hash.slice(1));
    });
    await page.keyboard.press('Escape');
    await waitFor(page, () => document.getElementById('setup').hidden);
    await sleep(300);
    const esc = await page.evaluate(() => !document.getElementById('country').hidden && document.activeElement === document.getElementById('cp-start'));
    await page.focus('#rc-set');
    await page.keyboard.press('Enter');
    if (!await waitFor(page, () => !document.getElementById('setup').hidden)) throw new Error('Set did not open New outbreak');
    await sleep(450);
    await p14Guard(page);
    r = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id), D = window.ZedDebug, d = $('setup'), inView = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
      const lv = $('rp-surveillance');
      const hit = (el) => { const b = el.getBoundingClientRect(), h = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2); return !!h && (h === el || el.contains(h)); };
      return { focus: document.activeElement === lv, hit: [...d.querySelectorAll('#su-levers input[type=range]'), $('btn-start')].every(hit), inView: [...d.querySelectorAll('#su-levers .slider-row')].every(inView) && inView($('btn-start')), pz: $('pz-select').value,
        same: $('pz-select').value === D.run.pz && D.setupMode === 'zombie' && D.mode === 'zombie' && $('code-input').value === decodeURIComponent(location.hash.slice(1)) };
    });
    Object.assign(r, { differ, esc });
    await p14Set(page, 'rp-military', 0, false, 2);
    await page.evaluate(() => document.getElementById('btn-start').click());
    await waitFor(page, () => window.ZedDebug.ready);
    Object.assign(r, await page.evaluate(() => { const D = window.ZedDebug; return { ready: D.ready, pz2: D.run.pz, mil: D.run.params0.military, demo: D.run.demo }; }));
    r.errors = page._log.errors.length;
  } finally { await page.close(); }
  return r;
}
// U14-4: the day-0 rule at 1,440 px.
async function p14Day0(ctx) {
  const vp = P14_SIZES[0][1], page = await openPage(ctx, 'p14-day0', { view: vp });
  let p2 = null, rm = null;
  try {
    const bad = [];
    await page.evaluate(() => window.ZedDebug.pause());
    const demo = await page.evaluate(() => { const D = window.ZedDebug, s = D.sim, r = D.ready; const i = document.getElementById('p-cordons'); i.value = '1'; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); return { r, same: D.sim === s }; });
    if (demo.r || !demo.same) bad.push('in the demo ' + JSON.stringify(demo));
    // (G1-RI-1) the demo replayed to day 0 under reduced motion: a first change ends the demo as a starting level; a second keeps it
    rm = await openPage(ctx, 'p14-day0-rm', { view: vp, reduced: true });
    await rm.evaluate(() => { window.ZedDebug.pause(); document.getElementById('ec-replay').click(); });
    await sleep(300);
    const r0 = await rm.evaluate(() => ({ demo: window.ZedDebug.run.demo, day: window.ZedDebug.sim.day, playing: document.body.classList.contains('is-playing') }));
    await p14Set(rm, 'p-cordons', 2, true);
    await sleep(200);
    const r1 = await rm.evaluate(() => { const D = window.ZedDebug; return { demo: D.run.demo, ready: D.ready, p0: D.run.params0.cordons, now: D.sim.params.cordons, ints: D.sim.events.filter((e) => e.type === 'intervention').length }; });
    await p14Set(rm, 'p-military', 0, true, 2);
    await sleep(200);
    const r2 = await rm.evaluate(() => { const D = window.ZedDebug; return { ready: D.ready, c: D.run.params0.cordons, m: D.run.params0.military, now: D.sim.params.military, ints: D.sim.events.filter((e) => e.type === 'intervention').length,
      hash: decodeURIComponent(location.hash.slice(1)) === document.getElementById('code-input').value }; });
    if (!r0.demo || r0.day || r0.playing || r1.demo || !r1.ready || r1.p0 !== 2 || r1.now !== 2 || r1.ints || !r2.ready || r2.c !== 2 || r2.m === 1 || r2.m !== r2.now || r2.ints || !r2.hash || rm._log.errors.length)
      bad.push('the replayed demo at day 0 ' + JSON.stringify([r0, r1, r2]));
    await rm.close(); rm = null;
    await p14Open(page);
    await p14Start(page);
    await page.evaluate(() => { window.__p14 = { s: window.ZedDebug.sim, o: window.ZedDebug.obs, feed: document.getElementById('feed').textContent }; document.getElementById('p-cordons').focus(); });
    await p14Set(page, 'p-cordons', 2, true);
    await waitFor(page, () => /Starting setting: Internal cordons/.test(document.getElementById('live').textContent), null, 7000);
    const a = await page.evaluate(() => {
      const D = window.ZedDebug, $ = (id) => document.getElementById(id), w = window.__p14;
      return { fresh: D.sim !== w.s && D.obs !== w.o && D.obs != null, ready: D.ready, p0: D.run.params0.cordons, now: D.sim.params.cordons, hash: location.hash.slice(1) === $('code-input').value,
        digit: $('code-input').value.split('-')[3].slice(12, 13), focus: document.activeElement === $('p-cordons'), ghosts: D.ghostEnds.length, result: $('resp-result').hidden && !$('resp-result').textContent,
        feed: $('feed').textContent === w.feed, ints: D.sim.events.filter((e) => e.type === 'intervention').length, lv: D.setupLevels.levels.cordons, say: /Starting setting: Internal cordons/.test($('live').textContent) };
    });
    if (!a.fresh || !a.ready || a.p0 !== 2 || a.now !== 2 || !a.hash || a.digit !== '2' || !a.focus || a.ghosts || !a.result || !a.feed || a.ints || a.lv !== 2 || !a.say) bad.push('the rebuild ' + JSON.stringify(a));
    // a second page from the new hash equals it at day 30
    const hash = await page.evaluate(() => location.hash);
    p2 = await openPage(ctx, 'p14-day0-hash', { view: vp, hash });
    const at30 = (p) => p.evaluate(() => { const D = window.ZedDebug; D.pause(); D.runTo(30); const s = D.sim; return JSON.stringify([s.day, ...Object.keys(s.history).map((k) => s.history[k][s.day]), ...s.state.status]); });
    if (await at30(page) !== await at30(p2)) bad.push('the hash\'s page differs at day 30');
    await p2.close(); p2 = null;
    // a day-0 order, kept by Replay and New seed and named in the Ready note
    await p14Open(page);
    await p14Start(page);
    await page.evaluate(() => window.ZedDebug.select('076'));
    await waitFor(page, () => !document.getElementById('country').hidden);
    await page.evaluate(() => document.getElementById('cp-air').click());
    await sleep(200);
    const o = await page.evaluate(() => ({ n: window.ZedDebug.run.orders0.length, note: /Day-0 orders: Brazil grounds flights\. Replay keeps them; the scenario code does not\./.test(document.getElementById('resp-note').textContent) }));
    const kept = [];
    for (const id of ['ec-replay', 'ec-new']) {
      await page.evaluate((x) => document.getElementById(x).click(), id);
      await sleep(200);
      kept.push(await page.evaluate(() => { const D = window.ZedDebug; D.pause(); const ov = D.sim.overrides && D.sim.overrides.get('076'); return D.run.orders0.length === 1 && !!ov && ov.air === 'closed'; }));
    }
    if (o.n !== 1 || !o.note || !kept.every(Boolean)) bad.push('the day-0 order ' + JSON.stringify([o, kept]));
    // a change after day 0, from day 1 (G1-RI-R3-4: the day-0 rule's boundary), is a mid-run change: an intervention on the
    // same sim, the starting levels unchanged, and a ghost; Replay drops it and keeps the starting level
    await p14Open(page);
    await p14Start(page);
    await page.evaluate(() => { const D = window.ZedDebug; D.runTo(1); window.__p14 = { s: D.sim, day: D.sim.day, p0: JSON.stringify(D.run.params0) }; });
    await p14Set(page, 'p-military', 0, true, 2);
    const gh = await waitFor(page, () => window.ZedDebug.ghostEnds.length > 0, null, 15000);
    const d1 = await page.evaluate(() => { const D = window.ZedDebug, w = window.__p14; return { day: w.day === 1, same: D.sim === w.s, p0: JSON.stringify(D.run.params0) === w.p0, ints: D.sim.events.filter((e) => e.type === 'intervention').length, ready: D.ready }; });
    await page.evaluate(() => document.getElementById('ec-replay').click());
    await sleep(200);
    const g = await page.evaluate(() => { const D = window.ZedDebug; D.pause(); return { ghosts: D.ghostEnds.length, mil: D.run.params0.military }; });
    if (!gh || !d1.day || !d1.same || !d1.p0 || d1.ints < 1 || d1.ready || g.ghosts || g.mil !== 1) bad.push('a day-1 change ' + JSON.stringify([gh, d1, g]));
    // (G1-RI-15) disease mode, preset 0: a Stay-at-home and then a Surveillance change at day 0 each rebuild quietly (a new
    // sim, pgNote's day 0 kept for it, the event cursor at day 0's end, focus kept), and Stay-at-home stays as set by hand
    await page.evaluate(() => document.getElementById('cp-close').click());   // (the panel's levers unfolded, ZM-4)
    await p14Open(page);
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await p14Pick(page, 0);
    await p14Start(page);
    await p14Rule12(page);
    const dz = [];
    for (const id of ['p-orders', 'p-surveillance']) {
      const was = await page.evaluate((i) => { window.__p14 = window.ZedDebug.sim; document.getElementById(i).focus(); return document.getElementById('live').textContent; }, id);
      await p14Set(page, id, 0, true, 1);
      await waitFor(page, (t) => { const l = document.getElementById('live').textContent; return l !== t && /Starting setting: /.test(l); }, was, 7000);
      dz.push(await page.evaluate((i) => {
        const D = window.ZedDebug, R = D.run, k = i.slice(2), $ = (x) => document.getElementById(x);
        return { fresh: D.sim !== window.__p14 && D.obs != null, ready: D.ready, cursor: R.ev === D.sim.events.length && D.sim.events.every((e) => e.day === 0), pg0: R.pg0, lv: R.params0[k] === D.sim.params[k] && D.setupLevels.levels[k] === R.params0[k],
          orders: R.params0.orders, set: D.setupLevels.ordersSet && D.setupLevels.levels.orders === R.params0.orders, focus: document.activeElement === $(i), say: /Starting setting: /.test($('live').textContent),
          quiet: !D.sim.events.some((e) => e.type === 'intervention') && !D.ghostEnds.length && $('resp-result').hidden, hash: decodeURIComponent(location.hash.slice(1)) === $('code-input').value };
      }, id));
    }
    await p14Rule12(page);
    if (dz.some((r) => !r.fresh || !r.ready || !r.cursor || !r.pg0 || !r.lv || !r.set || !r.focus || !r.say || !r.quiet || !r.hash) || dz[0].orders !== dz[1].orders) bad.push('disease mode at day 0 ' + JSON.stringify(dz));
    // never in an exercise, also one that starts at day 0, before and after Begin (G1-RI-15): no Ready, and a panel change
    // rebuilds nothing
    const exAt = () => page.evaluate(() => {
      const D = window.ZedDebug, $ = (id) => document.getElementById(id), s = D.sim, i = $('p-cordons');
      i.value = String(+i.value ? 0 : 1); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true }));
      return { day: D.sim.day, ready: D.ready, tr: $('transport-status').textContent === 'Ready · day 0 · press Play', cue: $('ready-cue').hidden, same: D.sim === s, label: $('run-label').hidden };
    });
    await p10Start(page, Object.assign({}, P10_NODATA, { day: 0 }), null, false);
    const x = [await exAt()];
    await page.click('#ex-begin');
    if (!await waitFor(page, () => window.ZedDebug.exercise.state.phase === 'decide')) throw new Error('week 1 did not begin');
    x.push(await exAt());
    if (x.some((e) => e.day !== 0 || e.ready || e.tr || !e.cue || !e.same || !e.label)) bad.push('in an exercise at day 0 ' + JSON.stringify(x));
    check('[p14-day0] U14-4: at day 0 of your own run a panel change rebuilds the run quietly (a new sim and observer; the starting level, hash, code and New outbreak\'s level updated; focus kept; no dispatch, ghost, intervention or result; "Starting setting" said), and a page from the new hash equals it at day 30; a day-0 Ground flights order is kept by Replay and New seed and named in the Ready note; a change at day 1 is a mid-run change (an intervention on the same sim, the starting levels unchanged) and draws a ghost that Replay drops; in a COVID-19-like run Stay-at-home and Surveillance changes at day 0 each rebuild quietly (a new sim, pgNote\'s day 0 kept for it, the event cursor at day 0\'s end) and Stay-at-home stays set by hand; never in the demo or an exercise (one that starts at day 0, before and after Begin: no Ready and no rebuild), but in the demo replayed to day 0 under reduced motion a change ends the demo as a starting level, which a second change keeps',
      bad.length === 0 && page._log.errors.length === 0, bad.slice(0, 3).join('; ') || errNote(page));
  } finally { if (p2) await p2.close(); if (rm) await rm.close(); await page.close(); }
}
// U14-5: the carry-over, at 1,440 px.
async function p14Carry(ctx) {
  const vp = P14_SIZES[0][1], page = await openPage(ctx, 'p14-carry', { view: vp });
  let demo = null;
  try {
    const bad = [];
    const ls = () => page.evaluate(() => { const o = {}; for (let k = 0; k < localStorage.length; k++) o[localStorage.key(k)] = localStorage.getItem(localStorage.key(k)); return JSON.stringify(o); });
    const st = () => page.evaluate(() => {
      const $ = (id) => document.getElementById(id), lv = window.ZedDebug.setupLevels;
      return { src: $('su-source').textContent, reset: $('su-reset').disabled, use: $('su-use').hidden ? '' : $('su-use').textContent, lv: lv.levels, digits: $('code-input').value.split('-')[3] };
    });
    const ls0 = await ls();
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const a = await st();
    if (a.src !== 'Defaults for a new outbreak.' || !a.reset) bad.push('defaults ' + JSON.stringify(a));
    await p14Set(page, 'rp-travelPolicy', 3);
    const b = await st(), mark = await page.evaluate(() => { const r = document.getElementById('rp-travelPolicy'); return r.closest('.slider-row').classList.contains('is-changed') && /changed from the default/.test(r.getAttribute('aria-valuetext')); });
    if (b.src !== 'Your changes.' || b.reset || b.lv.travelPolicy !== 3 || !mark) bad.push('your changes ' + JSON.stringify(b));
    await p14Start(page);
    await p14Open(page);
    const c = await st();
    if (c.src !== 'Carried over from the start of your last run.' || c.lv.travelPolicy !== 3) bad.push('carried over ' + JSON.stringify(c));
    await page.evaluate(() => document.getElementById('setup-close').click());
    await page.evaluate(() => window.ZedDebug.runTo(20));
    await p14Set(page, 'p-military', 0, true, 3);
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const d = await st();
    if (d.lv.military !== 1 || d.use !== 'Use your run\'s levels on day 20 instead') bad.push('a mid-run change ' + JSON.stringify(d));
    await page.evaluate(() => document.querySelector('#su-use button').click());
    const e = await st();
    if (e.lv.military !== 1.3 || e.src !== 'Your changes.') bad.push('the link ' + JSON.stringify(e));
    await page.evaluate(() => document.getElementById('su-reset').click());
    const f = await st();
    if (f.src !== 'Reset to defaults.' || f.lv.military !== 1 || f.lv.travelPolicy !== 1 || f.digits.slice(9, 13) !== '4510' || !f.reset) bad.push('Reset ' + JSON.stringify(f));
    await page.evaluate(() => { const i = document.getElementById('code-input'); i.value = 'Z2-ISL-5-75562253245102'; document.getElementById('code-load').click(); });
    const g = await st();
    if (g.src !== 'From the scenario code you loaded.') bad.push('a code ' + JSON.stringify(g.src));
    // disease mode: Reset restores the pre-selected Stay-at-home; a carried-over level survives a preset choice; a
    // re-selection is said on the status line
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await p14Pick(page, 0);
    const pre = await page.evaluate(() => [0, 1].map((k) => { const P = window.ZSim.PATHOGEN; return P.ordersFor(P.PRESETS[P.PRESET_ORDER[k]].params).level; }));
    const other = [0, 1, 2, 3].find((v) => v !== pre[0] && v !== pre[1]);
    await p14Set(page, 'sp-orders', other);
    await page.evaluate(() => document.getElementById('su-reset').click());
    const h = await st();
    if (h.lv.orders !== pre[0] || h.src !== 'Reset to defaults.') bad.push('disease Reset ' + JSON.stringify([h, pre]));
    await p14Set(page, 'sp-orders', other);
    await p14Start(page);
    await p14Open(page);
    await p14Pick(page, 1);
    const i = await st();
    if (i.lv.orders !== other || i.src !== 'Carried over from the start of your last run.') bad.push('carried Stay-at-home ' + JSON.stringify([i, other]));
    await page.evaluate(() => document.getElementById('su-reset').click());
    await p14Pick(page, 0);
    const j = await st(), want = await page.evaluate((v) => { const P = window.ZSim.PATHOGEN; return `Stay-at-home set to ${P.PARAM_META.find((m) => m.key === 'orders').labels[v]} for ${P.PRESETS[P.PRESET_ORDER[0]].label}`; }, pre[0]);
    if (j.src !== want || j.lv.orders !== pre[0]) bad.push('re-selection ' + JSON.stringify(j.src === want));
    // a run that began as the demo
    demo = await openPage(ctx, 'p14-carry-demo', { view: vp });
    await demo.evaluate(() => window.ZedDebug.pause());
    await p14Set(demo, 'p-military', 0, true, 5);
    const day = await demo.evaluate(() => window.ZedDebug.sim.day);
    await p14Open(demo);
    const k = await demo.evaluate(() => ({ src: document.getElementById('su-source').textContent, use: document.getElementById('su-use').hidden ? '' : document.getElementById('su-use').textContent }));
    if (k.src !== 'The demo\'s starting settings.' || k.use !== `Use the levels you set on day ${day} (Military response ×1.5)`) bad.push('from the demo ' + JSON.stringify(k));
    if (await ls() !== ls0) bad.push('localStorage changed');
    check('[p14-carry] U14-5: the source line in turn (defaults; your changes, with a marked lever; carried over; from the code; the demo\'s, with the link naming the level set); a mid-run change is not carried and the link offers it; Reset gives the defaults, its status and the code; in disease mode Reset restores the pre-selected Stay-at-home, a carried-over level survives a preset choice and a re-selection is said on the status line; localStorage unchanged',
      bad.length === 0 && page._log.errors.length === 0 && demo._log.errors.length === 0, bad.slice(0, 3).join('; ') || errNote(page));
  } finally { if (demo) await demo.close(); await page.close(); }
}
// U14-6: old codes.
async function p14Codes(ctx) {
  const vp = P14_SIZES[0][1], bad = [];
  const z1 = await openPage(ctx, 'p14-codes-z1', { view: vp, hash: '#Z1-ISL-5-7556225324512' });
  try {
    await z1.evaluate(() => window.ZedDebug.pause());
    const a = await z1.evaluate(() => ({ c: window.ZedDebug.run.params0.cordons, hash: location.hash, code: document.getElementById('code-input').value }));
    await p14Open(z1);
    a.src = await z1.evaluate(() => document.getElementById('su-source').textContent === 'From the scenario code you loaded.');
    if (a.c !== 0 || a.hash !== '#Z2-ISL-5-75562253245102' || a.code !== 'Z2-ISL-5-75562253245102' || !a.src) bad.push('Z1 ' + JSON.stringify(a));
  } finally { await z1.close(); }
  const page = await openPage(ctx, 'p14-codes', { view: vp });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const codes = await page.evaluate(() => {
      const Z = window.ZSim, P = Z.PATHOGEN, w = window.ZedDebug.world, bra = w.indexOf('076'), other = (Z.defaultRegion(w, bra) + 1) % (w.rFirst[bra + 1] - w.rFirst[bra]);
      const lv = { surveillance: 1.4, military: 1.5, travelPolicy: 3, cordons: 1 };
      const pc = (k, region, x) => { const c = P.encode({ patientZero: '076', seed: 9, region, params: Object.assign({ model: 'pathogen' }, P.PRESETS[P.PRESET_ORDER[k]].params, lv, x) }, w); return [c, P.PRESET_ORDER.indexOf(P.presetOf(P.decode(c, w).params))]; };
      return [[Z.encode({ patientZero: '352', seed: 9, params: Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS.shambler.params, lv) }), -1],
        [Z.encode({ patientZero: '076', seed: 9, region: other, params: Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS.sprinter.params, lv, { cordons: 2 }) }), -1],
        pc(0, undefined, { orders: 3 }), pc(1, other, { orders: 0, surveillance: 0.5 })];
    });
    for (const [code, k] of codes) {
      if (k > 1 || (code[0] === 'P' && k < 0)) throw new Error('plan 1.5 rule 12 stop: a P code that is not preset 0 or 1');
      await page.evaluate((c) => { const i = document.getElementById('code-input'); i.value = c; document.getElementById('code-load').click(); }, code);
      await sleep(150);
      await p14Rule12(page);
      const r = await page.evaluate((c) => {
        const $ = (id) => document.getElementById(id), D = window.ZedDebug, dg = c.split('-')[3], pg = c[0] === 'P';
        const keys = ['surveillance', 'military', 'travelPolicy', 'cordons'].concat(pg ? ['orders'] : []);
        return { mode: D.setupMode, src: $('su-source').textContent, ok: keys.every((k, j) => +$((k === 'orders' ? 'sp-' : 'rp-') + k).value === parseInt(dg[9 + j], 36)), code: $('code-input').value === c };
      }, code);
      if (r.mode !== (code[0] === 'P' ? 'pathogen' : 'zombie') || r.src !== 'From the scenario code you loaded.' || !r.ok || !r.code) bad.push(code.slice(0, 2) + ' ' + JSON.stringify(r));
    }
    check('[p14-codes] U14-6: Z1-ISL-5-7556225324512 loads with Cordons Off, shows as Z2-ISL-5-75562253245102 and New outbreak says it came from the code; a Z2, a Z3, a COVID-19-like P1 and a 2009 H1N1-like P2 code set New outbreak\'s levers to their digits with "From the scenario code you loaded."',
      bad.length === 0 && page._log.errors.length === 0, bad.slice(0, 3).join('; ') || errNote(page));
  } finally { await page.close(); }
}
// U14-8: the banner, the run label, the masthead line, and New outbreak pausing your own run.
// (G1-RI-12) Focus after "Choose a simulation" or "All five": inside New outbreak, on a checked, visible simulation (never the
// hidden Custom radio); its value, or '' when it is not there.
const P14_FOCUS = () => { const a = document.activeElement; return !!a && document.getElementById('setup').contains(a) && a.checked === true && a.value !== 'custom' && !a.closest('[hidden]') ? a.value : ''; };
const p14Shut = async (page) => { await page.evaluate(() => document.getElementById('setup-close').click()); await sleep(250); };
async function p14Label(ctx) {
  const bad = [];
  for (const [name, vp] of P14_SIZES) {
    const page = await openPage(ctx, `p14-banner-${vp.width}`, { view: vp });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      await p14Guard(page);
      const r = await page.evaluate(() => {
        const $ = (id) => document.getElementById(id), p = $('demo-banner').querySelector('p'), b = $('demo-choose').getBoundingClientRect();
        return { shown: !$('demo-banner').hidden, n: /1 of 5/.test(p.textContent), btn: b.height > 0 && b.top >= 0 && b.bottom <= innerHeight, lines: Math.round(p.getBoundingClientRect().height / parseFloat(getComputedStyle(p).lineHeight)),
          verb: $('demo-verb').textContent, region: $('demo-note').getAttribute('aria-label') === 'Demo notice' && $('demo-note').contains($('demo-banner')) && !$('demo-note').contains($('run-label')), label: $('run-label').hidden,
          sf: document.querySelector('.standfirst').textContent === 'Five simulations, one of them a fictional zombie virus.', sfLines: (() => { const s = document.querySelector('.standfirst'); return s.getClientRects().length ? Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)) : 0; })() };
      });
      if (!r.shown || !r.n || !r.btn || !r.region || !r.label || !r.sf || (vp.width === 375 && (r.lines > 2 || r.verb !== 'Tap')) || (vp.width === 1440 && r.verb !== 'Click') || (vp.width >= 1280 && r.sfLines !== 1)) bad.push(`${name} ${JSON.stringify(r)}`);
      if (vp.width === 1440) {
        await page.evaluate(() => document.getElementById('demo-choose').click());
        await waitFor(page, () => !document.getElementById('setup').hidden);
        await sleep(300);
        const f = await page.evaluate(P14_FOCUS);
        if (f !== 'zombie') bad.push('"Choose a simulation" did not focus the checked simulation');
        // with a custom disease left in the form (preset 0, one sp-R0 step): the disease choice, checked
        await p14Shut(page);
        await p14Open(page);
        await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
        await p14Pick(page, 0);
        await p14Set(page, 'sp-R0', 0, false, 1);
        await p14Shut(page);
        await page.evaluate(() => document.getElementById('demo-choose').click());
        await waitFor(page, () => !document.getElementById('setup').hidden);
        await sleep(300);
        const fc = await page.evaluate(P14_FOCUS);
        await p14Rule12(page);
        if (fc !== 'pathogen') bad.push(`"Choose a simulation" with a custom disease in the form focused ${fc || 'nothing checked in New outbreak'}`);
      }
      if (page._log.errors.length) bad.push(`${name} errors` + errNote(page));
    } finally { await page.close(); }
  }
  check('[p14-label] U14-8: the banner (in "Demo notice", "1 of 5" and "Choose a simulation" in the first view, Tap at 375 and Click at 1,440, at most two lines at 375) at the four sizes; the masthead line on one line at 1,280 and 1,440; "Choose a simulation" opens New outbreak with focus on the checked simulation, also with a custom disease left in the form (then the disease choice)',
    bad.length === 0, bad.slice(0, 3).join('; '));
  // the run label in each kind of run, at 1,440 (long) and 375 (short)
  const lb = [];
  for (const vp of [P14_SIZES[0][1], P14_SIZES[3][1]]) {
    const page = await openPage(ctx, `p14-label-${vp.width}`, { view: vp });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      await p14Guard(page);
      const L = await page.evaluate(() => { const P = window.ZSim.PATHOGEN; return P.PRESETS[P.PRESET_ORDER[0]].label; });
      const all = async (want, tag) => {
        await page.evaluate(() => document.getElementById('rl-all').click());
        await waitFor(page, () => !document.getElementById('setup').hidden);
        await sleep(300);
        const f = await page.evaluate(P14_FOCUS);
        await p14Rule12(page);
        if (f !== want) lb.push(`${vp.width} All five in ${tag} focused ${f || 'nothing checked in New outbreak'}`);
        await p14Shut(page);
      };
      const read = () => page.evaluate(() => {
        const $ = (id) => document.getElementById(id), Z = window.ZTerms, el = $('run-label'), t = (window.innerWidth < 700 ? $('rl-short') : $('rl-long')).textContent;
        // (RA-G1R3-2) All five takes a tap at its centre and in its lower quarter, which on touch reaches over the tiles below
        el.scrollIntoView({ block: 'center', behavior: 'instant' });
        const ab = $('rl-all').getBoundingClientRect(), hit = !el.hidden && [0.5, 0.875].every((f) => { const h = document.elementFromPoint(ab.left + ab.width / 2, ab.top + ab.height * f); return !!h && $('rl-all').contains(h); });
        return { hidden: el.hidden, t, hit, out: !$('demo-note').contains(el), all: !!$('rl-all'), lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)),
          ban: Z.BAN.some((w) => new RegExp('\\b' + w.replace(/ /g, '\\s+'), 'i').test(t)) || /\b(forecast|prediction|projection|futures)/i.test(t),
          names: window.ZSim.PATHOGEN.PRESET_ORDER.some((id) => t.includes(window.ZSim.PATHOGEN.PRESETS[id].label)) };
      });
      const phone = vp.width < 700, want = phone
        ? { z: '1 of 5: Zombie (fictional)', zc: '1 of 5: Zombie (fictional), custom', p: `2 of 5: ${L} · illustrative`, pc: 'Custom disease · illustrative' }
        : { z: 'Simulation 1 of 5: Zombie outbreak (fictional)', zc: 'Simulation 1 of 5: Zombie outbreak (fictional), custom strain', p: `Simulation 2 of 5: ${L} · illustrative scenario`, pc: 'Disease outbreak, custom settings · illustrative scenario' };
      await p14Open(page);
      await p14Start(page);
      const z = await read();
      if (z.hidden || z.t !== want.z || !z.out || !z.all || z.lines !== 1 || !z.hit) lb.push(`${vp.width} zombie ${JSON.stringify(z)}`);
      await all('zombie', 'a zombie run');
      // opening New outbreak pauses your own run, and closing leaves it paused
      await page.evaluate(() => window.ZedDebug.play());
      await p14Open(page);
      const ps = await page.evaluate(() => ({ playing: document.body.classList.contains('is-playing'), note: !document.getElementById('su-paused').hidden }));
      await page.evaluate(() => document.getElementById('setup-close').click());
      await sleep(400);
      ps.after = await page.evaluate(() => document.body.classList.contains('is-playing'));
      if (ps.playing || !ps.note || ps.after) lb.push(`${vp.width} pause ${JSON.stringify(ps)}`);
      await p14Open(page);
      await page.evaluate(() => { const r = document.querySelector('#strain-sliders input[type=range]'); r.value = String(+r.value + 1); r.dispatchEvent(new Event('input', { bubbles: true })); });
      await p14Start(page);
      const zc = await read();
      if (zc.t !== want.zc || zc.lines !== 1) lb.push(`${vp.width} custom strain ${JSON.stringify(zc)}`);
      await p14Open(page);
      await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
      await p14Pick(page, 0);
      await p14Start(page);
      await p14Rule12(page);
      const p = await read();
      if (p.t !== want.p || p.ban || p.lines !== 1 || !p.hit) lb.push(`${vp.width} disease ${JSON.stringify([p.t === want.p, p.ban, p.lines, p.hit])}`);
      await all(await page.evaluate(() => window.ZSim.PATHOGEN.PRESET_ORDER[0]), 'a COVID-19-like run');
      // (G1-RI-21) the phone's value for each of the four, written in place from .label (no choice, no run): one line each
      if (phone) {
        const w = await page.evaluate(() => {
          const P = window.ZSim.PATHOGEN, s = document.getElementById('rl-short'), el = document.getElementById('run-label'), t0 = s.textContent, lh = parseFloat(getComputedStyle(el).lineHeight);
          const n = P.PRESET_ORDER.map((id, k) => { s.textContent = `${k + 2} of 5: ${P.PRESETS[id].label} · illustrative`; return (k || s.textContent === t0 ? 0 : 9) + Math.round(el.getBoundingClientRect().height / lh); });
          s.textContent = t0;
          return n;
        });
        if (w.length !== 4 || w.some((n) => n !== 1)) lb.push(`375 the four phone values written in place: lines ${w.join(',')} (9+ when the first differs from the page's own)`);
      }
      await p14Open(page);
      await p14Set(page, 'sp-R0', 0, false, 1);
      await p14Start(page);
      await p14Rule12(page);
      const pc = await read();
      if (pc.t !== want.pc || pc.ban || pc.names || pc.lines !== 1) lb.push(`${vp.width} custom disease ${JSON.stringify([pc.t === want.pc, pc.ban, pc.names, pc.lines])}`);
      await all('pathogen', 'a custom disease (made from preset 0 by one sp-R0 step)');
      if (page._log.errors.length) lb.push(`${vp.width} errors` + errNote(page));
    } finally { await page.close(); }
  }
  check('[p14-label] U14-8: the run label, outside "Demo notice", one line at 1,440 and 375 px, with "All five" (a tap at its centre and in its lower quarter reaches it): a zombie run, a custom strain ("Simulation 1 of 5: Zombie outbreak (fictional), custom strain"), a COVID-19-like run and a custom disease (no number, no preset name), no banned word in the disease ones; at 375 px the phone value of each of the four, written in place, on one line; "All five" after each run focuses the checked simulation in New outbreak (the disease choice for a custom disease); opening New outbreak pauses your own run and closing leaves it paused',
    lb.length === 0, lb.slice(0, 3).join('; '));
  // hidden while the banner shows and in an exercise
  const page = await openPage(ctx, 'p14-label-ex', { view: P14_SIZES[0][1] });
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    const a = await page.evaluate(() => ({ banner: !document.getElementById('demo-banner').hidden, label: document.getElementById('run-label').hidden }));
    await page.evaluate(() => document.getElementById('demo-dismiss').click());
    const b = await page.evaluate(() => !document.getElementById('run-label').hidden && document.getElementById('rl-long').textContent === 'Simulation 1 of 5: Zombie outbreak (fictional)');
    await p10Start(page, P10_NODATA, null, false);
    const c = await page.evaluate(() => document.getElementById('run-label').hidden);
    check('[p14-label] U14-8: the run label is hidden while the demo\'s banner shows, shown in the demo once it is dismissed, and hidden in an exercise',
      a.banner && a.label && b && c && page._log.errors.length === 0, JSON.stringify([a, b, c]));
  } finally { await page.close(); }
}
// U14-7 (plan 2.1, plan 2.4.1) at 1,440 px: EP-1's line after Fog of war focuses "Plan an exercise", in view, with the drawer
// open, and U10-1's block keeps its text and place; the planner opened from New outbreak uses its outbreak ("Use the outbreak
// set in New outbreak": the plan holds the drawer's code, after two levers moved), and Ready's link, with its help, plans this
// run's outbreak. Codes and texts are compared, never printed.
async function p14Exercise(ctx) {
  const page = await openPage(ctx, 'p14-exercise', { view: P14_SIZES[0][1] });
  try {
    const bad = [];
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    const code0 = await page.evaluate(() => document.getElementById('code-input').value);
    const code = await page.evaluate(() => {
      const M = window.ZSim.PARAM_META, set = (k, v) => { const r = document.getElementById('rp-' + k); r.value = String(M.find((m) => m.key === k).steps.indexOf(v)); r.dispatchEvent(new Event('input', { bubbles: true })); };
      set('military', 1.5); set('travelPolicy', 3);
      return document.getElementById('code-input').value;
    });
    await page.evaluate(() => document.querySelector('#su-ex button').click());
    await sleep(400);
    await p14Guard(page);
    const a = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id), X = window.ZExercise, b = $('ex-plan'), r = b.getBoundingClientRect(), ep = $('su-ex'), s = $('setup-ex');
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { focus: document.activeElement === b, open: !$('setup').hidden, inView: r.height > 0 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5 && !!hit && b.contains(hit),
        line: ep.previousElementSibling === $('setup-fog-row') && ep.querySelector('button').textContent === X.t('entry.five') && ep.textContent === X.t('entry.five') + ' ' + X.t('entry.fiveHelp'),
        block: !s.hidden && s.previousElementSibling === $('btn-start') && [...s.querySelectorAll('h3, p, button')].map((x) => x.textContent).join(' | ') === 'Tabletop exercise | For training and exercises, not forecasting. | Plan an exercise | Open a plan or record' };
    });
    if (!a.focus || !a.open || !a.inView || !a.line || !a.block) bad.push('the exercise line ' + JSON.stringify(a));
    await p10Clip(page, false);
    // the plan the planner copies, one week long (its scenario as the planner holds it)
    const plan = async () => {
      if (!await waitFor(page, () => window.ZedDebug.exercise.state.sheet === 'plan')) return { src: 'no planner', clip: '' };
      const src = await page.evaluate(() => (document.querySelector('input[name="ex-pl-src"]:checked') || {}).value);
      await page.evaluate(() => { window.__clip = null; });
      await p10Set(page, '#ex-pl-weeks', '1');
      await page.evaluate(() => document.getElementById('ex-pl-copy').click());
      await waitFor(page, () => !!window.__clip, null, 30000);
      return { src, clip: (await page.evaluate(() => window.__clip || '')).replace(/\s+/g, '') };   // (the record's lines wrap inside the code)
    };
    await page.evaluate(() => document.getElementById('ex-plan').click());
    const b = await plan();
    if (b.src !== 'setup' || !b.clip.includes(code) || code === code0 || b.clip.includes(code0)) bad.push(`the planner from New outbreak: source ${b.src}, the drawer's code in the plan ${b.clip.includes(code)}, the default levels' ${b.clip.includes(code0)}`);
    await page.keyboard.press('Escape');
    await waitFor(page, () => !window.ZedDebug.exercise.state.sheet);
    await p14Open(page);
    await p14Start(page);
    const c0 = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id), X = window.ZExercise, l = $('rc-ex');
      return { shown: !$('ready-cue').hidden && $('ready-cue').contains(l), text: l.textContent === X.t('entry.fromReady'), help: l.getAttribute('aria-describedby') === 'rc-exh' && $('rc-exh').textContent === X.t('entry.fromReadyHelp'),
        code: decodeURIComponent(location.hash.slice(1)) };
    });
    // (G1-RI-3) the form made to differ from the run first: ZM-3's quick start on Kenya, then Esc
    await page.evaluate(() => window.ZedDebug.select('404'));
    await waitFor(page, () => !document.getElementById('country').hidden);
    await page.evaluate(() => document.getElementById('cp-start').click());
    await waitFor(page, () => !document.getElementById('setup').hidden);
    const dif = await page.evaluate((x) => document.getElementById('pz-select').value === '404' && document.getElementById('code-input').value !== x, c0.code);
    await page.keyboard.press('Escape');
    await waitFor(page, () => document.getElementById('setup').hidden);
    await page.evaluate(() => document.getElementById('rc-ex').click());
    const c = await plan();
    const back = await page.evaluate((x) => document.getElementById('code-input').value === x, c0.code);
    if (!c0.shown || !c0.text || !c0.help || !dif || !back || c.src !== 'setup' || !c.clip.includes(c0.code)) bad.push(`Ready's link: ${JSON.stringify([c0.shown, c0.text, c0.help, dif, back, c.src, c.clip.includes(c0.code)])}`);
    check('[p14-exercise] U14-7: New outbreak\'s exercise line (after Fog of war) focuses "Plan an exercise", in view, with the drawer open, and U10-1\'s block keeps its text and place; the planner opened from it uses the outbreak set in New outbreak (the plan holds the drawer\'s code, Military ×1.5 and Fortress set); Ready\'s "Plan an exercise with this outbreak", with its help on day-0 orders, opens the planner on this run\'s outbreak (after the form was made to differ: Kenya by ZM-3\'s quick start)',
      bad.length === 0 && page._log.errors.length === 0, bad.slice(0, 3).join('; ') || errNote(page));
  } finally { await page.close(); }
}
// U14-8's drawer cover (RS-5) at 1,440 × 900 and 1,280 × 720: a click on the map beside New outbreak lands on the cover and only
// closes the drawer: no country panel, the run as it was (the demo, and your own run at day 20, still paused).
async function p14Cover(ctx) {
  const bad = [];
  for (const [name, vp] of P14_SIZES.slice(0, 2)) {
    const page = await openPage(ctx, `p14-cover-${vp.width}`, { view: vp });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      for (const own of [false, true]) {
        if (own) { await p14Open(page); await p14Start(page); await page.evaluate(() => window.ZedDebug.runTo(20)); }
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(150);
        const pt = await countryPoint(page, '076');
        if (!pt) throw new Error('no point on Brazil');
        const day = await page.evaluate(() => { window.__p14c = window.ZedDebug.sim; return window.ZedDebug.sim.day; });
        await p14Open(page);
        await p14Guard(page);
        const o = await page.evaluate((p) => { const d = document.getElementById('setup').getBoundingClientRect(), e = document.elementFromPoint(p.x, p.y); return { beside: p.x < d.left, cover: !!e && e.id === 'su-cover' }; }, pt);
        await page.mouse.click(pt.x, pt.y);
        await sleep(400);
        const r = await page.evaluate(() => { const D = window.ZedDebug; return { closed: document.getElementById('setup').hidden, panel: document.getElementById('country').hidden, same: D.sim === window.__p14c, day: D.sim.day,
          playing: document.body.classList.contains('is-playing'), demo: D.run.demo }; });
        if (!o.beside || !o.cover || !r.closed || !r.panel || !r.same || r.day !== day || r.playing || r.demo === own) bad.push(`${name} ${own ? 'your run' : 'the demo'} ${JSON.stringify([o, r])}`);
      }
      if (page._log.errors.length) bad.push(`${name} errors` + errNote(page));
    } finally { await page.close(); }
  }
  check('[p14-label] U14-8: a click on the map beside New outbreak lands on its cover and only closes it (RS-5): no country panel opens and the run stays as it was, in the demo and in your own run, at 1,440 × 900 and 1,280 × 720',
    bad.length === 0, bad.slice(0, 3).join('; '));
}
// U14-20 (plan 2.5): setting up during a run. ZM-3 at 1,440 px: in your own run at day 30 the quick start on Kenya opens New
// outbreak there (the same sim and day, paused), Esc leaves the run, Start begins in Kenya; the demo's one press opens Ready.
// ZM-4 at 1,440 × 900, 1,280 × 720 and 768 × 1,024 with touch: India, the United States and Germany clicked or tapped on the
// map at day 40 show their Ground flights and the World response bar in view (the rail reads the end card, World response,
// the country, the dispatches), the tooltip gone, and on the tablet focus on the country's name with the map still on screen;
// Adjust, and Set in Ready on a desktop, brings every lever into view with focus on the first, nobody scrolling by hand.
// RS-3 at 375 × 760 with touch, after the demo's quick start: a tapped country's Ground flights and Seal borders in view in
// the sheet, which has not scrolled; the sheet's pause button and the map's top in view.
const P14_RAIL = (tablet) => {
  const $ = (id) => document.getElementById(id), iv = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
  const k = [...$('rail').children].map((e) => e.id), at = (id) => k.indexOf(id);
  const outs = [...document.querySelectorAll('#response-sliders output')].map((o) => o.textContent).join(' · ');
  return { open: !$('country').hidden, order: at('ex-desk') === 0 && at('endcard') < at('response') && at('response') < at('country') && at('country') < at('dispatches'),
    fold: $('response').classList.contains('is-folded'), bar: iv($('resp-bar')) && $('rb-lv').textContent === 'World response: ' + outs && $('resp-bar').getBoundingClientRect().bottom <= $('cp-name').getBoundingClientRect().top,
    air: iv($('cp-air')) && iv($('cp-border')), tip: $('tooltip').hidden, focus: !tablet || document.activeElement === $('cp-name'), map: $('map-wrap').getBoundingClientRect().bottom > 0 };
};
const P14_LEVERS = () => {
  const $ = (id) => document.getElementById(id), iv = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
  const ins = [...$('response-sliders').querySelectorAll('input[type=range]')];
  return { unfolded: !$('response').classList.contains('is-folded'), levers: ins.length >= 4 && ins.every(iv), focus: document.activeElement === ins[0] };
};
async function p14During(ctx) {
  {
    const page = await openPage(ctx, 'p14-during-zm3', { view: P14_SIZES[0][1] }), bad = [];
    try {
      await p14Seed(page);   // (plan 5.4: the quick start's run is stepped to day 30 below)
      await page.evaluate(() => window.ZedDebug.pause());
      await page.evaluate(() => window.ZedDebug.select('076'));
      await waitFor(page, () => !document.getElementById('country').hidden);
      const q0 = await page.evaluate(() => { const b = document.getElementById('cp-start'); return b.classList.contains('primary') && !b.hasAttribute('aria-haspopup'); });
      await page.evaluate(() => document.getElementById('cp-start').click());
      const q = await waitFor(page, () => window.ZedDebug.ready && document.getElementById('setup').hidden && window.ZedDebug.run.pz === '076');
      if (!q0 || !q) bad.push(`the demo's quick start: primary ${q0}, one press to Ready ${q}`);
      await page.evaluate(() => { window.ZedDebug.runTo(30); window.__p14 = window.ZedDebug.sim; window.ZedDebug.select('404'); });
      await waitFor(page, () => !document.getElementById('country').hidden);
      const st = () => page.evaluate(() => {
        const $ = (id) => document.getElementById(id), D = window.ZedDebug, b = $('cp-start');
        return { open: !$('setup').hidden, pz: $('pz-select').value, same: D.sim === window.__p14, day: D.sim.day, playing: document.body.classList.contains('is-playing'),
          popup: b.getAttribute('aria-haspopup'), primary: b.classList.contains('primary'), label: /^Start an? .+ outbreak here$/.test(b.textContent) };
      });
      const a = await st();
      await page.evaluate(() => document.getElementById('cp-start').click());
      await waitFor(page, () => !document.getElementById('setup').hidden);
      const b = await st();
      await page.keyboard.press('Escape');
      await waitFor(page, () => document.getElementById('setup').hidden);
      const c = await st();
      // (G1-RI-R3-2) a cancel by tabbing out of New outbreak puts the form's country back too, and leaves focus where it went
      // (Shift+Tab from its first stop: a Tab past the page's last control can leave a background page's document)
      await page.evaluate(() => document.getElementById('cp-start').click());
      await waitFor(page, () => !document.getElementById('setup').hidden);
      await page.evaluate(() => document.getElementById('setup-close').focus());
      let tabs = 0;
      for (; tabs < 60 && !(await page.evaluate(() => document.getElementById('setup').hidden)); tabs++) { await page.keyboard.down('Shift'); await page.keyboard.press('Tab'); await page.keyboard.up('Shift'); await sleep(90); await p14Rule12(page); }
      await sleep(150);
      const t = await page.evaluate(() => { const a = document.activeElement; return { shut: document.getElementById('setup').hidden, out: !!a && a !== document.body && !document.getElementById('setup').contains(a), pz0: window.ZedDebug.run.pz }; });
      t.tabs = tabs;
      await p14Open(page);
      t.pz = await page.evaluate(() => document.getElementById('pz-select').value);
      await page.keyboard.press('Escape');
      await waitFor(page, () => document.getElementById('setup').hidden);
      await page.evaluate(() => document.getElementById('cp-start').click());
      await waitFor(page, () => !document.getElementById('setup').hidden);
      await p14Start(page);
      const d = await page.evaluate(() => ({ pz: window.ZedDebug.run.pz, day: window.ZedDebug.sim.day, fresh: window.ZedDebug.sim !== window.__p14 }));
      if (a.popup !== 'dialog' || a.primary || !a.label || !b.open || b.pz !== '404' || !b.same || b.day !== 30 || b.playing || c.open || !c.same || c.day !== 30 || c.playing || d.pz !== '404' || d.day !== 0 || !d.fresh ||
        !t.shut || !t.out || t.pz !== t.pz0)
        bad.push('ZM-3 ' + JSON.stringify([a, b, c, t, d]));
      if (page._log.errors.length) bad.push('errors' + errNote(page));
    } finally { await page.close(); }
    check('[p14-during] U14-20: in your own run at day 30 "Start a … outbreak here" on Kenya (a secondary button that opens a dialog) opens New outbreak with Kenya, the same sim and day, paused; Esc, and tabbing out of it (focus left where it went), leave the run and put the form\'s country back; Start begins in Kenya; in the demo it is the primary button and one press opens Ready',
      bad.length === 0, bad.slice(0, 2).join('; '));
  }
  for (const [name, vp] of P14_SIZES.slice(0, 3)) {
    const page = await openPage(ctx, `p14-during-${vp.width}`, { view: vp }), bad = [], tablet = vp.width < 1100;
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      await p14Open(page);
      await p14Start(page);
      await page.evaluate(() => window.ZedDebug.runTo(40));
      for (const key of ['356', '840', '276']) {
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(150);
        const pt = await countryPoint(page, key);
        if (!pt) { bad.push(`${key}: no point on the map`); continue; }
        if (vp.hasTouch) await page.touchscreen.tap(pt.x, pt.y); else await page.mouse.click(pt.x, pt.y);
        await waitFor(page, () => !document.getElementById('country').hidden);
        await p14Settle(page);
        await p14Guard(page);
        const a = await page.evaluate(P14_RAIL, tablet);
        await page.evaluate(() => document.getElementById('rb-adj').click());
        await sleep(300);
        await p14Settle(page);
        await p14Guard(page);
        const b = await page.evaluate(P14_LEVERS);
        await page.evaluate(() => document.getElementById('cp-close').click());
        await sleep(150);
        const c = await page.evaluate(() => !document.getElementById('response').classList.contains('is-folded'));
        const no = [...Object.keys(a).filter((k) => !a[k]), ...Object.keys(b).filter((k) => !b[k]).map((k) => 'Adjust ' + k), ...(c ? [] : ['unfolded after closing'])];
        if (no.length) bad.push(`${key}: ${no.join(', ')}`);   // (G1-RI-7: the failing fields by name)
      }
      if (!tablet) {
        await p14Open(page);
        await p14Start(page);
        await page.evaluate(() => window.ZedDebug.select('276'));
        await waitFor(page, () => document.getElementById('response').classList.contains('is-folded'));
        await page.evaluate(() => document.getElementById('rc-set').click());
        await sleep(600);
        await p14Guard(page);
        const s = await page.evaluate(P14_LEVERS);
        if (!s.unfolded || !s.levers || !s.focus) bad.push('Set in Ready ' + JSON.stringify(s));
      } else if (vp.hasTouch) {
        // (G1-RI-13) in an exercise, whose World response is hidden, a tapped country's name and orders come into view
        await p10Start(page, P10_NODATA);
        await page.evaluate(() => window.scrollTo(0, 0));
        await sleep(150);
        const pt = await countryPoint(page, '356');
        if (!pt) bad.push('exercise: no point on the map');
        else {
          await page.touchscreen.tap(pt.x, pt.y);
          await waitFor(page, () => !document.getElementById('country').hidden);
          await p14Settle(page);
          await p14Guard(page);
          const e = await page.evaluate(() => {
            const $ = (id) => document.getElementById(id); const iv = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
            return { respHidden: !$('response').getClientRects().length, name: iv($('cp-name')), orders: iv($('cp-air')) && iv($('cp-border')), focus: document.activeElement === $('cp-name') };
          });
          if (Object.values(e).some((v) => !v)) bad.push('exercise ' + JSON.stringify(e));
        }
      }
      if (page._log.errors.length) bad.push('errors' + errNote(page));
    } finally { await page.close(); }
    check(`[p14-during] U14-20: at ${name}, India, the United States and Germany opened from the map at day 40: their Ground flights and Seal borders and the folded World response bar (its levels, above the country) in view, the rail in the page's order, the tooltip gone${tablet ? ', focus on the country\'s name and the map still on screen' : ''}; Adjust${tablet ? '' : ', and Set in Ready,'} brings every lever into view with focus on the first${vp.hasTouch ? '; in an exercise (World response hidden) a tapped country\'s name and orders come into view with focus on its name' : ''}`,
      bad.length === 0, bad.slice(0, 2).join('; '));
  }
  const page = await openPage(ctx, 'p14-during-375', { view: P14_SIZES[3][1] });
  let r = null, p = null;
  try {
    await p14Seed(page);   // (plan 5.4: the quick start's run is played below)
    await page.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.select('076'); });
    await waitFor(page, () => !document.getElementById('country').hidden);
    await page.evaluate(() => document.getElementById('cp-start').click());
    if (!await waitFor(page, () => window.ZedDebug.ready && document.getElementById('country').hidden)) throw new Error('the quick start did not open Ready');
    await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(200);
    const pt = await countryPoint(page, '356');
    if (!pt) throw new Error('no point on India');
    await page.touchscreen.tap(pt.x, pt.y);
    await waitFor(page, () => !document.getElementById('country').hidden);
    await sleep(600);
    await p14Guard(page);
    r = await page.evaluate(() => {
      const $ = (id) => document.getElementById(id), D = window.ZedDebug, s = $('country'), sr = s.getBoundingClientRect(), m = $('map-wrap').getBoundingClientRect();
      const inSheet = (el) => { const b = el.getBoundingClientRect(); return b.height > 0 && b.top >= Math.max(0, sr.top) - 0.5 && b.bottom <= Math.min(innerHeight, sr.bottom) + 0.5; };
      return { name: $('cp-name').textContent === D.world.countries[D.world.indexOf('356')].name, air: inSheet($('cp-air')), border: inSheet($('cp-border')), top: s.scrollTop,
        pause: inSheet($('cp-pause')) && s.querySelector('.panel-head').contains($('cp-pause')), map: m.top >= -0.5 && m.top < sr.top, label: $('cp-pause').getAttribute('aria-label') };
    });
    await page.evaluate(() => document.getElementById('cp-pause').click());
    await sleep(300);
    p = await page.evaluate(() => ({ playing: document.body.classList.contains('is-playing'), label: document.getElementById('cp-pause').getAttribute('aria-label') }));
    await page.evaluate(() => document.getElementById('cp-pause').click());
    await sleep(200);
    p.after = await page.evaluate(() => document.body.classList.contains('is-playing'));
    r.errors = page._log.errors.length;
  } finally { await page.close(); }
  check('[p14-during] U14-20: at 375 × 760 with touch, after the demo\'s quick start, a country tapped on the map shows its Ground flights and Seal borders in view in the sheet, which has not scrolled; the sheet\'s head holds a pause button that plays and pauses the run, and the map\'s top stays in view above the sheet',
    !!r && r.name && r.air && r.border && !r.top && r.pause && r.map && r.label === 'Play' && p.playing && p.label === 'Pause' && !p.after && !r.errors, JSON.stringify([r, p]));
  // (RA-G1R1-1, G1-RI-24) at 375 × 760 with touch, your own run at day 30: Kenya tapped, its sheet closed (where focus goes
  // without a detour), Kenya tapped again, its quick start (New outbreak), Esc; the sheet comes back with focus on the quick
  // start, and closing it sends focus to the same place as before, in view; New outbreak then shows the run's country again
  const pz = await openPage(ctx, 'p14-during-375-zm3', { view: P14_SIZES[3][1] });
  let z = null;
  try {
    await p14Seed(pz);   // (plan 5.4: the quick start's run is stepped to day 30 below)
    await pz.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.select('076'); });
    await waitFor(pz, () => !document.getElementById('country').hidden);
    await pz.evaluate(() => document.getElementById('cp-start').click());
    if (!await waitFor(pz, () => window.ZedDebug.ready && document.getElementById('country').hidden)) throw new Error('the quick start did not open Ready');
    await pz.evaluate(() => { window.ZedDebug.runTo(30); window.ZedDebug.pause(); });
    const tap = async () => {
      await pz.evaluate(() => window.scrollTo(0, 0));
      await sleep(200);
      const pt = await countryPoint(pz, '404');
      if (!pt) throw new Error('no point on Kenya');
      await pz.touchscreen.tap(pt.x, pt.y);
      await waitFor(pz, () => !document.getElementById('country').hidden);
      await sleep(600);
    };
    await tap();
    await pz.evaluate(() => document.getElementById('cp-close').click());
    await sleep(300);
    const base = await pz.evaluate(() => (document.activeElement || {}).id || '');
    await tap();
    await pz.evaluate(() => document.getElementById('cp-start').click());
    await waitFor(pz, () => !document.getElementById('setup').hidden);
    await sleep(300);
    await pz.keyboard.press('Escape');
    await waitFor(pz, () => document.getElementById('setup').hidden && !document.getElementById('country').hidden);
    await sleep(300);
    const back = await pz.evaluate(() => document.activeElement === document.getElementById('cp-start'));
    await pz.evaluate(() => document.getElementById('cp-close').click());
    await sleep(300);
    await p14Guard(pz);
    z = await pz.evaluate((b) => { const a = document.activeElement, r = a.getBoundingClientRect(); return { to: !!b && a.id === b, inView: r.height > 0 && r.top >= -0.5 && r.bottom <= innerHeight + 0.5 }; }, base);
    Object.assign(z, { base, back, day: await pz.evaluate(() => window.ZedDebug.sim.day) });
    await p14Open(pz);
    z.pz = await pz.evaluate(() => document.getElementById('pz-select').value);
    z.errors = pz._log.errors.length;
  } finally { await pz.close(); }
  check('[p14-during] U14-20: at 375 × 760 with touch, in your own run at day 30, Kenya\'s quick start cancelled by Esc brings its sheet back with focus on the quick start; closing the sheet then sends focus where it goes without that detour, in view; New outbreak afterwards shows the run\'s country, not Kenya',
    !!z && z.back && z.to && z.inView && z.day === 30 && z.pz === '076' && !z.errors, JSON.stringify(z));
}
// U14-27 (plan 2.1's smaller items) at 1,440 px: New outbreak opened from the untouched demo shows Brazil and Sprinter (ZM-9);
// the fallen tile's denominator is explained in visible text outside ts-fallen (ZM-11); Fog of war's note (FW-11); zombie and
// disease keep separate starting levels (D6); the month's hint in each mode's words (DM-10); the demo's quick start opens Ready
// (D2); and at 768 × 1,024 and 375 × 760 with touch the Ready cue's Set brings every lever into view (p14Cue).
async function p14Small(ctx) {
  const page = await openPage(ctx, 'p14-small', { view: P14_SIZES[0][1] }), bad = [];
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Guard(page);
    const t = await page.evaluate(() => {
      const n = document.getElementById('tn-fallen');
      return !n.closest('[hidden]') && !document.body.classList.contains('is-pathogen') && n.textContent === 'on the map' && !document.getElementById('ts-fallen').contains(n) && n.getBoundingClientRect().width > 0;
    });
    if (!t) bad.push('ZM-11: the denominator\'s note');
    await p14Open(page);
    const z = await page.evaluate(() => ({ pz: document.getElementById('pz-select').value, strain: (document.querySelector('#preset-options input:checked') || {}).value,
      fog: !window.ZedDebug.fog.avail || (!document.getElementById('setup-fog-row').hidden && (document.querySelector('#setup-fog-row .su-fognote') || {}).textContent === 'Also switches the view of the run on screen.'),
      hint: document.getElementById('su-hint').textContent === window.ZTerms.t('zombie', 'setup.monthHint') }));
    if (z.pz !== '076' || z.strain !== 'sprinter' || !z.fog || !z.hint) bad.push('the form from the demo ' + JSON.stringify(z));
    // D6: each mode's own starting levels (response levers only; defaults compared in the page)
    const set = (k, v) => page.evaluate((key, val) => {
      const M = (window.ZedDebug.setupMode === 'pathogen' ? window.ZSim.PATHOGEN : window.ZSim).PARAM_META, r = document.getElementById('rp-' + key);
      r.value = String(M.find((m) => m.key === key).steps.indexOf(val)); r.dispatchEvent(new Event('input', { bubbles: true }));
    }, k, v);
    const mode = async (m) => { await page.evaluate((x) => document.querySelector(`#outbreak-group input[value="${x}"]`).click(), m); await sleep(150); await p14Rule12(page); };
    const lv = () => page.evaluate(() => {
      const D = window.ZedDebug, L = D.setupLevels.levels, P = D.setupMode === 'pathogen', DP = P ? window.ZSim.PATHOGEN.DEFAULT_PARAMS : window.ZSim.DEFAULT_PARAMS;
      return { P, mil: L.military, tr: L.travelPolicy, milDef: L.military === DP.military, trDef: L.travelPolicy === DP.travelPolicy,
        hint: document.getElementById('su-hint').textContent === window.ZTerms.t(P ? 'pathogen' : 'zombie', 'setup.monthHint') };
    });
    await set('military', 1.5);
    await mode('pathogen');
    const d1 = await lv();
    await set('travelPolicy', 3);
    await mode('zombie');
    const z2 = await lv();
    await mode('pathogen');
    const d2 = await lv();
    if (!d1.P || !d1.milDef || !d1.hint || z2.P || z2.mil !== 1.5 || !z2.trDef || !z2.hint || !d2.P || d2.tr !== 3 || !d2.milDef || !d2.hint) bad.push('D6 and DM-10 ' + JSON.stringify([d1, z2, d2]));
    await page.evaluate(() => document.getElementById('setup-close').click());
    await page.evaluate(() => window.ZedDebug.select('076'));
    await waitFor(page, () => !document.getElementById('country').hidden);
    await page.evaluate(() => document.getElementById('cp-start').click());
    if (!await waitFor(page, () => window.ZedDebug.ready && document.getElementById('setup').hidden && !window.ZedDebug.run.demo)) bad.push('the demo\'s quick start did not open Ready');
    await p14Rule12(page);
    if (page._log.errors.length) bad.push('errors' + errNote(page));
  } finally { await page.close(); }
  for (const [name, vp] of P14_SIZES.slice(2)) {
    const r = await p14Cue(ctx, vp);
    if (!r || !r.focus || !r.inView || r.errors) bad.push(`${name}: Set ${JSON.stringify(r)}`);
  }
  // (G1-RI-R4-1) the demo's quick start by keyboard at each of the four sizes, 1,280 × 720 included: Ready with focus on Play,
  // and Play and the Ready cue's Set in view
  for (const [name, vp] of P14_SIZES) {
    const q = await openPage(ctx, `p14-quick-${vp.width}`, { view: vp });
    try {
      await q.evaluate(() => { window.ZedDebug.pause(); window.ZedDebug.select('076'); });
      await waitFor(q, () => !document.getElementById('country').hidden);
      await q.focus('#cp-start');
      await q.keyboard.press('Enter');
      if (!await waitFor(q, () => window.ZedDebug.ready && !window.ZedDebug.run.demo)) { bad.push(`${name}: the quick start did not open Ready`); continue; }
      await sleep(300);
      await p14Rule12(q);
      await p14Guard(q);
      const v = await q.evaluate(() => {
        const $ = (id) => document.getElementById(id), i = (e) => { const b = e.getBoundingClientRect(); return b.top >= -0.5 && b.bottom <= innerHeight + 0.5; };
        return { focus: document.activeElement === $('btn-play'), play: i($('btn-play')), set: i($('rc-set')) };
      });
      if (!v.focus || !v.play || !v.set || q._log.errors.length) bad.push(`${name}: the quick start ${JSON.stringify(v)}${errNote(q)}`);
    } finally { await q.close(); }
  }
  check('[p14-small] U14-27: from the untouched demo New outbreak shows Brazil and Sprinter; the fallen tile\'s "on the map" in visible text outside ts-fallen; Fog of war\'s note; zombie and disease keep their own starting levels; the month\'s hint in each mode\'s words; the demo\'s quick start opens Ready, and by keyboard at 1,440 × 900, 1,280 × 720, 768 × 1,024 and 375 × 760 with touch leaves focus on Play with Play and the Ready cue\'s Set in view; at 768 × 1,024 and 375 × 760 with touch the Ready cue\'s Set brings every lever into view with focus on the first',
    bad.length === 0, bad.slice(0, 3).join('; '));
}
// plan 4.1's accessibility runs for stage 1's new states, beside U12-4's matrix (which scans New outbreak from the demo, and an
// open country, so the folded bar beside it): axe as U12-4 runs it (p12Axe: K4 hidden first, every scroll place) on Ready
// (its cue, Set and the exercise link), the folded bar (1,440 px) or the country sheet with its pause button (390 px) in your
// own run, and New outbreak over your paused run (two columns at 1,440 px, one at 390), zombie and disease (preset 0), light
// and dark. Rule ids, impacts and selectors only.
async function p14Axe(ctx) {
  const c = p12Cell('p14'), errs = [];
  for (const view of [VIEW.desktop, VIEW.phone, P14_SIZES[2][1], P14_SIZES[1][1]]) {
    for (const P of [false, true]) {
      const page = await openPage(ctx, `p14-axe-${view.width}-${P ? 'disease' : 'zombie'}`, { view });
      const scan = async (name) => {
        for (const th of ['light', 'dark']) {
          const k = `${P ? 'disease' : 'zombie'} ${name} ${th} ${view.width}`;
          await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: th }]);
          await sleep(120);
          try { c.add(k, await p12Axe(page)); } catch (e) { c.fail(k, e); }
        }
        await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
      };
      try {
        await page.evaluate(() => window.ZedDebug.pause());
        await p14Open(page);
        if (P) await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
        await p14Rule12(page);
        await p14Start(page);
        await p14Rule12(page);
        await scan('Ready');
        await page.evaluate(() => { window.ZedDebug.runTo(20); window.ZedDebug.select('076'); });
        if (!await waitFor(page, () => !document.getElementById('country').hidden)) throw new Error('no country panel');
        await sleep(400);
        await scan(view.width > 699 ? 'the folded bar' : 'the country sheet');
        await page.evaluate(() => document.getElementById('cp-close').click());
        // (RA-G1R3-1) a mid-run change first, so that New outbreak offers the run's levels (#su-use), and a custom strain or
        // disease in the form, so that the Custom card shows
        await p14Set(page, 'p-military', 0, true, 1);
        await page.evaluate(() => window.ZedDebug.pause());
        await sleep(300);
        await p14Open(page);
        if (P) await p14Set(page, 'sp-R0', 0, false, 1);
        else await page.evaluate(() => { const r = document.querySelector('#strain-sliders input[type=range]'); r.value = String(+r.value < +r.max ? +r.value + 1 : +r.value - 1); r.dispatchEvent(new Event('input', { bubbles: true })); });
        await p14Rule12(page);
        if (!await page.evaluate(() => !document.getElementById('su-use').hidden && !document.getElementById('su-custom').hidden)) errs.push(`${P ? 'disease' : 'zombie'} ${view.width}: the link or the Custom card not shown`);
        await scan('New outbreak over your run');
        await p14Rule12(page);
      } catch (e) { c.fail(`${P ? 'disease' : 'zombie'} ${view.width}`, e); if (/rule 12 stop/.test(e.message)) throw e; }
      finally {
        const pe = page._log.errors.filter((x) => !P12_NETFAIL.test(x));
        if (pe.length) errs.push(`${P ? 'disease' : 'zombie'} ${view.width}: ${pe.length} page error(s)`);
        await page.close();
      }
    }
  }
  check('[p14-axe] plan 4.1: axe 4.13.0 as U12-4 runs it on Ready, the folded bar (from 700 px) or the country sheet (390 px) in your own run, and New outbreak over your paused run after a mid-run change (the run\'s-levels link and the Custom card shown), zombie and disease, light and dark, 1,440, 1,280, 768 (touch) and 390 px: no WCAG or serious best-practice violation',
    c.bad.length === 0 && c.notRun.size === 0 && c.errors.length === 0 && c.states === 48 && errs.length === 0, c.note() + (errs.length ? '; ' + errs.join('; ') : ''));
}
// (G1-RI-20, RA-G1R1-7) plan 4.1's accessibility runs for stage 1's states. 2.4.11 while tabbing: New outbreak from its first
// control to Start (zombie and disease at 390 × 844 with touch, zombie at 320 × 256), your own run from Play through the
// folded World response bar to the country's orders at 1,280 × 720, and the country sheet round to its pause button at
// 390 px, and from Play into the open sheet at 390 px and 320 × 256 (RA-G1R4-1); every focus stop at least partly
// visible (a point of it inside the view hits it; a radio counts as its card).
// Forced colours at 1,440 px: the checked simulation, strain chip and disease card have a solid outline of 2 px or more.
// Rule 12 is read after every key; stops are named by id or tag only.
const P14_SEEN = () => {
  const a = document.activeElement;
  if (!a || a === document.body) return { id: '', ok: false };
  const el = a.closest('.preset, .mode-opt') || a, r = el.getBoundingClientRect();
  const x0 = Math.max(0, r.left), x1 = Math.min(innerWidth, r.right), y0 = Math.max(0, r.top), y1 = Math.min(innerHeight, r.bottom);
  let ok = false;
  for (let i = 1; i < 4 && x1 > x0 && y1 > y0 && !ok; i++) for (let j = 1; j < 4 && !ok; j++) { const h = document.elementFromPoint(x0 + (x1 - x0) * i / 4, y0 + (y1 - y0) * j / 4); ok = !!h && el.contains(h); }
  return { id: a.id || a.tagName + (a.name ? '[' + a.name + ']' : ''), ok };
};
async function p14Walk(page, start, stop, need, tag, bad) {
  await page.evaluate((s) => document.querySelector(s).focus(), start);
  const seen = new Set();
  for (let k = 0; k < 60; k++) {
    await page.keyboard.press('Tab');
    await sleep(90);
    await p14Rule12(page);
    const s = await page.evaluate(P14_SEEN);
    seen.add(s.id);
    if (!s.ok) bad.push(`${tag}: ${s.id || 'nothing'} not visible`);
    if (s.id === stop) break;
  }
  for (const n of [...need, stop]) if (!seen.has(n)) bad.push(`${tag}: ${n} not reached`);
}
async function p14Focus(ctx) {
  const bad = [];
  for (const [tag, vp] of [['390', VIEW.phone], ['320×256', { width: 320, height: 256, deviceScaleFactor: 1 }]]) {
    const page = await openPage(ctx, `p14-walk-${vp.width}`, { view: vp });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      await p14Open(page);
      await p14Guard(page);
      await p14Walk(page, '#pz-select', 'btn-start', ['su-more', 'rp-surveillance'], `New outbreak ${tag} zombie`, bad);
      if (vp.width === 390) {
        await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
        await sleep(150);
        await p14Rule12(page);
        await p14Walk(page, '#pz-select', 'btn-start', ['su-more', 'sp-orders'], `New outbreak ${tag} disease`, bad);
        await p14Start(page);
        await page.evaluate(() => window.ZedDebug.select('356'));
        await waitFor(page, () => !document.getElementById('country').hidden);
        await sleep(500);
        await p14Rule12(page);
        await p14Walk(page, '#cp-close', 'cp-pause', [], `the country sheet ${tag}`, bad);
      }
      // (RA-G1R4-1) your own run in Ready with a country's sheet open: from Play through the transport, the Ready cue, the
      // timeline and World response's levers into the sheet, each stop that sits under the sheet is scrolled above it (WCAG C43)
      if (vp.width !== 390) {
        await p14Start(page);
        await page.evaluate(() => window.ZedDebug.select('076'));
        await waitFor(page, () => !document.getElementById('country').hidden);
        await sleep(500);
        await p14Rule12(page);
      }
      await p14Guard(page);
      await p14Walk(page, '#btn-play', 'cp-pause', ['scrubber', 'p-surveillance', 'p-cordons'], `Play to the country sheet ${tag}`, bad);
      if (page._log.errors.length) bad.push(`${tag} errors` + errNote(page));
    } finally { await page.close(); }
  }
  {
    const page = await openPage(ctx, 'p14-walk-1280', { view: P14_SIZES[1][1] });
    try {
      await page.evaluate(() => window.ZedDebug.pause());
      await p14Open(page);
      await p14Start(page);
      await page.evaluate(() => { window.ZedDebug.runTo(20); window.ZedDebug.select('076'); });
      await waitFor(page, () => document.getElementById('response').classList.contains('is-folded'));
      await sleep(400);
      await p14Guard(page);
      await p14Walk(page, '#btn-play', 'cp-air', ['rb-adj'], 'the folded bar 1,280', bad);
      if (page._log.errors.length) bad.push('1,280 errors' + errNote(page));
    } finally { await page.close(); }
  }
  check('[p14-a11y] plan 4.1: 2.4.11 while tabbing, every focus stop at least partly visible: New outbreak to Start (zombie and disease at 390 × 844 with touch, zombie at 320 × 256), your own run from Play through the folded World response bar to the country\'s orders at 1,280 × 720, and the country sheet to its pause button at 390 px; from Play into the open country sheet at 390 × 844 with touch and 320 × 256, through World response\'s levers, each stop under the sheet scrolled above it',
    bad.length === 0, bad.slice(0, 4).join('; '));
  const page = await openPage(ctx, 'p14-forced', { view: P14_SIZES[0][1] }), fc = [];
  try {
    await page.evaluate(() => window.ZedDebug.pause());
    await p14Open(page);
    await p14Guard(page);
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'active' }] });
    await sleep(300);
    const look = (sels) => page.evaluate((ss) => ss.map((s) => { const e = document.querySelector(s); if (!e) return s + ' missing'; const c = getComputedStyle(e); return c.outlineStyle === 'solid' && parseFloat(c.outlineWidth) >= 2 ? '' : `${s} ${c.outlineStyle} ${c.outlineWidth}`; }).filter(Boolean), sels);
    if (!await page.evaluate(() => matchMedia('(forced-colors: active)').matches)) fc.push('forced colours were not emulated');
    fc.push(...await look(['#outbreak-group .mode-opt:has(> input:checked)', '#preset-options .preset:has(> input:checked)']));
    await page.evaluate(() => document.querySelector('#outbreak-group input[value="pathogen"]').click());
    await p14Pick(page, 0);
    fc.push(...await look(['#outbreak-group .mode-opt:has(> input:checked)', '#pg-preset-options .preset:has(> input:checked)']));
    await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'forced-colors', value: 'none' }] });
    await cdp.detach().catch(() => {});
    if (page._log.errors.length) fc.push('errors' + errNote(page));
  } finally { await page.close(); }
  check('[p14-a11y] plan 4.1: forced colours: in New outbreak the checked simulation and strain chip (zombie mode) and the checked simulation and disease card (preset 0) each have a solid outline of 2 px or more',
    fc.length === 0, fc.join('; '));
}
async function p14Main(browser) {
  let stop = false;
  const each = async (name, fn) => {
    if (stop) return;
    const ctx = await browser.createBrowserContext();
    try { await fn(ctx); } catch (e) {
      const m = e && e.message ? e.message.split('\n')[0] : String(e);
      if (/rule 12 stop/.test(m)) stop = true;
      check(name, false, 'threw: ' + m);
    } finally { await ctx.close(); }
  };
  await each('[p14-drawer] U14-1 and U14-2 the chooser and the levers in view', p14Drawer);
  await each('[p14-choices] U14-1 and U14-2 the choices and the code', p14Choices);
  await each('[p14-ready] U14-3 Ready', p14Ready);
  await each('[p14-day0] U14-4 the day-0 rule', p14Day0);
  await each('[p14-carry] U14-5 the carry-over', p14Carry);
  await each('[p14-codes] U14-6 old codes', p14Codes);
  await each('[p14-exercise] U14-7 the planner and the exercise links', p14Exercise);
  await each('[p14-label] U14-8 the banner and the run label', p14Label);
  await each('[p14-label] U14-8 the drawer\'s cover', p14Cover);
  await each('[p14-during] U14-20 setting up during a run', p14During);
  await each('[p14-small] U14-27 the smaller items', p14Small);
  await each('[p14-axe] plan 4.1 axe on stage 1\'s new states', p14Axe);
  await each('[p14-a11y] plan 4.1 2.4.11 while tabbing and forced colours', p14Focus);
}

(opt.futures ? futuresMain() : main()).catch((e) => { console.error('smoke: fatal', e); process.exit(1); });
