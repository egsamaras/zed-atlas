#!/usr/bin/env node
// tools/protected.mjs (package 12, plan section 4.7): the protected ranges of src/app.js, located by name and token on every call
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
//                                            reads grep or diff output on stdin and prints only what it can attribute with
//                                            certainty to a known source file whose check passes: DEFAULT-DENY (review G2
//                                            round 4). Everything else is dropped, and counted by reason on stderr. The
//                                            ranges are re-located on every call, from the live files or, with --rev,
//                                            from that revision's (read in memory), so the filter never goes stale.
//     Known source files: src/app.js, src/index.html, and the maintained sources git tracks (src/*.js and src/*.css,
//       build.mjs, package.json, tools/*.mjs, test/*.mjs; never a path holding held, realism, sars, mpox or history, nor
//       test/spec.test.mjs). A path names one only when it is that very file on disk (device and inode: so its case, `..`,
//       an absolute form or a hard link do not matter), resolved from the working directory; a tracked symbolic link is
//       never known. Never known, so never printed: dist/, any other .html (a preview, an offline file), README.md and
//       the other documents, data/, vendor/, tools/*.json, the baselines, the fixtures, a copy under any name or folder
//       (app.js.orig, bk-2026-10-21/src/app.js, a scratch tree), and any path that does not exist. A known file whose
//       text holds a build's data (window.ZDATA or window.ZREALISM assigned a literal) is a build output: never printed.
//     The checks: a src/app.js line must be that file's line NN (or part of it: grep -o) and lie outside every protected
//       range ± 10; a src/index.html line must be its line NN, not flagged by the count-only held-out-name scan; another
//       known file's line must be its line NN. Then every line printed, of any file, passes the content checks: the
//       held-out-name scan, no ZREALISM, and it neither holds a line of a protected range ± 10 nor is part of one
//       (compared trimmed, 12 characters at least; texts that also occur outside every window are not protected), so a
//       verbatim copy of a protected line never passes whatever file it is attributed to.
//     Grep output: single-file (`NN:` / `NN-`) or multi-file (`path:NN:` / `path-NN-`, and git grep's `<rev>:path:NN:`
//       and `<rev>:dir:file:NN:`). Every split of a multi-file line at `:NN:` or `-NN-` is tried, and the line is kept
//       only when exactly one reading names an existing file or a revision's path: two readings are ambiguous, and
//       dropped. With `file` given (it must name a known source file, or the call is refused with exit 2: a mistyped
//       `src/app` or `app` prints nothing), every line must be a single-file line of it. With no `file`, a single-file
//       line is attributed by content: it must be line NN of exactly one of src/app.js and src/index.html. Lines are
//       judged against the live files, or with --rev against that revision's; git grep's lines of a revision are dropped
//       unless --rev names that revision.
//     Diff output (`git diff`, `git show` and `git log -p` with -U0; BSD and GNU `diff -U0`, their tab and timestamp
//       read): a file section is printed only when its new path names a known file, its old path the same file (or
//       /dev/null), the caller names the diff's new side (--live: the working tree, `git diff -U0 [<rev>] [-- <path>]`;
//       --rev <rev>: `git show -U0 --format= <rev>`, `git diff -U0 <revA> <rev>`) and its '+' rows are that side's lines
//       (the old side is rebuilt from it through the hunks). Any other section is withheld whole, its header lines too:
//       dist/ and every build output, a diff against a copy (`diff -U0 <copy> src/app.js`: diff the working tree with git
//       instead), README.md, a held-out or unknown path, hunks with no file header, a deleted file. In a src/app.js
//       section a hunk overlapping a range ± 10 on either side is withheld (the old side's ranges are located too); in
//       every section a hunk that only deletes lines is printed only when the old side is one git holds (for --live the
//       index or HEAD, for --rev a parent of the revision); git's function-context heading after `@@ … @@` is never
//       printed; every header and row passes the content checks, the no-newline marker too. In `git log -p` each
//       commit's diff has its own new side, so history goes one commit at a time: `git show -U0 --format= <rev> | node
//       tools/protected.mjs --filter --rev <rev>`.
//     Mixed input (a diff plus lines that are no diff's: grep lines, a commit's header or message, a hunk shorter or
//       longer than its header, a line that starts with a backslash and is not the no-newline marker `\ No newline at end
//       of file` directly after a row, once for each side of a file) is refused whole: nothing of it is printed, the
//       reason goes to stderr, the exit is 1. (Review G2 round 3, both findings; round 4, both findings; G2c round 1.)
//
// The ranges (plan section 4.7):
//   guideRealism    from the line after gTable's closing line to the line before `function guideRegions`;
//   guideHTML.g-real   the `gSec('g-real'` call in guideHTML (its whole lines);
//   guideHTMLPg.g-real the `gSec('g-real'` call in guideHTMLPg (package 11's pathogen "what was checked" body) and every
//                      top-level function of src/app.js that call names, other than the shared helpers listed in
//                      SHARED (they are the guide's general helpers, not the body).
// Exports locateProtected(), filterOutput(), knownFiles() and protectedTexts() for test/readiness.test.mjs (N-1, N-2,
// N-6 to N-8), and the
// guarded compile and run (compileGuarded, runGuarded, checkSyntax, guardNote, syntaxNote, trimmedApp) for the syntax
// pre-check, N-3 and test/build.test.mjs.
//
// Why the guard (review G2 round 1, finding 1): V8 attaches the offending source line to a SyntaxError's stack, and, with
// vm's default displayErrors, to a runtime error's; node:test prints that stack on a failure, and an error is often reported
// at the next token, which can lie inside a protected range. So src/app.js is only ever compiled or run here inside
// try/catch, and a failure reports the error's name and its line number in src/app.js, never its message (which can quote
// code) or its stack.

import { readFileSync, statSync, lstatSync } from 'node:fs';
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
// The count-only held-out-name scan of plan section 4.6 (it flags lines; it never prints them).
export const HELD_OUT_SCAN = /sars|mpox|held/i;
// Declarations that must lie wholly outside every range (plan section 4.7, N-1).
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

// ---- the filter (default-deny: review G2 round 4)
export function heldOutFlaggedLines(text) {
  const set = new Set();
  text.split('\n').forEach((l, k) => { if (HELD_OUT_SCAN.test(l)) set.add(k + 1); });
  return set;
}

// The filter refuses its whole input (prints none of it) by throwing this; the message names the reason only, never input.
// A refusal with `usage` set is a usage error (exit 2).
export class FilterRefusal extends Error {
  constructor(why) { super(why); this.name = 'FilterRefusal'; }
}
const usageError = (why) => Object.assign(new FilterRefusal(why), { usage: true });

// `--filter`'s arguments: [--live | --rev <rev>] [file]. A usage error is a FilterRefusal with `usage` set.
export function parseFilterArgs(argv) {
  const o = { file: null, live: false, rev: null };
  for (let k = 0; k < argv.length; k++) {
    const a = argv[k];
    if (a === '--live') o.live = true;
    else if (a === '--rev') { o.rev = argv[++k]; if (!o.rev) throw usageError('--rev needs a revision'); }
    else if (a.startsWith('--rev=')) { o.rev = a.slice(6); if (!o.rev) throw usageError('--rev needs a revision'); }
    else if (a.startsWith('-')) throw usageError('unknown option ' + a);
    else if (o.file == null) o.file = a;
    else throw usageError('one file at most');
  }
  if (o.live && o.rev) throw usageError('--live and --rev name different new sides: give one');
  return o;
}

// The known source files: src/app.js, src/index.html, and the maintained sources git tracks whose path matches SAFE_PATHS
// and not NOT_SAFE. Everything else is unknown, and the filter prints none of it: dist/, any other .html (a preview, an
// offline file), README.md and the other documents, data/, vendor/, tools/*.json, the baselines, the fixtures, a copy
// under any name or folder, and any path that does not exist.
export const SAFE_PATHS = Object.freeze([/^src\/[\w-]+\.(?:js|css)$/, /^build\.mjs$/, /^package\.json$/, /^tools\/[\w-]+\.mjs$/, /^test\/[\w.-]+\.mjs$/]);
export const NOT_SAFE = /held|realism|sars|mpox|history|^test\/spec\.test\.mjs$/i;
// A build output's data (window.ZDATA or window.ZREALISM assigned a literal): a file holding it is never printed.
export const BUILD_DATA = /window\.Z(?:DATA|REALISM)\s*=\s*[[{]/;
// The shortest text the content check compares: a protected line held by a line, or a part of a protected line.
export const MIN_PART = 12;

// The known files, by identity (device and inode, so a path names one whatever its case, `..`, hard link or absolute form)
// and by path. A tracked path that is a symbolic link, or not a regular file, is never known.
export function knownFiles(root = ROOT) {
  const byId = new Map(), byPath = new Map();
  const add = (p, kind) => {
    let st;
    try { st = lstatSync(path.join(root, p)); } catch { return; }
    if (!st.isFile()) return;
    const id = `${st.dev}:${st.ino}`;
    if (byId.has(id)) return;   // the first kind wins: src/app.js and src/index.html are added first
    const f = { path: p, kind, id };
    byId.set(id, f); byPath.set(p, f);
  };
  add(APP, 'app'); add(INDEX, 'index');
  let tracked = [];
  try { tracked = gitRead(root, ['ls-files', '-z']).split('\0'); } catch { tracked = []; }
  for (const p of tracked.sort()) if (p && SAFE_PATHS.some((re) => re.test(p)) && !NOT_SAFE.test(p)) add(p, 'safe');
  return { byId, byPath };
}

// The texts of the lines inside a protected range ± 10 of the sources given (12 characters at least, trimmed), less those
// that also occur outside every window of `judged` (they reveal nothing the rest of the file does not). `judged` are the
// live source and the side judged; `extra` are rebuilt old sides of a diff, which add texts but never remove any.
export function protectedTexts(judged, extra = []) {
  const inside = new Set(), outside = new Set();
  for (const [s, counts] of [...judged.map((s) => [s, true]), ...extra.map((s) => [s, false])]) {
    const win = new Uint8Array(s.lines.length + 2);
    for (const r of s.ranges) for (let k = Math.max(1, r.start - MARGIN); k <= Math.min(s.lines.length, r.end + MARGIN); k++) win[k] = 1;
    s.lines.forEach((l, k) => {
      const t = l.trim();
      if (t.length < MIN_PART) return;
      if (win[k + 1]) inside.add(t); else if (counts) outside.add(t);
    });
  }
  return [...inside].filter((t) => !outside.has(t));
}

// K4's held-out preset surfaces (final review, SHOULD 5): package 11's SARS-like and mpox-like presets' blurb, caveat and
// sources in src/sim.js (ZSim.PATHOGEN.PRESETS) and the three close-contact sentences in src/terms.js (ZTerms.PATHOGEN),
// test/fixtures/protected.json's heldOutPresets. None holds a word of the held-out-name scan, so the filter printed them
// from those known files. They are read here in memory, from the side judged, by tools/en-identity.mjs's rule in the page
// (12 characters or more; a string a shown preset also carries is ordinary text), and never printed. A file that is there
// but cannot be read this way fails the call (closed); a tree without the file has none.
export const K4_IDS = Object.freeze(['sars', 'mpox']);
export const K4_TERMS = Object.freeze(['setup.orders.contact', 'travel.contact', 'lock.contact']);
const k4Cache = new Map();
function k4Module(text, what) {
  if (typeof text !== 'string') return null;
  const module = { exports: {} };
  try { vm.runInNewContext(text, { module, exports: module.exports }, { timeout: 10000 }); } catch (e) {
    throw new Error(`the held-out preset surfaces could not be read from ${what} (${errName(e)})`);
  }
  return module.exports;
}
export function k4Texts({ sim = null, terms = null } = {}) {
  const key = sha256(String(sim)) + sha256(String(terms));
  if (k4Cache.has(key)) return k4Cache.get(key);
  const out = new Set();
  const Z = k4Module(sim, 'src/sim.js'), P = Z && Z.PATHOGEN && Z.PATHOGEN.PRESETS;
  if (P && typeof P === 'object') {
    const held = (id) => !!(P[id] && (P[id].heldOut || K4_IDS.includes(id)));
    const strs = (p) => [p.blurb, p.caveat].concat(Array.isArray(p.sources) ? p.sources : []).filter((s) => typeof s === 'string').map((s) => s.trim());
    const shared = new Set();
    for (const id of Object.keys(P)) if (!held(id)) for (const s of strs(P[id])) shared.add(s);
    for (const id of Object.keys(P)) if (held(id)) for (const s of strs(P[id])) if (s.length >= MIN_PART && !shared.has(s)) out.add(s);
  }
  const TT = k4Module(terms, 'src/terms.js'), TP = TT && TT.PATHOGEN;
  if (TP && typeof TP === 'object') for (const k of K4_TERMS) if (typeof TP[k] === 'string' && TP[k].trim().length >= MIN_PART) out.add(TP[k].trim());
  const r = Object.freeze([...out]);
  k4Cache.set(key, r);
  return r;
}
// A string literal of a line (single, double or back quotes), unescaped.
const LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
const unescapeJs = (s) => s.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})|\\(.)/g, (m, a, b, c, d) => (a || b || c ? String.fromCodePoint(parseInt(a || b || c, 16)) : d));
// Does a line hold a K4 surface, or any 24 characters running of one (the part rule of tools/en-identity.mjs, which also
// catches a surface split across lines or written inside a regular expression), or a string literal of 12 characters or
// more that is part of one, or is its text part of one?
export const K4_WINDOW = 24;
const k4Windows = new WeakMap();
export function k4Holds(raw, text, k4) {
  if (!k4 || !k4.length) return false;
  const r = String(raw);
  if (k4.some((s) => r.includes(s))) return true;
  let win = k4Windows.get(k4);
  if (!win) {
    win = new Set();
    for (const s of k4) for (let i = 0; i + K4_WINDOW <= s.length; i++) win.add(s.slice(i, i + K4_WINDOW));
    k4Windows.set(k4, win);
  }
  for (let i = 0; i + K4_WINDOW <= r.length; i++) if (win.has(r.slice(i, i + K4_WINDOW))) return true;
  const t = String(text).trim();
  if (t.length >= MIN_PART && k4.some((s) => s.includes(t))) return true;
  for (const m of r.matchAll(LITERAL)) {
    const seg = unescapeJs(m[1] ?? m[2] ?? m[3] ?? '').trim();
    if (seg.length >= MIN_PART && k4.some((s) => s.includes(seg))) return true;
  }
  return false;
}

// The content checks every printed line passes, whichever file it came from: the held-out-name scan, no ZREALISM, no K4
// surface (final review), and neither holding a protected text nor being part of one. Returns the reason to drop the
// line, or null.
function contentGuard(texts, k4 = []) {
  return (raw, text) => {
    if (HELD_OUT_SCAN.test(raw)) return 'the held-out-name scan';
    if (/ZREALISM/.test(raw)) return 'it names the realism global';
    if (k4Holds(raw, text, k4)) return 'it holds a held-out preset surface (K4)';
    for (const p of texts) if (raw.includes(p)) return `it holds a line of a protected range ± ${MARGIN}`;
    const t = String(text).trim();
    if (t.length >= MIN_PART) for (const p of texts) if (p.includes(t)) return `it is part of a line of a protected range ± ${MARGIN}`;
    return null;
  };
}

// Every way to read a multi-file grep line as path, separator, line number, the same separator, text.
function grepSplits(l) {
  const out = [];
  const re = /([:-])(\d+)\1/y;
  for (let i = 1; i < l.length; i++) {
    if (l[i] !== ':' && l[i] !== '-') continue;
    re.lastIndex = i;
    const m = re.exec(l);
    if (m) out.push({ path: l.slice(0, i), n: +m[2], text: l.slice(i + m[0].length) });
  }
  return out;
}

const HUNK = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/;
// The one line git and diff print that starts with a backslash: the marker after a row whose line has no final line break,
// "\ No newline at end of file" (GNU diff translates the message, so any short plain-letter message reads as one).
// Review G2c round 1: no other backslash line is a diff's.
export const NO_NEWLINE = /^\\ [A-Za-z][A-Za-z .'-]{0,78}$/;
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
  let indexText;
  try { indexText = commit ? fileAt(root, `${commit}:${INDEX}`) : readFileSync(path.join(root, INDEX), 'utf8'); } catch { indexText = null; }
  const label = commit ? `${commit.slice(0, 7)}:${APP}` : `the live ${APP}`;
  if (appText == null) throw new FilterRefusal(`${label} could not be read`);
  // (final review: K4's surfaces, from the same side)
  const other = (rel) => { if (commit) return fileAt(root, `${commit}:${rel}`); try { return readFileSync(path.join(root, rel), 'utf8'); } catch { return null; } };
  const k4 = k4Texts({ sim: other('src/sim.js'), terms: other('src/terms.js') });
  const { ranges, problems } = locateProtected({ src: appText });
  if (problems.length || !ranges.length) throw new Error(`the protected ranges could not be located${commit ? ' in ' + label : ''}: ` + problems.join('; '));
  const app = textLines(appText);
  return { commit, label, ranges, appText, indexText, app, lines: app, index: indexText == null ? null : textLines(indexText),
    flagged: indexText == null ? new Set() : heldOutFlaggedLines(indexText), k4 };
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

// Splits diff output into file sections and hunks, counting each hunk's rows against its header. Throws a FilterRefusal
// for any line that is no diff's (mixed input) and for a hunk that holds a row its header does not count. A section's
// paths: `---` and `+++` (old and new), `rename|copy from|to`, and `diff --git a/P b/P` when both halves name one P.
// A line that starts with a backslash is a row only when it is the no-newline marker (NO_NEWLINE) directly after a counted
// row of the current hunk, and only once for each side of a file section: after a '-' row it marks the old side's last
// line (so no old row may follow in the hunk), after a '+' row the new side's, after a ' ' row both sides'. Any other
// backslash line is mixed input (review G2c round 1).
function parseDiff(rows) {
  const files = [];
  let cur = null, hunk = null;
  const open = () => { cur = { head: [], hunks: [], minus: false, oldPath: null, newPath: null, fromPath: null, toPath: null, gitPath: null, anyPath: false, oldEnd: false, newEnd: false }; files.push(cur); };
  // Is l the no-newline marker, where a diff can print one? Records the side it ends when it is.
  const marker = (l) => {
    if (!hunk || !NO_NEWLINE.test(l)) return false;
    const p = hunk.prev;
    const oldDone = hunk.oldLeft === 0 && !cur.oldEnd, newDone = hunk.newLeft === 0 && !cur.newEnd;
    if (p === '-' && oldDone) cur.oldEnd = true;
    else if (p === '+' && newDone) cur.newEnd = true;
    else if (p === ' ' && oldDone && newDone) cur.oldEnd = cur.newEnd = true;
    else return false;
    hunk.prev = '\\';
    return true;
  };
  const headPath = (s) => { let p = s.replace(/\t.*$/, ''); if (/^".*"$/.test(p)) p = p.slice(1, -1); return p; };
  const gitPath = (rest) => {
    const half = (rest.length - 1) / 2;
    if (!Number.isInteger(half) || rest[half] !== ' ') return null;
    const a = rest.slice(0, half), b = rest.slice(half + 1);
    return /^a\//.test(a) && /^b\//.test(b) && a.slice(2) === b.slice(2) ? b : null;
  };
  for (const l of rows) {
    if (l[0] === '\\') {
      // inside a hunk or directly after its last row: only the no-newline marker, where a diff prints one
      if (!marker(l)) throw new FilterRefusal('mixed input: a line that starts with a backslash and is not the no-newline marker directly after a row');
      hunk.rows.push(l);
      continue;
    }
    if (hunk && (hunk.oldLeft > 0 || hunk.newLeft > 0)) {
      const c = l[0];
      if (c === ' ' && hunk.oldLeft > 0 && hunk.newLeft > 0) { hunk.oldLeft--; hunk.newLeft--; hunk.rows.push(l); hunk.prev = c; continue; }
      if (c === '-' && hunk.oldLeft > 0) { hunk.oldLeft--; hunk.rows.push(l); hunk.prev = c; continue; }
      if (c === '+' && hunk.newLeft > 0) { hunk.newLeft--; hunk.rows.push(l); hunk.prev = c; continue; }
      throw new FilterRefusal('mixed input: a line inside a diff hunk that its header does not count');
    }
    hunk = null;
    const h = HUNK.exec(l);
    if (h) {
      if (!cur) open();
      const b = h[2] == null ? 1 : +h[2], d = h[4] == null ? 1 : +h[4];
      hunk = { a: +h[1], b, c: +h[3], d, rows: [], oldLeft: b, newLeft: d, cut: false, prev: null,
        header: `@@ -${h[1]}${h[2] == null ? '' : ',' + h[2]} +${h[3]}${h[4] == null ? '' : ',' + h[4]} @@` };
      cur.hunks.push(hunk);
      continue;
    }
    if (l === '') continue;   // a blank line between files
    if (!DIFF_HEAD.test(l)) throw new FilterRefusal('mixed input: a line outside every diff hunk that is no diff header');
    if (/^diff /.test(l) || !cur || cur.hunks.length || (/^--- /.test(l) && cur.minus)) open();
    cur.head.push(l);
    if (/^--- /.test(l)) { cur.minus = true; cur.oldPath = headPath(l.slice(4)); cur.anyPath = true; }
    else if (/^\+\+\+ /.test(l)) { cur.newPath = headPath(l.slice(4)); cur.anyPath = true; }
    else if (/^(?:rename|copy) from /.test(l)) { cur.fromPath = l.replace(/^(?:rename|copy) from /, ''); cur.anyPath = true; }
    else if (/^(?:rename|copy) to /.test(l)) { cur.toPath = l.replace(/^(?:rename|copy) to /, ''); cur.anyPath = true; }
    else if (/^diff --git /.test(l)) { cur.gitPath = gitPath(l.slice(11)); cur.anyPath = true; }
    else if (/^(?:diff |Only in |Binary files )/.test(l)) cur.anyPath = true;
  }
  if (hunk && (hunk.oldLeft > 0 || hunk.newLeft > 0)) hunk.cut = true;   // the input ends inside a hunk
  return files;
}

// Prints only what it can attribute, with certainty, to a known source file whose check passes; drops and counts the rest.
// `cwd` is where the paths of the input are resolved from (the command line's working directory; root by default).
export function filterOutput(input, { root = ROOT, cwd = root, file = null, live = false, rev = null, stats = null } = {}) {
  if (live && rev) throw usageError('--live and --rev name different new sides: give one');
  const st = stats || {};
  st.withheld = 0; st.reasons = {};
  const drop = (why) => { st.withheld++; st.reasons[why] = (st.reasons[why] || 0) + 1; return false; };
  const known = knownFiles(root);
  // a path's identity: the device and inode of the regular file it names, resolved from cwd (cached)
  const ids = new Map();
  const idOf = (p) => {
    if (ids.has(p)) return ids.get(p);
    let id = null;
    if (typeof p === 'string' && p && !p.includes('\0')) {
      try { const s = statSync(path.resolve(cwd, p)); if (s.isFile()) id = `${s.dev}:${s.ino}`; } catch { id = null; }
    }
    ids.set(p, id);
    return id;
  };
  const fileArg = file == null ? null : known.byId.get(idOf(String(file)));
  if (file != null && !fileArg) throw usageError('the file named is not a known source file (src/app.js, src/index.html or a maintained source git tracks)');
  const commit = rev ? commitOf(root, rev) : null;
  if (rev && !commit) throw new FilterRefusal(`--rev ${String(rev).slice(0, 60)}: not a commit of this repository`);
  const revs = new Map();
  const revOf = (r) => { if (!revs.has(r)) revs.set(r, commitOf(root, r)); return revs.get(r); };
  const liveSrc = sourceOf(root, null);
  const revSrc = commit ? sourceOf(root, commit) : null;
  const src = revSrc || liveSrc;   // the source judged: --rev's, or the live files
  // a known file's text and lines at the side judged (the live file, or --rev's), its build-output test, cached
  const texts = new Map();
  const textAt = (f) => {
    if (!texts.has(f.path)) {
      let t;
      if (f.kind === 'app') t = src.appText;
      else if (f.kind === 'index') t = src.indexText;
      else if (commit) t = fileAt(root, `${commit}:${f.path}`);
      else { try { t = readFileSync(path.join(root, f.path), 'utf8'); } catch { t = null; } }
      texts.set(f.path, t == null ? null : { text: t, lines: textLines(t), build: BUILD_DATA.test(t) });
    }
    return texts.get(f.path);
  };
  const near = (s, n) => s.ranges.some((r) => n >= r.start - MARGIN && n <= r.end + MARGIN);
  const hits = (ranges, [x, y]) => ranges.some((r) => !(y < r.start - MARGIN || x > r.end + MARGIN));
  const rows = input.split('\n');
  if (rows.length && rows[rows.length - 1] === '') rows.pop();
  const out = [];

  if (rows.some((l) => /^diff /.test(l) || HUNK.test(l))) {
    // ---- diff mode
    const files = parseDiff(rows);
    const side = live || commit ? src : null;   // the diff's new side, as the caller names it
    // a section path's known file: the path as given and without git's one-letter prefix (a/, b/, and the mnemonic ones)
    const fileOfPath = (p) => {
      const found = [...new Set([p, p.replace(/^[abciow12]\//, '')].map(idOf).filter(Boolean))];
      if (found.length > 1) return 'ambiguous';
      return found.length ? known.byId.get(found[0]) || null : null;
    };
    // the old sides git holds for that new side: for --live the index and HEAD; for --rev the revision's parents
    let parents = null;
    const olds = new Map();
    const knownOld = (p) => {
      if (!olds.has(p)) {
        const specs = [];
        if (commit) {
          if (!parents) { try { parents = gitRead(root, ['rev-list', '--parents', '-n', '1', commit]).trim().split(/\s+/).slice(1); } catch { parents = []; } }
          for (const q of parents) specs.push(`${q}:${p}`);
        } else specs.push(`:${p}`, `HEAD:${p}`);
        olds.set(p, specs.map((s) => fileAt(root, s)).filter((t) => t != null).map(textLines));
      }
      return olds.get(p);
    };
    // pass 1: each section's file, its old side and the reason to withhold it whole
    const oldSources = [];
    for (const f of files) {
      let why = null, F = null;
      const newP = f.newPath ?? f.toPath ?? f.gitPath, oldP = f.oldPath ?? f.fromPath ?? f.gitPath;
      if (!f.anyPath) why = 'no file header names its path';
      else if (newP == null) why = 'a file section whose path cannot be read';
      else if (newP === '/dev/null') why = 'a deleted file';
      else {
        F = fileOfPath(newP);
        if (F === 'ambiguous') { why = 'ambiguous: its path names more than one file'; F = null; }
        else if (!F) why = 'not a known source file (a build output, a copy, a document, a held-out or unknown path)';
        else if (oldP !== '/dev/null' && (oldP == null || fileOfPath(oldP) !== F)) why = 'its old side is another file (diff the working tree with git)';
      }
      if (!why && f.hunks.length) {
        const t = side && textAt(F);
        if (!side) why = 'a diff needs its new side named (--live or --rev <rev>)';
        else if (!t) why = 'its file is not in the side named';
        else if (t.build) why = 'a build output';
        else {
          f.oldLines = oldSide(t.lines, f.hunks);
          if (!f.oldLines) why = `its new side is not ${F.kind === 'app' ? side.label : F.path + (commit ? ' at ' + commit.slice(0, 7) : ' on disk')}`;
          else if (F.kind === 'app') {
            try {
              const o = locateProtected({ src: f.oldLines.join('\n') + '\n' });
              if (!o.problems.length && o.ranges.length) f.oldRanges = o.ranges;
            } catch { f.oldRanges = null; }
            if (!f.oldRanges) why = 'the protected ranges of its old side could not be located';
            else oldSources.push({ lines: f.oldLines, ranges: f.oldRanges });
          }
        }
      }
      f.why = why; f.F = F;
    }
    // pass 2: print what passed, every header and row through the content checks
    const guard = contentGuard(protectedTexts([liveSrc, ...(revSrc ? [revSrc] : [])], oldSources), [...new Set([...liveSrc.k4, ...(revSrc ? revSrc.k4 : [])])]);
    for (const f of files) {
      const hw = f.why || f.head.map((h) => guard(h, h)).find(Boolean);
      if (hw) { drop(hw); out.push(`[file section withheld: ${hw}]`); continue; }
      out.push(...f.head);
      let shift = 0;   // new line - old line, from the hunks before this one
      for (const h of f.hunks) {
        let why = null;
        if (f.F.kind === 'app') {
          const newSpan = h.d > 0 ? [h.c, h.c + h.d - 1] : [h.c, h.c + 1];
          const oldSpan = h.b > 0 ? [h.a, h.a + h.b - 1] : [h.a, h.a + 1];
          if (hits(side.ranges, newSpan) || hits(f.oldRanges, oldSpan) || hits(side.ranges, [oldSpan[0] + shift, oldSpan[1] + shift])) why = `within ${MARGIN} lines of a protected range`;
        }
        if (!why && h.d === 0 && !knownOld(f.F.path).some((k) => sameLines(k, f.oldLines))) why = 'it only deletes lines, and its old side is not one git holds for the side named';
        shift += h.d - h.b;
        if (why) { drop(why); out.push(`@@ hunk withheld: ${why} @@`); continue; }
        out.push(h.header);   // without git's function-context heading
        for (const l of h.rows) {
          const w = guard(l, l.slice(1));   // every row, the no-newline marker too (review G2c round 1)
          if (w) { drop(w); out.push(`[line withheld: ${w}]`); continue; }
          out.push(l);
        }
      }
    }
    return out.join('\n');
  }

  // ---- grep mode
  const guard = contentGuard(protectedTexts([liveSrc, ...(revSrc ? [revSrc] : [])]), [...new Set([...liveSrc.k4, ...(revSrc ? revSrc.k4 : [])])]);
  const appF = known.byPath.get(APP), indexF = known.byPath.get(INDEX);
  const judge = (f, n, text) => {
    const t = textAt(f);
    if (!t) return 'its file is not in the revision judged';
    if (t.build) return 'a build output';
    if (!lineHas(t.lines, n, text)) return `not that line of the file ${commit ? 'at --rev' : 'on disk'}`;
    if (f.kind === 'app' && near(src, n)) return `within ${MARGIN} lines of a protected range`;
    if (f.kind === 'index' && src.flagged.has(n)) return 'the held-out-name scan';
    return null;
  };
  for (const l of rows) {
    if (l === '--') { out.push(l); continue; }
    // every reading of the line: single-file (the file named, or by content src/app.js or src/index.html), and each split
    // of a multi-file line whose path names an existing file or a revision's path
    const cands = [];
    const single = /^(\d+)([:-])(.*)$/.exec(l);
    if (fileArg) {
      if (single) cands.push({ f: fileArg, n: +single[1], text: single[3] });
    } else {
      if (single) {
        for (const f of [appF, indexF]) {
          const t = f && textAt(f);
          if (t && lineHas(t.lines, +single[1], single[3])) cands.push({ f, n: +single[1], text: single[3] });
        }
      }
      for (const s of grepSplits(l)) {
        const id = idOf(s.path);
        if (id) cands.push({ id, n: s.n, text: s.text });
        const at = s.path.indexOf(':');
        if (at > 0) {
          const c = revOf(s.path.slice(0, at));
          if (c) cands.push({ rev: c, inner: s.path.slice(at + 1).replace(/:/g, '/'), n: s.n, text: s.text });
        }
      }
    }
    if (!cands.length) { drop(fileArg ? 'not a single-file grep line of the file named' : 'a line it cannot attribute to a file'); continue; }
    if (cands.length > 1) { drop('ambiguous: more than one reading of the line names a file'); continue; }
    const c = cands[0];
    let f = c.f || (c.id ? known.byId.get(c.id) : null);
    if (c.rev) {
      if (c.rev !== commit) { drop(commit ? 'a line of another revision than --rev' : 'a line of a revision (name it with --rev)'); continue; }
      f = known.byPath.get(c.inner);
    }
    if (!f) { drop('not a known source file (a build output, a copy, a document, a held-out or unknown path)'); continue; }
    const why = judge(f, c.n, c.text) || guard(l, c.text);
    if (why) { drop(why); continue; }
    out.push(l);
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
      try { out = filterOutput(text, { ...o, stats, cwd: process.cwd() }); } catch (e) {
        // a refusal prints none of the input: its reason only, on stderr (a usage error, such as a file that is not a known
        // source file, exits 2)
        if (e instanceof FilterRefusal && e.usage) {
          console.error(`protected --filter: ${e.message}\nusage: node tools/protected.mjs --filter [--live | --rev <rev>] [file]`);
          process.exit(2);
        }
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
