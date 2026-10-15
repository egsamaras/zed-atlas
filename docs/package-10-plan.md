# Package 10: exercise mode and the intended use. The plan

Status: **final, the pre-registration.** The decisions in §0 are to be answered by Claude under the user's delegation of
2026-10-15, and recorded in §0.1, which the orchestrator adds before the plan commit. This is the planner's proposal of
2026-10-15 with two critics' amendments applied by the finaliser (§10: all 16 MUSTs applied; of 28 SHOULDs, 26 applied
in full and 2 in part). It builds on the judge's synthesis (base: the facilitator-first design D-FAC, Tier 1 only, with grafts from
the player-first design D-PLY and the minimal-robust design D-MIN) and on three mappers (UI, engine, tests and spec).
Every claim about the code was re-checked at the cited line on `main` at `1a31243` (tag v11 plus A33, clean tree). The
planner found four leak surfaces that no design or the judge listed (§0 D23) and corrected one ledger count (§5.3); the
critics found more (§10). Nothing in the repository was changed except this file, which is not committed. Under the
user's delegation the orchestrator answers §0, records the answers in §0.1, commits this plan and the planning exposure
entry (§1.1) on a branch `package-10` off `main`, and only then may any code change.

**The user's request.** Zed Atlas should become genuinely useful to governments and international health organisations
as a **training and tabletop-exercise tool** for outbreak decisions made on late, incomplete and sometimes withheld
official figures. It is **not a forecasting tool**. The concept note (claude.ai artifact `8xKaopYfdegfKD9au7qS2s`,
section 4) describes a 2–3 hour tabletop:
1. A facilitator picks a scenario code and briefs teams in roles: health ministry, border and aviation authority, and
   foreign affairs.
2. Each simulated week the teams see only the official figures and the news, then decide: close airports, seal borders,
   impose cordons, raise surveillance.
3. The facilitator injects events: a leaked report, a neighbour's silence, a cover-up exposed.
4. At the end the truth is revealed beside what the teams saw. The after-action review compares each decision with what
   was really happening, and with another team's run of the same outbreak.

Package 10 delivers two things:
- **(a) The intended-use statement** (training, exercises and communication; not forecasting or operational decisions)
  in the README, the in-app guide and the spec.
- **(b) Exercise mode:**
  - facilitator controls (week-by-week turns);
  - injects;
  - team roles;
  - a decision log with reasons;
  - an after-action report, viewable in the page, copyable, and downloadable where the host allows. The claude.ai
    artifact viewer blocks downloads that the page starts; package 12's offline build is where downloads work.

Later packages: 11 pathogen mode, 12 readiness for government networks, 13 credibility (§8). Exercise mode is designed to
work unchanged in pathogen mode and in an offline build, and its strings can be localised later.

**The user's delegation (2026-10-15):** "go ahead. finish all steps without asking my feedback. I will review at the end.
I trust you and you know what I want us to achieve."
- §0 lists each decision with its options and a recommendation, as in earlier plans.
- The orchestrator (Claude) answers each one. Each answer is recorded as **"decided by Claude under the user's
  delegation"**, for the user's end review.
- Where options differ, the conservative one is preferred:
  - the zombie engine's results do not change;
  - with fog off, and outside an exercise, the page behaves as before;
  - an exercise replays exactly from its record.
- The relayed request is not read as the user's approval of any particular option.

Contents: 0 decisions · 1 scope and guarantees · 2 the intended-use statement · 3 the exercise-mode design · 4 tests ·
5 spec, README and ledger handling · 6 builders and order · 7 acceptance and stop rules · 8 later packages and known
limits · 9 record · 10 review.

Words used throughout:
- **Cell:** the group playing one side on one screen.
- **Team:** a role within a cell.
- **Boundary:** the day a turn starts on.
- **Inject:** an event the facilitator adds.
- **Record:** the exercise's text form.
- **AAR:** the after-action report.
- **Truth:** the engine's state, which the official figures under-report.

---

## 0. Decisions (answered by Claude under the user's delegation)

There are 24 decisions and one sub-question, D2′. D1–D22 follow the judge's numbering. D23 is new from the planner's
code check; D2′ (the word "entertainment") and D24 (cross-browser replay) are new from the critics. Each decision has
options and a recommendation. The points that standing rules
already decide are listed at the end and are not asked.

**D1. Base and scope.**
- **(a)** D-FAC Tier 1 with the grafts of the judge's §3. Tier 2 (sync codes and follower devices), the Neighbours
  preset and the silence lens are cut or deferred.
- **(b)** D-MIN with grafts. It is the most robust skeleton, but it cannot expose a cover-up, let a government go
  public, import cases or show a ministry its own count, and most of this package's features would have to be grafted
  onto a design whose core principle rejects them.
- **(c)** D-FAC including Tier 2.

*Recommendation: (a).* The judge scored it 8.35 against D-MIN's 8.00 and D-PLY's 7.55. It needs the fewest grafts to meet
the concept note, and those grafts carry the lowest risk.

**D2. The intended-use statement.** One constant, `ZExercise.USE`, is quoted verbatim everywhere (§2):

> Zed Atlas is for training, tabletop exercises and public communication: practising decisions made on late, incomplete
> and sometimes withheld official figures, and showing why acting on imperfect information matters. It is not a
> forecasting tool. Its virus is fictional and its settings are illustrative; it does not predict any real outbreak and
> must not be used to plan, predict or justify real decisions or live responses.

It goes in these places:
- README line 3, edited in place so no line moves;
- a new final README section;
- SPEC §1.1, at `SPEC.md:68`, edited in place;
- a third paragraph of the guide's `g-what` section;
- the planner's first screen, briefing card 1, the AAR's header and footer, and the opening lines of every copied or
  saved text.

The options:
- **(a)** The places listed above. The README names the audience generically as "governments and international health
  organisations"; page text names no real organisation. This keeps SPEC §1.1's rule (`SPEC.md:68`), and the guide keeps
  its 9 sections (smoke pin `tools/smoke.mjs:853`).
- **(b)** (a), and the statement also goes in the masthead standfirst. That breaks the exact standfirst pin
  (`tools/smoke.mjs:749`).
- **(c)** README and SPEC only.

*Recommendation: (a).* P10-9 (the spec and the README) and U10-1 (the rendered guide, the planner and card 1) enforce
that every copy is verbatim.

**D2′. The word "entertainment"** (README line 3 and `SPEC.md:68` both call the product entertainment today). Replacing
the sentence repositions the product, so it is asked separately:
- **(i)** The statement replaces it: README line 3's "It is entertainment, and the virus is imaginary." becomes "The virus
  is imaginary. " plus the statement, and `SPEC.md:68` likewise (§2).
- **(ii)** Both: "It is entertainment, and a tool for training and exercises. The virus is imaginary. " plus the
  statement.

*Recommendation: (i).* A page offered to ministries for training cannot also call itself entertainment without
undercutting the statement's "must not be used to plan, predict or justify real decisions"; the statement already names
public communication. This repositioning is listed for the user's end review.

**D3. Seats and the team model.**
- **(a)** Two kinds of cell, each on one shared screen:
  - a **Country cell** plays one government, its home country, with the roles Health ministry, Border and aviation
    authority, and Foreign affairs;
  - an **International cell** plays a health body with world reach, with the roles Health emergencies, Travel advice
    and External relations. It owns the world levers surveillance, travel policy and cordons.

  Several cells run the same plan on their own devices and are compared by pasting their records. Team names and
  exercise objectives can be edited; the role catalogue is fixed.
- **(b)** (a), plus a Neighbours preset: 2–4 governments in one run on one screen.
- **(c)** Tier 2: follower devices and cells linked by typed codes.

*Recommendation: (a).* The record keeps `teams[]` and a home per cell, so (b) can be added later. (b) goes to B.2: on one
shared screen every government would see the others' internal counts and requests. (c) goes to package 12 or later, if
facilitators ask for it.

**D4. Engine access.**
- **(a)** The adapter uses only the members of **the engine contract**, one enumerated list (§3.2) that D4, P10-7 and
  A34's §3.7 text all quote. In short:
  - the public calls `step`, `clone`, `setOverride`, `setParams` and `seedOutbreak`;
  - the contract reads `_knAct`, `_knAsOf`, `_knPub`, `state`, `history`, `hist`, `dayView`, `day`, `outcome`,
    `events`, `world`, `params` and `overrides`, and `_annAt` (read only, for the Truth now sheet and the AAR only);
  - the observer's `sample`, `view`, `reports`, `world`, `lastDay`, `reveal` and `clone`;
  - **one gated private sequence**, used only by the adapter: check `_denying(i)`, then call
    `_announce(i, 'delay' | 'leak')`, then `_writeRow()`, then the same-day `obs.sample()`, then the page's
    `fogInvalidate()`.

  A34 adds `_announce`, `_writeRow`, `_denying` and the read of `_annAt` to §3.7's private-member contract. P10-7's Proxy
  test pins the list and the sequence. `src/sim.js` and `src/official.js` stay byte-identical.
- **(b)** Public calls only. That rules out "go public now" and "cover-up exposed".
- **(c)** An engine hook. That brings `baseline-v9`, identity runs, a realism re-measure and stale guide scores
  (`build.mjs` hashes `src/sim.js`), as package 9 paid for.

*Recommendation: (a).* It is the only way to deliver the two moments the concept note centres on, going public and a
cover-up exposed, without changing engine bytes. It is verified in §1.3.

**D5. Turns.**
- **(a)** Turns run as follows:
  - **Length.** A turn is `ZOfficial.CONSTANTS.CADENCE` days (7, read at runtime, `src/official.js:54`). The facilitator
    may play 1–4 weeks in one turn, recorded per turn.
  - **When actions happen.** Actions happen only at boundaries, after the boundary day's step and sample. They are
    applied in the order they were made (each act gets a sequence number). The flow puts the rule answers to requests
    first, then injects in issue order, then the committed decisions in team order and then entry order.
  - **Re-sampling.** Every action that rewrites the day's history row (an import, an admission, going public) is
    followed at once by a same-day `obs.sample()` and `fogInvalidate()`.
  - **Staging.** Decisions are staged and stay editable until commit. "Reopen week k" is allowed only while no act has
    followed the commit (no inject, answer or rule act issued after it); after such an act it is disabled with the
    reason "An inject followed the commit: decisions stand". Reopen rebuilds boundary b by exact replay with the turn's
    acts before the commit, returns the committed decisions to staged, and moves their acts to the record's
    `withdrawn` list (kept for the log, never replayed). A new commit gives the decisions fresh sequence numbers after
    every earlier act. So the room can never revise a decision after seeing a later inject, and acts never reorder.
  - **Play.** Play starts only from "Play N weeks", capped at the planned last week. `frame()` stops on the boundary
    day. Under reduced motion the week advances at once.
  - **End.** The exercise ends at the planned week, when the run reaches its outcome (it stops on the outcome day), or
    when the facilitator ends it. "End now" acts only at a boundary (in `decide` or `ready`); during `play` it is
    disabled with "Pause at the end of this week first".
  - **Countdown.** An optional countdown uses `performance.now()` deltas. It is display only and not part of the replay.
- **(b)** Day-by-day stepping with decisions at any time.

*Recommendation: (a).*

**D6. Start and scenario preparation.**
- **(a)** A headless rehearsal prepares the exercise:
  - **Start day.** For a Country cell it is max(the first official report anywhere, the home's first true infection
    − L days), where the lead L is chosen by the facilitator from 7 to 28 days (default 14) and recorded, so repeat
    players cannot learn a fixed lead; for an International cell, the first official report. A day N chosen by the
    facilitator is also offered. The briefing never states the rule. Both start rules are computed from the plain run,
    which is identical to the exercise run up to the start, because nothing acts earlier.
  - **Scenarios the cell cannot use fully.** With `responses`, `denial` or `ownFigures` off, the planner warns, and
    the dependent levers and injects are marked unsupported with their reason: the ministry's own count needs
    `responses` and `ownFigures`; going public and a cover-up admission need `denial`. Nothing is refused.
  - **"Find a scenario".** It tries up to 40 seeds (seed, seed + 1, …) of the same strain and patient zero.
  - **Refusals and warnings.** A plan whose run ends before its start day is refused. A warning appears when nothing
    reaches the home within the window, or when the run ends before the planned last week.
  - **Unsupported levers and injects.** Those the scenario cannot support (`adapter.supports` false) are disabled, with
    the reason shown.
- **(b)** Always start at the first report, with no rehearsal.

*Recommendation: (a).* D-FAC's probe found that only 30 of 96 baselines reach the home country within 8 turns
(`p10/facilitator-first/probe.mjs`), so without help a facilitator often prepares a session in which nothing happens to
the room's country.

**D7. The decision catalogue** (§3.6).
- **(a)** These decisions:
  - **Engine decisions:**
    - home airports and home borders, each set to Standing policy, Closed by order or Kept open by order
      (`setOverride`);
    - "Go public now" for the Health ministry, gated as in D4;
    - the International cell's three world levers (`setParams`).

    Military stays with the facilitator.
  - **Recorded-only decisions,** shown with a "Recorded only" chip: national surveillance and testing, national
    cordons, hospitals and isolation, public guidance, screening arrivals, travel advice, requests, assistance, consular
    action, "No change this week" and Other.
  - **Help texts** carry the engine's caveats:
    - a sealed border cuts **inbound** crossings only (`src/sim.js:3535-3537`);
    - "Kept open by order" holds even after the government collapses (`src/sim.js:2919`, `:2569`);
    - Standing policy does not reopen a closure the government's own rules already put in force (`src/sim.js:2565-2569`);
    - lowering travel policy cancels closures that are ordered but not yet in force (`src/sim.js:4231`, `:4252-4261`);
    - grounding flights is public.
  - **Effect classes.** Each decision's effect class is stored in the record and validated on import.
  - **When orders stop.** Order controls are disabled once the home is officially No data or Fallen.
- **(b)** Engine decisions only.

*Recommendation: (a).*

**D8. What a Country cell sees beyond the public figures.**
- **(a)** The Health ministry sees its own count, labelled "Not public": active cases, data day and report day from
  `_knAct`, `_knAsOf` and `_knPub` (`src/sim.js:1847-1876`). Before detection it reads "Your ministry has confirmed no
  cases". The Border and aviation pane lists the home's partners and neighbours with their official status.
- **(b)** Public figures only.

*Recommendation: (a).* In a Country cell the whole room is that government, so it shows nothing the government would not
know.

**D9. Foreign affairs requests.**
- **(a)** Two kinds of request:
  - **"Share your figures"** to country X is answered by rule at the next boundary. If X has announced, it shares its
    own count (its latest report when the count is unavailable). Otherwise it replies "no cases to report", and the AAR
    reveals whether X was unaware or covering up.
  - **Closure and assistance requests** go to the facilitator's queue. Agree applies an `answer` act (`setOverride` on X
    for a closure); Decline and No reply are recorded. Unanswered requests lapse at the next commit.
- **(b)** Every request goes to the facilitator.

*Recommendation: (a).* Answering "share your figures" by rule keeps it deterministic and saves the facilitator's time.

**D10. Injects in package 10** (§3.7).
- **(a)** These injects:
  - **News:** custom text or from a library, with a truth flag shown only in the AAR.
  - **Leaked report:** X's own government count when X knows its outbreak; otherwise a "field estimate" of X's true
    active cases rounded to 2 significant figures. The figure is stored as `fig` and checked on replay.
  - **Silence spotlight:** computed from public data only.
  - **Another government's order:** `setOverride` on a country other than the home.
  - **World posture:** `setParams`; in Country cells only.
  - **Imported cases:** `seedOutbreak` plus a same-day sample. The room may see "Unconfirmed reports of infected
    travellers arriving in X". The engine's `outbreak` event is hidden, and the AAR marks the arrival as made by the
    facilitator. It always issues its room text; when T has nobody left to infect it records `applied: false`.
  - **Cover-up exposed:** three branches, decided at issue time, never disabled on the projector:
    - X is denying (`_denying(X)`): the gated admission;
    - X has already announced (a public fact, read from the official view): refused with the public reason "X has
      already announced", which is safe on the projector, and recorded `applied: false`;
    - otherwise (unaware, hiding, or clean): the neutral news line "Reports of hidden attacks in X; the government
      denies them".

    The branch taken is recorded.

  Each inject has an audience (all, or one team) and is announced or silent. Scheduled injects come from the plan;
  injects added live are flagged. Whether a truth-dependent inject can apply is shown only in the facilitator's stamped
  views (D13), never on the projector.
- **(b)** (a) plus the silence lens: masking a country's publications in the observer facade.
- **(c)** (a) plus extending a denial (a write to `_annAt`).

*Recommendation: (a).* (b) goes to B.2; the observer facade in `src/app.js` is exactly six call sites (569, 571, 573,
587, 629, 5159). (c) was unreliable in D-PLY's probe, because daily leaks and forced announcements still apply.

**D11. Reasons for decisions.**
- **(a)** A reason is prompted for every decision, as free text or reason chips; confidence is optional. Committing
  with missing reasons needs a second press, and the AAR flags "no reason recorded".
- **(b)** Reasons are required and block the commit.
- **(c)** Reasons are optional and never prompted.

*Recommendation: (a).* The facilitator never has to fight the tool under the clock.

**D12. Locks and leak guards during play** (§3.14 lists every surface).
- **(a)** Fog is forced through an `ex.lock` term in `fogActive` (`src/app.js:533`). `setFog` is never called, so
  `zed.fog` is never written (`:5988`). The fog controls are disabled with the reason "Locked during the exercise". In
  addition:
  - **Hidden or not computed:**
    - "Was it luck?" (`#odds`, `#ec-odds`); `runOdds` returns at once;
    - `intervene`'s ghost lines and projections, which are true futures; exercise actions reuse only its refresh;
    - `#response`, `#cp-start` and `#cp-strain`.
  - **The country panel's orders.** `#cp-air` and `#cp-border` become "Propose: ground flights" and "Propose: seal
    borders", prefilled for the team that governs that country.
  - **Every path that writes the engine** is guarded under `ex.lock`, with the reason in `#ex-status` and visibly in
    `#transport-status`: `toggleOverride`, `onResponseChange`, `intervene`, `runOdds`, `replay`, `newSeed`,
    `leaveDemo`, `openSetup`, `startRun` (except the exercise's own adoption path) and the `#cp-start` and `#cp-strain`
    handlers (§3.14 lists each with its line). Only `adapter.apply` and the exercise's `stepLive` calls touch the run.
  - **Setup.** The setup drawer cannot open. `#btn-setup` reads "Exercise", loses its `aria-expanded` while it acts as a
    link, and takes focus to the facilitator panel.
  - **URL.** The URL hash is cleared once at the start (try/catch). It is never written, and `hashchange` is ignored.
  - **Origin and strain.** Patient zero and the strain are concealed (D23), the headline's "Patient zero confirmed"
    fallback included.
  - **Shortcuts.** R, N, S, F and "." do nothing and say why; Space only plays or pauses within a turn. While
    `#ex-sheet` is open it is modal like the guide: only Esc acts.
  - **End.** The end card is replaced by the reveal. "Show the true map" is available only after the reveal.
  - **Observer failure.** A halt cover appears with "Copy the record" instead of falling back to the truth. `fogFail`
    under `ex.lock` neither calls `fogRefresh()` nor announces "you see the true state"; the cover is opaque and the page
    behind it is inert until Leave, so no later render (a hover, a resize) can draw the truth.
  - **ZedDebug.** It still exposes the truth; this is recorded as a B.1 limit.
- **(b)** Hide the World response panel only and trust the room.

*Recommendation: (a).*

**D13. What the facilitator sees.**
- **(a)** A projector-safe control panel that shows no truth and no unplayed inject's content. It holds the turn, the
  injects due as opaque labels only ("Inject 2 of 3 due", with "Issue next" and "Issue all"), the request queue, notes,
  the record and the session clock. It never shows an inject's kind, target or text before it is issued, and never
  disables a truth-dependent inject (D10).
- **(b)** A separate "Truth now" sheet opened by two presses, with a persistent stamp "Facilitator view: shows the true
  state". It shows the home's and its neighbours' true state, who is hiding or denying, and whether each scheduled
  inject can still apply. It goes with a run sheet copied at preparation time, also opened by two presses, which lists
  this week's due injects first with their kind, target, text and an Issue button each. The run sheet and briefing card
  4 tell the facilitator to blank the projector before any two-press view.
- **(c)** The run sheet only.

*Recommendation: (a) plus (b).*

**D14. The record format and reproducibility** (§3.10).
- **(a)** The record:
  - **Form.** Four parts: the line `ZED-EXERCISE 1`; the statement `USE` (ignored when parsed); canonical JSON written
    in lines of at most 64 characters, never broken beside any whitespace character (JavaScript's `\s`, which includes
    U+00A0 and U+3000); and `CHECK xxxxxxxx`. The reader strips only spaces, tabs and CRs at line ends and starts, so
    the line breaks and spaces that mail and chat clients add are tolerated and nothing else is removed.
  - **The check.** It is FNV-1a 32 over the canonical JSON without `meta`.
  - **Contents.**
    - Engine: the engine mode, `ZSim.VERSION`, `ZOfficial.VERSION`, `ZExercise.VERSION` and a world fingerprint.
    - Scenario: as captured at the start. The setup's code cannot be used, because it absorbs lever changes made mid-run
      (`src/app.js:4576-4577`).
    - Per turn: its day, its weeks and every act with its recorded outcome and effect class.
    - Per turn, a check sum (an 8-hex hash) over the truth row's world series, the official world sums and the event
      count, and the same sum on the end day (`session.end.sum`), so the last played week is checked too. It is never a
      readable true figure.
    - After the reveal only, a summary of the figures the AAR's comparison needs (D24).
  - **Limits.** 512 KB in all; a reason of at most 800 characters; at most 600 entries; at most 52 turns.
  - **Refusals.** Unknown fields or kinds, a mismatched engine or world, a failed check, and control, line-separator
    (U+2028, U+2029) or bidirectional override characters are refused, each with a stated reason.
  - **Safety.** Text from imported records reaches the DOM only through `textContent` or `esc`. Records never go into
    the URL.
- **(b)** The scenario code plus a list of actions, without a check or per-turn sums.

*Recommendation: (a).*

**D15. Persistence.**
- **(a)** One `localStorage` key, `zed.exercise`, holding the record text:
  - every access is wrapped in try/catch;
  - it is written synchronously after every applied act (inject, answer, rule act, decision), at Commit, at Play and
    at every phase change, so a reload never loses an act the room has seen; only staged edits and notes are written
    debounced;
  - a resume banner offers Resume or a two-press Discard;
  - the key is cleared only on Leave or Discard. Leave starts the demo;
  - a visible note says the exercise is saved on this device; when storage is blocked the panel says "Copy the record
    at the end of each week";
  - Copy record and paste-to-resume always work.
- **(b)** `sessionStorage`, which a closed tab loses.
- **(c)** No storage.

*Recommendation: (a).* A tab closed by mistake must not cost a 2–3 hour session. A34 amends `SPEC.md:1470` and README
`:501`.

**D16. Copy, Save and Print.**
- **(a)** Three ways out:
  - **Copy** uses `copyCode`'s pattern (`src/app.js:4903-4911`): the clipboard, falling back to selecting a read-only
    textarea. Before the reveal the record holds unplayed injects and truth flags, so its fallback textarea opens only
    inside a stamped facilitator sheet after a second press ("Show the record on this screen"); the halt cover's Copy
    follows the same rule. After the reveal the fallback selects at once, as `copyCode` does.
  - **Save** offers Save report (`.html`: static, escaped, no script, no external request) and Save record (`.txt`).
    Both are offered only when `window.self === window.top`, and only on the user's click. In a framed page, as in the
    artifact viewer, they are hidden and a visible note says to use Copy.
  - **Print.** An `@media print` stylesheet covers the AAR, the briefing and the run sheet. The page never calls
    `print()`.
- **(b)** Copy and Print only; Save waits for package 12.

*Recommendation: (a).* A34 amends `SPEC.md:1198`, `:1469` and `:1909`, and README `:499`.

**D17. The after-action review** (§3.12).
- **(a)** This content:
  - the reveal, from `obs.reveal()` on the end day;
  - week by week, what the teams saw against what was true;
  - each decision examined: what was seen against what was true on its day, the information lag, and "your order"
    against "standing policy did this on day X";
  - a baseline run with no team decisions and the injects kept, always shown. It is a counterfactual replay (§3.10):
    each kept inject's gate and figure are re-evaluated on the baseline's own state, and the changed outcomes are
    shown as such;
  - a leave-one-out replay for each engine decision, on demand only, worded "in this run; decisions interact", never as
    odds;
  - the injects and the truth behind each one, from the exercise run's recorded outcomes;
  - comparison with up to 6 pasted records. It is refused unless the plan hash and versions match, and warned "not like
    for like" when the live injects differ. It reads each record's summary (D24);
  - debrief prompts generated by rule, phrased neutrally: what was known, what it cost and what it bought, never
    presuming that a closure was right (IHR (2005) article 43 limits travel measures);
  - a chart with a table equivalent;
  - an optional continuation to the outbreak's end with the team's last orders kept, labelled as fiction;
  - the footer line "Countries are real; their simulated behaviour is not a judgement of any real government or its
    people.", also on briefing card 4.

  It is computed in slices (`runSliced`; no worker, A12).
- **(b)** What was seen against what was true only.
- **(c)** (a) with every leave-one-out replay precomputed.

*Recommendation: (a).*

**D18. Code placement.**
- **(a)** A new `src/exercise.js` (`ZExercise`):
  - UMD, with no DOM, d3, `Math.random`, `Date.now` or `performance`;
  - inlined at `<!--@EXERCISE-->` between `<!--@OFFICIAL-->` and `<!--@APP-->`, so `INLINE_SCRIPTS` becomes 6
    (`build.mjs:30-32`, `test/build.test.mjs:48-52`);
  - `ZExercise.adapter(ZSim, ZOfficial)` is the only code that touches the engine, and the role panes are built from
    `adapter.levers()`;
  - the page DOM is a new section of `src/app.js`. If the module is missing or throws, or `ZOfficial` is absent, the
    exercise entry is hidden.
- **(b)** Everything in `src/app.js`. That needs no build change, but the record, the replay and the AAR could then be
  tested only in a browser.

*Recommendation: (a).*

**D19. Localisation and portability.**
- **(a)** Strings, layout and dependencies:
  - **Strings.** `ZExercise.STRINGS.en` is keyed, with named placeholders and plurals through `Intl.PluralRules`.
    Country names and numbers come from formatters the page passes in.
  - **Layout.** The exercise CSS uses logical properties only.
  - **Wording.** Exercise strings never say "zombie" or "region" (U4-7). The mode's own vocabulary comes from the
    adapter.
  - **Tests.** A pseudo-locale test is included.
  - **Engine text.** Event texts stay English; that debt belongs to package 12.
  - **Modes.** The record's engine mode refuses replays across modes.
  - **Dependencies.** Exercise code depends on no CDN, storage, clipboard or network, and adds no new d3 use.
- **(b)** English strings inline, localised later.

*Recommendation: (a).*

**D20. Entry point.**
- **(a)** A "Tabletop exercise" block **at the end** of the setup drawer, after `#btn-start`, so the drawer's existing
  focus order and its smoke checks stay unchanged. It holds "Plan an exercise" and "Open a plan or record". The guide's
  `g-what` paragraph points to it. There is no new shortcut and no new masthead button; only `#btn-setup`'s label
  changes during an exercise.
- **(b)** A fifth masthead button. The masthead already wraps under 480 px (`src/styles.css:2111-2118`).

*Recommendation: (a).*

**D21. Spec, tests and size.**
- **(a)** These changes:
  - **A34** amends §0.2, §1.1, §3.7, §4.2, §5 (the introduction), §5.3, §5.7, §5.8 item 1, §5.9, §6 (the default
    state on load), §7.1, §7.2, §7.6, §7.7 (correcting the stale page bound at `:1860`), §7.8 items 6 and 10, §8, B.1
    and B.2 (its heading included). It adds a new §3.9
    (`ZExercise`) and a new §5.10 (Exercise mode).
  - **spec-check item 10** extends to `ZExercise`'s members in §3.9; the item count stays 17.
  - **The page bound** becomes 1,360,000 bytes or less (§7); `MAX_BYTES` stays 2 MB.
  - **The citation ledger** is re-pointed by A28 U3's method for every cited file the package edits.
- **(b)** As (a) without the item 10 extension. A P10 test would then check §3.9 instead.

*Recommendation: (a).* §3.9 is exactly what item 10 exists to check.

**D22. Release.**
- **(a)** Merging, tagging v12 and republishing the artifact wait for the user's end review.
- **(b)** The orchestrator merges and republishes under the delegation.

*Recommendation: (a).* Republishing changes what the user's existing artifact link shows. The delegation covers "all
steps", but the user said "I will review at the end".

**D23. What the room learns about the outbreak's origin and strain** (new; found by the planner).
- **Where they leak today.** Outside the setup drawer and the crosshair (the judge's list), these surfaces name patient
  zero or the strain, in fog too:
  - the Day tile's sub-line "Began in {country} · {strain}" (`src/app.js:2375` in fog, `:2399`);
  - the fog panel's "Patient zero began here. No reported cases yet." (`:4087`);
  - the region tooltip's "Patient zero began here" (`:1596`, `:1615`);
  - the Regions list's "Patient zero" tag and its aria text (`:3966-3984`, `:4010-4029`);
  - the region dot class `is-pz` (`:1177-1183`);
  - the `outbreak` event and its callout (`:3191`). The event is visible in fog by rule, as "the player's own seeding"
    (`SPEC.md` §5.9; `FOG_NEVER` at `:656` does not hold it);
  - `resetLive`'s text (`:5687-5690`);
  - `#cp-strain` and `#cp-start` (`src/index.html:69`, `:87`);
  - the headline's fallback "Patient zero confirmed", written by `setHeadline(null)` (`src/app.js:3150`) whenever no
    event is visible in the last 10 days (`headlineForView`, `:3156-3166`), and static at `src/index.html:9`. With
    `outbreak` hidden an exercise reaches it often (found by a critic).
- **(a)** All are concealed during an exercise unless the plan discloses them. There are two flags, "Tell the room the
  strain" and "Tell the room where it began", both off by default. A disclosed strain shows its preset name and blurb in
  briefing card 2. The headline's fallback becomes the guarded `t()` text "No new official reports", and the exercise
  start and Resume set the headline before the desk is shown, so the static text never shows. The AAR always discloses
  both. After the reveal, "Show the true map" labels a country seeded by an import (engine `via` 1, other than patient
  zero's) "Seeded by the facilitator on day b" instead of "Patient zero" (`originHTML` `:4065`, `firstCaseText`
  `:1857`, the route glyph `STEP_HOW.origin` `:323`), because `seedOutbreak` marks it as an origin
  (`src/sim.js:2211`).
- **(b)** Always disclosed.
- **(c)** Never disclosed, not even optionally.

*Recommendation: (a).* In a real outbreak the origin is unknown at first. The leak scan (U10-7) checks names as well as
figures.

**D24. Records across browsers** (new; found by both critics). `SPEC.md:842`: cross-browser bit-equality is best-effort
only, because `Math.exp`, `Math.log` and `Math.cos` may differ in the last ulp. Resume on another device and Compare
(which today replays every pasted record) assume it. A cell on Safari compared on Chrome could be refused, which defeats
the concept note's "another team's run".
- **(a)** Summaries, with replay as verification:
  - `meta.browser` records the browser engine family ("blink", "gecko", "webkit" or "node"; display only);
  - at the reveal, when the truth is no longer secret, the page writes a CHECK-covered `session.summary`: per turn, the
    home's reported, own and true active cases, its victims, and the world's reported cases and victims; at the end,
    the home's victims and status, its airport and border closure days, the day it went public, and the world's
    victims;
  - Compare accepts only records that reached the reveal, reads their summaries, and replays each only to verify it,
    marking the cell "verified here" or "not verifiable in this browser". Each record's own decisions and timing need no
    replay;
  - Resume and replay stay exact only on the same browser engine. The halt cover says "on another device with the same
    browser"; the run sheet and briefing card 4 advise one browser for every cell; a divergence message names the likely
    cause when `meta.browser` differs;
  - a B.1 limit and a README line state it.
- **(b)** The minimum: the same-browser rule, the B.1 limit, the README line and the divergence message, with Compare
  still refusing a record that does not replay (it would then show only each record's decisions and timing).

*Recommendation: (a).* Comparing cells is the concept note's end point, and rooms often mix browsers. The summary adds
no truth before the reveal, and the CHECK covers it like the rest of the record (it catches damage, not editing: B.1).

**Not asked, because standing rules or the delegation decide them:**
- `src/sim.js` and `src/official.js` do not change. A design need for an engine change is a stop (§7.2), never a hook
  added under the delegation.
- Held-out handling is unchanged. Package 10 runs no realism, held-out or identity measurement, because the engine is
  unchanged.
- Held-out-adjacent reads are logged as packages 7–9 did: one entry appended to the `exposures` array of each of the two
  held-out references (`data/reference/sars-2003*` and `data/reference/mpox-2022*`), which `SPEC.md:1910` allows. The
  orchestrator writes one entry for the planning reads (§9.2, §9.4) in the plan commit; I writes one at acceptance for
  the gate and acceptance builds, the smoke and the reviewers' page reads (`SPEC.md:1814` counts a read of the built page
  as an exposure). Each is written by an in-memory append that changes nothing else in either file, prints only
  "appended", and never prints either file. ZDATA and the data hashes are unaffected (as in packages 7–9).
- Every timing is judged on a quiet machine, with a 1-minute load of 3.0 or less (`SPEC.md` §7.7).
- No byte budget for spec text (A33): the spec pass is complete and clear.
- During planning nobody runs `npm test`, `test:perf`, the smoke or `npm run build`. Builders use scratch builds
  (`build({outFile})`) and single test files until acceptance (§6).

### 0.1 The answers (decided by Claude under the user's delegation of 2026-10-15)

**D1 (a), D2 (a), D2′ (i), D3 (a), D4 (a), D5 (a), D6 (a), D7 (a), D8 (a), D9 (a), D10 (a), D11 (a), D12 (a), D13 (a) plus (b), D14 (a), D15 (a), D16 (a), D17 (a), D18 (a), D19 (a), D20 (a), D21 (a), D22 (a), D23 (a), D24 (a)**: each the recommendation, decided by Claude under the user's delegation of 2026-10-15 ("finish all steps without asking my feedback. I will review at the end."), for the user's end review. None departs from a recommendation. Two are flagged for that review: **D2′ (i)**, which drops "entertainment" from the README and SPEC §1.1, and **D22 (a)**, under which package 10 is not merged, tagged or republished before the review. Under D22 (a) the later packages of the preparedness programme (11 pathogen mode, 12 government-network readiness, 13 credibility) branch from `package-10` in turn, and every branch is pushed to the private GitHub repository as a backup; `main` and the live artifact stay at v11 until the user decides.

---

## 1. Scope and guarantees

### 1.1 What changes
- The page gains exercise mode (§3) and the intended-use statement (§2).
- New files: `src/exercise.js`, `test/exercise.test.mjs` and this plan, `docs/package-10-plan.md` (the plan commit).
- Edited files: `src/app.js`, `src/index.html`, `src/styles.css`, `build.mjs`, `test/build.test.mjs`,
  `tools/smoke.mjs`, `docs/package-6-truth-reads.md`, `README.md`, `SPEC.md`, `tools/spec-check.mjs` (§5.1's edits
  only) and `tools/spec-cite-ledger.json` (re-point only).
- `dist/index.html`, which is tracked (`.gitignore`: "dist/index.html is tracked: it is the published page"). It
  changes only through the gate and acceptance builds, is committed on `package-10`, and is not republished (D22).
- The two held-out references, `data/reference/sars-2003*` and `data/reference/mpox-2022*`: their `exposures` arrays
  only, one entry each in the plan commit and one each at acceptance (§0, "Not asked"). Nobody opens or prints them.

### 1.2 What stays the same (each is an acceptance item)
- **G-engine.** `src/sim.js` equals `tools/baseline-v8/sim.js` byte for byte: sha256
  `8e56f9cd1f5758d4302ce62dba2e77db76634ed0237b313efdc4cd114a9cd5af`, checked by `cmp` and `shasum -a 256` on 2026-10-15.
  `src/official.js` keeps sha256 `20917397185cb972b6b24704b5e0fd55e3fe10ba661b07526cc3a089c05faefe`. ZDATA stays
  `e125cde4…`, as pinned by P6-0 (`test/official.test.mjs:119-126`; the planner did not recompute it). No data file
  changes except the two exposure entries per held-out reference (§1.1), which `SPEC.md:1910` allows. The guide's
  realism scores stay fresh, because `build.mjs` hashes only `src/sim.js` and ZDATA.
- **G-off.** With no exercise open, every run is as before, and every surface is as before except three intended
  additions: the "Tabletop exercise" block at the end of the setup drawer, the third `g-what` paragraph of the guide,
  and the resume banner whenever `zed.exercise` holds a record. In detail:
  - every new code path in `src/app.js` is guarded by `ex.on` or `ex.lock`, both false outside an exercise;
  - `fogActive()` is unchanged while `ex.lock` is false;
  - the "Tabletop exercise" block sits after `#btn-start`, so the drawer's focus order is unchanged;
  - every selector in the appended CSS block, `@media print` rules included, is scoped to `#ex-*`, `#setup-ex`,
    `.ex-*` or `body.is-exercise`, so printing the normal page is unchanged (checked statically in U10-B);
  - after an exercise is left, everything is restored (U10-12).
- **G-fog.** With fog on or off outside an exercise, behaviour is unchanged. An exercise forces the official view
  without writing the viewer's `zed.fog`.
- **G-replay.** On the same browser engine (D24), an exercise's record replays bit for bit: the history and `hist`
  typed arrays, the events and the observer's views, checked by every turn's sum and the end sum. An empty record
  replays as the plain run.
- **G-rng.** There is no new random stream and no new draw:
  - `src/exercise.js` has no `Math.random`;
  - "Find a scenario" walks seeds in a fixed order;
  - the facilitator's choices are recorded.

  The engine's own draws respond to recorded actions exactly as they do to the player's levers today.
- **G-leak.** Before the reveal, no true-only figure, no undisclosed origin or strain, no unplayed inject's content and
  no truth-dependent availability reaches the room's surfaces, the projector-safe facilitator panel and any fallback
  copy box included. The only exceptions are the figures an inject or answer declares as shown (§3.14).

### 1.3 Why the gated sequence is sound (verified on `1a31243`)
- **What `_announce(i, cause)` does** (`src/sim.js:2020-2068`):
  - sets `announceDay[i]` and `_annAt[i] = −1`;
  - clears DENYING;
  - emits `detected`;
  - sets `globalAlertDay = day + GLOBAL_ALERT_DELAY` when responses are on and no alert is set (`:2066`).

  It draws nothing.
- **The gate.** `_denying(i)` is DETECTED, not announced and with a planned day (`:2085-2087`). The gate keeps
  invariant I7 (`src/official.js:322`): an announced country is never CLEAN or HIDDEN.
- **What `_writeRow()` does** (`:4043-4093`). It rewrites only history row `day` and the history series for that day.
  The step itself ends with it (`:2397`), and `seedOutbreak` already calls it mid-run (`:2218`). Without it, row `day`
  keeps DENYING and breaks the history-row invariant (`SPEC.md:509`).
- **`_knowStep`** (`:3919-3975`) never reads announcements, so going public needs no re-count. `seedOutbreak` already
  calls it (`:2219`).
- **The observer allows a same-day re-sample** (`src/official.js:210`, `:220-241`; "after a mid-run seedOutbreak"). On
  that re-sample a newly announced country publishes its first report (rule (a), `:329`) dated the same day. That is
  exactly when a country announcing during its own step would publish.
- **Each country draws from its own streams** (`rnd`, `src/sim.js:448`; `SPEC.md` §2.11). An action changes the run
  only from that action on, and the record fixes it.
- **The planner's probe** (`p10/planner/probe.mjs`) ran Lurker from India, seed 3, starting at the first report on day
  42:
  - the United Arab Emirates was denying on day 98 and went public then, with flights grounded by order;
  - 20 imported cases into Fiji followed on day 105, then surveillance ×2.

  Results:
  - row 98 shows no DENYING (`history.denying[98]` 0 against 1 in the plain run);
  - the first report is published on day 98 (`pub` 98, status OUTBREAK);
  - 0 observer invariant violations;
  - two replays are identical, an empty record equals the plain run, and the full replay took 18 ms to day 119;
  - Fiji's import emitted "Patient zero: 20 people bitten in Fiji", the text exercise mode must hide.

  The judge and the engine mapper found the same with the `leak` cause on Western Sahara (`p10/mapper-engine/probe.mjs`).

### 1.4 How it is proven
- **Engine bytes.** `cmp src/sim.js tools/baseline-v8/sim.js`; the two sha256 values; P6-0, P5-1, P6-1I and P9-0 to
  P9-6 pass unchanged inside `npm test`. The identity suite (`tools/identity.mjs`) is not re-run: its subject did not
  change.
- **Non-exercise behaviour:**
  - every pre-package smoke check passes, and its printed name equals package 9's acceptance logs (287 or 286 names);
  - U6-2's day-60 history hash is unchanged;
  - **U10-12**: opening and closing exercise mode unused, a rehearsal included, leaves the day-60 history hash and
    `#code-input` unchanged, and the live sim gains no own property; and after a 2-turn exercise and Leave, a new
    outbreak behaves exactly as on a fresh page (every lock released, every label restored);
  - a build without the module hides the entry and passes the fog checks.
- **Exercise determinism.** P10-4 (replay equals a hand-driven loop on all four presets; an empty record equals the
  plain run; sums and the end sum name the first divergent turn), P10-8 (the AAR is byte-identical from a replay, within
  the scope §3.12 defines) and U10-8 (the page's AAR equals the replay's).
- **The private sequence.** P10-5 (gating, the row invariant, same-day publication) and P10-7 (a Proxy allows only the
  listed members, and the call sequence is exact).

### 1.5 Out of scope
- Per-country surveillance, cordons or military; extending a denial; an early global alert (an engine change, B.2).
- The Neighbours preset; the silence lens; Tier 2 sync codes and follower devices.
- Localised engine event texts.
- An offline build. Package 12 builds it; exercise mode is written to work in it unchanged.
- Changing the end card, the futures or the demo outside an exercise.

---

## 2. The intended-use statement

**The text** is `ZExercise.USE` exactly, as quoted in D2. It is one paragraph and one line, with no "zombie" and no
"region".

**Where it goes, exactly:**

| Place | Exact change |
|---|---|
| `src/exercise.js` | `USE: "Zed Atlas is for training, … live responses."`, frozen |
| `README.md:3` (in place, no line moves) | The final sentence "It is entertainment, and the virus is imaginary." becomes "The virus is imaginary. " followed by the statement (D2′ (i); under (ii) it keeps "It is entertainment, and a tool for training and exercises.") |
| README, new final section after line 661, "## Exercise mode (package 10)" | Its second paragraph is the statement, introduced by: "Exercise mode is for governments and international health organisations running training sessions and tabletop exercises." Contents in §5.2 |
| `SPEC.md:68` (§1.1, in place) | "It is entertainment; the "virus" is imaginary." becomes "The "virus" is imaginary. Its intended use is `ZExercise.USE` (§3.9, §5.10), quoted verbatim: "…"". The sentence on real news outlets and organisations is kept |
| The guide, `g-what` (`src/app.js:6522-6527`), a third `<p class="g-use">` | `esc(ZExercise.USE)` + " To run one, open <strong>New outbreak</strong> and choose <strong>Plan an exercise</strong>." Shown only when `ZExercise` is present. The section count stays 9 and the standfirst is unchanged |
| The planner's first screen | The statement above the first field |
| Briefing card 1 | The statement under the exercise's title |
| The AAR | First paragraph of the header, and the last line of the footer |
| Every copied or saved text | The record's second line; the AAR text's second paragraph; the saved HTML report's header and footer |

The setup drawer's block carries only a short pointer, "For training and exercises, not forecasting.", not a paraphrase
of the statement.

**Checks:**
- P10-9 checks that the constant appears verbatim in `SPEC.md` §1.1 and twice in `README.md`. It compares substring
  counts and fails with fixed messages only ("README.md holds the statement {n} times; expected 2"), never with
  `assert.match` or `assert.equal` on README text, which would print README lines 64–493 on failure. The README is read
  in memory and never printed. The test skips, saying why, until S and I have written them, as U6-B does; at acceptance
  it must pass, not skip.
- The guide renders `esc(ZExercise.USE)` from the constant, so `src/app.js` never holds the statement as a literal. U10-1
  checks the rendered guide instead: the `.g-use` paragraph's `textContent` begins with `USE` verbatim, and the guide
  still has 9 sections.
- U10-1 and U10-8 check the page's other copies.

---

## 3. The exercise-mode design

### 3.1 Overview

A facilitator prepares an exercise **plan** (scenario, cell, start, weeks, scheduled injects) in the planner, which uses
headless rehearsal runs, and starts it. The page builds the run to the start day with fog locked on, shows the briefing,
then runs **turns**:
1. At each boundary the room sees the week's official figures and news.
2. The facilitator issues injects.
3. Teams stage decisions with reasons.
4. The cell commits.
5. The facilitator plays one or more weeks.

At the end the page shows the **reveal** and builds the **AAR**. The whole session is a **record**: the scenario, the
plan and every act in order. The record is saved on the device, can be copied and pasted, and replays exactly. Cells on
other devices that ran the same plan are compared by pasting their records.

### 3.2 Where the code lives

**`src/exercise.js`** (owner X). UMD like `src/official.js` (`root.ZExercise`), with no DOM, d3, `Math.random`,
`Date.now` or `performance`. Its API (SPEC §3.9):

```
ZExercise.VERSION = "1"
ZExercise.USE                                  // §2, frozen string
ZExercise.STRINGS = {en: {...}}                // frozen; keys → templates with {named} placeholders; plural keys key.one, key.other, …
ZExercise.t(key, params, locale)               // fills a template; plural via Intl.PluralRules(locale), fallback one/other
ZExercise.ROLES                                 // {country: [health, border, foreign], international: [emergencies, travel, relations]}
ZExercise.DECISIONS, INJECTS, REASON_CHIPS, NEWS_LIBRARY   // frozen catalogues (§3.6, §3.7)
ZExercise.adapter(ZSim, ZOfficial) → adapter   // the only code that touches the engine (below)
ZExercise.newPlan(input) → {plan} | {error}
ZExercise.encode(record) → text                 // §3.10
ZExercise.decode(text) → {record} | {error: {code, key}}
ZExercise.canonical(obj) → string; ZExercise.fnv1a32(str) → 8 hex; ZExercise.planHash(plan) → 8 hex
ZExercise.replay(adapter, world, record, opts) → {sim, obs, turns, divergence, changed}
                                               // opts: {toTurn, skip(act), observe, onStep(sim, obs)}; skip → counterfactual mode (§3.10)
ZExercise.rehearse(adapter, world, plan, opts) → facts                           // §3.11
ZExercise.findScenario(adapter, world, plan) → iterator of {seed, facts}          // the page slices it
ZExercise.visibleEvents(events, view, day) → [{e, text}]   // the page's fog visibility rule, mirrored (§3.15); parity is U10-7's
ZExercise.brief(pub, ctx) → brief                // from public data only (§3.5)
ZExercise.aar(input) → report; ZExercise.aarText(report, fmt); ZExercise.aarHTML(report, fmt); ZExercise.aarChart(series, w, h)
ZExercise.compare(records) → table | {error}; ZExercise.prompts(report) → [prompt]
```

**The adapter** for engine mode `"zombie"`. Pathogen mode (package 11) supplies another adapter with the same shape.

```
adapter.mode = "zombie"; adapter.versions = {sim: ZSim.VERSION, official: ZOfficial.VERSION}
adapter.worldId(world) → 8 hex                 // FNV-1a over n, the country keys in order, round(W0), nR, airports.length,
                                               // and the bytes of the population and transport arrays X names in SPEC §3.9
adapter.levers(cellKind, role) → [{kind, labelKey, values, helpKey, effect}]   // world levers from PARAM_META group "response", military excluded
adapter.supports(kind, ctx) → {ok, reasonKey}
adapter.start(world, scenario) → {sim, obs}   // createSim(history) + seedOutbreak(pz, seedCount, {region}) + ZOfficial.observe
adapter.step(sim, obs) → bool                  // sim.step(1) then obs.sample()
adapter.apply(sim, obs, act) → out             // §3.6, §3.7; re-samples when the row changed; never steps
adapter.pub(sim, obs, day, ctx) → public facts // obs.view, obs.reports, visibleEvents (no `outbreak`); the home's own count for a Country cell
adapter.truth(sim, obs, key) → facts           // facilitator sheet and AAR only
adapter.partners(world, key) → [{key, kind: "air"|"land"|"sea"}]   // the 10 busiest air partners, then land, then sea neighbours
adapter.sum(sim, obs) → 8 hex                  // §3.10
```

`adapter.start` resolves the seed region exactly as the page's `seedOpts` does (`src/app.js:5701`; `startRun` `:5623`),
and P10-4 and U10-8 check that the exercise run's day-0 state equals the page's.

**The engine contract** (the one list that D4, P10-7 and A34's §3.7 text quote). The adapter, and nothing else in
`ZExercise`, touches only these:
1. Static: `ZSim.createSim`, `ZSim.encode`, `ZSim.VERSION`, `ZSim.PARAM_META`; `ZOfficial.observe`,
   `ZOfficial.CONSTANTS`, `ZOfficial.VERSION`.
2. Sim calls: `step`, `clone`, `setOverride`, `setParams`, `seedOutbreak`.
3. The gated private sequence: `_denying`, `_announce`, `_writeRow` (then `obs.sample`).
4. Sim reads: `_knAct`, `_knAsOf`, `_knPub`, `state`, `history`, `hist`, `dayView`, `day`, `outcome`, `events`,
   `world`, `params`, `overrides`; `_annAt` only inside `adapter.truth` (the Truth now sheet's planned announcement day
   and the AAR).
5. Observer: `sample`, `view`, `reports`, `world`, `lastDay`, `reveal`, `clone`.

`adapter.pub` may read only the observer, the events through `visibleEvents`, `day`, `world` and the home's `_kn*`
values (P10-6, P10-7).

The page steps its live run through `stepLive` (`src/app.js:1807-1813`), which makes the same engine and observer calls
as `adapter.step` plus the page's read-only arrival and sea logs. It applies every exercise action through
`adapter.apply`. To adopt a replayed run (Resume, Reopen), `startRun` gains one guarded option that takes a prepared
`{sim, obs}` and reuses all of its resets (`:5614-5697`); `ZExercise.replay`'s `onStep` hook lets the page rebuild its
`noteArrivals` and `noteSea` logs (`:1753-1797`), so the truth surfaces after the reveal are the same as in a live run.

**`src/app.js`** (owner P) gains a new section, "27. Exercise mode":
- the state `ex = {on, lock, phase, rec, turn, until, staged, queue, adapter, halted, store}`;
- the guards of §3.14, the turn engine, the desk, the role panes, the facilitator panel, the `#ex-sheet` modes, the
  planner UI, persistence, Copy, Save and print;
- `ZedDebug.exercise`, a test hook.

The existing functions gain only guarded lines: `fogActive`, `fogEvents`, `fogFail`, `frame`, `play`, `stepOnce`,
`startRun`, `replay`, `newSeed`, `leaveDemo`, `openSetup`, `toggleOverride`, `onResponseChange`, `intervene`,
`runOdds`, `setHeadline`, the `#cp-air`, `#cp-border`, `#cp-start` and `#cp-strain` handlers (`:3704-3729`), the
`#btn-setup` handler (`:4785`), the `hashchange` listener, `onKey`, `positionPz`, `renderTiles`/`renderTilesFog`,
`fogOriginHTML`, `originHTML`, `firstCaseText`, the tooltip, the Regions list, the region classes, `renderLevers` and
`onOutcome`.

**`src/index.html`** (owner P). The static skeleton of §3.4: `#setup-ex`, `#ex-desk`, `#ex-fac`, `#ex-sheet`,
`#ex-status`, `#ex-resume` and `#ex-halt`, all `hidden`; and the placeholder `<!--@EXERCISE-->` between `<!--@OFFICIAL-->`
and `<!--@APP-->`.

**`src/styles.css`** (owner P). One new block at the end of the file, so the cited lines 634 and 1749 do not move. It
uses logical properties only, the existing tokens only, and its own media queries for the tablet, phone and print rules.

### 3.3 States and phases

| Phase | Entered by | What the room sees | Allowed |
|---|---|---|---|
| `none` | default; Leave; Discard | the page as today | the setup block "Tabletop exercise" |
| `plan` | "Plan an exercise"; "Open a plan or record" (a plan), then "Edit this plan" | the planner sheet, stamped "Facilitator only: shows the true course of this outbreak" | rehearse, find a scenario, edit, Copy plan, Start |
| `brief` | Start; or "Start this plan" in `record` mode, which goes straight to the briefing without showing the planner (the run is built to the plan's start day) | briefing cards in `#ex-sheet` | Begin week 1 |
| `decide` (turn k, boundary b) | Begin; reaching a boundary | the desk with this week's brief; the facilitator panel | issue injects, answer requests, stage decisions, Commit, End now |
| `ready` | Commit | the desk, decisions shown as committed | Reopen week k (only while no act has followed the commit, D5); more injects (later seq); Play N weeks; End now |
| `play` | Play N weeks | the map advancing; Space pauses or resumes | pause; scrub back; nothing else |
| `reveal` | the planned last week; the outcome; "End now" (two presses, at a boundary only) | the reveal sheet; "Show the true map" | AAR |
| `review` | Open the AAR | the AAR sheet | leave-one-out, continuation, compare, Copy, Save, Print, Leave (two presses; the first press says "Copy the report and the record first: leaving clears this exercise from the device") |
| `halted` | an observer failure | `#ex-halt` cover | Copy the record; Leave |

A reload in any phase offers Resume:
- The record is saved after every applied act (D15), so Resume rebuilds by replay to the current boundary with every
  act the room has seen, and returns to `decide` or `ready` as saved.
- A reload during `play` returns to `ready` at that turn's boundary. The week replays identically.
- Staged decisions and the notes are restored.
- If the replay diverges, Resume refuses with §3.19's message (D24 names the likely cause).

### 3.4 Screens

**Entry** (`#setup-ex`, at the end of the setup drawer). Shown only when both `ZExercise` and `ZOfficial` loaded. It holds
the heading "Tabletop exercise", the help line "For training and exercises, not forecasting.", and the buttons
`#ex-plan` "Plan an exercise" and `#ex-open` "Open a plan or record". The latter opens `#ex-sheet` in `record` mode: a
textarea to paste into, and Open. After a paste is decoded the textarea is cleared and masked, showing only "Plan pasted:
{title}, {n} injects" (or "Record pasted: {title}, week {k}"), with "Start this plan" (or "Resume") and "Edit this plan"
(facilitator only, stamped).

**The planner** (`#ex-sheet`, mode `plan`). It is a single scrolling form in seven steps, each a fieldset. The statement
sits at the top, and the stamp "Facilitator only: this page shows the true course of the outbreak. Prepare it before the
session, away from the room." stays visible.
1. **Scenario.** "Use the outbreak set in New outbreak" (the setup's patient zero, region, strain, month, levers and
   seed), or paste a scenario code. The seed count is 5, as in the setup.
2. **Cell.** Country (pick the home country from the inhabited countries only) or International. The home may be
   patient zero's country.
3. **Teams.** The three role names, with editable display names (60 characters at most), and the objectives (800 at
   most).
4. **Timing.** The start rule (automatic with a lead of 7–28 days, default 14, or a chosen day N); the weeks (1–52,
   default 8); the rehearsal facts (§3.11); "Find a scenario". Warnings (including D6's for `responses`, `denial` or
   `ownFigures` off) and refusals show as visible text.
5. **Injects.** The schedule: week, kind, target, text, audience, announced or silent, and truth flag. Each row shows
   its supportability from the rehearsal, with the reason when it is unsupported.
6. **Disclosure** (D23). Two checkboxes, both off by default.
7. **Review.** A summary; "Copy plan" (a record with an empty session); "Start the exercise".

**The briefing** (`#ex-sheet`, mode `brief`). Four cards, each a section with a heading, ending with "Begin week 1".
1. The exercise's title, the statement, and "What you will see": "Official figures only: late, incomplete, and missing
   where governments are silent. News. Your own ministry's count, if you play a government."
2. Your cell and roles, and the strain and origin if disclosed.
3. How a turn works: read, discuss, decide with a reason, commit; decisions act from the next day.
4. The objectives and the rules, including "Countries are real; their simulated behaviour is not a judgement of any
   real government or its people.", and, for the facilitator, "Blank the projector before any facilitator view" and
   "Use one browser for every cell" (D24).

**The desk** (`#ex-desk`, a `section.panel` first in `#rail`; it spans both rail columns on tablets, like `#country`):
- **Header:** the exercise title; "Week k of M · day d"; the cell; a "Saved on this device" note, or the
  storage-blocked note.
- **Role tabs** (`role="tablist"`, roving tabindex as the board's tabs, `src/app.js:3435-3453`): one tab per role, and
  "Log".
- **Each role pane** (`role="tabpanel"`) has:
  - "This week" (§3.5's brief for the role);
  - "Decide": controls built from `adapter.levers()` and the role's catalogue (§3.6), each with a reason field, reason
    chips and optional confidence;
  - "Staged this week": a list of the role's staged decisions, each editable or removable.
- **Under the panes:** `#ex-commit` "Commit decisions for week k". It carries a second-press state when reasons are
  missing: "Commit without reasons for N decisions". After it, `#ex-play` "Play N weeks" mirrors `#btn-play`, so a
  keyboard-only turn never has to go backwards.
- **The Log tab:** the decision log (§3.9), grouped by week, newest first.
- **Skip link.** A "Go to the desk" link after the masthead, shown on focus, because `#rail` comes after the map tools,
  the transport and the timeline in the DOM (`src/index.html:35-60`).
- **Scrolling.** On the tablet and projector layouts, where the desk sits below the map (§3.16), reaching a boundary
  scrolls the desk into view and Play scrolls the map into view (instantly under reduced motion).

**The facilitator panel** (`#ex-fac`, a `section.panel` in `#extras`, which takes the place of `#odds`). It is safe on a
projector: it shows no truth, no unplayed inject's content and no truth-dependent availability.
- **Turn:** "Week k · boundary day b · phase"; weeks per turn (a select, 1–4, capped at the weeks left); the session
  clock; an optional countdown ("Time left in this round") with start, pause and reset.
- **Injects:** opaque labels only: "Inject 1 of 3 due" with "Issue next" and "Issue all". An inject's kind, target and
  text appear only in the run sheet (two presses, stamped), which lists this week's due injects first, each with an
  Issue button. No inject is ever disabled here (D10): a cover-up always issues one of its branches, and an import always
  issues its room text. "New inject" opens `#ex-sheet` in `inject` mode; its truth flag sits under a "Facilitator
  details" disclosure, closed by default, with the value "unknown" by default.
- **Requests queue:** each request with Agree, Decline and No reply.
- **Notes:** a textarea, each note saved with its day.
- **Record:** "Copy the record" (its fallback as D16 says); "Open a record"; the storage note.
- **Facilitator sheets:** "Truth now" and "Run sheet", each needing two presses; "End now" (two presses, at a boundary
  only); "Leave the exercise" (two presses).

**The transport in an exercise.** `#btn-play` reads "Play 1 week" (or "Play N weeks") in `ready`, and "Pause" or
"Resume" in `play`. It is disabled in the other phases, with the reason in `#transport-status`, for example "Commit or
reopen the decisions for week 3 first". `#btn-step` is hidden. The speed radios stay. `#transport-status` reads, for
example, "Week 3 · day 56 · paused for decisions".

**The masthead.** `#fog-stamp` reads "Exercise · Week k · Official figures" and `#btn-setup` reads "Exercise". The
standfirst, `#btn-guide`, `#btn-theme` and `#btn-help` are unchanged. `#demo-banner` is hidden.

**`#ex-sheet`.** One modal `role="dialog" aria-modal="true"` in the guide's frame (`src/styles.css:1611`; focus trap
`src/app.js:6686-6698`). It has a title, the stamp `#ex-sheet-stamp` (shown in facilitator modes), a close button and a
body. Its modes:
- `plan`, `record`, `brief` and `inject`;
- `truth`, `runsheet` and `recordtext` (facilitator; stamped; `recordtext` is the record's fallback copy box before the
  reveal, D16);
- `reveal`, `report` and `compare`.

Esc closes it. Focus returns to the opener. While it is open, `onKey` treats it as modal like the guide
(`src/app.js:5813-5814`; today only the guide, `#setup` and `#help` block keys, `:5814-5817`): only Esc acts, so Space, the arrows, "/", G, R and N do nothing behind it.

**Truth now** (`truth` mode; two presses, "Truth now" then "Show the truth on this screen"). The stamp reads "Facilitator
view: shows the true state", and the masthead stamp reads "Facilitator view" while it is open. It shows, from
`adapter.truth`:
- the home's true status, true active cases, victims and dead, its first true infection, detection and announcement
  days, whether it is denying and its planned announcement day (`_annAt`, read only here and in the AAR);
- the same for its land neighbours and top air partners;
- every country denying now;
- each scheduled inject's supportability today.

Nothing in it projects the future.

**Run sheet** (`runsheet` mode; two presses). The plan, the rehearsal facts and every scheduled inject with its text and
truth note, as copied at preparation. Printable.

**The reveal** (`reveal` mode). It comes from `obs.reveal()` on the end day, which is valid mid-run because it uses
`sim.day` when there is no outcome (`src/official.js:465`):
- reported against true for the world (cases, dead, mapped countries fallen);
- the home (Country cell);
- the largest gaps, the largest cover-up, the silent and frozen countries;
- the strain and origin disclosed.

Its controls: "Show the true map" (`fog.trueMap`, as `src/app.js:5999-6003` does) and "Open the after-action report".

**The resume banner** (`#ex-resume`, styled as `#demo-banner`). "An exercise is saved on this device: {title}, week k."
with Resume and Discard (two presses).

**The halt cover** (`#ex-halt`, `role="alertdialog"`, opaque; the page behind it is inert until Leave). "The official
figures failed, so this exercise cannot continue here without showing the truth. Copy the record and resume on another
device with the same browser." with "Copy the record" (its fallback as D16 says) and "Leave".

**The exercise status line** (`#ex-status`, `.sr-only`, `role="status"`, cleared then written as `codeStatus` does,
`src/app.js:4914-4920`). It is used for turn, phase, inject and blocked-key messages instead of `#live`, which allows one
message per 5 s (`:3253-3263`). Blocked-key and blocked-control messages are also shown visibly in `#transport-status`.

### 3.5 Turns, boundaries and the brief

**Boundary days.** The start day S is turn 1's boundary. Turn k's boundary is S + 7·(the weeks played in turns 1…k−1),
with the cadence read from `ZOfficial.CONSTANTS.CADENCE`. Every country publishes once a week on its own weekday
(`src/official.js:54`), so each boundary sees each reporting country's latest weekly report.

**At a boundary b**, the actions apply in this order:
1. **Rule answers.** Rule answers to "share your figures" requests committed at the previous boundary are computed at
   once, when the boundary is reached.
2. **Injects.** The facilitator issues them, scheduled ones and live ones, each applied at once through `adapter.apply`.
3. **Decisions.** Teams stage decisions. Commit applies them, in role order and then entry order.

Every act gets the next sequence number. An inject issued after the commit at the same boundary gets a later number and
applies then; from that moment "Reopen week k" is disabled (D5).

**After each act:**
- an act that rewrote row b (an import, an admission, going public) triggers a same-day `obs.sample()` inside
  `fogCall`, then `fogInvalidate()`;
- then `exRefresh()`, which is `intervene`'s refresh without its ghost: `handleFresh(takeEvents())`, `drawStory(true)`,
  `renderView()`, and the panel and desk.

**`fogInvalidate()`** resets the page caches keyed on the observer's last day, which a same-day re-sample does not move:
- the official view cache `ovc` (`src/app.js:580-597`);
- the report cache `fogRep` (`:622-631`);
- the visible-events cache `fev` (`:667-706`);
- `vcache`.

**Saving.** Each applied act is written to `zed.exercise` at once (D15), before the room's surfaces refresh.

**Play.**
- "Play N weeks" (N capped at the weeks left in the plan) stores the turn's sum, saves the record, sets
  `ex.until = b + 7·N` and phase `play`, then plays.
- Inside `frame()`'s loop (`src/app.js:5367-5388`), a guarded check stops stepping at `ex.until`. On reaching it the
  page pauses and calls `exBoundary()`.
- Under reduced motion `exBoundary()` is reached by a synchronous `stepLive` loop, as `ZedDebug.runTo` does
  (`:6756-6767`).
- If the run reaches its outcome first, the exercise ends on the outcome day (end reason `outcome`).
- `stepOnce` and "." are blocked.
- **The running check.** When a boundary is reached, the page replays the record to it in slices (`runSliced`'s
  pattern), comparing every stored turn sum and, at the end, `adapter.sum` of the replay against the live run's. A
  divergence, which on one browser can only be a bug, shows at once in `#ex-fac` and
  `#ex-status`: "Check failed: this record does not replay from week k. Copy the record now and report it." The
  session continues; the AAR states the failed check.
- **The end.** On the end day the page stores `session.end` with its `sum` (`adapter.sum` on that day) and saves the
  record before the reveal.

**The brief** for each role is built by `ZExercise.brief(pub, ctx)` from `adapter.pub`. That holds only:
- `obs.view(b)` and `obs.reports`;
- the visible events, from `ZExercise.visibleEvents`, which reproduces the page's fog rule exactly, texts included
  (§3.15), without `outbreak`;
- the injects and answers addressed to the role;
- for a Country cell, the home's own count.

It shows:
- the home's official status, reported cases, dead and active cases with their as-of day and report day, and the change
  since the last boundary;
- the world's reporting countries and reported cases;
- the week's news;
- the role's answered requests;
- for the Health ministry, its own count;
- for Border and aviation, its partners list.

`brief()` never receives the sim (P10-6).

### 3.6 Roles and decisions

Each decision is staged as `{role, kind, value, key?, reason, chips[], conf?}`. Commit turns it into an act with an
effect class: `engine`, `recorded` or `request`.

**Country cell** (home H):

| Role | Decision (kind) | Values | Effect | Engine call at commit | Help text (key facts) |
|---|---|---|---|---|---|
| Health ministry | Go public now (`public`) | press | engine (gated) | `_denying(H)` → `_announce(H, 'delay')`, `_writeRow()`, re-sample | Offered only while H is denying. Otherwise disabled, with "Your ministry has confirmed no cases." or "Your government has already announced." Going public starts the world's alert if none is set, and neighbours and partners may close against you |
| Health ministry | National surveillance and testing; national cordons; hospitals and isolation; public guidance (`hm.*`) | text and chips | recorded | none | "Recorded only: this simulation has no national lever for it." World surveillance and cordons belong to an International cell or the facilitator |
| Border and aviation | Home airports (`air`) | Standing policy · Closed by order · Kept open by order | engine | `setOverride(H, {air: 'auto' / 'closed' / 'open'})` | From the next day. Grounding is public and acts at both ends (`src/sim.js:2919`, `:3154`). Kept open holds even if the government collapses (`:2569`, `:2919`). Standing policy does not reopen a closure your government's rules already put in force (`:2565-2569`) |
| Border and aviation | Home borders (`border`) | the same | engine | `setOverride(H, {border: …})` | A sealed border cuts **inbound** crossings only, by land, fixed link and sea (`:3535-3537`, `:3602-3603`) |
| Border and aviation | Screening arrivals (`ba.screening`) | text | recorded | none | Recorded only |
| Foreign affairs | Share your figures (`req.share`, target X) | X | request (rule) | none until answered (§3.8) | Answered at the next boundary |
| Foreign affairs | Ask X to ground flights or seal borders (`req.close`) | X, air or border | request (facilitator) | on Agree: `setOverride(X, {…: 'closed'})` | X's border seal cuts crossings **into X** |
| Foreign affairs | Ask X for assistance (`req.assist`); travel advice; consular action (`fa.*`) | text | request or recorded | none | |
| Every role | No change this week (`none`); Other (`other`) | text | recorded | none | |

**International cell:**

| Role | Decision | Values | Effect | Engine call |
|---|---|---|---|---|
| Health emergencies | World surveillance (`world.surveillance`) | `PARAM_META` steps (×0.25–×4) | engine | `setParams({surveillance})`. Help: it raises detection everywhere and the reported figures (`src/official.js:335`) |
| Health emergencies | Internal cordons (`world.cordons`) | Off · Hot zones · Nationwide | engine | `setParams({cordons})` |
| Health emergencies | Declare an international emergency (`int.emergency`) | text | recorded | none. The engine's global alert is not writable (`SPEC.md` §3.3) |
| Travel advice | Recommended travel posture (`world.travelPolicy`) | Lax · Measured · Aggressive · Fortress | engine | `setParams({travelPolicy})`. Help: "In this simulation every government follows it." Lowering it cancels closures not yet in force (`src/sim.js:4231`) |
| External relations | Share your figures; public statement (`req.share`, `int.statement`) | X; text | request or recorded | as above |
| Every role | No change this week; Other | text | recorded | none |

**Rules for every decision:**
- **Labels and steps.** The world levers' labels and steps come from `PARAM_META` through `adapter.levers()`; military
  is never a team lever.
- **"Your order" against standing rules.** An engine decision is labelled "Your order" in the desk and the feed. The
  home's closures by its own rules are labelled "Your government's standing rules".
- **When orders stop.** Order controls are disabled once H is officially No data or Fallen, with the reason "Your
  government has lost control: orders cannot be carried out."
- **A refused decision.** If an engine decision cannot apply at commit (the run has ended, or the gate is false), its
  act records `out: {applied: false, why}`. The desk says so, and the log keeps it.
- **The country panel.** `#cp-air` and `#cp-border` stage proposals:
  - on the home, a Border and aviation decision;
  - on another country X, a Foreign affairs request (Country cell) or an External relations request (International
    cell).

### 3.7 Injects

| Kind | Parameters | Engine call | What the room sees (if announced) | Recorded outcome and determinism | AAR truth |
|---|---|---|---|---|---|
| News (`news`) | text (custom or `NEWS_LIBRARY`), truth flag true, false or unknown | none | the text, marked "News" | none | the truth flag |
| Leaked report (`leak`) | X | none (a read) | if X knows its outbreak (`_knPub[X] ≥ 0`): "A leaked ministry report from X puts active cases at {fig} as of day {asOf}"; else "Aid workers in X estimate about {fig} people infected" (`dayView` E + Z, 2 significant figures; "no sign of infection" at 0) | `fig`, `asOf` and the source (`own` or `field`); recomputed on replay and must match | X's true active cases and status that day |
| Silence spotlight (`silence`) | X | none (public reads only) | "X has published no figures for {weeks} weeks" or "X has reported no cases, though {k} of its neighbours have" | the text | whether X was unaware, denying or clean |
| Another government's order (`order`) | X ≠ home; air or border; closed, open or standing | `setOverride(X, …)` | the engine's public `intervention` dispatch, plus the inject text if announced | the applied value | none needed |
| World posture (`posture`; Country cells only) | a response key and value; military allowed | `setParams` | the engine's public dispatch | the applied value | none needed |
| Imported cases (`import`) | target T, count 1–1000, source S (story only) | `seedOutbreak(T, n)` (default region), then a same-day re-sample | "Unconfirmed reports of infected travellers arriving in T{ from S}", always, whether or not it applied. The engine's `outbreak` dispatch ("Patient zero: …", `src/sim.js:2217`) is hidden | `applied` (false if T has nobody left in the open, `:2190`) | "Seeded by the facilitator on day b", also on the true map after the reveal (D23) |
| Cover-up exposed (`coverup`) | X | if `_denying(X)`: `_announce(X, 'leak')`, `_writeRow()`, re-sample | denying: the engine's `detected` dispatch, "Video of attacks in X spreads online; the government admits its outbreak" (`:2057`); already announced (public): no line, and the facilitator panel says "X has already announced"; otherwise the neutral line "Reports of hidden attacks in X; the government denies them" | `admitted`, `announced` (`applied: false`) or `neutral` | X's state: denying since day d, unaware, hiding, or clean |

**Common rules:**
- **Audience.** An inject's audience is all, or one team; on one screen that marks the role pane it appears in.
- **Announced or silent.** "Silent" suppresses only the inject's own line. An engine call's public dispatch shows
  either way, because the dispatch is public by rule.
- **Live injects** are flagged `live: true`.
- **Due injects.** A scheduled inject not issued before Play is carried to the next boundary ("held over"). Its first
  due week is kept, and the AAR lists it.
- **Truth-dependent availability is never shown on the projector.** No inject is disabled on the projector. A cover-up
  always issues one of its three branches, and an import always issues its room text and records `applied: false` when
  T has nobody left. Whether an inject will apply ("X is not covering up today", "Nobody left to infect in T") appears
  only in the Truth now sheet and the run sheet. Only public reasons may refuse an inject on the projector ("X has
  already announced"; an `order` on the home country).
- **The text library** (`NEWS_LIBRARY`) has 12 entries with placeholders, for example "Hospitals in {country} report
  unusual admissions", "A rumour of a cure spreads online" (truth false) and "{country}'s health minister says the
  situation is under control".

### 3.8 Requests

- **"Share your figures" to X.** It is answered by rule at the next boundary b′, before any other act:
  - if `announceDay[X]` is set and on or before b′, X shares its count: `_knAct`, `_knAsOf` (with responses and
    `ownFigures` on, the default), else its latest public report. The text is "X shares its count: {n} active cases as
    of day {d}". It is a declared shown value;
  - otherwise "X replies that it has no cases to report".

  The AAR states X's truth: unaware, denying or clean.
- **"Ground flights / seal borders" and "assistance".** These go to the facilitator's queue: Agree, Decline or No reply.
  Agreeing to a closure request is an `answer` act calling `setOverride(X, …)` at the boundary where it is answered.
  Assistance is recorded. A request unanswered at the next commit lapses, and the log keeps it.

### 3.9 The decision log

Each entry holds:
- the week and day;
- the role and team name;
- the decision's label and value, and its target;
- the reason text, the chips (Official figures · Ministry's own count · A neighbour's act · News or leak · Precaution ·
  Economic cost · Public trust · Legal duty · Other) and the confidence (Low, Medium or High), if given;
- the effect class and the outcome (applied, or not with why);
- its sequence number, and whether it was withdrawn on a Reopen (from the record's `withdrawn` list, D5).

The log is shown in the desk's Log tab and in the AAR, and it is part of the record.

### 3.10 The record and its replay

**The text:**

```
ZED-EXERCISE 1
<ZExercise.USE>
<canonical JSON, in lines of at most 64 characters; never broken beside any whitespace character>
CHECK <8 lowercase hex>
```

One definition of whitespace serves both sides:
- **Writing.** The writer breaks the JSON only at positions where neither neighbouring character matches JavaScript's
  `/\s/` (which includes U+00A0, U+FEFF, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F and U+3000).
- **Reading.** The reader finds the header and the last `CHECK`, takes the text between the first `{` after the header
  and the last `}` before `CHECK`, splits it at LF, strips only `[ \t\r]` from each line's start and end (never
  `String.prototype.trim`, which also removes U+00A0 and the rest), joins the lines without separators, then parses
  with `JSON.parse` (never `eval`). So a reason containing a no-break space at a break position (common in text pasted
  from Word, and in French typography) survives untouched.
- **What it tolerates.** CR, LF, blank lines and the leading or trailing spaces and tabs that mail clients add in
  transit.
- **A space replaced by a line break.** If a client replaced a space with a line break, the check fails and the page
  says "This record was altered in transit. Copy it again, or use Save record."

**Canonical JSON.** Objects are written in schema order (below), with no whitespace. Fields that are absent are omitted,
never null. Strings are NFC-normalised when entered. `decode` requires `canonical(JSON.parse(json)) === json`.

**Schema version 1** (keys in this order):

```
{ "engine": {"mode": "zombie", "sim": "5", "official": "1", "exercise": "1", "world": "<8 hex>"},
  "plan": {"title", "objectives",
           "scenario": {"pz", "region", "seed", "seedCount", "params": {14 PARAM_META keys in order}, "code"},
           "cell": {"kind": "country"|"international", "home": "<key>"|absent, "teams": [{"role", "name"}]},
           "start": {"day", "rule": "auto"|"chosen", "lead"?}, "weeks", "disclose": {"strain", "origin"},
           "injects": [{"id", "week", "kind", "key"?, "value"?, "n"?, "src"?, "text"?, "audience", "announced", "truth"?}]},
  "session": {"phase", "turns": [{"k", "day", "weeks", "acts": [ACT], "sum"}], "staged": [STAGED], "queue": [REQ],
              "notes": [{"day", "text"}], "withdrawn": [{"k", "act": ACT}]?,
              "end": {"day", "why": "planned"|"outcome"|"facilitator", "sum"}?, "summary": SUMMARY?},
  "meta": {"saved", "clock", "browser"} }
ACT = {"seq", "t": "rule"|"inject"|"answer"|"decision", "id"?, "live"?, "role"?, "kind", "key"?, "value"?, "n"?,
       "src"?, "text"?, "reason"?, "chips"?, "conf"?, "effect", "out": {...}}
SUMMARY = {"turns": [{"k", "home"?: {"rep", "asOf", "own"?, "act", "victims"}, "world": {"rep", "victims"}}],
           "end": {"home"?: {"victims", "status", "airDay", "borderDay", "publicDay"}, "world": {"victims"}}}
```

- **`scenario.code`** is display-only. It must equal `ZSim.encode` of the scenario, or the record is refused.
- **`start.lead`** is the Country cell's lead L in days (7–28), present when the rule is `auto` (D6).
- **`session.end.sum`** is `adapter.sum` on the end day, so the last played week is checked like every other.
- **`session.summary`** is written once, at the reveal, when the truth is no longer secret (D24). It is covered by the
  check. Compare reads it; replay verifies it where it can.
- **`meta`** is display-only and excluded from the check: the wall-clock save time, the session clock and the browser
  engine family (D24).
- **`CHECK`** is FNV-1a 32 over the canonical JSON without `meta`, so the same state saved twice has the same check.
- **`planHash`** is FNV-1a 32 over the canonical engine, plan scenario, cell (kind and home), start, weeks and scheduled
  injects. It identifies "the same exercise" for comparison.

**The per-turn sum.** `adapter.sum` is FNV-1a 32 over the Float64 bytes of these values on the boundary day, after the
boundary's acts:
- `history.humans`, `bitten`, `zombies`, `dead`, `announced` and `denying`;
- `obs.world.cases` and `deaths`;
- `sim.events.length`.

The page stores it when Play is pressed, and stores the same sum on the end day as `session.end.sum`. It hides every
value and catches any divergence.

**Limits:**
- 524,288 bytes of text;
- at most 600 entries (acts, withdrawn acts, scheduled injects, staged items, requests and notes);
- at most 52 turns;
- a reason, objectives or note of at most 800 characters; inject text of at most 400; names of at most 60.

**Refusals.** Each has a code and a `STRINGS` key:

| Code | Reason |
|---|---|
| `header` | not an exercise record |
| `check` | altered in transit |
| `json` | the JSON does not parse |
| `canonical` | the JSON is not in canonical form |
| `schema` | an unknown key or kind, a missing field or a wrong type |
| `limits` | a limit is exceeded |
| `controls` | C0 or C1 control characters other than a line break in multi-line text, the line and paragraph separators U+2028 and U+2029, or bidirectional overrides U+202A–U+202E and U+2066–U+2069 |
| `engine` | another engine mode or a different `sim`, `official` or `exercise` version: "made with another version of Zed Atlas" |
| `world` | another world fingerprint |
| `effect` | a decision whose effect class does not match its kind |

Only known keys are copied into fresh objects, so `__proto__` and its like are inert.

**Replay** (`ZExercise.replay`):
1. Validate the record.
2. `adapter.start(world, scenario)`.
3. Step each day to `start.day` with the observer sampled every day.
4. For each turn: check that the turn's day equals `sim.day`; apply the acts in sequence through `adapter.apply`;
   compare each act's recomputed outcome with its `out`; compute the sum and compare it with the turn's `sum`; then step
   `weeks × CADENCE` days, stopping on the outcome. `onStep(sim, obs)`, when given, is called after every day's step
   and sample.
5. On the end day, compare `adapter.sum` with `session.end.sum`; if a `summary` is present, recompute it and compare.
6. Report the first divergence as `{turn, seq | "sum" | "end" | "summary"}`.

The page's live loop and the replay make the same engine and observer calls in the same order, so they agree. P10-4 and
U10-8 check it. The options:
- `skip(act)` removes acts, for the baseline (every decision, answer and rule act) and for leave-one-out. **A replay with
  `skip` is a counterfactual**, and it runs in its own mode:
  - it never compares an act's `out`, a turn's `sum`, the end sum or the summary, because every later value
    legitimately differs;
  - it keeps the record's turn days and weeks, stepping to each turn's day; if the counterfactual run reaches its
    outcome first it stops there, without a turn-day error;
  - it re-evaluates each kept inject's gate and figure on the counterfactual state (a cover-up that admitted X may now
    find X already announced; a leak's `fig` differs) and returns the changed outcomes in `changed`, for the AAR;
  - the AAR's inject section uses the exercise run's recorded outcomes, never the counterfactual's; the baseline section
    lists the changed ones as "in the baseline, …".
- `onStep` lets the page rebuild its arrival and sea logs when it adopts a replayed run (§3.2).
- `observe: false` is never used for the AAR, because the AAR needs what the room saw.

**Who sees the record.** The record is the facilitator's. Before the reveal it holds no readable true figure: only
hashes, the declared shown figures and the inject outcomes the room already saw. After the reveal it also holds the
summary's true figures, which are then public to the room. It does hold unplayed scheduled injects and truth flags, so
before the reveal the page never puts it on screen outside a stamped facilitator view: Copy goes to the clipboard, its
fallback textarea opens only in the stamped `recordtext` sheet after a second press (D16), and the `record` mode's paste
box is masked after a paste (§3.4).

### 3.11 Rehearsal, the start rule and "Find a scenario"

`ZExercise.rehearse(adapter, world, plan)` runs the plain run (observer on, no acts) to day 400, or to the outcome, or to
the planned end if later. It reports:
- the first official report anywhere (`obs.world.reporting[d] > 0`);
- for a Country cell, the home's first true infection, detection, announcement and fall days;
- the outcome day;
- the start under the rule;
- whether the run ends before the start (refused) or before the planned end (warned);
- whether the home is reached within the window (warned if not);
- for each scheduled engine inject, whether its precondition holds on its day in the plain run with the earlier
  scheduled injects applied. This is advisory: live play changes it;
- D6's warnings when `responses`, `denial` or `ownFigures` is off, with the levers and injects they disable.

The automatic start is:
- for a Country cell, max(first report, home first infection − L), with the lead L from the plan (7–28, default 14);
- for an International cell, the first report;
- for a home never reached by day 400, the first report, with the warning "In this scenario the outbreak does not reach
  {home} within the exercise".

**"Find a scenario"** walks seeds s, s+1, …, s+39 of the same strain, patient zero, region and month. It keeps those
whose rehearsal reaches the home between the start and 14 days before the planned end, and whose run lasts the planned
weeks. It lists up to 5 for the facilitator to pick. The runs take about 100–200 ms each, sliced by `runSliced`'s pattern
(`src/app.js:4609-4622`), with a Stop button.

The planner shows true facts and is open only in phase `plan`.

### 3.12 The reveal and the after-action report

**Reveal.** See §3.4. The end day is the boundary on which the exercise ends.

**AAR content** (`ZExercise.aar`, in this order; the text and the HTML forms carry the same sections):
1. **Header.** The title, the statement, the scenario (code, strain and origin now disclosed), the cell, the teams and
   objectives, the weeks played and the end reason, the versions, the plan hash and a turns hash (FNV-1a over the
   canonical `session.turns` and `session.end`). The record's `CHECK` is not shown, because it changes with the phase and
   the notes. There is no wall-clock date, so the body is deterministic. If the running check failed (§3.5), the header
   says so.
2. **The reveal.** World and home, reported against true, as in §3.4.
3. **Week by week.** A table: week, day, what the room saw (the home's reported active cases with the as-of day, the
   ministry's own count, the world's reported cases), what was true (the home's true active cases and victims, the
   world's victims), the injects, the decisions. A chart of the home's reported, own and true active cases by week
   (`ZExercise.aarChart` returns plain SVG path strings, no d3) has this table as its equivalent; the chart carries
   `role="img"` and a summarising label.
4. **Decisions examined.** For each decision:
   - its reason, or "No reason recorded";
   - seen against true on its day, and the information lag (b − the as-of day of the latest report the role saw);
   - for an engine order: "Standing policy closed your airports on day X" (the baseline's `state.airDay` or
     `borderDay`, `src/sim.js:2575-2576`), or "Standing policy never did this in this run";
   - the leave-one-out result once computed: "In this run, without this order, {home} would have had {V} victims by day
     {E} instead of {V′}. Decisions interact; this is one run, not a forecast."
5. **The baseline.** "With the same injects and none of your decisions": the home's first case, its first report, its
   victims and status at the end day, and the world's, against this run. It is a counterfactual replay (§3.10),
   computed at the reveal in slices; an inject whose outcome differs there is listed ("in the baseline, the cover-up in
   X would have found X already announced").
6. **Injects.** What the room saw and the truth behind each inject, from the exercise run's recorded outcomes; scheduled
   or live; held over; facilitator-made arrivals.
7. **Requests and answers.**
8. **Comparison** (if records were pasted): §3.13.
9. **Debrief prompts.** Generated by rule from the report, phrased neutrally: what was known when, what a decision cost
   and what it bought. They never presume that closing borders or grounding flights was right; IHR (2005) article 43
   limits travel measures, and WHO often advises against travel bans. For example:
   - an order and the home's first true infection: "Your airports closed on day {d}; the infection had arrived on day
     {a}, and your figures first showed it on day {r}. What did the closure cost, and what did it buy?";
   - a denial that ended by a leak: "Your government stayed silent for {n} days. What did that cost, and who knew?";
   - unanswered requests;
   - decisions with no reason.

   At most 8 prompts.
10. **What happened next** (optional; on demand). The run continued from the end day to its outcome with the team's last
    orders kept (overrides stay as the run left them; nothing new is applied), labelled "The simulation's own story,
    not a forecast". It runs on a clone of the exercise run, taken with `sim.clone` and `obs.clone`
    (`src/sim.js:4444`, `src/official.js:451-460`).
11. **Footer.** The statement; "Countries are real; their simulated behaviour is not a judgement of any real government
    or its people."; and "Zed Atlas exercise mode {versions}".

**After the reveal**, "Show the true map" labels each country seeded by an import "Seeded by the facilitator on day b",
never "Patient zero" (D23).

**Computation.** The baseline and the continuation run in slices (no worker, A12). Leave-one-out runs only on demand, one
decision at a time, about 100–200 ms each. The AAR is a pure function of the record plus these replays.

**What "byte-identical" covers** (P10-8, U10-8). The AAR built live and the AAR built from the replayed record are
byte-identical in its fixed sections (1–7, 9 and 11). The on-demand sections (leave-one-out, the comparison, the
continuation) are compared separately: each computed once on each side, they must be byte-identical too. The tests run
with none of them and with one of each. The header's hashes are the plan hash and the turns hash, so the notes and the
phase never change the comparison.

**Copy, Save and Print:**
- **Copy the report** puts the AAR text on the clipboard. **Copy the record** copies the record text. Both fall back to
  selecting a read-only textarea and say "Selected: press Ctrl+C or ⌘C". The report exists only after the reveal; the
  record's fallback before the reveal is the stamped two-press `recordtext` sheet (D16).
- **Save report** writes `zed-atlas-report-{planHash}.html`: a full static document (`<!doctype html>`, UTF-8, inline
  CSS for the light theme and print, the fallback font stacks, no script, no link). Every value is escaped.
- **Save record** writes `zed-atlas-record-{planHash}.txt`.
- **When Save is offered.** Only when `window.self === window.top`, on the user's click, through a Blob and an `a[download]`
  element, with the object URL revoked after use. In a framed page both Save buttons are hidden and the note reads
  "Saving files is blocked in this viewer. Use Copy, then paste into a document."
- **Print.** An `@media print` stylesheet prints the open `#ex-sheet` (report, briefing or run sheet) and nothing else.
  The page never calls `print()`.

### 3.13 Comparing cells

"Compare with other teams" (`compare` mode) takes up to 6 pasted records. Each is decoded, and it must have the same plan
hash and versions, or it is refused with the reason. It must also have reached the reveal (it holds `session.summary`),
or it is refused with "This team's exercise has not ended yet".
- Records whose live injects differ are flagged "Not like for like: the facilitator added different injects".
- The table compares the cells week by week: decisions by kind and week (from the acts, which need no replay); the
  home's or the world's victims at the end; the day the home's airports and borders closed; and when the home went
  public (from each record's summary).
- Each pasted record is then replayed in slices only to verify its summary: the cell is marked "verified here" or "not
  verifiable in this browser" (D24). A record that diverges is still compared, never refused for it; when its
  `meta.browser` differs from this page's, the note names that as the likely cause.
- Imported text is rendered only through `textContent` or `esc`.

### 3.14 Locks and leak guards (complete list)

| Surface or control | During an exercise | Where |
|---|---|---|
| Fog | forced by `ex.lock` in `fogActive`; `fog.everOn` set; controls disabled with "Locked during the exercise"; `zed.fog` never written | `src/app.js:533`, `:5914-5930`, `:5981-5993` |
| "Show the true map" | only in `reveal` and `review` | `:5999-6003` |
| `#odds`, `#ec-odds`, `runOdds` | hidden; `runOdds` returns at once under `ex.lock` | `:5285`; `src/index.html:65`, `:102-110` |
| `intervene` ghosts and projections | `intervene` returns at once under `ex.lock`; actions use `exRefresh()` | `:4647-4688` |
| `#response` (World response sliders), `onResponseChange` | hidden; `onResponseChange` returns under `ex.lock`; the International cell's levers are in its panes | `src/index.html:90-93`; `:4574` |
| `#cp-start`, `#cp-strain`, `#cp-lead` | hidden, and their click handlers return under `ex.lock` | `src/index.html:69`, `:87`; `:3706-3729`, `:3720-3738` |
| `#cp-air`, `#cp-border`, `toggleOverride` | the handlers stage "Propose: …" (§3.6) instead of calling `toggleOverride`, which itself returns under `ex.lock` (click and Enter alike) | `:3704-3705`, `:4423-4468`, `:4457` |
| `replay`, `newSeed`, `leaveDemo`, `startRun` | return under `ex.lock`; `startRun` accepts only the exercise's own adoption option (§3.2) | `:5705`, `:5709`, `:5726`, `:5614` |
| Setup drawer, S, `openSetup`, `#btn-setup` | cannot open (`openSetup` returns under `ex.lock`); `#btn-setup` reads "Exercise", drops `aria-expanded`, and takes focus to `#ex-fac` | `:4928`, `:4785`, `:5836` |
| R, N, ".", F | do nothing; `#ex-status` and `#transport-status` say "{key} is off during the exercise." | `:5833-5839` |
| Space | plays or pauses within `play` only | `:5820-5824` |
| Keys while `#ex-sheet` is open | only Esc acts, as in the guide | `:5813-5817` |
| Headline fallback "Patient zero confirmed" | "No new official reports" (a guarded `t()` text); the static text is replaced before the desk shows | `:3150`, `:3156-3166`; `src/index.html:9` |
| End card (Replay, New seed, Run futures) | never shown; `onOutcome` hands over to the reveal | `:4949-4961`, `:4990` |
| URL hash | cleared once at the start; never written (`startRun` skips `:5680-5682` for exercise runs); `hashchange` ignored | `:6037-6046` |
| Crosshair | hidden | `positionPz`, `:1355-1361` |
| Day tile sub-line | "Exercise · week k" instead of "Began in … · {strain}" | `:2375`, `:2399` |
| Fog panel origin line for patient zero | "No reported cases", as for any silent country | `:4087` |
| Region tooltip notes, Regions list tags and aria, `is-pz` | omitted | `:1596`, `:1615`, `:3966-3984`, `:4010-4029`, `:1177-1183` |
| `outbreak` events (feed, headline, callout, markers, `#live`) | never visible, through a guarded test (`ex.lock && e.type === 'outbreak'`) beside `FOG_NEVER`, which is a module-level const Set and is never mutated | `:656`, `:668-706`, `:3191` |
| `resetLive` text | "Exercise: {title}. Week 1 begins on day {S}." | `:5687-5690` |
| Observer failure | halt cover, opaque, the page inert behind it; `fogFail` neither calls `fogRefresh()` nor announces "you see the true state" under `ex.lock`; never a fall back to the truth | `fogFail`, `:544-558` |
| Facilitator panel | opaque inject labels only; no truth-dependent availability (D13) | §3.4 |
| Copy fallbacks, paste box | before the reveal, only in the stamped `recordtext` sheet after a second press; the paste box masked after a paste | `copyCode` `:4903-4911`; §3.4 |
| True map after the reveal | import-seeded countries "Seeded by the facilitator on day b" | `:323`, `:1857`, `:4065` |
| `ZedDebug.sim` | still exposes the truth (B.1) | `:6732-6734` |

**Declared shown values.** These are true-derived figures the room is allowed to see:
- the home's own count (Country cell);
- a leaked report's `fig`;
- a shared count.

U10-7's leak scan exempts exactly these, and checks names and strain words as well as figures.

**Every path that writes the engine** under `ex.lock` goes through `adapter.apply` or the exercise's `stepLive` calls;
U10-6 proves it by logging every `setOverride`, `setParams`, `seedOutbreak` and `step` call during a scripted turn.

### 3.15 The fog view in an exercise

The exercise uses the existing official view unchanged: `viewData()` → `officialView()` (`src/app.js:424-437`,
`:582-597`), the visible-event rules and the reveal. Only `outbreak` is added to what is never visible, by a guarded
test, never by mutating `FOG_NEVER`.

**One rule for what the room saw.** `ZExercise.visibleEvents` (DOM-free, so the brief, the AAR and the Node tests can use
it) mirrors the page's rule exactly: `FOG_NEVER`, `FOG_IF_ANNOUNCED`, region release through `fogRelease`, and
`fogDetectedText`'s removal of the lag and the denial (`src/app.js:656-724`), plus the exercise's `outbreak` rule. The
page's own `fogEvents` is not changed, so G-off holds. Parity is a test, not a hope: U10-7 checks at every boundary of a
Lurker exercise with every inject kind that the brief's and the AAR's news lists, texts included, equal the page's
`fogEvents()`. Without it a brief or the AAR could show a `coverup` line ("Officials in X deny reports of attacks",
`src/sim.js:2081`), a hiding or region source text, or "…after N days of denial" (`:2060`).

`fog.on`, the viewer's preference, is not touched. On Leave, `ex.lock` clears, the demo starts, and fog shows as the
viewer had chosen.

A pathogen-mode adapter (package 11) supplies its own observer with the same `view`, `reports` and `reveal` shape, so
the desk, briefs and AAR do not change.

### 3.16 Phone, tablet, desktop and projector

- **Desktop (1100 px or more).**
  - `#ex-desk` is at the top of the rail (360 px). It scrolls inside the rail, and the dispatches stay below it.
  - `#ex-fac` takes the place of `#odds` in `#extras`, two-up with the board.
  - `#ex-sheet` is the guide's full-viewport sheet.
- **Tablet (700–1099 px).** `#main` stacks the map, then the rail, then the extras (`src/styles.css:1880-1882`), so the
  desk sits below the map. `#ex-desk` spans both rail columns (as `#country`, `src/styles.css:1883`); `#ex-fac` stacks
  after the board. A boundary scrolls the desk into view and Play scrolls the map into view (§3.4).
- **Phone (under 700 px).**
  - The desk and the panel are in the page flow, in the tablet order.
  - The role tabs scroll sideways inside themselves; touch targets are at least 44 px.
  - The transport docks as today (`src/app.js:5469-5486`), but hides while a textarea or text input in the desk or sheet
    has focus.
  - `#ex-sheet` is full screen.
  - There is no horizontal page scroll at 390, 360 and 320 px.
- **Projector.** At 1280×720 and 1366×768 at 125% and 150% zoom (about 850–1090 CSS px), the tablet layout applies.
  The desk's key figures are at least 20 px and its headings at least 16 px. Figures use tabular numbers. R-P checks it.
- **Themes and motion.** Both themes come from the existing tokens. Under reduced motion turns advance instantly and
  nothing animates.

### 3.17 Keyboard and screen reader

- **Focus.** Every control is a native button, input, select or textarea with a visible label. Focus is visible (2 px
  `--focus`).
- **Tab order** (the DOM's, `src/index.html:7-112`): masthead, the "Go to the desk" skip link, map tools, transport,
  timeline, then `#rail` with `#ex-desk` first (tabs, pane, Commit, `#ex-play`), the rest of the rail, then `#extras`
  (the board, `#ex-fac`). The skip link takes focus straight to the desk.
- **Role tabs.** The arrow keys move between them, with roving tabindex. Inside panes, Tab moves.
- **Shortcuts.** They stay ignored in inputs (`src/app.js:5812`), so typing a reason never triggers one. While
  `#ex-sheet` is open only Esc acts (§3.4).
- **`#ex-sheet`.** It traps Tab, Esc closes it, and focus returns to the opener. Its first focus is its title.
- **Two-press controls.** The first press changes the label ("Press again to discard") and says so in `#ex-status`.
  The armed state lasts until the control loses focus or Esc is pressed, with no time limit (WCAG 2.2.1).
- **Announcements** go through `#ex-status`: the start of a week ("Week 3 begins: 4 countries reported this week; 1 new
  inject"), commits, issued injects, blocked keys, copy results and refusals. Blocked keys and controls are also shown
  visibly in `#transport-status`. The countdown announces only at thresholds (5 minutes, 1 minute, time up).
- **Charts** have a table equivalent. Status chips carry text, never colour alone.

### 3.18 Strings and localisation

- **One table.** Every exercise string is a key in `ZExercise.STRINGS.en`: labels, help, briefs, inject templates,
  refusals, the AAR and the prompts. app.js renders exercise text only through `t()`. The exercise markup in
  `src/index.html` holds only ids and the `hidden` attribute; app.js fills its labels.
- **Placeholders** are named (`{country}`, `{n}`, `{day}`, `{week}`). Plurals are keyed `.one`, `.other`, and so on,
  selected by `Intl.PluralRules(locale)`.
- **Formatters.** Country names and numbers come from `fmt` functions the page passes in (`nameIn`, `nameStart`,
  `ZSim.fmtCount`), so word order and articles stay in the template.
- **Pseudo-locale.** A `pseudo` locale (each string bracketed and lengthened by 40%) is built by the tests from `en`.
  U10-13 renders the exercise surfaces with it and finds no unbracketed exercise text. Formatter output (country names,
  numbers, days) and engine texts (event dispatches, `PARAM_META` labels, official status labels) are exempt, by
  marking them in the markup the exercise renders.
- **Banned words.** No value in `STRINGS.en` contains "zombie" or "region" (P10-2).
- **The adapter's vocabulary.** It provides the mode's terms ("active cases": in this mode the infected at large and the
  bitten under watch).
- **Known debt.** Engine event texts, `PARAM_META` labels and the official status labels are English and frozen with the
  engine (package 12).

### 3.19 Failures

- **Missing modules.** Without `ZExercise` or `ZOfficial`, or if `ZExercise` throws on load, `#setup-ex` stays hidden
  and nothing else changes.
- **Observer failure in an exercise.** The halt cover (§3.4); the record stays available.
- **Storage.** Reads and writes are in try/catch. When blocked, the note says so; when the quota is exceeded, the same.
- **Clipboard.** It falls back to selection.
- **Framed page.** Save is hidden.
- **A record that fails to decode** shows its reason in `#ex-status` and visibly in the sheet.
- **A replay divergence on Resume** says "This record does not replay on this page (week k differs)", adds "It was saved
  in another browser ({family}); resume it there." when `meta.browser` differs, and the record is not used. On Compare a
  divergence only marks the cell "not verifiable in this browser" (§3.13).
- **A divergence during the session** is caught by the running check at each boundary (§3.5).

### 3.20 What does not change

- The engine, the observer and the data.
- The demo; scenario codes and the URL hash outside an exercise.
- Fog outside an exercise; the end card; the futures; the guide's sections.
- Every existing shortcut outside an exercise.
- The four `localStorage` keys keep their meaning; one key is added.

---

## 4. Tests

### 4.1 Node: `test/exercise.test.mjs` (owner X; run alone in 20 s or less)

| Id | What it checks |
|---|---|
| P10-1 | The module loads in a bare `vm` context with no `window` or `d3` (UMD), and through `createRequire`. `STRINGS`, the catalogues and `USE` are frozen. The source has no `Math.random`, `Date.now`, `performance` or `document` |
| P10-2 | Strings: every key used by `src/exercise.js` and `src/app.js` exists, and every key exists in use; placeholders are well formed and match their callers; plural keys cover `Intl.PluralRules('en')` and `('ar')`'s categories through the fallback rule; the pseudo locale covers every key; no value contains "zombie" or "region" |
| P10-3 | Record codec: round trip; lines re-wrapped at 20, 40 and 76 characters, CRLF, leading and trailing spaces and tabs, and blank lines tolerated; a space turned into a line break fails `check`; one changed character fails `check`; a reason with U+00A0 and with U+3000 at every possible break position round-trips byte for byte (the writer never breaks beside them; the reader strips only `[ \t\r]`); U+2028 and U+2029 are refused as `controls`; every refusal code of §3.10 on a hand-made case; hostile text (`</script>`, `<img onerror>`, `__proto__`, U+202E, 800-character reasons) is kept byte for byte or refused as specified, never evaluated |
| P10-4 | Replay exactness, for each preset × 2 seeds (Shambler, Sprinter, Lurker and Revenant): a scripted record with every engine decision kind and every engine inject kind, replayed twice, equals an oracle loop that calls the engine members directly (`createSim`, `seedOutbreak`, `step`, `sample`, `setOverride`, `setParams`, and `_denying`, `_announce`, `_writeRow`), never through `ZExercise`. The fixtures reach `applied: true` at least once for every engine kind: going public and a cover-up admission on a denying country (for example the planner's United Arab Emirates case on day 98, §1.3), the cover-up's neutral and already-announced branches, and an import into an empty country (`applied: false`). The comparison covers the history and `hist` typed arrays first, then events and `obs.view` at every boundary, and the end sum; on an event-only difference it stops and reports, as P9-4 does. An empty record equals the plain run. Changing one act's day makes `divergence` name that turn; changing the end day's state makes it name `end`. `adapter.start`'s day-0 state equals the page's `seedOpts` region resolution |
| P10-5 | The gated sequence: go public and cover-up exposed apply only while `_denying(i)`. On the day, the history row's DENYING bit and `history.denying` agree with the state (`SPEC.md:509`). The first report is published that day (`view(b).pub[i] === b`) and `obs._viol === 0`. When not denying, `out.applied === false` and nothing is written. An import re-samples, and a second import on the same day re-samples again in sequence order |
| P10-6 | Briefs contain no truth: `brief()` receives only `adapter.pub`'s object, and every number in its output is in that object. A run whose truth arrays are replaced by a throwing Proxy during `brief()` and during `adapter.pub` passes; `adapter.pub` reads only the observer, the events through `visibleEvents`, `day`, `world` and the home's `_kn*` values |
| P10-7 | The engine contract (§3.2's enumerated list, quoted once): every adapter entry point (`start`, `step`, `apply` for every kind, `pub`, `truth`, `sum`, `partners`, `supports`) is run against a Proxy on the sim and on the observer. (a) The `get` trap returns each function member as a wrapper that records the call and runs the original with the **unwrapped** target as `this`, so the engine's own internal reads and writes (`_announce` writing `globalAlertDay`, `seedOutbreak` writing `_patientZero`) are not counted; only the adapter's own accesses are. (b) `state`, `history`, `hist` and the observer's arrays are handed out behind read-only proxies whose `set` trap throws, so a direct write by the adapter into engine arrays fails. (c) Every recorded access is a listed member, `_annAt` is read only inside `truth`, and the adapter sets no property. (d) The gated call order is exactly `_denying`, `_announce`, `_writeRow`, `sample` |
| P10-8 | AAR determinism, within §3.12's scope: built from a session, and from that session's record replayed, the text and HTML of the fixed sections are byte-identical, with none of the on-demand sections computed and with one of each (each byte-identical too). The baseline is a counterfactual replay: a case where a kept cover-up changes its outcome in the baseline (admitted in the run, already announced in the baseline) is listed as changed, and the inject section keeps the run's recorded outcome. Comparison refuses a different plan hash or version or a record without a summary, and flags differing live injects. The leave-one-out wording and "Standing policy … day X" match the baseline's `airDay` and `borderDay`. The end sum and the summary are checked on replay. `aarHTML` escapes every record string. The debrief prompts contain none of a fixed list of presuming phrases ("act earlier", "too late", "should have") |
| P10-9 | `USE` appears verbatim in `SPEC.md` §1.1 and twice in `README.md`, by substring counts with fixed failure messages; the README is read in memory and never printed, and no assertion prints its text. (The guide's copy is U10-1's.) It skips with its reason until S and I have written them; at acceptance it passes |
| P10-10 | Rehearsal and start: the start rule on fixed scenarios equals a hand computation. A plan ending before its start is refused. "Find a scenario" walks seeds in order and is deterministic |

### 4.2 Build tests (`test/build.test.mjs`, owner P)
- `INLINE_SCRIPTS === 6`; `PLACEHOLDERS` is `['STYLES', 'ZDATA', 'REALISM', 'SIM', 'OFFICIAL', 'EXERCISE', 'APP']`
  (`:48-49`). The fifth inline body evaluates to `ZExercise` with `VERSION` "1" (`:59-78`).
- The order test (`:237-248`) includes EXERCISE between OFFICIAL and APP. A new failure test: a template with
  `<!--@EXERCISE-->` after `<!--@APP-->` fails the build, with the message naming the order.
- The DOM skeleton's id list (`:252-278`) gains the new ids of §3.4.
- **U10-B:** the exact static markup of `#setup-ex`, `#ex-desk`, `#ex-fac`, `#ex-sheet`, `#ex-status`, `#ex-resume` and
  `#ex-halt`, as U7-B does (`:299-309`); and, statically, that every selector in the appended exercise CSS block,
  inside `@media` rules too (print included), is scoped to `#ex-*`, `#setup-ex`, `.ex-*` or `body.is-exercise`. Its
  title begins "U10-B".

### 4.3 Smoke (`tools/smoke.mjs`, owner P)

`p10Main` runs after `p9Main` and before `fogMain` (`:3742-3747`), in its own browser context. There is one check per id,
and each fails on its pages' errors (the U8/U9 pattern). A new flag, `--exercise-only`, runs only these checks.
Screenshots never include the guide's realism section.

| Id | Check |
|---|---|
| U10-1 | Entry and planner: the setup block (after `#btn-start`; the drawer's first focus is still `#pz-select`); plan a Country cell; the start rule (with its lead) and rehearsal facts shown; a plan ending before its start refused; the D6 warning with `denial` off; briefing cards in order, with the statement verbatim on the planner and card 1; "Start this plan" from a pasted plan goes straight to the briefing and the paste box is masked; the guide's `.g-use` paragraph's `textContent` begins with `USE` verbatim, and the guide still has 9 sections |
| U10-2 | Turns: "Play 1 week" stops exactly 7 days later, paused; a 2-week turn stops at 14; under reduced motion it is instant; Space pauses and resumes inside the turn and never passes the boundary; "." is blocked |
| U10-3 | Decisions: each engine decision applied at commit on the boundary, logged with its reason and chips, its `intervention` dispatch visible, its flag effective from the next day; missing reasons need a second press; "Reopen week k" before Play and before any later act restores the state (history hash equal to before the commit) and lists the withdrawn decisions in the log; after an inject follows the commit, Reopen is disabled with its reason; "Play N weeks" is capped at the weeks left; order controls disabled with their reason when the home is No data |
| U10-4 | Injects: each kind's room text and effect; the import shows no "Patient zero" text anywhere, and after the reveal the true map says "Seeded by the facilitator"; cover-up exposed gives the admission when denying, the neutral line when unaware, and the public refusal when already announced; the facilitator panel shows only opaque labels ("Inject 1 of 3 due") and never a disabled inject; audience; silent; live flag |
| U10-5 | The ministry's own count ("Not public") equals `_knAct` and `_knAsOf`; "Go public now" is offered only while denying and publishes the home's first report that day; "Share your figures" is answered by rule at the next boundary |
| U10-6 | Guards: R, N, S, F, "." and the setup button act as §3.14 says, with the visible reason in `#transport-status`; `#btn-setup` has no `aria-expanded`; `zed.fog` is unchanged; the URL hash is unchanged after a `hashchange` to a valid code; `#odds` is hidden; no ghost line; typing in a reason fires no shortcut; while `#ex-sheet` is open, Space, the arrow keys, "/", G, R and N do nothing behind it. **The engine-write audit:** the live sim's `setOverride`, `setParams`, `seedOutbreak` and `step` are wrapped for one scripted turn in which the test clicks `#cp-air` and `#cp-border`, presses Enter on them, dispatches `input` on a `#response` slider, and presses R, N and S; every logged call matches, in order and arguments, an engine act in the record or a played day, and there is no other call |
| U10-7 | The leak scan (`leakScan`, `tools/smoke.mjs:2153-2247`) with the desk, the facilitator panel, a country panel and a tooltip open, on a Lurker exercise before the home announces and after 3 turns: no true-only figure except the declared values; no "patient zero" (the headline's "Patient zero confirmed" included, with no event in the last 10 days), "Began in" or strain name before disclosure, the name scan skipping hidden elements (the attribute pass of `leakScan` reads `[title]` and `[aria-label]` even on hidden nodes, `tools/smoke.mjs:2221`); no unplayed inject content on the facilitator panel; with the clipboard stubbed to reject, Copy the record shows no record text before the second press; the Truth now sheet needs two presses and is stamped. **The parity part:** on the same exercise with every inject kind, at every boundary the brief's and the AAR's news lists, texts included, equal the page's `fogEvents()` (§3.15) |
| U10-8 | Reveal and AAR: the reveal equals `obs.reveal()` on the end day; the AAR text equals `ZExercise.aarText` from a replay of the copied record in the page, within §3.12's scope; the end sum and the summary verify on replay; the baseline is shown; leave-one-out on demand; a second record compared and marked "verified here"; a record with an altered summary marked "not verifiable"; a record without a summary or with another plan hash refused; hostile record text inert (no new element, no script run) |
| U10-9 | Copy and Save: Copy with `navigator.clipboard.writeText` stubbed to reject selects the textarea (after the reveal at once; before it only in the stamped sheet after a second press); in `dist/preview.html` (top level) Save writes the report and record, whose bytes are checked through CDP `Browser.setDownloadBehavior`; in a local sandboxed-iframe wrapper (`allow-scripts allow-same-origin`, no `allow-downloads`) Save is hidden and the note shows. The download folder and the wrapper are created in a temporary directory outside the repository, never as repository files |
| U10-10 | Persistence: a reload mid-turn offers Resume and rebuilds the same state (history hash and desk text); a reload right after an inject is issued in `decide`, before any commit, restores that inject (the save is synchronous); a reload during `play` returns to `ready` at the boundary; Discard needs two presses; with `localStorage` stubbed to throw, the blocked note shows; paste-to-resume works; a record whose `meta.browser` differs and whose sum is altered is refused with the browser note |
| U10-11 | Layout and access: 1440, 1280, 1024, 390 and 320 px, both themes, with no horizontal page scroll and 44 px touch targets on the phone; a keyboard-only turn (the "Go to the desk" link, tabs, a decision, Commit, `#ex-play`, never tabbing backwards); a two-press control stays armed past 10 s until blur or Esc; at 1024 px a boundary scrolls the desk into view; `#ex-status` messages; the phone dock hides while a reason has focus; `page.emulateMediaType('print')` shows only the open sheet |
| U10-12 | Non-interference: in a fresh page, opening the planner, rehearsing, finding a scenario and closing leaves the day-60 history hash and `#code-input` equal to a page that never opened it; the sim has no new own property; on a scratch build without `src/exercise.js` the entry is hidden and U6-1's toggle still works. **After an exercise:** run a 2-turn exercise, press Leave, start a New outbreak from setup, and check all of: the day-60 history hash equals a fresh page's; the URL hash is written again; `outbreak` events are visible in fog again; R, N, S, F and "." act again; `#odds`, `#response`, `#cp-start` and `#cp-strain` are visible again; the labels of `#btn-setup` and `#fog-stamp`, `#btn-setup`'s `aria-expanded` and the Day tile's sub-line are restored; `zed.fog` is unchanged; `ex.lock` is false |
| U10-13 | Strings: the pseudo locale shows no unbracketed exercise text on the desk, panel or sheets, formatter output and engine texts exempt (§3.18); the U4-7 wording scan (`tools/smoke.mjs:1274-1288`) passes with the desk and the AAR open |

A run then counts **299 or 300 checks** (286 or 287 before package 10).

**Every pre-package check is unchanged.** Its printed name equals package 9's acceptance logs, and it passes. The fixed
pins that matter here:
- the 9 guide sections (`:853`);
- the exact standfirst (`:749`);
- the U4-7 wording scan;
- U6-9's leak scan with no exercise.

### 4.4 Identity and existing tests
- **No engine identity runs.** The engine is unchanged; G-engine is proven by `cmp` and the sha256 values.
- **Pass unchanged:** P6-0, P5-1, P6-1I, P9-0 to P9-6, U4-1 (stale false), U6-B, P5-3 and S-1 (17 items).
- **Not edited:** `test/spec.test.mjs`, every engine test, `tools/identity.mjs` and `tools/bench.mjs`.

### 4.5 Time
- **`test/exercise.test.mjs`** takes 20 s or less on its own. A 730-day replay with the observer and 4 decisions took
  80–215 ms in the tests-and-spec mapper's probe; the leave-one-out cases use short runs.
- **`npm test`'s parallel phase** stays within the plan commit's time plus 10 s. Measured as pre-registered here: 3
  paired runs in one quiet session (plan commit, then this package, alternating), compared by the median of the
  parallel phase's time. Package 9's paired runs varied from +14.4 to +18.6 s with machine load, so a single run decides
  nothing.
- **The smoke** gains about 2–3 minutes. That is reported, with no budget.

---

## 5. Spec, README and ledger handling

There is no byte budget (A33): S writes every rule completely and clearly.

### 5.1 `SPEC.md` (S) and `tools/spec-check.mjs` (S)

| Where | Change |
|---|---|
| §0.2 file table (`:18-36`) | `src/exercise.js` (the exercise module, §3.9) and `test/exercise.test.mjs` in the Page row |
| §1.1 (`:68`) | The intended-use statement, verbatim (§2); the rule on real organisations kept |
| §1.1's list | A bullet: "**Exercise mode** (§5.10): a facilitator runs a tabletop on official figures in weekly turns, with injects, team roles, a decision log and an after-action report." |
| §3.7 (`:1117`) | `_announce`, `_writeRow` and `_denying` join the private-member contract, "used by `ZExercise`'s adapter in the gated sequence of §5.10", and the read of `_annAt` "by the adapter's truth view only"; the text quotes the engine contract's enumerated list (this plan's §3.2) once, word for word as P10-7 tests it |
| §3.9 (new, after §3.8) | `ZExercise`: the API of §3.2, the engine contract (§3.2's enumerated list), `visibleEvents` and its parity rule, the record grammar and schema of §3.10 (the whitespace rule, `withdrawn`, `end.sum`, `summary`, `meta.browser`), replay and its counterfactual mode, the refusals, the limits |
| §4.2 (`:1174-1199`) | The placeholder table gains `<!--@EXERCISE-->` (after OFFICIAL, before APP, or the build fails); "2 CDN + 6 inline"; the network rule (`:1198`) becomes "no fetch or XHR calls, dialogs or pop-ups; downloads only on the user's click in exercise mode when the page is not framed (§5.10)"; the size history adds "package 10's at or under 1,360,000: {n}" |
| §5 introduction (`:1245`) | `window.ZExercise`, "when present; every use guarded" |
| §5.3 | The new ids and the setup block, and the body class `is-exercise` |
| §6 (`:1554-1566`), default state on load | Step 1 also reads `zed.exercise` (try/catch). When it holds a record, the resume banner shows in addition to whatever loads; a scenario code in the URL hash still loads exactly as today (step 3), and the demo otherwise (step 4). Nothing resumes without the facilitator's press |
| §5.7 | Shortcuts during an exercise (§3.14); `:1469` becomes "No `alert`, `confirm`, `prompt`, `fetch` or `XHR`, and no call to `print()`; downloads only as §5.10 says"; `:1470` adds `zed.exercise` (the current exercise's record, §5.10) |
| §5.8 item 1 (`:1494`) | The third paragraph of `g-what` (the statement and the pointer), with `ZExercise` only |
| §5.9 | "During an exercise fog is locked on (§5.10): `ex.lock` in `fogActive`, `zed.fog` untouched; `outbreak` is never visible; the reveal is the exercise's" |
| §5.10 (new) | Exercise mode, in full: §3.1–§3.19 of this plan, condensed into rules (phases, turns and boundary order, roles and the decision catalogue, injects, requests, the log, record and replay, rehearsal and start, reveal and AAR, comparison, locks and leak guards, layout, keyboard and screen reader, strings, failures) |
| §7.1 | `test/exercise.test.mjs` with P10-1 to P10-10, each written out; the build tests of §4.2, U10-B named |
| §7.2 (`:1675`) | The test count, 247 + k (k as counted at acceptance) |
| §7.6 | U10-1 to U10-13 written out (item 11), and U10-B named; the count line (`:1851`) becomes "299 or 300 checks (286 or 287 before package 10, …)"; `--exercise-only` among the options |
| §7.7 (`:1860`) | "the page ≤ 1,200,000 bytes" is replaced by "the page within its package's bound (§4.2)". That bound has been stale since package 7 (1,213,476 today) |
| §7.8 item 6 (`:1876`) | "A1–A19, A25–A34"; item 10 adds "and every `ZExercise` member in §3.9" |
| §8 | `:1909` becomes "no `alert`, `confirm`, `prompt` or `print()` calls; downloads only in exercise mode, on a click, when not framed"; a new block "**Exercise mode (package 10)**" with the checks U10-1 to U10-13, P10-1 to P10-10, the statement verbatim, and package 10's acceptance list (§7 of this plan) |
| A34 (new), "Package 10: exercise mode and the intended use" | Decided by Claude under the user's delegation of 2026-10-15, for the user's review, with the answers to D1–D24 and D2′; the gated sequence and why it is sound (§1.3); the page bound and the measured size; deviations; acceptance; history: this plan |
| B.1 | New known limits (§8.2) |
| B.2 | New open choices (§8.1). Its heading "(the user's decisions; nothing was changed without one)" (`:2266`) becomes "(the user's decisions, or Claude's under a recorded delegation (A34); nothing was changed without one)". S confirms that spec-check's Appendix B lookup (`tools/spec-check.mjs:513-517`) still finds the section |

`tools/spec-check.mjs` (S) gets only these edits:
- `DECISION_RECORDS` gains `["A34", "exercise"]` (`:224`, in place);
- its comment (`:217`, in place) names package 10;
- item 10's member check is extended to `ZExercise` against §3.9. The new code goes below `:226`, so the ledger's
  entries `:216` and `:226` do not move.

`README_CHOICES` is unchanged, so item 12 is unaffected: item 12 counts the README's "Choices still open" bullets against
it (`tools/spec-check.mjs:513-517`), so that list (inside README lines 64–493) stays exactly as it is, and the new open
choices go only to B.2 and to the README's new final section. `test/spec.test.mjs` is unchanged; it still asserts 17
items.
`SPEC-MAP.md` is unchanged. §3.9 and §5.10 come after the last existing subsections of §3 and §5, so no section number
moves.

### 5.2 `README.md` (I)

Every edit before line 661 is made in place, so no line moves:

| Line | Change |
|---|---|
| 3 | The statement (§2) |
| 20 | The test count and "(package 10) exercise" in the list |
| 55 | "A run prints 299 or 300 checks (286 or 287 before package 10's …)" |
| 62 | Appends "; `--exercise-only` runs only package 10's exercise checks (U10-1 to U10-13)" |
| 499 | "there are no fetch or XHR calls, dialogs or pop-ups; in exercise mode Save offers downloads only when the page is not framed (the artifact viewer blocks them, so use Copy there);" |
| 501 | Adds "and the current exercise (`zed.exercise`, package 10)" |
| 531 | The `src/app.js` row adds "and, with `src/exercise.js` (`ZExercise`, package 10; UMD, no DOM), exercise mode" |

**New final section** after 661, "## Exercise mode (package 10)":
- what it is and who it is for ("governments and international health organisations");
- the statement verbatim;
- how a session runs (plan, rehearse, brief, turns, injects, reveal, AAR);
- roles and what each decision does in the engine, and what is recorded only;
- injects;
- the record (copy, paste, compare; the check; never in the URL);
- saving (Copy always; Save only outside the artifact viewer; Print);
- the storage key;
- guarantees (engine unchanged, fog-off and non-exercise behaviour unchanged, exact replay on the same browser engine);
- "Countries are real; their simulated behaviour is not a judgement of any real government or its people.";
- known limits (§8.2), including that replay and Resume are exact only on the same browser engine (D24);
- the new open choices (§8.1), here and in B.2, never in the "Choices still open" list.

Nothing inside lines 64–493 is edited, printed or quoted.

### 5.3 The citation ledger (A28 U3 applies to package 10)

`tools/spec-cite-ledger.json` has 615 entries. Per file, the planner's in-process count, with line numbers only:

| File | Entries | Expected moves |
|---|---|---|
| `src/app.js` | 46, lines 197–6828 | Most will move |
| `build.mjs` | 12, lines 10–245 | Line-neutral where natural; else moved |
| `test/build.test.mjs` | 15 | Moved after `:48` |
| `tools/smoke.mjs` | 20, lines 10–3227 | None: new code after `:4227`, the flag in place at `:70`, the usage in place at `:72`, the header in place at `:28` |
| `README.md` | 43: 7 outside lines 64–493 (47, 49, 521 three times, 586, 590) and 36 inside | None: in-place edits and an appended section |
| `tools/spec-check.mjs` | 2 (216, 226) | None |
| `src/styles.css` | 2 (634, 1749) | None if the new block is appended at the end and no token is added to the theme blocks |
| `src/index.html` | none | — |

The tests-and-spec mapper counted 41 README entries inside 64–493; the ledger has 36 there.

**Method:**
- Package 7's script (`docs/package-7-plan.md:263-269`), as package 9 used it (`docs/package-9-plan.md:864-885`):
  entries mapped through `git diff -U0` from the plan commit; text equality required; nothing written on a changed or
  vanished line; only `line` values changed; README lines 64–493 handled in memory without printing. The same
  in-memory, never-printed rule covers the ledger entries in `src/app.js` that fall inside the guide's realism section
  (about lines 6211–6490), during R-L's dry run and S's hand re-citations: their text is compared in memory and only
  their line numbers and pass or fail are printed.
- S rebuilds the script from that description if package 9's scratch copy is gone.
- R-L runs it dry after the last edit to each cited file and pre-registers the per-file counts of entries moved and of
  entries on changed lines. S's real run must reproduce them exactly.
- S re-cites each changed cited line by hand. A34 lists them, and R-L checks each.
- **Stop** if a count differs, if a changed line is not on S's hand list, or if an entry in a file this package did not
  edit moves.

### 5.4 `docs/package-6-truth-reads.md` (P)

New rows for every truth read the exercise adds:
- `adapter.truth` (Truth now, the AAR, rehearsal and "Find a scenario": facilitator only, or after the reveal);
- the leaked report's field estimate (declared shown);
- the shared count and the ministry's own count (declared shown);
- `adapter.sum` (hashes only), the running check and the end sum;
- `_annAt` (the planned announcement day; Truth now and the AAR only);
- the baseline and leave-one-out replays, counterfactual (after the reveal);
- `session.summary` (written at the reveal; read by Compare);
- the visibility rule's reads in `visibleEvents` (public by construction; parity with the page by U10-7).

Also a note that `runOdds` is hidden during an exercise.

---

## 6. Builders and order

| Builder | Files (one builder per file in a round) |
|---|---|
| **X (exercise module)** | `src/exercise.js`, `test/exercise.test.mjs` |
| **P (page)** | `build.mjs`, `test/build.test.mjs`, `src/index.html`, `src/styles.css`, `src/app.js`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` |
| **I (integration)** | `README.md` (§5.2), the acceptance runs and logs |
| **S (spec)** | `SPEC.md`, `tools/spec-check.mjs` (§5.1's edits only), `tools/spec-cite-ledger.json` (re-point only) |
| **Reviewers** | **R-X:** the record codec and every place imported text is rendered (escaping, controls, prototype keys, size), early (after G1) and at the end. **R-P:** presentation, both themes, phone, keyboard, reduced motion, and the projector check (1280 and 1366 px at 125–150%). **R-L:** the ledger's dry-run counts and hand re-citations. **R-F:** a facilitator walk-through, a scripted 3-turn session on `dist/preview.html` and in the local sandboxed-iframe wrapper (§4.3 U10-9, built in a temporary directory), which reproduces the artifact viewer's blocked download and rejected clipboard. No test artifact is published (D22). **A final reviewer.** |

**Nobody edits:**
- `src/sim.js`, `src/official.js`, `data/**` (except the two held-out references' `exposures` arrays, appended to only
  by the orchestrator in the plan commit and by I at acceptance, §1.1), `tools/baseline-*`;
- `SPEC-HISTORY.md`, `SPEC-MAP.md`, `tools/spec-ledger.json`;
- `tools/identity.mjs`, `tools/bench.mjs`, `tools/realism*`;
- `test/spec.test.mjs`, the engine tests, or any frozen results file.

**Running things.** Builders use single test files and scratch builds (`build({root, outFile})` into the scratchpad). The
full `npm test`, `test:perf`, smoke and `npm run build` run at the gates named below and at acceptance, on a quiet machine
and one at a time.

**Order:**
0. The orchestrator records §0.1, commits this plan and the planning exposure entry (one appended `exposures` entry in
   each held-out reference, covering §9.2 and §9.4) on `package-10` off `main`, and nothing else.
1. **X** builds `src/exercise.js` (codec, strings, adapter, replay, rehearse, brief, AAR, compare) and P10-1 to P10-8 and
   P10-10. **Gate G1:**
   - those tests pass alone in 20 s or less;
   - the engine check (run at **every** gate, G1 to G5, and at acceptance): `cmp src/sim.js tools/baseline-v8/sim.js`
     is identical, and both sha256 values (§1.2) are unchanged.

   R-X reviews the codec.
2. **P** wires the build (placeholder, `INLINE_SCRIPTS`, order check, build tests including the failure test).
   **Gate G2:** `test/build.test.mjs` passes, a scratch build loads `ZExercise`, and the engine check passes.
3. **P** builds the page core: `ex` state, the guards of §3.14, the fog lock, the turn engine, the desk and role panes,
   the facilitator panel, the `#ex-sheet` modes (brief, inject, truth, runsheet, record, recordtext), persistence and
   the halt cover. P drafts U10-2, U10-3, U10-6, U10-10 and U10-12. **Gate G3:**
   - those checks pass on a scratch build;
   - P reports the scratch page's size against §7's bound;
   - every pre-package smoke check passes (`node tools/smoke.mjs` on the scratch build), with identical names;
   - the engine check passes.
4. **P** builds the planner (rehearsal, start rule, "Find a scenario", run sheet), the reveal, the AAR (baseline,
   leave-one-out, continuation, chart, prompts), comparison, Copy, Save and the print stylesheet. P adds the guide's
   `g-what` paragraph and the truth-reads rows, and finishes U10-1 to U10-13 and the `--exercise-only` flag. **Gate G4:**
   - the smoke passes on a fresh build;
   - U10-8's AAR equals the replay's;
   - the page is within its bound;
   - the engine check passes.

   R-P, R-X and R-F review.
5. **I** writes the README (§5.2), all of it, before the re-point. X adds nothing; P10-9 still skips at this point.
6. **S** writes the spec pass (§5.1) and A34, then extends item 10, then re-points the ledger last (§5.3), after R-L's
   dry run. **Gate G5:** spec-check passes 17 of 17, P10-9 passes, not skipped, and the engine check passes.
7. **I** runs the acceptance (§7.1) on a quiet machine. Then come the final reviews. Last, I appends the acceptance
   exposure entry (§1.1), covering the gate and acceptance builds, the smoke and every reviewer's page reads.

A fix to any cited file after the re-point restores the ledger from the plan commit (`git show <plan
commit>:tools/spec-cite-ledger.json`, a read). Then the re-point, spec-check and every acceptance run repeat from the
first, as packages 8 and 9 did.

---

## 7. Acceptance and stop rules

### 7.1 Acceptance (all must hold)
1. **Hashes.** `src/sim.js` equals `tools/baseline-v8/sim.js` (sha256 `8e56f9cd…`); `src/official.js` is `20917397…`;
   ZDATA is `e125cde4…` (P6-0). No file outside §1.1's list changed, and `git diff --stat main` shows only those files:
   the new and edited files, `docs/package-10-plan.md`, `dist/index.html`, and the two held-out references with their
   `exposures` arrays only (checked by an in-memory script that compares every other key with `main` and prints only
   "exposures only" or the names of changed keys, never values).
2. **Tests.** `npm test` passes three times, with test 12 and P6-12 run alone. P10-1 to P10-10 pass, none skipped:
   the TAP summary's skip count equals the plan commit's, and P10-9's own result line reads "ok", not "ok … # SKIP".
   `test/exercise.test.mjs` takes 20 s or less alone. The parallel phase is within the plan commit's time plus 10 s,
   by the median of 3 paired runs (§4.5).
3. **Build.** The build is fresh (`stale: false`). The page (`dist/index.html`) is **1,360,000 bytes or less**; the
   estimate is 1,305,000–1,345,000, which is 1,213,476 today plus about 90–130 KB (`src/exercise.js` about 55–70 KB with
   its strings, `src/app.js` about 30–45 KB, the CSS 8–12 KB, the markup 2–3 KB). The critics' amendments add about
   10–20 KB more (the counterfactual mode, `visibleEvents`, the summary, the running check, the extra guards and
   strings), so the estimate becomes 1,315,000–1,365,000 and its upper end may reach the bound; §7.2's size stop then
   applies (trim first; raise the bound only with the measured reason, never above 1,400,000; descope in the declared
   order). The hard limit stays 2 MB (`build.mjs:28`). The external requests are the same as package 9's: the two CDN scripts and Google Fonts.
4. **Smoke.** It passes three times at 299 or 300 checks. Every pre-package check's name equals package 9's acceptance
   logs.
5. **Spec.** spec-check passes 17 of 17. A34 is recorded. §1.1 and the README carry the statement verbatim.
6. **Ledger.** The re-point reproduced R-L's pre-registered counts, and every hand re-citation was checked.
7. **README.** It is updated (§5.2) and states the guarantees and limits.
8. **Reviews.** R-X, R-P, R-L, R-F and the final reviewer report their findings, and each finding is fixed or recorded
   in A34.
9. **Clean-up.** No background process is left (`ps -A -o pid,command`). Every held-out-adjacent read is logged: the
   planning entry is in the plan commit, and I's acceptance entry is appended last (§6 step 7). No scratch file is
   inside the repository.
10. **Release.** It is not done: D22. Merging, tag v12 and republishing are left for the user's end review.

### 7.2 Stop and report to the orchestrator

Under the delegation, the orchestrator resolves each stop by the conservative choice named in brackets and records it in
A34 for the user's review. None may be resolved by changing `src/sim.js` or `src/official.js`, by loosening a
pre-package check, or by reading held-out material.
- The design seems to need an engine change, for example an inject that public calls and the gated sequence cannot
  deliver. [Drop or narrow the feature; record it in B.2.]
- `cmp` or a sha256 differs, or P6-0, P5-1, P6-1I or P9-x fails. [Find the stray edit and revert it.]
- A replay diverges on any preset (P10-4), the AAR differs between live and replay (P10-8, U10-8), or P10-5's row
  invariant or same-day publication fails. [Fix exercise code; never mask the check. If P10-5 shows that same-day
  publication cannot hold without an engine change, fall back to D4 (b): drop "Go public now" and the cover-up
  admission (the cover-up inject keeps only its neutral branch), and record it in B.2 and A34.]
- The leak scan finds a true-only figure, or an origin or strain word, that §3.14 does not declare. [Conceal the
  surface.]
- A pre-package smoke check fails or changes its name. [Fix the guard, not the check.]
- The page is over 1,360,000 bytes at G4. [Trim duplicated code and strings first. If that is not enough, raise the
  bound only with the measured reason in A34, never above 1,400,000, and report the headroom left for package 12.]
- A test-time budget is missed. [Optimise the test, not the check.]
- spec-check fails, or the ledger re-point departs from §5.3. [Restore the ledger from the plan commit
  (`git show <plan commit>:tools/spec-cite-ledger.json`), fix the cause, then redo R-L's dry run, the re-point and
  spec-check. If item 15 fails, reword the spec text without reading any held-out file.]
- A held-out file or value would have to be read. [Never read it.]
- A heavy run is due on a loaded machine. [Wait for a quiet one.]
- The size bound or the time cannot be met by trimming. [Descope in this order, recording each step in A34 and B.2:
  first the continuation ("What happened next"), then leave-one-out, then the countdown, then "Find a scenario". Never
  drop the statement, the record and its replay, the fog lock and the leak guards, the reveal, or the AAR's fixed
  sections.]

---

## 8. Later packages and known limits

**Package 11, pathogen mode.** A realistic disease model on the same world and reporting model. Exercise mode carries
over as follows:
- it supplies `adapter` for mode `"pathogen"`, with its own levers (per-country interventions could exist there);
- the record's `engine.mode` keeps zombie and pathogen records apart;
- the desk, briefs, AAR, strings and record format are unchanged.

**Package 12, readiness for government networks:**
- an offline build with d3, topojson and fonts inlined, and its own size limit. The 2 MB page limit has little headroom
  after this package (about 1.3 MB), so the offline build needs its own;
- downloads that work offline (Save already detects that the page is not framed);
- localised engine event texts (generated from event type and data), Arabic and French tables for `ZExercise.STRINGS`,
  and right-to-left layout (the exercise CSS is already logical);
- an accessibility review;
- Tier 2 follower devices and sync codes if facilitators ask for them.

**Package 13, credibility:** a methods write-up, review by an epidemic modeller, an open licence.

### 8.1 New B.2 open choices
- The Neighbours preset: several governments on one screen.
- The silence lens: masking a government's publications in the observer facade (six call sites).
- Extending a denial, per-country surveillance, cordons and military, and an early global alert. Each is an engine
  change.
- Tier 2 sync codes and follower devices.
- A second-device facilitator view.
- Continuing a session from a replay that diverges (for example on another browser), with the figures marked as
  differing from week k. Package 10 refuses such a Resume instead.
- Reopening a week after an inject has followed the commit. Package 10 forbids it (D5).

### 8.2 New B.1 known limits
- **`window.ZedDebug.sim` exposes the truth** to anyone who opens the browser's developer tools.
- **One screen per cell.** Cells on several devices are compared afterwards by pasting records, not linked live.
- **World levers are global.** A Country cell's national surveillance, cordons, hospitals, screening and diplomacy are
  recorded, not simulated. Home airports and borders, and going public, are simulated.
- **A sealed border cuts only inbound crossings.** "Kept open by order" holds through a collapse.
- **The standing rules keep acting.** The home government's own rules still announce on their planned day, order
  martial law on their count, and close on their triggers. Teams can act earlier, or keep airports and borders open, but
  cannot delay an announcement.
- **Imported cases** enter as bitten people in the country's default region.
- **The record's check** catches damage in transit, not deliberate editing. Replay's per-turn sums and end sum catch any
  change to results; an edited summary shows as "not verifiable" on Compare.
- **Replay across browsers.** Replay, Resume and verification are exact only on the same browser engine, because
  `Math.exp`, `Math.log` and `Math.cos` may differ in the last digit (`SPEC.md:842`). Compare still works across
  browsers from each record's summary, marked "not verifiable in this browser" where it cannot be replayed (D24).
- **Storage.** The saved exercise lives in one browser on one device. Two tabs of the same exercise: the last to save
  wins.
- **The artifact viewer** blocks Save; Copy works there.
- **Engine news texts** are English.

---

## 9. Record

### 9.1 Planner

**What I read:**
- this run's judge synthesis and the three mapper reports, as relayed in the task;
- the concept note (`Artifact` read of `8xKaopYfdegfKD9au7qS2s`, the user's own). Its section 2 says SARS 2003 and mpox
  2022 are held out and never used for tuning, with no held-out value. It quotes the in-sample COVID-19 rank correlation
  of about 0.80;
- `docs/package-9-plan.md`: headings, lines 1–120, 300–382 and 772–1060, cut at 400 characters in 960–1060. §11, §12 and
  §14 name held-out procedures and files; there are no values;
- `docs/package-8-plan.md`: 1–60;
- `docs/package-6-truth-reads.md`: the first 20 and last 5 lines;
- `src/sim.js`: 440–455 (the header, 1–440, not read), 650–660, 750–758, 1840–1880, 2015–2090, 2176–2250, 2498–2576,
  2915–2921, 3530–3540, 4036–4110, 4210–4295, 4500–4575; a grep within 3915–3980 for announcement terms, and a grep for
  line numbers;
- `src/official.js`: 1–80, 195–335, 405–529;
- `src/app.js`:
  - 140–165, 328–362, 420–440, 524–600, 620–640, 650–730, 1174–1186, 1350–1364, 1804–1815, 2368–2400, 3240–3265,
    4058–4100, 4420–4470, 4555–4700, 4860–4962, 4926–4940, 5150–5200, 5280–5292, 5360–5442, 5610–5850, 5900–6010,
    6030–6050, 6185–6200 (the guide's section list, which names `g-real` "How realistic" only), 6516–6530 (`g-what`),
    6684–6770, 6820–6879;
  - greps for function names, `strainName(`, `cp-strain` and patient-zero text (below);
- `src/index.html`: 1–141 and 143–165, with line 142 deliberately skipped;
- `build.mjs`: 24–34, 55–66, 180–260 (lines 35–54 not printed);
- `test/build.test.mjs`: 44–80, 230–262, 488–539;
- `tools/smoke.mjs`: 25–32, 50–90, 747–750, 851–855, 1274–1278, 2150–2160, 3735–3750, 4210–4229;
- `tools/spec-check.mjs`: 214–233;
- `src/styles.css`: a line count, its `@media` lines, and a grep;
- `SPEC.md`: headings, 18–36, 60–75, 505–515, 1115–1147, 1174–1199, 1243–1312, 1443–1553, 1818–1903, 1904–1960,
  2206–2240, 2241–2298 (B.1 and B.2 cut at 260 characters), and the single lines 68, 509, 1117, 1194, 1198, 1245, 1469,
  1470, 1494, 1675, 1851, 1860, 1876, 1909;
- `README.md`: 1–63 (cut at 300 characters), 494–661 (cut at 260), awk-numbered 494–505, 525–533, 17–22 and 47–63, a
  grep of line 3, and a grep for "Choices still open" filtered to lines outside 64–493.

**What I ran:**
- read-only `git log` and `git status`; `wc`; `shasum` (sha1 and sha256); `cmp`; `sed`, `awk` and `grep` on named files,
  with no recursive grep;
- `ls` of the session's `p10/` scratch directory, and `p10/facilitator-first/probe.mjs` lines 1–60;
- an in-process parse of `tools/spec-cite-ledger.json` that printed only per-file counts and line numbers (for the README
  only the 7 lines outside 64–493 and a count of 36 inside);
- one scratch probe, `p10/planner/probe.mjs`, of about 3 s. It built ZDATA through `tools/zdata.mjs`, which reads the
  non-reference data files, and ran `src/sim.js` and `src/official.js` on two scenarios (Lurker from India, seed 3;
  Shambler from China, seed 7). Its results are in §1.3.

**What I did not run:** no `npm` script, no build, no smoke, no spec-check, no realism tool, no identity tool. I wrote no
repository file except this plan, and made no git write.

### 9.2 Held-out-adjacent reads (all read-only; for the exposure log)
- **`SPEC.md`:**
  - §0.2 (`:18-36`) names the two held-out reference files;
  - §4.2 (`:1194-1196`) names the six `heldout.*` row ids in the `ZREALISM` row list;
  - §5.8 items 7 and 8 (in `:1474-1525`) describe the guide's data and realism sections: the held-out references'
    sources and licences, and how the held-out table's sentences are computed;
  - §7.8 items 3 and 15 name held-out rows;
  - A32's held-out bullet says the six rows equal v7's;
  - B.1 item 1 quotes the in-sample `regions.holdout` calibration figures, and item 19 mentions WHO's mpox dating.

  No held-out value appears in any of these (spec-check item 15 guarantees none is in `SPEC.md`).
- **`README.md`.** Line 657, outside 64–493, printed cut at 260 characters: "Held-out rows. They run with responses off
  … re-measured on v8 (`tools/realism" (truncated, no value). Line 20 and lines 47–63 name realism and identity commands
  and file names.
- **`src/app.js`:**
  - a grep for patient-zero text printed one line each from the guide's Regions section (6368 and 6410: the default
    start region's wording), 6485 (the region-dots note) and 6513 (the fog reveal note). There are no realism values,
    and the realism section (`guideRealism`) was not read;
  - lines 6185–6200 print the section list, including "How realistic", by title only.
- **`build.mjs`.** Lines 35–54 (`ZREALISM_ROWS`, which names the held-out row ids) were deliberately not printed. Line 55
  is a comment on the pre-registered slope rows.
- **`tools/spec-check.mjs:214-233`.** Keyword lists including "holdout's definition"; no values.
- **`docs/package-9-plan.md` §11–§14.** These name held-out procedures, files and earlier exposures, with no values.
- **The concept note** mentions the held-out datasets by name.
- **Never opened or run:** `data/reference/**`, any `tools/realism-v*.json` or `heldout-ladder.json`, `SPEC-HISTORY.md`,
  README lines 64–493, the guide's realism section, `tools/realism.mjs`, `spec-check --extract/--show/--list`, any
  `dist/` file (not even its size: the 1,213,476 figure is `SPEC.md:1194`'s), and the smoke's screenshots.

### 9.3 The planning run's other agents (as they reported)
- **The judge** read the `SPEC.md`, README, `src/sim.js`, `src/official.js`, `src/app.js` and `src/index.html` lines
  listed in its §8. It wrote no file.
- **Mapper UI:**
  - read `build.mjs` in full, including the held-out row ids at lines 35–50 (names only);
  - an outline grep printed signatures from the guide's realism and regions code (about 6211–6490);
  - saw `src/index.html:142` and `src/app.js:6624`, which name the held-out datasets and sources;
  - read `SPEC.md:2233-2245`, running into B.1 item 1's calibration figures;
  - printed README 1–63 and 495–551.

  Its probe is `p10/mapper-ui/replay-probe.mjs`.
- **Mapper engine:**
  - read `src/sim.js`'s header (1–440), which states the held-out rule with no values;
  - listed `tools/` file names;
  - printed the `SPEC.md` lines it names.

  Its probes are `p10/mapper-engine/probe*.mjs`.
- **Mapper tests and spec:**
  - printed README 1–63 and 494–661 cut at 260 characters;
  - listed `dist/` sizes;
  - parsed the ledger for per-file counts;
  - ran `node tools/spec-check.mjs --item 4,6,8,11,12,13,16`, which read `SPEC-HISTORY.md`'s headings and the README in
    memory and printed only pass lines;
  - read the `SPEC.md` ranges, `docs/package-9-plan.md` ranges, smoke lines 845–978 and the package 9 acceptance logs'
    summary lines and check names.

  Its probes are `p10/mapper-tests-spec/`.
- **The three designers** left probes in `p10/facilitator-first/`, `p10/player-first/` and `p10/minimal-robust/`.
- Every agent opened no `data/reference` file, no realism JSON content, no `SPEC-HISTORY.md` text and no README lines
  64–493.

### 9.4 The critics and the finaliser (held-out-adjacent reads, as they reported; all read-only)

**Critic 1** (verdict: sound with amendments):
- `src/index.html` lines 113–143, printed while reading the setup drawer, each line cut at 250 characters. This includes
  line 142, the help popover's note on the realism check's data: the part shown named COVID-19 (JHU CSSE) and 2009 H1N1
  as test data and was cut before any held-out dataset name. No values.
- `ls tools/`: file names only, including `heldout-guard.mjs`, `heldout-ladder.json`, `heldout-refs.mjs` and
  `realism-v*.json`. No contents.
- `src/sim.js` header comment lines 3, 18, 157, 225, 407 and 410, printed by a grep for `VERSION` and `ownFigures`. They
  name packages and baselines; no held-out values.
- `README.md` lines 3, 20, 55, 62, 499, 501 and 531 (all outside 64–493), cut at 260–600 characters. Line 20 names the
  test suites, including the realism harness; names only.
- `SPEC.md:842` (the determinism note), and `SPEC.md` 66–70, 505–512 and 1115–1120; nothing held out.
- `src/app.js` 6050–6720 filtered to lines mentioning `run.`, `sim.`, `strainName` or `pzIdx`: it printed only line 6052
  (a comment on formula ranges) and 6453 (the Regions section's "Last stands" text). `guideRealism` was not viewed.
  `g-what` (6516–6530) was read.
- `tools/smoke.mjs` 2150–2250 (`leakScan`) and 1270–1292 (U4-7); no held-out content.
- This plan's §9.2 (names only).
- Never opened: `data/reference/**`, any realism JSON, `SPEC-HISTORY.md`, README lines 64–493, `tools/realism.mjs`,
  spec-check's extract, show or list, `dist/`. No npm, build or smoke run; no repository file written.

**Critic 2** (verdict: sound with amendments):
- `SPEC.md:1814-1815` (the exposure procedure: it names the held-out files and the log; no values).
- `SPEC.md`, a grep for "exposure": lines 11, 12, 15, 53, 869, 1239, 1653, 1654, 1798, 1808, 1809, 1814, 1816, 1889,
  1910, 2002, 2118 and 2132, each cut at 260 characters (held-out files, sources and procedures named; no values).
- `SPEC.md` 842; the single lines 68, 509, 1117, 1194, 1198, 1245, 1469, 1470, 1494, 1675, 1851, 1860, 1876 and 1909;
  §6 (1554–1568); the heading list.
- `docs/package-9-plan.md` 703–722 (held-out handling: procedure and file names, no values) and 822–930; grep hits at
  193, 712, 831, 906, 959 and 1018, cut at 300 characters; the heading outline. `docs/package-8-plan.md`: grep hits at
  223 and 240–241 (exposure notes).
- `git log --stat -- data/reference/`: file names and line counts only; neither held-out file was opened. The commit
  messages of 7617635, b646581 and 4bc7a7b, filtered to their exposure-count lines.
- `tools/heldout-refs.mjs` and `tools/heldout-guard.mjs`: a grep for "exposure", "--log" and "argv" (comments and
  function names; no data).
- `tools/spec-check.mjs` 166–268 (including `DECISION_RECORDS` with "held-out rule" and "holdout definition",
  `README_CHOICES` with "holdout's definition", and `FROZEN_CITATIONS` naming `tools/heldout-refs.mjs` lines), 356–370,
  424–535 and 576–592, and a structural grep of its header (lines 10–14 say held-out display strings are read in
  memory). No values.
- `tools/spec-cite-ledger.json`, parsed in memory: per-file counts and line numbers only; for `README.md`, only the 7
  lines outside 64–493 and a count of 36 inside.
- `README.md` lines 3, 20 (names the realism and identity tests), 55, 62, 499, 501, 531 and 661 (cut at 160
  characters); the headings outside 64–493; the line numbers of "Choices still open" (310 and 661; line 310 was not
  printed); the last 200 bytes of line 661.
- `test/build.test.mjs` 44–80 (asserts `ZREALISM`'s type; no values), 232–250 and 296–310; a grep hit at 126 (a comment
  on the holdout sentinel; no value).
- `build.mjs` 24–34 (line 34 is a comment on the realism scores) and a grep for sha256 and stale (lines 13, 22, 105,
  107, 113, 128–132, 183, 299 and 302; scores reported as fresh or stale only).
- `tools/smoke.mjs` 25–32, 66–74, 848–856, 1270–1292, 2150–2160, 3736–3750 and 4205–4229, plus greps; none in the
  guide's realism checks.
- `src/app.js` 524–600, 1800–1816, 5360–5445, 5580–5700, 5807–5852 and 6516–6530 (`g-what` only); a grep over 6516–6700
  for reads of the live run; single comment lines 438, 1364, 3884, 4395, 4480, 4710, 4864, 5078, 5237, 5245 and 6050;
  greps for strain and patient zero. The guide's realism section was not viewed.
- `src/sim.js` 2015–2095, 2176–2225, 2385–2400 and 4036–4095, and a grep for `maxDays`; `src/official.js` 195–250,
  318–340 and 445–470, and a grep for `maxDays`. The sha256 of `src/sim.js`, `tools/baseline-v8/sim.js` and
  `src/official.js`, and a `cmp`: identical, `8e56f9cd…` and `20917397…`.
- Never opened or run: `data/reference/**`, any `tools/realism-v*.json`, `heldout-ladder.json`, `SPEC-HISTORY.md`,
  README lines 64–493, the guide's realism section, any `dist/` file, `tools/realism.mjs`, spec-check with any flag. No
  repository file written; no git write.

**The finaliser** (this edit):
- `git log --shortstat -8 -- data/reference/`: commit subjects and per-commit counts only ("2 files changed, 20–24
  insertions"); no file name, no content.
- `docs/package-9-plan.md` 710–716 (the held-out measurement command and "the existing writer logs the exposure in both
  references"; no values), 829–833 cut at 260 characters (the builders table, line 831 naming "the exposure entry"), and
  a grep for "exposure" cut at 300 characters (lines 193, 712, 831, 906, 959, 1018).
- `tools/heldout-refs.mjs`: a grep for "--log" and "exposure", cut at 200 characters (lines 17, 38, 102, 126, 128, 182,
  216, 220, 382–386, 391–392: comments and function names; no data). `tools/heldout-guard.mjs`: a grep for "argv",
  "--log" and "function log" (no hits).
- `SPEC.md` single lines 842, 1910 (cut at 400 characters; it names "a held-out reference's `exposures`"), 2266 and
  1554–1568.
- `tools/spec-check.mjs` 511–518 (item 12's README count).
- Code lines with no held-out content: `src/app.js` 540–560, 1857, 323, 3145–3170, 3700–3730, 4065, 4452–4462,
  4572–4580, 4645–4650, 4785, 4900–4935, 5283–5288, 5614–5626, 5807–5846 and a grep for run-control function names;
  `src/sim.js` 2060, 2081, 2083–2090, 2186–2220 and a grep for `prototype` members; `src/official.js` a grep for
  `clone`, `reveal`, `lastDay` and `sample`; `src/index.html` 9, 30–62 (cut at 140 characters) and a grep for region ids
  (lines 7, 24, 25, 26, 60, 68, 96, 97, 102, 113, 114, 145, 147; line 142 not printed); `src/styles.css` 1876–1886;
  `tools/smoke.mjs` 2218–2224; `.gitignore`.
- Never opened or run: `data/reference/**`, any realism JSON, `heldout-ladder.json`, `SPEC-HISTORY.md`, README (no line
  read at all), the guide's realism section, any `dist/` file, `tools/realism.mjs`, spec-check. No npm, build or smoke
  run; no repository file written except this plan; no git write.

---

## 10. Review

Two critics reviewed the planner's proposal on 2026-10-15. Both returned **sound with amendments**. The finaliser applied
every MUST (none was shown wrong; each was checked at its cited lines on `1a31243`) and every SHOULD, two of them in part.
No decision's recommendation changed, except that D10's cover-up fallback, D13's panel, D16's Copy and D17's baseline
were rewritten inside the same recommendation; D2′ and D24 were added as decisions for Claude to answer under the
delegation. `src/sim.js` and `src/official.js` stay byte-identical: no amendment needed an engine hook.

### 10.1 MUSTs (16, all applied)

| Id | The finding (short) | Where it is applied |
|---|---|---|
| C1-M1 | The headline's fallback "Patient zero confirmed" (`src/app.js:3150`, `:3156-3166`; `src/index.html:9`) leaks the origin | D23 (a new surface and its fix), D12, §3.14, U10-7 |
| C1-M2 | The projector-safe panel leaked truth: due injects by kind and target, and "Not available now" (`_denying`, `src/sim.js:2085-2087`; `:2190`) | D10 (cover-up's three branches, import always issues), D13 (opaque labels; kind, target and text only in the stamped run sheet), §3.4, §3.7, G-leak, U10-4, U10-7 |
| C1-M3 | Copy's fallback (`copyCode`, `src/app.js:4903-4911`) put the record, with unplayed injects and truth flags, on screen | D16, §3.4 (the masked paste box; the halt cover), §3.10 ("Who sees the record"), §3.12, §3.14, the `recordtext` mode, U10-7, U10-9 |
| C1-M4 | The guard list missed engine-writing paths: `toggleOverride` (`:4457`, `:3704-3705`), `onResponseChange` (`:4574`), `intervene` (`:4647`), `runOdds`, `replay`, `newSeed`, `leaveDemo`, the `#cp-start`/`#cp-strain` handlers (`:3706-3729`), `openSetup` (`:4928`) | D12, §3.2, §3.14, U10-6's engine-write audit (every `setOverride`, `setParams`, `seedOutbreak` and `step` call must match the record or a played day) |
| C1-M5 | The DOM-free brief and AAR must reproduce the page's fog visibility exactly (`src/app.js:656-724`) | `ZExercise.visibleEvents` (§3.2), §3.5, §3.15, P10-6, U10-7's parity part |
| C1-M6 | Counterfactual replays (baseline, leave-one-out) would stop at their first turn | §3.10 (counterfactual mode: no out, sum, end or summary checks; turn days kept; gates and figures re-evaluated; `changed`), D17, §3.12, P10-8 |
| C1-M7 | Acts applied in `decide` were saved only debounced, so a reload could lose an act the room had seen | D15, §3.3, §3.5, U10-10 |
| C1-M8 | Compare and cross-device Resume assumed bit-equality across browsers (`SPEC.md:842`) | D24 (new), §3.4 (halt cover), §3.10 (`meta.browser`, `session.summary`), §3.13, §3.19, B.1, README, U10-8, U10-10 |
| C1-M9 | Writer and reader disagreed on whitespace (`trim()` also strips U+00A0 and others) | D14, §3.10 (one definition: never break beside `/\s/`; strip only `[ \t\r]`; U+2028/2029 refused), P10-3 |
| C2-M1 | The exposure log: every plan and package commit since package 6 appended to both held-out references' `exposures` (verified: `git log --shortstat -- data/reference/` shows 2 files changed in 4bc7a7b, 0216525, 8f5dc60, 4f42850, b646581, 7617635, …; `SPEC.md:1910` allows it) | §0 "Not asked" (owners and the writer that prints nothing), §1.1, G-engine, §6 ("Nobody edits" and steps 0 and 7), §7.1 items 1 and 9, §9.4 |
| C2-M2 | Acceptance item 1 could not pass: `dist/index.html` is tracked (`.gitignore`) and the plan itself is committed | §1.1, §7.1 item 1 |
| C2-M3 | P10-7's Proxy test was ill-posed (engine methods work through `this`), and the member lists disagreed | D4, §3.2 (one enumerated engine contract, `_annAt` added read-only), P10-7 (wrappers run with the unwrapped target; read-only array proxies; every entry point), §5.1's §3.7 and §3.9 rows |
| C2-M4 | P10-9's guide clause could not pass (the guide renders the constant), and README assertions could print lines 64–493 | §2 "Checks", P10-9 (substring counts, fixed messages), U10-1 (the rendered `.g-use` paragraph) |
| C2-M5 | The last played week was unverified | D14, §3.5, §3.10 (`session.end.sum`), P10-4, P10-8, U10-8 |
| C2-M6 | Cross-browser comparison was undecided | D24 (merged with C1-M8; option (a) is C1's summaries, option (b) is C2's minimum) |
| C2-M7 | Nothing tested G-off after an exercise was played and left; `FOG_NEVER` is a const Set | U10-12's "after an exercise" part, §1.4, §3.14 and §3.15 (a guarded test, never a mutation) |

### 10.2 SHOULDs (28: 26 applied in full, 2 in part)

| Id | Applied where |
|---|---|
| C1-S1 Reopen ordering | D5 (Reopen only while no act has followed the commit; withdrawn decisions in `session.withdrawn`; fresh sequence numbers), §3.3, §3.9, §3.10, U10-3, B.2 |
| C1-S2 Divergence during the session | **In part.** The running check at each boundary (§3.5, §3.19, the AAR header). "Continue from a divergent replay" is not cheap or clearly right (the room would see figures that differ from what it saw), so it goes to B.2 (§8.1); Resume refuses with the browser note instead |
| C1-S3 Adopting a replayed run | §3.2 (`startRun`'s guarded adoption option; `replay`'s `onStep` rebuilds `noteArrivals` and `noteSea`), §3.10 |
| C1-S4 Scope of the AAR identity | §3.12 ("What byte-identical covers"; the plan hash and a turns hash replace `CHECK` in the header), P10-8, U10-8 |
| C1-S5 The halt path | D12, §3.4, §3.14 (`fogFail` neither refreshes nor announces under `ex.lock`; the cover is opaque and the page inert) |
| C1-S6 The adapter contract | D4, §3.2 (`_annAt` read-only in `truth`; `adapter.pub`'s allowed reads), P10-6, P10-7 |
| C1-S7 Import-seeded origins after the reveal | D23, §3.7, §3.12, §3.14, U10-4 |
| C1-S8 Cover-up fallback | D10, §3.7 (denying: admission; already announced: the public refusal; otherwise the neutral line) |
| C1-S9 Practice on one screen | §3.3 and §3.4 ("Start this plan"; "Edit this plan"), D13, §3.4 (the live inject's truth flag folded, default unknown; "blank the projector" on the run sheet and card 4) |
| C1-S10 Keys while `#ex-sheet` is open | D12, §3.4, §3.14, §3.17, U10-6 |
| C1-S11 Tab order | §3.4 (the "Go to the desk" link; `#ex-play`), §3.17 (the DOM's real order), U10-11 |
| C1-S12 Accessibility details | §3.17 (armed until blur or Esc; countdown thresholds), §3.4 and §3.14 (visible blocked-key messages; `#btn-setup` without `aria-expanded`), U10-6, U10-11 |
| C1-S13 Projector layout | §3.4 and §3.16 (scroll the desk in at a boundary, the map on Play), U10-11 |
| C1-S14 Neutral debrief prompts | D17, §3.12 (IHR (2005) article 43), P10-8 (no presuming phrases) |
| C1-S15 Real countries | D17, briefing card 4, the AAR footer, the README section |
| C1-S16 The start lead | D6 (lead 7–28, default 14), §3.4, §3.10 (`start.lead`), §3.11, U10-1 |
| C1-S17 Edges and wording | §3.4 step 2 (inhabited countries only); Play capped at the plan (D5, §3.4, §3.5); "End now" only at a boundary (D5, §3.3); the continuation keeps the last orders (D17, §3.12); Leave warns to copy first (§3.3); U10-13's exemptions (§3.18); U10-7 skips hidden elements (`tools/smoke.mjs:2221`). **Adapted:** `worldId` hashes the world's population and transport arrays as well, rather than the build's ZDATA hash, because the Node tests build the world without the page |
| C2-S1 Stop rules under the delegation | §7.2 (ledger and spec-check resolution; P10-5's fallback to D4 (b); the descoping order) |
| C2-S2 G-off wording and scoped CSS | §1.2 G-off (the three intended additions), U10-B |
| C2-S3 Spec-pass gaps | §5.1 (SPEC §6's default state; B.2's heading; README's "Choices still open" unchanged), §5.2 |
| C2-S4 "Entertainment" | D2′ (new), §2's table |
| C2-S5 Counterfactual replay and identity scope | merged with C1-M6 and C1-S4 |
| C2-S6 P10-4's oracle | P10-4 (direct engine calls; `applied: true` for every engine kind; the neutral, already-announced and empty-country branches) |
| C2-S7 Scenarios with levers off; the seed region | D6, §3.2 (`adapter.start` equals `seedOpts`), §3.11, P10-4, U10-1 |
| C2-S8 Reopen after a later inject | **In part.** Its definition (rebuild to b, re-apply the turn's non-decision acts in order, decisions back to staged) is used for the allowed case; the case it addressed (injects after the commit) is forbidden by C1-S1's stricter rule, which also stops the room revising decisions after seeing an inject (D5) |
| C2-S9 No test artifact; temporary directories | §6 (R-F), U10-9 |
| C2-S10 Engine check at every gate; skips; timing | §6 (G1–G5), §7.1 item 2, §4.5 (3 paired runs, median) |
| C2-S11 Realism-section ledger entries; keys behind the sheet | §5.3, U10-6 |

### 10.3 What the critics' amendments do not change

- The engine, the observer, the data (except the exposure entries) and every pre-package check.
- The test and check counts: P10-1 to P10-10, U10-1 to U10-13 and U10-B. The new checks are parts of existing ids
  (U10-6's engine-write audit, U10-7's parity part, U10-12's "after an exercise" part), so the smoke still counts 299 or
  300 checks.
- The page bound (1,360,000 bytes). The amendments add an estimated 10–20 KB, so the estimate's upper end may reach it;
  §7.1 item 3 and §7.2's size stop say what then happens.
- D22: no merge, no tag and no republish before the user's end review.
