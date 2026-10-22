// Readiness tests (package 12, docs/package-12-plan.md §3.5, §3.7, plan section 4.6, plan section 4.7 and §8; builder O): N-1 the protected ranges,
// N-2 the storage lint, N-3 the page's end marker and its boot guard; review G2 round 1 added N-0, the syntax pre-check and
// its guard, and N-4, K4's screenshot guard; review G2 round 2 added N-5, that the pre-check runs first; review G2 round 3
// added N-6 and N-7, the shared output filter (tools/protected.mjs --filter) on placeholder sources; review G2 round 4 made
// the filter default-deny and added N-8 (build outputs, copies, documents and held-out paths; the four ways a line was
// attributed to another file; the content checks); review G2c round 1 added N-6 (6), the lines that start with a backslash
// (only the no-newline marker, directly after a row, through the content checks); the final review added N-9, K4's
// held-out preset surfaces in src/sim.js and src/terms.js withheld by the filter (placeholders, then the real files by line
// number only: no surface is ever printed, a failure names line numbers). src/app.js is
// read in memory only: nothing is printed but pass or fail, range and declaration names and line numbers (the protected
// ranges are hashed by tools/protected.mjs and skipped by the lint, never printed). src/app.js is compiled and run only
// through tools/protected.mjs's guard (compileGuarded, runGuarded): a SyntaxError's stack, and a runtime error's under
// vm's default displayErrors, carries the offending source line, which can lie inside a protected range, so a failure
// names the error and its line number only, never its message or stack. Under 5 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync, existsSync, linkSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkProtected, locateProtected, filterOutput, knownFiles, scanBrackets, OUTSIDE, FIXTURE, compileGuarded, runGuarded, guardNote, checkSyntax, syntaxNote, trimmedApp, k4Texts, K4_TERMS, K4_WINDOW } from '../tools/protected.mjs';
import { k4Selectors } from '../tools/en-identity.mjs';
import { NOTICES } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = readFileSync(path.join(ROOT, 'src', 'app.js'), 'utf8');
const lineOf = (s, off) => s.slice(0, off).split('\n').length;

// ------------------------------------------------------------------ N-0
// (review G2 round 1, finding 1) Synthetic sources carry a marker on the offending line; the guard's results never hold it.
const MARK = 'N0_SOURCE_TEXT_MARKER';
test('N-0. the syntax pre-check: src/app.js compiles, as it is and as the build inlines it (tools/protected.mjs checkSyntax, also run by its default check); a SyntaxError or a runtime error is reported by its name and line number only, never source text', () => {
  const live = checkSyntax({ root: ROOT });
  assert.ok(live.ok, live.ok ? 'src/app.js compiles' : 'src/app.js does not compile: ' + syntaxNote(live));
  // a syntax error on line 3
  const bad = `var a = 1;\nvar b = 2;\nconst ${MARK} = ) ;\nvar c = 3;\n`;
  const c = compileGuarded(bad);
  assert.ok(!c.script && c.error, 'the syntax error is caught');
  assert.deepEqual(Object.keys(c.error).sort(), ['line', 'name']);
  assert.equal(c.error.name, 'SyntaxError');
  assert.equal(c.error.line, 3);
  assert.ok(!JSON.stringify(c).includes(MARK) && !guardNote(c.error).includes(MARK), 'no source text in the result');
  const k = checkSyntax({ src: bad });
  assert.deepEqual(k, { ok: false, name: 'SyntaxError', line: 3 });
  // (review G2 round 2) the page as the build inlines it is compiled too: a transform that breaks it, or throws, is caught
  // by name and a line of the inlined script only
  const brk = checkSyntax({ src: 'var a = 1;\nvar b = 2;\n', inline: (x) => x + `const ${MARK} = ) ;\n` });
  assert.deepEqual(brk, { ok: false, name: 'SyntaxError', line: 3, inlined: true });
  assert.equal(syntaxNote(brk), 'the syntax pre-check, as the build inlines it: SyntaxError at line 3');
  assert.deepEqual(checkSyntax({ src: 'var a = 1;\n', inline: () => { throw new Error(MARK); } }), { ok: false, name: 'Error', line: null, inlined: true });
  // the default transform is the build's (escapeScript(trimScript(…))): comments and blank lines go, the code compiles
  assert.deepEqual(checkSyntax({ src: 'var a = 1; // c\n\n/* d */ var b = `x${a}</p>`;\n' }), { ok: true });
  // a runtime error on line 2, and a thrown non-error
  const r = runGuarded(compileGuarded(`var a = 1;\nvar ${MARK} = undefinedThing.prop;\n`).script, {});
  assert.deepEqual(r, { error: { name: 'ReferenceError', line: 2 } });
  const t = runGuarded(compileGuarded(`throw '${MARK}';`).script, {});
  assert.deepEqual(t, { error: { name: 'string', line: null } });
  // tools/protected.mjs's default check on a copy whose src/app.js does not compile: it fails, by name and line only
  const tmp = mkdtempSync(path.join(os.tmpdir(), 'n0-'));
  try {
    mkdirSync(path.join(tmp, 'src')); mkdirSync(path.join(tmp, 'test', 'fixtures'), { recursive: true });
    writeFileSync(path.join(tmp, 'src', 'app.js'), bad);
    copyFileSync(path.join(ROOT, FIXTURE), path.join(tmp, FIXTURE));
    const p = checkProtected({ root: tmp });
    assert.ok(!p.ok, 'the check fails');
    assert.ok(p.fails.some((f) => f === 'src/app.js does not compile: the syntax pre-check: SyntaxError at line 3'), 'the pre-check names the error and its line');
    assert.ok(!JSON.stringify(p.fails).includes(MARK), 'no source text in the failures');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});

// ------------------------------------------------------------------ N-1
test('N-1. the protected ranges: each range\'s sha256 equals test/fixtures/protected.json; gTable, gSec and GUIDE_SECTIONS_ALL lie wholly outside every range; the first top-level declaration after gTable\'s end is the recorded one', () => {
  const r = checkProtected({ root: ROOT });
  // (checkProtected's failures name ranges and checks only, never source text)
  assert.ok(r.ok, 'tools/protected.mjs: ' + r.fails.join('; '));
  const got = locateProtected({ root: ROOT });
  const fx = JSON.parse(readFileSync(path.join(ROOT, FIXTURE), 'utf8'));
  assert.deepEqual(got.ranges.map((x) => x.name).sort(), (fx.ranges || []).map((x) => x.name).sort(), 'the same ranges as the fixture');
  assert.ok(got.ranges.length >= 3, 'the three ranges of plan section 4.7');
  for (const name of OUTSIDE) {
    const d = got.outside.find((x) => x.name === name);
    assert.ok(d, name + ' is located');
    for (const rg of got.ranges) assert.ok(d.end < rg.start || d.start > rg.end, `${name} lies outside ${rg.name}`);
  }
  assert.equal(got.firstDecl, fx.firstDeclarationInGuideRealismRange, 'the first top-level declaration after gTable');
});

// ------------------------------------------------------------------ N-2
// The page's code with its comments blanked (strings, template literals and regular expressions kept, line breaks kept), so
// a comment that names the storage objects is not an access and an access inside a string ('localStorage') still is.
function blankComments(s) {
  let out = '', i = 0, last = '', word = '';
  const n = s.length, stack = [{ tpl: false, depth: 0 }];
  const RE_AFTER = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await', 'instanceof']);
  const regexOk = () => last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last) || (last === 'w' && RE_AFTER.has(word));
  const blank = (t) => t.replace(/[^\n]/g, ' ');
  while (i < n) {
    const top = stack[stack.length - 1], c = s[i], d = s[i + 1];
    if (top.tpl) {
      if (c === '\\') { out += s.slice(i, i + 2); i += 2; } else if (c === '`') { out += c; i++; stack.pop(); last = '"'; } else if (c === '$' && d === '{') { out += '${'; i += 2; stack.push({ tpl: false, depth: 0 }); last = '{'; } else { out += c; i++; }
      continue;
    }
    if (c === '/' && d === '/') { const e = s.indexOf('\n', i); const j = e < 0 ? n : e; out += blank(s.slice(i, j)); i = j; continue; }
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); const j = e < 0 ? n : e + 2; out += blank(s.slice(i, j)); i = j; continue; }
    if (c === "'" || c === '"') { let j = i + 1; while (j < n && s[j] !== c) { if (s[j] === '\\') j++; j++; } out += s.slice(i, j + 1); i = j + 1; last = '"'; continue; }
    if (c === '`') { out += c; i++; stack.push({ tpl: true }); continue; }
    if (c === '/' && regexOk()) {
      let j = i + 1;
      for (let cls = false; j < n && (s[j] !== '/' || cls); j++) { if (s[j] === '\\') j++; else if (s[j] === '[') cls = true; else if (s[j] === ']') cls = false; }
      j++;
      while (j < n && /[a-z]/.test(s[j])) j++;
      out += s.slice(i, j); i = j; last = 'r'; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { let j = i + 1; while (j < n && /[\w$]/.test(s[j])) j++; word = s.slice(i, j); out += word; i = j; last = 'w'; continue; }
    if (/\s/.test(c)) { out += c; i++; continue; }
    if (c === '{') top.depth++;
    else if (c === '}' && top.depth === 0 && stack.length > 1) { out += c; i++; stack.pop(); continue; } else if (c === '}') top.depth--;
    out += c; i++; last = c;
  }
  return out;
}

test('N-2. the storage lint: every localStorage or sessionStorage access in src/app.js is inside the store wrapper, by skey (protected ranges skipped; line numbers only)', () => {
  const { ranges } = locateProtected({ root: ROOT });
  const inRange = (k) => ranges.some((r) => k >= r.start && k <= r.end);
  const code = blankComments(APP);
  assert.equal(code.length, APP.length, 'the blanked text keeps every offset');
  const { match } = scanBrackets(APP);
  // the store wrapper (its object literal) and skey (its one-line declaration), located by token
  const at = [...code.matchAll(/^ {2}const store = \{/gm)];
  assert.equal(at.length, 1, 'const store, once');
  const open = at[0].index + at[0][0].length - 1, close = match.get(open);
  assert.ok(close > open, 'the store wrapper\'s end');
  const storeLines = [lineOf(APP, open), lineOf(APP, close)];
  const sk = [...code.matchAll(/^ {2}const skey = \(k\) => .*;$/gm)];
  assert.equal(sk.length, 1, 'const skey, once, on one line');
  const skeyLine = lineOf(APP, sk[0].index);
  const lines = code.split('\n'), bad = [], inside = [];
  lines.forEach((l, k) => {
    const n = k + 1;
    if (inRange(n) || !/\b(?:localStorage|sessionStorage)\b/.test(l)) return;
    if (n >= storeLines[0] && n <= storeLines[1]) inside.push(n);
    else if (n !== skeyLine) bad.push(n);
  });
  assert.deepEqual(bad, [], 'storage accesses outside store and skey, at these lines of src/app.js');
  assert.ok(inside.length >= 4, 'the store wrapper\'s get, set, put and remove: ' + inside.length);
  // inside the wrapper, every access keys through skey
  // (assert.ok, never assert.match, on the page's text: a failing match would print the text)
  for (const n of inside) assert.ok(/\.(?:getItem|setItem|removeItem)\(skey\(k\)/.test(lines[n - 1]), `line ${n}: a storage access not keyed through skey`);
  assert.ok(!/\bsessionStorage\b/.test(code), 'no sessionStorage');
  // skey: zed.<name> to the offline prefix in the offline file, unchanged in the fragment (tried on its own text)
  const decl = lines[skeyLine - 1].trim();
  for (const [ZB, OFFLINE, want] of [[{ prefix: 'zed-offline-12.' }, true, ['zed-offline-12.exercise', 'zed-offline-12.theme', 'other.key']], [{ prefix: 'zed.' }, false, ['zed.exercise', 'zed.theme', 'other.key']]]) {
    // through the guard (review G2 round 1): a failure names the error and its line only
    const c = compileGuarded(`(() => { ${decl} return skey; })()`, 'skey');
    assert.ok(c.script, c.error ? 'the skey declaration does not compile: ' + guardNote(c.error, 'skey') : 'compiled');
    const r = runGuarded(c.script, { ZB, OFFLINE }, 'skey');
    assert.ok(!r.error, r.error ? 'the skey declaration throws: ' + guardNote(r.error, 'skey') : 'ran');
    assert.deepEqual(['zed.exercise', 'zed.theme', 'other.key'].map(r.value), want, OFFLINE ? 'the offline file' : 'the fragment');
  }
});

// ------------------------------------------------------------------ N-3
// A document just big enough for the boot guard (its notice and the classes it sets).
function bootDocument() {
  const made = [];
  const el = (tag) => ({ tag, attrs: {}, kids: [], textContent: '', classList: { add() {} }, setAttribute(k, v) { this.attrs[k] = String(v); },
    appendChild(c) { this.kids.push(c); return c; }, insertBefore(c) { this.kids.push(c); return c; }, addEventListener() {} });
  const body = el('body');
  const classes = [];
  body.classList = { add: (c) => classes.push(c) };
  const document = { body, readyState: 'loading', getElementById: () => null, createElement: (t) => { const e = el(t); made.push(e); return e; }, addEventListener() {} };
  return { document, made, classes };
}

test('N-3. window.ZEND is set by the last statement of src/app.js; the boot guard tests d3.geoPath and d3.timer, says the damaged-file text in the offline file (ZBOOT) and the connection text in the fragment, and ZEND is set either way', () => {
  const trimmed = trimmedApp(APP);   // trimScript(APP, 'src/app.js'), kept from N-0's pre-check (about 2 s)
  assert.ok(/\nwindow\.ZEND = true;$/.test(trimmed), 'the last statement of src/app.js sets window.ZEND');
  assert.equal((trimmed.match(/\bZEND\b/g) || []).length, 1, 'ZEND is set once, there');
  // the guard's condition, located by token: the first `if (!d3` of the file
  const g = trimmed.indexOf('if (!d3');
  assert.ok(g > 0, 'the boot guard');
  const cond = trimmed.slice(g, trimmed.indexOf('{', g));
  for (const t of ["typeof d3.geoPath !== 'function'", "typeof d3.timer !== 'function'", '!topojson', '!ZSim', '!ZDATA']) assert.ok(cond.includes(t), 'the boot guard tests ' + t);
  // run the page's code with a d3 that lacks geoPath (and one that lacks timer): the guard stops it, says why, and the
  // end marker is still set
  const FRAGMENT_TEXT = 'The atlas could not load its map libraries. Check the connection and reload.';
  // compiled once, through the guard (review G2 round 1): never vm with the whole live file unguarded
  const compiled = compileGuarded(APP);
  assert.ok(compiled.script, compiled.error ? 'src/app.js does not compile: ' + guardNote(compiled.error) : 'compiled');
  for (const [label, zboot, d3, want] of [
    ['the offline file, no d3.geoPath', { out: 'offline', ver: '12', prefix: 'zed-offline-12.' }, { timer() {} }, NOTICES.damaged],
    ['the offline file, no d3.timer', { out: 'offline', ver: '12', prefix: 'zed-offline-12.' }, { geoPath() {} }, NOTICES.damaged],
    ['the fragment, no d3.geoPath', undefined, { timer() {} }, FRAGMENT_TEXT],
    ['a ZBOOT with another prefix is not the offline file', { out: 'offline', ver: '12', prefix: 'elsewhere.' }, { timer() {} }, FRAGMENT_TEXT],
  ]) {
    const { document, made, classes } = bootDocument();
    const ctx = { document, d3, topojson: { feature() {} }, ZSim: {}, ZDATA: {}, ZBOOT: zboot, console };
    ctx.window = ctx;
    const run = runGuarded(compiled.script, ctx);
    assert.ok(!run.error, run.error ? label + ': the page threw ' + guardNote(run.error) : 'ran');
    const p = made.find((e) => e.tag === 'p');
    assert.ok(p, label + ': the notice');
    assert.equal(p.textContent, want, label + ': its text');
    assert.ok(classes.includes('boot-failed'), label + ': body.boot-failed');
    assert.equal(ctx.ZEND, true, label + ': window.ZEND');
  }
});

// ------------------------------------------------------------------ N-4
// (review G2 round 1, finding 2) K4 (a), plan section 4.6: every screenshot hides #g-real and the held-out preset surfaces by the
// fixture's selectors and checks them with getComputedStyle first. The guard is tools/en-identity.mjs's k4Guard and
// k4Screenshot (its in-page behaviour is checked in a browser by tools/smoke.mjs's [p12-k4] check); here: it covers every
// selector of the fixture, and no screenshot in tools/smoke.mjs or tools/en-identity.mjs bypasses it. Line numbers only.
test('N-4. K4\'s screenshot guard: tools/en-identity.mjs hides #g-real and every held-out preset surface selector of test/fixtures/protected.json, matches the text-only surfaces by text, and every screenshot in tools/smoke.mjs and tools/en-identity.mjs goes through k4Screenshot (in-memory pixel comparisons of a clip excepted)', () => {
  const fx = JSON.parse(readFileSync(path.join(ROOT, FIXTURE), 'utf8'));
  const sel = k4Selectors(ROOT);
  const WANT = ['#pg-preset-options label:has(input[value="sars"]) .preset-blurb', '#pg-preset-options label:has(input[value="mpox"]) .preset-blurb',
    '#pg-caveat', '#pg-sources', '#pg-orders-note', '#pg-totals', '#ec-pg-note', '#g-strains li'];
  for (const w of WANT) assert.ok(sel.includes(w), 'the guard hides ' + w);
  // every surface of the fixture is either a selector the guard hides or one it matches by text
  const surfaces = (fx.heldOutPresets && fx.heldOutPresets.surfaces) || [];
  assert.ok(surfaces.length >= 9, 'the fixture\'s surfaces: ' + surfaces.length);
  const src = readFileSync(path.join(ROOT, 'tools', 'en-identity.mjs'), 'utf8');
  const block = src.slice(src.indexOf('// ---- the screenshot guard (K4'), src.indexOf('// ---- CLI'));
  assert.ok(block.length > 1000, 'the guard\'s block in tools/en-identity.mjs');
  for (const s of surfaces) {
    const head = String(s.selector).replace(/\s+\(.*$/, '').trim();
    if (/^[#.]/.test(head)) { for (const part of head.split(/,\s*/)) assert.ok(sel.includes(part), 'hidden by selector: ' + part); continue; }
    if (/strain/i.test(head)) assert.ok(/P\[id\]\.blurb, P\[id\]\.caveat\]\.concat\(P\[id\]\.sources/.test(block), 'the strain blurb, caveat and sources matched by text');
    else if (/ZTerms/.test(head)) for (const k of ['setup.orders.contact', 'travel.contact', 'lock.contact']) assert.ok(block.includes(`'${k}'`), 'matched by text: ZTerms ' + k);
    else assert.fail('a fixture surface the guard does not cover (index ' + surfaces.indexOf(s) + ')');
  }
  assert.ok(block.includes("'#g-real{display:none!important}"), '#g-real set to display: none');
  assert.ok(/getComputedStyle\(el\)/.test(block) && /cs\.visibility === 'visible'/.test(block), 'checked with getComputedStyle');
  // the screenshots: every `.screenshot(` call
  const calls = (file) => readFileSync(path.join(ROOT, file), 'utf8').split('\n').map((l, k) => [k + 1, l]).filter(([, l]) => /\.screenshot\(/.test(l));
  const enCalls = calls('tools/en-identity.mjs');
  assert.equal(enCalls.length, 1, 'tools/en-identity.mjs: one screenshot call, at lines ' + enCalls.map(([n]) => n).join(', '));
  assert.ok(/^\s*return await page\.screenshot\(shot\);$/.test(enCalls[0][1]) && block.includes(enCalls[0][1].trim()), 'tools/en-identity.mjs: its one screenshot call is k4Screenshot\'s');
  const smoke = readFileSync(path.join(ROOT, 'tools', 'smoke.mjs'), 'utf8');
  const bypass = calls('tools/smoke.mjs').filter(([, l]) => !/\.screenshot\(\{ clip, encoding: 'base64' \}\)/.test(l)).map(([n]) => n);
  assert.deepEqual(bypass, [], 'tools/smoke.mjs: screenshots outside the guard, at these lines');
  const shot = smoke.slice(smoke.indexOf('async function shot('), smoke.indexOf('\n}\n', smoke.indexOf('async function shot(')));
  assert.ok(/await k4Screenshot\(page, \{ path: file, fullPage: full \}\)/.test(shot), 'tools/smoke.mjs: shot() goes through k4Screenshot');
  assert.ok(/import \{[^}]*\bk4Screenshot\b[^}]*\} from '\.\/en-identity\.mjs';/.test(smoke), 'tools/smoke.mjs imports k4Screenshot');
});

// ------------------------------------------------------------------ N-5
// (review G2 round 2) The pre-check protects the paths that compile the page only if it runs first. npm test starts with
// tools/protected.mjs's default check (the syntax pre-check comes first in it), so no test file runs on a page that does not
// compile; test/build.test.mjs, which builders run alone, runs checkSyntax when it loads, before any of its tests, and its
// own compile of the offline file's scripts (B12-1) goes through compileGuarded. The one unguarded compile of src/app.js's
// inlined body left is the pre-package check 'no stray </script inside inlined content' (not editable; it compiles all
// seven inline scripts of the fragment, and the pre-package runs that follow it run the other six, none of which holds a
// protected range), which that load-time pre-check now precedes. Line numbers only.
test('N-5. the pre-check runs first: npm test starts with node tools/protected.mjs; test/build.test.mjs runs the syntax pre-check when it loads, before any test, and compiles the offline file\'s scripts in B12-1 through the guard', () => {
  const pkg = JSON.parse(readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  assert.ok(pkg.scripts.test.startsWith('node tools/protected.mjs && node --test '), 'npm test starts with node tools/protected.mjs &&');
  const bt = readFileSync(path.join(ROOT, 'test', 'build.test.mjs'), 'utf8');
  const lines = bt.split('\n');
  const firstTest = lines.findIndex((l) => /^test\(/.test(l));
  const pre = lines.findIndex((l) => /^ {2}const syntax = checkSyntax\(\{ root: ROOT \}\);$/.test(l));
  assert.ok(pre > 0 && firstTest > pre, `the pre-check (line ${pre + 1}) comes before the first test (line ${firstTest + 1})`);
  assert.ok(lines[pre - 1] === '{' && /^ {2}if \(!syntax\.ok\) throw new Error\(`src\/app\.js does not compile: \$\{syntaxNote\(syntax\)\}; /.test(lines[pre + 1]) && lines[pre + 2] === '}',
    `the pre-check is a top-level block that throws with the guard's note only (lines ${pre}-${pre + 3})`);
  assert.ok(/^import \{[^}]*\bcheckSyntax\b[^}]*\bsyntaxNote\b[^}]*\} from '\.\.\/tools\/protected\.mjs';$/m.test(bt), 'test/build.test.mjs imports checkSyntax and syntaxNote');
  // every compile of the built page's scripts: B12-1's through the guard; one unguarded, the pre-package check
  const raw = lines.map((l, k) => [k + 1, l]).filter(([, l]) => /new vm\.Script\(|vm\.compileFunction\(|new Function\(/.test(l));
  assert.equal(raw.length, 1, 'one unguarded compile in test/build.test.mjs; found at lines ' + raw.map(([n]) => n).join(', '));
  assert.ok(raw[0][1].trim() === "assert.doesNotThrow(() => new vm.Script(body), 'inlined script compiles (not truncated)');", 'the one left is the pre-package check');
  assert.ok(raw[0][0] > pre, 'and it comes after the pre-check');
  const b = bt.indexOf("await t.test('B12-1:"), e = bt.indexOf("await t.test('B12-2:");
  assert.ok(b > 0 && e > b, 'B12-1 located');
  const block = bt.slice(b, e);
  assert.ok(block.includes('compileGuarded(body, `offline inline script ${k}`)') && block.includes('guardNote(c.error, `offline inline script ${k}`)'), 'B12-1 compiles each inline script through compileGuarded and reports guardNote');
  assert.ok(!/doesNotThrow|vm\./.test(block), 'B12-1 compiles nothing unguarded');
});

// ------------------------------------------------------------------ N-6, N-7
// (review G2 round 3) tools/protected.mjs's shared filter (plan section 4.7 (c)), on placeholder sources: a page holding the
// declarations the locator looks for around placeholder lines (PH_*), in a temporary folder that is also a git repository
// with two commits (R1, then R2, which adds 18 lines above the ranges, drops pgExtra and one filler line), its working tree
// at R2. No test here holds a line of the real src/app.js; the CLI checks on this repository feed placeholders only.
function synthApp({ pad = 0, extra = false, cut = -1 } = {}) {
  const L = ['(function () {'];
  const fill = (k, tag) => { for (let i = 0; i < k; i++) if (!(tag === 'end' && [].concat(cut).includes(i))) L.push(`  var ${tag}${i} = ${i};`); };
  fill(pad, 'pad'); fill(20, 'top');
  L.push('  const GUIDE_SECTIONS_ALL = [', "    'g-a',", '  ];');
  fill(3, 'gs');
  L.push("  const gSec = (id, t, b) => '<section id=\"' + id + '\">' + t + b + '</section>';");
  fill(3, 'gt');
  L.push('  const gTable = (rows) => {', "    return rows.join('');", '  };');
  L.push('  function guideRealism() {');
  for (let i = 0; i < 30; i++) L.push(`    var real${i} = 'PH_REAL_${i}';`);
  L.push('    var prose = `', '      Placeholder protected prose words', '    `;');   // a protected line of letters only (N-6 (6))
  L.push("    return 'x';", '  }');
  L.push('  function guideRegions() {', '    return 1;', '  }');
  fill(30, 'mida');
  L.push('  function guideHTML() {', "    return gSec('g-real', 'PH_HTML_REAL', guideRealism()) + gSec('g-unreal', 'u', 'v');", '  }');
  fill(30, 'midb');
  L.push('  function guideHTMLPg() {', `    return gSec('g-real', 'PH_PG_REAL', pgBody()${extra ? ' + pgExtra()' : ''});`, '  }');
  fill(30, 'midc');
  L.push('  function pgBody() {', "    return 'PH_PG_BODY';", '  }');
  fill(30, 'midd');
  if (extra) L.push('  function pgExtra() {', "    return 'PH_PG_EXTRA';", '  }');
  fill(30, 'end');
  L.push('})();');
  return L.join('\n') + '\n';
}
const SYNTH_CSS = 'body {}\n.a {}\n.b { content: "PH_OTHER_FILE"; }\n';
const SYNTH_INDEX = ['<!doctype html>', '<p id="a">PH_INDEX_A</p>', '<p class="about-note">PH_INDEX_NOTE held</p>', '<p id="b">PH_INDEX_B</p>', ''].join('\n');
// git with no user or system configuration, for the temporary repository only
const GIT_ENV = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1' };
const tgit = (dir, ...a) => execFileSync('git', ['-c', 'user.name=N7', '-c', 'user.email=n7@example.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, env: GIT_ENV, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
function synthRepo() {
  const T = mkdtempSync(path.join(os.tmpdir(), 'n6-'));
  mkdirSync(path.join(T, 'src'));
  tgit(T, 'init', '-q', '-b', 'main');
  const r1 = synthApp({ extra: true }), r2 = synthApp({ pad: 18, cut: 20 });
  writeFileSync(path.join(T, 'src', 'app.js'), r1); writeFileSync(path.join(T, 'src', 'index.html'), SYNTH_INDEX);
  writeFileSync(path.join(T, 'src', 'styles.css'), SYNTH_CSS);   // a known source file (tracked, src/*.css)
  tgit(T, 'add', '-A'); tgit(T, 'commit', '-q', '-m', 'r1');
  const R1 = tgit(T, 'rev-parse', 'HEAD').trim();
  writeFileSync(path.join(T, 'src', 'app.js'), r2);
  tgit(T, 'add', '-A'); tgit(T, 'commit', '-q', '-m', 'r2');
  const R2 = tgit(T, 'rev-parse', 'HEAD').trim();
  const lines = (s) => s.split('\n');
  const realStart = (s) => locateProtected({ src: s }).ranges.find((r) => r.name === 'guideRealism').start;
  return { T, R1, R2, r1: lines(r1), live: lines(r2), inR1: realStart(r1) + 5, inL: realStart(r2) + 5, done: () => rmSync(T, { recursive: true, force: true }) };
}
const isRefusal = (e) => !!e && e.name === 'FilterRefusal';
const isUsage = (e) => isRefusal(e) && e.usage === true;
// a hunk or a whole file section withheld
const isWithheld = (out) => out.includes('@@ hunk withheld: ') || out.includes('[file section withheld: ');
const noPH = (out, what) => assert.ok(!/PH_(?!O)/.test(out), what + ': no protected placeholder came through');
const GIT_HEAD = 'diff --git a/src/app.js b/src/app.js\nindex 1111111..2222222 100644\n--- a/src/app.js\n+++ b/src/app.js\n';
const BSD_HEAD = '--- src/app.js\t2026-10-21 03:01:45\n+++ src/app.js\t2026-10-21 03:01:45\n';
const GNU_HEAD = '--- src/app.js\t2026-10-21 03:01:45.000000000 +0300\n+++ src/app.js\t2026-10-21 03:01:45.000000000 +0300\n';
const COPY_HEAD = '--- old/src/app.js\t2026-10-21 03:01:45\n+++ src/app.js\t2026-10-21 03:01:45\n';

test('N-6. the shared filter parses what it is given (review G2 round 3, finding 1): BSD diff headers with a tab and timestamp, hunks whose file headers were cut off, git\'s function-context heading, and mixed input, which it refuses whole', async (t) => {
  const S = synthRepo();
  try {
    const { T, live, inL } = S;
    // the synthetic sanity: the protected line inL lies in the live guideRealism range; line 5 is far from every range
    assert.ok(/PH_REAL_4/.test(live[inL - 1]) && /^ {2}var pad3 = 3;$/.test(live[4]), 'the placeholder page');
    await t.test('(1) BSD and GNU diff -U0: the path is read without its tab and timestamp, so a src/app.js hunk in a range is withheld; (round 4) a diff against a copy is withheld whole', () => {
      for (const head of [BSD_HEAD, GNU_HEAD]) {
        const d = head + `@@ -${inL} +${inL} @@\n-PH_OLD_G\n+${live[inL - 1]}`;
        for (const o of [{}, { live: true }]) {
          const out = filterOutput(d, { root: T, ...o });
          noPH(out, JSON.stringify(o)); assert.ok(isWithheld(out), 'withheld');
        }
        assert.ok(filterOutput(d, { root: T, live: true }).includes('@@ hunk withheld: within 10 lines of a protected range @@'), 'by its range');
        const k = head + `@@ -5 +5 @@\n-PH_OLD_K\n+${live[4]}`;
        assert.equal(filterOutput(k, { root: T, live: true }), k, 'a hunk far from every range is printed');
      }
      // `diff -U0 <copy> src/app.js`: its old side is a file that is not src/app.js, so nothing of it is printed
      const c = COPY_HEAD + `@@ -5 +5 @@\n-PH_OLD_C\n+${live[4]}`;
      assert.equal(filterOutput(c, { root: T, live: true }), '[file section withheld: its old side is another file (diff the working tree with git)]');
    });
    await t.test('(2) (round 4) hunks with no file header name no file, so they are withheld whole, wherever they lie', () => {
      for (const o of [{}, { live: true }]) {
        const out = filterOutput(`@@ -${inL} +${inL} @@\n-PH_H1\n+PH_H2`, { root: T, ...o });
        noPH(out, JSON.stringify(o)); assert.equal(out, '[file section withheld: no file header names its path]');
      }
      assert.equal(filterOutput(`@@ -5 +5 @@\n-PH_OLD_S held\n+${live[4]}`, { root: T, live: true }), '[file section withheld: no file header names its path]');
      // a row of a known file's hunk is still checked by the held-out-name scan
      const out = filterOutput(GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_S held\n+${live[4]}`, { root: T, live: true });
      assert.equal(out, GIT_HEAD + `@@ -5 +5 @@\n[line withheld: the held-out-name scan]\n+${live[4]}`);
    });
    await t.test('(3) mixed input is refused whole: grep lines after or before a diff, a commit header, a hunk longer than its header', () => {
      const diff = GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_M\n+${live[4]}`;
      for (const [label, input] of [
        ['a diff, then a single-file grep line', diff + `\n${inL}:PH_J`],
        ['a diff, then a multi-file grep line', diff + `\nsrc/app.js:${inL}:PH_K`],
        ['a multi-file grep line, then a diff', `src/app.js:${inL}:PH_L\n` + diff],
        ['a commit header and message before a diff', 'commit 0123456789abcdef\nAuthor: N <n@example.invalid>\n\n    PH_MESSAGE\n\n' + diff],
        ['a hunk with a row its header does not count', diff + '\n+PH_EXTRA_ROW'],
      ]) for (const o of [{}, { live: true }]) assert.throws(() => filterOutput(input, { root: T, ...o }), isRefusal, label + ' ' + JSON.stringify(o));
      // a removed row that reads like a header stays a row of its hunk (the rows are counted)
      const dash = GIT_HEAD + `@@ -5,2 +5 @@\n--- PH_OLD_DASH\n-PH_OLD_X\n+${live[4]}`;
      assert.equal(filterOutput(dash, { root: T, live: true }), dash);
    });
    await t.test('(4) git\'s function-context heading after the hunk header is never printed', () => {
      const out = filterOutput(GIT_HEAD + `@@ -5 +5 @@ PH_HEADING\n-PH_OLD_H\n+${live[4]}`, { root: T, live: true });
      assert.equal(out, GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_H\n+${live[4]}`);
    });
    await t.test('(5) the command line on this repository (placeholders only): mixed input exits 1 with nothing printed; a BSD diff hunk in a live range is withheld; usage errors exit 2', () => {
      const real = locateProtected({ root: ROOT }).ranges.find((r) => r.name === 'guideRealism');
      const n = real.start + 20;
      const cli = (args, input) => spawnSync(process.execPath, [path.join(ROOT, 'tools', 'protected.mjs'), '--filter', ...args], { cwd: ROOT, input, encoding: 'utf8' });
      const mixed = cli([], GIT_HEAD + `@@ -${n} +${n} @@\n-PH_A\n+PH_B\n${n}:PH_C\n`);
      assert.equal(mixed.status, 1, 'mixed input: exit 1'); assert.equal(mixed.stdout, '', 'mixed input: nothing printed');
      assert.ok(!/PH_/.test(mixed.stderr), 'the reason holds no input');
      const bsd = cli(['--live'], BSD_HEAD + `@@ -${n} +${n} @@\n-PH_A\n+PH_B\n`);
      assert.equal(bsd.status, 0); assert.ok(!/PH_/.test(bsd.stdout) && isWithheld(bsd.stdout), 'the BSD diff hunk is withheld');
      for (const args of [['--live', '--rev', 'HEAD'], ['--bogus'], ['--rev']]) assert.equal(cli(args, '').status, 2, 'usage error: ' + args.join(' '));
    });
    await t.test('(6) (review G2c round 1) a line that starts with a backslash is a row only when it is the no-newline marker directly after a row, once for each side; any other, after a hunk or inside it, is refused whole; the marker passes the content checks; git\'s own markers are printed', () => {
      const far = live[4], prot = live[inL - 1];
      const kProse = live.findIndex((l) => /Placeholder protected prose/.test(l)) + 1, prose = live[kProse - 1].trim();
      const realL = locateProtected({ root: T }).ranges.find((r) => r.name === 'guideRealism');
      assert.ok(kProse >= realL.start && kProse <= realL.end, 'the prose line (letters only) lies in the guideRealism range');
      const NL = '\\ No newline at end of file';
      const hunk = (b) => [
        ['after the hunk', GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_B\n+${far}\n${b}`],
        ['inside the hunk, after its - row', GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_B\n${b}\n+${far}`],
      ];
      // (a) R-H's lines: a protected placeholder line, ZREALISM and a held-out name behind a backslash; none is the marker
      for (const b of [`\\ ${prot}`, `\\${prot}`, `\\ ${prot.trim()}`, '\\ window.ZREALISM={"PH_ZR":[1]};', '\\ sars PH_HELD', '\\', '\\ ' + NL.slice(2) + ' PH_X;'])
        for (const [where, d] of hunk(b)) assert.throws(() => filterOutput(d, { root: T, live: true }), isRefusal, `(a) ${where}`);
      // (b) the marker where no diff prints one
      for (const [label, d] of [
        ['twice after the last row', GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_B\n+${far}\n${NL}\n${NL}`],
        ['directly after the hunk header', GIT_HEAD + `@@ -5 +5 @@\n${NL}\n-PH_OLD_B\n+${far}`],
        ['after a - row with old rows still to come', GIT_HEAD + `@@ -5,2 +5 @@\n-PH_OLD_B\n${NL}\n-PH_OLD_C\n+${far}`],
        ['after a + row with new rows still to come', GIT_HEAD + `@@ -5 +5,2 @@\n-PH_OLD_B\n+${far}\n${NL}\n+${live[5]}`],
        ['a second marker for the new side, in a later hunk', GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_B\n+${far}\n${NL}\n@@ -6 +6 @@\n-PH_OLD_C\n+${live[5]}\n${NL}`],
        ['after a blank line', GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_B\n+${far}\n\n${NL}`],
        ['among the file headers', GIT_HEAD.replace('--- a/', `${NL}\n--- a/`) + `@@ -5 +5 @@\n-PH_OLD_B\n+${far}`],
      ]) assert.throws(() => filterOutput(d, { root: T, live: true }), isRefusal, '(b) ' + label);
      // (c) marker-shaped lines whose text fails the content checks: withheld as rows, after the hunk and inside it
      for (const [b, why] of [['\\ sars held words', 'the held-out-name scan'], ['\\ Placeholder ZREALISM words', 'it names the realism global'],
        [`\\ ${prose}`, 'it holds a line of a protected range ± 10'], ['\\ protected prose words', 'it is part of a line of a protected range ± 10']]) {
        for (const [where, d] of hunk(b)) {
          const out = filterOutput(d, { root: T, live: true });
          assert.equal(out, d.replace(b, `[line withheld: ${why}]`), `(c) ${where}: ${why}`);
          assert.ok(!/sars|ZREALISM|prose/i.test(out), '(c) nothing of it printed');
        }
      }
      // (d) the control: git's own markers, from git diff on a known file (src/styles.css) of the placeholder repository,
      // after a + row, after a - row and a + row, after a context row, and after a - row inside the hunk: printed
      const css = path.join(T, 'src', 'styles.css');
      const base = 'body {}\n.a {}\n';
      // each step writes the file, diffs the working tree and filters it at once (the new side is the file on disk)
      const step = (label, text, n, args = ['-U0']) => {
        writeFileSync(css, text);
        const d = tgit(T, 'diff', ...args, '--', 'src/styles.css');
        assert.equal(d.split('\n').filter((l) => l === NL).length, n, `(d) ${label}: git printed the marker`);
        // printed whole, but for git's function-context heading after the hunk header (N-6 (4))
        assert.equal(filterOutput(d, { root: T, live: true }), d.replace(/\n$/, '').replace(/^(@@ -\S+ \+\S+ @@).*$/gm, '$1'), `(d) ${label}: printed`);
      };
      step('after a + row', base + '.b { content: "PH_OTHER_NL"; }', 1);
      tgit(T, 'commit', '-q', '-am', 'nl');   // from here the old side has no final line break either
      step('after a - row and a + row', base + '.b { content: "PH_OTHER_NL2"; }', 2);
      step('after a context row', 'body { margin: 0 }\n.a {}\n.b { content: "PH_OTHER_NL"; }', 1, ['-U2']);
      step('after a - row, inside the hunk', base + '.b { content: "PH_OTHER_FILE"; }\n', 1);
      // (e) the command line on this repository (placeholders only): R-H's two lines after a package.json hunk exit 1 with
      // nothing printed; the same hunk with the marker is printed
      const pkg = readFileSync(path.join(ROOT, 'package.json'), 'utf8').split('\n');
      const head = `diff --git a/package.json b/package.json\n--- a/package.json\n+++ b/package.json\n@@ -1 +1 @@\n-PH_OLD_P\n+${pkg[0]}\n`;
      const cli = (args, input) => spawnSync(process.execPath, [path.join(ROOT, 'tools', 'protected.mjs'), '--filter', ...args], { cwd: ROOT, input, encoding: 'utf8' });
      const bad = cli(['--live'], head + '\\ window.ZREALISM={"PH_ZR_CLI":[1]};\n\\ sars PH_HELD_CLI\n');
      assert.equal(bad.status, 1, '(e) exit 1'); assert.equal(bad.stdout, '', '(e) nothing printed'); assert.ok(!/PH_|ZREALISM|sars/.test(bad.stderr), '(e) the reason holds no input');
      const ok = cli(['--live'], head + NL + '\n');
      assert.equal(ok.status, 0); assert.equal(ok.stdout, head + NL + '\n', '(e) the marker is printed');
    });
  } finally { S.done(); }
});

test('N-7. the shared filter judges output from another revision by that revision (review G2 round 3, finding 2): a src/app.js diff is printed only with its new side named (--live or --rev) and checked against it, with the old side\'s ranges located too; git grep\'s <rev>:src/app.js lines, a revision piped through grep -n and an old copy never pass on the live numbering', async (t) => {
  const S = synthRepo();
  try {
    const { T, R1, R2, r1, live, inR1, inL } = S;
    const r1s = R1.slice(0, 7);
    // the case review round 3 measured: R1's protected line inR1 lies outside the live ranges ± 10 (live is 18 lines lower)
    const liveReal = locateProtected({ root: T }).ranges.find((r) => r.name === 'guideRealism');
    assert.ok(inR1 < liveReal.start - 10 && /PH_REAL_4/.test(r1[inR1 - 1]) && inL === inR1 + 18, 'the placeholder revisions');
    await t.test('(a) git show -U0 of a revision: withheld unless named; with --rev, judged by that revision, the old side\'s ranges included (pgExtra, deleted in R2)', () => {
      const show = tgit(T, 'show', '-U0', '--format=', R2, '--', 'src/app.js');
      assert.ok(/PH_PG_EXTRA/.test(show) && /PH_PG_REAL/.test(show), 'the diff deletes pgExtra and changes the g-real call');
      const plain = filterOutput(show, { root: T });
      noPH(plain, 'no side named'); assert.ok(!/^[-+] /m.test(plain) && plain.includes('needs its new side named'), 'every src/app.js hunk withheld');
      const named = filterOutput(show, { root: T, rev: R2 });
      noPH(named, '--rev R2');
      assert.ok(named.includes('+  var pad0 = 0;'), 'the hunk far from every range is printed');
      assert.ok(named.includes('-  var end20 = 20;'), 'a deletion far from every range is printed: its old side is R2\'s parent');
      const asLive = filterOutput(show, { root: T, live: true });   // the working tree is R2, but the old side, R1, is neither the index nor HEAD
      noPH(asLive, '--live'); assert.ok(asLive.includes('+  var pad0 = 0;') && !asLive.includes('-  var end20 = 20;'), 'with --live the deletion-only hunk is withheld');
      // the same diff by git diff on the working tree, whose old side is HEAD~1: with --live
      const wt = tgit(T, 'diff', '-U0', R1, '--', 'src/app.js');
      noPH(filterOutput(wt, { root: T, live: true }), 'git diff -U0 R1, --live');
    });
    await t.test('(b) a revision\'s hunk numbered by that revision: withheld with no side named, with --live (its rows are not the live lines) and with --rev (in its range)', () => {
      const d = GIT_HEAD + `@@ -${inR1} +${inR1} @@\n-PH_OLD_R\n+${r1[inR1 - 1]}`;
      for (const o of [{}, { live: true }, { rev: R1 }]) {
        const out = filterOutput(d, { root: T, ...o });
        noPH(out, JSON.stringify(o)); assert.ok(isWithheld(out), 'withheld ' + JSON.stringify(o));
      }
      const k = GIT_HEAD + `@@ -5 +5 @@\n-PH_OLD_5\n+${r1[4]}`;
      assert.equal(filterOutput(k, { root: T, rev: R1 }), k, 'R1\'s far line, with --rev R1');
      assert.ok(!filterOutput(k, { root: T, live: true }).includes(r1[4]), 'not with --live');
      assert.throws(() => filterOutput(k, { root: T, rev: 'no-such-rev' }), isRefusal, 'an unknown revision is refused');
    });
    await t.test('(c) git grep on a revision (<rev>:src/app.js:NN:, <rev>:src:app.js:NN:): dropped unless --rev names that revision, then judged by its ranges and its lines', () => {
      const grep = tgit(T, 'grep', '-n', '-e', 'PH_REAL_4', '-e', 'top3', R1, '--', 'src/app.js');
      const tree = tgit(T, 'grep', '-n', '-e', 'PH_REAL_4', '-e', 'top3', `${R1}:src`);
      assert.ok(grep.includes(`${R1}:src/app.js:${inR1}:`) && tree.includes(`${R1}:src:app.js:${inR1}:`), 'git grep\'s forms');
      for (const g of [grep, tree]) {
        assert.equal(filterOutput(g, { root: T }), '', 'no --rev: every line of the revision dropped');
        const named = filterOutput(g, { root: T, rev: R1 });
        noPH(named, '--rev R1'); assert.ok(named.includes(':5:  var top3 = 3;'), 'the far line kept with --rev R1');
        assert.equal(filterOutput(g, { root: T, rev: R2 }), '', 'another revision: dropped');
      }
      const ctx = `${r1s}:src/app.js-${inR1}-${r1[inR1 - 1]}\n${r1s}:src/app.js:5:${r1[4]}`;
      assert.equal(filterOutput(ctx, { root: T }), '');
      assert.equal(filterOutput(ctx, { root: T, rev: r1s }), `${r1s}:src/app.js:5:${r1[4]}`, 'a short name of the same commit');
    });
    await t.test('(d) a revision piped through grep -n, and an old copy: lines that are not the live file\'s line NN are dropped', () => {
      const piped = `${inR1}:${r1[inR1 - 1]}\n5:${r1[4]}`;
      for (const file of ['src/app.js', null]) assert.equal(filterOutput(piped, { root: T, file }), '', 'no --rev, file ' + file);
      assert.equal(filterOutput(piped, { root: T, file: 'src/app.js', rev: R1 }), `5:${r1[4]}`, 'with --rev R1: judged by R1');
      const copy = `/elsewhere/old/src/app.js:${inR1}:${r1[inR1 - 1]}\nold/app.js:${inR1}:${r1[inR1 - 1]}`;
      assert.equal(filterOutput(copy, { root: T }), '', 'an old copy');
    });
    await t.test('(e) unchanged for the live tree: far lines kept (also grep -o parts), lines in a range ± 10 dropped, src/index.html by the scan, another known file\'s line NN kept, -- kept, unparsed lines dropped', () => {
      const lines = [`src/app.js:5:${live[4]}`, `5:${live[4]}`, '5:pad3', `src/app.js-6-${live[5]}`, `src/app.js:${inL}:${live[inL - 1]}`, `${inL}:${live[inL - 1]}`,
        'src/index.html:2:<p id="a">PH_INDEX_A</p>', 'src/index.html:3:<p class="about-note">PH_INDEX_NOTE held</p>', '3:about-note', 'src/styles.css:3:PH_OTHER_FILE', '--', '17', 'Binary file x matches'];
      const out = filterOutput(lines.join('\n'), { root: T }).split('\n');
      assert.deepEqual(out, [`src/app.js:5:${live[4]}`, `5:${live[4]}`, '5:pad3', `src/app.js-6-${live[5]}`, 'src/index.html:2:<p id="a">PH_INDEX_A</p>', 'src/styles.css:3:PH_OTHER_FILE', '--']);
      assert.equal(filterOutput(`${inL}:${live[inL - 1]}\n5:${live[4]}`, { root: T, file: 'src/app.js' }), `5:${live[4]}`, 'single-file, the file named');
    });
    await t.test('(f) the command line on this repository with --rev (placeholders only): a HEAD:src/app.js line that is not HEAD\'s is dropped; an unknown revision is refused with nothing printed', () => {
      const real = locateProtected({ root: ROOT }).ranges.find((r) => r.name === 'guideRealism');
      const cli = (args, input) => spawnSync(process.execPath, [path.join(ROOT, 'tools', 'protected.mjs'), '--filter', ...args], { cwd: ROOT, input, encoding: 'utf8' });
      const a = cli(['--rev', 'HEAD'], `HEAD:src/app.js:${real.start + 20}:PH_R\nHEAD:src/app.js:1:PH_S\n`);
      assert.equal(a.status, 0); assert.equal(a.stdout, '');
      const b = cli(['--rev', 'no-such-rev-n7'], `src/app.js:1:PH_T\n`);
      assert.equal(b.status, 1); assert.equal(b.stdout, ''); assert.ok(!/PH_/.test(b.stderr));
      const c = cli([], `${'0'.repeat(7)}:src/app.js:1:PH_U\n`);
      assert.equal(c.stdout, '', 'a revision\'s line with no --rev');
    });
    await t.test('(g) git diff -U0 of the working tree: a deletion far from every range is printed with --live (its old side is the index), and withheld when the side named is wrong or none is', () => {
      writeFileSync(path.join(T, 'src', 'app.js'), synthApp({ pad: 18, cut: [20, 25] }));
      const wt = tgit(T, 'diff', '-U0', '--', 'src/app.js');
      assert.ok(/^-  var end25 = 25;$/m.test(wt) && !/^\+/m.test(wt.replace(/^\+\+\+ .*$/m, '')), 'a deletion-only diff');
      assert.ok(filterOutput(wt, { root: T, live: true }).includes('-  var end25 = 25;'), '--live');
      for (const o of [{}, { rev: R2 }]) assert.ok(!filterOutput(wt, { root: T, ...o }).includes('-  var end25 = 25;'), 'withheld ' + JSON.stringify(o));
    });
  } finally { S.done(); }
});

// ------------------------------------------------------------------ N-8
// (review G2 round 4) The filter is default-deny: it prints a line only when it attributes it, with certainty, to a known
// source file whose check passes. N-6's placeholder repository, extended: a build output (dist/index.html, a scratch offline
// file and preview, each a placeholder page holding a copy of every line of the placeholder src/app.js, a placeholder ZDATA
// and a placeholder ZREALISM line), README.md and placeholder files under held-out names, copies of src/app.js (a dated
// folder, .orig, .bak, a hard link, a tracked copy src/app-copy.js) and a known tools file whose name holds a date; then R3,
// a commit that adds them. Every grep is the real grep, run in the temporary repository. Placeholders only: no line of the
// real src/app.js, README.md, held-out file or build output is read or held here.
function synthBuild(S) {
  const { T, live } = S;
  const put = (p, s) => { mkdirSync(path.dirname(path.join(T, p)), { recursive: true }); writeFileSync(path.join(T, p), s); };
  const page = live.join('\n');
  const built = ['<!doctype html>', '<html lang="en"><head><meta charset="utf-8"></head><body>', '<script>window.ZDATA={"PH_ZDATA":[1,2]};</script>',
    '<script>window.ZREALISM={"PH_ZREAL":[3,4]};</script>', '<script>', page, '</script>', '</body></html>', ''].join('\n');
  for (const p of ['dist/index.html', 'dist/zed-atlas-offline.html', 'scratch/dist-g2r3/zed-atlas-offline.html', 'scratch/dist-g2r3/preview.html']) put(p, built);
  for (const p of ['bk-2026-10-21/src/app.js', 'src/app.js.orig', 'src/app.js.bak', 'src/app-copy.js']) put(p, page);
  linkSync(path.join(T, 'src', 'app.js'), path.join(T, 'hl.js'));   // a hard link to src/app.js
  put('README.md', Array.from({ length: 80 }, (_, k) => `PH_README_${k + 1}`).join('\n') + '\n');
  put('data/reference/sars-2003-ph.csv', 'PH_HELD_DATA_1\nPH_HELD_DATA_2\n');
  put('tools/realism-v9.json', '{"PH_HELD_REALISM": 1}\n');
  // a known source file (tools/*.mjs, tracked) whose lines exercise the content checks: 1 and 6 pass; 2 holds a protected
  // line; 3 is part of one; 4 names ZREALISM; 5 matches the held-out-name scan
  put('tools/ph-2026-10-21.mjs', ['// PH_OTHER_KEEP: a known source line', `const copy = "${live[S.inL - 1]}";`, "real4 = 'PH_REAL_4",
    'const z = window.ZREALISM;', '// PH_HELD_mpox placeholder', '// PH_OTHER_END', ''].join('\n'));
  tgit(T, 'add', '-A');
  const cached = tgit(T, 'diff', '--cached', '-U0');
  tgit(T, 'commit', '-q', '-m', 'r3');
  const R3 = tgit(T, 'rev-parse', 'HEAD').trim();
  return { cached, R3, show: tgit(T, 'show', '-U0', '--format=', R3) };
}
const runIn = (T, cmd, args) => spawnSync(cmd, args, { cwd: T, encoding: 'utf8' }).stdout;
// nothing of the build outputs, documents, held-out paths or protected placeholders came through
const noLeak = (out, what) => {
  noPH(out, what);
  assert.ok(!/ZREALISM|ZDATA|sars|mpox|realism-v9|README|zed-atlas-offline|preview\.html|dist\//i.test(out), what + ': no build output, document or held-out path named');
};

test('N-8. the shared filter is default-deny (review G2 round 4): a line is printed only when it is attributed with certainty to a known source file whose check passes; build outputs, copies, documents and held-out paths never pass, whatever their path looks like, and a known file\'s line holding a protected line or ZREALISM is dropped', async (t) => {
  const S = synthRepo();
  try {
    const { T, live, inL } = S;
    const B = synthBuild(S);
    const far = `  var pad3 = 3;`;
    assert.equal(live[4], far, 'line 5 is far from every range');
    const two = ['-e', 'PH_REAL_4', '-e', 'var pad3 '];   // the protected placeholder line inL, and the far line 5
    const ci = existsSync(path.join(T, 'src', 'APP.js'));   // is this volume case-insensitive?
    const known = knownFiles(T);
    assert.deepEqual([...known.byPath.keys()].sort(), ['src/app-copy.js', 'src/app.js', 'src/index.html', 'src/styles.css', 'tools/ph-2026-10-21.mjs'], 'the known files: no build output, copy outside src/*.js, document or held-out path');

    await t.test('(1) build outputs, grep: a two-file grep of src/app.js and an offline file or dist/index.html prints none of the output\'s lines; ZREALISM never; a build output cannot be named as the file', () => {
      const pats = live.filter((l) => /PH_/.test(l)).flatMap((l) => ['-e', l.trim()]);
      for (const out of ['scratch/dist-g2r3/zed-atlas-offline.html', 'dist/index.html', 'scratch/dist-g2r3/preview.html']) {
        const raw = runIn(T, 'grep', ['-n', '-F', ...pats, 'src/app.js', out]);
        assert.ok(raw.split('\n').filter((l) => l.startsWith(out + ':')).length >= 10, 'the build output holds the placeholder copies');
        const st = {};
        const got = filterOutput(raw, { root: T, stats: st });
        noLeak(got, out); assert.equal(got, '', out);
        assert.ok(st.reasons['not a known source file (a build output, a copy, a document, a held-out or unknown path)'] >= 10, 'counted as unknown');
        assert.equal(filterOutput(runIn(T, 'grep', ['-n', 'ZREALISM=', 'src/app.js', out]), { root: T }), '', 'ZREALISM, ' + out);
        // the output grepped alone, as single-file lines with no file named: nothing it cannot attribute by content
        noLeak(filterOutput(runIn(T, 'grep', ['-n', '-e', 'PH_', '-e', 'window.Z', out]), { root: T }), out + ' alone');
        assert.throws(() => filterOutput('1:x', { root: T, file: out }), isUsage, 'a build output named as the file');
      }
    });

    await t.test('(2) build outputs, diff: git diff --no-index of an offline file, git diff --cached of the commit that adds dist/ and git show of it are withheld whole (headers too), whichever side is named; README.md and the held-out-named files likewise; a known file\'s section is printed but for its protected, ZREALISM and held-out lines', () => {
      const noIndex = spawnSync('git', ['diff', '--no-index', '-U0', '/dev/null', 'scratch/dist-g2r3/zed-atlas-offline.html'], { cwd: T, env: GIT_ENV, encoding: 'utf8' }).stdout;
      assert.ok(/PH_REAL_4/.test(noIndex) && /ZREALISM/.test(noIndex), 'the diff holds the copies');
      for (const o of [{}, { live: true }, { rev: B.R3 }]) {
        const got = filterOutput(noIndex, { root: T, ...o });
        assert.equal(got, '[file section withheld: not a known source file (a build output, a copy, a document, a held-out or unknown path)]', JSON.stringify(o));
      }
      for (const [label, diff, o] of [['git diff --cached -U0, --live', B.cached, { live: true }], ['git show -U0 --format= R3, --rev R3', B.show, { rev: B.R3 }]]) {
        assert.ok(/PH_README_70/.test(diff) && /PH_HELD_DATA_1/.test(diff) && /ZREALISM/.test(diff), label + ': the diff holds them');
        const st = {};
        const got = filterOutput(diff, { root: T, ...o, stats: st });
        noLeak(got, label);
        assert.ok(got.includes('+// PH_OTHER_KEEP: a known source line') && got.includes('+// PH_OTHER_END'), label + ': the known file\'s other lines');
        const ph = got.slice(got.indexOf('+++ b/tools/ph-2026-10-21.mjs'));
        for (const w of [`it holds a line of a protected range ± 10`, `it is part of a line of a protected range ± 10`, 'it names the realism global', 'the held-out-name scan']) assert.ok(ph.includes(`[line withheld: ${w}]`), label + ': ' + w);
        // the tracked copy src/app-copy.js is a known file: every protected line of it is dropped by the content checks
        assert.ok(got.includes('+++ b/src/app-copy.js') && got.includes(`+${far}`), label + ': the tracked copy\'s far lines');
        // ten sections are unknown files: the four build outputs, three copies, README.md and the two held-out-named files;
        // the hard link hl.js is src/app.js itself (its inode), and its section is withheld by src/app.js's check
        assert.equal(got.split('\n').filter((l) => l.startsWith('[file section withheld: not a known source file')).length, 10, label + ': ten unknown sections withheld');
        assert.ok(got.includes('[file section withheld: the protected ranges of its old side could not be located]'), label + ': the hard link, as src/app.js');
      }
      // no side named: nothing of a hunk is printed
      assert.ok(!/^[-+](?![-+])/m.test(filterOutput(B.show, { root: T })), 'no side named');
    });

    await t.test('(3) R-H\'s four attribution tricks, each with the real grep: (a) a dated copy\'s folder, (b) the path in another case, (c) a copy under another name (.orig, .bak; a tracked copy), (d) a mistyped or partial file argument; and a hard link, `..` and an absolute path, which name src/app.js itself', () => {
      const g = (...files) => runIn(T, 'grep', ['-n', ...two, ...files]);
      const st = {};
      // (a) bk-2026-10-21/src/app.js: every split is tried; the only one naming a file names the copy, which is unknown
      const a = g('src/app.js', 'bk-2026-10-21/src/app.js');
      assert.ok(a.includes(`bk-2026-10-21/src/app.js:${inL}:`), '(a) the copy\'s protected line is in the grep');
      assert.equal(filterOutput(a, { root: T, stats: st }), `src/app.js:5:${far}`, '(a)');
      // (b) src/APP.js reads src/app.js on a case-insensitive volume: it is that file (same device and inode), judged by its ranges
      const b = g('src/APP.js', 'src/index.html');
      assert.equal(filterOutput(b, { root: T }), ci ? `src/APP.js:5:${far}` : '', '(b) ' + (ci ? 'case-insensitive' : 'case-sensitive'));
      // (c) copies under other names: unknown; a tracked copy (src/app-copy.js) is known, but its protected line is dropped
      for (const copy of ['src/app.js.orig', 'src/app.js.bak']) assert.equal(filterOutput(g('src/app.js', copy), { root: T }), `src/app.js:5:${far}`, '(c) ' + copy);
      const st2 = {};
      assert.equal(filterOutput(g('src/app.js', 'src/app-copy.js'), { root: T, stats: st2 }), `src/app.js:5:${far}\nsrc/app-copy.js:5:${far}`, '(c) the tracked copy');
      assert.equal(st2.reasons['it holds a line of a protected range ± 10'], 1, '(c) by the content check');
      // (d) the file argument must name a known source file: a mistyped or partial one is a usage error; src/App.js is src/app.js
      const one = g('src/app.js');
      assert.ok(one.includes(`${inL}:`), '(d) the single-file grep holds the protected line');
      for (const file of ['src/app', 'app', 'src/app.js.orig', 'bk-2026-10-21/src/app.js', 'README.md', 'no/such/file.js']) assert.throws(() => filterOutput(one, { root: T, file }), isUsage, '(d) ' + file);
      if (ci) assert.equal(filterOutput(one, { root: T, file: 'src/App.js' }), `5:${far}`, '(d) src/App.js');
      else assert.throws(() => filterOutput(one, { root: T, file: 'src/App.js' }), isUsage, '(d) src/App.js');
      // a hard link, `..` and an absolute path name src/app.js itself
      assert.equal(filterOutput(g('hl.js', 'src/index.html'), { root: T }), `hl.js:5:${far}`, 'a hard link');
      assert.equal(filterOutput(g('src/../src/app.js', path.join(T, 'src', 'app.js')), { root: T }), `src/../src/app.js:5:${far}\n${path.join(T, 'src', 'app.js')}:5:${far}`, '`..` and an absolute path');
    });

    await t.test('(4) a line two readings attribute to two files is dropped as ambiguous; a known file whose name holds a date is read at the right split', () => {
      writeFileSync(path.join(T, 'src', 'app.js-5-x'), 'a\nPH_OTHER_AMB\n');
      const st = {};
      const amb = runIn(T, 'grep', ['-H', '-n', 'PH_OTHER_AMB', 'src/app.js-5-x']);
      assert.equal(amb.trim(), 'src/app.js-5-x:2:PH_OTHER_AMB');
      assert.equal(filterOutput(amb, { root: T, stats: st }), '');
      assert.equal(st.reasons['ambiguous: more than one reading of the line names a file'], 1);
      assert.equal(filterOutput(runIn(T, 'grep', ['-n', 'PH_OTHER', 'tools/ph-2026-10-21.mjs', 'src/styles.css']), { root: T }),
        'tools/ph-2026-10-21.mjs:1:// PH_OTHER_KEEP: a known source line\ntools/ph-2026-10-21.mjs:6:// PH_OTHER_END\nsrc/styles.css:3:.b { content: "PH_OTHER_FILE"; }');
    });

    await t.test('(5) README.md, the held-out-named files and an unknown path: no line of them passes; a known file\'s lines pass the content checks or are dropped, counted by reason', () => {
      noLeak(filterOutput(runIn(T, 'grep', ['-n', 'PH_', 'src/app.js', 'README.md', 'data/reference/sars-2003-ph.csv', 'tools/realism-v9.json']), { root: T }), 'documents and held-out paths');
      const st = {};
      const got = filterOutput(runIn(T, 'grep', ['-n', '', 'tools/ph-2026-10-21.mjs']), { root: T, file: 'tools/ph-2026-10-21.mjs', stats: st });
      assert.equal(got, '1:// PH_OTHER_KEEP: a known source line\n6:// PH_OTHER_END');
      assert.deepEqual(st.reasons, { 'it holds a line of a protected range ± 10': 1, 'it is part of a line of a protected range ± 10': 1, 'it names the realism global': 1, 'the held-out-name scan': 1 });
      // a single-file line with no file named is attributed by content, to exactly one of src/app.js and src/index.html
      assert.equal(filterOutput(`5:${far}\n${inL}:${live[inL - 1]}\n2:PH_INDEX_A`, { root: T }), `5:${far}\n2:PH_INDEX_A`);
    });

    await t.test('(6) the command line on this repository (placeholders only): a file argument that is not a known source file exits 2 with nothing printed; a dist/ diff and the lines of dist/, README.md and src/APP.js print nothing', () => {
      const cli = (args, input) => spawnSync(process.execPath, [path.join(ROOT, 'tools', 'protected.mjs'), '--filter', ...args], { cwd: ROOT, input, encoding: 'utf8' });
      for (const file of ['src/app', 'app', 'dist/index.html']) {
        const r = cli([file], '1:PH_V\n');
        assert.equal(r.status, 2, file); assert.equal(r.stdout, '', file); assert.ok(!/PH_/.test(r.stderr), file);
      }
      const d = cli(['--live'], 'diff --git a/dist/index.html b/dist/index.html\n--- a/dist/index.html\n+++ b/dist/index.html\n@@ -1 +1 @@\n-PH_W\n+PH_X\n');
      assert.equal(d.status, 0); assert.ok(!/PH_|dist\//.test(d.stdout) && d.stdout.includes('[file section withheld: '), 'the dist/ section');
      const g = cli([], 'dist/index.html:5:PH_Y\nREADME.md:70:PH_Z\nsrc/APP.js:1:PH_Q\n');
      assert.equal(g.status, 0); assert.equal(g.stdout, '');
    });
  } finally { S.done(); }
});

// N-9 (final review, SHOULD 5): the filter withholds K4's held-out preset surfaces, which hold no word of the held-out-name
// scan: the SARS-like and mpox-like presets' blurb, caveat and sources in src/sim.js and the three close-contact sentences of
// ZTerms.PATHOGEN in src/terms.js (test/fixtures/protected.json heldOutPresets), read in memory from the side judged by
// tools/en-identity.mjs's rule. (1) On placeholder sources in a temporary repository; (2) on this repository's files, by line
// number only: every line holding a surface, or 24 characters running of one, is withheld (a failure names line numbers,
// never text; assert.ok only, so no line is ever quoted).
const K4_SIM = [
  "(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ZSim = api; })(this, function () {",
  'const P = (blurb, caveat, sources) => ({ blurb, caveat, sources });',
  'const PRESETS = {',
  "  covid: P('K4PH ordinary blurb of a shown preset, printed',",
  "    'K4PH ordinary caveat of a shown preset',",
  "    ['K4PH a citation both kinds of preset carry, 2003', 'K4PH a shown source of its own']),",
  '  sars: P(',
  "    'K4PH_SURFACE_ONE: a hidden preset blurb, a placeholder',",
  "    'K4PH_SURFACE_TWO: its caveat, writ' +",
  "      'ten on two lines',",
  "    ['K4PH a citation both kinds of preset carry, 2003',",
  "      'K4PH_SURFACE_THREE: a source of its own']),",
  '  x9: Object.assign(P(',
  "    'K4PH_SURFACE_FOUR: a preset flagged by its own marker',",
  "    'K4PH short',",
  '    []), { heldOut: true }),',
  '};',
  'return { PATHOGEN: { PRESETS } };',
  '});',
  ''].join('\n');
const K4_TERMS_SRC = [
  "(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ZTerms = api; })(this, function () {",
  'const PATHOGEN = {',
  "  'setup.orders.contact': 'K4PH_SURFACE_FIVE: a close-contact sentence placeholder.',",
  "  'travel.contact': 'K4PH_SURFACE_SIX: the travel close-contact placeholder.',",
  "  'lock.contact': 'K4PH_SURFACE_SEVEN: the lockdown close-contact placeholder.',",
  "  'setup.other': 'K4PH ordinary pathogen text, shown for every preset.',",
  '};',
  'return { PATHOGEN };',
  '});',
  ''].join('\n');
const K4_TOOL = ['// K4PH_KEEP: a known tool line', 'const re = /K4PH_SURFACE_SIX: the travel close/;', '// K4PH_END', ''].join('\n');
const noK4 = (out, what) => assert.ok(!/K4PH_SURFACE/.test(out), what + ': no surface placeholder came through');

test('N-9. the shared filter withholds K4\'s held-out preset surfaces (final review): (1) placeholder presets and close-contact sentences in src/sim.js and src/terms.js, in grep and diff output, a surface split across lines and one inside a regular expression; a shown preset\'s strings and a citation both kinds carry are printed; an unreadable src/sim.js fails closed; (2) this repository\'s src/sim.js and src/terms.js, line numbers only', async (t) => {
  await t.test('(1) placeholders', () => {
    const S = synthRepo();
    try {
      const { T } = S;
      mkdirSync(path.join(T, 'tools'), { recursive: true });
      writeFileSync(path.join(T, 'src', 'sim.js'), K4_SIM); writeFileSync(path.join(T, 'src', 'terms.js'), K4_TERMS_SRC); writeFileSync(path.join(T, 'tools', 'k4-ph.mjs'), K4_TOOL);
      tgit(T, 'add', '-A'); tgit(T, 'commit', '-q', '-m', 'k4');
      const k4 = k4Texts({ sim: K4_SIM, terms: K4_TERMS_SRC });
      assert.equal(k4.length, 7, 'seven surfaces: three of the named preset (the shared citation is not one), one of the flagged preset (its 10-character caveat is not one), three sentences');
      assert.ok(k4.every((x) => /^K4PH_SURFACE_/.test(x)), 'only the surfaces');
      // grep, a file named
      const st = {};
      const sim = filterOutput(runIn(T, 'grep', ['-n', '', 'src/sim.js']), { root: T, file: 'src/sim.js', stats: st });
      noK4(sim, 'src/sim.js');
      for (const keep of ['K4PH ordinary blurb of a shown preset', 'K4PH ordinary caveat', 'K4PH a shown source', "['K4PH a citation both kinds of preset carry, 2003',", "'K4PH short',"]) assert.ok(sim.includes(keep), 'printed: ' + keep);
      assert.ok(!sim.includes("'ten on two lines'"), 'the second line of the split caveat is withheld too');
      assert.equal(st.reasons['it holds a held-out preset surface (K4)'], 5, 'five lines of src/sim.js withheld as K4');
      assert.equal(st.reasons['the held-out-name scan'], 2, 'the named preset\'s key line and the flag\'s line, by the name scan');
      const st2 = {};
      const terms = filterOutput(runIn(T, 'grep', ['-n', 'contact\\|other', 'src/terms.js']), { root: T, file: 'src/terms.js', stats: st2 });
      noK4(terms, 'src/terms.js');
      assert.ok(terms.includes("'setup.other'"), 'an ordinary pathogen string is printed');
      assert.equal(st2.reasons['it holds a held-out preset surface (K4)'], 3, 'the three close-contact sentences');
      // multi-file grep, and a surface inside a regular expression in another known file
      const st3 = {};
      const many = filterOutput(runIn(T, 'grep', ['-n', 'K4PH', 'src/sim.js', 'src/terms.js', 'tools/k4-ph.mjs']), { root: T, stats: st3 });
      noK4(many, 'multi-file');
      assert.ok(many.includes('tools/k4-ph.mjs:1:// K4PH_KEEP: a known tool line') && many.includes('tools/k4-ph.mjs:3:// K4PH_END'), 'the tool\'s other lines');
      assert.equal(st3.reasons['it holds a held-out preset surface (K4)'], 8, 'four of src/sim.js (the split caveat\'s second line holds no "K4PH"), three of src/terms.js and the regular expression');
      // grep -o of a part of a surface (its text 12 characters or more)
      assert.equal(filterOutput('3:K4PH_SURFACE_SIX: the', { root: T, file: 'src/terms.js' }), '', 'a part of a surface');
      // a diff that adds a surface line, judged against the live side
      writeFileSync(path.join(T, 'src', 'terms.js'), K4_TERMS_SRC.replace("  'setup.other'", "  'again.contact': 'K4PH_SURFACE_FIVE: a close-contact sentence placeholder.',\n  'setup.other'"));
      const d = filterOutput(runIn(T, 'git', ['diff', '-U0', '--', 'src/terms.js']), { root: T, live: true });
      noK4(d, 'the diff');
      assert.ok(d.includes('[line withheld: it holds a held-out preset surface (K4)]'), 'the added row is withheld');
      // fails closed: a src/sim.js that is there but cannot be read
      writeFileSync(path.join(T, 'src', 'sim.js'), K4_SIM.replace('const PRESETS = {', 'const PRESETS = {{'));
      assert.throws(() => filterOutput('1:// K4PH_KEEP: a known tool line', { root: T, file: 'tools/k4-ph.mjs' }), /held-out preset surfaces could not be read from src\/sim\.js/, 'fails closed');
    } finally { S.done(); }
  });
  await t.test('(2) this repository, line numbers only', () => {
    const sim = readFileSync(path.join(ROOT, 'src', 'sim.js'), 'utf8'), terms = readFileSync(path.join(ROOT, 'src', 'terms.js'), 'utf8');
    const k4 = k4Texts({ sim, terms });
    assert.ok(k4.length >= 12, `the surfaces are read (${k4.length} strings)`);
    const win = new Set();
    for (const x of k4) for (let i = 0; i + K4_WINDOW <= x.length; i++) win.add(x.slice(i, i + K4_WINDOW));
    const holds = (l) => k4.some((x) => l.includes(x)) || [...Array(Math.max(0, l.length - K4_WINDOW + 1)).keys()].some((i) => win.has(l.slice(i, i + K4_WINDOW)));
    const counts = {};
    for (const [rel, text] of [['src/sim.js', sim], ['src/terms.js', terms]]) {
      const lines = text.split('\n'), printed = [];
      let n = 0;
      lines.forEach((l, k) => {
        if (!holds(l)) return;
        n++;
        if (filterOutput(`${k + 1}:${l}`, { file: rel }) !== '') printed.push(k + 1);
      });
      assert.ok(printed.length === 0, `${rel}: lines holding a surface printed: ${printed.join(', ')}`);
      counts[rel] = n;
    }
    assert.ok(counts['src/sim.js'] >= 8 && counts['src/terms.js'] >= 3, `lines checked: ${JSON.stringify(counts)}`);
    // the three ZTerms keys' own lines, found by key in memory
    const tl = terms.split('\n');
    for (const key of K4_TERMS) {
      const at = tl.findIndex((l) => l.includes(`'${key}'`) && /:\s*['"`]/.test(l));
      assert.ok(at >= 0, `${key}: its line is found`);
      assert.ok(filterOutput(`${at + 1}:${tl[at]}`, { file: 'src/terms.js' }) === '', `${key}: line ${at + 1} is withheld`);
    }
  });
});
