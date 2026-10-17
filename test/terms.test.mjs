// Package 11 (pathogen mode, docs/package-11-plan.md §6.2 and §9; SPEC §3.10): ZTerms, the page's keyed per-mode strings
// (src/terms.js, Builder P). It loads with no DOM; its tables are frozen; both modes have the same keys and the same
// named placeholders; the zombie values are package 10's literals (a frozen fixture, and each still among the page's own
// sources, where zombie mode renders them from); no pathogen string says a banned word, and none but the stamp the
// words the framing scan bans.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const SRC = path.join(ROOT, 'src', 'terms.js');

// The zombie values: the page's literals at package 10's acceptance (src/app.js and src/index.html at 5227a32), as
// src/terms.js carries them. Frozen here: a change to a zombie value is a change to the zombie page.
const ZOMBIE_FIXTURE = Object.freeze({
  "mast.standfirst": "A fictional zombie virus, simulated across {n} countries.",
  "headline.none": "Patient zero confirmed",
  "tile.people": "Humans left",
  "tile.people.fog": "Humans left (reported)",
  "tile.people.share": "{pct} of start",
  "tile.active": "Zombies",
  "tile.active.fog": "Zombies (reported)",
  "tile.third": "Countries fallen",
  "tile.third.fog": "Countries fallen (known)",
  "map.metric": "Show humans left",
  "legend.st4": "Overrun",
  "legend.st1.title": "Under 1 in a million people infected",
  "legend.metric.title": "Share of the starting population still human",
  "legend.metric.fogTitle": "Share of the starting population still human, as reported",
  "legend.metric.fogHead": "Reported humans left",
  "legend.cleared.title": "Infection gone after it arrived",
  "legend.flight.title": "Arc: bitten travellers in the air",
  "legend.sea.title": "Dashed curve: bitten people crossing by ferry or boat",
  "legend.regions": "Regions: untouched, infected, overrun, fallen",
  "tl.band.0": "Humans",
  "tl.band.1": "Bitten",
  "tl.band.2": "Zombies",
  "tl.band.3": "Dead",
  "tl.log.0": "Zombies (log)",
  "tl.log.1": "Bitten (log)",
  "tl.off.1": "Zombies (reported)",
  "tl.valuetext": "Day {day}: {a} humans, {b} zombies",
  "tl.valuetext.fog": "Day {day}: {a} humans reported, {b} zombies reported",
  "ghost.label": "Without {what}: {pct} left",
  "ghost.kept": "{kept}: {pct} left",
  "ghost.sentence": "{what}: {pct} of humans left by day {day}, against {was} {kept} ({diff}).",
  "resp.note": "Changes apply immediately. The old future stays as a dashed ghost line on the timeline.",
  "resp.policy.0": "Lax: no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses.",
  "resp.cordon.1": "Hot zones: only where martial law has been declared.",
  "feed.lockdown": "Martial law declared in {n} countries",
  "feed.cleared": "{n} countries declare themselves zombie-free",
  "feed.coverup": "Officials in {n} countries deny reports of attacks",
  "feed.detectedLeak": "Leaked videos force {n} governments to admit their outbreaks",
  "fog.milestone": "Reported zombie count passes {label}",
  "co.outbreak": "Patient zero: {country}",
  "co.leak": "{country}: video leaks",
  "co.lockdown": "Martial law in {country}",
  "co.cleared": "{country} is zombie-free",
  "co.coverup": "{country} denies attacks",
  "tip.people": "Humans left",
  "tip.active": "Zombies",
  "tip.active.fog": "Reported zombies",
  "tip.dead.fog": "Reported dead",
  "tip.origin": "Patient zero began here",
  "first.origin": "{day}, patient zero",
  "route.origin": "Patient zero",
  "cp.people": "Humans left",
  "cp.people.fog": "Humans left (reported)",
  "cp.active": "Zombies",
  "cp.active.fog": "Reported zombies",
  "cp.exposed": "Bitten",
  "cp.dead": "Dead",
  "cp.dead.fog": "Reported dead",
  "cp.fifth": "In hiding",
  "cp.route": "Route from patient zero",
  "cp.why": "Why it held or fell",
  "cp.origin": "Patient zero{where} · Day {day}",
  "cp.origin.fog": "Patient zero began here. No reported cases yet.",
  "cp.origin.leak": "video leaked",
  "cp.origin.forced": "forced by martial law",
  "cp.chip.lockdown": "Martial law",
  "cp.basis": "Martial law declared on day {day}, ordered on its own count of {n} active case{s} as of day {asOf} (report of day {pub}).",
  "cp.basis.fog": "Martial law was ordered on the government's own count.",
  "why.leak": " It admitted the outbreak on day {day}, after video leaked.",
  "why.fog": "Officials report {cases} cases and {dead} dead as of day {day}. {every}",
  "ec.title.contained": "Contained. Day {day}.",
  "ec.title.big": "The dead are gone. Day {day}.",
  "ec.title.night": "The long night. Day {day}.",
  "ec.sub.contained": "{n} countries hit, {deaths} dead.",
  "ec.sub.big": "The last zombie fell on day {day}, at a cost of {deaths} lives.",
  "ec.sub.night": "{humans} humans hold the line against {active} undead.",
  "ec.peak": "Peak zombies",
  "ec.lost": "Humans lost",
  "ec.countries": "Countries fallen",
  "ec.fastest": "Fastest fall",
  "rv.dead": "Dead",
  "rv.gap": "{country}: {a} reported, {b} in truth ({ratio})",
  "rv.firstOnly": "{country}: only its first case reported, {b} in truth",
  "rv.coverup.one": "The cover-up in {country} hid {b} victims for {n} day",
  "rv.coverup.other": "The cover-up in {country} hid {b} victims for {n} days",
  "odds.run": "Run {n} futures",
  "odds.blurb": "Replay this outbreak {n} times from day 0, with the same settings and different luck.",
  "odds.unit": "futures",
  "odds.unitOf": "of futures {verb}",
  "odds.running": "Running future {k} of {n}…",
  "live.start": "{kind}: {preset} strain, patient zero in {where}. ",
  "setup.pz": "Patient zero",
  "setup.preset": "Strain",
  "setup.custom": "Your own mix of strain settings.",
  "setup.fogHelp": "Figures arrive late and under-counted, and stop when a government falls. The truth is revealed at the end. The outbreak itself is the same, so scenario codes don't change.",
  "setup.loaded": "Scenario loaded: {where}, {preset} strain, seed {seed}.",
  "ost.lockdown": "Martial law",
  "board.hit": "{txt} lost",
  "board.hold": "{txt} left",
  "board.aria.hit": "{rank}. {name}: {txt} of humans lost",
  "board.aria.hold": "{rank}. {name}: {txt} of humans left",
  "board.aria.holdFog": "{rank}. {name}: {txt} of humans left, as reported",
  "tbl.people": "Humans left %",
  "tbl.active": "Zombies",
  "tbl.people.fog": "Humans left % (reported)",
  "tbl.active.fog": "Reported zombies",
});

async function load() {
  const ctx = vm.createContext({});
  vm.runInContext(await readFile(SRC, 'utf8'), ctx, { filename: 'src/terms.js' });
  return ctx.ZTerms;
}
const deepFrozen = (o) => !o || typeof o !== 'object' || (Object.isFrozen(o) && Object.values(o).every(deepFrozen));

test('P11-T: ZTerms loads in a bare vm context (no window, no document) and is deeply frozen', async () => {
  const Z = await load();
  assert.equal(typeof Z, 'object');
  assert.equal(Z.VERSION, '1');
  assert.equal(typeof Z.t, 'function');
  assert.deepEqual(Object.keys(Z.STRINGS), ['zombie', 'pathogen']);
  assert.ok(deepFrozen(Z), 'ZTerms and every table frozen');
  assert.throws(() => { 'use strict'; Z.STRINGS.zombie['tile.people'] = 'x'; });
  // the same module under Node's require
  assert.deepEqual(Object.keys(require(SRC).STRINGS.pathogen), Object.keys(Z.STRINGS.pathogen));
});

test('P11-T: both modes have the same keys and, per key, the same named placeholders', async () => {
  const Z = await load(), zk = Object.keys(Z.STRINGS.zombie), pk = Object.keys(Z.STRINGS.pathogen);
  assert.deepEqual([...pk].sort(), [...zk].sort());
  assert.ok(zk.length >= 100, zk.length + ' keys');
  for (const k of zk) {
    assert.equal(typeof Z.STRINGS.zombie[k], 'string', k);
    assert.equal(typeof Z.STRINGS.pathogen[k], 'string', k);
    assert.deepEqual(Z.placeholders(Z.STRINGS.pathogen[k]), Z.placeholders(Z.STRINGS.zombie[k]), k);
  }
  // a plural key has both forms, in both modes
  for (const k of zk.filter((x) => /\.(one|other)$/.test(x))) {
    const base = k.replace(/\.(one|other)$/, '');
    assert.ok(Z.STRINGS.zombie[base + '.one'] !== undefined && Z.STRINGS.zombie[base + '.other'] !== undefined, base);
  }
  // pathogen-only strings never shadow a shared key, and their plurals come in pairs
  for (const k of Object.keys(Z.PATHOGEN)) {
    assert.equal(Z.STRINGS.zombie[k], undefined, k);
    if (/\.(one|other)$/.test(k)) { const b = k.replace(/\.(one|other)$/, ''); assert.ok(Z.PATHOGEN[b + '.one'] && Z.PATHOGEN[b + '.other'], b); }
  }
});

test('P11-T: the zombie values equal the frozen fixture of package 10\'s literals, each still in the page\'s sources', async () => {
  const Z = await load();
  assert.deepEqual({ ...Z.STRINGS.zombie }, { ...ZOMBIE_FIXTURE });
  // Zombie mode renders these surfaces from the page's own literals: every fixed fragment of every value (3 characters
  // or more between placeholders) is in src/app.js or src/index.html (a fragment whose last word is chosen in the code,
  // "of humans {lost|left}", as its head and the quoted word).
  const src = ((await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8')) + (await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'))).replace(/\\'/g, "'");
  const found = (f) => src.includes(f) || (/^(.*\S) (\S+)$/.test(f) && src.includes(RegExp.$1) && src.includes("'" + RegExp.$2 + "'"));
  const missing = [];
  for (const [k, v] of Object.entries(ZOMBIE_FIXTURE)) {
    for (const f of v.split(/\{[A-Za-z][A-Za-z0-9]*\}/).map((x) => x.trim()).filter((x) => x.length >= 3)) if (!found(f)) missing.push(k + ': ' + f);
  }
  assert.deepEqual(missing, []);
});

test('P11-T: no pathogen string says a banned word; none but the stamp says forecast, prediction, projection or futures; none claims a detection before one or calls a person not reported uninfected', async () => {
  const Z = await load(), X = require(path.join(ROOT, 'src', 'exercise.js'));
  // the exercise's pathogen ban list, less "region" (the page keeps region text inside [data-regional], U4-7)
  assert.deepEqual([...Z.BAN], X.BAN.pathogen.filter((w) => w !== 'region'));
  const all = Object.entries(Z.STRINGS.pathogen).concat(Object.entries(Z.PATHOGEN));
  const bad = [];
  for (const [k, v] of all) {
    for (const w of Z.BAN) if (new RegExp('\\b' + w.replace(/ /g, '\\s+'), 'i').test(v)) bad.push(k + ' says ' + w);
    if (k !== 'stamp' && /\b(forecast|prediction|projection|futures)/i.test(v)) bad.push(k + ' says ' + v);
  }
  assert.deepEqual(bad, []);
  // R-T round 5: no pathogen string equates "not reported" with "uninfected" or claims a detection before one. The
  // headline with no news says no outbreak has been reported (never "confirmed"), and once a government has announced
  // it is the exercise desk's own line; the Holding out tab's value in fog says "not reported as cases", as its
  // aria-label does; no fog string says uninfected or never infected.
  assert.doesNotMatch(Z.STRINGS.pathogen['headline.none'], /\b(confirm|detect|identif)/i);
  assert.equal(Z.t('pathogen', 'headline.quiet'), X.t('headline.none', null, 'en', 'pathogen'));
  assert.equal(Z.t('pathogen', 'board.hold.fog', { txt: '100%' }), '100% not reported as cases');
  assert.ok(Z.STRINGS.pathogen['board.aria.holdFog'].endsWith('{txt} of people not reported as cases'));
  assert.deepEqual(all.filter(([k, v]) => /fog/i.test(k) && /\b(uninfected|never infected)\b/i.test(v)).map(([k]) => k), []);
  // the framing stamp is the exercise's (J26): one wording on every surface
  assert.equal(Z.STAMP, X.STAMP);
  assert.equal(Z.PATHOGEN.stamp, Z.STAMP);
  assert.equal(Z.STAMP, 'Illustrative scenario: not a forecast');
});

test('P11-T: t() fills placeholders, picks plurals, falls back to the pathogen-only table and returns an unknown key', async () => {
  const Z = await load();
  assert.equal(Z.t('zombie', 'feed.lockdown', { n: 7 }), 'Martial law declared in 7 countries');
  assert.equal(Z.t('pathogen', 'feed.lockdown', { n: 7 }), '7 countries order people to stay at home');
  assert.equal(Z.t('pathogen', 'rv.coverup', { country: 'Peru', b: '12', n: 1 }), 'The cover-up in Peru hid 12 infections for 1 day');
  assert.equal(Z.t('zombie', 'rv.coverup', { country: 'Peru', b: '12', n: 3 }), 'The cover-up in Peru hid 12 victims for 3 days');
  assert.equal(Z.t('pathogen', 'stamp'), Z.STAMP);
  assert.equal(Z.t('zombie', 'stamp'), 'stamp', 'zombie mode never reads the pathogen-only table');
  assert.equal(Z.t('pathogen', 'no.such.key'), 'no.such.key');
  assert.equal(Z.t('pathogen', 'tile.people.share', {}), '{pct} of the world', 'a missing parameter leaves its placeholder');
  assert.equal(Z.t('pathogen', 'map.aria', { day: 3, n: 1 }), 'Day 3: 1 country infected');
});

// R-P round 4: CSS generated content is text a visitor reads too. The odds' empty bar said the zombie outcomes ("Fell ·
// Long night · Contained") through every pathogen run until replays were run; pathogen mode's rule names its own two
// segments, finishOdds' order, from ZTerms. Any other generated text of styles.css that says a zombie word needs the same.
test('P11-T: CSS generated text: the odds\' empty bar names ZTerms\' pathogen segments in pathogen mode and the zombie outcomes in zombie mode; no other generated text says a zombie word without a pathogen rule', async () => {
  const Z = await load();
  const css = (await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8')).replace(/\/\*[\s\S]*?\*\//g, '');
  const gen = [];
  for (const m of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const c = /(?:^|;)\s*content:\s*"([^"]*)"/.exec(m[2]);
    if (c && /[A-Za-z]/.test(c[1])) for (const sel of m[1].split(',')) gen.push([sel.trim().replace(/\s+/g, ' '), c[1]]);
  }
  const of = (sel) => gen.filter(([s]) => s === sel).map(([, v]) => v);
  assert.deepEqual(of('#odds-bar:empty::before'), ['Fell · Long night · Contained'], 'zombie mode\'s empty bar is package 10\'s');
  assert.deepEqual(of('body.is-pathogen #odds-bar:empty::before'), [[Z.t('pathogen', 'odds.seg.spreading'), Z.t('pathogen', 'odds.seg.over')].join(' · ')]);
  const zombieWords = Z.BAN.concat(['fell', 'long night', 'futures']);
  const says = (v) => zombieWords.filter((w) => new RegExp('\\b' + w.replace(/ /g, '\\s+'), 'i').test(v));
  const bad = [];
  for (const [sel, v] of gen) {
    if (sel.startsWith('body.is-pathogen ')) { if (says(v).length) bad.push(`${sel} says ${says(v).join(', ')}`); continue; }
    if (says(v).length && !of('body.is-pathogen ' + sel).length) bad.push(`${sel} ("${v}") has no pathogen rule`);
  }
  assert.deepEqual(bad, []);
});
