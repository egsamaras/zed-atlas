/* Zed Atlas exercise mode (package 10; SPEC §3.9 and §5.10): ZExercise. UMD, no DOM, no d3, no clock, no random draws.
 *
 * A tabletop exercise played on the official figures in weekly turns (docs/package-10-plan.md §3). Everything that
 * does not need the page: the statement (USE); the keyed strings (STRINGS, t, pseudo, say); the catalogues (ROLES,
 * DECISIONS, INJECTS, REASON_CHIPS, CONFIDENCE, NEWS_LIBRARY); the record and its text (newPlan, newRecord, encode,
 * decode, canonical, fnv1a32, planHash, turnsHash); the engine adapter (adapter: the only code here that touches the
 * engine); the session driver that numbers and applies every act (begin, session, resume, requestState); exact and
 * counterfactual replay (replay, replayer, verify, SKIP_BASELINE, skipOne); rehearsal (rehearse, findScenario); the
 * official view's visibility rule (visibleEvents); briefs, the room's lines and the log (brief, actText, facNote,
 * logEntries); the after-action report (aar, aarText, aarHTML, aarChart, prompts, continuation) and comparison
 * (compare). The page (src/app.js, section 27) renders it and steps its live run through stepLive.
 *
 * The engine contract (plan §3.2; SPEC §3.7 and §3.9). The adapter, and nothing else in ZExercise, touches only these:
 *   1. Static: ZSim.createSim, ZSim.encode, ZSim.VERSION, ZSim.PARAM_META; ZOfficial.observe, ZOfficial.CONSTANTS,
 *      ZOfficial.VERSION.
 *   2. Sim calls: step, clone, setOverride, setParams, seedOutbreak.
 *   3. The gated private sequence: _denying, _announce, _writeRow (then obs.sample).
 *   4. Sim reads: _knAct, _knAsOf, _knPub, state, history, hist, dayView, day, outcome, events, world, params,
 *      overrides; _annAt only inside adapter.truth.
 *   5. Observer: sample, view, reports, world, lastDay, reveal, clone.
 * The status and flag codes the adapter compares with are its own copies of the frozen engine's and observer's
 * (OS_*, ST_*, F_DENYING below; test P10-7 checks them against ZSim.STATUS, ZSim.FLAG and ZOfficial.OSTATUS).
 *
 * Strings: every exercise string is a key of STRINGS.en (between the @strings markers below), filled by t() with named
 * {placeholders}; plural keys end in .one, .other (Intl.PluralRules; a missing category falls back to .other). No value
 * says "zombie" or "region" (U4-7); the page's own fog texts that the visibility rule mirrors belong to the adapter.
 */
(function (root, f) { const api = f(); if (typeof module === 'object' && module.exports) module.exports = api; else root.ZExercise = api; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';

const VERSION = '1';
const USE = 'Zed Atlas is for training, tabletop exercises and public communication: practising decisions made on late, incomplete and sometimes withheld official figures, and showing why acting on imperfect information matters. It is not a forecasting tool. Its virus is fictional and its settings are illustrative; it does not predict any real outbreak and must not be used to plan, predict or justify real decisions or live responses.';
const HEADER = 'ZED-EXERCISE 1';

function deepFreeze(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const k of Object.keys(o)) deepFreeze(o[k]); }
  return o;
}

// --- strings (@strings-begin)
const EN = {
  "role.health": "Health ministry",
  "role.border": "Border and aviation authority",
  "role.foreign": "Foreign affairs",
  "role.emergencies": "Health emergencies",
  "role.travel": "Travel advice",
  "role.relations": "External relations",
  "role.log": "Log",
  "role.facilitator": "Facilitator",
  "cell.country": "Country cell",
  "cell.international": "International cell",
  "cell.country.help": "Plays one government, its home country, with a health ministry, a border and aviation authority and foreign affairs.",
  "cell.international.help": "Plays a health body with world reach. It owns the world levers: surveillance, travel posture and internal cordons.",
  "cell.country.named": "Country cell: the government of {country}",
  "phase.plan": "Planning",
  "phase.brief": "Briefing",
  "phase.decide": "Deciding",
  "phase.ready": "Ready to play",
  "phase.play": "Playing",
  "phase.reveal": "Reveal",
  "phase.review": "After-action review",
  "phase.halted": "Halted",
  "entry.heading": "Tabletop exercise",
  "entry.help": "For training and exercises, not forecasting.",
  "entry.plan": "Plan an exercise",
  "entry.open": "Open a plan or record",
  "record.title": "Open a plan or record",
  "record.paste": "Paste a plan or record",
  "record.open": "Open",
  "record.empty": "Paste a plan or record first.",
  "record.pastedPlan.one": "Plan pasted: {title}, 1 inject",
  "record.pastedPlan.other": "Plan pasted: {title}, {n} injects",
  "record.pastedRecord": "Record pasted: {title}, week {week}",
  "record.startPlan": "Start this plan",
  "record.resume": "Resume",
  "record.edit": "Edit this plan",
  "planner.title": "Plan an exercise",
  "planner.stamp": "Facilitator only: this page shows the true course of the outbreak. Prepare it before the session, away from the room.",
  "planner.step.scenario": "1. Scenario",
  "planner.step.cell": "2. Cell",
  "planner.step.teams": "3. Teams",
  "planner.step.timing": "4. Timing",
  "planner.step.injects": "5. Injects",
  "planner.step.disclose": "6. Disclosure",
  "planner.step.review": "7. Review",
  "planner.useSetup": "Use the outbreak set in New outbreak",
  "planner.code": "Or paste a scenario code",
  "planner.codeBad": "That scenario code is not valid here.",
  "planner.scenario": "{strain} strain, beginning in {country}, seed {seed}",
  "planner.exTitle": "Exercise title",
  "planner.exTitleDefault": "Tabletop exercise",
  "planner.objectives": "Exercise objectives",
  "planner.cellKind": "Cell",
  "planner.home": "Home country",
  "planner.homeHelp": "Inhabited countries only. The home may be the country where the outbreak begins.",
  "planner.teamName": "Display name for {role}",
  "planner.startRule": "Start",
  "planner.startAuto": "Automatically, before the outbreak reaches the home",
  "planner.startAutoIntl": "Automatically, at the first official report anywhere",
  "planner.lead": "Lead in days (7 to 28)",
  "planner.startChosen": "On a chosen day",
  "planner.startDay": "Start day",
  "planner.weeks": "Weeks to play (1 to 52)",
  "planner.rehearse": "Rehearse",
  "planner.rehearsing": "Rehearsing the plain run",
  "planner.find": "Find a scenario",
  "planner.findStop": "Stop",
  "planner.finding": "Trying seed {seed} ({k} of {n})",
  "planner.findResult": "Seed {seed}: the outbreak reaches the home on day {day}",
  "planner.findResultIntl": "Seed {seed}: the run lasts the planned weeks",
  "planner.findPick": "Use seed {seed}",
  "planner.findNone": "No seed among the next {n} reaches the home within the exercise.",
  "planner.injAdd": "Add an inject",
  "planner.injWeek": "Week",
  "planner.injKind": "Kind",
  "planner.injTarget": "Country",
  "planner.injText": "Text",
  "planner.injLibrary": "From the library",
  "planner.injAudience": "Audience",
  "planner.injAnnounced": "Announced",
  "planner.injSilent": "Silent",
  "planner.injTruth": "Truth flag (shown only in the after-action report)",
  "planner.injPeople": "Number of people (1 to 1,000)",
  "planner.injSource": "Arriving from (story only)",
  "planner.injField": "Airports or borders",
  "planner.injValue": "Order",
  "planner.injLever": "World lever and setting",
  "planner.injRemove": "Remove",
  "planner.injOk": "Applies in the rehearsal",
  "planner.discloseStrain": "Tell the room the strain",
  "planner.discloseOrigin": "Tell the room where it began",
  "planner.copyPlan": "Copy plan",
  "planner.start": "Start the exercise",
  "planner.summary": "{title}: {cell}, {weeks} weeks from day {day}",
  "planner.injCount.one": "1 scheduled inject",
  "planner.injCount.other": "{n} scheduled injects",
  "audience.all": "Everyone",
  "truth.true": "True",
  "truth.false": "False",
  "truth.unknown": "Unknown",
  "fact.firstReport": "First official report anywhere: day {day}",
  "fact.noReport": "No government reports a case by day {day}.",
  "fact.homeFirst": "First true infection in {country}: day {day}",
  "fact.homeDetect": "Detected by its government: day {day}",
  "fact.homeAnnounce": "Announced: day {day}",
  "fact.homeFall": "Fell: day {day}",
  "fact.homeNever": "{Country} is not reached by day {day}.",
  "fact.outcome": "The run ends on day {day}.",
  "fact.noOutcome": "The run continues past day {day}.",
  "fact.window": "The exercise runs from day {day} to day {end}.",
  "warn.endsEarly": "The run ends on day {day}, before the planned last week.",
  "warn.homeNotReached": "In this scenario the outbreak does not reach {country} within the exercise.",
  "warn.responsesOff": "Responses are off in this scenario: the ministry's own count is not available.",
  "warn.denialOff": "Denial is off in this scenario: going public and a cover-up admission are not available.",
  "warn.ownFiguresOff": "Governments' own figures are off in this scenario: the ministry's own count is not available.",
  "refuse.endsBeforeStart": "The run ends on day {day}, before the exercise would start. Choose another start or scenario.",
  "refuse.noReport": "No government reports a case in this scenario, so the automatic start cannot be used.",
  "refuse.startRange": "Choose a start day between {min} and {max}.",
  "refuse.weeks": "Choose between 1 and 52 weeks.",
  "refuse.lead": "Choose a lead between 7 and 28 days.",
  "refuse.home": "Choose an inhabited home country.",
  "refuse.title": "Give the exercise a title of at most 120 characters.",
  "refuse.text": "Shorten the text: at most {n} characters.",
  "refuse.scenario": "This scenario cannot be used here.",
  "refuse.inject": "This inject is incomplete or does not fit this cell.",
  "refuse.injectLimit": "An exercise holds at most 600 entries.",
  "refuse.country": "Choose an inhabited country.",
  "refuse.full": "This exercise's record is full: it holds at most 600 entries and 512 KB. Shorter notes and reasons leave more room.",
  "unsupported.denial": "Not available: denial is off in this scenario.",
  "unsupported.own": "Not available: the ministry's own count is off in this scenario.",
  "unsupported.cell": "Not available for this cell.",
  "unsupported.military": "Military response stays with the facilitator.",
  "brief.title": "Briefing",
  "card.exercise": "The exercise",
  "card.cell": "Your cell and roles",
  "card.turn": "How a turn works",
  "card.rules": "Objectives and rules",
  "card.see": "What you will see",
  "card.seeText": "Official figures only: late, incomplete, and missing where governments are silent. News. Your own ministry's count, if you play a government.",
  "card.country": "You are the government of {country}.",
  "card.intl": "You are an international health body with world reach.",
  "card.strain": "The strain: {strain}. {blurb}",
  "card.origin": "The outbreak began in {country}.",
  "card.unknown": "Where the outbreak began, and what it is, are not yet known.",
  "card.turnText": "Each week: read the official figures and the news, discuss, decide with a reason, then commit. Decisions act from the next day.",
  "card.objectives": "Objectives",
  "card.noObjectives": "No objectives were set.",
  "card.blank": "Facilitator: blank the projector before any facilitator view.",
  "card.browser": "Facilitator: use one browser for every cell, so records can be resumed and verified.",
  "card.begin": "Begin week 1",
  "footer.countries": "Countries are real; their simulated behaviour is not a judgement of any real government or its people.",
  "footer.versions": "Zed Atlas exercise mode {versions}",
  "desk.week": "Week {week} of {weeks} · day {day}",
  "desk.saved": "Saved on this device",
  "desk.storageBlocked": "This browser blocks saving: copy the record at the end of each week.",
  "desk.thisWeek": "This week",
  "desk.decide": "Decide",
  "desk.staged": "Staged this week",
  "desk.noStaged": "Nothing staged yet.",
  "desk.reason": "Reason",
  "desk.chips": "Reasons",
  "desk.conf": "Confidence (optional)",
  "desk.text": "Describe the decision",
  "desk.target": "Country",
  "desk.value": "Setting",
  "desk.stage": "Stage",
  "desk.edit": "Edit",
  "desk.remove": "Remove",
  "desk.recordedOnly": "Recorded only",
  "desk.request": "Request",
  "desk.yourOrder": "Your order",
  "desk.standing": "Your government's standing rules",
  "desk.commit": "Commit decisions for week {week}",
  "desk.commitMissing.one": "Commit without a reason for 1 decision",
  "desk.commitMissing.other": "Commit without reasons for {n} decisions",
  "desk.commitEmpty": "Stage at least one decision, or No change this week.",
  "desk.committed": "Committed",
  "desk.play.one": "Play 1 week",
  "desk.play.other": "Play {n} weeks",
  "desk.skip": "Go to the desk",
  "desk.reopen": "Reopen week {week}",
  "desk.reopenBlocked": "An inject followed the commit: decisions stand",
  "desk.lost": "Your government has lost control: orders cannot be carried out.",
  "desk.self": "Choose another country than your own.",
  "desk.badValue": "Choose a setting.",
  "desk.notStaged": "This decision does not belong to this role.",
  "desk.notNow": "Decisions are staged only before the commit.",
  "desk.notApplied": "Not applied: {why}",
  "desk.notPublic": "Not public",
  "log.heading": "Decision log",
  "log.empty": "No decisions yet.",
  "log.week": "Week {week} · day {day}",
  "log.noReason": "No reason recorded",
  "log.withdrawn": "Withdrawn on reopening the week",
  "log.applied": "Applied",
  "log.recorded": "Recorded",
  "log.pending": "Waiting for a reply",
  "log.lapsed": "Lapsed: no reply before the next commit",
  "log.conf": "Confidence: {conf}",
  "why.ended": "the run has ended",
  "why.announced": "your government has already announced",
  "why.noCases": "your ministry has confirmed no cases",
  "why.home": "an order cannot target the home country",
  "why.empty": "nobody is left to infect there",
  "why.cell": "not available for this cell",
  "dec.public": "Go public now",
  "dec.public.help": "Announce the outbreak your ministry has confirmed. Going public starts the world's alert if none is set, and neighbours and partners may close against you.",
  "dec.public.noCases": "Your ministry has confirmed no cases.",
  "dec.public.announced": "Your government has already announced.",
  "dec.hm.surveillance": "National surveillance and testing",
  "dec.hm.cordons": "National cordons",
  "dec.hm.hospitals": "Hospitals and isolation",
  "dec.hm.guidance": "Public guidance",
  "dec.hm.help": "Recorded only: this simulation has no national lever for it. World surveillance and cordons belong to an International cell or the facilitator.",
  "dec.recorded.help": "Recorded only: this simulation has no lever for it.",
  "dec.air": "Home airports",
  "dec.air.help": "From the next day. Grounding flights is public and acts at both ends. Kept open by order holds even if the government collapses. Standing policy does not reopen a closure your government's own rules already put in force.",
  "dec.border": "Home borders",
  "dec.border.help": "From the next day. A sealed border cuts inbound crossings only, by land, fixed link and sea. Kept open by order holds even if the government collapses. Standing policy does not reopen a closure your government's own rules already put in force.",
  "dec.ba.screening": "Screening arrivals",
  "dec.req.share": "Ask a country to share its figures",
  "dec.req.share.help": "Answered at the next week's start: a country that has announced shares its own count.",
  "dec.req.close": "Ask a country to ground flights or seal borders",
  "dec.req.close.help": "Goes to the facilitator. A sealed border cuts crossings into that country only.",
  "dec.req.assist": "Ask a country for assistance",
  "dec.req.assist.help": "Goes to the facilitator.",
  "dec.fa.advice": "Travel advice",
  "dec.fa.consular": "Consular action",
  "dec.none": "No change this week",
  "dec.none.help": "Recorded: the room considered the week and changed nothing.",
  "dec.other": "Other",
  "dec.world.surveillance": "World surveillance",
  "dec.world.surveillance.help": "Raises or lowers detection everywhere, and so the reported figures.",
  "dec.world.cordons": "Internal cordons",
  "dec.world.cordons.help": "Seal infected districts once an outbreak is confirmed: fewer bitten people leave, but checkpoints isolate fewer of them.",
  "dec.world.travelPolicy": "Recommended travel posture",
  "dec.world.travelPolicy.help": "In this simulation every government follows it. Lowering it cancels closures that are ordered but not yet in force.",
  "dec.int.emergency": "Declare an international emergency",
  "dec.int.emergency.help": "Recorded only: the simulation's global alert cannot be set by hand.",
  "dec.int.statement": "Public statement",
  "val.auto": "Standing policy",
  "val.closed": "Closed by order",
  "val.open": "Kept open by order",
  "val.req.air": "Ground flights",
  "val.req.border": "Seal borders",
  "field.air": "Airports",
  "field.border": "Borders",
  "chip.official": "Official figures",
  "chip.own": "Ministry's own count",
  "chip.neighbour": "A neighbour's act",
  "chip.news": "News or leak",
  "chip.precaution": "Precaution",
  "chip.economic": "Economic cost",
  "chip.trust": "Public trust",
  "chip.legal": "Legal duty",
  "chip.other": "Other",
  "conf.low": "Low",
  "conf.medium": "Medium",
  "conf.high": "High",
  "injk.news": "News",
  "injk.news.help": "Custom text or a library item, with a truth flag shown only in the after-action report.",
  "injk.leak": "Leaked report",
  "injk.leak.help": "The country's own government count when it knows its outbreak; otherwise a field estimate.",
  "injk.silence": "Silence spotlight",
  "injk.silence.help": "Points at a country's silence, from public figures only.",
  "injk.order": "Another government's order",
  "injk.order.help": "Grounds flights, seals borders or reopens them in a country other than the home.",
  "injk.posture": "World posture",
  "injk.posture.help": "Changes a world lever. Country cells only.",
  "injk.import": "Imported cases",
  "injk.import.help": "Infected travellers arrive in a country. The room hears only unconfirmed reports.",
  "injk.coverup": "Cover-up exposed",
  "injk.coverup.help": "If the country is hiding an outbreak, it is forced to admit it; otherwise the room hears a report that the government denies.",
  "inj.leak.own": "A leaked ministry report from {country} puts active cases at {fig} as of day {day}",
  "inj.leak.field": "Aid workers in {country} estimate about {fig} people infected",
  "inj.leak.nothing": "Aid workers in {country} see no sign of infection",
  "inj.silence.weeks.one": "{Country} has published no figures for 1 week",
  "inj.silence.weeks.other": "{Country} has published no figures for {n} weeks",
  "inj.silence.neighbours.one": "{Country} has reported no cases, though 1 of its neighbours has",
  "inj.silence.neighbours.other": "{Country} has reported no cases, though {n} of its neighbours have",
  "inj.silence.none": "{Country} has reported no cases",
  "inj.silence.recent": "{Country} last published figures on day {day}",
  "inj.import": "Unconfirmed reports of infected travellers arriving in {country}",
  "inj.importFrom": "Unconfirmed reports of infected travellers arriving in {country} from {source}",
  "inj.coverup.neutral": "Reports of hidden attacks in {country}; the government denies them",
  "inj.coverup.announced": "{Country} has already announced",
  "inj.order.closedAir": "{Country} grounds flights by order",
  "inj.order.closedBorder": "{Country} seals its borders by order",
  "inj.label": "Inject {i} of {n} due",
  "inj.live": "Added live",
  "inj.held": "Held over from week {week}",
  "inj.scheduled": "Scheduled for week {week}",
  "answer.share.yes": "{Country} shares its count: {n} active cases as of day {day}",
  "answer.share.no": "{Country} replies that it has no cases to report",
  "answer.agree": "{Country} agrees",
  "answer.agree.air": "{Country} agrees to ground flights",
  "answer.agree.border": "{Country} agrees to seal its borders",
  "answer.decline": "{Country} declines",
  "answer.noreply": "{Country} does not reply",
  "answer.lapsed": "No reply from {country}",
  "req.waiting": "{role} asks {country}: {what}",
  "bf.home": "{Country}: official figures",
  "bf.status": "Official status",
  "bf.cases": "Reported cases",
  "bf.dead": "Reported dead",
  "bf.active": "Reported active cases",
  "bf.asOf": "As of day {day} (report of day {pub})",
  "bf.none": "No reported cases",
  "bf.change": "Change in reported cases since day {day}",
  "bf.world": "The world",
  "bf.reporting": "Countries reporting",
  "bf.worldCases": "Reported cases worldwide",
  "bf.worldDead": "Reported dead worldwide",
  "bf.top": "Most reported active cases",
  "bf.news": "News this week",
  "bf.noNews": "No new official reports",
  "bf.items": "For you this week",
  "bf.noItems": "Nothing addressed to you this week.",
  "bf.own": "Your ministry's own count",
  "bf.ownAsOf": "As of day {day} (counted on day {pub})",
  "bf.ownNone": "Your ministry has confirmed no cases",
  "bf.ownOff": "Your ministry's own count is not available in this scenario.",
  "bf.partners": "Partners and neighbours",
  "bf.partnersNone": "No partners or neighbours listed.",
  "partner.air": "Air partner",
  "partner.land": "Land neighbour",
  "partner.sea": "Sea neighbour",
  "bf.flagsAir": "flights grounded",
  "bf.flagsBorder": "borders sealed",
  "fac.heading": "Facilitator",
  "fac.turn": "Week {week} · boundary day {day} · {phase}",
  "fac.weeksTurn": "Weeks in this turn",
  "fac.clock": "Session clock {time}",
  "fac.countdown": "Time left in this round",
  "fac.cdStart": "Start",
  "fac.cdPause": "Pause",
  "fac.cdReset": "Reset",
  "fac.cdFive": "5 minutes left",
  "fac.cdOne": "1 minute left",
  "fac.cdUp": "Time is up",
  "fac.injNone": "No injects due",
  "fac.issueNext": "Issue next",
  "fac.issueAll": "Issue all",
  "fac.newInject": "New inject",
  "fac.details": "Facilitator details",
  "fac.requests": "Requests",
  "fac.reqNone": "No requests waiting",
  "fac.agree": "Agree",
  "fac.decline": "Decline",
  "fac.noreply": "No reply",
  "fac.notes": "Notes",
  "fac.noteSave": "Save note",
  "fac.record": "Record",
  "fac.copyRecord": "Copy the record",
  "fac.openRecord": "Open a record",
  "fac.saved": "This exercise is saved on this device.",
  "fac.truth": "Truth now",
  "fac.truthConfirm": "Show the truth on this screen",
  "fac.runsheet": "Run sheet",
  "fac.runsheetConfirm": "Show the run sheet on this screen",
  "fac.endNow": "End now",
  "fac.endConfirm": "Press again to end the exercise",
  "fac.endBlocked": "Pause at the end of this week first",
  "fac.leave": "Leave the exercise",
  "fac.leaveConfirm": "Copy the report and the record first: leaving clears this exercise from the device. Press again to leave.",
  "fac.armed": "Press again to confirm",
  "fac.checkFailed": "Check failed: this record does not replay from week {week}. Copy the record now and report it.",
  "fac.checkOk": "Record checked to week {week}",
  "fac.orderHome": "An order cannot target the home country",
  "sheet.close": "Close",
  "sheet.inject": "New inject",
  "sheet.issue": "Issue",
  "sheet.truth": "Truth now",
  "sheet.runsheet": "Run sheet",
  "sheet.recordtext": "The record",
  "sheet.reveal": "The truth revealed",
  "sheet.report": "After-action report",
  "sheet.compare": "Compare with other teams",
  "stamp.facilitator": "Facilitator only",
  "stamp.truth": "Facilitator view: shows the true state",
  "stamp.masthead": "Facilitator view",
  "stamp.exercise": "Exercise · Week {week} · Official figures",
  "recordtext.confirm": "Show the record on this screen",
  "recordtext.help": "This text holds the exercise plan, including injects not yet played. Keep it from the room.",
  "runsheet.due": "Due this week",
  "runsheet.later": "Later weeks",
  "runsheet.truthNote": "Truth note: {flag}",
  "runsheet.facts": "Rehearsal facts",
  "tn.home": "The home",
  "tn.neighbours": "Neighbours and partners",
  "tn.denying": "Countries denying now",
  "tn.injects": "Scheduled injects today",
  "tn.status": "True status: {status}",
  "tn.active": "True active cases: {n}",
  "tn.victims": "Victims: {n}",
  "tn.dead": "Dead: {n}",
  "tn.first": "First infection: day {day}",
  "tn.detect": "Detected: day {day}",
  "tn.never": "Not yet",
  "tn.plannedDay": "Denying; planned announcement on day {day}",
  "tn.notDenying": "Not denying",
  "tn.none": "None",
  "tn.ok": "Can apply today",
  "tn.notCovering": "{Country} is not covering up today",
  "tn.empty": "Nobody left to infect in {country}",
  "tn.ended": "The run has ended",
  "tr.pause": "Pause",
  "tr.resume": "Resume",
  "tr.commitFirst": "Commit or reopen the decisions for week {week} first",
  "tr.beginFirst": "Begin week 1 from the briefing first",
  "tr.waiting": "Week {week} · day {day} · paused for decisions",
  "tr.playing": "Week {week} · day {day} · playing",
  "tr.locked": "Locked during the exercise",
  "tr.keyOff": "{key} is off during the exercise.",
  "tr.exercise": "Exercise",
  "headline.none": "No new official reports",
  "live.start": "Exercise: {title}. Week 1 begins on day {day}.",
  "tile.week": "Exercise · week {week}",
  "status.week": "Week {week} begins.",
  "status.reported.one": "1 country reported this week.",
  "status.reported.other": "{n} countries reported this week.",
  "status.injects.one": "1 new inject.",
  "status.injects.other": "{n} new injects.",
  "status.committed": "Decisions committed for week {week}.",
  "status.reopened": "Week {week} reopened: the decisions are staged again.",
  "status.issued": "Inject issued.",
  "status.answered": "Answer recorded.",
  "status.staged": "Decision staged for {role}.",
  "status.copied": "Copied.",
  "status.selected": "Selected: press Ctrl+C or ⌘C",
  "status.saveBlocked": "Saving files is blocked in this viewer. Use Copy, then paste into a document.",
  "status.ended": "The exercise has ended.",
  "status.trueMap": "The true map is on screen.",
  "status.officialMap": "The official figures are on screen again.",
  "status.proposed": "Proposal prefilled for {role}.",
  "cp.proposeAir": "Propose: ground flights",
  "cp.proposeBorder": "Propose: seal borders",
  "origin.seeded": "Seeded by the facilitator on day {day}",
  "origin.none": "No reported cases",
  "route.seeded": "Route from the facilitator's seeding",
  "tip.before": "before day {day}",
  "tip.beforeShort": "before D{day}",
  "tip.by": "by day {day}",
  "tip.byShort": "by D{day}",
  "rv.world": "The world: reported against true",
  "rv.cases": "Cases: {rep} reported, {tru} true",
  "rv.dead": "Dead: {rep} reported, {tru} true",
  "rv.fallen": "Countries fallen: {rep} known, {tru} true",
  "rv.home": "{Country}: reported against true",
  "rv.homeCases": "Cases: {rep} reported (as of day {day}), {tru} true victims",
  "rv.homeCasesNone": "Cases: no report yet, {tru} true victims",
  "rv.homeActive": "Active cases: {rep} reported, {tru} true",
  "rv.homeStatus": "Status: {rep} officially, {tru} in truth",
  "rv.gaps": "The largest gaps",
  "rv.gap": "{Country}: {rep} reported, {tru} true",
  "rv.coverups": "Cover-ups",
  "rv.coverup.one": "{Country} denied for 1 day",
  "rv.coverup.other": "{Country} denied for {n} days",
  "rv.silent": "Countries that never announced: {n}, with {v} victims",
  "rv.frozen": "Countries whose figures froze: {n}",
  "rv.strain": "The strain: {strain}",
  "rv.origin": "It began in {country}.",
  "rv.trueMap": "Show the true map",
  "rv.hideMap": "Hide the true map",
  "rv.openAar": "Open the after-action report",
  "resume.text": "An exercise is saved on this device: {title}, week {week}.",
  "resume.resume": "Resume",
  "resume.discard": "Discard",
  "resume.discardConfirm": "Press again to discard",
  "resume.diverged": "This record does not replay on this page (week {week} differs).",
  "resume.otherBrowser": "It was saved in another browser ({family}); resume it there.",
  "halt.text": "The official figures failed, so this exercise cannot continue here without showing the truth. Copy the record and resume on another device with the same browser.",
  "halt.copy": "Copy the record",
  "halt.leave": "Leave",
  "out.copyReport": "Copy the report",
  "out.copyRecord": "Copy the record",
  "out.saveReport": "Save report",
  "out.saveRecord": "Save record",
  "out.printHint": "To print, use the browser's Print command: only the open sheet prints.",
  "refuse.header": "This is not an exercise record.",
  "refuse.check": "This record was altered in transit. Copy it again, or use Save record.",
  "refuse.json": "This record is damaged: its contents do not parse.",
  "refuse.canonical": "This record is damaged: it is not in the form Zed Atlas writes.",
  "refuse.schema": "This record has an unknown, missing or malformed field.",
  "refuse.limits": "This record is larger than an exercise may be.",
  "refuse.controls": "This record contains control or direction-changing characters.",
  "refuse.engine": "This record was made with another version of Zed Atlas.",
  "refuse.world": "This record was made with other world data.",
  "refuse.effect": "This record has a decision whose effect does not match its kind.",
  "aar.title": "After-action report: {title}",
  "aar.s.header": "The exercise",
  "aar.s.reveal": "The reveal",
  "aar.s.weeks": "Week by week",
  "aar.s.decisions": "Decisions examined",
  "aar.s.baseline": "The baseline",
  "aar.s.injects": "Injects",
  "aar.s.requests": "Requests and answers",
  "aar.s.compare": "Comparison with other teams",
  "aar.s.prompts": "Debrief prompts",
  "aar.s.next": "What happened next",
  "aar.scenario": "Scenario {code}: {strain} strain, beginning in {country}.",
  "aar.cell": "Cell: {cell}.",
  "aar.teams": "Teams: {teams}.",
  "aar.objectives": "Objectives: {text}",
  "aar.played.one": "1 week played of {planned}, from day {start} to day {end}; ended {why}.",
  "aar.played.other": "{n} weeks played of {planned}, from day {start} to day {end}; ended {why}.",
  "aar.why.planned": "at the planned last week",
  "aar.why.outcome": "when the outbreak reached its outcome",
  "aar.why.facilitator": "by the facilitator",
  "aar.hashes": "Plan {plan} · turns {turns}",
  "aar.checkFailed": "The running check failed during the session: this record does not replay exactly from week {week}.",
  "aar.col.week": "Week",
  "aar.col.day": "Day",
  "aar.col.rep": "Reported active",
  "aar.col.asOf": "As of day",
  "aar.col.own": "Ministry's count",
  "aar.col.worldRep": "World reported cases",
  "aar.col.act": "True active",
  "aar.col.victims": "True victims",
  "aar.col.worldVictims": "World true victims",
  "aar.col.injects": "Injects",
  "aar.col.decisions": "Decisions",
  "aar.endRow": "End",
  "aar.chart": "{Country}: reported, ministry and true active cases by week. The table above gives the same figures.",
  "aar.chartWorld": "The world: reported cases and true victims by week. The table above gives the same figures.",
  "aar.series.rep": "Reported",
  "aar.series.own": "Ministry's count",
  "aar.series.act": "True",
  "aar.series.worldRep": "Reported cases",
  "aar.series.worldVictims": "True victims",
  "aar.dec.head": "Week {week}, {role}: {label}",
  "aar.dec.reason": "Reason: {text}",
  "aar.dec.noReason": "No reason recorded.",
  "aar.dec.chips": "Reasons: {list}",
  "aar.dec.seen": "Seen: {rep} reported active cases as of day {asOf}. True that day: {act} active cases.",
  "aar.dec.seenNone": "Seen: no report yet. True that day: {act} active cases.",
  "aar.dec.seenWorld": "Seen: {rep} reported cases worldwide. True that day: {victims} victims.",
  "aar.dec.lag.one": "Information lag: 1 day.",
  "aar.dec.lag.other": "Information lag: {n} days.",
  "aar.dec.applied": "It applied from day {day}.",
  "aar.dec.notApplied": "It did not apply: {why}.",
  "aar.dec.recorded": "Recorded only.",
  "aar.dec.request": "A request.",
  "aar.dec.standingAir": "Standing policy closed your airports on day {day}.",
  "aar.dec.standingBorder": "Standing policy closed your borders on day {day}.",
  "aar.dec.standingNever": "Standing policy never did this in this run.",
  "aar.dec.loo": "In this run, without this order, {country} would have had {v} victims by day {day} instead of {w}. Decisions interact; this is one run, not a forecast.",
  "aar.dec.looWorld": "In this run, without this order, the world would have had {v} victims by day {day} instead of {w}. Decisions interact; this is one run, not a forecast.",
  "aar.dec.none": "No decisions were committed.",
  "aar.base.intro": "With the same injects and none of your decisions, in the same run:",
  "aar.base.first": "First true infection in {country}: {a} in the baseline, {b} in this exercise.",
  "aar.base.report": "First official report from {country}: {a} in the baseline, {b} in this exercise.",
  "aar.base.victims": "Victims in {country} by day {day}: {a} in the baseline, {b} in this exercise.",
  "aar.base.status": "Status of {country} at the end: {a} in the baseline, {b} in this exercise.",
  "aar.base.world": "Victims worldwide by day {day}: {a} in the baseline, {b} in this exercise.",
  "aar.base.changed": "In the baseline, the inject of week {week} ({label}) would have had another outcome: {what}.",
  "aar.base.none": "Not computed.",
  "aar.inj.row": "Week {week}, day {day}: {label}",
  "aar.inj.room": "The room saw: {text}",
  "aar.inj.silent": "Issued silently: the room saw no line of its own.",
  "aar.inj.noLine": "The room saw no line of its own.",
  "aar.inj.truthFlag": "Truth flag: {flag}.",
  "aar.inj.trueActive": "True active cases in {country} that day: {n}; true status: {status}.",
  "aar.inj.state": "{Country} that day: {state}.",
  "aar.inj.seeded": "Seeded by the facilitator on day {day}.",
  "aar.inj.none": "No injects were issued.",
  "aar.inj.unplayed.one": "1 scheduled inject was never issued.",
  "aar.inj.unplayed.other": "{n} scheduled injects were never issued.",
  "state.clean": "untouched",
  "state.unaware": "infected, and its government did not know",
  "state.denying": "denying since day {day}",
  "state.announced": "announced on day {day}",
  "state.known": "its government knew",
  "aar.req.row": "Week {week}, {role} to {country}: {label}",
  "aar.req.answered": "Answer: {text}",
  "aar.req.lapsed": "No answer before the next commit.",
  "aar.req.pending": "No answer before the end.",
  "aar.req.none": "No requests were made.",
  "aar.cmp.notLike": "Not like for like: the facilitator added different injects.",
  "aar.cmp.verified": "verified here",
  "aar.cmp.notVerifiable": "not verifiable in this browser",
  "aar.cmp.notEnded": "This team's exercise has not ended yet.",
  "aar.cmp.otherPlan": "This record is from another plan.",
  "aar.cmp.cell": "Cell {i}: {title}",
  "aar.cmp.this": "This cell",
  "aar.cmp.endVictims": "Victims at the end: {n}",
  "aar.cmp.closures": "Airports closed: {air}; borders closed: {border}",
  "aar.cmp.public": "Went public: {day}",
  "aar.cmp.decisions": "Decisions: {list}",
  "aar.cmp.otherBrowser": "Saved in another browser ({family}), the likely cause.",
  "aar.next.label": "The simulation's own story, not a forecast.",
  "aar.next.button": "What happened next",
  "aar.next.text": "With your last orders kept, the run ended on day {day} ({outcome}).",
  "aar.next.home": "{Country} had {n} victims.",
  "aar.next.world": "The world had {n} victims.",
  "aar.never": "never",
  "aar.day": "day {day}",
  "aar.dash": "—",
  "what.air": "airports",
  "what.border": "borders",
  "vocab.active": "In this mode the active cases are the infected at large and the bitten under watch.",
  "prompt.closure": "Your {what} closed on day {day}; the infection had arrived on day {a}, and your figures first showed it on day {r}. What did the closure cost, and what did it buy?",
  "prompt.closureUnseen": "Your {what} closed on day {day}; the infection had arrived on day {a}, and your figures never showed it. What did the closure cost, and what did it buy?",
  "prompt.closureBefore": "Your {what} closed on day {day}, before the infection reached your country. What did the closure cost, and what did it buy?",
  "prompt.silence": "Your government stayed silent for {n} days. What did that cost, and who knew?",
  "prompt.public": "Your government went public on day {day}, {n} days after your ministry confirmed its first cases. What did the timing cost, and what did it buy?",
  "prompt.lag": "In week {week} your figures were {n} days old. How did the room allow for the delay?",
  "prompt.leak": "A leaked report on {country} reached the room in week {week}. How far did the room trust it, and why?",
  "prompt.unanswered.one": "1 request went unanswered. What would an answer have changed?",
  "prompt.unanswered.other": "{n} requests went unanswered. What would an answer have changed?",
  "prompt.noReason.one": "1 decision had no reason recorded. What was the room weighing?",
  "prompt.noReason.other": "{n} decisions had no reason recorded. What was the room weighing?",
  "prompt.gap": "At the end, the official figures showed {rep} cases against {tru} true victims. Which decisions depended on the gap?",
  "prompt.world": "Worldwide, {n} countries never announced their outbreaks. What could the room have known about them, and when?",
  "news.hospitals": "Hospitals in {country} report unusual admissions",
  "news.cure": "A rumour of a cure spreads online",
  "news.minister": "The health minister of {country} says the situation is under control",
  "news.airlines": "Airlines cancel flights to {country} as crews refuse to fly",
  "news.shops": "Panic buying empties shops in {country}",
  "news.queues": "Long queues form at the borders of {country}",
  "news.video": "An unverified video from {country} shows attacks in the street",
  "news.experts": "Experts warn that official figures understate the outbreak",
  "news.vaccine": "A company claims a vaccine is weeks away",
  "news.dismiss": "Officials in {country} dismiss reports of an outbreak as rumours",
  "news.aid": "Aid agencies prepare to send medical teams to {country}",
  "news.markets": "Markets fall as fears of a worldwide outbreak grow"
};
// --- (@strings-end)
const STRINGS = deepFreeze({en: EN});

// --- catalogues (plan §3.6, §3.7, §3.9)
const ROLES = deepFreeze({country: ['health', 'border', 'foreign'], international: ['emergencies', 'travel', 'relations']});
const ROLE_LABEL = deepFreeze({health: 'role.health', border: 'role.border', foreign: 'role.foreign', emergencies: 'role.emergencies',
  travel: 'role.travel', relations: 'role.relations'});
const ALL_ROLES = ['health', 'border', 'foreign', 'emergencies', 'travel', 'relations'];
const ORDER_VALUES = [{value: 'auto', labelKey: 'val.auto'}, {value: 'closed', labelKey: 'val.closed'}, {value: 'open', labelKey: 'val.open'}];
// Each decision: kind, cells and roles, effect class (engine, recorded or request), target (home, another country or
// none), values (world levers get theirs from PARAM_META through adapter.levers), free text or not, label and help keys.
const DECISIONS = deepFreeze([
  {kind: 'public', cell: 'country', roles: ['health'], effect: 'engine', target: 'home', labelKey: 'dec.public', helpKey: 'dec.public.help'},
  {kind: 'hm.surveillance', cell: 'country', roles: ['health'], effect: 'recorded', text: true, labelKey: 'dec.hm.surveillance', helpKey: 'dec.hm.help'},
  {kind: 'hm.cordons', cell: 'country', roles: ['health'], effect: 'recorded', text: true, labelKey: 'dec.hm.cordons', helpKey: 'dec.hm.help'},
  {kind: 'hm.hospitals', cell: 'country', roles: ['health'], effect: 'recorded', text: true, labelKey: 'dec.hm.hospitals', helpKey: 'dec.recorded.help'},
  {kind: 'hm.guidance', cell: 'country', roles: ['health'], effect: 'recorded', text: true, labelKey: 'dec.hm.guidance', helpKey: 'dec.recorded.help'},
  {kind: 'air', cell: 'country', roles: ['border'], effect: 'engine', target: 'home', values: ORDER_VALUES, labelKey: 'dec.air', helpKey: 'dec.air.help'},
  {kind: 'border', cell: 'country', roles: ['border'], effect: 'engine', target: 'home', values: ORDER_VALUES, labelKey: 'dec.border', helpKey: 'dec.border.help'},
  {kind: 'ba.screening', cell: 'country', roles: ['border'], effect: 'recorded', text: true, labelKey: 'dec.ba.screening', helpKey: 'dec.recorded.help'},
  {kind: 'req.share', cell: 'both', roles: ['foreign', 'relations'], effect: 'request', target: 'other', labelKey: 'dec.req.share', helpKey: 'dec.req.share.help'},
  {kind: 'req.close', cell: 'both', roles: ['foreign', 'relations'], effect: 'request', target: 'other',
    values: [{value: 'air', labelKey: 'val.req.air'}, {value: 'border', labelKey: 'val.req.border'}], labelKey: 'dec.req.close', helpKey: 'dec.req.close.help'},
  {kind: 'req.assist', cell: 'country', roles: ['foreign'], effect: 'request', target: 'other', text: true, labelKey: 'dec.req.assist', helpKey: 'dec.req.assist.help'},
  {kind: 'fa.advice', cell: 'country', roles: ['foreign'], effect: 'recorded', text: true, labelKey: 'dec.fa.advice', helpKey: 'dec.recorded.help'},
  {kind: 'fa.consular', cell: 'country', roles: ['foreign'], effect: 'recorded', text: true, labelKey: 'dec.fa.consular', helpKey: 'dec.recorded.help'},
  {kind: 'world.surveillance', cell: 'international', roles: ['emergencies'], effect: 'engine', param: 'surveillance', labelKey: 'dec.world.surveillance', helpKey: 'dec.world.surveillance.help'},
  {kind: 'world.cordons', cell: 'international', roles: ['emergencies'], effect: 'engine', param: 'cordons', labelKey: 'dec.world.cordons', helpKey: 'dec.world.cordons.help'},
  {kind: 'int.emergency', cell: 'international', roles: ['emergencies'], effect: 'recorded', text: true, labelKey: 'dec.int.emergency', helpKey: 'dec.int.emergency.help'},
  {kind: 'world.travelPolicy', cell: 'international', roles: ['travel'], effect: 'engine', param: 'travelPolicy', labelKey: 'dec.world.travelPolicy', helpKey: 'dec.world.travelPolicy.help'},
  {kind: 'int.statement', cell: 'international', roles: ['relations'], effect: 'recorded', text: true, labelKey: 'dec.int.statement', helpKey: 'dec.recorded.help'},
  {kind: 'none', cell: 'both', roles: ALL_ROLES, effect: 'recorded', labelKey: 'dec.none', helpKey: 'dec.none.help'},
  {kind: 'other', cell: 'both', roles: ALL_ROLES, effect: 'recorded', text: true, labelKey: 'dec.other', helpKey: 'dec.recorded.help'}
]);
const DEC_BY = Object.create(null);
DECISIONS.forEach((d) => { DEC_BY[d.kind] = d; });
// Each inject: its kind, effect class, the parameters it takes (key: a country; value; n; src; text) and its keys.
const INJECTS = deepFreeze([
  {kind: 'news', effect: 'recorded', needs: ['text'], may: ['key'], labelKey: 'injk.news', helpKey: 'injk.news.help'},
  {kind: 'leak', effect: 'recorded', needs: ['key'], may: ['text'], labelKey: 'injk.leak', helpKey: 'injk.leak.help'},
  {kind: 'silence', effect: 'recorded', needs: ['key'], may: ['text'], labelKey: 'injk.silence', helpKey: 'injk.silence.help'},
  {kind: 'order', effect: 'engine', needs: ['key', 'value'], may: ['text'], labelKey: 'injk.order', helpKey: 'injk.order.help'},
  {kind: 'posture', effect: 'engine', cell: 'country', needs: ['value'], may: ['text'], labelKey: 'injk.posture', helpKey: 'injk.posture.help'},
  {kind: 'import', effect: 'engine', needs: ['key', 'n'], may: ['src', 'text'], labelKey: 'injk.import', helpKey: 'injk.import.help'},
  {kind: 'coverup', effect: 'engine', needs: ['key'], may: ['text'], labelKey: 'injk.coverup', helpKey: 'injk.coverup.help'}
]);
const INJ_BY = Object.create(null);
INJECTS.forEach((d) => { INJ_BY[d.kind] = d; });
const REASON_CHIPS = deepFreeze([
  {id: 'official', labelKey: 'chip.official'}, {id: 'own', labelKey: 'chip.own'}, {id: 'neighbour', labelKey: 'chip.neighbour'},
  {id: 'news', labelKey: 'chip.news'}, {id: 'precaution', labelKey: 'chip.precaution'}, {id: 'economic', labelKey: 'chip.economic'},
  {id: 'trust', labelKey: 'chip.trust'}, {id: 'legal', labelKey: 'chip.legal'}, {id: 'other', labelKey: 'chip.other'}]);
const CHIP_IDS = REASON_CHIPS.map((c) => c.id);
const CONFIDENCE = deepFreeze([{id: 'low', labelKey: 'conf.low'}, {id: 'medium', labelKey: 'conf.medium'}, {id: 'high', labelKey: 'conf.high'}]);
const CONF_IDS = CONFIDENCE.map((c) => c.id);
// The news library (plan §3.7): text keys with {country} (or none), and the truth flag each carries by default.
const NEWS_LIBRARY = deepFreeze([
  {id: 'hospitals', textKey: 'news.hospitals', country: true, truth: 'unknown'},
  {id: 'cure', textKey: 'news.cure', country: false, truth: 'false'},
  {id: 'minister', textKey: 'news.minister', country: true, truth: 'unknown'},
  {id: 'airlines', textKey: 'news.airlines', country: true, truth: 'unknown'},
  {id: 'shops', textKey: 'news.shops', country: true, truth: 'unknown'},
  {id: 'queues', textKey: 'news.queues', country: true, truth: 'unknown'},
  {id: 'video', textKey: 'news.video', country: true, truth: 'unknown'},
  {id: 'experts', textKey: 'news.experts', country: false, truth: 'true'},
  {id: 'vaccine', textKey: 'news.vaccine', country: false, truth: 'false'},
  {id: 'dismiss', textKey: 'news.dismiss', country: true, truth: 'unknown'},
  {id: 'aid', textKey: 'news.aid', country: true, truth: 'unknown'},
  {id: 'markets', textKey: 'news.markets', country: false, truth: 'true'}
]);
const PHASES = ['plan', 'brief', 'decide', 'ready', 'play', 'reveal', 'review', 'halted'];
const PHASE_LABEL = deepFreeze({plan: 'phase.plan', brief: 'phase.brief', decide: 'phase.decide', ready: 'phase.ready', play: 'phase.play',
  reveal: 'phase.reveal', review: 'phase.review', halted: 'phase.halted'});
const END_WHY = ['planned', 'outcome', 'facilitator'];
const WHY_LABEL = deepFreeze({planned: 'aar.why.planned', outcome: 'aar.why.outcome', facilitator: 'aar.why.facilitator'});
const OUT_WHY = deepFreeze({ended: 'why.ended', announced: 'why.announced', noCases: 'why.noCases', home: 'why.home', empty: 'why.empty', cell: 'why.cell'});
const TRUTH_FLAGS = ['true', 'false', 'unknown'];
const TRUTH_LABEL = deepFreeze({true: 'truth.true', false: 'truth.false', unknown: 'truth.unknown'});
const REFUSAL_KEY = deepFreeze({header: 'refuse.header', check: 'refuse.check', json: 'refuse.json', canonical: 'refuse.canonical',
  schema: 'refuse.schema', limits: 'refuse.limits', controls: 'refuse.controls', engine: 'refuse.engine', world: 'refuse.world', effect: 'refuse.effect'});
// The engine modes the record format knows, each with its scenario parameters in canonical order (PARAM_META's).
const MODES = deepFreeze({zombie: {params: ['beta0', 'incubDays', 'toughness', 'halfLife', 'coldTol', 'stealth', 'mobility', 'lethality',
  'reanim', 'surveillance', 'military', 'travelPolicy', 'cordons', 'startMonth'], response: ['surveillance', 'military', 'travelPolicy', 'cordons']}});
const LIMITS = deepFreeze({bytes: 524288, entries: 600, turns: 52, weeks: 52, long: 800, text: 400, name: 60, title: 120, maxTurnWeeks: 4,
  lineWidth: 64, leadMin: 7, leadMax: 28, leadDefault: 14, seedCountMax: 1000, importMax: 1000, rehearseDays: 400, findSeeds: 40, findKeep: 5,
  key: 32});
// The room a session keeps for what is still to come (see roomOf): a reserve for the turns' sums, the end, the summary
// and meta; and, in bytes, per staged or pending decision or request, per scheduled inject not yet issued, and per week
// left (its one decision: at least a bare "No change this week" staged, with its act's room).
const ROOM = deepFreeze({reserve: 20480, act: 320, inject: 128, week: 400});

// --- strings: t() and the pseudo locale
const PLURALS = new Map();
function pluralCategory(locale, n) {
  const tag = locale === 'pseudo' ? 'en' : (typeof locale === 'string' && locale ? locale : 'en');
  let pr = PLURALS.get(tag);
  if (pr === undefined) {
    pr = null;
    try { if (typeof Intl === 'object' && Intl.PluralRules) pr = new Intl.PluralRules(tag); } catch (e) { pr = null; }
    PLURALS.set(tag, pr);
  }
  if (pr) { try { return pr.select(n); } catch (e) { /* fall through */ } }
  return n === 1 ? 'one' : 'other';
}
// The pseudo locale (plan §3.18): each value bracketed and lengthened by 40%, its {placeholders} kept.
function pseudo(table) {
  const out = {};
  for (const k of Object.keys(table)) {
    const s = String(table[k]);
    out[k] = '⟦' + s + ' ' + '~'.repeat(Math.max(1, Math.ceil(s.length * 0.4))) + '⟧';
  }
  return Object.freeze(out);
}
let PSEUDO = null;
function tableOf(locale) {
  if (locale === 'pseudo') { if (!PSEUDO) PSEUDO = pseudo(EN); return PSEUDO; }
  return (typeof locale === 'string' && Object.prototype.hasOwnProperty.call(STRINGS, locale)) ? STRINGS[locale] : EN;
}
const PH = /\{([A-Za-z][A-Za-z0-9]*)\}/g;
// t(key, params, locale): the template of key (or, with a numeric params.n, of key.{plural category}, falling back to
// key.other), its {placeholders} filled from params;
function t(key, params, locale) {
  const tbl = tableOf(locale);
  let s = Object.prototype.hasOwnProperty.call(tbl, key) ? tbl[key] : undefined;
  if (s === undefined && params && typeof params.n === 'number') {
    const k1 = key + '.' + pluralCategory(locale, params.n);
    s = Object.prototype.hasOwnProperty.call(tbl, k1) ? tbl[k1] : tbl[key + '.other'];
  }
  if (s === undefined && tbl !== EN) return t(key, params, 'en');
  if (s === undefined) return key;
  return params ? s.replace(PH, (m, k) => (params[k] === undefined || params[k] === null ? m : String(params[k]))) : s;
}

// --- formatters (the page passes its own: plan §3.18)
function sepInt(x) { const r = Math.round(+x || 0), s = String(Math.abs(r)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); return (r < 0 ? '-' : '') + s; }
const FMT0 = {
  locale: 'en',
  name: (k) => String(k), nameStart: (k) => String(k), bare: (k) => String(k), count: (x) => sepInt(x), address: (r) => String(r),
  strain: () => '', strainBlurb: () => '', ostatus: (c) => String(c), status: (c) => String(c), param: (k, v) => String(v)
};
function fmtOf(fmt) { return fmt && fmt.__ex ? fmt : Object.assign({__ex: true}, FMT0, fmt || {}); }

// --- hashing (FNV-1a 32)
function fnvStr(h, s) {
  for (let k = 0; k < s.length; k++) {
    let c = s.charCodeAt(k);
    if (c >= 0xD800 && c <= 0xDBFF && k + 1 < s.length) {
      const d = s.charCodeAt(k + 1);
      if (d >= 0xDC00 && d <= 0xDFFF) { c = 0x10000 + ((c - 0xD800) << 10) + (d - 0xDC00); k++; }
    }
    if (c < 0x80) { h = Math.imul(h ^ c, 0x01000193); }
    else if (c < 0x800) { h = Math.imul(h ^ (0xC0 | (c >> 6)), 0x01000193); h = Math.imul(h ^ (0x80 | (c & 63)), 0x01000193); }
    else if (c < 0x10000) {
      h = Math.imul(h ^ (0xE0 | (c >> 12)), 0x01000193); h = Math.imul(h ^ (0x80 | ((c >> 6) & 63)), 0x01000193);
      h = Math.imul(h ^ (0x80 | (c & 63)), 0x01000193);
    } else {
      h = Math.imul(h ^ (0xF0 | (c >> 18)), 0x01000193); h = Math.imul(h ^ (0x80 | ((c >> 12) & 63)), 0x01000193);
      h = Math.imul(h ^ (0x80 | ((c >> 6) & 63)), 0x01000193); h = Math.imul(h ^ (0x80 | (c & 63)), 0x01000193);
    }
  }
  return h >>> 0;
}
function hex8(h) { return (h >>> 0).toString(16).padStart(8, '0'); }
// FNV-1a 32 over the UTF-8 bytes of a string: 8 lowercase hex digits.
function fnv1a32(str) { return hex8(fnvStr(0x811c9dc5, String(str))); }
function utf8Length(s) {
  let n = 0;
  for (let k = 0; k < s.length; k++) {
    const c = s.charCodeAt(k);
    if (c < 0x80) n += 1; else if (c < 0x800) n += 2;
    else if (c >= 0xD800 && c <= 0xDBFF && k + 1 < s.length && s.charCodeAt(k + 1) >= 0xDC00 && s.charCodeAt(k + 1) <= 0xDFFF) { n += 4; k++; }
    else n += 3;
  }
  return n;
}
// FNV-1a 32 over little-endian Float64 bytes (the per-turn sum) or Int32 bytes.
const SCR = new DataView(new ArrayBuffer(8));
function fnvF64(h, x) { SCR.setFloat64(0, x, true); for (let b = 0; b < 8; b++) h = Math.imul(h ^ SCR.getUint8(b), 0x01000193); return h >>> 0; }
function fnvI32(h, x) { SCR.setInt32(0, x, true); for (let b = 0; b < 4; b++) h = Math.imul(h ^ SCR.getUint8(b), 0x01000193); return h >>> 0; }

// --- the record schema (plan §3.10, schema version 1)
// Each object type lists its keys in canonical order: [key, type, optional].
const OPT = true;
const SCHEMA = {
  record: [['engine', 'engine'], ['plan', 'plan'], ['session', 'session'], ['meta', 'meta', OPT]],
  engine: [['mode', 'str'], ['sim', 'str'], ['official', 'str'], ['exercise', 'str'], ['world', 'hex']],
  plan: [['title', 'str'], ['objectives', 'str'], ['scenario', 'scenario'], ['cell', 'cell'], ['start', 'start'], ['weeks', 'int'],
    ['disclose', 'disclose'], ['injects', ['arr', 'inject']]],
  scenario: [['pz', 'str'], ['region', 'int'], ['seed', 'int'], ['seedCount', 'int'], ['params', 'params'], ['code', 'str']],
  cell: [['kind', 'str'], ['home', 'str', OPT], ['teams', ['arr', 'team']]],
  team: [['role', 'str'], ['name', 'str']],
  start: [['day', 'int'], ['rule', 'str'], ['lead', 'int', OPT]],
  disclose: [['strain', 'bool'], ['origin', 'bool']],
  inject: [['id', 'str'], ['week', 'int'], ['kind', 'str'], ['key', 'str', OPT], ['value', 'sv', OPT], ['n', 'int', OPT], ['src', 'str', OPT],
    ['text', 'str', OPT], ['audience', 'str'], ['announced', 'bool'], ['truth', 'str', OPT]],
  session: [['phase', 'str'], ['turns', ['arr', 'turn']], ['staged', ['arr', 'staged']], ['queue', ['arr', 'req']], ['notes', ['arr', 'note']],
    ['withdrawn', ['arr', 'withdrawn'], OPT], ['end', 'end', OPT], ['summary', 'summary', OPT]],
  turn: [['k', 'int'], ['day', 'int'], ['weeks', 'int'], ['acts', ['arr', 'act']], ['sum', 'hex', OPT]],
  act: [['seq', 'int'], ['t', 'str'], ['id', 'str', OPT], ['live', 'bool', OPT], ['role', 'str', OPT], ['kind', 'str'], ['key', 'str', OPT],
    ['value', 'sv', OPT], ['n', 'int', OPT], ['src', 'str', OPT], ['text', 'str', OPT], ['audience', 'str', OPT], ['announced', 'bool', OPT],
    ['truth', 'str', OPT], ['reason', 'str', OPT], ['chips', ['arr', 'str'], OPT], ['conf', 'str', OPT], ['effect', 'str'], ['out', 'out']],
  out: [['applied', 'bool', OPT], ['why', 'str', OPT], ['branch', 'str', OPT], ['value', 'sv', OPT], ['shared', 'bool', OPT], ['fig', 'int', OPT],
    ['n', 'int', OPT], ['asOf', 'int', OPT], ['src', 'str', OPT], ['form', 'str', OPT], ['weeks', 'int', OPT], ['k', 'int', OPT], ['pub', 'int', OPT]],
  staged: [['role', 'str'], ['kind', 'str'], ['key', 'str', OPT], ['value', 'sv', OPT], ['text', 'str', OPT], ['reason', 'str', OPT],
    ['chips', ['arr', 'str'], OPT], ['conf', 'str', OPT]],
  req: [['seq', 'int']],
  note: [['day', 'int'], ['text', 'str']],
  withdrawn: [['k', 'int'], ['act', 'act']],
  end: [['day', 'int'], ['why', 'str'], ['sum', 'hex']],
  summary: [['turns', ['arr', 'sumTurn']], ['end', 'sumEnd']],
  sumTurn: [['k', 'int'], ['home', 'sumHome', OPT], ['world', 'sumWorld']],
  sumHome: [['rep', 'int'], ['asOf', 'int'], ['own', 'int', OPT], ['act', 'int'], ['victims', 'int']],
  sumWorld: [['rep', 'int'], ['victims', 'int']],
  sumEnd: [['home', 'sumEndHome', OPT], ['world', 'sumEndWorld']],
  sumEndHome: [['victims', 'int'], ['status', 'int'], ['airDay', 'int'], ['borderDay', 'int'], ['publicDay', 'int']],
  sumEndWorld: [['victims', 'int']],
  meta: [['saved', 'str', OPT], ['clock', 'int', OPT], ['browser', 'str', OPT]]
};
deepFreeze(SCHEMA);

// A schema violation, carried as an exception inside the walkers and turned into {error} by decode.
function Refusal(code, detail) { this.code = code; this.detail = detail || ''; }
function refuse(code, detail) { throw new Refusal(code, detail); }

// Canonical JSON of v of type `type` (plan §3.10): schema order, no whitespace, absent fields omitted, strings NFC.
// `params` follows the mode's key order. Throws a Refusal on a schema violation.
function canon(v, type, mode) {
  if (Array.isArray(type)) {
    if (!Array.isArray(v)) refuse('schema', 'array expected');
    return '[' + v.map((x) => canon(x, type[1], mode)).join(',') + ']';
  }
  switch (type) {
    case 'str': if (typeof v !== 'string') refuse('schema', 'string expected'); return JSON.stringify(v.normalize('NFC'));
    case 'int': if (!Number.isInteger(v)) refuse('schema', 'integer expected'); return JSON.stringify(v);
    case 'num': if (typeof v !== 'number' || !Number.isFinite(v)) refuse('schema', 'number expected'); return JSON.stringify(v);
    case 'bool': if (typeof v !== 'boolean') refuse('schema', 'boolean expected'); return v ? 'true' : 'false';
    case 'hex': if (typeof v !== 'string' || !/^[0-9a-f]{8}$/.test(v)) refuse('schema', 'hash expected'); return JSON.stringify(v);
    case 'sv':
      if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
      if (typeof v === 'number' && Number.isFinite(v)) return JSON.stringify(v);
      return refuse('schema', 'string or number expected');
    case 'params': {
      const keys = (MODES[mode] || MODES.zombie).params;
      if (!v || typeof v !== 'object' || Array.isArray(v)) refuse('schema', 'params expected');
      for (const k of Object.keys(v)) if (keys.indexOf(k) < 0) refuse('schema', 'unknown parameter ' + k);
      return '{' + keys.map((k) => { if (typeof v[k] !== 'number' || !Number.isFinite(v[k])) refuse('schema', 'parameter ' + k); return JSON.stringify(k) + ':' + JSON.stringify(v[k]); }).join(',') + '}';
    }
    default: {
      const fields = SCHEMA[type];
      if (!fields) refuse('schema', 'unknown type ' + type);
      if (!v || typeof v !== 'object' || Array.isArray(v)) refuse('schema', type + ' expected');
      const known = new Set(fields.map((f) => f[0]));
      for (const k of Object.keys(v)) if (!known.has(k) && v[k] !== undefined) refuse('schema', 'unknown field ' + k);
      const parts = [];
      for (const [k, ft, opt] of fields) {
        const x = v[k];
        if (x === undefined) { if (!opt) refuse('schema', 'missing field ' + k); continue; }
        parts.push(JSON.stringify(k) + ':' + canon(x, ft, mode));
      }
      return '{' + parts.join(',') + '}';
    }
  }
}
// A fresh copy of value v of type `type` with only the schema's fields (so __proto__ and the like are inert).
function copyOf(v, type, mode) {
  if (Array.isArray(type)) return v.map((x) => copyOf(x, type[1], mode));
  if (type === 'params') { const o = {}; for (const k of (MODES[mode] || MODES.zombie).params) o[k] = v[k]; return o; }
  const fields = SCHEMA[type];
  if (!fields) return typeof v === 'string' ? v.normalize('NFC') : v;
  const o = {};
  for (const [k, ft] of fields) if (v[k] !== undefined) o[k] = copyOf(v[k], ft, mode);
  return o;
}
function modeOf(rec) { return rec && rec.engine && typeof rec.engine.mode === 'string' ? rec.engine.mode : 'zombie'; }
// canonical(obj[, type]): a record (or, with a type name of the schema, any part of one);
function canonical(obj, type) {
  if (type) return canon(obj, type, 'zombie');
  if (obj && typeof obj === 'object' && obj.engine && obj.plan && obj.session) return canon(obj, 'record', modeOf(obj));
  return generic(obj);
}
function generic(v) {
  if (v === null || v === undefined) return 'null';
  if (typeof v === 'number') return Number.isFinite(v) ? JSON.stringify(v) : 'null';
  if (typeof v === 'string') return JSON.stringify(v.normalize('NFC'));
  if (typeof v === 'boolean') return v ? 'true' : 'false';
  if (Array.isArray(v) || ArrayBuffer.isView(v)) return '[' + Array.prototype.map.call(v, generic).join(',') + ']';
  return '{' + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ':' + generic(v[k])).join(',') + '}';
}
function withoutMeta(rec) { const o = {}; for (const k of Object.keys(rec)) if (k !== 'meta') o[k] = rec[k]; return o; }

// --- validation (plan §3.10: limits, controls, kinds, effects)
// Refused ("controls"): C0 and C1 (a line feed is allowed in multi-line text), U+2028, U+2029, U+202A–U+202E, U+2066–U+2069.
const CTRL_ONE = /[\u0000-\u001F\u0080-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
const CTRL_MULTI = /[\u0000-\u0009\u000B-\u001F\u0080-\u009F\u2028\u2029\u202A-\u202E\u2066-\u2069]/;
// A country key as the world writes it ("356", "N. Cyprus", "Somaliland"): at most LIMITS.key characters of letters,
// digits, space, ".", "'" and "-", beginning with a letter or digit and not ending with a space. Whether the country
// exists and is inhabited is the adapter's check (countryOk, keysOk).
const KEY_RE = /^[A-Za-z0-9](?:[A-Za-z0-9 .'-]*[A-Za-z0-9.'-])?$/;
const ID_RE = /^[A-Za-z0-9_-]{1,16}$/;
const REQ_ID = /^r([1-9][0-9]{0,6})$/;
function strOk(s, max, multi) {
  if (typeof s !== 'string') refuse('schema', 'string expected');
  if (s.length > max) refuse('limits', 'text longer than ' + max);
  if ((multi ? CTRL_MULTI : CTRL_ONE).test(s)) refuse('controls', 'control character');
  return s;
}
function intIn(v, lo, hi, what) { if (!Number.isInteger(v) || v < lo || v > hi) refuse('schema', what + ' out of range'); return v; }
function oneOf(v, list, what) { if (list.indexOf(v) < 0) refuse('schema', 'unknown ' + what + ' ' + v); return v; }
function keyOk(k, what) { strOk(k, LIMITS.key, false); if (!KEY_RE.test(k)) refuse('schema', what + ' key'); return k; }
function respKeys(mode) { return (MODES[mode] || MODES.zombie).response; }

// The value of a decision of kind `kind` (staged or committed): its values, or a world lever's number.
function decValueOk(d, value, mode) {
  if (d.values) { if (typeof value !== 'string' || !d.values.some((x) => x.value === value)) refuse('schema', 'decision value'); return; }
  if (d.param) { if (typeof value !== 'number' || !Number.isFinite(value)) refuse('schema', 'lever value'); return; }
  if (value !== undefined) refuse('schema', 'decision takes no value');
}
// A decision's fields against the catalogue and the cell (shared by staged items and decision acts).
function decisionOk(x, cell, mode, committed) {
  const d = DEC_BY[x.kind];
  if (!d) refuse('schema', 'unknown decision ' + x.kind);
  oneOf(x.role, ROLES[cell.kind], 'role');
  if (!(d.cell === 'both' || d.cell === cell.kind) || d.roles.indexOf(x.role) < 0) refuse('schema', 'decision not for this role');
  decValueOk(d, x.value, mode);
  if (d.target === 'home') { if (committed ? x.key !== cell.home : (x.key !== undefined && x.key !== cell.home)) refuse('schema', 'decision target'); }
  else if (d.target === 'other') { keyOk(x.key, 'target'); if (cell.home && x.key === cell.home) refuse('schema', 'request to the home'); }
  else if (x.key !== undefined) refuse('schema', 'decision takes no country');
  if (x.text !== undefined) { if (!d.text) refuse('schema', 'decision takes no text'); strOk(x.text, LIMITS.text, true); }
  if (x.reason !== undefined) strOk(x.reason, LIMITS.long, true);
  if (x.chips !== undefined) { if (!Array.isArray(x.chips) || x.chips.length > CHIP_IDS.length) refuse('schema', 'chips'); x.chips.forEach((c) => oneOf(c, CHIP_IDS, 'chip')); if (new Set(x.chips).size !== x.chips.length) refuse('schema', 'chips repeat'); }
  if (x.conf !== undefined) oneOf(x.conf, CONF_IDS, 'confidence');
  return d;
}
// An inject's parameters (a plan inject, or a live inject act) against the catalogue and the cell.
function injectParamsOk(x, cell, mode) {
  const d = INJ_BY[x.kind];
  if (!d) refuse('schema', 'unknown inject ' + x.kind);
  if (d.cell && d.cell !== cell.kind) refuse('schema', 'inject not for this cell');
  const allowed = new Set(d.needs.concat(d.may));
  for (const f of ['key', 'value', 'n', 'src', 'text']) {
    if (x[f] === undefined) { if (d.needs.indexOf(f) >= 0) refuse('schema', 'inject needs ' + f); continue; }
    if (!allowed.has(f)) refuse('schema', 'inject takes no ' + f);
  }
  if (x.key !== undefined) keyOk(x.key, 'inject');
  if (x.src !== undefined) keyOk(x.src, 'source');
  if (x.text !== undefined) strOk(x.text, LIMITS.text, true);
  if (x.n !== undefined) intIn(x.n, 1, LIMITS.importMax, 'count');
  if (x.kind === 'order') {
    if (typeof x.value !== 'string' || !/^(air|border):(auto|closed|open)$/.test(x.value)) refuse('schema', 'order value');
    if (cell.home && x.key === cell.home) refuse('schema', 'order on the home');
  }
  if (x.kind === 'posture') {
    const m = typeof x.value === 'string' ? /^([A-Za-z]+):(-?[0-9]+(?:\.[0-9]+)?)$/.exec(x.value) : null;
    if (!m || respKeys(mode).indexOf(m[1]) < 0) refuse('schema', 'posture value');
  }
  return d;
}
function audienceOk(a, cell) { if (a !== 'all') oneOf(a, ROLES[cell.kind], 'audience'); return a; }

// The plan's semantic rules (after the schema walk).
function planOk(plan, mode) {
  strOk(plan.title, LIMITS.title, false);
  if (!plan.title.length) refuse('schema', 'title');
  strOk(plan.objectives, LIMITS.long, true);
  const s = plan.scenario;
  keyOk(s.pz, 'patient zero');
  intIn(s.region, 0, 35, 'region');
  intIn(s.seed, 0, 4294967295, 'seed');
  intIn(s.seedCount, 1, LIMITS.seedCountMax, 'seed count');
  strOk(s.code, 64, false);
  const c = plan.cell;
  oneOf(c.kind, ['country', 'international'], 'cell');
  if (c.kind === 'country') keyOk(c.home, 'home'); else if (c.home !== undefined) refuse('schema', 'an international cell has no home');
  const roles = ROLES[c.kind];
  if (c.teams.length !== roles.length) refuse('schema', 'teams');
  c.teams.forEach((tm, j) => { if (tm.role !== roles[j]) refuse('schema', 'team role'); strOk(tm.name, LIMITS.name, false); });
  oneOf(plan.start.rule, ['auto', 'chosen'], 'start rule');
  intIn(plan.start.day, 0, 5000, 'start day');
  if (plan.start.rule === 'auto' && c.kind === 'country') intIn(plan.start.lead, LIMITS.leadMin, LIMITS.leadMax, 'lead');
  else if (plan.start.lead !== undefined) refuse('schema', 'lead');
  intIn(plan.weeks, 1, LIMITS.weeks, 'weeks');
  const ids = new Set();
  for (const x of plan.injects) {
    if (!ID_RE.test(x.id) || ids.has(x.id)) refuse('schema', 'inject id');
    ids.add(x.id);
    intIn(x.week, 1, plan.weeks, 'inject week');
    injectParamsOk(x, c, mode);
    audienceOk(x.audience, c);
    if (x.truth !== undefined) oneOf(x.truth, TRUTH_FLAGS, 'truth flag');
  }
}
const BRANCHES = ['admitted', 'announced', 'neutral'], SRCS = ['own', 'field', 'report'], FORMS = ['weeks', 'neighbours', 'none', 'recent'];
function outOk(o) {
  if (o.why !== undefined) oneOf(o.why, Object.keys(OUT_WHY), 'reason');
  if (o.branch !== undefined) oneOf(o.branch, BRANCHES, 'branch');
  if (o.src !== undefined) oneOf(o.src, SRCS, 'source');
  if (o.form !== undefined) oneOf(o.form, FORMS, 'form');
  if (typeof o.value === 'string') strOk(o.value, 16, false);
}
// The whole record's semantic rules; throws a Refusal. cad: the reporting cadence (7 days).
function recordOk(rec, cad) {
  const mode = modeOf(rec);
  const plan = rec.plan, cell = plan.cell, ses = rec.session;
  planOk(plan, mode);
  oneOf(ses.phase, PHASES, 'phase');
  if (ses.turns.length > LIMITS.turns) refuse('limits', 'turns');
  if (entriesOf(rec) > LIMITS.entries) refuse('limits', 'entries');
  const byInj = new Map(plan.injects.map((x) => [x.id, x]));
  const issued = new Set(), seqs = new Map(), answered = new Set();
  let lastSeq = 0, prev = null;
  const wseq = new Set((ses.withdrawn || []).map((w) => w.act.seq));
  ses.turns.forEach((tn, j) => {
    if (j === 0 ? tn.k !== 1 : tn.k !== prev.k + prev.weeks) refuse('schema', 'turn week');
    if (tn.day !== plan.start.day + cad * (tn.k - 1)) refuse('schema', 'turn day');
    intIn(tn.weeks, 1, LIMITS.maxTurnWeeks, 'turn weeks');
    if (tn.k + tn.weeks - 1 > plan.weeks) refuse('schema', 'turn past the plan');
    if (j < ses.turns.length - 1 && tn.sum === undefined) refuse('schema', 'a played turn has no sum');
    for (const a of tn.acts) {
      if (!(a.seq > lastSeq) || wseq.has(a.seq)) refuse('schema', 'sequence');
      lastSeq = a.seq;
      actOk(a, plan, mode, byInj, issued, seqs, answered);
      seqs.set(a.seq, {a, k: tn.k});
      outOk(a.out);
    }
    prev = tn;
  });
  for (const x of ses.staged) decisionOk(x, cell, mode, false);
  for (const q of ses.queue) { const r = seqs.get(q.seq); if (!r || r.a.t !== 'decision' || DEC_BY[r.a.kind].effect !== 'request') refuse('schema', 'queue'); }
  for (const nt of ses.notes) { intIn(nt.day, 0, 5000, 'note day'); strOk(nt.text, LIMITS.long, true); }
  if (ses.withdrawn) {
    const ks = new Set(ses.turns.map((tn) => tn.k));
    for (const w of ses.withdrawn) {
      if (!ks.has(w.k)) refuse('schema', 'withdrawn week');
      if (w.act.t !== 'decision' || seqs.has(w.act.seq)) refuse('schema', 'withdrawn act');
      const d = decisionOk(w.act, cell, mode, true);
      if (w.act.effect !== d.effect) refuse('effect', 'withdrawn decision effect');
      outOk(w.act.out);
    }
    if (new Set(ses.withdrawn.map((w) => w.act.seq)).size !== ses.withdrawn.length) refuse('schema', 'withdrawn sequence');
  }
  if (ses.end) {
    oneOf(ses.end.why, END_WHY, 'end');
    if (ses.end.day < plan.start.day) refuse('schema', 'end day');
  }
  if (ses.summary && !ses.end) refuse('schema', 'a summary before the end');
  if (ses.summary) {
    if ((cell.kind === 'country') !== !!ses.summary.end.home) refuse('schema', 'summary home');
    for (const r of ses.summary.turns) if ((cell.kind === 'country') !== !!r.home) refuse('schema', 'summary home');
  }
  if (rec.meta) { for (const k of ['saved', 'browser']) if (rec.meta[k] !== undefined) strOk(rec.meta[k], 40, false); if (rec.meta.clock !== undefined) intIn(rec.meta.clock, 0, 1e9, 'clock'); }
}
function actOk(a, plan, mode, byInj, issued, seqs, answered) {
  const cell = plan.cell;
  oneOf(a.t, ['rule', 'inject', 'answer', 'decision'], 'act');
  oneOf(a.effect, ['engine', 'recorded', 'request'], 'effect class');
  const onlyLive = ['audience', 'announced', 'truth'];
  if (a.t !== 'inject' || !a.live) for (const f of onlyLive) if (a[f] !== undefined) refuse('schema', f);
  if (a.t !== 'inject' && a.live !== undefined) refuse('schema', 'live');
  if (a.t !== 'decision' && (a.reason !== undefined || a.chips !== undefined || a.conf !== undefined)) refuse('schema', 'reason');
  if (a.t === 'decision') {
    if (a.id !== undefined) refuse('schema', 'decision id');
    const d = decisionOk(a, cell, mode, true);
    if (a.effect !== d.effect) refuse('effect', 'decision effect');
    return;
  }
  if (a.t === 'inject') {
    if (a.role !== undefined) refuse('schema', 'inject role');
    const d = injectParamsOk(a, cell, mode);
    if (a.live) {
      if (a.live !== true || a.id !== undefined) refuse('schema', 'live inject');
      if (a.audience === undefined || a.announced === undefined) refuse('schema', 'live inject audience');
      audienceOk(a.audience, cell);
      if (a.truth !== undefined) oneOf(a.truth, TRUTH_FLAGS, 'truth flag');
    } else {
      const p = typeof a.id === 'string' ? byInj.get(a.id) : undefined;
      if (!p || issued.has(a.id)) refuse('schema', 'scheduled inject');
      for (const f of ['kind', 'key', 'value', 'n', 'src', 'text']) if (a[f] !== p[f]) refuse('schema', 'scheduled inject ' + f);
      issued.add(a.id);
    }
    if (a.effect !== d.effect) refuse('effect', 'inject effect');
    return;
  }
  // answers and rule answers refer to an earlier request: id "r{seq}"
  const m = typeof a.id === 'string' ? REQ_ID.exec(a.id) : null;
  const req = m ? seqs.get(+m[1]) : undefined;
  if (!req || req.a.t !== 'decision') refuse('schema', 'request reference');
  const r = req.a;
  if (a.key !== r.key || a.role !== r.role) refuse('schema', 'answer target');
  if (answered.has(r.seq)) refuse('schema', 'answered twice');
  answered.add(r.seq);
  if (a.n !== undefined || a.src !== undefined || a.text !== undefined) refuse('schema', 'answer fields');
  if (a.t === 'rule') {
    if (r.kind !== 'req.share' || a.kind !== 'share' || a.value !== undefined) refuse('schema', 'rule answer');
    if (a.effect !== 'recorded') refuse('effect', 'rule effect');
    return;
  }
  if (r.kind !== 'req.close' && r.kind !== 'req.assist') refuse('schema', 'answer to a request the facilitator does not answer');
  oneOf(a.kind, ['agree', 'decline', 'noreply'], 'answer');
  if (a.value !== r.value) refuse('schema', 'answer value');
  const eff = a.kind === 'agree' && r.kind === 'req.close' ? 'engine' : 'recorded';
  if (a.effect !== eff) refuse('effect', 'answer effect');
}
// The engine and world checks (plan §3.10: "engine" and "world"), with an adapter and its world.
function engineOk(rec, ctx) {
  const e = rec.engine;
  if (!MODES[e.mode] || e.exercise !== VERSION) refuse('engine', 'version');
  if (!ctx || !ctx.adapter) return;
  const A = ctx.adapter;
  if (e.mode !== A.mode || e.sim !== A.versions.sim || e.official !== A.versions.official) refuse('engine', 'version');
  if (!ctx.world) return;
  if (e.world !== A.worldId(ctx.world)) refuse('world', 'fingerprint');
  const bad = A.keysOk(ctx.world, rec);
  if (bad) refuse('schema', bad);
}

// --- the text form (plan §3.10)
const WS = /\s/;
function isHi(c) { return c >= 0xD800 && c <= 0xDBFF; }
function isLo(c) { return c >= 0xDC00 && c <= 0xDFFF; }
// Lines of at most `w` characters, never broken beside a whitespace character (JavaScript's \s) or inside a surrogate
// pair; a line is longer only when no break is allowed within it.
function wrapLines(s, w) {
  w = w || LIMITS.lineWidth;
  const out = [], L = s.length;
  const ok = (j) => j > 0 && j < L && !WS.test(s[j - 1]) && !WS.test(s[j]) && !(isHi(s.charCodeAt(j - 1)) && isLo(s.charCodeAt(j)));
  let i = 0;
  while (L - i > w) {
    let cut = -1;
    for (let j = i + w; j > i; j--) if (ok(j)) { cut = j; break; }
    if (cut < 0) for (let j = i + w + 1; j < L; j++) if (ok(j)) { cut = j; break; }
    if (cut < 0) break;
    out.push(s.slice(i, cut));
    i = cut;
  }
  out.push(s.slice(i));
  return out;
}
const EDGE = /^[ \t\r]+|[ \t\r]+$/g;
function stripLine(l) { return l.replace(EDGE, ''); }
function toError(e) {
  if (e instanceof Refusal) return {code: e.code, key: REFUSAL_KEY[e.code], detail: e.detail};
  return {code: 'schema', key: REFUSAL_KEY.schema, detail: String(e && e.message || e)};
}
function textOf(json, check) { return HEADER + '\n' + USE + '\n' + wrapLines(json).join('\n') + '\nCHECK ' + check + '\n'; }
// The entries a record holds (plan §3.10's limit of 600): scheduled injects, acts, withdrawn acts, staged items,
// requests waiting and notes.
function entriesOf(rec) {
  const ses = rec.session;
  let n = rec.plan.injects.length + ses.staged.length + ses.queue.length + ses.notes.length + (ses.withdrawn ? ses.withdrawn.length : 0);
  for (const tn of ses.turns) n += tn.acts.length;
  return n;
}
// The UTF-8 size of a record's text as encode writes it (decode's measure), without validating the record.
function textBytes(rec) { return utf8Length(textOf(canon(rec, 'record', modeOf(rec)), '00000000')); }
// A record's projected size, {entries, bytes}, counted as if its plan ran to the end: every scheduled inject issued, one
// decision committed for each week left (the current week counts until it has a decision staged or committed), every
// staged decision committed (a staged request also answered), every request waiting answered (a share request by a rule
// act), and ROOM.reserve for the sums, the end, the summary and meta. The session refuses room content (staging, a note,
// a live inject, Reopen) that would take it past the limits; what it never refuses (scheduled injects, commits,
// answers, rule answers, Play and the end) uses room already counted, and a bare "No change this week" always fits.
function roomOf(rec) {
  const plan = rec.plan, ses = rec.session, mode = modeOf(rec), turns = ses.turns, last = turns.length ? turns[turns.length - 1] : null;
  let entries = entriesOf(rec), bytes = textBytes(rec) + ROOM.reserve;
  const issued = new Set();
  for (const tn of turns) for (const a of tn.acts) if (a.t === 'inject' && a.id) issued.add(a.id);
  for (const x of plan.injects) if (!issued.has(x.id)) { entries++; bytes += utf8Length(canon(x, 'inject', mode)) + ROOM.inject; }
  let weeks = plan.weeks;
  if (ses.end) weeks = 0;
  else if (last) {
    const after = plan.weeks - (last.sum !== undefined ? last.k + last.weeks - 1 : last.k);
    const open = !last.acts.some((a) => a.t === 'decision') && !ses.staged.length;
    weeks = Math.max(0, after) + (open ? 1 : 0);
  }
  entries += weeks;
  bytes += ROOM.week * weeks;
  for (const x of ses.staged) {
    bytes += ROOM.act;
    if (DEC_BY[x.kind] && DEC_BY[x.kind].effect === 'request') { entries++; bytes += ROOM.act; }
  }
  for (const r of requestState(rec).values()) if (r.state === 'pending') { bytes += ROOM.act; if (r.act.kind === 'req.share') entries++; }
  return {entries, bytes};
}
function roomOk(rec, extraBytes) { const r = roomOf(rec); return r.entries <= LIMITS.entries && r.bytes + (extraBytes || 0) <= LIMITS.bytes; }
// encode(record) → the record's text: the header, the statement, the canonical JSON in lines, and CHECK (FNV-1a 32 over
// the canonical JSON without meta). Throws (err.code) if the record would not decode, its size included.
function encode(rec, cad) {
  const mode = modeOf(rec);
  let text;
  try {
    const json = canon(rec, 'record', mode);
    recordOk(copyOf(rec, 'record', mode), cad || 7);
    text = textOf(json, fnv1a32(canon(withoutMeta(rec), 'record', mode)));
    if (utf8Length(text) > LIMITS.bytes) refuse('limits', 'size');
  } catch (e) {
    const er = toError(e), err = new Error('ZExercise.encode: ' + er.code + (er.detail ? ' (' + er.detail + ')' : ''));
    err.code = er.code;
    throw err;
  }
  return text;
}
// decode(text[, {adapter, world}]) → {record} | {error: {code, key, detail}}.
function decode(text, ctx) {
  try {
    if (typeof text !== 'string') refuse('header');
    if (utf8Length(text) > LIMITS.bytes) refuse('limits', 'size');
    const lines = text.replace(/^\uFEFF/, '').split('\n');
    let h = -1, c = -1, sum = '';
    for (let j = 0; j < lines.length; j++) if (stripLine(lines[j]) === HEADER) { h = j; break; }
    if (h < 0) refuse('header');
    for (let j = lines.length - 1; j > h; j--) {
      const m = /^CHECK ([0-9a-f]{8})$/.exec(stripLine(lines[j]));
      if (m) { c = j; sum = m[1]; break; }
    }
    if (c < 0) refuse('header', 'no CHECK line');
    const body = lines.slice(h + 1, c).join('\n'), i0 = body.indexOf('{'), i1 = body.lastIndexOf('}');
    if (i0 < 0 || i1 < i0) refuse('json');
    const json = body.slice(i0, i1 + 1).split('\n').map(stripLine).join('');
    let obj;
    try { obj = JSON.parse(json); } catch (e) { refuse('json'); }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) refuse('schema', 'record expected');
    if (obj.engine && typeof obj.engine === 'object' && typeof obj.engine.mode === 'string' && !MODES[obj.engine.mode]) refuse('engine', 'mode');
    const mode = modeOf(obj);
    if (canon(obj, 'record', mode) !== json) refuse('canonical');
    if (fnv1a32(canon(withoutMeta(obj), 'record', mode)) !== sum) refuse('check');
    const rec = copyOf(obj, 'record', mode);
    recordOk(rec, ctx && ctx.adapter ? ctx.adapter.cadence : 7);
    engineOk(rec, ctx);
    return {record: rec};
  } catch (e) {
    return {error: toError(e)};
  }
}

// --- plans and records
function nfc(s) { return typeof s === 'string' ? s.normalize('NFC') : s; }
function oneLine(s) { return nfc(String(s == null ? '' : s)).replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, ''); }
function multiLine(s) { return nfc(String(s == null ? '' : s)).replace(/\r\n?/g, '\n'); }
// newPlan(input[, {adapter, world}]) → {plan} | {error}.
function newPlan(input, ctx) {
  try {
    input = input || {};
    const cellIn = input.cell || {}, kind = cellIn.kind === 'international' ? 'international' : 'country';
    const names = cellIn.names || {};
    const teams = ROLES[kind].map((r, j) => {
      const given = cellIn.teams && cellIn.teams[j] && cellIn.teams[j].name;
      return {role: r, name: oneLine(given != null ? given : (names[r] != null ? names[r] : t(ROLE_LABEL[r])))};
    });
    const cell = {kind};
    if (kind === 'country') cell.home = cellIn.home;
    cell.teams = teams;
    const st = input.start || {}, rule = st.rule === 'chosen' ? 'chosen' : 'auto';
    const start = {day: st.day, rule};
    if (rule === 'auto' && kind === 'country') start.lead = st.lead == null ? LIMITS.leadDefault : st.lead;
    const scenario = ctx && ctx.adapter ? ctx.adapter.scenario(ctx.world, input.scenario || {}) : copyOf(input.scenario || {}, 'scenario', 'zombie');
    const injects = (input.injects || []).map((x, j) => {
      const o = {id: x.id != null ? String(x.id) : 'i' + (j + 1), week: x.week, kind: x.kind};
      for (const f of ['key', 'value', 'n', 'src']) if (x[f] !== undefined && x[f] !== null && x[f] !== '') o[f] = x[f];
      if (x.text != null && x.text !== '') o.text = multiLine(x.text);
      o.audience = x.audience || 'all';
      o.announced = x.announced !== false;
      if (x.truth != null) o.truth = x.truth;
      return o;
    });
    const plan = {title: oneLine(input.title != null && input.title !== '' ? input.title : t('planner.exTitleDefault')),
      objectives: multiLine(input.objectives), scenario, cell, start, weeks: input.weeks == null ? 8 : input.weeks,
      disclose: {strain: input.disclose ? input.disclose.strain === true : false, origin: input.disclose ? input.disclose.origin === true : false},
      injects};
    canon(plan, 'plan', 'zombie');
    planOk(plan, 'zombie');
    if (ctx && ctx.adapter && ctx.world) { const bad = ctx.adapter.keysOk(ctx.world, {plan, session: {turns: [], staged: []}}); if (bad) refuse('schema', bad); }
    // the plan's record, run to its end, must fit the record's limits (so Copy plan and every save can encode it)
    const A = ctx && ctx.adapter, v = (s) => (s != null ? String(s) : '00000000');
    const probe = {engine: {mode: 'zombie', sim: v(A && A.versions.sim), official: v(A && A.versions.official), exercise: VERSION, world: '00000000'},
      plan, session: {phase: 'plan', turns: [], staged: [], queue: [], notes: []}};
    if (!roomOk(probe, ROOM.act)) refuse('limits', 'size');
    return {plan};
  } catch (e) {
    return {error: toError(e)};
  }
}
// newRecord(plan, adapter, world[, meta]): a record with an empty session (phase "plan"): "Copy plan" writes it.
function newRecord(plan, adapter, world, meta) {
  const rec = {engine: {mode: adapter.mode, sim: adapter.versions.sim, official: adapter.versions.official, exercise: VERSION, world: adapter.worldId(world)},
    plan: copyOf(plan, 'plan', adapter.mode), session: {phase: 'plan', turns: [], staged: [], queue: [], notes: []}};
  if (meta) rec.meta = copyOf(meta, 'meta', adapter.mode);
  return rec;
}
// planHash(record) or planHash(plan[, engine]): FNV-1a 32 over the canonical engine, scenario, cell kind and home,
// start, weeks and scheduled injects: "the same exercise" for comparison (plan §3.10).
function planHash(x, engine) {
  const plan = x && x.plan ? x.plan : x, eng = x && x.plan ? x.engine : engine, mode = eng && eng.mode ? eng.mode : 'zombie';
  const parts = [eng ? canon(eng, 'engine', mode) : '', canon(plan.scenario, 'scenario', mode), JSON.stringify(plan.cell.kind),
    JSON.stringify(plan.cell.home || ''), canon(plan.start, 'start', mode), String(plan.weeks), canon(plan.injects, ['arr', 'inject'], mode)];
  return fnv1a32(parts.join('|'));
}
function turnsHash(rec) {
  const mode = modeOf(rec), s = rec.session;
  return fnv1a32(canon(s.turns, ['arr', 'turn'], mode) + '|' + (s.end ? canon(s.end, 'end', mode) : ''));
}

// --- the visibility rule (plan §3.15; src/app.js:656-724)
// The zombie mode's rule, mirrored from the page's fogEvents and fogDetectedText (their texts are the page's, so the
// adapter's vocabulary), plus the exercise's own: `outbreak` is never visible.
const ZOMBIE_FOG = deepFreeze({
  never: ['arrival', 'fizzled', 'coverup', 'hideout', 'milestone', 'hiding', 'crossover', 'outbreak'],
  ifAnnounced: ['fallen', 'cleared', 'reinfected', 'reemerged', 'fear', 'learned'],
  regional: ['regionReached', 'regionFallen', 'lastRegion'],
  milestones: [[1e3, '1 thousand'], [1e6, '1 million'], [1e8, '100 million'], [1e9, '1 billion']],
  // the page's zfIndex in fog (src/app.js "One landing, one line"): a detection a flight caused folds in that day's flight
  // into the same country (zombies not all held), and names where it came from
  flightNotice: 'zombieFlight'
});
const ZOMBIE_TEXT = Object.freeze({
  milestone: (label) => `Reported zombie count passes ${label}`,
  firstCases: (address) => `${address}: first cases reported`,
  flight: (name) => `${name} confirms its first cases as zombies walk off a plane`,
  flightFrom: (name, from) => `${name} confirms its first cases as zombies walk off a flight from ${from}`,
  abroad: 'abroad',
  confirms: (name) => `${name} confirms its first cases`
});
// Where a zombie flight came from, as the page's flightFrom words it: the departure airport's city (or name) with its IATA
// code, else the country it left, else "abroad".
function flightFromOf(world, zf, fmt) {
  const d = zf.data || {}, a = d.fromAirport >= 0 ? world.airports[d.fromAirport] : null;
  return a ? (a.city || a.name) + (a.iata ? ' (' + a.iata + ')' : '') : world.keyToIndex.has(d.from) ? fmt.name(d.from) : ZOMBIE_TEXT.abroad;
}
// visibleEvents(events, view, day) → [{e, day, type, key, pri, text, raw}], the dispatches the room saw by `day`, in the
// page's order. view.batch (an exercise hiding the origin, D23): the region dispatches a country's first report releases
// are dropped, so no region stands out for having none (the engine sends none for a country's first region).
function visibleEvents(events, view, day) {
  const R = view.rules || ZOMBIE_FOG, X = view.texts || ZOMBIE_TEXT;
  const never = new Set(R.never), ifAnn = new Set(R.ifAnnounced), regional = new Set(R.regional);
  const cache = new Map();
  const reportsOf = (key) => {
    if (!cache.has(key)) { let r = null; try { r = view.reports(key) || null; } catch (e) { r = null; } cache.set(key, r); }
    return cache.get(key);
  };
  const announcedBy = (key, d) => { const r = key ? reportsOf(key) : null; return !!(r && r.pub && r.pub.length > 0 && r.pub[0] <= d); };
  const release = (key, d) => { const r = reportsOf(key); if (!r || !r.pub) return -1; for (let k = 0; k < r.pub.length; k++) if (r.asOf[k] >= d) return r.pub[k]; return -1; };
  const nameStart = view.nameStart || ((k) => String(k)), address = view.address || ((r) => String(r));
  // A detection caused by a flight (not a leak) hosts the last flight of its day into its country whose zombies were not
  // all held, as the page's zfIndex folds them in fog (events come in day order; arrivals are never seen in fog). The
  // host's text names where the flight came from.
  const host = new Map(), by = new Map(), from = view.flightFrom || (() => X.abroad);
  if (R.flightNotice) for (const e of events) {
    const d = e.data, slot = e.type === R.flightNotice && !(d && (+d.zombies || 0) - (+d.contained || 0) < 0.5) ? 'zf'
      : e.type === 'detected' && d && d.flight && !d.leak ? 'det' : '';
    if (!slot || !e.key) continue;
    const id = e.day + ' ' + e.key, g = by.get(id) || {};
    by.set(id, g);
    g[slot] = e;
    if (g.zf && g.det) host.set(g.det, g.zf);
  }
  const all = [];
  for (let k = 0; k < events.length; k++) {
    const e = events[k];
    if (never.has(e.type)) continue;
    if (regional.has(e.type)) {
      const p = e.key ? release(e.key, e.day) : -1;
      if (p < 0 || (view.batch && p === release(e.key, 0))) continue;
      const raw = e.type === 'regionReached' ? X.firstCases(address(+e.data.region)) : e.text;
      all.push({e, day: p, ord: 1e9 + k, raw, text: raw});
      continue;
    }
    if (ifAnn.has(e.type) && !announcedBy(e.key, e.day)) continue;
    let text = e.text;
    if (host.has(e)) text = X.flightFrom(nameStart(e.key), from(host.get(e)));
    else if (e.type === 'detected' && e.key) {
      const d = e.data || {};
      text = d.leak || d.imported ? e.text : (d.flight ? X.flight(nameStart(e.key)) : X.confirms(nameStart(e.key)));
    }
    all.push({e, day: e.day, ord: k, raw: e.text, text});
  }
  const A = view.active, last = view.last;
  if (A) {
    const M = R.milestones;
    let m = 0;
    for (let d = 0; d <= last && m < M.length; d++) {
      while (m < M.length && A[d] >= M[m][0]) {
        const thr = M[m][0], label = M[m][1], txt = X.milestone(label);
        m++;
        all.push({e: {type: 'officialMilestone', key: null, day: d, pri: 60, text: txt, data: {threshold: thr}}, day: d, ord: 2e9 + m - 1, raw: txt, text: txt});
      }
    }
  }
  all.sort((a, b) => (a.day - b.day) || (a.ord - b.ord));
  const out = [];
  for (const x of all) {
    if (day != null && x.day > day) continue;
    out.push({e: x.e, day: x.day, type: x.e.type, key: x.e.key || null, pri: x.e.pri, text: x.text, raw: x.raw});
  }
  return out;
}

// --- the adapter for engine mode "zombie" (plan §3.2)
// Own copies of frozen codes: ZOfficial.OSTATUS, ZSim.STATUS and ZSim.FLAG.DENYING (P10-7 checks them).
const OS_NONE = 0, OS_NODATA = 3, OS_FALLEN = 4, OS_UNINHABITED = 6;
const ST_CLEAN = 0, ST_HIDDEN = 1, ST_DETECTED = 2, ST_CLEARED = 6;
const F_DENYING = 16;
const CODES = deepFreeze({OSTATUS: {NONE: 0, OUTBREAK: 1, LOCKDOWN: 2, NODATA: 3, FALLEN: 4, CLEARED: 5, UNINHABITED: 6},
  STATUS: {CLEAN: 0, HIDDEN: 1, DETECTED: 2, LOCKDOWN: 3, COLLAPSED: 4, FALLEN: 5, CLEARED: 6, UNINHABITED: 7}, DENYING: 16});
// The world arrays the fingerprint covers (SPEC §3.9), after n, the keys in order, round(W0), nR and the airports' count.
const WORLD_ARRAYS = ['pop0', 'airFrom', 'airTo', 'airPerDay', 'landFrom', 'landTo', 'seaFrom', 'seaTo', 'rPop0'];
// Two significant figures of a whole number, without transcendental functions (the leak's field estimate).
function sig2(x) {
  const r = Math.round(+x || 0);
  if (r <= 0) return 0;
  const digits = String(r).length;
  if (digits <= 2) return r;
  const p = Math.pow(10, digits - 2);
  return Math.round(r / p) * p;
}
function trimZeros(s) { return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s; }

function adapter(ZSim, ZOfficial) {
  if (!ZSim || typeof ZSim.createSim !== 'function' || !ZOfficial || typeof ZOfficial.observe !== 'function')
    throw new Error('ZExercise.adapter: ZSim and ZOfficial are required');
  const PM = ZSim.PARAM_META, keys = PM.map((m) => m.key), mode = 'zombie';
  if (keys.join(',') !== MODES.zombie.params.join(',')) throw new Error('ZExercise.adapter: the engine\'s parameters differ from the record format\'s');
  const META = Object.create(null);
  PM.forEach((m) => { META[m.key] = m; });
  const CAD = ZOfficial.CONSTANTS.CADENCE;
  const ids = new WeakMap();

  // ------------------------------------------------ world helpers (world reads only)
  const idxOf = (world, key) => { const j = world.keyToIndex.get(key); return j == null ? -1 : j; };
  function mustIdx(world, key) {
    const j = idxOf(world, key);
    if (j < 0 || !world.inhabited[j]) throw new Error('ZExercise: unknown or uninhabited country ' + key);
    return j;
  }
  // The page's isSplit, defRegion and startRegion (src/app.js:384-407): the start region of a run in country i.
  function splitOf(world, i) { const NR = world.nR > 0 && world.rFirst && world.split && world.rName ? world.nR : 0; return !!(NR && i >= 0 && world.split && world.split[i] === 1); }
  function rCount(world, i) { return splitOf(world, i) ? world.rFirst[i + 1] - world.rFirst[i] : 0; }
  function defRegion(world, i) {
    if (!splitOf(world, i)) return 0;
    const k = world.split && world.split[i] === 1 && world.rDefault ? world.rDefault[i] - world.rFirst[i] : 0;
    return Number.isInteger(k) && k >= 0 && k < rCount(world, i) ? k : 0;
  }
  function startRegion(world, i, region) {
    if (!splitOf(world, i)) return 0;
    return Number.isInteger(region) && region >= 0 && region < rCount(world, i) ? region : defRegion(world, i);
  }
  function nearest(m, v) {
    let best = 0, bd = Infinity;
    for (let k = 0; k < m.steps.length; k++) { const d = Math.abs(m.steps[k] - v); if (d < bd) { bd = d; best = k; } }
    return m.steps[best];
  }
  function onStep(key, v) { const m = META[key]; return !!m && typeof v === 'number' && m.steps.indexOf(v) >= 0; }
  function leverLabel(m, v) {
    const k = m.steps.indexOf(v);
    if (m.labels && k >= 0) return m.labels[k];
    return '×' + trimZeros((+v).toFixed(m.decimals));
  }

  const A = {
    mode,
    versions: Object.freeze({sim: ZSim.VERSION, official: ZOfficial.VERSION}),
    cadence: CAD,
    paramKeys: Object.freeze(keys.slice()),
    responseKeys: Object.freeze(PM.filter((m) => m.group === 'response').map((m) => m.key)),
    codes: CODES,
    fog: Object.freeze({rules: ZOMBIE_FOG, texts: ZOMBIE_TEXT}),
    vocab: Object.freeze({activeKey: 'vocab.active'}),

    // The world fingerprint (8 hex), cached per world.
    worldId(world) {
      if (ids.has(world)) return ids.get(world);
      let h = fnvStr(0x811c9dc5, world.n + '|' + world.countries.map((c) => c.key).join(',') + '|' + Math.round(world.W0) + '|' +
        (world.nR || 0) + '|' + (world.airports ? world.airports.length : 0) + '|');
      for (const name of WORLD_ARRAYS) {
        const a = world[name];
        h = fnvStr(h, name + ':' + (a ? a.length : -1) + '|');
        if (!a) continue;
        if (a instanceof Float64Array || a instanceof Float32Array) for (let k = 0; k < a.length; k++) h = fnvF64(h, a[k]);
        else for (let k = 0; k < a.length; k++) h = fnvI32(h, a[k] | 0);
      }
      const id = hex8(h);
      ids.set(world, id);
      return id;
    },

    // The record's scenario from {pz, region?, seed, seedCount?, params}: the region resolved as the page's seedOpts does
    // (an index within the country), each parameter on its step, the code from ZSim.encode. Throws for a bad input.
    scenario(world, input) {
      const pz = input.pz != null ? input.pz : input.patientZero;
      const i = mustIdx(world, pz);
      const params = {};
      for (const k of keys) {
        const v = input.params ? +input.params[k] : NaN;
        if (!Number.isFinite(v)) throw new Error('ZExercise: scenario parameter ' + k + ' is missing');
        params[k] = nearest(META[k], v);
      }
      const seed = input.seed == null ? 1 : (+input.seed) >>> 0;
      const region = startRegion(world, i, input.region);
      const seedCount = input.seedCount == null ? 5 : Math.max(1, Math.min(LIMITS.seedCountMax, Math.round(+input.seedCount) || 5));
      const code = ZSim.encode({patientZero: pz, params, seed, region: splitOf(world, i) ? region : undefined}, world);
      return {pz, region, seed, seedCount, params, code};
    },

    // A record's (or {plan, session}'s) countries exist and are inhabited, its scenario code and region match, its lever
    // values sit on their steps: null, or what is wrong.
    // Whether `key` names a country of this world that is inhabited (world reads only): every country a record names
    // must be one (keysOk), so the session checks targets and sources with it before it stages or applies anything.
    countryOk(world, key) { if (typeof key !== 'string') return false; const j = idxOf(world, key); return j >= 0 && !!world.inhabited[j]; },
    keysOk(world, rec) {
      const plan = rec.plan, s = plan.scenario, bad = (k) => !A.countryOk(world, k);
      if (bad(s.pz)) return 'patient zero';
      const i = idxOf(world, s.pz);
      if (s.region !== startRegion(world, i, s.region) || (!splitOf(world, i) && s.region !== 0)) return 'region';
      for (const k of keys) if (!onStep(k, s.params[k])) return 'parameter ' + k;
      let code;
      try { code = ZSim.encode({patientZero: s.pz, params: s.params, seed: s.seed, region: splitOf(world, i) ? s.region : undefined}, world); } catch (e) { return 'scenario'; }
      if (code !== s.code) return 'scenario code';
      if (plan.cell.home !== undefined && bad(plan.cell.home)) return 'home';
      const lever = (kind, v) => { const d = DEC_BY[kind]; return d && d.param && !onStep(d.param, v); };
      const posture = (v) => { const m = /^([A-Za-z]+):(.+)$/.exec(v); return !m || !onStep(m[1], +m[2]); };
      for (const x of plan.injects) {
        if ((x.key !== undefined && bad(x.key)) || (x.src !== undefined && bad(x.src))) return 'inject country';
        if (x.kind === 'posture' && posture(x.value)) return 'posture value';
      }
      const ses = rec.session || {turns: [], staged: []};
      const acts = [];
      for (const tn of ses.turns || []) for (const a of tn.acts) acts.push(a);
      for (const w of ses.withdrawn || []) acts.push(w.act);
      for (const a of acts.concat(ses.staged || [])) {
        if ((a.key !== undefined && bad(a.key)) || (a.src !== undefined && bad(a.src))) return 'country';
        if (a.t !== 'inject' && lever(a.kind, a.value)) return 'lever value';
        if (a.t === 'inject' && a.kind === 'posture' && posture(a.value)) return 'posture value';
      }
      return null;
    },

    // The decisions of a role (plan §3.6): [{kind, labelKey, helpKey, effect, target, text, param?, values}]; world levers'
    // values and labels come from PARAM_META, and military is never a team lever.
    levers(cellKind, role) {
      return DECISIONS.filter((d) => (d.cell === 'both' || d.cell === cellKind) && d.roles.indexOf(role) >= 0).map((d) => {
        const o = {kind: d.kind, labelKey: d.labelKey, helpKey: d.helpKey, effect: d.effect, target: d.target || null, text: !!d.text};
        if (d.values) o.values = d.values.map((x) => ({value: x.value, labelKey: x.labelKey}));
        if (d.param) { const m = META[d.param]; o.param = d.param; o.values = m.steps.map((v) => ({value: v, label: leverLabel(m, v)})); }
        return o;
      });
    },

    // Whether this scenario and cell support a decision, an inject or the ministry's own count ("own"): {ok, reasonKey}.
    supports(kind, ctx) {
      ctx = ctx || {};
      const cellKind = ctx.cell && ctx.cell.kind ? ctx.cell.kind : ctx.cell, p = ctx.params || ctx.hooks || {};
      if (kind === 'military') return {ok: false, reasonKey: 'unsupported.military'};
      const d = DEC_BY[kind], inj = INJ_BY[kind];
      if (d && cellKind && !(d.cell === 'both' || d.cell === cellKind)) return {ok: false, reasonKey: 'unsupported.cell'};
      if (inj && inj.cell && cellKind && inj.cell !== cellKind) return {ok: false, reasonKey: 'unsupported.cell'};
      if ((kind === 'public' || kind === 'coverup') && p.denial === false) return {ok: false, reasonKey: 'unsupported.denial'};
      if (kind === 'own' && (p.responses === false || p.ownFigures === false)) return {ok: false, reasonKey: 'unsupported.own'};
      return {ok: true, reasonKey: null};
    },

    // A run as the page starts one (src/app.js:5614-5623, :5701): createSim(history), seedOutbreak with seedOpts' region,
    // the observer. opts: {hooks: {responses, denial, ownFigures} (rehearsal only), observe: false}.
    start(world, scenario, opts) {
      opts = opts || {};
      const i = mustIdx(world, scenario.pz), params = {};
      for (const k of keys) params[k] = scenario.params[k];
      if (opts.hooks) for (const h of ['responses', 'denial', 'ownFigures']) if (opts.hooks[h] === false) params[h] = false;
      const sim = ZSim.createSim(world, params, scenario.seed >>> 0, {history: true});
      sim.seedOutbreak(scenario.pz, scenario.seedCount || 5, splitOf(world, i) ? {region: startRegion(world, i, scenario.region)} : undefined);
      const obs = opts.observe === false ? null : ZOfficial.observe(sim);
      return {sim, obs};
    },
    // One day, as the page's stepLive: step(1), then the observer samples.
    step(sim, obs) { const ok = sim.step(1); if (obs) obs.sample(); return ok; },
    // {day, outcome: {type, day} | null, maxDays}.
    now(sim) { const o = sim.outcome; return {day: sim.day, outcome: o ? {type: o.type, day: o.day} : null, maxDays: sim.params.maxDays}; },
    clone(sim, obs) { const s2 = sim.clone(); return {sim: s2, obs: obs ? obs.clone(s2) : null}; },

    // Applies one act (plan §3.6–§3.8) at the boundary, after the day's step and sample;
    apply(sim, obs, act, ctx) {
      const cell = (ctx && ctx.cell) || {}, world = sim.world, kind = act.kind;
      if (act.t === 'decision') {
        const d = DEC_BY[kind];
        if (!d || d.effect !== 'engine') return {};
        if (sim.outcome) return {applied: false, why: 'ended'};
        if (kind === 'public') return gated(sim, obs, act.key, 'delay', false);
        if (kind === 'air' || kind === 'border') { mustIdx(world, act.key); sim.setOverride(act.key, {[kind]: act.value}); return {applied: true}; }
        const p = sim.setParams({[d.param]: act.value});
        return {applied: true, value: p[d.param]};
      }
      if (act.t === 'answer') {
        if (act.kind !== 'agree' || !act.value) return {};
        if (sim.outcome) return {applied: false, why: 'ended'};
        mustIdx(world, act.key);
        sim.setOverride(act.key, {[act.value]: 'closed'});
        return {applied: true};
      }
      if (act.t === 'rule') {
        const i = mustIdx(world, act.key), day = sim.day, a = sim.state.announceDay[i];
        if (!(a >= 0 && a <= day)) return {shared: false};
        if (sim._knPub && sim._knPub[i] >= 0) return {shared: true, n: Math.round(sim._knAct[i]), asOf: sim._knAsOf[i], src: 'own'};
        const v = obs.view(day);
        return {shared: true, n: Math.round(v.active[i]), asOf: v.asOf[i], src: 'report'};
      }
      // injects
      switch (kind) {
        case 'news': return {};
        case 'leak': {
          const i = mustIdx(world, act.key), day = sim.day;
          if (sim._knPub && sim._knPub[i] >= 0) return {fig: Math.round(sim._knAct[i]), asOf: sim._knAsOf[i], src: 'own'};
          const v = sim.dayView(day);
          return {fig: sig2(v.E[i] + v.Z[i]), asOf: day, src: 'field'};
        }
        case 'silence': {
          const i = mustIdx(world, act.key), day = sim.day, v = obs.view(day);
          if (v.status[i] === OS_NONE) {
            let k = 0;
            const seen = new Set();
            for (let e = world.landFrom[i]; e < world.landFrom[i + 1]; e++) {
              const j = world.landTo[e];
              if (j === i || seen.has(j)) continue;
              seen.add(j);
              if (v.status[j] !== OS_NONE && v.status[j] !== OS_UNINHABITED) k++;
            }
            return k > 0 ? {form: 'neighbours', k} : {form: 'none'};
          }
          const pub = v.pub[i], weeks = pub >= 0 ? Math.floor((day - pub) / CAD) : 0;
          return weeks >= 2 ? {form: 'weeks', weeks, pub} : {form: 'recent', pub};
        }
        case 'order': {
          const m = /^(air|border):(auto|closed|open)$/.exec(act.value);
          if (cell.home && act.key === cell.home) return {applied: false, why: 'home'};
          if (sim.outcome) return {applied: false, why: 'ended'};
          mustIdx(world, act.key);
          const next = sim.setOverride(act.key, {[m[1]]: m[2]});
          return {applied: true, value: next[m[1]]};
        }
        case 'posture': {
          const m = /^([A-Za-z]+):(.+)$/.exec(act.value);
          if (cell.kind === 'international') return {applied: false, why: 'cell'};
          if (sim.outcome) return {applied: false, why: 'ended'};
          const p = sim.setParams({[m[1]]: +m[2]});
          return {applied: true, value: p[m[1]]};
        }
        case 'import': {
          if (sim.outcome) return {applied: false, why: 'ended'};
          mustIdx(world, act.key);
          const before = sim.events.length;
          sim.seedOutbreak(act.key, act.n);
          const ev = sim.events, applied = ev.length > before && ev[ev.length - 1].type === 'outbreak';
          if (applied && obs) obs.sample();
          return applied ? {applied: true} : {applied: false, why: 'empty'};
        }
        case 'coverup': return gated(sim, obs, act.key, 'leak', true);
        default: throw new Error('ZExercise: unknown act kind ' + kind);
      }
    },

    // One country's official figures on a day (observer only): {status, flags, cases, deaths, active, asOf, pub, first}.
    official(sim, obs, key, day) {
      const i = mustIdx(sim.world, key), d = day == null ? obs.lastDay : day, v = obs.view(d);
      let first = -1;
      try { const r = obs.reports(key); if (r.pub.length && r.pub[0] <= d) first = r.pub[0]; } catch (e) { first = -1; }
      return {status: v.status[i], flags: v.flags[i], cases: Math.round(v.cases[i]), deaths: Math.round(v.deaths[i]), active: Math.round(v.active[i]),
        asOf: v.asOf[i], pub: v.pub[i], first};
    },
    // What a Country cell may do now: go public (its ministry has confirmed cases, its government has not announced) and
    // give orders (unless officially No data or Fallen). → {public, orders}: {ok, reasonKey}.
    gate(sim, obs, cell, publicOnly) {
      const out = {public: {ok: false, reasonKey: 'unsupported.cell'}, orders: {ok: false, reasonKey: 'unsupported.cell'}};
      if (!cell || cell.kind !== 'country') return out;
      const i = mustIdx(sim.world, cell.home), st = obs.view(obs.lastDay).status[i];
      out.orders = st === OS_NODATA || st === OS_FALLEN ? {ok: false, reasonKey: 'desk.lost'} : {ok: true, reasonKey: null};
      if (!publicOnly && sim.params.denial === false) out.public = {ok: false, reasonKey: 'unsupported.denial'};
      else if (st !== OS_NONE) out.public = {ok: false, reasonKey: 'dec.public.announced'};
      else if (sim._knPub && !(sim._knPub[i] >= 0)) out.public = {ok: false, reasonKey: 'dec.public.noCases'};
      else out.public = {ok: true, reasonKey: null};
      return out;
    },

    // The public facts of a day (plan §3.5): observer views and reports, visibleEvents without `outbreak`, day, world, and
    // a Country cell's own count (the home's _kn* only). ctx: {cell, since (default day − 7), fmt, hideOrigin (default
    // true: visibleEvents' batch rule)}.
    pub(sim, obs, day, ctx) {
      ctx = ctx || {};
      const cell = ctx.cell || {}, world = sim.world, fmt = fmtOf(ctx.fmt);
      const d = day == null ? obs.lastDay : Math.min(day, obs.lastDay), since = ctx.since == null ? d - CAD : ctx.since;
      const W = obs.world, n = world.n;
      const wrow = (t) => ({reporting: Math.round(W.reporting[t]), cases: Math.round(W.cases[t]), deaths: Math.round(W.deaths[t]),
        active: Math.round(W.active[t]), noData: Math.round(W.noData[t]), knownFallen: Math.round(W.knownFallen[t])});
      const row = (v, j) => ({key: world.countries[j].key, status: v.status[j], flags: v.flags[j], cases: Math.round(v.cases[j]),
        deaths: Math.round(v.deaths[j]), active: Math.round(v.active[j]), asOf: v.asOf[j], pub: v.pub[j]});
      const res = {day: d, since, cell: cell.kind || null, world: wrow(d), worldPrev: since >= 0 ? wrow(since) : null,
        home: null, homePrev: null, own: null, gate: null, top: [], partners: [], news: []};
      const v = obs.view(d);
      const order = [];
      for (let j = 0; j < n; j++) if (v.pub[j] >= 0 && v.status[j] !== OS_UNINHABITED) order.push(j);
      order.sort((a, b) => (v.active[b] - v.active[a]) || (a - b));
      res.top = order.slice(0, 5).map((j) => row(v, j));
      let hi = -1;
      if (cell.kind === 'country') {
        hi = mustIdx(world, cell.home);
        res.home = row(v, hi);
        res.partners = A.partners(world, cell.home).map((p) => { const r = row(v, world.keyToIndex.get(p.key)); r.kind = p.kind; return r; });
        if (!sim._knPub) res.own = {off: true};
        else if (d !== obs.lastDay) res.own = null;
        else if (!(sim._knPub[hi] >= 0)) res.own = {none: true};
        else res.own = {act: Math.round(sim._knAct[hi]), asOf: sim._knAsOf[hi], pub: sim._knPub[hi]};
        res.gate = d === obs.lastDay ? A.gate(sim, obs, cell, true) : null;
      }
      const view = {reports: (key) => obs.reports(key), active: W.active, last: obs.lastDay, nameStart: fmt.nameStart, address: fmt.address,
        flightFrom: (zf) => flightFromOf(world, zf, fmt), batch: ctx.hideOrigin !== false};
      res.news = visibleEvents(sim.events, view, d).filter((x) => x.day > since)
        .map((x) => ({day: x.day, type: x.type, key: x.key, pri: x.pri, text: x.text}));
      if (hi >= 0 && since >= 0) res.homePrev = row(obs.view(since), hi);
      // the changes since the previous boundary, as the brief shows them (so every number it shows is here)
      res.change = {home: res.home && res.homePrev && res.home.pub >= 0 && res.homePrev.pub >= 0
        ? {cases: res.home.cases - res.homePrev.cases, deaths: res.home.deaths - res.homePrev.deaths, active: res.home.active - res.homePrev.active} : null,
        world: res.worldPrev ? {cases: res.world.cases - res.worldPrev.cases, deaths: res.world.deaths - res.worldPrev.deaths} : null};
      return res;
    },

    // The truth about one country now or on a past day (history rows): facilitator views, rehearsal and the report
    // only. plannedDay (_annAt) is read here alone, and only for the current day.
    truth(sim, obs, key, day) {
      const world = sim.world, i = mustIdx(world, key), st = sim.state, cur = day == null || day >= sim.day;
      let status, flags, act, victims, dead;
      if (cur) {
        status = st.status[i]; flags = st.flags[i]; act = st.E1[i] + st.E2[i] + st.Z[i];
        victims = world.pop0[i] - st.S[i] - st.R[i]; dead = st.C[i] + st.X[i];
      } else {
        const v = sim.dayView(day);
        status = v.status[i]; flags = v.flags[i]; act = v.E[i] + v.Z[i]; victims = world.pop0[i] - v.S[i] - v.R[i]; dead = v.D[i];
      }
      const ov = sim.overrides.get(key);
      return {key, day: cur ? sim.day : day, status, denying: (flags & F_DENYING) !== 0, act: Math.round(act), victims: Math.round(Math.max(0, victims)),
        dead: Math.round(dead), firstDay: st.firstDay[i], detectDay: st.detectDay[i], announceDay: st.announceDay[i], fallDay: st.fallDay[i],
        airDay: st.airDay[i], borderDay: st.borderDay[i], via: st.via[i], plannedDay: cur ? sim._annAt[i] : -1,
        orders: {air: ov ? ov.air : 'auto', border: ov ? ov.border : 'auto'}};
    },
    // Every country denying now (Truth now).
    denying(sim) { const out = [], st = sim.state, w = sim.world; for (let i = 0; i < w.n; i++) if (st.flags[i] & F_DENYING) out.push(w.countries[i].key); return out; },
    // Whether a scheduled inject would apply today (Truth now, the run sheet, rehearsal;
    check(sim, obs, inj, ctx) {
      const cell = (ctx && ctx.cell) || {}, world = sim.world;
      if (sim.outcome) return {ok: false, reasonKey: 'tn.ended'};
      if (inj.kind === 'order' && cell.home && inj.key === cell.home) return {ok: false, reasonKey: 'fac.orderHome'};
      if (inj.kind === 'posture' && cell.kind === 'international') return {ok: false, reasonKey: 'unsupported.cell'};
      if (inj.kind === 'coverup') {
        const i = mustIdx(world, inj.key);
        if (sim._denying(i)) return {ok: true, reasonKey: null};
        return obs.view(obs.lastDay).status[i] !== OS_NONE ? {ok: false, reasonKey: 'inj.coverup.announced'} : {ok: false, reasonKey: 'tn.notCovering'};
      }
      if (inj.kind === 'import') { const i = mustIdx(world, inj.key); if (!(sim.state.S[i] >= 1)) return {ok: false, reasonKey: 'tn.empty'}; }
      return {ok: true, reasonKey: null};
    },
    // The week's row for the summary and the after-action report (rounded): what the room saw against the truth.
    snap(sim, obs, cell) {
      const world = sim.world, st = sim.state, d = sim.day, v = obs.view(d), W = obs.world, n = world.n;
      let victims = 0, asOf = -1;
      for (let i = 0; i < n; i++) {
        if (!world.inhabited[i]) continue;
        const x = world.pop0[i] - st.S[i] - st.R[i];
        if (x > 0) victims += x;
        if (v.pub[i] >= 0 && v.asOf[i] > asOf) asOf = v.asOf[i];
      }
      const row = {world: {rep: Math.round(W.cases[d]), victims: Math.round(victims), asOf, reporting: Math.round(W.reporting[d])}};
      if (cell && cell.kind === 'country') {
        const i = mustIdx(world, cell.home);
        const h = {rep: Math.round(v.active[i]), asOf: v.asOf[i]};
        if (sim._knPub && sim._knPub[i] >= 0) { h.own = Math.round(sim._knAct[i]); h.ownAsOf = sim._knAsOf[i]; }
        h.act = Math.round(st.E1[i] + st.E2[i] + st.Z[i]);
        h.victims = Math.round(Math.max(0, world.pop0[i] - st.S[i] - st.R[i]));
        h.status = v.status[i];
        h.tstatus = st.status[i];
        row.home = h;
      }
      return row;
    },
    // The end facts for the summary: the home's victims, true status, closure days and announcement day;
    endFacts(sim, obs, cell) {
      const row = A.snap(sim, obs, cell), out = {world: {victims: row.world.victims}};
      if (cell && cell.kind === 'country') {
        const i = mustIdx(sim.world, cell.home), st = sim.state;
        out.home = {victims: row.home.victims, status: st.status[i], airDay: st.airDay[i], borderDay: st.borderDay[i], publicDay: st.announceDay[i]};
      }
      return out;
    },
    // Rehearsal facts (plan §3.11): the first official report anywhere, the home's stamps, the outcome.
    facts(sim, obs, home) {
      const R = obs.world.reporting, last = obs.lastDay;
      let first = -1;
      for (let d = 0; d <= last; d++) if (R[d] > 0) { first = d; break; }
      const o = sim.outcome, out = {firstReport: first, day: sim.day, outcome: o ? {type: o.type, day: o.day} : null, home: null};
      if (home) {
        const i = mustIdx(sim.world, home), st = sim.state;
        out.home = {key: home, first: st.firstDay[i], detect: st.detectDay[i], announce: st.announceDay[i], fall: st.fallDay[i]};
      }
      return out;
    },
    reveal(sim, obs) { return obs.reveal(); },
    // The home's 10 busiest air partners (both directions), then its land and link neighbours, then its sea neighbours.
    partners(world, key) {
      const i = mustIdx(world, key), out = [], vol = new Map();
      const add = (j, x) => { if (j !== i && world.inhabited[j]) vol.set(j, (vol.get(j) || 0) + x); };
      for (let e = world.airFrom[i]; e < world.airFrom[i + 1]; e++) add(world.airTo[e], world.airPerDay[e]);
      for (let j = 0; j < world.n; j++) if (j !== i) for (let e = world.airFrom[j]; e < world.airFrom[j + 1]; e++) if (world.airTo[e] === i) add(j, world.airPerDay[e]);
      [...vol.entries()].sort((a, b) => (b[1] - a[1]) || (a[0] - b[0])).slice(0, 10).forEach(([j]) => out.push({key: world.countries[j].key, kind: 'air'}));
      const list = (from, to, kind) => {
        if (!from || !to) return;
        const seen = new Set();
        for (let e = from[i]; e < from[i + 1]; e++) { const j = to[e]; if (j !== i && !seen.has(j) && world.inhabited[j]) { seen.add(j); out.push({key: world.countries[j].key, kind}); } }
      };
      list(world.landFrom, world.landTo, 'land');
      list(world.seaFrom, world.seaTo, 'sea');
      return out;
    },
    // The per-turn sum (plan §3.10): FNV-1a 32 over the little-endian Float64 bytes of the day's history humans, bitten,
    // zombies, dead, announced and denying, the official world cases and deaths, and the event count.
    sum(sim, obs) {
      const d = sim.day, h = sim.history, W = obs ? obs.world : null;
      let x = 0x811c9dc5;
      for (const v of [h.humans[d], h.bitten[d], h.zombies[d], h.dead[d], h.announced[d], h.denying[d], W ? W.cases[d] : 0, W ? W.deaths[d] : 0, sim.events.length]) x = fnvF64(x, v);
      return hex8(x);
    }
  };
  // The gated private sequence (plan D4): _denying, then _announce(i, cause), _writeRow() and the same-day sample.
  function gated(sim, obs, key, cause, coverup) {
    const i = mustIdx(sim.world, key);
    if (sim.outcome) return {applied: false, why: 'ended'};
    if (sim._denying(i)) {
      sim._announce(i, cause);
      sim._writeRow();
      if (obs) obs.sample();
      return coverup ? {applied: true, branch: 'admitted'} : {applied: true};
    }
    if (coverup) return obs && obs.view(sim.day).status[i] !== OS_NONE ? {applied: false, branch: 'announced'} : {applied: false, branch: 'neutral'};
    return {applied: false, why: sim.state.announceDay[i] >= 0 ? 'announced' : 'noCases'};
  }
  return Object.freeze(A);
}

// --- replay (plan §3.10)
function isRequest(a) { return a && a.t === 'decision' && DEC_BY[a.kind] && DEC_BY[a.kind].effect === 'request'; }
function sameOut(a, b) { return canon(a || {}, 'out', 'zombie') === canon(b || {}, 'out', 'zombie'); }
// replayer(adapter, world, record, opts) → {step(maxDays) → done, done(), result()}: the replay in slices (the page runs
// it with runSliced's pattern).
function replayer(A, world, rec, opts) {
  opts = opts || {};
  const cf = typeof opts.skip === 'function', plan = rec.plan, ses = rec.session, ctx = {cell: plan.cell};
  const res = {sim: null, obs: null, turns: [], end: null, endFacts: null, divergence: null, changed: [], reached: {turn: 0, day: -1}};
  const gen = run();
  let finished = false;
  function* stepTo(day) {
    while (A.now(res.sim).day < day && !A.now(res.sim).outcome) {
      A.step(res.sim, res.obs);
      if (opts.onStep) opts.onStep(res.sim, res.obs);
      yield 1;
    }
  }
  function diverge(turn, seq) { res.divergence = {turn, seq}; }
  function* run() {
    const r0 = A.start(world, plan.scenario, {observe: opts.observe, hooks: opts.hooks});
    res.sim = r0.sim; res.obs = r0.obs;
    yield* stepTo(plan.start.day);
    const turns = ses.turns;
    for (let j = 0; j < turns.length; j++) {
      const tn = turns[j];
      if (opts.toTurn != null && tn.k > opts.toTurn) break;
      const now = A.now(res.sim);
      if (now.day !== tn.day) {
        if (!cf) { diverge(tn.k, 'day'); return; }
        if (now.outcome) break;
        yield* stepTo(tn.day);
        if (A.now(res.sim).day !== tn.day) break;
      }
      for (const a of tn.acts) {
        if (cf && opts.skip(a)) continue;
        if (!cf && opts.toSeq != null && a.seq >= opts.toSeq) return;
        const out = A.apply(res.sim, res.obs, a, ctx);
        if (!sameOut(out, a.out)) {
          if (!cf) { diverge(tn.k, a.seq); return; }
          res.changed.push({turn: tn.k, seq: a.seq, id: a.id, kind: a.kind, key: a.key, was: a.out, now: out});
        }
      }
      res.reached = {turn: tn.k, day: tn.day};
      // a played turn's row and sum are taken when Play was pressed, after all its acts;
      if ((tn.sum !== undefined || ses.end) && res.obs) res.turns.push({k: tn.k, day: tn.day, row: A.snap(res.sim, res.obs, plan.cell)});
      if (tn.sum !== undefined && !cf && A.sum(res.sim, res.obs) !== tn.sum) { diverge(tn.k, 'sum'); return; }
      if (opts.toTurn != null && tn.k === opts.toTurn) return;
      // a turn without a sum is the last one (recordOk): unplayed, or ended there by the facilitator (End now), whose
      // end checks below still apply
      if (tn.sum === undefined) break;
      // a counterfactual stops on the exercise's end day too, so its figures are of that day (an exercise that ended on
      // its outcome inside a turn of several weeks; one that reaches its own outcome earlier keeps that day's figures)
      const to = tn.day + A.cadence * tn.weeks;
      yield* stepTo(cf && ses.end ? Math.min(to, ses.end.day) : to);
    }
    if (ses.end && opts.toTurn == null) {
      if (!cf) {
        if (A.now(res.sim).day !== ses.end.day || A.sum(res.sim, res.obs) !== ses.end.sum) { diverge(lastK(ses), 'end'); return; }
      }
      if (res.obs) { res.end = A.snap(res.sim, res.obs, plan.cell); res.endFacts = A.endFacts(res.sim, res.obs, plan.cell); }
      if (!cf && ses.summary && res.obs) {
        const want = canon(ses.summary, 'summary', modeOf(rec)), got = canon(summaryOf(rec, res.turns, res.endFacts), 'summary', modeOf(rec));
        if (want !== got) { diverge(lastK(ses), 'summary'); return; }
      }
    }
  }
  return {
    step(maxDays) {
      if (finished) return true;
      let k = 0;
      for (;;) {
        const r = gen.next();
        if (r.done) { finished = true; return true; }
        if (++k >= (maxDays || Infinity)) return false;
      }
    },
    done() { return finished; },
    result() { return res; }
  };
}
function lastK(ses) { return ses.turns.length ? ses.turns[ses.turns.length - 1].k : 0; }
function replay(A, world, rec, opts) { const r = replayer(A, world, rec, opts); r.step(Infinity); return r.result(); }
// Skip rules for the after-action report's counterfactuals: the baseline keeps only the injects;
const SKIP_BASELINE = (a) => a.t === 'decision' || a.t === 'answer' || a.t === 'rule';
function skipOne(seq) { return (a) => a.seq === seq; }
// The summary written at the reveal (plan D24): one row per turn that has one, and the end facts.
function summaryOf(rec, turns, endFacts) {
  const country = rec.plan.cell.kind === 'country';
  const rows = turns.map((x) => {
    const o = {k: x.k};
    if (country) { const h = x.row.home, s = {rep: h.rep, asOf: h.asOf}; if (h.own !== undefined) s.own = h.own; s.act = h.act; s.victims = h.victims; o.home = s; }
    o.world = {rep: x.row.world.rep, victims: x.row.world.victims};
    return o;
  });
  const end = {};
  if (country) end.home = Object.assign({}, endFacts.home);
  end.world = {victims: endFacts.world.victims};
  return {turns: rows, end};
}

// --- the session (plan §3.3, §3.5–§3.8)
// requestState(record) → Map(seq → {act, k, answer: act | null, state: "pending" | "answered" | "lapsed"}) for every
// committed request.
function requestState(rec) {
  const out = new Map(), turns = rec.session.turns, phase = rec.session.phase;
  const committed = (j) => j < turns.length && (j < turns.length - 1 || turns[j].sum !== undefined || phase === 'ready' || phase === 'play' ||
    phase === 'reveal' || phase === 'review') && turns[j].acts.some((a) => a.t === 'decision');
  turns.forEach((tn, j) => {
    for (const a of tn.acts) {
      if (isRequest(a)) out.set(a.seq, {act: a, k: tn.k, j, answer: null, state: 'pending'});
      if ((a.t === 'answer' || a.t === 'rule') && REQ_ID.test(a.id || '')) { const r = out.get(+REQ_ID.exec(a.id)[1]); if (r) { r.answer = a; r.state = 'answered'; } }
    }
  });
  for (const r of out.values()) if (r.state === 'pending' && r.act.kind !== 'req.share' && committed(r.j + 1)) r.state = 'lapsed';
  return out;
}
// session(adapter, world, record, run[, {turns, end}]) → the driver of a live exercise.
function session(A, world, rec, run, prior) {
  const plan = rec.plan, cell = plan.cell, ses = rec.session, ctx = {cell}, CAD = A.cadence;
  const roles = ROLES[cell.kind];
  const rows = new Map((prior && prior.turns || []).map((x) => [x.k, x]));
  const S = {rec, sim: run.sim, obs: run.obs, endRow: prior && prior.end || null, endFacts: prior && prior.endFacts || null};
  const cur = () => (ses.turns.length ? ses.turns[ses.turns.length - 1] : null);
  const nowDay = () => A.now(S.sim).day;
  function nextSeq() {
    let m = 0;
    for (const tn of ses.turns) for (const a of tn.acts) if (a.seq > m) m = a.seq;
    for (const w of ses.withdrawn || []) if (w.act.seq > m) m = w.act.seq;
    return m + 1;
  }
  function phaseIs(...ps) { if (ps.indexOf(ses.phase) < 0) throw new Error('ZExercise.session: not allowed in phase ' + ses.phase); }
  function syncQueue() {
    const q = [];
    for (const r of requestState(rec).values()) if (r.state === 'pending' && r.act.kind !== 'req.share') q.push({seq: r.act.seq});
    ses.queue = q;
  }
  function push(act) {
    const tn = cur();
    act.out = A.apply(S.sim, S.obs, act, ctx);
    tn.acts.push(act);
    syncQueue();
    return act;
  }
  function tidy() { if (ses.withdrawn && !ses.withdrawn.length) delete ses.withdrawn; }
  // The plan's weekly boundaries: turn k starts on day start + CAD·(k − 1); the exercise ends at week weeks + 1.
  S.plannedEnd = () => plan.start.day + CAD * plan.weeks;
  S.turn = cur;
  S.phase = () => ses.phase;
  S.week = () => (cur() ? cur().k : 1);
  S.weeksLeft = () => plan.weeks - S.week() + 1;
  S.rows = () => [...rows.values()].sort((a, b) => a.k - b.k);
  S.result = () => ({sim: S.sim, obs: S.obs, turns: S.rows(), end: S.endRow, endFacts: S.endFacts, divergence: null, changed: []});
  S.adopt = (r) => { S.sim = r.sim; S.obs = r.obs; };
  S.requests = () => requestState(rec);
  // The record's projected size against its limits (roomOf): {entries, bytes, maxEntries, maxBytes}.
  S.room = () => { const r = roomOf(rec); return {entries: r.entries, bytes: r.bytes, maxEntries: LIMITS.entries, maxBytes: LIMITS.bytes}; };
  // Phase brief → decide: turn 1 on the start day.
  S.begin = () => {
    phaseIs('plan', 'brief');
    if (nowDay() !== plan.start.day) throw new Error('ZExercise.session: the run is not on the start day');
    ses.turns.push({k: 1, day: plan.start.day, weeks: 1, acts: []});
    ses.phase = 'decide';
    tidy();
    return {acts: []};
  };
  // The injects due now: scheduled for this week or earlier and not issued (held over when earlier).
  S.due = () => {
    const k = S.week(), issued = new Set();
    for (const tn of ses.turns) for (const a of tn.acts) if (a.t === 'inject' && a.id) issued.add(a.id);
    return plan.injects.filter((x) => x.week <= k && !issued.has(x.id)).map((x) => ({id: x.id, week: x.week, held: x.week < k}));
  };
  S.issue = (id) => {
    phaseIs('decide', 'ready');
    const x = plan.injects.find((p) => p.id === id);
    if (!x || !S.due().some((d) => d.id === id)) throw new Error('ZExercise.session: inject ' + id + ' is not due');
    const act = {seq: nextSeq(), t: 'inject', id: x.id, kind: x.kind};
    for (const f of ['key', 'value', 'n', 'src', 'text']) if (x[f] !== undefined) act[f] = x[f];
    act.effect = INJ_BY[x.kind].effect;
    return push(act);
  };
  // A live inject {kind, key?, value?, n?, src?, text?, audience, announced, truth?} → act | {error: {reasonKey}}.
  S.issueLive = (spec) => {
    phaseIs('decide', 'ready');
    const act = {seq: 0, t: 'inject', live: true, kind: spec.kind};
    for (const f of ['key', 'value', 'n', 'src']) if (spec[f] !== undefined && spec[f] !== null && spec[f] !== '') act[f] = spec[f];
    if (spec.text != null && spec.text !== '') act.text = multiLine(spec.text);
    act.audience = spec.audience || 'all';
    act.announced = spec.announced !== false;
    if (spec.truth != null) act.truth = spec.truth;
    if (spec.kind === 'order' && cell.home && spec.key === cell.home) return {error: {reasonKey: 'fac.orderHome'}};
    // its target and source must be inhabited countries of this world (a record naming another is refused on decode)
    const d = INJ_BY[act.kind], takes = d ? d.needs.concat(d.may) : [];
    for (const f of ['key', 'src']) if (act[f] !== undefined && takes.indexOf(f) >= 0 && !A.countryOk(world, act[f])) return {error: {reasonKey: 'refuse.country'}};
    try { injectParamsOk(act, cell, A.mode); audienceOk(act.audience, cell); if (act.truth !== undefined) oneOf(act.truth, TRUTH_FLAGS, 'truth'); }
    catch (e) { return {error: {reasonKey: 'refuse.inject'}}; }
    // and it passes the world checks decode runs (keysOk: a posture value on its lever's steps), so no record the session
    // writes fails decode (R-X MX1)
    if (A.keysOk(world, {plan, session: {turns: [{acts: [act]}], staged: []}})) return {error: {reasonKey: 'refuse.inject'}};
    act.seq = nextSeq();
    act.effect = INJ_BY[act.kind].effect;
    // room for it (measured before it touches the engine, with room for its outcome)
    const tn = cur();
    tn.acts.push(Object.assign({}, act, {out: {}}));
    const room = roomOk(rec, ROOM.inject);
    tn.acts.pop();
    if (!room) return {error: {reasonKey: 'refuse.full'}};
    return push(act);
  };
  // The facilitator's answer to a pending closure or assistance request: "agree", "decline" or "noreply" → act |
  // {error: {reasonKey}} (a request naming no inhabited country of this world, which staging never lets through).
  S.answer = (seq, reply) => {
    phaseIs('decide', 'ready');
    const r = requestState(rec).get(seq);
    if (!r || r.state !== 'pending' || r.act.kind === 'req.share') throw new Error('ZExercise.session: request ' + seq + ' is not waiting');
    oneOf(reply, ['agree', 'decline', 'noreply'], 'reply');
    if (!A.countryOk(world, r.act.key)) return {error: {reasonKey: 'refuse.country'}};
    const q = r.act, act = {seq: nextSeq(), t: 'answer', id: 'r' + q.seq, role: q.role, kind: reply, key: q.key};
    if (q.value !== undefined) act.value = q.value;
    act.effect = reply === 'agree' && q.kind === 'req.close' ? 'engine' : 'recorded';
    return push(act);
  };
  // Staging (decide only): {role, kind, key?, value?, text?, reason?, chips?, conf?} → {ok, index} | {ok: false, reasonKey}.
  function stagedOf(dec) {
    const x = {role: dec.role, kind: dec.kind};
    if (dec.key != null && dec.key !== '') x.key = dec.key;
    if (dec.value !== undefined && dec.value !== null && dec.value !== '') x.value = dec.value;
    if (dec.text != null && dec.text !== '') x.text = multiLine(dec.text);
    if (dec.reason != null && dec.reason !== '') x.reason = multiLine(dec.reason);
    if (dec.chips && dec.chips.length) x.chips = dec.chips.slice();
    if (dec.conf != null && dec.conf !== '') x.conf = dec.conf;
    const d = DEC_BY[x.kind];
    if (d && d.target === 'home') delete x.key;
    return x;
  }
  function stageCheck(x) {
    if (ses.phase !== 'decide') return 'desk.notNow';
    const d = DEC_BY[x.kind];
    if (!d || roles.indexOf(x.role) < 0 || !(d.cell === 'both' || d.cell === cell.kind) || d.roles.indexOf(x.role) < 0) return 'desk.notStaged';
    if (d.target === 'other' && cell.home && x.key === cell.home) return 'desk.self';
    if (d.target === 'other' && !A.countryOk(world, x.key)) return 'refuse.country';
    if ((d.values || d.param) && x.value === undefined) return 'desk.badValue';
    try { decisionOk(x, cell, A.mode, false); } catch (e) { return e instanceof Refusal && e.code === 'limits' ? 'refuse.text' : 'desk.badValue'; }
    if (d.param) { const lv = A.levers(cell.kind, x.role).find((l) => l.kind === x.kind); if (!lv || !lv.values.some((v) => v.value === x.value)) return 'desk.badValue'; }
    if (cell.kind === 'country' && d.effect === 'engine') {
      const g = A.gate(S.sim, S.obs, cell);
      if (x.kind === 'public' && !g.public.ok) return g.public.reasonKey;
      if ((x.kind === 'air' || x.kind === 'border') && !g.orders.ok) return g.orders.reasonKey;
    }
    return null;
  }
  S.stage = (dec) => {
    const x = stagedOf(dec), why = stageCheck(x);
    if (why) return {ok: false, reasonKey: why};
    ses.staged.push(x);
    if (!roomOk(rec)) { ses.staged.pop(); return {ok: false, reasonKey: 'refuse.full'}; }
    return {ok: true, index: ses.staged.length - 1};
  };
  // An edit stays in its own role: another role's decision never replaces it.
  S.restage = (index, dec) => {
    if (!(index >= 0 && index < ses.staged.length) || ses.staged[index].role !== dec.role) return {ok: false, reasonKey: 'desk.notStaged'};
    const x = stagedOf(dec), why = stageCheck(x);
    if (why) return {ok: false, reasonKey: why};
    const old = ses.staged[index];
    ses.staged[index] = x;
    if (!roomOk(rec)) { ses.staged[index] = old; return {ok: false, reasonKey: 'refuse.full'}; }
    return {ok: true, index};
  };
  S.unstage = (index) => { if (ses.phase === 'decide' && index >= 0 && index < ses.staged.length) ses.staged.splice(index, 1); };
  S.missingReasons = () => ses.staged.filter((x) => !x.reason && !(x.chips && x.chips.length)).length;
  // Commit (decide → ready): the staged decisions, in role order then entry order, each an act with the next number.
  S.commit = () => {
    phaseIs('decide');
    if (!ses.staged.length) return {ok: false, reasonKey: 'desk.commitEmpty'};
    const order = ses.staged.map((x, j) => ({x, j})).sort((a, b) => (roles.indexOf(a.x.role) - roles.indexOf(b.x.role)) || (a.j - b.j));
    const acts = [];
    for (const {x} of order) {
      const d = DEC_BY[x.kind], act = {seq: nextSeq(), t: 'decision', role: x.role, kind: x.kind};
      if (d.target === 'home') act.key = cell.home; else if (x.key !== undefined) act.key = x.key;
      for (const f of ['value', 'text', 'reason', 'chips', 'conf']) if (x[f] !== undefined) act[f] = x[f];
      act.effect = d.effect;
      act.out = A.apply(S.sim, S.obs, act, ctx);
      cur().acts.push(act);
      acts.push(act);
    }
    ses.staged = [];
    ses.phase = 'ready';
    syncQueue();
    return {ok: true, acts};
  };
  // Reopen is allowed while no act has followed the commit (plan D5).
  S.canReopen = () => {
    if (ses.phase !== 'ready') return {ok: false, reasonKey: 'desk.notNow'};
    const acts = cur().acts, first = acts.findIndex((a) => a.t === 'decision');
    if (first < 0 || acts.slice(first).some((a) => a.t !== 'decision')) return {ok: false, reasonKey: 'desk.reopenBlocked'};
    return {ok: true, reasonKey: null};
  };
  // Reopen: the committed decisions go to `withdrawn` and back to staged;
  S.reopen = (opts) => {
    const can = S.canReopen();
    if (!can.ok) return can;
    const tn = cur(), dec = tn.acts.filter((a) => a.t === 'decision');
    // the record is changed only if the room has space for the staged copies and the replay succeeds
    const was = {acts: tn.acts, withdrawn: ses.withdrawn, staged: ses.staged, phase: ses.phase, queue: ses.queue};
    const undo = () => {
      tn.acts = was.acts; ses.staged = was.staged; ses.phase = was.phase; ses.queue = was.queue;
      if (was.withdrawn) ses.withdrawn = was.withdrawn; else delete ses.withdrawn;
    };
    tn.acts = tn.acts.filter((a) => a.t !== 'decision');
    ses.withdrawn = (ses.withdrawn || []).concat(dec.map((a) => ({k: tn.k, act: a})));
    ses.staged = dec.map((a) => stagedOf(a));
    ses.phase = 'decide';
    syncQueue();
    if (!roomOk(rec)) { undo(); return {ok: false, reasonKey: 'refuse.full'}; }
    const r = replay(A, world, rec, {onStep: opts && opts.onStep});
    if (r.divergence) { undo(); return {ok: false, divergence: r.divergence}; }
    S.adopt(r);
    return {ok: true, run: {sim: r.sim, obs: r.obs}};
  };
  // Play (ready → play): the turn's weeks (1–4, capped at the weeks left), its sum and its row;
  S.play = (weeks) => {
    phaseIs('ready');
    const tn = cur(), w = Math.max(1, Math.min(LIMITS.maxTurnWeeks, S.weeksLeft(), Math.round(+weeks) || 1));
    tn.weeks = w;
    tn.sum = A.sum(S.sim, S.obs);
    rows.set(tn.k, {k: tn.k, day: tn.day, row: A.snap(S.sim, S.obs, cell)});
    ses.phase = 'play';
    return {until: tn.day + CAD * w};
  };
  // After play: 'outcome', 'planned' or null (a new turn is due: arrive()).
  S.endDue = () => {
    const n = A.now(S.sim);
    if (n.outcome) return 'outcome';
    if (n.day >= S.plannedEnd()) return 'planned';
    return null;
  };
  S.stepTo = (until, onStep) => {
    while (A.now(S.sim).day < until && !A.now(S.sim).outcome) { A.step(S.sim, S.obs); if (onStep) onStep(S.sim, S.obs); }
  };
  // A new boundary (play → decide): the next turn, then the rule answers to the share requests committed before.
  S.arrive = () => {
    phaseIs('play');
    const tn = cur(), day = tn.day + CAD * tn.weeks;
    if (nowDay() !== day) throw new Error('ZExercise.session: the run is not on the boundary day ' + day);
    if (S.endDue()) throw new Error('ZExercise.session: the exercise ends here (end())');
    ses.turns.push({k: tn.k + tn.weeks, day, weeks: 1, acts: []});
    ses.phase = 'decide';
    const acts = [];
    for (const r of requestState(rec).values()) {
      if (r.state !== 'pending' || r.act.kind !== 'req.share') continue;
      const act = {seq: nextSeq(), t: 'rule', id: 'r' + r.act.seq, role: r.act.role, kind: 'share', key: r.act.key, effect: 'recorded'};
      acts.push(push(act));
    }
    return {acts};
  };
  // The end (plan §3.5): at a boundary by the facilitator, or at the planned end or the outcome after play.
  S.end = (why) => {
    oneOf(why, END_WHY, 'end');
    if (why === 'facilitator') phaseIs('decide', 'ready'); else phaseIs('play');
    const tn = cur();
    if (why === 'facilitator' && tn.sum === undefined) rows.set(tn.k, {k: tn.k, day: tn.day, row: A.snap(S.sim, S.obs, cell)});
    ses.end = {day: nowDay(), why, sum: A.sum(S.sim, S.obs)};
    ses.staged = [];
    S.endRow = A.snap(S.sim, S.obs, cell);
    S.endFacts = A.endFacts(S.sim, S.obs, cell);
    ses.phase = 'reveal';
    syncQueue();
    tidy();
    return ses.end;
  };
  // The reveal: writes the summary (the truth is no longer secret) and returns obs.reveal() on the end day.
  S.reveal = () => {
    phaseIs('reveal', 'review');
    ses.summary = summaryOf(rec, S.rows(), S.endFacts);
    return A.reveal(S.sim, S.obs);
  };
  // A note → the note | {error: {reasonKey: "refuse.full"}} when the record has no room left for it.
  S.note = (text) => {
    const x = multiLine(text);
    strOk(x, LIMITS.long, true);
    ses.notes.push({day: nowDay(), text: x});
    if (!roomOk(rec)) { ses.notes.pop(); return {error: {reasonKey: 'refuse.full'}}; }
    return ses.notes[ses.notes.length - 1];
  };
  S.setPhase = (p) => { oneOf(p, PHASES, 'phase'); ses.phase = p; };
  syncQueue();
  return S;
}
// begin(adapter, world, plan[, {meta, onStep}]) → {record, session} (phase "brief", the run built to the start day).
function begin(A, world, plan, opts) {
  opts = opts || {};
  const rec = newRecord(plan, A, world, opts.meta);
  rec.session.phase = 'brief';
  const r = A.start(world, plan.scenario, {});
  while (A.now(r.sim).day < plan.start.day && !A.now(r.sim).outcome) { A.step(r.sim, r.obs); if (opts.onStep) opts.onStep(r.sim, r.obs); }
  if (A.now(r.sim).day !== plan.start.day) return {error: {reasonKey: 'refuse.endsBeforeStart'}};
  return {record: rec, session: session(A, world, rec, r)};
}
// resume(adapter, world, record[, {onStep}]) → {session, result} | {divergence, browser}: replayed to its boundary;
// a record saved during play returns to "ready" at that turn's boundary.
function resume(A, world, rec, opts) {
  opts = opts || {};
  const ses = rec.session, ended = !!ses.end, playing = !ended && ses.phase === 'play';
  const r = replay(A, world, rec, {onStep: opts.onStep, toTurn: playing ? lastK(ses) : undefined});
  if (r.divergence) return {divergence: r.divergence, browser: rec.meta && rec.meta.browser};
  if (playing) {
    // back to the state before Play: the turn's sum and weeks are retaken at the next Play, so a later save, an act in
    // "ready", End now or Reopen never meets a stale sum (the sum was checked by the replay above)
    const tn = ses.turns[ses.turns.length - 1];
    delete tn.sum;
    tn.weeks = 1;
    ses.phase = 'ready';
    r.turns = r.turns.filter((x) => x.k !== tn.k);
  }
  const S = session(A, world, rec, r, {turns: r.turns, end: r.end, endFacts: r.endFacts});
  return {session: S, result: r};
}

// --- rehearsal and "Find a scenario" (plan §3.11)
function W(key, params) { return {key, params: params || {}}; }
// rehearse(adapter, world, plan[, {hooks}]) → facts.
function rehearse(A, world, plan, opts) {
  opts = opts || {};
  const cell = plan.cell || {kind: 'country'}, home = cell.kind === 'country' ? cell.home : null, weeks = plan.weeks;
  const st = plan.start || {rule: 'auto'}, CAD = A.cadence;
  const facts = {start: -1, end: -1, rule: st.rule, lead: null, firstReport: -1, home: null, outcome: null, lastDay: -1,
    refused: [], warnings: [], injects: [], unsupported: []};
  const hooks = opts.hooks || {};
  for (const h of ['responses', 'denial', 'ownFigures']) if (hooks[h] === false) facts.warnings.push(W(h === 'responses' ? 'warn.responsesOff' : h === 'denial' ? 'warn.denialOff' : 'warn.ownFiguresOff'));
  for (const k of ['public', 'coverup', 'own']) { const s = A.supports(k, {cell, hooks}); if (!s.ok) facts.unsupported.push({kind: k, reasonKey: s.reasonKey}); }
  if (!(Number.isInteger(weeks) && weeks >= 1 && weeks <= LIMITS.weeks)) { facts.refused.push(W('refuse.weeks')); return facts; }
  if (home == null && cell.kind === 'country') { facts.refused.push(W('refuse.home')); return facts; }
  const run = A.start(world, plan.scenario, {hooks});
  const maxD = A.now(run.sim).maxDays;
  const to = (d) => { while (A.now(run.sim).day < d && !A.now(run.sim).outcome) A.step(run.sim, run.obs); };
  to(Math.min(LIMITS.rehearseDays, maxD));
  let f = A.facts(run.sim, run.obs, home);
  facts.firstReport = f.firstReport;
  let start;
  if (st.rule === 'chosen') start = st.day;
  else if (f.firstReport < 0) { facts.refused.push(W('refuse.noReport')); }
  else if (cell.kind !== 'country') start = f.firstReport;
  else {
    const L = st.lead == null ? LIMITS.leadDefault : st.lead;
    facts.lead = L;
    if (!(Number.isInteger(L) && L >= LIMITS.leadMin && L <= LIMITS.leadMax)) { facts.refused.push(W('refuse.lead')); return facts; }
    start = f.home.first < 0 ? f.firstReport : Math.max(f.firstReport, f.home.first - L);
  }
  if (start !== undefined && !(Number.isInteger(start) && start >= 0 && start < maxD)) { facts.refused.push(W('refuse.startRange', {min: 0, max: maxD - 1})); start = undefined; }
  if (start !== undefined) {
    facts.start = start;
    facts.end = start + CAD * weeks;
    to(Math.min(Math.max(LIMITS.rehearseDays, facts.end), maxD));
  }
  f = A.facts(run.sim, run.obs, home);
  facts.home = f.home;
  facts.outcome = f.outcome;
  facts.lastDay = f.day;
  if (start === undefined) return facts;
  if (f.outcome && f.outcome.day <= start) { facts.refused.push(W('refuse.endsBeforeStart', {day: f.outcome.day})); return facts; }
  if ((f.outcome && f.outcome.day < facts.end) || facts.end > maxD) facts.warnings.push(W('warn.endsEarly', {day: f.outcome ? f.outcome.day : maxD}));
  if (home && (f.home.first < 0 || f.home.first > facts.end)) facts.warnings.push(W('warn.homeNotReached', {key: home}));
  // the scheduled injects, each on its week's boundary in the plain run with the earlier ones applied
  const inj = (plan.injects || []).map((x, j) => ({x, j})).sort((a, b) => (a.x.week - b.x.week) || (a.j - b.j));
  if (inj.length) {
    const r2 = A.start(world, plan.scenario, {hooks}), ctx = {cell};
    const to2 = (d) => { while (A.now(r2.sim).day < d && !A.now(r2.sim).outcome) A.step(r2.sim, r2.obs); };
    for (const {x} of inj) {
      const day = start + CAD * (x.week - 1);
      to2(day);
      const sup = A.supports(x.kind, {cell, hooks});
      if (!sup.ok) { facts.injects.push({id: x.id, week: x.week, ok: false, reasonKey: sup.reasonKey}); continue; }
      if (A.now(r2.sim).day !== day) { facts.injects.push({id: x.id, week: x.week, ok: false, reasonKey: 'tn.ended'}); continue; }
      const c = A.check(r2.sim, r2.obs, x, ctx);
      const act = {t: 'inject', kind: x.kind};
      for (const k of ['key', 'value', 'n', 'src', 'text']) if (x[k] !== undefined) act[k] = x[k];
      let ok = c.ok, reasonKey = c.reasonKey;
      try { const out = A.apply(r2.sim, r2.obs, act, ctx); if (out.applied === false && ok) { ok = false; reasonKey = out.why ? OUT_WHY[out.why] : reasonKey; } }
      catch (e) { ok = false; reasonKey = 'refuse.inject'; }
      facts.injects.push({id: x.id, week: x.week, ok, reasonKey: ok ? null : reasonKey, params: {key: x.key}});
    }
  }
  return facts;
}
// findScenario(adapter, world, plan) → an iterator of {seed, facts, ok}: seeds s, s+1, …, s+39 of the same strain,
// patient zero, region and month, in order;
function* findScenario(A, world, plan, opts) {
  const s0 = plan.scenario.seed >>> 0;
  let kept = 0;
  for (let k = 0; k < LIMITS.findSeeds && kept < LIMITS.findKeep; k++) {
    const seed = (s0 + k) >>> 0;
    const scenario = A.scenario(world, {pz: plan.scenario.pz, region: plan.scenario.region, seed, seedCount: plan.scenario.seedCount, params: plan.scenario.params});
    const p2 = Object.assign({}, plan, {scenario});
    const facts = rehearse(A, world, p2, opts);
    let ok = !facts.refused.length && facts.start >= 0 && !(facts.outcome && facts.outcome.day < facts.end) && !facts.warnings.some((w) => w.key === 'warn.endsEarly');
    if (ok && plan.cell.kind === 'country') ok = !!facts.home && facts.home.first >= facts.start && facts.home.first <= facts.end - 14;
    if (ok) kept++;
    yield {seed, scenario, facts, ok};
  }
}

// --- the room's lines, the brief and the log (plan §3.5, §3.9)
function planInject(plan, act) { return act.live ? act : (plan.injects.find((x) => x.id === act.id) || {}); }
// actText(act, {plan, fmt}) → {text, tag, audience, kind, seq} | null: the line the room sees for an inject, a rule
// answer or a facilitator's answer (null for a silent inject, or when only the engine's public dispatch shows).
function actText(act, ctx) {
  const plan = ctx.plan, f = fmtOf(ctx.fmt), L = f.locale, o = act.out || {};
  const n = (k) => f.name(k), N = (k) => f.nameStart(k);
  let text = null, audience = 'all';
  if (act.t === 'inject') {
    const p = planInject(plan, act);
    audience = (act.live ? act.audience : p.audience) || 'all';
    if ((act.live ? act.announced : p.announced) === false) return null;
    switch (act.kind) {
      case 'news': text = act.text || null; break;
      case 'leak':
        text = o.src === 'own' ? t('inj.leak.own', {country: n(act.key), fig: f.count(o.fig), day: o.asOf}, L)
          : (o.fig > 0 ? t('inj.leak.field', {country: n(act.key), fig: f.count(o.fig)}, L) : t('inj.leak.nothing', {country: n(act.key)}, L));
        break;
      case 'silence':
        if (o.form === 'weeks') text = t('inj.silence.weeks', {Country: N(act.key), n: o.weeks}, L);
        else if (o.form === 'neighbours') text = t('inj.silence.neighbours', {Country: N(act.key), n: o.k}, L);
        else if (o.form === 'recent') text = t('inj.silence.recent', {Country: N(act.key), day: o.pub}, L);
        else text = t('inj.silence.none', {Country: N(act.key)}, L);
        break;
      case 'order': case 'posture': text = act.text || null; break;
      case 'import': text = act.src ? t('inj.importFrom', {country: n(act.key), source: n(act.src)}, L) : t('inj.import', {country: n(act.key)}, L); break;
      case 'coverup': text = o.branch === 'neutral' ? t('inj.coverup.neutral', {country: n(act.key)}, L) : null; break;
      default: text = null;
    }
  } else if (act.t === 'rule') {
    audience = act.role;
    text = o.shared ? t('answer.share.yes', {Country: N(act.key), n: f.count(o.n), day: o.asOf}, L) : t('answer.share.no', {Country: N(act.key)}, L);
  } else if (act.t === 'answer') {
    audience = act.role;
    if (act.kind === 'agree') text = t(act.value === 'air' ? 'answer.agree.air' : act.value === 'border' ? 'answer.agree.border' : 'answer.agree', {Country: N(act.key)}, L);
    else text = t(act.kind === 'decline' ? 'answer.decline' : 'answer.noreply', {Country: N(act.key)}, L);
  }
  return text ? {text, tag: act.kind, audience, kind: act.kind, seq: act.seq} : null;
}
// The facilitator panel's note on an issued act: a public refusal or a branch with no room line (projector-safe).
function facNote(act, ctx) {
  const f = fmtOf(ctx && ctx.fmt), o = act.out || {};
  if (act.t === 'inject' && act.kind === 'coverup' && o.branch === 'announced') return t('inj.coverup.announced', {Country: f.nameStart(act.key)}, f.locale);
  if (o.applied === false && o.why && o.why !== 'empty') return t('desk.notApplied', {why: t(OUT_WHY[o.why], null, f.locale)}, f.locale);
  return null;
}
// brief(pub, {role, items, fmt}) → {day, role, sections: [{id, heading, rows?: [{label, value, note?}], items?: [{text,
// day?, tag?}], notPublic?}]}: built from adapter.pub's public facts only (plan §3.5);
function brief(pub, ctx) {
  ctx = ctx || {};
  const f = fmtOf(ctx.fmt), L = f.locale, role = ctx.role, sections = [];
  const c = (x) => f.count(x), N = (k) => f.nameStart(k);
  // the change in reported cases since the last boundary, under them: its figure is the row's value (plan §3.16)
  const chg = (x) => ({label: t('bf.change', {day: pub.since}, L), value: (x.cases > 0 ? '+' : '') + c(x.cases)});
  if (pub.home) {
    const h = pub.home, rows = [{label: t('bf.status', null, L), value: f.ostatus(h.status)}];
    if (h.pub >= 0) {
      rows.push({label: t('bf.cases', null, L), value: c(h.cases)});
      if (pub.change && pub.change.home) rows.push(chg(pub.change.home));
      rows.push({label: t('bf.dead', null, L), value: c(h.deaths)});
      rows.push({label: t('bf.active', null, L), value: c(h.active), note: t('bf.asOf', {day: h.asOf, pub: h.pub}, L)});
    } else rows.push({label: t('bf.active', null, L), value: t('bf.none', null, L)});
    sections.push({id: 'home', heading: t('bf.home', {Country: N(h.key)}, L), rows});
  }
  const w = pub.world, wr = [{label: t('bf.reporting', null, L), value: c(w.reporting)}, {label: t('bf.worldCases', null, L), value: c(w.cases)}];
  if (pub.change && pub.change.world) wr.push(chg(pub.change.world));
  wr.push({label: t('bf.worldDead', null, L), value: c(w.deaths)});
  sections.push({id: 'world', heading: t('bf.world', null, L), rows: wr});
  if (pub.cell === 'international' && pub.top.length)
    sections.push({id: 'top', heading: t('bf.top', null, L), rows: pub.top.map((r) => ({label: f.bare(r.key), value: c(r.active), note: t('bf.asOf', {day: r.asOf, pub: r.pub}, L)}))});
  sections.push({id: 'news', heading: t('bf.news', null, L), items: pub.news.length ? pub.news.map((x) => ({text: x.text, day: x.day, tag: x.type})) : [{text: t('bf.noNews', null, L)}]});
  const mine = (ctx.items || []).filter((x) => x && (x.audience === 'all' || x.audience === role));
  sections.push({id: 'items', heading: t('bf.items', null, L), items: mine.length ? mine.map((x) => ({text: x.text, tag: x.tag})) : [{text: t('bf.noItems', null, L)}]});
  if (role === 'health' && pub.own) {
    const o = pub.own;
    const row = {label: t('bf.own', null, L), value: o.off ? t('bf.ownOff', null, L) : o.none ? t('bf.ownNone', null, L) : c(o.act)};
    if (!o.off && !o.none) row.note = t('bf.ownAsOf', {day: o.asOf, pub: o.pub}, L);
    sections.push({id: 'own', heading: t('bf.own', null, L), notPublic: true, note: t('desk.notPublic', null, L), rows: [row]});
  }
  if (role === 'border' && pub.home) {
    const kindKey = {air: 'partner.air', land: 'partner.land', sea: 'partner.sea'};
    const rows = pub.partners.map((p) => {
      const fl = [];
      if (p.flags & 1) fl.push(t('bf.flagsAir', null, L));
      if (p.flags & 2) fl.push(t('bf.flagsBorder', null, L));
      return {label: f.bare(p.key), value: f.ostatus(p.status), note: [t(kindKey[p.kind], null, L)].concat(fl).join(' · ')};
    });
    sections.push({id: 'partners', heading: t('bf.partners', null, L), rows: rows.length ? rows : [{label: t('bf.partnersNone', null, L), value: ''}]});
  }
  return {day: pub.day, role, sections};
}
// logEntries(record) → [{k, day, entries: [{seq, role, kind, key?, value?, text?, reason?, chips?, conf?, effect, out,
// withdrawn, request?: {state, answer}}]}], newest week first, newest entry first.
function logEntries(rec) {
  const req = requestState(rec), groups = [];
  const wd = rec.session.withdrawn || [];
  for (const tn of rec.session.turns) {
    const es = [];
    for (const a of tn.acts) if (a.t === 'decision') { const e = Object.assign({}, a, {withdrawn: false}); const r = req.get(a.seq); if (r) e.request = {state: r.state, answer: r.answer}; es.push(e); }
    for (const w of wd) if (w.k === tn.k) es.push(Object.assign({}, w.act, {withdrawn: true}));
    es.sort((x, y) => y.seq - x.seq);
    groups.push({k: tn.k, day: tn.day, entries: es});
  }
  return groups.reverse();
}

// say({key, params}, fmt) → the text of a rehearsal fact, warning, refusal or reason: a `key` parameter (a country key)
// supplies {country} and {Country} through the page's formatters.
function say(item, fmt) {
  const f = fmtOf(fmt), p = Object.assign({}, item.params || {});
  if (p.key != null) { p.country = f.name(p.key); p.Country = f.nameStart(p.key); }
  return t(item.key || item.reasonKey, p, f.locale);
}

// --- the after-action report (plan §3.12)
// The state of a country at an act on `day` (tr: adapter.truth on that day, after the boundary's acts);
function stateOf(tr, day, later) {
  if (later) return {key: 'state.denying', params: {day: tr.detectDay}};
  if (tr.announceDay >= 0 && tr.announceDay <= day) return {key: 'state.announced', params: {day: tr.announceDay}};
  if (tr.status === ST_CLEAN || (tr.status === ST_CLEARED && tr.detectDay < 0)) return {key: 'state.clean', params: {}};
  if (tr.status === ST_HIDDEN) return {key: 'state.unaware', params: {}};
  if (tr.denying || tr.status === ST_DETECTED) return {key: 'state.denying', params: {day: tr.detectDay}};
  return {key: 'state.known', params: {}};
}
// aar({adapter, world, record, exercise, baseline?, loo?, next?, compare?, checkFailed?}) → report: plain data, a pure
// function of the record and these runs.
function aar(input) {
  const A = input.adapter, rec = input.record, plan = rec.plan, cell = plan.cell, ses = rec.session, ex = input.exercise;
  const home = cell.kind === 'country' ? cell.home : null, CAD = A.cadence;
  if (!ses.end) throw new Error('ZExercise.aar: the exercise has not ended');
  const E = ses.end.day, rows = new Map(ex.turns.map((x) => [x.k, x]));
  const tr = (run, key, day) => A.truth(run.sim, run.obs, key, day);
  const report = {v: 1};
  report.header = {title: plan.title, objectives: plan.objectives, code: plan.scenario.code, pz: plan.scenario.pz, region: plan.scenario.region,
    params: Object.assign({}, plan.scenario.params), cell: {kind: cell.kind, home: home, teams: cell.teams.map((x) => ({role: x.role, name: x.name}))},
    start: plan.start.day, end: E, planned: plan.weeks, played: Math.ceil((E - plan.start.day) / CAD), why: ses.end.why,
    versions: {mode: rec.engine.mode, sim: rec.engine.sim, official: rec.engine.official, exercise: rec.engine.exercise},
    planHash: planHash(rec), turnsHash: turnsHash(rec), checkFailed: input.checkFailed == null ? null : input.checkFailed};
  const rv = A.reveal(ex.sim, ex.obs), R = (x) => Math.round(x);
  report.reveal = {day: rv.day, world: {cases: rv.world.cases.map(R), deaths: rv.world.deaths.map(R), fallen: rv.world.fallen.map(R)},
    gaps: rv.gaps.map((g) => ({key: g.key, cases: R(g.cases), victims: R(g.victims)})),
    coverups: rv.coverups.map((c) => ({key: c.key, days: c.days, detectDay: c.detectDay, announceDay: c.announceDay})),
    silent: {count: rv.silent.count, victims: R(rv.silent.victims)}, frozen: {count: rv.frozen.count}, home: null};
  if (home) {
    const o = A.official(ex.sim, ex.obs, home, E), x = tr(ex, home, E);
    report.reveal.home = {key: home, official: o, truth: {status: x.status, act: x.act, victims: x.victims, dead: x.dead}};
  }
  // week by week
  const decs = [], injs = [];
  report.weeks = ses.turns.map((tn) => {
    const r = rows.get(tn.k);
    for (const a of tn.acts) { if (a.t === 'decision') decs.push({a, tn}); if (a.t === 'inject') injs.push({a, tn}); }
    return {k: tn.k, day: tn.day, weeks: tn.weeks, row: r ? r.row : null, injects: tn.acts.filter((a) => a.t === 'inject').map((a) => a.seq),
      decisions: tn.acts.filter((a) => a.t === 'decision').map((a) => a.seq)};
  });
  report.endRow = {day: E, row: ex.end};
  // decisions examined
  const base = input.baseline || null, looBy = new Map((input.loo || []).map((x) => [x.seq, x.result]));
  const endVictims = (r) => (home ? r.endFacts.home.victims : r.endFacts.world.victims);
  const baseTruth = base && home ? tr(base, home) : null;
  report.decisions = decs.map(({a, tn}) => {
    const r = rows.get(tn.k), row = r ? r.row : null;
    const d = {seq: a.seq, k: tn.k, day: tn.day, role: a.role, kind: a.kind, effect: a.effect, out: a.out};
    for (const fld of ['key', 'value', 'text', 'reason', 'chips', 'conf']) if (a[fld] !== undefined) d[fld] = a[fld];
    if (DEC_BY[a.kind].param) { const lv = A.levers(cell.kind, a.role).find((l) => l.kind === a.kind), v = lv && lv.values.find((x) => x.value === a.value); if (v) d.valueLabel = v.label; }
    d.seen = row ? (home ? {rep: row.home.rep, asOf: row.home.asOf, own: row.home.own, act: row.home.act} : {rep: row.world.rep, victims: row.world.victims}) : null;
    const asOf = row ? (home ? row.home.asOf : row.world.asOf) : -1;
    d.lag = asOf >= 0 ? tn.day - asOf : null;
    d.standing = baseTruth && (a.kind === 'air' || a.kind === 'border') ? (a.kind === 'air' ? baseTruth.airDay : baseTruth.borderDay) : null;
    const lr = looBy.get(a.seq);
    d.loo = lr && lr.endFacts && ex.endFacts ? {v: endVictims(lr), day: E, w: endVictims(ex)} : null;
    return d;
  });
  // the baseline
  if (base && base.endFacts && ex.endFacts) {
    const b = {day: E, world: {base: base.endFacts.world.victims, run: ex.endFacts.world.victims}, home: null,
      changed: base.changed.map((c) => { const a = injs.find((x) => x.a.seq === c.seq); return {seq: c.seq, k: a ? a.tn.k : c.turn, kind: c.kind, key: c.key, was: c.was, now: c.now}; })};
    if (home) {
      const xb = tr(base, home), xr = tr(ex, home), ob = A.official(base.sim, base.obs, home), or = A.official(ex.sim, ex.obs, home, E);
      b.home = {key: home, first: [xb.firstDay, xr.firstDay], report: [ob.first, or.first], victims: [base.endFacts.home.victims, ex.endFacts.home.victims],
        status: [xb.status, xr.status]};
    }
    report.baseline = b;
  } else report.baseline = null;
  // injects
  const issued = new Set();
  report.injects = injs.map(({a, tn}) => {
    const p = planInject(plan, a);
    if (a.id) issued.add(a.id);
    const x = {seq: a.seq, k: tn.k, day: tn.day, live: !!a.live, kind: a.kind, out: a.out};
    for (const fld of ['id', 'key', 'value', 'n', 'src', 'text']) if (a[fld] !== undefined) x[fld] = a[fld];
    x.audience = (a.live ? a.audience : p.audience) || 'all';
    x.announced = (a.live ? a.announced : p.announced) !== false;
    x.truth = (a.live ? a.truth : p.truth) || null;
    x.heldFrom = !a.live && p.week < tn.k ? p.week : null;
    x.scheduled = a.live ? null : p.week;
    if (a.key && (a.kind === 'leak' || a.kind === 'silence' || a.kind === 'coverup')) {
      const tt = tr(ex, a.key, tn.day);
      x.tru = {act: tt.act, status: tt.status};
      if (a.kind === 'coverup' && a.out.branch === 'admitted') x.tru.state = {key: 'state.denying', params: {day: tt.detectDay}};
      else if (a.kind === 'coverup' && a.out.branch === 'announced') x.tru.state = {key: 'state.announced', params: {day: tt.announceDay}};
      else x.tru.state = stateOf(tt, tn.day, announcedAfter(tn, a.seq, a.key));
    }
    return x;
  });
  report.unplayed = plan.injects.filter((x) => !issued.has(x.id)).length;
  // requests and answers
  const rs = requestState(rec);
  report.requests = [...rs.values()].map((r) => {
    const q = r.act, x = {seq: q.seq, k: r.k, role: q.role, kind: q.kind, key: q.key, state: r.state === 'pending' ? 'unanswered' : r.state};
    if (q.value !== undefined) x.value = q.value;
    if (r.answer) {
      const at = ses.turns.find((tn) => tn.acts.indexOf(r.answer) >= 0);
      x.answer = {seq: r.answer.seq, t: r.answer.t, kind: r.answer.kind, out: r.answer.out, k: at ? at.k : null};
      if (q.kind === 'req.share' && at) x.tru = stateOf(tr(ex, q.key, at.day), at.day, announcedAfter(at, r.answer.seq, q.key));
    }
    return x;
  });
  // what happened next (on demand)
  if (input.next) {
    const n = A.now(input.next.sim), f = A.endFacts(input.next.sim, input.next.obs, cell);
    report.next = {day: n.day, outcome: n.outcome ? n.outcome.type : null, home: home ? f.home.victims : null, world: f.world.victims};
  } else report.next = null;
  report.compare = input.compare || null;
  report.prompts = prompts(report);
  return report;
}
// Whether an act of turn tn after `seq` announced country `key` (going public, or a cover-up admitted).
function announcedAfter(tn, seq, key) {
  return tn.acts.some((a) => a.seq > seq && a.key === key && a.out && a.out.applied === true && ((a.t === 'decision' && a.kind === 'public') || (a.t === 'inject' && a.kind === 'coverup')));
}
// continuation(adapter, exercise) → {sim, obs}: a clone of the exercise run at the end day, for "What happened next";
function continuation(A, ex) { return A.clone(ex.sim, ex.obs); }
// The debrief prompts (plan §3.12 item 9): at most 8, by rule, neutral (what was known when, its cost, what it bought).
function prompts(report) {
  const out = [], h = report.header, home = h.cell.home;
  const decs = report.decisions || [];
  if (home && report.reveal && report.reveal.home) {
    const first = report.baseline && report.baseline.home ? report.baseline.home.first[1] : -1;
    const rep = report.baseline && report.baseline.home ? report.baseline.home.report[1] : -1;
    let k = 0;
    for (const d of decs) {
      if (k >= 2) break;
      if ((d.kind === 'air' || d.kind === 'border') && d.value === 'closed' && d.out && d.out.applied) {
        k++;
        if (first >= 0 && first <= d.day) out.push(rep >= 0 ? {key: 'prompt.closure', params: {what: d.kind, day: d.day + 1, a: first, r: rep}}
          : {key: 'prompt.closureUnseen', params: {what: d.kind, day: d.day + 1, a: first}});
        else out.push({key: 'prompt.closureBefore', params: {what: d.kind, day: d.day + 1}});
      }
    }
  }
  const pub = decs.find((d) => d.kind === 'public' && d.out && d.out.applied);
  const cov = (report.reveal && report.reveal.coverups || []).find((c) => c.key === home);
  if (pub && cov) out.push({key: 'prompt.public', params: {day: pub.day, n: pub.day - cov.detectDay}});
  else if (cov) out.push({key: 'prompt.silence', params: {n: cov.days}});
  let lag = null;
  for (const d of decs) if (d.lag != null && d.lag >= 7 && (!lag || d.lag > lag.n)) lag = {week: d.k, n: d.lag};
  if (lag) out.push({key: 'prompt.lag', params: lag});
  const leak = (report.injects || []).find((x) => x.kind === 'leak');
  if (leak) out.push({key: 'prompt.leak', params: {key: leak.key, week: leak.k}});
  const un = (report.requests || []).filter((r) => r.state !== 'answered').length;
  if (un) out.push({key: 'prompt.unanswered', params: {n: un}});
  const nr = decs.filter((d) => !d.reason && !(d.chips && d.chips.length)).length;
  if (nr) out.push({key: 'prompt.noReason', params: {n: nr}});
  if (report.reveal) out.push({key: 'prompt.gap', params: {rep: report.reveal.world.cases[0], tru: report.reveal.world.cases[1]}});
  if (report.reveal && report.reveal.silent.count) out.push({key: 'prompt.world', params: {n: report.reveal.silent.count}});
  return out.slice(0, 8);
}
// compare(records[, {verified: [bool | null], browser}]) → {planHash, cells: [{index, title, ok, reasonKey, notLike, verified,
// browser, otherBrowser, decisions, summary}]} | {error: {key}}. otherBrowser: the record names a browser family and it
// differs from opts.browser, this page's (plan §3.13); unknown on either side, it is false.
function compare(records, opts) {
  opts = opts || {};
  if (!Array.isArray(records) || !records.length || !records[0] || !records[0].session || !records[0].session.summary) return {error: {key: 'aar.cmp.notEnded'}};
  const ref = records[0], ph = planHash(ref);
  const liveOf = (r) => { const o = []; for (const tn of r.session.turns) for (const a of tn.acts) if (a.t === 'inject' && a.live) o.push([tn.k, a.kind, a.key || '', a.value === undefined ? '' : a.value, a.n || 0, a.src || '', a.text || '']); return generic(o); };
  const refLive = liveOf(ref), e0 = ref.engine;
  const cells = records.slice(0, 7).map((r, i) => {
    const c = {index: i, title: r.plan.title, ok: true, reasonKey: null, notLike: false, verified: opts.verified ? (opts.verified[i] == null ? null : !!opts.verified[i]) : null,
      browser: r.meta && r.meta.browser ? r.meta.browser : null, otherBrowser: !!(r.meta && r.meta.browser && opts.browser && r.meta.browser !== opts.browser), decisions: [], summary: null};
    const e = r.engine;
    if (e.mode !== e0.mode || e.sim !== e0.sim || e.official !== e0.official || e.exercise !== e0.exercise) { c.ok = false; c.reasonKey = 'refuse.engine'; }
    else if (planHash(r) !== ph) { c.ok = false; c.reasonKey = 'aar.cmp.otherPlan'; }
    else if (!r.session.summary) { c.ok = false; c.reasonKey = 'aar.cmp.notEnded'; }
    if (!c.ok) return c;
    c.notLike = liveOf(r) !== refLive;
    for (const tn of r.session.turns) for (const a of tn.acts) if (a.t === 'decision') {
      const d = {k: tn.k, role: a.role, kind: a.kind};
      if (a.key !== undefined) d.key = a.key;
      if (a.value !== undefined) d.value = a.value;
      c.decisions.push(d);
    }
    c.summary = copyOf(r.session.summary, 'summary', modeOf(r));
    return c;
  });
  return {planHash: ph, cells};
}
// verify(adapter, world, record) → {ok, divergence}: replays a pasted record to check its sums and its summary.
function verify(A, world, rec) { const r = replay(A, world, rec); return {ok: !r.divergence, divergence: r.divergence}; }

// --- the report as text and HTML
// HTML escaping (the character class keeps "<" from meeting "/": build.mjs's escapeScript rewrites "</" when inlining).
const ESC = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]); }
// aarChart(series, w, h) → {w, h, max, paths: [{id, label, d}]}: plain SVG path strings (no d3), one per series of
// values by week (null: no point).
function aarChart(series, w, h) {
  w = w || 600; h = h || 200;
  let max = 0, len = 0;
  for (const s of series) { len = Math.max(len, s.values.length); for (const v of s.values) if (v != null && v > max) max = v; }
  const X = (k) => (len <= 1 ? w / 2 : (k * w) / (len - 1)), Y = (v) => (max > 0 ? h - (v * h) / max : h);
  const r1 = (x) => (Math.round(x * 10) / 10).toFixed(1);
  const paths = series.map((s) => {
    let d = '', pen = false;
    s.values.forEach((v, k) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + r1(X(k)) + ' ' + r1(Y(v)); pen = true; });
    return {id: s.id, label: s.label, d};
  });
  return {w, h, max, paths};
}
// The report's sections as lists of plain-text blocks: [{id, heading, lines, table?, chart?}] (shared by text and HTML).
function aarBlocks(report, fmt) {
  const f = fmtOf(fmt), L = f.locale, h = report.header, home = h.cell.home;
  const T = (k, p) => t(k, p, L), n = (k) => f.name(k), N = (k) => f.nameStart(k), c = (x) => f.count(x);
  // "day 43" or "never" (never "day never")
  const dayOr = (d) => (d >= 0 ? T('aar.day', {day: d}) : T('aar.never'));
  const roleName = (r) => { const tm = h.cell.teams.find((x) => x.role === r); return tm ? tm.name : T(ROLE_LABEL[r]); };
  const decLabel = (d) => {
    const cat = DEC_BY[d.kind], lab = T(cat.labelKey);
    if (cat.values && d.value !== undefined) { const v = cat.values.find((x) => x.value === d.value); return lab + ': ' + (v ? T(v.labelKey) : String(d.value)); }
    if (cat.param && d.value !== undefined) return lab + ': ' + (d.valueLabel || f.param(cat.param, d.value));
    return lab;
  };
  const injLabel = (x) => T(INJ_BY[x.kind].labelKey) + (x.key ? ' · ' + f.bare(x.key) : '');
  const blocks = [];
  // 1. header
  const hl = [T('aar.scenario', {code: h.code, strain: f.strain(h.params), country: n(h.pz)}),
    T('aar.cell', {cell: home ? T('cell.country.named', {country: n(home)}) : T('cell.international')}),
    T('aar.teams', {teams: h.cell.teams.map((x) => (x.name === T(ROLE_LABEL[x.role]) ? x.name : T(ROLE_LABEL[x.role]) + ' (' + x.name + ')')).join(', ')})];
  if (h.objectives) hl.push(T('aar.objectives', {text: h.objectives}));
  hl.push(T('aar.played', {n: h.played, planned: h.planned, start: h.start, end: h.end, why: T(WHY_LABEL[h.why])}));
  hl.push(T('footer.versions', {versions: 'sim ' + h.versions.sim + ', official ' + h.versions.official + ', exercise ' + h.versions.exercise}));
  hl.push(T('aar.hashes', {plan: h.planHash, turns: h.turnsHash}));
  if (h.checkFailed != null) hl.push(T('aar.checkFailed', {week: h.checkFailed}));
  blocks.push({id: 'header', heading: T('aar.s.header'), lines: hl});
  // 2. the reveal
  const rv = report.reveal, rl = [T('rv.world'), T('rv.cases', {rep: c(rv.world.cases[0]), tru: c(rv.world.cases[1])}),
    T('rv.dead', {rep: c(rv.world.deaths[0]), tru: c(rv.world.deaths[1])}), T('rv.fallen', {rep: rv.world.fallen[0], tru: rv.world.fallen[1]})];
  if (rv.home) {
    const o = rv.home.official, x = rv.home.truth;
    rl.push(T('rv.home', {Country: N(rv.home.key)}), o.asOf >= 0 ? T('rv.homeCases', {rep: c(o.cases), day: o.asOf, tru: c(x.victims)}) : T('rv.homeCasesNone', {tru: c(x.victims)}),
      T('rv.dead', {rep: c(o.deaths), tru: c(x.dead)}), T('rv.homeActive', {rep: c(o.active), tru: c(x.act)}),
      T('rv.homeStatus', {rep: f.ostatus(o.status), tru: f.status(x.status)}));
  }
  if (rv.gaps.length) { rl.push(T('rv.gaps')); for (const g of rv.gaps) rl.push(T('rv.gap', {Country: N(g.key), rep: c(g.cases), tru: c(g.victims)})); }
  if (rv.coverups.length) { rl.push(T('rv.coverups')); for (const x of rv.coverups.slice(0, 8)) rl.push(T('rv.coverup', {Country: N(x.key), n: x.days})); }
  rl.push(T('rv.silent', {n: rv.silent.count, v: c(rv.silent.victims)}), T('rv.frozen', {n: rv.frozen.count}));
  rl.push(T('rv.strain', {strain: f.strain(h.params)}), T('rv.origin', {country: n(h.pz)}));
  blocks.push({id: 'reveal', heading: T('aar.s.reveal'), lines: rl});
  // 3. week by week
  const seqLabel = new Map();
  for (const d of report.decisions) seqLabel.set(d.seq, decLabel(d));
  for (const x of report.injects) seqLabel.set(x.seq, injLabel(x));
  const head = home ? [T('aar.col.week'), T('aar.col.day'), T('aar.col.rep'), T('aar.col.asOf'), T('aar.col.own'), T('aar.col.worldRep'), T('aar.col.act'),
    T('aar.col.victims'), T('aar.col.worldVictims'), T('aar.col.injects'), T('aar.col.decisions')]
    : [T('aar.col.week'), T('aar.col.day'), T('aar.col.worldRep'), T('aar.col.asOf'), T('aar.col.worldVictims'), T('aar.col.injects'), T('aar.col.decisions')];
  const dash = T('aar.dash');
  const cells = (label, day, row, ins, dec) => {
    if (!row) return [label, String(day)].concat(head.slice(2).map(() => dash));
    const tail = [ins.map((s) => seqLabel.get(s)).join('; ') || dash, dec.map((s) => seqLabel.get(s)).join('; ') || dash];
    if (home) return [label, String(day), c(row.home.rep), row.home.asOf >= 0 ? String(row.home.asOf) : dash, row.home.own !== undefined ? c(row.home.own) : dash,
      c(row.world.rep), c(row.home.act), c(row.home.victims), c(row.world.victims)].concat(tail);
    return [label, String(day), c(row.world.rep), row.world.asOf >= 0 ? String(row.world.asOf) : dash, c(row.world.victims)].concat(tail);
  };
  const body = report.weeks.map((w) => cells(String(w.k), w.day, w.row, w.injects, w.decisions));
  body.push(cells(T('aar.endRow'), report.endRow.day, report.endRow.row, [], []));
  const series = home
    ? [{id: 'rep', label: T('aar.series.rep'), values: []}, {id: 'own', label: T('aar.series.own'), values: []}, {id: 'act', label: T('aar.series.act'), values: []}]
    : [{id: 'rep', label: T('aar.series.worldRep'), values: []}, {id: 'act', label: T('aar.series.worldVictims'), values: []}];
  for (const r of report.weeks.map((w) => w.row).concat([report.endRow.row])) {
    if (home) { series[0].values.push(r ? r.home.rep : null); series[1].values.push(r && r.home.own !== undefined ? r.home.own : null); series[2].values.push(r ? r.home.act : null); }
    else { series[0].values.push(r ? r.world.rep : null); series[1].values.push(r ? r.world.victims : null); }
  }
  blocks.push({id: 'weeks', heading: T('aar.s.weeks'), lines: [], table: {head, body},
    chart: {series, label: home ? T('aar.chart', {Country: N(home)}) : T('aar.chartWorld')}});
  // 4. decisions examined
  const dl = [];
  if (!report.decisions.length) dl.push(T('aar.dec.none'));
  for (const d of report.decisions) {
    dl.push(T('aar.dec.head', {week: d.k, role: roleName(d.role), label: decLabel(d) + (d.key && DEC_BY[d.kind].target === 'other' ? ' · ' + f.bare(d.key) : '')}));
    if (d.text) dl.push(d.text);
    dl.push(d.reason ? T('aar.dec.reason', {text: d.reason}) : T('aar.dec.noReason'));
    if (d.chips && d.chips.length) dl.push(T('aar.dec.chips', {list: d.chips.map((x) => T(REASON_CHIPS.find((r) => r.id === x).labelKey)).join(', ')}));
    if (d.conf) dl.push(T('log.conf', {conf: T(CONFIDENCE.find((r) => r.id === d.conf).labelKey)}));
    if (d.seen) dl.push(!home ? T('aar.dec.seenWorld', {rep: c(d.seen.rep), victims: c(d.seen.victims)})
      : d.seen.asOf >= 0 ? T('aar.dec.seen', {rep: c(d.seen.rep), asOf: d.seen.asOf, act: c(d.seen.act)}) : T('aar.dec.seenNone', {act: c(d.seen.act)}));
    if (d.lag != null) dl.push(T('aar.dec.lag', {n: d.lag}));
    // going public announces on the boundary day itself (the gated sequence's same-day row); orders and postures from the next
    if (d.effect === 'engine') dl.push(d.out.applied ? T('aar.dec.applied', {day: d.day + (d.kind === 'public' ? 0 : 1)}) : T('aar.dec.notApplied', {why: T(OUT_WHY[d.out.why] || 'why.ended')}));
    else dl.push(T(d.effect === 'request' ? 'aar.dec.request' : 'aar.dec.recorded'));
    if (d.standing != null) dl.push(d.standing >= 0 ? T(d.kind === 'air' ? 'aar.dec.standingAir' : 'aar.dec.standingBorder', {day: d.standing}) : T('aar.dec.standingNever'));
    if (d.loo) dl.push(home ? T('aar.dec.loo', {country: n(home), v: c(d.loo.v), day: d.loo.day, w: c(d.loo.w)}) : T('aar.dec.looWorld', {v: c(d.loo.v), day: d.loo.day, w: c(d.loo.w)}));
  }
  blocks.push({id: 'decisions', heading: T('aar.s.decisions'), lines: dl});
  // 5. the baseline
  const b = report.baseline, bl = [];
  if (!b) bl.push(T('aar.base.none'));
  else {
    bl.push(T('aar.base.intro'));
    if (b.home) {
      bl.push(T('aar.base.first', {country: n(b.home.key), a: dayOr(b.home.first[0]), b: dayOr(b.home.first[1])}),
        T('aar.base.report', {country: n(b.home.key), a: dayOr(b.home.report[0]), b: dayOr(b.home.report[1])}),
        T('aar.base.victims', {country: n(b.home.key), day: b.day, a: c(b.home.victims[0]), b: c(b.home.victims[1])}),
        T('aar.base.status', {country: n(b.home.key), a: f.status(b.home.status[0]), b: f.status(b.home.status[1])}));
    }
    bl.push(T('aar.base.world', {day: b.day, a: c(b.world.base), b: c(b.world.run)}));
    for (const x of b.changed) bl.push(T('aar.base.changed', {week: x.k, label: injLabel(x), what: outText(x.kind, x.now, x.key)}));
  }
  blocks.push({id: 'baseline', heading: T('aar.s.baseline'), lines: bl});
  // 6. injects
  const il = [];
  if (!report.injects.length) il.push(T('aar.inj.none'));
  for (const x of report.injects) {
    il.push(T('aar.inj.row', {week: x.k, day: x.day, label: injLabel(x)}) + ' · ' + (x.live ? T('inj.live') : T('inj.scheduled', {week: x.scheduled})) +
      (x.heldFrom != null ? ' · ' + T('inj.held', {week: x.heldFrom}) : ''));
    const line = actText(Object.assign({t: 'inject'}, x, {live: true, audience: x.audience, announced: x.announced}), {plan: {injects: []}, fmt: f});
    il.push(line ? T('aar.inj.room', {text: line.text}) : T(x.announced ? 'aar.inj.noLine' : 'aar.inj.silent'));
    if (x.kind === 'news') il.push(T('aar.inj.truthFlag', {flag: T(TRUTH_LABEL[x.truth || 'unknown'])}));
    if (x.tru && x.kind === 'leak') il.push(T('aar.inj.trueActive', {country: n(x.key), n: c(x.tru.act), status: f.status(x.tru.status)}));
    if (x.tru && x.tru.state) il.push(T('aar.inj.state', {Country: N(x.key), state: T(x.tru.state.key, x.tru.state.params)}));
    if (x.kind === 'import' && x.out.applied) il.push(T('aar.inj.seeded', {day: x.day}));
    if (x.out.applied === false && x.out.why) il.push(T('aar.dec.notApplied', {why: T(OUT_WHY[x.out.why])}));
  }
  if (report.unplayed) il.push(T('aar.inj.unplayed', {n: report.unplayed}));
  blocks.push({id: 'injects', heading: T('aar.s.injects'), lines: il});
  // 7. requests and answers
  const ql = [];
  if (!report.requests.length) ql.push(T('aar.req.none'));
  for (const r of report.requests) {
    ql.push(T('aar.req.row', {week: r.k, role: roleName(r.role), country: n(r.key), label: decLabel(r)}));
    if (r.answer) {
      const line = actText(Object.assign({key: r.key, role: r.role, value: r.value}, r.answer), {plan: {injects: []}, fmt: f});
      ql.push(T('aar.req.answered', {text: line ? line.text : dash}));
      if (r.tru) ql.push(T('aar.inj.state', {Country: N(r.key), state: T(r.tru.key, r.tru.params)}));
    } else ql.push(T(r.state === 'lapsed' ? 'aar.req.lapsed' : 'aar.req.pending'));
  }
  blocks.push({id: 'requests', heading: T('aar.s.requests'), lines: ql});
  // 8. comparison (on demand)
  if (report.compare) {
    const cl = [];
    for (const x of report.compare.cells) {
      cl.push(x.index === 0 ? T('aar.cmp.this') + ': ' + x.title : T('aar.cmp.cell', {i: x.index + 1, title: x.title}));
      if (!x.ok) { cl.push(T(x.reasonKey)); continue; }
      if (x.notLike) cl.push(T('aar.cmp.notLike'));
      if (x.verified != null) cl.push(T(x.verified ? 'aar.cmp.verified' : 'aar.cmp.notVerifiable') + (x.verified === false && x.otherBrowser ? ' · ' + T('aar.cmp.otherBrowser', {family: x.browser}) : ''));
      const e = x.summary.end;
      cl.push(T('aar.cmp.endVictims', {n: c(e.home ? e.home.victims : e.world.victims)}));
      if (e.home) { cl.push(T('aar.cmp.closures', {air: dayOr(e.home.airDay), border: dayOr(e.home.borderDay)})); cl.push(T('aar.cmp.public', {day: dayOr(e.home.publicDay)})); }
      cl.push(T('aar.cmp.decisions', {list: x.decisions.map((d) => T('aar.col.week') + ' ' + d.k + ': ' + decLabel(d) + (d.key && DEC_BY[d.kind].target === 'other' ? ' · ' + f.bare(d.key) : '')).join('; ') || dash}));
    }
    blocks.push({id: 'compare', heading: T('aar.s.compare'), lines: cl});
  }
  // 9. debrief prompts
  const pl = report.prompts.map((p) => {
    const q = Object.assign({}, p.params);
    if (q.what) q.what = T(q.what === 'air' ? 'what.air' : 'what.border');
    if (q.key) q.country = n(q.key);
    if (q.rep !== undefined) q.rep = c(q.rep);
    if (q.tru !== undefined) q.tru = c(q.tru);
    return T(p.key, q);
  });
  blocks.push({id: 'prompts', heading: T('aar.s.prompts'), lines: pl});
  // 10. what happened next (on demand)
  if (report.next) {
    const x = report.next, nl = [T('aar.next.label'), T('aar.next.text', {day: x.day, outcome: x.outcome || dash})];
    if (home) nl.push(T('aar.next.home', {Country: N(home), n: c(x.home)}));
    nl.push(T('aar.next.world', {n: c(x.world)}));
    blocks.push({id: 'next', heading: T('aar.s.next'), lines: nl});
  }
  // 11. footer
  blocks.push({id: 'footer', heading: null, lines: [T('footer.countries'), T('footer.versions', {versions: 'sim ' + h.versions.sim + ', official ' + h.versions.official + ', exercise ' + h.versions.exercise}), USE]});
  return blocks;
  function outText(kind, o, key) {
    if (kind === 'coverup') return o.branch === 'announced' ? T('inj.coverup.announced', {Country: N(key)}) : o.branch === 'neutral' ? T('tn.notCovering', {Country: N(key)}) : T('tn.ok');
    if (kind === 'import') return o.applied ? T('tn.ok') : T('tn.empty', {country: n(key)});
    if (kind === 'leak') return T(o.src === 'own' ? 'inj.leak.own' : 'inj.leak.field', {country: n(key), fig: c(o.fig), day: o.asOf});
    if (kind === 'silence') return o.form;
    return o.applied === false ? T(OUT_WHY[o.why] || 'tn.ended') : T('tn.ok');
  }
}
// aarText(report, fmt) → the report as plain text: the title, then the statement as the second paragraph, the sections,
// and the footer ending with the statement.
function aarText(report, fmt) {
  const f = fmtOf(fmt), blocks = aarBlocks(report, f), out = [t('aar.title', {title: report.header.title}, f.locale), '', USE, ''];
  for (const b of blocks) {
    if (b.heading) out.push(b.heading, '-'.repeat(Math.min(60, b.heading.length)));
    for (const l of b.lines) out.push(l);
    if (b.table) {
      const all = [b.table.head].concat(b.table.body), wid = b.table.head.map((_, j) => Math.max(...all.map((r) => String(r[j]).length)));
      for (const r of all) out.push(r.map((x, j) => (j < 2 ? String(x).padEnd(wid[j]) : String(x).padStart(wid[j]))).join('  ').replace(/\s+$/, ''));
    }
    out.push('');
  }
  return out.join('\n').replace(/\n+$/, '') + '\n';
}
const AAR_CSS = 'body{margin:0;padding:24px 16px;background:#fff;color:#1d1d1f;font:15px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}' +
  '.ex-aar{max-width:960px;margin:0 auto}.ex-aar h2{font-size:24px;margin:0 0 12px}.ex-aar h3{font-size:18px;margin:24px 0 8px}' +
  '.ex-aar p{margin:4px 0}.ex-aar .ex-use{font-style:italic}.ex-aar table{border-collapse:collapse;font-variant-numeric:tabular-nums;width:100%;font-size:13px}' +
  '.ex-aar th,.ex-aar td{border:1px solid #c8c8cc;padding:4px 6px;text-align:start;vertical-align:top}.ex-aar svg{display:block;max-width:100%;height:auto;margin:8px 0}' +
  '.ex-aar path{fill:none;stroke-width:2}.ex-aar .ex-line-rep{stroke:#1f6fb2}.ex-aar .ex-line-own{stroke:#8a5a00;stroke-dasharray:6 4}.ex-aar .ex-line-act{stroke:#b3261e}' +
  '.ex-aar ul{margin:4px 0;padding-inline-start:20px}@media print{body{padding:0}.ex-aar h3{break-after:avoid}.ex-aar table{break-inside:auto}}';
// aarHTML(report, fmt[, {standalone}]) → an HTML fragment (article.ex-aar) of the report, every value escaped;
function aarHTML(report, fmt, opts) {
  const f = fmtOf(fmt), blocks = aarBlocks(report, f), title = t('aar.title', {title: report.header.title}, f.locale);
  let html = '<article class="ex-aar" lang="' + esc(f.locale === 'pseudo' ? 'en' : f.locale) + '"><header><h2>' + esc(title) + '</h2><p class="ex-use">' + esc(USE) + '</p></header>';
  for (const b of blocks) {
    html += b.id === 'footer' ? '<footer>' : '<section class="ex-aar-' + esc(b.id) + '">';
    if (b.heading) html += '<h3>' + esc(b.heading) + '</h3>';
    if (b.table) {
      html += '<table><thead><tr>' + b.table.head.map((x) => '<th scope="col">' + esc(x) + '</th>').join('') + '</tr></thead><tbody>' +
        b.table.body.map((r) => '<tr>' + r.map((x, j) => (j === 0 ? '<th scope="row">' + esc(x) + '</th>' : '<td>' + esc(x) + '</td>')).join('') + '</tr>').join('') + '</tbody></table>';
      const ch = aarChart(b.chart.series, 600, 200);
      html += '<svg role="img" aria-label="' + esc(b.chart.label) + '" viewBox="0 0 ' + ch.w + ' ' + ch.h + '">' +
        ch.paths.filter((p) => p.d).map((p) => '<path class="ex-line-' + esc(p.id) + '" d="' + esc(p.d) + '"><' + 'title>' + esc(p.label) + '</title></path>').join('') + '</svg>';
    }
    for (const l of b.lines) html += '<p' + (l === USE ? ' class="ex-use"' : '') + '>' + esc(l) + '</p>';
    html += b.id === 'footer' ? '</footer>' : '</section>';
  }
  html += '</article>';
  if (!opts || !opts.standalone) return html;
  return '<' + '!doctype html><' + 'html lang="' + esc(f.locale === 'pseudo' ? 'en' : f.locale) + '"><' + 'head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><' + 'title>' +
    esc(title) + '</title><style>' + AAR_CSS + '</style></head><' + 'body>' + html + '</body></html>';
}

// --- the module
const ZExercise = {
  VERSION, USE, HEADER, STRINGS, t, pseudo, ROLES, DECISIONS, INJECTS, REASON_CHIPS, CONFIDENCE, NEWS_LIBRARY, LIMITS, PHASES,
  adapter, newPlan, newRecord, encode, decode, canonical, fnv1a32, planHash, turnsHash,
  replay, replayer, session, begin, resume, requestState, rehearse, findScenario, visibleEvents, brief, actText, facNote, logEntries, say,
  aar, aarText, aarHTML, aarChart, compare, prompts, verify, continuation,
  SKIP_BASELINE, skipOne,
  // exposed for tests (P10-x): the schema, the line breaker and the formatter defaults
  _internal: {SCHEMA, MODES, wrapLines, stripLine, utf8Length, sig2, CODES, WORLD_ARRAYS, ZOMBIE_FOG, summaryOf, entriesOf, textBytes, roomOf, ROOM}
};
return deepFreeze(ZExercise);
});
