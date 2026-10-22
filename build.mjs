#!/usr/bin/env node
// Zed Atlas build (SPEC §4.2 + artifact overrides).
//
//   node build.mjs            -> dist/index.html   (artifact FRAGMENT, no doctype/html/head/body)
//                                dist/preview.html (host skeleton + fragment, standards mode)
//                                dist/zed-atlas-offline.html, .cdx.json, .headers.txt and dist/SHA256SUMS (package 12)
//
// Package 12 (plan §2.4, §3): one template, two outputs, each a configuration (OUTPUTS). <!--@FONTS--> and <!--@VENDOR-->
// become the fragment's Google Fonts lines and CDN tags as before, or, in the offline file (a complete document that
// makes no request: K6's Content-Security-Policy, ZBOOT, English static notices), nothing and two inline vendored
// scripts, with the fonts as data: @font-face rules in its head and the licence texts in a closing comment. vendor/ is
// checked against vendor/manifest.json before assembling (tools/vendor-verify.mjs); the SBOM comes from tools/sbom.mjs.
// ZDATA's builtAt is fixed (K21: SOURCE_DATE_EPOCH or ZDATA_BUILT_AT), so two builds give the same bytes.
//
// build({root, outFile}) is exported for test/build.test.mjs; the file only runs
// the build itself when invoked directly.
//
// Realism package 3 (SPEC §5.8): <!--@REALISM--> (after <!--@ZDATA-->) becomes
// window.ZREALISM, the harness scores the "How it works" page shows: the rows of
// ZREALISM_ROWS from REALISM_FILE, with the engine and ZDATA hashes they were
// measured on. `stale` is true when src/sim.js or the ZDATA no longer match them.
// Package 4 (SPEC §5.8, SPEC-HISTORY §12.15): the scores come from tools/realism-v6.json and add the region rows; the
// holdout detail row carries the United States' medians (`usa`), which the guide's text quotes.
// Package 5 (SPEC §4.2): a row's near-limit flag travels as `near: {warn, text}` only (never its checks), so the
// guide can show "Near limit" beside a passing row; null when the harness gave none, absent from older scores files.
// Package 6 (fog of war): <!--@OFFICIAL--> (between the engine and the app) inlines src/official.js, the observer
// (window.ZOfficial). It is not the engine: the scores stay fresh on src/sim.js and the ZDATA alone.
// Package 11 (pathogen mode, SPEC §4.2): <!--@TERMS--> (after OFFICIAL, before EXERCISE) inlines src/terms.js, the page's
// keyed per-mode strings (window.ZTerms). Like src/exercise.js the file is optional: without it the TERMS script holds a
// comment, the page keeps its 7 inline scripts, and pathogen mode is not offered. The scores come from
// tools/realism-v9.json (package 11's frozen engine); ZREALISM_ROWS names no pathogen row, so the guide shows no pathogen
// score (decision J29): pathogen mode's results are in the README.

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const MAX_BYTES = 2 * 1024 * 1024;
// Package 12 (plan §2.4, K16): the offline file's hard limit (its package bound, 2,200,000 bytes, is an acceptance check).
export const OFFLINE_MAX_BYTES = 3 * 1024 * 1024;
export const TITLE = '<title>Zed Atlas</title>';
// Package 12: FONTS (the fragment's Google Fonts lines, or nothing in the offline file, whose fonts go in its head) and
// VENDOR (the fragment's two CDN tags, or the offline file's two inline vendored scripts).
export const PLACEHOLDERS = Object.freeze(['FONTS', 'STYLES', 'VENDOR', 'ZDATA', 'REALISM', 'SIM', 'OFFICIAL', 'TERMS', 'EXERCISE', 'APP']);
// Inline <script> elements in the output: ZDATA, REALISM, SIM, OFFICIAL, TERMS (package 11: src/terms.js), EXERCISE
// (package 10: src/exercise.js), APP. The offline file adds ZBOOT and the two vendored scripts (10 in all, none external).
export const INLINE_SCRIPTS = 7;

// The realism scores the guide shows (SPEC §5.8): only scores, never reference dates.
export const REALISM_FILE = 'tools/realism-v9.json';
export const REALISM_MAX_BYTES = 16 * 1024;
export const ZREALISM_ROWS = Object.freeze([
  'covid.rho', 'covid.full', 'covid.baseDist', 'covid.basePax',
  'h1n1.rho', 'h1n1.full', 'h1n1.baseDist', 'h1n1.basePax',
  'heldout.sarsMap', 'heldout.sarsFull', 'heldout.sarsHK', 'heldout.mpoxMap', 'heldout.mpoxFull', 'heldout.mpoxNGA',
  'climate.maeAll', 'borders.korPrk', 'borders.indChn', 'borders.usLand', 'flights.bitten1000',
  'tail.brazil', 'tail.world',
  'personalities.shambler', 'personalities.sprinter', 'personalities.lurker', 'personalities.revenant',
  'demo.end',
  // Package 4 (SPEC-HISTORY §12.15): the region rows and the Odds panel's budget.
  'regions.timingOff', 'regions.timingOn', 'regions.timingStepOff', 'regions.timingStepOn',
  'regions.holdout', 'regions.holdoutDetail', 'regions.data', 'perf.futures',
  // The package-4 final review: outbreaks from the biggest split countries, with regions and as one crowd (report).
  'regions.origins',
]);
// Row fields copied besides the scores, when present: per-row extras the guide reads (numbers only, no arrays, except
// leftOut). usa: {on, off} medians of the United States' last stand (regions.holdoutDetail); ge15 / ge120: counts behind
// a median; never, allOverrun {median, n}, leftOut [iso3]: the holdout's runs whose last region is never overrun (day
// 730), its median over the runs in which every region is overrun, and the countries with no measured run.
// preRegistered {target, met, carriesTarget}: the slope rows' pre-registered target under decision D1 (SPEC Appendix A1).
// The fragment's VENDOR expansion. Package 12 (K7): the orchestrator resolved K7 by its fallback (no probe page was
// published to check SRI inside the viewer), so these tags stay exactly as they were, with no integrity attribute.
export const CDN_SCRIPTS = Object.freeze([
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>',
]);
// The fragment's FONTS expansion (package 12): the three Google Fonts lines, byte for byte as before (K1 (a)).
export const FONT_LINKS = Object.freeze([
  '<link rel="preconnect" href="https://fonts.googleapis.com">',
  '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
  '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap">',
]);

// The artifact host wraps the fragment in this skeleton; preview.html reproduces it locally. Package 12: its host reset
// (HOST_RESET) also opens the offline file's head (plan §3.2).
export const HOST_RESET = ':root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,-apple-system,sans-serif;background:#fafafa}img{max-width:100%}[hidden]{display:none!important}';
export const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">';
export const PREVIEW_HEAD =
  '<!doctype html><html lang="en"><head><meta charset="utf-8">' + VIEWPORT + '<style>' + HOST_RESET + '</style></head><body>';
export const PREVIEW_TAIL = '</body></html>';

// ---- package 12: the two outputs (plan §2.4, the judge's correction 3) -------------------------------------------------
// One template, two outputs, each a configuration. The fragment is the artifact page as before; the offline file is one
// complete standalone document with every library and font inline, a Content-Security-Policy (K6) and its own storage
// prefix (K5, read by the page through window.ZBOOT).
export const OUTPUTS = Object.freeze({
  fragment: Object.freeze({ vendor: 'cdn', fonts: 'link', doc: false, csp: false, prefix: null }),
  offline: Object.freeze({ vendor: 'inline', fonts: 'inline', doc: true, csp: true, prefix: 'zed-offline-12.' }),
});
// What a page of each output may reach (U12-2; plan section 1.3 O-net, §8 "request interception on every page of every run"),
// derived from the configurations above: a page of the fragment the two CDN scripts of CDN_SCRIPTS and Google Fonts
// (FONT_LINKS's css2 stylesheet and the font files it names on fonts.gstatic.com); the offline file nothing. file:, data:,
// blob: and about: are local. tools/smoke.mjs's request interception and tools/en-identity.mjs's sessions (U12-1's runs)
// both decide by netVerdict (review round 1: one rule, so neither can drift from the other).
export const NET_ALLOW = Object.freeze({
  fragment: Object.freeze([...CDN_SCRIPTS.map((t) => /\ssrc="([^"]+)"/.exec(t)[1]), /^https:\/\/fonts\.googleapis\.com\/css2\?/, /^https:\/\/fonts\.gstatic\.com\//]),
  offline: Object.freeze([]),
});
/** Whether a document's URL is the offline file (zed-atlas-offline.html, or a copy named zed-atlas-offline-<x>.html). */
export const isOfflineDoc = (u) => /(?:^|\/)zed-atlas-offline[^/?#]*\.html(?:[?#]|$)/.test(String(u || ''));
/**
 * The verdict on one request: 'local' (file:, data:, blob:, about:), 'allowed' (the fragment's allow-list), 'own-origin' or
 * 'refused'. A page under test served over http(s) (tools/smoke.mjs --url http://host/preview.html) passes its origin: a
 * page of the fragment may then also reach that origin (its own document first, from about:blank); the offline file
 * served there reaches nothing but a navigation to its own document (a reload).
 * @param {string} url
 * @param {{doc?: string|string[], origin?: string|null, navigation?: boolean}} [o]  doc: the requesting document(s), the
 *   frame's and the page's (the offline rule holds if any of them is the offline file); origin: the page under test's
 *   http(s) origin; navigation: the request is a navigation
 */
export function netVerdict(url, { doc = [], origin = null, navigation = false } = {}) {
  const u = String(url);
  if (/^(?:file|data|blob|about):/i.test(u)) return 'local';
  const offline = [].concat(doc).some(isOfflineDoc);
  if (NET_ALLOW[offline ? 'offline' : 'fragment'].some((a) => (typeof a === 'string' ? u === a : a.test(u)))) return 'allowed';
  if (origin && /^https?:\/\//i.test(u)) {
    let same = false;
    try { same = new URL(u).origin === new URL(origin).origin; } catch (e) { same = false; }
    if (same && (!offline || (navigation && isOfflineDoc(u)))) return 'own-origin';
  }
  return 'refused';
}
// The offline set's file names, written next to the fragment (dist/ for the real build).
export const OFFLINE_FILES = Object.freeze({
  html: 'zed-atlas-offline.html', sbom: 'zed-atlas-offline.cdx.json', headers: 'zed-atlas-offline.headers.txt', sums: 'SHA256SUMS',
});
// K21: ZDATA's builtAt is fixed, so two builds give the same bytes: SOURCE_DATE_EPOCH (whole seconds; the
// reproducible-builds convention) when set, else this constant, the plan commit's date (0f3627e, committed
// 2026-10-20T03:01:36+03:00), changed only deliberately by a later package. tools/zdata.mjs is unchanged; the key keeps
// its place in ZDATA, and zdataHash ignores it.
export const ZDATA_BUILT_AT = '2026-10-20T00:01:36.000Z';
export function builtAtFrom(env = process.env) {
  const e = env.SOURCE_DATE_EPOCH;
  if (e == null || String(e).trim() === '') return ZDATA_BUILT_AT;
  if (!/^\d+$/.test(String(e).trim())) throw new Error(`SOURCE_DATE_EPOCH must be whole seconds since 1970-01-01 (got ${JSON.stringify(e)})`);
  return new Date(Number(String(e).trim()) * 1000).toISOString();
}
// The offline file's static notices (plan §3.7), in English, readable when no script runs.
export const NOTICES = Object.freeze({
  legacy: 'This page needs Microsoft Edge or Google Chrome, version 111 or later.',
  noscript: 'Zed Atlas needs JavaScript. If your organisation blocks scripts in local files, ask IT to allow this file, or to serve it from an intranet web server (see the instructions distributed with this file).',
  damaged: "This file is incomplete or damaged, or its scripts were blocked. Download it again and compare its SHA-256 with the one published with it; if it matches, ask IT to allow this file's scripts (see the instructions distributed with this file).",
});
// Their rules, in the head right after the host reset. #z-legacy shows unless the browser has color-mix() and :has()
// (Chromium 111, K13; Internet Explorer ignores @supports and keeps it). #z-damaged shows unless ZBOOT ran (it adds the
// class zboot to <html> first), or when ZBOOT finds the file incomplete at load (class zdamaged); with JavaScript off the
// head's <noscript> style hides it, so only the <noscript> notice shows. No animation is used (the reduced-motion block
// turns animations off).
// Package 12, step 4 (builder A, the notices' presentation): the text keeps a readable line length on a wide screen (the
// padding falls back to 16 px where max() is unknown); and while #z-damaged or the <noscript> notice is the page's message
// (ZBOOT never ran, or found the file cut short), the page's own parts, which cannot work without their scripts, are not
// shown, so the notice is all a reader meets (WCAG 1.3.2, 2.4.3: no dead controls before or after it). An old browser
// that keeps #z-legacy still shows the page (ZBOOT runs there).
export const NOTICE_CSS =
  '.z-notice{margin:0;padding:12px 16px;padding:12px max(16px,calc(50% - 36em));font:15px/1.45 system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:#111;background:#fff4d6;border-bottom:2px solid #7a4f00}' +
  '@supports (color: color-mix(in srgb, red 50%, blue)) and selector(:has(a)){#z-legacy{display:none}}' +
  '#z-damaged{display:none}html:not(.zboot) #z-damaged{display:block}html.zdamaged #z-damaged{display:block}' +
  'html:not(.zboot) body>:not(.z-notice):not(noscript),html.zdamaged body>:not(.z-notice):not(noscript){display:none!important}';
export const NOSCRIPT_HEAD = '<noscript><style>#z-damaged{display:none!important}</style></noscript>';
// ZBOOT (offline only; the first script; ES5, as Internet Explorer mode runs it): marks the page as booting (hiding
// #z-damaged), tells the page which output it is (window.ZBOOT: out, ver, prefix), and at load flags the file as damaged
// when the page's last script did not finish. The page's end marker is window.ZEND (the last statement of src/app.js,
// added in step 3 by builder O, N-3); until then window.ZedDebug, which src/app.js's init sets before load, stands for it.
// An old browser that shows #z-legacy gets no damaged flag (the legacy notice says enough).
// (Final review, MUST and SHOULD: the end marker alone missed a blocked script that the app does not need to boot: one
// altered byte in the observer, the keyed strings, the exercise module or the guide's scores left the page running without
// that part and with no notice. So at load ZBOOT also checks the global each later script defines (`need`, from what the
// build inlined: the vendored libraries, ZDATA, the scores, the engine, the observer, the strings and the exercise module),
// and any one still undefined flags the file. A copy cut inside its head, before the notices, has no #z-damaged: ZBOOT then
// adds it, with the notice's text, as the body's first element, and it restores that text when the cut fell inside it.)
// Each vendored page script's global, by package (vendor/manifest.json's role "page"); an unknown package fails the build.
export const VENDOR_GLOBALS = Object.freeze({ d3: 'd3', 'topojson-client': 'topojson' });
export function zbootScript(prefix, need = []) {
  const ver = (/^zed-offline-(\d+)\.$/.exec(prefix) || [])[1];
  if (!ver) throw new Error(`the offline storage prefix ${JSON.stringify(prefix)} is not zed-offline-<version>.`);
  if (!Array.isArray(need) || need.some((g) => !/^[A-Za-z_$][\w$]*$/.test(String(g)))) throw new Error('ZBOOT\'s globals must be plain names');
  return '(function(){var d=document,h=d.documentElement;h.className=h.className?h.className+" zboot":"zboot";' +
    'window.ZBOOT=' + JSON.stringify({ out: 'offline', ver, prefix }) + ';' +
    'var n=' + JSON.stringify(need) + ',t=' + JSON.stringify(NOTICES.damaged) + ';' +
    'function end(){var k,m=!(window.ZEND||window.ZedDebug);for(k=0;k<n.length;k++)if(typeof window[n[k]]==="undefined")m=true;' +
    'if(!m)return;var l=d.getElementById("z-legacy");' +
    'if(l&&window.getComputedStyle&&window.getComputedStyle(l,null).display!=="none")return;h.className+=" zdamaged";' +
    'var z=d.getElementById("z-damaged"),b=d.body||h;if(!z){z=d.createElement("div");z.id="z-damaged";z.className="z-notice";' +
    'z.setAttribute("role","alert");b.insertBefore(z,b.firstChild);}if(z.textContent!==t)z.textContent=t;}' +
    'if(window.addEventListener)window.addEventListener("load",end,false);})();';
}
// The Content-Security-Policy (K6 (a)): one sha256 per inline script, in document order. The headers file adds
// frame-ancestors, which a meta policy cannot carry.
export function cspFor(scriptHashes) {
  return "default-src 'none'; script-src " + scriptHashes.map((x) => `'sha256-${x}'`).join(' ') +
    "; style-src 'unsafe-inline'; font-src data:; img-src data: blob:; base-uri 'none'; form-action 'none'";
}
export const cspHash = (text) => createHash('sha256').update(text, 'utf8').digest('base64');

export function wrapPreview(fragment) {
  return PREVIEW_HEAD + fragment + PREVIEW_TAIL;
}

// Inlined JavaScript: `</` can never close the <script> element, and `<!--` can never
// start the "script data escaped" state. Both rewrites are no-ops in JS strings,
// templates and comments (`\/` === `/`, `\!` === `!`).
export function escapeScript(src) {
  return String(src).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
}
// Package 12 (plan §2.4): how many rewrites escapeScript makes in a text (the manifest's `escapeRewrites` for a vendored
// script; with zero, the inlined script equals the published file byte for byte).
export function countEscapes(src) {
  const s = String(src);
  return (s.match(/<\//g) || []).length + (s.match(/<!--/g) || []).length;
}

// Inlined JSON: `<\/` is a valid JSON escape; `<!--` becomes `<\u0021--`;
// U+2028/U+2029 are escaped for older parsers.
const LS = new RegExp(String.fromCharCode(0x2028), 'g');
const PS = new RegExp(String.fromCharCode(0x2029), 'g');
export function serializeData(obj) {
  return JSON.stringify(obj)
    .replace(/<\//g, '<\\/')
    .replace(/<!--/g, '<\\u0021--')
    .replace(LS, '\\u2028')
    .replace(PS, '\\u2029');
}

const FRAGMENT_FORBIDDEN = /<(!doctype|html|head|body)\b/i;

function countOf(haystack, needle) {
  return haystack.split(needle).length - 1;
}

function kb(n) {
  return (n / 1024).toFixed(1).padStart(7) + ' KB';
}

async function loadZData(root, quiet) {
  const { buildZData } = await import('./tools/zdata.mjs');
  if (typeof buildZData !== 'function') throw new Error('tools/zdata.mjs does not export buildZData');
  return buildZData({ root, quiet });
}

export const sha256 = (buf) => createHash('sha256').update(buf).digest('hex');

// The ZDATA hash the harness records (tools/zdata.mjs zdataHash: sha256 of the JSON without builtAt).
async function hashZData(zdata) {
  const mod = await import('./tools/zdata.mjs');
  if (typeof mod.zdataHash === 'function') return mod.zdataHash(zdata);
  const { builtAt, ...rest } = zdata || {};
  void builtAt;
  return sha256(JSON.stringify(rest));
}

/**
 * window.ZREALISM (SPEC §5.8), or null when the scores file is missing.
 * @returns {Promise<{value: object|null, warnings: string[]}>}
 */
export async function realismData({ root, zdata, simBytes }) {
  const warnings = [];
  let file;
  try { file = JSON.parse(await readFile(path.join(root, REALISM_FILE), 'utf8')); } catch (e) {
    warnings.push(`${REALISM_FILE} is missing or unreadable: the guide's realism section is left out (window.ZREALISM = null)`);
    return { value: null, warnings };
  }
  const eng = (file && file.engine) || {};
  const simSha256 = sha256(simBytes);
  const zdataSha256 = await hashZData(zdata);
  const stale = !eng.simSha256 || !eng.zdataSha256 || eng.simSha256 !== simSha256 || eng.zdataSha256 !== zdataSha256;
  if (stale) {
    warnings.push(`${REALISM_FILE} was measured on another src/sim.js or ZDATA: the guide marks its scores as stale. ` +
      `Regenerate it (default metrics under tools/heldout-guard.mjs, then the held-out rows once, logged; see SPEC §2.12) into ${REALISM_FILE}.`);
  }
  const byId = new Map((Array.isArray(file.rows) ? file.rows : []).map((r) => [r.id, r]));
  const rows = [];
  for (const id of ZREALISM_ROWS) {
    const r = byId.get(id);
    if (!r) { warnings.push(`${REALISM_FILE} has no row ${id}`); continue; }
    const o = { id: r.id, label: r.label, value: r.value, display: r.display, target: r.target == null ? null : r.target,
      status: r.status == null ? null : r.status, heldOut: !!r.heldOut };
    if (r.rhoDist != null) o.rhoDist = r.rhoDist;
    if (r.rhoPax != null) o.rhoPax = r.rhoPax;
    // the score's 90% interval and n (arrival-order and held-out rows), so the guide formats them like the baselines
    if (Array.isArray(r.ci90) && r.ci90.length === 2) o.ci90 = r.ci90;
    if (typeof r.n === 'number') o.n = r.n;
    if (typeof r.ge15 === 'number') o.ge15 = r.ge15;
    if (typeof r.ge120 === 'number') o.ge120 = r.ge120;
    if (typeof r.never === 'number') o.never = r.never;
    if (r.allOverrun && typeof r.allOverrun === 'object') {
      o.allOverrun = { median: typeof r.allOverrun.median === 'number' ? r.allOverrun.median : null, n: +r.allOverrun.n || 0 };
    }
    // regions.origins: the shares behind the row (per origin and preset, with regions and as one crowd)
    if (r.origins && typeof r.origins === 'object') {
      const cell = (x) => (x && typeof x === 'object' ? { contained: +x.contained || 0, fell: +x.fell || 0 } : null);
      o.origins = Object.fromEntries(Object.entries(r.origins).map(([iso, v]) => [iso, { region: v && v.region != null ? String(v.region) : null,
        presets: Object.fromEntries(Object.entries((v && v.presets) || {}).map(([id, c]) => [id, { regions: cell(c && c.regions), onePool: cell(c && c.onePool) }])) }]));
    }
    // regions.timingOff/On under decision D1 option (a) (SPEC Appendix A1): the pre-registered target of a report row, whether
    // it was met, and whether the row still carries it; the guide says plainly that it failed, with the row's values.
    if (r.preRegistered && typeof r.preRegistered === 'object') {
      const pr = r.preRegistered;
      o.preRegistered = { target: typeof pr.target === 'number' ? pr.target : null, met: typeof pr.met === 'boolean' ? pr.met : null,
        carriesTarget: !!pr.carriesTarget };
    }
    if (r.byCountry && typeof r.byCountry === 'object' && typeof r.never === 'number') {
      o.leftOut = Object.keys(r.byCountry).filter((c) => r.byCountry[c] && !(+r.byCountry[c].n > 0)).sort();
    }
    if (r.usa && typeof r.usa === 'object') {
      const side = (x) => (x && typeof x === 'object' ? { median: typeof x.median === 'number' ? x.median : null, n: +x.n || 0,
        censored: +x.censored || 0, noOverrun: +x.noOverrun || 0 } : null);
      o.usa = { on: side(r.usa.on), off: side(r.usa.off) };
    }
    // Package 5 (SPEC §4.2): the near-limit flag, {warn, text} only. Held-out rows never carry one.
    if (Object.prototype.hasOwnProperty.call(r, 'near') && !o.heldOut) {
      const n = r.near;
      o.near = n && typeof n === 'object' ? { warn: n.warn === true, text: n.text == null ? '' : String(n.text) } : null;
    }
    rows.push(o);
  }
  return {
    value: { version: 1, source: REALISM_FILE, zsimVersion: eng.zsimVersion == null ? null : String(eng.zsimVersion),
      simSha256: eng.simSha256 || null, zdataSha256: eng.zdataSha256 || null, stale, rows },
    warnings,
  };
}

/**
 * Assemble the outputs: the fragment (and preview.html) and, package 12, the offline file with its SBOM, its headers file
 * and SHA256SUMS, all next to outFile.
 * @param {object} o
 * @param {string} [o.root]        project root (reads src/* and, via buildZData, data/*)
 * @param {string} [o.outFile]     fragment path (default <root>/dist/index.html)
 * @param {string} [o.previewFile] wrapped page (default preview.html next to outFile)
 * @param {object} [o.zdata]       pre-built ZDATA (skips buildZData; used by tests)
 * @param {number} [o.maxBytes]    size limit for the fragment (default 2 MB)
 * @param {boolean} [o.quiet]      suppress the size report
 * @param {string[]} [o.outputs]   package 12: 'fragment' (always) and 'offline' (default both; OUTPUTS)
 * @param {number} [o.offlineMaxBytes] package 12: size limit for the offline file (default 3 MiB)
 * @param {string} [o.vendorRoot]  package 12: the checkout whose vendor/ and vendor/manifest.json are inlined (default this
 *                                 build script's own; vendored files are pinned build inputs, like tools/zdata.mjs)
 * @param {string} [o.builtAt]     package 12 (K21): ZDATA's builtAt (default SOURCE_DATE_EPOCH's, else ZDATA_BUILT_AT)
 */
export async function build({
  root = HERE,
  outFile,
  previewFile,
  zdata,
  maxBytes = MAX_BYTES,
  quiet = false,
  outputs = ['fragment', 'offline'],
  offlineMaxBytes = OFFLINE_MAX_BYTES,
  vendorRoot = HERE,
  builtAt,
} = {}) {
  root = path.resolve(root);
  outFile = path.resolve(outFile ?? path.join(root, 'dist', 'index.html'));
  previewFile = path.resolve(previewFile ?? path.join(path.dirname(outFile), 'preview.html'));
  const want = new Set(outputs);
  for (const o of want) if (!OUTPUTS[o]) throw new Error(`unknown output ${JSON.stringify(o)} (known: ${Object.keys(OUTPUTS).join(', ')})`);
  if (!want.has('fragment')) throw new Error('the fragment is always built (the offline file is checked against it)');
  if (builtAt === undefined) builtAt = builtAtFrom();

  // K21: ZDATA's builtAt is set in place (same key order), so two builds give the same bytes; data without the key (test
  // fixtures) is left as it is.
  const raw = zdata ?? (await loadZData(root, quiet));
  const data = raw && typeof raw === 'object' && Object.prototype.hasOwnProperty.call(raw, 'builtAt') ? { ...raw, builtAt } : raw;
  const read = (rel) => readFile(path.join(root, rel), 'utf8');
  // Package 10: the exercise module (src/exercise.js, window.ZExercise) is optional (package 11: so are the keyed strings,
  // src/terms.js). Without it the EXERCISE script is left empty, so the page keeps its inline scripts (7 since package 11)
  // and hides the exercise entry.
  const readOptional = (rel) => read(rel).catch((e) => { if (e && e.code === 'ENOENT') return null; throw e; });
  const [template, css, simBytes, official, terms, exercise, app] = await Promise.all([
    read('src/index.html'),
    read('src/styles.css'),
    readFile(path.join(root, 'src', 'sim.js')),
    read('src/official.js'),
    readOptional('src/terms.js'),
    readOptional('src/exercise.js'),
    read('src/app.js'),
  ]);
  const sim = simBytes.toString('utf8');

  // ---- template checks -------------------------------------------------------
  for (const name of PLACEHOLDERS) {
    const n = countOf(template, `<!--@${name}-->`);
    if (n !== 1) throw new Error(`src/index.html: placeholder <!--@${name}--> must appear exactly once (found ${n})`);
  }
  const unknown = [...template.matchAll(/<!--@([A-Za-z0-9_]*)-->/g)].map((m) => m[1]).filter((n) => !PLACEHOLDERS.includes(n));
  if (unknown.length) throw new Error(`src/index.html: unknown placeholder(s) ${unknown.join(', ')}`);
  if (!template.trimStart().startsWith(TITLE)) throw new Error(`src/index.html must start with ${TITLE}`);
  const tag = template.match(FRAGMENT_FORBIDDEN);
  if (tag) throw new Error(`src/index.html is a fragment and must not contain <${tag[1]}>`);
  // Package 12: FONTS in the head part (only the title before it, STYLES after it), VENDOR after the markup and before the
  // data; the outputs' external references come only from these two expansions.
  const at = (name) => template.indexOf(`<!--@${name}-->`);
  if (!(at('FONTS') < at('STYLES'))) throw new Error('src/index.html: <!--@FONTS--> must come before <!--@STYLES-->');
  const headEnd = at('STYLES') + '<!--@STYLES-->'.length;
  if (template.slice(0, headEnd).replace(TITLE, '').replace('<!--@FONTS-->', '').replace('<!--@STYLES-->', '').trim() !== '') {
    throw new Error('src/index.html: only the title and <!--@FONTS--> may come before <!--@STYLES-->');
  }
  if (!(at('STYLES') < at('VENDOR') && at('VENDOR') < at('ZDATA'))) {
    throw new Error('src/index.html: <!--@VENDOR--> must come after <!--@STYLES--> and before <!--@ZDATA-->');
  }
  if (/\b(?:src|href|srcset)\s*=\s*["']?\s*(?:[a-z][a-z0-9+.-]*:)?\/\//i.test(template)) {
    throw new Error('src/index.html: external references come only from <!--@FONTS--> and <!--@VENDOR-->');
  }
  if (template.indexOf('<!--@REALISM-->') < template.indexOf('<!--@ZDATA-->')) {
    throw new Error('src/index.html: <!--@REALISM--> must come after <!--@ZDATA-->');
  }
  if (!(template.indexOf('<!--@SIM-->') < template.indexOf('<!--@OFFICIAL-->') && template.indexOf('<!--@OFFICIAL-->') < template.indexOf('<!--@APP-->'))) {
    throw new Error('src/index.html: <!--@OFFICIAL--> must come after <!--@SIM--> and before <!--@APP-->');
  }
  if (!(template.indexOf('<!--@OFFICIAL-->') < template.indexOf('<!--@EXERCISE-->') && template.indexOf('<!--@EXERCISE-->') < template.indexOf('<!--@APP-->'))) {
    throw new Error('src/index.html: <!--@EXERCISE--> must come after <!--@OFFICIAL--> and before <!--@APP-->');
  }
  if (!(template.indexOf('<!--@OFFICIAL-->') < template.indexOf('<!--@TERMS-->') && template.indexOf('<!--@TERMS-->') < template.indexOf('<!--@EXERCISE-->'))) {
    throw new Error('src/index.html: <!--@TERMS--> must come after <!--@OFFICIAL--> and before <!--@EXERCISE-->');
  }
  if (/<\/style/i.test(css)) throw new Error('src/styles.css must not contain "</style"');

  // ---- realism scores for the guide (SPEC §5.8) ---------------------------
  const realism = await realismData({ root, zdata: data, simBytes });
  const realismJson = serializeData(realism.value);
  if (Buffer.byteLength(realismJson, 'utf8') > REALISM_MAX_BYTES) {
    throw new Error(`window.ZREALISM is ${(Buffer.byteLength(realismJson, 'utf8') / 1024).toFixed(1)} KB, over the 16 KB limit`);
  }
  if (!quiet) for (const w of realism.warnings) console.warn('build: warning: ' + w);
  if (!quiet && exercise === null) console.warn('build: warning: src/exercise.js is missing: the page is built without exercise mode (window.ZExercise is undefined)');
  if (!quiet && terms === null) console.warn('build: warning: src/terms.js is missing: the page is built without pathogen mode (window.ZTerms is undefined)');

  // ---- assemble (single pass, so inserted code is never re-scanned) -----------
  // Package 10 (plan section 7.2's size rule): the page's own code (src/exercise.js, src/app.js; package 11: src/terms.js) and the stylesheet are inlined
  // without their comments and their lines' indentation (trimScript, trimCss: the same tokens and line breaks); the
  // engine (src/sim.js) and the observer (src/official.js) stay byte for byte as they are.
  const parts = {
    STYLES: '<style>' + trimCss(css) + '</style>',
    ZDATA: '<script>window.ZDATA=' + serializeData(data) + ';</script>',
    REALISM: '<script>window.ZREALISM=' + realismJson + ';</script>',
    SIM: '<script>' + escapeScript(sim) + '</script>',
    OFFICIAL: '<script>' + escapeScript(official) + '</script>',
    TERMS: '<script>' + (terms === null ? '/* no src/terms.js at build time: no pathogen mode */' : escapeScript(trimScript(terms, 'src/terms.js'))) + '</script>',
    EXERCISE: '<script>' + (exercise === null ? '/* no src/exercise.js at build time: no exercise mode */' : escapeScript(trimScript(exercise, 'src/exercise.js'))) + '</script>',
    APP: '<script>' + escapeScript(trimScript(app, 'src/app.js')) + '</script>',
  };
  // Package 12: one expansion per output configuration (FONTS and VENDOR differ; everything else is shared).
  const expand = (text, own) => text.replace(/<!--@(FONTS|STYLES|VENDOR|ZDATA|REALISM|SIM|OFFICIAL|TERMS|EXERCISE|APP)-->/g, (_, name) => (name in own ? own[name] : parts[name]));
  const fragment = expand(template.trimStart(), { FONTS: FONT_LINKS.join('\n'), VENDOR: CDN_SCRIPTS.join('\n') });

  if (/<!--@[A-Za-z0-9_]*-->/.test(fragment.replace(/<script>[\s\S]*?<\/script>/g, ''))) {
    throw new Error('placeholder left in output');
  }
  // Exactly one `</script` per real script element: 2 CDN + ZDATA + REALISM + SIM + OFFICIAL + TERMS + EXERCISE + APP.
  const closes = (fragment.match(/<\/script/gi) || []).length;
  if (closes !== CDN_SCRIPTS.length + INLINE_SCRIPTS) {
    throw new Error(`expected ${CDN_SCRIPTS.length + INLINE_SCRIPTS} </script> tags in output, found ${closes}`);
  }

  const bytes = Buffer.byteLength(fragment, 'utf8');
  if (bytes > maxBytes) {
    throw new Error(`output is ${(bytes / 1048576).toFixed(2)} MB, over the ${(maxBytes / 1048576).toFixed(2)} MB limit`);
  }

  // ---- package 12: the offline file (plan §3.2) ----------------------------------------------------------------------
  let off = null;
  if (want.has('offline')) {
    const cfg = OUTPUTS.offline;
    const v = await vendorParts(vendorRoot);
    // (final review: the globals ZBOOT checks at load, one per later script, from what this build inlined)
    const need = v.globals.concat(['ZDATA', 'ZREALISM', 'ZSim', 'ZOfficial'], terms === null ? [] : ['ZTerms'], exercise === null ? [] : ['ZExercise']);
    const zboot = zbootScript(cfg.prefix, need);
    const body = expand(template.slice(headEnd), { VENDOR: v.scripts.join('\n') });
    const CSP_MARK = '\u0001csp\u0001';
    let doc = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n' +
      `<meta http-equiv="Content-Security-Policy" content="${CSP_MARK}">\n` + VIEWPORT + '\n' + TITLE + '\n' +
      '<script>' + zboot + '</script>\n' +
      '<style>' + HOST_RESET + NOTICE_CSS + '</style>\n' + NOSCRIPT_HEAD + '\n' +
      '<style>' + v.fontCss + '</style>\n' + parts.STYLES + '\n</head>\n<body>\n' +
      `<div id="z-legacy" class="z-notice">${NOTICES.legacy}</div>\n` +
      `<noscript><div id="z-noscript" class="z-notice">${NOTICES.noscript}</div></noscript>\n` +
      `<div id="z-damaged" class="z-notice" role="alert">${NOTICES.damaged}</div>` +
      body + v.noticesComment + '\n</body>\n</html>\n';
    // One sha256 per inline script, over its final text, in document order (K6).
    const scripts = [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const nInline = INLINE_SCRIPTS + v.scripts.length + 1;
    if (scripts.length !== nInline || (doc.match(/<\/script/gi) || []).length !== nInline || /<script\b[^>]*\bsrc\s*=/i.test(doc)) {
      throw new Error(`expected ${nInline} inline scripts and no external one in the offline file, found ${scripts.length}`);
    }
    if (scripts[0] !== zboot) throw new Error('ZBOOT must be the offline file\'s first script');
    const csp = cspFor(scripts.map(cspHash));
    if (countOf(doc, CSP_MARK) !== 1 || doc.indexOf(CSP_MARK) > doc.indexOf('<script>')) throw new Error('the CSP meta must come once, before any script');
    doc = doc.replace(CSP_MARK, () => csp);
    const banned = offlineBanList(doc);
    if (banned.length) throw new Error(`the offline file holds banned references (plan §3.9): ${banned.slice(0, 5).join('; ')}`);
    const offBytes = Buffer.byteLength(doc, 'utf8');
    if (offBytes > offlineMaxBytes) {
      throw new Error(`offline output is ${(offBytes / 1048576).toFixed(2)} MB, over the ${(offlineMaxBytes / 1048576).toFixed(2)} MB limit`);
    }
    const dir = path.dirname(outFile);
    const { sbomFor } = await import('./tools/sbom.mjs');
    off = {
      file: path.join(dir, OFFLINE_FILES.html), sbomFile: path.join(dir, OFFLINE_FILES.sbom), headersFile: path.join(dir, OFFLINE_FILES.headers),
      sumsFile: path.join(dir, OFFLINE_FILES.sums), doc, bytes: offBytes, csp, escapeRewrites: v.escapeRewrites,
      sbom: JSON.stringify(sbomFor(v.manifest), null, 2) + '\n',
      headers: `Content-Security-Policy: ${csp}; frame-ancestors 'self'\nX-Content-Type-Options: nosniff\n`,
      sizes: { fonts: Buffer.byteLength(v.fontCss), vendor: v.scripts.reduce((s, x) => s + Buffer.byteLength(x), 0), notices: Buffer.byteLength(v.noticesComment) },
    };
  }

  const preview = wrapPreview(fragment);
  await mkdir(path.dirname(outFile), { recursive: true });
  await mkdir(path.dirname(previewFile), { recursive: true });
  await Promise.all([writeFile(outFile, fragment), writeFile(previewFile, preview)]);
  if (off) {
    await Promise.all([writeFile(off.file, off.doc), writeFile(off.sbomFile, off.sbom), writeFile(off.headersFile, off.headers)]);
    // sha256sum's format, sorted by name: the offline file, its SBOM and headers file, and the fragment (K15).
    const sums = [[path.basename(outFile), fragment], [OFFLINE_FILES.html, off.doc], [OFFLINE_FILES.sbom, off.sbom], [OFFLINE_FILES.headers, off.headers]]
      .sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([n, t]) => `${sha256(Buffer.from(t, 'utf8'))}  ${n}\n`).join('');
    await writeFile(off.sumsFile, sums);
  }

  const sizes = {
    zdata: Buffer.byteLength(parts.ZDATA),
    realism: Buffer.byteLength(parts.REALISM),
    css: Buffer.byteLength(parts.STYLES),
    sim: Buffer.byteLength(parts.SIM),
    official: Buffer.byteLength(parts.OFFICIAL),
    terms: Buffer.byteLength(parts.TERMS),
    exercise: Buffer.byteLength(parts.EXERCISE),
    app: Buffer.byteLength(parts.APP),
  };
  const previewBytes = Buffer.byteLength(preview, 'utf8');
  if (!quiet) {
    const rel = (p) => path.relative(process.cwd(), p) || p;
    console.log(`${rel(outFile).padEnd(22)}${kb(bytes)}  (limit ${kb(maxBytes).trim()})`);
    for (const [k, v] of Object.entries(sizes)) console.log(`  ${k.padEnd(20)}${kb(v)}`);
    console.log(`${rel(previewFile).padEnd(22)}${kb(previewBytes)}`);
    if (off) {
      console.log(`${rel(off.file).padEnd(22)}${kb(off.bytes)}  (limit ${kb(offlineMaxBytes).trim()})`);
      for (const [k, v] of Object.entries(off.sizes)) console.log(`  ${k.padEnd(20)}${kb(v)}`);
      console.log(`  escape rewrites    ${Object.entries(off.escapeRewrites).map(([k, n]) => `${k} ${n}`).join(', ')}`);
    }
    if (realism.value) console.log(`realism scores: ${realism.value.rows.length} rows, ${realism.value.stale ? 'STALE' : 'fresh'} (${REALISM_FILE})`);
  }
  return { outFile, previewFile, bytes, previewBytes, sizes,
    realism: realism.value ? { stale: realism.value.stale, rows: realism.value.rows.length } : null,
    exercise: exercise !== null, terms: terms !== null, builtAt: data && data.builtAt,
    offline: off ? { file: off.file, bytes: off.bytes, sbomFile: off.sbomFile, headersFile: off.headersFile, sumsFile: off.sumsFile,
      csp: off.csp, escapeRewrites: off.escapeRewrites, sizes: off.sizes } : null };
}

// ---- package 12: the vendored parts of the offline file ------------------------------------------------------------------
// vendor/ is checked against its manifest first (tools/vendor-verify.mjs); any mismatch fails the build. The scripts go
// through escapeScript (never trimScript), and their rewrite count must equal the manifest's escapeRewrites; with any
// rewrite the script must still parse (the "no-op" reasoning above covers strings and comments, not regular expressions).
async function vendorParts(vendorRoot) {
  const { verifyVendor, loadManifest, pageEntries, fontEntries } = await import('./tools/vendor-verify.mjs');
  const check = verifyVendor({ root: vendorRoot });
  if (!check.ok) throw new Error(`vendor hash mismatch: vendor/ does not match vendor/manifest.json (${check.problems.slice(0, 3).join('; ')})`);
  const manifest = loadManifest(vendorRoot);
  const vread = (rel) => readFile(path.join(vendorRoot, 'vendor', rel));
  const scripts = [], escapeRewrites = {}, globals = [];
  for (const f of pageEntries(manifest)) {
    if (!Object.prototype.hasOwnProperty.call(VENDOR_GLOBALS, f.package)) throw new Error(`build.mjs: no global named for the vendored page script ${f.package} (VENDOR_GLOBALS)`);
    globals.push(VENDOR_GLOBALS[f.package]);
    const text = (await vread(f.path)).toString('utf8');
    const n = countEscapes(text);
    if (n !== (f.escapeRewrites ?? 0)) throw new Error(`vendor/manifest.json: escapeRewrites of ${f.name} is ${f.escapeRewrites ?? 0}, the build counts ${n}`);
    const esc = escapeScript(text);
    if (n > 0) {
      try { new vm.Script(esc, { filename: f.name }); } catch (e) { throw new Error(`${f.name}: after ${n} escape rewrite(s) the script no longer parses (${e.message})`); }
    }
    escapeRewrites[f.name] = n;
    scripts.push('<script>' + esc + '</script>');
  }
  const faces = [];
  for (const f of fontEntries(manifest)) {
    const ff = f.fontFace;
    faces.push(`@font-face{font-family:${ff.family};font-style:${ff.style};font-weight:${ff.weight};` + (ff.stretch ? `font-stretch:${ff.stretch};` : '') +
      `font-display:swap;src:url(data:font/woff2;base64,${(await vread(f.path)).toString('base64')}) format("woff2");unicode-range:${ff.unicodeRange}}`);
  }
  // The licence texts, once each, in the manifest's order, in one closing comment (plan §3.2). A font's licence is preceded
  // by its files' own copyright notice (their name table, recorded by tools/vendor-fetch.mjs): OFL 1.1 asks each copy to
  // carry it, and a package's OFL.txt may not (review round 1: Newsreader's names only "Google Inc.").
  const seen = new Set(), texts = [];
  for (const f of [...pageEntries(manifest), ...fontEntries(manifest)]) {
    for (const rel of [f.licenceFile, f.noticesFile]) {
      if (!rel || seen.has(rel)) continue;
      seen.add(rel);
      let t = (await vread(rel)).toString('utf8').replace(/\r\n/g, '\n').trimEnd();
      if (f.role === 'font' && rel === f.licenceFile) {
        const same = fontEntries(manifest).filter((g) => g.licenceFile === rel);
        const missing = same.filter((g) => !g.copyright).map((g) => g.name);
        if (missing.length) throw new Error(`vendor/manifest.json: no copyright notice for ${missing.join(', ')} (run tools/vendor-fetch.mjs)`);
        t = `The font files' own copyright notice (${same.map((g) => g.name).join(', ')}; each file's name table, name ID 0):\n` +
          `${[...new Set(same.map((g) => g.copyright))].join('\n')}\n\n${t}`;
      }
      if (/<!--|-->|--!>/.test(t)) throw new Error(`vendor/${rel} cannot go in an HTML comment`);
      texts.push(`==== ${f.package} ${f.version}: vendor/${rel}\n\n${t}`);
    }
  }
  const names = [...new Set([...pageEntries(manifest), ...fontEntries(manifest)].map((f) => `${f.package} ${f.version} (${f.licence})`))];
  const noticesComment = `<!-- Third-party notices. This file inlines ${names.join(', ')}. Their licence texts follow; ` +
    `vendor/manifest.json in the source repository lists every inlined file with its hashes.\n\n${texts.join('\n\n')}\n-->`;
  return { manifest, scripts, globals, fontCss: faces.join('\n'), escapeRewrites, noticesComment };
}

// The ban list of plan §3.9 (B12-4), outside <script> bodies: a src, srcset or href attribute holding a URL with a scheme
// (or a scheme-relative one), <link, <iframe, <object, <embed, <img, <audio, <video, @import, url(http, and any http: or
// https: URL in any attribute; and inside the page's own scripts (ZBOOT and the page's code; not the vendored scripts,
// whose bytes are verified, nor the data): fetch(, XMLHttpRequest, import(, new Worker, importScripts, sendBeacon,
// WebSocket, EventSource. Returns what it found (empty when clean).
export const BANNED_IN_SCRIPTS = Object.freeze(['fetch(', 'XMLHttpRequest', 'import(', 'new Worker', 'importScripts', 'sendBeacon', 'WebSocket', 'EventSource']);
export function offlineBanList(doc) {
  const bad = [];
  const scripts = [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  const z = scripts.findIndex((s) => s.startsWith('window.ZDATA='));
  const own = scripts.filter((s, k) => k === 0 || (z >= 0 && k > z + 1));   // ZBOOT, then SIM … APP (after ZDATA and REALISM)
  for (const s of own) for (const t of BANNED_IN_SCRIPTS) if (s.includes(t)) bad.push(`script: ${t}`);
  const outside = doc.replace(/<script>[\s\S]*?<\/script>/g, '<script></script>').replace(/<!--[\s\S]*?-->/g, '');
  const styles = [...outside.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
  if (/@import/i.test(styles)) bad.push('@import');
  if (/url\(\s*["']?\s*https?:/i.test(styles)) bad.push('url(http');
  const markup = outside.replace(/<style>[\s\S]*?<\/style>/g, '<style></style>');
  for (const t of ['<link', '<iframe', '<object', '<embed', '<img', '<audio', '<video']) if (markup.toLowerCase().includes(t)) bad.push(t);
  for (const tg of markup.match(/<[a-zA-Z][^>]*>/g) || []) {
    for (const m of tg.matchAll(/\s([^\s=>/"']+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>"']+))/g)) {
      const name = m[1].toLowerCase(), val = m[2] ?? m[3] ?? m[4] ?? '';
      if (/https?:/i.test(val)) bad.push(`${name}="${val.slice(0, 40)}"`);
      else if (['src', 'srcset', 'href'].includes(name) && /^\s*(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(val)) bad.push(`${name}="${val.slice(0, 40)}"`);
    }
  }
  return bad;
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  build().catch((err) => {
    console.error('build failed: ' + (err && err.message ? err.message : err));
    process.exit(1);
  });
}

// ---- package 10: trimming the page's own code and stylesheet (plan section 7.2) -----------------------------------------------
// trimScript(src) → the same JavaScript without its comments, its lines' indentation, blank lines and runs of spaces
// between tokens. A small scanner: strings, template literals (with their ${…} expressions, nested) and regular
// expression literals are copied unchanged; a slash starts a regular expression after an operator, an opening bracket
// or a keyword. Every line break between two tokens is kept (one), so automatic semicolon insertion is unchanged; a
// block comment becomes a line break or a space. Throws on an unterminated literal or comment.
const RE_AFTER = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await', 'instanceof']);
export function trimScript(src, name) {
  const s = String(src), n = s.length, stack = [{ tpl: false, depth: 0 }];
  let out = '', i = 0, ws = false, last = '', word = '';
  const fail = (what) => { throw new Error(`${name || 'script'}: ${what} at offset ${i}`); };
  const nl = () => { ws = false; if (out && out[out.length - 1] !== '\n') out += '\n'; };
  const emit = (t) => { if (ws && out && out[out.length - 1] !== '\n') out += ' '; ws = false; out += t; };
  const regexOk = () => last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last) || (last === 'w' && RE_AFTER.has(word));
  while (i < n) {
    const top = stack[stack.length - 1], c = s[i], d = s[i + 1];
    if (top.tpl) {
      if (c === '\\') { out += s.slice(i, i + 2); i += 2; } else if (c === '`') { out += c; i++; stack.pop(); last = '"'; } else if (c === '$' && d === '{') { out += '${'; i += 2; stack.push({ tpl: false, depth: 0 }); last = '{'; } else { out += c; i++; }
      continue;
    }
    if (c === '/' && d === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); if (e < 0) fail('an unterminated comment'); if (/[\n\r\u2028\u2029]/.test(s.slice(i, e))) nl(); else ws = true; i = e + 2; continue; }
    if (/[\n\r\u2028\u2029]/.test(c)) { nl(); i++; continue; }
    if (/\s/.test(c)) { ws = true; i++; continue; }
    let j = i + 1;
    if (c === "'" || c === '"') {
      while (j < n && s[j] !== c) { if (s[j] === '\\') j++; else if (s[j] === '\n') fail('an unterminated string'); j++; }
      emit(s.slice(i, j + 1)); i = j + 1; last = '"'; continue;
    }
    if (c === '`') { emit(c); i++; stack.push({ tpl: true }); continue; }
    if (c === '/' && regexOk()) {
      for (let cls = false; j < n && (s[j] !== '/' || cls); j++) { if (s[j] === '\\') j++; else if (s[j] === '[') cls = true; else if (s[j] === ']') cls = false; else if (s[j] === '\n') fail('an unterminated regular expression'); }
      j++;
      while (j < n && /[a-z]/.test(s[j])) j++;
      emit(s.slice(i, j)); i = j; last = 'r'; continue;
    }
    if (/[A-Za-z_$\\]/.test(c) || c.charCodeAt(0) > 127) {
      while (j < n && (/[\w$\\]/.test(s[j]) || (s.charCodeAt(j) > 127 && !/\s/.test(s[j])))) j++;
      word = s.slice(i, j); emit(word); i = j; last = 'w'; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(d))) {
      while (j < n && /[\w.]/.test(s[j])) j += /[eE]/.test(s[j]) && /[+-]/.test(s[j + 1]) && !/^0[xX]/.test(s.slice(i, j)) ? 2 : 1;
      emit(s.slice(i, j)); i = j; last = '0'; continue;
    }
    if (c === '{') top.depth++;
    else if (c === '}' && top.depth === 0 && stack.length > 1) { emit(c); i++; stack.pop(); continue; } else if (c === '}') top.depth--;
    emit(c); i++; last = c;
  }
  if (stack.length !== 1) fail('an unterminated template literal');
  return out.replace(/\n$/, '');
}
// trimCss(css) → the stylesheet without its comments, its lines' indentation and blank lines (strings kept as they are).
export function trimCss(css) {
  const s = String(css), n = s.length;
  let out = '';
  for (let i = 0; i < n;) {
    const c = s[i];
    if (c === '/' && s[i + 1] === '*') { const e = s.indexOf('*/', i + 2); if (e < 0) throw new Error('src/styles.css: an unterminated comment'); i = e + 2; continue; }
    let j = i + 1;
    if (c === '"' || c === "'") { while (j < n && s[j] !== c) { if (s[j] === '\\') j++; j++; } j++; }
    out += s.slice(i, j); i = j;
  }
  return out.split('\n').map((l) => l.trim()).filter((l) => l).join('\n');
}
