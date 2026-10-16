// SPEC §3.9 and §5.10 (package 10, exercise mode): src/exercise.js, ZExercise (owner X). Tests P10-1 … P10-10 of the
// package-10 plan (docs/package-10-plan.md section 4.1). The world is built once with buildZData; every run is short.
//
// P10-9 reads README.md and SPEC.md in memory and counts substrings only: no assertion prints their text (README lines
// 64–493 are never printed). It skips, saying why, until the spec and README passes have written the statement.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { createRequire } from "node:module";
import { readFileSync, existsSync } from "node:fs";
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
// The engine contract, quoted once (plan section 3.2): the members the adapter may touch.
const CONTRACT = {
  ZSim: ["createSim", "encode", "VERSION", "PARAM_META"],
  ZOfficial: ["observe", "CONSTANTS", "VERSION"],
  sim: ["step", "clone", "setOverride", "setParams", "seedOutbreak", "_denying", "_announce", "_writeRow", "_knAct", "_knAsOf", "_knPub", "state", "history", "hist",
    "dayView", "day", "outcome", "events", "world", "params", "overrides", "_annAt"],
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
  assert.ok(ft.includes(`In this run, without this order, the world would have had ${lw.v} victims by day ${lw.day} instead of ${lw.w}. Decisions interact; this is one run, not a forecast.`));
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
