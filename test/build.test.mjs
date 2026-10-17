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

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap';
const LS = String.fromCharCode(0x2028);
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
    assert.deepEqual([...PLACEHOLDERS], ['STYLES', 'ZDATA', 'REALISM', 'SIM', 'OFFICIAL', 'TERMS', 'EXERCISE', 'APP']);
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
    assert.match(markup, /<button id="btn-guide" aria-expanded="false" aria-controls="guide" aria-label="How it works"/);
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
    for (const w of ['SARS 2003', "WHO's table of probable cases", 'Our World in Data', 'CC BY-NC-SA 3.0 IGO', 'How the simulation works',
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
