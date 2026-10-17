/* Zed Atlas simulation engine (SPEC §2, §3). UMD, no DOM, no d3, no Math.random.
 *
 * Package 5, "pay down the debt" (SPEC Appendix A18; ZSim.VERSION stays "4"): a speed pass whose results are identical to
 * tools/baseline-v6/sim.js under SPEC §7.3's criterion (test P5-1 and tools/identity.mjs). No constant, preset, datum,
 * event text or API member changed. Each change keeps the operations, their operands and their order, and the random draws:
 *  - _stepOne coordinates phase functions (stepClimate … stepFlightList) that share the day's state through the
 *    simulation, not through the 17 closures v6 created each day; doubles cross function boundaries in Float64Array
 *    scratch (sim._sc, sim._pp), so V8 does not box them, and no single function is large enough to be recompiled over and
 *    over while a fresh page warms up;
 *  - private copies in other layouts, built lazily and shared: each air route's destination, volume and turning
 *    probabilities interleaved (world._airData, per strain), the destinations' daily factors (sim._dPack), and tables of what
 *    depends only on the day of the year (world._clim: temperature, cold, the rot law's power) or on whole days (RAMP);
 *  - the Bernoulli and Poisson loops keep the mulberry32 state in a local (written back once) and count without a branch;
 *  - a discrete source whose air draw is provably 0 (discreteAirZero) makes that one draw without walking its routes, so
 *    the scratch buffers _rateBuf and _edgeBuf keep an earlier source's values (the identity test's restructured fields);
 *  - state and history are created with all their keys (fast objects, same keys in the same order); hot loads are hoisted.
 *
 * Package 4, "regions" (SPEC-HISTORY §12; ZSim.VERSION "4"; the engine before it is frozen in tools/baseline-v5). The 37
 * largest countries are split into sub-national regions (ZDATA `regions`, from data/regions.json); each region is a
 * pool of its own. Design values of SPEC §2.3 (prototype B's p6); no existing constant and no strain preset changed.
 *  1. Layout (§2.1): N = n + nR nodes; node k < n is country k, node n + r is region r. All compartments live in
 *     node arrays (sim._nS … sim._nR, sim._nMode); sim.state.S … R and .mode are subarray(0, n) views and sim.rstate
 *     holds subarray(n, N) views. A split country's node is not a pool: it holds the sum of its regions plus its
 *     zombies walking between regions (transit), rewritten after every phase that moves people. Status, policy,
 *     announcements, flags, fear, learning, cordons and the country history stay national, on the sums.
 *  2. Local dynamics (§2.7.1): one kernel (_pool) for every pool. A region reads its own temperature (cold, rot),
 *     people (density floor, the S/pop0 factor) and hideout capacity, and its country's rates (c, q, α, κ, σ, ω, the
 *     β factors); capture saturates on the country's zombies (Zcap national, transit included).
 *  3. Domestic movement (§2.8.1, step 5a): bitten people by road (only those still bitten at the boundary cross)
 *     and by domestic flight (in-flight turning, the country's tarmac crews; airport closures ground them too), and
 *     zombies walking between region centroids at REG_WALK_KMD km a day in a transit ring, rotting on the way. Every
 *     draw on the country's domestic stream (hash32(seed, 3n + nR + i)).
 *  4. International movement (§2.8.2, step 5b): national edges, volumes and rates as before; departures from a split
 *     country use access-weighted counts (air: the route's departure shares, below; land and links: border weights
 *     b = f·pop0_i/pop0_r, sea: the port region), so a uniform prevalence gives exactly the national flows; arrivals
 *     land in the region holding the route's arrival airport, a border-facing region or the port region. Integer draws
 *     are capped by Σ floor(avail) and allocated by sequential binomials on the country's allocation stream
 *     (hash32(seed, 4n + nR + i)); discrete regions holding fractions after travel are rounded at random on the
 *     domestic stream (§2.8.6).
 *  5. Region stamps and events (§2.9): rFirstDay, rOverDay, rFallDay, rVia; regionReached, regionFallen,
 *     lastRegion; history rows hist.rZ / hist.rO; explain(key).regions and .walking, with Rt and the hiding rates
 *     weighted over the regions (§3.3); outcome.summary.lastStand; Z3 scenario codes for a non-default region.
 *  Hidden hooks params.regions (false: every country one pool, identical to the v5 engine, test P4-0) and params.intl
 *  (false: no international movement of any kind; domestic movement continues).
 *  Package-4 fixes (approved items 3 and 4; no constant, preset value, data file or ZDATA byte changed):
 *  - Patient zero (item 3, SPEC §3.3). A country-level patient zero (seedOutbreak without opts.region, runHeadless,
 *    DEMO, Z1/Z2 codes) starts in world.rDefault[i], the region holding the country's busiest airport (largest paxM,
 *    airports marked domestic only when the country has no other), not in region 0, the most populous. Evidence
 *    (regions.origins, seeds 1-15): region 0 of China (Henan and Shanxi) has no airport and no international border,
 *    so a Shambler outbreak there was contained in 10 of 15 runs (one pool: 2; from Guangdong, CAN: 2), because in the
 *    pool 11 of 15 first exports were overland (Russia 8) and from Guangdong 10 of 15 go overland to Hong Kong and
 *    Macao; region 0 of the United States (the Northeast) holds the most US air traffic but is cold in March (4.6 °C,
 *    country 9.9), so a Sprinter outbreak there was contained in 11 of 15 runs, 1 of 15 with the national climate in
 *    the same region, 1 of 15 from the South Atlantic (ATL, 10.2 °C). The default differs from region 0 in 15 of the
 *    37 split countries (China, the United States, India among them). opts.region (index or name), Z3 codes and the
 *    instrument origins that name a region are unchanged; encode writes Z2 for the default region and Z3 for any
 *    other (region 0 included), decode returns the default region's index for Z1 and Z2 (ZSim.defaultRegion).
 *    Airports are not the mechanism: the rule works for China through Guangdong's land link to Hong Kong and Macao, and
 *    for a US Sprinter outbreak through the South Atlantic's warmer March. The gap left in the United States (Revenant
 *    contained in 87% of 15 runs, 40% as one pool; Sprinter 20% against 0%) comes from that default region, which has
 *    no land border: the regions bordering Mexico give 11-16 of 40 Revenant runs contained (one pool 18, the South
 *    Atlantic 32). No other simple rule tried (most international departures, busiest airport among border regions,
 *    the capital) matched the one-pool outcomes on every strain (SPEC Appendix A3, final fix).
 *  - Air routes (item 4, SPEC §2.8.2). Before, a split country's air departures used one access vector (rAirAcc) for
 *    every route and its arrivals landed by airport weight (rAirIn) independently of the route, so 413 of 879 air
 *    records into split countries (47%; Sprinter from Brazil, seeds 1-10, to day 120) named a destination airport
 *    outside the landing region. Now each route touching a split country is split by airport group (the regions that
 *    list an airport; a one-pool country is one group) with the gravity weights of its airport pairs (world.arW, rows
 *    adW, columns aaW): departures use a_er = REG_AIR_MIX + (1 − REG_AIR_MIX)·w_er·pop0_i/pop0_r for that route,
 *    arrivals land in the group holding the arrival airport (continuous: by the groups that took off; integer: one
 *    joint draw of the departure and arrival groups for the lead region), and a record names the busiest airport pair
 *    of the two groups (arP, arQ). After: 0 air arrivals outside the landing region; departures whose airport lies in
 *    another region than the travellers' are the REG_AIR_MIX catchment (2.5-7% of departure records). Uniform prevalence gives the national
 *    flows exactly (P4-5, P4-5b). Minor routes (AIR_MINOR_PER_DAY) move their continuous flows by mean shares: a cost
 *    device. Land, link and sea attachments had no mismatch (every record's regions are the edge's attachments).
 *    A split country none of whose regions lists an airport (not in the shipped data) makes every region a group with
 *    population shares (final fix), so its air flows stay exact and its arrivals reach its regions (test P4-13c).
 *  Small, documented interpretations of SPEC-HISTORY §12:
 *  - Local dynamics run country by country (a split country's regions in index order at its place); every node draws
 *    on its own stream and reads only start-of-day national values, so this equals the node-order loop of §2.1
 *    except for the float summation order of the world's newBites/newDeaths.
 *  - A region's capture rate uses the country's zombies as σ/(1 + (Z_k + Z_i,start − Z_k,start)/Zcap_i): its own
 *    current zombies plus every other zombie of its country (other regions and transit) at the start of the day.
 *  - Flight records: fromRegion is the region that gave the most travellers of the move (continuous: the largest
 *    weight·count), toRegion the region they landed in (continuous: the largest arrival weight); −1 for a one-pool end.
 *  - regionReached.data.from is a country index (−1 for domestic and pooled continuous arrivals); data.via is the
 *    ZSim.VIA string. The country's first region reached that day (the most outbreak mass delivered) has no event.
 *  - lastRegion reads the current state (open people below REG_OVERRUN·pop0_r = overrun) in a country whose status is
 *    Undetected … Fallen, once until the country is next CLEARED. lastStand looks only at split countries with at
 *    least one fallen region (a never-reached country is no "last stand").
 *  - A land edge with no border rows attaches to every region by population (f = pop0_r/pop0_i, b = 1); a sea edge
 *    with no port row leaves from and arrives in region 0. With the shipped data neither fallback is used.
 *  Calibration (SPEC §2.12; frozen data/regions.json of 2026-10-09: 273 regions in 37 countries, worst debit shares
 *  0.178 bitten and 0.429 zombies, both Yukon). Run on the default metric list and every tool under
 *  tools/heldout-guard.mjs, compared only with tools/regions-v5.json; no held-out row was computed or read while tuning.
 *  At the design values every §7 band passed on the §7 set and on 230 runs, and 31 of the 34 harness rows with a target
 *  passed. Failing: the Sprinter tail (Brazil at day 730, seeds 1-6) 5.61% against 1-5%, 8 of seeds 1-12 in the high
 *  mode (no government collapse, so Brazil falls around day 125-135 with its fighters learning; v5 1.9%, unimodal);
 *  the two pre-registered timing rows (decision D1 not recorded, so TIMING_TARGET stays "slope"); §7 test 8's
 *  surveillance check, contained 1 -> 0 of 6 (seed 2 dies out on day 11 at surveillance 0.25).
 *  ONE constant changed, the first lever of the ladder: REG_WALK_KMD 20 -> 23 (km a day; range 15-25). The sweep
 *  15/17/18/19/20/21/22/23/24/25 gave the tail's median of seeds 1-6 5.63/5.60/5.58/5.34/5.61/4.24/4.13/4.14/5.28/5.06%
 *  with 9/9/10/9/8/6/3/2/4/5 of seeds 1-12 in the high mode, and the holdout (regions.holdout, median days)
 *  183/164/148/147/134/128/126/140/122/119. 23 passes both with the widest margins (22 also passes but puts Paraguay
 *  on its bound, 6/10). At the design walking speed REG_OPEN_E 1/1.5, REG_LOCK 0.3/0.75/1 and REG_AIR_MIX 0/0.5/1
 *  leave 6-10 of seeds 1-12 in the high mode; they keep their design values. Brazil's tail is trimodal: 2.6-3.4% when
 *  its government collapses around day 66-76, about 4.9-5.0% when it collapses around day 114-125, 5.6-5.7% when it
 *  never collapses.
 *  Not fixable in range (reported to the user, SPEC-HISTORY §12.6.2 items 4-5): the timing slope, 5.9 [2.1, 11.7] days per
 *  tenfold area off and 11.3 [-6.1, 38.5] on, at every in-range value of all four region levers (5.7-6.1 off, 10.1-12.5
 *  on), while the added delay (the step rows) is 17.5 and 29.5 days; and §7 test 8's surveillance check, which no lever
 *  of the ladder moves (REG_* and the package-3 tunables ANN_MEAN, LEAK_BASE, IMPORT_P, IMPORT_PRE all give 1 -> 0):
 *  seed 2's early extinction happens in São Paulo's pool before anything travels. Over larger sets the lever still
 *  works: Brazil seeds 1-46 2 -> 2, the §7 set 4/30 -> 7/30 (v5 5/30 -> 8/30); 1,000 seeds die out by day 40 in 15
 *  (regions) and 13 (regions: false) at surveillance 0.25.
 *  Final (`node tools/calibrate.mjs`; §7 set, 230-run set in brackets): Shambler contained 27% (21%), fell 0%, humans
 *  left non-contained 0.834 (0.830); Sprinter fell 100% on day 118.5 (121); Lurker 174 mapped reached, contained 0%
 *  (0%); Revenant fell 90% (89%), humans left non-contained 0.485 (0.489); New Zealand by day 180 0/10, Paraguay 7/10;
 *  Iceland contained 18/20, Nigeria 0/20; tail 4.14% (seeds 1-3: 2.97, 4.87, 4.94%), 2 of 12 seeds high. Harness
 *  (`--compare tools/regions-v5.json`): 32 of 34 rows with a target pass, the two timing rows fail; COVID 0.750 ->
 *  0.797 (full 0.779), H1N1 0.733 -> 0.717 (full 0.740), both "no measurable change"; holdout 140 days (n 35, 20 of
 *  them >= 120); added delay 17.5 (off) and 29.5 (on) days; second waves as played 2 in 8,266 -> 80 in 7,887 (79 of
 *  them in split countries). DEMO re-picked (SPEC §2.12: seed 441's day-20 frame showed 8 mapped countries):
 *  seed 436, startDay 20, top-ranked by tools/pick-demo.mjs (397 of seeds 1-500 meet §3.1, 367 the preferences): 12
 *  mapped countries on 4 continents, all 12 detected, 6 air arrivals in the last 3 days, 13 arcs; zombie flights from
 *  São Paulo into the United Kingdom (day 12), South Korea (15), France (16), Mexico and Turkey (17), Japan (18), the
 *  United States and Kazakhstan (19), Tunisia, the United Arab Emirates and India (20); 101 fallen (89 mapped) by day
 *  120; the world falls on day 117. A 730-day run with full history from Brazil (quiet machine): Shambler 163,
 *  Sprinter 55, Lurker 243, Revenant 156 ms (v5 101/28/147/83); 10 Lurker futures 2.36 s; createWorld 10-20 ms.
 *  Re-calibration after the approved fixes of items 3 and 4 (October 2026; SPEC-HISTORY §12.6.7 "Re-calibration after the
 *  approved fixes" and Appendix A5; the same procedure: default metric list, every tool under tools/heldout-guard.mjs,
 *  compared with tools/regions-v5.json and the frozen package-4 engine, no held-out row computed while tuning). With the fixes at the calibrated values
 *  every §7 band passed on the §7 set and on 230 runs, and every harness row with a target but one: the Sprinter tail
 *  (Brazil at day 730, seeds 1-6) 5.10% against 1-5%, and test P2-2 (seeds 1-3, each 1-5%) failed with 2.97, 5.64,
 *  5.59%. Over seeds 1-36 the high mode is as common as before (10 of 36, 9 before the fixes): the 6-seed median is
 *  the per-seed coin flip of SPEC-HISTORY §12.6.1 (thin margin 3). The ladder, one lever at a time from the calibrated
 *  setting, judged on the row and on P2-2: REG_WALK_KMD 15/16/17/18/19/20/21/22/23/24/25 gave the tail's median
 *  5.62/5.60/5.62/5.61/5.58/5.60/5.41/5.59/5.10/4.00/5.29% and P2-2 failed at every value (24 passes the row, but
 *  seeds 1 and 3 are 5.60 and 5.63%); at 23, REG_OPEN_E 1/1.25/1.5/1.75 gave 3.98/4.01/3.99/4.97% and REG_AIR_MIX
 *  0/0.1/0.2/0.3/0.4/0.5/0.75/1 4.13/4.50/4.16/4.21/4.06/4.43/4.45/3.10%, all with P2-2 failing; REG_LOCK
 *  0.3/0.4/0.55/0.6/0.65/0.7/0.75/0.8/0.9/1 gave 4.01/4.00/4.26/3.24/3.26/3.26/3.95/4.24/4.14/4.22%, and only
 *  0.6, 0.65 and 0.7 pass P2-2 as well. ONE constant changed: REG_LOCK 0.5 -> 0.6 (martial law's multiplier on bitten
 *  road movement between regions; range 0.3-1), the smallest step that passes; 0.65 and 0.7 also pass every band.
 *  At 0.6: tail 3.24% (seeds 1-3: 2.93, 2.86, 3.55%), 2 of seeds 1-12 and 7 of seeds 1-36 high. Final
 *  (`node tools/calibrate.mjs`; §7 set, 230-run set in brackets): Shambler contained 23% (23%), fell 0%, humans left
 *  non-contained 0.829 (0.828); Sprinter fell 100% on day 119.5 (120); Lurker 174 mapped reached, contained 0% (0%);
 *  Revenant fell 83% (87%), humans left non-contained 0.482 (0.486); New Zealand by day 180 0/10, Paraguay 7/10;
 *  Iceland 18/20, Nigeria 0/20; levers: military 0.674 -> 1.000, travel 0.833 -> 0.886, surveillance on the §7 set
 *  (SPEC §7 test 8, re-based with the user's approval) 4 -> 8 of 30 (Brazil alone 1 -> 0 of 6). Harness: 34 of 34
 *  rows with a target pass with decision D1 recorded as option (a) (TIMING_TARGET "step"): added delay 17.0 (off) and
 *  23.0 (on) days; the pre-registered slope rows (report) 4.2 and 9.5 days per tenfold area, failed; holdout 126 days
 *  (n 35, 21 >= 120; 8 runs at the day-730 sentinel; 119 over the 27 runs in which every region is overrun); COVID
 *  0.798 (full 0.778), H1N1 0.712 (0.734). DEMO kept (seed 436, startDay 20: SPEC §3.1 and the preferences hold,
 *  11 mapped countries on 3 continents on the first frame, the world falls on day 110, 100 fallen (89 mapped) by day
 *  120). Quiet machine: Shambler 180, Sprinter 68-77, Lurker 269-273, Revenant 163 ms; 10 Lurker futures 2.58-2.60 s.
 *
 * Realism package 3, "trust and coverage" (SPEC-HISTORY §11; ZSim.VERSION "3"; the engine before it is frozen in
 * tools/baseline-v4). Design values F4 of SPEC-HISTORY §11; no strain preset and no existing constant was changed.
 *  1. Announcements (§2.6.2): detection is not announcement. A local detection plans the announcement after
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
 *  2. Sea routes (§2.2.4): a third edge type from zdata.sea (data/sea.json, curated ferry corridors and boat routes, each
 *     direction with its documented persons a day, a flat SEA_FERRY_VOL / SEA_BOAT_VOL stand-in, or 0 when undocumented).
 *     Only bitten people sail, at LAND_E·seaShareE (vol/proxyK/pop0, the US land volumes' scale) × the source's cordon,
 *     a sealed destination border and fear at the destination as on land; from a state whose government is down every
 *     direction carries max(vol, SEA_BOAT_VOL)·SEA_EXODUS (an `exodus` dispatch at collapse). Sea routes never trigger a
 *     border closure and carry no zombies. Records have mode "sea" and `route`; arrivals via 5. Hook params.sea.
 *  3. Small countries (§2.2.5): ZDATA rows with `point: true` (indices 177+, no geometry, drawn as dots) are real countries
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
 *  F4 numbers of SPEC-HISTORY §11.9.1. The calibration on the shipped data is recorded in SPEC-HISTORY §11.9 and the README.
 *
 * Calibration pass after realism package 3 (SPEC-HISTORY §11.9; `node tools/realism.mjs --compare tools/realism-v4-full.json
 * tools/realism-v5.json`). NO constant was changed: the package-3 constants are the F4 design values (ANN_MEAN 20,
 * LEAK_BASE 0.02, COVERUP_DAYS 21, IMPORT_P 0.3, IMPORT_PRE 0.3, SEA_FERRY_VOL 2000, SEA_BOAT_VOL 200, SEA_EXODUS 10),
 * no older constant and no strain preset changed. On the shipped data (204 countries: 175 mapped, 27 point, 2
 * uninhabited; 41 sea routes) every §7 band and all 29 harness rows with a target pass as built. The calibration ran
 * on the default metric list under tools/heldout-guard.mjs: the held-out SARS 2003 and mpox 2022 rows were neither
 * computed nor read while it ran, and were measured once afterwards (README, SPEC-HISTORY §11.2.7). On the §7 set (seeds 1-6 x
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
 * DEMO: seed 441, startDay 20, kept (SPEC-HISTORY §11.9.4: it still meets §3.1 and the preferences; 463 of seeds 1-500 meet
 * §3.1 and 416 also the preferences). The first frame: 16 mapped countries reached (no small country) in 4 regions,
 * 12 detected; zombie flights from São Paulo into India (day 14), Thailand (15), China (16), Algeria (17), Russia (19)
 * and the United States (20), with crews containing those into the United States (18), Mexico and Spain (19);
 * Brazil confirms its cases on day 13 "after 8 days of denial" as martial law is declared; 98 countries fallen by day
 * 120 (88 of them mapped); the world falls on day 103 (v4: 106).
 *
 * Realism package 2 (SPEC-HISTORY §10; ZSim.VERSION "2"; the engine before it is frozen in tools/baseline-v3). Design values
 * F5 of SPEC-HISTORY §10.8; no strain preset was changed.
 *  1. Survivors who hide (§2.7.3): a new compartment state.R per country. People in the open (S) shelter once zombies
 *     are more than HIDE_Z_LO of the encounter pool, filling HIDE_RATE·drive of the empty hideout space a day up to
 *     world.hideCap = pop0·(HIDE_BASE + HIDE_RURAL·rural share). Hideouts are breached at HIDE_EPS of the street bite
 *     rate and hiders come out at HIDE_OUT a day once zombies fall below HIDE_SAFE. Hiders count as humans everywhere
 *     (history.humans, humansLeftFrac, the world-fell rules) but never travel, fight or mix. Bites, kills and breaches
 *     divide by Pd = max(S+E1+E2+Z, DENS_FLOOR·pop0): in an emptied country zombies must search for the hidden.
 *     FALLEN now means fewer than FALL_FRAC (0.10) of the people are left in the open (S+E1+E2).
 *  2. Behaviour that adapts (§2.7.4): awareness A (smoothed attacks per head, rising over FEAR_RISE days, fading over
 *     FEAR_MEMORY) gives fear F = f·fatigue·trust with f = A/(A + FEAR_A50), fatigue = max(FAT_FLOOR, e^(−fear-days/
 *     FAT_DAYS)) and trust from govIndex. Fear cuts contact by FEAR_MAX·F (half in a collapsed state), combined with
 *     curfews by taking the larger cut (the collapse "panic" ×1.15 is gone), and cuts air travel at both ends and
 *     land arrivals into frightened countries. Responders learn: α ×= LEARN_START → LEARN_MAX as a country destroys
 *     zombies (scale LEARN_SCALE·pop0). A new response lever, `cordons` (Off, Hot zones, Nationwide): fewer bitten
 *     exports, fewer zombie walk-outs, less mixing, at a cost in isolation. Scenario codes are Z2 (14 digits); Z1
 *     codes still decode with cordons Off.
 *  3. Border-crossing volumes (§2.2.3): bitten land flows use world.landShareE (BTS volumes for US–Mexico and
 *     US–Canada, scaled by world.proxyK; otherwise the package-1 border-population proxy × an openness class: open
 *     CLASS_OPEN, restricted CLASS_RESTRICTED); zombie land flows use world.landShareZ (the proxy × √(border length /
 *     LEN_REF_KM) clamped to LEN_MIN..LEN_MAX × terrain, renormalised by world.zLenNorm). ZDATA without the new
 *     border fields gives exactly package 1. sim.landFlowE counts the bitten land movers per edge.
 *  Hidden test hook: params.runOn keeps a run going past its outcome to maxDays (sim.endedAt records the outcome).
 *
 * Calibration pass after realism package 2 (SPEC-HISTORY §10.8; `node tools/realism.mjs --compare tools/realism-v3-full.json
 * tools/realism-v4.json`). NO constant was changed: CONSTANTS are the F5 design values of SPEC-HISTORY §10.12 (FALL_FRAC 0.10,
 * LEARN_START 0.97, FEAR_MAX 0.30, FEAR_OVERLAP 0, DENS_FLOOR 0.3, HIDE_EPS 0.03, ...), and no strain preset changed.
 * Two design values differ from the roadmap: LEARN_START is 0.97, not ~0.85 (0.85 and 0.90 fail §7 test 6, New
 * Zealand by day 180 in 6/10 and 3/10 Shambler runs from Brazil; 0.95 sits on its limit; SPEC §2.7.5), and FALLEN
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
 * The thinnest margin is Revenant's humans left (0.47 against <= 0.5); SPEC-HISTORY §10.8.3 lists the knobs for it.
 * Survivor tail (Sprinter from Brazil kept running to day 730, 6 seeds): Brazil 0.0007% -> 1.93% of its people, the world
 * 16.9% -> 29.1%, the median fallen (F) country of 50M+ 0.01% -> 2.4%; 104 -> 110.5 countries fallen (F) (keep >= 95).
 * Brazil's open population falls below one person on days 73-80 with 2.1-2.2% in hiding; the hiders come out from
 * about day 230. The tail holds for fast-rotting strains only: with Revenant (report only, `tail.rev*`) the median
 * fallen country of 50M+ keeps 0.08% at day 730 (v3 0.04%), because its slow-rotting horde keeps breaching the hideouts.
 * US land arrivals Mexico : Canada 1.28 -> 3.94 (BTS 2024: 3.94; data plumbing); of the bitten people leaving the US by
 * land in a run (Lurker from the US, days 1-120), 78.4% go to Mexico (79.8% at equal prevalence). COVID rho 0.739 ->
 * 0.739, H1N1 0.714 -> 0.712, DMZ 0/16, India -> China 0/16. A run with full history: Shambler 79 -> 87, Sprinter
 * 26 -> 25, Lurker 106 -> 112, Revenant 70 -> 68 ms. Page 634 -> 684 KB.
 * Not reached: second waves in play (an approved target; SPEC Appendix A9 puts the decision to the user). As played there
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
 *     turning. Approximation (SPEC §2.8.2): the flight is not deducted from the destination's next day, so a traveller's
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
 * Two SPEC §7.1 expectations changed with the network (test/sim.test.mjs): islands (test 6) now count New Zealand by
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
 *  - govDown (SPEC §2.6.1) is captured at the moment of the fall: a country that rebuilt and later fell
 *    without collapsing again keeps its government.
 *
 * Package 9, "governments act on their own figures" (docs/package-9-plan.md; SPEC Appendix A32; ZSim.VERSION "5"; v7 is
 * frozen in tools/baseline-v7, this engine in tools/baseline-v8; recorded last so that the lines cited above keep their
 * numbers). Martial law reads each government's own count (_knowStep), and Cleared also waits for a zero report from
 * inside the zero streak; ownFigures: false or responses: false give v7 exactly. No constant, preset or datum changed.
 *  Calibration (SPEC §2.12; every tool under tools/heldout-guard.mjs; no held-out row computed): `--compare
 *  tools/realism-p9-before.json` (v7), 40 seeds: rows with a target 34 -> 31 of 34 pass, 32 after the demo re-pick.
 *  FAIL: borders.korPrk 0/16 -> 3/16 and borders.indChn 1/16 -> 3/16 (<= 2; one run over, allowed in advance by D10a
 *  and U1), demo.end (seed 436 falls on day 110 -> 96). Identical (responses off): covid, h1n1, climate,
 *  borders.usLand, micro, regions.data, regions.timingStepOff. Moved, v7 -> now: Shambler contained 23.3 -> 13.3%, HLnc
 *  0.829 -> 0.803; Sprinter fall day 119.5 -> 102; Revenant fell 83.3 -> 96.7%, HLnc 0.482 -> 0.463; New Zealand 0 ->
 *  2/10 (5 -> 21/60), Paraguay 7 -> 8/10, Iceland 18 -> 17/20; tail.brazil 2.97 -> 2.88%, modes low/middle/high/never
 *  50/5/17/0 -> 52/4/16/0; tail.world 30.8 -> 29.7%, tail.bigFallen 3.63 -> 3.07%; regions.holdout 126 -> 125 days,
 *  timingStepOn 23 -> 24; perf ms 137/51/204/125 -> 165/43/209/116, futures 1,992 -> 2,053. Every band passes on both
 *  sets, so under D11a the smallest change is none: nothing was tuned. calibrate.mjs (§7 set; 230 runs): Shambler
 *  contained 13% (17%), fell 0%, HLnc 0.803 (0.802); Sprinter fell 100% on day 102 (104); Lurker 174 (174) mapped
 *  reached, contained 0% (1%); Revenant fell 97% (98%), HLnc 0.463 (0.467); levers: military 0.649 -> 0.995, travel
 *  0.822 -> 0.850, surveillance 2 -> 6 of 30.
 *  islands.nz, every measurement in order (2026-10-14; D6a): 2/10 in test 6 (E, R-O twice, E at G1), H-9 and H's
 *  default list, then C's npm test, 40-seed list (21/60) and calibrate.mjs (R-O's mutant also 2/10; calibrate --quick,
 *  seed 1 only, not reached). Never 3/10, so test 6 is unchanged. Later measurements are recorded in A32.
 *  Predicted (plan §5.2, range | exact) -> result: Shambler contained 3-5/30 · 14-19% | 4/30 · 16.5% -> 4/30 · 16.5%;
 *  Shambler fell 0 | 0 -> 0/30 · 0/230; HLnc 0.79-0.82 | 0.803 · 0.802 -> same; Sprinter 100% · day 100-108 | 30/30 ·
 *  102 -> same; Lurker 172-175 · <= 1% | 174 · 0/30 -> same; Revenant 95-100% · 0.45-0.47 | 29/30 · 98.3% · 0.463 ·
 *  0.467 -> same; New Zealand 0-3/10 · 15-27/60 | 2/10 · 21/60 -> same; Paraguay · Iceland · Nigeria 7-9/10 · 16-19/20 ·
 *  0-1/20 | 8/10 · 17/20 · 0/20 -> same; border races — | 3/16 · 3/16 -> same; holdout — | 125 -> same; tail.brazil
 *  2.8-3.1%, PASS | 2.88%, 52/4/16/0, 16 of 72 above 5% -> same; tail.world · bigFallen — | 29.7% · 3.07% -> same;
 *  denial.lagGov — | PASS -> PASS (Shambler 6.6·3·1.4 -> 6.9·3.3·1.5, Lurker 8.4·5.3·2.8 -> 8.9·5.9·3.1; low > high,
 *  both); bitten1000 — | 0.38% -> same; demo 436 day 94-106, 14-16 mapped | day 96, 15 -> same; surveillance rises | —
 *  -> 2 -> 6 of 30. Unpredicted: timingStepOn, perf.*, PASS.
 *  DEMO 436 -> 184 (SPEC §2.12 item 8; 436 fails the preferences): startDay 20, top of tools/pick-demo.mjs (464 of
 *  seeds 1-500 meet §3.1, 373 the preferences; 184, 319, 359 and 437 tie at -24.3, the lowest seed wins): 12 mapped
 *  countries on 4 continents, all detected; Brazil detects on day 3, announces on day 13 and orders martial law on day
 *  27 on its report of day 23; 101 fallen (89 mapped) by day 120; the world falls on day 108.
 *
 * Package 11, "pathogen mode" (docs/package-11-plan.md; SPEC §2.14 and Appendix A35; ZSim.VERSION stays "5",
 * PATHOGEN.VERSION "1"; v8 is frozen in tools/baseline-v8, this engine in tools/baseline-v9; recorded last so that the
 * lines cited above keep their numbers). ZSim.PATHOGEN and the marked pathogen block below: an illustrative
 * infectious-disease model on the same world, travel and governments, chosen by params.model "pathogen". Zombie params
 * (no `model` key) give v8 exactly (P11-0, P11-0b, P11-S, P11-D4, tools/identity.mjs against v8). No zombie constant,
 * preset or datum changed.
 *  Predictions against results (plan §5.2-§5.6; target or prediction | result -> verdict): the frozen-engine values of
 *  the freeze (step 7, §5.10 step 6), equal to step 4's in every row; every tool under tools/heldout-guard.mjs;
 *  COVID-19-like, H1N1-like and synthetic diseases only; no SARS-like or mpox-like world run, no held-out row computed.
 *  L1 (one pool): K1 r ±5% of 0.1279 · 0.2323 | 0.1276 · 0.2321 -> pass; K2 final size ±1 point of 0.8437 · 0.5828 |
 *  0.8465 · 0.5838 -> pass; K3, K4 ±2% of IFR, IHR | within 0.001% -> pass; K5 ±5% of OD 17.8 · 12 d | 17.80 · 12.00
 *  -> pass; K6 massError <= 1e-12 | 3.5e-16 (India with regions 4.7e-16, regionError 0) -> pass; K7 at 2·nSub r within
 *  1%, size 0.5 point | -0.41% · -0.67%, -1.1e-6 · -1.4e-7 -> pass; K8 Iceland integer, mass exact | 64 days, 0 ->
 *  pass; K9 at-risk attack ±1 point of z(2) 0.7968 | 0.7999 -> pass.
 *  L3: M1 Fraser's ordering | as worded (tracers unsaturated) it reverses, θ 0.05 Rt 0.766 against θ 0.45 Rt 0.673;
 *  with tracers saturated it holds, 0.764 < 1.004 -> fails with a correct kernel (§11.2: ISO_DELAY and every constant
 *  kept, B.1, the guide does not claim it); M2 π 0.6750, cut 0.67/2.90 to 1e-9, cap 0.9 | π 0.675039, as stated ->
 *  pass; M3 to M10 -> pass (M4: China never orders at any level, Brazil Early 56 · On the count 94 · Late 129; M5 28 ·
 *  14; M10 deviation 0).
 *  Design check (§5.4; seeds 1-4, 730 days, responses on): the bug rows pass (observer violations 0, largest massError
 *  2.1e-15, DC-3 no order). Bands missed, reported, nothing changed (B.1): DC-1 >= 150 countries order, >= 1 lift |
 *  137 · 14 · 127 · 0 countries, 33 · 2 · 27 · 0 lifts (China never orders: its Rt holds at 0.96-0.99 and the outbreak
 *  smoulders there); DC-5 attack lower with orders | in seeds 1-3, seed 4 a tie (no spread beyond China); DC-6 world
 *  attack 10-60% | 13.2%, 0.029%, 9.5%, 0.0003%, and France's Rt/(R0·S/N) before an order 0.531 (tracing saturated) |
 *  0.387 (qE 0.44). Reported: DC-2 (Late) 140 · 14 · 146 · 0 countries, attack 15.3% · 0.35% · 15.0% · 0.0003%; DC-4
 *  (H1N1-like, On the count) 124-130 countries, attack 5.5-5.6% (21.8-22.0% at Never, DC-3).
 *  L4 (§5.5; 40 seeds, responses off): map ρ COVID 0.78-0.81 | 0.797 [0.738-0.838], H1N1 0.69-0.74 | 0.712
 *  [0.625-0.781] -> as expected (full 0.778, 0.737); deltaZombie holds 0 | COVID -0.001 [-0.022, +0.018] · 0 [-0.018,
 *  +0.017], H1N1 0 [-0.028, +0.029] · +0.003 [-0.021, +0.026] -> as expected; origin skill COVID -0.02 to +0.04 |
 *  +0.016 · +0.018, H1N1 +0.08 to +0.20 | +0.146 · +0.118 -> as expected; timing negative | COVID +0.6 · +0.8 d ->
 *  outside the expectation, H1N1 -53.4 · -54.6 d -> as expected; firstReport (secondary) COVID 0.804 · 0.780, H1N1
 *  0.762 · 0.777. Pass line (J23): ni, the 90% lower bound >= -0.05 | COVID -0.022 · -0.018, H1N1 -0.028 · -0.021 ->
 *  PASS; rho70 | COVID 0.797 · 0.778, H1N1 0.712 · 0.737 -> PASS; 4 of 4, near the limit: covid.ni, h1n1.ni,
 *  h1n1.rho70.
 *  L5 (§5.6, report only): covidDoubling 5.42 d | 5.43 -> as predicted; covidSubclin 0.386 | 0.386 -> as predicted;
 *  h1n1Attack 50-58% | 39.6% (39.5-39.8%) -> outside (people's behaviour was left out; 58.4% with the fear hook off);
 *  covidOnsetToH 4.1 d | 4.107 -> as predicted; h1n1Stages D 0.85 d, qZ <= 0.24 | 0.850, 0.239 -> as predicted (B.1);
 *  h1n1HospFatality fails | fc 0.494% -> fails, as predicted; rep.covidCases within 1.8-176.7 | 8.4 · 6.0 · 9.2 · 2.9
 *  -> as predicted; rep.covidDeaths within 1-10 | 4.4 · 2.4 · 5.2 · 1.4 -> as predicted; rep.h1n1Us fails | 2.02-2.08
 *  infections per reported US case -> fails, as predicted; rep.h1n1Deaths fails | 2.48-2.51 -> fails, as predicted;
 *  rep.importCheck below one half | p <= 0.24, arrival-weighted 0.14-0.17 -> within.
 *  Held-out (§5.8, §5.9; computed once at step 8, after this freeze; no value here): pathogen.heldout.sarsMap,
 *  sarsFull, sarsHK, mpoxMap, mpoxFull and mpoxNGA, each with its deltaZombie, originSkill, timing and firstReport
 *  rows: each deltaZombie interval holds 0, and mpox-like is the weakest of the six against its zombie row, if any is
 *  -> measured at step 8; pathogen.rep.sars: fails, the observer under-reporting about 1.5-3× -> measured at step 8.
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
    // (package 5: the stream's state stays in a local, written back once: the same draws as rnd(rs, i) each time)
    const L = Math.exp(-lam);
    let k = 0, p = 1, s = rs[i] | 0;
    do {
      k++;
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      p *= ((t ^ t >>> 14) >>> 0) / 4294967296;
    } while (p > L);
    rs[i] = s;
    return k - 1;
  }
  return poissonNormal(rs, i, lam);
}
function poissonNormal(rs, i, lam) { return Math.max(0, Math.round(lam + Math.sqrt(lam) * normal(rs, i))); }
function binom(rs, i, nn, p) {
  if (nn <= 0 || !(p > 0)) return 0;
  if (p >= 1) return nn;
  if (nn < 64) {
    // (package 5) the stream's state stays in a local, written back once: the same draws as rnd(rs, i) each time; and the
    // uniform u/2^32 < p exactly when the integer u < p·2^32 (both sides exact: scaling by a power of two), counted
    // without a branch
    const pS = p * 4294967296;
    let k = 0, s = rs[i] | 0;
    for (let c = 0; c < nn; c++) {
      s = s + 0x6D2B79F5 | 0;
      let t = Math.imul(s ^ s >>> 15, 1 | s);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      k += +(((t ^ t >>> 14) >>> 0) < pS);
    }
    rs[i] = s;
    return k;
  }
  return binomNormal(rs, i, nn, p);
}
function binomNormal(rs, i, nn, p) {
  const m = nn * p;
  const v = Math.round(m + Math.sqrt(m * (1 - p)) * normal(rs, i));
  return v < 0 ? 0 : (v > nn ? nn : v);
}

// ---------------------------------------------------------------- static tables
const STATUS = Object.freeze({CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7});
const STATUS_LABEL = Object.freeze(["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]);
// DENYING (realism package 3, SPEC §2.6.2): set exactly while status is DETECTED, unannounced and with a planned announcement.
const FLAG = Object.freeze({AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8,DENYING:16});
// Package 4 (SPEC §2.9): the ways a region is first reached add "road", "domestic air" and "walkers".
const VIA = Object.freeze(["none","origin","air","land","link","sea","road","domestic air","walkers"]);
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
  // Realism package 2 (SPEC-HISTORY §10): survivors who hide (§2.3)
  DENS_FLOOR: 0.3,          // encounters and breaches divide by Pd = max(P, DENS_FLOOR·pop0)
  HIDE_RATE: 0.1,           // share of the empty hideout space (hideCap − R) filled per day at full drive
  HIDE_Z_LO: 0.001,         // zombie share Z/Pd where hiding starts
  HIDE_Z_HI: 0.01,          // ... and where it reaches full drive
  HIDE_BASE: 0.02, HIDE_RURAL: 0.08, // hideout capacity = pop0·(HIDE_BASE + HIDE_RURAL·rural share)
  HIDE_EPS: 0.03,           // hideouts are breached at this share of the street bite rate
  HIDE_SAFE: 1e-4,          // hiders come out when Z/Pd falls below this
  HIDE_OUT: 0.05,           // share of hiders coming out per day while it is safe
  // behaviour that adapts (§2.3)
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
  // border-crossing volumes (§2.2.3)
  CLASS_OPEN: 2.0, CLASS_RESTRICTED: 0.3,
  LEN_REF_KM: 414, LEN_MIN: 0.25, LEN_MAX: 3,
  // Realism package 3 (SPEC-HISTORY §11): announcements, cover-ups, leaks and imported cases (§2.3)
  ANN_MEAN: 20,             // mean days from detection to announcement at govIndex 0: delay ~ Poisson(ANN_MEAN·(1 − govIndex))
  LEAK_BASE: 0.02,          // daily leak hazard while denying, × (1 + log10(1 + Z))
  COVERUP_DAYS: 21,         // a planned delay of at least this many days makes a `coverup` dispatch
  IMPORT_P: 0.3,            // chance per still-bitten arriving air passenger that surveillance catches them (× health × (1 − stealth) × surveillance)
  IMPORT_PRE: 0.3,          // ... × this before the global alert is active
  // sea routes (§2.2.4): persons a day on a route direction without a published count, and the exodus multiplier
  SEA_FERRY_VOL: 2000, SEA_BOAT_VOL: 200, SEA_EXODUS: 10,
  // formula numbers moved out of literals (§3; values unchanged): the crowding clamp of c_i, the rot law
  // mu = ln2/halfLife·2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C), and martial law's multiplier on isolation and capture
  CROWD_MIN: 0.5, CROWD_MAX: 1.8, ROT_REF_C: 15, ROT_STEP_C: 10, ROT_FLOOR_C: -10, LOCK_RESP_MULT: 1.5,
  // Package 4 (SPEC §2.3): regions. Design values except REG_WALK_KMD (20 -> 23 in calibration, SPEC §2.12: the
  // Sprinter tail) and REG_LOCK (0.5 -> 0.6 in the re-calibration after the approved fixes of items 3 and 4, the Sprinter
  // tail again); they move only by SPEC §2.12 (ranges REG_WALK_KMD 15–25, REG_OPEN_E 1–2, REG_AIR_MIX 0–1,
  // REG_LOCK 0.3–1), recorded in the header.
  REG_OPEN_E: 2.0,          // internal boundary multiplier on LAND_E (an open border, CLASS_OPEN)
  REG_WALK: 1.0,            // internal boundary multiplier on LAND_Z
  REG_LOCK: 0.6,            // martial law's multiplier on bitten road movement between regions (calibrated; design value 0.5)
  REG_ROAD_KMH: 60,         // road speed: a trip is half the centroid distance at this speed
  REG_WALK_KMD: 23,         // walking zombies cover this many km a day between centroids (calibrated; design value 20)
  REG_DELAY_MAX: 120,       // ... and arrive after at most this many days (at least 1)
  REG_AIR_MIX: 0.25,        // share of a split country's international air access spread evenly over its people
  REG_AIR_IN_MIX: 0,        // share of international air arrivals spread by population (the rest land in the region owning the route's arrival airport)
  REG_DOM_AIR: 1,           // scale on domestic air volume (1 = the data: airPaxM·(1 − intlShare))
  REG_OVERRUN: 0.5          // a region is overrun when its open people (S+E1+E2) fall below this share of its people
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
// Monthly climate (SPEC §2.2.1): linear interpolation between mid-month means, wrapping December -> January.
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
// Land border openness classes (SPEC §2.2.3): world.landClass codes, and the bitten-flow multiplier of each class.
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
    runOn: false, denial: true, imports: true, sea: true, regions: true, intl: true, ownFigures: true}));
// Chosen by tools/pick-demo.mjs (scan of seeds 1-500, SPEC §3.1 criteria and preferences).
const DEMO = Object.freeze({patientZero: "076", preset: "sprinter", seed: 184, startDay: 20, seedCount: 5});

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
// Display name of region r (global index) for running text (package 4): "the Northeast" when its ZDATA row flags the
// article (world.rThe, from tools/zdata.mjs THE_REGION_IDS), else the plain name ("Sichuan"). opts.cap capitalises the
// first letter ("The Urals is ..."); opts.article === false gives the plain name. A bad index gives "".
function regionNameOf(world, r, opts) {
  if (!world || !world.rName || !Number.isInteger(r) || r < 0 || r >= world.rName.length) return "";
  const o = opts || {};
  const name = String(world.rName[r]);
  const out = o.article !== false && world.rThe && world.rThe[r] === 1 ? "the " + name : name;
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
  // Hidden test hook (SPEC §2.10): keep running past the outcome to maxDays. Not in PARAM_META or scenario codes.
  out.runOn = out.runOn === true;
  // Hidden hooks of realism package 3 (SPEC §2.3, §2.2.4): announcement delays, imported-case checks, sea routes.
  out.denial = out.denial !== false;
  out.imports = out.imports !== false;
  out.sea = out.sea !== false;
  // Hidden hooks of package 4 (SPEC §2.3): regions (false: every country one pool, the v5 engine) and international
  // movement (false: no air, land, link or sea movement; domestic movement continues).
  out.regions = out.regions !== false;
  out.intl = out.intl !== false;
  // Hidden hook of package 9 (SPEC §2.6.1, §2.13): governments act on their own figures (false: martial law and Cleared
  // read the truth, the v7 engine). Like the others, not in PARAM_META, scenario codes or setParams.
  out.ownFigures = out.ownFigures !== false;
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

// Dense gravity air network (SPEC §2.2.2, realism package 1). Every country with airPaxM > 0 and an airport flies to every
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

// Package 4 airport fix (SPEC §2.8.2): minor routes. A route touching a split country that carries fewer than
// AIR_MINOR_PER_DAY travellers a day (about 60% of those routes, 1.9% of the traffic out of and 1.5% into split
// countries) computes its bitten travellers from the mean departure shares of its source's minor routes, and moves its
// continuous arrivals by the mean arrival shares of its destination's minor routes; its integer draws (the regions that
// pay, where they land, the airports of the record) use the route's own shares, as every other route does. A cost
// device, not a model constant (the per-route shares cost about 85 ms per 730-day run without it): the means are still
// airport shares with row sums 1, so uniform prevalence still gives the national flows exactly.
const AIR_MINOR_PER_DAY = 50;
// Regions (package 4, SPEC §2.2.6). ZDATA `regions` (tools/zdata.mjs, SPEC-HISTORY §12.15): rows [countryKey, id, name, pop,
// areaKm2, urbanPct, lon, lat, capital0or1, [airport indices], [12 tMonthly]] in engine order (country index, then
// people descending); adj [ra, rb, kmCentroid, bandA, bandB, kind (0 land, 1 strait)]; borders [r, neighbourKey, f];
// links [r, partnerKey]; sea [r, seaRouteIndex]. A country with two or more regions is split. Validates every row and
// throws on unsorted rows, an unknown country or airport, a split country with one region, people not summing to the
// country within 0.5, a region with no way in, or a worst-case daily debit share ≥ 0.5 (§2.8.6). Returns the
// world's region fields; with no `regions` block nR is 0 and the world is the v5 world.
function buildRegions(zdata, X) {
  const {n, countries, airports, idxOf, inhabited, point, pop0, hideCap, intlShare, airFrom, airTo, airPerDay,
    airFromApt, airToApt, legacy, landFrom, landTo, landIsLink, landShareE, landShareZ, seaFrom, seaTo, seaRoute, seaShareE,
    seaExShareE} = X;
  const RB = zdata.regions;
  const rows = RB && Array.isArray(RB.rows) ? RB.rows : [];
  const nR = rows.length;
  const bad = (msg) => { throw new Error(`ZSim.createWorld: ${msg}`); };
  const fin = (v) => typeof v === "number" && Number.isFinite(v);
  const rCountry = new Int32Array(nR), rPop0 = new Float64Array(nR), rArea = new Float64Array(nR), rUrban = new Float64Array(nR);
  const rLat = new Float64Array(nR), rLon = new Float64Array(nR), rHideCap = new Float64Array(nR), rTM = new Float64Array(nR * 12);
  const rAirW = new Float64Array(nR), rAirAcc = new Float64Array(nR), rAirIn = new Float64Array(nR), rCapital = new Uint8Array(nR);
  const rThe = new Uint8Array(nR); // 1: the name takes "the" in running text (ZDATA row element 11; regionNameOf)
  const rName = new Array(nR), rId = new Array(nR), rApts = new Array(nR);
  const rFirst = new Int32Array(n + 1);
  const ids = new Set();
  rows.forEach((row, r) => {
    if (!Array.isArray(row) || row.length < 11) bad(`region row ${r} is malformed`);
    const [key, id, name, pop, area, urban, lon, lat, cap, apts, tm] = row;
    if (typeof id !== "string" || !id) bad(`region row ${r} has no id`);
    const tag = `region ${id}`;
    const i = idxOf(key, tag);
    if (ids.has(id)) bad(`duplicate region id ${id}`);
    ids.add(id);
    if (!inhabited[i] || point[i]) bad(`${tag} belongs to ${key}, which is uninhabited or a point country`);
    if (!fin(pop) || !(pop > 0)) bad(`${tag} has an invalid pop`);
    if (r > 0 && (i < rCountry[r - 1] || (i === rCountry[r - 1] && pop > rPop0[r - 1])))
      bad(`region rows are not sorted by country index, then people descending (at ${tag})`);
    if (!fin(area) || !(area > 0)) bad(`${tag} has an invalid areaKm2`);
    if (!fin(urban) || urban < 0 || urban > 100) bad(`${tag} has an invalid urbanPct`);
    if (!fin(lon) || !fin(lat)) bad(`${tag} has an invalid lon/lat`);
    if (!Array.isArray(apts)) bad(`${tag} has no airport list`);
    for (const a of apts)
      if (!Number.isInteger(a) || a < 0 || a >= airports.length || airports[a].country !== i || airports[a].virtual)
        bad(`${tag} lists an unknown airport ${a}`);
    if (!Array.isArray(tm) || tm.length !== 12 || !tm.every(fin)) bad(`${tag} has no 12 monthly temperatures`);
    rCountry[r] = i; rId[r] = id; rName[r] = String(name || id); rPop0[r] = pop; rArea[r] = area; rUrban[r] = urban;
    rLon[r] = lon; rLat[r] = lat; rCapital[r] = cap ? 1 : 0; rApts[r] = apts.slice(); rThe[r] = row[11] === 1 ? 1 : 0;
    for (let k = 0; k < 12; k++) rTM[r * 12 + k] = tm[k];
    rFirst[i + 1]++;
  });
  for (let i = 0; i < n; i++) rFirst[i + 1] += rFirst[i];
  const split = new Uint8Array(n);
  let splitCount = 0;
  for (let i = 0; i < n; i++) {
    const r0 = rFirst[i], r1 = rFirst[i + 1];
    if (r1 === r0) continue;
    if (r1 - r0 === 1) bad(`split country ${countries[i].key} has one region`);
    split[i] = 1; splitCount++;
    let tot = 0;
    for (let r = r0; r < r1; r++) tot += rPop0[r];
    if (!(Math.abs(tot - pop0[i]) <= 0.5)) bad(`the regions of ${countries[i].key} hold ${tot} people, not ${pop0[i]}`);
    let acc = 0;
    for (let r = r0; r < r1 - 1; r++) acc += rPop0[r];
    rPop0[r1 - 1] = pop0[i] - acc; // the last region takes any rounding, so the regions sum to the country exactly
    // hideout capacity by the region's rural share, rescaled to the country's capacity
    let hc = 0;
    for (let r = r0; r < r1; r++) { rHideCap[r] = rPop0[r] * (K.HIDE_BASE + K.HIDE_RURAL * (1 - rUrban[r] / 100)); hc += rHideCap[r]; }
    for (let r = r0; r < r1; r++) rHideCap[r] *= hideCap[i] / hc;
    // international air: the region's share of the country's (non-virtual) airport passengers; access mixes in an
    // even share (population-weighted mean 1); arrivals by airport weight (and REG_AIR_IN_MIX by population)
    let pax = 0;
    for (let r = r0; r < r1; r++) { for (const a of rApts[r]) rAirW[r] += Math.max(0, +airports[a].paxM || 0); pax += rAirW[r]; }
    for (let r = r0; r < r1; r++) {
      rAirW[r] = pax > 0 ? rAirW[r] / pax : rPop0[r] / pop0[i];
      rAirAcc[r] = K.REG_AIR_MIX + (1 - K.REG_AIR_MIX) * rAirW[r] * pop0[i] / rPop0[r];
      rAirIn[r] = K.REG_AIR_IN_MIX * rPop0[r] / pop0[i] + (1 - K.REG_AIR_IN_MIX) * rAirW[r];
    }
  }
  // Internal edges (CSR by source region, destinations ascending): bitten by road riG = LAND_E·REG_OPEN_E·min(B_rs, B_sr)
  // /pop0_r (band populations from the data), walkers riZ = LAND_Z·REG_WALK·min(B_rs, B_sr)/pop0_r (× LINK_Z_MULT on a
  // strait pair), domestic air riA = REG_DOM_AIR·Ddom_i·K_rs/W_i/pop0_r over the country's airports; centroid km and the
  // walking delay riD = clamp(round(km/REG_WALK_KMD), 1, REG_DELAY_MAX). An edge exists when any rate is > 0.
  const eMap = Array.from({length: nR}, () => new Map());
  const edgeOf = (r, s) => { let o = eMap[r].get(s); if (!o) { o = {g: 0, z: 0, a: 0, km: -1}; eMap[r].set(s, o); } return o; };
  const adj = RB && Array.isArray(RB.adj) ? RB.adj : [];
  const seenPair = new Set();
  adj.forEach((row, k) => {
    const [ra, rb, km, bA, bB, kind] = Array.isArray(row) ? row : [];
    if (!Number.isInteger(ra) || !Number.isInteger(rb) || ra < 0 || rb < 0 || ra >= nR || rb >= nR || ra === rb || rCountry[ra] !== rCountry[rb])
      bad(`region adjacency ${k} needs two regions of one country`);
    if (!fin(km) || km < 0 || !fin(bA) || bA < 0 || !fin(bB) || bB < 0 || (kind !== 0 && kind !== 1)) bad(`region adjacency ${k} has invalid values`);
    const pk = Math.min(ra, rb) * nR + Math.max(ra, rb);
    if (seenPair.has(pk)) bad(`region adjacency ${k} repeats a pair`);
    seenPair.add(pk);
    const B = Math.min(Math.min(bA, rPop0[ra]), Math.min(bB, rPop0[rb]));
    const zm = kind === 1 ? K.LINK_Z_MULT : 1;
    const oab = edgeOf(ra, rb), oba = edgeOf(rb, ra);
    oab.g = K.LAND_E * K.REG_OPEN_E * B / rPop0[ra]; oba.g = K.LAND_E * K.REG_OPEN_E * B / rPop0[rb];
    oab.z = K.LAND_Z * K.REG_WALK * B / rPop0[ra] * zm; oba.z = K.LAND_Z * K.REG_WALK * B / rPop0[rb] * zm;
    oab.km = km; oba.km = km;
  });
  const aptRegion = new Int32Array(airports.length).fill(-1);
  for (let r = 0; r < nR; r++) for (const a of rApts[r]) aptRegion[a] = r;
  for (let i = 0; i < n; i++) {
    if (!split[i]) continue;
    // every (non-virtual) airport of the country counts in W_i; one no region lists carries nobody between regions
    const apts = [];
    airports.forEach((a, k) => { if (a.country === i && !a.virtual) apts.push([k, aptRegion[k]]); });
    const Ddom = 1e6 * Math.max(0, +countries[i].airPaxM || 0) * (1 - intlShare[i]) / 730;
    if (apts.length < 2 || !(Ddom > 0)) continue;
    let W = 0;
    const Krs = new Map();
    for (const [p, rp] of apts) for (const [q, rq] of apts) {
      if (p === q) continue;
      const A = airports[p], B = airports[q];
      const kk = (A.paxM * B.paxM) / (haversineKm(A.lat, A.lon, B.lat, B.lon) + K.AIR_D0_KM);
      W += kk;
      if (rp !== rq && rp >= 0 && rq >= 0) { const key = rp * nR + rq; Krs.set(key, (Krs.get(key) || 0) + kk); } // pairs inside one region carry nobody
    }
    if (!(W > 0)) continue;
    for (const [key, kk] of Krs) {
      const rp = Math.floor(key / nR), rq = key - rp * nR;
      edgeOf(rp, rq).a = K.REG_DOM_AIR * Ddom * kk / W / rPop0[rp];
    }
  }
  const riFrom = new Int32Array(nR + 1);
  const eLists = eMap.map((m) => [...m.entries()].filter(([, o]) => o.g > 0 || o.z > 0 || o.a > 0).sort((x, y) => x[0] - y[0]));
  eLists.forEach((l, r) => { riFrom[r + 1] = riFrom[r] + l.length; });
  const nE = riFrom[nR];
  const riTo = new Int32Array(nE), riG = new Float64Array(nE), riZ = new Float64Array(nE), riA = new Float64Array(nE);
  const riKm = new Float64Array(nE), riD = new Int32Array(nE);
  eLists.forEach((l, r) => l.forEach(([s, o], k) => {
    const e = riFrom[r] + k;
    riTo[e] = s; riG[e] = o.g; riZ[e] = o.z; riA[e] = o.a;
    riKm[e] = o.km >= 0 ? o.km : haversineKm(rLat[r], rLon[r], rLat[s], rLon[s]);
    const d = Math.round(riKm[e] / K.REG_WALK_KMD);
    riD[e] = Number.isFinite(d) ? Math.min(K.REG_DELAY_MAX, Math.max(1, d)) : K.REG_DELAY_MAX;
  }));
  // International attachments (CSR by national land/link edge, regions ascending): f (summing to 1 per edge) and the
  // per-person access b = f·pop0_i/pop0_r; a land edge with no border rows attaches by population (f = pop0_r/pop0_i).
  const nL = landFrom[n];
  const findLand = (i, j, link) => {
    for (let e = landFrom[i]; e < landFrom[i + 1]; e++) if (landTo[e] === j && (landIsLink[e] === 1) === link) return e;
    return -1;
  };
  const lrL = new Array(nL).fill(null);
  const addAtt = (e, r, f) => { const l = lrL[e] || (lrL[e] = new Map()); l.set(r, (l.get(r) || 0) + f); };
  const okReg = (r, what) => { if (!Number.isInteger(r) || r < 0 || r >= nR) bad(`${what} names an unknown region ${r}`); return r; };
  ((RB && RB.borders) || []).forEach((row, k) => {
    const [r0, key, f] = Array.isArray(row) ? row : [];
    const r = okReg(r0, `region border row ${k}`), i = rCountry[r], j = idxOf(key, `region border row ${k}`);
    if (!fin(f) || f < 0) bad(`region border row ${k} has an invalid f`);
    const e = findLand(i, j, false);
    if (e < 0) bad(`region border row ${k}: ${key} is not a land neighbour of ${countries[i].key}`);
    addAtt(e, r, f);
  });
  ((RB && RB.links) || []).forEach((row, k) => {
    const [r0, key] = Array.isArray(row) ? row : [];
    const r = okReg(r0, `region link row ${k}`), i = rCountry[r], j = idxOf(key, `region link row ${k}`);
    const e = findLand(i, j, true);
    if (e < 0) bad(`region link row ${k}: ${key} is not a link partner of ${countries[i].key}`);
    addAtt(e, r, 1);
  });
  const lrFrom = new Int32Array(nL + 1), lrAll = [];
  for (let i = 0; i < n; i++) for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    let list = [];
    if (split[i]) {
      if (lrL[e]) for (const [r, f] of lrL[e]) if (f > 0) list.push([r, f]);
      if (!list.length) for (let r = rFirst[i]; r < rFirst[i + 1]; r++) list.push([r, rPop0[r] / pop0[i]]);
      list.sort((x, y) => x[0] - y[0]);
      let tot = 0;
      for (const x of list) tot += x[1];
      for (const x of list) x[1] /= tot;
    }
    lrAll.push(list);
    lrFrom[e + 1] = lrFrom[e] + list.length;
  }
  const lrReg = new Int32Array(lrFrom[nL]), lrF = new Float64Array(lrFrom[nL]), lrB = new Float64Array(lrFrom[nL]);
  const lrTop = new Int32Array(nL).fill(-1); // the attachment with the largest f (arrival records)
  lrAll.forEach((list, e) => list.forEach(([r, f], k) => {
    const q = lrFrom[e] + k;
    lrReg[q] = r; lrF[q] = f; lrB[q] = f * pop0[rCountry[r]] / rPop0[r];
    if (lrTop[e] < 0 || f > lrF[lrFrom[e] + lrTop[e]]) lrTop[e] = k;
  }));
  // Sea edges of split countries: the port region (one per edge; a route with no port row uses region 0).
  const nS = seaFrom[n];
  const portOf = new Map();
  ((RB && RB.sea) || []).forEach((row, k) => {
    const [r0, route] = Array.isArray(row) ? row : [];
    const r = okReg(r0, `region sea row ${k}`), i = rCountry[r];
    let ok = false;
    for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) if (seaRoute[e] === route) ok = true;
    if (!ok) bad(`region sea row ${k}: route ${route} does not touch ${countries[i].key}`);
    if (!portOf.has(i * 1e6 + route)) portOf.set(i * 1e6 + route, r);
  });
  const srFrom = new Int32Array(nS + 1), srL = [];
  for (let i = 0; i < n; i++) for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) {
    if (split[i]) { const p = portOf.get(i * 1e6 + seaRoute[e]); srL.push(p == null ? rFirst[i] : p); }
    srFrom[e + 1] = srFrom[e] + (split[i] ? 1 : 0);
  }
  const srReg = Int32Array.from(srL);
  // Reverse edges (arrivals use the destination's own attachments)
  const landRev = new Int32Array(nL).fill(-1), seaRev = new Int32Array(nS).fill(-1);
  for (let i = 0; i < n; i++) {
    for (let e = landFrom[i]; e < landFrom[i + 1]; e++) landRev[e] = findLand(landTo[e], i, landIsLink[e] === 1);
    for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) {
      const j = seaTo[e];
      for (let e2 = seaFrom[j]; e2 < seaFrom[j + 1]; e2++) if (seaTo[e2] === i && seaRoute[e2] === seaRoute[e]) { seaRev[e] = e2; break; }
    }
  }
  const airIn = new Uint8Array(n);
  for (let e = 0; e < airTo.length; e++) airIn[airTo[e]] = 1;
  // Default patient-zero region (package 4 fix, SPEC §2.2.6): the region holding the country's busiest airport (largest
  // paxM; airports marked `domestic` only when the country has no other; ties: the earlier region), region 0 when no
  // region lists an airport. −1 for a one-pool country.
  const rDefault = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    if (!split[i]) continue;
    let bestR = rFirst[i], bestPax = -1, bestRank = -1;
    for (let r = rFirst[i]; r < rFirst[i + 1]; r++) for (const a of rApts[r]) {
      const A = airports[a], pax = Math.max(0, +A.paxM || 0), rank = A.domestic ? 0 : 1;
      if (rank > bestRank || (rank === bestRank && pax > bestPax)) { bestRank = rank; bestPax = pax; bestR = r; }
    }
    rDefault[i] = bestR;
  }
  // International air routes attached to the regions that own the airports (package 4 fix, SPEC §2.8.2). A split
  // country's airport groups are its regions that list an airport (agFrom/agReg CSR, rGroup[r] = the region's index in
  // its country's groups, −1 without an airport); a one-pool country is one group of all its airports. Each air edge e
  // touching a split country carries the block arW[arOff[e] + a·nB + b] = K_ab/Σ K over source group a and destination
  // group b, K_ab = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM) over airports p of a and q of b (the gravity weights of SPEC
  // §2.2.2 split by airport owner), with its row sums adW (departure share of a source group, split sources only) and
  // column sums aaW (arrival share of a destination group, split destinations only). An old-format edge list attaches each
  // edge to the regions owning its fromAirport/toAirport (else by rAirW and rAirIn). A split country none of whose regions
  // lists an airport (not the case in the shipped data) makes every region a group: its blocks then have no gravity weight
  // and fall back to rAirW and rAirIn, which are population shares there, so its air flows go by people and stay exact.
  const agFrom = new Int32Array(n + 1), rGroup = new Int32Array(nR).fill(-1), agL = [];
  for (let i = 0; i < n; i++) {
    if (split[i]) {
      for (let r = rFirst[i]; r < rFirst[i + 1]; r++) if (rApts[r].length > 0) { rGroup[r] = agL.length - agFrom[i]; agL.push(r); }
      if (agL.length === agFrom[i]) for (let r = rFirst[i]; r < rFirst[i + 1]; r++) { rGroup[r] = agL.length - agFrom[i]; agL.push(r); }
    }
    agFrom[i + 1] = agL.length;
  }
  const agReg = Int32Array.from(agL);
  const aptsOf = Array.from({length: n}, () => []);
  airports.forEach((a, k) => { if (a.country >= 0 && a.country < n) aptsOf[a.country].push(k); });
  const groupApts = (i, a) => (split[i] ? rApts[agReg[agFrom[i] + a]] : aptsOf[i]);
  const nG = (i) => (split[i] ? agFrom[i + 1] - agFrom[i] : 1);
  const nA = airTo.length;
  const airSrc = new Int32Array(nA);
  for (let i = 0; i < n; i++) for (let e = airFrom[i]; e < airFrom[i + 1]; e++) airSrc[e] = i;
  const arOff = new Int32Array(nA + 1), adOff = new Int32Array(nA + 1), aaOff = new Int32Array(nA + 1);
  for (let e = 0; e < nA; e++) {
    const i = airSrc[e], j = airTo[e], on = split[i] || split[j];
    arOff[e + 1] = arOff[e] + (on ? nG(i) * nG(j) : 0);
    adOff[e + 1] = adOff[e] + (split[i] ? nG(i) : 0);
    aaOff[e + 1] = aaOff[e] + (split[j] ? nG(j) : 0);
  }
  const arW = new Float64Array(arOff[nA]), adW = new Float64Array(adOff[nA]), aaW = new Float64Array(aaOff[nA]);
  // each block cell's busiest airport pair (flight records name it), preferring airports with international flights
  const arP = new Int32Array(arOff[nA]).fill(-1), arQ = new Int32Array(arOff[nA]).fill(-1);
  const cellBest = (A, B, k) => {
    let best = -1, bestRank = -1;
    for (const p of A) {
      const PA = airports[p];
      for (const q of B) {
        const QB = airports[q];
        const kk = (PA.paxM * QB.paxM) / (haversineKm(PA.lat, PA.lon, QB.lat, QB.lon) + K.AIR_D0_KM);
        const rank = PA.domestic || QB.domestic ? 0 : 1;
        if (rank > bestRank || (rank === bestRank && kk > best)) { bestRank = rank; best = kk; arP[k] = p; arQ[k] = q; }
      }
    }
  };
  const aTop = new Int32Array(nA).fill(-1); // the destination group with the largest arrival share (continuous records)
  const sharesOf = (i, wR) => { // fallback shares over the groups of i from a per-region weight (rAirW or rAirIn)
    const m = nG(i), out = new Float64Array(m);
    if (!split[i]) { out[0] = 1; return out; }
    let t = 0;
    for (let a = 0; a < m; a++) { out[a] = wR[agReg[agFrom[i] + a]]; t += out[a]; }
    for (let a = 0; a < m; a++) out[a] = t > 0 ? out[a] / t : 1 / m;
    return out;
  };
  const done = new Map(); // unordered country pair -> the edge whose block was computed (the reverse edge transposes it)
  for (let e = 0; e < nA; e++) {
    const i = airSrc[e], j = airTo[e];
    if (!(split[i] || split[j])) continue;
    const mi = nG(i), mj = nG(j), o = arOff[e];
    if (legacy) {
      const own = (apt, c) => (apt >= 0 && split[c] && airports[apt] && aptRegion[apt] >= 0 && rGroup[aptRegion[apt]] >= 0 ? rGroup[aptRegion[apt]] : -1);
      const fa = own(airFromApt[e], i), ta = own(airToApt[e], j);
      const ri = fa >= 0 ? null : sharesOf(i, rAirW), rj = ta >= 0 ? null : sharesOf(j, rAirIn);
      for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) {
        arW[o + a * mj + b] = (ri ? ri[a] : (a === fa ? 1 : 0)) * (rj ? rj[b] : (b === ta ? 1 : 0));
        cellBest(groupApts(i, a), groupApts(j, b), o + a * mj + b);
      }
    } else {
      const pk = Math.min(i, j) * n + Math.max(i, j), e2 = done.get(pk);
      if (e2 != null) { // the reverse edge: transpose its block
        const o2 = arOff[e2];
        for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) {
          const k = o + a * mj + b, k2 = o2 + b * mi + a;
          arW[k] = arW[k2]; arP[k] = arQ[k2]; arQ[k] = arP[k2];
        }
      } else {
        let tot = 0;
        for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) {
          let kk = 0, best = -1, bestRank = -1;
          const c = o + a * mj + b;
          for (const p of groupApts(i, a)) {
            const A = airports[p];
            for (const q of groupApts(j, b)) {
              const B = airports[q];
              const k1 = (A.paxM * B.paxM) / (haversineKm(A.lat, A.lon, B.lat, B.lon) + K.AIR_D0_KM);
              kk += k1;
              const rank = A.domestic || B.domestic ? 0 : 1;
              if (rank > bestRank || (rank === bestRank && k1 > best)) { bestRank = rank; best = k1; arP[c] = p; arQ[c] = q; }
            }
          }
          arW[c] = kk; tot += kk;
        }
        if (tot > 0 && Number.isFinite(tot)) for (let k = o; k < o + mi * mj; k++) arW[k] /= tot;
        else { // no weight at all (airports without passengers): the fallback shares
          const ri = sharesOf(i, rAirW), rj = sharesOf(j, rAirIn);
          for (let a = 0; a < mi; a++) for (let b = 0; b < mj; b++) arW[o + a * mj + b] = ri[a] * rj[b];
        }
        done.set(pk, e);
      }
    }
    if (split[i]) for (let a = 0; a < mi; a++) {
      let s = 0;
      for (let b = 0; b < mj; b++) s += arW[o + a * mj + b];
      adW[adOff[e] + a] = s;
    }
    if (split[j]) for (let b = 0; b < mj; b++) {
      let s = 0;
      for (let a = 0; a < mi; a++) s += arW[o + a * mj + b];
      aaW[aaOff[e] + b] = s;
      if (aTop[e] < 0 || s > aaW[aaOff[e] + aTop[e]]) aTop[e] = b;
    }
  }
  // Minor routes (AIR_MINOR_PER_DAY): the flag per route, and per airport group the volume-weighted mean of the minor
  // routes' departure shares (adBar, split sources) and arrival shares (aaBar, split destinations); aaBarTop[j] the
  // destination group with the largest mean arrival share.
  const nGT = agReg.length, aMinor = new Uint8Array(nA), adBar = new Float64Array(nGT), aaBar = new Float64Array(nGT);
  const adBarV = new Float64Array(n), aaBarV = new Float64Array(n), aaBarTop = new Int32Array(n).fill(-1);
  for (let e = 0; e < nA; e++) {
    const i = airSrc[e], j = airTo[e];
    if (!(split[i] || split[j]) || !(airPerDay[e] < AIR_MINOR_PER_DAY)) continue;
    aMinor[e] = 1;
    const v = airPerDay[e];
    if (split[i]) { adBarV[i] += v; for (let a = 0; a < nG(i); a++) adBar[agFrom[i] + a] += v * adW[adOff[e] + a]; }
    if (split[j]) { aaBarV[j] += v; for (let b = 0; b < nG(j); b++) aaBar[agFrom[j] + b] += v * aaW[aaOff[e] + b]; }
  }
  for (let i = 0; i < n; i++) {
    if (!split[i]) continue;
    const g0 = agFrom[i], m = nG(i);
    for (let a = 0; a < m; a++) adBar[g0 + a] = adBarV[i] > 0 ? adBar[g0 + a] / adBarV[i] : 1 / m;
    for (let b = 0; b < m; b++) {
      aaBar[g0 + b] = aaBarV[i] > 0 ? aaBar[g0 + b] / aaBarV[i] : 1 / m;
      if (aaBarTop[i] < 0 || aaBar[g0 + b] > aaBar[g0 + aaBarTop[i]]) aaBarTop[i] = b;
    }
  }
  // Every region needs a way in: an internal edge, an international land or link attachment, a sea route or an airport.
  const way = new Uint8Array(nR);
  for (let r = 0; r < nR; r++) if (riFrom[r + 1] > riFrom[r] || rApts[r].length > 0 || (rAirIn[r] > 0 && airIn[rCountry[r]])) way[r] = 1;
  for (let q = 0; q < lrReg.length; q++) if (lrF[q] > 0) way[lrReg[q]] = 1;
  for (let q = 0; q < srReg.length; q++) way[srReg[q]] = 1;
  for (let r = 0; r < nR; r++) if (!way[r]) bad(`region ${rId[r]} (${rName[r]}) has no way in`);
  // Debit bound (§2.8.6): the worst-case daily share of a region's bitten people and of its zombies that domestic and
  // international movement can take, every daily factor at its maximum; at 0.5 or above a continuous debit could empty a
  // region in one day, so createWorld refuses the data.
  const dbB = new Float64Array(nR), dbZ = new Float64Array(nR);
  for (let r = 0; r < nR; r++) for (let e = riFrom[r]; e < riFrom[r + 1]; e++) { dbB[r] += riG[e] * K.REFUGEE_MULT + riA[e]; dbZ[r] += riZ[e]; }
  for (let i = 0; i < n; i++) {
    if (!split[i]) continue;
    // air: a_er = REG_AIR_MIX + (1 − REG_AIR_MIX)·w_er·pop0_i/pop0_r per route (w_er: the region's departure share)
    let air = 0;
    for (let e = airFrom[i]; e < airFrom[i + 1]; e++) {
      air += airPerDay[e];
      for (let a = 0; a < agFrom[i + 1] - agFrom[i]; a++) {
        const r = agReg[agFrom[i] + a];
        dbB[r] += (1 - K.REG_AIR_MIX) * adW[adOff[e] + a] * airPerDay[e] / rPop0[r];
      }
    }
    for (let r = rFirst[i]; r < rFirst[i + 1]; r++) dbB[r] += K.REG_AIR_MIX * air / pop0[i];
    for (let e = landFrom[i]; e < landFrom[i + 1]; e++) for (let q = lrFrom[e]; q < lrFrom[e + 1]; q++) {
      dbB[lrReg[q]] += K.LAND_E * K.REFUGEE_MULT * landShareE[e] * lrB[q];
      dbZ[lrReg[q]] += K.LAND_Z * landShareZ[e] * (landIsLink[e] ? K.LINK_Z_MULT : 1) * lrB[q];
    }
    for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) {
      const r = srReg[srFrom[e]];
      dbB[r] += K.LAND_E * Math.max(seaShareE[e], seaExShareE[e]) * pop0[i] / rPop0[r];
    }
  }
  const rDebitMax = {bitten: 0, zombies: 0, rBitten: -1, rZombies: -1};
  for (let r = 0; r < nR; r++) {
    if (dbB[r] > rDebitMax.bitten) { rDebitMax.bitten = dbB[r]; rDebitMax.rBitten = r; }
    if (dbZ[r] > rDebitMax.zombies) { rDebitMax.zombies = dbZ[r]; rDebitMax.rZombies = r; }
  }
  if (rDebitMax.bitten >= 0.5) bad(`region ${rId[rDebitMax.rBitten]} can lose ${rDebitMax.bitten.toFixed(3)} of its bitten people in a day (limit 0.5)`);
  if (rDebitMax.zombies >= 0.5) bad(`region ${rId[rDebitMax.rZombies]} can lose ${rDebitMax.zombies.toFixed(3)} of its zombies in a day (limit 0.5)`);
  // Node arrays (§2.1): node k < n is country k, node n + r is region r.
  const N = n + nR;
  const nodeCountry = new Int32Array(N), nodePop0 = new Float64Array(N), nodeHideCap = new Float64Array(N);
  for (let k = 0; k < n; k++) { nodeCountry[k] = k; nodePop0[k] = pop0[k]; nodeHideCap[k] = hideCap[k]; }
  for (let r = 0; r < nR; r++) { nodeCountry[n + r] = rCountry[r]; nodePop0[n + r] = rPop0[r]; nodeHideCap[n + r] = rHideCap[r]; }
  const blendR = [0, 0, 0];
  const rTempAt = (r, doy) => {
    monthBlend(doy, blendR);
    return rTM[r * 12 + blendR[0]] * (1 - blendR[2]) + rTM[r * 12 + blendR[1]] * blendR[2];
  };
  return {nR, N, split, splitCount, rFirst, rCountry, nodeCountry, rName, rId, rPop0, rArea, rUrban, rLat, rLon, rHideCap,
    rTM, rAirW, rAirAcc, rAirIn, rCapital, rThe, riFrom, riTo, riG, riZ, riA, riKm, riD, lrFrom, lrReg, lrF, lrB, srFrom, srReg,
    rDebitMax, rTempAt, rDefault, agFrom, agReg, rGroup, arOff, arW, adOff, adW, aaOff, aaW, arP, arQ, aMinor, adBar, aaBar,
    _aTop: aTop, _aaBarTop: aaBarTop,
    _rApts: rApts, _nodePop0: nodePop0, _nodeHideCap: nodeHideCap, _landRev: landRev, _seaRev: seaRev, _lrTop: lrTop,
    _rTurnCache: new Map()};
}

// Road and domestic-flight turning per internal edge (package 4, SPEC §2.8.1), cached on the world per incubDays:
// by road a trip takes half the centroid distance at REG_ROAD_KMH, and only travellers still bitten at the boundary
// cross (x = (2/incubDays)·(km/2/REG_ROAD_KMH)/24: g2 = e^−x for E2, g1 = e^−x(1 + x) for E1); by air the §2.8.2 law
// (p1, p2, q12) over the centroid distance.
function regionTurn(world, incubDays) {
  const cache = world._rTurnCache;
  let rt = cache.get(incubDays);
  if (rt) return rt;
  const m = world.riTo.length, rho2 = 2 / incubDays;
  const g1 = new Float64Array(m), g2 = new Float64Array(m), p1 = new Float64Array(m), p2 = new Float64Array(m), q12 = new Float64Array(m);
  for (let e = 0; e < m; e++) {
    const km = world.riKm[e];
    const xr = rho2 * (km / 2 / K.REG_ROAD_KMH) / 24, exr = Math.exp(-xr);
    g2[e] = exr; g1[e] = exr * (1 + xr);
    const x = rho2 * (K.FLIGHT_BASE_H + km / K.FLIGHT_KMH) / 24, ex = Math.exp(-x);
    p2[e] = -Math.expm1(-x);
    p1[e] = Math.max(0, p2[e] - x * ex);
    q12[e] = x / (1 + x);
  }
  rt = {g1, g2, p1, p2, q12};
  cache.set(incubDays, rt);
  return rt;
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
  // Realism package 3 (SPEC §2.2.5): point countries (no geometry, drawn as dots) and the world-falls rule set, the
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

  // Monthly climate (SPEC §2.2.1): 12 population-weighted monthly means per country (ZDATA tMonthly). A country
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

  // Air network (SPEC §2.2.2). ZDATA no longer carries one: it is built here from every airport pair. An explicit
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

  // Land coupling (SPEC §2.2.3). B_i is the population living near the i side of the border with j: from ZDATA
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
  // Realism package 2 (SPEC §4.1): optional per-pair openness class, border length, terrain and crossing volume,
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
  // Realism package 3 (SPEC §2.2.3): adding point countries changes no coupling between polygon countries. A polygon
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

  // Border-crossing volumes (realism package 2, SPEC §2.2.3). Per land (non-link) edge e from i to j, with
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

  // Hideout capacity (SPEC §2.1): pop0·(HIDE_BASE + HIDE_RURAL·(1 − urbanPct/100)); 0 for uninhabited countries.
  const hideCap = new Float64Array(n);
  for (let i = 0; i < n; i++) if (inhabited[i]) hideCap[i] = pop0[i] * (K.HIDE_BASE + K.HIDE_RURAL * (1 - (+countries[i].urbanPct || 0) / 100));

  // Sea routes (realism package 3, SPEC §2.2.4): a third edge type from zdata.sea, both directions of every route in a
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
  // Package 4 (SPEC §2.2.6): regions. No national field changes.
  const regions = buildRegions(zdata, {n, countries, airports, idxOf, inhabited, point, pop0, hideCap, intlShare, airFrom, airTo,
    airPerDay, airFromApt, airToApt, legacy: Array.isArray(zdata.air), landFrom, landTo, landIsLink, landShareE, landShareZ,
    seaFrom, seaTo, seaRoute, seaShareE, seaExShareE});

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
    // package 4 (read-only, SPEC §2.2.6): nR regions in N = n + nR nodes; split (1: the country runs as regions),
    // rFirst (CSR: the regions of country i are rFirst[i] … rFirst[i+1] − 1, most populous first), rCountry,
    // nodeCountry; per region rName, rId (Natural Earth adm1_code of the anchor unit), rPop0, rArea (km²), rUrban (urban
    // share in %), rLat, rLon (population centroid), rHideCap, rTM (12 monthly °C), rAirW (airport share), rAirAcc
    // (per-person air access, population-weighted mean 1), rAirIn (share of air arrivals), rCapital, rThe (1: the name
    // takes "the" in running text, regionNameOf); internal edges
    // riFrom/riTo/riG/riZ/riA/riKm/riD; international attachments lrFrom/lrReg/lrF/lrB (per land or link edge) and
    // srFrom/srReg (per sea edge, the port region); rDebitMax (worst-case daily debit shares); rTempAt(r, doy).
    // Package-4 fixes: rDefault (the default patient-zero region of a split country, −1 otherwise); airport groups
    // agFrom/agReg (CSR per country) and rGroup (a region's index among its country's groups, −1 without an airport);
    // per air route touching a split country the block arW (arOff; source group × destination group shares, sum 1) with
    // its busiest airport pairs arP/arQ, row sums adW (adOff, split sources) and column sums aaW (aaOff, split
    // destinations); aMinor (1: under AIR_MINOR_PER_DAY a day) and the minor routes' mean shares adBar, aaBar per group.
    // rAirW, rAirAcc and rAirIn keep their values (a country-level summary; rAirAcc > 0 marks the regions that can fly).
    ...regions,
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
// Package 4 (SPEC §3.3) adds regionsReached, regionsOverrun, regionsFallen (regions stamped so far) and walkers
// (zombies walking between regions, world).
const HIST_KEYS = ["humans","bitten","zombies","dead","newBites","newDeaths","reached","infected","detected","collapsed","fallen","cleared","hidden",
  "announced","denying","fallenRule","regionsReached","regionsOverrun","regionsFallen","walkers"];
// Node arrays (package 4, SPEC §2.1): sim[NODE_KEYS[k]] holds compartment STATE_F64[k] of every node.
const NODE_KEYS = ["_nS","_nE1","_nE2","_nZ","_nC","_nX","_nR"];
const STATE_F64 = ["S","E1","E2","Z","C","X","R"];
const BEHAVIOUR_KEYS = ["A","D","F","fatigue","learn","K","cordon"];
const STATE_U8 = ["mode","status","flags","via"];
const STATE_I16 = ["firstDay","detectDay","lockDay","collapseDay","fallDay","airDay","borderDay","source","viaFromAirport","viaToAirport",
  "announceDay"];
const MILESTONES = [[1e3, "1 thousand"], [1e6, "1 million"], [1e8, "100 million"], [1e9, "1 billion"]];
const OV_CODE = {auto: 0, closed: 1, open: 2};
const OV_NAME = ["auto", "closed", "open"];

function Sim() {}
// Package 5 (SPEC §7.3): state and history are created with all their keys at once, in the order v6's loops added
// them (STATE_F64, STATE_U8, STATE_I16; HIST_KEYS), so V8 keeps them as fast objects; keys, order and values are unchanged.
function stateSkeleton() {
  return {S: null, E1: null, E2: null, Z: null, C: null, X: null, R: null, mode: null, status: null, flags: null, via: null,
    firstDay: null, detectDay: null, lockDay: null, collapseDay: null, fallDay: null, airDay: null, borderDay: null, source: null,
    viaFromAirport: null, viaToAirport: null, announceDay: null};
}
function historySkeleton() {
  return {humans: null, bitten: null, zombies: null, dead: null, newBites: null, newDeaths: null, reached: null, infected: null,
    detected: null, collapsed: null, fallen: null, cleared: null, hidden: null, announced: null, denying: null, fallenRule: null,
    regionsReached: null, regionsOverrun: null, regionsFallen: null, walkers: null};
}

function createSim(world, params, seed, opts) {
  if (!world || !world.keyToIndex) throw new Error("ZSim.createSim: a world from ZSim.createWorld is required");
  if (seed === undefined || seed === null) seed = 1;
  opts = opts || {};
  const n = world.n;
  const s = new Sim();
  s.world = world;
  s.seed = (+seed) >>> 0;
  s.params = params && params.model === "pathogen" ? PATHOGEN.clamp(params) : clampParams(params);
  s.day = 0;
  s.n = n;
  // Package 4 (SPEC §2.1): N = n + nR nodes. With regions off (params.regions false) the region nodes stay empty and
  // every country node is a pool: the v5 engine.
  const nR = world.nR || 0, N = n + nR;
  s.N = N;
  s._regOn = nR > 0 && s.params.regions;
  if (s.params.model === "pathogen") s._pg = 1;
  for (const k of NODE_KEYS) s[k] = new Float64Array(N);
  if (s._pg) pgAlloc(s, world, opts);
  s._nMode = new Uint8Array(N).fill(1);
  for (let i = 0; i < n; i++) s._nS[i] = world.pop0[i];
  if (s._regOn) for (let r = 0; r < nR; r++) s._nS[n + r] = world.rPop0[r];
  if (s._pg) pgAtRisk(s);
  const st = stateSkeleton();
  for (const k of STATE_F64) st[k] = null;   // views, set by _views()
  for (const k of STATE_U8) st[k] = k === "mode" ? null : new Uint8Array(n);
  for (const k of STATE_I16) st[k] = new Int16Array(n).fill(-1);
  s.state = st;
  s._views();
  for (let i = 0; i < n; i++) st.status[i] = world.inhabited[i] ? CLEAN : UNINHABITED;
  s.globalAlertDay = -1;
  s.events = [];
  s.flights = [];
  s.outcome = null;
  s.overrides = new Map();
  const T = s.params.maxDays + 1;
  s.history = historySkeleton();
  for (const k of HIST_KEYS) s.history[k] = new Float64Array(T);
  s.hist = opts.history === false ? null : {
    S: new Float32Array(T * n), E: new Float32Array(T * n), Z: new Float32Array(T * n), D: new Float32Array(T * n),
    status: new Uint8Array(T * n), flags: new Uint8Array(T * n), R: new Float32Array(T * n),
    // package 4 (SPEC §3.3): each region's zombies and open people (S+E1+E2) at the end of each day, index day·nR + r;
    // null without regions
    rZ: s._regOn ? new Float32Array(T * nR) : null, rO: s._regOn ? new Float32Array(T * nR) : null
  };
  // Realism package 2 (SPEC §2.7.4): people's behaviour per country, live and read-only for callers. A awareness
  // (smoothed attacks per head per day), D fear-days, F the fear level the latest step used, fatigue, learn (the α
  // factor the latest step used), K zombies destroyed, cordon (the cordon strength the latest step used).
  const beh = {};
  for (const k of BEHAVIOUR_KEYS) beh[k] = new Float64Array(n);
  beh.fatigue.fill(1);
  for (let i = 0; i < n; i++) beh.learn[i] = world.inhabited[i] ? K.LEARN_START : 1;
  s.behaviour = beh;
  s.landFlowE = new Float64Array(world.landFrom[n]); // cumulative bitten land movers per land/link edge (SPEC §2.8.4)
  // cumulative bitten movers per sea edge (SPEC §2.8.5); a ZDATA without sea routes gives an empty array
  s.seaFlowE = new Float64Array(world.seaFrom ? world.seaFrom[n] : 0);
  s.endedAt = null;                                   // {type, day} of the outcome under params.runOn (SPEC §2.10)
  // internals
  s._rng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._rng[i] = hash32(s.seed, i);
  // Air-travel streams, one per source country (hash32(seed, n + i)): every air draw out of i (how many fly, where,
  // who turns in flight, who is contained on landing) uses stream n + i, so travel never reshuffles local epidemics.
  s._arng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._arng[i] = hash32(s.seed, n + i);
  s._tp = s._pg ? pgTurn(world) : turnProbs(world, s.params.incubDays);  // per-air-edge in-flight turning probabilities (shared, read-only)
  s._air = s._pg ? pgAir(world) : airData(world, s.params.incubDays);   // package 5: the same, interleaved with each edge's volume (shared)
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
  // Realism package 2 event flags (SPEC §3): top-level typed arrays, so clone() copies them.
  s._hideEp = new Uint8Array(n);      // 0 idle, 1 release flagged today, 2 `reemerged` sent (episode open)
  s._relR = new Float64Array(n);      // hiders before the release that opened the episode
  s._fearSent = new Uint8Array(n);    // 1: `fear` sent (reset by `cleared`)
  s._learnSent = new Uint8Array(n);   // 1: `learned` sent (once per run)
  // Realism package 3 (SPEC §2.6.2): the planned announcement day of a denying country (-1 when none is pending), and
  // each country's observation stream (hash32(seed, 2n + i)): announcement delays, leaks and imported-case checks.
  s._annAt = new Int16Array(n).fill(-1);
  s._orng = new Uint32Array(n);
  for (let i = 0; i < n; i++) s._orng[i] = hash32(s.seed, 2 * n + i);
  // Package 4 (SPEC §2.9, §2.11): region stamps (day, −1 until set) and the way each region was first reached
  // (an index into VIA); streams: region local streams hash32(seed, 3n + r), each country's domestic stream
  // hash32(seed, 3n + nR + i) (domestic movement and the rounding after travel) and allocation stream
  // hash32(seed, 4n + nR + i) (which regions pay international departures and which receive arrivals); zombies walking
  // between regions by destination region and arrival slot (day mod (REG_DELAY_MAX + 1)), and per country; the
  // lastRegion once-flags.
  s.rFirstDay = new Int16Array(nR).fill(-1);
  s.rOverDay = new Int16Array(nR).fill(-1);
  s.rFallDay = new Int16Array(nR).fill(-1);
  s.rVia = new Uint8Array(nR);
  s._rrng = new Uint32Array(nR);
  for (let r = 0; r < nR; r++) s._rrng[r] = hash32(s.seed, 3 * n + r);
  s._drng = new Uint32Array(n);
  s._grng = new Uint32Array(n);
  for (let i = 0; i < n; i++) { s._drng[i] = hash32(s.seed, 3 * n + nR + i); s._grng[i] = hash32(s.seed, 4 * n + nR + i); }
  s._trZ = new Float64Array(nR * (K.REG_DELAY_MAX + 1));
  s._trN = new Float64Array(n);
  s._lastR = new Uint8Array(n);
  s._hidingSent = 0;                  // 1: world `hiding` milestone sent
  s._milestones = 0;
  s._crossover = false;
  s._anyDetected = false;
  s._zPeak = 0;
  s._zPeakDay = 0;
  s._patientZero = null;
  s._nb = 0; s._nd = 0;
  s._ring = [];
  // Package 9 (SPEC §2.13): each government's own count of its outbreak (_knowStep), kept only when responses and the
  // hidden ownFigures hook are both on ("kOn"). Neither flag can change mid-run (setParams takes PARAM_META's response
  // levers only), so with either off none of these members exists. Top-level typed arrays, so clone() copies them: the
  // active cases E1+E2+Z by day mod REPORT.RING; reports so far; the latest report's day, data day, ramp start and
  // active figure; contact lost at this and at the previous sample; per country the report hash, weekday offset, case
  // lag and case-share base (ZOfficial's, src/official.js); the report martial law was last scheduled on; the day of
  // the latest sample (−1: none yet).
  if (s.params.responses && s.params.ownFigures) {
    s._knRing = new Float64Array(REPORT.RING * n);
    s._knN = new Int32Array(n);
    s._knPub = new Int16Array(n).fill(-1);
    s._knAsOf = new Int16Array(n).fill(-1);
    s._knT0 = new Int16Array(n).fill(-1);
    s._knAct = new Float64Array(n);
    s._knDown = new Uint8Array(n);
    s._knDownPrev = new Uint8Array(n);
    s._knSeed = new Uint32Array(n);
    s._knOff = new Uint8Array(n);
    s._knLag = new Int16Array(n);
    s._knBase = new Float64Array(n);
    s._knLockPub = new Int16Array(n).fill(-1);
    s._knLockAsOf = new Int16Array(n).fill(-1);
    s._knLockAct = new Float64Array(n);
    s._knLast = -1;
    const kb = hash32(s.seed >>> 0, REPORT.SALT), gov = world.gov, health = world.health;
    for (let i = 0; i < n; i++) {
      const h = hash32(kb, i);
      s._knSeed[i] = h;
      s._knOff[i] = h % REPORT.CADENCE;
      s._knLag[i] = Math.round(REPORT.LAG_MIN + (REPORT.LAG_MAX - REPORT.LAG_MIN) * (1 - gov[i]));
      s._knBase[i] = REPORT.A_LO + (REPORT.A_HI - REPORT.A_LO) * Math.pow(health[i], REPORT.A_POW);
    }
  }
  s._allocScratch();
  s._writeRow();
  return s;
}

// Views of the node arrays (package 4, SPEC §2.1): state.S … R and .mode are nodes 0 … n−1, rstate nodes n … N−1.
Sim.prototype._views = function () {
  const n = this.n, N = this.N, st = this.state, rs = {};
  STATE_F64.forEach((k, j) => { st[k] = this[NODE_KEYS[j]].subarray(0, n); rs[k] = this[NODE_KEYS[j]].subarray(n, N); });
  st.mode = this._nMode.subarray(0, n);
  rs.mode = this._nMode.subarray(n, N);
  this.rstate = rs;
};

Sim.prototype._allocScratch = function () {
  const n = this.n, w = this.world, cap = K.FLIGHTS_PER_DAY_CAP, N = this.N, nR = N - n;
  this._T = new Float64Array(N); this._cold = new Float64Array(N); this._r = new Float64Array(n);
  // package 4: per-region deltas and amounts taken today (domestic and international), pooled continuous air arrivals
  // per country, per-region arrival bookkeeping for the region stamps (mass delivered by kind of VIA, the largest
  // integer delivery's source), the national zombies at the start of the day, and buffers for splitting draws
  this._rdE1 = new Float64Array(nR); this._rdE2 = new Float64Array(nR); this._rdZ = new Float64Array(nR); this._rdX = new Float64Array(nR);
  this._tE1 = new Float64Array(nR); this._tE2 = new Float64Array(nR); this._tZ = new Float64Array(nR);
  this._aqE1 = new Float64Array(n); this._aqE2 = new Float64Array(n); this._aqZ = new Float64Array(n); this._aqX = new Float64Array(n);
  this._rvSum = new Float64Array(nR * 9); this._rvMax = new Float64Array(nR * 9); this._rvFrom = new Int32Array(nR * 9);
  this._rGive = new Float64Array(nR); this._effB = new Float64Array(3);
  // the national rates and accumulators handed to _pool (one object of fixed shape)
  this._lc = {nb: 0, nd: 0, att: 0, kill: 0, alpha: 0, sigma: 0, Zcap: 0, pE: 0, shE: 0, pC: 0, shCZ: 0, qi: 0,
    phi: 0, h: 0, nSub: 0, dt: 0};
  let maxOut = 1;
  if (nR > 0) for (let r = 0; r < nR; r++) maxOut = Math.max(maxOut, w.riFrom[r + 1] - w.riFrom[r]);
  this._wBuf = new Float64Array(maxOut); this._kBuf = new Int32Array(maxOut); this._kBuf2 = new Int32Array(maxOut);
  this._hFR = new Int32Array(cap); this._hTR = new Int32Array(cap); this._hDG = new Int32Array(cap);
  // package 4 airport fix (SPEC §2.8.2), per airport group of a split source: Σ pdi·w over its continuous routes (accA)
  // and the prevalences E1/pop0, E2/pop0 (gX1, gX2; 0 when none); per destination group the sums of a split-to-split
  // route (gY1, gY2); per region Σ pdi·w (accR) and a route's access (wDep); continuous air arrivals per group (aqG)
  let maxG = 1;
  if (nR > 0) for (let i = 0; i < n; i++) maxG = Math.max(maxG, w.agFrom[i + 1] - w.agFrom[i]);
  this._accA = new Float64Array(maxG); this._gX1 = new Float64Array(maxG); this._gX2 = new Float64Array(maxG);
  this._gY1 = new Float64Array(maxG); this._gY2 = new Float64Array(maxG);
  this._accR = new Float64Array(nR); this._wDep = new Float64Array(nR);
  this._aqG = new Float64Array(4 * (nR > 0 ? w.agReg.length : 0)); // per airport group: E1, E2, Z, X
  this._dE1 = new Float64Array(n); this._dE2 = new Float64Array(n); this._dZ = new Float64Array(n); this._dX = new Float64Array(n);
  this._aF = new Float64Array(n); this._inF = new Float64Array(n); this._pcA = new Float64Array(n); this._watch = new Uint8Array(n);
  this._zfTot = new Float64Array(n); this._zfCont = new Float64Array(n); this._zfBest = new Float64Array(n);
  this._zfEdge = new Int32Array(n); this._zfFrom = new Int32Array(n); this._preStatus = new Uint8Array(n);
  // imported-case checks (SPEC §2.6.2): today's still-bitten air arrivals per country, the edge that brought the most
  // of them, and that edge's count
  this._impA = new Float64Array(n); this._impEdge = new Int32Array(n); this._impMax = new Float64Array(n);
  let maxDeg = 1;
  for (let i = 0; i < n; i++) maxDeg = Math.max(maxDeg, w.airFrom[i + 1] - w.airFrom[i]);
  this._rateBuf = new Float64Array(maxDeg); this._edgeBuf = new Int32Array(maxDeg); this._cntBuf = new Int32Array(maxDeg);
  this._mq = new Float64Array(4 * n); // package 4 airport fix: continuous arrivals of minor routes per country (E1, E2, Z, X)
  // Flight-record selection: a min-heap of the day's largest non-seeding moves (slot data + heap of slot ids).
  this._hp = new Int32Array(cap); this._hFrom = new Int32Array(cap); this._hTo = new Int32Array(cap); this._hEdge = new Int32Array(cap);
  this._hMode = new Uint8Array(cap); this._hOrd = new Int32Array(cap);
  this._hCount = new Float64Array(cap); this._hZ = new Float64Array(cap); this._hC = new Float64Array(cap);
  // package 5 (SPEC §7.3), shared by the step's phases: the day's seeding records, the heap's size and the moves'
  // order number; the source's amounts taken today (E1, E2, Z); the destination factors of 5b (dPack, 4 per country);
  // the scalars handed between phases as machine doubles (sc, indexed by the SC_ names); a pool's doubles (pp); a split
  // source's airport groups holding bitten people (infA); the flight list's sort buffer; today's row of the climate tables
  this._seeded = []; this._hSize = 0; this._ord = 0;
  this._tk = new Float64Array(3); this._dPack = new Float64Array(4 * n); this._sc = new Float64Array(SC_N);
  this._pp = new Float64Array(4); this._infA = new Int32Array(maxG); this._hSort = new Int32Array(cap); this._rot = 0;
};

// Package 5: the slots of sim._sc, scalars handed between the step's phases as machine doubles (never as tagged
// arguments, which V8 boxes): the air loops' inputs (cI, ae1, ae2, rb1, rb2, mx, Ei) and sums (Rd, sc, sm1, sm2, minP),
// the integer draws' λ inputs (aEi, p0i), today's smallest and largest inF, and the day's in-flight turning count.
const SC_CI = 0, SC_AE1 = 1, SC_AE2 = 2, SC_RB1 = 3, SC_RB2 = 4, SC_MX = 5, SC_EI = 6, SC_RD = 7, SC_SC = 8, SC_SM1 = 9,
  SC_SM2 = 10, SC_MINP = 11, SC_AEI = 12, SC_P0I = 13, SC_FMIN = 14, SC_FMAX = 15, SC_TURNED = 16, SC_N = 17;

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
// Package 5 (SPEC §7.3): a private copy of the air edges' daily data in another layout, cached on the world per
// incubDays (world._airData; built on the first createSim for a world and strain, never in createWorld) and shared by
// clones: pack holds [airPerDay, p1, p2, q12] for each edge, one interleaved array (the destination stays in airTo, an
// Int32Array); sum and min, per source, the Σ airPerDay over its routes and the smallest airPerDay (the discrete-source
// bound of discreteAirZero).
function airData(world, incubDays) {
  const cache = world._airData || (world._airData = new Map());
  let ad = cache.get(incubDays);
  if (ad) return ad;
  const n = world.n, m = world.airTo.length, af = world.airFrom, pd = world.airPerDay, to = world.airTo;
  let sum, min;
  const first = cache.values().next();
  if (!first.done) { sum = first.value.sum; min = first.value.min; }
  else {
    sum = new Float64Array(n); min = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let t = 0, mn = Infinity;
      for (let e = af[i]; e < af[i + 1]; e++) { t += pd[e]; if (pd[e] < mn) mn = pd[e]; }
      sum[i] = t; min[i] = mn;
    }
  }
  const tp = turnProbs(world, incubDays), pack = new Float64Array(4 * m);
  for (let e = 0, o = 0; e < m; e++, o += 4) { pack[o] = pd[e]; pack[o + 1] = tp.p1[e]; pack[o + 2] = tp.p2[e]; pack[o + 3] = tp.q12[e]; }
  ad = {pack, sum, min};
  cache.set(incubDays, ad);
  return ad;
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

// ---------------------------------------------------------------- announcements (realism package 3, SPEC §2.6.2)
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
    } else text = this._pg ? `Reports from hospitals in ${this._name(i)} spread online; the government admits its outbreak` : `Video of attacks in ${this._name(i)} spreads online; the government admits its outbreak`;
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
    this._emit("coverup", i, this._pg ? `Officials in ${this._name(i)} deny reports of an unusual illness` : `Officials in ${this._name(i)} deny reports of attacks`, this.world.pop0[i] >= 5e7 ? 40 : 20,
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

// Package 5 (SPEC §7.3): per-world tables of what depends only on the day of the year (and, for cold, on the strain's
// cold tolerance): every node's temperature T, the rot law's factor 2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C), and
// the cold factor 1 − 0.85·(1 − coldTol)/(1 + e^(T/3)). A row (one day of the year, every node) is filled on first use,
// with the operations of the v6 daily loops; the world keeps the tables (world._clim), so later days and runs reuse them.
function climRows(w, doy, coldTol) {
  const N = w.n + (w.nR || 0);
  let C = w._clim;
  if (!C) C = w._clim = {N, T: new Float64Array(365 * N), rot: new Float64Array(365 * N), done: new Uint8Array(365), cold: new Map()};
  const o = doy * N;
  if (!C.done[doy]) {
    const n = w.n, T = C.T, rot = C.rot, tM = w.tMonthly, hasTM = w.hasTM, rTM = w.rTM;
    const cosS = Math.cos(2 * Math.PI * (doy - 15) / 365);
    monthBlend(doy, BLEND);
    const m0 = BLEND[0], m1 = BLEND[1], fm = BLEND[2];
    for (let i = 0; i < n; i++)
      T[o + i] = hasTM[i] ? tM[i * 12 + m0] * (1 - fm) + tM[i * 12 + m1] * fm : w.tempC[i] - w.amp[i] * w.latSign[i] * cosS;
    for (let r = 0; r < N - n; r++) T[o + n + r] = rTM[r * 12 + m0] * (1 - fm) + rTM[r * 12 + m1] * fm;
    for (let k = 0; k < N; k++) rot[o + k] = Math.pow(2, (Math.max(T[o + k], K.ROT_FLOOR_C) - K.ROT_REF_C) / K.ROT_STEP_C);
    C.done[doy] = 1;
  }
  let cd = C.cold.get(coldTol);
  if (!cd) { cd = {v: new Float64Array(365 * N), done: new Uint8Array(365)}; C.cold.set(coldTol, cd); }
  if (!cd.done[doy]) {
    const T = C.T, v = cd.v;
    for (let k = 0; k < N; k++) v[o + k] = 1 - 0.85 * (1 - coldTol) / (1 + Math.exp(T[o + k] / 3));
    cd.done[doy] = 1;
  }
  return cd.v;
}

Sim.prototype._startDoy = function () { return MONTH_START[this.params.startMonth - 1]; };
Sim.prototype._tempAt = function (i, day) { return this.world.tempAt(i, (this._startDoy() + day) % 365); };
Sim.prototype._readiness = function (i, day) {
  const g = this.globalAlertDay;
  if (!this.params.responses || g < 0 || !(day > g)) return 0;
  return 1 - Math.exp(-(day - g) * (0.2 + this.world.gov[i]) / K.PREP_DAYS);
};
function ramp(t0, day) { return (t0 >= 0 && day >= t0) ? 1 - Math.exp(-(day - t0) / 3) : 0; }
// Package 5 (SPEC §7.3): ramp's values by whole days since t0, 1 − e^(−d/3), computed once (the same operations on the
// same operands: d = day − t0 is an integer either way)
let RAMP = new Float64Array(0);
function rampAt(t0, day) {
  if (!(t0 >= 0 && day >= t0)) return 0;
  const d = day - t0;
  if (d >= RAMP.length) {
    const t = new Float64Array(Math.max(d + 1, 2 * RAMP.length, 256));
    t.set(RAMP);
    for (let k = RAMP.length; k < t.length; k++) t[k] = 1 - Math.exp(-k / 3);
    RAMP = t;
  }
  return RAMP[d];
}

Sim.prototype.monthOf = function (day) {
  const doy = ((this._startDoy() + (day | 0)) % 365 + 365) % 365;
  for (let m = 0; m < 12; m++) if (doy < MONTH_START[m + 1]) return m;
  return 11;
};

// The region of country i that opts.region names (package 4, SPEC §3.3): an index into the country's regions (0 is
// the most populous) or a region name (exact, case-insensitive); by default (undefined or null) world.rDefault[i], the
// region holding the country's busiest airport. Returns the global region index, or −1 for a one-pool country (or any
// country while regions are off), where only 0 or undefined is accepted. Throws otherwise.
Sim.prototype._regionOf = function (i, region, what) {
  const w = this.world;
  const sp = this._regOn && w.split[i] === 1;
  if (!sp) {
    // a split country run with regions off also accepts its default region's index (what decode returns for a Z2 code)
    if (region === undefined || region === null || region === 0 || (w.split[i] === 1 && region === defaultRegionIndex(w, i))) return -1;
    throw new Error(`ZSim.${what}: ${w.countries[i].key} is one pool; region ${region} does not exist`);
  }
  const r0 = w.rFirst[i], k = w.rFirst[i + 1] - r0;
  if (region === undefined || region === null) return w.rDefault[i] >= r0 ? w.rDefault[i] : r0;
  if (typeof region === "number") {
    if (Number.isInteger(region) && region >= 0 && region < k) return r0 + region;
    throw new Error(`ZSim.${what}: ${w.countries[i].key} has regions 0-${k - 1}, not ${region}`);
  }
  if (typeof region === "string") {
    const want = region.toLowerCase();
    for (let r = r0; r < r0 + k; r++) if (w.rName[r].toLowerCase() === want) return r;
  }
  throw new Error(`ZSim.${what}: ${w.countries[i].key} has no region ${region}`);
};

Sim.prototype.seedOutbreak = function (key, count, opts) {
  const i = this._idx(key, "seedOutbreak");
  const rg = this._regionOf(i, opts && opts.region, "seedOutbreak");
  if (this.outcome) return this; // a finished run is read-only
  const st = this.state;
  // the pool that takes the bites: the country, or (split) the chosen region
  const node = rg >= 0 ? this.n + rg : i;
  const nS = this._nS, nE1 = this._nE1;
  // Nobody left in the open to bite (a fallen or empty country): nothing to seed, and S never goes negative.
  if (!(nS[node] >= 1)) return this;
  let k = count === undefined ? 5 : Math.round(+count);
  if (!Number.isFinite(k)) k = 5;
  k = Math.max(1, Math.min(1000, k, Math.floor(nS[node])));
  if (rg >= 0) {
    nS[node] -= k; nE1[node] += k;
    this._sumCountry(i);
    if (this.rFirstDay[rg] < 0) { this.rFirstDay[rg] = this.day; this.rVia[rg] = 1; }
  } else {
    st.S[i] -= k;
    st.E1[i] += k;
  }
  if (st.status[i] === CLEAN) { st.status[i] = HIDDEN; this._arrDay[i] = this.day; }
  else if (st.status[i] === CLEARED) {
    // As the arrival sweep does: a government that detected an earlier outbreak knows at once, and one that never
    // admitted it plans an announcement again (realism package 3, SPEC §2.6.2).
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
  const where = rg >= 0 ? `${regionNameOf(this.world, rg)}, ${this._name(i, BARE)}` : this._name(i);
  this._emit("outbreak", i, this._pg ? `First infections: ${k} people infected in ${where}` : `Patient zero: ${k} people bitten in ${where}`, 90, {n: k, region: rg});
  this._writeRow();
  this._knowStep(this.day); // package 9: the governments' counts re-sample the day (a no-op unless kOn)
  return this;
};

// A split country's node holds the sums of its regions (zombies in transit included in Z) and its mode is 1 exactly
// when every region is discrete (package 4, SPEC §2.1, §2.8.6).
Sim.prototype._sumCountry = function (i) {
  const w = this.world, n = this.n, r0 = w.rFirst[i], r1 = w.rFirst[i + 1];
  const S = this._nS, E1 = this._nE1, E2 = this._nE2, Z = this._nZ, C = this._nC, X = this._nX, R = this._nR, mode = this._nMode;
  let sS = 0, s1 = 0, s2 = 0, sZ = 0, sC = 0, sX = 0, sR = 0, allD = 1;
  for (let r = r0; r < r1; r++) {
    const k = n + r;
    sS += S[k]; s1 += E1[k]; s2 += E2[k]; sZ += Z[k]; sC += C[k]; sX += X[k]; sR += R[k];
    if (mode[k] !== 1) allD = 0;
  }
  S[i] = sS; E1[i] = s1; E2[i] = s2; Z[i] = sZ + this._trN[i]; C[i] = sC; X[i] = sX; R[i] = sR; mode[i] = allD;
  if (this._pg) pgSumCountry(this, i, r0, r1);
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

// One well-mixed pool for one day (SPEC §2.7.1, §2.7.3): node k, a one-pool country or a
// region. Hiding and breaches, the sub-steps and the mode switch, with the node's own β (its cold) and μ (its
// temperature), people (density floor, the S/pop0 factor) and hideout capacity, and its country's rates in L (α, σ,
// Zcap, the stage probabilities, q); β, μ, M0 and zO in this._pp (package 5). M0: the node's outbreak mass at the
// start. zO: the country's other zombies (its other regions and its walkers in transit at the start of the day; 0 for a
// one-pool country), on which capture saturates with the node's own. Draws on stream rsA[rsI]. Adds to L.nb, L.nd (world totals, in node order) and L.att,
// L.kill (the country's). For a one-pool country this is the v5 loop body, operation for operation.
Sim.prototype._pool = function (k, rsA, rsI, L) {
  // package 5: the node's doubles arrive as machine values in this._pp (M0, zO, β, μ), not as tagged arguments
  const pp = this._pp, M0 = pp[0], zO = pp[1], beta = pp[2], mu = pp[3];
  const S = this._nS, E1 = this._nE1, E2 = this._nE2, Z = this._nZ, C = this._nC, X = this._nX, R = this._nR, mode = this._nMode;
  const p0 = this.world._nodePop0[k], pFloor = K.DENS_FLOOR * p0, capR = this.world._nodeHideCap[k];
  const alpha = L.alpha, sigma = L.sigma, Zcap = L.Zcap, pE = L.pE, shE = L.shE, pC = L.pC, shCZ = L.shCZ, qi = L.qi;
  const phi = L.phi, h = L.h, nSub = L.nSub, dt = L.dt;
  let nb = L.nb, nd = L.nd, att = L.att, kill = L.kill;
  if (mode[k] === 1 && M0 > K.DISC_EXIT) mode[k] = 0;
  let s_ = S[k], e1 = E1[k], e2 = E2[k], z = Z[k], cc = C[k], x = X[k], rr = R[k];
  // 4.4 hiding and breaches, with zp = Z/Pd from the state after coming out
  {
    const Pq = s_ + e1 + e2 + z, zp = z / (Pq > pFloor ? Pq : pFloor);
    const dv = (zp - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO), drive = dv < 0 ? 0 : (dv > 1 ? 1 : dv);
    if (drive > 0 && rr < capR && s_ > 0) {
      let into = (capR - rr) * -Math.expm1(-K.HIDE_RATE * drive);
      if (into > s_) into = s_;
      s_ -= into; rr += into;
    }
    const rb = beta * K.HIDE_EPS * zp;
    if (rr > 0 && rb > 0) {
      if (mode[k] === 1) {
        let kb = poisson(rsA, rsI, rr * -Math.expm1(-rb));
        const fR = Math.floor(rr);
        if (kb > fR) kb = fR;
        const kbC = kb <= 0 ? 0 : binom(rsA, rsI, kb, phi);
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
  if (mode[k] === 0) {
    for (let j = 0; j < nSub; j++) {
      const P0 = s_ + e1 + e2 + z;
      if (!(P0 > 0)) break;
      const Pm = P0 > pFloor ? P0 : pFloor;
      const sf = s_ / p0;
      const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
      const kz = alpha * (s_ + e1 + e2) / Pm;
      const cap = sigma / (1 + (z + zO) / Zcap);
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
    for (let j = 0; j < nSub; j++) {
      const P0 = s_ + e1 + e2 + z;
      if (!(P0 > 0)) break;
      const Pm = P0 > pFloor ? P0 : pFloor;
      const sf = s_ / p0;
      const lamS = z > 0 && s_ > 0 ? beta * (z / Pm) * Math.pow(sf < 1 ? sf : 1, qi) : 0;
      const kz = alpha * (s_ + e1 + e2) / Pm;
      const cap = sigma / (1 + (z + zO) / Zcap);
      const rz = kz + mu + cap;
      let kS = lamS > 0 ? poisson(rsA, rsI, s_ * (1 - Math.exp(-lamS * dt))) : 0;
      const fl = Math.floor(s_);
      if (kS > fl) kS = fl;
      // (package 5: a count <= 0 skips binom, which returns 0 for it without a draw; written `x <= 0 ? 0 : binom(…)`, which
      // also calls binom for a NaN count, as v6 did)
      const kSC = kS <= 0 ? 0 : binom(rsA, rsI, kS, phi), kSE = kS - kSC;
      const l1 = e1 <= 0 ? 0 : binom(rsA, rsI, e1, pE), l1E = l1 <= 0 ? 0 : binom(rsA, rsI, l1, shE), l1X = l1 - l1E;
      const l2 = e2 <= 0 ? 0 : binom(rsA, rsI, e2, pE), l2Z = l2 <= 0 ? 0 : binom(rsA, rsI, l2, shE), l2X = l2 - l2Z;
      const lz = z <= 0 ? 0 : binom(rsA, rsI, z, 1 - Math.exp(-rz * dt)), lzC = rz > 0 ? (lz <= 0 ? 0 : binom(rsA, rsI, lz, (1 - h) * kz / rz)) : 0, lzX = lz - lzC;
      const lc = cc <= 0 ? 0 : binom(rsA, rsI, cc, pC), lcZ = lc <= 0 ? 0 : binom(rsA, rsI, lc, shCZ), lcX = lc - lcZ;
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
  if (mode[k] === 0 && e1 + e2 + z + cc < K.DISC_ENTER) {
    mode[k] = 1;
    let res = 0, v, fl;
    fl = Math.floor(e1); v = rnd(rsA, rsI) < e1 - fl ? fl + 1 : fl; res += e1 - v; e1 = v;
    fl = Math.floor(e2); v = rnd(rsA, rsI) < e2 - fl ? fl + 1 : fl; res += e2 - v; e2 = v;
    fl = Math.floor(z); v = rnd(rsA, rsI) < z - fl ? fl + 1 : fl; res += z - v; z = v;
    fl = Math.floor(cc); v = rnd(rsA, rsI) < cc - fl ? fl + 1 : fl; res += cc - v; cc = v;
    if (s_ + res >= 0) s_ += res; else x += res;
  }
  S[k] = s_; E1[k] = e1; E2[k] = e2; Z[k] = z; C[k] = cc; X[k] = x; R[k] = rr;
  L.nb = nb; L.nd = nd; L.att = att; L.kill = kill;
};

// ---------------------------------------------------------------- the day (package 5, SPEC Appendix A18)
// _stepOne coordinates the day's phases. Each phase is a function of its own with the operations, the float evaluation
// order and the random draws of the v6 step (tools/baseline-v6/sim.js), which was one function of about 1,250 lines that
// created 17 closures a day. The phases share the day's state through the simulation (its arrays, and the private
// scratch of _allocScratch), never through closures, so each compiles on its own and nothing is allocated per day but the
// day's events and flight records.
const MODES = ["air", "land", "link", "sea"];
const BLEND = [0, 0, 0]; // monthBlend's output for the day being stepped (read at once)
// Government gone: COLLAPSED, or FALLEN while COLLAPSED (it never comes back after the fall).
function govDownOf(status, gd, j) { return status[j] === COLLAPSED || (status[j] === FALLEN && gd[j] === 1); }

Sim.prototype._stepOne = function () {
  if (this.outcome) return false;
  const P = this.params;
  // 1-2. day, temperature, readiness
  const day = ++this.day;
  stepClimate(this, P, day, (this._startDoy() + day) % 365);
  // 2b. behaviour (SPEC §2.7.4, §2.7.5)
  stepBehaviour(this);
  // 3. policy (SPEC §2.6.1) and 3b. internal cordons (SPEC §2.7.6)
  stepPolicy(this, P, day);
  // 4. local dynamics (SPEC §2.7.1, §2.7.3)
  if (this._pg) stepLocalP(this, P, day); else stepLocal(this, P, day);
  // 5. travel (SPEC §2.8.2; package 4 §2.8.1–§2.8.6)
  stepTravel(this, P, day);
  // 6. status sweep: arrivals, zombie flights, cleared, fallen
  stepSweep(this, P, day);
  // flights list (capped): seeding records first, then the largest other moves
  stepFlightList(this, day);
  // the governments' own counts (package 9, SPEC §2.13): today's reports, read by tomorrow's policy (a no-op unless kOn)
  this._knowStep(day);

  // 7. bookkeeping
  const w = this.world;
  const sums = this._writeRow();
  const zom = sums.zombies;
  while (this._milestones < MILESTONES.length && zom >= MILESTONES[this._milestones][0]) {
    const [thr, label] = MILESTONES[this._milestones++];
    this._emit("milestone", -1, this._pg ? `People ill worldwide pass ${label}` : `World zombie count passes ${label}`, 60, {threshold: thr});
  }
  if (!this._pg && !this._hidingSent && sums.hidden >= 1e8) {
    this._hidingSent = 1;
    this._emit("hiding", -1, "100 million people are hiding from the dead", 60, {threshold: 1e8});
  }
  if (!this._pg && !this._crossover && zom + sums.dead > sums.humans) {
    this._crossover = true;
    this._emit("crossover", -1, "The dead now outnumber the living", 100, {});
  }
  if (zom > this._zPeak) { this._zPeak = zom; this._zPeakDay = day; }
  let type = null;
  if (sums.mass === 0) type = "contained";
  // The world-falls rule counts the countries that are not point countries (SPEC §2.10): 88 of the 175 mapped ones.
  else if (sums.humans < K.WORLD_FELL_HUMANS * w.W0 || sums.fallenRule >= K.WORLD_FELL_COUNTRIES * w.ruleCount) type = "fell";
  else if (day >= P.maxDays) type = "survived";
  if (!P.runOn) {
    if (type) this._finish(type, sums);
  } else {
    // Hidden test hook (SPEC §2.10): record the outcome, keep running, finish on maxDays with the recorded type.
    if (type && !this.endedAt) this.endedAt = {type, day};
    if (day >= P.maxDays) this._finish(this.endedAt ? this.endedAt.type : "survived", sums);
  }
  return true;
};

// 1-2. temperature, cold and readiness of every node (package 4: each region's own monthly climate; readiness and
// everything else stay national)
function stepClimate(s, P, day, doy) {
  const w = s.world, n = s.n, inhab = w.inhabited, gov = w.gov;
  const nR = s._regOn ? w.nR : 0;
  const Tt = s._T, coldA = s._cold, rA = s._r;
  const respOn = P.responses;
  const coldV = climRows(w, doy, P.coldTol), TV = w._clim.T, o = doy * w._clim.N;
  const gad0 = s.globalAlertDay;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    Tt[i] = TV[o + i];
    coldA[i] = coldV[o + i];
    rA[i] = (respOn && gad0 >= 0 && day > gad0) ? 1 - Math.exp(-(day - gad0) * (0.2 + gov[i]) / K.PREP_DAYS) : 0;
  }
  for (let r = 0; r < nR; r++) {
    Tt[n + r] = TV[o + n + r];
    coldA[n + r] = coldV[o + n + r];
  }
  s._rot = o; // the offset of today's row of world._clim.rot
}

// 2b. behaviour (SPEC §2.7.4, §2.7.5), from the state at the end of the previous day: fear from awareness, with
// compliance fatigue and trust, and the responders' learning factor. People's behaviour: it acts without responses.
function stepBehaviour(s) {
  const w = s.world, n = s.n, inhab = w.inhabited, gov = w.gov, pop0 = w.pop0;
  const beh = s.behaviour, Aw = beh.A, Fd = beh.D, Fl = beh.F, fatA = beh.fatigue, learnA = beh.learn, Kd = beh.K;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const f = Aw[i] / (Aw[i] + K.FEAR_A50);
    Fd[i] += f;
    const fat = Math.exp(-Fd[i] / K.FAT_DAYS);
    fatA[i] = fat > K.FAT_FLOOR ? fat : K.FAT_FLOOR;
    Fl[i] = f * fatA[i] * (K.TRUST_BASE + (1 - K.TRUST_BASE) * gov[i]);
    learnA[i] = K.LEARN_START + (K.LEARN_MAX - K.LEARN_START) * -Math.expm1(-Kd[i] / (K.LEARN_SCALE * pop0[i]));
  }
}

// 3. policy (SPEC §2.6.1) and 3b. internal cordons (SPEC §2.7.6)
function stepPolicy(s, P, day) {
  const w = s.world, st = s.state, n = s.n, rs = s._rng;
  const Z = s._nZ, E1 = s._nE1, E2 = s._nE2, S = s._nS;
  const status = st.status, flags = st.flags, gd = s._govDown;
  const inhab = w.inhabited, pop0 = w.pop0, gov = w.gov, health = w.health, mil = w.mil;
  const respOn = P.responses, L = P.travelPolicy, rA = s._r;
  if (respOn && s.globalAlertDay >= 0 && day === s.globalAlertDay)
    s._emit("globalAlert", -1, "Global alert: health authorities warn of a spreading outbreak", 85, {});
  const airAt = s._airAt, borderAt = s._borderAt, lockAt = s._lockAt, lowDays = s._lowDays;
  const airPend = s._airPend, borderPend = s._borderPend;
  const detectDay = st.detectDay, annDay = st.announceDay, annAt = s._annAt, orng = s._orng;
  const kOn = s._knRing !== undefined, knAct = s._knAct; // package 9: the governments' own counts (createSim)
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    let s_ = status[i];
    if (respOn) {
      const g = gov[i];
      // 0. denial (realism package 3, SPEC §2.6.2): the planned announcement, or a leak ("video goes viral"). Before
      // detection, so a country detected today draws no leak today.
      if (P.denial && s_ === DETECTED && annDay[i] < 0 && annAt[i] >= 0) {
        if (day >= annAt[i]) s._announce(i, "delay");
        else if (rnd(orng, i) < 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + (s._pg ? s._pgH[i] : Z[i]))))) s._announce(i, "leak");
      }
      // 1. detection; the announcement follows at once or after a delay (_startAnnouncement)
      if (s_ === HIDDEN) {
        const haz = s._pg ? K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * P.surveillance * s._pgH[i] : K.THETA0 * (0.15 + health[i]) * (1 + 3 * rA[i]) * (1 - 0.8 * P.stealth) * P.surveillance * (Z[i] + 0.1 * (E1[i] + E2[i]));
        const u = rnd(rs, i);
        if (u < 1 - Math.exp(-haz)) {
          s_ = status[i] = DETECTED;
          detectDay[i] = day;
          s._startAnnouncement(i, "local");
        }
      }
      const alertOn = s.globalAlertDay >= 0 && day >= s.globalAlertDay;
      // 3. airports: grounding flights is public, so the country's own trigger and its partners' are the announcements
      if (airAt[i] < 0) {
        let trig = L >= 1 && ((s_ === DETECTED && annDay[i] >= 0) || s_ === LOCKDOWN || s_ === COLLAPSED);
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
      // 5. martial law. kOn (package 9): ordered on the government's own count, its latest report's active cases per
      // head of census population (made at the end of an earlier day), and that report is recorded; else on the true
      // Z/P. The true zp still drives collapse and rebuild.
      const Pp = S[i] + E1[i] + E2[i] + Z[i];
      const zp = Pp > 0 ? Z[i] / Pp : 0;
      if (s_ === DETECTED && (s._pg ? pgWantsOrder(s, P, i, kOn, knAct, pop0) : (kOn ? knAct[i] / pop0[i] > K.LOCK_Z : zp > K.LOCK_Z)) && lockAt[i] < 0) {
        lockAt[i] = day + (s._pg && s._ovLock[i] === 1 ? 0 : w.lockLag[i]);
        if (kOn) { s._knLockPub[i] = s._knPub[i]; s._knLockAsOf[i] = s._knAsOf[i]; s._knLockAct[i] = knAct[i]; }
      }
      if (s_ === DETECTED && lockAt[i] >= 0 && day >= lockAt[i]) {
        if (annDay[i] < 0) s._announce(i, "lockdown"); // martial law cannot be hidden
        s_ = status[i] = LOCKDOWN;
        if (st.lockDay[i] < 0) st.lockDay[i] = day; // keep the first declaration (chip date, curfew ramp)
        if (s._pg) s._pgLS[i] = day;
        s._emit("lockdown", i, s._pg ? `${s._name(i, CAP)} orders people to stay at home` : `Martial law declared in ${s._name(i)}`, 30,
          kOn ? {basis: {pub: s._knLockPub[i], asOf: s._knLockAsOf[i], active: s._knLockAct[i]}} : {});
        if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
      }
      if (s._pg && s_ === LOCKDOWN) s_ = pgLift(s, P, i, day, kOn, knAct, pop0);
      // 6. collapse
      if (!s._pg && (s_ === DETECTED || s_ === LOCKDOWN) && zp > 0.03 + 0.12 * g + 0.05 * mil[i]) {
        if (annDay[i] < 0) s._announce(i, "collapse"); // nor can a collapse
        s_ = status[i] = COLLAPSED;
        st.collapseDay[i] = day;
        lowDays[i] = 0;
        s._emit("collapse", i, `Contact lost with the government of ${s._name(i)}`, pop0[i] >= 5e7 ? 70 : 55, {});
        const nSea = w.seaFrom ? w.seaFrom[i + 1] - w.seaFrom[i] : 0;
        if (P.sea && nSea > 0) s._emit("exodus", i, `Boats crowded with refugees put out from ${s._name(i)}`, 35, {routes: nSea});
      }
      // 7. rebuild
      if (s_ === COLLAPSED) {
        if (zp < K.REBUILD_Z) lowDays[i]++; else lowDays[i] = 0;
        if (lowDays[i] >= K.REBUILD_DAYS) {
          s_ = status[i] = LOCKDOWN;
          lowDays[i] = 0;
          if (st.lockDay[i] < 0) st.lockDay[i] = day;
          s._emit("rebuilt", i, `${s._name(i, CAP)} restores order`, 40, {});
          if (borderAt[i] < 0 || borderAt[i] > day) borderAt[i] = day;
        }
      }
    }
    // 8. effective flags
    const ovA = s._ovAir[i], ovB = s._ovBorder[i];
    const airRoute = airAt[i] >= 0 && day >= airAt[i];
    const borderRoute = borderAt[i] >= 0 && day >= borderAt[i];
    let f = 0;
    const down = govDownOf(status, gd, i);
    if (ovA ? ovA === 1 : (down || airRoute)) f |= AIR_CLOSED;
    if (ovB ? ovB === 1 : borderRoute) f |= BORDER_CLOSED;
    if (ovA) f |= AIR_FORCED;
    if (ovB) f |= BORDER_FORCED;
    if (status[i] === DETECTED && annDay[i] < 0 && annAt[i] >= 0) f |= DENYING;
    flags[i] = f;
    if ((f & AIR_CLOSED) && st.airDay[i] < 0) st.airDay[i] = day;
    if ((f & BORDER_CLOSED) && st.borderDay[i] < 0) st.borderDay[i] = day;
    if (airRoute && !ovA && !(s._bits[i] & 1)) {
      s._bits[i] |= 1;
      if (!down && w.airFrom[i + 1] > w.airFrom[i])
        s._emit("airClosed", i, `${s._name(i, CAP)} grounds all flights`, pop0[i] >= 5e7 ? 40 : 25, {});
    }
    if (borderRoute && !ovB && !(s._bits[i] & 2)) {
      s._bits[i] |= 2;
      // An island with no land borders, links or sea routes has nothing to seal: the flag is set, the dispatch is not.
      if (w.landFrom[i + 1] > w.landFrom[i] || (P.sea && w.seaFrom && w.seaFrom[i + 1] > w.seaFrom[i]))
        s._emit("borderClosed", i, `${s._name(i, CAP)} seals its borders`, pop0[i] >= 5e7 ? 35 : 20, {});
    }
  }

  // 3b. internal cordons (SPEC §2.7.6): a government measure, once an outbreak is confirmed. Hot zones act only once
  // martial law has been ordered; Nationwide from the announcement (a denying government cannot cordon districts without
  // saying why, SPEC §2.6.2). None in collapsed, fallen, cleared, undetected or denying countries.
  const cordA = s.behaviour.cordon;
  const cordLvl = K.CORDON_LEVEL[P.cordons] || 0;
  for (let i = 0; i < n; i++) {
    const s_ = status[i];
    cordA[i] = respOn && cordLvl > 0 && inhab[i] && ((s_ === DETECTED && annDay[i] >= 0) || s_ === LOCKDOWN) && (P.cordons === 2 || s_ === LOCKDOWN || lockAt[i] >= 0)
      ? cordLvl * (0.4 + 0.6 * gov[i]) : 0;
  }
}

// 4. local dynamics (SPEC §2.7.1, §2.7.3): every pool runs the same kernel (_pool) with its own
// temperature, people and hideout capacity and its country's rates. A split country's regions run at its place, in
// index order, each on its own stream; its node then holds their sums. Attacks, kills and comings-out are summed over
// the country's pools for fear, learning and the hiding events, which stay national.
function stepLocal(s, P, day) {
  const w = s.world, st = s.state, n = s.n, rs = s._rng;
  const S = s._nS, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, C = s._nC, R = s._nR;
  const mode = s._nMode, status = st.status, gd = s._govDown;
  const regOn = s._regOn, split = w.split, rFirst = w.rFirst;
  const inhab = w.inhabited, pop0 = w.pop0, gov = w.gov, health = w.health, mil = w.mil;
  const respOn = P.responses;
  const Tt = s._T, coldA = s._cold, rA = s._r;
  const beh = s.behaviour, Aw = beh.A, Fl = beh.F, learnA = beh.learn, Kd = beh.K, cordA = beh.cordon;
  const detectDay = st.detectDay;
  const rho2 = 2 / P.incubDays;
  // Auto sub-steps follow the fastest per-day rate: incubation (rho2/2) or attack (2·beta0·C_MAX). Presets keep 4 (Sprinter 20).
  const nSub = P.substeps || Math.min(24, Math.max(4, Math.ceil(Math.max(rho2 / 2, 2 * P.beta0 * C_MAX))));
  const dt = 1 / nSub;
  const phi = P.lethality, zeta = P.reanim, h = K.H_PERM;
  const muBase = Math.LN2 / P.halfLife;
  const hideEp = s._hideEp, relR = s._relR, nodePop0 = w._nodePop0, rrng = s._rrng;
  const rot = w._clim.rot, ro = s._rot; // the rot law's factor of each node today (climRows)
  const LC = s._lc;
  LC.nb = 0; LC.nd = 0; LC.phi = phi; LC.h = h; LC.nSub = nSub; LC.dt = dt;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const sp = regOn && split[i] === 1;
    const M0 = E1[i] + E2[i] + Z[i] + C[i];
    const p0 = pop0[i], pFloor = K.DENS_FLOOR * p0;
    // 4.1 coming out of hiding (every pool with hiders, before the early exit)
    if (!sp) {
      if (R[i] > 0) {
        const Pq = S[i] + E1[i] + E2[i] + Z[i];
        if (Z[i] / (Pq > pFloor ? Pq : pFloor) < K.HIDE_SAFE) {
          const r0 = R[i], back = r0 < 1 ? r0 : r0 * -Math.expm1(-K.HIDE_OUT);
          if (back > 0 && hideEp[i] === 0 && r0 >= 0.01 * p0 && p0 >= 5e6) { hideEp[i] = 1; relR[i] = r0; }
          R[i] = r0 - back; S[i] += back;
        }
      }
    } else {
      const r0 = R[i];
      let out = 0;
      for (let r = rFirst[i]; r < rFirst[i + 1]; r++) {
        const k = n + r;
        if (!(R[k] > 0)) continue;
        const pf = K.DENS_FLOOR * nodePop0[k], Pq = S[k] + E1[k] + E2[k] + Z[k];
        if (Z[k] / (Pq > pf ? Pq : pf) < K.HIDE_SAFE) {
          const rk = R[k], back = rk < 1 ? rk : rk * -Math.expm1(-K.HIDE_OUT);
          R[k] = rk - back; S[k] += back; out += back;
        }
      }
      if (out > 0 && hideEp[i] === 0 && r0 >= 0.01 * p0 && p0 >= 5e6) { hideEp[i] = 1; relR[i] = r0; }
    }
    // 4.2 early exit; awareness decays (a = 0)
    if (M0 === 0) {
      if (sp) { for (let r = rFirst[i]; r < rFirst[i + 1]; r++) mode[n + r] = 1; s._sumCountry(i); }
      else mode[i] = 1;
      Aw[i] += (0 - Aw[i]) / (0 >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY);
      continue;
    }
    // 4.3 rates (fear and cordons in β, learning in α, the cordon cost in κ), national
    const s_ = status[i], g = gov[i], Hx = health[i], r = rA[i];
    const coll = govDownOf(status, gd, i), lock = s_ === LOCKDOWN, cord = cordA[i];
    const resp = respOn ? Math.max(K.PREP_WEIGHT * r, rampAt(detectDay[i], day)) : 0;
    const pi = 0.15 * g * resp + (lock ? 0.25 * g * rampAt(st.lockDay[i], day) : 0);
    const phiF = K.FEAR_MAX * Fl[i] * (coll ? K.FEAR_COLLAPSE : 1);
    const Bc = (pi > phiF ? pi : phiF) + K.FEAR_OVERLAP * (pi < phiF ? pi : phiF);
    const oneBc = 1 - Bc, cordF = 1 - K.CORDON_BETA * cord;
    const m = lock ? 1 : 0.3 + 0.3 * r;
    const F = coll ? 0.5 + 0.5 * w.G[i] : 0.8 + 0.45 * w.G[i] + 0.5 * mil[i] * m * P.military;
    const alpha = K.ALPHA0 * F / P.toughness * learnA[i];
    const lockM = lock ? K.LOCK_RESP_MULT : 1;
    const kappa = (coll || !respOn) ? 0 : K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * lockM * (1 - 0.7 * P.stealth) * (1 - K.CORDON_KAPPA * cord);
    const sigma = (coll || !respOn) ? 0 : K.SIGMA_MAX * (0.3 + 0.7 * g) * resp * lockM;
    const Zcap = K.CAP_COEF * p0 * (0.2 + g) * (0.2 + Hx) * P.military;
    const omega = K.OMEGA0 * (coll ? 0.15 : 0.3 + 0.7 * g);
    const r1 = rho2 + kappa, rc = zeta + omega;
    LC.alpha = alpha; LC.sigma = sigma; LC.Zcap = Zcap; LC.qi = w.q[i];
    LC.pE = 1 - Math.exp(-r1 * dt); LC.shE = rho2 / r1;
    LC.pC = 1 - Math.exp(-rc * dt); LC.shCZ = rc > 0 ? zeta / rc : 0;
    LC.att = 0; LC.kill = 0; // the day's attacks on people (S leavers and breaches) and zombies destroyed by humans
    if (!sp) {
      const mu = muBase * rot[ro + i];
      const pp = s._pp;
      pp[0] = M0; pp[1] = 0; pp[2] = P.beta0 * w.c[i] * coldA[i] * oneBc * cordF; pp[3] = mu;
      s._pool(i, rs, i, LC);
    } else {
      const zStart = Z[i]; // the country's zombies (transit included) at the start of the day: capture saturates on them
      for (let rg = rFirst[i]; rg < rFirst[i + 1]; rg++) {
        const k = n + rg, Mk = E1[k] + E2[k] + Z[k] + C[k];
        if (Mk === 0) { mode[k] = 1; continue; }
        const mu = muBase * rot[ro + k];
        const pp = s._pp;
        pp[0] = Mk; pp[1] = zStart - Z[k]; pp[2] = P.beta0 * w.c[i] * coldA[k] * oneBc * cordF; pp[3] = mu;
        s._pool(k, rrng, rg, LC);
      }
      s._sumCountry(i);
    }
    // 4.7 awareness (rises over FEAR_RISE days, fades over FEAR_MEMORY) and the responders' experience
    const a = LC.att / p0;
    Aw[i] += (a - Aw[i]) / (a >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY);
    Kd[i] += LC.kill;
  }
  s._nb = LC.nb; s._nd = LC.nd;
}

// ---- 5. travel: the moves of the day. Flight records: seeding moves become records at once (s._seeded); the rest
// compete for the day's capped list (the FLIGHTS_PER_DAY_CAP largest by count, earlier first on ties) through a
// min-heap of slot ids (s._hp, s._hSize; s._ord numbers the moves).
// Flight records gain fromRegion and toRegion (package 4): the global region index at each end, −1 for a one-pool end.
// An air record touching a split country names the airport pair actually flown (SPEC §2.8.2, airport fix): the
// busiest pair between the airport group it took off from (dg: a region of a split source; the whole country otherwise)
// and the group it landed in (toRegion; the whole country for a one-pool destination), preferring airports with
// international flights as the national label does. Its km stays the route's (the distance of in-flight turning).
function makeRec(s, day, i, j, md, e, cnt, zt, zc, seeded, fr, tr, dg) {
  const w = s.world, split = w.split;
  let fa = md === 0 ? w.airFromApt[e] : -1, ta = md === 0 ? w.airToApt[e] : -1;
  if (md === 0 && s._regOn && (split[i] === 1 || split[j] === 1)) {
    // the block cell of (the group flown from, the group landed in): its busiest airport pair (world.arP, arQ)
    const a = split[i] === 1 ? (dg >= 0 ? w.rGroup[dg] : -1) : 0, b = split[j] === 1 ? (tr >= 0 ? w.rGroup[tr] : -1) : 0;
    if (a >= 0 && b >= 0) {
      const nGj = split[j] === 1 ? w.agFrom[j + 1] - w.agFrom[j] : 1, c = w.arOff[e] + a * nGj + b;
      if (w.arP[c] >= 0) { fa = w.arP[c]; ta = w.arQ[c]; }
    }
  }
  return {day, from: i, to: j, fromKey: w.countries[i].key, toKey: w.countries[j].key,
    fromAirport: fa, toAirport: ta, mode: MODES[md], count: cnt, seeded,
    zombies: zt, contained: zc, km: md === 0 ? w.airKm[e] : 0, route: md === 3 ? w.seaRoute[e] : -1, fromRegion: fr, toRegion: tr};
}
// heap order: a is worse than b (a smaller count, or the same count and a later move)
function heapWorse(hCount, hOrd, a, b) { return hCount[a] < hCount[b] || (hCount[a] === hCount[b] && hOrd[a] > hOrd[b]); }
function heapSiftDown(hp, hCount, hOrd, hSize, k) {
  for (;;) {
    const l = 2 * k + 1, r = l + 1;
    let m = k;
    if (l < hSize && heapWorse(hCount, hOrd, hp[l], hp[m])) m = l;
    if (r < hSize && heapWorse(hCount, hOrd, hp[r], hp[m])) m = r;
    if (m === k) return;
    const t = hp[k]; hp[k] = hp[m]; hp[m] = t; k = m;
  }
}
// One move into j: a seeding move becomes a flight record at once; the rest compete for the day's capped list.
function recordMove(s, day, i, j, md, e, cnt, zt, zc, fr, tr, dg) {
  const o = s._ord++;
  const sj = s.state.status[j], seedDay = s._seedDay;
  if ((sj === CLEAN || sj === CLEARED) && seedDay[j] !== day && cnt - zc > 0) { // a fully contained flight infects no one
    seedDay[j] = day;
    s._seeded.push(makeRec(s, day, i, j, md, e, cnt, zt, zc, true, fr, tr, dg));
    return;
  }
  const hp = s._hp, hCount = s._hCount, hOrd = s._hOrd;
  let slot;
  if (s._hSize < K.FLIGHTS_PER_DAY_CAP) {
    slot = s._hSize;
    hp[slot] = slot;
    let k = s._hSize++;
    s._hFrom[slot] = i; s._hTo[slot] = j; s._hMode[slot] = md; s._hEdge[slot] = e; hCount[slot] = cnt; s._hZ[slot] = zt; s._hC[slot] = zc; hOrd[slot] = o;
    s._hFR[slot] = fr; s._hTR[slot] = tr; s._hDG[slot] = dg;
    while (k > 0) { const pk = (k - 1) >> 1; if (!heapWorse(hCount, hOrd, hp[k], hp[pk])) break; const t = hp[k]; hp[k] = hp[pk]; hp[pk] = t; k = pk; }
    return;
  }
  slot = hp[0];
  if (!(cnt > hCount[slot])) return; // ties keep the earlier record
  s._hFrom[slot] = i; s._hTo[slot] = j; s._hMode[slot] = md; s._hEdge[slot] = e; hCount[slot] = cnt; s._hZ[slot] = zt; s._hC[slot] = zc; hOrd[slot] = o;
  s._hFR[slot] = fr; s._hTR[slot] = tr; s._hDG[slot] = dg;
  heapSiftDown(hp, hCount, hOrd, s._hSize, 0);
}
// zombie flights noticed in j today
function noticeFlight(s, i, j, e, zt, zc) {
  const zfTot = s._zfTot, zfCont = s._zfCont, zfBest = s._zfBest;
  zfTot[j] += zt; zfCont[j] += zc;
  if (zt > zfBest[j]) { zfBest[j] = zt; s._zfEdge[j] = e; s._zfFrom[j] = i; }
}
// region bookkeeping (package 4): rd*: region deltas; rv*: outbreak mass delivered today to regions not yet reached,
// by kind of arrival (an index into VIA), and the largest integer delivery's source
function deliver(s, r, kind, from, d1, d2, dz, dx) {
  s._rdE1[r] += d1; s._rdE2[r] += d2; s._rdZ[r] += dz; s._rdX[r] += dx;
  if (s.rFirstDay[r] < 0) {
    const m = d1 + d2 + dz;
    if (m > 0) { const q = r * 9 + kind, rvSum = s._rvSum, rvMax = s._rvMax; rvSum[q] += m; if (from >= 0 && m > rvMax[q]) { rvMax[q] = m; s._rvFrom[q] = from; } }
  }
}
// Attachment lists: q in [q0, q1), region regA ? regA[q] : q, weight wA[q]. V is a node array, T a taken array.
// eff3 writes the weighted counts Σ w·E1, Σ w·E2, Σ w·Z of a list into effB (one pass).
function eff3(s, q0, q1, regA, wA) {
  const n = s.n, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, effB = s._effB;
  let a = 0, b = 0, c = 0;
  for (let q = q0; q < q1; q++) { const k = n + (regA ? regA[q] : q), x = wA[q]; a += x * E1[k]; b += x * E2[k]; c += x * Z[k]; }
  effB[0] = a; effB[1] = b; effB[2] = c;
}
// whole people still available over the regions with weight > 0 (§2.8.6 the integer cap)
function availOf(n, V, T, q0, q1, regA, wA) {
  let s = 0;
  for (let q = q0; q < q1; q++) {
    if (!(wA[q] > 0)) continue;
    const r = regA ? regA[q] : q, v = Math.floor(V[n + r] - T[r]);
    if (v > 0) s += v;
  }
  return s;
}
// §2.8.6 the capped allocation of k whole travellers on the source's allocation stream, then the remainder pass
function takeInt(s, i, V, T, D, k, q0, q1, regA, wA) {
  if (!(k > 0)) return;
  const n = s.n, grng = s._grng, rGive = s._rGive;
  let W = 0;
  for (let q = q0; q < q1; q++) {
    if (!(wA[q] > 0)) continue;
    const r = regA ? regA[q] : q, v = Math.floor(V[n + r] - T[r]);
    if (v > 0) W += wA[q] * v;
  }
  let left = k;
  for (let q = q0; q < q1 && left > 0; q++) {
    if (!(wA[q] > 0)) continue;
    const r = regA ? regA[q] : q, v = Math.floor(V[n + r] - T[r]);
    if (!(v > 0)) continue;
    const wq = wA[q] * v;
    let c = wq >= W ? left : binom(grng, i, left, wq / W);
    if (c > v) c = v;
    W -= wq; left -= c; T[r] += c; D[r] -= c; rGive[r] += c;
  }
  for (let q = q0; q < q1 && left > 0; q++) {
    if (!(wA[q] > 0)) continue;
    const r = regA ? regA[q] : q, v = Math.floor(V[n + r] - T[r]);
    if (!(v > 0)) continue;
    const c = v < left ? v : left;
    left -= c; T[r] += c; D[r] -= c; rGive[r] += c;
  }
}
// the region that gave the most of the move just allocated (and clear the tallies)
function topGive(rGive, q0, q1, regA) {
  let best = -1, bv = 0;
  for (let q = q0; q < q1; q++) { const r = regA ? regA[q] : q; if (rGive[r] > bv) { bv = rGive[r]; best = r; } rGive[r] = 0; }
  return best;
}
// continuous debits ∝ weight·value: a move m = rate·Σ w·V takes rate·w·V from each region (the debit bound keeps
// each below half of what the region holds); rate1, rate2, rateZ per person of E1, E2, Z
function takeCont(s, rate1, rate2, rateZ, q0, q1, regA, wA) {
  const n = s.n, E1 = s._nE1, E2 = s._nE2, Z = s._nZ;
  const tE1 = s._tE1, tE2 = s._tE2, tZ = s._tZ, rdE1 = s._rdE1, rdE2 = s._rdE2, rdZ = s._rdZ;
  for (let q = q0; q < q1; q++) {
    const r = regA ? regA[q] : q, k = n + r, x = wA[q];
    const c1 = rate1 * x * E1[k], c2 = rate2 * x * E2[k], cz = rateZ * x * Z[k];
    tE1[r] += c1; rdE1[r] -= c1; tE2[r] += c2; rdE2[r] -= c2;
    if (cz !== 0) { tZ[r] += cz; rdZ[r] -= cz; }
  }
}
// the region with the largest weight·(E1 + E2 + Z) (a continuous move's fromRegion)
function topW(s, q0, q1, regA, wA) {
  const n = s.n, E1 = s._nE1, E2 = s._nE2, Z = s._nZ;
  let best = -1, bv = 0;
  for (let q = q0; q < q1; q++) {
    const r = regA ? regA[q] : q, k = n + r, v = wA[q] * (E1[k] + E2[k] + Z[k]);
    if (v > bv) { bv = v; best = r; }
  }
  return best;
}
// integer arrivals: one region per edge and day, drawn ∝ the weights on the destination's allocation stream
function pickR(s, j, q0, q1, regA, wA) {
  if (q1 - q0 === 1) return regA ? regA[q0] : q0;
  let W = 0;
  for (let q = q0; q < q1; q++) W += wA[q];
  let u = rnd(s._grng, j) * W, last = q0;
  for (let q = q0; q < q1; q++) {
    if (!(wA[q] > 0)) continue;
    last = q; u -= wA[q];
    if (u < 0) break;
  }
  return regA ? regA[last] : last;
}
// continuous arrivals spread ∝ the weights
function giveCont(s, j, d1, d2, dz, dx, q0, q1, regA, wA, kind) {
  let W = 0;
  for (let q = q0; q < q1; q++) W += wA[q];
  for (let q = q0; q < q1; q++) {
    if (!(wA[q] > 0)) continue;
    const f = wA[q] / W;
    deliver(s, regA ? regA[q] : q, kind, -1, d1 * f, d2 * f, dz * f, dx * f);
  }
}
// k whole travellers over the edges 0 … m−1 of wB by sequential binomials ∝ wB (the last positive weight takes the rest)
function splitK(wB, drng, K0, m, i, out) {
  let last = -1, rem = 0;
  for (let q = 0; q < m; q++) { out[q] = 0; if (wB[q] > 0) { last = q; rem += wB[q]; } }
  let left = K0;
  for (let q = 0; q <= last && left > 0; q++) {
    const wq = wB[q];
    if (!(wq > 0)) continue;
    const c = q === last || !(wq < rem) ? left : binom(drng, i, left, wq / rem);
    out[q] = c; left -= c; rem -= wq;
  }
}

function stepTravel(s, P, day) {
  const n = s.n, w = s.world;
  s._seeded.length = 0;
  s._hSize = 0; s._ord = 0;
  s._zfTot.fill(0); s._zfCont.fill(0); s._zfBest.fill(0); s._zfEdge.fill(-1); s._zfFrom.fill(-1);
  // imported-case checks (SPEC §2.6.2): still-bitten air arrivals into each country today, and the edge with the most
  s._impA.fill(0); s._impEdge.fill(-1); s._impMax.fill(0);
  if (!P.travel) return;
  s._dE1.fill(0); s._dE2.fill(0); s._dZ.fill(0); s._dX.fill(0);
  // Per-destination factors for the day: aF = airport opening (aOut/aIn), inF = aIn·(1 − screening), pcA = tarmac
  // containment of passengers who turned in flight (0 without responses or a government).
  {
    const st = s.state, status = st.status, flags = st.flags, gd = s._govDown;
    const inhab = w.inhabited, gov = w.gov, health = w.health, rA = s._r, Fl = s.behaviour.F;
    const screenLvl = P.travelPolicy >= 2 ? K.SCREEN_AGGRESSIVE : K.SCREEN_MEASURED;
    const stealthF = 1 - P.stealth;
    const ovAir = s._ovAir, respOn = P.responses;
    const aF = s._aF, inF = s._inF, pcA = s._pcA, watch = s._watch;
    const annDay = st.announceDay, annAt = s._annAt, detectDay = st.detectDay;
    for (let j = 0; j < n; j++) {
      const sj = status[j];
      // zombie flights are news here (step 6): undetected countries, and denying ones (a leak by flight)
      watch[j] = sj === CLEAN || sj === HIDDEN || sj === CLEARED || (sj === DETECTED && annDay[j] < 0 && annAt[j] >= 0) ? 1 : 0;
      if (!inhab[j]) { aF[j] = 0; inF[j] = 0; pcA[j] = 0; continue; }
      const down = govDownOf(status, gd, j);
      const a = ovAir[j] === 2 ? 1 : (down ? 0.02 : ((flags[j] & AIR_CLOSED) ? 1 - (0.7 + 0.29 * gov[j]) : 1));
      aF[j] = a;
      // fear at the destination: people avoid going where the dead are (SPEC §2.8.2)
      inF[j] = a * (1 - rA[j] * screenLvl * health[j] * stealthF) * (1 - K.FEAR_AIR * Fl[j]);
      if (respOn && !down && !s._pg) {
        const rsp = Math.max(K.PREP_WEIGHT * rA[j], rampAt(detectDay[j], day));
        const pc = (K.TARMAC_BASE + K.TARMAC_HEALTH * health[j]) * (0.5 + 0.5 * Math.max(rA[j], rsp));
        pcA[j] = pc < 0 ? 0 : (pc > K.TARMAC_MAX ? K.TARMAC_MAX : pc);
      } else pcA[j] = 0;
    }
    // package 5: the destination factors of 5b interleaved: [inF, pcA, 1·discrete + 2·watch + 4·split-and-regions-on];
    // the day's smallest and largest inF over inhabited countries (the discrete-source bound in intlAir). A snapshot taken
    // before 5a, exact because nothing in 5a or 5b writes _nMode, _watch, _inF or _pcA (see discreteAirZero)
    const dp = s._dPack, mode = s._nMode, split = w.split, regOn = s._regOn;
    let fMin = Infinity, fMax = -Infinity;
    for (let j = 0; j < n; j++) if (inhab[j]) { const f = inF[j]; if (f < fMin) fMin = f; if (f > fMax) fMax = f; }
    s._sc[SC_FMIN] = fMin; s._sc[SC_FMAX] = fMax;
    for (let j = 0, q = 0; j < n; j++, q += 4) {
      dp[q] = inF[j]; dp[q + 1] = pcA[j];
      dp[q + 2] = (mode[j] === 1 ? 1 : 0) + (watch[j] === 1 ? 2 : 0) + (regOn && split[j] === 1 ? 4 : 0);
    }
  }
  // ---- package 4: region bookkeeping. rd*: region deltas; t*: amounts taken from a region today (5a and 5b); aq*:
  // the REG_AIR_IN_MIX share of continuous air arrivals into a split country, pooled and spread by people after travel
  // (aqG: the rest, pooled per airport group, SPEC §2.8.2); rv*: outbreak mass delivered today to regions not yet
  // reached, by kind of arrival (an index into VIA), and the largest integer delivery's source.
  if (s._regOn) {
    s._rdE1.fill(0); s._rdE2.fill(0); s._rdZ.fill(0); s._rdX.fill(0); s._tE1.fill(0); s._tE2.fill(0); s._tZ.fill(0);
    s._aqE1.fill(0); s._aqE2.fill(0); s._aqZ.fill(0); s._aqX.fill(0); s._rvSum.fill(0); s._rvMax.fill(0); s._rvFrom.fill(-1);
    s._aqG.fill(0); s._mq.fill(0);
  }
  // the passengers who turned in flight today, summed in the order of the moves (s._sc[SC_TURNED])
  s._sc[SC_TURNED] = 0;
  // 5a. Domestic movement (SPEC §2.8.1), split countries only, from the post-local state, on the domestic stream.
  if (s._regOn) stepDomestic(s, P, day);
  // 5b. International movement (SPEC §2.8.2, §2.2.3, §2.8.5; package 4 §2.8.4)
  if (P.intl) stepIntl(s, P, day);
  // 5c. deltas, pooled continuous air arrivals, rounding after travel
  stepApply(s);
  s._nd += s._sc[SC_TURNED]; // passengers who turned in flight: bitten -> zombie (or removed on the tarmac)
}

// 5a. Domestic movement (SPEC §2.8.1), split countries only, from the post-local state, on the domestic stream.
// Adds the passengers who turned in flight to s._sc[SC_TURNED], in order.
function stepDomestic(s, P, day) {
  let turned = s._sc[SC_TURNED];
  const w = s.world, n = s.n, st = s.state, status = st.status, gd = s._govDown;
  const E1 = s._nE1, E2 = s._nE2, Z = s._nZ, mode = s._nMode;
  const split = w.split, rFirst = w.rFirst;
  const coldA = s._cold, Tt = s._T, cordA = s.behaviour.cordon, Fl = s.behaviour.F, aF = s._aF, pcA = s._pcA;
  const tE1 = s._tE1, tE2 = s._tE2, tZ = s._tZ, rdE1 = s._rdE1, rdE2 = s._rdE2, rdZ = s._rdZ, rdX = s._rdX;
  const rFD = s.rFirstDay, rvSum = s._rvSum;
  const drng = s._drng;
  const muBase = Math.LN2 / P.halfLife;
  const rt = s._pg ? pgRegionTurn(w) : regionTurn(w, P.incubDays), g1A = rt.g1, g2A = rt.g2, dp1 = rt.p1, dp2 = rt.p2, dq12 = rt.q12;
  const riFrom = w.riFrom, riTo = w.riTo, riG = w.riG, riA = w.riA, riZ = w.riZ, riD = w.riD;
  const trZ = s._trZ, trN = s._trN, LT = K.REG_DELAY_MAX + 1, slot = day % LT;
  const wB = s._wBuf, kB = s._kBuf, kB2 = s._kBuf2;
  const rotV = w._clim.rot, ro = s._rot;
  for (let i = 0; i < n; i++) {
    if (split[i] !== 1) continue;
    const r0 = rFirst[i], r1 = rFirst[i + 1];
    // 1. walkers due today join their destination (whole zombies)
    if (trN[i] > 0) {
      for (let s2 = r0; s2 < r1; s2++) {
        const q = s2 * LT + slot, a = trZ[q];
        if (!(a > 0)) continue;
        trZ[q] = 0; trN[i] -= a;
        deliver(s, s2, 8, -1, 0, 0, a, 0);
      }
    }
    if (!(E1[i] + E2[i] > 0) && !(Z[i] > 0)) continue;
    // daily factors of the country (§2.8.1): road, domestic air (airport closures ground it) and walkers
    const cord = cordA[i];
    const fG = (1 - cord) * (1 - K.FEAR_LAND * Fl[i]) * (status[i] === LOCKDOWN ? K.REG_LOCK : 1) * (govDownOf(status, gd, i) ? K.REFUGEE_MULT : 1);
    const fA = aF[i] * (1 - K.FEAR_AIR * Fl[i]) * (1 - cord);
    const fZ0 = P.mobility * (1 - K.CORDON_ZOMBIE * cord);
    const pc = pcA[i];
    for (let r = r0; r < r1; r++) {
      const k = n + r, e1 = E1[k], e2 = E2[k], z = Z[k];
      if (!(e1 + e2 > 0) && !(z > 0)) continue;
      const f0 = riFrom[r], f1 = riFrom[r + 1], m = f1 - f0;
      if (m === 0) continue;
      // 4. walkers leaving: whole zombies (Poisson in a discrete region, the expected number rounded at random in a
      // continuous one), capped at floor(Z_r), split over the edges ∝ rate; Bin(k, e^−μ_r·riD) survive the walk, the
      // rest rot on the way (X_r today); survivors enter the transit slot of their arrival day
      if (z > 0) {
        const fZ = fZ0 * coldA[k];
        let sZ = 0;
        for (let q = 0; q < m; q++) { wB[q] = fZ * riZ[f0 + q]; sZ += wB[q]; }
        if (sZ > 0) {
          const mz = sZ * z;
          let KZ;
          if (mode[k] === 1) KZ = poisson(drng, i, mz);
          else { const fl = Math.floor(mz); KZ = rnd(drng, i) < mz - fl ? fl + 1 : fl; }
          const az = Math.floor(z);
          if (KZ > az) KZ = az;
          if (KZ > 0) {
            const muR = muBase * rotV[ro + k];
            splitK(wB, drng, KZ, m, i, kB);
            tZ[r] += KZ; rdZ[r] -= KZ;
            for (let q = 0; q < m; q++) {
              const kz = kB[q];
              if (!kz) continue;
              const e = f0 + q, surv = binom(drng, i, kz, Math.exp(-muR * riD[e]));
              rdX[r] += kz - surv;
              if (surv > 0) { trZ[riTo[e] * LT + (day + riD[e]) % LT] += surv; trN[i] += surv; }
            }
          }
        }
      }
      if (!(e1 + e2 > 0)) continue;
      // 2-3. bitten people by road (only those still bitten at the boundary cross) and by domestic flight (in-flight
      // turning; the country's tarmac crews hold pc of those who turned); integers when the region or any
      // destination is discrete (5.), expected values otherwise
      let disc = mode[k] === 1;
      if (!disc) for (let e = f0; e < f1; e++) if (mode[n + riTo[e]] === 1) { disc = true; break; }
      if (disc) {
        let sG1 = 0, sG2 = 0, sA = 0;
        for (let e = f0; e < f1; e++) { const rg = fG * riG[e]; sG1 += rg * g1A[e]; sG2 += rg * g2A[e]; sA += fA * riA[e]; }
        let a1 = Math.floor(e1), a2 = Math.floor(e2);
        let K2 = e2 > 0 && sG2 > 0 ? poisson(drng, i, sG2 * e2) : 0; if (K2 > a2) K2 = a2; a2 -= K2;
        let K1 = e1 > 0 && sG1 > 0 ? poisson(drng, i, sG1 * e1) : 0; if (K1 > a1) K1 = a1; a1 -= K1;
        let F2 = e2 > 0 && sA > 0 ? poisson(drng, i, sA * e2) : 0; if (F2 > a2) F2 = a2;
        let F1 = e1 > 0 && sA > 0 ? poisson(drng, i, sA * e1) : 0; if (F1 > a1) F1 = a1;
        if (K2 + K1 + F2 + F1 === 0) continue;
        tE1[r] += K1 + F1; tE2[r] += K2 + F2; rdE1[r] -= K1 + F1; rdE2[r] -= K2 + F2;
        if (K2 > 0) {
          for (let q = 0; q < m; q++) wB[q] = fG * riG[f0 + q] * g2A[f0 + q];
          splitK(wB, drng, K2, m, i, kB);
          for (let q = 0; q < m; q++) if (kB[q]) deliver(s, riTo[f0 + q], 6, -1, 0, kB[q], 0, 0);
        }
        if (K1 > 0) {
          for (let q = 0; q < m; q++) wB[q] = fG * riG[f0 + q] * g1A[f0 + q];
          splitK(wB, drng, K1, m, i, kB);
          for (let q = 0; q < m; q++) if (kB[q]) deliver(s, riTo[f0 + q], 6, -1, kB[q], 0, 0, 0);
        }
        if (F2 + F1 > 0) {
          for (let q = 0; q < m; q++) wB[q] = fA * riA[f0 + q];
          splitK(wB, drng, F2, m, i, kB2);
          splitK(wB, drng, F1, m, i, kB);
          for (let q = 0; q < m; q++) {
            const f2 = kB2[q], f1q = kB[q];
            if (f1q + f2 === 0) continue;
            const e = f0 + q;
            const z2 = f2 > 0 ? binom(drng, i, f2, dp2[e]) : 0, z1 = f1q > 0 ? binom(drng, i, f1q, dp1[e]) : 0;
            const prog = f1q - z1 > 0 ? binom(drng, i, f1q - z1, dq12[e]) : 0;
            const zt = z1 + z2, zc = zt > 0 ? binom(drng, i, zt, pc) : 0;
            deliver(s, riTo[e], 7, -1, f1q - z1 - prog, f2 - z2 + prog, zt - zc, zc);
            turned += zt;
          }
        }
      } else {
        let o1 = 0, o2 = 0;
        for (let e = f0; e < f1; e++) {
          const rg = fG * riG[e], ra = fA * riA[e], s2 = riTo[e];
          const m1 = rg * g1A[e] * e1, m2 = rg * g2A[e] * e2, a1 = ra * e1, a2 = ra * e2;
          // deliver(s2, 6, −1, m1, m2, 0, 0) and deliver(s2, 7, −1, …), written out (the same operations)
          if (m1 + m2 > 0) {
            rdE1[s2] += m1; rdE2[s2] += m2; rdZ[s2] += 0; rdX[s2] += 0;
            if (rFD[s2] < 0) { const mm = m1 + m2 + 0; if (mm > 0) rvSum[s2 * 9 + 6] += mm; }
          }
          if (a1 + a2 > 0) {
            const z1 = a1 * dp1[e], z2 = a2 * dp2[e], prog = (a1 - z1) * dq12[e], zt = z1 + z2, zc = zt * pc;
            const d1 = a1 - z1 - prog, d2 = a2 - z2 + prog, dz = zt - zc;
            rdE1[s2] += d1; rdE2[s2] += d2; rdZ[s2] += dz; rdX[s2] += zc;
            if (rFD[s2] < 0) { const mm = d1 + d2 + dz; if (mm > 0) rvSum[s2 * 9 + 7] += mm; }
            turned += zt;
          }
          o1 += m1 + a1; o2 += m2 + a2;
        }
        tE1[r] += o1; tE2[r] += o2; rdE1[r] -= o1; rdE2[r] -= o2;
      }
    }
  }
  s._sc[SC_TURNED] = turned;
}

// 5b. International movement (SPEC §2.8.2, §2.2.3, §2.8.5; package 4 §2.8.4). Edges, volumes and rates are national;
// a split country's departures use access-weighted counts and are taken from its regions, arrivals land in regions.
// s._tk holds the source's amounts taken so far today (E1, E2, Z), which the integer caps read.
function stepIntl(s, P, day) {
  const w = s.world, n = s.n, inhab = w.inhabited;
  const E1 = s._nE1, E2 = s._nE2, Z = s._nZ;
  const tk = s._tk;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const e1 = E1[i], e2 = E2[i], z = Z[i], Ei = e1 + e2;
    if (!(Ei > 0) && !(z > 0)) continue;
    tk[0] = 0; tk[1] = 0; tk[2] = 0;
    intlAir(s, P, day, i);
    if (w.landFrom[i + 1] > w.landFrom[i]) intlLand(s, P, day, i);
    if (P.sea && !!w.seaFrom && Ei > 0 && w.seaFrom[i + 1] > w.seaFrom[i]) intlSea(s, P, day, i);
  }
}

// Air. Moves between two continuous countries are expected values. Every edge with a discrete end is drawn as
// integers: one Poisson draw for the source's total (the sum of the per-edge Poissons), split over those edges in
// proportion to their rates (exactly the per-edge Poisson law), so a negligible edge costs nothing.
// Package 4 (SPEC §2.8.2, airport fix): a route touching a split country is the sum of its airport pairs. A split
// source's route e uses ẽ_e = MIX·E_i + (1 − MIX)·pop0_i·Σ_a w_ea·E_a/pop0_a over its airport groups a (w_ea = adW,
// the share of the route's gravity weight from airports of a; MIX = REG_AIR_MIX), so a region r gives
// a_er = MIX + (1 − MIX)·w_er·pop0_i/pop0_r per bitten person and a uniform prevalence gives the national flow.
// Arrivals in a split destination land in the group b holding the arrival airport, by the route's block arW
// (s_ab) from the groups that took off: continuous MIX·E_i·v_b + (1 − MIX)·pop0_i·Σ_a s_ab·E_a/pop0_a (v = aaW);
// integer one joint draw of (a, b) for the lead region (§2.8.6). REG_AIR_IN_MIX of the arrivals land by people.
function intlAir(s, P, day, i) {
  const w = s.world, n = s.n;
  const E1 = s._nE1, E2 = s._nE2, mode = s._nMode;
  const regOn = s._regOn, split = w.split, rFirst = w.rFirst, pop0 = w.pop0;
  const e1 = E1[i], e2 = E2[i], Ei = e1 + e2;
  const tk = s._tk;
  const di = mode[i] === 1;
  const spI = regOn && split[i] === 1, ra0 = spI ? rFirst[i] : 0, ra1 = spI ? rFirst[i + 1] : 0;
  const MIX = K.REG_AIR_MIX, rPop0 = w.rPop0, agFrom = w.agFrom, agReg = w.agReg;
  const adBar = w.adBar, accA = s._accA, gX1 = s._gX1, gX2 = s._gX2;
  let ae1 = e1, ae2 = e2, aEi = Ei, nInf = 0, rb1 = 0, rb2 = 0; // nInf: airport groups holding bitten people
  const gI0 = spI ? agFrom[i] : 0, nGi = spI ? agFrom[i + 1] - gI0 : 1, p0i = pop0[i], mx = (1 - MIX) * p0i;
  if (spI) {
    let sb1 = 0, sb2 = 0;
    for (let a = 0; a < nGi; a++) {
      const r = agReg[gI0 + a], k = n + r, x1 = E1[k], x2 = E2[k];
      accA[a] = 0;
      if (!(x1 + x2 > 0)) { gX1[a] = 0; gX2[a] = 0; continue; }
      const y1 = x1 / rPop0[r], y2 = x2 / rPop0[r], wb = adBar[gI0 + a];
      gX1[a] = y1; gX2[a] = y2;
      nInf++;
      sb1 += wb * y1; sb2 += wb * y2;
    }
    ae1 = MIX * e1; ae2 = MIX * e2; aEi = MIX > 0 ? Ei : (nInf > 0 ? 1 : 0); // aEi > 0: some route can carry bitten people
    rb1 = ae1 + mx * sb1; rb2 = ae2 + mx * sb2; // a minor route's bitten counts (the minor routes' mean shares)
  }
  const airFrom = w.airFrom;
  if (!(aEi > 0 && airFrom[i + 1] > airFrom[i])) return;
  // frightened people cancel trips; cordons hold the bitten in (SPEC §2.8.2, §2.7.6)
  const cI = s._aF[i] * (1 - K.FEAR_AIR * s.behaviour.F[i]) * (1 - s.behaviour.cordon[i]) / pop0[i], c1 = cI * ae1, c2 = cI * ae2;
  if (di && discreteAirZero(s, i, cI, spI ? 0 : aEi, spI, ae1 + ae2, mx, nGi)) return;
  const sc8 = s._sc;
  let nd;
  if (!spI) nd = airLoopPool(s, day, i);
  else {
    sc8[SC_CI] = cI; sc8[SC_AE1] = ae1; sc8[SC_AE2] = ae2; sc8[SC_RB1] = rb1; sc8[SC_RB2] = rb2; sc8[SC_MX] = mx; sc8[SC_EI] = Ei;
    nd = airLoopSplit(s, day, i);
  }
  const Rd = sc8[SC_RD], sc = sc8[SC_SC], sm1 = sc8[SC_SM1], sm2 = sc8[SC_SM2], minP = sc8[SC_MINP];
  const dE1 = s._dE1, dE2 = s._dE2;
  if (sc > 0) {
    if (spI) {
      // each region pays its own share: rate_r = cI·(MIX·Σ pdi + (1 − MIX)·(pop0_i/pop0_r)·Σ pdi·w_er) per bitten person
      tk[0] += sm1; tk[1] += sm2; dE1[i] -= sm1; dE2[i] -= sm2;
      const accR = s._accR, tE1 = s._tE1, tE2 = s._tE2, rdE1 = s._rdE1, rdE2 = s._rdE2;
      for (let r = ra0; r < ra1; r++) accR[r] = 0;
      for (let a = 0; a < nGi; a++) accR[agReg[gI0 + a]] = accA[a] + minP * adBar[gI0 + a];
      for (let r = ra0; r < ra1; r++) {
        const k = n + r, x1 = E1[k], x2 = E2[k];
        if (!(x1 + x2 > 0)) continue;
        const rate = cI * (MIX * sc + (1 - MIX) * (p0i / rPop0[r]) * accR[r]), d1 = rate * x1, d2 = rate * x2;
        tE1[r] += d1; rdE1[r] -= d1; tE2[r] += d2; rdE2[r] -= d2;
      }
    } else { const m1 = c1 * sc, m2 = c2 * sc; tk[0] += m1; tk[1] += m2; dE1[i] -= m1; dE2[i] -= m2; }
  }
  if (Rd > 0) {
    sc8[SC_AEI] = aEi; sc8[SC_P0I] = p0i; sc8[SC_MX] = mx;
    airDraws(s, P, day, i, nd, spI, ra0, ra1, gI0, nGi);
  }
}

// Package 5 (SPEC §7.3): a discrete source's air routes only feed one Poisson draw, kT = poisson(λ) on its air stream
// (λ = Rd·E_i one-pool, Rd split), and every route is then integer, so nothing else is computed from them. That draw is 0
// with exactly one uniform u when u ≤ e^−λ (poisson's first multiplication gives p = u ≤ L). With bounds from today's
// largest inF (≤ 1), the source's Σ airPerDay and, for a split source, the largest per-person counts, λ ≤ λ̄, so
// u < e^−λ̄·(1 − 1e-9) proves kT = 0: the stream advances by that one step and the routes are not walked. Also needed: λ > 0
// (proved from the smallest inF and airPerDay, so the draw happens at all) and λ̄ < 30 (poisson's product branch).
// Margins of 1e-9 cover every rounding of the sums and of Math.exp (each within 1 ulp). Returns true when it applies.
// λ > 0 needs every route's rate > 0 (cI·pMin·fMin) and, one-pool, E_i too (λ = Rd·E_i could underflow to 0 for a tiny
// E_i, when v6's poisson returns 0 without a draw), so both products are checked well above the subnormal range. The
// bound also assumes 0 ≤ REG_AIR_MIX ≤ 1, non-negative counts in a discrete split country's regions (gX ≥ 0), each
// route's departure shares summing to 1 within rounding, and every air destination inhabited (createWorld rejects an air
// edge to an uninhabited country).
// The inputs it reads (fMin and fMax, and in the loops _dPack's inF, pcA and its discrete and watch bits) are a snapshot
// taken once a day before 5a. That is exact: nothing in 5a or 5b writes _nMode, _watch, _inF or _pcA (the only mode
// write in travel is _sumCountry in 5c, after the air loops), so v6's fresh reads of mode[j] and watch[j] per route
// give the same values.
function discreteAirZero(s, i, cI, aE, spI, aSum, mx, nGi) {
  const w = s.world, fMin = s._sc[SC_FMIN], fMax = s._sc[SC_FMAX];
  const ad = s._air, S = ad.sum[i], pMin = ad.min[i];
  if (!(fMin > 0) || !(cI * (pMin * fMin) > 1e-280)) return false;
  if (!spI && !(aE * cI * (pMin * fMin) > 1e-280)) return false;
  let reUB;
  if (spI) {
    // re1 + re2 ≤ ae1 + ae2 + mx·(max gX1 + max gX2) (route shares sum to 1); positive since ae1 + ae2 > 0
    if (!(aSum * cI * (pMin * fMin) > 1e-280)) return false;
    const gX1 = s._gX1, gX2 = s._gX2;
    let m1 = 0, m2 = 0;
    for (let a = 0; a < nGi; a++) { if (gX1[a] > m1) m1 = gX1[a]; if (gX2[a] > m2) m2 = gX2[a]; }
    reUB = (aSum + mx * (m1 + m2)) * (1 + 1e-9);
  } else reUB = aE;
  const lamUB = cI * fMax * S * reUB * (1 + 1e-9);
  if (!(lamUB < 30)) return false;
  const Lmin = Math.exp(-lamUB) * (1 - 1e-9);
  // the next uniform of the source's air stream, not yet drawn
  const ar = s._arng;
  let st = ar[i] | 0;
  st = st + 0x6D2B79F5 | 0;
  let t = Math.imul(st ^ st >>> 15, 1 | st);
  t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
  if (!(((t ^ t >>> 14) >>> 0) / 4294967296 < Lmin)) return false;
  ar[i] = st;
  return true;
}

// the air routes of a one-pool source (every source while regions are off: the v5 loop, plus the arrivals in split
// destinations). Writes Rd, sc and turned to s._sc and the discrete routes' rates into rateBuf/edgeBuf; returns their count.
function airLoopPool(s, day, i) {
  const w = s.world, mode = s._nMode, regOn = s._regOn, split = w.split;
  // the source's discreteness and per-person rates, computed here as intlAir computes them (the same operations on the
  // same operands), so the loop holds them as machine values
  const di = mode[i] === 1;
  const cI = s._aF[i] * (1 - K.FEAR_AIR * s.behaviour.F[i]) * (1 - s.behaviour.cordon[i]) / w.pop0[i], c1 = cI * s._nE1[i], c2 = cI * s._nE2[i];
  const airFrom = w.airFrom, airTo = w.airTo, perDayA = w.airPerDay;
  const tp = s._tp, p1A = tp.p1, p2A = tp.p2, q12A = tp.q12;
  const inF = s._inF, pcA = s._pcA, watch = s._watch;
  const dE1 = s._dE1, dE2 = s._dE2, dZ = s._dZ, dX = s._dX;
  const rateBuf = s._rateBuf, edgeBuf = s._edgeBuf;
  const impA = s._impA, impMax = s._impMax, impEdge = s._impEdge;
  const aqE1 = s._aqE1, aqE2 = s._aqE2, aqZ = s._aqZ, aqX = s._aqX, mq = s._mq, aqG = s._aqG;
  const agFrom = w.agFrom, agReg = w.agReg, aMinor = w.aMinor, aaBarTop = w._aaBarTop, arOff = w.arOff, arW = w.arW, aTop = w._aTop;
  const hCount = s._hCount, hp = s._hp, cap = K.FLIGHTS_PER_DAY_CAP;
  const inMix = K.REG_AIR_IN_MIX, km = 1 - inMix;
  const zfTot = s._zfTot, zfCont = s._zfCont, zfBest = s._zfBest, zfEdge = s._zfEdge, zfFrom = s._zfFrom;
  let nd = 0, Rd = 0, sc = 0, turned = s._sc[SC_TURNED];
  // the capped list's admission threshold: a move of cnt >= 1 enters (or seeds) when cnt > thr (−∞ while the heap has room)
  let thr = s._hSize < cap ? -Infinity : hCount[hp[0]];
  const ap = s._air.pack, dp = s._dPack;
  for (let e = airFrom[i], eEnd = airFrom[i + 1], o = 4 * e; e < eEnd; e++, o += 4) {
    const j = airTo[e], q = 4 * j;
    const pdi = ap[o] * dp[q];
    if (!(pdi > 0)) continue;
    const code = dp[q + 2];
    if (di || (code & 1) !== 0) { const rate = cI * pdi; rateBuf[nd] = rate; edgeBuf[nd++] = e; Rd += rate; continue; }
    // both ends continuous (so j is neither Untouched nor Cleared: no seeding)
    const m1 = c1 * pdi, m2 = c2 * pdi;
    const z1 = m1 * ap[o + 1], z2 = m2 * ap[o + 2], prog = (m1 - z1) * ap[o + 3], zt = z1 + z2, zc = zt * dp[q + 1];
    sc += pdi;
    dE1[j] += m1 - z1 - prog; dE2[j] += m2 - z2 + prog; dZ[j] += zt - zc; dX[j] += zc;
    let tr = -1;
    if ((code & 4) !== 0) {
      // arrivals by the destination's airport groups: the route's shares (the block's single row), or for a minor
      // route pooled per country and spread by the minor routes' mean shares after travel
      const q1 = km * (m1 - z1 - prog), q2 = km * (m2 - z2 + prog), qz = km * (zt - zc), qx = km * zc;
      if (inMix > 0) { aqE1[j] += inMix * (m1 - z1 - prog); aqE2[j] += inMix * (m2 - z2 + prog); aqZ[j] += inMix * (zt - zc); aqX[j] += inMix * zc; }
      const gJ0 = agFrom[j];
      if (aMinor[e] === 1) {
        const q4 = 4 * j;
        mq[q4] += q1; mq[q4 + 1] += q2; mq[q4 + 2] += qz; mq[q4 + 3] += qx;
        tr = agReg[gJ0 + aaBarTop[j]];
      } else {
        const ob = arOff[e];
        for (let g = gJ0, g4 = 4 * gJ0, b = 0; g < agFrom[j + 1]; g++, g4 += 4, b++) {
          const v = arW[ob + b];
          aqG[g4] += q1 * v; aqG[g4 + 1] += q2 * v; aqG[g4 + 2] += qz * v; aqG[g4 + 3] += qx * v;
        }
        tr = agReg[gJ0 + aTop[e]];
      }
    }
    turned += zt;
    if ((code & 2) !== 0) {
      if (zt > 0) { zfTot[j] += zt; zfCont[j] += zc; if (zt > zfBest[j]) { zfBest[j] = zt; zfEdge[j] = e; zfFrom[j] = i; } }
      const b = m1 + m2 - zt;
      if (b > 0) { impA[j] += b; if (b > impMax[j]) { impMax[j] = b; impEdge[j] = e; } }
    }
    const cnt = m1 + m2;
    if (cnt >= 1 && cnt > thr) { recordMove(s, day, i, j, 0, e, cnt, zt, zc, -1, tr, -1); thr = s._hSize < cap ? -Infinity : hCount[hp[0]]; }
  }
  const sc8 = s._sc;
  sc8[SC_RD] = Rd; sc8[SC_SC] = sc; sc8[SC_SM1] = 0; sc8[SC_SM2] = 0; sc8[SC_MINP] = 0;
  s._sc[SC_TURNED] = turned;
  return nd;
}

// the air routes of a split source: each route's bitten counts ẽ1, ẽ2 from its departure shares (a minor continuous
// route: the mean shares); on a continuous route Σ pdi·w_ea per infected group a (accA; minP on minor routes), for the
// debits. Writes Rd, sc, sm1, sm2, minP and turned to s._sc and the discrete routes' rates; returns their count.
function airLoopSplit(s, day, i) {
  const w = s.world, n = s.n, mode = s._nMode, split = w.split;
  const sc8 = s._sc, cI = sc8[SC_CI], ae1 = sc8[SC_AE1], ae2 = sc8[SC_AE2], rb1 = sc8[SC_RB1], rb2 = sc8[SC_RB2], mx = sc8[SC_MX], Ei = sc8[SC_EI];
  let turned = s._sc[SC_TURNED];
  const di = mode[i] === 1;
  const E1 = s._nE1, E2 = s._nE2;
  const airFrom = w.airFrom, airTo = w.airTo, perDayA = w.airPerDay;
  const tp = s._tp, p1A = tp.p1, p2A = tp.p2, q12A = tp.q12;
  const inF = s._inF, pcA = s._pcA, watch = s._watch;
  const dE1 = s._dE1, dE2 = s._dE2, dZ = s._dZ, dX = s._dX;
  const rateBuf = s._rateBuf, edgeBuf = s._edgeBuf;
  const impA = s._impA, impMax = s._impMax, impEdge = s._impEdge;
  const aqE1 = s._aqE1, aqE2 = s._aqE2, aqZ = s._aqZ, aqX = s._aqX, mq = s._mq, aqG = s._aqG;
  const MIX = K.REG_AIR_MIX, rPop0 = w.rPop0, agFrom = w.agFrom, agReg = w.agReg, rGroup = w.rGroup, rFirst = w.rFirst;
  const arOff = w.arOff, arW = w.arW, adOff = w.adOff, adW = w.adW, aaOff = w.aaOff, aaW = w.aaW;
  const aMinor = w.aMinor, adBar = w.adBar, aaBarTop = w._aaBarTop;
  const accA = s._accA, gX1 = s._gX1, gX2 = s._gX2, gY1 = s._gY1, gY2 = s._gY2;
  const hCount = s._hCount, hp = s._hp, cap = K.FLIGHTS_PER_DAY_CAP;
  const inMix = K.REG_AIR_IN_MIX, km = 1 - inMix;
  const gI0 = agFrom[i], nGi = agFrom[i + 1] - gI0, p0i = w.pop0[i], ra0 = rFirst[i], ra1 = rFirst[i + 1];
  // the source's airport groups holding bitten people (gX1 or gX2 not 0), in increasing order
  const infA = s._infA;
  let nInfA = 0;
  for (let a = 0, nG = agFrom[i + 1] - agFrom[i]; a < nG; a++) if (!(gX1[a] === 0 && gX2[a] === 0)) infA[nInfA++] = a;
  let nd = 0, Rd = 0, sc = 0, sm1 = 0, sm2 = 0, minP = 0;
  let thr = s._hSize < cap ? -Infinity : hCount[hp[0]];
  for (let e = airFrom[i], eEnd = airFrom[i + 1]; e < eEnd; e++) {
    const j = airTo[e];
    const pdi = perDayA[e] * inF[j];
    if (!(pdi > 0)) continue;
    const cont = !(di || mode[j] === 1), minor = aMinor[e] === 1;
    let re1, re2;
    if (minor || nGi === 1) { re1 = rb1; re2 = rb2; if (cont) minP += pdi; } // one group: every route's share is 1
    else {
      let s1 = 0, s2 = 0;
      const o = adOff[e];
      if (cont) for (let a = 0; a < nGi; a++) { const wv = adW[o + a]; s1 += wv * gX1[a]; s2 += wv * gX2[a]; accA[a] += pdi * wv; }
      else for (let a = 0; a < nGi; a++) { const wv = adW[o + a]; s1 += wv * gX1[a]; s2 += wv * gX2[a]; }
      re1 = ae1 + mx * s1; re2 = ae2 + mx * s2;
    }
    if (!cont) { const rate = cI * pdi * (re1 + re2); if (rate > 0) { rateBuf[nd] = rate; edgeBuf[nd++] = e; Rd += rate; } continue; }
    const m1 = cI * pdi * re1, m2 = cI * pdi * re2;
    const z1 = m1 * p1A[e], z2 = m2 * p2A[e], prog = (m1 - z1) * q12A[e], zt = z1 + z2, zc = zt * pcA[j];
    sc += pdi; sm1 += m1; sm2 += m2;
    const q1 = m1 - z1 - prog, q2 = m2 - z2 + prog, qz = zt - zc;
    dE1[j] += q1; dE2[j] += q2; dZ[j] += qz; dX[j] += zc;
    let tr = -1;
    if (split[j] === 1) {
      // arrivals by the destination's airport groups, from the groups that took off (spreadBlock), or for a minor
      // route pooled per country and spread by the minor routes' mean shares after travel
      const gJ0 = agFrom[j];
      if (inMix > 0) { aqE1[j] += inMix * q1; aqE2[j] += inMix * q2; aqZ[j] += inMix * qz; aqX[j] += inMix * zc; }
      if (minor) {
        const q = 4 * j;
        mq[q] += km * q1; mq[q + 1] += km * q2; mq[q + 2] += km * qz; mq[q + 3] += km * zc;
        tr = agReg[gJ0 + aaBarTop[j]];
      } else {
        // group b receives E1 boarders f1·(ae1·v_b + mx·Σ_a s_ab·x1_a) and E2 boarders f2·(ae2·v_b + mx·Σ_a s_ab·x2_a)
        // (s: the route's block, row-major; v: its arrival shares), turned in flight and on the tarmac as the route's total
        // (package 5: gY_b = Σ_a s_ab·x_a is summed for one b at a time, over the source's groups holding bitten people in
        // increasing a, the order and the operands of v6's row-by-row pass; the scratch gY keeps the same values)
        const nGj = agFrom[j + 1] - gJ0, oa = aaOff[e], ro0 = arOff[e];
        const f1 = re1 > 0 ? km * m1 / re1 : 0, f2 = re2 > 0 ? km * m2 / re2 : 0, p1e = p1A[e], p2e = p2A[e], q12e = q12A[e], pcj = pcA[j];
        let bv = -1;
        for (let b = 0, g4 = 4 * gJ0; b < nGj; b++, g4 += 4) {
          let y1 = 0, y2 = 0;
          for (let t = 0; t < nInfA; t++) { const a = infA[t], sv = arW[ro0 + a * nGj + b]; y1 += sv * gX1[a]; y2 += sv * gX2[a]; }
          gY1[b] = y1; gY2[b] = y2;
          const vb = aaW[oa + b], b1 = f1 * (ae1 * vb + mx * y1), b2 = f2 * (ae2 * vb + mx * y2);
          if (!(b1 + b2 > 0)) continue;
          const bz1 = b1 * p1e, bz2 = b2 * p2e, bpr = (b1 - bz1) * q12e, bzt = bz1 + bz2, bzc = bzt * pcj;
          aqG[g4] += b1 - bz1 - bpr; aqG[g4 + 1] += b2 - bz2 + bpr; aqG[g4 + 2] += bzt - bzc; aqG[g4 + 3] += bzc;
          if (b1 + b2 > bv) { bv = b1 + b2; tr = agReg[gJ0 + b]; }
        }
      }
    }
    turned += zt;
    if (watch[j] === 1) {
      if (zt > 0) noticeFlight(s, i, j, e, zt, zc);
      const b = m1 + m2 - zt;
      if (b > 0) { impA[j] += b; if (b > impMax[j]) { impMax[j] = b; impEdge[j] = e; } }
    }
    const cnt = m1 + m2;
    if (cnt >= 1 && cnt > thr) {
      // the home region giving the most (a_er·(E1 + E2)) and the airport group flying the most, by the shares used
      const wS = minor ? adBar : adW, o = minor ? gI0 : adOff[e];
      let fr = -1, dg = -1, bv = 0, gv = -1;
      for (let r = ra0; r < ra1; r++) {
        const g = rGroup[r], a = MIX + (g >= 0 ? (1 - MIX) * wS[o + g] * p0i / rPop0[r] : 0), v = a * (E1[n + r] + E2[n + r]);
        if (v > bv) { bv = v; fr = r; }
      }
      for (let a = 0; a < nGi; a++) {
        const r = agReg[gI0 + a], v = wS[o + a] * (MIX * Ei + mx * (E1[n + r] + E2[n + r]) / rPop0[r]);
        if (v > gv) { gv = v; dg = r; }
      }
      recordMove(s, day, i, j, 0, e, cnt, zt, zc, fr, tr, dg);
      thr = s._hSize < cap ? -Infinity : hCount[hp[0]];
    }
  }
  sc8[SC_RD] = Rd; sc8[SC_SC] = sc; sc8[SC_SM1] = sm1; sc8[SC_SM2] = sm2; sc8[SC_MINP] = minP;
  s._sc[SC_TURNED] = turned;
  return nd;
}

// the integer air moves of source i: one Poisson draw for all its routes with a discrete end, split over them
function airDraws(s, P, day, i, nd, spI, ra0, ra1, gI0, nGi) {
  const sc8 = s._sc, Rd = sc8[SC_RD], aEi = sc8[SC_AEI], p0i = sc8[SC_P0I], mx = sc8[SC_MX];
  const w = s.world, n = s.n, regOn = s._regOn, split = w.split, rFirst = w.rFirst;
  const E1 = s._nE1, E2 = s._nE2, tk = s._tk;
  const e1 = E1[i], e2 = E2[i];
  const ar = s._arng, grng = s._grng;
  const airTo = w.airTo, tp = s._tp, p1A = tp.p1, p2A = tp.p2, q12A = tp.q12, pcA = s._pcA, watch = s._watch;
  const rateBuf = s._rateBuf, edgeBuf = s._edgeBuf, cntBuf = s._cntBuf;
  const dE1 = s._dE1, dE2 = s._dE2, dZ = s._dZ, dX = s._dX;
  const impA = s._impA, impMax = s._impMax, impEdge = s._impEdge;
  const MIX = K.REG_AIR_MIX, rPop0 = w.rPop0, agFrom = w.agFrom, agReg = w.agReg, rGroup = w.rGroup, rAirAcc = w.rAirAcc;
  const arOff = w.arOff, arW = w.arW, adOff = w.adOff, adW = w.adW;
  const tE1 = s._tE1, tE2 = s._tE2, rdE1 = s._rdE1, rdE2 = s._rdE2, wDep = s._wDep;
  let a2 = spI ? availOf(n, E2, tE2, ra0, ra1, null, rAirAcc) : Math.max(0, Math.floor(e2 - tk[1]));
  const a1 = spI ? availOf(n, E1, tE1, ra0, ra1, null, rAirAcc) : Math.max(0, Math.floor(e1 - tk[0]));
  let kT = spI ? poisson(ar, i, Rd) : poisson(ar, i, Rd * aEi);
  if (kT > a1 + a2) kT = a1 + a2;
  if (!(kT > 0)) return;
  let turned = s._sc[SC_TURNED];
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
    tk[0] += k1; tk[1] += k2;
    let fr = -1, dg = -1, ga = -1, gb = -1;
    const spJ = regOn && split[j] === 1;
    if (spI) {
      // the route's per-person access of every region, then the capped allocation (§2.8.6)
      const o = adOff[e];
      for (let r = ra0; r < ra1; r++) { const g = rGroup[r]; wDep[r] = MIX + (g >= 0 ? (1 - MIX) * adW[o + g] * p0i / rPop0[r] : 0); }
      takeInt(s, i, E2, tE2, rdE2, k2, ra0, ra1, null, wDep);
      takeInt(s, i, E1, tE1, rdE1, k1, ra0, ra1, null, wDep);
      fr = topGive(s._rGive, ra0, ra1, null);
      // the airport group they fly from (a) and, into a split country, the group they land in (b): one draw of
      // (a, b) ∝ s_ab·(MIX + (1 − MIX)·(pop0_i/pop0_fr)·[a is fr's group]) on the source's allocation stream;
      // into a one-pool country, the most likely a (no draw)
      const gf = fr >= 0 ? rGroup[fr] : -1, own = gf >= 0 ? (1 - MIX) * p0i / rPop0[fr] : 0;
      const nGj = spJ ? agFrom[j + 1] - agFrom[j] : 1, ob = arOff[e];
      if (spJ) {
        let W = 0;
        for (let a = 0; a < nGi; a++) W += adW[o + a] * (MIX + (a === gf ? own : 0));
        const flat = !(W > 0); // (REG_AIR_MIX 0 and a lead region without an airport) the route's own shares
        if (flat) W = 1;
        let u = rnd(grng, i) * W, hit = false;
        for (let a = 0; a < nGi && !hit; a++) {
          const f = flat ? 1 : MIX + (a === gf ? own : 0);
          if (!(f > 0)) continue;
          for (let b = 0; b < nGj; b++) {
            const v = arW[ob + a * nGj + b] * f;
            if (!(v > 0)) continue;
            ga = a; gb = b; u -= v;
            if (u < 0) { hit = true; break; }
          }
        }
      } else {
        let bv = -1;
        for (let a = 0; a < nGi; a++) { const v = adW[o + a] * (MIX + (a === gf ? own : 0)); if (v > bv) { bv = v; ga = a; } }
      }
      if (ga >= 0) dg = agReg[gI0 + ga];
    } else if (spJ) {
      // from a one-pool country: the landing group ∝ the route's arrival shares, on the destination's stream
      const nGj = agFrom[j + 1] - agFrom[j], ob = arOff[e];
      let u = rnd(grng, j);
      for (let b = 0; b < nGj; b++) { const v = arW[ob + b]; if (!(v > 0)) continue; gb = b; u -= v; if (u < 0) break; }
    }
    const z2 = k2 > 0 ? binom(ar, i, k2, p2A[e]) : 0;
    const z1 = k1 > 0 ? binom(ar, i, k1, p1A[e]) : 0;
    const prog = k1 - z1 > 0 ? binom(ar, i, k1 - z1, q12A[e]) : 0;
    const zt = z1 + z2, zc = zt > 0 ? binom(ar, i, zt, pcA[j]) : 0;
    dE1[i] -= k1; dE2[i] -= k2;
    dE1[j] += k1 - z1 - prog; dE2[j] += k2 - z2 + prog; dZ[j] += zt - zc; dX[j] += zc;
    let tr = -1;
    if (spJ) {
      tr = gb >= 0 ? agReg[agFrom[j] + gb] : rFirst[j];
      // REG_AIR_IN_MIX (0 as shipped): that share of arrivals lands by people instead
      if (K.REG_AIR_IN_MIX > 0 && rnd(grng, j) < K.REG_AIR_IN_MIX) tr = pickR(s, j, rFirst[j], rFirst[j + 1], null, rPop0);
      deliver(s, tr, 2, i, k1 - z1 - prog, k2 - z2 + prog, zt - zc, zc);
    }
    turned += zt;
    if (watch[j] === 1) {
      if (zt > 0) noticeFlight(s, i, j, e, zt, zc);
      const b = c - zt;
      if (b > 0) { impA[j] += b; if (b > impMax[j]) { impMax[j] = b; impEdge[j] = e; } }
    }
    recordMove(s, day, i, j, 0, e, c, zt, zc, fr, tr, dg);
  }
  s._sc[SC_TURNED] = turned;
}

// Land and links: per edge, drawn on the destination's stream when either end is discrete. Bitten people follow
// crossing volumes and openness classes (landShareE), zombies border length and terrain (landShareZ); cordons
// hold both back at the source, fear at the destination turns bitten people away (SPEC §2.8.4). A split source
// uses Σ b_er·E_r and Σ b_er·Z_r over the regions attached to the edge; a split destination receives in the
// regions attached to the reverse edge, ∝ f.
function intlLand(s, P, day, i) {
  const w = s.world, n = s.n, st = s.state, status = st.status, flags = st.flags, gd = s._govDown;
  const E1 = s._nE1, E2 = s._nE2, Z = s._nZ, mode = s._nMode, rs = s._rng;
  const regOn = s._regOn, split = w.split, gov = w.gov, mil = w.mil;
  const e1 = E1[i], e2 = E2[i], z = Z[i], Ei = e1 + e2;
  const di = mode[i] === 1, spI = regOn && split[i] === 1;
  const tk = s._tk, cordA = s.behaviour.cordon, Fl = s.behaviour.F, coldA = s._cold;
  const landFrom = w.landFrom, landTo = w.landTo, landIsLink = w.landIsLink, landShareE = w.landShareE, landShareZ = w.landShareZ;
  const flowE = s.landFlowE;
  const lrFrom = w.lrFrom, lrReg = w.lrReg, lrB = w.lrB, lrF = w.lrF, landRev = w._landRev, lrTop = w._lrTop;
  const tE1 = s._tE1, tE2 = s._tE2, tZ = s._tZ, rdE1 = s._rdE1, rdE2 = s._rdE2, rdZ = s._rdZ;
  const dE1 = s._dE1, dE2 = s._dE2, dZ = s._dZ, effB = s._effB;
  const baseE = K.LAND_E * (govDownOf(status, gd, i) ? K.REFUGEE_MULT : 1) * (1 - cordA[i]);
  const baseZ = K.LAND_Z * P.mobility * coldA[i] * (1 - K.CORDON_ZOMBIE * cordA[i]);
  for (let e = landFrom[i]; e < landFrom[i + 1]; e++) {
    const j = landTo[e], link = landIsLink[e] === 1;
    const bc = (flags[j] & BORDER_CLOSED) !== 0;
    const rE = baseE * landShareE[e] * (bc ? 1 - (0.6 + 0.35 * gov[j]) : 1) * (1 - K.FEAR_LAND * Fl[j]);
    const rZ = baseZ * landShareZ[e] * (link ? K.LINK_Z_MULT : 1) * (bc ? (status[j] === LOCKDOWN ? 1 - 0.6 * mil[j] : 1 - 0.25 * mil[j]) : 1);
    const md = link ? 2 : 1;
    const l0 = spI ? lrFrom[e] : 0, l1 = spI ? lrFrom[e + 1] : 0;
    if (spI) eff3(s, l0, l1, lrReg, lrB);
    const le1 = spI ? effB[0] : e1, le2 = spI ? effB[1] : e2, lz = spI ? effB[2] : z, lEi = spI ? le1 + le2 : Ei;
    const spJ = regOn && split[j] === 1, er = spJ ? landRev[e] : -1, kind = link ? 4 : 3;
    if (di || mode[j] === 1) {
      let kE = lEi > 0 ? poisson(rs, j, rE * lEi) : 0;
      let kZ = lz > 0 ? poisson(rs, j, rZ * lz) : 0;
      let k1 = 0, k2 = 0;
      if (kE > 0) {
        const a2 = spI ? availOf(n, E2, tE2, l0, l1, lrReg, lrB) : Math.max(0, Math.floor(e2 - tk[1]));
        const a1 = spI ? availOf(n, E1, tE1, l0, l1, lrReg, lrB) : Math.max(0, Math.floor(e1 - tk[0]));
        if (kE > a1 + a2) kE = a1 + a2;
        k2 = kE < a2 ? kE : a2; k1 = kE - k2;
      }
      if (kZ > 0) { const az = spI ? availOf(n, Z, tZ, l0, l1, lrReg, lrB) : Math.max(0, Math.floor(z - tk[2])); if (kZ > az) kZ = az; }
      if (kE + kZ <= 0) continue;
      flowE[e] += k1 + k2;
      tk[0] += k1; tk[1] += k2; tk[2] += kZ;
      let fr = -1, tr = -1;
      if (spI) {
        takeInt(s, i, E2, tE2, rdE2, k2, l0, l1, lrReg, lrB);
        takeInt(s, i, E1, tE1, rdE1, k1, l0, l1, lrReg, lrB);
        takeInt(s, i, Z, tZ, rdZ, kZ, l0, l1, lrReg, lrB);
        fr = topGive(s._rGive, l0, l1, lrReg);
      }
      dE1[i] -= k1; dE2[i] -= k2; dZ[i] -= kZ; dE1[j] += k1; dE2[j] += k2; dZ[j] += kZ;
      if (spJ) { tr = pickR(s, j, lrFrom[er], lrFrom[er + 1], lrReg, lrF); deliver(s, tr, kind, i, k1, k2, kZ, 0); }
      recordMove(s, day, i, j, md, e, kE + kZ, kZ, 0, fr, tr, -1);
    } else {
      const m1 = rE * le1, m2 = rE * le2, mz = rZ * lz;
      flowE[e] += m1 + m2;
      tk[0] += m1; tk[1] += m2; tk[2] += mz;
      if (spI) takeCont(s, rE, rE, rZ, l0, l1, lrReg, lrB);
      dE1[i] -= m1; dE2[i] -= m2; dZ[i] -= mz; dE1[j] += m1; dE2[j] += m2; dZ[j] += mz;
      if (spJ) giveCont(s, j, m1, m2, mz, 0, lrFrom[er], lrFrom[er + 1], lrReg, lrF, kind);
      if (m1 + m2 + mz >= 1)
        recordMove(s, day, i, j, md, e, m1 + m2 + mz, mz, 0, spI ? topW(s, l0, l1, lrReg, lrB) : -1, spJ ? lrReg[lrFrom[er] + lrTop[er]] : -1, -1);
    }
  }
}

// Sea routes (realism package 3, SPEC §2.8.5): bitten people only (zombies and hiders never sail), E2 first, from
// what the earlier edges left; drawn on the destination's stream when either end is discrete. The source's
// cordons, a sealed border and fear at the destination act as on land; from a state whose government is down every
// route carries the exodus share. An edge with share 0 (an undocumented direction) draws nothing. A split country
// sails from and to the region holding the route's port (b = pop0_i/pop0_r).
function intlSea(s, P, day, i) {
  const w = s.world, n = s.n, st = s.state, status = st.status, flags = st.flags, gd = s._govDown;
  const E1 = s._nE1, E2 = s._nE2, mode = s._nMode, rs = s._rng;
  const regOn = s._regOn, split = w.split, gov = w.gov, pop0 = w.pop0;
  const e1 = E1[i], e2 = E2[i], Ei = e1 + e2;
  const di = mode[i] === 1, spI = regOn && split[i] === 1;
  const tk = s._tk, cordA = s.behaviour.cordon, Fl = s.behaviour.F;
  const seaFrom = w.seaFrom, seaTo = w.seaTo, seaShA = w.seaShareE, seaExA = w.seaExShareE, seaFlowE = s.seaFlowE;
  const srFrom = w.srFrom, srReg = w.srReg, seaRev = w._seaRev;
  const tE1 = s._tE1, tE2 = s._tE2, rdE1 = s._rdE1, rdE2 = s._rdE2;
  const dE1 = s._dE1, dE2 = s._dE2;
  const down = govDownOf(status, gd, i);
  const baseS = K.LAND_E * (1 - cordA[i]);
  for (let e = seaFrom[i]; e < seaFrom[i + 1]; e++) {
    const share = down ? seaExA[e] : seaShA[e];
    if (!(share > 0)) continue;
    const j = seaTo[e];
    const bc = (flags[j] & BORDER_CLOSED) !== 0;
    const rS = baseS * share * (bc ? 1 - (0.6 + 0.35 * gov[j]) : 1) * (1 - K.FEAR_LAND * Fl[j]);
    let se1 = e1, se2 = e2, sEi = Ei, pr = -1;
    if (spI) { pr = srReg[srFrom[e]]; const b = pop0[i] / w.rPop0[pr]; se1 = b * E1[n + pr]; se2 = b * E2[n + pr]; sEi = se1 + se2; }
    const spJ = regOn && split[j] === 1, tr = spJ ? srReg[srFrom[seaRev[e]]] : -1;
    if (di || mode[j] === 1) {
      let kE = poisson(rs, j, rS * sEi);
      if (kE <= 0) continue;
      const a2 = spI ? Math.max(0, Math.floor(E2[n + pr] - tE2[pr])) : Math.max(0, Math.floor(e2 - tk[1]));
      const a1 = spI ? Math.max(0, Math.floor(E1[n + pr] - tE1[pr])) : Math.max(0, Math.floor(e1 - tk[0]));
      if (kE > a1 + a2) kE = a1 + a2;
      if (kE <= 0) continue;
      const k2 = kE < a2 ? kE : a2, k1 = kE - k2;
      seaFlowE[e] += kE;
      tk[0] += k1; tk[1] += k2;
      if (spI) { tE1[pr] += k1; tE2[pr] += k2; rdE1[pr] -= k1; rdE2[pr] -= k2; }
      dE1[i] -= k1; dE2[i] -= k2; dE1[j] += k1; dE2[j] += k2;
      if (spJ) deliver(s, tr, 5, i, k1, k2, 0, 0);
      recordMove(s, day, i, j, 3, e, kE, 0, 0, pr, tr, -1);
    } else {
      const m1 = rS * se1, m2 = rS * se2;
      seaFlowE[e] += m1 + m2;
      tk[0] += m1; tk[1] += m2;
      if (spI) { tE1[pr] += m1; tE2[pr] += m2; rdE1[pr] -= m1; rdE2[pr] -= m2; }
      dE1[i] -= m1; dE2[i] -= m2; dE1[j] += m1; dE2[j] += m2;
      if (spJ) deliver(s, tr, 5, -1, m1, m2, 0, 0);
      if (m1 + m2 >= 1) recordMove(s, day, i, j, 3, e, m1 + m2, 0, 0, pr, tr, -1);
    }
  }
}

// 5c. the deltas of one-pool countries; then (regions) the pooled continuous air arrivals, the region deltas, and the
// rounding after travel (§2.8.6): every discrete region holding a fraction in E1, E2, Z or C is rounded at random, in
// region order and in the order E1, E2, Z, C, on its country's domestic stream; the residue goes to S, or to X if S
// would go negative (as in the mode switch). Then each split country's node is rewritten from its regions.
function stepApply(s) {
  const w = s.world, n = s.n, regOn = s._regOn, split = w.split, rFirst = w.rFirst;
  const S = s._nS, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, C = s._nC, X = s._nX, mode = s._nMode;
  const dE1 = s._dE1, dE2 = s._dE2, dZ = s._dZ, dX = s._dX;
  for (let i = 0; i < n; i++) {
    if (regOn && split[i] === 1) continue; // a split country's node is rewritten from its regions below
    if (dE1[i] !== 0) E1[i] += dE1[i];
    if (dE2[i] !== 0) E2[i] += dE2[i];
    if (dZ[i] !== 0) Z[i] += dZ[i];
    if (dX[i] !== 0) X[i] += dX[i];
  }
  if (!regOn) return;
  const nR = w.nR, agFrom = w.agFrom, agReg = w.agReg, aaBar = w.aaBar, mq = s._mq, aqG = s._aqG;
  const aqE1 = s._aqE1, aqE2 = s._aqE2, aqZ = s._aqZ, aqX = s._aqX;
  const rdE1 = s._rdE1, rdE2 = s._rdE2, rdZ = s._rdZ, rdX = s._rdX, drng = s._drng;
  // continuous air arrivals, pooled per region (each route's arrivals by the groups holding its arrival airports),
  // and the REG_AIR_IN_MIX share (0 as shipped) pooled per country and spread by people
  for (let j = 0; j < n; j++) { // minor routes' arrivals, by the mean arrival shares
    const q = 4 * j;
    if (mq[q] === 0 && mq[q + 1] === 0 && mq[q + 2] === 0 && mq[q + 3] === 0) continue;
    for (let g = agFrom[j], g4 = 4 * g; g < agFrom[j + 1]; g++, g4 += 4) {
      const v = aaBar[g];
      aqG[g4] += mq[q] * v; aqG[g4 + 1] += mq[q + 1] * v; aqG[g4 + 2] += mq[q + 2] * v; aqG[g4 + 3] += mq[q + 3] * v;
    }
  }
  for (let g = 0, nG = aqG.length >> 2; g < nG; g++) {
    const q1 = aqG[4 * g], q2 = aqG[4 * g + 1], qz = aqG[4 * g + 2], qx = aqG[4 * g + 3];
    if (q1 !== 0 || q2 !== 0 || qz !== 0 || qx !== 0) deliver(s, agReg[g], 2, -1, q1, q2, qz, qx);
  }
  for (let j = 0; j < n; j++) {
    if (split[j] !== 1) continue;
    const q1 = aqE1[j], q2 = aqE2[j], qz = aqZ[j], qx = aqX[j];
    if (q1 !== 0 || q2 !== 0 || qz !== 0 || qx !== 0) giveCont(s, j, q1, q2, qz, qx, rFirst[j], rFirst[j + 1], null, w.rPop0, 2);
  }
  for (let r = 0; r < nR; r++) {
    const k = n + r;
    if (rdE1[r] !== 0) E1[k] += rdE1[r];
    if (rdE2[r] !== 0) E2[k] += rdE2[r];
    if (rdZ[r] !== 0) Z[k] += rdZ[r];
    if (rdX[r] !== 0) X[k] += rdX[r];
  }
  for (let i = 0; i < n; i++) {
    if (split[i] !== 1) continue;
    for (let r = rFirst[i]; r < rFirst[i + 1]; r++) {
      const k = n + r;
      if (mode[k] !== 1) continue;
      let res = 0, v, fl, x;
      x = E1[k]; if (x !== (fl = Math.floor(x))) { v = rnd(drng, i) < x - fl ? fl + 1 : fl; res += x - v; E1[k] = v; }
      x = E2[k]; if (x !== (fl = Math.floor(x))) { v = rnd(drng, i) < x - fl ? fl + 1 : fl; res += x - v; E2[k] = v; }
      x = Z[k]; if (x !== (fl = Math.floor(x))) { v = rnd(drng, i) < x - fl ? fl + 1 : fl; res += x - v; Z[k] = v; }
      x = C[k]; if (x !== (fl = Math.floor(x))) { v = rnd(drng, i) < x - fl ? fl + 1 : fl; res += x - v; C[k] = v; }
      if (res !== 0) { if (S[k] + res >= 0) S[k] += res; else X[k] += res; }
    }
    s._sumCountry(i);
  }
}

// 6. status sweep: arrivals, zombie flights, cleared, fallen
function stepSweep(s, P, day) {
  const w = s.world, st = s.state, n = s.n;
  const S = s._nS, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, C = s._nC, R = s._nR, mode = s._nMode;
  const status = st.status, gd = s._govDown, detectDay = st.detectDay;
  const inhab = w.inhabited, pop0 = w.pop0, health = w.health;
  const respOn = P.responses, lockAt = s._lockAt, lowDays = s._lowDays;
  const Fl = s.behaviour.F, learnA = s.behaviour.learn, hideEp = s._hideEp, relR = s._relR;
  const zfTot = s._zfTot, zfCont = s._zfCont, zfEdge = s._zfEdge, zfFrom = s._zfFrom;
  const regionHit = s._regionHit, preStatus = s._preStatus;
  preStatus.set(status); // zombie-flight notices go by the status before today's arrivals
  const seededRecs = s._seeded;
  for (let q = 0; q < seededRecs.length; q++) {
    const f = seededRecs[q];
    const j = f.to, i = f.from, sj = status[j];
    if (sj === CLEAN) {
      status[j] = HIDDEN;
      st.firstDay[j] = day; st.source[j] = i; s._arrDay[j] = day;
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
        const city = a ? (a.city || a.name) : s._name(i);
        text = `Infection lands in ${s._name(j)} on a flight from ${city}${a && a.iata ? ` (${a.iata})` : ""}`;
      } else if (f.mode === "land") text = `${s._name(j, CAP)} reports cases across the ${s._name(i, BARE)} border`;
      else if (f.mode === "sea") text = w._seaRouteKind[f.route] === 1 ? `Boats from ${s._name(i)} bring the infection to ${s._name(j)}`
        : `Infection reaches ${s._name(j)} on a ferry from ${s._name(i)}`;
      else text = `Infection crosses into ${s._name(j)} from ${s._name(i)} by fixed link`;
      const ad = {from: w.countries[i].key, via: f.mode, fromAirport: f.fromAirport, toAirport: f.toAirport, n: f.count};
      if (f.mode === "sea") ad.route = f.route;
      ad.region = f.toRegion; // package 4: the region it landed in (−1 for a one-pool country)
      s._emit("arrival", j, text, pri, ad);
    } else if (sj === CLEARED) {
      status[j] = detectDay[j] >= 0 ? DETECTED : HIDDEN;
      s._arrDay[j] = day;
      const quick = s._clearDay[j] >= 0 && day - s._clearDay[j] <= 30;
      s._emit("reinfected", j, `Infection returns to ${s._name(j)}`, quick ? 15 : 30, {});
      // A government that never admitted its earlier outbreak may cover this one up too (SPEC §2.6.2)
      if (status[j] === DETECTED && st.announceDay[j] < 0 && s._annAt[j] < 0) s._startAnnouncement(j, "local");
    }
  }
  // Zombie flights (realism package 1): passengers who turned in flight are seen on landing. A country that had not
  // detected the outbreak (Untouched, Undetected or Cleared before today's arrivals) reports the day's zombie flights
  // in one zombieFlight event (at least one whole zombie aboard; "contained" when fewer than half a zombie got past
  // the airport crews). The first notice anywhere raises the global alert, and uncontained zombies make an undetected
  // country detect the outbreak that day. Each country reports once per kind until it is next declared Cleared: a
  // contained flight, then zombies getting through (only the second can follow the first).
  // Realism package 3 (SPEC §2.8.3): zombies walking off a plane into a country that is denying now (including a denial
  // that today's arrivals restarted) force its announcement, a leak by flight, instead of a zombieFlight notice.
  const zfDay = s._zfDay, zfKind = s._zfKind;
  for (let j = 0; j < n; j++) {
    const zt = zfTot[j];
    if (!(zt >= 1)) continue;
    if (respOn && P.denial && s._denying(j) && zt - zfCont[j] >= 0.5) {
      s._announce(j, "leak", {flight: true, edge: zfEdge[j], from: zfFrom[j], zombies: zt, contained: zfCont[j]});
      continue;
    }
    const sj = preStatus[j];
    if (sj !== CLEAN && sj !== HIDDEN && sj !== CLEARED) continue;
    const zc = zfCont[j], allC = zt - zc < 0.5, kind = allC ? 1 : 2;
    let alert = false;
    if (respOn && s.globalAlertDay < 0) { s.globalAlertDay = day + K.GLOBAL_ALERT_DELAY; alert = true; }
    if (kind > zfKind[j] || alert) {
      zfDay[j] = day; if (kind > zfKind[j]) zfKind[j] = kind;
      const i = zfFrom[j], e = zfEdge[j], fa = w.airFromApt[e], ta = w.airToApt[e];
      const a = fa >= 0 ? w.airports[fa] : null;
      const city = a ? (a.city || a.name) : s._name(i);
      s._emit("zombieFlight", j,
        `A flight from ${city}${a && a.iata ? ` (${a.iata})` : ""} lands in ${s._name(j)} with zombies aboard${allC ? "; airport crews contain them" : ""}`,
        alert ? 70 : (allC ? 30 : 50),
        {from: w.countries[i].key, fromAirport: fa, toAirport: ta, zombies: zt, contained: zc, alert});
    }
    if (respOn && !allC && status[j] === HIDDEN) {
      status[j] = DETECTED;
      detectDay[j] = day;
      s._startAnnouncement(j, "flight"); // announced at once: zombies walked off the plane
    }
  }
  // Imported-case checks (SPEC §2.6.2): bitten passengers who landed still bitten can be confirmed after entry. One draw
  // per candidate country (undetected after today's arrivals, untouched, undetected or cleared before them) on its
  // observation stream, over all of the day's arrivals: P = 1 − (1 − p)^A with p = IMPORT_P·health·(1 − stealth)·
  // surveillance (× IMPORT_PRE before the global alert). An imported case is announced at once.
  if (respOn && P.imports && K.IMPORT_P > 0) {
    const alertOn = s.globalAlertDay >= 0 && day >= s.globalAlertDay;
    const pBase = K.IMPORT_P * (1 - P.stealth) * P.surveillance * (alertOn ? 1 : K.IMPORT_PRE);
    const impA = s._impA, impEdge = s._impEdge, orng = s._orng;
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
        s._startAnnouncement(j, "imported", {edge: e, from: e >= 0 ? s._airSource(e) : -1});
      }
    }
  }
  // CLEARED needs CLEAR_DAYS consecutive sweeps with M === 0 (a stray import during the wait just resets the
  // count), except when the whole world is empty: the run ends 'contained' today, so clear everything now.
  // kOn (package 9, SPEC §2.13): a government that knows its outbreak (DETECTED or LOCKDOWN) also waits for its latest
  // report to show 0 active with a data day inside the zero streak (zeroDays counts today; the count's report of today
  // is made after this sweep, so the latest is at most yesterday's). COLLAPSED and HIDDEN countries, and an empty world,
  // clear as before.
  let worldEmpty = true;
  for (let i = 0; i < n; i++) if (E1[i] + E2[i] + Z[i] + C[i] > 0) { worldEmpty = false; break; }
  const zeroDays = s._zeroDays;
  const kOn = s._knRing !== undefined, knAct = s._knAct, knAsOf = s._knAsOf;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const s_ = status[i];
    if (mode[i] === 1 && s_ >= HIDDEN && s_ <= COLLAPSED && E1[i] + E2[i] + Z[i] + C[i] === 0) {
      if ((++zeroDays[i] >= (s._pg ? PGK.PG_CLEAR_DAYS : K.CLEAR_DAYS) && !(kOn && (s_ === DETECTED || s_ === LOCKDOWN) &&
          !(knAct[i] === 0 && knAsOf[i] >= day - zeroDays[i] + 1))) || worldEmpty) {
        status[i] = CLEARED;
        zeroDays[i] = 0; s._clearDay[i] = day;
        lockAt[i] = -1; lowDays[i] = 0; // a returning infection must earn martial law again (the government's count > LOCK_Z; Z/P with ownFigures off)
        if (s._pg) s._pgLow[i] = 0;
        s._zfKind[i] = 0;               // a cleared country reports zombie flights afresh
        s._lastR[i] = 0;                // package 4: a returning infection may report a last free region again
        if (s._annAt[i] >= 0) {
          // cleared while denying: the outbreak is never announced (SPEC §2.6.2)
          s._annAt[i] = -1;
          st.flags[i] &= ~DENYING;
          s._emit("cleared", i, `${s._name(i, CAP)} ends an outbreak it never admitted`, 35, {denied: true});
          s._fearSent[i] = 0;
        } else if (detectDay[i] >= 0) {
          s._emit("cleared", i, s._pg ? `${s._name(i, CAP)} declares its outbreak over` : `${s._name(i, CAP)} declares itself zombie-free`, 35, {});
          s._fearSent[i] = 0;           // fear may be reported again if the dead return
        } else s._emit("fizzled", i, `An unnoticed outbreak in ${s._name(i)} burns out`, 15, {});
      }
    } else zeroDays[i] = 0;
    // FALLEN (SPEC §2.7.3): fewer than FALL_FRAC of the people are left in the open (hiders don't count)
    if (!s._pg && status[i] !== FALLEN && S[i] + E1[i] + E2[i] < K.FALL_FRAC * pop0[i]) {
      if (s._denying(i)) s._announce(i, "fallen"); // a fall cannot be denied (SPEC §2.6.2)
      gd[i] = status[i] === COLLAPSED ? 1 : 0;
      status[i] = FALLEN;
      st.fallDay[i] = day;
      const hid = R[i];
      s._emit("fallen", i, `${s._name(i, CAP)}, home to ${fmtPop(pop0[i])}, falls`, pop0[i] >= 5e7 ? 75 : 55, {pop: pop0[i], hidden: hid});
      if (hid >= 0.005 * pop0[i] && pop0[i] >= 2e7)
        s._emit("hideout", i, `${fmtPop(hid)} survivors hold out in hiding in ${s._name(i)}`, pop0[i] >= 5e7 ? 45 : 30,
          {hidden: hid, share: hid / pop0[i]});
    }
  }
  // Survivors come out of hiding (SPEC §2.9): one dispatch per episode, flagged by the release in local dynamics.
  for (let i = 0; i < n; i++) {
    if (hideEp[i] !== 1) continue;
    hideEp[i] = 2;
    s._emit("reemerged", i, `Survivors come out of hiding in ${s._name(i)}`, 40, {hidden: relR[i]});
  }
  // Fear (SPEC §2.9): streets empty once fear passes one half, again only after a clearing.
  const fearSent = s._fearSent, learnSent = s._learnSent;
  for (let i = 0; i < n; i++) {
    if (!inhab[i] || fearSent[i] !== 0 || !(Fl[i] >= 0.5) || pop0[i] < 5e6) continue;
    fearSent[i] = 1;
    s._emit("fear", i, s._pg ? `Streets empty in ${s._name(i)} as fear of the disease spreads` : `Streets empty in ${s._name(i)} as fear of the dead spreads`, 15, {level: Fl[i]});
  }
  // Learning (SPEC §2.9): once per run, only in a country that still stands.
  for (let i = 0; i < n; i++) {
    if (!inhab[i] || learnSent[i] !== 0 || !(learnA[i] >= 1.15) || status[i] === FALLEN || status[i] === COLLAPSED) continue;
    learnSent[i] = 1;
    s._emit("learned", i, `Fighters in ${s._name(i)} have learned how to put the dead down`, 20, {factor: learnA[i]});
  }
  // A hiding episode ends once almost nobody is left in hiding (no dispatch).
  for (let i = 0; i < n; i++) if (hideEp[i] === 2 && R[i] < 1e-4 * pop0[i]) hideEp[i] = 0;
  // Package 4 (SPEC §2.9): region stamps and region events, after the national sweep
  if (s._regOn) s._regionSweep(day);
}

// flights list (capped): seeding records first, then the largest other moves, each by count (earlier first on ties)
function byCount(a, b) { return b.count - a.count; }
function stepFlightList(s, day) {
  const cap = K.FLIGHTS_PER_DAY_CAP;
  const fl = s._seeded.slice().sort(byCount).slice(0, cap); // stable sort: ties keep their order
  const hSize = s._hSize;
  if (fl.length < cap && hSize > 0) {
    const hp = s._hp, hCount = s._hCount, hOrd = s._hOrd;
    // the heap's slots by count, descending, earlier moves first on ties (a strict total order: any sort gives v6's
    // order); an insertion sort into a scratch copy
    const slots = s._hSort;
    for (let k = 0; k < hSize; k++) {
      const v = hp[k], cv = hCount[v], ov = hOrd[v];
      let m = k;
      while (m > 0) { const u = slots[m - 1]; if (hCount[u] > cv || (hCount[u] === cv && hOrd[u] < ov)) break; slots[m] = u; m--; }
      slots[m] = v;
    }
    for (let k = 0; k < hSize; k++) {
      const sl = slots[k];
      if (fl.length >= cap) break;
      fl.push(makeRec(s, day, s._hFrom[sl], s._hTo[sl], s._hMode[sl], s._hEdge[sl], hCount[sl], s._hZ[sl], s._hC[sl], false, s._hFR[sl], s._hTR[sl], s._hDG[sl]));
    }
  }
  s.flights = fl;
  s._ring[day % 7] = {day, list: fl};
}

// ---------------------------------------------------------------- the government's own count (package 9, SPEC §2.13)
// From the day a government detects its outbreak (detectDay), it counts it the way it would publish it: the reported
// active cases of the fog-of-war observer (src/official.js, sections 3.3-3.5 of the package-6 plan), restricted to the
// active figure, with announceDay replaced by detectDay. Same publication rules, the same per-country hash, offsets,
// lags, shares, ramps and jitters, and the same order of floating-point operations, so the two agree bit for bit
// (test P9-2). Martial law and Cleared read it when kOn (stepPolicy rule 5, stepSweep); nothing draws on a random
// stream. The 13 constants are copies of ZOfficial.CONSTANTS (frozen by A27, the copies by A32; test P9-3); RING is
// the length of this engine's own ring of active cases, which must exceed the largest case lag (LAG_MAX).
const REPORT = Object.freeze({CADENCE: 7, LAG_MIN: 3, LAG_MAX: 14, A_LO: 0.03, A_HI: 0.75, A_POW: 1.5, STEALTH_K: 0.5,
  SURV_POW: 0.5, A_CAP: 0.95, RAMP0_C: 0.3, RAMP_DAYS: 30, NOISE: 0.2, SALT: 0x0FF1C1A1, RING: 16});
const TWO32 = 4294967296;
// Samples day t: after the day's step (before its row is written) and again after every seedOutbreak (a re-sample of
// the same day: today's ring slot and contact lost are refreshed, the previous sample's contact lost is kept, and a
// country already reported today is not reported again). Per inhabited country: contact lost (govDownOf); if its
// government knows (0 ≤ detectDay ≤ t), at most one report a day, the first rule that applies winning: (a) the first
// report; (d) a resumption, when contact lost ended since the previous sample; (c) the final report on the fall day;
// (b) the weekly report on days t ≡ offset (mod CADENCE) while reporting (not down, not fallen before today). (a) and
// (d) report day t and restart the ramp; (b) and (c) report the data day max(previous data day, t − lag). Report k
// sets active = min(A_CAP·A, a_c·A·exp(NOISE·(2u − 1))), with A = E1+E2+Z on the data day and u = hash32(seed_i,
// 3k + 2)/2^32. Returns false at once unless kOn.
Sim.prototype._knowStep = function (t) {
  const ring = this._knRing;
  if (ring === undefined) return false;
  const n = this.n, st = this.state, P = this.params, inhab = this.world.inhabited, gd = this._govDown;
  const status = st.status, E1 = st.E1, E2 = st.E2, Z = st.Z, detectDay = st.detectDay, fallDay = st.fallDay;
  const nrep = this._knN, pub = this._knPub, asOf = this._knAsOf, t0 = this._knT0, act = this._knAct;
  const down = this._knDown, downPrev = this._knDownPrev, seed = this._knSeed, off = this._knOff, lag = this._knLag;
  const base = this._knBase, RING = REPORT.RING, A_CAP = REPORT.A_CAP;
  const o = (t % RING) * n;
  for (let i = 0; i < n; i++) ring[o + i] = E1[i] + E2[i] + Z[i];
  if (t !== this._knLast) downPrev.set(down);
  const wd = t % REPORT.CADENCE;
  let stF = -1, svF = 0;
  for (let i = 0; i < n; i++) {
    if (!inhab[i]) continue;
    const s_ = status[i];
    const dn = govDownOf(status, gd, i) ? 1 : 0;
    down[i] = dn;
    const a = detectDay[i];
    if (!(a >= 0 && a <= t) || pub[i] === t) continue;
    const fd = fallDay[i];
    const reporting = !dn && !(s_ === FALLEN && fd < t);
    let kind = 0;
    if (nrep[i] === 0) kind = 1;                           // (a) the first report
    else if (downPrev[i] && !dn && reporting) kind = 2;    // (d) a resumption
    else if (s_ === FALLEN && fd === t && !dn) kind = 3;   // (c) the final report
    else if (reporting && wd === off[i]) kind = 4;         // (b) the weekly report
    if (kind === 0) continue;
    if (stF < 0) { stF = 1 - REPORT.STEALTH_K * P.stealth; svF = Math.pow(P.surveillance, REPORT.SURV_POW); }
    let dd;
    if (kind <= 2) { dd = t; t0[i] = t; }
    else { dd = t - lag[i]; if (dd < asOf[i]) dd = asOf[i]; }
    const e = Math.exp(-(t - t0[i]) / REPORT.RAMP_DAYS);
    let ac = base[i] * stF * svF * (1 - (1 - REPORT.RAMP0_C) * e);
    if (!(ac < A_CAP)) ac = A_CAP;
    const k = nrep[i];
    const ja = Math.exp(REPORT.NOISE * (2 * (hash32(seed[i], 3 * k + 2) / TWO32) - 1));
    const Ad = ring[(dd % RING) * n + i], cap = A_CAP * Ad;
    let x = ac * Ad * ja;
    if (!(x < cap)) x = cap;
    act[i] = x; asOf[i] = dd; pub[i] = t; nrep[i] = k + 1;
  }
  this._knLast = t;
  return true;
};

// Region stamps and events (package 4, SPEC §2.9), after the national status sweep, regions in index order:
// rFirstDay (first day with outbreak mass, transit excluded) with rVia, the kind of arrival that brought it the most
// that day; rOverDay (open people below REG_OVERRUN·pop0_r); rFallDay (below FALL_FRAC·pop0_r). regionReached is not
// sent for a country's first region reached (its arrival or outbreak event covers it: the region reached with the most
// outbreak mass delivered that day); regionFallen on rFallDay; lastRegion once per country until it is next CLEARED.
Sim.prototype._regionSweep = function (day) {
  const w = this.world, n = this.n, st = this.state, rFirst = w.rFirst;
  const S = this._nS, E1 = this._nE1, E2 = this._nE2, Z = this._nZ, C = this._nC;
  const rFD = this.rFirstDay, rOD = this.rOverDay, rFaD = this.rFallDay, rVia = this.rVia;
  const rvSum = this._rvSum, rvFrom = this._rvFrom;
  for (let i = 0; i < n; i++) {
    if (w.split[i] !== 1) continue;
    const r0 = rFirst[i], r1 = rFirst[i + 1];
    let had = false;
    for (let r = r0; r < r1; r++) if (rFD[r] >= 0) { had = true; break; }
    let first = -1;
    if (!had) {
      let best = -1;
      for (let r = r0; r < r1; r++) {
        const k = n + r;
        if (!(E1[k] + E2[k] + Z[k] + C[k] > 0)) continue;
        let tot = 0;
        for (let v = 0; v < 9; v++) tot += rvSum[r * 9 + v];
        if (tot > best) { best = tot; first = r; }
      }
    }
    let bare = null; // the country's bare name, built when an event needs it
    for (let r = r0; r < r1; r++) {
      const k = n + r, p = w.rPop0[r];
      if (rFD[r] < 0 && E1[k] + E2[k] + Z[k] + C[k] > 0) {
        rFD[r] = day;
        let kind = 0, best = 0;
        for (let v = 2; v <= 8; v++) { const x = rvSum[r * 9 + v]; if (x > best) { best = x; kind = v; } }
        rVia[r] = kind;
        if (r !== first) {
          const from = kind >= 2 && kind <= 5 ? rvFrom[r * 9 + kind] : -1;
          if (bare === null) bare = this._name(i, BARE);
          const at = `${regionNameOf(w, r)}, ${bare}`;
          let text;
          if (kind === 6) text = `Infection reaches ${at}, by road`;
          else if (kind === 7) text = `Infection reaches ${at}, on a domestic flight`;
          else if (kind === 8) text = `The dead walk into ${at}`;
          else if (kind === 2) text = `Infection lands in ${at}, on ${from >= 0 ? `a flight from ${this._name(from)}` : "an international flight"}`;
          else if (kind === 3 || kind === 4) text = `Infection crosses into ${at}, from ${from >= 0 ? this._name(from) : "abroad"}`;
          else if (kind === 5) text = `Infection reaches ${at}, by sea`;
          else text = `Infection reaches ${at}`;
          this._emit("regionReached", i, text, p >= 1e7 ? 25 : 10, {region: r, via: VIA[kind], from});
        }
      }
      const open = S[k] + E1[k] + E2[k];
      if (!this._pg && rOD[r] < 0 && open < K.REG_OVERRUN * p) rOD[r] = day;
      if (!this._pg && rFaD[r] < 0 && open < K.FALL_FRAC * p) {
        rFaD[r] = day;
        if (bare === null) bare = this._name(i, BARE);
        this._emit("regionFallen", i, `${regionNameOf(w, r, CAP)}, ${bare}, home to ${fmtPop(p)}, falls`, p >= 2e7 ? 40 : 20, {region: r, pop: p});
      }
    }
    // the last free region: in a country with ≥ 3 regions, exactly one region of ≥ 100,000 people not overrun and at
    // least one overrun (the current state), while the country is infected; once until it is next CLEARED
    const s = st.status[i];
    if (!this._pg && r1 - r0 >= 3 && this._lastR[i] === 0 && s >= HIDDEN && s <= FALLEN) {
      let free = 0, freeR = -1, over = 0;
      for (let r = r0; r < r1; r++) {
        const k = n + r, p = w.rPop0[r], open = S[k] + E1[k] + E2[k];
        if (open < K.REG_OVERRUN * p) over++;
        else if (p >= 1e5) { free++; freeR = r; }
      }
      if (free === 1 && over >= 1) {
        this._lastR[i] = 1;
        const k = n + freeR;
        this._emit("lastRegion", i, `${regionNameOf(w, freeR, CAP)} is the last free region of ${this._name(i)}`, 45,
          {region: freeR, openFrac: (S[k] + E1[k] + E2[k]) / w.rPop0[freeR]});
      }
    }
  }
};

// Writes history row `this.day` from the live state; returns world sums.
Sim.prototype._writeRow = function () {
  const st = this.state, n = this.n, d = this.day, w = this.world;
  const S = st.S, E1 = st.E1, E2 = st.E2, Z = st.Z, C = st.C, X = st.X, R = st.R, status = st.status;
  let hum = 0, bit = 0, zom = 0, dead = 0, mass = 0, reached = 0, infected = 0, detected = 0, collapsed = 0, fallen = 0, cleared = 0;
  let hid = 0, open = 0, announced = 0, denying = 0, fallenRule = 0, reachedRule = 0;
  const H = this.hist, off = d * n, pt = w.point, ann = st.announceDay, flags = st.flags;
  const firstDay = st.firstDay, detectDay = st.detectDay;
  const HS = H ? H.S : null, HE = H ? H.E : null, HZ = H ? H.Z : null, HD = H ? H.D : null, Hst = H ? H.status : null;
  const Hfl = H ? H.flags : null, HR = H ? H.R : null;
  for (let i = 0; i < n; i++) {
    const e = E1[i] + E2[i], M = e + Z[i] + C[i];
    hum += S[i] + e + R[i]; bit += e; zom += Z[i]; dead += C[i] + X[i]; mass += M;
    if (this._pg) hum += this._nQ[i];
    hid += R[i]; open += S[i] + e;
    const rule = !pt || pt[i] === 0;
    if (firstDay[i] >= 0) { reached++; if (rule) reachedRule++; }
    if (M > 0) infected++;
    if (detectDay[i] >= 0) detected++;
    if (ann[i] >= 0) announced++;
    if (flags[i] & DENYING) denying++;
    const s = status[i];
    if (s === COLLAPSED) collapsed++; else if (s === FALLEN) { fallen++; if (rule) fallenRule++; } else if (s === CLEARED) cleared++;
    if (H) {
      HS[off + i] = S[i]; HE[off + i] = e; HZ[off + i] = Z[i]; HD[off + i] = C[i] + X[i];
      Hst[off + i] = s; Hfl[off + i] = flags[i]; HR[off + i] = R[i];
    }
  }
  const h = this.history;
  h.humans[d] = hum; h.bitten[d] = bit; h.zombies[d] = zom; h.dead[d] = dead;
  h.newBites[d] = d > 0 ? this._nb : 0; h.newDeaths[d] = d > 0 ? this._nd : 0;
  h.reached[d] = reached; h.infected[d] = infected; h.detected[d] = detected;
  h.collapsed[d] = collapsed; h.fallen[d] = fallen; h.cleared[d] = cleared;
  h.hidden[d] = hid;
  h.announced[d] = announced; h.denying[d] = denying; h.fallenRule[d] = fallenRule;
  // package 4 (SPEC §3.3): regions stamped so far, zombies walking between regions, and the region history rows
  let rReached = 0, rOver = 0, rFell = 0, walkers = 0;
  if (this._regOn) {
    const nR = w.nR;
    for (let r = 0; r < nR; r++) {
      if (this.rFirstDay[r] >= 0) rReached++;
      if (this.rOverDay[r] >= 0) rOver++;
      if (this.rFallDay[r] >= 0) rFell++;
    }
    for (let i = 0; i < n; i++) walkers += this._trN[i];
    if (H && H.rZ) {
      const nS = this._nS, nE1 = this._nE1, nE2 = this._nE2, nZ = this._nZ, o = d * nR;
      for (let r = 0; r < nR; r++) { const k = n + r; H.rZ[o + r] = nZ[k]; H.rO[o + r] = nS[k] + nE1[k] + nE2[k]; }
    }
  }
  h.regionsReached[d] = rReached; h.regionsOverrun[d] = rOver; h.regionsFallen[d] = rFell; h.walkers[d] = walkers;
  if (this._pg) pgWriteRow(this, d);
  return {humans: hum, bitten: bit, zombies: zom, dead, mass, reached, fallen, cleared, hidden: hid, humansOpen: open,
    fallenRule, reachedRule, walkers};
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
      // fastest fall: countries of 1M+ people, like the holdout (SPEC §2.10)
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
    hidden: sums.hidden, humansOpen: sums.humansOpen,  // realism package 2: world ΣR and Σ(S+E1+E2); humansLeft includes R
    lastStand: this._lastStand()                       // package 4: the region holding out best, or null
  };
  if (this._pg) summary.pathogen = pgSummary(this, sums);
  this.outcome = {type, day, summary};
  if (this.params.runOn && this.endedAt) this.outcome.endedAt = {type: this.endedAt.type, day: this.endedAt.day};
  // Same words as the app's end-card title, so the headline, the dispatch and the end card agree.
  const text = this._pg ? pgOutcomeText(this, type, day) : type === "fell" ? `The world fell. Day ${day}.`
    : type === "survived" ? `The long night. Day ${day}.`
    : (summary.humansLeftFrac > 0.99 ? `Contained. Day ${day}.` : `The dead are gone. Day ${day}.`);
  this._emit("outcome", -1, text, 100, {type});
};

// The last stand (package 4, SPEC §3.3): among split countries with at least one fallen region, the region of ≥ 1M
// people that has not fallen with the highest open share now (ties: more people); null when there is none.
Sim.prototype._lastStand = function () {
  if (!this._regOn) return null;
  const w = this.world, n = this.n, S = this._nS, E1 = this._nE1, E2 = this._nE2;
  let best = null, bf = -1, bp = -1;
  for (let i = 0; i < n; i++) {
    if (w.split[i] !== 1) continue;
    let hit = false;
    for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) if (this.rFallDay[r] >= 0) { hit = true; break; }
    if (!hit) continue;
    for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) {
      const p = w.rPop0[r];
      if (p < 1e6 || this.rFallDay[r] >= 0) continue;
      const k = n + r, f = (S[k] + E1[k] + E2[k]) / p;
      if (f > bf || (f === bf && p > bp)) { bf = f; bp = p; best = {key: w.countries[i].key, region: r, name: w.rName[r], openFrac: f}; }
    }
  }
  return best;
};

// Region history (package 4, SPEC §3.3): each region's zombies and open people on `day`, as views (null without
// history or regions); regionHistory(r) copies region r's rows for days 0 … today.
Sim.prototype.regionView = function (day) {
  const H = this.hist;
  if (!H || !H.rZ) return null;
  const nR = this.world.nR;
  day = Math.max(0, Math.min(this.day, day | 0));
  return {Z: H.rZ.subarray(day * nR, (day + 1) * nR), O: H.rO.subarray(day * nR, (day + 1) * nR)};
};
Sim.prototype.regionHistory = function (r) {
  const nR = this.world.nR || 0;
  if (!Number.isInteger(r) || r < 0 || r >= nR) throw new Error(`ZSim.regionHistory: unknown region ${r}`);
  const H = this.hist, len = this.day + 1;
  const out = {Z: new Float32Array(len), O: new Float32Array(len)};
  if (!H || !H.rZ) return out;
  for (let d = 0; d < len; d++) { out.Z[d] = H.rZ[d * nR + r]; out.O[d] = H.rO[d * nR + r]; }
  return out;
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
  if (this._pg) return pgSetParams(this, partial);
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
  if (this._pg) return pgSetOverride(this, key, o);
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
  if (this._pg) return explainP(this, key);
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
      announce: {detectDay: -1, announceDay: -1, denying: false, plannedDay: -1, leak: 0},
      regions: null, walking: 0};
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
  // Behaviour (SPEC §2.7.4): the fear level, learning factor and cordon strength the latest step used (never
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
  // Hiding (SPEC §3.3), from the current state.
  const zp = Z / Pd;
  const drive = Math.min(1, Math.max(0, (zp - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO)));
  const B1 = 1 - Bc;
  const hiding = {hidden: Rh, share: Rh / p0, cap: w.hideCap[i] / p0, drive, inflow: K.HIDE_RATE * drive, breach: beta * K.HIDE_EPS * zp,
    comingOut: zp < K.HIDE_SAFE && Rh > 0, density: Pp > 0 ? Pd / Pp : 1};
  // Package 4 (SPEC §3.3): in a split country the national sums mislead (the zombies sit in overrun regions, the
  // open people elsewhere), so Rt is the zombie-weighted mean of the regions' Rt, the hiding rates are weighted by the
  // people they apply to (drive, inflow and density by open people, breach and coming out by hidden people), each
  // region 0's value when its weights are 0; T, the β factors, decay and the rest stay national.
  let regions = null, walking = 0;
  if (this._regOn && w.split[i] === 1) {
    regions = [];
    walking = this._trN[i];
    const n = this.n, doy = (this._startDoy() + day) % 365, oneBc = 1 - Bc;
    let zW = 0, rtW = 0, hoW = 0, drW = 0, deW = 0, rW = 0, brW = 0, zpW = 0;
    let rt0 = 0, dr0 = 0, de0 = 0, br0 = 0, zp0 = 0;
    for (let rg = w.rFirst[i]; rg < w.rFirst[i + 1]; rg++) {
      const k = n + rg, pr = w.rPop0[rg];
      const Sr = this._nS[k], Hr = Sr + this._nE1[k] + this._nE2[k], Zr = this._nZ[k], Rr = this._nR[k], Pr = Hr + Zr;
      const Tr = w.rTempAt(rg, doy);
      const coldR = 1 - 0.85 * (1 - P.coldTol) / (1 + Math.exp(Tr / 3));
      const muR = Math.LN2 / P.halfLife * Math.pow(2, (Math.max(Tr, K.ROT_FLOOR_C) - K.ROT_REF_C) / K.ROT_STEP_C);
      const betaR = P.beta0 * w.c[i] * coldR * oneBc * cordF;
      const PdR = Math.max(Pr, K.DENS_FLOOR * pr);
      let RtR = 0;
      if (Pr > 0) {
        const pTurn = Math.pow(rho2 / (rho2 + kappa), 2), pRean = P.reanim / (P.reanim + omega);
        const num = betaR * (Sr / PdR) * Math.pow(Math.min(1, Sr / pr), w.q[i]) * ((1 - P.lethality) * pTurn + P.lethality * pRean);
        const den = alpha * (Hr / PdR) * (1 - (1 - K.H_PERM) * pRean) + muR + capture;
        RtR = den > 0 ? num / den : 0;
      }
      const zpR = Zr / PdR;
      const drR = Math.min(1, Math.max(0, (zpR - K.HIDE_Z_LO) / (K.HIDE_Z_HI - K.HIDE_Z_LO)));
      const deR = Pr > 0 ? PdR / Pr : 1, brR = betaR * K.HIDE_EPS * zpR;
      if (rg === w.rFirst[i]) { rt0 = RtR; dr0 = drR; de0 = deR; br0 = brR; zp0 = zpR; }
      zW += Zr; rtW += Zr * RtR; hoW += Hr; drW += Hr * drR; deW += Hr * deR; rW += Rr; brW += Rr * brR; zpW += Rr * zpR;
      regions.push({region: rg, name: w.rName[rg], pop0: pr, open: Hr, Z: Zr, T: Tr, Rt: RtR,
        firstDay: this.rFirstDay[rg], overDay: this.rOverDay[rg], fallDay: this.rFallDay[rg]});
    }
    Rt = zW > 0 ? rtW / zW : rt0;
    const dr = hoW > 0 ? drW / hoW : dr0, zpR = rW > 0 ? zpW / rW : zp0;
    hiding.drive = dr; hiding.inflow = K.HIDE_RATE * dr; hiding.density = hoW > 0 ? deW / hoW : de0;
    hiding.breach = rW > 0 ? brW / rW : br0;
    hiding.comingOut = zpR < K.HIDE_SAFE && Rh > 0;
  }
  return {key, day, status: s, T, humansLeftFrac: (Ho + Rh) / p0, openFrac: Ho / p0,
    beta: {base: P.beta0, contact: w.c[i], cold, response: 1 - pi, fear: 1 - phiF, behaviour: B1,
      source: Bc < 0.005 ? "none" : (pi >= phiF ? "orders" : "fear"), cordon: cordF, panic: 1, total: beta},
    alpha: {base: K.ALPHA0, guns, military: milF, collapsed: coll, toughness: P.toughness, total: alpha, learning: learn},
    isolation: kappa, capture, decay: mu, readiness: r, resp, Rt, attrs,
    hiding,
    fear: {awareness: bh.A[i], level: Fi / (fat * trust), fatigue: fat, trust, F: Fi, travel: 1 - K.FEAR_AIR * Fi},
    cordon: cord,
    // Announcement (realism package 3, SPEC §3.3): plannedDay is -1 when none is pending; leak is today's leak
    // probability while denying, else 0.
    announce: {detectDay: st.detectDay[i], announceDay: st.announceDay[i], denying,
      plannedDay: this._annAt[i], leak: denying ? 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + Z))) : 0},
    // package 4: the regions of a split country (null otherwise) and its zombies walking between regions
    regions, walking};
};

// |Σ people − W0| / W0 over every pool (one-pool countries and regions) plus the zombies walking between regions.
Sim.prototype.massError = function () {
  const S = this._nS, E1 = this._nE1, E2 = this._nE2, Z = this._nZ, C = this._nC, X = this._nX, R = this._nR, w = this.world;
  const n = this.n, reg = this._regOn;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    if (reg && w.split[i] === 1) continue;
    sum += S[i] + E1[i] + E2[i] + Z[i] + C[i] + X[i] + R[i];
    if (this._pg) sum += this._nQ[i];
  }
  if (reg) {
    for (let k = n; k < this.N; k++) sum += S[k] + E1[k] + E2[k] + Z[k] + C[k] + X[k] + R[k];
    if (this._pg) for (let k = n; k < this.N; k++) sum += this._nQ[k];
    for (let i = 0; i < n; i++) sum += this._trN[i];
  }
  return Math.abs(sum - w.W0) / w.W0;
};

// Package 4 (SPEC §2.11): Σ |Σ regions (+ transit in Z) − the country's node| over the split countries' seven
// compartments, / W0. 0 without regions.
Sim.prototype.regionError = function () {
  if (!this._regOn) return 0;
  const w = this.world, n = this.n;
  let err = 0;
  NODE_KEYS.forEach((key, c) => {
    const A = this[key];
    for (let i = 0; i < n; i++) {
      if (w.split[i] !== 1) continue;
      let s = c === 3 ? this._trN[i] : 0;
      for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) s += A[n + r];
      err += Math.abs(s - A[i]);
    }
  });
  if (this._pg) err += pgRegionError(this);
  return err / w.W0;
};

Sim.prototype.clone = function () {
  const c = new Sim();
  for (const k of Object.keys(this)) {
    const v = this[k];
    if (ArrayBuffer.isView(v)) c[k] = v.slice();
    else c[k] = v;
  }
  // the node arrays were copied above (top-level typed arrays); state's compartments and rstate are views of them
  const st = stateSkeleton();
  for (const k of Object.keys(this.state)) st[k] = STATE_F64.includes(k) || k === "mode" ? null : this.state[k].slice();
  c.state = st;
  c._views();
  c.history = historySkeleton();
  for (const k of HIST_KEYS) c.history[k] = this.history[k].slice();
  if (this.hist) {
    c.hist = {};
    for (const k of Object.keys(this.hist)) c.hist[k] = this.hist[k] ? this.hist[k].slice() : null;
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

// ---------------------------------------------------------------- pathogen mode (package 11, SPEC §2.14)
// Package 11 (docs/package-11-plan.md §3; PATHOGEN.VERSION "1"): an illustrative infectious-disease model on the same
// world, governments and official figures, chosen by params.model === "pathogen" (J1). It lives in this block and the
// anchored edits of plan §3.14 (a guard `!s._pg &&`, a ternary keeping the zombie expression verbatim, or a whole-phase
// dispatch), all inert in zombie mode: a zombie simulation has no own `_pg` (its default lives on the prototype), no
// pathogen member and no pathogen world cache (test P11-0). The presets hold data/pathogens.json's values (P11-D1).
// Compartments (§3.3): S at risk; E1 latent; E2 infectious before symptoms at weight ε (subclinical people recover from
// E2); Z ill = Zc (infectious) + H (_pgH, hospitalised, not infectious, never moves); X deaths, from H only; R outside the
// transmission network ((1 − atRisk) of each node, constant); _nQ recovered; C 0. Hidden test hook: fear: false.
Object.defineProperty(Sim.prototype, "_pg", {value: 0, writable: true});

const PG_DISEASE_KEYS = Object.freeze(["R0", "incubation", "generation", "presym", "subclinical", "ifr", "ihr", "onsetDeath", "atRisk"]);
const PG_ORDER_LABELS = Object.freeze(["Never", "Late", "On the count", "Early"]);
const PG_LOCK_CODE = {auto: 0, on: 1, off: 2}, PG_LOCK_NAME = ["auto", "on", "off"];
const PG_META = Object.freeze([
  meta("R0", "Basic reproduction number", "disease", false, "people",
    [0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.43, 2.5, 2.7, 2.9, 3.0, 3.3, 3.6, 4.0, 4.5, 5.0, 6.0], 2,
    "How many people one infected person infects on average, when everyone around can catch it and nobody acts."),
  meta("incubation", "Incubation period", "disease", false, "days", [1, 1.4, 2, 2.5, 3, 4, 5, 5.2, 6, 6.4, 7, 8, 9, 9.1, 10, 12, 14, 21], 1,
    "The average time from infection to the first symptoms."),
  meta("generation", "Generation interval", "disease", false, "days",
    [1.5, 1.91, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 8.4, 9, 10, 11, 12, 12.5, 14, 16, 18, 21, 25, 30], 2,
    "The average time from one person's infection to the infections they cause."),
  meta("presym", "Spread before symptoms", "disease", false, "share", [0, 0.055, 0.1, 0.2, 0.3, 0.4, 0.44, 0.5, 0.53, 0.6, 0.7, 0.8], 3,
    "The share of all spread that happens before symptoms start."),
  meta("subclinical", "Infections without symptoms", "disease", false, "share", [0, 0.1, 0.2, 0.3, 0.331, 0.4, 0.5, 0.6, 0.7, 0.8], 3,
    "The share of infected people who never have symptoms; they can still pass it on early in their infection."),
  meta("ifr", "Deaths per infection", "disease", false, "share",
    [0, 3.16e-5, 1e-4, 3e-4, 0.001, 0.0013, 0.003, 0.0066, 0.01, 0.03, 0.1, 0.17, 0.3, 0.5], 7,
    "The share of all infected people, with or without symptoms, who die of it."),
  meta("ihr", "Severe or hospitalised per infection", "disease", true, "share", [0.001, 0.003, 0.0064, 0.01, 0.026, 0.029, 0.05, 0.1, 0.2, 0.5, 1], 4,
    "The share of all infected people who become severely ill and need hospital care."),
  meta("onsetDeath", "Symptom onset to death", "disease", true, "days", [5, 7, 10, 12, 14, 17.8, 21, 25, 30, 35.9, 40.75, 45, 60, 68], 2,
    "The average time from the first symptoms to death, among those who die."),
  meta("atRisk", "Share of people at risk", "disease", true, "share", [0.001, 0.003, 0.005, 0.01, 0.013, 0.02, 0.05, 0.1, 0.2, 0.5, 1], 3,
    "The share of people who can catch it at all; everyone else stays outside the chains of spread."),
  meta("surveillance", "Surveillance", "response", false, "×", META_BY_KEY.surveillance.steps, 2,
    "How quickly health authorities notice severe cases and confirm imported ones."),
  meta("military", "Public-health capacity", "response", false, "×", META_BY_KEY.military.steps, 1,
    "How many cases contact tracers can follow before they are overwhelmed."),
  meta("travelPolicy", "Travel policy", "response", false, "level", META_BY_KEY.travelPolicy.steps, 0,
    "When governments ground flights and seal borders.", POLICY_LABELS),
  meta("cordons", "Internal cordons", "response", false, "level", META_BY_KEY.cordons.steps, 0,
    "Seal infected districts once an outbreak is confirmed: fewer infected people leave and people mix less, but tracers reach fewer of the infected.",
    CORDON_LABELS),
  meta("orders", "Stay-at-home orders", "response", false, "level", [0, 1, 2, 3], 0,
    "When governments order people to stay at home: never, late, once their own count passes the threshold, or early.", PG_ORDER_LABELS),
  meta("startMonth", "Start month", "scenario", false, "month", META_BY_KEY.startMonth.steps, 0, "The month the scenario starts (no seasons).", MONTHS)
]);
const PG_META_BY_KEY = Object.create(null);
PG_META.forEach((m) => { PG_META_BY_KEY[m.key] = m; });

function pgPreset(id, label, route, blurb, caveat, sources, v) {
  const params = {};
  PG_DISEASE_KEYS.forEach((k, j) => { params[k] = v[j]; });
  return Object.freeze({id, label, blurb, route, caveat, sources: Object.freeze(sources), params: Object.freeze(params)});
}
const PG_MOD = "Modelled on published estimates for ";
const PG_PRESETS = Object.freeze({
  covid: pgPreset("covid", "COVID-19-like (2020)", "respiratory", PG_MOD + "COVID-19 in early 2020, before vaccines and variants.", null,
    ["Li Q et al., NEJM 2020: R0, incubation, generation interval", "He X et al., Nat Med 2020 and correction: spread before symptoms",
      "Buitrago-Garcia D et al., PLoS Med 2020: infections without symptoms", "Verity R et al., Lancet Infect Dis 2020: deaths, onset to death",
      "Salje H et al., Science 2020: hospitalised per infection"],
    [2.2, 5.2, 7.5, 0.44, 0.2, 0.0066, 0.029, 17.8, 1]),
  h1n1: pgPreset("h1n1", "2009 H1N1-like", "respiratory", PG_MOD + "the 2009 H1N1 influenza pandemic: fast and mostly mild.", null,
    ["Fraser C et al., Science 2009: R0, generation interval", "Lessler J et al., NEJM 2009: incubation",
      "Fraser C et al., PNAS 2004: spread before symptoms", "Carrat F et al., Am J Epidemiol 2008: infections without symptoms",
      "Wong JY et al., Epidemiology 2013: deaths", "Wu JT et al., Clin Infect Dis 2010: hospitalised", "Louie JK et al., JAMA 2009: onset to death"],
    [1.5, 1.4, 1.91, 0.4, 0.331, 0.0000316, 0.0064, 12, 1]),
  sars: pgPreset("sars", "SARS-like", "respiratory", PG_MOD + "SARS in 2003: severe, and spread mostly after symptoms start.", null,
    ["Lipsitch M et al., Science 2003: R0, generation interval", "Donnelly CA et al., Lancet 2003: incubation, admission, onset to death",
      "Fraser C et al., PNAS 2004: spread before symptoms", "Leung GM et al., Epidemiol Infect 2006: infections without symptoms",
      "Leung GM et al., Ann Intern Med 2004: deaths"],
    [2.9, 6.4, 8.4, 0.055, 0, 0.17, 1, 40.75, 1]),
  mpox: pgPreset("mpox", "Mpox-like (2022)", "contact", PG_MOD + "mpox (clade IIb) in 2022: spread by close contact within an at-risk group.",
    "It spreads evenly within an at-risk group of 1.3% of every country's people. That simplification, not any real outbreak, sets the size of its course.",
    ["Guzzetta G et al., Emerg Infect Dis 2022: R0, incubation, generation interval", "Ward T et al., BMJ 2022: spread before symptoms",
      "Riser AP et al., MMWR 2023: deaths, onset to death", "Patel A et al., BMJ 2022: hospitalised",
      "Mercer CH et al., Lancet 2013 (Natsal-3): share at risk"],
    [2.43, 9.1, 12.5, 0.53, 0, 0.0013, 0.1, 68, 0.013])
});
const PG_PRESET_ORDER = Object.freeze(["covid", "h1n1", "sars", "mpox"]);

// Plan §2.4's constants, fixed before any responses-on run. ORDER_SCALE is J7's anchor at the COVID-like preset: at France
// (gov 0.75, health 0.85), resp 1, a full order, tracing saturated and fear below π, (1 − π)(θ + (1 − θ)(1 − qZ)) = 0.67/2.90
// (Salje 2020), qZ = σ/(σ + 1/D), σ = health·(0.3 + 0.7·gov)/ISO_DELAY; ORDER_SCALE = π/(0.4·gov) = 2.2501.
const PGK = (function () {
  const ANCHOR = Object.freeze({R_BEFORE: 2.9, R_AFTER: 0.67, GOV: 0.75, HEALTH: 0.85}), ISO_DELAY = 2.7;
  const c = PG_PRESETS.covid.params, th = c.presym, D = (c.generation - c.incubation) / (1 - th);
  const sigma = ANCHOR.HEALTH * (0.3 + 0.7 * ANCHOR.GOV) * 1 / ISO_DELAY, qZ = sigma / (sigma + 1 / D);
  const pi = 1 - (ANCHOR.R_AFTER / ANCHOR.R_BEFORE) / (th + (1 - th) * (1 - qZ));
  return Object.freeze({ORDER_SCALE: pi / (0.4 * ANCHOR.GOV), ORDER_CAP: 0.9, ISO_DELAY,
    ORDER_LEVELS: Object.freeze([Infinity, 10, 1, 0.1]), // × LOCK_Z: Never, Late, On the count, Early (J8)
    PSI_CFR: Object.freeze([0.001, 0.005, 0.01, 0.02]),  // CDC 2007 Pandemic Severity Index bounds on the CFR
    PSI_ORDERS: Object.freeze([0, 1, 1, 2, 2]),           // the level pre-selected for categories 1-5 (a design choice)
    ROUTE_PRESELECT: Object.freeze({contact: 0}), LIFT_FRAC: 0.25, LIFT_DAYS: 21, PG_CLEAR_DAYS: 28, CONTAINED_FRAC: 0.01, ANCHOR});
})();

function pgPsi(cfr) {
  let c = 1;
  for (const b of PGK.PSI_CFR) if (cfr >= b) c++;
  return c;
}
// derive() (§3.4): P = L = I/2; D = (G − I)/(1 − θ); ε with εP/(εP + (1 − a)D) = θ; β = R0/(εP + (1 − a)D).
function pgDerive(p) {
  const I = +p.incubation, G = +p.generation, th = +p.presym, a = +p.subclinical;
  const L = I / 2, Pp = I / 2, D = (G - I) / (1 - th);
  const eps = th * (1 - a) * D / ((1 - th) * Pp), beta = +p.R0 / (eps * Pp + (1 - a) * D);
  const hs = +p.ihr / (1 - a), fc = +p.ifr / +p.ihr, Dh = +p.onsetDeath - D, cfr = +p.ifr / (1 - a), ss = Math.round(+p.substeps);
  const nSub = ss > 0 ? ss : Math.min(48, Math.max(8, Math.ceil(4 * Math.max(1 / L, 1 / Pp, 1 / D, 1 / Dh, beta * Math.max(1, eps)))));
  return Object.freeze({L, P: Pp, D, eps, beta, hs, fc, Dh, cfr, psi: pgPsi(cfr), nSub});
}
const pgNum = (v) => (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(+v);
// {ok: true} or the first refusal {ok: false, code, key}: missing, range, gen (G ≤ I, or D < 4/48 d, which derive()'s cap
// of 48 sub-steps cannot resolve; no step combination has D below 0.1 d), ifr (IFR > IHR), ihr (IHR > 1 − a),
// death (OD − D < 1).
function pgCheck(p) {
  p = p || {};
  for (const k of PG_DISEASE_KEYS) if (!pgNum(p[k])) return {ok: false, code: "missing", key: k};
  for (const k of PG_DISEASE_KEYS) {
    const m = PG_META_BY_KEY[k], v = +p[k];
    if (v < m.steps[0] || v > m.steps[m.steps.length - 1]) return {ok: false, code: "range", key: k};
  }
  const I = +p.incubation, G = +p.generation, a = +p.subclinical, ifr = +p.ifr, ihr = +p.ihr;
  if (!(G > I) || (G - I) / (1 - +p.presym) < 4 / 48) return {ok: false, code: "gen", key: "generation"};
  if (ifr > ihr) return {ok: false, code: "ifr", key: "ifr"};
  if (ihr > 1 - a) return {ok: false, code: "ihr", key: "ihr"};
  if (+p.onsetDeath - (G - I) / (1 - +p.presym) < 1) return {ok: false, code: "death", key: "onsetDeath"};
  return {ok: true};
}
// clamp (§3.2): disease keys present and finite, clamped to range; orders (default 2) rounded; the carriers that shared
// code reads set over the caller's; model; clampParams; check. Frozen and shallow: a caller's object or function is dropped.
function pgClamp(p) {
  p = p || {};
  const o = {};
  for (const k of PG_DISEASE_KEYS) {
    if (!pgNum(p[k])) throw new Error(`ZSim.PATHOGEN: missing ${k}`);
    const st = PG_META_BY_KEY[k].steps, v = +p[k];
    o[k] = v < st[0] ? st[0] : (v > st[st.length - 1] ? st[st.length - 1] : v);
  }
  const ord = Math.round(+p.orders);
  o.orders = !Number.isFinite(ord) ? 2 : (ord < 0 ? 0 : (ord > 3 ? 3 : ord));
  for (const k of Object.keys(p)) {
    const v = p[k];
    if (!(k in o) && k !== "model" && k !== "fear" && (v === null || (typeof v !== "object" && typeof v !== "function"))) o[k] = v;
  }
  Object.assign(o, {beta0: 0.55, incubDays: 6, toughness: 1, halfLife: 365, coldTol: 1, mobility: 0, lethality: 0, reanim: 0,
    stealth: o.subclinical, fear: p.fear !== false, model: "pathogen"});
  const out = clampParams(o), c = pgCheck(out);
  if (!c.ok) throw new Error(`ZSim.PATHOGEN: ${c.code} ${c.key}`);
  return out;
}
function pgPresetOf(p) {
  if (p) for (const id of PG_PRESET_ORDER) if (PG_DISEASE_KEYS.every((k) => p[k] != null && +p[k] === PG_PRESETS[id].params[k])) return id;
  return "custom";
}
// The orders level pre-selected (J8): Never for a close-contact preset, else by the CFR's Pandemic Severity Index.
function pgOrdersFor(p) {
  const id = pgPresetOf(p);
  if (id !== "custom" && PG_PRESETS[id].route === "contact")
    return {level: PGK.ROUTE_PRESELECT.contact, reason: "This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it."};
  const cfr = +p.ifr / (1 - +p.subclinical), c = pgPsi(cfr);
  return {level: PGK.PSI_ORDERS[c - 1], reason: `Case fatality ${trimZeros((cfr * 100).toPrecision(3))}%: Pandemic Severity Index category ${c}, ` +
    `for which CDC's 2007 pandemic influenza guidance ${c === 1 ? "calls community distancing generally not recommended" : (c <= 3 ? "says to consider community distancing" : "recommends community distancing")}.`};
}

// P1 and P2 codes (§3.12), as Z2 and Z3: P1-{ISO3}-{seed36}-{15 digits}, P2-…-{r36}{cc} for another region; decode
// returns {patientZero, seed, params (with model "pathogen"), region}, or null (also for steps that fail check).
function pgEncode(scn, world) {
  const w = world || lastWorld;
  if (!w) throw new Error("ZSim.PATHOGEN.encode: call ZSim.createWorld first");
  scn = scn || {};
  const iso = w.keyToIso.get(scn.patientZero), i = w.keyToIndex.get(scn.patientZero);
  if (!iso || !w.inhabited[i]) throw new Error(`ZSim.PATHOGEN.encode: no inhabited patient zero ${scn.patientZero}`);
  const p = pgClamp(Object.assign({}, scn.params, {model: "pathogen"}));
  const seed = scn.seed === undefined || scn.seed === null ? 1 : (+scn.seed) >>> 0;
  const base = `${iso}-${seed.toString(36).toUpperCase()}-${PG_META.map((m) => nearestStep(m, p[m.key]).toString(36)).join("").toUpperCase()}`;
  const rg = scn.region;
  if (rg === undefined || rg === null || rg === defaultRegionIndex(w, i)) return `P1-${base}`;
  const k = w.split && w.split[i] === 1 ? w.rFirst[i + 1] - w.rFirst[i] : 0;
  if (!Number.isInteger(rg) || rg < 0 || rg >= k || rg > 35) throw new Error(`ZSim.PATHOGEN.encode: ${scn.patientZero} has no region ${rg}`);
  return `P2-${base}-${rg.toString(36).toUpperCase()}${regionCheck(w.rId[w.rFirst[i] + rg])}`;
}
function pgDecode(code, world) {
  const w = world || lastWorld;
  if (!w || typeof code !== "string") return null;
  const mm = /^P([12])-([A-Z]{3})-([0-9A-Z]{1,7})-([0-9A-Z]{15})(?:-([0-9A-Z])([0-9A-Z]{2}))?$/.exec(code.trim().toUpperCase());
  if (!mm || (mm[1] === "2") !== (mm[5] !== undefined)) return null;
  const key = w.isoToKey.get(mm[2]), i = key == null ? -1 : w.keyToIndex.get(key), seed = parseInt(mm[3], 36);
  if (i < 0 || !w.inhabited[i] || !(seed <= 0xFFFFFFFF)) return null;
  const params = {};
  for (let k = 0; k < PG_META.length; k++) {
    const m = PG_META[k], d = parseInt(mm[4][k], 36);
    if (!(d < m.steps.length)) return null;
    params[m.key] = m.steps[d];
  }
  params.model = "pathogen";
  if (!pgCheck(params).ok) return null;
  let region = defaultRegionIndex(w, i);
  if (mm[5] !== undefined) {
    region = parseInt(mm[5], 36);
    if (!(region < (w.split && w.split[i] === 1 ? w.rFirst[i + 1] - w.rFirst[i] : 0)) || regionCheck(w.rId[w.rFirst[i] + region]) !== mm[6]) return null;
  }
  return {patientZero: key, seed: seed >>> 0, params, region};
}

// The members of a pathogen simulation (createSim): Q and H per node; per country the latest order's start (_pgLS), days
// below the lifting line (_pgLow) and the home override (_ovLock: 0 auto, 1 on, 2 off); derive()'s result (_pgC); the
// kernel's constants (_pgDK: nSub, dt, pE, pD, pH, ε, a, hs, fc, 2/I) and scratch (_pgPP: a pool's M0, zO, β_i, qZ, κ,
// Zcap, then the day's infections, deaths, onsets, admissions; _pgR: a country's rates); the day's admissions; per day the
// world's recovered, H, ever infected and admissions; with history, Q and H per country-day.
function pgAlloc(s, world, opts) {
  const n = s.n, N = s.N, T = s.params.maxDays + 1, P = s.params, hist = opts.history !== false;
  s._nQ = new Float64Array(N); s._pgH = new Float64Array(N);
  s._pgLS = new Int16Array(n).fill(-1); s._pgLow = new Int16Array(n); s._ovLock = new Uint8Array(n);
  const C = s._pgC = pgDerive(P), dt = 1 / C.nSub, rho = 2 / P.incubation;
  s._pgDK = Float64Array.of(C.nSub, dt, dt * rho, dt / C.D, dt / C.Dh, C.eps, P.subclinical, C.hs, C.fc, rho);
  s._pgPP = new Float64Array(10); s._pgR = new Float64Array(12); s._pgAdm = 0;
  s._pgHQ = new Float64Array(T); s._pgHH = new Float64Array(T); s._pgHV = new Float64Array(T); s._pgHA = new Float64Array(T);
  s._pgHistQ = hist ? new Float32Array(T * n) : null; s._pgHistH = hist ? new Float32Array(T * n) : null;
}
// (1 − atRisk) of every pool's people leave the transmission network for R (J18); a split country's node holds the sums.
function pgAtRisk(s) {
  const a = s.params.atRisk;
  if (!(a < 1)) return;
  const w = s.world, n = s.n, S = s._nS, R = s._nR;
  const out = (k) => { const x = S[k] * (1 - a); S[k] -= x; R[k] = x; };
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i]) continue;
    if (!(s._regOn && w.split[i] === 1)) { out(i); continue; }
    let sS = 0, sR = 0;
    for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) { out(n + r); sS += S[n + r]; sR += R[n + r]; }
    S[i] = sS; R[i] = sR;
  }
}
// Transit tables (§3.8), on the world under their own keys: nobody turns in flight or on the road (E1 lands as E1).
function pgTurn(world) {
  const m = world.airTo.length;
  return world._pgTurn || (world._pgTurn = {p1: new Float64Array(m), p2: new Float64Array(m), q12: new Float64Array(m)});
}
function pgAir(world) {
  if (world._pgAir) return world._pgAir;
  const n = world.n, m = world.airTo.length, af = world.airFrom, pd = world.airPerDay;
  const sum = new Float64Array(n), min = new Float64Array(n), pack = new Float64Array(4 * m);
  for (let i = 0; i < n; i++) {
    let t = 0, mn = Infinity;
    for (let e = af[i]; e < af[i + 1]; e++) { t += pd[e]; if (pd[e] < mn) mn = pd[e]; }
    sum[i] = t; min[i] = mn;
  }
  for (let e = 0; e < m; e++) pack[4 * e] = pd[e];
  return (world._pgAir = {pack, sum, min});
}
function pgRegionTurn(world) {
  const m = world.riTo ? world.riTo.length : 0;
  return world._pgRT || (world._pgRT = {g1: new Float64Array(m).fill(1), g2: new Float64Array(m).fill(1), p1: new Float64Array(m),
    p2: new Float64Array(m), q12: new Float64Array(m)});
}
function pgSumCountry(s, i, r0, r1) {
  const n = s.n, Q = s._nQ, H = s._pgH;
  let q = 0, h = 0;
  for (let r = r0; r < r1; r++) { q += Q[n + r]; h += H[n + r]; }
  Q[i] = q; H[i] = h;
}
function pgRegionError(s) {
  const w = s.world, n = s.n, Q = s._nQ, H = s._pgH;
  let err = 0;
  for (let i = 0; i < n; i++) {
    if (w.split[i] !== 1) continue;
    let q = 0, h = 0;
    for (let r = w.rFirst[i]; r < w.rFirst[i + 1]; r++) { q += Q[n + r]; h += H[n + r]; }
    err += Math.abs(q - Q[i]) + Math.abs(h - H[i]);
  }
  return err;
}

// The rates of country i (§3.6) into R, the one rate function of the kernel and explainP (r: the day's readiness):
// guidance and orders π = min(ORDER_CAP, ORDER_SCALE·(0.15·g·resp + 0.25·g·ramp(_pgLS))) under an order (J7); fear
// without a collapse factor; the larger cut acts; isolation qZ = σ/(σ + 1/D), σ = health·(0.3 + 0.7g)·resp/ISO_DELAY (J6);
// tracing κ (the zombie structure) saturating on Zcap.
const PR_RESP = 0, PR_GUID = 1, PR_ORD = 2, PR_PI = 3, PR_PHIF = 4, PR_BC = 5, PR_CORDF = 6, PR_BETA = 7, PR_QZ = 8, PR_KAPPA = 9, PR_ZCAP = 10;
function pgRates(s, P, i, day, r, R) {
  const w = s.world, st = s.state, g = w.gov[i], Hx = w.health[i], C = s._pgC;
  const lock = st.status[i] === LOCKDOWN, cord = s.behaviour.cordon[i];
  const resp = P.responses ? Math.max(K.PREP_WEIGHT * r, rampAt(st.detectDay[i], day)) : 0;
  const guid = 0.15 * g * resp, ord = lock ? 0.25 * g * rampAt(s._pgLS[i], day) : 0;
  let pi = PGK.ORDER_SCALE * (guid + ord);
  if (pi > PGK.ORDER_CAP) pi = PGK.ORDER_CAP;
  const phiF = K.FEAR_MAX * s.behaviour.F[i], Bc = (pi > phiF ? pi : phiF) + K.FEAR_OVERLAP * (pi < phiF ? pi : phiF);
  const cordF = 1 - K.CORDON_BETA * cord, sigma = Hx * (0.3 + 0.7 * g) * resp / PGK.ISO_DELAY;
  R[PR_RESP] = resp; R[PR_GUID] = PGK.ORDER_SCALE * guid; R[PR_ORD] = PGK.ORDER_SCALE * ord; R[PR_PI] = pi; R[PR_PHIF] = phiF;
  R[PR_BC] = Bc; R[PR_CORDF] = cordF; R[PR_BETA] = C.beta * (1 - Bc) * cordF; R[PR_QZ] = sigma > 0 ? sigma / (sigma + 1 / C.D) : 0;
  R[PR_KAPPA] = K.KAPPA_MAX * Hx * (0.3 + 0.7 * g) * resp * (lock ? K.LOCK_RESP_MULT : 1) * (1 - 0.7 * P.subclinical) * (1 - K.CORDON_KAPPA * cord);
  R[PR_ZCAP] = K.CAP_COEF * w.pop0[i] * (0.2 + g) * (0.2 + Hx) * P.military;
}

// 4. local dynamics (§3.5), in place of stepLocal: countries in index order; with nobody infected, discrete pools and
// awareness decays; else the rates, then the pool (stream _rng[i]) or each region with mass (_rrng[r], zO the country's
// other community cases at the start of the day), then awareness from symptomatic onsets per head (J12).
function stepLocalP(s, P, day) {
  const w = s.world, n = s.n, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, H = s._pgH, mode = s._nMode;
  const split = w.split, rFirst = w.rFirst, Aw = s.behaviour.A, pp = s._pgPP, R = s._pgR;
  pp[6] = 0; pp[7] = 0; pp[9] = 0;
  for (let i = 0; i < n; i++) {
    if (!w.inhabited[i]) continue;
    const sp = s._regOn && split[i] === 1;
    if (E1[i] + E2[i] + Z[i] === 0) {
      if (sp) { for (let r = rFirst[i]; r < rFirst[i + 1]; r++) mode[n + r] = 1; s._sumCountry(i); }
      else mode[i] = 1;
      Aw[i] += (0 - Aw[i]) / (0 >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY);
      continue;
    }
    pgRates(s, P, i, day, s._r[i], R);
    pp[2] = R[PR_BETA]; pp[3] = R[PR_QZ]; pp[4] = R[PR_KAPPA]; pp[5] = R[PR_ZCAP]; pp[8] = 0;
    if (!sp) { pp[0] = E1[i] + E2[i] + Z[i]; pp[1] = 0; poolP(s, i, s._rng, i); }
    else {
      const zc0 = Z[i] - H[i];
      for (let rg = rFirst[i]; rg < rFirst[i + 1]; rg++) {
        const k = n + rg, Mk = E1[k] + E2[k] + Z[k], zO = zc0 - (Z[k] - H[k]);
        if (Mk === 0) { mode[k] = 1; continue; }
        pp[0] = Mk; pp[1] = zO > 0 ? zO : 0;
        poolP(s, k, s._rrng, rg);
      }
      s._sumCountry(i);
    }
    const a = P.fear !== false ? pp[8] / w.pop0[i] : 0;
    Aw[i] += (a - Aw[i]) / (a >= Aw[i] ? K.FEAR_RISE : K.FEAR_MEMORY);
  }
  s._nb = pp[6]; s._nd = pp[7]; s._pgAdm = pp[9];
}
// One pool for one day: mixing pool N = S + E1 + E2 + Zc + Q; κ_eff = κ/(1 + (Zc + zO)/Zcap), qE = κ_eff/(κ_eff + 2/I);
// λ = β_i·(ε(1 − qE)·E2 + (1 − qZ)·Zc)/N; geometric exits per sub-step. Discrete draws, in order on the pool's stream:
// infections min(⌊S⌋, Poisson), Binom(E1, pE), Binom(E2, pE) then Binom(·, a), Binom(Zc, pD) then Binom(·, hs) to H,
// Binom(H, pH) then Binom(·, fc) deaths. The zombie pool's switch: continuous when the mass passes DISC_EXIT at the start
// of the day, discrete below DISC_ENTER (E1, E2, Zc, H rounded, one draw each, the residue to S, or Q).
function poolP(s, k, rsA, rsI) {
  const pp = s._pgPP, dk = s._pgDK, zO = pp[1], bI = pp[2], qZ1 = 1 - pp[3], kap = pp[4], Zcap = pp[5];
  const nSub = dk[0], dt = dk[1], pE = dk[2], pD = dk[3], pH = dk[4], eps = dk[5], a = dk[6], hs = dk[7], fc = dk[8], rho = dk[9];
  const S = s._nS, E1 = s._nE1, E2 = s._nE2, Z = s._nZ, X = s._nX, Q = s._nQ, Hn = s._pgH, mode = s._nMode;
  if (mode[k] === 1 && pp[0] > K.DISC_EXIT) mode[k] = 0;
  let s_ = S[k], e1 = E1[k], e2 = E2[k], h = Hn[k], zc = Z[k] - h, q = Q[k], x = X[k];
  let nb = pp[6], nd = pp[7], on = pp[8], adm = pp[9];
  for (let j = 0; j < nSub; j++) {
    const N = s_ + e1 + e2 + zc + q, ke = kap / (1 + (zc + zO) / Zcap), qE = ke / (ke + rho);
    const lam = N > 0 ? bI * (eps * (1 - qE) * e2 + qZ1 * zc) / N : 0;
    let fS, f1, f2, f2Q, fz, fzH, fh, fhX;
    if (mode[k] === 0) {
      fS = lam > 0 ? s_ * (1 - Math.exp(-lam * dt)) : 0;
      f1 = e1 * pE; f2 = e2 * pE; f2Q = f2 * a; fz = zc * pD; fzH = fz * hs; fh = h * pH; fhX = fh * fc;
    } else {
      fS = lam > 0 ? poisson(rsA, rsI, s_ * (1 - Math.exp(-lam * dt))) : 0;
      const fl = Math.floor(s_);
      if (fS > fl) fS = fl;
      f1 = binom(rsA, rsI, e1, pE); f2 = binom(rsA, rsI, e2, pE); f2Q = binom(rsA, rsI, f2, a);
      fz = binom(rsA, rsI, zc, pD); fzH = binom(rsA, rsI, fz, hs); fh = binom(rsA, rsI, h, pH); fhX = binom(rsA, rsI, fh, fc);
    }
    const f2Z = f2 - f2Q;
    s_ -= fS;
    e1 = e1 - f1 + fS;
    e2 = e2 - f2 + f1;
    zc = zc - fz + f2Z;
    h = h - fh + fzH;
    q = q + f2Q + (fz - fzH) + (fh - fhX);
    x += fhX;
    nb += fS; nd += fhX; on += f2Z; adm += fzH;
  }
  if (mode[k] === 0 && e1 + e2 + zc + h < K.DISC_ENTER) {
    mode[k] = 1;
    let res = 0, v, fl;
    fl = Math.floor(e1); v = rnd(rsA, rsI) < e1 - fl ? fl + 1 : fl; res += e1 - v; e1 = v;
    fl = Math.floor(e2); v = rnd(rsA, rsI) < e2 - fl ? fl + 1 : fl; res += e2 - v; e2 = v;
    fl = Math.floor(zc); v = rnd(rsA, rsI) < zc - fl ? fl + 1 : fl; res += zc - v; zc = v;
    fl = Math.floor(h); v = rnd(rsA, rsI) < h - fl ? fl + 1 : fl; res += h - v; h = v;
    if (s_ + res >= 0) s_ += res; else q += res;
  }
  S[k] = s_; E1[k] = e1; E2[k] = e2; Z[k] = zc + h; Hn[k] = h; Q[k] = q; X[k] = x;
  pp[6] = nb; pp[7] = nd; pp[8] = on; pp[9] = adm;
}

// Governments (§3.7). The count per head: the government's own (_knAct/pop0), or Z/pop0 with ownFigures off (J9).
const pgCount = (s, i, kOn, knAct, pop0) => (kOn ? knAct[i] : s._nZ[i]) / pop0[i];
// An order is wanted above ORDER_LEVELS[orders] × LOCK_Z (J8); Never wants none; the home override decides when set.
function pgWantsOrder(s, P, i, kOn, knAct, pop0) {
  const ov = s._ovLock[i];
  return ov === 1 || (ov === 0 && P.orders > 0 && pgCount(s, i, kOn, knAct, pop0) > PGK.ORDER_LEVELS[P.orders] * K.LOCK_Z);
}
// Lifting (J9, EF-17) under an order: override off lifts now (byOrder), on never by the count; orders Never lifts now;
// else after LIFT_DAYS passes in a row below LIFT_FRAC × the threshold. Lifting: DETECTED, lockAt −1, a `lifted` event.
function pgLift(s, P, i, day, kOn, knAct, pop0) {
  const ov = s._ovLock[i], low = s._pgLow;
  let lift = ov === 2 || (ov === 0 && P.orders === 0);
  if (ov === 1) low[i] = 0;
  else if (!lift) {
    if (pgCount(s, i, kOn, knAct, pop0) < PGK.LIFT_FRAC * (PGK.ORDER_LEVELS[P.orders] * K.LOCK_Z)) lift = ++low[i] >= PGK.LIFT_DAYS;
    else low[i] = 0;
  }
  if (!lift) return LOCKDOWN;
  s.state.status[i] = DETECTED; s._lockAt[i] = -1; low[i] = 0;
  s._emit("lifted", i, `${s._name(i, CAP)} lifts its stay-at-home order`, 30, ov === 2 ? {byOrder: true} : {});
  return DETECTED;
}
// setParams (pathogen): PATHOGEN.PARAM_META's response keys, through clamp; a lower travel policy cancels pending closures,
// and orders set to Never cancel the orders not yet declared (not under the override on).
function pgSetParams(s, partial) {
  partial = partial || {};
  const keys = Object.keys(partial);
  for (const k of keys) {
    const m = PG_META_BY_KEY[k];
    if (!m || m.group !== "response") throw new Error(`ZSim.setParams: ${k} cannot be changed mid-run (response parameters only)`);
    if (!Number.isFinite(+partial[k])) throw new Error(`ZSim.setParams: ${k} must be a number`);
  }
  if (s.outcome) return s.params;
  const old = s.params, next = s.params = pgClamp(Object.assign({}, old, partial));
  if (next.travelPolicy < old.travelPolicy) s._cancelPendingClosures();
  if (next.orders === 0 && old.orders !== 0)
    for (let i = 0; i < s.n; i++) if (s.state.status[i] === DETECTED && s._lockAt[i] >= 0 && s._ovLock[i] !== 1) s._lockAt[i] = -1;
  for (const k of keys) {
    const v = next[k], m = PG_META_BY_KEY[k];
    if (v === old[k]) continue;
    const label = m.labels ? m.labels[v] : fmtFactor(v, m.decimals);
    const text = k === "travelPolicy" ? `World adopts ${label} travel policy` : k === "cordons" ? (v === 0 ? "Internal cordons lifted" : `Internal cordons: ${label}`)
      : k === "orders" ? `Stay-at-home orders: ${label}` : `${m.label} ${v > old[k] ? "raised" : "lowered"} to ${label}`;
    s._emit("intervention", -1, text, 45, {param: k, value: v, label});
  }
  return s.params;
}
// setOverride (pathogen): air and border as in zombie mode, plus lock (EF-17): on orders at the next pass with no lockLag
// (a pending order is rescheduled), off cancels a pending order and lifts a current one at the next pass.
const PG_OV_WORDS = {air: {closed: "flights grounded by order", open: "flights kept open by order", auto: "flights back under normal policy"},
  border: {closed: "borders sealed by order", open: "borders kept open by order", auto: "borders back under normal policy"},
  lock: {on: "stay-at-home ordered by decision", off: "stay-at-home barred by decision", auto: "stay-at-home back under normal policy"}};
function pgSetOverride(s, key, o) {
  const i = s._idx(key, "setOverride");
  o = o || {};
  const cur = s.overrides.get(key) || {air: "auto", border: "auto", lock: "auto"}, next = Object.assign({}, cur);
  for (const f of ["air", "border", "lock"]) {
    if (o[f] === undefined) continue;
    if (!(o[f] in (f === "lock" ? PG_LOCK_CODE : OV_CODE)))
      throw new Error(`ZSim.setOverride: ${f} must be ${f === "lock" ? "'auto', 'on' or 'off'" : "'auto', 'closed' or 'open'"}`);
    next[f] = o[f];
  }
  if (s.outcome) return Object.assign({}, cur);
  s._ovAir[i] = OV_CODE[next.air]; s._ovBorder[i] = OV_CODE[next.border]; s._ovLock[i] = PG_LOCK_CODE[next.lock];
  if (o.lock !== undefined && s.state.status[i] === DETECTED && s._lockAt[i] >= 0 && (next.lock === "off" || (next.lock === "on" && s._lockAt[i] > s.day)))
    s._lockAt[i] = -1;
  if (next.air === "auto" && next.border === "auto" && next.lock === "auto") s.overrides.delete(key);
  else s.overrides.set(key, next);
  const parts = ["air", "border", "lock"].filter((f) => o[f] !== undefined);
  if (parts.length) {
    s._emit("intervention", i, `${s._name(i, CAP)}: ${parts.map((f) => PG_OV_WORDS[f][next[f]]).join(", ")}`, 45,
      {key, air: o.air !== undefined ? next.air : undefined, border: o.border !== undefined ? next.border : undefined, lock: o.lock !== undefined ? next.lock : undefined});
  }
  return Object.assign({}, next);
}

// explain (pathogen, §3.10): the rates the latest step used (pgRates), Rt = β_i(ε(1 − qE)P + (1 − a)(1 − qZ)D)·S/N; a
// split country's Rt weights its regions' by their infectious pressure ε(1 − qE)E2 + (1 − qZ)Zc.
function explainP(s, key) {
  const w = s.world, P = s.params, st = s.state, day = s.day, C = s._pgC, i = w.keyToIndex.get(key);
  if (i == null) throw new Error(`ZSim.explain: unknown country key ${key}`);
  const c0 = w.countries[i], lvl = P.orders, inh = w.inhabited[i];
  const attrs = {healthIndex: +c0.healthIndex || 0, milIndex: +c0.milIndex || 0, govIndex: +c0.govIndex || 0,
    gunsPer100: +c0.gunsPer100 || 0, urbanPct: +c0.urbanPct || 0, density: (+c0.pop || 0) / Math.max(+c0.areaKm2 || 1, 1)};
  const R = s._pgR, r = inh ? s._readiness(i, day) : 0;
  if (inh) pgRates(s, P, i, day, r, R); else R.fill(0);
  const S = st.S[i], e2 = st.E2[i], hh = s._pgH[i], zc = st.Z[i] - hh, q = s._nQ[i], N = S + st.E1[i] + e2 + zc + q;
  const kap = R[PR_KAPPA], cap = R[PR_ZCAP], ke = inh ? kap / (1 + zc / cap) : 0, qE = inh ? ke / (ke + 2 / P.incubation) : 0, qZ = R[PR_QZ];
  const gen = R[PR_BETA] * (C.eps * (1 - qE) * C.P + (1 - P.subclinical) * (1 - qZ) * C.D), sN = N > 0 ? S / N : 0;
  let Rt = gen * sN, regions = null;
  if (s._regOn && w.split[i] === 1) {
    regions = [];
    let wS = 0, wR = 0;
    for (let rg = w.rFirst[i]; rg < w.rFirst[i + 1]; rg++) {
      const k = s.n + rg, Sr = s._nS[k], hr = s._pgH[k], zr = s._nZ[k] - hr, Nr = Sr + s._nE1[k] + s._nE2[k] + zr + s._nQ[k];
      const snr = Nr > 0 ? Sr / Nr : 0, wr = C.eps * (1 - qE) * s._nE2[k] + (1 - qZ) * zr;
      wS += wr; wR += wr * gen * snr;
      regions.push({region: rg, name: w.rName[rg], pop0: w.rPop0[rg], susceptible: Sr, ill: s._nZ[k], hospital: hr, recovered: s._nQ[k],
        susceptibleShare: snr, Rt: gen * snr, firstDay: s.rFirstDay[rg]});
    }
    if (wS > 0) Rt = wR / wS;
  }
  const bh = s.behaviour, Fi = bh.F[i], fat = bh.fatigue[i], trust = K.TRUST_BASE + (1 - K.TRUST_BASE) * w.gov[i], denying = inh && s._denying(i);
  return {key, day, status: st.status[i], mode: "pathogen", attrs, resp: R[PR_RESP], readiness: r,
    beta: {base: C.beta, guidance: R[PR_GUID], orders: R[PR_ORD], pi: R[PR_PI], fear: R[PR_PHIF], cut: R[PR_BC], cordon: inh ? R[PR_CORDF] : 1, total: R[PR_BETA]},
    isolation: qZ, tracing: qE, tracingRate: {kappa: kap, effective: ke, capacity: cap}, susceptibleShare: sN, Rt,
    infected: {latent: st.E1[i], presymptomatic: e2, ill: zc, hospital: hh, recovered: q, mixing: N}, hospital: hh,
    detection: inh ? K.THETA0 * (0.15 + w.health[i]) * (1 + 3 * r) * P.surveillance * hh : 0, // the hazard on the current H (J10)
    fear: {awareness: bh.A[i], level: inh ? Fi / (fat * trust) : 0, fatigue: fat, trust: inh ? trust : 0, F: Fi, travel: 1 - K.FEAR_AIR * Fi},
    cordon: bh.cordon[i],
    announce: {detectDay: st.detectDay[i], announceDay: st.announceDay[i], denying, plannedDay: inh ? s._annAt[i] : -1,
      leak: denying ? 1 - Math.exp(-K.LEAK_BASE * (1 + Math.log10(1 + hh))) : 0},
    orders: {level: lvl, label: PG_ORDER_LABELS[lvl], threshold: PGK.ORDER_LEVELS[lvl] * K.LOCK_Z,
      count: inh ? (s._knRing !== undefined ? s._knAct[i] : st.Z[i]) / w.pop0[i] : 0, lowDays: s._pgLow[i], startDay: s._pgLS[i],
      override: PG_LOCK_NAME[s._ovLock[i]]},
    regions};
}

// Bookkeeping (§3.10): per day the world's recovered, H, ever infected (Σ pop0 − S − R) and admissions; with history, Q and
// H per country; the outcome's summary and words (§3.11).
function pgWriteRow(s, d) {
  const n = s.n, pop0 = s.world.pop0, S = s._nS, R = s._nR, Q = s._nQ, H = s._pgH, HQ = s._pgHistQ, HH = s._pgHistH, o = d * n;
  let q = 0, h = 0, v = 0;
  for (let i = 0; i < n; i++) {
    q += Q[i]; h += H[i]; v += pop0[i] - S[i] - R[i];
    if (HQ) { HQ[o + i] = Q[i]; HH[o + i] = H[i]; }
  }
  s._pgHQ[d] = q; s._pgHH[d] = h; s._pgHV[d] = v; s._pgHA[d] = d > 0 ? s._pgAdm : 0;
}
function pgSummary(s, sums) {
  const HH = s._pgHH;
  let peakH = 0, peakHDay = 0;
  for (let t = 0; t <= s.day; t++) if (HH[t] > peakH) { peakH = HH[t]; peakHDay = t; }
  return {everInfected: s._pgHV[s.day], deaths: sums.dead, peakIll: s._zPeak, peakIllDay: s._zPeakDay, peakHospital: peakH, peakHospitalDay: peakHDay};
}
function pgOutcomeText(s, type, day) {
  return type !== "contained" ? `Still spreading. Day ${day}.`
    : s._pgHV[day] <= PGK.CONTAINED_FRAC * s.world.W0 ? `Contained. Day ${day}.` : `The epidemic is over. Day ${day}.`;
}
// Q and H per country on `day` (views; null without history or in zombie mode); the world series to today (copies).
Sim.prototype.pathogenView = function (day) {
  if (!this._pg || !this._pgHistQ) return null;
  const a = Math.max(0, Math.min(this.day, day | 0)) * this.n, b = a + this.n;
  return {Q: this._pgHistQ.subarray(a, b), H: this._pgHistH.subarray(a, b)};
};
Sim.prototype.pathogenSeries = function () {
  if (!this._pg) return null;
  const len = this.day + 1;
  return {recovered: this._pgHQ.slice(0, len), hospital: this._pgHH.slice(0, len), everInfected: this._pgHV.slice(0, len), admissions: this._pgHA.slice(0, len)};
};

const PATHOGEN = Object.freeze({VERSION: "1", PARAM_META: PG_META, PRESETS: PG_PRESETS, PRESET_ORDER: PG_PRESET_ORDER,
  DEFAULT_PARAMS: pgClamp(Object.assign({}, PG_PRESETS.covid.params, {surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, orders: 2, startMonth: 3})),
  CONSTANTS: PGK, STATUS_LABEL: Object.freeze(["Untouched", "Undetected", "Outbreak", "Stay at home", "Collapsed", "Fallen", "Cleared", "Uninhabited"]),
  derive: pgDerive, check: pgCheck, clamp: pgClamp, psi: pgPsi, ordersFor: pgOrdersFor, presetOf: pgPresetOf, encode: pgEncode, decode: pgDecode});
// ---------------------------------------------------------------- end of pathogen mode (package 11)

// ---------------------------------------------------------------- batch (SPEC §3.4)
function runHeadless(world, params, seed, patientZeroKey, opts) {
  opts = opts || {};
  const p = Object.assign({}, params || {});
  if (opts.maxDays != null) p.maxDays = opts.maxDays;
  const sim = createSim(world, p, seed, {history: false});
  sim.seedOutbreak(patientZeroKey, opts.seedCount == null ? 5 : opts.seedCount, opts.region == null ? undefined : {region: opts.region});
  while (!sim.outcome) sim._stepOne();
  const o = sim.outcome;
  // package 4: regions overrun and fallen by the end (0 without regions)
  let rO = 0, rF = 0;
  if (sim._regOn) for (let r = 0; r < world.nR; r++) { if (sim.rOverDay[r] >= 0) rO++; if (sim.rFallDay[r] >= 0) rF++; }
  return {outcome: o.type, humansLeftFrac: o.summary.humansLeftFrac, zombiesPeak: o.summary.zombiesPeak,
    countriesReached: o.summary.countriesReached, countriesFallen: o.summary.countriesFallen, endDay: o.day,
    countriesReachedRule: o.summary.countriesReachedRule, countriesFallenRule: o.summary.countriesFallenRule,
    regionsOverrun: rO, regionsFallen: rF};
}

// ---------------------------------------------------------------- scenario code (SPEC §3.6)
// FNV-1a, 32-bit, over a string's bytes (region ids are ASCII): the check characters of a Z3 code.
function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let k = 0; k < str.length; k++) { h ^= str.charCodeAt(k) & 0xff; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
const regionCheck = (id) => (fnv1a32(id) % 1296).toString(36).toUpperCase().padStart(2, "0");
// The default patient-zero region of country i as an index into its regions (world.rDefault, the region holding its
// busiest airport); 0 for a one-pool country.
function defaultRegionIndex(w, i) { return w.split && w.split[i] === 1 && w.rDefault ? w.rDefault[i] - w.rFirst[i] : 0; }
// Z2 for the default region (region absent, or the country's default region: byte-identical to package 3);
// Z3-{ISO3}-{seed36}-{14 digits}-{r36}{cc} for another region of a split country, r36 its index in the country's list
// and cc two check characters from its id. Region 0 (the most populous) of a country whose default is another region
// writes a Z3 code.
function encode(scn, world) {
  const w = world || lastWorld;
  if (!w) throw new Error("ZSim.encode: call ZSim.createWorld first");
  scn = scn || {};
  const iso = w.keyToIso.get(scn.patientZero);
  if (!iso) throw new Error(`ZSim.encode: unknown patient zero ${scn.patientZero}`);
  const i = w.keyToIndex.get(scn.patientZero);
  if (!w.inhabited[i]) throw new Error(`ZSim.encode: ${scn.patientZero} is uninhabited`);
  // Same normalisation as createSim, so the code reproduces the run that createSim would make.
  const p = clampParams(scn.params);
  const seed = scn.seed === undefined || scn.seed === null ? 1 : (+scn.seed) >>> 0;
  const digits = PARAM_META.map((m) => nearestStep(m, p[m.key]).toString(36)).join("").toUpperCase();
  const base = `${iso}-${seed.toString(36).toUpperCase()}-${digits}`;
  const rg = scn.region;
  if (rg === undefined || rg === null || rg === defaultRegionIndex(w, i)) return `Z2-${base}`;
  const k = w.split && w.split[i] === 1 ? w.rFirst[i + 1] - w.rFirst[i] : 0;
  if (!Number.isInteger(rg) || rg < 0 || rg >= k || rg > 35)
    throw new Error(`ZSim.encode: ${scn.patientZero} has no region ${rg}`);
  return `Z3-${base}-${rg.toString(36).toUpperCase()}${regionCheck(w.rId[w.rFirst[i] + rg])}`;
}
// Z2 codes carry one digit per PARAM_META entry (14). Z1 codes (before realism package 2) carry 13: the same entries
// without `cordons`, which decodes as 0 (Off). A Z1 code replays on the new engine, so its run differs from before.
const Z1_META = PARAM_META.filter((m) => m.key !== "cordons");
// Returns {patientZero, seed, params, region} or null; region is the index of the region the code starts in: the
// country's default region for Z1 and Z2 (defaultRegionIndex: 0 for a one-pool country), Z3's digit otherwise. A Z3
// code is refused (null) when its country is not split, its index is out of range or its check characters do not match
// the region now at that index.
function decode(code, world) {
  const w = world || lastWorld;
  if (!w || typeof code !== "string") return null;
  const mm = /^Z([123])-([A-Z]{3})-([0-9A-Z]{1,7})-([0-9A-Z]+)(?:-([0-9A-Z])([0-9A-Z]{2}))?$/.exec(code.trim().toUpperCase());
  if (!mm) return null;
  const z3 = mm[1] === "3";
  if (z3 !== (mm[5] !== undefined)) return null;
  const metas = mm[1] === "1" ? Z1_META : PARAM_META, digits = mm[4];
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
  let region = defaultRegionIndex(w, w.keyToIndex.get(key));
  if (z3) {
    const i = w.keyToIndex.get(key);
    const nr = w.split && w.split[i] === 1 ? w.rFirst[i + 1] - w.rFirst[i] : 0;
    region = parseInt(mm[5], 36);
    if (!(region >= 0 && region < nr)) return null;
    if (regionCheck(w.rId[w.rFirst[i] + region]) !== mm[6]) return null;
  }
  return {patientZero: key, seed: seed >>> 0, params, region};
}

const ZSim = {
  VERSION: "5", STATUS, STATUS_LABEL, FLAG, VIA, CONSTANTS, PARAM_META, DEFAULT_PARAMS, PRESETS, PRESET_ORDER, DEMO,
  createWorld, createSim, runHeadless, strainOf, fmtCount, fmtPop, nameOf, regionNameOf, encode, decode, flightTurn,
  // the default patient-zero region of a country (key or index) as an index into its regions; 0 for a one-pool country
  defaultRegion: (world, key) => defaultRegionIndex(world, typeof key === "number" ? key : world.indexOf(key)),
  // exposed for tests and tools
  _internal: {mulberry32, hash32, rnd, poisson, binom, monthBlend, haversineKm, MONTH_MID, fnv1a32, regionTurn, AIR_MINOR_PER_DAY, REPORT},
  // package 11 (SPEC §2.14): pathogen mode
  PATHOGEN
};
return ZSim;});
