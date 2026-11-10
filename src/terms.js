/* Zed Atlas · terms.js (package 11, docs/package-11-plan.md section 6.2; SPEC §3.10): ZTerms. UMD, no DOM, no engine.
 *
 * The page's mode-dependent strings, keyed per engine mode (D-U2): STRINGS.zombie and STRINGS.pathogen have the same keys
 * and the same named {placeholders} (plurals as key.one / key.other, as ZExercise.STRINGS). The zombie values are the
 * page's own literals verbatim (src/app.js and src/index.html at package 10's acceptance): zombie mode renders from those
 * literals, which stay in place, and test/terms.test.mjs checks that every zombie value is still among them. Pathogen
 * mode renders every one of these surfaces from STRINGS.pathogen. PATHOGEN holds the strings only pathogen mode shows
 * (the framing stamp, the setup's disease block, the hospital and the recovered, the lifted orders). No pathogen value
 * says a word of BAN (the exercise's pathogen list, P10-2's and package 11's).
 *
 * t(mode, key, params): the template of key in the mode's table (pathogen mode falls back to PATHOGEN), or, with a
 * numeric params.n, of key.one or key.other; its {placeholders} filled from params; the key itself when it has none.
 */
(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ZTerms = api; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const VERSION = '1';
// The framing of every pathogen surface (J26): the masthead, the setup's disease block, the end card, the guide.
const STAMP = 'Illustrative scenario: not a forecast';

const ZOMBIE = {
  'headline.none': 'Patient zero confirmed',
  'tile.people': 'Humans left',
  'tile.people.fog': 'Humans left (reported)',
  'tile.people.share': '{pct} of start',
  'tile.active': 'Zombies',
  'tile.active.fog': 'Zombies (reported)',
  'tile.third': 'Countries fallen',
  'tile.third.fog': 'Countries fallen (known)',
  'map.metric': 'Show humans left',
  'map.metric.on': 'Show stages',
  'map.metric.said': 'Showing the humans left.',
  'map.metric.saidOff': 'Showing the stages.',
  'map.metric.saidFog': 'Showing the reported humans left.',
  'legend.st4': 'Overrun',
  'legend.st1.title': 'Under 1 in a million people infected',
  'legend.metric.title': 'Share of the starting population still human',
  'legend.metric.fogTitle': 'Share of the starting population still human, as reported',
  'legend.metric.fogHead': 'Reported humans left',
  'legend.cleared.title': 'Infection gone after it arrived',
  'legend.flight.title': 'Arc: bitten travellers in the air',
  'legend.sea.title': 'Dashed curve: bitten people crossing by ferry or boat',
  'legend.regions': 'Regions: untouched, infected, overrun, fallen',
  'tl.band.0': 'Humans',
  'tl.band.1': 'Bitten',
  'tl.band.2': 'Zombies',
  'tl.band.3': 'Dead',
  'tl.log.0': 'Zombies',
  'tl.log.1': 'Bitten',
  'tl.axis': 'Right scale: people, ×1,000 per step',
  'tl.off.1': 'Zombies (reported)',
  'tl.valuetext': 'Day {day}: {a} humans, {b} zombies',
  'tl.valuetext.fog': 'Day {day}: {a} humans reported, {b} zombies reported',
  'ghost.label': 'This future without {what}: {pct} left',
  'ghost.kept': 'This future {kept}: {pct} left',
  'ghost.sentence': '{what}, in this one future: {pct} of humans left by day {day}, against {was} {kept} ({diff}).{out} One future can differ by luck alone.',
  'resp.note': 'Changes apply immediately. The old future stays as a dashed ghost line on the timeline.',
  'resp.policy.0': 'Lax: no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses.',
  'resp.cordon.1': 'Hot zones: only where martial law has been declared.',
  'feed.lockdown': 'Martial law declared in {n} countries',
  'feed.cleared': '{n} countries declare themselves zombie-free',
  'feed.coverup': 'Officials in {n} countries deny reports of attacks',
  'feed.detectedLeak': 'Leaked videos force {n} governments to admit their outbreaks',
  'fog.milestone': 'Reported zombie count passes {label}',
  'co.outbreak': 'Patient zero: {country}',
  'co.leak': '{country}: video leaks',
  'co.lockdown': 'Martial law in {country}',
  'co.cleared': '{country} is zombie-free',
  'co.coverup': '{country} denies attacks',
  'tip.people': 'Humans left',
  'tip.active': 'Zombies',
  'tip.active.fog': 'Reported zombies',
  'tip.dead.fog': 'Reported dead',
  'tip.origin': 'Patient zero began here',
  'first.origin': '{day}, patient zero',
  'route.origin': 'Patient zero',
  'cp.people': 'Humans left',
  'cp.people.fog': 'Humans left (reported)',
  'cp.active': 'Zombies',
  'cp.active.fog': 'Reported zombies',
  'cp.exposed': 'Bitten',
  'cp.dead': 'Dead',
  'cp.dead.fog': 'Reported dead',
  'cp.fifth': 'In hiding',
  'cp.route': 'Route from patient zero',
  'cp.why': 'Why it held or fell',
  'cp.origin': 'Patient zero{where} · Day {day}',
  'cp.origin.fog': 'Patient zero began here. No reported cases yet.',
  'cp.origin.leak': 'video leaked',
  'cp.origin.forced': 'forced by martial law',
  'cp.chip.lockdown': 'Martial law',
  'cp.basis': 'Martial law declared on day {day}, ordered on its own count of {n} active case{s} as of day {asOf} (report of day {pub}).',
  'cp.basis.fog': 'Martial law was ordered on the government\'s own count.',
  'why.leak': ' It admitted the outbreak on day {day}, after video leaked.',
  'why.fog': 'Officials report {cases} cases and {dead} dead as of day {day}. {every}',
  'ec.title.contained': 'Contained. Day {day}.',
  'ec.title.big': 'The dead are gone. Day {day}.',
  'ec.title.night': 'The long night. Day {day}.',
  'ec.sub.contained': '{n} countries hit, {deaths} dead.',
  'ec.sub.big': 'The last zombie fell on day {day}, at a cost of {deaths} lives.',
  'ec.sub.night': '{humans} humans hold the line against {active} undead.',
  'ec.peak': 'Peak zombies',
  'ec.lost': 'Humans lost',
  'ec.countries': 'Countries fallen',
  'ec.fastest': 'Fastest fall',
  'rv.dead': 'Dead',
  'rv.gap': '{country}: {a} reported, {b} in truth ({ratio})',
  'rv.firstOnly': '{country}: only its first case reported, {b} in truth',
  'rv.coverup.one': 'The cover-up in {country} hid {b} victims for {n} day',
  'rv.coverup.other': 'The cover-up in {country} hid {b} victims for {n} days',
  'odds.run': 'Run {n} futures',
  'odds.blurb': 'Replay from day 0 {nw} times with different luck, making your changes and orders on the same days.',
  'odds.unit': 'futures',
  'odds.unitOf': 'of {total} futures {verb}',
  'odds.running': 'Running future {k} of {n}…',
  'live.start': '{kind}: {preset} strain, patient zero in {where}. ',
  'setup.pz': 'Patient zero',
  'setup.preset': 'Strain',
  'setup.custom': 'Your own mix of strain settings.',
  'setup.fogHelp': 'Figures arrive late and under-counted, and stop when a government falls. The truth is revealed at the end. The outbreak itself is the same, so scenario codes don\'t change.',
  'setup.loaded': 'Scenario loaded: {where}, {preset} strain, seed {seed}.',
  'ost.lockdown': 'Martial law',
  'board.hit': '{txt} lost',
  'board.hold': '{txt} left',
  'board.aria.hit': '{rank}. {name}: {txt} of humans lost',
  'board.aria.hold': '{rank}. {name}: {txt} of humans left',
  'board.aria.holdFog': '{rank}. {name}: {txt} of humans left, as reported',
  'tbl.people': 'Humans left %',
  'tbl.active': 'Zombies',
  'tbl.people.fog': 'Humans left % (reported)',
  'tbl.active.fog': 'Reported zombies',
  'board.title': 'Leaderboard',
  // Package 14 (plan 2.1): the run label (long and phone), the World response's note in Ready, the month's hint, the guide
  'run.label': '{sim}',
  'run.labelShort': '{sim}',
  'run.labelReady': '{sim} · press Play',
  'run.labelReadyShort': '{sim} · press Play',
  'setup.srcThis': 'This run\'s starting settings.',
  'resp.note0': 'Day 0: changes here are starting settings. Replay and the scenario code keep them.',
  'resp.order0': 'Day-0 order: Replay keeps it; the scenario code does not.',
  'resp.orders0': 'Day-0 orders: Replay keeps them; the scenario code does not.',
  'resp.jump': 'See the result',
  'setup.monthHint': 'Sets the season the outbreak starts in.',
  'guide.five': 'There are five simulations: this fictional zombie virus and four illustrative diseases ({list}). Choose one in New outbreak.',
  // Package 14 (plan 2.2.1, plan 2.2.5): the ghost's note when five pairs disagree, the paired futures' running state and
  // templates, "Was it luck?" in the end card's categories (DM-2: v and s, worst to best), RS-13's note, ZM-7's definitions
  'ghost.note': ' (one future; see the result for five)',
  'pf.wait': '{what}: checking against luck ({k} of 5 futures)…',
  'pf.clear': '{what}: in 5 of 5 futures from day {from}, {dir} by day {day}: {range} (median {med}).{out}',
  'pf.up': 'more humans were left',
  'pf.down': 'fewer humans were left',
  'pf.unclear': '{what}: not clear from 5 futures. Run with and without it on the same luck from day {from}, it changed humans left by day {day} by {range} ({counts}).{out} Its effect was not the same in every future: it may be small, or depend on luck.',
  'pf.later': ' The world still fell{all}, {n} {when}.',
  // (stage 5: SK1-3, every pair within a point; SK1-4, a ghost figure from another day than the sentence's; rcU2-2, a count of 1)
  'pf.none': '{what}: no difference seen in 5 futures. Run with and without it on the same luck from day {from}, humans left by day {day} stayed within a point in all 5.{out}',
  'ghost.byDay': ' by day {day}',
  'odds.one0': 'fell',
  'odds.one1': 'reached the long night',
  'odds.one2': 'ended with the dead gone',
  'odds.one3': 'was contained',
  'odds.phone': ' {n} futures on this device, to keep it fast.',
  'odds.text': 'In {total} futures: {list}. Median humans left {m}.',
  'odds.def': 'Fell: fewer than {x} of humans are left, or half the countries on the map have fallen. Long night: neither by day 730. Contained: the last infection is gone and almost everyone survived; if not, the dead are gone.',
  'odds.v0': 'fell',
  'odds.v1': 'reached the long night',
  'odds.v2': 'ended with the dead gone',
  'odds.v3': 'were contained',
  'odds.s0': 'Fell',
  'odds.s1': 'Long night',
  'odds.s2': 'The dead are gone',
  'odds.s3': 'Contained',
  // Package 14 (plan 2.2.3): the reveal's summary (FW-2), the true series' labels and their caption at the end of a fog run
  // (FW-4). (FW-3's note under the map: zombie mode's is the markup's, disease mode's PATHOGEN's fog.note.)
  'rv.sum': 'Reports showed {a} cases; in truth {b}.',
  // (stage 5: C3-1, one reporting country; RA-G2R1-3, the two lists' names; rcU3-8, the note under fog; rcU2-5, the metric's button under fog)
  'rv.lateOne': '{country} first reported {late} after its first true case.',
  'rv.whichNever': 'Show which countries never reported',
  'rv.whichFrozen': 'Show which countries stopped reporting',
  'resp.noteFog': 'Changes apply immediately. Their effect shows at the end, when the truth comes out.',
  'map.metric.fog': 'Show humans left',
  'tl.true0': 'Humans (true)',
  'tl.true3': 'Dead (true)',
  'tl.trueCap': 'The truth, revealed: reported lines against the true outbreak'
};

const PATHOGEN_SHARED = {
  'headline.none': 'No outbreak reported yet',
  'tile.people': 'Infected so far',
  'tile.people.fog': 'Cases (reported)',
  'tile.people.share': '{pct} of the world',
  'tile.active': 'Infected now',
  // R-T round 3: each report re-estimates the people infected now at its day's rate of counting (src/official.js, frozen),
  // while the reported cases add up each report's new cases at the rate of its own day, so the reported active cases can
  // exceed the reported cases: the figure is named as the estimate it is (and its title says why), never clamped
  'tile.active.fog': 'Active cases (reported estimate)',
  'tile.third': 'Deaths',
  'tile.third.fog': 'Deaths (reported)',
  // (final review: shorter than "Show share ever infected", which widened the view tools at 1440 px and wider until the
  // "Find country" label overlapped the Oceania chip; the legend still names the share)
  'map.metric': 'Show ever infected',
  'map.metric.on': 'Show stages',
  'map.metric.said': 'Showing the share ever infected.',
  'map.metric.saidOff': 'Showing the stages.',
  'map.metric.saidFog': 'Showing reported cases, as a share of people.',
  'legend.st4': 'Widespread',
  'legend.st1.title': 'Under 1 in a million people infected now',
  'legend.metric.title': 'Share of the population ever infected',
  'legend.metric.fogTitle': 'Share of the population reported as cases',
  'legend.metric.fogHead': 'Reported cases, share of people',
  // (R-T round 3, SHOULD: an outbreak no government noticed ends too; nobody is said to declare it)
  'legend.cleared.title': 'Outbreak over after it arrived',
  'legend.flight.title': 'Arc: infected travellers in the air',
  'legend.sea.title': 'Dashed curve: infected people crossing by ferry or boat',
  'legend.regions': 'Regions: untouched, infected',
  // (R-T step 9, round 4, SHOULD: "susceptible" reads as able to catch it, where only part of the population can; the band
  // holds everyone not infected, at risk or not)
  'tl.band.0': 'Not infected',
  'tl.band.1': 'Incubating',
  'tl.band.2': 'Ill',
  'tl.band.3': 'Died',
  'tl.log.0': 'Ill',
  'tl.log.1': 'Incubating',
  'tl.axis': 'Right scale: people, ×1,000 per step',
  'tl.off.1': 'Active cases (reported estimate)',
  'tl.valuetext': 'Day {day}: {a} infected so far, {b} infected now',
  'tl.valuetext.fog': 'Day {day}: {a} cases reported, {b} active cases (reported estimate)',
  'ghost.label': 'This replay without {what}: {pct} infected',
  'ghost.kept': 'This replay {kept}: {pct} infected',
  'ghost.sentence': '{what}, in this one replay: {pct} of people ever infected by day {day}, against {was} {kept} ({diff}; deaths and peaks not compared).{out} One replay can differ by luck alone.',
  'resp.note': 'Changes apply immediately. The course without the change stays as a dashed line on the timeline.',
  'resp.policy.0': 'Lax: no government closes anything on news alone. Borders are sealed only under a stay-at-home order.',
  'resp.cordon.1': 'Hot zones: only where a stay-at-home order is in force.',
  'feed.lockdown': '{n} countries order people to stay at home',
  'feed.cleared': '{n} countries declare their outbreaks over',
  // R-T step 9, round 3 (SHOULD): the model's late announcements in neutral words, never an accusation of a named state.
  'feed.coverup': 'Reports of an unusual illness in {n} countries; no outbreak announced',
  // (R-T step 9, round 4, SHOULD: an announcement, never an admission)
  'feed.detectedLeak': 'Hospital reports force {n} governments to announce their outbreaks',
  'fog.milestone': 'Reported active cases pass {label}',
  'co.outbreak': 'First infections: {country}',
  'co.leak': '{country}: hospital reports leak',
  'co.lockdown': 'Stay at home in {country}',
  'co.cleared': '{country}: outbreak over',
  'co.coverup': '{country} has not announced its outbreak',
  'tip.people': 'Infections acquired here',
  'tip.active': 'Infected now',
  'tip.active.fog': 'Active cases (reported estimate)',
  'tip.dead.fog': 'Reported deaths',
  'tip.origin': 'The first infections were here',
  'first.origin': '{day}, first infections',
  'route.origin': 'First infections',
  'cp.people': 'Infections acquired here',
  'cp.people.fog': 'Cases (reported)',
  'cp.active': 'Ill now',
  'cp.active.fog': 'Active cases (reported estimate)',
  'cp.exposed': 'Incubating',
  'cp.dead': 'Deaths',
  'cp.dead.fog': 'Deaths (reported)',
  'cp.fifth': 'Recovered',
  'cp.route': 'Route from the first infections',
  'cp.why': 'Why it grows or shrinks',
  'cp.origin': 'First infections{where} · Day {day}',
  'cp.origin.fog': 'The first infections were here. No reported cases yet.',
  'cp.origin.leak': 'hospital reports leaked',
  'cp.origin.forced': 'forced by the stay-at-home order',
  'cp.chip.lockdown': 'Stay at home',
  'cp.basis': 'Stay-at-home order declared on day {day}, ordered on its own count of {n} active case{s} as of day {asOf} (report of day {pub}).',
  'cp.basis.fog': 'The stay-at-home order was made on the government\'s own count.',
  'why.leak': ' It announced the outbreak on day {day}, after hospital reports leaked.',
  // (R-T step 9, round 3: no count beside a plural noun, which read "1 deaths")
  'why.fog': 'Official figures as of day {day}: cases {cases}, deaths {dead}. {every}',
  'ec.title.contained': 'Contained. Day {day}.',
  'ec.title.big': 'The epidemic is over. Day {day}.',
  'ec.title.night': 'Still spreading. Day {day}.',
  'ec.sub.contained': '{n} countries reached, {deaths} deaths.',
  'ec.sub.big': 'The last infection ended on day {day}, after {deaths} deaths.',
  'ec.sub.night': '{active} people are infected now; {humans} were never infected.',
  'ec.peak': 'Peak ill',
  'ec.lost': 'Infected in all',
  'ec.countries': 'Countries reached',
  'ec.fastest': 'Hardest hit',
  'rv.dead': 'Deaths',
  // R-T step 9, round 3: a country's reported cases include imported ones, while its infections in truth are those acquired
  // there (official.js's V = pop0 − S − R), so a country with one imported case read "1 cases reported, 0 infections in
  // truth"; each figure is named for what it counts, with no count beside a plural noun. The late announcement is worded
  // as the delay it was, never as a cover-up that "hid" infections.
  // (package 14, FW-12 and DM-14: the zombie rows' compact form; the definition is stated once, rv.def)
  'rv.gap': '{country}: {a} reported, {b} in truth ({ratio})',
  'rv.firstOnly': '{country}: only its first case reported, {b} in truth',
  'rv.coverup.one': '{country} announced its outbreak {n} day after detecting it; infections acquired there by then: {b}',
  'rv.coverup.other': '{country} announced its outbreak {n} days after detecting it; infections acquired there by then: {b}',
  'odds.run': 'Run {n} replays',
  'odds.blurb': 'Replay from day 0 {nw} times with different luck, making your changes and orders on the same days.',
  'odds.unit': 'replays',
  'odds.unitOf': 'of {total} replays {verb}',
  'odds.running': 'Running replay {k} of {n}…',
  'live.start': '{kind}: {preset}, first infections in {where}. ',
  'setup.pz': 'First infections in',
  'setup.preset': 'Disease',
  'setup.custom': 'Your own mix of disease settings.',
  // (R-T step 9, round 3: the reporting model is the same for every disease; src/official.js is unchanged)
  'setup.fogHelp': 'Figures arrive late and under-counted, by the same rules for every disease, published by each government once a week. The truth is revealed at the end. The outbreak itself is the same, so scenario codes don\'t change.',
  'setup.loaded': 'Scenario loaded: {where}, {preset}, seed {seed}.',
  'ost.lockdown': 'Stay at home',
  'board.hit': '{txt} infected',
  'board.hold': '{txt} uninfected',
  'board.aria.hit': '{rank}. {name}: {txt} of people infected',
  'board.aria.hold': '{rank}. {name}: {txt} of people never infected',
  'board.aria.holdFog': '{rank}. {name}: {txt} of people not reported as cases',
  // (R-T round 4: the column counts infections acquired in the country, as the panel's "Infections acquired here", while
  // "Infected now" beside it counts imported cases too; its title says so)
  'tbl.people': 'Acquired here %',
  'tbl.active': 'Infected now',
  'tbl.people.fog': 'Cases % (reported)',
  'tbl.active.fog': 'Active cases (reported estimate)',
  // R-T step 9: no "Leaderboard" over rankings of the infected; one heading for both tabs (Hardest hit, Holding out).
  'board.title': 'Countries compared',
  'run.label': '{sim} · illustrative scenario',
  'run.labelShort': '{sim} · illustrative',
  'run.labelReady': '{sim} · illustrative scenario · press Play',
  'run.labelReadyShort': '{sim} · illustrative',
  'setup.srcThis': 'This run\'s starting settings.',
  'resp.note0': 'Day 0: changes here are starting settings. Replay and the scenario code keep them.',
  'resp.order0': 'Day-0 order: Replay keeps it; the scenario code does not.',
  'resp.orders0': 'Day-0 orders: Replay keeps them; the scenario code does not.',
  'resp.jump': 'See the result',
  'setup.monthHint': 'Sets the calendar only; diseases in this tool have no seasons.',
  'guide.five': 'Disease mode holds four of the tool\'s five simulations ({list}); the fifth is the fictional virus of the demo.',
  // Package 14 (plan 2.2.1, plan 2.2.5): the ghost's note when five pairs disagree, the paired futures' running state and
  // templates, "Was it luck?" in the end card's categories (DM-2: v and s, worst to best), RS-13's note, ZM-7's definitions
  'ghost.note': ' (one replay; see the result for five)',
  'pf.wait': '{what}: checking against luck ({k} of 5 replays)…',
  'pf.clear': '{what}: in 5 of 5 replays from day {from}, {dir} by day {day}: {range} (median {med}; deaths and peaks not compared).{out}',
  'pf.up': 'the share ever infected was higher',
  'pf.down': 'the share ever infected was lower',
  'pf.unclear': '{what}: not clear from 5 replays. Run with and without it on the same luck from day {from}, it changed the share ever infected by day {day} by {range} ({counts}; deaths and peaks not compared).{out} Its effect was not the same in every replay: it may be small, or depend on luck.',
  'pf.later': ' The run still stopped{all}, {n} {when}.',
  'pf.none': '{what}: no difference seen in 5 replays. Run with and without it on the same luck from day {from}, the share ever infected by day {day} stayed within a point in all 5 (deaths and peaks not compared).{out}',
  'ghost.byDay': ' by day {day}',
  'odds.one0': 'was stopped early by the model',
  'odds.one1': 'was still spreading at day 730',
  'odds.one2': 'ended with the epidemic over',
  'odds.one3': 'was contained',
  'odds.phone': ' {n} replays on this device, to keep it fast.',
  'odds.text': 'In {total} replays: {list}. Median share ever infected {m}.',
  'odds.def': 'Contained: the last infection ended with at most {x} of the world ever infected. Epidemic over: it ended after more. Still spreading: runs stop at day 730.',
  'odds.v0': 'were stopped early by the model',
  'odds.v1': 'were still spreading at day 730',
  'odds.v2': 'ended with the epidemic over',
  'odds.v3': 'were contained',
  'odds.s0': 'Run stopped',
  'odds.s1': 'Still spreading',
  'odds.s2': 'Epidemic over',
  'odds.s3': 'Contained',
  'rv.sum': 'Reports showed {a} cases; in truth {b} infections.',
  'rv.lateOne': '{country} first reported {late} after its first true case.',
  'rv.whichNever': 'Show which countries never reported',
  'rv.whichFrozen': 'Show which countries stopped reporting',
  'resp.noteFog': 'Changes apply immediately. Their effect shows at the end, when the truth comes out.',
  'map.metric.fog': 'Show reported share',
  'tl.true0': 'Not infected (true)',
  'tl.true3': 'Died (true)',
  'tl.trueCap': 'The truth, revealed: reported lines against the true outbreak'
};

// Strings only pathogen mode shows (no zombie surface carries them).
const PATHOGEN_ONLY = {
  'stamp': STAMP,
  // (package 14: zombie mode's masthead line names the five simulations, so the count is disease mode's only)
  'mast.standfirst': 'An illustrative disease scenario, simulated across {n} countries.',
  // (final review, SHOULD: true for a custom disease too, beside its own caveat)
  'mode.help': 'The presets\' disease settings come from published estimates; changed settings make a custom disease. Every run is an illustrative scenario for training and exercises.',
  'setup.advanced': 'More disease settings',
  'setup.sources': 'Sources: {list}.',
  // R-T step 9: the stage before symptoms carries θ of all spread (the "Spread before symptoms" setting), at weight ε; the
  // line names that share and never calls the stage infectious on its own. hs is a share admitted (the SARS-like and
  // mpox-like sources count admissions, not severity); Dh = onset to death less D is the model's mean stay for every
  // admitted case, survivors too (no source reports a stay), so the line gives it as the model's rule (R-T's MF1).
  // R-T step 9, round 3 (SHOULD): admitted patients are not infectious in the model (plan §3.3), so it has no spread inside
  // hospitals; the line says so.
  'setup.derived': 'Derived:\nInfected, can\'t pass it on yet: {L}\nCan pass it on before symptoms: {P} (carrying {theta} of all spread)\nIll in the community: {D}\nHospital: {hs} of those with symptoms are admitted to hospital, and the model keeps every admitted case there for {Dh} on average, survivors too (the time from symptom onset to death, less the days ill in the community); admitted patients pass nothing on in this model (no spread inside hospitals)\nDeaths per person with symptoms (case fatality): {cfr} (Pandemic Severity Index category {psi})',
  // (package 14, DM-4: outside #pg-derived, shown only when the two figures differ)
  'setup.cfrNote': 'Case fatality is higher than deaths per infection, because that figure also counts people who never show symptoms.',
  'setup.orders.psi': 'Pre-selected: {level}, for a case fatality ratio of {cfr} (Pandemic Severity Index category {psi}, CDC 2007, superseded in 2017). The index rates severity only, not how or when a disease spreads; this tool\'s mapping from it to orders is a design choice. You can change it.',
  // R-T step 9, round 3 (M5): governments still close flights and borders by the travel policy's rules, the same for every
  // disease (the engine decides closures; no wording changes them), so the close-contact note says so.
  'setup.orders.contact': 'Pre-selected: Never. This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it. You can change it. Governments here still close flights and borders by the World response\'s travel policy, by the same rules for every disease; travel closures are not a recommended measure for a disease spread by close contact.',
  // (the same line in an exercise brief that discloses a close-contact disease, and the travel policy's help)
  'travel.contact': 'Governments in this simulation still close flights and borders by the same rules for every disease; travel closures are not a recommended measure for a disease spread by close contact.',
  'resp.travel.same': 'Governments close flights and borders by the same rules for every disease, whatever its route of spread.',
  // R-T step 9, round 3 (M4): a run's totals are the model's, not the outbreak a preset is modelled on: one sentence in the
  // setup and on the end card, for every disease (it states no figure, country or date of any outbreak).
  'caveat.totals': 'Its totals come from this model\'s simplifications (well-mixed populations, no limit on hospital beds, the same government rules for every disease), not from the outbreak it is modelled on.',
  'caveat.totalsCustom': 'Its totals come from this model\'s simplifications (well-mixed populations, no limit on hospital beds, the same government rules for every disease), not from any real outbreak.',
  // (S9: the engine's help for the setting, "become severely ill and need hospital care", reads 100% for a preset whose
  // source counts every case admitted; the page words it as the model uses it, an admission share)
  'help.ihr': 'The share of all infected people who are admitted to hospital.',
  // (R-T step 9, round 4, SHOULD: the setting's label as the model uses it; the engine's "Severe or hospitalised per
  // infection" stays in src/sim.js, which is frozen)
  'label.ihr': 'Admitted to hospital per infection',
  // (R-T step 9, round 4, SHOULD: the exercise desk's stay-at-home order, for a disclosed close-contact disease, repeats
  // the setup's note)
  'lock.contact': 'This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it.',
  'setup.orders.changed': 'Your choice. Pre-selected for this disease: {level}.',
  'check.missing': 'Every disease setting is needed.',
  'check.range': '{label} is outside the range this tool offers.',
  'check.gen': 'The generation interval must be longer than the incubation period, by enough to leave at least two hours of illness.',
  'check.ifr': 'Deaths per infection cannot exceed Admitted to hospital per infection: every death comes from that group.',
  'check.ihr': 'Admitted to hospital per infection cannot exceed the share of infections with symptoms.',
  'check.death': 'Symptom onset to death must be at least a day longer than the ill stage it implies.',
  'check.off': 'This disease cannot be run: {why}',
  'orders.help.0': 'Never: no government orders people to stay at home, and orders in force are lifted.',
  'orders.help.1': 'Late: a government orders people to stay at home once its own count of active cases passes 1 in {inv} people.',
  // (final review, SHOULD: each level's help reads whole when shown alone, as for the preset's pre-selection)
  'orders.help.2': 'On the count: a government orders people to stay at home once its own count of active cases passes 1 in {inv} people.',
  'orders.help.3': 'Early: a government orders people to stay at home once its own count of active cases passes 1 in {inv} people.',
  'orders.lift': 'An order lifts after {days} days in a row below a quarter of that line.',
  // (package 14, DM-5: the panel's tick labels with their thresholds, and the fold over the four meanings)
  'orders.tick': '1 in {inv}',
  'orders.means': 'What each level means',
  // The headline with no news once a government has announced (before that, headline.none claims no detection): the
  // exercise desk's own words (ZExercise's headline.none).
  'headline.quiet': 'No new official reports',
  // The Holding out tab's value in fog: the reported figures say who was not reported as a case, never who is uninfected.
  'board.hold.fog': '{txt} not reported as cases',
  'tile.third.sub': '{hit} of {total} countries reached',
  'tile.third.subFog': '{hit} of {total} countries have reported cases',
  'tile.third.subFogOne': '{hit} of {total} countries has reported cases',
  // (package 14, DM-3: the marks on the map, their key and the count in a tile's sub-line; in fog an announced order only)
  'legend.orders': 'Stay-at-home order in force',
  'legend.orders.title': 'Hatched: a stay-at-home order is in force in this country',
  'legend.orders.titleFog': 'Hatched: the government has announced a stay-at-home order',
  'tile.orders.one': '1 country under orders',
  'tile.orders.other': '{n} countries under orders',
  // (package 14, DM-12: a small share per million, as the board's row says it)
  'board.aria.hitPm': '{rank}. {name}: {txt} people infected',
  // R-T step 9, round 3 (M3): the model's hospital figure counts everyone admitted, kept for the whole stay, with no limit
  // on beds: "needing hospital care", and "(no limit on beds)" wherever a figure or a peak is shown. The fog title states
  // this tool's choice, not a claim about governments (SHOULD).
  'tile.title': '{deaths} deaths so far. {hit} of {total} countries reached. {hosp} people need hospital care (no limit on beds).',
  'tile.titleFog': 'Deaths as governments report them. This tool\'s official figures carry no hospital numbers.',
  // (R-T round 3: the title of the reported active cases, on the tile and the panel's row, in fog)
  'active.fogTitle': 'Each report re-estimates the people infected now at the government\'s current rate of counting, while reported cases add up each report\'s new cases at the rate of its day; as counting improves, the estimate can exceed the reported cases.',
  // R-T round 3: "Infections acquired here" leaves imported cases out, while the panel's other figures count everyone in
  // the country (an imported case is ill, recovers or dies there), so a country read 34 recovered from 29 infections
  'cp.imported': 'Ill now, incubating, deaths and recovered count everyone here, imported cases included; infections acquired here do not.',
  'tip.imported': 'Infected now counts imported cases; infections acquired here do not.',
  // R-T round 3: the engine's land arrival says the country "reports cases across the {X} border" on the day an infection
  // crosses unseen (src/sim.js, frozen and shared with zombie mode); in disease mode it is worded as the other arrivals
  'ev.landArrival': 'Infection crosses into {country} over land from {from}',
  // R-T round 3, SHOULDs: the share map's legend head in the truth view (fog's has one), and, for a disease only part of
  // the population can catch, why no country reaches the strongest shade (package 14, DM-8's bins)
  'legend.metric.head': 'Share ever infected',
  'legend.metric.atRisk': 'Only {pct} of people can catch this disease, so no country reaches the strongest shade.',
  // R-T round 4: the table's share column in the truth view (its head's title)
  'tbl.people.title': 'Infections acquired here, as a share of the people; imported cases are not counted, while Infected now counts them.',
  // R-T round 4, SHOULD: in fog a region's first day is the true one, shown once a report covers the region: dated back,
  // never a day officials knew of it (the Regions list's chip and the region dot's tooltip)
  'rg.reachedFog': 'First case (dated back)',
  'rg.reachedFogTip': 'first case dated back to day {day}',
  // R-T round 5: the engine keeps 1 − (0.7 + 0.29 × government effectiveness) of a grounded country's flights, while its
  // dispatch (src/sim.js, frozen; zombie mode's words) says it "grounds all flights": in disease mode a grounding says that
  // most flights stop and some still fly (the dispatch, the feed's group, the map's key, the tooltip, the panel's chip, the
  // travel policy's help; the guide's Travel rule reads its numbers off the guide's own airKeep range)
  'ev.airClosed': '{country} grounds most flights',
  'feed.airClosed': '{n} countries ground most flights',
  'legend.air': 'Most flights grounded',
  'legend.air.title': 'Slashed ring: most flights grounded; a few still fly',
  'tip.air.closed': 'Mostly grounded',
  'cp.chip.air': 'Most flights grounded',
  // R-T round 6: the panel's order control says what a grounding does in disease mode (the zombie title is unchanged)
  'cp.air.order': 'Order this country to ground most flights',
  'resp.travel.air': 'Grounding cuts a country\'s flights by 70–99%, more for a more effective government; the rest still fly, so infected travellers can still leave and arrive.',
  // R-T round 5, SHOULDs: in fog a return of infection is news on its true day (the engine marks a country that had detected
  // the disease as detecting its return at once) while its reports show it weeks later; a peak on the run's last day is the
  // highest so far, still rising (the end card)
  'ev.reinfectedFog': '{country}: infection returns; its official figures may show it only later',
  'feed.reinfectedFog': 'Infection returns to {n} countries; their official figures may show it only later',
  'ec.atDayRising': '{n} on day {day}: the highest so far, still rising at the end',
  'ec.atDayBedsRising': '{n} on day {day}: the highest so far, still rising at the end (no limit on beds)',
  'legend.regions.title': 'Dots in the largest countries, shown when you zoom in or select the country: a plain dot is untouched, a red ring infected.',
  'tl.band.recovered': 'Recovered',
  'tl.log.hospital': 'Needing hospital care',
  'tip.ill': 'Ill now',
  'tip.region.ill': 'Ill now',
  'cp.hospital': 'Needing hospital care',
  'cp.chip.lifted': 'Order lifted',
  // ("Admitted" beside the hospital figures would read as a hospital admission: the government's announcement)
  // (R-T step 9, round 4, SHOULD: "announced", as the feed and the report word it, never "admitted")
  'cp.chip.admitted': 'Outbreak announced',
  // R-T step 9, round 4 (SHOULD): a government that has detected its outbreak and not yet announced it, in neutral words
  // (the panel's and the tooltip's chip, the map legend, the tooltip's note and the leak dispatch), never "Denying"
  'cp.chip.notAnnounced': 'Not announced',
  'legend.denying': 'Not announced',
  'legend.denying.title': 'Dash-dot outline: the government has detected its outbreak but not announced it. It may still have sealed its borders or grounded flights because of other countries\' news; the dash-dot then replaces the sealed-border dashes (the tooltip says which)',
  'tip.denying': 'Detected on day {day}; not announced yet',
  'ev.leak': 'Reports from hospitals in {country} spread online; the government announces its outbreak',
  // (R-T step 9, round 3: an episode that ended, then returned, in disease words, not "Burned out")
  'cp.chip.over': 'Outbreak over',
  'feed.lifted': '{n} countries lift their stay-at-home orders',
  'co.lifted': '{country} lifts its order',
  'rg.meta': '{n} ill',
  'rg.sum': '{total} regions: {hit} reached',
  'rg.sumFog': '{total} regions: {hit} reached, as of day {day}',
  'rg.aria': '{name}: {phase}, {n} ill now',
  'why.head.clean': 'If it arrives',
  'why.head.cleared': 'Why it is over',
  'why.head.down': 'Why it is shrinking',
  'why.head.knife': 'Why it hangs in the balance',
  'why.head.up': 'Why it is growing',
  // (R-T round 2: a reached country with nobody infected on the view day, not yet declared clear; no "Still spreading")
  'why.head.none': 'If it returns',
  'why.rt': 'Each infectious person here infects {rt} others (Rt).',
  'why.rt.clean': 'No cases yet. If it arrived today, each infectious person would infect {rt} others (Rt).',
  'why.rt.cleared': 'The outbreak is over. If it came back today, each infectious person would infect {rt} others (Rt).',
  // (R-T round 3, SHOULD: a government that never detected its outbreak declares nothing; the clearing rule ends it)
  'why.rt.none': 'Nobody here is infected now; the outbreak ends after {n} days with no infection. If infection returned, each infectious person would infect {rt} others (Rt).',
  // R-T round 3: on a day scrubbed back to, the rates are still the live day's (explainP, the latest step), so the box
  // names that day and gives no verdict ("Why it is shrinking … Fewer people are left to catch it" over a day when the
  // country was growing); the view day's words (untouched, over, nobody infected) say which day the rates are from
  'why.head.rates': 'Rates on day {day}',
  'why.rt.on': 'On day {day}, each infectious person here infects {rt} others (Rt).',
  'why.rt.cleanOn': 'No cases yet. If it arrived on day {day}, each infectious person would infect {rt} others (Rt).',
  'why.rt.clearedOn': 'The outbreak is over. If it came back on day {day}, each infectious person would infect {rt} others (Rt).',
  'why.rt.noneOn': 'Nobody here is infected on day {vday}; the outbreak ends after {n} days with no infection. If infection returned on day {day}, each infectious person would infect {rt} others (Rt).',
  'why.down': 'The measures are working.',
  'why.downDepleted': 'Fewer people are left to catch it.',
  // (R-T step 9, round 3: a disease that only part of the population can catch)
  'why.downDepletedRisk': 'Fewer people in the at-risk group are left to catch it.',
  'why.knife': 'Balanced on a knife edge.',
  'why.up': 'Still spreading.',
  'why.orders': 'The stay-at-home order and guidance cut contacts by {pc}%',
  'why.guidance': 'Guidance cuts contacts by {pc}%',
  'why.fear': 'Fear cuts contacts by {pc}%',
  'why.cordon': 'Cordons cut contacts by {pc}%',
  'why.isolation': ' Isolation stops {a}% of the spread from people with symptoms, and tracing {b}% of the spread before symptoms.',
  'why.denying': ' The government detected it on day {day} and has not announced it.',
  // R-T step 9, round 3 (SHOULD): the engine's "confirms its first cases after N days of denial" and its cover-up dispatch,
  // in neutral words in disease mode (the lesson is the late announcement, not an accusation of a named state); the end
  // card's countries that never reported, with those that had detected it.
  'ev.detectedLate.one': '{country} announces its first cases, {n} day after detecting them',
  'ev.detectedLate.other': '{country} announces its first cases, {n} days after detecting them',
  'ev.coverup': 'Reports of an unusual illness in {country}; no outbreak announced',
  'co.detectedLate': '{country} announces its outbreak late',
  'rv.never.one': '{n} country was reached but never reported a case',
  'rv.never.other': '{n} countries were reached but never reported a case',
  'rv.neverKnew': ' ({k} of them had detected it but not announced it)',
  'rv.overImported': 'more reported than acquired there',
  'fear.title': 'How frightened people are of the disease (0 to 1), from the new cases of the last few weeks. Fear keeps people apart.',
  'ec.sub.never': 'The outbreak never left {country}.',
  // (final review, SHOULD: the engine's world-falls rule, unguarded in disease mode, can end an extreme custom disease's run
  // early; the engine's outcome text then says "Still spreading", and the end card says why the run stopped)
  'ec.title.fell': 'Run stopped. Day {day}.',
  'ec.sub.fell': 'The model stops a run once the ill and the dead pass 90% of the world\'s people: {active} people are infected now; {humans} were never infected.',
  // (final review, SHOULD: a grounding cuts most flights, never all, so the ghost run's label does not say "flight ban")
  'ghost.air': 'grounding of most flights',
  // (stage 5, SK1-5: the level the ghost kept, so a line that kept its orders never reads as the run with none)
  'ghost.keptOrders': 'with stay-at-home orders kept at {level}',
  // (stage 5, FW-4: the recovered band among the true series at the end of a fog run)
  'tl.trueRec': 'Recovered (true)',
  'rv.cases.truth': 'infections in truth',
  'ec.deaths': 'Deaths',
  // R-T step 9, round 4: the label stays short enough for its column (white-space: nowrap); the rule goes in the value
  // ("Peak needing hospital care (no limit on beds)" took the whole card and squeezed every figure to 0 px)
  'ec.hospital': 'Peak needing hospital care',
  'ec.atDayBeds': '{n} on day {day} (no limit on beds)',
  'ec.atDay': '{n} on day {day}',
  'ec.share': '{n} ({pct})',
  'ec.reached': '{n} of {total}',
  'ec.hardest': '{country}: {x} deaths per 100,000',
  'ec.none': 'None',
  // Package 14: DM-6's two-year line under a card still spreading at day 730, and DM-7's rate that rounds to 0
  'ec.limit': 'Runs stop after two years (day 730); the disease was still spreading then.',
  'ec.hardestLow': '{country}: <1 death per 100,000',
  // Package 14 (FW-12, DM-14): the reveal's definition of its gaps, stated once above them; FW-3's note under the map when
  // fog is switched on (zombie mode's is the markup's, with cover-ups and frozen figures)
  'rv.def': 'Reported cases include imported ones; true infections are those acquired there.',
  'fog.note': 'You now see only what governments report: weekly, late and under-counted. An outbreak stays out of the figures until its government announces it. The truth comes out at the end.',
  'map.aria.one': 'Day {day}: {n} country infected',
  'map.aria.other': 'Day {day}: {n} countries infected',
  'map.ariaFog.one': 'Day {day} (official figures): {n} country reporting cases',
  'map.ariaFog.other': 'Day {day} (official figures): {n} countries reporting cases',
  'guide.toc.g-what': 'What this is',
  'guide.toc.g-day': 'One day',
  'guide.toc.g-people': 'Eight groups',
  'guide.toc.g-rules': 'The rules',
  'guide.toc.guide-regions': 'Regions',
  'guide.toc.g-strains': 'The diseases',
  'guide.toc.g-data': 'The data',
  'guide.toc.g-real': 'What was checked',
  'guide.toc.g-unreal': 'Deliberately unrealistic'
};

// The words no pathogen string may say (the exercise's pathogen ban list less "region", which the page keeps inside
// [data-regional] as in zombie mode: U4-7), each matched case-insensitively from a word start.
const BAN = ['zombie', 'bite', 'bitten', 'undead', 'attack', 'martial law', 'patient zero', 'strain', 'humans left', 'in hiding'];

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); }
  return o;
}
const STRINGS = deepFreeze({zombie: ZOMBIE, pathogen: PATHOGEN_SHARED});
const PATHOGEN = deepFreeze(PATHOGEN_ONLY);
const hasOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const PH = /\{([A-Za-z][A-Za-z0-9]*)\}/g;

function lookup(mode, key) {
  const tbl = mode === 'pathogen' ? STRINGS.pathogen : STRINGS.zombie;
  if (hasOwn(tbl, key)) return tbl[key];
  if (mode === 'pathogen' && hasOwn(PATHOGEN, key)) return PATHOGEN[key];
  return undefined;
}
// t(mode, key, params): the template filled; with a numeric params.n, key.one (n = 1) or key.other when key has none.
function t(mode, key, params) {
  let s = lookup(mode, key);
  if (s === undefined && params && typeof params.n === 'number') s = lookup(mode, key + (params.n === 1 ? '.one' : '.other'));
  if (s === undefined) return key;
  return params ? s.replace(PH, (m, k) => (params[k] === undefined || params[k] === null ? m : String(params[k]))) : s;
}
// The {placeholders} of a template, sorted.
function placeholders(s) { const out = []; String(s).replace(PH, (m, k) => { if (out.indexOf(k) < 0) out.push(k); return m; }); return out.sort(); }

return deepFreeze({VERSION, STAMP, STRINGS, PATHOGEN, BAN, t, placeholders});
});
