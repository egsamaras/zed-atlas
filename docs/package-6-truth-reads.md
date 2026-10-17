# Package 6: every truth read in `src/app.js`, and its fog treatment

Builder P's table for plan §6.3b (reviewed by R-P before gate G2). "Truth" is anything the engine knows that the
public would not: `sim.state`, `sim.history`, `sim.hist`, `sim.events`, `sim.rstate`, `sim.flights` (and
`flightsSince`, `seaFlowE`), `explain`, `dayView`, `regionView` and the region stamps (`rFirstDay`, `rOverDay`,
`rFallDay`). Functions are named as in `src/app.js`. "Official view" is `officialView()`, built from `obs.view(day)`
(plan §6.2); "fog" means `fogActive()`: fog chosen, an observer following the live run, and "Show the true map" not
pressed.

There are two switch points. `viewData()` returns the official view in fog, so every reader of it (map fills, overlays,
airports, board, table, panel stats, tooltip, `chipOf`, `leftFrac`, `humansOf`) sees only official figures, public
flags and public statuses. `regionData()` returns `null` in fog, so no region figure is computed. Every other read is
listed below. A read marked "public" reads the truth of a public fact: the announcement, a collapse, a closure, the
player's own act, or a dispatch shown in fog anyway.

| Surface or helper | Truth it reads | In fog |
|---|---|---|
| `viewData()` | `dayView(d)` or `state` (S, E1, E2, C, X, Z, R, status, flags) | The official view: S humans, E 0, Z active, D deaths, R none, status mapped from OSTATUS, public flags |
| `regionData()` | `regionView(d)` or `rstate` | `null` |
| `rPhase(r, d)` | Region stamps | Called only with the country's latest data day, `asOf_i` (`fogPhase`); −1 for a country with no report |
| `lastFree(i, rv)` | Open people per region | Not computed (−1: `rv` is null) |
| `rOpenFrac` | Open people per region | Not called |
| `walkersOf` | `hist.Z`, `explain().walking` | Not called; the "Walking between regions" row is hidden |
| `announcedBy(i, d)` | `state.announceDay` | Public (the announcement). Gates dispatches and panel chips |
| `fogDownDay(i, d)` | `hist.status` (the run of COLLAPSED days) | Public (the "Contact lost" dispatch). Gives "No data since day N" |
| `annInfo(i)` | `state.announceDay`, the `detected` event | Public: the day and public cause of the first report |
| `updateRegionClasses` | `regionData`, `rPhase`, `rOpenFrac`, `lastFree` | `fogPhase` on `asOf_i`; no dots (`rg-none`, not hit-tested) for a country with no report; no humans shading, no last-free ring |
| `updateMapAria` | `history.infected`, `history.fallen` | "Day N (official figures): k countries reporting cases, m known fallen" from the official view and `obs.world.knownFallen` |
| `countryClass` | through `viewData` | NODATA adds `.fog-nodata`; never `.is-hidden` or `.is-denying` (no HIDDEN status or DENYING flag in the official view) |
| `renderTip` | `viewData`; `denialStart` (`hist.flags`, `state.detectDay`); `closedByOthers`; `firstCaseText` (`lineage`: `state.firstDay`, `source`, `via`, airports; `arrivedAs`; `seaRouteOf`); regions by `rPhase`; `sparkSVG` (`countryArrays`: `hist`) | `renderTipFog`: official chip, reported cases, dead and zombies, the as-of note, "First reported" (the announcement), regions by `fogPhase`, Borders and Flights (public flags), `sparkSVGFog` (reported steps from `obs.reports`) |
| `renderRegionTip` | `regionData`, `rPhase(d)`, `rOpenFrac`, region zombies, `lastFree` | `renderRegionTipFog`: phase and stamps up to `asOf_i`, "as of day N", no share in the open, no zombies, no last-free note; patient zero's tag stays |
| `noteArrivals`, `noteSea` | `s.flights`, `state.firstDay`, `state.source`, `s.seaFlowE` | Still recorded every live day (they feed truth surfaces); nothing in fog reads them |
| `lineage`, `firstCaseText`, `seaRouteOf`, `firstRegionOf`, `scanArrivals` | `state` lineage, `arrival` and `outbreak` events | Not used in fog (no arrival lineage on any surface) |
| `fxFlights`, `fxAddFlights` | `flightsSince`, the sea log | `fogFlights(since)`: no flight record is read. One arc per `zombieFlight` notice, built from the notice alone: its day, country, airports and whether crews held the zombies (`zfHeld`, as its text says); no bitten-only arcs, sea crossings or land chevrons |
| `drawStaticArcs` (reduced motion) | `flightsSince`, the sea log; sorts by `seeded`; alpha by `quiet` | `fogFlights(sim.day − 3)`; no sea crossings; the sort and the alpha as in the next row |
| `flightKind`, `quietHeld`, `rank` (and `drawStaticArcs`' sort), `fxAddFlights`' speed-3 rule and its eviction over the arc cap, `arcEndRegion` | A flight record's `seeded` (the country was CLEAN or CLEARED: silently infected or not), `count` and `zombies` (bitten passengers got off), `contained`, `toRegion` | Only notice records reach them, with `seeded` false, `count` 0, `zombies` 1, `contained` 1 or 0 (held or not, from the notice) and `toRegion` −1 (the arc ends at the notice's airport, or its region's dot). So the kind is the notice's, no arc fades (`quietHeld` is false for a notice; the legend drops "the arc fades when nobody infected got off"), every notice is drawn at any speed (`f.notice` passes the speed-3 rule), the rank uses the kind alone (ties in notice order) and the eviction over the arc cap the age (oldest first) |
| `handleFresh` (pulses and rings), `fxRingsRebuild`, `startRun`'s first rings | `arrival`, `reinfected`, `outbreak`, `regionReached` events | `handleFreshFog`: the newly visible dispatches; pulses and rings at `detected` (announcements) and `outbreak` |
| `renderTiles`, `renderStrip` | `history.humans`, `hidden`, `zombies`, `fallenRule`, `fallen`, `reached` | `renderTilesFog`: `obs.world` (humans, active, knownFallenRule) and the count of announced countries; weekly deltas; the empty state |
| `worldArrays`, `drawAreas` | `history.humans`, `bitten`, `zombies`, `dead`, `hidden` | `drawOfficial` (reported humans share, reported zombies and cases from `obs.world`); the truth areas only once the run has ended (fading in), never the true log lines |
| `drawGhosts`, `intervene` (projection and result) | Clones of the live run (`history.humans`) | Deferred to the end: no ghost line, and "The effect of this change shows when the truth comes out." until then |
| `pickStories`, `drawStory` | `sim.events` | `viewEvents()` (the visible dispatches); intervention diamonds stay (public) |
| `updateScrubberAria` | `history.humans`, `history.zombies` | "Day N: X humans reported, Y zombies reported" from `obs.world` |
| `domainWant` | `outcome.day`, ghosts' end days | Unchanged (only once the run has ended) |
| `zfIndex`, `prio`, `groupType` | `arrival`, `zombieFlight`, `detected` events | A second index (`zfMergeFog`) without arrivals: the announcement hosts the zombie-flight notice |
| `evText` | Event texts, including the announcement's lag and denial | `fogDetectedText`: "{Name} confirms its first cases", or the leak, imported-case or flight text |
| `headlineForView`, `considerHeadline`, `feedItems`, `rebuildFeed`, `feedUpdate`, `fillGroup` | `sim.events` | `viewEvents()` and `fogFresh()`: §6.4's rules; region news on the release day with "first cases reported" and no source; "Reported zombie count passes …" milestones from `obs.world.active` |
| `positionCallout` (`CALLOUT`) | The headline event, `data.denied` | Only visible events; no "admits its outbreak" (that says a denial ended) |
| `renderBoard` | `viewData` | Hardest hit by reported cases per head; holding out among countries still reporting; "(no data)"; "{n} countries have reported cases" |
| `renderTable` | `viewData`, `state.firstDay` | Official columns; "Last report" from the view's publication day |
| `renderPanel` | `viewData` (stats, hidden people, bitten) | Official stats, the as-of line, the bitten cell hidden (never printed) |
| `originHTML` | `lineage`, `firstRegionOf`, `seaRouteOf` | `fogOriginHTML`: "First reported on day N" and its public cause |
| `routeOf`, `renderRoute` (package 7) | `state.source`, `firstDay`, `via` | Not rendered: `#cp-route` is emptied and its box hidden, as on closing the panel; the route shows with "Show the true map" |
| `drawCountryChart` | `countryArrays` (`hist`) | Reported humans share and reported zombies and cases, from `obs.reports` |
| `renderCpTimeline`, `clearHistory` | `state.firstDay`, `detectDay`, days of closures, martial law, collapse and fall; `cleared`, `fizzled`, `reinfected` events | `renderCpTimelineFog`: Admitted, Imported case, Flights grounded, Borders sealed, Martial law, Contact lost, Restored, Fallen, Cleared, each only when public |
| `sim.explain` in `renderPanel` | Rates, behaviour | Not called in fog |
| `renderWhy`, `denialStart`, `closedByOthers` | `explain` (Rt, factors, isolation, hiding), `state.status`, `fallDay`, `collapseDay`, `hist.flags` | "What officials report": "Officials report {cases} cases and {dead} dead as of day {asOf}. Reports come about every 7 days, {lag} days behind." |
| `renderBasis` (package 9) | The `basis` of the latest `lockdown` event by day d (`pub`, `asOf`, `active`): the report martial law was ordered on, from the government's own count, which is private | `#cp-basis` reads "Martial law was ordered on the government's own count.", with no figure (the smoke's U9-1, and its U6-9 leak scan, which counts `basis.active` as a true-only figure) |
| `renderRegions` | `regionData`, `rPhase`, `rOpenFrac`, region zombies, `lastFree`, `walkersOf`, stamps | `renderRegionsFog`: phases and stamps up to `asOf_i`, "{Region}: {phase} as of day N", no bars, counts or last free; "No reports" before the first report |
| `renderRegionNews` | Region events | The released copies (§6.4) |
| `renderBullets` | Country attributes (`healthIndex`, `milIndex`, `govIndex`, guns) | `#cp-bars` hidden (plan §6.3b) |
| `renderBehaviour` | `explain` (fear, learning, cordons) | Hidden (no `explain` in fog) |
| `renderLevers` | `state.flags` (closure bits), `sim.overrides` | Unchanged: public closures and the player's own orders |
| `showEndcard`, `holdoutOf`, `lastToClear`, `standingHumans` | `outcome.summary`, `state`, events, `hist` | Unchanged (the end card is always the truth), plus `renderReveal()` from `obs.reveal()` when fog was on during the run. Its route steps are buttons (package 7) that open their countries' panels, which show no route in fog. A new run empties the hidden end card (package 8), so it keeps none of the finished run's truth, nor does the hidden response result (`#resp-result`) |
| `runOdds` | Futures replayed from day 0 with other seeds | Unchanged (plan §6.3: they reveal nothing hidden) |
| `exposeDebug` (`window.ZedDebug`) | `sim`, `world`, canvas state | A test hook, not a display surface |
| The guide | Engine constants, the world, ZDATA, the bundled scores | Unchanged; its fog sub-section reads `ZOfficial.CONSTANTS` and `ZOfficial`'s helpers |

## Package 10: exercise mode's truth reads (plan §5.4)

Exercise mode (SPEC §5.10) forces the official view for the room: `fogActive()` is true while `ex.lock` holds, so every
read above keeps its fog treatment during an exercise, and `outbreak` dispatches are never visible (a guarded test beside
`FOG_NEVER`). The exercise adds these reads of the truth, all through `ZExercise`'s adapter (`src/exercise.js`) or its
replays. "Facilitator only" means a stamped `#ex-sheet` view opened by two presses (Truth now, the run sheet) or the
planner; "declared shown" means a figure the room is allowed to see (plan §3.14).

| Surface or helper | Truth it reads | Who sees it, and when |
|---|---|---|
| `adapter.truth` (Truth now, `exTruthHTML`) | `state` (status, first, detection and announcement days), `dayView`, the DENYING flag, `_annAt` (the planned announcement day) | Facilitator only, two presses, stamped; the masthead reads "Facilitator view" |
| `ZExercise.rehearse`, `findScenario` (the planner, the run sheet's facts) | Plain headless runs: `state.firstDay`, `detectDay`, `announceDay`, `fallDay`, the outcome, each scheduled inject's gate | Facilitator only (the planner is stamped and opens before the session; the run sheet takes two presses) |
| The ministry's own count (`adapter.pub`, the Health ministry's "Not public" brief row) | `_knAct`, `_knAsOf`, `_knPub` of the home | Declared shown: in a Country cell the room is the government that holds this count |
| A leaked report's figure (`adapter.apply`, kind `leak`) | `_knAct`, `_knAsOf` of the target, or `dayView` E + Z to 2 significant figures (the field estimate) | Declared shown once issued (`out.fig`) |
| A shared count (`adapter.apply`, the rule answer to "Share your figures") | `state.announceDay`, `_knAct`, `_knAsOf` of the target | Declared shown at the next boundary, only for a country that announced |
| The gates (`adapter.gate`, `supports`, `check`) | `_denying` (going public, a cover-up), whether a country has anyone left to infect (an import) | Public outcomes only on the projector: a refusal says only public reasons ("X has already announced"); whether an inject would apply is in the facilitator views alone |
| `adapter.sum`, the running check (`exCheck`), the end sum | `history` (humans, bitten, zombies, dead, announced, denying), `obs.world`, `events.length` | Hashes only (8 hex in the record); never a readable figure |
| `session.summary` (written at the reveal), Compare (`ZExercise.compare`) | Per turn the home's reported, own and true active cases and victims; at the end victims, status, closure and public days | After the reveal only, when the truth is no longer secret; Compare reads other cells' summaries and replays them only to verify |
| The reveal (`exRevealHTML`) and the report (`ZExercise.aar`) | `obs.reveal()` on the end day, `adapter.truth`, `adapter.official` | After the end only (phases `reveal` and `review`) |
| The baseline, leave-one-out and the continuation (counterfactual replays and a clone, in slices) | Whole runs without the room's decisions or without one order, each stopped on the exercise's end day (so "by day E" compares figures of one day); the continuation past the end | After the reveal only; worded "in this run", never as odds or a forecast |
| `ZExercise.visibleEvents` (the briefs) | `sim.events`, through the page's visibility rule mirrored (`FOG_NEVER`, `FOG_IF_ANNOUNCED`, region release, the announcement's public text, and a detection a flight caused folded with that day's flight and its departure airport, as the page's `zfIndex` does in fog) | Public by construction; U10-7 checks it equals the page's `fogEvents()`, texts included, at every boundary, on a case with flight-caused detections too. With the origin hidden (`view.batch`, the page's `exHideOrigin()`), the region dispatches a country's first report releases are dropped for every country alike: the engine sends none for a country's first region, so in patient zero's country the seeded region would be the one reached region with no "first cases reported" (D23) |
| `renderRegionTipFog`, `renderRegionsFog` during an exercise that hides the origin (`exEarly`) | `rFirstDay`, `rOverDay`, `rFallDay` up to `asOf_i`, as outside an exercise | Per country, the stamps up to its first report's data day c read "by day c" alike (the regions that report brought in), or, when week 1 starts later, those before it "before day S": only patient zero's region is reached on day 0, and an early start would leave its date apart (D23). U10-7 checks, with week 1 on days 98, 0 and 3, that the seeded region's row and tooltip carry no day 0 and that each reached region of its country came in with the first report (same stamp, no dispatch) or has exactly one dispatch |
| "Show the true map" after the reveal (`originHTML`, `firstCaseText`, the route's first step) | `lineage`; an applied import's day from the record | After the reveal only; a country an import seeded reads "Seeded by the facilitator on day b", never "Patient zero", in its panel, its route and (`evText`, an `outbreak` dispatch on an applied import's day other than the run's first) the feed, the headline and the story markers; U10-4 checks them |
| `runOdds` ("Was it luck?") | Futures replayed from day 0 | Hidden during an exercise (`#odds` hidden; `runOdds` returns at once) |
| `ZedDebug.exercise` | The record, the report | A test hook, not a display surface (like `ZedDebug.sim`, which still exposes the truth: SPEC B.1) |

## Package 11: pathogen mode's truth reads (docs/package-11-plan.md §6.8)

Pathogen mode (SPEC §5.11) runs the same page on a pathogen engine run (`params.model === "pathogen"`). Its two switch
points are those above: `viewData()` returns the official view in fog, and `regionData()` null. In pathogen mode the
official view keeps its meanings by position (S humans as the observer computes them, Z reported active cases, D
reported deaths, `cases` reported cases), and the page reads `cases` for the share ever infected. The engine's new
truth is the recovered (Q), the people in hospital (H) and `explainP`; these rows list where the page reads it. Every
other row above holds as written, with the pathogen texts of `src/terms.js` (ZTerms).

| Surface or helper | Truth it reads | In fog |
|---|---|---|
| `pgEver`, `leftFrac` (the map's share ever infected, the board, the table, the tooltip's and the panel's "Infections acquired here") | Through `viewData`: pop0 − S − R (R the people outside the chains of spread, constant) | Through `viewData`: the reported cases (`cases`), as the official view gives them; the board's Holding out values read "… not reported as cases", never "uninfected" |
| `pgReported` (`setHeadline`: the headline with no news) | `state.announceDay` (as `announcedBy`) | Public (the announcement), and in fog also `obs.world.cases`: "No outbreak reported yet" until a government has announced by the view day, then "No new official reports" (the exercise desk's line); the same in both views |
| `pgSeries()` (`sim.pathogenSeries()`): the tiles (`renderTilesPg`: ever infected, today's new infections; the tile's title: people in hospital), the timeline's recovered band (`worldArrays`) and hospital line (`drawAreas`), the scrubber's value text | The world's recovered, in hospital and ever infected per day | `renderTilesFogPg`: reported cases, active cases and deaths from `obs.world`, weekly deltas, the countries that reported; the title says hospital figures are never published. The recovered band appears with the truth areas only once the run has ended (fading in); the hospital line never in fog, and not at the end either (as the true log lines); the scrubber reads reported cases and active cases |
| The hospital line and its label (`tl.pHosp`, the truth view only, J27) | `pathogenSeries().hospital` | Not drawn (`d` empty, label hidden), live and at the end |
| `countryArrays` (the country chart's recovered band, the tooltip's sparkline) | `pathogenView(d).Q` per day, `hist` | Not called: `drawCountryChart` draws the reported steps from `obs.reports`, without the reported humans share (as the timeline); the tooltip's sparkline is `sparkSVGFog` |
| `renderPanel`'s "Recovered" (`#cp-hidden-row`) and "In hospital" (`#cp-hosp-row`) | `pathogenView(viewDay)` Q and H of the country | Both rows hidden: the observer never publishes recoveries or hospital figures |
| `explainP` through `sim.explain` (`renderWhyPg`: Rt, the cut from guidance and orders or from fear, cordons, isolation's and tracing's shares; `renderBehaviour`'s fear) | The rates the latest step used, the susceptible share, fear | Not called in fog (as `explain`): "What officials report" |
| `renderBasis` (the order's basis line, as package 9's) | The `basis` of the latest `lockdown` event by day d: the stay-at-home order's own count | Words only: "The stay-at-home order was made on the government's own count." |
| `pgOrderChips` (the panel's "Stay at home" and "Order lifted" chips) | `lockdown` and `lifted` events of the country | Public (an order announces the outbreak; a lift is a public act): shown in `renderCpTimelineFog` once the country has announced |
| `renderRegions` in pathogen mode | `regionView` Z (the ill of each region), the reached stamp | `renderRegionsFog`: phases up to `asOf_i`, no counts; regions are never overrun or fallen |
| `endcardPg` (`showEndcard`): peak ill, ever infected, deaths, peak in hospital, countries reached, hardest hit (deaths per 100,000) | `outcome.summary.pathogen`, `state` (C + X per country), `history` | Unchanged: the end card is always the truth, at the end; the reveal's rows in pathogen words |
| `runOdds` ("Run 10 replays") | Replays from day 0: each one's outcome and share ever infected (`summary.pathogen`) | Unchanged, as for zombie runs (they reveal nothing hidden) |
| The setup's derived-values line (`syncPgSetup`: `PATHOGEN.derive`) and the orders pre-selection (`PATHOGEN.ordersFor`, `psi`) | None: arithmetic on the disease's own settings, before any run | Static. Never shown under an exercise's strain lock (the setup cannot open during an exercise; U11-10) |
| The guide's pathogen bodies (`guideHTMLPg`) | `PATHOGEN.CONSTANTS`, the presets, `derive()`, `ZSim.CONSTANTS`, the world, `ZOfficial.CONSTANTS` | Static; no score of pathogen mode (J29), no held-out fact |
| Exercise mode in pathogen mode (`ZExercise.adapter(ZSim, ZOfficial, {mode: "pathogen"})`) | As package 10's rows, through the pathogen adapter; its truth view and report add the home's stay-at-home override, the people in hospital and the recovered (`pathogenView`, `pathogenSeries`) | As package 10's rows: facilitator only, or after the reveal |
