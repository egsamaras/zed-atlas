// Package 11 (pathogen mode, docs/package-11-plan.md section 6.2 and plan section 9; SPEC §3.10): ZTerms, the page's keyed per-mode strings
// (src/terms.js, Builder P). It loads with no DOM; its tables are frozen; both modes have the same keys and the same
// named placeholders; the zombie values are package 10's literals (a frozen fixture, and each still among the page's own
// sources, where zombie mode renders them from); no pathogen string says a banned word, and none but the stamp the
// words the framing scan bans. Package 14 (plan 2.1, plan 4.3): the masthead's line in zombie mode names the five simulations
// (the markup's own line, so the disease line with its count is pathogen-only), and five keys are new (the 'Package 14' test below).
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
  "headline.none": "Patient zero confirmed",
  "tile.people": "Humans left",
  "tile.people.fog": "Humans left (reported)",
  "tile.people.share": "{pct} of start",
  "tile.active": "Zombies",
  "tile.active.fog": "Zombies (reported)",
  "tile.third": "Countries fallen",
  "tile.third.fog": "Countries fallen (known)",
  "map.metric": "Show humans left",
  "map.metric.on": "Show stages",
  "map.metric.said": "Showing the humans left.",
  "map.metric.saidOff": "Showing the stages.",
  "map.metric.saidFog": "Showing the reported humans left.",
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
  "tl.log.0": "Zombies",
  "tl.log.1": "Bitten",
  "tl.axis": "Right scale: people, ×1,000 per step",
  "tl.off.1": "Zombies (reported)",
  "tl.valuetext": "Day {day}: {a} humans, {b} zombies",
  "tl.valuetext.fog": "Day {day}: {a} humans reported, {b} zombies reported",
  // (package 14, plan 2.2.1 and plan 4.3: the ghost of one future and the one future's sentence on the common day)
  "ghost.label": "This future without {what}: {pct} left",
  "ghost.kept": "This future {kept}: {pct} left",
  "ghost.sentence": "{what}, in this one future: {pct} of humans left by day {day}, against {was} {kept} ({diff}).{out} One future can differ by luck alone.",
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
  // (package 14, DM-2: what is replayed, and the counts in the end card's categories)
  "odds.blurb": "Replay from day 0 {nw} times with different luck, making your changes and orders on the same days.",
  "odds.unit": "futures",
  "odds.unitOf": "of {total} futures {verb}",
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
  "board.title": "Leaderboard",
  // package 14 (plan 2.1): the run label (long and a phone's), the World response's note in Ready, the month's hint, the guide
  "run.label": "{sim}",
  "run.labelShort": "{sim}",
  "run.labelReady": "{sim} · press Play",
  "run.labelReadyShort": "{sim} · press Play",
  "setup.srcThis": "This run's starting settings.",
  "resp.order0": "Day-0 order: Replay keeps it; the scenario code does not.",
  "resp.jump": "See the result",
  "resp.note0": "Day 0: changes here are starting settings. Replay and the scenario code keep them.",
  "setup.monthHint": "Sets the season the outbreak starts in.",
  "guide.five": "There are five simulations: this fictional zombie virus and four illustrative diseases ({list}). Choose one in New outbreak.",
  // package 14, stage 2 (plan 2.2.1, plan 2.2.5): the paired futures, "Was it luck?" (DM-2, RS-13, ZM-7)
  "ghost.note": " (one future; see the result for five)",
  "pf.wait": "{what}: checking against luck ({k} of 5 futures)…",
  "pf.clear": "{what}: in 5 of 5 futures from day {from}, {dir} by day {day}: {range} (median {med}).{out}",
  "pf.up": "more humans were left",
  "pf.down": "fewer humans were left",
  "pf.unclear": "{what}: not clear from 5 futures. Run with and without it on the same luck from day {from}, it changed humans left by day {day} by {range} ({counts}).{out} Its effect was not the same in every future: it may be small, or depend on luck.",
  "pf.later": " The world still fell{all}, {n} {when}.",
  "odds.phone": " {n} futures on this device, to keep it fast.",
  "odds.text": "In {total} futures: {list}. Median humans left {m}.",
  "odds.def": "Fell: fewer than {x} of humans are left, or half the countries on the map have fallen. Long night: neither by day 730. Contained: the last infection is gone and almost everyone survived; if not, the dead are gone.",
  "odds.v0": "fell",
  "odds.v1": "reached the long night",
  "odds.v2": "ended with the dead gone",
  "odds.v3": "were contained",
  "odds.s0": "Fell",
  "odds.s1": "Long night",
  "odds.s2": "The dead are gone",
  "odds.s3": "Contained",
  // package 14, stage 2 (plan 2.2.3): the reveal's summary (FW-2), the true series (FW-4)
  "rv.sum": "Reports showed {a} cases; in truth {b}.",
  "tl.true0": "Humans (true)",
  "tl.true3": "Dead (true)",
  "tl.trueCap": "The truth, revealed: reported lines against the true outbreak",
  // package 14, stage 5's fix round: the verdict within a point (SK1-3), the ghost's day (SK1-4), a count of 1 (rcU2-2), one reporting country
  // (C3-1), the two lists' names (RA-G2R1-3), the note and the metric's button under fog (rcU3-8, rcU2-5)
  "pf.none": "{what}: no difference seen in 5 futures. Run with and without it on the same luck from day {from}, humans left by day {day} stayed within a point in all 5.{out}",
  "ghost.byDay": " by day {day}",
  "odds.one0": "fell",
  "odds.one1": "reached the long night",
  "odds.one2": "ended with the dead gone",
  "odds.one3": "was contained",
  "rv.lateOne": "{country} first reported {late} after its first true case.",
  "rv.whichNever": "Show which countries never reported",
  "rv.whichFrozen": "Show which countries stopped reporting",
  "resp.noteFog": "Changes apply immediately. Their effect shows at the end, when the truth comes out.",
  "map.metric.fog": "Show humans left",
  // package 14, G5's fix round: two day-0 orders in one country (C2R-1)
  "resp.orders0": "Day-0 orders: Replay keeps them; the scenario code does not.",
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
  // (R-T step 9, round 3: the late announcement in neutral words, never a cover-up that "hid" infections)
  assert.equal(Z.t('pathogen', 'rv.coverup', { country: 'Peru', b: '12', n: 1 }), 'Peru announced its outbreak 1 day after detecting it; infections acquired there by then: 12');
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
  // (package 14, DM-2: the end card's categories, worst to best; a disease run stopped early is not named before it happens)
  assert.deepEqual(of('#odds-bar:empty::before'), [[0, 1, 2, 3].map((i) => Z.t('zombie', 'odds.s' + i)).join(' · ')], 'zombie mode\'s empty bar');
  assert.deepEqual(of('#odds-bar:empty::before'), ['Fell · Long night · The dead are gone · Contained']);
  assert.deepEqual(of('body.is-pathogen #odds-bar:empty::before'), [[1, 2, 3].map((i) => Z.t('pathogen', 'odds.s' + i)).join(' · ')]);
  const zombieWords = Z.BAN.concat(['fell', 'long night', 'futures']);
  const says = (v) => zombieWords.filter((w) => new RegExp('\\b' + w.replace(/ /g, '\\s+'), 'i').test(v));
  const bad = [];
  for (const [sel, v] of gen) {
    if (sel.startsWith('body.is-pathogen ')) { if (says(v).length) bad.push(`${sel} says ${says(v).join(', ')}`); continue; }
    if (says(v).length && !of('body.is-pathogen ' + sel).length) bad.push(`${sel} ("${v}") has no pathogen rule`);
  }
  assert.deepEqual(bad, []);
});

// R-T's walk-through after the measurement (plan step 9; findings change page wording only). The setup's derived line
// called the stage before symptoms "infectious before symptoms {P}" with no qualifier: next to a disease that spreads
// mostly after symptoms start (a share of 5.5% on its own slider), a trainer reads days of full infectiousness. The stage
// is named with the share of all spread it carries (the "Spread before symptoms" setting, θ), never as infectious on its
// own; the line also names the hospital stay the model uses (Dh = symptom onset to death less D, plan §3.4: the mean stay
// in hospital of every admitted case, survivors included, since every case in hospital leaves at rate 1/Dh and only the
// share fc of them die).
// R-T's second walk-through (MF1): the SARS-like and mpox-like sources count admissions (every clinical SARS case
// admitted; 20 of 197 mpox cases admitted), not severity, and no source reports a hospital stay. The line therefore says
// "admitted to hospital", never "severe", and gives Dh as the model's rule: a mean, kept for every admitted case,
// survivors too, taken from symptom onset to death less the days ill in the community.
test('P11-T (R-T, step 9): the derived line gives the stage before symptoms its share of all spread and states the model\'s hospital rule (admitted, a mean stay for every admitted case, survivors too, from onset to death); it never calls that stage infectious on its own or the admitted severe', async () => {
  const Z = await load(), v = Z.PATHOGEN['setup.derived'];
  assert.doesNotMatch(v, /\binfectious\b/i);
  assert.doesNotMatch(v, /\bsevere\b/i);
  assert.ok(v.includes('Infected, can\'t pass it on yet: {L}\nCan pass it on before symptoms: {P} (carrying {theta} of all spread)'), v);
  assert.ok(v.includes('{hs} of those with symptoms are admitted to hospital, and the model keeps every admitted case there for {Dh} on average, survivors too (the time from symptom onset to death, less the days ill in the community)'), v);
  assert.deepEqual([...Z.placeholders(v)].sort(), ['D', 'Dh', 'L', 'P', 'cfr', 'hs', 'psi', 'theta']);
  assert.equal(Z.t('pathogen', 'setup.derived', { L: '2 days', P: '2 days', theta: '10%', D: '5 days', Dh: '8 days', hs: '4%', cfr: '0.5%', psi: 2 }),
    'Derived:\nInfected, can\'t pass it on yet: 2 days\nCan pass it on before symptoms: 2 days (carrying 10% of all spread)\nIll in the community: 5 days\nHospital: 4% of those with symptoms are admitted to hospital, and the model keeps every admitted case there for 8 days on average, survivors too (the time from symptom onset to death, less the days ill in the community); admitted patients pass nothing on in this model (no spread inside hospitals)\nDeaths per person with symptoms (case fatality): 0.5% (Pandemic Severity Index category 2)');
});

// R-T's second walk-through (MF1), the same words in the guide's "What the model makes of them" table: its rows for hs and
// fc said "Severe share of those with symptoms" (100% for the SARS-like preset, whose source assumes every clinical case
// admitted) and "Deaths among the severe". They name admission, as the derived line and the table's own "In hospital
// (every admission)" row do; the model's words for H elsewhere in the guide (the areas, the rules) are unchanged.
test('P11-T (R-T, step 9): the guide\'s derived table names hs and fc by admission, not severity', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.match(app, /\['hs', 'Admitted to hospital, of those with symptoms', '%', 'share'\]/);
  assert.match(app, /\['fc', 'Deaths among those admitted', '%', 'share'\]/);
  assert.match(app, /\['Dh', 'In hospital \(every admission\)', 'days', 'd1'\]/);
  assert.doesNotMatch(app, /'Severe share of those with symptoms'|'Deaths among the severe'/);
});

// R-T step 9: the orders note names the 2007 index as superseded (plan section 12's known limit) and says it rates severity only,
// so a pre-selection for a disease that spreads mostly after symptoms is read as the design choice it is.
test('P11-T (R-T, step 9): the orders pre-selection note says CDC\'s 2007 index was superseded in 2017 and rates severity only', async () => {
  const Z = await load(), v = Z.PATHOGEN['setup.orders.psi'];
  assert.ok(v.includes('(Pandemic Severity Index category {psi}, CDC 2007, superseded in 2017)'), v);
  assert.ok(v.includes('The index rates severity only, not how or when a disease spreads'), v);
  assert.ok(v.includes('a design choice'), v);
  assert.ok(v.startsWith('Pre-selected: {level}, '), v);
});

// R-T step 9: in pathogen mode the board's heading is no "Leaderboard" over rankings of the infected; zombie mode keeps the
// markup's heading (the shared key's zombie value is the page's literal).
test('P11-T (R-T, step 9): the board\'s heading is keyed: the markup\'s "Leaderboard" in zombie mode, a plain heading with no ranking word in pathogen mode', async () => {
  const Z = await load();
  assert.equal(Z.t('zombie', 'board.title'), 'Leaderboard');
  assert.equal(Z.t('pathogen', 'board.title'), 'Countries compared');
  assert.doesNotMatch(Z.t('pathogen', 'board.title'), /leader|rank|winner|top\b/i);
  const html = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'), app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.match(html, /<h2 id="board-title">Leaderboard<\/h2>/);
  assert.match(app, /\[\$\('board-title'\), null, 'board\.title'\]/, 'applyMode switches the heading with the other static texts');
});

// R-T's second walk-through (S3): an exercise brief that discloses the disease showed the mpox-like preset's blurb without
// the caveat the setup and the guide show under it. The page's exercise adapter (app.js exFmt's strainBlurb) gives the
// blurb followed by the preset's caveat when it has one; zombie strains and caveat-free diseases keep their blurb alone.
const STRAIN_BLURB_RE = /strainBlurb: \(p\) => \{ const B = isPgParams\(p\) \? PGE\.PRESETS\[PGE\.presetOf\(p\)\] : ZSim\.PRESETS\[ZSim\.strainOf\(p\)\]; return B && B\.blurb \? B\.blurb \+ \(B\.caveat \? ' ' \+ B\.caveat : ''\) \+ \(isPgParams\(p\) && B\.route === 'contact' \? ' ' \+ T\('travel\.contact'\) : ''\) : ''; \}/;
test('P11-T (R-T, step 9): a disclosed disease\'s blurb in the exercise brief carries its preset\'s caveat', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.match(app, STRAIN_BLURB_RE);
  assert.equal(app.split('strainBlurb: (p) =>').length, 2, 'one adapter definition');
  assert.match(app, /card\.strain', \{ strain: strainName\(s\.params\), blurb: f\.strainBlurb\(s\.params\) \}/, 'the brief names the disease with that blurb');
});

// ---- R-T's third walk-through (plan step 9; every verified finding on the SARS-like and mpox-like presets). Wording and
// page display only: the engine, the presets, the observer and the held-out dependency set are unchanged (H10).

// M3: the hospital figure counts everyone admitted, kept for the whole stay, with no limit on beds; "In hospital" beside
// "Ill now" or "Peak ill" read as a census of a real ward. Each surface says "needing hospital care", and every figure or
// peak adds "(no limit on beds)".
test('P11-T (R-T step 9, round 3, M3): the hospital labels say "needing hospital care" and every hospital figure or peak says "(no limit on beds)"', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  // (round 4: the end card's label stays short for its nowrap column; its value carries the rule, below)
  assert.equal(P['ec.hospital'], 'Peak needing hospital care');
  assert.equal(Z.t('pathogen', 'ec.atDayBeds', { n: '6.98K', day: 120 }), '6.98K on day 120 (no limit on beds)');
  assert.equal(P['cp.hospital'], 'Needing hospital care');
  assert.equal(P['tl.log.hospital'], 'Needing hospital care');
  assert.equal(Z.t('pathogen', 'tile.title', { deaths: '12', hit: 3, total: 200, hosp: '40' }),
    '12 deaths so far. 3 of 200 countries reached. 40 people need hospital care (no limit on beds).');
  for (const k of ['ec.hospital', 'cp.hospital', 'tl.log.hospital', 'tile.title']) assert.doesNotMatch(P[k], /\bin hospital\b/i, k);
  // the fog title states this tool's choice (S8), not a claim about governments
  assert.equal(P['tile.titleFog'], 'Deaths as governments report them. This tool\'s official figures carry no hospital numbers.');
  assert.doesNotMatch(P['tile.titleFog'], /never published/);
});

// M4: the totals sentence for every disease, in the setup and on the end card (the preset's own caveat after it there).
// It states no figure, year, country or date of any outbreak (R-H confirms the wording).
test('P11-T (R-T step 9, round 3, M4): one sentence says a disease\'s totals are the model\'s, in the setup and on the end card, with the preset\'s caveat on the end card; it names no figure, year or place', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  const SIMPL = 'Its totals come from this model\'s simplifications (well-mixed populations, no limit on hospital beds, the same government rules for every disease), ';
  assert.equal(P['caveat.totals'], SIMPL + 'not from the outbreak it is modelled on.');
  assert.equal(P['caveat.totalsCustom'], SIMPL + 'not from any real outbreak.');
  for (const k of ['caveat.totals', 'caveat.totalsCustom']) {
    assert.doesNotMatch(P[k], /\d/, k + ': no figure or year');
    assert.doesNotMatch(P[k], /covid|h1n1|influenza|sars|mpox|china|mexico|canada|toronto|hong kong|singapore|nigeria|europe|africa|america/i, k + ': no disease or place');
    assert.deepEqual([...Z.placeholders(P[k])], [], k);
  }
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  // one helper: the preset's sentence (or a custom disease's), with the preset's caveat after it when asked (the end card)
  assert.ok(app.includes("function pgTotals(p, note) {\n    const P = PGE.PRESETS[PGE.presetOf(p)] || null;\n    return T(P ? 'caveat.totals' : 'caveat.totalsCustom') + (note && P && P.caveat ? ' ' + P.caveat : '');\n  }"), 'pgTotals');
  assert.match(app, /<p id="pg-caveat" class="pg-caveat" hidden><\/p><p id="pg-totals" class="help"><\/p>/, 'the setup\'s line under the preset caveat');
  assert.match(app, /setText\(\$\('pg-totals'\), pgTotals\(d\)\);/, 'filled for the disease on the form');
  assert.match(app, /return \{ sub, rows, note: pgTotals\(sim\.params, true\) \};/, 'the end card: the run\'s disease, with its preset\'s caveat');
  assert.match(app, /if \(!en && E\) \{ en = hel\('p', \{ id: 'ec-pg-note', class: 'pg-caveat' \}\); \$\('ec-stats'\)\.after\(en\); \}\n    if \(en\) \{ setText\(en, E \? E\.note : ''\); setHidden\(en, !E\); \}/, 'under the totals, a disease run only');
});

// M5: closures are the engine's, by the travel policy's rules, the same for every disease. The close-contact preset's
// orders note, the travel policy's help in disease mode and a brief that discloses a close-contact disease say so.
test('P11-T (R-T step 9, round 3, M5): the close-contact note, the travel policy\'s help and a disclosed close-contact disease\'s brief say governments close travel by the same rules for every disease', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.ok(P['setup.orders.contact'].endsWith('You can change it. Governments here still close flights and borders by the World response\'s travel policy, by the same rules for every disease; travel closures are not a recommended measure for a disease spread by close contact.'), P['setup.orders.contact']);
  assert.ok(P['setup.orders.contact'].startsWith('Pre-selected: Never. This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it.'));
  assert.equal(P['travel.contact'], 'Governments in this simulation still close flights and borders by the same rules for every disease; travel closures are not a recommended measure for a disease spread by close contact.');
  assert.equal(P['resp.travel.same'], 'Governments close flights and borders by the same rules for every disease, whatever its route of spread.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  // (R-T round 5: followed by the sentence that a grounding cuts most flights; P11-T (R-T round 5) below)
  assert.ok(app.includes("if (meta.key === 'travelPolicy') return (k === 0 ? T('resp.policy.0') : POLICY_HELP[k] || meta.help) + ' Closures already in force stay; pending ones are re-checked under the new policy. ' + T('resp.travel.same') + ' ' + T('resp.travel.air');"), 'pgSliderHelp');
  assert.match(app, /isPgParams\(p\) && B\.route === 'contact' \? ' ' \+ T\('travel\.contact'\) : ''/, 'the brief\'s blurb');
});

// NEW (the reveal's gaps): a country's reported cases include imported ones; its infections in truth are those acquired
// there. Each figure says what it counts, and a country reporting more than was acquired there is not "over-reported".
test('P11-T (R-T step 9, round 3): the end card\'s gaps name imported cases and infections acquired there, with no count beside a plural noun', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  // (package 14, FW-12 and DM-14: the disease rows in the zombie rows' compact form, the definition stated once in rv.def;
  // plan 5.4, stage 2's rulings)
  assert.equal(Z.t('pathogen', 'rv.gap', { country: 'Hong Kong', a: '1', b: '0', ratio: P['rv.overImported'] }),
    'Hong Kong: 1 reported, 0 in truth (more reported than acquired there)');
  assert.equal(Z.t('pathogen', 'rv.firstOnly', { country: 'Peru', b: '1' }), 'Peru: only its first case reported, 1 in truth');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("g.cases > g.victims ? (pg() ? T('rv.overImported') : 'over-reported')"), 'the ratio\'s words in disease mode');
  // no count placeholder beside a plural noun in these strings (SHOULD: "1 cases", "1 deaths")
  const PLURAL_AFTER = /\{[A-Za-z]+\} (cases|deaths|infections|people|countries)\b/;
  for (const k of ['rv.gap', 'rv.firstOnly', 'rv.coverup.one', 'rv.coverup.other', 'why.fog']) assert.doesNotMatch(S[k], PLURAL_AFTER, k);
  assert.equal(Z.t('pathogen', 'why.fog', { cases: '1', dead: '1', day: 9, every: '' }).trim(), 'Official figures as of day 9: cases 1, deaths 1.');
});

// NEW (the replays' summary): the median share ever infected in the end card's share format, never "0%" for a run that
// infected millions.
test('P11-T (R-T step 9, round 3): the replays\' median share is formatted as the end card\'s share ("<0.1%"), not rounded to a whole percent', async () => {
  const Z = await load();
  // (package 14, DM-2: counts in the end card's categories)
  assert.equal(Z.t('pathogen', 'odds.text', { total: 10, list: '4 were still spreading at day 730, 6 ended with the epidemic over, 0 were contained', m: '<0.1%' }),
    'In 10 replays: 4 were still spreading at day 730, 6 ended with the epidemic over, 0 were contained. Median share ever infected <0.1%.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("m: P ? fmtPct(med) : Math.round(med * 100) + '%' }));"));
  assert.doesNotMatch(app, /m: Math\.round\(med \* 100\) \}\)/);
});

// SHOULDs: the late announcement in neutral words (the engine's "after N days of denial", its cover-up dispatch, the end
// card's cover-up and the countries that "knew and kept quiet"); "Outbreak over" for an episode that ended; the at-risk
// group; no spread inside hospitals; the same reporting rules for every disease; the setting's help as an admission share.
test('P11-T (R-T step 9, round 3, SHOULDs): neutral late-announcement wording, "Outbreak over", the at-risk group, the fog help and the admission share', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  const ACCUSE = /\b(den(y|ies|ied|ial)|cover-up|hid|kept quiet)\b/i;
  for (const k of ['rv.coverup.one', 'rv.coverup.other', 'co.coverup', 'feed.coverup']) assert.doesNotMatch(S[k], ACCUSE, k);
  for (const k of ['ev.detectedLate.one', 'ev.detectedLate.other', 'ev.coverup', 'co.detectedLate', 'rv.never.one', 'rv.never.other', 'rv.neverKnew', 'why.denying']) assert.doesNotMatch(P[k], ACCUSE, k);
  assert.equal(Z.t('pathogen', 'rv.coverup', { country: 'Peru', b: '1.9K', n: 4 }), 'Peru announced its outbreak 4 days after detecting it; infections acquired there by then: 1.9K');
  assert.equal(Z.t('pathogen', 'ev.detectedLate', { country: 'Peru', n: 1 }), 'Peru announces its first cases, 1 day after detecting them');
  assert.equal(Z.t('pathogen', 'ev.detectedLate', { country: 'Peru', n: 15 }), 'Peru announces its first cases, 15 days after detecting them');
  assert.equal(Z.t('pathogen', 'rv.never', { n: 1 }) + Z.t('pathogen', 'rv.neverKnew', { k: 1 }), '1 country was reached but never reported a case (1 of them had detected it but not announced it)');
  assert.equal(Z.t('pathogen', 'rv.never', { n: 3 }), '3 countries were reached but never reported a case');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("if (pg() && e.key && e.data && e.type === 'detected' && e.data.denied >= 1 && !e.data.leak && !e.data.imported && !e.data.flight) {\n      return T('ev.detectedLate', { country: nameStart(world.indexOf(e.key)), n: e.data.denied });"), 'evText: the late announcement');
  assert.ok(app.includes("if (pg() && e.key && e.type === 'coverup') return T('ev.coverup', { country: nameIn(world.indexOf(e.key)) });"), 'evText: the cover-up dispatch');
  assert.ok(app.includes("if (S.count > 0 && pg()) items.push(`<li class=\"rv-silent\">${esc(T('rv.never', { n: S.count }) + (S.coveredUp > 0 ? T('rv.neverKnew', { k: S.coveredUp }) : ''))}</li>`);"), 'the end card\'s silent countries');
  // the map's callout for the same announcement (truth view only): late, never "admits its outbreak"
  assert.equal(Z.t('pathogen', 'co.detectedLate', { country: 'Peru' }), 'Peru announces its outbreak late');
  assert.ok(app.includes("return d.denied && !fogActive() ? (pg() ? T('co.detectedLate', { country: nameStart(i) }) : `${nameStart(i)} admits its outbreak`) : `${nameStart(i)} confirms cases`;"), 'the callout');
  assert.equal(P['cp.chip.over'], 'Outbreak over');
  assert.ok(app.includes("add(pg() ? T('cp.chip.over') : 'Burned out', ch.first, 'chip');"), 'the chip');
  assert.equal(P['why.downDepletedRisk'], 'Fewer people in the at-risk group are left to catch it.');
  assert.ok(app.includes("(x.susceptibleShare < 0.5 ? (+sim.params.atRisk < 1 ? 'why.downDepletedRisk' : 'why.downDepleted') : 'why.down')"), 'the at-risk group when atRisk < 1');
  assert.ok(P['setup.derived'].includes('admitted patients pass nothing on in this model (no spread inside hospitals)'));
  assert.ok(S['setup.fogHelp'].startsWith('Figures arrive late and under-counted, by the same rules for every disease, '), S['setup.fogHelp']);
  assert.equal(P['help.ihr'], 'The share of all infected people who are admitted to hospital.');
  assert.ok(app.includes("if (meta.key === 'ihr') return T('help.ihr');"), 'the setting\'s help');
});

// ---- R-T's fourth walk-through (plan step 9; every verified finding on the SARS-like and mpox-like presets, and the cheap
// SHOULDs). Wording and page display only: the engine, the presets, the observer and the held-out dependency set are
// unchanged (H10).

// The end card's dt is white-space: nowrap in a grid of "auto minmax(0, 1fr)": round 3's label "Peak needing hospital
// care (no limit on beds)" took the whole card and squeezed every figure to 0 px (7 px on a phone). The label is no longer
// than the end card's other long labels allow (smoke U11-11 measures every figure at least 60 px wide), and the rule moves
// into the value.
test('P11-T (R-T step 9, round 4): the end card\'s hospital label is short and its value says "(no limit on beds)"', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.ok(P['ec.hospital'].length <= 26 && !/[()]/.test(P['ec.hospital']), P['ec.hospital']);
  assert.equal(Z.t('pathogen', 'ec.atDayBeds', { n: '1', day: 8 }), '1 on day 8 (no limit on beds)');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  // (R-T round 5, SHOULD: a peak on the run's last day says it is still rising; P11-T (R-T round 5, SHOULDs) below)
  assert.ok(app.includes("[T('ec.hospital'), P.peakHospital > 0 ? T(P.peakHospitalDay === d ? 'ec.atDayBedsRising' : 'ec.atDayBeds', { n: fmtCount(P.peakHospital), day: P.peakHospitalDay }) : T('ec.none')],"), 'the end card\'s row');
  // every other pathogen end-card label is as short as package 10's longest ("Countries reached")
  for (const k of ['ec.peak', 'ec.lost', 'ec.deaths', 'ec.hospital', 'ec.countries', 'ec.fastest']) assert.ok(Z.t('pathogen', k).length <= 26, k);
});

// The per-day history keeps S and R as Float32 (src/sim.js, frozen): in a country of 233M the spacing is 16, so an untouched
// country's pop0 - S - R read "Infections acquired here 8 · <0.1%" beside "Not reached" (R-T step 9, round 4). A country
// nothing has reached has none, and on the live day the figure is the live state's (Float64, exact). R-T round 2: round
// 4's rule (a residue within the rounding of S and R, 2 · pop0 · 2^-24, read as none) set reached countries to 0 on a
// scrubbed day: SARS-like from China, day 14, "Infections acquired here 0" in China beside "Infected so far 39" (the rule's
// bound there is about 168), and the United States 0 against 29 on the mpox-like run's day 180. The page now keeps the live
// state's Float64 figure per country and day for every disease run it steps (pgNote) and reads it on an earlier day; day 0
// of a run it did not begin is the people infected there (nobody has travelled yet); no reached country is set to 0.
test('P11-T (R-T round 2): infections acquired per country read 0 only where nothing has reached, the live state\'s exact figure on every day the page stepped (scrubbed or live), and never a reached country set to 0', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(!/PG_F32/.test(app), 'round 4\'s rounding bound is gone');
  const noteSrc = /\n  (function pgNote\(s\) \{[\s\S]*?\n  \})\n/.exec(app), everSrc = /const pgEver = (\(i, v\) => \{[\s\S]*?\n  \});/.exec(app);
  assert.ok(noteSrc && everSrc, 'pgNote and pgEver');
  // pgNote follows every day the page steps: the live run (stepLive), its day 0 (startRun, after the seeds) and the
  // exercise's runs (exNote, their onStep: begin, resume, reopen)
  assert.ok(app.includes('    const ok = s.step(1);\n    noteArrivals(s);\n    noteSea(s);\n    pgNote(s);'), 'stepLive');
  assert.ok(app.includes('        s.seedOutbreak(cfg.pz, cfg.seedCount || 5, seedOpts(cfg.pz, cfg.region));\n        pgNote(s);'), 'the run\'s day 0');
  assert.ok(app.includes('  function exNote(s) { noteArrivals(s); noteSea(s); pgNote(s); }'), 'the exercise\'s runs');
  for (const k of ['onStep: exNote })', "{ meta: exMeta(), onStep: exNote }", 'ex.S.reopen({ onStep: exNote })']) assert.ok(app.includes(k), k);
  // the rule, run on stand-ins: China (1.4B) with 39 infections acquired there by day 14 (SARS-like's day 14), the United
  // States (331M, at-risk share 1.3%: R large) with 29, an untouched country, and one reached by an imported case only
  const ST = { CLEAN: 0, HIDDEN: 1 }, pop0 = Float64Array.of(1.4e9, 331e6, 233e6, 5e6), N = 4, isPgParams = (p) => p.model === 'pathogen';
  const R0 = [0, 331e6 * 0.987, 0, 0], acq = [39, 29, 0, 0], st = [ST.HIDDEN, ST.HIDDEN, ST.CLEAN, ST.HIDDEN];
  const S64 = Float64Array.from(pop0, (p, i) => p - R0[i] - acq[i]), R64 = Float64Array.from(R0);
  const hiddenOf = (i, v) => v.R[i];
  const row = { S: new Float32Array(S64), R: new Float32Array(R64), E: new Float32Array([3, 2, 0, 1]), Z: new Float32Array([30, 20, 0, 0]), D: new Float32Array(4), status: st };
  const old = (i) => { const x = pop0[i] - row.S[i] - row.R[i]; return x > 0 && !(x <= 2 * Math.pow(2, -24) * pop0[i]) ? x : 0; };
  assert.deepEqual([0, 1].map(old), [0, 0], 'round 4\'s rule read both reached countries as none');
  const live = { day: 14, params: { model: 'pathogen', maxDays: 20 }, hist: {}, state: { S: S64, R: R64 }, pathogenView: () => ({ Q: new Float32Array(4) }) };
  let sim = live, day = 14, scrub = false;
  const scrubbing = () => scrub, viewDay = () => day;
  const pgRec = new WeakMap(), pgNote = eval('(' + noteSrc[1] + ')'), pgEver = eval('(' + everSrc[1] + ')');
  pgNote(live);
  assert.deepEqual([0, 1, 2, 3].map((i) => pgEver(i, row)), [39, 29, 0, 0], 'the live day');
  // the run goes on (the live state moves on); scrubbed back to day 14, the record of day 14 is read
  live.day = 60; live.state = { S: Float64Array.from(S64, (x) => x - 1000), R: R64 }; scrub = true;
  assert.deepEqual([0, 1, 2, 3].map((i) => pgEver(i, row)), [39, 29, 0, 0], 'scrubbed back to day 14');
  assert.equal(pgEver(0, { official: true, cases: [5] }), 5, 'fog: the reported cases');
  // day 0 of a run the page did not begin (an exercise's): the people infected there, nobody having travelled yet
  day = 0;
  assert.deepEqual([0, 1, 2, 3].map((i) => pgEver(i, row)), [33, 22, 0, 1], 'day 0, not recorded: E + Z + D + Q');
  // a day the page never saw (none in a run it shows: it notes day 0 and every day it steps, and an exercise's run every
  // day after day 0): the row's own figure, with no rule of its own that reads a reached country as none
  day = 7;
  assert.deepEqual([0, 1, 2, 3].map((i) => pgEver(i, row)), [0, 1, 2, 3].map((i) => (st[i] === ST.CLEAN ? 0 : Math.max(0, pop0[i] - row.S[i] - row.R[i]))), 'an unrecorded day');
  // zombie runs and runs without history keep nothing
  const z = { day: 0, params: {}, hist: {}, state: { S: S64, R: R64 } }, nh = { day: 0, params: { model: 'pathogen' }, hist: null, state: { S: S64, R: R64 } };
  pgNote(z); pgNote(nh);
  assert.ok(!pgRec.has(z) && !pgRec.has(nh), 'nothing kept outside disease runs with history');
});

// The late announcement in neutral words on the surfaces round 3 left: the status chip and the tooltip, the map legend,
// the tooltip's note, the panel's "Outbreak admitted" chip and the leak dispatch (the engine's "the government admits its
// outbreak", in src/sim.js, frozen); the pathogen guide's chip with them. Zombie mode keeps "Denying".
test('P11-T (R-T step 9, round 4, SHOULD): "Not announced" and "announces" in disease mode; zombie mode keeps "Denying"', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  const ACCUSE = /\b(den(y|ies|ied|ying|ial)|admit(s|ted)?|cover-up|kept quiet|known since)\b/i;
  for (const k of ['cp.chip.admitted', 'cp.chip.notAnnounced', 'legend.denying', 'legend.denying.title', 'tip.denying', 'ev.leak']) assert.doesNotMatch(P[k], ACCUSE, k);
  for (const k of ['feed.detectedLeak', 'why.leak']) assert.doesNotMatch(S[k], ACCUSE, k);
  assert.equal(P['cp.chip.admitted'], 'Outbreak announced');
  assert.equal(P['cp.chip.notAnnounced'], 'Not announced');
  assert.equal(P['legend.denying'], 'Not announced');
  assert.equal(Z.t('pathogen', 'tip.denying', { day: 49 }), 'Detected on day 49; not announced yet');
  assert.equal(Z.t('pathogen', 'ev.leak', { country: 'Tajikistan' }), 'Reports from hospitals in Tajikistan spread online; the government announces its outbreak');
  assert.equal(Z.t('pathogen', 'feed.detectedLeak', { n: 2 }), 'Hospital reports force 2 governments to announce their outbreaks');
  assert.equal(Z.t('pathogen', 'why.leak', { day: 9 }), ' It announced the outbreak on day 9, after hospital reports leaked.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("return isDenying(i, v) ? ['denying', pg() ? T('cp.chip.notAnnounced') : 'Denying'] : [STATUS_KEYS[st], stLabel(st)];"), 'chipOf');
  assert.ok(app.includes("html += `<div class=\"tt-note\">${pg() ? esc(T('tip.denying', { day: since })) : `Officials have known since day ${since}`}</div>`;"), 'the tooltip\'s note');
  assert.ok(app.includes("legendItem(row, pg() ? T('legend.denying') : 'Denying', pg() ? T('legend.denying.title') : 'Dash-dot outline: the government knows of its outbreak but denies it."), 'the legend');
  assert.ok(app.includes("if (pg() && e.key && e.data && e.type === 'detected' && e.data.leak && !e.data.flight) return T('ev.leak', { country: nameIn(world.indexOf(e.key)) });\n    if (e.type === 'detected' && e.key && fogActive()) return fogDetectedText(e);"), 'evText: the leak, before the fog rule');
  // the pathogen guide names the chip by ZTerms; the zombie guide keeps "Denying"
  const pgGuide = app.slice(app.indexOf('  function guideHTMLPg() {'), app.indexOf("    h += gSec('g-real', 'What was checked'"));
  assert.ok(!pgGuide.includes("gChip('denying', 'Denying')") && !/meanwhile denies it|Each day of denial/.test(pgGuide), 'the pathogen guide');
  assert.equal(pgGuide.split("gChip('denying', T('cp.chip.notAnnounced'))").length, 3, 'its two chips');
  const zGuide = app.slice(app.indexOf('  function guideHTML() {'), app.indexOf('  function guideHTMLPg() {'));
  assert.ok(zGuide.includes("While it keeps quiet the chip reads ${gChip('denying', 'Denying')}."), 'the zombie guide');
});

// Smaller SHOULDs: the timeline's first band (every person not infected, at risk or not: "Susceptible" read as able to
// catch it beside the setup's 1.3% at risk); the board's Hardest hit tab in two significant figures below 1% ("<1%
// infected" on every row ranked nothing) and never left behind the tiles after a jump while paused; the setting's label
// as an admission share; the exercise desk's stay-at-home order repeating the close-contact note when the disease is told.
test('P11-T (R-T step 9, round 4, SHOULDs): "Not infected", the board\'s figures and freshness, the admission label, the desk\'s close-contact note, the timeline\'s end labels off the day\'s rule', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  assert.equal(S['tl.band.0'], 'Not infected');
  assert.equal(Z.t('zombie', 'tl.band.0'), 'Humans');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes('const txt = fogOn || (hit && pg()) ? fmtPctFog(val, !hit) : fmtPct(val, 0);'), 'the board\'s figures');
  assert.ok(app.includes('    if (pg() && !playing) boardT(true);\n    if (sim.outcome) onOutcome();'), 'onAdvance flushes the board while paused');
  assert.ok(app.includes('    if (!now || pg()) boardT(true);'), 'setViewDay flushes it in disease mode');
  assert.equal(P['label.ihr'], 'Admitted to hospital per infection');
  assert.ok(app.includes("const pgLabel = (m) => (isPgMeta(m) && m.key === 'ihr' ? T('label.ihr') : m.label);"));
  assert.ok(app.includes("hel('label', { for: px + 'p-' + meta.key }, pgLabel(meta), row);"), 'the slider');
  assert.ok(app.includes("label: PGM[c.key] ? pgLabel(PGM[c.key]) : c.key"), 'the check');
  assert.ok(app.includes('for (const m of DIS_META) rowsS += `<tr><th scope="row">${esc(pgLabel(m))}'), 'the guide\'s diseases table');
  assert.equal(P['lock.contact'], 'This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it.');
  assert.ok(P['setup.orders.contact'].includes(P['lock.contact'].replace(/\.$/, '')), 'the setup\'s note, repeated');
  assert.ok(app.includes("if (kind === 'lock' && exContactDisclosed()) h += `<p class=\"ex-note\">${esc(T('lock.contact'))}</p>`;"), 'the desk');
  assert.ok(app.includes("if (!ex.rec || !ex.rec.plan.disclose || !ex.rec.plan.disclose.strain || !sim || !isPgParams(sim.params)) return false;"), 'only when the plan tells the room the disease');
  // the timeline's end labels: in disease mode a candidate right of the data's end that the clamp pulls back left is not
  // taken ("Incubating (log)" sat across the day's rule at the end of a 730-day run and read "ncubating (log)")
  assert.ok(app.includes('const x = clamp(c.x, xMin, Math.max(xMin, xMax - len));\n        // (pathogen mode, R-T step 9, round 4: a candidate right of the data\'s end') &&
    app.includes('        if (pgOn && x < c.x - 0.5) continue;'), 'placeEndLabels');
});

// R-T round 2: the country panel said "Why it is growing … Each infectious person here infects 1.7 others (Rt). … Still
// spreading." in reached countries where nobody was infected (SARS-like from China, day 180: Thailand, Outbreak, ill 0,
// incubating 0, cleared by day 200 with no further infection; COVID-19-like from China, seed 2, day 200: 23 such
// countries), which a trainer reads as hidden local spread. Such a country (not untouched, not declared clear, nobody
// incubating or ill on the view day, rounded) reads as one the infection may return to, with the clearing rule's days; the
// words follow the view day's status and people, the rates the live day's.
test('P11-T (R-T round 2): a reached country with nobody infected on the view day, not yet declared clear, reads "If it returns" with the clearing rule, never "Why it is growing … Still spreading"', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.equal(P['why.head.none'], 'If it returns');
  assert.equal(Z.t('pathogen', 'why.rt.none', { n: 28, rt: '1.7' }),
    'Nobody here is infected now; the outbreak ends after 28 days with no infection. If infection returned, each infectious person would infect 1.7 others (Rt).');
  assert.doesNotMatch(P['why.head.none'] + ' ' + P['why.rt.none'], /spreading|growing|shrinking|working|balance/i);
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const src = /\n  (function renderWhyPg\(i, x\) \{[\s\S]*?\n  \})\n/.exec(app);
  assert.ok(src, 'renderWhyPg');
  // run it on stand-ins: Rt 1.7 with guidance cutting contacts, in an announced country
  const ST = { CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6 }, PGK = { PG_CLEAR_DAYS: 28 };
  const T = (k, p) => Z.t('pathogen', k, p), els = { 'cp-why-title': {}, 'cp-why-text': {} }, $ = (id) => els[id], setText = (el, t) => { el.t = t; };
  const isDenying = () => false, annInfo = () => null, denialStart = () => -1, closedByOthers = () => '';
  let view = null, scrub = false;
  const viewData = () => view, viewDay = () => 180, scrubbing = () => scrub;
  const sim = { day: 200, state: { status: [ST.DETECTED] }, params: { atRisk: 1 } };
  const renderWhyPg = eval('(' + src[1] + ')');
  const x = { Rt: 1.7, beta: { cut: 0.12, fear: 0, pi: 0.12, orders: 0, cordon: 1 }, isolation: 0.2, tracing: 0.1, susceptibleShare: 0.9 };
  const run = (status, E, Zi) => { view = { status: [status], E: [E], Z: [Zi] }; renderWhyPg(0, x); return [els['cp-why-title'].t, els['cp-why-text'].t]; };
  const [h0, t0] = run(ST.DETECTED, 0.2, 0.1);
  assert.equal(h0, 'If it returns');
  assert.ok(t0.startsWith(T('why.rt.none', { n: 28, rt: '1.7' })) && !/Still spreading/.test(t0), t0);
  assert.deepEqual(run(ST.DETECTED, 3, 2).map((s, k) => (k ? /Still spreading\./.test(s) : s)), ['Why it is growing', true], 'people infected: the rates\' words');
  assert.equal(run(ST.CLEARED, 0, 0)[0], 'Why it is over');
  // scrubbed back to a day before it arrived: the view day's words (the rates are still the live day's)
  scrub = true;
  const [h1, t1] = run(ST.CLEAN, 0, 0);
  assert.equal(h1, 'If it arrives');
  // (R-T round 3: the sentence names the live day its rates are from, so no trailing "(Rates as of day N.)")
  assert.ok(t1.startsWith('No cases yet. If it arrived on day 200, ') && !t1.includes('(Rates as of day'), t1);
});

// R-T round 2: the "Show share ever infected" map reused the zombie ramp with its legend relabelled, so the strongest
// shade (hum-5) meant "Under 20%" infected and the palest "80%+" (SARS-like from China, day 600: the hardest-hit countries,
// 98.9% in the Table, pale; mpox-like, day 400: the whole world dark navy). In disease mode the strongest shade is now the
// most infected, on the countries and on the region dots, and the legend names it so; zombie mode is unchanged.
test('P11-T (R-T round 2): the share-ever-infected map\'s strongest shade is the most infected (countries, region dots and legend); zombie mode\'s ramp unchanged', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const hc = /\n  (function humClass\(i, v\) \{[\s\S]*?\n  \})\n/.exec(app), rows = /\n  const humRows = \(\) => ([^\n]*);\n/.exec(app), bd = /\n  const pgBand = ([^\n]*);\n/.exec(app);
  assert.ok(hc && rows && bd, 'humClass, humRows and pgBand');
  let mode = 'pathogen';
  const pg = () => mode === 'pathogen', world = { inhabited: [1, 1, 1, 1, 1] }, pop0 = [1, 1, 1, 1, 1], F = [0.05, 0.3, 0.5, 0.7, 0.95];
  // (package 14, DM-8: disease mode's bins, plan 2.6.2, and its None class; the share is pgEverShare's, unsnapped)
  const G = [0.25, 0.2, 0.1, 0.05, 0.02, 0.01, 0.002, 0.001, 0.0002, 3e-8, 0];
  const leftFrac = (i) => F[i], pgEverShare = (i) => G[i], pgBand = eval(bd[1]), humClass = eval('(' + hc[1] + ')'), humRows = eval('() => ' + rows[1]);
  // pathogen mode: 25% and 20% ever infected, 10% and 5%, 2% and 1%, 0.2% and 0.1%, 0.02% and a few cases, and nobody
  world.inhabited = G.map(() => 1); pop0.push(...G.map(() => 1));
  assert.deepEqual(G.map((g, i) => humClass(i, null)), ['hum-5', 'hum-5', 'hum-4', 'hum-4', 'hum-3', 'hum-3', 'hum-2', 'hum-2', 'hum-1', 'hum-1', 'hum-none']);
  const legend = Object.fromEntries(humRows().map(([c, l]) => [c, l]));
  assert.deepEqual(G.map((g, i) => legend[humClass(i, null)]), ['20%+', '20%+', '5–20%', '5–20%', '1–5%', '1–5%', '0.1–1%', '0.1–1%', 'Under 0.1%', 'Under 0.1%', 'None'], 'the legend names each shade\'s share ever infected');
  // zombie mode: the share still human, unchanged
  mode = 'zombie';
  assert.deepEqual(F.map((f, i) => humClass(i, null)), ['hum-1', 'hum-2', 'hum-3', 'hum-4', 'hum-5']);
  assert.deepEqual(humRows(), [['hum-5', '80%+'], ['hum-4', '60–80%'], ['hum-3', '40–60%'], ['hum-2', '20–40%'], ['hum-1', 'Under 20%']]);
  // region dots: in disease mode by the share ill, recovered or dead (R constant), the strongest the most; zombie mode's
  // open share as before
  assert.ok(app.includes(`      if (metricHumans && rv && pg()) {`) && app.includes(`        const g = rPgFrac(D.r, rv, d);
        c += ' ' + pgBand(g);
      } else if (metricHumans && rv) {
        const f = rOpenFrac(D.r, rv, d);
        c += ' hum-' + (f >= 0.8 ? 5 : f >= 0.6 ? 4 : f >= 0.4 ? 3 : f >= 0.2 ? 2 : 1);
      }`), 'updateRegionClasses');
  const rp = /\n  (function rPgFrac\(r, rv, d\) \{[\s\S]*?\n  \})\n/.exec(app);
  assert.ok(rp, 'rPgFrac');
  const clamp01 = (x) => Math.max(0, Math.min(1, x)), wr = { rPop0: [100, 100, 100] };
  const sim = { rFirstDay: [-1, 3, 3], rstate: { R: [0, 0, 98.7] } }, rPgFrac = eval('(' + rp[1].replace('world.rPop0', 'wr.rPop0') + ')');
  assert.deepEqual([rPgFrac(0, { O: [100] }, 10), rPgFrac(1, { O: [0, 15] }, 10), rPgFrac(2, { O: [0, 0, 1.3] }, 10), rPgFrac(1, { O: [0, 15] }, 2)], [0, 0.85, 0, 0],
    'untouched, 85% ill, recovered or dead, an at-risk share of 1.3% with nobody infected, and a day before it was reached');
});

// R-T round 2, SHOULDs: the Hardest hit tab printed "China 0% infected" beside "Infected so far 39" (leftFrac snaps a share
// under 1e-7 to none); a panel read "Infections acquired here 0 · <0.1%" (a fraction of a person); the exercise desk's
// tile read "reported peak 0 on day 44" beside "Cases (reported) 1". Zombie mode is unchanged.
test('P11-T (R-T round 2, SHOULDs): the Hardest hit tab\'s unsnapped share, a count and share that agree, and no reported peak of nobody', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), ZSim = require(path.join(ROOT, 'src', 'sim.js'));
  const fmtCount = (x) => ZSim.fmtCount(Math.max(0, +x || 0));
  const fp = /\n  (function fmtPct\(f, digits\) \{[\s\S]*?\n  \})\n/.exec(app), ff = /\n  (function fmtPctFog\(f, left\) \{[\s\S]*?\n  \})\n/.exec(app);
  const cp = /\n  const pgCountPct = ([^\n]*);\n/.exec(app);
  assert.ok(fp && ff && cp, 'fmtPct, fmtPctFog and pgCountPct');
  const fmtPct = eval('(' + fp[1] + ')'), fmtPctFog = eval('(' + ff[1] + ')'), pgCountPct = eval(cp[1]);
  assert.equal(pgCountPct(0.3, 1.44e8), '0 · 0%', 'a fraction of a person');
  assert.equal(pgCountPct(39, 1.4e9), '39 · <0.1%');
  assert.equal(pgCountPct(2.1e6, 1.4e7), '2.1M · 15.0%');
  for (const k of ["setText($('cp-humans'), pgCountPct(pgEver(i, v), pop0[i]));", "html += ttRow(T('tip.people'), pgCountPct(ev, pop0[i]))", "setText($('cp-hidden'), pgCountPct(pv.Q[i], pop0[i]));"]) assert.ok(app.includes(k), k);
  assert.ok(!app.includes('`${fmtCount(ev)} · ${fmtPct(ev / pop0[i], 1)}`'), 'no count and share apart');
  // the board: in disease mode (fog off) the share is pgEver's, unsnapped (zombie mode and fog keep theirs)
  // (R-T round 3, SHOULD: the Hardest hit tab leaves out a country with no infection acquired there)
  assert.ok(app.includes("      if (pg()) { const ev = pgEver(i, v); if (board.tab === 'hit' && !(ev >= 0.5)) continue; rows.push({ i, left, lost: ev >= 0.5 ? ev / pop0[i] : 0, z: v.Z[i] }); continue; }\n      rows.push({ i, left, lost: 1 - left, z: v.Z[i] });"), 'renderBoard');
  assert.equal(fmtPctFog(39 / 1.4e9, false), '<0.00001%', 'China, 39 of 1.4B');
  assert.equal(fmtPctFog(0, false), '0%', 'what the snapped share printed');
  // the fog tile: the reported peak only once it rounds to someone, in disease mode; zombie mode's clause unchanged
  const fogPg = app.slice(app.indexOf('  function renderTilesFogPg('), app.indexOf('  function renderTilesFogPg(') + 1600);
  assert.ok(fogPg.includes("(peak >= 0.5 ? ` · reported peak ${fmtCount(peak)} on day ${peakDay}` : '')"), 'renderTilesFogPg');
  const fogZ = app.slice(app.indexOf('  function renderTilesFog() {'), app.indexOf('  function renderTilesFogPg('));
  assert.ok(fogZ.includes("setText($('ts-zombies'), none ? FOG_EMPTY : `${fmtDelta(z - W.active[back])} this week` + (peak > 0 ? ` · reported peak ${fmtCount(peak)} on day ${peakDay}` : ''));"), 'renderTilesFog');
});

// ---- R-T's round-3 walk-through after the measurement (plan step 9; every verified finding on the SARS-like and mpox-like
// presets, and the cheap SHOULDs). Wording and page display only: the engine, the presets, the observer, the harness and
// the held-out dependency set are unchanged (H10). The tests below run on stand-ins and on the page's sources; the smoke
// reproduces each case on the in-sample presets (EF-18).

// NEW 1: on a day scrubbed back to, the Why box's heading and verdict came from the live day's rates, susceptible share and
// orders while the figures above them were the view day's (SARS-like from China, seed 1, run to day 600 and scrubbed back to
// day 300: Ethiopia, growing at 2.3 with no order on day 300, read "Why it is shrinking … The stay-at-home order and guidance
// cut contacts by 29%. Fewer people are left to catch it."). Scrubbed, a country with people infected reads "Rates on day
// {live day}" with that day's rates and no verdict; every other sentence names the day its rates are from.
test('P11-T (R-T round 3): scrubbed back, the Why box names the live day its rates are from and draws no verdict from them', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.equal(Z.t('pathogen', 'why.head.rates', { day: 600 }), 'Rates on day 600');
  assert.equal(Z.t('pathogen', 'why.rt.on', { day: 600, rt: '0.1' }), 'On day 600, each infectious person here infects 0.1 others (Rt).');
  assert.equal(Z.t('pathogen', 'why.rt.clearedOn', { day: 600, rt: '0.8' }), 'The outbreak is over. If it came back on day 600, each infectious person would infect 0.8 others (Rt).');
  assert.equal(Z.t('pathogen', 'why.rt.cleanOn', { day: 600, rt: '2.1' }), 'No cases yet. If it arrived on day 600, each infectious person would infect 2.1 others (Rt).');
  assert.equal(Z.t('pathogen', 'why.rt.noneOn', { vday: 300, n: 28, day: 600, rt: '1.7' }),
    'Nobody here is infected on day 300; the outbreak ends after 28 days with no infection. If infection returned on day 600, each infectious person would infect 1.7 others (Rt).');
  for (const k of ['why.head.rates', 'why.rt.on', 'why.rt.clearedOn', 'why.rt.cleanOn', 'why.rt.noneOn']) assert.doesNotMatch(P[k], /grow|shrink|balance|working|spreading|fewer people/i, k);
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const src = /\n  (function renderWhyPg\(i, x\) \{[\s\S]*?\n  \})\n/.exec(app);
  assert.ok(src, 'renderWhyPg');
  const ST = { CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6 }, PGK = { PG_CLEAR_DAYS: 28 };
  const T = (k, p) => Z.t('pathogen', k, p), els = { 'cp-why-title': {}, 'cp-why-text': {} }, $ = (id) => els[id], setText = (el, t) => { el.t = t; };
  const isDenying = () => false, annInfo = () => null, denialStart = () => -1, closedByOthers = () => '';
  let view = null, scrub = false;
  const viewData = () => view, viewDay = () => 300, scrubbing = () => scrub;
  // the live day 600: under a stay-at-home order, few left to catch it (the trainer's Ethiopia)
  const sim = { day: 600, state: { status: [ST.LOCKDOWN] }, params: { atRisk: 1 } };
  const renderWhyPg = eval('(' + src[1] + ')');
  const VERDICT = [P['why.up'], P['why.down'], P['why.downDepleted'], P['why.downDepletedRisk'], P['why.knife']];
  const run = (x, status, E, Zi) => { view = { status: [status], E: [E], Z: [Zi] }; renderWhyPg(0, x); return [els['cp-why-title'].t, els['cp-why-text'].t]; };
  const down = { Rt: 0.1, beta: { cut: 0.29, fear: 0, pi: 0.11, orders: 0.2, cordon: 1 }, isolation: 0.3, tracing: 0.2, susceptibleShare: 0.2 };
  // live: the verdict of the live day's rates, as before
  assert.deepEqual(run(down, ST.DETECTED, 532, 517), ['Why it is shrinking',
    'Each infectious person here infects 0.1 others (Rt). The stay-at-home order and guidance cut contacts by 29%. Fewer people are left to catch it. Isolation stops 30% of the spread from people with symptoms, and tracing 20% of the spread before symptoms.']);
  // scrubbed back to day 300: the rates named as day 600's, the factors and isolation kept, no verdict, no trailing note
  scrub = true;
  const [h, t] = run(down, ST.DETECTED, 532, 517);
  assert.equal(h, 'Rates on day 600');
  assert.equal(t, 'On day 600, each infectious person here infects 0.1 others (Rt). The stay-at-home order and guidance cut contacts by 29%. Isolation stops 30% of the spread from people with symptoms, and tracing 20% of the spread before symptoms.');
  assert.ok(!/shrinking|Fewer people/.test(h + ' ' + t), 'neither "shrinking" nor "Fewer people" (the smoke\'s case)');
  // growing and on a knife edge: the same heading, no verdict either
  for (const rt of [2.3, 1.0]) {
    const [h2, t2] = run({ ...down, Rt: rt, susceptibleShare: 0.99 }, ST.DETECTED, 5, 5);
    assert.equal(h2, 'Rates on day 600');
    assert.ok(t2.startsWith(`On day 600, each infectious person here infects ${rt === 1 ? '1.00' : '2.3'} others (Rt).`) && VERDICT.every((w) => !t2.includes(w)), t2);
  }
  // the view day's other words name the live day too, with no "today" and no trailing note
  const [hc, tc] = run(down, ST.CLEARED, 0, 0), [hn, tn] = run(down, ST.DETECTED, 0, 0), [hz, tz] = run(down, ST.CLEAN, 0, 0);
  assert.equal(hc, 'Why it is over'); assert.ok(tc.startsWith(T('why.rt.clearedOn', { day: 600, rt: '0.1' })), tc);
  assert.equal(hn, 'If it returns'); assert.ok(tn.startsWith(T('why.rt.noneOn', { vday: 300, n: 28, day: 600, rt: '0.1' })), tn);
  assert.equal(hz, 'If it arrives'); assert.ok(tz.startsWith(T('why.rt.cleanOn', { day: 600, rt: '0.1' })), tz);
  for (const x of [t, tc, tn, tz]) assert.ok(!/\btoday\b|\(Rates as of day/.test(x), x);
});

// NEW 2: in fog the reported active cases often exceeded the reported cases (SARS-like, day 30: 21 cases, 26 active): each
// report re-estimates the people infected now at its day's rate of counting, while the reported cases add up each report's
// new cases at the rate of its own day (src/official.js, frozen). The figure is named as the estimate it is on the tile, the
// panel, the table, the tooltip and the timeline, and the tile and the panel's row say why in their title; never clamped.
test('P11-T (R-T round 3): the reported active cases are named "(reported estimate)" wherever fog shows them, and the tile and panel row say why', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  for (const k of ['tile.active.fog', 'cp.active.fog', 'tbl.active.fog', 'tl.off.1', 'tip.active.fog']) assert.equal(S[k], 'Active cases (reported estimate)', k);
  assert.equal(Z.t('pathogen', 'tl.valuetext.fog', { day: 30, a: '21', b: '26' }), 'Day 30: 21 cases reported, 26 active cases (reported estimate)');
  assert.equal(P['active.fogTitle'], 'Each report re-estimates the people infected now at the government\'s current rate of counting, while reported cases add up each report\'s new cases at the rate of its day; as counting improves, the estimate can exceed the reported cases.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("    if (PGE) for (const el of [$('tile-zombies'), $('cp-zombies').previousElementSibling]) { if (on && pg()) setAttr(el, 'title', T('active.fogTitle')); else el.removeAttribute('title'); }"), 'fogModeSync: the title in pathogen fog only');
  // the label wraps to more lines than its neighbours' on a narrow tile: in pathogen mode the tiles of a row share their label,
  // value and sub-line tracks, so the figures line up (zombie mode's tiles are unchanged)
  const css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  assert.ok(css.includes('body.is-pathogen .tile { display: grid; grid-row: span 3; grid-template-rows: subgrid; row-gap: 1px; }\nbody.is-pathogen .tile-label { align-self: start; }'), 'the tiles\' subgrid');
  // zombie mode keeps its labels (the frozen fixture) and no title on the tile
  assert.equal(Z.t('zombie', 'tile.active.fog'), 'Zombies (reported)');
  assert.doesNotMatch(await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'), /id="tile-zombies"[^>]*title=/);
});

// NEW 3: the panel's "Infections acquired here" leaves imported cases out while ill, incubating, deaths and recovered beside
// it count them (mpox-like, day 180: the United States 29 acquired, 34 recovered). Under a reached country's figures in the
// truth view one line says so; the tooltip says it of infected now when that figure is above the infections acquired there.
test('P11-T (R-T round 3): the panel and the tooltip say that only "Infections acquired here" leaves imported cases out', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.equal(P['cp.imported'], 'Ill now, incubating, deaths and recovered count everyone here, imported cases included; infections acquired here do not.');
  assert.equal(P['tip.imported'], 'Infected now counts imported cases; infections acquired here do not.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("    if (PGE) document.querySelector('#country .cp-stats').after(hel('p', { id: 'cp-imp', class: 'cp-note cp-imp', hidden: true }));"), 'the line, made once under the figures');
  assert.ok(app.includes("      const imp = !!pv && v.status[i] !== ST.CLEAN;\n      setText($('cp-imp'), imp ? T('cp.imported') : '');\n      setHidden($('cp-imp'), !imp);"), 'renderPanel: a reached country in the truth view');
  assert.ok(app.includes("      if ($('cp-imp')) { setText($('cp-imp'), ''); setHidden($('cp-imp'), true); }"), 'renderPanel: zombie mode keeps it hidden and empty');
  assert.ok(app.includes("      if (Math.round(v.E[i] + v.Z[i]) > Math.round(ev)) html += `<div class=\"tt-note tt-imp\">${esc(T('tip.imported'))}</div>`;"), 'renderTip');
});

// NEW 4: the truth view's feed said a country "reports cases across the {X} border" on the day an infection crossed its land
// border unseen (SARS-like, day 179: Spain, undetected); the engine's text is zombie mode's (src/sim.js, frozen). In disease
// mode the page words a land arrival as the other arrivals are worded; zombie mode keeps the engine's text.
test('P11-T (R-T round 3): in disease mode a land arrival reads "Infection crosses into {X} over land from {Y}", never "reports cases across"', async () => {
  const Z = await load();
  assert.equal(Z.t('pathogen', 'ev.landArrival', { country: 'Spain', from: 'France' }), 'Infection crosses into Spain over land from France');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const src = /\n  (function evText\(e\) \{[\s\S]*?\n  \})\n/.exec(app);
  assert.ok(src, 'evText');
  let mode = 'pathogen';
  const pg = () => mode === 'pathogen', sim = null, T = (k, p) => Z.t('pathogen', k, p), names = { 250: 'France', 724: 'Spain', 826: 'the United Kingdom', 372: 'Ireland' };
  const world = { indexOf: (k) => (names[k] ? +k : -1) }, nameIn = (i) => names[i], nameStart = (i) => names[i].charAt(0).toUpperCase() + names[i].slice(1);
  const exSeedEv = () => false, zfHost = () => null, fogActive = () => false, xt = (k) => k, flightFrom = () => '', endTitle = () => '', fogDetectedText = (e) => e.text;
  const evText = eval('(' + src[1] + ')');
  const land = (to, from, text) => ({ type: 'arrival', key: to, day: 179, pri: 20, text, data: { from, via: 'land', n: 1 } });
  assert.equal(evText(land('724', '250', 'Spain reports cases across the France border')), 'Infection crosses into Spain over land from France');
  assert.equal(evText(land('372', '826', 'Ireland reports cases across the United Kingdom border')), 'Infection crosses into Ireland over land from the United Kingdom');
  const air = { type: 'arrival', key: '724', day: 10, text: 'Infection lands in Spain on a flight from Paris (CDG)', data: { from: '250', via: 'air' } };
  assert.equal(evText(air), air.text, 'the other arrivals keep their own words');
  mode = 'zombie';
  assert.equal(evText(land('724', '250', 'Spain reports cases across the France border')), 'Spain reports cases across the France border', 'zombie mode unchanged');
});

// SHOULDs: "If it returns" said "the outbreak is declared over after 28 days" for countries whose government never detected
// it (the feed calls them "An unnoticed outbreak … burns out"), and the map's key "Outbreak declared over"; the share map's
// key had no head in the truth view, and for the at-risk mpox-like preset every country stays in the palest shade with no
// word of why; the Hardest hit tab ranked countries reached by imported cases only at "0% infected" (asserted with the
// board's source above).
test('P11-T (R-T round 3, SHOULDs): nobody is said to declare an outbreak over, the share map\'s key has a head and the at-risk line, the Hardest hit tab leaves out countries with no infection acquired there', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  for (const [k, v] of [['why.rt.none', P['why.rt.none']], ['why.rt.noneOn', P['why.rt.noneOn']], ['legend.cleared.title', S['legend.cleared.title']]]) assert.doesNotMatch(v, /\bdeclare/i, k);
  assert.equal(S['legend.cleared.title'], 'Outbreak over after it arrived');
  assert.equal(P['legend.metric.head'], 'Share ever infected');
  assert.equal(Z.t('pathogen', 'legend.metric.atRisk', { pct: '1.3%' }), 'Only 1.3% of people can catch this disease, so no country reaches the strongest shade.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("      if (pg()) hel('span', { class: 'legend-head' }, T('legend.metric.head'), row);\n      humRows().forEach"), 'the head before the shades, pathogen mode only');
  // (R-T round 4: the line is pgRiskNote's, in the truth view's key and in fog's; P11-T (R-T round 4, SHOULDs) below)
  assert.ok(app.includes("    const risk = pg() && sim ? +sim.params.atRisk : 1;\n    if (risk < 0.2 && !exHideStrain()) hel('span', { class: 'legend-note' }, T('legend.metric.atRisk', { pct: fmtPct(risk, Math.abs(risk * 100 - Math.round(risk * 100)) < 1e-9 ? 0 : 1) }), row);") &&
    app.includes("      if (!pg()) hatchItems('hum-3', 'hum-1');\n      pgRiskNote(row);\n      return;"), 'the at-risk line');
  assert.ok(app.includes("    fogModeSync();\n    // (pathogen mode: the share map's key follows the run's disease, R-T round 3)\n    if (pg()) fillLegendStages();"), 'the key follows each disease run');
  const css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  assert.ok(css.includes('.legend-note { grid-column: 1 / -1; width: 0; min-width: 100%; white-space: normal; color: var(--ink-2); }'), 'the line adds no width to the key');
});

// ---- R-T's round-4 walk-through (plan step 9; every verified finding on the SARS-like and mpox-like presets, and the cheap
// SHOULDs). Wording and page display only: the engine, the presets, the observer, the harness and the held-out dependency
// set are unchanged (H10). The tests below run the page's own functions (from src/app.js) on stand-ins; the smoke
// reproduces each case on the in-sample presets (EF-18).
const fnSrc = (app, name) => { const m = new RegExp('\\n  (function ' + name + '\\([^)]*\\) \\{[\\s\\S]*?\\n  \\})\\n').exec(app); return m ? m[1] : null; };
const constSrc = (app, name) => { const m = new RegExp('\\n  const ' + name + ' = ([^\\n]*);\\n').exec(app); return m ? m[1] : null; };

// NEW: in the truth view the table's "Ever infected %" column read "0%" for every share under 1e-7 (leftFrac's snap) and left
// imported cases out while "Infected now" beside it counts them (mpox-like from the UK, day 180: "United States | Cleared | 0%
// | 0" against the panel's "Infections acquired here 29 · <0.1%"). In disease mode the column takes pgEver's unsnapped share,
// as the board and the panel do, in the cell and the sort; it is named for what it counts, with the reason in its title.
// Zombie mode's table is unchanged.
test('P11-T (R-T round 4): the table\'s share column reads pgEver\'s unsnapped share ("<0.1%", never "0%" beside an infection acquired there), sorts by it, and is named "Acquired here %" with its title', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), ZSim = require(path.join(ROOT, 'src', 'sim.js'));
  const srcs = { renderTable: fnSrc(app, 'renderTable'), leftFrac: fnSrc(app, 'leftFrac'), fmtPct: fnSrc(app, 'fmtPct'), tableCols: fnSrc(app, 'tableCols'), buildTableHead: fnSrc(app, 'buildTableHead') };
  for (const [k, v] of Object.entries(srcs)) assert.ok(v, k);
  const fmtCount = (x) => ZSim.fmtCount(Math.max(0, +x || 0)), clamp01 = (x) => Math.max(0, Math.min(1, x));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ST = { CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6 }, STATUS_RANK = [0, 2, 3, 4, 5, 6, 1, -1];
  // the trainer's countries on day 180: the United States (29 acquired), Italy (3, infected now 1), Germany (1), Taiwan (1
  // acquired, 2 infected now), an untouched country, and a large share
  const names = ['United States', 'Italy', 'Germany', 'Taiwan', 'Chad', 'Peru'], pop0 = [3.35e8, 5.9e7, 8.4e7, 2.39e7, 1.8e7, 3.4e7];
  const ever = [29, 3, 1, 1, 0, 6.8e6], E = [0, 0, 0, 1, 0, 1e4], Zl = [0, 1, 0, 1, 0, 2e4];
  let mode = 'pathogen', fog = false, cells = null;
  const pg = () => mode === 'pathogen', fogActive = () => fog, T = (k, p) => Z.t('pathogen', k, p), humansOf = () => 0;
  const v = { status: [ST.CLEARED, ST.DETECTED, ST.CLEARED, ST.DETECTED, ST.CLEAN, ST.DETECTED], E, Z: Zl, official: null };
  const cases = [40, 5, 3, 2, 0, 1e6], pgEver = (i, w) => (w.official ? cases[i] : ever[i]), viewData = () => v, viewDay = () => 180, N = names.length, world = { inhabited: names.map(() => 1) };
  const sim = { state: { firstDay: [40, 30, 50, 60, -1, 20] } }, nameOf = (i) => names[i], tableOn = true, selIdx = -1;
  const table = { sort: 'humans', dir: -1, rows: new Map(), hold: 0 }, tb = { children: [], contains: () => false, insertBefore(tr, at) { const k = this.children.indexOf(tr); if (k >= 0) this.children.splice(k, 1); const j = at ? this.children.indexOf(at) : -1; if (j >= 0) this.children.splice(j, 0, tr); else this.children.push(tr); tr.parentNode = this; } };
  const thead = { innerHTML: '' }, $ = () => ({ tBodies: [tb], tHead: thead }), document = { activeElement: null, body: {} }, performance = { now: () => 0 };
  const makeTableRow = (i) => ({ i, _c: { chip: {}, left: {}, z: {}, first: {} }, parentNode: null, hasAttribute: () => false, removeAttribute() {} }), setText = (el, t) => { el.t = t; }, setClass = () => {}, setAttr = () => {};
  const chipOf = () => ['x', 'x'], focusEl = () => {}, TABLE_COLS = [{ id: 'name', label: 'Country' }, { id: 'status', label: 'Status' }, { id: 'humans', label: 'Humans left %' }, { id: 'zombies', label: 'Zombies' }, { id: 'first', label: 'First case' }];
  const TABLE_COLS_FOG = [{ id: 'name', label: 'Country' }, { id: 'status', label: 'Status' }, { id: 'humans', label: 'Humans left % (reported)' }, { id: 'zombies', label: 'Reported zombies' }, { id: 'last', label: 'Last report' }];
  const pgSh = constSrc(app, 'pgEverShare'), pgEverShare = pgSh ? eval(pgSh) : null;
  // (R-T round 5: the cell's format below 1%)
  const pts = constSrc(app, 'pgTablePct'), pfs = fnSrc(app, 'fmtPctFog'), fmtPctFog = pfs ? eval('(' + pfs + ')') : null;
  let pgTablePct = null;
  const fmtPct = eval('(' + srcs.fmtPct + ')');
  if (pts) pgTablePct = eval(pts);
  const leftFrac = eval('(' + srcs.leftFrac + ')'), tableCols = eval('(' + srcs.tableCols + ')'), buildTableHead = eval('(' + srcs.buildTableHead + ')');
  const renderTable = eval('(' + srcs.renderTable + ')');
  const read = () => { table.rows.clear(); tb.children = []; renderTable(); return tb.children.map((tr) => [names[tr.i], tr._c.left.t, tr._c.z.t]); };
  // the truth view, sorted by the share, most first: every reached country with an infection acquired there reads above 0%
  const rows = read();
  // (R-T round 5, SHOULD: below 1% the board's two significant figures, so these shares under one in ten million read
  // "<0.00001%", never "<0.1%" on every row; P11-T (R-T round 5, SHOULDs) below)
  assert.deepEqual(rows, [['Peru', '20.0%', '30K'], ['United States', '<0.00001%', '0'], ['Italy', '<0.00001%', '1'], ['Taiwan', '<0.00001%', '2'], ['Germany', '<0.00001%', '0'], ['Chad', '0%', '0']],
    'the share of the infections acquired there (the panel\'s "29 · <0.1%"), sorted by the unsnapped share');
  assert.equal(S['tbl.people'], 'Acquired here %');
  assert.equal(P['tbl.people.title'], 'Infections acquired here, as a share of the people; imported cases are not counted, while Infected now counts them.');
  assert.equal(Z.t('zombie', 'tbl.people'), 'Humans left %');
  // a fraction of a person reads none, as the panel's "0 · 0%"
  ever[2] = 0.3;
  assert.equal(read().find((r) => r[0] === 'Germany')[1], '0%');
  ever[2] = 1;
  // in fog the column is the reported cases' share, unsnapped too (pgEver reads v.cases there)
  v.official = {}; v.pub = [10, 10, 10, 10, -1, 10]; fog = true;
  assert.deepEqual(read().map((r) => [r[0], r[1]]), [['Peru', '2.9%'], ['United States', '0.000012%'], ['Italy', '<0.00001%'], ['Taiwan', '<0.00001%'], ['Germany', '<0.00001%'], ['Chad', '0%']], 'fog: reported cases');
  v.official = null; fog = false;
  // the head: named for what it counts, with the reason in its title in the truth view; fog's head and zombie mode's as before
  buildTableHead();
  assert.ok(thead.innerHTML.includes(`<button type="button" data-col="humans" title="${esc(P['tbl.people.title'])}">Acquired here %</button>`), thead.innerHTML);
  fog = true; buildTableHead();
  assert.ok(thead.innerHTML.includes('<button type="button" data-col="humans">Cases % (reported)</button>') && !thead.innerHTML.includes('title='), thead.innerHTML);
  mode = 'zombie'; fog = false; table.sort = 'humans'; buildTableHead();
  assert.equal(thead.innerHTML, '<tr>' + TABLE_COLS.map((c) => `<th scope="col"${c.id === 'humans' ? ' aria-sort="descending"' : ''}><button type="button" data-col="${c.id}">${esc(c.label)}</button></th>`).join('') + '</tr>', 'zombie mode\'s head');
  // zombie mode's cells: leftFrac, as before
  v.status = v.status.map(() => ST.DETECTED);
  const zr = read();
  assert.ok(zr.every((r) => r[1] === '0%' || /%$/.test(r[1])) && app.includes("left: pg() ? pgEverShare(i, v) : leftFrac(i, v)"), 'zombie mode keeps leftFrac');
});

// SHOULDs: the tiles read "−0 today" for a small negative change (mpox-like, day 120: "INFECTED NOW 248 | −0 today"); and in
// an exercise the fog tile and the desk printed the same day's reported cases differently ("1.65K" against "1.66K", "+360
// this week" against "+361"), because the desk rounds the reports to whole people first. Zombie mode's tiles are unchanged.
test('P11-T (R-T round 4, SHOULDs): no "−0" on a tile, and the fog tiles round the reported figures as the exercise desk does', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), ZSim = require(path.join(ROOT, 'src', 'sim.js')), Z = await load();
  const fmtCount = (x) => ZSim.fmtCount(Math.max(0, +x || 0)), MINUS = '−';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fd = constSrc(app, 'fmtDelta'), fdp = constSrc(app, 'fmtDeltaPg'), ft = fnSrc(app, 'fmtTile'), fp = fnSrc(app, 'fmtPct');
  assert.ok(fd && ft && fp, 'fmtDelta, fmtTile, fmtPct');
  const TILE_UNITS = ['', 'K', 'M', 'B', 'T'], fmtDelta = eval(fd), fmtDeltaPg = fdp ? eval(fdp) : undefined, fmtTile = eval('(' + ft + ')'), fmtPct = eval('(' + fp + ')');
  const out = {}, $ = (id) => (out[id] = out[id] || { id }), setText = (el, t) => { el.t = t; }, setHTML = (el, t) => { el.t = t.replace(/<[^>]+>/g, '').replace(/&lt;/g, '<'); }, setAttr = () => {};
  const T = (k, p) => Z.t('pathogen', k, p), world = { W0: 8e9, inhabitedCount: 3, inhabited: [1, 1, 1] }, N = 3, OST = { NONE: 0, UNINHABITED: 9 }, FOG_EMPTY = 'No reports yet';
  const fogPg = fnSrc(app, 'renderTilesFogPg'), truthPg = fnSrc(app, 'renderTilesPg');
  assert.ok(fogPg && truthPg, 'renderTilesFogPg, renderTilesPg');
  const renderTilesFogPg = eval('(' + fogPg + ')');
  // the desk's figures (ZExercise's pub rounds each report to whole people; brief prints f.count of them)
  const W = { cases: new Float64Array(88), active: new Float64Array(88), deaths: new Float64Array(88) };
  W.cases[80] = 1294.4; W.cases[87] = 1654.6; W.active[80] = 600.2; W.active[87] = 600.1; W.deaths[87] = 12;
  renderTilesFogPg(87, W, { ost: [1, 1, 0] }, 80, false);
  const desk = fmtCount(Math.round(W.cases[87])), change = '+' + fmtCount(Math.round(W.cases[87]) - Math.round(W.cases[80]));
  assert.equal(desk, '1.66K');
  assert.equal(out['tv-humans'].t, '1.66K', 'the tile reads the desk\'s figure');
  assert.ok(out['ts-humans'].t.endsWith(` · ${change} this week`) && change === '+361', out['ts-humans'].t);
  assert.ok(out['ts-zombies'].t.startsWith('0 this week'), 'a change of nobody: ' + out['ts-zombies'].t);
  // the truth view: infected now falling by a fraction of a person reads "0 today"
  const H = { bitten: new Float64Array(121), zombies: new Float64Array(121), dead: new Float64Array(121), reached: new Float64Array(121) };
  H.bitten[119] = 100.2; H.zombies[119] = 148.1; H.bitten[120] = 100; H.zombies[120] = 148;
  const ever = new Float64Array(121); ever[119] = 900.2; ever[120] = 900.4;
  const sim = { history: H }, pgSeries = () => ({ everInfected: ever, hospital: new Float64Array(121) });
  const renderTilesPg = eval('(' + truthPg + ')');
  renderTilesPg(120);
  assert.ok(out['ts-zombies'].t.startsWith('0 today · peak '), out['ts-zombies'].t);
  assert.ok(out['ts-humans'].t.endsWith(' · 0 today'), out['ts-humans'].t);
  assert.ok(!/[−+]0 (today|this week)/.test(out['ts-zombies'].t + out['ts-humans'].t));
  assert.equal(fmtDeltaPg(-0.3), '0'); assert.equal(fmtDeltaPg(0.4), '0'); assert.equal(fmtDeltaPg(-0.6), '−1'); assert.equal(fmtDeltaPg(361), '+361');
  // zombie mode's tiles keep fmtDelta and the unrounded figures
  assert.equal(fmtDelta(-0.3), '−0', 'zombie mode\'s formatter is unchanged');
  const tz = app.slice(app.indexOf('  function renderTiles() {'), app.indexOf('  function renderTiles() {') + 3000), fz = app.slice(app.indexOf('  function renderTilesFog() {'), app.indexOf('  function renderTilesFogPg('));
  assert.ok(!/fmtDeltaPg/.test(tz.slice(tz.indexOf('const hum = H.humans[d];'))) && !/fmtDeltaPg|Math\.round\(W\.(cases|active|deaths)|R\(W\./.test(fz), 'zombie mode\'s tiles');
});

// SHOULD: the panel's quick-start button read "Start a Mpox-like (2022) outbreak here"; a disease's name mid-sentence is
// lower case unless it starts with an acronym, with its article. Zombie mode's words are unchanged.
test('P11-T (R-T round 4, SHOULD): the quick-start button names the disease mid-sentence with its article ("Start an mpox-like (2022) outbreak here")', async () => {
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), ZSim = require(path.join(ROOT, 'src', 'sim.js')), PG = ZSim.PATHOGEN;
  const src = fnSrc(app, 'renderStart');
  assert.ok(src, 'renderStart');
  const btn = { parentNode: null }, lead = {}, els = { 'cp-start': btn, 'cp-lead': lead }, $ = (id) => els[id];
  const setText = (el, t) => { el.t = t; }, setDisabled = () => {}, setHidden = () => {}, quickStrain = () => ({}), ex = { lock: false }, world = { inhabited: [1] };
  let demoMode = false;
  const setup = { mode: 'pathogen', dis: null, strain: {} }, PGE = PG;
  const strainName = (p) => { const id = PG.presetOf(p); return PG.PRESETS[id] ? PG.PRESETS[id].label : 'Custom'; };
  const renderStart = eval('(' + src + ')');
  const label = (id) => { setup.dis = Object.assign({}, PG.DEFAULT_PARAMS, PG.PRESETS[id].params); renderStart(0); return btn.t; };
  assert.deepEqual(['covid', 'h1n1', 'sars', 'mpox'].map(label), ['Start a COVID-19-like (2020) outbreak here', 'Start a 2009 H1N1-like outbreak here',
    'Start a SARS-like outbreak here', 'Start an mpox-like (2022) outbreak here']);
  setup.dis = Object.assign({}, PG.DEFAULT_PARAMS, PG.PRESETS.covid.params, { atRisk: 0.37 });
  renderStart(0);
  assert.equal(btn.t, 'Start a custom-disease outbreak here');
  // zombie mode: package 10's words
  setup.mode = 'zombie';
  for (const [id, p] of Object.entries(ZSim.PRESETS)) { setup.strain = Object.assign({}, ZSim.DEFAULT_PARAMS, p.params); renderStart(0); assert.equal(btn.t, `Start a ${p.label} outbreak here`, id); }
});

// SHOULDs: in fog the mpox-like share map ("Reported cases, share of people") left every country in the palest shade with no
// at-risk line, which the truth view's key has; and a fog region chip read "REACHED D146" (SARS-like, day 400: Ethiopia's
// Oromia, whose country first reported on day 281): the true day, dated back once a report covers the region. Both in
// disease mode only; the at-risk line never under an exercise's strain lock.
test('P11-T (R-T round 4, SHOULDs): the at-risk line in fog\'s key too (never under the strain lock), and fog\'s region stamps dated back', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  assert.equal(P['rg.reachedFog'], 'First case (dated back)');
  assert.equal(Z.t('pathogen', 'rg.reachedFogTip', { day: 146 }), 'first case dated back to day 146');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const nr = fnSrc(app, 'pgRiskNote'), fp = fnSrc(app, 'fmtPct'), lf = fnSrc(app, 'fillLegendStagesFog');
  assert.ok(nr && fp && lf, 'pgRiskNote, fmtPct, fillLegendStagesFog');
  assert.ok(lf.includes("legendItem(row, l, pg() ? T('legend.metric.fogTitle') : 'Share of the starting population still human, as reported', (s) => sv('rect', Object.assign({ class: c }, SW_RECT), s)));\n      // (R-T round 4, SHOULD: the at-risk line in fog too, as the truth view's key has it)\n      pgRiskNote(row);"), 'fog\'s share key calls it');
  assert.ok(app.includes("  const exHideStrain = () => !!(ex.lock && ex.rec && !exRevealed() && !(ex.rec.plan.disclose && ex.rec.plan.disclose.strain));"), 'the strain lock');
  const fmtPct = eval('(' + fp + ')'), T = (k, p) => Z.t('pathogen', k, p), notes = [];
  let mode = 'pathogen', lock = false;
  const pg = () => mode === 'pathogen', exHideStrain = () => lock, hel = (tag, a, text) => { notes.push(text); };
  const sim = { params: { atRisk: 0.013 }, rFirstDay: [146, 20, -1], rOverDay: [-1, -1, -1], rFallDay: [-1, -1, -1] };
  const pgRiskNote = eval('(' + nr + ')');
  pgRiskNote({}); assert.deepEqual(notes.splice(0), ['Only 1.3% of people can catch this disease, so no country reaches the strongest shade.']);
  lock = true; pgRiskNote({}); assert.deepEqual(notes.splice(0), [], 'under the strain lock');
  lock = false; sim.params.atRisk = 1; pgRiskNote({}); assert.deepEqual(notes.splice(0), [], 'a disease everyone can catch');
  mode = 'zombie'; sim.params.atRisk = 0.013; pgRiskNote({}); assert.deepEqual(notes.splice(0), [], 'zombie mode');
  // the Regions list's chips and the region dot's tooltip in fog
  mode = 'pathogen';
  const rf = fnSrc(app, 'renderRegionsFog'), rt = fnSrc(app, 'renderRegionTipFog');
  assert.ok(rf && rt, 'renderRegionsFog, renderRegionTipFog');
  const esc = (s) => String(s), xt = (k, p) => (k === 'by' ? `by D${p.day}` : `by day ${p.day}`), fmtPop = (x) => String(x), RG_PHASE = ['Untouched', 'Infected', 'Overrun', 'Fallen'];
  const OST = { NONE: 0 }, OST_LABEL = ['No reports'], RG_PHONE_ROWS = 8, isPhone = () => false, selRegion = -1, pzRegion = () => -1, rName = (r) => 'R' + r, rAddress = (r) => 'R' + r, rCountryOf = () => 0;
  const world = { rPop0: [5e6, 6e6, 7e6] };
  const ov = { ost: [1], asOf: [300] }, officialView = () => ov, rPhase = (r) => (sim.rFirstDay[r] >= 0 ? 1 : 0), fogPhase = (r) => rPhase(r);
  let E = null;
  const exEarly = () => E, cpr = { i: 0, sim: null, all: false, rows: [0, 1, 2].map((r) => ({ r, row: r, li: { classList: { remove() {}, toggle() {} }, setAttribute() {} }, b: {}, dot: {}, open: {}, meta: {}, sig: '' })), walk: { parentNode: {} } };
  const setHidden = () => {}, setClass = () => {}, setAttr = () => {}, setHTML = (el, h) => { el.h = h; }, setText = () => {}, $ = () => ({}), buildRegionRows = () => {}, tip = { el: {} };
  cpr.sim = sim;
  const renderRegionsFog = eval('(' + rf.replace(/\n    renderRegionNews\(i, [^\n]*\n/, '\n') + ')'), renderRegionTipFog = eval('(' + rt + ')');
  const chips = () => { for (const row of cpr.rows) row.sig = ''; renderRegionsFog(0); return cpr.rows.map((row) => (row.meta.h.match(/<span class="chip [^"]*">[^<]*<span class="chip-day">[^<]*<\/span><\/span>/g) || []).map((c) => c.replace(/<[^>]+>/g, ''))); };
  assert.deepEqual(chips(), [['First case (dated back) D146'], ['First case (dated back) D20'], []]);
  renderRegionTipFog(0);
  assert.ok(tip.el.h.includes('5000000 people · first case dated back to day 146 · as of day 300'), tip.el.h);
  // an exercise's early stamps keep their word ("Reached by D30")
  E = [30, 'byDay', 'by', 30];
  assert.deepEqual(chips(), [['First case (dated back) D146'], ['Reached by D30'], []]);
  // zombie mode: as before
  E = null; mode = 'zombie';
  assert.deepEqual(chips(), [['Reached D146'], ['Reached D20'], []]);
  renderRegionTipFog(0);
  assert.ok(tip.el.h.includes('5000000 people · reached day 146 · as of day 300'), tip.el.h);
});

// ---- R-T's round-5 walk-through (plan step 9; the SARS-like and mpox-like presets). Wording and page display only: the
// engine, the presets, the observer, the harness and the held-out dependency set are unchanged (H10). The tests run the
// page's own functions (from src/app.js) on stand-ins; the smoke reproduces each case on the in-sample presets (EF-18).
// NEW: disease mode said a country "grounds all flights" and then showed infections leaving it by air for months (SARS-like
// from China: "DAY 28 China grounds all flights", Singapore "Infected via China · flight CAN→SIN · Day 94"). The engine
// (src/sim.js, frozen) keeps 1 − (0.7 + 0.29 × government effectiveness) of a grounded country's flights, 1–30%. In disease
// mode every word of grounding says that most flights stop and some still fly: the dispatch and the feed's group, the
// map's key, the tooltip, the panel's chip, the travel policy's help and the guide's Travel rule, with the engine's numbers.
// Zombie mode's words are unchanged.
test('P11-T (R-T round 5): in disease mode a grounding cuts most flights, never "all flights": the dispatch, the feed\'s group, the key, the tooltip, the panel\'s chip, the travel help and the guide\'s Travel rule, with the engine\'s numbers; zombie mode unchanged', async () => {
  const Z = await load(), P = Z.PATHOGEN, S = Z.STRINGS.pathogen;
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), simSrc = await readFile(path.join(ROOT, 'src', 'sim.js'), 'utf8');
  // the engine's share of a grounded country's flights that still fly: 1 − (a + b·gov), gov from 0 to 1
  const m = /\(flags\[j\] & AIR_CLOSED\) \? 1 - \((0\.\d+) \+ (0\.\d+) \* gov\[j\]\) : 1\)/.exec(simSrc);
  assert.ok(m, 'the engine\'s expression');
  const range = `${Math.round(+m[1] * 100)}–${Math.round((+m[1] + +m[2]) * 100)}%`;
  assert.equal(range, '70–99%');
  assert.equal(Z.t('pathogen', 'ev.airClosed', { country: 'China' }), 'China grounds most flights');
  assert.equal(Z.t('pathogen', 'feed.airClosed', { n: 3 }), '3 countries ground most flights');
  // R-T round 6: the panel's order control's title in disease mode; zombie mode keeps its own text
  assert.equal(Z.t('pathogen', 'cp.air.order'), 'Order this country to ground most flights');
  assert.match(app, /air\.title = why \|\| \(noAir \? [^;]*pg\(\) \? T\('cp\.air\.order'\) : 'Order this country to ground all flights'\)/, 'the order control uses the disease-mode title');
  assert.equal(P['legend.air'], 'Most flights grounded');
  assert.equal(P['legend.air.title'], 'Slashed ring: most flights grounded; a few still fly');
  assert.equal(P['tip.air.closed'], 'Mostly grounded');
  assert.equal(P['cp.chip.air'], 'Most flights grounded');
  assert.equal(P['resp.travel.air'], `Grounding cuts a country's flights by ${range}, more for a more effective government; the rest still fly, so infected travellers can still leave and arrive.`);
  // no pathogen string says that a grounding stops every flight
  const all = Object.entries(S).concat(Object.entries(P));
  assert.deepEqual(all.filter(([, v]) => /\ball (its |their )?flights\b|\bairports closed\b/i.test(v)).map(([k]) => k), []);
  // the dispatch (evText): pathogen mode's words in the truth view and in fog; zombie mode's the engine's
  const src = fnSrc(app, 'evText');
  assert.ok(src, 'evText');
  let mode = 'pathogen', fog = false;
  const pg = () => mode === 'pathogen', sim = null, T = (k, p) => Z.t('pathogen', k, p), names = { 156: 'China', '056': 'Belgium', 826: 'the United Kingdom' };
  const world = { indexOf: (k) => (names[k] ? +k : -1) }, nameIn = (i) => names[String(i).padStart(3, '0')], nameStart = (i) => { const n = nameIn(i); return n.charAt(0).toUpperCase() + n.slice(1); };
  const exSeedEv = () => false, zfHost = () => null, fogActive = () => fog, xt = (k) => k, flightFrom = () => '', endTitle = () => '', fogDetectedText = (e) => e.text;
  const evText = eval('(' + src + ')');
  const air = (key, text) => ({ type: 'airClosed', key, day: 28, pri: 40, text, data: {} });
  assert.equal(evText(air('156', 'China grounds all flights')), 'China grounds most flights');
  assert.equal(evText(air('826', 'The United Kingdom grounds all flights')), 'The United Kingdom grounds most flights');
  fog = true;
  assert.equal(evText(air('156', 'China grounds all flights')), 'China grounds most flights', 'in fog too');
  mode = 'zombie';
  for (const f of [false, true]) { fog = f; assert.equal(evText(air('156', 'China grounds all flights')), 'China grounds all flights', 'zombie mode unchanged'); }
  // the feed's group of same-day groundings
  const gs = constSrc(app, 'groupText'), pgs = constSrc(app, 'PG_GROUP');
  assert.ok(gs && pgs, 'groupText, PG_GROUP');
  const GROUP_TEXT = { airClosed: (n) => `${n} countries ground all flights`, reinfected: (n) => `Infection returns to ${n} countries` }, PG_GROUP = eval('(' + pgs + ')'), groupText = eval(gs);
  mode = 'pathogen'; fog = false;
  assert.equal(groupText('airClosed')(3), '3 countries ground most flights');
  mode = 'zombie';
  assert.equal(groupText('airClosed')(3), '3 countries ground all flights', 'zombie mode\'s group');
  // the map's key
  const lm = fnSrc(app, 'fillLegendMarks');
  assert.ok(lm, 'fillLegendMarks');
  const items = [], legend = { rows: [{}, { textContent: '' }] }, legendItem = (row, l, t) => { items.push([l, t]); return { setAttribute() {} }; }, sv = () => {}, SW_RECT = {}, DENY = true, N = 0, map = { dots: [] }, NR = 0;
  const keyWorld = { seaFrom: null };
  const fillLegendMarks = eval('(' + lm.replace(/\bworld\.seaFrom\b/g, 'keyWorld.seaFrom') + ')');
  const airKey = () => { items.length = 0; fillLegendMarks(); return items.find(([, t]) => /^Slashed ring/.test(t)); };
  mode = 'pathogen';
  for (const f of [false, true]) { fog = f; assert.deepEqual(airKey(), ['Most flights grounded', 'Slashed ring: most flights grounded; a few still fly']); }
  mode = 'zombie';
  for (const f of [false, true]) { fog = f; assert.deepEqual(airKey(), ['Flights grounded', 'Slashed ring: airports closed'], 'zombie mode\'s key'); }
  // the tooltip's Flights row (the truth view's and fog's) and the panel's chip (the truth view's and fog's)
  const tipRow = "html += ttRow('Flights', !airDeg[i] ? 'None' : f & FLAG.AIR_CLOSED ? (pg() ? T('tip.air.closed') : 'Grounded') : 'Flying');";
  assert.equal(app.split(tipRow).length - 1, 2, 'the tooltip, in both views');
  assert.equal(app.split("if (airDeg[i]) add(pg() ? T('cp.chip.air') : 'Flights grounded', s.airDay[i], 'chip');").length - 1, 2, 'the panel\'s chip, in both views');
  // the travel policy's help: the rules are the same for every disease, and a grounding lets some flights fly
  const hs = fnSrc(app, 'pgSliderHelp');
  assert.ok(hs, 'pgSliderHelp');
  let k = 1;
  const stepIndex = () => k, POLICY_HELP = ['Lax', 'Measured: flights close once cases are confirmed, borders when a neighbour confirms.', 'Aggressive', 'Fortress'], CORDON_HELP = [];
  const pgSliderHelp = eval('(' + hs + ')');
  for (k = 0; k < 4; k++) assert.ok(pgSliderHelp({ key: 'travelPolicy', help: '' }, k).endsWith(' ' + P['resp.travel.same'] + ' ' + P['resp.travel.air']), 'travel policy level ' + k);
  // the guide's Travel rule (in "The rules", never the realism section): the engine's numbers through its formula facts,
  // which test/build.test.mjs checks against src/sim.js
  const gf = /\n {2}const GUIDE_FORMULA_FACTS = Object\.freeze\((\{[\s\S]*?\n {2}\})\);/.exec(app), ac = constSrc(app, 'airCutText');
  assert.ok(gf && ac, 'GUIDE_FORMULA_FACTS, airCutText');
  const GUIDE_FORMULA_FACTS = eval('(' + gf[1] + ')'), airCutText = eval(ac);
  assert.deepEqual(GUIDE_FORMULA_FACTS.airKeep, { text: 'keep 1–30% of their traffic', expr: '1 - (0.7 + 0.29 * gov[j])' });
  assert.ok(simSrc.includes(GUIDE_FORMULA_FACTS.airKeep.expr));
  assert.equal(airCutText(), `by ${range}`);
  assert.ok(app.includes("    r += gRule('Travel', `<p>Only infected people who are not yet ill travel: by air, over land borders, by fixed links and by sea, along the same routes as in the tool's other outbreak mode, with fear, cordons, closures and screening acting on them in the same way. " +
    "Grounding a country's flights cuts them ${esc(airCutText())}, more for a more effective government; the rest still fly, so infected travellers can still leave and arrive. Whole travellers come first from the infectious stage before symptoms. People at risk travel as much as anyone.</p>`);"), 'the disease guide\'s Travel rule');
  // zombie mode's literals are where they were
  for (const z of ["legendItem(row, pg() ? T('legend.air') : 'Flights grounded', pg() ? T('legend.air.title') : 'Slashed ring: airports closed',", "airClosed: (n) => `${n} countries ground all flights`,"]) assert.ok(app.includes(z), z);
});

// SHOULDs: the table's "Acquired here %" read "<0.1%" for almost every reached country (mpox-like day 365: all but two; SARS-
// like day 180: all, China's 128K included) beside the board's "0.053%" and "0.0091%"; below 1% it keeps the board's two
// significant figures. In fog a return of infection was news on its true day while the country's reports showed none for
// weeks (SARS-like, Belgium, day 365, reports from day 382): its words say the figures follow. "Peak" was printed for the
// run's last day while the figure was still rising (the mpox-like end card's "237K on day 730", day 730 the last): it says
// so. Zombie mode is unchanged.
test('P11-T (R-T round 5, SHOULDs): the table\'s share column keeps two significant figures below 1%, as the board; in fog a return of infection says the figures follow; a peak on the last day says it is still rising; zombie mode unchanged', async () => {
  const Z = await load(), P = Z.PATHOGEN;
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), ZSim = require(path.join(ROOT, 'src', 'sim.js'));
  // (a) the table's cell format
  const fp = fnSrc(app, 'fmtPct'), ff = fnSrc(app, 'fmtPctFog'), tp = constSrc(app, 'pgTablePct');
  assert.ok(fp && ff && tp, 'fmtPct, fmtPctFog, pgTablePct');
  const fmtPct = eval('(' + fp + ')'), fmtPctFog = eval('(' + ff + ')'), pgTablePct = eval(tp);
  assert.deepEqual([128e3 / 1.41e9, 5.3e-4, 0.009, 0.005, 0.0099, 0.01, 0.2, 29 / 3.35e8, 0].map(pgTablePct), ['0.0091%', '0.053%', '0.9%', '0.5%', '0.99%', '1.0%', '20.0%', '<0.00001%', '0%']);
  // the board prints the same below 1%
  for (const x of [128e3 / 1.41e9, 5.3e-4, 0.009]) assert.equal(pgTablePct(x), fmtPctFog(x, false));
  assert.ok(app.includes("      setText(c.left, pg() ? pgTablePct(r.left) : fmtPct(r.left, 1));"), 'renderTable: pathogen mode only');
  // (b) in fog a return of infection
  assert.equal(Z.t('pathogen', 'ev.reinfectedFog', { country: 'Belgium' }), 'Belgium: infection returns; its official figures may show it only later');
  assert.equal(Z.t('pathogen', 'feed.reinfectedFog', { n: 2 }), 'Infection returns to 2 countries; their official figures may show it only later');
  const src = fnSrc(app, 'evText');
  let mode = 'pathogen', fog = true;
  const pg = () => mode === 'pathogen', sim = null, T = (k, p) => Z.t('pathogen', k, p), names = { '056': 'Belgium', 826: 'the United Kingdom' };
  const world = { indexOf: (k) => (names[k] ? +k : -1) }, nameIn = (i) => names[String(i).padStart(3, '0')], nameStart = (i) => { const n = nameIn(i); return n.charAt(0).toUpperCase() + n.slice(1); };
  const exSeedEv = () => false, zfHost = () => null, fogActive = () => fog, xt = (k) => k, flightFrom = () => '', endTitle = () => '', fogDetectedText = (e) => e.text;
  const ex = { lock: false };   // (package 14: not inside an exercise; the test below covers one)
  const evText = eval('(' + src + ')');
  const back = (key, text) => ({ type: 'reinfected', key, day: 365, pri: 30, text, data: {} });
  assert.equal(evText(back('056', 'Infection returns to Belgium')), 'Belgium: infection returns; its official figures may show it only later');
  assert.equal(evText(back('826', 'Infection returns to the United Kingdom')), 'The United Kingdom: infection returns; its official figures may show it only later');
  fog = false;
  assert.equal(evText(back('056', 'Infection returns to Belgium')), 'Infection returns to Belgium', 'the truth view: the engine\'s words');
  mode = 'zombie';
  // (package 14, FW-5: in fog, zombie mode words a return of infection as disease mode does; plan 5.4, stage 2's rulings)
  fog = false; assert.equal(evText(back('056', 'Infection returns to Belgium')), 'Infection returns to Belgium', 'zombie mode');
  fog = true; assert.equal(evText(back('056', 'Infection returns to Belgium')), T('ev.reinfectedFog', { country: nameStart(56) }), 'zombie mode in fog, as disease mode');
  const gs = constSrc(app, 'groupText'), pgs = constSrc(app, 'PG_GROUP');
  const GROUP_TEXT = { reinfected: (n) => `Infection returns to ${n} countries` }, PG_GROUP = eval('(' + pgs + ')'), groupText = eval(gs);
  mode = 'pathogen'; fog = true;
  assert.equal(groupText('reinfected')(2), 'Infection returns to 2 countries; their official figures may show it only later');
  fog = false;
  assert.equal(groupText('reinfected')(2), 'Infection returns to 2 countries');
  mode = 'zombie'; fog = true;
  // (package 14, FW-5: zombie-mode fog words it as disease mode does; plan 5.4, stage 2's rulings)
  assert.equal(groupText('reinfected')(2), 'Infection returns to 2 countries; their official figures may show it only later');
  // (c) the end card's peaks on the run's last day
  assert.equal(Z.t('pathogen', 'ec.atDayRising', { n: '1.2M', day: 730 }), '1.2M on day 730: the highest so far, still rising at the end');
  assert.equal(Z.t('pathogen', 'ec.atDayBedsRising', { n: '237K', day: 730 }), '237K on day 730: the highest so far, still rising at the end (no limit on beds)');
  const ec = fnSrc(app, 'endcardPg');
  assert.ok(ec, 'endcardPg');
  const fmtCount = (x) => ZSim.fmtCount(Math.max(0, +x || 0)), fmtPop = (x) => ZSim.fmtPop(Math.max(0, +x || 0)), cap1 = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const fp2 = fnSrc(app, 'fmtPct'), fmtPct2 = eval('(' + fp2 + ')'), PGK = { CONTAINED_FRAC: 0.01 }, N = 1, pop0 = [5e7], BOARD_MIN_POP = 1e6, lastToClear = () => null, pgTotals = () => '';
  const H = { bitten: new Float64Array(731), zombies: new Float64Array(731) }, simE = { history: H, state: { C: [10], X: [0] }, params: {} }, worldE = { W0: 8e9, inhabitedCount: 175, inhabited: [1] };
  const endcardPg = eval('(' + ec.replace(/\bsim\./g, 'simE.').replace(/\bworld\./g, 'worldE.').replace(/\bfmtPct\(/g, 'fmtPct2(').replace(/\bname(Start|In)\(/g, 'ecName(') + ')'), ecName = () => 'Peru';
  const card = (o, peakDay) => endcardPg(o, { pathogen: { peakIll: 5e5, peakIllDay: peakDay, everInfected: 2e6, peakHospital: 2.37e5, peakHospitalDay: peakDay }, dead: 1e4, countriesReached: 40, inhabited: 175 }, 0).rows;
  const rising = card({ type: 'survived', day: 730 }, 730), earlier = card({ type: 'survived', day: 730 }, 412);
  assert.deepEqual([rising[0][1], rising[3][1]], ['500K on day 730: the highest so far, still rising at the end', '237K on day 730: the highest so far, still rising at the end (no limit on beds)']);
  assert.deepEqual([earlier[0][1], earlier[3][1]], ['500K on day 412', '237K on day 412 (no limit on beds)']);
  const over = card({ type: 'contained', day: 300 }, 120);
  assert.equal(over[3][1], '237K on day 120 (no limit on beds)');
});

// Final review (package 11, A35 "Final review"): a run the engine's world-falls rule stopped says so on the end card (the
// engine's own outcome text stays "Still spreading", frozen); each orders level's help reads whole alone; the setup's
// intro holds for a custom disease; the metric button's label is short enough for the map tools at 1440 px; the ghost
// run's label says a grounding, never a ban; the guide's immunity sentence names its condition, and its first section the
// page's own name for the mode. Zombie values unchanged (the fixture above).
test('P11-T (final review): the end card of a stopped run, whole orders helps, the custom-safe intro, the short metric label, the ghost grounding, the guide\'s immunity sentence', async () => {
  const Z = await load(), P = Z.PATHOGEN, S = Z.STRINGS.pathogen;
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  // (a) the end card: title and sub-line of a run the world-falls rule stopped; the others unchanged
  const pg = () => true, T = (k, p) => Z.t('pathogen', k, p), PGK = { CONTAINED_FRAC: 0.01 }, world = { W0: 8e9 };
  const et = fnSrc(app, 'endTitle');
  assert.ok(et, 'endTitle');
  const endTitle = eval('(' + et + ')');
  assert.equal(endTitle({ type: 'fell', day: 18, summary: { pathogen: { everInfected: 7.6e9 } } }), 'Run stopped. Day 18.');
  assert.equal(endTitle({ type: 'survived', day: 730, summary: { pathogen: { everInfected: 4e9 } } }), 'Still spreading. Day 730.');
  assert.equal(endTitle({ type: 'contained', day: 300, summary: { pathogen: { everInfected: 4e9 } } }), 'The epidemic is over. Day 300.');
  assert.equal(T('ec.sub.fell', { active: '7.4B', humans: '120M' }), 'The model stops a run once the ill and the dead pass 90% of the world\'s people: 7.4B people are infected now; 120M were never infected.');
  assert.ok(app.includes("sub = T(o.type === 'fell' ? 'ec.sub.fell' : 'ec.sub.night', { active: cap1(fmtPop(now)), humans: fmtPop(never) });"), 'endcardPg words a stopped run');
  // (b) each orders level's help is a whole sentence
  for (const k of [1, 2, 3]) assert.match(T('orders.help.' + k, { inv: '100,000' }), /^(Late|On the count|Early): a government orders people to stay at home once its own count of active cases passes 1 in 100,000 people\.$/, 'orders.help.' + k);
  // (c) the setup's intro: true for a preset and for a custom disease
  assert.equal(P['mode.help'], 'The presets\' disease settings come from published estimates; changed settings make a custom disease. Every run is an illustrative scenario for training and exercises.');
  // (d) the metric button's label: no longer than "Show humans left" by more than two characters (the map tools' room at 1440 px)
  assert.equal(S['map.metric'], 'Show ever infected');
  assert.ok(S['map.metric'].length <= Z.STRINGS.zombie['map.metric'].length + 2);
  // (e) the ghost run's label in disease mode
  assert.equal(P['ghost.air'], 'grounding of most flights');
  assert.ok(app.includes("const what = kind === 'air' ? (pg() ? T('ghost.air') : 'flight ban') : 'sealed borders';"));
  // (f) the guide (outside its realism and "What was checked" sections, which no check here reads): the immunity sentence
  // names its condition (with the default responses the 2009 H1N1-like preset infects about 22%, serology 24%), and the
  // first section says "Disease mode"
  assert.ok(app.includes('nobody starts immune, so with responses off a mild influenza-like disease infects far more people than serology found in 2009 (with the default responses, about as many).'));
  assert.ok(!app.includes('nobody starts immune, so a mild influenza-like disease infects far more people than serology found in 2009.'));
  assert.ok(app.includes('`<p>Disease mode runs an illustrative infectious disease through the tool\'s model world:'));
});


// (RI-G5R2-1: a key's use is looked for in the page with its ZW block of zombie values taken out, since that block names each of its
// keys once and so would pass for a key the page no longer uses)
const noZW = (app) => {
  const a = app.indexOf('  const ZW = {'), b = app.indexOf('  const W = (k, p)');
  assert.ok(a > 0 && b > a, 'the ZW block is found');
  return app.slice(0, a) + app.slice(b);
};

// Package 14, stage 2 (plan 2.2.1, plan 2.2.5, plan 4.2): the new keys in both modes (same keys and placeholders, no banned
// word: the tests above), the disease values in their own words (replays, the share ever infected, deaths and peaks not
// compared), "Was it luck?"'s categories worst to best in each mode, and DM-6's and DM-7's pathogen-only lines, each
// used by the page.
test('Package 14 (stage 2): a change\'s result, the paired futures\' running state and templates, "Was it luck?" in the end card\'s categories (DM-2), RS-13\'s note, ZM-7\'s definitions, DM-6\'s two-year line and DM-7\'s low rate', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN, app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const KEYS = ['ghost.note', 'pf.wait', 'pf.clear', 'pf.up', 'pf.down', 'pf.unclear', 'pf.later', 'odds.phone', 'odds.text', 'odds.def', 'odds.v0', 'odds.v1', 'odds.v2', 'odds.v3', 'odds.s0', 'odds.s1', 'odds.s2', 'odds.s3'];
  for (const k of KEYS) assert.ok(typeof S[k] === 'string' && typeof Z.STRINGS.zombie[k] === 'string', k);
  assert.equal(S['ghost.label'], 'This replay without {what}: {pct} infected');
  assert.equal(S['ghost.note'], ' (one replay; see the result for five)');
  assert.equal(S['pf.wait'], '{what}: checking against luck ({k} of 5 replays)…');
  for (const k of ['ghost.sentence', 'pf.clear', 'pf.unclear']) assert.ok(S[k].includes('deaths and peaks not compared') && !/humans|futures/.test(S[k]), k);
  assert.ok(S['pf.unclear'].includes('the share ever infected') && S['ghost.sentence'].includes('in this one replay'));
  assert.deepEqual([0, 1, 2, 3].map((i) => S['odds.s' + i]), ['Run stopped', 'Still spreading', 'Epidemic over', 'Contained']);
  assert.deepEqual([0, 1, 2, 3].map((i) => Z.STRINGS.zombie['odds.s' + i]), ['Fell', 'Long night', 'The dead are gone', 'Contained']);
  assert.equal(Z.t('pathogen', 'odds.unitOf', { total: 10, verb: S['odds.v3'] }) + ', like this one', 'of 10 replays were contained, like this one');
  assert.equal(Z.t('pathogen', 'odds.blurb', { nw: 'ten' }), 'Replay from day 0 ten times with different luck, making your changes and orders on the same days.');
  assert.equal(Z.t('pathogen', 'odds.phone', { n: 8 }), ' 8 replays on this device, to keep it fast.');
  assert.equal(Z.t('zombie', 'odds.phone', { n: 8 }), ' 8 futures on this device, to keep it fast.');
  assert.ok(S['odds.def'].startsWith('Contained: ') && Z.STRINGS.zombie['odds.def'].startsWith('Fell: '));
  assert.equal(P['ec.limit'], 'Runs stop after two years (day 730); the disease was still spreading then.');
  assert.equal(Z.t('pathogen', 'ec.hardestLow', { country: 'China' }), 'China: <1 death per 100,000');
  const use = noZW(app);
  for (const k of KEYS.filter((x) => !/^odds\.[vs]\d$/.test(x)).concat(['ec.limit', 'ec.hardestLow'])) assert.ok(use.includes(`'${k}'`), k + ' is used by the page');
  assert.ok(app.includes("W('odds.' + (") || app.includes("W('odds.s' + i)"), 'the categories by index');
});

// Package 14, stage 2 (plan 2.2.2, plan 2.2.3, plan 2.6.4, plan 4.2): the reveal's summary (FW-2) and the true series' labels and
// caption (FW-4) in both modes, the disease values in their own words; pathogen-only, the gaps' definition stated once
// (FW-12, DM-14) and the fog note (FW-3), whose zombie text is the markup's (applyMode's static texts), with cover-ups and
// frozen figures, while disease mode's is in neutral words; each used by the page. No banned word: the tests above.
test('Package 14 (stage 2): the fog note, the reveal\'s summary, the true series\' labels and caption in both modes; the gaps\' definition', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, ZS = Z.STRINGS.zombie, P = Z.PATHOGEN, app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  for (const k of ['rv.sum', 'tl.true0', 'tl.true3', 'tl.trueCap']) assert.ok(typeof S[k] === 'string' && typeof ZS[k] === 'string', k);
  assert.deepEqual(['tl.true0', 'tl.true3'].map((k) => S[k]), ['Not infected (true)', 'Died (true)']);
  assert.deepEqual(['tl.true0', 'tl.true3'].map((k) => ZS[k]), ['Humans (true)', 'Dead (true)']);
  assert.equal(S['tl.trueCap'], ZS['tl.trueCap']);
  assert.equal(Z.t('pathogen', 'rv.sum', { a: '189M', b: '1.32B' }), 'Reports showed 189M cases; in truth 1.32B infections.');
  assert.equal(Z.t('zombie', 'rv.sum', { a: '546M', b: '1.69B' }), 'Reports showed 546M cases; in truth 1.69B.');
  const html = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8'), zn = /<span id="fog-note-t">([^<]*)<\/span>/.exec(html);
  assert.ok(zn && zn[1].includes('Cover-ups stay hidden until admitted') && zn[1].includes('figures freeze when contact is lost'), 'zombie mode\'s note, the markup\'s');
  assert.ok(!('fog.note' in S) && !('fog.note' in ZS) && !/cover-up|hid|kept quiet|den(y|ies|ied|ial)/i.test(P['fog.note']), 'the disease note: pathogen-only, in neutral words');
  assert.ok(app.includes("[$('fog-note-t'), null, 'fog.note']"), 'applyMode switches the note with the other static texts');
  assert.equal(P['rv.def'], 'Reported cases include imported ones; true infections are those acquired there.');
  assert.ok(!('rv.def' in S) && !('rv.def' in ZS));
  assert.equal(S['rv.gap'], ZS['rv.gap'], 'the disease gap row in the zombie form');
  const use = noZW(app);
  for (const k of ['fog.note', 'rv.sum', 'tl.trueCap', 'rv.def']) assert.ok(use.includes(`'${k}'`), k + ' is used by the page');
  assert.ok(app.includes("W('tl.true' + k)"), 'the true series by index');
});

// Package 14 (plan 2.2.2, FW-5; plan 5.4, stage 2's second rulings): from stage 3 the exercise's own news words a return of
// infection as FW-5 says, so the page's zombie-mode fog does too inside an exercise (ex.lock), as outside one and in
// disease mode, with no exception left (U10's parity holds by design). The page's evText and groupText on stand-ins.
test('Package 14 (stage 3): zombie-mode fog words a return of infection as FW-5 says, inside an exercise too', async () => {
  const Z = await load(), app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  let mode = 'zombie';
  const ex = { lock: true }, pg = () => mode === 'pathogen', fogActive = () => true, sim = null, T = (k, p) => Z.t('pathogen', k, p), names = { '056': 'Belgium' };
  const world = { indexOf: (k) => (names[k] ? +k : -1) }, nameIn = (i) => names[String(i).padStart(3, '0')], nameStart = (i) => { const n = nameIn(i); return n.charAt(0).toUpperCase() + n.slice(1); };
  const exSeedEv = () => false, zfHost = () => null, xt = (k) => k, flightFrom = () => '', endTitle = () => '', fogDetectedText = (e) => e.text;
  const src = fnSrc(app, 'evText'), gs = constSrc(app, 'groupText'), pgs = constSrc(app, 'PG_GROUP');
  assert.ok(src && gs && pgs, 'evText, groupText, PG_GROUP');
  const evText = eval('(' + src + ')'), GROUP_TEXT = { reinfected: (n) => `Infection returns to ${n} countries` }, PG_GROUP = eval('(' + pgs + ')'), groupText = eval(gs);
  const back = { type: 'reinfected', key: '056', day: 365, pri: 30, text: 'Infection returns to Belgium', data: {} };
  const fw5 = ['Belgium: infection returns; its official figures may show it only later', 'Infection returns to 2 countries; their official figures may show it only later'];
  assert.deepEqual([evText(back), groupText('reinfected')(2)], fw5, 'zombie mode in an exercise: FW-5');
  ex.lock = false;
  assert.deepEqual([evText(back), groupText('reinfected')(2)], fw5, 'zombie mode outside an exercise: FW-5');
  mode = 'pathogen'; ex.lock = true;
  assert.deepEqual([evText(back), groupText('reinfected')(2)], fw5, 'disease mode in an exercise: as before');
});

// Package 14 (plan 2.1, plan 2.6.5, plan 4.2): the new keys in both modes with the same placeholders (the tests above), and their
// disease values: the run label keeps "illustrative" in both lengths (the stamp alone says "forecast"), the month's hint
// says diseases have no seasons (DM-10), the guide's line names the five with the four labels in a {list}; zombie mode's
// masthead line has no count, so the disease line with {n} is in the pathogen-only table and still reads as before.
// Package 14, stage 4 (plan 2.6.1 to plan 2.6.3, plan 4.2): the new keys in both modes or in disease mode alone, and the board's
// share per million below 0.1% (DM-12, FW-14), evaluated from the page's source.
test('Package 14: the timeline\'s one axis note and no "(log)", the metric button\'s second label, the order marks\' key and count, the board\'s per-million share', async () => {
  const Z = await load(), P = Z.STRINGS.pathogen, N = Z.STRINGS.zombie, app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  for (const k of ['tl.axis', 'map.metric.on', 'map.metric.said', 'map.metric.saidOff', 'map.metric.saidFog']) { assert.equal(typeof N[k], 'string', k); assert.equal(typeof P[k], 'string', k); }
  assert.equal(N['map.metric.said'], 'Showing the humans left.');
  assert.equal(P['map.metric.said'], 'Showing the share ever infected.');
  assert.equal(N['map.metric.saidFog'], 'Showing the reported humans left.');
  assert.equal(P['map.metric.saidFog'], 'Showing reported cases, as a share of people.');
  for (const m of [N, P]) assert.equal(m['map.metric.saidOff'], 'Showing the stages.');
  assert.equal(P['tl.axis'], 'Right scale: people, ×1,000 per step');
  for (const m of [N, P]) assert.equal(m['map.metric.on'], 'Show stages');
  for (const k of ['tl.log.0', 'tl.log.1']) for (const m of [N, P]) assert.doesNotMatch(m[k], /\(log\)/, k);
  assert.doesNotMatch(Z.PATHOGEN['tl.log.hospital'], /\(log\)/);
  assert.ok(!app.includes('(log)\'') && !/'[^']*\(log\)[^']*'/.test(app.replace(/^\s*\/\/.*$/gm, '')), 'no "(log)" in the page\'s strings');
  assert.equal(Z.t('pathogen', 'legend.orders'), 'Stay-at-home order in force');
  assert.equal(Z.t('pathogen', 'tile.orders.other', { n: 40 }), '40 countries under orders');
  assert.equal(Z.t('pathogen', 'tile.orders.one'), '1 country under orders');
  assert.equal(Z.t('pathogen', 'board.aria.hitPm', { rank: 2, name: 'A', txt: '12 per million' }), '2. A: 12 per million people infected');
  const fp = /\n  (function fmtPerM\(f\) \{[\s\S]*?\n  \})\n/.exec(app);
  assert.ok(fp, 'fmtPerM');
  const fmtPerM = eval('(' + fp[1] + ')');
  assert.deepEqual([0, 3e-8, 1e-6, 1.26e-5, 9.991e-4, 0.001, 0.2].map(fmtPerM), ['', '<1 per million', '1 per million', '13 per million', '999 per million', '', '']);
});

test('Package 14: the Derived line as a list of plain labels, the case-fatality note outside it, the panel\'s tick thresholds and its fold over the four meanings (plan 2.6.5)', async () => {
  const Z = await load(), P = Z.PATHOGEN, app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  const lines = P['setup.derived'].split('\n');
  assert.deepEqual(lines.map((l) => l.split(': ')[0]), ['Derived:', 'Infected, can\'t pass it on yet', 'Can pass it on before symptoms', 'Ill in the community', 'Hospital', 'Deaths per person with symptoms (case fatality)']);
  assert.doesNotMatch(P['setup.derived'], /\blatent\b/i);
  assert.equal(P['setup.cfrNote'], 'Case fatality is higher than deaths per infection, because that figure also counts people who never show symptoms.');
  assert.ok(!P['setup.derived'].includes(P['setup.cfrNote']), 'the note is its own key');
  assert.equal(Z.t('pathogen', 'orders.tick', { inv: '10,000' }), '1 in 10,000');
  assert.equal(Z.t('pathogen', 'orders.means'), 'What each level means');
  assert.deepEqual([...Z.placeholders(P['orders.tick'])], ['inv']);
  for (const k of ['setup.cfrNote', 'orders.tick', 'orders.means']) assert.ok(!(k in Z.STRINGS.zombie), k + ' is pathogen-only');
  assert.ok(app.includes("hel('summary', null, T('orders.means'), why);"), 'the fold\'s summary');
});

// Package 14 (stage 5's fix round): a change's words when nothing moved (SK1-3), the ghost's day and the orders it kept (SK1-4, SK1-5), the
// singular of a count of 1 (rcU2-2, C3-1, C3-3), the disease note without what the model cannot reach (rcU3-9), the words under fog (rcU3-8, rcU2-5).
test('Package 14: a change with no difference, the ghost\'s day and kept level, the singulars, the words under fog and the disease fog note', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, N = Z.STRINGS.zombie, P = Z.PATHOGEN, app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  for (const k of ['pf.none', 'ghost.byDay', 'odds.one0', 'odds.one1', 'odds.one2', 'odds.one3', 'rv.lateOne', 'rv.whichNever', 'rv.whichFrozen', 'resp.noteFog', 'map.metric.fog']) { assert.equal(typeof S[k], 'string', k); assert.equal(typeof N[k], 'string', k); }
  assert.equal(Z.t('pathogen', 'pf.none', { what: 'A', from: 30, day: 730, out: '' }), 'A: no difference seen in 5 replays. Run with and without it on the same luck from day 30, the share ever infected by day 730 stayed within a point in all 5 (deaths and peaks not compared).');
  for (const m of [S, N]) assert.doesNotMatch(m['pf.none'], /not the same|depend on luck/);
  assert.equal(S['ghost.byDay'], N['ghost.byDay']);
  assert.equal(Z.t('pathogen', 'ghost.kept', { kept: 'with X', pct: '7%' }) + Z.t('pathogen', 'ghost.byDay', { day: 365 }), 'This replay with X: 7% infected by day 365');
  // keptPhrase as the page has it: the orders by their level, the cordons as before, every other lever none
  const keptPhrase = eval('(' + fnSrc(app, 'keptPhrase') + ')'), T = (k, p) => Z.t('pathogen', k, p), fmtParam = (m, v) => m.labels[v], stepIndex = (m, v) => v;
  const orders = { key: 'orders', labels: ['Never', 'Late'] };
  assert.equal(keptPhrase(orders, 1), 'with stay-at-home orders kept at Late');
  assert.equal(keptPhrase(orders, 0), 'with stay-at-home orders kept at Never');
  assert.deepEqual([keptPhrase({ key: 'cordons' }, 2), keptPhrase({ key: 'cordons' }, 0), keptPhrase({ key: 'military' }, 1)], ['with nationwide cordons kept', null, null]);
  // a count of 1 takes the singular, in each mode's clauses and the headline's verb
  assert.deepEqual([0, 1, 2, 3].map((i) => S['odds.one' + i]), ['was stopped early by the model', 'was still spreading at day 730', 'ended with the epidemic over', 'was contained']);
  assert.deepEqual([0, 1, 2, 3].map((i) => N['odds.one' + i]), ['fell', 'reached the long night', 'ended with the dead gone', 'was contained']);
  const oddsLine = /const oddsVerb = \(i, n\) => W\(\(n === 1 \? 'odds\.one' : 'odds\.v'\) \+ i\);/;
  assert.match(app, oddsLine, 'a count of 1 reads the singular keys');
  assert.equal(Z.t('pathogen', 'odds.unitOf', { total: 10, verb: S['odds.one3'] }), 'of 10 replays was contained');
  assert.equal(Z.t('zombie', 'rv.lateOne', { country: 'Iceland', late: '6 days' }), 'Iceland first reported 6 days after its first true case.');
  assert.equal(S['rv.lateOne'], N['rv.lateOne']);
  assert.equal(Z.t('pathogen', 'tile.third.subFogOne', { hit: 1, total: 202 }), '1 of 202 countries has reported cases');
  assert.equal(P['tl.trueRec'], 'Recovered (true)');
  assert.ok(app.includes("T(rvl ? 'tl.trueRec' : 'tl.band.recovered')"), 'the recovered band takes the (true) form');
  // the words under fog; the disease note leaves out what the disease model cannot reach (no government falls or collapses there)
  assert.equal(S['resp.noteFog'], N['resp.noteFog']);
  assert.doesNotMatch(S['resp.noteFog'], /ghost|dashed/);
  assert.equal(S['map.metric.fog'], 'Show reported share');
  assert.equal(N['map.metric.fog'], N['map.metric'], 'zombie mode\'s button names the figure the map shows');
  assert.doesNotMatch(P['fog.note'], /contact|freeze/);
  assert.match(P['fog.note'], /^You now see only what governments report: weekly, late and under-counted\. .* The truth comes out at the end\.$/);
});

test('Package 14: the run label, the Ready note, the month hint and the guide line in both modes; the masthead\'s count is pathogen-only', async () => {
  const Z = await load();
  for (const k of ['run.label', 'run.labelShort', 'run.labelReady', 'run.labelReadyShort', 'setup.srcThis', 'resp.order0', 'resp.jump', 'resp.note0', 'setup.monthHint', 'guide.five']) {
    assert.equal(typeof Z.STRINGS.zombie[k], 'string', k);
    assert.equal(typeof Z.STRINGS.pathogen[k], 'string', k);
  }
  assert.equal(Z.t('zombie', 'run.label', { sim: 'S' }), 'S');
  assert.equal(Z.t('pathogen', 'run.label', { sim: 'S' }), 'S · illustrative scenario');
  assert.match(Z.t('pathogen', 'run.labelShort', { sim: 'S' }), /^S · illustrative$/);
  // (SK1-12: in Ready the label says to press Play; RI-G5R0-3: a phone's disease value keeps "illustrative", as plan 2.1 A and plan 5.4's G0
  // results ask, and leaves "press Play" to the docked transport's line)
  assert.equal(Z.t('zombie', 'run.labelReady', { sim: 'S' }), 'S · press Play');
  assert.equal(Z.t('zombie', 'run.labelReadyShort', { sim: 'S' }), 'S · press Play');
  assert.equal(Z.t('pathogen', 'run.labelReady', { sim: 'S' }), 'S · illustrative scenario · press Play');
  assert.equal(Z.t('pathogen', 'run.labelReadyShort', { sim: 'S' }), 'S · illustrative');
  for (const k of ['setup.srcThis', 'resp.order0', 'resp.orders0', 'resp.jump']) assert.equal(Z.t('pathogen', k), Z.t('zombie', k), k);
  // (C2-1: the case-fatality note shows only when the two figures as shown differ)
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8'), note = /setHidden\(\$\('pg-cfr'\), ([^;]+)\);   \/\//.exec(app);
  const hidden = new Function('D', 'd', `${fnSrc(app, 'pgShare')}\nreturn ${note[1]};`);
  assert.equal(hidden({ cfr: 0.00660001 }, { ifr: 0.0066 }), true, 'the same as shown: no note');
  assert.equal(hidden({ cfr: 0.00733 }, { ifr: 0.0066 }), false, 'different as shown: the note');
  // (C2b-1: the two messages name the slider, in its own words)
  for (const k of ['check.ifr', 'check.ihr']) { assert.ok(Z.PATHOGEN[k].includes('Admitted to hospital per infection'), k); assert.doesNotMatch(Z.PATHOGEN[k], /severe/i, k); }
  assert.equal(Z.t('pathogen', 'resp.note0'), Z.t('zombie', 'resp.note0'));
  assert.match(Z.t('pathogen', 'setup.monthHint'), /no seasons/);
  assert.match(Z.t('zombie', 'setup.monthHint'), /season/);
  assert.deepEqual([...Z.placeholders(Z.STRINGS.pathogen['guide.five'])], ['list']);
  assert.ok(!('mast.standfirst' in Z.STRINGS.zombie) && !('mast.standfirst' in Z.STRINGS.pathogen));
  assert.equal(Z.t('pathogen', 'mast.standfirst', { n: 202 }), 'An illustrative disease scenario, simulated across 202 countries.');
  const html = await readFile(path.join(ROOT, 'src', 'index.html'), 'utf8');
  // (plan 5.4's second value: the first needed the demo's breakpoint raised by more than 40 px in the fragment)
  assert.ok(html.includes('<span class="standfirst">Five simulations, one of them a fictional zombie virus.</span>'));
});
