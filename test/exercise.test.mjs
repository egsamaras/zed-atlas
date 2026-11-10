// SPEC §3.9 and §5.10 (package 10, exercise mode): src/exercise.js, ZExercise (owner X). Tests P10-1 … P10-10 of the
// package-10 plan (docs/package-10-plan.md section 4.1). The world is built once with buildZData; every run is short.
// Package 11 (pathogen mode, docs/package-11-plan.md section 6.7, J22, J28 and plan section 9) adds P11-X1 … P11-X6 at the end; P10-1 …
// P10-10 are unchanged except P10-7's member list (the engine contract's amendment, plan section 6.7). Pathogen exercises here use
// the in-sample presets only (COVID-like and H1N1-like, EF-18): no other preset's world is ever run.
//
// P10-9 reads README.md and SPEC.md in memory and counts substrings only: no assertion prints their text (README lines
// 64–493 are never printed). It skips, saying why, until the spec and README passes have written the statement.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import { buildZData } from "../tools/zdata.mjs";
import { escapeScript } from "../build.mjs";

const require = createRequire(import.meta.url);
const ZSim = require("../src/sim.js");
const ZOfficial = require("../src/official.js");
const X = require("../src/exercise.js");
const root = resolve(fileURLToPath(import.meta.url), "../..");
const world = ZSim.createWorld(await buildZData({ root, quiet: true }));
const A = X.adapter(ZSim, ZOfficial);
const CAD = ZOfficial.CONSTANTS.CADENCE;
const ch = (c) => String.fromCharCode(c);
const NBSP = ch(0xA0), IDSP = ch(0x3000), LSEP = ch(0x2028), PSEP = ch(0x2029), RLO = ch(0x202E);

// The statement, as pre-registered (plan section 2): ZExercise.USE must equal it exactly.
const USE_TEXT = "Zed Atlas is for training, tabletop exercises and public communication: practising decisions made on late, " +
  "incomplete and sometimes withheld official figures, and showing why acting on imperfect information matters. It is not a " +
  "forecasting tool. Its virus is fictional and its settings are illustrative; it does not predict any real outbreak and must " +
  "not be used to plan, predict or justify real decisions or live responses.";

// ------------------------------------------------------------------ helpers
// Formatters as the page passes them (plan section 3.18); counts as plain integers, so numbers in texts can be parsed back.
const fmt = {
  locale: "en",
  name: (k) => ZSim.nameOf(world, k), nameStart: (k) => ZSim.nameOf(world, k, { cap: true }), bare: (k) => ZSim.nameOf(world, k, { article: false }),
  count: (x) => String(Math.round(x)),
  address: (r) => `${world.rName[r]}, ${ZSim.nameOf(world, world.rCountry[r], { article: false })}`,
  strain: (p) => (ZSim.PRESETS[ZSim.strainOf(p)] ? ZSim.PRESETS[ZSim.strainOf(p)].label : "Custom"),
  ostatus: (c) => ZOfficial.OSTATUS_LABEL[c], status: (c) => ZSim.STATUS_LABEL[c], param: (k, v) => String(v)
};
const paramsOf = (id, extra = {}) => { const P = { ...ZSim.DEFAULT_PARAMS, ...ZSim.PRESETS[id].params, ...extra }, o = {}; for (const k of A.paramKeys) o[k] = P[k]; return o; };
const scen = (id, pz, seed, extra) => A.scenario(world, { pz, seed, params: paramsOf(id, extra) });
function planOf(o) {
  const r = X.newPlan({ title: o.title || "Test exercise", objectives: o.objectives || "", scenario: o.scenario, cell: o.cell, start: o.start,
    weeks: o.weeks, disclose: o.disclose, injects: o.injects || [] }, { adapter: A, world });
  if (r.error) throw new Error("newPlan: " + JSON.stringify(r.error));
  return r.plan;
}
// A plain run (no acts), observer on: {sim, obs, to(day)}.
function plain(scenario) {
  const r = A.start(world, scenario);
  r.to = (d) => { while (r.sim.day < d && !r.sim.outcome) A.step(r.sim, r.obs); return r; };
  return r;
}
const idx = (k) => world.indexOf(k);
const inhabited = (k) => idx(k) >= 0 && world.inhabited[idx(k)] === 1;
// Runs a scripted exercise to its end and reveal: script(S, week) issues injects, answers and stages decisions at each
// boundary and returns the weeks to play (or 0 to end now).
function drive(plan, script) {
  const b = X.begin(A, world, plan, { meta: { browser: "node" } });
  assert.ok(!b.error, "begin");
  const S = b.session;
  S.begin();
  for (;;) {
    const w = script(S, S.week());
    if (S.phase() === "decide") { if (!S.rec.session.staged.length) S.stage({ role: X.ROLES[plan.cell.kind][0], kind: "none" }); const c = S.commit(); assert.ok(c.ok, "commit"); }
    if (w === 0) { S.end("facilitator"); break; }
    const { until } = S.play(w);
    S.stepTo(until);
    const e = S.endDue();
    if (e) { S.end(e); break; }
    S.arrive();
  }
  S.reveal();
  return S;
}
// Bytes of a typed array as a Buffer (for exact comparison).
const bytes = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
// Every part of a run that replay must reproduce, in the order P10-4 compares them: hist and history first, then the
// events, then the observer's series and its views on the given days, then the sum.
function partsOf(sim, obs, days) {
  const p = [];
  for (const k of Object.keys(sim.hist)) if (sim.hist[k]) p.push(["hist." + k, bytes(sim.hist[k])]);
  for (const k of Object.keys(sim.history)) p.push(["history." + k, bytes(sim.history[k])]);
  p.push(["events", Buffer.from(JSON.stringify(sim.events))]);
  for (const k of Object.keys(obs.world)) p.push(["obs.world." + k, bytes(obs.world[k])]);
  for (const d of days) { const v = obs.view(d); for (const k of Object.keys(v)) p.push([`obs.view(${d}).${k}`, bytes(v[k])]); }
  p.push(["sum", Buffer.from(A.sum(sim, obs))]);
  return p;
}
// The first differing part of two runs, or null.
function firstDiff(a, b, days) {
  const pa = partsOf(a.sim, a.obs, days), pb = partsOf(b.sim, b.obs, days);
  for (let k = 0; k < pa.length; k++) if (pa[k][0] !== pb[k][0] || Buffer.compare(pa[k][1], pb[k][1]) !== 0) return pa[k][0];
  return null;
}
// The page's start region (src/app.js:384-407 and :5701, mirrored here independently).
function pageSeedOpts(pz, region) {
  const i = idx(pz), NR = world.nR > 0 && world.rFirst && world.split && world.rName ? world.nR : 0;
  if (!(NR && world.split[i] === 1)) return undefined;
  const n = world.rFirst[i + 1] - world.rFirst[i];
  let def = +ZSim.defaultRegion(world, i);
  if (!(Number.isInteger(def) && def >= 0 && def < n)) def = 0;
  return { region: Number.isInteger(region) && region >= 0 && region < n ? region : def };
}
// The oracle of P10-4: the record's acts applied by calling the engine members directly, never through ZExercise.
function oracle(rec) {
  const p = rec.plan, s = p.scenario, home = p.cell.home;
  const sim = ZSim.createSim(world, { ...s.params }, s.seed, { history: true });
  sim.seedOutbreak(s.pz, s.seedCount, pageSeedOpts(s.pz, s.region));
  const obs = ZOfficial.observe(sim);
  const step = () => { sim.step(1); obs.sample(); };
  const to = (d) => { while (sim.day < d && !sim.outcome) step(); };
  const gated = (k, cause) => { if (sim.outcome) return; const j = idx(k); if (sim._denying(j)) { sim._announce(j, cause); sim._writeRow(); obs.sample(); } };
  to(p.start.day);
  for (const tn of rec.session.turns) {
    to(tn.day);
    for (const a of tn.acts) {
      if (a.t === "decision") {
        if (sim.outcome) continue;
        if (a.kind === "public") gated(a.key, "delay");
        else if (a.kind === "air" || a.kind === "border") sim.setOverride(a.key, { [a.kind]: a.value });
        else if (a.kind.startsWith("world.")) sim.setParams({ [a.kind.slice(6)]: a.value });
      } else if (a.t === "answer") {
        if (a.kind === "agree" && a.value && !sim.outcome) sim.setOverride(a.key, { [a.value]: "closed" });
      } else if (a.t === "inject") {
        if (a.kind === "order") { if (a.key !== home && !sim.outcome) { const [f, v] = a.value.split(":"); sim.setOverride(a.key, { [f]: v }); } }
        else if (a.kind === "posture") { if (!sim.outcome) { const [k, v] = a.value.split(":"); sim.setParams({ [k]: +v }); } }
        else if (a.kind === "import") { if (!sim.outcome) { const n0 = sim.events.length; sim.seedOutbreak(a.key, a.n); if (sim.events.length > n0) obs.sample(); } }
        else if (a.kind === "coverup") gated(a.key, "leak");
      }
    }
    if (tn.sum === undefined) break;
    to(tn.day + CAD * tn.weeks);
  }
  return { sim, obs };
}
// Forges a record's text from any object (JSON in insertion order, a check recomputed when the object is canonical).
function forge(obj, { json, check } = {}) {
  const j = json || JSON.stringify(obj);
  let c = check;
  if (!c) { try { const o = { ...obj }; delete o.meta; c = X.fnv1a32(X.canonical(o)); } catch (e) { c = "00000000"; } }
  return `ZED-EXERCISE 1\n${X.USE}\n${X._internal.wrapLines(j).join("\n")}\nCHECK ${c}\n`;
}
const clone = (o) => JSON.parse(JSON.stringify(o));
const bodyOf = (text) => { const ls = text.split("\n"); return ls.slice(2, ls.findIndex((l) => l.startsWith("CHECK "))); };

// A short Country-cell session on the planner's case (Lurker from India, seed 3; the United Arab Emirates denying on
// day 98, plan section 1.3): two weeks, every kind of act, reasons with hostile and special text.
const UAE = "784";
const lurkerPlan = (o = {}) => planOf({ scenario: scen("lurker", "356", 3), cell: { kind: "country", home: UAE }, start: { rule: "chosen", day: 98 }, weeks: 2,
  injects: [{ week: 1, kind: "news", text: "Hospitals report unusual admissions", truth: "true" }, { week: 1, kind: "leak", key: "586" }, { week: 2, kind: "import", key: "242", n: 20 }], ...o });
function lurkerSession(reason = "Official figures look low") {
  return drive(lurkerPlan(), (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) {
      assert.ok(S.stage({ role: "health", kind: "public", reason, chips: ["own", "trust"], conf: "medium" }).ok);
      assert.ok(S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" }).ok);
      assert.ok(S.stage({ role: "foreign", kind: "req.share", key: "586" }).ok);
      assert.ok(S.stage({ role: "foreign", kind: "req.close", key: "682", value: "border", reason: "Neighbour" }).ok);
    } else {
      for (const r of S.requests().values()) if (r.state === "pending" && r.act.kind === "req.close") S.answer(r.act.seq, "agree");
      S.stage({ role: "health", kind: "hm.guidance", text: "Stay home", reason: "Trust" });
    }
    return 1;
  });
}

// The facilitator's End now at the boundary of week 2 of 3 (R-X M1): the last turn is never played, so it has no sum.
// inDecide: ended before the week's commit (its injects issued, nothing committed); otherwise after it.
function endNowSession(inDecide) {
  const b = X.begin(A, world, lurkerPlan({ weeks: 3 }), { meta: { browser: "node" } }), S = b.session;
  S.begin();
  for (const d of S.due()) S.issue(d.id);
  assert.ok(S.stage({ role: "health", kind: "public", reason: "We know" }).ok);
  assert.ok(S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" }).ok);
  assert.ok(S.stage({ role: "foreign", kind: "req.share", key: "586" }).ok);
  assert.ok(S.commit().ok);
  const { until } = S.play(1);
  S.stepTo(until);
  S.arrive();
  for (const d of S.due()) S.issue(d.id);
  if (!inDecide) { assert.ok(S.stage({ role: "border", kind: "border", value: "closed" }).ok); assert.ok(S.commit().ok); }
  assert.equal(S.phase(), inDecide ? "decide" : "ready");
  S.end("facilitator");
  return S;
}
// A session on the boundary of week 2 of 3 with its decisions committed (phase "ready").
function readyInWeek2() {
  const b = X.begin(A, world, lurkerPlan({ weeks: 3 }), {}), S = b.session;
  S.begin();
  assert.ok(S.stage({ role: "health", kind: "none" }).ok);
  assert.ok(S.commit().ok);
  const { until } = S.play(1);
  S.stepTo(until);
  S.arrive();
  assert.ok(S.stage({ role: "border", kind: "air", value: "closed" }).ok);
  assert.ok(S.commit().ok);
  return S;
}
const CTX = { adapter: A, world };
const reread = (rec) => { const d = X.decode(X.encode(rec), CTX); assert.ok(d.record, JSON.stringify(d.error)); return d.record; };

// ------------------------------------------------------------------ P10-1
test("P10-1. the module loads in a bare vm context (UMD) and through createRequire; STRINGS, the catalogues and USE are frozen; no clock, random, DOM or network in its code", () => {
  const src = readFileSync(resolve(root, "src/exercise.js"), "utf8");
  // The module is inlined into the artifact fragment, which may hold no document-level tag and only the page's own <title>
  // (test/build.test.mjs); the saved report's literals are split ('<' + 'title>') so the inlined source never carries one.
  assert.doesNotMatch(src, /<!doctype|<html\b|<head\b|<body\b|<title>/i, "src/exercise.js holds a literal document-level tag");
  const ctx = vm.createContext({});
  vm.runInContext(src, ctx, { filename: "exercise.js" });
  assert.equal(typeof ctx.ZExercise, "object");
  assert.equal(ctx.ZExercise.VERSION, "1");
  assert.equal(ctx.window, undefined);
  assert.equal(ctx.d3, undefined);
  assert.equal(ctx.ZExercise.t("record.pastedPlan", { title: "T", n: 2 }), "Plan pasted: T, 2 injects");
  // as the build inlines it (escapeScript: "</" and "<!--" rewritten), the module still loads and behaves the same
  const ctx2 = vm.createContext({});
  vm.runInContext(escapeScript(src), ctx2, { filename: "exercise.inlined.js" });
  assert.equal(ctx2.ZExercise.USE, USE_TEXT);
  assert.equal(ctx2.ZExercise.fnv1a32("</script><!--"), X.fnv1a32("</script><!--"));
  assert.ok(!/<!--/.test(src), "the module holds no <!--");
  assert.equal(X.VERSION, "1");
  assert.equal(X.USE, USE_TEXT);
  assert.ok(!/zombie|region/i.test(X.USE) && !X.USE.includes("\n"));
  for (const k of ["STRINGS", "ROLES", "DECISIONS", "INJECTS", "REASON_CHIPS", "CONFIDENCE", "NEWS_LIBRARY", "LIMITS"]) {
    const walk = (o, path) => { assert.ok(Object.isFrozen(o), path + " is frozen"); for (const j of Object.keys(o)) if (o[j] && typeof o[j] === "object") walk(o[j], path + "." + j); };
    walk(X[k], k);
  }
  assert.ok(Object.isFrozen(X));
  const d = Object.getOwnPropertyDescriptor(X, "USE");
  assert.equal(d.writable, false);
  assert.equal(d.configurable, false);
  assert.throws(() => { "use strict"; X.USE = "x"; });
  // the code, with comments, strings, templates and regular expressions removed, names no clock, random draw, DOM,
  // storage or network
  // the scanner itself: it sees code, and skips text in strings, templates, comments and regular expressions
  assert.match(codeOnly("const a = document.title;"), /\bdocument\b/);
  assert.match(codeOnly("x = s.replace(/'/g, '&#39;'); y = Date.now();"), /\bDate\s*\.\s*now\b/);
  assert.match(codeOnly("const t = `a ${performance.now()} b`;"), /\bperformance\b/);
  assert.doesNotMatch(codeOnly("const a = 'document'; // document\n/* Math.random() */ const r = /document/g; const t = `document`;"), /document|random/);
  assert.match(codeOnly("const q = a / 2; const w = window;"), /\bwindow\b/);
  const code = codeOnly(src);
  for (const re of [/\bMath\s*\.\s*random\b/, /\bDate\s*\.\s*now\b/, /\bperformance\b/, /\bdocument\b/, /\bwindow\b/, /\bd3\b/, /\blocalStorage\b/,
    /\bsessionStorage\b/, /\bfetch\b/, /\bXMLHttpRequest\b/, /\bnavigator\b/, /\beval\s*\(/, /\bnew\s+Function\b/, /\bsetTimeout\b/, /\bnew\s+Date\b/])
    assert.ok(!re.test(code), "src/exercise.js uses " + re);
});
// The source with comments, string and template literal text, and regular expression literals blanked (a small
// scanner: a slash starts a regular expression after an operator, an opening bracket or a keyword).
function codeOnly(src) {
  let out = "", i = 0, last = "";
  const n = src.length, KW = /^(return|typeof|case|in|of|delete|void|throw|new|else|do)$/;
  const regexOk = () => last === "" || /^[(,=:[!&|?{};+\-*%<>~^]$/.test(last) || KW.test(last);
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === "/" && d === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && d === "*") { i = src.indexOf("*/", i + 2) + 2; continue; }
    if (c === "'" || c === '"') { const q = c; i++; while (i < n && src[i] !== q) { if (src[i] === "\\") i++; i++; } i++; out += '""'; last = '"'; continue; }
    if (c === "`") {
      i++;
      let depth = 0, expr = "";
      while (i < n) {
        const e = src[i];
        if (depth === 0) {
          if (e === "\\") { i += 2; continue; }
          if (e === "`") { i++; break; }
          if (e === "$" && src[i + 1] === "{") { depth = 1; i += 2; continue; }
        } else {
          if (e === "{") depth++;
          if (e === "}" && --depth === 0) { out += " " + codeOnly(expr) + " "; expr = ""; i++; continue; }
          expr += e;
        }
        i++;
      }
      out += '""'; last = '"'; continue;
    }
    if (c === "/" && regexOk()) {
      i++;
      let cls = false;
      while (i < n) { const e = src[i]; if (e === "\\") { i += 2; continue; } if (e === "[") cls = true; else if (e === "]") cls = false; else if (e === "/" && !cls) break; i++; }
      i++;
      while (i < n && /[a-z]/.test(src[i])) i++;
      out += "/r/"; last = "/r/"; continue;
    }
    if (/[A-Za-z_$]/.test(c)) { let w = ""; while (i < n && /[\w$]/.test(src[i])) w += src[i++]; out += w; last = w; continue; }
    if (/[0-9]/.test(c)) { while (i < n && /[\w.]/.test(src[i])) out += src[i++]; last = "0"; continue; }
    out += c;
    if (!/\s/.test(c)) last = c;
    i++;
  }
  return out;
}

// ------------------------------------------------------------------ P10-2
test("P10-2. strings: keys used exist and keys exist in use; placeholders well formed and supplied by their callers; plurals cover en and ar; the pseudo locale covers every key; no value says zombie or region", (t) => {
  const EN = X.STRINGS.en, keys = Object.keys(EN);
  const src = readFileSync(resolve(root, "src/exercise.js"), "utf8");
  const a = src.indexOf("(@strings-begin)"), b = src.indexOf("(@strings-end)");
  assert.ok(a > 0 && b > a, "the strings markers");
  const outside = src.slice(0, a) + src.slice(b);
  const PLURAL = /\.(zero|one|two|few|many|other)$/;
  const bases = new Set(keys.filter((k) => /\.(zero|one|two|few|many)$/.test(k)).map((k) => k.replace(PLURAL, "")));
  const exists = (k) => Object.prototype.hasOwnProperty.call(EN, k) || bases.has(k);
  const appPath = resolve(root, "src/app.js"), app = existsSync(appPath) ? readFileSync(appPath, "utf8") : "";
  const pageWired = /ZExercise/.test(app);
  // keys referenced: the first argument of t(…) / T(…) / W(…) calls, *Key properties, and the label maps
  const refs = new Set();
  const grab = (text, re, g = 1) => { for (const m of text.matchAll(re)) refs.add(m[g]); };
  grab(outside, /\b[tTW]\(\s*'([^']+)'/g);
  grab(outside, /\b(?:notOk|errorOf)\(\s*'([^']+)'/g); // the result helpers' reasonKey (as {reasonKey: '…'} was)
  grab(outside, /\b\w*Key:\s*'([^']+)'/g);
  for (const m of outside.matchAll(/const (?:ROLE_LABEL|PHASE_LABEL|WHY_LABEL|OUT_WHY|TRUTH_LABEL|REFUSAL_KEY) = deepFreeze\(\{([^}]*)\}\)/g)) grab(m[1], /'([^']+)'/g);
  if (pageWired) grab(app, /\b(?:t|xt|tx|exT|ZExercise\.t)\(\s*['"]([a-z][\w.]*)['"]/g);
  assert.ok(refs.size > 150, "the scan finds the module's keys: " + refs.size);
  const missing = [...refs].filter((k) => !exists(k));
  assert.deepEqual(missing, [], "keys used but missing from STRINGS.en");
  // keys in use: any literal of the module (outside the table) or, once the page is wired, of src/app.js
  const literals = new Set([...outside.matchAll(/'([^'\\\n]{1,80})'/g)].map((m) => m[1]));
  const appLits = new Set(pageWired ? [...app.matchAll(/['"]([a-z][\w.]{1,80})['"]/g)].map((m) => m[1]) : []);
  const used = (k) => { const base = k.replace(PLURAL, ""); return literals.has(k) || literals.has(base) || appLits.has(k) || appLits.has(base); };
  const unused = keys.filter((k) => !used(k));
  if (pageWired) assert.deepEqual(unused, [], "keys in STRINGS.en that neither src/exercise.js nor src/app.js uses");
  else t.diagnostic(`${unused.length} keys await the page (src/app.js has no exercise section yet); the in-use check applies once it does`);
  // placeholders: well formed, and every placeholder of a template is supplied by its literal callers
  const PH = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
  for (const k of keys) {
    assert.equal(typeof EN[k], "string", k);
    assert.ok(EN[k].length > 0, k + " is empty");
    assert.ok(!/[{}]/.test(EN[k].replace(PH, "")), k + " has a malformed placeholder");
  }
  const phOf = (k) => { const vs = Object.prototype.hasOwnProperty.call(EN, k) ? [EN[k]] : keys.filter((x) => x.replace(PLURAL, "") === k).map((x) => EN[x]); return new Set(vs.flatMap((v) => [...v.matchAll(PH)].map((m) => m[1]))); };
  let checked = 0;
  const callers = (text, re) => {
    for (const m of text.matchAll(re)) {
      const k = m[1], names = new Set([...m[2].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)].map((x) => x[1]));
      for (const s of m[2].split(",")) { const id = s.trim(); if (/^[A-Za-z_$][\w$]*$/.test(id)) names.add(id); }
      if (names.has("key")) { names.add("country"); names.add("Country"); } // a {key} parameter is named by say()
      if (!exists(k)) continue;
      for (const p of phOf(k)) assert.ok(names.has(p), `t('${k}') does not supply {${p}}`);
      checked++;
    }
  };
  callers(outside, /\b[tTW]\(\s*'([^']+)'\s*,\s*\{([^}]*)\}/g);
  if (pageWired) callers(app, /\b(?:t|xt|tx|exT|ZExercise\.t)\(\s*['"]([a-z][\w.]*)['"]\s*,\s*\{([^}]*)\}/g);
  assert.ok(checked > 60, "placeholder callers checked: " + checked);
  // templates called without parameters have no placeholder
  for (const m of outside.matchAll(/\b[tT]\(\s*'([^']+)'\s*(?:,\s*null\s*(?:,\s*L\s*)?)?\)/g)) if (exists(m[1])) assert.equal(phOf(m[1]).size, 0, `t('${m[1]}') needs parameters`);
  // plurals: every plural key has .other, and every category of en and ar resolves through the fallback
  for (const base of bases) {
    assert.ok(Object.prototype.hasOwnProperty.call(EN, base + ".other"), base + ".other");
    assert.ok(!Object.prototype.hasOwnProperty.call(EN, base), base + " has a plain entry as well as plural ones");
    for (const loc of ["en", "ar"]) for (const cat of new Intl.PluralRules(loc).resolvedOptions().pluralCategories) {
      const n = { zero: 0, one: 1, two: 2, few: 3, many: 11, other: 100 }[cat];
      const s = X.t(base, { n, title: "T", week: 1, Country: "C", country: "c", role: "R", planned: 8, start: 1, end: 2, why: "w" }, loc);
      assert.ok(s !== base && !/\{n\}/.test(s), `${base} for ${loc}/${cat}`);
    }
  }
  assert.equal(X.t("desk.play", { n: 1 }), "Play 1 week");
  assert.equal(X.t("desk.play", { n: 3 }), "Play 3 weeks");
  // the transport's reason in every phase where Play waits (fix round 6): the briefing's as well as the desk's
  assert.equal(X.t("tr.beginFirst"), "Begin week 1 from the briefing first");
  assert.equal(X.t("tr.commitFirst", { week: 2 }), "Commit the decisions for week 2 first");
  assert.equal(X.t("tr.waiting", { week: 2, day: 105 }), "Week 2 · day 105 · ready to play");
  assert.equal(X.t("no.such.key"), "no.such.key");
  // the pseudo locale
  const ps = X.pseudo(EN);
  assert.deepEqual(Object.keys(ps), keys);
  for (const k of keys) {
    const v = ps[k];
    assert.ok(v.startsWith(ch(0x27E6)) && v.endsWith(ch(0x27E7)), k);
    assert.ok(v.length - 2 >= EN[k].length * 1.4 - 1, k + " is lengthened");
    assert.deepEqual([...v.matchAll(PH)].map((m) => m[1]).sort(), [...EN[k].matchAll(PH)].map((m) => m[1]).sort(), k + " keeps its placeholders");
  }
  assert.equal(X.t("entry.heading", null, "pseudo"), ps["entry.heading"]);
  assert.ok(X.t("desk.play", { n: 2 }, "pseudo").includes("Play 2 weeks"));
  // no value says zombie or region (U4-7)
  for (const k of keys) assert.ok(!/zombie|region/i.test(EN[k]), k + " says zombie or region");
  // every catalogue key exists
  for (const d of X.DECISIONS) { assert.ok(exists(d.labelKey) && exists(d.helpKey), d.kind); for (const v of d.values || []) assert.ok(exists(v.labelKey)); }
  for (const d of X.INJECTS) assert.ok(exists(d.labelKey) && exists(d.helpKey), d.kind);
  for (const d of [...X.REASON_CHIPS, ...X.CONFIDENCE]) assert.ok(exists(d.labelKey), d.id);
  for (const d of X.NEWS_LIBRARY) assert.ok(exists(d.textKey), d.id);
  assert.equal(X.NEWS_LIBRARY.length, 12);
});

// ------------------------------------------------------------------ P10-3
test("P10-3. the record codec: round trip; re-wrapped, CRLF, padded and blank-lined text decodes; damage fails the check; U+00A0 and U+3000 survive every break position; every refusal code; hostile text kept or refused, never run", () => {
  const S = lurkerSession("A reason with spaces in it to break across lines, and more words after that point");
  const rec = S.rec;
  const text = X.encode(rec);
  const lines = text.split("\n");
  assert.equal(lines[0], "ZED-EXERCISE 1");
  assert.equal(lines[1], X.USE);
  assert.match(lines[lines.length - 2], /^CHECK [0-9a-f]{8}$/);
  const body = bodyOf(text);
  const breakable = (l, j) => !/\s/.test(l[j - 1]) && !/\s/.test(l[j]) && !(l.charCodeAt(j - 1) >= 0xD800 && l.charCodeAt(j - 1) <= 0xDBFF);
  for (const l of body) {
    if (l.length > 64) for (let j = 1; j <= 64; j++) assert.ok(!breakable(l, j), "a line over 64 characters with a break available");
    assert.ok(!/^\s|\s$/.test(l), "a line begins or ends beside whitespace");
  }
  const d0 = X.decode(text, { adapter: A, world });
  assert.ok(d0.record, JSON.stringify(d0.error));
  assert.equal(X.canonical(d0.record), X.canonical(rec));
  assert.equal(X.encode(d0.record), text);
  // transport damage that is tolerated
  const json = body.join("");
  const rewrap = (w) => `ZED-EXERCISE 1\n${X.USE}\n${X._internal.wrapLines(json, w).join("\n")}\n${lines[lines.length - 2]}\n`;
  for (const w of [20, 40, 76]) { const r = X.decode(rewrap(w)); assert.ok(r.record, `rewrapped at ${w}: ${JSON.stringify(r.error)}`); assert.equal(X.canonical(r.record), X.canonical(rec)); }
  const variants = [text.replace(/\n/g, "\r\n"), text.split("\n").map((l) => " \t " + l + "\t  ").join("\n"), text.split("\n").join("\n\n"),
    "Forwarded message:\n\n" + text.split("\n").map((l) => (l ? "  " + l : l)).join("\r\n") + "\n-- \nSent from a phone\n"];
  for (const v of variants) { const r = X.decode(v); assert.ok(r.record, JSON.stringify(r.error)); assert.equal(X.canonical(r.record), X.canonical(rec)); }
  // a space turned into a line break, and one changed character, fail the check
  const damaged = (j) => `ZED-EXERCISE 1\n${X.USE}\n${X._internal.wrapLines(j).join("\n")}\n${lines[lines.length - 2]}\n`;
  assert.ok(json.includes("reason with spaces"));
  assert.equal(X.decode(damaged(json.replace("reason with spaces", "reason with\nspaces"))).error.code, "check");
  assert.equal(X.decode(damaged(json.replace("A reason with", "A reason wiTh"))).error.code, "check");
  // U+00A0 and U+3000 at every break position round-trip byte for byte (the writer never breaks beside them)
  for (const sp of [NBSP, IDSP]) for (let off = 0; off < 70; off++) {
    const r2 = clone(rec);
    const a = r2.session.turns[0].acts.find((x) => x.t === "decision" && x.reason);
    a.reason = "x".repeat(off) + sp + "y" + sp + sp + "z";
    const tx = X.encode(r2);
    for (const l of bodyOf(tx)) assert.ok(!(/\s$/.test(l) || /^\s/.test(l)), "broken beside a space character");
    const back = X.decode(tx);
    assert.ok(back.record, JSON.stringify(back.error));
    assert.equal(back.record.session.turns[0].acts.find((x) => x.seq === a.seq).reason, a.reason);
  }
  // refusals, each on a hand-made case
  const code = (txt, ctx) => { const r = X.decode(txt, ctx); assert.ok(r.error, "expected a refusal"); assert.ok(r.error.key.startsWith("refuse."), r.error.key); return r.error.code; };
  assert.equal(code("hello"), "header");
  assert.equal(code(text.replace(/CHECK [0-9a-f]{8}/, "CHECK")), "header");
  assert.equal(code(damaged(json.replace('"engine":{', '"engine":{{'))), "json");
  const withLine = (o) => forge(o);
  // canonical: a number written in another form; whitespace inside the JSON
  const jsonWeeks = JSON.stringify(rec).replace('"weeks":2,"disclose"', '"weeks":2.0,"disclose"');
  assert.notEqual(jsonWeeks, JSON.stringify(rec));
  assert.equal(code(forge(rec, { json: jsonWeeks })), "canonical");
  // schema: an unknown field, a __proto__ key, a wrong type, an unknown kind
  const o1 = clone(rec); o1.plan.extra = 1; assert.equal(code(withLine(o1)), "schema");
  const protoJson = JSON.stringify(rec).replace('"plan":{', '"plan":{"__proto__":{"polluted":true},');
  assert.equal(code(forge(rec, { json: protoJson })), "schema");
  assert.equal(({}).polluted, undefined);
  const o2 = clone(rec); o2.plan.weeks = "2"; assert.equal(code(withLine(o2)), "schema");
  const o3 = clone(rec); o3.session.turns[0].acts[0].kind = "rumour"; assert.equal(code(withLine(o3)), "schema");
  // limits: an 801-character reason; text over 512 KB
  const o4 = clone(rec); o4.session.turns[0].acts.find((x) => x.reason).reason = "r".repeat(801); assert.equal(code(withLine(o4)), "limits");
  assert.equal(code(text + " ".repeat(524288)), "limits");
  // controls: U+2028, U+2029, U+202E, a tab in one-line text
  for (const c of [LSEP, PSEP, RLO]) { const o = clone(rec); o.session.turns[0].acts.find((x) => x.reason).reason = "a" + c + "b"; assert.equal(code(withLine(o)), "controls"); }
  const o5 = clone(rec); o5.plan.title = "a\tb"; assert.equal(code(withLine(o5)), "controls");
  const o6 = clone(rec); o6.plan.objectives = "line one\nline two"; assert.ok(X.decode(withLine(o6)).record, "a line feed in multi-line text is kept");
  // engine: another exercise version or engine mode; world: another fingerprint
  const o7 = clone(rec); o7.engine.exercise = "2"; assert.equal(code(withLine(o7)), "engine");
  const o8 = clone(rec); o8.engine.mode = "pathogen"; assert.equal(code(withLine(o8)), "engine");
  const o9 = clone(rec); o9.engine.sim = "4"; assert.ok(X.decode(withLine(o9)).record); assert.equal(code(withLine(o9), { adapter: A, world }), "engine");
  const o10 = clone(rec); o10.engine.world = "00000000"; assert.equal(code(withLine(o10), { adapter: A, world }), "world");
  // effect: a decision whose effect class does not match its kind
  const o11 = clone(rec); o11.session.turns[0].acts.find((x) => x.kind === "air").effect = "recorded"; assert.equal(code(withLine(o11)), "effect");
  // the scenario code must match the scenario
  const o12 = clone(rec); o12.plan.scenario.code = "Z2-IND-4-DD674931245102"; assert.equal(code(withLine(o12), { adapter: A, world }), "schema");
  // hostile text is kept byte for byte (never evaluated) or refused as specified
  for (const h of ["</script><script>globalThis.__x=1</script>", "<img src=x onerror=globalThis.__x=1>", "__proto__", "\"); globalThis.__x = 1; (\"", "r".repeat(800), "${globalThis.__x=1}"]) {
    const o = clone(rec);
    o.session.turns[0].acts.find((x) => x.reason).reason = h;
    o.plan.title = h.slice(0, 120);
    const r = X.decode(X.encode(o));
    assert.ok(r.record, JSON.stringify(r.error));
    assert.equal(r.record.session.turns[0].acts.find((x) => x.reason === h).reason, h);
    assert.equal(r.record.plan.title, h.slice(0, 120));
  }
  assert.equal(globalThis.__x, undefined);
  // a meta change does not change the check
  const o13 = clone(rec); o13.meta = { saved: "2026-10-15T10:00:00Z", clock: 42, browser: "gecko" };
  assert.equal(X.encode(o13).split("\n").slice(-2)[0], lines[lines.length - 2]);

  // every inhabited country's key is accepted (R-X M3: "N. Cyprus" and "Somaliland" are not 8 alphanumerics): as patient
  // zero, the home and an inject's target and source in a plan; as a request's target when staged; as a live inject's
  // target and source; and a record naming them all decodes with the world and replays
  const keys = world.countries.filter((c, i) => world.inhabited[i]).map((c) => c.key);
  assert.ok(keys.includes("N. Cyprus") && keys.includes("Somaliland"));
  for (const k of keys) {
    const p = X.newPlan({ title: "t", scenario: { pz: k, seed: 1, params: paramsOf("lurker") }, cell: { kind: "country", home: k }, start: { rule: "chosen", day: 30 },
      weeks: 2, injects: [{ week: 1, kind: "leak", key: k }, { week: 2, kind: "import", key: k, n: 1, src: k }] }, CTX);
    assert.ok(p.plan, `newPlan with ${k}: ${JSON.stringify(p.error)}`);
  }
  {
    const b = X.begin(A, world, lurkerPlan({ injects: [{ week: 1, kind: "leak", key: "N. Cyprus" }, { week: 1, kind: "silence", key: "Somaliland" }] }), {}), S = b.session;
    S.begin();
    for (const d of S.due()) assert.ok(!S.issue(d.id).error);
    for (const k of keys) if (k !== UAE) {
      const r = S.stage({ role: "foreign", kind: "req.share", key: k });
      assert.ok(r.ok, `stage a request to ${k}: ${r.reasonKey}`);
      S.unstage(r.index);
    }
    for (const k of keys) {
      const a = S.issueLive({ kind: "leak", key: k, audience: "all", announced: true });
      assert.ok(!a.error, `a live leak in ${k}: ${JSON.stringify(a.error)}`);
      const m = S.issueLive({ kind: "import", key: "242", n: 1, src: k, audience: "foreign", announced: false });
      assert.ok(!m.error, `a live import from ${k}: ${JSON.stringify(m.error)}`);
    }
    assert.ok(S.stage({ role: "foreign", kind: "req.close", key: "N. Cyprus", value: "air" }).ok);
    assert.ok(S.stage({ role: "foreign", kind: "req.share", key: "Somaliland" }).ok);
    assert.ok(S.commit().ok);
    const q = [...S.requests().values()].find((r) => r.act.kind === "req.close");
    assert.equal(S.answer(q.act.seq, "agree").out.applied, true);
    const { until } = S.play(1);
    S.stepTo(until);
    const ar = S.arrive();
    assert.equal(ar.acts.length, 1);
    assert.equal(ar.acts[0].key, "Somaliland");
    const back = reread(S.rec);
    assert.equal(X.canonical(back), X.canonical(S.rec));
    const rp = X.replay(A, world, back);
    assert.equal(rp.divergence, null);
    assert.equal(firstDiff(rp, S, [98, 105]), null);
  }

  // a target or source that the world does not have, or that nobody inhabits, is refused before anything is staged or
  // applied, so no record the session writes fails decode (R-X M4)
  {
    const b = X.begin(A, world, lurkerPlan(), {}), S = b.session;
    S.begin();
    const sum0 = A.sum(S.sim, S.obs), acts0 = X.canonical(S.rec);
    for (const bad of ["010", "260", "ZZZ", "N. Cyprus ", "__proto__", "constructor", "x".repeat(40), ""]) {
      if (bad) for (const kind of ["req.share", "req.close", "req.assist"])
        assert.deepEqual(S.stage({ role: "foreign", kind, key: bad, value: kind === "req.close" ? "air" : undefined, text: kind === "req.assist" ? "Teams" : undefined }),
          { ok: false, reasonKey: "refuse.country" }, `${kind} to ${JSON.stringify(bad)}`);
      for (const [kind, extra] of [["leak", {}], ["silence", {}], ["order", { value: "air:closed" }], ["import", { n: 3 }], ["coverup", {}]])
        if (bad) assert.deepEqual(S.issueLive({ kind, key: bad, audience: "all", announced: true, ...extra }), { error: { reasonKey: "refuse.country" } }, `${kind} in ${JSON.stringify(bad)}`);
      if (bad) assert.deepEqual(S.issueLive({ kind: "import", key: "242", n: 3, src: bad, audience: "all", announced: true }), { error: { reasonKey: "refuse.country" } });
    }
    assert.equal(X.canonical(S.rec), acts0, "nothing was staged or recorded");
    assert.equal(A.sum(S.sim, S.obs), sum0, "nothing was applied");
    // an edit stays in its role: restaging another role's decision over it is refused and changes nothing (R-P, fix
    // round 2: the desk's edit outlived a role switch); out of range is refused too
    assert.ok(S.stage({ role: "health", kind: "none", reason: "Health A" }).ok);
    assert.deepEqual(S.restage(0, { role: "border", kind: "none", reason: "Border B" }), { ok: false, reasonKey: "desk.notStaged" });
    assert.deepEqual(S.restage(1, { role: "health", kind: "none" }), { ok: false, reasonKey: "desk.notStaged" });
    assert.deepEqual(S.rec.session.staged, [{ role: "health", kind: "none", reason: "Health A" }]);
    assert.deepEqual(S.restage(0, { role: "health", kind: "none", reason: "Health B" }), { ok: true, index: 0 });
    assert.equal(S.rec.session.staged[0].reason, "Health B");
    S.unstage(0);
    // an answer to a request naming no inhabited country (staging never lets one through) is refused, not applied
    assert.ok(S.stage({ role: "foreign", kind: "req.close", key: "682", value: "air" }).ok);
    assert.ok(S.commit().ok);
    const q = S.turn().acts.find((a) => a.kind === "req.close");
    q.key = "010";
    const sum1 = A.sum(S.sim, S.obs), n1 = S.turn().acts.length;
    assert.deepEqual(S.answer(q.seq, "agree"), { error: { reasonKey: "refuse.country" } });
    assert.equal(A.sum(S.sim, S.obs), sum1);
    assert.equal(S.turn().acts.length, n1);
    assert.equal(A.countryOk(world, "N. Cyprus"), true);
    assert.equal(A.countryOk(world, "010"), false);
    assert.equal(A.countryOk(world, undefined), false);
  }

  // a live world posture whose value is off its lever's steps is refused before it touches the engine, as newPlan refuses
  // it for a scheduled inject, so no record the session writes fails decode's world check (R-X MX1); every on-step value
  // of every response lever is accepted, and the record decodes with the world and replays
  {
    const b = X.begin(A, world, lurkerPlan(), {}), S = b.session;
    S.begin();
    const sum0 = A.sum(S.sim, S.obs), rec0 = X.canonical(S.rec), params0 = JSON.stringify(S.sim.params), ev0 = S.sim.events.length;
    for (const v of ["surveillance:3", "military:7", "cordons:1.5", "travelPolicy:9", "surveillance:-2", "surveillance:0.3", "travelPolicy:0.5"]) {
      assert.deepEqual(S.issueLive({ kind: "posture", value: v, audience: "all", announced: true }), { error: { reasonKey: "refuse.inject" } }, v);
      assert.deepEqual(S.issueLive({ kind: "posture", value: v, audience: "health", announced: false, truth: "true" }), { error: { reasonKey: "refuse.inject" } }, v);
    }
    assert.equal(X.canonical(S.rec), rec0, "nothing was recorded");
    assert.equal(A.sum(S.sim, S.obs), sum0, "nothing was applied");
    assert.equal(JSON.stringify(S.sim.params), params0, "no lever moved");
    assert.equal(S.sim.events.length, ev0, "no dispatch");
    const steps = Object.fromEntries(ZSim.PARAM_META.map((m) => [m.key, m.steps]));
    let n = 0;
    for (const key of ["surveillance", "military", "travelPolicy", "cordons"]) for (const v of steps[key]) {
      const a = S.issueLive({ kind: "posture", value: key + ":" + v, audience: "all", announced: true });
      assert.ok(!a.error, `${key}:${v}: ${JSON.stringify(a.error)}`);
      assert.deepEqual(a.out, { applied: true, value: v }, `${key}:${v}`);
      n++;
    }
    assert.equal(n, 32);
    const back = reread(S.rec);
    assert.equal(X.canonical(back), X.canonical(S.rec));
    const rp = X.replay(A, world, back);
    assert.equal(rp.divergence, null);
    assert.equal(firstDiff(rp, S, [98]), null);
  }

  // the size limit holds in encode too (R-X M5): a record within every per-field limit whose text passes 512 KB in UTF-8
  // (215 notes of 800 CJK characters, 3 bytes each) throws "limits" rather than writing a record decode refuses
  {
    const big = clone(rec), cjk = ch(0x6C34).repeat(800);
    for (let j = 0; j < 215; j++) big.session.notes.push({ day: 98, text: cjk });
    assert.throws(() => X.encode(big), (e) => e.code === "limits");
    big.session.notes.length = 200;
    const tb = X.encode(big);
    assert.ok(Buffer.byteLength(tb) <= 524288 && Buffer.byteLength(tb) > 480000);
    assert.ok(X.decode(tb, CTX).record);
    // the session keeps room for the rest of the plan: notes are refused before the record is full, a bare "No change
    // this week" can still be staged, and the exercise runs to its end and reveal with a record that encodes and replays
    const b = X.begin(A, world, lurkerPlan(), {}), S = b.session;
    S.begin();
    let n = 0, r;
    while (n < 400 && !(r = S.note(cjk)).error) n++;
    assert.deepEqual(r, { error: { reasonKey: "refuse.full" } });
    assert.ok(n > 150 && n < 220, String(n));
    for (let j = 0; j < 400 && !(r = S.note(cjk.slice(0, 50))).error; j++) n++;
    assert.deepEqual(r, { error: { reasonKey: "refuse.full" } });
    assert.deepEqual(S.stage({ role: "health", kind: "hm.guidance", text: cjk.slice(0, 400), reason: cjk }), { ok: false, reasonKey: "refuse.full" });
    assert.deepEqual(S.issueLive({ kind: "news", text: cjk.slice(0, 400), audience: "all", announced: true }), { error: { reasonKey: "refuse.full" } });
    const room = S.room();
    assert.ok(room.bytes <= room.maxBytes && room.entries <= room.maxEntries);
    for (let k = 1; k <= 2; k++) {
      for (const d of S.due()) assert.ok(!S.issue(d.id).error);
      assert.ok(S.stage({ role: "health", kind: "none" }).ok, "a bare No change this week always fits");
      assert.ok(S.commit().ok);
      const { until } = S.play(1);
      S.stepTo(until);
      if (k === 1) S.arrive();
    }
    S.end(S.endDue());
    S.reveal();
    const full = X.encode(S.rec);
    assert.ok(Buffer.byteLength(full) <= 524288);
    const fr = X.decode(full, CTX);
    assert.ok(fr.record, JSON.stringify(fr.error));
    assert.equal(X.verify(A, world, fr.record).ok, true);
    // a plan too large to run to its end within the limits is refused by newPlan
    const many = [];
    for (let j = 0; j < 300; j++) many.push({ week: 1, kind: "news", text: "n" + j });
    assert.equal(X.newPlan({ title: "t", scenario: { pz: "356", seed: 3, params: paramsOf("lurker") }, cell: { kind: "international" }, start: { rule: "chosen", day: 98 },
      weeks: 2, injects: many }, CTX).error.code, "limits");
  }
});

// ------------------------------------------------------------------ P10-4
// The fixtures: each preset × 2 seeds. Seed A plays a Country cell whose home is denying on the first boundary (the
// start is the first boundary on which a country denies, found from the plain run); seed B plays an International cell
// from the first official report. The scripts issue every engine inject kind and take every engine decision kind.
const FIXTURES = [["shambler", "156", 2, 1], ["sprinter", "076", 1, 2], ["lurker", "356", 3, 4], ["revenant", "566", 1, 2]];
const usedOk = new Map();
const seenOut = (kind, out) => { if (out.applied === true || out.branch) { const k = kind + ":" + (out.branch || "applied"); usedOk.set(k, (usedOk.get(k) || 0) + 1); } if (out.applied === false) usedOk.set(kind + ":notApplied:" + (out.why || out.branch), 1); };
function emptyCountry(sim) { for (let i = 0; i < world.n; i++) if (world.inhabited[i] && !world.split[i] && sim.state.S[i] < 1) return world.countries[i].key; return null; }
function cleanCountry(sim, not) { for (let i = world.n - 1; i >= 0; i--) if (world.inhabited[i] && sim.state.status[i] === 0 && !not.includes(world.countries[i].key)) return world.countries[i].key; return null; }
function announced(sim, not) { for (let i = 0; i < world.n; i++) if (world.inhabited[i] && sim.state.announceDay[i] >= 0 && !not.includes(world.countries[i].key)) return world.countries[i].key; return null; }
function fixtureRecord(id, pz, seed, kind) {
  const scenario = scen(id, pz, seed);
  let home, start;
  const r = plain(scenario);
  if (kind === "country") {
    for (let d = 1; d < 200 && !r.sim.outcome; d++) { r.to(d); const den = A.denying(r.sim); if (den.length) { home = den[0]; start = d; break; } }
    assert.ok(home, `${id}/${seed}: a denying country`);
  } else {
    const f = X.rehearse(A, world, { scenario, cell: { kind: "international" }, start: { rule: "auto" }, weeks: 8, injects: [] });
    start = f.start;
  }
  const plan = planOf({ scenario, cell: kind === "country" ? { kind, home } : { kind }, start: { rule: "chosen", day: start }, weeks: 8 });
  const weeksBy = [1, 2, 1, 1, 1, 1, 1];
  const S = drive(plan, (S, k) => {
    const sim = S.sim, not = home ? [home] : [];
    const live = (spec) => { const a = S.issueLive({ audience: "all", announced: true, ...spec }); assert.ok(!a.error, JSON.stringify(a.error)); seenOut("inject." + spec.kind, a.out); return a; };
    const st = (dec) => { const r = S.stage(dec); return r.ok; };
    const tn = S.turn(), nT = S.rec.session.turns.length;
    const pick = (list, j) => list[Math.min(j, list.length - 1)].key;
    if (nT === 1) {
      live({ kind: "news", text: "A rumour of a cure spreads online", truth: "false" });
      const known = announced(sim, not);
      if (known) live({ kind: "leak", key: known });
      if (home) live({ kind: "leak", key: home });
      live({ kind: "silence", key: cleanCountry(sim, not) });
      if (known) live({ kind: "silence", key: known });
      for (const x of A.denying(sim).filter((x) => x !== home).slice(0, 1)) live({ kind: "coverup", key: x });
      const partner = A.partners(world, home || pz)[0].key;
      live({ kind: "order", key: partner === home ? A.partners(world, home)[1].key : partner, value: "air:closed", text: "Grounded by order" });
      if (kind === "country") live({ kind: "posture", value: "surveillance:2" });
      else assert.ok(S.issueLive({ kind: "posture", value: "surveillance:2", audience: "all", announced: true }).error, "posture is refused in an International cell");
      live({ kind: "import", key: cleanCountry(sim, not), n: 3, src: pz });
      if (kind === "country") {
        assert.ok(st({ role: "health", kind: "public", reason: "We know" }), "public is offered while denying");
        st({ role: "border", kind: "air", value: "closed", reason: "Precaution" });
        st({ role: "border", kind: "border", value: "closed" });
        st({ role: "foreign", kind: "req.share", key: announced(sim, not) || partner });
        st({ role: "foreign", kind: "req.close", key: pick(A.partners(world, home), 2), value: "air" });
        st({ role: "foreign", kind: "req.assist", key: pick(A.partners(world, home), 3), text: "Medical teams" });
      } else {
        st({ role: "emergencies", kind: "world.surveillance", value: 2, reason: "Find it" });
        st({ role: "travel", kind: "world.travelPolicy", value: 3 });
        st({ role: "relations", kind: "req.share", key: announced(sim, not) || partner });
        st({ role: "relations", kind: "req.close", key: pick(A.partners(world, pz), 1), value: "border" });
      }
    } else {
      for (const r of S.requests().values()) if (r.state === "pending" && r.act.kind !== "req.share") seenOut("answer." + r.act.kind, S.answer(r.act.seq, r.act.kind === "req.close" ? "agree" : "decline").out);
      const den = A.denying(sim).filter((x) => x !== home);
      if (den.length) live({ kind: "coverup", key: den[0] });
      const ann = announced(sim, not);
      if (ann) live({ kind: "coverup", key: ann });
      const clean = cleanCountry(sim, not);
      if (clean) live({ kind: "coverup", key: clean });
      const empty = emptyCountry(sim);
      if (empty) live({ kind: "import", key: empty, n: 5 });
      if (nT === 3 || nT === 4) {
        if (kind === "country") { st({ role: "border", kind: "air", value: nT === 3 ? "open" : "auto" }); st({ role: "border", kind: "border", value: "auto" }); }
        else { st({ role: "emergencies", kind: "world.cordons", value: nT === 3 ? 2 : 0 }); st({ role: "travel", kind: "world.travelPolicy", value: nT === 3 ? 0 : 2 }); }
        live({ kind: "order", key: A.partners(world, home || pz)[0].key === home ? A.partners(world, home)[1].key : A.partners(world, home || pz)[0].key, value: "air:auto" });
      }
    }
    return Math.min(weeksBy[S.rec.session.turns.length - 1] || 1, S.weeksLeft());
  });
  for (const tn of S.rec.session.turns) for (const a of tn.acts) if (a.t === "decision") seenOut("decision." + a.kind, a.out);
  return S;
}
test("P10-4. replay is exact on every preset × 2 seeds and equals an oracle that calls the engine directly; an empty record is the plain run; a changed act or end names its turn; adapter.start equals the page's seed region", () => {
  for (const [id, pz, seedA, seedB] of FIXTURES) for (const [seed, kind] of [[seedA, "country"], [seedB, "international"]]) {
    const S = fixtureRecord(id, pz, seed, kind), rec = S.rec, label = `${id}/${pz}/${seed} ${kind}`;
    const dec = X.decode(X.encode(rec), { adapter: A, world });
    assert.ok(dec.record, label + ": " + JSON.stringify(dec.error));
    const days = rec.session.turns.map((tn) => tn.day).concat([rec.session.end.day]);
    const r1 = X.replay(A, world, dec.record), r2 = X.replay(A, world, dec.record);
    assert.equal(r1.divergence, null, label + ": " + JSON.stringify(r1.divergence));
    assert.equal(firstDiff(r1, r2, days), null, label + ": two replays differ");
    assert.equal(firstDiff(S, r1, days), null, label + ": the live run and the replay differ");
    const o = oracle(rec);
    const diff = firstDiff(o, r1, days);
    assert.equal(diff, null, label + ": the oracle and the replay differ first in " + diff);
    assert.equal(A.sum(o.sim, o.obs), rec.session.end.sum, label + ": the end sum");
    assert.equal(o.obs._viol, 0, label + ": observer invariant I7");
    // the visibility rule equals the page's at every boundary (texts included)
    const view = { reports: (k) => r1.obs.reports(k), active: r1.obs.world.active, last: r1.obs.lastDay, nameStart: fmt.nameStart, address: fmt.address };
    for (const d of days) assert.deepEqual(X.visibleEvents(r1.sim.events, view, d).map((x) => [x.type, x.key, x.day, x.raw]), pageFog(r1.sim, r1.obs, d), `${label}: news on day ${d}`);
  }
  // every engine kind applied at least once; the cover-up's three branches and an import that found nobody
  for (const k of ["decision.public:applied", "decision.air:applied", "decision.border:applied", "decision.world.surveillance:applied", "decision.world.cordons:applied",
    "decision.world.travelPolicy:applied", "answer.req.close:applied", "inject.order:applied", "inject.posture:applied", "inject.import:applied", "inject.coverup:admitted",
    "inject.coverup:announced", "inject.coverup:neutral", "inject.import:notApplied:empty"])
    assert.ok(usedOk.has(k), "never reached: " + k);
  // an empty record (recorded decisions only) replays as the plain run
  const plan = planOf({ scenario: scen("sprinter", "076", 1), cell: { kind: "international" }, start: { rule: "chosen", day: 20 }, weeks: 3 });
  const S0 = drive(plan, () => 1);
  const r0 = X.replay(A, world, S0.rec), p0 = plain(plan.scenario).to(S0.rec.session.end.day);
  assert.equal(firstDiff(r0, p0, [20, 27, 34, 41]), null, "an empty record is the plain run");
  // a changed act names its turn; a changed end names the end
  const base = fixtureRecord("lurker", "356", 3, "country").rec;
  const moved = clone(base), j2 = moved.session.turns.findIndex((tn) => tn.acts.some((a) => a.kind === "import" && a.out.applied));
  const t2 = moved.session.turns[j2], t3 = moved.session.turns[j2 + 1];
  const act = t2.acts.splice(t2.acts.findIndex((a) => a.kind === "import" && a.out.applied), 1)[0];
  t3.acts.unshift(act);
  const dv = X.replay(A, world, moved).divergence;
  assert.ok(dv && dv.turn === t2.k, "moving an act names its turn: " + JSON.stringify(dv));
  const ended = clone(base); ended.session.end.sum = "00000000";
  assert.deepEqual(X.replay(A, world, ended).divergence, { turn: ended.session.turns[ended.session.turns.length - 1].k, seq: "end" });
  const daymoved = clone(base); daymoved.session.turns[2].day += 1;
  assert.deepEqual(X.replay(A, world, daymoved).divergence, { turn: daymoved.session.turns[2].k, seq: "day" });
  // Reopen (plan D5): rebuilds the boundary by exact replay, withdraws the decisions, renumbers on the next commit;
  // blocked once an act follows the commit
  {
    const b = X.begin(A, world, lurkerPlan(), {}), S = b.session;
    S.begin();
    for (const d of S.due()) S.issue(d.id);
    const before = X.replay(A, world, clone(S.rec));
    S.stage({ role: "health", kind: "public", reason: "r" });
    S.stage({ role: "border", kind: "air", value: "closed" });
    const c1 = S.commit();
    assert.ok(firstDiff(before, S, [98]) !== null, "the commit changed the run");
    assert.deepEqual(S.canReopen(), { ok: true, reasonKey: null });
    const ro = S.reopen();
    assert.ok(ro.ok);
    assert.equal(firstDiff(before, S, [98]), null, "Reopen restores the boundary exactly");
    assert.equal(S.phase(), "decide");
    assert.deepEqual(S.rec.session.withdrawn.map((w) => w.act.seq), c1.acts.map((a) => a.seq));
    assert.deepEqual(S.rec.session.staged.map((x) => x.kind), ["public", "air"]);
    const c2 = S.commit();
    assert.ok(c2.acts.every((a) => a.seq > Math.max(...c1.acts.map((x) => x.seq))), "fresh sequence numbers");
    S.issueLive({ kind: "news", text: "After the commit", audience: "all", announced: true });
    assert.deepEqual(S.canReopen(), { ok: false, reasonKey: "desk.reopenBlocked" });
    const dec2 = X.decode(X.encode(S.rec), { adapter: A, world });
    assert.ok(dec2.record, JSON.stringify(dec2.error));
    assert.equal(firstDiff(X.replay(A, world, dec2.record), S, [98]), null, "a record with withdrawn decisions replays exactly");
    // Resume during play returns to ready on that boundary, with the same state; playing again gives the same sum
    const { until } = S.play(1);
    const saved = X.encode(S.rec), sumAt = S.rec.session.turns[0].sum;
    S.stepTo(until);
    const rs = X.resume(A, world, X.decode(saved).record);
    assert.ok(rs.session, JSON.stringify(rs.divergence));
    assert.equal(rs.session.phase(), "ready");
    assert.equal(rs.session.sim.day, 98);
    assert.equal(rs.session.play(1).until, until);
    assert.equal(rs.session.rec.session.turns[0].sum, sumAt);
    rs.session.stepTo(until);
    assert.equal(A.sum(rs.session.sim, rs.session.obs), A.sum(S.sim, S.obs), "the resumed week replays identically");
    // a facilitator request lapses at the next commit; a share request is answered by rule at the next boundary
    S.arrive();
    const reqs = [...S.requests().values()];
    assert.equal(reqs.length, 0);
    S.stage({ role: "foreign", kind: "req.close", key: "682", value: "air" });
    S.stage({ role: "foreign", kind: "req.share", key: "586" });
    S.commit();
    assert.deepEqual(S.rec.session.queue.map((q) => q.seq), [...S.requests().values()].filter((r) => r.act.kind === "req.close").map((r) => r.act.seq));
    S.end("facilitator");
    assert.equal([...S.requests().values()].find((r) => r.act.kind === "req.close").state, "pending");
  }
  {
    const S = drive(lurkerPlan({ weeks: 3 }), (S, k) => { if (k === 1) S.stage({ role: "foreign", kind: "req.close", key: "682", value: "air" }); if (k === 2) assert.equal(S.rec.session.queue.length, 1); return 1; });
    const r = [...S.requests().values()][0];
    assert.equal(r.state, "lapsed");
    assert.deepEqual(S.rec.session.queue, []);
    assert.equal(X.decode(X.encode(S.rec), { adapter: A, world }).error, undefined);
  }
  // End now (R-X M1): a record ended by the facilitator at a boundary, before or after the week's commit, replays to its
  // end; its end sum and summary are checked; the replay has the end row and the end facts; Resume works before and
  // after the reveal
  for (const inDecide of [true, false]) {
    const S = endNowSession(inDecide), label = inDecide ? "End now in decide" : "End now in ready";
    const rec = S.rec, last = rec.session.turns[rec.session.turns.length - 1];
    assert.equal(rec.session.end.why, "facilitator");
    assert.equal(last.sum, undefined, label + ": the last turn is unplayed");
    assert.equal(rec.session.end.day, last.day);
    // saved before the reveal (the page saves at the end, then reveals): Resume, then the reveal
    const atEnd = reread(rec);
    const rs0 = X.resume(A, world, atEnd);
    assert.ok(rs0.session, label + ": " + JSON.stringify(rs0.divergence));
    assert.deepEqual(rs0.result.endFacts, S.endFacts, label + ": the end facts on Resume");
    const rv0 = rs0.session.reveal();
    const rvS = S.reveal();
    assert.deepEqual(rv0, rvS, label + ": the reveal after Resume");
    assert.equal(X.canonical(rs0.session.rec.session.summary, "summary"), X.canonical(rec.session.summary, "summary"));
    // the revealed record
    const back = reread(rec);
    const r1 = X.replay(A, world, back);
    assert.equal(r1.divergence, null, label + ": " + JSON.stringify(r1.divergence));
    assert.ok(r1.end && r1.endFacts, label + ": the replay has the end row and the end facts");
    assert.deepEqual(r1.endFacts, S.endFacts);
    assert.deepEqual(r1.end, S.endRow);
    assert.deepEqual(r1.turns, S.rows());
    assert.equal(firstDiff(r1, S, rec.session.turns.map((tn) => tn.day)), null, label + ": the live run and the replay differ");
    assert.equal(firstDiff(oracle(rec), r1, rec.session.turns.map((tn) => tn.day)), null, label + ": the oracle and the replay differ");
    assert.deepEqual(X.verify(A, world, back), { ok: true, divergence: null });
    const badSummary = clone(back); badSummary.session.summary.end.world.victims += 1;
    assert.deepEqual(X.replay(A, world, badSummary).divergence, { turn: last.k, seq: "summary" }, label + ": an altered summary");
    assert.equal(X.verify(A, world, badSummary).ok, false);
    const badHome = clone(back); badHome.session.summary.turns[0].home.act += 1;
    assert.equal(X.verify(A, world, badHome).ok, false, label + ": an altered week of the summary");
    const badEnd = clone(back); badEnd.session.end.sum = "00000000";
    assert.deepEqual(X.replay(A, world, badEnd).divergence, { turn: last.k, seq: "end" }, label + ": an altered end sum");
    assert.equal(X.verify(A, world, badEnd).ok, false);
    // the counterfactuals of a record ended this way have their end facts too
    const base = X.replay(A, world, back, { skip: X.SKIP_BASELINE });
    assert.ok(base.endFacts && base.end, label + ": the baseline's end facts");
    const dseq = rec.session.turns[0].acts.find((a) => a.kind === "air").seq;
    assert.ok(X.replay(A, world, back, { skip: X.skipOne(dseq) }).endFacts, label + ": leave-one-out's end facts");
    // Resume of the revealed record, and its reveal
    const rs = X.resume(A, world, reread(rec));
    assert.ok(rs.session, label + ": " + JSON.stringify(rs.divergence));
    assert.deepEqual(rs.session.reveal(), rvS, label + ": the reveal of a resumed revealed record");
    assert.equal(X.canonical(rs.session.rec), X.canonical(rec));
  }

  // Resume during play (R-X M2): the record comes back as it was before Play (no sum, one week), so a second reload
  // before Play stays on the boundary, an engine inject in "ready" and a reload replay, End now gives a record that
  // replays, and Reopen rebuilds the boundary
  {
    const b = X.begin(A, world, lurkerPlan({ weeks: 3 }), {}), S = b.session;
    S.begin();
    for (const d of S.due()) S.issue(d.id);
    const pre = X.replay(A, world, clone(S.rec));
    S.stage({ role: "health", kind: "public", reason: "r" });
    S.stage({ role: "border", kind: "air", value: "closed" });
    S.commit();
    const ready = X.canonical(S.rec);
    S.play(2);
    const atPlay = X.encode(S.rec);
    const resumeOf = (text) => { const d = X.decode(text, CTX); assert.ok(d.record, JSON.stringify(d.error)); const r = X.resume(A, world, d.record); assert.ok(r.session, JSON.stringify(r.divergence)); return r.session; };
    const R1 = resumeOf(atPlay);
    assert.equal(R1.phase(), "ready");
    assert.equal(R1.turn().sum, undefined);
    assert.equal(R1.turn().weeks, 1);
    assert.equal(X.canonical(R1.rec), ready, "the record is as it was before Play");
    assert.deepEqual(R1.rows(), [], "no row is kept for the unplayed week");
    // (a) a second reload before Play: still on the boundary day
    const R2 = resumeOf(X.encode(R1.rec));
    assert.equal(R2.sim.day, 98);
    assert.equal(R2.phase(), "ready");
    // (b) an engine inject in "ready", then a reload: the same state
    const imp = R2.issueLive({ kind: "import", key: "242", n: 5, audience: "all", announced: true });
    assert.ok(!imp.error && imp.out.applied === true, JSON.stringify(imp));
    const R3 = resumeOf(X.encode(R2.rec));
    assert.equal(firstDiff(R3, R2, [98]), null, "the reload after an inject in ready");
    // (c) End now after it: a record that replays, its end checked
    R3.end("facilitator");
    R3.reveal();
    assert.deepEqual(X.verify(A, world, reread(R3.rec)), { ok: true, divergence: null });
    // and Play after a resume plays the turn again, its sum retaken
    const R4 = resumeOf(atPlay), { until } = R4.play(2);
    assert.equal(until, 98 + 14);
    R4.stepTo(until);
    R4.arrive();
    assert.equal(R4.sim.day, 112);
    assert.equal(X.replay(A, world, reread(R4.rec)).divergence, null);
    // (d) Reopen after a resume during play rebuilds the boundary as before the commit
    const R5 = resumeOf(atPlay), ro = R5.reopen();
    assert.ok(ro.ok, JSON.stringify(ro));
    assert.equal(R5.phase(), "decide");
    assert.deepEqual(R5.rec.session.staged.map((x) => x.kind), ["public", "air"]);
    assert.equal(firstDiff(pre, R5, [98]), null, "Reopen restores the boundary exactly");
    // a Reopen whose replay diverges changes nothing (the record is not touched)
    {
      const T = readyInWeek2();
      const before = X.canonical(T.rec), sumBefore = A.sum(T.sim, T.obs);
      T.rec.session.turns[0].sum = "00000000";
      const tampered = X.canonical(T.rec);
      const r = T.reopen();
      assert.equal(r.ok, false);
      assert.deepEqual(r.divergence, { turn: 1, seq: "sum" });
      assert.equal(X.canonical(T.rec), tampered, "the record is unchanged");
      assert.equal(T.phase(), "ready");
      assert.equal(A.sum(T.sim, T.obs), sumBefore);
      assert.notEqual(before, tampered);
    }
  }

  // adapter.start's day-0 state equals the page's seedOpts region resolution
  for (const [pz, region] of [["356", undefined], ["356", 0], ["356", 3], ["356", 999], ["156", undefined], ["840", 2], ["076", undefined], ["242", undefined], ["566", 1]]) {
    const s = A.scenario(world, { pz, region, seed: 7, params: paramsOf("shambler") });
    const a = A.start(world, s);
    const b = ZSim.createSim(world, { ...s.params }, 7, { history: true });
    b.seedOutbreak(pz, 5, pageSeedOpts(pz, region));
    const ob = ZOfficial.observe(b);
    assert.equal(firstDiff(a, { sim: b, obs: ob }, [0]), null, `day 0 of ${pz} region ${region}`);
    assert.deepEqual([...a.sim.rFirstDay], [...b.rFirstDay]);
    assert.equal(ZSim.decode(s.code, world).region, pageSeedOpts(pz, region) ? pageSeedOpts(pz, region).region : ZSim.defaultRegion(world, pz));
  }
});

// ------------------------------------------------------------------ P10-5
test("P10-5. the gated sequence: going public and a cover-up admission apply only while denying; the row's DENYING bit and history.denying agree with the state; the first report is published that day; otherwise nothing is written; imports re-sample in order", () => {
  const s = scen("lurker", "356", 3), r = plain(s).to(98), i = idx(UAE);
  const p0 = plain(s).to(98);
  assert.equal(p0.sim.history.denying[98] >= 1, true, "the plain run has a denying country on day 98");
  assert.ok(r.sim._denying(i), "the United Arab Emirates is denying on day 98");
  const cell = { kind: "country", home: UAE };
  const out = A.apply(r.sim, r.obs, { t: "decision", kind: "public", key: UAE }, { cell });
  assert.deepEqual(out, { applied: true });
  const checkRow = (sim, obs, d) => {
    const n = world.n, H = sim.hist;
    let den = 0;
    for (let j = 0; j < n; j++) {
      const bit = (sim.state.flags[j] & 16) !== 0, want = sim.state.status[j] === 2 && sim.state.announceDay[j] < 0 && sim._annAt[j] >= 0;
      assert.equal(bit, want, "DENYING bit of " + world.countries[j].key);
      assert.equal((H.flags[d * n + j] & 16) !== 0, bit, "history row DENYING bit of " + world.countries[j].key);
      if (bit) den++;
    }
    assert.equal(sim.history.denying[d], den, "history.denying");
    assert.equal(obs._viol, 0, "observer invariant I7");
  };
  checkRow(r.sim, r.obs, 98);
  assert.equal(r.sim.history.denying[98], p0.sim.history.denying[98] - 1);
  assert.equal(r.obs.view(98).pub[i], 98, "the first report is published on the day");
  assert.equal(r.obs.view(98).status[i], ZOfficial.OSTATUS.OUTBREAK);
  assert.equal(r.sim.state.announceDay[i], 98);
  // not denying: nothing is written
  const state = (x) => JSON.stringify([A.sum(x.sim, x.obs), x.sim.events.length, x.obs.lastDay, [...x.sim.history.denying.slice(0, 99)], [...x.obs.view(98).pub]]);
  const before = state(r);
  assert.deepEqual(A.apply(r.sim, r.obs, { t: "decision", kind: "public", key: UAE }, { cell }), { applied: false, why: "announced" });
  const clean = cleanCountry(r.sim, []);
  assert.deepEqual(A.apply(r.sim, r.obs, { t: "inject", kind: "coverup", key: clean }, { cell }), { applied: false, branch: "neutral" });
  assert.deepEqual(A.apply(r.sim, r.obs, { t: "inject", kind: "coverup", key: UAE }, { cell }), { applied: false, branch: "announced" });
  assert.deepEqual(A.apply(r.sim, r.obs, { t: "decision", kind: "public", key: clean }, { cell: { kind: "country", home: clean } }), { applied: false, why: "noCases" });
  assert.equal(state(r), before, "a refused gate writes nothing");
  // a cover-up admission on another run: Sprinter from Brazil, seed 1, day 44 (several countries denying)
  const r2 = plain(scen("sprinter", "076", 1)).to(44), den = A.denying(r2.sim);
  assert.ok(den.length >= 2);
  const j = idx(den[1]);
  assert.deepEqual(A.apply(r2.sim, r2.obs, { t: "inject", kind: "coverup", key: den[1] }, { cell: { kind: "international" } }), { applied: true, branch: "admitted" });
  checkRow(r2.sim, r2.obs, 44);
  assert.equal(r2.obs.view(44).pub[j], 44);
  const ev = r2.sim.events[r2.sim.events.length - 1];
  assert.equal(ev.type, "detected");
  assert.ok(ev.data.leak);
  // imports re-sample, each in sequence order
  const log = [], obs = r2.obs, sim = r2.sim, so = sim.seedOutbreak, sa = obs.sample;
  sim.seedOutbreak = function (...a) { log.push("seed:" + a[0]); return so.apply(this, a); };
  obs.sample = function () { log.push("sample:" + sim.day); return sa.apply(this); };
  try {
    const t1 = cleanCountry(sim, []), t2 = cleanCountry(sim, [t1]);
    assert.deepEqual(A.apply(sim, obs, { t: "inject", kind: "import", key: t1, n: 3 }, {}), { applied: true });
    assert.deepEqual(A.apply(sim, obs, { t: "inject", kind: "import", key: t2, n: 4 }, {}), { applied: true });
    assert.deepEqual(log, ["seed:" + t1, "sample:44", "seed:" + t2, "sample:44"]);
    assert.equal(obs.view(44).status[idx(t1)], ZOfficial.OSTATUS.NONE, "an import is not announced");
  } finally { delete sim.seedOutbreak; delete obs.sample; }
  checkRow(sim, obs, 44);
});

// ------------------------------------------------------------------ P10-6
test("P10-6. briefs hold no truth: brief() gets only adapter.pub's object and every number it shows is in it; adapter.pub and brief() pass with the truth arrays replaced by throwing proxies", () => {
  const S = lurkerSession();
  const run = X.replay(A, world, S.rec, { toTurn: 2 });
  const sim = run.sim, obs = run.obs, cell = S.rec.plan.cell, day = sim.day, hi = idx(UAE);
  const thrower = (what) => new Proxy({}, { get(t, k) { if (k === Symbol.toPrimitive || k === "then") return undefined; throw new Error("truth read: " + what + "." + String(k)); } });
  const saved = {};
  for (const k of ["state", "history", "hist", "_annAt", "rFirstDay", "behaviour", "flights", "_nS", "_nZ"]) { saved[k] = sim[k]; sim[k] = thrower(k); }
  for (const k of ["_knAct", "_knAsOf", "_knPub"]) {
    saved[k] = sim[k];
    const arr = saved[k];
    sim[k] = new Proxy(arr, { get(t, p) { if (typeof p === "string" && /^\d+$/.test(p) && +p !== hi) throw new Error(`${k}[${p}] is not the home's`); const v = Reflect.get(t, p); return typeof v === "function" ? v.bind(t) : v; } });
  }
  let pubs = [];
  try {
    const items = S.rec.session.turns[1].acts.map((a) => X.actText(a, { plan: S.rec.plan, fmt })).filter(Boolean);
    for (const role of X.ROLES.country) {
      const pub = A.pub(sim, obs, day, { cell, since: day - CAD, fmt });
      pubs.push(pub);
      const b = X.brief(pub, { role, items, fmt });
      // every number shown outside the role's addressed items is a number of the pub object
      const nums = new Set();
      const walk = (v) => { if (typeof v === "number") nums.add(Math.round(v)); else if (v && typeof v === "object") for (const k of Object.keys(v)) walk(v[k]); };
      walk(pub);
      for (const sec of b.sections) {
        if (sec.id === "items") continue;
        const texts = [sec.heading, sec.note].concat((sec.rows || []).flatMap((r) => [r.label, r.value, r.note]), (sec.items || []).map((x) => x.text)).filter(Boolean);
        for (const tx of texts) for (const m of String(tx).matchAll(/\d[\d,]*/g)) assert.ok(nums.has(+m[0].replace(/,/g, "")), `${role}/${sec.id}: ${m[0]} is not in the public facts`);
      }
      // every figure is a row's value (the desk shows it at 20 px, plan section 3.16), never inside a label or a sentence: the
      // changes since the last boundary, and the ministry's own count with its as-of day as the note (R-P, fix round 1)
      for (const sec of b.sections) for (const r of sec.rows || []) assert.ok(!/\d/.test(String(r.label).replace(/\bday \d+/g, "")), `${role}/${sec.id}: a figure in the label "${r.label}"`);
      const chg = b.sections.flatMap((x) => x.rows || []).filter((r) => r.label === X.t("bf.change", { day: pub.since }));
      assert.deepEqual(chg.map((r) => r.value), [pub.change.home, pub.change.world].map((c) => (c.cases > 0 ? "+" : "") + fmt.count(c.cases)), `${role}: the changes`);
      // each change names its measure and sits right under the reported cases it counts (R-P, fix round 2)
      assert.match(chg[0].label, /reported cases/i);
      for (const [id, key] of [["home", "bf.cases"], ["world", "bf.worldCases"]]) {
        const rows = b.sections.find((x) => x.id === id).rows, j = rows.findIndex((r) => r.label === X.t(key));
        assert.ok(j >= 0 && rows[j + 1] && rows[j + 1].label === chg[0].label, `${role}/${id}: the change follows "${X.t(key)}"`);
      }
      if (role === "health") {
        const own = b.sections.find((x) => x.id === "own");
        assert.ok(own && own.notPublic && pub.own.act > 0);
        assert.deepEqual(own.rows.map((r) => [r.value, r.note]), [[fmt.count(pub.own.act), X.t("bf.ownAsOf", { day: pub.own.asOf, pub: pub.own.pub })]]);
      }
      if (role === "border") assert.ok(b.sections.some((x) => x.id === "partners"));
    }
  } finally { for (const k of Object.keys(saved)) sim[k] = saved[k]; }
  // the news list equals the page's fog rule (src/app.js:656-724), mirrored here independently from the engine's
  // announceDay as the page reads it, with the exercise's rule that `outbreak` is never visible; with the origin hidden
  // (view.batch) also its rule that a country's first report releases no region dispatch
  for (const day2 of [98, 105]) for (const batch of [false, true]) {
    const view = { reports: (k) => obs.reports(k), active: obs.world.active, last: obs.lastDay, nameStart: fmt.nameStart, address: fmt.address, batch };
    const mine = X.visibleEvents(sim.events, view, day2).map((x) => [x.type, x.key, x.day, x.raw]);
    assert.deepEqual(mine, pageFog(sim, obs, day2, null, batch), `visibleEvents differs from the page's rule on day ${day2} (batch ${batch})`);
  }
  // D23: in patient zero's country (India) every region its reports show reached is either one its first report brought
  // in (no dispatch, alike) or one with exactly one "first cases reported" dispatch; the seeded region is of the first kind
  {
    const view = { reports: (k) => obs.reports(k), active: obs.world.active, last: obs.lastDay, nameStart: fmt.nameStart, address: fmt.address, batch: true };
    const IN = "356", i = idx(IN), r = obs.reports(IN), a = r.asOf[r.asOf.length - 1], c = r.asOf[0], r0 = world.rFirst[i], r1 = world.rFirst[i + 1];
    const said = X.visibleEvents(sim.events, view, day).filter((x) => x.key === IN && x.type === "regionReached").map((x) => +x.e.data.region);
    let first = 0, later = 0;
    for (let g = r0; g < r1; g++) {
      const fd = sim.rFirstDay[g], n = said.filter((x) => x === g).length;
      if (!(fd >= 0 && fd <= a)) { assert.equal(n, 0, "an unreached region has no dispatch"); continue; }
      if (fd <= c) { first++; assert.equal(n, 0, `${fmt.address(g)} came in with the first report and has a dispatch`); } else { later++; assert.equal(n, 1, `${fmt.address(g)} has ${n} dispatches`); }
    }
    assert.ok(first >= 2 && sim.rFirstDay[r0 + A.scenario(world, { pz: IN, seed: 3, params: paramsOf("lurker") }).region] === 0, `the first report's batch: ${first}, later ${later}`);
  }
  // texts included (plan section 3.15): a detection a zombie flight caused takes in that day's flight into the same country, as
  // the page folds them in fog ("… as zombies walk off a flight from São Paulo (GRU)"; Sprinter from Brazil, seed 1)
  {
    const r = plain(scen("sprinter", "076", 1)).to(30), texts = pageFogTexts(r.sim);
    const news = A.pub(r.sim, r.obs, null, { cell: { kind: "international" }, since: -1, fmt }).news.map((x) => [x.type, x.key, x.day, x.text]);
    assert.deepEqual(news, pageFog(r.sim, r.obs, r.sim.day, texts, true), "the brief's news texts differ from the page's");
    const merged = news.filter((x) => / confirms its first cases as zombies walk off a flight from .+ \([A-Z]{3}\)$/.test(x[3])).length;
    assert.ok(merged >= 3, "flight-caused detections name the flight: " + merged);
  }
  const pub = pubs[0];
  assert.equal(pub.own.act, Math.round(sim._knAct[hi]));
  assert.equal(pub.own.asOf, sim._knAsOf[hi]);
  assert.ok(!pub.news.some((e) => e.type === "outbreak"), "no outbreak dispatch");
  assert.ok(pub.news.every((e) => e.day > day - CAD && e.day <= day));
  // adapter.pub reads only the observer, the events, day, world and the home's own count
  const reads = new Set();
  const p = new Proxy(sim, { get(t, k) { reads.add(String(k)); const v = Reflect.get(t, k); return typeof v === "function" ? v.bind(t) : v; } });
  A.pub(p, obs, day, { cell, fmt });
  assert.deepEqual([...reads].filter((k) => !["events", "day", "world", "_knAct", "_knAsOf", "_knPub"].includes(k)), []);
});

// The page's fogEvents (src/app.js:656-706) restated for a sim and observer, plus `outbreak` hidden, and with batch (the
// origin hidden) no region dispatch on a country's first publication day: [type, key, day, text].
function pageFog(sim, obs, upto, textOf, batch) {
  const NEVER = new Set(["arrival", "fizzled", "coverup", "hideout", "milestone", "hiding", "crossover", "outbreak"]);
  const IFANN = new Set(["fallen", "cleared", "reinfected", "reemerged", "fear", "learned"]), REG = new Set(["regionReached", "regionFallen", "lastRegion"]);
  const announcedBy = (i, d) => i >= 0 && sim.state.announceDay[i] >= 0 && sim.state.announceDay[i] <= d;
  const release = (i, d) => { const r = obs.reports(world.countries[i].key); for (let k = 0; k < r.pub.length; k++) if (r.asOf[k] >= d) return r.pub[k]; return -1; };
  const all = [];
  sim.events.forEach((e, k) => {
    if (NEVER.has(e.type)) return;
    const i = e.key ? world.indexOf(e.key) : -1;
    if (REG.has(e.type)) {
      const p = i >= 0 ? release(i, e.day) : -1;
      if (p < 0 || (batch && p === obs.reports(e.key).pub[0])) return;
      all.push({ v: [e.type, e.key, p, e.type === "regionReached" ? `${fmt.address(+e.data.region)}: first cases reported` : e.text], day: p, ord: 1e9 + k });
      return;
    }
    if (IFANN.has(e.type) && !announcedBy(i, e.day)) return;
    all.push({ v: [e.type, e.key || null, e.day, textOf ? textOf(e) : e.text], day: e.day, ord: k });
  });
  const M = [[1e3, "1 thousand"], [1e6, "1 million"], [1e8, "100 million"], [1e9, "1 billion"]];
  let m = 0;
  for (let d = 0; d <= obs.lastDay && m < M.length; d++) while (m < M.length && obs.world.active[d] >= M[m][0]) { const [, label] = M[m++]; all.push({ v: ["officialMilestone", null, d, `Reported zombie count passes ${label}`], day: d, ord: 2e9 + m }); }
  all.sort((a, b) => (a.day - b.day) || (a.ord - b.ord));
  return all.filter((x) => x.day <= upto).map((x) => x.v);
}

// ------------------------------------------------------------------ P10-7
// The engine contract, quoted once (plan section 3.2; amended by package 11, docs/package-11-plan.md section 6.7: item 1 gains
// ZSim.PATHOGEN with its PARAM_META, encode, decode and VERSION, item 4 pathogenView and pathogenSeries): the members the
// adapter may touch.
const CONTRACT = {
  ZSim: ["createSim", "encode", "VERSION", "PARAM_META", "PATHOGEN"],
  PATHOGEN: ["PARAM_META", "encode", "decode", "VERSION"],
  ZOfficial: ["observe", "CONSTANTS", "VERSION"],
  sim: ["step", "clone", "setOverride", "setParams", "seedOutbreak", "_denying", "_announce", "_writeRow", "_knAct", "_knAsOf", "_knPub", "state", "history", "hist",
    "dayView", "day", "outcome", "events", "world", "params", "overrides", "_annAt", "pathogenView", "pathogenSeries"],
  obs: ["sample", "view", "reports", "world", "lastDay", "reveal", "clone"]
};
test("P10-7. the engine contract: every adapter entry point, run on proxies of the engine, touches only the listed members, reads _annAt only in truth, writes no property and no engine array, and calls the gated sequence in its exact order", () => {
  const log = [];
  let entry = "construct";
  const raw = new WeakMap();
  const unwrap = (x) => (x && typeof x === "object" && raw.has(x) ? raw.get(x) : x);
  const ro = (obj, path) => {
    if (obj === null || typeof obj !== "object") return obj;
    const p = new Proxy(obj, {
      get(t, k) { const v = Reflect.get(t, k); if (typeof v === "function") return v.bind(t); return v && typeof v === "object" ? ro(v, path + "." + String(k)) : v; },
      set(t, k) { throw new Error(`the adapter wrote ${path}.${String(k)}`); },
      defineProperty(t, k) { throw new Error(`the adapter defined ${path}.${String(k)}`); },
      deleteProperty(t, k) { throw new Error(`the adapter deleted ${path}.${String(k)}`); }
    });
    raw.set(p, obj);
    return p;
  };
  const engine = (target, who, roKeys) => {
    const p = new Proxy(target, {
      get(t, k) {
        if (typeof k === "symbol") return Reflect.get(t, k);
        log.push({ who, k, entry });
        const v = Reflect.get(t, k);
        if (typeof v === "function") return (...args) => { log.push({ who, k, entry, call: true }); return v.apply(t, args.map(unwrap)); };
        return roKeys.has(k) ? ro(v, who + "." + k) : v;
      },
      set(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter set ${who}.${String(k)}`); },
      defineProperty(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter defined ${who}.${String(k)}`); },
      deleteProperty(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter deleted ${who}.${String(k)}`); }
    });
    raw.set(p, target);
    return p;
  };
  const SIM_RO = new Set(["state", "history", "hist", "events", "overrides"]), OBS_RO = new Set(["world"]);
  const pZSim = new Proxy(ZSim, { get(t, k) { log.push({ who: "ZSim", k, entry }); const v = t[k]; if (k === "createSim") return (...a) => engine(v(...a.map(unwrap)), "sim", SIM_RO); return typeof v === "function" ? (...a) => v(...a.map(unwrap)) : v; } });
  const pZOff = new Proxy(ZOfficial, { get(t, k) { log.push({ who: "ZOfficial", k, entry }); const v = t[k]; if (k === "observe") return (s) => engine(v(unwrap(s)), "obs", OBS_RO); return v; } });
  const B = X.adapter(pZSim, pZOff);
  const run = (name, f) => { entry = name; try { return f(); } finally { entry = "-"; } };
  // the codes the adapter keeps are the engine's
  assert.deepEqual({ ...B.codes.OSTATUS }, { ...ZOfficial.OSTATUS });
  assert.deepEqual({ ...B.codes.STATUS }, { ...ZSim.STATUS });
  assert.equal(B.codes.DENYING, ZSim.FLAG.DENYING);
  // Sprinter from Brazil, seed 1, to day 44: several countries denying (one is the home)
  const s = run("scenario", () => B.scenario(world, { pz: "076", seed: 1, params: paramsOf("sprinter") }));
  const r = run("start", () => B.start(world, s));
  run("step", () => { while (r.sim.day < 44) B.step(r.sim, r.obs); });
  const den = run("denying", () => B.denying(r.sim));
  const home = den[0], cell = { kind: "country", home }, ctx = { cell };
  const gatedCalls = (name) => log.filter((x) => x.entry === name && x.call && ["_denying", "_announce", "_writeRow", "sample"].includes(x.k)).map((x) => x.k);
  run("apply:public", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "decision", kind: "public", key: home }, ctx), { applied: true }));
  assert.deepEqual(gatedCalls("apply:public"), ["_denying", "_announce", "_writeRow", "sample"]);
  run("apply:coverup", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "inject", kind: "coverup", key: den[1] }, ctx), { applied: true, branch: "admitted" }));
  assert.deepEqual(gatedCalls("apply:coverup"), ["_denying", "_announce", "_writeRow", "sample"]);
  run("apply:public2", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "decision", kind: "public", key: home }, ctx), { applied: false, why: "announced" }));
  assert.deepEqual(gatedCalls("apply:public2"), ["_denying"]);
  const other = cleanCountry(raw.get(r.sim), [home]), partner = B.partners(world, home)[0].key;
  const acts = [
    { t: "decision", kind: "air", key: home, value: "closed" }, { t: "decision", kind: "border", key: home, value: "open" },
    { t: "decision", kind: "world.surveillance", value: 2 }, { t: "decision", kind: "world.cordons", value: 1 }, { t: "decision", kind: "world.travelPolicy", value: 2 },
    { t: "decision", kind: "none" }, { t: "decision", kind: "req.share", key: partner },
    { t: "answer", kind: "agree", key: partner, value: "air" }, { t: "answer", kind: "decline", key: partner }, { t: "rule", kind: "share", key: den[1] },
    { t: "inject", kind: "news", text: "x" }, { t: "inject", kind: "leak", key: den[1] }, { t: "inject", kind: "leak", key: other }, { t: "inject", kind: "silence", key: other },
    { t: "inject", kind: "silence", key: den[1] }, { t: "inject", kind: "order", key: partner, value: "border:closed" }, { t: "inject", kind: "posture", value: "military:1.5" },
    { t: "inject", kind: "import", key: other, n: 3 }, { t: "inject", kind: "coverup", key: other }];
  for (const a of acts) run("apply:" + a.t + "." + a.kind, () => B.apply(r.sim, r.obs, a, ctx));
  run("now", () => B.now(r.sim));
  run("official", () => B.official(r.sim, r.obs, home));
  run("gate", () => B.gate(r.sim, r.obs, cell));
  run("pub", () => B.pub(r.sim, r.obs, 44, { cell, fmt }));
  run("truth", () => { B.truth(r.sim, r.obs, home); B.truth(r.sim, r.obs, other, 30); });
  run("check", () => { for (const k of ["coverup", "import", "order", "posture", "news"]) B.check(r.sim, r.obs, { kind: k, key: other, value: "air:closed" }, ctx); });
  run("snap", () => B.snap(r.sim, r.obs, cell));
  run("endFacts", () => B.endFacts(r.sim, r.obs, cell));
  run("facts", () => B.facts(r.sim, r.obs, home));
  run("sum", () => B.sum(r.sim, r.obs));
  run("reveal", () => B.reveal(r.sim, r.obs));
  run("clone", () => B.clone(r.sim, r.obs));
  run("partners", () => B.partners(world, home));
  run("supports", () => B.supports("public", ctx));
  run("levers", () => { for (const role of X.ROLES.international) B.levers("international", role); });
  run("worldId", () => B.worldId(world));
  run("keysOk", () => assert.equal(B.keysOk(world, { plan: planOf({ scenario: s, cell, start: { rule: "chosen", day: 44 }, weeks: 2 }) }), null));
  run("countryOk", () => { assert.equal(B.countryOk(world, home), true); assert.equal(B.countryOk(world, "010"), false); });
  // every access is a listed member; _annAt only inside truth; no property set
  const bad = log.filter((x) => !CONTRACT[x.who].includes(x.k));
  assert.deepEqual(bad.map((x) => `${x.entry}: ${x.who}.${x.k}`), [], "members outside the contract");
  assert.deepEqual(log.filter((x) => x.k === "_annAt" && x.entry !== "truth").map((x) => x.entry), [], "_annAt read outside truth");
  assert.deepEqual(log.filter((x) => x.set), [], "properties set by the adapter");
  // every listed entry point ran
  for (const e of ["start", "step", "pub", "truth", "sum", "partners", "supports", "apply:public", "apply:inject.import"]) assert.ok(log.some((x) => x.entry === e) || ["partners", "supports"].includes(e), e);
  // a direct write into an engine array through the adapter's view of it fails
  entry = "write";
  assert.throws(() => { const st = r.sim.state; st.S[0] = 1; }, /wrote/);
  assert.throws(() => { r.obs.world.cases[0] = 1; }, /wrote/);
});

// The page's texts of fog dispatches (src/app.js evText with fogActive): restated from the engine's events, independently
// of visibleEvents. A detection a flight caused (not a leak) hosts the last zombie flight of its day into its country
// whose zombies were not all held (zfIndex, arrivals unseen in fog), and names where it came from (flightFrom); other
// detections lose their lag and denial (fogDetectedText). Returns e → text, for pageFog.
function pageFogTexts(sim) {
  const host = new Map();
  let day = -1, by = null;
  for (const e of sim.events) {
    if (e.day !== day) { day = e.day; by = new Map(); }
    if (!e.key) continue;
    const held = !!(e.data && (+e.data.zombies || 0) - (+e.data.contained || 0) < 0.5);
    const slot = e.type === "zombieFlight" && !held ? "zf" : e.type === "detected" && e.data && e.data.flight && !e.data.leak ? "det" : "";
    if (!slot) continue;
    if (!by.has(e.key)) by.set(e.key, {});
    const g = by.get(e.key);
    g[slot] = e;
    if (g.zf && g.det) host.set(g.det, g.zf);
  }
  const from = (zf) => {
    const d = zf.data || {}, a = d.fromAirport >= 0 ? world.airports[d.fromAirport] : null;
    return a ? `${a.city || a.name}${a.iata ? ` (${a.iata})` : ""}` : d.from && idx(d.from) >= 0 ? fmt.name(d.from) : "abroad";
  };
  return (e) => {
    if (host.has(e)) return `${fmt.nameStart(e.key)} confirms its first cases as zombies walk off a flight from ${from(host.get(e))}`;
    if (e.type !== "detected" || !e.key) return e.text;
    const d = e.data || {};
    return d.leak || d.imported ? e.text : `${fmt.nameStart(e.key)} confirms its first cases${d.flight ? " as zombies walk off a plane" : ""}`;
  };
}

// ------------------------------------------------------------------ P10-8
const fmtNoFold = fmt;
test("P10-8. the after-action report is byte-identical live and from the replayed record (fixed sections; and with one of each on-demand section); the baseline lists a changed cover-up; comparison, leave-one-out, standing policy, end sum and summary checks; HTML escapes; neutral prompts", () => {
  // Revenant from Nigeria, seed 2, International cell: surveillance ×0.25 in week 1; in week 5 China is denying in
  // this run, while in the baseline (none of the decisions) it announced on day 48
  const hostile = "<img src=x onerror=alert(1)></script>";
  const plan = planOf({ title: "Exercise " + hostile, objectives: "Objectives " + hostile, scenario: scen("revenant", "566", 2), cell: { kind: "international" },
    start: { rule: "auto", day: 27 }, weeks: 6 });
  let coverSeq = null;
  const S = drive(plan, (S, k) => {
    if (k === 1) { S.stage({ role: "emergencies", kind: "world.surveillance", value: 0.25, reason: "Reason " + hostile }); S.stage({ role: "relations", kind: "req.share", key: "156" }); }
    if (k === 2) S.stage({ role: "emergencies", kind: "int.emergency", text: "Declared", chips: ["precaution", "legal"], conf: "high" });
    if (k === 5) { const a = S.issueLive({ kind: "coverup", key: "156", audience: "all", announced: true }); coverSeq = a.seq; assert.equal(a.out.branch, "admitted"); }
    if (k === 3) S.issueLive({ kind: "news", text: "News " + hostile, audience: "emergencies", announced: true, truth: "unknown" });
    return 1;
  });
  const rec = S.rec, text = X.encode(rec), dec = X.decode(text, { adapter: A, world });
  assert.ok(dec.record, JSON.stringify(dec.error));
  const rp = X.replay(A, world, dec.record);
  assert.equal(rp.divergence, null);
  const baseLive = X.replay(A, world, rec, { skip: X.SKIP_BASELINE }), baseRp = X.replay(A, world, dec.record, { skip: X.SKIP_BASELINE });
  const changed = baseRp.changed.find((c) => c.seq === coverSeq);
  assert.ok(changed, "the cover-up changes in the baseline");
  assert.equal(changed.was.branch, "admitted");
  assert.equal(changed.now.branch, "announced");
  // fixed sections only
  const live = X.aar({ adapter: A, record: rec, exercise: S.result(), baseline: baseLive });
  const fromRec = X.aar({ adapter: A, record: dec.record, exercise: rp, baseline: baseRp });
  const tl = X.aarText(live, fmtNoFold), tr = X.aarText(fromRec, fmtNoFold);
  assert.equal(tl, tr);
  assert.equal(X.aarHTML(live, fmt), X.aarHTML(fromRec, fmt));
  assert.equal(X.aarHTML(live, fmt, { standalone: true }), X.aarHTML(fromRec, fmt, { standalone: true }));
  assert.ok(!/\{[A-Za-z][A-Za-z0-9]*\}/.test(tl), "an unfilled placeholder");
  assert.equal(tl.split("\n\n")[1], X.USE, "the statement is the text's second paragraph");
  assert.ok(tl.trimEnd().endsWith(X.USE), "and the footer's last line");
  const inj = live.injects.find((x) => x.seq === coverSeq);
  assert.equal(inj.out.branch, "admitted", "the inject section keeps the run's outcome");
  assert.ok(tl.includes("In the baseline, the inject of week 5"), "the baseline lists the changed outcome");
  // one of each on-demand section, each computed once on each side
  const dseq = rec.session.turns[0].acts.find((a) => a.kind === "world.surveillance").seq;
  const looL = X.replay(A, world, rec, { skip: X.skipOne(dseq) }), looR = X.replay(A, world, dec.record, { skip: X.skipOne(dseq) });
  const plan2 = planOf({ title: "Cell B", scenario: plan.scenario, cell: plan.cell, start: plan.start, weeks: 6 });
  const S2 = drive(plan2, (S, k) => { if (k === 1) S.stage({ role: "travel", kind: "world.travelPolicy", value: 0 }); if (k === 2) S.issueLive({ kind: "news", text: "Other", audience: "all", announced: true }); return 1; });
  const cmp = X.compare([rec, S2.rec], { verified: [true, X.verify(A, world, S2.rec).ok] });
  const cmpR = X.compare([dec.record, X.decode(X.encode(S2.rec)).record], { verified: [true, true] });
  const nextL = X.continuation(A, S.result()), nextR = X.continuation(A, rp);
  const toEnd = (r) => { while (!r.sim.outcome) A.step(r.sim, r.obs); return r; };
  toEnd(nextL); toEnd(nextR);
  const full = (ex, base, loo, compare, next, record) => X.aar({ adapter: A, record, exercise: ex, baseline: base, loo: [{ seq: dseq, result: loo }], compare, next });
  const fl = full(S.result(), baseLive, looL, cmp, nextL, rec), fr = full(rp, baseRp, looR, cmpR, nextR, dec.record);
  assert.equal(X.aarText(fl, fmt), X.aarText(fr, fmt));
  assert.equal(X.aarHTML(fl, fmt), X.aarHTML(fr, fmt));
  const ft = X.aarText(fl, fmt);
  const lw = fl.decisions.find((d) => d.seq === dseq).loo;
  assert.equal(lw.v, looL.endFacts.world.victims);
  assert.equal(lw.w, S.endFacts.world.victims);
  // (package 14, ER-12: one replay's figures, worded as such)
  assert.ok(ft.includes(`In one replay without this order, the world had ${lw.v} victims by day ${lw.day}, against ${lw.w} in this run. One replay differs by luck as well as by the order, so this alone does not show what the order did.`));
  assert.ok(ft.includes("The simulation's own story, not a forecast."));
  assert.ok(fl.compare.cells[1].notLike, "differing live injects are flagged");
  // standing policy: a Country cell's airport order against the baseline's airDay
  const SL = lurkerSession();
  const bl = X.replay(A, world, SL.rec, { skip: X.SKIP_BASELINE });
  const rl = X.aar({ adapter: A, record: SL.rec, exercise: SL.result(), baseline: bl }), tx = X.aarText(rl, fmt);
  const airDay = bl.sim.state.airDay[idx(UAE)];
  assert.ok(tx.includes(airDay >= 0 ? `Standing policy closed your airports on day ${airDay}.` : "Standing policy never did this in this run."));
  // the day each engine decision took effect (fix round 5): going public announces on the boundary day itself (the
  // gated sequence's same-day row), an order or a world posture from the next day
  {
    const ann = SL.result().sim.state.announceDay[idx(UAE)], lines = tx.split("\n");
    const from = (head) => { const i = lines.findIndex((l) => l.startsWith(head)); const j = lines.findIndex((l, n) => n > i && l.startsWith("It applied from day ")); return i < 0 || j < 0 ? null : lines[j]; };
    assert.equal(ann, 98, "the United Arab Emirates announce on the boundary day");
    assert.equal(from("Week 1, Health ministry: Go public now"), `It applied from day ${ann}.`);
    assert.equal(from("Week 1, Border and aviation authority: Home airports"), "It applied from day 99.");
  }
  // "never", never "day never" (R-P round 2): the United Arab Emirates from day 42 for two weeks is reached on day 43 in
  // the baseline, never in this run (its airports closed), and reports in neither; a closure after the infection arrived
  // that the figures never showed has its own prompt
  {
    const pN = planOf({ scenario: scen("lurker", "356", 3), cell: { kind: "country", home: UAE }, start: { rule: "chosen", day: 42 }, weeks: 2 });
    const SN = drive(pN, (S, k) => { if (k === 1) S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" }); return 1; });
    const rN = X.aar({ adapter: A, record: SN.rec, exercise: SN.result(), baseline: X.replay(A, world, SN.rec, { skip: X.SKIP_BASELINE }) }), h = rN.baseline.home;
    assert.deepEqual([h.first[0] >= 0, h.first[1], h.report[0], h.report[1]], [true, -1, -1, -1], JSON.stringify(h));
    const tN = X.aarText(rN, fmt);
    assert.ok(tN.includes(`First true infection in ${fmt.name(UAE)}: day ${h.first[0]} in the baseline, never in this exercise.`), "the baseline's first infection");
    assert.ok(tN.includes(`First official report from ${fmt.name(UAE)}: never in the baseline, never in this exercise.`), "the baseline's first report");
    const fake = { ...rN, baseline: { ...rN.baseline, home: { ...h, first: [h.first[0], 40], report: [-1, -1] } } };
    fake.prompts = X.prompts(fake);
    const tF = X.aarText(fake, fmt);
    assert.ok(tF.includes("Your airports closed on day 43; the infection had arrived on day 40, and your figures never showed it."), "the unseen closure's prompt");
    for (const x of [tN, X.aarHTML(rN, fmt), tF, tl, ft, tx]) assert.ok(!/\bday (never|-1)\b/.test(x), "a day that never came is \"never\"");
  }
  // comparison refusals: another plan, another version, no summary
  const other = clone(S2.rec); other.plan.weeks = 5;
  const ver = clone(S2.rec); ver.engine.sim = "4";
  const open = clone(S2.rec); delete open.session.summary;
  const c2 = X.compare([rec, other, ver, open]);
  assert.deepEqual(c2.cells.slice(1).map((c) => c.reasonKey), ["aar.cmp.otherPlan", "refuse.engine", "aar.cmp.notEnded"]);
  assert.deepEqual(X.compare([open]).error, { key: "aar.cmp.notEnded" });
  // the end sum and the summary are checked on replay
  const badSum = clone(rec); badSum.session.summary.end.world.victims += 1;
  assert.equal(X.replay(A, world, badSum).divergence.seq, "summary");
  assert.equal(X.verify(A, world, badSum).ok, false);
  const badEnd = clone(rec); badEnd.session.end.sum = "00000000";
  assert.equal(X.replay(A, world, badEnd).divergence.seq, "end");
  // End now (R-X M1): the report built live and from the replayed record are byte-identical, end row and baseline
  // included, before or after the week's commit
  for (const inDecide of [true, false]) {
    const E = endNowSession(inDecide);
    E.reveal();
    const back = reread(E.rec), rpE = X.replay(A, world, back);
    assert.equal(rpE.divergence, null);
    const bl = X.replay(A, world, E.rec, { skip: X.SKIP_BASELINE }), br = X.replay(A, world, back, { skip: X.SKIP_BASELINE });
    const lv = X.aar({ adapter: A, record: E.rec, exercise: E.result(), baseline: bl });
    const fr = X.aar({ adapter: A, record: back, exercise: rpE, baseline: br });
    assert.equal(X.aarText(lv, fmt), X.aarText(fr, fmt));
    assert.equal(X.aarHTML(lv, fmt), X.aarHTML(fr, fmt));
    assert.ok(fr.endRow.row && fr.baseline && fr.baseline.home, "the end row and the baseline from the replay");
    assert.equal(fr.header.why, "facilitator");
    const air = E.rec.session.turns[0].acts.find((a) => a.kind === "air").seq;
    const looL = X.replay(A, world, E.rec, { skip: X.skipOne(air) }), looR = X.replay(A, world, back, { skip: X.skipOne(air) });
    const fl = X.aar({ adapter: A, record: E.rec, exercise: E.result(), baseline: bl, loo: [{ seq: air, result: looL }] });
    const frl = X.aar({ adapter: A, record: back, exercise: rpE, baseline: br, loo: [{ seq: air, result: looR }] });
    assert.equal(X.aarText(fl, fmt), X.aarText(frl, fmt));
    assert.ok(frl.decisions.find((d) => d.seq === air).loo, "leave-one-out from the replay");
  }
  // An exercise that ends on its outcome inside a turn of 4 weeks (R-X): the baseline and each leave-one-out stop on or
  // before the end day E and are labelled E. Sprinter from Brazil, seed 3, an International cell from day 40: the run's
  // outcome falls on day 102, inside the turn of day 96; without the surveillance order the run would go on to day 106.
  {
    const plan4 = planOf({ scenario: scen("sprinter", "076", 3), cell: { kind: "international" }, start: { rule: "chosen", day: 40 }, weeks: 20 });
    const S4 = drive(plan4, (S, k) => {
      if (k === 1) { S.stage({ role: "travel", kind: "world.travelPolicy", value: 3, reason: "a" }); S.stage({ role: "emergencies", kind: "world.surveillance", value: 4, reason: "b" }); }
      return 4;
    });
    const r4 = S4.rec, E = r4.session.end.day, last = r4.session.turns[r4.session.turns.length - 1];
    assert.equal(r4.session.end.why, "outcome");
    assert.ok(last.weeks === 4 && E > last.day && E < last.day + 4 * CAD, "the outcome falls inside a turn of 4 weeks");
    const back = reread(r4), rp4 = X.replay(A, world, back);
    assert.equal(rp4.divergence, null);
    const seqs = r4.session.turns[0].acts.filter((a) => a.t === "decision" && a.effect === "engine").map((a) => a.seq);
    const runs = (rec) => ({ base: X.replay(A, world, rec, { skip: X.SKIP_BASELINE }), loo: seqs.map((seq) => ({ seq, result: X.replay(A, world, rec, { skip: X.skipOne(seq) }) })) });
    const L = runs(r4), Rr = runs(back);
    for (const r of [L.base].concat(L.loo.map((x) => x.result))) assert.ok(A.now(r.sim).day <= E, `a counterfactual ran to day ${A.now(r.sim).day}, past the end day ${E}`);
    assert.ok(L.loo.some((x) => !x.result.sim.outcome && A.now(x.result.sim).day === E), "a leave-one-out that would run past the end day stops on it");
    const rep4 = X.aar({ adapter: A, record: r4, exercise: S4.result(), baseline: L.base, loo: L.loo });
    const rep4R = X.aar({ adapter: A, record: back, exercise: rp4, baseline: Rr.base, loo: Rr.loo });
    assert.equal(rep4.baseline.day, E);
    assert.ok(rep4.decisions.filter((d) => d.loo).length === seqs.length && rep4.decisions.every((d) => !d.loo || d.loo.day === E));
    const t4 = X.aarText(rep4, fmt);
    assert.equal(t4, X.aarText(rep4R, fmt));
    const days = [...t4.matchAll(/\bby day (\d+)/g)].map((m) => +m[1]);
    assert.ok(days.length >= 3 && days.every((d) => d === E), `every "by day" is the end day ${E}: ${days.join(", ")}`);
  }
  // Compare names the browser as the likely cause only when the record's family differs from this page's (plan section 3.13)
  {
    const altered = clone(S2.rec);
    altered.session.summary.end.world.victims += 1;
    const ok = X.verify(A, world, altered).ok;
    assert.equal(ok, false);
    const cmpText = (browser) => X.aarText(X.aar({ adapter: A, record: rec, exercise: S.result(), baseline: baseLive, compare: X.compare([rec, altered], { verified: [true, ok], browser }) }), fmt);
    for (const b of ["node", undefined]) {
      const tx = cmpText(b);
      assert.ok(tx.includes("not verifiable in this browser") && !tx.includes("Saved in another browser"), "no browser note for " + b);
    }
    assert.ok(cmpText("blink").includes("not verifiable in this browser · Saved in another browser (node), the likely cause."));
  }
  // A decision's "Seen" line in the report's decisions examined (null when it has none)
  const seenOf = (text, head) => {
    const ls = text.split("\n"), i = ls.findIndex((l) => l.startsWith(head));
    if (i >= 0) for (let j = i + 1; j < ls.length && !/^Week \d+, /.test(ls[j]); j++) if (ls[j].startsWith("Seen")) return ls[j];
    return null;
  };
  // A home that never reported: the reveal and the decisions say "no report yet", never "as of day -1" (R-X); a
  // request's line names the home whose figures it gives (the final review)
  {
    const S5 = drive(planOf({ scenario: scen("lurker", "356", 3), cell: { kind: "country", home: "242" }, start: { rule: "chosen", day: 98 }, weeks: 1 }), (S, k) => {
      if (k === 1) { S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" }); S.stage({ role: "foreign", kind: "req.share", key: "356" }); }
      return 1;
    });
    const r5 = X.aar({ adapter: A, record: S5.rec, exercise: S5.result(), baseline: X.replay(A, world, S5.rec, { skip: X.SKIP_BASELINE }) });
    assert.ok(r5.reveal.home.official.asOf < 0, "Fiji has not reported by the end");
    const t5 = X.aarText(r5, fmt);
    assert.ok(t5.includes("Cases: no report yet, ") && t5.includes("Seen: no report yet. True that day: "), "the no-report wording");
    assert.ok(!/as of day (-1|—)/.test(t5) && !t5.includes("day -1"), "a sentinel day in the report");
    const sAir = seenOf(t5, "Week 1, Border and aviation authority: "), sReq = seenOf(t5, "Week 1, Foreign affairs: ");
    assert.ok(sAir && sAir.startsWith("Seen: no report yet. True that day: "), "an order's line: " + sAir);
    assert.equal(sReq, sAir.replace("Seen: ", `Seen in ${fmt.name("242")}: `), "a request's line names the home");
  }
  // A request's line with a report: the home's figures, named, equal to an order's on the same boundary; a request in an
  // International cell keeps the world's line (the final review)
  {
    const SQ = drive(lurkerPlan(), (S, k) => {
      if (k === 1) S.stage({ role: "health", kind: "public", reason: "We know" });
      else { S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" }); S.stage({ role: "foreign", kind: "req.share", key: "586", reason: "Partner" }); }
      return 1;
    });
    const tQ = X.aarText(X.aar({ adapter: A, record: SQ.rec, exercise: SQ.result() }), fmt);
    const sAir = seenOf(tQ, "Week 2, Border and aviation authority: "), sReq = seenOf(tQ, "Week 2, Foreign affairs: ");
    assert.match(sAir, /^Seen: \d+ reported active cases as of day \d+\. True that day: \d+ active cases\.$/);
    assert.equal(sReq, sAir.replace("Seen: ", `Seen in ${fmt.name(UAE)}: `), "a request's line names the home");
    assert.match(seenOf(tl, "Week 1, External relations: "), /^Seen: \d+ reported cases worldwide\. True that day: \d+ victims\.$/);
  }
  // aarHTML escapes every record string
  for (const h of [X.aarHTML(fl, fmt), X.aarHTML(fl, fmt, { standalone: true })]) {
    assert.ok(!h.includes("<img") && !h.includes("</script") && !/<script/i.test(h), "unescaped record text");
    assert.ok(h.includes("&lt;img src=x onerror=alert(1)&gt;&lt;/script&gt;"));
  }
  const st = X.aarHTML(fl, fmt, { standalone: true });
  assert.ok(st.startsWith("<!doctype html>") && !/<link|src=|href=/i.test(st.replace(/&lt;img src=x/g, "")), "a static page: no script, no link");
  // the debrief prompts are neutral
  const PRESUME = ["act earlier", "acted earlier", "too late", "should have", "should not have", "failed to", "mistake"];
  const promptText = Object.keys(X.STRINGS.en).filter((k) => k.startsWith("prompt.")).map((k) => X.STRINGS.en[k]).join("\n") + ft + tx;
  for (const p of PRESUME) assert.ok(!promptText.toLowerCase().includes(p), "a presuming phrase: " + p);
  assert.ok(fl.prompts.length >= 2 && fl.prompts.length <= 8);
});

// ------------------------------------------------------------------ P10-9
test("P10-9. the statement appears verbatim in SPEC.md §1.1 and twice in README.md (substring counts only; nothing printed)", (t) => {
  const readme = readFileSync(resolve(root, "README.md"), "utf8"), spec = readFileSync(resolve(root, "SPEC.md"), "utf8");
  const count = (s) => s.split(X.USE).length - 1;
  const nR = count(readme), nS = count(spec);
  if (nR === 0 && nS === 0) { t.skip("the README and spec passes (builders I and S) have not written the statement yet"); return; }
  const lines = spec.split("\n"), a = lines.findIndex((l) => /^### 1\.1 /.test(l));
  const b = a < 0 ? -1 : lines.findIndex((l, j) => j > a && /^#{1,3} /.test(l));
  const s11 = a < 0 ? "" : lines.slice(a, b < 0 ? lines.length : b).join("\n");
  if (count(s11) < 1) assert.fail("SPEC.md §1.1 does not hold the statement");
  if (nR !== 2) assert.fail(`README.md holds the statement ${nR} times; expected 2`);
});

// ------------------------------------------------------------------ P10-10
test("P10-10. rehearsal and start: the start rule equals a hand computation; a plan ending before its start is refused; warnings; Find a scenario walks seeds in order and is deterministic", () => {
  // the hand computation: the plain run with the engine and observer called directly
  const hand = (id, pz, seed, home, upto = 400) => {
    const s = scen(id, pz, seed), sim = ZSim.createSim(world, { ...s.params }, seed, { history: true });
    sim.seedOutbreak(pz, 5, pageSeedOpts(pz));
    const obs = ZOfficial.observe(sim);
    while (sim.day < upto && !sim.outcome) { sim.step(1); obs.sample(); }
    let F = -1;
    for (let d = 0; d <= obs.lastDay; d++) if (obs.world.reporting[d] > 0) { F = d; break; }
    return { s, F, first: home ? sim.state.firstDay[idx(home)] : -1, outcome: sim.outcome };
  };
  // Lurker from India, seed 3, home the United Arab Emirates: max(first report, first infection − L)
  for (const L of [7, 14, 28]) {
    const h = hand("lurker", "356", 3, UAE);
    const f = X.rehearse(A, world, { scenario: h.s, cell: { kind: "country", home: UAE }, start: { rule: "auto", lead: L }, weeks: 8, injects: [] });
    assert.equal(f.firstReport, h.F);
    assert.equal(f.home.first, h.first);
    assert.equal(f.start, Math.max(h.F, h.first - L));
    assert.equal(f.end, f.start + 7 * 8);
    assert.deepEqual(f.refused, []);
  }
  // Shambler from China, seed 1: the United States is reached late (start = first − L > first report); Western Sahara
  // is never reached (start = first report, with the warning)
  const us = hand("shambler", "156", 1, "840");
  const fu = X.rehearse(A, world, { scenario: us.s, cell: { kind: "country", home: "840" }, start: { rule: "auto", lead: 14 }, weeks: 6, injects: [] });
  assert.ok(us.first - 14 > us.F);
  assert.equal(fu.start, us.first - 14);
  const fw = X.rehearse(A, world, { scenario: us.s, cell: { kind: "country", home: "732" }, start: { rule: "auto" }, weeks: 6, injects: [] });
  assert.equal(fw.home.first, -1);
  assert.equal(fw.start, us.F);
  assert.ok(fw.warnings.some((w) => w.key === "warn.homeNotReached"));
  // International: the first report; chosen: the day given
  assert.equal(X.rehearse(A, world, { scenario: us.s, cell: { kind: "international" }, start: { rule: "auto" }, weeks: 6, injects: [] }).start, us.F);
  assert.equal(X.rehearse(A, world, { scenario: us.s, cell: { kind: "international" }, start: { rule: "chosen", day: 30 }, weeks: 6, injects: [] }).start, 30);
  // Sprinter from Brazil, seed 1, falls on day 101: a start after it is refused; a window past it is warned
  const sp = hand("sprinter", "076", 1, null);
  assert.equal(sp.outcome && sp.outcome.day, 101);
  const fr = X.rehearse(A, world, { scenario: sp.s, cell: { kind: "international" }, start: { rule: "chosen", day: 150 }, weeks: 4, injects: [] });
  assert.ok(fr.refused.some((r) => r.key === "refuse.endsBeforeStart"));
  const fe = X.rehearse(A, world, { scenario: sp.s, cell: { kind: "international" }, start: { rule: "chosen", day: 80 }, weeks: 8, injects: [] });
  assert.deepEqual(fe.refused, []);
  assert.ok(fe.warnings.some((w) => w.key === "warn.endsEarly"));
  // the scheduled injects are checked in the rehearsal (advisory): a cover-up on a country not hiding anything
  const fi = X.rehearse(A, world, { scenario: sp.s, cell: { kind: "country", home: "076" }, start: { rule: "chosen", day: 30 }, weeks: 4,
    injects: [{ id: "i1", week: 1, kind: "coverup", key: "242" }, { id: "i2", week: 2, kind: "order", key: "076", value: "air:closed" }, { id: "i3", week: 2, kind: "news", text: "x" }] });
  assert.deepEqual(fi.injects.map((x) => [x.id, x.ok]), [["i1", false], ["i2", false], ["i3", true]]);
  // the hooks' warnings (D6): denial off
  const fd = X.rehearse(A, world, { scenario: sp.s, cell: { kind: "country", home: "076" }, start: { rule: "chosen", day: 30 }, weeks: 2, injects: [] }, { hooks: { denial: false } });
  assert.ok(fd.warnings.some((w) => w.key === "warn.denialOff"));
  assert.ok(fd.unsupported.some((u) => u.kind === "public" && u.reasonKey === "unsupported.denial"));
  // Find a scenario: seeds in order from the plan's, the same results twice
  const fplan = { scenario: scen("shambler", "156", 1), cell: { kind: "country", home: "392" }, start: { rule: "auto", lead: 14 }, weeks: 4, injects: [] };
  const take = (n) => { const out = [], it = X.findScenario(A, world, fplan); for (let k = 0; k < n; k++) { const x = it.next(); if (x.done) break; out.push([x.value.seed, x.value.ok, x.value.facts.start, x.value.scenario.code]); } return out; };
  const a1 = take(3), a2 = take(3);
  assert.deepEqual(a1, a2);
  assert.deepEqual(a1.map((x) => x[0]), [1, 2, 3]);
  for (const x of a1) assert.equal(x[3], A.scenario(world, { pz: "156", seed: x[0], params: paramsOf("shambler") }).code);
});

// ================================================================== package 11: pathogen mode (P11-X1 … P11-X6)
// docs/package-11-plan.md section 6.7, J22, J28 and plan section 9: the exercise adapter for engine mode "pathogen", its records and its words.
// EF-18: only the in-sample presets (COVID-like and H1N1-like) are run here; pgParams refuses any other.
const PG = ZSim.PATHOGEN;
const PX = X.adapter(ZSim, ZOfficial, { mode: "pathogen" });
const PCTX = { adapter: PX, world };
const IN_SAMPLE = ["covid", "h1n1"];
function pgParams(id, extra = {}) {
  assert.ok(IN_SAMPLE.includes(id), "an in-sample preset (EF-18)");
  const pre = PG.PRESETS[id].params, P = { ...PG.DEFAULT_PARAMS, ...pre, orders: PG.ordersFor(pre).level, ...extra }, o = {};
  for (const k of PX.paramKeys) o[k] = P[k];
  return o;
}
const pgScen = (id, pz, seed, extra) => PX.scenario(world, { pz, seed, params: pgParams(id, extra) });
function planWith(Xm, Am, o) {
  const r = Xm.newPlan({ title: o.title || "Test exercise", objectives: o.objectives || "", scenario: o.scenario, cell: o.cell, start: o.start,
    weeks: o.weeks, disclose: o.disclose, injects: o.injects || [] }, { adapter: Am, world });
  if (r.error) throw new Error("newPlan: " + JSON.stringify(r.error));
  return r.plan;
}
const planOfP = (o) => planWith(X, PX, o);
// drive() with a given build and adapter.
function driveWith(Xm, Am, plan, script) {
  const b = Xm.begin(Am, world, plan, { meta: { browser: "node" } });
  assert.ok(!b.error, "begin");
  const S = b.session;
  S.begin();
  for (;;) {
    const w = script(S, S.week());
    if (S.phase() === "decide") { if (!S.rec.session.staged.length) S.stage({ role: Xm.ROLES[plan.cell.kind][0], kind: "none" }); const c = S.commit(); assert.ok(c.ok, "commit"); }
    if (w === 0) { S.end("facilitator"); break; }
    const { until } = S.play(w);
    S.stepTo(until);
    const e = S.endDue();
    if (e) { S.end(e); break; }
    S.arrive();
  }
  S.reveal();
  return S;
}
const driveP = (plan, script) => driveWith(X, PX, plan, script);
function plainP(scenario) {
  const r = PX.start(world, scenario);
  r.to = (d) => { while (r.sim.day < d && !r.sim.outcome) PX.step(r.sim, r.obs); return r; };
  return r;
}
// The page's formatters in pathogen mode (plan section 6.3): the disease's preset label, PATHOGEN.STATUS_LABEL, and the official
// labels with the mode's word for the lockdown status, never ZOfficial's "Martial law".
const OST_P = ZOfficial.OSTATUS_LABEL.map((l, c) => (c === ZOfficial.OSTATUS.LOCKDOWN ? PX.terms.words.lockdown : l));
const fmtP = { ...fmt, mode: "pathogen", strain: (p) => { const id = PG.presetOf(p); return id === "custom" ? "Custom disease" : PG.PRESETS[id].label; },
  strainBlurb: (p) => { const id = PG.presetOf(p); return id === "custom" ? "" : PG.PRESETS[id].blurb; },
  ostatus: (c) => OST_P[c], status: (c) => PG.STATUS_LABEL[c] };
// partsOf, plus what a pathogen run adds: the world series and the per-country Q and H rows, the params and the overrides.
function partsOfP(sim, obs, days) {
  const p = partsOf(sim, obs, days), ps = sim.pathogenSeries();
  for (const k of Object.keys(ps)) p.push(["pathogenSeries." + k, bytes(ps[k])]);
  for (const d of days) { const v = sim.pathogenView(d); for (const k of Object.keys(v)) p.push([`pathogenView(${d}).${k}`, bytes(v[k])]); }
  p.push(["params", Buffer.from(JSON.stringify(sim.params))]);
  p.push(["overrides", Buffer.from(JSON.stringify([...sim.overrides]))]);
  return p;
}
function firstDiffP(a, b, days) {
  const pa = partsOfP(a.sim, a.obs, days), pb = partsOfP(b.sim, b.obs, days);
  if (pa.length !== pb.length) return "the number of parts";
  for (let k = 0; k < pa.length; k++) if (pa[k][0] !== pb[k][0] || Buffer.compare(pa[k][1], pb[k][1]) !== 0) return pa[k][0];
  return null;
}
// P10-4's oracle for a pathogen record: createSim with model "pathogen", every act by direct engine calls, the home's
// stay-at-home override (lock) and the world's stay-at-home policy (world.orders) included.
function oracleP(rec) {
  const p = rec.plan, s = p.scenario, home = p.cell.home;
  const sim = ZSim.createSim(world, { model: "pathogen", ...s.params }, s.seed, { history: true });
  sim.seedOutbreak(s.pz, s.seedCount, pageSeedOpts(s.pz, s.region));
  const obs = ZOfficial.observe(sim);
  const step = () => { sim.step(1); obs.sample(); };
  const to = (d) => { while (sim.day < d && !sim.outcome) step(); };
  const gated = (k, cause) => { if (sim.outcome) return; const j = idx(k); if (sim._denying(j)) { sim._announce(j, cause); sim._writeRow(); obs.sample(); } };
  to(p.start.day);
  for (const tn of rec.session.turns) {
    to(tn.day);
    for (const a of tn.acts) {
      if (a.t === "decision") {
        if (sim.outcome) continue;
        if (a.kind === "public") gated(a.key, "delay");
        else if (a.kind === "air" || a.kind === "border" || a.kind === "lock") sim.setOverride(a.key, { [a.kind]: a.value });
        else if (a.kind.startsWith("world.")) sim.setParams({ [a.kind.slice(6)]: a.value });
      } else if (a.t === "answer") {
        if (a.kind === "agree" && a.value && !sim.outcome) sim.setOverride(a.key, { [a.value]: "closed" });
      } else if (a.t === "inject") {
        if (a.kind === "order") { if (a.key !== home && !sim.outcome) { const [f, v] = a.value.split(":"); sim.setOverride(a.key, { [f]: v }); } }
        else if (a.kind === "posture") { if (!sim.outcome) { const [k, v] = a.value.split(":"); sim.setParams({ [k]: +v }); } }
        else if (a.kind === "import") { if (!sim.outcome) { const n0 = sim.events.length; sim.seedOutbreak(a.key, a.n); if (sim.events.length > n0) obs.sample(); } }
        else if (a.kind === "coverup") gated(a.key, "leak");
      }
    }
    if (tn.sum === undefined) break;
    to(tn.day + CAD * tn.weeks);
  }
  return { sim, obs };
}
// The page's fog rule in pathogen mode (plan section 6.6: the deny-lists of src/app.js unchanged, so `lifted` is visible; the
// official milestone "Reported active cases pass {label}", plan section 6.3), restated from the engine's announceDay and the
// observer's reports, with the exercise's rule that `outbreak` is never visible: [type, key, day, text].
function pageFogP(sim, obs, upto, batch) {
  const NEVER = new Set(["arrival", "fizzled", "coverup", "hideout", "milestone", "hiding", "crossover", "outbreak"]);
  const IFANN = new Set(["fallen", "cleared", "reinfected", "reemerged", "fear", "learned"]), REG = new Set(["regionReached", "regionFallen", "lastRegion"]);
  const announcedBy = (i, d) => i >= 0 && sim.state.announceDay[i] >= 0 && sim.state.announceDay[i] <= d;
  const release = (i, d) => { const r = obs.reports(world.countries[i].key); for (let k = 0; k < r.pub.length; k++) if (r.asOf[k] >= d) return r.pub[k]; return -1; };
  const all = [];
  sim.events.forEach((e, k) => {
    if (NEVER.has(e.type)) return;
    const i = e.key ? world.indexOf(e.key) : -1;
    if (REG.has(e.type)) {
      const p = i >= 0 ? release(i, e.day) : -1;
      if (p < 0 || (batch && p === obs.reports(e.key).pub[0])) return;
      all.push({ v: [e.type, e.key, p, e.type === "regionReached" ? `${fmt.address(+e.data.region)}: first cases reported` : e.text], day: p, ord: 1e9 + k });
      return;
    }
    if (IFANN.has(e.type) && !announcedBy(i, e.day)) return;
    all.push({ v: [e.type, e.key || null, e.day, e.text], day: e.day, ord: k });
  });
  const M = [[1e3, "1 thousand"], [1e6, "1 million"], [1e8, "100 million"], [1e9, "1 billion"]];
  let m = 0;
  for (let d = 0; d <= obs.lastDay && m < M.length; d++) while (m < M.length && obs.world.active[d] >= M[m][0]) { const [, label] = M[m++]; all.push({ v: ["officialMilestone", null, d, `Reported active cases pass ${label}`], day: d, ord: 2e9 + m }); }
  all.sort((a, b) => (a.day - b.day) || (a.ord - b.ord));
  return all.filter((x) => x.day <= upto).map((x) => x.v);
}
const viewP = (r, batch) => ({ reports: (k) => r.obs.reports(k), active: r.obs.world.active, last: r.obs.lastDay, nameStart: fmtP.nameStart, address: fmtP.address,
  rules: PX.fog.rules, texts: PX.fog.texts, batch });
// The words no string of a pathogen session may say (plan section 6.7), matched from a word start; place names in filled texts may
// say "region" (a region's own name), so filled texts are scanned without it.
const banHits = (text, words) => words.filter((w) => new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(text));
const stripPh = (s) => s.replace(/\{[A-Za-z][A-Za-z0-9]*\}/g, " ");
// "What happened next" in pathogen mode (R-X's M1): the report words the continuation's end as the engine's own outcome
// text does (plan section 3.11 and plan section 6.3: Still spreading · Contained · The epidemic is over), never by the engine's outcome type
// ("survived" at the day limit; "contained" for an epidemic that burnt out). The engine's text is the authority; returns
// the end's word, which report.next carries beside the engine's type.
const NEXT_WORD_P = { "Still spreading": "spreading", Contained: "contained", "The epidemic is over": "over" };
function nextAgreesP(next, rep, txt, html) {
  const o = next.sim.outcome;
  assert.ok(o, "the continuation ran to its outcome");
  const said = next.sim.events.filter((e) => e.type === "outcome").map((e) => e.text);
  assert.equal(said.length, 1, "one outcome event");
  const m = /^(Still spreading|Contained|The epidemic is over)\. Day (\d+)\.$/.exec(said[0]);
  assert.ok(m && +m[2] === o.day, "the engine's outcome text: " + said[0]);
  const line = `With your last orders kept, the run ended on day ${o.day} (${m[1].toLowerCase()}).`;
  assert.ok(txt.split("\n").includes(line), "the report's text says: " + line);
  assert.ok(html.includes(line), "the report's page says: " + line);
  assert.deepEqual(rep.next && [rep.next.day, rep.next.outcome, rep.next.word], [o.day, o.type, NEXT_WORD_P[m[1]]], "report.next");
  return NEXT_WORD_P[m[1]];
}

// The P10-4 fixtures in pathogen mode: each in-sample preset × 2 seeds; seed A plays a Country cell whose home is denying
// on the first boundary, seed B an International cell from the first official report. Every engine decision kind (the
// home's stay-at-home order and the world's stay-at-home policy included) and every engine inject kind (a posture on
// the orders lever included).
const FIXTURES_P = [["covid", "156", 1, 2], ["h1n1", "484", 1, 2]];
const usedP = new Map();
const seenP = (kind, out) => { if (out.applied === true || out.branch) { const k = kind + ":" + (out.branch || "applied"); usedP.set(k, (usedP.get(k) || 0) + 1); } if (out.applied === false) usedP.set(kind + ":notApplied:" + (out.why || out.branch), 1); };
function fixtureRecordP(id, pz, seed, kind) {
  const scenario = pgScen(id, pz, seed);
  let home, start;
  if (kind === "country") {
    const r = plainP(scenario);
    for (let d = 1; d < 200 && !r.sim.outcome; d++) { r.to(d); const den = PX.denying(r.sim); if (den.length) { home = den[0]; start = d; break; } }
    assert.ok(home, `${id}/${seed}: a denying country`);
  } else start = X.rehearse(PX, world, { scenario, cell: { kind: "international" }, start: { rule: "auto" }, weeks: 8, injects: [] }).start;
  assert.ok(start > 0, `${id}/${seed}: a start day`);
  const plan = planOfP({ scenario, cell: kind === "country" ? { kind, home } : { kind }, start: { rule: "chosen", day: start }, weeks: 8 });
  const weeksBy = [1, 2, 1, 1, 1, 1, 1];
  const S = driveP(plan, (S) => {
    const sim = S.sim, not = home ? [home] : [];
    const live = (spec) => { const a = S.issueLive({ audience: "all", announced: true, ...spec }); assert.ok(!a.error, JSON.stringify(a.error)); seenP("inject." + spec.kind, a.out); return a; };
    const st = (dec) => S.stage(dec).ok;
    const nT = S.rec.session.turns.length;
    const pick = (list, j) => list[Math.min(j, list.length - 1)].key;
    const partners = PX.partners(world, home || pz), partner = partners[0].key === home ? partners[1].key : partners[0].key;
    if (nT === 1) {
      live({ kind: "news", text: "A rumour of a cure spreads online", truth: "false" });
      const known = announced(sim, not);
      if (known) live({ kind: "leak", key: known });
      if (home) live({ kind: "leak", key: home });
      live({ kind: "silence", key: cleanCountry(sim, not) });
      if (known) live({ kind: "silence", key: known });
      for (const x of PX.denying(sim).filter((x) => x !== home).slice(0, 1)) live({ kind: "coverup", key: x });
      live({ kind: "order", key: partner, value: "air:closed", text: "Grounded by order" });
      if (kind === "country") live({ kind: "posture", value: "surveillance:2" });
      else assert.ok(S.issueLive({ kind: "posture", value: "orders:3", audience: "all", announced: true }).error, "posture is refused in an International cell");
      live({ kind: "import", key: cleanCountry(sim, not), n: 3, src: pz });
      if (kind === "country") {
        st({ role: "health", kind: "public", reason: "We know" });
        assert.ok(st({ role: "health", kind: "lock", value: "on", reason: "Slow it down" }), "the home's stay-at-home order is offered");
        st({ role: "border", kind: "air", value: "closed", reason: "Precaution" });
        st({ role: "border", kind: "border", value: "closed" });
        st({ role: "foreign", kind: "req.share", key: announced(sim, not) || partner });
        st({ role: "foreign", kind: "req.close", key: pick(PX.partners(world, home), 2), value: "air" });
        st({ role: "foreign", kind: "req.assist", key: pick(PX.partners(world, home), 3), text: "Medical teams" });
      } else {
        st({ role: "emergencies", kind: "world.surveillance", value: 2, reason: "Find it" });
        assert.ok(st({ role: "emergencies", kind: "world.orders", value: 3, reason: "Early orders" }), "the world's stay-at-home policy is offered");
        st({ role: "travel", kind: "world.travelPolicy", value: 3 });
        st({ role: "relations", kind: "req.share", key: announced(sim, not) || partner });
        st({ role: "relations", kind: "req.close", key: pick(PX.partners(world, pz), 1), value: "border" });
      }
    } else {
      for (const r of S.requests().values()) if (r.state === "pending" && r.act.kind !== "req.share") seenP("answer." + r.act.kind, S.answer(r.act.seq, r.act.kind === "req.close" ? "agree" : "decline").out);
      const den = PX.denying(sim).filter((x) => x !== home);
      if (den.length) live({ kind: "coverup", key: den[0] });
      const ann = announced(sim, not);
      if (ann) live({ kind: "coverup", key: ann });
      const clean = cleanCountry(sim, not);
      if (clean) live({ kind: "coverup", key: clean });
      if (nT === 2 && kind === "country") { const a = live({ kind: "posture", value: "orders:3" }); seenP("inject.posture.orders", a.out); }
      if (nT === 3 || nT === 4) {
        if (kind === "country") { st({ role: "health", kind: "lock", value: nT === 3 ? "off" : "auto" }); st({ role: "border", kind: "air", value: nT === 3 ? "open" : "auto" }); st({ role: "border", kind: "border", value: "auto" }); }
        else { st({ role: "emergencies", kind: "world.cordons", value: nT === 3 ? 2 : 0 }); st({ role: "emergencies", kind: "world.orders", value: nT === 3 ? 0 : 2 }); st({ role: "travel", kind: "world.travelPolicy", value: nT === 3 ? 0 : 2 }); }
        live({ kind: "order", key: partner, value: "air:auto" });
      }
    }
    return Math.min(weeksBy[S.rec.session.turns.length - 1] || 1, S.weeksLeft());
  });
  for (const tn of S.rec.session.turns) for (const a of tn.acts) if (a.t === "decision") seenP("decision." + a.kind, a.out);
  return S;
}

// P10-7's proxies, for any adapter options: runs body(B, run, raw) with B built on proxies of ZSim (ZSim.PATHOGEN through
// a proxy of a copy, since the engine freezes it), ZOfficial, the simulations and observers; returns the access log.
function contractLog(opts, body) {
  const log = [];
  let entry = "construct";
  const raw = new WeakMap();
  const unwrap = (x) => (x && typeof x === "object" && raw.has(x) ? raw.get(x) : x);
  const ro = (obj, path) => {
    if (obj === null || typeof obj !== "object") return obj;
    const p = new Proxy(obj, {
      get(t, k) { const v = Reflect.get(t, k); if (typeof v === "function") return v.bind(t); return v && typeof v === "object" ? ro(v, path + "." + String(k)) : v; },
      set(t, k) { throw new Error(`the adapter wrote ${path}.${String(k)}`); },
      defineProperty(t, k) { throw new Error(`the adapter defined ${path}.${String(k)}`); },
      deleteProperty(t, k) { throw new Error(`the adapter deleted ${path}.${String(k)}`); }
    });
    raw.set(p, obj);
    return p;
  };
  const engine = (target, who, roKeys) => {
    const p = new Proxy(target, {
      get(t, k) {
        if (typeof k === "symbol") return Reflect.get(t, k);
        log.push({ who, k, entry });
        const v = Reflect.get(t, k);
        if (typeof v === "function") return (...args) => { log.push({ who, k, entry, call: true }); return v.apply(t, args.map(unwrap)); };
        return roKeys.has(k) ? ro(v, who + "." + k) : v;
      },
      set(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter set ${who}.${String(k)}`); },
      defineProperty(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter defined ${who}.${String(k)}`); },
      deleteProperty(t, k) { log.push({ who, k, entry, set: true }); throw new Error(`the adapter deleted ${who}.${String(k)}`); }
    });
    raw.set(p, target);
    return p;
  };
  const SIM_RO = new Set(["state", "history", "hist", "events", "overrides"]), OBS_RO = new Set(["world"]);
  const pPG = engine({ ...ZSim.PATHOGEN }, "PATHOGEN", new Set(["PARAM_META"]));
  const pZSim = new Proxy(ZSim, { get(t, k) { log.push({ who: "ZSim", k, entry }); if (k === "PATHOGEN") return pPG; const v = t[k]; if (k === "createSim") return (...a) => engine(v(...a.map(unwrap)), "sim", SIM_RO); return typeof v === "function" ? (...a) => v(...a.map(unwrap)) : v; } });
  const pZOff = new Proxy(ZOfficial, { get(t, k) { log.push({ who: "ZOfficial", k, entry }); const v = t[k]; if (k === "observe") return (s) => engine(v(unwrap(s)), "obs", OBS_RO); return v; } });
  const B = X.adapter(pZSim, pZOff, opts);
  const run = (name, f) => { entry = name; try { return f(); } finally { entry = "-"; } };
  body(B, run, raw, log);
  return log;
}

// ------------------------------------------------------------------ P11-X1
test("P11-X1. the pathogen adapter has package 10's shape (mode, versions 5/P1, PATHOGEN.PARAM_META's keys and response levers, Stay-at-home policy and the home's order); P10-7's proxy test on the amended contract; zombie simulations' params carry no model key", () => {
  // the shape: the zombie adapter's members, with the pathogen mode's values
  assert.deepEqual(Object.keys(PX), Object.keys(A));
  assert.equal(PX.mode, "pathogen");
  assert.equal(A.mode, "zombie");
  assert.deepEqual({ ...PX.versions }, { sim: ZSim.VERSION + "/P" + PG.VERSION, official: ZOfficial.VERSION });
  assert.equal(PX.versions.sim, "5/P1");
  assert.deepEqual({ ...A.versions }, { sim: ZSim.VERSION, official: ZOfficial.VERSION });
  assert.deepEqual([...PX.paramKeys], PG.PARAM_META.map((m) => m.key));
  assert.equal(PX.paramKeys.length, 15);
  assert.deepEqual([...PX.paramKeys], [...X._internal.MODES.pathogen.params]);
  assert.deepEqual([...PX.responseKeys], PG.PARAM_META.filter((m) => m.group === "response").map((m) => m.key));
  assert.deepEqual([...PX.responseKeys], ["surveillance", "military", "travelPolicy", "cordons", "orders"]);
  assert.equal(PX.cadence, A.cadence);
  assert.equal(PX.codes, A.codes);
  assert.equal(PX.fog.rules, A.fog.rules, "the same deny-lists (plan section 6.6)");
  assert.notEqual(PX.fog.texts, A.fog.texts);
  assert.throws(() => X.adapter(ZSim, ZOfficial, { mode: "flu" }), /unknown engine mode/);
  assert.throws(() => X.adapter({ ...ZSim, PATHOGEN: undefined }, ZOfficial, { mode: "pathogen" }), /no pathogen mode/);
  // levers: the response group's, military never; the world's stay-at-home policy with PARAM_META's steps and labels, and
  // the home's stay-at-home order (Standing policy · Order now · Bar orders) on the Health ministry's desk
  const META = Object.fromEntries(PG.PARAM_META.map((m) => [m.key, m]));
  for (const cellKind of ["country", "international"]) for (const role of X.ROLES[cellKind]) {
    const lv = PX.levers(cellKind, role);
    assert.ok(lv.every((l) => l.param !== "military" && l.kind !== "military"), "military is never a team lever");
    for (const l of lv.filter((x) => x.param)) assert.deepEqual(l.values.map((v) => v.value), META[l.param].steps, l.kind);
    // the zombie adapter offers neither pathogen kind
    assert.ok(A.levers(cellKind, role).every((l) => l.kind !== "lock" && l.kind !== "world.orders"), "zombie levers of " + role);
    assert.deepEqual(PX.levers(cellKind, role).filter((l) => l.kind !== "lock" && l.kind !== "world.orders").map((l) => l.kind), A.levers(cellKind, role).map((l) => l.kind), role);
  }
  const wo = PX.levers("international", "emergencies").find((l) => l.kind === "world.orders");
  assert.deepEqual(wo.values, [{ value: 0, label: "Never" }, { value: 1, label: "Late" }, { value: 2, label: "On the count" }, { value: 3, label: "Early" }]);
  assert.equal(wo.effect, "engine");
  const lk = PX.levers("country", "health").find((l) => l.kind === "lock");
  assert.deepEqual(lk.values.map((v) => [v.value, X.t(v.labelKey)]), [["auto", "Standing policy"], ["on", "Order now"], ["off", "Bar orders"]]);
  assert.equal(lk.target, "home");
  assert.equal(lk.effect, "engine");
  assert.deepEqual(PX.levers("country", "health").map((l) => l.kind).slice(0, 2), ["public", "lock"]);
  assert.deepEqual(PX.supports("military", {}), { ok: false, reasonKey: "unsupported.military" });
  assert.equal(PX.terms.t("unsupported.military"), "Public-health capacity stays with the facilitator.");
  assert.deepEqual(A.supports("lock", { cell: { kind: "country" } }), { ok: false, reasonKey: "unsupported.mode" });
  assert.deepEqual(A.supports("world.orders", { cell: { kind: "international" } }), { ok: false, reasonKey: "unsupported.mode" });
  assert.deepEqual(PX.supports("lock", { cell: { kind: "country" } }), { ok: true, reasonKey: null });
  // the scenario: each parameter on its step, the code PATHOGEN.encode's, which PATHOGEN.decode reads back and ZSim.decode
  // refuses; an infeasible disease is refused (PATHOGEN.encode's clamp)
  for (const [id, pz] of [["covid", "156"], ["h1n1", "484"]]) {
    const s = pgScen(id, pz, 7);
    assert.match(s.code, /^P[12]-/);
    assert.equal(s.code, PG.encode({ patientZero: pz, params: s.params, seed: 7, region: s.region }, world));
    const d = PG.decode(s.code, world);
    assert.equal(d.patientZero, pz);
    for (const k of PX.paramKeys) assert.equal(d.params[k], s.params[k], k);
    assert.equal(ZSim.decode(s.code, world), null, "ZSim.decode refuses a P code");
    assert.equal(PX.codeOf(world, s), s.code);
  }
  assert.throws(() => PX.scenario(world, { pz: "156", seed: 1, params: pgParams("covid", { generation: 4 }) }), /gen/);
  // adapter.start: a pathogen run (model "pathogen"), its day-0 state equal to the page's (createSim with the scenario's
  // params and seedOutbreak with seedOpts' region), imports and the start entering as E1
  for (const [pz, region] of [["156", undefined], ["156", 3], ["156", 999], ["484", undefined], ["840", 2], ["076", undefined]]) {
    const s = PX.scenario(world, { pz, region, seed: 5, params: pgParams("covid") });
    const a = PX.start(world, s);
    assert.equal(a.sim.params.model, "pathogen");
    const b = ZSim.createSim(world, { model: "pathogen", ...s.params }, 5, { history: true });
    b.seedOutbreak(pz, 5, pageSeedOpts(pz, region));
    const ob = ZOfficial.observe(b);
    assert.equal(firstDiffP(a, { sim: b, obs: ob }, [0]), null, `day 0 of ${pz} region ${region}`);
    assert.equal(a.sim.state.E1[idx(pz)], 5, "the first infections enter as E1");
    assert.equal(PG.decode(s.code, world).region, pageSeedOpts(pz, region) ? pageSeedOpts(pz, region).region : ZSim.defaultRegion(world, pz));
  }
  // P10-7 on the amended contract: every pathogen adapter entry point, on proxies of the engine, touches only the listed
  // members (ZSim.PATHOGEN's included), reads _annAt only in truth, writes nothing, and keeps the gated sequence's order.
  // H1N1-like from Mexico, seed 1, to day 47: two countries are denying.
  let entries = 0;
  const log = contractLog({ mode: "pathogen" }, (B, run, raw, log) => {
    const s = run("scenario", () => B.scenario(world, { pz: "484", seed: 1, params: pgParams("h1n1") }));
    const r = run("start", () => B.start(world, s));
    run("step", () => { while (r.sim.day < 47) B.step(r.sim, r.obs); });
    const den = run("denying", () => B.denying(r.sim));
    assert.ok(den.length >= 2, "two countries denying on day 47");
    const home = den[0], cell = { kind: "country", home }, ctx = { cell };
    const gatedCalls = (name) => log.filter((x) => x.entry === name && x.call && ["_denying", "_announce", "_writeRow", "sample"].includes(x.k)).map((x) => x.k);
    run("apply:public", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "decision", kind: "public", key: home }, ctx), { applied: true }));
    assert.deepEqual(gatedCalls("apply:public"), ["_denying", "_announce", "_writeRow", "sample"]);
    run("apply:coverup", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "inject", kind: "coverup", key: den[1] }, ctx), { applied: true, branch: "admitted" }));
    assert.deepEqual(gatedCalls("apply:coverup"), ["_denying", "_announce", "_writeRow", "sample"]);
    run("apply:public2", () => assert.deepEqual(B.apply(r.sim, r.obs, { t: "decision", kind: "public", key: home }, ctx), { applied: false, why: "announced" }));
    assert.deepEqual(gatedCalls("apply:public2"), ["_denying"]);
    const other = cleanCountry(raw.get(r.sim), [home]), partner = B.partners(world, home)[0].key;
    const acts = [
      { t: "decision", kind: "lock", key: home, value: "on" }, { t: "decision", kind: "air", key: home, value: "closed" }, { t: "decision", kind: "border", key: home, value: "open" },
      { t: "decision", kind: "world.surveillance", value: 2 }, { t: "decision", kind: "world.cordons", value: 1 }, { t: "decision", kind: "world.travelPolicy", value: 2 },
      { t: "decision", kind: "world.orders", value: 3 }, { t: "decision", kind: "none" }, { t: "decision", kind: "req.share", key: partner },
      { t: "answer", kind: "agree", key: partner, value: "air" }, { t: "answer", kind: "decline", key: partner }, { t: "rule", kind: "share", key: den[1] },
      { t: "inject", kind: "news", text: "x" }, { t: "inject", kind: "leak", key: den[1] }, { t: "inject", kind: "leak", key: other }, { t: "inject", kind: "silence", key: other },
      { t: "inject", kind: "silence", key: den[1] }, { t: "inject", kind: "order", key: partner, value: "border:closed" }, { t: "inject", kind: "posture", value: "orders:1" },
      { t: "inject", kind: "posture", value: "military:1.4" }, { t: "inject", kind: "import", key: other, n: 3 }, { t: "inject", kind: "coverup", key: other },
      { t: "decision", kind: "lock", key: home, value: "off" }];
    for (const a of acts) run("apply:" + a.t + "." + a.kind, () => { const out = B.apply(r.sim, r.obs, a, ctx); if (a.t === "decision" && (a.kind === "lock" || a.kind === "world.orders")) assert.equal(out.applied, true, a.kind); });
    assert.equal(raw.get(r.sim).params.orders, 1, "the posture inject set the orders lever");
    assert.equal(raw.get(r.sim).overrides.get(home).lock, "off", "the home's override");
    run("step2", () => B.step(r.sim, r.obs));
    run("now", () => B.now(r.sim));
    run("official", () => B.official(r.sim, r.obs, home));
    run("gate", () => B.gate(r.sim, r.obs, cell));
    run("pub", () => { const p = B.pub(r.sim, r.obs, 48, { cell, fmt: fmtP }); assert.equal(p.mode, "pathogen"); });
    run("truth", () => {
      const t1 = B.truth(r.sim, r.obs, home), t2 = B.truth(r.sim, r.obs, other, 30);
      assert.equal(t1.orders.lock, "off");
      assert.ok(Number.isInteger(t1.hospital) && Number.isInteger(t1.recovered) && Number.isInteger(t2.hospital), "the truth view's hospital and recovered");
    });
    run("hospital", () => { const h = B.hospital(r.sim); assert.ok(h && h.n >= 0 && h.day >= 0); });
    run("check", () => { for (const k of ["coverup", "import", "order", "posture", "news"]) B.check(r.sim, r.obs, { kind: k, key: other, value: "air:closed" }, ctx); });
    run("snap", () => B.snap(r.sim, r.obs, cell));
    run("endFacts", () => B.endFacts(r.sim, r.obs, cell));
    run("facts", () => B.facts(r.sim, r.obs, home));
    run("sum", () => B.sum(r.sim, r.obs));
    run("reveal", () => B.reveal(r.sim, r.obs));
    run("clone", () => B.clone(r.sim, r.obs));
    run("partners", () => B.partners(world, home));
    run("supports", () => B.supports("lock", ctx));
    run("levers", () => { for (const role of X.ROLES.international) B.levers("international", role); for (const role of X.ROLES.country) B.levers("country", role); });
    run("worldId", () => assert.equal(B.worldId(world), A.worldId(world)));
    run("keysOk", () => assert.equal(B.keysOk(world, { plan: planOfP({ scenario: s, cell, start: { rule: "chosen", day: 47 }, weeks: 2 }) }), null));
    run("countryOk", () => { assert.equal(B.countryOk(world, home), true); assert.equal(B.countryOk(world, "010"), false); });
    run("codeOf", () => assert.equal(B.codeOf(world, s), s.code));
    // now() at the outcome reads its word from the contract's members (outcome and world; R-X's M1)
    run("step3", () => { while (!raw.get(r.sim).outcome) B.step(r.sim, r.obs); });
    run("now:outcome", () => assert.ok(["spreading", "contained", "over"].includes(B.now(r.sim).outcome.word)));
    entries++;
  });
  assert.equal(entries, 1);
  const bad = log.filter((x) => !CONTRACT[x.who] || !CONTRACT[x.who].includes(x.k));
  assert.deepEqual(bad.map((x) => `${x.entry}: ${x.who}.${x.k}`), [], "members outside the amended contract");
  assert.deepEqual(log.filter((x) => x.k === "_annAt" && x.entry !== "truth").map((x) => x.entry), [], "_annAt read outside truth");
  assert.deepEqual(log.filter((x) => x.set), [], "properties set by the adapter");
  // the amendment is used: ZSim.PATHOGEN's members, and pathogenView (truth) and pathogenSeries (the report's hospital peak)
  for (const k of ["PARAM_META", "encode", "VERSION"]) assert.ok(log.some((x) => x.who === "PATHOGEN" && x.k === k), "PATHOGEN." + k);
  assert.ok(log.some((x) => x.who === "sim" && x.k === "pathogenView" && x.entry === "truth"), "pathogenView in truth");
  assert.ok(log.some((x) => x.who === "sim" && x.k === "pathogenSeries" && x.entry === "hospital"), "pathogenSeries for the report");
  assert.ok(!log.some((x) => x.who === "ZSim" && (x.k === "encode" || x.k === "PARAM_META")), "the pathogen adapter never uses the zombie codes or parameters");
  // and the zombie adapter, on the same proxies, never touches ZSim.PATHOGEN, pathogenView or pathogenSeries
  const zlog = contractLog(undefined, (B, run) => {
    const s = run("scenario", () => B.scenario(world, { pz: "076", seed: 1, params: paramsOf("sprinter") }));
    const r = run("start", () => B.start(world, s));
    run("step", () => { while (r.sim.day < 20) B.step(r.sim, r.obs); });
    run("truth", () => B.truth(r.sim, r.obs, "076"));
    run("hospital", () => assert.equal(B.hospital(r.sim), null));
    run("codeOf", () => assert.equal(B.codeOf(world, s), s.code));
  });
  assert.deepEqual(zlog.filter((x) => x.k === "PATHOGEN" || x.who === "PATHOGEN" || x.k === "pathogenView" || x.k === "pathogenSeries").map((x) => x.entry + ":" + x.k), []);
  // zombie simulations' params carry no `model` key (J1): the adapter's start, a session's run, a replay, after world
  // levers and postures, and after a pathogen run in the same process; a zombie simulation has no own _pg
  const noModel = (sim, label) => { assert.ok(!Object.prototype.hasOwnProperty.call(sim.params, "model"), label + ": params.model"); assert.ok(!Object.prototype.hasOwnProperty.call(sim, "_pg"), label + ": own _pg"); };
  const pr = plainP(pgScen("covid", "156", 1)).to(30);
  assert.equal(pr.sim.params.model, "pathogen");
  const z0 = A.start(world, scen("lurker", "356", 3));
  noModel(z0.sim, "start");
  const SZ = drive(lurkerPlan(), (S, k) => {
    if (k === 1) { S.issueLive({ kind: "posture", value: "military:1.4", audience: "all", announced: true }); noModel(S.sim, "after a posture"); }
    return 1;
  });
  noModel(SZ.sim, "session");
  noModel(X.replay(A, world, SZ.rec).sim, "replay");
  const SI = drive(planOf({ scenario: scen("sprinter", "076", 1), cell: { kind: "international" }, start: { rule: "chosen", day: 20 }, weeks: 1 }), (S) => {
    S.stage({ role: "emergencies", kind: "world.surveillance", value: 2 }); S.stage({ role: "travel", kind: "world.travelPolicy", value: 3 }); return 1;
  });
  noModel(SI.sim, "after world levers");
  noModel(X.replay(A, world, SI.rec, { skip: X.SKIP_BASELINE }).sim, "a counterfactual");
});

// ------------------------------------------------------------------ P11-X2
const liftedSeen = [];
test("P11-X2. pathogen replay is exact (COVID-like and H1N1-like × 2 seeds), equals an oracle that calls the engine directly, with every engine decision kind (the home's stay-at-home order and the world's stay-at-home policy) and every engine inject kind; the report is byte-identical live and from the record", (t) => {
  for (const [id, pz, seedA, seedB] of FIXTURES_P) for (const [seed, kind] of [[seedA, "country"], [seedB, "international"]]) {
    const S = fixtureRecordP(id, pz, seed, kind), rec = S.rec, label = `${id}/${pz}/${seed} ${kind}`;
    assert.deepEqual({ mode: rec.engine.mode, sim: rec.engine.sim, official: rec.engine.official }, { mode: "pathogen", sim: "5/P1", official: ZOfficial.VERSION }, label);
    assert.deepEqual(Object.keys(rec.plan.scenario.params), [...PX.paramKeys], label + ": the 15 pathogen keys in order");
    assert.equal(rec.plan.scenario.code, PG.encode({ patientZero: pz, params: rec.plan.scenario.params, seed, region: rec.plan.scenario.region }, world), label);
    const text = X.encode(rec);
    assert.deepEqual(text.split("\n").slice(1, 4), [X.USE, X.t("use.disease", null, "en", "pathogen"), X.STAMP], label + ": the record's text: the statement, disease mode's sentence and the stamp");
    const dec = X.decode(text, PCTX);
    assert.ok(dec.record, label + ": " + JSON.stringify(dec.error));
    assert.equal(X.encode(dec.record), text);
    const days = rec.session.turns.map((tn) => tn.day).concat([rec.session.end.day]);
    const r1 = X.replay(PX, world, dec.record), r2 = X.replay(PX, world, dec.record);
    assert.equal(r1.divergence, null, label + ": " + JSON.stringify(r1.divergence));
    assert.equal(r1.error, undefined);
    assert.equal(firstDiffP(r1, r2, days), null, label + ": two replays differ");
    assert.equal(firstDiffP(S, r1, days), null, label + ": the live run and the replay differ");
    const o = oracleP(rec);
    const diff = firstDiffP(o, r1, days);
    assert.equal(diff, null, label + ": the oracle and the replay differ first in " + diff);
    assert.equal(PX.sum(o.sim, o.obs), rec.session.end.sum, label + ": the end sum");
    assert.equal(o.obs._viol, 0, label + ": observer invariant I7");
    assert.deepEqual(X.verify(PX, world, dec.record), { ok: true, divergence: null });
    // the room's news at every boundary: the page's pathogen fog rule (texts included)
    for (const d of days) assert.deepEqual(X.visibleEvents(r1.sim.events, viewP(r1, false), d).map((x) => [x.type, x.key, x.day, x.raw]), pageFogP(r1.sim, r1.obs, d, false), `${label}: news on day ${d}`);
    // the after-action report, live and from the decoded record, with the baseline
    const bl = X.replay(PX, world, rec, { skip: X.SKIP_BASELINE }), br = X.replay(PX, world, dec.record, { skip: X.SKIP_BASELINE });
    const live = X.aar({ adapter: PX, record: rec, exercise: S.result(), baseline: bl }), fromRec = X.aar({ adapter: PX, record: dec.record, exercise: r1, baseline: br });
    assert.equal(X.aarText(live, fmtP), X.aarText(fromRec, fmtP), label + ": the report's text");
    assert.equal(X.aarHTML(live, fmtP, { standalone: true }), X.aarHTML(fromRec, fmtP, { standalone: true }), label + ": the report's page");
    assert.ok(live.reveal.hospital && live.reveal.hospital.n >= 0, label + ": the hospital peak");
    // every order lifted in the exercise (by the standing rules, the world's policy or the home's decision) was public
    const seen = X.visibleEvents(r1.sim.events, viewP(r1, true), r1.sim.day);
    for (const e of r1.sim.events) if (e.type === "lifted") { liftedSeen.push({ label, e }); assert.ok(seen.some((x) => x.e === e && x.day === e.day), `${label}: lifted ${e.key} is visible`); }
  }
  for (const k of ["decision.public:applied", "decision.lock:applied", "decision.air:applied", "decision.border:applied", "decision.world.surveillance:applied",
    "decision.world.cordons:applied", "decision.world.travelPolicy:applied", "decision.world.orders:applied", "answer.req.close:applied", "inject.order:applied",
    "inject.posture:applied", "inject.posture.orders:applied", "inject.import:applied", "inject.coverup:admitted", "inject.coverup:announced", "inject.coverup:neutral"])
    assert.ok(usedP.has(k), "never reached: " + k);
  // orders were lifted by the world's policy (Never) and by the home's decision (Bar orders)
  t.diagnostic(`kinds reached: ${[...usedP.keys()].sort().join(", ")}; lifted orders: ${liftedSeen.length} (${liftedSeen.filter((x) => x.e.data && x.e.data.byOrder).length} by decision)`);
  assert.ok(liftedSeen.length > 0, "a lifted order");
  assert.ok(liftedSeen.some((x) => x.e.data && x.e.data.byOrder), "an order lifted by decision");
  // a changed act names its turn; a changed end names the end
  const base = fixtureRecordP("h1n1", "484", 1, "country").rec;
  const moved = clone(base), j2 = moved.session.turns.findIndex((tn) => tn.acts.some((a) => a.kind === "import" && a.out.applied));
  const t2 = moved.session.turns[j2], t3 = moved.session.turns[j2 + 1];
  t3.acts.unshift(t2.acts.splice(t2.acts.findIndex((a) => a.kind === "import" && a.out.applied), 1)[0]);
  const dv = X.replay(PX, world, moved).divergence;
  assert.ok(dv && dv.turn === t2.k, "moving an act names its turn: " + JSON.stringify(dv));
  const ended = clone(base); ended.session.end.sum = "00000000";
  assert.deepEqual(X.replay(PX, world, ended).divergence, { turn: ended.session.turns[ended.session.turns.length - 1].k, seq: "end" });
  const lockChanged = clone(base), la = lockChanged.session.turns[0].acts.find((a) => a.kind === "lock");
  la.value = "auto";
  assert.equal(X.replay(PX, world, lockChanged).divergence.turn, 2, "a changed stay-at-home order (acting from the next day) is caught at the next week");
  // Reopen and Resume during play on a pathogen exercise rebuild the boundary exactly
  {
    const s = pgScen("h1n1", "484", 1), b = X.begin(PX, world, planOfP({ scenario: s, cell: { kind: "country", home: "484" }, start: { rule: "chosen", day: 32 }, weeks: 3 }), {}), T = b.session;
    T.begin();
    const before = X.replay(PX, world, clone(T.rec));
    assert.ok(T.stage({ role: "health", kind: "lock", value: "on" }).ok);
    assert.ok(T.stage({ role: "border", kind: "air", value: "closed" }).ok);
    T.commit();
    assert.notEqual(firstDiffP(before, T, [32]), null, "the commit changed the run (its overrides)");
    const ro = T.reopen();
    assert.ok(ro.ok, JSON.stringify(ro));
    assert.equal(firstDiffP(before, T, [32]), null, "Reopen restores the boundary exactly");
    T.commit();
    const { until } = T.play(2), atPlay = X.encode(T.rec);
    T.stepTo(until);
    const R = X.resume(PX, world, X.decode(atPlay, PCTX).record);
    assert.ok(R.session, JSON.stringify(R.divergence));
    assert.equal(R.session.phase(), "ready");
    R.session.play(2);
    R.session.stepTo(until);
    assert.equal(firstDiffP(R.session, T, [32, until]), null, "the resumed weeks replay identically");
  }
});

// The package-10 build of src/exercise.js, read from the package-11 plan commit (37edf92, whose src/exercise.js is package
// 10's accepted one) with git show (a read), loaded in this realm as a CommonJS module.
let P10BUILD = null;
function package10Build() {
  if (P10BUILD) return P10BUILD;
  const src = execFileSync("git", ["show", "37edf92:src/exercise.js"], { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 24 });
  const mod = { exports: {} };
  vm.runInThisContext("(function (module) {" + src + "\n})", { filename: "exercise.package10.js" })(mod);
  P10BUILD = mod.exports;
  return P10BUILD;
}
// A short pathogen Country-cell record (H1N1-like from Mexico, seed 1, from day 32, Mexico denying): going public, the
// home's stay-at-home order, an import, then Bar orders.
function pgShort() {
  const plan = planOfP({ scenario: pgScen("h1n1", "484", 1), cell: { kind: "country", home: "484" }, start: { rule: "chosen", day: 32 }, weeks: 2,
    injects: [{ week: 1, kind: "import", key: "242", n: 5 }, { week: 2, kind: "posture", value: "orders:3" }] });
  return driveP(plan, (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) { S.stage({ role: "health", kind: "public", reason: "We know" }); S.stage({ role: "health", kind: "lock", value: "on", reason: "Slow it" }); }
    else S.stage({ role: "health", kind: "lock", value: "off" });
    return 1;
  });
}
// A short pathogen International-cell record (COVID-like from China, seed 2, from day 46): the world's stay-at-home policy.
function pgShortIntl() {
  const plan = planOfP({ scenario: pgScen("covid", "156", 2), cell: { kind: "international" }, start: { rule: "chosen", day: 46 }, weeks: 2 });
  return driveP(plan, (S, k) => { S.stage({ role: "emergencies", kind: "world.orders", value: k === 1 ? 3 : 0 }); return 1; });
}

// ------------------------------------------------------------------ P11-X3
test("P11-X3. the record (J28): (1) the engine block is validated first (engine, not schema); (2) parameters and decision kinds per mode; (3) the P-code check in the adapter's replay; cross-mode refusals; the package-10 build's refusal code", () => {
  const P = pgShort(), prec = P.rec, ptext = X.encode(prec);
  const PI = pgShortIntl(), pirec = PI.rec;
  const Z = lurkerSession(), zrec = Z.rec, ztext = X.encode(zrec);
  for (const r of [prec, pirec]) { const d = X.decode(X.encode(r), PCTX); assert.ok(d.record, JSON.stringify(d.error)); assert.equal(X.verify(PX, world, d.record).ok, true); }
  const code = (txt, ctx) => { const r = X.decode(txt, ctx); assert.ok(r.error, "expected a refusal"); assert.equal(r.error.key, "refuse." + r.error.code); return r.error.code; };
  // (1) the engine block first: a mode this build does not know, another exercise version, a sim version of another form
  // than its mode's, or another version than the adapter's, is "engine", before any key is checked against the mode
  const p1 = clone(prec); p1.engine.sim = "5/P2";
  assert.ok(X.decode(forge(p1)).record, "a later pathogen version decodes without an adapter (the build cannot tell)");
  assert.equal(code(forge(p1), PCTX), "engine");
  const p2 = clone(p1); p2.session.turns[0].acts.find((a) => a.kind === "lock").kind = "lock2";
  assert.equal(code(forge(p2)), "schema", "without an adapter, an unknown kind is a schema refusal");
  assert.equal(code(forge(p2), PCTX), "engine", "with the adapter, the later version is refused first (engine, not schema)");
  const p3 = clone(prec); p3.engine.mode = "flu"; assert.equal(code(forge(p3)), "engine");
  const p4 = clone(prec); p4.engine.sim = "5"; assert.equal(code(forge(p4)), "engine", "a pathogen record with a zombie version");
  const p5 = clone(prec); p5.engine.exercise = "2"; assert.equal(code(forge(p5)), "engine");
  const z1 = clone(zrec); z1.engine.sim = "5/P1"; assert.equal(code(forge(z1)), "engine", "a zombie record with a pathogen version");
  const z2 = clone(zrec); z2.engine.mode = "pathogen"; assert.equal(code(forge(z2)), "engine", "a zombie record relabelled pathogen keeps a zombie version");
  // the package-10 build refuses a pathogen record as "engine" (its decode refuses an unknown mode before anything else);
  // either refusal would be safe (J28 (1)), and this is the one it gives
  const X10 = package10Build(), A10 = X10.adapter(ZSim, ZOfficial);
  assert.equal(X10.decode(ptext).error.code, "engine", "the package-10 build's refusal code for a pathogen record");
  assert.equal(X10.decode(ptext, { adapter: A10, world }).error.code, "engine");
  assert.equal(X10.decode(X.encode(pirec)).error.code, "engine");
  // (2) per-mode validation: a zombie record carrying world.orders, lock or a pathogen parameter is refused (schema), and
  // so is a pathogen record carrying a zombie parameter or missing one of its own
  const SI = drive(planOf({ scenario: scen("sprinter", "076", 1), cell: { kind: "international" }, start: { rule: "chosen", day: 20 }, weeks: 1 }), (S) => {
    S.stage({ role: "emergencies", kind: "world.surveillance", value: 2 }); return 1;
  });
  const zi = clone(SI.rec), za = zi.session.turns[0].acts.find((a) => a.kind === "world.surveillance");
  za.kind = "world.orders"; za.value = 2;
  assert.equal(code(forge(zi)), "schema", "a zombie record with world.orders");
  assert.equal(code(forge(zi), CTX), "schema");
  const zl = clone(zrec), zla = zl.session.turns[0].acts.find((a) => a.kind === "air");
  zla.kind = "lock"; zla.value = "on"; zla.role = "health";
  assert.equal(code(forge(zl)), "schema", "a zombie record with lock");
  const zs = clone(zrec); zs.session.staged = [{ role: "health", kind: "lock", value: "on" }];
  assert.equal(code(forge(zs)), "schema", "a zombie record with lock staged");
  const zp = clone(zrec); zp.plan.scenario.params.R0 = 2.2; assert.equal(code(forge(zp)), "schema", "a zombie record with a pathogen key");
  const zo = clone(zrec); zo.plan.injects.push({ id: "p1", week: 2, kind: "posture", value: "orders:2", audience: "all", announced: true });
  assert.equal(code(forge(zo)), "schema", "a zombie posture on the orders lever");
  const pz1 = clone(prec); pz1.plan.scenario.params.beta0 = 0.55; assert.equal(code(forge(pz1)), "schema", "a pathogen record with a zombie key");
  assert.equal(code(forge(pz1), PCTX), "schema");
  const pz2 = clone(prec); delete pz2.plan.scenario.params.orders; assert.equal(code(forge(pz2)), "schema", "a pathogen record missing a key");
  const pz3 = clone(prec); pz3.plan.scenario.params.R0 = 2.25; assert.equal(code(forge(pz3), PCTX), "schema", "a pathogen parameter off its steps");
  // the pathogen kinds decode in a pathogen record, Country and International
  assert.ok(X.decode(forge(clone(prec))).record && X.decode(forge(clone(pirec)), PCTX).record);
  // the zombie session and adapter offer neither pathogen kind
  const zb = X.begin(A, world, lurkerPlan(), {}).session;
  zb.begin();
  assert.deepEqual(zb.stage({ role: "health", kind: "lock", value: "on" }), { ok: false, reasonKey: "desk.notStaged" });
  const zbi = X.begin(A, world, planOf({ scenario: scen("sprinter", "076", 1), cell: { kind: "international" }, start: { rule: "chosen", day: 20 }, weeks: 1 }), {}).session;
  zbi.begin();
  assert.deepEqual(zbi.stage({ role: "emergencies", kind: "world.orders", value: 2 }), { ok: false, reasonKey: "desk.notStaged" });
  assert.deepEqual(zb.issueLive({ kind: "posture", value: "orders:2", audience: "all", announced: true }), { error: { reasonKey: "refuse.inject" } }, "a zombie Country cell's posture on orders");
  assert.deepEqual(A.apply(zb.sim, zb.obs, { t: "decision", kind: "lock", key: UAE, value: "on" }, { cell: { kind: "country", home: UAE } }), {}, "the zombie adapter applies no pathogen kind");
  // (3) the P-code check in the adapter's replay: a record whose code is not its scenario's PATHOGEN.encode decodes without
  // the world, is refused with it (schema), and the adapter's replay refuses it before its run starts
  for (const other of [pgScen("h1n1", "484", 9).code, pgScen("covid", "484", 1).code, scen("lurker", "484", 1).code]) {
    const pc = clone(prec); pc.plan.scenario.code = other;
    const t1 = forge(pc), d0 = X.decode(t1);
    assert.ok(d0.record, "decodes without the world");
    const e1 = X.decode(t1, PCTX).error;
    assert.deepEqual([e1.code, e1.detail], ["schema", "scenario code"]);
    const rp = X.replay(PX, world, d0.record);
    assert.deepEqual(rp.error, { code: "schema", key: "refuse.schema", detail: "scenario code" });
    assert.deepEqual(rp.divergence, { turn: 0, seq: "schema" });
    assert.equal(rp.sim, null, "no run was started");
    assert.equal(X.verify(PX, world, d0.record).ok, false);
    assert.ok(X.resume(PX, world, d0.record).divergence);
  }
  // cross-mode refusals (engine): decode with the other mode's adapter, replay, verify, resume, compare
  assert.equal(code(ptext, CTX), "engine", "a pathogen record and the zombie adapter");
  assert.equal(code(ztext, PCTX), "engine", "a zombie record and the pathogen adapter");
  const pd = X.decode(ptext).record, zd = X.decode(ztext).record;
  for (const [Ad, r] of [[A, pd], [PX, zd]]) {
    const rp = X.replay(Ad, world, r);
    assert.deepEqual(rp.error, { code: "engine", key: "refuse.engine", detail: "version" });
    assert.deepEqual(rp.divergence, { turn: 0, seq: "engine" });
    assert.equal(X.verify(Ad, world, r).ok, false);
    assert.ok(X.resume(Ad, world, r).divergence);
  }
  assert.deepEqual(X.compare([zrec, prec]).cells[1].reasonKey, "refuse.engine");
  // and each mode's own records still replay through their own adapter
  assert.equal(X.replay(A, world, zd).divergence, null);
  assert.equal(X.replay(PX, world, pd).divergence, null);
  // canonical(part, type, mode): a pathogen scenario is canonical in its mode only
  assert.equal(X.canonical(prec.plan.scenario, "scenario", "pathogen"), JSON.stringify(prec.plan.scenario));
  assert.throws(() => X.canonical(prec.plan.scenario, "scenario"), (e) => e && e.code === "schema" && /unknown parameter/.test(e.detail));
});

// ------------------------------------------------------------------ P11-X4
test("P11-X4. adapter.terms and the extended ban list: the pathogen wording from STRINGS keyed by mode; every string a pathogen session can show says no banned word, no forecasting word and (before the reveal) no disease's name; the stamp on briefs, reports and the record's text; the zombie wording unchanged", () => {
  const T = PX.terms, W = T.words;
  assert.equal(T.mode, "pathogen");
  assert.equal(T.stamp, "Illustrative scenario: not a forecast");
  assert.equal(X.STAMP, T.stamp);
  assert.deepEqual({ ...W }, { active: "active cases", activeHelp: "people infected now, ill or not", victims: "people infected", strain: "disease", patientZero: "first infections",
    lockdown: "Stay at home", imports: "imported cases enter as infected people" });
  assert.deepEqual([...T.ban], ["zombie", "region", "bite", "bitten", "undead", "attack", "martial law", "patient zero", "strain", "humans left", "in hiding"]);
  assert.equal(A.terms.mode, "zombie");
  assert.equal(A.terms.stamp, null);
  assert.deepEqual({ ...A.terms.words }, { active: "active cases", activeHelp: "the infected at large and the bitten under watch", victims: "victims", strain: "strain",
    patientZero: "patient zero", lockdown: "Martial law", imports: "imported cases enter as bitten people" });
  assert.deepEqual([...A.terms.ban], ["zombie", "region"]);
  assert.ok(Object.isFrozen(T) && Object.isFrozen(T.words) && Object.isFrozen(T.ban));
  // STRINGS keyed by mode: each pathogen key is a key of STRINGS.en, with the same placeholders and another value
  const EN = X.STRINGS.en, PGS = X.STRINGS.pathogen.en, PHR = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
  assert.ok(Object.isFrozen(PGS) && Object.keys(PGS).length >= 30);
  const phs = (v) => [...v.matchAll(PHR)].map((m) => m[1]).sort();
  for (const k of Object.keys(PGS)) {
    assert.ok(Object.prototype.hasOwnProperty.call(EN, k), k + " is a key of STRINGS.en");
    assert.deepEqual(phs(PGS[k]), phs(EN[k]), k + " keeps its placeholders");
    assert.notEqual(PGS[k], EN[k], k);
  }
  // t in each mode: the mode's value first, else STRINGS.en's; zombie mode (no mode) exactly as before
  for (const k of Object.keys(EN)) {
    assert.equal(X.t(k), EN[k], k);
    assert.equal(X.t(k, null, "en", "zombie"), EN[k], k);
    assert.equal(T.t(k), Object.prototype.hasOwnProperty.call(PGS, k) ? PGS[k] : EN[k], k);
    assert.equal(X.t(k, null, "en", "pathogen"), T.t(k), k);
  }
  assert.equal(T.t("desk.play", { n: 3 }), "Play 3 weeks");
  assert.equal(T.t("no.such.key"), "no.such.key");
  assert.ok(T.t("vocab.active", null, "pseudo").includes(PGS["vocab.active"]) && T.t("vocab.active", null, "pseudo").startsWith(ch(0x27E6)));
  assert.equal(X.t("vocab.active", null, "pathogen"), EN["vocab.active"], "a mode is not a locale");
  // every value a pathogen session can show (STRINGS.en with the overrides): no banned word (placeholders aside), never
  // "victims", no forecasting word ("forecast" only as "not a forecast"), and no disease's name (D23: the strings carry
  // none, so nothing before the reveal names the disease)
  const DISEASE = /covid|h1n1|influenza|\bflu\b|sars|mpox|monkeypox/i;
  const forecasting = (s) => /prediction|projection|futures/i.test(s) || /forecast/i.test(s.replace(/not (a )?forecast(ing)?/gi, ""));
  const scanTemplate = (k, v) => {
    const sv = stripPh(v);
    assert.deepEqual(banHits(sv, T.ban), [], k + ": a banned word");
    assert.ok(!/victim/i.test(sv), k + ": victims");
    assert.ok(!forecasting(sv), k + ": a forecasting word");
    assert.ok(!DISEASE.test(sv), k + ": a disease's name");
  };
  for (const k of Object.keys(EN)) scanTemplate(k, T.t(k));
  for (const [k, v] of Object.entries(W)) scanTemplate("words." + k, v);
  scanTemplate("STAMP", X.STAMP);
  scanTemplate("USE", X.USE);
  // the inject wording (plan section 6.7)
  const P = pgShort(), cell = P.rec.plan.cell;
  const say1 = (act) => X.actText(act, { plan: P.rec.plan, fmt: fmtP }).text;
  assert.equal(say1({ t: "inject", kind: "leak", key: "076", live: true, announced: true, out: { fig: 1200, asOf: 40, src: "field" } }), `Aid workers in ${fmt.name("076")} estimate about 1200 people infected`);
  assert.equal(say1({ t: "inject", kind: "import", key: "242", live: true, announced: true, out: { applied: true } }), `Unconfirmed reports of infected travellers arriving in ${fmt.name("242")}`);
  assert.equal(say1({ t: "inject", kind: "coverup", key: "076", live: true, announced: true, out: { applied: false, branch: "neutral" } }), `Reports of an unreported outbreak in ${fmt.name("076")}; the government denies them`);
  assert.equal(X.actText({ t: "inject", kind: "coverup", key: "076", live: true, announced: true, out: { applied: false, branch: "neutral" } }, { plan: P.rec.plan, fmt }).text,
    `Reports of hidden attacks in ${fmt.name("076")}; the government denies them`, "the zombie line is unchanged");
  // every string a pathogen session shows, filled: a Country cell (COVID-like from China, seed 1, from day 40) with every
  // kind of act, and an International cell, at every boundary: each role's brief (with the stamp), the room's lines, the
  // facilitator's notes and the desk's levers; then the report (text and page, with every on-demand section) and the
  // rehearsal's sayings. Place names may say "region", so the filled texts are scanned without it.
  const shown = [], before = [];
  const banFilled = T.ban.filter((w) => w !== "region");
  const collect = (S) => {
    const day = S.sim.day, items = S.turn().acts.map((a) => X.actText(a, { plan: S.rec.plan, fmt: fmtP })).filter(Boolean);
    for (const a of S.turn().acts) { const nt = X.facNote(a, { fmt: fmtP }); if (nt) before.push(nt); }
    for (const it of items) before.push(it.text);
    const c = S.rec.plan.cell;
    for (const role of X.ROLES[c.kind]) {
      const pub = PX.pub(S.sim, S.obs, day, { cell: c, fmt: fmtP });
      assert.equal(pub.mode, "pathogen");
      const b = X.brief(pub, { role, items, fmt: fmtP });
      assert.equal(b.stamp, X.STAMP, "the brief carries the stamp");
      for (const sec of b.sections) before.push(sec.heading || "", sec.note || "", ...(sec.rows || []).flatMap((r) => [r.label, r.value, r.note || ""]), ...(sec.items || []).map((x) => x.text));
      for (const l of PX.levers(c.kind, role)) before.push(T.t(l.labelKey), T.t(l.helpKey), ...(l.values || []).map((v) => v.label || T.t(v.labelKey)));
    }
  };
  const sc = pgScen("covid", "156", 1);
  const plan = planOfP({ scenario: sc, cell: { kind: "country", home: "156" }, start: { rule: "chosen", day: 40 }, weeks: 3,
    injects: [{ week: 1, kind: "leak", key: "156" }, { week: 1, kind: "silence", key: "076" }, { week: 1, kind: "import", key: "242", n: 4, src: "156" },
      { week: 2, kind: "coverup", key: "076" }, { week: 2, kind: "order", key: "840", value: "air:closed" }, { week: 2, kind: "posture", value: "orders:3" },
      { week: 3, kind: "news", text: "Hospitals report unusual admissions", truth: "true" }] });
  const S = driveP(plan, (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) {
      S.stage({ role: "health", kind: "public", reason: "We know" }); S.stage({ role: "health", kind: "lock", value: "on" }); S.stage({ role: "border", kind: "air", value: "closed" });
      S.stage({ role: "foreign", kind: "req.share", key: "410" }); S.stage({ role: "foreign", kind: "req.close", key: "392", value: "air" });
    } else if (k === 2) {
      for (const r of S.requests().values()) if (r.state === "pending" && r.act.kind === "req.close") S.answer(r.act.seq, "agree");
      S.issueLive({ kind: "coverup", key: "156", audience: "all", announced: true });
      S.stage({ role: "health", kind: "lock", value: "off" });
    }
    collect(S);
    return 1;
  });
  const SI = driveP(planOfP({ scenario: pgScen("covid", "156", 2), cell: { kind: "international" }, start: { rule: "chosen", day: 46 }, weeks: 2 }), (S, k) => {
    S.stage({ role: "emergencies", kind: "world.orders", value: k === 1 ? 3 : 0 }); S.stage({ role: "travel", kind: "world.travelPolicy", value: 2 });
    collect(S);
    return 1;
  });
  for (const s of before) {
    assert.deepEqual(banHits(s, banFilled), [], "a banned word in: " + s);
    assert.ok(!/victim/i.test(s) && !forecasting(s), "wording in: " + s);
    assert.ok(!DISEASE.test(s), "a disease's name before the reveal: " + s);
  }
  assert.ok(before.length > 200, "strings scanned: " + before.length);
  for (const R of [S, SI]) {
    const rec = R.rec, bl = X.replay(PX, world, rec, { skip: X.SKIP_BASELINE });
    const dseq = rec.session.turns[0].acts.find((a) => a.t === "decision" && a.effect === "engine").seq;
    // "What happened next" runs to the engine's outcome, as the page's button does (src/app.js, ex-aar-next)
    const next = X.continuation(PX, R.result());
    while (!PX.now(next.sim).outcome) PX.step(next.sim, next.obs);
    const rep = X.aar({ adapter: PX, record: rec, exercise: R.result(), baseline: bl, loo: [{ seq: dseq, result: X.replay(PX, world, rec, { skip: X.skipOne(dseq) }) }],
      compare: X.compare([rec, rec], { verified: [true, true] }), next });
    const txt = X.aarText(rep, fmtP), html = X.aarHTML(rep, fmtP, { standalone: true });
    shown.push(txt, html.replace(/<[^>]*>/g, " "));
    nextAgreesP(next, rep, txt, html);
    const lines = txt.split("\n");
    assert.equal(lines[2], X.STAMP, "the report's text: the stamp after the title");
    assert.ok(lines.filter((l) => l === X.STAMP).length === 2, "and in its footer");
    assert.ok(html.includes('<p class="ex-stamp">' + X.STAMP + "</p>") && html.includes(".ex-stamp{"), "the report's page carries the stamp");
    // the intended-use statement says the virus is fictional: in pathogen mode disease mode's sentence follows it, in the
    // text (the second paragraph and the footer's end) and on the page (header and footer)
    const NOTE = X.t("use.disease", null, "en", "pathogen");
    assert.deepEqual(lines.slice(4, 7), [X.USE, NOTE, ""], "the report's text: the statement, then disease mode's sentence");
    assert.ok(txt.trimEnd().endsWith(X.USE + "\n" + NOTE), "and the footer ends with both");
    assert.equal(html.split('<p class="ex-use">' + X.USE + '</p><p class="ex-use">' + NOTE + "</p>").length - 1, 2, "the report's page: both, in its header and its footer");
    // (R-T round 5, SHOULD: on the last day played the figure is the highest so far and still rising, never "at the peak";
    // P11-X4f)
    const hp = rep.reveal.hospital;
    assert.ok(hp && hp.n > 0 && txt.includes(hp.day === rep.header.end ? `Needing hospital care worldwide on day ${hp.day}, the last day played (no limit on beds): ` : "Needing hospital care worldwide at the peak (no limit on beds): "), "the hospital peak");
    // R-T step 9, round 3: the reveal's gaps name imported cases and infections acquired there, under a heading that
    // claims no gap, with no count beside a plural noun; no line of the report says "1 cases", "1 people" or "1 deaths"
    const gl = lines.filter((l) => l.includes("reported cases, imported ones included: "));
    assert.ok(gl.length > 0 && lines.includes("Reported cases against infections acquired there, by country") && !lines.includes("The largest gaps"), "the gaps");
    assert.ok(gl.every((l) => /^.+: reported cases, imported ones included: [^;]+; infections acquired there, in truth: \S+$/.test(l)), "each gap: " + gl[0]);
    assert.ok(!/\b1 (cases|people|deaths|active cases|countries)\b/.test(txt), "a count of 1 beside a plural noun");
    assert.ok(!txt.includes("Countries fallen"), "no fallen line in pathogen mode");
    assert.deepEqual(X.encode(rec).split("\n").slice(1, 4), [X.USE, NOTE, X.STAMP], "the record's text: the statement, disease mode's sentence and the stamp");
  }
  // The hospital peak never prints a day that never came (package 10's rule, P10-8: "never", never "day -1"; R-X's round
  // on package 11): a quiet week of COVID-like from China in an International cell from day 0, and of H1N1-like from Mexico
  // in a Country cell from day 3, ends before anyone is in hospital, so the line names the end day instead, in the text,
  // the page and the record's report. A peak that rounds to nobody is worded the same way; a peak of one is "1 person".
  {
    const quiet = (sc, cell, day) => driveP(planOfP({ scenario: sc, cell, start: { rule: "chosen", day }, weeks: 1 }), () => 1);
    for (const [sc, cell, day] of [[pgScen("covid", "156", 1), { kind: "international" }, 0], [pgScen("h1n1", "484", 1), { kind: "country", home: "484" }, 3]]) {
      const R = quiet(sc, cell, day), rep = X.aar({ adapter: PX, record: R.rec, exercise: R.result() }), E = rep.header.end, label = `${sc.code} from day ${day}`;
      assert.equal(E, day + CAD, label);
      assert.deepEqual(rep.reveal.hospital, { n: 0, day: -1 }, label + ": nobody in hospital by the end");
      const dec = X.decode(X.encode(R.rec), PCTX).record, fromRec = X.aar({ adapter: PX, record: dec, exercise: X.replay(PX, world, dec) });
      const txt = X.aarText(rep, fmtP), html = X.aarHTML(rep, fmtP, { standalone: true });
      assert.equal(X.aarText(fromRec, fmtP), txt, label + ": the record's report");
      assert.equal(X.aarHTML(fromRec, fmtP, { standalone: true }), html, label + ": the record's page");
      for (const x of [txt, html, X.aarHTML(rep, fmtP)]) {
        assert.ok(!/\bday (never|-1)\b/.test(x) && !x.includes("day -1"), label + ": a day that never came is never a day");
        assert.ok(x.includes(`Nobody worldwide needed hospital care by day ${E}.`), label + ": the hospital line names the end day");
        assert.ok(!x.includes("hospital care at the peak"), label + ": no peak");
      }
      shown.push(txt, html.replace(/<[^>]*>/g, " "));
    }
    // COVID-like from day 7: the first person in hospital is on day 8
    const R1 = quiet(pgScen("covid", "156", 1), { kind: "international" }, 7), r1 = X.aar({ adapter: PX, record: R1.rec, exercise: R1.result() });
    assert.deepEqual(r1.reveal.hospital, { n: 1, day: 8 });
    const t1 = X.aarText(r1, fmtP);
    assert.ok(t1.includes("Needing hospital care worldwide at the peak (no limit on beds): 1 person, on day 8") && !/\b1 people\b/.test(t1), "one person");
    // the line from the report's data alone: a peak that rounds to nobody, and many people (the page's count format)
    const lineOf = (hp, f = fmtP) => X.aarText({ ...r1, reveal: { ...r1.reveal, hospital: hp } }, f).split("\n").find((l) => /hospital/.test(l));
    assert.equal(lineOf({ n: 0, day: 14 }), `Nobody worldwide needed hospital care by day ${r1.header.end}.`);
    assert.equal(lineOf({ n: 12345, day: 120 }), "Needing hospital care worldwide at the peak (no limit on beds): 12345 people, on day 120");
    assert.equal(lineOf({ n: 12345, day: 120 }, { ...fmtP, count: (x) => Math.round(x).toLocaleString("en") }), "Needing hospital care worldwide at the peak (no limit on beds): 12,345 people, on day 120");
    assert.equal(lineOf({ n: 2, day: 9 }), "Needing hospital care worldwide at the peak (no limit on beds): 2 people, on day 9");
  }
  const f = X.rehearse(PX, world, plan);
  for (const w of f.warnings.concat(f.refused, f.unsupported.map((u) => ({ key: u.reasonKey })))) shown.push(X.say(w, fmtP));
  for (const s of shown) {
    assert.deepEqual(banHits(s, banFilled), [], "a banned word in the report or rehearsal");
    assert.ok(!/victim/i.test(s), "victims in the report");
    assert.ok(!forecasting(s), "a forecasting word in the report");
    assert.ok(!/\bsurvived\b/i.test(s), "the engine's outcome type (survived) in the report");
  }
  // the zombie mode keeps its words and carries no stamp
  const ZS = lurkerSession(), zpub = A.pub(ZS.sim, ZS.obs, ZS.sim.day, { cell: ZS.rec.plan.cell, fmt });
  assert.equal(zpub.mode, undefined);
  assert.equal(X.brief(zpub, { role: "health", items: [], fmt }).stamp, undefined);
  const zt = X.aarText(X.aar({ adapter: A, record: ZS.rec, exercise: ZS.result() }), fmt);
  assert.ok(!zt.includes(X.STAMP) && zt.includes("Countries fallen") && !zt.includes("In hospital") && !zt.includes("hospital care"));
  assert.ok(!X.encode(ZS.rec).includes(X.STAMP));
  const zNote = X.t("use.disease");
  assert.ok(!zt.includes(zNote) && !X.encode(ZS.rec).includes(zNote) && !X.aarHTML(X.aar({ adapter: A, record: ZS.rec, exercise: ZS.result() }), fmt).includes(zNote),
    "no disease-mode sentence in zombie mode's report or record");
  // the three ends of "What happened next" (R-X's M1), each worded as the engine words it: custom diseases on the in-sample
  // presets (EF-18), the room playing two quiet weeks of a Country cell. H1N1-like at R0 1.1 dies out (contained on day
  // 105, far below 1% of the world ever infected); at R0 6, with travel unrestricted and no stay-at-home orders, it burns
  // out (the epidemic is over on day 283, nearly everyone infected: the engine's type is "contained"); COVID-like is still
  // spreading on day 730 (the engine's type is "survived").
  const ends = [];
  for (const [want, sc, start] of [["contained", pgScen("h1n1", "484", 1, { R0: 1.1 }), 40], ["over", pgScen("h1n1", "484", 1, { R0: 6, travelPolicy: 0, orders: 0 }), 20],
    ["spreading", pgScen("covid", "156", 1), 40]]) {
    assert.ok(["custom", "covid", "h1n1"].includes(PG.presetOf(sc.params)), "an in-sample disease (EF-18)");
    const R = driveP(planOfP({ scenario: sc, cell: { kind: "country", home: sc.pz }, start: { rule: "chosen", day: start }, weeks: 2 }), () => 1);
    const next = X.continuation(PX, R.result());
    while (!PX.now(next.sim).outcome) PX.step(next.sim, next.obs);
    const rep = X.aar({ adapter: PX, record: R.rec, exercise: R.result(), next });
    const txt = X.aarText(rep, fmtP), html = X.aarHTML(rep, fmtP, { standalone: true });
    assert.equal(nextAgreesP(next, rep, txt, html), want, want);
    assert.ok(!/\((survived|fell)\)/.test(txt + html), "no engine type in the report's words");
    ends.push([want, next.sim.outcome.type, next.sim.outcome.day]);
  }
  assert.deepEqual(ends, [["contained", "contained", 105], ["over", "contained", 283], ["spreading", "survived", 730]]);
  // the adapter's rule is the engine's (src/sim.js, pgOutcomeText): "contained" with at most CONTAINED_FRAC of W0 ever
  // infected, "over" with more, "spreading" for any other type; the zombie adapter's now() is package 10's (no word)
  assert.equal(X._internal.PG_CONTAINED_FRAC, PG.CONSTANTS.CONTAINED_FRAC);
  const lim = PG.CONSTANTS.CONTAINED_FRAC * world.W0;
  const ended = (type, ever) => ({ day: 300, params: { maxDays: 730 }, world: { W0: world.W0 },
    outcome: { type, day: 300, summary: { humansStart: world.W0, pathogen: { everInfected: ever } } } });
  const wordOf = (type, ever) => PX.now(ended(type, ever)).outcome.word;
  assert.deepEqual([wordOf("contained", 0), wordOf("contained", lim), wordOf("contained", lim + 1), wordOf("survived", 0), wordOf("fell", lim + 1)],
    ["contained", "contained", "over", "spreading", "spreading"]);
  assert.deepEqual(PX.now(ended("contained", lim + 1)), { day: 300, outcome: { type: "contained", day: 300, word: "over" }, maxDays: 730 });
  assert.deepEqual(A.now(ended("contained", lim + 1)), { day: 300, outcome: { type: "contained", day: 300 }, maxDays: 730 }, "the zombie adapter's now()");
  assert.deepEqual(PX.now({ day: 3, params: { maxDays: 730 }, outcome: null }), { day: 3, outcome: null, maxDays: 730 }, "a run going on");
  // the words come from STRINGS (pathogen-only keys of STRINGS.en, as rv.hospital is), and say no banned word
  assert.deepEqual(["aar.next.spreading", "aar.next.contained", "aar.next.over"].map((k) => T.t(k)), ["still spreading", "contained", "the epidemic is over"]);
});

// ------------------------------------------------------------------ P11-X4 (R-T step 9, round 3)
// R-T's third walk-through (plan step 9) on the report's and the decisions' words in disease mode, wording only (STRINGS'
// pathogen overrides; zombie mode's table unchanged): the hospital peak "needing hospital care (no limit on beds)"; the
// gaps naming imported cases and infections acquired there, under a heading that claims no gap; the late announcements
// as the delay they were ("announced its outbreak N days after detecting it", never "denied"); no count beside a plural
// noun ("1 cases", "1 people", "1 active cases", "1 countries"); the intended-use sentence that follows package 10's
// statement opening "Unlike the fictional virus above".
test("P11-X4 (R-T step 9, round 3). the pathogen report's and decisions' wording: hospital care with no limit on beds, gaps of imported cases against infections acquired there, late announcements without accusation, no count beside a plural noun, and the intended-use sentence after the statement", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  assert.equal(T("rv.hospital", { n: 1, count: "1", day: 8 }), "Needing hospital care worldwide at the peak (no limit on beds): 1 person, on day 8");
  assert.equal(T("rv.hospital", { n: 6980, count: "6.98K", day: 120 }), "Needing hospital care worldwide at the peak (no limit on beds): 6.98K people, on day 120");
  assert.equal(T("rv.hospitalNone", { day: 101 }), "Nobody worldwide needed hospital care by day 101.");
  assert.equal(T("rv.gaps"), "Reported cases against infections acquired there, by country");
  assert.equal(T("rv.gap", { Country: "Hong Kong", rep: "1", tru: "0" }), "Hong Kong: reported cases, imported ones included: 1; infections acquired there, in truth: 0");
  assert.equal(T("rv.homeCases", { rep: "12", day: 98, tru: "1" }), "Cases reported as of day 98, imported ones included: 12; infections acquired there, in truth: 1");
  assert.equal(T("rv.homeCasesNone", { tru: "1" }), "Cases: no report yet; infections acquired there, in truth: 1");
  // (R-T round 2: the silent countries' figure is the infections acquired in them; P11-X4c)
  assert.equal(T("rv.silent", { n: 3, v: "1" }), "Countries that never announced: 3; infections acquired in them: 1");
  assert.equal(T("rv.coverups"), "Outbreaks announced after detection");
  assert.equal(T("rv.coverup", { Country: "China", n: 4 }), "China announced its outbreak 4 days after detecting it");
  assert.equal(T("rv.coverup", { Country: "China", n: 1 }), "China announced its outbreak 1 day after detecting it");
  // (R-T round 4: the reported figure named as the estimate it is; P11-X4e)
  assert.equal(T("aar.dec.seen", { rep: "0", asOf: 92, act: "1" }), "Seen: active cases as of day 92 (reported estimate): 0. Active cases in truth that day: 1.");
  assert.equal(T("aar.dec.seenNone", { act: "1" }), "Seen: no report yet. Active cases in truth that day: 1.");
  assert.equal(T("aar.dec.seenIn", { country: "Spain", rep: "0", asOf: 92, act: "1" }), "Seen in Spain: active cases as of day 92 (reported estimate): 0. Active cases in truth that day: 1.");
  assert.equal(T("aar.dec.seenNoneIn", { country: "Spain", act: "1" }), "Seen in Spain: no report yet. Active cases in truth that day: 1.");
  assert.equal(T("aar.dec.seenWorld", { rep: "1", victims: "5" }), "Seen: reported cases worldwide: 1. People infected in truth by that day: 5."); // (final review: "by that day")
  assert.equal(T("prompt.world", { n: 1 }), "Countries that never announced their outbreaks, worldwide: 1. What could the room have known about them, and when?");
  // no pathogen template of these puts a count beside a plural noun, or accuses a named state
  for (const k of ["rv.hospital.other", "rv.hospitalNone", "rv.gaps", "rv.gap", "rv.homeCases", "rv.homeCasesNone", "rv.silent", "rv.coverups", "rv.coverup.one", "rv.coverup.other",
    "aar.dec.seen", "aar.dec.seenNone", "aar.dec.seenIn", "aar.dec.seenNoneIn", "aar.dec.seenWorld", "prompt.world"]) {
    const v = X.STRINGS.pathogen.en[k];
    assert.ok(typeof v === "string", k + " has a pathogen value");
    assert.ok(!/\{(rep|tru|act|n|v|victims)\} (cases|people|active|countries|deaths|infections)\b/.test(v), k + ": " + v);
    assert.ok(!/\b(den(y|ies|ied|ial)|cover-up|in hospital)\b/i.test(v), k + ": " + v);
  }
  // zombie mode's words are package 10's
  assert.equal(X.t("rv.coverup", { Country: "China", n: 4 }), "China denied for 4 days");
  assert.equal(X.t("rv.gaps"), "The largest gaps");
  assert.equal(X.t("aar.dec.seen", { rep: "0", asOf: 92, act: "1" }), "Seen: 0 reported active cases as of day 92. True that day: 1 active cases.");
  // the sentence after the intended-use statement says the disease, unlike the statement's virus, is modelled on a real one
  assert.equal(X.t("use.disease"), "Unlike the fictional virus above, the disease in disease mode is modelled on published estimates for a real disease; its values are illustrative, and a run is a scenario, not a forecast of that disease.");
  assert.ok(X.USE.includes("Its virus is fictional"), "package 10's statement is unchanged");
});

// ------------------------------------------------------------------ P11-X4b (R-T step 9, round 4)
// R-T's fourth walk-through: the report's week-by-week table set "True active" (imported cases included) beside "People
// infected (true)" (those who caught it in the country, V = pop0 - S - R), so the SARS-like report's Singapore cell read
// "True active 1 | People infected (true) 0" and the mpox-like one's Spain cell "1 | 0". The country's figure is named for
// what it counts wherever the report gives it (the column, the decision's leave-one-out, the baseline, what happened
// next); the world's figures, which have no imports, keep "people infected". Zombie mode's words are package 10's.
test("P11-X4b (R-T step 9, round 4). the pathogen report names a country's infected in truth as infections acquired there (column, leave-one-out, baseline, what happened next); the world's keep people infected; zombie mode unchanged", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  assert.equal(T("aar.col.victims"), "Infections acquired there (true)");
  assert.equal(T("aar.col.act"), "True active", "the active column beside it is the desk's (imports included)");
  assert.equal(T("aar.dec.loo", { country: "Singapore", v: "40", day: 70, w: "12" }),
    "In one replay without this order, Singapore had 40 infections acquired there by day 70, against 12 in this run. One replay differs by luck as well as by the order, so this alone does not show what the order did.", "package 14, ER-12");
  assert.equal(T("aar.base.victims", { country: "Spain", day: 98, a: "3", b: "1" }), "Infections acquired in Spain by day 98: 3 in the baseline, 1 in this exercise.");
  assert.equal(T("aar.next.home", { Country: "Spain", n: "7" }), "Spain had 7 infections acquired there.");
  // the world's (no imports at the world's scale) keep "people infected"
  assert.equal(T("aar.col.worldVictims"), "World people infected (true)");
  assert.equal(T("aar.base.world", { day: 98, a: "3", b: "1" }), "People infected worldwide by day 98: 3 in the baseline, 1 in this exercise.");
  assert.equal(T("aar.next.world", { n: "7" }), "The world had 7 people infected.");
  // the same placeholders as STRINGS.en's, no banned word, no count beside a plural noun
  for (const k of ["aar.col.victims", "aar.dec.loo", "aar.base.victims", "aar.next.home"]) {
    const v = X.STRINGS.pathogen.en[k], z = X.STRINGS.en[k];
    assert.deepEqual([...v.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), [...z.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), k);
    for (const w of X.BAN.pathogen) assert.ok(!new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(v), k + " says " + w);
    assert.ok(!/\bpeople infected\b/.test(v), k + ": " + v);
  }
  // zombie mode's words are package 10's
  assert.equal(X.t("aar.col.victims"), "True victims");
  assert.equal(X.t("aar.base.victims", { country: "Spain", day: 98, a: "3", b: "1" }), "Victims in Spain by day 98: 3 in the baseline, 1 in this exercise.");
  assert.equal(X.t("aar.dec.loo", { country: "Spain", v: "40", day: 70, w: "12" }), "In one replay without this order, Spain had 40 victims by day 70, against 12 in this run. One replay differs by luck as well as by the order, so this alone does not show what the order did.", "package 14, ER-12: reworded in both modes");
});

// ------------------------------------------------------------------ P11-X4c (R-T round 2)
// R-T's round-2 walk-through: two report lines still set a country's imported cases against the infections acquired there.
// The SARS-like reveal's "Countries that never announced: 1; people infected in them: 0" sat below "Singapore … Active
// cases: 0 reported, 1 true" (the silent country's figure is V, the infections acquired there, and Singapore's one case was
// imported); the mpox-like baseline's "First true infection in Spain: day 35 in the baseline, day 35 in this exercise."
// sat above "Infections acquired in Spain by day 55: 0 in the baseline, 0 in this exercise." (day 35 is when an infected
// traveller arrived). Each line now names what it counts; zombie mode's words are package 10's.
test("P11-X4c (R-T round 2). the pathogen report's silent countries count the infections acquired in them, and a country's first day is when infection first reached it, an imported case or not; zombie mode unchanged", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  assert.equal(T("rv.silent", { n: 1, v: "0" }), "Countries that never announced: 1; infections acquired in them: 0");
  assert.equal(T("aar.base.first", { country: "Spain", a: "day 35", b: "day 35" }), "Infection first reached Spain (an imported case or not): day 35 in the baseline, day 35 in this exercise.");
  assert.equal(T("fact.homeFirst", { country: "Spain", day: 35 }), "Infection first reached Spain: day 35");
  for (const k of ["rv.silent", "aar.base.first", "fact.homeFirst"]) {
    const v = X.STRINGS.pathogen.en[k], z = X.STRINGS.en[k];
    assert.ok(typeof v === "string", k + " has a pathogen value");
    assert.deepEqual([...v.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), [...z.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), k);
    for (const w of X.BAN.pathogen) assert.ok(!new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(v), k + " says " + w);
    assert.ok(!/\b(people infected|first true infection)\b/i.test(v), k + ": " + v);
  }
  // zombie mode's words are package 10's
  assert.equal(X.t("rv.silent", { n: 1, v: "0" }), "Countries that never announced: 1, with 0 victims");
  assert.equal(X.t("aar.base.first", { country: "Spain", a: "day 35", b: "day 35" }), "First true infection in Spain: day 35 in the baseline, day 35 in this exercise.");
  assert.equal(X.t("fact.homeFirst", { country: "Spain", day: 35 }), "First true infection in Spain: day 35");
});

// ------------------------------------------------------------------ P11-X4d (R-T round 3)
// R-T's round-3 walk-through: the desk read "Cases (reported) 1.05K · Active cases (reported) 1.08K" (SARS-like exercise,
// Singapore cell, week 1), more active cases than cases ever reported, while the vocabulary says "Active cases are people
// infected now, ill or not". Each report re-estimates the people infected now at its day's rate of counting, while the
// reported cases add up each report's new cases at the rate of its own day (src/official.js, frozen): the desk's and the
// report's figure is named as the estimate it is, the vocabulary says why, and nothing is clamped (the record and the
// report compare it). Zombie mode's words are package 10's.
test("P11-X4d (R-T round 3). the desk's and the report's reported active cases are named as the estimate they are, and the vocabulary says why; zombie mode unchanged", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  assert.equal(T("bf.active"), "Active cases (reported estimate)");
  assert.equal(T("bf.top"), "Most active cases (reported estimates)");
  assert.equal(T("aar.col.rep"), "Reported active (estimate)");
  assert.equal(T("vocab.active"), "Active cases are people infected now, ill or not. Each report re-estimates them at the government's current rate of counting, so the reported active cases can exceed the reported cases.");
  for (const k of ["bf.active", "bf.top", "aar.col.rep", "vocab.active"]) {
    const v = X.STRINGS.pathogen.en[k], z = X.STRINGS.en[k];
    assert.deepEqual([...v.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), [...z.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), k);
    for (const w of X.BAN.pathogen) assert.ok(!new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(v), k + " says " + w);
  }
  // the desk: a Country cell's own figures and an International cell's list (COVID-like from China, seed 1, day 60)
  const r = plainP(pgScen("covid", "156", 1)).to(60);
  const home = X.brief(PX.pub(r.sim, r.obs, 60, { cell: { kind: "country", home: "156" }, fmt: fmtP }), { role: "health", items: [], fmt: fmtP });
  const labels = home.sections.flatMap((sec) => (sec.rows || []).map((x) => x.label));
  assert.ok(labels.includes("Active cases (reported estimate)") && !labels.includes("Reported active cases"), labels.join(" | "));
  const intl = X.brief(PX.pub(r.sim, r.obs, 60, { cell: { kind: "international" }, fmt: fmtP }), { role: "emergencies", items: [], fmt: fmtP });
  const top = intl.sections.find((sec) => sec.id === "top");
  assert.ok(!top || top.heading === "Most active cases (reported estimates)", top && top.heading);
  // the report's week-by-week column
  const P = pgShort(), txt = X.aarText(X.aar({ adapter: PX, record: P.rec, exercise: P.result() }), fmtP);
  assert.ok(txt.includes("Reported active (estimate)"), "the report's column");
  assert.ok(!/Reported active(?! \(estimate\))/.test(txt), "no other wording of the column");
  // zombie mode's words are package 10's
  assert.equal(X.t("bf.active"), "Reported active cases");
  assert.equal(X.t("bf.top"), "Most reported active cases");
  assert.equal(X.t("aar.col.rep"), "Reported active");
  assert.equal(X.t("vocab.active"), "In this mode the active cases are the infected at large and the bitten under watch.");
});

// ------------------------------------------------------------------ P11-X4e (R-T round 4)
// R-T's round-4 walk-through: round 3's finding came back in the reveal and the report, which still set the home's reported
// active-case estimate beside its reported cases in zombie words ("Active cases: 8 reported, 23 true" under "Cases reported as
// of day 121, imported ones included: 5"; SARS-like, Singapore cell, day 126), and the decisions' "Seen:" lines called it
// "reported active cases". SHOULDs: the desk's and the report's ministry's count never said what it counts (the
// government's own count of active cases, an estimate a later count revises for the same day: "101, as of day 49" in week 2,
// "134, as of day 49" in week 3), and the report's "As of day" column gave the same day for two reported figures with no
// word of why. Wording only (STRINGS' pathogen overrides, and one line with the report's table in a pathogen Country-cell
// report); zombie mode's words and report are package 10's.
test("P11-X4e (R-T round 4). the reveal and the report name the home's reported active cases as an estimate, the ministry's count says what it counts, and the report's table says a later report can re-estimate the same day; zombie mode unchanged", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  assert.equal(T("rv.homeActive", { rep: "8", tru: "23" }), "Active cases (reported estimate): 8; in truth: 23");
  assert.equal(T("aar.dec.seen", { rep: "109", asOf: 54, act: "300" }), "Seen: active cases as of day 54 (reported estimate): 109. Active cases in truth that day: 300.");
  assert.equal(T("bf.own"), "Your ministry's own count of active cases (an estimate)");
  assert.equal(T("bf.ownAsOf", { day: 49, pub: 51 }), "As of day 49 (counted on day 51); a later count can re-estimate the same day");
  assert.equal(T("aar.col.own"), "Ministry's count (estimate)");
  assert.equal(T("aar.series.own"), "Ministry's count (estimate)");
  assert.equal(T("aar.asOfNote"), "As of day: the day a reported figure describes. A later report can re-estimate the same day at its own rate of counting, so one as-of day can carry two different figures.");
  for (const k of ["rv.homeActive", "aar.dec.seen", "aar.dec.seenIn", "bf.own", "bf.ownAsOf", "aar.col.own", "aar.series.own"]) {
    const v = X.STRINGS.pathogen.en[k], z = X.STRINGS.en[k];
    assert.deepEqual([...v.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), [...z.matchAll(/\{([A-Za-z]+)\}/g)].map((m) => m[1]).sort(), k);
  }
  for (const k of ["rv.homeActive", "aar.dec.seen", "aar.dec.seenIn", "bf.own", "bf.ownAsOf", "aar.col.own", "aar.series.own", "aar.asOfNote"])
    for (const w of X.BAN.pathogen) assert.ok(!new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(T(k)), k + " says " + w);
  // a pathogen Country-cell report (2009 H1N1-like, Mexico's cell): the reveal, the decisions' lines and the table
  const P = pgShort(), rep = X.aar({ adapter: PX, record: P.rec, exercise: P.result() }), txt = X.aarText(rep, fmtP), html = X.aarHTML(rep, fmtP);
  assert.ok(!/Active cases: [\d.,]+[KMB]? reported/.test(txt), "no zombie wording of the home's active cases");
  assert.ok(/\nActive cases \(reported estimate\): [\d.,]+[KMB]?; in truth: [\d.,]+[KMB]?\n/.test(txt), "the reveal's line");
  const seen = txt.split("\n").filter((l) => l.startsWith("Seen"));
  assert.ok(seen.length > 0 && seen.every((l) => /\(reported estimate\)|no report yet/.test(l) && !/reported active cases/.test(l)), seen.join(" | "));
  assert.ok(txt.includes("Ministry's count (estimate)") && !/Ministry's count(?! \(estimate\))/.test(txt), "the table's column");
  assert.ok(txt.includes("Week by week\n------------\n" + T("aar.asOfNote") + "\n"), "the line with the table, in the text");
  assert.ok(html.includes("</svg><p>" + T("aar.asOfNote").replace(/'/g, "&#39;") + "</p></section>"), "and after the table and chart in the page");
  // the desk's own count (COVID-like from China, Country cell China, day 60): what it counts, with the half-line
  const r = plainP(pgScen("covid", "156", 1)).to(60), pub = PX.pub(r.sim, r.obs, 60, { cell: { kind: "country", home: "156" }, fmt: fmtP });
  const own = X.brief(pub, { role: "health", items: [], fmt: fmtP }).sections.find((sec) => sec.id === "own");
  assert.ok(own && own.heading === T("bf.own") && own.rows[0].label === T("bf.own"), JSON.stringify(own));
  assert.ok(pub.own.none || own.rows[0].note === T("bf.ownAsOf", { day: pub.own.asOf, pub: pub.own.pub }), JSON.stringify(own.rows[0]));
  // an International-cell report has no such line (its as-of day is the world's reported cases'), nor a zombie report
  const PI = pgShortIntl(), ti = X.aarText(X.aar({ adapter: PX, record: PI.rec, exercise: PI.result() }), fmtP);
  assert.ok(!ti.includes(T("aar.asOfNote")), "International cell");
  const Zs = lurkerSession(), tz = X.aarText(X.aar({ adapter: A, record: Zs.rec, exercise: Zs.result() }), fmt);
  assert.ok(!tz.includes(T("aar.asOfNote")) && /Active cases: [\d.,]+[KMB]? reported, [\d.,]+[KMB]? true/.test(tz) && tz.includes("Ministry's count") && !tz.includes("(estimate)"), "zombie mode's report");
  // zombie mode's words are package 10's
  assert.equal(X.t("rv.homeActive", { rep: "8", tru: "23" }), "Active cases: 8 reported, 23 true");
  assert.equal(X.t("bf.own"), "Your ministry's own count");
  assert.equal(X.t("bf.ownAsOf", { day: 49, pub: 51 }), "As of day 49 (counted on day 51)");
  assert.equal(X.t("aar.col.own"), "Ministry's count");
  assert.equal(X.t("aar.dec.seen", { rep: "0", asOf: 92, act: "1" }), "Seen: 0 reported active cases as of day 92. True that day: 1 active cases.");
});

// ------------------------------------------------------------------ P11-X5
test("P11-X5. visibleEvents classifies `lifted` as visible: a lifted order is in the room's news whether or not its government is in the deny-lists' announced set, as the page's rule (a deny-list) has it; the brief shows it", () => {
  // the deny-lists name `lifted` nowhere, so it is visible by construction (plan section 6.6, J27)
  const R = PX.fog.rules;
  for (const list of [R.never, R.ifAnnounced, R.regional]) assert.ok(!list.includes("lifted"));
  // COVID-like from China, seed 2: orders declared and lifted by the standing rules; and, in another run of it, an order
  // lifted by the home's override (Bar orders) on a country under an order on day 150
  const r = plainP(pgScen("covid", "156", 2)).to(200);
  const ruled = r.sim.events.filter((e) => e.type === "lifted");
  assert.ok(ruled.length >= 1 && ruled.every((e) => !e.data.byOrder), "orders lifted by the standing rules: " + ruled.length);
  const r2 = plainP(pgScen("covid", "156", 2)).to(150);
  let under = -1;
  for (let i = 0; i < world.n && under < 0; i++) if (world.inhabited[i] && r2.sim.state.status[i] === ZSim.STATUS.LOCKDOWN) under = i;
  assert.ok(under >= 0, "a country under a stay-at-home order on day 150");
  const key = world.countries[under].key, n0 = r2.sim.events.length;
  assert.deepEqual(PX.apply(r2.sim, r2.obs, { t: "decision", kind: "lock", key, value: "off" }, { cell: { kind: "country", home: key } }), { applied: true });
  PX.step(r2.sim, r2.obs);
  const byOrder = r2.sim.events.slice(n0).find((e) => e.type === "lifted" && e.key === key);
  assert.ok(byOrder && byOrder.data.byOrder === true, "Bar orders lifts the order at the next pass");
  assert.equal(byOrder.text, `${fmt.nameStart(key)} lifts its stay-at-home order`);
  r2.to(160);
  for (const run of [r, r2]) for (const batch of [false, true]) {
    const lifted = run.sim.events.filter((e) => e.type === "lifted"), news = X.visibleEvents(run.sim.events, viewP(run, batch), run.sim.day);
    for (const e of lifted) assert.ok(news.some((x) => x.e === e && x.type === "lifted" && x.day === e.day && x.text === e.text), `lifted ${e.key} on day ${e.day} is visible`);
    assert.deepEqual(news.map((x) => [x.type, x.key, x.day, x.raw]), pageFogP(run.sim, run.obs, run.sim.day, batch), "the page's rule");
  }
  // even before the lifting country's first report is out (the deny-lists' announced rule does not apply to it)
  const fake = { type: "lifted", key: "242", day: 3, pri: 30, text: "Fiji lifts its stay-at-home order", data: {} };
  const unannounced = X.visibleEvents([fake], { reports: () => ({ pub: [], asOf: [] }), active: null, last: 3 }, 3);
  assert.deepEqual(unannounced.map((x) => [x.type, x.text]), [["lifted", fake.text]]);
  // the room's brief in the week of a lifted order shows it
  const e = byOrder, pub = PX.pub(r2.sim, r2.obs, e.day + 6, { cell: { kind: "international" }, since: e.day - 1, fmt: fmtP });
  assert.ok(pub.news.some((x) => x.type === "lifted" && x.key === key && x.text === e.text), "adapter.pub's news");
  const b = X.brief(pub, { role: "emergencies", items: [], fmt: fmtP });
  assert.ok(b.sections.find((s) => s.id === "news").items.some((x) => x.text === e.text && x.tag === "lifted"), "the brief's news");
});

// ------------------------------------------------------------------ P11-X6
test("P11-X6. zombie mode is package 10's: P10-1 … P10-10 run unchanged in this file (P10-7 on the amended member list); the package-10 build and this one write byte-identical zombie records and reports, read each other's, and replay them unchanged; the zombie adapter, catalogue and words are package 10's", () => {
  const X10 = package10Build(), A10 = X10.adapter(ZSim, ZOfficial);
  assert.equal(X10.VERSION, X.VERSION);
  // the amendment of P10-7's list is additive: package 10's members, plus ZSim.PATHOGEN (with its four), pathogenView
  // and pathogenSeries
  const P10_LIST = { ZSim: ["createSim", "encode", "VERSION", "PARAM_META"], sim: ["step", "clone", "setOverride", "setParams", "seedOutbreak", "_denying", "_announce",
    "_writeRow", "_knAct", "_knAsOf", "_knPub", "state", "history", "hist", "dayView", "day", "outcome", "events", "world", "params", "overrides", "_annAt"] };
  assert.deepEqual(CONTRACT.ZSim, P10_LIST.ZSim.concat(["PATHOGEN"]));
  assert.deepEqual(CONTRACT.sim, P10_LIST.sim.concat(["pathogenView", "pathogenSeries"]));
  assert.deepEqual(CONTRACT.PATHOGEN, ["PARAM_META", "encode", "decode", "VERSION"]);
  // the zombie adapter's members and values, its levers and supports for every role and kind, are package 10's
  for (const k of Object.keys(A10)) assert.ok(k in A, "the zombie adapter keeps " + k);
  assert.deepEqual(Object.keys(A).filter((k) => !(k in A10)), ["terms", "codeOf", "hospital"], "the members package 11 adds");
  for (const k of ["mode", "cadence", "paramKeys", "responseKeys", "codes", "vocab"]) assert.deepEqual(A[k], A10[k], k);
  assert.deepEqual({ ...A.versions }, { ...A10.versions });
  assert.equal(A.fog.texts, X._internal.ZOMBIE_TEXT);
  assert.deepEqual(A.fog.rules, A10.fog.rules);
  for (const cellKind of ["country", "international"]) for (const role of X.ROLES[cellKind]) assert.deepEqual(A.levers(cellKind, role), A10.levers(cellKind, role), role);
  for (const kind of [...X10.DECISIONS.map((d) => d.kind), ...X10.INJECTS.map((d) => d.kind), "own", "military"]) for (const cell of ["country", "international"])
    for (const hooks of [{}, { denial: false }, { ownFigures: false }]) assert.deepEqual(A.supports(kind, { cell, hooks }), A10.supports(kind, { cell, hooks }), kind);
  // the catalogues: package 10's rows unchanged, plus the two pathogen rows (mode "pathogen"); the words: every package-10
  // key with its value, and t() in zombie mode as before
  assert.deepEqual(X.DECISIONS.filter((d) => !d.mode), X10.DECISIONS);
  assert.deepEqual(X.DECISIONS.filter((d) => d.mode).map((d) => [d.kind, d.mode, d.effect, d.cell, d.roles.join()]), [["lock", "pathogen", "engine", "country", "health"], ["world.orders", "pathogen", "engine", "international", "emergencies"]]);
  for (const k of ["ROLES", "INJECTS", "REASON_CHIPS", "CONFIDENCE", "NEWS_LIBRARY", "LIMITS", "PHASES", "USE", "HEADER"]) assert.deepEqual(X[k], X10[k], k);
  // (package 14, stage 3, plan 4.3: every package-10 key keeps its value except those stage 3 rewords, each with its
  // finding; each listed key has changed)
  const CHANGED = { "aar.dec.loo": "ER-12", "aar.dec.looWorld": "ER-12", "card.unknown": "ER-14", "fac.truthConfirm": "ER-2", "fac.runsheetConfirm": "ER-2", "resume.text": "ER-1" };
  for (const [k, v] of Object.entries(X10.STRINGS.en)) {
    if (CHANGED[k]) { assert.notEqual(X.STRINGS.en[k], v, k + " (" + CHANGED[k] + ")"); continue; }
    assert.equal(X.STRINGS.en[k], v, k); assert.equal(X.t(k), X10.t(k), k); assert.equal(X.t(k, { n: 2, title: "T" }, "pseudo"), X10.t(k, { n: 2, title: "T" }, "pseudo"), k);
  }
  // sessions driven by each build with the same scripts write byte-identical records, and the same report (text and
  // page): the Country cell of the planner's case with every kind of act, and an International cell with world levers,
  // a cover-up and the on-demand sections
  const lurkerScript = (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) {
      S.stage({ role: "health", kind: "public", reason: "We know", chips: ["own", "trust"], conf: "medium" });
      S.stage({ role: "border", kind: "air", value: "closed", reason: "Precaution" });
      S.stage({ role: "foreign", kind: "req.share", key: "586" });
      S.stage({ role: "foreign", kind: "req.close", key: "682", value: "border", reason: "Neighbour" });
      S.issueLive({ kind: "posture", value: "surveillance:2", audience: "all", announced: true });
      S.issueLive({ kind: "order", key: "682", value: "air:closed", audience: "border", announced: false });
    } else {
      for (const r of S.requests().values()) if (r.state === "pending" && r.act.kind === "req.close") S.answer(r.act.seq, "agree");
      S.issueLive({ kind: "coverup", key: "586", audience: "all", announced: true });
      S.stage({ role: "health", kind: "hm.guidance", text: "Stay home", reason: "Trust" });
    }
    return 1;
  };
  const lurkerIn = { scenario: { pz: "356", seed: 3, params: paramsOf("lurker") }, cell: { kind: "country", home: UAE }, start: { rule: "chosen", day: 98 }, weeks: 2,
    injects: [{ week: 1, kind: "news", text: "Hospitals report unusual admissions", truth: "true" }, { week: 1, kind: "leak", key: "586" }, { week: 2, kind: "import", key: "242", n: 20 }] };
  const intlScript = (S, k) => {
    if (k === 1) { S.stage({ role: "emergencies", kind: "world.surveillance", value: 0.25, reason: "Why" }); S.stage({ role: "relations", kind: "req.share", key: "156" }); }
    if (k === 2) S.stage({ role: "travel", kind: "world.travelPolicy", value: 3, chips: ["precaution"] });
    if (k === 3) { S.stage({ role: "emergencies", kind: "world.cordons", value: 2 }); S.issueLive({ kind: "coverup", key: "156", audience: "all", announced: true }); }
    return 1;
  };
  const intlIn = { scenario: { pz: "566", seed: 2, params: paramsOf("revenant") }, cell: { kind: "international" }, start: { rule: "chosen", day: 30 }, weeks: 4 };
  // (package 14, stage 3) the re-pinned report of each script: FNV-1a 32 of its text, its page and its pseudo-locale text
  const PIN = [["3cac3b6c", "7ab76d55", "b823aac0"], ["24564744", "dca19d36", "1e5ad7d1"]];
  for (const [input, script] of [[lurkerIn, lurkerScript], [intlIn, intlScript]]) {
    const runs = [[X, A], [X10, A10]].map(([Xm, Am]) => {
      const plan = planWith(Xm, Am, { ...input, scenario: Am.scenario(world, input.scenario) });
      const S = driveWith(Xm, Am, plan, script);
      const rec = S.rec, bl = Xm.replay(Am, world, rec, { skip: Xm.SKIP_BASELINE });
      const dseq = rec.session.turns[0].acts.find((a) => a.t === "decision" && a.effect === "engine").seq;
      // "What happened next" to the engine's outcome (R-X's M1: its words in zombie mode are package 10's, the engine's type)
      const next = Xm.continuation(Am, S.result());
      while (!Am.now(next.sim).outcome) Am.step(next.sim, next.obs);
      const rep = Xm.aar({ adapter: Am, record: rec, exercise: S.result(), baseline: bl, loo: [{ seq: dseq, result: Xm.replay(Am, world, rec, { skip: Xm.skipOne(dseq) }) }],
        compare: Xm.compare([rec, rec], { verified: [true, true] }), next });
      return { S, text: Xm.encode(rec), aarText: Xm.aarText(rep, fmt), aarHTML: Xm.aarHTML(rep, fmt, { standalone: true }), sum: Am.sum(S.sim, S.obs),
        aarPseudo: Xm.aarText(rep, { ...fmt, locale: "pseudo" }), next: rep.next, nowNext: Am.now(next.sim) };
    });
    const [now, p10] = runs;
    assert.equal(now.text, p10.text, "the record's text is byte-identical");
    assert.equal(now.sum, p10.sum);
    // (package 14, stage 3, plan 4.3: the report is re-pinned, and it differs from package 10's only in the sections that
    // EP-15, ER-5, ER-6, ER-12 and ER-13 change (the decisions, the prompts, the comparison) and, in the page, ER-7's chart
    // (the week-by-week section); every other section, the header and the footer are package 10's byte for byte)
    const txtId = (loc) => { const H = {}; for (const id of ["decisions", "prompts", "compare"]) H[X.t("aar.s." + id, null, loc)] = id; return (b) => H[b.split("\n")[0]] || ""; };
    const MAY = ["decisions", "prompts", "compare"];
    for (const [a, b, re, idOf, may] of [[now.aarText, p10.aarText, /\n\n/, txtId("en"), MAY], [now.aarPseudo, p10.aarPseudo, /\n\n/, txtId("pseudo"), MAY],
      [now.aarHTML, p10.aarHTML, /<section class="ex-aar-|<footer>/, (x) => x.slice(0, x.indexOf('"')), ["weeks"].concat(MAY)]]) {
      const sa = a.split(re), sb = b.split(re), ids = sa.map((x, j) => (j ? idOf(x) : ""));
      assert.deepEqual(ids, sb.map((x, j) => (j ? idOf(x) : "")), "the same sections");
      sa.forEach((x, j) => { if (!may.includes(ids[j])) assert.equal(x, sb[j], "section " + (ids[j] || j) + " is package 10's"); });
    }
    assert.deepEqual([now.aarText, now.aarHTML, now.aarPseudo].map((s) => X.fnv1a32(s)), PIN[input === lurkerIn ? 0 : 1], "the re-pinned report");
    assert.deepEqual(now.next, p10.next, "report.next");
    assert.deepEqual(Object.keys(now.next), ["day", "outcome", "home", "world"]);
    assert.deepEqual(now.nowNext, p10.nowNext, "adapter.now at the outcome");
    assert.ok(now.aarText.includes(`With your last orders kept, the run ended on day ${now.nowNext.outcome.day} (${now.nowNext.outcome.type}).`), "the engine's type, as package 10 words it");
    // this build reads the package-10 record, re-writes it byte for byte and replays it unchanged; the package-10 build
    // reads this build's
    const d = X.decode(p10.text, CTX);
    assert.ok(d.record, JSON.stringify(d.error));
    assert.equal(X.encode(d.record), p10.text);
    const rp = X.replay(A, world, d.record);
    assert.equal(rp.divergence, null);
    assert.equal(firstDiff(rp, p10.S, d.record.session.turns.map((tn) => tn.day)), null, "the package-10 record replays as it ran");
    assert.deepEqual(X.verify(A, world, d.record), { ok: true, divergence: null });
    const d10 = X10.decode(now.text, { adapter: A10, world });
    assert.ok(d10.record, JSON.stringify(d10.error));
    assert.equal(X10.verify(A10, world, d10.record).ok, true);
  }
  // a package-10 record resumed mid-session in this build continues exactly as in the package-10 build
  {
    const plan10 = planWith(X10, A10, { ...lurkerIn, weeks: 3, scenario: A10.scenario(world, lurkerIn.scenario) });
    const b = X10.begin(A10, world, plan10, {}), S10 = b.session;
    S10.begin();
    for (const dd of S10.due()) S10.issue(dd.id);
    S10.stage({ role: "border", kind: "air", value: "closed" });
    S10.commit();
    S10.play(1);
    const saved = X10.encode(S10.rec);
    const Rn = X.resume(A, world, X.decode(saved, CTX).record), R10 = X10.resume(A10, world, X10.decode(saved, { adapter: A10, world }).record);
    assert.ok(Rn.session && R10.session);
    for (const R of [Rn.session, R10.session]) { R.play(2); R.stepTo(98 + 14); }
    assert.equal(A.sum(Rn.session.sim, Rn.session.obs), A10.sum(R10.session.sim, R10.session.obs));
    assert.equal(X.encode(Rn.session.rec), X10.encode(R10.session.rec));
  }
});

// ------------------------------------------------------------------ P11-X4f (R-T round 5)
// R-T's fifth walk-through (plan step 9; wording only, H10). NEW: the desk's news said a country "grounds all flights" (the
// engine's text, src/sim.js, frozen), while a grounded country keeps 1 − (0.7 + 0.29 × government effectiveness) of its
// flights, 1–30%; the airports lever's help and the travel posture's said nothing of it. In pathogen mode the news says
// "grounds most flights", the helps say that a grounding cuts 70–99% of flights, not all of them, and the border desk's
// partners read "most flights grounded". SHOULDs: in the news a return of infection says the figures follow (it is news on
// its true day, before the country's reports show it); the reveal's hospital figure on the last day played says it is the
// highest so far and still rising, never "at the peak"; the debrief prompt on a late announcement that fell between two
// turns asks what the room would have done, never "Your government stayed silent". Zombie mode is package 10's.
test("P11-X4f (R-T round 5). pathogen mode's news, helps and partners say a grounding cuts most flights; a return of infection's news says the figures follow; the reveal's hospital figure on the last day is still rising; a late announcement between turns has its own prompt; zombie mode unchanged", () => {
  const T = (k, p) => X.t(k, p, "en", "pathogen");
  // the engine's numbers: 1 − (a + b·gov), gov from 0 to 1
  const simSrc = readFileSync(resolve(root, "src/sim.js"), "utf8"), m = /\(flags\[j\] & AIR_CLOSED\) \? 1 - \((0\.\d+) \+ (0\.\d+) \* gov\[j\]\) : 1\)/.exec(simSrc);
  assert.ok(m, "the engine's expression");
  const range = `${Math.round(+m[1] * 100)}–${Math.round((+m[1] + +m[2]) * 100)}%`;
  assert.equal(range, "70–99%");
  assert.equal(T("dec.air.help"), `From the next day. Grounding flights is public and acts at both ends; it cuts the country's flights by ${range} (more for a more effective government), not all of them. Standing policy does not reopen a closure your government's own rules already put in force.`);
  assert.equal(T("dec.world.travelPolicy.help"), `In this simulation every government follows it. A grounding cuts a country's flights by ${range} (more for a more effective government), not all of them. Lowering it cancels closures that are ordered but not yet in force.`);
  assert.equal(T("bf.flagsAir"), "most flights grounded");
  const Pt = X._internal.PATHOGEN_TEXT, Zt = X._internal.ZOMBIE_TEXT;
  // (package 14, FW-5: a return of infection is worded alike in both modes; only pathogen mode words a grounding its own way)
  assert.ok(Object.isFrozen(Pt.events) && Object.isFrozen(Zt.events) && Object.keys(Zt.events).join() === "reinfected" && Zt.events.reinfected === Pt.events.reinfected, "the modes' own words for dispatches");
  // the news of a COVID-like run from China (seed 2): every grounding in pathogen words; the raw text is the engine's
  const r = plainP(pgScen("covid", "156", 2)).to(120), air = r.sim.events.filter((e) => e.type === "airClosed");
  assert.ok(air.length >= 1, "groundings by day 120: " + air.length);
  for (const batch of [false, true]) {
    const news = X.visibleEvents(r.sim.events, viewP(r, batch), r.sim.day);
    for (const e of air) {
      const x = news.find((y) => y.e === e);
      assert.ok(x && x.text === `${fmtP.nameStart(e.key)} grounds most flights` && x.raw === e.text && / grounds all flights$/.test(e.text), `${e.key} on day ${e.day}: ${x && x.text}`);
    }
    assert.ok(!news.some((x) => /\ball flights\b/.test(x.text)), "no news says all flights");
    // zombie words with the zombie texts (the deny-lists are the same)
    const zn = X.visibleEvents(r.sim.events, { ...viewP(r, batch), texts: Zt }, r.sim.day);
    for (const e of air) assert.equal(zn.find((y) => y.e === e).text, e.text);
  }
  const pub = PX.pub(r.sim, r.obs, air[0].day + 1, { cell: { kind: "international" }, since: air[0].day - 1, fmt: fmtP });
  assert.ok(pub.news.some((x) => x.type === "airClosed" && x.text === `${fmtP.nameStart(air[0].key)} grounds most flights`), "adapter.pub's news");
  // a return of infection, in the news (a country that has announced): the figures follow
  const back = { type: "reinfected", key: "056", day: 365, pri: 30, text: "Infection returns to Belgium", data: {} };
  const view = { reports: () => ({ pub: [40], asOf: [38] }), active: null, last: 365, nameStart: fmtP.nameStart, rules: PX.fog.rules };
  assert.deepEqual(X.visibleEvents([back], { ...view, texts: Pt }, 365).map((x) => [x.text, x.raw]), [[`${fmtP.nameStart("056")}: infection returns; its official figures may show it only later`, back.text]]);
  assert.deepEqual(X.visibleEvents([back], { ...view, texts: Zt }, 365).map((x) => [x.text, x.raw]), [[`${fmtP.nameStart("056")}: infection returns; its official figures may show it only later`, back.text]], "zombie mode (package 14, FW-5)");
  // the reveal's hospital figure: "at the peak" before the last day played; on it, the highest so far and still rising
  assert.equal(T("rv.hospitalRising", { n: 26300, count: "26.3K", day: 126 }), "Needing hospital care worldwide on day 126, the last day played (no limit on beds): 26.3K people, the highest so far and still rising");
  assert.equal(T("rv.hospitalRising", { n: 1, count: "1", day: 126 }), "Needing hospital care worldwide on day 126, the last day played (no limit on beds): 1 person, the highest so far and still rising");
  const P = pgShort(), rep = X.aar({ adapter: PX, record: P.rec, exercise: P.result() }), end = rep.header.end;
  const withPeak = (day) => { const c = JSON.parse(JSON.stringify(rep)); c.reveal.hospital = { n: 26300, day }; return X.aarText(c, fmtP); };
  assert.ok(withPeak(end).includes(`\nNeeding hospital care worldwide on day ${end}, the last day played (no limit on beds): 26300 people, the highest so far and still rising\n`), "on the last day");
  assert.ok(withPeak(end - 3).includes(`\nNeeding hospital care worldwide at the peak (no limit on beds): 26300 people, on day ${end - 3}\n`) && !withPeak(end - 3).includes("still rising"), "before it");
  // the debrief prompt on the home's late announcement: a turn between detection and the announcement, or none
  const base = (mode, days) => ({ header: { cell: { home: "702" }, versions: { mode } }, decisions: [], injects: [], requests: [], weeks: days.map((day, k) => ({ k: k + 1, day })),
    reveal: { home: { key: "702" }, coverups: [{ key: "702", days: 2, detectDay: 114, announceDay: 116 }], world: { cases: [5, 23] }, silent: { count: 0 } } });
  const keyOf = (rp) => X.prompts(rp).find((p) => /^prompt\.silence/.test(p.key));
  assert.deepEqual(keyOf(base("pathogen", [105, 112, 119])), { key: "prompt.silenceBetween", params: { n: 2 } }, "no turn from day 114 to 115");
  assert.deepEqual(keyOf(base("pathogen", [105, 112, 115, 119])), { key: "prompt.silence", params: { n: 2 } }, "a turn on day 115: the room could have gone public");
  assert.deepEqual(keyOf(base("pathogen", [105, 114, 121])), { key: "prompt.silence", params: { n: 2 } }, "a turn on the detection day");
  assert.deepEqual(keyOf(base("zombie", [105, 112, 119])), { key: "prompt.silence", params: { n: 2 } }, "zombie mode: package 10's prompt");
  // (final review: worded so that it also holds for an announcement before the exercise's first turn; P11-X4g)
  assert.equal(T("prompt.silenceBetween", { n: 2 }), "Your government's standing rules announced the outbreak 2 days after detection, before the room had a turn in which to act on it. What would the room have done?");
  assert.equal(T("prompt.silenceBetween", { n: 1 }), "Your government's standing rules announced the outbreak 1 day after detection, before the room had a turn in which to act on it. What would the room have done?");
  for (const k of ["dec.air.help", "dec.world.travelPolicy.help", "bf.flagsAir", "rv.hospitalRising.one", "rv.hospitalRising.other", "prompt.silenceBetween.one", "prompt.silenceBetween.other"])
    for (const w of X.BAN.pathogen) assert.ok(!new RegExp("\\b" + w.replace(/ /g, "\\s+"), "i").test(T(k)), k + " says " + w);
  // zombie mode's words are package 10's
  assert.equal(X.t("dec.air.help"), "From the next day. Grounding flights is public and acts at both ends. Kept open by order holds even if the government collapses. Standing policy does not reopen a closure your government's own rules already put in force.");
  assert.equal(X.t("dec.world.travelPolicy.help"), "In this simulation every government follows it. Lowering it cancels closures that are ordered but not yet in force.");
  assert.equal(X.t("bf.flagsAir"), "flights grounded");
  assert.equal(X.t("prompt.silence", { n: 2 }), "Your government stayed silent for 2 days. What did that cost, and who knew?");
});

// ------------------------------------------------------------------ P11-X4g (final review)
// The final review's exercise findings (package 11, A35 "Final review"): the facilitator's imported cases are not
// infections acquired there (truth, the week's row, the reveal, the end facts; zombie mode counts them as package 10 did);
// Truth now and the report name each figure for what it counts (an Undetected country with nobody infected that day,
// the comparison's home line, the world's figure "by that day"); the late-announcement prompt holds when the announcement
// came before the exercise's first turn; no frozen-figures line in disease mode; the helps say what the levers do.
test("P11-X4g (final review). imported cases are not infections acquired there; Truth now, the comparison and the report name each figure for what it counts; the late-announcement prompt before turn 1; no frozen-figures line in disease mode; zombie mode unchanged", () => {
  const T = PX.terms.t;
  // (1) the facilitator's imported cases: a home not yet reached on the start day, 40 imported in week 1
  const pscen = pgScen("covid", "156", 1), START = 46;
  const probe = plainP(pscen).to(START);
  const home = ["380", "724", "250", "276", "826", "036", "076"].find((k) => probe.sim.state.firstDay[world.keyToIndex.get(k)] < 0);
  assert.ok(home, "a home not yet reached on day " + START);
  const hi = world.keyToIndex.get(home), raw = (sim) => world.pop0[hi] - sim.state.S[hi] - sim.state.R[hi];
  const plan = planOfP({ scenario: pscen, cell: { kind: "country", home }, start: { rule: "chosen", day: START }, weeks: 2,
    injects: [{ week: 1, kind: "import", key: home, n: 40 }] });
  let at = null;
  const S = driveP(plan, (S2, k) => {
    for (const d of S2.due()) S2.issue(d.id);
    if (k === 1) {
      const tr = PX.truth(S2.sim, S2.obs, home), sn = PX.snap(S2.sim, S2.obs, plan.cell), cl = PX.clone(S2.sim, S2.obs);
      at = { day: S2.sim.day, tr, sn, raw: raw(S2.sim), cloned: PX.truth(cl.sim, cl.obs, home), past: PX.truth(S2.sim, S2.obs, home, S2.sim.day - 1) };
    }
    return 1;
  });
  assert.ok(at && at.raw >= 40, "the import applied (" + (at && at.raw) + ")");
  assert.ok(at.tr.act >= 40, "the imported people are active cases there: " + at.tr.act);
  assert.equal(at.tr.victims, Math.round(at.raw - 40), "Truth now's infections acquired there leave the 40 imported out");
  assert.equal(at.tr.victims, 0, "nobody had caught it there yet");
  assert.equal(at.sn.home.victims, at.tr.victims, "the week's row: the same figure");
  assert.equal(at.cloned.victims, at.tr.victims, "a clone keeps the run's imports");
  assert.equal(at.past.victims, 0, "a day before the import");
  const rep = X.aar({ adapter: PX, record: S.rec, exercise: S.result() }), E = rep.header.end;
  const exp = Math.round(Math.max(0, raw(S.sim) - 40));
  assert.equal(rep.reveal.home.truth.victims, exp, "the reveal's home figure");
  assert.equal(S.rec.session.summary.end.home.victims, exp, "the end facts (the summary, the comparison and the end card)");
  const w1 = rep.weeks.find((w) => w.row && w.row.home && w.day >= at.day);
  assert.ok(w1 && w1.row.home.victims <= exp, "the week-by-week column");
  // the adapter's reveal: the gaps and the silent countries' total leave the imports out; nothing else changes
  const r0 = S.obs.reveal(), r1 = PX.reveal(S.sim, S.obs);
  assert.deepEqual(r1.gaps.map((g) => g.key), r0.gaps.map((g) => g.key), "the observer's selection kept");
  r0.gaps.forEach((g, k) => assert.equal(r1.gaps[k].victims, g.key === home ? Math.max(0, g.victims - 40) : g.victims, g.key));
  const ann = S.sim.state.announceDay[hi], silentHome = !(ann >= 0 && ann <= r0.day) && S.sim.state.firstDay[hi] >= 0;
  assert.equal(r1.silent.victims, r0.silent.victims - (silentHome ? 40 : 0), "the silent countries' infections acquired in them");
  assert.deepEqual([r1.world, r1.coverups, r1.frozen, r1.day], [r0.world, r0.coverups, r0.frozen, r0.day]);
  // a replay of the record and its summary agree (the imports are kept beside the replayed run too)
  const v = X.verify(PX, world, S.rec);
  assert.ok(v.ok, "the record verifies: " + JSON.stringify(v.divergence));
  // zombie mode: package 10's count (the imported people are victims there)
  const zs = A.start(world, scen("shambler", "156", 1));
  while (zs.sim.day < START) A.step(zs.sim, zs.obs);
  const zi = world.keyToIndex.get(home), z0 = world.pop0[zi] - zs.sim.state.S[zi] - zs.sim.state.R[zi];
  assert.ok(A.apply(zs.sim, zs.obs, { t: "inject", kind: "import", key: home, n: 40 }, { cell: {} }).applied);
  assert.equal(A.truth(zs.sim, zs.obs, home).victims, Math.round(Math.max(0, z0 + 40)), "zombie mode counts them");
  // (2) Truth now in disease mode names its figures; zombie mode's words are package 10's
  assert.equal(T("tn.victims", { n: "0" }), "Infections acquired there: 0");
  assert.equal(T("tn.first", { day: 94 }), "Infection first reached it: day 94");
  assert.equal(X.t("tn.victims", { n: "3" }), "Victims: 3");
  assert.equal(X.t("tn.first", { day: 94 }), "First infection: day 94");
  // (3) an Undetected country with nobody infected that day is not "infected" in disease mode
  const so = X._internal.stateOf, hid = { status: ZSim.STATUS.HIDDEN, announceDay: -1, detectDay: -1 };
  assert.deepEqual(so({ ...hid, act: 0 }, 30, false, true), { key: "state.unawareNone", params: {} });
  assert.deepEqual(so({ ...hid, act: 1 }, 30, false, true), { key: "state.unaware", params: {} });
  assert.deepEqual(so({ ...hid, act: 0 }, 30, false, false), { key: "state.unaware", params: {} }, "zombie mode: package 10's");
  assert.equal(T("state.unawareNone"), "reached earlier, nobody infected that day; its government had not noticed");
  // (4) the comparison names the home's figure (pathogen Country cell); the world's figure keeps its line
  const txt = (r) => X.aarText(r, fmtP);
  const withCmp = (h) => { const c = JSON.parse(JSON.stringify(rep)); c.compare = { planHash: rep.header.planHash, cells: [{ index: 0, title: "Cell", ok: true, notLike: false, verified: true, browser: null, otherBrowser: false, decisions: [],
    summary: { turns: [], end: h ? { home: { victims: 100, status: 1, airDay: -1, borderDay: -1, publicDay: -1 }, world: { victims: 5000 } } : { world: { victims: 5000 } } } }] }; return c; };
  const cHome = txt(withCmp(true)), cWorld = txt(withCmp(false));
  assert.ok(cHome.includes(`\n${fmtP.nameStart(home)}: infections acquired there by the end: 100\n`), "the home's line names it");
  assert.ok(!cHome.includes("People infected by the end") && cWorld.includes("\nPeople infected by the end: 5000\n"));
  // (5) the world's figure in "Seen" is the people ever infected, by that day
  assert.equal(T("aar.dec.seenWorld", { rep: "1", victims: "5" }), "Seen: reported cases worldwide: 1. People infected in truth by that day: 5.");
  // (6) no frozen-figures line in disease mode (collapse is off), zombie mode keeps it (P10-8)
  assert.ok(!txt(rep).includes("Countries whose figures froze"));
  // (7) the late-announcement prompt when the announcement came before the exercise's first turn (the planner's auto
  // start with the home as the origin), or on it: never "between turns"
  const base = (days) => ({ header: { cell: { home: "702" }, versions: { mode: "pathogen" } }, decisions: [], injects: [], requests: [], weeks: days.map((day, k) => ({ k: k + 1, day })),
    reveal: { home: { key: "702" }, coverups: [{ key: "702", days: 5, detectDay: 44, announceDay: 49 }], world: { cases: [5, 23] }, silent: { count: 0 } } });
  const keyOf = (rp) => X.prompts(rp).find((p) => /^prompt\.silence/.test(p.key));
  for (const days of [[49, 56], [59, 66], [30, 37, 51]]) assert.deepEqual(keyOf(base(days)), { key: "prompt.silenceBetween", params: { n: 5 } }, days.join(","));
  assert.deepEqual(keyOf(base([44, 51])), { key: "prompt.silence", params: { n: 5 } }, "a turn on the detection day");
  for (const n of [1, 5]) {
    const s = T("prompt.silenceBetween", { n });
    assert.ok(s.includes("after detection, before the room had a turn in which to act on it") && !/between turns/.test(s), s);
  }
  // (8) the helps: Standing policy follows the world's policy, which may order none; a cover-up exposed is announced
  assert.ok(/follows the world's stay-at-home policy/.test(T("dec.lock.help")) && /Never it orders none/.test(T("dec.lock.help")));
  assert.ok(!/admit/i.test(T("injk.coverup.help")) && /admit/.test(X.t("injk.coverup.help")), "zombie mode's help is package 10's");
  // (9) the world's figures say so: the gap prompt and the hospital line
  assert.ok(T("prompt.gap", { rep: "5", tru: "23" }).includes("the official figures worldwide showed 5 cases"));
  assert.ok(T("rv.hospital", { n: 2, count: "2", day: 9 }).startsWith("Needing hospital care worldwide"));
});

// ================================================================== package 12 (P12-X1)
// docs/package-12-plan.md §3.6 and §8: the saved report (the report sheet's "Save report") is inert HTML whose head carries a
// meta Content-Security-Policy. aarHTML writes it with {standalone, csp}; without csp the standalone page stays package 10's
// byte for byte (P11-X6 compares it with the package-10 build's). The page's Save asks for csp (src/app.js, counted in
// memory). Zombie mode and a COVID-like exercise (in-sample, EF-18).
test("P12-X1. the saved report's page carries default-src 'none'; style-src 'unsafe-inline' as a meta policy at the head's start; its lang is unchanged; it holds no <script>; without csp it is as before; the page's Save asks for it", () => {
  const POLICY = "default-src 'none'; style-src 'unsafe-inline'";
  const META = `<meta http-equiv="Content-Security-Policy" content="${POLICY}">`;
  const zS = lurkerSession();
  const zRep = X.aar({ adapter: A, record: zS.rec, exercise: zS.result(), baseline: X.replay(A, world, zS.rec, { skip: X.SKIP_BASELINE }) });
  const pS = driveP(planOfP({ title: "Saved report", scenario: pgScen("covid", "156", 2), cell: { kind: "international" }, start: { rule: "chosen", day: 50 }, weeks: 2 }), () => 1);
  const pRep = X.aar({ adapter: PX, record: pS.rec, exercise: pS.result(), baseline: X.replay(PX, world, pS.rec, { skip: X.SKIP_BASELINE }) });
  for (const [label, rep, f] of [["zombie", zRep, fmt], ["COVID-like", pRep, fmtP], ["zombie, pseudo locale", zRep, { ...fmt, locale: "pseudo" }]]) {
    const plain = X.aarHTML(rep, f, { standalone: true }), page = X.aarHTML(rep, f, { standalone: true, csp: true });
    const lang = (h) => (/^<!doctype html><html lang="([^"]*)"><head>/.exec(h) || [])[1];
    assert.equal(lang(page), lang(plain), label + ": the lang is unchanged");
    assert.equal(lang(page), "en", label + ": English");
    assert.ok(page.startsWith(`<!doctype html><html lang="en"><head><meta charset="utf-8">${META}`), label + ": the policy comes first in the head, after the charset");
    const head = page.slice(0, page.indexOf("</head>"));
    assert.equal(head.split("Content-Security-Policy").length - 1, 1, label + ": one policy");
    assert.ok(!/<script/i.test(page) && !/\bon[a-z]+=/i.test(page.replace(/&lt;[^]*?&gt;/g, "")), label + ": no script and no handler");
    assert.equal(page.replace(META, ""), plain, label + ": the page without csp is unchanged");
    assert.equal(X.aarHTML(rep, f), X.aarHTML(rep, f, { csp: true }), label + ": the fragment (not standalone) has no policy");
  }
  // the policy allows no script, no request and no frame: nothing but its own inline styles
  assert.deepEqual(POLICY.split("; "), ["default-src 'none'", "style-src 'unsafe-inline'"]);
  // the page's Save writes the report with the policy (src/app.js, counted only)
  const app = readFileSync(resolve(root, "src/app.js"), "utf8");
  assert.equal(app.split("ZX.aarHTML(exAarReport(), f, { standalone: true, csp: true })").length - 1, 1, "the report sheet's Save asks for the policy");
  assert.equal(app.split("{ standalone: true }").length - 1, 0, "and no other standalone page is written by the page");
});

// ================================================================== package 14, stage 3 (builder X)
// plan 2.4.2 and 2.6.6 (EP-4, EP-6, EP-12, EP-15): a refusal says what was pasted; newPlan names the plan's field a refusal
// concerns, with the planner's message for it; the rehearsal's warnings and refusals carry their fix; an International
// cell's note is neutral. Zombie mode only.
test("Package 14 (stage 3): refusals say what was pasted and name the plan's field with its message (EP-4, EP-12, EP-15); rehearsal warnings carry their fix (EP-6)", () => {
  const dec = (s) => X.decode(s, CTX).error, pick = (e) => [e.code, e.key], ck = (s) => /\nCHECK ([0-9a-f]{8})\n/.exec(s)[1];
  assert.deepEqual(dec("Z2-BRA-YLWNIL-I02130A2045102"), { code: "header", key: "refuse.code", detail: "scenario code" }, "a scenario code");
  assert.deepEqual(pick(dec("hello")), ["header", "refuse.header"]);
  const prec = X.newRecord(lurkerPlan(), A, world), pAlt = clone(prec);
  pAlt.plan.title += "!";
  assert.deepEqual(pick(dec(forge(pAlt, { check: ck(X.encode(prec)) }))), ["check", "refuse.checkPlan"], "a plan changed after it was copied");
  const S0 = lurkerSession(), rAlt = clone(S0.rec);
  rAlt.plan.title += "!";
  assert.deepEqual(pick(dec(forge(rAlt, { check: ck(X.encode(S0.rec)) }))), ["check", "refuse.check"], "a record changed in transit");
  assert.equal(X.t("refuse.checkPlan"), "This plan was changed after it was copied. Copy it again from the planner.");
  assert.equal(X.t("refuse.code"), "That is a scenario code: use it in step 1 of Plan an exercise.");
  for (const k of ["refuse.code", "refuse.checkPlan", "refuse.plan", "refuse.planSize", "refuse.planCtrl"]) for (const m of ["zombie", "pathogen"]) assert.ok(!/record/i.test(X.t(k, null, "en", m)), k);
  // newPlan: the field (inject i from 0 and its part; or the plan's field) and its message, never "record"
  const base = { title: "t", scenario: scen("lurker", "356", 3), cell: { kind: "country", home: UAE }, start: { rule: "chosen", day: 98 }, weeks: 3 };
  const err = (o) => { const r = X.newPlan({ ...base, ...o }, CTX); assert.ok(r.error, JSON.stringify(o)); return r.error; };
  const cases = [[{ week: 2, kind: "news" }, "text", "Inject 2 (News, week 2): write the news text"],
    [{ week: 1, kind: "import", key: "242", n: 5000 }, "n", "Inject 2 (Imported cases, week 1): give a number of people from 1 to 1,000"],
    [{ week: 1, kind: "import", key: "242", n: 0 }, "n", "Inject 2 (Imported cases, week 1): give a number of people from 1 to 1,000"],
    [{ week: 1, kind: "import", key: "242", n: "" }, "n", "Inject 2 (Imported cases, week 1): give a number of people from 1 to 1,000"],
    [{ week: 2, kind: "leak", key: "" }, "key", "Inject 2 (Leaked report, week 2): choose a country"],
    [{ week: 8, kind: "leak", key: "586" }, "week", "Inject 2 (Leaked report, week 8): Outside the exercise (week 8 of 3)"],
    [{ week: 1, kind: "order", key: "682", value: "air:shut" }, "value", "Inject 2 (Another government's order, week 1): choose a setting"]];
  for (const [inj, part, msg] of cases) {
    const e = err({ injects: [{ week: 1, kind: "leak", key: "586" }, inj] });
    assert.deepEqual([e.code, e.key, e.field, X.say(e.msg, fmt)], ["schema", "refuse.plan", { f: "inject", i: 1, part }, msg], msg);
  }
  assert.equal(X.t("plan.outside", { week: 8, weeks: 3 }), "Outside the exercise (week 8 of 3)");
  const f1 = err({ weeks: 60 }), f2 = err({ start: { rule: "auto", lead: 3, day: 98 } }), f3 = err({ title: "a\tb" });
  assert.deepEqual([f1.field, X.say(f1.msg, fmt)], [{ f: "weeks" }, "Choose between 1 and 52 weeks."]);
  assert.deepEqual([f2.field, X.say(f2.msg, fmt)], [{ f: "lead" }, "Choose a lead between 7 and 28 days."]);
  assert.deepEqual([f3.code, f3.key, f3.field, f3.msg.key], ["controls", "refuse.planCtrl", { f: "title" }, "refuse.planCtrl"]);
  const many = [];
  for (let j = 0; j < 300; j++) many.push({ week: 1, kind: "news", text: "n" + j });
  const f4 = err({ cell: { kind: "international" }, weeks: 2, injects: many });
  assert.deepEqual([f4.code, f4.key, f4.field, f4.msg.key], ["limits", "refuse.planSize", undefined, "refuse.planSize"]);
  for (const e of [f1, f2, f3, f4]) assert.ok(!/record/i.test(X.say(e.msg, fmt)), e.msg.key);
  // the rehearsal: each scenario warning and refusal with its fix; the weeks the fix gives fit; International's note
  const sp = scen("sprinter", "076", 1), us = scen("shambler", "156", 1), R = (o) => X.rehearse(A, world, { injects: [], ...o });
  const fe = R({ scenario: sp, cell: { kind: "international" }, start: { rule: "chosen", day: 80 }, weeks: 8 }), we = fe.warnings.find((w) => w.key === "warn.endsEarly");
  assert.deepEqual(we.fix, { key: "warn.fixWeeks", params: { n: 3 } });
  assert.deepEqual([X.say(we.fix, fmt), X.t("warn.fixFind")], ["Fix: shorten Weeks to play to 3 or fewer.", "Fix: use Find a scenario."]);
  assert.ok(!R({ scenario: sp, cell: { kind: "international" }, start: { rule: "chosen", day: 80 }, weeks: 3 }).warnings.some((w) => w.key === "warn.endsEarly"), "the fix's weeks fit");
  const fw = R({ scenario: us, cell: { kind: "country", home: "732" }, start: { rule: "auto" }, weeks: 6 });
  assert.deepEqual(fw.warnings.find((w) => w.key === "warn.homeNotReached").fix, { key: "warn.fixFind", params: {} });
  const fr = R({ scenario: sp, cell: { kind: "international" }, start: { rule: "chosen", day: 150 }, weeks: 4 });
  assert.deepEqual(fr.refused.find((r) => r.key === "refuse.endsBeforeStart").fix, { key: "warn.fixDay", params: {} }, "a chosen start past the run's end: choose an earlier day (C4-5)");
  assert.equal(X.t("warn.fixDay"), "Fix: choose an earlier start day.");
  const fi = R({ scenario: us, cell: { kind: "international" }, start: { rule: "chosen", day: 30 }, weeks: 6 }).unsupported.map((u) => u.reasonKey);
  assert.ok(fi.includes("rh.cell") && !fi.includes("unsupported.cell"), fi.join());
  assert.equal(X.t("rh.cell"), "Home-country dates do not apply to an International cell.");
  assert.equal(X.t("warn.heading"), "Check before you run");
  // (stage 5's fix round) EP-15: a plan cut short, with its CHECK line gone or its header wrong is called a plan, and the code stays
  // "header"; a record keeps its words. C4-1: only spaces are no text
  const pt = X.encode(prec), rt = X.encode(S0.rec), noCheck = (s) => s.split("\n").filter((l) => !l.startsWith("CHECK ")).join("\n"), wrong = (s) => s.replace("ZED-EXERCISE 1", "ZED-EXERCISE 9");
  // (RI-G5R1-2) a cut text is called a plan only where its plan phase shows; cut before its session's phase, a plan or a record is called
  // neither; a record cut where its own phase shows keeps its words
  const flatOf = (s) => s.split("\n").map((l) => l.trim()).join(""), early = (s) => s.split("\n").slice(0, 4).join("\n");
  const upTo = (s, w) => { const L = s.split("\n"); for (let k = 1; k <= L.length; k++) if (flatOf(L.slice(0, k).join("\n")).includes(w)) return L.slice(0, k).join("\n"); return null; };
  const pCut = upTo(pt, '"session":{"phase":"plan"'), rCut = upTo(rt, '"session":{"phase":' + JSON.stringify(S0.rec.session.phase));
  assert.ok(pCut && rCut && S0.rec.session.phase !== "plan" && !/CHECK/.test(pCut + rCut) && ![early(pt), early(rt)].some((x) => flatOf(x).includes('"session"')), "each cut stands where it is meant to");
  assert.deepEqual(pick(dec(pCut)), ["header", "refuse.cutPlan"], "a plan cut short where its plan phase shows");
  assert.deepEqual(pick(dec(early(pt))), ["header", "refuse.cut"], "a plan cut before its session");
  assert.deepEqual(pick(dec(early(rt))), ["header", "refuse.cut"], "a record cut before its session");
  assert.deepEqual(pick(dec(rCut)), ["header", "refuse.header"], "a record cut where its phase shows");
  const jr = flatOf(rt.split("\n").slice(2).join("\n")), ph = jr.indexOf('"session":{"phase":"');
  assert.ok(ph > 0, "the record's phase");
  assert.deepEqual(pick(dec(rt.split("\n").slice(0, 2).join("\n") + "\n" + jr.slice(0, ph + 22))), ["header", "refuse.cut"], "a text cut inside its session's phase");
  assert.equal(X.t("refuse.cut"), "This text is cut short: its last line is missing. Copy it again in full.");
  for (const m of ["zombie", "pathogen"]) assert.ok(!/record|plan/i.test(X.t("refuse.cut", null, "en", m)), "refuse.cut names neither, " + m);
  assert.deepEqual(pick(dec(noCheck(pt))), ["header", "refuse.cutPlan"], "a plan with no CHECK line");
  assert.deepEqual(pick(dec(wrong(pt))), ["header", "refuse.checkPlan"], "a plan with a wrong header");
  assert.deepEqual(pick(dec(noCheck(rt))), ["header", "refuse.header"], "a record with no CHECK line");
  assert.deepEqual(pick(dec(wrong(rt))), ["header", "refuse.header"], "a record with a wrong header");
  assert.deepEqual(pick(dec("ZED-EXERCISE 1\nhello")), ["header", "refuse.header"], "a header and nothing of a plan");
  // (RI-G5R2-2) a text cut in its statement block, before its first brace, names neither, in either mode: a disease plan's first four lines
  // (header, statement, the disease sentence and the stamp), and a plan or a record cut after its statement; a header alone keeps its words
  const ppt = X.encode(X.newRecord(planOfP({ scenario: pgScen("covid", "156", 2), cell: { kind: "international" }, start: { rule: "chosen", day: 46 }, weeks: 2 }), PX, world));
  const two = (x) => x.split("\n").slice(0, 2).join("\n");
  assert.ok(!early(ppt).includes("{") && early(pt).includes("{") && ppt.split("\n").length > 6, "a disease plan's first four lines hold no brace");
  assert.deepEqual(pick(dec(early(ppt))), ["header", "refuse.cut"], "a disease plan cut in its statement block");
  for (const [x, w] of [[ppt, "a disease plan"], [pt, "a plan"], [rt, "a record"]]) assert.deepEqual(pick(dec(two(x))), ["header", "refuse.cut"], w + " cut after its statement");
  assert.deepEqual(pick(dec(pt.split("\n")[0])), ["header", "refuse.header"], "a header alone");
  assert.ok(!/record/i.test(X.t("refuse.cutPlan")), "refuse.cutPlan");
  const sp1 = err({ injects: [{ week: 1, kind: "news", text: " \n  " }] });
  assert.deepEqual([sp1.field, X.say(sp1.msg, fmt)], [{ f: "inject", i: 0, part: "text" }, "Inject 1 (News, week 1): write the news text"], "a news text of spaces");
  const okp = X.newPlan({ ...base, injects: [{ week: 1, kind: "order", key: "682", value: "air:closed", text: "   " }] }, CTX);
  assert.equal(okp.plan.injects[0].text, undefined, "an order's Text of spaces is no text");
  assert.equal(X.newPlan({ ...base, injects: [{ week: 1, kind: "news", text: " kept as typed " }] }, CTX).plan.injects[0].text, " kept as typed ", "text is not trimmed");
});

// plan 2.4.4 and 2.2.4 (ER-6, ER-13, ER-17): the border desk's own airports and borders, officially open or closed and since
// when, from the public flags; the closure prompt's effective day; Reopen after an answer; a plan in the comparison.
test("Package 14 (stage 3): the border desk shows the home's airports and borders from the public flags and the closure prompt uses the effective day (ER-6); Reopen after an answer (ER-17); a plan in the comparison (ER-13)", () => {
  const S = X.begin(A, world, lurkerPlan({ weeks: 3 }), {}).session, i = idx(UAE);
  S.begin();
  for (const d of S.due()) S.issue(d.id);
  assert.ok(S.stage({ role: "border", kind: "air", value: "closed" }).ok);
  assert.ok(S.stage({ role: "foreign", kind: "req.close", key: "682", value: "border" }).ok);
  assert.ok(S.commit().ok);
  const yours = () => {
    const pub = A.pub(S.sim, S.obs, null, { cell: S.rec.plan.cell, fmt }), sec = X.brief(pub, { role: "border", fmt }).sections.find((s) => s.id === "yours");
    assert.ok(!X.brief(pub, { role: "health", fmt }).sections.some((s) => s.id === "yours"), "the border desk's alone");
    assert.equal(sec.heading, "Your airports and borders");
    // independently: the first day of the home's current run of each public flag, read forwards
    const since = (b) => { let s = -1; for (let d = 0; d <= pub.day; d++) s = S.obs.view(d).flags[i] & b ? (s < 0 ? d : s) : -1; return s; };
    const want = (label, b, closed) => [label, since(b) >= 0 ? closed : "Open", since(b) >= 0 ? "Since day " + since(b) : undefined];
    assert.deepEqual(sec.rows.map((r) => [r.label, r.value, r.note]), [want("Your airports", 1, "Flights grounded"), want("Your borders", 2, "Sealed")]);
    return since(1);
  };
  yours();
  // a facilitator's answer after the commit blocks Reopen, and says so; an inject after it, as before (P10-5)
  const q = [...S.requests().values()].find((r) => r.act.kind === "req.close");
  assert.ok(!S.answer(q.act.seq, "decline").error);
  assert.deepEqual(S.canReopen(), { ok: false, reasonKey: "desk.reopenAnswer" });
  assert.equal(X.t("desk.reopenAnswer"), "An answer followed the commit: decisions stand");
  const { until } = S.play(1);
  S.stepTo(until);
  S.arrive();
  assert.ok(yours() > 98, "grounded by the room's order, since the day it took effect");
  // the closure prompt: the order met a closure already in force (its day), unless an order had reopened it
  const rp = (truth, decs) => ({ header: { cell: { home: UAE }, versions: { mode: "zombie" } }, decisions: decs, injects: [], requests: [], weeks: [],
    reveal: { home: { key: UAE, truth }, coverups: [], world: { cases: [1, 2] }, silent: { count: 0 } } });
  const shut = { kind: "air", value: "closed", day: 49, k: 3, out: { applied: true } }, opened = { kind: "air", value: "open", day: 42, k: 2, out: { applied: true } };
  assert.deepEqual(X.prompts(rp({ airDay: 35, borderDay: -1 }, [shut]))[0], { key: "prompt.closureEarlier", params: { what: "air", day: 35, week: 3 } });
  assert.deepEqual(X.prompts(rp({ airDay: 50, borderDay: -1 }, [shut]))[0], { key: "prompt.closureBefore", params: { what: "air", day: 50 } });
  assert.deepEqual(X.prompts(rp({ airDay: 35, borderDay: -1 }, [opened, shut]))[0], { key: "prompt.closureBefore", params: { what: "air", day: 50 } }, "reopened by an order before");
  assert.equal(X.t("prompt.closureEarlier", { what: "airports", day: 35, week: 3 }), "Your airports were already closed, since day 35, when the room ordered them closed in week 3. What did the order add?");
  // the report carries the home's closure days from adapter.truth's row (nothing new is computed)
  const L = lurkerSession(), rep = X.aar({ adapter: A, record: L.rec, exercise: L.result() }), tr = A.truth(L.result().sim, L.result().obs, UAE, rep.header.end);
  assert.deepEqual([rep.reveal.home.truth.airDay, rep.reveal.home.truth.borderDay], [tr.airDay, tr.borderDay]);
  // a plan pasted into the comparison is refused as a plan
  assert.equal(X.compare([L.rec, X.newRecord(L.rec.plan, A, world)]).cells[1].reasonKey, "aar.cmp.plan");
  assert.equal(X.t("aar.cmp.plan"), "That is a plan; paste a finished record");
  // ER-17's words for the page: a request in a few words, Truth now's labelled fields
  assert.equal(X.t("req.ask.air", { role: "Foreign affairs", country: "Brazil" }), "Foreign affairs asks Brazil to ground flights");
  assert.equal(X.STRINGS.en["req.ask.share"], undefined, "a shared-figures request never reaches the panel's list");
  assert.deepEqual([X.t("tn.firstNot"), X.t("tn.firstNot", null, "en", "pathogen")], ["First infection: not yet", "Infection first reached it: not yet"]);
});

// plan 2.2.4 and 2.4.4 (ER-5, ER-7, ER-14): a reason chip is a reason; the week-by-week chart's floor, its points by day,
// title, axis values, week labels and legend, and the sentence that replaces it; the briefing's card 2 in both modes.
test("Package 14 (stage 3): the report counts a reason chip as a reason (ER-5) and draws the week-by-week chart with a floor, its title, axis values, week labels by day and a legend (ER-7); briefing card 2 (ER-14)", () => {
  const S = drive(lurkerPlan(), (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) {
      assert.ok(S.stage({ role: "health", kind: "public", reason: "We know", chips: ["own"], conf: "high" }).ok);
      assert.ok(S.stage({ role: "border", kind: "air", value: "closed", chips: ["precaution"], conf: "medium" }).ok);
      assert.ok(S.stage({ role: "foreign", kind: "req.share", key: "586" }).ok);
    }
    return 1;
  });
  const rep = X.aar({ adapter: A, record: S.rec, exercise: S.result() }), lines = X.aarText(rep, fmt).split("\n");
  const after = (head) => { const j = lines.findIndex((l) => l.startsWith(head)); assert.ok(j >= 0, head); return lines.slice(j + 1, j + 4); };
  assert.deepEqual(after("Week 1, Border and aviation authority: Home airports").slice(0, 2), ["Reason: Precaution", "Confidence: Medium"], "chips only");
  assert.deepEqual(after("Week 1, Health ministry: Go public now"), ["Reason: We know", "Reasons: Ministry's own count", "Confidence: High"], "text and chips");
  assert.equal(after("Week 1, Foreign affairs: Ask a country to share its figures")[0], "No reason recorded.", "neither");
  assert.deepEqual(rep.prompts.filter((p) => p.key === "prompt.noReason").map((p) => p.params.n), [2], "the request and week 2's No change, never the chips");
  // the chart: a floor of 10, points by day (a two-week gap twice a week's), ticks 0, half and top, week labels, no
  // point for a missing value, low when every value is under the floor
  const ser = (a, b) => [{ id: "rep", label: "Reported", values: a }, { id: "act", label: "True", values: b }], xs = [[98, "1"], [105, "2"], [119, "End"]];
  const pts = (d) => [...d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  const c1 = X.aarChart(ser([0, 0, 0], [0, 1, 2]), 600, 240, xs), [, T0, , B] = c1.box, p1 = pts(c1.paths[1].d);
  assert.deepEqual([c1.max, c1.top, c1.low, c1.ticks.map((k) => k.v), c1.marks.map((m) => m.label)], [2, 10, true, [0, 5, 10], ["1", "2", "End"]]);
  assert.ok(Math.abs(B - p1[2][1] - (B - T0) * 0.2) < 0.2, "2 against the floor of 10 is drawn at a fifth of the height");
  assert.ok(Math.abs(p1[2][0] - p1[1][0] - 2 * (p1[1][0] - p1[0][0])) < 0.2, "the points stand by day");
  const c2 = X.aarChart(ser([3, 20, 37], [5, 30, null]), 600, 240, xs);
  assert.deepEqual([c2.top, c2.low, c2.ticks.map((k) => k.v), pts(c2.paths[1].d).length], [40, false, [0, 20, 40], 2]);
  // the report's page: a visible title, the axis values, the week labels and the legend; a sentence when every value is low
  const page = (vals) => { const r = clone(rep); r.weeks.forEach((w, j) => Object.assign(w.row.home, vals(j))); Object.assign(r.endRow.row.home, vals(r.weeks.length)); return X.aarHTML(r, fmt); };
  const big = page((j) => ({ rep: 10 * j, own: 12 * j, act: 30 + j })), small = page(() => ({ rep: 1, own: 0, act: 2 })), label = X.t("aar.chart", { Country: fmt.nameStart(UAE) });
  assert.ok(big.includes(`<p class="ex-chart-t">${label}</p><svg role="img" aria-label="${label}"`), "the chart's visible title");
  for (const s of ["0", "20", "40", "1", "2", "End", "Reported", "Ministry&#39;s count", "True"]) assert.ok(big.includes(`>${s}</text>`), "the chart shows " + s);
  assert.ok(!small.includes("<svg") && small.includes(`<p>${X.t("aar.chartLow", { n: 10 })}</p>`), "every value under the floor: a sentence");
  assert.equal(X.aarText(rep, fmt).includes("<"), false, "the text form has no chart");
  // the briefing's card 2
  assert.equal(X.t("card.unknown"), "The facilitator has not told you where the outbreak began or what strain it is; you will learn what the news and official figures show.");
  assert.equal(X.t("card.unknown", null, "en", "pathogen"), "The facilitator has not told you where the outbreak began or what disease it is; you will learn what the news and official figures show.");
});

// plan 2.2.4 (ER-12, ER-13), stage 3's page keys: in the report's page each decision's first line carries its seq (the
// page's leave-one-out button goes at the end of that decision), and the comparison is a side-by-side table, a column per
// cell named from its order, kind and home, its rows in each mode's words; the text keeps its lines.
test("Package 14 (stage 3, the page): the report's page marks each decision's first line with its seq (ER-12) and shows the comparison as a side-by-side table (ER-13), the text unchanged", () => {
  const S = drive(lurkerPlan(), (S, k) => {
    for (const d of S.due()) S.issue(d.id);
    if (k === 1) { assert.ok(S.stage({ role: "border", kind: "air", value: "closed", reason: "r" }).ok); assert.ok(S.stage({ role: "health", kind: "public", reason: "r" }).ok); }
    return 1;
  });
  const rep = X.aar({ adapter: A, record: S.rec, exercise: S.result(), compare: X.compare([S.rec, S.rec], { verified: [true, false] }) }), html = X.aarHTML(rep, fmt), text = X.aarText(rep, fmt);
  const dec = html.slice(html.indexOf('<section class="ex-aar-decisions">'), html.indexOf("</section>", html.indexOf('<section class="ex-aar-decisions">')));
  assert.deepEqual([...dec.matchAll(/<p data-seq="(\d+)">([^<]*)<\/p>/g)].map((m) => [+m[1], m[2].split(":")[0]]), rep.decisions.map((d) => [d.seq, "Week " + d.k + ", " + (d.role === "border" ? "Border and aviation authority" : "Health ministry")]));
  assert.ok(!text.includes("data-seq") && text.includes("\nWeek 1, Border and aviation authority: Home airports"), "the text form as it was");
  const cmp = html.slice(html.indexOf('<section class="ex-aar-compare">'));
  const cells = (row) => [...row.matchAll(/<t[hd][^>]*>([^<]*)<\/t[hd]>/g)].map((m) => m[1]);
  const rows = [...cmp.slice(0, cmp.indexOf("</table>")).matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => cells(m[1])), cn = X.t("cell.country.named", { country: fmt.name(UAE) });
  assert.deepEqual(rows[0], [X.t("planner.cellKind"), X.t("aar.cmp.this") + ": " + cn, X.t("aar.cmp.cell", { i: 2, title: cn })], "a column per cell, named from its order, kind and home");
  assert.deepEqual(rows.slice(1).map((r) => r[0]), X.t("aar.cmp.rows").split("|"), "the rows");
  assert.deepEqual(rows.slice(1).map((r) => r[1] === r[2]), [false, true, true, true, true, true], "the same record twice: only the check differs");
  assert.deepEqual(rows[1].slice(1), [X.t("aar.cmp.verified"), X.t("aar.cmp.notVerifiable")]);
  // (G3's fix round 1) a record not checkable here that names another browser: the table says so, as the lines do
  const r2 = clone(S.rec);
  r2.meta = Object.assign({}, r2.meta, { browser: "gecko" });
  const ob = X.aarHTML(X.aar({ adapter: A, record: S.rec, exercise: S.result(), compare: X.compare([S.rec, r2], { verified: [true, false], browser: "blink" }) }), fmt);
  const obRow = [...ob.slice(ob.indexOf('<section class="ex-aar-compare">')).matchAll(/<tr>(.*?)<\/tr>/g)][1][1];
  assert.equal(cells(obRow)[2], X.t("aar.cmp.notVerifiable") + " · " + X.t("aar.cmp.otherBrowser", { family: "gecko" }), "the other browser named in the table");
  assert.ok(!/<p>/.test(cmp.slice(0, cmp.indexOf("</section>"))) && text.includes("\n" + X.t("aar.cmp.this") + ": "), "the page's table in place of the lines, which the text keeps");
  const pg = X.t("aar.cmp.rows", null, "en", "pathogen").split("|");
  assert.deepEqual([pg.length, pg.filter((r, j) => r !== X.t("aar.cmp.rows").split("|")[j]).length, /victim/i.test(pg.join())], [6, 1, false], "disease mode's rows: infections, never victims");
});

// plan 5.4 (stage 3's stop and the user's answers): the written report's reveal says "1 true victim" when exactly one
// victim is true (ER-17); package 10's report of the same record differs from it in that one line only
test("Package 14 (stage 3): the written report's reveal says \"1 true victim\" when exactly one victim is true (ER-17), its one difference from package 10's", () => {
  const X10 = package10Build(), S = drive(lurkerPlan(), () => 1), rep = X.aar({ adapter: A, record: S.rec, exercise: S.result() });
  const sec = (Xm, r) => Xm.aarText(r, fmt).split("\n\n").find((b) => b.startsWith(X.t("aar.s.reveal") + "\n")).split("\n");
  for (const asOf of [rep.reveal.home.official.asOf, -1]) {
    const lines = {};
    for (const v of [1, 3]) { const r = clone(rep); r.reveal.home.truth.victims = v; r.reveal.home.official.asOf = asOf; lines[v] = [sec(X, r), sec(X10, r)]; }
    const [now, p10] = lines[1], diff = now.map((l, j) => j).filter((j) => now[j] !== p10[j]);
    assert.equal(now.length, p10.length);
    assert.deepEqual(diff.map((j) => [/ 1 true victim$/.test(now[j]), now[j] + "s" === p10[j]]), [[true, true]], "one line, its singular");
    assert.deepEqual(lines[3][0], lines[3][1], "3 true victims: package 10's section");
    assert.equal(X.t(asOf >= 0 ? "rv.homeCases1" : "rv.homeCasesNone1", { rep: "1", day: 1 }, "en", "pathogen"), X.t(asOf >= 0 ? "rv.homeCases" : "rv.homeCasesNone", { rep: "1", day: 1, tru: "1" }, "en", "pathogen"), "disease mode reads as before");
  }
});

// plan 5.4 (the re-check's result, the fix round on the running exercise): a standing closure's day is the baseline's, so it says so and
// never reads as a second closure after the room's own order (ER-6; the whole sentence stays, P10-8's pin); a count of 1 is singular
// by keys of its own, and package 10's keys keep their words for every other count (rcU5-4); the chart's true line differs from the
// reported one by more than colour and its last label ends at the box's edge, with the report's text unchanged (RA-G3R3-4).
test("Package 14 (stage 5): a standing closure names the run it comes from (ER-6), a count of 1 is singular (rcU5-4), and the chart's true line is dotted (RA-G3R3-4)", () => {
  const S = drive(lurkerPlan(), (S, k) => { for (const d of S.due()) S.issue(d.id); if (k === 1) assert.ok(S.stage({ role: "border", kind: "air", value: "closed", reason: "r" }).ok); return 1; });
  const bl = X.replay(A, world, S.rec, { skip: X.SKIP_BASELINE }), rep = X.aar({ adapter: A, record: S.rec, exercise: S.result(), baseline: bl });
  const seenOf = (r) => X.aarText(r, fmt).split("\n").filter((l) => l.startsWith("Seen"));
  // ER-6: the sentence behind its lead-in, after "It applied", for each of the two kinds; none on its own; "never" as it was
  for (const [kind, what] of [["air", "airports"], ["border", "borders"]]) {
    const r = clone(rep), d = r.decisions.find((x) => x.kind === "air");
    d.kind = kind; d.standing = 40;
    const ls = X.aarText(r, fmt).split("\n"), i = ls.indexOf("With none of your decisions: Standing policy closed your " + what + " on day 40.");
    assert.ok(i > 0 && ls.findIndex((l) => l.startsWith("It applied from day ")) < i, what);
    assert.equal(ls.filter((l) => l.startsWith("Standing policy closed")).length, 0, "no bare sentence");
    d.standing = -1;
    assert.ok(X.aarText(r, fmt).split("\n").includes(X.t("aar.dec.standingNever")), "never");
  }
  // rcU5-4
  const dec = (over, effect) => { const r = clone(rep), d = r.decisions[0]; Object.assign(d.seen, over); if (effect) d.effect = effect; return seenOf(r)[0]; };
  assert.equal(dec({ rep: 0, asOf: 92, act: 1 }), "Seen: 0 reported active cases as of day 92. True that day: 1 active case.");
  assert.equal(dec({ rep: 1, asOf: 92, act: 1 }), "Seen: 1 reported active case as of day 92. True that day: 1 active case.");
  assert.equal(dec({ rep: 1, asOf: 92, act: 3 }), "Seen: 1 reported active case as of day 92. True that day: 3 active cases.");
  assert.equal(dec({ rep: 2, asOf: 92, act: 3 }), X.t("aar.dec.seen", { rep: "2", asOf: 92, act: "3" }), "package 10's words for any other count");
  assert.equal(dec({ asOf: -1, act: 1 }), "Seen: no report yet. True that day: 1 active case.");
  assert.equal(dec({ asOf: -1, act: 3 }), X.t("aar.dec.seenNone", { act: "3" }));
  const c = fmt.name(UAE);
  assert.equal(dec({ rep: 0, asOf: 92, act: 1 }, "request"), "Seen in " + c + ": 0 reported active cases as of day 92. True that day: 1 active case.");
  assert.equal(dec({ asOf: -1, act: 1 }, "request"), "Seen in " + c + ": no report yet. True that day: 1 active case.");
  assert.equal(dec({ asOf: -1, act: 3 }, "request"), X.t("aar.dec.seenNoneIn", { country: c, act: "3" }));
  // disease mode's lines have no noun beside the count, so a count of 1 reads as before
  const SP = driveP(planOfP({ scenario: pgScen("covid", "156", 2), cell: { kind: "country", home: "156" }, start: { rule: "chosen", day: 46 }, weeks: 1 }), (S) => { assert.ok(S.stage({ role: "border", kind: "air", value: "closed", reason: "r" }).ok); return 1; });
  const rp = clone(X.aar({ adapter: PX, record: SP.rec, exercise: SP.result() }));
  Object.assign(rp.decisions[0].seen, { rep: 1, asOf: 40, act: 1 });
  assert.equal(X.aarText(rp, fmtP).split("\n").find((l) => l.startsWith("Seen")), X.t("aar.dec.seen", { rep: "1", asOf: 40, act: "1" }, "en", "pathogen"));
  // RA-G3R3-4
  const week = (h) => h.slice(h.indexOf('<section class="ex-aar-weeks">'), h.indexOf("</section>", h.indexOf('<section class="ex-aar-weeks">')));
  const r2 = clone(rep);
  r2.weeks.forEach((w, k) => { if (w.row) { w.row.home.rep = 100 * (k + 1); w.row.home.act = 300 * (k + 1); } });
  r2.endRow.row.home.rep = 500; r2.endRow.row.home.act = 900;
  const wk = week(X.aarHTML(r2, fmt)), last = [...wk.matchAll(/<text x="([\d.]+)" y="[\d.]+" text-anchor="(\w+)">/g)].pop();
  assert.ok(/<path class="ex-line-act" stroke-dasharray="2 3" d="/.test(wk) && !/<path class="ex-line-rep" stroke-dasharray/.test(wk), "the true line, in the chart and its legend");
  assert.ok(last, "the last label");
  assert.ok(!X.aarText(r2, fmt).includes("stroke"), "the text has no chart");
  const end = [...wk.matchAll(/<text x="([\d.]+)" y="(\d+)" text-anchor="(\w+)">([^<]*)<\/text>/g)].filter((m) => +m[1] > 578);
  assert.ok(end.length >= 1 && end.every((m) => m[3] === "end"), "the label at the right edge ends there");
});
