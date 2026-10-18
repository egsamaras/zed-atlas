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
  "board.title": "Leaderboard",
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
  assert.ok(v.includes('latent {L}, then {P} before symptoms (carrying {theta} of all spread)'), v);
  assert.ok(v.includes('{hs} of those with symptoms are admitted to hospital, and the model keeps every admitted case there for {Dh} on average, survivors too (the time from symptom onset to death, less the days ill in the community)'), v);
  assert.deepEqual([...Z.placeholders(v)].sort(), ['D', 'Dh', 'L', 'P', 'cfr', 'hs', 'psi', 'theta']);
  assert.equal(Z.t('pathogen', 'setup.derived', { L: '2 days', P: '2 days', theta: '10%', D: '5 days', Dh: '8 days', hs: '4%', cfr: '0.5%', psi: 2 }),
    'Derived: latent 2 days, then 2 days before symptoms (carrying 10% of all spread); ill in the community 5 days; 4% of those with symptoms are admitted to hospital, and the model keeps every admitted case there for 8 days on average, survivors too (the time from symptom onset to death, less the days ill in the community); admitted patients pass nothing on in this model (no spread inside hospitals); case fatality 0.5% (Pandemic Severity Index category 2).');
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

// R-T step 9: the orders note names the 2007 index as superseded (plan §12's known limit) and says it rates severity only,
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
  assert.equal(P['tl.log.hospital'], 'Needing hospital care (log)');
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
  assert.ok(app.includes("if (meta.key === 'travelPolicy') return (k === 0 ? T('resp.policy.0') : POLICY_HELP[k] || meta.help) + ' Closures already in force stay; pending ones are re-checked under the new policy. ' + T('resp.travel.same');"), 'pgSliderHelp');
  assert.match(app, /isPgParams\(p\) && B\.route === 'contact' \? ' ' \+ T\('travel\.contact'\) : ''/, 'the brief\'s blurb');
});

// NEW (the reveal's gaps): a country's reported cases include imported ones; its infections in truth are those acquired
// there. Each figure says what it counts, and a country reporting more than was acquired there is not "over-reported".
test('P11-T (R-T step 9, round 3): the end card\'s gaps name imported cases and infections acquired there, with no count beside a plural noun', async () => {
  const Z = await load(), S = Z.STRINGS.pathogen, P = Z.PATHOGEN;
  assert.equal(Z.t('pathogen', 'rv.gap', { country: 'Hong Kong', a: '1', b: '0', ratio: P['rv.overImported'] }),
    'Hong Kong: reported cases, imported ones included: 1; infections acquired there, in truth: 0 (more reported than acquired there)');
  assert.equal(Z.t('pathogen', 'rv.firstOnly', { country: 'Peru', b: '1' }), 'Peru: only its first case reported; infections acquired there, in truth: 1');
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
  assert.equal(Z.t('pathogen', 'odds.text', { total: 10, c: 40, b: 60, m: '<0.1%' }), 'In 10 replays: over by the end 40%, still spreading 60%. Median share ever infected <0.1%.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.match(app, /T\('odds\.text', \{ total, c: pct\(n\.contained\), b: pct\(n\.survived\), m: fmtPct\(med\) \}\)/);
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
  assert.ok(app.includes("[T('ec.hospital'), P.peakHospital > 0 ? T('ec.atDayBeds', { n: fmtCount(P.peakHospital), day: P.peakHospitalDay }) : T('ec.none')],"), 'the end card\'s row');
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
  const hc = /\n  (function humClass\(i, v\) \{[\s\S]*?\n  \})\n/.exec(app), rows = /\n  const humRows = \(\) => ([^\n]*);\n/.exec(app);
  assert.ok(hc && rows, 'humClass and humRows');
  let mode = 'pathogen';
  const pg = () => mode === 'pathogen', world = { inhabited: [1, 1, 1, 1, 1] }, pop0 = [1, 1, 1, 1, 1], F = [0.05, 0.3, 0.5, 0.7, 0.95];
  const leftFrac = (i) => F[i], humClass = eval('(' + hc[1] + ')'), humRows = eval('() => ' + rows[1]);
  // pathogen mode: leftFrac is the share never infected; 95%, 70%, 50%, 30% and 5% ever infected
  assert.deepEqual(F.map((f, i) => humClass(i, null)), ['hum-5', 'hum-4', 'hum-3', 'hum-2', 'hum-1']);
  const legend = Object.fromEntries(humRows().map(([c, l]) => [c, l]));
  assert.deepEqual(F.map((f, i) => legend[humClass(i, null)]), ['80%+', '60–80%', '40–60%', '20–40%', 'Under 20%'], 'the legend names each shade\'s share ever infected');
  // zombie mode: the share still human, unchanged
  mode = 'zombie';
  assert.deepEqual(F.map((f, i) => humClass(i, null)), ['hum-1', 'hum-2', 'hum-3', 'hum-4', 'hum-5']);
  assert.deepEqual(humRows(), [['hum-5', '80%+'], ['hum-4', '60–80%'], ['hum-3', '40–60%'], ['hum-2', '20–40%'], ['hum-1', 'Under 20%']]);
  // region dots: in disease mode by the share ill, recovered or dead (R constant), the strongest the most; zombie mode's
  // open share as before
  assert.ok(app.includes(`      if (metricHumans && rv && pg()) {`) && app.includes(`        const g = rPgFrac(D.r, rv, d);
        c += ' hum-' + (g >= 0.8 ? 5 : g >= 0.6 ? 4 : g >= 0.4 ? 3 : g >= 0.2 ? 2 : 1);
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
  assert.equal(Z.t('pathogen', 'legend.metric.atRisk', { pct: '1.3%' }), 'Only 1.3% of people can catch this disease, so every country stays in the palest shade.');
  const app = await readFile(path.join(ROOT, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("      if (pg()) hel('span', { class: 'legend-head' }, T('legend.metric.head'), row);\n      humRows().forEach"), 'the head before the shades, pathogen mode only');
  assert.ok(app.includes("      const risk = pg() && sim ? +sim.params.atRisk : 1;\n      if (risk < 0.2) hel('span', { class: 'legend-note' }, T('legend.metric.atRisk', { pct: fmtPct(risk, Math.abs(risk * 100 - Math.round(risk * 100)) < 1e-9 ? 0 : 1) }), row);"), 'the at-risk line');
  assert.ok(app.includes("    fogModeSync();\n    // (pathogen mode: the share map's key follows the run's disease, R-T round 3)\n    if (pg()) fillLegendStages();"), 'the key follows each disease run');
  const css = await readFile(path.join(ROOT, 'src', 'styles.css'), 'utf8');
  assert.ok(css.includes('.legend-note { grid-column: 1 / -1; width: 0; min-width: 100%; white-space: normal; color: var(--ink-2); }'), 'the line adds no width to the key');
});
