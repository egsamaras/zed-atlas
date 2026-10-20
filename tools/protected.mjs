#!/usr/bin/env node
// tools/protected.mjs (package 12, plan §4.7): the protected ranges of src/app.js, located by name and token on every call
// (never by a line number), and the one shared output filter.
//
//   node tools/protected.mjs                 checks each range's sha256 against test/fixtures/protected.json, that gTable,
//                                            gSec and GUIDE_SECTIONS_ALL lie wholly outside every range, and that the first
//                                            top-level declaration after gTable's end is the recorded one. Prints pass or
//                                            fail (with range or check names only), never source text.
//   node tools/protected.mjs --ranges        prints each range's name and line numbers only.
//   node tools/protected.mjs --filter [file] reads grep or diff output on stdin and prints it without (a) any src/app.js
//                                            line within a protected range ± 10 lines, (b) any src/index.html line that
//                                            the count-only held-out-name scan flags, (c) any line it cannot parse. Grep
//                                            output may be single-file (`NN:` / `NN-`, which belong to `file` when given,
//                                            else are judged by both rules) or multi-file (`path:NN:` / `path-NN-`);
//                                            `git diff -U0` output is filtered by hunk (a hunk overlapping a range ± 10,
//                                            on either side, is dropped whole). The ranges are re-located from the live
//                                            files on every call, so the filter never goes stale.
//
// The ranges (plan §4.7):
//   guideRealism    from the line after gTable's closing line to the line before `function guideRegions`;
//   guideHTML.g-real   the `gSec('g-real'` call in guideHTML (its whole lines);
//   guideHTMLPg.g-real the `gSec('g-real'` call in guideHTMLPg (package 11's pathogen "what was checked" body) and every
//                      top-level function of src/app.js that call names, other than the shared helpers listed in
//                      SHARED (they are the guide's general helpers, not the body).
// Exports locateProtected() and filterOutput() for test/readiness.test.mjs (N-1, N-2) and tools/en-identity.mjs.

import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const APP = 'src/app.js';
export const INDEX = 'src/index.html';
export const FIXTURE = 'test/fixtures/protected.json';
export const MARGIN = 10;
// The count-only held-out-name scan of plan §4.6 (it flags lines; it never prints them).
export const HELD_OUT_SCAN = /sars|mpox|held/i;
// Declarations that must lie wholly outside every range (plan §4.7, N-1).
export const OUTSIDE = Object.freeze(['gTable', 'gSec', 'GUIDE_SECTIONS_ALL']);
// The guide's shared helpers a section call may name without their bodies becoming part of the section.
export const SHARED = Object.freeze(['gSec', 'gTable', 'gRow', 'esc', 'escHtml', 'fmt', 'fmtInt', 'fmtPct', 'T', 'L', 'tt']);

const sha256 = (s) => createHash('sha256').update(s).digest('hex');

// ---- a small JavaScript scanner: brackets and semicolons outside strings, templates, comments and regular expressions
const RE_AFTER = new Set(['return', 'typeof', 'case', 'in', 'of', 'delete', 'void', 'throw', 'new', 'else', 'do', 'yield', 'await', 'instanceof']);
export function scanBrackets(s) {
  const n = s.length;
  const events = [];             // {c, i, d}: an opening or closing bracket or a semicolon, its offset and depth
  const match = new Map();       // opening offset -> closing offset
  const open = [];               // stack of opening offsets (code brackets and template `${`)
  const frames = [{ tpl: false }];
  let last = '', word = '', i = 0;
  const regexOk = () => last === '' || '(,=:[!&|?{};+-*%<>~^'.includes(last) || (last === 'w' && RE_AFTER.has(word));
  const fail = (what) => { throw new Error(`${APP}: the scanner met ${what} at offset ${i}`); };
  while (i < n) {
    const top = frames[frames.length - 1], c = s[i], d = s[i + 1];
    if (top.tpl) {
      if (c === '\\') { i += 2; continue; }
      if (c === '`') { frames.pop(); i++; last = '"'; continue; }
      if (c === '$' && d === '{') { open.push(i + 1); events.push({ c: '{', i: i + 1, d: open.length }); frames.push({ tpl: false, expr: true, base: open.length }); i += 2; last = '{'; continue; }
      i++; continue;
    }
    if (c === '/' && d === '/') { while (i < n && s[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { const e = s.indexOf('*/', i + 2); if (e < 0) fail('an unterminated comment'); i = e + 2; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < n && s[j] !== c) { if (s[j] === '\\') j++; else if (s[j] === '\n') fail('an unterminated string'); j++; }
      i = j + 1; last = '"'; continue;
    }
    if (c === '`') { frames.push({ tpl: true }); i++; continue; }
    if (c === '/' && regexOk()) {
      let j = i + 1;
      for (let cls = false; j < n && (s[j] !== '/' || cls); j++) { if (s[j] === '\\') j++; else if (s[j] === '[') cls = true; else if (s[j] === ']') cls = false; else if (s[j] === '\n') fail('an unterminated regular expression'); }
      j++;
      while (j < n && /[a-z]/.test(s[j])) j++;
      i = j; last = 'r'; continue;
    }
    if (/[A-Za-z_$]/.test(c) || c.charCodeAt(0) > 127) {
      let j = i + 1;
      while (j < n && (/[\w$]/.test(s[j]) || (s.charCodeAt(j) > 127 && !/\s/.test(s[j])))) j++;
      word = s.slice(i, j); i = j; last = 'w'; continue;
    }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(d))) {
      let j = i + 1;
      while (j < n && /[\w.]/.test(s[j])) j++;
      i = j; last = '0'; continue;
    }
    if (c === '(' || c === '[' || c === '{') { open.push(i); events.push({ c, i, d: open.length }); i++; last = c; continue; }
    if (c === ')' || c === ']' || c === '}') {
      if (c === '}' && top.expr && open.length === top.base) {
        // the end of a template literal's `${…}`: back to the template text
        const o = open.pop(); match.set(o, i); events.push({ c, i, d: open.length + 1 }); frames.pop(); i++; continue;
      }
      if (!open.length) fail(`an unmatched "${c}"`);
      const o = open.pop(); match.set(o, i); events.push({ c, i, d: open.length + 1 }); i++; last = c; continue;
    }
    if (c === ';') { events.push({ c, i, d: open.length }); i++; last = c; continue; }
    i++; last = c;
  }
  if (frames.length !== 1 || open.length) fail('an unterminated block or template literal');
  return { events, match };
}

// ---- locating the ranges
function lineStarts(s) {
  const a = [0];
  for (let i = 0; i < s.length; i++) if (s[i] === '\n') a.push(i + 1);
  return a;
}
function lineOf(starts, off) {
  let lo = 0, hi = starts.length - 1;
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (starts[m] <= off) lo = m; else hi = m - 1; }
  return lo + 1;
}
const TOP_DECL = /^ {2}(?:async\s+)?(?:function\*?\s+|const\s+|let\s+|var\s+|class\s+)([A-Za-z_$][\w$]*)/;

export function locateProtected({ root = ROOT, src } = {}) {
  const s = src ?? readFileSync(path.join(root, APP), 'utf8');
  const lines = s.split('\n');
  const starts = lineStarts(s);
  const { events, match } = scanBrackets(s);
  const firstEventAfter = (off, c) => events.find((e) => e.i >= off && e.c === c);
  const problems = [];
  const once = (re, what) => {
    const all = [...s.matchAll(re)];
    if (all.length !== 1) { problems.push(`${what}: found ${all.length} times, expected once`); return null; }
    return all[0].index;
  };
  // A top-level declaration's extent, as offsets: a function's body, or a const's statement up to its semicolon.
  const declEnd = (at, kind) => {
    if (kind === 'function') {
      const p = firstEventAfter(at, '(');
      const b = p && firstEventAfter(match.get(p.i) + 1, '{');
      return b ? match.get(b.i) : null;
    }
    // the bracket depth at the declaration, from the last event before it
    const eq = s.indexOf('=', at);
    let base = 0;
    for (const e of events) {
      if (e.i >= at) break;
      base = '([{'.includes(e.c) ? e.d : e.c === ';' ? e.d : e.d - 1;
    }
    const semi = events.find((e) => e.i > eq && e.c === ';' && e.d === base);
    const closer = events.find((e) => e.i > eq && ')]}'.includes(e.c) && e.d === base);   // the enclosing block ends first
    if (closer && (!semi || closer.i < semi.i)) return null;
    return semi ? semi.i : null;
  };
  const extent = (name, kind, re) => {
    const off = once(re, name);
    if (off == null) return null;
    const end = declEnd(off, kind);
    if (end == null) { problems.push(`${name}: its end was not found`); return null; }
    return { name, start: lineOf(starts, off), end: lineOf(starts, end), off, endOff: end };
  };
  const gTable = extent('gTable', 'const', /^ {2}const gTable\b/gm);
  const gSec = extent('gSec', 'const', /^ {2}const gSec\b/gm);
  const sections = extent('GUIDE_SECTIONS_ALL', 'const', /^ {2}const GUIDE_SECTIONS_ALL\b/gm);
  const regionsOff = once(/^ {2}function guideRegions\b/gm, 'function guideRegions');
  const guideHTML = extent('guideHTML', 'function', /^ {2}function guideHTML\(/gm);
  const guideHTMLPg = extent('guideHTMLPg', 'function', /^ {2}function guideHTMLPg\(/gm);

  const ranges = [];
  let firstDecl = null;
  if (gTable && regionsOff != null) {
    const start = gTable.end + 1, end = lineOf(starts, regionsOff) - 1;
    if (end < start) problems.push('guideRealism: the range is empty');
    else {
      ranges.push({ name: 'guideRealism', start, end });
      for (let k = start; k <= end && !firstDecl; k++) { const m = TOP_DECL.exec(lines[k - 1]); if (m) firstDecl = m[1]; }
    }
  }
  // A section call: `gSec('g-real'` inside a builder, from its opening parenthesis to the matching one, as whole lines.
  const sectionCall = (fn) => {
    if (!fn) return null;
    const body = s.slice(fn.off, fn.endOff + 1);
    const hits = [...body.matchAll(/gSec\('g-real'/g)];
    if (hits.length !== 1) { problems.push(`${fn.name}: gSec('g-real' found ${hits.length} times, expected once`); return null; }
    const at = fn.off + hits[0].index + 'gSec'.length;
    const close = match.get(at);
    if (close == null) { problems.push(`${fn.name}: the g-real call's end was not found`); return null; }
    return { start: lineOf(starts, at), end: lineOf(starts, close), text: s.slice(at, close + 1) };
  };
  const real = sectionCall(guideHTML);
  if (real) ranges.push({ name: 'guideHTML.g-real', start: real.start, end: real.end });
  const realPg = sectionCall(guideHTMLPg);
  const helpers = [];
  if (realPg) {
    ranges.push({ name: 'guideHTMLPg.g-real', start: realPg.start, end: realPg.end });
    // Every top-level function the call names (other than the shared helpers) builds the body: protect it whole.
    const called = new Set([...realPg.text.matchAll(/(?<![\w$.])([A-Za-z_$][\w$]*)\s*\(/g)].map((m) => m[1]));
    for (const name of [...called].sort()) {
      if (SHARED.includes(name)) continue;
      const fre = new RegExp(`^ {2}(?:async\\s+)?function\\s+${name}\\(`, 'gm');
      const cre = new RegExp(`^ {2}const ${name}\\s*=`, 'gm');
      const isFn = fre.test(s), isConst = cre.test(s);
      if (!isFn && !isConst) continue;
      const e = extent(name, isFn ? 'function' : 'const', new RegExp((isFn ? fre : cre).source, 'gm'));
      if (e) { helpers.push(name); ranges.push({ name: `guideHTMLPg.g-real/${name}`, start: e.start, end: e.end }); }
    }
  }
  for (const r of ranges) r.sha256 = sha256(lines.slice(r.start - 1, r.end).join('\n'));
  const outside = [gTable, gSec, sections].filter(Boolean).map((d) => ({ name: d.name, start: d.start, end: d.end }));
  for (const d of outside) {
    for (const r of ranges) if (!(d.end < r.start || d.start > r.end)) problems.push(`${d.name} overlaps ${r.name}`);
  }
  return { ranges, outside, firstDecl, helpers, problems, lines: lines.length };
}

// ---- the filter
export function heldOutFlaggedLines(text) {
  const set = new Set();
  text.split('\n').forEach((l, k) => { if (HELD_OUT_SCAN.test(l)) set.add(k + 1); });
  return set;
}

export function filterOutput(input, { root = ROOT, file = null } = {}) {
  const { ranges, problems } = locateProtected({ root });
  if (problems.length || !ranges.length) throw new Error('the protected ranges could not be located: ' + problems.join('; '));
  const near = (n) => ranges.some((r) => n >= r.start - MARGIN && n <= r.end + MARGIN);
  const flagged = heldOutFlaggedLines(readFileSync(path.join(root, INDEX), 'utf8'));
  const norm = (p) => path.normalize(String(p).replace(/^[ab]\//, '').replace(/^\.\//, ''));
  const isApp = (p) => norm(p) === APP || norm(p).endsWith('/' + APP) || path.resolve(root, norm(p)) === path.join(root, APP);
  const isIndex = (p) => norm(p) === INDEX || norm(p).endsWith('/' + INDEX) || path.resolve(root, norm(p)) === path.join(root, INDEX);
  const keepLine = (p, n, text) => {
    if (p == null) {                       // a single-file grep: the file given, else both rules
      if (file) return keepLine(file, n, text);
      return !near(n) && !flagged.has(n) && !HELD_OUT_SCAN.test(text);
    }
    if (isApp(p)) return !near(n);
    if (isIndex(p)) return !flagged.has(n) && !HELD_OUT_SCAN.test(text);
    return true;
  };
  const rows = input.split('\n');
  if (rows.length && rows[rows.length - 1] === '') rows.pop();
  const out = [];
  if (rows.some((l) => /^diff --git /.test(l) || /^@@ -\d+(,\d+)? \+\d+(,\d+)? @@/.test(l))) {
    // diff mode: per file, per hunk; the new side is the live tree, the old side is mapped back through the hunks
    let cur = null, hunk = null;
    const files = [];
    for (const l of rows) {
      if (/^diff --git /.test(l)) { cur = { head: [l], hunks: [], path: null }; files.push(cur); hunk = null; continue; }
      if (!cur) { cur = { head: [], hunks: [], path: null }; files.push(cur); }
      const h = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(l);
      if (h) { hunk = { a: +h[1], b: h[2] == null ? 1 : +h[2], c: +h[3], d: h[4] == null ? 1 : +h[4], rows: [l] }; cur.hunks.push(hunk); continue; }
      if (hunk) { hunk.rows.push(l); continue; }
      cur.head.push(l);
      const m = /^\+\+\+ (?:b\/)?(.+)$/.exec(l) || /^--- (?:a\/)?(.+)$/.exec(l);
      if (m && m[1] !== '/dev/null') cur.path = m[1];
    }
    for (const f of files) {
      out.push(...f.head);
      const app = f.path && isApp(f.path), index = f.path && isIndex(f.path);
      let shift = 0;   // new line - old line, from the hunks before this one
      for (const h of f.hunks) {
        let keep = true;
        if (app) {
          const newSpan = h.d > 0 ? [h.c, h.c + h.d - 1] : [h.c, h.c];
          const oldSpan = h.b > 0 ? [h.a + shift, h.a + h.b - 1 + shift] : [h.a + shift, h.a + shift];
          const hits = ([x, y]) => ranges.some((r) => !(y < r.start - MARGIN || x > r.end + MARGIN));
          if (hits(newSpan) || hits(oldSpan)) keep = false;
        }
        shift += h.d - h.b;
        if (!keep) { out.push(`@@ hunk withheld: within ${MARGIN} lines of a protected range @@`); continue; }
        for (const l of h.rows) {
          if (index && HELD_OUT_SCAN.test(l)) { out.push('[line withheld: held-out-name scan]'); continue; }
          if (f.path == null && HELD_OUT_SCAN.test(l)) { out.push('[line withheld: held-out-name scan]'); continue; }
          out.push(l);
        }
      }
    }
    return out.join('\n');
  }
  for (const l of rows) {
    if (l === '--') { out.push(l); continue; }
    let m = /^(\d+)([:-])(.*)$/.exec(l);
    if (m) { if (keepLine(null, +m[1], m[3])) out.push(l); continue; }
    m = /^(.+?)([:-])(\d+)\2(.*)$/.exec(l);
    if (m) { if (keepLine(m[1], +m[3], m[4])) out.push(l); continue; }
    // a line it cannot parse (a `grep -c` count, a binary-file notice, anything else) is dropped
  }
  return out.join('\n');
}

// ---- the check
export function checkProtected({ root = ROOT } = {}) {
  const fails = [];
  let fixture = null;
  try { fixture = JSON.parse(readFileSync(path.join(root, FIXTURE), 'utf8')); } catch (e) { fails.push(`${FIXTURE} is missing or unreadable`); }
  const got = locateProtected({ root });
  fails.push(...got.problems);
  if (fixture) {
    const want = new Map((fixture.ranges || []).map((r) => [r.name, r.sha256]));
    const have = new Map(got.ranges.map((r) => [r.name, r.sha256]));
    for (const [name, h] of want) { if (!have.has(name)) fails.push(`${name}: not found`); else if (have.get(name) !== h) fails.push(`${name}: changed`); }
    for (const name of have.keys()) if (!want.has(name)) fails.push(`${name}: not in the fixture`);
    if (got.firstDecl !== fixture.firstDeclarationInGuideRealismRange) fails.push('the first top-level declaration after gTable is not the recorded one');
  }
  return { ok: fails.length === 0, fails, ranges: got.ranges.length };
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const args = process.argv.slice(2);
  try {
    if (args[0] === '--ranges') {
      const { ranges, outside, problems } = locateProtected();
      for (const r of ranges) console.log(`${r.name} ${r.start}-${r.end}`);
      for (const d of outside) console.log(`(outside) ${d.name} ${d.start}-${d.end}`);
      if (problems.length) { console.log('protected: fail: ' + problems.join('; ')); process.exit(1); }
    } else if (args[0] === '--filter') {
      const chunks = [];
      for await (const c of process.stdin) chunks.push(c);
      const text = Buffer.concat(chunks).toString('utf8');
      const out = filterOutput(text, { file: args[1] || null });
      if (out) process.stdout.write(out + '\n');
    } else if (!args.length) {
      const r = checkProtected();
      console.log(r.ok ? `protected: pass (${r.ranges} ranges)` : `protected: fail: ${r.fails.join('; ')}`);
      process.exit(r.ok ? 0 : 1);
    } else {
      console.error('usage: node tools/protected.mjs [--ranges | --filter [file]]');
      process.exit(2);
    }
  } catch (e) {
    console.log('protected: fail: ' + (e && e.message ? e.message.split('\n')[0] : e));
    process.exit(1);
  }
}
