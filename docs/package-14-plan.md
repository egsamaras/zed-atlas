# Package 14: UX. The plan

Status: **answered 24 October 2026; reviewed; Q1 to Q4 answered; to be committed.** Written by Claude (the planning run's writer) from the
planning run's mappers, designers and judges; revised after a first review round (a completeness critic and a held-out
critic); answered by the user (§0.1); then revised again after §8's final round (an independent reviewer and two
skeptics); its four open questions answered by the user (§0.1). **Nothing in the repository was changed.** The
orchestrator commits this plan as `docs/package-14-plan.md`, with the planning exposure entry (entry 58, §7),
on a new branch `package-14` made from `main` at `b299815`. No code changes before that commit.

**What package 14 is.** The UX package that the review of v14 proposed (`~/Documents/zed-atlas-ux-review.md`, 24 October
2026). Six AI reviewers drove the released page in headless Chrome, and a checker per area re-ran every finding. Of 93
findings, 92 were confirmed in full or in part (after checking: 18 major, 52 minor, 22 polish) and 1 was not reproduced
(RS-1). Package 14 does what the user asked in items 1 and 3, and fixes the review's findings.

**The user's answers (24 October 2026), quoted exactly:** "Let's start with each of your comments 1 to 6. For 1, we are
ok, however, we might need to make it clear that we have 5 potential simulations. I am open to ideas on how to do this.
For 2, no changes. For 3, these settings are difficult to change as you need to scroll down. We need to be able to change
these settings before we start the simulation starts. For 4 and 5, no changes. For 6, let's build v14."

What the numbers referred to (Claude's earlier comments):
1. In disease mode people recover; the user had earlier said "I see two scenarios: zombie and disease".
2. Zombie mode and disease mode are separate models on the same world.
3. The World response settings (Surveillance; Military response, called Public-health capacity in disease mode; Travel
   policy; Internal cordons; Stay-at-home orders in disease mode; and per country Ground flights and Seal borders) can be
   changed only during a run.
4. What a tabletop exercise is.
5. How fog of war works.
6. The UX review, which proposed "package 14 (UX)", planned first.

**It ships as v15.** v14 is already released (SPEC A38, 23 October 2026). "Build v14" is read as "build package 14";
the page it produces is tagged v15.

**What stays unchanged** (each is an acceptance item, §6):
- `src/sim.js` is byte-identical to `tools/baseline-v9/sim.js` (sha256 `5bc81557…`), and `src/official.js` keeps
  `20917397…`. Zombie and disease results stay bit-identical.
- The two models (item 2), the exercise concept (item 4) and the fog-of-war rules (item 5).
- The scenario-code formats (Z1 to Z3, P1, P2), the exercise plan and record formats, and the page title.
- The page still opens on the zombie demo (Sprinter from Brazil), which still plays on its own.
- No realism or held-out measurement is run, and no number in this package is chosen by looking at such results.

Contents: 0 decisions · 1 scope and guarantees · 2 design · 3 spec, README, changelog and ledger · 4 tests · 5 builders
and order · 6 acceptance and stop rules · 7 record · 8 review.

**Words used here**
- **New outbreak:** the drawer that opens from the masthead button of that name (`#setup`).
- **Rail:** the right-hand column (country panel, World response, dispatches).
- **Ghost line:** the dashed line on the timeline that shows the future without a change.
- **Ready:** the new state of a run paused at day 0 before its first step (D2).
- **Held-out preset texts (K4):** the SARS-like and mpox-like preset descriptions, caveat and sources, and the
  close-contact sentences. They are hidden in every capture and never repeated on a new surface. The four preset
  **labels** (COVID-19-like (2020), 2009 H1N1-like, SARS-like, Mpox-like (2022)) are ordinary text.
- **Protected ranges:** the guide's realism text in `src/app.js` (`node tools/protected.mjs --ranges` at `b299815`:
  7347–7496, 7767 and 7894–7901). Nobody reads or edits them.
- **The filter:** `node tools/protected.mjs --filter <file>`, through which every maintained source file is read (§1.5).
- **The printer:** the strict withholding printer through which `SPEC.md`, `README.md`, the plans and `docs/**` are read
  (§1.5). It is built at G0 by I on `tools/protected.mjs`'s own K4 and held-out-name tests and reviewed by R-H. It lives
  at one fixed path, `scratchpad/p14/printer/`, never in the repository; it is read-only for every other agent, and
  every brief names it as the one exception to §1.5 rule 17.
- **Changed check:** a test from before package 14 whose expected value changes because a listed fix changes the very
  thing it pins. It keeps its name and is listed in §4.3 and in A39 (package 12's rule).
- **Step-only changed check:** a test whose assertions and expected values stay the same, but which needs one added
  step (opening a fold, or a second press where a listed fix adds one) because a listed fix changes how the element is
  reached. It is listed like a changed check. It loosens nothing.
- **Expected failure:** a named check that fails between gates for a reason this plan states (§5.2), reported by name only
  and cleared by a named gate.
- Line numbers are at `b299815`. Builders find code by its name or text, never by a number in this plan.

---

## 0. Decisions needed from the user

This section is kept as the user saw it when answering. The answers, the corrections made since and the questions still
open are in §0.1; where they differ from the text below, §0.1 and §1 to §8 apply.

### What we understood (please confirm or correct)

1. **The five simulations** are the fictional zombie outbreak and the four illustrative diseases: COVID-19-like (2020),
   2009 H1N1-like, SARS-like and Mpox-like (2022). The zombie strains (Shambler, Sprinter, Lurker, Revenant) and the two
   Custom cards are settings, not simulations.
2. **Item 3** means: every World response setting, and per-country Ground flights and Seal borders, can be set before
   the run starts, without scrolling, on a desktop, the projector, a tablet and a phone. This includes the demo's quick
   start ("Click any country to start your own", then "Start a Sprinter outbreak here"): under D2 (a) it also opens your
   run paused at day 0, which costs one more press (Play). If you would rather it kept playing at once, say so under D2;
   that one start would then have no moment to set the response. You did not ask for a schedule of changes over time,
   so none is planned.
3. **Items 2, 4 and 5** mean: no change to the zombie and disease models, the exercise concept or the fog-of-war rules.
   Presentation fixes from the review in those areas are in package 14. The few that come close to a rule are flagged
   where they appear. None changes a model.
   - ZM-1: how the page reports a change's effect (D3).
   - "Was it luck?" (§2.2.1 step 8): it will replay the run's own changes and orders on their days, as its words already
     claim. Today it replays only the latest levels. This changes what that check computes, not the model.
   - "Was it luck?" outcomes (§2.2.5): disease mode uses the end card's three outcomes (DM-2). For the same reason zombie
     mode stops counting "The dead are gone" as Contained. That goes slightly beyond DM-2.
   - ER-12 (§2.2.4): the exercise report's existing "without this order" results are shown where they belong, with a
     line saying one replay can be moved by luck. Nothing new is computed.
   - FW-1 (§2.2.2): frozen figures are marked from the public statuses only, never from the truth.
   - FW-4 (D12), FW-5 (wording only), FW-11 (D11), ER-1 (D13), ER-3 (D14) and ER-11 (D20).
4. **Item 6** means: build package 14, released as v15.

### Decisions to answer now (D1 to D4)

These four change what gets built.

#### D1. Five sims: How should the page make clear that there are five simulations?

- **(a) Chooser of five.** New outbreak opens on one list headed "Simulation: choose 1 of 5": the zombie outbreak with
  its strains, then the four illustrative diseases under the "not a forecast" stamp, each one click. The demo banner says
  "1 of 5 simulations" with a "Choose a simulation" button, a short line names the simulation during your own runs, the
  guide names all five, and the masthead line (shown from 1,000 px) becomes "Five simulations across 202 countries: a
  fictional zombie virus and four illustrative diseases." On phones the list is the same, with the four diseases in a
  2×2 grid and their descriptions folded.

  ```
  +- New outbreak ------------------------------ [x] -+
  | Patient zero [Brazil     v] [Random]  [March   v] |
  | SIMULATION: CHOOSE 1 OF 5                         |
  | (o) Zombie outbreak                     fictional |
  |     [Shambler] [Sprinter*] [Lurker] [Revenant]    |
  | ( ) Disease outbreak (illustrative)               |
  |     ILLUSTRATIVE SCENARIO: NOT A FORECAST         |
  |     ( ) COVID-19-like (2020)  ( ) 2009 H1N1-like  |
  |     ( ) SARS-like             ( ) Mpox-like (2022)|
  | (World response at the start comes next: D2)      |
  | Any of the five can run as a tabletop exercise >  |
  |===========[       START OUTBREAK       ]==========|
  +---------------------------------------------------+
  Banner: "Demo of the fictional zombie outbreak, 1 of
  5 simulations ... [Choose a simulation]"
  Your run: "Simulation 1 of 5: Zombie outbreak"
  ```

- **(b) Five tiles on screen.** A strip of five tiles sits on the main screen between the demo notice and the tiles, and
  one click sets that simulation up. It is the most visible, but it pushes the map down on phones and gives the four
  diseases the same weight as a game.

  ```
  ZED ATLAS                 How it works  New outbreak
  Demo of the fictional zombie outbreak.          [x]
  FIVE SIMULATIONS  [Zombie outbreak: fictional]
  ILLUSTRATIVE SCENARIO: NOT A FORECAST
  [COVID-19-like (2020)]  [2009 H1N1-like]
  [SARS-like]             [Mpox-like (2022)]
  Plan a tabletop exercise >
  +----------------------------+-----------------+
  |                            | Tiles           |
  |        map (demo)          | World response  |
  |                            | Dispatches      |
  +----------------------------+-----------------+
  In your own run the strip folds to one line:
  "Simulation 2 of 5: COVID-19-like (2020) [All five]"
  ```

- **(c) Name the five only.** The banner, the Outbreak cards, a count line and the guide name the five, but the choice
  stays two-way (zombie or disease) and the four diseases are still picked further down. It is the cheapest change, but
  the five are named rather than offered.

  ```
  +- New outbreak ------------------------------ [x] -+
  | Patient zero [Brazil      v] [Random by air]      |
  | OUTBREAK                                          |
  | (o) Zombie outbreak     ( ) Disease outbreak      |
  |     Fictional virus,        (illustrative):       |
  |     4 strains or your own   COVID-19-like (2020)  |
  |                             2009 H1N1-like        |
  |                             SARS-like             |
  |                             Mpox-like (2022)      |
  | Five simulations in all. Any of them can run as a |
  | [tabletop exercise].                              |
  | (strain or disease cards and the rest follow)     |
  |===========[       START OUTBREAK       ]==========|
  +---------------------------------------------------+
  Banner: "... one of five simulations. [See all five]"
  ```

**Recommendation: (a).** It offers the five as real, one-click choices in the place where a run is set up, keeps strains
and Custom as settings, keeps the "not a forecast" stamp beside the diseases, and changes no pinned markup in New
outbreak. The banner, the run label and the masthead line carry the message to the first screen at every width, phones
included. The masthead change makes two pinned checks changed checks (U-3 and the package-10 terms fixture, §4.3); with
(b) or (c) it is made too.

#### D2. Start setup: How should the World response be set before a run starts, without scrolling?

- **(a) Set it, start ready.** New outbreak gets a "World response at the start" section on its first screen (4 levers,
  5 in disease mode), showing where the levels came from, with Reset. On phones it is one column with the levers
  straight after the chooser; by the arithmetic in §2.1 B it fits at 375×760 with about 24 px to spare, and G0 checks
  this with measured heights. Every start of your own run, the demo's quick "Start … here" included, then opens paused
  at day 0 ("Ready: press Play"), where you can still adjust levers and give country orders, and Replay keeps all of it.

  ```
  +- New outbreak (your run paused, day 47) ---- [x] -+
  | WHERE AND WHEN        | WORLD RESPONSE AT START   |
  | [Brazil  v] [March v] | Carried over from the     |
  | SIMULATION: 1 OF 5    | start of your last run.   |
  | (o) Zombie outbreak   |                  [Reset]  |
  |   [Sprinter*] ...     | Surveillance  --o--    x1 |
  | ( ) Disease outbreak  | Military *    ---o-  x1.5 |
  |   ( ) COVID-19-like   | Travel *   ----o Fortress |
  |   ( ) ... 3 more      | Cordons       o----   Off |
  |                       | [ ] Fog of war            |
  | Seed and code, then > Adjust strain settings      |
  | Opens ready at day 0. Replaces your run (day 47). |
  |===========[       START OUTBREAK       ]==========|
  +---------------------------------------------------+
  Phones: one column, levers straight after the list.
  Then "Ready - day 0 - press Play"; Replay keeps all.
  ```

- **(b) Set it, start playing.** The same section in New outbreak, but Start plays at once, as today. Day-0 changes and
  country orders are possible only by pausing straight away.

  ```
  +- New outbreak (your run, day 47) ----------- [x] -+
  | (the same two columns as option (a): where and    |
  |  when, the five simulations, and World response   |
  |  at the start with its source line and Reset)     |
  | Starts playing at once. Replaces your run.        |
  |===========[       START OUTBREAK       ]==========|
  +---------------------------------------------------+
  Then: the run plays at the stored speed, as today.
  Press Space at day 0 to give country orders or to
  change a starting level; Replay keeps such changes.
  ```

- **(c) Ready state on page.** New outbreak's button becomes "Next: set the response", and the run waits at day 0 with
  the World response panel at the top of the right column as the set-up panel. There is one set of sliders, but it does
  not fit the 1280×720 projector without scrolling, and it changes Replay and New seed too.

  ```
  ZED ATLAS  DAY 0 - READY          How it works  New
  Ready: a Sprinter outbreak in Sao Paulo, Brazil
  +--------------------------+----------------------+
  |                          | READY - DAY 0        |
  |       map at day 0       | WORLD RESPONSE       |
  |       (+) Sao Paulo      | Surveillance --o- x1 |
  |                          | Military  ---o- x1.2*|
  |  click a country to move | Travel  -o-- Measured|
  |  the outbreak, or to     | Cordons  o---     Off|
  |  give it orders now      | * kept from last run |
  |                          | [  START OUTBREAK  ] |
  |                          | Back to your run     |
  +--------------------------+----------------------+
  New outbreak's Start becomes "Next: set the response".
  ```

- **(d) Collapsed response row.** A closed row under the Outbreak choice lists every starting level, and one click opens
  drop-down lists. It is the lowest-risk change, but it adds a hidden layer, and Start still plays at once.

  ```
  +- New outbreak ------------------------------ [x] -+
  | Patient zero [Brazil      v] [Random by air]      |
  | OUTBREAK (o) Zombie   ( ) Disease (illustrative)  |
  | v WORLD RESPONSE AT THE START   Same as the run   |
  |   on screen                           [Reset]     |
  |   Surveillance [x1       v]  Military [x1.5   v]  |
  |   Travel [Aggressive     v]  Cordons  [Off    v]  |
  |   Applies from day 0.                             |
  | (strain or disease cards and the rest follow)     |
  |===========[       START OUTBREAK       ]==========|
  +---------------------------------------------------+
  Start plays at once, as today. The row is closed by
  default; its header lists every starting level.
  ```

**Recommendation: (a).** It is the only option that meets item 3 at every size, including the projector, and it gives
a facilitator a clear moment before the clock runs. It also lets per-country orders (Ground flights, Seal borders) be
given before the run, which comment 3 listed among these settings, and it matches how code links already open.

**Part of D2: the demo's quick start.** With (a), the demo's "Start a Sprinter outbreak here" also opens Ready, so no
start of your own run skips the moment to set the response. Its cost is one more press (Play) for a casual visitor.
**Recommended.** The alternative keeps it playing at once, as today; that is the one start where nothing can be set
first, and §0 point 2 would record it as an exception. With (b), (c) or (d) it plays at once.

**Phones under (a).** If G0's measured heights do not leave room (§2.1 B), the drawer's levers become drop-down lists
of the same levels (D20). The four diseases always stay visible as four options (Q1, §0.1). If that is still not enough,
the build stops and you are asked (§6.2).

#### D3. ZM-1 result: How should the page report what a mid-run change did (ZM-1)?

- **(a) Paired futures, automatic.** After each change, the page also runs 5 pairs of futures from that day, each pair
  with and without the change on the same luck, and says "clear" only when all 5 agree; otherwise it gives the range and
  says luck alone moves it at least this much. The result arrives 0.5 to 3 seconds after the change on a normal desktop.
  In a browser whose JavaScript engine runs without its fast compiler (for example Edge's enhanced security mode on
  locked-down machines, docs/offline.md) it would take about 10 to 60 seconds, so there the page does not start the
  batch: it uses (b)'s wording with a "Check against luck" button, as in (c). Any batch still running after a fixed
  time cap (8 s) is stopped and the sentence says "not checked against luck".
- **(b) Wording only.** The sentence says it is one future, compares both futures on the same day and adds a fixed
  caveat about luck. It needs no extra computing, but it never tells the room whether the change mattered.
- **(c) Check on demand.** The sentence uses (b)'s wording, and a "Check against luck" button in "Was it luck?" runs 10
  pairs when asked. It costs nothing by default, but a room may never press it.

**Recommendation: (a).** Measured in node: an order in an untouched country (Iceland) moves today's figure by −5 to +6
points with a median of 0, while nationwide cordons, reported today as −11 points, are +22 points at a common day. In
zombie mode, five pairs with a strict 5-of-5 rule flagged the real levers in 35 of 36 test groups and never flagged an
order with no real effect, such as Iceland's (0 of 60 groups); wording alone cannot tell these apart. Every option also fixes
the same-day comparison and the rounding (ZM-8). The rule (5 pairs, all moving the same way by at least 1 point) was
set from these zombie experiments alone, never from realism or held-out results (A39 records this).

#### D4. Scope: How much of the review should package 14 fix?

- **(a) All findings, staged.** All the findings that survived checking except DM-11 (D18), 91 in all, built in stages:
  items 1 and 3 first, then the results that could mislead, then exercise mode, then the minor and polish items. If size
  or time runs short, polish items are dropped first in the order named in §5.3, and you are asked.
- **(b) Majors first.** Items 1 and 3, the 18 major findings and the smaller ones that share their screens (57 findings,
  §2.1 to §2.5) are in package 14; the other 34 go to a package 15. It is smaller and faster, but a second UX package
  follows.
- **(c) Items 1 and 3 only.** Only the five-simulation choice, the World response before the start and ZM-1. It is the
  quickest, but the projector-safety and exercise-workflow problems stay.

**Recommendation: (a).** The majors and minors cluster on the same screens, so most minors are cheap once a screen is
open; doing them later means re-opening the same code and tests. The stages, the gates and the drop order keep the risk
in hand.

### Proposed defaults (D5 to D20)

Each has a recommended answer that the plan follows unless you say otherwise.

**D5. Built page: May agents open the built page during the build and acceptance?**
- (a) **Yes, logged.** Builders, reviewers and the final UX re-check open the built offline file in headless Chrome
  under the rules of §1.5 (no guide realism section, no SARS-like or mpox-like world, held-out texts hidden before any
  screenshot or layout read), and each stage is logged as an exposure entry.
- (b) **Final re-check only.** Builders use only the smoke and probes that print numbers or pass and fail, and only the
  final UX re-check opens the page and looks at it. There are fewer exposures, but UX problems are found late.
- (c) **No.** No agent looks at the page; the smoke and the probes still open it, as they always do. UX fixes are checked
  by the smoke alone, so the review's findings could not be re-run as a person would see them.
- Whatever the answer, every smoke, probe and scratch build that opens or makes the built page is logged as a tool read
  (SPEC §7.5). Under (b) or (c) the fit of §2.1 is measured by smoke probes that print numbers only.
- **Recommendation: (a).** A UX fix cannot be judged without looking at the page at the review's sizes. The page carries
  the guide's realism scores, which is why it counts as a held-out file; the UX review already opened it under these
  rules (exposure entry 57), and the same rules and logging apply here.

**D6. Carry-over: What World response should a new outbreak start from?**
- (a) **Last run's starting settings.** The levels the last run started with (day-0 changes included), always shown with
  where they came from and a Reset button. Changes made later in a run are not carried, but a link offers them.
- (b) **Live levels, shown.** As today, the levels on screen when you open New outbreak, now shown with their source and
  Reset.
- (c) **Always the defaults.** Every new outbreak starts at the defaults unless you change them.
- **Recommendation: (a).** New outbreak describes the next run's start, so it should not drift with mid-run moves. The
  source line and Reset remove today's silent carry-over, and the link keeps the live levels one click away.

**D7. Day-0 orders: Can per-country orders (Ground flights, Seal borders) be given before the run starts?**
- (a) **Kept by Replay, not codes.** Orders given at day 0 in the Ready state are kept by Replay and New seed in this
  page, and the page says that scenario codes and links do not carry them.
- (b) **In-run orders only.** Orders stay something you give during a run, and Replay drops them, as today.
- (c) **Code extension.** An app-side suffix on scenario codes carries the orders. Older pages and exercise records
  would refuse such codes.
- **Recommendation: (a).** Comment 3 listed these orders among the settings you could change only during a run. The
  frozen engine fixes the code formats, so (a) allows the orders before the start without changing any format, and says
  plainly where they are not kept.

**D8. ZM-1 luck: Where do the paired futures get fresh luck from? (Only if D3 is (a) or (c).)**
- (a) **From the order day.** Each pair starts from a copy of the run as it was just before the change, given fresh luck
  by rewriting the copy's six random streams; the live run is never touched. It answers "from where we are now", and
  SPEC records that the page writes these engine members on copies (A39). Each government's reporting noise and
  reporting days (`_knSeed`, `_knOff`, set from the seed) are not rewritten, so all pairs share them and the spread is
  slightly understated; that is why the sentence says "at least this much". The 5-of-5 rule was tested this way.
- (b) **From day 0, public calls.** Each pair re-runs the scenario from day 0 with a new seed, replaying earlier orders
  on their days, using only the engine's public calls. It answers "in this scenario" rather than "from here", and some
  futures may have ended before the order day.
- **Recommendation: (a).** It compares futures that start from the world on screen, which is what the sentence
  describes; it costs less, and no pair is void. The engine file stays byte-identical, and the streams are already listed
  in SPEC §3.7 as members that tests and tools write.

**D9. Start here: What should "Start a … outbreak here" do in your own run (ZM-3)?**
- (a) **Opens New outbreak.** It opens New outbreak with that country as patient zero and your run paused. Nothing is
  replaced until you press Start, and the footer says what Start will replace. In the demo it still starts your run with
  one press, in Ready under D2 (a).
- (b) **Press twice.** A first press arms it ("Press again to end this run (day 32) and start in Kenya"), and a second
  press replaces the run.
- (c) **Undo afterwards.** It replaces the run at once and offers "Back to your run" for a while.
- **Recommendation: (a).** It fits the new set-up flow, since the starting World response is chosen in the same place,
  it loses nothing by accident and it needs no undo machinery. The button keeps its label, so its pinned tests hold.

**D10. Rail layout: How should the World response stay in view while a country is open (ZM-4)?**
- (a) **Folded response bar.** The World response moves above the country panel and folds to one line ("World
  response: ×1 · ×1.5 · Fortress · Off [Adjust]") while a country is open. The country's Ground flights and Seal borders
  move up under its figures. The rail then reads: exercise desk, end card, World response, country, dispatches, so the
  end card and its reveal stay on top.
- (b) **Response above country.** The World response moves above the country panel and stays fully open. The orders
  move up, but the panel starts lower.
- (c) **Cap the country panel.** The country panel gets a maximum height and scrolls inside, so the World response starts
  on the first screen. A scroll area inside a scrolling page is harder to use.
- **Recommendation: (a).** The levers, the country and its orders are each one click away with no scrolling at
  1440×900 and 1280×720, and what you see is in reading order.

**D11. Fog setup: When should New outbreak's Fog of war box take effect (FW-11)?**
- (a) **Now, with a note.** It keeps switching the view at once, as today, with the note "Also switches the view of the
  run on screen".
- (b) **On Start.** It takes effect only when Start is pressed, so the three fog switches can briefly disagree (a change
  to a SPEC §5.9 rule).
- **Recommendation: (a).** It changes no fog-of-war rule (item 5) and fixes the surprise with one line.

**D12. True series: At the end of a fog run, should the timeline add the true lines at once (FW-4)?**
- (a) **Add them, labelled.** The true lines appear at the end, as today, labelled "Humans (true)" and "Dead (true)",
  with a caption.
- (b) **Hold until the press.** The timeline stays official until "Show the true map" is pressed.
- **Recommendation: (a).** It keeps today's reveal timing and only labels it.

**D13. Reload cover: What should the room see when the page reloads during an exercise (ER-1)?**
- (a) **Neutral cover.** A full-page cover, "Exercise paused (week 5). Resume / Discard", and no demo is started or drawn
  until Discard.
- (b) **Fogged demo.** The demo starts with fog on and its origin and strain hidden.
- **Recommendation: (a).** Nothing true can reach the projector, which is the exercise's promise; (b) still shows a live
  outbreak.

**D14. Due injects: Should Play need a second press when scheduled injects are due but not issued (ER-3)?**
- (a) **Press twice.** Play first reads "1 inject not issued: it will be held over. Press again to play".
- (b) **Warning only.** A warning line appears, and Play works on one press.
- **Recommendation: (a).** It is a guard, not a rule change: the held-over rule and the turn order stay as they are
  (item 4).

**D15. Projector: How should the large-text projector view (ER-8) be turned on?**
- (a) **A switch.** A "Large text (projector)" switch in the facilitator panel, kept while the page is open.
- (b) **Automatic.** The page switches to large text at projector-like sizes such as 1280×720.
- **Recommendation: (a).** Facilitators choose it when they project; automatic sizing would also change ordinary
  1280×720 laptops.

**D16. Plan draft: Where should an unfinished exercise plan be kept (EP-2)?**
- (a) **In memory.** The draft is kept while the page is open, and closing a changed plan asks first.
- (b) **Also in the browser.** The draft also survives a reload, in a new browser storage key (a change to A34's
  one-key rule).
- **Recommendation: (a).** It fixes the lost-plan problem within the existing storage rule, and Save plan (EP-9) covers
  keeping a plan across sessions.

**D17. Demo strain: Opened from the untouched demo, which strain and country should New outbreak show (ZM-9)?**
- (a) **Follow the demo.** Sprinter from Brazil, as on screen (this amends SPEC §6.5).
- (b) **Keep Shambler.** The form keeps its own defaults, as today.
- **Recommendation: (a).** What you just watched becomes your starting point, and the drawer and the screen agree.

**D18. DM-11: Should the disease-mode sentence about "the fictional virus above" be changed?**
- (a) **Leave it, record it.** It stays as it is, recorded as a known limit. Its source line is withheld by the held-out
  filter, and the README calls the sentence deliberate. The guide's new disease paragraph (§2.1 A) sits just before it
  and names "the fictional virus the page opens on", so the sentence gains a referent: DM-11 is eased in part.
- (b) **You supply the wording.** You give the new sentence, and an in-memory script replaces it without printing the
  line.
- **Recommendation: (a).** Agents cannot see the line, so a change needs your wording, and the finding is minor.

**D19. Size bound: What page-size limits should package 14 keep?**
- (a) **Keep 2,200,000 bytes.** The offline file stays at or under 2,200,000 bytes (about 82 KB of room) and the
  fragment at or under 1,620,000. Each stage has a size budget, checked at its gate (§5.3). If trimming is not enough,
  the build stops and you choose between dropping polish items in §5.3's order and a higher bound.
- (b) **Raise to 2,300,000.** The offline file may grow to 2,300,000 bytes now (the hard limit stays 3 MiB), so no fix
  is dropped for size.
- **Recommendation: (a).** The estimate (about 60 to 75 KB) fits, narrowly. Keeping the bound keeps the page lean, and
  you decide only if it is actually needed.

**D20. Small calls: Do you accept the smaller presentation defaults listed below?**
- (a) **Accept the list.** The smaller choices are built as listed below.
- (b) **Go through them.** You answer each of them separately before the build.
- **Recommendation: (a).** Each is a presentation detail with a conservative default that changes no model, fog or
  exercise rule.

The list:
- **ZM-12:** opening New outbreak pauses your own run (not the demo); closing it without Start leaves the run paused.
- **ZM-11:** the demo keeps playing on its own at 5 days a second, with fog off (SPEC §1.2).
- **FW-3:** the fog note shows each time fog is switched on, until you dismiss it for the page session; nothing is
  stored.
- **RS-3:** the phone country sheet gets a pause button and leaves the top of the map in view; it does not pause by
  itself.
- **RS-13:** phones keep 8 futures (10 elsewhere) and say so.
- **ER-2:** New inject stays one press; Truth now and Run sheet say "Blank the projector, then press again".
- **ER-11:** the exercise's Fog of war lock ends once the reveal has happened (the truth is public by then).
- **ER-13:** compared cells are named from their home, cell kind and order; no name field is added to records.
- **EP-7:** the exercise explainer goes inside the planner, not as a tenth guide section.
- **EP-9:** a Save plan button and a file picker are added; the copied plan text does not change.
- **EP-10:** the home country starts blank ("Choose a country").
- **DM-5:** "On the count" keeps its name (it comes from the frozen engine); the four levels and their meaning are shown.
- **SPEC B.1 item 34** (the true map's denying overlay stays after "Hide the true map"): fixed together with FW-9's
  toggle.
- **RS-5:** a click or tap outside an open drawer or popover only closes it; nothing underneath acts.
- **Phone fallback for New outbreak** (only if G0's measured heights do not fit §2.1 B's arithmetic): if a lever cannot
  fit one 44 px row at 375 px, the drawer's levers become drop-down lists of the same levels at every width (the run's
  own panel keeps its sliders). Decided at G0, before any code. (A first fallback in the draft, the four diseases as one
  drop-down list on phones, was removed by the user's answer to Q1, §0.1.)

### 0.1 The user's answers

Given on 24 October 2026, after this draft and before any code change, through the chat's question form:
- **D1:** (a) Chooser of five.
- **D2:** (a) Set it, start ready, including the part of D2 on the demo's quick start (it also opens Ready).
- **D3:** (a) Paired futures, automatic.
- **D4:** (a) All findings, staged.
- **D5 to D20:** the user was told that the plan follows each recommendation unless they say otherwise, and raised no
  objection. Each is therefore (a), or the listed default, recorded as "the recommendation, not objected to".
- **§0's "What we understood":** not corrected by the user.

**Corrections after the answers** (the final review round, 24 October 2026). None changes an answer; the orchestrator
shows this list to the user at the plan commit.
- **D3 (a)'s wording.** "Luck alone moves it at least this much" was false for real but uneven effects. The result
  sentence now uses §2.2.1's two templates; D3 (a) itself (5 pairs, automatic, the 5-of-5 rule) stands, with a change
  of outcome in a future that ends early also counted as a move. The caveat that the pairs share each government's
  reporting noise (D8 (a)) moves from the page to SPEC and `docs/methods.md`. The 8 s cap counts the batch's own compute
  time; the slow-engine fallback follows the probe's verdict and the first pair's time, not the notice; a pressed check
  has its own 90 s cap.
- **D1 (a)'s sketch.** The built chooser keeps today's two family radios side by side, then the strains, the stamp and
  the four diseases (§2.1 B), so the order on screen is the order in the page and the phone fit holds. The five are
  numbered. The choice of five, one click each, is unchanged.
- **D2 (a)'s "about 24 px to spare"** left out rows the design adds. §2.1 B now counts every visible row in the worst
  case, uses a compact "Where and when" row on phones if needed, and G0 measures the real height.
- **Item 3 after the demo's quick start** on tablets and phones: below 1,100 px the rail is under the map, so the Ready
  cue gets a Set button that brings the levers into view (§2.1 C).
- **The masthead line** shows where today's standfirst shows (from about 1,050 px in zombie mode and 1,080 px in the
  demo), not "from 1,000 px".
- **D18 (a)'s guide line** says "the fictional virus of the demo", since the page does not always open on it.
- **D19 (a)'s room:** the fragment's 79,940 bytes, not the offline file's 82,377, is the binding room (§5.3).
- **ER-12:** the report's existing one-replay sentences are reworded to say that one replay differs by luck as well as by
  the order. The report still uses one replay while the main page uses 5 pairs; paired replays in the report stay an
  open choice (SPEC B.2).

**The final review round's open questions, answered by the user** (24 October 2026, before the plan commit, through the
chat's question form):
- **Q1. D20's first phone fallback** (the four diseases as one drop-down list on phones) would have hidden four of the
  five names. **Answer: remove it.** If the compact phone layout and D20's remaining fallback (the levers as drop-down
  lists) do not fit, the build stops and the user is asked (§6.2).
- **Q2. Pushes during the build.** **Answer: yes, checked pushes.** After each gate the orchestrator pushes the
  `package-14` branch to the private repository as a backup, through a checked-push script that runs the private check
  and refuses unless the repository is private (§5.2 step 9). Nothing is merged or tagged before the release approval.
- **Q3. Phone height.** **Answer: 375×760.** Item 3's phone size is 375×760; 375×667 is measured for information, and if
  the last lever needs one scroll there it is recorded as a known limit (A39, README).
- **Q4. Exercise reports against package 10.** **Answer: accept.** Zombie-mode after-action reports no longer match
  package 10's byte for byte, while records still do (P11-X6, §4.3).

---

## 1. Scope and guarantees

### 1.1 What changes

- **Page:** `src/app.js`, `src/index.html`, `src/styles.css`, `src/terms.js`, and `src/exercise.js` (its strings, the
  report's chart, the desk brief and debrief prompts, rehearsal warnings and refusal wording).
- **Tests:** `tools/smoke.mjs`; `test/build.test.mjs`, `test/terms.test.mjs` and `test/exercise.test.mjs` (new checks
  and the changed checks of §4.3); a new `test/p14.test.mjs`; the fixtures `test/fixtures/en-identity.json` (allow-list
  entries only) and `test/fixtures/p13-readme.json` (refreshed for the listed README and `docs/offline.md` lines only,
  §3.2 and §3.3).
- **Records:** `SPEC.md`, `tools/spec-check.mjs` (A39 added), `tools/spec-cite-ledger.json` (re-pointed only),
  `README.md`, `CHANGELOG.md`, `docs/facilitator-guide.md`, `docs/accessibility.md`, `docs/offline.md` (the slow-engine
  sentences, edited in place, §3.3), `docs/methods.md` (only where a sentence becomes false, and its `src/exercise.js`
  citation re-pointed) and this plan, `docs/package-14-plan.md`. `test/docs.test.mjs` does not change: D13-11's
  `docs/offline.md` entry lives in the fixture `test/fixtures/p13-readme.json`.
- **Builds:** `dist/` is rebuilt at acceptance by `npm run build`.

### 1.2 What must not change (each is an acceptance item)

1. **Engine and observer.** `src/sim.js` equals `tools/baseline-v9/sim.js` (`cmp`; sha256 `5bc81557…`). `src/official.js`
   keeps `20917397…`. ZDATA keeps `e125cde4…`. Zombie and disease results are bit-identical.
2. **The models, the fog rules and the exercise concept** (items 2, 5 and 4). What governments report, when, and how
   under-counted, stays `src/official.js`'s. The exercise's turn order, held-over rule, commit, reveal and report
   sections stay. Fixes in these areas change only how things are shown or worded.
3. **Scenario codes.** Z1, Z2, Z3, P1 and P2 keep SPEC §3.6's formats and rules. Old codes load and replay as before.
4. **Exercise plans and records** keep their text formats (`ZED-EXERCISE 1 … CHECK`). Records replay exactly, and a
   record whose code no longer matches is still refused.
5. **Protected ranges** keep their sha256 (`node tools/protected.mjs` passes at every gate).
6. **Frozen files:** `data/**`, `tools/baseline-*`, `data/pathogens.json`, `SPEC-HISTORY.md`, `SPEC-MAP.md`,
   `tools/spec-ledger.json`, every frozen results file, the earlier package plans, and the held-out references (except
   their `exposures` arrays, appended by script). Also the held-out guards, as package 13 froze them:
   `tools/protected.mjs`, `tools/en-identity.mjs`, `build.mjs` and `test/fixtures/protected.json`.
7. **The page title** stays "Zed Atlas". The demo stays Sprinter from Brazil, seed 184, playing on its own unless reduced
   motion is set, except when a saved exercise record decodes on load (ER-1's cover, SPEC §6 step 1).
8. **Browser storage:** no new key (D16 (a)). The chosen simulation and the set-up form are never stored (U11-1).

### 1.3 Guarantees

- **Old scenario codes still load** with the same results, in the drawer and from a link.
- **The offline page stays within its bound:** at or under 2,200,000 bytes (D19), and the fragment at or under
  1,620,000. At package 12's acceptance they were 2,117,623 and 1,540,060 (SPEC.md:1858), so the fragment's room
  (79,940 bytes) is smaller than the offline file's (82,377) and is the one that binds (§5.3).
- **Accessibility does not regress.** Package 12's axe matrix passes in both modes, including the new states. Every new
  control is at least 24 px (44 px on touch). Focus is never hidden behind the pinned Start (WCAG 2.4.11). No page
  scrolls sideways at 320 or 390 px. Forced colours keep visible outlines.
- **Nothing in a disease run uses a zombie word.** ZTerms.BAN (zombie, bite, bitten, undead, attack, martial law, patient
  zero, strain, humans left, in hiding) applies to every new surface a disease run shows (U11-3 and U11-8). New outbreak
  is the one exception, as today: it is hidden during runs and offers both families when opened.
- **Nothing true reaches an exercise room before the reveal**, including after a reload (ER-1).
- **No measurement and no tuning.** No realism or held-out measurement runs: `npm run realism`, `tools/heldout-*`,
  `tools/realism*` and SPEC §7.5's interlock are never run by hand, and the held-out tests run only inside `npm test`.
  No number in package 14 (D3's 5 pairs and 1-point rule, DM-8's bins, ZM-6's colours, D19's bound, the time cap) is
  chosen with reference to realism or held-out results. Running any of them is a stop (§6.2).

### 1.4 Out of scope

- A schedule of World response changes over time (not asked for).
- Any change to the models, the fog rules or the exercise concept (items 2, 4 and 5).
- Changing what the exercise report's one-run "without this order" figures compute. They carry the same chance problem
  as ZM-1, but changing the computation would touch the exercise concept. ER-12 only shows them in place and rewords
  their sentence to say that one replay differs by luck as well as by the order (§2.2.4). Recorded as an open choice in
  SPEC B.2.
- Languages other than English; making the repository public; distributing the offline file.
- Browsers other than headless Chrome, real phones and screen readers (the review's own limits). Recorded as known limits.
- A meta description. (The masthead line changes under D1, §2.1 A.)

### 1.5 Held-out rules for everyone in package 14

Every builder, reviewer and checker receives these rules in their brief and reports every adjacent read in a
`heldOutReads` field. They carry over package 13's "How files are read" rules and package 12's capture rules (§4.6).

*What is never touched*
1. Never open, print, grep or list: anything under `data/reference/`, `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`,
   `tools/heldout-guard.mjs`, `tools/realism-*.json`, `SPEC-HISTORY.md`, `test/realism.test.mjs`, `test/spec.test.mjs`,
   any test log. No glob such as `test/*.mjs` (it reaches the last two): name each file.
2. Never run `npm run realism`, `tools/heldout-*`, `tools/realism*` or SPEC §7.5's interlock. The two held-out tests run
   only inside `npm test`, with its output reduced (rule 13).
3. **No web reads of held-out sources.** No agent fetches WHO's SARS 2003 table or the WHO or OWID mpox 2022 series, or
   searches for or reads pages on the international spread of SARS 2003 or mpox 2022. Nobody writes facts about that
   spread from memory; R-H screens every report for them.

*How files are read*
4. Every maintained source (`src/**`, `build.mjs`, `tools/*.mjs`, `test/*.mjs`) is read only through the filter or by a
   fixed-token `grep -n -o`. Lines the filter withholds stay withheld; nobody tries to recover them. `src/sim.js`'s
   disease-preset block (`PG_PRESETS`) and its header lines on held-out handling are never printed.
5. `SPEC.md`, `README.md`, the plans and `docs/**` are read only by section, through the printer. It withholds README
   64–493 and 961–1009, every line holding a K4 text (`k4Holds`), every line naming a held-out preset and every line
   naming the realism globals. The filter refuses `SPEC.md`, so it is never used for it. README is never grepped whole.

*How files are edited*
6. Files read through the filter or the printer are never opened with the Read, Edit or Write tools, which print what
   they touch. Every edit is an in-memory script that finds its target by text and prints only "done" or the failure.
   `--ranges` is re-run after every `src/app.js` edit, because edits above the ranges move them.
7. The K4-bearing lines of the sections S and I will edit are edited only by such scripts. At `b299815` they are SPEC
   1990 (§5.3), 2435, 2436, 2437, 2462 and 2464 (§5.11), 2942 (§7.6), 3979, 3983 and 4012 (B.1) and 4101 (B.2); README 830,
   832, 834, 1024 and 1058; and two lines in README 598–637 that name a held-out preset. G0 re-counted them, printing line
   numbers only, and added SPEC 2436 and README 834, which hold a K4 text in another letter case (§5.4).
8. Diffs are made per named file, with `-U0`, through the filter (README and SPEC through the printer, with hunk headers
   cut). No diff, `git show` or `git log -p` ever touches `data/**` or the held-out references.

*What new text may say*
9. **No new or changed line names a held-out preset** in `src/**`, `README.md`, SPEC's A39 or `CHANGELOG.md`. The page
   builds the four labels at run time from `ZSim.PATHOGEN.PRESETS[k].label` in `PRESET_ORDER` (a `{list}` placeholder in
   the ZTerms key); the records say "the four illustrative disease presets". Checks compare labels with that list, never
   with written-out names. At every gate, for each file, a `grep -n -i` for the names is piped to the filter and only
   the filter's total "withheld N" is printed; zero lines may pass through, and N must not rise above `b299815`'s:
   `src/app.js` 22 (11 by the held-out-name scan and 11 within 10 lines of a protected range), `src/index.html` 1,
   `src/terms.js` 2, `src/exercise.js` 1. D13-13's content checks (counts only) are also run on A39 and on every new or
   changed string in `src/terms.js`, `src/exercise.js` and `src/app.js`.
10. **K4.** New surfaces show preset labels only. A preset description shows only as `#pg-preset-options .preset-blurb`,
    on the checked card. No per-level help paragraph (the panel's `*h-*` help that follows the chosen level, such as
    `sh-orders`) in the drawer. The one per-level text the drawer holds is DM-5's four Stay-at-home level meanings:
    generic ZTerms text, never preset-specific, listed together inside the folded "Why this level?" (§2.1 B). Checks read
    a preset's `.label` only and never print or serialise a preset object.
11. **A fix that needs text inside a protected range, or a line the filter withholds, stops for the user** (§6.2).

*Runs and their output*
12. **No SARS-like or mpox-like world is ever run** by a check, probe, test or timing run. Rehearse, Find a scenario,
    "Was it luck?", the paired futures, Replay, New seed and code links all count as runs. Timing uses the zombie
    strains and the two in-sample presets (COVID-19-like and 2009 H1N1-like) only.
    - **P codes.** P1 and P2 codes hold step digits, not a preset index. Before its first use in any check, probe, test
      or timing run (not only the codes named in this plan), every P code is decoded with the page's own decoder and its
      parameters are mapped to a `PRESET_ORDER` index by the engine's preset lookup (G0 confirms both names); only the
      index is printed, and only 0 or 1 is allowed. "Custom" is refused too, unless the check made the code itself from
      preset 0 or 1 by a named slider change. Builders make codes from an in-sample preset id, as smoke's `p11Code` does.
    - **Keyboard.** The SARS-like and mpox-like options are checked by presence, label and order only, never chosen.
      Native radio groups wrap, so keyboard checks of the preset group move only between COVID-19-like and 2009
      H1N1-like: one Down or Right from COVID-19-like, one Up or Left from 2009 H1N1-like. Never Up or Left from
      COVID-19-like, never a second step, never Space or Enter on the third or fourth option, never Shift+Tab into the
      group followed by Space or an arrow key, and never an arrow key on a drop-down list of the four. After every key
      press the walker reads the checked preset's `PRESET_ORDER` index (a number only) and stops the stage if it is not
      0 or 1 (a §6.2 stop, logged for R-H). The K4 selectors stay hidden for the whole walk.
13. Gate runners print a summary only: counts, and the names of failing tests. A failure in a held-out test or check
    (`test/realism.test.mjs`, `test/spec.test.mjs`, spec-check items 3, 15 and 16) is reported by name only and stops
    the stage, except the expected failures named in §5.2. Output is never saved as a log that another agent opens.

*The built page and the review folder*
14. **The built page** (`dist/**`, any preview, offline or scratch build) is a held-out file because it carries the
    guide's realism scores. It is opened only under D5. Before any screenshot or layout read (the fit checks are layout
    reads): `#g-real{display:none!important}` is added and checked with `getComputedStyle`, and every K4 selector of
    `test/fixtures/protected.json` is hidden. No full-page or whole-guide screenshots. `window.ZREALISM` is never
    printed; console output is reported as counts and types only; axe output as rule ids, impacts and selectors only.
    Page-text dumps are made with `#g-real` and the K4 nodes removed before extraction, kept in the agent's scratch
    folder and never printed whole.
15. **Scratch builds** (`build({ outFile })`) are built pages: sizes by `stat` only, presence checks by count-only
    scripts, deleted at the end of the stage, and each logged as a tool read (a build reads the realism file).
16. **The review folder** (`~/Documents/zed-atlas-work-backup/ux-review-2026-10-24/`, and the re-check's new folder):
    only `results.json`, `intro.md` and the `.png` files are opened, never the `.txt`, `.html`, `.mjs` or other `.json`
    files. Off limits: every screenshot whose name names a held-out preset, `disease/03-setup-disease-top.png` (it shows
    K4 cards) and DM-5's evidence screenshots. Builders and re-checkers get a cleaned findings file instead of
    `results.json`, made by the orchestrator's script. DM-1 and DM-5 are cleaned field by field, the checker's records
    included: DM-1's close-contact text removed, DM-5's steps rewritten for COVID-19-like, every other field that names
    a held-out preset removed, and their screenshot names dropped.

*Scratch and git*
17. Each agent works only in its own named scratch subfolder: never the scratchpad root, other agents' files or earlier
    packages' extracts. The one exception is the printer's fixed path, which every agent may run but only I may change.
18. **Git:** read-only for agents; history by subject only (`git log --format='%h %s'`), never commit bodies. Agents
    never commit, push, stash, check out, reset, make a worktree or run `git archive`. The orchestrator commits.

---

## 2. Design

Each unit lists its findings (severity after checking), the decisions it follows and what it changes. Each describes the
chosen answers (§0.1); options that were not chosen are not built and are not described again here.

### 2.1 Items 1 and 3: choose, set, start

**Findings:** ZM-2 (major), DM-1 (major), ZM-9, ZM-11, ZM-12, FW-11, RS-4, DM-10 (minor), DM-16 (polish).
**Decisions:** D1 (a), D2 (a), D6 (a), D7 (a), D11 (a), D17 (a), D20.

**Today.** The page says only "A fictional zombie virus, simulated across 202 countries" (a standfirst hidden below
about 1,050 px in zombie mode and 1,080 px in the demo, styles.css 420–426). The four diseases appear only after
choosing "Disease outbreak (illustrative)" in New outbreak, a 440 px drawer that is 1,812 px tall at 1440×900. It has
no World response (except Stay-at-home orders in disease mode). Start plays at once. The World response levels flow
silently from the run on screen into the next run, and changes made while paused at day 0 are lost by Replay, because
`run.params0` and the URL hash are written once at start
(`startRun`, app.js:6534-6586).

**A. The first screen (item 1)**
- **Demo banner** (`#demo-banner`): "Demo of the fictional zombie outbreak, 1 of 5 simulations. Click any country to
  start your own, or [Choose a simulation]." `#demo-verb` keeps Click or Tap, and the banner stays in region "Demo notice"
  (E13). The button opens New outbreak with focus on the checked simulation. Every other way in still focuses
  `#pz-select` (U11-1, U10-1). The banner grows by about 55 characters and a button, so on a phone it may gain a line:
  it may take at most two lines at 375 px, with a shorter phone text if needed (U14-8 measures it).
- **Run label**, shown during your own runs and whenever the banner is dismissed: "Simulation 1 of 5: Zombie outbreak
  (fictional) [All five]". In a disease run: "Simulation 2 of 5: COVID-19-like (2020) · illustrative scenario, not a
  forecast [All five]". The preset's label and number come from `PRESET_ORDER` at run time (§1.5 rule 9). Adjusted
  settings:
  - a custom zombie strain is still simulation 1: "Simulation 1 of 5: Zombie outbreak (fictional), custom strain";
  - a custom disease has no number and never a preset's name: "Disease outbreak, custom settings · illustrative
    scenario, not a forecast".
  It is one ZTerms key in both modes with the same placeholders, and its disease value has no banned word. [All five]
  opens New outbreak at the chooser. It is hidden in exercises. It is its own element, `#run-label`, made at run time
  next to `#demo-banner` and never inside the banner's "Demo notice" region; it is not a live region (the start
  announcement already names the simulation). It shows at every width and adds at most one line (about 24 px) on a
  phone. While the banner shows, the label is hidden, so the phone map does not move down.
- **Masthead line** (zombie mode, shown where today's standfirst shows): "Five simulations across 202 countries: a
  fictional zombie virus and four illustrative diseases." Disease mode's value is unchanged. The line is about 40
  characters longer, so G0 measures it at 1280 and 1440 px in the demo, fog and exercise states; if it would need a
  higher breakpoint that hides it at 1280, a shorter value is used instead. U-3 and the package-10 terms fixture become
  changed checks (§4.3).
- **ZM-11:** the tiles' "0 / 175" denominators get a visible explanation, not only a hover title (for example "mapped
  countries fallen; the world falls at 88"), placed outside `ts-fallen` so that U-3's tile sub-line regex (smoke
  829–831) still holds. The demo keeps its pace and fog stays off (D20), so ZM-11 is fixed in part.
- **The guide's "What this is"** (outside the protected ranges). Line 7797 is withheld, so the new text is its own
  paragraph, placed immediately before the intended-use paragraph (`.g-use`) and never at its start, which U10-1 and
  U11-8 check. It is inserted by an in-memory script anchored on a line the filter shows. One ZTerms key:
  - zombie: "There are five simulations: this fictional zombie virus and four illustrative diseases ({list}). Choose one
    in New outbreak." `{list}` is built from the preset labels at run time.
  - disease: "Disease mode holds four of the tool's five simulations; the fifth is the fictional virus of the demo."
    (No banned word.) Placed just before `.g-use`, it gives DM-11's "the fictional virus above" a referent.

**B. New outbreak**

*Layout.* One order in the page, used at every width:
1. "Where and when": patient zero and Random; "Start in" for split countries; Start month.
2. "Simulation: choose 1 of 5" (the chooser).
3. "World response at the start".
4. Fog of war, then the exercise line (EP-1, §2.4.1).
5. Seed and scenario code: **shown, not folded**, so the existing seed and code checks keep working.
6. "Adjust strain settings" or "About this disease and its settings", folded.

Then the pinned footer line and Start; `#setup-ex` stays directly after `#btn-start` (U10-B).
- **Desktop (≥1,100 px) and the 1280×720 projector:** the drawer widens to about 760 px. Parts 1 and 2 form the left
  column, parts 3 and 4 the right column, and parts 5 and 6 run across both below them. Read left column, right column,
  then below, this is the order in the page. Your own run is paused behind it (ZM-12), so the wider sheet hides nothing
  of yours that moves.
- **Tablet (700–1,099 px, measured at 768):** the same two columns across the full width, as styles.css treats that
  whole range as tablet.
- **Phone (<700 px):** one column in the page's order, so the levers come straight after the chooser. "Where and when"
  is one 44 px row: `#pz-select` in place (so focus on opening still lands on it, U11-1, U10-1) and a button showing
  the rest ("São Paulo · March ▸") that opens Random, "Start in" and Start month, with the month hint, in place below the
  row. If G0 measures today's two rows (patient zero and Random; "Start in" and Start month) fitting the worst case
  below, the two rows stay instead, with fewer changed checks. The strain and disease descriptions fold inside their own
  cards (a toggle on the checked card shows its own `.preset-blurb` in place; no new surface).
- **Short screens** (320×256, 480×270, 390×300): the body scrolls, and the head and Start stay pinned (E8, E21 as today).
  The fit is required at the four named sizes (and measured at 375×667 for information, Q3, §0.1).
- Start stays sticky on `.drawer-cover`, and nothing is pinned under it (E21, U12-5).
- **Touch sizes from the start.** RS-7's 44 px minimum under `pointer: coarse` is applied to the drawer's controls in
  stage 1, not stage 4, so the fit below is measured at the sizes it will have.

*The phone arithmetic* (375×760 with touch; 343 px between the 16 px gutters; Brazil, a split country; heights in px).
Every row that is visible above the last lever is counted, in the worst case: your own run paused at day 47 after a
mid-run change, with a custom strain or disease carried over.

| Part | Zombie | Disease |
|---|---|---|
| Drawer head (title, "your run is paused", close) | 52 | 52 |
| Where and when: one 44 px row (compact; today's two rows and the hint would be 96 + 18) | 44 | 44 |
| Gap | 12 | 12 |
| Chooser heading | 22 | 22 |
| The two family radios side by side, one 44 px row, as today (the legend "Outbreak" visually hidden) | 44 | 44 |
| Strain chips, one row of four, Custom as a status chip (zombie mode only) | 48 | 0 |
| Custom status card with "Back to {preset}" (only after a change or a carried-over custom setting) | 44 | 44 |
| Stamp "Illustrative scenario: not a forecast" | 20 | 20 |
| Four diseases, 2×2 grid of 44 px cells, 4 apart (a label may wrap inside its cell; the preset legend visually hidden) | 92 | 92 |
| Gap | 12 | 12 |
| World response heading with Reset (44 px on touch) on one row | 44 | 44 |
| Source line (Reset's "Reset to defaults." status takes its place) | 18 | 18 |
| Levers: one 44 px row each (name, which may wrap; slider; level), 4 apart; Stay-at-home's four tick labels inside its row | 188 | 236 |
| Pinned footer: a one-line note (a shorter phone text), Start (44 px), padding | 82 | 82 |
| **Total, worst case** | **722** | **722** |

Without a Custom card both modes come to 678. The worst case leaves about 38 px of the 760 (today's two "Where and when"
rows would make it 792, which does not fit). Below the last lever, where item 3 allows the fold: the fixed line, the
link "Use your run's levels on day 47 instead", "Why this level?", Fog of war, the exercise line, seed and code and the
folded settings.

G0 checks this before any code by measuring, not by a sum: in a numbers-only probe it renders each new string in the
drawer's fonts at 343 px and measures the drawer's real content height from its top to the last lever, plus the pinned
footer, in both layouts and in the worst case. If neither layout fits, D20's phone fallbacks apply. The draft's first
fallback (the four diseases as one list) was removed by the user (Q1, §0.1). The remaining one (the drawer's levers as
drop-down lists of the same levels) stays. If they are not enough, the build stops and you are asked
(§6.2).

*The 1280×720 projector* (the hardest desktop case: disease mode, Brazil): head 52 and footer 82 leave 586 px. Left
column: where and when with the month hint 136, gap 12, chooser 22 + 44 + 20 + 92, the checked preset's description up
to 72 and its caveat up to 54: about 450. Right column: heading with Reset 32, source 18, the link 18, five slider rows
of 52 with gaps 276, the fixed line 18, "Why this level?" 24, Fog of war 36, the exercise line 40: about 460. About 120
px spare. At 768×1024 the columns have more than 800 px.

*The chooser (item 1).* The order on screen is the order in the page, built at run time with `index.html` unchanged:
the heading; `#outbreak-group` (pinned, both radios side by side in its `.mode-options`, as today); `#preset-group` (the
strains, zombie mode only); the stamp; `#pg-preset-group` (the four diseases). Nothing is moved into `#outbreak-group`,
so the smoke's loops over `#outbreak-group *` see what they see today. R-A's G1 walk checks that focus order and visual
order match.
- A heading made at run time: "Simulation: choose 1 of 5". The five choices are numbered 1 to 5 (zombie, then the four in
  `PRESET_ORDER`), and their accessible names carry the number ("Zombie outbreak (fictional), simulation 1 of 5";
  "{label}, simulation {k} of 5").
- **Zombie choice:** the existing radio "Zombie outbreak", tagged "fictional". When it is chosen, the strains show as one
  compact row (Shambler, Sprinter, Lurker, Revenant, and Custom as a status) with the chosen strain's description under
  it. These are today's `#preset-options` cards restyled; their radios and ids stay, so "the Lurker card can be clicked"
  still holds.
- **Disease choices:** the existing radio "Disease outbreak (illustrative)" is drawn as the heading of the disease group
  (its input stays, for the pinned checks; choosing it picks the last disease preset). Then the stamp "Illustrative
  scenario: not a forecast", and the four presets as real options in a 2×2 grid. These are today's `#pg-preset-options`
  cards. `initPgSetup` moves the whole `#pg-preset-group` fieldset that holds them out of `#pg-setup` to sit directly
  after `#preset-group`, so no empty fieldset is left behind; the cards keep their ids and their `.preset-blurb` children.
  One click on a preset chooses disease mode with that preset. A description shows only on the checked card. On
  desktop, projector and tablet the checked preset's `#pg-caveat` (an existing surface, id kept, disease mode only)
  shows directly under the grid, inside the left column's spare room; on phones it stays the first item inside "About
  this disease and its settings". The layout code places the node when the drawer opens and when the width crosses
  700 px, so screen order always equals DOM order.
- **The two legends** ("Outbreak" and the preset fieldset's) are visually hidden and kept as the groups' accessible
  names; the heading and the stamp name the groups on screen.
- **In zombie mode the four show unselected**, labels only, so no description shows. This needs new code: today
  `syncPgSetup` always re-checks a preset (COVID-19-like by default). In zombie mode it clears the four radios and
  remembers the last disease preset, which comes back when disease mode is chosen again.
- **For keyboard and screen-reader users** the chooser is one group whose accessible name is the heading, "Simulation:
  choose 1 of 5" (a wrapper made at run time; G0's grep confirms that no check pins `#outbreak-group`'s parent at run
  time, or the name is given by `aria-labelledby` on each fieldset instead). Inside it are the two existing radios
  (legend "Outbreak"), the strains, then the preset fieldset, named "Disease outbreak (illustrative): 4 diseases" by its
  legend. Arrow keys move within each radio group, as browsers do, and wrap; Tab moves between the groups. Choosing a
  preset by click, Space or an arrow key switches to disease mode with that preset, and the change is announced
  ("Disease outbreak: COVID-19-like (2020)"). R-A checks this at G1 with a keyboard walk bounded by §1.5 rule 12 (only
  between the first two presets; the order of the others is read from the DOM) and the axe scan.
- **Custom (DM-16):** in both families a status card, "Custom: you changed the settings below", with a "Back to
  {preset}" button. It is never a sixth simulation.
- **Pinned markup is unchanged.** `index.html`'s `#outbreak-group` (U11-B's two radios and the legend "Outbreak") stays as
  it is; the heading and the moved cards are made at run time, as `#pg-setup` is today. Existing checks that pick
  `#outbreak-group input[value="pathogen"]` still get the disease choice with COVID-19-like.
- **Before moving `#pg-preset-group`, `#pg-caveat` or `#pg-orders-note`,** the builder confirms that no selector in
  `test/fixtures/protected.json` is scoped to `#pg-setup` or `#pg-preset-group`. The held-out critic checked this at
  `b299815` for `#pg-setup` (none is scoped to it; two selectors contain `#pg-preset-options` and one `#pg-orders-note`,
  which should still match after the move). G0 re-checks both, counts only. If one is scoped, the builder stops and R-H
  decides.

*Strain and disease settings (ZM-9).* The strain card, the six always-open strain sliders and "Advanced" go into one
collapsed "Adjust strain settings". The disease block (`#pg-setup`: totals, sources, sliders, derived line, check, and
on phones the caveat) goes into a collapsed "About this disease and its settings", with every id kept. `#pg-setup`
itself stays shown in disease mode and hidden in zombie mode, as U11-1 expects; only its contents fold. Fog of war,
seed and code now come before these folds, which is the rest of ZM-9.

Folding hides elements that existing checks click, focus, measure or screenshot: for example smoke 6594–6603
(`vis('pg-derived')`, and `pg-totals` and `pg-caveat` read only when visible) and p12-gauge 10606–10614 (a clip-box
screenshot of each `#strain-card .bar-track`). These become **step-only changed checks** (§4.3): each first opens the
fold, and its assertions stay as they are. Seed and code are not folded, so smoke step 3 (363–416: focus on
`#seed-reroll`, then keys; typing in `#code-input`; clicking `#code-load`), the `#code-load` clicks at 4933 and 7528,
and p12-fields 10261–10267 (`#seed-rule` larger than 40×8) stay unchanged.

*World response at the start (item 3).*
- A heading and a **source line** (D6 (a)): "Defaults for a new outbreak.", "Carried over from the start of your last
  run.", "The demo's starting settings." (§2.1 D), "From the scenario code you loaded." or "Your changes."
- **Reset to defaults**, disabled when nothing differs. Its status, "Reset to defaults.", shows in the source line's
  place, a visible status line (E10). In disease mode it re-runs the Stay-at-home pre-selection.
- When the run on screen has later changes: a link "Use your run's levels on day 47 instead" (in the right column on
  desktop, after the last lever on phones).
- **Stay-at-home's precedence.** Choosing a preset, or moving a disease slider, re-selects Stay-at-home for the preset
  only while `ordersSet` is false, as today. A carried-over level sets `ordersSet` to true, as Load already does, so a
  carried, loaded or hand-set level is never overwritten without notice. When a preset choice does re-select it, the
  status line says so ("Stay-at-home set to {level} for {preset}"). The "changed from the default" marker uses the
  preset's pre-selection as Stay-at-home's default.
- **Levers.** Zombie: Surveillance, Military response, Travel policy, Internal cordons. Disease: Surveillance,
  Public-health capacity, Travel policy, Internal cordons, Stay-at-home orders. Same names, steps and level labels as the
  World response panel.
  - The four shared levers are built with `sliderRow` under a new prefix `r` (`rp-surveillance` and so on), with a new
    no-help option: no `rh-*` help paragraph and no `aria-describedby` to one. Today `sliderRow` always adds the help
    paragraph (app.js 5092–5094), which would break the rule below. U14-2 checks that `#setup` holds no `rh-*` node.
  - `setSlider`'s metadata lookup follows the form's mode. Today `px ? PGM[key] : metaOf(key)` would give a prefixed
    zombie lever the disease labels.
  - Stay-at-home is today's `#pg-orders` block (range input `sp-orders`, note `#pg-orders-note`, ids kept) moved here,
    with one change: its row is built with the same no-help option, so `sh-orders` (the per-level help that `sliderRow`
    adds from `pgSliderHelp`) is not made in the drawer. No test reads `sh-orders` (G0 confirms by count). Its four tick
    labels (DM-5, built here in stage 1 so the fit is measured with them) sit inside its 44 px row. "Why this level?",
    a disclosure after the last lever, holds `#pg-orders-note` and DM-5's four level meanings. The pre-selection
    (`ordersFor`, `ordersSet`) works as today, with the precedence above.
- Each changed lever carries a visible marker; its screen-reader text adds the default ("×1.5, changed from the
  default ×1").
- **No per-level help paragraph in the drawer** (in disease mode the panel's travel help can hold a K4 sentence; §1.5
  rule 10). One fixed line instead, after the last lever: "Applies from day 0. You can still change every lever during
  the run."
- **Wiring:** the levers write `setup.resp` or `setup.presp` on input, as the strain and disease sliders do, never
  through `sliderRow`'s 700 ms keyboard settle. `setupParams()` already feeds `createSim`, the code field, the URL hash
  at start and the exercise planner's "Use the outbreak set in New outbreak". There is no second copy of the state.
- **Codes:** Z2 and Z3 digits 10–13, and P1 and P2 digits 10–14, already carry these levels. No format changes.

*Fog of war (FW-11, D11 (a)).* The box keeps applying at once, with the note "Also switches the view of the run on
screen". It is not part of any code.

*The footer.* A line above Start: "Opens ready at day 0. Replaces your run (day 47)." or "Replaces the demo." When the
run it replaces is in Ready with day-0 orders, it says so: "Replaces your run (day 0, 1 day-0 order)." On phones a
shorter text keeps it to one line. Start's `aria-describedby` points to it, and its label stays "Start outbreak". An
impossible disease disables Start, with the reason next to it (detail in §2.6.5).

*Opening and closing (ZM-12, D20).* Opening New outbreak pauses your own run (not the demo) and says so. Closing it
without Start leaves the run paused. A click outside closes the drawer and does nothing else (RS-5): stage 1 builds the
drawer's outside-click cover, tested in U14-8; stage 4 builds the help popover's (§2.6.8, U14-26).

*The exercise link (EP-1)* sits after Fog of war, in the right column on desktop (part 4 above). It is built in stage 1
with the drawer, so the fit is measured with it (§2.4.1).

**C. Ready: the start (D2 (a))**
- Start closes the drawer and opens the run **paused at day 0**. The transport reads "Ready · day 0 · press Play". Focus
  goes to Play (smoke 415 holds), scrolled into view on phones (RS-4). The cue is the same under reduced motion.
- The announcement: "New outbreak: Sprinter strain, patient zero in São Paulo, Brazil. Ready at day 0: press Play to
  begin." When the levels are not the defaults it adds, for example, "World response at the start: Military response
  ×1.5, Travel policy Fortress."
- The World response panel at day 0 shows a "Ready · day 0" kicker and the note (new key `resp.note0`, both modes): "Day
  0: changes here are starting settings. Replay and the scenario code keep them." From day 1 the usual note returns.
- **The day-0 rule** applies to your own run (not the demo, not an exercise) while `sim.day === 0` and the run has not
  ended. A panel change **rebuilds the run from day 0** with the new starting levels, with the same patient zero, region,
  seed and seed count. The rebuild is quiet: no "New outbreak" announcement, focus stays on the same slider (still
  `document.activeElement`), no ghost line, no dispatch. It updates `run.params0`, the URL hash
  (`history.replaceState`), `setup.resp` or `setup.presp`, and the code field, and says "Starting setting: Travel policy
  Fortress." The engine part takes 0.2–0.3 ms (measured in node).
- **One helper builds a run.** `startRun`'s building and resetting part is moved into one helper that both `startRun`
  and the quiet rebuild call, so nothing is missed. Besides `createSim`, `seedOutbreak` and `fogAttach`, it covers
  `pgNote` (a disease run's day-0 figures, kept per sim) and the caches tied to the old sim: `vcache.sim`, `evCursor`,
  the effect rings, `tl.ints`, `headline.seen`, the ghosts and `#resp-result`. It drops the old fog observer. **Every
  per-run cache added by later stages registers with this helper:** the "Was it luck?" change log and its change index
  (reset to `run.orders0` on Replay and New seed), the paired-futures batch and its cap timer, FW-1's contact-lost
  days, DM-3's stay-at-home marks and the slow-engine fallback's per-change state. U14-4 checks these after a rebuild,
  a Replay and a Start, extended at each of G2 to G4 as they are added.
- **Day-0 country orders (D7 (a)).** Ground flights and Seal borders at day 0 apply as today, with their DAY 0
  dispatch, and are recorded in `run.orders0`. Replay, New seed and a day-0 rebuild re-apply them in the same order
  (`setOverride` draws no random numbers). Codes do not carry them, and the Ready note says so: "Day-0 orders: Brazil
  grounds flights. Replay keeps them; the scenario code does not."
- Play, Space or "." leaves Ready. From day 1, changes are mid-run changes, as today. The panel's sliders settle
  keyboard steps for 700 ms before acting, so Play, Space, ".", Replay, New seed, Start and closing the drawer first
  flush any pending settled change; in Ready that change becomes a day-0 rebuild, never a day-1 change.
- A link "Plan an exercise with this outbreak" opens the planner with "Use the outbreak set in New outbreak" chosen. Day-0
  country orders are not carried into an exercise, and the link's help says so.
- **Other starts.** The demo's quick start ("Start a Sprinter outbreak here") also opens Ready, with one press as today
  (D2's part on the quick start). Replay and New seed still play at once, from the starting settings with day-0 changes
  and orders. Replay's title becomes "Replay from day 0 with the same seed and starting settings (changes after day 0
  are not kept)". Code links still open paused at day 0, now with the Ready cue.
- **Setting the response from Ready, at every width.** The Ready cue carries the starting levels and a button: "World
  response at the start: ×1 · ×1 · Measured · Off [Set]". From 1,100 px, Set unfolds the rail's World response bar in
  place (D10 (a); it sits above the country panel) and focuses its first lever. Below 1,100 px the rail is under the map
  (styles.css 1972–1976) and the quick start closes the phone sheet, so Set opens New outbreak for this run: patient
  zero, region, strain or disease and seed filled from it, the starting levels from `run.params0`, focus on the first
  lever, and every lever in view (U14-2's fit). Its Start then reopens this outbreak in Ready with the new levels (the
  footer names any day-0 order it drops). Either way nobody scrolls by hand.

**D. Carry-over (D6 (a)).** After any Start, Replay, New seed or Load, `setup.resp` and `setup.presp` hold the run's
starting levels (`run.params0`, day-0 changes included). Panel moves after day 0 no longer write `setup.resp`,
`setup.presp` or the drawer's code field. Zombie and disease keep separate sets. Nothing is stored.
- **A run that began as the demo.** The demo runs at the defaults, but any World response change in the demo ends the
  demo (`leaveDemo()`), so it becomes your own run at about day 45 with the demo's defaults as its start. New outbreak
  then says so: the source line reads "The demo's starting settings." and the link names what you set: "Use the levels
  you set on day 45 (Military response ×2, …)". U14-5 covers it.

**E. Smaller items.**
- **ZM-9 (D17 (a)):** opened from the untouched demo, the form shows the demo's country and strain (Brazil, Sprinter).
  This amends SPEC §6.5.
- **DM-10:** in disease mode a hint under Start month: "Sets the calendar only; diseases in this tool have no seasons."
  It is a ZTerms key in both modes; the zombie value says the month sets the season.

**Fit.** Checked twice. At G0, before any code, by the measured probe above. At G1 in the built page (D5): at 1440×900,
1280×720, 768×1024 with touch and 375×760 with touch, in both modes, with the drawer just opened, the chooser, every
lever and Start are inside the view. Each size is checked twice: opened from the demo, and in the worst case (your own
disease or custom-strain run paused at day 47 after a mid-run change, Brazil, touch). The hardest cases, 1280×720 and
375×760 in disease mode with a split country, are measured by name. 375×667 is measured for information (Q3,
§0.1). U14-1 and U14-2 run again at G4, after the rest of RS-7's touch sizes.

**Risks.** The wider drawer covers more of the paused map. Ready costs casual visitors one extra press, the demo's quick
start included, and on tablets and phones setting the response from Ready goes through New outbreak (two presses). The
rebuild must never run in the demo, in an exercise or after day 0. Day-0 orders last only for the page session. The
phone fit has about 38 px to spare in the worst case by arithmetic, so a small error in a height matters; G0 measures
first. Pinned checks change (§4.3). Size: about 20–25 KB with §2.5 (§5.3).

### 2.2 Results that could mislead

#### 2.2.1 The result sentence and the ghost line

**Findings:** ZM-1 (major), ZM-8 (minor). **Decisions:** D3 (a), D8 (a).

**Today.** `intervene()` (app.js:5222-5264) copies the run before the change, applies the change, then steps both
futures to their own ends and reports the gap: "{What}: N% of humans left by day D, against M% without it (±k points)".
The two futures share the state at the change but then diverge by luck. Measured in node on the review's code
`Z2-BRA-YLWNIL-I02130A2045102`:
- Grounding flights in Iceland reads −5 points at day 20 and +2 at day 19. Over 60 pairs that share fresh luck, the
  median is +0.25 points (range of the middle half −2.4 to +3.4): noise.
- The sentence compares each future at its own last day, so strong levers read backwards: nationwide cordons "−11
  points" but +22 at a common day; Military ×2 "+1 point" while the world did not fall in 60 of 60 pairs.
- ZM-8: the difference is rounded apart from the two figures shown ("52% … against 52% without it (+1 point)").

**Design.**
1. **A common day.** Compare both futures at D, the later of their two end days, with the future that ended first held
   at its final figure (an ended run no longer changes). Name changes of outcome ("the world did not fall", "it fell 20
   days later", "contained"). Compute the difference from the rounded figures shown (ZM-8). The same applies to disease
   mode's `ghost.sentence`, which names its measure: the share ever infected (deaths and peaks are not compared).
2. **Five pairs after each change (D3 (a)).** After today's 250 ms wait, the live pair stays as the ghost line, now
   labelled "This future without {what}: 52% left" (with "(one future; see the result for five)" when the verdict is
   not clear). Then K = 5 pairs run from the change's day. How, so that the live run is never touched and the pairs
   really share luck:
   - Before `apply()`, the page keeps one unstepped snapshot of the run (a light copy at the change's day), and drops it
     when the batch ends. The ghost copy is stepped to its end, so pairs are never copied from it.
   - The change is recorded as data (kind, key or country, value) and applied to a given sim object, never through the
     live closure (`intervene`'s `apply` calls the live sim, and `setOverride` emits a new event each call). The "Was it
     luck?" log (step 8) uses the same record.
   - For each pair, the snapshot is cloned and given fresh luck (D8 (a)): each of its six random streams `_rng`,
     `_arng`, `_orng`, `_rrng`, `_drng` and `_grng` is rewritten element by element from a hash of the run's seed, the
     change's index in the run's own log (reset on Start, Replay, New seed and a day-0 rebuild), the pair, the stream and
     the element, as `createSim` does with `hash32(seed, offset + i)`. That copy is then cloned for the other side, so
     the two sides share no array object. One side gets the change and one does not.
   - The work reuses `runSliced` and `ghostTok`, so a newer change cancels the batch. Each government's reporting noise
     and reporting days (`_knSeed`, `_knOff`, sim.js 1905–1920) are not rewritten, so the pairs share them and the
     spread is slightly understated. The page does not claim more than the templates below; A39, the §3.7 amendment and
     `docs/methods.md` record this caveat.
   - The whole batch uses one common day: the latest end day of its 10 futures, each ended future held at its final
     figure. A pair whose outcome changes (fell or not, contained or not, epidemic over or not) counts as moved in that
     direction.
3. **The wording rule.** "Clear" only when all 5 pairs move the same way, by at least 1 point or by a change of
   outcome. One template per verdict, as ZTerms keys in both modes, pinned in P14-3. Zombie mode says "futures" and
   "humans left"; disease mode says "replays" and "the share ever infected" and adds "(deaths and peaks not compared)".
   - Not clear: "Iceland's flight ban: not clear from 5 futures. Run with and without it on the same luck from day 20,
     it changed humans left by day 106 by −3 to +5 points (2 up, 2 down, 1 within a point). Its effect was not the same
     in every future: it may be small, or depend on luck."
   - Clear: "Nationwide cordons: in 5 of 5 futures from day 20, more humans were left by day 106: +19 to +24 points
     (median +22). The world still fell in all 5, about 80 days later."
   - Disease, not clear: "Fortress travel policy: not clear from 5 replays. Run with and without it on the same luck
     from day 30, it changed the share ever infected by day 730 by −14 to 0 points (4 down, 1 within a point; deaths and
     peaks not compared). Its effect was not the same in every replay: it may be small, or depend on luck."
4. **While it runs:** "Iceland's flight ban: checking against luck (3 of 5 futures)…".
5. **Under fog:** computed at the change and shown only at the end, as today ("The effect of this change shows when the
   truth comes out.").
6. **Day 0:** a starting setting, so no ghost and no sentence (§2.1).
7. **Exercises:** untouched (`intervene` returns at once in an exercise).
8. **"Was it luck?" made true to its words.** Today `runOdds` replays the latest levels from day 0 and no country orders,
   yet says "with the same settings". The page keeps a log of changes and orders with their days and replays them in each
   future on their days, `run.orders0` included. The log is the page's own; codes are unchanged. The futures keep their
   seeds (`run.seed + k + 1`), so none has the run's own seed; a ZedDebug hook replays the log once with `run.seed` for
   U14-10. For a run with no change after day 0 and no orders, every future's outcome and humans-left fraction equals
   today's exactly; only DM-2's categories change.

**A switch for checks.** A ZedDebug switch keeps batches off in checks that do not test them; the page's default stays
on. With batches off the sentence uses the fallback's one-future wording and button. The smoke's set-up turns it off;
U14-9 and the other checks of §2.2.1 turn it on.

**Cost** (node, Apple M4): 10 extra futures per change. Zombie: about 0.45 s when both sides fall, up to 1.35 s when the
change turns a fall into a long night. Disease (COVID-19-like from day 30): 1.0–1.4 s. In the page the work is sliced
on the main thread: expect 0.5–3 s on a desktop.

**Slow engines and the time cap.**
- Without its fast compiler (the JIT), a browser runs this about 20 times slower: roughly 10–60 s per change. That is
  the case docs/offline.md describes for Edge's enhanced security mode on locked-down estates (lines 135 and 192–195).
- **Fallback.** No batch starts on its own when the slow-engine probe's verdict says the engine is slow (`slow.slow`),
  whether or not its notice is showing or was dismissed. The probe runs only in the offline file, so in both outputs the
  page also times the first pair and, if the projected total would pass the cap, stops at once. In either case the
  sentence says it is one future, compares both on the common day, and offers a "Check against luck" button that runs
  the same 5 pairs when pressed.
- **Time cap.** An automatic batch is stopped after 8 s of its own compute time (the sum of its slices, not wall time
  since the change). While the tab is hidden the batch pauses, and if that is why it is late the sentence says "paused
  while the tab was hidden". When the cap stops a batch, the sentence keeps the one-future wording and adds "Not checked
  against luck: this took too long. [Check against luck]". The cap holds for every preset, so the held-out presets
  never need to be timed.
- **A pressed check** is not under the automatic cap. It shows "Checking against luck (2 of 5)…" with Cancel, and has its
  own cap of 90 s of compute time.
- **Budget:** A13's 3 s desktop budget is measured as U12-3 does (the median of 3 runs on a quiet machine), on the zombie
  strains and the two in-sample presets only, with no batch in flight in any other timing check. U14-9's cases are also
  timed under Chrome's 4× CPU throttling (same strains and presets), and A39 records how often the cap fires there.
  Nobody times the SARS-like or mpox-like presets; that path is recorded as untested in SPEC B.1.
- docs/offline.md's slow-engine sentences are updated (§3.3).

Options (b) and (c) of D3, and D8 (b), were not chosen (§0.1) and are not built.

**Item 2 check:** the model is unchanged; what changes is how the page reports a change's effect.

#### 2.2.2 Fog of war during play

**Findings:** FW-1 (major), FW-3 (minor), FW-5 (polish), FW-10 (minor), FW-13 (polish). **Decisions:** D20 (FW-3).
- **FW-1, frozen figures.** A fallen or out-of-contact country's last report is marked as frozen wherever it appears:
  - tooltip: "Final report: day 37 · contact lost day 41" for a fallen country, as a collapsed one already gets "No data
    since …";
  - country panel: "Reports come about every 7 days, N days behind" becomes "No reports since day N" when the country is
    down or fallen, and "Has not reported yet" before its first report;
  - table: the stale "Humans left % (reported)" cell is dimmed and marked as the last report.
  The frozen state comes from the observer's public view only: the public statuses No data and Fallen (`O_NODATA`,
  `O_FALLEN`), `fogAsOf` and the public chips. "Contact lost day 41" is the first day on which the observer's per-day
  public view (`obs.view(day)`, official.js:409) shows the country as No data or Fallen, worked out on demand the same
  way every time (cached per run, registered with the build helper), never from the frames the page happened to draw, so
  it holds after scrubbing, frame skips, the demo's pre-run days, a code link, a reload or a day-0 rebuild. It never
  comes from `reveal()` or from engine fields: `official.js`'s frozen rule at line 503 sits inside `reveal()` and also
  reads the truth (`fallDay`, `_govDown`), so only its observer-status part is used during play. Today's "No data since"
  (`fogDownDay`) is left as it is; package 14 adds no new use of it. The leak scans (U6-9, U10-7) must stay clean, and
  U14-11 extends them to the new tooltip, panel and table strings. The dimmed table cell keeps 4.5:1 contrast (axe's
  colour-contrast rule in light, dark and forced colours, §4.1).
- **FW-3:** switching fog on by the button or F shows a short note under the map (reports are weekly, late and
  under-counted; cover-ups stay hidden until admitted; figures freeze when contact is lost; the truth comes at the end),
  linked to the guide's "Official figures (fog of war)". The "Official figures" stamp becomes a button that reopens it.
- **FW-5 (item 5 check):** in zombie-mode fog, the re-infection dispatch is worded as disease mode's is ("…; its official
  figures may show it only later"). The dispatch is **not** held back: that would change SPEC §5.9's visible-events
  rule.
- **FW-10:** `announce()` allows one message per 5 s and replaces a pending one, so the fog on and off messages can be
  lost. Changes the user makes get an immediate path. "Show the true map" says "Showing the true map." and "Back to
  official figures.".
- **FW-13:** "1 case" in the panel's fog line, and "it knew and kept quiet" when only one country never reported.

#### 2.2.3 The reveal: labels, placement and the true-map toggle

**Findings:** FW-2 (major), RS-2 (major), ZM-13, FW-4, FW-9 (minor). **Decisions:** D12 (a), D20 (SPEC B.1 item 34).
- **FW-2 and ZM-13:** when fog was on, the end card opens with the reveal. A one-line summary sits under the headline
  ("Reports showed 546M cases; in truth 1.69B"), with "Show the true map" beside it. The card's own totals are headed "In
  truth". "In the open" (Last stand) gets a one-line explanation. In disease mode the caveat box and the route move below
  the reveal (today "Show the true map" sits at about y 1,395).
- **FW-9:** the reveal button becomes a labelled two-state control ("Show the true map" / "Back to official figures"),
  styled apart from New seed. While the true map is on, the masthead shows a "True figures" stamp where "Official figures"
  was. SPEC B.1 item 34 (the denying overlay stays drawn after hiding the true map) is fixed with it.
- **RS-2:** on phones the end-card sheet folds to a strip and the map comes into view when the button is pressed; on
  tablets the map scrolls into view; the map shows a banner "True map · Show official figures".
- **FW-4 (D12 (a)):** the true series that appear at the end are labelled "Humans (true)" and "Dead (true)", with the
  caption "The truth, revealed: reported lines against the true outbreak". Labels and caption are ZTerms keys with
  disease values ("Not infected (true)", "Died (true)"; "Humans" is not in ZTerms.BAN, so U14-12 asserts them in its
  COVID-19-like run).

#### 2.2.4 The exercise report

**Findings:** ER-7 (major), ER-11, ER-12, ER-13 (minor). **Decisions:** D20 (ER-11, ER-13).
- **ER-7, the week-by-week chart** (`aarChart`, exercise.js:3076-3089): a visible title, a y-axis with values (a floor of
  at least 10, so 1 or 2 cases are not drawn full height), week labels, points placed by day (so a missing week shows),
  and a legend from the series labels (reported, ministry, true). When every value is under the floor, the chart is
  replaced by a sentence. The report's text must still equal `ZExercise.aarText` of a replay (U10-8).
- **ER-11:** after the reveal, the dead Decide form and the facilitator controls give way to a debrief bar (After-action
  report, Show the true map / Official figures, Copy, Leave). The Fog of war lock ends once the reveal has happened (D20).
- **ER-12 (presentation only):** the report's existing on-demand buttons move beside the decision each one examines,
  with plain labels in place of today's template sentences with "…", and the answer is shown there; the view scrolls to
  the content, not just its heading. Nothing new is computed: if the report examines fewer decisions than it lists, only
  those get a button (G0 confirms how many). The answers' existing keys (today "In this run, without this order,
  {country} would have had {v} victims by day {day} instead of {w}", and any disease-mode counterpart) are reworded:
  "In one replay
  without this order, {country} had {v} victims by day {day}, against {w} in this run. One replay differs by luck as well
  as by the order, so this alone does not show what the order did." This is wording only and leaves the exercise concept
  as it is (§1.4); exercise.test, U10-8 and P11-X6 list it (§4.3).
- **ER-13:** the field reads "Paste another cell's record (up to 6)" with "Add record"; a pasted plan is refused as
  "That is a plan; paste a finished record"; the comparison is a side-by-side table (victims, airports closed, borders
  closed, went public, decisions by week) headed by home, cell kind and order (D20).

#### 2.2.5 "Was it luck?" and the end card's outcomes

**Findings:** DM-2 (major), DM-6, DM-7 (minor), ZM-7, RS-13 (polish). **Decisions:** D20 (RS-13).
- **DM-2:** disease mode's "Was it luck?" uses the end card's three outcomes: Contained, Epidemic over, and Still spreading
  at day 730. The engine's single "contained" type is split by the end card's own rule (`endTitle`, app.js:5807, using
  `PGK.CONTAINED_FRAC` of the world ever infected), from the `everInfectedFrac` each replay already keeps. The headline
  uses the run's own outcome and counts, not percentages ("0 of 10 replays were contained, like this one"), and the
  blurb says what is replayed ("Replay from day 0 ten times with different luck, making your changes and orders on the
  same days"; "eight" on phones). Zombie mode uses its end card's names too
  ("The dead are gone" is no longer counted as Contained). This zombie-mode part goes slightly beyond DM-2 and is
  flagged in §0 point 3; the zombie odds checks it moves are changed checks (§4.3).
- **DM-6:** the "Still spreading. Day 730." card adds "Runs stop after two years (day 730); the disease was still
  spreading then."
- **DM-7:** "N of 202 countries reached" moves out from under DEATHS; both peaks are named ("Peak infected now", "Peak
  ill"); a rounded rate of 0 in Hardest hit reads "<1 death per 100,000".
- **ZM-7:** one line under the outcome strip defines Fell, Long night and Contained, reusing the guide's wording.
- **RS-13:** phones keep 8 futures and say "8 futures on this device, to keep it fast".

### 2.3 Projector safety

**Findings:** ER-1 (major), ER-2 (minor). **Decisions:** D13 (a), D20 (ER-2).
- **ER-1:** when a saved exercise record decodes on load, the page opens on a neutral full-page cover, "Exercise paused
  (week 5). Resume / Discard". No demo is started or drawn until Discard. Today `init()` starts the demo under the resume
  banner, so the room sees the true map and "Began in Brazil · Sprinter". The cover also defers `loadFromHash`: a
  scenario code in the URL (a bookmark, or the exercise's own scenario) loads only after Discard, and Resume adopts the
  exercise's run and clears the hash, as `exEnter` does. So no run is built and no origin is announced under the cover.
  This amends SPEC §6 step 1. The leak scan (U10-7) runs on the reloaded page.
- **ER-2:** the armed labels say what to do: "Blank the projector, then press again to show the truth" (Truth now, Run
  sheet). New inject stays one press, since its sheet holds no simulation truth (D20).

### 2.4 The facilitator's workflow

#### 2.4.1 Finding and understanding exercises

**Findings:** EP-1 (major), ZM-10, EP-7 (minor). **Decisions:** D20 (EP-7).
- **EP-1 (built in stage 1, with the drawer):** in New outbreak, after Fog of war: "Any of the five can also run as a
  tabletop exercise" and one line, "Plan timed news and decisions, pause each week for the group to decide, then reveal
  the truth and keep a record." Activating it scrolls the drawer to the Tabletop exercise block and focuses "Plan an
  exercise"; the drawer stays open (E29). The block keeps its place after Start and its pinned text (U10-B, U10-1). The
  Ready state also offers "Plan an exercise with this outbreak" (§2.1). New texts are ZExercise keys (U10-13), hidden
  when ZExercise is not loaded. D adds these few keys to `src/exercise.js` in stage 1; they follow P10-2's rules (used
  by the page; Arabic plural forms for plural keys; no "zombie" or "region" in values).
- **ZM-10:** fixed by the line above, which is now the first thing a visitor reads about exercises.
- **EP-7 (D20):** a short "How an exercise works" at the top of the planner (plan, briefing, weekly turns, reveal, report)
  with a glossary (cell, inject, lead, Announced and Silent, truth flag, audience). "Silent" is explained ("hides this
  inject's own line; any public news it causes still appears"); the truth flag is hidden where it does not apply (Imported
  cases, World posture); the optional Text box gets a hint; under each inject kind, "The room will see: …".

#### 2.4.2 The planner's drafts, errors and warnings

**Findings:** EP-2, EP-4, EP-6 (major), EP-3, EP-11, EP-12 (minor), EP-15 (polish). **Decisions:** D16 (a).
- **EP-2:** the planner keeps a draft while the page is open and restores it on reopening. Closing a changed plan by the
  close button or Esc asks first ("Discard this plan?", two presses). Esc does nothing while focus is in a text field. A
  visit to New outbreak from step 1 returns to the plan.
- **EP-3:** choosing World posture fills its Setting at once with the lever's current value; the second list gets the
  visible label "New setting"; a stale error clears once the form is valid.
- **EP-4:** each field is checked where it is: `aria-invalid`, a red border and a message under it ("Inject 3 (News, week
  2): write the news text"). The same message shows beside Rehearse when it cannot run, and step 7 lists every problem as
  a link to its field. ZExercise's refusal details are mapped to fields.
- **EP-6:** Rehearse warnings get a block of their own, "Check before you run: …", each with its fix (Find a scenario, or
  shorten the weeks), repeated in step 7 and at Start. The orange "Not available for this cell." becomes a neutral
  explanation.
- **EP-11:** every inject's country list starts with an empty "Choose a country" and is checked; Imported cases and
  Silence spotlight default to the home.
- **EP-12:** when "Weeks to play" shrinks, each inject keeps its week and is flagged "Outside the exercise (week 8 of 3)";
  Copy and Start stay blocked, with the field's message, until it is fixed.
- **EP-15:** refusals say what was pasted ("This plan was changed after it was copied. Copy it again from the planner.";
  "That is a scenario code: use it in step 1 of Plan an exercise."). "Record" and "Save record" are never used for a plan.

#### 2.4.3 A turn's steps and the facilitator panel

**Findings:** ER-3 (major), ER-4, ER-9, ER-15, ER-16 (minor), RS-10 (polish). **Decisions:** D14 (a).
- **ER-3:** a compact turn strip at the desk header (1 Injects (n due), 2 Decide, 3 Commit, 4 Play) marks the current
  step. Play needs a second press when scheduled injects are due ("1 inject not issued: it will be held over. Press again
  to play"; D14). A warning shows when "Weeks in this turn" would hold scheduled injects over. The facilitator's turn
  controls become a sticky bar beside the desk (today they start at y 1,016 at 1440×900 and 993 at 1280×720).
- **ER-4:** the desk tabs show per-team counts ("Health ministry / 2"), and a cell-wide summary of staged decisions by team
  sits above Commit.
- **ER-9:** each facilitator action shows a visible line ("Issued to Health ministry: …"; safe, since the room sees it
  anyway); Copy buttons read "Copied" briefly; saved notes are listed with their week.
- **ER-15:** End now's armed label names what will be lost: "Press again to end: 1 staged decision will not be
  committed".
- **ER-16:** the session clock starts at 0:00 for a new session. Today `exBegin` builds the new record's meta while
  `ex.t0` still holds the previous session's start; `ex.t0` is reset on Leave.
- **RS-10:** on narrow screens the facilitator panel comes straight after the desk, with a jump link from the desk header,
  and the desk tabs no longer wrap onto three rows.

#### 2.4.4 The desk's content and wording

**Findings:** ER-6 (major), ER-5, ER-14 (minor), ER-17 (polish).
- **ER-6:** the Border and aviation brief gains "Your airports" and "Your borders" rows: their current official state and
  since when, taken from the public state, never the truth. The Decide form shows "Currently: closed by standing policy
  since day 35". The debrief prompt uses the effective closure day, or says the order was already in force (exercise.js
  `brief()`, `prompts()`).
- **ER-5:** a reason chip counts as a reason everywhere. The staged list, the Log and the report show "Reason: Precaution"
  with the confidence; "No reason recorded" appears only with neither text nor chips. The commit already accepts chips
  (D11 of package 10).
- **ER-14:** briefing card 2 reads "The facilitator has not told you where the outbreak began or what strain it is; you
  will learn what the news and official figures show." A Briefing button joins the desk header after Begin week 1 and
  after Resume, and the objectives show on the desk.
- **ER-17** (the 7 of 8 items that reproduced): duplicate role names hidden; each form opens on its first available
  decision; request countries start blank; a neutral colour for "Decisions are staged only before the commit."; "An
  answer or inject followed the commit: decisions stand"; Truth now lists each country once and labels its fields ("First
  infection: not yet"); "1 true victim"; reason chips suited to the cell type; a shorter request label ("Foreign affairs
  asks Brazil to ground flights").

#### 2.4.5 The projector view

**Findings:** ER-8 (major), ER-10 (minor). **Decisions:** D15 (a).
- **ER-8:** a "Large text (projector)" switch in the facilitator panel (D15) enlarges the desk, the reveal and the report:
  labels at least 18 px, figures at least 32 px, a wider desk, secondary panels hidden. The reveal gets a large reported
  against true pair for the world and the home, with "Show the true map" and "Open the after-action report" pinned at its
  top (today they are below the fold even at 1440×900).
- **ER-10:** during exercises the legend is collapsible (§2.6.2), the home country is outlined and labelled ("You:
  Argentina"), and a Country cell's map zooms to its region by default.

### 2.5 Setting up during a run

**Findings:** ZM-3, ZM-4 (major), RS-3 (minor). **Decisions:** D9 (a), D10 (a), D20 (RS-3).
- **ZM-3 (D9 (a)):** in your own run, "Start a … outbreak here" opens New outbreak with that country as patient zero
  (default region), the run paused and the phone sheet closed first. Nothing is replaced until Start; Esc cancels. The
  label is unchanged (terms.test 900-921). `aria-haspopup="dialog"` and a secondary style are set **outside**
  `renderStart`, because terms.test evaluates that function's source with stubs. In the demo it still starts your run
  with one press and leads the panel (smoke 345–360), but the run opens in Ready (§2.1 C). Smoke 345–360 asserts only
  that the run is paused or at day 3 or less, so Ready keeps it (G0 confirms).
- **ZM-4 (D10 (a)):** in the markup, `#response` moves above `#country` and below the end card, so the rail reads
  `#ex-desk`, the end card, `#response`, `#country`, then the dispatches. The end card and its reveal stay on top (FW-2,
  RS-2), and the order on screen is the order in the page. G0 lists the build.test and smoke checks that pin the rail's
  order (U10-B pins `#ex-desk` first; U7-B the route box).
  While a country is open on desktop, projector and tablet, the World response folds to one line ("World response: ×1 ·
  ×1.5 · Fortress · Off [Adjust]"), and Adjust opens it in place. At every width, the phone's country sheet included,
  the country's Ground flights, Seal borders and note move directly under its name and figures, so a tapped country's
  two orders are in view without scrolling. The tablet grid is remapped to match. The hover tooltip hides once the panel
  opens.
  `#ex-desk` stays first in `#rail` (U10-B), and the route box keeps its place (U7-B).
- **RS-3:** the phone country sheet gets a pause button in its header and leaves the top of the map in view. On tablets a
  country tap scrolls only far enough to show the panel's header and moves focus to `#cp-name`.

### 2.6 Minor and polish items, by screen

#### 2.6.1 Timeline, scrubber and speed

**Findings:** ZM-5, RS-8 (minor), DM-15, RS-9, ZM-16 (polish).
- **ZM-5:** the log-scale lines (Zombies and Bitten; Ill, Incubating and Needing hospital care) get their own band, so
  they are not drawn over the humans area. Bitten and Incubating get a colour that contrasts with the humans fill (today
  both are rgb(70,151,228)). The ghost's value is labelled at the visible right edge.
- **DM-15:** end labels stay inside the plot and never collide. Every "(log)" becomes one axis note, for example "right
  scale: people, ×1,000 per step".
- **RS-9:** on narrow screens the ghost caption goes below the chart, and the lowest-priority label is dropped when labels
  collide.
- **RS-8:** while viewing the past, the transport shows "−1 day" and "+1 day" buttons, since touch has no arrow keys.
- **ZM-16:** speeds are labelled by pace ("2 / 5 / 15 days a second"); the 1, 2, 3 keys and the radio group stay.

#### 2.6.2 Map and legend

**Findings:** ZM-6, DM-3, DM-8 (minor), DM-13 (polish).
- **ZM-6:** wider lightness steps between Trace and Spreading; Collapsed gets its own fill, and hatching stays for Fallen,
  in all three theme blocks, with the colour-vision check re-run. The legend's Key toggle shows at every width, with the
  status ramp shown and the marks folded by default.
- **DM-3:** countries under a stay-at-home order are marked on the map (a hatched outline or a small mark), with a legend
  item "Stay-at-home order in force" and a count in a tile's sub-line. In fog the mark comes only from the official
  LOCKDOWN public status (an announced order), so no truth leaks; U14-22 runs the leak scans on the marks at G4 (DM-3
  is built in stage 4, after U14-11's gate).
- **DM-8:** in disease mode "Show ever infected" gets a None class and finer low bins (<0.1%, 0.1–1%, 1–5%, 5–20%,
  20%+), and the button's label changes while it is on.
- **DM-13:** the stage thresholds become visible and focusable (one line per stage, or a legend popover), and the fog
  legend's title becomes "Stage, from reported cases".

#### 2.6.3 Leaderboard and dispatches

**Findings:** ZM-14, ZM-15, DM-12, FW-14 (polish).
- **ZM-14:** dispatch links become inline (or each item and its separator stay together), so ";" and "the" never start a
  line.
- **ZM-15:** the board re-sorts at most once per simulated week, or fades instead of moving, and countries with 0% lost
  are left out of Hardest hit ("N countries hit so far").
- **DM-12 and FW-14:** below 0.1% the board shows "per million" instead of long decimals, on one line; the mini-bars use a
  rank-relative scale so they are never empty; fog says "reported cases". This also settles SPEC B.1 item 33.

#### 2.6.4 The reveal's gap list

**Findings:** FW-6, FW-7 (minor), FW-8, FW-12, DM-14 (polish).
- **FW-6:** when reported cases equal reported dead, the rows merge, or the list adds "Every reported death is also
  counted as a case" (tooltips: "Reported cases (deaths included)").
- **FW-7:** the countries behind "1 country was hit but never reported a case" and "N countries stopped reporting" are
  named (behind "Show which" when there are many), and every country in the reveal is a button that opens its panel.
  `obs.reveal()` returns only counts for these two (official.js 478-514), and its "never reported" test uses the truth
  (`firstDay`, `annDay`, `detectDay`). So after the end, when the truth is public, the page applies `reveal()`'s own tests
  to the sim's truth to name the countries, and checks the names against `reveal()`'s counts. If they differ, only the
  counts are shown. Nothing is named before the end. U10-8 ("the reveal equals `obs.reveal()` on the end day") must
  still hold.
- **FW-8:** one lateness line, for example the median days from a country's first true case to its first report.
- **FW-12 and DM-14:** the disease definition is stated once ("reported cases include imported ones; true infections are
  those acquired there"), then the zombie row format is used ("Nigeria: 18.8M reported, 142M in truth (7.6×)"), as a small
  two-column table. The cover-up item starts with a capital (`nameStart()`, not `nameIn()`).

#### 2.6.5 Disease set-up wording

**Findings:** DM-4, DM-5, DM-9 (minor). **Decisions:** D20 (DM-5).
- **DM-4:** the Derived line becomes a short labelled list ("Infected, not yet infectious: 2.6 days", "Infectious before
  symptoms: 2.6 days (44% of all spread)", …). "Deaths per person with symptoms (case fatality): 0.825%" gets a one-line
  note on why it is higher than deaths per infection; "latent" is defined or dropped.
- **DM-5:** the Stay-at-home lever shows its four levels (tick labels) and a one-line meaning of each. On the run's
  panel (stage 4): the tick labels with their thresholds, and the meanings. In the drawer (built in stage 1 with the
  drawer, §2.1 B, so the fit is measured with it): the tick labels inside the lever's 44 px row, and the four meanings
  listed together inside the folded "Why this level?" after the last lever, never as per-level help (§1.5 rule 10). "On
  the count" keeps its name (D20); the level names are `PG_ORDER_LABELS` in the frozen engine. The preset-specific notes
  are not edited (some are K4 surfaces).
- **DM-9:** the impossible-value message shows next to the slider at fault and above the pinned Start, with
  `role="alert"` and `aria-invalid` on the slider; the disabled Start no longer covers text.

#### 2.6.6 The planner's timing, review, saving and layout

**Findings:** EP-5, EP-8, EP-9, EP-10, EP-13, EP-14 (minor), EP-16, RS-14 (polish). **Decisions:** D20 (EP-9, EP-10).
- **EP-5:** after a rehearsal, each Week option shows its days ("Week 8 / days 125–131"), a short week-by-week list of
  rehearsal events appears, and injects are sorted by week.
- **EP-8:** step 7 becomes a structured summary (scenario, cell and home, start day or "Rehearse to compute", weeks,
  disclosure, injects by week, warnings), laid out so "day 76 / 7 injects" never reads "day 767"; the run sheet can be
  printed.
- **EP-9:** Copy plan shows "Copied". Save plan writes a `.txt` file through `exSaveFile`, and "Open a plan or record"
  gets a file picker (FileReader; works offline). The copied text does not change (D20).
- **EP-10:** the home starts blank ("Choose a country", D20). When home equals origin, step 2 says so, and Find a scenario
  gives a fitting message.
- **EP-13:** Find a scenario marks or leaves out the current seed, shows each candidate's start day, arrival, detection
  and end, keeps the view on step 4 after "Use seed" and announces the change.
- **EP-14:** the field of the start rule not chosen is disabled, or typing a start day selects "On a chosen day".
- **EP-16 and RS-14:** radio and checkbox pairs that run together are stacked; the code box shows only when "paste a
  scenario code" is chosen; the Open result's FACILITATOR ONLY stamp becomes a banner above the result; the planner and
  the desk's Reasons reuse the drawer's card-style options (44 px rows on touch, theme colours).

#### 2.6.7 Tablet header and touch targets

**Findings:** RS-6, RS-7 (minor).
- **RS-6:** up to about 820 px wide, the fog and exercise stamps take their own row under the logo (as the disease stamp
  already does), or the header buttons wrap instead of overlapping. This also fixes the DEMO stamp drawn over "How it
  works" with demo plus fog.
- **RS-7:** `@media (pointer: coarse)` gives the phone's 44 px minimum, at every width, to the transport, the header
  buttons, region chips, Fog of war, slider thumbs and tracks, and close buttons. The New outbreak drawer's controls get
  these sizes in stage 1 (§2.1 B), so the drawer's fit is measured with them; U14-1 and U14-2 run again at G4.

#### 2.6.8 Help popover, guide button and dismissal

**Findings:** RS-5, RS-11 (minor), RS-12 (polish). **Decisions:** D20 (RS-5).
- **RS-5:** a transparent cover catches a click or tap outside the open help popover or New outbreak, which only closes
  it. A map tap never opens the country panel behind the drawer. The drawer's cover is built in stage 1 with the drawer
  (§2.1 B, U14-8); stage 4 builds the help popover's (U14-26).
- **RS-11:** on touch, "How the simulation works" and the data sources come first in the "?" popover, the shortcut list
  is folded, and a 44 px close button is added.
- **RS-12:** the guide button has one name at every width ("How it works"), in the help link and for shortcut G.

#### 2.6.9 Deferred

- **DM-11** (minor): the disease-mode intended-use paragraph says "Unlike the fictional virus above …" when no virus has
  been introduced. Its source line is withheld by the filter (a held-out-name or K4 line), and the README calls the
  appended sentence deliberate. **Deferred** (D18 (a)) and recorded as a known limit in SPEC B.1. It is eased in part:
  the new disease paragraph of §2.1 A sits just before it and names "the fictional virus of the demo", without touching
  the withheld line.
- **RS-1** (not reproduced; the checker's severity: none) is not a surviving finding and is not planned.

### 2.7 Coverage

Every surviving finding appears once. Severity and verdict are the checker's.

| Finding | Severity | Verdict | Unit |
|---|---|---|---|
| ZM-1 | major | confirmed | 2.2.1 Result sentence |
| ZM-2 | major | confirmed | 2.1 Choose, set, start |
| ZM-3 | major | confirmed | 2.5 Setup in a run |
| ZM-4 | major | confirmed | 2.5 Setup in a run |
| ZM-5 | minor | confirmed | 2.6.1 Timeline |
| ZM-6 | minor | partly | 2.6.2 Map and legend |
| ZM-7 | polish | partly | 2.2.5 Was it luck? |
| ZM-8 | minor | confirmed | 2.2.1 Result sentence |
| ZM-9 | minor | confirmed | 2.1 Choose, set, start |
| ZM-10 | minor | partly | 2.4.1 Exercise entry |
| ZM-11 | minor | partly | 2.1 Choose, set, start |
| ZM-12 | minor | confirmed | 2.1 Choose, set, start |
| ZM-13 | minor | partly | 2.2.3 The reveal |
| ZM-14 | polish | confirmed | 2.6.3 Board, dispatches |
| ZM-15 | polish | confirmed | 2.6.3 Board, dispatches |
| ZM-16 | polish | confirmed | 2.6.1 Timeline |
| DM-1 | major | confirmed | 2.1 Choose, set, start |
| DM-2 | major | confirmed | 2.2.5 Was it luck? |
| DM-3 | minor | confirmed | 2.6.2 Map and legend |
| DM-4 | minor | confirmed | 2.6.5 Disease setup |
| DM-5 | minor | confirmed | 2.6.5 Disease setup |
| DM-6 | minor | confirmed | 2.2.5 Was it luck? |
| DM-7 | minor | confirmed | 2.2.5 Was it luck? |
| DM-8 | minor | confirmed | 2.6.2 Map and legend |
| DM-9 | minor | partly | 2.6.5 Disease setup |
| DM-10 | minor | confirmed | 2.1 Choose, set, start |
| DM-11 | minor | confirmed | Deferred (2.6.9); eased in part by 2.1 A |
| DM-12 | polish | confirmed | 2.6.3 Board, dispatches |
| DM-13 | polish | partly | 2.6.2 Map and legend |
| DM-14 | polish | confirmed | 2.6.4 Gap list |
| DM-15 | polish | confirmed | 2.6.1 Timeline |
| DM-16 | polish | partly | 2.1 Choose, set, start |
| FW-1 | major | confirmed | 2.2.2 Fog labels |
| FW-2 | major | confirmed | 2.2.3 The reveal |
| FW-3 | minor | partly | 2.2.2 Fog labels |
| FW-4 | minor | confirmed | 2.2.3 The reveal |
| FW-5 | polish | partly | 2.2.2 Fog labels |
| FW-6 | minor | confirmed | 2.6.4 Gap list |
| FW-7 | minor | confirmed | 2.6.4 Gap list |
| FW-8 | polish | partly | 2.6.4 Gap list |
| FW-9 | minor | confirmed | 2.2.3 The reveal |
| FW-10 | minor | confirmed | 2.2.2 Fog labels |
| FW-11 | minor | confirmed | 2.1 Choose, set, start |
| FW-12 | polish | confirmed | 2.6.4 Gap list |
| FW-13 | polish | confirmed | 2.2.2 Fog labels |
| FW-14 | polish | confirmed | 2.6.3 Board, dispatches |
| EP-1 | major | confirmed | 2.4.1 Exercise entry |
| EP-2 | major | confirmed | 2.4.2 Planner checks |
| EP-3 | minor | partly | 2.4.2 Planner checks |
| EP-4 | major | confirmed | 2.4.2 Planner checks |
| EP-5 | minor | confirmed | 2.6.6 Planner details |
| EP-6 | major | confirmed | 2.4.2 Planner checks |
| EP-7 | minor | partly | 2.4.1 Exercise entry |
| EP-8 | minor | confirmed | 2.6.6 Planner details |
| EP-9 | minor | confirmed | 2.6.6 Planner details |
| EP-10 | minor | confirmed | 2.6.6 Planner details |
| EP-11 | minor | confirmed | 2.4.2 Planner checks |
| EP-12 | minor | confirmed | 2.4.2 Planner checks |
| EP-13 | minor | confirmed | 2.6.6 Planner details |
| EP-14 | minor | confirmed | 2.6.6 Planner details |
| EP-15 | polish | confirmed | 2.4.2 Planner checks |
| EP-16 | polish | confirmed | 2.6.6 Planner details |
| ER-1 | major | confirmed | 2.3 Projector safety |
| ER-2 | minor | partly | 2.3 Projector safety |
| ER-3 | major | confirmed | 2.4.3 Turn and panel |
| ER-4 | minor | confirmed | 2.4.3 Turn and panel |
| ER-5 | minor | confirmed | 2.4.4 Desk content |
| ER-6 | major | confirmed | 2.4.4 Desk content |
| ER-7 | major | confirmed | 2.2.4 Exercise report |
| ER-8 | major | confirmed | 2.4.5 Projector view |
| ER-9 | minor | partly | 2.4.3 Turn and panel |
| ER-10 | minor | confirmed | 2.4.5 Projector view |
| ER-11 | minor | confirmed | 2.2.4 Exercise report |
| ER-12 | minor | partly | 2.2.4 Exercise report |
| ER-13 | minor | confirmed | 2.2.4 Exercise report |
| ER-14 | minor | partly | 2.4.4 Desk content |
| ER-15 | minor | confirmed | 2.4.3 Turn and panel |
| ER-16 | minor | confirmed | 2.4.3 Turn and panel |
| ER-17 | polish | partly | 2.4.4 Desk content |
| RS-1 | none | not reproduced | Excluded (not reproduced) |
| RS-2 | major | confirmed | 2.2.3 The reveal |
| RS-3 | minor | confirmed | 2.5 Setup in a run |
| RS-4 | minor | confirmed | 2.1 Choose, set, start |
| RS-5 | minor | confirmed | 2.6.8 Help, dismissal |
| RS-6 | minor | confirmed | 2.6.7 Tablet and touch |
| RS-7 | minor | confirmed | 2.6.7 Tablet and touch |
| RS-8 | minor | confirmed | 2.6.1 Timeline |
| RS-9 | polish | partly | 2.6.1 Timeline |
| RS-10 | polish | partly | 2.4.3 Turn and panel |
| RS-11 | minor | confirmed | 2.6.8 Help, dismissal |
| RS-12 | polish | confirmed | 2.6.8 Help, dismissal |
| RS-13 | polish | confirmed | 2.2.5 Was it luck? |
| RS-14 | polish | confirmed | 2.6.6 Planner details |

Counts: 93 findings; 92 surviving (18 major, 52 minor, 22 polish); 91 planned in §2.1 to §2.6.8; 1 deferred (DM-11);
RS-1 excluded as not reproduced.

---

## 3. Spec, README, CHANGELOG and the citation ledger

### 3.1 SPEC (owner S)

- **A39, "Package 14: UX"** (new, after A38): the user's answers quoted; D1 to D20 with their answers; after a failure:
  no. It records:
  - the five-simulation chooser, the banner and the run label;
  - the World response at the start, the Ready state and the day-0 rule (a day-0 change rebuilds the run; it updates
    `run.params0` and the hash);
  - the carry-over rule and the source line;
  - day-0 country orders: kept by Replay and New seed in the page session, not in codes;
  - the result sentence's method (D3, D8) with its two templates, the common day, the slow-engine fallback (keyed on
    the probe's verdict and the first pair's time), the compute-time cap and the pressed check, how often the cap fired
    under 4× CPU throttling, and the "Was it luck?" change log;
  - that D3's rule (5 pairs, 1 point) was set from §2.2.1's zombie experiments only, that counting a change of outcome
    as a move (for futures that end early) was added by the final review without any measurement, and that no number in
    package 14 was chosen with reference to realism or held-out results;
  - the page writes the six random-stream members on copies only, never on the live run, and leaves `_knSeed` and
    `_knOff` shared, so the spread is slightly understated (§3.7 amended to say both);
  - the demo's quick start opening Ready, and the Ready cue's Set below 1,100 px;
  - every changed and step-only changed check of §4.3 (P11-X6 with its strict and changed parts), and every expected
    failure of §5.2, by name;
  - whether the smoke's exact checks run Chrome under A24's flag, and why (§4.1);
  - the sizes measured at acceptance, the held-out handling and the exposure entries;
  - the answers to §0.1's open questions, and any known limit they leave (for example phones under about 760 px tall);
  - the release as v15 once the user approves.
  A39 names no held-out preset (§1.5 rule 9).
- **Sections updated in place:** §0.2 (the new `test/p14.test.mjs`); §3.7; §3.9 and §3.10 (any public ZExercise or
  ZTerms member a stage reports); §5.3 (DOM skeleton: new ids); §5.6 (New outbreak, the World response, the result
  sentence, "Was it luck?", the end card); §5.7 (controls, keyboard, the drawer's pause); §5.8 (the guide's "What this
  is"); §5.9 (frozen figures, the fog note, the reveal's placement and toggle; no reporting rule changes); §5.10 (the
  planner, the desk, the turn strip, the two-press list gains Play with due injects, the reload cover with its deferred
  code load, the fog lock after the reveal, the projector switch); §5.11 (disease mode in the page); §5.12
  (accessibility); §6 (the default state: step 1's reload cover, and §6.5's demo strain in the form); §7.1 (the new node
  tests, P14-1 to P14-6); §7.6 (the U14 smoke checks, the new count and any smoke flag a stage reports); §7.7 (the
  paired-futures budget); §8 (package 14's acceptance list, pointing to §6 of this plan); B.1 (items 33 and 34 settled;
  DM-11, eased in part, the review's untested browsers, and the paired futures on the two held-out presets, never timed,
  added); B.2 (the exercise report's one-run counterfactuals, now reworded, with paired replays as the open choice).
- **How S reads and edits SPEC.** By section, through the printer only. The K4-bearing lines of §1.5 rule 7 (in §5.3,
  §5.11, §7.6, B.1 and B.2) are edited only by in-memory scripts that never print a flagged line.
- **Not changed:** §3.6 (scenario codes) and every model section (§2).
- `tools/spec-check.mjs`: `["A39", "ux"]` added to `DECISION_RECORDS` on its existing line, with its comment extended.

### 3.2 README (owner I)

- **A new final section,** "## The UX package (package 14)", after line 1295: what changed for users, the five
  simulations, setting the World response before the start, Ready and the day-0 rule, the result sentence, the tests and
  the known limits (including any that §0.1's answers leave, such as phones under about 760 px tall).
- **In place, before line 1192 (no line inserted or removed):** line 3 and line 5 (the opening, to name the five
  simulations and the World response at the start), and the smoke's list and count (lines 53 and 55). Exercise-mode lines
  (669–827) and fog lines (598–637) only where a sentence would become false.
- Lines 64–493 and 961–1009 are never printed or edited. README is read through the printer, by section. The K4 lines
  (830, 832, 1024, 1058) and the two lines in 598–637 that name a held-out preset are edited, if at all, only by an
  in-memory script that never prints them.
- The new section names no held-out preset: it says "the zombie outbreak and four illustrative disease presets"
  (§1.5 rule 9).
- Because D13-11 hashes lines 1–1191 apart from its in-place list (5, 20, 507, 523, 553, 1128, 1175), the fixture
  `test/fixtures/p13-readme.json` is refreshed (its hash recomputed) by a script that prints numbers only, as A38's
  release did, and the protected ranges' hashes are checked unchanged. This is a changed check (§4.3).
- **I's brief for new text.** New text in README (after package 13's heading), `CHANGELOG.md`, `docs/methods.md` and
  `docs/facilitator-guide.md` counts as package 13 text for D13-2, D13-4, D13-5, D13-9, D13-10 and D13-13: its links
  resolve, its SPEC citations hit existing headings (A39 exists from stage 6), and it makes no claim of WCAG compliance,
  validation or forecasting beyond the allow-listed negations.

### 3.3 CHANGELOG and other documents (owner I)

- **`CHANGELOG.md`:** a new entry at the top, "[v15]: package 14, UX", in the file's own style: what changed for users;
  for the model, unchanged (with the hashes); for the data, unchanged; for validation, no realism or held-out measurement,
  and the held-out rows were not measured. It says plainly that the result sentence and "Was it luck?" now report
  differently while the engine's results are unchanged.
- **`docs/facilitator-guide.md`:** steps that name changed controls (the exercise entry, the planner's drafts, Save plan,
  the turn strip, the projector switch, the reload cover).
- **`docs/accessibility.md`:** the new states and controls, with their results.
- **`docs/offline.md`:** the slow-engine sentences (lines 135 and 192–195) gain the paired futures' fallback (keyed on
  the probe's verdict, with the fragment relying on the first pair's timing and the cap) and the cap (§2.2.1). D13-11
  pins this file (228 lines) apart from its in-place list `[40]`, held in the fixture. So the edit is made in place,
  keeping 228 lines (no line added or removed), and the fixture's `offline.inPlace` becomes `[40, 135, 192, 193, 194,
  195]`, refreshed by a script that prints numbers only. D13-11 is a changed check for those lines only (§4.3); its test
  file does not change.
- **`docs/methods.md`:** I reads its sentences on the result sentence, the ghost line, "Was it luck?" and New outbreak
  (through the printer) and corrects any that package 14 makes false or incomplete, including the shared reporting-noise
  caveat of §2.2.1.
- **The `src/exercise.js` citations.** `CHANGELOG.md:110`, `NOTICE.md:280` and `docs/methods.md:17` cite
  `src/exercise.js:42`; `docs/methods.md:22` cites `:1439`. Rule for every builder: no line is added to or removed from
  `src/exercise.js` above line 44; new keys go into `STRINGS` (from line 836). Then `:42` never moves and `NOTICE.md`
  stays untouched, and only `docs/methods.md:22` needs re-pointing: I, its owner, re-points it in stage 6 after its other
  edits. Until then D13-3 is an expected failure (§5.2). If the rule cannot hold, the stage stops, and `NOTICE.md` is
  added to §1.1 as "re-point only" before it goes on.
- The docs tests (D13) must pass at G6.

### 3.4 The guide's protected ranges

The guide's realism text in `src/app.js` stays untouched, and so does every line the filter withholds. The guide changes
in this plan ("What this is", §2.1) lie outside the ranges. **If a fix turns out to need text inside a protected range, or
a withheld line, the builder stops and the orchestrator asks the user** (§6.2). DM-11 is the known case (D18).

### 3.5 The citation ledger (owner S)

`tools/spec-cite-ledger.json` cites lines in `src/app.js` (46 entries on 44 lines: 32 chosen, 13 rewrite, 1 history),
`tools/smoke.mjs` (20 on 17), `test/build.test.mjs` (15 on 13), `src/styles.css` (2) and `README.md` (43). spec-check
item 8 checks every entry of every kind, so every one is re-pointed, not only the chosen ones. Package 14 moves lines in
all but the README. After every page file is final (after the re-check's fixes in stage 5), S re-points in stage 6 by
package 7's method (A28 U3): entries mapped through `git diff -U0`, text equality required, only `line` values changed.
Never by trial. Before any re-run the ledger is restored from the plan commit.

**Cited lines are not edited.** At G0, I hands each builder the cited line numbers of its files (numbers only), with the
rule: never edit or delete a cited line; if one must change (several sit in code this plan rewrites, such as
`initSetup`'s "Start in", the code encoder, the odds code DM-2 changes and the lines above the standfirst count), keep
its citation text whole on one line and report it. Such an entry is re-pointed to the single line in its hunk that
carries the entry's text (`e.new`); if there is none, or more than one, the package stops (§6.2).

Held-out handling of the re-point:
- The 4 `src/app.js` entries inside the protected ranges, any entry within 10 lines of a range or on a withheld line,
  and the README entries in 64–493 and 961–1009, are handled in memory only.
- The script prints only `file:old->new` for files that are not held out, plus counts. It never prints text on a
  mismatch (only the entry's number) and never prints a held-out file's name.
- Until the re-point, spec-check item 8 (and with it `test/spec.test.mjs` S-1) is an expected failure (§5.2), guarded by
  a count-only check that the failing entries lie only in the four files whose lines package 14 moves.

---

## 4. Tests

### 4.1 New smoke checks (owner: each stage's builder; block "Package 14 (SPEC §7.6)")

Checks use zombie codes and the COVID-19-like and 2009 H1N1-like presets only. SARS-like and Mpox-like options are checked
by presence, label and order only, never chosen by click or key (§1.5 rule 12's bounded keyboard walk), and labels are
compared with `ZSim.PATHOGEN.PRESETS[k].label` (`.label` only, never a whole preset object). Every P code below is
expected to be COVID-19-like (preset index 0). Each one, and every P code a builder writes later, is checked by §1.5
rule 12 before its first use; any that does not map to 0 or 1 is replaced. (In planning, `PATHOGEN.decode` returned
nothing for the two P1 codes of U14-14 and U14-22, so G0 must use the page's own code decoder.) The new checks print
their names and pass or fail only (§1.5 rule 13). Visibility checks read the `hidden` attribute or class state, never
computed style, since rule 14's K4-hiding CSS would make a computed-style check pass whatever the page does. The exact
equality checks (U14-4, U14-9, U14-10) are reported once on a mismatch and never re-run until they pass; G0 decides
whether the smoke's Chrome runs under A24's `--js-flags=--no-maglev-escape-analysis`, and A39 records why.

| Id | Unit | What it asserts |
|---|---|---|
| U14-1 | 2.1 | At 1440×900, 1280×720, 768×1024 with touch and 375×760 with touch, the drawer just opened, from the demo and in the worst case of §2.1 B: the heading "Simulation: choose 1 of 5", the zombie option and the four disease labels (equal to `ZSim.PATHOGEN.PRESETS[k].label` in `PRESET_ORDER`) as visible text with the stamp, the five numbered, all in view without scrolling; screen order equals DOM order; a preset click sets disease mode, the preset and a `/^P[12]-/` code; in zombie mode no preset is checked and no disease description shows (by `hidden` state), and the last preset returns with disease mode; the chooser's group name, the nested preset group and the five accessible names with "simulation k of 5"; Custom's "Back to" works. 375×667 measured for information. Run at G1 and again at G4 |
| U14-2 | 2.1 | Same sizes and states, both modes: every lever of "World response at the start" and Start in view; 1280×720 and 375×760 in disease mode with a split country measured by name; moving Military to ×1.5 and Travel to Fortress changes the code's digits; `#setup` holds no `rh-*` or `sh-orders` node and no per-level help text outside the folded "Why this level?"; Stay-at-home's four tick labels in its row. Run at G1 and again at G4 |
| U14-3 | 2.1 | Start gives Ready: day 0, paused after 2 s, "Ready · day 0 · press Play", focus on Play and Play in view at all four sizes, with and without reduced motion; `sim.params` equal the form's; no intervention event; no ghost; `#resp-result` empty; the hash equals the code; the panel shows the levels; the announcement names non-default levels; a keyboard step on a drawer lever followed at once by Start, and on a panel lever in Ready followed at once by Play, is in `run.params0`, the hash and the code. After the demo's quick start at 768×1024 and 375×760 with touch, the Ready cue's Set opens New outbreak for this run with every lever in view and focus on the first, and its Start reopens the outbreak in Ready with the new levels |
| U14-4 | 2.1 | Day 0: a panel change rebuilds the run: `run.params0`, hash and code updated, no DAY 0 dispatch; the same slider is still `document.activeElement`; after the rebuild no ghost, an empty `#resp-result`, the event cursor at 0, a fresh fog observer and `pgNote` figures for the new sim; a second page from the new hash equals it at day 30 (compared before any day-0 order, which the hash does not carry); then a day-0 Ground flights order is re-applied by Replay and by New seed and listed in the Ready note; a change at day 1 draws a ghost and Replay drops it; never in the demo or an exercise. From G2 to G4, each per-run cache of §2.1 C is checked after a rebuild, a Replay and a Start |
| U14-5 | 2.1 | Carry-over: each source line in turn (defaults; carried over; the demo's starting settings after a demo tweak, with the link naming the levels set; from the code; your changes); a mid-run change is not carried, and the link offers it; Reset gives the defaults, the status line and the code; in disease mode Reset restores the pre-selected Stay-at-home; a carried-over Stay-at-home level survives a preset choice, and a re-selection is announced on the status line; `localStorage` unchanged |
| U14-6 | 2.1 | Old codes: `Z1-ISL-5-7556225324512` loads with Cordons Off and is shown as `Z2-ISL-5-75562253245102`; a Z2, a Z3, a COVID-19-like P1 and a P2 code set the levers to their digits with "From the scenario code you loaded." |
| U14-7 | 2.1, 2.4.1 | The planner's "Use the outbreak set in New outbreak" takes the drawer's levels (its code equals the drawer's); the exercise link focuses "Plan an exercise" with the drawer open; U10-1's text and position unchanged |
| U14-8 | 2.1 | The banner and #demo-verb at 375 (Tap) and 1440 (Click); the banner's "1 of 5" text and its "Choose a simulation" button in the first view at 1440×900, 1280×720, 768×1024 and 375×760, and at most two lines on the phone; "Choose a simulation" opens the chooser with focus on the checked simulation; the run label in a zombie run, a COVID-19-like run, a custom strain ("Simulation 1 of 5: Zombie outbreak (fictional), custom strain") and a custom disease (no number, no preset name), with no banned word in the disease ones; the label outside the "Demo notice" region; hidden in an exercise; the masthead line at 1280 and 1440; opening New outbreak pauses your own run and closing leaves it paused; a click outside the drawer only closes it (RS-5's drawer cover) |
| U14-9 | 2.2.1 | Iceland's ban at day 20 on `Z2-BRA-YLWNIL-I02130A2045102`: not clear, with counts and range, in the pinned template; nationwide cordons: 5 of 5; a zombie change that causes containment, and a COVID-19-like change that ends the epidemic earlier, judged on the batch's common day; the waiting state; a newer change cancels the batch; under fog the result waits for the end; displayed figures always add up (the Mongolia case); the same run, and the same change after Replay, gives the same verdict; a scripted session with batches ends with the same history hash and events as the same session with batches switched off. The fallback: in the offline output with a slow engine forced (`window.ZedSlowOverride`), no batch starts, also after the notice is dismissed, and "Check against luck" shows; in both outputs a first pair slowed by a test hook stops the batch at once; a batch held past the cap says "not checked"; a pressed check held past 8 s still finishes, and Cancel stops it; a hidden tab pauses the batch. The 3 s budget is measured apart from this check, as U12-3 does (median of 3 on a quiet machine), and again under 4× CPU throttling for A39 |
| U14-10 | 2.2.1 | "Was it luck?" replays changes and orders on their days: the ZedDebug hook's replay of the log with `run.seed` reproduces the run's end; with no change after day 0 and no orders, every future's outcome and humans-left fraction equal today's |
| U14-11 | 2.2.2 | Demo at day 45 with fog: the United Kingdom's tooltip, panel and table say final report and frozen, with the contact-lost day the same after scrubbing back and forth and after a reload from the code; Lesotho says it has not reported; the fog note shows and dismisses; F, the button and the reveal toggle are announced within a second; the leak scans stay clean, extended to the new tooltip, panel and table strings (DM-3's marks are scanned by U14-22 at G4) |
| U14-12 | 2.2.3 | After fog runs (Shambler `Z2-BRA-1NEHR4T-75562253245102` to day 730, the demo to its end, a COVID-19-like run) at 1440×900, 1280×720, phone and tablet: the reveal summary and toggle in the first view; "In truth" labels; the toggle's label and the masthead stamp change; on phone and tablet the map comes into view; the true series are labelled in each mode's words ("Not infected (true)" and "Died (true)" in the COVID-19-like run) |
| U14-13 | 2.2.4 | The report chart has a title, y-axis values, week labels and a legend; 1 case is not drawn full height; the debrief bar after the reveal; fog unlocked only after it; the existing leave-one-out results shown in view beside their decisions, in the reworded one-replay sentence; the comparison table |
| U14-14 | 2.2.5 | `P1-CHN-URDBDW-B7962755A451012` to "Contained. Day 188.", then Run 10: a Contained category, counts ("0 of 10") and "like this one"; the day-730 card's two-year line; tile sub-lines and peaks; the phone's futures note |
| U14-15 | 2.3 | A mid-session reload shows the cover: no demo, no true map, no origin; Resume and the two-press Discard work; U10-7's leak scan on the reloaded page; a reload with a scenario code in the hash and a saved record builds no run and puts no origin in `#live` until Discard |
| U14-16 | 2.4.2, 2.6.6 | Esc and close on a changed plan ask first; the draft returns; World posture's Setting is filled at once; each EP-4 case shows its field message and one beside Rehearse; the warning block; a blank country is refused; weeks are kept; paste refusals; week labels after Rehearse; the step 7 summary; "Copied"; Save plan through U10-9's download harness; Open accepts a file |
| U14-17 | 2.4.3 | With a due inject, Play needs a second press; the weeks warning; the turn strip; tab counts; visible issue, copy and note feedback; End now's armed label; a second exercise in the same page starts at 0:00; the jump link on phone and tablet |
| U14-18 | 2.4.4 | The Border desk shows the home's airports and borders from the public state; the debrief prompt uses the effective day; chip-only reasons are not "No reason recorded"; the Briefing button |
| U14-19 | 2.4.5 | At 1280×720 with the projector switch: text and figure sizes; the reveal's actions in the first view; the legend does not cover the home; the home's label |
| U14-20 | 2.5 | In your own run at day 30, "Start a … outbreak here" on Kenya opens New outbreak with Kenya, the same sim object and day; Esc leaves the run; Start begins in Kenya; the demo's one-press start opens Ready. At 1440×900, 1280×720 and 768×1024 with touch, with India, the United States and Germany open: Ground flights and the World response bar in view; Adjust (and Set in Ready) opens the levers without page scroll. At 375×760 with touch, after the demo's quick start: a tapped country's Ground flights and Seal borders in view in the sheet without scrolling. Phone sheet: the pause button and the map's top in view |
| U14-21 | 2.6.1 | Labels never overlap at phone width and in disease mode at day 730; −1 and +1 day buttons reach every day on touch; speed labels; Bitten and Incubating contrast |
| U14-22 | 2.6.2 | Stage colours distinct and passing the colour-vision check in three themes; the legend folds at 1440 and 1280; on day 300 of `P1-CHN-TRAIN1-B7962755A451012` the countries the Table lists under stay-at-home are marked; under fog the marks pass U6-9's and U10-7's leak scans (DM-3's part of the leak scans, at G4); disease bins at day 200 |
| U14-23 | 2.6.3 | No overlapping board rows while playing at 3× (sampled); no 0% rows in Hardest hit; small shares per million on one line in zombie, disease and fog; no dispatch line starting with ";" |
| U14-24 | 2.6.4 | The named countries match `obs.reveal()`'s counts; gap rows open their country; the disease rows' compact format; no item starts in lower case |
| U14-25 | 2.6.5 | The derived list; the four Stay-at-home levels as tick labels on the panel and in the drawer's row, their meanings on the panel and in the drawer's "Why this level?", and no `sh-orders` node in `#setup`; the impossible-value error next to its slider, announced and not covered |
| U14-26 | 2.6.7, 2.6.8 | At 768×1024 with touch: every stamp fully visible; every control at least 44 px under `pointer: coarse`; an outside tap only closes; the help's close button on the phone; one guide name at 375, 768 and 1440 |
| U14-27 | 2.1 | The smaller §2.1 items: opened from the untouched demo, the form shows Brazil and Sprinter (ZM-9, D17); the tiles' denominators are explained in visible text (ZM-11); Fog of war's note (FW-11); zombie and disease keep separate starting sets (D6); the month hint in both modes (DM-10); the demo's quick start opens Ready (D2), and at 768×1024 and 375×760 with touch its Ready cue's Set brings every lever into view without manual scrolling |

Accessibility runs with them: axe scans of the new states in both modes (the two-column drawer, Ready, the folded bar,
the projector switch, the reload cover); 2.4.11 while tabbing through the drawer at 390 px and 320×256, and through the
desk with ER-3's sticky turn bar, ER-11's debrief bar, D10's folded bar and RS-3's sheet header at 1280×720 and 390 px;
axe's colour-contrast rule on the fog table with a dimmed cell in light, dark and forced colours; E21 at 320×256,
480×270, 390×300 and 1440×900 in both outputs; no sideways scroll at 320 and 390 px, with the phone overflow check
(8007-8020) extended to the new nodes (§4.3); forced-colours outlines on the chosen simulation; R-A's keyboard walk
through the chooser at G1 (group names, focus order against visual order, arrow keys bounded by §1.5 rule 12, Tab
between groups, the announcement on a preset choice). Axe output is kept to rule ids, impacts and selectors (§1.5 rule
14).

### 4.2 Unit tests (node; new file `test/p14.test.mjs`, at most 10 s alone)

Zombie Shambler and Sprinter, COVID-19-like and 2009 H1N1-like only.
- **P14-1, day 0.** What the page relies on: for each World response key, in both directions (Travel lowered and
  Stay-at-home set to Never included), a day-0 rebuild with the new starting levels equals a fresh start from the new
  `params0` and from the code it encodes, over 200 days (daily totals, statuses, the final state hash).
- **P14-2, codes.** Encode and decode round-trip every starting level in Z2, Z3, P1 and P2; Z1 decodes Cordons as Off;
  invalid codes stay refused.
- **P14-3, the wording rule.** The common-day comparison (ended futures held at their final figure), the rounding, the
  5-of-5 rule and both templates in both modes on fixed inputs (the page's pure helpers, evaluated from source as
  terms.test does with `renderStart`).
- **P14-4, luck.** In both modes: the paired futures are deterministic (same run, same pairs); the two sides of a pair
  share luck up to the change (D8); the rewritten streams differ by element and by pair; and the two sides share no
  array object.
- **P14-5, the change log.** Replaying a run's log with its own seed reproduces the run.
- **P14-6, outcomes.** DM-2's classification on fixed end states.

P14-1 and P14-2 run from G1; P14-3 to P14-6 from G2. P14-1, P14-4 and P14-5 run in a child process under A24's
`--no-maglev-escape-analysis`, asserting the flag line, as `test/identity.test.mjs` does.

Also: `test/terms.test.mjs` for every new key (both modes, same placeholders, no banned word in disease values);
`test/exercise.test.mjs` for the new strings, refusals, brief rows, prompts, reasons, the chart's labels, and the plan and
record texts unchanged (P10-2 also checks every new ZExercise key: used by the page, Arabic plural forms where plural, no
"zombie" or "region"); `test/build.test.mjs` for the new ids, each exactly once.

**The English identity allow-list** (`test/fixtures/en-identity.json`) is updated by a script that prints counts only,
stores any text node naming a held-out preset as a sha256 only (package 12's rule), and proves that the `#g-real` and
K4 entries are unchanged and that the package's entries newly allow no K4 or `#g-real` change or addition (their one
removal-only K4 entry: §5.4, "G1's held-out descriptions").

**Engine identity:** `cmp src/sim.js tools/baseline-v9/sim.js` and both sha256 values at every gate and at acceptance;
`npm test`'s identity and P6-0 tests unchanged. **Scenario codes:** P14-2 and U14-6, plus the existing code tests in
`test/sim.test.mjs`, `test/pathogen.test.mjs`, `test/sim-regions.test.mjs` and `test/exercise.test.mjs`, unchanged.

### 4.3 Changed checks (names kept; each listed in A39)

**How G0 makes the definitive list.** It greps **named** test files (`tools/smoke.mjs`, `test/build.test.mjs`,
`test/terms.test.mjs`, `test/exercise.test.mjs`, `test/docs.test.mjs`, never a glob), through the filter, for:
- every changed text, and every moved or folded id: `seed-*`, `code-*`, `strain-card`, `strain-sliders`,
  `strain-advanced`, `strain-sliders-adv`, `bar-track`, `preset-options`, `pg-preset-group`, `pg-preset-options`,
  `pg-caveat`, `pg-totals`, `pg-sources`, `pg-derived`, `pg-check`, `pg-sliders`, `pg-sliders-adv`, `pg-advanced`,
  `pg-orders`, `pg-orders-note`, `sp-orders`, `sh-orders`, `outbreak-group`, `btn-start`, `setup-ex`, `#response`,
  `#country`, `#rail`, the end card, `cp-start`, `demo-banner`, `demo-verb`, `ts-fallen`, and the Random button, the
  region chips and the month select (the compact phone row);
- the result and exercise texts and ids that stages 2 and 3 change: `resp-result`, `respText`, `ghost.` (terms.test's
  `ghost.sentence`, `ghost.label`, `ghost.kept`), the ghost labels, `odds-`, `data-loo`, `ex-aar-decisions`,
  `ex-cmp-add`, `ex-play`, "Press again", "No reason recorded", and reads of the announcement region;
- cross-version checks: `package10Build` and `git show` in the named test files;
- the visibility and geometry helpers that would notice a fold or a move: `vis(`, `p11Vis`, `getBoundingClientRect`,
  the K4 screenshot clips, `page.click`, `.focus(`. Any check that skips hidden or zero-width nodes (such as `r.width &&`)
  is re-checked after each fold or move for a pass that has become vacuous; such a pass is a loosening (§6.2).

A check that matches is either unchanged (G0 says why), a changed check, or a step-only changed check. A matching check
that fits none of these stops the stage. Expected now:

*Step-only changed checks* (one added step, such as opening a fold or a second Play press; assertions and values as
they are):
- **smoke 6594–6603:** `vis('pg-derived')`, and `pg-totals` and `pg-caveat` read when visible (the disease fold).
- **smoke 6604–6627**, if they need `#pg-orders-note` visible: the "Why this level?" fold.
- **p12-gauge (smoke 10606–10614):** the clip-box screenshot of each `#strain-card .bar-track` (the strain fold).
- **The phone overflow check (smoke 8007–8020):** it skips zero-width nodes and scans `#outbreak-group` and `#pg-setup`
  only, so after the folds and the move it would pass vacuously. It first opens both folds, and its scan also covers
  the moved `#pg-preset-group` and the new World response section (a wider scan; nothing loosened).
- **The exercise Play presses (smoke 4354, 4397, 4444, 4729, 6279)** wherever an inject is due: a second press (D14).
- Checks at phone width that click Random, a region chip or the month select: the compact row's button first, if the
  compact row is used (§2.1 B).
- Any other check that clicks or measures inside the folds (G0's grep).

*Changed checks:*
- **smoke 450-491:** the ghost labels and the result sentence's wording (D3; with batches off, the fallback's wording).
- **terms.test's `ghost.sentence`, `ghost.label` and `ghost.kept`** (D3's templates, both modes).
- **U6-6 (smoke 2029–2034):** the fog result regex (`Fortress travel policy: … % of humans left by day …`, D3), and the
  reveal list compared with strings built from `obs.reveal()` (FW-6, FW-7, FW-12).
- **The "Was it luck?" checks** before and after its futures: the replayed changes, the counts and DM-2's categories.
- **smoke's U8 end-card fog checks and U6 fog board checks:** the reveal's placement and labels, the per-million shares.
- **smoke U10-10 (reload):** the cover (ER-1).
- **smoke U10-1, U10-9, U10-11:** the planner's checks, where their expected texts change (the entry block's text and
  position do not change).
- **U10-8 (smoke 5694–5725):** the `[data-loo]` buttons and the focus in `.ex-aar-decisions` (ER-12's placement and the
  reworded one-replay sentence), and the comparison parsed on `\nCell ` with its refusal messages (ER-13).
- **smoke 4497:** "No reason recorded" in the Log (ER-5).
- **smoke 6022:** "Press again to end the exercise" (ER-15's armed label).
- **smoke's set-up script (§7.6):** Start now gives Ready (day 0 still meets "day ≤3"; focus on Play holds), and it
  turns the paired-futures batches off (§2.2.1).
- Any check that pins the demo banner's words (smoke 303 and 352 may; G0 finds out): the banner now names "1 of 5
  simulations" (D1). `#demo-verb` and the region name are unchanged.
- **U-3 and terms.test's package-10 zombie fixture:** the masthead line (D1), new zombie keys and the changed zombie
  result wording; **terms.test's odds words** (DM-2), and the zombie odds checks that counted "The dead are gone" as
  Contained.
- **test/exercise.test.mjs:** refusal texts (EP-15), brief rows (ER-6), reasons (ER-5), the chart, the reworded
  one-replay keys (ER-12).
- **P11-X6 (test/exercise.test.mjs, zombie-mode identity with package 10's `exercise.js`; accepted by the user, Q4, §0.1).** Stage 3
  changes by design what it pins byte for byte. Strict, as today: the record text is byte-identical, each build reads
  the other's records and replays them unchanged, the sums, adapter members and levers, `DECISIONS`, and the catalogues
  `ROLES`, `INJECTS`, `CONFIDENCE`, `NEWS_LIBRARY`, `LIMITS`, `PHASES`, `USE` and `HEADER`. `REASON_CHIPS` stays
  identical too: ER-17's chips suited to the cell type are chosen page-side. Changed: the `STRINGS` loop becomes "every
  package-10 key equal except this list", with X naming each key it changes and its finding (EP-15, ER-5, ER-6, ER-12,
  ER-13); the report equalities become a re-pinned report from the same two scripts plus a check that the differences
  fall only in the sections those findings and ER-7's chart change. G0's grep for `package10Build` and `git show` finds
  any other cross-build check, which is listed here before stage 3 or stops it.
- **U12-1 (English identity):** an allow-list entry for every changed or new text.
- **D13-11:** the README fixture refreshed for the listed lines (§3.2), and `docs/offline.md`'s `inPlace` list grown to
  its edited lines (§3.3).
- Any check that pins the rail's order, if one pins `#country` before `#response` (G0's list).

*Expected failures between gates* (not changed checks; §5.2): `test/spec.test.mjs` S-1 through spec-check items 8, 4
and 11 (and 10 or 16 only as §5.2 says), and D13-3, each until G6.

Expected **unchanged**: U11-B, U10-B, the `#setup` tag pattern, U11-1, U10-6, E21, U12-5, smoke step 3 (363–416, as seed
and code stay shown), the `#code-load` clicks (4933, 7528), p12-fields (10261–10267), smoke 345–360 (the demo's quick
start: it asserts only a paused run or day 3 or less), hash codes loading paused (3696-3724), reduced motion on the demo
(3729-3738), U-3's tile sub-line regex (829–831; ZM-11's text sits outside `ts-fallen`), U8-3, terms.test 900-921. A
check outside these lists that needs a new expected value or a new step stops the stage (§6.2).

---

## 5. Builders and order

### 5.1 Who owns what

One builder per file in a stage. `src/app.js` has one owner at a time, so the page stages run one after another.

| Builder | Stage | Files |
|---|---|---|
| **D** (drawer and start) | 1 | `src/app.js`, `src/index.html`, `src/styles.css`, `src/terms.js`, `src/exercise.js` (the EP-1 keys only), `tools/smoke.mjs`, `test/build.test.mjs` (expected values), `test/terms.test.mjs`, `test/exercise.test.mjs`, `test/p14.test.mjs` |
| **R** (results) | 2 | `src/app.js`, `src/index.html`, `src/styles.css`, `src/terms.js`, `tools/smoke.mjs`, `test/build.test.mjs`, `test/terms.test.mjs`, `test/p14.test.mjs` |
| **X** (exercise logic) | 3, first | `src/exercise.js`, `test/exercise.test.mjs`. X hands E a list of the new keys and their surfaces |
| **E** (exercise page) | 3, after X | `src/app.js`, `src/index.html`, `src/styles.css`, `src/terms.js`, `src/exercise.js` and `test/exercise.test.mjs` (after X's hand-over), `tools/smoke.mjs` (including smoke checks that X's text changes break, such as smoke 4497's "No reason recorded"), `test/build.test.mjs`, `test/terms.test.mjs`, `test/p14.test.mjs` |
| **P** (polish) | 4 | `src/app.js`, `src/index.html`, `src/styles.css`, `src/terms.js`, `tools/smoke.mjs`, `test/build.test.mjs`, `test/terms.test.mjs`, `test/p14.test.mjs` |
| **U** (UX re-check) | 5 | none; six reviewers and six checkers who drive the built page. Fixes go to the owner of the stage that built the unit |
| **S** (spec) | 6 | `SPEC.md`, `tools/spec-check.mjs`, `tools/spec-cite-ledger.json` (re-point only) |
| **I** (integration) | all | `README.md`, `CHANGELOG.md`, `docs/facilitator-guide.md`, `docs/accessibility.md`, `docs/offline.md`, `docs/methods.md` (including its `src/exercise.js:1439` citation, re-pointed in stage 6), the fixtures of §1.1 (from each builder's lists), the printer (G0, outside the repository), the cited line numbers handed to builders, the builds, the acceptance runs, the exposure entries' drafts |
| **Reviewers** | every gate | R-I (independent), R-H (held-out auditor), R-A (accessibility, at G1, G3 and G4), two skeptics at the end (§8) |

**Nobody edits** `src/sim.js`, `src/official.js`, `data/**` (except the held-out references' `exposures` arrays,
appended by the orchestrator's script), `tools/baseline-*`, the protected ranges, the frozen guards of §1.2 item 6,
`SPEC-HISTORY.md`, `SPEC-MAP.md`, `tools/spec-ledger.json`, `test/spec.test.mjs`, `test/realism.test.mjs`, the earlier
plans, or this plan after its commit. **Agents never run git commands that write;** the orchestrator commits at each gate.

**Running things.** Builders probe with scratch builds (`build({ outFile })` into their own scratch folder), under §1.5
rule 15. The full `npm test`, `test:perf`, the smoke and `npm run build` run at the gates and at acceptance, on a quiet
machine, one at a time, and their output is reduced to counts and failing names (§1.5 rule 13). Every headless browser is
closed in a `finally`. Timing runs use the zombie strains and the two in-sample presets only, with no paired-futures
batch in flight unless the check times the batch itself.

**In every builder's brief:** §1.5's rules; the cited line numbers of its files and §3.5's rule for them; the rule of
§3.3 on `src/exercise.js` above line 44; the printer's fixed path; and, for any public ZExercise or ZTerms member or
smoke flag it adds, the duty to name it in its stage report (§5.2).

### 5.2 Order

0. **Plan commit.** The orchestrator puts §0.1's open questions to the user, records the answers in §0.1, creates
   `package-14` from `main` at `b299815`, and commits this plan and exposure entry 58.
1. **G0, the baseline** (I and D, no page code yet):
   - the engine check; the sizes (expected 1,540,060 and 2,117,623; if they differ, the room is re-derived and the user
     is told under D19 before any code); `--ranges`; the withheld counts of §1.5 rule 9;
   - the printer built at its fixed path and reviewed by R-H; the K4 line numbers of §1.5 rule 7 re-counted (numbers
     only);
   - every P code of §4.1 checked by §1.5 rule 12 (preset index only), with the decoder's and the preset lookup's names
     confirmed;
   - the definitive changed, step-only changed and unchanged lists (§4.3), from the extended grep, including any other
     cross-build check and a count confirming that no test reads `sh-orders`;
   - the ledger's cited line numbers per page file handed to each builder (numbers only, §3.5);
   - `test/fixtures/protected.json`'s selectors re-checked for scoping to `#pg-setup` or `#pg-preset-group` (counts);
   - how many decisions the exercise report already examines (ER-12, §2.2.4);
   - the drawer's fit (§2.1 B): a numbers-only probe renders the new strings in the drawer's fonts at 343 px and
     measures the real content height in the worst case, in both the compact and the two-row phone layouts, at 375×760
     and 768×1024 with touch and at 1280×720 (375×667 for information); the phone layout is chosen now, and if neither
     fits, D20's remaining fallback (the levers as drop-down lists; Q1, §0.1) is taken up now;
   - the masthead line's width at 1280 and 1440 px in the demo, fog and exercise states (§2.1 A);
   - whether the smoke's exact checks run Chrome under A24's flag (§4.1).
2. **Stage 1, D: §2.1, §2.5, EP-1's drawer line and Ready link (§2.4.1), DM-5's drawer part (§2.6.5) and RS-5's drawer
   cover (§2.6.8)** (items 1 and 3, then ZM-3 and ZM-4, which touch the same start code). **Gate G1:** new and
   pre-package tests pass, apart from the expected failures below; P14-1 and P14-2; U14-1 to U14-8, U14-20 and U14-27;
   the fit measured at the four sizes, with touch at 768 and 375, from the demo and in the worst case; sizes within the
   stage's budget (§5.3); the engine check; R-I, R-H and R-A review (R-A walks the chooser by keyboard, bounded by §1.5
   rule 12).
3. **Stage 2, R: §2.2.1 to §2.2.3, §2.2.5, §2.6.4.** **Gate G2:** as G1 with U14-9 to U14-12, U14-14 and U14-24; P14-3
   to P14-6; U14-4 extended to stage 2's caches; R-I and R-H review.
4. **Stage 3, X then E.** X first: the `src/exercise.js` parts of §2.2.4, §2.4.2, §2.4.4 and §2.6.6 (strings, `brief()`,
   `prompts()`, `aarChart`, rehearsal warnings, refusals), with `test/exercise.test.mjs`; nothing above line 44 moves
   (§3.3), and X names each `STRINGS` key it changes for P11-X6 (§4.3). Then E: §2.2.4, §2.3, §2.4 (apart from EP-1's
   line, built in stage 1) and §2.6.6 on the page side, wiring every key X added (P10-2 fails on an unused key, so it is
   judged at G3, not between X and E). **Gate G3:** U14-13 and U14-15 to U14-19; the exercise checks (U10-*), P10-2 and the changed P11-X6 pass;
   R-I, R-H and R-A review (R-A for the reload cover and the sticky turn bar).
5. **Stage 4, P: §2.6.1 to §2.6.3, §2.6.5 (the panel part), §2.6.7 and §2.6.8 (the help popover's cover).** **Gate
   G4:** U14-21 to U14-23 (U14-22 with DM-3's leak scan), U14-25 and U14-26; U14-1 and U14-2 again; U14-4 extended to
   stage 4's caches; the full axe matrix; R-I, R-H and R-A review.
6. **Stage 5, U: the final UX re-check**, before the records, so that its fixes land before the documents and the
   re-point. Six reviewers, one per area of the review (first visit and zombie play; disease mode; fog and the reveal;
   exercise planning; exercise running; phones, tablets, themes and reduced motion), drive the built offline file in
   headless Chrome at the review's sizes (1440×900, 1280×720, 375×760 with touch, 768×1024 with touch, light and dark,
   reduced motion), under §1.5 rules 14 and 16. Each re-runs every finding of its area from the cleaned findings file
   (not `results.json`), checks items 1 and 3 by name, and looks for new problems. A checker per area re-runs each
   verdict. Results go to a new backup folder beside the review's. Fixes go back to the stage's owner; the tests and the
   failing items are re-run. **Gate G5:** as G4, with the re-check's results.
7. **Stage 6, S and I:** §3 (SPEC and A39, with §0.2's row for `test/p14.test.mjs`, §7's P14 and U14 ids, and any
   member or flag a stage reported; README, CHANGELOG, docs, fixtures), then the ledger (S) and `docs/methods.md`'s
   `src/exercise.js:1439` citation (I) re-pointed last. **Gate G6:** spec-check passes every item; the docs tests pass;
   no expected failure is left.
8. **Final review** (§8), then **acceptance** (§6) by I. A fix found here re-opens the page files: the re-point and the
   docs tests are then re-run.
9. **Only with the user's approval:** merge into `main`, tag v15, republish the artifact, and push `main` and the tag.
   - **Branch backups during the build** (Q2, §0.1): after the plan commit and after each gate's commit, the orchestrator
     pushes the `package-14` branch (never `main`, never a tag) through a checked-push script that runs the private check
     and refuses unless the repository is private.
   - The private check (`gh repo view --json visibility`) runs before every push. If it cannot run, or the repository
     is not private, nothing is pushed.
   - The release's exposure entry (merge, tag, republish) is committed on `main` after those acts, and that commit and
     its push are part of the same release approval and go through the same private check.
   - No pull request is opened.
   - No artifact or preview of any built page, even a private one, is made before the user approves.
   - The republish is logged as an exposure (§7.1).

**Expected failures between gates.** These existing checks fail from the first stage that causes them until G6. They are
expected, and a gate passes with them, each guarded by a count-only check that its failing list holds only package
14's own names (so an unrelated failure in the same item is still a stop):
- `test/spec.test.mjs` S-1, through spec-check item 8 (the ledger's cited lines in `src/app.js`, `tools/smoke.mjs`,
  `test/build.test.mjs` and `src/styles.css` move), from G1, guarded as §3.5 says;
- S-1 through spec-check item 4 (every `test/*.mjs` file named in SPEC §0.2: the new `test/p14.test.mjs` is not yet),
  from G1, guarded to that one file name;
- S-1 through spec-check item 11 (every test id in SPEC §7: P14-1 to P14-6 and U14-1 to U14-27 are not yet), from G1,
  guarded to ids matching `P14-` and `U14-`;
- S-1 through spec-check item 10 or item 16, only if a stage adds a public ZExercise or ZTerms member (item 10) or a
  smoke flag (item 16) and names it in its report, guarded to the reported names. Item 16 is a held-out check: it is
  reported by number only (§1.5 rule 13);
- D13-3 in `test/docs.test.mjs` (`docs/methods.md`'s `src/exercise.js:1439` citation only, §3.3), from the first gate at
  which a line is added or removed above line 1439; expected G1, when D adds the EP-1 keys to `STRINGS`.

The runner reports them by name only, and reports spec-check's failing items by number only. Any other failure,
including any other spec-check item or a guard that finds another name, is a stop. This follows package 12's per-gate
test lists.

### 5.3 Size budgets and the drop order

The whole package is estimated at 60–75 KB. The binding room is the fragment's, 1,620,000 − 1,540,060 = 79,940 bytes
(the offline file has 82,377). Each gate measures both files' growth since `b299815` (by `stat`) against the budgets
so far, and against the fragment's room:

| Stage | Units | Budget (KB) | Running total (KB) |
|---|---|---|---|
| 1, D | §2.1, §2.5, EP-1's line | 20–25 | 20–25 |
| 2, R | §2.2.1–§2.2.3, §2.2.5, §2.6.4 | 16–19 | 36–44 |
| 3, X and E | §2.2.4, §2.3, §2.4, §2.6.6 | 15–20 | 51–64 |
| 4, P | §2.6.1–§2.6.3, §2.6.5, §2.6.7, §2.6.8 | 9–11 | 60–75 |

If the running total passes the lower of its upper figure plus 5 KB and the fragment's room minus 3 KB (about 77 KB),
the orchestrator tells you at that gate, not at the end.

**Drop order** if the bound would be passed after trimming (D19 (a)), or time runs short (D4 (a)): you are asked first,
then polish items go in this order: 1 FW-8 (the lateness line); 2 ZM-15 (the board's re-sorting); 3 DM-13 (the stage
thresholds); 4 EP-16 and RS-14 (card-style options in the planner); 5 ER-17 (the seven small desk items); 6 DM-15 and
RS-9 (timeline label collisions); 7 ZM-16 (speed labels); 8 ZM-14 (dispatch line breaks). Never dropped: any major,
DM-16 (part of item 1), FW-5 and FW-13 (fog wording) and the per-million shares (DM-12, FW-14). A dropped item is listed
in A39 and SPEC B.1 with its reason.

### 5.4 G0 results and amendments (binding for stages 1 to 6)

G0 ran on 24 October 2026 at `c7da4d2` and changed no page code. Its record is exposure entry 59; its reports are in
`zed-atlas-work-backup/p14-g0/`.

**Baseline (all match).** `src/sim.js` equals `tools/baseline-v9/sim.js` (`5bc81557`), `src/official.js` is
`20917397` and ZDATA `e125cde4`. `tools/protected.mjs` passes with 3 ranges (guideRealism 7347–7496,
guideHTML.g-real 7767, guideHTMLPg.g-real 7894–7901). The fragment is 1,540,060 bytes and the offline file 2,117,623;
the tracked `dist/` files rebuild byte-identical. Rule 9's counts are 22, 1, 2 and 1, with no line passed. Both P codes
of §4.1 decode to preset index 0.

**Printer of record.** `print.mjs` sha256 `0e6633da`, with `selftest.mjs` (`4f9b386d`) and `rh-test.mjs`
(`c65e1949`). It is R-H's revision of I's `bf8b21a0`: it also withholds K4 texts split across lines or disguised
(look-alike letters, escapes, entities), long runs of README's protected text in any file, and more spellings of the
held-out names. R-H's edit departed from rule 17; it only adds withholding, and the G0 audit found no line that I's build
withheld printed by the revision. From G1 only I changes the printer, R-H reviews each change, and both test files must
exit 0. Agents print only each test file's last line.

**Brief rules added from G1** (G0's departures, entry 59):
- every `git diff`, `git show` and `git log` names its paths; never a bare revision range;
- no bare listing of the repository root, `tools/`, `test/` or `data/`: name the file, or use
  `git ls-files -- <named path>`;
- reports never write out a held-out pointer (an expanded disease name, a place, a date), and the orchestrator passes
  on only cleaned reports.

**The drawer (§2.1 B) fits as the compact layout**, measured at 375×760 with touch in the worst case (your own run
paused at day 47 after a change, a custom strain, a split country): slack +27.4 px in zombie mode and +18.7 in disease
mode, against the plan's 38. The two-row layout fails in every variant. D20's fallback is not triggered (every lever
fits one 44 px row). Stage 1 builds these conditions, each measured:
1. On phones the drawer head is 52 px with no top padding (4/3 px around the 44 px close button), and the title, "Your
   run is paused" and the close button share one line (no day number in the head). A 12 px gap follows.
2. No vertical gap between the chooser's rows; 4 px between grid cells and between levers.
3. Family radios with 4/10 px padding (44 px).
4. Strain chips at 12 px with 4 px side padding, four across (44 px).
5. The Custom card as a text and button grid (46 px zombie, 50.8 disease).
6. The 2×2 disease cells with 4/8 px padding (grid 92 px).
7. The World response heading and Reset on one row: the visible label is "Reset" and the accessible name "Reset to
   defaults".
8. The footer is note plus Start (84.9 px); the long note fits one line at 343 px, so no phone text.
9. Lever rows use the one-row form (name | slider | level) at every width: 44 px on touch, 32 px elsewhere, with
   Stay-at-home in a 38 px cell and its first and last tick labels aligned to the ends. With today's stacked rows the
   1280×720 drawer fails (−128.6 px in disease mode); with one-row levers its worst case is +29.3.
The margin is thin (4 px gaps between the chooser's rows would leave −1.3 px in disease mode), so U14's fit check runs
in the worst case, not from the demo. At 375×667 (information only, Q3) the last lever needs one scroll; A39 records it
as a known limit. At 768×1024 the lowest slack is +69.4 and at 1440×900 +25.4.

**Run label (§2.1 A).** At 343 px the disease, custom-zombie and custom-disease values take two lines (35.1 px), more
than §2.1 A allows. Stage 1 adds a short value for phone widths: a second ZTerms key with the same placeholders, whose
disease form keeps "illustrative" and no banned word, and which fits one line at 343 px in every case.

**Masthead line (§2.1 A).** The planned value is 510 px wide and would be hidden at 1280 px, so §2.1 A's own rule
applies and a shorter value is used. It must contain "Five simulations", "fictional" and "zombie" (U11-1 matches
/zombie/ at smoke 7681), and fit one line at 1280 and 1440 px in the demo, the demo with fog and your own run with fog,
with today's breakpoints raised by at most 40 px. Stage 1 measures these in order and takes the first that passes:
(1) "Five simulations: a fictional zombie virus and four diseases."; (2) "Five simulations, one of them a fictional zombie
virus." If neither passes, the stage stops and reports. A check that pins the zombie standfirst's country count
(`#standfirst-n`) becomes a changed check. Stage 1 also measures E23 and U12-8's widths (1,000–1,240 px).

**Changed checks added to §4.3** (found by G0; each is listed in A39 if its stage changes it):
- smoke U10-7 (5593–5597): Truth now's armed label (ER-2).
- P11-X6 (exercise.test 2664): the package-10 EN keys whose values the plan changes: `fac.truthConfirm` and
  `fac.runsheetConfirm` (ER-2), `fac.endConfirm` (ER-15) and `card.unknown` (ER-14); and, if their values change,
  `resume.*` (ER-1), `unsupported.cell` (EP-6), `desk.reopenBlocked` and `dec.req.*` (ER-17) and `inj.held` (ER-3).
- U12-9 (smoke 8728–8737) and U12-4's resume state (9194–9199), if ER-1's cover builds no run after a reload.
- terms.test's source pins on `src/app.js` in code that a stage rewrites. The 89 pins are listed in
  `p14-g0/terms-app-pins.txt`; those near planned edits are at terms.test 352, 368, 380, 393–394, 461–463, 534–536,
  539, 548–549, 639, 642, 736–739, 777–781, 801–856, 866–871, 932–947, 1003, 1026, 1041, 1077, 1081, 1105, 1136 and
  1146.
- E23 (smoke 10489–10526 and 11030–11064) and U12-8 (10074–10095): the masthead line.
- The end card's row count and its Last stand text (smoke 691–693 and 701), if FW-2 adds a row or changes that text.
- terms.test ZOMBIE_FIXTURE's `live.start` (111), `setup.custom` (114) and `setup.fogHelp` (115), if their values
  are edited rather than new keys added.
- Step-only: U10-11's Enter on `#ex-play` (smoke 5988 and 6138–6139). Smoke 6604–6627 needs no step. No check pins
  `#country` before `#response`, so §4.3's last bullet has no member.
- U12-1 will see the `sh-orders` node removed: `test/fixtures/en-identity.json` lists 2 strings that mention it.
- D13-11: growing `docs/offline.md`'s inPlace to [40, 135, 192, 193, 194, 195] makes those lines package-13 text units
  and removes them from D13-13's public-text corpus. This is expected.
- For R-I's vacuity review at each gate: smoke 7581 (U11-10) and U10-12 (5037 and 5041).

**Other G0 findings.** The six `#pg-*` selectors in `test/fixtures/protected.json` are all unscoped and still match
after the moves. ER-12: the report lists every committed decision; leave-one-out is offered for the 8 engine kinds (6 in
zombie mode), one at a time, and 4 keys are reworded (`aar.dec.loo` and `aar.dec.looWorld` in EN and PG_EN).

**Carried to G1's first step:** the ledger's cited line numbers per page file (§3.5) and the Chrome check under A24's
flag (§4.1), which G0 did not do.

**Stage 1's stop and the user's answer (24 October 2026).** Builder D stopped under §6.2: B12-5 in
`test/build.test.mjs` (lines 32–36 and 550–558) still pins package 12's fragment bound, min(S11 + 40,000, 1,560,000) =
1,553,119 bytes, which leaves 13,059 bytes of room, while D19 (a) and §1.3 set the fragment bound at 1,620,000. Neither
§4.3 nor G0's lists named B12-5. The user chose to re-pin it: **B12-5 is a changed check** (name kept), its fragment
bound is D19 (a)'s 1,620,000 bytes, and the offline bound (2,200,000) and the 3 MiB limit are unchanged. A39 records it.

**The run label's disease value** drops §2.1 A's "not a forecast": terms.test P11-T forbids "forecast" in every pathogen
string except the stamp, and §2.1 A requires no banned word. The value says "illustrative scenario".

**G1's first stop and its fix (27 October 2026).** Gate G1 stopped under §5.2 and §6.2: spec-check's guards found names
outside their lists. Builder D's new lines cited plan sections as "§N.N", which spec-check reads as SPEC citations (seven
name no SPEC heading; others name an unrelated SPEC section), and a new terms.test test began with the bare id "P14". The
stop was put to the user, who said to resume; the orchestrator took the recommended fix. D rewrites every plan citation
in its new lines as "plan N.N", keeps "SPEC §N.N" only where SPEC is meant, and renames the test, with no change in
behaviour; then G1 is re-run in full. **Brief rule added:** in new lines a plan section is cited as "plan N.N", never
with "§", and a test name begins with a registered id (P14-n, U14-n) or with no id.

**Work folder (27 October 2026).** The system cleared the session's scratchpad between 25 and 27 October, taking the
printer's working copy and the scratch folders of G0's and stage 1's agents. The printer was restored from
`zed-atlas-work-backup/p14-g0/printer/` (all three hashes match) and both its tests pass. From here the printer and every
agent's folder are in `~/Documents/zed-atlas-p14-work/`. R-H audits the lost folders through the agents' transcripts.

**G1's later runs (27 October 2026).** After the citation fix G1 ran three times, with two fix rounds between, and the user
paused the run during round 2's reviews. Four things carry into the next run:
- **The English identity allow-list** is agent I's (§4.2, §5.1), but the gate's brief told I to change no file, so U12-1
  failed on stage 1's texts and moves. From now on I updates `test/fixtures/en-identity.json` as §4.2 says, as its own
  step before each gate that needs it.
- **U12-4's axe matrix** failed in all three runs on the stage 1 page (a protocol time-out over 180 s, then a closed
  browser; one run hung for about 40 minutes), while f140d83's page passed the same matrix 9/9. D finds and fixes the
  cause before the gate runs again; raising a time-out or skipping a cell would loosen a check (§6.2).
- **Stage 1's size** is 27,746 bytes, 2,746 over its 20–25 KB budget and 2,254 under §5.3's alert; D could not trim 2 KB
  more without cutting features. The orchestrator recommended accepting the overrun and the user said to resume: G1
  passes on size while stage 1's growth stays under 30,000 bytes. The overrun comes out of the later stages' room
  (52,194 bytes left for an estimated 40–50 KB); §5.3's running-total alerts are unchanged.
- **Rule 9's pattern.** The gate's brief spelled out rule 9's grep pattern, and gate runs copied it into two scripts and
  one report; R-H found it, and the orchestrator deleted the files unread. From now on the pattern is built in memory
  from the printer's own list and never written into a file, a typed command line or a report.

**G1's held-out descriptions (28 October 2026).** D could not reproduce U12-4's crash: the matrix passed in every run,
and in the state that had failed the page was idle, with the same profile as f140d83's page. Nothing in the page was
changed. I's allow-list step added 37 entries, and U12-1 was left with 136 differences in each run, all of one kind: the
stored K4 entries of the third and fourth disease cards' descriptions no longer show in the 34 setup-panel states. Rule
10 (§1.5) shows a preset description only on the checked card, and the identity runs never check those two cards, so
§4.2's proof that the K4 entries are unchanged could not hold. I stopped (§6.2). The orchestrator recommended one narrow
entry and the user said to resume:
- **One removal-only K4 entry.** It allows removal only, of those two cards' description element, only in the 34
  setup-panel states, and names nothing. The stored `#g-real` and K4 entries stay byte-identical. A K4 text that changes
  or newly appears still fails, and the guide's K4 entries are still compared. R-H reviews the entry at the next gate run.
- **§4.2's proof** now reads: the stored `#g-real` and K4 entries are unchanged, and the package's entries newly allow
  no K4 or `#g-real` change or addition; their only K4 allowance is this removal. Four pre-package entries (E5, E10,
  E13 and E15) allow such changes generically; they are unchanged (R-H, 28 October).
- **The machine.** Before every smoke run the agent counts leftover headless Chrome processes (expected 0), logs Chrome's
  version, and runs one smoke at a time; stopping a run stops its Chrome too. A U12-4 failure after that is a real
  failure.
- **U14-20's seed.** About 1 in 100 random seeds end the demo run before day 40, which U14-20's bar check at 1440x900 did
  not allow for. D makes stage 1's p14 steps that run a random seed forward use a fixed live seed. This is stage 1's own
  new check, and what it asserts is unchanged.

**P5-1 under load (28 October 2026).** At G1's third run P5-1 (`test/identity.test.mjs`) failed in the first whole
`npm test`, then passed alone and in a second whole run. The engine is identical to the record, and the first run's
load was about 97 on 10 cores, so its child most likely passed the test's 300 s time-out. P5-1 is a pre-package check:
nothing in it changes, and raising its time-out would loosen it. From now on a P5-1 failure in a whole `npm test` is
re-run once alone and once in a second whole `npm test`, one at a time on a quiet machine. If both pass and the engine
identity holds, the failure is recorded and is not a gate failure; if either fails, it is a real failure (§6.2). The
orchestrator said it would decide this before the last fix round, and the user said to resume.

**G1's last round (29 October 2026).** G1's fourth run passed every item, and R-H passed rounds 3 and 4. R-I and R-A
still had three must-fix issues: the demo's quick start leaves Play focused below the fold at 1280x720; U11-10's
`hidden()` reads still cannot fail (as at f140d83); and on phones, Tab from the timeline reaches World response's levers
hidden behind the open country sheet (a 2.4.11 regression from ZM-4). Each review round had found a few new edge cases,
so the loop had not converged. The orchestrator recommended one bounded round and the user said to resume:
- D fixes those three issues and the Ready cue below the fold at 1280x720, and nothing else.
- G1 runs again in full. R-I and R-A then check only those fixes, and look for regressions in the code the round changed
  (diffs against checkpoint 4, `2771280`); R-H audits the round and drafts the stage's exposure entry.
- A must-fix in this round is a fix that is missing or does not work, a regression in the code the round changed, or a
  broken rule. Any other new finding goes on a list for stage 5's re-check (U), not into another round.
- If the gate passes and no such must-fix remains, G1 passes. Otherwise the package stops for the user (§6.2).
- Gate output prints failing held-out tests by id and spec-check items by number only, never S-1's subtest titles (R-H).

**G1's result (29 October 2026).** G1 passed in its last round: `npm test` with the expected failures only, the whole
smoke 429 of 429 (U12-4 22 of 22), the drawer fit at the four sizes, and the fragment at 1,568,539 bytes (+28,479 since
`b299815`, under the accepted 30,000). R-I, R-A and R-H passed with no must-fix item. Committed as `1025b05` with
exposure entry 60 and pushed through the checked-push script. The reviewers' open should-fix items are on the
orchestrator's list for stage 5's re-check (U).

**Stage 2 and the later gates (29 October 2026).** The user said to resume after G1's report. From stage 2:
- **The printer of record** is its second revision: `print.mjs` `60def863`, `selftest.mjs` `e768d588`, `rh-test.mjs`
  `71e82826`, made by I and reviewed by R-H for RH3-3 and RH4-4, after two fix rounds and a bounded last round that
  closed RH7-1 to RH7-4 and R3B-1 (the user chose to finish it that way on 1 November). It also judges each line
  de-escaped (regex escapes and classes removed, JSON, JS and other escapes decoded, colour codes and invisible
  characters removed), with separators between letters removed, and case-folded, and it applies the README-run check
  to a single line and across lines. Screens judge whole lines, never single tokens; runs across lines go through
  `makeDoc`. Over the 22 allowed files, the four rule-9 page files and this plan it prints no line the first revision
  withholds and withholds 9 more README-run lines. Its header lists its known limits (RH7-5 to RH7-8, R3B-2, R3B-3,
  RH8-2). The first revision (`0e6633da`) is kept read-only beside it.
- **Agents' output rules, added after the printer rounds:** everything an agent prints from a printer folder, error
  output and stack traces included, goes through the judge; temporary files and redirected error output stay in the
  agent's own folder; agents start long runs in the background with the shell, never with the harness's background
  option; and no agent prints facts about the held-out names themselves (lengths, word counts, letters), only totals of
  cases.
- **Briefs** name the held-out files of rule 1 only generically, never by a file name that names a disease (R-H RH5-2).
  Every agent names U11-2's selection of the other disease cards whenever a run includes the package-11 checks (a whole
  smoke or `--pathogen-only`) (RH5-1).
- **G1's later rules carry over to every gate:** rule 9's names are built in memory only; I updates the English identity
  allow-list as its own step after the build and after each fix round, before the gate runs, and a K4 or `#g-real`
  change, addition or removal it would need is a §6.2 stop; the environment rule; P5-1 under load; the output rule;
  built-page copies are deleted at the end of a run and listed (rule 15); `npm run build` runs before the smoke; long
  runs are kept under control; a quiet machine is a 1-minute load under 5, waited for at most 15 minutes.
- **Bounded rounds.** Following the user's choice for G1, each gate has its first run and at most three fix rounds. If
  must-fix items remain, one bounded last round follows, as G1's: the builder fixes only the open must-fix items; the
  gate runs in full; R-I and R-A check those fixes and regressions in the code the round changed (each fix report lists
  the line ranges it changed); R-H audits. New findings that are not regressions go to stage 5's list. A must-fix left
  after the last round, or a failing gate, is a §6.2 stop.
- **R-A at G2.** R-A also reviews at G2, in addition to §5.2 item 3: a regression against G1's commit `1025b05` is
  must-fix; its other findings go to stage 5's list.
- **Sizes.** A stage's growth since the previous gate's build, in both files, is a gate item against its §5.3 budget
  (stage 2: at most 19 KB, 19,456 bytes). The running total is reported against §5.3, and B12-5's 1,620,000 is the hard
  bound. After G1, 51,461 bytes are left for stages 2 to 4.
- **Fixes come with checks.** Every fix in a fix round adds or extends a check that would fail without it.

**Stage 2's rulings (1 November 2026).** Builder R's first session built plan 2.2.1 and 2.2.5. Its second session
stopped under §6.2 before any edit: two pre-package smoke checks that neither §4.3 nor this section listed pin texts
that plan 2.2.2 and 2.6.4 change, and two terms.test assertions needed a ruling. The user took the orchestrator's
recommendations:
- **U6-4** (the smoke's fog check of tiles, panel and tooltip) is a changed check. For a country that is down or
  fallen, the panel's "What officials report" text ends with "No reports since day N" (FW-1) in place of the reporting
  sentence; a country still reporting keeps "Reports come about every 7 days, N days behind." Its other parts are
  unchanged: the tile labels, the as-of line, the origin and chips, the tooltip and the table's columns.
- **U11-4** (the smoke's check of fog in a COVID-19-like run) is a changed check. The disease gap list states its
  definition once, and every gap row has the compact form "X: A reported, B in truth (r×)" (FW-12, DM-14); no row says
  "over-reported". Its other parts are unchanged: the Cases row ending with `rv.cases.truth`, the neutral words of the
  late announcement and the silent countries, the totals note right after `#ec-stats`, and the hospital row.
- **terms.test's pins of the disease `rv.gap` and `rv.firstOnly` values** change to FW-12's compact wording. The two
  keys carry it; no new keys are added for the old wording.
- **terms.test's zombie-mode fog assertions on re-infection** (from `evText` and from `groupText`) change to the
  wording FW-5 sets for zombie fog.
- **The common day** of plan 2.2.1 is the first day any of the compared futures fell. If none fell, it is the latest
  end day, and a future that ended sooner (contained, or the epidemic over) is held at its final figure. This is the
  reading that gives the plan's own figures (+22 at a common day; the world still fell in all 5, about 80 days later);
  comparing each future at its own final figure gives nationwide cordons -6 to -19 points. P14-3 pins it.
- **Spec-check item 16** fails at `1025b05` and at `bd27600` with the same single missing entry. It is part of G1's
  expected S-1 failure, not stage 2's.
- **Flags before building.** From stage 3, when the prep agent flags a pre-package check that the stage's units would
  change and that neither §4.3 nor this section lists, the orchestrator brings it to the user (§6.2) before the
  builder starts.

**Stage 2's second rulings (1 November 2026).** R's second session built plan 2.2.2, 2.2.3 and 2.6.4, then stopped
under §6.2 once more, before its last test runs. The user took the orchestrator's recommendations:
- **U6-4's sentence for a country still reporting** also accepts exactly "1 case" (FW-13):
  `(1 case|[\d.,]+[KMB]? cases) and`. Nothing else in it is loosened.
- **U6-6's reveal list** also takes FW-13's wording when one country alone stayed silent ("it knew and kept quiet", ";
  it fell"), besides FW-6, FW-7 and FW-12 (§4.3).
- **FW-5 and exercises.** In stage 2, a run inside an exercise keeps the engine's re-infection wording, so U10's
  parity check (the exercise's news equals the page's official feed) holds by design at G2. Stage 3 (X) moves the
  exercise's own news in `src/exercise.js` to FW-5's wording and removes the page's exception in the same stage;
  exercise.test's pin of that news (`test/exercise.test.mjs` line 2789 at `528f96b`) is one of stage 3's changed
  checks.
- **Wording-only changes for the rest of stage 2.** Until G2 is committed, a pre-package check that fails only because
  it pins wording that FW-1, FW-5, FW-12 and DM-14, or FW-13 change may be changed in the smallest way that admits
  exactly the new wording, with nothing else loosened. Each is listed in the builder's changed checks with its unit,
  R-I checks each at G2, and the list is added to this section with G2's commit. Any other new expected value is still
  a §6.2 stop.

**G2's rulings (2 November 2026).** Gate G2's first run passed every test, size, fit and timing item; its one open
item was U6-9's registration. R-I, R-A and R-H found must-fix items, and R's first fix round stopped under §6.2 before
any edit, over the true-map toggle. The user took the orchestrator's recommendations:
- **The true-map toggle** (`#ec-reveal-map`, RA-G2R0-1) is a plain button with FW-9's two labels, "Show the true map"
  and "Back to official figures", and no `aria-pressed`; a class styles its on state. U6-6's two toggle checks (smoke
  lines 2070 and 2080 in the tree G2 tested) and U8-3's two (4141 and 4157) are changed checks: each reads the
  toggle's state from its label and requires that the toggle carries no `aria-pressed`. Nothing else in them changes.
  U14-12's pressed assertions change with them.
- **U6-9's wider leak scan** is U14-11's extension of U6-9, as plan 2.2.2 and §4.1's U14-11 row say, and is registered
  here as a changed check: it also hovers the most populous frozen country, scans its panel and the Table, and
  requires such a pass. No expected value changes and nothing is loosened; U10-7's lines are unchanged.
- **RI-G2R0-5** (when all five pairs are within a point, the template's middle sentence is false) goes to stage 5's
  list; plan 2.2.1's template is unchanged in stage 2.

**G2's record (3 November 2026).** G2 passed on 2 November in round 2 of its bounded rounds, after two fix rounds
(round 2's first attempt was paused by the user and resumed): `npm test` with the expected failures only (440 tests,
435 pass; spec-check items 4, 8, 11 and 16), the whole smoke 443 of 443 (U12-4 22 of 22), the drawer fit at the four
sizes (lowest slack 9.5 px, at 375×760), A13 at 2,817 ms against 3,000, and the fragment at 1,587,982 bytes (+19,443
since `1025b05`, 13 under stage 2's budget; +47,922 since `b299815`, under the 49 KB alert). R-I, R-A and R-H passed
with no must-fix item. This record is committed with G2 and exposure entry 61.
- **Wording-only changes.** None beyond the checks the rulings above name: the gate matched every smoke hunk since
  `1025b05` to R's list, to plan 4.3 and to this section.
- **The paused attempt's lost failure.** Round 2's first attempt, stopped by the user's pause at about 1,770 s, had
  logged one smoke failure among its first 253 results, before 540 s; its wrapper kept counts only, so the check's id
  was lost. The equality checks U14-4, U14-9 and U14-10 are excluded by the smoke's fixed order (they run after
  3,300 s). U12-4 is excluded by the attempt's own progress readings: at 1,110 s it had 259 results and 263 output
  lines, and after any U12-4 failure the axe matrix's record line would already have printed (264 lines), apart from a
  window of tens of microseconds; that path would also need the first axe pass to throw seconds after it started and
  the run then to slow by about a third, which the load log does not show. The failure was one of the earlier checks
  (the base pages, U7 to U11, U12-2, U12-3, U12-9 or U12-10) and printed on one line with no warning. On the user's
  decision (3 November) G2 rests on its complete runs on this tree (443 of 443 twice, and 442 of 442 once with the
  seed-dependent last-stand row absent), and the failure is recorded as unidentified. From stage 3, every gate's smoke
  wrapper writes each failing id and its time to disk at once.
- **Round 1's second start.** Its one failure, U12-1, came in the same second as the connection drop that ended that
  start, 8 s before a logged sleep; its detail line was not kept. U12-1 passed 5 of 5 in the third start on the same
  tree, run under caffeinate. It is recorded as a sleep interruption.
- **Carried.** The reviewers' open should-fix items join the orchestrator's list for stage 5's re-check (U); RA-G2R0-5
  goes to stage 4 with U14-26; RH-G2U-3 applies to every later wrapper (error-like lines by type and count only);
  RH-G2L-1 (the judge reads a line with an escaped newline as one line) goes to the printer's known limits.

**Stage 3's stop and the user's answers (3 November 2026).** Builder E's second session (e3b) stopped under §6.2 on
two items, and builder X raised a third; the user chose as follows. This paragraph binds the rest of stage 3, G3 and
the later gates, and its figures replace the ones they name wherever this plan gives them.
- **ER-1's cover stays as §2.3 says.** It shows on every load that decodes a saved exercise record, before or after
  the reveal: no demo is started or drawn and no run is built until Discard. E's own exception (the demo playing
  behind the cover once an exercise is revealed) is removed. The smoke checks that open a later page in the same
  browser context, which neither §4.3 nor this section listed, are registered here as step-only changed checks: the
  smoke's shared `openPage` and `p10Open` accept a shown cover as the page's ready state, and a check whose later
  steps need the page's run first presses Resume (if it checks the exercise) or Discard twice (if it checks the page
  outside the exercise). The members found so far are U10-2, U10-3, U10-7, U10-9 and U10-11's planner pages; a further
  member that the U11, U12 or U14 subsets or the whole smoke find joins this list under the same rule. Each change is
  named with its id and file:line in the builder's report and checked at the gate: no assertion is removed or loosened
  and no expected value changes. A member that needs more than such a step is a §6.2 stop.
- **Size: both bounds rise by 20,000 bytes.** The fragment's bound becomes 1,640,000 bytes and the offline file's
  2,220,000, in place of 1,620,000 and 2,200,000 wherever this plan names them (D19, §1.3, §5.3, §6.1 item 8 and
  §6.2); the 3 MiB limit is unchanged. At the stop, stage 3 had grown by 24,499 bytes since G2 (budget 20,480) and the
  running total since `b299815` was 72,421 bytes, past the 69 KB alert. B12-5 stays a changed check under its name: E
  re-pins `FRAGMENT_BOUND`, `OFFLINE_BOUND`, the test's name and its comment in `test/build.test.mjs` (lines 32–36 and
  594–596 at `b2471ee`). Stage 3's budget becomes 28 KB (28,672 bytes; running total 51–72 KB), so §5.3's alert is
  77 KB at G3, and 88 KB at G4 with stage 4's 9–11 KB. Nothing is dropped for size. A39 records the new bounds. The
  comment at `build.mjs` line 43 still names the old offline bound; `build.mjs` has no owner in §5.1, so the comment
  goes on the final review's list.
- **The report's "1 true victim".** ER-17's singular also applies to the written report's own reveal line when exactly
  one victim is true. E, who owns `src/exercise.js` after X's hand-over, makes the change; P11-X6's allowed
  differences gain that one line for that case only, and every other line of the report stays as P11-X6 pins it. X
  kept `desk.reopenBlocked`'s value (U10-3 pins it) and added `desk.reopenAnswer` for the answer case, which needed no
  ruling.

**G3's allow-list stop and the user's answer (3 November 2026).** E's second session finished: the whole smoke passed
449 of 452, its three failures U12-1 (a), (b) and (c) only; stage 3 had grown 24,666 bytes of its 28,672, and the
running total since `b299815` was 72,588. Agent I's allow-list step then stopped under §6.2 before any write, because
U12-1 failed in three ways that no fixture entry can express. `tools/en-identity.mjs`, frozen by §1.2 item 6, presses
Play once in its halt session, which D14 now arms rather than plays, and its resume reload waits for a run that ER-1's
cover does not build; and the pseudo-locale cross-check missed 8 texts in the brief's section-2 list. The user chose
as follows.
- **Two step-only changes to the tool, made by I.** The halt session presses Play again when it is armed, as the
  smoke's Play presses do (§4.3, D14). The resume reload accepts the shown cover as ready, as `openPage` and `p10Open`
  do (the paragraph above), and presses Resume only if a later step of that session needs the run. No assertion,
  state, session or comparison is removed or loosened, the K4 and `#g-real` guards are untouched, and no line the
  filter withholds is edited. This is the one exception to §1.2 item 6 for this file: it gets its own line in A39, and
  R-H reviews it at G3.
- **The pseudo-locale misses go to E.** E finds their cause and fixes the page so that the brief's English and
  pseudo-locale pages have the same structure, with a check that fails without the fix; a fix that would need a change
  to the tool is a §6.2 stop. Then I writes the fixture's entries for stage 3's groups with the tool's changes in
  place, and the p12 identity group passes before G3 runs.

**The user's direction on size (4 November 2026).** Size is not a reason to stop, trim or drop anything; the aim is
the best result, as the user said of the spec's room on 15 October. This replaces §5.3's budgets, running totals,
alert and drop order, the stage budgets and alerts in the paragraphs above, and the size stops in D19 and §6.2. It
applies from gate G3's round 3 on, and to every later stage.
- **Gates report size as a fact.** Each gate still measures both files by `stat` and reports their sizes and growth as
  plain numbers. A figure above any number in this plan is not a gate failure, a must-fix item or a §6.2 stop, and no
  item is dropped for size.
- **B12-5's pins.** `FRAGMENT_BOUND` and `OFFLINE_BOUND` stay at 1,640,000 and 2,220,000 until a build passes one. The
  builder then raises that pin by 20,000 bytes, with the test's name and comment, and names the change in its report;
  no ruling is needed. A39 records the final figures, and §1.3, §6.1 item 8 and SPEC follow them.
- **What stays.** §6.1 item 8's other three conditions hold: the offline file under 3 MiB, the fragment under 2 MiB,
  and two byte-identical builds. If a build would reach either ceiling, the orchestrator tells the user.

**G3's last round and the user's answer (5 November 2026).** Round 4, the bounded last round, left two must-fix items,
which is a §6.2 stop. The gate itself passed: the whole smoke 452 of 452 in one uninterrupted run, and the
`ProtocolError` that ended round 3's first smoke did not return. R-A passed. The user chose one more small round.
- **Round 5, two fixes only.** RI-G3R4-1: round 4's deferred draw lets `exPlMarks` cancel the armed words in
  `#ex-status`, so "Discard this plan?" goes unsaid after a press on × that ends an edit bringing a new problem.
  RH-G3R4-1: U14-16 reads layout with no guard (exposure found: none); E adds `p14Guard` at the two places R-H named,
  and no assertion or expected value changes.
- **Its limits.** The gate runs in full. R-I and R-A check only those two fixes and regressions in the lines they
  change, and R-H audits the round. A must-fix in this round is a listed fix that is missing or does not work, a
  regression in those lines, or a broken rule; every other finding goes to stage 5's list. A must-fix left after round
  5 is a §6.2 stop.
- **The carry-over wording (RH-G3R4-2).** The page words an inject not issued as one that will carry over
  (`desk.playDue.*`, `fac.carry.*`), where D14 and §2.4.3 give other words. E tried the plan's words in fix round 1,
  the filter withheld those lines, and E reverted without stopping. The meaning is unchanged and the current lines
  pass every screen, so they stay. The user was told on 5 November, and A39 records it.

**G3's record (5 November 2026).** G3 passed on 5 November in round 5 of its bounded rounds, after five fix rounds;
the user paused rounds 3 and 5, and round 5 is the answer above. On the final tree: `npm test` with the expected
failures only (446 tests, 440 pass; D13-3 and S-1 at top level), spec-check items 4, 8, 11 and 16 only, each guarded,
the whole smoke 452 of 452 in 3,733 s, one uninterrupted run, two byte-identical builds, the lowest lever slack 9.5 px
at 375×760 touch, and A13's worst warmed-up median 2,794 ms. U14-13, U14-15 to U14-19, the exercise checks, P10-2 and
the changed P11-X6 pass. R-I, R-A and R-H passed round 5 with no must-fix item, and no round found an exposure. Plain
numbers: fragment 1,616,468 bytes, offline 2,194,031 bytes; stage 3 added 28,486 and the package so far 76,408.
B12-5's pins were not passed, so neither moved.
- **Wording-only changes.** None beyond the checks the paragraphs above name: the gate matched all 34 smoke hunks
  since `b2471ee`, and the test-file hunks, to the reported lists, to plan 4.3 and to this section. No pre-package
  assertion is loosened.
- **The identity guard.** `tools/en-identity.mjs` changed in the two step-only places the answer of 3 November allows
  (2 hunks, sha256 `6737cfc4`). The fixture keeps its 82 old entries and adds 76, each anchored, with an `only`. R-H's
  proof by counts found 0 newly allowed K4 or `#g-real` rows. Two stale entries remain (`p14-D14`, `p14-ER-14`;
  RH-G3R5-1), and agent I removes them at the next allowed step.
- **Round 3's lost connection.** Round 3's first smoke ended at 3,232 s when U14-1 threw a ProtocolError. The cause is
  unknown and the power log shows no sleep. It did not come back: rounds 3, 4 and 5 each ended on a complete run, the
  last two 452 of 452.
- **Paused attempts.** The pauses stopped round 3's second smoke at 316 passes and round 5's first smoke at 315, each
  with no failure logged. Neither counts toward the pass; round 5 reran the gate whole. The stopped folder was
  screened by R-H's script at G3's close, and entry 62 records its reads.
- **Round 5's two fixes.** `exPlMarks` no longer speaks over the armed words (RI-G3R4-1), and U14-16 gains real
  presses on × that fail without the fix. `p14Guard` now stands before every layout read in U14-16 (RH-G3R4-1). R-I,
  R-A and R-H confirmed both, and no assertion changed for the guard.
- **Carried.** 17 open items join the orchestrator's list for stage 5's re-check (U), and among them are RA-G3R4-1
  (after Enter, Copy moves off-screen for keyboard users, a regression against `b2471ee`), RI-G3R4-2 (a real press on
  a row's list still loses it), RI-G3R4-3 (U10-11's dead scroll step), RI-G3R5-1 (a problem held back by an armed × is
  not said later; it stays on the form and no press is lost) and RA-G3R5-2 (× is 32 px on tablets). RH-G3R4-5,
  RH-G3R5-3 and RH-G3R5-4 go to stage 4's briefs. 10 items are closed. A39 owes the tool's line, the final sizes, the
  carry-over wording, E's note on what the sticky bar holds (RI-G3R2-11) and the comment at `build.mjs:43`.

**The user's decision on stage 4 and the final review (5 November 2026).** Stage 4 has no majors, so the user was
asked whether to keep it, and whether the final review should stay at the end. The user took the recommendation. This
paragraph binds the rest of the package.
- **Stage 4 stays.** Plan 5.2 item 5 stands: builder P, then gate G4 with R-I, R-H and R-A.
- **The final review moves.** The independent final review and the two skeptics of plan 8 leave plan 5.2 item 8 and
  run beside stage 5, after its re-check and before G5, so that their fixes land before the documents and the
  re-point. Their fixes go to the stage's owner as stage 5's do, and G5 runs after them. The order is now: stage 4 and
  G4; stage 5's re-check and the final review; G5; stage 6 and G6; acceptance by I; then only with the user's
  approval, plan 5.2 item 9. A fix found at acceptance still re-opens the page files, and the re-point and the docs
  tests are then re-run. The final review keeps the items already sent to it.
- **Two touch items join stage 4.** RA-G3R3-3 (the exercise's controls at 768×1024 touch) and RA-G3R5-2 (the sheet's ×
  at 32 px) fall under RS-7's close buttons and U14-26's "every control", with RA-G2R0-5. They move from stage 5's
  list to stage 4, and U14-26 names their nodes.
- **Stage 4's briefs.** Size follows the user's direction of 4 November from the start. RH-G3R4-5, RH-G3R5-3,
  RH-G3R5-4 and RH-G3R2-5 go into the briefs. Agent I removes the two stale allow entries at stage 4's allow-list step
  and reports the count RH-G2R2-4 asks for. `tools/en-identity.mjs` takes no further change.

**Stage 4's flags and the user's answers (5 November 2026).** Under "Flags before building", agent I stopped before
any code: eight groups of pre-package checks would change, and neither plan 4.3 nor this section lists them. The user
took all three recommendations. These are changed checks; nothing is loosened, and each takes exactly the new value.
- **DM-15's labels.** The keys `tl.log.0`, `tl.log.1` and `tl.log.hospital` stay and their values drop "(log)".
  `test/terms.test.mjs` re-pins the zombie fixture's two values and the hospital value.
- **RS-12's one name.** U-1's regex in `test/build.test.mjs` re-pins to the one name. U-5's narrow check in
  `tools/smoke.mjs` keeps its place, reads the button's text, asserts "How it works" and takes that name in its title.
  This is the one name change under plan 4.3's "names kept".
- **DM-8's bins.** U11-3's `band`, its class reads, its region dots and its legend string, and the P11-T test of the
  share-ever-infected map in `test/terms.test.mjs`, re-pin to DM-8's bins and None class. The zombie ramp's assertions
  stay as they are.
- **DM-4's words.** The rule against "infectious" and "severe" on the Derived line stays, and so do its two assertions
  and the test's name. The list uses plain words in their place ("Infected, can't pass it on yet", "Can pass it on
  before symptoms", with the share of all spread), and "latent" goes. Plan 2.6.5's sample labels give way to this. The
  hospital sentence and the placeholders stay; only the test's pins of the sentence and its rendered text change.
- **DM-4's form.** `#pg-derived` stays one rendered text of `setup.derived`, with line breaks in the value and CSS
  showing them. U11-2 does not change.

**Stage 4's second flag and the user's answers (5 November 2026).** Builder P stopped under plan 6.2 before any code.
The user took both recommendations.
- **The at-risk note.** DM-8's bins end the palest shade at 0.1%, so the note "every country stays in the palest
  shade" would be false for at-risk shares from 0.1% to 20%. `legend.metric.atRisk` becomes "Only {pct} of people can
  catch this disease, so no country reaches the strongest shade." Its two pins in `test/terms.test.mjs` re-pin to it
  and join DM-8's changed checks. The note's condition stays, with its pin, so nothing is loosened.
- **Collapsed's hatch.** Plan 2.6.2 stands with one addition: Collapsed gets its own fill and keeps its coarse hatch
  beside it. A line in the guide's protected text mentions hatching and cannot be read, so keeping the hatch means
  that line cannot go false. A39 records this.

**Stage 4's third flag and the user's answers (5 November 2026).** Builder P's second session stopped under plan 6.2,
with its work so far kept in the tree. RS-12's one name reaches the help link, and two pre-package checks that neither
plan 4.3 nor this section lists pin the old long name in the help text. The filter withholds both lines. The user took
both recommendations.
- **The two withheld lines.** One in-memory script replaces the old long name with "How it works" at
  `test/build.test.mjs:232` (U-1's list of words) and `tools/smoke.mjs:619` (the list in the "?" help check). It
  changes nothing else on those lines, prints only "done" or the failure, and nobody reads them. Both are registered
  changed checks, each takes exactly the new value, and their names stay.
- **U-5's other title.** `tools/smoke.mjs:1043` takes "How it works" in its title. This is a second named exception to
  plan 4.3's "names kept", after U-5's narrow check. The check's logic does not change.

**G4's stop at spec-check item 16 and the user's answer (6 November 2026).** G4 stopped at the spec-check step, before
the build, the whole smoke and the reviews. Item 16 failed beyond its one expected entry, which plan 5.2 and plan 6.2
make a stop. The two extra entries come from U14-22's colour-vision check in `tools/smoke.mjs`, which quotes a CSS
custom property and a prefix string. Item 16's pattern reads any quoted string that starts with two dashes as a tool
flag; neither of these is a flag. The user took the recommendation.
- **The reshape.** P changes only stage 4's own lines, `p14Token` and U14-22's call and reads of it: the names are
  written without the two dashes and the helper adds them. No assertion, threshold, guard, SPEC line or spec-check
  line changes, and nothing is registered. P shows the check still reads real colours and can still fail. Item 16
  returns to its one expected entry, and the gate runs again in full from its first step.

**G4's record (7 November 2026).** G4 passed on 7 November in round 3 of its bounded rounds, after item 16's reshape
and three fix rounds. On the final tree: `npm test` with the expected failures only (450 tests, 444 pass; D13-3 and
S-1 at top level), spec-check items 4, 8, 11 and 16 only, each guarded, the whole smoke 462 of 462 in 3,953 s, one
uninterrupted run, two byte-identical builds, the lowest lever slack 9.5 px at 375×760 touch, and A13's worst
warmed-up median 2,842 ms. The gate passed in each of its four rounds. R-I, R-A and R-H raised 13 must-fix items in
rounds 0 to 2, all fixed with checks that fail without them, and passed round 3 with none. No round found an exposure.
The fragment is 1,633,698 bytes and the offline file 2,211,261 bytes.
- **Changed checks.** The gate matched every changed line since `ccfcd60` to the reported list and to the answers
  above, and no pre-package assertion is loosened. U14-12, a stage 2 check of this package, changed in fix round 3: on
  a chart under 600 px the reveal's caption now stands below the chart (RI-G4R2-1), so its read follows, with a fifth
  size and a 15th run.
- **The identity guard.** `tools/en-identity.mjs` has no diff since `ccfcd60`. The fixture loses the two stale entries
  (`p14-D14`, `p14-ER-14`) and gains 53, each anchored, with an `only`, which makes 209. R-H's proof by counts found 0
  newly allowed K4 or `#g-real` rows. One new entry, `p14-ZM-6`, removes a stored hashed legend text, 108 or 116
  differences a run on top of the 944 a run under earlier entries. R-H ruled it no K4 text, so it raised no plan 6.2
  question.
- **Two lost whole runs.** Round 3's first smoke ended at 3,888 s on a lost connection, 5 s before the power log shows
  clamshell sleep on battery. It counts for nothing, and the rerun passed whole. p4a's one whole smoke ended at
  7,663 s during such a sleep on 5 November. In both the timing is the only link to the sleep. No check failed before
  either end.
- **The speeds on phones.** Under 400 px the radios show 2, 5 and 15 with no unit while paused or in Ready, until Play
  puts days/s on the status line. Their names stay full. That is the agreed cost of keeping the row at 61 px
  (RI-G4R2-2), and stage 5's phone reviewer decides (RI-G4R3-2, RA-G4R3-1).
- **Carried.** Ten open items join stage 5's re-check, among them four small test gaps (RI-G4R3-3), Trace against
  untouched land (RA-G4R0-5) and the empty band in disease mode (RI-G4R0-4); with stage 3's 14, stage 5 holds 24. Two
  need the user before stage 5 acts: the button's tooltip, which keeps the long name (RI-G4R0-6), and the nine stage 4
  lines the filter withholds on one ordinary token, which no reviewer has read and where any fix is a plan 6.2 stop
  (RH-G4R0-4). Two go to agent I's next step, five to the briefs, and 30 are closed. RA-G3R3-3, RA-G3R5-2 and
  RH-G3R5-1 are done. A39 also owes the three exemptions in `P14_EVERY`, Collapsed's hatch, the changed checks and the
  new hooks `ZedDebug.ghostEdge`, `ordersMarked` and `boardSort`. Stage 6 owes the new `--st-c` and the two old names
  in SPEC.

**Stage 5's rule 12 stop and the user's answers (7 November 2026).** Checker C2 stopped stage 5's re-check under plan
6.2's last item. Its scripts pressed arrow keys meant for a slider in a closed fold. A focus call had failed silently,
so focus stayed on the checked preset and the keys walked the preset group to two held-out presets. No run started, no
screenshot was taken, and no preset name or K4 text was printed. One parameter value of each of the two presets was
printed in that agent's own tool output, so it stands in the session's private transcript. By the agent's account it
is in no file, and the orchestrator has seen neither value. The final review had not started. The user's answers bind
the rest of the package.
- **The breach.** R-H audits all twelve re-check folders before anything else runs, without re-running any script that
  presses a key. The next exposure entry records the breach. If the audit finds anything more, the package stops
  again.
- **The stricter rule on keys.** Every agent that drives the page from now on presses keys through one helper. Before
  each press it reads `document.activeElement` and refuses unless that is the exact element it means; a focus or click
  call is never trusted to have moved focus. After each press it reads the checked preset's `PRESET_ORDER` index and
  stops at once unless it is 0 or 1, before it reads anything else. No slider value or parameter is read while another
  preset could be checked.
- **C2's unfinished checks.** A fresh checker finishes what C2 left: DM-8's at-risk note and bins row by row, and
  whether DM-11's easing is on the page. C2's other verdicts and its 28 item rows stand.
- **The tooltip (RI-G4R0-6).** The guide button's tooltip takes the one name, "How it works (G)", in `src/index.html`
  and `src/app.js`, and U-1's pin at `test/build.test.mjs:127` re-pins to it. That is a changed check, and nothing is
  loosened.
- **The nine withheld lines (RH-G4R0-4).** They stay as they are. A39 records that no reviewer has read them and that
  U14-23's mutation runs cover their behaviour. A fault found there still goes to the user first.

**The audit's result and the user's answer (7 November 2026).** R-H's audit found more than C2's breach, so the
package stopped again. The user chose to record it all and go on. The next exposure entry holds everything below, and
the final review, the two skeptics and the fresh checker run next.
- **C2's account, corrected.** c33 printed the slider's position, value text and readout at each step, so each
  held-out preset's value was printed five times. c32 ended with a held-out preset checked, and read no index. c16 may
  have made the same walk, in up to 144 presses. By C2's account it printed no parameter, and it left no output. It is
  not to be re-run, so that stays unsettled. No other script of the 567 could have walked.
- **One line of the exercise.** U5 printed up to 400 characters of the text of `src/exercise.js` line 42 and 15
  characters of a copied record to its own tool output, and U4 kept 40 characters of it in three log files, deleted
  unread. The filter withholds that line by its name scan. It holds no name of the printer's list, and R-H ruled it no
  preset surface.
- **R-H's own read.** A read of `src/sim.js` printed fragments of three sliders' step lists, and one grep used a
  folder glob.
- **What it touched.** No file in the repository changed, and no verdict used such a number. C2's result for the three
  sliders of the inner fold counts for nothing until the fresh checker sets them at preset 0 by named id (RH-S5-3).
- **Later briefs.** For a saved plan or record, agents print and keep lengths and the first line only (RH-S5-4). The
  judge's ordinary-word false positives go in the briefs by count (RH-S5-5). The withheld lines of RH-S5-6 were never
  seen and need no fix, so each is a record only.

**The re-check's result and the user's answers (7 November 2026).** Stage 5's first part finished: six reviewers, six
checkers, the fresh checker, R-F and the two skeptics. No guarantee broke: the engine, the codes, the records and the
fog rules are as they were at b299815. Eleven of the 18 majors are fixed. ZM-4, FW-1, FW-2, EP-4, EP-6, ER-6 and ER-8
are in part, and U6-1 is a new major: on touch a swipe moves a lever. Item 3 fails one path (a country picked with
World response open in the rail), and item 1 fails one load (reduced motion on a phone). The full triage is 175 ids,
each with one decision, in the work folder.
- **The user's answers.** Fix all 141 ids in the list; a polish fix that turns risky may move to the record with its
  reason. Record 17 with their reasons in A39: ZM-11, ZM-13, ZM-14, C1-4, C1-6, U3-4, U3-7, U5-7, C5-3, C5-7, C6-1,
  U6-9, SK1-15, RA-G4R0-10, RS-1, DM-11 and RA-G4R0-5. Six carried ids go to stage 6.
- **The odds panel under fog (U3-4).** It stays as it is and is recorded. A fix would add a fog rule. The panel
  replays from day 0, as it did at b299815, so it holds no truth of the run on screen.
- **`build.mjs` line 43 (RF-5, SK2-2).** The comment stays, since `build.mjs` is frozen (plan 1.2 item 6), and A39
  records the real figure.
- **The fix round.** One builder at a time, each with its stage's files: D, then R, then E on the planner, E on the
  running exercise (with X's `src/exercise.js` part, under plan 3.3), then P, then I's allow-list step, including
  RI-G4R0-9's text and entry 69's narrowing (RH-G4R3-2). The tooltip takes the one name in this round.
- **Checks in the fix round.** "Fixes come with checks" stands; one check may cover several ids of one fault. Package
  14's own checks (U14 and P14 ids) may take new steps and values for these fixes, and each new step must be able to
  fail. A pre-package check outside plan 4.3 that a fix would need to change is a plan 6.2 stop for a major or a final
  review MUST. For a minor or polish item the builder leaves the fix out and lists it, and the item goes to the record
  with its reason.
- **G5.** As G4, with six re-run reviewers and six checkers driving every fixed id and items 1 and 3 at the four
  sizes, under the stricter key rule. A major not fixed after this round is a plan 6.2 stop.

**G5's first stop and the user's answer (8 November 2026).** The five builders and I's allow-list step finished. Each
of the 141 ids is fixed, apart from six parts left with their reasons, none of them a major or a MUST. Gate G5 then
stopped at the spec check, before the engine checks and the build, and changed no file. `npm test` had the expected
failures only (453 tests, 447 pass; D13-3 and S-1 at top level). Spec-check item 11 failed its guard. The builders had
cited re-check findings in new smoke lines, and the re-check's ids U1-n to U6-n have the form of the smoke's own check
ids, which item 11 reads wherever they stand. 23 of them are not registered. About 16 more match older checks, such as
U4-4 and U6-1, and so read as citations of the wrong check.
- **The user's answer.** On this round's new lines in the smoke, the page code and the tests, every citation of a
  re-check finding takes the form `rcU3-2`, which no check reads as a check id. Citations of real checks, page text,
  this plan and `test/fixtures/en-identity.json` stay as they are, and the renaming moves no line. Agent P makes the
  change. P also adds the one test extension the brief left without its text, RI-G4R3-3 (a): from a past day with
  focus on +1 day, a Replay says the run's words and no day. Item 11's guard is the check for the renaming. Then G5
  runs again from the start, and the reviews follow as planned.
- **Five parts left, for the record.** RA-G2R1-4 on a phone's route steps and board rows, where U7-10 and a phone
  end-card check pin the card's close button; DM-14's third point, the 44 px links on touch; U6-2's reveal button
  label, which U10-4 pins, and its tiles, which the ruling did not cover; and RA-G3R3-4's saved report chart size,
  whose styles sit in the header P11-X6 pins. Each sits outside plan 4.3 or the ruling, and each is a minor or carried
  item. RI-G4R3-3 (a) is no longer left.

**G5's second stop and the user's answer (8 November 2026).** P made the renaming and RI-G4R3-3 (a), and G5 ran again
from the start. It changed no file apart from `dist`. It fails two pre-package checks, U12-8 and E21, which passed at
G4. Both are regressions of this round, to be fixed in the page, not in the checks: SK1-10's month line on the phone's
where-and-when button is cut with an ellipsis, and SK2-1's taller left column makes the setup drawer scroll at
1440x900. R-I and R-A both fail, with 3 and 6 MUSTs: the two checks, the disease short label on a phone without
"illustrative", and four places where focus is lost or left off screen. The re-run of the zombie play stopped at ZM-4.
Every route passes at 1440x900, 1280x720 and 768x1024 touch. On a phone, after two region links in a row, the sheet
keeps its scroll past the orders for every later route. b299815 failed every phone route, so this is not a regression.
The checkers found the other seven open majors and U6-1 fixed, and the majors fixed at stage 5's first part still
hold, apart from ZM-1 to ZM-3, which were not re-run. The zombie play's checker and R-H did not run.
- **The user's answer.** One more fix round, for ZM-4 alone. The zombie play's re-run and its checker run again in
  full and do not stop for ZM-4; R-H follows. G5's fix round then fixes ZM-4's phone fault with the other MUSTs, and
  the re-check after it drives ZM-4 at every size and route. A ZM-4 still not fixed then is a plan 6.2 stop, with no
  further round. This departs from plan 6.2's "a major still not fixed after one fix round" for ZM-4 only, and A39
  records it.

**G5's third stop and the user's answer (9 November 2026).** The zombie play's second re-run and its checker ran in
full, and R-H passed. Fix rounds 1 and 2 followed, each with its allow-list step, gate, reviews and re-check. G5
passes on round 2's tree: 504 of 504 smoke checks, `npm test` with the expected failures only, and the engine as it
was. R-A and R-H pass. R-I has one MUST left: a package 14 test that cannot fail for 12 keys. Round 1's re-check found
ZM-4 fixed. Round 2's re-check found one phone route still failing at every width from 320 to 699 px: a region link of
the country already open, right after a region link opened it, scrolls the sheet to the region's row, and Ground
flights and Seal borders leave the view. Round 2 did not touch that code, so round 1's re-check missed the route. The
cause is one test in the phone sheet's scroll, which reads the sheet's own earlier scroll as the user's.
- **The user's answer.** Round 3, which runs for R-I's MUST, also fixes this route, with a check that fails without
  the fix. If round 3's re-check still finds a ZM-4 route open, it goes to the A39 record and the package goes on to
  G5's commit, with no round 4. This departs a second time from plan 6.2 and from the answer of 8 November, and A39
  records it.

**G5's record (10 November 2026).** G5 passed on 10 November in its bounded last round (plan 5.4, "Bounded rounds"),
after the first run's stop at item 11, round 0 and three fix rounds. On the final tree: `npm test` with the expected
failures only (455 tests, 449 pass; D13-3 and S-1 at top level); spec-check items 4, 8, 11 and 16 only, each guarded;
the engine as it was; two byte-identical builds; and the whole smoke 504 of 504 in 4,747 s. A first whole run counted
503 of 503: the end card's last-stand check runs only when the real-time desktop run ends with a last-stand row, as in
G2's record. Drawer fit lowest 9.5 px at 375x760; A13 2,821 ms. The fragment is 1,665,350 bytes and the offline file
2,242,913 (+125,290 since `b299815`). A builder raised the offline pin to 2,260,000 in part B; the fragment pin stays
1,680,000. R-I, R-A and R-H passed with 0 must-fix items.
- **Round 3 and the last round.** Round 3 fixed ZM-4's last route (the phone sheet now reads only a scroll past its
  own route as the user's) and R-I's MUST on 12 unused keys, so no ZM-4 record was needed. Three MUSTs were left, all
  one problem: about 63 key presses in package 14's older smoke steps stood outside p14Key and p14KeyAt, the worst a
  run of ArrowLeft presses in the disease drawer after a focus that was not checked. Nothing walked. Round 4 fixed
  only those. Every key press of the package 14 groups now goes through the two helpers (p14KeyAt gained a Shift
  option and a Tab-walk option), and a count-only pin in `test/build.test.mjs` fails if a direct press comes back. A
  mutant that closes the drawer's fold makes the step fail by refusal, with no key pressed. The pin's known limits
  (key routes by CDP or synthetic events, and the helpers' refusal itself) and leakScan's one synthetic Enter go to
  A39.
- **The identity guard.** `tools/en-identity.mjs` has no diff since `d165ace`, and `build.mjs` none since `b299815`.
  The fixture has 249 entries, 40 new and 2 changed against `d165ace`; R-H's proof by counts found 0 newly allowed K4
  or `#g-real` rows in 7,560 probes. Three entries no longer match any difference (213 to 215) and go to agent I at
  stage 6. R-H ruled that `#ec-sub`'s removal-only allowance holds no K4 text (RH-G5R4-4).
- **Withheld lines.** The nine stage 4 lines are byte-identical to G4's and stay unread. Nine new lines are withheld
  by the filter's name scan, each on one ordinary code word, and stay unread.
- **A pause.** On 9 November the user asked to pause when it was safe. The run was stopped at 20:15, six seconds into
  round 4's allow-list step, which had used no tool. On resuming, the 48 finished agents replayed and that step ran
  again from its start.
- **Carried.** `orch/carry-g5.json`: 24 items for A39 (the left should items, the pin's limits and the rulings among
  them); the triage's 17 records and the five left parts; the stage 6 items (plan 5.2's expected failures, the
  triage's six ids, the three stale fixture entries and SPEC's old long name); six items for the briefs; and five
  lines in R-H's own scripts for G6's R-H to class. Entry 64 records stage 5's reads, departures and deletions.

**G6's record (11 November 2026).** G6 passed on 11 November in its bounded last round (plan 5.4, "Bounded rounds"),
after round 0 and three fix rounds. The gate itself passed in all five runs, and from round 0 on none of plan 5.2's
expected failures was left. On the final tree: `npm test` 455 tests, 455 pass, none skipped; `test:perf` 3 of 3;
`test/p14.test.mjs` 6 of 6 in 6.2 s; the docs tests 13 of 13; spec-check 17 of 17 items; the engine as it was; and two
byte-identical builds, equal to G5's (fragment 1,665,350 bytes, offline file 2,242,913). The whole smoke ran in round
0: 504 of 504 in 4,815 s. Rounds 1 to 4 did not run it again, since the two page files, `tools/smoke.mjs`,
`tools/en-identity.mjs` and the identity fixture were identical by sha256 to round 0's. Fit and timing were not
measured again: the build is G5's. R-I for SPEC, R-I for the documents, R-A and R-H passed with 0 must-fix items.
- **Stage 6's changes.** Eleven files against `af5c4ef`, and no page file: SPEC.md (+458 -170; A39, "Package 14: UX",
  and the sections plan 3.1 lists, in place), README.md (+110 -13), CHANGELOG.md (+49 -1), the facilitator guide (+104
  -30), `docs/accessibility.md` (+272 -3, with a new section 10), `docs/offline.md` (5 lines in place),
  `docs/methods.md` (+38 -3), `tools/spec-check.mjs` (the A39 pair and its comment), the ledger and the two fixtures.
  No K4-bearing line was edited, no withheld count rose in any of the seven documents, and 0 of the 1,036 added or
  changed lines hold a name.
- **The re-point.** The ledger keeps its 615 entries in order. 65 `line` values moved (`src/app.js` 46,
  `tools/smoke.mjs` 13, `test/build.test.mjs` 4, `src/styles.css` 2), each found by text equality through `git diff
  -U0`, none in a replaced hunk. The 160 entries of the four held-out files are unchanged and were not read.
  `docs/methods.md` line 22 now cites `src/exercise.js:1604`. The identity fixture went from 249 entries to 247: 213
  and 214 removed, 215 narrowed to its one live key. R-H's proof by counts found 0 newly allowed rows in 7,560 probes.
- **The fix rounds.** Must-fix items by round: 10, 3, 2, 2 and 0. All 17 were fixed. Each was a false or incomplete
  statement in SPEC, the README, the CHANGELOG or `docs/accessibility.md`: counts of G5 that stage 6 itself had
  changed; "never selected" said of the two held-out presets, where U11-2 selects their cards and A39 records the walk
  of 7 November; the result sentence's announcements; the levers' tick strips; and the focus limits below. Of 106
  should-fix items, 44 were fixed and 62 are left. `orch/carry-g6.json` classes the 62: 6 on the page, for the user;
  32 open in the documents; 4 for acceptance's briefs; 20 recorded in entry 65.
- **Put to the user before acceptance.** The reviews reported three things on the page, and stage 6 edits no page
  file. In a disease run from 1,440 px wide the tiles' row grows by a line when a sub-line wraps, and what stands
  under it moves. At 1,280 x 720 the scroll after Start leaves a zombie run's label just above the view. And on a
  phone-width view a control that takes the focus can lie wholly under a fixed sheet (WCAG 2.4.11): under the end card
  while it stays open at a run's end, which is older than the package, and under an open country sheet, for the page's
  last one to three focus stops, which is what package 14's scroll padding leaves of an older fault. A39 ("Known
  limits") and section 10.4 of `docs/accessibility.md` give the measurements. Section 2's result for 2.4.11 is left as
  written until the user chooses between changing the page and changing the result to a partial one.
- **The printer's self-test.** Agent I changed `selftest.mjs` twice (e768d588 to 54262648). Its diff check now tests
  removed rows against HEAD's document, and r7s pins SPEC's ten K4-bearing lines at their new numbers (1996, 2479,
  2481, 2508, 2510, 3010, 4241, 4245, 4274 and 4378). R-H reviewed both at round 0, found that neither weakens a
  check, and found the file unchanged in rounds 1 to 4. `print.mjs` and `rh-test.mjs` are unchanged. The printer
  withholds by line, so a short fixed string given to its grep printed table rows that name nothing into two agents'
  own output (RH-G6R0-5). R-H classed it as a limit of the printer, and entry 65 records it.
- **Beyond plan 5.2's G6.** The orchestrator added a second R-I, so that SPEC and the documents each had a reviewer of
  their own; R-A, for the documents only; and the rule that a later round runs the whole smoke only if one of its
  inputs changed. In round 0 R-H deleted its five held scripts of stage 5 unread and closed RH-G2L-1 and RH-G5R0-3.
- **A pause and a stop.** On 11 November the user asked for a safe pause. The run was stopped at 07:53, six seconds
  after R-H's round 2 result, with the tree's hashes unchanged, and resumed at 16:25. At 18:30 fix round 4's first
  start ended when the account's usage credits ran out, with no result and no file written. The user said to try
  again, and the round ran from its start at 18:54.
- **Not yet in A39.** A39's Status and its "Stage 6, the records" end at fix round 3. This record carries the fourth:
  README 1378; SPEC 2576 and 4176, in place; `docs/accessibility.md` 479, 488 to 490 and 501 to 529. The open document
  items wait for the edit that follows the user's choice. Entry 65 records stage 6's reads, departures and deletions.

**G6's stop and the user's answers (11 November 2026).** After the G6 commit (`89cf0e7`) the orchestrator put to the
user the choice that A39's known limits and section 10.4 of `docs/accessibility.md` leave to them, as two questions,
each with its options. G6 had passed, so this was not a gate's stop under plan 6.2.
- **Hidden focus (WCAG 2.4.11).** Asked: on a phone-width view, which a desktop window at 400% zoom also gives, a
  control that has the keyboard focus can be completely hidden under a sheet: under the end card at a run's end, and
  under an open country sheet for the page's last one to three controls. How should package 14 handle it? The options
  were to fix the page now, or to mark the result partial and fix it later. The user chose to fix the page now, as it
  was put to them: the end card closes when keyboard focus lands outside it; the page's end is given room under an
  open country sheet; and a keyboard check covers both.
- **The two layout items.** Asked: the tiles' row that grows by a line in a disease run from 1,440 px wide, and a
  zombie run's label left just above the view at 1,280 x 720 after Start. The options were to fix both with the page
  fix, to keep them as recorded limits, or to fix both in any case. The user chose to fix both with the page fix.
- **Stage 7.** These four page changes are a new stage after G6, with its own gate, G7. Its order: a design step in
  which no repository file is edited (P designs, two skeptics try to refute the design, P revises); this plan's record
  of the design and its rulings; the build by P, with I's allow-list step; the documents by S and I, which also take
  the open document items of `orch/carry-g6.json`; the ledger's re-point; then G7 in full, with R-I, R-A and R-H,
  under the bounded rounds above. Plan 1.2, 1.4, 1.5 and 6.2 bind stage 7 as they bound stages 1 to 6. Acceptance
  follows G7. Exposure entry 66 is stage 7's.

**Stage 7's design and its rulings (12 November 2026).** The design step ran on 11 and 12 November with four agents. P
designed; skeptic 1 (the guarantees) and skeptic 2 (accessibility) each failed the first design, with 1 and 3 must-fix
items and 7 and 9 should-fix items; P's final design applies all four must-fix items and answers every item by id. No
repository file was edited and no smoke, test or build was run: every figure is a measurement of the page as built at
`89cf0e7`, with a candidate rule added to the opened page at run time. The final design is
`s7-design2/design-final.md` in the work folder (808 lines). The builder, the reviewers and the writers of the
documents work from it, and its sections 11 and 12 give the builder's steps and the existing checks to run after each.
- **The end card (change 1).** On a view under 700 px wide the open end card closes when keyboard focus lands outside
  it, as the user was told. The test is E29's own: a Tab key in the last second, or a return to the window. The focus
  stays where it landed, nothing is said, and the Final edition pill brings the card back. Three additions: the open
  card also pads the page's scroll and gives the page's end room, by its height and 8 px, because E29's test does not
  see focus moved with no key (34, 32, 34 and 32 of 39 stops outside the card stay wholly hidden at 375 x 760, 390 x
  844, 320 x 256 and 699 x 760 without the room, and 0 with it); the slash key counts as a keyboard move; and the
  dock's 0.6 s rule also clears the pill that the dock lifts, which ends the recorded limit RA-G5R3-1.
- **The country sheet (change 2).** `padSheet` gives `main` room at its end, by the open sheet's height and 8 px, for
  both sheets. With it 0 of 52 stops outside the sheet are hidden at the four sizes (2, 3, 1 and 3 as built).
- **The docked transport (an addition; SK2-1).** The fault as built was wider than the user was told. With the page
  scrolled past the transport, the transport is fixed at the window's foot under the open sheet, and its three
  controls (Play, Step, the speed) are wholly hidden when they take the focus there, under both sheets at the four
  sizes; one Shift+Tab reaches them. And in a running exercise the country sheet hides 7 of 63 stops at 375 x 760. The
  design brings the transport back into the page's flow and into view when one of its controls takes the focus under
  an open phone sheet, and the room serves the exercise too (0 hidden). The documents must give the true extent.
- **The tiles' row (change 3).** In a disease run each of the three figure tiles keeps room, from day 0, for the
  longest form its sub-line can take at the present width. The room is a measured inline `min-height`: no style rule,
  and no text left on the page. (The first design kept a hidden generated line, which the identity guard reads;
  SK1-1.) The row then holds at every width, not only from 1,440 px: its spread is 0 in 64 runs. The cost is the row's
  largest height from day 0: 98.4 px from 1,440 px wide (81 growing to 98.4 as built), 200 px at 375 px wide (185
  growing to 200), and 136.1 px at 700 px wide against 120.5. The zombie tiles are not touched.
- **The run label (change 4).** A scroll alone cannot show the label after Start at 1,280 x 720: the label, the tiles,
  the map, its tools, the transport and the Ready cue measure 740 px in a zombie run. So on views at least 1,100 px
  wide and at most 760 px high, outside an exercise, 30 px are trimmed in three places under the map (the map's tools,
  the transport, the cue's margin), and `rdyFocus` scrolls up to the label where Play and the cue's Set stay whole. At
  1,280 x 720 the label's button then stands 7.4 px under the view's top in a zombie run, 23.6 px in a disease run and
  5.6 px with a three-row cue.
- **Where the design stops short.** The run label still does not show after Start on a phone (README 1390 stays true),
  at 1,280 x 720 with fog of war's note open (53 px above the view), and on desktops under about 700 px of height. The
  closing rule shares E29's edges: with no Tab key and no return to the window the card stays open, and the room keeps
  the control in view; a click in a text field within 1 s of a Tab closes the card; and so does the page's own return
  of the focus within 1 s of a Tab.
- **Checks, text and size.** Four new checks, U14-28 to U14-31, in `tools/smoke.mjs`; no existing check changes; no
  new text, key or announcement; no allow-list entry is expected. The build edits `src/app.js`, `src/styles.css` and
  `tools/smoke.mjs` only. The estimate is about 4,100 bytes more in each built file.
- **Rulings (the orchestrator's).** The design asks no question, and each of the four things is done as it was put to
  the user. The additions are taken: they serve the criterion the user chose to meet. The row's height from day 0 and
  the trim are the cost of the two layout fixes the user chose, and are taken. The places where the design stops short
  go to A39's known limits and to `docs/accessibility.md`. The user is told all nine points before G7's result. SK1-7
  and SK2-9 are not applied, for the reasons in the design's section 9.
- **Outside the four changes** (the design's section 10). These are not built in stage 7. They are recorded for the
  user, and A39's known limits take those that are faults of the page: the headline's second line on one day of a
  disease run below 1,440 px wide; the zombie tiles' row, which grows by a line below 1,100 px; New outbreak opened
  from a phone sheet's quick start, where keyboard focus can be left on a control outside the window (SK1-7); the
  slash key with no sheet open on a phone, which leaves the Find field out of the view; the card's own futures button
  on a phone, which closes the card with no pill and leaves the focus on the body; small moves under the tiles under
  fog; and the scrubber at 320 x 256, which is taller than the room above a sheet.
- **Not settled by the design step.** Every rule was emulated only, so the build is the first real run. About 40 of
  package 14's check places at 1,280 x 720 and 1,280 x 700 see the transport and what follows up to 30 px higher;
  three were emulated, and the builder runs package 14's group on a scratch build before the gate. No real phone and
  no screen reader was used. A check from before package 14 that would need a new value or step is a plan 6.2 stop.

**Stage 7's build stop and the user's answer (13 November 2026).** The build ran on 12 November. Session 1 built the
design's steps 0 to 3 and session 2 its steps 4 and 5, in `src/app.js` and `src/styles.css`, and their probes agree
with the design, with one figure corrected below. Session 2 then stopped under plan 6.2: U12-1 (c), package 12's
identity run on the offline file, failed once in an uninterrupted run of the package 12 group, with 6 differences
outside the allow-list and 192,006 allowed. It passed in the seven runs that followed on the same tree. The six rows
were not kept.
- **The investigation (12 and 13 November).** Before the build went on, the orchestrator had the failure investigated,
  with no repository file edited: P and I listed candidates on the page's side and on the tool's side, I reproduced
  and forced each, and a skeptic tried to refute the finding, in two rounds. The headline's 3-second rule
  (`considerHeadline`, in the page as built at `89cf0e7` and at `b299815`) races the identity walk's fixed waits in
  the preset 0 exercise. With the browser slowed by 0.2 to 0.3 s over the capture of the exercise's week 2,
  `#headline`, and at 1,440 px also `#callout`, holds another text in the three states that follow: 6 rows at 390 px
  and 12 at 1,440 px, with the allowed count unchanged. A forced slowdown, a delay threshold, a changed copy that
  fires the rule at once (its rows equal by hash), the cure and the page as built all show it. No candidate in stage
  7's code gives that figure.
- **What is not proved.** The failing run's own rows are lost, so its mechanism is inferred, not proved. The skeptic
  found that the explanation first given, the machine handled on battery during the run, falls at the wrong place in
  the walk. The failure is recorded as "cause not determined from its rows; class older-page inferred". The
  investigation also found the rule's other side (the week 2 baseline depends on a firing that a faster walk could
  undo), an exposure of unknown age on the halt cover under a slowed browser (38 rows, 2 fewer allowed), and an older
  one on the timeline axis's ease, seen only under a forced hold of frames. In 30 quiet runs of (c) none of them
  fired.
- **The user's answer (13 November).** Asked whether to change no check or to add an allow-list entry for the race,
  the user chose to change no check. No check, tool or fixture changes. For the rest of stage 7 and at G7: the
  identity group runs on a quiet machine; every row that a U12-1 run reports outside the allow-list is kept whole by a
  runner outside the smoke, in the running agent's own folder, and is read only through the judge; a failure whose
  sorted rows equal the race's fixed rows by sha256 is run again once alone and once in a whole identity group, and
  the work goes on if both pass; any other row is a failure under plan 6.2.
- **The orchestrator's rulings.** Session 2 found a fault of session 1 outside its own steps: on a phone the demo's
  quick start left the map's top 38 px higher than as built, because `main`'s room is taken away as the sheet closes
  and the browser's scroll anchoring stops for that frame. It is fixed in the build, so that the page stands where it
  stood as built, by a session added between sessions 2 and 3 (s7-b2x), which changes no check from before package 14.
  The design's figure for the tiles' row at 699 px (170.1 px) is replaced by the build's 185.1 px, the height as
  built; the documents take 185.1. Session 2's seven runs after the failure, against "stop at once", are accepted:
  nothing was edited after it. The hardening of `ZedDebug.runTo` (the axis set at once when a run ends inside the
  hook) is not taken.
- **Pauses.** At the user's request the investigation was paused on 12 November from 15:57 to 18:35, at an agent
  boundary, with the tree unchanged; the user then moved the session to another model, and the agents from the skeptic
  on ran on it. Entry 66 records the investigation's reads and departures.

**G7's record (18 November 2026).** G7 passed on 18 November in its bounded last round (plan 5.4, "Bounded rounds"),
after round 0 and three fix rounds. The gate passed every item in all five runs, with no expected failure left. On the
final tree: `npm test` 455 of 455 (`test:perf` 3 of 3), `test/p14.test.mjs` 6 of 6 in 6.29 s, the docs tests 13 of 13
and spec-check 17 of 17; the whole smoke 508 of 508 in 5,555 s (round 3's run; round 4 did not repeat it, since its
five inputs were identical by sha256), with U12-1 5 of 5 on a quiet machine and 0 rows kept; the drawer's lowest slack
9.5 px at 375x760 with touch, as at G5; A13's slowest warmed-up median 2,828 ms against 3,000; two builds
byte-identical, the fragment 1,668,915 bytes and the offline file 2,246,478 (+3,565 each since `89cf0e7`; neither pin
passed). In round 4, R-I for the page, R-I for SPEC, R-I for the documents, R-A and R-H passed with 0 must-fix items
and 14 should-fix items.
- **Stage 7's changes.** Against `89cf0e7`: `src/app.js` +114 -8, `src/styles.css` +12 -0 and `tools/smoke.mjs` +966
  -0 (two pure insertions: the checks U14-28 to U14-31); SPEC.md +97 -47, README.md +13 -8, CHANGELOG.md +11 -2,
  `docs/accessibility.md` +233 -80, the facilitator guide +1 -1 and `docs/offline.md` +5 -5 (its 228 lines kept); 22
  `line` values of the ledger re-pointed; D13-11's fixture refreshed for the listed lines; and one reason text of the
  identity fixture (p14-SK1-10) reworded, with no entry added. No check from before package 14 changed, and no text,
  key, announcement or public member was added. The engine, the data, the codes, the exercise concept and the fog
  rules are unchanged; the protected ranges moved by 106 lines with their text unchanged; rule 9's counts and the
  printer's withheld counts did not rise.
- **The build's fix rounds (13 and 14 November).** The verifiers of round 0 passed the page with 16 should-fix items,
  and the orchestrator opened ruled fix rounds for those that were cheap or showed a statement of the design not met.
  Round 1: the tiles' measuring forms taken from the widest strings the page prints, the room rounded up, the trim's
  height bound raised from 760 to 800 px so that 1,366 x 768 shows the run label (a figure of the design changed), and
  the pill in the true-map strip putting the focus inside the card. Round 2: a check for the rounding (verifier 1's
  must-fix item). Round 3: under fog the share takes the widest form that can occur, after the bound on the reported
  share in `src/official.js` was confirmed (at most 73.62% of the world is ever published). Round 4, the last: the
  measuring form built as the page builds the sub-lines, at the page's own weights and at the sub-line's layout width,
  which withdrew the round 2 ruling that had sent that margin to the record. After every round the identity group
  passed 5 of 5 with 0 rows, and the last verifiers passed with 7 should-fix items, all sent to the record.
- **What stands against the design.** The forms `>99.9%` (a run without fog), `<0.1%` (under fog), `+88.8M` and
  `88.8M`; the tiles' row at 185.1 px at 699 px and 120.5 px at 700 px (168 under fog); the trim's bound of 800 px,
  and its saving of 30 px where the map's tools wrap and 26 px where they stand on one row; in the true-map strip the
  pill's focus on the card's first shown control; at 390 x 844 the label after the phone quick start where the
  design's scroll rule puts it; one room for every disease run, sized on the widest figures, so that a preset 1 run is
  a line taller than its own height as built in 27 cells (about 329 to 346, 470 and 1,032 to 1,046 px wide), where
  preset 0 as built is as tall; and rule 6 (b) of the dock acting only when rule 6 (a) asked within 0.6 s (G7's fix
  round 2).
- **G7's rounds.** Must-fix items by round: 6, 7, 2, 2 and 0, all 17 fixed. One was in the page: in round 1 R-I for
  the page found that rule 6 (b) undid the reader's own scroll under an open phone sheet (47 px by script; 470 px
  against the 423 asked, by real input), a regression against `89cf0e7` that no check saw. G7's fix round 2 fixed it,
  with steps U14-28 S17 and U14-29 S13, and also took U14-31's trim read in six figures and the build's two cheap
  check gaps (V1R4-1 and V1R4-2, which the orchestrator had given to a G7 page fix if one ran); the identity group
  passed 5 of 5 after it. The other sixteen were false or incomplete statements in SPEC, A39, the README and
  `docs/accessibility.md`.
- **Left, and carried to acceptance.** 45 should-fix items were left (`orch/carry-g7.json`). Eight are on the page or
  its checks: three check gaps (rdyFocus's second branch, nothing changing from 700 px, rule 1's scroll), a check
  title that says more than its test, the trim's comment in `src/styles.css`, and rule 6 (b)'s first 600 ms after the
  page loads. Twenty-two are in SPEC and the documents: chiefly the trim's 30 px in README, CHANGELOG and
  `docs/accessibility.md` (26 px where the tools stand on one row), SPEC's width for that edge (about 1,391 px in a
  zombie run, about 1,419 to 1,430 in a disease run), README's resume banner (gone since package 14) and its 1,280 x
  680 sentence, SPEC's 1.3 s for 1.45 s, and A39's accounts of G7, of its U12-1 runs and of R-A's key presses.
  Acceptance starts with one fix step for these thirty, then plan 6.1 in full. R-H's other fifteen are recorded in
  entry 66.
- **Held-out handling.** R-H passed in round 4. No exposure reached a repository file, the withheld counts did not
  rise, and no script could have walked the preset list. The orchestrator deleted `s7-base` (its copy of dist as G6's
  gate left it) at G7's close; the identity rows of the investigation's forced runs and of `s7-b2x` (page content,
  about 380 files) and nine script lines that the judge withholds stay in their folders, unread, and entry 66 records
  them by count.
- **Pauses and decisions.** At the user's request the documents step was paused on 14 November at 19:00, at an agent
  boundary with the tree unchanged, and resumed on 17 November. The orchestrator's rulings of stage 7 (the added
  session `s7-b2x`, the build's four fix rounds, the trim's bound) are recorded above; the user decided no question in
  the documents step or at G7. Entry 66 records stage 7's reads, departures and deletions.

**G7's report and the user's answer (20 November 2026).** After the G7 commit the orchestrator reported G7 to the
user: its results, the page regression it caught and fixed, the 45 items left (`orch/carry-g7.json`), the
orchestrator's rulings of stage 7, and the known limits older than stage 7 that A39 records. The user was asked one
question, in text: whether to fix three small keyboard-focus faults that stage 7's design found outside its four
changes, of the same kind as WCAG 2.4.11's, none of which needs new text:
- on a phone-width view, New outbreak from a country sheet's quick start leaves the keyboard focus on a control
  outside the window, once the drawer has closed by E29 and the page has scrolled to the map;
- on a phone-width view with no sheet open, "/" leaves the Find field outside the window;
- on a phone-width view, the end card's own futures button closes the card with no pill, and leaves the focus on the
  page's body, so that the result cannot be brought back until Replay.
The user chose to fix the three in acceptance's first step (the recommendation), with the 30 items that G7 left on the
page, its checks, SPEC and the documents. Acceptance therefore starts with a page step (P) with an identity step and
verifiers, and a documents step (S and I) with the re-point, before plan 6.1's list is checked in full and the final
reviews of section 8 report. The other known limits stay in A39 as recorded.

**Acceptance's record (26 November 2026).** After G7, acceptance ran in three steps: a page step, a second page step
by the user's answer of 21 November, and the records with plan 6.1's list and the final reviews of section 8, with fix
rounds. Nothing was merged, tagged or published.
- **The first page step (8a, 20 November).** P fixed the three phone focus faults of the user's answer of 20 November
  and the thirty items G7 left, with an identity step and two verifiers. The orchestrator ruled a last fix round 2 for
  six should-fix items, because one of them (V1R1-1) was the kind of fault the user had chosen to fix
  (`orch/ruling-s8a-fix2.txt`, `ruling-s8a-v2.txt`). It ended with no must-fix item and three should-fix items for the
  record; the tree was kept as the local ref `refs/p14/s8a-done`.
- **The user's answer of 21 November.** Asked in text about three older keyboard-focus faults from 700 px wide ("/"
  leaves the Find field out of view; the end card's futures button leaves the focus on itself out of view; the
  futures' run button pressed by keyboard drops the focus to the page's body), the user chose A: fix them in one more
  page step.
- **The second page step (8c, 21 November).** P fixed the three and two of the first step's items. The orchestrator
  ruled one fix round, because some of the changes moved the page from 700 px where no focus was lost, and one case
  had been left out of the brief (`orch/ruling-s8c-fix1.txt`, `ruling-s8c-v1.txt`). It ended with no must-fix item and
  eleven should-fix items for the record; ref `refs/p14/s8c-done`. At the user's request it was paused once, six
  minutes into its builder, which then started again from its beginning.
- **The records, the gate and the reviews (8b, 22 to 26 November).** S and I wrote SPEC, README, CHANGELOG and the
  documents; S re-pointed the ledger (21 line values, all in `src/app.js`); agent I checked plan 6.1 in full (the
  gate); R-F, SK1, SK2, R-I (twice), R-A and R-H reviewed, and every finding of stage 5 was run again. Must-fix items
  by round: 16, 5, 3, 6, 9 and 10. The gate failed three checks in round 0 and passed every check from round 1 on; R-H
  failed round 0 with one must-fix item and passed every round after it.
- **The user's answers of 22 November.** Fix round 1's page builder stopped twice under plan 6.2. On FW-4 the user
  chose A: at a fog end the In hiding band takes its true form, "In hiding (true)", like the timeline's other true
  bands (one entry added to the identity fixture, now 248 entries). On U5R-1 the user chose A: from 700 to 1,099 px
  wide, after the demo's quick start with a country open, the open country's orders take precedence over the run
  label. The orchestrator's rulings settled the rest (`orch/ruling-s8b-fix1.txt`, `ruling-s8b-fix2.txt`,
  `ruling-s8b-v1.txt`, `ruling-s8b-v2.txt`).
- **The bound and the user's answer of 25 November.** Round 4 was the bounded last round of plan 5.4 and ended with
  nine must-fix items, all on one feature: the scroll to Play and Set after a scenario code in a link, from 1,100 px
  wide, and the keyboard focus after Back or Forward. The user chose A: one more fix round, round 5, with the fixes
  the reviewers had measured; whatever was open after it goes to the record, and no further round follows
  (`orch/ruling-s8b-fix3.txt`, `ruling-s8b-v3.txt`).
- **After round 5.** The gate passed every check: the whole smoke 508 of 508 twice, npm test 455 of 455 three times,
  two builds byte-identical (fragment 1,676,500 and offline 2,254,063 bytes: 7,585 more than at G7 and 136,440 more
  than at `b299815`), and U12-1 5 of 5 with no row. The ten must-fix ids were three points: one false sentence (six
  reviewers), one missing condition in README and CHANGELOG (two), and one route in an exercise (two). There were 25
  should-fix items.
- **The close (25 and 26 November).** By the orchestrator's ruling (`orch/ruling-s8b-close.txt`) a writer corrected
  the two texts and wrote the page points and the should-fix items into A39's known limits, changing no page file. A
  truth checker and an integrity checker read the result; one correction pass followed, and both read again: the
  integrity checker passed, and the truth checker found one comparison with G7 in README's known limits stated more
  widely than it was measured. The orchestrator then narrowed three sentences (CT-C2-1 to CT-C2-3: that README
  sentence, the same comparison in SPEC B.1 item 156, and a pointer in A39), each by deleting or narrowing, and ran
  spec-check (17 of 17), the docs tests (13 of 13), `tools/protected.mjs`, the ledger check and the printer's two
  tests, all passing.
- **What is left.** Two page points are worse than G7's page in narrow routes, and they stay by the user's answer of
  25 November: in an exercise, from 1,100 px wide, Back to a code link's entry can leave the focused skip link above
  the view; and after a press on the futures' run button, a change of the code or Back may bring that panel into view
  and take the map out of it. These, the other points of the last reviews and the should-fix items of every round
  stand in A39's known limits; `orch/carry-g8.json` lists those of round 5 and of the close for a later package.
- **Held-out handling.** R-H passed at the close: no exposure reached a repository file, the withheld counts did not
  rise, and no script could have walked the preset list. Scripts that took a key's element from the current focus
  (RH-G5R1-1): 26 in all (16 in round 0, 2 in round 1, 2 in round 3, 2 in round 4 and 4 in round 5), none of which
  could walk. The stopped gate's folder (`s8-gate-r5-stopped`) was screened at the close: 111 files, no line withheld.
  The copies of maintained sources that the page fixes kept, six TAP files of the tests, three other files that R-H
  named, the identity rows of `s8-allow-g1` (30 files in all) and the harness's saved outputs of acceptance (33 task
  outputs and 16 tool-results files) were left unopened outside the repository; the orchestrator asked the user before
  deleting them, because a deletion cannot be undone. Entry 67 records acceptance's reads, departures and these files
  by count.
- **Pauses and stops.** At the user's request: on 22 November the records step was stopped during R-H's round 0, which
  ran again on resume; on 23 November it was paused at a boundary after round 2's gate and resumed on 24 November
  (macOS and Chrome were updated in between; Chrome 158.0.8127.37); on 25 November it was stopped during round 5's
  gate, which ran again in full. One smoke of that stopped gate broke off when the computer slept with its lid closed,
  not by a page fault. Every resume checked the tree's hashes first.

---

## 6. Acceptance and stop rules

### 6.1 Acceptance (all must hold)

1. **Engine.** `cmp src/sim.js tools/baseline-v9/sim.js` finds them identical; `src/official.js` is `20917397…`; ZDATA is
   `e125cde4…`. `git diff --stat b299815` lists only §1.1's files and the held-out references. That the references
   changed only in `exposures` is checked by a script that parses both versions in memory, compares them with the
   `exposures` key removed and prints a boolean only; this is a tool read of the held-out files, named in the
   acceptance entry.
2. **Tests.** `npm test` passes three times, none skipped (427 tests plus package 14's); `test:perf` passes;
   `test/p14.test.mjs` takes at most 10 s alone. An exact-equality mismatch is reported once and is never re-run until
   it passes (§4.1).
3. **Smoke.** Passes twice in both outputs at the new count. Every pre-package check's printed name is unchanged, and the
   only changed expected values and added steps are §4.3's lists. No expected failure is left (§5.2).
4. **The user's item 1, by name.** U14-1 and U14-8 pass, and the re-check's first-visit reviewer reports, at every size,
   that the page shows five simulations to choose from and that the diseases are marked as illustrative.
5. **The user's item 3, by name.** U14-2 to U14-5, U14-20 and U14-27 pass, and the re-check reports that every World
   response lever (and Stay-at-home in disease mode) can be set before the run starts, without scrolling, at 1440×900,
   1280×720, 768×1024 and 375×760 (the last two with touch): from New outbreak, and from the demo's quick start through
   the Ready cue's Set (the rail's bar from 1,100 px, New outbreak for this run below it); that a tapped country's
   Ground flights and Seal borders are in view without scrolling; and that day-0 country orders are kept by Replay.
6. **Every finding re-run** (stage 5): each of the 18 majors is "fixed"; each minor and polish item is "fixed" or listed
   with its reason (DM-11 deferred and eased in part; ZM-11 in part, as D20 keeps the demo's pace; any item dropped by
   §5.3); no new major problem.
7. **Codes and records.** Every old code loads with the same results (U14-6, P14-2 and the existing code tests). The
   exercise fixtures replay byte-identical; the plan and record texts are unchanged; zombie-mode records are
   byte-identical to package 10's, and its reports differ only in P11-X6's listed sections (§4.3, Q4).
8. **Size.** The offline file at or under 2,200,000 bytes (or the bound D19 sets) and under 3 MiB; the fragment at or
   under 1,620,000 and under 2 MiB; two builds byte-identical.
9. **Accessibility.** The axe matrix passes in both modes, including the new states; §4.1's manual checks pass; no
   criterion in `docs/accessibility.md` moves to a weaker result.
10. **Held-out.** `node tools/protected.mjs` passes; the frozen guards of §1.2 item 6 are unchanged; no SARS-like or
    mpox-like world was run or timed; no capture, screenshot or scan held a K4 surface unhidden or the guide's realism
    section; the withheld counts of §1.5 rule 9 did not rise; no web read of a held-out source; every read, including
    every tool read, is logged in an exposure entry.
11. **No measurement, no tuning** (§1.3). No realism or held-out measurement was run, and A39 states that no number in
    package 14 was chosen with reference to one.
12. **Spec and ledger.** spec-check passes every item; A39 is recorded; the re-point is exact.
13. **Documents.** README, CHANGELOG and docs updated; the docs tests pass; D13-11's fixture changed only for the listed
    lines.
14. **Reviews.** R-I, R-H, R-A and the two skeptics have reported; every MUST is fixed or the user has decided it.
15. **Clean-up.** No background process; no scratch file in the repository; every scratch build deleted.
16. **Release.** Not done until the user approves (merge, tag v15, republish, push after the private check).

These items follow the answers of §0.1. An answer to §0.1's open questions that differs from the recommendation is
reflected here before the plan commit (for example, if Q3 is answered by requiring 375×667, item 5 names it too).

### 6.2 Stop and report to the user

The package stops, and the orchestrator asks the user, when:
- a fix seems to need a change to `src/sim.js` or `src/official.js`, or a hash differs;
- a fix seems to need a change to a scenario-code, plan or record format;
- a fix would change a model, a fog-of-war rule or the exercise concept (items 2, 4 and 5), beyond what §0 flags;
- **a fix needs text inside a protected range, or a line the filter withholds** (DM-11 is the known case);
- a held-out file would have to be read, a SARS-like or mpox-like world would have to be run or timed, or a P code
  decodes to a held-out preset;
- someone runs, or would have to run, a realism or held-out measurement (`npm run realism`, `tools/heldout-*`,
  `tools/realism*`, SPEC §7.5's interlock), or a held-out test or check fails other than the expected failures of §5.2;
- a pre-package check outside §4.3 needs a new expected value or a new step, or any check would have to be loosened
  (a pass that has become vacuous counts);
- a cited line of the ledger must change and §3.5's rule cannot re-point it, or a line must be added to or removed
  from `src/exercise.js` above line 44 (§3.3);
- a stage's size passes §5.3's alert threshold, or the offline file passes 2,200,000 bytes or the fragment 1,620,000
  (or D19's bound) after trimming: the user chooses between dropping polish items in §5.3's order and a higher bound,
  never above 3 MiB;
- the fit of §2.1 cannot be met at one of the four sizes without nested scrolling, after the compact phone layout and
  D20's remaining phone fallback (Q1, §0.1);
- the paired-futures batch cannot meet its 3 s desktop budget on the zombie strains and the in-sample presets;
- an accessibility regression cannot be fixed in scope;
- the final re-check finds a major still not fixed after one fix round;
- the private check cannot run, or the repository is not private, when a push is due (no push);
- a keyboard walk or any check leaves a preset other than COVID-19-like or 2009 H1N1-like checked (§1.5 rule 12).

Recorded and fixed at once, without stopping: a protected line, a K4 surface, README 64–493 or 961–1009, or
`window.ZREALISM` printed by mistake, logged as an exposure. **A gap in the filter or the printer** (it let such a line
through) is logged and stops the package for the user. The filter is frozen (§1.2 item 6), so a fix to it gets its own
line in A39 and an R-H review, and is made only with the user's agreement; a fix to the printer is reviewed by R-H.

---

## 7. Record

### 7.1 Exposure entries

- **Entry 58: this planning stage** (24 October 2026), committed with the plan. It covers every planning agent (§7.2),
  the draft's two review rounds (before the user's answers, the completeness and held-out critics and the reviser;
  after them, the independent reviewer, the two skeptics and the second reviser) and the orchestrator's own reads, up
  to the plan commit. It lists their held-out-adjacent reads and these departures:
  - the setup mapper printed `src/sim.js` lines 4595–4618 (the disease presets in full, including the SARS-like and
    mpox-like descriptions, sources, caveat and values) and 4694–4700 (the close-contact reason): K4 surfaces;
  - the ZM-1 mapper read `src/sim.js` 4595–4625 (the presets' values and citations), and **ran the SARS-like and
    mpox-like presets in node for timing only**, printing end days and milliseconds, against the rule that no SARS-like
    or mpox-like world is run (the values printed are kept in the exposure entry only, not in this plan);
  - several agents viewed `disease/03-setup-disease-top.png`, which shows the SARS-like and mpox-like cards with their
    descriptions, and read `results.json`'s DM-1 text, which quotes a close-contact note (K4);
  - two agents ran a grep over `test/*.mjs`, which reached `test/realism.test.mjs` and `test/spec.test.mjs`; nothing
    from those files was printed (lines dropped, or filename counts only);
  - reading departures under A36's strict-printer rule (no K4 surface printed): the writer's SPEC "exposure" grep (cut
    to 260 characters a line), which by the held-out critic's in-memory count printed about 10 lines naming a held-out
    preset, and its SPEC 3892–3960 read, which printed 1 more; and the held-out critic's direct reads of
    `docs/package-13-plan.md`, which printed lines naming the held-out presets and reference file names. The writer
    confirms its counts before the plan commit;
  - in the final round, reads made before the G0 printer exists, each screened for held-out names: the independent
    reviewer's README 1–8 and 50–56 and `docs/offline.md` 135 and 192–195 by `sed`, and skeptic 2's SPEC 1462–1495
    through its own withholding printer; reads not through the filter that printed fragments or nothing: the
    independent reviewer's two pattern `grep -n -o` calls on `src/sim.js` (fragments of lines 13, 490, 493, 1875 and
    5170, outside the preset block), skeptic 1's pattern grep of `src/official.js` (nothing printed), and skeptic 2's
    in-memory scan of `test/pathogen.test.mjs` for the held-out names (line numbers and booleans only);
  - skeptic 2's listing of `test/` (held-out names removed before printing, but the listing read the directory, against
    §1.5 rule 1's "never list").
- **One entry per later stage**, numbered from 59, in SPEC §7.5's form ({stage, date, configs, files, note}), appended
  to both held-out references' `exposures` by a script that prints nothing else:
  - G0; G1 to G4; stage 5's re-check and each of its fix rounds and re-runs; stage 6 and G6 (S's printer reads of the
    K4-bearing SPEC sections, the ledger re-point and its dry runs, which read held-out file keys, protected README text
    and `src/app.js` in memory, and spec-check items 3, 8, 15 and 16, which read the realism file and held-out tools);
    the final review; acceptance (including §6.1 item 1's exposures-only comparison, a tool read of the held-out
    references); and the release (merge, tag, and the republish of `dist/index.html`).
  - Each entry names the stage's reported reads, every screenshot, every page opened, and its **tool reads**: every
    build and scratch build (they read the realism file), every smoke and probe run (they open the built page), every
    English identity capture, and every spec-check run. Package 13 ruled that reads made by tools count.

### 7.2 Held-out-adjacent reads of the planning stage (for entry 58)

As each agent reported; the orchestrator holds their full lists.
- **Setup mapper:** `src/index.html` (all, through the filter; lines 88 and 153 withheld); `src/app.js` ranges and greps
  through the filter (183-191, 318-360, 4120-4215, 4248-4293, 4960-5041, 5060-5720, 6060-6140, 6325-6380, 6480-6680,
  6745-6835, 6905-7010, 7080-7115, 7135-7165, 7325-7340, 7650-7672, 7785-7802, 8330-8380, 10135-10218); `src/terms.js`
  and `src/exercise.js` through the filter; `tools/smoke.mjs`, `test/build.test.mjs`, `test/terms.test.mjs` through the
  filter; other test files by grep through the filter or counts only; `build.mjs` 40-100 and 470-530; `src/sim.js`
  660-720, 760-830, 1769-1800, 2048-2060, 2230-2260, 4255-4370, 4540-4625, 4660-4760, 4930-5000, 5060-5170 (K4 note
  above); `src/styles.css` ranges; `data/pathogens.json`'s keys and notes and `test/fixtures/protected.json`'s keys and
  selector descriptions, via python; SPEC.md ranges; `docs/accessibility.md`, `docs/package-12-plan.md`,
  `docs/package-13-plan.md` ranges; `results.json` (all findings' ids, severities and titles; details of ZM-1 to ZM-4,
  ZM-9 to ZM-12, DM-1, EP-1); screenshots `zombie/05-setup.png`, `05b-setup-full.png`, `06-setup-scroll1.png`,
  `06-setup-scroll4.png`, `08d-start-3s.png`, `disease/03-setup-disease-top.png`, `-scroll2.png`, `-scroll3.png`; a
  listing of `data/` showing only the names "raw" and "reference". README not read.
- **ZM-1 mapper:** `src/app.js` through the filter (5130-5300, 4990-5128, 6028-6170, 5700-5860, 690-730, 4790-4830,
  3990-4012, 5940-5992, 7100-7116, 6504-6535, 6600-6615, 5600-5640, 9905-9960, 10104-10140, and pattern greps);
  `src/index.html` 60-70 through the filter; `src/sim.js` 290-330, 486-525, 1769-1925, 2287-2300, 3262-3500, 4275-4345,
  4500-4540, 4595-4625, 5060-5165 (K4 note above); `src/terms.js`, `src/exercise.js`, `src/official.js` greps; SPEC.md
  greps and 1466-1491; `tools/bench.mjs`, `tools/zdata.mjs`; `results.json` entries for ZM-1, DM-2, FW-1, FW-2, ER-7,
  RS-2; screenshot `zombie-verify/08-iceland-day20-sentence.png`; node runs of the frozen engine (zombie codes, the
  demo, COVID-like from China seeds 1-16, and the timing-only runs above). Scripts in
  `scratchpad/p14/m2-honesty/`. README not read.
- **Triage:** `results.json` (every finding's where, steps, what happens, why, fix and checker's note; dumped to
  `scratchpad/p14/m3-triage/`); `~/Documents/zed-atlas-ux-review.md` 1-134 and its headings; `src/index.html` (all,
  through the filter, 2 lines withheld); `src/app.js` function list and ranges through the filter; `grep -c` counts only
  of four intended-use phrases in `src/app.js` and `src/terms.js` (it stopped there); `src/sim.js`, `src/official.js`,
  `src/exercise.js`, `src/terms.js`, `src/styles.css` greps through the filter; SPEC.md ranges and grep lines;
  `docs/package-8-plan.md` headings; git log and status (read only). No screenshots. README not read.
- **Designer "Light touch":** `results.json` (all findings' index; details of 17 findings; DM-1's K4 quote); 12
  screenshots (including `disease/03-setup-disease-top.png`, K4); `src/app.js`, `src/index.html`, `test/build.test.mjs`,
  `test/terms.test.mjs`, `tools/smoke.mjs` ranges and greps through the filter (several lines withheld); one multi-file
  grep including `tools/en-identity.mjs` that the filter withheld; `src/sim.js` 676-705 and 4570-4590 (not the K4
  ranges); `src/styles.css` 1973-2050; `test/fixtures/protected.json`'s selector fields. README not read.
- **Designer "Choose, set, start":** `results.json` (index; details of 19 findings; DM-1's K4 text); the UX report 1-115
  and headings; 13 screenshots (including `disease/03-setup-disease-top.png`, K4); `src/app.js` ranges through the
  filter (1 line withheld); `tools/smoke.mjs`, `test/build.test.mjs`, `tools/bench.mjs`, `tools/zdata.mjs` through the
  filter; the `test/*.mjs` grep departure above; node timing of Sprinter and COVID-like only. README not read.
- **Designer "Front door and Ready state":** `results.json` (index; details of 18 findings, through a sentence filter
  that withheld DM-1's K4 sentence); file names in seven review folders (some name sars and mpox); 13 screenshots
  (including `disease/03-setup-disease-top.png`, K4, and `-scroll3.png`, which shows a COVID-like `#pg-orders-note` text on
  the K4 selector list); `src/app.js` and `src/index.html` ranges through the filter; `src/sim.js` 4320-4346; node
  timing from `tools/baseline-v6/zdata.json` (never printed), Sprinter and COVID-like only. README not read.
- **Judge (visitor and facilitator):** `src/index.html` 1-135 and `src/app.js` ranges through the filter (2 lines
  withheld); `src/styles.css` greps; screenshots `zombie/05-setup.png`, `responsive/phone-03-setup-top.png`,
  `exrun/44-proj-top.png`, `responsive/phone-01-first.png`; file names of six review folders (including
  `04-preset-sars.png` and `04-preset-mpox.png`, not opened).
- **Judge (engineering):** `src/sim.js` 4275-4346, 2048-2060, 4939-4990, 4160-4185 and greps; `src/app.js`,
  `test/terms.test.mjs`, `test/build.test.mjs`, `tools/smoke.mjs`, `src/terms.js` ranges and greps through the filter;
  SPEC.md line 1858 and grep lines; CHANGELOG grep; the `test/*.mjs` grep departure above.
- **Writer (this draft):** `docs/package-8-plan.md` (whole); `docs/package-12-plan.md` 1-98, 1239-1293, 1511-1700 and
  headings; `docs/package-13-plan.md` 1-60, 1679-1760, headings and a grep; SPEC.md lines 1466-1491, 1858, 2904,
  3892-3960 (cut to 900 characters a line), headings and an "exposure" grep cut to 260 characters a line; README.md 1-63
  (cut to 400 characters) and the headings of 494-960 and 1010-1295; CHANGELOG.md 1-40; `test/docs.test.mjs` two greps
  through the filter; `src/exercise.js` 40-44 through the filter (1 line withheld); fixed-token counts of code citations
  in seven documents; `test/fixtures/p13-readme.json`'s readme counts and in-place list and
  `tools/spec-cite-ledger.json`'s counts, via python (the ledger's file keys include held-out tool and test names, counts
  only); a listing of `tools/` with held-out and realism names removed before printing; `node tools/protected.mjs
  --ranges`; sha256 and `cmp` of the engine; git log, status, tag and branch lists (read only); `results.json`'s id,
  severity, verdict and title for all 93 findings, via python; `intro.md`; the UX report's line count and one grep, which
  printed line 334's note on an earlier console print of the first characters of `window.ZREALISM=`. No screenshots.
  Scratch files in `scratchpad/p14/p-writer/`. Two of these reads are departures (§7.1): the SPEC "exposure" grep and
  the 3892–3960 read.
- **Completeness critic (draft review):** this draft (whole); `results.json` via python (all 93 findings' ids, titles,
  severities and verdicts; the fix and checker's note of 16 findings; DM-11's text and DM-1's fix screened by regex,
  DM-1's never printed; each area's "not covered", first 600 characters); screenshots
  `responsive/phone-01-first-full.png` and `responsive/phone-03-setup-top.png`; `src/app.js`, `src/index.html`,
  `src/official.js` 476–516, `src/exercise.js`, `tools/smoke.mjs`, `test/build.test.mjs`, `test/terms.test.mjs`,
  `test/exercise.test.mjs`, `test/docs.test.mjs` and `tools/spec-check.mjs`, ranges and greps through the filter
  (several lines withheld); `src/sim.js` not through the filter, outside the K4 ranges 4540–4760 (a grep for the random
  streams, lines 1905–1925 and 3965–3975, identifier counts); README lines 1–8 and 50–56; SPEC greps, §3.7 and A37 and
  A38 lines by keyword; CHANGELOG, `docs/methods.md` and `docs/offline.md` greps; plan greps; `build.mjs` grep; a
  listing of `test/fixtures/` with held-out names removed; git log and status (read only).
- **Held-out critic (draft review):** this draft (whole, with an in-memory scan); SPEC through its own withholding
  printer and in memory (K4 line numbers only); README in memory (K4 line numbers and counts only, 64–493 and 961–1009
  skipped); `docs/package-13-plan.md` read directly (departure above) and through the printer; `docs/package-12-plan.md`
  through the printer; `src/sim.js`, `src/official.js`, `src/terms.js`, `src/app.js`, `src/index.html`,
  `src/exercise.js` and `tools/protected.mjs` through the filter, mostly as counts; `src/sim.js` and `src/terms.js`
  loaded in node to hold the K4 texts in memory (never printed) and to list two preset labels; `PATHOGEN.decode` tried
  on the two P1 codes (it returned nothing; no world was made or run); `tools/spec-cite-ledger.json`,
  `test/fixtures/protected.json` and `package.json` via python, counts and masked keys only; `results.json` field
  names for the findings that name SARS or mpox, no text; `intro.md`; engine hashes; git log, status and branch list.
  No screenshots, built page, test run or web read. Scripts in `scratchpad/p14/c-heldout/`.
- **Reviser (this revision):** this draft (whole, with the Read tool); `results.json` via python, screened for held-out
  and K4 words before printing: the title, place, what happens and checker's note of ER-12, EP-1, ZM-9 and DM-16. No
  screenshots, repository files, test runs or web reads. Scratch files in `scratchpad/p14/p-reviser/`.
- **Independent reviewer (final round, after the answers):** this draft (whole); git log subjects, `--grep accept` and
  status (read only); `node tools/protected.mjs --ranges` and `--help`; `src/app.js` through the filter by range
  (325-345, 705-722, 4148-4215, 5055-5140, 5181-5300, 5397-5500, 5800-5815, 6060-6140, 6500-6600; single lines 3846,
  4349, 4938, 5295, 5573, 5862, 6035, 6043, 10150) and by grep (function names, carry-over writes, meta tables, the
  exercise entry and chart, the slow-engine terms, which printed guide model text outside the protected ranges, and a
  standfirst grep with 7 lines withheld); held-out-name greps of `src/app.js`, `src/index.html`, `src/terms.js` and
  `src/exercise.js` piped to the filter, withheld counts only (22/1/2/1, nothing passed through); `src/index.html`,
  `src/exercise.js` (40-44, line 42 withheld; 1437-1441), `src/styles.css`, `tools/smoke.mjs` (many ranges from 295 to
  10892, a few lines withheld), `test/build.test.mjs`, `test/terms.test.mjs` (898-905, 2 withheld), `test/docs.test.mjs`
  and `tools/spec-check.mjs` (several ranges, some lines withheld) through the filter; `src/official.js`, `src/terms.js`
  and `test/exercise.test.mjs` by fixed-token grep or counts; `src/sim.js` by `grep -c` counts and the two pattern greps
  above; `tools/spec-cite-ledger.json` via python (counts by file and kind and cited line numbers for five non-held-out
  files; one total for the rest, no held-out names printed); `test/fixtures/p13-readme.json` (numbers and two file
  fields) and `package.json` (four scripts, screened) via python; README 1–8 and 50–56 and `docs/offline.md` 135 and
  192–195 by `sed`, screened (above); line counts of seven documents; fixed-token greps for `src/exercise.js:`
  citations in CHANGELOG, NOTICE, `docs/methods.md` and six other documents. Not read: SPEC.md, the review folder,
  screenshots, any built page. Scratch in `scratchpad/p14/r-independent/`.
- **Skeptic 1, the user's items and the result texts (final round):** this draft (whole); git log -1 and status (read
  only); `tools/protected.mjs`'s usage line and a pattern grep of its stdin handling; `src/app.js` through the filter
  into a scratch copy (281 lines withheld; deleted afterwards), printing 690-737, 4143-4214, 5145-5201, 5222-5300,
  5356-5383, 5412-5446, 5617-5632, 6609-6648, 7143-7158, 10107-10151 and grep lines, including guide model-rule lines
  outside the protected ranges (cut to 260 characters); `src/terms.js` (11 withheld; lines 41-52, 107-111, 159-170,
  232-236, 360-361, 447-451 printed) and `src/index.html` (2 withheld; 6, 16 and 61-119 printed, 88 withheld) the same
  way; `src/styles.css` (2268-2400 and greps) and `src/exercise.js` (counterfactual wording at 8, 620-621, 803-804,
  2306, 2340) through the filter; one `src/sim.js` grep through the filter and one `src/official.js` pattern grep, both
  printing nothing. Not read: README, SPEC, `docs/**`, `results.json`, screenshots, any built page, `data/**`, held-out
  tools or tests. Scratch in `scratchpad/p14/r-skeptic-items/`, emptied.
- **Skeptic 2, the guarantees (final round):** this draft (1–1130 and 1350–1905; §2.6 and §2.7 not read); the memory
  note on Zed Atlas (outside the repository); git log, status and `diff --stat 56679e3 b299815` for nine page files
  (counts only); `tools/protected.mjs` by fixed-token grep and filter runs; `src/app.js` (4995-5015 to 10180-10215 by
  range, and greps), `src/sim.js` (486-505, 1815-1925, 1930-1945, 1990-2040, 4270-4345, 4500-4540, 4930-4990 and greps;
  4537-4540 printed the first header lines of the pathogen block, with no held-out handling text; inside 4530–4770 only
  line numbers and tokens; `PG_PRESETS` not printed), `src/index.html`, `tools/smoke.mjs`, `test/build.test.mjs`,
  `test/exercise.test.mjs` (2065-2072, 2639-2720), `test/pathogen.test.mjs` (ranges and the Maglev lines),
  `test/knowledge.test.mjs`, `test/official.test.mjs`, `tools/bench.mjs` and `test/identity.test.mjs` (10, 16, 26)
  through the filter; `src/official.js` and `src/exercise.js` random-call counts; held-out-name and token counts in 13
  named files; `build.mjs` token grep and line count; `package.json`'s scripts (masked) and
  `test/fixtures/protected.json` (keys, structure and selectors, screened) via python; SPEC 1462–1495 through its own
  printer (above); `results.json` via python (field names; ids and fields of the findings naming a held-out preset, no
  text; DM-1 and DM-5 title and place, screened); the `test/` listing and the `test/pathogen.test.mjs` scan (departures
  above); a screened listing of `test/fixtures`. No README, test run, build, engine run, built page or web read. Scratch
  in `scratchpad/p14/r-skeptic-guarantees/`.
- **Second reviser (final round):** this draft (whole, with the Read tool) and its copy before the edits, kept in
  `scratchpad/p14/p-reviser-2/draft-before.md`. No repository files, `results.json`, screenshots, test runs or web
  reads.
- **The orchestrator:** the session transcript, searched in memory for its own earlier answer (its own text only);
  `src/index.html` through the filter (one grep, 2 lines withheld; then lines 1–200, of which 80–135 were printed);
  `tools/protected.mjs` 1–60 (its usage header); the memory note on Zed Atlas (grep lines); `results.json` via python
  (its structure, ZM-1's finding and checker's note cut to 600 and 800 characters, and counts); screenshots
  `zombie/05b-setup-full.png` and `disease/03-setup-disease-top.png` (K4: it shows the SARS-like and mpox-like cards
  with their descriptions); this draft (ranges, with the Read tool and `sed`); the two workflows' structured results
  (decisions, summaries, critiques and reads), which include the ZM-1 mapper's timing note on the SARS-like and
  mpox-like runs (§7.1); `git status`, `git log` (read only); and the exposure-entry tools in
  `~/Documents/zed-atlas-work-backup/` (`heldout-keys.mjs` 1–20; the `files` lines of two earlier entry writers).

### 7.3 SPEC and CHANGELOG

A39 and the CHANGELOG's v15 entry as §3 describes. The CHANGELOG never gives a held-out value.

---

## 8. Review

**This draft.** Two rounds. Before the user's answers: two critics (completeness and feasibility; held-out discipline),
then a reviser. After the answers (24 October 2026) and before the plan commit: an independent reviewer and two
skeptics, then a second reviser. Skeptic 1 tested the user's items and the honesty of the result texts: are the five
obvious, is anything set but not used, could a sentence teach a class the wrong lesson? Skeptic 2 tested the
guarantees: the engine, the codes, the pinned checks, the size, accessibility and the held-out rules. Each finding was
MUST, SHOULD or COULD. Every MUST was applied except one whose fix would change a D20 default the user did not object
to; that one, and three applied points that needed the user's say, were put to the user as Q1 to Q4 and answered (§0.1).

**The build.**
- **At every gate:** R-I, an independent reviewer who did not build the stage, reads the diff per named file (§1.5
  rule 8: `-U0`, through the filter or the printer, never touching `data/**` or the held-out references) and drives the
  page at the stage's sizes; **R-H, the held-out auditor**, checks the protected ranges, the filter's and the printer's
  use, the withheld counts, the K4 rules, the no-names rule for new text, that no SARS-like or mpox-like world ran or
  was timed, that no realism or held-out measurement ran, every screenshot and every log, screens every report for
  facts about the real spread of SARS 2003 or mpox 2022, and drafts the stage's exposure entry with its tool reads;
  **R-A** reviews accessibility at G1, G3 and G4.
- **At the end:** an independent final review of the whole package, and **two skeptics**: one who tries to break items 1
  and 3 and the result texts at the review's sizes, and one who tries to break the guarantees (old codes, records,
  engine identity, size, accessibility, held-out handling). Then the stage 5 re-check's results, the acceptance list, and
  the user's approval for merge, tag v15 and republishing.
