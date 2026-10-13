# Zed Atlas: spec map

Appendices C and D of `SPEC.md`, moved here unchanged (byte for byte) by package 7 under `SPEC.md`'s Appendix A25. No rule changed. Section numbers and decision-record ids are those of `SPEC.md`, and this file holds no held-out value.

---
## Appendix C. Section map, old → new

Every heading of the pre-consolidation spec (`SPEC-HISTORY.md`, which keeps every old number), with the current section or decision record that states its rules now, and what of it is history only. A row whose "Now" is "—" is history only: cite it as "SPEC-HISTORY §x". Where "Now" names several targets, a citation of the old section is resolved by reading what it cites (§7.8.1). This map is permanent: old numbers in frozen files resolve through it.

| Old | Now | History only |
|---|---|---|
| "Zed Atlas: build spec" | §0.1 | the status line |
| `§0` Files and ownership | §0.2, §0.3 | the builders A, B, C |
| `§1` Product | §1.1 | — |
| "First 30 seconds (the page never opens empty)" | §1.2 | the old demo fall day |
| `§2` Simulation model (sim.js) | §2 | — |
| `§2.1` State per country *i* (all counts are persons) | §2.1 | — |
| `§2.2` Constant per-country factors (computed in createWorld, inhabited only) | §2.2.1 | the ERA5 comparison of the climate |
| `§2.3` Parameters | §2.3 | — |
| `§2.4` Strain presets (`ZSim.PRESETS`, exact values) | §2.4 | — |
| `§2.5` Daily step: exact order | §2.5 | — |
| `§2.6` Government response: the status machine | §2.6.1 | — |
| `§2.7` Local dynamics (per inhabited country with M > 0, or whose mode switches) | §2.7.1, §2.7.2, §2.6.1 | — |
| `§2.8` Coupling between countries | §2.2.2, §2.2.3, §2.8.2, §2.8.3, §2.8.4, §2.8.6 | the realism study's network comparison |
| `§2.9` Events | §2.9 | — |
| `§2.10` End states (`sim.outcome`) | §2.10 | — |
| `§2.11` Determinism and invariants | §2.11 | — |
| `§2.12` Calibration | §2.12 | the prototype calibration record and the package 1–3 calibration tables |
| `§3` sim.js public API (exact) | §3 | — |
| `§3.1` Static members | §3.1 | the earlier demo seeds and frames |
| `§3.2` World | §3.2 | — |
| `§3.3` Simulation instance | §3.3 | — |
| `§3.4` Batch and helpers | §3.4 | — |
| `§3.5` Formatting helpers | §3.5 | — |
| `§3.6` Scenario code | §3.6 | — |
| `§4` Data and build | §4 | — |
| `§4.1` `tools/zdata.mjs` (Builder A) | §4.1, §4.4 | — |
| `§4.2` `build.mjs` (Builder B) | §4.2 | — |
| `§5` UI and visual spec | §5 | — |
| `§5.1` Identity: "civil-defence bulletin" | §5.1 | — |
| `§5.2` Layout | §5.2 | — |
| `§5.3` DOM skeleton (Builder B writes this exactly; Builder C fills it) | §5.3 | the original skeleton |
| `§5.4` Map encoding | §5.4 | — |
| `§5.5` Canvas overlay (`#fx`, DPR capped at 2, rAF runs only while animating or playing; it pauses when `document.hidden`) | §5.5 | — |
| `§5.6` Components | §5.6 | — |
| `§5.7` Controls, keyboard, accessibility | §5.7 | — |
| `§6` Default state on load (app.js) | §6 | — |
| `§7` Tests (Builder A): `node --test test/` | §7.1, §7.2, §7.6 | — |
| `§8` Acceptance checklist (reviewers) | §8 | — |
| `§9` Amendments from the review round (these supersede §5–§8 where they differ) | §5.2, §5.4, §5.6, §5.7, §4.3, §7.4 | the review-round notes; the package 1–3 summaries and before/after tables |
| `§10` Realism package 2 | — | yes (current rules in §2–§7) |
| `§10.0` Builders, ownership and interfaces | §4.1 | the rest |
| `§10.1` Decisions at a glance | §2.7.3, §2.7.4, §2.2.3, A20 | the prototype evidence |
| `§10.2` Survivors who hide (engine) | §2.7.3 | — |
| `§10.2.1` State | §2.1 | — |
| `§10.2.2` Constants (added to `ZSim.CONSTANTS`) | §2.3 | — |
| `§10.2.3` Equations (local dynamics, §2.7, per inhabited country *i*, once a day) | §2.7.3 | the density-floor traces |
| `§10.2.4` Interactions | §2.7.3 | — |
| `§10.2.5` Hidden test hook `runOn` (keep running after the outcome) | §2.10 | — |
| `§10.2.6` History and views | §3.3 | — |
| `§10.2.7` Events (§2.9 additions; text through `nameOf`) | §2.9 | the event frequencies |
| `§10.2.8` `explain(key)` additions | §3.3 | — |
| `§10.3` Behaviour that adapts (engine) | §2.7.4, §2.7.5, §2.7.6 | — |
| `§10.3.1` State and update | §2.1, §2.7.4 | — |
| `§10.3.2` Constants (added to `ZSim.CONSTANTS`) | §2.3 | — |
| `§10.3.3` What replaces the collapse "panic" | §2.7.4 | — |
| `§10.3.4` Contact rate β | §2.7.1 | — |
| `§10.3.5` Travel demand (§2.8) | §2.8.2, §2.8.4 | — |
| `§10.3.6` Responder learning | §2.7.5 | the LEARN_START table |
| `§10.3.7` Internal cordons (new response lever) | §2.7.6 | the measured lever effects |
| `§10.3.8` Events | §2.9 | the event frequencies |
| `§10.3.9` `explain(key)` additions | §3.3 | — |
| `§10.4` Border-crossing volumes | §2.2.3 | — |
| `§10.4.1` Data and licences | §4.3 | — |
| `§10.4.2` `data/borders.json` schema additions (built by `tools/borders.mjs`; `--check` stays byte-exact) | §4.4 | the designer's checkpoints |
| `§10.4.3` ZDATA (`tools/zdata.mjs` step 10) | §4.1 | — |
| `§10.4.4` Engine rule (`createWorld`) | §2.2.3 | — |
| `§10.4.5` Flows (§2.8, replacing the two lines) | §2.8.4 | — |
| `§10.4.6` Fallbacks | §2.2.3 | — |
| `§10.5` Daily step order (replaces §2.5 steps 2–7 where they differ) | §2.5 | the F5 invariant run |
| `§10.6` API changes (exact list for E; H and U read these) | §3 | — |
| `§10.7` Harness additions (`tools/realism.mjs`, Builder H) | §7.4 | the F5 expectations |
| `§10.8` Calibration | §2.12 | 10.8.1–10.8.3, 10.8.5's old seeds |
| `§10.8.1` Result on the prototype (F5; §7 set, seeds 1–6 × 5 patient zeros) | — | yes |
| `§10.8.2` One mechanism off at a time (F5) | — | yes |
| `§10.8.3` Tunable constants, the direction of their effects, and the order to tune them | — | yes (the current procedure is §2.12) |
| `§10.8.4` Known limits: no second waves in play (report-only, decided), a Revenant tail, and a status-switch artefact | App. B, A9 | the options and the designer's experiments |
| `§10.8.5` Demo | §3.1 | the old seeds |
| `§10.9` UI hooks (Builder U; Builder U also owns the DOM additions) | §5 | — |
| `§10.10` Performance budget and tests | §7.1, §7.7 | the measurements |
| `§10.11` After the package | — | yes |
| `§10.12` Builder contracts | — | yes (current names in §2–§7) |
| `§10.13` Design review | — | yes |
| `§11` Package 3: trust and coverage | — | yes |
| `§11.0` Builders, ownership and interfaces | — | yes |
| `§11.1` Decisions at a glance | §2.6.2, §2.2.4, §2.2.5, §7.5, A20 | the prototype evidence |
| `§11.2` Held-out validation (D) | §7.5 | — |
| `§11.2.1` The held-out rule | §7.5, A6 | — |
| `§11.2.2` SARS 2003 reference (`data/reference/sars-2003-first-onset.json`) | §4.3, §7.5 | the reference dates |
| `§11.2.3` mpox 2022 reference (`data/reference/mpox-2022-first-cases.json`) | §4.3, §7.5 | — |
| `§11.2.4` Origins and start months | §7.5 | — |
| `§11.2.5` Metric definitions (all arrival-order rows, old and new) | §7.4 | the F4 Δ figures |
| `§11.2.6` COVID-19 and H1N1 full sets (extensions of the existing reference files) | §4.3, §7.4 | the prototype date table |
| `§11.2.7` Measured (prototype, then the built engine) | — | yes |
| `§11.3` Announcement delays, cover-ups, leaks and imported cases (E) | §2.6.2 | — |
| `§11.3.1` The idea | §2.6.2, §2.8.3 | — |
| `§11.3.2` State | §2.1, §2.6.2 | — |
| `§11.3.3` Constants (added to `ZSim.CONSTANTS`) | §2.3 | — |
| `§11.3.4` Rules | §2.6.1, §2.6.2, §2.8.3 | — |
| `§11.3.5` What uses the announced status and what uses the true one | §2.6.3 | — |
| `§11.3.6` Events (§2.9 additions; text through `nameOf`) | §2.9 | the event frequencies |
| `§11.3.7` `explain`, history and outcome | §3.3 | — |
| `§11.3.8` Hooks | §2.3 | — |
| `§11.3.9` Prototype evidence and known limits | App. B | the prototype evidence |
| `§11.4` Sea routes (D: data; E: engine) | §2.2.4, §2.8.5 | — |
| `§11.4.1` `data/sea.json` (new, D) | §4.3, §4.4, §4.1 | — |
| `§11.4.2` The routes (41: 25 ferry corridors, 16 boat routes) | §2.2.4, §4.4 | the per-route sources and port coordinates (now in data/sea.json) |
| `§11.4.3` Engine rule (E) | §2.2.4, §2.8.5 | — |
| `§11.4.4` Island safety | §2.2.4, §2.8.5 | the island measurements |
| `§11.4.5` Prototype evidence (F4) | — | yes |
| `§11.5` Small countries (D: data; E: ZDATA and engine; U: map) | §2.2.5 | — |
| `§11.5.1` Which, and why | §2.2.5 | — |
| `§11.5.2` Data rows (D: appended to `data/countries.json`, sorted by key) | §4.3, §4.4, §2.2.3 | the designer's data tables |
| `§11.5.3` Airports (D: `data/airports.json`) | §4.3, §2.2.5, §2.2.3 | the airport table |
| `§11.5.4` Land borders and fixed links (D: `data/countries.json`, `tools/borders.mjs`) | §4.4, §2.2.3, §4.3 | — |
| `§11.5.5` Couplings: adding small countries changes no existing edge (E) | §2.2.3, §2.2.5 | the prototype shares |
| `§11.5.6` Climate (D: `tools/climate/build.mjs`, `data/climate.json`) | §4.4 | — |
| `§11.5.7` ZDATA version 4 (E: `tools/zdata.mjs`) and `createWorld` | §4.1, §2.2.5 | — |
| `§11.5.8` The world-falls rule and every count | §2.10, §5.6 | — |
| `§11.5.9` Scenario codes | §3.6 | — |
| `§11.5.10` Prototype evidence (F3; F4 where stated) | App. B | yes |
| `§11.6` Daily step order (replaces §10.5 where it differs) | §2.5 | — |
| `§11.7` API changes (exact list for E; D and U read these) | §3 | — |
| `§11.8` Harness additions (`tools/realism.mjs`, D) | §7.4, §7.5 | — |
| `§11.9` Calibration (E, with D's harness) | §2.12 | 11.9.1, 11.9.2, 11.9.4, 11.9.5 |
| `§11.9.1` Result on the prototype, one part at a time (§7 set; † fall-based, as in §10) | — | yes |
| `§11.9.2` Tunable constants, effects and sensitivity | — | yes (the current procedure is §2.12) |
| `§11.9.3` Acceptance | §2.12 | — |
| `§11.9.4` Demo | — | yes |
| `§11.9.5` Result on the shipped data (built engine) | — | yes |
| `§11.10` UI hooks (U) | §5 | — |
| `§11.10.1` Map, panel, feed and counts | §5.4, §5.6 | — |
| `§11.10.2` The "How it works" page | §5.8 | — |
| `§11.11` Performance budget and tests | §7.1, §7.6, §7.7 | the measurements |
| `§11.12` Second waves: report-only (decided) | A9 | — |
| `§11.13` After the package | — | yes |
| `§11.14` Design review | — | yes |
| `§11.15` Builder contracts | — | yes (current names in §2–§7) |
| `§12` Package 4: regions | — | yes |
| `§12.0` The choice: admin-1 regions on raster data ("B+") | — | yes |
| `§12.1` Decisions at a glance | §2.2.6, §2.8.1, §2.8.2, A20 | the prototype evidence |
| `§12.2` Regions: definition and data (R) | §2.2.6, §4.3, §4.4 | — |
| `§12.2.1` Split countries | §2.2.6 | — |
| `§12.2.2` Units and grouping | §4.4, §4.3 | — |
| `§12.2.3` Attributes | §4.4, §4.3 | — |
| `§12.2.4` Inputs, licences, sizes and the pipeline | §4.3, §4.4 | — |
| `§12.2.5` `data/regions.json` | §4.3, §4.4 | — |
| `§12.2.6` Checks (R, `test/regions.test.mjs` and `tools/check-data.mjs`) | §4.4, §7.1 | — |
| `§12.3` Engine (E) | §2 | — |
| `§12.3.1` State layout: regions as extra nodes | §2.1 | — |
| `§12.3.2` Constants (added to `ZSim.CONSTANTS`; values are B's p6 design values) | §2.3 | — |
| `§12.3.3` `createWorld` | §2.2.6 | — |
| `§12.3.4` Daily step order (replaces §11.6 where it differs) | §2.5 | — |
| `§12.3.5` Local dynamics per node | §2.7.1 | — |
| `§12.3.6` Domestic movement (5a; split countries only; skipped when `travel` is false) | §2.8.1 | — |
| `§12.3.7` International movement (5b) | §2.8.2, §2.8.4, §2.8.5 | the record before the fix of item 4 |
| `§12.3.8` Integer and continuous moves | §2.8.6 | — |
| `§12.3.9` What stays national, and how levers reach regions | §2.2.6 | — |
| `§12.3.10` Seeding | §2.1, §2.2.6, §3.3 | — |
| `§12.3.11` Region stamps and events | §2.9 | — |
| `§12.3.12` History, explain, outcome | §3.3 | the prototype Rt figures |
| `§12.3.13` Determinism, streams, invariants | §2.11 | — |
| `§12.3.14` Hooks | §2.3 | — |
| `§12.4` API changes (exact list for E; R, H and U read these) | §3 | — |
| `§12.5` Harness additions (`tools/realism.mjs`, H) | §7.4 | — |
| `§12.5.1` Instrument origins (pre-registered) | §7.5, A7 | — |
| `§12.5.2` The isolated instrument and the timing rows | §7.4 | the prototype values |
| `§12.5.3` Decision D1: the timing target (the user, before E starts) | A1 | the options and the status before the decision |
| `§12.5.4` The holdout rows | §7.4, A10 | the prototype values |
| `§12.5.5` Other rows | §7.4 | — |
| `§12.5.6` Ladder and files | §7.5 | — |
| `§12.6` Calibration (E, with H's harness) | §2.12 | — |
| `§12.6.1` Starting point, lever sensitivity and thin margins | App. B | yes (the starting point and lever table) |
| `§12.6.2` Procedure | §2.12 | — |
| `§12.6.3` Acceptance | §2.12 | — |
| `§12.6.4` Demo | §2.12 | the demo records |
| `§12.6.5` After freezing | §7.5 | — |
| `§12.6.6` Exposure notes from the design stage | — | yes |
| `§12.6.7` Result on the shipped data (built engine) | A1, A2, A5 | yes (the calibration record) |
| `§12.7` UI hooks (U) | §5.3, §5.4, §5.6, §5.8 | — |
| `§12.8` Scenario codes | §3.6 | — |
| `§12.9` Performance budget | §7.7 | the measurements |
| `§12.10` Tests | §7.1, §7.6 | — |
| `§12.11` Builders, ownership and integration | — | yes |
| `§12.12` Known limits and risks | App. B | — |
| `§12.13` The judge's scores | — | yes |
| `§12.14` Design review | — | yes |
| `§12.15` Builder contracts | — | yes (current names in §2–§7) |
| `§12.16` Final review (October 2026) | — | yes |
| `§12.17` The four items the user approved (October 2026) | A1, A2, A3, A4, A5 | the evidence tables and the issue tables |
| `§12.18` Test 12 measurement (October 2026) | §7.2, A14 | — |
| `§13` Package 5 plan (pre-registered) | A15, A16, A17, A18, A19, §7.3, §7.4, §7.7 | yes |
| `§13.1` What the planner measured (2026-10-10) | — | yes |
| `§13.2` C: the survivor check, re-based on 72 seeds | §2.12, §7.4, A15 | — |
| `§13.2.1` The statistic (decided now) | §7.4, A15 | — |
| `§13.2.2` Harness row (`tools/realism.mjs`, owner H) | §7.4 | — |
| `§13.2.3` Unit test replacing P2-2's tail (owner H) | §7.1 | — |
| `§13.2.4` What is known about the distribution (context for the reader) | §2.12, A15 | the measurement record |
| `§13.3` D: near-limit warnings | §7.4, A16 | — |
| `§13.3.1` The rule, by kind of check | §7.4, A16, A17 | — |
| `§13.3.2` The checks of each row with a target (34) | §7.4 | — |
| `§13.3.3` Display | §7.4, §5.8, §4.2 | — |
| `§13.3.4` It never changes pass/fail | §7.4, §7.1 | — |
| `§13.3.5` Rows that WARN today | §7.4 | the hand computation |
| `§13.4` B: the speed pass | §7.3, §7.7, A18 | — |
| `§13.4.1` The identity criterion (exact) | §7.3 | — |
| `§13.4.2` The tests that enforce it (owner S) | §7.3 | — |
| `§13.4.3` Allowed, and out of bounds | §7.3 | — |
| `§13.4.4` Hot spots (profile of 2026-10-10) | A18 | the profile |
| `§13.4.5` Speed goals | A18 | — |
| `§13.4.6` Measurement protocol | §7.7 | — |
| `§13.5` A: spec consolidation | §7.8, A19 | — |
| `§13.5.1` Target structure and length | §0.1, A19 | — |
| `§13.5.2` What stays, and what moves to `SPEC-HISTORY.md` | §0.1 | — |
| `§13.5.3` Old → new section map (binding at this level; A refines it to every `####` in Appendix C) | App. C | — |
| `§13.5.4` Updating citations | §7.8.1 | — |
| `§13.5.5` The completeness check (`tools/spec-check.mjs` and test S-1 in `test/spec.test.mjs`, owner A) | §7.8 | — |
| `§13.5.6` The rule ledger (`tools/spec-ledger.json`, owner A) | §7.8 | — |
| `§13.6` Ownership, order and acceptance | — | yes |
| `§13.6.1` Ownership in the build round (exclusive write; everyone may read everything) | — | yes |
| `§13.6.2` Order of steps | — | yes |
| `§13.6.3` Held-out integrity in package 5 | §7.5, A6 | — |
| `§13.6.4` Final acceptance list | §8 | yes (package 5's acceptance list) |
| `§13.6.5` Stop-and-report rules | A18 | yes (package 5's stop-and-report rules) |
| `§13.7` Review: the critic's amendments | — | yes |
| "Amendment U1 (the user's decision, 2026-10-10, before any engine change)" | A15 | — |

---
## Appendix D. Completeness index

Where each constant, parameter, file, harness row and licence is stated (`tools/spec-check.mjs` checks the first four against the code, §7.8).

**Constants** (all 90 with value, unit and meaning in §2.3; further sections that use them):
`ALPHA0` §2.7.1, §5.8 · `H_PERM` §2.7.1, §5.8 · `OMEGA0` §2.7.1, §5.8 · `KAPPA_MAX` §2.7.1, §5.8 · `SIGMA_MAX` §2.7.1, §5.8 · `CAP_COEF` §2.7.1 · `THETA0` §2.6.1 · `PREP_DAYS` §2.5, §5.8 · `PREP_WEIGHT` §2.5 · `GLOBAL_ALERT_DELAY` §2.6.2, §2.8.3, §5.8, §7.1 · `LAND_E` §2.2.3, §2.2.4, §2.2.6, §2.8.4, §2.8.5 · `LAND_Z` §2.2.3, §2.2.6, §2.8.4 · `LINK_Z_MULT` §2.2.6, §2.8.4 · `REFUGEE_MULT` §2.2.6, §2.8.1, §2.8.4, §5.8 · `LOCK_Z` §2.6.1, §5.8, §7.1 · `REBUILD_Z` §2.6.1 · `REBUILD_DAYS` §2.6.1, §5.8 · `DISC_ENTER` §2.7.1, §2.7.2 · `DISC_EXIT` §2.7.1, §2.7.2 · `FALL_FRAC` §2.2.6, §2.6.1, §2.9, §5.8, §7.1, A20 · `WORLD_FELL_HUMANS` §2.10, §5.8 · `WORLD_FELL_COUNTRIES` §2.10, §5.8 · `SCREEN_MEASURED` §2.8.2 · `SCREEN_AGGRESSIVE` §2.8.2 · `FLIGHTS_PER_DAY_CAP` §2.8.6 · `CLEAR_DAYS` §2.2.6, §2.6.1, §5.8, §7.1 · `AIR_D0_KM` §2.2.2, §2.2.6 · `AIR_MIN_PER_DAY` §2.2.2, §7.1 · `FLIGHT_BASE_H` §2.8.2, §5.8 · `FLIGHT_KMH` §2.8.2, §5.8 · `TARMAC_BASE` §2.8.2 · `TARMAC_HEALTH` §2.8.2 · `TARMAC_MAX` §2.8.2, §5.8 · `BORDER_POP_FLOOR` §2.2.3 · `DENS_FLOOR` §2.1, §2.7.1, §2.7.3, §2.12, §5.8, B.1 · `HIDE_RATE` §2.7.3, §3.3 · `HIDE_Z_LO` §2.7.3, §5.8 · `HIDE_Z_HI` §2.7.3 · `HIDE_BASE` §2.2.1, §2.2.6, §5.8 · `HIDE_RURAL` §2.2.1, §2.2.6, §5.8 · `HIDE_EPS` §2.7.3, §2.12, §5.8, B.1 · `HIDE_SAFE` §2.7.3, §3.3, §5.8 · `HIDE_OUT` §2.7.3, §7.1 · `FEAR_MAX` §2.7.1, §5.8 · `FEAR_A50` §2.7.4 · `FEAR_RISE` §2.7.4, §5.8 · `FEAR_MEMORY` §2.7.4, §5.8 · `FAT_DAYS` §2.7.4 · `FAT_FLOOR` §2.7.4 · `TRUST_BASE` §2.7.4 · `FEAR_COLLAPSE` §2.7.1, §2.7.4 · `FEAR_OVERLAP` §2.7.1, §2.7.4, §2.12 · `FEAR_AIR` §2.7.4, §2.8.1, §2.8.2, §3.3, §5.8 · `FEAR_LAND` §2.7.4, §2.8.1, §2.8.4, §2.8.5, §7.1 · `LEARN_START` §2.1, §2.7.5, §2.12, §5.8, §7.1, A20 · `LEARN_MAX` §2.7.5, §5.8, §7.1 · `LEARN_SCALE` §2.7.5, B.1 · `CORDON_LEVEL` §2.7.6 · `CORDON_BETA` §2.7.1, §2.7.6, §3.3, §5.8, A20 · `CORDON_KAPPA` §2.7.1, §2.7.6, §5.8, A20 · `CORDON_ZOMBIE` §2.2.6, §2.7.6, §2.8.1, §2.8.4 · `CLASS_OPEN` §2.2.3, §5.8 · `CLASS_RESTRICTED` §2.2.3, §5.8 · `LEN_REF_KM` §2.2.3 · `LEN_MIN` §2.2.3 · `LEN_MAX` §2.2.3 · `ANN_MEAN` §2.6.2, §2.12, §5.8 · `LEAK_BASE` §2.6.1, §3.3, §5.8 · `COVERUP_DAYS` §2.6.2, §2.9, §7.1 · `IMPORT_P` §2.6.2, §2.12, §5.8 · `IMPORT_PRE` §2.6.2, §5.8 · `SEA_FERRY_VOL` §2.2.4, §2.12, §5.8 · `SEA_BOAT_VOL` §2.2.4, §2.12, §5.8, §7.1 · `SEA_EXODUS` §2.2.4, §5.8, §7.1 · `CROWD_MIN` §2.2.1, §5.8 · `CROWD_MAX` §2.2.1, §2.7.1, §5.8 · `ROT_REF_C` §2.7.1, §5.8 · `ROT_STEP_C` §2.7.1, §5.8 · `ROT_FLOOR_C` §2.7.1, §5.8 · `LOCK_RESP_MULT` §2.7.1, §5.8 · `REG_OPEN_E` §2.2.6, §2.12, §5.8, A5 · `REG_WALK` §2.2.6 · `REG_LOCK` §2.2.6, §2.8.1, §2.12, A5 · `REG_ROAD_KMH` §2.8.1, §2.12, §5.8 · `REG_WALK_KMD` §2.2.6, §2.12, §5.8, A5, B.1 · `REG_DELAY_MAX` §2.1, §2.2.6, §2.8.1, §2.12, §5.8 · `REG_AIR_MIX` §2.2.6, §2.8.2, §2.8.6, §2.12, A4, A5, B.2 · `REG_AIR_IN_MIX` §2.2.6, §2.8.2 · `REG_DOM_AIR` §2.2.6, §2.12 · `REG_OVERRUN` §2.9, §7.4

**Official-figures constants** (`ZOfficial.CONSTANTS`, all 19 with value and meaning in §2.13, checked by item 1): also §3.8 and §5.8.

**Parameters and hidden hooks** (all in §2.3; further sections):
`beta0` §2.7.1, §7.1 · `incubDays` §2.1 · `toughness` §7.1 · `halfLife` §2.3 only · `coldTol` §2.3 only · `stealth` §2.3 only · `mobility` §2.3 only · `lethality` §2.3 only · `reanim` §2.3 only · `surveillance` §2.3 only · `military` §2.3 only · `travelPolicy` §2.2.6, §2.6.1, §3.3, §7.1 · `cordons` §3.6, §7.1, §7.4 · `startMonth` §2.2.1, §7.3, §7.4 · `maxDays` §2.1, §2.10, §5.6, §7.1, §7.3, §7.4 · `substeps` §5.8, §7.3 · `travel` §7.1, §7.3 · `responses` §7.3 · `runOn` §2.5, §2.10, §2.12, §7.1, §7.3, §7.4 · `denial` §2.6.1, §2.6.2, §7.3, §7.4 · `imports` §2.6.2, §7.3 · `sea` §2.2.4, §2.6.1, §2.8.5, §2.9, §7.1, §7.3 · `regions` §2.2.6, §3.3, §7.1, §7.3, §7.4 · `intl` §7.3, §7.4

**Presets:** §2.4 (values), §5.8 (the guide's table), §3.1 (`PRESETS`, `PRESET_ORDER`).

**Harness rows:** every row id of the scores file is in §7.4 (the 34 rows with a target in its table, the report rows by metric) or §7.5 (the six `heldout.*` rows); the rows bundled into the page are listed in §4.2 (`ZREALISM_ROWS`); targets are exact in §7.4's table; the near-limit checks of each row are in §7.4.

**Files:** every repository file is in §0.2 by role; frozen files and held-out files in §0.3; schemas: ZDATA §4.1, `data/borders.json`, `data/regions.json`, `data/sea.json` and the BTS reference §4.4, the held-out references §7.5, the harness JSON §7.4, the ledgers §7.8. Pipelines: §4.4. Tools' command lines: `build.mjs` §4.2; `tools/zdata.mjs` §4.1; `tools/realism.mjs` §7.4; `tools/smoke.mjs` §7.6; `tools/identity.mjs` §7.3 (`--observer`); `src/official.js` §2.13, §3.8; `tools/bench.mjs` §7.7; `tools/spec-check.mjs` §7.8; `tools/spec-cite.mjs` §7.8.1; `tools/borders.mjs`, `tools/heldout-refs.mjs`, `tools/climate/`, `tools/regions/` §4.4; `tools/calibrate.mjs`, `tools/pick-demo.mjs` §2.12, §3.1; `tools/heldout-guard.mjs` §7.5.

**Licences and credits:** §4.3 (every data source with its licence and exact credit line); the page's credits §5.6 ("About the data") and §5.8 (the guide's data section).
