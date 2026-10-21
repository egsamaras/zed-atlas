#!/usr/bin/env node
// tools/protected.mjs (package 12, plan §4.7): the protected ranges of src/app.js, located by name and token on every call
// (never by a line number), and the one shared output filter.
//
//   node tools/protected.mjs                 first checks that src/app.js compiles, as it is and as the build inlines it
//                                            (the guarded syntax pre-check below: a failure names the error and its line
//                                            number only), then each range's sha256 against test/fixtures/protected.json,
//                                            that gTable, gSec and GUIDE_SECTIONS_ALL lie wholly outside every range, and
//                                            that the first top-level declaration after gTable's end is the recorded one.
//                                            Prints pass or fail (with range or check names and line numbers only), never
//                                            source text. Run it after every edit of src/app.js and before any test file
//                                            or smoke run (review G2 round 1); npm test runs it first, and
//                                            test/build.test.mjs runs the syntax pre-check before any of its tests (review
//                                            G2 round 2).
//   node tools/protected.mjs --ranges        prints each range's name and line numbers only.
//   node tools/protected.mjs --filter [--live | --rev <rev>] [file]
//                                            reads grep or diff output on stdin and prints it without (a) any src/app.js
//                                            line within a protected range ± 10 lines, (b) any src/index.html line that
//                                            the count-only held-out-name scan flags, (c) any line it cannot parse. The
//                                            ranges are re-located on every call, from the live files or, with --rev,
//                                            from that revision's (read in memory), so the filter never goes stale.
//     Grep output: single-file (`NN:` / `NN-`, which belong to `file` when given) or multi-file (`path:NN:` /
//       `path-NN-`, and git grep's `<rev>:path:NN:`). Every src/app.js or src/index.html line (any path whose last part is
//       app.js or index.html counts) must be that file's line NN, or part of it (grep -o), in the source judged: the live
//       file, or --rev's; a line that is not is dropped, so output from another revision or an old copy, numbered
//       differently, never passes on the live numbering. A single-file line with no `file` is kept only if it is the live
//       src/app.js's or src/index.html's line NN (or part of it) and passes both rules. git grep's lines of a revision
//       (`<rev>:src/app.js:NN:`) are dropped unless --rev names that revision.
//     Diff output (`git diff`, `git show` and `git log -p` with -U0; BSD and GNU `diff -U0`): filtered by hunk. A hunk
//       overlapping a range ± 10 on either side is withheld whole; git's function-context heading after `@@ … @@` is
//       never printed. A src/app.js hunk is printed only when the caller names the diff's new side: --live (the working
//       tree: `git diff -U0 [<rev>] -- src/app.js`, `diff -U0 <copy> src/app.js`) or --rev <rev> (`git show -U0
//       --format= <rev> -- src/app.js`, `git diff -U0 <revA> <rev> -- src/app.js`). The '+' rows are checked against
//       that side and the old side is rebuilt from it through the hunks, its ranges located too; a hunk that only deletes
//       lines is printed only when that old side is one git holds (for --live the index or HEAD, for --rev a parent of
//       the revision). Headers are parsed with BSD diff's tab and timestamp, and a hunk with no file header is judged as
//       src/app.js (and by the held-out-name scan). In `git log -p` each commit's diff has its own new side, and a file
//       section whose '+' rows are not the named side's lines is withheld whole, so history goes one commit at a time:
//       `git show -U0 --format= <rev> -- src/app.js | node tools/protected.mjs --filter --rev <rev>`.
//     Mixed input (a diff plus lines that are no diff's: grep lines, a commit's header or message, a hunk shorter or
//       longer than its header) is refused whole: nothing of it is printed, the reason goes to stderr, the exit is 1.
//       Withheld counts go to stderr. (Review G2 round 3, both findings.)
//
// The ranges (plan §4.7):
//   guideRealism    from the line after gTable's closing line to the line before `function guideRegions`;
//   guideHTML.g-real   the `gSec('g-real'` call in guideHTML (its whole lines);
//   guideHTMLPg.g-real the `gSec('g-real'` call in guideHTMLPg (package 11's pathogen "what was checked" body) and every
//                      top-level function of src/app.js that call names, other than the shared helpers listed in
//                      SHARED (they are the guide's general helpers, not the body).
// Exports locateProtected() and filterOutput() for test/readiness.test.mjs (N-1, N-2, N-6, N-7), and the
// guarded compile and run (compileGuarded, runGuarded, checkSyntax, guardNote, syntaxNote, trimmedApp) for the syntax
// pre-check, N-3 and test/build.test.mjs.
//
// Why the guard (review G2 round 1, finding 1): V8 attaches the offending source line to a SyntaxError's stack, and, with
// vm's default displayErrors, to a runtime error's; node:test prints that stack on a failure, and an error is often reported
// at the next token, which can lie inside a protected range. So src/app.js is only ever compiled or run here inside
// try/catch, and a failure reports the error's name and its line number in src/app.js, never its message (which can quote
// code) or its stack.

import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { trimScript, escapeScript } from '../build.mjs';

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

// The filter refuses its whole input (prints none of it) by throwing this; the message names the reason only, never input.
export class FilterRefusal extends Error {
  constructor(why) { super(why); this.name = 'FilterRefusal'; }
}

// `--filter`'s arguments: [--live | --rev <rev>] [file]. A usage error is a FilterRefusal with `usage` set.
export function parseFilterArgs(argv) {
  const o = { file: null, live: false, rev: null };
  const usage = (why) => Object.assign(new FilterRefusal(why), { usage: true });
  for (let k = 0; k < argv.length; k++) {
    const a = argv[k];
    if (a === '--live') o.live = true;
    else if (a === '--rev') { o.rev = argv[++k]; if (!o.rev) throw usage('--rev needs a revision'); }
    else if (a.startsWith('--rev=')) { o.rev = a.slice(6); if (!o.rev) throw usage('--rev needs a revision'); }
    else if (a.startsWith('-')) throw usage('unknown option ' + a);
    else if (o.file == null) o.file = a;
    else throw usage('one file at most');
  }
  if (o.live && o.rev) throw usage('--live and --rev name different new sides: give one');
  return o;
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
// The lines a diff holds outside its hunks (git diff, git show --format=, git log -p --format=, BSD and GNU diff -U0).
const DIFF_HEAD = /^(?:diff |index |new file mode |deleted file mode |old mode |new mode |similarity index |dissimilarity index |rename from |rename to |copy from |copy to |Binary files |Only in |--- |\+\+\+ )/;

// git, read only and in memory; nothing it prints reaches the output.
const gitRead = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
function commitOf(root, rev) {
  if (typeof rev !== 'string' || !/^[^-\s]\S*$/.test(rev)) return null;
  try { return gitRead(root, ['rev-parse', '--verify', '--quiet', `${rev}^{commit}`]).trim() || null; } catch { return null; }
}
function fileAt(root, spec) {
  try { return gitRead(root, ['show', spec]); } catch { return null; }
}
// a text's lines, without the empty piece after its final line break
function textLines(text) {
  const a = String(text).split('\n');
  if (a.length && a[a.length - 1] === '') a.pop();
  return a;
}
const sameLines = (a, b) => a.length === b.length && a.every((l, k) => l === b[k]);
// Is `text` line n of `lines`, or part of it (grep -o)?
const lineHas = (lines, n, text) => !!lines && n >= 1 && n <= lines.length && lines[n - 1].includes(text);

// The source the filter judges against: the live files, or a revision's (`commit`). The ranges are located on every call.
function sourceOf(root, commit) {
  const appText = commit ? fileAt(root, `${commit}:${APP}`) : readFileSync(path.join(root, APP), 'utf8');
  const indexText = commit ? fileAt(root, `${commit}:${INDEX}`) : readFileSync(path.join(root, INDEX), 'utf8');
  const label = commit ? `${commit.slice(0, 7)}:${APP}` : `the live ${APP}`;
  if (appText == null) throw new FilterRefusal(`${label} could not be read`);
  const { ranges, problems } = locateProtected({ src: appText });
  if (problems.length || !ranges.length) throw new Error(`the protected ranges could not be located${commit ? ' in ' + label : ''}: ` + problems.join('; '));
  return { commit, label, ranges, app: textLines(appText), index: indexText == null ? null : textLines(indexText),
    flagged: indexText == null ? new Set() : heldOutFlaggedLines(indexText) };
}

// A diff's old side, rebuilt from its new side through its hunks (in order; '+' and ' ' rows are the new side's lines c..,
// '-' and ' ' rows the old side's a..). Null when a hunk is cut short, out of order, or its new-side rows are not the
// source's lines at those numbers: the diff is then not of that source.
function oldSide(newLines, hunks) {
  const old = [];
  let pos = 0;
  for (const h of hunks) {
    if (h.cut) return null;
    const plus = h.rows.filter((r) => r[0] === '+' || r[0] === ' ').map((r) => r.slice(1));
    const minus = h.rows.filter((r) => r[0] === '-' || r[0] === ' ').map((r) => r.slice(1));
    if (plus.length !== h.d || minus.length !== h.b) return null;
    const at = h.d > 0 ? h.c - 1 : h.c;   // the 0-based index of the hunk's first new line, or where its old lines go
    if (at < pos || at + h.d > newLines.length) return null;
    while (pos < at) old.push(newLines[pos++]);
    for (let k = 0; k < h.d; k++) if (newLines[at + k] !== plus[k]) return null;
    if (old.length !== (h.b > 0 ? h.a - 1 : h.a)) return null;
    old.push(...minus);
    pos = at + h.d;
  }
  while (pos < newLines.length) old.push(newLines[pos++]);
  return old;
}

// Splits diff output into files and hunks, counting each hunk's rows against its header. Throws a FilterRefusal for any
// line that is no diff's (mixed input) and for a hunk that holds a row its header does not count.
function parseDiff(rows) {
  const files = [];
  let cur = null, hunk = null;
  const open = () => { cur = { head: [], hunks: [], paths: [], minus: false }; files.push(cur); };
  const headPath = (s) => { let p = s.replace(/\t.*$/, ''); if (/^".*"$/.test(p)) p = p.slice(1, -1); return p; };
  for (const l of rows) {
    if (hunk && (hunk.oldLeft > 0 || hunk.newLeft > 0)) {
      const c = l[0];
      if (c === '\\') { hunk.rows.push(l); continue; }
      if (c === ' ' && hunk.oldLeft > 0 && hunk.newLeft > 0) { hunk.oldLeft--; hunk.newLeft--; hunk.rows.push(l); continue; }
      if (c === '-' && hunk.oldLeft > 0) { hunk.oldLeft--; hunk.rows.push(l); continue; }
      if (c === '+' && hunk.newLeft > 0) { hunk.newLeft--; hunk.rows.push(l); continue; }
      throw new FilterRefusal('mixed input: a line inside a diff hunk that its header does not count');
    }
    if (hunk && l[0] === '\\') { hunk.rows.push(l); continue; }   // "\ No newline at end of file" after the last row
    hunk = null;
    const h = HUNK.exec(l);
    if (h) {
      if (!cur) open();
      const b = h[2] == null ? 1 : +h[2], d = h[4] == null ? 1 : +h[4];
      hunk = { a: +h[1], b, c: +h[3], d, rows: [], oldLeft: b, newLeft: d, cut: false,
        header: `@@ -${h[1]}${h[2] == null ? '' : ',' + h[2]} +${h[3]}${h[4] == null ? '' : ',' + h[4]} @@` };
      cur.hunks.push(hunk);
      continue;
    }
    if (l === '') continue;   // a blank line between files
    if (!DIFF_HEAD.test(l)) throw new FilterRefusal('mixed input: a line outside every diff hunk that is no diff header');
    if (/^diff /.test(l) || !cur || cur.hunks.length || (/^--- /.test(l) && cur.minus)) open();
    cur.head.push(l);
    if (/^--- /.test(l)) { cur.minus = true; cur.paths.push(headPath(l.slice(4))); }
    else if (/^\+\+\+ /.test(l)) cur.paths.push(headPath(l.slice(4)));
    else if (/^(?:rename|copy) (?:from|to) /.test(l)) cur.paths.push(l.replace(/^(?:rename|copy) (?:from|to) /, ''));
    else if (/^diff /.test(l)) cur.paths.push(...l.slice(5).split(' ').filter((t) => t && !t.startsWith('-')).map((t) => t.replace(/^"|"$/g, '')));
  }
  if (hunk && (hunk.oldLeft > 0 || hunk.newLeft > 0)) hunk.cut = true;   // the input ends inside a hunk
  for (const f of files) f.paths = f.paths.filter((p) => p && p !== '/dev/null');
  return files;
}

export function filterOutput(input, { root = ROOT, file = null, live = false, rev = null, stats = null } = {}) {
  if (live && rev) throw new FilterRefusal('--live and --rev name different new sides: give one');
  const st = stats || {};
  st.withheld = 0; st.reasons = {};
  const drop = (why) => { st.withheld++; st.reasons[why] = (st.reasons[why] || 0) + 1; return false; };
  const commit = rev ? commitOf(root, rev) : null;
  if (rev && !commit) throw new FilterRefusal(`--rev ${String(rev).slice(0, 60)}: not a commit of this repository`);
  const norm = (p) => path.normalize(String(p).replace(/^[ab]\//, '').replace(/^\.\//, ''));
  const isApp = (p) => norm(p) === APP || norm(p).endsWith('/' + APP) || path.resolve(root, norm(p)) === path.join(root, APP);
  const isIndex = (p) => norm(p) === INDEX || norm(p).endsWith('/' + INDEX) || path.resolve(root, norm(p)) === path.join(root, INDEX);
  const last = (p) => norm(p).split('/').pop();
  // any file whose last part is app.js or index.html is judged as src/app.js or src/index.html (an old copy, a scratch tree)
  const kindOf = (p) => (isApp(p) || last(p) === 'app.js' ? 'app' : isIndex(p) || last(p) === 'index.html' ? 'index' : null);
  const near = (src, n) => src.ranges.some((r) => n >= r.start - MARGIN && n <= r.end + MARGIN);
  const hits = (ranges, [x, y]) => ranges.some((r) => !(y < r.start - MARGIN || x > r.end + MARGIN));
  const rows = input.split('\n');
  if (rows.length && rows[rows.length - 1] === '') rows.pop();
  const out = [];

  if (rows.some((l) => /^diff /.test(l) || HUNK.test(l))) {
    // ---- diff mode
    const files = parseDiff(rows);
    let base;   // the named new side, read once when a src/app.js diff needs it
    const baseOf = () => (base === undefined ? (base = live || commit ? sourceOf(root, commit) : null) : base);
    // the old sides git holds for that new side: for --live the index and HEAD; for --rev the revision's parents
    let known;
    const knownOld = () => {
      if (known) return known;
      const specs = [];
      if (commit) {
        let parents = [];
        try { parents = gitRead(root, ['rev-list', '--parents', '-n', '1', commit]).trim().split(/\s+/).slice(1); } catch { parents = []; }
        for (const p of parents) specs.push(`${p}:${APP}`);
      } else specs.push(`:${APP}`, `HEAD:${APP}`);
      known = specs.map((s) => fileAt(root, s)).filter((t) => t != null).map(textLines);
      return known;
    };
    for (const f of files) {
      out.push(...f.head);
      const kinds = new Set(f.paths.map(kindOf).filter(Boolean));
      const unknown = f.hunks.length > 0 && f.paths.length === 0;   // hunks whose file headers were cut off
      const app = unknown || kinds.has('app');
      const scan = unknown || kinds.has('index');
      let whole = null, oldRanges = null, oldLines = null;
      if (app && f.hunks.length) {
        const src = baseOf();
        if (!src) whole = 'a src/app.js diff needs its new side named (--live or --rev <rev>)';
        else {
          oldLines = oldSide(src.app, f.hunks);
          if (!oldLines) whole = `its new side is not ${src.label}`;
          else {
            try {
              const o = locateProtected({ src: oldLines.join('\n') + '\n' });
              if (!o.problems.length && o.ranges.length) oldRanges = o.ranges;
            } catch { oldRanges = null; }
            if (!oldRanges) whole = 'the protected ranges of its old side could not be located';
          }
        }
      }
      let shift = 0;   // new line - old line, from the hunks before this one
      for (const h of f.hunks) {
        let why = null;
        if (app) {
          if (whole) why = whole;
          else {
            const src = baseOf();
            const newSpan = h.d > 0 ? [h.c, h.c + h.d - 1] : [h.c, h.c + 1];
            const oldSpan = h.b > 0 ? [h.a, h.a + h.b - 1] : [h.a, h.a + 1];
            if (hits(src.ranges, newSpan) || hits(oldRanges, oldSpan) || hits(src.ranges, [oldSpan[0] + shift, oldSpan[1] + shift])) why = `within ${MARGIN} lines of a protected range`;
            else if (h.d === 0 && !knownOld().some((k) => sameLines(k, oldLines))) why = 'it only deletes lines, and its old side is not one git holds for the side named';
          }
        }
        shift += h.d - h.b;
        if (why) { drop(why); out.push(`@@ hunk withheld: ${why} @@`); continue; }
        out.push(h.header);   // without git's function-context heading
        for (const l of h.rows) {
          if (scan && HELD_OUT_SCAN.test(l)) { drop('the held-out-name scan'); out.push('[line withheld: held-out-name scan]'); continue; }
          out.push(l);
        }
      }
    }
    return out.join('\n');
  }

  // ---- grep mode
  const src = sourceOf(root, commit);
  const revs = new Map();
  const sameRev = (r) => { if (!revs.has(r)) revs.set(r, commitOf(root, r)); return !!commit && revs.get(r) === commit; };
  // a path, and the revision git grep names before it (`<rev>:path`; a tree's path may hold more colons: `HEAD:src:app.js`)
  const classify = (p) => {
    const at = String(p).indexOf(':');
    if (at > 0) {
      const k = kindOf(p.slice(at + 1).replace(/:/g, '/'));
      if (k) return { kind: k, rev: p.slice(0, at) };
    }
    return { kind: kindOf(p), rev: null };
  };
  const judge = ({ kind, rev: r }, n, text) => {
    if (!kind) return true;   // another file
    if (r != null && !sameRev(r)) return drop(commit ? 'a line of another revision than --rev' : 'a line of a revision (name it with --rev)');
    if (kind === 'app') {
      if (!lineHas(src.app, n, text)) return drop(`not that line of ${src.label}`);
      return near(src, n) ? drop(`within ${MARGIN} lines of a protected range`) : true;
    }
    if (!lineHas(src.index, n, text)) return drop(`not that line of ${commit ? commit.slice(0, 7) + ':' : 'the live '}${INDEX}`);
    return src.flagged.has(n) || HELD_OUT_SCAN.test(text) ? drop('the held-out-name scan') : true;
  };
  const fileKind = file != null ? classify(file) : null;
  for (const l of rows) {
    if (l === '--') { out.push(l); continue; }
    let m = /^(\d+)([:-])(.*)$/.exec(l);
    if (m) {
      const n = +m[1], text = m[3];
      let keep;
      if (fileKind) keep = judge(fileKind, n, text);
      else if (!lineHas(src.app, n, text) && !lineHas(src.index, n, text)) keep = drop(`a single-file line that is not that line of ${commit ? 'the revision\'s' : 'the live'} ${APP} or ${INDEX} (name the file)`);
      else if (near(src, n)) keep = drop(`within ${MARGIN} lines of a protected range`);
      else keep = src.flagged.has(n) || HELD_OUT_SCAN.test(text) ? drop('the held-out-name scan') : true;
      if (keep) out.push(l);
      continue;
    }
    m = /^(.+?)([:-])(\d+)\2(.*)$/.exec(l);
    if (m) { if (judge(classify(m[1]), +m[3], m[4])) out.push(l); continue; }
    // a line it cannot parse (a `grep -c` count, a binary-file notice, anything else) is dropped
    drop('a line it cannot parse');
  }
  return out.join('\n');
}

// ---- the guarded compile and run
// An error's name, if it is a plain word (an error from another vm context is not an instance of this realm's Error).
const errName = (e) => (e && typeof e === 'object' && typeof e.name === 'string' && /^[A-Za-z]{1,40}$/.test(e.name) ? e.name : typeof e);
// Compiles a script. On failure: { error: { name, line } }, the line read from the first line of the decorated stack
// ("<filename>:<line>") and nothing else of it.
export function compileGuarded(src, filename = APP) {
  try { return { script: new vm.Script(src, { filename }) }; } catch (e) {
    const first = e && typeof e.stack === 'string' ? e.stack.split('\n', 1)[0] : '';
    const m = first.startsWith(filename + ':') ? /:(\d+)$/.exec(first) : null;
    return { error: { name: errName(e), line: m ? +m[1] : null } };
  }
}
// Runs a compiled script in a new context, without vm's source-line decoration. On failure: { error: { name, line } }, the
// line from the first "<filename>:<line>:<column>" frame of the stack (the throwing line in src/app.js), or null.
export function runGuarded(script, ctx, filename = APP) {
  try { return { value: script.runInNewContext(ctx, { displayErrors: false }) }; } catch (e) {
    const st = e && typeof e.stack === 'string' ? e.stack : '';
    const at = st.indexOf(filename + ':');
    const m = at >= 0 ? /^:(\d+):\d+/.exec(st.slice(at + filename.length)) : null;
    return { error: { name: errName(e), line: m ? +m[1] : null } };
  }
}
export const guardNote = (err, what = APP) => `${what}: ${err.name} ${err.line ? 'at line ' + err.line : '(line unknown)'}`;
// The syntax pre-check: does src/app.js compile, as it is and as the build inlines it (the fragment's and the offline
// file's last inline script, escapeScript(trimScript(…)): review G2 round 2, so that no test that compiles the built page
// meets a page script that does not compile)? { ok }, or { ok: false, name, line } with a line of src/app.js, or
// { ok: false, name, line, inlined: true } with a line of the inlined script (trimming drops comments and blank lines).
// `inline` replaces the build's transform (for N-0 only). trimScript takes about 2 s on src/app.js, so its results are kept
// for the last few source texts seen (trimmedApp; N-3 uses it too).
export const INLINED = APP + ' as inlined';
const trimmedCache = new Map();
export function trimmedApp(src) {
  let out = trimmedCache.get(src);
  if (out === undefined) {
    out = trimScript(src, APP);
    if (trimmedCache.size >= 4) trimmedCache.delete(trimmedCache.keys().next().value);
    trimmedCache.set(src, out);
  }
  return out;
}
export function checkSyntax({ root = ROOT, src, inline = (s) => escapeScript(trimmedApp(s)) } = {}) {
  const s = src ?? readFileSync(path.join(root, APP), 'utf8');
  const r = compileGuarded(s);
  if (r.error) return { ok: false, name: r.error.name, line: r.error.line };
  let body;
  try { body = inline(s); } catch (e) { return { ok: false, name: errName(e), line: null, inlined: true }; }
  const b = compileGuarded(body, INLINED);
  return b.error ? { ok: false, name: b.error.name, line: b.error.line, inlined: true } : { ok: true };
}
export const syntaxNote = (syn) => guardNote(syn, syn.inlined ? 'the syntax pre-check, as the build inlines it' : 'the syntax pre-check');

// ---- the check
export function checkProtected({ root = ROOT } = {}) {
  const fails = [];
  let fixture = null;
  try { fixture = JSON.parse(readFileSync(path.join(root, FIXTURE), 'utf8')); } catch (e) { fails.push(`${FIXTURE} is missing or unreadable`); }
  // the syntax pre-check first (review G2 round 1): a failure names the error and its line number only
  const syn = checkSyntax({ root });
  if (!syn.ok) fails.push(`${APP} does not compile: ${syntaxNote(syn)}`);
  let got;
  try { got = locateProtected({ root }); } catch (e) {
    // the scanner's own failures name an offset only; anything else is reported by its name
    got = { problems: [/^src\/app\.js: the scanner met [a-z "(){}\[\]]+ at offset \d+$/.test(String(e && e.message)) ? e.message : `the ranges could not be located (${errName(e)})`], ranges: [], firstDecl: null };
  }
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
      let o;
      try { o = parseFilterArgs(args.slice(1)); } catch (e) {
        console.error(`protected --filter: ${e.message}\nusage: node tools/protected.mjs --filter [--live | --rev <rev>] [file]`);
        process.exit(2);
      }
      const chunks = [];
      for await (const c of process.stdin) chunks.push(c);
      const text = Buffer.concat(chunks).toString('utf8');
      const stats = {};
      let out;
      try { out = filterOutput(text, { ...o, stats }); } catch (e) {
        // a refusal prints none of the input: its reason only, on stderr
        if (e instanceof FilterRefusal) { console.error('protected --filter: refused, nothing printed: ' + e.message); process.exit(1); }
        throw e;
      }
      if (out) process.stdout.write(out + '\n');
      if (stats.withheld) console.error(`protected --filter: withheld ${stats.withheld}: ` + Object.entries(stats.reasons).map(([k, v]) => `${v} (${k})`).join('; '));
    } else if (!args.length) {
      const r = checkProtected();
      console.log(r.ok ? `protected: pass (${r.ranges} ranges)` : `protected: fail: ${r.fails.join('; ')}`);
      process.exit(r.ok ? 0 : 1);
    } else {
      console.error('usage: node tools/protected.mjs [--ranges | --filter [--live | --rev <rev>] [file]]');
      process.exit(2);
    }
  } catch (e) {
    console.log('protected: fail: ' + (e && e.message ? e.message.split('\n')[0] : e));
    process.exit(1);
  }
}
