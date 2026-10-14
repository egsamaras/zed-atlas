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
