// Build tests (SPEC §7, Builder B): run build() into a temp dir and check the artifact fragment.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, copyFile, rm, stat } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { build, CDN_SCRIPTS, PREVIEW_HEAD, PREVIEW_TAIL, MAX_BYTES, TITLE } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONT_URL =
  'https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap';
const LS = String.fromCharCode(0x2028);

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
    // 2 CDN scripts + ZDATA + SIM + APP, and not one more closing tag.
    assert.equal((html.match(/<\/script/gi) || []).length, CDN_SCRIPTS.length + 3);
    const bodies = inlineScripts(html);
    assert.equal(bodies.length, 3);
    for (const body of bodies) {
      assert.doesNotMatch(body, /<\/script/i);
      assert.doesNotMatch(body, /<!--/);
      assert.doesNotThrow(() => new vm.Script(body), 'inlined script compiles (not truncated)');
    }
    // ZDATA and sim.js evaluate to the real objects.
    const ctx = vm.createContext({});
    ctx.window = ctx; ctx.self = ctx;
    vm.runInContext(bodies[0], ctx);
    assert.equal(ctx.ZDATA.countries.length, 177);
    assert.ok(Array.isArray(ctx.ZDATA.airports) && ctx.ZDATA.airports.length > 300);
    vm.runInContext(bodies[1], ctx);
    assert.equal(typeof ctx.ZSim, 'object');
    assert.equal(ctx.ZSim.VERSION, '2');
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

  await t.test('order: styles, skeleton, CDN scripts, ZDATA, SIM, APP', () => {
    const iStyle = html.indexOf('<style>');
    const iSkip = html.indexOf('class="skip-link"');
    const iLive = html.indexOf('id="live"');
    const iD3 = html.indexOf(CDN_SCRIPTS[0]);
    const iTopo = html.indexOf(CDN_SCRIPTS[1]);
    const [iZ, iS, iA] = [...html.matchAll(/<script>/g)].map((m) => m.index);
    assert.ok(iStyle < iSkip && iSkip < iLive && iLive < iD3 && iD3 < iTopo && iTopo < iZ && iZ < iS && iS < iA);
    assert.ok(html.slice(iZ, iZ + 30).startsWith('<script>window.ZDATA='));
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
      // Realism package 2 (SPEC §10.9): survivors in hiding and the behaviour meters in the country panel.
      'cp-hidden', 'cp-hidden-row', 'cp-behaviour',
    ];
    for (const id of ids) {
      assert.equal(markup.split(`id="${id}"`).length - 1, 1, `#${id} exactly once`);
    }
    for (const region of ['world', 'n-america', 's-america', 'europe', 'africa', 'asia', 'oceania']) {
      assert.ok(markup.includes(`data-region="${region}"`), region);
    }
    for (const s of ['1', '2', '3']) assert.ok(markup.includes(`data-speed="${s}"`));
    assert.match(markup, /<div id="demo-banner" hidden>/);
    assert.match(markup, /<section id="endcard" class="panel" hidden/);
    assert.match(markup, /<section id="country" class="panel" hidden/);
    assert.match(markup, /<div id="setup" class="drawer"[^>]*hidden>/);
    assert.match(markup, /<div id="help" class="popover"[^>]*hidden>/);
    assert.match(markup, /<div id="cp-hidden-row" hidden><dt>In hiding<\/dt><dd id="cp-hidden"><\/dd><\/div>/);
    assert.match(markup, /<div id="cp-bars"><\/div><div id="cp-behaviour" hidden><\/div>/);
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
async function fixtureRoot(t, { template, sim, app } = {}) {
  const dir = await tempDir('fx');
  t.after(() => rm(dir, { recursive: true, force: true }));
  await mkdir(path.join(dir, 'src'), { recursive: true });
  await copyFile(path.join(ROOT, 'src', 'styles.css'), path.join(dir, 'src', 'styles.css'));
  const tpl = template ?? (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'));
  await writeFile(path.join(dir, 'src', 'index.html'), tpl);
  await writeFile(path.join(dir, 'src', 'sim.js'), sim ?? 'self.ZSim={VERSION:"1"};');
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
const HOSTILE_APP = [
  "window.APP_D = \"$& $' $` $$\";", // String.replace patterns must not be expanded
  "window.APP_S = '</SCRIPT >';",
  "window.APP_P = '<!--@APP--> <!--@ZDATA-->';",
].join('\n');

test('escaping: hostile script and data contents round-trip exactly', async (t) => {
  const root = await fixtureRoot(t, { sim: HOSTILE_SIM, app: HOSTILE_APP });
  const zdata = { countries: [{ name: '</script><script>x()</script>' }], note: '<!-- <script>', ls: 'a' + LS + 'b' };
  const outFile = path.join(root, 'dist', 'index.html');
  await build({ root, outFile, zdata, quiet: true });
  const html = await readFile(outFile, 'utf8');

  assert.equal((html.match(/<\/script/gi) || []).length, CDN_SCRIPTS.length + 3);
  const bodies = inlineScripts(html);
  assert.equal(bodies.length, 3);
  assert.ok(!html.includes(LS), 'U+2028 escaped');

  const ctx = vm.createContext({});
  ctx.window = ctx; ctx.self = ctx;
  for (const b of bodies) vm.runInContext(b, ctx);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.ZDATA)), zdata);
  assert.equal(ctx.SIM_S, '</script><script>self.PWNED=1</script>');
  assert.equal(ctx.PWNED, undefined);
  assert.equal(ctx.SIM_C, '<!--<script>');
  assert.equal(ctx.SIM_T, '</b> 2');
  assert.equal(ctx.SIM_R, true);
  assert.equal(ctx.APP_D, "$& $' $` $$");
  assert.equal(ctx.APP_S, '</SCRIPT >');
  assert.equal(ctx.APP_P, '<!--@APP--> <!--@ZDATA-->');
});

test('failure: a missing placeholder fails the build', async (t) => {
  const tpl = (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8')).replace('<!--@APP-->', '');
  const root = await fixtureRoot(t, { template: tpl });
  await assert.rejects(build({ root, zdata: {}, quiet: true }), /<!--@APP-->/);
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
