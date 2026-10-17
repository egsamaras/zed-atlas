#!/usr/bin/env node
// Zed Atlas build (SPEC §4.2 + artifact overrides).
//
//   node build.mjs            -> dist/index.html   (artifact FRAGMENT, no doctype/html/head/body)
//                                dist/preview.html (host skeleton + fragment, standards mode)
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
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

export const MAX_BYTES = 2 * 1024 * 1024;
export const TITLE = '<title>Zed Atlas</title>';
export const PLACEHOLDERS = Object.freeze(['STYLES', 'ZDATA', 'REALISM', 'SIM', 'OFFICIAL', 'TERMS', 'EXERCISE', 'APP']);
// Inline <script> elements in the output: ZDATA, REALISM, SIM, OFFICIAL, TERMS (package 11: src/terms.js), EXERCISE
// (package 10: src/exercise.js), APP.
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
export const CDN_SCRIPTS = Object.freeze([
  '<script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>',
  '<script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>',
]);

// The artifact host wraps the fragment in this skeleton; preview.html reproduces it locally.
export const PREVIEW_HEAD =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,-apple-system,sans-serif;background:#fafafa}img{max-width:100%}[hidden]{display:none!important}</style></head><body>';
export const PREVIEW_TAIL = '</body></html>';

export function wrapPreview(fragment) {
  return PREVIEW_HEAD + fragment + PREVIEW_TAIL;
}

// Inlined JavaScript: `</` can never close the <script> element, and `<!--` can never
// start the "script data escaped" state. Both rewrites are no-ops in JS strings,
// templates and comments (`\/` === `/`, `\!` === `!`).
export function escapeScript(src) {
  return String(src).replace(/<\//g, '<\\/').replace(/<!--/g, '<\\!--');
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
 * Assemble the fragment.
 * @param {object} o
 * @param {string} [o.root]        project root (reads src/* and, via buildZData, data/*)
 * @param {string} [o.outFile]     fragment path (default <root>/dist/index.html)
 * @param {string} [o.previewFile] wrapped page (default preview.html next to outFile)
 * @param {object} [o.zdata]       pre-built ZDATA (skips buildZData; used by tests)
 * @param {number} [o.maxBytes]    size limit for the fragment (default 2 MB)
 * @param {boolean} [o.quiet]      suppress the size report
 */
export async function build({
  root = HERE,
  outFile,
  previewFile,
  zdata,
  maxBytes = MAX_BYTES,
  quiet = false,
} = {}) {
  root = path.resolve(root);
  outFile = path.resolve(outFile ?? path.join(root, 'dist', 'index.html'));
  previewFile = path.resolve(previewFile ?? path.join(path.dirname(outFile), 'preview.html'));

  const data = zdata ?? (await loadZData(root, quiet));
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
  for (const s of CDN_SCRIPTS) {
    if (!template.includes(s)) throw new Error(`src/index.html is missing pinned CDN script: ${s}`);
  }
  if (template.indexOf(CDN_SCRIPTS[1]) > template.indexOf('<!--@ZDATA-->')) {
    throw new Error('src/index.html: CDN scripts must come before <!--@ZDATA-->');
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
  const fragment = template
    .trimStart()
    .replace(/<!--@(STYLES|ZDATA|REALISM|SIM|OFFICIAL|TERMS|EXERCISE|APP)-->/g, (_, name) => parts[name]);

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

  const preview = wrapPreview(fragment);
  await mkdir(path.dirname(outFile), { recursive: true });
  await mkdir(path.dirname(previewFile), { recursive: true });
  await Promise.all([writeFile(outFile, fragment), writeFile(previewFile, preview)]);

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
    if (realism.value) console.log(`realism scores: ${realism.value.rows.length} rows, ${realism.value.stale ? 'STALE' : 'fresh'} (${REALISM_FILE})`);
  }
  return { outFile, previewFile, bytes, previewBytes, sizes,
    realism: realism.value ? { stale: realism.value.stale, rows: realism.value.rows.length } : null,
    exercise: exercise !== null, terms: terms !== null };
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
