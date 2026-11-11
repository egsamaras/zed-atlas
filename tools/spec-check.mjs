#!/usr/bin/env node
// tools/spec-check.mjs: the spec completeness check (SPEC §7.8; test S-1 in test/spec.test.mjs).
//
//   node tools/spec-check.mjs                    # all 17 items; exit 1 if any fails
//   node tools/spec-check.mjs --item 3 [--json]  # one item; --json prints the results as JSON
//   node tools/spec-check.mjs --extract <commit> [--json]   # the normative units of that commit's SPEC.md (§7.8)
//   node tools/spec-check.mjs --show <unit id>   # one unit's text (from the pre-consolidation spec)
//   node tools/spec-check.mjs --list <old §>     # the units of an old section, with their dispositions
//
// --extract, --show and --list print text of the pre-consolidation spec, which holds held-out results: reading their
// output is an exposure to log (SPEC §7.5). The 17 items never print a held-out value: item 15 names a row id only.
// The pre-consolidation commit is read from SPEC-HISTORY.md's marker line. The tool reads REALISM_FILE and
// tools/realism-v6.json in memory (row ids, targets and, for item 15, held-out display strings, never printed) and
// never opens the two held-out reference files.
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join, resolve, relative, basename } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);

export const SIZE_CEILING = null;     // none since Appendix A33 (the user lifted it; A25 had set 450,000 bytes)
export const SIZE_TARGET = 335000;    // bytes, reported
export const HISTORY_FILE = "SPEC-HISTORY.md";
export const LEDGER_FILE = "tools/spec-ledger.json";
export const CITE_LEDGER_FILE = "tools/spec-cite-ledger.json";
const HELD_OUT_REFS = /^(sars-2003|mpox-2022)/;

// ---------------------------------------------------------------- reading -----------------------------------------
const rd = (p) => readFileSync(join(ROOT, p), "utf8");
const exists = (p) => existsSync(join(ROOT, p));

// The commit whose SPEC.md the history file copies, and the byte range of the copy.
export function historyInfo(root = ROOT) {
  const buf = readFileSync(join(root, HISTORY_FILE));
  const s = buf.toString("latin1");
  const m = s.match(/<!-- SPEC-HISTORY: copy of SPEC\.md at commit ([0-9a-f]{40}) begins on the next line -->\n/);
  if (!m) throw new Error(`${HISTORY_FILE}: no "copy of SPEC.md at commit … begins on the next line" marker`);
  return { commit: m[1], start: m.index + m[0].length, buf };
}
export function gitShow(commit, path = "SPEC.md", root = ROOT) {
  return execFileSync("git", ["show", `${commit}:${path}`], { cwd: root, maxBuffer: 1 << 27 });
}

// ---------------------------------------------------------------- the unit extraction (SPEC §7.8) -----------------
const WORDS = /\b(must|never|only|exactly|always|at least|at most|no more than|no fewer than|required|may not|cannot)\b/i;
const SIGNS = /[≤≥<>]/;
const NUMUNIT = /\d\s*(%|ms|s|KB|MB|bytes?|days?|seeds?|runs?|px|km|×)(?![A-Za-z0-9])/;
export const isNormative = (t) => WORDS.test(t) || SIGNS.test(t) || NUMUNIT.test(t);
export const collapse = (t) => t.replace(/\s+/g, " ").trim();
export const unitHash = (t) => createHash("sha256").update(collapse(t)).digest("hex").slice(0, 8);

/** Cut a spec into units: table rows (not header or separator rows), list items (with their continuation lines),
 *  prose sentences. Fenced code and headings are skipped. Each unit: {id, sec, line, kind, text, normative}. */
export function extractUnits(text) {
  const lines = text.split("\n");
  const units = [];
  let sec = "0", inFence = false, para = [], paraLine = 0, item = null;
  const push = (line, kind, t) => units.push({ sec, line, kind, text: collapse(t) });
  const flushPara = () => {
    if (!para.length) return;
    const t = collapse(para.join(" "));
    for (const p of t.split(/(?<=[.!?])\s+(?=[A-Z`(*"])/)) if (p.trim()) push(paraLine, "sentence", p);
    para = [];
  };
  const flushItem = () => { if (item) { push(item.line, "item", item.text); item = null; } };
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    if (/^\s*```/.test(raw)) { flushPara(); flushItem(); inFence = !inFence; continue; }
    if (inFence) continue;
    const h = raw.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      flushPara(); flushItem();
      const m = h[2].match(/^(\d+(?:\.\d+)*)\.?\s/);
      if (m) sec = m[1];
      continue;
    }
    if (/^\s*$/.test(raw) || /^---\s*$/.test(raw)) { flushPara(); flushItem(); continue; }
    if (/^\s*\|.*\|\s*$/.test(raw)) {
      flushPara(); flushItem();
      if (/^\s*\|[\s:|-]+\|\s*$/.test(raw)) continue;                                   // separator row
      const next = lines[i + 1] || "";
      if (/^\s*\|[\s:|-]+\|\s*$/.test(next) && /-/.test(next)) continue;                  // header row
      push(i + 1, "row", raw);
      continue;
    }
    const li = raw.match(/^(\s*)(?:[-*]|\d+[a-z]?\.)\s+(.*)$/);
    if (li) { flushPara(); flushItem(); item = { line: i + 1, text: li[2] }; continue; }
    if (item && /^\s+\S/.test(raw)) { item.text += " " + raw.trim(); continue; }
    flushItem();
    if (!para.length) paraLine = i + 1;
    para.push(raw.trim().replace(/^>\s*/, ""));
  }
  flushPara(); flushItem();
  const seen = new Map();
  for (const u of units) {
    u.normative = isNormative(u.text);
    const base = `${u.sec}:${unitHash(u.text)}`;
    const n = (seen.get(base) || 0) + 1;
    seen.set(base, n);
    u.id = n === 1 ? base : `${base}-${n}`;
  }
  return units;
}
export const normativeUnits = (text) => extractUnits(text).filter((u) => u.normative);

// ---------------------------------------------------------------- headings and sections ---------------------------
/** Headings of a markdown text: {level, title, num (numbered: "2.7.3"), key (num, "A5", "App. B", "B.1" or title), line}. */
export function headings(text) {
  const out = [];
  let inFence = false;
  text.split("\n").forEach((l, i) => {
    if (/^\s*```/.test(l)) inFence = !inFence;
    if (inFence) return;
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (!h) return;
    const title = h[2].trim();
    let num = null, key = title, m;
    if ((m = title.match(/^(\d+(?:\.\d+)*)\.?\s/))) num = key = m[1];
    else if ((m = title.match(/^Appendix ([A-Z])\./))) key = `App. ${m[1]}`;
    else if ((m = title.match(/^(A\d+)\./))) key = m[1];
    else if ((m = title.match(/^([A-Z]\.\d+)\s/))) key = m[1];
    out.push({ level: h[1].length, title, num, key, line: i + 1 });
  });
  return out;
}
/** The text of the section whose key is `key`, up to the next heading of the same or a higher level. */
export function sectionText(text, key) {
  const lines = text.split("\n");
  const hs = headings(text);
  const k = hs.findIndex((h) => h.key === key);
  if (k < 0) return "";
  const lev = hs[k].level;
  let end = lines.length;
  for (let j = k + 1; j < hs.length; j++) if (hs[j].level <= lev) { end = hs[j].line - 1; break; }
  return lines.slice(hs[k].line, end).join("\n");
}
const has = (text, needle) => text.includes(needle);
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");
/** An id appears as itself: not inside a longer id ("covid.rho" is not in "covid.rhoMedianDay" or "covid.rho.x"). */
const idIn = (text, id) => new RegExp(`(?<![\\w.-])${escapeRe(id)}(?![\\w-]|\\.\\w)`).test(text);

// ---------------------------------------------------------------- Appendix C ---------------------------------------
/** Appendix C rows: {key (old number or quoted title), targets: [new keys], history: text}. */
export function appendixC(spec) {
  const t = sectionText(spec, "App. C");
  const rows = [];
  for (const l of t.split("\n")) {
    const m = l.match(/^\|\s*(?:`§(\d+(?:\.\d+)*)`[^|]*|"((?:[^"\\]|\\.)*)")\s*\|\s*([^|]*)\|\s*(.*)\|\s*$/);
    if (!m) continue;
    const targets = m[3].trim() === "—" ? [] : m[3].split(",").map((x) => x.trim()).filter(Boolean)
      .map((x) => x.replace(/^§/, ""));
    rows.push({ key: m[1] || m[2], targets, history: m[4].trim() });
  }
  return rows;
}
/** Does a target key (2.7.3, A5, App. B) exist as a heading of the new spec? */
export function targetExists(specHeads, target) {
  const k = target.replace(/^§/, "");
  return specHeads.some((h) => h.key === k);
}

// ---------------------------------------------------------------- citations (maintained files, SPEC §7.8.1) --------
export const MAINTAINED = [
  { dir: "src", re: /\.(js|css)$|^index\.html$/ },
  { file: "build.mjs" },
  { dir: "tools", re: /\.mjs$/ },
  { dir: "tools/regions", re: /\.(mjs|py)$/ },
  { dir: "tools/climate", re: /\.mjs$/ },
  { dir: "test", re: /\.mjs$/ },
  { file: "README.md" },
];
export function maintainedFiles(root = ROOT) {
  const out = [];
  for (const m of MAINTAINED) {
    if (m.file) { if (existsSync(join(root, m.file))) out.push(m.file); continue; }
    for (const f of readdirSync(join(root, m.dir)).sort()) {
      const p = `${m.dir}/${f}`;
      if (statSync(join(root, p)).isFile() && m.re.test(f)) out.push(p);
    }
  }
  return out;
}
/** Every SPEC citation in a text: {line, col, num (a section number) or key (an appendix: "A3", "App. B", "B.1"),
 *  history (prefixed SPEC-HISTORY), raw}. A citation is § followed by a section number; in lists and ranges each § is
 *  a citation of its own. Three more forms are read as citations so that none escapes the check: the end of a range
 *  written without its own § ("§a.b-c.d"), SPEC cited without § ("SPEC a.b", "SPEC section a.b"), and an appendix
 *  ("Appendix A3", "Appendix B", "Appendix B.1"). */
export function citations(text) {
  const out = [];
  text.split("\n").forEach((l, i) => {
    const push = (m, o) => out.push({ line: i + 1, col: m.index + 1, raw: m[0], history: false, ...o });
    for (const m of l.matchAll(/(SPEC-HISTORY\s+)?§\s?(\d+(?:\.\d+)*)/g)) push(m, { num: m[2], history: !!m[1] });
    for (const m of l.matchAll(/(SPEC-HISTORY\s+)?§\s?\d+(?:\.\d+)*\s*[–-]\s*(\d+\.\d+(?:\.\d+)*)/g)) push(m, { num: m[2], history: !!m[1] });
    for (const m of l.matchAll(/\b(SPEC-HISTORY|SPEC(?:\.md)?)\s+(?:sections?\s+)?(\d+(?:\.\d+)+)/g)) push(m, { num: m[2], history: m[1] === "SPEC-HISTORY" });
    for (const m of l.matchAll(/\bAppendix ([A-D])(\d+|\.\d+)?\b/g)) push(m, { key: m[2] ? m[1] + m[2] : `App. ${m[1]}` });
  });
  return out;
}

// ---------------------------------------------------------------- fixed lists kept in the tool ----------------------
// Item 5: source names and licence ids looked for in the README's table and in the data files' provenance fields.
export const SOURCE_NAMES = Object.freeze([
  "Natural Earth", "GeoNames", "NOAA", "GHCN_CAMS", "ETOPO1", "NCEP/NCAR Reanalysis", "Bureau of Transportation Statistics",
  "CIA World Factbook", "World Bank", "WDI", "WGI", "UHC", "Small Arms Survey", "GHS-POP R2023A", "Joint Research Centre",
  "Schiavina", "Open-Meteo", "ERA5", "Copernicus", "JHU CSSE", "Wikipedia", "Our World in Data", "World Health Organization",
  "WHO", "ECDC", "DataHub", "Statistics Canada", "MLIT", "Rosaviatsia", "ANAC", "BITRE", "Airports Authority of India",
  "UNHCR", "IOM", "U.S. Coast Guard", "Royal Bahamas Defence Force", "BP Batam", "Virtu Ferries", "Baleària",
  "Operation Sovereign Borders", "OpenFlights", "OpenStreetMap", "Eurostat", "Wikidata",
]);
const LICENCE_RES = [/CC BY(?:-[A-Z]{2})*(?:-[A-Z]{2})? \d\.\d(?: IGO)?/g, /public domain/gi, /ODbL/g, /WHO terms(?: of use)?/g,
  /no restrictions/gi];
// Item 6: the decision records of the package-5 plan (SPEC-HISTORY §13.5.1), each a heading of Appendix A with a keyword of its title.
// Package 6 adds its plan's records (A25–A27) and the user's decisions after its build (A28: U1–U5); package 7 its own (A29); package 8 its own (A31); package 9 its own (A32); package 10 its own (A34); package 11 its own (A35); package 12 its own (A36); package 13 its own (A37); the release after the user's end review its own (A38); package 14 its own (A39).
export const DECISION_RECORDS = Object.freeze([
  ["A1", "D1"], ["A2", "test 8"], ["A3", "busiest airport"], ["A4", "air routes"], ["A5", "REG_LOCK"],
  ["A6", "held-out rule"], ["A7", "origin rule"], ["A8", "isolated instrument"], ["A9", "Second waves"],
  ["A10", "holdout definition"], ["A11", "domestic flights"], ["A12", "Web Worker"], ["A13", "futures"],
  ["A14", "test 12"], ["A15", "survivor check"], ["A16", "near-limit"], ["A17", "NEAR_EXEMPT"], ["A18", "identity"],
  ["A19", "consolidation"], ["A25", "ceiling"], ["A26", "observer"], ["A27", "official-figures constants"],
  ["A28", "U1"], ["A29", "route"], ["A30", "timing checks"], ["A31", "polish"], ["A32", "own figures"], ["A33", "no size ceiling"], ["A34", "exercise"], ["A35", "pathogen"], ["A36", "government-network"], ["A37", "credibility"], ["A38", "release"], ["A39", "ux"],
]);
// Item 12: the 13 items of the old known-limits list (SPEC-HISTORY §12.12), the README's "Choices still open" and the declined
// amendment C1, each by a keyword that Appendix B must contain.
export const OLD_LIMITS = Object.freeze(["set by one constant", "step, not a slope", "Thin margins",
  "Behaviour players will notice", "Airports are coarse", "Curation is human input", "Cost", "Every published number moves",
  "Domestic flights stop", "URLs", "Phones", "Flight records", "Region names"]);
export const README_CHOICES = Object.freeze(["default start region", "instrument's start region", "Sprinter tail",
  "REG_AIR_MIX", "Test 12", "holdout's definition", "official figures"]);
export const EXTRA_CHOICES = Object.freeze(["flip"]);
// Appendices C and D, moved out of SPEC.md by package 7 (Appendix A25); SPEC.md keeps both headings as stubs.
export const MAP_FILE = "SPEC-MAP.md";
// Item 8: the only citations exempt from resolving, 24: SPEC Appendix A22's 20 (the user's decision of 2026-10-11),
// the old section numbers in strings the tools write into frozen data files (rebuilt byte for byte by D-7c, B10 and
// R-6) or in the two region scripts whose sha256 data/raw/regions/regions-geo.json pins, and Appendix A35's 4 (below).
// Each entry is [file, line, column, the old section number it cites, the first 12 hex digits of the sha256 of that
// whole line] (the number is written bare so that this list holds no citation itself); it exempts that one citation
// on that unchanged line only, so an edited or moved line, and any other citation, is checked as usual. An entry that
// matches no unresolved citation fails item 8. The list is enumerated, never a pattern; a change needs a new record.
export const FROZEN_CITATIONS = Object.freeze([
  ["tools/borders.mjs", 216, 58, "10.4.1", "c36b086dad6c"],
  ["tools/heldout-refs.mjs", 45, 56, "11.5.5", "a627e514ac93"],
  ["tools/heldout-refs.mjs", 57, 71, "11.14", "c0396d638441"],
  ["tools/heldout-refs.mjs", 126, 71, "11.2.1", "d99c827f171f"],
  ["tools/heldout-refs.mjs", 126, 80, "11.2.7", "d99c827f171f"],
  ["tools/heldout-refs.mjs", 134, 38, "11.2.4", "fcb112a72257"],
  ["tools/heldout-refs.mjs", 144, 75, "11.2.5", "f40e20a31b7b"],
  ["tools/heldout-refs.mjs", 216, 71, "11.2.1", "10dc69c2278f"],
  ["tools/heldout-refs.mjs", 216, 80, "11.2.7", "10dc69c2278f"],
  ["tools/heldout-refs.mjs", 228, 14, "11.2.4", "f8d2771d4e01"],
  ["tools/heldout-refs.mjs", 238, 46, "11.2.3", "f2cb77c04c22"],
  ["tools/heldout-refs.mjs", 252, 86, "11.14", "1f2c5db53cef"],
  ["tools/heldout-refs.mjs", 355, 49, "11.5.1", "221936a4327f"],
  ["tools/heldout-refs.mjs", 365, 49, "11.5.1", "c5f0661a6cb8"],
  ["tools/heldout-refs.mjs", 370, 47, "11.2.6", "c6113be56e62"],
  ["tools/regions/build.mjs", 244, 93, "12.2", "0900ee250240"],
  ["tools/regions/build.py", 2, 51, "12.2", "863ca93db6d2"],
  ["tools/regions/build.py", 19, 8, "12.2.1", "a78af8a67e72"],
  ["tools/regions/build.py", 371, 22, "12.2.2", "033dc5681b4f"],
  ["tools/regions/grid.py", 4, 1, "12.2.2", "51945f1ff792"],
  // Package 11 (Appendix A35; added on the user's instruction of 2026-10-19): four citations of the package 11 plan's section
  // numbers in the frozen engine (src/sim.js equals tools/baseline-v9/sim.js and tools/pathogen-freeze.json; after the held-out
  // measurement nothing in it may change, H10).
  ["src/sim.js", 456, 84, "11.2", "66a37156e06b"],
  ["src/sim.js", 4540, 27, "3.14", "755d0f8d5dca"],
  ["src/sim.js", 4703, 21, "3.12", "3d4f0309b931"],
  ["src/sim.js", 5034, 52, "3.11", "11bbd03aa8e4"],
].map((e) => Object.freeze(e)));
export const FROZEN_CITATIONS_COUNT = 24; // Appendix A22 enumerates 20; Appendix A35 adds the 4 in the frozen src/sim.js
export const FROZEN_CITATIONS_RECORD = "A22";
const lineSha = (line) => createHash("sha256").update(line).digest("hex").slice(0, 12);

// ---------------------------------------------------------------- item 15 and the package 13 texts -----------------
// Package 13 (Appendix A37; plan section 8.1): item 15 also scans the package 13 texts, with one narrow suppression for
// those texts only; SPEC.md and SPEC-MAP.md are checked exactly as before. The matcher is a pure function, so that a
// synthetic test can import it (the main guard at the end keeps an import from running the checks).
export const P13_TEXT_FILES = Object.freeze(["LICENSE", "NOTICE.md", "CITATION.cff", "CHANGELOG.md", "docs/methods.md",
  "docs/methods-review.md", "docs/facilitator-guide.md", "docs/facilitator/handouts.html"]);
export const P13_README_HEADING = "## Documents, licences and citation (package 13)";
export const P13_FIXTURE = "test/fixtures/p13-readme.json";
export const P13_OFFLINE = "docs/offline.md";
// The README's protected text (lines 64-493 and 961-1009): never compared, kept or printed; the fixture's ranges are added.
export const README_PROTECTED = Object.freeze([Object.freeze([64, 493]), Object.freeze([961, 1009])]);

/** The package 13 texts item 15 scans, read from root in memory: {texts: [{name, text, p13: true}], problems}. Each
 *  existing file of P13_TEXT_FILES is one text (a missing one is skipped: D13-1 checks that they exist). From the README,
 *  its package 13 section (the line P13_README_HEADING to the end; none before step 5) and each in-place line the
 *  fixture lists, by line number; from P13_OFFLINE, the fixture's in-place lines. A README line inside a protected range
 *  is never compared or kept, whatever the fixture lists. A missing or unreadable fixture is a problem (item 15 fails). */
export function p13Texts(root = ROOT) {
  const texts = [], problems = [];
  const read = (p) => { try { return readFileSync(join(root, p), "utf8"); } catch { return null; } };
  for (const f of P13_TEXT_FILES) { const t = read(f); if (t !== null) texts.push({ name: f, text: t, p13: true }); }
  let fx = null;
  try { fx = JSON.parse(readFileSync(join(root, P13_FIXTURE), "utf8")); }
  catch { problems.push(`${P13_FIXTURE} is missing or unreadable: the in-place lines cannot be scanned`); }
  const own = (fx && fx.readme && Array.isArray(fx.readme.protected) ? fx.readme.protected : []).map((r) => [r.from, r.to]);
  const shut = (n) => [...README_PROTECTED, ...own].some(([a, b]) => n >= a && n <= b);
  const line = (lines, n) => (Number.isInteger(n) && n >= 1 && n <= lines.length ? lines[n - 1] : null);
  const readme = read("README.md");
  if (readme !== null) {
    const lines = readme.split("\n");
    let start = 0;
    for (let n = 1; n <= lines.length && !start; n++) if (!shut(n) && lines[n - 1] === P13_README_HEADING) start = n;
    if (start) {
      const keep = [];
      for (let n = start; n <= lines.length; n++) if (!shut(n)) keep.push(lines[n - 1]);
      texts.push({ name: "README.md (package 13 section)", text: keep.join("\n"), p13: true });
    }
    for (const n of (fx && fx.readme && fx.readme.inPlace) || []) {
      const t = shut(n) ? null : line(lines, n);
      if (t !== null) texts.push({ name: `README.md:${n}`, text: t, p13: true });
    }
  }
  const off = read(P13_OFFLINE);
  if (off !== null) {
    const lines = off.split("\n");
    for (const n of (fx && fx.offline && fx.offline.inPlace) || []) {
      const t = line(lines, n);
      if (t !== null) texts.push({ name: `${P13_OFFLINE}:${n}`, text: t, p13: true });
    }
  }
  return { texts, problems };
}

// The spans of a text that quote a quotable row's display verbatim, each with the display it quotes: the row id in
// backticks (or in <code>), an optional colon, spaces and opening quote, then the display string; or the display string
// on a table row (Markdown, or HTML on one line) whose first cell is the row id.
function quotedSpans(text, rows) {
  const spans = [];
  const add = (start, r) => spans.push({ start, end: start + r.display.length, display: r.display });
  for (const r of rows) {
    for (const tok of ["`" + r.id + "`", "<code>" + r.id + "</code>"]) {
      for (let i = text.indexOf(tok); i >= 0; i = text.indexOf(tok, i + 1)) {
        const gap = /^:?[ \t]*(?:\n[ \t]*)?["“]?/.exec(text.slice(i + tok.length, i + tok.length + 24))[0];
        if (text.startsWith(r.display, i + tok.length + gap.length)) add(i + tok.length + gap.length, r);
      }
    }
  }
  let off = 0;
  for (const l of text.split("\n")) {
    const md = /^\s*\|([^|]*)\|/.exec(l), html = /<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/i.exec(l);
    const first = md ? md[1] : html ? html[1] : null;
    const id = first === null ? "" : first.replace(/<[^>]*>/g, "").replace(/[`"“”]/g, "").trim();
    if (id) for (const r of rows) if (r.id === id) for (let i = l.indexOf(r.display); i >= 0; i = l.indexOf(r.display, i + 1)) add(off + i, r);
    off += l.length + 1;
  }
  return spans;
}

/** Item 15's matcher, pure: texts [{name, text, p13}] and rows [{file, id, display, check, quotable}] in; out, one
 *  {file, id, text, p13} for each row with check set and each text holding that row's display string, or its
 *  three-decimal ρ as "0.xyz [", "ρ 0.xyz" or "ρ = 0.xyz" (the last: A35's in-sample form, final review). In a text
 *  without p13 (SPEC.md and SPEC-MAP.md) every occurrence counts, exactly as before. In a package 13 text an occurrence
 *  is suppressed, neither a failure nor reported, only when all three hold: the text is a package 13 text; the
 *  occurrence lies inside a quotation of a row with quotable set and check unset (an in-sample row; quotedSpans), whose
 *  quoted string is that row's display verbatim, as D13-4 verifies; and the matched string occurs in that display. */
export function displayMatches(texts, rows) {
  const out = [];
  const quotable = rows.filter((r) => r.quotable && !r.check && typeof r.id === "string" && r.id && typeof r.display === "string" && r.display);
  for (const t of texts) {
    const text = String(t.text), spans = t.p13 ? quotedSpans(text, quotable) : [];
    const found = (s) => {
      if (!t.p13) return text.includes(s);
      for (let i = text.indexOf(s); i >= 0; i = text.indexOf(s, i + 1))
        if (!spans.some((q) => i >= q.start && i + s.length <= q.end && q.display.includes(s))) return true;
      return false;
    };
    for (const r of rows) {
      if (!r.check) continue;
      const d = typeof r.display === "string" ? r.display : "";
      const rho = (d.match(/-?\d+\.\d{3}/) || [])[0];
      const needles = [...(d ? [d] : []), ...(rho ? [`${rho} [`, `ρ ${rho}`, `ρ = ${rho}`] : [])];
      if (needles.some(found)) out.push({ file: r.file, id: r.id, text: t.name, p13: !!t.p13 });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the items ----------------------------------------
function loadZSim() { return require(join(ROOT, "src/sim.js")); }
// The official-figures observer (package 6, SPEC §2.13 and §3.8): null when the file is missing (items 1 and 10 then fail).
function loadZOfficial(root = ROOT) { const p = join(root, "src/official.js"); return existsSync(p) ? require(p) : null; }
// The exercise module (package 10, SPEC §3.9): null when the file is missing (item 10 then fails).
function loadZExercise(root = ROOT) { const p = join(root, "src/exercise.js"); return existsSync(p) ? require(p) : null; }
// The page's keyed per-mode strings (package 11, SPEC §3.10): null when the file is missing (item 10 then fails).
function loadZTerms(root = ROOT) { const p = join(root, "src/terms.js"); return existsSync(p) ? require(p) : null; }
function realismFile() {
  const m = rd("build.mjs").match(/export const REALISM_FILE\s*=\s*['"]([^'"]+)['"]/);
  if (!m) throw new Error("build.mjs: no REALISM_FILE");
  return m[1];
}
function readJson(p) { return JSON.parse(rd(p)); }
const table = (text) => text.split("\n").filter((l) => /^\s*\|/.test(l) && !/^\s*\|[\s:|-]+\|\s*$/.test(l))
  .map((l) => l.trim().replace(/^\||\|$/g, "").split(/(?<!\\)\|/).map((c) => c.trim()));

export async function runItems({ only = null, root = ROOT } = {}) {
  const spec = readFileSync(join(root, "SPEC.md"), "utf8");
  // MAP_FILE (Appendix A25): items 7 and 8 read Appendix C's rows there (their targets still resolve against SPEC.md's
  // own headings), items 15 and 16 scan both files and item 13 reports its size; null when it is missing (item 7 fails).
  const mapText = existsSync(join(root, MAP_FILE)) ? readFileSync(join(root, MAP_FILE), "utf8") : null;
  const specAndMap = mapText === null ? spec : `${spec}\n${mapText}`;
  const specHeads = headings(spec);
  const sec = (k) => sectionText(spec, k);
  const results = [];
  const item = async (n, name, fn) => {
    if (only && !only.includes(n)) return;
    let missing = [], note = "";
    try { const r = await fn(); if (Array.isArray(r)) missing = r; else if (r) { missing = r.missing || []; note = r.note || ""; } }
    catch (e) { missing = [`error: ${e.message}`]; }
    results.push({ item: n, name, pass: missing.length === 0, missing, note });
  };

  await item(1, "CONSTANTS in §2.3 and ZOfficial.CONSTANTS in §2.13 with exact values", () => {
    const Z = loadZSim();
    const rows = new Map();
    for (const c of table(sec("2.3"))) { const m = c[0] && c[0].match(/^`([A-Z][A-Z0-9_]*)`$/); if (m) rows.set(m[1], c[1]); }
    const miss = [];
    for (const [k, v] of Object.entries(Z.CONSTANTS)) {
      if (!rows.has(k)) { miss.push(`${k} (no row)`); continue; }
      const cell = rows.get(k);
      const ok = Array.isArray(v) ? JSON.stringify(JSON.parse(cell.replace(/\s/g, ""))) === JSON.stringify(v)
        : Number(cell) === v;
      if (!ok) miss.push(`${k}: §2.3 says ${cell}, the engine ${JSON.stringify(v)}`);
    }
    // Package 6 (Appendix A27): every key of ZOfficial.CONSTANTS with its exact value in §2.13's constants table, where a
    // row may name several keys and give their values in the same order ("`A_LO`, `A_HI`, `A_POW`" | "0.03, 0.75, 1.5").
    const O = loadZOfficial(root), orows = new Map();
    if (!O) miss.push("src/official.js (ZOfficial) is missing");
    else {
      for (const c of table(sec("2.13"))) {
        const ks = (c[0] || "").split(/,\s*/), vs = (c[1] || "").split(/,\s*/);
        if (ks.length === vs.length && ks.every((x) => /^`[A-Z][A-Z0-9_]*`$/.test(x))) ks.forEach((x, j) => orows.set(x.slice(1, -1), vs[j]));
      }
      for (const [k, v] of Object.entries(O.CONSTANTS)) {
        if (!orows.has(k)) { miss.push(`ZOfficial.CONSTANTS.${k} (no row in §2.13)`); continue; }
        if (Number(orows.get(k)) !== v) miss.push(`ZOfficial.CONSTANTS.${k}: §2.13 says ${orows.get(k)}, the observer ${JSON.stringify(v)}`);
      }
    }
    return { missing: miss, note: `${Object.keys(Z.CONSTANTS).length} constants; ${O ? Object.keys(O.CONSTANTS).length : 0} official-figures constants` };
  });

  await item(2, "PARAM_META, DEFAULT_PARAMS and PRESETS", () => {
    const Z = loadZSim(), t23 = sec("2.3"), t24 = sec("2.4"), miss = [];
    for (const m of Z.PARAM_META) if (!has(t23, "`" + m.key + "`")) miss.push(`PARAM_META ${m.key}`);
    for (const k of Object.keys(Z.DEFAULT_PARAMS)) if (!has(t23, "`" + k + "`")) miss.push(`DEFAULT_PARAMS ${k}`);
    const rows = table(t24), head = rows[0] || [];
    for (const [id, p] of Object.entries(Z.PRESETS)) {
      const r = rows.find((c) => c[0] === "`" + id + "`");
      if (!r) { miss.push(`PRESETS ${id} (no row)`); continue; }
      for (const [k, v] of Object.entries(p.params)) {
        const j = head.indexOf(k);
        if (j < 0 || Number(r[j]) !== v) miss.push(`PRESETS ${id}.${k}: §2.4 ${j < 0 ? "has no column" : r[j]}, the engine ${v}`);
      }
    }
    return { missing: miss, note: `${Z.PARAM_META.length} META, ${Object.keys(Z.DEFAULT_PARAMS).length} params, ${Object.keys(Z.PRESETS).length} presets` };
  });

  await item(3, "REALISM_FILE row ids in §7.4/§7.5, targets in §7.4", () => {
    const rf = realismFile(), j = readJson(rf), t74 = sec("7.4"), t75 = sec("7.5"), miss = [];
    let n = 0;
    for (const r of j.rows || []) {
      if (r.hidden) continue;
      n++;
      if (!idIn(t74, r.id) && !idIn(t75, r.id)) miss.push(`row ${r.id}`);
      if (!r.heldOut && typeof r.target === "string" && r.target !== "" && !has(t74, r.target)) miss.push(`target of ${r.id}: "${r.target}"`);
    }
    return { missing: miss, note: `${rf}: ${n} non-hidden rows` };
  });

  await item(4, "repository files in §0.2", () => {
    const t02 = sec("0.2"), rows = t02.split("\n"), miss = [];
    const files = [];
    const add = (dir, re = /.*/) => { for (const f of readdirSync(join(root, dir)).sort()) { const p = `${dir}/${f}`; if (!f.startsWith(".") && statSync(join(root, p)).isFile() && re.test(f)) files.push(p); } };
    add("data"); add("data/reference"); add("tools", /\.mjs$/); add("tools/regions"); add("tools/climate"); add("test", /\.mjs$/); add("src");
    files.push("build.mjs");
    for (const p of files) {
      if (has(t02, "`" + p + "`")) continue;
      const dir = dirname(p) + "/", b = basename(p);
      if (rows.some((l) => l.includes("`" + dir + "`") && l.includes("`" + b + "`"))) continue;
      miss.push(p);
    }
    return { missing: miss, note: `${files.length} files` };
  });

  await item(5, "sources and licences in §4.3", () => {
    const t43 = sec("4.3"), miss = [];
    const look = (where, text) => {
      for (const s of SOURCE_NAMES) if (new RegExp(`(?<![\\w])${escapeRe(s)}(?![\\w])`).test(text) && !has(t43, s)) miss.push(`${where}: source "${s}"`);
      for (const re of LICENCE_RES) for (const m of text.matchAll(re)) {
        if (!new RegExp(escapeRe(m[0]), "i").test(t43)) miss.push(`${where}: licence "${m[0]}"`);
      }
    };
    const readme = rd("README.md");
    const block = (readme.split(/\n## Data sources and licences\n/)[1] || "").split(/\n## /)[0];
    if (!block) miss.push("README: no \"Data sources and licences\" section");
    for (const c of table(block).slice(1)) look(`README row "${c[0].slice(0, 40)}"`, c.slice(1).join(" | "));
    const files = [...readdirSync(join(root, "data")).filter((f) => f.endsWith(".json")).map((f) => `data/${f}`),
      ...readdirSync(join(root, "data/reference")).filter((f) => f.endsWith(".json") && !HELD_OUT_REFS.test(f)).map((f) => `data/reference/${f}`)];
    for (const f of files) {
      const j = readJson(f);
      if (Array.isArray(j)) continue;
      for (const k of ["source", "licence", "about"]) if (typeof j[k] === "string") look(`${f} ${k}`, j[k]);
      if (Array.isArray(j.sources)) for (const s of j.sources) {
        for (const k of ["name", "url", "licence"]) if (typeof s[k] === "string" && !has(t43, k === "name" ? s[k].replace(/ \(\.[a-z]+\)$/, "") : s[k])) {
          if (k === "url" && /\.(shx|dbf|prj|cpg)$/.test(s[k]) && has(t43, s[k].replace(/\.(shx|dbf|prj|cpg)$/, ".shp"))) continue;
          miss.push(`${f} sources[].${k}: ${s[k]}`);
        }
      }
    }
    return [...new Set(miss)];
  });

  await item(6, "decision records in Appendix A", () => {
    const miss = [];
    for (const [id, kw] of DECISION_RECORDS) {
      const h = specHeads.find((x) => x.key === id);
      if (!h) miss.push(`${id} (no heading)`);
      else if (!h.title.toLowerCase().includes(kw.toLowerCase())) miss.push(`${id}: its title lacks "${kw}"`);
    }
    return miss;
  });

  await item(7, "Appendix C covers every old heading; its targets exist", () => {
    const { commit } = historyInfo(root);
    const old = headings(gitShow(commit, "SPEC.md", root).toString("utf8"));
    const histHeads = headings(readFileSync(join(root, HISTORY_FILE), "utf8"));
    if (mapText === null) return [`${MAP_FILE} is missing: Appendix C's rows are there (Appendix A25)`];
    const rows = appendixC(mapText), miss = [];
    const keys = new Set(rows.map((r) => r.key));
    for (const h of old) if (!keys.has(h.num || h.title)) miss.push(`no row for "${h.title}"`);
    for (const r of rows) {
      for (const t of r.targets) if (!targetExists(specHeads, t)) miss.push(`${r.key}: target ${t} is no heading of SPEC.md`);
      if (!histHeads.some((h) => (h.num || h.title) === r.key)) miss.push(`${r.key}: no such heading in ${HISTORY_FILE}`);
    }
    return { missing: miss, note: `${old.length} old headings, ${rows.length} rows` };
  });

  await item(8, "maintained citations resolve (but the 24 enumerated exemptions: Appendix A22's 20 and Appendix A35's 4); the citation ledger points to mapped targets", () => {
    const histHeads = headings(readFileSync(join(root, HISTORY_FILE), "utf8"));
    const miss = [];
    let n = 0;
    // the exemptions (FROZEN_CITATIONS): each matches one unresolved citation exactly, or the item fails
    const exempt = new Map(FROZEN_CITATIONS.map((e) => [e.join(" "), e])), used = new Set();
    if (FROZEN_CITATIONS.length !== FROZEN_CITATIONS_COUNT || exempt.size !== FROZEN_CITATIONS_COUNT)
      miss.push(`the exemption list has ${exempt.size} distinct entries; Appendices ${FROZEN_CITATIONS_RECORD} and A35 enumerate ${FROZEN_CITATIONS_COUNT}`);
    if (!specHeads.some((h) => h.key === FROZEN_CITATIONS_RECORD)) miss.push(`no Appendix ${FROZEN_CITATIONS_RECORD}: the exemptions have no decision record`);
    for (const f of maintainedFiles(root)) {
      const text = readFileSync(join(root, f), "utf8"), lines = text.split("\n");
      for (const c of citations(text)) {
        n++;
        const ok = c.key ? specHeads.some((h) => h.key === c.key)
          : c.history ? histHeads.some((h) => h.num === c.num) : specHeads.some((h) => h.num === c.num);
        if (ok) continue;
        const key = [f, c.line, c.col, c.num, lineSha(lines[c.line - 1])].join(" ");
        if (exempt.has(key) && !used.has(key)) { used.add(key); continue; }
        miss.push(`${f}:${c.line} ${c.raw}`);
      }
    }
    for (const [key, e] of exempt) if (!used.has(key)) miss.push(`exemption ${e[0]}:${e[1]}:${e[2]} (old number ${e[3]}) matches no unresolved citation on an unchanged line (Appendices ${FROZEN_CITATIONS_RECORD} and A35)`);
    if (!exists(CITE_LEDGER_FILE)) miss.push(`${CITE_LEDGER_FILE} is missing (written by tools/spec-cite.mjs --write, step 3a)`);
    else {
      if (mapText === null) miss.push(`${MAP_FILE} is missing: the ledger's targets cannot be checked against Appendix C`);
      const led = readJson(CITE_LEDGER_FILE), map = new Map(appendixC(mapText || "").map((r) => [r.key, r]));
      // a target key as a citation is written (2.7.3 → §2.7.3, A5 → Appendix A5, App. B → Appendix B)
      const fmt = (t) => (/^\d/.test(t) ? `§${t}` : t.startsWith("App. ") ? `Appendix ${t.slice(5)}` : `Appendix ${t}`);
      for (const e of led.entries || []) {
        let k = e.old;                                   // the longest old number Appendix C maps, as the rewrite chose it
        while (k && !map.has(k)) k = k.includes(".") ? k.slice(0, k.lastIndexOf(".")) : "";
        const r = k ? map.get(k) : null;
        const okTarget = e.new === `SPEC-HISTORY §${e.old}` || e.new === `§${e.old}` || (r && r.targets.map(fmt).includes(e.new));
        if (!okTarget) miss.push(`ledger ${e.file}:${e.line} §${e.old} → ${e.new} is not a mapped target`);
        let lines = null;
        try { lines = readFileSync(join(root, e.file), "utf8").split("\n"); } catch { /* reported below */ }
        if (!lines || !(lines[e.line - 1] || "").includes(e.new)) miss.push(`ledger ${e.file}:${e.line} no longer carries ${e.new}`);
      }
    }
    return { missing: miss, note: `${n} citations in ${maintainedFiles(root).length} files; ${used.size} exempt (Appendices ${FROZEN_CITATIONS_RECORD} and A35)` };
  });

  await item(9, "event types in §2.9", () => {
    const types = [...new Set([...rd("src/sim.js").matchAll(/_emit\(\s*"([A-Za-z]+)"/g)].map((m) => m[1]))];
    const t = sec("2.9");
    return { missing: types.filter((x) => !has(t, "`" + x + "`")), note: `${types.length} types` };
  });

  await item(10, "ZSim members and public Sim.prototype methods in §3; ZOfficial members and public observer methods in §3.8; ZExercise members and its adapter's members in §3.9; ZSim.PATHOGEN's members in §3; ZTerms members in §3.10", async () => {
    const Z = loadZSim(), t = sec("3"), miss = [];
    const named = (text, k) => new RegExp(`(?<![\\w])${escapeRe(k)}(?![\\w])`).test(text);
    for (const k of Object.keys(Z)) if (!named(t, k)) miss.push(`ZSim.${k}`);
    const { buildZData } = await import(pathToFileURL(join(root, "tools/zdata.mjs")).href);
    const zdata = await buildZData({ root, quiet: true });
    const sim = Z.createSim(Z.createWorld(zdata), {}, 1);
    const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(sim)).filter((k) => k !== "constructor" && !k.startsWith("_"));
    for (const k of methods) if (!named(t, k)) miss.push(`Sim.prototype.${k}`);
    // Package 6: the observer module's members and the public methods of an observer (on this simulation) in §3.8.
    const O = loadZOfficial(root), t38 = sec("3.8");
    let om = [];
    if (!O) miss.push("src/official.js (ZOfficial) is missing");
    else {
      for (const k of Object.keys(O)) if (!named(t38, k)) miss.push(`ZOfficial.${k} (§3.8)`);
      om = Object.getOwnPropertyNames(Object.getPrototypeOf(O.observe(sim))).filter((k) => k !== "constructor" && !k.startsWith("_"));
      for (const k of om) if (!named(t38, k)) miss.push(`observer method ${k} (§3.8)`);
    }
    // Package 10 (Appendix A34): the exercise module's members, and the members of its zombie-mode adapter (built on this
    // engine and observer), in §3.9.
    const X = loadZExercise(root), t39 = sec("3.9");
    let am = [];
    if (!X) miss.push("src/exercise.js (ZExercise) is missing");
    else {
      for (const k of Object.keys(X)) if (!named(t39, k)) miss.push(`ZExercise.${k} (§3.9)`);
      if (O) {
        am = Object.keys(X.adapter(Z, O));
        for (const k of am) if (!named(t39, k)) miss.push(`adapter.${k} (§3.9)`);
      }
    }
    // Package 11 (Appendix A35): pathogen mode's static member ZSim.PATHOGEN, each of its members named in §3 as
    // `PATHOGEN.<member>` (a pathogen simulation's public methods are Sim.prototype's, checked above), and the page's keyed
    // strings module ZTerms (src/terms.js), each of its members named in §3.10 as `ZTerms.<member>`.
    const PG = Z.PATHOGEN, pm = PG ? Object.keys(PG) : [];
    if (!PG) miss.push("ZSim.PATHOGEN is missing");
    for (const k of pm) if (!named(t, `PATHOGEN.${k}`)) miss.push(`ZSim.PATHOGEN.${k} (§3)`);
    const TM = loadZTerms(root), t310 = sec("3.10"), tm = TM ? Object.keys(TM) : [];
    if (!TM) miss.push("src/terms.js (ZTerms) is missing");
    for (const k of tm) if (!named(t310, `ZTerms.${k}`)) miss.push(`ZTerms.${k} (§3.10)`);
    return { missing: miss, note: `${Object.keys(Z).length} members, ${methods.length} methods; ZOfficial ${O ? Object.keys(O).length : 0} members, ${om.length} observer methods; ZExercise ${X ? Object.keys(X).length : 0} members, ${am.length} adapter members; PATHOGEN ${pm.length} members; ZTerms ${tm.length} members` };
  });

  await item(11, "test ids and smoke check ids in §7", () => {
    const t7 = sec("7"), miss = [], ids = new Set();
    for (const f of readdirSync(join(root, "test")).filter((x) => x.endsWith(".test.mjs"))) {
      const src = readFileSync(join(root, "test", f), "utf8");
      for (const m of src.matchAll(/\b(?:test|it|describe)\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g)) {
        const tok = m[2].trim().split(/\s+/)[0].replace(/[.:]$/, "");
        if (/^(?:[A-Z][A-Z0-9]*-?[0-9][0-9a-z]*(?:\/[A-Z0-9-]+)*|[0-9]+[a-z0-9]*)$/.test(tok)) ids.add(tok);
      }
    }
    const smoke = rd("tools/smoke.mjs");
    for (const m of smoke.matchAll(/\b(U\d*-\d+[a-z]?)\b/g)) ids.add(m[1]);
    for (const id of ids) {
      const ok = /^\d/.test(id) ? new RegExp(`(?<![\\w.-])${escapeRe(id)}(?=[.:) ])`).test(t7) : idIn(t7, id);
      if (!ok) miss.push(id);
    }
    return { missing: miss.sort(), note: `${ids.size} ids` };
  });

  await item(12, "old known limits and open choices in Appendix B", () => {
    const tb = sec("App. B").toLowerCase(), miss = [];
    for (const k of [...OLD_LIMITS, ...README_CHOICES, ...EXTRA_CHOICES]) if (!tb.includes(k.toLowerCase())) miss.push(k);
    const readme = rd("README.md");
    const ch = (readme.split("**Choices still open**")[1] || "").split(/\n\n/)[0];
    const n = (ch.match(/^- \*\*/gm) || []).length;
    if (n !== README_CHOICES.length) miss.push(`README has ${n} "Choices still open" items; the tool knows ${README_CHOICES.length}`);
    return miss;
  });

  await item(13, "size", () => {
    // Appendix A33: the spec has no size ceiling (the user lifted it; completeness and clarity come first), so this
    // item only reports the sizes. A25 had set 450,000 bytes and moved Appendices C and D out to SPEC-MAP.md.
    const b = Buffer.byteLength(spec, "utf8");
    const mb = mapText === null ? "missing" : `${Buffer.byteLength(mapText, "utf8")} bytes`;
    return { missing: [],
      note: `${b} bytes (target ${SIZE_TARGET}: ${b <= SIZE_TARGET ? "met" : "not met"}; no ceiling, Appendix A33); ${MAP_FILE} ${mb}` };
  });

  await item(14, "the rule ledger", () => {
    const { commit } = historyInfo(root);
    if (!exists(LEDGER_FILE)) return [`${LEDGER_FILE} is missing`];
    const led = readJson(LEDGER_FILE), miss = [];
    if (led.commit !== commit) miss.push(`ledger commit ${led.commit} is not ${commit}`);
    const units = normativeUnits(gitShow(commit, "SPEC.md", root).toString("utf8"));
    const byId = new Map((led.units || []).map((u) => [u.id, u]));
    const secDisp = led.sections || {};
    const disp = (u) => (byId.get(u.id) || {}).disp || (() => { // a section-level history covers the section and below
      for (let s = u.sec; s; s = s.includes(".") ? s.slice(0, s.lastIndexOf(".")) : "") if (secDisp[s]) return secDisp[s];
      return null;
    })();
    let counts = { current: 0, superseded: 0, history: 0 };
    for (const u of units) {
      const d = disp(u);
      if (!d) { miss.push(`no disposition: ${u.id} (line ${u.line})`); continue; }
      const m = d.match(/^(current|superseded|history)\s+(.+)$/);
      if (!m) { miss.push(`bad disposition for ${u.id}: ${d}`); continue; }
      counts[m[1]]++;
      if (m[1] !== "history") for (const t of m[2].split(/,\s*/)) if (!targetExists(specHeads, t)) miss.push(`${u.id}: target ${t} is no heading or decision record`);
    }
    const ids = new Set(units.map((u) => u.id));
    for (const u of led.units || []) if (!ids.has(u.id)) miss.push(`stale ledger unit ${u.id}`);
    const so = led.signoff;
    if (!so || !so.reviewer || !so.date) miss.push("no reviewer sign-off (step 3b)");
    return { missing: miss.slice(0, 200).concat(miss.length > 200 ? [`… ${miss.length - 200} more`] : []),
      note: `${units.length} normative units: ${counts.current} current, ${counts.superseded} superseded, ${counts.history} history` };
  });

  await item(15, "no held-out value in SPEC.md or SPEC-MAP.md", () => {
    const miss = [], rows = [];
    const check = (file, quotable) => {
      if (!exists(file)) return;
      const j = readJson(file);
      for (const r of j.rows || []) {
        const row = { file, id: r.id, display: typeof r.display === "string" ? r.display : "", check: false, quotable };
        rows.push(row);
        if (!r.heldOut) continue;
        row.check = true;
      }
    };
    check(realismFile(), true);
    check("tools/realism-v6.json", false);
    // SPEC.md and SPEC-MAP.md as one text, exactly as before; then the package 13 texts (Appendix A37, plan section 8.1),
    // where a quotation of one of REALISM_FILE's in-sample rows, as D13-4 verifies it, is the only suppression.
    const { texts, problems } = p13Texts(root);
    for (const m of displayMatches([{ name: "SPEC.md and SPEC-MAP.md", text: specAndMap, p13: false }, ...texts], rows))
      miss.push(m.p13 ? `${m.file}: ${m.id} (in ${m.text})` : `${m.file}: ${m.id}`);
    // Counts only, so that a log shows the extension ran (package 13's review, H-6): the documents, the README's package
    // 13 section (empty before plan step 5) and the in-place lines scanned.
    const docs = texts.filter((t) => P13_TEXT_FILES.includes(t.name)).length;
    const sect = texts.find((t) => t.name === "README.md (package 13 section)");
    const inPlace = texts.filter((t) => /:\d+$/.test(t.name)).length;
    return { missing: [...new Set([...miss, ...problems])],
      note: `and ${texts.length} package 13 texts: ${docs} documents, a README section of ${sect ? sect.text.split("\n").length : 0} lines, ${inPlace} in-place lines` };
  });

  await item(16, "package.json scripts and tool flags in SPEC.md or SPEC-MAP.md", () => {
    const miss = [];
    const pkg = readJson("package.json");
    for (const s of Object.keys(pkg.scripts || {})) {
      const ok = s === "test" ? has(specAndMap, "npm test") : has(specAndMap, `npm run ${s}`);
      if (!ok) miss.push(`script ${s}`);
    }
    const files = ["build.mjs", ...readdirSync(join(root, "tools")).filter((f) => f.endsWith(".mjs")).map((f) => `tools/${f}`)];
    for (const f of files) {
      for (const m of rd(f).matchAll(/["'`](--[a-z][a-z0-9-]*)/g)) {
        if (!new RegExp(`(?<![\\w-])${escapeRe(m[1])}(?![\\w-])`).test(specAndMap)) miss.push(`${f} ${m[1]}`);
      }
    }
    return [...new Set(miss)];
  });

  await item(17, "SPEC-HISTORY.md copies the pre-consolidation SPEC.md byte for byte", () => {
    const { commit, start, buf } = historyInfo(root);
    const want = gitShow(commit, "SPEC.md", root);
    const got = buf.subarray(start, start + want.length);
    const miss = [];
    if (Buffer.compare(got, want) !== 0) miss.push(`the copy differs from git show ${commit.slice(0, 7)}:SPEC.md`);
    const after = buf.subarray(start + want.length, start + want.length + 80).toString("utf8");
    if (!after.startsWith("<!-- SPEC-HISTORY: copy of SPEC.md at commit")) miss.push("the copy's closing marker does not follow it");
    return { missing: miss, note: `commit ${commit.slice(0, 12)}, ${want.length} bytes` };
  });

  return results;
}

// ---------------------------------------------------------------- CLI ----------------------------------------------
async function main(argv) {
  const arg = (k) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : null; };
  const json = argv.includes("--json");
  if (argv.includes("--help")) {
    console.log("usage: node tools/spec-check.mjs [--item N] [--json] | --extract <commit> [--json] | --show <unit id> | --list <old §>");
    return 0;
  }
  if (argv.includes("--extract")) {
    const commit = arg("--extract");
    const units = extractUnits(gitShow(commit).toString("utf8"));
    const norm = units.filter((u) => u.normative);
    if (json) { process.stdout.write(JSON.stringify({ commit, units: norm }, null, 1) + "\n"); return 0; }
    const by = {};
    for (const u of norm) { const t = u.sec.split(".")[0]; by[t] = (by[t] || 0) + 1; }
    console.log(`${commit}: ${units.length} units, ${norm.length} normative; by old top-level section: ${JSON.stringify(by)}`);
    console.log("(--json lists them with their text; that text includes held-out results: an exposure to log)");
    return 0;
  }
  if (argv.includes("--show") || argv.includes("--list")) {
    const { commit } = historyInfo();
    const units = normativeUnits(gitShow(commit).toString("utf8"));
    const led = exists(LEDGER_FILE) ? readJson(LEDGER_FILE) : { units: [], sections: {} };
    const byId = new Map(led.units.map((u) => [u.id, u]));
    const pick = argv.includes("--show") ? units.filter((u) => u.id === arg("--show"))
      : units.filter((u) => u.sec === arg("--list") || u.sec.startsWith(arg("--list") + "."));
    for (const u of pick) console.log(`${u.id} (line ${u.line}, ${u.kind}) [${(byId.get(u.id) || {}).disp || "section: " + (led.sections[u.sec] || "—")}]\n  ${u.text}\n`);
    return pick.length ? 0 : 1;
  }
  const only = arg("--item") ? arg("--item").split(",").map(Number) : null;
  const res = await runItems({ only });
  if (json) { process.stdout.write(JSON.stringify(res, null, 1) + "\n"); return res.every((r) => r.pass) ? 0 : 1; }
  for (const r of res) {
    console.log(`item ${String(r.item).padStart(2)} ${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.note ? `  (${r.note})` : ""}`);
    for (const m of r.missing.slice(0, 25)) console.log(`         - ${m}`);
    if (r.missing.length > 25) console.log(`         … ${r.missing.length - 25} more`);
  }
  const bad = res.filter((r) => !r.pass).map((r) => r.item);
  console.log(bad.length ? `spec-check: ${res.length - bad.length} of ${res.length} items pass; failing: ${bad.join(", ")}` : `spec-check: all ${res.length} items pass`);
  return bad.length ? 1 : 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));
