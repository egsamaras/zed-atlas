// Readiness tests (package 12, docs/package-12-plan.md §3.5, §3.7, §4.6, §4.7 and §8; builder O): N-1 the protected ranges,
// N-2 the storage lint, N-3 the page's end marker and its boot guard; review G2 round 1 added N-0, the syntax pre-check and
// its guard, and N-4, K4's screenshot guard; review G2 round 2 added N-5, that the pre-check runs first. src/app.js is
// read in memory only: nothing is printed but pass or fail, range and declaration names and line numbers (the protected
// ranges are hashed by tools/protected.mjs and skipped by the lint, never printed). src/app.js is compiled and run only
// through tools/protected.mjs's guard (compileGuarded, runGuarded): a SyntaxError's stack, and a runtime error's under
// vm's default displayErrors, carries the offending source line, which can lie inside a protected range, so a failure
// names the error and its line number only, never its message or stack. Under 5 s.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkProtected, locateProtected, scanBrackets, OUTSIDE, FIXTURE, compileGuarded, runGuarded, guardNote, checkSyntax, syntaxNote, trimmedApp } from '../tools/protected.mjs';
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
  assert.ok(got.ranges.length >= 3, 'the three ranges of plan §4.7');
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
// (review G2 round 1, finding 2) K4 (a), plan §4.6: every screenshot hides #g-real and the held-out preset surfaces by the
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
