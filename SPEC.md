# Zed Atlas: build spec

Status: authoritative and current. This file states what the project is and does now. How it got here is in `SPEC-HISTORY.md` (§0.1).

---

## 0. How to read, files and ownership

### 0.1 How to read

- **The current-state rule.** This file states only the current state: every rule, formula, constant, parameter, hook, preset, schema, file, data source, licence and credit line; every API member, event type and text rule; every UI rule; every harness metric, row, target and status rule; the held-out rule, guard and exposure procedure; every test and smoke check with its criterion; every budget and how it is measured; every decision record; every known limit and open choice; and the current measured numbers that a decision needs. Where a number is a measurement, the text says so.
- **The history file.** `SPEC-HISTORY.md` holds, after a short header, the whole spec as it stood before the consolidation (the plan commit of package 5), byte for byte, and later packages append their own history after it. It is never edited. It holds the per-package designs and the alternatives considered, prototype evidence, the judge's scores, design reviews and amendment tables, calibration sweeps and ladders, old constant values, old demo seeds and old budgets, before/after tables, final reviews, past builder ownership and contracts, superseded rules and the record of specific reads and exposures. A citation into it reads "SPEC-HISTORY §x", where x is the old section number (for example SPEC-HISTORY §12.17).
- **Decision records.** Appendix A gives every decision that shaped the current rules: who decided, when, what changed, the evidence in brief, whether it was made after a failure was seen, and where the full record is in the history.
- **The section map.** Appendix C, in `SPEC-MAP.md` since package 7 (A25), maps every heading of the pre-consolidation spec to its current section, or to the history. Old citations §0–§8 keep their numbers ("§7 test 12", "the §7 set", "§3.1"); old §9–§13 no longer exist here, so an unconverted citation to them fails to resolve (§7.8).
- **No held-out value.** This file never gives a held-out result (SARS 2003 or mpox 2022 arrival order). It gives the held-out rule, the row ids and their (absent) targets; results are given only by pointer, to `REALISM_FILE` and to the history. Reading this file is therefore never an exposure (§7.5). Reading `SPEC-HISTORY.md` is.
- **Restating is not re-deciding.** Where an earlier text and the code disagreed, the consolidation states what the code does and lists the disagreement in Appendix B.

### 0.2 Files and ownership

Owners are roles. A package names its builders and gives each role's files to one builder; nobody edits another builder's files during a build round, and everyone may read everything.

| Role | Files |
|---|---|
| Engine | `src/sim.js` (the simulation engine, UMD), `tools/zdata.mjs` (ZDATA builder), `tools/identity.mjs` (identity scenarios, §7.3), `tools/bench.mjs` (paired speed bench, §7.7), `src/official.js` (the official-figures observer, §2.13, §3.8); tests `test/sim.test.mjs`, `test/sim-regions.test.mjs`, `test/zdata.test.mjs`, `test/identity.test.mjs`, `test/official.test.mjs`, `test/identity-official.test.mjs`, `test/knowledge.test.mjs`, fixtures `test/p3-fixture.mjs` (point countries and sea routes in memory) and `test/p4-fixture.mjs` (hand-made regions for Brazil and India) |
| Data | `data/countries.json`, `data/airports.json`, `data/countries-110m.json`, `data/country-ids.txt` (the 177 geometry keys), `data/climate.json`, `data/borders.json`, `data/sea.json`, `data/regions.json`; `data/reference/` (validation data, never shipped): `bts-border-crossings.json`, `climate-check.json`, `covid-first-cases.json`, `h1n1-first-cases.json`, and the two held-out references `sars-2003-first-onset.json` and `mpox-2022-first-cases.json`; `data/raw/` (downloads, git-ignored, never inlined); pipelines `tools/borders.mjs`, `tools/climate/` (`fetch.sh`, `grid.py`, `build.mjs`, `validate.mjs`), `tools/regions/` (`fetch.sh`, `requirements.txt`, `grid.py`, `build.py`, `build.mjs`, `curation.json`), `tools/heldout-refs.mjs`, `tools/check-data.mjs`; tests `test/data.test.mjs`, `test/borders.test.mjs`, `test/regions.test.mjs` |
| Harness | `tools/realism.mjs` (the realism harness, §7.4), `tools/calibrate.mjs` (calibration report), `tools/pick-demo.mjs` (demo seed scan), `tools/heldout-guard.mjs` (the held-out guard, §7.5), `tools/proto-reference.mjs` (package 1's calibration prototype, kept as it is); tests `test/realism.test.mjs`, `test/tail.test.mjs` |
| Page | `src/app.js` (UI), `src/styles.css`, `src/index.html` (fragment template), `build.mjs`, `tools/smoke.mjs` (headless smoke test, §7.6); test `test/build.test.mjs`; output `dist/index.html`, `dist/preview.html` |
| Spec | `SPEC.md`, `SPEC-MAP.md` (Appendices C and D), `SPEC-HISTORY.md`, `tools/spec-check.mjs`, `tools/spec-cite.mjs`, `tools/spec-ledger.json`, `tools/spec-cite-ledger.json`; test `test/spec.test.mjs` |
| Integration | `README.md`, `docs/`, `package.json`, the frozen artefacts of §0.3 |

Other repository facts:
- `package.json` scripts: `npm run build` runs `node build.mjs`; `npm test` runs every test file in parallel except §7 test 12 and P6-12, then `npm run test:perf` (the two alone, one file at a time, §7.2, A30); `npm run smoke` runs `node tools/smoke.mjs`; `npm run realism` runs `node tools/realism.mjs`. Dev dependencies: `d3-geo@3.1.1` (ESM), `topojson-client@3.1.0` (import it as `import topojson from "topojson-client"`; the default import works in Node 24) and `puppeteer-core` (smoke test).
- `data/countries.json` has 204 rows (177 geometry rows and 27 point rows) and `data/airports.json` 383 rows. Every airport `key` is valid, and every country with `airPaxM > 0` has at least one airport. Ukraine and Palestine have `airPaxM = 0`; so do Andorra, Liechtenstein, Monaco and San Marino.
- Antarctica (`010`) and Fr. S. Antarctic Lands (`260`) are **uninhabited**; the other 202 countries are inhabited.
- `shots/` holds smoke-test screenshots.

### 0.3 Frozen artefacts and held-out files

**Frozen engines** (each a `sim.js` with the `zdata.json` it ran on; never edited; the harness runs them with `--baseline`, `--baseline-v3` … `--baseline-v8`):

| Directory | The engine | Used as |
|---|---|---|
| `tools/baseline-v2/` | before realism package 1 (explicit `zdata.air` edge list) | package 1's "before" |
| `tools/baseline-v3/` | after package 1 | package 2's "before" |
| `tools/baseline-v4/` | after package 2 | package 3's "before"; P3-0 |
| `tools/baseline-v5/` | after package 3 | package 4's "before"; P4-0 (identity with regions off) |
| `tools/baseline-v6/` | after package 4 (`sim.js` sha256 `351b491d…`, ZDATA hash `e125cde4…`) | package 5's identity reference (§7.3) |
| `tools/baseline-v7/` | after package 5: `sim.js` is the final `src/sim.js` of package 5, `zdata.json` has ZDATA hash `e125cde4…` | the engine and ZDATA that `tools/realism-v7.json` measured (H-10) |
| `tools/baseline-v8/` | after package 9 (`sim.js` `8e56f9cd…`, ZDATA `e125cde4…`) | what `tools/realism-v8.json` measured (H-12); P6-0 |

**Frozen results files** (never edited): `tools/realism-baseline.json` and `tools/realism-after.json` (package 1's before and after), `tools/realism-v3.json`, `tools/realism-v3-full.json`, `tools/realism-v4.json`, `tools/realism-v4-full.json`, `tools/realism-v5.json`, `tools/realism-v6.json`, `tools/realism-v7.json`, `tools/realism-v8.json` (the current `REALISM_FILE`, §4.2), `tools/regions-v5.json` (package 4's guard-safe "before"), `tools/realism-p5-before.json`, `tools/realism-p5-after.json` and `tools/realism-p5-plan.json` (package 5's identity comparison, default metric list, no held-out row), `tools/official-p6.json` (package 6's `official` rows, §7.4), `tools/realism-p9-before.json`, `tools/realism-p9-after.json` and `tools/official-p9.json` (package 9's), `tools/heldout-ladder.json`. Also frozen: `tools/regions/curation.json` (with the data) and, once signed, `tools/spec-ledger.json`.

**Held-out files.** The two held-out references `data/reference/sars-2003-first-onset.json` and `data/reference/mpox-2022-first-cases.json`, and every file that stores held-out rows: `tools/realism-v4-full.json`, `tools/realism-v5.json`, `tools/realism-v6.json`, `tools/realism-v7.json`, `tools/realism-v8.json`, `tools/heldout-ladder.json`, the built page (`dist/index.html`, `dist/preview.html`, which carry the guide's held-out rows) and `SPEC-HISTORY.md`. Reading any of them is an exposure (§7.5); `tools/heldout-guard.mjs` refuses the first seven kinds to tuning tools.

---

## 1. Product

### 1.1 Concept and tone

**Zed Atlas** (the page `<title>` is exactly `Zed Atlas`) is a browser simulator of a fictional zombie virus spreading through 202 linked country models: the 175 countries the world map draws as shapes and 27 small countries drawn as dots. The 37 largest countries are split into 273 sub-national regions.
- You choose patient zero and a strain, then watch flights, land borders and sea crossings carry it around the world.
- You pull world-response levers mid-run and see the counterfactual as a ghost line.
- The page writes its own news front page: a generated headline, dispatches, and numbered story markers.
- A "How it works" guide explains the model with numbers read from the engine (§5.8).
- **Fog of war** (off by default) shows only what governments officially report, late and under-counted; the end card reveals the truth (§2.13, §5.9).

It is entertainment; the "virus" is imaginary. Text never names real news outlets or real organisations, and uses "health authorities" and "the army".

### 1.2 First 30 seconds (the page never opens empty)

1. On load, the app builds the world and runs the **demo scenario** `ZSim.DEMO` (Sprinter strain, patient zero Brazil `076`, seed 184) synchronously up to `DEMO.startDay` (20).
2. The first frame shows:
   - about 8–16 countries tinted,
   - the last 3 days of infected-flight arcs,
   - a generated headline,
   - a dispatch feed with roughly 10 items,
   - a demo banner over the map: **"Demo of a fictional outbreak. Click any country to start your own."** ("Tap" on a coarse pointer).
3. Unless `prefers-reduced-motion: reduce` is set, the demo **autoplays at speed 2 (5 days/s)**. The demo's world falls on day 108, and the end card then offers "Start your own". With reduced motion, the demo loads **paused** on `startDay` with Play focused.
4. Clicking a country opens its panel, whose start button starts an outbreak there with the strain on screen. The setup drawer offers the same thing with full controls.
5. If the URL hash holds a valid scenario code (§3.6), that scenario loads paused at day 0 instead of the demo.

---
## 2. Simulation model (sim.js)

A metapopulation model: one compartment model per pool (a country, or a region of a split country), coupled between countries by air (a gravity network), land borders, fixed links and sea routes, and inside a split country by road, domestic flights and walking zombies.
- Time step: 1 day, with local sub-steps.
- Every random draw comes from seeded mulberry32 streams (§2.11). There is no `Math.random` anywhere in sim.js.

### 2.1 Nodes and state

**Countries.** `world.n` = 204 with the shipped data: the 177 geometries of the 110m map (indices 0–176, the geometry order) and the 27 point countries (indices 177–203, §2.2.5). `inhabitedCount` is 202 and `ruleCount`, the inhabited countries that are not point countries ("mapped countries"), is 175.

**Nodes.** `N = n + nR`. Node k < n is country k; node n + r is region r (`nR` = 273 with the shipped data, §2.2.6). Every compartment lives in node arrays `S, E1, E2, Z, C, X, R: Float64Array(N)` with `mode: Uint8Array(N)`.
- For a one-pool country, node i is its pool. For a split country, node i is **not** a pool: it holds the sum of its regions plus its zombies in transit, written after every phase that moves people (seeding, local dynamics, domestic movement, international movement, the rounding after travel).
- `sim.state.S` … `sim.state.R` and `sim.state.mode` are `subarray(0, n)` views of the node arrays, so every national reader works on countries; `sim.rstate = {S, E1, E2, Z, C, X, R, mode}` holds `subarray(n, N)` views. `clone()` copies the buffers and rebuilds the views.
- With no regions (`nR` 0), or with the hook `regions: false`, every node k < n is a pool, the region nodes stay empty and `hist.rZ`/`rO` are null: the engine is then the package-3 engine exactly (P4-0).

| Array | Meaning |
|---|---|
| `S` | Susceptible humans in the open |
| `E1`, `E2` | Bitten and incubating. Two stages give an Erlang-2 incubation with mean `incubDays`. Bitten people are still human, still fight, and can travel. |
| `Z` | Active zombies. They walk across land and between regions, and never board aircraft or boats. |
| `C` | Corpses that may reanimate |
| `X` | Permanently removed: destroyed zombies, disposed corpses, isolated bitten people who were dealt with |
| `R` | People in hiding (§2.7.3). A float in both modes, like S. Hiders count as humans, never travel, never fight, and are outside the mixing pool. |

Derived quantities, per node:
- `H = S + E1 + E2 + R` (humans); `Hopen = S + E1 + E2` (humans in the open);
- `P = Hopen + Z` (the mixing pool); `Pd = max(P, DENS_FLOOR·pop0)` (the encounter denominator);
- `M = E1 + E2 + Z + C` (outbreak mass; R is not mass); `D = C + X` (dead).

Per-node totals `S+E1+E2+Z+C+X+R` are conserved by local dynamics. Movement moves only E1, E2 and Z between nodes (plus those held on the tarmac or rotting on a walk, who go to X), so the **world** total is exactly conserved.

Other per-country state (`sim.state`, Int16 stamps are −1 until set):
- `mode`: 1 = discrete (integer), 0 = continuous. Every node starts in mode 1. A split country's national mode is 1 exactly when all its regions are discrete.
- `status` (§2.6.1), `flags` (`ZSim.FLAG`: `AIR_CLOSED` 1, `BORDER_CLOSED` 2, `AIR_FORCED` 4, `BORDER_FORCED` 8, `DENYING` 16).
- Day stamps: `firstDay`, `detectDay`, `announceDay`, `lockDay`, `collapseDay`, `fallDay`, `airDay`, `borderDay`.
- Lineage: `source` (the country index that infected it, or −1), `via` (an index into `ZSim.VIA`: 0 none, 1 origin, 2 air, 3 land, 4 link, 5 sea), `viaFromAirport` and `viaToAirport` (airport indices, −1 when not by air).
- Private, top-level typed arrays copied by `clone()`: the response timers `_airAt`, `_borderAt`, `_lockAt` (scheduled day or −1) and `_lowDays`; `_annAt` (the planned announcement day, −1 when none is pending); the event once-flags `_hideEp` (0 idle, 1 release flagged today, 2 event sent), `_relR` (hiders before the release), `_fearSent`, `_learnSent`, `_lastR`; and the latest (re)arrival day used for detection lags. No per-country state may live in a Set, Map, plain array or shared object.

Per-region state: `sim.rFirstDay` (the first day with outbreak mass, transit excluded), `sim.rOverDay` (the first day its open people fall below `REG_OVERRUN`·pop0_r: overrun), `sim.rFallDay` (the first day they fall below `FALL_FRAC`·pop0_r) (Int16Array(nR), −1 until set) and `sim.rVia` (Uint8Array(nR), an index into `ZSim.VIA`, which adds 6 `road`, 7 `domestic air` and 8 `walkers`) (§2.9). Zombies walking between regions sit in a transit ring `sim._trZ` (Float64Array(nR·(REG_DELAY_MAX+1))) with per-country totals `sim._trN`; they count in the country's Z and M (detection, martial law, collapse, CLEARED, history, world zombies) and in `massError`, and in no region. When a run ends or `maxDays` comes, they stay in transit.

Behaviour, per country (`sim.behaviour = {A, D, F, fatigue, learn, K, cordon}`, Float64Array(n) each, live and read-only for callers; §2.7.4–§2.7.6). Initial values: `fatigue` 1, `learn` `LEARN_START` for inhabited countries (1 for uninhabited), everything else 0.

Cumulative counters: `sim.landFlowE` (Float64Array(landFrom[n])) and `sim.seaFlowE` (Float64Array(seaFrom[n])) add up the bitten people (E1+E2) moved along each land or link edge, and each sea edge, since day 0 (zombies are not counted).

Global state: `globalAlertDay` (−1 until set), the milestone flags, the crossover flag, `_hidingSent` (0 or 1) and the first-announcement flag `_anyDetected`.

### 2.2 World construction

`ZSim.createWorld(zdata)` validates the data and precomputes everything below (§3.2 lists the fields). With the shipped data it takes 35–36 ms cold and must stay under 40 ms (§7.7).

#### 2.2.1 Constant factors and climate

Per inhabited country (uninhabited countries get 0):
```
u     = urbanPct/100
dens  = pop / max(areaKm2, 1)
c_i   = clamp((0.55 + 0.9u) · (dens/60)^0.12, CROWD_MIN, CROWD_MAX)    // contact rate (Bangladesh 1.32, Canada 0.93)
q_i   = 0.3 + 0.7(1 − u)                                              // heterogeneity: the last survivors are hardest to reach
G_i   = ln(1 + gunsPer100/10) / ln(13)                                // civilian firepower, 0..~1 (USA 1.0)
reach_i = min(1, 300 / sqrt(areaKm2/π))                               // share near a border; 1 for every point country
amp_i = clamp(0.28·|capital.lat| − 2, 0, 16) · (island ? 0.5 : 1)      // seasonal amplitude, °C (fallback climate only)
g_i = govIndex, H_i = healthIndex, mil_i = milIndex, pop0_i = pop (0 if uninhabited)
hideCap_i = pop0_i · (HIDE_BASE + HIDE_RURAL · (1 − u))                // hideout capacity (§2.7.3)
```
Crowding `c`, heterogeneity `q`, containment capacity and every factor above are national; regions read them from their country (§2.7.1).

**Temperature** on sim day *t*:
- `doy = (startDoy + t) mod 365`, where `startDoy` is the day of the year of the 1st of `startMonth`.
- `T_i(t)` interpolates the country's 12 monthly means `tMonthly_i` (ZDATA, from `data/climate.json`) linearly between mid-months. Month *m*'s mean sits on its middle day, `MONTH_MID[m] = (MONTH_START[m] + MONTH_START[m+1])/2`, measured at `doy + 0.5`; the stretch from mid-December to mid-January wraps the year, so `T` is continuous every day of the year.
- A country without `tMonthly` falls back to `tempC_i − amp_i · sign(capital.lat) · cos(2π(doy − 15)/365)` (coldest in mid-January in the north). With the shipped data every country has monthly values.
- A region has its own 12 monthly means (`world.rTM`, §2.2.6), interpolated the same way; `world.rTempAt(r, doy)` gives them, `world.tempAt(i, doy)` the country's, and `explain(key).T` reports the country's.

#### 2.2.2 The air network

`createWorld` builds the network from the airports; ZDATA carries no edge list.
- **Daily international departures:** `D_i = 1e6 · airPaxM_i / 730 · intlShare_i` (`world.airDaily`). `intlShare_i`, the share of airport passengers who are international, comes from national statistics where ZDATA has one (`countries[i].intlShare`, from `INTL_SHARE` in `tools/zdata.mjs`: USA 0.13, Canada 0.43, Japan 0.33, Russia 0.30, Brazil 0.11, Australia 0.25, India 0.20), and from `1/(1 + (areaKm2/1.5e6)^0.8)` elsewhere (about 1.0 for every small country).
- **Airport pair weight:** `K_pq = paxM_p·paxM_q/(d_pq + AIR_D0_KM)`, with `d` the haversine km (R = 6371). `K_ij = Σ K_pq` over airports *p* in *i* and *q* in *j*.
- **Every pair** of flying countries (inhabited, `airPaxM > 0`, at least one airport) is a candidate edge. `perDay_ij = D_i · K_ij / Σ_k K_ik`. Edges carrying fewer than `AIR_MIN_PER_DAY` passengers a day are dropped and `perDay` is renormalised over the kept edges, so each source still sends exactly `D_i`. A flying country left with no inbound edge keeps its largest one (none is, with the shipped data). `perDay` is rounded to 0.001, so the network is the same in every browser.
- Each edge carries its largest airport pair (p, q) as `fromAirport`/`toAirport` and that pair's great-circle `km` (an integer). Airports marked `domestic: true` (Buenos Aires AEP, São Paulo CGH, New York LGA) label an edge only when the country has no other airport; they still count towards `K_ij`.
- CSR order: source ascending, then `perDay` descending (ties: larger `K_ij`, then lower index). `top5Air` holds each country's five largest partners by `perDay` (−1 padded).
- The shipped data give 23,861 edges; every flying point country has inbound edges.
- An explicit `zdata.air` edge list `[{from, to, perDay, km, fromAirport, toAirport}]` (the format before realism package 1) is honoured as given; `tools/baseline-v2/` uses it.
- Split countries split each route touching them by airport group (§2.2.6).

#### 2.2.3 Land borders, volumes, closed borders and links

- **Edges.** Land edges come from `neighbors`, link edges from `links` (§4.1); both include inhabited countries only. Overseas-territory borders are not neighbours (§4.1 step 4), so a South American outbreak cannot walk into France. Sea routes are not land edges.
- **Degree.** For a polygon (mapped or uninhabited-geometry) country, `deg_i` counts only its land and link edges to other polygon countries; for a point country, all its edges. Adding the small countries therefore changes no existing edge.
- **Border population.** `B_ij`, the people near *i*'s side of its border with *j*, from ZDATA `borders` (`data/borders.json`: GeoNames places of 15,000+ within 50 km of the shared border; for a point country, all its places on its own side): `B_ij = min(pop0_i, borderScale · max(BORDER_POP_FLOOR, pop_ij))`. A pair with 0 on a side (42 pairs are empty on both sides), or missing from `borders`, gets the floor. Only a ZDATA with no border data at all falls back to `estB_i = reach_i · pop0_i / deg_i`. `borderScale` (11.258 with the shipped data) is the geometric median of `estB/pop_ij` over the border sides with a town, computed over edges between two polygon countries only.
- **Symmetric capacity.** A person in *i* crosses to *j* at `share_ij = min(B_ij, B_ji) / pop0_i` per day (before `LAND_E` or `LAND_Z`), so the daily capacity is the same both ways. Links use `share_ij = reach_i / deg_i`. `world.landShare`, `world.landMult` and `world.landB` hold `share_ij`, `mult_ij` and `B_ij` per edge; on every land edge `B_ij ≤ pop0_i` and `share_ij ≤ 1`.
- **Closed borders.** ZDATA `closedBorders` (`data/borders.json` `closed`: 21 pairs, each with its reason) multiply every land crossing of the pair, bitten and zombie, by `mult_ij`: the Korean DMZ 0.01; China–India, Bhutan–China, Afghanistan–China, India–Pakistan, North Korea–Russia, Armenia–Turkey, Armenia–Azerbaijan, Algeria–Morocco, Israel–Lebanon, Israel–Syria, Guyana–Venezuela, Finland–Russia, Russia–Ukraine, Belarus–Ukraine and Cambodia–Thailand 0.05; China–North Korea, China–Nepal, China–Pakistan, China–Tajikistan and Eritrea–Ethiopia 0.1. Every other edge has `mult_ij = 1`.
- **Bitten volumes** (`world.landShareE`). For each land edge *e* from *i* to *j*, `Bmin = min(B_ij, B_ji)` and `base_e = Bmin · mult_ij`. With `PROXY_K = exp(mean over data pairs (unordered) of ln(vol / Bmin))` (`world.proxyK`, 5.378e-3 with the shipped data; 1 without data pairs):
  ```
  W_e = vol_ij / PROXY_K                  if the pair has vol (CAN–USA, MEX–USA: BTS 2024 persons a day)
      = base_e · CLASS_E[cls]             otherwise; CLASS_E = {open: CLASS_OPEN, normal: 1, restricted: CLASS_RESTRICTED, closed: 1}
  landShareE[e] = W_e / pop0_i
  ```
  The closed multiplier is already in `base_e`. `landShareE` may exceed 1 (at most `CLASS_OPEN` on proxy pairs); the ≤ 1 rule applies to `landShare` only.
- **Zombie flow** (`world.landShareZ`): `LZ_e = clamp(sqrt(lenKm / LEN_REF_KM), LEN_MIN, LEN_MAX) · terrain`; `zLenNorm = Σ base_e / Σ base_e·LZ_e` over land edges (`world.zLenNorm`, 0.691 with the shipped data); `landShareZ[e] = base_e / pop0_i · LZ_e · zLenNorm`. Total zombie land coupling stays Σ base_e.
- **Links** (tunnels, bridges, ferries listed as links): `landShareE = landShareZ = landShare·landMult`.
- **Symmetry:** `pop0_i·landShareE[i→j] = pop0_j·landShareE[j→i]`, and the same for Z.
- `borderScale`, `proxyK` and `zLenNorm` are computed over edges between two polygon countries only; point edges use them but do not set them. A point country's land side is capped at its population, so in practice all its people live near the border.
- Other per-edge fields: `landClass` (0 normal, 1 open, 2 restricted, 3 closed), `landVolume` (persons a day, 0 without data), `landLenKm` and `landTerrain` (0 and 1 on links and on pairs without the fields), `landIsLink`.
- **Fallbacks:** a pair without `cls` is normal; a pair without `lenKm` or `terrain` has `LZ = 1`; a pair missing from `borders` gets the floor on both sides, normal, `LZ = 1`; no data pairs gives `PROXY_K = 1`; a ZDATA without any of the class, length, terrain and volume fields gives `landShareE = landShareZ = landShare·landMult` (`zLenNorm = 1`); a ZDATA with no border data at all uses the reach-based estimate.
- With the shipped data there are 319 land pairs: 53 open (106 directed edges), 228 normal, 17 restricted (34 directed edges) and 21 closed (42 directed edges); the data's classes are in §4.3.

#### 2.2.4 Sea routes

A third kind of edge, from ZDATA `sea` (`data/sea.json`, 41 routes: 25 ferry corridors and 16 boat routes, 12 of them one-way). Only bitten people use them (§2.8.5).
- `seaFrom` Int32Array(n+1) (CSR, both directions of every route, each source's edges sorted by destination index), `seaTo`, `seaKind` (0 ferry, 1 boat) and `seaRoute` (the index into `zdata.sea`).
- `seaVol[e]` (Float64Array): persons a day in direction *e* outside an exodus: the route's `vol` entry for that direction; `null` gives `SEA_FERRY_VOL` or `SEA_BOAT_VOL` by kind; `0` (an undocumented direction) gives 0.
- `seaShareE[e] = seaVol[e] / proxyK / pop0_i`, the per-person daily factor before `LAND_E`, on the US land data's scale.
- `seaExShareE[e] = max(seaVol[e], SEA_BOAT_VOL) · SEA_EXODUS / proxyK / pop0_i`, the factor when the source's government is down. It applies to every directed edge, documented or not: anyone may flee a collapsed state by boat.
- Validation: both ends inhabited and distinct, a known `kind`, no duplicate pair, each `vol` entry `null` or a finite number ≥ 0, a ferry with both entries non-zero. A ZDATA without `sea` gives empty arrays; a row without `vol` counts as `[null, null]`.
- No route touches New Zealand or Iceland. Sea routes never trigger a border closure and do not count in `deg_i`.
- **Scale.** A flat ferry (2,000 a day) carries about half of a median land border's capacity between two big countries. From a collapsed state every route carries at least `SEA_BOAT_VOL × SEA_EXODUS` = 2,000 a day, and `SEA_EXODUS` times its normal traffic when that is larger (20,000 on a flat ferry), the order of the 1991 Albanian and 1980 Mariel exoduses.

The routes (persons a day, by departure side; "flat" = the stand-in; † = a sourced volume marked `estimate: true`, not re-checked against a published release):

| Pair | Kind | Name | Volume |
|---|---|---|---|
| ALB–ITA | ferry | Strait of Otranto | flat both ways |
| ARE–IRN | ferry | Strait of Hormuz | flat both ways |
| AUS–IDN | boat | Timor Sea: asylum boats | IDN 0.5 |
| AUS–PNG | boat | Torres Strait | 75 each way |
| BHS–HTI | boat | Windward Passage to the Bahamas | HTI 8 |
| BHS–USA | ferry | Straits of Florida | 167 each way |
| CHN–KOR | ferry | Yellow Sea | flat both ways |
| CHN–TWN | ferry | Taiwan Strait | flat both ways |
| COM–MDG | boat | Mozambique Channel | flat both ways |
| COM–TZA | boat | Comoros – Dar es Salaam | flat both ways |
| CUB–USA | boat | Florida Straits | CUB 3 † |
| CYP–LBN | boat | Lebanon – Cyprus | LBN 7 † |
| DEU–SWE | ferry | Baltic: Germany – Sweden | flat both ways |
| DJI–YEM | boat | Bab-el-Mandeb | DJI 55, YEM 10 † |
| DNK–NOR | ferry | Skagerrak | flat both ways |
| DOM–PRI | ferry | Mona Passage | flat both ways |
| DZA–ESP | ferry | Western Mediterranean | flat both ways |
| EGY–JOR | ferry | Gulf of Aqaba | flat both ways |
| EGY–SAU | ferry | Red Sea: Safaga – Duba | flat both ways |
| ESH–ESP | boat | Laayoune and Dakhla – Canary Islands | ESH 25 |
| ESP–MRT | boat | Nouadhibou – Canary Islands | MRT 68 |
| ESP–SEN | boat | Senegal – Canary Islands | SEN 25 |
| EST–SWE | ferry | Baltic: Tallinn – Stockholm | flat both ways |
| FIN–SWE | ferry, `alsoLand` | Baltic: Turku and Helsinki – Stockholm | flat both ways |
| GBR–NLD | ferry | North Sea | flat both ways |
| GRC–ITA | ferry | Ionian and Adriatic | flat both ways |
| GRC–LBY | boat | Tobruk – Crete | LBY 13 |
| GRC–TUR | ferry, `alsoLand` | Aegean | flat both ways |
| HTI–JAM | boat | Jamaica Channel | HTI 0.5 |
| IDN–MYS | ferry, `alsoLand` | Strait of Malacca | flat both ways |
| IDN–SGP | ferry | Singapore Strait | 6,000 each way |
| IND–LKA | ferry | Palk Strait | 20 each way † |
| ITA–LBY | boat | Central Mediterranean | LBY 100 |
| ITA–MLT | ferry | Strait of Sicily: Pozzallo – Valletta | 480 each way |
| ITA–TUN | ferry | Strait of Sicily: Tunis – Palermo | flat both ways |
| JPN–KOR | ferry | Korea Strait | flat both ways |
| LBY–MLT | boat | Libya – Malta | LBY 0.65 |
| MYS–PHL | ferry | Sulu Sea | flat both ways |
| POL–SWE | ferry | Baltic: Poland – Sweden | flat both ways |
| SAU–SDN | ferry | Red Sea: Port Sudan – Jeddah | flat both ways |
| SOM–YEM | boat | Gulf of Aden | SOM 110 † |

DOM–PRI's flat stand-in overstates that ferry about 15-fold. Each route's ports (`portA`, `portB`, `[lon, lat]`), port names, sources and the document behind each number (`volSource`) are in `data/sea.json` (§4.3, §4.4).

#### 2.2.5 Small (point) countries

- **The rule:** every UN member state, and both Chinese special administrative regions, that Natural Earth's 1:110m map does not draw and that has at least 30,000 people (World Bank 2025). That is 27 countries: Andorra, Antigua and Barbuda, Bahrain, Barbados, Cabo Verde, Comoros, Dominica, Kiribati, Grenada, Hong Kong, Liechtenstein, Macao, the Maldives, Malta, Mauritius, Monaco, Micronesia, the Marshall Islands, Saint Kitts and Nevis, Saint Lucia, Saint Vincent and the Grenadines, San Marino, São Tomé and Príncipe, Seychelles, Singapore, Tonga and Samoa. Left out: Palau, Nauru and Tuvalu (too small), the Holy See (an observer) and non-sovereign territories.
- They are rows of `data/countries.json` with `point: true`, at indices 177–203 in key order, with their own data, climate, airports, land borders (8 pairs) and links (Hong Kong–Macao, Malaysia–Singapore, Bahrain–Saudi Arabia), drawn as dots (§5.4). `world.point` (Uint8Array) marks them; a point country must have a capital with a finite lat and lon (`createWorld` throws otherwise), and its centroid is its capital.
- Andorra, Liechtenstein, Monaco and San Marino have no airport and `airPaxM` 0. Singapore's SIN, Hong Kong's HKG and Bahrain's BAH belong to them (the parents' `airPaxM` exclude them).
- They are real countries in every rule except the world-falls rule and the counts compared across the mapped set (§2.10): `ruleCount` counts the 175 mapped countries.
- **Words:** in running text they are "small countries" (Hong Kong and Macao included) or "the 27 small countries drawn as dots"; in code, point countries. The other 175 inhabited countries are "mapped countries", "the countries drawn as shapes" or "on the map". The words "larger countries" appear nowhere in the app or the guide: the mapped set is defined by map coverage, not size (it includes the Falklands and leaves out Hong Kong).
- **Rankings** of shares count only countries of 1M+ people (`fastestFall`, `holdout`, the leaderboard).

#### 2.2.6 Regions and airport groups

**Split countries.** A country is split when it is mapped (not `point`), inhabited, and `(areaKm2 ≥ 1e6 && pop ≥ 1e6) || pop ≥ 8e7`. With the shipped rows that is 37 countries: AGO ARG AUS BGD BOL BRA CAN CHN COD COL DEU DZA EGY ETH IDN IND IRN JPN KAZ LBY MEX MLI MNG MRT NER NGA PAK PER PHL RUS SAU SDN TCD TUR USA VNM ZAF. Eight of them are under 1M km² and are split by the 80M rule (BGD, DEU, JPN, NGA, PAK, PHL, TUR, VNM): a pool of 80M people spans metropolitan areas hundreds of kilometres apart. The rule lives in `tools/regions/build.py`; the engine splits whatever ZDATA `regions` names (a country with fewer than 2 regions is not split). With the shipped data there are 273 regions, 4–20 per country (at most 24 per country and 300 in all), each a group of Natural Earth admin-1 units (§4.4).

**Region arrays** (`createWorld`, from ZDATA `regions`, §4.1):
- `nR`, `N`, `split` (Uint8Array(n)), `splitCount`, `rFirst` (Int32Array(n+1); the regions of country i are `rFirst[i]…rFirst[i+1]−1`, empty for one-pool countries), `rCountry` (Int32Array(nR)), `nodeCountry` (Int32Array(N)).
- Per region: `rName`, `rId` (Arrays; the id is the anchor unit's NE `adm1_code`), `rPop0`, `rArea`, `rUrban`, `rLat`, `rLon`, `rHideCap` (`pop0_r·(HIDE_BASE + HIDE_RURAL·(1 − u_r))`, rescaled so the regions sum to the country's `hideCap`), `rTM` (nR·12), `rAirW` (share of the country's non-virtual airport paxM; the population share when the country has none), `rAirAcc` (`a_r = REG_AIR_MIX + (1 − REG_AIR_MIX)·rAirW_r·pop0_i/pop0_r`, population-weighted mean 1), `rAirIn` (`REG_AIR_IN_MIX·pop0_r/pop0_i + (1 − REG_AIR_IN_MIX)·rAirW_r`): Float64Array(nR); `rCapital`, `rThe` (1 when the name takes "the" in running text): Uint8Array(nR). `rAirW`, `rAirAcc` and `rAirIn` are country-level summaries; air flows use the route blocks below.
- **Regions are sorted** by population, descending, within their country; region 0 is the most populous.
- **Internal edges**, CSR by source region (`riFrom` Int32Array(nR+1), `riTo`, and per edge):
  - `riG` (bitten by road, per person per day before daily factors) = `LAND_E · REG_OPEN_E · min(B_rs, B_sr) / pop0_r`, with B the band populations (people within 50 km of the shared boundary);
  - `riZ` (walkers, per zombie per day before daily factors) = `LAND_Z · REG_WALK · min(B_rs, B_sr) / pop0_r`, × `LINK_Z_MULT` on a strait pair;
  - `riA` (domestic air, per person per day before daily factors) = `REG_DOM_AIR · Ddom_i · K_rs / W_i / pop0_r`, with `Ddom_i = 1e6 · airPaxM_i · (1 − intlShare_i) / 730`, `K_rs = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM)` over airports p in r and q in s, and `W_i` the same sum over every ordered pair p ≠ q of the country's airports (pairs inside one region count in W and carry nobody between regions);
  - `riKm` (great-circle km between the centroids), `riD` = clamp(round(riKm / REG_WALK_KMD), 1, REG_DELAY_MAX) days;
  - an edge exists when any of riG, riZ, riA is > 0.
- **International attachments**, CSR by national edge: land and link edges `lrFrom`, `lrReg`, `lrF` (f, summing to 1 per edge: the region's share of the people within 50 km of that border plus 1,000 per border km; the region nearest the neighbour's centroid when there is no raster contact; links attach to the region nearest the partner's centroid), `lrB` (`b = f·pop0_i/pop0_r`); sea edges `srFrom`, `srReg` (the port region; f = 1, b = pop0_i/pop0_r). A land edge with no border rows attaches to every region by population (f = pop0_r/pop0_i, b = 1), and a sea edge with no port row to region 0; the shipped data use neither.
- **Default patient-zero region** `rDefault` (Int32Array(n), a global region index; −1 for a one-pool country): the region holding the country's busiest airport (largest `paxM`; an airport marked `domestic` counts only when the country has no other; ties go to the earlier region; region 0 when no region lists an airport). It is region 0 in 22 of the 37 split countries (Appendix A3).
- **Airport groups and route blocks.** A split country's airport groups are its regions that list an airport (`agFrom` Int32Array(n+1), `agReg`; `rGroup[r]` is a region's index among them, −1 without an airport); a one-pool country is one group; a split country none of whose regions lists an airport makes every region a group with population shares. Every air edge e touching a split country carries a block `arW` (offset `arOff[e]`): the share `s_ab = K_ab / Σ K` of the route's gravity weight between source group a and destination group b, `K_ab = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM)` over the airports p of a and q of b, with row sums `adW` (`adOff`; `w_ea`, the departure share of group a) and column sums `aaW` (`aaOff`; `v_eb`, the arrival share of group b), and the busiest airport pair of each cell (`arP`, `arQ`; airports with international flights preferred). The reverse edge uses the transposed block. A route touching a split country that carries fewer than `AIR_MINOR_PER_DAY` = 50 travellers a day is minor (`aMinor`, Uint8Array per air edge) and moves its continuous flows by its country's volume-weighted mean minor-route shares (`adBar`, `aaBar`); this is a cost device, not a model constant (`ZSim._internal.AIR_MINOR_PER_DAY`). ZDATA is unchanged by the blocks: `createWorld` computes them.
- **Debit bound.** `createWorld` computes, for every region, the worst-case daily share of its bitten people and of its zombies that domestic and international movement can debit, with every daily factor at its maximum (mobility 1, cold 1, no fear, no cordon, open borders, `REFUGEE_MULT` on road and land, the exodus share on sea): bitten `Σ riG·REFUGEE_MULT + Σ riA + a_r·Σ_e airPerDay_e/pop0_i + Σ_land LAND_E·REFUGEE_MULT·landShareE_e·b_er + Σ_sea LAND_E·max(seaShareE_e, seaExShareE_e)·b_er`; zombies `Σ riZ + Σ_land LAND_Z·landShareZ_e·(link ? LINK_Z_MULT : 1)·b_er`. `world.rDebitMax = {bitten, zombies, rBitten, rZombies}` reports both maxima and where they occur (0.178 and 0.429, both Yukon, with the shipped data).
- **Validation.** `createWorld` throws with a clear message on unsorted region rows, an unknown country or airport, a split country with one region, region people not summing to the country row within 0.5 person, a region with no way in (no internal edge into it, no international land or link attachment, no sea route and no airport), or a worst-case debit share ≥ 0.5.
- **What is regional and what stays national.** Regional: compartments, monthly temperature (cold, rot), `pop0` (the density floor), hideout capacity and airport weight. National, on the country's sums (walkers in transit count in its Z): the detection hazard (Z + 0.1E, transit included); denial, leaks, imported cases and announcements; airport and border closures; martial law and collapse on the country's Z/P; rebuild; FALLEN when the country's open people fall below `FALL_FRAC`·pop0 (a region holding more than a tenth of the people keeps its country standing); CLEARED after `CLEAR_DAYS` sweeps with the country's M = 0 (transit included); the world-falls rule; fear; learning; hiding events; cordons; crowding `c`, heterogeneity `q` and containment capacity; every event except the region events. **Levers on regions:** `travelPolicy` acts through the national triggers; an airport closure or a forced-closed override grounds international and domestic flights, and a forced-open override reopens both; a border closure acts on international land edges only (there is no internal border); martial law multiplies road movement by `REG_LOCK`; cordons multiply road and domestic-air movement by (1 − cordon) and walkers by (1 − `CORDON_ZOMBIE`·cordon), and β and κ in every region; Hot zones and Nationwide keep their national trigger. `sim.setOverride(key, …)` takes a country key.
- **Regions change no national edge or volume:** the air network, land and sea shares, `borderScale`, `proxyK` and `zLenNorm` are computed exactly as without regions.
- **Naming.** In the engine API and in visible text, "region" means a sub-national region only. Continents keep `world.region` (Int16Array, the UN region of each country) and `world.regionNames`, and are called "continents" in text.

### 2.3 Parameters and constants

**User parameters** (`ZSim.PARAM_META`, 14 entries in this order; the order is also the scenario-code digit order). Every slider snaps to its explicit `steps` array, and every preset value is a member of that array. Each entry is `{key, label, group: 'strain'|'response'|'scenario', advanced, unit, steps, labels?, decimals, help}`.

| key | label | group | unit | default (Shambler) | steps | help (one line) |
|---|---|---|---|---|---|---|
| `beta0` | Infectivity | strain | bites per zombie per day | 0.55 | 0.20…1.50 by 0.05 (27) | How many successful attacks a zombie makes per day in a crowd of humans. |
| `incubDays` | Incubation | strain | days | 1 | 0.05, 0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14 | Average time from bite to turning. Longer means bitten people travel further. |
| `toughness` | Toughness | strain | × | 1.0 | 0.5…2.0 by 0.1 (16) | How hard a zombie is to put down. Divides human fighting power. |
| `halfLife` | Rot half-life | strain | days | 120 | 14, 21, 30, 45, 60, 90, 120, 150, 200, 250, 300, 365 | How long a zombie lasts at 15 °C. Heat rots them faster and frost preserves them. |
| `coldTol` | Cold tolerance | strain | 0–1 | 0.2 | 0…1 by 0.1 | At 0 zombies freeze nearly solid below 0 °C; at 1 cold doesn't matter. |
| `stealth` | Stealth | strain | 0–1 | 0.2 | 0…1 by 0.1 | Hides bites from health authorities and airport screening. |
| `mobility` | Roaming *(advanced)* | strain | 0–1 | 0.5 | 0…1 by 0.1 | How readily zombies wander across land borders. |
| `lethality` | Lethality *(advanced)* | strain | share | 0.15 | 0…0.5 by 0.05 | Share of attacks that kill outright instead of infecting. |
| `reanim` | Reanimation *(advanced)* | strain | per day | 0.02 | 0, 0.01, 0.02, 0.03, 0.05, 0.08, 0.1, 0.15, 0.2 | How fast the dead rise again. |
| `surveillance` | Surveillance | response | × | 1 | 0.25, 0.35, 0.5, 0.7, 1, 1.4, 2, 2.8, 4 | How quickly health authorities notice an outbreak. |
| `military` | Military response | response | × | 1 | 0.5…2.0 by 0.1 | Strength of armed response and of the capacity to contain small outbreaks. |
| `travelPolicy` | Travel policy | response | level | 1 | 0, 1, 2, 3 = Lax, Measured, Aggressive, Fortress | When governments ground flights and seal borders. |
| `cordons` | Internal cordons | response | level | 0 | 0, 1, 2 = Off, Hot zones, Nationwide | Seal infected districts once an outbreak is confirmed: fewer bitten people leave and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten. |
| `startMonth` | Start month | scenario | month | 3 | 1…12 (month names) | Seasons matter: winter slows zombies in the north. |

- Strain parameters take effect when a run is created. Response parameters (`surveillance`, `military`, `travelPolicy`, `cordons`) can change mid-run through `sim.setParams` (§3.3). `clampParams` merges params over `DEFAULT_PARAMS`, clamps each META key to its range (a non-finite value becomes the default) and rounds `travelPolicy` and `cordons`.
- **`ZSim.DEFAULT_PARAMS`** (25 keys, frozen) = Shambler's strain parameters, `surveillance 1, military 1, travelPolicy 1, cordons 0, startMonth 3`, plus the **hidden hooks**, which are not in `PARAM_META`, not encoded in scenario codes, and never set by the app:

| Hook | Default | Normalised | Effect when changed |
|---|---|---|---|
| `maxDays` | 730 | number | the last day; `survived` on that day (§2.10) |
| `substeps` | 0 | number | 0 = automatic sub-step count (§2.7.1), otherwise that count |
| `travel` | true | `x !== false` | false skips all movement, domestic and international |
| `responses` | true | `x !== false` | false: `resp`, `r`, κ and σ are 0 and no policy transition happens except FALLEN and CLEARED; no cordons, alerts, screening, tarmac containment or imported-case checks |
| `runOn` | false | `x === true` | keep running past the outcome to `maxDays` (§2.10) |
| `denial` | true | `x !== false` | false announces at detection (§2.6.2) |
| `imports` | true | `x !== false` | false skips the imported-case checks |
| `sea` | true | `x !== false` | false skips sea routes and the `exodus` event |
| `regions` | true | `x !== false` | false: every country one pool; the world ignores `regions` (identical to the package-3 engine) |
| `intl` | true | `x !== false` | false: no international movement of any kind; domestic movement continues |
| `ownFigures` | true | `x !== false` | false: martial law and Cleared read the truth (§2.13; v7's engine) |

**Internal constants** (`ZSim.CONSTANTS`, frozen, 90 entries; `CORDON_LEVEL` is a frozen array). "Tunable" marks a calibrated constant with its allowed range or bound; the others are design values (§2.12 has the procedure).

| Constant | Value | Unit | Meaning; for a tunable one, its range and anchor |
|---|---|---|---|
| `ALPHA0` | 0.3 | per zombie-day | zombies destroyed per zombie-day when surrounded by humans (fighting factor 1); tunable |
| `H_PERM` | 0.6 | share | destroyed zombies that are gone for good (the rest become corpses) |
| `OMEGA0` | 0.15 | per day | corpse disposal at full state capacity |
| `KAPPA_MAX` | 0.5 | per day | isolation rate of bitten people at full response |
| `SIGMA_MAX` | 0.12 | per day | containment-squad capture rate per zombie at full response; tunable |
| `CAP_COEF` | 2e-5 | zombies per person | containment capacity scale; tunable |
| `THETA0` | 0.01 | per zombie-day | detection hazard per zombie-day |
| `PREP_DAYS` | 20 | days | readiness time constant after the global alert; tunable |
| `PREP_WEIGHT` | 0.6 | share | readiness gives this share of the full response before a country's own detection |
| `GLOBAL_ALERT_DELAY` | 2 | days | from the first announcement or first zombie-flight notice to the global alert |
| `LAND_E` | 2e-3 | per person per day | cross-border rate of bitten people, before shares |
| `LAND_Z` | 4e-3 | per zombie per day | cross-border rate of zombies, before mobility and shares |
| `LINK_Z_MULT` | 0.25 | × | zombies through links (tunnels, bridges) and across strait pairs between regions |
| `REFUGEE_MULT` | 3 | × | bitten outflow from a country whose government is down |
| `LOCK_Z` | 1e-5 | Z/P | the martial-law trigger after detection |
| `REBUILD_Z` | 1e-3 | Z/P | below it a collapsed country counts quiet days |
| `REBUILD_DAYS` | 30 | days | quiet days before a collapsed government is rebuilt |
| `DISC_ENTER` | 30 | persons of M | below it a continuous pool returns to discrete mode |
| `DISC_EXIT` | 100 | persons of M | above it a discrete pool becomes continuous |
| `FALL_FRAC` | 0.1 | share of pop0 | FALLEN when fewer than this share are left in the open; tunable (the package-2 joint procedure) |
| `WORLD_FELL_HUMANS` | 0.1 | share of W0 | the world falls below this share of humans |
| `WORLD_FELL_COUNTRIES` | 0.5 | share of `ruleCount` | the world falls when this share of the mapped countries has fallen (88 of 175) |
| `SCREEN_MEASURED` | 0.35 | share | airport screening at travel policy 0–1 |
| `SCREEN_AGGRESSIVE` | 0.6 | share | airport screening at travel policy 2–3 |
| `FLIGHTS_PER_DAY_CAP` | 80 | records per day | flight records kept per day |
| `CLEAR_DAYS` | 14 | status sweeps | consecutive sweeps with M = 0 before a country is declared CLEARED |
| `AIR_D0_KM` | 300 | km | gravity distance offset in `K_pq`; tunable |
| `AIR_MIN_PER_DAY` | 1 | passengers per day | air edges carrying fewer are dropped; tunable |
| `FLIGHT_BASE_H` | 3 | hours | fixed part of the flight time; tunable |
| `FLIGHT_KMH` | 800 | km per hour | cruising part of the flight time; tunable |
| `TARMAC_BASE` | 0.3 | share | tarmac containment base; tunable |
| `TARMAC_HEALTH` | 0.6 | share | tarmac containment per unit of healthIndex; tunable |
| `TARMAC_MAX` | 0.95 | share | tarmac containment cap; tunable |
| `BORDER_POP_FLOOR` | 15000 | persons | a border side with no town of 15,000+ within 50 km counts this many; tunable |
| `DENS_FLOOR` | 0.3 | share of pop0 | encounters and breaches divide by `Pd = max(P, DENS_FLOOR·pop0)`; tunable, a tail knob |
| `HIDE_RATE` | 0.1 | per day | share of the empty hideout space (`hideCap − R`) filled per day at full drive |
| `HIDE_Z_LO` | 0.001 | Z/Pd | hiding starts |
| `HIDE_Z_HI` | 0.01 | Z/Pd | hiding reaches full drive |
| `HIDE_BASE` | 0.02 | share of pop0 | hideout capacity, base; tunable |
| `HIDE_RURAL` | 0.08 | share of pop0 | hideout capacity per unit of rural share; tunable |
| `HIDE_EPS` | 0.03 | share | hideouts are breached at this share of the street bite rate; tunable, a tail knob |
| `HIDE_SAFE` | 1e-4 | Z/Pd | hiders come out below it |
| `HIDE_OUT` | 0.05 | per day | share of hiders coming out per day while it is safe |
| `FEAR_MAX` | 0.3 | share | the largest cut in contact from fear alone; tunable |
| `FEAR_A50` | 3e-4 | attacks per head per day | the 7-day attack rate for half fear (1 attack per 3,333 people a day) |
| `FEAR_RISE` | 7 | days | awareness time constant while attacks rise |
| `FEAR_MEMORY` | 30 | days | awareness time constant while attacks fall |
| `FAT_DAYS` | 120 | fear-days | fatigue e-folds over this many fear-days |
| `FAT_FLOOR` | 0.4 | share | fatigue never goes below it |
| `TRUST_BASE` | 0.5 | share | trust = TRUST_BASE + (1 − TRUST_BASE)·govIndex |
| `FEAR_COLLAPSE` | 0.5 | × | fear protects half as much in a collapsed state |
| `FEAR_OVERLAP` | 0 | share | 0: fear and curfews take the larger cut; 1: they multiply. Kept 0 |
| `FEAR_AIR` | 0.4 | share | air travel cut at full fear, at both ends (H1N1 2009: traffic to and from Mexico fell about 40%, Bajardi et al. 2011) |
| `FEAR_LAND` | 0.4 | share | bitten land and sea arrivals cut at full fear in the destination |
| `LEARN_START` | 0.97 | × | learning factor at the start; tunable, never below 0.95 (§7 test 6) |
| `LEARN_MAX` | 1.35 | × | learning factor ceiling |
| `LEARN_SCALE` | 1 | populations | kills, in units of the population, that set the learning scale |
| `CORDON_LEVEL` | [0, 0.3, 0.6] | strength | cordon strength by the `cordons` setting |
| `CORDON_BETA` | 0.2 | × strength | mixing cut by cordons |
| `CORDON_KAPPA` | 0.6 | × strength | isolation lost to cordons |
| `CORDON_ZOMBIE` | 0.5 | × strength | zombie walk-outs cut by cordons |
| `CLASS_OPEN` | 2 | × | bitten land volume on open borders (a judgment call) |
| `CLASS_RESTRICTED` | 0.3 | × | bitten land volume on restricted borders (a judgment call) |
| `LEN_REF_KM` | 414 | km | the median border length (zombie length factor) |
| `LEN_MIN` | 0.25 | × | lower clamp of the length factor |
| `LEN_MAX` | 3 | × | upper clamp of the length factor |
| `ANN_MEAN` | 20 | days | mean announcement delay at govIndex 0: Poisson(ANN_MEAN·(1 − govIndex)); tunable, not below 10 (anchor: outbreaks of 1996–2014 took about 12 days from discovery to public communication, Kluberg et al. 2016) |
| `LEAK_BASE` | 0.02 | per day | leak hazard while denying, × (1 + log10(1 + Z)): 2% a day with no zombies on the streets, about 8% at 1,000, 14% at a million |
| `COVERUP_DAYS` | 21 | days | a planned delay at least this long makes a `coverup` dispatch |
| `IMPORT_P` | 0.3 | per traveller | chance that surveillance catches a still-bitten arriving air passenger, × healthIndex × (1 − stealth) × surveillance; tunable (anchor: the world detected Wuhan-exported cases at 38% of Singapore's capacity, Niehus et al. 2020) |
| `IMPORT_PRE` | 0.3 | × | the same before the global alert |
| `SEA_FERRY_VOL` | 2000 | persons per day | a ferry direction with no published count; tunable |
| `SEA_BOAT_VOL` | 200 | persons per day | a boat direction with no published count, and the exodus floor; tunable |
| `SEA_EXODUS` | 10 | × | sea traffic out of a state whose government is down |
| `CROWD_MIN` | 0.5 | × | lower clamp of the crowding factor `c_i` |
| `CROWD_MAX` | 1.8 | × | upper clamp of `c_i`; the sub-step bound `C_MAX = CROWD_MAX·1.15` |
| `ROT_REF_C` | 15 | °C | the half-life holds at this temperature |
| `ROT_STEP_C` | 10 | °C | rot halves (doubles) per this many degrees warmer (colder) |
| `ROT_FLOOR_C` | -10 | °C | colder than this preserves no further |
| `LOCK_RESP_MULT` | 1.5 | × | martial law's multiplier on isolation κ and capture σ |
| `REG_OPEN_E` | 2 | × | road crossings between regions, on `LAND_E` (an open border's multiplier); tunable 1–2 |
| `REG_WALK` | 1 | × | walkers between regions, on `LAND_Z` |
| `REG_LOCK` | 0.6 | × | martial law's multiplier on bitten road movement between regions; tunable 0.3–1 (calibrated, Appendix A5) |
| `REG_ROAD_KMH` | 60 | km per hour | road speed: a trip takes half the centroid distance at this speed |
| `REG_WALK_KMD` | 23 | km per day | walking zombies' speed between centroids; tunable 15–25 (anchor: a walking front of 10–25 km a day, the structural reading of Alemi et al. 2015; it sets the holdout, so the holdout is calibrated, not validated) |
| `REG_DELAY_MAX` | 120 | days | the longest walk (at least 1 day) |
| `REG_AIR_MIX` | 0.25 | share | a split country's air access spread evenly over its people; tunable 0–1 |
| `REG_AIR_IN_MIX` | 0 | share | international air arrivals spread by population (the rest by airport) |
| `REG_DOM_AIR` | 1 | × | scale on domestic air volume (1 = the data: airPaxM·(1 − intlShare)) |
| `REG_OVERRUN` | 0.5 | share of pop0_r | a region is overrun when its open people fall below this share |

### 2.4 Strain presets (`ZSim.PRESETS`, exact values)

| id | label | beta0 | incubDays | toughness | halfLife | coldTol | stealth | mobility | lethality | reanim | blurb |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `shambler` | Shambler | 0.55 | 1 | 1.0 | 120 | 0.2 | 0.2 | 0.5 | 0.15 | 0.02 | Slow and clumsy. Fast detection and firm borders can stop it. |
| `sprinter` | Sprinter | 1.10 | 0.05 | 0.7 | 21 | 0.3 | 0 | 1.0 | 0.10 | 0 | Turns victims in minutes and overruns cities in weeks, then rots fast. |
| `lurker` | Lurker | 0.85 | 8 | 1.1 | 150 | 0.4 | 0.9 | 0.3 | 0.05 | 0.02 | Bites go unnoticed for a week. By the time anyone looks, it is everywhere. |
| `revenant` | Revenant | 0.55 | 2 | 1.5 | 365 | 0.8 | 0.3 | 0.4 | 0.40 | 0.10 | Hard to put down, slow to rot, and the dead get back up. |

Each preset object has the shape `{id, label, blurb, params: {beta0, …, reanim}}`; `ZSim.PRESET_ORDER = ["shambler", "sprinter", "lurker", "revenant"]`. Presets do not include response parameters. "Custom" is not a preset: the UI shows "Custom" whenever the strain parameters do not exactly match one. Preset values are never tuned.

### 2.5 Daily step order

`sim.step(days = 1)` runs `_stepOne` for each day; for one day:
1. `day += 1`.
2. **Temperature** per node and **readiness** per country; then **behaviour** for every inhabited country (fear `f`, `D`, `fatigue`, `F`, §2.7.4, and `learn`, §2.7.5), from the state at the end of the previous day.
3. **Policy** (§2.6), national, per inhabited country in index order: rule 0 (denial), detection with the delay draw, the global alert, airports and borders on announced triggers, martial law and collapse (each forcing the announcement; collapse then `exodus`), rebuild, flags with DENYING; then cordons (§2.7.6).
4. **Local dynamics** (§2.7), per node: country by country in index order, a split country's regions in index order at its place; then the national sums.
5. **Movement** from the post-local state: 5a domestic movement in split countries (§2.8.1) and 5b international travel (§2.8.2–§2.8.5; per source in index order: air, land, links, then sea). Both read the post-local state and write deltas, which are then applied together; the whole people a region can still give to 5b exclude what 5a took from it. Then the rounding of discrete regions holding fractions (§2.8.6), and the national sums.
6. **Status sweep**, national; each part runs over the countries in index order and completes before the next starts:
   - arrivals, including by sea; a reinfection of a never-announced country restarts its announcement (§2.6.2);
   - zombie-flight notices, plus leaks by flight into countries denying now (§2.8.3);
   - imported-case checks (§2.6.2);
   - cleared and fizzled (a `cleared` event resets the country's `fear` flag; a country cleared while denying is "never admitted"); fallen (a denying country is forced to announce first), each followed by its `hideout` event;
   - `reemerged` (`_hideEp` 1 → 2);
   - `fear`;
   - `learned`;
   - hiding episode ends (`_hideEp` 2 → 0 where `R < 1e-4·pop0`, no event);
   - then the region stamps and region events (§2.9).
7. **Bookkeeping:** world sums and the history rows (§3.3), `milestone`, `hiding`, `crossover`, then the outcome check with the `runOn` hook (§2.10).

If `outcome` is already set, `step()` does nothing and returns false.

**Readiness and response** (country *i*):
```
r_i = (globalAlertDay ≥ 0 && day > globalAlertDay) ? 1 − exp(−(day − globalAlertDay)(0.2 + g_i)/PREP_DAYS) : 0
ramp(t0) = (t0 ≥ 0 && day ≥ t0) ? 1 − exp(−(day − t0)/3) : 0
resp_i = max(PREP_WEIGHT · r_i, ramp(detectDay_i))           // 0..1 general response level
```
The country is ready 63% of the way after `PREP_DAYS/(0.2 + govIndex)` days. If `params.responses === false`, `resp`, `r`, κ and σ are 0, and no policy transition happens except FALLEN and CLEARED.

### 2.6 Government response

Status, policy, announcements, flags and levers are national; a split country runs them on its sums (walkers in transit count in its Z).

#### 2.6.1 The status machine

`ZSim.STATUS` (codes) and `ZSim.STATUS_LABEL` (display names):

| Code | Name | Label | Meaning |
|---|---|---|---|
| 0 | `CLEAN` | Untouched | Never infected |
| 1 | `HIDDEN` | Undetected | Infected, undetected |
| 2 | `DETECTED` | Outbreak | Detected (the government knows); response ramping. Denying is a flag on this status (§2.6.2) |
| 3 | `LOCKDOWN` | Martial law | Martial law |
| 4 | `COLLAPSED` | Collapsed | The government has fallen; defenders are civilians only |
| 5 | `FALLEN` | Fallen | Fewer than `FALL_FRAC` of the people are left in the open: `S + E1 + E2 < FALL_FRAC·pop0` (hiders do not count). Terminal for status; dynamics continue, and hiders may come out into a fallen country |
| 6 | `CLEARED` | Cleared | The infection is gone after it arrived |
| 7 | `UNINHABITED` | Uninhabited | Antarctica and Fr. S. Antarctic Lands |

`ZSim.FLAG` bits: `AIR_CLOSED` = 1 and `BORDER_CLOSED` = 2 (the effective state); `AIR_FORCED` = 4 and `BORDER_FORCED` = 8 (set while a player override is active); `DENYING` = 16 (§2.6.2).

- `lag_i = round(2 + 8(1 − g_i))` days (2–10), computed in the engine as `Math.round(2 + 8 * (1 - gov[i]))`.
- `govDown_i` = status is COLLAPSED, or status is FALLEN and the country fell while COLLAPSED. Wherever a rule says "collapsed" (`coll`, `aOut`, the refugee multiplier, the flag rule, the sea exodus, `explain`), it means `govDown`. A country that falls while COLLAPSED keeps no government.

**Policy rules** for each inhabited country, in this order (L = `travelPolicy`; "announced" means `announceDay ≥ 0`):
0. **Denial** (only with the hook `denial` on). If status is DETECTED, `announceDay < 0` and `_annAt ≥ 0`: if `day ≥ _annAt`, `announce(i, "delay")`; else draw `u` on the observation stream `_orng[i]` and, if `u < 1 − exp(−LEAK_BASE·(1 + log10(1 + Z_i)))`, `announce(i, "leak")`. This runs before rule 1, so a country detected today does not draw a leak today.
1. **Detection** (only while HIDDEN): `haz = THETA0 · (0.15 + H_i) · (1 + 3 r_i) · (1 − 0.8·stealth) · surveillance · (Z + 0.1(E1+E2))` (transit included in Z); the draw is `u < 1 − exp(−haz)` with `u` from stream *i*. On success: status DETECTED, `detectDay = day`, then `startAnnouncement(i, "local")` (§2.6.2). The `detected` event and the global alert come with the announcement.
2. **Global alert:** on the day `day === globalAlertDay`, emit one `globalAlert` event (key null).
3. **Airports.** If `_airAt < 0` and any of these holds, set `_airAt = day + lag_i`; if a policy cut since the last step cancelled an earlier-dated closure here, that original date is kept instead (rule 8):
   - L ≥ 1 and (status DETECTED and announced, or LOCKDOWN, or COLLAPSED);
   - L ≥ 2, the global alert is active, and any of *i*'s 5 largest air partners (`top5Air`) is announced;
   - L ≥ 3 and the global alert is active.
4. **Borders.** If `_borderAt < 0` and any of these holds, set `_borderAt = day + lag_i` (with the same rule-8 exception):
   - L ≥ 1 and a land or link neighbour *j* is announced with status DETECTED, LOCKDOWN, COLLAPSED or FALLEN (sea routes never trigger a border closure);
   - L ≥ 3 and the global alert is active;
   - any L, when *i* enters LOCKDOWN: `_borderAt = day` (the LOCKDOWN seal).
5. **Martial law.** If status is DETECTED, its government's count passes `LOCK_Z` (`_knAct_i/pop0_i`, reported active cases, the bitten included, §2.13; option off: the true `Z/P`) and `_lockAt < 0`, set `_lockAt = day + round(1 + 4(1 − g_i))` (1–5 days; `Math.round(1 + 4 * (1 - gov[i]))`), including while denying. On the day `day ≥ _lockAt ≥ 0` with status DETECTED: if not announced, `announce(i, "lockdown")` first; then status LOCKDOWN, `lockDay = day` if `lockDay < 0` (the first declaration is kept, for the curfew ramp and the panel chip), and a `lockdown` event (option on: `data.basis`, §2.9). `_lockAt` is reset to −1 when the country is declared CLEARED, so a returning infection must cross again.
6. **Collapse.** If status is DETECTED or LOCKDOWN and `Z/P > 0.03 + 0.12 g_i + 0.05 mil_i` (3–20% of the crowd; the engine's expression `zp > 0.03 + 0.12 * g + 0.05 * mil[i]`): if not announced, `announce(i, "collapse")` first; then status COLLAPSED, `collapseDay = day`, `_lowDays = 0`, and a `collapse` event; then, if the country has a sea route and the hook `sea` is on, an `exodus` event.
7. **Rebuild.** If status is COLLAPSED and `Z/P < REBUILD_Z`, increment `_lowDays`, otherwise set it to 0. When `_lowDays ≥ REBUILD_DAYS`: status LOCKDOWN and a `rebuilt` event.
8. **Effective flags**, recomputed daily and stored in `flags`:
   - `AIR_CLOSED` = override ? (override === 'closed') : (govDown || (_airAt ≥ 0 && day ≥ _airAt)).
   - `BORDER_CLOSED` follows the same pattern with `_borderAt`. Collapse does not close borders.
   - `DENYING` is set exactly when status is DETECTED, `announceDay < 0` and `_annAt ≥ 0`.
   - The first time `AIR_CLOSED` or `BORDER_CLOSED` turns on, not via collapse or override, emit `airClosed` or `borderClosed`, but only for a country with something to close: outbound air routes for `airClosed`; land borders, links or sea routes (with the hook `sea` on) for `borderClosed`.
   - **Closures in effect persist; pending ones are re-evaluated.** Lowering `travelPolicy` mid-run never reopens a closure in effect (`_airAt`/`_borderAt ≤ day`, including the LOCKDOWN seal); only an override does. It cancels every closure that is ordered but not yet in effect (`> day`, set to −1). The next policy pass re-evaluates those under the new level: a closure whose trigger still holds keeps its original date (`min(old date, day + lag_i)`); the others are dropped until their trigger holds again. Raising the policy never cancels anything.

**Status sweep: CLEARED and FALLEN** (§2.5 step 6), national:
- **CLEARED:** count the consecutive sweeps in which `mode = 1`, `M === 0` (transit included) and status is HIDDEN, DETECTED, LOCKDOWN or COLLAPSED; any other sweep resets the count to 0. When it reaches `CLEAR_DAYS` (option on: a DETECTED or LOCKDOWN country also waits, counting on, for `_knAct_i = 0` with `_knAsOf_i ≥ day − zeroDays_i + 1`), set status CLEARED, `_lockAt = −1` and `_lowDays = 0`, and emit `cleared` if `detectDay ≥ 0`, otherwise `fizzled`. A country cleared while denying (`_annAt ≥ 0`) never announces: `_annAt = −1`, the DENYING bit is cleared on the same day, `announceDay` stays −1, and its `cleared` event has the never-admitted text and `data.denied: true`. An import during the wait just resets the count, with no status change and no event. When the world's `ΣM === 0` the run ends `contained` today (§2.10), so every waiting country is declared CLEARED at once.
- **FALLEN:** if status ≠ FALLEN and `S + E1 + E2 < FALL_FRAC·pop0` (national sums; a region holding more than a tenth of the people keeps its country standing): if the country is denying, `announce(i, "fallen")` first; then status FALLEN, `fallDay = day`, and a `fallen` event, followed by `hideout` when its rule holds (§2.9). An undetected country that falls announces nothing.

#### 2.6.2 Announcements, denial, cover-ups, leaks and imported cases

Detection is when a government learns of its outbreak; announcement is when the world learns of it. Between the two the country is **Denying**: it fights the outbreak at home (`resp` keeps ramping from `detectDay`), but takes no public step because of its own outbreak (no grounded flights, sealed borders, cordons or martial law for it), and the world does not react to it (no global alert, no neighbour or air partner reacts). It still closes its airports and borders, like any other country, when its land or link neighbours, its air partners (L ≥ 2) or the global alert (L = 3) call for it.

- **State:** `state.announceDay` (Int16Array, −1 until announced; in the state arrays `clone()` copies), `_annAt` (the planned day, −1 when none), and `FLAG.DENYING`. **Invariant:** at the end of every step, and so in every history row, the DENYING bit is set exactly when `status === DETECTED && announceDay < 0 && _annAt ≥ 0`. `startAnnouncement` sets it when it plans a delay, `announce()` and the cleared-while-denying path clear it, and rule 8 recomputes it daily. Status codes are unchanged: a denying country is DETECTED, and the UI derives "Denying" from the flag.
- **`announce(i, cause, info)`** (private): set `announceDay[i] = day` and `_annAt[i] = −1` and clear the DENYING bit; emit the `detected` event with `lagDays` = day − the latest (re)arrival day (§2.9); if no global alert is set and responses are on, set `globalAlertDay = day + GLOBAL_ALERT_DELAY`; mark the first announcement worldwide (`_anyDetected`, which gives priority 60).
- **`startAnnouncement(i, src)`** runs when a country detects. If the hook `denial` is false, or `src` is `imported` or `flight`: `announce(i, src)` at once. Otherwise draw `d = Poisson(ANN_MEAN·(1 − g_i))` on `_orng[i]` (a Poisson(0) draw, at govIndex 1, consumes nothing). If `d = 0`: `announce(i, "prompt")`. Else `_annAt[i] = day + d` and the DENYING bit is set; if `d ≥ COVERUP_DAYS`, emit `coverup`.
- **Forced announcements:** martial law (rule 5), collapse (rule 6), a fall (status sweep) and zombies walking off a plane into a country denying now (§2.8.3).
- **Imported-case checks** (status sweep, after the zombie-flight notices). They need the hook `imports` on, responses on, `IMPORT_P > 0`, and a country *j* whose status is HIDDEN after the arrival bookkeeping, that was CLEAN, HIDDEN or CLEARED before today's arrivals, and with `_impA[j] > 0`:
  ```
  p_j = min(1, IMPORT_P · health_j · (1 − stealth) · surveillance · (alertOn ? 1 : IMPORT_PRE))
  P_j = 1 − (1 − p_j)^(_impA[j])                 // every still-bitten air arrival of the day, one draw
  ```
  Draw `u` on `_orng[j]`; if `u < P_j`: status DETECTED, `detectDay = day`, `startAnnouncement(j, "imported")`, which announces at once. `_impA[j]` sums, over today's air moves into *j*, the passengers who landed still bitten (`count − zombies`: integers for drawn moves, real numbers for continuous ones); `_impEdge[j]` is the edge with the largest such count, whose source airport names the traveller's city. `alertOn` is `globalAlertDay ≥ 0 && day ≥ globalAlertDay`. Countries are taken in index order.
- **Reinfection.** A CLEARED country that returns to DETECTED (it had detected before) and was never announced (`announceDay < 0`, `_annAt < 0`) runs `startAnnouncement(j, "local")` again in the arrivals step, so a cover-up can begin anew.
- **Airport screening is not an imported-case check.** Screening (§2.8.2) turns some bitten travellers back before they enter; nobody diagnoses them, so screening alerts no one. An imported case is a traveller who got in and was confirmed by doctors, which the country announces at once.

#### 2.6.3 What uses the announced status

| Consumer | Uses |
|---|---|
| Local response `resp`, isolation κ, capture σ, behaviour orders π, tarmac containment | the true state (`detectDay`): the government fights quietly |
| The global alert, and the readiness `r` and airport screening that follow from it | the first announcement anywhere, or the first zombie-flight notice |
| Own airports at L ≥ 1 | announced, or LOCKDOWN or COLLAPSED (grounding flights is public) |
| Air partners at L ≥ 2; land and link neighbours' borders at L ≥ 1 | the partner's or neighbour's `announceDay` |
| Martial law, Cleared | the government's own count (§2.13; Cleared also the truth); martial law forces the announcement when it takes effect |
| Collapse, fall | the true state; force the announcement |
| Cordons | announced, or LOCKDOWN |
| Detection hazard | the true state (HIDDEN only) |
| `zombieFlight` notices | the true status before today's arrivals (CLEAN, HIDDEN, CLEARED); a denying country gets a leak instead |
| Fear, hiding, learning | the true state (local attacks): people see the attacks whatever officials say |
| `explain().resp`, the why-text, the map | the true state |
| History `detected` · `announced` | `detectDay ≥ 0` · `announceDay ≥ 0` |

### 2.7 Local dynamics

One kernel (`_pool`) runs every pool: each one-pool country and each region of a split country (the split country's own node is not a pool). The rates are frozen for the day.

#### 2.7.1 The pool kernel and sub-steps

**What a pool reads.** A region reads its own temperature `T_k` (from `rTM`: cold and rot μ), its own `pop0_k` (the density floor `Pd = max(P_k, DENS_FLOOR·pop0_k)` and the `min(1, S/pop0)^q` factor), its own hideout capacity `rHideCap`, compartments and `mode` (DISC_ENTER/DISC_EXIT on its own M). Everything else is national (country *i*): status, `resp`, `r`, π, cordon, fear F, learning, G, mil, κ, σ, ω, `c_i`, `q_i`, and containment capacity, which saturates on the country's zombies: a region's capture is `σ/(1 + (Z_k + Z_i,start − Z_k,start)/Zcap_i)`, its own current zombies plus every other zombie of its country (other regions and transit) at the start of the day. Attacks, kills, breaches and comings-out are summed over the country's pools for fear, learning and the hiding events. A one-pool country reads its own values throughout.

**Order within a pool's day:**
1. Coming out of hiding (§2.7.3 step 1), for every inhabited pool with `R > 0`, before the early exit.
2. If the pool has `M = 0` at the start of the day: the early exit (`mode = 1`, no sub-steps) with awareness decay (§2.7.4).
3. The day's rates (below).
4. Mode exit check: if `mode = 1` and `M > DISC_EXIT`, set `mode = 0`.
5. Hiding and breaches (§2.7.3 step 2), on stream *i* (the pool's local stream) before any sub-step draw.
6. The sub-steps, accumulating attacks (S leavers and breaches) and kills.
7. Mode entry and the rounding residue (§2.7.2).
8. Updates of awareness A and kills K (national, summed over a split country's pools).

**Rates** (pool k of country i; `coll = govDown_i`, `lock = (status_i == LOCKDOWN)`):
```
ρ2 = 2/incubDays                                       // per-stage rate
freeze = 1/(1 + exp(T/3));  cold = 1 − 0.85(1 − coldTol)·freeze
μ = ln2/halfLife · 2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C)      // decay: frost preserves, heat rots
π = 0.15 g · resp + (lock ? 0.25 g · ramp(lockDay) : 0)                 // government orders, curfews
φF = FEAR_MAX · F_i · (coll ? FEAR_COLLAPSE : 1)                         // fear's cut (§2.7.4)
B  = max(π, φF) + FEAR_OVERLAP · min(π, φF)                              // the behaviour cut applied
β  = beta0 · c_i · cold · (1 − B) · (1 − CORDON_BETA · cordon_i)
m  = lock ? 1 : 0.3 + 0.3 r_i
Ffight = coll ? 0.5 + 0.5 G_i : 0.8 + 0.45 G_i + 0.5 mil_i · m · military
α  = ALPHA0 · Ffight / toughness · learn_i                               // learning (§2.7.5)
κ  = coll ? 0 : KAPPA_MAX · H_i · (0.3 + 0.7g) · resp · (lock ? LOCK_RESP_MULT : 1) · (1 − 0.7 stealth) · (1 − CORDON_KAPPA · cordon_i)
σ  = coll ? 0 : SIGMA_MAX · (0.3 + 0.7g) · resp · (lock ? LOCK_RESP_MULT : 1)
Zcap = CAP_COEF · pop0_i · (0.2 + g)(0.2 + H_i) · military               // containment saturates (national)
ω  = OMEGA0 · (coll ? 0.15 : 0.3 + 0.7g);  ζ = reanim;  φ = lethality;  h = H_PERM
```
No β can exceed `beta0·CROWD_MAX`; the old collapse "panic" ×1.15 is gone (`explain().beta.panic` stays 1).

**Sub-steps.** `n = params.substeps || clamp(ceil(max((2/incubDays)/2, 2·beta0·C_MAX)), 4, 24)` with `C_MAX = CROWD_MAX · 1.15` (the bound in the engine, `Math.min(24, Math.max(4,`): 4 for the Shambler, Lurker and Revenant presets, 20 for Sprinter, up to 7 at `beta0` 1.5. `dt = 1/n`. The count is global, not per pool.

**Per-person outflow rates in a sub-step**, recomputed from the current S, E1, E2 and Z at the start of each sub-step (the loop runs while `P > 0`):

| From | Total rate | Destinations (share of leavers) |
|---|---|---|
| S | `λS = β · (Z/Pd) · min(1, S/pop0)^q_i` | E1: (1−φ), C: φ |
| E1 | `ρ2 + κ` | E2: ρ2/(ρ2+κ), X: κ/(ρ2+κ) |
| E2 | `ρ2 + κ` | Z: ρ2/(ρ2+κ), X: κ/(ρ2+κ) |
| Z | `kz + μ + cap`, with `kz = α·(S+E1+E2)/Pd` (hiders do not fight) and `cap = σ/(1 + Z/Zcap)` (national Z, above) | C: (1−h)·kz/total, X: the rest |
| C | `ζ + ω` | Z: ζ/(ζ+ω), X: ω/(ζ+ω) |

**Continuous mode** (`mode = 0`), the Euler-multinomial mean: for each compartment `leave = N · (1 − exp(−rate·dt))`, split by the shares above; every flow is computed from the same start-of-sub-step values and applied together. This cannot go negative and conserves mass exactly.

#### 2.7.2 Discrete mode

**Discrete mode** (`mode = 1`, integer E1, E2, Z and C), with draws from the pool's local stream (stream *i* for a one-pool country, `_rrng[r]` for a region):
- S leavers: `k = min(S, Poisson(S·(1 − exp(−λS·dt))))`; then `kC = Binomial(k, φ)`.
- Every other compartment: `leave = Binomial(N, 1 − exp(−rate·dt))`, then a sequential binomial split by the shares above.
- S stays a float, because it is huge; it decreases by integers. R stays a float in both modes.

**Mode switching:**
- Before the sub-steps: if `mode = 1` and `M > DISC_EXIT`, set `mode = 0`.
- After the sub-steps: if `mode = 0` and `M < DISC_ENTER`, set `mode = 1` and round each of E1, E2, Z and C at random (`floor + Bernoulli(frac)`). The rounding residue (old − new) goes to S, so mass is exactly conserved, or to X when S would go negative. R is never rounded.

#### 2.7.3 Hiding

People shelter in hideouts during any serious local outbreak, up to a capacity; hideouts are found at a rate set by zombie density; hiders come out once the streets are safe. In a country that falls, the hiders are its survivors (the day-730 survivor tail).
1. **Coming out** (every inhabited pool with `R > 0`, before the early exit): `zp0 = Z / max(Hopen + Z, DENS_FLOOR·pop0)`. If `zp0 < HIDE_SAFE`: `back = (R < 1) ? R : R·(1 − e^(−HIDE_OUT))`, `R −= back`, `S += back`. Episode flag for the `reemerged` event: if `back > 0`, `_hideEp[i] === 0`, R before the release is `≥ 0.01·pop0` and `pop0 ≥ 5e6`, set `_hideEp[i] = 1` and `_relR[i]` = R before the release (national values for a split country).
2. **Hiding and breaches**, after the mode-exit check and before the sub-steps, with `zp = Z/Pd` from the state after step 1 and `drive = clamp((zp − HIDE_Z_LO)/(HIDE_Z_HI − HIDE_Z_LO), 0, 1)`:
   - **Inflow.** If `drive > 0 && R < hideCap && S > 0`: `into = min(S, (hideCap − R) · (1 − e^(−HIDE_RATE·drive)))`, `S −= into`, `R += into` (fractional in both modes). R never exceeds hideCap (up to rounding: `R ≤ hideCap·(1 + 1e-12)`).
   - **Breaches**, after the inflow, with the same zp: the rate per hider is `rb = β · HIDE_EPS · zp` with the day's β (all factors); skipped when `R = 0` or `rb = 0`. Discrete: `kb = min(floor(R), Poisson(R·(1 − e^(−rb))))`, then `kbC = Binomial(kb, φ)`; `R −= kb`, `E1 += kb − kbC`, `C += kbC`. Continuous: `fb = R·(1 − e^(−rb))`; `R −= fb`, `E1 += fb·(1−φ)`, `C += fb·φ`. Breaches add to `history.newBites` and `newDeaths` and count as attacks for awareness.
3. **Interactions.** Only S hides: bitten people do not. Hiders leave the crowd: they are not bitten on the street, do not fight (`kz` uses S+E1+E2), are not in P, and never travel. Detection, martial law, collapse and rebuild keep using `Z/P` with P = Hopen + Z (the share of zombies among the people out on the streets). CLEARED is M-based, so hiders come out through step 1. FALLEN counts only the open people. Hiders count as humans everywhere else: tiles, `humansLeftFrac` and both world-falls rules.

#### 2.7.4 Fear, fatigue and trust

People's behaviour acts even with `params.responses === false`; cordons are a government measure and need responses.
- **Awareness `A_i`** (attacks per head per day, smoothed), updated at the end of the country's local dynamics: `a = attacks_i / pop0_i`, where attacks are the S leavers in the sub-steps (bitten and killed outright) plus breaches, summed over the country's pools; `A += (a − A)/τ` with `τ = FEAR_RISE` when `a ≥ A`, else `FEAR_MEMORY`. A pool or country skipped by the early exit applies the rule with `a = 0`. The day's attack count is a local, not stored.
- **Fear** (step 2 of the day, every inhabited country, from A at the end of the previous day):
  ```
  f_i       = A_i / (A_i + FEAR_A50)
  D_i      += f_i                                   // fear-days; never decays within a run
  fatigue_i = max(FAT_FLOOR, exp(−D_i / FAT_DAYS))
  trust_i   = TRUST_BASE + (1 − TRUST_BASE) · g_i
  F_i       = f_i · fatigue_i · trust_i             // 0..~0.97
  ```
- Fear cuts contact through B (§2.7.1): curfews and fear take the larger cut (`FEAR_OVERLAP` 0), because people under curfew cannot stay home twice; in a collapsed state fear protects half as much (`FEAR_COLLAPSE`). Fear cuts travel demand: air at both ends by `FEAR_AIR`·F, land and sea arrivals into a frightened country by `FEAR_LAND`·F (§2.8).
- `explain(key)` reads the stored `behaviour.F`, `behaviour.learn` and `behaviour.cordon` (the values the latest step used) and never recomputes them, so `explain` right after `step()` returns the rates that step used.

#### 2.7.5 Learning

- `K_i` is the cumulative number of zombies destroyed by humans in country *i* (all its pools): each sub-step adds the α share of the Z leavers (continuous `fz·kz/rz`, discrete `lz·kz/rz`; an expected share, no extra draw).
- In step 2 of the day, from K at the end of the previous day: `learn_i = LEARN_START + (LEARN_MAX − LEARN_START) · (1 − exp(−K_i / (LEARN_SCALE · pop0_i)))`, multiplying α (§2.7.1). It never decreases.
- There is no sharing between countries. Learning reaches ×1.15 only after a country has destroyed about 0.64 of its population in zombies, so in play it is close to a flat ×0.97 and mostly lengthens the survivor tail.

#### 2.7.6 Cordons

After the policy pass of the day:
```
cordon_i = CORDON_LEVEL[cordons] · (0.4 + 0.6·g_i)
     if responses are on, (status == DETECTED and announced, or status == LOCKDOWN), and (cordons == 2 || status == LOCKDOWN || _lockAt_i ≥ 0)
cordon_i = 0 otherwise
```
Hot zones (1) act only once martial law has been ordered; Nationwide (2) from the announcement. There are no cordons in a collapsed, fallen, cleared, undetected or denying country. Effects: exports of bitten people by air, land and sea × (1 − cordon); zombies walking out × (1 − `CORDON_ZOMBIE`·cordon); β × (1 − `CORDON_BETA`·cordon); and the cost, κ × (1 − `CORDON_KAPPA`·cordon), because health workers are on the checkpoints. Inside a split country, cordons multiply road and domestic-air movement by (1 − cordon) and walkers by (1 − `CORDON_ZOMBIE`·cordon) (§2.8.1). The lever is a real trade-off: it helps against visible strains and hurts against the stealthy Lurker.

### 2.8 Movement

`params.travel === false` skips all movement (5a and 5b); `params.intl === false` skips international movement (5b: air, land, links and sea) while domestic movement continues. Hiders never move; zombies never fly or sail.

#### 2.8.1 Domestic movement (step 5a; split countries only)

Daily factors of split country *i*: `fG = (1 − cordon_i)·(1 − FEAR_LAND·F_i)·(LOCKDOWN ? REG_LOCK : 1)·(govDown ? REFUGEE_MULT : 1)`; `fA = aF_i·(1 − FEAR_AIR·F_i)·(1 − cordon_i)`, where `aF_i` is the country's airport opening (`aOut`, §2.8.2: policy closures, a forced-closed override and a collapsed government ground domestic flights as they ground international ones; a forced-open override reopens both); `fZ_r = mobility·cold_r·(1 − CORDON_ZOMBIE·cordon_i)`. There is no internal border: a border closure acts on international edges only.
1. **Walkers arriving.** Zombies due today (transit slot `day mod (REG_DELAY_MAX+1)` of each destination region) join that region's Z. They are whole zombies.
2. **Bitten by road.** Per edge r→s: E2 at `fG·riG·g2` and E1 at `fG·riG·g1`, where `x = (2/incubDays)·(riKm/2/REG_ROAD_KMH)/24`, `g2 = e^−x`, `g1 = e^−x(1 + x)`: only travellers still bitten at the boundary cross (the others do not leave). They arrive in the same stage.
3. **Bitten by domestic air.** Per edge, E1 and E2 at `fA·riA`; in-flight turning by §2.8.2's law over `riKm` (p1, p2, q12); the country's tarmac crews hold `pc_i` of those who turned (to X of the destination). No screening, no imported-case check, no flight record, no zombie-flight notice.
4. **Walkers leaving.** Per edge, zombies at `fZ_r·riZ`. The number leaving a region is whole: `Poisson(Σ rate·Z_r)` in a discrete region, the expected number rounded at random in a continuous one, capped at `floor(Z_r)`; split over the edges by sequential binomials ∝ rate. Of k walkers on edge r→s, `Bin(k, e^(−μ_r·riD))` survive the walk (μ at r's temperature today); the rest go to X_r today. Survivors enter transit slot `(day + riD) mod (REG_DELAY_MAX+1)` of s.
5. **Draws.** A region pays in integers when it or any destination of its edges is discrete: one Poisson per kind (road E2, road E1, air E2, air E1) per region, capped by the whole people left, split by sequential binomials; continuous otherwise (expected values). Every domestic draw uses the country's domestic stream `_drng[i]`.

#### 2.8.2 International air and in-flight turning

**Rates** on air edge i→j (national; a forced-open override gives an opening of 1):
```
aOut_i = govDown_i ? 0.02 : (AIR_CLOSED_i ? 1 − (0.7 + 0.29 g_i) : 1)        // closed airports keep 1–30%: 1 - (0.7 + 0.29 * gov[j])
aIn_j  = the same for j
screen_j = r_j · (travelPolicy ≥ 2 ? SCREEN_AGGRESSIVE : SCREEN_MEASURED) · H_j · (1 − stealth)
cI_i  = (1 − FEAR_AIR·F_i) · (1 − cordon_i)            // frightened or cordoned travellers stay home
inF_j = (1 − FEAR_AIR·F_j)                             // people avoid going where the dead are
rate_ij = perDay_ij / pop0_i · aOut_i · aIn_j · cI_i · inF_j · (1 − screen_j)      // per bitten person per day
```
Closures cut the seats on offer and fear cuts the wish to travel, so the two multiply; no cap is applied to the residual. Travellers are taken from E1 and E2 (E2 first); zombies never board. Screened travellers are turned back undiagnosed and stay home.

**Departures from a split country** use the route's block (§2.2.6): `ẽ_e = REG_AIR_MIX·E_i + (1 − REG_AIR_MIX)·pop0_i·Σ_a w_ea·E_a/pop0_a` in place of E_i, i.e. region r gives `a_er = REG_AIR_MIX + (1 − REG_AIR_MIX)·w_er·pop0_i/pop0_r` per bitten person (`w_er` = 0 for a region without an airport). Since `Σ_a w_ea = 1`, uniform prevalence gives exactly the one-pool flow. Integer draws take the travellers from the regions ∝ `a_er·E_r` (the capped allocation, §2.8.6); continuous debits are ∝ `a_er·E_r`.

**Arrivals in a split country** land in the airport group holding the route's arrival airport, conditioned on where the travellers took off: continuous `REG_AIR_MIX·E_i·v_eb + (1 − REG_AIR_MIX)·pop0_i·Σ_a s_ab·E_a/pop0_a`, normalised to the route's arrivals; integer: one joint draw of (a, b) for the move's lead departure region, on the allocation stream. `REG_AIR_IN_MIX` (0 as shipped) still sends that share by people. A minor route (§2.2.6) moves its continuous flows by the minor-route mean shares; its integer draws use its own block.

**Integer draws.** If either endpoint is discrete (national modes), the flow is drawn in integers; otherwise it moves as a continuous amount. Over all of *i*'s air edges with a discrete end, one draw `kT = min(avail, Poisson(Σ_e rate_e · Ẽ_i))` gives the day's travellers, split over those edges in proportion to their rates: one uniform draw per traveller when `kT ≤ 12`, otherwise sequential binomials (the same law as independent per-edge Poissons). Every air draw out of *i* (how many fly, on which edges, who turns in flight, who is held on the tarmac) uses *i*'s **air stream** `_arng[i]`, so air travel never consumes a country's local stream.

**In-flight turning.** A flight lasts `τ = FLIGHT_BASE_H + km/FLIGHT_KMH` hours, using the edge's `km`. With `x = (2/incubDays) · τ/24`:
- a passenger who boards in E2 lands as a zombie with `p2 = 1 − e^−x`;
- one who boards in E1 lands as a zombie with `p1 = 1 − e^−x(1 + x)`; one who does not turn lands in E2 with `q12 = x/(1 + x)`, otherwise still in E1;
- `ZSim.flightTurn(incubDays, km)` returns `{hours, p1, p2, q12}`; the engine caches it per edge. On a 1000 km trip (4.25 h) a Sprinter passenger turns with p2 = 0.9992 and p1 = 0.993, a Shambler with 0.30 and 0.05, a Lurker with 0.043 and 0.001.
- *Approximation: flight time is extra time.* Travel happens at the end of the day, after the source's sub-steps, and arrivals get the destination's full next day of sub-steps, so on its travel day a flyer's incubation runs for 24 h + τ. Offsetting it would need each arrival's remaining time, which compartments cannot track.

**Tarmac containment.** Airport crews meet the passengers who turned in flight and hold a share
```
pc_j = clamp((TARMAC_BASE + TARMAC_HEALTH · H_j) · (0.5 + 0.5 · max(r_j, resp_j)), 0, TARMAC_MAX)
```
of them: 0 when responses are off or j's government is down. Held zombies go to `X_j`; the rest join `Z_j`; passengers who did not turn join `E1_j` or `E2_j`. Integer moves draw `z2 ~ Bin(k2, p2)`, `z1 ~ Bin(k1, p1)`, `prog ~ Bin(k1 − z1, q12)` and `held ~ Bin(z1 + z2, pc_j)`; continuous moves use expected values. Everything that leaves `E_i` arrives in `E1_j`, `E2_j`, `Z_j` or `X_j`; turning in flight counts in `history.newDeaths`. A flight whose zombies were all held and that carried nobody else infects no one: it seeds no country.

**Imported-case tallies.** Each air move into *j* adds its still-bitten arrivals (`count − zombies`) to `_impA[j]` and records the edge with the most in `_impEdge[j]` (§2.6.2). The `watch` set of countries whose zombie landings are tallied includes denying countries.

#### 2.8.3 Zombie flights

Status sweep, after the arrivals. For each country *j* with at least one whole zombie landed by air today (before tarmac containment), in index order:
- If *j* is **denying now** (DETECTED, `announceDay < 0`, `_annAt ≥ 0`, including a denial that today's arrivals restarted) and at least half a zombie got past the crews today: `announce(j, "leak", {flight: true, edge})`, with no `zombieFlight` notice; the announcement carries the route.
- Otherwise, a country whose status before today's arrivals was CLEAN, HIDDEN or CLEARED emits one `zombieFlight` event for the day, naming the route of the flight with the most zombies. The flight counts as "contained" when fewer than half a zombie got past the crews. A country reports once per kind until it is next declared Cleared: first a contained flight, then zombies getting through (only the second can follow the first); a notice that raises the global alert is always reported.
- With responses on, the first notice anywhere sets `globalAlertDay = day + GLOBAL_ALERT_DELAY` if no alert is set yet, even for a contained flight.
- With responses on, if zombies got through into an undetected (HIDDEN) country, it detects that day: status DETECTED, `detectDay = day`, and `announce(j, "flight")` (a `detected` event with `data.flight: true`; its lag counts from the latest arrival).

#### 2.8.4 Land and links

Edges are visited per source in index order: air edges in CSR order, then land edges in `neighbors` order, then link edges in `links` order, then sea edges (§2.8.5).
```
bc_j  = BORDER_CLOSED_j
rE_ij = LAND_E · landShareE[e] · (govDown_i ? REFUGEE_MULT : 1) · (1 − cordon_i)
        · (bc_j ? 1 − (0.6 + 0.35 g_j) : 1) · (1 − FEAR_LAND·F_j)          // a sealed border stops 60–95%: 1 - (0.6 + 0.35 * gov[j])
rZ_ij = LAND_Z · mobility · cold_i · landShareZ[e] · (link ? LINK_Z_MULT : 1) · (1 − CORDON_ZOMBIE·cordon_i)
        · (bc_j ? (status_j == LOCKDOWN ? 1 − 0.6 mil_j : 1 − 0.25 mil_j) : 1)
```
- `rE` moves E1 and E2 (same stage); `rZ` moves Z. A sealed border applies the same reduction to every class, starting from the class-scaled volume; closed and restricted pairs stay so whatever the flags say; collapse multiplies bitten outflow by `REFUGEE_MULT` on every class. People still flee a frightened source: fear acts at the destination only.
- **Stochastic importation** (no fractional "atto-zombies"): if either endpoint is discrete, `k = min(avail, Poisson(rate·N_src))` on **stream j** (the destination's local stream; for a split destination its country stream); otherwise a continuous amount. `avail` is the whole people (`floor`) of the source's E1+E2 (or Z) not yet taken this day; bitten travellers are taken from E2 first (up to `floor(E2)`), then E1.
- **Split countries.** For edge e from split *i*, bitten and zombies leave at the edge's national per-person rate applied to `Ẽ_e = Σ_r b_er·E_r` (and `Z̃_e = Σ_r b_er·Z_r`); debits are ∝ `b_er·E_r` (`b_er·Z_r`). Arrivals into split *j* go to the regions of the reverse edge ∝ its f (integer: one region per edge and day on j's allocation stream; continuous: spread ∝ f once after travel). With every region at the country's prevalence the national flows are exactly the one-pool flows (`Σ_r b_er·pop0_r = pop0_i`).
- `sim.landFlowE[e] += k1 + k2` where the edge is drawn, `+= m1 + m2` where both ends are continuous.

#### 2.8.5 Sea

After the land and link edges of source *i*, when the hook `sea` is on:
```
share_e = govDown_i ? seaExShareE[e] : seaShareE[e]            // an edge with share 0 is skipped: no draw
rS_e = LAND_E · share_e · (1 − cordon_i) · (BORDER_CLOSED_j ? 1 − (0.6 + 0.35·g_j) : 1) · (1 − FEAR_LAND·F_j)
```
- Bitten people only (E2 first, then E1, from what earlier edges left). If either end is discrete, `k = min(avail, Poisson(rS·(E1+E2)))` on stream *j*, as on land; otherwise continuous `rS·E1` and `rS·E2`. The undocumented direction of a boat route costs no random number while its source's government stands.
- Departures and arrivals in a split country use the port region (`srReg`). `sim.seaFlowE[e]` accumulates the bitten movers.
- Flight record `mode: "sea"`, `route: seaRoute[e]`, airports −1, `zombies` 0, `contained` 0, `km` 0 (the page measures arcs between the route's ports); capped and sorted with the others.
- Arrival: `via` 5 (`"sea"`), `source = i`, texts in §2.9 ("Boats from the United States bring the infection to Cuba" can appear only after the United States' government is down, since that route runs only from Cuba).
- What sea routes do not do: trigger a border closure, count in `deg_i`, or carry zombies. A sealed border at the destination does cut them, and a country with sea routes and no land borders has something to seal (`borderClosed`, the "Seal borders" button, the sealed cue, the tooltip's Borders row).

#### 2.8.6 Integer draws, allocation, rounding and records

- **National mode.** A split country is discrete in international draws only when all its regions are discrete (§2.1).
- **The integer cap.** A national integer draw out of a split country (air: per source and stage; land, link, sea: per edge and stage) is capped by `Σ_q floor(avail_q)` over the attached regions with weight > 0, where `avail_q` is the region's E1, E2 or Z after the 5a debits and the earlier 5b draws of the day. It is never capped by `floor` of the national sum.
- **The capped allocation.** k travellers are taken in region index order by sequential binomials ∝ `weight_q·floor(avail_q)`, each capped at `floor(avail_q)`, on the source country's allocation stream `_grng[i]`. A remainder pass gives what the caps leave, in list order, to the regions that still hold whole people, up to `floor(avail_q)` each; since k ≤ the cap, the remainder is always placed.
- **Continuous sources** are debited ∝ `weight_q·value_q`; the debit bound (§2.2.6) keeps every such debit below half of what the region holds.
- **Rounding after travel.** Every discrete region holding a fraction in E1, E2, Z or C is rounded at random (`floor + Bernoulli(frac)`), in region index order and in the order E1, E2, Z, C, on its country's domestic stream `_drng[i]`. The residue goes to its S, or to X when S would go negative. This keeps every node free of `0 < M < 1`.
- **Arrival bookkeeping** (whenever any E or Z is added to *j*, except by a fully contained flight):
  - if *j* is CLEAN: status HIDDEN, `firstDay = day`, `source = i`, `via` and the airports set, and an `arrival` event;
  - if *j* is CLEARED: status DETECTED if `detectDay ≥ 0`, otherwise HIDDEN, and a `reinfected` event (a never-announced country restarts its announcement, §2.6.2);
  - a (re)arrival, or `seedOutbreak`, records the country's latest arrival day; the detection lag counts from it.
  - A region's first arrival sets `rFirstDay` and `rVia` (§2.9).
- **Flight records** (`sim.flights`, §3.3). Every integer move with k ≥ 1, and every continuous move of ≥ 1 person, is a record, land and sea moves included. Air records carry `zombies` (passengers who turned in flight, before tarmac containment), `contained` (held on the tarmac) and `km`; `count` is everyone aboard, so `count − zombies` landed still bitten. Land and link records carry `zombies` = the zombies that walked across, `contained` 0 and `km` 0. `fromRegion` is the region that gave the most travellers of the move (continuous: the largest weight·count) and `toRegion` the region they landed in (continuous: the largest arrival weight); −1 at a one-pool end. An air record names the busiest airport pair of the cell it used (`fromAirport` in the group flown from, `toAirport` in `toRegion`), so no arrival record names an airport outside its landing region; a departure record can still name an airport outside the travellers' home region (the `REG_AIR_MIX` catchment, 2.5–7% of departure records). `route` is the sea route index, −1 on other records.
- Per day at most `FLIGHTS_PER_DAY_CAP` records are kept: the arrival (seeding) records first, then the rest by count, descending (earlier first on ties). The day's list is sorted that way.

### 2.9 Events

Event shape: `{day, type, key, text, pri, data}`, appended to `sim.events` in the order they happen.
- `key` is the country key, or null for world events. `text` is plain English with no emoji.
- **Names in text** come from `ZSim.nameOf` and `ZSim.regionNameOf` (§3.5). In the templates `{name}` is `nameOf(world, i)` ("the United States" mid-sentence), `{Name}` is `nameOf(world, i, {cap: true})` (sentence start: "The Netherlands seals its borders"), `{bareName}` is `nameOf(world, i, {article: false})` (a modifier after "the", or after a region name: "across the United States border", "in São Paulo, Brazil"), and `{Region}` is `regionNameOf(world, r)`, capitalised at the start of a text. City names come from `airports[k].city`; without an airport the city falls back to `{name}` of the source. `{popFmt}` uses `fmtPop`, for example "212 million". `plural(n, "day")` writes "1 day" and "n days".
- In event data, flight records, `explain(key).regions[].region` and `outcome.summary.lastStand.region`, `region` is the global region index r (into the `world.r*` arrays and `sim.rstate`); `seedOutbreak`'s `opts.region`, the setup select and Z3's digit use the index within the country, `r − rFirst[i]`.

| type | pri | data | text |
|---|---|---|---|
| `outbreak` | 90 | `{n, region}` (−1 on a one-pool country) | `Patient zero: {n} people bitten in {name}`; in a split country `Patient zero: {n} people bitten in {Region}, {bareName}` |
| `arrival` | 80 if first in its continent (`world.region`, other than the origin's continent), 50 if pop ≥ 50M, else 20 | `{from, via, fromAirport, toAirport, n, region}`; sea adds `route` | air: `Infection lands in {name} on a flight from {fromCity} ({IATA})`; land: `{Name} reports cases across the {fromBareName} border`; link: `Infection crosses into {name} from {fromName} by fixed link`; ferry: `Infection reaches {name} on a ferry from {fromName}`; boat: `Boats from {fromName} bring the infection to {name}` |
| `detected`, prompt | 60 for the first announcement worldwide, else 30 | `{lagDays}` | `{Name} confirms its first cases, {plural(lag, "day")} after arrival`; after a fizzle, `… after the infection returned`. `lagDays` counts from the latest (re)arrival |
| `detected`, by zombie flight | 60 / 30 | `{lagDays, flight: true}` | the prompt text |
| `detected`, imported | 60 / 30 | `{lagDays, imported: true, from: key, fromAirport}` | `{Name} confirms an imported case, a traveller from {city} ({IATA})` (no airport: `from {fromName}`) |
| `detected`, after a delay | 60 / 30 | `{lagDays, denied, forced?: "lockdown" \| "collapse" \| "fallen"}` | with `denied ≥ 1`: `{Name} confirms its first cases after {plural(denied, "day")} of denial`; otherwise the prompt text |
| `detected`, leak | max(60 / 30, 40) | `{lagDays, denied, leak: true}` | `Video of attacks in {name} spreads online; the government admits its outbreak` |
| `detected`, leak by flight | max(60 / 30, 40) | `{lagDays, denied, leak: true, flight: true, fromAirport, toAirport, zombies, contained}` | `Zombies walk off a flight from {city} ({IATA}) in {name}; the government admits its outbreak` |
| `zombieFlight` | 70 if it raised the global alert, 50 if zombies got through, 30 if all were contained | `{from, fromAirport, toAirport, zombies, contained, alert}` | `A flight from {fromCity} ({IATA}) lands in {name} with zombies aboard`, ending `; airport crews contain them` when all were held |
| `coverup` | 40 if pop0 ≥ 5e7, else 20 | `{delay, detectDay}` | `Officials in {name} deny reports of attacks` |
| `globalAlert` | 85 | `{}` | `Global alert: health authorities warn of a spreading outbreak` |
| `airClosed` | 40 if pop ≥ 50M, else 25 | `{}` | `{Name} grounds all flights` |
| `borderClosed` | 35 if pop ≥ 50M, else 20 | `{}` | `{Name} seals its borders` |
| `lockdown` | 30 | `{}`; option on `{basis: {pub, asOf, active}}` (rule 5) | `Martial law declared in {name}` |
| `collapse` | 70 if pop ≥ 50M, else 55 | `{}` | `Contact lost with the government of {name}` |
| `exodus` | 35 | `{routes}` (its number of sea routes) | `Boats crowded with refugees put out from {name}` |
| `rebuilt` | 40 | `{}` | `{Name} restores order` |
| `fallen` | 75 if pop ≥ 50M, else 55 | `{pop, hidden}` | `{Name}, home to {popFmt}, falls` |
| `hideout` | 45 if pop0 ≥ 5e7, else 30 | `{hidden: R, share: R/pop0}` | `{fmtPop(R)} survivors hold out in hiding in {name}` |
| `cleared` | 35 | `{}`; never admitted `{denied: true}` | `{Name} declares itself zombie-free`; never admitted: `{Name} ends an outbreak it never admitted` |
| `fizzled` | 15 | `{}` | `An unnoticed outbreak in {name} burns out` |
| `reinfected` | 30, or 15 within 30 days of the country's last clearing | `{}` | `Infection returns to {name}` |
| `reemerged` | 40 | `{hidden}` (R before the release) | `Survivors come out of hiding in {name}` |
| `fear` | 15 | `{level: F}` | `Streets empty in {name} as fear of the dead spreads` |
| `learned` | 20 | `{factor}` | `Fighters in {name} have learned how to put the dead down` |
| `milestone` | 60 | `{threshold}` | `World zombie count passes {1 thousand / 1 million / 100 million / 1 billion}` |
| `hiding` | 60 | `{threshold: 1e8}` | `100 million people are hiding from the dead` |
| `crossover` | 100 | `{}` | `The dead now outnumber the living` |
| `intervention` | 45 | `{param, value, label}` or `{key, air, border}` | `World adopts {Fortress} travel policy` · `Surveillance raised to ×2` · `Internal cordons: {label}` (`Internal cordons lifted` for 0) · `{Name}: flights grounded by order` |
| `regionReached` | 10; 25 if pop0_r ≥ 10M | `{region, via, from}` | road: `Infection reaches {Region}, {bareName}, by road`; domestic air: `… on a domestic flight`; walkers: `The dead walk into {Region}, {bareName}`; air: `Infection lands in {Region}, {bareName}, on a flight from {fromName}` (`from` −1: `… on an international flight`); land and link: `Infection crosses into {Region}, {bareName}, from {fromName}` (`from` −1: `… from abroad`); sea: `Infection reaches {Region}, {bareName}, by sea` |
| `regionFallen` | 20; 40 if pop0_r ≥ 20M | `{region, pop}` | `{Region}, {bareName}, home to {popFmt}, falls` |
| `lastRegion` | 45 | `{region, openFrac}` | `{Region} is the last free region of {name}` |
| `outcome` | 100 | `{type}` | the end card's title: `The world fell. Day {day}.` · `Contained. Day {day}.` (humansLeftFrac > 0.99) · `The dead are gone. Day {day}.` · `The long night. Day {day}.` |

When each fires:
- `hideout`: status sweep, right after the country's `fallen` event, if `R ≥ 0.005·pop0` and `pop0 ≥ 2e7`. The `fallen` event carries `data.hidden` (R on the day).
- `reemerged`: status sweep, for each country with `_hideEp[i] === 1` (set when its hiders start to come out, §2.7.3); then `_hideEp[i] = 2`. The episode ends, and `_hideEp[i]` returns to 0, in the same sweep on the first day `R < 1e-4·pop0`. So at most once per episode, and only for pop0 ≥ 5e6.
- `fear`: status sweep, the first day `behaviour.F[i] ≥ 0.5` in a country with `pop0 ≥ 5e6` and `_fearSent[i] === 0`; then `_fearSent[i] = 1`, which returns to 0 when the country's `cleared` event fires.
- `learned`: status sweep, the first day `behaviour.learn[i] ≥ 1.15` while the country is neither FALLEN nor COLLAPSED and `_learnSent[i] === 0`; once per run.
- `hiding` (world): bookkeeping, after `milestone`, the first day `history.hidden[day] ≥ 1e8`; once per run (`_hidingSent`).
- `coverup`: at detection, when the planned delay is at least `COVERUP_DAYS`. `exodus`: right after a `collapse` event, for a country with a sea route and the hook `sea` on. `denied` is `day − detectDay`.
- `regionReached` (status sweep, regions in index order): `from` is the source country for integer air, land, link and sea arrivals, and −1 for domestic arrivals and for pooled continuous arrivals, whose `via` is the kind that brought the region the most that day (`data.via` is the `ZSim.VIA` string). Never for the country's first region reached (its `arrival` or `outbreak` event covers it; with several reached that day, the one that received the most outbreak mass).
- `regionFallen`: exactly on `rFallDay` (the first day the region's open people fall below `FALL_FRAC·pop0_r`).
- `lastRegion`: the first day on which, in a split country with ≥ 3 regions whose status is Undetected … Fallen, exactly one region of ≥ 100,000 people is not overrun (open people ≥ `REG_OVERRUN·pop0_r`, read on the current state) and at least one is overrun; once per country until it is next CLEARED (`_lastR`).
- `arrival` names its region in `data.region` (−1 for a one-pool country). Every event type is below priority 60 except where the table says otherwise, so the feed folds same-day ones (§5.6).

### 2.10 End states, the world-falls rule and `runOn`

The outcome check runs after bookkeeping each day, and the first condition that matches wins:
1. `contained`: the world's `ΣM === 0` (transit included). This is only possible when every pool is discrete with nothing left.
2. `fell`: world humans (hiders included) `< WORLD_FELL_HUMANS · W0`, or the fallen **mapped** countries (FALLEN and not point countries) `≥ WORLD_FELL_COUNTRIES · ruleCount` (88 of 175).
3. `survived` ("the long night"): `day === maxDays` with neither of the above.

The world-falls rule keeps the mapped set as a map-coverage rule, not a size rule: small countries fall fast (dense, urban, small containment capacity), and counting them would end worlds for reasons of map coverage. `history.fallenRule` is the count the rule uses; `history.fallen` still counts every country.

`outcome = {type, day, summary}`; the summary object:
```
{ patientZero, humansStart: W0, humansLeft, humansLeftFrac, humansOpen, hidden, dead, zombiesNow, zombiesPeak, zombiesPeakDay,
  countriesReached, countriesFallen, countriesCleared, countriesUntouched, inhabited,      // every country (inhabited: 202)
  countriesReachedRule, countriesFallenRule, ruleCount,                                    // mapped countries only
  fastestFall: {key, days} | null,       // min(fallDay − firstDay) over fallen countries of 1M+ people
  holdout: {key, firstDay} | null,       // reached, pop ≥ 1M, not FALLEN, not patient zero, earliest firstDay
  lastReached: {key, day} | null,
  lastStand: {key, region, name, openFrac} | null,   // §below
  chain: [{key, day, via}] }             // patient zero → lastReached, following `source`
```
- `humansLeft` and `humansLeftFrac` include hiders; `humansOpen` is the world Σ(S+E1+E2) and `hidden` the world ΣR at the end. `holdout` is never patient zero.
- `lastStand`: the region of ≥ 1M people in a split country with at least one fallen region, not fallen itself, with the highest open share at the outcome (ties: more people); `name` is the plain region name.

**`runOn`** (a hidden test hook; the app never sets it; the harness and tests use it):
- `sim.endedAt` is null on a new sim. The daily check computes `type` as above. Without runOn: `if (type) _finish(type)`. With runOn: `if (type && !endedAt) endedAt = {type, day}`; then `if (day >= maxDays) _finish(endedAt ? endedAt.type : "survived")`. Before `maxDays` there is no `_finish`, no `outcome` event, and `sim.outcome` stays null.
- On `_finish` under runOn, `outcome.endedAt` is a copy of `sim.endedAt` and `outcome.day` is `maxDays`. `clone()` copies `endedAt` (a copy, not shared). Contained worlds simply run on with nothing to do.

### 2.11 Determinism, streams and invariants

PRNG (copy exactly):
```js
function mulberry32(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}
```
- **Streams**, each a mulberry32 state seeded with `hash32(seed>>>0, ·)` and held in a `Uint32Array` that `clone()` copies:

| Stream | Seed | Draws |
|---|---|---|
| country stream `_rng[i]` | `hash32(seed, i)` | detection and policy draws; local draws of a one-pool country; land, link and sea import draws into *i* |
| air stream `_arng[i]` | `hash32(seed, n + i)` | every air draw out of *i*: how many fly, on which edges, who turns, who is held |
| observation stream `_orng[i]` | `hash32(seed, 2n + i)` | the announcement delay, leak draws, imported-case checks |
| region local stream `_rrng[r]` | `hash32(seed, 3n + r)` | the local draws of region *r* |
| domestic stream `_drng[i]` | `hash32(seed, 3n + nR + i)` | every domestic-movement draw and the rounding after travel |
| allocation stream `_grng[i]` | `hash32(seed, 4n + nR + i)` | which regions pay international departures and which receive arrivals |

  Travel never draws on a country's or region's local stream, so an intervention in Brazil does not reshuffle Japan's local draws.
- **Poisson(λ):** λ ≤ 0 gives 0 (and consumes nothing). For λ < 30, Knuth multiplication; otherwise `max(0, round(λ + sqrt(λ)·N))`.
- **Binomial(n, p):** n < 64 sums Bernoulli draws; otherwise `clamp(round(np + sqrt(np(1−p))·N), 0, n)`.
- **N:** Box–Muller with `u1 = rng() || 1e-12`.
- **Determinism:** loops run in index order. Same seed + params + engine gives identical results. Cross-browser bit-equality is best-effort only, because `Math.exp`, `Math.log` and `Math.cos` may differ in the last ulp; that is acceptable. Local dynamics run country by country (a split country's regions in index order at its place); every pool draws on its own stream and reads only start-of-day national values.
- **Invariants after every step:**
  - every node compartment, R included, is ≥ 0, and `R ≤ hideCap·(1 + 1e-12)`;
  - discrete nodes hold integer E1, E2, Z and C;
  - no node and no country has `0 < M < 1` (a country's M includes its transit);
  - `sim.massError()` (every pool, plus transit, against W0; R included) is below 1e-9;
  - `sim.regionError()` (|Σ regions + transit − national| / W0 over split countries) is below 1e-9;
  - the DENYING bit equals its definition (§2.6.2).

### 2.12 Calibration

**The §7 set:** seeds 1–6 × patient zeros Brazil (`076`), India (`356`), Nigeria (`566`), Germany (`276`) and Japan (`392`), 30 runs per strain, each from the country's default region (`node tools/calibrate.mjs`). The **230-run set** is the §7 set plus seeds 7–46 × the same five. The **bands** are §7 test 5's: Shambler contained ≥ 10%, fell ≤ 10%, median humans left of non-contained runs (HLnc) ≥ 0.65; Sprinter fell ≥ 60% with median fall day ≤ 220; Lurker median mapped countries reached ≥ 120 and contained ≤ 25%; Revenant fell ≥ 40% with HLnc ≤ 0.5. Every band must pass on the §7 set **and** on the 230-run set.

**Current values** (package 9's; nothing was tuned, A32; the 230-run set in brackets):

| Strain | Value | Band |
|---|---|---|
| Shambler | contained 13.3% (16.5%), fell 0%, HLnc 0.803 (0.802) | ≥ 10%, ≤ 10%, ≥ 0.65 |
| Sprinter | fell 100%, median fall day 102 (104) | ≥ 60%, ≤ 220 |
| Lurker | 174 (174) mapped countries reached, contained 0% (0.9%) | ≥ 120, ≤ 25% |
| Revenant | fell 97% (98%), HLnc 0.463 (0.467) | ≥ 40%, ≤ 0.5 |

Islands and origin: New Zealand by day 180 in 2 of 10 runs (21 of 60 over seeds 1–60), Paraguay in 8 of 10; Iceland contained in 17 of 20, Nigeria in 0 of 20. Levers (§7 test 8): military ×0.5 → ×2 gives humans left 0.649 → 0.995; travel policy Lax → Fortress 0.822 → 0.850; surveillance ×0.25 → ×4 contains 2 → 6 of the §7 set's 30 runs. The two border races give 3 of 16 each, one run over target (A32). The rows that sit within their near-limit margin are listed by the harness (§7.4) and in the README; §2.12's thin margins are not hand-kept elsewhere.

**The survivor tail** (the statistic of `tail.brazil` and P5-2, Appendix A15). Sprinter from Brazil (São Paulo), 5 bitten, seeds 1–72, `runOn` to day 730: Brazil's humans left (S+E1+E2+R over pop0; 100% for a seed in which Brazil never fell) has median 2.88% (36th 2.870%, 37th 2.885%), minimum 2.19%, maximum where Brazil fell 5.65%, 16 of 72 seeds above 5%. It falls into four modes set by Brazil's government (the fixed rule: never fell, `fallDay` −1; high, fell with `collapseDay` −1; low, `collapseDay` ≤ 100; middle, `collapseDay` > 100): low 52, middle 4 (seeds 20, 45, 47, 51), high 16 (seeds 3, 4, 7, 8, 9, 14, 16, 17, 18, 32, 39, 48, 49, 58, 70, 71), never fell 0. On v7, over seeds 1–360: low 217 seeds (collapse days 61–90, fall days 85–114, humans left 2.35–3.89%), middle 33 (collapse days 111–126, 4.71–5.09%, 8 above 5%), high 106 (fall days 117–148, 5.50–5.70%), never fell 4 (seeds 210, 273, 291, 310); no collapse falls on days 91–110; 118 of 360 seeds (32.8%, 95% interval 28.1–37.8%) are above 5%. The 72 per-seed values are those of `tools/realism-p9-after.json`'s `tail.brazil` (`perSeed`). Which mode a seed lands in follows no lever monotonically. `tools/calibrate.mjs` prints the statistic (the median, the minimum, the maximum where Brazil fell, the count above 5% and the four mode counts over seeds 1–72, PASS or FAIL, and each seed with its mode and its collapse and fall days; with `--quick`, seed 1 only), with the 230-run bands, the islands, the origin test and the levers.

**What may be tuned, and how** (a re-calibration; packages 5 and 9 tuned nothing):
1. Freeze the data and `tools/regions/curation.json` first; from then on a change to anything in `data/` repeats the held-out measurement and logs the exposure (§7.5).
2. Run `npm test`, `node tools/calibrate.mjs` and the harness's default metric list, every tool under `tools/heldout-guard.mjs`, and compare only against a guard-safe default-list file of the engine before the change (`tools/realism-p9-after.json` for package 9's engine; `--compare <before>.json <after>.json`, never with `--heldout`). If every band and every row with a target passes, the smallest change is none.
3. Otherwise tune in this order, within these ranges, one constant at a time, recording each step with its `--compare` rows and the tail's mode count in the comment at the top of `src/sim.js`: `REG_WALK_KMD` 15–25 (holdout; lower is slower and longer-holding; below 15 the holdout jumps to censored values), `REG_OPEN_E` 1–2, `REG_AIR_MIX` 0–1 (not a demo lever), `REG_LOCK` 0.3–1; then `SEA_FERRY_VOL` and `SEA_BOAT_VOL` (sourced volumes are data and never tuned), `ANN_MEAN` (not below 10), `IMPORT_P`. Constants that earlier packages calibrated keep their documented bounds: `LEARN_START` never below 0.95, `FEAR_OVERLAP` 0, and `DENS_FLOOR` and `HIDE_EPS` act only on the tail.
4. **Never** a preset value, `c` or `q` per region, a data value or the curation file, `REG_ROAD_KMH`, `REG_DELAY_MAX` or `REG_DOM_AIR`, a lever for the demo frame (the re-pick comes first), and never because of a held-out row.
5. **Conflict rule.** Every existing band and every package 1–3 target takes priority over a later package's targets. If a later target cannot be met inside the ranges, the package ships at the best setting that keeps every existing band; the README and the guide say which target failed and by how much, and the decision goes to the user.
6. **Stop-and-report rule.** If an existing §7 band or target fails at every in-range setting of the ladder, stop and report to the user with the lever table (each lever's in-range values tried and the failing row's value at each). No range is widened, and no row's definition or seed count is changed, without the user's decision.
7. Judge Revenant's HLnc on both the §7 set and the 230-run set (30-run noise is about the size of its margin).
8. **The demo.** Keep the current demo seed while it meets §3.1's criteria and preferences; otherwise take the best-ranked seed of `tools/pick-demo.mjs` (seeds 1–500, criteria unchanged) whose first frame shows 10–14 mapped countries, and record it in `DEMO`, the sim.js header and §3.1.
9. Record each change, with its reason and the `--compare` rows, in the comment at the top of `src/sim.js` and in the README. After freezing, measure the held-out rows once (§7.5).

### 2.13 Official figures (fog of war)

Fog of war (§5.9) shows only what governments officially report, as computed by the observer `ZOfficial` (`src/official.js`, §3.8, Appendix A26). The true dynamics are identical with fog on or off; governments act on their own count (below), never on the fog view.
- **Reads only**, by property access and array index: `sim.day`, `seed`, `params` (`stealth` and `surveillance` on each report day, `maxDays`), `_govDown`, `outcome.day`, `endedAt.day`, `hist` (`S`, `E`, `Z`, `D`, `R`, `status`; gaps only), `world`, `state`; `world.n`, `W0`, `countries[i].key`, `inhabited`, `point`, `pop0`, `health`, `gov` (`split`, `rFirst` allowed); `state.S`, `E1`, `E2`, `Z`, `C`, `X`, `R`, `status`, `flags`, `firstDay`, `detectDay`, `announceDay`, `fallDay`. It writes and adds nothing, calls no engine function (it has its own copies of §2.11's `hash32` line and of the status and flag codes) and keeps every changing number in typed arrays.
- **Truth**, per inhabited country after each day's step: victims `V_i(t) = max(V_i(t−1), pop0_i − S_i − R_i)`, dead `Dt_i(t) = max(Dt_i(t−1), C_i + X_i)`, active `A_i = E1_i + E2_i + Z_i`, in a `RING`-day ring; the world's ΣV and Σ(C + X) per day.
- **Official values**, national: cumulative `cases_i` and `deaths_i`, `active_i`, `humans_i = max(0, pop0_i − cases_i)`, and `asOf_i`, `pub_i` (the latest report's data and publication days; −1 before the first).

**Constants** (`ZOfficial.CONSTANTS`, frozen, pre-registered: Appendix A27; the anchors are rows of the evidence table below):

| Constant | Value | Meaning (anchor) |
|---|---|---|
| `CADENCE` | 7 | Days between regular reports, on each country's own weekday (cadence) |
| `LAG_MIN`, `LAG_MAX` | 3, 14 | Case lag `lagC_i = round(LAG_MIN + (LAG_MAX − LAG_MIN)·(1 − g_i))`, 4–13 days (case delay) |
| `LAG_DEATH` | 7 | Death lag `lagD_i = lagC_i + LAG_DEATH` (death delay: about 8 days in spring 2020, none in summer 2020 and about 2 weeks in winter 2020–21) |
| `A_LO`, `A_HI`, `A_POW` | 0.03, 0.75, 1.5 | Case share `A_LO + (A_HI − A_LO)·h^A_POW`: 0.046, 0.285, 0.665 at healthIndex 0.08, 0.5, 0.92 (between COVID-19 and Ebola) |
| `STEALTH_K` | 0.5 | × (1 − STEALTH_K·stealth) |
| `SURV_POW` | 0.5 | × surveillance^SURV_POW, the live lever |
| `A_CAP` | 0.95 | Cap on every share |
| `D_LO`, `D_HI`, `D_POW` | 0.05, 0.95, 1 | Death share `D_LO + (D_HI − D_LO)·g^D_POW`: 0.095, 0.50, 0.887 at govIndex 0.05, 0.5, 0.93 (registration; COVID-19 deaths) |
| `RAMP0_C`, `RAMP0_D`, `RAMP_DAYS` | 0.3, 0.7, 30 | Ramp `1 − (1 − RAMP0)·exp(−(t − t0_i)/RAMP_DAYS)` after reporting (re)starts (infections missed; case delay) |
| `NOISE` | 0.2 | Jitter `exp(NOISE·(2u − 1))` |
| `RING` | 32 | Truth ring (> the largest `lagD`, 20) |
| `SALT` | 0x0FF1C1A1 | Salt of the observer's hashes |

**Status.** Announced: `0 ≤ announceDay_i ≤ t`. Contact lost, `down_i(t)`: COLLAPSED, or FALLEN with `sim._govDown[i] === 1` (govDown, §2.6.1), read at every sample; it ends on a day the country was down at the previous sample and is not now. The public status (`OSTATUS`) is the first match of: UNINHABITED; not announced: NONE; COLLAPSED: NODATA; FALLEN; LOCKDOWN; CLEARED; DETECTED: OUTBREAK. An announced country is never CLEAN or HIDDEN (I7; the observer counts a violation). The four closure flags are public; `DENYING` never is. Reporting: announced, not down, and not FALLEN with `fallDay_i < t`.

**Publications**, at most one per country and day; the first applicable rule in the order (a), (d), (c), (b) wins:
- (a) **first report**, the first sampled day on which the country is announced, whatever its status (the only publication while down);
- (d) **resumption**, down ended today and reporting;
- (c) **final report**, FALLEN with `fallDay_i = t`, not down;
- (b) **regular report**, reporting and `t mod CADENCE = off_i`.

Report *k* (0, 1, …): (a) and (d) report day *t* (`dd = ddD = t`) and restart the ramp (`t0_i = t`); (b) and (c) use `dd = max(previous dd, t − lagC_i)` and `ddD = max(previous ddD, t − lagD_i)`. Then:
```
a_c = min(A_CAP, (A_LO + (A_HI − A_LO)·h_i^A_POW)·(1 − STEALTH_K·stealth)·surveillance^SURV_POW·(1 − (1 − RAMP0_C)·exp(−(t − t0_i)/RAMP_DAYS)))
a_d = min(A_CAP, (D_LO + (D_HI − D_LO)·g_i^D_POW)·(1 − (1 − RAMP0_D)·exp(−(t − t0_i)/RAMP_DAYS)))
ΔV = max(0, V_i(dd) − Vrep_i)                ΔD = max(0, Dt_i(ddD) − Drep_i)
casesRaw_i += min(ΔV, a_c·ΔV·j(i, 3k))       deaths_i += min(ΔD, a_d·ΔD·j(i, 3k+1))
active_i = min(A_CAP·A_i(dd), a_c·A_i(dd)·j(i, 3k+2))
Vrep_i = max(Vrep_i, V_i(dd))                Drep_i = max(Drep_i, Dt_i(ddD))
cases_i = max(1, casesRaw_i, deaths_i)       humans_i = max(0, pop0_i − cases_i)
```
`Vrep` and `Drep` (the truth reported so far) are per country, so a long freeze stays exact. Missed cases stay missed and values stand between publications. Every reported death is also a reported case (U1, Appendix A28): `casesRaw_i` (the counted cases) stays ≤ `V_i(asOf_i)`, but a country's dead include zombies and travellers from abroad, so its cases may exceed its own victims by its dead, as by the 1-case floor; nothing else is over-reported. A re-sample after a mid-run `seedOutbreak` runs this pass for the countries that have not published that day.

**Determinism.** `base = hash32(seed >>> 0, SALT)`, `seed_i = hash32(base, i)`, `off_i = seed_i mod CADENCE`, `j(i, m) = exp(NOISE·(2·hash32(seed_i, m)/2^32 − 1))`: no stream, nothing to clone.

**Freezes.** A collapse freezes the figures at the last report. The day down ends publishes (d), a catch-up at a fresh ramp. An announced fall with a standing government gets (c), then freezes; a fall while collapsed (a collapse and a fall on one day included) gets none; a rebuild or clearing and a fall on one day gets (d); an unannounced fall stays NONE. In fog a region shows its phase on its country's latest data day, `rPhase(r, asOf_i)`.

**The world**, per day: `cases` (`cases_i` over announced countries), `deaths`, `active`, `humans = W0 − Σcases`, `reporting`, `noData` (announced, not reporting), `knownFallen` and `knownFallenRule` (public FALLEN; all, mapped). The truth-only `silent` count (reached, not announced) serves only the reveal and the harness.

**Sampling.** `obs.sample()` follows each day's step and each mid-run `seedOutbreak`: `sim.day === lastDay + 1` is the normal path; `sim.day === lastDay` re-samples that day; a gap is filled from `sim.hist`'s Float32 rows (V = pop0 − S − R, Dt from D, A = E + Z, `hist.status`, public flags 0, `down` on a filled FALLEN day from the current `_govDown`; China's V off by about 52 people at day 730) or, without history, jumps (nothing published, values carried forward); both set `approx`. A late `observe` fills from day 0 (`firstDay` 0) or jumps (`firstDay` the attach day). An earlier day throws. Storage: a report log per country (capacity `ceil(T/CADENCE) + ceil(T/30) + 2`, T = `maxDays` + 1, doubled if exceeded), a status-and-flags byte per country and day (status in the low 4 bits), 8 world and 2 truth series, the ring: 1,203,940 bytes at 730 days.

**The reveal** (`obs.reveal()`) is on the outcome day *E*: `sim.endedAt.day` under `runOn`, else `sim.outcome.day`, else `sim.day`, clamped to the observer's days (V and Dt snapshot on *E*):
- `world`: official cases against true victims ΣV; official dead against true dead Σ(C + X) on *E* (`outcome.summary.dead` when *E* is the outcome day); known against true fallen, all and mapped;
- `gaps`: up to 5 countries announced by *E*, of 1M+ people, by victims − cases; `ratio = victims/cases`, `null` when only the floor was reported (`casesRaw_i < 1` and `deaths_i < 1`);
- `coverups`: every country announced by *E* with `announceDay > detectDay ≥ 0`, by `victims` (V at `announceDay`: on the first report's data day, refreshed when that day is re-sampled), with `days` and `firstReport`;
- `silent`: reached by *E* and not announced: `count`, `victims`, `fell` and `coveredUp` (detected by *E*);
- `frozen`: announced and not reporting on *E* (the world's `noData`): `count`, official `cases`, `victims`.
A late attach without history after *E* (never done by the page) has no sample of *E*: official figures and true dead come from the jumped record (0 from a fresh attach), victims, gaps and cover-up victims from today's truth; `approx` is set.

**Invariants** (P6-3 to P6-6, the identity tool, `official.invariants`). **I1** before `announceDay_i` (always, if never announced): NONE, no report, cases, dead and active 0, `asOf` and `pub` −1, humans `pop0_i` (public flags still show). **I2** cases and dead (per country and world), `asOf` and the death data day never decrease. **I3** `casesRaw_i ≤ V_i(asOf_i)`, `cases_i ≤ max(1, V_i(asOf_i), deaths_i)`, `deaths_i ≤ Dt_i(asOfD_i)`, `active_i ≤ A_CAP·A_i(asOf_i)`, `humans_i ≥ pop0_i − max(1, V_i(asOf_i), deaths_i)` (the `deaths_i` terms since U1, A28). **I4** while down and after `fallDay_i` no publication but (a), the values the last report's; the day down ends publishes (d), or (a), with `t0 = dd = t`. **I5** only (a)–(d), at most one a day, in their precedence; `t − asOf ≤ lagC_i` unless clamped; (a) and (d) have `asOf = t`. **I6** the same seed gives identical records; two observers on one simulation agree; different seeds give different offsets. **I7** the world series are the sums; values finite and ≥ 0; the status follows the ordered list; `down` equals govDown at every sample; announced is never CLEAN or HIDDEN. **I8** `obs.clone` on day *d*, both continued, equals an uncloned observer. **I9** (U1) every report's cases are exactly `max(1, casesRaw_i, deaths_i)`, so never below its dead, and never decrease; the world's cases are ≥ its deaths every day (P6-4, P6-7, the identity tool).

**The government's count** (package 9, A32; `_knowStep`; kOn: `responses` and the hidden `ownFigures` on). From detection each government counts its active cases by the rules above with `detectDay` for `announceDay`, in the same floating-point order, so it equals `ZOfficial` on such a façade bit for bit (P9-2). Its constants, `_internal.REPORT`, are copies of the 13 it uses and `RING` 16. It samples after each day's step and after `seedOutbreak`, draws nothing and lives in the `_kn*` arrays (about 36 KB). Martial law reads its latest report, Cleared its zero reports (§2.6.1); nothing else does. It equals the fog view for a country that announced on detection, and ran ahead of it after a cover-up.

**Evidence**, as reviewer R-E verified it on 2026-10-12 (`GUIDE_EVIDENCE` quotes only fragments of it, U6-B):

| Topic | What the evidence says | Source |
|---|---|---|
| Infections missed (mild disease, COVID-19) | Antibody surveys found a median of about 51 infections per confirmed case worldwide in the third quarter of 2020 (about 1.9% reported), and 10.5 in the third quarter of 2021 (about 9.5%). In high-income countries of the Americas the ratio fell from 3.4 (29.4% reported) to 1.8 (55.6%) over the same year. By the third quarter of 2021, high-income countries in the Americas and Europe were near 2, and the African region was at 176.7 (0.6%). | Bergeri et al. 2022, *PLOS Medicine* 19(11):e1004107, doi:10.1371/journal.pmed.1004107 ([PLOS](https://journals.plos.org/plosmedicine/article?id=10.1371/journal.pmed.1004107)); figures from the text, not from Table 2 |
| Infections missed (severe, visible disease, Ebola) | In September 2014, CDC multiplied reported Ebola cases by 2.5 (about 40% reported), a factor derived by comparing modelled with reported beds in use in Liberia. In its update of 8 January 2015 (data to 27 December 2014), after consulting experts from the three countries, the factor was 2.0 for Sierra Leone and Guinea and 1.5 for Liberia (50–67% reported). | Meltzer et al. 2014, *MMWR* 63(Suppl 3) ([CDC](https://www.cdc.gov/mmwr/preview/mmwrhtml/su6303a1.htm)); CDC, "Updating the estimates of the future number of cases in the Ebola epidemic—Liberia, Sierra Leone, and Guinea, 2014–2015" (the page itself is misdated "January 8, 2014"; its Q&A dates the report 8 January 2015), and its Q&A. **Both CDC pages now return 404** (checked 2026-10-12). R-E confirmed archived copies: [the update](https://web.archive.org/web/20220810142655/https://www.cdc.gov/vhf/ebola/outbreaks/2014-west-africa/estimating-future-cases/december-2014.html) and [the Q&A](https://web.archive.org/web/20220808014038/https://www.cdc.gov/vhf/ebola/outbreaks/2014-west-africa/estimating-future-cases/qa-december-2014-estimates.html) (Wayback Machine, August 2022). The January 2015 factors therefore stay. No constant changes. |
| Infections missed (cholera) | An estimated 2.86M cases (1.3–4.0M) and 95,000 deaths (21,000–143,000) a year in endemic countries, from 2008–2012 data; most cases are not reported. Reports over 2008–2012 averaged 331,337 cases a year, 11.6% of the estimate (deaths 6.6%), and WHO puts official reporting at 5–10%. Africa: about 1.76M cases a year are estimated for the continent's endemic countries (the WHO African Region's 1.70M plus Sudan, Somalia and Djibouti), against 71,176 cases reported from 16 African countries in 2015, about 4% (the estimate and the report cover different years). | Ali et al. 2015, *PLoS NTD* 9(6):e0003832 ([PubMed 26043000](https://pubmed.ncbi.nlm.nih.gov/26043000/)), text and Tables 2–3; WHO, "Cholera, 2015", *Weekly Epidemiological Record* 91(38):433–440, 2016 (the 71,176) |
| Deaths missed (COVID-19, 2020–21) | WHO: 14.83M excess deaths against 5.42M reported, so 2.74× (about 36% reported). India: 4.74M excess against about 0.48M reported, so about 10×. The 0.48M is India's official count at the end of 2021 in WHO's COVID-19 data (481,770 on 2 January 2022), not a figure from the paper; IHME's own ratio for India is 8.3. IHME found 18.2M against 5.94M (3.07×), and negative excess in five locations (Iceland, Australia, Singapore, New Zealand and Taiwan). | Msemburi et al. 2023, *Nature* 613:130, doi:10.1038/s41586-022-05522-2; COVID-19 Excess Mortality Collaborators (Wang et al.) 2022, *Lancet* 399:1513, doi:10.1016/S0140-6736(21)02796-3; [WHO COVID-19 data](https://data.who.int/dashboards/covid19/data) (India's reported deaths) |
| Death registration capacity | The share of deaths registered, by WHO region (SCORE assessment, 164 countries): Europe 98%, the Americas 91%, Western Pacific 82%, South-East Asia 61%, Eastern Mediterranean 55%, Africa 10%. Nearly 40% of the world's deaths go unregistered. | WHO SCORE assessment, as given in the WHO fact sheet "Civil registration and vital statistics" (27 February 2024) ([WHO fact sheet](https://www.who.int/news-room/fact-sheets/detail/civil-registration-why-counting-births-and-deaths-is-important)) |
| Conflict and collapse | Damascus: about 1.25% (sensitivity range 1.00–3.00%) of COVID-19 deaths were reported by 2 September 2020. Aden: satellite images of cemeteries showed about 2,100 excess burials (2,120 from 1 April to 19 September 2020), with a peak weekly increase of 230% over the counterfactual. Official counts were tiny: Yemen as a whole had reported 600 COVID-19 deaths by 25 October 2020, and a later model put Aden's reported share at 0.8–8.0% of its COVID-19 deaths. | Watson et al. 2021, *Nat Commun* 12:2394, doi:10.1038/s41467-021-22474-9; Koum Besson et al. 2021, *BMJ Glob Health* 6(3):e004564, doi:10.1136/bmjgh-2020-004564 (the burial figures; the [LSHTM](https://www.lshtm.ac.uk/newsevents/news/2020/satellite-images-suggest-deaths-more-doubled-aden-yemen-during-intense-covid) release of 28 October 2020, on the preprint, gives "about 2,100" and Yemen's 600 deaths, and states the satellite-based peak as "about 250%" of baseline); McCabe et al. 2023, *Sci Adv* 9(23):eadg7676, doi:10.1126/sciadv.adg7676 (0.8–8.0%) |
| Frozen reports | Tanzania stopped publishing COVID-19 figures at 509 cases and 21 deaths (last official release 29 April 2020). On 8 June 2020 its president declared the country "coronavirus-free". GGA dates the stop to 8 May 2020, when WHO had logged the same 509 cases and 21 deaths. | BBC News, "Coronavirus: John Magufuli declares Tanzania free of Covid-19", 8 June 2020 ([BBC](https://www.bbc.com/news/world-africa-52966016)) (29 April, 509 and 21, the declaration); Buguzi, "Tanzania – Zero facts get in the way of the real Covid story" (sub-heading "Tanzania: the Covid data void"), Good Governance Africa, 15 March 2021 ([GGA](https://gga.org/facts-get-in-the-way-of-the-real-story/)) (8 May, 509 and 21) |
| Cover-up, then a jump | Beijing had reported 37 SARS cases. On 20 April 2003 it disclosed 339 cases and 402 suspected cases (about 11% had been shown), and the health minister and Beijing's mayor were removed from their Communist Party posts. AFP and AP reported the ministry's confirmed figure as 346, and AFP put the earlier figure at 44. | Irish Times, "China sharply raises reported SARS cases", 20 April 2003 ([Irish Times](https://www.irishtimes.com/news/china-sharply-raises-reported-sars-cases-1.473033)) (37, 339 and 402); Fewsmith, "China's Response to SARS", *China Leadership Monitor* 7, 2003 ([Hoover](https://www.hoover.org/sites/default/files/research/docs/clm7_jf.pdf)) (37 to 339 on 20 April); [WHO DON 21 April 2003](https://www.who.int/emergencies/disease-outbreak-news/item/2003_04_21-en) (Update 35: the 339 and the removals); [CIDRAP](https://www.cidrap.umn.edu/sars/chinese-sars-numbers-soar-disclosure-beijing-cases) (21 April 2003: "more than 10 times the number previously reported") |
| From outbreak to the world knowing | Over 1996–2014, the median outbreak took 20 days from its start to discovery and 32 days from its start to public communication. The longest delays were in Africa and the Eastern Mediterranean. This is already `ANN_MEAN`'s anchor, and the engine models it. | Kluberg et al. 2016, *EID* 22(10), doi:10.3201/eid2210.151956 ([CDC EID](https://wwwnc.cdc.gov/eid/article/22/10/15-1956_article)) |
| Case reporting delay | Korea: symptom onset to report averaged 3.2 days over January 2020–January 2022 (2.9–4.0 by region). Japan: the median delay from onset to confirmation fell from 10 days in late January 2020 to 6 in late February. China: the median time from onset to laboratory confirmation was 12 days (range 8–18) in early January 2020 and 3 (1–7) by early February. | Shim et al. 2022, *J Clin Med* 11(12):3269 ([MDPI](https://www.mdpi.com/2077-0383/11/12/3269)); Report of the WHO–China Joint Mission on COVID-19, 16–24 February 2020 ([WHO](https://www.who.int/docs/default-source/coronaviruse/who-china-joint-mission-on-covid-19-final-report.pdf)); Gloeckner, Krause and Höhle 2020, Japan nowcast, doi:10.1101/2020.03.18.20037473 ([medRxiv](https://www.medrxiv.org/content/10.1101/2020.03.18.20037473.full.pdf); a preprint) |
| Death reporting delay | In US surges, CDC's daily death counts (by date of report) trailed date-of-death data from 18 states (about 48% of US deaths) by about 8 days in spring 2020, not at all in summer 2020 and by about 2 weeks in winter 2020–21. The analysts found no clear lag figure from CDC. Separately, provisional all-cause mortality counts took on average 5.6 weeks to become complete (median 5 weeks, IQR 4–7; deaths from 3 April to 5 September 2020, 52 jurisdictions). States without electronic death registration were 4.8 weeks slower. | [COVID Tracking Project](https://covidtracking.com/analysis-updates/how-lagging-death-counts-muddied-our-view-of-the-pandemic) (Schechtman, 19 May 2021; surge lags); Rosenbaum et al. 2021, *J Public Health Policy* 42(4):536–549, doi:10.1057/s41271-021-00309-7 (the published version; its preprint, medRxiv doi:10.1101/2021.01.07.21249401, first gave 5.6 weeks for April–December 2020 and "about 4 weeks" slower) |
| Reporting cadence | By June 2021, 21 US states had stopped reporting at weekends; by mid-August 2021, 36 did not update their data every day. CDC's daily case and death series was updated until 20 October 2022, and weekly after that. WHO's case and death data are updated weekly; WHO stopped requiring daily reporting in August 2023. | [JHU Hub](https://hub.jhu.edu/2021/08/17/coronavirus-daily-state-reporting) (17 August 2021); CDC, "Weekly United States COVID-19 Cases and Deaths by State" dataset notes ([data.cdc.gov](https://data.cdc.gov/d/pwn4-m3yp)); [WHO COVID-19 data](https://data.who.int/dashboards/covid19/data) |

---

## 3. sim.js public API (exact)

sim.js is UMD:
```js
(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZSim=api;})(typeof self!=='undefined'?self:this,function(){'use strict'; /*…*/ return ZSim;});
```
It has no DOM access and no d3. Tests load it with `createRequire(import.meta.url)('../src/sim.js')`.

### 3.1 Static members and the DEMO criteria

```
ZSim.VERSION = "5"
ZSim.STATUS = {CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7}
ZSim.STATUS_LABEL = ["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]
ZSim.FLAG = {AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8,DENYING:16}
ZSim.VIA = ["none","origin","air","land","link","sea","road","domestic air","walkers"]
ZSim.CONSTANTS = {…§2.3}                  // frozen, 90 entries
ZSim.PARAM_META = [ {key,label,group,advanced,unit,steps,labels?,decimals,help} … ]   // 14, order of §2.3
ZSim.DEFAULT_PARAMS = {…}                 // frozen, 25 keys (§2.3)
ZSim.PRESETS = {shambler:{id,label,blurb,params}, sprinter:…, lurker:…, revenant:…}
ZSim.PRESET_ORDER = ["shambler","sprinter","lurker","revenant"]
ZSim.DEMO = {patientZero:"076", preset:"sprinter", seed:184, startDay:20, seedCount:5}
ZSim.flightTurn(incubDays, km) → {hours, p1, p2, q12}      // in-flight turning for one trip (§2.8.2)
ZSim.defaultRegion(world, key) → index within the country of its default patient-zero region (0 for a one-pool country)
ZSim._internal = {mulberry32, hash32, rnd, poisson, binom, monthBlend, haversineKm, MONTH_MID, fnv1a32, regionTurn, AIR_MINOR_PER_DAY, REPORT}
```
`createWorld`, `createSim`, `runHeadless`, `strainOf`, `fmtCount`, `fmtPop`, `nameOf`, `regionNameOf`, `encode` and `decode` are in §3.2–§3.6. `VERSION` is "5" since package 9 ("4" from realism package 4).

**The DEMO criteria.** `DEMO.seed` and `startDay` are chosen with `tools/pick-demo.mjs`, which scans seeds 1–500. The first frame must show all of:
- at `startDay`: 8–16 countries reached (mapped countries: small countries do not count), on ≥ 2 continents (UN regions, `world.region`), ≥ 1 detected, and ≥ 1 air arrival within the last 3 days;
- by day 120: ≥ 6 `fallen` events;
- the run ends `fell`.

Among those, prefer a seed whose first frame (startDay about 20) shows air arrivals on ≥ 2 continents outside South America (the Americas split at South America) and whose run ends `fell` between days 100 and 130. `pick-demo` ranks the candidates (startDay near 20, more continents and arcs, about 12 countries tinted, fall day near 115). The current choice is **seed 184, startDay 20** (package 9's re-pick, A32), kept while it meets the criteria and preferences (§2.12). Its first frame: 12 mapped countries reached on 4 continents, all detected, 3 air arrivals in the last 3 days and 9 arcs; zombie flights from São Paulo reach the United States, Russia and Cyprus (day 16), South Africa, Iran, Latvia and the United Kingdom (17), and Norway, Peru and Ireland (18), and Mexico is reached overland from the United States (17); domestic flights carry the infection to three more Brazilian regions by day 20; Brazil detects on day 3, admits its outbreak on day 13 after 10 days of denial and declares martial law on day 27, ordered on its own report of day 23. By day 120, 101 countries have fallen, 89 of them mapped; the world falls on day 108, and the last stand is Qinghai, China.

### 3.2 World

`ZSim.createWorld(zdata) → world`. It validates and precomputes (§2.2), and throws an `Error` with a clear message if keys are inconsistent or the region data break a rule of §2.2.6. Fields (read-only):
```
world = { n, countries: zdata.countries, airports: zdata.airports, keyToIndex: Map<string,number>, isoToKey, keyToIso,
          inhabited: Uint8Array, inhabitedCount, W0, point: Uint8Array, ruleCount,
          pop0, gov, health, mil, tempC, latSign, lag, lockLag: Float64Array(n),       // per-country data and lags
          c, q, G, reach, amp, hideCap, intlShare, airDaily: Float64Array(n),
          medians: {healthIndex, milIndex, govIndex, gunsPer100, urbanPct},
          region: Int16Array(n) /* continent */, regionNames,
          tMonthly: Float64Array(n*12), hasTM: Uint8Array(n),
          airFrom: Int32Array(n+1) /*CSR*/, airTo: Int32Array, airPerDay: Float64Array, airFromApt, airToApt: Int32Array, airKm: Float64Array,
          top5Air: Int32Array(n*5) /* -1 padded */,
          landFrom: Int32Array(n+1), landTo: Int32Array, landIsLink: Uint8Array,
          landShare, landMult, landB, landShareE, landShareZ, landVolume, landLenKm, landTerrain: Float64Array(landFrom[n]),
          landClass: Uint8Array, borderScale, proxyK, zLenNorm,
          seaFrom: Int32Array(n+1), seaTo, seaRoute: Int32Array, seaKind: Uint8Array, seaVol, seaShareE, seaExShareE: Float64Array,
          nR, N, split, splitCount, rFirst, rCountry, nodeCountry, rName, rId, rPop0, rArea, rUrban, rLat, rLon, rHideCap, rTM,
          rAirW, rAirAcc, rAirIn, rCapital, rThe, riFrom, riTo, riG, riZ, riA, riKm, riD, lrFrom, lrReg, lrF, lrB, srFrom, srReg,
          rDebitMax, rDefault, agFrom, agReg, rGroup, arOff, arW, arP, arQ, adOff, adW, aaOff, aaW, aMinor, adBar, aaBar }
world.indexOf(key) → number (-1 if unknown)
world.tempAt(i, doy) → °C                 // country i on day-of-year doy (0 = 1 January)
world.rTempAt(r, doy) → °C                // region r
```
`_`-prefixed world properties are private caches (for example `_seaRouteKind`, `_rApts`, `_turnCache`). The air network is built here unless `zdata.air` gives an explicit edge list.

### 3.3 Simulation instance

`ZSim.createSim(world, params?, seed = 1, opts = {history: true}) → sim`. `params` is merged over `DEFAULT_PARAMS` and clamped (§2.3). `opts.history = false` skips the per-country and per-region history arrays; the global history is always kept.

| Member | Type and semantics |
|---|---|
| `sim.world`, `sim.seed` (uint32), `sim.params` | `params` is a frozen copy; `setParams` replaces it |
| `sim.day` | Integer; 0 before the first step |
| `sim.n`, `sim.N` | Country count (204) and node count |
| `sim.state` | `{S,E1,E2,Z,C,X,R: Float64Array(n), mode,status,flags,via: Uint8Array(n), firstDay,detectDay,announceDay,lockDay,collapseDay,fallDay,airDay,borderDay,source,viaFromAirport,viaToAirport: Int16Array(n)}`; the compartments and `mode` are views of nodes 0…n−1. Live; never reassigned |
| `sim.rstate` | `{S,E1,E2,Z,C,X,R,mode}` views of nodes n…N−1 |
| `sim.rFirstDay`, `rOverDay`, `rFallDay`, `rVia` | Region stamps (§2.9) |
| `sim.behaviour` | `{A, D, F, fatigue, learn, K, cordon}` (§2.7.4–§2.7.6), deep-copied by `clone()` |
| `sim.landFlowE`, `sim.seaFlowE` | Cumulative bitten movers per land/link edge and per sea edge |
| `sim.globalAlertDay` | Integer or −1 |
| `sim.seedOutbreak(key, n = 5, opts = {})` | Moves `n` (an integer, 1–1000) from S to E1 of the country's default region (`world.rDefault[i]`) or of `opts.region` (an index within the country's regions, or a region name, exact and case-insensitive). On a split country it throws for an unknown name or an index out of range; on a one-pool country (or under `regions: false`) `region` 0 or undefined is accepted and ignored and any other value throws, except that under `regions: false` a split country also accepts its default region's index. Status becomes HIDDEN if CLEAN or CLEARED; `firstDay = day`; `via = 1`; the region's `firstDay`/`via` are set; emits `outbreak`; rewrites today's history row. A Cleared country that had announced stays announced, and a country with S < 1 is left alone. Throws on an uninhabited or unknown key |
| `sim.step(days = 1)` | Advances up to `days` days; returns `true` if at least one day ran |
| `sim.runTo(day)` | Steps until `sim.day === day` or an outcome is set |
| `sim.history` | Global daily series, each a `Float64Array(maxDays+1)` valid on `[0, sim.day]`: `humans` (S+E+R), `bitten` (E1+E2), `zombies` (transit included), `dead` (C+X), `newBites`, `newDeaths` (human→C/X/Z flows that day, including passengers who turned in flight and breaches), `reached`, `infected` (M > 0), `detected`, `collapsed`, `fallen`, `cleared`, `hidden` (ΣR), `announced`, `denying`, `fallenRule`, `regionsReached`, `regionsOverrun`, `regionsFallen` and `walkers` (zombies in transit). These are `HIST_KEYS`, which `clone()` copies |
| `sim.hist` | `null` if `opts.history` is false. `{S,E,Z,D,R: Float32Array((maxDays+1)*n), status,flags: Uint8Array((maxDays+1)*n), rZ, rO: Float32Array((maxDays+1)*nR) or null}`. Index `day*n + i` (`day*nR + r` for the region rows: zombies and open people at the end of each day). E = E1+E2, D = C+X, S is S only |
| `sim.dayView(day)` | `{S,E,Z,D,R,status,flags}`: subarray views of `hist` for `day ≤ sim.day` |
| `sim.regionView(day)` | `{Z, O}` views of the region rows |
| `sim.countryHistory(key)` | `{S,E,Z,D,R: Float32Array(day+1), status,flags: Uint8Array(day+1)}` (copies) |
| `sim.regionHistory(r)` | `{Z, O}` (copies) |
| `sim.events` | Array of events (§2.9), append-only |
| `sim.flights` | Flight records from the **last simulated day only**: `{day, from, to, fromKey, toKey, fromAirport, toAirport, mode:'air'|'land'|'link'|'sea', count, seeded, zombies, contained, km, route, fromRegion, toRegion}` (§2.8.6). Sorted: seeding records first, then by count |
| `sim.flightsSince(day)` | Flight records with `f.day > day`, from a 7-day ring |
| `sim.outcome` | `null`, or `{type:'fell'|'contained'|'survived', day, summary, endedAt?}` (§2.10) |
| `sim.endedAt` | `{type, day}` or null (runOn only, §2.10) |
| `sim.setParams(partial)` | Only keys in group `response` are accepted (others throw). Applies from the next step, emits an `intervention` event, returns the new params. Lowering `travelPolicy` cancels closures not yet in effect (§2.6.1 rule 8) |
| `sim.setOverride(key, {air?, border?})` | Values `'auto'`, `'closed'` or `'open'` (anything else throws). Applies from the next step and emits an `intervention` event. `sim.overrides` is a `Map<key, {air, border}>` |
| (finished run) | Once `outcome` is set the run is read-only: `setParams`, `setOverride` and `seedOutbreak` still validate their input (and throw on bad input) but change nothing and emit nothing; they return the current params, the current override and the sim |
| `sim.explain(key)` | Below |
| `sim.clone()` | Deep, independent copy: state and node buffers (views rebuilt), every PRNG state, history, events, overrides, params, outcome, `endedAt`, `behaviour`, the flow counters, every private per-country and per-region array, transit |
| `sim.massError()`, `sim.regionError()` | §2.11 |
| `sim.monthOf(day)` | 0–11, the calendar month of the sim day |

`sim.explain(key)` returns the current day's rates (the stored F, learn and cordon of the latest step):
```
{ key, day, status, T, humansLeftFrac: (S+E1+E2+R)/pop0, openFrac: (S+E1+E2)/pop0,
  beta: {base, contact, cold, response: 1−π, fear: 1−φF, behaviour: 1−B, source: 'orders'|'fear'|'none', cordon: 1−CORDON_BETA·cordon, panic: 1, total},
  alpha:{base, guns, military, collapsed: boolean, toughness, learning, total},
  isolation: κ (with the cordon cost), capture: σ/(1+Z/Zcap), decay: μ, readiness: r, resp,
  Rt,                                       // below; 0 when P = 0
  attrs: {healthIndex, milIndex, govIndex, gunsPer100, urbanPct, density},
  hiding: {hidden: R, share: R/pop0, cap: hideCap/pop0, drive, inflow: HIDE_RATE·drive, breach: rb, comingOut, density: Pd/P},
  fear: {awareness: A, level: f, fatigue, trust, F, travel: 1 − FEAR_AIR·F},
  cordon,                                   // 0..0.6
  announce: {detectDay, announceDay, denying, plannedDay: _annAt, leak},
  regions: [{region, name, pop0, open, Z, T, Rt, firstDay, overDay, fallDay}] | null,
  walking }                                 // the country's zombies in transit (0 for a one-pool country)
```
- `beta.source` says which term set B: `'none'` when B < 0.005, otherwise `'orders'` if π ≥ φF, else `'fear'`. `hiding.comingOut` is `zp0 < HIDE_SAFE && R > 0`; `hiding.density` ≥ 1, > 1 when the floor binds, 1 when P = 0. `announce.leak` is today's leak probability `1 − exp(−LEAK_BASE·(1 + log10(1 + Z)))` while denying, else 0.
- Every field is finite. For an uninhabited country every number is 0 except the factors `beta.fear`, `beta.behaviour`, `beta.cordon`, `beta.panic`, `alpha.learning`, `fear.fatigue`, `fear.travel` and `hiding.density`, which are 1; `beta.source` is `'none'`, `hiding.comingOut` false and `announce` is `{-1, -1, false, -1, 0}`.
- Rt (P > 0): `p_turn = (ρ2/(ρ2+κ))²`, `p_rean = ζ/(ζ+ω)`, `Rt = β·(S/Pd)·min(1,S/pop0)^q·[(1−φ)p_turn + φ·p_rean] / (α·(Hopen/Pd)·(1 − (1−h)p_rean) + μ + capture)`.
- **A split country:** the national-sum Rt would mislead (the zombies sit in overrun regions while the open people are elsewhere), so `Rt` is the zombie-weighted mean `Σ Z_r·Rt_r / Σ Z_r` over its regions (walkers in transit left out; region 0's Rt when no region has a zombie), where `Rt_r` uses the region's S, open people, Z, pop0 and temperature with the national factors and capture. `hiding.drive`, `inflow` and `density` are weighted by the open people, `hiding.breach` by the hidden people, `comingOut` is true when the R-weighted `zp` is below `HIDE_SAFE` and R > 0; with zero weight, region 0's value. `T`, `beta.cold`, `decay` and every other field stay national. With `regions: false`, or for a one-pool country, every field is the one-pool value, `regions` is null and `walking` 0.

### 3.4 Batch and helpers

```
ZSim.runHeadless(world, params, seed, patientZeroKey, {maxDays?, seedCount = 5} = {})
  → {outcome, humansLeftFrac, zombiesPeak, countriesReached, countriesFallen, endDay,
     countriesReachedRule, countriesFallenRule, regionsOverrun, regionsFallen}
```
`runHeadless` creates a sim with `history: false`, seeds the default region and runs it to the end; `humansLeftFrac` includes hiders.

`ZSim.strainOf(params) → presetId | "custom"`: it compares the 9 strain keys exactly.

### 3.5 Formatting and names

These live in sim.js so text is consistent across the engine and the UI:
- `ZSim.fmtCount(x)`: below 1000, the integer with thousands separators; otherwise 3 significant figures with the suffixes K, M, B (`5.21B`, `41.2M`).
- `ZSim.fmtPop(x)`: for example `212 million`, `3.4 billion`, `56,700`.
- `ZSim.nameOf(world, keyOrIndex, opts = {}) → string`: the display name for running text, from `countries[i].name`, with the definite article when the row has `the: true` (§4.1): `"the United States"`. `opts.cap = true` capitalises the first letter (`"The United States"`; `"Brazil"` unchanged); `opts.article = false` returns the bare name (`"United States"`). `keyOrIndex` is a country key (string) or index (number); an unknown key or index gives `""`. It also accepts raw ZDATA in place of a world. The engine uses it for every country name in event text and the UI for every running-text name.
- `ZSim.regionNameOf(world, r, opts = {}) → string`: a region's name for running text, with "the" where `world.rThe[r]` is 1 ("the Northeast", "the Urals"); `opts.cap` and `opts.article === false` as in `nameOf`. Every region event text uses it. `lastStand.name` and `explain().regions[].name` stay the plain name.

### 3.6 Scenario codes Z1–Z3

`ZSim.encode({patientZero, seed, params, region}) → code`:
- **Z2** (written for the default region, or when `region` is absent): `Z2-{ISO3}-{seed36}-{14 digits}`, for example `Z2-BRA-1-75562253245102` (the Shambler defaults from Brazil, seed 1). The second field is the patient zero's `iso3` (all 204 are unique, including `CYN`, `SOL`, `XKX` and the point countries, so `Z2-SGP-…` is valid); the third is the seed in uppercase base 36; the last is one base-36 digit per `PARAM_META` entry in order, the index of the value in `steps` (the nearest step).
- **Z3** (any other region, region 0 included when it is not the default): `Z3-{ISO3}-{seed36}-{14 digits}-{r36}{cc}`, where r36 is the region's index in its country's list in base 36 (one character; at most 24 regions) and cc are two check characters, `fnv1a32(regionId) mod 1296` in base 36, zero-padded and upper-case (FNV-1a, 32-bit, over the id's ASCII bytes).
- `encode` normalises like `createSim` (merged over `DEFAULT_PARAMS` and clamped; a missing seed is 1). It throws for an unknown or uninhabited patient zero, which `decode` would reject.

`ZSim.decode(code) → {patientZero, seed, params, region} | null`, case-insensitive:
- `Z3-…` with 14 digits and a region part; null for a Z3 whose country is not split, whose index is out of range, or whose check characters do not match the region now at that index (a code made on other data then fails instead of starting elsewhere);
- `Z2-…` with exactly 14 digits;
- `Z1-…` with exactly 13 digits (the format before the cordons lever): digit k maps, in order, to the 14 META entries with `cordons` skipped, and `cordons = 0`. The §3.6 example `Z1-BRA-K3J9Q-7556225324512` still decodes;
- Z1 and Z2 decode with the default region's index (`ZSim.defaultRegion`);
- anything else is null (a 14-digit Z1 or a 13-digit Z2 too).

A code replays on the current engine and data, so after an engine or data change its run differs from before; reordering or regrouping regions is a data change, listed in the README.

### 3.7 Private members relied on by tests and tools

These private members are part of the contract: a change must keep them (§7.3). Tests and tools read or write `_stepOne` (the one-day step, which `step` calls), `_finish` (replaced by the harness's run-on shim on old engines), `_rng`, `_arng`, `_orng`, `_rrng`, `_drng`, `_grng` (streams), `_annAt`, `_airAt`, `_borderAt`, `_lockAt`, `_zeroDays`, `_clearDay`, `_arrDay`, `_govDown`, `_knowStep` and the 16 `_kn*` members (kOn only, §2.13), `_tp`, `_impA`, `_impEdge`, `_hideEp`, `_relR`, `_fearSent`, `_hidingSent`, `_trZ`, `_trN`, `_tZ`, `_T`, the node arrays `_nS`, `_nE1`, `_nE2`, `_nZ`, `_nC`, `_nX`, `_nR`, `_nMode`, `_sumCountry`, and the world's `_seaRouteKind` and `_rApts`; and every `ZSim._internal` export. A field that a later change restructures is listed, with what still covers it, in that change's report. The guide's six formula expressions (§5.8) must stay verbatim in `src/sim.js`.

### 3.8 `ZOfficial` (`src/official.js`)

UMD like sim.js (`root.ZOfficial`), with no DOM, d3 or `Math.random`; the page inlines it after sim.js (§4.2), and tests load it with `createRequire`. The model is §2.13.
```
ZOfficial.VERSION = "1"
ZOfficial.CONSTANTS = {…§2.13}                  // frozen, 19 entries
ZOfficial.OSTATUS = {NONE:0,OUTBREAK:1,LOCKDOWN:2,NODATA:3,FALLEN:4,CLEARED:5,UNINHABITED:6}
ZOfficial.OSTATUS_LABEL = ["No reports","Outbreak","Martial law","No data","Fallen","Cleared","Uninhabited"]
ZOfficial.observe(sim) → obs                     // attaches and samples sim.day
ZOfficial.lagOf(world, i) → {cases, deaths}      // lagC_i, lagD_i (days)
ZOfficial.caseShare(world, i, params, sinceStart = Infinity) → a_c
ZOfficial.deathShare(world, i, sinceStart = Infinity) → a_d
ZOfficial._internal = {hash32, STATUS, FLAG, PUBLIC_FLAGS}      // its own copies (P6-1)
obs.sim, obs.firstDay, obs.lastDay, obs.approx
obs.sample()
obs.view(day) → {cases, deaths, active, humans: Float64Array(n), status: Uint8Array(n) /* OSTATUS */,
                 flags: Uint8Array(n) /* public bits */, asOf, pub: Int16Array(n)}
obs.reports(key) → {pub, asOf: Int16Array, cases, deaths, active: Float64Array}
obs.world → {cases, deaths, active, humans, reporting, noData, knownFallen, knownFallenRule: Float64Array(maxDays+1)}
obs.reveal() → {day, world: {cases, deaths, fallen, fallenRule: [official, true]}, gaps: [{key, cases, victims, ratio}],
                coverups: [{key, detectDay, announceDay, days, victims, firstReport}],
                silent: {count, victims, fell, coveredUp}, frozen: {count, cases, victims}}
obs.clone(sim2) → obs2
```
- `observe` throws without a simulation, on an engine without `state.announceDay` and for an invalid world or `maxDays`; `sample` for a day before `lastDay` or past `maxDays`; `clone` unless `sim2.day === lastDay`; `reports` for an unknown key (it returns copies, cases as published: `max(1, casesRaw, deaths)`). `caseShare` and `deathShare` are pure.
- `view(day)` clamps the day and gives each country's latest report published by then, with that day's public status and flags; it is cached until the next sample. It and `obs.world` (live arrays) are read-only. Nothing is stored on `sim` or `world`.
- Private members tests and tools read: `_nrep`, `_down`, `_downDay`, `_ost`, `_logPub`, `_logAsOf`, `_logAsOfD`, `_logCases` (the counted cases), `_logDeaths`, `_logActive`, `_casesRaw`, `_curV`, `_snapD`, `_tD`, the world arrays `_w*`, `_cap`, `_off`, `_gapDays`, `_jumpDays`, `_viol`.

---
## 4. Data and build

### 4.1 ZDATA and `tools/zdata.mjs`

`export async function buildZData({root = process.cwd(), quiet} = {}) → zdata` (a plain object that JSON-serialises; its signature, `countries[].{iso3, key, neighbors}` and its neighbour pairs are relied on by `tools/borders.mjs`). `export function zdataHash(zdata) → string`: the sha256 (hex) of `JSON.stringify` of the ZDATA without `builtAt`; the harness stores it and `build.mjs` compares it. `node tools/zdata.mjs [--json out.json]` prints a summary (the number of sea routes per kind and of one-way directions among it) and optionally writes the ZDATA. Steps:

1. **Read inputs:** `data/countries-110m.json`, `data/countries.json` (falling back to concatenating `data/countries.part*.json`), `data/airports.json` (if missing, warn and use virtual airports only), `data/climate.json`, `data/borders.json`, `data/sea.json` and `data/regions.json`.
2. **Order:** `geoms = topo.objects.countries.geometries`; geometry index *i* is country index *i* (0–176), keyed `g.id ?? g.properties.name`; throw if a key has no row. The rows with `point: true` follow, sorted by key, as indices 177–203. A `point` row whose key has a geometry throws; a row with neither a geometry nor `point: true` is warned about and ignored.
3. **Countries:** each country is `{...row, index, key, shortName, the, inhabited, neighbors: [keys], links: [keys], centroid: [lon, lat], airports: [airport indices], tMonthly?, intlShare?}` (`shortName` is the geometry's name, or `name` for a point row; `src` and `landBorders` are dropped).
   - `inhabited = !["010","260"].includes(key)`.
   - `intlShare` only for the countries in `INTL_SHARE` (USA, CAN, JPN, RUS, BRA, AUS, IND, each with its source in a comment).
   - `the` (boolean) is true exactly for `THE_ISO3`: the Bahamas, the Central African Republic, the Democratic Republic of the Congo, the Republic of the Congo, the Dominican Republic, the Falkland Islands, the French Southern and Antarctic Lands, the Gambia, the Netherlands, the Philippines, the Solomon Islands, the United Arab Emirates, the United Kingdom, the United States, the Maldives and the Marshall Islands. Czechia, Côte d'Ivoire, Western Sahara, Northern Cyprus, Sudan, Ukraine, Lebanon, Palestine, Somaliland, Comoros and Seychelles take no article.
   - **Missing fields:** fill a missing or null numeric attribute with the median of the same `subregion`, then `region`, then the world, and print each fill.
4. **Neighbours:** `topojson.neighbors(geoms)`, mapped to keys; inhabited pairs only, sorted by index. A point country's neighbours are its `landBorders` (inhabited keys), symmetrised into the other side's list.
   - **Overseas-territory borders are dropped.** For each pair, find the polygons of each country that carry the shared arcs. If, for one country, none of them is its largest polygon (by `d3.geoArea`) and their nearest vertex is more than `OVERSEAS_KM` (1500 km) from that largest polygon, the pair is an overseas-territory artefact: print it and drop it from both lists, unless `BORDER_ALLOW` keeps it. The 110m data have two such pairs, France–Brazil and France–Suriname (French Guiana, 6,517 km from metropolitan France). `BORDER_ALLOW` keeps Indonesia–Papua New Guinea (1,298 km) and Indonesia–Timor-Leste (1,045 km). The other off-main borders are under 1500 km and stay: Malaysia–Thailand (603 km), Russia–Poland and Russia–Lithuania (Kaliningrad, 371 km), UK–Ireland (59 km), Angola–Republic of the Congo (Cabinda, 38 km) and Turkey–Greece/Bulgaria (East Thrace, 23 km). USA–Canada is never flagged. The builder prints every off-main border and what it did with it.
5. **Links:** take `extraLinks` (point rows' included), symmetrise them, drop any that are already neighbours, and drop uninhabited countries or unknown keys (warn). Sort by index.
6. **Centroid:** `d3.geoCentroid` of the **largest polygon** by `d3.geoArea`, from `topojson.feature`, rounded to 3 decimals; a point country's centroid is `[capital.lon, capital.lat]`, rounded to 3 decimals.
7. **Airports:** the rows with a valid key, sorted by `paxM` descending, each with an added `country` index (`src` dropped). For each inhabited country with `airPaxM > 0` and no airport, append a virtual airport `{iata: "", name: capital.name, city: capital.name, key, lat, lon, paxM: airPaxM, country, virtual: true}`; real airports get `virtual: false` and may carry `domestic: true` (AEP, CGH, LGA).
8. **Air network:** none; `createWorld` builds it (§2.2.2). An explicit `air` list is still honoured by the engine.
9. **Climate:** from `data/climate.json` (`countries[key] = {monthly[12], annual, nCities, popCovered}`, keyed by country key or iso3), each country's `tMonthly`, its 12 monthly means in °C rounded to 0.1. A row without 12 finite values is ignored with a warning; a country without a row keeps the engine's fallback, and the builder lists those. With the shipped file all 204 countries have one.
10. **Land borders:** `borders = [{a, b, popA, popB, cls?, lenKm?, terrain?, vol?}]` (country keys, `a` before `b` by index; each optional field copied when the source pair has it) and `closedBorders = [{a, b, mult, reason}]`, both sorted by index. Pairs that name an unknown country are dropped with a warning; pairs that are not land neighbours here (an overseas-territory cut, a link) are dropped with a note. If any pair carries `cls`, the set with `cls: "closed"` must equal `closedBorders`, or the builder throws. `elev80`, `bloc` and `volSrc` stay in `data/borders.json`. The shipped file has 319 pairs and 21 closed borders.
11. **Sea:** `sea = [{a, b, kind, name, vol: [ab, ba], portA, portB}]` from `data/sea.json`, with country keys, `a` before `b` by index, sorted. When the index order differs from the iso3 order, `vol` and the ports swap with `a` and `b`. `vol[0]` is the `a → b` direction: a number (documented, persons a day), `null` (documented, flat stand-in) or `0` (not documented). A route between land or link neighbours without `alsoLand` is a data error and throws. `source`, `volSource`, `estimate`, `portNames` and `alsoLand` stay in `data/sea.json`.
12. (`builtAt`: an ISO string.)
13. **Regions:** `regions = {version: 1, rows: [[countryKey, id, name, pop, areaKm2, urbanPct, lon, lat, capital0or1, [airport indices], [12 tMonthly], the0or1]], adj: [[ra, rb, kmCentroid, bandA, bandB, kind]], borders: [[r, neighbourKey, f]], links: [[r, partnerKey]], sea: [[r, seaRouteIndex]]}` from `data/regions.json`, rows in engine order (country index, then population descending), indices into `rows`, `zdata.airports` and `zdata.sea`. The 12th row element is 1 when the region's id is in `THE_REGION_IDS` (41 regions whose name takes "the"); the engine reads a missing element as 0. Unknown references are dropped with a warning; a split country left with one region is dropped whole with a warning. Without `data/regions.json` the block is empty and every country is one pool.
14. **Return** `{version: 5, topo, countries, airports, borders, closedBorders, sea, regions, builtAt}`. The topo keeps its 177 geometries. Older versions (1: an `air` edge list and no borders; 2: no border classes; 3: no point rows or sea; 4: no regions) still load.

### 4.2 `build.mjs` and the page

- **Usage:** `node build.mjs` writes `dist/index.html`, an artifact **fragment** with no doctype, `html`, `head` or `body` (the artifact host wraps it in its own page and runs it in a sandboxed frame), and `dist/preview.html`, the same fragment inside a copy of the host skeleton (`PREVIEW_HEAD`, `PREVIEW_TAIL`) for local viewing. It prints each size and whether the realism scores are fresh. `build({root, outFile, previewFile, zdata, maxBytes, quiet})` is exported for `test/build.test.mjs`; the file runs the build only when invoked directly.
- **Template** (`src/index.html`): it starts with `<title>Zed Atlas</title>`, then the Google Fonts preconnects to fonts.googleapis.com and fonts.gstatic.com and the stylesheet link (`https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap`), then `<!--@STYLES-->`, the body skeleton (§5.3), and at the end the two pinned CDN scripts (`CDN_SCRIPTS`), written literally before `<!--@ZDATA-->`:
  ```html
  <script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>
  ```
- **Placeholders** (`PLACEHOLDERS`, each exactly once, in this order: an unknown, missing or duplicated placeholder fails the build; `<!--@REALISM-->` must come after `<!--@ZDATA-->`):

  | Placeholder | Replaced with |
  |---|---|
  | `<!--@STYLES-->` | `<style>` + css + `</style>` (css must not contain `</style`) |
  | `<!--@ZDATA-->` | `<script>window.ZDATA=` + JSON + `;</script>` |
  | `<!--@REALISM-->` | `<script>window.ZREALISM=` + JSON + `;</script>` |
  | `<!--@SIM-->` | `<script>` + sim.js + `</script>` |
  | `<!--@OFFICIAL-->` | `<script>` + official.js + `</script>` (after `<!--@SIM-->`, before `<!--@APP-->`, or the build fails) |
  | `<!--@APP-->` | `<script>` + app.js + `</script>` |

- **Escaping.** Inlined JavaScript rewrites `</` as `<\/` and `<!--` as `<\!--` (`escapeScript`); inlined JSON writes `<\/`, `<!--`, ` ` and ` ` (`serializeData`). The output has exactly one `</script` per real script element (2 CDN + 5 inline, `INLINE_SCRIPTS`), and the template may not contain document-level tags.
- **Size:** the build fails if the fragment is over 2 MB (`MAX_BYTES`). It is about 1.2 MB (1,075,837 bytes before package 5 and 1,098,433 after; package 5's acceptance held it at or under 1,100,000 bytes; package 6's holds it at or under 1,200,000: 1,191,149 from its page builder, 1,193,951 after U1, 1,194,650 after the final review's fixes, 1,194,695 after the user's confirmations; package 7's at or under 1,210,000: 1,198,763; package 8's at or under 1,203,000: 1,199,895; package 9's at or under 1,215,000: 1,213,476).
- **`window.ZREALISM`** (the guide's realism scores; only scores, never reference dates): `{version: 1, source: REALISM_FILE, zsimVersion, simSha256, zdataSha256, stale, rows}` built from the rows of `REALISM_FILE` (`tools/realism-v8.json`) whose id is in `ZREALISM_ROWS`: `covid.rho`, `covid.full`, `covid.baseDist`, `covid.basePax`, `h1n1.rho`, `h1n1.full`, `h1n1.baseDist`, `h1n1.basePax`, the six `heldout.*` rows, `climate.maeAll`, `borders.korPrk`, `borders.indChn`, `borders.usLand`, `flights.bitten1000`, `tail.brazil`, `tail.world`, `personalities.shambler`, `personalities.sprinter`, `personalities.lurker`, `personalities.revenant`, `demo.end`, `regions.timingOff`, `regions.timingOn`, `regions.timingStepOff`, `regions.timingStepOn`, `regions.holdout`, `regions.holdoutDetail`, `regions.data`, `perf.futures` and `regions.origins`. Each row is `{id, label, value, display, target, status, heldOut}` plus, when present, `rhoDist`, `rhoPax`, `ci90`, `n`, `ge15`, `ge120`, `never`, `allOverrun {median, n}`, `origins`, `preRegistered {target, met, carriesTarget}`, `leftOut` (the holdout's countries with no measured run), `usa {on, off}` and the near-limit flag `near` as `{warn, text}` only (§7.4).
  - **Staleness:** the build computes the sha256 of `src/sim.js`'s bytes and `zdataHash(ZDATA)` and compares them with the file's `engine.simSha256` and `engine.zdataSha256`; `stale` is true when either differs or is missing, and the build prints a warning naming the file to regenerate. Acceptance requires `stale: false`. `src/official.js` is not the engine: the scores stay fresh on `src/sim.js` and the ZDATA alone.
  - If the file is missing, `window.ZREALISM` is `null` and the build warns. The build fails if the JSON is over 16 KB (`REALISM_MAX_BYTES`).
- **The page's network rules:** scripts load only from cdnjs.cloudflare.com and cdn.jsdelivr.net, stylesheets only from Google Fonts; there are no fetch or XHR calls, dialogs, pop-ups or downloads; elements are shown and hidden with the `hidden` attribute.

### 4.3 Data files, sources and licences

ZDATA is built from `data/` and inlined into the page; validation data and downloads never are. Credit lines below are exact.

| Data | Source | Licence and credit |
|---|---|---|
| Map (`countries-110m.json`) | Natural Earth 110m admin-0 countries, as TopoJSON | public domain |
| Country attributes (`countries.json`, 177 geometry rows) | the project's estimates (population, area, urban share, GDP per head, governance, health, military and guns indices, `airPaxM`); `country-ids.txt` lists the 177 geometry keys | estimated figures; the help credits them as estimates |
| Small countries (the 27 rows with `point: true`; each row's `src` names its sources) | World Bank WDI 2025 (population SP.POP.TOTL, area AG.SRF.TOTL.K2, urban share SP.URB.TOTL.IN.ZS, GDP per head); World Bank WGI 2025 Government Effectiveness (GOV_WGI_GE.SC) and the WHO/World Bank UHC service coverage index 2021 (SH.UHC.SRVS.CV.XD), each quantile-mapped onto the mapped countries' govIndex and healthIndex; the Small Arms Survey 2017 annex (civilian firearms per 100 people); the CIA World Factbook (Monaco's area, 2.1 km²); GeoNames cities15000 (capitals); military index by design judgment on the existing scale | World Bank: CC BY 4.0. CIA World Factbook: public domain. GeoNames: CC BY 4.0. Small Arms Survey figures: cited facts |
| Airports (`airports.json`, 383) | passenger totals; the small countries' airports from their operators' published totals (2023 where published; each row's `src` names it); 16 small airports with no published total keep a design estimate, marked `src.estimate: true` (SID, RAI, HAH, SEZ, TMS, UVF, GND, SVD, ANU, DOM, SKB, APW, TBU, TRW, PNI, MAJ); SIN, HKG and BAH re-keyed to Singapore, Hong Kong and Bahrain | facts, cited in the file; estimated traffic credited as estimates. Nothing derived from OpenFlights (ODbL) is shipped |
| International shares (`INTL_SHARE` in `tools/zdata.mjs`) | national statistics for 2019: BTS (USA), Statistics Canada, MLIT (Japan), Rosaviatsia, ANAC (Brazil), BITRE (Australia), Airports Authority of India. The Russian and Indian splits have not yet been checked against the published tables | facts, cited in the code |
| Monthly temperatures (`climate.json`) | NOAA PSL GHCN_CAMS 0.5° gridded 2 m air temperature, 1991–2020 normals (air.mon.ltm.1991-2020.nc); NOAA ETOPO1 relief for the elevation correction; NCEP/NCAR Reanalysis 1 for Antarctica; weighted by GeoNames places of 15,000+ people (cities15000, countryInfo) | NOAA data, no restrictions on use; credit "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov". Weights: GeoNames, CC BY 4.0. Attribution line: "Temperature: NOAA PSL GHCN_CAMS 1991–2020 normals. Population weights: GeoNames (CC BY 4.0)." |
| Land borders (`borders.json`, 319 pairs) | populations within 50 km of each side: GeoNames cities15000 (https://www.geonames.org/), snapped to the shared Natural Earth 110m arcs; lengths: the same Natural Earth arcs (the small countries' 8 pairs: CIA World Factbook, "Land boundaries", `pointBorders`); 80th-percentile elevation and terrain: NOAA ETOPO1 (the Darién Gap set to 0.2 by hand); openness classes curated with a reason each | Populations: GeoNames, CC BY 4.0. Lengths: Natural Earth, public domain; CIA World Factbook, public domain. Elevation: NOAA ETOPO1, public domain. Classes: this project's own |
| US land-border volumes (`vol` on CAN–USA and MEX–USA; totals, query and raw responses in `data/reference/bts-border-crossings.json` and `data/raw/bts-border-crossings.json`) | U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data 2024 (https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2): inbound personal-vehicle passengers, bus passengers, pedestrians and train passengers, per day (US–Mexico 499,594, US–Canada 126,772; 182,851,245 and 46,398,443 over 366 days; ratio 3.94) | public domain (U.S. federal government work) |
| Sea routes (`sea.json`, 41 routes) | curated from ferry operators' timetables (Adria Ferries, GNV, Stena Line, Tallink Silja, Viking Line, Virtu Ferries, Batam Fast, AB Maritime and others) and, for crossing counts, the agencies that publish them: BP Batam, Virtu Ferries, the Consulate General of India in Jaffna, the U.S. Coast Guard, the Royal Bahamas Defence Force, UNHCR, IOM's Displacement Tracking Matrix, Spain's Ministry of the Interior and National Security Report 2024, Italy's Ministry of the Interior, Malta's Ministry for Home Affairs, the Cyprus Ministry of the Interior, Australia's Operation Sovereign Borders and Department of Home Affairs; Baleària's 2023 count for Bahamas–USA (Florida Trend, 15 May 2024). Each route names its sources with URLs, and each count its document, year and arithmetic (`volSource`); five counts are marked `estimate: true` (§2.2.4) | this project's own curation; the cited sources are references and figures are facts, not data copied in |
| Sub-national regions (`regions.json`, 273 regions) | groups of Natural Earth 10m admin-1 states and provinces v5.1.1 (`ne_10m_admin_1_states_provinces`, https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/10m_cultural/ne_10m_admin_1_states_provinces.shp and its .shx, .dbf, .prj and .cpg; mirror https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip). Every regional number (people, area, urban share, band populations, border weights, centroids) from GHS-POP R2023A, epoch 2020, 30 arc-second WGS84 (European Commission, Joint Research Centre; Schiavina et al. 2023; https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip), scaled exactly to the country rows; regional temperatures from the climate pipeline above, shifted so the population-weighted mean equals the country's row | GHS-POP: CC BY 4.0, credit "Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0". Natural Earth admin-1: public domain, credit "Administrative units: Natural Earth admin-1 states and provinces v5.1.1, public domain". No OpenStreetMap or Wikidata data is used |
| Validation references (`data/reference/`, test-only, never inlined) | JHU CSSE COVID-19 Data Repository (time_series_covid19_confirmed_global.csv; dates before 22 January 2020 from WHO Situation Report 1, four countries from the WHO daily table); Wikipedia, "2009 swine flu pandemic tables" (compiled from WHO and ECDC updates; matched to ISO3 with the DataHub country-codes table), plus WHO's Influenza A(H1N1) updates for Hong Kong, Macao and China; Open-Meteo Historical Weather API (ERA5 reanalysis) city normals; the BTS file above | JHU CSSE: CC BY 4.0; WHO data: WHO terms of use, cited as fact. Wikipedia: CC BY-SA 4.0. Open-Meteo: CC BY 4.0, "Contains modified Copernicus Climate Change Service information (ERA5)" |
| Held-out references (`data/reference/`, test-only, never inlined, never opened by tuning tools) | SARS 2003: World Health Organization, "Summary of probable SARS cases with onset of illness from 1 November 2002 to 31 July 2003" (date of onset of the first probable case). mpox 2022: World Health Organization, "Mpox confirmed cases and deaths" (the validated daily series), as republished by Our World in Data | SARS: WHO terms of use; the dates are cited facts. mpox: WHO Global Mpox Trends, CC BY-NC-SA 3.0 IGO, credited "WHO, via Our World in Data" (OWID's own CC BY 4.0 does not apply to republished third-party data); the derived first-date file carries the same non-commercial, share-alike terms |

- `data/regions.json` names its inputs in `sources[]`, each with its sha256: "GHS-POP R2023A, epoch 2020, 30 arc-second WGS84 (European Commission, Joint Research Centre; Schiavina et al. 2023)" (CC BY 4.0); the five Natural Earth files above (public domain); "GeoNames cities15000 (climate weights, as data/climate.json)" (https://download.geonames.org/export/dump/cities15000.zip, CC BY 4.0); "NOAA PSL GHCN_CAMS 1991-2020 normals (as data/climate.json, via tools/climate/grid.py)" (https://downloads.psl.noaa.gov/Datasets/ghcncams/Derived/air.mon.ltm.1991-2020.nc, NOAA data, no restrictions on use).
- Nothing derived from OpenFlights or OpenStreetMap (both ODbL) is shipped: the realism study used OpenFlights routes only to validate the gravity network, and OpenStreetMap border-crossing counts (`osm_pair_counts.json`) only as a reference. Eurostat is not used (no pair-level crossing counts inside Schengen).
- `data/raw/` (git-ignored, never inlined) holds the downloads: the climate pipeline's (about 52 MB, with the ERA5 city normals that check it), GeoNames `cities15000.txt` and `countryInfo.txt`, `ghcncams_elev.i16`, the BTS responses, `jhu_confirmed_global.csv`, `owid-mpox.csv`, and the region pipeline's (the 482 MB GHS-POP zip in `ghs-pop/`, the Natural Earth admin-1 files in `ne_admin1/`, its Python environment in `regions/venv` and its intermediates in `regions/`). `data/raw/admin1/`, `grid-c/` and `ne50/` are unused prototype leftovers and may be deleted.
- The page credits these in the help popover's "About the data" and in the guide (§5.6, §5.8).

### 4.4 Data pipelines and checks

- **Land borders** (`node tools/borders.mjs`; `--check` verifies `data/borders.json` and `data/reference/bts-border-crossings.json` byte for byte). From `data/raw/cities15000.txt`, `countryInfo.txt`, `ghcncams_elev.i16` and the 110m map: every GeoNames place is assigned to the nearest shared border arc of its own country (arcs sampled every 0.1°) and counts towards that pair's side when within 50 km; every land pair of the engine is listed, with 0 for a side with no such place. Point pairs come from `data/countries.json` `landBorders` (the point side: the population of all the point country's places; the other side: the neighbour's places within 50 km of the capital; `lenKm` from `POINT_BORDERS`; `elev80` from the capital's cell). Exports: `CLOSED`, `RESTRICTED`, `OPEN_GROUPS`, `NORMAL_BLOCS`, `TERRAIN_OVERRIDES`, `VOLUMES`, `POINT_BORDERS`, `buildBorders`, `formatBorders`.
  - **Schema:** top-level keys in order `about, source, licence, method, pairs, closed, restricted, openGroups, normalBlocs, terrainOverrides, volumeSources, pointBorders`. `pairs[]` = `{a, b, popA, popB, cls, bloc, lenKm, elev80, terrain, vol?, volSrc?}`, iso3, `a < b`, sorted by `a` then `b`; the lists likewise. `closed[]` `{a, b, mult, reason}`; `restricted[]` `{a, b, reason}`; `openGroups[]` `{name, members?, pairs?, reason}`; `normalBlocs[]` `{name, members}`; `terrainOverrides[]` `{a, b, terrain, reason}`; `volumeSources[]` `{id: "bts2024", name, url, licence, measure, year: 2024}`; `pointBorders[]` `{a, b, lenKm, source}`.
  - **Fields:** `cls`: in `CLOSED` → closed; else in `RESTRICTED` → restricted; else in an open group → open; else normal. `bloc`: the open group's name, else the first normal bloc containing both, else null (information only). `lenKm`: Σ haversine length over consecutive points of every 110m arc owned by exactly the pair's two geometries. `elev80`: the 80th percentile (index `floor(0.8·(m−1))`) of elevation samples along those arcs (on each segment `steps = max(1, ceil(hypot(Δlon, Δlat)/0.1))` points; each reads the 0.5° cell of `ghcncams_elev.i16`, Int16 LE, 360 × 720, sea 0). `terrain`: `TERRAIN_OVERRIDE[pair] ?? max(0.2, exp(−max(0, elev80 − 1500)/2000))`, 2 decimals (Argentina–Chile 0.28, Switzerland–Italy 0.69, China–India 0.2; Colombia–Panama overridden to 0.2, the Darién Gap). `vol` (CAN–USA, MEX–USA only): `round(years["2024"][MEX or CAN] / years["2024"].days)`; `volSrc` `"bts2024"`.
  - **Curated lists.** Open groups (no routine checks; 53 pairs): Schengen (members as of 2025: AUT BEL BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LIE LTU LUX MLT NLD NOR POL PRT ROU SVK SVN ESP SWE CHE; 43 engine pairs; its reason names the temporary checks of 2024–2025, which slow rather than stop crossings), the Common Travel Area (GBR–IRL), the Union State (BLR–RUS), open by treaty (IND–NPL, BTN–IND), CA-4 (GTM–SLV, GTM–HND, HND–SLV, HND–NIC), and open by agreement (FRA–MCO, ITA–SMR). Normal blocs (a tag only): ECOWAS, the Alliance of Sahel States, Mercosur, EAEU, GCC, EAC. Restricted (17, ×0.3 on bitten crossings): EST–RUS, LVA–RUS, LTU–RUS, POL–RUS, BLR–POL, BLR–LTU, BLR–LVA, SYR–TUR, SAU–YEM, EGY–ISR, ISR–PSE, JOR–PSE, AZE–GEO, AZE–IRN, AZE–RUS, NOR–RUS, DJI–ERI, each with its reason. Closed (21, §2.2.3): "no regular crossing" (militarised, closed by treaty or politics); an administrative closure that holds back travellers but not the dead is restricted, not closed. The point pairs: CHN–HKG, CHN–MAC, AND–ESP, AND–FRA (normal), FRA–MCO, ITA–SMR, AUT–LIE, CHE–LIE (open); links HKG–MAC, MYS–SGP, BHR–SAU.
  - **BTS reference** (`data/reference/bts-border-crossings.json`): `{source, url, licence, query, measures, unit: "inbound persons per calendar year", years: {"2024": {MEX, CAN, days: 366}, "2023", "2019"}, note}`; `years["2024"]` is required. Measure: `Personal Vehicle Passengers` + `Bus Passengers` + `Pedestrians` + `Train Passengers`, calendar year, from the SoQL query `https://data.bts.gov/resource/keg4-3bc2.json?$select=border,measure,sum(value)&$where=date between '2024-01-01T00:00:00' and '2024-12-31T23:59:59'&$group=border,measure` (and the same for 2019 and 2023). The raw file `data/raw/bts-border-crossings.json` keeps the three responses unedited. A revised BTS total is used everywhere and recorded in `note`.
- **Climate** (`sh tools/climate/fetch.sh && python3 tools/climate/grid.py && node tools/climate/build.mjs && node tools/climate/validate.mjs`; downloads to `data/raw/`). Per country, the GHCN_CAMS grid value at each GeoNames place of 15,000+, moved to the place's elevation at 6.0 °C/km (ETOPO1) and capped at an annual 30.5 °C, averaged by population; the people outside those places are spread over the same places in proportion to √(place population). Antarctica, outside the grid, uses the NCEP/NCAR reanalysis point nearest McMurdo. `FOLD` is `{GF: "FRA"}`, so places in Hong Kong, Macao, Singapore and Bahrain count for themselves. A point country never uses the polygon fallback: with no usable place it takes its capital's cell within 3°, else the NCEP R1 point at its capital. `validate.mjs` checks every key against the ERA5 city normals ("all 204 keys present").
- **Regions** (rebuilt by `sh tools/regions/fetch.sh` (version-specific URLs, each file's sha256 checked; the GHS-POP zip `579fb747…9636`, the NACIS mirror zip `efc59726…2b05`, the five Natural Earth files at tag v5.1.1 with their own pinned checksums), `python3 -I tools/regions/grid.py` (GHS-POP tiles → `data/raw/regions/grid005.npz`), `python3 -I tools/regions/build.py` (units, grouping, attributes → `data/raw/regions/regions-geo.json`), `node tools/regions/build.mjs` (climate, rounding, sorting → `data/regions.json`); `node tools/regions/build.mjs --check` verifies the committed file byte for byte, and is skipped with a note when `data/raw/regions/` is absent). `requirements.txt` pins exact versions of numpy, scipy, pyshp, tifffile and imagecodecs and names Python 3.12, which the scripts assert; no GDAL and no Pillow (polygons are rasterised by cell centre in numpy, even–odd rule). `grid.py` reads the GeoTIFF tile by tile (peak memory under 1 GB), wrapping its two columns past 180°. Every step is deterministic and rounded (people to integers, km to 0.1, shares to 1e-4, °C to 0.1); byte-exact rebuilds are promised with the pinned versions only.
  - **Grouping rules:** (1) GHS-POP 30″ cells summed into a 0.05° grid (people, and urban people in cells of at least `URBAN_DENS` 1,500 per km²); the NE admin-1 polygons rasterised on it. (2) Units of other engine countries (Hong Kong's 18 districts, Macao, every point country) are removed and their cells masked. (3) A unit belongs to the engine country whose 110m polygon holds most of its people; units mostly elsewhere are dropped and listed; populated cells no unit covers go to the nearest unit cell within `SNAP_CELLS` 3, and the rest (`unassigned`) must be under 0.5% of the people. (4) Units are adjacent when their cells touch or lie within `STRAIT_KM` 25 km across water. (5) Rule C1: a remote component (an exclave, or more than `REMOTE_KM` 500 km from every other) with an airport, a sea route or an international land border is a region of its own, otherwise it merges into the nearest region; other components join through grouping-only sea links; every region must have a way in, or it merges into its sea-link neighbour. (6) Rule C2: a unit under `SMALL_UNIT_KM2` 3,000 km² with an in-country land neighbour merges into the one with the longest shared boundary. (7) Rule C3: a unit of ≤ 100 people per km² whose border cells face, for at least half their length, a closed pair with terrain ≤ 0.5 is pinned (Himalayan and Pamir units such as Ladakh, Sikkim, Arunachal Pradesh, Gilgit-Baltistan, Xizang) and groups only with pinned units. (8) Merge: k = clamp(round(√area/300 + √(pop/1e6)/4), 4, 20) (`K_MIN`, `K_MAX`), capped by the number of substantial units (≥ 1% of the people or ≥ 3% of the area), raised to fit C1 and pinned regions (`K_CAP` 24, `MAX_REGIONS` 300); the cluster with the smallest `popShare + areaShare` merges into the adjacent one minimising `(merged score) × m` (m 0.6 for the same NE `region_sub`, 0.8 for the same `region`, else 1; ties by the lower anchor code); a merge that would put more than 35% of the people in one cluster is skipped while another exists. (9) `tools/regions/curation.json`, the only hand-made input: `join`, `pin` and `names` (every multi-unit region named), each with a reason; geographic and administrative only, written before the first harness run on a new engine, frozen with the data, never changed because of a harness result. (10) Regions sorted by population, descending; a region's id is its anchor unit's `adm1_code`.
  - **Attributes:** people scaled so the regions sum exactly to the country's `pop` (the last region takes the rounding); area scaled to `areaKm2`; urbanPct logit-shifted by one δ per country so the population-weighted mean equals the country's (shares clamped to 0.5–99.5%); centroid the population-weighted mean of the cells' unit vectors, snapped to the most populous cell when outside; airports by coordinates (nearest region cell within 50 km, else nearest centroid); `capital`; `tMonthly` by the climate pipeline per region, shifted month by month so the population-weighted mean equals the national value (max |δ| ≤ 1.5 °C); adjacency `[idA, idB, lenKm, kmCentroid, bandA, bandB, kind]` with bands of people within `BAND_KM` 50 km; border weights f with `BORDER_FLOOR_PER_KM` 1,000; links to the region nearest the partner; sea ports by the region holding the port.
  - **Schema** (`data/regions.json`, about 110 KB): `{about, sources: [{name, url, licence, sha256}], method: {SPLIT_AREA_KM2, SPLIT_MIN_POP, SPLIT_POP, K_MIN: 4, K_MAX: 20, K_CAP: 24, MAX_REGIONS: 300, RES_DEG: 0.05, URBAN_DENS: 1500, SMALL_UNIT_KM2: 3000, STRAIT_KM: 25, REMOTE_KM: 500, SNAP_CELLS: 3, BAND_KM: 50, BORDER_FLOOR_PER_KM: 1000}, version: 1, regions: [{id, iso3, name, units, pop, areaKm2, urbanPct, lat, lon, capital, airports, tMonthly, ports}], adj, borders: [[id, neighbourIso3, f]], links: [[id, partnerIso3]], seaLinks: [[unitA, unitB, km]], excluded: {ISO3: [adm1_code]}, unassigned: {ISO3: people}}`, regions sorted by iso3 then population descending.
  - **Checks** (`test/regions.test.mjs`, `tools/check-data.mjs`): 37 split countries; 2–24 regions each; ≤ 300 in all; every unit of a split country in exactly one region; no unit of a point country or another engine country; people summing exactly to the country row; names non-empty and unique within a country; every multi-unit region named in the curation file; every region's units connected by land, strait or a listed sea link; the isolated-region rule; f summing to 1 (±1e-4) per split country and neighbour; every sea route touching a split country has its port region; every airport of a split country in exactly one region; `bandA ≤ pop`; the instrument origin units `CHN-1807`, `MEX-2734` and `CHN-1180` each in exactly one region; the worst-case debit shares < 0.5 on the world built from the data; climate |δ| ≤ 1.5 °C; `unassigned` < 0.5% per country; `--check` byte-exact.
- **Sea routes** (`data/sea.json`, hand-curated): `{about, source, licence, method, routes}`; each route `{a, b, kind: "ferry"|"boat", name, vol: {ISO3: number|null}, volSource?, estimate?, portA, portB, portNames, source, alsoLand?}`, iso3 `a < b`, sorted, one row per pair. `vol` is keyed by each documented departure side (a ferry lists both, a boat one or both); a value is persons a day (> 0, the latest full year the source reports ÷ 365) or `null` (the flat stand-in). `volSource` is required when any value is a number and names the document, the year and the arithmetic. `portA`/`portB` are `[lon, lat]` of the named terminals, rounded to 0.01°, each within 300 km of its country's 110m shape (a point country: of its capital) except five offshore ports the map does not draw (Christmas Island; Matthew Town, Inagua; Arguineguín, La Restinga and Los Cristianos). `alsoLand: true` marks a route between land neighbours when the sea crossing is a separate corridor. A sourced volume is checked against its source and replaced when it differs by more than 30%; a route whose source cannot be found is dropped. No route touches New Zealand or Iceland, and none duplicates a link (FRA–GBR, DNK–SWE, EST–FIN, ESP–MAR, CYN–TUR, TTO–VEN stay links).
- **Small countries** (`data/countries.json`): each point row has the existing schema plus `point: true`, `landBorders` (land neighbours), `extraLinks` and `src` (`{field: source}`, which ZDATA drops). Keys are ISO 3166-1 numeric codes; capitals are GeoNames coordinates; `tempC` is set to the climate file's annual mean (a fallback only). `tools/check-data.mjs` accepts a `point: true` row although its key is not in `data/country-ids.txt`, and expects 204 rows.
- **Held-out references** (`node tools/heldout-refs.mjs`; `--check` rebuilds both files byte for byte and is skipped with a note when `data/raw/owid-mpox.csv` is absent): the extraction is pre-registered (§7.5) and the files' schemas are fixed there. Their `exposures` arrays grow; everything else in them is frozen.
- **Data freeze.** Data are frozen before a package's held-out measurement; `tools/heldout-ladder.json` records the sha256 of the data files (`dataHashes`, §7.5), and test D-6d fails when one changes afterwards.

---
## 5. UI and visual spec

`src/app.js` builds the page on `window.ZSim`, `window.ZDATA`, `window.ZREALISM` and, when present, `window.ZOfficial` (§3.8; every use guarded). Every read of a newer engine field is guarded (for example `world.point ? world.point[i] : 0`, `x.announce || null`, `world.seaFrom || null`, `ZSim.FLAG.DENYING || 0`, `world.nR || 0`, `sim.hist.rO || null`, `sim.rstate || null`, `typeof ZSim.defaultRegion === 'function'`, `window.ZREALISM || null`), so the page still works on older engines and ZDATA.

### 5.1 Identity: "civil-defence bulletin"

The look is cool slate paper, hard ink, one alarm colour (vermilion) for the dead and survivor blue for humans. It is not cream, not near-black with an acid accent, has no purple, and uses no emoji (icons are inline SVG).

**Fonts:**
- **Archivo** for UI, tiles and axes. Use `font-stretch: 75%` for tiles and stamps. It has `tnum`, so set `font-variant-numeric: tabular-nums` on all numbers. Fallback stack: `"Arial Narrow", "Helvetica Neue", Arial, sans-serif`.
- **Newsreader** for the headline, dispatches, end card, callout and the guide's prose. Fallback stack: `Georgia, "Times New Roman", serif`.

**Tokens** (on `:root`; dark values are redefined under `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){…}}` and again under `:root[data-theme="dark"]{…}`, the three theme blocks; `body{background:var(--bg);color:var(--ink)}`):

| Token | Light | Dark |
|---|---|---|
| `--bg` | #f0f4f5 | #0a1014 |
| `--surface` (also `--ocean`) | #f8fbfb | #11171a |
| `--land` | #d9e0de | #272f32 |
| `--ink` / `--ink-2` / `--muted` | #10181c / #4a565c / #78858b | #eef3f4 / #aab6bb / #78858b |
| `--grid` | #dfe5e6 | #1f272b |
| `--human` | #1577c8 | #4697e4 |
| `--zombie` | #dd4115 | #ee5d2b |
| `--removed` | #8c8579 | #777165 |
| `--cleared` | #008064 | #339a83 |
| `--st-1 … --st-5` | #ff8b6d #f35e3a #d63907 #b22800 #8c1e00 | #8e3415 #bc3e0d #e4531f #fb784f #ffa88b |
| `--hum-1 … --hum-5` | #79b0e8 #4790d8 #0f74c5 #005a9d #064172 | #1c5284 #286cab #3587d3 #61a3e6 #91c3f6 |
| `--focus` | var(--ink) | var(--ink) |

Also defined in all three theme blocks: the text-only tokens `--zombie-text`, `--human-text` and `--removed-text` (coloured text on the paper; the fills are unchanged) and `--warn-text` (the guide's near-limit pill, a caution distinct from the fail colour); the flight marks `--fx-zombie-flight` (vermilion) and `--fx-held` (green); `--fx-sea` (a blue-green slate that passes the colour-vision check against vermilion; no purple); and the region-dot tokens `--rg-*`.

Bitten people are shown with a hatch over `--human`, not with their own hue: amber failed the colour-vision check against vermilion. Uninhabited land uses `--land` with a 45° hatch in `--grid`.

**Colour rule:** app.js never hard-codes colours. SVG uses CSS classes. Canvas reads tokens with `getComputedStyle(document.documentElement)` at start and whenever the theme changes, listening to both the media query and the toggle.

### 5.2 Layout

- **Desktop (≥ 1100 px, max width 1440 px, centred, 24 px gutters):** masthead (full width); tile row (4 across); `main` as a grid of `minmax(0,1fr) 360px`: the map column (map, map tools, transport, timeline, then `#extras`, a two-column row holding the leaderboard and "Was it luck?") and the rail (end card, country panel, response levers, dispatches; the dispatches fill the rest of the rail and scroll inside it). The timeline is 200 px tall. Short desktops (height ≤ 920 px) get compact tiles and headline.
- **Tablet (700–1099 px):** a single column in the order map, map tools, transport, timeline, response, dispatches, leaderboard, odds; the rail sections sit in a 2-column grid below the timeline.
- **Phone (< 700 px, including ≤ 480):**
  - 16 px side gutters, a single column in the tablet order, no horizontal page scroll; only `#table-wrap` (and the guide's tables) scroll horizontally, inside themselves.
  - The headline is 20 px; tiles are 2×2; the map height is `width/2.1`, with the region chips beneath in two rows of 4 and 3; the dispatches show the 5 newest plus a "More" disclosure.
  - `#transport` sits in the page flow inside `#transport-slot`; once the page scrolls past it, it docks to the bottom of the screen with `env(safe-area-inset-bottom)` padding, and the page gains bottom padding.
  - The country panel and end card become bottom sheets: `position: fixed`, `max-height: 70vh`, `overflow: auto`, with a close button and no grabber or swipe gesture (they close with × or Esc). Focus moves into the sheet when it opens and returns to the trigger when it closes; Tab and Shift+Tab wrap inside an open sheet. Closing a country sheet that replaced the end card brings the end card back.
  - Touch targets are ≥ 44 px.
- **Map:** a flat chart. `d3.geoEqualEarth().rotate([-11, 0])` (so no country straddles the plate's edges; the cut lies at 169° W), fitted with `fitExtent([[8,8],[w−8,h−8]])` to every feature except Antarctica `010`, which is not drawn; `h = round(w/2.1)`. `rect.ocean` fills the whole plate in `--ocean`, the 30° graticule is a `--grid` hairline clipped to it (`#map-clip`), no sphere outline is drawn, and the country mesh is 0.5 px `--surface` strokes.

### 5.3 DOM skeleton

`src/index.html` holds the current skeleton (a fragment: `<title>Zed Atlas</title>`, the font links, `<!--@STYLES-->`, the body content, the CDN scripts and the five script placeholders, §4.2), and `test/build.test.mjs` checks it. Its parts, by id:
- **Masthead** `#masthead`: `.brand` with `.wordmark` "Zed Atlas", `#day-label` (`.day-stamp`) and the standfirst ("A fictional zombie virus, simulated across `<span id="standfirst-n">` countries."); `h1#headline`; `nav.mast-tools` ("Page tools") with `#btn-guide` (first; `aria-label="How it works"`, visible text "Guide" under 480 px), `#btn-setup` "New outbreak", `#btn-theme` ("Colour theme: …") and `#btn-help` "?" (`aria-label="Shortcuts and data sources"`).
- `#demo-banner` (hidden by default): "Demo of a fictional outbreak. `<span id="demo-verb">`Click`</span>` any country to start your own." with `#demo-dismiss`.
- **Tiles** `#tiles`: `#tile-day`, `#tile-humans`, `#tile-zombies`, `#tile-fallen` (with `svg#fallen-strip`), each with `.tile-label`, `.tile-value` (`#tv-*`) and `.tile-sub` (`#ts-*`).
- **Map column** `#map-col`: `#map-wrap` (`svg#map` `role="img"`, `canvas#fx`, `#tooltip`, `#callout`, `#legend`, `#final-pill`); `#map-tools` (`#region-chips`, a group labelled "Zoom to continent", with `data-region` = `world`, `n-america`, `s-america`, `europe`, `africa`, `asia`, `oceania`; the search `#country-search` with `#country-options`; `#btn-metric` "Show humans left"; `#btn-table`); `#table-wrap` with `table#country-table`; `#transport-slot` holding `#transport` (`#btn-play`, `#btn-step`, the speed radiogroup `#speed` with 1×/2×/3×, `#btn-live` "Back to live", `#transport-status`); `#timeline` (`svg#timeline-svg`, `#story-bar` (`role="toolbar"`), `#story-tip`, the slider `#scrubber`); `#extras` (the leaderboard `#board` and the odds `#odds`).
- **Rail** `aside#rail`: `#endcard` (`#ec-kicker`, `#ec-title`, `#ec-sub`, `#ec-stats`, `#ec-chain-title`, `#ec-chain`, actions `#ec-replay`, `#ec-new`, `#ec-odds`, `#ec-close`); `#country` (`#cp-name`, `#cp-status`, `#cp-close`, `.cp-stats` with `#cp-humans`, `#cp-zombies`, `#cp-bitten`, `#cp-dead` and the hidden `#cp-hidden-row`/`#cp-hidden` "In hiding", `#cp-origin`, `#cp-route-box` (hidden; `#cp-route-title` "Route from patient zero", `ol#cp-route`), `#cp-chart`, `#cp-timeline`, `#cp-why` with `#cp-why-text` and `#cp-bars`, `#cp-behaviour`, `#panel-regions`, actions `#cp-air`, `#cp-border`, `#cp-start`, `#cp-strain`, and `#cp-note`); `#response` ("World response", `#response-sliders`); `#dispatches` (`ol#feed`).
- **Leaderboard** `#board`: tabs `#board-tab-hit` "Hardest hit" and `#board-tab-hold` "Holding out", `#board-list`, `#board-foot`. **Odds** `#odds` ("Was it luck?"): `#odds-run`, `#odds-bar`, `#odds-text`.
- **Setup drawer** `#setup` (`role="dialog"`): `#setup-close`; `#pz-select`, `#pz-random` "Random by air traffic"; `#setup-region` ("Start in", split countries only); `#preset-group`/`#preset-options`; `#strain-card` with the bars `#bar-spread`, `#bar-ferocity`, `#bar-endurance`; `#strain-sliders`; `details#strain-advanced` (`#strain-sliders-adv`); `#month-select`; `#seed-input`, `#seed-reroll`; `#code-input`, `#code-copy`, `#code-load`, `#code-status`; `#btn-start`.
- **Help** `#help` (a popover named by both its headings, "Shortcuts" and "About the data"): `#help-list`, the "About the data" credits, `#help-guide` "How the simulation works".
- **Guide** `#guide` (§5.8): `#guide-title`, `#guide-close`, `#guide-toc`, `#guide-body`, `#guide-regions`.
- `#live` (`.sr-only`, `aria-live="polite"`); `a.skip-link` to `#main`.

**Generated markup** (app.js produces it; the stylesheet styles it):
- **Slider row:** `<div class="slider-row" data-param="beta0"><label for="p-beta0">Infectivity</label><output id="o-beta0" for="p-beta0">0.55 /day</output><input type="range" id="p-beta0" min="0" max="26" step="1" value="7" aria-valuetext="0.55 bites per zombie per day"><p class="help">…</p></div>`.
- **Preset option:** `<label class="preset"><input type="radio" name="preset" value="sprinter"><span class="preset-name">Sprinter</span><span class="preset-blurb">…</span></label>`, plus a disabled `value="custom"` option.
- **Feed item:** `<li class="dispatch pri-high?"><time class="stamp">Day 143</time><button class="dispatch-text link" data-key="076">…</button></li>`; key-less events use a `<span>` instead of the button.
- **Chips:** `<span class="chip chip--{clean|hidden|detected|lockdown|collapsed|fallen|cleared|uninhabited|denying}">`.
- **Board row:** `<li><button class="board-row" data-key><span class="rank">1</span><span class="name"></span><svg class="minibar"></svg><span class="val"></span></button></li>`.
- **Body state classes:** `is-playing`, `is-scrubbing`, `is-demo`, `is-ended`, `metric-humans`.
- Every element that shows sub-national region text carries the attribute `data-regional`.

### 5.4 Map encoding

**Stage ladder** (the class on `path.country` and on a small country's dot), with `p = (E+Z)/pop0`:

| Class | Rule | Fill |
|---|---|---|
| `st-0` | status CLEAN | `--land` (`--land-dot` for a dot) |
| `st-1` | E+Z > 0 and p < 1e-6 | `--st-1` |
| `st-2` | 1e-6 ≤ p < 1e-4 | `--st-2` |
| `st-3` | 1e-4 ≤ p < 1e-2 | `--st-3` |
| `st-4` | p ≥ 1e-2 | `--st-4` |
| `st-5` | status FALLEN | `--st-5`, plus a dense-hatch overlay |
| `cleared` | status CLEARED | `--cleared` at 35% (`color-mix`) and a 1 px `--cleared` stroke |
| `uninhabited` | — | hatch |

Overlays use form, not only colour:
- `.is-hidden`: status HIDDEN, a dotted (`1 2`) 1 px `--ink-2` outline (the "undetected" cue).
- `.is-denying`: the DENYING flag, a dash-dot (`stroke-dasharray: 4 2 1 2`) `--zombie-text` outline; the two differ in pattern as well as hue. While a denying country has sealed its borders on its neighbours' news, the dash-dot stands in for the sealed dashes, and the tooltip, the why-text and the legend say so.
- `.is-collapsed`: a 45° hatch overlay path (`fill:url(#hatch)`).
- **Sealed borders** (`BORDER_CLOSED`): a `path.overlay-border` with `stroke-dasharray:4 3`, 1.5 px `--ink`, `vector-effect:non-scaling-stroke`, drawn only for a country with land borders, links or sea routes.
- **Grounded flights** (`AIR_CLOSED`): the country's airport dots become hollow rings with a 45° slash.
- **Airport dots:** `g.airports` holds the top 60 non-virtual airports by paxM (not those of point countries), as 2 px `circle.airport` in `--muted`, with class `.closed` when grounded.
- **Patient zero:** a crosshair ring with a small "0", always on top (`g.pz-marker`), at the patient-zero region's dot in a split country.
- **Selected:** `.selected`, a 2 px `--ink` stroke.
- Fills are updated only when a country's class changes. The `metric-humans` toggle swaps to 5 bins of humans-left share (≥ 80, 60–80, 40–60, 20–40, < 20%) using `--hum-*` (`hum-0`…`hum-5`); humans include hiders everywhere.

**Small countries' dots.** A `circle.country.point` in `g.points`, after the overlays and before the airports and the patient-zero marker. Radius 2.5 px (1M+ people) or 2 px (under 1M), × `map.ptK` = clamp(map.w/1000·√zoom, 0.8, 1.4), with a 1 px `--surface` stroke; drawn by population, descending, so the smaller dot lies on top. At the world view each centre is clamped into the plate, to [r + 1, w − r − 1] × [r + 1, h − r − 1]; in a continent view dots outside the plate are hidden by the clip; otherwise dots that nearly coincide overlap and the continent views separate them. They take the stage and `hum-*` classes; overlays become rings: `.is-hidden` a dotted `--ink-2` ring at r + 2, `.is-denying` a dash-dot `--zombie-text` ring at r + 2, `.is-collapsed` a 1.5 px `--st-5` stroke, sealed borders a dashed `--ink` ring at r + 4, grounded flights the airport slash over the dot, `.selected` a 2 px `--ink` ring at r + 3. Flight arcs still start and end at airport coordinates.

**Region dots** (split countries). `g.regions`, above the country paths and below the small countries' dots: one `circle.region` per region at (`rLon`, `rLat`), moved to the nearest point inside its country's 110m polygon when the centroid falls outside. Radius `r_k = min(clamp(1.2 + 0.35·√(pop0_r/1e6), 1.5, 4.5)·ptK, nn_k/2.5)` CSS px, where `nn_k` is the projected distance to the nearest other visible region dot, so no two overlap; a dot under 1 px is not drawn. Class by phase on the viewed day (from `hist.rO`, `hist.rZ` and the stamps): `rg-0` untouched, `rg-1` infected, `rg-2` overrun, `rg-3` fallen; `is-pz` on the patient-zero region; `is-last` on a country's last free region. The country fill stays national. **When they show:** the selected country's regions always; every split country's regions when the map is zoomed to ≥ 1.5 (every continent chip) at any width above phone width; none in the plain world view; at phone width (< 600 px) only the selected country's. An untouched region reads exactly 100% (noise above 1 − 1e-7 snaps to 1).

**Pointer rule.** One delegated handler on `#map` serves hover, click and tap; dots have `pointer-events: none` and no hit circles are stacked on the map. For a pointer at (x, y): (1) among the small countries' dots whose centre is within their drawn radius, the nearest wins; (2) then a visible region dot within its drawn radius (a region dot never steals a click outside its radius); (3) then the polygon under the pointer; (4) on sea or plate background, the nearest small country's dot within 8 CSS px; (5) otherwise nothing. On phones (< 600 px or a coarse pointer) region dots are display-only: a tap there hits the country, and the panel's Regions list picks a region. Keyboard and screen-reader users reach every country through the table, the search and `#pz-select`.

**Legend** (`#legend`, bottom-left inside the map on desktop; behind a "Key" disclosure on phone): row 1, stage swatches 1–5 plus Fallen (hatched) and Cleared; row 2, dashed outline = borders sealed; slashed ring = flights grounded; dotted outline = undetected; dash-dot outline = denying; arc = infected flight; arc with a hollow vermilion square = "Zombies walk off"; × at the airport = "Held on landing"; dashed curve = sea crossing; "● Small country (too small to draw)".

**Continent chips** refit the projection to these lon/lat boxes (`REGION_BOX`), with a 600 ms transition (instant under reduced motion); each zooms at least 1.6× over World, and there is no wheel or pinch zoom: `n-america` [−168, 7] to [−52, 72]; `s-america` [−92, −56] to [−34, 13]; `europe` [−25, 34] to [45, 71]; `africa` [−18, −35] to [52, 37]; `asia` [26, −11] to [150, 56]; `oceania` [110, −48] to [190, 12] (east past the antimeridian to 170° W, so Kiribati, the Marshall Islands, Micronesia, Samoa and Tonga are inside).

**Tooltip** (hover, desktop): name, stage chip ("Denying" replaces "Outbreak" while the flag is set), humans left with %, zombies, first case ("Day 34, flight GRU→LIS" / "across the border from France" / "Day 52 · by boat from Libya (Central Mediterranean)" / "· by ferry from Italy (Strait of Sicily: Pozzallo – Valletta)", using `zdata.sea[route].name`; " · arrived as zombies", or " · arrived as zombies and bitten" when still-bitten passengers got off too, read from each day's flight records as the live run steps), "Officials have known since day {detectDay}" while denying, the Borders row ("None" only with no land border, link or sea route, else "Open" or "Sealed") and Flights row ("None" with no air routes), and a 200×44 stacked-share sparkline. On a region dot: `{Region}, {Country} · {pop} · {open}% in the open · reached day {d}` (or "untouched"), plus "overrun day {d}" / "fell day {d}". **Click or tap** opens the country panel.

### 5.5 Canvas overlay (`#fx`)

DPR capped at 2; rAF runs only while animating or playing and pauses when `document.hidden`.

**Arcs** come from the flight records of each new day with `mode === 'air'` and both airports ≥ 0. The path is the great circle via `d3.geoInterpolate`, drawn with `d3.geoPath(projection, ctx)` on a LineString of 24 sampled points (clipping at the antimeridian). The head is a 2.5 px `--zombie` dot with a 1 px `--surface` ring; the trail covers the last 35% of the path at 1.25 px as 12 segments with alpha falling from 0.85 to 0. Duration `min(1800, 600 + 0.08·km)` ms ÷ the speed factor. Caps: 40 concurrent arcs (12 below 700 px); at speed 3 only seeding arcs. An arc into a split country ends at the dot of the region holding its arrival airport.

**Zombie flights**, three kinds of arc: *bitten only* (`zombies < 0.5`) as above; *zombies walk off* (`zombies − contained ≥ 0.5`) in `--fx-zombie-flight` at 1.5 px, the head a hollow square at the point where an average E2 passenger turns (`1/x − 1/(eˣ − 1)` of the way, clamped to 0.08–0.85), with a square ring bursting outward at the destination airport (650 ms); *held on landing* (zombies aboard, all held), vermilion, ending in a green `--fx-held` × at the airport for about 1.1 s; the arc fades as it flies only when nobody infectious got off (no still-bitten passenger and the flight seeded nothing). Under the arc cap: seeding flights first, then flights whose zombies got through, then held ones, then by count. Marks are 0.75× on a map narrower than 600 px.

**Sea arcs** (`mode === "sea"`): a dashed quadratic curve between the route's ports (`ZDATA.sea[route].portA` and `portB`, starting at the port of the record's `from` country; the countries' centroids without ports), bowed 15% of its length, in `--fx-sea`, with a 3 px chevron head; duration `min(1600, 500 + 0.4·km)` ms ÷ speed (km between the ports); at speed 3 only seeding records; anything that hit-tests arcs uses the same curve. Ports on islands the map does not draw end the arc over the sea.

**Land arrivals** (seeding, mode land or link): a chevron from the source centroid to 40% of the way to the target, fading over 1.5 s. **New-outbreak pulse** at the target centroid for every `arrival` event: a ring grows from 4 to 22 px over 1.6 s while alpha falls 0.9 → 0, three times; a static thin ring then stays for 7 sim days.

**Reduced motion:** no moving heads, pulses or transitions; static arcs (and static dashed sea curves) from the last 3 sim days with alpha by age (halved for a held flight from which nobody infectious got off), each ending in its mark, and static rings for new outbreaks.

### 5.6 Components

**Masthead headline** (`#headline`, Newsreader 600, 28 px, 20 px on phone): the text of the highest-priority event of the current view day; replaced when a new event has `pri ≥` the current one, or when the current one has been shown for ≥ 3 s real time and a new event has `pri ≥ 30`; on load and on scrub, the highest-priority event in the 10 days up to the view day. For a fallen world it reads "The world fell. Day N." `#day-label` reads `Day 47 · April` (the month from `sim.monthOf`). The standfirst's number is `inhabitedCount`, written at runtime into `#standfirst-n`.

**Stat tiles** (Archivo 600 at 75% width, 34 px value, 24 px on phone; 3 significant figures, "8.11B", "189K"; no tween under reduced motion):

| Tile | Value | Subline / extra |
|---|---|---|
| Day | `143` | "Began in Brazil · Sprinter" ("Began in the United States": names in running text use `nameOf`) |
| Humans left | `5.21B` | "64.2% of start · −38.4M today" (the delta in ink); appends " · {fmtCount(hidden)} in hiding" when `history.hidden ≥ 0.001·W0` (on phones only when it is ≥ 1% of humans) |
| Zombies | `1.94B` | "+22.1M today · peak 2.3B on day 188" |
| Countries fallen | `{fallenRule} / {ruleCount}` | `#fallen-strip`: `ruleCount` cells in order of fall, filled `--st-5` and hatched when fallen, with a tick at `ceil(0.5·ruleCount)`. Subline "{reached} of {inhabitedCount} reached · world falls at {88} of {175}", plus " · {k} small fallen" when k > 0. Title: "{fallenRule} of the {175} countries drawn as shapes have fallen; the world falls at {88}. The {27} small countries drawn as dots don't count towards it." |

**Timeline** (`#timeline-svg`; 200 px tall on desktop, 120 px on phone):
- A 100% stacked area of W0, bottom to top: `.area-humans` in `--human` with the bitten band `.area-bitten` (`--human` plus a 135° hatch), `.area-zombies` in `--zombie`, `.area-dead` in `--removed`; bands have a 2 px `--surface` gap. `.area-hidden` is an **overlay inside** the humans area (never stacked: `history.humans` already includes R), from `y(humans − hidden)` to `y(humans)`, filled `url(#hidden-pattern)` (dots from `--human` and `--surface`).
- A solid log-scale line for active zombies (`.line-zombies-log`) and a dashed one for bitten (`.line-bitten-log`) on a right-hand axis with ticks at 1, 1K, 1M and 1B.
- y ticks at 0/50/100%; x ticks every 30 days ("D30"). The domain is `[0, 365]`, extending to 730 with a 400 ms rescale once the day passes 330. An ended run's domain closes in on the run over 400 ms (at once under reduced motion): the last day (or the longest ghost line) plus room for the labels, rounded up to 10 days when at most 180 and to 30 otherwise, never below 60 or above 365/730; short charts label every 10 days; markers, diamonds, ghosts, log lines and the scrubber follow; Replay and new runs return to 365.
- **Right-end labels.** Humans, Bitten, Zombies, Dead, "In hiding" (when hidden ≥ 1% of W0), the two log-line labels and the ghost labels are placed in one pass: each takes the free spot nearest the point it names, never on another label, a right-axis tick label, the scrub handle or an order diamond, always inside the chart; a band label stays inside its band; a label goes into the right-axis column only when nothing else fits, and a label with no free spot is hidden. Tick labels are never hidden. A ghost label over the bands sits on a paper chip (`.ghost-label-bg`).
- **Story markers** are HTML buttons in `#story-bar` (`role="toolbar"`, one tab stop, arrow keys and Home/End move between them) at their true day, for events with `pri ≥ 60`: where two would be closer than 18 px the higher-priority one stays (ties: the earlier day), at most 12. Hover or focus shows `#story-tip`.
- **Intervention diamonds** for `intervention` events; hovering one shows "Day N · order".
- **Ghost lines:** `.ghost-line`, dashed `--ink-2`, the humans share, labelled "Without {change}" (cordons: "Without nationwide cordons"/"Without hot-zone cordons" when they were Off; "With nationwide cordons kept: {N}% left" or "With hot-zone cordons kept: {N}% left" when a step went from a level to another level or to Off). Ghost and projection runs start 250 ms after a change, are cancelled by a newer change, and run in short slices.

**Scrubber** (`#scrubber`, `role="slider"`): a vertical rule with a 16 px handle and a 44 px hit area; ←/→ ±1 day, PageUp/PageDown ±10, Home/End. `aria-valuetext` reads "Day 143: 5.2 billion humans, 1.9 billion zombies", ending with "Orders: …" on an intervention day (a visible tip shows while it has keyboard focus). Scrubbing pauses playback and sets `viewDay < sim.day`; the map, tiles, tooltips, panel and leaderboard then read `sim.dayView(viewDay)` (and `regionView`), and arcs are suppressed. `#btn-live` returns to the live day.

**Dispatch feed** (`#feed`): the newest 50 events with day ≤ viewDay, newest first, in Newsreader 15 px; `pri ≥ 60` gets `.pri-high`; clicking an item selects its country; `#live` announces events with `pri ≥ 60`, at most one every 5 s. Region events enter the feed only with pri ≥ 25 (all of them appear in the panel's history).
- **One landing, one line:** an air `arrival`, the same day's `zombieFlight` notice for that country (zombies got through) and the `detected` event it caused fold into one dispatch ("China confirms its first cases as zombies walk off a flight from São Paulo (GRU)"); with no arrival that day the detection hosts the notice; the line takes the highest priority among them. A detection by flight with no notice that day reads "{Name} confirms its first cases as zombies walk off a plane".
- **Folds:** dispatches of the same type on the same day, all below priority 60, fold into one line with a link per country and an inline "and N more"; an article shares a no-wrap span with its country's name. Fold texts: "Zombies fly into N more countries" (arrivals), "N countries confirm their first cases as zombies walk off flights", "Flights land with zombies aboard in N countries", "Airport crews hold zombies on flights into N countries", "Streets empty in N countries", "Survivors hold out in hiding in N fallen countries", "Survivors come out of hiding in N countries", "Fighters in N countries have learned how to put the dead down", "Officials in N countries deny reports of attacks", "Refugee boats put out from N countries", "Leaked videos force N governments to admit their outbreaks" (leaks fold only with each other), "N countries confirm imported cases" (imported cases fold with each other); sea arrivals fold with the day's other arrivals; "N countries fall: the Gambia, Oman, …" (the link stays on the bare name).
- The run's first zombie flight leads like a priority-70 event (red bar, headline, story marker, `#live`) unless its line already ranks higher; these lines carry the map's mark under the day stamp (the × has empty CSS alt text). The `hiding` milestone (pri 60) gets a story marker, the headline and `#live`, like `milestone`.

**Country panel** (`#country`, shown on selection, which also adds `.selected` on the map):
- **Stats** from the view day; humans include hiders; `#cp-hidden-row` ("In hiding", "4.1M · 1.9%") shows when R > 0.
- **`#cp-origin`:** "Patient zero" / "Infected via Spain · flight MAD→BOG · Day 37" / "Infected via Peru · land border · Day 52" / the sea and "arrived as zombies" forms of the tooltip. The source name is a link button that selects that country.
- **Route from patient zero** (`#cp-route-box`): the walk up the engine's `source` to patient zero (at most `world.n` steps), drawn as the end card's chain. Earlier steps are `button.chain-link`s that select their country, focus then going to the new route's last button, or `#cp-name`; the last, the open country, is no button and carries `aria-current="true"`. Shown when the panel shows the truth (not in fog), for an inhabited country other than patient zero reached by the view day, every step reached by then; otherwise, and when the panel closes, the list is emptied and the box hidden; with the panel still open, focus left in it moves to `#cp-name`. It follows the view day; unchanged, it keeps its DOM and focus.
- **`#cp-chart`:** 320×120, a 100% stacked area of S+E / Z / D for the country with a day axis, the hidden overlay from `countryHistory(key).R`, and the same two log lines.
- **`#cp-timeline` chips:** Arrived, Detected, Admitted (`announceDay`, when it differs), Imported case (when the announcement was), Flights grounded, Borders sealed (only for a country with something to seal), Martial law, Collapsed, Fallen / Cleared, each with its day; "Cordons in force" when `explain().cordon > 0`.
- **Why it held or fell:** `#cp-why-text` is generated from `sim.explain(key)` ("Each zombie here makes 1.4 more (Rt). Dense cities ×1.32, winter cold ×0.55, martial law ×0.81."), listing the two factors furthest from 1; a `'fear'` factor ("Fear cuts bites by N%") when `beta.source === 'fear'`, with value `beta.behaviour`; the curfew or martial-law factor uses `beta.behaviour` when `source === 'orders'`; a cordon factor ("Cordons cut bites by N%") when `beta.cordon < 0.995`. While denying: "The government has known since day {d} but denies it."; after a leak: "It admitted the outbreak on day {a}, after video leaked." For a FALLEN country with no fall day: "Fewer than 1 in 10 people are left in the open."; a fallen country appends " {R} people hide." (R on the view day). A cleared country: "The infection is gone. If it came back today, each zombie would make {Rt} more (Rt)." plus its two strongest factors. Rates are the live day's; while scrubbing the text says so ("(Rates as of day N.)") and the behaviour meters are hidden.
- **`#cp-basis`** (package 9): the latest `lockdown` event's `basis` by the viewed day: "Martial law declared on day {d}, ordered on its own count of {active} active cases as of day {asOf} (report of day {pub})."; in fog "Martial law was ordered on the government's own count."; hidden without one.
- `#cp-bars`: four bullet bars (health system, military, state capacity, guns per 100), each with a world-median tick from `world.medians`. `#cp-behaviour`: Fear 0–1 (F), with "fatigue ×0.6" when fatigue < 0.95; Fighters' experience `×{alpha.learning}`, shown only when ≥ 1.0.
- **Regions list** (`#panel-regions`, split countries): rows by population, each with the name, an open-humans bar and day-reached/overrun/fell chips; the last free region highlighted; clicking a row highlights its dot; a final row "Walking between regions" shows `explain(key).walking`, so the rows' zombies sum to the national count. On phones the 8 largest and a "Show all (N)" button.
- **Levers:** `#cp-air` "Ground flights" and `#cp-border` "Seal borders" toggle the overrides between `closed` and `auto` with `aria-pressed`; disabled for uninhabited countries, in demo mode, for a country with no air routes (Ground flights) or with no land border, link or sea route (Seal borders); `#cp-note` gives the reason ("No land borders, links or sea routes to seal.") or says "It has already grounded its flights and sealed its borders on its own." when it closed without an order. `#cp-start` reads "Start a {Strain} outbreak here" and starts a new outbreak in this country with the strain on screen and the current setup's other values; in demo mode it leads the panel, with `#cp-strain` "Change strain", which opens setup with that country and strain filled in.

**World response** (`#response-sliders`): one slider row per response META entry (cordons with Off, Hot zones, Nationwide and `aria-valuetext` "Internal cordons: Nationwide"). On change: if `sim.day > 0` and the run has no outcome, make a ghost (`sim.clone()`), apply the change with `setParams` or `setOverride`, and run the ghost to `maxDays` in slices, storing `g.history.humans` as a ghost line. At most 2 ghost lines; a third drops the oldest. In demo mode the sliders work: interacting ends demo mode but keeps the run. After the end the sliders are disabled with a note; any intervention clears the odds result.

**Setup drawer** (`#setup`; a right-side drawer on desktop, a full-screen sheet on phone):
- `#pz-select` lists inhabited countries A–Z (bare names); `#pz-random` picks one weighted by `airPaxM` (app.js may use `Math.random`). `#setup-region` "Start in", for split countries: the default first, labelled for its airport ("Busiest airport: {Region}"), then the other regions; a non-default choice writes a Z3 code, and the setup passes the chosen region whenever it seeds a split country.
- Preset radios set every strain slider; moving any strain slider selects "Custom". Strain-card bars (0–1): Spread = clamp01(0.45·(β0−0.2)/1.3 + 0.35·ln(incub/0.05)/ln(280) + 0.2·stealth); Ferocity = clamp01(0.6·(β0−0.2)/1.3 + 0.4·(tough−0.5)/1.5); Endurance = clamp01(0.5·ln(halfLife/14)/ln(26.07) + 0.3·coldTol + 0.2·reanim/0.2).
- **Seed** in uppercase base 36; `#seed-reroll` draws a new seed. **Scenario code:** `#code-input` shows `ZSim.encode(...)`; `#code-copy` copies with `navigator.clipboard` inside try/catch (on failure it selects the text); `#code-load` (or Enter in the field) decodes the code, fills the form and rewrites the field in the current form (a Z1 code shows as Z2), even while the field has focus. Codes are read only through `ZSim.decode`. Scenario-code messages go to `#code-status`, not `#live` ("Scenario loaded: Iceland, Shambler strain, seed 5.").
- **The setup follows the run on screen:** when a run of the visitor's own starts (including a quick start from the demo) or the demo is left by an intervention, the form adopts its patient zero, region, strain and start month.
- **`#btn-start`** builds a new sim, seeds the patient zero (5 bitten, in the chosen region), renders day 0, closes the drawer, clears ghosts, leaves demo mode and autoplays (unless reduced motion is set). `history.replaceState(null, '', '#' + code)` is wrapped in try/catch.

**End card** (`#endcard`): shown when `sim.outcome` is set; adds `body.is-ended`, pauses playback, becomes a bottom sheet on phone. At the natural end the page does not scroll: a "Final edition" pill (`#final-pill`) over the map, or floating at the bottom of the window when the map is out of view, scrolls to the end card and focuses its title. `ec-kicker` reads "Final edition · Day {day}". A new run empties the hidden card (kicker, title, subtitle, stats, chain heading, chain and reveal list; `#ec-reveal` hidden, unpressed) and the hidden response result (`#resp-result`) (package 8).

| type | title | sub |
|---|---|---|
| fell (countries rule) | `The world fell. Day {day}.` | "Half the countries on the map ({fallenRule} of {ruleCount}) are gone. {humans} people still hold out in {N} countries. {Name} has held out longest." ({humans} counts S+E1+E2+R over the N inhabited countries that have not fallen) |
| fell (humans rule) | `The world fell. Day {day}.` | "Fewer than one in ten people are left: {humans} still hold out." |
| contained, humansLeftFrac > 0.99 | `Contained. Day {day}.` | "The outbreak never left {name}." if one country was reached, else "{n} countries hit, {dead} dead." |
| contained, otherwise | `The dead are gone. Day {day}.` | "The last zombie fell on day N, at a cost of {dead} lives." |
| survived | `The long night. Day {day}.` | "{humans} humans hold the line against {zombies} undead." |

- **`#ec-stats`:** peak zombies with its day, humans lost, "Countries fallen: {fallenRule} of the {ruleCount} on the map, and {k} of {27} small countries", fastest fall ("Bangladesh: 9 days from first case"), toughest holdout ("None" when there is no candidate; never patient zero) or, for a contained run, "Last to clear: {Name}, on day N" (the last country to declare itself zombie-free; ties on that day go to the one whose infection lasted longest), "In hiding: {fmtCount(summary.hidden)}" when > 0, and "Last stand: {Region}, {Country} ({open}% in the open)" from `summary.lastStand`. A possessive of a plural name takes a bare apostrophe ("Without the United States' flight ban").
- **`#ec-chain`:** headed "Last country reached: {Name}" (`#ec-chain-title`; "Where it began" for one country), chips from patient zero to the last country reached, each "{Name} · D{day}" (bare names) and a `button.chain-link` that opens its country, with SVG glyphs for the origin, air (plane), land (footprints), sea (boat) and a fixed link, each with an sr-only prefix ("Patient zero", "by air", "over land", "by ferry or boat", "by fixed link"). On desktop and tablets the card stays and the chip keeps focus. On desktop, when the bottom of the panel's `#cp-name` is below the window, `#ec-chain-title` scrolls to the top (8 px `scroll-margin-top`; instant under reduced motion). On tablets the panel's own `nearest` scroll runs unless it would lift the chip above the window; then `#ec-chain-title` goes to the top instead (package 8). On phones the sheet replaces the card.
- **Buttons:** Replay (same seed and params; it does not keep mid-run changes, and its tooltip says so), New seed, Run N futures, Close (×), which keeps the map visible. When the demo ends, the primary button reads "Start your own" and opens setup.

**Odds** (`#odds`, "Was it luck?"): runs `ZSim.runHeadless` for seeds `seed+1 … seed+K` with the run's current params and patient zero, K = `isPhone() ? 8 : (world.nR > 0 ? 10 : 20)`; the buttons and the blurb say the number ("Run 10 futures"). One seed per `setTimeout(0)` slice, with a progress label. Before a run: an outlined "{K} futures", one sentence, a dashed placeholder bar and the button. After: a large "N% of futures fell" (or "reached the long night" / "were contained"), with ", like this one" once this run has ended the same way, then `#odds-bar` (Fell `--zombie`, Long night `--removed`, Contained `--cleared`, each with a text label), the summary line ("In 10 futures: fell 60%, long night 30%, contained 10%. Median humans left 31%.") and the button.

**Leaderboard** (`#board`, at most 2 Hz): the top 8 of the countries of 1M+ people (`world.pop0[i] >= 1e6`, the end card's rule). "Hardest hit" ranks by % of humans lost, footer "{reached} countries reached · ranking countries of 1M+ people"; "Holding out" ranks reached countries by % of humans remaining, footer "{untouched} countries untouched · ranking countries of 1M+ people". Rows are buttons that select the country; hovering a row outlines it on the map; rows move with FLIP over 300 ms, except under reduced motion.

**Table view** (`#btn-table`): swaps the map for a sortable table of `inhabitedCount` rows with columns Country, Status (the chip, "Denying" included), Humans left %, Zombies, First case; on phone 3 columns (Country, Status, Humans %). Rows are updated in place and keep focus while playing; their order is frozen for up to 2 s while a pointer is pressed on a row.

**Callout** (`#callout`, desktop ≥ 1100 only): one Newsreader label with a hairline leader line, pinned to the current headline's country centroid; hidden while scrubbing. It swings to the left of its point near the right edge and below it near the top. For a zombie flight it reads "Zombies fly into {name}" or "{Name}: zombies held at the airport".

**Names in running text** come from `ZSim.nameOf` and `regionNameOf`: "Began in the United States", "Infected via the Dominican Republic", "across the border from the Dominican Republic", the callout, `#cp-note`, `#live` and the end card's subtitle and stats. Titles (the chain and route headings included), the table, the leaderboard, dropdowns, the end card's chain chips and the panel's route steps keep the bare name. "Region" in visible text means a sub-national region only; continents are "continents". The words "larger countries" appear nowhere.

**Help "About the data"** (`#help`): Natural Earth (public domain); NOAA PSL GHCN_CAMS 1991–2020 with NOAA's credit line; GeoNames (CC BY 4.0) for the population weights and border populations; the curated closed borders and openness classes; "US land-border crossings: U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data 2024 (public domain)"; "Border elevation: NOAA ETOPO1 (public domain)"; "Border openness classes: curated (Schengen and other open-border areas, restricted and closed borders)"; "Small countries: World Bank World Development Indicators and Worldwide Governance Indicators (CC BY 4.0), the UHC service coverage index (WHO/World Bank), capitals from GeoNames (CC BY 4.0), land boundaries from the CIA World Factbook (public domain), and airports' 2023 passenger reports."; "Sea routes: curated from ferry operators and from UNHCR, IOM, the U.S. Coast Guard and national agencies. Each route carries the daily crossings its source reports where one is published."; the estimated country attributes and airport traffic; GHS-POP R2023A and Natural Earth admin-1 with their credit lines (§4.3); and the validation references as test-only data not in the page: JHU CSSE COVID-19 (CC BY 4.0), the 2009 H1N1 tables, and "SARS 2003 (WHO's table of probable cases) and mpox 2022 (WHO's data, CC BY-NC-SA 3.0 IGO, via Our World in Data) are held out: never used to tune the model, and not in this page." The help list ends with `#help-guide`, which opens the guide.

**Robustness.** `frame()` schedules itself once per screen refresh, and playback stops while the tab is hidden. If a CDN library fails to load, the headline reads "The atlas could not load" and one notice with a Reload button replaces the tiles, map, rail, masthead tools, banner and day stamp.

### 5.7 Controls, keyboard, accessibility

Speeds: 1 = 2 days/s, 2 = 5 days/s, 3 = 15 days/s. The loop accumulates elapsed time × speed and calls `sim.step(1)` for each whole day, rendering once per frame.

Shortcuts (`SHORTCUTS`; ignored while focus is in an input, select or textarea; inside the setup drawer or help popover only Esc and "?" act):

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `.` | Step one day |
| `←` / `→` | View day −1 / +1 (Shift: ±10) |
| `1` `2` `3` | Speed |
| `R` | Replay (same seed) |
| `N` | New seed |
| `/` | Find a country (focus `#country-search`) |
| `S` | Open setup |
| `T` | Cycle theme: system, light, dark |
| `F` | Fog of war on or off (§5.9; not with Shift, Ctrl, Alt or Meta) |
| `G` | How it works |
| `Esc` | Close sheet, drawer or popover |
| `?` | Shortcuts and data sources |

Accessibility and other rules:
- **Focus:** a visible 2 px `--focus` outline with 2 px offset on every interactive element. On desktop, closing the country panel or end card returns focus to the control that opened it, or to Play; starting a run from a control that then disappears moves focus to Play.
- **Map paths are not focusable.** Keyboard and screen-reader access is through the search box, the feed, the leaderboard, the table, `#pz-select`, the panel's route and the end card's chain (buttons: Tab, Enter, Space).
- **`#map` aria-label** updates every 10 sim days, for example "Day 120: 31 countries infected, 4 fallen", counting every country (in fog "Day 120 (official figures): 31 countries reporting cases, 4 known fallen").
- **No** `alert`, `confirm`, `prompt`, `print`, downloads, `fetch` or `XHR`.
- **localStorage** (try/catch around every access) holds only `zed.theme`, `zed.speed`, `zed.demoDismissed` and `zed.fog` (§5.9).
- **Theme:** set `document.documentElement.dataset.theme` to `light` or `dark`, or remove it for system.
- **Reduced motion:** no autoplay, arcs and pulses are static, no transitions or FLIP, and the default speed is 1.

### 5.8 The "How it works" guide

**DOM and behaviour.** `#btn-guide` (first in `.mast-tools`, `aria-expanded`, `aria-controls="guide"`), `#help-guide` and the shortcut `G` open `<div id="guide" class="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title" hidden>`: a header (`#guide-title` "How it works", `#guide-close` ×), `nav#guide-toc` ("Sections") with buttons, not `#` links (the app reads the URL hash for scenario codes, so the guide never changes it; each button calls `scrollIntoView`), and `#guide-body`. It is a full-viewport sheet that scrolls inside itself; Esc or × closes it and focus returns to the opener; Tab is trapped inside. Playback pauses while it is open and resumes on close, unless the user had paused. The body is built lazily on first open, in Newsreader for prose and Archivo for tables and numbers, in both themes, with no horizontal scroll at 320 px (tables scroll inside themselves).

**Numbers.** Every number that exists in the engine or the data is rendered by `gv(src, fmt)` as `<span class="gv" data-src="CONSTANTS.ANN_MEAN" data-fmt="n">20</span>`, its value read at runtime. `data-src` is one of `CONSTANTS.<K>`, `PARAM_META.<key>.<field>`, `PRESETS.<id>.params.<key>`, `DEFAULT_PARAMS.<key>`, `world.<name>` (`inhabitedCount`, `ruleCount`, the point count, `airTo.length`, the land pair count, the link pair count, the counts per class from `landClass`, `airports.length`, `nR`, `splitCount`), `world.c.<ISO3>`, `zdata.<name>` (`sea.length`; the documented sea volumes' minimum and maximum by kind, `seaFerryMin`, `seaFerryMax`, `seaBoatMin`, `seaBoatMax`; `closedBorders.length`; `closedMultMin`, `closedMultMax`), `OFFICIAL.<K>` (`ZOfficial.CONSTANTS`) or `derived.<name>`, computed in app.js by `GUIDE_DERIVED`: `annTypical` = `ANN_MEAN`·(1 − the median govIndex) and `annBest` = `ANN_MEAN`·(1 − the largest govIndex), whole days; `worldFallsAt` = ceil(`WORLD_FELL_COUNTRIES`·`ruleCount`); `seaExodusMin` = `SEA_BOAT_VOL`·`SEA_EXODUS`; `kappaLock` = `KAPPA_MAX`·`LOCK_RESP_MULT`; `sigmaLock` = `SIGMA_MAX`·`LOCK_RESP_MULT`; and the readiness days `prepBest`, `prepTypical`, `prepWorst` = PREP_DAYS/(0.2 + govIndex) for the most effective, a typical and the least effective government; and from `ZOfficial`'s helpers over the inhabited countries, never re-derived: `obsLagTypical` (median `lagOf(world, i).cases`), `obsCaseTypical`, `obsCaseBest`, `obsCaseWorst` (median, largest, smallest `caseShare` with `DEFAULT_PARAMS`) and `obsDeathTypical` (median `deathShare`). `data-fmt` is one of `n` (as is), `pct` (×100 with "%"), `x` ("×" prefix), `inv` (1/value with thousands separators), `int`, `days` (rounded to whole days) and `pctr` (×100 rounded to a whole percent, for the official-figures shares).

Only data-source facts may appear as literal numbers: years ("1991–2020", "2024", "2025", "2023"), "50 km", "15,000" and "1:110m". Evidence facts appear only from the frozen `GUIDE_EVIDENCE` (`{text, source}`), each text a fragment of §2.13's evidence table (U6-B). The one other kind of literal number is a formula range that is not a constant, each in `GUIDE_FORMULA_FACTS` (`{text, expr}`) with the `src/sim.js` expression it is read from, which must appear there verbatim:

| id | Text in the guide | Expression in `src/sim.js` |
|---|---|---|
| `closeLag` | "after 2–10 days" | `Math.round(2 + 8 * (1 - gov[i]))` |
| `lockLag` | "after 1–5 days" | `Math.round(1 + 4 * (1 - gov[i]))` |
| `airKeep` | "keep 1–30% of their traffic" | `1 - (0.7 + 0.29 * gov[j])` |
| `borderStop` | "stops 60–95% of bitten people" | `1 - (0.6 + 0.35 * gov[j])` |
| `collapseAt` | "3–20% of the crowd" | `zp > 0.03 + 0.12 * g + 0.05 * mil[i]` |
| `substeps` | "four to twenty-four small steps" | `Math.min(24, Math.max(4,` |

A change to one of these expressions updates `GUIDE_FORMULA_FACTS` and the guide in the same change.

**Sections** (`GUIDE_SECTIONS_ALL`, in this order; ⟨…⟩ marks a `gv` value):
1. **What this is.** "Zed Atlas simulates a fictional zombie virus spreading through ⟨inhabitedCount⟩ countries: ⟨ruleCount⟩ drawn as shapes on the map and ⟨points⟩ small countries drawn as dots." The largest countries are split into regions (section 4); elsewhere each country is one crowd. Every day people are bitten, turn, fight back, hide or die, and some travel; the randomness is seeded, so the same seed and settings replay exactly and a scenario code stores both. The virus, the strains and the news are invented; the countries, their people, airports, borders, climate, regions and sea routes are real data.
2. **One day in the simulation** (an ordered list mirroring §2.5): the calendar moves on and temperatures follow each country's monthly normals; people react (fear rises with the past ⟨FEAR_RISE⟩ days' attacks and fades over about ⟨FEAR_MEMORY⟩ days, and fighters learn); governments notice, announce or deny, close airports and borders, declare martial law or collapse; each outbreak runs in four to twenty-four small steps; people travel (bitten people fly, cross borders, bridges and tunnels, take ferries and boats, and move between regions; zombies only walk); the news is written; the world is counted and the end checked.
3. **Seven groups of people**, a table with the timeline's swatches: people in the open; bitten, first and second stage ("still human, still fighting, and they can travel"); zombies ("walk, never fly or sail"); corpses ("may rise again"); removed ("destroyed, buried, or isolated for good"); in hiding ("out of the crowd; they count as humans but never travel or fight").
4. **The rules**, one short sub-section each, with numbers from the engine:
   - **Bites:** infectivity, crowding (×⟨CROWD_MIN⟩ to ×⟨CROWD_MAX⟩: Bangladesh ×⟨c BGD⟩, Canada ×⟨c CAN⟩), cold, caution (curfews, and fear cutting contact by up to ⟨pct FEAR_MAX⟩), cordons, lethality; "Once fewer than ⟨pct DENS_FLOOR⟩ of the people are on the streets, zombies have to search for them."
   - **Turning and isolation:** the strain's incubation in two stages; isolation up to ⟨KAPPA_MAX⟩ a day at full response in a strong health system, ×⟨LOCK_RESP_MULT⟩ under martial law (⟨kappaLock⟩); stealth hides bites.
   - **Fighting, containment and learning:** kills ⟨ALPHA0⟩ per zombie a day when surrounded, scaled by guns, the army and toughness; ⟨pct H_PERM⟩ of destroyed zombies are gone for good; squads capture up to ⟨SIGMA_MAX⟩ a day, ×⟨LOCK_RESP_MULT⟩ under martial law (⟨sigmaLock⟩), until their capacity saturates; learning runs from ×⟨LEARN_START⟩ to ×⟨LEARN_MAX⟩.
   - **Rot, weather and seasons:** the half-life holds at ⟨ROT_REF_C⟩ °C, halves for every ⟨ROT_STEP_C⟩ °C warmer and doubles for every ⟨ROT_STEP_C⟩ °C colder, down to ⟨ROT_FLOOR_C⟩ °C; frost slows zombies of strains that do not tolerate cold; corpses rise again or are disposed of (⟨OMEGA0⟩ a day at full capacity).
   - **Noticing, telling and covering up:** "Noticing is not telling": a mean delay of ⟨ANN_MEAN⟩ × (1 − government effectiveness) days, "about ⟨annTypical⟩ days for a typical government and ⟨annBest⟩ for the most effective"; "Denying" (quiet at home, no public step because of its own outbreak, nobody abroad reacts; it still closes airports and borders when neighbours, air partners or the global alert call for it, and the dash-dot then stands in for the sealed dashes); leaks ⟨pct LEAK_BASE⟩ a day, more with zombies on the streets; what forces an announcement (martial law, collapse, a fall, zombies walking off a plane); what a government knows (from the day it notices it counts its outbreak as it would report it, cover-ups too, and orders martial law on that count); imported cases ⟨pct IMPORT_P⟩ per traveller × health, ×⟨IMPORT_PRE⟩ before the alert, announced at once; screening, in these words: "Airport screening turns some bitten travellers back before they enter. Nobody diagnoses them, so screening alerts no one. An imported case is different: a traveller who got in and was confirmed by doctors, which the country announces at once."; the global alert ⟨GLOBAL_ALERT_DELAY⟩ days after the first announcement or the first plane that lands zombies (even contained ones), and readiness 63% of the way after ⟨prepBest⟩, ⟨prepTypical⟩ and ⟨prepWorst⟩ days; one line on the limit: "Government effectiveness stands in for honesty; real governments differ."
   - **Official figures (fog of war)** (`#g-official`, only with `ZOfficial`): what fog shows; nothing before the announcement, and freezes; reports every ⟨CADENCE⟩ days, cases late by ⟨LAG_MIN⟩ (a perfectly effective government) to ⟨LAG_MAX⟩ days (⟨obsLagTypical⟩ typical), deaths ⟨LAG_DEATH⟩ more, a first or resumed report current; cases counted ⟨pct A_LO⟩–⟨pct A_HI⟩, at most ⟨pct A_CAP⟩ (Shambler: ⟨pctr obsCaseTypical⟩ typical, ⟨pctr obsCaseWorst⟩–⟨pctr obsCaseBest⟩), × (1 − ⟨STEALTH_K⟩ × stealth); deaths ⟨pct D_LO⟩–⟨pct D_HI⟩ (⟨pctr obsDeathTypical⟩ typical); the ramp from ⟨pct RAMP0_C⟩ and ⟨pct RAMP0_D⟩ over ⟨RAMP_DAYS⟩ days; every reported death also a reported case, so cases never below the dead (U1); surveillance raises the figures (power ⟨SURV_POW⟩); after a cover-up the government acted on more than fog shows; the reveal, routes hidden until "Show the true map"; the `GUIDE_EVIDENCE` facts.
   - **The government ladder:** the `STATUS_LABEL` names in order, with martial law once the government's own count of active cases passes one in ⟨inv LOCK_Z⟩ people, after 1–5 days; collapse when zombies reach 3–20% of the crowd (higher for strong governments and armies); refugees ×⟨REFUGEE_MULT⟩; rebuilding after ⟨REBUILD_DAYS⟩ quiet days; fallen below ⟨pct FALL_FRAC⟩ of its people on the streets, the bitten included (hiders do not count; the rung names both, because the "people in the open" group excludes the bitten); cleared after ⟨CLEAR_DAYS⟩ days with no infection (a government that knows also waits for a report of those days showing none).
   - **Travel policy:** the four `PARAM_META.travelPolicy.labels`, each in one sentence (Lax: "no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses", the slider's help text), plus: closures after 2–10 days; closed airports keep 1–30% of their traffic; a sealed border stops 60–95% of bitten people.
   - **Internal cordons:** the three labels; ×(1 − ⟨CORDON_BETA⟩·strength) on mixing; isolation cost ⟨CORDON_KAPPA⟩.
   - **Travel:** air, ⟨airEdges⟩ routes from ⟨airports⟩ airports, in-flight turning at ⟨FLIGHT_BASE_H⟩ h + 1 h per ⟨FLIGHT_KMH⟩ km, crews holding up to ⟨pct TARMAC_MAX⟩; land, ⟨landPairs⟩ borders by the people within 50 km of each side, the same capacity both ways, open ×⟨CLASS_OPEN⟩, ⟨restricted⟩ restricted ×⟨CLASS_RESTRICTED⟩, ⟨closedBorders⟩ closed letting through ⟨pct closedMultMin⟩–⟨pct closedMultMax⟩, the US–Mexico and US–Canada volumes measured; fixed links ⟨links⟩; sea: "⟨seaRoutes⟩ routes. Each carries the crossings a day its source documents, in the directions it documents: ferries ⟨seaFerryMin⟩–⟨seaFerryMax⟩ where operators publish a count, else ⟨SEA_FERRY_VOL⟩ each way; boat routes ⟨seaBoatMin⟩–⟨seaBoatMax⟩, else ⟨SEA_BOAT_VOL⟩. When a government falls apart, at least ⟨seaExodusMin⟩ a day put out on every route, and ⟨SEA_EXODUS⟩ times the usual traffic on a busy ferry. Bitten people only."
   - **Hiding and fear:** hiding starts above 1 zombie in ⟨inv HIDE_Z_LO⟩, up to ⟨pct HIDE_BASE⟩ + ⟨pct HIDE_RURAL⟩ × the rural share; hideouts are found at ⟨pct HIDE_EPS⟩ of the street rate; people come out below 1 in ⟨inv HIDE_SAFE⟩; fear cuts travel by up to ⟨pct FEAR_AIR⟩.
   - **How the world ends:** it falls when fewer than ⟨pct WORLD_FELL_HUMANS⟩ of humans are left (hiders count), or when ⟨worldFallsAt⟩ of the ⟨ruleCount⟩ countries drawn as shapes have fallen: "The ⟨points⟩ small countries drawn as dots don't count towards this. The rule keeps the threshold the simulation had before they were added: it is about the map's coverage, not about size."; contained, or "The dead are gone"; the long night on day ⟨maxDays⟩.
5. **Regions** (`#guide-regions`, shown only when the engine and data have regions; read from the engine): `world.nR`, `world.splitCount`, the split rule (with the 80M rule and why), what is regional and what is national, the three couplings with `REG_WALK_KMD`, `REG_DELAY_MAX` and `REG_ROAD_KMH` (road crossings "×2 the rate of a normal border with as many people near it, as across an open border", the clause shown only while `REG_OPEN_E` equals `CLASS_OPEN`), that airport closures ground domestic flights too, "Where it starts" (the default region, the busiest airport's, with the `regions.origins` cells; on an engine without `ZSim.defaultRegion` it says "the country's most populous region" and makes no airport-landing claim) and "Abroad" (arrivals land in the region owning the arrival airport). Then the region rows from `ZREALISM`:
   - **Timing,** in the step's words, over the countries the step rows measure: "In the {nOn} split countries that lose half their people both as regions and as one crowd with responses on ({nOff} with responses off), losing half the people takes a median {stepOn} days longer than it would as one crowd ({stepOff} with responses off)", then "That added delay is what regions claim, and it meets its target (≥ 15 days) with responses on and off" (read from the step rows' status); while both slope rows miss their pre-registered 15: "It does not grow measurably with area within the split countries." when both slopes' 90% intervals reach zero (else "It grows far less with area than we set out to show."), and "Before building regions we set ourselves a target of 15 days more for every tenfold increase in a split country's area, and that target failed: the delay changes by {slopeOn} days per tenfold area with responses on and {slopeOff} with them off, and the 90% intervals of both reach zero (from {loOn} and {loOff}). Regions add a step, not a slope, so after that failure the added delay itself became the target." (When a slope met 15: "Within those countries the delay grows with area: …".) The slope rows show "Pre-registered: ≥ 15 d per tenfold area (report)" and "Failed". A pooled slope is never shown as "days per tenfold area".
   - **The holdout:** "In countries of 2M km² or more, in runs where the country loses half its people, the last region of 100,000 people or more is overrun a median {H} days after the first, or is never overrun by day 730, which then counts as day 730: that is the case in {never} of those {n} runs. Over the {nAll} runs in which every region is overrun, the median is {HAll} days. {Countries with no measured run} never count: none of their regions is overrun, or they never lose half their people. This is set by the walking speed ({REG_WALK_KMD} km a day), which is calibrated, not measured." Then, from `regions.holdoutDetail`: "Alemi et al. found remote areas of the United States holding out; in this model the United States shows {a last stand of {H_USA} days | no last stand} with responses {on|off}."
6. **The strains:** a table of `PRESETS` × the nine strain parameters, with `PARAM_META` labels and units, plus each blurb.
7. **Where the data comes from:** the help credits in full sentences, the small-country and sea-route sources, GHS-POP R2023A (CC BY 4.0) and Natural Earth admin-1, and the held-out references with their licences (WHO's SARS table; WHO's mpox data, CC BY-NC-SA 3.0 IGO, via Our World in Data; both test-only).
8. **How realistic it is,** from `window.ZREALISM` (absent: "The realism scores are not bundled with this build."):
   - if `ZREALISM.stale`, first: "These scores were measured on an earlier build of the engine or its data.";
   - the explanation: "We let a COVID-like strain spread with no government response and compare the order in which the model reaches countries with the order in which real outbreaks reached them. Spearman's ρ is 1 when the order matches and 0 when there is no relation. The bracket shows how much the score depends on which countries are in the reference.";
   - a table of `covid.rho`, `covid.full`, `h1n1.rho`, `h1n1.full` with the two baselines;
   - a **held-out** table of the six `heldout.*` rows, marked "never used to tune the model", with a sentence each, computed from the numbers, never chosen by hand: SARS from `heldout.sarsMap` (n, the model's ρ against both baselines, and, when its 90% interval includes zero, "this test cannot tell the model from chance"); mpox from `heldout.mpoxMap` ("the model beats both naive rules" when its ρ exceeds both baselines', else "the model does not beat both naive rules");
   - the honest line, also computed: when `covid.basePax`'s ρ exceeds `covid.rho`'s, "On COVID-19, the naive rule 'the country with the bigger airports reports first' (⟨covid.basePax⟩) still beats the model (⟨covid.rho⟩)."; otherwise "On COVID-19, the model (⟨covid.rho⟩) beats the naive rule 'the country with the bigger airports reports first' (⟨covid.basePax⟩).";
   - changes since the last version are "no measurable change" unless their two-stage interval excludes zero;
   - then climate (`climate.maeAll`), borders (`borders.korPrk`, `borders.indChn`, `borders.usLand` as data plumbing), in-flight turning (`flights.bitten1000`), the survivor tail (`tail.brazil`, with its 72 seeds, and `tail.world`), the strain bands (`personalities.*`) and the demo (`demo.end`), each as label, value and target; `perf.futures` labelled as engine time in Node.
   - **Near limit.** Beside the "Pass" pill of a bundled row with `near.warn`, a second pill reads "Near limit" (class `g-status--near`, a warning style from theme tokens, light and dark, not the fail style), with the margin text as its `title`. One sentence under the "Other checks" table gives the rule: "Near limit: the check passes, but by no more than its margin (0.03 in ρ; one run or one item; 10% of the bound; 15% for run times)." (A23)
9. **What is deliberately unrealistic** (fixed text): zombies never fly or sail; strains are sliders, not biology; no age groups or contact matrices; regions in the ⟨splitCount⟩ largest countries, one crowd per region elsewhere (so few second waves); today's air network for every scenario; small countries are dots, and the 1:110m map is coarse; government effectiveness stands in for honesty; governments order martial law on their own under-counted figures, and every other choice follows announcements or events; fog of war changes only what you see; ferries without a published count carry a flat stand-in volume; on phones the panel's Regions list is the way to follow the regions; the demo is chosen so that the world falls on day ⟨demo.end⟩, said in months.

### 5.9 Fog of war

A viewing mode, off by default, showing only §2.13's official figures. With fog off every surface is unchanged and no fog element shows; no observer failure reaches the page.

**Toggle.** `#setup-fog` ("Fog of war: show only what governments report"; `#setup-fog-help`: "Figures arrive late and under-counted, and stop when a government falls. The truth is revealed at the end. The outbreak itself is the same, so scenario codes don't change."), `#btn-fog` "Fog of war" beside `#btn-metric` (`aria-pressed`, title "Show only official figures (F)") and the key `F` agree; while "Show the true map" is on, `#btn-fog` reads not pressed and it or `F` returns to the official view. Saved as `zed.fog` (`'1'`/`'0'`), it applies to the demo, works mid-run and is never in a scenario code or the URL hash. Switching re-renders every surface within a frame; `#live` says "Fog of war on: you see only what governments report, as of their last report." or "Fog of war off: you see the true state." `#fog-stamp` "Official figures" shows beside `#day-label` in fog. Without `ZOfficial` the controls stay hidden.

**Observer and guard.** `startRun` attaches a fresh observer after the seeding and before the demo's first days; `stepLive` samples it each day (futures, ghosts and `runHeadless` run none). Every page call into it goes through one guard: on an exception the observer is detached for the run, the view falls back to the truth, `#btn-fog` and `#setup-fog` are disabled with the title "Fog of war is unavailable for this run", `#live` says "Fog of war is unavailable for this run: you see the true state." once, and one `console.error` is logged; everything else goes on unchanged.

**Switch points.** In fog `viewData()` returns the official view, cached per day: `S` humans, `E` 0, `Z` active, `D` deaths, `R` none, the status NONE→CLEAN, OUTBREAK→DETECTED, NODATA→COLLAPSED and the others by name, the public flags, plus cases, `asOf` and `pub`; classes, overlays and the board never see HIDDEN or DENYING. `regionData()` returns null. `docs/package-6-truth-reads.md` lists every other truth read in `app.js` with its fog treatment.

| Surface | In fog |
|---|---|
| Map | Stage from `active/pop0` (humans metric `humans/pop0`); NONE is `st-0`, silent infected countries included; NODATA `.fog-nodata` (`--nodata`, the collapse hatch); dots alike; no `.is-hidden` or `.is-denying`; region dots by `rPhase(r, asOf_i)`, none for NONE; `#fog-empty` "No government has reported a case yet." until the first report |
| Canvas, legend | Only the public "zombies walk off" and "held on landing" arcs, one per `zombieFlight` notice and from it alone (its airports; held or not), at any speed, never faded; pulses at announcements; legend "Reported cases per person", "No reports", `#legend-nodata` "No data"; no dotted, dash-dot, flight or sea keys |
| Tiles | "Humans left (reported)" `W0 − Σcases` ("{x}% of start · {Δ} this week"); "Zombies (reported)" ("{Δ} this week · reported peak {P} on day {d}"); "Countries fallen (known)" `knownFallenRule`/175 ("{announced} of 202 have reported cases · world falls at 88 of 175"; the title adds "Countries that fell without telling anyone are not counted until the end."), `#fallen-strip` alike; the empty-state line before the first report |
| Timeline | No truth areas: a `--official` step line "Humans (reported)", log lines "Zombies (reported)" (solid) and "Cases (reported)" (dashed); markers for visible events only; ghost lines and the response result wait for the end ("The effect of this change shows when the truth comes out."); scrubber "Day 143: 5.2 billion humans reported, 1.9 million zombies reported"; the empty-state line |
| Tooltip | Official chip; "Reported cases", "Reported dead", "Reported zombies"; "As of day {asOf} (report of day {pub})", "No data since day {d} · last report day {pub}" or "No reported cases"; "First reported"; reported region phases; step sparklines |
| Panel | Official stats, `#cp-asof` (on tablets in a grid row under the stats; empty while the country has no report, `#cp-origin` alone then reading "No reported cases", package 8); `#cp-origin` "First reported on day N" with the public cause; no route (`#cp-route` emptied, its box hidden); reported lines in `#cp-chart`; public chips only (Admitted, Imported case, Flights grounded, Borders sealed, Martial law, Contact lost, Restored, Fallen, Cleared); `#cp-basis` in words only (§5.6); `#cp-why` "Officials report {cases} cases and {dead} dead as of day {asOf}. Reports come about every 7 days, {lag} days behind."; `#cp-bars`, `#cp-behaviour`, `#cp-bitten` hidden; regions as reported phases "as of day {asOf}", with no open share, zombies, walkers or last-free; the surveillance help adds "Higher surveillance also raises the reported figures." |
| Feed, headline, `#live`, markers | Visible events (below) and "Reported zombie count passes {1 thousand / 1 million / 100 million / 1 billion}" (pri 60) |
| Board, table | Reported cases per head (shares under 1%, or a humans share over 99%, to 2 significant figures); reporting countries by reported humans share; "(no data)" rows; footer "{n} countries have reported cases · ranking countries of 1M+ people"; columns Country, Status, Humans left % (reported), Reported zombies, Last report (phone: the first three) |

**Visible events.** Always: `outbreak`, `detected` ("{Name} confirms its first cases", or the leak, imported or flight text; no denial length or lag), `zombieFlight`, `globalAlert`, `airClosed`, `borderClosed`, `lockdown`, `collapse`, `exodus`, `rebuilt`, `intervention`, `outcome`. Once the country had announced: `fallen`, `cleared`, `reinfected`, `reemerged`, `fear`, `learned`. Never: `arrival`, `fizzled`, `coverup`, `hideout`, `milestone`, `hiding`, `crossover`. `regionReached`, `regionFallen` and `lastRegion` show on the country's first publication day whose report covers them, never while frozen; `regionReached` loses its source ("{Region}, {Country}: first cases reported"); `#cp-regions-news` alike. Folds apply to the visible set; scrubbing is safe.

**The reveal.** If fog was on at any point of the run, the end card's `#ec-reveal` "What the reports missed" lists from `obs.reveal()`: cases, dead and mapped countries fallen, reported or known against the truth; the biggest gaps ("India: 2.1M reported, 41M in truth (19×)", ratios of 10 or more rounded, with thousands separators, "(over-reported)" when the reported cases exceed the truth; "{Name}: only its first case reported, {V} in truth"); "The cover-up in {name} hid {N} victims for {D} days" (the largest); "{k} countries were hit but never reported a case ({c} of them knew and kept quiet); {j} of them fell"; "{m} countries stopped reporting: their governments fell or lost contact" (`frozen`). If fog is on at the end, the truth areas fade in (400 ms; at once under reduced motion; the true log lines stay off) with the ghost lines and response result. `#ec-reveal-map` "Show the true map" (`aria-pressed`) shows the truth on every surface for the rest of the run, the panel's route included; Replay and New seed reset it. The end card's chain stays the truth in fog; its chips open fog panels, with no route. Phones: the reveal in the bottom sheet, top 3 gaps.

**Themes, DOM.** `--nodata`, `--official` and `--fog-stamp` are in all three theme blocks, pass the colour-vision check against vermilion and blue, and are not purple. No horizontal scroll at 320 px; touch targets ≥ 44 px; no pulses or fades under reduced motion. New ids: `#fog-stamp`, `#btn-fog`, `#fog-empty`, `#legend-nodata`, `#cp-asof`, `#setup-fog-row`, `#setup-fog`, `#setup-fog-help`, `#ec-reveal`, `#ec-reveal-title`, `#ec-reveal-list`, `#ec-reveal-map`.

---
## 6. Default state on load (app.js)

1. Read `zed.theme`, `zed.speed` and `zed.fog` from storage.
2. Build the world with `ZSim.createWorld(window.ZDATA)` and set up the map and timeline.
3. If the hash decodes to a valid scenario, create that sim, seed it (in its region), and show day 0 paused.
4. Otherwise run the demo:
   1. `params = {...DEFAULT_PARAMS, ...PRESETS[DEMO.preset].params}`;
   2. `sim = createSim(world, params, DEMO.seed)`, `seedOutbreak(DEMO.patientZero, DEMO.seedCount)` (the default region, São Paulo) and `runTo(DEMO.startDay)`;
   3. draw arcs from `flightsSince(startDay − 3)`;
   4. show the banner (unless `zed.demoDismissed`) and add `body.is-demo`;
   5. autoplay at speed 2 unless reduced motion is set.
5. The setup form starts populated with the Shambler preset and patient zero Brazil; the demo scenario is never left in the form. Once a run of the visitor's own starts, the form follows the run on screen (§5.6).

---

## 7. Tests and measurement

Tests run with `node --test`. Each test title starts with its id. A test that touches held-out rows asserts structure and agreement only and never prints a held-out value. A test that hand-sets `sim.state` for a split country sets its region nodes instead, or uses a one-pool country.

### 7.1 Unit tests

**`test/zdata.test.mjs`** (ZDATA; the world built once with `buildZData`):
- shape: `version` 5, `topo`, `builtAt`, JSON-serialisable, no `air` block (the engine builds the network).
1. The geometry order is kept: the 177 geometries are countries 0–176 and `countries[i].key` equals the key of geometry *i*; the point countries follow (204 rows).
2. 175 mapped countries are inhabited (Antarctica and Fr. S. Antarctic Lands are not), and every point country is inhabited (202).
3. Neighbours and links are symmetric and valid and contain no uninhabited country; GBR–FRA and DNK–SWE are linked.
4. Centroids are in range, and France's centroid is in Europe (lon between −5 and 10).
5. Airport keys and `country` indices are valid, airports are sorted by paxM, and every inhabited country with `airPaxM > 0` has an airport.
6. The air network built by `createWorld`: 15,000–30,000 edges, the largest out-degree ≥ 150; every edge joins two flying countries, `perDay` is sorted descending and ≥ `AIR_MIN_PER_DAY`, airports and integer `km` are valid, and each source's `perDay` sums to `D_i`. Every flying country (including Cuba, Sri Lanka, Jamaica, Madagascar, New Zealand, Iceland, the Falklands and the flying point countries) has inbound flights; Ukraine and Palestine neither send nor receive; no edge is labelled with a `domestic` airport; `top5Air` holds the five largest partners.
   - 6a. `intlShare` is set exactly for the `INTL_SHARE` countries and the area formula applies elsewhere; Japan's `D_i` is 100k–160k a day, Canada's 70k–110k and the United States' 300k–380k.
   - 6b. Every inhabited country is reachable from Brazil over air, land and link edges.
   - 6c. An explicit `zdata.air` edge list (the old format) is honoured as given.
   - 6d. `data/borders.json` names GeoNames and CC BY 4.0, lists every land border pair exactly once with integer populations, each a land border (the empty ones, such as Finland–Norway and China–Kyrgyzstan, with 0 on both sides); ZDATA carries the same pairs; the South Korean side of the DMZ is the more populous; 12–21 closed borders, each a land border with a reason and `0 < mult ≤ 0.1`, including KOR–PRK (≤ 0.05), CHN–IND, IND–PAK, ARM–TUR, ARM–AZE, DZA–MAR, ISR–LBN, ISR–SYR and BTN–CHN.
   - 6d2. `node tools/borders.mjs` rebuilds `data/borders.json` byte for byte from the repository's files.
   - 6d3. Empty borders get the floor on both sides (Finland–Norway, China–Kyrgyzstan, Qatar–Saudi Arabia, Botswana–Namibia), so a populated border couples more strongly than an empty one; on every land edge `B_ij ≤ pop0_i` and `share_ij ≤ 1`.
   - 6e. Every inhabited country has 12 monthly means between −45 and 42 °C; Russia's and Canada's annual means are above 0 °C; seasons flip across the equator (Russia's January colder than its July, Australia's warmer).
7. Overseas-territory borders: France–Brazil and France–Suriname are detected (> 6000 km) and are not neighbours; France keeps its European borders; every off-main pair is dropped exactly when it is over 1500 km and not allow-listed; USA–Canada, Kaliningrad, Northern Ireland, East Thrace, Cabinda, Papua, West Timor and Malaysia–Thailand stay.
8. Every country has a boolean `the`, true for exactly the `THE_ISO3` list.
- P2 (three tests): when `data/borders.json` carries the class fields, ZDATA `borders` carry `cls`, `lenKm` and `terrain` on every pair and `vol` on exactly CAN–USA and MEX–USA; without them the build still passes, the fields are absent and the engine falls back; the closed-class check throws on a mismatched fixture.
- P3-9a (two tests): ZDATA v4 on a fixture (`test/p3-fixture.mjs`: three point rows and four sea routes in memory): point countries merged after the geometries in key order, symmetric neighbours and links, centroid = capital, the `sea` rows (keys in index order, `vol` and ports swapped when the index order differs from the iso3 order), unchanged polygon couplings; bad point rows and bad sea routes are refused.
- P3-9b. The shipped data: 27 point countries; 41 sea routes (25 ferry, 16 boat, 12 one-way); 319 border pairs (53 open pairs; 106 open, 34 restricted and 42 closed directed edges).
- P4-10 (three tests): ZDATA v5 writes `regions` in engine order with resolved airport, sea, neighbour and link references and `zdataHash` changes with the block; unknown references are dropped with a warning and a split country left with one region is dropped whole; on the shipped `data/regions.json` every reference resolves and every v4 field equals `tools/baseline-v5/zdata.json`'s.

**`test/sim.test.mjs`** (the engine; the world built once with `buildZData`):
1. **API shape** (three tests): every static member of §3.1 exists; `PARAM_META` has 14 entries in order and every preset value is in `steps`; `encode` then `decode` round-trips every preset and 20 random step combinations; `strainOf` recognises each preset. Also: formatting helpers; PRNG (the stateful streams equal mulberry32 seeded with `hash32(seed, i)`); `createWorld` validates and precomputes.
2. **Determinism.** For Shambler and Sprinter from `076`, seed 7, run 365 days twice: a hash of `history.*`, `hist.*` and `events` is identical; seed 8 differs.
3. **Conservation and non-negativity.** For each preset, after every day for 730 days: `massError() < 1e-9`, all compartments ≥ 0, discrete pools hold integers, no country has `0 < M < 1`.
4. **No atto-zombies.** Shambler from `076`, seeds 1–10: on day 3 at most 3 countries have M > 0.
5. **Personalities.** The §7 set (§2.12): Shambler contained ≥ 10%, fell ≤ 10%, median `humansLeftFrac` of non-contained runs ≥ 0.65; Sprinter fell ≥ 60% with median fall day ≤ 220; Lurker median `countriesReachedRule` ≥ 120 and contained ≤ 25%; Revenant fell ≥ 40% and median non-contained `humansLeftFrac` ≤ 0.5.
6. **Islands.** Shambler from `076`, seeds 1–10 (a country never reached counts as +∞): by day 180 New Zealand (`554`) is reached in ≤ 2 runs and Paraguay (`600`) in ≥ 6; Japan's (`392`) median `firstDay` is greater than Paraguay's; in every run that reaches New Zealand, Paraguay was reached first.
7. **Origin matters.** Shambler with `maxDays` 200, seeds 1–20: patient zero Iceland (`352`) is contained in ≥ 50% of runs, Nigeria (`566`) in ≤ 10%.
8. **Levers matter** (Shambler): from `076`, seeds 1–6, mean humans left with `military: 2` exceeds `military: 0.5` by ≥ 0.15; on the §7 set (30 runs) the contained count with `surveillance: 4` is ≥ the count with `surveillance: 0.25` (judged on the §7 set since the user's decision, made after a failure was seen: Appendix A2); from `076`, seeds 1–6, mean humans left with `travelPolicy: 3` is ≥ `travelPolicy: 0`.
9. **Sub-step accuracy.** Each preset seeded with 1000 in `566` and `050` with `{travel: false, responses: false}`: the automatic sub-step run against `substeps: 64` agrees on peak-Z day within `max(3, 10%)` and on peak Z within 10%; also at the infectivity extreme (Shambler `beta0` 1.5 from `566`, Shambler `beta0` 1.5 with `toughness` 2 from `050`, Lurker `beta0` 1.5 from `566`).
10. **Interventions.** `clone()` then step both copies 100 days: identical histories; `setParams({travelPolicy: 3})` on one copy emits an `intervention` event and leaves the other unchanged; `setOverride(key, {air: 'closed'})` sets `AIR_CLOSED|AIR_FORCED` the next day; `setParams({beta0: 1})` throws.
    - 10b. A clone mid-run with hiding and fear active (Sprinter from Brazil, seed 1, cloned on day 40, both stepped to day 140 or the outcome): events (type, key, day, text), every `behaviour` array, `state.R`, `landFlowE`, `_hideEp`, `_fearSent` and `_learnSent` are identical; writing into the clone's `behaviour.A`, `_hideEp` and `_fearSent` leaves the original unchanged.
11. **explain.** Every field is finite; Sprinter from `566` (responses off) has `Rt > 1` on day 5.
12. **Performance** (§7.2). For each preset from `076`, seed 1: `createSim` plus 730 steps with full history takes under 1000 ms, and `runHeadless` under 300 ms, each the best of three wall-clock runs.
13. **Demo.** `DEMO` meets §3.1's criteria and preferences (air arrivals on ≥ 2 continents outside South America on the first frame, no arrival across the French Guiana border, the run falls between days 100 and 130).
- **Names and outcome text** (13b): `nameOf` gives "the United States", "The United States" with `cap`, "United States" with `article: false`, and `""` for an unknown key or index; every preset from patient zeros USA, the Netherlands, the Philippines, the UK, DR Congo, Brazil, the Bahamas and the Maldives (seeds 1–2, with overrides on the USA and the Netherlands) produces no event text with an article-taking name without "the" ("in United States", "from Netherlands", "^United States"), a lower-case "the" at the start, or a doubled article; the outcome event's text equals the app's end-card title for fell, contained and the long night; closure dispatches come only for countries with something to close. The sim API test checks history, `dayView`, `countryHistory`, flights and the outcome summary.
- **Review regressions** (14): ENG-1 lowering travel policy (Fortress, then Lax at alert + 1) grounds no flights afterwards, keeps closures in effect, differs from staying on Fortress and tracks Lax-from-start; Fortress → Measured keeps the original date of each closure whose trigger still holds. ENG-3/4 `cleared`/`fizzled` only after `CLEAR_DAYS` empty days (or a contained end); martial law is ordered on the government's count (`Z/P` with `ownFigures` off) and after a clearing needs it over `LOCK_Z` again; `lockDay` is the first declaration. ENG-5 a country that falls while collapsed keeps `AIR_CLOSED` and has no isolation, capture or military term in `explain`. ENG-6 `detected.lagDays` counts from the latest (re)arrival, and the text says "after the infection returned" after a fizzle. ENG-8 `encode` clamps like `createSim` and throws for an uninhabited patient zero. ENG-9 after the outcome, `setParams`, `setOverride` and `seedOutbreak` change nothing, and `holdout` is never patient zero.
- **Realism package 1** (15): R1 climate: every country's `tMonthly` reaches the world unchanged, each month's mean sits on its middle day, no day-to-day step exceeds the steepest month-to-month slope (31 December → 1 January included), `T` stays within the monthly range. R2 land borders: `pop0_i·share_ij = pop0_j·share_ji` on every land edge with symmetric `mult`; `borderScale` between 1 and 100; the DMZ and China–India multiply by ≤ 0.05 and USA–Canada by 1; Canadians cross to the United States more often per person than Americans to Canada; Shambler from South Korea reaches North Korea overland in ≤ 2 of 16 runs (3 allowed since package 9: D10a, U1, A32), and in ≥ 10 without the closed list; with flights off, Shambler from India reaches China overland from India in ≤ 2 (3 allowed) of 16 runs while China is still reached overland (through Myanmar) in ≥ 12. R3 in-flight turning: `flightTurn` gives 4.25 h and the closed-form p1, p2 for 1000 km; a Sprinter passenger stays bitten with < 0.1% (E2) and < 1% (E1); a Lurker rarely turns; longer flights turn more; the per-edge cache matches `flightTurn`; Sprinter air records on 500–1500 km trips carry < 1% still-bitten passengers. R4 zombie flights (one heavy Brazil → Portugal route): mass conserved, compartments non-negative and integral every day; on every record `count ≥ zombies ≥ contained ≥ 0`, and a fully contained flight never seeds; on the first arrival day Portugal's X, Z and E match the record; the `zombieFlight` event carries the counts and the right text, raises the global alert, and the country detects that day unless all were contained; both outcomes occur. R5 in normal runs every record carries numeric `zombies`, `contained` and `km` (0 for land and link); notices have priority 30, 50 or 70 and valid counts; the global alert comes no later than the first notice plus `GLOBAL_ALERT_DELAY`; there are notices, contained notices and detections by flight.
- **P2 (package 2):** P2-1 API: the package-2 constants (`FALL_FRAC` 0.10, `LEARN_START` 0.97), `cordons` after `travelPolicy`, Z2 written and round-tripping every preset and 20 random step combinations, the §3.6 Z1 example decoding with `cordons: 0`, a 14-digit Z1 and a 13-digit Z2 returning null. P2-2 hiding (three tests): over 730 days per preset with runOn, R ≥ 0, `R ≤ hideCap·(1 + 1e-12)`, `massError() < 1e-9`, integrality, no 0 < M < 1; travel never changes R (two fresh sims identical but for `travel`, Brazil hand-set with E1 = 1e6 and Z = 1e5, Paraguay with R = 0.01·pop0: after one step `state.R` is identical everywhere, Paraguay's hiders out by exactly `R·(1 − e^(−HIDE_OUT))`); FALLEN fires exactly on the first day S+E1+E2 < 0.10·pop0; `explain().hiding` is finite; `dayView(d).R` and `countryHistory(k).R` match `state.R` on the live day. P2-3 encounters (the density floor isolated from hiding): Shambler params with `{travel: false, substeps: 1}`, seed 1, a fresh unseeded sim, Brazil hand-set (E1 = E2 = C = R = 0, `mode` 0, X the rest): with S = 0.0998·pop0 and Z = 2e-4·pop0, `explain().hiding.density === 3` (1e-12) and after one step `S_before − S_after = S·(1 − exp(−β·(Z/(0.3·pop0))·min(1, S/pop0)^q))` within 1e-9 relative (β = `explain().beta.total` after the step); with S = 0.5·pop0, `density === 1` and the same with P. P2-4 fear (two tests): `F ∈ [0, 1)`; `fatigue` never increases; fear acts with `responses: false`; `beta.behaviour === 1 − max(π, φF)` and `beta.panic === 1`; `fear.travel === 1 − 0.4·F`; at the destination, Lurker from the US with responses off, seed 1, stepped until the US and Mexico are continuous and `F_MEX > 0.01` (by day 365), cloned with the clone's `behaviour.A[MEX] = 0`, one more day: the US → MEX `landFlowE` increment of the original equals `(1 − FEAR_LAND·F_MEX)` times the clone's within 1e-9 relative. P2-5 learning: `learn ∈ [LEARN_START, LEARN_MAX]`, never decreases, equals the formula on the previous step's K (1e-12), no sharing. P2-6 cordons: `setParams({cordons: 2})` emits the intervention text and leaves a clone unchanged; a DETECTED (announced) country gets `0.6·(0.4 + 0.6g)`; Hot zones only after martial law is ordered; κ falls by the factor; Brazil seeds 1–6: Nationwide raises Shambler's mean humans left by ≥ 0.02 and Lurker's by no more than 0.01. P2-7a border volumes on a fixture (one pair of each class, one data pair on each side of the US): symmetric `landShareE` and `landShareZ`, `Σ base·LZ·zLenNorm = Σ base` (1e-9), class multipliers, `proxyK` by its formula, every fallback of §2.2.3. P2-7b on the shipped data: the US ratio 3.94 ± 0.01; `proxyK` 5.378e-3 ± 1%; `zLenNorm` 0.691 ± 0.01; 98 open, 34 restricted and 42 closed directed edges between polygon countries; the DMZ keeps 0.01; every land edge has a length and a terrain in 0.2–1, and the Darién Gap 0.2; Lurker from the US, responses off, seed 1, 120 days: Mexico's share of the US's bitten land movers is 0.70–0.85; KOR → PRK overland ≤ 2 of 16, India → China (flights off) ≤ 2 of 16. P2-8 `runOn`: no outcome event before `maxDays`; `endedAt` matches the first day the outcome check matched (same seed without runOn: same type and day); the outcome is set on `maxDays` with `endedAt`. P2-9 events: priorities, data and texts of `hideout`, `reemerged`, `hiding`, `fear`, `learned` and `fallen.data.hidden` as §2.9; texts pass the article checks; `hiding` at most once; `hideout` only right after `fallen` for the same country and day; `reemerged` only for pop0 ≥ 5e6, at most once per episode; `learned` never for a FALLEN or COLLAPSED country; `fear` again only after a `cleared` event.
- **P3 (package 3):** P3-1 API: the package-3 constants and values, `FLAG.DENYING` 16, `VIA[5]` "sea", the hooks normalised, `PARAM_META` 14 entries, codes for a Singapore and a Monaco patient zero, the §3.6 Z1 example, `zdataHash` (ignores `builtAt`, changes with any other field). P3-2 world on a fixture and P3-2b on the shipped data: n 204, inhabited 202, `ruleCount` 175, point countries at 177–203 in key order with centroid = capital; all 634 land and link edges between polygon countries identical to the v4 world and `borderScale`, `proxyK`, `zLenNorm` equal; on every point land pair the point side's B is its population; 22,000–26,000 air edges, every flying point country with inbound edges, SIN, HKG and BAH their own; 82 sea edges: for every ferry and two-way boat route `pop0_i·seaShareE` equals the direction's volume ÷ `proxyK` (1e-9), for each of the 12 one-way routes the other direction has `seaVol` 0 and `seaShareE` 0, on every edge `pop0_i·seaExShareE = max(seaVol, SEA_BOAT_VOL)·SEA_EXODUS/proxyK` (1e-9), no edge touches New Zealand or Iceland. P3-3 announcements (five tests): with the hook off `announceDay === detectDay`, no `coverup`, no DENYING; the DENYING invariant after every step of a Lurker run from Brazil to day 200 (for a country that never clears the bit is set exactly on days `detectDay … announceDay − 1`) and the `announced`/`denying` history rows; no global alert before the first announcement and a Measured neighbour's `_borderAt` stays −1 while its land neighbour is denying (its planned day pushed late on a clone) and is set within its lag after; martial law, collapse and a fall each announce that day with `data.forced` and no DENYING bit in that day's row; cordons stay 0 while denying; `explain().announce.leak` equals the formula; every imported `detected` event belongs to a country that was HIDDEN with `_impA > 0` that day, with `lagDays` 0 on the arrival day, and none with `imports: false`; cleared while denying gives the never-admitted text, leaves `announceDay` −1 and clears the bit that day; a reinfected never-announced country gets a new planned day and the bit; zombies walking off a plane into a restarted denial (a hand-set clone) restart the announcement in the arrivals step and then announce with `data.leak` and `data.flight`, with no `zombieFlight` notice and no DENYING bit at the end of the day. P3-4 events: `coverup` only when `data.delay ≥ COVERUP_DAYS`; the priorities of §2.9; `exodus` only right after a `collapse` of a country with sea routes; ferry and boat arrival texts; article checks. P3-5 sea: with `sea: false`, `seaFlowE` stays 0 and there are no sea records; only E1 and E2 sail (a hand-set zombie-only source sends no Z); the exodus share is exactly `seaExShareE` (a clone with the source's government down, both ends continuous, 1e-9), including on a one-way route's undocumented direction, which carries nothing while the government stands; an edge with share 0 draws nothing (fixture A with a `vol: [0, 0]` boat route and fixture B without it give identical 60-day Shambler runs); the sealed-border and fear factors equal the land ones; records carry `route`; arrivals set `via` 5. P3-6 world-falls rule (hand-set statuses): 87 mapped plus 10 small countries fallen is not fell, 88 mapped is; `history.fallenRule`, the summary's rule counts and `runHeadless`'s are right; `fastestFall` is never a country under 1M people. P3-7/P3-8 `explain().announce` is finite with the uninhabited defaults; a Lurker run from Brazil cloned on day 60 (several countries denying) and both stepped to day 160 have identical events, `announceDay`, `_annAt`, `_orng`, `seaFlowE` and history; writing to the clone's `_annAt` and `_orng` leaves the original unchanged. P3-9b the shipped data: counts and the mapped-country rules (§7 tests 5–8 and 13, the Lurker band and §3.1's frame counting mapped countries). P3-10 `seedOutbreak` mid-run: a Cleared country that announced stays announced; a country with S < 1 is left alone.

**`test/sim-regions.test.mjs`** (regions; the fixture `test/p4-fixture.mjs` has three regions for Brazil and two for India):
- P4-0. Identity: (a) `tools/baseline-v5/zdata.json` (no regions) and (b) the current ZDATA with `{regions: false}` (and `ownFigures: false` since package 9), each against `tools/baseline-v5/sim.js` on its own ZDATA: 4 presets × Brazil, India, Nigeria × seeds 1–2, to the end: `history.*` (the v5 keys), `hist.Z`, every event (day, type, key, text), every flight record and `outcome.type`/`day` equal. Air draws are covered because `_arng` keeps its seeding.
- P4-1. API: `VERSION` "5" ("4" before package 9); the `REG_*` constants and values; `VIA[6..8]`; the hooks normalised; `PARAM_META` and the presets unchanged; the Z1 example decodes; Z2 round-trips; Z3 round-trips for a non-default region; `decode` returns null for a Z3 on a one-pool country, an index out of range, or a wrong check (each of the two characters altered).
- P4-2 (two tests). World on the fixture and on the shipped regions: 37 split countries; `nR` as in `data/regions.json`; `N = n + nR`; Σ rPop0 = pop0 per split country within 0.5; `rAirAcc` population-weighted mean 1 (1e-12); `lrF` summing to 1 per edge; every region with a way in; the debit bound; `world.region`, `regionNames` and every v5 world field equal to the baseline-v5 world's.
- P4-3 (two tests). Invariants after every step (§2.11), 4 presets × Brazil, India, China, Russia × seeds 1–2, run on to day 730; and a mixed-mode case on a hand-set clone (one continuous region among discrete ones, discrete foreign destinations by air and land, 30 days): the invariants hold, national integer draws never exceed `Σ floor(avail)`, and the remainder pass places every traveller.
- P4-4 (two tests). Walkers leaving r on day t arrive in s on day t + riD and survive by the rot law (expected value within 3 sd over 200 draws); a Sprinter's road rate equals `fG·riG·g`; airport closure, cordons, fear and martial law multiply domestic rates as §2.8.1 says; `intl: false` moves nothing across a border and still moves between regions; `travel: false` moves nothing.
- P4-5. Exactness: a clone with every region of Brazil and India at one prevalence, continuous: one day of international movement gives national flows equal to the `regions: false` run's within 1e-9 (air, land, sea). P4-5b the same on the shipped regions, into every one-pool country.
- P4-6. Determinism and clone: same seed, same run; a Revenant run from Russia cloned on day 120 (walkers in transit), both stepped to day 300: identical histories, region histories, stamps and events; writing to the clone's `_trZ`, `_rrng`, `_drng`, `_grng` and `_arng` leaves the original unchanged, and the original's `_arng` still equals a fresh copy stepped alike.
- P4-7. Seeding: the default region (the busiest airport's), by index and by name; an unknown region of a split country throws; on a one-pool country `region` 0 and undefined are accepted and any other value throws; the outbreak text and `data.region`. P4-7b: the default seeding region is the region of the busiest airport for every split country; explicit regions are unchanged.
- P4-8 (four tests). `regionReached` never for a country's first region; `regionFallen` exactly on `rFallDay`; `lastRegion` once per country and only under its rule; pooled continuous arrivals have `from` −1 and the "on an international flight" and "from abroad" texts; the article checks with the patient zeros the United States, the Philippines and the Democratic Republic of the Congo; `regionNameOf` adds "the" where the ZDATA row flags it.
- P4-9. History rows, views, `lastStand`, `runHeadless`'s counts, flight records and arrival data. P4-9b real data: `createWorld` under 40 ms; the demo still meets the first-frame floor; §7 tests 5–8 and 13 on the current engine.
- P4-11. Explain: with `regions: false` (and `ownFigures: false` since package 9, U4) every one-pool field of `explain(key)` equals the baseline-v5 engine's, `regions` null and `walking` 0 (Brazil, India, Nigeria on days 30 and 60); on a hand-set clone of Brazil (zombies in one nearly emptied region, the others untouched) `explain("076").Rt` equals the zombie-weighted regional Rt within 1e-12 and is below 1 while the national-sum formula gives above 1; `regions[].Rt` present; with no zombie in any region, region 0's Rt.
- P4-12. `createWorld` refuses a debit share ≥ 0.5 (a fixture whose border attachment gives a region a high enough b) and bad region data; on the real data both `world.rDebitMax` maxima are < 0.5.
- P4-13 (two tests). Route blocks: shares sum to 1, row and column sums, reverse edges transpose, record airports lie in their groups, the minor-route means; every air arrival into a split country names an airport of the region it landed in. P4-13c: on the fixture with India's regions stripped of airports, every region is a group with population shares, uniform prevalence gives the one-pool flows (1e-9), and a 90-day outbreak from India keeps the invariants.

**`test/identity.test.mjs`:** P5-1 (§7.3).

**`test/official.test.mjs`** (the observer, §2.13; ≤ 20 s alone): P6-0 `src/sim.js` and the ZDATA hash equal `tools/baseline-v8/`'s (re-pointed by package 9; it pinned the engine for package 6 and stays as a regression check; a package meant to change `src/sim.js` re-points or retires it with its own approval); P6-1 the API (§3.8), `CONSTANTS` frozen at §2.13's values, its `hash32`, status and flag codes equal to `ZSim`'s; P6-2 purity: simulation and world deep-identical around `sample()` on 20 random days per preset, and runs with and without an observer equal at days 50, 200 and the end; P6-2b the read list through a Proxy (no other member, no function, no write), with records equal to an unproxied observer's; P6-3 I1 (cleared while denying, an undetected fall, `responses: false`); P6-4 I2, I3, I7 and I9 for every preset × Brazil, India, Nigeria × seeds 1–2 to day 730 (the dead set the cases in over 1,000 reports); P6-5 I5; P6-6 I4 and `down` on a fixture (collapse, rebuild, COLLAPSED → CLEARED, collapse and fall on one day, rebuild and fall on one day, the final report, first reports while down and on a CLEARED day, a re-sample announcement, unannounced falls); P6-7 every report's shares, ramps, jitters (3k, 3k+1, 3k+2), caps and increments to 1e-12, and the published cases `max(1, counted, dead)` (the dead setting them at least 5 times); P6-8 I6; P6-9 `view`, `reports` and the world series against the log; P6-10 I8; P6-11 the gap path with and without history; P6-12 self-time per 730-day run (best of 3; on its own after the suite, A30) < 15 ms per preset, arrays ≤ 1.5 MB; P6-13 `reveal()` (true dead = `outcome.summary.dead` within 1e-9 when *E* is the outcome day; a country with reported dead and no victims of its own publishes its dead as cases, humans left less them, ratio 0, not null). `tools/identity.mjs`'s `checkObserver` checks the invariants against the test's own truth record.

**`test/identity-official.test.mjs`:** P6-1I (§7.3).

**`test/knowledge.test.mjs`** (package 9, §2.13; ≤ 25 s alone): P9-0 (option off) and P9-1 (responses off) give `tools/baseline-v7/sim.js`'s results with no `_kn*` member, in a child under the V8 flag (A24); P9-1b no `_kn*` member and an idle `_knowStep` with either off; P9-2 the count equals `ZOfficial` with `detectDay` for `announceDay`, bitwise, and the fog view where a country announced on detection; P9-3 `REPORT` equals `ZOfficial.CONSTANTS`; P9-4 clones, `runHeadless`, events at V8's defaults, ≤ 40 KB; P9-5 the mechanisms: martial law on the count, not the truth, also while denying; collapse on the truth; no order on a stale report; clearing waits for a zero report from inside the streak; a resumption report zeroes the count; P9-6 `_knowStep` changes nothing but `_kn*`.

**`test/tail.test.mjs`:** P5-2, the survivor tail: Sprinter from Brazil, seeds 1–72, day 730 (§2.12): the median of Brazil's humans left in 1–5%, every seed at least 1%, every seed where Brazil fell at most 10%. It builds the world with `buildZData`, runs the 72 runs (`runOn`, `maxDays` 730, history off), asserts all three parts and logs the median, the minimum, the maximum where Brazil fell, the count above 5%, the four mode counts and the 72 values (two decimals). Limit: ≤ 40 s run alone (`node --test test/tail.test.mjs`); it runs beside `test/sim.test.mjs` in the parallel phase. (P2-2 no longer checks the tail.)

**`test/data.test.mjs`** (the data): D-1a the 27 point rows (keys, iso3, names, `point: true`) after the 177 geometry rows in key order; D-1b every numeric field finite and in range, capitals from GeoNames, a `src` on every value; D-1c `landBorders` and `extraLinks` valid with symmetric links; D-1d `node tools/check-data.mjs` passes with 204 rows; D-1e the geometry rows unchanged from v4 except the three parents' `airPaxM` and links; D-2 airports: SIN, HKG and BAH re-keyed, 21 new unique IATA codes, the parents lose exactly the re-keyed traffic (±0.05); D-3a `data/sea.json` schema, 41 routes (25 ferry, 16 boat), `a < b`, sorted, no duplicates, a source with a URL on each; D-3b `vol` on documented directions only, ferries both ways, 12 one-way boat routes, a `volSource` behind every number; D-3c ports finite, at 0.01°, within 300 km of their country but the five allowed offshore ports; D-3d `alsoLand` exactly on land neighbours, no route duplicating a link, none touching New Zealand or Iceland; D-5 climate: 204 rows, CHN, MYS and SAU within 0.2 °C of v4, no point country on the polygon fallback, `validate.mjs` passes.

**`test/borders.test.mjs`** (border data): B1 every pair carries `a, b, popA, popB, cls, bloc, lenKm, elev80, terrain` (and `vol`, `volSrc`) in that order; B2 exactly 53 open pairs (43 Schengen, the 8 listed, the 2 open by agreement); B3 exactly 17 restricted pairs, each with its reason; B4 the closed pairs equal the closed list (21), package 1's 17 unchanged plus FIN–RUS, RUS–UKR, BLR–UKR and KHM–THA at 0.05; B5 `vol` and `volSrc` on exactly CAN–USA and MEX–USA, from the BTS 2024 totals; B6 the BTS reference: its fields, the 2024 ratio 3.9–4.0, and the raw query responses adding up to it; B7 length, elevation and terrain checkpoints (CHN–IND 0.2, COL–PAN 0.2, ARG–CHL 0.28 and CHE–ITA 0.69 ±0.01, lengths within 1% of CAN–USA 7,661 km, MEX–USA 2,429, KAZ–RUS 4,720, NOR–RUS 114, DEU–FRA 316, CHN–IND 1,748, ARG–CHL 4,279, CHE–ITA 386, COL–PAN 222, KOR–PRK 241); D-4 the small countries' 8 land pairs (Factbook lengths, capital-cell elevation, terrain 1.0); B8 blocs and curated lists sorted, iso3, the normal blocs as specified; B9 the header names every source and licence and the file stays small; B10 `buildBorders()` then `formatBorders()` equals `data/borders.json` byte for byte, and `--check` also covers the BTS reference.

**`test/regions.test.mjs`** (region data, §4.4): R-1 schema (fields in order, the method constants, the sources and credit, 37 countries of 2–24 regions, at most 300); R-2 people summing exactly, every unit in exactly one region and none of another engine country, names, the origin units; R-2b every Natural Earth unit of a split country in one region or excluded; R-3 connectivity, rule C1 (Alaska, Hawaii, Kaliningrad, Cabinda), pins and the isolated-region rule; R-3b every region's units connected by land, a strait, a C1 sea link or a too-small unit's attachment; R-4 border attachments summing to 1, links, ports and airports resolving, the worst-case debit shares below 0.5 on the world built from the data; R-5 the climate shift (12 months at 0.1 °C, the population-weighted mean equal to the country's) and `unassigned` under 0.5%; R-6 `node tools/regions/build.mjs --check` byte-exact, the shift within 1.5 °C.

**`test/realism.test.mjs`** (the harness): the reference files load, carry provenance and cover enough countries; the BTS reference names its source and licence and gives a 2024 ratio of 3.9–4.0; Spearman's ρ handles ties and perfect orders; `waveStats` finds a wave in two humps and none in one hump with a shoulder, `T` truncates, and `width` counts the days at or above half the peak; a 2-seed run on `tools/baseline-v2/` returns every package-1 metric and row, and on `tools/baseline-v3/` every package-2 row through the run-on shim (`tail.brazil` below 0.1% and `borders.usLand` 1.28 ± 0.02 there); the CLI accepts `--baseline-v3` and `--only` with the package-2 metrics. Then:
- D-6a held-out rows are not in `METRICS` and are in `HELD_OUT_METRICS`; a 2-seed default run's JSON has no `heldout.*` row and `options.heldout: false`; the CLI takes `--heldout`, `--ladder` and `--baseline-v4`.
- D-6b / H-1 the guard: `tools/calibrate.mjs --quick`, `tools/pick-demo.mjs 3` and `tools/realism.mjs --seeds 1` (the default list, which contains `regions`) exit 0 under `node --import ./tools/heldout-guard.mjs`, and no held-out row is written; `tools/realism.mjs --only heldout --seeds 1` under it exits non-zero with "heldout-guard" in its stderr.
- D-6f the guard resolves paths and blocks the stored held-out rows: a `..` path, a symbolic link, a copy of a held-out row, the harness outputs and the built page.
- D-6c / H-5 both references carry `heldOut: true` and a non-empty `exposures` list whose entries have `stage`, `date`, `configs`, `files` and `note`; every file in `tools/` that holds `heldout.*` rows is named in some entry's `files`; the package-4 entries and the origin-rule entry exist.
- D-6d when `tools/heldout-ladder.json` exists, its `frozen.files` hashes equal the current files' (`dataHashes()`, which excludes the references' `exposures` arrays): a data file changed after the held-out measurement fails, with a message to re-measure and log.
- D-6e a `--heldout` run labels its held-out rows: `heldOut: true`, no target, no status, outside the pass count.
- D-7a the SARS reference: 29 rows, China on 2002-11-16, totals summing to 8,096, `url` and `urlLegacy`; D-7b the mpox reference: 100 first dates in the window, no endemic country, no China, the CC BY-NC-SA 3.0 IGO licence, `censoredAtStart` `["CAN"]`, `knownDiscrepancies` BRA, MEX, USA and ZAF; D-7c `tools/heldout-refs.mjs --check` (skipped with a note without `data/raw/owid-mpox.csv`); D-7d COVID and H1N1 `dates` unchanged since v4 (the sha256 of the canonical JSON) and `datesFull` folding back onto them.
- D-8a `bootstrapRho` is deterministic and equals the bootstrap written out by hand; D-8b `bootstrapDelta` gives [0, 0] on identical inputs and equals the two-stage bootstrap written out by hand (3 seeds × 6 countries); D-8c on the v4 baseline the map-set ρ is the package-1 computation (2 seeds); D-8d the current engine's map sets are exactly v4's (COVID 170, H1N1 128, SARS 25, mpox 85 countries, in the same order), no point-country iso3 is in a map set, Malaysia's and China's real dates are the earliest folded dates, computed by `arrivalSet` without simulating, and a 2-seed COVID `scoreArrival` uses the same keys; D-8e / H-4 `--ladder` (2 seeds): three stages, and stages "v5" and "regions off" agree on every arrival row (agreement asserted, nothing printed); D-8f `--baseline-v4 --only heldout` returns the six rows, with the Hong Kong variant n/a.
- H-2 the instrument statistics against hand computations: the median of 5, censoring, Δ and its "both uncensored" rule, Theil–Sen with an even pair count, the step, the pooled OLS and split indicator, the holdout with and without half-loss, and the F1 + 120 share. H-3 `--baseline-v5`: the pooled rows compute (OLS 8.0 and 9.4); the paired, holdout, world and data rows are n/a. H-6 `tools/regions-v5.json` holds every default row id of its time (the `regions.*` ids included), no `"heldOut": true`, its `engine.simSha256` is the baseline-v5 engine's, it opens under the guard, and its targeted timing pair is the one it records (`metrics.regions.timingTarget`). H-7 the origin rule: `ORIGIN_UNITS` equals §7.5's table; with regions on the COVID instrument seeds the region whose units hold `CHN-1807`, with regions off the country; `TIMING_TARGET` is `"slope"` or `"step"` and selects which rows carry a target. H-8 `tools/baseline-v6/` is the engine and ZDATA that `tools/realism-v6.json` and the ladder measured.
- H-9 the near-limit rule (§7.4): (1) on hand-made rows, every kind's boundary cases, including a margin equal to the threshold (which WARNs), strict and inclusive bounds, ranges, fractional count bounds, orderings, exempt rows, non-finite values and bounds, and FAIL, n/a and perf-WARN rows (all `near: null`); (2) on a 2-seed default run, every row's `status` and `passCount()`'s existing fields are identical with the near pass on and off, every row with `near.warn` is a PASS row, and every row with a target declares checks; (3) recomputing the flags from the JSON alone (`checks`) gives the same `near`; (4) every check's kind equals the kind of its quantity type, every `count` value is an integer, `NEAR_EXEMPT` equals the six ids pinned in the test, every check of an exempt row has kind `exempt`, and no check of another row does. H-9 or H-10 also checks `tail.brazil`'s 72-seed shape.
- H-11 `official`: a 2-seed `--only official` run gives its seven rows (no status, outside the pass count) with `official.invariants` 0, and counts a planted over-report and a dropped report; n/a on `--baseline-v3`; the default list ends with `official` and holds no held-out row.
- H-10 `tools/baseline-v7/` is the engine and ZDATA that `tools/realism-v7.json` measured; it skips while those files are missing.
- H-12 (package 9) `--baseline-v8` is `tools/baseline-v8/`, which `tools/realism-v8.json` measured; a 2-seed `--only knowledge` run gives its rows.

**`test/build.test.mjs`** (the build, run on a temp directory through the exported `build({root, outFile})`): the real build (fragment, preview and contract); every placeholder replaced; no stray `</script` inside inlined content; the pinned CDN scripts present before the inlined scripts; `<title>Zed Atlas</title>` leads the fragment; no document-level tags; size under 2 MB; order: styles, skeleton, CDN scripts, ZDATA, REALISM, SIM, OFFICIAL, APP; the DOM skeleton intact (§5.3); `preview.html` wraps the fragment in the host skeleton; escaping (hostile script and data contents round-trip exactly); failures (a missing or duplicated placeholder, document-level tags in the template, output over the size limit, `<!--@REALISM-->` before `<!--@ZDATA-->`, `<!--@OFFICIAL-->` outside SIM…APP, scores over 16 KB) fail the build; realism fresh when both hashes match, stale when either differs. Then:
- U-1 (several tests): the guide DOM ids exist exactly once (`btn-guide`, `guide`, `guide-title`, `guide-close`, `guide-toc`, `guide-body`, `help-guide`, `standfirst-n`, plus `cp-hidden`, `cp-hidden-row`, `cp-behaviour`, `panel-regions`, `setup-region`, `setup-region-row`, `cp-regions-list`, `cp-regions-more`, `cp-regions-news`, the fog-of-war ids of §5.9 and the others the test lists), with the exact markup of the hiding row, the Regions panel and the "Start in" row; `window.ZREALISM` is valid JSON or null, under 16 KB, with scores only; `ZREALISM.stale` is true exactly when the engine or ZDATA differ from the scores file (recomputed in the test); every `GUIDE_FORMULA_FACTS` expression appears verbatim in `src/sim.js`; the help credits the held-out references and their licence; ZDATA has 204 country rows; `REALISM_FILE` is the current scores file.
- U4-1 the build reads `REALISM_FILE` with `stale` false, the region rows of `ZREALISM_ROWS` present, ZDATA version 5, page under 2 MB. Its two freshness assertions (`Z.stale === false`, `res.realism.stale === false`) fail whenever `src/sim.js` changes until the scores file is regenerated.
- U6-B every `GUIDE_EVIDENCE` text appears in §2.13's evidence table.
- U7-B the route box (§5.3) is exact, once, between `#cp-origin` and `#cp-chart` with only white space between; its three ids are in the id list.
- P5-3 the README's near-limit line (§7.4) equals the ids of the rows with `near.warn` in `REALISM_FILE`, and the file it names is `REALISM_FILE`; it skips while `REALISM_FILE`'s rows carry no `near` field.

**`test/spec.test.mjs`:** S-1 runs `tools/spec-check.mjs` and passes when all 17 items pass (§7.8).

### 7.2 `npm test` and test 12's measurement

- `npm test` = `node --test --test-skip-pattern="^(12\. performance|P6-12\.)" test/*.test.mjs && npm run test:perf`: every test file in parallel except §7 test 12 and P6-12, then the two on their own, one file at a time (`npm run test:perf` = `node --test --test-concurrency=1 --test-name-pattern="^(12\. performance|P6-12\.)" test/sim.test.mjs test/official.test.mjs`; A30). It runs 192 tests in the parallel phase before package 5, plus P5-1, P5-2, P5-3, H-9, H-10 and S-1 (216 at package 6's plan commit) and package 6's P6-0 to P6-13, P6-2b, P6-1I, H-11, U6-B and "failure: `<!--@OFFICIAL-->` outside SIM … APP fails the build", package 7's U7-B (236 tests, 235 once P6-12 moved out, A30), and package 9's ten P9 tests and H-12's two (247), then test 12 and P6-12. Its wall time is about 78 s on this machine (Apple M4) before package 5; package 5's acceptance held it to the plan-commit suite's wall time + 5 s in the same session, and package 6's to + 10 s.
- **Test 12** keeps its limits: a 730-day run with full history < 1000 ms and `runHeadless` < 300 ms per preset (Brazil, seed 1). Each figure is the **best of three** wall-clock runs, since other load and a cold JIT can only make a run slower; it runs **on its own**, after the rest of the suite. CPU time was tried and rejected (on a machine with performance and efficiency cores a loaded run lands on slower cores and needs more CPU time there too, and for short runs CPU time counts the JIT's compile threads). It remains a wall-clock test with a margin of about 10% (Lurker `runHeadless` 265–268 ms on a quiet machine): other heavy programs running at the same time can still make it fail (Appendix A14).

### 7.3 Identity tests

The engine's results must stay identical to `tools/baseline-v6/` (package 5's speed work changed none). **A** = `tools/baseline-v6/sim.js`, **B** = `src/sim.js`, run in one process on two separate `JSON.parse` copies of `buildZData()` output whose `zdataHash` equals `tools/baseline-v6/zdata.json`'s (`e125cde4…`), given the same sequence of calls. B is identical to A when every observable is identical under the comparison rules.

**Comparison rules:** numbers by `Object.is` (−0 differs from +0, NaN equals NaN); typed arrays by constructor, length and the bytes of each view (`Buffer.compare`); arrays element by element; plain objects by `Object.keys` in order, then values recursively; strings, booleans, null and undefined by `===`; Maps by entries in insertion order.

**Observables:**
1. **Static members:** `VERSION`, `STATUS`, `STATUS_LABEL`, `FLAG`, `VIA`, `CONSTANTS`, `PARAM_META`, `DEFAULT_PARAMS`, `PRESETS`, `PRESET_ORDER` and `DEMO` deep-identical; identical outputs on a fixed input list from `strainOf`, `fmtCount`, `fmtPop`, `nameOf`, `regionNameOf`, `encode`, `decode`, `flightTurn`, `defaultRegion` and every `_internal` function (the RNG helpers on seeded state copies).
2. **World:** every own property of A's world, public and `_`-prefixed, exists in B's and is identical; B may add `_`-prefixed private properties but no public ones. Methods by behaviour: `indexOf` of every key, and `rTempAt` for every region on days 0, 100 and 200.
3. **A run, in lockstep after every call:** `day`, `outcome` (null or deep-identical), `endedAt`, `globalAlertDay`, `flightsSince(d0)` (d0 the day before the call) and the events emitted during the call. After `step(k)` or `runTo(d)` the days inside the call are covered by the records that carry their day.
4. **A run, at the end and on two random days in lockstep:** `history.*` and `hist.*` (including `rZ` and `rO`, or null); every `state.*` and `rstate.*` array, `behaviour.*`, `rFirstDay`, `rOverDay`, `rFallDay`, `rVia`, `landFlowE`, `seaFlowE`; the full `events`; `flightsSince(0)`, `flightsSince(k)` for a random k in 1…day and `flightsSince(day − 3)`; every stream state (`_rng`, `_arng`, `_orng`, `_rrng`, `_drng`, `_grng`: equal states show the same draws were made); `explain(key)` for every inhabited country; `dayView(d)`, `regionView(d)`, `countryHistory(key)` and `regionHistory(r)` for 3 sampled days, keys and regions; `massError()` and `regionError()`; `overrides` and `params`.
5. **`runHeadless`:** its result object deep-identical.
6. **`clone()`:** a clone taken on a random day in both engines, then run on, compared like 3, 4 and 7 against its counterpart; the originals too.
7. **Every own property of the instance,** at the end and on the two random days: every own property of A's sim, public and private, exists in B's and is identical (typed arrays bytewise); functions by presence; a reference to the world as "the world". B may add `_`-prefixed properties. A field that the speed work restructured is listed in `RESTRUCTURED` (`tools/identity.mjs`) with its reason and the observable that still covers what it held, and an independent reviewer checks the list.
8. **Errors:** on a fixed list of invalid calls both engines throw an error of the same constructor with the same message: `createSim` without a world; `seedOutbreak` and `setOverride` with an unknown and an uninhabited key; `seedOutbreak` with a region outside the country; `setOverride` with an invalid `air` or `border` mode; `createWorld` on malformed ZDATA copies (missing countries, a duplicate key, an air edge to an uninhabited country, an invalid border class). No call that succeeds in A may throw in B.

**Scenario generator** (`tools/identity.mjs`, also imported by the test), deterministic from a meta-seed (mulberry32 per scenario index). Each scenario draws: a strain (one of the 4 presets, or a custom strain with each key from its `PARAM_META` steps); the response levers and `startMonth` 1–12; the hidden hooks (`responses`, `travel`, `intl`, `sea`, `imports`, `denial` each false with probability 0.1; `regions` false with 0.15; `runOn` true with 0.2; `substeps` 0 with 0.8, else 1, 2, 4, 8 or 16; `maxDays` one of 60, 120, 200, 365, 730); a patient zero from any inhabited country, a split country with an explicit uniform `{region}` with probability 0.3; `seedCount` one of 1, 2, 5, 20, 1000 and any uint32 seed; full history with probability 0.8, else `{history: false}`; 0–4 interventions on random days (`setParams` on a random subset of the response levers; `setOverride` on a random inhabited key with `air`/`border` each `auto`, `closed` or `open`; a second `seedOutbreak` elsewhere, with or without a region; one `clone()`); and a random mix of `step(1)`, `step(k)` and `runTo(d)`, the same for both engines.

**Fixed set F** (always run): the 4 presets × the 5 patient zeros of the §7 set, seed 1, 730 days, full history; test 12's configuration; `runHeadless` for every preset × Brazil, India and Nigeria × seeds 1–2; `DEMO` run to its `startDay` and then to its outcome; the tail configuration, seeds 1–3; a Revenant run with `runOn` to day 730; the page's futures path (`createSim(world, {...params}, seed, {history: false})`, `seedOutbreak(pz, sc, {region})`, then `step(1)` until the run ends) for Lurker from Brazil, seeds 6–15, 5 bitten, and for one split country with an explicit region other than its default; and the error list.

**Tests:**
- **P5-1** (`test/identity.test.mjs`): F plus 40 generated scenarios with meta-seed `20261010` (lowered, never below 20, if the test exceeds its budget; the count is stated). The first difference fails with a path such as `scenario 17 (lurker/356/seed 9), day 214, hist.Z[38120]: 1532.25 vs 1532.2501`. Budget ≤ 30 s alone on a quiet machine. It stays as the regression test "src/sim.js has v6's results"; a later package that intends to change results re-points it to its own frozen baseline, with its own approval. Package 9 runs it with `--hook ownFigures=false` (D5b).
- **The tool:** `node tools/identity.mjs [--runs 600] [--meta-seed 1] [--a tools/baseline-v6/sim.js] [--b src/sim.js] [--no-fixed] [--quiet] [--json] [--observer <path>] [--hook name=value]` (`--no-fixed` skips the fixed set F, `--quiet` drops the progress log, `--json` prints the result, `--hook` adds a hidden option, as JSON, to both sides' runs); `runIdentity({runs, metaSeed, a, b, fixed, observer})` is exported, with `RESTRUCTURED`, `EMITTED_TYPES`, `FOG_ADDED`, `P9_ADDED` (frozen: `VERSION`, `DEFAULT_PARAMS.ownFigures`, `_internal.REPORT`, `DEMO`, exempt from observable 1) and `checkObserver`.
- **V8 flag:** the suite runs under `--no-maglev-escape-analysis` (Appendix A24).
- **Acceptance runs:** `node tools/identity.mjs --runs 600 --meta-seed 1` and `--meta-seed 2`, each F plus 600 scenarios, printing the runs, days stepped, events and flight records compared, the coverage counts (discrete pools, split-country patient zeros, explicit regions, `regions: false`, `intl: false`, `runOn`, `substeps` ≠ 0, cordons > 0, overrides, mid-run seeds, clones, sea arrivals) and the event types seen. Every event type the engine can emit (every `_emit` type in `src/sim.js`) must appear at least once over the two runs; a missing one gets a fixed configuration that produces it.
- **Observer mode** (package 6): `--observer src/official.js` needs an explicit `--a` (the default stays v6, so P5-1 is unchanged) and checks ZDATA against `tools/baseline-v7/zdata.json`. B gets a `ZOfficial` observer on every simulation and clone (`obs.clone`), and each clone a late one too (the gap path); both sides drive `step(k)` and `runTo(d)` as `step(1)` calls with their own argument handling and return values, and B samples after each `step(1)` and `seedOutbreak`, so a difference can come only from the observer. Nothing may be added to `ZSim`, a world or a simulation, private fields included, beyond `FOG_ADDED` (empty; a non-empty list needs a decision record). After each B run `checkObserver` checks I1–I5, I7, I8 and I9 against the tool's own truth record; a violation or an observer exception fails like a difference. It prints observer counts and coverage (reports, those whose cases are their dead, freezes, resumptions, final reports, collapse or rebuild and a fall on one day, first reports while down, on a CLEARED day and while FALLEN, re-sample announcements, unannounced falls, cover-ups, filled and jumped days). **Acceptance:** `--a tools/baseline-v7/sim.js --hook ownFigures=false --runs 600`, meta-seeds 1 and 2, F included: identical, every event type seen, no violation. **P6-1I** (`test/identity-official.test.mjs`) runs it in a child under the V8 flag against a byte copy of `src/sim.js` in a fresh temporary directory (`--no-fixed --runs 60 --meta-seed 20261012 --quiet --json`; ≤ 20 s alone) and checks that `FOG_ADDED` is empty.
- P4-0 (identity with the package-3 engine with regions off) and U-1's check of the guide's six formula expressions keep passing.

**What a speed change may do, and may not** (Appendix A18). Allowed: any change after which the identity tests pass and that keeps every public API member, every private member of §3.7 and every `_internal` export; for example splitting `_stepOne` into phase functions with `_stepOne` kept as the coordinator; replacing per-day closures by functions on a scratch context allocated once; preallocating per-day arrays; hoisting property loads and loop-invariant reads; reusing a value only where the original computes the same operation on the same operands; private copies of world data in another layout, built lazily on the first `createSim` for a world (never in `createWorld`, which does no new work); keeping a mulberry32 state in a local variable inside a draw loop and writing it back once. Out of bounds unless the identity suite passes bit for bit and the change is argued exact in its report (the suite samples; it proves nothing), with an independent reviewer reading the whole diff against this list: any change of floating-point evaluation order (associativity, summation order or grouping, pairwise or compensated sums, factoring, fusing or splitting expressions); replacing `Math.pow`, `exp`, `expm1` or `log` with approximations or algebraic equivalents; skipping an addition of zero (`−0 + 0` is `+0`); skipping, adding or reordering an RNG draw; a different order of countries, regions, edges or events; caching a value across days whose inputs can change. Out of bounds in a speed pass whatever the tests say: a change to constants, presets, data, ZDATA, event texts or the public API; lower precision (Float32 state) or other history storage types; Web Workers; an idle-time warm-up in the page (unless the user asks); a change to test 12's definition or the harness's perf rows; restating a budget.

### 7.4 The realism harness

`tools/realism.mjs` measures how close the engine is to real-world spread, climate and travel, so every change to the engine or its data comes with before and after numbers. It uses only the public `ZSim` API (and the documented private `_annAt` and `_govDown` where they exist, and `_finish` for the run-on shim), so the same harness runs on any engine and ZDATA pair; a row whose engine feature is missing prints "n/a", which counts neither as PASS nor as FAIL. Features are detected: hiders (`sim.state.R`), border volumes (`world.landShareE`), flows (`sim.landFlowE`), the cordons lever, `sim.behaviour`, announcements (`state.announceDay`), sea routes (`world.seaFrom`), small countries (`world.point`), the hooks (`denial`, `intl`, `regions` in `DEFAULT_PARAMS`; without `intl` the isolated instrument uses `travel: false`), regions (`world.nR > 0`), `runOn` (else the shim: the harness replaces the instance's `_finish` with a recorder of the first outcome and runs to day 730). "As played" means days 0 to the outcome day E (`sim.endedAt` or the shim); "long night" means days 0 to 730, which the player never sees.

**CLI.** `npm run realism` (the current engine, `src/sim.js` + `tools/zdata.mjs`, 40 seeds); `--baseline` (`tools/baseline-v2/`), `--baseline-v3`, `--baseline-v4`, `--baseline-v5`, `--baseline-v6`, `--baseline-v7`, `--baseline-v8` (exports `BASELINE`, `BASELINE_V3` … `BASELINE_V8`); `--engine path/sim.js --zdata path/zdata.json`; `--seeds N` (the arrival-order ensemble size; smaller N scales the other run counts down through `cap(k)`, for a quick look; targets are meant for the full counts; the island rows, the isolated instrument and `tail.brazil` keep their fixed seeds); `--only a,b` (any name in `ALL_METRICS`); `--heldout`; `--ladder`; `--json out.json`; `--compare before.json after.json` (Δ for every row both have; "—" where only one side has it; arrival rows get the two-stage paired interval; held-out rows only with `--heldout`; the status column shows both sides with the near flag, `PASS → PASS (near)`); `--help`. Child processes the harness starts inherit node's `--import` and `--require` preloads, so a run under the guard stays under it. `METRICS` (the default list) = covid, h1n1, climate, borders, flights, detection, personalities, demo, perf, tail, waves, cordons, behaviour, denial, sea, islands, micro, observe, regions, official; `HELD_OUT_METRICS = ["heldout"]`; `ALL_METRICS` both.

**Output.** One row per number, with its target and PASS, WARN or FAIL where a target exists. A row with several checks passes only when all hold. The summary line `N PASS, k WARN, f FAIL of 34 rows with a target` counts only rows with a target, never held-out rows; `passCount()` returns `pass`, `warn`, `fail`, `na`, `withTarget`, `heldOut` and `near`. A second line follows ("Near-limit warnings", below). Every JSON (`--json`, harness version 4) records `engine.simSha256`, `engine.zdataSha256` (`zdataHash`), `options.heldout`, `instrumentOrigins` and `warnings`; rows are `{id, metric, label, value, display, target, status, heldOut?, hidden?, checks?, near?, …}`; rows with `hidden: true` are sub-rows kept out of the table. Arrays are written on one line each.

**Arrival order** (COVID-19, H1N1 and the held-out rows share one instrument and one scoring rule). The instrument: the COVID-like custom strain `EPI_STRAIN`, `responses: false`, `travelPolicy: 0`, 20 bitten in the origin, 450 days, seeds 1–40; a country's simulated day is its `firstDay` averaged over the seeds, never reached = day 451. With regions on, a split origin is seeded in the region holding the documented first-case unit (`ORIGIN_UNITS`, §7.5). Sets: the **map set** maps each reference iso3 through `fold` = {SGP→MYS, HKG→CHN, MAC→CHN} and keeps the targets that are inhabited, non-point countries (a target's real date is the earliest folded into it; its simulated day per seed the minimum over it and its folded members), computed without running anything by `arrivalSet(world, ref, {set, exclude})`; the **full set** scores every reference country the engine has, unfolded. The origin and any excluded country are removed. **ρ** is Spearman's ρ between the ensemble-mean day and the real date (ties share their mean rank), with a **90% country bootstrap** (B = 2000 resamples of the countries, mulberry32(1), resamples with a constant column dropped, the 5th and 95th percentiles, R type 7 `quantile`). Two **naive baselines** with the same interval: distance (great-circle distance between the capitals, nearer first) and airport size (−Σ `airPaxM` over the target and its folded members). **Paired Δ** (`--compare`, same countries) uses a two-stage bootstrap (B = 2000, mulberry32(1): in each resample, 40 seeds drawn with replacement for each side independently, then the countries, the same for both, and ρ_after − ρ_before; the 5th and 95th percentiles); a change is a change only when this interval excludes zero, otherwise "no measurable change". Arrival rows store `keys`, `sim`, `simSeeds` (`[seed][country]`, 451 when never reached), `real`, `ci90`, `rhoDist`, `ciDist`, `rhoPax` and `ciPax`. Exports: `bootstrapRho`, `bootstrapDelta`, `arrivalSet`, `scoreArrival`, `spearman`, `quantile`, `mulberry32`.

**Rows with a target (34).** The target strings are exact.

| Row | Definition | Target |
|---|---|---|
| `covid.rho` | COVID map set (170 countries; origin China, December, Hubei's region) | `≥ 0.70` |
| `covid.full` | COVID full set | `≥ 0.70` |
| `h1n1.rho` | H1N1 map set (128 countries; origin Mexico, April, Veracruz's region) | `≥ 0.70` |
| `h1n1.full` | H1N1 full set | `≥ 0.70` |
| `climate.annualRUS`, `climate.annualCAN` | Russia's and Canada's annual mean T | `> 0 °C` |
| `borders.korPrk` | Shambler from South Korea, 16 seeds: runs in which North Korea is first reached overland from South Korea | `≤ 2/16` |
| `borders.indChn` | Shambler from India with flights off (an empty air list), 16 seeds: China first reached overland from India | `≤ 2/16` |
| `borders.usLand` | US land arrivals, Mexico : Canada: Σ over MEX → USA edges of `landShareE·pop0_MEX` over the same for Canada (`landShare·landMult` without volumes); data plumbing, true by construction | `1.97–7.88 (BTS ×2)` |
| `flights.bitten1000` | Sprinter from Brazil, 24 seeds: the share of air passengers still bitten on 500–1500 km trips, expected under the turning law over the band's actual trips (boarders half in each stage), else sampled, else analytic | `< 1%` |
| `personalities.shambler` | the §7 set (30 runs) | `cont ≥ 10%, fell ≤ 10%, HLnc ≥ 0.65` |
| `personalities.sprinter` | the §7 set | `fell ≥ 60%, fellDay ≤ 220` |
| `personalities.lurker` | the §7 set; reached counts mapped countries (`countriesReachedRule`) | `reached ≥ 120, cont ≤ 25%` |
| `personalities.revenant` | the §7 set | `fell ≥ 40%, HLnc ≤ 0.5` |
| `demo.end` | `DEMO` played out: the outcome and its day | `fell, day 100–130` |
| `demo.frame` | day 20: mapped countries reached · continents · detected · air arrivals in the last 3 days | `SPEC §3.1` |
| `demo.fallen120` | fallen events by day 120, all · mapped (the target applies to all) | `≥ 6 (all)` |
| `perf.shambler`, `perf.sprinter`, `perf.lurker`, `perf.revenant` | ms for `createSim`, seeding and 730 steps with full history from Brazil, median of 5; PASS < 300, WARN < 1000 | `< 300 (hard 1000)` |
| `perf.futures` | the Odds panel's futures from Brazil per strain (`runHeadless` with seeds 1…K after one warm-up run, K = 10 with regions, 20 without; engine time in Node, one thread): the slowest strain's total ms; PASS < 3000, else WARN | `< 3000` |
| `tail.brazil` | the survivor tail (§2.12, Appendix A15): Sprinter from Brazil, seeds 1–72 (fixed, not scaled by `--seeds`), `runOn` to day 730, history off: Brazil's humans left | `median 1%–5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10%` |
| `tail.world` | the same tail runs, seeds 1…cap(6): world humans share at day 730 (median) | `20%–35%` |
| `tail.bigFallen` | per run the median humans share among fallen countries of 50M+, then the median over runs | `1%–5%` |
| `denial.lagGov` | Shambler and Lurker, §7 set: mean days from detection to announcement by tercile of the inhabited countries' govIndex (low · mid · high); a design check | `low > high, both` |
| `denial.flag` | Shambler, §7 set: country-days where the DENYING bit disagrees with its definition | `data plumbing: 0` |
| `islands.nz` | Shambler from Brazil, seeds 1–10: New Zealand · Paraguay reached by day 180 | `≤ 2 · ≥ 6` |
| `islands.origin` | Shambler, `maxDays` 200, seeds 1–20: Iceland contained · Nigeria contained | `≥ 10 · ≤ 2` |
| `micro.rule` | `world.ruleCount` · world-falls count · `inhabitedCount` · point countries | `data plumbing: 175 · 88` |
| `regions.timingStepOff`, `regions.timingStepOn` | the median added delay Δ_c over the split countries uncensored both ways, responses off / on [90%], with how many gain ≥ 15 days (decision D1, Appendix A1) | `≥ 15 days` |
| `regions.holdout` | the holdout (below) | `≥ 120 days` |
| `regions.data` | `nR` · split countries · max \|Σ rPop0 − pop0\| · regions with no way in · `world.rDebitMax` | `data plumbing: 0 · 0 · both < 0.5` |

`tail.brazil`'s label reads `Sprinter BRA, day 730 (long night, 72 seeds): Brazil humans left, median [range where Brazil fell] · seeds above 5% · modes`; its display reads, for example, `2.97% [2.37%–5.69%] · 19 of 72 above 5% · modes low 50, middle 5, high 17, never fell 0` (the range covers only the seeds in which Brazil fell; the never-fell count is always printed), and its JSON adds `n` (72), `perSeed` (72 fractions rounded to 7 decimals), `perSeedMode` (72 of `low`, `middle`, `high`, `never`), `modes`, `above5`, `min` (over all seeds) and `maxFallen` (over the seeds in which Brazil fell; null when none fell). Its 72 runs are computed once and cached per seed, so they also serve every other tail row, which keeps seeds 1…cap(6).

**Report rows (no target),** by metric:
- **covid / h1n1:** `covid.baseDist`, `covid.basePax`, `h1n1.baseDist`, `h1n1.basePax` (target `report`); `covid.rhoMedianDay`, `covid.rhoPerSeed`, `covid.top20`, `covid.reached`, `h1n1.rhoMedianDay`, `h1n1.rhoPerSeed`, `h1n1.top20`, `h1n1.reached` (ρ of the ensemble-median day; the mean of per-seed ρ over countries reached in both; the real first 20 in the simulated first 20; mapped countries reached).
- **climate:** `climate.mae` (12 sample country-months: Russia and Canada in January and July, the UK, China, Egypt and Norway in January, Japan, Brazil and Australia in July, India in May; `explain(key).T` on the 15th against `climate-check.json`), `climate.maeAll` (36 countries × 12 months), `climate.RUS.1`, `climate.RUS.7`, `climate.CAN.1`, `climate.CAN.7`, `climate.GBR.1`, `climate.JPN.7`, `climate.CHN.1`, `climate.BRA.7`, `climate.AUS.7`, `climate.IND.5`, `climate.EGY.1`, `climate.NOR.1`.
- **borders:** `borders.korPrkReached`, `borders.korPrkOpen`, `borders.indChnReached`, `borders.indChnOpen`, `borders.indChnFlights` (North Korea or China reached at all, overland from anywhere, without the closed list, and with flights); `borders.usLandShare` (Mexico's share, BTS 79.8%), `borders.usLandProxy` (package 1's proxy only); `borders.usLandFlow` (Lurker from the US, responses off, seeds 1…cap(6), days 1–120: the realised Mexico share of bitten land movers from `landFlowE`, beside the equal-prevalence share; departures, not arrivals).
- **flights:** `flights.airFirst` (Sprinter from Brazil: countries first reached by air), `flights.bitten1000Sampled`, `flights.zombieShare`, `flights.firstArrZombie`, `flights.analytic`.
- **detection:** `detection.Africa`, `detection.Americas`, `detection.Asia`, `detection.Europe`, `detection.Oceania`, `detection.World` (Shambler, §7 set: the lag `detectDay − firstDay` by continent, median and IQR, and the share never detected), `detection.patientZero`.
- **personalities:** the sub-rows `personalities.<preset>.contained`, `.survived`, `.fellDay`, `.reached`, `.reachedAll`, `.humansLeft`, `.hlNonContained` (hidden).
- **tail:** `tail.peakHidden` (the largest daily world hidden share), `tail.hiddenEnd` (at day 730), `tail.fallenN` (countries fallen at day 730, all · mapped; keep the mapped count ≥ 95, well above the world-falls count of 88); report only, the same runs for Revenant: `tail.revBrazil`, `tail.revWorld`, `tail.revBigFallen` (day 730) and `tail.revBigFallenOutcome` (at the outcome; the targets are Sprinter's, and Revenant's slow-rotting horde keeps finding the hideouts).
- **waves** (report only, decided: Appendix A9): each preset × the 5 §7 patient zeros × seeds 1…cap(3), run on to day 730 with history. `waveStats(z, T, pop0) → {epidemic, wave, width}`: `zs(d)` the 7-day centred mean of z over `max(0, d−3)…min(T, d+3)`; `mx = max zs`, `thr = max(1000, 1e-4·pop0)`, `epidemic = mx ≥ thr`; `wave` when some d in 1…T−1 has `lo = min(max_{t≤d} zs, max_{d≤t≤T} zs) ≥ max(thr, 0.1·mx)` and `zs(d) < 0.5·lo`; `width` the days with `zs(d) ≥ 0.5·mx` (a full width at half maximum, which cannot show plateaus appearing). Countries: inhabited, `0 ≤ firstDay ≤ T`, from `hist.Z`. Rows `waves.shambler`, `waves.sprinter`, `waves.lurker`, `waves.revenant` (as played, T = E) and `waves.shamblerNight`, `waves.sprinterNight`, `waves.lurkerNight`, `waves.revenantNight` (T = 730), each waves/epidemics · distinct countries (up to 5 shown) · median width; `waves.pooled` (as played, all presets; target text `report only (decided)`); `waves.split` (as played: split countries · one-pool countries; `report only (decided)`). Labels end "report only (decided)".
- **cordons:** `cordons.shambler`, `cordons.sprinter`, `cordons.lurker`, `cordons.revenant`: each preset from Brazil, seeds 1…cap(6), `cordons` 0 against 2 through `runHeadless`: mean humans left, median countries reached, runs that fell.
- **behaviour:** `behaviour.shambler`, `behaviour.sprinter`, `behaviour.lurker`, `behaviour.revenant` (from the waves runs, as played: the median over runs of the median learning factor at the outcome over reached countries) and their hidden sub-rows `behaviour.<preset>.peakF` (the largest fear F).
- **denial:** `denial.lagRegion` (Shambler: median days from arrival to announcement by continent, with the detection lag; the id is unchanged), `denial.lagRegion.Africa`, `denial.lagRegion.Americas`, `denial.lagRegion.Asia`, `denial.lagRegion.Europe`, `denial.lagRegion.Oceania`, `denial.causes` (announcements per run by cause: prompt · delay · leak · leak by flight · forced L/C/F · flight · imported · never admitted), `denial.coverups` (coverup events per run, and the share of delays of 3+ days that ended in a leak, from `sim._annAt`), `denial.alert` (the median global-alert day, Shambler · Sprinter · Lurker).
- **sea:** `sea.firstBySea` (Shambler and Revenant, §7 set: first arrivals by sea / all), `sea.exodus` (Sprinter and Revenant: the share of bitten sea movers who left a state whose government was down, from daily `seaFlowE` increments), `sea.reach` (flights off, Revenant, 16 seeds, 365 days: 12 pairs reached · reached by sea) with `sea.reach.IND-LKA`, `sea.reach.TZA-MDG`, `sea.reach.LBN-CYP`, `sea.reach.HTI-JAM`, `sea.reach.LBY-ITA`, `sea.reach.MRT-ESP`, `sea.reach.IDN-AUS`, `sea.reach.ITA-MLT`, `sea.reach.MYS-PHL`, `sea.reach.CHN-TWN`, `sea.reach.KOR-JPN`, `sea.reach.USA-CUB`.
- **islands:** `islands.nz60` (`islands.nz` over seeds 1–60).
- **micro:** `micro.ranks` (COVID full set: simulated and real ranks of SGP, HKG, MAC, BHR, MLT), `micro.fallen` (small countries fallen by day 730 in the tail runs).
- **observe:** `observe.covid`, `observe.h1n1` (the instrument with responses on, Lax, cap(20) seeds, map set: ρ of first arrival · detection · announcement) with `.detection` and `.announcement` sub-rows. Arrival scores best, so the arrival-order rows stay on first arrival.
- **official** (package 6; Appendix A27; target text `report only`, no status, outside the pass count): each preset × the §7 set's patient zeros × seeds 1…cap(6), `createSim(world, P(id), seed, {history: false})`, `seedOutbreak(pz, 5)`, `ZOfficial.observe`, then `step(1)` and `sample()` to the outcome; values on day *E* (§2.13), the truth kept by the harness; terciles of the inhabited countries' `health` and `gov` (≤ the 1/3 quantile low, > the 2/3 high); medians over runs. `official.ascertainment` (Σcases/ΣV on days 30, 60, 120 and *E*, median [IQR]); `official.caseGap` (ΣV/Σcases at *E* over countries with V ≥ 100, by health tercile); `official.deathGap` (ΣDt/Σdeaths at *E*: all countries first, standing countries (announced, never down, not fallen) as a diagnostic, then by gov tercile); `official.lag` (median days from `firstDay` to the first report by gov tercile, over reached countries that reported; days the reported active peak trails the true E1 + E2 + Z peak); `official.noData` (reached countries silent, down or frozen on the day of the true zombie peak, silent apart); `official.coverup` (per run, countries with `announceDay > detectDay`, those with a planned delay ≥ `COVERUP_DAYS`, and median true victims at the announcement against the first report); `official.invariants` (I1–I5 and I7 re-derived against `obs.reports`, `obs.view(t)` and `obs.world` every day; expected 0). Labels print §2.13's benchmarks (1.9% → 9.5%; 1.8, 176.7, Ebola 1.5–2.5; 2.74, 3.07, India about 10; 32 days; 37 shown against 339). n/a without `state.announceDay` or `src/official.js`. Record: `tools/official-p6.json` (`--only official --json tools/official-p6.json`, 40 seeds).
- **knowledge** (package 9; report only; `--only knowledge`): the §7 set per preset, option on and off: `knowledge.delay` (detection to the first martial-law order, median and 90th percentile), `knowledge.forced` (declarations that forced the announcement), `knowledge.coverup` (announced countries that detected earlier).
- **regions** (fixed seeds; the isolated instrument below): `regions.timingOff`, `regions.timingOn` (the Theil–Sen slope of Δ_c on log10(area) within split countries [90%], n and the censored countries; target text `report (pre-registered target ≥ 15 d per tenfold area: failed)`, JSON `preRegistered: {target: 15, met: false, carriesTarget: false}`; decision D1); `regions.timingPooledOff`, `regions.timingPooledOn` (over all 157 countries, a cross-country association, not growth with area: the OLS slope of v on log10(area) over the uncensored [90%], with a split indicator (slope, step), Theil–Sen, Theil–Sen with censored countries at 731, each also without the eight 80M-rule countries, and the `regions: false` OLS); `regions.timingDetail` (within-split Theil–Sen over countries ≥ 1M km², the censored split countries of both sets and engines, v and Δ for China, India, the USA, Russia, Brazil and the Netherlands); `regions.holdoutDetail` (the holdout on the "off" set, on split countries ≥ 1M km², per-country medians, the USA with responses on and off, and the share of people in regions not overrun at F1 + 120); `regions.world` (from the waves runs: H per split country ≥ 2M km² with an overrun region, as played and long night, median and count ≥ 120 per preset); `regions.origins` (outbreaks from `ORIGIN_ISO` China, the United States, India and Russia, each preset, default region (named), `runHeadless` seeds 1–15 scaled by `--seeds`, with regions and with `{regions: false}`: % contained · % fell per cell; value the largest shift). The README and the guide never describe a pooled slope as "days per tenfold area".

**The isolated instrument** (timing and holdout rows; fixed seeds): every mapped inhabited country with `pop0 ≥ 1e6` (157), each alone: Sprinter preset values, `startMonth` 3, `runOn`, `maxDays` 730, `intl: false`, responses off (the "off" set) or on (the "on" set), history off, `seedOutbreak(key, 5)` in the default region, seeds 1–5; paired runs repeat the split countries with `regions: false` (a one-pool country's runs are reused). Half-loss day: the first day with `S+E1+E2+R < 0.5·pop0` (national), 731 if none; a country's value v is the median of its 5 runs (the 3rd smallest), censored at 731; added delay Δ_c = v(regions on) − v(regions: false), defined when both are uncensored; a region's overrun day is the first day `S_r+E1_r+E2_r < REG_OVERRUN·pop0_r`. Theil–Sen is the median of pairwise slopes over pairs with distinct x (an even count takes the mean of the two middle values); 90% intervals from 1,000 country resamples (mulberry32(1)), 5th and 95th percentiles. **The holdout:** "on" set, split countries ≥ 2M km², each run that reaches national half-loss and has an overrun region: F1 = the first overrun day of any region, Last = the latest overrun day among its regions of ≥ 100,000 people (730 for one never overrun: the day-730 sentinel), H = Last − F1; the row is the median H, displayed with n, the count ≥ 120, the sentinel count (`never`, `neverBy`), the median over the runs in which every region of 100,000+ is overrun (`allOverrun`), the censored runs (no half-loss: contained, not held at bay) and the runs with no overrun region (Appendix A10). Exports: `isolatedRuns`, `timingStats`, `holdoutStats`, `theilSen`, `olsSlope`, `olsSplit`, `bootstrapStat`, `ORIGIN_ISO`, `TIMING_TARGET` (`"step"`; `"slope"` would put the target on the slope rows), `SPLIT_RULE`, `TAIL_SEEDS` (72), `survivorMode`, `survivorStats`, `SURVIVOR_MODES`. The instrument costs about 50 s on one core.

**Near-limit warnings** (Appendix A16, A17). A row that passes, but close to a bound it must not cross, is flagged "WARN: near limit". The flag is information only: it never turns a PASS into anything else and never changes a count of PASS, WARN or FAIL. The status is computed exactly as before; the near pass runs after it, reads only each check's value and bound, and writes only `checks` and `near`.
- Every row with a target declares its checks (`declareChecks`), each `{quantity, type, value, op, bound, kind}`; a row with a target and no declared checks, or a check without a valid type, makes the harness throw. A check's **kind** follows from its quantity type by a fixed mapping (`NEAR_KIND`); its **margin** is the distance from the value to the bound on the passing side (for a range, the nearer bound), rounded to 4 decimals before the comparison. A row is near its limit when its status is PASS and any check's margin is at or under its kind's threshold (`NEAR_THRESHOLD`, inclusive):

| Type → kind | What has this type | Margin | WARN when |
|---|---|---|---|
| `rho` → `rho` | a Spearman ρ (target ≥ 0.70) | value − 0.70, on the stored 3-decimal value | ≤ 0.03 |
| `count` → `count` | an integer number of runs out of N, or of items in one run | the units between the value and the inclusive integer bound (for "≤ b" with a fractional b the bound is ⌊b⌋, for "≥ b" ⌈b⌉; a share band over N runs becomes ⌈x·N⌉ for ≥ and ⌊x·N⌋ for ≤) | ≤ 1 |
| `real` → `continuous` | every other number (medians, means, shares, days, slopes; an ordering "a > b") | \|value − bound\| / \|bound\|; for an ordering (a − b)/\|b\| | ≤ 0.10 |
| `ms` → `perf` | a run time against its target (300 ms; 3,000 ms for `perf.futures`; the hard 1000 ms is not used) | (target − value)/target | ≤ 0.15 |
| `exempt` | every check of a row in the frozen `NEAR_EXEMPT` list: `climate.annualRUS`, `climate.annualCAN`, `borders.usLand`, `denial.flag`, `micro.rule`, `regions.data` (fixed by data or exact invariants) | — | never |

- Held-out rows and report rows get no flag. A FAIL, n/a, or perf-WARN row gets `near: null`. A check whose value or bound is not finite has no margin and cannot raise the flag; the harness adds a warning naming the row and the check, and a PASS row whose checks all lack a margin gets `near: null`. At `--seeds` below 40 the flags are computed on the scaled counts and are informational. Adding a row to `NEAR_EXEMPT` needs a decision record (Appendix A).
- The checks of each row: the four ρ rows, ρ ≥ 0.70 (rho); `borders.korPrk`, `borders.indChn`, runs ≤ 2·N/16 (count); `flights.bitten1000`, share < 1% (continuous); `personalities.shambler`, contained ≥ 10% of N and fell ≤ 10% of N (count), HLnc ≥ 0.65 (continuous); `personalities.sprinter`, fell ≥ 60% of N (count), median fall day ≤ 220 (continuous); `personalities.lurker`, median mapped reached ≥ 120 (continuous), contained ≤ 25% of N (count); `personalities.revenant`, fell ≥ 40% of N (count), HLnc ≤ 0.5 (continuous); `demo.end`, the outcome "fell" (not graded) and the fall day in 100–130 (continuous); `demo.frame`, mapped countries 8–16, continents ≥ 2, detected ≥ 1, air arrivals in the last 3 days ≥ 1 (count); `demo.fallen120` ≥ 6 (count); the `perf.*` rows (perf); `tail.brazil`, median in 1–5%, minimum ≥ 1%, maximum where Brazil fell ≤ 10% (continuous); `tail.world` in 20–35% and `tail.bigFallen` in 1–5% (continuous); `denial.lagGov`, low tercile > high tercile for Shambler and for Lurker (continuous ordering); `islands.nz`, New Zealand ≤ 2 of 10 and Paraguay ≥ 6 of 10 (count); `islands.origin`, Iceland ≥ 10 of 20 and Nigeria ≤ 2 of 20 (count); `regions.timingStepOff`, `regions.timingStepOn` ≥ 15 days and `regions.holdout` ≥ 120 days (continuous). A row added later declares its checks with their types.
- **Display:** the status column of a near row reads `PASS (WARN: near limit: <quantity> <value> vs <op> <bound>, margin <m>; WARN at ≤ <threshold>)` (for example `PASS (WARN: near limit: ρ 0.712 vs ≥ 0.70, margin 0.012; WARN at ≤ 0.03)`, `PASS (WARN: near limit: Paraguay 7 vs ≥ 6, margin 1 run; WARN at ≤ 1)`). After the summary line: `Near-limit WARN (passing rows within the margin of a bound; never a failure): k rows: <ids>`. JSON: `near` = `{warn, kind, quantity, value, op, bound, margin, threshold, text}` for the check with the smallest margin relative to its threshold, or null.
- **The near-limit list** replaces hand-kept "thin margins". The README gives it in one fixed line, `Near-limit rows (from <REALISM_FILE>): ` followed by the row ids in backticks, comma-separated, in the harness's row order; P5-3 checks it against `REALISM_FILE`. On the v6 values (package 5's plan) the rows that WARN are `h1n1.rho` (ρ 0.712), `borders.indChn` (1 of 16), `islands.nz` (Paraguay 7 of 10), `personalities.revenant` (HLnc 0.482), `demo.end` (day 110 against 100: a margin of exactly 10.0%, the inclusive tie), `demo.frame` (3 continents), `regions.holdout` (126 days), and the perf rows `perf.lurker` and `perf.futures` unless a speed pass moves them; under the identity rule only the perf rows can change.

**Files.** The JSON results files of §0.3. `tools/regions-v5.json` (the package-3 engine on package 4's default list, no held-out row; its name is outside the guard's pattern) and `tools/realism-p5-after.json` (the package-5 engine, default list) are the guard-safe "before" files for calibration. `tools/realism-v<N>.json` files written with `--heldout --seeds 40` hold held-out rows. The build reads `REALISM_FILE` (§4.2).

### 7.5 Held-out validation

**The held-out rule** (Appendix A6):
1. **What is held out:** SARS 2003 and mpox 2022 arrival order, every variant and set (the `heldout.*` rows: `heldout.sarsMap`, `heldout.sarsFull`, `heldout.sarsHK` (full set, the Hong Kong variant), `heldout.mpoxMap`, `heldout.mpoxFull`, `heldout.mpoxNGA` (full set, the Nigeria variant)). The model was not selected on them.
2. **Never targeted.** No constant, data value, curated list entry, mechanism or variant may be chosen, tuned, kept or dropped because of its effect on a held-out row. The origins, start months, strain, seeds, sets and filters are fixed and stay fixed. A package that proposes a change motivated by a held-out result must justify it with other evidence and record, in its section and in the exposure log, that the held-out rows have been seen.
3. **Off by default, and unreadable to tuning tools.** The harness computes held-out rows only with `--heldout`, `--only heldout` or `--ladder`; its default list has none. `loadReferences` reads the COVID, H1N1 and climate references only; `loadHeldOut` is called only when held-out rows are wanted. `tools/calibrate.mjs`, `tools/pick-demo.mjs`, any sweep script and `tools/realism.mjs` without those flags run under `tools/heldout-guard.mjs` and never open a held-out reference or a file that stores held-out rows.
4. **Labelled.** The target column reads "HELD-OUT (report only)"; the rows have no PASS, WARN or FAIL, are outside the pass count, and carry `heldOut: true` and no `target`. `--compare` shows them only with `--heldout`, with Δρ and its two-stage paired interval.
5. **Reported at every measurement**, good or bad, in the README; a bad score is a finding, not a defect fixed in the package that measured it. This spec gives no held-out result (§0.1): the current values are in `REALISM_FILE`, and past ones in the history and the README.
6. **Data are frozen before the held-out measurement** on a new engine; `tools/heldout-ladder.json` records the sha256 of every data file, the ZDATA and `src/sim.js` it measured, and D-6d fails when a data file has changed since.
7. A package measures the held-out rows **once**, after its engine, data and demo are frozen, and logs it. A package whose engine results may not change compares the held-out rows with the previous file's and prints only "identical" or "different" per row id; a difference is an identity bug.

**The guard** (`tools/heldout-guard.mjs`, a `node --import` preload that exports nothing; usage `node --import ./tools/heldout-guard.mjs tools/calibrate.mjs --quick`). It wraps `fs.readFileSync`, `fs.readFile`, `fs.openSync`, `fs.open`, `fs.createReadStream`, `fs.promises.readFile` and `fs.promises.open`, then calls `module.syncBuiltinESMExports()` so later ESM imports of `node:fs` and `node:fs/promises` see them. A read throws `Error("heldout-guard: <path> is a held-out reference")` or `Error("heldout-guard: <path> holds held-out rows")` when the path, resolved against the working directory and through symbolic links, matches `/data[\\/]reference[\\/](sars-2003|mpox-2022)/`, or names `tools/realism-v4-full.json`, `tools/heldout-ladder.json` or any `tools/realism-v<N>.json` with N ≥ 5, or when a `.json`, `.html` or `.htm` file's bytes hold `"heldOut": true` (the references, the harness outputs, the built page, or a copy anywhere). `build.mjs` is not a tuning tool: it reads the page's score slice without the guard.

**The references** (built by `tools/heldout-refs.mjs`, pre-registered; never inlined; their dates are not in this file):
- SARS 2003 (`data/reference/sars-2003-first-onset.json`): WHO's "Summary of probable SARS cases with onset of illness from 1 November 2002 to 31 July 2003" (data as of 31 December 2003, revised 24 July 2015), the column "Date onset first probable case" (onset, not report); 29 rows transcribed as a literal (`SARS_TABLE`) with the table's names mapped to iso3 (China, "China, Hong Kong SAR" → HKG, "China, Macao SAR" → MAC, "China, Taiwan" → TWN, Republic of Ireland, Republic of Korea, Russian Federation, Viet Nam); the TOTAL row (8,096) checked against the rows. Schema `{name, source, url, urlLegacy, asOf, revised, measure, licence, use, heldOut: true, exposures, origin: "CHN", month: 11, t0: "2002-11-01", originNote, variants: [{id: "hk", origin: "HKG", month: 2, t0: "2003-02-01", exclude: ["CHN","HKG"], note}], fold, dates, names, totals, notes}`.
- mpox 2022 (`data/reference/mpox-2022-first-cases.json`): WHO's validated daily series as republished by Our World in Data (`data/raw/owid-mpox.csv`, saved unedited; the reference records `url`, `accessed` and the CSV's `sha256`). Extraction: skip aggregate rows (`iso_code` starting `OWID_` or empty); per `iso_code` the first `date` with `total_cases > 0`; keep 2022-05-01 to 2022-12-31 (the multi-country clade IIb outbreak; later first cases in `excluded.afterWindow`); drop the 12 countries WHO listed in 2022 as having reported mpox before the outbreak (`excluded.endemic`); drop CHN, which cannot be split from Taiwan, Hong Kong and Macao (`excluded.aggregated`); keep the rest (100 rows; 8 territories the model lacks are skipped). `censoredAtStart: ["CAN"]` (the series floor); `knownDiscrepancies` for BRA, MEX, USA and ZAF (mixed report and onset dating, which affects how the score is read, not the score). Schema `{name, source, url, repo, licence, credit, accessed, sha256, use, heldOut: true, exposures, window: ["2022-05-01","2022-12-31"], origin: "GBR", month: 4, t0: "2022-04-01", originNote, variants: [{id: "nga", origin: "NGA", month: 3, t0: "2022-03-01", note}], fold, excluded: {endemic, aggregated: ["CHN"], afterWindow}, censoredAtStart, knownDiscrepancies, dates, notes}`.
- **Origins and start months** (fixed before any measurement, kept whatever they score): SARS from China in November (t0 2002-11-01; first known onset in Foshan, Guangdong, 16 November 2002), with the variant Hong Kong in February (t0 2003-02-01; the Metropole Hotel cluster), scored on the full set without CHN and HKG; mpox from the United Kingdom in April (t0 2022-04-01; the first country to confirm a case of the outbreak), with the variant Nigeria in March (t0 2022-03-01; the lineage's ancestral route; Nigeria is endemic, so never scored). The instrument is the COVID/H1N1 one, unchanged: there is no per-outbreak strain.
- **Instrument origin regions** (pre-registered; `ORIGIN_UNITS`, a frozen export: `{covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180"}`; Appendix A7). With regions on, a split origin is seeded in the region whose units include the documented first-case unit: COVID (`covid.*`, `micro.ranks`, `observe.covid`) Hubei (Wuhan), from WHO Situation Report 1; H1N1 (`h1n1.*`, `observe.h1n1`) Veracruz (La Gloria; Fraser et al. 2009); SARS (`heldout.sarsMap`, `heldout.sarsFull`) Guangdong (Foshan); the mpox Nigeria variant, which documents no sub-national place, `{region: 0}` explicitly; Hong Kong and the United Kingdom are one pool. The harness finds the region through `data/regions.json` and `world.rId` and passes `{region}` only when the run has regions; with regions off it seeds the country. Every other instrument that seeds "a country" uses the default region (Appendix A8).
- The COVID and H1N1 references carry `fold`, `datesFull` (every country unfolded, the small countries included), `dateSourceFull` and `notesFull`; their `dates` stay byte-identical (D-7d).

**The exposure procedure.** Every computation or read of a held-out score is logged as an entry `{stage, date: "YYYY-MM-DD", configs: [string], files: [string], note}` in both references' `exposures`, written by a script that prints nothing else. Every file in `tools/` that stores `heldout.*` rows is named in some entry's `files` (D-6c). A standing entry "Test suite (npm test)" covers the 2-seed held-out rows that tests compute in memory without printing them. A read of a file that prints held-out rows (`SPEC-HISTORY.md`, the README's results sections, a harness output, the built page) is an exposure to log. `dataHashes()` excludes the growing `exposures` arrays, so logging does not unfreeze the data. The log lists, among others, the package-3 design prototype, the package-3 and package-4 measurements and their repeats, the package-4 design reads and the origin-rule entry, and the package-5 plan's reads (Appendix A6 keeps the list of logged files current).

**The ladder** (`--ladder`, `--json` writes `tools/heldout-ladder.json` = `{stages: [{name, rows}], generatedAt, frozen: {files: {path: sha256}, zdataSha256, simSha256}}`): the COVID, H1N1 and held-out rows on three stages: "v5" (`--baseline-v5`), "regions off" (the current engine with `{regions: false}`) and "+ regions" (with the origin rule). Stages "v5" and "regions off" must agree on every arrival row (a difference is a bug; the harness exits non-zero). `frozen.files` covers `data/countries.json`, `airports.json`, `borders.json`, `climate.json`, `sea.json`, `countries-110m.json`, `regions.json` and the four arrival references (the held-out ones without `exposures`) (`dataHashes`, `DATA_FILES`). The ladder of the package-4 engine stands for package 5, which changed no result.

### 7.6 The smoke test

`node tools/smoke.mjs` (`npm run smoke`; build first) drives `dist/preview.html` in Google Chrome (`/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` by default, launched with `--no-first-run`, `--no-default-browser-check` and `--hide-scrollbars`) through `puppeteer-core`. It prints one PASS or FAIL line per check, saves screenshots, and exits non-zero on any failure. Options: `--shots DIR` (screenshots to DIR; the default `shots/`), `--no-shots`, `--url URL` (another page), `--chrome PATH`, `--headful`, `--help`, `--fog-only` (the U6 checks, U7-12 and U7-13), and the speed mode `--futures N [--compare <dist of the baseline>]` (§7.7). It closes the browser and leaves no process behind.

It covers (195 checks before package 5; U5-1 and U5-2 since):
- the demo (sim day ≥ `DEMO.startDay`, 176 `path.country` with Antarctica not drawn, countries tinted on the first frame, a non-empty headline, tiles, dispatches, `body.is-demo` and the banner, the exact title, the day label, autoplay, the day advancing), fonts (Archivo and Newsreader loaded) and CDN loading, with no console or page errors and no failed request;
- no horizontal overflow at 1440, 1024, 390, 360 and 320 px, and a clear masthead on small phones; light and dark themes; reduced motion (no autoplay, Play focused);
- a scenario code in the URL hash, through to a contained end card;
- the interaction script: the country panel; starting an outbreak (the panel and the setup form then follow the strain on screen); the setup drawer and its shortcuts; scenario codes (invalid, then loaded, both announced in `#code-status`; Z1 and Z2 codes in the hash and the drawer; Load or Enter shows a Z1 code back as Z2); Start outbreak (the drawer closes, focus moves to Play); a response slider with its ghost line and intervention dispatch; scrubbing and orders on the timeline; search; ground flights and seal borders; the table view; the theme toggle; help (the "About the data" credits and the dialog's name); the "Was it luck?" futures before and after;
- focus handling: Play after a new run, panel close on desktop, table rows while playing, the phone bottom sheet (Tab stays inside, Esc returns), the "Final edition" pill on tablet;
- the end card at every width, with the right last row for each outcome; a finished run's timeline (the domain fitted to the run and to any ghost line that ran longer, and back to 365 on Replay; right-end labels never overlapping each other, the axis ticks or the chart's edges);
- running text that names countries with their article;
- zombie flights on the demo's paused first frame (still arcs ending in their marks, one dispatch per landing with no country named twice that day, grouped lines keeping "the" with its country, the "arrived as zombies" note in the tooltip and panel), and a Sprinter run where most arcs carry zombies;
- realism package 2: the cordons slider (three labelled steps, a ghost line; stepping down from Nationwide labels the ghost "With nationwide cordons kept"); at the demo's end a fallen country's panel showing "In hiding" (the why-text's head count matching the row while scrubbing a country that fell before the run's last day, viewed at `min(fall day + 5, last day − 1)`), the hidden band inside the humans area, and an end card whose "still hold out in N countries" counts only the standing countries' people;
- **U-2** dots: 27 `circle.point` elements, none with pointer events and no `circle.point-hit`; at 1,000 and 1,440 px hovering Hong Kong's exact dot centre shows Hong Kong's tooltip with its chip, Macao's shows Macao's, Qatar's polygon centroid shows Qatar, Bahrain's centre shows Bahrain, and clicking Singapore's centre opens its panel; at the world view every dot centre lies inside the plate at 320, 375, 1,000 and 1,440 px; in the humans mode dots carry a `hum-*` class;
- **U-3** counts: the tile reads "… / 175" and its sub-line "… of 202 reached · world falls at 88 of 175"; the standfirst reads 202; the table has `inhabitedCount` rows; the leaderboard lists no country under 1M people and its footer says so;
- **U-4** Denying and sea: a scenario code shows a "Denying" chip on a known day with the dash-dot `.is-denying` outline, gone on the day of its announcement (and, when the country sealed its borders on its neighbours' news, a why-text that says so); another shows a sea arc that starts at the route's port and the "by boat from …"/"by ferry from …" first-case line; Malta (sea routes only) shows "Borders: Open";
- **U-5** the guide: it opens from the masthead, from help and with `G`; Esc closes it and focus returns to the opener; every `.gv` span's text equals its formatted engine, ZDATA or derived value (recomputed from `ZSim` and `ZDATA`); the TOC buttons do not change `location.hash`; no horizontal scroll at 320 px; light and dark; the realism tables are rendered; with a hand-made stale `ZREALISM` the stale line shows;
- **U-6** the existing checks still pass: the demo's dispatch texts (updated when the demo seed changes), no console errors, performance (one animation frame per screen refresh, no long tasks while the futures run, no playback in a hidden tab);
- **U4-2** region dots: every split country's dots visible when zoomed (`world.nR` less those under 1 px), none in the plain world view at 375 px, only the selected country's at 375 px; at the default view and each chip zoom, at 1,440, 1,280 and 375 px, no two visible region dots overlap by more than half the smaller radius and none lies outside its country's plate; Brazil's dots counted at the South America chip; Qatar's, Switzerland's and Hong Kong's U-2 checks still pass;
- **U4-3** at 1,440 px hovering a Russian region dot shows its tooltip and clicking it opens Russia's panel with the row highlighted; at 375 px a tap on a region dot opens its country's panel;
- **U4-4** the Regions list (the walking row included, the rows' zombies summing to the national count), the "Start in" select ("Busiest airport: São Paulo") and a Z3 code that replays from its region;
- **U4-5** the guide's region numbers equal the engine's; the GHS-POP credit is present; no horizontal scroll at 320 px; the "Where it starts", "Abroad" and timing wording (the step's words, "measurably", the target sentence; never a pooled slope next to "per tenfold area");
- **U4-6** the demo texts updated and no console errors; **U4-7** wording: the chips' group label is "Zoom to continent", and every visible text node and `aria-label` matching `/\bregions?\b/i` lies inside a `[data-regional]` element, with Brazil's panel open and with the guide open;
- **U4-8** odds: at 1,440 px the buttons read "Run 10 futures"; from a Lurker run in Brazil the futures finish in under 5 s the first time and under 3 s the second (a local machine), and give the same counts as 10 `runHeadless` calls with the same seeds;
- the approved items: a United States Sprinter start from the setup seeds the busiest airport's region ("Busiest airport: {Region}" first in "Start in", a Z2 code, the outbreak event, the crosshair, the Regions list and the panel line) and the setup keeps that region after the run starts; at the Asia zoom every arc into a split country ends at the dot of the region holding its arrival airport;
- **U5-1** a "Near limit" pill shows exactly on the bundled rows with `near.warn`, never on a failing row; **U5-2** the guide's tail row says 72 seeds (both pass only on a build from a scores file with `near` fields and the 72-seed tail);
- **U6-1 … U6-10**, fog of war (§5.9), last and in a browser context of their own so that every check above runs with fog off: U6-1 the toggle (button, checkbox and `F` agree, `F` with a modifier does nothing, off by default, `zed.fog` persists, code and hash unchanged); U6-2 no fog element with fog off, and one history hash and `#code-input` at day 60 with fog on, off and with no observer (the futures still match `runHeadless`); U6-3 the map (silent countries `st-0` with no truth outline, stages from `obs.view(d)`, `.fog-nodata`, dots, the "No data" key); U6-4 tiles, tooltip, panel, table and the empty state; U6-5 dispatches, markers, headline, `#live` and `#cp-regions-news` hold only visible events; U6-6 the reveal at a fallen and at a contained end equals `obs.reveal()`, "Show the true map", truth areas and ghosts only at the end, reduced motion, fog switched off before the end, never on; U6-7 1,440, 390, 375 and 320 px, the 44 px toggle, the bottom-sheet reveal, both themes; U6-8 the guide's sub-section by its selector (`.gv` values, the surveillance line, section 9's line) and U-6's frame and long-task checks with fog on, toggling included; U6-9 the leak scan (guide closed: no true-only figure in visible text, titles, aria-labels, aria-valuetexts or tooltips, on a Lurker before any announcement and on the demo; strings under 3 characters skipped and listed); U6-10 an observer throwing from `sample()` on day 10 changes nothing a fog-off visitor sees, playback goes on, the controls are disabled with their title and fog falls back to the truth. U-5's `.gv` check covers `OFFICIAL.*` and `derived.obs*`;
- **U7-1 … U7-13**, the route (§5.6, §5.9), against the engine's `source`, `firstDay` and `via` or the outcome's chain (U7-3 to U7-12 also fail on their pages' errors). In each end-card check (desktop, phone, hash): U7-1 the heading is "Last country reached: {bare name}" or "Where it began", never "How it reached"; U7-2 one `#ec-chain > li` per step, each one `button.chain-link[data-key]` matching its key, "{name} · D{day}", glyph and sr-only prefix. On `Z2-GBR-6-I02130A2045102` at 1,440×900, at its end: U7-3 every country opened by `ZedDebug.select`: a reached one shows the walk (links, then the current step; days never fall), patient zero, unreached and uninhabited ones none, the last reached equals `#ec-chain`; all five glyphs, a point and a split country seen; U7-4 the deepest route absent on day f−1 ("Not reached by day f−1") and shown on day f; sampled days and countries show a route exactly when reached; ← from a focused chip past f leaves focus on `#cp-name`; U7-5 a click on panel chip 0 opens patient zero (focus `#cp-name`), on a middle chip a country with the prefix route (focus on its last button); U7-6 at 1,440×900, 1,280×800 and 1,024×768 a click on a middle end-card chip opens its country with the card shown, the chip focused and the chip, the panel's top and all of `#cp-name` in the window; Enter on a Tab-reached chip and Space on a panel chip open theirs; at 1,440 Enter walks the panel chips up to patient zero and Esc returns focus to the end-card chip. U7-7 live: a country first reached on day fy ≥ 2 has no route on day fy−1 and has it 350 ms after day fy without a new selection; a focused chip keeps focus over 3+ panel updates; U7-8 a last country taking "the" (bare in the heading) and a one-country chain ("Where it began", one chip button), each asserted; U7-9 a phone on a 7-step route: `.chain-link` ≥ 44 px in sheet and card, no sideways overflow at 390, 375 and 320 px, a tapped route chip opens its country; U7-10 a tapped end-card chip swaps the card for the sheet (focus `#cp-close`), Esc brings it back (focus `#ec-close`); U7-11 at 1,024 px the route box in column 1 between `#cp-origin` and `#cp-chart`, clear of `#cp-why`; in fog `#cp-asof` of a reporting country, its text U6-4's, between the stats and the origin line (demo and a normal run). With the fog checks, on the demo at day 60, for the most populous silent and announced countries (no small country, not patient zero, 2+ steps): U7-12 neither has a route live or scrubbed, nor the silent one at the end or once fog returns; `setFog(false)` and "Show the true map" show the walk; pressing the latter again, or F from a focused chip (focus to `#cp-name`), empties it; end-card chips are buttons opening a panel with no route; a closed panel keeps none; U7-13 while silent, its panel's text outside `[data-regional]`, titles, aria-labels and aria-valuetexts hold no `.chain-step`, "· D<n>" or earlier step's name (longest names first; its own not checked);
- **U8-1, U8-2, U8-3**, package 8's polish (§5.6, §5.9), after the route checks, their fog pages in a browser context of their own; each fails on its pages' errors. U8-1 in fog on `Z2-GBR-6-I02130A2045102` at day 60, at 1,024×800, 1,440×900 and 390 px: the most populous reached but unannounced and unreached countries (no small country, not patient zero) show an empty `#cp-asof` and the origin line "No reported cases"; patient zero, viewed the day before its announcement, an empty `#cp-asof` and "Patient zero began here. No reported cases yet."; the most populous announced country its as-of line (U6-4's) and "First reported on day …"; at 1,440 the silent country's tooltip still reads "No reported cases". U8-2 at that code's end: fog off, the middle chip clicked from the window's top and by mouse 10 px above the window's bottom, at 1,024×600, 900×600, 700×600, 844×390, 1,024×768 (the panel's bottom in the window too) and 1,100×600 (desktop's branch), and 1,024×700's last chip; at 1,024×600 also under reduced motion and by Enter: its country's panel open, the card shown, the chip focused, the chip and `#cp-name` in the window; in fog the same at 1,024×768 and 1,024×600, and at 844×390 all but `#cp-name`. U8-3 in fog at 1,440×900: after "Show the true map", Replay and then New seed each leave the hidden card empty (§5.6's fields; no `.chain-link`; `#ec-reveal` hidden, unpressed); the replay's card equals the first run's; on the new seed's run, grounding patient zero's flights on day 20 brings a ghost, the end a whole card and a `#resp-result`, which Replay empties;
- **U9-1, U9-2**, package 9: U9-1 on `Z2-GBR-1-75562253245102` `#cp-basis` equals the latest `lockdown` event's `basis` with fog off (tablet and phone too), words only in fog, nothing before an order; U9-2 the guide's package-9 lines (§5.8) with `ZSim`'s values. The fog leak scan covers `basis`;
- the notice shown when a CDN library is blocked.

A run counts 286 or 287 checks (284 or 285 before package 9, 281 or 282 before package 8, 264 or 265 before package 7): the desktop check that the end card's last stand names the region and its country runs only when that run's real-time desktop outbreak ends with a last stand (the condition is the plan commit's).

### 7.7 Performance budget and measurement

**Budgets** (restating one is the user's decision):
- a 730-day run with full history: target < 300 ms per preset (the harness's `perf.*`, median of 5, quiet machine), hard limit 1000 ms; test 12 asserts < 1000 ms and `runHeadless` < 300 ms (§7.2);
- the Odds panel's futures (10 with regions, 20 without, 8 on phones; Appendix A13): without freezing the page, under 3 s on a laptop once the page has warmed up and under 5 s the first time; `perf.futures` < 3000 ms of engine time in Node; U4-8 times both batches in a page;
- `createWorld` < 40 ms (35–36 ms cold before package 5; a change may not add work to it);
- the page < 2 MB (§4.2); `window.ZREALISM` < 16 KB.
- the observer (package 6): self-time ≤ 3% of the run's engine time and ≤ 5 ms per 730-day full-history run per preset (Brazil, seed 1; the median of the bench's rounds, the largest round reported), timed around each `sample()` against each `step(1)`, the paired wall-time difference a cross-check (above 5% reported to the user); the live path ≤ 1.03 × the plain run; ≤ 1.5 MB per simulation; the page ≤ 1,200,000 bytes; fog on at speed 3, one frame per refresh and no long task, toggling included (U6-8). Test 12, `runHeadless` and the futures run no observer.
- Before package 5, on a quiet Apple M4: Lurker's full-history run 266.9–276 ms (the slowest preset; Shambler about 180, Sprinter 60–99, Revenant about 165); 10 Lurker futures about 2.6 s of engine time; in a fresh browser page 4.25–4.70 s the first time and 2.73–2.78 s after. Memory: region history about 1.6 MB per sim at 730 days; transit and region state about 0.3 MB.

**The paired bench** (`tools/bench.mjs [--a tools/baseline-v6/sim.js] [--b src/sim.js] [--self] [--rounds 15] [--warmup 3] [--cold N] [--json <file>] [--only full,headless,futures,official] [--session] [--quiet]`; Appendix A18): A (`tools/baseline-v6/sim.js`) and B (`src/sim.js`) load in one process, each with its own world from the same ZDATA (hash checked); W = 3 warm-up rounds, then R = 15 measured rounds, each running for each preset in `PRESET_ORDER` (i) the test-12 full-history run (`createSim(world, P(id), 1)`, `seedOutbreak("076", 5)`, `step(730)`) and (ii) `runHeadless(world, P(id), 1, "076")`, and once (iii) the 10 Lurker futures; A and B alternate within a round (A then B in odd rounds, B then A in even rounds), timed with `performance.now()`. Per workload it reports A's and B's medians, the per-round paired ratio B/A (median and IQR) and the speed-up 1 − median ratio. `--json` writes the numbers; `--cold N` spawns N fresh `node` children per engine, one at a time, alternating A and B, each building the world, running the demo to its `startDay`, then timing the first future, the first batch and the second batch (children are awaited; none is left running), with `createWorld` timed cold there and warm in the parent; `--self` runs B as a byte-identical copy of A at another path, the **A-against-A gate**: a session counts only when every workload's median paired ratio in its `--self` run is within 0.97–1.03. `--session` runs one quiet-machine session in one command (the load record at both ends, the `--self` gate, the A/B bench, and whether the session counts); `--child` with `--engine` and `--zdata` is the internal mode of a cold child; `--quiet` drops the progress log. `--only official` times each preset's full-history run from Brazil to its outcome alone (A) and with an observer sampled each day (B), alternating: the rows give the paired ratio (the cross-check, inside the gate) and the self-time against the engine time; run it as `--a tools/baseline-v7/sim.js --only official --session`.
- **The page** (`node tools/smoke.mjs --futures 10 [--compare <dist>]`): 10 pairs of fresh headless-Chrome pages, the candidate page and a page built from the v6 engine (built by `build({root, outFile})` on a scratch copy of the repository outside it, with `tools/baseline-v6/sim.js` as `src/sim.js` and `src/official.js` copied), the order within a pair alternating, each following U4-8's steps; it reports each page's two batch times and each pair's ratios, and with `--compare` checks that each future's result (outcome type and `humansLeftFrac`) is identical between the two pages of a pair.
- **A quiet machine.** At the start and end of a session, record `os.loadavg()` and the ten busiest processes from the **second** sample of `top -l 2 -n 10 -o cpu -stats pid,cpu,command` (the first sample, and `ps`'s %cpu, do not show current load), excluding the measuring process tree. A session counts when the 1-minute load average is ≤ 3.0 at both ends, no other process takes more than 5% CPU in either second sample, and the A-against-A gate passes. Final numbers come from two counting sessions at least 10 minutes apart, the worse one used. Fallback: after 3 attempts at least 10 minutes apart that fail the load part, the next session whose gate passes counts, its paired ratios decide, the absolute page floors are reported but do not decide, and the load figures are stated. The gate is never waived. Timing comparisons are always paired A/B in the same process; never compare numbers from different sessions.
- Package 5's speed goals are in Appendix A18 and its results, with a profile of the final engine, in Appendix A21.

### 7.8 The spec completeness check

`node tools/spec-check.mjs` (and test S-1 in `test/spec.test.mjs`) checks this file against the code, the data and the history; each item fails with a list of what is missing:
1. Every key of `ZSim.CONSTANTS` appears in §2.3's constants table, and every key of `ZOfficial.CONSTANTS` in §2.13's (a row may name several keys, values in the same order), with its exact current value.
2. Every `PARAM_META` key, every `DEFAULT_PARAMS` key (hidden hooks included) and every `PRESETS` id with each of its parameter values appear (§2.3, §2.4).
3. Every non-hidden row id of `REALISM_FILE` (rows with a target, report rows and the six `heldout.*` ids; ids only) appears in §7.4 or §7.5, and every target string appears in §7.4.
4. Every file in `data/` and `data/reference/`, every `tools/*.mjs`, `tools/regions/*`, `tools/climate/*`, `test/*.mjs`, `src/*` and `build.mjs` appears in §0.2's file table.
5. Every source and licence appears in §4.3: the sources and licences named in the README's "Data sources and licences" table and in the `source`, `sources`, `licence` and `about` fields of the non-held-out data files (matched against a fixed list of source names and licence ids kept in the tool, plus every `sources[].name` verbatim); the two held-out references are checked through the README's table only, and their files are not opened.
6. Every decision record listed in the tool (A1–A19, A25–A33) has a heading in Appendix A.
7. Every heading of the pre-consolidation spec (from `git show <commit>:SPEC.md`) has a row in Appendix C (read from `SPEC-MAP.md`), and every target in Appendix C exists as a heading in this file or in `SPEC-HISTORY.md`.
8. Every SPEC citation in a maintained file (§7.8.1) resolves to a heading of this file, or of `SPEC-HISTORY.md` when it is prefixed so; every entry of `tools/spec-cite-ledger.json` points to a mapped target (one of the targets of Appendix C, read from `SPEC-MAP.md`, for the longest old number it maps, or the same number prefixed `SPEC-HISTORY`), and the file still carries that citation at that place. A citation is `§` and a number (each `§` of a list or a range); so that none escapes, the end of a range written without its own `§` (`§a.b-c.d`), SPEC cited without `§` (`SPEC a.b`, `SPEC section a.b`) and an appendix (`Appendix A3`, `Appendix B`, `Appendix B.1`, resolved against this file's appendix headings) are read as citations too. Exempt: exactly the 20 citations of Appendix A22; an exemption that matches none fails the item.
9. Every event type that `src/sim.js` emits (every `_emit("…"` literal) appears in §2.9.
10. Every `ZSim` member and every public `Sim.prototype` method appears in §3, and every `ZOfficial` member and public observer method in §3.8.
11. Every test id (the leading token of each test title, such as `P4-0`, `R1`, `ENG-3/4`, `D-6c`, `H-5`, `P5-1`) and every smoke check id (`U-5`, `U4-8`, `U5-1`, …) appears in §7.
12. Every item of the old known-limits list and of the README's "Choices still open" appears in Appendix B (a fixed keyword list kept in the tool).
13. This file's size is reported, with the 335 KB target and `SPEC-MAP.md`'s size; there is no ceiling, and the item never fails on size (Appendix A33).
14. Every normative unit of the pre-consolidation spec has a disposition in `tools/spec-ledger.json`; every `current` and `superseded` target exists as a heading of this file or a decision record of Appendix A; the ledger carries the reviewer's sign-off.
15. This file and `SPEC-MAP.md` hold no held-out value: no `display` string of a held-out row of `REALISM_FILE` or of `tools/realism-v6.json` appears in either (a failure prints only the row id, never the value).
16. Every `package.json` script, and every command-line flag of `build.mjs` and of each `tools/*.mjs` (each `--flag` string literal), appears in this file or `SPEC-MAP.md`.
17. `SPEC-HISTORY.md`, after its header, is byte-identical to `git show <commit>:SPEC.md`.

`<commit>` is the pre-consolidation commit, read from the history file's header. Options: `--json` (the item results), `--item N` (one item), `--extract <commit>` (print the normative units of that commit's spec, below; with `--json` as data), `--show <unit id>` (one unit's text), `--list <old section>` (the units of a section with their dispositions; reading them reads the history, so it is an exposure, §7.5).

**The rule ledger** (`tools/spec-ledger.json`). The extraction is mechanical: it reads `git show <commit>:SPEC.md` (all of old §0–§13) and cuts it into units: each table row (not header or separator rows), each list item (with its continuation lines), and each prose sentence (split after `.`, `!` or `?` followed by a space and a capital letter, a backtick, `(`, `*` or `"`); fenced code and headings are skipped. A unit is **normative** when it matches, case-insensitively, `must`, `never`, `only`, `exactly`, `always`, `at least`, `at most`, `no more than`, `no fewer than`, `required`, `may not` or `cannot`; or contains `≤`, `≥`, `<` or `>`; or a number followed by a unit (`%`, `ms`, `s`, `KB`, `MB`, `byte(s)`, `day(s)`, `seed(s)`, `run(s)`, `px`, `km`, `×`). Each unit's id is its old section number and an 8-character sha256 prefix of its text with whitespace collapsed (a repeated text adds `-2`, `-3`). Every normative unit has exactly one disposition: `current <new §>` (the rule is stated in that section of this file), `superseded <new § or decision id>` (a later rule replaced it, and the target states the rule that holds now) or `history <reason>` (a record, not a rule: a measurement, a design alternative, a review note); a `history` disposition may be given to a whole old section by its heading. A reviewer other than the ledger's author reads every `superseded` and `history` unit and a seeded random sample of 100 `current` units against their targets, the author fixes what the reviewer finds, and the reviewer records the sign-off in the ledger (reviewer, date, the counts read, the findings fixed). Unit texts are not stored in the ledger (only their ids, sections and line numbers), so the ledger holds no held-out value. Once signed it stays frozen (A28): a record of package 5's consolidation, not a live index, so rules added since (package 6's among them) are not in it.

#### 7.8.1 Citations

`tools/spec-cite.mjs` rewrites SPEC citations in the **maintained files** — `src/*.js`, `src/*.css`, `src/index.html`, `build.mjs`, `tools/*.mjs` (not the baselines), `tools/regions/*.mjs` and `*.py`, `tools/climate/*.mjs`, `test/*.mjs` and `README.md` — from the section map (Appendix C, in `SPEC-MAP.md`).
- **Forms:** `SPEC §x`, `SPEC.md §x`, a bare `§x` (in these files § always means SPEC), lists (`§10.2.1, §10.3.1`), ranges (`§12.3.7–§12.3.8`) and suffixed forms (`§12.11 step 9`). The longest old number that matches wins. The tool also lists the forms it does not rewrite and item 8 reads as citations (a range end without its own `§`, SPEC cited without `§`); they are written with `§` first.
- **Kinds:** a citation into history becomes `SPEC-HISTORY §x` (same number; it replaces a `SPEC` or `SPEC.md` prefix); a citation with one other target is rewritten to it, keeping a `SPEC` or `SPEC.md` prefix (`SPEC §2.2.1`, `SPEC Appendix A1`); every citation whose map target is not the same number is rewritten, old §0–§8 included; `§7 test N`, `§7 tests …`, `§7 set`, `§7 band(s)` (the numbered tests, the set and the bands keep their names, §2.12) and `§3.1` stay as written. A citation whose old section splits across new ones is listed for a manual choice made by reading the comment.
- **Choices** (`--choices <file.json>`): an object `{"<file>:<line>:§<old>": "<choice>"}` (`"<file>:<line>:<col>:§<old>"` when one line cites the same old number twice). A choice is one of the citation's mapped targets as the report writes them (`§2.8.2`, `Appendix A3`), `SPEC-HISTORY §<old>`, or `keep`. It may also be given for a citation the map would rewrite by itself, where reading it shows that it cites what is history only (a record or a measurement), that its suffix (`item 4`, `thin margin 3`) numbers something only the history has, or (`keep`) that it already cites this file's numbering (a tool or test written for it). **Exempt** (Appendix A22): 16 citations inside tool strings that frozen data files carry (`keep` in step 3a) and the 4 in the two hash-pinned region scripts. Any other choice, or one that matches no citation, is refused and nothing is written; a manual citation without a choice is left as written and listed.
- Strings a user or the harness sees change only where the target differs, and a test that matches a rewritten string is updated with it.
- **Output:** the tool prints a ledger (file, line, old → new) and counts per file and saves it as `tools/spec-cite-ledger.json` (each entry: file, line, the old number, the text it replaced, the new citation without its SPEC prefix, and its kind, with ", chosen" for a choice). By default it only reports (`--json` prints the same as JSON); `--write` applies the rewrite. The rewrite runs once: `--write` refuses while the ledger exists, because a second run would read the new numbers as old ones (`--force` only on files restored to their state before it).
- **Never edited:** files frozen or measured before package 5 (`tools/baseline-v2…v6/`, `data/**`, `tools/regions/curation.json`, `tools/realism-v*.json` up to v6, `tools/regions-v5.json`, `tools/heldout-ladder.json`) and the held-out references; their old numbers resolve through Appendix C, which is permanent.

---
## 8. Acceptance checklist (reviewers)

**Build and contract:**
- [ ] `npm run build` produces `dist/index.html` and `dist/preview.html`, prints "fresh" for `REALISM_FILE`, and the page is under 2 MB; `npm test` passes (every test, then test 12); `node tools/smoke.mjs` passes every check; `node tools/spec-check.mjs` passes all 17 items.
- [ ] The only external requests are the two pinned CDN scripts and Google Fonts. There is no fetch or XHR.
- [ ] The title is exactly "Zed Atlas". There are no `alert`/`confirm`/`prompt`/`print` calls and no downloads.
- [ ] No data file changed except through its pipeline (or a held-out reference's `exposures`), and every frozen file (§0.3) keeps its sha256.

**First load:**
- [ ] The first paint shows the demo mid-outbreak: tinted countries, arcs, a headline and dispatches.
- [ ] The demo autoplays; under reduced motion it is paused.
- [ ] The banner tells the user how to start their own outbreak.
- [ ] A user can start an outbreak from a map click (panel → its start button) and from setup in at most 2 clicks.

**Simulation behaviour:**
- [ ] Presets feel different. Sprinter usually ends in "The world fell" within about 6 months. Lurker spreads before anyone detects it. Shambler is often contained. Revenant grinds slowly.
- [ ] Moving a response slider mid-run creates a ghost line and an intervention diamond, and the dispatch feed logs it.
- [ ] "Ground flights" and "Seal borders" in the country panel work and show on the map (slashed airport rings, dashed outline).
- [ ] Scrubbing back to any day updates the map, tiles, panel and feed consistently; "Back to live" returns.
- [ ] The end card appears for every outcome type, with a correct summary and a spread chain headed by the last country reached, whose steps open their countries.
- [ ] Odds runs its futures (10 on an engine with regions, 20 without; 8 on phones) without freezing the page, under 3 s on a laptop once the page has warmed up, and under 5 s the first time.
- [ ] Same seed and settings replay identically (Replay button, scenario code).

**Visual and accessibility:**
- [ ] Light and dark themes both follow the system and the toggle. There is no hard-coded colour in app.js, and the canvas recolours when the theme changes.
- [ ] At 375–400 px: no horizontal page scroll, 16 px gutters, the docking transport, bottom-sheet panels, 44 px touch targets, and the map remains usable through the continent chips and search.
- [ ] Every control is reachable by keyboard, focus is visible, shortcuts work, and the scrubber is operable by keyboard with meaningful `aria-valuetext`.
- [ ] All numbers use tabular figures. Fonts are Archivo and Newsreader only. There are no emoji, no purple gradients and no acid green.
- [ ] Under `prefers-reduced-motion` nothing animates; static arcs and rings stand in.
- [ ] At speed 3, frame time stays smooth: the DOM is touched only on class changes, and arcs are capped.

**Realism and integrity:**
- [ ] Every row with a target in the harness passes (34 of 34; 32 since package 9, as A32 allows), and the README's near-limit line matches the scores file.
- [ ] The held-out rows were computed once, after the freeze, and logged; nothing was tuned on them; this file holds no held-out value.
- [ ] No background process is left after a build, test, smoke or bench run (check with `ps -A -o pid,command`; kill by PID).
- [ ] Package 5's own acceptance list is SPEC-HISTORY §13.6.4; its decisions are Appendix A15–A19 and its results Appendix A21.

**Fog of war (package 6):**
- [ ] Off by default; with fog off every surface is unchanged; switching never changes the outbreak, a scenario code or the URL hash (U6-1, U6-2).
- [ ] `src/sim.js` equals `tools/baseline-v8/sim.js` (v7 until package 9), and both observer identity runs (§7.3, with `--hook ownFigures=false` since package 9) are identical with no invariant violation.
- [ ] No true-only figure shows before the end (U6-9); the reveal matches `obs.reveal()` (U6-6); an observer fault reaches no fog-off visitor (U6-10).
- [ ] Package 6's acceptance list is section 11 of `docs/package-6-plan.md`; its decisions are Appendix A25–A28.

**Route (package 7):**
- [ ] Every reached country's panel but patient zero's shows its route, whose steps open their countries, as the end card's do; in fog, none until the true map (U7-1 to U7-13).
- [ ] Package 7's acceptance list is section 7 of `docs/package-7-plan.md`; its decisions are Appendix A29.

**Polish (package 8):**
- [ ] In fog no as-of line without a report; an end-card chip clicked on a tablet stays in the window; a new run empties the hidden end card and response result; the domain check fits ghost lines that ran longer (U8-1 to U8-3).
- [ ] Package 8's acceptance list is section 7 of `docs/package-8-plan.md`; its decisions are Appendix A31.

**Own figures (package 9):**
- [ ] P9-0 to P9-6, U9-1 and U9-2 pass; package 9's acceptance list is section 12 of `docs/package-9-plan.md`; its decisions are Appendix A32.

---

## Appendix A. Decision records

Each record gives the decision, who made it and when, what it changed, the evidence in brief, whether it was made after a failure was seen, and where the full record is in the history. Held-out results are never quoted here.

### A1. D1: the regions' timing target moves to the added delay (option a)

- **Decided** by the user on 2026-10-09 (approved item 1 of 4). **After a failure:** yes: the pre-registered target had failed on the prototype and on the built engine before the decision.
- **Decision.** The pre-registered target, the Theil–Sen slope of the paired added delay on log10(area) within the split countries ≥ 15 days per tenfold area (`regions.timingOff`, `regions.timingOn`), stays as report rows that say it failed. The target moves to the added delay itself: `regions.timingStepOff` and `regions.timingStepOn` ≥ 15 days (`TIMING_TARGET = "step"`). Options (b) (a new coupling and design round) and (c) (ship the slope rows failing) were not taken.
- **Evidence.** Regions add a near-constant delay to every split country rather than one that grows with area, largely because half-loss needs a hop beyond the first region: on the re-calibrated engine the added delay is 17.0 [16.0, 22.0] days with responses off (24 of 32 split countries gain ≥ 15) and 23.0 [21.0, 38.0] with them on (24 of 25), while the slopes are 4.2 [0.0, 8.8] and 9.5 [−0.6, 39.0] days per tenfold area; the slope stayed at 5.7–6.1 and 10.1–12.5 at every in-range setting of the four region levers. Seeded in region 0 the same engine gives steps of 17.5 and 29.0 days and slopes of 5.9 and 10.7: the decision does not depend on the seed region.
- **Changed:** `TIMING_TARGET`, the targets and statuses of the four timing rows; the README and the guide say the delay does not grow measurably with area within the split countries and that the pre-registered target failed. **History:** SPEC-HISTORY §12.5.3, §12.6.7, §12.17 item 1.

### A2. §7 test 8's surveillance check is judged on the §7 set

- **Decided** by the user on 2026-10-09 (approved item 2). **After a failure:** yes: the change was made after the 1 → 0 failure had been seen.
- **Decision.** The check (contained with surveillance ×4 ≥ contained with ×0.25) runs on the §7 set (the five patient zeros × seeds 1–6, 30 runs) instead of Brazil seeds 1–6. The military and travel-policy checks keep their definition.
- **Evidence.** On the package-4 engine Brazil's six seeds gave 1 → 0: seed 2 at ×0.25 dies out by itself on day 11 in São Paulo's discrete pool before anything travels, and surveillance ×4 contains none of the six; no lever of the calibration ladder moved either side. The lever works on larger sets: the §7 set gave 4 → 7 (4 → 8 on the re-calibrated engine), and 300 Brazil seeds (contained by day 120) 8 → 16.
- **History:** SPEC-HISTORY §7 (test 8's note), §12.6.7, §12.17 item 2.

### A3. A country-level patient zero starts in the region holding the country's busiest airport

- **Decided** by the user on 2026-10-09 (approved item 3). **After a failure:** no check failed; the package-4 final review had found that outbreaks from China and the United States changed sharply with regions (`regions.origins`).
- **Decision.** `world.rDefault[i]` (§2.2.6) is used by `seedOutbreak` without `opts.region`, `runHeadless`, `DEMO`, Z1 and Z2 codes and every instrument that seeds "a country"; explicit regions are unchanged. 15 of the 37 split countries changed their start (China → Guangdong and Hainan, the United States → the South Atlantic, India → Delhi and the Northwest, Mexico → the Valley of Mexico, Pakistan → Sindh, Saudi Arabia → Makkah, Iran → Tehran, Kazakhstan → Almaty, DR Congo → Kinshasa and Kongo Central, Sudan → Eastern Sudan, Chad → N'Djamena and the Southwest, Bolivia → Santa Cruz, Algeria → Algiers and Kabylie, Viet Nam → Ho Chi Minh City and the Mekong, Libya → Tripoli); Brazil and the demo stay in São Paulo.
- **Evidence.** China's region 0 (Henan and Shanxi) has no airport and no international border, so a Shambler outbreak there was contained in 10 of 15 runs (one pool 2); the mechanism is land exits (from Guangdong 10 of 15 first exports go overland to Hong Kong and Macao). The United States' region 0 (the Northeast) is cold in March (4.6 °C against 9.9 for the country). Airports are not the mechanism. After the fix China is within 13 points of one pool on every strain; a United States outbreak still differs (from the South Atlantic, which has no land border, Sprinter is contained in 20% of runs against 0% as one pool, Revenant in 87% against 40%). Four other rules (region 0; the most international departures; the busiest airport among regions with an international land border; the capital's region) were measured and none was better on every strain and country; the land-border rule would move the demo. The choice of rule stays open (Appendix B).
- **History:** SPEC-HISTORY §12.3.10, §12.12 item 4, §12.17 item 3 and "Final fix" issues 1 and 9.

### A4. International air routes attach to the regions that own their airports

- **Decided** by the user on 2026-10-09 (approved item 4). **After a failure:** no check failed; the final review had found the mismatch.
- **Decision.** Each air route touching a split country is split by airport group (§2.2.6, §2.8.2): departures leave from the regions owning the route's departure airports, arrivals land in the region owning its arrival airport, and the record names the airport pair used. A split country with no airport in any region uses population shares (added at the final fix; the shipped data never reach it).
- **Evidence.** Before, 413 of 879 air arrival records into split countries (47%) named an airport outside the landing region; after, none. Departure records outside the travellers' home region remain 2.5–7% (the `REG_AIR_MIX` catchment, an open choice, Appendix B). Uniform prevalence still gives the one-pool flows to 1e-9 (P4-5, P4-5b); the blocks cost about 34 ms per Lurker run, and the minor-route device keeps them inside the budget. Land, link and sea attachments had no mismatch.
- **History:** SPEC-HISTORY §12.3.7, §12.12 item 12, §12.17 item 4.

### A5. `REG_LOCK` 0.6: the re-calibration after the approved fixes

- **Decided** by the package-4 engine fixer under the calibration procedure (§2.12) in October 2026, and recorded with the approved items. **After a failure:** yes: with items 3 and 4 at the calibrated values the Sprinter tail failed (`tail.brazil` 5.10% against 1–5%; P2-2 failed with seeds 2 and 3 at 5.64% and 5.59%).
- **Decision.** `REG_LOCK` 0.5 → 0.6 (martial law's multiplier on bitten road movement between regions; range 0.3–1), the smallest step that passed the row and P2-2; 0.65 and 0.7 also passed. Earlier in package 4, `REG_WALK_KMD` 20 → 23 was the calibration's one change (only 21–23 passed the tail; 21 failed P2-2, 22 put Paraguay on its bound).
- **Evidence.** The ladder: `REG_WALK_KMD` 15–25 failed P2-2 at every value; `REG_OPEN_E` and `REG_AIR_MIX` at every value; `REG_LOCK` passed at 0.6, 0.65 and 0.7 only. At 0.6 the tail was 3.24% (seeds 1–3: 2.93, 2.86, 3.55%) and every §7 band and all 34 rows with a target passed. Like `REG_WALK_KMD` 23, the setting lands the per-seed coin flip of the tail inside the band; the 72-seed statistic (A15) replaced the 3- and 6-seed checks that this made fragile.
- **History:** SPEC-HISTORY §12.6.7, §12.17 ("Re-calibration").

### A6. The held-out rule and the exposure procedure

- **Decided** in package 3's design (2026-10-08), from the design review's first must-fix amendment, and extended in packages 4 and 5. **After a failure:** the design prototype had printed held-out rows in 12 of its 35 logged results while mechanisms were still changing; nothing was chosen by them.
- **Decision.** §7.5's rule: held-out rows are never targets, off by default, unreadable to tuning tools (the guard), labelled, reported at every measurement, frozen data before the measurement, every computation and read logged in both references' `exposures`. Package 5 adds that this file holds no held-out value, so reading it is never an exposure.
- **Files the log names** (current): `tools/realism-v4-full.json`, `tools/realism-v5.json`, `tools/realism-v6.json`, `tools/realism-v7.json`, `tools/heldout-ladder.json`, and the reads of `SPEC.md` (before the consolidation), the README's results sections, `dist/index.html` and `SPEC-HISTORY.md` recorded at each stage, including the package-5 plan's reads (step 1) and its single measurement (step 4.3).
- **History:** SPEC-HISTORY §11.2.1, §11.2.7, §11.14 item 1, §12.6.5–§12.6.6, §13.1, §13.6.3.

### A7. The instrument origin rule

- **Decided** by package 4's finaliser on 2026-10-09 (design review amendment 6), pre-registered before any held-out measurement on that engine and never revisited after one. **After a failure:** no.
- **Decision.** With regions on, an arrival-order instrument seeds its split origin in the region whose units hold the documented first-case unit (`ORIGIN_UNITS`: Hubei `CHN-1807`, Veracruz `MEX-2734`, Guangdong `CHN-1180`); the mpox Nigeria variant, with no documented place, `{region: 0}`. The rule applies identically to the held-out instruments and is logged in both references.
- **Evidence.** Region 0 would have seeded COVID and SARS in whatever China's most populous group happens to be, a fact of the grouping rather than of the outbreaks. On the prototype the rule gave COVID 0.790 and H1N1 0.731 against 0.792 and 0.743 from region 0 (calibration rows only).
- **History:** SPEC-HISTORY §12.5.1, §12.6.6, §12.14 item 6.

### A8. The isolated instrument follows the default region (flagged to the user)

- **Decided** at package 4's final fix (October 2026) and flagged to the user. **After a failure:** no.
- **Decision.** The isolated instrument seeds "a country", so it follows the default region of A3 rather than the "region 0" its pre-registered text named when region 0 was the default. Passing `{region: 0}` in the instrument restores the pre-registered wording; that choice is the user's (Appendix B).
- **Evidence.** Both sets of values were recorded: the shipped (default-region) values are the less favourable; seeded in region 0 the instrument gives steps of 17.5 and 29.0 days, slopes 5.9 and 10.7, and a holdout of 129 days, so every target passes either way.
- **History:** SPEC-HISTORY §12.5.3, §12.17 ("What each instrument seeds now", "Final fix" issue 2).

### A9. Second waves are report-only

- **Decided** by the user in October 2026 (option 1 of three). **After a failure:** yes: package 2's approved target "plateaus and second waves appear in some countries" was not met.
- **Decision.** The `waves.*` rows keep no target and their label ends "report only (decided)"; epidemic widths stay as information; no knob is tuned for waves; the guide lists the simplification. Option 2 (loosening the bands so fear can carve troughs) and option 3 (sub-national structure) were not taken then; package 4's regions later brought waves in split countries, still report-only.
- **Evidence.** As played there were 0 waves in 7,628 country-epidemics after package 2 (2 in 8,266 after package 3); every knob that made troughs broke a band or the tail target. After package 4, 72 in 1,565 split-country epidemics, almost all Sprinter.
- **History:** SPEC-HISTORY §10.8.4, §11.12.

### A10. The holdout definition is kept as pre-registered, with its day-730 sentinel

- **Decided** at package 4's final review (October 2026; definition unchanged, reporting extended). **After a failure:** the review had found that the target passes partly because a region never overrun counts as day 730.
- **Decision.** `regions.holdout` keeps its pre-registered definition (§7.4); its display and JSON give the sentinel count (`never`), the median over the runs in which every region is overrun (`allOverrun`) and the countries left out. Redefining the row is the user's decision (Appendix B).
- **Evidence.** On the shipped engine 8 of the 35 runs take Last from the sentinel (Saudi Arabia's Eastern Province, partly contained, 5; Algeria 2; India 1), and over the other 27 the median is 119 days, just under 120.
- **History:** SPEC-HISTORY §12.5.4, §12.16 issue 1, README "Choices still open".

### A11. Airport closures keep grounding domestic flights (amendment 16 declined)

- **Decided** in package 4's design review (October 2026). **After a failure:** the variant failed a band on the prototype.
- **Decision.** Policy closures, forced-closed overrides and collapse ground domestic flights as they ground international ones; the guide and the README say so (unlike 2020, when domestic flights mostly continued).
- **Evidence.** Domestic flights driven by fear, cordons and collapse only moved the Sprinter tail for Brazil to 5.62% (failing 1–5%) and Shambler's containment from 33.3% to 26.7%, with nothing to anchor a partial effect; the conflict rule puts the existing band first.
- **History:** SPEC-HISTORY §12.1, §12.12 item 9, §12.14 item 16.

### A12. No Web Worker

- **Decided** in package 4's design review (amendment 12) and kept in package 5. **After a failure:** no.
- **Decision.** The futures and runs stay on the page's main thread in slices; no Web Worker.
- **Evidence.** The artifact host runs the page in a sandboxed frame whose policy may refuse `blob:` workers, which would leave the slow path anyway.
- **History:** SPEC-HISTORY §12.14 item 12, §13.4.3.

### A13. Ten futures with regions, and the 5 s / 3 s budget

- **Decided** in package 4's design review (amendment 12) and amended at its final review (October 2026). **After a failure:** the first-click budget was restated after the final review measured about 4 s on the first click in a fresh page.
- **Decision.** The Odds panel runs 10 futures with regions (20 without, 8 on phones). §8's line became "under 3 s on a laptop once the page has warmed up, and under 5 s the first time"; `perf.futures` (< 3000 ms of engine time in Node) and U4-8 (both batches in a page) check it. An idle-time warm-up was measured (about 0.5 s gained for about 0.7 s of CPU) and not adopted.
- **Evidence.** 10 Lurker futures from Brazil took 2.4 s of engine time on the prototype (12 would take 2.8 s, too close once the page's slicing is added; 20, 4.7 s); in a fresh page the browser is still optimising the engine.
- **History:** SPEC-HISTORY §12.1, §12.9, §12.14 item 12, §12.16 issue 8.

### A14. How test 12 measures

- **Decided** in October 2026 after the package-4 final fix, and recorded with the user's open choices. **After a failure:** yes: Lurker `runHeadless` read 313 and 320 ms under `npm test`'s parallel load, and cold first runs failed in a fresh process.
- **Decision.** Test 12's limits are unchanged; each figure is the best of three wall-clock runs, and the test runs on its own after the rest of the suite (`npm run test:perf`). CPU time was tried and rejected.
- **Evidence.** With the other test files running, the best-of-three Lurker figure read about 300 ms against 267 ms alone, and process CPU time still 300.2 ms (slower cores; and for short runs CPU time counts the JIT's background threads: Sprinter 154–214 ms CPU against 75–101 ms wall). Three quiet-machine `npm test` runs then passed (265.1–267.8 ms).
- **History:** SPEC-HISTORY §12.17 issue 7, §12.18.

### A15. Package 5, C: the survivor check re-based on 72 seeds

- **Decided** in package 5's pre-registered plan (2026-10-10), with the seed count chosen by the user (amendment U1, 2026-10-10) before any engine change. **After a failure:** no: every old and new check passed when the statistic was chosen, after the values were seen. (The surveillance re-base of A2 was made after a failure; this one was not.)
- **Decision.** `tail.brazil` and the unit test P5-2 (which replaces P2-2's three-seed tail) use seeds 1–72 and pass when (1) the median of the 72 values lies in [1%, 5%], (2) every seed is ≥ 1%, and (3) every seed in which Brazil fell is ≤ 10% (§2.12, §7.4). No cap on the share above 5%. The four modes and the count above 5% are reported, not targeted.
- **Evidence and the stated chance-failure rate.** Target: after a change that redraws the random streams, the check should fail by chance in at most 1 re-draw in 40 at the measured share of seeds above 5% (p = 118/360 = 0.328). The 72-seed median fails by chance in about 0.15% of re-draws (0.14–0.15% by resampling the 360 measured values, 0.08–0.18% by binomial bounds), 1.3–2.5% at the upper end of p's 95% interval (0.281–0.378). The 36-seed median would fail about 1.8% of the time (4.8–9.6% at the upper end); P2-2's rule passed on only 34 of 120 disjoint seed triples, and the 6-seed median failed on 8 of 60 disjoint blocks. A cap such as "at most 12 of 36 above 5%" would fail in about 40% of re-draws. A pass does not show that the high mode is rare: up to 35 of 72 seeds may be high, which the printed mode counts show. The 72 runs cost about 23–26 s (P5-2 limit 40 s alone).
- **History:** SPEC-HISTORY §13.2, §13.7 (M1, M2, U1).

### A16. Package 5, D: near-limit warnings

- **Decided** in package 5's pre-registered plan (2026-10-10). **After a failure:** no.
- **Decision.** The rule of §7.4: a passing row within a fixed margin of a bound is flagged "WARN: near limit"; the flag never changes a status or a count; the kind of each check follows from its quantity type by a fixed mapping that no row's author chooses (rho 0.03; count 1 unit; continuous 10% of the bound; perf 15% of the target); margins are rounded to 4 decimals and compared inclusively. The README's near-limit line replaces hand-kept thin-margin lists and is tested (P5-3).
- **Evidence for the thresholds.** Five 40-seed blocks spread ρ by up to 0.014 and engine changes moved H1N1 by 0.01–0.02; one unfavourable run puts a count row on its bound; the package-4 fixes moved continuous rows by up to 10%; ordinary load raises the Lurker time by 12–16%. On the v6 values 9 of the 34 rows WARN (7 if the perf rows recover); `demo.end` WARNs only through the inclusive tie.
- **History:** SPEC-HISTORY §13.3, §13.7 (S3, S4, C5; C1 declined).

### A17. The `NEAR_EXEMPT` list

- **Decided** in package 5's pre-registered plan (2026-10-10), as its own record. **After a failure:** no.
- **Decision.** Every check of `climate.annualRUS`, `climate.annualCAN`, `borders.usLand`, `denial.flag`, `micro.rule` and `regions.data` is exempt (kind `exempt`, never flagged): they are fixed by data or exact invariants, which no seed can move, and change only when data or formulas change, which a review sees anyway. The list is frozen and pinned in H-9; adding a row needs a new decision record here.
- **History:** SPEC-HISTORY §13.3.1.

### A18. Package 5, B: the identity criterion and the speed measurement

- **Decided** in package 5's pre-registered plan (2026-10-10). **After a failure:** no.
- **Decision.** A speed pass may not change any result: `src/sim.js` must be identical to `tools/baseline-v6/` under §7.3's comparison rules and observables, enforced by P5-1 and the acceptance runs (600 scenarios × meta-seeds 1 and 2), with an independent review of the whole diff against the out-of-bounds list. Speed is measured by the paired bench and the page's paired futures (§7.7) on a quiet machine with the A-against-A gate. **Hard floor:** identity at every level; no preset slower on either workload (paired median ratio B/A ≤ 1.00); Lurker's full-history run at least 20% faster (ratio ≤ 0.80). **Goal:** every preset's full-history run and `runHeadless` ≥ 30% faster (≤ 0.70; stretch ≤ 0.60); the futures' Node batches ≤ 0.70 × A's; the page's first click ≤ 3.0 s and second batch ≤ 2.0 s, with floors of the slowest candidate page < 4.0 s and < 2.4 s and paired page ratios ≤ 0.85 for each batch; `createWorld`'s paired ratio ≤ 1.05 and < 40 ms cold. A shortfall against the goal is reported and does not block; a missed floor stops the work for the user's decision, with no results-changing shortcut.
- **Evidence (the profile of 2026-10-10).** Lurker's run spent 44% in international air, 24% in local dynamics, 10% in domestic movement and 8% in land and links; 133 air sources a day, 12.4M edge iterations, 1.17M binomial draws (6.54M Bernoulli trials) and 0.61M Poisson draws per run. The first run in a fresh process took 1,271–1,815 ms against 276 ms warm, with `_stepOne` re-compiled many times: the giant function's re-compilation is the main lever for the first click, the air edge loop and the pool kernel warm.
- **History:** SPEC-HISTORY §13.4.

### A19. Package 5, A: the spec consolidation

- **Decided** by the user (package 5, "pay down the debt", part A) and pre-registered on 2026-10-10. **After a failure:** no.
- **Decision.** `SPEC.md` became this current-state spec, keeping §0–§8 at their numbers and adding appendices only; the whole pre-consolidation spec moved, byte for byte, to `SPEC-HISTORY.md`; every normative unit of it has a disposition in the rule ledger, reviewed and signed by a reviewer other than its author; citations in maintained files were rewritten from the section map (Appendix C); `tools/spec-check.mjs` and S-1 keep the spec complete (§7.8). Size target ≤ 335 KB, ceiling 400 KB (a current rule is never dropped for size).
- **Disagreements found** between the earlier text and the code are listed in Appendix B ("Restated from the code").
- **History:** SPEC-HISTORY §13.5.

### A20. Standing design decisions of packages 1–4

Decisions earlier packages made that the current rules embody, each recorded in full in the history:
- the dense gravity air network ("allMin1": every airport pair, routes under 1 passenger a day dropped), chosen on the COVID and H1N1 references, so those scores are in-sample (SPEC-HISTORY §2.8, §9);
- FALLEN means fewer than 10% left in the open (`FALL_FRAC` 0.10, from 0.01), so package-2 fell shares and fall days are not comparable with package 1's; at the old line Sprinter's world never falls (SPEC-HISTORY §10.1, §10.2);
- fear and curfews take the larger cut, not the product (SPEC-HISTORY §10.3.4); `LEARN_START` 0.97, never below 0.95 because of §7 test 6 (§10.3.6); the cordons balance `CORDON_BETA` 0.2 and `CORDON_KAPPA` 0.6 (§10.8.3);
- the open and restricted border multipliers are judgment calls, not checked against data; the US pair volumes are data (SPEC-HISTORY §10.4);
- detection is not announcement, with governments' effectiveness standing in for honesty (SPEC-HISTORY §11.3); airport screening alerts nobody, the imported-case check is clinical confirmation (§11.14 item 13);
- the small countries are real countries but the world-falls rule keeps the 175 mapped countries, a map-coverage rule; rankings count countries of 1M+ people (SPEC-HISTORY §11.5);
- a full-set arrival row that fails is reported, never tuned for; the decision goes to the user (SPEC-HISTORY §11.2.6, §11.9.2);
- the mpox licence is CC BY-NC-SA 3.0 IGO, not CC BY 4.0 as the package-3 task text said (SPEC-HISTORY §11.14 item 3);
- regions "B+": admin-1 groups on raster data with B's coupling, chosen by the judge from three prototypes and reviewed by a critic; regional crowding and heterogeneity are not taken (SPEC-HISTORY §12.0, §12.13, §12.14).

### A21. Package 5 results

Written by the integrator on 2026-10-11, after the consolidation (SPEC-HISTORY §13.6.2 step 4), and completed the same day by a final fixer (the profile, the page size, the review of the integrator's engine edits, the departures); corrected and condensed for A24. The engine is `src/sim.js` sha256 `31d82f46…`, frozen with the ZDATA `e125cde4…` in `tools/baseline-v7/`.
- **Identity (A18): met.** P5-1 passes (F and 20 scenarios). `tools/identity.mjs --runs 600` is identical with meta-seed 1 (183,424 days stepped, 481,851 events and 2,295,314 flight records compared; coverage: split-country patient zeros 99, explicit regions 28, `regions: false` 89, `intl: false` 63, `runOn` 113, `substeps` ≠ 0 125, cordons 402, overrides 271, mid-run seeds 243, clones 193, sea arrivals 769) and with meta-seed 2 (193,135 days, 504,646 events, 2,625,940 flight records; 106, 36, 97, 71, 132, 132, 395, 259, 264, 218, 722); each saw all 28 event types. P4-0 passes. The speed-diff review found nothing to revert and three should-fix items, fixed before the freeze, re-checked by P5-1 and both acceptance runs on the final bytes: `discreteAirZero` also requires a one-pool source's E_i·cI·pMin·fMin > 1e-280 (v6's λ cannot underflow to 0); `lzC` in `_pool` is `lz <= 0 ? 0 : binom(…)`, exact for a NaN count; comments state why the daily snapshot of the destinations' factors (`_dPack`, `inF`, `pcA`, `fMin`, `fMax`) is exact (nothing in 5a or 5b writes `_nMode`, `_watch`, `_inF` or `_pcA`). The final fixer, not their author, read the integrator's edits (1,198 bytes, after the review) against SPEC-HISTORY §13.4.3: exact (the new test only sends more sources down the full route walk; `binom` returns 0 without a draw for any count ≤ 0, and a NaN count still reaches it; the rest is comments). Restructured fields (observable 7): `_rateBuf` and `_edgeBuf`.
- **Speed (A18): the floor is met; the goal is not.** Three quiet-machine checks (00:27, 00:37, 00:47 UTC) failed §7.7's load part (above 5%: the window server about 32% of a core, the audio daemon 10%, a browser's helpers 8%, `kernel_task` 7%; 1-minute loads 2.2–3.4), so the two bench sessions (00:47 and 01:06 UTC; loads 2.28 → 2.77 and 2.45 → 3.03) counted under the fallback; both A-against-A gates passed (every median ratio in 0.980–1.026). Paired median ratios B/A, the worse session: full-history runs Shambler 0.769, Sprinter 0.849, Lurker 0.761, Revenant 0.777; `runHeadless` 0.773, 0.846, 0.765, 0.777; 10 Lurker futures 0.766; in fresh Node processes the first future 0.290, the first batch 0.574 and the second batch 0.767; `createWorld` 1.004 cold (35.5 ms median, at most 36.1 ms) and 0.998 warm. Nothing is slower and Lurker's full run is 24% faster (floor 20%); of the goal's ratios ≤ 0.70, only the Node first batch's is met.
- **Page (A18): the floor is met.** `smoke --futures 10 --compare` in two sessions (01:33 and 01:48 UTC, same fallback), each preceded by the v6 page timed against itself (median ratios 0.993–1.008): first click 0.508 and 0.522, second batch 0.782 and 0.781; the candidate's medians 2,243–2,245 ms and 2,122–2,123 ms, slowest 2,369 and 2,139 ms (absolute floors, reported only, also met); every future identical between the two pages of every pair. The first-click goal (≤ 3.0 s) is met; the second batch's (≤ 2.0 s, ratio ≤ 0.70) is not.
- **Profile of the final engine** (A18's shortfall rule). V8's sampling profiler (`node:inspector`, 100 µs): self-time shares over 8 runs of §7 test 12's configuration per preset after 2 warm-ups, on `31d82f46…` (02:31 UTC, load 2.4–2.8). Lurker (214 ms a run): international air loops 43% (`airLoopPool` 21.3%, `airLoopSplit` 19.3%), local dynamics 24% (`_pool` 19.5%), travel set-up and allocation 6.5%, domestic movement 5.5%, random draws 5.1%, land and links 5.0%, flight list and sweeps 5.0%, garbage collection 0.2% (4.5% before). Shambler and Revenant have the same shape (air 37% and 42%, local 25% and 23%); Sprinter is led by local dynamics (44%, air 27%). The pass removed the per-day closures, the allocation and most re-compilation; the air loops and the pool kernel still take about two thirds of the time, and the identity rule forbids reordering or approximating their arithmetic: the goal needs work inside them.
- **Harness: met.** 34 of 34 rows with a target pass. `tools/realism-p5-before.json` and `…-after.json` are identical on the 173 rows other than `perf.*` (value, display, status, checks, near); `…-plan.json` (the plan commit's harness on v6) equals `…-after.json` in value, display and status on every row but `tail.brazil` (its old 6-seed row: 3.24%, PASS) and `perf.*`. `tail.brazil` is 2.97% with the 72 values and modes of the plan (low 50, middle 5, high 17, never fell 0; 19 of 72 above 5%; maximum where Brazil fell 5.69%). The near-limit list is the plan's without the perf rows: 7 rows. Every non-held-out, non-perf row of `tools/realism-v7.json` equals `…-p5-after.json`'s. The held-out rows were computed once (2026-10-11T01:22:51Z–01:24:57Z, logged in both references as "package-5: tools/realism-v7.json") and each is identical to `tools/realism-v6.json`'s; the ladder was measured on v6 and not repeated.
- **Tests.** `npm test`'s parallel phase has 216 tests (192 + P5-1, P5-2, P5-3, H-9, H-10, a build fixture test and S-1 with its 17 items); S-1 failed on items 8 and 14, stopping `npm test` before test 12, until A22 and the sign-off. Parallel phase 72.0–78.2 s in six runs (plan commit 78.3 s, same session); test 12 alone, four runs: Lurker 204.1–205.3 ms full history, 202.2–204.0 ms `runHeadless`; `--only perf` twice: Lurker 204.9 and 206.2 ms, futures 1,983 and 1,975 ms; smoke 197 of 197 three times, then 196 of 196 (no last stand, §7.6).
- **Page size and data.** The page is 1,098,433 bytes (bound 1,100,000; 1,075,837 at the plan commit): the integrator's 1,102,117, less 3,687 bytes of banner rule lines the final fixer shortened (no word or line dropped, engine untouched), plus 3 (A23). `npm run build` reports the scores fresh. No data file changed except the two held-out references' `exposures`; every frozen file (`tools/baseline-v2…v6/`, the results files, `tools/regions/curation.json`, `data/**`) has its sha256 of the plan commit, or of the start of step 4 for the untracked `data/raw/`.
- **Item 14: signed.** The ledger was reviewed and signed by a reviewer neither its author nor an earlier fixer, as approved on 2026-10-11 (88 `superseded` and 545 `history` units, 100 sampled `current` ones, the fixes re-checked; `signoff` in `tools/spec-ledger.json`); item 8 and the guide's wording were decided (A22, A23). S-1 passes all 17 items.
- **Departures from the plan** (SPEC-HISTORY §13.6):
  - step 4 (the freeze and the held-out measurement) ran before step 3b: the ledger was reviewed and signed after it, so spec-check did not pass all 17 items first. No result depends on it;
  - in step 3a the 16 tool-string citations of A22 were given `keep`, which the plan does not provide for (now exempt, A22);
  - the guide's near-limit wording, changing no rule (A23);
  - Appendix C had dropped a plan target in eight rows (old §7, §11.5.2–§11.5.5, §12.2.2, §12.2.3, §13); the final fixer added them back beside the refinements;
  - the integrator edited `src/sim.js` after R's review (read since, above) and the ledger's line numbers; the final fixer edited `SPEC.md`, `README.md` and the rule lines of `src/app.js` and `src/styles.css`;
  - the three quiet-machine attempts were load checks, not sessions; a page A-against-A check was added; the plan commit's export has no `data/raw/` (3 failures, 3 skips in its `npm test`);
  - reads not logged at the time, now logged in both references as "package-5: reviewers' and final fixer's reads": the page builder parsed `tools/realism-v6.json` in memory for a synthetic scores file (the plan names the fixture writer or a scratch file from H); the harness builder's worker-thread test of the guard may have read the mpox reference (outcome not recorded); two verifying reviewers and the final fixer read the history. Apart from the test suite's standing 2-seed rows, no held-out row was computed outside the one measurement.

### A22. Item 8: old section numbers in frozen data are exempt

- **Decided** by the user on 2026-10-11 (formerly B.2 item 9). **After a failure:** yes (item 8 failed on these 20 from step 3a).
- **The conflict.** Two pre-registered rules: the plan's item 8 (SPEC-HISTORY §13.5.4: every citation in a maintained file resolves, no exemption) and frozen data (`data/**` never edited, §7.8.1; the held-out references frozen but for `exposures`, §4.4): D-7c, B10 and R-6 rebuild the files carrying these strings byte for byte, and `regions-geo.json` pins the region scripts' sha256.
- **Decision.** Item 8 exempts exactly these 20, listed in `tools/spec-check.mjs` (`FROZEN_CITATIONS`) by file, line, column, old number and the line's sha256: each covers one citation on one unchanged line; an entry matching nothing fails the item; a change needs a new record.
- **Why.** Rewriting would change frozen, pre-registered data (for the held-out references, what the out-of-sample test rests on); accepting the failure would keep S-1 failing, masking new failures; a pattern would hide future stale citations. The strings record what was cited when the data froze, and each old number still resolves: a heading of `SPEC-HISTORY.md` with a row in Appendix C.
- **The 20** (line, citation): `tools/heldout-refs.mjs` 45 §11.5.5, 57 §11.14, 126 §11.2.1 §11.2.7, 134 §11.2.4, 144 §11.2.5, 216 §11.2.1 §11.2.7, 228 §11.2.4, 238 §11.2.3, 252 §11.14 (into the SARS and mpox references), 355 §11.5.1, 365 §11.5.1, 370 §11.2.6 (COVID, H1N1); `tools/borders.mjs` 216 §10.4.1 (BTS reference); `tools/regions/build.mjs` 244 §12.2 (`data/regions.json`); `tools/regions/build.py` 2 "SPEC section 12.2", 19 "SPEC 12.2.1", 371 "SPEC 12.2.2"; `tools/regions/grid.py` 4 "SPEC section 12.2.2".
- **Checked** 2026-10-11: item 8 listed exactly these; each `.mjs` one is a string literal; the non-held-out data files carry theirs (the held-out ones were not opened).

### A23. The guide's near-limit sentence says "by no more than its margin"

- **Decided** by the user on 2026-10-11 (formerly B.2 item 10). **After a failure:** no.
- **Decision.** A departure from the plan's wording (SPEC-HISTORY §13.3.3) that changes no rule: §5.8's sentence said "by less than its margin", but the rule is inclusive (§7.4, A16): `demo.end` and the 1-unit count rows warn on the threshold itself.
- **Changed:** `G_NEAR_RULE` (`src/app.js`) and U5-1 (`tools/smoke.mjs`); the page is 3 bytes longer. No status, flag, count or threshold changed.

### A24. The identity suite runs under `--no-maglev-escape-analysis`

- **Decided** by the user on 2026-10-11. **After a failure:** yes (P5-1 failed about 3 times in 54 under heavy parallel load, in A's events).
- **Decision.** P5-1 runs `tools/identity.mjs` in a child under this V8 flag and checks the child's statement of it; the CLI re-executes itself with it. Comparisons are §7.3's; other tests keep V8's defaults. A deep check's `events` difference also says whose live events changed since creation (engine, index, type); pass and fail are unchanged.
- **Evidence.** A V8 13.6 Maglev fault (Node v24.14.0): a deopt in v6's `_stepOne` can leave a `hideout` event sharing number boxes with a later one. v6 alone, 12 parallel processes: 9 of 420 runs hit, 0 of 420 with the flag; B never. Full record: `docs/v8-maglev-fault.md` (a draft upstream report, not filed).

### A25. Package 6: the spec size ceiling rises to 450,000 bytes

- **Decided** by the user on 2026-10-11 (decision D1, option 1), before the plan commit. **After a failure:** no.
- **Decision.** Item 13's ceiling (`SIZE_CEILING`) rises from 400,000 to 450,000 bytes; the 335 KB target stays reported; there is no per-package cap. **Trigger:** the first package whose draft would take this file past 450,000 bytes first moves Appendices C and D out to `SPEC-MAP.md` (items 7, 8, 13 and 16 then read both), before adding its own text. No rule is dropped for size; package 6's spec builder stops above 30,000 bytes added (the user lifted this stop for package 6, A28 U2).
- **Why.** The file stood at 399,995 bytes under A19's ceiling, the user's own. Moving C and D alone frees about 22 KB, less than package 6 needs; condensing §7 risks dropping rules.
- **Applied** by package 7 on 2026-10-13 (moved to `SPEC-MAP.md`, unchanged; this file keeps the two headings). Item 15 reads both files too (A29). The trigger is spent: passing the ceiling again needs the user.
- **Superseded** by A33 (2026-10-15): there is no ceiling.
- **History:** the package-6 plan (`docs/package-6-plan.md`), sections 0 and 8.

### A26. Package 6: official figures come from a separate observer

- **Decided** by the user on 2026-10-11 (decision D2). **After a failure:** no.
- **Decision.** `ZOfficial` (`src/official.js`, §3.8) computes the official figures (§2.13): it reads a simulation, never writes to it and calls no engine function, so `src/sim.js` stays byte-identical to `tools/baseline-v7/sim.js` (`31d82f46…`), `window.ZREALISM` stays fresh, no new baseline is needed and the identity tool's static checks hold. The page samples it once per live day; gaps are filled from `sim.hist`. Calling engine code would share V8's compiled-code state with the live engine (A24). Proof: P6-0 (bytes), P6-2b (reads), P6-2 (purity), the observer identity runs (`FOG_ADDED` empty), U6-2 (the page).
- **Out of scope:** governments reacting to official figures (B.2).
- **History:** the plan, sections 1, 3.1 and 4.1.

### A27. Package 6: the official-figures constants and rows are pre-registered

- **Decided** by the user on 2026-10-11 (decision D3), in the plan committed before any code. **After a failure:** no.
- **Decision.** §2.13's 19 constants and the seven report-only `official.*` rows (§7.4) were fixed before any harness measurement; changing a constant, or giving an `official` row a target, needs the user and a new record. U1 (A28) changed one definition after the build.
- **Evidence.** Set from §2.13's evidence, then checked once on a prototype (the §7 set): its first curve (`D_POW` 1.5, no death ramp) gave standing-country death gaps of 4.0, 3.5, 3.2 and 2.9 against 2.74, so the plan took `D_POW` 1 and `RAMP0_D` 0.7; an over-report check capped each increment at the true one. R-E re-verified every evidence row (wording and citations corrected, no constant changed). At 40 seeds (`tools/official-p6.json`) the all-country death gaps are 3.09, 6.10, 3.09 and 3.44 (Shambler, Sprinter, Lurker, Revenant; Sprinter's collapses freeze reporting), with 0 invariant violations in 75.9M checks (unchanged by U1's re-measure).
- **History:** the plan, sections 2, 3.4, 3.10, 7 and 14.

### A28. Package 6: the user's decisions after the build (U1–U5)

- **Decided** by the user on 2026-10-12, after the build and before the changes they allow (the plan's section 0.2). **After a failure:** no; all five came after the build's results, U1 after seeing the rows (37 of 40 harness runs ended with the world's reported dead above its reported cases).
- **U1: reported cases are never below reported deaths.** It changes a definition A27 fixed: a country's published cases are `max(1, casesRaw_i, deaths_i)` (§2.13) wherever they are read (view, reports, world sums, humans left, the first report, the reveal); `casesRaw_i` and the truth are unchanged. **I3 changed with it, as the user confirmed on 2026-10-13** (realistic: countries report deaths where they occur): U1 assumed reported deaths ≤ true dead ≤ true victims. That holds for the world (its reported cases never exceeded ΣV on any day of 64 runs), not for one country: zombies and travellers from abroad die there, in its C + X but not its V (true dead above own victims on 23% of country-days of 64 runs). So I3's bound on the published cases became `max(1, V_i(asOf_i), deaths_i)`, and humans left's with it; the other clauses stand. Also confirmed then: U1 is a max recomputed at each read and never stored (later counted cases add to `casesRaw_i`, not to the bump), so the counted cases stay a clean under-count of the truth. Published cases exceed a country's own V in 5.2% of reports (40 runs), by up to 63,361 people (a Lurker run). New invariant I9 (§2.13), held by P6-4, P6-7 and the identity tool; the user kept it out of the pre-registered `official.invariants` row (2026-10-13). The dead set the cases in 82% of reports (40 runs) and 71–73% in the observer identity runs (both identical, no violation, I9 included); no run ends with reported dead above reported cases. The `official` rows were re-measured (`tools/official-p6.json`): ascertainment at the outcome 32.2%, 16.4%, 32.1% and 25.3% (was 18.5%, 13%, 10.9% and 14.3%), the case gaps lower and the cover-up first reports higher; the death gap, lag, no-data and invariant rows unchanged.
- **U2.** Package 6's addition to this file may exceed A25's 30,000-byte stop (it adds about 48 KB); item 13's 450,000-byte ceiling still holds.
- **U3.** `tools/spec-cite-ledger.json`'s line numbers are re-pointed where a cited line moved and its text is unchanged (checked by a tool against the plan commit); acceptance item 1's "ledgers unchanged" reads "no cited text changed".
- **U4.** The 5 ms observer budget is judged on the median of the bench's rounds (§7.7), as every other speed result is.
- **U5.** No change: the tercile statistic stays §7.4's ratio of sums, and the late-attach reveal path stays as §2.13 documents it.
- **Also confirmed on 2026-10-13:** `tools/spec-ledger.json` stays frozen, as the plan's section 10 says; newer rules are not in it (§7.8).
- **History:** the plan, sections 0.2, 3.3–3.5, 4.2 and 7.

### A29. Package 7: the route from patient zero in every country's panel

- **Decided** by the user on 2026-10-13 ("go ahead" on the plan's design, and D1–D6 as recommended), before any code. **After a failure:** no.
- **Decision.** The route of §5.6 and §5.9, with the plan's decisions:
  - D1: the panel route's last step, the open country, is no button; it carries `aria-current="true"`.
  - D2: patient zero's own panel shows no route.
  - D3: the end card stays the reveal in fog, chips included; they open fog panels, with no route.
  - D4: item 15 also scans `SPEC-MAP.md`.
  - D5: A28 U3 applies to package 7, `README.md` included.
  - D6: on tablets `#cp-asof` sits under the stats.
- **Deviations from the plan.** Its §3.4 scrolled `#ec-chain` on desktop when the panel's top was below the window; at 1,440×900 that left `#cp-name` off-screen, so the trigger is `#cp-name`'s bottom below the window, and after review the target is `#ec-chain-title` (8 px scroll margin), so that the heading and the focused chip's ring stay in view. Smoke checks stricter than its table: U7-6 also needs `#cp-name` in the window, Tab to reach the next chip and the walk to end at patient zero; U7-3 an unreached and an uninhabited country met; U7-9 each list's overflow and a tap landing on its chip; U7-11 no route box in fog; U7-13 two or more scans; U7-3 to U7-12 their pages' errors. Also outside the plan: on phones the current step is 46 px tall, as a link chip with its border; `tools/spec-cite.mjs` imports `MAP_FILE`.
- **Acceptance.** The first run failed twice in unchanged code, by timing: P6-12 once (15.50 ms against 15, under load) and the smoke's "timeline domain fits the finished run" once (read 300 ms into a ghost's 400 ms domain tween). The user chose a clean re-run: `npm test` three times and the smoke twice (282) passed.
- **Engine.** `src/sim.js` and `src/official.js` unchanged. **Room:** A25's move.
- **History:** `docs/package-7-plan.md` (the user's answers in its section 0.1).

### A30. Two timing checks made reliable: P6-12 alone, the end card's domain read once settled

- **Decided** by the user on 2026-10-13 ("go ahead", after package 7's first acceptance run). **After a failure:** yes (both failed once there, in code unchanged since v8).
- **P6-12** keeps its limits and its best of 3. It runs on its own after the suite, with test 12 (`npm run test:perf`, one file at a time), as A14 did for test 12: beside the parallel files a Shambler's self-time read 6.2–15.5 ms, alone 3.1–3.2 ms.
- **The smoke's "timeline domain fits the finished run"** keeps its assertion. It reads `ZedDebug.timelineMax` once the domain has been unchanged for 500 ms (at most 3 s), not 300 ms after `runToEnd`: a ghost projection finishing late eases the domain for 400 ms ("0-364.55"). In 232 browser trials the old read failed 5 times, all in that race, the settled read none; "settled" is unchanged for 500 ms, so a projection landing later (seen only under 4–8× CPU throttling) can still change the domain after the read, to a value that also passes.
- **Not changed:** the check's bound ignores ghost lines that ran longer than the run (the domain fits them, §5.6); a settled domain between the run's bound and the full year would still fail it. No such failure has been seen. Closed by package 8 (A31).

### A31. Package 8: polish of the fog panel, the end card and the domain check

- **Decided** by the user on 2026-10-13 ("do all of them", then "go ahead" on D1–D5 as recommended), before any code. **After a failure:** no.
- **Decision.** Four fixes and three clean-ups (§5.6, §5.9, §7.6), with the plan's decisions:
  - D1: in fog `#cp-asof` is empty while a country has no report, at every width, patient zero included.
  - D2: option A, the tablet rule of §5.6 (`selectCountry`'s scroll skipped for an end-card chip). Accepted: in fog, on tablets under about 506 px tall (844×390, 800×500), the panel's head then lands below the window.
  - D3: A28 U3 applies to package 8, for `src/app.js` only, by package 7's method (14 ledger entries).
  - D4: option 1, `domainWant`'s envelope everywhere. The smoke's "timeline domain fits the finished run" (desktop, phone, hash) replaces A30's bound: the settled domain end x passes when min(full, day + 5) ≤ x ≤ min(full, max(60, ⌈need / step⌉ × step)), with E the later of the run's last day and every ghost line's (`ZedDebug.ghostEnds`), need = max(E + 5, E / 0.55), step 10 if need ≤ 180, else 30, and full 730 after day 330, else 365. It settles on the domain and the ghosts' ends together.
  - D5: a new run also empties the hidden response result (`#resp-result`).
- **Clean-ups:** the chain handler's comment; `.chain-link`'s redundant `font-stretch`; §7.2's list of package 6's tests. U7-11's fog half reads a reporting country and checks its as-of text, not loosened.
- **Deviations from the plan:** none in the code. Smoke checks stricter than its table: U8-2 in fog also clicks from the window's top; U8-3 also needs the replay's texts equal, the new seed's card whole and the second Replay's card empty.
- **Engine.** `src/sim.js` and `src/official.js` unchanged; no new engine field read.
- **Acceptance.** `npm test` three times; the smoke four times: 284/285 (U7-11's page did not start within the 30 s wait for `ZedDebug.sim`, before its own steps; unchanged code), then 285, 285 and 284.
- **History:** `docs/package-8-plan.md` (the user's answers in its section 0.1).

### A32. Package 9: governments act on their own figures

- **Decided** by the user on 2026-10-13 ("go ahead with the recommendations": D1–D14) before any code, and on 2026-10-14 (U1–U4). **After a failure:** no. **History:** `docs/package-9-plan.md` (§0.1, §0.2).
- **Decision:** D1a, only martial law and Cleared read a number; D2a, the count from detection (fog view unchanged); D3a as amended; D5, the hidden `ownFigures` (off: v7), `VERSION` "5", P5-1 on v6 with it off, P6-0 on v8, `P9_ADDED` (§7.3); D6a and D10a with U1, one run's allowance for `islands.nz` (unused) and the border races (`borders.korPrk` 0 → 3/16, `borders.indChn` 1 → 3/16, R2 allowing 3); D7a, D8a, D9a, D11a (no ladder step), D12a, D13a, D14a with U2 and U3.
- **D4:** `LOCK_Z` 1e-5, the clearing rule and `_internal.REPORT`'s 13 copies (A27's freeze extended) are never tuned. `LOCK_Z` was set for true zombies over people in the open; the new quantity alone orders earlier in 88–93% of Shambler, Lurker and Revenant schedulings (Sprinter 18.5%; 10.3% of Lurker orders at a true `Z/P` ≤ `LOCK_Z`), reporting later, and later wins (`knowledge`, median days detection → order, off → on: 52 → 81, 8 → 23, 40 → 62, 39 → 63).
- **Re-picks** (smallest qualifying seed; `DEMO` by `pick-demo`'s ranking): `DEMO` 436 → 184 (436 fell on day 96); P3-10 2 → 29 (Uruguay cleared after announcing); P6-2 3 → 27 (runs past day 100); P6-3 3 → 32 (cleared while denying); `ROUTE_CODE` `Z2-GBR-1-…` → `-6-` (U8-2 failed on 1–5); U7-8's page `Z2-GBR-2-…` → `-7-` (last country takes "the"); U7-9's US Sprinter seed 3 → 69 (7 steps).
- **Calibration:** nothing tuned; every band passes on both sets (§2.12); 32 of 34 targets pass; every result equals the plan's exact prediction (§5.2; table and `--compare` record in the `src/sim.js` header). `islands.nz`, every measurement in order, each 2/10: test 6 (E; R-O twice; E at G1), H-9, H's list, C's `npm test`, 40-seed list (21/60) and `calibrate.mjs`; at the freeze test 6, H-9 and `calibrate.mjs`; `tools/realism-p9-after.json` (21/60); G4's `tools/realism-v8.json` (not displayed); every later test 6 and H-9 run on the frozen engine (deterministic).
- **Held-out** (D7a): measured once (`0216525`): the six rows identical to v7's (responses off); logged, never displayed.
- **Cost** (§7): the count ≤ 1.01% of `_stepOne` (medians 0.43–0.76%); 35,700 bytes per simulation; `test/knowledge.test.mjs` 16.7 s; `npm test`'s parallel phase 88.4–91.8 s against the plan commit's 74.0 s (budget +20 s; under load in paired runs +17.6 and +18.6 s); test 12 `runHeadless` 168.5, 42.9, 208.5 and 115.5 ms (< 300).
- **Ledger** (D13a): R-L's counts reproduced (615 entries, 313 moved); by hand `test/build.test.mjs:162` → 162 (`v7.json (package 5)` → `v8.json (package 9)`), `test/identity.test.mjs:15` → 17 ("with the option ownFigures off" added).
- **Deviations:** U1–U4 (U4: P4-11 with the option off); the panel's day {d} is the declaration (D8a said "ordered"); a government that covered up now rarely clears while denying (U2: from Brazil, seeds 1–30 of Shambler, Lurker and Revenant, none in 90 runs against 13 in 12 with the option off; still seen from India); P9-5 strengthened; three header rows added after R-C; `src/sim.js:709`–`:715` moved (§11.1 said unmoved); the guide's US last-stand clause fixed after G5.

### A33. The spec has no size ceiling

- **Decided** by the user on 2026-10-15: "We should disregard this limitation. The idea is to make it very good." **After a failure:** no.
- **Decision.** Item 13 reports this file's size, the 335 KB target and `SPEC-MAP.md`'s size, and never fails on size; `SIZE_CEILING` is `null`. Package plans set no byte budget for spec text (package 9's D12 was the last). Completeness, accuracy and clarity come first; no rule or record is trimmed to save bytes. A25's 450,000-byte ceiling and its trigger are retired; `SPEC-MAP.md` stays as package 7 made it.
- **Why.** The ceiling forced package 9 to trim record text (its demo story, a deviation and cost figures), which this decision restores. Size is still reported, so growth stays visible.
- **History:** this decision; A19 and A25.

---
## Appendix B. Known limits and open choices

### B.1 Known limits

1. **The holdout is set by one constant.** `REG_WALK_KMD` (23 km a day, calibrated within 15–25) sets `regions.holdout`: 15 km a day gave 183 days and 25 gave 119 before the approved fixes. Its anchor is the structural reading of Alemi et al. (a walking front of 10–25 km a day), not data, and walkers rotting over the whole walk penalise fast-rotting strains more than a relayed front would. The holdout is calibrated, not validated: the United States, the country Alemi et al. studied, shows no overrun region with responses on and a 65-day holdout with them off.
2. **Regions add a step, not a slope.** Within the split countries the added delay barely grows with area (A1); pooled cross-country slopes are dominated by the step at the split threshold and by climate and density. Splitting the 0.5–1M km² countries into 2–3 regions is the next option.
3. **Thin margins** are no longer hand-kept: the harness's near-limit list (§7.4), printed by every run and kept in the README's fixed line, names the rows within their margin.
4. **Behaviour players will notice:** cordons can stop the world falling (regions hold: with Nationwide cordons a Sprinter world fell in 1 of 6 runs, against 6 of 6 without); sea exodus from an inland origin arrives later (boats leave from the port region; with flights off India → Sri Lanka by sea is 13 of 16 from Delhi and the Northwest, through Delhi's domestic airport); big countries fall later and keep last stands; Brazil's government sometimes stands until the country falls; where a patient zero starts matters (`regions.origins`, A3); second waves come almost only from Sprinter in split countries.
5. **Airports are coarse.** `data/airports.json` has 383 airports; about half the regions have none, so they get no international or domestic flights, and 8 of the 37 most-populous regions have none. Adding airports is a data change (a re-freeze and re-calibration).
6. **Curation is human input,** limited to joins, pins and names, each with a reason, frozen before calibration.
7. **Cost.** Regions cost about ×1.7–2.2 per run and 1.6 MB of history per sim; the budget was restated to 300 ms and the Odds panel runs 10 futures (A13).
8. **Every published number moves with an engine change.** The scores file must be regenerated (the guide shows STALE until it is), the held-out rows measured once after the freeze, and the demo re-checked.
9. **Domestic flights stop with international ones** when a country closes its airports, unlike 2020 (A11).
10. **The region pipeline's URLs** are version-specific and checksum-gated; a mismatch on the first run is resolved by pinning the tag's bytes before the freeze and saying so in the README.
11. **Phones:** region dots are display-only and show only for the selected country, whose panel then covers most of the map; the panel's Regions list is the phone's way to follow regions.
12. **Flight records** name the airports actually used and land in the region owning the arrival airport (A4); the page's former arc workaround is a no-op.
13. **Region names** spell the compass point two ways ("Saint Petersburg and the North-West", "Delhi and the Northwest"); the names are curation, frozen with the data, so the spelling is normalised at the next data change.
14. **The Revenant survivor tail.** The tail targets are Sprinter's. Shambler and Lurker keep 1.3–5.2% of the people of their fallen countries of 50M+ at day 730, but Revenant's slow-rotting horde keeps breaching the hideouts (the report-only `tail.rev*` rows); the knobs that would lengthen it (a lower `HIDE_EPS`, a higher `DENS_FLOOR`) act on every strain and were not tuned.
15. **A status-switch artefact.** A country that falls straight from LOCKDOWN without collapsing loses the curfew term, the martial-law multipliers on κ and σ and the military factor on its fall day, so its zombie count can bottom out and climb back (the long-night waves of Uruguay under Revenant). Keeping LOCKDOWN rates for a FALLEN country with no collapse removed them on a reviewer's copy without changing any as-played row; it is a candidate for a later package.
16. **Learning is slow.** "The first weeks are the deadliest, then fighting improves" needs faster learning (`LEARN_SCALE` well below 1), which cost Sprinter fallen countries in the design runs; in play learning is close to a flat ×0.97. Moving trust from fear to curfew compliance was deferred.
17. **Government effectiveness stands in for transparency.** govIndex measures effectiveness, not honesty: China (0.72) announces quickly here, which neither 2002–03 nor December 2019 showed. A transparency index would need a source with a clear licence. **Official figures** (§2.13): since package 9 (A32) governments count from detection with their figures' under-count, lag and cadence, and only martial law and Cleared read the count, so after a cover-up fog shows less than they acted on; `LOCK_Z` is kept as a design value for reported active cases over census population; New Zealand is reached by day 180 in about a third of Shambler runs from Brazil (a twelfth before), and both border races fail by one run. One ascertainment curve per health or governance index, anchored on COVID-19, Ebola, cholera and registration data, not zombies, stands in for every country's statistics; reports are national and weekly everywhere, regions show reported phases only; nothing is over-counted but the first case and the dead counted as cases (U1; real counts sometimes were); denials are silent during play.
18. **Small countries' couplings.** Hong Kong–Shenzhen and Singapore–Johor are far busier than the border-population proxy (official counts run to hundreds of thousands of crossings a day); as volume pairs they would make Hong Kong and Macao part of China's epidemic within days. The gravity network gives Singapore only its airport's share of China's traffic, so it ranks lower in the COVID full set than it did in reality. The area formula overstates the Maldives' and Cabo Verde's international traffic by their domestic island flights.
19. **In-sample arrival order.** The air network was chosen on the COVID and H1N1 references, so those scores are in-sample, and on COVID the airport-size baseline beats the model; the held-out rows are the out-of-sample test (§7.5). WHO's mpox dating mixes report and onset dates.
20. **The approximation that flight time is extra time** (§2.8.2) moves some turning onto the plane; offsetting it would need per-arrival timing that compartments cannot track.

### B.2 Open choices (the user's decisions; nothing was changed without one)

1. **The default start region** (A3). The busiest airport's region is kept as approved; it brings China within 13 points of one crowd but leaves a United States outbreak contained far more often. The measured alternatives are no better on every strain; a start spread over several regions, or a rule chosen on these outcomes, would be a new design decision.
2. **The timing and holdout instrument's start region** (A8). It follows the default region; passing `{region: 0}` restores the pre-registered wording, and every target passes either way.
3. **The Sprinter tail.** Package 5 re-based it on 72 seeds (A15), which fails by chance about once in 700 re-draws. Whether to tighten it further, or to target the high mode's share, is open.
4. **Departure records and the `REG_AIR_MIX` catchment** (A4): 2.5–7% of departure records from split countries name an airport outside the travellers' home region, because a quarter of air access is spread over all the country's people. Accept it as designed, relabel the record's departure region as the airport's (text only), or set `REG_AIR_MIX` to 0, which is in range but needs a re-calibration.
5. **Test 12 (speed)** (A14). Still a wall-clock test with a margin of about 10%; heavy programs running at the same time can fail it, and a slower machine may need the budget restated. Tightening any budget after a speed pass is the user's decision.
6. **The holdout's definition** (A10). A region never overrun counts as day 730 (8 of the 35 runs), and over the other 27 the median is 119 days, just under the 120 target; redefining the row (for example, a never-overrun region reached before F1 counts as contained) is the user's decision.
7. **How many runs would flip a median-of-runs row** (package 5's declined amendment C1). Printing, for each median of runs, the number of runs that would flip its status would need the per-run values behind every check and a second measure beside the pre-registered margin. The critic observed that `regions.holdout` is 3 runs from flipping and `regions.timingStepOff` 8, the reverse of the 10% rule's ranking.
8. **Second waves** stay report-only (A9); sub-national structure in more countries, or other mechanisms, would be a new package.
9. **Governments reacting to official figures** (A26, A32). Done for martial law and Cleared by package 9 (§2.13).
10. **More on reported figures** (A32), each changing results: neighbours' published figures for closures, air partners and the alert; the fog view as the public part of each count; an end-card line on what cover-ups knew; land borders sealed on a government's own count; reopening when figures fall.

### B.3 Restated from the code

The consolidation found these disagreements between the pre-consolidation text and the code, and states what the code does (no behaviour changed):
- §3.1 gave `ZSim.VERSION = "3"`; the engine says "4" (since package 4).
- §4.2 described a full HTML page with a meta charset; `build.mjs` writes a fragment (`dist/index.html`, starting with `<title>`) and a preview page (`dist/preview.html`) for the artifact host, and has a fifth placeholder, `<!--@REALISM-->`.
- §1 and §5.3 gave the banner as "Demo outbreak. Click any country to start your own."; the page reads "Demo of a fictional outbreak. Click any country to start your own.", with "Tap" on a coarse pointer.
- §5.3's skeleton and §5.4's region chips (three boxes) were superseded in the code by the skeleton of `src/index.html`, seven continent chips and the boxes of §5.4.
- §7's zdata test 0 expected ZDATA version 2 and test 1 expected 13 `PARAM_META` entries; the tests now expect version 5 and 14 entries.
- §2.12's "Thin margins" and the README's thin-margin bullets were hand-kept; the near-limit list replaces them (§7.4).
- The README states test 12's run alone; `package.json`'s `test` script does exactly that.

---
## Appendix C. Section map, old → new

In `SPEC-MAP.md` (moved by package 7, Appendix A25).

---
## Appendix D. Completeness index

In `SPEC-MAP.md` (moved by package 7, Appendix A25).
