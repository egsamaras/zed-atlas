/* Zed Atlas simulation engine (SPEC §2, §3). UMD, no DOM, no d3, no Math.random.
 *
 * Realism package 3, "trust and coverage" (SPEC §11; ZSim.VERSION "3"; the engine before it is frozen in
 * tools/baseline-v4). Design values F4 of SPEC §11; no strain preset and no existing constant was changed.
 *  1. Announcements (§11.3): detection is not announcement. A local detection plans the announcement after
 *     d ~ Poisson(ANN_MEAN·(1 − govIndex)) days, drawn on the country's observation stream (hash32(seed, 2n + i),
 *     state _orng); until then the country is DETECTED with state.announceDay −1 and the planned day in _annAt, and
 *     FLAG.DENYING is set exactly while status === DETECTED && announceDay < 0 && _annAt ≥ 0 (every step, every history
 *     row). Each denying day a leak forces the announcement with probability 1 − e^−LEAK_BASE·(1 + log10(1 + Z));
 *     martial law, collapse, a fall and zombies walking off a plane (≥ 0.5 past the crews) force it too. The government
 *     fights at home from detection (resp, isolation, capture, behaviour orders, tarmac crews), but its own airport and
 *     border closures, its cordons, the global alert, its land/link neighbours' border triggers and its air partners'
 *     triggers wait for the announcement. Bitten air passengers who land still bitten in an undetected country can be
 *     confirmed after entry (imported-case check, one draw per country-day: 1 − (1 − p)^A with
 *     p = IMPORT_P·health·(1 − stealth)·surveillance, × IMPORT_PRE before the alert) and are announced at once. Airport
 *     screening is unchanged: it turns bitten travellers back undiagnosed and alerts nobody. A planned delay of at least
 *     COVERUP_DAYS makes a `coverup` dispatch; a country cleared while denying "ends an outbreak it never admitted", and a
 *     reinfection restarts its announcement. Hooks params.denial / params.imports (hidden, default true).
 *  2. Sea routes (§11.4): a third edge type from zdata.sea (data/sea.json, curated ferry corridors and boat routes, each
 *     direction with its documented persons a day, a flat SEA_FERRY_VOL / SEA_BOAT_VOL stand-in, or 0 when undocumented).
 *     Only bitten people sail, at LAND_E·seaShareE (vol/proxyK/pop0, the US land volumes' scale) × the source's cordon,
 *     a sealed destination border and fear at the destination as on land; from a state whose government is down every
 *     direction carries max(vol, SEA_BOAT_VOL)·SEA_EXODUS (an `exodus` dispatch at collapse). Sea routes never trigger a
 *     border closure and carry no zombies. Records have mode "sea" and `route`; arrivals via 5. Hook params.sea.
 *  3. Small countries (§11.5): ZDATA rows with `point: true` (indices 177+, no geometry, drawn as dots) are real countries
 *     (world.point). Polygon couplings are unchanged: a polygon country's degree counts only edges to polygon countries,
 *     and borderScale, proxyK and zLenNorm are computed over polygon pairs only. The world-falls rule counts the
 *     countries that are not point countries (world.ruleCount, 175: 88 to fall; history.fallenRule,
 *     summary.countriesFallenRule / countriesReachedRule); fastestFall, like the holdout, needs 1M+ people.
 *  4. Six formula numbers moved into CONSTANTS with their values (CROWD_MIN/MAX, ROT_REF_C/STEP_C/FLOOR_C,
 *     LOCK_RESP_MULT). With the three hooks off and the v4 ZDATA, the engine reproduces tools/baseline-v4/sim.js exactly
 *     (test P3-0: 24 runs to day 730, every history row, event and hist array).
 *  5. seedOutbreak (API only; the app seeds at day 0): a Cleared country becomes DETECTED when it had detected before,
 *     as the arrival sweep does, and replans an announcement it never made; a country with S < 1 is left alone (v4
 *     forced one bite and drove S negative). _startAnnouncement does nothing for a country that has announced.
 *  Engine check against the design: on the finaliser's F4 prototype data (its 27 point rows, climate and 41-route sea
 *  list in Builder D's file format) this engine gives, on the §7 set, Shambler contained 6/30 (humans left non-contained
 *  0.777), Sprinter fell 30/30 on day 106, Lurker reached 196 (174 mapped), Revenant fell 27/30 (0.466), New Zealand by
 *  day 180 0/10, Iceland contained 17/20, and DEMO seed 441's day-20 frame 16 mapped countries, falling on day 106: the
 *  F4 numbers of SPEC §11.9.1. The calibration on the shipped data is recorded in SPEC §11.9 and the README.
 *
 * Calibration pass after realism package 3 (SPEC §11.9; `node tools/realism.mjs --compare tools/realism-v4-full.json
 * tools/realism-v5.json`). NO constant was changed: the package-3 constants are the F4 design values (ANN_MEAN 20,
 * LEAK_BASE 0.02, COVERUP_DAYS 21, IMPORT_P 0.3, IMPORT_PRE 0.3, SEA_FERRY_VOL 2000, SEA_BOAT_VOL 200, SEA_EXODUS 10),
 * no older constant and no strain preset changed. On the shipped data (204 countries: 175 mapped, 27 point, 2
 * uninhabited; 41 sea routes) every §7 band and all 29 harness rows with a target pass as built. The calibration ran
 * on the default metric list under tools/heldout-guard.mjs: the held-out SARS 2003 and mpox 2022 rows were neither
 * computed nor read while it ran, and were measured once afterwards (README, SPEC §11.2.7). On the §7 set (seeds 1-6 x
 * patient zeros 076/356/566/276/392; `node tools/calibrate.mjs`), v4 -> package 3, with 200 more runs (seeds 7-46) in
 * brackets:
 *   Shambler  contained 27% -> 23% (28% -> 23.5%)  humans left (non-contained) 0.784 -> 0.780 (0.781 -> 0.780)
 *   Sprinter  fell 100% -> 100% (98.5% -> 98.5%)  median fall day 110 -> 106.5 (110 -> 106)  humans left 0.353 -> 0.363
 *   Lurker    median mapped countries reached 174 -> 174 (196 of 202 in all)  contained 0% -> 0% (1.5% -> 1.0%)
 *   Revenant  fell 93% -> 90% (88% -> 86.5%)  humans left (non-contained) 0.466 -> 0.469 (0.471 -> 0.471)
 *   Islands: New Zealand by day 180 0/10 -> 1/10 (seeds 1-60: 1/60 -> 1/60), Paraguay 10/10; Iceland contained
 *   16/20 -> 17/20 (seeds 1-60: 43/60 -> 49/60), Nigeria 1/20. Levers: military x0.5 -> x2 humans left 0.663 -> 0.981;
 *   travel Lax -> Fortress 0.766 -> 0.803.
 * COVID rho (map set, n=170) 0.739 -> 0.750, full set 0.741 (n=197); H1N1 (n=128) 0.712 -> 0.732, full set 0.753
 * (n=152); two-stage paired deltas +0.011 [-0.009, +0.029] and +0.020 [-0.015, +0.050]: no measurable change. DMZ 0/16,
 * India -> China 0/16, US land 3.94, still bitten after ~1000 km 0.41%, tail (Sprinter BRA, day 730) Brazil 1.93%,
 * world 28.7%, fallen 50M+ 2.38%, 126.5 countries fallen (112 mapped; keep >= 95). Global alert (median day) Shambler
 * 14.5 -> 19, Sprinter 7 -> 11.5, Lurker 27.5 -> 32. Thinnest margins: Revenant humans left 0.469 (<= 0.5), New
 * Zealand 1/10 (<= 2), the demo's fall day 103 (>= 100).
 * DEMO: seed 441, startDay 20, kept (SPEC §11.9.4: it still meets §3.1 and the preferences; 463 of seeds 1-500 meet
 * §3.1 and 416 also the preferences). The first frame: 16 mapped countries reached (no small country) in 4 regions,
 * 12 detected; zombie flights from São Paulo into India (day 14), Thailand (15), China (16), Algeria (17), Russia (19)
 * and the United States (20), with crews containing those into the United States (18), Mexico and Spain (19);
 * Brazil confirms its cases on day 13 "after 8 days of denial" as martial law is declared; 98 countries fallen by day
 * 120 (88 of them mapped); the world falls on day 103 (v4: 106).
 *
 * Realism package 2 (SPEC §10; ZSim.VERSION "2"; the engine before it is frozen in tools/baseline-v3). Design values
 * F5 of SPEC §10.8; no strain preset was changed.
 *  1. Survivors who hide (§10.2): a new compartment state.R per country. People in the open (S) shelter once zombies
 *     are more than HIDE_Z_LO of the encounter pool, filling HIDE_RATE·drive of the empty hideout space a day up to
 *     world.hideCap = pop0·(HIDE_BASE + HIDE_RURAL·rural share). Hideouts are breached at HIDE_EPS of the street bite
 *     rate and hiders come out at HIDE_OUT a day once zombies fall below HIDE_SAFE. Hiders count as humans everywhere
 *     (history.humans, humansLeftFrac, the world-fell rules) but never travel, fight or mix. Bites, kills and breaches
 *     divide by Pd = max(S+E1+E2+Z, DENS_FLOOR·pop0): in an emptied country zombies must search for the hidden.
 *     FALLEN now means fewer than FALL_FRAC (0.10) of the people are left in the open (S+E1+E2).
 *  2. Behaviour that adapts (§10.3): awareness A (smoothed attacks per head, rising over FEAR_RISE days, fading over
 *     FEAR_MEMORY) gives fear F = f·fatigue·trust with f = A/(A + FEAR_A50), fatigue = max(FAT_FLOOR, e^(−fear-days/
 *     FAT_DAYS)) and trust from govIndex. Fear cuts contact by FEAR_MAX·F (half in a collapsed state), combined with
 *     curfews by taking the larger cut (the collapse "panic" ×1.15 is gone), and cuts air travel at both ends and
 *     land arrivals into frightened countries. Responders learn: α ×= LEARN_START → LEARN_MAX as a country destroys
 *     zombies (scale LEARN_SCALE·pop0). A new response lever, `cordons` (Off, Hot zones, Nationwide): fewer bitten
 *     exports, fewer zombie walk-outs, less mixing, at a cost in isolation. Scenario codes are Z2 (14 digits); Z1
 *     codes still decode with cordons Off.
 *  3. Border-crossing volumes (§10.4): bitten land flows use world.landShareE (BTS volumes for US–Mexico and
 *     US–Canada, scaled by world.proxyK; otherwise the package-1 border-population proxy × an openness class: open
 *     CLASS_OPEN, restricted CLASS_RESTRICTED); zombie land flows use world.landShareZ (the proxy × √(border length /
 *     LEN_REF_KM) clamped to LEN_MIN..LEN_MAX × terrain, renormalised by world.zLenNorm). ZDATA without the new
 *     border fields gives exactly package 1. sim.landFlowE counts the bitten land movers per edge.
 *  Hidden test hook: params.runOn keeps a run going past its outcome to maxDays (sim.endedAt records the outcome).
 *
 * Calibration pass after realism package 2 (SPEC §10.8; `node tools/realism.mjs --compare tools/realism-v3-full.json
 * tools/realism-v4.json`). NO constant was changed: CONSTANTS are the F5 design values of SPEC §10.12 (FALL_FRAC 0.10,
 * LEARN_START 0.97, FEAR_MAX 0.30, FEAR_OVERLAP 0, DENS_FLOOR 0.3, HIDE_EPS 0.03, ...), and no strain preset changed.
 * Two design values differ from the roadmap: LEARN_START is 0.97, not ~0.85 (0.85 and 0.90 fail §7 test 6, New
 * Zealand by day 180 in 6/10 and 3/10 Shambler runs from Brazil; 0.95 sits on its limit; SPEC §10.3.6), and FALLEN
 * moved from 1% to 10% of the people left in the open. Every §7 band, every package-1 realism target and every
 * package-2 target with a threshold passes as built (harness: 22/22 rows with a target; 4 failed on v3). The final
 * review re-classed six land borders in data/borders.json (KHM-THA closed; AZE-GEO, AZE-IRN, AZE-RUS, NOR-RUS and
 * DJI-ERI restricted); the numbers below are on that data. On the §7 set (seeds 1-6 x patient zeros
 * 076/356/566/276/392; `node tools/calibrate.mjs`), v3 -> v4, with 200 more runs (seeds 7-46) in brackets; (F) marks
 * a fall-based number, which is NOT comparable across the arrow: v4 counts a country as FALLEN while 10% of its people
 * are still in the open, v3 only below 1%:
 *   Shambler  fell (F) 0% -> 0%  contained 27% -> 27% (28%)  humans left (non-contained) 0.74 -> 0.78 (0.78)
 *   Sprinter  fell (F) 100% -> 100% (98.5%)  median fall day (F) 116 -> 110 (110)  humans left 0.22 -> 0.35
 *   Lurker    median reached 174 -> 174  contained 0% -> 0% (1.5%)  humans left 0.54 -> 0.59
 *   Revenant  fell (F) 90% -> 93% (88%)  humans left (non-contained) 0.40 -> 0.47 (0.471)  median fall day (F) 513 -> 484
 *   At v3's FALLEN line (FALL_FRAC 0.01, everything else v4): Sprinter fell 0% (humans left 0.29, 77 countries fallen
 *   at day 730 where 88 are needed), Revenant falls on day 544 (humans left 0.43), and the DEMO survives to day 730
 *   (63 fallen by day 120). So the new dynamics collapse more slowly, not sooner: the Sprinter band and the demo's
 *   fall window hold because of the redefinition (planned by the roadmap: "FALLEN = the open population is gone").
 *   Islands: New Zealand by day 180 0/10 (1/60 over seeds 1-60), Paraguay 10/10. Origin: Iceland contained 16/20,
 *   Nigeria 1/20. Levers: military x0.5 -> x2 humans left 0.67 -> 0.98; travel Lax -> Fortress 0.77 -> 0.81.
 * The thinnest margin is Revenant's humans left (0.47 against <= 0.5); SPEC §10.8.3 lists the knobs for it.
 * Survivor tail (Sprinter from Brazil kept running to day 730, 6 seeds): Brazil 0.0007% -> 1.93% of its people, the world
 * 16.9% -> 29.1%, the median fallen (F) country of 50M+ 0.01% -> 2.4%; 104 -> 110.5 countries fallen (F) (keep >= 95).
 * Brazil's open population falls below one person on days 73-80 with 2.1-2.2% in hiding; the hiders come out from
 * about day 230. The tail holds for fast-rotting strains only: with Revenant (report only, `tail.rev*`) the median
 * fallen country of 50M+ keeps 0.08% at day 730 (v3 0.04%), because its slow-rotting horde keeps breaching the hideouts.
 * US land arrivals Mexico : Canada 1.28 -> 3.94 (BTS 2024: 3.94; data plumbing); of the bitten people leaving the US by
 * land in a run (Lurker from the US, days 1-120), 78.4% go to Mexico (79.8% at equal prevalence). COVID rho 0.739 ->
 * 0.739, H1N1 0.714 -> 0.712, DMZ 0/16, India -> China 0/16. A run with full history: Shambler 79 -> 87, Sprinter
 * 26 -> 25, Lurker 106 -> 112, Revenant 70 -> 68 ms. Page 634 -> 684 KB.
 * Not reached: second waves in play (an approved target; SPEC §10.8.4 puts the decision to the user). As played there
 * are 0 waves in 7,628 country-epidemics (v3: 1 in 7,399). Checked on this engine and data with the allowed knobs:
 * FEAR_OVERLAP 0.3 gives 5 in 7,506 but the world keeps 35.6% at day 730 (tail target <= 35%) and Sprinter falls on
 * day 132; FEAR_OVERLAP 0.5 gives 23 in 7,465 but Sprinter's world never falls (band >= 60%) and Revenant falls in 37%
 * (band >= 40%); FEAR_MAX 0.4 gives 1 in 7,636. Troughs need the bite/kill balance to flip, and that flip also saves
 * the countries Sprinter needs to fall, so it was not tuned. Long night only: Niger (Sprinter, 3 waves; hiders come out
 * after fear fades) and Uruguay (Revenant, 9; an artefact: a country that falls straight from LOCKDOWN loses its
 * curfew, its x1.5 on kappa and sigma and its military factor on the fall day, so Z dips and climbs back).
 * DEMO: seed 441, startDay 20, re-picked (tools/pick-demo.mjs, top-ranked; 412 of seeds 1-500 meet §3.1 and 319 also
 * the preferences). The first frame: 16 countries reached in 4 regions, 13 detected; zombie flights into Thailand
 * (day 17), the United Kingdom, Nigeria, Mexico and Italy (Asia, Europe, Africa and North America), 4 air arrivals in
 * the last 3 days, 5 arcs; 88 countries fallen (F) by day 120; the world falls (F) on day 106. Seed 401 (the package-1
 * demo) still meets §3.1 (12 countries in 2 regions, falls on day 114) but ranks lower.
 *
 * Realism package 1 (2026-10; before/after numbers from `node tools/realism.mjs`; the pre-package engine is frozen in
 * tools/baseline-v2). No strain preset or SPEC calibration constant was changed; DEMO was re-picked (below).
 *  1. Climate: T_i(day) interpolates 12 population-weighted monthly means (ZDATA countries[i].tMonthly, from
 *     data/climate.json) linearly between mid-months, wrapping December -> January. A country without them keeps
 *     tempC − amp·sign(lat)·cos(2π(doy − 15)/365). world.tempAt(i, doy) gives either.
 *  2. Air: ZDATA has no air block any more. createWorld builds a dense gravity network from every airport pair
 *     (K_pq = paxM_p·paxM_q/(d + AIR_D0_KM)), with no top-24 cut and no reverse-edge patch; edges under
 *     AIR_MIN_PER_DAY passengers are dropped (the realism study's best-validated "allMin1" variant). Daily departures
 *     D_i = 1e6·airPaxM/730·intlShare, with intlShare from national statistics where ZDATA has it (tools/zdata.mjs
 *     INTL_SHARE: USA, CAN, JPN, RUS, BRA, AUS, IND), else the area formula. Air draws use a per-source air stream
 *     (hash32(seed, n + i)) instead of the destination's stream: one Poisson draw per source for all edges with a
 *     discrete end, split over the edges in proportion to their rates (the same law as per-edge Poissons), so the
 *     ~115 partners per country cost one draw, not 115; air travel never consumes a country's local stream.
 *  3. Land: a person crosses i -> j at LAND_E·min(B_i, B_j)/pop_i a day (zombies LAND_Z·mobility·cold·the same
 *     factor), where B is the population living near that border: ZDATA borders (data/borders.json, built by
 *     tools/borders.mjs: GeoNames cities within 50 km of the border, for every land border pair) floored at
 *     BORDER_POP_FLOOR, put on the reach scale by world.borderScale and capped at the country's population. A pair
 *     the border data does not list counts as empty (floor on both sides); only ZDATA without border data at all
 *     falls back to the old reach-based estimate reach·pop/deg. The daily capacity min(B_i, B_j) is the same both
 *     ways. Closed borders (ZDATA closedBorders, 17 pairs: the DMZ at 0.01, the Himalaya, Armenia's borders,
 *     Algeria-Morocco, ...) multiply every land crossing. Links (tunnels, ferries) are unchanged.
 *  4. In-flight turning: flight time τ = FLIGHT_BASE_H + km/FLIGHT_KMH hours; with x = (2/incubDays)·τ, an E2 boarder
 *     lands as a zombie with p2 = 1 − e^−x, an E1 boarder with p1 = 1 − e^−x(1 + x), and an E1 boarder who does not
 *     turn lands in E2 with x/(1 + x) (ZSim.flightTurn). Turned passengers are held by airport crews with
 *     pc = clamp((TARMAC_BASE + TARMAC_HEALTH·health_j)·(0.5 + 0.5·max(r_j, resp_j)), 0, TARMAC_MAX) and go to X_j;
 *     the rest join Z_j. pc is 0 without responses or with the government down. Discrete moves draw these binomially,
 *     continuous ones use expected values. A fully contained flight infects no one (no arrival). A country that had
 *     not detected the outbreak reports the day's zombie flights (event zombieFlight); the first one anywhere raises
 *     the global alert, and uncontained zombies make an undetected country detect the outbreak that day (a `detected`
 *     event with data.flight). Flight records gain `zombies`, `contained` and `km`; history.newDeaths counts in-flight
 *     turning. Approximation (SPEC §2.8): the flight is not deducted from the destination's next day, so a traveller's
 *     travel day progresses 24 h + τ (τ averages 9.2 h per international passenger). It moves some turning onto the
 *     plane, where crews can hold the zombies and the landing is noticed at once.
 *  5. Labels: an air edge is labelled by its largest airport pair that takes international flights; airports marked
 *     `domestic` in data/airports.json (Buenos Aires AEP, São Paulo CGH, New York LGA) only when no other pair
 *     exists. Argentina's routes read EZE, not AEP. The weights are unchanged.
 * Realism harness (tools/realism.mjs; tools/realism-baseline.json -> tools/realism-after.json), 18/18 rows with a
 * target pass (7 failed before): COVID arrival-order ρ 0.552 -> 0.739, H1N1 0.664 -> 0.714 (40 seeds; in-sample: the
 * network variant was chosen on these references); South Korea -> North Korea overland 16/16 -> 0/16 (North Korea is
 * reached in 4/16 runs; 16/16 overland without the closed list); India -> China with flights off 15/16 -> 0/16 (3/16
 * without the closed list; with flights China is reached by air first, so that race measures the air network);
 * Russia / Canada annual mean T -5.1 / -5.1 -> 5.4 / 7.4 °C (monthly error over 36 countries 5.07 -> 1.16 °C);
 * Sprinter passengers still bitten after a ~1000 km flight 100% -> about 0.4% (expected under the turning law: E1
 * boarders 0.7%, E2 0.09%; 0 of 225 sampled); a run with full history (to day 730 or the end) Shambler 58 -> 79,
 * Sprinter 22 -> 26, Lurker 78 -> 106, Revenant 60 -> 70 ms; air edges 4,558 -> 20,070; ZDATA 594 -> 271 KB, page
 * 929 -> 634 KB.
 *
 * Calibration pass after realism package 1 (SPEC §2.12). NO constant was changed: CONSTANTS are the SPEC §2.3 values
 * plus the package's new ones at their design values (AIR_D0_KM 300, AIR_MIN_PER_DAY 1, FLIGHT_BASE_H 3, FLIGHT_KMH
 * 800, TARMAC_BASE 0.3, TARMAC_HEALTH 0.6, TARMAC_MAX 0.95, BORDER_POP_FLOOR 15000; closed borders 0.05-0.1, the DMZ
 * 0.01). Every personality band holds without tuning, so the smallest change was none. On the §7 set (seeds 1-6 x
 * patient zeros 076/356/566/276/392; `node tools/calibrate.mjs`), before -> after the package:
 *   Shambler  fell 0% -> 0%      contained 20% -> 27%   humans left (non-contained) 0.77 -> 0.74, reached 163 -> 171.5
 *   Sprinter  fell 97% -> 100%   contained 3% -> 0%     median fall day 112 -> 116, humans left 0.21 -> 0.22
 *   Lurker    fell 0% -> 0%      contained 3% -> 0%     median reached 169 -> 174, humans left 0.55 -> 0.54
 *   Revenant  fell 97% -> 90%    contained 3% -> 10%    median fall day 592 -> 513, humans left 0.30 -> 0.40
 * Diagnosis of what moved (one feature switched off at a time, same 30 runs): with the old top-24 air network and
 * everything else new, Shambler reaches 145.5 countries (171.5 now), Sprinter falls on day 128.5 (116) and Revenant
 * falls in 80% of runs on day 608 (90%, day 513). Switching off in-flight turning, tarmac containment, the border
 * data, the monthly climate or the international shares moves no fell share by more than one run in 30, contained
 * shares by at most three (Shambler 8 -> 11 of 30 without the monthly climate, 8 -> 5 without in-flight turning) and
 * median fall days by at most 22 days (Revenant 513 -> 491 without in-flight turning; Sprinter 116 -> 105 without it,
 * 111 without tarmac containment). So the dense network drives it: Revenant falls earlier because more countries are
 * seeded early, and its humans left rise (0.40, band <= 0.5) because the world falls (half the countries) before the
 * grind eats the rest. The travel-policy lever is weaker from Brazil (6 seeds, Lax -> Fortress humans left
 * 0.73 -> 0.77, was 0.73 -> 0.86) but holds on the 30-run set (0.74 -> 0.86, was 0.74 -> 0.88): closing airports
 * leaves 1-30% of ~116 routes open, not of 24 (with the old network: 0.77 -> 0.91). The global alert comes about as
 * early as before (median day 16 -> 14 Shambler, 7 -> 7 Sprinter, 29.5 -> 28.5 Lurker, 14 -> 14 Revenant; a zombie
 * flight is the first notice in 3 of 120 runs): zombie flights speed up detection in the countries reached later
 * (median detection lag 21 -> 13 days).
 * The DMZ multiplier is 0.01 rather than the package's ~0.05: over 64 seeds Shambler from South Korea walks into North
 * Korea 4/64 times at 0.01 (1.0 per 16), 5 at 0.02, 8 at 0.03 and 15 at 0.05 (3.75 per 16, over the <= 2/16 target).
 * A Shambler from South Korea is now usually contained at home (64 seeds: contained 45, was 1; North Korea reached in
 * 14, was 63), so the overland row also reflects containment; of the runs that reach North Korea, 4 of 14 walk in.
 * Two SPEC §7 expectations changed with the network (test/sim.test.mjs): islands (test 6) now count New Zealand by
 * day 180, not over the whole run (the old top-24 network never flew there; the dense one does, on day 150-364 from
 * Brazil, always after Paraguay), and DEMO was re-picked (below).
 * Review fixes to the package (the numbers above include them): data/borders.json lists all 311 land border pairs;
 * the 42 with no town near either side (Finland-Norway, China-Kyrgyzstan, Qatar-Saudi Arabia, ...) were missing and
 * fell back to the reach-based estimate, which coupled them 2.6-10.7x more strongly than borders with a town on one
 * side (the floor). A border
 * side is capped at its country's population (borderScale had put Israel's side of the Palestine border at 7.8x
 * Israel). Against the old reach/deg share, per-edge land coupling now ranges 0.002x-13x (median 0.38x). Domestic
 * airports no longer label routes. Together: COVID ρ 0.735 -> 0.739, H1N1 0.715 -> 0.714, Kyrgyzstan's and
 * Tajikistan's early COVID rank errors -111 / -101 -> -66 / -67, Sprinter fall day 115.5 -> 116, Revenant 511 -> 513,
 * the demo's fall day 112 -> 114; no band or target changed status.
 * DEMO (package 1; seed 441 since package 2, above): seed 401, startDay 20 (tools/pick-demo.mjs, top-ranked; 403 of
 * seeds 1-500 meet §3.1 and 312 also the preferences, now with the fall window 100-130). The first frame: 13 countries
 * reached in 3 regions, 7 detected, air arrivals in China, the United States, Qatar and Italy (Asia, North America,
 * Europe), 4 of them in the last 3 days, 5 arcs; 88 countries fallen by day 120; the world falls on day 114. Seed 483
 * (the demo until this package) now reaches only South America by day 20 and falls on day 127.
 * Before the package (frozen in tools/baseline-v2): after the review fixes (reverse air edges, CLEARED hysteresis,
 * govDown, beta-aware sub-steps) and the overseas-border cut (France no longer borders Brazil and Suriname through
 * French Guiana, SPEC §4.1) the §7 set gave the "before" numbers above. (Before the border cut: Shambler 0.77 /
 * reached 162.5, Sprinter day 110 / 0.22, Lurker 168, Revenant 93% / day 583.5. Before the review fixes: Shambler
 * 0.79 / reached 156, Sprinter day 116 / 0.24, Lurker 162 / 0.57, Revenant 90% / day 615 / 0.32.) The demo was 483,
 * and before the border cut 218, whose first European case was France "across the Brazil border" (French Guiana).
 *
 * Small, documented interpretations of the SPEC:
 *  - Discrete S leavers are capped at floor(S) (not S) so integer compartments stay integral.
 *  - Integer travel draws cap at floor(E1-taken)+floor(E2-taken) (identical to floor(E1+E2)-taken
 *    for discrete sources) so a continuous source can never be overdrawn by a fraction.
 *  - Entering LOCKDOWN (or rebuilding into it) sets borderAt = day even when a later closure was
 *    already scheduled (the earlier date wins).
 *  - airClosed events are not emitted for countries that have no air routes, nor while the government is down.
 *  - history.newBites = S->E1 infections; history.newDeaths = S->C + E->X + E2->Z (SPEC §3.3).
 *  - The crossover event fires when zombies + dead (C+X) exceed living humans.
 *  - Country names in event text come from nameOf: "the United States" mid-sentence, "The United States ..." at the
 *    start, and the bare name as a modifier ("across the United States border").
 *  - govDown (SPEC §2.6) is captured at the moment of the fall: a country that rebuilt and later fell
 *    without collapsing again keeps its government.
 */
(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZSim=api;})(typeof self!=='undefined'?self:this,function(){'use strict';

// ---------------------------------------------------------------- PRNG (SPEC §2.11, copied exactly)
function mulberry32(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}

// Stateful form of mulberry32: the state of stream i lives in rs[i] (Uint32Array) so clone() can copy it.
function rnd(rs, i) {
  let s = rs[i] | 0;
  s = s + 0x6D2B79F5 | 0;
  rs[i] = s;
  let t = Math.imul(s ^ s >>> 15, 1 | s);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  return ((t ^ t >>> 14) >>> 0) / 4294967296;
}
function normal(rs, i) {
  const u1 = rnd(rs, i) || 1e-12, u2 = rnd(rs, i);
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}
function poisson(rs, i, lam) {
  if (!(lam > 0)) return 0;
  if (lam < 30) {
    const L = Math.exp(-lam);
    let k = 0, p = 1;
    do { k++; p *= rnd(rs, i); } while (p > L);
    return k - 1;
  }
  return Math.max(0, Math.round(lam + Math.sqrt(lam) * normal(rs, i)));
}
function binom(rs, i, nn, p) {
  if (nn <= 0 || !(p > 0)) return 0;
  if (p >= 1) return nn;
  if (nn < 64) {
    let k = 0;
    for (let t = 0; t < nn; t++) if (rnd(rs, i) < p) k++;
    return k;
  }
  const m = nn * p;
  const v = Math.round(m + Math.sqrt(m * (1 - p)) * normal(rs, i));
  return v < 0 ? 0 : (v > nn ? nn : v);
}

// ---------------------------------------------------------------- static tables
const STATUS = Object.freeze({CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7});
const STATUS_LABEL = Object.freeze(["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]);
// DENYING (realism package 3, SPEC §11.3.2): set exactly while status is DETECTED, unannounced and with a planned announcement.
const FLAG = Object.freeze({AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8,DENYING:16});
const VIA = Object.freeze(["none","origin","air","land","link","sea"]);
const CLEAN = 0, HIDDEN = 1, DETECTED = 2, LOCKDOWN = 3, COLLAPSED = 4, FALLEN = 5, CLEARED = 6, UNINHABITED = 7;
const AIR_CLOSED = 1, BORDER_CLOSED = 2, AIR_FORCED = 4, BORDER_FORCED = 8, DENYING = 16;

const CONSTANTS = Object.freeze({
  ALPHA0: 0.30, H_PERM: 0.60, OMEGA0: 0.15, KAPPA_MAX: 0.50, SIGMA_MAX: 0.12, CAP_COEF: 2e-5,
  THETA0: 0.01, PREP_DAYS: 20, PREP_WEIGHT: 0.6, GLOBAL_ALERT_DELAY: 2,
  LAND_E: 2e-3, LAND_Z: 4e-3, LINK_Z_MULT: 0.25, REFUGEE_MULT: 3,
  LOCK_Z: 1e-5, REBUILD_Z: 1e-3, REBUILD_DAYS: 30, DISC_ENTER: 30, DISC_EXIT: 100,
  FALL_FRAC: 0.10, WORLD_FELL_HUMANS: 0.10, WORLD_FELL_COUNTRIES: 0.5,
  SCREEN_MEASURED: 0.35, SCREEN_AGGRESSIVE: 0.6, FLIGHTS_PER_DAY_CAP: 80, CLEAR_DAYS: 14,
  // Realism package 1 (see the header): dense air network, flight time, tarmac containment, land borders.
  AIR_D0_KM: 300,           // gravity distance offset: K_pq = paxM_p·paxM_q/(d_pq + AIR_D0_KM)
  AIR_MIN_PER_DAY: 1,       // air edges carrying fewer passengers a day are dropped (0.05% of all traffic)
  FLIGHT_BASE_H: 3, FLIGHT_KMH: 800,                  // flight time τ = FLIGHT_BASE_H + km/FLIGHT_KMH hours
  TARMAC_BASE: 0.3, TARMAC_HEALTH: 0.6, TARMAC_MAX: 0.95, // tarmac containment of passengers who turned in flight
  BORDER_POP_FLOOR: 15000,  // a border side with no city of 15,000+ within 50 km still holds this many (data floor)
  // Realism package 2 (SPEC §10): survivors who hide (§10.2.2)
  DENS_FLOOR: 0.3,          // encounters and breaches divide by Pd = max(P, DENS_FLOOR·pop0)
  HIDE_RATE: 0.1,           // share of the empty hideout space (hideCap − R) filled per day at full drive
  HIDE_Z_LO: 0.001,         // zombie share Z/Pd where hiding starts
  HIDE_Z_HI: 0.01,          // ... and where it reaches full drive
  HIDE_BASE: 0.02, HIDE_RURAL: 0.08, // hideout capacity = pop0·(HIDE_BASE + HIDE_RURAL·rural share)
  HIDE_EPS: 0.03,           // hideouts are breached at this share of the street bite rate
  HIDE_SAFE: 1e-4,          // hiders come out when Z/Pd falls below this
  HIDE_OUT: 0.05,           // share of hiders coming out per day while it is safe
  // behaviour that adapts (§10.3.2)
  FEAR_MAX: 0.30,           // largest cut in contact from fear alone
  FEAR_A50: 3e-4,           // attacks per head per day (smoothed) for half fear
  FEAR_RISE: 7, FEAR_MEMORY: 30,     // awareness time constants (days)
  FAT_DAYS: 120, FAT_FLOOR: 0.4,     // fatigue e-folds over 120 fear-days, never below 40%
  TRUST_BASE: 0.5,
  FEAR_COLLAPSE: 0.5,       // in a collapsed state fear protects half as much (no coordination)
  FEAR_OVERLAP: 0,          // 0: fear and curfews take the larger cut; 1: they multiply
  FEAR_AIR: 0.4, FEAR_LAND: 0.4,     // travel demand cut at full fear
  LEARN_START: 0.97, LEARN_MAX: 1.35, LEARN_SCALE: 1.0,
  CORDON_LEVEL: Object.freeze([0, 0.3, 0.6]), // by the cordons setting
  CORDON_BETA: 0.2, CORDON_KAPPA: 0.6, CORDON_ZOMBIE: 0.5,
  // border-crossing volumes (§10.4)
  CLASS_OPEN: 2.0, CLASS_RESTRICTED: 0.3,
  LEN_REF_KM: 414, LEN_MIN: 0.25, LEN_MAX: 3,
  // Realism package 3 (SPEC §11): announcements, cover-ups, leaks and imported cases (§11.3.3)
  ANN_MEAN: 20,             // mean days from detection to announcement at govIndex 0: delay ~ Poisson(ANN_MEAN·(1 − govIndex))
  LEAK_BASE: 0.02,          // daily leak hazard while denying, × (1 + log10(1 + Z))
  COVERUP_DAYS: 21,         // a planned delay of at least this many days makes a `coverup` dispatch
  IMPORT_P: 0.3,            // chance per still-bitten arriving air passenger that surveillance catches them (× health × (1 − stealth) × surveillance)
  IMPORT_PRE: 0.3,          // ... × this before the global alert is active
  // sea routes (§11.4.3): persons a day on a route direction without a published count, and the exodus multiplier
  SEA_FERRY_VOL: 2000, SEA_BOAT_VOL: 200, SEA_EXODUS: 10,
  // formula numbers moved out of literals (§11.7; values unchanged): the crowding clamp of c_i, the rot law
  // mu = ln2/halfLife·2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C), and martial law's multiplier on isolation and capture
  CROWD_MIN: 0.5, CROWD_MAX: 1.8, ROT_REF_C: 15, ROT_STEP_C: 10, ROT_FLOOR_C: -10, LOCK_RESP_MULT: 1.5
});
// Sub-step bound on the contact factor (c_i <= CROWD_MAX; the ×1.15 was the collapse panic, removed in realism package 2
// but kept in the bound so sub-step counts do not change): no β exceeds beta0·1.8.
const C_MAX = CONSTANTS.CROWD_MAX * 1.15;
const K = CONSTANTS;

function seq(a, b, step, dec) {
  const out = [], n = Math.round((b - a) / step);
  for (let k = 0; k <= n; k++) out.push(+(a + k * step).toFixed(dec));
  return out;
}
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];
const MONTH_START = [0,31,59,90,120,151,181,212,243,273,304,334,365];
// Mid-month day-of-year (day centres): January's mean belongs to doy 15.5, December's to 349.5.
const MONTH_MID = MONTH_START.slice(0, 12).map((s, m) => (s + MONTH_START[m + 1]) / 2);
// Monthly climate (SPEC §2.2): linear interpolation between mid-month means, wrapping December -> January.
// Writes [m0, m1, f] into out so that T = tm[m0]·(1 − f) + tm[m1]·f for the day whose index is doy (0..364).
function monthBlend(doy, out) {
  const t = (((doy % 365) + 365) % 365) + 0.5;
  if (t < MONTH_MID[0] || t >= MONTH_MID[11]) {
    const span = MONTH_MID[0] + 365 - MONTH_MID[11];
    out[0] = 11; out[1] = 0; out[2] = (t < MONTH_MID[0] ? t + 365 - MONTH_MID[11] : t - MONTH_MID[11]) / span;
    return out;
  }
  let m = 0;
  while (t >= MONTH_MID[m + 1]) m++;
  out[0] = m; out[1] = m + 1; out[2] = (t - MONTH_MID[m]) / (MONTH_MID[m + 1] - MONTH_MID[m]);
  return out;
}
function haversineKm(lat1, lon1, lat2, lon2) {
  const r = Math.PI / 180;
  const dLa = (lat2 - lat1) * r, dLo = (lon2 - lon1) * r;
  const h = Math.sin(dLa / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(dLo / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
}
const POLICY_LABELS = ["Lax","Measured","Aggressive","Fortress"];
const CORDON_LABELS = ["Off","Hot zones","Nationwide"];
// Land border openness classes (SPEC §10.4): world.landClass codes, and the bitten-flow multiplier of each class.
const LAND_CLASS = Object.freeze(["normal", "open", "restricted", "closed"]);
const CLASS_E = Object.freeze([1, K.CLASS_OPEN, K.CLASS_RESTRICTED, 1]);

function meta(key, label, group, advanced, unit, steps, decimals, help, labels) {
  const m = {key, label, group, advanced, unit, steps: Object.freeze(steps.slice()), decimals, help};
  if (labels) m.labels = Object.freeze(labels.slice());
  return Object.freeze(m);
}
const PARAM_META = Object.freeze([
  meta("beta0","Infectivity","strain",false,"bites per zombie per day",seq(0.2,1.5,0.05,2),2,"How many successful attacks a zombie makes per day in a crowd of humans."),
  meta("incubDays","Incubation","strain",false,"days",[0.05,0.1,0.25,0.5,0.75,1,1.5,2,3,4,5,6,7,8,10,12,14],2,"Average time from bite to turning. Longer means bitten people travel further."),
  meta("toughness","Toughness","strain",false,"×",seq(0.5,2.0,0.1,1),1,"How hard a zombie is to put down. Divides human fighting power."),
  meta("halfLife","Rot half-life","strain",false,"days",[14,21,30,45,60,90,120,150,200,250,300,365],0,"How long a zombie lasts at 15 °C. Heat rots them faster and frost preserves them."),
  meta("coldTol","Cold tolerance","strain",false,"0–1",seq(0,1,0.1,1),1,"At 0 zombies freeze nearly solid below 0 °C; at 1 cold doesn't matter."),
  meta("stealth","Stealth","strain",false,"0–1",seq(0,1,0.1,1),1,"Hides bites from health authorities and airport screening."),
  meta("mobility","Roaming","strain",true,"0–1",seq(0,1,0.1,1),1,"How readily zombies wander across land borders."),
  meta("lethality","Lethality","strain",true,"share",seq(0,0.5,0.05,2),2,"Share of attacks that kill outright instead of infecting."),
  meta("reanim","Reanimation","strain",true,"per day",[0,0.01,0.02,0.03,0.05,0.08,0.1,0.15,0.2],2,"How fast the dead rise again."),
  meta("surveillance","Surveillance","response",false,"×",[0.25,0.35,0.5,0.7,1,1.4,2,2.8,4],2,"How quickly health authorities notice an outbreak."),
  meta("military","Military response","response",false,"×",seq(0.5,2.0,0.1,1),1,"Strength of armed response and of the capacity to contain small outbreaks."),
  meta("travelPolicy","Travel policy","response",false,"level",[0,1,2,3],0,"When governments ground flights and seal borders.",POLICY_LABELS),
  meta("cordons","Internal cordons","response",false,"level",[0,1,2],0,"Seal infected districts once an outbreak is confirmed: fewer bitten people leave and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten.",CORDON_LABELS),
  meta("startMonth","Start month","scenario",false,"month",seq(1,12,1,0),0,"Seasons matter: winter slows zombies in the north.",MONTHS)
]);
const META_BY_KEY = Object.create(null);
PARAM_META.forEach((m) => { META_BY_KEY[m.key] = m; });
const STRAIN_KEYS = PARAM_META.filter((m) => m.group === "strain").map((m) => m.key);

function preset(id, label, blurb, v) {
  const params = {};
  STRAIN_KEYS.forEach((k, j) => { params[k] = v[j]; });
  return Object.freeze({id, label, blurb, params: Object.freeze(params)});
}
const PRESETS = Object.freeze({
  shambler: preset("shambler","Shambler","Slow and clumsy. Fast detection and firm borders can stop it.",[0.55,1,1.0,120,0.2,0.2,0.5,0.15,0.02]),
  sprinter: preset("sprinter","Sprinter","Turns victims in minutes and overruns cities in weeks, then rots fast.",[1.10,0.05,0.7,21,0.3,0,1.0,0.10,0]),
  lurker: preset("lurker","Lurker","Bites go unnoticed for a week. By the time anyone looks, it is everywhere.",[0.85,8,1.1,150,0.4,0.9,0.3,0.05,0.02]),
  revenant: preset("revenant","Revenant","Hard to put down, slow to rot, and the dead get back up.",[0.55,2,1.5,365,0.8,0.3,0.4,0.40,0.10])
});
const PRESET_ORDER = Object.freeze(["shambler","sprinter","lurker","revenant"]);
const DEFAULT_PARAMS = Object.freeze(Object.assign({}, PRESETS.shambler.params,
  {surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, startMonth: 3, maxDays: 730, substeps: 0, travel: true, responses: true,
    runOn: false, denial: true, imports: true, sea: true}));
// Chosen by tools/pick-demo.mjs (scan of seeds 1-500, SPEC §3.1 criteria and preferences).
const DEMO = Object.freeze({patientZero: "076", preset: "sprinter", seed: 441, startDay: 20, seedCount: 5});

// ---------------------------------------------------------------- formatting (SPEC §3.5)
function sep(intStr) { return intStr.replace(/\B(?=(\d{3})+(?!\d))/g, ","); }
function trimZeros(s) { return s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s; }
function fmtCount(x) {
  x = +x;
  if (!Number.isFinite(x)) return "0";
  const neg = x < 0, a = Math.abs(x), r = Math.round(a);
  let out;
  if (r < 1000) out = sep(String(r));
  else {
    const units = [[1e9, "B"], [1e6, "M"], [1e3, "K"]];
    let ui = a >= 1e9 ? 0 : (a >= 1e6 ? 1 : 2);
    let v = +(a / units[ui][0]).toPrecision(3);
    if (v >= 1000 && ui > 0) { ui--; v = +(a / units[ui][0]).toPrecision(3); }
    out = trimZeros(v >= 1000 ? String(Math.round(v)) : v.toPrecision(3)) + units[ui][1];
  }
  return (neg && out !== "0" ? "-" : "") + out;
}
function fmtPop(x) {
  x = +x;
  if (!Number.isFinite(x)) return "0";
  const neg = x < 0, a = Math.abs(x);
  let out;
  const s3 = (v) => +v.toPrecision(3);
  if (a >= 1e9 || s3(a / 1e6) >= 1000) out = trimZeros((Math.round(a / 1e8) / 10).toFixed(1)) + " billion";
  else if (a >= 1e6 || s3(a) >= 1e6) out = trimZeros(s3(a / 1e6).toPrecision(3)) + " million";
  else if (a >= 1000) out = sep(String(s3(a)));
  else out = sep(String(Math.round(a)));
  return (neg ? "-" : "") + out;
}
function fmtFactor(v, dec) { return "×" + trimZeros((+v).toFixed(dec)); }

// Display name for running text (SPEC §3.5): "the United States" when the ZDATA row has `the: true`.
// keyOrIndex is a country key (string) or index (number); world is a createWorld result (or anything with
// `countries`). opts.cap capitalises the first letter ("The United States"); opts.article === false gives the
// bare name ("across the United States border"). Unknown keys, bad indices and null give "".
function nameOf(world, keyOrIndex, opts) {
  const cs = world && world.countries;
  if (!cs) return "";
  let i = -1;
  if (typeof keyOrIndex === "number") i = Number.isInteger(keyOrIndex) ? keyOrIndex : -1;
  else if (typeof keyOrIndex === "string") {
    if (world.keyToIndex) { const j = world.keyToIndex.get(keyOrIndex); i = j == null ? -1 : j; }
    else { for (let k = 0; k < cs.length; k++) if (cs[k] && cs[k].key === keyOrIndex) { i = k; break; } }
  }
  const c = i >= 0 && i < cs.length ? cs[i] : null;
  if (!c) return "";
  const o = opts || {};
  const name = String(c.name || c.shortName || c.key || "");
  const out = o.article !== false && c.the === true ? "the " + name : name;
  return o.cap ? out.charAt(0).toUpperCase() + out.slice(1) : out;
}
const CAP = Object.freeze({cap: true}), BARE = Object.freeze({article: false});
function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

// ---------------------------------------------------------------- params
function clampParams(p) {
  const out = Object.assign({}, DEFAULT_PARAMS, p || {});
  for (const m of PARAM_META) {
    let v = +out[m.key];
    if (!Number.isFinite(v)) v = DEFAULT_PARAMS[m.key];
    const lo = m.steps[0], hi = m.steps[m.steps.length - 1];
    v = v < lo ? lo : (v > hi ? hi : v);
    if (m.key === "travelPolicy" || m.key === "cordons" || m.key === "startMonth") v = Math.round(v);
    out[m.key] = v;
  }
  let md = Math.round(+out.maxDays);
  out.maxDays = Number.isFinite(md) ? Math.max(1, Math.min(5000, md)) : 730;
  let ss = Math.round(+out.substeps);
  out.substeps = Number.isFinite(ss) ? Math.max(0, Math.min(1000, ss)) : 0;
  out.travel = out.travel !== false;
  out.responses = out.responses !== false;
  // Hidden test hook (SPEC §10.2.5): keep running past the outcome to maxDays. Not in PARAM_META or scenario codes.
  out.runOn = out.runOn === true;
  // Hidden hooks of realism package 3 (SPEC §11.3.8, §11.4): announcement delays, imported-case checks, sea routes.
  out.denial = out.denial !== false;
  out.imports = out.imports !== false;
  out.sea = out.sea !== false;
  return Object.freeze(out);
}
function nearestStep(m, v) {
  let best = 0, bd = Infinity;
  for (let k = 0; k < m.steps.length; k++) { const d = Math.abs(m.steps[k] - v); if (d < bd) { bd = d; best = k; } }
  return best;
}
function strainOf(params) {
  if (!params) return "custom";
  for (const id of PRESET_ORDER) {
    const pp = PRESETS[id].params;
    if (STRAIN_KEYS.every((k) => params[k] === pp[k])) return id;
  }
  return "custom";
}

// ---------------------------------------------------------------- world (SPEC §3.2)
let lastWorld = null; // used by encode/decode when no world is passed

function median(vals) {
  const v = vals.filter((x) => typeof x === "number" && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return 0;
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// Old-format air network: an explicit edge list {from, to, perDay, km, fromAirport, toAirport}, ZDATA order kept.
function legacyAir(list, n, inhabited, nApt) {
  const nA = list.length;
  const airFrom = new Int32Array(n + 1);
  for (let e = 0; e < nA; e++) {
    const E = list[e];
    if (!E || !Number.isInteger(E.from) || !Number.isInteger(E.to) || E.from < 0 || E.from >= n || E.to < 0 || E.to >= n || E.from === E.to)
      throw new Error(`ZSim.createWorld: air edge ${e} has invalid endpoints`);
    if (!inhabited[E.from] || !inhabited[E.to]) throw new Error(`ZSim.createWorld: air edge ${e} touches an uninhabited country`);
    if (!(E.perDay >= 0)) throw new Error(`ZSim.createWorld: air edge ${e} has invalid perDay`);
    const fa = E.fromAirport == null ? -1 : E.fromAirport, ta = E.toAirport == null ? -1 : E.toAirport;
    if (fa < -1 || fa >= nApt || ta < -1 || ta >= nApt) throw new Error(`ZSim.createWorld: air edge ${e} has an invalid airport index`);
    airFrom[E.from + 1]++;
  }
  for (let i = 0; i < n; i++) airFrom[i + 1] += airFrom[i];
  const airTo = new Int32Array(nA), airPerDay = new Float64Array(nA), airFromApt = new Int32Array(nA), airToApt = new Int32Array(nA), airKm = new Float64Array(nA);
  const fill = airFrom.slice(0, n);
  for (let e = 0; e < nA; e++) {
    const E = list[e], p = fill[E.from]++;
    airTo[p] = E.to; airPerDay[p] = E.perDay; airKm[p] = +E.km || 0;
    airFromApt[p] = E.fromAirport == null ? -1 : E.fromAirport;
    airToApt[p] = E.toAirport == null ? -1 : E.toAirport;
  }
  return {airFrom, airTo, airPerDay, airFromApt, airToApt, airKm};
}

// Dense gravity air network (SPEC §2.8, realism package 1). Every country with airPaxM > 0 and an airport flies to every
// other one: K_ij = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM) over airports p of i and q of j, and
// perDay_ij = D_i·K_ij/Σ_k K_ik with D_i = world.airDaily (1e6·airPaxM/730·intlShare). Edges under AIR_MIN_PER_DAY
// are dropped (0.05% of all traffic) and perDay is renormalised over the kept edges, so each source still sends D_i;
// a country left with no inbound edge would keep its largest one (none is, with the shipped data). Each edge carries
// its largest airport pair as fromAirport/toAirport and that pair's great-circle km. perDay is rounded to 0.001 so the
// network is the same in every browser. CSR order: source ascending, then perDay descending (K, then index, on ties).
function denseAir(countries, airports, inhabited, airDaily, n) {
  const aptsOf = Array.from({length: n}, () => []);
  airports.forEach((a, k) => aptsOf[a.country].push(k));
  const flyer = new Uint8Array(n);
  for (let i = 0; i < n; i++) flyer[i] = inhabited[i] && +countries[i].airPaxM > 0 && aptsOf[i].length > 0 ? 1 : 0;
  const W = new Float64Array(n * n), bestP = new Int32Array(n * n).fill(-1), bestQ = new Int32Array(n * n).fill(-1), bestKm = new Float64Array(n * n);
  for (let i = 0; i < n; i++) {
    if (!flyer[i]) continue;
    for (let j = i + 1; j < n; j++) {
      if (!flyer[j]) continue;
      // The edge's label (and km) is its largest airport pair, preferring airports with international flights:
      // a pair with an airport marked `domestic` (Buenos Aires AEP, São Paulo CGH, New York LGA) is used only when
      // no other pair exists. Every pair still counts towards the weight.
      let w = 0, best = -1, bp = -1, bq = -1, bkm = 0, bestRank = -1;
      for (const p of aptsOf[i]) {
        const A = airports[p];
        for (const q of aptsOf[j]) {
          const B = airports[q];
          const d = haversineKm(A.lat, A.lon, B.lat, B.lon);
          const k = (A.paxM * B.paxM) / (d + K.AIR_D0_KM);
          w += k;
          const rank = A.domestic || B.domestic ? 0 : 1;
          if (rank > bestRank || (rank === bestRank && k > best)) { bestRank = rank; best = k; bp = p; bq = q; bkm = d; }
        }
      }
      W[i * n + j] = W[j * n + i] = w;
      bestP[i * n + j] = bp; bestQ[i * n + j] = bq; bestP[j * n + i] = bq; bestQ[j * n + i] = bp;
      bestKm[i * n + j] = bestKm[j * n + i] = bkm;
    }
  }
  const kept = new Array(n).fill(null), raw = new Float64Array(n * n), inbound = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    if (!flyer[i]) continue;
    let tot = 0;
    for (let j = 0; j < n; j++) tot += W[i * n + j];
    const ks = [];
    for (let j = 0; j < n; j++) {
      const w = W[i * n + j];
      if (!(w > 0)) continue;
      raw[i * n + j] = airDaily[i] * w / tot;
      if (raw[i * n + j] >= K.AIR_MIN_PER_DAY) { ks.push(j); inbound[j]++; }
    }
    kept[i] = ks;
  }
  for (let j = 0; j < n; j++) {
    if (!flyer[j] || inbound[j] > 0) continue;
    let bi = -1;
    for (let i = 0; i < n; i++) if (kept[i] && raw[i * n + j] > 0 && (bi < 0 || raw[i * n + j] > raw[bi * n + j])) bi = i;
    if (bi >= 0) { kept[bi].push(j); inbound[j]++; }
  }
  const edges = [];
  for (let i = 0; i < n; i++) {
    if (!kept[i]) continue;
    let tot = 0;
    for (const j of kept[i]) tot += raw[i * n + j];
    const es = kept[i].map((j) => [j, Math.round(airDaily[i] * raw[i * n + j] / tot * 1000) / 1000, W[i * n + j]]);
    es.sort((a, b) => (b[1] - a[1]) || (b[2] - a[2]) || (a[0] - b[0]));
    for (const [j, pd] of es) if (pd > 0) edges.push([i, j, pd]);
  }
  const nA = edges.length;
  const airFrom = new Int32Array(n + 1), airTo = new Int32Array(nA), airPerDay = new Float64Array(nA);
  const airFromApt = new Int32Array(nA), airToApt = new Int32Array(nA), airKm = new Float64Array(nA);
  edges.forEach(([i, j, pd], e) => {
    airFrom[i + 1]++;
    airTo[e] = j; airPerDay[e] = pd;
    airFromApt[e] = bestP[i * n + j]; airToApt[e] = bestQ[i * n + j]; airKm[e] = Math.round(bestKm[i * n + j]);
  });
  for (let i = 0; i < n; i++) airFrom[i + 1] += airFrom[i];
  return {airFrom, airTo, airPerDay, airFromApt, airToApt, airKm};
}

function createWorld(zdata) {
  if (!zdata || !Array.isArray(zdata.countries)) throw new Error("ZSim.createWorld: zdata.countries is missing");
  const countries = zdata.countries, airports = zdata.airports || [];
  const n = countries.length;
  if (!n) throw new Error("ZSim.createWorld: zdata.countries is empty");
  if (n > 32000) throw new Error("ZSim.createWorld: too many countries");
  const keyToIndex = new Map();
  countries.forEach((c, i) => {
    if (!c || typeof c.key !== "string" || !c.key) throw new Error(`ZSim.createWorld: country ${i} has no key`);
    if (c.index != null && c.index !== i) throw new Error(`ZSim.createWorld: country ${c.key} has index ${c.index}, expected ${i}`);
    if (keyToIndex.has(c.key)) throw new Error(`ZSim.createWorld: duplicate country key ${c.key}`);
    keyToIndex.set(c.key, i);
  });
  const idxOf = (k, what) => {
    const j = keyToIndex.get(k);
    if (j == null) throw new Error(`ZSim.createWorld: ${what} refers to unknown country key ${k}`);
    return j;
  };
  const inhabited = new Uint8Array(n);
  const pop0 = new Float64Array(n), gov = new Float64Array(n), health = new Float64Array(n), mil = new Float64Array(n);
  const tempC = new Float64Array(n), latSign = new Float64Array(n);
  const c = new Float64Array(n), q = new Float64Array(n), G = new Float64Array(n), reach = new Float64Array(n), amp = new Float64Array(n);
  const intlShare = new Float64Array(n), airDaily = new Float64Array(n);
  const lag = new Int16Array(n), lockLag = new Int16Array(n), region = new Int16Array(n);
  const regionNames = [];
  // Realism package 3 (SPEC §11.5.7): point countries (no geometry, drawn as dots) and the world-falls rule set, the
  // inhabited countries that are not point countries.
  const point = new Uint8Array(n);
  let W0 = 0, inhabitedCount = 0, ruleCount = 0;
  countries.forEach((r, i) => {
    const inh = r.inhabited === undefined ? !(r.key === "010" || r.key === "260") : !!r.inhabited;
    if (r.point === true) {
      point[i] = 1;
      const cp = r.capital;
      if (!cp || typeof cp.lat !== "number" || !Number.isFinite(cp.lat) || typeof cp.lon !== "number" || !Number.isFinite(cp.lon))
        throw new Error(`ZSim.createWorld: point country ${r.key} has no capital with a finite lat and lon`);
    }
    const num = (f) => {
      const v = r[f];
      if (inh && (typeof v !== "number" || !Number.isFinite(v))) throw new Error(`ZSim.createWorld: country ${r.key} has invalid ${f}`);
      return typeof v === "number" && Number.isFinite(v) ? v : 0;
    };
    const rg = typeof r.region === "string" ? r.region : "";
    let rid = regionNames.indexOf(rg);
    if (rid < 0) { rid = regionNames.length; regionNames.push(rg); }
    region[i] = rid;
    if (!inh) return;
    inhabited[i] = 1; inhabitedCount++;
    if (!point[i]) ruleCount++;
    const pop = num("pop"), area = num("areaKm2"), urban = num("urbanPct");
    const lat = r.capital && typeof r.capital.lat === "number" ? r.capital.lat : (r.centroid ? r.centroid[1] : 0);
    if (!(pop > 0)) throw new Error(`ZSim.createWorld: inhabited country ${r.key} has no population`);
    pop0[i] = pop; W0 += pop;
    gov[i] = num("govIndex"); health[i] = num("healthIndex"); mil[i] = num("milIndex");
    tempC[i] = num("tempC"); latSign[i] = Math.sign(lat);
    const u = urban / 100, dens = pop / Math.max(area, 1);
    c[i] = Math.min(K.CROWD_MAX, Math.max(K.CROWD_MIN, (0.55 + 0.9 * u) * Math.pow(dens / 60, 0.12)));
    q[i] = 0.3 + 0.7 * (1 - u);
    G[i] = Math.log(1 + num("gunsPer100") / 10) / Math.log(13);
    reach[i] = Math.min(1, 300 / Math.sqrt(Math.max(area, 1e-9) / Math.PI));
    amp[i] = Math.min(16, Math.max(0, 0.28 * Math.abs(lat) - 2)) * (r.island ? 0.5 : 1);
    lag[i] = Math.round(2 + 8 * (1 - gov[i]));
    lockLag[i] = Math.round(1 + 4 * (1 - gov[i]));
    // International share of airport passengers: national statistics where ZDATA has them, else the area formula.
    const sh = r.intlShare;
    intlShare[i] = typeof sh === "number" && sh > 0 && sh <= 1 ? sh : 1 / (1 + Math.pow(area / 1.5e6, 0.8));
    airDaily[i] = 1e6 * Math.max(0, +r.airPaxM || 0) / 730 * intlShare[i];
  });

  // Monthly climate (SPEC §2.2): 12 population-weighted monthly means per country (ZDATA tMonthly). A country
  // without them keeps tempC − amp·sign(lat)·cos(2π(doy − 15)/365).
  const tMonthly = new Float64Array(n * 12), hasTM = new Uint8Array(n);
  countries.forEach((r, i) => {
    const m = r.tMonthly;
    if (!Array.isArray(m) || m.length !== 12 || !m.every((x) => typeof x === "number" && Number.isFinite(x))) return;
    hasTM[i] = 1;
    for (let k = 0; k < 12; k++) tMonthly[i * 12 + k] = m[k];
  });
  const blendW = [0, 0, 0];
  const tempAt = (i, doy) => {
    if (hasTM[i]) {
      monthBlend(doy, blendW);
      return tMonthly[i * 12 + blendW[0]] * (1 - blendW[2]) + tMonthly[i * 12 + blendW[1]] * blendW[2];
    }
    const d = (((doy % 365) + 365) % 365);
    return tempC[i] - amp[i] * latSign[i] * Math.cos(2 * Math.PI * (d - 15) / 365);
  };

  airports.forEach((a, k) => {
    if (!a || typeof a.country !== "number" || a.country < 0 || a.country >= n) throw new Error(`ZSim.createWorld: airport ${k} has an invalid country index`);
    if (a.key != null && countries[a.country].key !== a.key) throw new Error(`ZSim.createWorld: airport ${k} key ${a.key} does not match country ${a.country}`);
  });

  // Air network (SPEC §2.8). ZDATA no longer carries one: it is built here from every airport pair. An explicit
  // zdata.air edge list (the old format) is still honoured, for experiments and the frozen baseline data.
  const air = Array.isArray(zdata.air) ? legacyAir(zdata.air, n, inhabited, airports.length) : denseAir(countries, airports, inhabited, airDaily, n);
  const {airFrom, airTo, airPerDay, airFromApt, airToApt, airKm} = air;
  const top5Air = new Int32Array(n * 5).fill(-1);
  for (let i = 0; i < n; i++) {
    const es = [];
    for (let e = airFrom[i]; e < airFrom[i + 1]; e++) es.push(e);
    es.sort((a, b) => (airPerDay[b] - airPerDay[a]) || (a - b));
    for (let k = 0; k < 5 && k < es.length; k++) top5Air[i * 5 + k] = airTo[es[k]];
  }

  // land CSR: neighbors first, then links
  const lists = countries.map((r, i) => {
    const out = [];
    if (!inhabited[i]) return out;
    const seen = new Set();
    for (const k of r.neighbors || []) {
      const j = idxOf(k, `neighbors of ${r.key}`);
      if (j !== i && inhabited[j] && !seen.has(j)) { seen.add(j); out.push([j, 0]); }
    }
    for (const k of r.links || []) {
      const j = idxOf(k, `links of ${r.key}`);
      if (j !== i && inhabited[j] && !seen.has(j)) { seen.add(j); out.push([j, 1]); }
    }
    return out;
  });
  const landFrom = new Int32Array(n + 1);
  lists.forEach((l, i) => { landFrom[i + 1] = landFrom[i] + l.length; });
  const landTo = new Int32Array(landFrom[n]), landIsLink = new Uint8Array(landFrom[n]);
  lists.forEach((l, i) => l.forEach(([j, lk], k) => { landTo[landFrom[i] + k] = j; landIsLink[landFrom[i] + k] = lk; }));

  // Land coupling (SPEC §2.8). B_i is the population living near the i side of the border with j: from ZDATA
  // borders (GeoNames cities within 50 km of the border, floored at BORDER_POP_FLOOR, put on the reach scale by
  // borderScale and capped at pop_i), or, for ZDATA with no border data, the reach-based estimate reach_i·pop_i/deg_i.
  // A bitten person (or zombie) in i crosses to j at
  // LAND_E·min(B_i, B_j)/pop_i a day, so the daily flow capacity min(B_i, B_j) is the same both ways: a giant
  // country no longer floods a small neighbour, and an empty border side stops most crossings. Where B_i is the
  // reach-based estimate this is the old rate LAND_E·reach_i/deg_i scaled by min(1, B_j/B_i). Closed borders
  // (ZDATA closedBorders: militarised, closed or high-mountain) multiply every crossing by their mult. Links keep
  // the old rate.
  const pairKey = (i, j) => i * n + j;
  const bPop = new Map(), bMult = new Map();
  // Realism package 2 (SPEC §10.4.3): optional per-pair openness class, border length, terrain and crossing volume,
  // stored once per unordered pair (keyed by the lower index first).
  const bInfo = new Map();
  for (const b of zdata.borders || []) {
    const i = idxOf(b.a, "borders"), j = idxOf(b.b, "borders");
    bPop.set(pairKey(i, j), Math.max(0, +b.popA || 0));
    bPop.set(pairKey(j, i), Math.max(0, +b.popB || 0));
    const info = {cls: -1, lenKm: 0, terrain: 0, vol: 0};
    if (b.cls != null) {
      const code = LAND_CLASS.indexOf(b.cls);
      if (code < 0) throw new Error(`ZSim.createWorld: border ${b.a}-${b.b} has an invalid cls ${b.cls}`);
      info.cls = code;
    }
    for (const f of ["lenKm", "terrain", "vol"]) {
      if (b[f] == null) continue;
      const v = +b[f];
      if (!(v > 0 && Number.isFinite(v))) throw new Error(`ZSim.createWorld: border ${b.a}-${b.b} has an invalid ${f}`);
      info[f] = v;
    }
    bInfo.set(pairKey(Math.min(i, j), Math.max(i, j)), info);
  }
  for (const b of zdata.closedBorders || []) {
    const i = idxOf(b.a, "closedBorders"), j = idxOf(b.b, "closedBorders"), m = +b.mult;
    if (!(m >= 0 && m <= 1)) throw new Error(`ZSim.createWorld: closed border ${b.a}-${b.b} has an invalid mult`);
    bMult.set(pairKey(i, j), m); bMult.set(pairKey(j, i), m);
  }
  // Realism package 3 (SPEC §11.5.5): adding point countries changes no coupling between polygon countries. A polygon
  // country's degree counts only its land and link edges to other polygon countries (a point country's counts all of
  // its edges), and borderScale, proxyK and zLenNorm are computed over edges between two polygon countries only.
  const polyPair = (i, j) => !point[i] && !point[j];
  const degArr = new Int32Array(n);
  for (let i = 0; i < n; i++) {
    let d = 0;
    for (let e = landFrom[i]; e < landFrom[i + 1]; e++) if (point[i] || !point[landTo[e]]) d++;
    degArr[i] = d;
  }
  const degOf = (i) => degArr[i];
  const estB = (i) => reach[i] * pop0[i] / Math.max(1, degOf(i));
  // borderScale: geometric median of estimate/measured over the measured border sides, so the two kinds of B mix.
  const logs = [];
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    const v = landIsLink[e] || !polyPair(i, landTo[e]) ? 0 : bPop.get(pairKey(i, landTo[e]));
    if (v > 0) logs.push(Math.log(estB(i) / v));
  }
  logs.sort((a, b) => a - b);
  const borderScale = logs.length ? Math.exp(logs.length % 2 ? logs[logs.length >> 1] : (logs[logs.length / 2 - 1] + logs[logs.length / 2]) / 2) : 1;
  // With border data, a land pair it does not list has no town near either side: both sides get the floor (the
  // reach-based estimate would couple the emptiest borders most strongly). A measured side is capped at the
  // country's population: borderScale puts 50 km city counts on the reach scale, which can exceed a small country.
  const measured = bPop.size > 0;
  const measuredB = (i, k) => Math.min(pop0[i], borderScale * Math.max(K.BORDER_POP_FLOOR, bPop.get(k) || 0));
  const nL = landFrom[n];
  const landShare = new Float64Array(nL), landMult = new Float64Array(nL), landB = new Float64Array(nL), landBmin = new Float64Array(nL);
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    const j = landTo[e];
    landMult[e] = 1;
    if (landIsLink[e]) { landShare[e] = reach[i] / Math.max(1, degOf(i)); landB[e] = estB(i); continue; }
    const k1 = pairKey(i, j), k2 = pairKey(j, i);
    let Bi, Bj;
    if (measured) { Bi = measuredB(i, k1); Bj = measuredB(j, k2); }
    else { Bi = estB(i); Bj = estB(j); }
    landB[e] = Bi;
    landBmin[e] = Math.min(Bi, Bj);
    landShare[e] = landBmin[e] / pop0[i];
    if (bMult.has(k1)) landMult[e] = bMult.get(k1);
  }

  // Border-crossing volumes (realism package 2, SPEC §10.4.4). Per land (non-link) edge e from i to j, with
  // base_e = min(B_i, B_j)·mult (package 1's daily capacity, landShare·landMult·pop0_i):
  //  - bitten people: W_e = vol/proxyK on the data pairs (BTS crossings; proxyK = exp(mean ln(vol/Bmin)) over them, so
  //    their geometric-mean coupling is kept and their ratio is the data's), otherwise base_e × the openness class
  //    (open CLASS_OPEN, restricted CLASS_RESTRICTED, normal and closed 1: a closed pair's multiplier is already in base);
  //    landShareE = W_e/pop0_i;
  //  - zombies: LZ_e = clamp(√(lenKm/LEN_REF_KM), LEN_MIN, LEN_MAX)·terrain (1 without both fields), renormalised by
  //    zLenNorm = Σ base_e / Σ base_e·LZ_e so total zombie coupling is unchanged; landShareZ = landShare·landMult·LZ·zLenNorm.
  // Links keep landShare·landMult for both. Without any of the new fields, both arrays equal landShare·landMult exactly.
  const landShareE = new Float64Array(nL), landShareZ = new Float64Array(nL), landClass = new Uint8Array(nL);
  const landVolume = new Float64Array(nL), landLenKm = new Float64Array(nL), landTerrain = new Float64Array(nL).fill(1);
  const landLZ = new Float64Array(nL).fill(1);
  const infoOf = (i, j) => bInfo.get(pairKey(Math.min(i, j), Math.max(i, j)));
  let volLogs = 0, volN = 0;
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    if (landIsLink[e]) continue;
    const j = landTo[e], info = infoOf(i, j);
    if (info) {
      landClass[e] = info.cls >= 0 ? info.cls : 0;
      if (info.lenKm > 0) landLenKm[e] = info.lenKm;
      if (info.terrain > 0) landTerrain[e] = info.terrain;
      if (info.vol > 0) {
        landVolume[e] = info.vol;
        if (i < j && landBmin[e] > 0 && polyPair(i, j)) { volLogs += Math.log(info.vol / landBmin[e]); volN++; }
      }
      if (info.lenKm > 0 && info.terrain > 0) {
        const lf = Math.sqrt(info.lenKm / K.LEN_REF_KM);
        landLZ[e] = (lf < K.LEN_MIN ? K.LEN_MIN : (lf > K.LEN_MAX ? K.LEN_MAX : lf)) * info.terrain;
      }
    }
    if ((!info || info.cls < 0) && landMult[e] < 1) landClass[e] = 3; // on the closed list, though the data names no class
  }
  const proxyK = volN > 0 ? Math.exp(volLogs / volN) : 1;
  let zNum = 0, zDen = 0, anyLZ = false;
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    if (landIsLink[e] || !polyPair(i, landTo[e])) continue;
    const base = landShare[e] * landMult[e] * pop0[i];
    zNum += base; zDen += base * landLZ[e];
    if (landLZ[e] !== 1) anyLZ = true;
  }
  const zLenNorm = anyLZ && zDen > 0 ? zNum / zDen : 1;
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    const sh = landShare[e] * landMult[e];
    if (landIsLink[e]) { landShareE[e] = sh; landShareZ[e] = sh; continue; }
    landShareE[e] = landVolume[e] > 0 ? landVolume[e] / proxyK / pop0[i] : sh * CLASS_E[landClass[e]];
    landShareZ[e] = sh * landLZ[e] * zLenNorm;
  }

  // Hideout capacity (SPEC §10.2.1): pop0·(HIDE_BASE + HIDE_RURAL·(1 − urbanPct/100)); 0 for uninhabited countries.
  const hideCap = new Float64Array(n);
  for (let i = 0; i < n; i++) if (inhabited[i]) hideCap[i] = pop0[i] * (K.HIDE_BASE + K.HIDE_RURAL * (1 - (+countries[i].urbanPct || 0) / 100));

  // Sea routes (realism package 3, SPEC §11.4.3): a third edge type from zdata.sea, both directions of every route in a
  // CSR (each source's edges sorted by destination index). seaVol is persons a day in the edge's direction outside an
  // exodus (a documented count; null in ZDATA gives SEA_FERRY_VOL or SEA_BOAT_VOL by kind; 0, an undocumented
  // direction, gives 0). seaShareE = seaVol/proxyK/pop0_i is the per-person daily factor before LAND_E, as the US land
  // volumes are; seaExShareE = max(seaVol, SEA_BOAT_VOL)·SEA_EXODUS/proxyK/pop0_i applies when the source's government
  // is down, on every directed edge, documented or not.
  const seaL = countries.map(() => []);
  const seaRows = Array.isArray(zdata.sea) ? zdata.sea : [];
  const seaRouteKind = new Uint8Array(seaRows.length);
  const seaSeen = new Set();
  seaRows.forEach((sx, r) => {
    const what = `sea route ${r}`;
    if (!sx) throw new Error(`ZSim.createWorld: ${what} is empty`);
    const i = idxOf(sx.a, what), j = idxOf(sx.b, what);
    if (i === j || !inhabited[i] || !inhabited[j]) throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} needs two distinct inhabited countries`);
    if (sx.kind !== "ferry" && sx.kind !== "boat") throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} has an unknown kind ${sx.kind}`);
    const pk = pairKey(Math.min(i, j), Math.max(i, j));
    if (seaSeen.has(pk)) throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} duplicates another route`);
    seaSeen.add(pk);
    const kd = sx.kind === "boat" ? 1 : 0, vv = sx.vol == null ? [null, null] : sx.vol;
    if (!Array.isArray(vv) || vv.length !== 2) throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} has an invalid vol`);
    const dir = vv.map((v) => {
      if (v === null) return kd ? K.SEA_BOAT_VOL : K.SEA_FERRY_VOL;
      if (typeof v !== "number" || !Number.isFinite(v) || v < 0) throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} has an invalid vol ${v}`);
      return v;
    });
    if (!kd && !(dir[0] > 0 && dir[1] > 0)) throw new Error(`ZSim.createWorld: ${what} ${sx.a}-${sx.b} is a ferry with an empty direction`);
    seaRouteKind[r] = kd;
    seaL[i].push([j, kd, dir[0], r]); seaL[j].push([i, kd, dir[1], r]);
  });
  seaL.forEach((l) => l.sort((a, b) => a[0] - b[0]));
  const seaFrom = new Int32Array(n + 1);
  seaL.forEach((l, i) => { seaFrom[i + 1] = seaFrom[i] + l.length; });
  const nS = seaFrom[n];
  const seaTo = new Int32Array(nS), seaKind = new Uint8Array(nS), seaRoute = new Int32Array(nS);
  const seaVol = new Float64Array(nS), seaShareE = new Float64Array(nS), seaExShareE = new Float64Array(nS);
  seaL.forEach((l, i) => l.forEach(([j, kd, v, r], k) => {
    const e = seaFrom[i] + k;
    seaTo[e] = j; seaKind[e] = kd; seaRoute[e] = r; seaVol[e] = v;
    seaShareE[e] = v / proxyK / pop0[i];
    seaExShareE[e] = Math.max(v, K.SEA_BOAT_VOL) * K.SEA_EXODUS / proxyK / pop0[i];
  }));

  const inh = countries.filter((r, i) => inhabited[i]);
  const medians = {
    healthIndex: median(inh.map((r) => r.healthIndex)), milIndex: median(inh.map((r) => r.milIndex)),
    govIndex: median(inh.map((r) => r.govIndex)), gunsPer100: median(inh.map((r) => r.gunsPer100)),
    urbanPct: median(inh.map((r) => r.urbanPct))
  };
  const isoToKey = new Map(), keyToIso = new Map();
  countries.forEach((r) => {
    if (typeof r.iso3 === "string" && r.iso3) { isoToKey.set(r.iso3.toUpperCase(), r.key); keyToIso.set(r.key, r.iso3.toUpperCase()); }
  });

  const world = {
    n, countries, airports, keyToIndex, inhabited, inhabitedCount, W0,
    airFrom, airTo, airPerDay, airFromApt, airToApt, airKm,
    landFrom, landTo, landIsLink, top5Air,
    c, q, G, reach, amp, medians,
    // realism package 1 (read-only): international share and daily international departures D_i, monthly climate,
    // land coupling per land edge (landShare = per-person daily crossing factor before LAND_E, landMult = closed-border
    // multiplier, landB = border population B_i on the source side), and the scale that puts measured B on the reach scale.
    intlShare, airDaily, tMonthly, hasTM, landShare, landMult, landB, borderScale,
    // realism package 2 (read-only): per land edge, the bitten and zombie crossing factors (before LAND_E / LAND_Z),
    // the openness class (0 normal, 1 open, 2 restricted, 3 closed), the data volume (persons/day, 0 without data),
    // border length (km, 0 without data) and terrain (1 without data); the proxy and zombie-length normalisers; and
    // the hideout capacity per country.
    landShareE, landShareZ, landClass, landVolume, landLenKm, landTerrain, proxyK, zLenNorm, hideCap,
    // realism package 3 (read-only): point countries (1: no geometry, drawn as a dot), the world-falls rule count (inhabited
    // countries that are not point countries), and the sea edges (CSR: destination, kind 0 ferry / 1 boat, route index into
    // zdata.sea, persons a day, and the per-person daily factors before LAND_E outside and during an exodus).
    point, ruleCount, seaFrom, seaTo, seaKind, seaRoute, seaVol, seaShareE, seaExShareE,
    _seaRouteKind: seaRouteKind,
    // engine internals (read-only)
    pop0, gov, health, mil, tempC, latSign, lag, lockLag, region, regionNames, isoToKey, keyToIso,
    _turnCache: new Map(),
    indexOf(key) { const j = keyToIndex.get(key); return j == null ? -1 : j; },
    // Temperature (°C) of country i on day-of-year doy (0 = 1 January): the monthly climate, or the fallback.
    tempAt
  };
  lastWorld = world;
  return world;
}

// ---------------------------------------------------------------- simulation (SPEC §3.3)
const HIST_KEYS = ["humans","bitten","zombies","dead","newBites","newDeaths","reached","infected","detected","collapsed","fallen","cleared","hidden",
  "announced","denying","fallenRule"];
const STATE_F64 = ["S","E1","E2","Z","C","X","R"];
const BEHAVIOUR_KEYS = ["A","D","F","fatigue","learn","K","cordon"];
const STATE_U8 = ["mode","status","flags","via"];
const STATE_I16 = ["firstDay","detectDay","lockDay","collapseDay","fallDay","airDay","borderDay","source","viaFromAirport","viaToAirport",
  "announceDay"];
const MILESTONES = [[1e3, "1 thousand"], [1e6, "1 million"], [1e8, "100 million"], [1e9, "1 billion"]];
const OV_CODE = {auto: 0, closed: 1, open: 2};
const OV_NAME = ["auto", "closed", "open"];

function Sim() {}

function createSim(world, params, seed, opts) {
  if (!world || !world.keyToIndex) throw new Error("ZSim.createSim: a world from ZSim.createWorld is required");
  if (seed === undefined || seed === null) seed = 1;
  opts = opts || {};
  const n = world.n;
  const s = new Sim();
  s.world = world;
  s.seed = (+seed) >>> 0;
  s.params = clampParams(params);
  s.day = 0;
  s.n = n;
  const st = {};
  for (const k of STATE_F64) st[k] = new Float64Array(n);
  for (const k of STATE_U8) st[k] = new Uint8Array(n);
  for (const k of STATE_I16) st[k] = new Int16Array(n).fill(-1);
  s.state = st;
  for (let i = 0; i < n; i++) {
    st.mode[i] = 1;
    st.S[i] = world.pop0[i];
    st.status[i] = world.inhabited[i] ? CLEAN : UNINHABITED;
  }
  s.globalAlertDay = -1;
  s.events = [];
  s.flights = [];
  s.outcome = null;
  s.overrides = new Map();
  const T = s.params.maxDays + 1;
  s.history = {};
  for (const k of HIST_KEYS) s.history[k] = new Float64Array(T);
  s.hist = opts.history === false ? null : {
    S: new Float32Array(T * n), E: new Float32Array(T * n), Z: new Float32Array(T * n), D: new Float32Array(T * n),
    status: new Uint8Array(T * n), flags: new Uint8Array(T * n), R: new Float32Array(T * n)
  };
  // Realism package 2 (SPEC §10.3.1): people's behaviour per country, live and read-only for callers. A awareness
  // (smoothed attacks per head per day), D fear-days, F the fear level the latest step used, fatigue, learn (the α
  // factor the latest step used), K zombies destroyed, cordon (the cordon strength the latest step used).
  const beh = {};
  for (const k of BEHAVIOUR_KEYS) beh[k] = new Float64Array(n);
  beh.fatigue.fill(1);
  for (let i = 0; i < n; i++) beh.learn[i] = world.inhabited[i] ? K.LEARN_START : 1;
  s.behaviour = beh;
  s.landFlowE = new Float64Array(world.landFrom[n]); // cumulative bitten land movers per land/link edge (SPEC §10.4.5)
  // cumulative bitten movers per sea edge (SPEC §11.4.3); a ZDATA without sea routes gives an empty array
  s.seaFlowE = new Float64Array(world.seaFrom ? world.seaFrom[n] : 0);
  s.endedAt = null;                                   // {type, day} of the outcome under params.runOn (SPEC §10.2.5)
  // internals
  s._rng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._rng[i] = hash32(s.seed, i);
  // Air-travel streams, one per source country (hash32(seed, n + i)): every air draw out of i (how many fly, where,
  // who turns in flight, who is contained on landing) uses stream n + i, so travel never reshuffles local epidemics.
  s._arng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._arng[i] = hash32(s.seed, n + i);
  s._tp = turnProbs(world, s.params.incubDays);  // per-air-edge in-flight turning probabilities (shared, read-only)
  s._zfDay = new Int16Array(n).fill(-1);      // latest zombie-flight notice per country
  s._zfKind = new Uint8Array(n);              // strongest notice since the last clearing: 1 all contained, 2 zombies got through
  s._airAt = new Int16Array(n).fill(-1);
  s._borderAt = new Int16Array(n).fill(-1);
  s._lockAt = new Int16Array(n).fill(-1);
  s._lowDays = new Int16Array(n);
  s._bits = new Uint8Array(n);       // 1: airClosed emitted, 2: borderClosed emitted
  s._ovAir = new Uint8Array(n);      // 0 auto, 1 closed, 2 open
  s._ovBorder = new Uint8Array(n);
  s._seedDay = new Int16Array(n).fill(-1);
  s._airPend = new Int16Array(n).fill(-1);    // closure dates cancelled by a policy cut, honoured on the next pass only
  s._borderPend = new Int16Array(n).fill(-1);
  s._zeroDays = new Int16Array(n);            // consecutive status sweeps with M === 0 (CLEARED hysteresis)
  s._arrDay = new Int16Array(n).fill(-1);     // latest (re)arrival day: first arrival, or the day infection returned
  s._govDown = new Uint8Array(n);             // 1: fell while COLLAPSED, so the government stays gone
  s._clearDay = new Int16Array(n).fill(-1);   // latest CLEARED day (a quick return is reported quietly)
  s._regionHit = new Uint8Array(world.regionNames.length);
  // Realism package 2 event flags (SPEC §10.6): top-level typed arrays, so clone() copies them.
  s._hideEp = new Uint8Array(n);      // 0 idle, 1 release flagged today, 2 `reemerged` sent (episode open)
  s._relR = new Float64Array(n);      // hiders before the release that opened the episode
  s._fearSent = new Uint8Array(n);    // 1: `fear` sent (reset by `cleared`)
  s._learnSent = new Uint8Array(n);   // 1: `learned` sent (once per run)
  // Realism package 3 (SPEC §11.3.2): the planned announcement day of a denying country (-1 when none is pending), and
  // each country's observation stream (hash32(seed, 2n + i)): announcement delays, leaks and imported-case checks.
  s._annAt = new Int16Array(n).fill(-1);
  s._orng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._orng[i] = hash32(s.seed, 2 * n + i);
  s._hidingSent = 0;                  // 1: world `hiding` milestone sent
  s._milestones = 0;
  s._crossover = false;
  s._anyDetected = false;
  s._zPeak = 0;
  s._zPeakDay = 0;
  s._patientZero = null;
  s._nb = 0; s._nd = 0;
  s._ring = [];
  s._allocScratch();
  s._writeRow();
  return s;
}

Sim.prototype._allocScratch = function () {
  const n = this.n, w = this.world, cap = K.FLIGHTS_PER_DAY_CAP;
  this._T = new Float64Array(n); this._cold = new Float64Array(n); this._r = new Float64Array(n);
  this._dE1 = new Float64Array(n); this._dE2 = new Float64Array(n); this._dZ = new Float64Array(n); this._dX = new Float64Array(n);
  this._aF = new Float64Array(n); this._inF = new Float64Array(n); this._pcA = new Float64Array(n); this._watch = new Uint8Array(n);
  this._zfTot = new Float64Array(n); this._zfCont = new Float64Array(n); this._zfBest = new Float64Array(n);
  this._zfEdge = new Int32Array(n); this._zfFrom = new Int32Array(n); this._preStatus = new Uint8Array(n);
  // imported-case checks (SPEC §11.3.4): today's still-bitten air arrivals per country, the edge that brought the most
  // of them, and that edge's count
  this._impA = new Float64Array(n); this._impEdge = new Int32Array(n); this._impMax = new Float64Array(n);
  let maxDeg = 1;
  for (let i = 0; i < n; i++) maxDeg = Math.max(maxDeg, w.airFrom[i + 1] - w.airFrom[i]);
  this._rateBuf = new Float64Array(maxDeg); this._edgeBuf = new Int32Array(maxDeg); this._cntBuf = new Int32Array(maxDeg);
  // Flight-record selection: a min-heap of the day's largest non-seeding moves (slot data + heap of slot ids).
  this._hp = new Int32Array(cap); this._hFrom = new Int32Array(cap); this._hTo = new Int32Array(cap); this._hEdge = new Int32Array(cap);
  this._hMode = new Uint8Array(cap); this._hOrd = new Int32Array(cap);
  this._hCount = new Float64Array(cap); this._hZ = new Float64Array(cap); this._hC = new Float64Array(cap);
};

// In-flight turning (realism package 1). Flight time τ = (FLIGHT_BASE_H + km/FLIGHT_KMH) hours; with stage rate
// ρ2 = 2/incubDays and x = ρ2·τ (days), a passenger who boards in E2 lands as a zombie with p2 = 1 − e^−x, one who boards
// in E1 with p1 = 1 − e^−x(1 + x) (both stages), and an E1 boarder who does not turn lands in E2 with q12 = x/(1 + x).
// Cached on the world per incubDays (the strain is fixed for a run), so clones share it.
function turnProbs(world, incubDays) {
  const cache = world._turnCache || (world._turnCache = new Map());
  let tp = cache.get(incubDays);
  if (tp) return tp;
  const m = world.airTo.length, rho2 = 2 / incubDays;
  const p1 = new Float64Array(m), p2 = new Float64Array(m), q12 = new Float64Array(m);
  for (let e = 0; e < m; e++) {
    const x = rho2 * (K.FLIGHT_BASE_H + world.airKm[e] / K.FLIGHT_KMH) / 24, ex = Math.exp(-x);
    p2[e] = -Math.expm1(-x);
    p1[e] = Math.max(0, p2[e] - x * ex);
    q12[e] = x / (1 + x);
  }
  tp = {p1, p2, q12};
  cache.set(incubDays, tp);
  return tp;
}
// The same probabilities for one trip (public helper): flight hours, and the chance that a passenger who boards in
// E2 (p2) or E1 (p1) lands as a zombie, plus q12, the chance an E1 boarder who does not turn lands in E2.
function flightTurn(incubDays, km) {
  const hours = K.FLIGHT_BASE_H + Math.max(0, +km || 0) / K.FLIGHT_KMH, x = (2 / incubDays) * hours / 24, ex = Math.exp(-x);
  const p2 = -Math.expm1(-x);
  return {hours, p1: Math.max(0, p2 - x * ex), p2, q12: x / (1 + x)};
}

Sim.prototype._emit = function (type, i, text, pri, data) {
  const e = {day: this.day, type, key: i >= 0 ? this.world.countries[i].key : null, text, pri, data: data || {}};
  this.events.push(e);
  return e;
};
// Event-text name: "the United States" mid-sentence; {cap: true} at the start; {article: false} as a modifier.
Sim.prototype._name = function (i, opts) { return nameOf(this.world, i, opts); };
Sim.prototype._idx = function (key, what) {
  const j = this.world.keyToIndex.get(key);
  if (j == null) throw new Error(`ZSim.${what}: unknown country key ${key}`);
  if (!this.world.inhabited[j]) throw new Error(`ZSim.${what}: ${key} is uninhabited`);
  return j;
};

// ---------------------------------------------------------------- announcements (realism package 3, SPEC §11.3.4)
// Detection is when a government learns of its outbreak; announcement is when the world does. announce() makes the
// country's outbreak public: announceDay, the `detected` dispatch (its text by cause), the global alert if none is set
// (responses on) and the first-announcement priority. Causes: "local" and "prompt" (no delay), "flight" (zombies got off
// a plane into an undetected country), "imported" (a bitten traveller confirmed after entry; info.edge), "delay" (the
// planned day), "leak" (the daily leak draw, or info.flight with info.edge/from/zombies/contained), and the forced
// "lockdown", "collapse" and "fallen".
Sim.prototype._announce = function (i, cause, info) {
  const st = this.state, w = this.world, day = this.day;
  info = info || {};
  st.announceDay[i] = day;
  this._annAt[i] = -1;
  st.flags[i] &= ~DENYING;
  // lagDays: days since the latest (re)arrival, as before the package
  const back = this._arrDay[i] >= 0 && this._arrDay[i] > st.firstDay[i];
  const lagD = day - (this._arrDay[i] >= 0 ? this._arrDay[i] : st.firstDay[i]);
  const denied = st.detectDay[i] >= 0 ? day - st.detectDay[i] : 0;
  const base = this._anyDetected ? 30 : 60;
  const prompt = `${this._name(i, CAP)} confirms its first cases, ${plural(lagD, "day")} after ${back ? "the infection returned" : "arrival"}`;
  const airCity = (e, src) => {
    const fa = e >= 0 ? w.airFromApt[e] : -1, a = fa >= 0 ? w.airports[fa] : null;
    return (a ? (a.city || a.name) : this._name(src)) + (a && a.iata ? ` (${a.iata})` : "");
  };
  let text = prompt, pri = base;
  const data = {lagDays: lagD};
  if (cause === "flight") data.flight = true;
  else if (cause === "imported") {
    const e = info.edge == null ? -1 : info.edge, src = info.from == null ? -1 : info.from;
    text = `${this._name(i, CAP)} confirms an imported case, a traveller from ${airCity(e, src)}`;
    data.imported = true;
    data.from = src >= 0 ? w.countries[src].key : null;
    data.fromAirport = e >= 0 ? w.airFromApt[e] : -1;
  } else if (cause === "leak") {
    if (pri < 40) pri = 40;
    data.denied = denied;
    data.leak = true;
    if (info.flight) {
      const e = info.edge, src = info.from;
      text = `Zombies walk off a flight from ${airCity(e, src)} in ${this._name(i)}; the government admits its outbreak`;
      data.flight = true;
      data.fromAirport = e >= 0 ? w.airFromApt[e] : -1;
      data.toAirport = e >= 0 ? w.airToApt[e] : -1;
      data.zombies = info.zombies;
      data.contained = info.contained;
    } else text = `Video of attacks in ${this._name(i)} spreads online; the government admits its outbreak`;
  } else if (cause === "delay" || cause === "lockdown" || cause === "collapse" || cause === "fallen") {
    if (denied >= 1) {
      text = `${this._name(i, CAP)} confirms its first cases after ${plural(denied, "day")} of denial`;
      data.denied = denied;
    }
    if (cause !== "delay") data.forced = cause;
  }
  this._emit("detected", i, text, pri, data);
  if (this.params.responses && this.globalAlertDay < 0) this.globalAlertDay = day + K.GLOBAL_ALERT_DELAY;
  this._anyDetected = true;
};
// A country has just detected its outbreak (status DETECTED, detectDay set). With the denial hook on, a local detection
// plans its announcement after d ~ Poisson(ANN_MEAN·(1 − govIndex)) days, drawn on the country's observation stream
// (a Poisson(0) draw consumes nothing); meanwhile the country is Denying. Imported cases and zombie flights are
// announced at once, as is everything with the hook off.
Sim.prototype._startAnnouncement = function (i, src, info) {
  if (this.state.announceDay[i] >= 0) return; // already public: nothing to plan, deny or announce again
  if (!this.params.denial || src === "imported" || src === "flight") { this._announce(i, src, info); return; }
  const d = poisson(this._orng, i, K.ANN_MEAN * (1 - this.world.gov[i]));
  if (d <= 0) { this._announce(i, "prompt", info); return; }
  this._annAt[i] = this.day + d;
  this.state.flags[i] |= DENYING;
  if (d >= K.COVERUP_DAYS)
    this._emit("coverup", i, `Officials in ${this._name(i)} deny reports of attacks`, this.world.pop0[i] >= 5e7 ? 40 : 20,
      {delay: d, detectDay: this.state.detectDay[i]});
};
// Denying now: the government knows (DETECTED), has not announced and has a planned day.
Sim.prototype._denying = function (i) {
  return this.state.status[i] === DETECTED && this.state.announceDay[i] < 0 && this._annAt[i] >= 0;
};

// The source country of air edge e (binary search over the CSR offsets).
Sim.prototype._airSource = function (e) {
  const af = this.world.airFrom;
  let lo = 0, hi = this.n - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (af[mid] <= e) lo = mid; else hi = mid - 1; }
  return lo;
};

Sim.prototype._startDoy = function () { return MONTH_START[this.params.startMonth - 1]; };
Sim.prototype._tempAt = function (i, day) { return this.world.tempAt(i, (this._startDoy() + day) % 365); };
Sim.prototype._readiness = function (i, day) {
  const g = this.globalAlertDay;
  if (!this.params.responses || g < 0 || !(day > g)) return 0;
  return 1 - Math.exp(-(day - g) * (0.2 + this.world.gov[i]) / K.PREP_DAYS);
};
function ramp(t0, day) { return (t0 >= 0 && day >= t0) ? 1 - Math.exp(-(day - t0) / 3) : 0; }

Sim.prototype.monthOf = function (day) {
  const doy = ((this._startDoy() + (day | 0)) % 365 + 365) % 365;
  for (let m = 0; m < 12; m++) if (doy < MONTH_START[m + 1]) return m;
  return 11;
};

Sim.prototype.seedOutbreak = function (key, count) {
  const i = this._idx(key, "seedOutbreak");
  if (this.outcome) return this; // a finished run is read-only
  const st = this.state;
  // Nobody left in the open to bite (a fallen or empty country): nothing to seed, and S never goes negative.
  if (!(st.S[i] >= 1)) return this;
  let k = count === undefined ? 5 : Math.round(+count);
  if (!Number.isFinite(k)) k = 5;
  k = Math.max(1, Math.min(1000, k, Math.floor(st.S[i])));
  st.S[i] -= k;
  st.E1[i] += k;
  if (st.status[i] === CLEAN) { st.status[i] = HIDDEN; this._arrDay[i] = this.day; }
  else if (st.status[i] === CLEARED) {
    // As the arrival sweep does: a government that detected an earlier outbreak knows at once, and one that never
    // admitted it plans an announcement again (realism package 3, SPEC §11.3.4).
    st.status[i] = st.detectDay[i] >= 0 ? DETECTED : HIDDEN;
    this._arrDay[i] = this.day;
    if (st.status[i] === DETECTED && st.announceDay[i] < 0 && this._annAt[i] < 0) this._startAnnouncement(i, "local");
  }
  if (st.firstDay[i] < 0) {
    st.firstDay[i] = this.day; st.via[i] = 1; st.source[i] = -1;
    st.viaFromAirport[i] = -1; st.viaToAirport[i] = -1;
  }
  if (this._patientZero === null) this._patientZero = key;
  this._regionHit[this.world.region[i]] = 1;
  this._emit("outbreak", i, `Patient zero: ${k} people bitten in ${this._name(i)}`, 90, {n: k});
  this._writeRow();
  return this;
};

Sim.prototype.step = function (days) {
  let d = days === undefined ? 1 : Math.floor(+days);
  if (!(d > 0)) return false;
  let ran = false;
  while (d-- > 0 && !this.outcome) { this._stepOne(); ran = true; }
  return ran;
};
Sim.prototype.runTo = function (day) {
  while (this.day < day && !this.outcome) this._stepOne();
  return this;
};

Sim.prototype._stepOne = function () {
  if (this.outcome) return false;
  const w = this.world, P = this.params, st = this.state, n = this.n, rs = this._rng;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X;
  const mode = st.mode, status = st.status, flags = st.flags;
  const inhab = w.inhabited, pop0 = w.pop0, gov = w.gov, health = w.health, mil = w.mil;
  const respOn = P.responses, L = P.travelPolicy;
  const Tt = this._T, coldA = this._cold, rA = this._r;
  // Government gone: COLLAPSED, or FALLEN while COLLAPSED (it never comes back after the fall).
  const gd = this._govDown;
  const govDown = (j) => status[j] === COLLAPSED || (status[j] === FALLEN && gd[j] === 1);

  // 1-2. day, temperature, readiness
  const day = ++this.day;
  const doy = (this._startDoy() + day) % 365;
  const cosS = Math.cos(2 * Math.PI * (doy - 15) / 365);
  const bl = monthBlend(doy, [0, 0, 0]), m0 = bl[0], m1 = bl[1], fm = bl[2];
  const tM = w.tMonthly, hasTM = w.hasTM;
  const gad0 = this.globalAlertDay;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const T = hasTM[i] ? tM[i * 12 + m0] * (1 - fm) + tM[i * 12 + m1] * fm : w.tempC[i] - w.amp[i] * w.latSign[i] * cosS;
    Tt[i] = T;
    coldA[i] = 1 - 0.85 * (1 - P.coldTol) / (1 + Math.exp(T / 3));
    rA[i] = (respOn && gad0 >= 0 && day > gad0) ? 1 - Math.exp(-(day - gad0) * (0.2 + gov[i]) / K.PREP_DAYS) : 0;
  }
  // 2b. behaviour (SPEC §10.3.1, §10.3.6), from the state at the end of the previous day: fear from awareness, with
  // compliance fatigue and trust, and the responders' learning factor. People's behaviour: it acts without responses.
  const beh = this.behaviour, Aw = beh.A, Fd = beh.D, Fl = beh.F, fatA = beh.fatigue, learnA = beh.learn, Kd = beh.K, cordA = beh.cordon;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const f = Aw[i] / (Aw[i] + K.FEAR_A50);
    Fd[i] += f;
    const fat = Math.exp(-Fd[i] / K.FAT_DAYS);
    fatA[i] = fat > K.FAT_FLOOR ? fat : K.FAT_FLOOR;
    Fl[i] = f * fatA[i] * (K.TRUST_BASE + (1 - K.TRUST_BASE) * gov[i]);
    learnA[i] = K.LEARN_START + (K.LEARN_MAX - K.LEARN_START) * -Math.expm1(-Kd[i] / (K.LEARN_SCALE * pop0[i]));
  }

  // 3. policy (SPEC §2.6)
  if (respOn && this.globalAlertDay >= 0 && day === this.globalAlertDay)
    this._emit("globalAlert", -1, "Global alert: health authorities warn of a spreading outbreak", 85, {});
  const airAt = this._airAt, borderAt = this._borderAt, lockAt = this._lockAt, lowDays = this._lowDays;
  const airPend = this._airPend, borderPend = this._borderPend;
  const detectDay = st.detectDay, annDay = st.announceDay, annAt = this._annAt, orng = this._orng;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    let s = status[i];
    if (respOn) {
      const g = gov[i];
      // 0. denial (realism package 3, SPEC §11.3.4): the planned announcement, or a leak ("video goes viral"). Before
      // detection, so a country detected today draws no leak today.
      if (P.denial && s === DETECTED && annDay[i] < 0 && annAt[i] >= 0) {
        if (day >= annAt[i]) this._announce(i, "delay");
        else if (rnd(orng, i) < 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + Z[i])))) this._announce(i, "leak");
      }
      // 1. detection; the announcement follows at once or after a delay (_startAnnouncement)
      if (s === HIDDEN) {
        const haz = K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * (1 - 0.8 * P.stealth) * P.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));
        const u = rnd(rs, i);
        if (u < 1 - Math.exp(-haz)) {
          s = status[i] = DETECTED;
          detectDay[i] = day;
          this._startAnnouncement(i, "local");
        }
      }
      const alertOn = this.globalAlertDay >= 0 && day >= this.globalAlertDay;
      // 3. airports: grounding flights is public, so the country's own trigger and its partners' are the announcements
      if (airAt[i] < 0) {
        let trig = L >= 1 && ((s === DETECTED && annDay[i] >= 0) || s === LOCKDOWN || s === COLLAPSED);
        if (!trig && L >= 2 && alertOn) {
          for (let k = 0; k < 5; k++) { const j = w.top5Air[i * 5 + k]; if (j >= 0 && annDay[j] >= 0) { trig = true; break; } }
        }
        if (!trig && L >= 3 && alertOn) trig = true;
        // A closure cancelled by a policy cut keeps its original date if its trigger still holds now.
        if (trig) airAt[i] = airPend[i] >= 0 ? Math.min(airPend[i], day + w.lag[i]) : day + w.lag[i];
      }
      airPend[i] = -1;
      // 4. borders: land and link neighbours' announcements (sea routes never trigger a closure)
      if (borderAt[i] < 0) {
        let trig = false;
        if (L >= 1) {
          for (let e = w.landFrom[i]; e < w.landFrom[i + 1]; e++) {
            const j = w.landTo[e], sj = status[j];
            if (annDay[j] >= 0 && sj >= DETECTED && sj <= FALLEN) { trig = true; break; }
          }
        }
        if (!trig && L >= 3 && alertOn) trig = true;
        if (trig) borderAt[i] = borderPend[i] >= 0 ? Math.min(borderPend[i], day + w.lag[i]) : day + w.lag[i];
      }
      borderPend[i] = -1;
      // 5. martial law
      const Pp = S[i] + E1[i] + E2[i] + Z[i];
      const zp = Pp > 0 ? Z[i] / Pp : 0;
      if (s === DETECTED && zp > K.LOCK_Z && lockAt[i] < 0) lockAt[i] = day + w.lockLag[i];
      if (s === DETECTED && lockAt[i] >= 0 && day >= lockAt[i]) {
        if (annDay[i] < 0) this._announce(i, "lockdown"); // martial law cannot be hidden
        s = status[i] = LOCKDOWN;
        if (st.lockDay[i] < 0) st.lockDay[i] = day; // keep the first declaration (chip date, curfew ramp)
        this._emit("lockdown", i, `Martial law declared in ${this._name(i)}`, 30, {});
        if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
      }
      // 6. collapse
      if ((s === DETECTED || s === LOCKDOWN) && zp > 0.03 + 0.12 * g + 0.05 * mil[i]) {
        if (annDay[i] < 0) this._announce(i, "collapse"); // nor can a collapse
        s = status[i] = COLLAPSED;
        st.collapseDay[i] = day;
        lowDays[i] = 0;
        this._emit("collapse", i, `Contact lost with the government of ${this._name(i)}`, pop0[i] >= 5e7 ? 70 : 55, {});
        const nSea = w.seaFrom ? w.seaFrom[i + 1] - w.seaFrom[i] : 0;
        if (P.sea && nSea > 0) this._emit("exodus", i, `Boats crowded with refugees put out from ${this._name(i)}`, 35, {routes: nSea});
      }
      // 7. rebuild
      if (s === COLLAPSED) {
        if (zp < K.REBUILD_Z) lowDays[i]++; else lowDays[i] = 0;
        if (lowDays[i] >= K.REBUILD_DAYS) {
          s = status[i] = LOCKDOWN;
          lowDays[i] = 0;
          if (st.lockDay[i] < 0) st.lockDay[i] = day;
          this._emit("rebuilt", i, `${this._name(i, CAP)} restores order`, 40, {});
          if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
        }
      }
    }
    // 8. effective flags
    const ovA = this._ovAir[i], ovB = this._ovBorder[i];
    const airRoute = airAt[i] >= 0 && day >= airAt[i];
    const borderRoute = borderAt[i] >= 0 && day >= borderAt[i];
    let f = 0;
    const down = govDown(i);
    if (ovA ? ovA === 1 : (down || airRoute)) f |= AIR_CLOSED;
    if (ovB ? ovB === 1 : borderRoute) f |= BORDER_CLOSED;
    if (ovA) f |= AIR_FORCED;
    if (ovB) f |= BORDER_FORCED;
    if (status[i] === DETECTED && annDay[i] < 0 && annAt[i] >= 0) f |= DENYING;
    flags[i] = f;
    if ((f & AIR_CLOSED) && st.airDay[i] < 0) st.airDay[i] = day;
    if ((f & BORDER_CLOSED) && st.borderDay[i] < 0) st.borderDay[i] = day;
    if (airRoute && !ovA && !(this._bits[i] & 1)) {
      this._bits[i] |= 1;
      if (!down && w.airFrom[i + 1] > w.airFrom[i])
        this._emit("airClosed", i, `${this._name(i, CAP)} grounds all flights`, pop0[i] >= 5e7 ? 40 : 25, {});
    }
    if (borderRoute && !ovB && !(this._bits[i] & 2)) {
      this._bits[i] |= 2;
      // An island with no land borders, links or sea routes has nothing to seal: the flag is set, the dispatch is not.
      if (w.landFrom[i + 1] > w.landFrom[i] || (P.sea && w.seaFrom && w.seaFrom[i + 1] > w.seaFrom[i]))
        this._emit("borderClosed", i, `${this._name(i, CAP)} seals its borders`, pop0[i] >= 5e7 ? 35 : 20, {});
    }
  }

  // 3b. internal cordons (SPEC §10.3.7): a government measure, once an outbreak is confirmed. Hot zones act only once
  // martial law has been ordered; Nationwide from the announcement (a denying government cannot cordon districts without
  // saying why, SPEC §11.3.4). None in collapsed, fallen, cleared, undetected or denying countries.
  const cordLvl = K.CORDON_LEVEL[P.cordons] || 0;
  for (let i = 0; i < n; i++) {
    const s = status[i];
    cordA[i] = respOn && cordLvl > 0 && inhab[i] && ((s === DETECTED && annDay[i] >= 0) || s === LOCKDOWN) && (P.cordons === 2 || s === LOCKDOWN || lockAt[i] >= 0)
      ? cordLvl * (0.4 + 0.6 * gov[i]) : 0;
  }

  // 4. local dynamics (SPEC §2.7, §10.2.3)
  const rho2 = 2 / P.incubDays;
  // Auto sub-steps follow the fastest per-day rate: incubation (rho2/2) or attack (2·beta0·C_MAX). Presets keep 4 (Sprinter 20).
  const nSub = P.substeps || Math.min(24, Math.max(4, Math.ceil(Math.max(rho2 / 2, 2 * P.beta0 * C_MAX))));
  const dt = 1 / nSub;
  const phi = P.lethality, zeta = P.reanim, h = K.H_PERM;
  const muBase = Math.LN2 / P.halfLife;
  let nb = 0, nd = 0;
  const R = st.R, hideCap = w.hideCap, hideEp = this._hideEp, relR = this._relR;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const M0 = E1[i] + E2[i] + Z[i] + C[i];
    const p0 = pop0[i], pFloor = K.DENS_FLOOR * p0;
    // 4.1 coming out of hiding (every inhabited country with hiders, before the early exit)
    if (R[i] > 0) {
      const Pq = S[i] + E1[i] + E2[i] + Z[i];
      if (Z[i] / (Pq > pFloor ? Pq : pFloor) < K.HIDE_SAFE) {
        const r0 = R[i], back = r0 < 1 ? r0 : r0 * -Math.expm1(-K.HIDE_OUT);
        if (back > 0 && hideEp[i] === 0 && r0 >= 0.01 * p0 && p0 >= 5e6) { hideEp[i] = 1; relR[i] = r0; }
        R[i] = r0 - back; S[i] += back;
      }
    }
    // 4.2 early exit; awareness decays (a = 0)
    if (M0 === 0) { mode[i] = 1; Aw[i] += (0 - Aw[i]) / (0 >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY); continue; }
    // 4.3 rates (fear and cordons in β, learning in α, the cordon cost in κ)
    const s = status[i], g = gov[i], Hx = health[i], r = rA[i], T = Tt[i];
    const coll = govDown(i), lock = s === LOCKDOWN, cord = cordA[i];
    const mu = muBase * Math.pow(2, (Math.max(T, K.ROT_FLOOR_C) - K.ROT_REF_C) / K.ROT_STEP_C);
    const resp = respOn ? Math.max(K.PREP_WEIGHT * r, ramp(detectDay[i], day)) : 0;
    const pi = 0.15 * g * resp + (lock ? 0.25 * g * ramp(st.lockDay[i], day) : 0);
    const phiF = K.FEAR_MAX * Fl[i] * (coll ? K.FEAR_COLLAPSE : 1);
    const Bc = (pi > phiF ? pi : phiF) + K.FEAR_OVERLAP * (pi < phiF ? pi : phiF);
    const beta = P.beta0 * w.c[i] * coldA[i] * (1 - Bc) * (1 - K.CORDON_BETA * cord);
    const m = lock ? 1 : 0.3 + 0.3 * r;
    const F = coll ? 0.5 + 0.5 * w.G[i] : 0.8 + 0.45 * w.G[i] + 0.5 * mil[i] * m * P.military;
    const alpha = K.ALPHA0 * F / P.toughness * learnA[i];
    const lockM = lock ? K.LOCK_RESP_MULT : 1;
    const kappa = (coll || !respOn) ? 0 : K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * lockM * (1 - 0.7 * P.stealth) * (1 - K.CORDON_KAPPA * cord);
    const sigma = (coll || !respOn) ? 0 : K.SIGMA_MAX * (0.3 + 0.7 * g) * resp * lockM;
    const Zcap = K.CAP_COEF * p0 * (0.2 + g) * (0.2 + Hx) * P.military;
    const omega = K.OMEGA0 * (coll ? 0.15 : 0.3 + 0.7 * g);
    const qi = w.q[i];
    const r1 = rho2 + kappa, pE = 1 - Math.exp(-r1 * dt), shE = rho2 / r1;
    const rc = zeta + omega, pC = 1 - Math.exp(-rc * dt), shCZ = rc > 0 ? zeta / rc : 0;

    if (mode[i] === 1 && M0 > K.DISC_EXIT) mode[i] = 0;
    let s_ = S[i], e1 = E1[i], e2 = E2[i], z = Z[i], cc = C[i], x = X[i], rr = R[i];
    let att = 0, kill = 0; // the day's attacks on people (S leavers and breaches) and zombies destroyed by humans
    // 4.4 hiding and breaches, with zp = Z/Pd from the state after coming out
    {
      const Pq = s_ + e1 + e2 + z, zp = z / (Pq > pFloor ? Pq : pFloor);
      const dv = (zp - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO), drive = dv < 0 ? 0 : (dv > 1 ? 1 : dv);
      const capR = hideCap[i];
      if (drive > 0 && rr < capR && s_ > 0) {
        let into = (capR - rr) * -Math.expm1(-K.HIDE_RATE * drive);
        if (into > s_) into = s_;
        s_ -= into; rr += into;
      }
      const rb = beta * K.HIDE_EPS * zp;
      if (rr > 0 && rb > 0) {
        if (mode[i] === 1) {
          let kb = poisson(rs, i, rr * -Math.expm1(-rb));
          const fR = Math.floor(rr);
          if (kb > fR) kb = fR;
          const kbC = binom(rs, i, kb, phi);
          rr -= kb; e1 += kb - kbC; cc += kbC;
          nb += kb - kbC; nd += kbC; att += kb;
        } else {
          const fb = rr * -Math.expm1(-rb);
          rr -= fb; e1 += fb * (1 - phi); cc += fb * phi;
          nb += fb * (1 - phi); nd += fb * phi; att += fb;
        }
      }
    }
    // 4.5 sub-steps: bites and kills divide by Pd = max(P, DENS_FLOOR·pop0); hiders are outside P and do not fight
    if (mode[i] === 0) {
      for (let k = 0; k < nSub; k++) {
        const P0 = s_ + e1 + e2 + z;
        if (!(P0 > 0)) break;
        const Pm = P0 > pFloor ? P0 : pFloor;
        const sf = s_ / p0;
        const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
        const kz = alpha * (s_ + e1 + e2) / Pm;
        const cap = sigma / (1 + z / Zcap);
        const rz = kz + mu + cap;
        const fS = lamS > 0 ? s_ * (1 - Math.exp(-lamS * dt)) : 0;
        const fSC = fS * phi, fSE = fS - fSC;
        const f1 = e1 * pE, f1E = f1 * shE, f1X = f1 - f1E;
        const f2 = e2 * pE, f2Z = f2 * shE, f2X = f2 - f2Z;
        const fz = z * (1 - Math.exp(-rz * dt)), fzC = rz > 0 ? fz * (1 - h) * kz / rz : 0, fzX = fz - fzC;
        const fc = cc * pC, fcZ = fc * shCZ, fcX = fc - fcZ;
        if (rz > 0) kill += fz * kz / rz;
        att += fS;
        s_ -= fS;
        e1 = e1 - f1 + fSE;
        e2 = e2 - f2 + f1E;
        z = z - fz + f2Z + fcZ;
        cc = cc - fc + fSC + fzC;
        x = x + f1X + f2X + fzX + fcX;
        nb += fSE; nd += fSC + f1X + f2X + f2Z;
      }
    } else {
      for (let k = 0; k < nSub; k++) {
        const P0 = s_ + e1 + e2 + z;
        if (!(P0 > 0)) break;
        const Pm = P0 > pFloor ? P0 : pFloor;
        const sf = s_ / p0;
        const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
        const kz = alpha * (s_ + e1 + e2) / Pm;
        const cap = sigma / (1 + z / Zcap);
        const rz = kz + mu + cap;
        let kS = lamS > 0 ? poisson(rs, i, s_ * (1 - Math.exp(-lamS * dt))) : 0;
        const fl = Math.floor(s_);
        if (kS > fl) kS = fl;
        const kSC = binom(rs, i, kS, phi), kSE = kS - kSC;
        const l1 = binom(rs, i, e1, pE), l1E = binom(rs, i, l1, shE), l1X = l1 - l1E;
        const l2 = binom(rs, i, e2, pE), l2Z = binom(rs, i, l2, shE), l2X = l2 - l2Z;
        const lz = binom(rs, i, z, 1 - Math.exp(-rz * dt)), lzC = rz > 0 ? binom(rs, i, lz, (1 - h) * kz / rz) : 0, lzX = lz - lzC;
        const lc = binom(rs, i, cc, pC), lcZ = binom(rs, i, lc, shCZ), lcX = lc - lcZ;
        if (rz > 0) kill += lz * kz / rz;
        att += kS;
        s_ -= kS;
        e1 = e1 - l1 + kSE;
        e2 = e2 - l2 + l1E;
        z = z - lz + l2Z + lcZ;
        cc = cc - lc + kSC + lzC;
        x = x + l1X + l2X + lzX + lcX;
        nb += kSE; nd += kSC + l1X + l2X + l2Z;
      }
    }
    // 4.6 mode switch (the rounding residue goes to S, or to X; R is never rounded)
    if (mode[i] === 0 && e1 + e2 + z + cc < K.DISC_ENTER) {
      mode[i] = 1;
      let res = 0, v, fl;
      fl = Math.floor(e1); v = rnd(rs, i) < e1 - fl ? fl + 1 : fl; res += e1 - v; e1 = v;
      fl = Math.floor(e2); v = rnd(rs, i) < e2 - fl ? fl + 1 : fl; res += e2 - v; e2 = v;
      fl = Math.floor(z); v = rnd(rs, i) < z - fl ? fl + 1 : fl; res += z - v; z = v;
      fl = Math.floor(cc); v = rnd(rs, i) < cc - fl ? fl + 1 : fl; res += cc - v; cc = v;
      if (s_ + res >= 0) s_ += res; else x += res;
    }
    S[i] = s_; E1[i] = e1; E2[i] = e2; Z[i] = z; C[i] = cc; X[i] = x; R[i] = rr;
    // 4.7 awareness (rises over FEAR_RISE days, fades over FEAR_MEMORY) and the responders' experience
    const a = att / p0;
    Aw[i] += (a - Aw[i]) / (a >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY);
    Kd[i] += kill;
  }
  this._nb = nb; this._nd = nd;

  // 5. travel (SPEC §2.8)
  const seededRecs = [];
  const cap = K.FLIGHTS_PER_DAY_CAP, hp = this._hp, hFrom = this._hFrom, hTo = this._hTo, hEdge = this._hEdge, hMode = this._hMode;
  const hOrd = this._hOrd, hCount = this._hCount, hZ = this._hZ, hC = this._hC;
  let hSize = 0, ord = 0;
  const zfTot = this._zfTot, zfCont = this._zfCont, zfBest = this._zfBest, zfEdge = this._zfEdge, zfFrom = this._zfFrom;
  zfTot.fill(0); zfCont.fill(0); zfBest.fill(0); zfEdge.fill(-1); zfFrom.fill(-1);
  const MODES = ["air", "land", "link", "sea"];
  const makeRec = (i, j, md, e, cnt, zt, zc, seeded) => ({day, from: i, to: j, fromKey: w.countries[i].key, toKey: w.countries[j].key,
    fromAirport: md === 0 ? w.airFromApt[e] : -1, toAirport: md === 0 ? w.airToApt[e] : -1, mode: MODES[md], count: cnt, seeded,
    zombies: zt, contained: zc, km: md === 0 ? w.airKm[e] : 0, route: md === 3 ? w.seaRoute[e] : -1});
  // imported-case checks (SPEC §11.3.4): still-bitten air arrivals into each country today, and the edge with the most
  const impA = this._impA, impEdge = this._impEdge, impMax = this._impMax;
  impA.fill(0); impEdge.fill(-1); impMax.fill(0);
  if (P.travel) {
    const dE1 = this._dE1, dE2 = this._dE2, dZ = this._dZ, dX = this._dX;
    dE1.fill(0); dE2.fill(0); dZ.fill(0); dX.fill(0);
    const seedDay = this._seedDay, ar = this._arng;
    const screenLvl = L >= 2 ? K.SCREEN_AGGRESSIVE : K.SCREEN_MEASURED;
    const stealthF = 1 - P.stealth;
    const ovAir = this._ovAir;
    // Per-destination factors for the day: aF = airport opening (aOut/aIn), inF = aIn·(1 − screening), pcA = tarmac
    // containment of passengers who turned in flight (0 without responses or a government).
    const aF = this._aF, inF = this._inF, pcA = this._pcA, watch = this._watch;
    const annDay = st.announceDay, annAt = this._annAt;
    for (let j = 0; j < n; j++) {
      const sj = status[j];
      // zombie flights are news here (step 6): undetected countries, and denying ones (a leak by flight)
      watch[j] = sj === CLEAN || sj === HIDDEN || sj === CLEARED || (sj === DETECTED && annDay[j] < 0 && annAt[j] >= 0) ? 1 : 0;
      if (!inhab[j]) { aF[j] = 0; inF[j] = 0; pcA[j] = 0; continue; }
      const down = govDown(j);
      const a = ovAir[j] === 2 ? 1 : (down ? 0.02 : ((flags[j] & AIR_CLOSED) ? 1 - (0.7 + 0.29 * gov[j]) : 1));
      aF[j] = a;
      // fear at the destination: people avoid going where the dead are (SPEC §10.3.5)
      inF[j] = a * (1 - rA[j] * screenLvl * health[j] * stealthF) * (1 - K.FEAR_AIR * Fl[j]);
      if (respOn && !down) {
        const rsp = Math.max(K.PREP_WEIGHT * rA[j], ramp(detectDay[j], day));
        const pc = (K.TARMAC_BASE + K.TARMAC_HEALTH * health[j]) * (0.5 + 0.5 * Math.max(rA[j], rsp));
        pcA[j] = pc < 0 ? 0 : (pc > K.TARMAC_MAX ? K.TARMAC_MAX : pc);
      } else pcA[j] = 0;
    }
    // One move into j: seeding moves become flight records at once; the rest compete for the day's capped list
    // (the FLIGHTS_PER_DAY_CAP largest by count, earlier first on ties) through a min-heap of slot ids.
    const worse = (a, b) => hCount[a] < hCount[b] || (hCount[a] === hCount[b] && hOrd[a] > hOrd[b]);
    const siftDown = (k) => {
      for (;;) {
        const l = 2 * k + 1, r = l + 1;
        let m = k;
        if (l < hSize && worse(hp[l], hp[m])) m = l;
        if (r < hSize && worse(hp[r], hp[m])) m = r;
        if (m === k) return;
        const t = hp[k]; hp[k] = hp[m]; hp[m] = t; k = m;
      }
    };
    const record = (i, j, md, e, cnt, zt, zc) => {
      const o = ord++;
      const sj = status[j];
      if ((sj === CLEAN || sj === CLEARED) && seedDay[j] !== day && cnt - zc > 0) { // a fully contained flight infects no one
        seedDay[j] = day;
        seededRecs.push(makeRec(i, j, md, e, cnt, zt, zc, true));
        return;
      }
      let slot;
      if (hSize < cap) {
        slot = hSize;
        hp[hSize] = slot;
        let k = hSize++;
        hFrom[slot] = i; hTo[slot] = j; hMode[slot] = md; hEdge[slot] = e; hCount[slot] = cnt; hZ[slot] = zt; hC[slot] = zc; hOrd[slot] = o;
        while (k > 0) { const pk = (k - 1) >> 1; if (!worse(hp[k], hp[pk])) break; const t = hp[k]; hp[k] = hp[pk]; hp[pk] = t; k = pk; }
        return;
      }
      slot = hp[0];
      if (!(cnt > hCount[slot])) return; // ties keep the earlier record
      hFrom[slot] = i; hTo[slot] = j; hMode[slot] = md; hEdge[slot] = e; hCount[slot] = cnt; hZ[slot] = zt; hC[slot] = zc; hOrd[slot] = o;
      siftDown(0);
    };
    const notice = (i, j, e, zt, zc) => {
      zfTot[j] += zt; zfCont[j] += zc;
      if (zt > zfBest[j]) { zfBest[j] = zt; zfEdge[j] = e; zfFrom[j] = i; }
    };
    const tp = this._tp, p1A = tp.p1, p2A = tp.p2, q12A = tp.q12;
    const rateBuf = this._rateBuf, edgeBuf = this._edgeBuf, cntBuf = this._cntBuf;
    const airFrom = w.airFrom, airTo = w.airTo, perDayA = w.airPerDay;
    const landFrom = w.landFrom, landTo = w.landTo, landIsLink = w.landIsLink, landShareE = w.landShareE, landShareZ = w.landShareZ;
    const flowE = this.landFlowE;
    const seaOn = P.sea && !!w.seaFrom, seaFrom = w.seaFrom, seaTo = w.seaTo, seaShA = w.seaShareE, seaExA = w.seaExShareE;
    const seaFlowE = this.seaFlowE;
    let turned = 0;
    for (let i = 0; i < n; i++) {
      if (!inhab[i]) continue;
      const e1 = E1[i], e2 = E2[i], z = Z[i], Ei = e1 + e2;
      if (!(Ei > 0) && !(z > 0)) continue;
      let t1 = 0, t2 = 0, tz = 0;
      const di = mode[i] === 1;
      // Air. Moves between two continuous countries are expected values. Every edge with a discrete end is drawn
      // as integers: one Poisson draw for the source's total (the sum of the per-edge Poissons), split over those
      // edges in proportion to their rates (exactly the per-edge Poisson law), so a negligible edge costs nothing.
      if (Ei > 0 && airFrom[i + 1] > airFrom[i]) {
        // frightened people cancel trips; cordons hold the bitten in (SPEC §10.3.5, §10.3.7)
        const cI = aF[i] * (1 - K.FEAR_AIR * Fl[i]) * (1 - cordA[i]) / pop0[i], c1 = cI * e1, c2 = cI * e2;
        let nd = 0, Rd = 0, sc = 0;
        for (let e = airFrom[i]; e < airFrom[i + 1]; e++) {
          const j = airTo[e];
          const pdi = perDayA[e] * inF[j];
          if (!(pdi > 0)) continue;
          if (di || mode[j] === 1) { const rate = cI * pdi; rateBuf[nd] = rate; edgeBuf[nd++] = e; Rd += rate; continue; }
          // both ends continuous (so j is neither Untouched nor Cleared: no seeding)
          const m1 = c1 * pdi, m2 = c2 * pdi;
          const z1 = m1 * p1A[e], z2 = m2 * p2A[e], prog = (m1 - z1) * q12A[e], zt = z1 + z2, zc = zt * pcA[j];
          sc += pdi;
          dE1[j] += m1 - z1 - prog; dE2[j] += m2 - z2 + prog; dZ[j] += zt - zc; dX[j] += zc;
          turned += zt;
          if (watch[j] === 1) {
            if (zt > 0) notice(i, j, e, zt, zc);
            const b = m1 + m2 - zt;
            if (b > 0) { impA[j] += b; if (b > impMax[j]) { impMax[j] = b; impEdge[j] = e; } }
          }
          const cnt = m1 + m2;
          if (cnt >= 1 && (hSize < cap || cnt > hCount[hp[0]])) record(i, j, 0, e, cnt, zt, zc);
        }
        if (sc > 0) { const m1 = c1 * sc, m2 = c2 * sc; t1 += m1; t2 += m2; dE1[i] -= m1; dE2[i] -= m2; }
        if (Rd > 0) {
          let a2 = Math.max(0, Math.floor(e2 - t2));
          const a1 = Math.max(0, Math.floor(e1 - t1));
          let kT = poisson(ar, i, Rd * Ei);
          if (kT > a1 + a2) kT = a1 + a2;
          if (kT > 0) {
            for (let k = 0; k < nd; k++) cntBuf[k] = 0;
            if (kT <= 12) {
              for (let m = 0; m < kT; m++) {
                const u = rnd(ar, i) * Rd;
                let acc = 0, k = 0;
                for (; k < nd - 1; k++) { acc += rateBuf[k]; if (u < acc) break; }
                cntBuf[k]++;
              }
            } else {
              let left = kT, rem = Rd;
              for (let k = 0; k < nd && left > 0; k++) {
                const r = rateBuf[k];
                const c = (k === nd - 1 || !(r < rem)) ? left : binom(ar, i, left, r / rem);
                cntBuf[k] = c; left -= c; rem -= r;
              }
            }
            for (let k = 0; k < nd; k++) {
              const c = cntBuf[k];
              if (!c) continue;
              const e = edgeBuf[k], j = airTo[e];
              const k2 = c < a2 ? c : a2, k1 = c - k2; // bitten travellers come from E2 first
              a2 -= k2;
              t1 += k1; t2 += k2;
              const z2 = k2 > 0 ? binom(ar, i, k2, p2A[e]) : 0;
              const z1 = k1 > 0 ? binom(ar, i, k1, p1A[e]) : 0;
              const prog = k1 - z1 > 0 ? binom(ar, i, k1 - z1, q12A[e]) : 0;
              const zt = z1 + z2, zc = zt > 0 ? binom(ar, i, zt, pcA[j]) : 0;
              dE1[i] -= k1; dE2[i] -= k2;
              dE1[j] += k1 - z1 - prog; dE2[j] += k2 - z2 + prog; dZ[j] += zt - zc; dX[j] += zc;
              turned += zt;
              if (watch[j] === 1) {
                if (zt > 0) notice(i, j, e, zt, zc);
                const b = c - zt;
                if (b > 0) { impA[j] += b; if (b > impMax[j]) { impMax[j] = b; impEdge[j] = e; } }
              }
              record(i, j, 0, e, c, zt, zc);
            }
          }
        }
      }
      // Land and links: per edge, drawn on the destination's stream when either end is discrete. Bitten people follow
      // crossing volumes and openness classes (landShareE), zombies border length and terrain (landShareZ); cordons
      // hold both back at the source, fear at the destination turns bitten people away (SPEC §10.4.5).
      if (landFrom[i + 1] > landFrom[i]) {
        const baseE = K.LAND_E * (govDown(i) ? K.REFUGEE_MULT : 1) * (1 - cordA[i]);
        const baseZ = K.LAND_Z * P.mobility * coldA[i] * (1 - K.CORDON_ZOMBIE * cordA[i]);
        for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
          const j = landTo[e], link = landIsLink[e] === 1;
          const bc = (flags[j] & BORDER_CLOSED) !== 0;
          const rE = baseE * landShareE[e] * (bc ? 1 - (0.6 + 0.35 * gov[j]) : 1) * (1 - K.FEAR_LAND * Fl[j]);
          const rZ = baseZ * landShareZ[e] * (link ? K.LINK_Z_MULT : 1) * (bc ? (status[j] === LOCKDOWN ? 1 - 0.6 * mil[j] : 1 - 0.25 * mil[j]) : 1);
          const md = link ? 2 : 1;
          if (di || mode[j] === 1) {
            let kE = Ei > 0 ? poisson(rs, j, rE * Ei) : 0;
            let kZ = z > 0 ? poisson(rs, j, rZ * z) : 0;
            let k1 = 0, k2 = 0;
            if (kE > 0) {
              const a2 = Math.max(0, Math.floor(e2 - t2)), a1 = Math.max(0, Math.floor(e1 - t1));
              if (kE > a1 + a2) kE = a1 + a2;
              k2 = kE < a2 ? kE : a2; k1 = kE - k2;
            }
            if (kZ > 0) { const az = Math.max(0, Math.floor(z - tz)); if (kZ > az) kZ = az; }
            if (kE + kZ <= 0) continue;
            flowE[e] += k1 + k2;
            t1 += k1; t2 += k2; tz += kZ;
            dE1[i] -= k1; dE2[i] -= k2; dZ[i] -= kZ; dE1[j] += k1; dE2[j] += k2; dZ[j] += kZ;
            record(i, j, md, e, kE + kZ, kZ, 0);
          } else {
            const m1 = rE * e1, m2 = rE * e2, mz = rZ * z;
            flowE[e] += m1 + m2;
            t1 += m1; t2 += m2; tz += mz;
            dE1[i] -= m1; dE2[i] -= m2; dZ[i] -= mz; dE1[j] += m1; dE2[j] += m2; dZ[j] += mz;
            if (m1 + m2 + mz >= 1) record(i, j, md, e, m1 + m2 + mz, mz, 0);
          }
        }
      }
      // Sea routes (realism package 3, SPEC §11.4.3): bitten people only (zombies and hiders never sail), E2 first, from
      // what the earlier edges left; drawn on the destination's stream when either end is discrete. The source's
      // cordons, a sealed border and fear at the destination act as on land; from a state whose government is down every
      // route carries the exodus share. An edge with share 0 (an undocumented direction) draws nothing.
      if (seaOn && Ei > 0 && seaFrom[i + 1] > seaFrom[i]) {
        const down = govDown(i);
        const baseS = K.LAND_E * (1 - cordA[i]);
        for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) {
          const share = down ? seaExA[e] : seaShA[e];
          if (!(share > 0)) continue;
          const j = seaTo[e];
          const bc = (flags[j] & BORDER_CLOSED) !== 0;
          const rS = baseS * share * (bc ? 1 - (0.6 + 0.35 * gov[j]) : 1) * (1 - K.FEAR_LAND * Fl[j]);
          if (di || mode[j] === 1) {
            let kE = poisson(rs, j, rS * Ei);
            if (kE <= 0) continue;
            const a2 = Math.max(0, Math.floor(e2 - t2)), a1 = Math.max(0, Math.floor(e1 - t1));
            if (kE > a1 + a2) kE = a1 + a2;
            if (kE <= 0) continue;
            const k2 = kE < a2 ? kE : a2, k1 = kE - k2;
            seaFlowE[e] += kE;
            t1 += k1; t2 += k2;
            dE1[i] -= k1; dE2[i] -= k2; dE1[j] += k1; dE2[j] += k2;
            record(i, j, 3, e, kE, 0, 0);
          } else {
            const m1 = rS * e1, m2 = rS * e2;
            seaFlowE[e] += m1 + m2;
            t1 += m1; t2 += m2;
            dE1[i] -= m1; dE2[i] -= m2; dE1[j] += m1; dE2[j] += m2;
            if (m1 + m2 >= 1) record(i, j, 3, e, m1 + m2, 0, 0);
          }
        }
      }
    }
    for (let i = 0; i < n; i++) {
      if (dE1[i] !== 0) E1[i] += dE1[i];
      if (dE2[i] !== 0) E2[i] += dE2[i];
      if (dZ[i] !== 0) Z[i] += dZ[i];
      if (dX[i] !== 0) X[i] += dX[i];
    }
    this._nd += turned; // passengers who turned in flight: bitten -> zombie (or removed on the tarmac)
  }

  // 6. status sweep: arrivals, zombie flights, cleared, fallen
  const regionHit = this._regionHit, preStatus = this._preStatus;
  preStatus.set(status); // zombie-flight notices go by the status before today's arrivals
  for (const f of seededRecs) {
    const j = f.to, i = f.from, sj = status[j];
    if (sj === CLEAN) {
      status[j] = HIDDEN;
      st.firstDay[j] = day; st.source[j] = i; this._arrDay[j] = day;
      const via = f.mode === "air" ? 2 : (f.mode === "land" ? 3 : (f.mode === "sea" ? 5 : 4));
      st.via[j] = via;
      st.viaFromAirport[j] = f.mode === "air" ? f.fromAirport : -1;
      st.viaToAirport[j] = f.mode === "air" ? f.toAirport : -1;
      const rid = w.region[j];
      let pri;
      if (!regionHit[rid]) { regionHit[rid] = 1; pri = 80; } else pri = pop0[j] >= 5e7 ? 50 : 20;
      let text;
      if (f.mode === "air") {
        const a = f.fromAirport >= 0 ? w.airports[f.fromAirport] : null;
        const city = a ? (a.city || a.name) : this._name(i);
        text = `Infection lands in ${this._name(j)} on a flight from ${city}${a && a.iata ? ` (${a.iata})` : ""}`;
      } else if (f.mode === "land") text = `${this._name(j, CAP)} reports cases across the ${this._name(i, BARE)} border`;
      else if (f.mode === "sea") text = w._seaRouteKind[f.route] === 1 ? `Boats from ${this._name(i)} bring the infection to ${this._name(j)}`
        : `Infection reaches ${this._name(j)} on a ferry from ${this._name(i)}`;
      else text = `Infection crosses into ${this._name(j)} from ${this._name(i)} by fixed link`;
      const ad = {from: w.countries[i].key, via: f.mode, fromAirport: f.fromAirport, toAirport: f.toAirport, n: f.count};
      if (f.mode === "sea") ad.route = f.route;
      this._emit("arrival", j, text, pri, ad);
    } else if (sj === CLEARED) {
      status[j] = detectDay[j] >= 0 ? DETECTED : HIDDEN;
      this._arrDay[j] = day;
      const quick = this._clearDay[j] >= 0 && day - this._clearDay[j] <= 30;
      this._emit("reinfected", j, `Infection returns to ${this._name(j)}`, quick ? 15 : 30, {});
      // A government that never admitted its earlier outbreak may cover this one up too (SPEC §11.3.4)
      if (status[j] === DETECTED && st.announceDay[j] < 0 && this._annAt[j] < 0) this._startAnnouncement(j, "local");
    }
  }
  // Zombie flights (realism package 1): passengers who turned in flight are seen on landing. A country that had not
  // detected the outbreak (Untouched, Undetected or Cleared before today's arrivals) reports the day's zombie flights
  // in one zombieFlight event (at least one whole zombie aboard; "contained" when fewer than half a zombie got past
  // the airport crews). The first notice anywhere raises the global alert, and uncontained zombies make an undetected
  // country detect the outbreak that day. Each country reports once per kind until it is next declared Cleared: a
  // contained flight, then zombies getting through (only the second can follow the first).
  // Realism package 3 (SPEC §11.3.4): zombies walking off a plane into a country that is denying now (including a denial
  // that today's arrivals restarted) force its announcement, a leak by flight, instead of a zombieFlight notice.
  const zfDay = this._zfDay, zfKind = this._zfKind;
  for (let j = 0; j < n; j++) {
    const zt = zfTot[j];
    if (!(zt >= 1)) continue;
    if (respOn && P.denial && this._denying(j) && zt - zfCont[j] >= 0.5) {
      this._announce(j, "leak", {flight: true, edge: zfEdge[j], from: zfFrom[j], zombies: zt, contained: zfCont[j]});
      continue;
    }
    const sj = preStatus[j];
    if (sj !== CLEAN && sj !== HIDDEN && sj !== CLEARED) continue;
    const zc = zfCont[j], allC = zt - zc < 0.5, kind = allC ? 1 : 2;
    let alert = false;
    if (respOn && this.globalAlertDay < 0) { this.globalAlertDay = day + K.GLOBAL_ALERT_DELAY; alert = true; }
    if (kind > zfKind[j] || alert) {
      zfDay[j] = day; if (kind > zfKind[j]) zfKind[j] = kind;
      const i = zfFrom[j], e = zfEdge[j], fa = w.airFromApt[e], ta = w.airToApt[e];
      const a = fa >= 0 ? w.airports[fa] : null;
      const city = a ? (a.city || a.name) : this._name(i);
      this._emit("zombieFlight", j,
        `A flight from ${city}${a && a.iata ? ` (${a.iata})` : ""} lands in ${this._name(j)} with zombies aboard${allC ? "; airport crews contain them" : ""}`,
        alert ? 70 : (allC ? 30 : 50),
        {from: w.countries[i].key, fromAirport: fa, toAirport: ta, zombies: zt, contained: zc, alert});
    }
    if (respOn && !allC && status[j] === HIDDEN) {
      status[j] = DETECTED;
      detectDay[j] = day;
      this._startAnnouncement(j, "flight"); // announced at once: zombies walked off the plane
    }
  }
  // Imported-case checks (SPEC §11.3.4): bitten passengers who landed still bitten can be confirmed after entry. One draw
  // per candidate country (undetected after today's arrivals, untouched, undetected or cleared before them) on its
  // observation stream, over all of the day's arrivals: P = 1 − (1 − p)^A with p = IMPORT_P·health·(1 − stealth)·
  // surveillance (× IMPORT_PRE before the global alert). An imported case is announced at once.
  if (respOn && P.imports && K.IMPORT_P > 0) {
    const alertOn = this.globalAlertDay >= 0 && day >= this.globalAlertDay;
    const pBase = K.IMPORT_P * (1 - P.stealth) * P.surveillance * (alertOn ? 1 : K.IMPORT_PRE);
    const impA = this._impA, impEdge = this._impEdge, orng = this._orng;
    for (let j = 0; j < n; j++) {
      const A = impA[j];
      if (!(A > 0) || status[j] !== HIDDEN) continue;
      const sj = preStatus[j];
      if (sj !== CLEAN && sj !== HIDDEN && sj !== CLEARED) continue;
      const p = Math.min(1, pBase * health[j]);
      const Pj = 1 - Math.pow(1 - p, A);
      if (rnd(orng, j) < Pj) {
        status[j] = DETECTED;
        detectDay[j] = day;
        const e = impEdge[j];
        this._startAnnouncement(j, "imported", {edge: e, from: e >= 0 ? this._airSource(e) : -1});
      }
    }
  }
  // CLEARED needs CLEAR_DAYS consecutive sweeps with M === 0 (a stray import during the wait just resets the
  // count), except when the whole world is empty: the run ends 'contained' today, so clear everything now.
  let worldEmpty = true;
  for (let i = 0; i < n; i++) if (E1[i] + E2[i] + Z[i] + C[i] > 0) { worldEmpty = false; break; }
  const zeroDays = this._zeroDays;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const s = status[i];
    if (mode[i] === 1 && s >= HIDDEN && s <= COLLAPSED && E1[i] + E2[i] + Z[i] + C[i] === 0) {
      if (++zeroDays[i] >= K.CLEAR_DAYS || worldEmpty) {
        status[i] = CLEARED;
        zeroDays[i] = 0; this._clearDay[i] = day;
        lockAt[i] = -1; lowDays[i] = 0; // a returning infection must earn martial law again (Z/P > LOCK_Z)
        this._zfKind[i] = 0;            // a cleared country reports zombie flights afresh
        if (this._annAt[i] >= 0) {
          // cleared while denying: the outbreak is never announced (SPEC §11.3.4)
          this._annAt[i] = -1;
          st.flags[i] &= ~DENYING;
          this._emit("cleared", i, `${this._name(i, CAP)} ends an outbreak it never admitted`, 35, {denied: true});
          this._fearSent[i] = 0;
        } else if (detectDay[i] >= 0) {
          this._emit("cleared", i, `${this._name(i, CAP)} declares itself zombie-free`, 35, {});
          this._fearSent[i] = 0;        // fear may be reported again if the dead return
        } else this._emit("fizzled", i, `An unnoticed outbreak in ${this._name(i)} burns out`, 15, {});
      }
    } else zeroDays[i] = 0;
    // FALLEN (SPEC §10.2.4): fewer than FALL_FRAC of the people are left in the open (hiders don't count)
    if (status[i] !== FALLEN && S[i] + E1[i] + E2[i] < K.FALL_FRAC * pop0[i]) {
      if (this._denying(i)) this._announce(i, "fallen"); // a fall cannot be denied (SPEC §11.3.4)
      gd[i] = status[i] === COLLAPSED ? 1 : 0;
      status[i] = FALLEN;
      st.fallDay[i] = day;
      const hid = R[i];
      this._emit("fallen", i, `${this._name(i, CAP)}, home to ${fmtPop(pop0[i])}, falls`, pop0[i] >= 5e7 ? 75 : 55, {pop: pop0[i], hidden: hid});
      if (hid >= 0.005 * pop0[i] && pop0[i] >= 2e7)
        this._emit("hideout", i, `${fmtPop(hid)} survivors hold out in hiding in ${this._name(i)}`, pop0[i] >= 5e7 ? 45 : 30,
          {hidden: hid, share: hid / pop0[i]});
    }
  }
  // Survivors come out of hiding (SPEC §10.2.7): one dispatch per episode, flagged by the release in local dynamics.
  for (let i = 0; i < n; i++) {
    if (hideEp[i] !== 1) continue;
    hideEp[i] = 2;
    this._emit("reemerged", i, `Survivors come out of hiding in ${this._name(i)}`, 40, {hidden: relR[i]});
  }
  // Fear (SPEC §10.3.8): streets empty once fear passes one half, again only after a clearing.
  const fearSent = this._fearSent, learnSent = this._learnSent;
  for (let i = 0; i < n; i++) {
    if (!inhab[i] || fearSent[i] !== 0 || !(Fl[i] >= 0.5) || pop0[i] < 5e6) continue;
    fearSent[i] = 1;
    this._emit("fear", i, `Streets empty in ${this._name(i)} as fear of the dead spreads`, 15, {level: Fl[i]});
  }
  // Learning (SPEC §10.3.8): once per run, only in a country that still stands.
  for (let i = 0; i < n; i++) {
    if (!inhab[i] || learnSent[i] !== 0 || !(learnA[i] >= 1.15) || status[i] === FALLEN || status[i] === COLLAPSED) continue;
    learnSent[i] = 1;
    this._emit("learned", i, `Fighters in ${this._name(i)} have learned how to put the dead down`, 20, {factor: learnA[i]});
  }
  // A hiding episode ends once almost nobody is left in hiding (no dispatch).
  for (let i = 0; i < n; i++) if (hideEp[i] === 2 && R[i] < 1e-4 * pop0[i]) hideEp[i] = 0;

  // flights list (capped): seeding records first, then the largest other moves, each by count (earlier first on ties)
  const byCount = (a, b) => (b.count - a.count);
  const fl = seededRecs.slice().sort(byCount).slice(0, cap); // stable sort: ties keep their order
  if (fl.length < cap && hSize > 0) {
    const slots = Array.from(hp.subarray(0, hSize)).sort((a, b) => (hCount[b] - hCount[a]) || (hOrd[a] - hOrd[b]));
    for (const sl of slots) {
      if (fl.length >= cap) break;
      fl.push(makeRec(hFrom[sl], hTo[sl], hMode[sl], hEdge[sl], hCount[sl], hZ[sl], hC[sl], false));
    }
  }
  this.flights = fl;
  this._ring[day % 7] = {day, list: fl};

  // 7. bookkeeping
  const sums = this._writeRow();
  const zom = sums.zombies;
  while (this._milestones < MILESTONES.length && zom >= MILESTONES[this._milestones][0]) {
    const [thr, label] = MILESTONES[this._milestones++];
    this._emit("milestone", -1, `World zombie count passes ${label}`, 60, {threshold: thr});
  }
  if (!this._hidingSent && sums.hidden >= 1e8) {
    this._hidingSent = 1;
    this._emit("hiding", -1, "100 million people are hiding from the dead", 60, {threshold: 1e8});
  }
  if (!this._crossover && zom + sums.dead > sums.humans) {
    this._crossover = true;
    this._emit("crossover", -1, "The dead now outnumber the living", 100, {});
  }
  if (zom > this._zPeak) { this._zPeak = zom; this._zPeakDay = day; }
  let type = null;
  if (sums.mass === 0) type = "contained";
  // The world-falls rule counts the countries that are not point countries (SPEC §11.5.8): 88 of the 175 mapped ones.
  else if (sums.humans < K.WORLD_FELL_HUMANS * w.W0 || sums.fallenRule >= K.WORLD_FELL_COUNTRIES * w.ruleCount) type = "fell";
  else if (day >= P.maxDays) type = "survived";
  if (!P.runOn) {
    if (type) this._finish(type, sums);
  } else {
    // Hidden test hook (SPEC §10.2.5): record the outcome, keep running, finish on maxDays with the recorded type.
    if (type && !this.endedAt) this.endedAt = {type, day};
    if (day >= P.maxDays) this._finish(this.endedAt ? this.endedAt.type : "survived", sums);
  }
  return true;
};

// Writes history row `this.day` from the live state; returns world sums.
Sim.prototype._writeRow = function () {
  const st = this.state, n = this.n, d = this.day, w = this.world;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X, R = st.R, status = st.status;
  let hum = 0, bit = 0, zom = 0, dead = 0, mass = 0, reached = 0, infected = 0, detected = 0, collapsed = 0, fallen = 0, cleared = 0;
  let hid = 0, open = 0, announced = 0, denying = 0, fallenRule = 0, reachedRule = 0;
  const H = this.hist, off = d * n, pt = w.point, ann = st.announceDay, flags = st.flags;
  for (let i = 0; i < n; i++) {
    const e = E1[i] + E2[i], M = e + Z[i] + C[i];
    hum += S[i] + e + R[i]; bit += e; zom += Z[i]; dead += C[i] + X[i]; mass += M;
    hid += R[i]; open += S[i] + e;
    const rule = !pt || pt[i] === 0;
    if (st.firstDay[i] >= 0) { reached++; if (rule) reachedRule++; }
    if (M > 0) infected++;
    if (st.detectDay[i] >= 0) detected++;
    if (ann[i] >= 0) announced++;
    if (flags[i] & DENYING) denying++;
    const s = status[i];
    if (s === COLLAPSED) collapsed++; else if (s === FALLEN) { fallen++; if (rule) fallenRule++; } else if (s === CLEARED) cleared++;
    if (H) {
      H.S[off + i] = S[i]; H.E[off + i] = e; H.Z[off + i] = Z[i]; H.D[off + i] = C[i] + X[i];
      H.status[off + i] = s; H.flags[off + i] = st.flags[i]; H.R[off + i] = R[i];
    }
  }
  const h = this.history;
  h.humans[d] = hum; h.bitten[d] = bit; h.zombies[d] = zom; h.dead[d] = dead;
  h.newBites[d] = d > 0 ? this._nb : 0; h.newDeaths[d] = d > 0 ? this._nd : 0;
  h.reached[d] = reached; h.infected[d] = infected; h.detected[d] = detected;
  h.collapsed[d] = collapsed; h.fallen[d] = fallen; h.cleared[d] = cleared;
  h.hidden[d] = hid;
  h.announced[d] = announced; h.denying[d] = denying; h.fallenRule[d] = fallenRule;
  return {humans: hum, bitten: bit, zombies: zom, dead, mass, reached, fallen, cleared, hidden: hid, humansOpen: open,
    fallenRule, reachedRule};
};

Sim.prototype._finish = function (type, sums) {
  const w = this.world, st = this.state, n = this.n, day = this.day;
  let fastest = null, holdout = null, last = null, untouched = 0;
  const pz = this._patientZero === null ? -1 : w.keyToIndex.get(this._patientZero);
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i]) continue;
    const fd = st.firstDay[i];
    if (fd < 0) { untouched++; continue; }
    if (st.status[i] === FALLEN && st.fallDay[i] >= 0) {
      // fastest fall: countries of 1M+ people, like the holdout (SPEC §11.5.8)
      const dd = st.fallDay[i] - fd;
      if (w.pop0[i] >= 1e6 && (!fastest || dd < fastest.days)) fastest = {key: w.countries[i].key, days: dd};
    } else if (i !== pz && w.pop0[i] >= 1e6 && (!holdout || fd < holdout.firstDay)) { // patient zero is never the holdout
      holdout = {key: w.countries[i].key, firstDay: fd};
    }
  }
  // last reached: the latest arrival (event order breaks ties); patient zero if nothing else
  for (let k = this.events.length - 1; k >= 0; k--) {
    const e = this.events[k];
    if (e.type === "arrival") { last = {key: e.key, day: e.day}; break; }
  }
  if (!last && this._patientZero !== null) last = {key: this._patientZero, day: st.firstDay[w.keyToIndex.get(this._patientZero)]};
  const chain = [];
  if (last) {
    let i = w.keyToIndex.get(last.key), guard = 0;
    while (i >= 0 && guard++ < n) {
      chain.push({key: w.countries[i].key, day: st.firstDay[i], via: VIA[st.via[i]],
        fromAirport: st.viaFromAirport[i], toAirport: st.viaToAirport[i]});
      i = st.source[i];
    }
    chain.reverse();
  }
  const summary = {
    patientZero: this._patientZero, humansStart: w.W0, humansLeft: sums.humans, humansLeftFrac: sums.humans / w.W0,
    dead: sums.dead, zombiesNow: sums.zombies, zombiesPeak: this._zPeak, zombiesPeakDay: this._zPeakDay,
    countriesReached: sums.reached, countriesFallen: sums.fallen, countriesCleared: sums.cleared,
    countriesUntouched: untouched, inhabited: w.inhabitedCount,
    // realism package 3: the counts over the world-falls rule set (countries that are not point countries)
    countriesFallenRule: sums.fallenRule, countriesReachedRule: sums.reachedRule, ruleCount: w.ruleCount,
    fastestFall: fastest, holdout, lastReached: last, chain,
    hidden: sums.hidden, humansOpen: sums.humansOpen  // realism package 2: world ΣR and Σ(S+E1+E2); humansLeft includes R
  };
  this.outcome = {type, day, summary};
  if (this.params.runOn && this.endedAt) this.outcome.endedAt = {type: this.endedAt.type, day: this.endedAt.day};
  // Same words as the app's end-card title, so the headline, the dispatch and the end card agree.
  const text = type === "fell" ? `The world fell. Day ${day}.`
    : type === "survived" ? `The long night. Day ${day}.`
    : (summary.humansLeftFrac > 0.99 ? `Contained. Day ${day}.` : `The dead are gone. Day ${day}.`);
  this._emit("outcome", -1, text, 100, {type});
};

Sim.prototype.dayView = function (day) {
  const H = this.hist;
  if (!H) return null;
  day = Math.max(0, Math.min(this.day, day | 0));
  const a = day * this.n, b = a + this.n;
  return {S: H.S.subarray(a, b), E: H.E.subarray(a, b), Z: H.Z.subarray(a, b), D: H.D.subarray(a, b),
    status: H.status.subarray(a, b), flags: H.flags.subarray(a, b), R: H.R.subarray(a, b)};
};

Sim.prototype.countryHistory = function (key) {
  const i = this.world.keyToIndex.get(key);
  if (i == null) throw new Error(`ZSim.countryHistory: unknown country key ${key}`);
  const H = this.hist, len = this.day + 1, n = this.n;
  const out = {S: new Float32Array(len), E: new Float32Array(len), Z: new Float32Array(len), D: new Float32Array(len),
    status: new Uint8Array(len), flags: new Uint8Array(len), R: new Float32Array(len)};
  if (!H) return out;
  for (let d = 0; d < len; d++) {
    const o = d * n + i;
    out.S[d] = H.S[o]; out.E[d] = H.E[o]; out.Z[d] = H.Z[o]; out.D[d] = H.D[o];
    out.status[d] = H.status[o]; out.flags[d] = H.flags[o]; out.R[d] = H.R[o];
  }
  return out;
};

Sim.prototype.flightsSince = function (day) {
  const out = [];
  const slots = this._ring.filter((r) => r && r.day > day && r.day <= this.day).sort((a, b) => a.day - b.day);
  for (const r of slots) for (const f of r.list) out.push(f);
  return out;
};

Sim.prototype.setParams = function (partial) {
  partial = partial || {};
  const keys = Object.keys(partial);
  for (const k of keys) {
    const m = META_BY_KEY[k];
    if (!m || m.group !== "response") throw new Error(`ZSim.setParams: ${k} cannot be changed mid-run (response parameters only)`);
    if (!Number.isFinite(+partial[k])) throw new Error(`ZSim.setParams: ${k} must be a number`);
  }
  if (this.outcome) return this.params; // a finished run is read-only
  const next = clampParams(Object.assign({}, this.params, partial));
  const old = this.params;
  this.params = next;
  if (next.travelPolicy < old.travelPolicy) this._cancelPendingClosures();
  for (const k of keys) {
    const v = next[k];
    if (v === old[k]) continue;
    const m = META_BY_KEY[k];
    let label, text;
    if (k === "travelPolicy") {
      label = POLICY_LABELS[v];
      text = `World adopts ${label} travel policy`;
    } else if (k === "cordons") {
      label = CORDON_LABELS[v];
      text = v === 0 ? "Internal cordons lifted" : `Internal cordons: ${label}`;
    } else {
      label = fmtFactor(v, m.decimals);
      text = `${m.label} ${v > old[k] ? "raised" : "lowered"} to ${label}`;
    }
    this._emit("intervention", -1, text, 45, {param: k, value: v, label});
  }
  return this.params;
};

// Lowering travelPolicy cancels closures that are ordered but not yet in effect (date > today). Closures in effect
// persist (only an override reopens them), including the LOCKDOWN seal, whose date is the lockdown day. The next policy
// pass re-evaluates each cancelled closure under the new level and keeps its original date if the trigger still holds.
Sim.prototype._cancelPendingClosures = function () {
  const d = this.day, airAt = this._airAt, borderAt = this._borderAt;
  for (let i = 0; i < this.n; i++) {
    if (airAt[i] > d) { if (this._airPend[i] < 0 || airAt[i] < this._airPend[i]) this._airPend[i] = airAt[i]; airAt[i] = -1; }
    if (borderAt[i] > d) { if (this._borderPend[i] < 0 || borderAt[i] < this._borderPend[i]) this._borderPend[i] = borderAt[i]; borderAt[i] = -1; }
  }
};

Sim.prototype.setOverride = function (key, o) {
  const i = this._idx(key, "setOverride");
  o = o || {};
  const cur = this.overrides.get(key) || {air: "auto", border: "auto"};
  const next = {air: cur.air, border: cur.border};
  for (const f of ["air", "border"]) {
    if (o[f] === undefined) continue;
    if (!(o[f] in OV_CODE)) throw new Error(`ZSim.setOverride: ${f} must be 'auto', 'closed' or 'open'`);
    next[f] = o[f];
  }
  if (this.outcome) return {air: cur.air, border: cur.border}; // a finished run is read-only
  this._ovAir[i] = OV_CODE[next.air];
  this._ovBorder[i] = OV_CODE[next.border];
  if (next.air === "auto" && next.border === "auto") this.overrides.delete(key);
  else this.overrides.set(key, next);
  const parts = [];
  const words = {air: {closed: "flights grounded by order", open: "flights kept open by order", auto: "flights back under normal policy"},
    border: {closed: "borders sealed by order", open: "borders kept open by order", auto: "borders back under normal policy"}};
  if (o.air !== undefined) parts.push(words.air[next.air]);
  if (o.border !== undefined) parts.push(words.border[next.border]);
  if (parts.length) {
    this._emit("intervention", i, `${this._name(i, CAP)}: ${parts.join(", ")}`, 45,
      {key, air: o.air !== undefined ? next.air : undefined, border: o.border !== undefined ? next.border : undefined});
  }
  return next;
};

Sim.prototype.explain = function (key) {
  const w = this.world, P = this.params, st = this.state, day = this.day;
  const i = w.keyToIndex.get(key);
  if (i == null) throw new Error(`ZSim.explain: unknown country key ${key}`);
  const r0 = w.countries[i];
  const attrs = {healthIndex: +r0.healthIndex || 0, milIndex: +r0.milIndex || 0, govIndex: +r0.govIndex || 0,
    gunsPer100: +r0.gunsPer100 || 0, urbanPct: +r0.urbanPct || 0, density: (+r0.pop || 0) / Math.max(+r0.areaKm2 || 1, 1)};
  const s = st.status[i];
  if (!w.inhabited[i]) {
    return {key, day, status: s, T: 0, humansLeftFrac: 0, openFrac: 0,
      beta: {base: P.beta0, contact: 0, cold: 0, response: 1, fear: 1, behaviour: 1, source: "none", cordon: 1, panic: 1, total: 0},
      alpha: {base: K.ALPHA0, guns: 0, military: 0, collapsed: false, toughness: P.toughness, total: 0, learning: 1},
      isolation: 0, capture: 0, decay: 0, readiness: 0, resp: 0, Rt: 0, attrs,
      hiding: {hidden: 0, share: 0, cap: 0, drive: 0, inflow: 0, breach: 0, comingOut: false, density: 1},
      fear: {awareness: 0, level: 0, fatigue: 1, trust: 0, F: 0, travel: 1},
      cordon: 0,
      announce: {detectDay: -1, announceDay: -1, denying: false, plannedDay: -1, leak: 0}};
  }
  const g = w.gov[i], Hx = w.health[i], p0 = w.pop0[i];
  const T = this._tempAt(i, day);
  const cold = 1 - 0.85 * (1 - P.coldTol) / (1 + Math.exp(T / 3));
  const mu = Math.LN2 / P.halfLife * Math.pow(2, (Math.max(T, K.ROT_FLOOR_C) - K.ROT_REF_C) / K.ROT_STEP_C);
  const r = this._readiness(i, day);
  const respOn = P.responses;
  const coll = s === COLLAPSED || (s === FALLEN && this._govDown[i] === 1), lock = s === LOCKDOWN;
  const resp = respOn ? Math.max(K.PREP_WEIGHT * r, ramp(st.detectDay[i], day)) : 0;
  const pi = 0.15 * g * resp + (lock ? 0.25 * g * ramp(st.lockDay[i], day) : 0);
  // Behaviour (SPEC §10.3): the fear level, learning factor and cordon strength the latest step used (never
  // recomputed from A or K, so explain() right after step() returns the rates that step used).
  const bh = this.behaviour, Fi = bh.F[i], fat = bh.fatigue[i], learn = bh.learn[i], cord = bh.cordon[i];
  const trust = K.TRUST_BASE + (1 - K.TRUST_BASE) * g;
  const phiF = K.FEAR_MAX * Fi * (coll ? K.FEAR_COLLAPSE : 1);
  const Bc = Math.max(pi, phiF) + K.FEAR_OVERLAP * Math.min(pi, phiF);
  const cordF = 1 - K.CORDON_BETA * cord;
  const beta = P.beta0 * w.c[i] * cold * (1 - Bc) * cordF;
  const m = lock ? 1 : 0.3 + 0.3 * r;
  const guns = coll ? 0.5 + 0.5 * w.G[i] : 0.8 + 0.45 * w.G[i];
  const milF = coll ? 0 : 0.5 * w.mil[i] * m * P.military;
  const alpha = K.ALPHA0 * (guns + milF) / P.toughness * learn;
  const lockM = lock ? K.LOCK_RESP_MULT : 1;
  const kappa = (coll || !respOn) ? 0 : K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * lockM * (1 - 0.7 * P.stealth) * (1 - K.CORDON_KAPPA * cord);
  const sigma = (coll || !respOn) ? 0 : K.SIGMA_MAX * (0.3 + 0.7 * g) * resp * lockM;
  const Zcap = K.CAP_COEF * p0 * (0.2 + g) * (0.2 + Hx) * P.military;
  const omega = K.OMEGA0 * (coll ? 0.15 : 0.3 + 0.7 * g);
  const S = st.S[i], Ho = S + st.E1[i] + st.E2[i], Z = st.Z[i], Rh = st.R[i], Pp = Ho + Z;
  const denying = this._denying(i);
  const Pd = Math.max(Pp, K.DENS_FLOOR * p0);
  const capture = sigma / (1 + Z / Zcap);
  const rho2 = 2 / P.incubDays;
  let Rt = 0;
  if (Pp > 0) {
    const pTurn = Math.pow(rho2 / (rho2 + kappa), 2), pRean = P.reanim / (P.reanim + omega);
    const sf = Math.min(1, S / p0);
    const num = beta * (S / Pd) * Math.pow(sf, w.q[i]) * ((1 - P.lethality) * pTurn + P.lethality * pRean);
    const den = alpha * (Ho / Pd) * (1 - (1 - K.H_PERM) * pRean) + mu + capture;
    Rt = den > 0 ? num / den : 0;
  }
  // Hiding (SPEC §10.2.8), from the current state.
  const zp = Z / Pd;
  const drive = Math.min(1, Math.max(0, (zp - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO)));
  const B1 = 1 - Bc;
  return {key, day, status: s, T, humansLeftFrac: (Ho + Rh) / p0, openFrac: Ho / p0,
    beta: {base: P.beta0, contact: w.c[i], cold, response: 1 - pi, fear: 1 - phiF, behaviour: B1,
      source: Bc < 0.005 ? "none" : (pi >= phiF ? "orders" : "fear"), cordon: cordF, panic: 1, total: beta},
    alpha: {base: K.ALPHA0, guns, military: milF, collapsed: coll, toughness: P.toughness, total: alpha, learning: learn},
    isolation: kappa, capture, decay: mu, readiness: r, resp, Rt, attrs,
    hiding: {hidden: Rh, share: Rh / p0, cap: w.hideCap[i] / p0, drive, inflow: K.HIDE_RATE * drive, breach: beta * K.HIDE_EPS * zp,
      comingOut: zp < K.HIDE_SAFE && Rh > 0, density: Pp > 0 ? Pd / Pp : 1},
    fear: {awareness: bh.A[i], level: Fi / (fat * trust), fatigue: fat, trust, F: Fi, travel: 1 - K.FEAR_AIR * Fi},
    cordon: cord,
    // Announcement (realism package 3, SPEC §11.3.7): plannedDay is -1 when none is pending; leak is today's leak
    // probability while denying, else 0.
    announce: {detectDay: st.detectDay[i], announceDay: st.announceDay[i], denying,
      plannedDay: this._annAt[i], leak: denying ? 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + Z))) : 0}};
};

Sim.prototype.massError = function () {
  const st = this.state;
  let sum = 0;
  for (let i = 0; i < this.n; i++) sum += st.S[i] + st.E1[i] + st.E2[i] + st.Z[i] + st.C[i] + st.X[i] + st.R[i];
  return Math.abs(sum - this.world.W0) / this.world.W0;
};

Sim.prototype.clone = function () {
  const c = new Sim();
  for (const k of Object.keys(this)) {
    const v = this[k];
    if (ArrayBuffer.isView(v)) c[k] = v.slice();
    else c[k] = v;
  }
  const st = {};
  for (const k of Object.keys(this.state)) st[k] = this.state[k].slice();
  c.state = st;
  c.history = {};
  for (const k of HIST_KEYS) c.history[k] = this.history[k].slice();
  if (this.hist) {
    c.hist = {};
    for (const k of Object.keys(this.hist)) c.hist[k] = this.hist[k].slice();
  }
  c.events = this.events.map((e) => Object.assign({}, e, {data: Object.assign({}, e.data)}));
  c.flights = this.flights.map((f) => Object.assign({}, f));
  c._ring = this._ring.map((r) => (r ? {day: r.day, list: r.list.map((f) => Object.assign({}, f))} : r));
  c.overrides = new Map([...this.overrides].map(([k, v]) => [k, Object.assign({}, v)]));
  c.outcome = this.outcome ? JSON.parse(JSON.stringify(this.outcome)) : null;
  // realism package 2: behaviour holds typed arrays one level down (deep copy); endedAt is a plain object
  c.behaviour = {};
  for (const k of Object.keys(this.behaviour)) c.behaviour[k] = this.behaviour[k].slice();
  c.endedAt = this.endedAt ? {type: this.endedAt.type, day: this.endedAt.day} : null;
  c._allocScratch();
  return c;
};

// ---------------------------------------------------------------- batch (SPEC §3.4)
function runHeadless(world, params, seed, patientZeroKey, opts) {
  opts = opts || {};
  const p = Object.assign({}, params || {});
  if (opts.maxDays != null) p.maxDays = opts.maxDays;
  const sim = createSim(world, p, seed, {history: false});
  sim.seedOutbreak(patientZeroKey, opts.seedCount == null ? 5 : opts.seedCount);
  while (!sim.outcome) sim._stepOne();
  const o = sim.outcome;
  return {outcome: o.type, humansLeftFrac: o.summary.humansLeftFrac, zombiesPeak: o.summary.zombiesPeak,
    countriesReached: o.summary.countriesReached, countriesFallen: o.summary.countriesFallen, endDay: o.day,
    countriesReachedRule: o.summary.countriesReachedRule, countriesFallenRule: o.summary.countriesFallenRule};
}

// ---------------------------------------------------------------- scenario code (SPEC §3.6)
function encode(scn, world) {
  const w = world || lastWorld;
  if (!w) throw new Error("ZSim.encode: call ZSim.createWorld first");
  scn = scn || {};
  const iso = w.keyToIso.get(scn.patientZero);
  if (!iso) throw new Error(`ZSim.encode: unknown patient zero ${scn.patientZero}`);
  if (!w.inhabited[w.keyToIndex.get(scn.patientZero)]) throw new Error(`ZSim.encode: ${scn.patientZero} is uninhabited`);
  // Same normalisation as createSim, so the code reproduces the run that createSim would make.
  const p = clampParams(scn.params);
  const seed = scn.seed === undefined || scn.seed === null ? 1 : (+scn.seed) >>> 0;
  const digits = PARAM_META.map((m) => nearestStep(m, p[m.key]).toString(36)).join("").toUpperCase();
  return `Z2-${iso}-${seed.toString(36).toUpperCase()}-${digits}`;
}
// Z2 codes carry one digit per PARAM_META entry (14). Z1 codes (before realism package 2) carry 13: the same entries
// without `cordons`, which decodes as 0 (Off). A Z1 code replays on the new engine, so its run differs from before.
const Z1_META = PARAM_META.filter((m) => m.key !== "cordons");
function decode(code, world) {
  const w = world || lastWorld;
  if (!w || typeof code !== "string") return null;
  const mm = /^Z([12])-([A-Z]{3})-([0-9A-Z]{1,7})-([0-9A-Z]+)$/.exec(code.trim().toUpperCase());
  if (!mm) return null;
  const metas = mm[1] === "2" ? PARAM_META : Z1_META, digits = mm[4];
  if (digits.length !== metas.length) return null;
  const key = w.isoToKey.get(mm[2]);
  if (key == null || !w.inhabited[w.keyToIndex.get(key)]) return null;
  const seed = parseInt(mm[3], 36);
  if (!Number.isFinite(seed) || seed > 0xFFFFFFFF) return null;
  const params = {};
  let k = 0;
  for (const m of PARAM_META) {
    if (metas === Z1_META && m.key === "cordons") { params.cordons = 0; continue; }
    const d = parseInt(digits[k++], 36);
    if (!(d >= 0 && d < m.steps.length)) return null;
    params[m.key] = m.steps[d];
  }
  return {patientZero: key, seed: seed >>> 0, params};
}

const ZSim = {
  VERSION: "3", STATUS, STATUS_LABEL, FLAG, VIA, CONSTANTS, PARAM_META, DEFAULT_PARAMS, PRESETS, PRESET_ORDER, DEMO,
  createWorld, createSim, runHeadless, strainOf, fmtCount, fmtPop, nameOf, encode, decode, flightTurn,
  // exposed for tests and tools
  _internal: {mulberry32, hash32, rnd, poisson, binom, monthBlend, haversineKm, MONTH_MID}
};
return ZSim;});
