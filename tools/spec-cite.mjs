#!/usr/bin/env node
// tools/spec-cite.mjs: rewrites SPEC citations in the maintained files from the section map (SPEC §7.8.1, Appendix C in SPEC-MAP.md).
//
//   node tools/spec-cite.mjs                      # report only: every citation, what it would become, counts per file
//   node tools/spec-cite.mjs --json               # the same as JSON
//   node tools/spec-cite.mjs --write [--choices choices.json] [--force]
//                                                 # apply the rewrite and save tools/spec-cite-ledger.json
//
// A citation is `§` and an old section number: `SPEC §x`, `SPEC.md §x`, a bare `§x`, each `§` of a list or a range,
// and a suffixed form (`§x step 9`). The longest old number that the map knows wins. Each citation is:
//   keep     the map sends it to the same number, or it is `§7 test N`, `§7 tests …`, `§7 set` or `§7 band(s)` (the
//            numbered tests, the set and the bands keep their names) or `§3.1`, so it stays as written;
//   rewrite  the map sends it to one other target (a section, or an appendix such as `Appendix A5`, `Appendix B`);
//            a `SPEC` or `SPEC.md` prefix stays;
//   history  the map sends it to the history only: `SPEC-HISTORY §x` (same number; it replaces a `SPEC`/`SPEC.md` prefix);
//   manual   the old section splits across several targets: the author reads the comment and gives the choice.
// --choices is a JSON object {"<file>:<line>:§<old>": "<choice>"}, or "<file>:<line>:<col>:§<old>" when one line
// cites the same old number twice (line and column as the report prints them, before the rewrite). A choice is one of
// the citation's mapped targets as the report writes them ("§2.8.2", "Appendix A3"), "SPEC-HISTORY §<old>", or "keep"
// (the text stays as written). It may be given for any citation, not only a manual one: where reading the comment
// shows that it cites what is history only (a record, a measurement), that its suffix ("item 4", "thin margin 3")
// numbers something only the history has, or that the text must stay as it is (a string a tool writes into a frozen
// data file). Any other choice, and a choice that matches no citation, is refused. A manual citation without a choice
// is left as written and reported.
// The tool also reports citation forms it does not rewrite and that spec-check item 8 reads as citations: a range end
// without its own § ("§a.b-c.d") and SPEC cited without § ("SPEC a.b", "SPEC section a.b"). Write them with § first.
// Citations already prefixed `SPEC-HISTORY` are left alone. Frozen and measured files are never edited: the baselines,
// data/**, tools/regions/curation.json, tools/realism-v*.json up to v6, tools/regions-v5.json, tools/heldout-ladder.json
// and the held-out references (they are not maintained files, so the tool never opens them).
// The rewrite runs once (step 3a). A second run would read the new numbers as old ones, so --write refuses to run while
// tools/spec-cite-ledger.json exists; --force is only for repeating it on files restored to their state before it.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { appendixC, maintainedFiles, MAP_FILE } from "./spec-check.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const CITE_LEDGER = "tools/spec-cite-ledger.json";

/** The old → new map from Appendix C in SPEC-MAP.md: old number → [new keys] (empty: history only). */
export function citeMap(spec) {
  const map = new Map();
  for (const r of appendixC(spec)) if (/^\d/.test(r.key)) map.set(r.key, r.targets);
  return map;
}
/** A target key of Appendix C as a citation is written: 2.7.3 → §2.7.3, A5 → Appendix A5, App. B → Appendix B. */
export const fmtTarget = (t) => (/^\d/.test(t) ? `§${t}` : t.startsWith("App. ") ? `Appendix ${t.slice(5)}` : `Appendix ${t}`);
/** A ledger entry's new text without its SPEC / SPEC.md prefix. */
export const bareCitation = (s) => s.replace(/^(SPEC\.md|SPEC)\s+(?=§|Appendix\b)/, "");

/** Plan the rewrite of one text: [{line, col, raw, old, num, kind, new, prefix, targets}], `new` replacing `raw`. */
export function planText(text, map) {
  const out = [];
  text.split("\n").forEach((l, i) => {
    const re = /(SPEC-HISTORY\s+|SPEC\.md\s+|SPEC\s+)?§\s?(\d+(?:\.\d+)*)/g;
    let m;
    while ((m = re.exec(l))) {
      const prefix = m[1] || "", raw = m[0];
      if (/^SPEC-HISTORY/.test(prefix)) continue;
      let num = m[2];
      while (num && !map.has(num)) num = num.includes(".") ? num.slice(0, num.lastIndexOf(".")) : "";
      const after = l.slice(m.index + raw.length);
      const base = { line: i + 1, col: m.index + 1, raw, old: m[2], num, prefix: prefix.trim() };
      if (!num) { out.push({ ...base, kind: "unknown", new: null, targets: [] }); continue; }
      const targets = map.get(num).map(fmtTarget);
      const keepSpecial = (num === "7" && /^\s+(tests?|set|bands?)\b/.test(after)) || num === "3.1";
      if (keepSpecial || (targets.length === 1 && targets[0] === `§${num}`)) { out.push({ ...base, kind: "keep", new: raw, targets }); continue; }
      if (targets.length === 0) { out.push({ ...base, kind: "history", new: `SPEC-HISTORY §${m[2]}`, targets }); continue; }
      if (targets.length === 1) { out.push({ ...base, kind: "rewrite", new: prefix + targets[0], targets }); continue; }
      out.push({ ...base, kind: "manual", new: null, targets });
    }
  });
  return out;
}

/** Citation forms the rewrite does not handle (spec-check item 8 reads them as citations): [{line, col, raw}]. */
export function otherForms(text) {
  const out = [];
  text.split("\n").forEach((l, i) => {
    for (const m of l.matchAll(/§\s?\d+(?:\.\d+)*\s*[–-]\s*(\d+\.\d+(?:\.\d+)*)/g)) out.push({ line: i + 1, col: m.index + 1, raw: m[0] });
    for (const m of l.matchAll(/\b(?:SPEC-HISTORY|SPEC(?:\.md)?)\s+(?:sections?\s+)?\d+(?:\.\d+)+/g)) out.push({ line: i + 1, col: m.index + 1, raw: m[0] });
  });
  return out;
}

/** The replacement of planned citation p under choice c (see the header), or an error message. */
function applyChoice(p, c) {
  if (c === "keep") return { neu: p.raw };
  if (c === `SPEC-HISTORY §${p.old}`) return { neu: c };
  if (p.targets.includes(c)) return { neu: (p.prefix ? p.prefix + " " : "") + c };
  return { err: `"${c}" is not "keep", SPEC-HISTORY §${p.old} or one of ${p.targets.join(", ") || "(no target)"}` };
}

function main(argv) {
  const write = argv.includes("--write"), json = argv.includes("--json"), force = argv.includes("--force");
  const ci = argv.indexOf("--choices");
  const choices = ci >= 0 ? JSON.parse(readFileSync(resolve(argv[ci + 1]), "utf8")) : {};
  if (write && existsSync(join(ROOT, CITE_LEDGER)) && !force) {
    console.error(`${CITE_LEDGER} exists: the rewrite has run (a second run would read new numbers as old ones); --force only on restored files`);
    return 1;
  }
  const mapText = readFileSync(join(ROOT, MAP_FILE), "utf8");   // Appendix C moved there (Appendix A25)
  const map = citeMap(mapText);
  const ledger = [], perFile = {}, manual = [], errors = [], forms = [], used = new Set();
  const texts = new Map();
  for (const f of maintainedFiles(ROOT)) {
    const text = readFileSync(join(ROOT, f), "utf8");
    for (const o of otherForms(text)) forms.push(`${f}:${o.line}:${o.col} ${o.raw}`);
    const plan = planText(text, map);
    if (!plan.length) continue;
    const lines = text.split("\n");
    const counts = { keep: 0, rewrite: 0, history: 0, manual: 0, unknown: 0, chosen: 0 };
    // apply right to left within a line so columns stay valid
    for (const p of [...plan].sort((a, b) => b.line - a.line || b.col - a.col)) {
      let neu = p.new, chosen = false;
      const k1 = `${f}:${p.line}:${p.col}:§${p.old}`, k2 = `${f}:${p.line}:§${p.old}`;
      const key = k1 in choices ? k1 : k2 in choices ? k2 : null;
      if (key) {
        used.add(key);
        const r = applyChoice(p, choices[key]);
        if (r.err) { errors.push(`${key}: ${r.err}`); continue; }
        neu = r.neu; chosen = true; counts.chosen++;
      } else if (p.kind === "manual") manual.push(`${f}:${p.line}:${p.col} ${p.raw} → one of ${p.targets.join(", ")}`);
      counts[p.kind]++;
      if (neu && neu !== p.raw) {
        const l = lines[p.line - 1];
        lines[p.line - 1] = l.slice(0, p.col - 1) + neu + l.slice(p.col - 1 + p.raw.length);
        ledger.push({ file: f, line: p.line, old: p.old, from: p.raw, new: bareCitation(neu), kind: p.kind + (chosen ? ", chosen" : "") });
      }
    }
    perFile[f] = counts;
    const out = lines.join("\n");
    if (out !== text) texts.set(f, out);
  }
  for (const k of Object.keys(choices)) if (!used.has(k)) errors.push(`${k}: the choice matches no citation`);
  if (errors.length) {
    console.error(`${errors.length} choice errors (nothing written):`);
    for (const e of errors) console.error("  " + e);
    return 1;
  }
  ledger.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line);
  const total = Object.values(perFile).reduce((s, c) => { for (const k in c) s[k] = (s[k] || 0) + c[k]; return s; }, {});
  if (write) {
    for (const [f, out] of texts) writeFileSync(join(ROOT, f), out);
    writeFileSync(join(ROOT, CITE_LEDGER), JSON.stringify({ about: "Citations rewritten by tools/spec-cite.mjs --write (SPEC §7.8.1): file, line, the old section number, the text it replaced, the new citation (without a SPEC prefix) and its kind (\", chosen\" when the author chose it by reading the text). tools/spec-check.mjs item 8 checks each entry against Appendix C and the file.", total, perFile, entries: ledger }, null, 1) + "\n");
  }
  if (json) { process.stdout.write(JSON.stringify({ total, perFile, manual, forms, entries: ledger }, null, 1) + "\n"); return 0; }
  for (const [f, c] of Object.entries(perFile)) console.log(`${f.padEnd(34)} keep ${c.keep}, rewrite ${c.rewrite}, history ${c.history}, manual ${c.manual}${c.unknown ? `, unknown ${c.unknown}` : ""}${c.chosen ? ` (chosen ${c.chosen})` : ""}`);
  console.log(`total: ${JSON.stringify(total)}; ${ledger.length} citations change${write ? ` — written, ledger in ${CITE_LEDGER}` : " (report only; --write applies it)"}`);
  if (manual.length) { console.log(`${manual.length} citations need a manual choice (--choices):`); for (const m of manual) console.log("  " + m); }
  if (forms.length) { console.log(`${forms.length} citations in a form the tool does not rewrite (write them with § first):`); for (const m of forms) console.log("  " + m); }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
