// Build tests (SPEC §7.1, Builder B): run build() into a temp dir and check the artifact fragment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { build, CDN_SCRIPTS, PREVIEW_HEAD, PREVIEW_TAIL, MAX_BYTES, TITLE, INLINE_SCRIPTS, PLACEHOLDERS, ZREALISM_ROWS, REALISM_MAX_BYTES, REALISM_FILE } from '../build.mjs';
import { buildZData, zdataHash } from '../tools/zdata.mjs';
// Package 12 (plan §8, builder V): the two outputs.
import { cp, readdir } from 'node:fs/promises';
import { OFFLINE_MAX_BYTES, OUTPUTS, OFFLINE_FILES, FONT_LINKS, HOST_RESET, NOTICES, NOTICE_CSS, ZDATA_BUILT_AT, builtAtFrom, cspFor, offlineBanList, BANNED_IN_SCRIPTS } from '../build.mjs';
import { verifyOffline } from '../tools/vendor-verify.mjs';
// Package 12 (review G2 round 2): tools/protected.mjs's guarded compile (plan section 4.7).
import { checkSyntax, syntaxNote, compileGuarded, guardNote } from '../tools/protected.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// Package 12 (review G2 round 2): the guarded syntax pre-check runs before any test of this file. Two checks below compile
// the built page's scripts: the pre-package 'no stray </script inside inlined content' (unguarded: its failure would print
// the offending source line) and B12-1 (guarded). A line V8 reports can lie inside a protected range of src/app.js (plan
// section 4.7), so if src/app.js does not compile, as it is or as the build inlines it, no test of this file runs, and the failure
// names the error and its line number only.
{
  const syntax = checkSyntax({ root: ROOT });
  if (!syntax.ok) throw new Error(`src/app.js does not compile: ${syntaxNote(syntax)}; no test of test/build.test.mjs runs until it does (node tools/protected.mjs)`);
}
const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap';
const LS = String.fromCharCode(0x2028);
// B12-5's bounds. Package 14 re-pins them to 1,680,000 bytes for the fragment and 2,260,000 for the offline file, D19 (a)'s
// bounds raised by 20,000 at stage 3, by 20,000 again in stage 5's fix round and, the fragment's and then the offline file's (G5's fix round), by 20,000 more each when a build passed that pin (plan 5.4, the user's direction on size; package 12 pinned min(S11 + 40,000, 1,560,000) = 1,553,119, S11 being
// package 11's fragment, 1,513,119, and 2,200,000).
const FRAGMENT_BOUND = 1680000;
const OFFLINE_BOUND = 2260000;
const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

/** Inline (src-less) script bodies, in document order. */
const inlineScripts = (html) => [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
/** The fragment with inline script and style bodies removed (markup only). */
const markupOnly = (html) => html.replace(/<script>[\s\S]*?<\/script>/g, '<script></script>').replace(/<style>[\s\S]*?<\/style>/g, '<style></style>');

async function tempDir(tag) {
  return mkdtemp(path.join(os.tmpdir(), `zed-build-${tag}-`));
}

// ---------------------------------------------------------------------------
// 1. The real project, built into a temp directory.
// ---------------------------------------------------------------------------
test('real build: fragment, preview and contract', async (t) => {
  const dir = await tempDir('real');
  t.after(() => rm(dir, { recursive: true, force: true }));
  const outFile = path.join(dir, 'out', 'index.html');
  const res = await build({ root: ROOT, outFile, quiet: true });
  const html = await readFile(outFile, 'utf8');
  const preview = await readFile(path.join(dir, 'out', 'preview.html'), 'utf8');
  const bytes = (await stat(outFile)).size;

  await t.test('every placeholder is replaced', () => {
    assert.doesNotMatch(html, /<!--@[A-Za-z0-9_]*-->/);
    assert.match(html, /<style>[\s\S]{1000,}<\/style>/, 'styles inlined');
    assert.ok(html.includes('<script>window.ZDATA='), 'ZDATA inlined');
  });

  await t.test('no stray </script inside inlined content', () => {
    // 2 CDN scripts + ZDATA + REALISM + SIM + OFFICIAL + TERMS + EXERCISE + APP, and not one more closing tag.
    assert.equal(INLINE_SCRIPTS, 7);
    assert.deepEqual([...PLACEHOLDERS], ['FONTS', 'STYLES', 'VENDOR', 'ZDATA', 'REALISM', 'SIM', 'OFFICIAL', 'TERMS', 'EXERCISE', 'APP']);   // package 12: FONTS, VENDOR
    assert.equal((html.match(/<\/script/gi) || []).length, CDN_SCRIPTS.length + INLINE_SCRIPTS);
    const bodies = inlineScripts(html);
    assert.equal(bodies.length, INLINE_SCRIPTS);
    for (const body of bodies) {
      assert.doesNotMatch(body, /<\/script/i);
      assert.doesNotMatch(body, /<!--/);
      assert.doesNotThrow(() => new vm.Script(body), 'inlined script compiles (not truncated)');
    }
    // ZDATA, the realism scores and sim.js evaluate to the real objects.
    const ctx = vm.createContext({});
    ctx.window = ctx; ctx.self = ctx;
    vm.runInContext(bodies[0], ctx);
    // Realism package 3: 177 map rows plus the 27 small countries.
    assert.equal(ctx.ZDATA.countries.length, 204);
    assert.equal(ctx.ZDATA.countries.filter((c) => c.point).length, 27);
    assert.ok(Array.isArray(ctx.ZDATA.airports) && ctx.ZDATA.airports.length > 300);
    vm.runInContext(bodies[1], ctx);
    assert.ok(ctx.ZREALISM === null || typeof ctx.ZREALISM === 'object');
    vm.runInContext(bodies[2], ctx);
    assert.equal(typeof ctx.ZSim, 'object');
    // Package 6: the observer (window.ZOfficial), inlined between the engine and the app.
    vm.runInContext(bodies[3], ctx);
    assert.equal(typeof ctx.ZOfficial, 'object');
    assert.equal(ctx.ZOfficial.VERSION, '1');
    assert.equal(typeof ctx.ZOfficial.observe, 'function');
    // Package 4 (SPEC §3): the engine with regions; ZDATA version 5 carries them.
    assert.equal(ctx.ZSim.VERSION, '5');   // package 9's engine ('4' before)
    assert.equal(ctx.ZDATA.version, 5);
    assert.ok(ctx.ZDATA.regions && Array.isArray(ctx.ZDATA.regions.rows) && ctx.ZDATA.regions.rows.length > 0, 'ZDATA.regions');
    // Package 11: the page's keyed per-mode strings (window.ZTerms), the fifth inline script, between the observer and
    // the exercise module; it needs nothing before it.
    vm.runInContext(bodies[4], ctx);
    assert.equal(typeof ctx.ZTerms, 'object');
    assert.equal(ctx.ZTerms.VERSION, '1');
    assert.equal(typeof ctx.ZTerms.t, 'function');
    assert.equal(ctx.ZTerms.t('pathogen', 'stamp'), 'Illustrative scenario: not a forecast');
    assert.equal(res.terms, true, 'build() reports the terms module as inlined');
    // Package 10: the exercise module (window.ZExercise), the sixth inline script, between the terms and the app.
    vm.runInContext(bodies[5], ctx);
    assert.equal(typeof ctx.ZExercise, 'object');
    assert.equal(ctx.ZExercise.VERSION, '1');
    assert.equal(typeof ctx.ZExercise.adapter, 'function');
    assert.equal(typeof ctx.ZExercise.USE, 'string');
    assert.equal(res.exercise, true, 'build() reports the exercise module as inlined');
  });

  // U-1 (SPEC §7.1): the guide's hooks, the realism scores and their staleness, the formula facts, the help credits.
  await t.test('U-1: guide DOM ids exist exactly once', () => {
    const markup = markupOnly(html);
    for (const id of ['btn-guide', 'guide', 'guide-title', 'guide-close', 'guide-toc', 'guide-body', 'help-guide', 'standfirst-n',
      // Package 6 (fog of war): the toggle (map tools, setup), the masthead stamp, the end card's reveal and the legend's key.
      'btn-fog', 'setup-fog', 'fog-stamp', 'ec-reveal', 'ec-reveal-map', 'legend-nodata']) {
      assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    }
    assert.match(markup, /<div id="guide" class="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title" hidden>/);
    // (package 12, E7 (WCAG 2.5.3): no aria-label; the name is the visible text; package 14, RS-12: one name at every width,
    // "How it works": the expected value changed with each fix, the test's name did not)
    assert.match(markup, /<button id="btn-guide" aria-expanded="false" aria-controls="guide" title="How it works \(G\)">How it works<\/button>/);
    // The masthead's first tool is "How it works".
    const tools = markup.slice(markup.indexOf('class="mast-tools"'));
    assert.ok(tools.indexOf('id="btn-guide"') < tools.indexOf('id="btn-setup"'));
  });

  await t.test('U-1: window.ZREALISM is valid JSON (or null), under 16 KB, with scores only', async () => {
    const m = html.match(/<script>window\.ZREALISM=([\s\S]*?);<\/script>/);
    assert.ok(m, '<!--@REALISM--> replaced');
    assert.ok(Buffer.byteLength(m[1], 'utf8') <= REALISM_MAX_BYTES, `${m[1].length} bytes`);
    const Z = JSON.parse(m[1]);
    if (Z === null) return;
    assert.equal(Z.version, 1);
    assert.equal(Z.source, REALISM_FILE);
    assert.equal(REALISM_FILE, 'tools/realism-v9.json');
    assert.deepEqual(Z.rows.map((r) => r.id), ZREALISM_ROWS.filter((id) => Z.rows.some((r) => r.id === id)));
    for (const r of Z.rows) {
      assert.deepEqual(Object.keys(r).filter((k) => !['id', 'label', 'value', 'display', 'target', 'status', 'heldOut', 'rhoDist', 'rhoPax', 'ci90', 'n', 'ge15', 'ge120', 'usa',
        'never', 'allOverrun', 'leftOut', 'origins', 'preRegistered', 'near'].includes(k)), [], r.id);
    }
    // Package 5 (SPEC §4.2): the near-limit flag is {warn, text} only, never on a held-out row, and warns only on a
    // passing row.
    for (const r of Z.rows.filter((x) => Object.prototype.hasOwnProperty.call(x, 'near'))) {
      assert.equal(r.heldOut, false, `${r.id}: a held-out row carries no near-limit flag`);
      if (r.near === null) continue;
      assert.deepEqual(Object.keys(r.near), ['warn', 'text'], r.id);
      assert.equal(typeof r.near.warn, 'boolean', r.id);
      assert.equal(typeof r.near.text, 'string', r.id);
      if (r.near.warn) assert.equal(r.status, 'PASS', `${r.id}: only a passing row is near its limit`);
    }
    // Decision D1 (SPEC Appendix A1): the slope rows' pre-registered target, numbers and flags only.
    for (const r of Z.rows.filter((x) => x.preRegistered)) {
      assert.ok(['regions.timingOff', 'regions.timingOn'].includes(r.id), r.id);
      assert.deepEqual(Object.keys(r.preRegistered), ['target', 'met', 'carriesTarget'], r.id);
      assert.ok(r.preRegistered.target === null || typeof r.preRegistered.target === 'number', r.id);
    }
    // The final review's extras: the holdout's day-730 sentinel count, its all-overrun median and the countries left out
    // (iso3 codes), and the shares behind regions.origins (numbers only).
    const ho = Z.rows.find((r) => r.id === 'regions.holdout');
    if (ho) {
      assert.ok(Number.isInteger(ho.never) && ho.never >= 0 && ho.never <= ho.n, 'regions.holdout never');
      assert.ok(ho.allOverrun && Number.isInteger(ho.allOverrun.n) && ho.allOverrun.n + ho.never === ho.n, 'regions.holdout allOverrun');
      assert.ok(Array.isArray(ho.leftOut) && ho.leftOut.every((c) => /^[A-Z]{3}$/.test(c)), 'regions.holdout leftOut');
    }
    const og = Z.rows.find((r) => r.id === 'regions.origins');
    if (og) {
      assert.deepEqual(Object.keys(og.origins), ['CHN', 'USA', 'IND', 'RUS']);
      for (const v of Object.values(og.origins)) for (const c of Object.values(v.presets)) {
        for (const side of [c.regions, c.onePool]) if (side) assert.ok(side.contained >= 0 && side.contained <= 1 && side.fell >= 0 && side.fell <= 1);
      }
    }
    // No reference dates are inlined: nothing that looks like a date, and no per-country arrays.
    assert.doesNotMatch(m[1], /\d{4}-\d{2}-\d{2}/);
    assert.ok(Z.rows.every((r) => !Array.isArray(r.value)));
    // Held-out rows carry no target.
    for (const r of Z.rows.filter((x) => x.id.startsWith('heldout.'))) { assert.equal(r.heldOut, true); assert.equal(r.target, null); }
  });

  await t.test('U-1: ZREALISM.stale is true exactly when the engine or the ZDATA differ from the scores file', async () => {
    const m = html.match(/<script>window\.ZREALISM=([\s\S]*?);<\/script>/);
    const Z = JSON.parse(m[1]);
    let file = null;
    try { file = JSON.parse(await readFile(path.join(ROOT, REALISM_FILE), 'utf8')); } catch (e) { file = null; }
    if (!file) { assert.equal(Z, null); return; }
    const simSha = sha256(await readFile(path.join(ROOT, 'src', 'sim.js')));
    const zd = zdataHash(await buildZData({ root: ROOT, quiet: true }));
    const want = file.engine.simSha256 !== simSha || file.engine.zdataSha256 !== zd;
    assert.equal(Z.stale, want, `sim ${simSha.slice(0, 8)} vs ${String(file.engine.simSha256).slice(0, 8)}, zdata ${zd.slice(0, 8)} vs ${String(file.engine.zdataSha256).slice(0, 8)}`);
    assert.equal(Z.simSha256, file.engine.simSha256);
    assert.equal(Z.zdataSha256, file.engine.zdataSha256);
  });

  // U4-1 (SPEC §7.1): the scores come from tools/realism-v9.json (package 11), measured on this engine and ZDATA (fresh), with the
  // region rows; the United States' last-stand medians travel with the holdout detail row.
  await t.test('U4-1: fresh package-11 scores (tools/realism-v9.json) with the region rows, ZDATA version 5, page under 2 MB', async () => {
    const m = html.match(/<script>window\.ZREALISM=([\s\S]*?);<\/script>/);
    const Z = JSON.parse(m[1]);
    assert.ok(Z, 'scores bundled');
    assert.equal(Z.stale, false, 'tools/realism-v9.json matches src/sim.js and the ZDATA');
    assert.equal(res.realism && res.realism.stale, false);
    const ids = Z.rows.map((r) => r.id);
    for (const id of ['regions.timingOff', 'regions.timingOn', 'regions.timingStepOff', 'regions.timingStepOn', 'regions.holdout',
      'regions.holdoutDetail', 'regions.data', 'perf.futures', 'regions.origins']) {
      assert.ok(ZREALISM_ROWS.includes(id), `${id} in ZREALISM_ROWS`);
      assert.ok(ids.includes(id), `${id} bundled`);
    }
    const hd = Z.rows.find((r) => r.id === 'regions.holdoutDetail');
    assert.ok(hd.usa && 'on' in hd.usa && 'off' in hd.usa, 'holdoutDetail.usa');
    for (const side of ['on', 'off']) assert.ok(hd.usa[side] === null || hd.usa[side].median === null || typeof hd.usa[side].median === 'number');
    // No pooled timing row: the guide never shows a pooled slope.
    assert.ok(!ids.some((id) => /^regions\.timingPooled/.test(id)), 'no pooled timing rows bundled');
    assert.ok(bytes < MAX_BYTES, `${bytes} bytes`);
  });

  await t.test('U-1: every GUIDE_FORMULA_FACTS expression appears verbatim in src/sim.js', async () => {
    const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
    const sim = await readFile(path.join(ROOT, 'src', 'sim.js'), 'utf8');
    const block = app.slice(app.indexOf('const GUIDE_FORMULA_FACTS'), app.indexOf('});', app.indexOf('const GUIDE_FORMULA_FACTS')));
    const facts = [...block.matchAll(/(\w+): \{ text: '([^']+)', expr: '([^']+)' \}/g)].map((x) => ({ id: x[1], text: x[2], expr: x[3] }));
    assert.deepEqual(facts.map((f) => f.id), ['closeLag', 'lockLag', 'airKeep', 'borderStop', 'collapseAt', 'substeps']);
    for (const f of facts) assert.ok(sim.includes(f.expr), `${f.id}: "${f.expr}" is no longer in src/sim.js; update the guide's "${f.text}"`);
  });

  await t.test('U-1: the help credits the held-out references and their licence', () => {
    const help = markupOnly(html).match(/<div id="help"[\s\S]*?<div id="guide"/)[0].replace(/&nbsp;/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    for (const w of ['SARS 2003', "WHO's table of probable cases", 'Our World in Data', 'CC BY-NC-SA 3.0 IGO', 'How it works',
      // Package 4 (SPEC §4.3): the regional data's credits.
      'Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0',
      'Natural Earth admin-1 v5.1.1 (public domain)']) {
      assert.ok(help.includes(w), `help mentions "${w}"`);
    }
  });

  await t.test('pinned CDN scripts are present, before the inlined scripts', () => {
    const zAt = html.indexOf('<script>window.ZDATA=');
    for (const tag of CDN_SCRIPTS) {
      const at = html.indexOf(tag);
      assert.ok(at > 0, `missing ${tag}`);
      assert.ok(at < zAt, `${tag} must precede ZDATA`);
    }
    assert.ok(html.includes('https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js'));
    assert.ok(html.includes('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js'));
    assert.ok(html.includes(`<link rel="stylesheet" href="${FONT_URL}">`), 'Google Fonts stylesheet');
    assert.ok(html.includes('<link rel="preconnect" href="https://fonts.googleapis.com">'));
    assert.ok(html.includes('<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>'));
  });

  await t.test('<title>Zed Atlas</title> leads the fragment', () => {
    assert.ok(html.startsWith(TITLE), 'fragment starts with the title');
    const at = html.indexOf(TITLE);
    assert.ok(at >= 0 && at + TITLE.length <= 8192, 'title within the first 8 KB');
    assert.equal(html.split('<title>').length - 1, 1, 'exactly one <title>');
  });

  await t.test('fragment has no document-level tags', () => {
    assert.doesNotMatch(html, /<!doctype/i);
    assert.doesNotMatch(html, /<html\b/i);
    assert.doesNotMatch(html, /<head\b/i);
    assert.doesNotMatch(html, /<body\b/i);
    assert.doesNotMatch(html, /<\/(html|head|body)>/i);
  });

  await t.test('size is under 2 MB', () => {
    assert.ok(bytes < MAX_BYTES, `${bytes} bytes`);
    assert.equal(res.bytes, bytes);
  });

  await t.test('order: styles, skeleton, CDN scripts, ZDATA, REALISM, SIM, OFFICIAL, TERMS, EXERCISE, APP', () => {
    const iStyle = html.indexOf('<style>');
    const iSkip = html.indexOf('class="skip-link"');
    const iLive = html.indexOf('id="live"');
    const iD3 = html.indexOf(CDN_SCRIPTS[0]);
    const iTopo = html.indexOf(CDN_SCRIPTS[1]);
    const [iZ, iR, iS, iO, iT, iE, iA] = [...html.matchAll(/<script>/g)].map((m) => m.index);
    assert.ok(iStyle < iSkip && iSkip < iLive && iLive < iD3 && iD3 < iTopo && iTopo < iZ && iZ < iR && iR < iS && iS < iO && iO < iT && iT < iE && iE < iA);
    assert.ok(html.slice(iZ, iZ + 30).startsWith('<script>window.ZDATA='));
    assert.ok(html.slice(iR, iR + 30).startsWith('<script>window.ZREALISM='));
    assert.ok(html.slice(iO, iT).includes('ZOfficial'), 'the observer between the engine and the terms');
    // Package 11: the keyed per-mode strings (window.ZTerms) between the observer and the exercise module.
    assert.ok(html.slice(iT, iE).includes('ZTerms') && !html.slice(iT, iE).includes('ZOfficial'), 'the terms between the observer and the exercise module');
    // Package 10: the exercise module (the fifth inline script, window.ZExercise) between the observer and the app.
    assert.ok(html.slice(iE, iA).includes('ZExercise'), 'the exercise module between the observer and the app');
  });

  await t.test('DOM skeleton (SPEC §5.3) is intact', () => {
    const markup = markupOnly(html);
    const ids = [
      'masthead', 'day-label', 'headline', 'btn-setup', 'btn-theme', 'btn-help', 'demo-banner', 'demo-dismiss',
      'tiles', 'tile-day', 'tv-day', 'ts-day', 'tile-humans', 'tv-humans', 'ts-humans', 'tile-zombies', 'tv-zombies',
      'ts-zombies', 'tile-fallen', 'tv-fallen', 'fallen-strip', 'ts-fallen', 'main', 'map-col', 'map-wrap', 'map', 'fx',
      'tooltip', 'callout', 'legend', 'map-tools', 'region-chips', 'country-search', 'country-options', 'btn-metric',
      'btn-table', 'table-wrap', 'country-table', 'transport', 'btn-play', 'btn-step', 'speed', 'btn-live',
      'transport-status', 'timeline', 'timeline-svg', 'scrubber', 'rail', 'endcard', 'ec-kicker', 'ec-title', 'ec-sub',
      'ec-stats', 'ec-chain', 'ec-replay', 'ec-new', 'ec-odds', 'ec-close', 'country', 'cp-name', 'cp-status',
      'cp-close', 'cp-humans', 'cp-zombies', 'cp-bitten', 'cp-dead', 'cp-origin', 'cp-chart', 'cp-timeline', 'cp-why',
      'cp-why-text', 'cp-bars', 'cp-air', 'cp-border', 'cp-start', 'response', 'resp-title', 'response-sliders',
      'dispatches', 'disp-title', 'feed', 'board', 'board-title', 'board-tab-hit', 'board-tab-hold', 'board-list',
      'board-foot', 'odds', 'odds-title', 'odds-run', 'odds-bar', 'odds-text', 'setup', 'setup-title', 'setup-close',
      'pz-select', 'pz-random', 'preset-group', 'preset-options', 'strain-card', 'bar-spread', 'bar-ferocity',
      'bar-endurance', 'strain-sliders', 'strain-advanced', 'strain-sliders-adv', 'month-select', 'seed-input',
      'seed-reroll', 'code-input', 'code-copy', 'code-load', 'btn-start', 'help', 'help-title', 'help-list', 'live',
      // Added by the design pass: extras row, docking slot, story-marker toolbar, end-card pill and helper lines.
      'extras', 'transport-slot', 'story-bar', 'story-tip', 'final-pill', 'demo-verb', 'cp-lead', 'cp-strain', 'cp-note',
      'cp-why-title', 'resp-note', 'resp-result', 'ec-chain-title',
      // Realism package 2 (SPEC §5): survivors in hiding and the behaviour meters in the country panel.
      'cp-hidden', 'cp-hidden-row', 'cp-behaviour',
      // Package 4 (SPEC §5.6, SPEC-HISTORY §12.15): the Regions list and the setup's "Start in".
      'panel-regions', 'setup-region', 'setup-region-row', 'cp-regions-list', 'cp-regions-more', 'cp-regions-news',
      // Package 7 (SPEC §5.3): the route from patient zero in the country panel.
      'cp-route-box',
      'cp-route-title',
      'cp-route',
      // Package 10 (SPEC §5.3, §5.10): exercise mode's static nodes, filled by the page (U10-B).
      'setup-ex', 'ex-desk', 'ex-fac', 'ex-sheet', 'ex-status', 'ex-resume', 'ex-halt',
      // Package 11 (SPEC §5.3, §5.11): the setup's "Outbreak" choice (U11-B).
      'outbreak-group',
    ];
    for (const id of ids) {
      assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    }
    for (const region of ['world', 'n-america', 's-america', 'europe', 'africa', 'asia', 'oceania']) {
      assert.ok(markup.includes(`data-region="${region}"`), region);
    }
    // Continents are "continents" in visible text (SPEC §5.3); the hooks keep their names.
    assert.match(markup, /<div id="region-chips" role="group" aria-label="Zoom to continent">/);
    assert.match(markup, /<section id="panel-regions" class="cp-regions" data-regional hidden/);
    assert.match(markup, /<div class="row" id="setup-region-row" data-regional hidden><label for="setup-region">Start in<\/label><select id="setup-region"><\/select><\/div>/);
    for (const s of ['1', '2', '3']) assert.ok(markup.includes(`data-speed="${s}"`));
    assert.match(markup, /<div id="demo-banner" hidden>/);
    assert.match(markup, /<section id="endcard" class="panel" hidden/);
    assert.match(markup, /<section id="country" class="panel" hidden/);
    assert.match(markup, /<div id="setup" class="drawer"[^>]*hidden>/);
    assert.match(markup, /<div id="help" class="popover"[^>]*hidden>/);
    assert.match(markup, /<div id="cp-hidden-row" hidden><dt>In hiding<\/dt><dd id="cp-hidden"><\/dd><\/div>/);
    assert.match(markup, /<div id="cp-bars"><\/div><div id="cp-behaviour" hidden><\/div>/);
  });

  // Package 14 (plan 4.2): stage 1's new ids, each exactly once: in the markup (the banner's button, the fallen tile's note,
  // the masthead's count, now apart from zombie mode's line), and made once by src/app.js at run time, never in the markup
  // (with plan 2.5's folded bar and pause button, RS-5's cover and EP-1's line and Ready link).
  await t.test('Package 14: stage 1\'s new ids each exactly once, in the markup or made once by src/app.js', async () => {
    const markup = markupOnly(html), app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
    for (const id of ['demo-choose', 'tn-fallen', 'standfirst-n']) assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    for (const id of ['su-paused', 'su-cols', 'su-where', 'su-more', 'su-when', 'su-hint', 'su-chooser', 'su-ch-h', 'su-sdesc', 'su-custom', 'su-back', 'su-resp',
      'su-r-h', 'su-reset', 'su-source', 'su-levers', 'su-use', 'su-fixed', 'su-why', 'su-adjust', 'su-about', 'su-about-body', 'su-foot', 'run-label', 'rl-long',
      'rl-short', 'rl-all', 'ready-cue', 'rc-lv', 'rc-set', 'resp-ready', 'resp-bar', 'rb-lv', 'rb-adj', 'cp-pause', 'su-cover', 'su-ex', 'rc-ex', 'rc-exh', 'su-dsc', 'su-exh', 'su-mt', 'rc-names', 'rb-names', 'resp-jump', 'cp-result']) {
      assert.equal(app.split(`id: '${id}'`).length - 1, 1, `#${id} made once`);
      assert.ok(!markup.includes(`id="${id}"`), `#${id} not in the markup`);
    }
    // (the tooltip takes the one name in the page's own refresh of it too: plan 5.4, RI-G4R0-6)
    assert.ok(app.includes("$('btn-guide').title = keysOn ? 'How it works (G)' : 'How it works';"));
  });

  // Package 14 (stage 5's tidying, RF-6, RF-7, RF-8): what the final review found left behind stays gone. The page is unchanged, so
  // only the sources can show it.
  await t.test('Package 14: stage 5\'s tidying: no dead branch, by-hand median, overwritten entry or repeated rule', async () => {
    const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
    assert.ok(app.includes("params: Object.assign(setupParams('zombie'), quickStrain()), seed: setup.seed"), 'the quick start has one branch');
    assert.ok(!app.includes('demoMode ? Object.assign(setupParams('), 'no branch that cannot run');
    assert.ok(!app.includes("[$('btn-metric'), null, 'map.metric']"), 'syncMetric alone words the button');
    assert.ok(app.includes('Math.round(pfMed(L))') && !app.includes('(L.length - 1) >> 1'), 'the lateness median is pfMed');
    assert.ok(!/#setup \{ --tap: 44px; \}/.test(css), 'the root rule gives the drawer its 44 px');
    assert.ok(!css.includes('body.is-exercise .legend-toggle'), 'the base rule shows Key');
    const narrow = css.slice(css.indexOf('@media (max-width: 340px)'), css.indexOf('}', css.indexOf('#speed button', css.indexOf('@media (max-width: 340px)'))));
    assert.ok(narrow.includes('#transport') && !narrow.includes('#masthead') && !narrow.includes('.mast-tools'), 'the 340 px block is the transport\'s');
    // (RI-G5R0-4: RF-8's comment stands straight over the keys it names; the stage 5 keys stand above it, under a comment of their own)
    const zw = app.slice(app.indexOf('  const ZW = {'), app.indexOf('  const W = (k, p)'));
    assert.ok(/\/\/ \(plan 2\.2\.3: FW-2's summary[^\n]*\n    'map\.metric': /.test(zw) && /\/\/ \(plan 5\.4, stage 5's fix round:[^\n]*\n[^\n]*\n    'run\.labelReady': /.test(zw), 'RF-8\'s comment over the keys it names');
  });

  // Package 14 (RI-G5R2-3, plan 1.5 rule 12's stricter form): a catch in the smoke's package 14 groups that keeps an error in its list
  // passes a rule 12 stop on, so that the run stops at once. Counts only.
  await t.test('Package 14: every catch of the smoke\'s package 14 groups that keeps an error passes a rule 12 stop on', async () => {
    const L = (await readFile(path.join(ROOT, 'tools', 'smoke.mjs'), 'utf8')).split('\n'), a = L.findIndex((l) => l.startsWith('async function p14Rule12'));
    const kept = a < 0 ? [] : L.slice(a).filter((l) => /catch \(e\) \{[^}]*\.push\(/.test(l));
    assert.ok(a > 0 && kept.length >= 20, 'the package 14 block and its catches');
    assert.equal(kept.filter((l) => !l.includes('if (/rule 12 stop/.test(e.message)) throw e;')).length, 0, 'each passes a rule 12 stop on');
  });

  // Package 14 (G5's fix round 4: RI-G5R3-1, RH-G5R3-1, RR3-1; plan 1.5 rule 12's stricter form): every key press of the smoke's
  // package 14 groups goes through p14Key or p14KeyAt, each of which reads the focused element before its press and the preset index
  // after it; no other key press stands anywhere in the block. Counts only.
  await t.test('Package 14: every key press of the smoke\'s package 14 groups goes through p14Key or p14KeyAt', async () => {
    const L = (await readFile(path.join(ROOT, 'tools', 'smoke.mjs'), 'utf8')).split('\n'), a = L.findIndex((l) => l.startsWith('async function p14Rule12'));
    const span = (f) => { const i = L.findIndex((l) => l.startsWith(`async function ${f}(`)); return [i, i < 0 ? -1 : L.findIndex((l, k) => k > i && l.startsWith('}'))]; };
    const helpers = [span('p14Key'), span('p14KeyAt')], inside = (k) => helpers.some(([i, j]) => k >= i && k <= j);
    assert.ok(a > 0 && helpers.every(([i, j]) => i > a && j > i), 'the package 14 block and its two key helpers');
    for (const [i, j] of helpers) {
      const b = L.slice(i, j + 1), f = b.findIndex((l) => l.includes('document.activeElement')), p = b.findIndex((l) => l.includes('page.keyboard.press(key)')), r = b.findIndex((l) => l.includes('await p14Rule12(page)'));
      assert.ok(f > 0 && p > f && r > p, 'each helper reads the focus before its press and the preset index after it');
    }
    const outside = L.filter((l, k) => k > a && !inside(k) && /\.keyboard\b|\.(press|type|sendCharacter)\(/.test(l));
    assert.equal(outside.length, 0, 'no key press outside the two helpers');
  });

  // Package 14 (plan 2.2.1, plan 2.2.5, plan 4.2): stage 2's new ids, each exactly once in the markup: the result's "Check
  // against luck" and a pressed check's Cancel, and the odds' line that defines the outcomes (ZM-7).
  await t.test('Package 14: stage 2\'s new ids each exactly once in the markup', () => {
    const markup = markupOnly(html);
    for (const id of ['resp-check', 'resp-cancel', 'odds-def']) assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
  });

  // Package 14 (plan 2.2.2, plan 2.2.3, plan 2.6.4, plan 4.2): stage 2's second part, each id exactly once in the markup: the true
  // map's stamp and its banner on the map with its button (FW-9, RS-2), the fog note with its text, guide link and
  // dismissal (FW-3), the end card's reveal summary and its line, the lateness line and the "In truth" heading (FW-2,
  // FW-8); the masthead's "Official figures" stamp is now a button.
  await t.test('Package 14: stage 2\'s second part\'s new ids each exactly once in the markup; the fog stamp is a button', () => {
    const markup = markupOnly(html);
    for (const id of ['true-stamp', 'true-banner', 'true-off', 'fog-note', 'fog-note-t', 'fog-note-g', 'fog-note-x', 'ec-rv-sum', 'ec-rv-line', 'ec-rv-late', 'ec-truth']) {
      assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    }
    assert.match(markup, /<button id="fog-stamp" type="button" class="fog-stamp"[^>]*>Official figures<\/button>/);
  });

  // Package 14 (plan 2.6.1, plan 2.6.2, plan 4.2): stage 4's new ids, each exactly once in the markup: the speed radios' unit
  // (ZM-16), a day back and on while viewing the past (RS-8), the ghost captions below a narrow chart (RS-9); the map's
  // metric button is a plain button with two labels, as the true-map toggle (plan 5.4, G2's rulings).
  await t.test('Package 14: stage 4\'s new ids each exactly once in the markup; the speeds by pace; the metric button has no aria-pressed', () => {
    const markup = markupOnly(html);
    for (const id of ['speed-unit', 'btn-day-back', 'btn-day-fwd', 'tl-ghost-cap', 'help-close']) assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    assert.match(markup, /<button id="btn-metric">Show humans left<\/button>/);
    for (const [s, n] of [['1', 2], ['2', 5], ['3', 15]]) assert.match(markup, new RegExp(`data-speed="${s}" aria-checked="(true|false)" aria-label="${n} days a second">${n}</button>`));
    assert.match(markup, /<span id="speed-unit" aria-hidden="true">days a second<\/span>/);
    assert.match(markup, /<button id="btn-day-back" type="button" aria-label="−1 day, back" hidden>−1 day<\/button>\s*<button id="btn-day-fwd" type="button" aria-label="\+1 day, forward" hidden>\+1 day<\/button>/);
    // (RS-11: the help's close button comes first, RS-12: one name for the guide, in its button and the help's link)
    assert.match(markup, /<div id="help" class="popover"[^>]*hidden><button id="help-close" type="button" aria-label="Close help">×<\/button><h2 id="help-title">Shortcuts<\/h2>/);
    assert.match(markup, /<button id="help-guide" type="button" class="link" aria-controls="guide">How it works<\/button>/);
    assert.ok(!/guide-(?:short|long)/.test(markup), 'no second name');
  });

  await t.test('Package 14: stage 4\'s new ids each made once by src/app.js, never in the markup', async () => {
    const markup = markupOnly(html), app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
    for (const id of ['pg-cfr']) { assert.equal(app.split(`id="${id}"`).length - 1, 1, `#${id} made once`); assert.ok(!markup.includes(`id="${id}"`), `#${id} not in the markup`); }
    for (const id of ['resp-means', 'help-cover', 'help-keys']) { assert.equal(app.split(`id: '${id}'`).length - 1, 1, `#${id} made once`); assert.ok(!markup.includes(`id="${id}"`), `#${id} not in the markup`); }
  });

  // Package 14 (plan 2.2.4, plan 2.4.2, plan 2.6.6, plan 4.2): stage 3's new ids, each made once by src/app.js (the exercise's
  // nodes are drawn at run time) and never in the markup: the planner's New outbreak link, its problems beside Rehearse and
  // in step 7, step 7's summary and Save plan (EP-2, EP-4, EP-8, EP-9), the Open sheet's file picker (EP-9) and the debrief
  // bar with its two buttons (ER-11); the desk's Briefing button (ER-14) and jump (RS-10), the turn strip, the staged summary
  // and the weeks warning (ER-3, ER-4), the issued line and the notes (ER-9), and the projector switch (ER-8).
  await t.test('Package 14: stage 3\'s new ids each made once by src/app.js, never in the markup', async () => {
    const markup = markupOnly(html), app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
    const ids = ['ex-pl-setup', 'ex-pl-rmsg', 'ex-pl-rev', 'ex-pl-errs', 'ex-file', 'ex-db', 'ex-strip', 'ex-sum', 'ex-weeks-warn', 'ex-notes', 'ex-issued', 'ex-proj', 'ex-f-now', 'ex-desk-main'], made = ['ex-pl-save', 'ex-db-aar', 'ex-db-map', 'ex-brief-btn', 'ex-jump', 'ex-bar-issue'];
    for (const id of ids) assert.equal(app.split(`id="${id}"`).length - 1, 1, `#${id} made once`);
    for (const id of made) assert.equal(app.split(new RegExp(`\\b(?:ex)?[BP]\\('${id}'`)).length - 1, 1, `#${id} made once`);
    for (const id of ids.concat(made)) assert.ok(!markup.includes(`id="${id}"`), `#${id} not in the markup`);
  });

  // U11-B (package 11, SPEC §5.3 and §5.11): the setup's "Outbreak" choice, exactly this markup (hidden: the page shows it
  // when pathogen mode is offered), right before the strains (#preset-group) and after the "Start in" row; zombie
  // outbreak chosen. Every other pathogen surface is made by the page at run time, so the markup gains nothing else.
  await t.test('U11-B: the outbreak fieldset is exact and sits right before #preset-group', () => {
    const markup = markupOnly(html);
    const fs = '<fieldset id="outbreak-group" hidden><legend>Outbreak</legend><div class="mode-options">' +
      '<label class="mode-opt"><input type="radio" name="outbreak" value="zombie" checked><span>Zombie outbreak</span></label>' +
      '<label class="mode-opt"><input type="radio" name="outbreak" value="pathogen"><span>Disease outbreak (illustrative)</span></label></div></fieldset>';
    assert.equal(markup.split(fs).length - 1, 1, 'the fieldset, exactly once');
    assert.match(markup, /id="setup-region-row"[\s\S]*?<\/div>\s*<fieldset id="outbreak-group" hidden>[\s\S]*?<\/fieldset>\s*<fieldset id="preset-group">/);
    assert.equal(markup.split('name="outbreak"').length - 1, 2);
    for (const id of ['pg-stamp', 'pg-setup', 'ec-stamp', 'cp-hosp-row']) assert.ok(!markup.includes(`id="${id}"`), `#${id} is made at run time`);
  });

  // J29 (package 11): the guide shows no pathogen score, so the bundled scores (ZREALISM) carry no pathogen row.
  await t.test('J29: the bundled ZREALISM slice holds no pathogen.* row', () => {
    assert.deepEqual(ZREALISM_ROWS.filter((id) => /^pathogen/i.test(id)), []);
    const m = html.match(/<script>window\.ZREALISM=([\s\S]*?);<\/script>/), Z = JSON.parse(m[1]);
    if (Z) assert.equal(Z.rows.filter((r) => /^pathogen/i.test(String(r.id))).length, 0);
    assert.ok(!/"id":"pathogen/.test(m[1]));
  });

  // U7-B (package 7, SPEC §5.3): the country panel's route box, exactly this markup, right after the origin line and
  // right before the chart (only white space between them). The page fills #cp-route and shows the box.
  await t.test('U7-B: the route box is exact and sits between #cp-origin and #cp-chart', () => {
    const markup = markupOnly(html);
    const box = '<div id="cp-route-box" class="cp-route" hidden><h3 id="cp-route-title" class="ec-chain-title">Route from patient zero</h3>' +
      '<ol id="cp-route" aria-labelledby="cp-route-title"></ol></div>';
    assert.equal(markup.split(box).length - 1, 1, 'the route box, exactly once');
    const m = /<p id="cp-origin"[^>]*><\/p>(\s*)(<div id="cp-route-box"[\s\S]*?<\/div>)(\s*)<svg id="cp-chart"/.exec(markup);
    assert.ok(m, 'a #cp-route-box between <p id="cp-origin"></p> and <svg id="cp-chart">, with only white space between them');
    assert.equal(m[2], box);
  });

  // U10-B (package 10, SPEC §5.3 and §5.10): exercise mode's static nodes, exactly this markup and where they sit (the
  // page fills them; their labels come from ZExercise's strings); and every selector of the stylesheet's exercise
  // block, inside @media rules too (print included), scoped to #ex-*, #setup-ex, .ex-* or body.is-exercise, so the
  // page outside an exercise, printed or not, is unchanged.
  await t.test('U10-B: the exercise nodes are exact and in place, and the exercise CSS block is scoped', async () => {
    const markup = markupOnly(html);
    const nodes = ['<div id="ex-resume" hidden></div>', '<section id="ex-desk" hidden></section>', '<section id="ex-fac" hidden></section>',
      '<div id="setup-ex" hidden></div>', '<div id="ex-sheet" hidden></div>', '<div id="ex-halt" hidden></div>', '<div id="ex-status" hidden></div>'];
    for (const n of nodes) assert.equal(markup.split(n).length - 1, 1, n);
    assert.match(markup, /<aside id="rail"[^>]*>\s*<section id="ex-desk" hidden><\/section>/, '#ex-desk first in #rail');
    assert.match(markup, /<section id="odds"[\s\S]*?<\/section>\s*<section id="ex-fac" hidden><\/section>/, '#ex-fac in #extras after #odds');
    assert.match(markup, /id="btn-start"[^>]*>[^<]*<\/button>\s*<div id="setup-ex" hidden><\/div>/, '#setup-ex right after #btn-start');
    const css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8'), at = css.indexOf('Exercise mode (package 10');
    assert.ok(at > 0, 'the exercise block');
    const block = css.slice(css.lastIndexOf('/*', at)).replace(/\/\*[\s\S]*?\*\//g, '');
    const lists = [], stack = [];
    let pre = '';
    for (const ch of block) {
      if (ch === '{') { const x = pre.trim(); pre = ''; stack.push(x.startsWith('@') ? '@' : 'rule'); if (!x.startsWith('@')) lists.push(x); }
      else if (ch === '}') { stack.pop(); pre = ''; }
      else if (stack[stack.length - 1] !== 'rule') pre += ch;
    }
    assert.equal(stack.length, 0, 'balanced braces');
    assert.ok(block.includes('@media print'), 'the print rules');
    const sels = lists.flatMap((l) => { const out = []; let d = 0, cur = ''; for (const ch of l) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); });
    assert.ok(sels.length > 150, `${sels.length} selectors`);
    const loose = sels.filter((x) => !/#ex-[\w-]+|#setup-ex\b|\.ex-[\w-]+|\bbody\.is-exercise\b/.test(x));
    assert.deepEqual(loose, [], 'every exercise selector is scoped');
  });

  await t.test('preview.html wraps the fragment in the host skeleton', () => {
    assert.ok(preview.startsWith('<!doctype html><html lang="en"><head><meta charset="utf-8">'));
    assert.ok(preview.includes('viewport-fit=cover'));
    assert.equal(preview, PREVIEW_HEAD + html + PREVIEW_TAIL);
  });

  // ---- package 12 (plan §8, builder V): the two outputs of this real build ----------------------------------------------
  const outDir = path.join(dir, 'out');
  const off = await readFile(path.join(outDir, OFFLINE_FILES.html), 'utf8');

  await t.test('B12-1: both outputs; FONTS and VENDOR placeholders; the fragment 2 CDN + 7 inline scripts, the offline file 10 inline and none external', () => {
    assert.ok(res.offline && res.offline.file === path.join(outDir, OFFLINE_FILES.html), 'build() reports the offline file');
    assert.deepEqual(Object.keys(OUTPUTS), ['fragment', 'offline']);
    assert.deepEqual({ ...OUTPUTS.fragment }, { vendor: 'cdn', fonts: 'link', doc: false, csp: false, prefix: null });
    assert.deepEqual({ ...OUTPUTS.offline }, { vendor: 'inline', fonts: 'inline', doc: true, csp: true, prefix: 'zed-offline-12.' });
    assert.ok(PLACEHOLDERS.includes('FONTS') && PLACEHOLDERS.includes('VENDOR'));
    assert.equal(INLINE_SCRIPTS, 7);
    assert.equal((html.match(/<script src=/g) || []).length, 2);
    assert.equal(inlineScripts(html).length, 7);
    assert.equal((off.match(/<\/script/gi) || []).length, 10);
    assert.equal(inlineScripts(off).length, 10);
    assert.doesNotMatch(off, /<script\b[^>]*\bsrc\s*=/i);
    // each inline script compiles, through tools/protected.mjs's guard (review G2 round 2): the last one is the trimmed
    // src/app.js, so a failure names only each failing script's index, the error's name and its line number, never its
    // message or stack (which carry source text)
    const notCompiling = inlineScripts(off).map((body, k) => [k, compileGuarded(body, `offline inline script ${k}`)])
      .filter(([, c]) => c.error).map(([k, c]) => guardNote(c.error, `offline inline script ${k}`));
    assert.deepEqual(notCompiling, [], 'each inline script compiles');
  });

  await t.test('B12-2: body-equivalence: the outputs differ only where their configurations say', () => {
    const firstStyleEnd = html.indexOf('</style>') + '</style>'.length;
    assert.ok(html.startsWith(TITLE + '\n' + FONT_LINKS.join('\n') + '\n<style>'), 'the fragment opens with its title, FONTS and STYLES');
    const restF = html.slice(firstStyleEnd).replace(CDN_SCRIPTS.join('\n'), '<!--@VENDOR-->');
    const zd = off.indexOf('<div id="z-damaged"'), zdEnd = off.indexOf('</div>', zd) + '</div>'.length, notes = off.lastIndexOf('<!-- Third-party notices');
    const vend = inlineScripts(off).slice(1, 3).map((b) => '<script>' + b + '</script>').join('\n');
    const restO = off.slice(zdEnd, notes).replace(vend, '<!--@VENDOR-->');
    assert.ok(restF.includes('<!--@VENDOR-->') && restO.includes('<!--@VENDOR-->'), 'each VENDOR expansion found');
    assert.equal(restO.length, restF.length);
    assert.ok(restO === restF, 'the two remainders are byte-identical');
    assert.ok(restF.startsWith('\n<a class="skip-link"'), 'the remainder starts at the skip link');
    const styleF = html.slice(html.indexOf('<style>'), firstStyleEnd);
    assert.ok(off.includes('\n' + styleF + '\n</head>'), 'the offline head carries the same STYLES <style>, last');
    assert.ok(off.endsWith('-->\n</body>\n</html>\n'));
  });

  await t.test('B12-3: the offline document: doctype, lang, charset, the CSP before any script with its hashes, ZBOOT first, the notices', () => {
    assert.ok(off.startsWith('<!doctype html>\n<html lang="en">\n<head>\n'));
    assert.equal((off.match(/<html\b/g) || []).length, 1);
    const cs = off.indexOf('<meta charset="utf-8">');
    assert.ok(cs >= 0 && cs + '<meta charset="utf-8">'.length <= 1024, 'charset within the first 1,024 bytes');
    const m = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(off);
    assert.ok(m && m.index < off.indexOf('<script>'), 'the CSP meta comes before any script');
    const csp = m[1];
    assert.equal(csp, res.offline.csp);
    const hashes = [...csp.matchAll(/'sha256-([A-Za-z0-9+/=]+)'/g)].map((x) => x[1]);
    assert.deepEqual(hashes, inlineScripts(off).map((b) => createHash('sha256').update(b, 'utf8').digest('base64')), 'one hash per inline script, in order');
    assert.equal(csp, cspFor(hashes));
    assert.equal(csp, "default-src 'none'; script-src " + hashes.map((x) => `'sha256-${x}'`).join(' ') +
      "; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; base-uri 'none'; form-action 'none'");
    assert.doesNotMatch(csp, /unsafe-eval|https?:/);
    assert.doesNotMatch(csp.split(';')[1], /unsafe-inline/, 'script-src has no unsafe-inline');
    assert.ok(/script-src(?: 'sha256-[^']+')+;/.test(csp), 'script-src holds hashes only');
    const scripts = inlineScripts(off);
    assert.ok(scripts[0].startsWith('(function(){var d=document,h=d.documentElement;'), 'ZBOOT is the first script');
    assert.ok(scripts[0].includes('window.ZBOOT={"out":"offline","ver":"12","prefix":"zed-offline-12."}'));
    assert.doesNotMatch(scripts[0], /=>|\blet\b|\bconst\b|`/, 'ZBOOT is ES5');
    assert.ok(off.indexOf('<title>Zed Atlas</title>') < off.indexOf('<script>'));
    assert.ok(off.includes('\n<style>' + HOST_RESET + NOTICE_CSS + '</style>\n'), 'the host reset and the notices\' rules');
    for (const r of ['#z-damaged{display:none}', 'html:not(.zboot) #z-damaged{display:block}', 'html.zdamaged #z-damaged{display:block}',
      '@supports (color: color-mix(in srgb, red 50%, blue)) and selector(:has(a)){#z-legacy{display:none}}']) assert.ok(NOTICE_CSS.includes(r), r);
    assert.ok(off.indexOf('<noscript><style>#z-damaged{display:none!important}</style></noscript>') < off.indexOf('</head>'), 'the head\'s <noscript> style');
    const bodyAt = off.indexOf('<body>');
    assert.ok(off.indexOf(`<div id="z-legacy" class="z-notice">${NOTICES.legacy}</div>`) > bodyAt);
    assert.ok(off.indexOf(`<noscript><div id="z-noscript" class="z-notice">${NOTICES.noscript}</div></noscript>`) > bodyAt);
    assert.ok(off.indexOf(`<div id="z-damaged" class="z-notice" role="alert">${NOTICES.damaged}</div>`) > bodyAt);
    assert.doesNotMatch(off.slice(off.indexOf('<div id="z-damaged"'), off.indexOf('>', off.indexOf('<div id="z-damaged"'))), /hidden/, '#z-damaged has no hidden attribute');
    assert.equal(NOTICES.legacy, 'This page needs Microsoft Edge or Google Chrome, version 111 or later.');
    assert.match(NOTICES.noscript, /^Zed Atlas needs JavaScript\. If your organisation blocks scripts in local files, ask IT to allow this file, or to serve it from an intranet web server/);
    assert.match(NOTICES.damaged, /^This file is incomplete or damaged, or its scripts were blocked\. Download it again and compare its SHA-256/);
  });

  // (final review, MUST and SHOULD: one altered byte in a script the app does not need to boot (the observer, the strings,
  // the exercise module, the guide's scores) left the page running without that part and with no notice; a copy cut in its
  // head, before the notices, was a blank page. ZBOOT is run here in a vm with a stand-in document.)
  await t.test('B12-12: ZBOOT flags the file at load when any later script\'s global is missing, not only the end marker, and writes the damaged-file notice itself when the copy was cut before it or inside it', () => {
    const zboot = inlineScripts(off)[0];
    const need = ['d3', 'topojson', 'ZDATA', 'ZREALISM', 'ZSim', 'ZOfficial', 'ZTerms', 'ZExercise'];
    assert.ok(zboot.includes('var n=' + JSON.stringify(need) + ','), 'ZBOOT checks one global per later script, as the build inlined them');
    assert.ok(zboot.includes(JSON.stringify(NOTICES.damaged)), 'ZBOOT carries the notice\'s text');
    const run = (missing, { legacy = 'none', notice = 'whole' } = {}) => {
      const els = {}, kids = [];
      const mk = (id) => ({ id, className: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } });
      if (notice !== 'absent') els['z-damaged'] = Object.assign(mk('z-damaged'), { className: 'z-notice', textContent: notice === 'whole' ? NOTICES.damaged : NOTICES.damaged.slice(0, 30) });
      els['z-legacy'] = mk('z-legacy');
      const body = { firstChild: { id: 'first' }, insertBefore(n, ref) { kids.push([n, ref]); els[n.id] = n; return n; } };
      const h = { className: '' };
      const document = { documentElement: h, body, getElementById: (id) => els[id] || null, createElement: () => mk('') };
      let onload = null;
      const window = { addEventListener: (ev, f) => { if (ev === 'load') onload = f; }, getComputedStyle: (el) => ({ display: el.id === 'z-legacy' ? legacy : 'block' }) };
      for (const g of need.concat(['ZEND'])) if (!missing.includes(g)) window[g] = g === 'ZREALISM' ? null : {};
      vm.runInNewContext(zboot, { window, document });
      assert.equal(h.className, 'zboot', 'zboot is set first');
      onload();
      return { cls: h.className, els, kids };
    };
    assert.equal(run([]).cls, 'zboot', 'every global set (the scores may be null): no flag');
    for (const g of need.concat(['ZEND'])) {
      const r = run([g]);
      assert.equal(r.cls, 'zboot zdamaged', `${g} missing: flagged`);
      assert.equal(r.els['z-damaged'].textContent, NOTICES.damaged, `${g} missing: the notice whole`);
    }
    const cut = run(['ZDATA', 'ZEND'], { notice: 'absent' });
    assert.equal(cut.cls, 'zboot zdamaged');
    assert.equal(cut.kids.length, 1, 'cut before the notices: one element added');
    const [el, ref] = cut.kids[0];
    assert.ok(el.id === 'z-damaged' && el.className === 'z-notice' && el.attrs.role === 'alert' && el.textContent === NOTICES.damaged && ref.id === 'first', 'as the body\'s first element, with the notice\'s id, class, role and text');
    assert.equal(run(['ZEND'], { notice: 'cut' }).els['z-damaged'].textContent, NOTICES.damaged, 'cut inside the notice: its text restored');
    assert.equal(run(['ZTerms'], { legacy: 'block' }).cls, 'zboot', 'an old browser that shows #z-legacy gets no flag');
  });

  await t.test('B12-4: the ban list (plan §3.9) on the offline file', () => {
    assert.deepEqual(offlineBanList(off), []);
    // An independent scan: markup outside scripts and comments (style bodies apart), every tag's attributes.
    const outside = off.replace(/<script>[\s\S]*?<\/script>/g, '<script></script>').replace(/<!--[\s\S]*?-->/g, '');
    const styles = [...outside.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((x) => x[1]).join('\n');
    const markup = outside.replace(/<style>[\s\S]*?<\/style>/g, '<style></style>');
    assert.doesNotMatch(styles, /@import|url\(\s*["']?\s*https?:/i);
    assert.doesNotMatch(markup, /<(link|iframe|object|embed|img|audio|video)\b/i);
    assert.doesNotMatch(markup, /https?:/i, 'no http: or https: in any attribute or text outside scripts and comments');
    assert.doesNotMatch(markup, /\s(src|srcset|href)\s*=\s*["']?\s*([a-z][a-z0-9+.-]*:|\/\/)/i);
    const own = inlineScripts(off).filter((b, k) => k === 0 || k > 4);   // ZBOOT, then SIM … APP
    assert.equal(own.length, 6);
    for (const b of own) for (const w of BANNED_IN_SCRIPTS) assert.ok(!b.includes(w), `a page script holds ${w}`);
    // The list catches what it bans.
    const planted = off.replace('<a class="skip-link" href="#main">', '<img src="https://x.test/a.png"><a class="skip-link" href="https://x.test/">')
      .replace('</style>\n</head>', '@import url(http://x.test/a.css);</style>\n</head>');
    const found = offlineBanList(planted).join(' | ');
    for (const w of ['<img', 'src="https://x.test', 'href="https://x.test', '@import', 'url(http']) assert.ok(found.includes(w), `${w} in ${found}`);
    assert.ok(offlineBanList(off.replace(/(<script>)(\(function\(\)\{var d=document)/, '$1fetch("x");$2')).includes('script: fetch('), 'a banned call in ZBOOT');
  });

  await t.test('B12-5: sizes: the fragment within 1,680,000 bytes, the offline file within 2,260,000 bytes and its 3 MiB limit', () => {
    assert.ok(bytes <= FRAGMENT_BOUND, `${bytes} bytes, bound ${FRAGMENT_BOUND} (package 14, plan 5.4)`);
    assert.deepEqual([FRAGMENT_BOUND, OFFLINE_BOUND], [1680000, 2260000]);
    const ob = Buffer.byteLength(off, 'utf8');
    assert.equal(res.offline.bytes, ob);
    assert.ok(ob <= OFFLINE_BOUND, `${ob} bytes, package bound ${OFFLINE_BOUND}`);
    assert.equal(OFFLINE_MAX_BYTES, 3 * 1024 * 1024);
    assert.ok(ob < OFFLINE_MAX_BYTES);
  });

  await t.test('B12-6: SHA256SUMS lists the four files with their hashes; the headers file\'s policy is the meta\'s plus frame-ancestors', async () => {
    const sums = await readFile(path.join(outDir, OFFLINE_FILES.sums), 'utf8');
    const lines = sums.trimEnd().split('\n');
    assert.deepEqual(lines.map((l) => l.slice(66)), ['index.html', 'zed-atlas-offline.cdx.json', 'zed-atlas-offline.headers.txt', 'zed-atlas-offline.html']);
    for (const l of lines) {
      assert.match(l, /^[0-9a-f]{64} {2}\S+$/);
      assert.equal(l.slice(0, 64), sha256(await readFile(path.join(outDir, l.slice(66)))), l.slice(66));
    }
    const headers = await readFile(path.join(outDir, OFFLINE_FILES.headers), 'utf8');
    assert.equal(headers, `Content-Security-Policy: ${res.offline.csp}; frame-ancestors 'self'\nX-Content-Type-Options: nosniff\n`);
    const meta = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/.exec(off)[1];
    assert.equal(headers.split('\n')[0], `Content-Security-Policy: ${meta}; frame-ancestors 'self'`);
  });

  await t.test('B12-7: two builds give the same bytes; ZDATA\'s builtAt is fixed (K21) and keeps its place', async () => {
    const dir2 = await tempDir('real2');
    try {
      const out2 = path.join(dir2, 'out', 'index.html');
      await build({ root: ROOT, outFile: out2, quiet: true });
      for (const f of ['index.html', 'preview.html', ...Object.values(OFFLINE_FILES)]) {
        assert.ok((await readFile(path.join(outDir, f))).equals(await readFile(path.join(dir2, 'out', f))), `${f} is byte-identical`);
      }
    } finally {
      await rm(dir2, { recursive: true, force: true });
    }
    const z = JSON.parse(inlineScripts(html)[0].replace(/^window\.ZDATA=/, '').replace(/;$/, ''));
    assert.equal(z.builtAt, builtAtFrom());
    if (!process.env.SOURCE_DATE_EPOCH) assert.equal(z.builtAt, ZDATA_BUILT_AT);
    assert.equal(ZDATA_BUILT_AT, '2026-10-20T00:01:36.000Z');
    const fresh = await buildZData({ root: ROOT, quiet: true });
    assert.deepEqual(Object.keys(z), Object.keys(fresh), 'the key order is unchanged');
    assert.equal(zdataHash(z), zdataHash(fresh), 'the ZDATA hash ignores builtAt');
  });

  await t.test('B12-8: the fragment\'s CDN tags (today\'s, under K7\'s fallback) and its Google Fonts lines are exact', () => {
    assert.deepEqual([...CDN_SCRIPTS], ['<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
      '<script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>']);
    assert.deepEqual([...FONT_LINKS], ['<link rel="preconnect" href="https://fonts.googleapis.com">', '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
      `<link rel="stylesheet" href="${FONT_URL}">`]);
    assert.equal(html.split(CDN_SCRIPTS.join('\n')).length - 1, 1, 'the two tags, together, once');
    assert.ok(html.includes('<div id="ex-status" hidden></div>\n' + CDN_SCRIPTS.join('\n') + '\n<script>window.ZDATA='), 'in their place');
    assert.equal(html.split(FONT_LINKS.join('\n')).length - 1, 1);
    assert.doesNotMatch(markupOnly(html), /\bintegrity=|crossorigin="anonymous"/, 'no SRI (K7 resolved by its fallback)');
    assert.equal((markupOnly(html).match(/https?:\/\//g) || []).length, 5, 'the fragment\'s only external references');
  });

  await t.test('B12-10: each output holds only its configuration\'s parts', () => {
    const d3Head = '// https://d3js.org v7.9.0';
    assert.ok(off.includes(d3Head), 'the offline file inlines d3');
    for (const [what, re] of [['ZBOOT', /window\.ZBOOT/], ['a data: font', /data:font/], ['an inline d3', new RegExp(d3Head.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&'))],
      ['a CSP meta', /http-equiv="Content-Security-Policy"/], ['a static notice', /id="z-(legacy|damaged|noscript)"/]]) assert.doesNotMatch(html, re, `the fragment has no ${what}`);
    const outside = off.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
    for (const w of ['cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com', '<link']) assert.ok(!outside.includes(w), `the offline file has no ${w}`);
    assert.equal((off.match(/@font-face\{/g) || []).length, 5);
  });
});

// ---------------------------------------------------------------------------
// 2. Escaping and failure modes, on a fixture root with hostile sources.
// ---------------------------------------------------------------------------
// `exercise: false` leaves src/exercise.js out of the fixture (package 10: the build then omits exercise mode), and
// `terms: false` src/terms.js (package 11: the build then omits pathogen mode).
async function fixtureRoot(t, { template, sim, official, terms, exercise, app } = {}) {
  const dir = await tempDir('fx');
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'src'), { recursive: true });
  await copyFile(path.join(ROOT, 'src', 'styles.css'), path.join(dir, 'src', 'styles.css'));
  const tpl = template ?? (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'));
  await writeFile(path.join(dir, 'src', 'index.html'), tpl);
  await writeFile(path.join(dir, 'src', 'sim.js'), sim ?? 'self.ZSim={VERSION:"1"};');
  await writeFile(path.join(dir, 'src', 'official.js'), official ?? 'self.ZOfficial={VERSION:"1"};');
  if (terms !== false) await writeFile(path.join(dir, 'src', 'terms.js'), terms ?? 'self.ZTerms={VERSION:"1"};');
  if (exercise !== false) await writeFile(path.join(dir, 'src', 'exercise.js'), exercise ?? 'self.ZExercise={VERSION:"1"};');
  await writeFile(path.join(dir, 'src', 'app.js'), app ?? 'window.APP=1;');
  return dir;
}

const HOSTILE_SIM = [
  "self.SIM_S = '</script><script>self.PWNED=1</script>';",
  'self.SIM_C = "<!--<script>";',
  'self.SIM_T = `</b> ${1 + 1}`;',
  'self.SIM_R = /<\\/x>/.test("</x>");',
  '// a comment with </script> in it',
].join('\n');
const HOSTILE_OFFICIAL = [
  "self.OFF_S = '</script><!--';",
  "self.OFF_T = `<!--@SIM-->`;",
].join('\n');
const HOSTILE_EXERCISE = [
  "self.EX_S = '</script><script>self.PWNED=2</script>';",
  "self.EX_C = `<!--@EXERCISE--> <!--@APP--> <!-- </style>`;",
].join('\n');
const HOSTILE_TERMS = [
  "self.TERMS_S = '</script><script>self.PWNED=3</script>';",
  "self.TERMS_C = `<!--@TERMS--> <!--@EXERCISE--> <!-- </style>`;",
].join('\n');
const HOSTILE_APP = [
  "window.APP_D = \"$& $' $` $$\";", // String.replace patterns must not be expanded
  "window.APP_S = '</SCRIPT >';",
  "window.APP_P = '<!--@APP--> <!--@ZDATA-->';",
].join('\n');

test('escaping: hostile script and data contents round-trip exactly', async (t) => {
  const root = await fixtureRoot(t, { sim: HOSTILE_SIM, official: HOSTILE_OFFICIAL, terms: HOSTILE_TERMS, exercise: HOSTILE_EXERCISE, app: HOSTILE_APP });
  const zdata = { countries: [{ name: '</script><script>x()</script>' }], note: '<!-- <script>', ls: 'a' + LS + 'b' };
  const outFile = path.join(root, 'dist', 'index.html');
  await build({ root, outFile, zdata, quiet: true });
  const html = await readFile(outFile, 'utf8');

  assert.equal((html.match(/<\/script/gi) || []).length, CDN_SCRIPTS.length + INLINE_SCRIPTS);
  const bodies = inlineScripts(html);
  assert.equal(bodies.length, INLINE_SCRIPTS);
  assert.ok(!html.includes(LS), 'U+2028 escaped');

  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  for (const b of bodies) vm.runInContext(b, ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.ZDATA)), zdata);
  assert.equal(ctx.ZREALISM, null, 'no scores file in the fixture root');
  assert.equal(ctx.SIM_S, '</script><script>self.PWNED=1</script>');
  assert.equal(ctx.PWNED, undefined);
  assert.equal(ctx.SIM_C, '<!--<script>');
  assert.equal(ctx.SIM_T, '</b> 2');
  assert.equal(ctx.SIM_R, true);
  assert.equal(ctx.OFF_S, '</script><!--');
  assert.equal(ctx.OFF_T, '<!--@SIM-->');
  assert.equal(ctx.EX_S, '</script><script>self.PWNED=2</script>');
  assert.equal(ctx.EX_C, '<!--@EXERCISE--> <!--@APP--> <!-- </style>');
  assert.equal(ctx.TERMS_S, '</script><script>self.PWNED=3</script>');
  assert.equal(ctx.TERMS_C, '<!--@TERMS--> <!--@EXERCISE--> <!-- </style>');
  assert.equal(ctx.APP_D, "$& $' $` $$");
  assert.equal(ctx.APP_S, '</SCRIPT >');
  assert.equal(ctx.APP_P, '<!--@APP--> <!--@ZDATA-->');
});

test('failure: a missing placeholder fails the build', async (t) => {
  const tpl = (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).replace('<!--@APP-->', '');
  const root = await fixtureRoot(t, { template: tpl });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /<!--@APP-->/);
  // Package 10: the EXERCISE placeholder is required like the others (only the file src/exercise.js is optional).
  const noEx = await fixtureRoot(t, { template: (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).replace('<!--@EXERCISE-->', '') });
  await assert.rejects(build({ root: noEx, zdata: {}, quiet: true }), /placeholder <!--@EXERCISE--> must appear exactly once \(found 0\)/);
  // Package 11: so is the TERMS placeholder (only the file src/terms.js is optional).
  const noT = await fixtureRoot(t, { template: (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).replace('<!--@TERMS-->', '') });
  await assert.rejects(build({ root: noT, zdata: {}, quiet: true }), /placeholder <!--@TERMS--> must appear exactly once \(found 0\)/);
});

test('failure: <!--@OFFICIAL--> outside SIM … APP fails the build', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const tpl = base.replace('<!--@OFFICIAL-->\n', '').replace('<!--@APP-->', '<!--@APP-->\n<!--@OFFICIAL-->');
  const root = await fixtureRoot(t, { template: tpl });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /<!--@OFFICIAL--> must come after <!--@SIM--> and before <!--@APP-->/);
});

// Package 10: the exercise module is inlined after the observer and before the app (window.ZExercise exists when the
// app runs, and it may use ZSim and ZOfficial); the build names that order when it fails.
test('failure: <!--@EXERCISE--> outside OFFICIAL … APP fails the build, naming the order', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const order = /src\/index\.html: <!--@EXERCISE--> must come after <!--@OFFICIAL--> and before <!--@APP-->/;
  const afterApp = base.replace('<!--@EXERCISE-->\n', '').replace('<!--@APP-->', '<!--@APP-->\n<!--@EXERCISE-->');
  assert.ok(afterApp.indexOf('<!--@APP-->') < afterApp.indexOf('<!--@EXERCISE-->'), 'the fixture puts EXERCISE after APP');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: afterApp }), zdata: {}, quiet: true }), order);
  const beforeOfficial = base.replace('<!--@EXERCISE-->\n', '').replace('<!--@OFFICIAL-->', '<!--@EXERCISE-->\n<!--@OFFICIAL-->');
  assert.ok(beforeOfficial.indexOf('<!--@EXERCISE-->') < beforeOfficial.indexOf('<!--@OFFICIAL-->'), 'the fixture puts EXERCISE before OFFICIAL');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: beforeOfficial }), zdata: {}, quiet: true }), order);
});

// Package 11: the keyed strings are inlined after the observer and before the exercise module (window.ZTerms exists when
// the exercise module and the app run); the build names that order when it fails.
test('failure: <!--@TERMS--> outside OFFICIAL … EXERCISE fails the build, naming the order', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const order = /src\/index\.html: <!--@TERMS--> must come after <!--@OFFICIAL--> and before <!--@EXERCISE-->/;
  const afterEx = base.replace('<!--@TERMS-->\n', '').replace('<!--@EXERCISE-->', '<!--@EXERCISE-->\n<!--@TERMS-->');
  assert.ok(afterEx.indexOf('<!--@EXERCISE-->') < afterEx.indexOf('<!--@TERMS-->') && afterEx.indexOf('<!--@TERMS-->') < afterEx.indexOf('<!--@APP-->'), 'the fixture puts TERMS after EXERCISE');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: afterEx }), zdata: {}, quiet: true }), order);
  const beforeOfficial = base.replace('<!--@TERMS-->\n', '').replace('<!--@OFFICIAL-->', '<!--@TERMS-->\n<!--@OFFICIAL-->');
  assert.ok(beforeOfficial.indexOf('<!--@TERMS-->') < beforeOfficial.indexOf('<!--@OFFICIAL-->'), 'the fixture puts TERMS before OFFICIAL');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: beforeOfficial }), zdata: {}, quiet: true }), order);
});

// Package 11: without src/terms.js the page is still built, with its 7 inline scripts; the fifth is a comment and defines
// no window.ZTerms, so the page offers no pathogen mode (zombie mode is unchanged: it renders from its own literals).
test('a missing src/terms.js builds the page without pathogen mode', async (t) => {
  const root = await fixtureRoot(t, { terms: false });
  const outFile = path.join(root, 'dist', 'index.html');
  const res = await build({ root, outFile, zdata: {}, quiet: true });
  assert.equal(res.terms, false);
  const bodies = inlineScripts(await readFile(outFile, 'utf8'));
  assert.equal(bodies.length, INLINE_SCRIPTS);
  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  for (const b of bodies) vm.runInContext(b, ctx);
  assert.equal(ctx.ZTerms, undefined);
  assert.equal(ctx.ZExercise.VERSION, '1');
  assert.equal(ctx.APP, 1);
  assert.doesNotMatch(bodies[4], /ZTerms/);
  await writeFile(path.join(root, 'src', 'terms.js'), 'self.ZTerms={VERSION:"1"};');
  assert.equal((await build({ root, outFile, zdata: {}, quiet: true })).terms, true);
  assert.equal(inlineScripts(await readFile(outFile, 'utf8'))[4], 'self.ZTerms={VERSION:"1"};');
});

// Package 10: without src/exercise.js the page is still built, with its inline scripts (7 since package 11); the sixth is
// empty and defines no window.ZExercise, so the page hides the exercise entry.
test('a missing src/exercise.js builds the page without exercise mode', async (t) => {
  const root = await fixtureRoot(t, { exercise: false });
  const outFile = path.join(root, 'dist', 'index.html');
  const res = await build({ root, outFile, zdata: {}, quiet: true });
  assert.equal(res.exercise, false);
  const html = await readFile(outFile, 'utf8');
  assert.equal((html.match(/<\/script/gi) || []).length, CDN_SCRIPTS.length + INLINE_SCRIPTS);
  const bodies = inlineScripts(html);
  assert.equal(bodies.length, INLINE_SCRIPTS);
  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  for (const b of bodies) vm.runInContext(b, ctx);
  assert.equal(ctx.ZExercise, undefined);
  assert.equal(ctx.ZOfficial.VERSION, '1');
  assert.equal(ctx.APP, 1);
  assert.doesNotMatch(bodies[5], /ZExercise/);
  // With the file present, the same fixture inlines it.
  await writeFile(path.join(root, 'src', 'exercise.js'), 'self.ZExercise={VERSION:"1"};');
  assert.equal((await build({ root, outFile, zdata: {}, quiet: true })).exercise, true);
  assert.equal(inlineScripts(await readFile(outFile, 'utf8'))[5], 'self.ZExercise={VERSION:"1"};');
});

test('failure: a duplicated placeholder fails the build', async (t) => {
  const tpl = (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).replace('<!--@SIM-->', '<!--@SIM--><!--@SIM-->');
  const root = await fixtureRoot(t, { template: tpl });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /<!--@SIM-->.*found 2/);
});

test('failure: document-level tags in the template fail the build', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const root = await fixtureRoot(t, { template: base.replace('<a class="skip-link"', '<body><a class="skip-link"') });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /fragment/);
});

test('failure: output over the size limit fails the build', async (t) => {
  const root = await fixtureRoot(t);
  await assert.rejects(build({ root, zdata: { big: 'x'.repeat(4096) }, maxBytes: 2048, quiet: true }), /limit/);
});

// ---------------------------------------------------------------------------
// 3. The realism scores (SPEC §5.8): staleness, the 16 KB limit, the placeholder's place.
// ---------------------------------------------------------------------------
async function realismRoot(t, engine, rows) {
  const root = await fixtureRoot(t);
  await mkdir(path.join(root, 'tools'), { recursive: true });
  await writeFile(path.join(root, REALISM_FILE), JSON.stringify({ engine, rows }));
  return root;
}
const ZFIX = { version: 4, countries: [{ key: '001', name: 'Testland' }], builtAt: 'now' };
const fixtureRows = () => ZREALISM_ROWS.map((id) => ({ id, label: id, value: 0.5, display: '0.5', target: '≥ 0.4', status: 'PASS', keys: ['A', 'B'], real: [1, 2] }));
const zrealismOf = async (root) => {
  const html = await readFile(path.join(root, 'dist', 'index.html'), 'utf8');
  return JSON.parse(html.match(/<script>window\.ZREALISM=([\s\S]*?);<\/script>/)[1]);
};

test('realism: fresh when both hashes match, stale when either differs', async (t) => {
  const simSrc = 'self.ZSim={VERSION:"1"};';
  const engine = { zsimVersion: '3', simSha256: sha256(Buffer.from(simSrc)), zdataSha256: zdataHash(ZFIX) };
  const fresh = await realismRoot(t, engine, fixtureRows());
  await build({ root: fresh, zdata: ZFIX, quiet: true });
  const Z = await zrealismOf(fresh);
  assert.equal(Z.stale, false);
  assert.equal(Z.rows.length, ZREALISM_ROWS.length);
  assert.ok(Z.rows.every((r) => !('keys' in r) && !('real' in r)), 'per-country arrays are not inlined');
  // builtAt does not count.
  await build({ root: fresh, zdata: Object.assign({}, ZFIX, { builtAt: 'later' }), quiet: true });
  assert.equal((await zrealismOf(fresh)).stale, false);
  // Another engine, or other data: stale.
  const staleSim = await realismRoot(t, Object.assign({}, engine, { simSha256: 'x'.repeat(64) }), fixtureRows());
  await build({ root: staleSim, zdata: ZFIX, quiet: true });
  assert.equal((await zrealismOf(staleSim)).stale, true);
  const staleData = await realismRoot(t, engine, fixtureRows());
  await build({ root: staleData, zdata: Object.assign({}, ZFIX, { version: 5 }), quiet: true });
  assert.equal((await zrealismOf(staleData)).stale, true);
  const noHash = await realismRoot(t, { zsimVersion: '3' }, fixtureRows());
  await build({ root: noHash, zdata: ZFIX, quiet: true });
  assert.equal((await zrealismOf(noHash)).stale, true);
});

// Package 5 (SPEC §4.2, SPEC-HISTORY §13.6.1): the harness's near-limit flag reaches window.ZREALISM as {warn, text} only; its
// checks and the rest of the flag stay behind; null stays null; rows without the field (older scores) get none; a
// held-out row never carries one.
test('realism: near-limit flags travel as {warn, text} only', async (t) => {
  const simSrc = 'self.ZSim={VERSION:"1"};';
  const engine = { zsimVersion: '4', simSha256: sha256(Buffer.from(simSrc)), zdataSha256: zdataHash(ZFIX) };
  const check = (quantity, value, op, bound, type) => ({ quantity, type, value, op, bound, kind: type === 'real' ? 'continuous' : type });
  const near = (warn, text) => ({ warn, kind: 'rho', quantity: 'ρ', value: 0.712, op: '≥', bound: 0.7, margin: 0.012, threshold: 0.03, text });
  const rows = fixtureRows().map((r) => {
    if (r.id === 'h1n1.rho') return Object.assign(r, { checks: [check('ρ', 0.712, '≥', 0.7, 'rho')], near: near(true, 'ρ 0.712 vs ≥ 0.70, margin 0.012; WARN at ≤ 0.03') });
    if (r.id === 'h1n1.full') return Object.assign(r, { checks: [check('ρ', 0.734, '≥', 0.7, 'rho')], near: near(false, 'ρ 0.734 vs ≥ 0.70, margin 0.034; WARN at ≤ 0.03') });
    if (r.id === 'borders.usLand') return Object.assign(r, { checks: [check('ratio', 9, '≥', 5, 'exempt')], near: null });
    if (r.id === 'heldout.sarsMap') return Object.assign(r, { target: null, status: null, heldOut: true, near: null });
    return r;
  });
  const root = await realismRoot(t, engine, rows);
  await build({ root, zdata: ZFIX, quiet: true });
  const Z = await zrealismOf(root);
  const by = new Map(Z.rows.map((r) => [r.id, r]));
  assert.deepEqual(by.get('h1n1.rho').near, { warn: true, text: 'ρ 0.712 vs ≥ 0.70, margin 0.012; WARN at ≤ 0.03' });
  assert.deepEqual(by.get('h1n1.full').near, { warn: false, text: 'ρ 0.734 vs ≥ 0.70, margin 0.034; WARN at ≤ 0.03' });
  assert.equal(by.get('borders.usLand').near, null);
  assert.ok(!('near' in by.get('covid.rho')), 'no field in the scores, no field in the page');
  assert.ok(!('near' in by.get('heldout.sarsMap')), 'held-out rows carry no near-limit flag');
  assert.ok(Z.rows.every((r) => !('checks' in r)), 'the checks are not inlined');
});

test('realism: scores over 16 KB fail the build', async (t) => {
  const rows = fixtureRows().map((r) => Object.assign(r, { label: 'x'.repeat(1200) }));
  const root = await realismRoot(t, { simSha256: 'a', zdataSha256: 'b' }, rows);
  await assert.rejects(build({ root, zdata: ZFIX, quiet: true }), /16 KB/);
});

test('failure: <!--@REALISM--> before <!--@ZDATA--> fails the build', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const tpl = base.replace('<!--@REALISM-->\n', '').replace('<!--@ZDATA-->', '<!--@REALISM--><!--@ZDATA-->');
  const root = await fixtureRoot(t, { template: tpl });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /REALISM/);
});

// ---------------------------------------------------------------------------
// 4. P5-3 (SPEC §7.4): the README's near-limit list is the scores file's, in a fixed form a test can read:
//    "Near-limit rows (from <REALISM_FILE>): " and the row ids in backticks, comma-separated, in the harness's row order.
//    It skips while REALISM_FILE's rows carry no near-limit flags (tools/realism-v6.json), as D-6d skips.
// ---------------------------------------------------------------------------
test('P5-3: the README\'s near-limit list equals the rows with near.warn in REALISM_FILE, and names that file', async (t) => {
  let file = null;
  try { file = JSON.parse(await readFile(path.join(ROOT, REALISM_FILE), 'utf8')); } catch (e) { file = null; }
  const rows = file && Array.isArray(file.rows) ? file.rows : [];
  if (!rows.some((r) => r && Object.prototype.hasOwnProperty.call(r, 'near'))) {
    t.skip(`${REALISM_FILE} carries no near-limit flags (scores from before package 5)`);
    return;
  }
  const want = rows.filter((r) => r && r.near && r.near.warn === true).map((r) => r.id);
  const readme = await readFile(path.join(ROOT, 'README.md'), 'utf8');
  const lines = readme.split('\n').map((l) => l.trim()).filter((l) => l.startsWith('Near-limit rows (from '));
  assert.equal(lines.length, 1, 'README.md has exactly one "Near-limit rows (from …): " line');
  const m = /^Near-limit rows \(from `?([^`()]+?)`?\): ?(.*?)\.?$/.exec(lines[0]);
  assert.ok(m, `the line has the fixed form: ${lines[0].slice(0, 80)}`);
  assert.equal(m[1], REALISM_FILE, 'the line names REALISM_FILE');
  const ids = [...m[2].matchAll(/`([^`]+)`/g)].map((x) => x[1]);
  const rest = m[2].replace(/`[^`]+`/g, '').replace(/,\s*/g, '').trim();
  assert.ok(rest === '' || (rest === 'none' && ids.length === 0), `only backticked ids, comma-separated (left over: "${rest}")`);
  assert.deepEqual(ids, want, 'the README lists exactly the rows the scores file flags, in its row order');
});

// ---------------------------------------------------------------------------
// 5. U6-B (package 6, fog of war): every evidence fact the guide quotes (GUIDE_EVIDENCE in src/app.js, its only literal
//    evidence) appears in SPEC §2.13's evidence table, the table reviewer R-E verified against its sources. Until builder
//    S has written §2.13 (step 4 of the package) the test is skipped with that reason; from then on it is strict.
// ---------------------------------------------------------------------------
test('U6-B: every GUIDE_EVIDENCE text appears in SPEC §2.13\'s evidence table', async (t) => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const from = app.indexOf('const GUIDE_EVIDENCE');
  assert.ok(from >= 0, 'src/app.js has GUIDE_EVIDENCE');
  const block = app.slice(from, app.indexOf(']);', from));
  const unq = (x) => x.replace(/\\(.)/g, '$1');
  const facts = [...block.matchAll(/\{ text: '((?:[^'\\]|\\.)+)', source: '((?:[^'\\]|\\.)+)' \}/g)].map((m) => ({ text: unq(m[1]), source: unq(m[2]) }));
  assert.ok(facts.length >= 5, `${facts.length} evidence facts parsed`);
  assert.equal(block.split('{ text:').length - 1, facts.length, 'every entry is one { text, source } line');
  const spec = await readFile(path.join(ROOT, 'SPEC.md'), 'utf8');
  const at = spec.search(/^### 2\.13 /m);
  if (at < 0) { t.skip('SPEC §2.13 is not written yet (step 4, builder S): U6-B runs once it is'); return; }
  const rest = spec.slice(at + 4), end = rest.search(/^#{2,3} /m), sec = end < 0 ? rest : rest.slice(0, end);
  const norm = (x) => x.replace(/\*+/g, '').replace(/[‘’]/g, "'").replace(/\s+/g, ' ');
  const table = norm(sec.split('\n').filter((l) => l.trim().startsWith('|')).join(' '));
  assert.ok(table.length > 0, 'SPEC §2.13 has an evidence table');
  const missing = facts.filter((f) => !table.includes(norm(f.text))).map((f) => f.text);
  assert.deepEqual(missing, [], 'GUIDE_EVIDENCE texts missing from SPEC §2.13\'s evidence table');
});

// Package 10 (plan section 7.2's size rule): the page's own code and stylesheet are inlined without comments and indentation.
// trimScript keeps every token and every line break between tokens (so the code runs the same); trimCss keeps every rule.
test('package 10: trimScript keeps the code\'s tokens and line breaks; trimCss keeps the rules', async () => {
  const { trimScript, trimCss } = await import('../build.mjs');
  const src = [
    '// a comment line',
    'var a = 1 // a trailing comment',
    "/* a block */ var s = '// not a comment' + \"/* nor this */\";",
    'var r = /\\/\\/[a/]*/g.source, q = 6 / 2 / 1, w = typeof /x/;',
    'var t = `p ${ `q ${ a /* inside */ } r` } // kept\n   indented`;',
    'var u = [1,',
    '    2]',
    '/* a block',
    '   over lines */',
    'var v = a',
    '(function () { return 3; })',
    "var out = JSON.stringify([a, s, r, q, w, t, u]);",
  ].join('\n');
  const run = (code) => { const c = vm.createContext({}); try { vm.runInContext(code, c); } catch (e) { return 'threw ' + e.constructor.name; } return c.out; };
  const trimmed = trimScript(src);
  assert.equal(run(trimmed), run(src));
  assert.equal(run(src), 'threw TypeError', 'the line break after `var v = a` still joins the call (ASI unchanged)');
  const ok = trimScript(src.replace('var v = a\n(function () { return 3; })\n', ''));
  assert.equal(run(ok), JSON.stringify([1, '// not a comment/* nor this */', '\\/\\/[a/]*', 3, 'object', 'p q 1 r // kept\n   indented', [1, 2]]));
  assert.doesNotMatch(trimmed, /a comment line|a trailing comment|a block|over lines|inside \*/);
  assert.ok(trimmed.includes('// kept\n   indented'), 'template text untouched');
  assert.doesNotMatch(trimmed.replace('\n   indented`', '`'), /^[ \t]/m, 'no indentation outside template literals');
  assert.throws(() => trimScript('var x = `open', 'x.js'), /x\.js: an unterminated template literal/);
  assert.equal(trimCss('a { color: red; } /* x */\n\n  b  c {\n    d: "/* y */";\n  }\n'), 'a { color: red; }\nb  c {\nd: "/* y */";\n}');
});

// ---------------------------------------------------------------------------
// 5. Package 12 (plan §8, builder V): the build's failures (B12-9), K21's SOURCE_DATE_EPOCH (B12-7) and the minimum
//    browser (B12-11).
// ---------------------------------------------------------------------------
// A copy of vendor/ to tamper with (the real one is never changed).
async function vendorCopy(t) {
  const dir = await tempDir('vendor');
  t.after(() => rm(dir, { recursive: true, force: true }));
  await cp(path.join(ROOT, 'vendor'), path.join(dir, 'vendor'), { recursive: true });
  return dir;
}
// Replace the vendored d3.min.js of a copy by `text`, with the manifest's hashes updated and `rewrites` recorded.
async function fakeD3(vroot, text, rewrites) {
  const mf = path.join(vroot, 'vendor', 'manifest.json'), m = JSON.parse(await readFile(mf, 'utf8')), e = m.files.find((f) => f.name === 'd3.min.js');
  const b = Buffer.from(text, 'utf8');
  await writeFile(path.join(vroot, 'vendor', e.path), b);
  Object.assign(e, { size: b.length, sha256: sha256(b), sha384: createHash('sha384').update(b).digest('base64'), sha512: createHash('sha512').update(b).digest('base64'), escapeRewrites: rewrites });
  await writeFile(mf, JSON.stringify(m, null, 2) + '\n');
  return m;
}

test('B12-9: failures: FONTS or VENDOR out of order, a vendor hash mismatch, the offline output over its limit, an escaped vendored script that no longer parses', async (t) => {
  const base = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  const fontsLate = base.replace('<!--@FONTS-->\n', '').replace('<!--@STYLES-->', '<!--@STYLES-->\n<!--@FONTS-->');
  assert.ok(fontsLate.indexOf('<!--@STYLES-->') < fontsLate.indexOf('<!--@FONTS-->'), 'the fixture puts FONTS after STYLES');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: fontsLate }), zdata: {}, quiet: true }), /src\/index\.html: <!--@FONTS--> must come before <!--@STYLES-->/);
  const vendorLate = base.replace('<!--@VENDOR-->\n', '').replace('<!--@ZDATA-->', '<!--@ZDATA-->\n<!--@VENDOR-->');
  assert.ok(vendorLate.indexOf('<!--@ZDATA-->') < vendorLate.indexOf('<!--@VENDOR-->'), 'the fixture puts VENDOR after ZDATA');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: vendorLate }), zdata: {}, quiet: true }), /src\/index\.html: <!--@VENDOR--> must come after <!--@STYLES--> and before <!--@ZDATA-->/);
  const vendorEarly = base.replace('<!--@VENDOR-->\n', '').replace('<!--@STYLES-->', '<!--@VENDOR-->\n<!--@STYLES-->');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: vendorEarly }), zdata: {}, quiet: true }), /src\/index\.html: only the title and <!--@FONTS--> may come before <!--@STYLES-->/);
  const literal = base.replace('<a class="skip-link" href="#main">', '<a class="skip-link" href="https://example.test/">');
  await assert.rejects(build({ root: await fixtureRoot(t, { template: literal }), zdata: {}, quiet: true }), /external references come only from <!--@FONTS--> and <!--@VENDOR-->/);
  // a changed vendored byte
  const tampered = await vendorCopy(t), d3 = path.join(tampered, 'vendor', 'd3', '7.9.0', 'd3.min.js'), b = await readFile(d3);
  b[2000] ^= 1;
  await writeFile(d3, b);
  await assert.rejects(build({ root: await fixtureRoot(t), zdata: {}, quiet: true, vendorRoot: tampered }), /vendor hash mismatch: .*d3\.min\.js: sha256 differs from the manifest/);
  // over the offline file's limit
  await assert.rejects(build({ root: await fixtureRoot(t), zdata: {}, quiet: true, offlineMaxBytes: 100000 }), /offline output is [\d.]+ MB, over the 0\.10 MB limit/);
  // a rewrite inside a regular expression literal: `<!--` becomes `<\!--`, an invalid escape under the u flag
  const broken = await vendorCopy(t);
  await fakeD3(broken, 'self.R=/<!--/u;', 1);
  await assert.rejects(build({ root: await fixtureRoot(t), zdata: {}, quiet: true, vendorRoot: broken }), /d3\.min\.js: after 1 escape rewrite\(s\) the script no longer parses/);
  // the manifest's count must be the build's
  await fakeD3(broken, 'self.S="</b>";', 0);
  await assert.rejects(build({ root: await fixtureRoot(t), zdata: {}, quiet: true, vendorRoot: broken }), /escapeRewrites of d3\.min\.js is 0, the build counts 1/);
  // a rewrite that still parses builds, and vendor-verify --offline reverses exactly it
  const m = await fakeD3(broken, 'self.S="</b>";', 1);
  const root = await fixtureRoot(t), outFile = path.join(root, 'dist', 'index.html');
  const res = await build({ root, outFile, zdata: {}, quiet: true, vendorRoot: broken });
  assert.equal(res.offline.escapeRewrites['d3.min.js'], 1);
  const off = await readFile(res.offline.file, 'utf8');
  assert.ok(off.includes('<script>self.S="<\\/b>";</script>'));
  assert.deepEqual(verifyOffline(off, { manifest: m }).problems, []);
});

test('B12-7: builtAt follows SOURCE_DATE_EPOCH when it is set, in its place; data without the key is left alone', async (t) => {
  const root = await fixtureRoot(t), outFile = path.join(root, 'dist', 'index.html');
  const zOf = async () => JSON.parse(inlineScripts(await readFile(outFile, 'utf8'))[0].replace(/^window\.ZDATA=/, '').replace(/;$/, ''));
  const was = process.env.SOURCE_DATE_EPOCH;
  try {
    process.env.SOURCE_DATE_EPOCH = '1700000000';
    await build({ root, outFile, zdata: { version: 5, builtAt: '2001-01-01T00:00:00.000Z', countries: [] }, quiet: true });
    const z = await zOf();
    assert.deepEqual(Object.keys(z), ['version', 'builtAt', 'countries']);
    assert.equal(z.builtAt, '2023-11-14T22:13:20.000Z');
    process.env.SOURCE_DATE_EPOCH = 'soon';
    await assert.rejects(build({ root, outFile, zdata: { builtAt: 'x' }, quiet: true }), /SOURCE_DATE_EPOCH must be whole seconds/);
    delete process.env.SOURCE_DATE_EPOCH;
    await build({ root, outFile, zdata: { builtAt: 'x', a: 1 }, quiet: true });
    assert.deepEqual(await zOf(), { builtAt: ZDATA_BUILT_AT, a: 1 });
    await build({ root, outFile, zdata: { a: 1 }, quiet: true });
    assert.deepEqual(await zOf(), { a: 1 });
  } finally {
    if (was === undefined) delete process.env.SOURCE_DATE_EPOCH; else process.env.SOURCE_DATE_EPOCH = was;
  }
});

// B12-11 (K13): features newer than Chromium 111, by a deny-list scan of the page's sources. Each entry names the
// Chromium version that shipped it. Comments are left out of the CSS scan; nothing is printed but feature and file names.
const DENY_JS = [
  ['Object.groupBy (117)', /\bObject\.groupBy\b/], ['Map.groupBy (117)', /\bMap\.groupBy\b/], ['Promise.withResolvers (119)', /\bPromise\.withResolvers\b/],
  ['Array.fromAsync (121)', /\bArray\.fromAsync\b/], ['URL.canParse (120)', /\bURL\.canParse\b/], ['URL.parse (126)', /\bURL\.parse\(/],
  ['Set methods (122)', /(?<!\bd3)\.(?:union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/],
  ['iterator helpers (122)', /\bIterator\.(?:from|prototype)\b|\.(?:values|keys|entries)\(\)\.(?:map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\(/],
  ['Promise.try (128)', /\bPromise\.try\b/], ['RegExp.escape (136)', /\bRegExp\.escape\b/], ['Uint8Array base64 (140)', /\bUint8Array\.from(?:Base64|Hex)\b|\.toBase64\(/],
  ['Error.isError (134)', /\bError\.isError\b/], ['Float16Array (135)', /\bFloat16Array\b/], ['Intl.DurationFormat (129)', /\bIntl\.DurationFormat\b/],
  ['scheduler.yield (129)', /\bscheduler\.yield\b/], ['the popover API (114)', /\b(?:show|hide|toggle)Popover\(|setAttribute\(\s*['"]popover/],
  ['moveBefore (133)', /\.moveBefore\(/], ['setHTMLUnsafe (124)', /\bsetHTMLUnsafe\b/], ['AbortSignal.any (116)', /\bAbortSignal\.any\b/],
];
const DENY_HTML = [
  ['the popover attribute (114)', /<[^>]*\spopover(?:target(?:action)?)?(?=[\s=>])/i], ['<search> (118)', /<search\b/i],
  ['commandfor and command (135)', /\scommand(?:for)?\s*=/i], ['closedby (134)', /\sclosedby\s*=/i], ['interestfor (142)', /\sinterestfor\s*=/i],
];
const DENY_CSS = [
  ['@scope (118)', /@scope\b/], [':dir() (120)', /:dir\(/], ['light-dark() (123)', /\blight-dark\(/],
  ['anchor positioning (125)', /(?<![\w-])anchor\(|\bposition-anchor\b|\banchor-name\b|@position-try\b|\bposition-try\b/],
  ['field-sizing (123)', /\bfield-sizing\b/], ['interpolate-size and calc-size() (129)', /\binterpolate-size\b|\bcalc-size\(/],
  ['text-box-trim (133)', /\btext-box(?:-trim|-edge)?\s*:/], ['round(), mod() and rem() (125)', /(?<![\w-])(?:round|mod|rem)\(/],
  [':user-valid and :user-invalid (119)', /:user-(?:valid|invalid)\b/], [':popover-open (114)', /:popover-open\b/], [':state() (125)', /:state\(/],
  ['relative colour syntax (119)', /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(\s*from\s/], ['the cap unit (118)', /\d(?:r?cap)\b/],
  ['transition-behavior (117)', /\btransition-behavior\b|\ballow-discrete\b/], ['the overlay property (117)', /(?<![\w-])overlay\s*:/],
  ['scroll-driven animations (115)', /\banimation-timeline\b|\bscroll-timeline\b|\bview-timeline\b/], ['scroll-state() (133)', /\bscroll-state\(/],
  ['view-transition-class and @view-transition (125)', /\bview-transition-class\b|@view-transition\b/], ['sibling-index() (138)', /\bsibling-(?:index|count)\(/],
  ['if() (137)', /(?<![\w-])if\(/], ['reading-flow (137)', /\breading-flow\b/], ['shape() (135)', /(?<![\w-])shape\(/], ['corner-shape (139)', /\bcorner-shape\b/],
  ['progress() (138)', /(?<![\w-])progress\(/], ['text-autospace (140)', /\btext-autospace\b/],
];
// Newer features that degrade safely below their version (allowed, with the reason; K13).
const ALLOWED_NEWER = {
  '@starting-style (117)': [/@starting-style\b/, 'an entry transition; without it the element simply appears'],
  'text-wrap (114)': [/\btext-wrap(?:-style)?\s*:/, 'line balancing only; text wraps normally without it'],
  'grid-template-rows: subgrid (117)': [/\bsubgrid\b/, "package 11's pathogen tiles; R-P checks them with subgrid disabled (K13)"],
  'scrollbar-width and scrollbar-color (121)': [/\bscrollbar-(?:width|color)\b/, 'thin scrollbars; the default ones show without them'],
};
// Style rules inside style rules (CSS nesting, 112 and 120), by a brace walk outside comments and strings.
function cssNesting(css) {
  const s = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""');
  const GROUP = /^@(?:media|supports|container|layer|scope|document|starting-style|keyframes|-webkit-keyframes)\b/;
  const stack = [];
  let pre = '', nested = 0;
  for (const ch of s) {
    if (ch === '{') { if (stack[stack.length - 1] === 'decl') nested++; stack.push(GROUP.test(pre.trim()) ? 'group' : 'decl'); pre = ''; }
    else if (ch === '}') { stack.pop(); pre = ''; }
    else if (ch === ';') pre = '';
    else pre += ch;
  }
  return { nested, balanced: stack.length === 0 };
}

test('B12-11: the minimum browser (K13): no feature newer than Chromium 111 in the page\'s sources, except those that degrade safely', async (t) => {
  const js = (await readdir(path.join(ROOT, 'src'))).filter((f) => f.endsWith('.js')).sort();
  assert.ok(['app.js', 'exercise.js', 'official.js', 'sim.js', 'terms.js'].every((f) => js.includes(f)), js.join(', '));
  const hits = [], allowed = [];
  for (const f of js) {
    const text = await readFile(path.join(ROOT, 'src', f), 'utf8');
    for (const [name, re] of DENY_JS) if (re.test(text)) hits.push(`${name} in src/${f}`);
  }
  const html = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  for (const [name, re] of DENY_HTML) if (re.test(html)) hits.push(`${name} in src/index.html`);
  const css = (await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  for (const [name, re] of DENY_CSS) if (re.test(css)) hits.push(`${name} in src/styles.css`);
  const n = cssNesting(css);
  assert.ok(n.balanced, 'the stylesheet\'s braces balance');
  if (n.nested) hits.push(`CSS nesting (112) in src/styles.css (${n.nested} nested rule${n.nested === 1 ? '' : 's'})`);
  for (const [name, [re, why]] of Object.entries(ALLOWED_NEWER)) if (re.test(css)) allowed.push(`${name}: ${why}`);
  t.diagnostic(`allowed, degrading safely: ${allowed.join('; ') || 'none'}`);
  assert.deepEqual(hits, [], 'features newer than Chromium 111');
  // The scan finds what it bans.
  assert.equal(cssNesting('a{color:red;b{color:blue}}').nested, 1);
  assert.equal(cssNesting('@media (x){a{color:red}}@keyframes k{from{opacity:0}to{opacity:1}}').nested, 0);
  assert.ok(DENY_JS.find(([nm]) => nm.startsWith('Set methods'))[1].test('a.union(b)') && !DENY_JS.find(([nm]) => nm.startsWith('Set methods'))[1].test('d3.union(b)'));
  assert.ok(DENY_HTML[0][1].test('<div popover>') && !DENY_HTML[0][1].test('<div class="popover">'));
});

// ---- U12-2's allow-list (package 12, review round 1): one rule per output, in build.mjs beside the outputs'
// configurations, used by tools/smoke.mjs's request interception and by tools/en-identity.mjs's sessions (U12-1's runs).
const CDN_URLS = CDN_SCRIPTS.map((t) => /src="([^"]+)"/.exec(t)[1]);

test('U12-2 allow-list: a page of the fragment reaches only the two pinned CDN scripts and Google Fonts (over http, also its own origin); the offline file nothing', async () => {
  const B = await import('../build.mjs');
  assert.equal(typeof B.netVerdict, 'function', 'build.mjs exports netVerdict');
  assert.equal(typeof B.isOfflineDoc, 'function', 'build.mjs exports isOfflineDoc');
  const frag = 'file:///x/dist/preview.html', off = 'file:///x/dist/zed-atlas-offline.html';
  assert.equal(CDN_URLS.length, 2);
  for (const u of [...CDN_URLS, FONT_URL, 'https://fonts.gstatic.com/s/archivo/v25/x.woff2']) {
    assert.equal(B.netVerdict(u, { doc: frag }), 'allowed', u);
    assert.equal(B.netVerdict(u, { doc: off }), 'refused', `the offline file: ${u}`);
  }
  for (const u of ['file:///x/a.js', 'data:text/plain,x', 'blob:null/1', 'about:blank']) assert.equal(B.netVerdict(u, { doc: off }), 'local', u);
  for (const u of ['https://example.invalid/x', 'http://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js', 'https://cdnjs.cloudflare.com/ajax/libs/d3/7.8.5/d3.min.js',
    'https://fonts.googleapis.com/css?family=Archivo', 'https://fonts.gstatic.com.evil.example/x', 'ws://127.0.0.1:1/']) assert.equal(B.netVerdict(u, { doc: frag }), 'refused', u);
  // the frame's document or the page's: the offline rule holds if either is the offline file
  assert.equal(B.netVerdict(CDN_URLS[0], { doc: [frag, off] }), 'refused');
  assert.equal(B.netVerdict(CDN_URLS[0], { doc: [frag, 'about:blank'] }), 'allowed');
  for (const [u, want] of [['file:///x/zed-atlas-offline.html', true], ['file:///x/zed-atlas-offline-altered-app.html', true], ['http://h/d/zed-atlas-offline.html?x#y', true],
    ['file:///x/preview.html', false], ['file:///x/framed.html', false], ['about:blank', false], ['', false]]) assert.equal(B.isOfflineDoc(u), want, u);
  // tools/smoke.mjs --url http://host/preview.html: a page of the fragment may also reach its own origin (its document,
  // first loaded from about:blank, then anything from that host); the offline file served there reaches nothing but a
  // reload of its own document; another origin stays refused
  const o = 'http://127.0.0.1:8765';
  assert.equal(B.netVerdict(o + '/preview.html', { doc: 'about:blank', origin: o, navigation: true }), 'own-origin');
  assert.equal(B.netVerdict(o + '/favicon.ico', { doc: o + '/preview.html', origin: o }), 'own-origin');
  assert.equal(B.netVerdict('http://127.0.0.1:9999/x', { doc: o + '/preview.html', origin: o }), 'refused');
  assert.equal(B.netVerdict('https://127.0.0.1:8765/x', { doc: o + '/preview.html', origin: o }), 'refused', 'another scheme is another origin');
  assert.equal(B.netVerdict(o + '/x.json', { doc: o + '/zed-atlas-offline.html', origin: o }), 'refused');
  assert.equal(B.netVerdict(o + '/zed-atlas-offline.html', { doc: o + '/zed-atlas-offline.html', origin: o, navigation: true }), 'own-origin', 'a reload of the offline document itself');
  assert.equal(B.netVerdict(o + '/other.html', { doc: o + '/zed-atlas-offline.html', origin: o, navigation: true }), 'refused');
  assert.equal(B.netVerdict(o + '/preview.html', { doc: 'about:blank' }), 'refused', 'no origin given (a file: --url): an http request is refused');
});

// A stand-in for puppeteer's browser: enough for openSession, recording what each request handler did.
function standInBrowser() {
  const pages = [];
  const browser = {
    async createBrowserContext() {
      return {
        async newPage() {
          const handlers = {}, calls = [], exposed = {};
          const page = {
            calls, exposed, url: () => page._url || 'about:blank', _intercept: false,
            on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); return page; },
            fire(ev, arg) { for (const fn of handlers[ev] || []) fn(arg); },
            async setRequestInterception(v) { page._intercept = v; calls.push(['intercept', v]); },
            async exposeFunction(name, fn) { exposed[name] = fn; calls.push(['expose', name]); },
            async evaluateOnNewDocument(fn, ...a) { calls.push(['newdoc', String(fn) + ' ' + JSON.stringify(a)]); }, async setViewport() {}, async emulateMediaFeatures() {},
            async goto(u) { calls.push(['goto', u]); page.emit(u, u, true); page._url = u; },
            async waitForFunction() { return true; },
            frames: () => [], mainFrame: () => ({}),
            // a request of the page: its URL, its frame's document and whether it is a navigation
            emit(u, doc = page.url(), nav = false) {
              const r = {
                url: () => u, frame: () => ({ url: () => doc }), isNavigationRequest: () => nav,
                continue: () => { calls.push(['continue', u]); return Promise.resolve(); },
                abort: () => { calls.push(['abort', u]); return Promise.resolve(); },
              };
              for (const fn of handlers.request || []) fn(r);
            },
          };
          pages.push(page);
          return page;
        },
        async close() {},
      };
    },
  };
  return { browser, pages };
}

test('U12-2 on every page of U12-1\'s runs: tools/en-identity.mjs\'s sessions intercept their requests, continue the allowed ones and abort and count the rest', async () => {
  const EI = await import('../tools/en-identity.mjs');
  assert.equal(typeof EI.netLine, 'function', 'tools/en-identity.mjs exports netLine');
  assert.equal(typeof EI.parseNetLine, 'function', 'tools/en-identity.mjs exports parseNetLine');
  const before = { ...EI.NET, refused: EI.NET.refused.length };
  const { browser, pages } = standInBrowser();
  const dir = await tempDir('ei-net');
  try {
    const off = path.join(dir, 'zed-atlas-offline.html'), frag = path.join(dir, 'preview.html');
    const so = await EI.openSession(browser, { pageFile: off, framed: false, width: 1440 });
    const sf = await EI.openSession(browser, { pageFile: frag, framed: false, width: 1440 });
    const [po, pf] = pages;
    for (const p of [po, pf]) {
      assert.deepEqual(p.calls[0], ['intercept', true], 'interception is on before the page loads');
      assert.ok(p.calls.findIndex((c) => c[0] === 'goto') > 0);
    }
    for (const p of [po, pf]) for (const u of [...CDN_URLS, FONT_URL, 'https://example.invalid/x', 'data:text/plain,x']) p.emit(u);
    const did = (p, verb) => p.calls.filter((c) => c[0] === verb).map((c) => c[1]);
    assert.deepEqual(did(po, 'abort'), [...CDN_URLS, FONT_URL, 'https://example.invalid/x'], 'the offline file: every http(s) request aborted');
    assert.deepEqual(did(po, 'continue'), [pathToFileURLHref(off), 'data:text/plain,x']);
    assert.deepEqual(did(pf, 'abort'), ['https://example.invalid/x'], 'the fragment: only what is outside the allow-list');
    assert.deepEqual(did(pf, 'continue'), [pathToFileURLHref(frag), ...CDN_URLS, FONT_URL, 'data:text/plain,x']);
    assert.equal(so.log.refused.length, 4);
    assert.equal(sf.log.refused.length, 1);
    assert.equal(EI.NET.pages - before.pages, 2, 'both pages counted');
    assert.equal(EI.NET.refused.length - before.refused, 5, 'every refused request counted for the run');
    assert.ok(EI.NET.refused.slice(before.refused).every((x) => /example\.invalid|cdnjs|jsdelivr|fonts\.googleapis/.test(x)));
    await so.close();
    await sf.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  // The run's line, which tools/smoke.mjs reads (U12-1 fails on any refused request, or when the line is missing).
  const line = EI.netLine('c');
  assert.match(line, /^en-identity run \(c\): request interception on \d+ pages?: \d+ requests?, \d+ to the CDNs and Google Fonts, \d+ refused$/);
  assert.deepEqual(EI.parseNetLine(`x\n${line}\ny`), { run: 'c', pages: EI.NET.pages, requests: EI.NET.requests, external: EI.NET.external, refused: EI.NET.refused.length });
  assert.equal(EI.parseNetLine('en-identity run (c): 0 differences outside the allow-list, 0 allowed'), null);
});

// Review round 2: a load that the offline file's CSP blocks never reaches request interception, so U12-1 also fails on
// every CSP violation, and on every console or page error that baseline's same session log does not hold.
test('U12-1 fails on CSP violations and page errors: every session reports its CSP violations, and compare mode makes each one, and each console or page error the baseline\'s log does not hold, a difference', async () => {
  const EI = await import('../tools/en-identity.mjs');
  for (const f of ['logEntry', 'logDiffs', 'logLine', 'parseLogLine']) assert.equal(typeof EI[f], 'function', `tools/en-identity.mjs exports ${f}`);
  assert.equal(typeof EI.CSP_BINDING, 'string');
  const { browser, pages } = standInBrowser();
  const dir = await tempDir('ei-csp');
  try {
    const s = await EI.openSession(browser, { pageFile: path.join(dir, 'zed-atlas-offline.html'), framed: false, width: 1440 });
    const p = pages[0], at = (pred) => p.calls.findIndex(pred), go = at((c) => c[0] === 'goto');
    assert.ok(at((c) => c[0] === 'expose' && c[1] === EI.CSP_BINDING) >= 0 && at((c) => c[0] === 'expose') < go, 'the report binding is exposed before the page loads');
    assert.ok(at((c) => c[0] === 'newdoc' && /securitypolicyviolation/.test(c[1]) && c[1].includes(EI.CSP_BINDING)) >= 0 &&
      at((c) => c[0] === 'newdoc' && /securitypolicyviolation/.test(c[1])) < go, 'a securitypolicyviolation listener is installed in every document before the page loads');
    await p.exposed[EI.CSP_BINDING]('img-src https://example.invalid/x.png');
    p.fire('console', { type: () => 'error', text: () => "Loading the image 'https://example.invalid/x.png' violates the following Content Security Policy directive: \"img-src data:\"." });
    p.fire('console', { type: () => 'log', text: () => 'not an error' });
    p.fire('pageerror', new Error('boom'));
    const e = EI.logEntry(s.log);
    assert.deepEqual(e.csp, ['img-src https://example.invalid/x.png'], 'the violation is in the session\'s stored log');
    assert.deepEqual([e.errors.length, e.errorCount, e.cspCount], [2, 2, 1]);
    assert.ok(/^console\.error: Loading the image/.test(e.errors[0]) && e.errors[1] === 'pageerror: boom');
    await s.close();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  // compare: the G0 fixture's form of a log has no csp field; the halt cover's session holds two deliberate errors
  const HALT = ['console.error: Zed Atlas: the official figures failed, so fog of war is off for this run. JSHandle@error', 'console.error: Zed Atlas: the exercise cannot continue. JSHandle@error'];
  const base = { errors: HALT, requests: [], refused: [] }, clean = { errors: [], requests: [], refused: [] };
  assert.deepEqual(EI.logDiffs(base, { errors: HALT, csp: [] }), [], "the halt cover's deliberate errors, as at G0, are no difference");
  assert.deepEqual(EI.logDiffs(base, { errors: [HALT[1]], csp: [] }), [], 'fewer errors than the baseline is no difference');
  assert.deepEqual(EI.logDiffs(base, { errors: [...HALT, HALT[0]], csp: [] }), [`console or page error not in the baseline: ${HALT[0]}`], 'each error is counted, not only matched');
  const d = EI.logDiffs(clean, { errors: ['pageerror: boom', 'console.error: Loading the image x violates the following Content Security Policy directive'], csp: ['img-src https://example.invalid/x.png'] });
  assert.deepEqual(d, ['CSP violation: img-src https://example.invalid/x.png', 'console or page error not in the baseline: pageerror: boom',
    'console or page error not in the baseline: console.error: Loading the image x violates the following Content Security Policy directive']);
  assert.deepEqual(EI.logDiffs(base, { errors: HALT, csp: ['script-src-elem inline'] }), ['CSP violation: script-src-elem inline'], 'a CSP violation is never in a baseline');
  assert.deepEqual(EI.logDiffs(null, { errors: ['pageerror: x'], csp: [] }), ['console or page error not in the baseline: pageerror: x'], 'no baseline log (the pseudo-locale sessions): every error is a difference');
  assert.equal(EI.logDiffs(clean, { errors: ['pageerror: a'], errorCount: 3, csp: ['c'], cspCount: 4 }).length, 7, 'the ones past the stored list are counted too');
  assert.deepEqual(EI.logDiffs(clean, EI.logEntry({ errors: [], requests: [], refused: [], csp: [] })), []);
  // the run's line, which tools/smoke.mjs reads (U12-1 fails without it, or when either count is above zero)
  const line = EI.logLine('c', { csp: 1, errors: 2 });
  assert.equal(line, 'en-identity run (c): 1 CSP violation and 2 console or page errors not in the baseline');
  assert.deepEqual(EI.parseLogLine(`x\n${line}\ny`), { run: 'c', csp: 1, errors: 2 });
  assert.deepEqual(EI.parseLogLine(EI.logLine('a', { csp: 0, errors: 1 })), { run: 'a', csp: 0, errors: 1 });
  assert.equal(EI.parseLogLine(EI.netLine('c')), null);
});
import { pathToFileURL } from 'node:url';
const pathToFileURLHref = (p) => pathToFileURL(p).href;
