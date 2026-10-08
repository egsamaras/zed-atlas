# Zed Atlas

A browser simulator of a fictional zombie virus spreading around the world. You choose patient zero and a strain, then watch flights and land borders carry it through 175 linked country models. You can pull world-response levers mid-run and see the old future as a ghost line. The page writes its own front page: a generated headline, dispatches and numbered story markers. It is entertainment, and the virus is imaginary.

The page opens on a demo outbreak (Sprinter strain, patient zero Brazil) that is already 20 days in. Click any country and use the start button in its panel ("Start a Sprinter outbreak here") to begin your own outbreak there with the strain on screen, or use **New outbreak** for the full controls (patient zero, strain, start month, seed and scenario codes). `SPEC.md` is the authoritative design document.

## Run it

```sh
npm install          # dev dependencies: d3-geo, topojson-client, puppeteer-core
npm run build        # writes dist/index.html (artifact fragment) and dist/preview.html
open dist/preview.html
```

`dist/index.html` is a fragment with no doctype, html, head or body tags; the artifact host wraps it in its own page. `dist/preview.html` is the same fragment inside that host skeleton, so you can open it locally. At runtime the page loads d3 7.9.0 and topojson-client 3.1.0 from pinned CDNs, plus Archivo and Newsreader from Google Fonts. Everything else is inlined, and the page makes no other network requests.

## Test it

```sh
npm test             # node --test: engine, data, border-data, realism-harness and build tests (99, about 30 s)
npm run smoke        # headless Chrome check of dist/preview.html (build first)
node tools/smoke.mjs --shots shots   # same, with explicit options
```

The smoke test drives the built page in Google Chrome (`/Applications/Google Chrome.app` by default) through `puppeteer-core`. It covers:
- the demo, fonts and CDN loading, with no console errors and no failed requests;
- no horizontal scroll at 1440, 1024, 390, 360 and 320 px, and a clear masthead on small phones;
- light and dark themes, and reduced motion (no autoplay, Play focused);
- loading a scenario code from the URL hash, through to a contained end card;
- an interaction script: country panel, start outbreak (the panel and the setup form then follow the strain on screen), setup drawer and its shortcuts, scenario codes, a response slider with its ghost line, scrubbing and orders on the timeline, search, ground flights and seal borders, table view, theme toggle, help, and 20 futures;
- focus handling: Play after a new run, panel close on desktop, table rows while playing, the phone bottom sheet (Tab stays inside, Esc returns), and the "Final edition" pill on tablet;
- the end card at every width, with the right last row for each outcome ("Toughest holdout", or "Last to clear" for a contained run);
- a finished run's timeline: the domain fitted to the run (and back to 365 on Replay), and right-end labels that never overlap each other, the axis ticks or the chart's edges;
- running text that names countries with their article ("the United States", "the Gambia");
- the "Was it luck?" panel before and after its futures run;
- the help popover's "About the data" credits, and the dialog's name;
- zombie flights on the demo's paused first frame: still arcs ending in their marks, one dispatch per landing (on the current demo, "Thailand confirms its first cases as zombies walk off a flight from São Paulo (GRU)") with no country named twice that day, grouped lines that keep "the" with its country, and the "arrived as zombies" note in the tooltip and the country panel; and a Sprinter run where most arcs carry zombies;
- realism package 2: the internal-cordons slider (three labelled steps and a ghost line; stepping down from Nationwide labels the ghost "With nationwide cordons kept"), Z1 and Z2 scenario codes in the hash and in the setup drawer (Load or Enter shows a Z1 code back as Z2), and at the demo's end a fallen country's panel showing "In hiding" (the why-text's head count matching the row while scrubbing), the timeline's hidden band drawn inside the humans area, and an end card whose "still hold out in N countries" counts only the standing countries' people;
- performance: one animation frame per screen refresh, no long tasks while running 20 futures, and no playback in a hidden tab;
- the notice shown when a CDN library is blocked.

It prints one PASS or FAIL line per check, saves screenshots to `shots/`, and exits non-zero on any failure. Options:
- `--shots DIR` saves screenshots to DIR; `--no-shots` saves none.
- `--url URL` tests a different page.
- `--chrome PATH` uses a different Chrome executable.
- `--headful` shows the browser window.

## Realism checks

`tools/realism.mjs` measures how close the engine is to real-world spread, climate and travel, so every change to the engine or its data comes with before and after numbers. It uses only the public `ZSim` API, so the same harness runs on any engine and ZDATA pair: the frozen baselines in `tools/baseline-v2/` (before realism package 1) and `tools/baseline-v3/` (the engine as published after package 1, the "before" of package 2), and the current `src/sim.js`.

```sh
npm run realism                                   # current engine (src/sim.js + tools/zdata.mjs), 40 seeds, about 30 s
node tools/realism.mjs --baseline                 # the pre-package-1 baseline (tools/baseline-v2/sim.js + zdata.json)
node tools/realism.mjs --baseline-v3              # the package-1 engine (tools/baseline-v3/sim.js + zdata.json)
node tools/realism.mjs --engine path/sim.js --zdata path/zdata.json --seeds 40 --only tail,waves --json out.json
node tools/realism.mjs --compare tools/realism-v3-full.json out.json    # before → after, with deltas
```

It prints one row per number, with its target and PASS, WARN or FAIL where a target exists. `--json` writes every number, and `--compare` lines up two JSON files row by row (a row only one side has shows as "—"). `tools/realism-baseline.json` holds the v2 baseline's numbers, `tools/realism-after.json` the package-1 engine's at the end of package 1, `tools/realism-v3-full.json` the package-1 engine's numbers for every metric below (`--baseline-v3`, 40 seeds), the "before" of package 2, and `tools/realism-v4.json` the current engine's after package 2 (40 seeds), its "after". (`tools/realism-v3.json` keeps the package-1 metrics as first published.) `--seeds N` sets the COVID and H1N1 ensemble size; a smaller N scales the other metrics' run counts down in proportion, for a quick look (the targets are meant for the full counts).

Rows that need a package-2 engine feature detect it and print "n/a" on an engine without it: hiders (`sim.state.R`), border volumes (`world.landShareE`), the land-flow counter (`sim.landFlowE`), the cordons lever (a `cordons` entry in `PARAM_META`) and adaptive behaviour (`sim.behaviour`). The survivor tail, waves and behaviour metrics run each outbreak on to day 730 past its outcome. An engine with `runOn` in `DEFAULT_PARAMS` does that itself and reports the outcome day in `sim.endedAt`; on an older engine the harness replaces the instance's `_finish` with a recorder that notes the first outcome (type and day) instead of ending the run (a test-only shim, documented in the file header). So every run has an outcome day E, and the rows say which view they measure: **as played** is days 0 to E, what the player sees; **long night** is days 0 to 730, which the player never sees. The metrics:

1. **covid**: arrival order against the real first confirmed case per country (`data/reference/covid-first-cases.json`). It uses the analysts' validation set-up: a COVID-like custom strain (`EPI_STRAIN` in the harness), no government response, Lax travel, 20 people bitten in China, start month December, 450 days, 40 seeds. The headline is Spearman's ρ between each country's ensemble-mean arrival day (never reached counts as day 451) and the real date, over the 170 countries with a date (target ≥ 0.70). Also shown: ρ of the ensemble-median day, the mean of per-seed ρ over countries reached in both, and how many of the real first 20 are in the simulated first 20. The JSON adds the countries with the largest rank errors.
2. **h1n1**: the same against 2009 H1N1 first confirmed cases (`h1n1-first-cases.json`, 128 countries), patient zero Mexico, start month April (target ≥ 0.70).
3. **climate**: the engine's temperature, `explain(key).T` on the 15th of the month, against population-weighted monthly normals (`climate-check.json`) for 12 country-months (Russia and Canada in January and July, the UK, China, Egypt and Norway in January, Japan, Brazil and Australia in July, India in May). It reports the mean absolute error, the same over all 36 reference countries and 12 months, and the annual mean for Russia and Canada (target > 0 °C).
4. **borders**: Shambler from South Korea, 16 seeds: the runs in which North Korea is first reached overland (land or fixed link) from South Korea (target ≤ 2 of 16), shown with how often North Korea is reached at all and the share of those reached overland, since a run contained at home never tests the border. India into China is measured with flights off (an empty air list, which any engine honours): with flights, China is reached by air before anyone walks over the Himalaya, so that race measures the air network, not the border (it is shown as an extra row). Each case also runs without the closed-border list, so a PASS can be traced to the list or to the border-population data. Package 2 adds US land arrivals, Mexico against Canada:
   - `borders.usLand`: Σ over the Mexico → US edges of (per-person land share × Mexico's population) divided by the same for Canada, with the share from `world.landShareE` (or `landShare·landMult` on an engine without volumes). Target: within a factor of 2 of the BTS 2024 ratio in `data/reference/bts-border-crossings.json` (3.94, so 1.97–7.88). It is labelled a data-plumbing check: once the BTS volumes are in the engine it reads them back, so it is true by construction and checks the data path, not the model.
   - Shown with it: Mexico's share of US land arrivals (`ratio/(1+ratio)`, BTS 79.8%) and the package-1 proxy-only ratio from `landShare·landMult`.
   - `borders.usLandFlow`, a dynamic diagnostic with no target: Lurker from the US, responses off, 6 seeds, days 1–120. It reports the realised Mexico share of the bitten people who crossed by land from the US into Mexico or Canada (`sim.landFlowE`, pooled over runs, with the per-seed range), beside the share at equal prevalence on both sides. It measures departures from the US, not arrivals into it; with symmetric crossing capacity the two shares agree at equal prevalence. Fear in the destination countries accounts for the gap between the two.
5. **flights**: Sprinter from Brazil, 24 seeds: the median number of countries first reached by air, and the share of air passengers still bitten on landing for trips of about 1000 km (500–1500 km; target < 1%). With split flight records (`zombies` among `count`) and an engine that exports its turning law (`ZSim.flightTurn`), the share is the expected one under that law over the band's actual trips, for boarders half in each bitten stage, with E1 and E2 alone beside it; the sampled count is shown too, with what the law expects (a few hundred integer passengers give 0 most of the time, so the sample cannot resolve a share this small). Otherwise it comes from the sampled split, then the analytic Erlang-2 survival (flight time 3 h + km/800 h) when zombies are seen arriving by air, then what lands: with no in-flight turning every bitten flyer arrives bitten (100%).
6. **detection**: Shambler, seeds 1–6 × patient zeros Brazil, India, Nigeria, Germany and Japan: the detection lag (`detectDay − firstDay`) by region, as median and interquartile range, with the share of reached countries never detected. No target.
7. **personalities**: the SPEC §7 bands on the same 30 runs per strain: Shambler contained ≥ 10%, fell ≤ 10%, median humans left of non-contained runs ≥ 0.65; Sprinter fell ≥ 60% with median fall day ≤ 220; Lurker median countries reached ≥ 120 and contained ≤ 25%; Revenant fell ≥ 40% with non-contained humans left ≤ 0.5.
8. **demo**: `ZSim.DEMO` played out: its first frame against SPEC §3.1, fallen countries by day 120, and the end (target: the world falls between days 100 and 130).
9. **perf**: milliseconds for `createSim`, seeding and 730 steps with full history from Brazil (a run that ends sooner stops there), median of 5, for each strain (target < 250 ms, hard limit 1000 ms).
10. **tail** (survivor tail; long night): Sprinter from Brazil, 5 bitten, seeds 1–6, run on to day 730 with history off, read at day 730. A country's humans are S+E1+E2 plus its hiders R (0 without hiders). Rows:
    - `tail.brazil`: the median share of Brazil's people still alive (target 1%–5%);
    - `tail.world`: the median world humans share (target 20%–35%);
    - `tail.bigFallen`: per run, the median humans share among fallen countries (`fallDay ≥ 0`) of 50 million or more, then the median over runs (target 1%–5%);
    - shown without a target: the largest daily world hidden share (`tail.peakHidden`, the harness sums `state.R` every day), the world hidden share at day 730 (`tail.hiddenEnd`), and the number of fallen countries at day 730 (`tail.fallenN`), which must stay well above the world-fell count of 88 (keep it at 95 or more);
    - report only, the same runs for Revenant (`tail.revBrazil`, `tail.revWorld`, `tail.revBigFallen` at day 730 and `tail.revBigFallenOutcome` at the outcome day): the targets are Sprinter's, and Revenant's slow-rotting horde keeps finding the hideouts, so these rows show where the tail does not hold.
11. **waves** (second waves and epidemic widths; no PASS or FAIL, and the approved "second waves appear" target is not met: see "Decision needed" below): each strain × the 5 patient zeros of item 6 × seeds 1–3, run on to day 730 with full history. For each inhabited country reached by day T, the detector `waveStats(z, T, pop0)` (exported) smooths its daily zombie count with a 7-day centred mean (cut at day 0 and at T). The country had an **epidemic** if the smoothed peak reaches max(1000, 1 in 10,000 of its people). It had a **second wave** if some day's smoothed count is under half the smaller of the two highest humps around it, both humps being at least 10% of the country's peak and above the threshold. The **width** is the number of days at or above half the peak (a full width at half maximum). It says how long a peak lasts; v3 had widths too, so it cannot show plateaus appearing. Per strain, `waves.<strain>` is as played (T = the outcome day) and `waves.<strain>Night` the long night (T = 730), each giving waves / epidemics, the distinct countries with a wave (up to 5 shown) and the median width. `waves.pooled` is waves / epidemics over every strain, as played.
12. **cordons** (the internal-cordons lever; no target): each strain from Brazil, seeds 1–6, `cordons` Off (0) against Nationwide (2), through `runHeadless`: mean humans left, median countries reached and the number of runs that fell, for each setting. It shows "n/a" on an engine without the lever.
13. **behaviour** (information only; as played, from the waves runs, which the harness makes even when `waves` is not selected): per strain, the median over runs of the median responder-learning factor (`behaviour.learn`) at the outcome day over the countries reached by then, and the median over runs of the largest fear level (`behaviour.F`) over countries and days up to the outcome. It shows "n/a" on an engine without `sim.behaviour`.

### Results of realism package 2

The second package added survivors who hide, behaviour that adapts (fear, fatigue and trust, responder learning, internal cordons) and border-crossing volumes (see "The model" below, and SPEC §10). Before is the package-1 engine (`tools/realism-v3-full.json`, from `tools/baseline-v3/`), after is the current engine (`tools/realism-v4.json`); `node tools/realism.mjs --compare tools/realism-v3-full.json tools/realism-v4.json` prints every row. All 22 rows with a target pass; 4 failed before, all of them package-2 targets. One approved target is not met: second waves (see "Decision needed" below).

**Read the rows marked † with care.** FALLEN changed meaning in this package: a country now falls when fewer than 10% of its people are left in the open (hiders apart); v3 used fewer than 1%. A v4 fall therefore comes earlier in a country's collapse than a v3 fall, so the fall rows do not mean that collapses come sooner. At v3's line the new dynamics collapse *more slowly*: the row "v4 at v3's FALLEN line" shows that Sprinter's world would never fall and the demo would survive. The Sprinter band and the demo's fall window hold because of the redefinition, which the roadmap planned ("FALLEN = the open population is gone").

| Check | Before (v3) | After (v4) | Target |
|---|---|---|---|
| Survivor tail (long night: Sprinter from Brazil run on to day 730, 6 seeds): Brazil's people left | 0.0007% | 1.93% | 1–5% |
| · world humans left | 16.9% | 29.1% | 20–35% |
| · median fallen country of 50M+ people: humans left † | 0.01% | 2.4% | 1–5% |
| · largest daily world hidden share · countries fallen by day 730 † | — · 104 | 4.6% · 110.5 | keep ≥ 95 fallen |
| The same runs for Revenant (report only): Brazil's people left · median fallen country of 50M+ at day 730 · at the outcome (as played) † | 0.0003% · 0.04% · 0.11% | 0.014% · 0.08% · 1.5% | none (the 1–5% target is Sprinter's) |
| US land arrivals, Mexico : Canada (data plumbing; BTS 2024 3.94) | 1.28 | 3.94 | 1.97–7.88 |
| · bitten people leaving the US by land (Lurker from the US, responses off, days 1–120): share going to Mexico | — | 78.4% [77.2–79.2%] (79.8% at equal prevalence) | — |
| COVID · H1N1 arrival-order ρ (40 seeds) | 0.739 · 0.714 | 0.739 · 0.712 | ≥ 0.70 |
| South Korea → North Korea · India → China (flights off), first reached overland | 0/16 · 0/16 | 0/16 · 0/16 | ≤ 2/16 |
| Temperature error · Russia / Canada annual mean | 1.16 °C · 5.4 / 7.4 °C | unchanged | > 0 °C |
| Sprinter passengers still bitten after a ~1000 km flight · countries first reached by air | 0.39% · 84 | 0.43% · 78 | < 1% |
| Detection lag, world, median [IQR] · never detected | 13 [1–34] days · 1.7% | 13 [0–31] days · 1.3% | — |
| Shambler fell / contained / survived · humans left (non-contained) | 0 / 27 / 73% · 0.74 | 0 / 27 / 73% · 0.78 | contained ≥ 10%, fell ≤ 10%, ≥ 0.65 |
| Sprinter fell † · median fall day † · humans left | 100% · 116 · 0.22 | 100% · 110 · 0.35 | ≥ 60% · ≤ 220 |
| Lurker median countries reached · contained · humans left | 174 · 0% · 0.54 | 174 · 0% · 0.59 | ≥ 120 · ≤ 25% |
| Revenant fell † · humans left (non-contained) · median fall day † | 90% · 0.40 · 513 | 93% · 0.47 · 484 | ≥ 40% · ≤ 0.5 |
| **v4 at v3's FALLEN line** (`FALL_FRAC` 0.01, everything else v4; not a target): Sprinter fell · humans left · countries fallen by day 730 in the tail runs · demo · Revenant fell · fall day | 100% · 0.22 · 104 · falls day 114 (seed 401) · 90% · 513 | **0%** · 0.29 · 77 · **survives to day 730** (63 fallen by day 120) · 93% · 544 | — |
| Second waves as played (4 strains × 5 patient zeros × 3 seeds) | 1 in 7,399 | 0 in 7,628 | approved target not met; decision pending |
| · long night (after the outcome, which the player never sees): Sprinter · Revenant | 0 · 0 | 3 (Niger) · 9 (Uruguay ‡) | — |
| Epidemic width as played (days at or above half the peak): Shambler · Sprinter · Lurker · Revenant | 79 · 18 · 86 · 92 | 80 · 17 · 95 · 74 | — |
| Internal cordons Off → Nationwide, mean humans left (Brazil, 6 seeds): Shambler · Sprinter · Lurker · Revenant | — | +0.068 · 0.000 · −0.020 · +0.007 | — |
| Responder learning at the outcome · largest fear (medians, as played): Shambler · Sprinter · Lurker · Revenant | — | ×1.02 · ×1.10 · ×1.08 · ×1.11; F 0.60 · 0.87 · 0.52 · 0.64 | — |
| Demo: seed · first frame · fallen by day 120 † · end † | 401 · met · 88 · day 114 | 441 · met · 88 · day 106 | day 100–130 |
| Run with full history: Shambler, Sprinter, Lurker, Revenant | 79, 26, 106, 70 ms | 87, 25, 112, 68 ms | < 250 ms |
| ZDATA · page | 271 KB · 634 KB | 283 KB · 684 KB | page < 2 MB |

† Fall-based: FALLEN is now "fewer than 10% of the people left in the open"; v3 used fewer than 1%. ‡ A status-switch artefact, not behaviour: see "How to read the numbers".

No preset value changed, and the calibration pass changed no constant: the design values (SPEC §10.12) pass every band and target. Two of them differ from the roadmap. Responder learning starts at 0.97 × α, not the roadmap's ~0.85: starts of 0.85 and 0.90 fail SPEC §7 test 6 (a Shambler from Brazil reaches New Zealand by day 180 in 6 and 3 of 10 runs, against at most 2), and 0.95 sits on its limit (SPEC §10.3.6); so in play learning is close to a flat ×0.97 and its ramp mostly lengthens the tail. And FALLEN moved to 10% of the people in the open, as above. The final review re-classed six borders (Cambodia–Thailand closed; Azerbaijan's borders with Georgia, Iran and Russia, Norway–Russia and Djibouti–Eritrea restricted) and qualified the Schengen reason; that moved Sprinter's median fall day 108.5 → 110, Revenant's humans left 0.468 → 0.466 and the demo's fallen-by-day-120 89 → 88, and nothing changed status. The DEMO was re-picked with `tools/pick-demo.mjs` (seed 441, still the top pick on the final data: 16 countries in 4 regions on the first frame, with zombie flights into Thailand, the United Kingdom, Nigeria, Mexico and Italy).

**Decision needed: second waves.** The approved target "plateaus and second waves appear in some countries while strain personalities keep their character" is not met: the personalities keep their character, but there are no second waves in play. SPEC §10.8.4 proposes making the waves row report-only; that changes an approved target, so it is the user's call. The options, measured on this engine:
1. **Accept report-only**, with the epidemic widths shown. The widths are the number of days at or above half a country's peak, which v3 had too (79 · 18 · 86 · 92 days), so they show how long peaks last, not that plateaus appeared.
2. **Loosen the bands** so that fear can carve troughs. `FEAR_OVERLAP` 0.5 gives 23 waves in 7,465 country-epidemics as played (in Saudi Arabia, Niger and Israel), but Sprinter's world then never falls (0 of 30, band ≥ 60%), Revenant falls in 37% of runs (band ≥ 40%) and the world keeps 41.7% at day 730 (tail target ≤ 35%). `FEAR_OVERLAP` 0.3 gives 5 in 7,506 (Sprinter falls on day 132) but the world keeps 35.6% at day 730, just over the tail target. `FEAR_MAX` 0.4 gives 1 in 7,636 and passes everything. Any setting that carves troughs also saves the countries Sprinter needs to fall.
3. **Plan sub-national structure** (regions, or urban and rural pools) for a later package: travelling fronts inside a country are what make real second waves.

How to read the numbers:
- **The tail is the long night.** It runs Sprinter outbreaks on past the world's fall (days 105–119 in these runs) to day 730, which the player never sees. In a fallen country the survivors are the people who hid. Brazil's streets empty (fewer than one person left in the open) on days 73–80, while 2.1–2.2% of its people are in hiding (2.4–2.5% at the peak, around day 60). The hiders come out from about day 230, once the dead have rotted away, and 1.9% are alive at day 730.
- **The tail holds for fast-rotting strains, not for Revenant.** The 1–5% target is measured on Sprinter, as the roadmap set it. Shambler and Lurker keep 1.3–5.2% of the people of their fallen countries of 50M+ at day 730 too (Brazil and India as patient zero, 4 seeds each), but Revenant's zombies rot slowly (half-life 365 days), so the horde in a fallen country stays large and keeps finding the hideouts. Revenant from Brazil, seed 1: Brazil falls on day 198 and still has 1.9% of its people in hiding on day 240, 0.08% at the world's outcome (day 468) and 0.015% on day 720, while its zombies number 15% of its former population at the outcome and 6.5% on day 720. At the outcome the median fallen country of 50M+ keeps 1.5%, mostly because it fell recently; by day 730 it keeps 0.08% (v3: 0.04%). A known limit (SPEC §10.8.4).
- **The US ratio is true by construction.** Once the BTS volumes are in the engine, `borders.usLand` reads them back: it checks the data path, not the model. The realised row measures bitten people *leaving* the US (78.4% of them go to Mexico); with symmetric crossing capacity it equals the arrivals' share at equal prevalence (79.8%), and fear in Mexico and Canada explains the gap. Only the two US pairs carry measured volumes; the open ×2 and restricted ×0.3 multipliers on the other 309 pairs are judgment calls.
- **Long-night waves.** Niger's (Sprinter) are behaviour: Niger never falls; around day 230, with its zombies below 1 in 10,000 and fear faded, its hiders (7.5% of its people) come out, and the zombies still at large spread again (a second peak around day 360). ‡ Uruguay's (Revenant) are an artefact of the status switch: Uruguay falls straight from martial law without collapsing, and on that day its curfew, its ×1.5 isolation and capture and its military factor stop, so the zombie count bottoms out (about 29,000) exactly on the fall day and climbs back to about 100,000. Under v3's 1% line the switch came when nearly nobody was left, so it hardly mattered. On a reviewer's engine copy, keeping martial-law rates for a country that falls without collapsing removed all 9 and changed no as-played row; the engine was left as calibrated, and the fix is listed for a later package (SPEC §10.8.4).
- **Thin margins:** Revenant's humans left (0.47 here, 0.471 over 200 more runs, against ≤ 0.5) and H1N1 ρ (0.712 against ≥ 0.70). New Zealand by day 180 (SPEC §7 test 6) is 0 of 10, and 1 of 60 over seeds 1–60.
- **Cordons are a trade-off by design:** fewer bitten people leave a sealed district and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten. The balance depends on the strain: from Brazil, Nationwide cordons help Shambler (+0.068 humans left) and cost Lurker (−0.020).

### Results of realism package 1

The first package of the realism roadmap changed the climate, the air network, land borders and what happens in flight (see "The model" below, and SPEC §2.8 and §9). Before is the frozen baseline (`tools/realism-baseline.json`), after is the current engine (`tools/realism-after.json`); `node tools/realism.mjs --compare tools/realism-baseline.json tools/realism-after.json` prints every row. All 18 rows with a target now pass; 7 failed before.

| Check | Before | After | Target |
|---|---|---|---|
| COVID arrival-order ρ, ensemble mean day (170 countries, 40 seeds; in-sample, see below) | 0.552 | 0.739 | ≥ 0.70 |
| COVID: median-day ρ · per-seed ρ · real first 20 in simulated first 20 | 0.545 · 0.499 · 9/20 | 0.744 · 0.653 · 14/20 | — |
| H1N1 arrival-order ρ (128 countries, 40 seeds) | 0.664 | 0.714 | ≥ 0.70 |
| H1N1: median-day ρ · per-seed ρ · first 20 overlap | 0.665 · 0.600 · 10/20 | 0.723 · 0.603 · 12/20 | — |
| Temperature error: 12 sample months · 36 countries × 12 months | 8.29 · 5.07 °C | 0.92 · 1.16 °C | — |
| Russia / Canada annual mean temperature (reference 6.1 / 7.6 °C) | −5.1 / −5.1 °C | 5.4 / 7.4 °C | > 0 °C |
| South Korea → North Korea, first reached overland (Shambler) | 16/16 | 0/16 | ≤ 2/16 |
| · North Korea reached · overland among those · without the closed list | 16/16 · 16/16 · 16/16 | 4/16 · 0/4 · 16/16 | — |
| India → China, first reached overland, flights off | 15/16 | 0/16 | ≤ 2/16 |
| · without the closed list · with flights: China reached by air, overland from India | 15/16 · 1/16, 13/16 | 3/16 · 15/16, 0/16 | — |
| Sprinter from Brazil: countries first reached by air, median [range] | 55 [0–64] | 84 [0–96] | — |
| Sprinter passengers still bitten after a ~1000 km flight (after: expected under the turning law; E1 boarders 0.7%, E2 0.09%; sampled 0 of 225 where the law expects 0.9) | 100% | 0.39% | < 1% |
| Detection lag, median [IQR], world · reached countries never detected | 21 [11–40] days · 3.9% | 13 [1–34] days · 1.7% | — |
| Shambler fell / contained / survived · humans left (non-contained) | 0 / 20 / 80% · 0.77 | 0 / 27 / 73% · 0.74 | contained ≥ 10%, fell ≤ 10%, ≥ 0.65 |
| Sprinter fell · median fall day | 97% · 112 | 100% · 116 | ≥ 60% · ≤ 220 |
| Lurker median countries reached · contained | 169 · 3% | 174 · 0% | ≥ 120 · ≤ 25% |
| Revenant fell · humans left (non-contained) | 97% · 0.30 | 90% · 0.40 | ≥ 40% · ≤ 0.5 |
| Demo: seed · first frame · fallen by day 120 · end | 483 · met · 89 · day 115 | 401 · met · 88 · day 114 | day 100–130 |
| Run with full history: Shambler, Sprinter, Lurker, Revenant | 58, 22, 78, 60 ms | 79, 26, 106, 70 ms | < 250 ms |
| Air edges · ZDATA · page | 4,558 · 594 KB · 929 KB | 20,070 · 271 KB · 634 KB | page < 2 MB |

No preset value or calibration constant changed: every personality band holds with the SPEC values. The numbers include the package's review fixes: `data/borders.json` now lists every land border pair (the 42 with no town near either side had been missing, and the engine's fallback coupled those empty borders more strongly than populated ones), a border side is capped at its country's population, and domestic-only airports no longer label routes (Argentina's flights read EZE, not AEP). Those fixes moved COVID ρ 0.735 → 0.739 and H1N1 0.715 → 0.714; nothing changed status.

How to read the numbers:
- **The arrival-order scores are in-sample.** The dense network's variant (every airport pair, routes under one passenger a day dropped) was chosen from about ten variants that the realism study scored on these same COVID and H1N1 references. The scores are stable (five 40-seed blocks: COVID 0.734–0.748, H1N1 0.714–0.724; start month ±1: 0.738–0.741 and 0.718–0.720) but no held-out outbreak checks them yet. H1N1 passes with little margin.
- **What still limits them:** China's land neighbours (Myanmar, Laos, North Korea, Kazakhstan, Tajikistan and Kyrgyzstan), Turkey and Syria are reached far earlier than they confirmed COVID-19 cases, and for H1N1 the model reaches Belize, Indonesia, Puerto Rico, Pakistan and Iran weeks before they reported a case. The model counts arrival, the reference counts confirmation, and countries with little testing confirmed late; part of the Central Asian error was the empty-border fallback above (Kyrgyzstan's rank error −111 → −66, Tajikistan's −101 → −67).
- **The border rows** separate the border from other effects. A Shambler from South Korea is now usually contained at home (64 seeds: 45 contained, was 1), so North Korea is rarely reached at all; without the closed-border list it is reached overland in every run. India → China is measured with flights off because with flights China is reached by air first in 15 of 16 runs, whatever the border does: the baseline's 13/16 overland only reflected its top-24 network flying to China late. With flights off, the border-population data alone brings India → China from 15/16 to 3/16, and the closed list to 0/16.
- **Climate.** The lapse rate (6.0 °C/km) that moves each grid cell to its town's elevation was fitted on the same 147 ERA5 cities that score it; fitted on either half of them it is 5.97–6.02 °C/km and the other half scores the same (1.22 °C per city), so that fit costs little. The average hides a few countries that are 2–5 °C off, mostly warm, from GHCN_CAMS lowland cells next to high ground that the 30.5 °C town cap does not catch (`tools/climate/build.mjs`, "Known residual"): in the check, Peru (annual 21.9 °C against 18.9 °C in ERA5) and Mexico (+2.1 °C, +3.4 °C in July); outside it, Jamaica (29.6 °C against about 27.5 °C in Kingston) and Somalia (29.8 °C against about 27 °C in Mogadishu). Bhutan runs cold (9.1 °C against about 13 °C in Thimphu). Linear interpolation between mid-month values damps each month's mean by up to about 0.9 °C (Mongolia's January). The dynamics barely depend on it: without the monthly climate no fell share on the §7 set moves by more than one run in 30.
- **In flight**, a traveller's travel day progresses 24 h plus the flight (about 9 h on average), because the destination's next day is not shortened by it; this moves some turning onto the plane (SPEC §2.8).

The reference files in `data/reference/` are validation data only and are never inlined into the page. Each names its source and licence: JHU CSSE (CC BY 4.0) with WHO Situation Report 1 for the dates before 22 January 2020; Wikipedia's "2009 swine flu pandemic tables" (CC BY-SA 4.0, test-only); Open-Meteo ERA5 daily means for 2011–2020 at 147 major cities, weighted by metro population (CC BY 4.0, Copernicus); and the U.S. Bureau of Transportation Statistics Border Crossing/Entry Data, inbound persons over the US–Mexico and US–Canada borders (public domain). `npm test` includes `test/realism.test.mjs`, a five-second structural check of the references, the wave detector, the command line and the harness on both baselines (package-1 metrics on v2, package-2 rows on v3 through the run-on shim).

## Publish it

`dist/index.html` is the file to publish as a claude.ai Artifact. Publish it as it is: the host supplies the doctype, `<head>` and `<body>`, and runs the page in a sandboxed frame. The build keeps the page within that frame's rules:
- scripts load only from cdnjs.cloudflare.com and cdn.jsdelivr.net, and stylesheets only from Google Fonts;
- there are no fetch or XHR calls, dialogs, pop-ups or downloads;
- the file stays under 2 MB (the build fails above that), and shows and hides elements with the `hidden` attribute;
- `localStorage` holds only the theme, the speed and a dismissed demo banner, and every access is wrapped in try/catch.

To update a published artifact, rebuild and publish `dist/index.html` to the same artifact URL. Check `dist/preview.html` locally first: it is the same page inside a copy of the host skeleton.

## Data sources and licences

The page inlines ZDATA, built from the files in `data/` by `tools/zdata.mjs`:

| Data | Source | Licence and attribution |
|---|---|---|
| Map (`countries-110m.json`) | Natural Earth 110m admin-0 countries, as TopoJSON | Public domain |
| Monthly temperatures (`climate.json`) | NOAA PSL GHCN_CAMS 0.5° gridded 2 m air temperature, 1991–2020 normals; NOAA ETOPO1 relief for the elevation correction; NCEP/NCAR Reanalysis 1 for Antarctica. Weighted by GeoNames places of 15,000+ people. Built by `tools/climate/` | NOAA data, no restrictions; credit "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov". Weights: GeoNames, CC BY 4.0. Attribution line: "Temperature: NOAA PSL GHCN_CAMS 1991–2020 normals. Population weights: GeoNames (CC BY 4.0)." |
| Land borders (`borders.json`, built by `node tools/borders.mjs` from `data/raw/cities15000.txt`, `countryInfo.txt`, `ghcncams_elev.i16` and the 110m map) | For all 311 land border pairs: the population of GeoNames cities15000 within 50 km of each side (0 where there is none); the border's length on the Natural Earth 110m map; its 80th-percentile elevation from NOAA ETOPO1 and a terrain factor from it (the Darién Gap set to 0.2 by hand); and an openness class, curated with a reason for each (49 open: Schengen, the Common Travel Area, the Union State, India–Nepal, India–Bhutan and CA-4; 224 normal; 17 restricted, such as Poland–Belarus, Saudi Arabia–Yemen and Azerbaijan's borders; 21 closed, such as the Korean DMZ, the Himalaya, Armenia's borders and, since realism package 2, Finland–Russia, Russia–Ukraine, Belarus–Ukraine and Cambodia–Thailand) | Populations: GeoNames, CC BY 4.0 (https://www.geonames.org/). Lengths: Natural Earth, public domain. Elevation: NOAA ETOPO1, public domain. Classes: this project's own |
| US land-border volumes (`vol` on CAN–USA and MEX–USA in `borders.json`; totals, query and raw responses in `data/reference/bts-border-crossings.json` and `data/raw/bts-border-crossings.json`) | U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data, 2024: inbound personal-vehicle passengers, bus passengers, pedestrians and train passengers, per day (US–Mexico 499,594, US–Canada 126,772) | Public domain (U.S. federal government work) |
| International shares (`INTL_SHARE` in `tools/zdata.mjs`) | National statistics for 2019: BTS (USA), Statistics Canada, MLIT (Japan), Rosaviatsia, ANAC (Brazil), BITRE (Australia), Airports Authority of India. The Russian and Indian international/domestic splits have not yet been checked against the published tables | Facts, cited in the code |

The page credits these where a visitor can read them: the help popover ("?", "Shortcuts and data sources") has an "About the data" section naming Natural Earth, NOAA PSL (with NOAA's credit line), GeoNames (CC BY 4.0), the curated closed borders and estimated country and airport figures, and the validation references as test-only data. Realism package 2 adds the US land-border crossings (BTS Border Crossing/Entry Data 2024, public domain), the border elevation (NOAA ETOPO1, public domain) and the curated openness classes (SPEC §10.9). `data/airports.json` marks three mostly-domestic airports (`"domestic": true`: Buenos Aires AEP, São Paulo CGH, New York LGA), which the engine does not use to label international routes.

Nothing derived from OpenFlights or OpenStreetMap (both ODbL) is shipped: the realism study used OpenFlights routes only to validate the gravity network, and OpenStreetMap border-crossing counts only as a reference. Eurostat is not used: it has no crossing counts per pair of countries inside Schengen. Validation data never reaches the page: `data/reference/` (JHU CSSE COVID-19, CC BY 4.0; Wikipedia's 2009 H1N1 tables, CC BY-SA 4.0; Open-Meteo/ERA5 city normals, CC BY 4.0) and `data/raw/` (the climate pipeline's downloads, about 52 MB, plus a copy of the ERA5 city normals used to check it).

## Layout

| Path | What it is |
|---|---|
| `src/sim.js` | Simulation engine (UMD, no DOM). Exposes `ZSim`: world, sim, events, scenario codes and formatting helpers, including `nameOf` for running-text names ("the United States"). |
| `src/app.js` | The UI: SVG map, canvas flight arcs, timeline, panels, playback and keyboard controls. |
| `src/index.html`, `src/styles.css` | Page skeleton and styles. Every colour is a CSS token, with light and dark themes. |
| `build.mjs` | Inlines the CSS, ZDATA, sim.js and app.js into `dist/index.html`, and writes `dist/preview.html`. |
| `tools/zdata.mjs` | Builds ZDATA (version 3) from `data/`: countries (with a `the` flag for names that take the article, monthly temperatures and international shares), neighbours (minus overseas-territory borders), links, centroids, airports, land borders (populations near each side, class, length, terrain and, for the two US borders, volume) and closed borders. The engine builds the air network from the airports. |
| `tools/borders.mjs` | Builds `data/borders.json` (for every land border pair: populations near each side, length, elevation and terrain, openness class; the curated closed, restricted and open lists; the BTS volumes) and `data/reference/bts-border-crossings.json` from the files in `data/raw/` and the 110m map; `--check` verifies both shipped files. |
| `tools/smoke.mjs` | Headless browser smoke test. |
| `tools/calibrate.mjs`, `tools/pick-demo.mjs` | Calibration report (personalities, islands, origin, levers), and the seed scan that chose the demo (`--show SEED:DAY` prints a first frame). |
| `tools/realism.mjs`, `tools/realism-*.json` | The realism harness and its saved numbers: package 1's before and after (`realism-baseline.json`, `realism-after.json`, and `realism-v3.json` as published), package 2's before and after (`realism-v3-full.json`, `realism-v4.json`). |
| `tools/baseline-v2/`, `tools/baseline-v3/`, `tools/baseline-v4/` | The engine and ZDATA frozen before realism package 1, after it (the "before" of package 2) and after package 2 (the "before" of the next one). Never edited. |
| `tools/climate/` | The climate pipeline that builds `data/climate.json` (`fetch.sh`, `grid.py`, `build.mjs`, `validate.mjs`). |
| `tools/check-data.mjs`, `tools/proto-reference.mjs` | Sanity checks for `data/`, and the calibration prototype the engine was checked against (not shipped). |
| `data/` | Country attributes, airports and Natural Earth 110m TopoJSON (final), plus `climate.json` (monthly temperatures) and `borders.json` (land borders: populations, lengths, terrain, classes, closed borders and the US volumes). `data/reference/` and `data/raw/` hold validation data and downloads that never reach the page. |
| `test/` | `node --test` suites for the engine, the data, the border data, the realism harness and the build. |
| `dist/` | Build output: `index.html` (the artifact) and `preview.html` (local preview). |
| `shots/` | Screenshots written by the smoke test. |

## The model

1. Each country runs its own compartment model: susceptible S, bitten E1 and E2 (an Erlang-2 incubation), zombies Z, corpses C, removed X, and people in hiding R. One step is one day, split into sub-steps.
2. Bites scale with infectivity, urban density and the share of zombies in the crowd. Cold slows zombies, and the last survivors are the hardest to reach: once the crowd in the streets (people and zombies) is smaller than 30% of the population, encounters are counted against that 30%, so a thinning horde has to search and finds people more slowly. Each country's temperature follows 12 monthly normals (1991–2020) averaged over where its people live, so Russia and Canada are cold in winter but not all year.
   - **Fear.** People react to the attacks around them: fear follows a week's average of local attacks and fades over a month, wears down with fatigue the longer it lasts, and is stronger where people trust their government. It cuts contact by up to 30% (where the government has ordered a curfew, the larger of the two cuts applies; in a collapsed state fear protects half as much), and cuts air travel to and from frightened countries, and land arrivals into them, by up to 40%.
   - **Hiding.** Once zombies are more than 1 in 1,000 of the crowd, people start to shelter in hideouts, up to 2% of the population plus 8% of its rural share. Zombies find hideouts at 3% of the street bite rate, and hiders come out once zombies are fewer than 1 in 10,000. Hiders count as humans but never travel or fight; in a country that falls, they are who is left. They outlast the dead where the dead rot fast (a fallen country keeps about 2% of its people under Sprinter); Revenant's slow-rotting horde keeps finding them (about 0.1% by day 730).
3. Humans destroy zombies in proportion to civilian firepower, military strength and toughness, and they learn: a country's kill rate starts at 0.97 of the base and rises towards 1.35 as it destroys zombies (a population's worth for most of the gain), so learning matters mostly in long fights. Heat rots zombies, frost preserves them, and some of the dead get back up.
4. Small outbreaks are simulated with whole people, using seeded Poisson and binomial draws. Large ones switch to continuous flows, so there are no fractional "atto-zombies".
5. Bitten people fly on a gravity air network built from every pair of airports, by traffic and distance (about 20,000 routes; routes under one passenger a day are dropped). Each country sends its international share of airport traffic, from national statistics for the largest air markets. Zombies never board, but a bitten passenger can turn during the flight (3 h + 1 h per 800 km): a Sprinter passenger almost always lands as a zombie, a Lurker rarely does. Airport crews contain some of the zombies who walk off a plane, more in countries with good health systems that have been warned.
6. Bitten people and zombies also cross land borders and fixed links such as tunnels and bridges. How many cross depends on how many people live near each side of the border (towns within 50 km; an empty border, such as Finland–Norway or the Sahara, lets through only a trickle), and the flow is the same both ways, so a giant neighbour does not flood a small one.
   - Bitten people cross the US–Mexico and US–Canada borders in proportion to real crossing volumes (BTS 2024: the US–Mexico border carries about 3.9 times as many people as the US–Canada border), and other borders by that border-population measure times an openness class: free-movement areas such as Schengen ×2, restricted borders (17, such as Poland–Belarus, Saudi Arabia–Yemen or Azerbaijan's, closed to most passenger traffic since 2020) ×0.3.
   - Zombies wander: on borders with as many people near them, longer and lower borders let more through (the Darién Gap between Colombia and Panama very few).
   - Twenty-one closed or near-impassable borders, such as the Korean DMZ, the Himalaya, Armenia's borders, Russia–Ukraine and Cambodia–Thailand, let through 1–10% of the usual flow.
   - Frightened countries receive fewer bitten travellers. Refugees pour out of collapsed states. Overseas territories do not count as borders: French Guiana is drawn as part of France, but France does not border Brazil or Suriname.
7. Governments detect the outbreak with a hazard that depends on their health system, surveillance and the strain's stealth. Zombies walking off a plane are noticed at once: the country detects the outbreak that day. A global alert follows the first detection or the first zombie flight.
8. Each country moves through untouched, undetected, outbreak, martial law, collapsed, fallen and cleared. It grounds flights and seals borders after a lag that depends on how capable its government is and on the world's travel policy. A country falls when fewer than one in ten of its people are left in the open (people in hiding do not count), and is declared cleared after 14 days with no infection.
9. Health authorities isolate bitten people, and containment squads capture zombies, until their capacity saturates. The internal-cordons lever (Off, Hot zones once martial law is ordered, Nationwide once an outbreak is confirmed) seals infected districts: up to 60% fewer bitten people leave, zombies wander out less and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten.
10. The world falls when fewer than 10% of humans remain (people in hiding count as humans) or half of all countries have fallen ("The world fell. Day N."). A run is contained when no infection is left anywhere ("Contained", or "The dead are gone" if more than 1% of humans died first), and it is the long night when both sides still stand on day 730. The engine's final dispatch and the end card use the same words. Same seed plus same settings replays exactly.
