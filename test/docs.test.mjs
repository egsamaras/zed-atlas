// Package 13's document tests, D13-1 to D13-13 (docs/package-13-plan.md, plan section 8.2; builder T). They check the
// package 13 texts: the eight new documents (LICENSE, NOTICE.md, CITATION.cff, CHANGELOG.md, docs/methods.md,
// docs/methods-review.md, docs/facilitator-guide.md, docs/facilitator/handouts.html), the README's package 13 section
// (from its heading to the end of the file), the README and docs/offline.md lines edited in place (listed in
// test/fixtures/p13-readme.json) and the A37 record of SPEC.md. Each test checks the texts that exist; D13-1 fails while
// a document is missing.
//
// What is read, and what is never printed (plan sections 8.2 and 8.3; every run is a tool read for heldOutReads):
// - README.md is read whole, in memory: D13-11 hashes its protected ranges (lines 64-493 and 961-1009) against the G0
//   fixture, and D13-2 resolves README heading slugs, those inside the ranges included (duplicate headings need them). A
//   failure prints pass or fail, line numbers, hashes or the link, never README text.
// - src/sim.js and src/terms.js are read in memory for the held-out preset surfaces (K4: k4Texts and k4Holds of
//   tools/protected.mjs), and src/app.js for its protected ranges (locateProtected and protectedTexts): D13-3 and D13-13.
//   A failure prints the file and the line number only. src/app.js is never cited, compiled or run here.
// - D13-7 loads src/sim.js and src/official.js in a vm context and reads only the parameter-classification keys (never
//   the pathogen presets). D13-10 loads src/exercise.js the same way for the intended-use statement.
// - The in-sample source files (D13-4), every file a document cites by line (D13-3) and every Markdown or HTML file a
//   link's anchor points into (D13-2) are read in one child process under `node --import ./tools/heldout-guard.mjs`, so
//   a file holding held-out rows throws instead of being read; the parent never opens them. Built pages (dist/),
//   SPEC-HISTORY.md, src/app.js and the README's protected lines are refused before any read.
// - NOTICE.md's data rows are checked against `git ls-files data` (names only; no data file is opened). A failure
//   withholds the names of files under data/reference/ and gives their position in that listing instead.
// - No section sign, no "SPEC" followed by a section number and no lettered appendix name is written in this file:
//   spec-check item 8 reads every test file's citations (plan section 7.1). The write-up's appendix is named by its
//   subject, "the parameter-classification appendix".
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { k4Texts, k4Holds, locateProtected, protectedTexts, BUILD_DATA, MIN_PART } from '../tools/protected.mjs';
import { citations, headings, sectionText, SOURCE_NAMES } from '../tools/spec-check.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rd = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
const isFile = (rel) => { try { return statSync(path.join(ROOT, rel)).isFile(); } catch { return false; } };
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
const NL = String.fromCharCode(10);
const SECT = String.fromCharCode(0xa7);
// the file's lines, without the empty piece after a final line break (tools/protected.mjs's convention)
const textLines = (s) => { const a = s.split(NL); if (a.length && a[a.length - 1] === '') a.pop(); return a; };
const short = (list, n = 12) => (list.length <= n ? list.join('; ') : `${list.slice(0, n).join('; ')}; … (${list.length} in all)`);

// ------------------------------------------------------------------ the files
const DOCS = ['LICENSE', 'NOTICE.md', 'CITATION.cff', 'CHANGELOG.md', 'docs/methods.md', 'docs/methods-review.md',
  'docs/facilitator-guide.md', 'docs/facilitator/handouts.html'];
const NEW_FILES = [...DOCS, 'test/docs.test.mjs', 'test/fixtures/p13-readme.json', 'docs/package-13-plan.md'];
const FIXTURE_FILE = 'test/fixtures/p13-readme.json';
const P13_HEADING = '## Documents, licences and citation (package 13)';
const MARK_BEGIN = '<!-- p11-heldout-begin -->', MARK_END = '<!-- p11-heldout-end -->';
const kindOf = (rel) => (/\.html?$/.test(rel) ? 'html' : /\.md$/.test(rel) ? 'md' : 'text');

// The MIT text exactly (plan section 4.1), with the final line break a licence file ends with.
const LICENSE_TEXT = [
  'MIT License',
  '',
  'Copyright (c) 2026 Stratos Samaras',
  '',
  'Permission is hereby granted, free of charge, to any person obtaining a copy',
  'of this software and associated documentation files (the "Software"), to deal',
  'in the Software without restriction, including without limitation the rights',
  'to use, copy, modify, merge, publish, distribute, sublicense, and/or sell',
  'copies of the Software, and to permit persons to whom the Software is',
  'furnished to do so, subject to the following conditions:',
  '',
  'The above copyright notice and this permission notice shall be included in all',
  'copies or substantial portions of the Software.',
  '',
  'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR',
  'IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,',
  'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE',
  'AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER',
  'LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,',
  'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE',
  'SOFTWARE.',
  ''].join(NL);

const FX = JSON.parse(rd(FIXTURE_FILE));
const README = rd('README.md');
const RL = README.split(NL);                       // RL[n - 1] is line n
const README_RANGES = FX.readme.protected.map((r) => [r.from, r.to]);
const inReadmeRanges = (n) => README_RANGES.some(([a, b]) => n >= a && n <= b);
const P13_AT = RL.indexOf(P13_HEADING) + 1;        // the heading's line number, 0 when there is none yet
const SPEC = rd('SPEC.md');
const SPEC_HEADS = headings(SPEC);
const SL = SPEC.split(NL);

// The package 13 texts as units: { file, kind, first (line number of lines[0]), lines, doc (one of the eight) }.
const UNITS = [];
for (const f of DOCS) if (isFile(f)) UNITS.push({ file: f, kind: kindOf(f), first: 1, lines: rd(f).split(NL), doc: true });
if (P13_AT) UNITS.push({ file: 'README.md', kind: 'md', first: P13_AT, lines: RL.slice(P13_AT - 1), part: "the package 13 section" });
for (const n of FX.readme.inPlace) if (!inReadmeRanges(n)) UNITS.push({ file: 'README.md', kind: 'md', first: n, lines: [RL[n - 1] ?? ''], part: 'an in-place line' });
const OFFLINE = rd(FX.offline.file);
const OL = OFFLINE.split(NL);
for (const n of FX.offline.inPlace) UNITS.push({ file: FX.offline.file, kind: 'md', first: n, lines: [OL[n - 1] ?? ''], part: 'an in-place line' });
const A37 = SPEC_HEADS.find((h) => h.key === 'A37');
if (A37) {
  const next = SPEC_HEADS.find((h) => h.line > A37.line && h.level <= A37.level);
  UNITS.push({ file: 'SPEC.md', kind: 'md', first: A37.line, lines: SL.slice(A37.line - 1, next ? next.line - 1 : SL.length), part: 'A37' });
}
const DOC_UNITS = UNITS.filter((u) => u.doc);
const where = (u, i) => `${u.file}:${u.first + i}`;

// Markdown lines outside fenced code blocks: [index, line] pairs.
function proseLines(u) {
  const out = [];
  let fence = false;
  u.lines.forEach((l, i) => {
    if (u.kind === 'md' && /^\s{0,3}(?:```|~~~)/.test(l)) { fence = !fence; return; }
    if (!fence) out.push([i, l]);
  });
  return out;
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', middot: '·', sect: SECT, ndash: '–', mdash: '—', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', times: '×', hellip: '…' };
const decodeEnt = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m));
const norm = (s) => s.replace(/\s+/g, ' ').trim();

// ------------------------------------------------------------------ links and anchors (D13-2)
const TRACKED = new Set(git('ls-files', '-z').split('\0').filter(Boolean));
for (const f of NEW_FILES) if (isFile(f)) TRACKED.add(f);   // the drafts, before the orchestrator commits them
const ABSOLUTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
// The never-read targets: a built page, the pre-consolidation spec, and src/app.js.
const neverRead = (p) => p === 'SPEC-HISTORY.md' || p.startsWith('dist/') || p === 'src/app.js';

function linksOf(u) {
  const out = [];
  for (const [i, raw] of proseLines(u)) {
    const l = u.kind === 'md' ? raw.replace(/`[^`]*`/g, (m) => ' '.repeat(m.length)) : raw;
    if (u.kind === 'md') {
      for (const m of l.matchAll(/\]\(\s*(<[^>]*>|[^)\s]+)(?:\s+(?:"[^"]*"|'[^']*'|\([^)]*\)))?\s*\)/g)) out.push({ i, href: m[1].replace(/^<|>$/g, '') });
      const d = l.match(/^\s{0,3}\[[^\]]+\]:\s*(<[^>]*>|\S+)/);
      if (d) out.push({ i, href: d[1].replace(/^<|>$/g, '') });
    }
    for (const m of l.matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) out.push({ i, href: decodeEnt(m[1] ?? m[2] ?? m[3]) });
  }
  return out;
}
function splitLink(u, href) {
  const h = href.indexOf('#');
  let p = h < 0 ? href : href.slice(0, h);
  const frag = h < 0 ? null : href.slice(h + 1);
  p = p.split('?')[0];
  try { p = decodeURIComponent(p); } catch { /* kept as written */ }
  const target = p === '' ? u.file : path.posix.normalize(path.posix.join(path.posix.dirname(u.file), p));
  return { target, frag };
}
// GitHub's heading slugs (github-slugger): lower case, punctuation removed, spaces to hyphens, "-1", "-2" for repeats.
function slugger() {
  const occ = new Map();
  return (text) => {
    const base = text.toLowerCase().replace(/[^\p{L}\p{M}\p{N}\p{Pc} -]/gu, '').replace(/ /g, '-');
    let s = base;
    while (occ.has(s)) { occ.set(base, occ.get(base) + 1); s = `${base}-${occ.get(base)}`; }
    occ.set(s, 0);
    return s;
  };
}
const headingText = (h) => h.replace(/\s+#+\s*$/, '').replace(/^#+\s*$/, '').replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/<[^>]+>/g, '').replace(/`/g, '').replace(/\\(.)/g, '$1').replace(/\*+/g, '').trim();
// anchor -> line number, for a Markdown or HTML text
function anchorsOf(text, kind) {
  const map = new Map();
  const add = (a, n) => { if (!map.has(a)) map.set(a, n); };
  const lines = text.split(NL);
  if (kind === 'md') {
    const slug = slugger();
    let fence = false;
    lines.forEach((l, k) => {
      if (/^\s{0,3}(?:```|~~~)/.test(l)) { fence = !fence; return; }
      if (fence) return;
      const h = l.match(/^ {0,3}#{1,6}(?:\s+(.*))?$/);
      if (h) add(slug(headingText(h[1] ?? '')), k + 1);
    });
  }
  lines.forEach((l, k) => { for (const m of l.matchAll(/\b(?:id|name)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) add(m[1] ?? m[2], k + 1); });
  return map;
}

// ------------------------------------------------------------------ line citations (D13-3)
const CITE_MD = /`([A-Za-z0-9_.\/-]+):(\d+)(?:[-–](\d+))?`\s*\(`([^`]+)`\)/g;
const CITE_HTML = /<code>([A-Za-z0-9_.\/-]+):(\d+)(?:[-–](\d+))?<\/code>\s*\(<code>([^<]+)<\/code>\)/g;
const APP_CITE = /(?<![\w./-])(?:src\/)?app\.js:\d/;
function citesOf(u) {
  const out = [];
  for (const [i, l] of proseLines(u)) {
    for (const m of l.matchAll(u.kind === 'html' ? CITE_HTML : CITE_MD)) {
      const a = +m[2], b = m[3] ? +m[3] : a;
      out.push({ i, raw: m[0], file: path.posix.normalize(m[1]), a, b: Math.max(a, b), token: u.kind === 'html' ? decodeEnt(m[4]) : m[4] });
    }
    if (APP_CITE.test(l) && !out.some((c) => c.i === i && c.file === 'src/app.js')) out.push({ i, raw: 'src/app.js:…', file: 'src/app.js', a: 0, b: 0, token: '' });
  }
  return out;
}

// ------------------------------------------------------------------ in-sample values (D13-4)
// In-sample source files (guard-safe: no row with "heldOut": true; "Words used throughout" of the plan).
const IN_SAMPLE = ['tools/realism-p9-after.json', 'tools/official-p9.json', 'tools/realism-p11-pathogen.json', 'tools/p11-design-check.json'];
const ROW_ID = /^(?:[a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_-]+)+|DC-\d+)$/;
const FILE_LIKE = /\.(?:m?js|json|md|html?|css|cff|txt|py|csv|svg|png|ya?ml)$/i;
const isRowId = (t) => ROW_ID.test(t) && !FILE_LIKE.test(t);
const tableCells = (l) => l.trim().replace(/^\|/, '').replace(/(?<!\\)\|\s*$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
const isSepRow = (l) => /^\s*\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(l);
const bare = (c) => c.replace(/\*\*|__/g, '').trim().replace(/^`([^`]*)`$/, '$1').replace(/^["“]|["”]$/g, '').trim();
const firstToken = (c) => { const m = c.match(/`([^`]+)`/); return (m ? m[1] : c.replace(/\*\*|__/g, '')).trim(); };
// Markdown tables of a unit: { start (index), header, rows: [{ i, cells }] }
function tablesOf(u) {
  const out = [];
  const pl = proseLines(u);
  for (let k = 0; k < pl.length; k++) {
    const [i, l] = pl[k];
    if (!/^\s*\|/.test(l) || k + 1 >= pl.length || !isSepRow(pl[k + 1][1]) || pl[k + 1][0] !== i + 1) continue;
    const t = { start: i, header: tableCells(l), rows: [] };
    let j = k + 2;
    while (j < pl.length && pl[j][0] === pl[j - 1][0] + 1 && /^\s*\|/.test(pl[j][1])) { t.rows.push({ i: pl[j][0], cells: tableCells(pl[j][1]) }); j++; }
    out.push(t);
    k = j - 1;
  }
  return out;
}
function quotesOf(u) {
  const out = [];
  const text = u.lines.join(NL);
  const lineAt = (off) => text.slice(0, off).split(NL).length - 1;
  const re = u.kind === 'html' ? /<code>([^<\s]+)<\/code>[ \t]*:[ \t]+/g : /`([^`\s]+)`[ \t]*:[ \t]+/g;
  for (const m of text.matchAll(re)) {
    if (!isRowId(m[1])) continue;
    let rest = text.slice(m.index + m[0].length);
    const para = rest.search(/\n\s*\n/);
    rest = (para < 0 ? rest : rest.slice(0, para)).slice(0, 4000);
    if (u.kind === 'html') rest = decodeEnt(rest.replace(/<[^>]*>/g, ''));
    out.push({ i: lineAt(m.index), id: m[1], rest: norm(rest).replace(/^["“'`]/, '') });
  }
  for (const t of tablesOf(u)) {
    const col = t.header.findIndex((h) => /\b(?:display|value)s?\b/i.test(bare(h)));
    if (col < 1) continue;
    for (const r of t.rows) {
      const id = firstToken(r.cells[0] ?? '');
      if (!isRowId(id)) continue;
      out.push({ i: r.i, id, cell: norm(bare(r.cells[col] ?? '')) });
    }
  }
  return out;
}

// ------------------------------------------------------------------ the guarded reads (D13-2, D13-3, D13-4)
const SETUP_ERRORS = [];
const req = { rows: IN_SAMPLE, lines: {}, texts: [] };
const LINKS = UNITS.map((u) => ({ u, links: linksOf(u) }));
const CITES = UNITS.map((u) => ({ u, cites: citesOf(u) }));
const LOCAL_TEXT = new Map([['README.md', README], ['SPEC.md', SPEC]]);
for (const u of DOC_UNITS) LOCAL_TEXT.set(u.file, u.lines.join(NL));
for (const { u, links } of LINKS) {
  for (const { href } of links) {
    if (ABSOLUTE.test(href) || href.startsWith('#') && !href.slice(1)) continue;
    const { target, frag } = splitLink(u, href);
    if (frag !== null && TRACKED.has(target) && /\.(?:md|html?)$/.test(target) && !neverRead(target) && !LOCAL_TEXT.has(target) && !req.texts.includes(target)) req.texts.push(target);
  }
}
for (const { cites } of CITES) {
  for (const c of cites) {
    if (neverRead(c.file) || c.file === 'README.md' || c.file.startsWith('..') || path.posix.isAbsolute(c.file) || !isFile(c.file)) continue;
    (req.lines[c.file] ||= []).push([c.a, c.b]);
  }
}
const CHILD = [
  "import fs from 'node:fs';",
  "const req = JSON.parse(fs.readFileSync(0, 'utf8'));",
  'const out = { rows: {}, lines: {}, texts: {} };',
  "const read = (f) => { try { return { ok: true, text: fs.readFileSync(f, 'utf8') }; } catch (e) { return { ok: false, why: /^heldout-guard:/.test(String(e && e.message)) ? 'held-out' : 'unreadable' }; } };",
  'for (const f of req.rows) {',
  '  const r = read(f);',
  '  if (!r.ok) { out.rows[f] = { ok: false, why: r.why }; continue; }',
  "  let j; try { j = JSON.parse(r.text); } catch { out.rows[f] = { ok: false, why: 'not JSON' }; continue; }",
  '  const ids = [];',
  "  for (const k of ['rows', 'reportRows']) for (const row of (Array.isArray(j[k]) ? j[k] : [])) if (row && typeof row.id === 'string') ids.push([row.id, typeof row.display === 'string' ? row.display : typeof row.verdict === 'string' ? row.verdict : null, row.heldOut === true]);",
  '  out.rows[f] = { ok: true, ids };',
  '}',
  'for (const [f, ranges] of Object.entries(req.lines)) {',
  '  const r = read(f);',
  '  if (!r.ok) { out.lines[f] = { ok: false, why: r.why }; continue; }',
  '  const L = r.text.split(String.fromCharCode(10));',
  '  const at = {};',
  '  for (const [a, b] of ranges) for (let k = a; k <= b && k - a < 200; k++) at[k] = k >= 1 && k <= L.length ? L[k - 1] : null;',
  '  out.lines[f] = { ok: true, at };',
  '}',
  'for (const f of req.texts) { const r = read(f); out.texts[f] = r.ok ? { ok: true, text: r.text } : { ok: false, why: r.why }; }',
  'process.stdout.write(JSON.stringify(out));',
].join(NL);
let GUARDED = { rows: {}, lines: {}, texts: {} };
{
  const g = spawnSync(process.execPath, ['--import', './tools/heldout-guard.mjs', '--input-type=module', '-e', CHILD],
    { cwd: ROOT, input: JSON.stringify(req), encoding: 'utf8', maxBuffer: 1 << 28, timeout: 60000 });
  if (g.status !== 0) SETUP_ERRORS.push(`the guarded reader failed (exit ${g.status}${g.signal ? ', ' + g.signal : ''}); its output is not printed`);
  else { try { GUARDED = JSON.parse(g.stdout); } catch { SETUP_ERRORS.push('the guarded reader returned no JSON'); } }
}
const IN_SAMPLE_IDS = new Map();                 // id -> Set of displays (the design check's verdict where a row has no display)
for (const f of IN_SAMPLE) {
  const r = GUARDED.rows[f];
  if (!r || !r.ok) continue;
  for (const [id, disp, held] of r.ids) {
    if (held) continue;
    if (!IN_SAMPLE_IDS.has(id)) IN_SAMPLE_IDS.set(id, new Set());
    if (typeof disp === 'string') IN_SAMPLE_IDS.get(id).add(disp);
  }
}

// ------------------------------------------------------------------ K4 surfaces and protected lines (D13-3, D13-13)
const K4 = k4Texts({ sim: rd('src/sim.js'), terms: rd('src/terms.js') });
const APP_TEXT = rd('src/app.js');
const LOC = locateProtected({ src: APP_TEXT });
const PROTECTED = protectedTexts([{ ranges: LOC.ranges, lines: textLines(APP_TEXT) }]);
const holdsProtected = (raw) => {
  if (PROTECTED.some((p) => raw.includes(p))) return true;
  const t = raw.trim();
  return t.length >= MIN_PART && PROTECTED.some((p) => p.includes(t));
};
// The README's protected lines (the fixture's ranges), read in memory only and never printed (D13-13). A line fails when
// it holds a trimmed protected line of MIN_PART characters or more, or when its own trimmed text of MIN_PART or more is
// part of one. Exempt: texts that also occur in the README's lines before package 13's section outside the ranges and
// the in-place lines, table-separator lines, and the two marker lines.
const SEP_ONLY = /^[|:\-\s]+$/;
const README_OUTSIDE = (() => {
  const skip = new Set(FX.readme.inPlace);
  return RL.slice(0, FX.readme.before.to).filter((_, k) => !inReadmeRanges(k + 1) && !skip.has(k + 1)).join(NL);
})();
const README_PROT = [];
for (const [a, b] of README_RANGES) {
  for (let n = a; n <= b; n++) {
    const t = (RL[n - 1] ?? '').trim();
    if (t.length < MIN_PART || SEP_ONLY.test(t) || t.includes(MARK_BEGIN) || t.includes(MARK_END) || README_OUTSIDE.includes(t)) continue;
    README_PROT.push(t);
  }
}
const holdsReadmeProtected = (raw) => {
  if (README_PROT.some((p) => raw.includes(p))) return true;
  const t = raw.trim();
  return t.length >= MIN_PART && !SEP_ONLY.test(t) && !README_OUTSIDE.includes(t) && README_PROT.some((p) => p.includes(t));
};
// What a failure message may print: a citation or a link is shown only when neither it nor its line holds a K4 surface,
// a protected line of src/app.js or a README protected line; otherwise the file and line number only.
const lineFlagged = (l) => k4Holds(l, l, K4) || holdsProtected(l) || holdsReadmeProtected(l);
const WITHHELD_REF = '(not printed: it or its line holds protected text)';
const showRef = (u, i, raw) => (lineFlagged(raw) || lineFlagged(u.lines[i] ?? '')
  ? `${where(u, i)} ${WITHHELD_REF}`
  : `${where(u, i)} ${raw.length > 120 ? raw.slice(0, 120) + '…' : raw}`);

// A link is shown only when neither it, its percent-decoded form nor its line is flagged (R-H's H-12, round 2).
const linkHidden = (href, line) => {
  let dec = href;
  try { dec = decodeURIComponent(href); } catch { /* as written */ }
  return lineFlagged(href) || lineFlagged(dec) || lineFlagged(line);
};

// SPEC.md's lines changed since package 12's accepted head (git diff -U0, read in memory; never printed): D13-13 checks
// them as well as A37.
const BASE = '56679e3';
const SPEC_CHANGED = (() => {
  let diff;
  try { diff = git('diff', '-U0', '--no-color', '--no-ext-diff', BASE, '--', 'SPEC.md'); } catch { return null; }
  const out = [];
  for (const l of diff.split(NL)) {
    const m = l.match(/^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/);
    if (!m) continue;
    const c = +m[1], d = m[2] === undefined ? 1 : +m[2];
    if (d > 0) out.push({ file: 'SPEC.md', kind: 'md', first: c, lines: SL.slice(c - 1, c - 1 + d), part: 'a changed line' });
  }
  return out;
})();

// R-H's partial-run check (round 2, H-2; resolved by Claude under the user's delegation): a line fails D13-13 when it
// shares a run of RUN_MIN characters or more with a README protected line and the run occurs in no public source. Read in
// memory and never printed: the protected lines (the fixture's ranges, less the marker lines), SPEC.md at 56679e3,
// SPEC-MAP.md, the plans of the earlier packages, docs/offline.md (less its in-place line), docs/accessibility.md and the
// README outside the ranges (less the in-place lines). Package 13's own plan and the in-place lines are package 13 texts,
// so a run found only there is not counted as public (the final review's K77). A failure prints the file, the line
// number and the run's length only.
const RUN_MIN = 40, GRAM = 20;
const PROT_RUN_LINES = [];
for (const [a, b] of README_RANGES) for (let n = a; n <= b; n++) {
  const t = RL[n - 1] ?? '';
  if (!t.includes(MARK_BEGIN) && !t.includes(MARK_END)) PROT_RUN_LINES.push(t);
}
const PROT_JOIN = PROT_RUN_LINES.join(NL);
const PROT_GRAMS = new Set();
for (const t of PROT_RUN_LINES) for (let k = 0; k + GRAM <= t.length; k++) PROT_GRAMS.add(t.slice(k, k + GRAM));
const PUBLIC_TEXT = (() => {
  let spec0 = null;
  try { spec0 = git('show', `${'56679e3'}:SPEC.md`); } catch { return null; }
  const plans = git('ls-files', '-z', 'docs').split('\0').filter((f) => /^docs\/package-\d+-plan\.md$/.test(f) && f !== 'docs/package-13-plan.md');
  const offlineOutside = OL.filter((_, k) => !FX.offline.inPlace.includes(k + 1)).join(NL);
  return [spec0, rd('SPEC-MAP.md'), ...plans.map(rd), offlineOutside, rd('docs/accessibility.md'), README_OUTSIDE].join(NL);
})();
// the length of the longest run of l (RUN_MIN or more) held in a README protected line and in no public source; 0 if none
const privateRun = (l) => {
  let best = 0;
  for (let k = 0; k + RUN_MIN <= l.length; k++) {
    if (!PROT_GRAMS.has(l.slice(k, k + GRAM))) continue;
    let lo = GRAM, hi = l.length - k;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (PROT_JOIN.includes(l.slice(k, k + mid))) lo = mid; else hi = mid - 1; }
    if (lo >= RUN_MIN && lo > best && !PUBLIC_TEXT.includes(l.slice(k, k + lo))) best = lo;
  }
  return best;
};

// ------------------------------------------------------------------ the vm loads (D13-7, D13-10)
// A load error is rethrown with the file name, the error's name and the line number only: its stack could quote a
// source line, and in src/sim.js that line could be a K4 surface (tools/protected.mjs's guardNote does the same).
const loadVm = (rel) => {
  const module = { exports: {} };
  try {
    vm.runInNewContext(rd(rel), { module, exports: module.exports }, { filename: rel, timeout: 10000 });
  } catch (e) {
    const m = String((e && e.stack) || '').match(new RegExp(`${esc(rel)}:(\\d+)`));
    throw new Error(`${rel} failed to load in a vm context: ${(e && e.name) || 'Error'}${m ? ` at line ${m[1]}` : ''}`);
  }
  return module.exports;
};

// =================================================================== the tests
test('D13-1. every new file of plan section 1.1 exists; LICENSE is the MIT text byte for byte; package.json has license "MIT" and private true', () => {
  const bad = [];
  const missing = NEW_FILES.filter((f) => !isFile(f));
  if (missing.length) bad.push(`missing: ${missing.join(', ')}`);
  if (isFile('LICENSE')) {
    const lic = Buffer.from(rd('LICENSE'), 'utf8');   // a BOM or an invalid byte decodes to a character the fixture lacks
    const want = Buffer.from(LICENSE_TEXT, 'utf8');
    if (!lic.equals(want)) {
      let k = 0;
      while (k < lic.length && k < want.length && lic[k] === want[k]) k++;
      bad.push(`LICENSE differs from the MIT fixture at byte ${k} (line ${want.subarray(0, k).toString('utf8').split(NL).length}); LICENSE has ${lic.length} bytes, the fixture ${want.length}`);
    }
  }
  const pkg = JSON.parse(rd('package.json'));
  if (pkg.license !== 'MIT') bad.push(`package.json's license is ${JSON.stringify(pkg.license)}, not "MIT"`);
  if (pkg.private !== true) bad.push('package.json is not private: true');
  assert.ok(bad.length === 0, bad.join('; '));
});

test('D13-2. every relative link (Markdown and HTML href) in a package 13 text resolves to a tracked file, and every #anchor to a heading of its target (GitHub slugs); no link points into the README\'s protected ranges', () => {
  assert.deepEqual(SETUP_ERRORS, []);
  // a synthetic link whose fragment is a K4 surface, percent-encoded (made in memory, never shown) must be hidden
  assert.ok(linkHidden('README.md#' + encodeURIComponent(K4[0]), '[x](README.md#…)'), 'a link built from a K4 surface would be printed in a failure message');
  const bad = [];
  const cache = new Map();
  const anchorsFor = (target) => {
    if (cache.has(target)) return cache.get(target);
    let r;
    if (LOCAL_TEXT.has(target)) r = { ok: true, map: anchorsOf(LOCAL_TEXT.get(target), kindOf(target)) };
    else {
      const g = GUARDED.texts[target];
      r = g && g.ok ? { ok: true, map: anchorsOf(g.text, kindOf(target)) } : { ok: false, why: g ? g.why : 'not read' };
    }
    cache.set(target, r);
    return r;
  };
  let n = 0;
  for (const { u, links } of LINKS) {
    for (const { i, href } of links) {
      if (ABSOLUTE.test(href)) continue;
      n++;
      const at = where(u, i), hide = linkHidden(href, u.lines[i] ?? ''), show = hide ? `${at} ${WITHHELD_REF}` : `${at} (${href})`;
      const fail = (msg) => bad.push(hide ? `${show}: the link does not resolve` : `${show}: ${msg}`);
      const { target, frag } = splitLink(u, href);
      if (target.startsWith('..') || path.posix.isAbsolute(target)) { bad.push(`${show}: leaves the repository`); continue; }
      if (!TRACKED.has(target)) { fail(`${target} is not a tracked file`); continue; }
      if (frag === null) continue;
      if (frag === '') { bad.push(`${show}: an empty anchor`); continue; }
      if (neverRead(target) || !/\.(?:md|html?)$/.test(target)) {
        fail(`an anchor into ${target}, which has no headings this test may read (cite a line as \`path:line\` (\`token\`) instead)`);
        continue;
      }
      const a = anchorsFor(target);
      if (!a.ok) { fail(`${target} could not be read under the guard (${a.why})`); continue; }
      let anchor = frag;
      try { anchor = decodeURIComponent(frag); } catch { /* as written */ }
      const line = a.map.get(anchor) ?? a.map.get(anchor.toLowerCase());
      if (line === undefined) { fail(`no heading or anchor "${anchor}" in ${target}`); continue; }
      if (target === 'README.md' && inReadmeRanges(line)) bad.push(`${show}: a link into the README's protected ranges (lines 64-493 and 961-1009) is not allowed`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} relative links fail: ${short(bad)}`);
});

test('D13-3. every `path:line` (`token`) citation in a package 13 text names a line holding its token; src/app.js, a held-out file, the README\'s protected lines and a line that k4Holds flags are never cited', () => {
  assert.deepEqual(SETUP_ERRORS, []);
  // a synthetic citation whose token is a K4 surface (made in memory, never shown) must never be printed
  const synth = { file: 'synthetic', first: 1, lines: ['`src/sim.js:1` (`' + K4[0] + '`)'] };
  assert.ok(showRef(synth, 0, synth.lines[0]).endsWith(WITHHELD_REF), 'a citation holding a K4 surface would be printed in a failure message');
  const bad = [];
  let n = 0;
  for (const { u, cites } of CITES) {
    for (const c of cites) {
      n++;
      const at = showRef(u, c.i, c.raw);
      if (c.file === 'src/app.js') { bad.push(`${at}: src/app.js is never cited by line (it is never opened; cite the README, SPEC or a plan instead)`); continue; }
      if (neverRead(c.file)) { bad.push(`${at}: a held-out file is never cited by line`); continue; }
      if (c.file === 'README.md') {
        if (inReadmeRanges(c.a) || inReadmeRanges(c.b) || README_RANGES.some(([a, b]) => c.a < a && c.b > b)) { bad.push(`${at}: the README's protected lines are never cited`); continue; }
        const L = [];
        for (let k = c.a; k <= c.b; k++) L.push(RL[k - 1]);
        if (L.some((l) => l === undefined)) { bad.push(`${at}: README.md has no line ${c.b}`); continue; }
        if (L.some((l) => k4Holds(l, l, K4))) { bad.push(`${at}: the cited line holds a held-out preset surface (K4)`); continue; }
        if (!L.some((l) => l.includes(c.token))) bad.push(`${at}: the cited line does not hold its token`);
        continue;
      }
      if (c.file.startsWith('..') || path.posix.isAbsolute(c.file) || !isFile(c.file)) { bad.push(`${at}: no such file`); continue; }
      const g = GUARDED.lines[c.file];
      if (!g || !g.ok) { bad.push(`${at}: ${g && g.why === 'held-out' ? 'a held-out file is never cited by line' : 'the file could not be read'}`); continue; }
      const L = [];
      for (let k = c.a; k <= c.b; k++) L.push(g.at[k]);
      if (L.some((l) => l === null || l === undefined)) { bad.push(`${at}: ${c.file} has no line ${c.b}`); continue; }
      if (L.some((l) => k4Holds(l, l, K4))) { bad.push(`${at}: the cited line holds a held-out preset surface (K4)`); continue; }
      if (!L.some((l) => l.includes(c.token))) bad.push(`${at}: the cited line does not hold its token`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} line citations fail: ${short(bad)}`);
});

test('D13-4. every in-sample value quoted as `row.id`: display (or in a table whose first column is the row id and which has a Display or Value column) equals that row\'s display in its in-sample file, read under the guard; a row id in no in-sample file fails', () => {
  assert.deepEqual(SETUP_ERRORS, []);
  const refused = IN_SAMPLE.filter((f) => !GUARDED.rows[f] || !GUARDED.rows[f].ok);
  assert.ok(refused.length === 0, `in-sample files not read under the guard: ${refused.map((f) => `${f} (${GUARDED.rows[f] ? GUARDED.rows[f].why : 'not read'})`).join(', ')}`);
  assert.ok(IN_SAMPLE_IDS.size >= 200, `only ${IN_SAMPLE_IDS.size} in-sample row ids were read`);
  const bad = [];
  let n = 0;
  for (const u of UNITS) {
    for (const q of quotesOf(u)) {
      n++;
      const at = `${where(u, q.i)} \`${q.id}\``;
      const want = IN_SAMPLE_IDS.get(q.id);
      if (!want) { bad.push(`${at}: the row id is in no in-sample file`); continue; }
      const ds = [...want].map(norm);
      const ok = q.cell !== undefined ? ds.some((d) => q.cell === d) : ds.some((d) => q.rest.startsWith(d));
      if (!ok) bad.push(`${at}: the quoted value is not the row's display`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} in-sample quotations fail: ${short(bad)}`);
});

test('D13-5. every SPEC citation in a package 13 document resolves to a heading of SPEC.md (section numbers, decision records, B.1, B.2); a section sign that resolves to nothing fails; SPEC-HISTORY is never cited', () => {
  const bad = [];
  let n = 0;
  for (const u of DOC_UNITS) {
    const text = u.kind === 'html' ? decodeEnt(u.lines.join(NL)) : u.lines.join(NL);
    for (const c of citations(text)) {
      n++;
      const ok = !c.history && (c.key ? SPEC_HEADS.some((h) => h.key === c.key) : SPEC_HEADS.some((h) => h.num === c.num));
      if (!ok) bad.push(`${u.file}:${c.line} ${c.raw}${c.history ? ' (SPEC-HISTORY is never cited)' : ''}`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} SPEC citations do not resolve (write the documents' own sections, plan sections and licence clauses in words): ${short(bad)}`);
});

test('D13-6. CITATION.cff, line by line: cff-version 1.2.0, message, title, authors with names, type software, a single SPDX licence equal to package.json\'s, a quoted version, quoted dates, no tab', () => {
  assert.ok(isFile('CITATION.cff'), 'CITATION.cff is missing');
  const text = rd('CITATION.cff');
  const bad = [];
  if (text.includes('\t')) bad.push('a tab character');
  const lines = text.split(NL);
  const top = new Map();
  const authors = [];
  let inAuthors = false, cur = null;
  lines.forEach((l, k) => {
    if (/^\s*(?:#|$)/.test(l)) return;
    const m = l.match(/^([A-Za-z][\w-]*):(?:\s+(.*?))?\s*$/);
    if (m) {
      top.set(m[1], { v: m[2] ?? '', line: k + 1 });
      inAuthors = m[1] === 'authors';
      cur = null;
      return;
    }
    if (!inAuthors) return;
    const item = l.match(/^\s+-\s+(?:([\w-]+):\s*(.*?))?\s*$/);
    if (item) { cur = new Map(); authors.push(cur); if (item[1]) cur.set(item[1], item[2]); return; }
    const kv = l.match(/^\s+([\w-]+):\s*(.*?)\s*$/);
    if (kv && cur) cur.set(kv[1], kv[2]);
  });
  const val = (k) => (top.has(k) ? top.get(k).v.replace(/^(["'])(.*)\1$/, '$2') : null);
  if (val('cff-version') !== '1.2.0') bad.push('cff-version is not 1.2.0');
  for (const k of ['message', 'title']) if (!val(k)) bad.push(`no ${k}`);
  if (!top.has('authors')) bad.push('no authors');
  else if (!authors.length) bad.push('authors lists no one');
  authors.forEach((a, k) => {
    const named = (x) => a.has(x) && a.get(x).replace(/^(["'])(.*)\1$/, '$2').trim() !== '';
    if (!((named('family-names') && named('given-names')) || named('name'))) bad.push(`author ${k + 1} has neither family-names and given-names nor name`);
  });
  if (val('type') !== 'software') bad.push('type is not software');
  const pkg = JSON.parse(rd('package.json'));
  const lic = val('license');
  if (!lic) bad.push('license is not a single value');
  else if (!/^[A-Za-z0-9.+-]+$/.test(lic)) bad.push(`license "${lic}" is not a single SPDX id`);
  else if (lic !== pkg.license) bad.push(`license ${lic} differs from package.json's ${pkg.license}`);
  if (!top.has('version')) bad.push('no version');
  else if (!/^(["']).+\1$/.test(top.get('version').v)) bad.push('version is not quoted');
  lines.forEach((l, k) => {
    const m = l.match(/^\s*(?:-\s+)?([\w-]+):\s*(.*?)\s*$/);
    if (!m) return;
    const v = m[2];
    if (/^date/i.test(m[1]) && !/^(["'])\d{4}-\d{2}-\d{2}\1$/.test(v)) bad.push(`line ${k + 1}: ${m[1]} is not a quoted YYYY-MM-DD date`);
    else if (/^\d{4}-\d{2}-\d{2}$/.test(v)) bad.push(`line ${k + 1}: an unquoted date`);
  });
  assert.ok(bad.length === 0, `CITATION.cff: ${bad.join('; ')}`);
});

test('D13-7. the write-up\'s parameter-classification appendix lists every key of ZSim.CONSTANTS, ZOfficial.CONSTANTS, ZSim.PARAM_META, the hidden ZSim.DEFAULT_PARAMS hooks, ZSim.PATHOGEN.CONSTANTS, ZSim.PATHOGEN.PARAM_META and the pathogen-only hidden hooks, each with exactly one of the five classes and a source', () => {
  assert.ok(isFile('docs/methods.md'), 'docs/methods.md is missing');
  const Z = loadVm('src/sim.js'), O = loadVm('src/official.js');
  const P = Z.PATHOGEN;                         // only CONSTANTS, PARAM_META and DEFAULT_PARAMS are read, never the presets
  const metaKeys = (a) => (Array.isArray(a) ? a.map((e) => e.key) : Object.keys(a));
  const userKeys = new Set(metaKeys(Z.PARAM_META)), pgMeta = new Set(metaKeys(P.PARAM_META));
  const hooks = Object.keys(Z.DEFAULT_PARAMS).filter((k) => !userKeys.has(k));
  const pgHooks = Object.keys(P.DEFAULT_PARAMS).filter((k) => !(k in Z.DEFAULT_PARAMS) && !pgMeta.has(k));
  const GROUPS = new Map([
    ['ZSim.CONSTANTS', { valid: Object.keys(Z.CONSTANTS), need: Object.keys(Z.CONSTANTS) }],
    ['ZOfficial.CONSTANTS', { valid: Object.keys(O.CONSTANTS), need: Object.keys(O.CONSTANTS) }],
    ['ZSim.PARAM_META', { valid: [...userKeys], need: [...userKeys] }],
    ['ZSim.DEFAULT_PARAMS', { valid: Object.keys(Z.DEFAULT_PARAMS), need: hooks }],
    ['ZSim.PATHOGEN.CONSTANTS', { valid: Object.keys(P.CONSTANTS), need: Object.keys(P.CONSTANTS) }],
    ['ZSim.PATHOGEN.PARAM_META', { valid: [...pgMeta], need: [...pgMeta] }],
    ['ZSim.PATHOGEN.DEFAULT_PARAMS', { valid: Object.keys(P.DEFAULT_PARAMS), need: pgHooks }],
  ]);
  for (const [g, { need }] of GROUPS) assert.ok(need.length > 0, `${g}: no keys were read from the engine`);
  const OBJ = /\b(ZSim\.PATHOGEN\.(?:CONSTANTS|PARAM_META|DEFAULT_PARAMS)|ZSim\.(?:CONSTANTS|PARAM_META|DEFAULT_PARAMS)|ZOfficial\.CONSTANTS)\b/g;
  const QUAL = /^(ZSim\.PATHOGEN\.(?:CONSTANTS|PARAM_META|DEFAULT_PARAMS)|ZSim\.(?:CONSTANTS|PARAM_META|DEFAULT_PARAMS)|ZOfficial\.CONSTANTS)\.(.+)$/;
  const CLASSES = ['data', 'literature (source value)', 'literature (bracketed)', 'calibrated', 'design'];
  const classOf = (c) => {
    const t = norm(c.replace(/[*_`]/g, '').replace(/\.$/, '')).toLowerCase();
    if (CLASSES.includes(t)) return t;
    return t === 'design (not stated)' ? 'design' : null;
  };
  // the appendix: the heading of the lettered appendix B, or one naming the parameter classification
  const u = { file: 'docs/methods.md', kind: 'md', first: 1, lines: rd('docs/methods.md').split(NL) };
  const pl = proseLines(u);
  const hd = (l) => l.match(/^ {0,3}(#{1,6})\s+(.*)$/);
  let s = pl.findIndex(([, l]) => hd(l) && /^Appendix\s+B\b/i.test(hd(l)[2]));
  if (s < 0) s = pl.findIndex(([, l]) => hd(l) && /parameter classification/i.test(hd(l)[2]));
  assert.ok(s >= 0, 'docs/methods.md has no parameter-classification appendix (a heading starting with the appendix letter B, or naming "parameter classification")');
  const lev = hd(pl[s][1])[1].length;
  let e = pl.findIndex(([, l], k) => k > s && hd(l) && hd(l)[1].length <= lev);
  if (e < 0) e = pl.length;
  const sec = { ...u, lines: u.lines.slice(pl[s][0], e < pl.length ? pl[e][0] : u.lines.length), first: pl[s][0] + 1 };
  const tables = tablesOf(sec);
  const tableLines = new Set(tables.flatMap((t) => [t.start, t.start + 1, ...t.rows.map((r) => r.i)]));
  const ctxAt = new Map();
  let ctx = null;
  for (const [i, l] of proseLines(sec)) {
    if (!tableLines.has(i) && l.trim()) { const m = [...l.matchAll(OBJ)]; if (m.length) ctx = m[0][1]; }
    ctxAt.set(i, ctx);
  }
  const seen = new Map();                       // group -> Map(key -> [classes])
  const bad = [];
  let rows = 0;
  for (const t of tables) {
    const hs = t.header.map((h) => bare(h).toLowerCase());
    const cc = hs.findIndex((h) => /\bclass\b/.test(h)), sc = hs.findIndex((h) => /\bsource/.test(h));
    if (cc < 0 || sc < 0) continue;
    let kc = hs.findIndex((h) => /^(?:key|constant|parameter|hook|name|id)s?\b/.test(h));
    if (kc < 0) kc = 0;
    const oc = hs.findIndex((h) => /\b(?:object|group|set)\b/.test(h));
    for (const r of t.rows) {
      rows++;
      const at = `docs/methods.md:${sec.first + r.i}`;
      let key = firstToken(r.cells[kc] ?? ''), group = null;
      const q = key.match(QUAL);
      if (q) { group = q[1]; key = q[2]; }
      else if (oc >= 0) { const m = [...(r.cells[oc] ?? '').matchAll(OBJ)]; group = m.length ? m[0][1] : null; }
      else group = ctxAt.get(t.start) ?? null;
      if (!group) { bad.push(`${at} \`${key}\`: no object (qualify the key, add an Object column, or name the object in a heading or caption above the table)`); continue; }
      if (!GROUPS.get(group).valid.includes(key)) { bad.push(`${at} \`${key}\` is not a key of ${group}`); continue; }
      const cls = classOf(r.cells[cc] ?? '');
      if (!cls) bad.push(`${at} \`${key}\` (${group}): the class is not exactly one of ${CLASSES.join(', ')} (or "design (not stated)")`);
      const src = bare(r.cells[sc] ?? '');
      if (!src || /^(?:[—–-]+|n\/a|none|tbd|\?)$/i.test(src)) bad.push(`${at} \`${key}\` (${group}): no source`);
      if (!seen.has(group)) seen.set(group, new Map());
      const m = seen.get(group);
      m.set(key, [...(m.get(key) || []), cls]);
    }
  }
  for (const [g, { need }] of GROUPS) {
    const m = seen.get(g) || new Map();
    const miss = need.filter((k) => !m.has(k));
    if (miss.length) bad.push(`${g}: ${miss.length} of ${need.length} keys not listed (${short(miss, 8)})`);
    const twice = [...m].filter(([, cs]) => cs.length > 1).map(([k]) => k);
    if (twice.length) bad.push(`${g}: listed more than once: ${short(twice, 8)}`);
  }
  assert.ok(bad.length === 0, `${bad.length} problems in ${rows} classification rows: ${short(bad)}`);
});

test('D13-8. the handouts file: no script, no on… attribute, no remote src, href, url( or @import; lang="en"; a print rule; one h1 and no skipped heading level; a th in every table; the footer on every handout; in-world text naming no real organisation', () => {
  const F = 'docs/facilitator/handouts.html';
  assert.ok(isFile(F), `${F} is missing`);
  const raw = rd(F);
  const html = raw.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' '));
  const bad = [];
  if (/<script\b/i.test(html)) bad.push('a <script> element');
  for (const m of html.matchAll(/<[a-zA-Z][^>]*>/g)) if (/\son[a-z]+\s*=/i.test(m[0])) { bad.push(`an on… attribute at line ${html.slice(0, m.index).split(NL).length}`); break; }
  const remote = [/\b(?:src|srcset|href)\s*=\s*["']?\s*(?:https?:|\/\/)/i, /url\(\s*["']?\s*(?:https?:|\/\/)/i, /@import\s+(?:url\(\s*)?["']?\s*(?:https?:|\/\/)/i];
  for (const re of remote) { const m = html.match(re); if (m) bad.push(`a remote reference at line ${html.slice(0, m.index).split(NL).length}`); }
  if (!/<html\b[^>]*\slang\s*=\s*(["']?)en\1[\s>/]/i.test(html)) bad.push('the root element has no lang="en"');
  if (!/@media\s+print\b/i.test(html)) bad.push('no @media print rule');
  const levels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => +m[1]);
  if (levels.filter((x) => x === 1).length !== 1) bad.push(`${levels.filter((x) => x === 1).length} <h1> elements, not one`);
  if (levels.length && levels[0] !== 1) bad.push('the first heading is not the <h1>');
  for (let k = 1; k < levels.length; k++) if (levels[k] > levels[k - 1] + 1) { bad.push(`a skipped heading level (h${levels[k - 1]} to h${levels[k]})`); break; }
  const tables = [...html.matchAll(/<table\b[\s\S]*?<\/table>/gi)];
  const noTh = tables.filter((m) => !/<th\b/i.test(m[0])).length;
  if (noTh) bad.push(`${noTh} of ${tables.length} tables have no <th>`);
  // elements by class token, with their inner HTML (matching close tag by depth)
  const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  const byClass = (cls) => {
    const out = [];
    for (const m of html.matchAll(/<([a-zA-Z][\w-]*)\b([^>]*)>/g)) {
      const cm = m[2].match(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
      if (!cm || !(cm[1] ?? cm[2] ?? cm[3]).split(/\s+/).includes(cls)) continue;
      const tag = m[1].toLowerCase(), from = m.index + m[0].length;
      if (VOID.has(tag) || /\/\s*$/.test(m[2])) { out.push({ line: html.slice(0, m.index).split(NL).length, inner: '' }); continue; }
      const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
      re.lastIndex = from;
      let depth = 1, end = html.length, t;
      while ((t = re.exec(html))) { if (t[1]) { if (--depth === 0) { end = t.index; break; } } else if (!/\/\s*>$/.test(t[0])) depth++; }
      out.push({ line: html.slice(0, m.index).split(NL).length, inner: html.slice(from, end) });
    }
    return out;
  };
  const text = (s) => norm(decodeEnt(s.replace(/<style\b[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]*>/g, ' ')));
  const FOOTER = 'Zed Atlas · for training, not forecasting · v15 · © 2026 Stratos Samaras · CC BY 4.0 · https://creativecommons.org/licenses/by/4.0/ (see NOTICE.md)';
  const handouts = byClass('handout');
  if (!handouts.length) bad.push('no handout sections (elements with the class "handout")');
  for (const h of handouts) if (!text(h.inner).includes(FOOTER)) bad.push(`the handout at line ${h.line} lacks the footer "${FOOTER}"`);
  const inWorld = byClass('in-world');
  if (!inWorld.length) bad.push('no element with the class "in-world"');
  const ORGS = [/\bWHO\b/, /World Health Organi[sz]ation/i, /World Bank/i, /\bUN\b/, /\bCDC\b/, /\bECDC\b/, /Red Cross/i, /\bMSF\b/];
  for (const w of inWorld) { const t = text(w.inner); const o = ORGS.find((re) => re.test(t)); if (o) bad.push(`the in-world element at line ${w.line} names a real organisation (${o.source.replace(/\\b/g, '')})`); }
  assert.ok(bad.length === 0, `${F}: ${bad.join('; ')}`);
});

// D13-9's phrases (plan section 8.2). Each banned phrase is allowed only inside a fixed allow-list phrase that covers it.
const HARD = ['WHO-endorsed', 'endorsed by WHO', 'WHO-approved', 'WHO-compliant', 'WHO compliant', 'aligned with WHO',
  'validated model', 'model is validated', 'peer-reviewed', 'WCAG-compliant', 'WCAG compliant', 'compliant with WCAG',
  'WCAG certified', 'certified accessible', 'independent review', 'independently reviewed', 'reviewed by an epidemic modeller',
  'expert-reviewed', 'externally reviewed'];
const NEG = ['not', 'not a', 'not an', 'no', 'never', 'never a', 'without', 'nor', 'not been', 'not yet', 'no claim of'];
const SOFT = [/(?<![\w])forecast/gi, /(?<![\w])peer[\s-]+review/gi, /(?<![\w])certified/gi];
const ALLOW = [
  ...HARD.flatMap((p) => NEG.map((n) => `${n} ${p}`)),
  'not a forecast', 'not forecasts', 'not a forecasting tool', 'not a forecasting', 'not forecasting', 'not for forecasting',
  'no forecast', 'no forecasts', 'no forecasting', 'never a forecast', 'never forecasts', 'does not forecast', 'do not forecast',
  'cannot forecast', 'not to forecast', 'makes no forecast', 'make no forecast', 'nor a forecast',
  'Illustrative scenario: not a forecast', 'a guideline for forecasting studies', 'forecasting and prediction research',
  'not peer reviewed', 'not peer-reviewed', 'not external peer review', 'not externally peer reviewed', 'no peer review',
  'no external peer review', 'not been peer reviewed', 'not been peer-reviewed', 'without peer review', 'never peer reviewed',
  'never "certified" or "compliant"', 'never "certified"', 'not certified', 'never certified',
  // the exact title of a cited work (plan section 8.2): NOAA PSL's disclaimer page, which R-LX's round-2 report (L-21)
  // cites and docs/methods-review.md pastes verbatim (gate G3, resolved by Claude under the user's delegation)
  'Datasets, Products Forecasts and General Webpage Disclaimer',
];
const phraseRe = (p) => p.trim().split(/\s+/).map((w) => esc(w).replace(/["“”]/g, '["“”]')).join('\\s+');
const HARD_RE = HARD.map((p) => ({ p, re: new RegExp(`(?<![\\w])${phraseRe(p)}`, 'gi') }));
const ALLOW_RE = [...new Set(ALLOW.map((p) => p.toLowerCase()))].map((p) => new RegExp(`(?<![\\w])${phraseRe(p)}`, 'gi'));

test('D13-9. wording: no package 13 text claims WHO endorsement, validation, peer or independent review, WCAG compliance or certification, or forecasting, except inside the fixed allow-list (negations, the stamp, the EPIFORGE heading and cited titles)', () => {
  const bad = [];
  for (const u of UNITS) {
    const orig = u.lines.join(NL);
    let t = orig;
    if (u.kind === 'html') t = t.replace(/<[^>]*>/g, (m) => m.replace(/[^\n]/g, ' ')).replace(/&nbsp;/gi, '      ');
    if (u.kind === 'md') t = t.replace(/[*_`]/g, ' ');
    const flat = t.replace(/\n/g, ' ');
    const lineOf = (off) => orig.slice(0, off).split(NL).length - 1;
    const spans = ALLOW_RE.flatMap((re) => [...flat.matchAll(re)].map((m) => [m.index, m.index + m[0].length]));
    const covered = (a, b) => spans.some(([x, y]) => x <= a && y >= b);
    // lines where the soft words may stand: the EPIFORGE appendix's heading, and bibliography entries (a DOI, ISBN,
    // WHO code or URL on a line of a References or Bibliography section)
    const softOk = new Set();
    let refLev = 0;
    for (const [i, l] of proseLines(u)) {
      const h = u.kind === 'md' ? l.match(/^ {0,3}(#{1,6})\s+(.*)$/) : null;
      if (h) {
        if (/EPIFORGE/.test(h[2])) softOk.add(i);
        if (refLev && h[1].length <= refLev) refLev = 0;
        if (/\b(?:references|bibliography)\b/i.test(h[2])) refLev = h[1].length;
        continue;
      }
      if (refLev && /\b10\.\d{4,9}\/|\bISBN\b|\bWHO\/[A-Z]|https?:\/\//.test(l)) softOk.add(i);
    }
    for (const { p, re } of HARD_RE) for (const m of flat.matchAll(re)) if (!covered(m.index, m.index + m[0].length)) bad.push(`${where(u, lineOf(m.index))}: "${p}"`);
    for (const re of SOFT) for (const m of flat.matchAll(re)) {
      const i = lineOf(m.index);
      if (softOk.has(i) || covered(m.index, m.index + m[0].length)) continue;
      const word = flat.slice(m.index).match(/^[\w-]+(?:\s+review\w*)?/)[0];
      bad.push(`${where(u, i)}: "${word}"`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} phrases outside the allow-list: ${short(bad, 20)}`);
});

test('D13-10. wherever a package 13 document holds the first 40 characters of the intended-use statement, the full ZExercise.USE follows verbatim', () => {
  const USE = loadVm('src/exercise.js').USE;
  assert.ok(typeof USE === 'string' && USE.length > 40, 'ZExercise.USE was not read');
  const head = USE.slice(0, 40);
  const bad = [];
  let n = 0;
  for (const u of DOC_UNITS) {
    const text = u.kind === 'html' ? decodeEnt(u.lines.join(NL)) : u.lines.join(NL);
    for (let k = text.indexOf(head); k >= 0; k = text.indexOf(head, k + 1)) {
      n++;
      if (!text.startsWith(USE, k)) bad.push(`${u.file}:${text.slice(0, k).split(NL).length}`);
    }
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} quotations of the statement are not verbatim (keep it on one line): ${bad.join(', ')}`);
});

test('D13-11. the README\'s protected ranges and its lines before package 13\'s section (but the in-place lines) match the G0 fixture; the markers are on lines 969 and 1009; docs/offline.md changed on its in-place line only (numbers only)', () => {
  const L = textLines(README);
  const bad = [];
  for (const r of FX.readme.protected) if (sha256(L.slice(r.from - 1, r.to).join(NL)) !== r.sha256) bad.push(`lines ${r.from}-${r.to}: sha256 differs`);
  const found = (mark) => L.slice(0, FX.readme.before.to).flatMap((l, k) => (l.includes(mark) ? [k + 1] : []));
  const b = found(MARK_BEGIN), e = found(MARK_END);
  if (b.length !== 1 || b[0] !== FX.readme.markers.begin) bad.push(`the begin marker is on line(s) ${b.join(', ') || 'none'}, expected ${FX.readme.markers.begin}`);
  if (e.length !== 1 || e[0] !== FX.readme.markers.end) bad.push(`the end marker is on line(s) ${e.join(', ') || 'none'}, expected ${FX.readme.markers.end}`);
  for (const n of FX.readme.inPlace) if (inReadmeRanges(n)) bad.push(`in-place line ${n} lies in a protected range`);
  const skip = new Set(FX.readme.inPlace);
  const kept = L.slice(0, FX.readme.before.to).filter((_, k) => !skip.has(k + 1));
  if (sha256(kept.join(NL)) !== FX.readme.before.sha256ExceptInPlace) bad.push(`lines 1-${FX.readme.before.to} (but ${FX.readme.inPlace.join(', ')}): sha256 differs`);
  if (P13_AT) {
    if (P13_AT <= FX.readme.before.to) bad.push(`package 13's heading is on line ${P13_AT}, not after line ${FX.readme.before.to}`);
    else for (let k = FX.readme.before.to + 1; k < P13_AT; k++) if (L[k - 1].trim() !== '') { bad.push(`line ${k}, before package 13's heading, is not blank`); break; }
  } else if (L.length !== FX.readme.lines) bad.push(`README.md has ${L.length} lines and no package 13 heading; the fixture has ${FX.readme.lines}`);
  // docs/offline.md: the same line count, and every line but the in-place ones as at the fixture's commit
  const base = textLines(git('show', `${FX.capturedAt.readmeAsOf}:${FX.offline.file}`));
  const now = textLines(OFFLINE);
  if (now.length !== FX.offline.lines) bad.push(`${FX.offline.file} has ${now.length} lines, not ${FX.offline.lines}`);
  else {
    const off = new Set(FX.offline.inPlace);
    const changed = now.flatMap((l, k) => (!off.has(k + 1) && l !== base[k] ? [k + 1] : []));
    if (changed.length) bad.push(`${FX.offline.file}: lines changed outside the in-place line(s): ${short(changed.map(String), 10)}`);
  }
  assert.ok(bad.length === 0, `README.md: ${bad.join('; ')}`);
});

// spec-check item 5's licence patterns (tools/spec-check.mjs LICENCE_RES, not exported; the same list).
const LICENCE_RES = [/CC BY(?:-[A-Z]{2})*(?:-[A-Z]{2})? \d\.\d(?: IGO)?/g, /public domain/gi, /ODbL/g, /WHO terms(?: of use)?/g, /no restrictions/gi];
const SPDX_FIXED = ['ISC', 'BSD-3-Clause', 'MIT', 'Unlicense', 'Apache-2.0', 'PSF-2.0', 'OFL-1.1', 'MPL-2.0'];

test('D13-12. NOTICE.md names every tracked data file, every source name and licence id of the spec\'s data-sources section, every vendored package and every SPDX id of the vendored files and notices', () => {
  assert.ok(isFile('NOTICE.md'), 'NOTICE.md is missing');
  const N = rd('NOTICE.md');
  const bad = [];
  const data = git('ls-files', '-z', 'data').split('\0').filter(Boolean);
  const refs = data.filter((f) => f.startsWith('data/reference/'));
  for (const f of data) {
    const rel = f.slice('data/'.length);
    if (N.includes(f) || new RegExp(`(?<![\\w./-])${esc(rel)}(?![\\w/-])`).test(N)) continue;
    bad.push(f.startsWith('data/reference/') ? `data/reference/ file ${refs.indexOf(f) + 1} of ${refs.length} in \`git ls-files data/reference\` (name withheld)` : f);
  }
  const t43 = sectionText(SPEC, '4.3');
  assert.ok(t43.length > 0, 'SPEC.md has no data-sources section (4.3)');
  for (const s of SOURCE_NAMES) if (t43.includes(s) && !N.includes(s)) bad.push(`source "${s}"`);
  const ids = new Set();
  for (const re of LICENCE_RES) for (const m of t43.matchAll(re)) ids.add(m[0]);
  for (const id of ids) if (!new RegExp(esc(id), 'i').test(N)) bad.push(`licence "${id}"`);
  const man = JSON.parse(rd('vendor/manifest.json'));
  const files = Array.isArray(man.files) ? man.files : [];
  assert.ok(files.length > 0, 'vendor/manifest.json lists no files');
  for (const p of new Set(files.map((f) => f.package))) if (!N.includes(p)) bad.push(`vendored package ${p}`);
  const spdx = new Set(SPDX_FIXED);
  const addIds = (v) => { if (typeof v === 'string') for (const x of v.split(/\s+(?:OR|AND|WITH)\s+|[()]/)) if (x.trim()) spdx.add(x.trim()); };
  for (const f of files) {
    addIds(f.licence); addIds(f.cdnjsLicence);
    for (const k of ['notices', 'moduleLicences']) for (const x of Array.isArray(f[k]) ? f[k] : []) addIds(x && x.licence);
  }
  for (const id of spdx) if (!new RegExp(`(?<![\\w.-])${esc(id)}(?![\\w-]|\\.\\d)`).test(N)) bad.push(`SPDX id ${id}`);
  assert.ok(bad.length === 0, `NOTICE.md does not name: ${short(bad, 20)}`);
});

test('D13-13. no line of a package 13 text, or of SPEC.md changed since 56679e3, holds a K4 surface, a line of a protected range of src/app.js (within 10), a README protected line or a run of 40 characters or more of one found in no public source, or a ZDATA or realism-global assignment (file and line number only)', () => {
  assert.ok(K4.length >= 12, `the held-out preset surfaces were not read (${K4.length})`);
  assert.ok(LOC.problems.length === 0 && LOC.ranges.length > 0, 'the protected ranges of src/app.js could not be located');
  assert.ok(PROTECTED.length > 0, 'no protected text was read');
  assert.ok(README_PROT.length > 0, 'no README protected line was read');
  assert.ok(SPEC_CHANGED !== null, `SPEC.md's changes since ${BASE} could not be read (git diff failed)`);
  assert.ok(PUBLIC_TEXT !== null && PROT_GRAMS.size > 0, 'the public sources or the README protected runs for the partial-run check could not be read');
  const bad = [];
  let n = 0;
  for (const u of [...UNITS, ...SPEC_CHANGED]) {
    u.lines.forEach((l, i) => {
      n++;
      if (k4Holds(l, l, K4)) bad.push(`${where(u, i)} (K4)`);
      else if (holdsProtected(l)) bad.push(`${where(u, i)} (a protected line of src/app.js)`);
      else if (holdsReadmeProtected(l)) bad.push(`${where(u, i)} (a README protected line)`);
      else if (BUILD_DATA.test(l)) bad.push(`${where(u, i)} (a build-data assignment)`);
      else { const r = privateRun(l); if (r) bad.push(`${where(u, i)} (a ${r}-character run of a README protected line, in no public source)`); }
    });
  }
  assert.ok(bad.length === 0, `${bad.length} of ${n} lines fail: ${short(bad, 30)}`);
});
