# Zed Atlas: spec history

This file keeps the history of the Zed Atlas spec. `SPEC.md` states only the current state; this file holds how it got there.

- **What follows is a copy, never edited.** Between the two marker lines below is the whole `SPEC.md` as it stood at commit `0682db2617e31892eb2196211d883229df745ee4` (2026-10-10, "Package 5 plan (pre-registered): SPEC section 13"), the commit on which package 5's consolidation started, byte for byte. Every old section number (`## 10. Realism package 2`, `#### 12.6.7 Result on the shipped data (built engine)`, §13, …) resolves here as "SPEC-HISTORY §x"; `SPEC.md` Appendix C maps each one to its current section. `node tools/spec-check.mjs` (item 17) checks the copy against `git show 0682db2617e31892eb2196211d883229df745ee4:SPEC.md`.
- **Later packages append their own history after the copy**, below its closing marker, and never edit the copy or this header's record of it.
- **Reading this file is an exposure.** The copy prints held-out results (for example in §11.2.7, §12.6.7 and §12.17, and in §9's package-3 table). Log a read of it as the held-out exposure procedure says (`SPEC.md` §7.5). `SPEC.md` itself holds no held-out value.

<!-- SPEC-HISTORY: copy of SPEC.md at commit 0682db2617e31892eb2196211d883229df745ee4 begins on the next line -->
# Zed Atlas: build spec

Status: authoritative. Where this file conflicts with an earlier proposal, this file wins. The model constants and preset values below were checked on a calibration prototype of this exact model, run against the real `data/` files (see §2.12).

---

## 0. Files and ownership

Three builders work in parallel. Each owns the files listed and must not edit the others' files.

| Builder | Owns | Depends on (contract) |
|---|---|---|
| **A: Engine** | `tools/zdata.mjs`, `src/sim.js`, `test/sim.test.mjs`, `test/zdata.test.mjs` | data files; §2, §3, §4.1 |
| **B: Shell** | `build.mjs`, `src/index.html`, `src/styles.css` | §4, §5 (DOM skeleton, classes, tokens) |
| **C: App** | `src/app.js` | §3 (API), §4.1 (ZDATA), §5 (DOM ids, classes) |

Other repository facts:
- `package.json` already exists: `npm run build` runs `node build.mjs`, and `npm test` runs `node --test test/`. Dev dependencies: `d3-geo@3.1.1` (ESM) and `topojson-client@3.1.0`. Import it as `import topojson from "topojson-client"`; the default import works in Node 24.
- `data/countries.json` has 177 rows and `data/airports.json` has 362 rows. Every airport `key` is valid, and every country with `airPaxM > 0` has at least one airport. Singapore is folded into Malaysia (`458`), Hong Kong into China, and Bahrain into Saudi Arabia.
- Ukraine and Palestine have `airPaxM = 0`.
- Antarctica (`010`) and Fr. S. Antarctic Lands (`260`) are **uninhabited**. Every other country is inhabited, which gives 175.
- Realism package 1 (§9) added `data/climate.json` (monthly temperature normals per country), `data/borders.json` (population near each side of each land border, and the closed-border list; built by `tools/borders.mjs` from the GeoNames files in `data/raw/`), `data/reference/` (real-world validation data, never shipped), `tools/realism.mjs` (the realism harness), `tools/climate/` (the climate pipeline) and `tools/baseline-v2/` (the frozen pre-package engine and ZDATA, the "before" of every comparison; never edited).

---

## 1. Product

**Zed Atlas** (the page `<title>` is exactly `Zed Atlas`) is a browser simulator of a fictional zombie virus spreading through 175 linked country models.
- You choose patient zero and a strain, then watch flights and borders carry it around the world.
- You pull world-response levers mid-run and see the counterfactual as a ghost line.
- The page writes its own news front page: a generated headline, dispatches, and numbered story markers.

It is entertainment; the "virus" is imaginary. Text never names real news outlets or real organisations, and uses "health authorities" and "the army".

### First 30 seconds (the page never opens empty)

1. On load, the app builds the world and runs the **demo scenario** `ZSim.DEMO` (Sprinter strain, patient zero Brazil `076`) synchronously up to `DEMO.startDay`, which is about 20. That takes under 10 ms.
2. The first frame shows:
   - about 8–16 countries tinted,
   - the last 3 days of infected-flight arcs,
   - a generated headline,
   - a dispatch feed with roughly 10 items,
   - a demo banner over the map: **"Demo outbreak. Click any country to start your own."**
3. Unless `prefers-reduced-motion: reduce` is set, the demo **autoplays at speed 2 (5 days/s)**. The demo's world falls on day 106, which is about 17 s of watching, and the end card then offers "Start your own".
   With reduced motion, the demo loads **paused** on `startDay` with Play focused.
4. Clicking a country opens its panel, which has a **Start outbreak here** button. The setup drawer offers the same thing with full controls.
5. If the URL hash holds a valid scenario code (§3.6), that scenario loads paused at day 0 instead of the demo.

---

## 2. Simulation model (sim.js)

This is a metapopulation model with one compartment model per country. It is coupled by air (a gravity network), land borders and fixed links.
- Time step: 1 day, with local sub-steps.
- Every random draw comes from seeded mulberry32 streams.
- There is no `Math.random` anywhere in sim.js.

### 2.1 State per country *i* (all counts are persons)

> **Realism package 2:** adds `state.R` (people in hiding), `sim.behaviour` (`A, D, F, fatigue, learn, K, cordon`), `sim.landFlowE` and four private flag arrays; humans are S+E1+E2+R and the open population S+E1+E2 (§10.2.1, §10.3.1, §10.6).

| Array | Meaning |
|---|---|
| `S` | Susceptible humans |
| `E1`, `E2` | Bitten and incubating. Two stages give an Erlang-2 incubation with mean `incubDays`. Bitten people are still human, still fight, and can fly. |
| `Z` | Active zombies. They walk across land and never board aircraft. |
| `C` | Corpses that may reanimate |
| `X` | Permanently removed: destroyed zombies, disposed corpses, and isolated bitten people who were dealt with |

Derived quantities:
- `H = S+E1+E2` (humans)
- `P = H+Z` (mixing pool)
- `M = E1+E2+Z+C` (outbreak mass)
- `D = C+X` (dead)

Per-country totals are conserved by local dynamics. Travel only moves `E1`, `E2` and `Z` between countries, so the **world** total is exactly conserved.

Other per-country state:
- `mode`: Uint8, 1 = discrete or integer, 0 = continuous. Every country starts in mode 1.
- `status`: see §2.6.
- `flags`.
- Day stamps: `firstDay`, `detectDay`, `lockDay`, `collapseDay`, `fallDay`, `airDay`, `borderDay`. Int16, with -1 meaning "not yet".
- Lineage: `source` (Int16, the country index that infected it, or -1), `via` (Uint8: 0 none, 1 origin, 2 air, 3 land, 4 link), `viaFromAirport` and `viaToAirport` (Int16 airport indices, -1 for land).
- Response timers: `airAt`, `borderAt`, `lockAt` (Int16, scheduled day or -1) and `lowDays` (Int16).

Global state: `globalAlertDay` (-1 until set), the milestone flags, and the crossover flag.

### 2.2 Constant per-country factors (computed in createWorld, inhabited only)

```
u     = urbanPct/100
dens  = pop / max(areaKm2, 1)
c_i   = clamp((0.55 + 0.9u) · (dens/60)^0.12, 0.5, 1.8)          // contact rate (Bangladesh 1.32, Canada 0.93)
q_i   = 0.3 + 0.7(1 − u)                                          // heterogeneity: last survivors are hardest to reach
G_i   = ln(1 + gunsPer100/10) / ln(13)                            // civilian firepower, 0..~1 (USA 1.0)
reach_i = min(1, 300 / sqrt(areaKm2/π))                           // share of zombies/people near a border
amp_i = clamp(0.28·|capital.lat| − 2, 0, 16) · (island ? 0.5 : 1)  // seasonal amplitude, °C (fallback climate only)
g_i = govIndex, H_i = healthIndex, mil_i = milIndex, pop0_i = pop (0 if uninhabited)
```

Temperature on sim day *t* (monthly climate since realism package 1):
- `doy = (startDoy + t) mod 365`, where `startDoy` is the day-of-year of the 1st of `startMonth`.
- `T_i(t)` interpolates the country's 12 monthly means `tMonthly_i` (ZDATA, from `data/climate.json`: 1991–2020 normals averaged over where people live, §4.1) linearly between mid-months. Month *m*'s mean sits on its middle day, `MONTH_MID[m] = (MONTH_START[m] + MONTH_START[m+1])/2` measured at `doy + 0.5`, and the stretch from mid-December to mid-January wraps the year, so `T` is continuous every day of the year.
- A country without `tMonthly` falls back to `tempC_i − amp_i · sign(capital.lat) · cos(2π(doy − 15)/365)` (coldest in mid-January in the north). With the shipped data every country has monthly values.
- `world.tempAt(i, doy)` gives either, and `explain(key).T` reports it.
- Why: the annual `tempC` with a latitude cosine put Russia and Canada at −5 °C a year (population-weighted reality: about 6–8 °C), the UK at −3 °C in January and Japan at 16 °C in July. Against ERA5 city normals for 36 countries the mean monthly error falls from 5.1 to 1.2 °C.

### 2.3 Parameters

> **Realism package 2:** `PARAM_META` has 14 entries, with `cordons` (Off, Hot zones, Nationwide) after `travelPolicy`; `DEFAULT_PARAMS` adds `cordons: 0` and the hidden test hook `runOn: false`; `CONSTANTS` adds the hiding, fear, learning, cordon and border constants and `FALL_FRAC` is 0.10 (§10.2.2, §10.3.2, §10.3.7, §10.4.4, §10.12).

**User parameters** (`ZSim.PARAM_META`, in this order; the order is also the scenario-code order). Every slider snaps to its explicit `steps` array, and every preset value is a member of that array.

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
| `startMonth` | Start month | scenario | month | 3 | 1…12 (month names) | Seasons matter: winter slows zombies in the north. |

Notes on the parameter groups:
- Strain parameters take effect when a run is created.
- Response parameters can change mid-run through `sim.setParams` (§3).
- **Hidden test hooks** live in `DEFAULT_PARAMS` but not in META: `maxDays: 730`, `substeps: 0` (0 = auto), `travel: true`, `responses: true`.

**Internal constants** (exported read-only as `ZSim.CONSTANTS`):

```
ALPHA0 0.30        // zombies destroyed per zombie-day when surrounded by humans (F=1)
H_PERM 0.60        // share of destroyed zombies that are permanently destroyed (rest → C)
OMEGA0 0.15        // corpse disposal /day at full state capacity
KAPPA_MAX 0.50     // isolation rate of bitten people /day at full response
SIGMA_MAX 0.12     // containment-squad capture rate per zombie /day at full response
CAP_COEF 2e-5      // containment capacity scale (zombies per person)
THETA0 0.01        // detection hazard per zombie-day
PREP_DAYS 20       // readiness time constant after the global alert
PREP_WEIGHT 0.6    // readiness gives this share of full alert-level response before own detection
GLOBAL_ALERT_DELAY 2
LAND_E 2e-3        // daily cross-border rate per bitten person (before reach/degree)
LAND_Z 4e-3        // daily cross-border rate per zombie (before mobility/reach/degree)
LINK_Z_MULT 0.25   // zombies through tunnels/bridges/ferries
REFUGEE_MULT 3     // bitten outflow multiplier from collapsed countries
LOCK_Z 1e-5        // Z/P that triggers martial law (after detection)
REBUILD_Z 1e-3, REBUILD_DAYS 30
DISC_ENTER 30, DISC_EXIT 100     // hybrid mode hysteresis on M
FALL_FRAC 0.01     // country FALLEN when humans < 1% of pop0
WORLD_FELL_HUMANS 0.10, WORLD_FELL_COUNTRIES 0.5
SCREEN_MEASURED 0.35, SCREEN_AGGRESSIVE 0.6
FLIGHTS_PER_DAY_CAP 80
CLEAR_DAYS 14      // consecutive days with M = 0 before a country is declared CLEARED (§2.7)
// realism package 1 (§2.8)
AIR_D0_KM 300      // gravity distance offset: K_pq = paxM_p·paxM_q/(d_pq + AIR_D0_KM)
AIR_MIN_PER_DAY 1  // air edges carrying fewer passengers a day are dropped
FLIGHT_BASE_H 3, FLIGHT_KMH 800                    // flight time τ = FLIGHT_BASE_H + km/FLIGHT_KMH hours
TARMAC_BASE 0.3, TARMAC_HEALTH 0.6, TARMAC_MAX 0.95 // airport crews' containment of passengers who turned in flight
BORDER_POP_FLOOR 15000   // a border side with no city of 15,000+ within 50 km still counts this many people
```

### 2.4 Strain presets (`ZSim.PRESETS`, exact values)

| id | label | beta0 | incubDays | toughness | halfLife | coldTol | stealth | mobility | lethality | reanim | blurb |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `shambler` | Shambler | 0.55 | 1 | 1.0 | 120 | 0.2 | 0.2 | 0.5 | 0.15 | 0.02 | Slow and clumsy. Fast detection and firm borders can stop it. |
| `sprinter` | Sprinter | 1.10 | 0.05 | 0.7 | 21 | 0.3 | 0 | 1.0 | 0.10 | 0 | Turns victims in minutes and overruns cities in weeks, then rots fast. |
| `lurker` | Lurker | 0.85 | 8 | 1.1 | 150 | 0.4 | 0.9 | 0.3 | 0.05 | 0.02 | Bites go unnoticed for a week. By the time anyone looks, it is everywhere. |
| `revenant` | Revenant | 0.55 | 2 | 1.5 | 365 | 0.8 | 0.3 | 0.4 | 0.40 | 0.10 | Hard to put down, slow to rot, and the dead get back up. |

Each preset object has the shape `{ id, label, blurb, params: {beta0,…,reanim} }`.
- "Custom" is not a preset. The UI shows "Custom" whenever the strain parameters don't exactly match a preset.
- `ZSim.DEFAULT_PARAMS` = Shambler's strain parameters, plus `surveillance 1, military 1, travelPolicy 1, startMonth 3`, plus the hidden hooks.

### 2.5 Daily step: exact order

> **Realism package 2:** §10.5 replaces steps 2–7 where they differ (behaviour before policy, cordons after it, hiding and breaches in local dynamics, the new events in the status sweep).

`sim.step()` does, for one day:
1. `day += 1`
2. Compute `T_i` and the readiness `r_i`.
3. **Policy** (§2.6), in country index order.
4. **Local dynamics** (§2.7), in country index order.
5. **Travel** (§2.8): all edge flows are computed from the post-local state into delta buffers, then applied.
6. **Status sweep:** the arrival events from travel, then the day's zombie-flight notices (§2.8), then the cleared and fallen checks.
7. **Bookkeeping:**
   - world sums and history rows,
   - milestones and crossover,
   - the outcome check (§2.10).

If `outcome` is already set, `step()` does nothing and returns false.

The readiness `r_i` means the country has heard of the outbreak abroad and starts getting ready:
```
r_i = (globalAlertDay ≥ 0 && day > globalAlertDay) ? 1 − exp(−(day − globalAlertDay)(0.2 + g_i)/PREP_DAYS) : 0
ramp(t0) = (t0 ≥ 0 && day ≥ t0) ? 1 − exp(−(day − t0)/3) : 0
resp_i = max(PREP_WEIGHT · r_i, ramp(detectDay_i))           // 0..1 general response level
```
If `params.responses === false`, then `resp`, `r`, κ and σ are all 0, and no policy transitions happen except FALLEN and CLEARED.

### 2.6 Government response: the status machine

`ZSim.STATUS`:

| Code | Name | Meaning |
|---|---|---|
| 0 | `CLEAN` | Never infected |
| 1 | `HIDDEN` | Infected, undetected |
| 2 | `DETECTED` | Detected; alert and quarantine ramping |
| 3 | `LOCKDOWN` | Martial law |
| 4 | `COLLAPSED` | Government has fallen; defenders are civilians only |
| 5 | `FALLEN` | Humans < 1% of pop0. Terminal for status (dynamics continue). A country that falls while COLLAPSED keeps no government: it counts as collapsed in every rule below (`govDown`). |
| 6 | `CLEARED` | Infection gone after it arrived |
| 7 | `UNINHABITED` | Antarctica and Fr. S. Antarctic Lands |

`ZSim.FLAG` bits:
- `AIR_CLOSED` = 1, `BORDER_CLOSED` = 2: the effective state.
- `AIR_FORCED` = 4, `BORDER_FORCED` = 8: set while a player override is active.

`lag_i = round(2 + 8(1 − g_i))` days.

`govDown_i` = status is COLLAPSED, or status is FALLEN and the country fell while COLLAPSED. Wherever a rule below or in §2.7–§2.8 says "collapsed" (`coll`, `aOut`, the refugee multiplier, the flag rule, `explain`), it means `govDown`.

Policy rules for each inhabited country, in this order:

1. **Detection** (only while `HIDDEN`):
   - `haz = THETA0 · (0.15 + H_i) · (1 + 3 r_i) · (1 − 0.8·stealth) · surveillance · (Z + 0.1(E1+E2))`
   - The draw is `u < 1 − exp(−haz)`, with `u` taken from stream *i*.
   - On success: status becomes `DETECTED` and `detectDay = day`, and a `detected` event is emitted.
   - If `globalAlertDay < 0`, set `globalAlertDay = day + GLOBAL_ALERT_DELAY`.
   - A country can also detect the outbreak when zombies walk off a plane, and the first zombie flight anywhere also sets the global alert. Both happen in the status sweep (§2.8, "Zombie flights are noticed").
2. **Global alert:** on the day `day === globalAlertDay`, emit one `globalAlert` event (key null).
3. **Airports.** If `airAt < 0` and any of the following holds, set `airAt = day + lag_i`. If a policy cut since the last step cancelled an earlier-dated closure here, that original date is kept instead (rule 8). Let L = `travelPolicy`.
   - L ≥ 1 and status ∈ {DETECTED, LOCKDOWN, COLLAPSED}
   - L ≥ 2, the global alert is active, and any of *i*'s 5 largest air partners (by `perDay`) has `detectDay ≥ 0`
   - L ≥ 3 and the global alert is active
4. **Borders.** If `borderAt < 0` and any of the following holds, set `borderAt = day + lag_i` (with the same rule-8 exception as airports).
   - L ≥ 1 and any land or link neighbour has `detectDay ≥ 0` and status ∈ {DETECTED, LOCKDOWN, COLLAPSED, FALLEN}
   - L ≥ 3 and the global alert is active
   - Any L, when *i* enters LOCKDOWN. This one sets `borderAt = day`.
5. **Martial law.**
   - If status is DETECTED, `Z/P > LOCK_Z` and `lockAt < 0`, set `lockAt = day + round(1 + 4(1 − g_i))`.
   - If status is DETECTED and `day ≥ lockAt ≥ 0`: status becomes LOCKDOWN, `lockDay = day` if `lockDay < 0` (the first declaration is kept, for the curfew ramp and the panel chip), and a `lockdown` event is emitted.
   - `lockAt` is reset to -1 when the country is declared CLEARED (§2.7), so a returning infection must again reach `Z/P > LOCK_Z`.
6. **Collapse.**
   - If status ∈ {DETECTED, LOCKDOWN} and `Z/P > 0.03 + 0.12 g_i + 0.05 mil_i`: status becomes COLLAPSED, `collapseDay = day`, `lowDays = 0`, and a `collapse` event is emitted.
7. **Rebuild.**
   - If status is COLLAPSED and `Z/P < REBUILD_Z`, increment `lowDays`; otherwise set `lowDays = 0`.
   - When `lowDays ≥ REBUILD_DAYS`: status becomes LOCKDOWN and a `rebuilt` event is emitted.
8. **Effective flags** (recomputed daily, and stored in `flags`):
   - `AIR_CLOSED` = override ? (override === 'closed') : (govDown || (airAt ≥ 0 && day ≥ airAt))
   - `BORDER_CLOSED` follows the same pattern with `borderAt`. Collapse does not close borders.
   - The first time a flag turns on, not via collapse or override, emit `airClosed` or `borderClosed`, but only for a country with something to close: outbound air routes for `airClosed`, land borders or links for `borderClosed`.
   - **Closures in effect persist; pending ones are re-evaluated.** Lowering `travelPolicy` mid-run never reopens a closure in effect (`airAt`/`borderAt ≤ day`, including the LOCKDOWN seal); only an override does. It cancels every closure that is ordered but not yet in effect (`> day`, set to -1). The next policy pass re-evaluates those under the new level: a closure whose trigger still holds keeps its original date (`min(old date, day + lag_i)`); the others are simply dropped until their trigger holds again. Raising the policy never cancels anything.

### 2.7 Local dynamics (per inhabited country with M > 0, or whose mode switches)

> **Realism package 2:** bites, kills and breaches divide by `Pd = max(P, DENS_FLOOR·pop0)`; hiding, breaches and coming out (§10.2.3); β takes the larger of the curfew and fear cuts, gains the cordon factor and loses the collapse panic (§10.3.3–10.3.4); α carries the learning factor (§10.3.6); cordons cut isolation κ (§10.3.7).

The rates below are frozen for the day. Sub-steps: `n = params.substeps || clamp(ceil(max((2/incubDays)/2, 2·beta0·cMax)), 4, 24)` with `cMax = 1.8 · 1.15` (the largest contact factor times collapse panic), so 4 for the Shambler, Lurker and Revenant presets, 20 for Sprinter, and up to 7 at `beta0` 1.5. `dt = 1/n`.

```
ρ2 = 2/incubDays                                  // per-stage rate
freeze = 1/(1 + exp(T/3));  cold = 1 − 0.85(1 − coldTol)·freeze
μ = ln2/halfLife · 2^((max(T,−10) − 15)/10)       // decay; frost preserves, heat rots
coll = govDown (§2.6); lock = (status == LOCKDOWN)
π = 0.15 g · resp + (lock ? 0.25 g · ramp(lockDay) : 0)         // behaviour change, curfews
β = beta0 · c_i · cold · (1 − π) · (coll ? 1.15 : 1)
m = lock ? 1 : 0.3 + 0.3 r_i
F = coll ? 0.5 + 0.5 G_i : 0.8 + 0.45 G_i + 0.5 mil_i · m · military
α = ALPHA0 · F / toughness
κ = coll ? 0 : KAPPA_MAX · H_i · (0.3 + 0.7g) · resp · (lock ? 1.5 : 1) · (1 − 0.7 stealth)
σ = coll ? 0 : SIGMA_MAX · (0.3 + 0.7g) · resp · (lock ? 1.5 : 1)
Zcap = CAP_COEF · pop0 · (0.2 + g)(0.2 + H_i) · military           // containment saturates
ω = OMEGA0 · (coll ? 0.15 : 0.3 + 0.7g);  ζ = reanim;  φ = lethality;  h = H_PERM
```

**Per-person outflow rates in a sub-step**, recomputed from the current state at the start of each sub-step:

| From | Total rate | Destinations (share of leavers) |
|---|---|---|
| S | `λS = β · (Z/P) · min(1, S/pop0)^q_i` | E1: (1−φ), C: φ |
| E1 | `ρ2 + κ` | E2: ρ2/(ρ2+κ), X: κ/(ρ2+κ) |
| E2 | `ρ2 + κ` | Z: ρ2/(ρ2+κ), X: κ/(ρ2+κ) |
| Z | `kz + μ + cap`, with `kz = α·H/P` and `cap = σ/(1 + Z/Zcap)` | C: (1−h)·kz/total, X: the rest |
| C | `ζ + ω` | Z: ζ/(ζ+ω), X: ω/(ζ+ω) |

**Continuous mode** (`mode = 0`), using the Euler-multinomial mean:
- For each compartment, `leave = N · (1 − exp(−rate·dt))`, split by the shares above.
- Compute every flow from the same start-of-sub-step values, then apply them together.
- This cannot go negative and conserves mass exactly.

**Discrete mode** (`mode = 1`, integer E1/E2/Z/C), with draws from stream *i*:
- S leavers: `k = min(S, Poisson(S·(1 − exp(−λS·dt))))`; then `kC = Binomial(k, φ)`.
- Every other compartment: `leave = Binomial(N, 1 − exp(−rate·dt))`, then a sequential binomial split by the shares above.
- S stays a float, because it is huge; it just decreases by integers.

**Mode switching:**
- Before the sub-steps: if `mode = 1` and `M > DISC_EXIT`, set `mode = 0`.
- After the sub-steps: if `mode = 0` and `M < DISC_ENTER`, set `mode = 1` and stochastically round each of E1, E2, Z, C (`floor + Bernoulli(frac)`).
  - Add the rounding residue (old − new) to S, so mass is exactly conserved.
  - If that would make S negative, add it to X instead.

**Status sweep after local and travel:**
- **CLEARED:** count the consecutive sweeps in which `mode = 1`, `M === 0` and status ∈ {HIDDEN, DETECTED, LOCKDOWN, COLLAPSED}; any other sweep resets the count to 0. When the count reaches `CLEAR_DAYS` (14), set status CLEARED, `lockAt = -1` and `lowDays = 0`, and emit `cleared` if `detectDay ≥ 0`, otherwise `fizzled`.
  - The wait stops the Cleared/Outbreak flip-flop: an import during the wait just resets the count, with no status change and no event, because the country is not yet CLEARED.
  - Exception: when world `ΣM === 0` the run ends `contained` today (§2.10), so every waiting country is declared CLEARED at once.
- **FALLEN:** if status ≠ FALLEN and `H < FALL_FRAC·pop0`, set status FALLEN, `fallDay = day`, and emit `fallen`.

### 2.8 Coupling between countries

**Air network** (built by `createWorld` from the airports; since realism package 1 ZDATA carries no edge list):
- Daily international departures: `D_i = 1e6 · airPaxM_i / 730 · intlShare_i` (`world.airDaily`). `intlShare_i`, the share of airport passengers who are international, comes from national statistics where ZDATA has one (`countries[i].intlShare`, from `INTL_SHARE` in tools/zdata.mjs: USA 0.13, Canada 0.43, Japan 0.33, Russia 0.30, Brazil 0.11, Australia 0.25, India 0.20), and from the area formula `1/(1 + (areaKm2/1.5e6)^0.8)` elsewhere. The table fixes the outliers the realism study found: Japan was modelled at 267k departures a day (now 118k), Canada at 36k (now 85k), the United States at 486k (now 347k).
- Airport pair weight: `K_pq = paxM_p·paxM_q/(d_pq + AIR_D0_KM)`, with `d` the haversine km (R = 6371). `K_ij = Σ K_pq` over airports *p* in *i* and *q* in *j*.
- **Every pair** of flying countries (inhabited, `airPaxM > 0`, at least one airport) is a candidate edge: there is no top-24 cut and no reverse-edge patch. `perDay_ij = D_i · K_ij / Σ_k K_ik`. Edges carrying fewer than `AIR_MIN_PER_DAY` passengers a day are dropped (0.05% of all traffic) and `perDay` is renormalised over the kept edges, so each source still sends exactly `D_i`. A flying country left with no inbound edge would keep its largest one (none is, with the shipped data). `perDay` is rounded to 0.001, so the network is the same in every browser.
- Each edge carries its largest airport pair (p, q) as `fromAirport`/`toAirport`, and that pair's great-circle `km` (an integer). Airports marked `domestic: true` in `data/airports.json` (Buenos Aires AEP, São Paulo CGH, New York LGA: almost no international flights) label an edge only when the country has no other airport, so Argentina's routes read EZE; they still count towards `K_ij`. CSR order: source ascending, then `perDay` descending (ties: larger `K_ij`, then lower index).
- The shipped data gives 20,070 edges, 116 partners per flying country on average (the old network had 4,558). Building it takes about 14 ms.
- An explicit `zdata.air` edge list `[{from, to, perDay, km, fromAirport, toAirport}]` (the format before the package) is still honoured as given; the frozen baseline in `tools/baseline-v2/` uses it.
- Why: the realism study validated the network against the order in which countries reported their first COVID-19 and H1N1 cases. The top-24 cut starved small countries of inbound traffic and isolated remote ones (New Zealand had 7 inbound edges: the United States, China, Australia and four Pacific islands; none from South America or Europe). Every pair with the 1-passenger cut (the study's "allMin1" variant) raises the COVID arrival-order Spearman ρ from 0.55 to 0.74 (§2.12).

Daily flow of bitten travellers on edge i→j:
```
aOut_i = govDown_i ? 0.02 : (AIR_CLOSED_i ? 1 − (0.7 + 0.29 g_i) : 1)    // forced-open override → 1
aIn_j  = same for j
screen_j = r_j · (travelPolicy ≥ 2 ? SCREEN_AGGRESSIVE : SCREEN_MEASURED) · H_j · (1 − stealth)
rate_ij = perDay_ij / pop0_i · aOut_i · aIn_j · (1 − screen_j)                      // per bitten person per day
```
Travellers are taken from `E1_i` and `E2_i`. Zombies never board.

**In-flight turning** (realism package 1). A flight lasts `τ = FLIGHT_BASE_H + km/FLIGHT_KMH` hours, using the edge's `km`. With `x = (2/incubDays) · τ/24` (the per-stage rate times the flight time in days):
- a passenger who boards in E2 lands as a zombie with `p2 = 1 − e^−x`;
- a passenger who boards in E1 lands as a zombie with `p1 = 1 − e^−x(1 + x)` (both stages pass in flight); one who does not turn lands in E2 with `q12 = x/(1 + x)`, otherwise still in E1;
- `ZSim.flightTurn(incubDays, km)` returns `{hours, p1, p2, q12}`. On a 1000 km trip (4.25 h) a Sprinter passenger (incubDays 0.05) turns with p2 = 0.9992 and p1 = 0.993; a Shambler (1 day) with 0.30 and 0.05; a Lurker (8 days) with 0.043 and 0.001. On a 10,000 km trip (15.5 h) a Shambler turns with 0.73 and 0.37.
- *Approximation: flight time is extra time.* Travel happens at the end of the day, after the source's sub-steps, and arrivals then get the destination's full next day of sub-steps; τ is not deducted from it. So on its travel day a flyer's incubation runs for 24 h + τ instead of 24 h (τ averages 9.2 h per international passenger with the shipped network; 15.5 h on a 10,000 km trip, x = 0.65 stage-units for a Shambler). The effect is to move some turning onto the plane, where tarmac containment can hold the zombies and the landing is noticed at once, rather than to speed up the epidemic much: switching in-flight turning off altogether moves the §7 set by at most 3 contained runs in 30 and 22 days of median fall day (§2.12). Offsetting it would mean tracking each arrival's remaining time through the next day, which compartments cannot do.

**Tarmac containment.** Airport crews meet the passengers who turned in flight and hold a share
```
pc_j = clamp((TARMAC_BASE + TARMAC_HEALTH · H_j) · (0.5 + 0.5 · max(r_j, resp_j)), 0, TARMAC_MAX)
```
of them, which is 0 when `params.responses` is false or j's government is down. Held zombies go to `X_j` (destroyed on the tarmac); the rest join `Z_j`. Passengers who did not turn join `E1_j` or `E2_j`.
- Integer moves draw the turned and held counts binomially: `z2 ~ Bin(k2, p2)`, `z1 ~ Bin(k1, p1)`, `prog ~ Bin(k1 − z1, q12)` and `held ~ Bin(z1 + z2, pc_j)`. Continuous moves use the expected values.
- Mass is conserved: everything that leaves `E_i` arrives in `E1_j`, `E2_j`, `Z_j` or `X_j`. Turning in flight counts in `history.newDeaths`.
- A flight whose zombies were all held and that carried nobody else infects no one: it seeds no country (no arrival, no seeding record).

**Zombie flights are noticed** (status sweep, §2.5 step 6). Take each country that had not detected the outbreak before today's arrivals (Untouched, Undetected or Cleared) and received at least one whole zombie by air today:
- It emits one `zombieFlight` event for the day, naming the route of the flight with the most zombies. The flight counts as "contained" when fewer than half a zombie got past the crews.
- A country reports once per kind until it is next declared Cleared: first a contained flight, then zombies getting through (only the second can follow the first). A notice that raises the global alert is always reported.
- With responses on, the first notice anywhere sets `globalAlertDay = day + GLOBAL_ALERT_DELAY` if no alert is set yet.
- With responses on, if zombies got through into an Undetected country, it detects the outbreak that day: status DETECTED, `detectDay = day`, and a `detected` event with `data.flight: true` (its lag counts from the latest arrival, as in §2.9).

**Land and link edges:**
- Land edges come from `neighbors`; link edges come from `links` (§4.1). Both include inhabited countries only.
- `neighbors` leaves out overseas-territory borders (§4.1 step 4): France's 110m feature includes French Guiana, but France does not border Brazil or Suriname, so a South American outbreak cannot walk into Europe.
- `deg_i` = the number of land and link edges of *i*.
- **Border population** (realism package 1). `B_ij` is the number of people living near *i*'s side of its border with *j*: from ZDATA `borders` (`data/borders.json`, built by `tools/borders.mjs`: GeoNames cities of 15,000+ within 50 km of the shared border), floored at `BORDER_POP_FLOOR`, multiplied by `world.borderScale` and capped at `pop0_i`: `B_ij = min(pop0_i, borderScale · max(BORDER_POP_FLOOR, pop_ij))`. `data/borders.json` lists every land border pair, 311 of them; the 42 with no town near either side (Finland–Norway, China–Kyrgyzstan, Qatar–Saudi Arabia, much of the Sahara) carry 0 on both sides and so get the floor, and a pair missing from `borders` counts the same. Only a ZDATA with no border data at all falls back to the old estimate `estB_i = reach_i · pop0_i / deg_i`. `borderScale` (11.26 with the shipped data) is the geometric median of `estB/pop_ij` over the border sides with a town, which puts the 50 km city counts on the old reach scale. The cap matters on 72 directed edges, where that scale would put more people near the border than the country has (Israel's side of the Palestine border was 7.8× Israel, Kosovo's side of the Serbian border 6.6× Kosovo).
- **Symmetric capacity.** A person in *i* crosses to *j* at `share_ij = min(B_ij, B_ji) / pop0_i` per day (before `LAND_E` or `LAND_Z`), so the daily capacity `min(B_ij, B_ji)` is the same both ways: a giant country no longer floods a small neighbour, and an empty border side stops most crossings. Where both sides use the estimate this is the old `reach_i/deg_i` scaled by `min(1, B_ji/B_ij)`. In all, land coupling (`Σ share_ij · pop0_i` over land edges) is 0.55 of what it was, 0.50 with the closed borders, but edge by edge it moves much more: against the old `reach_i/deg_i`, `share_ij` ranges from 0.002× to 13× (median 0.38×); 83 directed edges more than doubled (Zambia into the Democratic Republic of the Congo 13×, Russia into Ukraine 11×, Slovakia into Hungary 5×, Belgium into the Netherlands 4×) and 142 fell below 0.1× (empty or one-sided borders: Finland into Norway 0.13×, China into Kyrgyzstan 0.01×). Links keep the old `share_ij = reach_i / deg_i`.
- **Closed borders.** ZDATA `closedBorders` (`data/borders.json`, 21 pairs since realism package 2, each with its reason) multiply every land crossing between the pair by `mult_ij`: the Korean DMZ 0.01; China–India, Bhutan–China, Afghanistan–China, India–Pakistan, North Korea–Russia, Armenia–Turkey, Armenia–Azerbaijan, Algeria–Morocco, Israel–Lebanon, Israel–Syria, Guyana–Venezuela, and (package 2) Finland–Russia, Russia–Ukraine, Belarus–Ukraine and Cambodia–Thailand 0.05; China–North Korea, China–Nepal, China–Pakistan, China–Tajikistan and Eritrea–Ethiopia 0.1. Every other edge has `mult_ij = 1`.
- **Realism package 2** (§10.4) replaces `share_ij · mult_ij` in the two lines below by per-edge shares: bitten people use `world.landShareE` (BTS crossing volumes for US–Mexico and US–Canada, otherwise the proxy above × an openness class: open ×2, restricted ×0.3, closed its multiplier) and zombies `world.landShareZ` (the proxy × √(border length / 414 km), clamped to 0.25–3, × terrain, renormalised); fear in the destination cuts bitten crossings, and cordons in the source cut both (§10.3.5, §10.3.7). §10.4.5 has the exact lines.

```
bc_j = BORDER_CLOSED_j
rE_ij = LAND_E · share_ij · mult_ij · (govDown_i ? REFUGEE_MULT : 1) · (bc_j ? 1 − (0.6 + 0.35 g_j) : 1)
rZ_ij = LAND_Z · mobility · cold_i · share_ij · mult_ij · (link ? LINK_Z_MULT : 1)
        · (bc_j ? (status_j == LOCKDOWN ? 1 − 0.6 mil_j : 1 − 0.25 mil_j) : 1)
```
`rE` moves E1 and E2 (same stage). `rZ` moves Z. `world.landShare`, `world.landMult` and `world.landB` hold `share_ij`, `mult_ij` and `B_ij` per edge.

**Stochastic importation** (this rule prevents fractional "atto-zombies"):
- If **either** endpoint has `mode = 1`, the flow is drawn as integers. Otherwise it is moved as a continuous amount (expected values).
- `avail` is `floor(E1+E2)` (or `floor(Z)`) of the source, minus what earlier edges already took this day. Bitten travellers are taken from E2 first (up to `floor(E2)`), then from E1.
- **Land and link edges:** `k = min(avail, Poisson(rate·N_src))`, using **stream j** (the destination).
- **Air edges** (realism package 1): every air draw out of *i* uses *i*'s **air stream** (§2.11). Over all of *i*'s air edges with a discrete end, one draw `kT = min(avail, Poisson(Σ_e rate_e · (E1_i + E2_i)))` gives the day's travellers, who are split over those edges in proportion to their rates: one uniform draw per traveller when `kT ≤ 12`, otherwise sequential binomials. That is the same law as independent per-edge Poissons, but ~116 partners cost one draw. The in-flight and tarmac binomials follow on the same stream.
- Edges are visited in the order: source index ascending, then air edges in CSR order, then land edges in `neighbors` order, then link edges in `links` order.
- If `params.travel === false`, skip the whole travel phase.

**Arrival bookkeeping** (whenever any E or Z is added to *j*, except by a fully contained flight):
- If *j* is `CLEAN`: status becomes HIDDEN, `firstDay = day`, `source = i`, and `via`/airports are set. Emit `arrival`.
- If *j* is `CLEARED`: status becomes `DETECTED` if `detectDay ≥ 0`, otherwise `HIDDEN`. Emit `reinfected`.
- A (re)arrival (CLEAN or CLEARED → infected, or `seedOutbreak`) records the country's latest arrival day; the detection lag (§2.9) counts from it.

**Flights list:**
- Every integer draw with k ≥ 1, and every continuous move of ≥ 1 person, is a flight record (§3.3), including land moves. Air records carry `zombies` (passengers who turned in flight, counted before tarmac containment), `contained` (those held on the tarmac) and `km`; `count` is everyone aboard, so `count − zombies` landed still bitten. Land and link records carry `zombies` = the zombies that walked across, `contained` 0 and `km` 0.
- Per day, keep at most `FLIGHTS_PER_DAY_CAP` records: the arrival (seeding) records first, then the rest by count, descending (earlier first on ties). The day's list is sorted that way.

### 2.9 Events

> **Realism package 2:** new events `hideout`, `reemerged`, `hiding`, `fear` and `learned`, `fallen.data.hidden`, and the cordons `intervention` (§10.2.7, §10.3.8).

Event shape: `{ day, type, key, text, pri, data }`, appended to `sim.events` in the order they happen.
- `key` is the country key, or null for world events.
- `text` is plain English with no emoji.
- Names in `text` come from `ZSim.nameOf` (§3.5), so a country whose name takes the article reads "the United States" mid-sentence. In the templates, `{name}` is `nameOf(world, i)`, `{Name}` is `nameOf(world, i, {cap: true})` (sentence start: "The Netherlands seals its borders"), and `{bareName}` is `nameOf(world, i, {article: false})` (a modifier after "the": "across the United States border"). City names come from `airports[k].city`; without an airport the city falls back to `{name}` of the source.

| type | pri | data | text template |
|---|---|---|---|
| `outbreak` | 90 | `{n}` | `Patient zero: {n} people bitten in {name}` |
| `arrival` | 80 if first in its `region` (other than the origin region), 50 if pop ≥ 50M, else 20 | `{from, via, fromAirport, toAirport, n}` | air: `Infection lands in {name} on a flight from {fromCity} ({IATA})`; land: `{Name} reports cases across the {fromBareName} border`; link: `Infection crosses into {name} from {fromName} by fixed link` |
| `detected` | 60 for the first detection worldwide, else 30 | `{lagDays}`, plus `flight: true` when zombies walking off a plane gave it away (§2.8) | `{Name} confirms its first cases, {lag} days after arrival`; after a fizzle, `… {lag} days after the infection returned`. `lag` counts from the latest (re)arrival. |
| `zombieFlight` | 70 if it raised the global alert, 50 if zombies got through, 30 if all were contained | `{from, fromAirport, toAirport, zombies, contained, alert}` | `A flight from {fromCity} ({IATA}) lands in {name} with zombies aboard`, ending `; airport crews contain them` when all were contained. Only a country that had not yet detected the outbreak reports one, at most once per kind until it is next cleared (§2.8). |
| `globalAlert` | 85 | `{}` | `Global alert: health authorities warn of a spreading outbreak` |
| `airClosed` | 40 if pop ≥ 50M, else 25 | `{}` | `{Name} grounds all flights` |
| `borderClosed` | 35 if pop ≥ 50M, else 20 | `{}` | `{Name} seals its borders` |
| `lockdown` | 30 | `{}` | `Martial law declared in {name}` |
| `collapse` | 70 if pop ≥ 50M, else 55 | `{}` | `Contact lost with the government of {name}` |
| `rebuilt` | 40 | `{}` | `{Name} restores order` |
| `fallen` | 75 if pop ≥ 50M, else 55 | `{pop}` | `{Name}, home to {popFmt}, falls` |
| `cleared` | 35 | `{}` | `{Name} declares itself zombie-free` |
| `fizzled` | 15 | `{}` | `An unnoticed outbreak in {name} burns out` |
| `reinfected` | 30, or 15 within 30 days of the country's last clearing | `{}` | `Infection returns to {name}` |
| `milestone` | 60 | `{threshold}` | `World zombie count passes {1 thousand / 1 million / 100 million / 1 billion}` |
| `crossover` | 100 | `{}` | `The dead now outnumber the living` |
| `intervention` | 45 | `{param,value,label}` or `{key,air,border}` | `World adopts {Fortress} travel policy` · `Surveillance raised to ×2` · `{Name}: flights grounded by order` |
| `outcome` | 100 | `{type}` | the end card's title (§5.9): `The world fell. Day {day}.` · `Contained. Day {day}.` (humansLeftFrac > 0.99) · `The dead are gone. Day {day}.` · `The long night. Day {day}.` |

`popFmt` uses `fmtPop` (§3.5), for example "212 million".

### 2.10 End states (`sim.outcome`)

> **Realism package 2:** FALLEN means fewer than 10% of a country's people are left in the open (S+E1+E2 < `FALL_FRAC`·pop0); the world-fell rules count hiders as humans; `outcome.summary` adds `hidden` and `humansOpen`; with `runOn` the run continues to `maxDays` and `sim.endedAt` records the first outcome (§10.2.3, §10.2.5).

The check runs after bookkeeping each day, and the first condition that matches wins:
1. `contained`: world `ΣM === 0`. This is only possible when every country is in discrete mode with nothing left.
2. `fell`: world humans `< WORLD_FELL_HUMANS · W0`, or the FALLEN count `≥ WORLD_FELL_COUNTRIES · inhabitedCount` (88 of 175).
3. `survived` ("the long night"): `day === maxDays` with neither of the above.

`outcome = { type, day, summary }`. The summary object:
```
{ patientZero, humansStart: W0, humansLeft, humansLeftFrac, dead, zombiesNow, zombiesPeak, zombiesPeakDay,
  countriesReached, countriesFallen, countriesCleared, countriesUntouched, inhabited,
  fastestFall: {key, days} | null,            // min(fallDay − firstDay) over fallen
  holdout: {key, firstDay} | null,            // reached, pop ≥ 1M, not FALLEN, not patient zero, earliest firstDay
  lastReached: {key, day} | null,
  chain: [{key, day, via}]                    // patient zero → lastReached, following `source`
}
```

### 2.11 Determinism and invariants

PRNG (copy exactly):
```js
function mulberry32(s){return function(){s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function hash32(a,b){let h=(a^Math.imul(b+1,0x9E3779B9))>>>0;h=Math.imul(h^(h>>>16),0x85EBCA6B);h=Math.imul(h^(h>>>13),0xC2B2AE35);return(h^(h>>>16))>>>0;}
```
- **Streams.** Each country *i* has its own stream, seeded with `hash32(seed>>>0, i)`, and (since realism package 1) its own air stream, seeded with `hash32(seed>>>0, n + i)`. The states live in two `Uint32Array(n)` so `clone()` can copy them.
- **Stream use.** Detection and local draws for *i* use stream *i*. Land and link import draws into *j* use stream *j*. Every air draw out of *i* (how many fly, on which edges, who turns in flight, who is held on the tarmac) uses *i*'s air stream, so air travel never consumes a country's local stream. An intervention in Brazil therefore does not reshuffle Japan's local draws. (Before the package, air draws into *j* used stream *j*.)
- **Poisson(λ):** λ ≤ 0 gives 0. For λ < 30, use Knuth multiplication. Otherwise use `max(0, round(λ + sqrt(λ)·N))`.
- **Binomial(n, p):** n < 64 sums Bernoulli draws. Otherwise use `clamp(round(np + sqrt(np(1−p))·N), 0, n)`.
- **N:** Box–Muller with `u1 = rng() || 1e-12`.
- **Determinism:** loops always run in index order. Same seed + params + engine gives identical results. Cross-browser bit-equality is best-effort only, because `Math.exp`, `Math.log` and `Math.cos` may differ in the last ulp; that is acceptable.
- **Invariants after every step:**
  - Every compartment is ≥ 0.
  - Discrete-mode countries have integer E1, E2, Z and C.
  - `sim.massError()` is below 1e-9.
  - No country has `0 < M < 1`.

### 2.12 Calibration

The constants and presets were set on a calibration prototype of this model (real data, seeds 1–4, ten patient zeros). The first table below is the engine on the §7 test set (seeds 1–6 × patient zeros Brazil, India, Nigeria, Germany and Japan; `node tools/calibrate.mjs`) after realism package 3, with the engine after package 2 (`tools/baseline-v4/`) in brackets. No constant or preset value was changed in the calibration pass after package 3: on the shipped data (204 countries, 27 of them small countries drawn as dots; 41 sea routes) every band of §7, every package-1 and package-2 realism target and the five package-3 targets hold with the F4 design values of §11, so the smallest change was none (§11.9.5). The pass ran on the harness's default metric list under `tools/heldout-guard.mjs`: it neither computed nor read a SARS 2003 or mpox 2022 row (§11.2.1). Those were measured once, after it was frozen (§11.2.7).

"Reached" counts the 175 mapped countries, the countries drawn as shapes, which the world-falls rule uses (§11.5.8).

| Preset | Fell | Contained | Survived | Humans left, non-contained (median) | Notes |
|---|---|---|---|---|---|
| Shambler | 0% (0%) | 23% (27%) | 77% (73%) | 0.780 (0.784) | Reaches 171.5 mapped countries (171); 189 of the 202 inhabited ones. Over 200 more runs (seeds 7–46): contained 23.5% (28%), humans left 0.780 (0.781). |
| Sprinter | 100% (100%) | 0% (0%) | 0% (0%) | 0.363 (0.353) | Median day of fall 106.5 (110); over 200 more runs fell 98.5% (98.5%), day 106 (110). |
| Lurker | 0% (0%) | 0% (0%) | 100% (100%) | 0.594 (0.593) | Reaches 174 mapped countries (174); 196 of 202. Over 200 more runs: contained 1.0% (1.5%). |
| Revenant | 90% (93%) | 7% (7%) | 3% (0%) | 0.466 (0.466) | Median day of fall 479 (484). Over 200 more runs: fell 86.5% (88%), humans left 0.471 (0.471), still the thinnest margin of any band (≤ 0.5). |

What moved in package 3, and why (§11.9.1 adds one part at a time on the prototype):
- **Announcements come later than detection.** The median global-alert day moves 14.5 → 19 (Shambler), 7 → 11.5 (Sprinter) and 27.5 → 32 (Lurker), so the world reacts later: Sprinter's median fall day moves 110 → 106.5 and the demo's 106 → 103. Mean days from detection to announcement by govIndex tercile (low · mid · high): Shambler 7.0 · 2.9 · 1.4, Lurker 8.5 · 5.1 · 2.7. Detection itself comes sooner: the world's median lag from arrival to detection falls from 13 to 9 days (Shambler), mostly through the imported-case checks (about 16 imported-case announcements a run; §11.3.9).
- **Small countries** add 27 countries that count everywhere except in the world-falls rule (88 of the 175 mapped countries, as in v4). Mapped reach is unchanged (Lurker 174); in all, Lurker reaches 196 of 202. They fall fast: 13.5 of 27 by day 730 in the tail runs.
- **Sea routes** move few first arrivals (0.66% for Shambler, 0.58% for Revenant), and mostly out of collapsed states: 89% (Sprinter) and 87% (Revenant) of the bitten people at sea left a state whose government was down. With flights off (Revenant, 16 seeds) they carry the infection from India to Sri Lanka in 15 runs, and from Tanzania to Madagascar, Haiti to Jamaica, Libya to Italy, Indonesia to Australia, Italy to Malta and Malaysia to the Philippines in all 16; v4 reached these in 0 of 16 runs (Libya → Italy 2, overland).
- **Other results** after package 3 (v4 in brackets): New Zealand is reached by day 180 in 1 of 10 runs from Brazil (0 of 10; seeds 1–60: 1 of 60, as in v4) and Paraguay in 10 of 10; with `maxDays` 200 Iceland is contained in 17 of 20 runs (16; seeds 1–60: 49, v4 43) and Nigeria in 1; military ×0.5 → ×2 gives humans left 0.663 → 0.981 (0.67 → 0.98) and travel policy Lax → Fortress 0.766 → 0.803 (0.77 → 0.81); internal cordons Off → Nationwide raise Shambler's humans left 0.787 → 0.858 and lower Lurker's 0.595 → 0.574. The survivor tail (Sprinter from Brazil to day 730): Brazil 1.93% (1.93%), the world 28.7% (29.1%), the median fallen country of 50M+ 2.38% (2.40%), 126.5 countries fallen, 112 of them mapped (110.5; keep ≥ 95). COVID ρ 0.750 (0.739; full set 0.741, n=197) and H1N1 0.732 (0.712; full set 0.753, n=152): the two-stage paired intervals include zero, so no measurable change.
- **Second waves are report-only, decided by the user (§11.12).** As played there are 2 waves in 8,266 country-epidemics (both in Bulgaria, Shambler; v4: 0 in 7,628). No knob was tuned for them.
- **Tuning after package 3:** only the constants of §11.9.2, in its order (`SEA_FERRY_VOL` and `SEA_BOAT_VOL`, then `ANN_MEAN` not below 10, then `IMPORT_P`), never the preset values, the sourced sea volumes or any data value, and never because of a held-out row. Record the change in the comment at the top of sim.js with `tools/realism.mjs --compare` rows, then repeat §11.0 steps 5 and 7 and log the exposure.

**After realism package 2** (the engine now frozen in `tools/baseline-v4/`; the engine after package 1, `tools/baseline-v3/`, in brackets). No constant or preset value was changed in the calibration pass after package 2: every band of §7, every package-1 realism target and every package-2 target with a threshold holds with the design values of §10.12 (the F5 settings of §10.8), so the smallest change was none. The final review re-classed six land borders (§10.4.2) and re-measured everything below on that data.

**Fall-based numbers (marked †) changed meaning.** FALLEN is now "fewer than 10% of the people left in the open" (`FALL_FRAC` 0.10; hiders do not count); package 1 used fewer than 1%. A package-2 fall comes earlier in a country's collapse, so fell shares and fall days are not comparable across the two columns, and they do not show collapses coming sooner. At package 1's line the new dynamics collapse more slowly (the last table row). The Sprinter band and the demo's fall window hold because of the redefinition, which the roadmap planned.

| Preset | Fell † | Contained | Survived | Humans left, non-contained (median) | Notes |
|---|---|---|---|---|---|
| Shambler | 0% (0%) | 27% (27%) | 73% (73%) | 0.78 (0.74) | Reaches 171 countries (171.5). Over 200 more runs (seeds 7–46): contained 28%, humans left 0.78. |
| Sprinter | 100% (100%) | 0% (0%) | 0% (0%) | 0.35 (0.22) | Median day of fall † 110 (116); over 200 more runs fell 98.5%, day 110. |
| Lurker | 0% (0%) | 0% (0%) | 100% (100%) | 0.59 (0.54) | Reaches 174 countries (174), mostly before detection. Over 200 more runs: contained 1.5%. |
| Revenant | 93% (90%) | 7% (10%) | 0% (0%) | 0.47 (0.40) | Falls late, median day † 484 (513). Over 200 more runs: fell 88%, humans left 0.471, the thinnest margin of any band (≤ 0.5). |
| *Package 2 at package 1's line* (`FALL_FRAC` 0.01, nothing else changed; not a configuration, a reading aid) | Sprinter 0%, Revenant 93% | | | Sprinter 0.29, Revenant 0.43 | Sprinter's world never falls (77 countries fallen at day 730 in the tail runs, where 88 are needed); Revenant falls on day 544; the demo survives to day 730 (63 fallen by day 120). |

What moved in package 2, and why (§10.8.2 switches one mechanism off at a time):
- **Humans left rise for every strain** (+0.04 to +0.14), mostly because hiders count as humans and fear cuts contact by up to 30%.
- **Sprinter and Revenant fall days †** (116 → 110 and 513 → 484) move earlier only because FALLEN moved to 10% of the people in the open: at the old 1% line, with hiding, Sprinter's world never falls and Revenant falls on day 544. Revenant's world falls earlier with more humans left, which is why its humans left (0.47) is the margin to watch.
- **Learning starts at 0.97 × α, not the roadmap's ~0.85.** Starts of 0.85 and 0.90 fail test 6 (a Shambler from Brazil reaches New Zealand by day 180 in 6 and 3 of 10 runs, against at most 2), and 0.95 sits on its limit; 0.97 gives 0 of 10 (1 of 60) (§10.3.6). So learning is close to a flat ×0.97 in play, and its ramp mostly lengthens the survivor tail.
- **The survivor tail** (Sprinter from Brazil, kept running to day 730 with `runOn`, 6 seeds): Brazil keeps 1.93% of its people (0.0007%), the world 29.1% (16.9%) and the median fallen country † of 50 million or more 2.4% (0.01%); 110.5 countries have fallen † (104), well above the world-fell count of 88. The tail holds for fast-rotting strains only: with Revenant (report only) the median fallen country of 50M+ keeps 0.08% at day 730 (1.5% at the outcome, when most have just fallen), because its slow-rotting horde keeps finding the hideouts (§10.8.4).
- **Other results** after package 2: New Zealand is reached by day 180 in 0 of 10 runs from Brazil (1 of 60 over seeds 1–60) and Paraguay in 10 of 10; with `maxDays` 200 Iceland is contained in 16 of 20 runs and Nigeria in 1; military ×0.5 → ×2 gives humans left 0.67 → 0.98 and travel policy Lax → Fortress 0.77 → 0.81 (Shambler from Brazil, seeds 1–6); internal cordons Off → Nationwide from Brazil raise Shambler's humans left 0.791 → 0.859 and lower Lurker's 0.595 → 0.575 (§10.3.7).
- **Not reached: second waves in play** (§10.8.4). As played there are 0 waves in 7,628 country-epidemics (1 in 7,399 on v3). The knobs that could make troughs, re-checked on the final engine and data: `FEAR_OVERLAP` 0.3 gives 5 in 7,506 but the world keeps 35.6% at day 730 (target ≤ 35%) and Sprinter falls on day 132; `FEAR_OVERLAP` 0.5 gives 23 in 7,465 but Sprinter's world never falls (band ≥ 60%), Revenant falls in 37% of runs (band ≥ 40%) and the world keeps 41.7%; `FEAR_MAX` 0.4 gives 1 in 7,636. The user has since decided to make the waves row report-only (§11.12; §10.8.4 keeps the options as the record).
- **Tuning after package 2:** the constants of §10.8.3 in the order of its joint procedure (`FALL_FRAC`, `FEAR_MAX`, `LEARN_START` never below 0.95, `HIDE_BASE`/`HIDE_RURAL`, then the tail-only `DENS_FLOOR` and `HIDE_EPS`), never the preset values; record the change in the comment at the top of sim.js with `tools/realism.mjs --compare` rows.

**After realism package 1** (the engine now frozen in `tools/baseline-v3/`; the pre-package-1 engine `tools/baseline-v2/` in brackets). No constant or preset value was changed for package 1 either.

| Preset | Fell | Contained | Survived | Humans left, non-contained (median) | Notes |
|---|---|---|---|---|---|
| Shambler | 0% (0%) | 27% (20%) | 73% (80%) | 0.74 (0.77) | Reaches 171.5 countries (163). |
| Sprinter | 100% (97%) | 0% (3%) | 0% (0%) | 0.22 (0.21) | Median day of fall 116 (112). |
| Lurker | 0% (0%) | 0% (3%) | 100% (97%) | 0.54 (0.55) | Reaches 174 countries (169), mostly before detection. |
| Revenant | 90% (97%) | 10% (3%) | 0% (0%) | 0.40 (0.30) | Falls late, median day 513 (592). |

What moved in package 1, and why (one package feature switched off at a time, same 30 runs):
- The dense air network drives it. With the old top-24 network and everything else new, Shambler reaches 145.5 countries, Sprinter falls on day 128.5, and Revenant falls in 80% of runs, on day 608.
- The other features matter less. Switching off in-flight turning, tarmac containment, the border data, the monthly climate or the international shares moves no fell share by more than one run in 30. Contained shares move by at most three runs (Shambler 8 → 11 of 30 without the monthly climate, 8 → 5 without in-flight turning), and median fall days by at most 22 days (Revenant 513 → 491 without in-flight turning; Sprinter 116 → 105 without it and 111 without tarmac containment; without the international shares 112.5 and 503).
- Revenant falls earlier because more countries are seeded early. Its humans left rise because the world falls (half the countries) before the grind eats the rest.
- The global alert comes about as early as before: median day 16 → 14 (Shambler), 7 → 7 (Sprinter), 29.5 → 28.5 (Lurker), 14 → 14 (Revenant). A zombie flight is the first notice in only 3 of 120 runs. Zombie flights speed up detection in the countries reached later: the median lag from arrival to detection falls from 21 to 13 days (Shambler, `tools/realism.mjs` detection).
- Review fixes to the package, included in every number here: `data/borders.json` now lists all 311 land border pairs (the 42 empty ones were missing and fell back to the reach-based estimate, which coupled them 2.6–10.7× more strongly than borders with a town on one side), a border side is capped at its country's population, and domestic-only airports no longer label routes. They moved COVID ρ 0.735 → 0.739 and H1N1 0.715 → 0.714, Sprinter's fall day 115.5 → 116, Revenant's 511 → 513 and the demo's 112 → 114; no band or target changed status.

Other results of package 1:
- **Levers matter.** For Shambler from Brazil (seeds 1–6), after (before):
  - Military ×0.5 → ×2: humans left 0.60 → 0.98 (0.59 → 0.98).
  - Surveillance ×0.25 → ×4: contained 0 → 0 runs (0 → 0). (The prototype had 8% → 33% over its wider set.)
  - Travel policy Lax → Fortress: humans left 0.73 → 0.77 (0.73 → 0.86). Over the 30-run set the lever holds: Lax 0.74, Measured 0.83, Aggressive 0.86, Fortress 0.86 (0.74, 0.84, 0.87, 0.88). Closing a country's airports leaves 1–30% of its traffic flying on ~116 routes rather than 24, so closures slow a dense network less: with the old network and the rest of the package, the 30-run lever is 0.77 → 0.91.
- **Islands.** From Brazil (Shambler, seeds 1–10), New Zealand, Iceland and Madagascar are reached in every run but late: median day 262, 275.5 and 401, against 58 for Paraguay, and none of them by day 180. Over seeds 1–40 New Zealand is reached in 39 runs, on day 150–364 (median 279), always after Paraguay (day 19–133, median 61). The old top-24 network never reached New Zealand or Iceland (Madagascar: 6 of 10 runs, median day 692). That isolation came from the cut, not from geography: New Zealand confirmed H1N1 on 28 April 2009, four days after Mexico and the United States, and the dense network flies there as real traffic does.
- **Origin.** With `maxDays` 200, Iceland as patient zero is contained in 16 of 20 runs (18), Nigeria in 1 (1).
- **South Korea.** A Shambler from South Korea is now usually contained at home: over seeds 1–64, contained 45 and survived 19 (before: contained 1, survived 63), and North Korea is reached in 14 runs (63), 4 of them overland from South Korea (63). So the harness's "first reached overland" row (0/16 → 16/16 before) mixes the DMZ with containment; the harness shows the reached count and the conditional share beside it, and the DMZ itself is what the closed-border ablation shows: without the closed list North Korea is reached overland from South Korea in 16 of 16 runs. Over 64 seeds the DMZ multiplier gives 4 crossings at 0.01, 5 at 0.02, 8 at 0.03 and 15 at 0.05 (3.75 per 16, over the target), hence 0.01.
- **Realism** (`tools/realism.mjs`, before → after, all 18 rows with a target pass; README "Realism checks"): COVID arrival-order ρ 0.552 → 0.739 and H1N1 0.664 → 0.714 (40 seeds); South Korea → North Korea overland 16/16 → 0/16; India → China overland with flights off 15/16 → 0/16; Russia and Canada annual mean −5.1 → 5.4 and −5.1 → 7.4 °C; Sprinter passengers still bitten after a ~1000 km flight 100% → about 0.4%. Read these with three caveats:
  - *In-sample.* The dense network's variant ("allMin1", every pair, 1-passenger cut) was picked from about ten variants the realism study scored on the same COVID and H1N1 references (scratchpad `airval/out`), so ρ is an in-sample fit, not a validation. It is stable across seed blocks (five 40-seed blocks, seeds 1–200: COVID 0.734–0.748, H1N1 0.714–0.724; baseline 0.527–0.552 and 0.644–0.665) and start months (±1: COVID 0.738–0.741, H1N1 0.718–0.720), but there is no held-out outbreak yet; another outbreak's first-case dates would be one.
  - *The India → China row is measured with flights off*, because with flights China is reached by air first (15 of 16 runs) whatever the border does: the baseline's 13/16 overland came from its top-24 network flying to China late. With flights off, the border-population data alone brings it from 15/16 to 3/16 and the closed list to 0/16.
  - *Still bitten after 1000 km* is the expected share under the engine's turning law over the 500–1500 km trips in the flight records (E1 boarders 0.7%, E2 0.09%). The records themselves hold too few integer passengers (225 over 24 seeds) to measure it: 0 were still bitten, where the law expects 0.9.
- **Cost.** A run with full history to day 730 (or its end) takes 26–106 ms in Node (Lurker is the slowest; 22–78 ms before). Building the world takes about 14 ms.
- **Tuning.** If tests in §7 fail narrowly, tune only `SIGMA_MAX`, `CAP_COEF`, `ALPHA0` or `PREP_DAYS`, or the constants realism package 1 introduced (`AIR_*`, `FLIGHT_*`, `TARMAC_*`, `BORDER_POP_FLOOR`, the closed-border multipliers in `data/borders.json`), never the preset values. Record the change, with its reason, in the comment at the top of sim.js, and give before/after numbers from `tools/realism.mjs --compare`.

---

## 3. sim.js public API (exact)

sim.js is UMD:
```js
(function(root,f){const api=f();if(typeof module==='object'&&module.exports)module.exports=api;else root.ZSim=api;})(typeof self!=='undefined'?self:this,function(){'use strict'; /*…*/ return ZSim;});
```
It has no DOM access and no d3. Tests load it with `createRequire(import.meta.url)('../src/sim.js')`.

### 3.1 Static members
```
ZSim.VERSION = "3"                        // "2" before realism package 3, "1" before package 2
ZSim.STATUS = {CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7}
ZSim.STATUS_LABEL = ["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]
ZSim.FLAG = {AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8,DENYING:16}   // DENYING: §11.3.2
ZSim.VIA = ["none","origin","air","land","link","sea"]
ZSim.CONSTANTS = {…§2.3}                  // frozen
ZSim.PARAM_META = [ {key,label,group:'strain'|'response'|'scenario',advanced:boolean,unit,steps:number[],
                     labels?:string[],decimals:number,help} … ]   // order of §2.3 table
ZSim.DEFAULT_PARAMS = {…}                 // frozen
ZSim.PRESETS = {shambler:{id,label,blurb,params}, sprinter:…, lurker:…, revenant:…}
ZSim.PRESET_ORDER = ["shambler","sprinter","lurker","revenant"]
ZSim.DEMO = {patientZero:"076", preset:"sprinter", seed:<uint32>, startDay:<int 15..25>, seedCount:5}
ZSim.flightTurn(incubDays, km) → {hours, p1, p2, q12}   // in-flight turning for one trip (§2.8)
```
Engine builder: choose `DEMO.seed` and `startDay` with a Node script (`tools/pick-demo.mjs`) by scanning seeds 1–500. The first frame must show all of:
- At `startDay`: 8–16 countries reached (mapped countries: the small countries drawn as dots do not count, §11.5.8), in ≥ 2 regions, ≥ 1 detected, and ≥ 1 air arrival within the last 3 days.
- By day 120: ≥ 6 `fallen` events.
- The run ends `fell`.

Among those, prefer a seed whose first frame (startDay about 20) shows air arrivals on ≥ 2 continents outside South America (continent = UN region, with the Americas split at South America), and whose run ends `fell` between days 100 and 130 (100–160 before realism package 1). `tools/pick-demo.mjs` ranks the candidates (startDay near 20, more continents and arcs, about 12 countries tinted, fall day near 115). The current choice is seed 441, startDay 20, kept after realism package 3 because it still meets the criteria and the preferences (§11.9.4; on the package-3 engine `pick-demo` ranks seeds 92, 27, 90 and others above it, and 463 of seeds 1–500 meet the criteria, 416 also the preferences). Its first frame: 16 mapped countries reached (no small country) in 4 regions, 12 detected; zombie flights from São Paulo into India (day 14), Thailand (15), China (16), Algeria (17), Russia (19) and the United States (20), every one of them detected that day (Asia, Africa, Europe and North America), with airport crews holding the zombies on flights into the United States (day 18), Mexico and Spain (19); Brazil confirms its cases on day 13 "after 8 days of denial", forced out by its martial law; 2 air arrivals within the last 3 days and 7 arcs to draw; 98 `fallen` events by day 120 (88 of them mapped countries); the world falls on day 103. After realism package 2 (re-picked then, top-ranked) the same seed showed 16 countries in 4 regions and 13 detected, with zombie flights into Thailand (day 17), the United Kingdom, Nigeria, Mexico and Italy, 88 `fallen` events by day 120, and fell on day 106; 412 of seeds 1–500 met the criteria and 319 the preferences. (Seed 401 was the demo after realism package 1, falling on day 114; on the package-2 engine it still meets the criteria, with 12 countries in 2 regions and a fall on day 114, but ranks lower. Seed 483 was the demo until realism package 1; on the new engine it reaches only South America by day 20. Before it, seed 218 was the demo until the overseas-border cut of §4.1; its only case outside the Americas on the first frame came "across the Brazil border" into France.)

### 3.2 World
`ZSim.createWorld(zdata) → world`. This validates and precomputes. It throws an `Error` with a clear message if keys are inconsistent.
```
world = { n, countries: zdata.countries, airports: zdata.airports, keyToIndex: Map<string,number>,
          inhabited: Uint8Array, inhabitedCount, W0,
          airFrom: Int32Array(n+1) /*CSR offsets*/, airTo: Int32Array, airPerDay: Float64Array,
          airFromApt: Int32Array, airToApt: Int32Array, airKm: Float64Array,
          landFrom: Int32Array(n+1), landTo: Int32Array, landIsLink: Uint8Array,
          top5Air: Int32Array(n*5) /* -1 padded */,
          c, q, G, reach, amp: Float64Array(n),
          medians: {healthIndex, milIndex, govIndex, gunsPer100, urbanPct},
          // realism package 1 (read-only)
          intlShare, airDaily: Float64Array(n),          // international share and D_i (§2.8)
          tMonthly: Float64Array(n*12), hasTM: Uint8Array(n),   // monthly climate (§2.2)
          landShare, landMult, landB: Float64Array(landFrom[n]), // per land/link edge: share_ij, mult_ij, B_ij (§2.8)
          borderScale }                                  // measured border populations → reach scale
world.indexOf(key) → number (-1 if unknown)
world.tempAt(i, doy) → °C                               // temperature of country i on day-of-year doy (0 = 1 January)
```
The air network (`airFrom` … `airKm`, `top5Air`) is built here from the airports (§2.8) unless `zdata.air` gives an explicit edge list.

### 3.3 Simulation instance
`ZSim.createSim(world, params?, seed = 1, opts = {history: true}) → sim`

`params` is merged over `DEFAULT_PARAMS` and clamped to each META range. `opts.history = false` skips the per-country history arrays; global history is always kept.

| Member | Type and semantics |
|---|---|
| `sim.world`, `sim.seed` (uint32), `sim.params` | `params` is a frozen copy; it is replaced by `setParams` |
| `sim.day` | Integer. 0 before the first step. |
| `sim.n` | Country count (177) |
| `sim.state` | `{S,E1,E2,Z,C,X: Float64Array(n), mode,status,flags,via: Uint8Array(n), firstDay,detectDay,lockDay,collapseDay,fallDay,airDay,borderDay,source,viaFromAirport,viaToAirport: Int16Array(n)}`. Live; never reassigned. |
| `sim.globalAlertDay` | Integer or -1 |
| `sim.seedOutbreak(key, n = 5)` | Moves `n` (an integer, 1–1000) from S to E1 of `key`. Status becomes HIDDEN if CLEAN or CLEARED; `firstDay = day`; `via = 1`; emits `outbreak`. Rewrites today's history row. Throws on an uninhabited or unknown key. |
| `sim.step(days = 1)` | Advances up to `days` days. Returns `true` if at least one day ran. |
| `sim.runTo(day)` | Steps until `sim.day === day` or an outcome is set |
| `sim.history` | Global daily series, each a `Float64Array(maxDays+1)` valid on `[0, sim.day]`: `humans` (S+E), `bitten` (E1+E2), `zombies`, `dead` (C+X), `newBites`, `newDeaths` (human→C/X/Z flows that day, including passengers who turned in flight), `reached`, `infected` (M>0), `detected`, `collapsed`, `fallen`, `cleared` |
| `sim.hist` | Per-country arrays, `null` if `opts.history` is false. `{S,E,Z,D: Float32Array((maxDays+1)*n), status,flags: Uint8Array((maxDays+1)*n)}`. Index `day*n + i`. E = E1+E2 and D = C+X. |
| `sim.dayView(day)` | `{S,E,Z,D,status,flags}`: subarray views of `hist` for `day`, with `day ≤ sim.day` |
| `sim.countryHistory(key)` | `{S,E,Z,D: Float32Array(day+1), status,flags: Uint8Array(day+1)}` (copies) |
| `sim.events` | Array of events (§2.9), append-only |
| `sim.flights` | Flight records from the **last simulated day only**: `{day, from, to, fromKey, toKey, fromAirport, toAirport, mode:'air'|'land'|'link', count, seeded:boolean, zombies, contained, km}`. `fromAirport` and `toAirport` are indices into `world.airports`, or -1 for land. `count` is everyone who travelled; `zombies` the passengers who turned in flight (air, before tarmac containment) or the zombies who walked across (land, link); `contained` those held on the tarmac (0 for land and link); `km` the trip length (0 for land and link). Bitten on arrival = `count − zombies`. Sorted: seeding records first, then by count (§2.8). |
| `sim.flightsSince(day)` | Flight records with `f.day > day`, taken from a 7-day ring |
| `sim.outcome` | `null`, or `{type:'fell'|'contained'|'survived', day, summary}` (§2.10) |
| `sim.setParams(partial)` | Only keys in group `response` are accepted (others throw). Applies from the next step. Emits an `intervention` event. Returns the new params. Lowering `travelPolicy` cancels closures not yet in effect (§2.6 rule 8). |
| `sim.setOverride(key, {air?, border?})` | Values are `'auto'`, `'closed'` or `'open'`. Applies from the next step. Emits an `intervention` event. `sim.overrides` is a `Map<key,{air,border}>`. |
| (finished run) | Once `outcome` is set the run is read-only: `setParams`, `setOverride` and `seedOutbreak` still validate their input (and throw on bad input) but change nothing and emit nothing. They return the current params, the current override and the sim. |
| `sim.explain(key)` | See below |
| `sim.clone()` | Deep, independent copy: state, PRNG states, history, events, overrides, params, outcome |
| `sim.massError()` | `|Σ all compartments − W0| / W0` |
| `sim.monthOf(day)` | 0–11, the calendar month of the sim day |

`sim.explain(key)` returns the current day's rates:
```
{ key, day, status, T, humansLeftFrac,
  beta: {base, contact, cold, response, panic, total},      // response = 1−π, panic = 1|1.15
  alpha:{base, guns, military, collapsed:boolean, toughness, total},
  isolation: κ, capture: σ/(1+Z/Zcap), decay: μ, readiness: r, resp,
  Rt,  // see below; 0 when P = 0
  attrs: {healthIndex, milIndex, govIndex, gunsPer100, urbanPct, density} }
```
Rt is computed as:
```
p_turn = (ρ2/(ρ2+κ))²,  p_rean = ζ/(ζ+ω)
Rt = β·(S/P)·min(1,S/pop0)^q·[(1−φ)p_turn + φ·p_rean] / (α·(H/P)·(1 − (1−h)p_rean) + μ + capture)
```

### 3.4 Batch and helpers
```
ZSim.runHeadless(world, params, seed, patientZeroKey, {maxDays?, seedCount=5} = {})
  → {outcome, humansLeftFrac, zombiesPeak, countriesReached, countriesFallen, endDay}
```
`runHeadless` creates a sim with `history:false`, then seeds and runs it to the end.

`ZSim.strainOf(params) → presetId | "custom"`. It compares the 9 strain keys exactly.

### 3.5 Formatting helpers
These live in sim.js so text is consistent across the engine and the UI:
- `ZSim.fmtCount(x)`: below 1000, the integer with thousands separators; otherwise 3 significant figures with the suffixes K, M, B, for example `5.21B` and `41.2M`.
- `ZSim.fmtPop(x)`: for example `212 million`, `3.4 billion`, `56,700`.
- `ZSim.nameOf(world, keyOrIndex, opts = {}) → string`: the display name for running text, taken from `countries[i].name`, with the definite article when the country row has `the: true` (§4.1): `"the United States"`. `opts.cap = true` capitalises the first letter (`"The United States"`, and `"Brazil"` unchanged); `opts.article = false` returns the bare name (`"United States"`). `keyOrIndex` is a country key (string) or index (number); an unknown key or index gives `""`. It also accepts raw ZDATA in place of a world. The engine uses it for every country name in event text (§2.9), and the UI uses it for every running-text name.

### 3.6 Scenario code

> **Realism package 2:** `encode` writes `Z2-{ISO3}-{seed}-{14 digits}` (the 14 `PARAM_META` entries, `cordons` 13th); `decode` reads Z2 and still reads the 13-digit Z1 codes below, with `cordons` Off (§10.3.7).

`ZSim.encode({patientZero, seed, params}) → "Z1-BRA-K3J9Q-7556225324512"` (the Shambler defaults with patient zero Brazil)
- `Z1` is the version.
- The second field is the patient zero's `iso3`. All 177 iso3 values are unique, including `CYN`, `SOL` and `XKX`.
- The third field is the seed in uppercase base 36.
- The last field is 13 base-36 digits, one per PARAM_META entry in order. Each digit is the index of the value in `steps`, using the nearest step.
- `encode` normalises like `createSim`: params are merged over `DEFAULT_PARAMS` and clamped (a non-finite value becomes the default), and a missing seed is 1. It throws for an unknown or uninhabited patient zero, which `decode` would reject.

`ZSim.decode(code) → {patientZero, seed, params} | null`. It is case-insensitive and returns null for anything malformed.

---

## 4. Data and build

### 4.1 `tools/zdata.mjs` (Builder A)
`export async function buildZData({root = process.cwd()} = {}) → zdata` (a plain object that JSON-serialises). Steps:

1. **Read inputs:** `data/countries-110m.json`, `data/countries.json` (fall back to concatenating `data/countries.part*.json`) and `data/airports.json` (if missing, warn and use virtual airports only).
2. **Order:** `geoms = topo.objects.countries.geometries`. Geometry index *i* is the country index. The key is `g.id ?? g.properties.name`. Throw if any key has no row.
3. **Countries:** for each country, output `{...row, index:i, key, shortName: g.properties.name, the, inhabited, neighbors:[keys], links:[keys], centroid:[lon,lat], airports:[airport indices], tMonthly?, intlShare?}`.
   - `inhabited = !["010","260"].includes(key)`.
   - `tMonthly` (step 9) and `intlShare` (only for the countries in `INTL_SHARE`: USA, CAN, JPN, RUS, BRA, AUS, IND, each with its source in a comment) are realism-package fields; the engine falls back to the old formulas without them.
   - `the` (boolean) is true when the name takes the definite article in running text (`THE_ISO3` in tools/zdata.mjs, decided from the names in data/countries.json): the Bahamas, the Central African Republic, the Democratic Republic of the Congo, the Republic of the Congo, the Dominican Republic, the Falkland Islands, the French Southern and Antarctic Lands, the Gambia, the Netherlands, the Philippines, the Solomon Islands, the United Arab Emirates, the United Kingdom and the United States. Czechia, Côte d'Ivoire, Western Sahara, Northern Cyprus, Sudan, Ukraine, Lebanon, Palestine and Somaliland take no article.
   - **Missing fields:** fill any missing or null numeric attribute with the median of the same `subregion`, falling back to `region`, then to the world. Print each fill.
4. **Neighbors:** use `topojson.neighbors(geoms)`, mapped to keys. Keep inhabited pairs only, and sort by index.
   - **Overseas-territory borders are dropped.** For each neighbour pair, find the polygons of each country that carry the shared arcs. If, for one country, none of them is its largest polygon (by `d3.geoArea`) and their nearest vertex is more than 1500 km from that largest polygon, the pair is an overseas-territory artefact: print it and drop it from both lists, unless the allow-list keeps it. The 110m data has two such pairs, France–Brazil and France–Suriname (French Guiana, 6,517 km from metropolitan France), and both are dropped.
   - The allow-list (`BORDER_ALLOW`) keeps Indonesia–Papua New Guinea (1,298 km) and Indonesia–Timor-Leste (1,045 km) even if the threshold is lowered: Papua and West Timor are integral, populated provinces. The other off-main borders are under 1500 km and stay: Malaysia–Thailand (603 km), Russia–Poland and Russia–Lithuania (Kaliningrad, 371 km), UK–Ireland (59 km), Angola–Republic of the Congo (Cabinda, 38 km) and Turkey–Greece/Bulgaria (East Thrace, 23 km). USA–Canada is never flagged, because the US border with Canada runs along the contiguous states as well as Alaska.
5. **Links:** take `extraLinks`, symmetrise them, drop any that are already neighbors, and drop uninhabited countries or unknown keys (warn). Sort by index.
6. **Centroid:** use `d3.geoCentroid` of the **largest polygon** by `d3.geoArea`, from `topojson.feature`. Round to 3 decimals.
7. **Airports:**
   - Keep the rows with a valid key, sorted by `paxM` descending, each with an added `country` index.
   - For each inhabited country with `airPaxM > 0` and no airports, append a virtual airport: `{iata:"", name:capital.name, city:capital.name, key, lat, lon, paxM:airPaxM, country, virtual:true}`.
   - Real airports get `virtual:false`. A real airport may carry `domestic: true` (AEP, CGH, LGA): it almost never has international flights, so the engine does not use it to label an air edge (§2.8).
8. **Air network:** none. Since realism package 1, `ZSim.createWorld` builds the dense network from the airports and each country's `airPaxM` and `intlShare` (§2.8). That keeps 352 KB of edges out of the page (ZDATA 594 → 271 KB).
9. **Climate:** read `data/climate.json` (`countries[key] = {monthly[12], annual, nCities, popCovered}`, keyed by country key or iso3) and give each country `tMonthly`, its 12 monthly means in °C rounded to 0.1. A row without 12 finite values is ignored with a warning; a country without a row keeps the engine's fallback, and the builder lists those. With the shipped file all 177 countries have one.
   - `data/climate.json` holds 1991–2020 monthly normals of near-surface air temperature from the NOAA PSL GHCN_CAMS 0.5° grid, averaged over each country's GeoNames places of 15,000+ people weighted by population. The people outside those places are spread over the same places in proportion to √(place population); each place's grid value is moved to its own elevation at 6.0 °C/km (NOAA ETOPO1) and capped at an annual 30.5 °C; Antarctica, outside the grid, uses the NCEP/NCAR reanalysis point nearest McMurdo. Rebuild with `sh tools/climate/fetch.sh && python3 tools/climate/grid.py && node tools/climate/build.mjs && node tools/climate/validate.mjs` (downloads go to `data/raw/`, about 52 MB, never inlined).
10. **Land borders:** read `data/borders.json` and output `borders = [{a, b, popA, popB}]` (country keys, `a` before `b` by index; `popA` and `popB` the population of GeoNames cities of 15,000+ within 50 km of the shared border on each side) and `closedBorders = [{a, b, mult, reason}]` (`mult` in 0..1). Pairs that name an unknown country are dropped with a warning; pairs that are not land neighbours here (an overseas-territory cut, a link) are dropped with a note. Both lists are sorted by index. The shipped file has all 311 land neighbour pairs and 21 closed borders.
   - Since realism package 2 (§10.4.3) each `borders` row also copies `cls` (open, normal, restricted or closed), `lenKm` (border length), `terrain` (0.2–1, from the border's elevation) and, for CAN–USA and MEX–USA only, `vol` (BTS 2024 inbound persons a day) when `data/borders.json` carries them; a ZDATA without them still builds and the engine falls back to package 1 (§10.4.6). The builder checks that the closed class and the closed list agree.
   - `data/borders.json` is built by `node tools/borders.mjs` from `data/raw/cities15000.txt` and `data/raw/countryInfo.txt` (GeoNames, CC BY 4.0) and the 110m map: every GeoNames place is assigned to the nearest shared border arc of its own country (arcs sampled every 0.1°) and counts towards that pair's side when within 50 km. It lists every land border pair of the engine (311), with 0 for a side with no such place (42 pairs are empty on both sides), plus the curated closed list (`CLOSED` in the script, each with its reason). `node tools/borders.mjs --check` and `test/zdata.test.mjs` verify that the shipped file is what the script builds.
11. **Return** `{version:3, topo, countries, airports, borders, closedBorders, builtAt: ISO string}`. (Version 2, before realism package 2, had no border classes, lengths, terrain or volumes; version 1 had an `air` edge list and no borders; the engine still accepts both.)

### 4.2 `build.mjs` (Builder B)
- **Usage:** `node build.mjs` writes `dist/index.html` and prints its size.
- **Steps:**
  1. `const zdata = await buildZData({root})`.
  2. Read `src/index.html`, `src/styles.css`, `src/sim.js` and `src/app.js`.
  3. Replace these **exact placeholders**, each exactly once (fail if one is missing):

     | Placeholder | Replaced with |
     |---|---|
     | `<!--@STYLES-->` | `<style>` + css + `</style>` |
     | `<!--@ZDATA-->` | `<script>window.ZDATA=` + JSON + `;</script>` |
     | `<!--@SIM-->` | `<script>` + sim.js + `</script>` |
     | `<!--@APP-->` | `<script>` + app.js + `</script>` |

  4. Escape `</` as `<\/` inside every inlined script and JSON.
- **Template:** CDN scripts are written literally in the template, before `<!--@ZDATA-->`:
  ```html
  <script src="https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js"></script>
  <script src="https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js"></script>
  ```
- **Fonts:** the Google Fonts link sits in `<head>`, with preconnects to fonts.googleapis.com and fonts.gstatic.com:
  ```
  https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap
  ```
- **Size:** fail if the output is over 2 MB; the expected size is about 0.6 MB.
- **Order** in the output: head (meta charset, viewport, title, fonts, `<!--@STYLES-->`), then the body skeleton (§5.3), then the CDN scripts, ZDATA, SIM and APP at the end of the body.

---

## 5. UI and visual spec

### 5.1 Identity: "civil-defence bulletin"
The look is cool slate paper, hard ink, one alarm colour (vermilion) for the dead and survivor blue for humans. It is not cream, not near-black with an acid accent, has no purple, and uses no emoji (icons are inline SVG).

**Fonts:**
- **Archivo** for UI, tiles and axes. Use `font-stretch: 75%` for tiles and stamps. It has `tnum`, so set `font-variant-numeric: tabular-nums` on all numbers.
  Fallback stack: `"Arial Narrow", "Helvetica Neue", Arial, sans-serif`.
- **Newsreader** for the headline, dispatches, end card and callout.
  Fallback stack: `Georgia, "Times New Roman", serif`.

**Tokens** (on `:root`; dark values are redefined under `@media (prefers-color-scheme: dark){:root:not([data-theme="light"]){…}}` and again under `:root[data-theme="dark"]{…}`; `body{background:var(--bg);color:var(--ink)}`):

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

Bitten people are shown with a hatch over `--human`, not with their own hue: amber failed the colour-vision check against vermilion. Uninhabited land uses `--land` with a 45° hatch in `--grid`.

**Colour rule:** app.js never hard-codes colours. SVG uses CSS classes. Canvas reads tokens with `getComputedStyle(document.documentElement)` at start and whenever the theme changes, listening to both the media query and the toggle.

### 5.2 Layout
- **Desktop (≥ 1100 px, max width 1440 px, centred, 24 px gutters):**
  - Masthead (full width).
  - Tile row (4 across).
  - `main` as a grid of `minmax(0,1fr) 360px`: the map column on the left (map, map tools, transport, timeline) and the rail on the right (end card, country panel, response levers, dispatches, leaderboard, odds).
- **Tablet (700–1099 px):** a single column. The map is full width and the rail sections sit in a 2-column grid below the timeline.
- **Phone (< 700 px, including ≤ 480):**
  - 16 px side gutters and a single column, with no horizontal page scroll. Only `#table-wrap` scrolls horizontally, inside itself.
  - The headline is 20 px; tiles are 2×2; the map height is `width/2.1`, about 175 px at 368 px wide, with region chips beneath; the dispatches show the 5 newest plus a "More" disclosure.
  - `#transport` is `position: sticky; bottom: 0` with `env(safe-area-inset-bottom)` padding.
  - The country panel and end card become bottom sheets: `position: fixed`, `max-height: 70vh`, `overflow: auto`, with a close button. Focus moves into the sheet when it opens and returns to the trigger when it closes.
  - Touch targets are ≥ 44 px.
- **Map aspect:** `d3.geoEqualEarth()` fitted with `fitExtent([[8,8],[w−8,h−8]])` to all features except Antarctica `010`, which is not drawn. `h = round(w/2.1)`. The sphere is filled with `--ocean`, with a 30° graticule hairline in `--grid` and the country mesh as 0.5 px `--surface` strokes.

### 5.3 DOM skeleton (Builder B writes this exactly; Builder C fills it)
```html
<body>
<a class="skip-link" href="#main">Skip to simulation</a>
<header id="masthead">
  <div class="brand"><span class="wordmark">Zed Atlas</span><span id="day-label" class="day-stamp">Day 0</span></div>
  <h1 id="headline">Patient zero confirmed</h1>
  <nav class="mast-tools" aria-label="Page tools">
    <button id="btn-setup" aria-expanded="false" aria-controls="setup">New outbreak</button>
    <button id="btn-theme" aria-label="Colour theme: system"></button>
    <button id="btn-help" aria-expanded="false" aria-controls="help" aria-label="Keyboard shortcuts">?</button>
  </nav>
</header>
<div id="demo-banner" hidden><p>Demo outbreak. Click any country to start your own.</p><button id="demo-dismiss" aria-label="Dismiss">×</button></div>
<section id="tiles" aria-label="World status">
  <div class="tile" id="tile-day"><span class="tile-label">Day</span><span class="tile-value" id="tv-day"></span><span class="tile-sub" id="ts-day"></span></div>
  <div class="tile" id="tile-humans"><span class="tile-label">Humans left</span><span class="tile-value" id="tv-humans"></span><span class="tile-sub" id="ts-humans"></span></div>
  <div class="tile" id="tile-zombies"><span class="tile-label">Zombies</span><span class="tile-value" id="tv-zombies"></span><span class="tile-sub" id="ts-zombies"></span></div>
  <div class="tile" id="tile-fallen"><span class="tile-label">Countries fallen</span><span class="tile-value" id="tv-fallen"></span><svg id="fallen-strip" aria-hidden="true"></svg><span class="tile-sub" id="ts-fallen"></span></div>
</section>
<main id="main">
  <section id="map-col" aria-label="World map and playback">
    <div id="map-wrap">
      <svg id="map" role="img" aria-label="World map"></svg>
      <canvas id="fx" aria-hidden="true"></canvas>
      <div id="tooltip" role="tooltip" hidden></div>
      <div id="callout" hidden></div>
      <div id="legend"></div>
    </div>
    <div id="map-tools">
      <div id="region-chips" role="group" aria-label="Zoom to region">
        <button data-region="world" aria-pressed="true">World</button><button data-region="americas" aria-pressed="false">Americas</button>
        <button data-region="europe-africa" aria-pressed="false">Europe &amp; Africa</button><button data-region="asia-oceania" aria-pressed="false">Asia &amp; Oceania</button>
      </div>
      <label class="search"><span>Find country</span><input id="country-search" list="country-options" autocomplete="off"></label>
      <datalist id="country-options"></datalist>
      <button id="btn-metric" aria-pressed="false">Show humans left</button>
      <button id="btn-table" aria-pressed="false">Table</button>
    </div>
    <div id="table-wrap" hidden><table id="country-table"><caption class="sr-only">Countries</caption><thead></thead><tbody></tbody></table></div>
    <section id="transport" aria-label="Playback">
      <button id="btn-play" aria-label="Play"></button>
      <button id="btn-step" aria-label="Advance one day"></button>
      <div id="speed" role="radiogroup" aria-label="Speed">
        <button role="radio" data-speed="1" aria-checked="false">1×</button><button role="radio" data-speed="2" aria-checked="true">2×</button><button role="radio" data-speed="3" aria-checked="false">3×</button>
      </div>
      <button id="btn-live" hidden>Back to live</button>
      <span id="transport-status" class="muted"></span>
    </section>
    <section id="timeline" aria-label="Timeline">
      <svg id="timeline-svg" aria-hidden="true"></svg>
      <div id="scrubber" role="slider" tabindex="0" aria-label="View day" aria-valuemin="0" aria-valuemax="0" aria-valuenow="0" aria-valuetext=""></div>
    </section>
  </section>
  <aside id="rail" aria-label="Details">
    <section id="endcard" class="panel" hidden aria-labelledby="ec-title">
      <p id="ec-kicker" class="kicker"></p><h2 id="ec-title"></h2><p id="ec-sub"></p>
      <dl id="ec-stats"></dl><ol id="ec-chain" aria-label="How it spread"></ol>
      <div class="actions"><button id="ec-replay">Replay</button><button id="ec-new" class="primary">New seed</button><button id="ec-odds">Run 20 futures</button><button id="ec-close" aria-label="Close">×</button></div>
    </section>
    <section id="country" class="panel" hidden aria-labelledby="cp-name">
      <header class="panel-head"><h2 id="cp-name"></h2><span id="cp-status" class="chip"></span><button id="cp-close" aria-label="Close country panel">×</button></header>
      <dl class="cp-stats">
        <div><dt>Humans left</dt><dd id="cp-humans"></dd></div><div><dt>Zombies</dt><dd id="cp-zombies"></dd></div>
        <div><dt>Bitten</dt><dd id="cp-bitten"></dd></div><div><dt>Dead</dt><dd id="cp-dead"></dd></div>
      </dl>
      <p id="cp-origin"></p>
      <svg id="cp-chart" aria-hidden="true"></svg>
      <ol id="cp-timeline" class="chips" aria-label="Response timeline"></ol>
      <div id="cp-why"><h3>Why it held or fell</h3><p id="cp-why-text"></p><div id="cp-bars"></div></div>
      <div class="actions"><button id="cp-air" aria-pressed="false">Ground flights</button><button id="cp-border" aria-pressed="false">Seal borders</button><button id="cp-start" class="primary">Start outbreak here</button></div>
    </section>
    <section id="response" class="panel" aria-labelledby="resp-title">
      <h2 id="resp-title">World response</h2><p class="muted">Changes apply immediately. The old future stays as a ghost line.</p>
      <div id="response-sliders"></div>
    </section>
    <section id="dispatches" class="panel" aria-labelledby="disp-title"><h2 id="disp-title">Dispatches</h2><ol id="feed"></ol></section>
    <section id="board" class="panel" aria-labelledby="board-title">
      <h2 id="board-title">Leaderboard</h2>
      <div role="tablist"><button role="tab" id="board-tab-hit" aria-selected="true" aria-controls="board-list">Hardest hit</button><button role="tab" id="board-tab-hold" aria-selected="false" aria-controls="board-list">Holding out</button></div>
      <ol id="board-list" role="tabpanel"></ol><p id="board-foot" class="muted"></p>
    </section>
    <section id="odds" class="panel" aria-labelledby="odds-title">
      <h2 id="odds-title">Was it luck?</h2><button id="odds-run">Run 20 futures</button>
      <div id="odds-bar" aria-hidden="true"></div><p id="odds-text" aria-live="polite"></p>
    </section>
  </aside>
</main>
<div id="setup" class="drawer" role="dialog" aria-modal="false" aria-labelledby="setup-title" hidden>
  <header class="panel-head"><h2 id="setup-title">New outbreak</h2><button id="setup-close" aria-label="Close setup">×</button></header>
  <div class="row"><label for="pz-select">Patient zero</label><select id="pz-select"></select><button id="pz-random">Random by air traffic</button></div>
  <fieldset id="preset-group"><legend>Strain</legend><div id="preset-options"></div></fieldset>
  <div id="strain-card"><div class="bar" id="bar-spread"></div><div class="bar" id="bar-ferocity"></div><div class="bar" id="bar-endurance"></div></div>
  <div id="strain-sliders"></div>
  <details id="strain-advanced"><summary>Advanced</summary><div id="strain-sliders-adv"></div></details>
  <div class="row"><label for="month-select">Start month</label><select id="month-select"></select></div>
  <div class="row"><label for="seed-input">Seed</label><input id="seed-input" spellcheck="false" autocomplete="off"><button id="seed-reroll">New seed</button></div>
  <div class="row"><label for="code-input">Scenario code</label><input id="code-input" spellcheck="false" autocomplete="off"><button id="code-copy">Copy</button><button id="code-load">Load</button></div>
  <button id="btn-start" class="primary">Start outbreak</button>
</div>
<div id="help" class="popover" role="dialog" aria-labelledby="help-title" hidden><h2 id="help-title">Shortcuts</h2><dl id="help-list"></dl></div>
<div id="live" class="sr-only" aria-live="polite"></div>
</body>
```

**Generated markup** (C produces it; B styles it):
- **Slider row:**
  ```html
  <div class="slider-row" data-param="beta0">
    <label for="p-beta0">Infectivity</label><output id="o-beta0" for="p-beta0">0.55 /day</output>
    <input type="range" id="p-beta0" min="0" max="26" step="1" value="7" aria-valuetext="0.55 bites per zombie per day">
    <p class="help">…</p>
  </div>
  ```
- **Preset option:** `<label class="preset"><input type="radio" name="preset" value="sprinter"><span class="preset-name">Sprinter</span><span class="preset-blurb">…</span></label>`, plus a disabled `value="custom"` option.
- **Feed item:** `<li class="dispatch pri-high?"><time class="stamp">Day 143</time><button class="dispatch-text link" data-key="076">…</button></li>`. Key-less events use a `<span>` instead of the button.
- **Chips:** `<span class="chip chip--{clean|hidden|detected|lockdown|collapsed|fallen|cleared|uninhabited}">`.
- **Board row:** `<li><button class="board-row" data-key><span class="rank">1</span><span class="name"></span><svg class="minibar"></svg><span class="val"></span></button></li>`.
- **Body state classes:** `is-playing`, `is-scrubbing`, `is-demo`, `is-ended`, `metric-humans`.

### 5.4 Map encoding

**Stage ladder** (the class on `path.country`), with `p = (E+Z)/pop0`:

| Class | Rule | Fill |
|---|---|---|
| `st-0` | status CLEAN | `--land` |
| `st-1` | E+Z > 0 and p < 1e-6 | `--st-1` |
| `st-2` | 1e-6 ≤ p < 1e-4 | `--st-2` |
| `st-3` | 1e-4 ≤ p < 1e-2 | `--st-3` |
| `st-4` | p ≥ 1e-2 | `--st-4` |
| `st-5` | status FALLEN | `--st-5`, plus a dense-hatch overlay |
| `cleared` | status CLEARED | `--cleared` at 35% (`color-mix`) and a 1 px `--cleared` stroke |
| `uninhabited` | — | hatch |

Overlays use form, not only colour:
- `.is-hidden`: status HIDDEN, drawn as a dotted 1 px `--ink-2` outline. This is the "undetected" cue.
- `.is-collapsed`: a 45° hatch overlay path (`fill:url(#hatch)`).
- **Sealed borders** (`BORDER_CLOSED`): a `path.overlay-border` in the overlay group with `stroke-dasharray:4 3`, 1.5 px `--ink`, `vector-effect:non-scaling-stroke`.
- **Grounded flights** (`AIR_CLOSED`): that country's airport dots become hollow rings with a 45° slash.
- **Airport dots:** an SVG group `g.airports` holding the top 60 non-virtual airports by paxM, as 2 px `circle.airport` in `--muted`, with class `.closed` when grounded.
- **Patient zero:** a crosshair ring with a small "0", always on top (`g.pz-marker`).
- **Selected:** `.selected`, a 2 px `--ink` stroke.

Behaviour:
- Fills are updated only when a country's class changes. The `metric-humans` toggle swaps to 5 bins of humans-left share (≥80, 60–80, 40–60, 20–40, <20%) using `--hum-*`.
- **Legend** (`#legend`, bottom-left inside the map on desktop; behind a "Key" disclosure on phone):
  - Row 1: stage swatches 1–5 plus Fallen (hatched) and Cleared.
  - Row 2: dashed outline = borders sealed; slashed ring = flights grounded; dotted outline = undetected; arc = infected flight; arc with a hollow vermilion square = "Zombies walk off" (passengers turned in flight and got past the crews); × at the airport = "Held on landing" (crews held the zombies aboard; the arc fades only when nobody infectious got off). Since realism package 1, see §5.5.
- **Region chips** refit the projection to these lon/lat boxes, using a 600 ms transition (instant under reduced motion):

  | Region | Box |
  |---|---|
  | americas | [−170, −56] to [−30, 75] |
  | europe-africa | [−25, −36] to [60, 72] |
  | asia-oceania | [25, −48] to [180, 60] |

  There is no wheel or pinch zoom.
- **Tooltip** (hover, desktop): name, stage chip, humans left with %, zombies, first case ("Day 34, flight GRU→LIS" / "across the border from France"; for a first flight that carried zombies past the crews, " · arrived as zombies", or " · arrived as zombies and bitten" when still-bitten passengers got off too; the country panel's origin line says the same), border and air state, and a 200×44 stacked-share sparkline.
- **Click or tap** on a country opens the country panel.

### 5.5 Canvas overlay (`#fx`, DPR capped at 2, rAF runs only while animating or playing; it pauses when `document.hidden`)

**Arcs** come from `sim.flights` for each new day, with `mode === 'air'` and both airports ≥ 0:
- The path is the great circle via `d3.geoInterpolate`, drawn with `d3.geoPath(projection, ctx)` on a LineString of 24 sampled points. This handles clipping at the antimeridian.
- The head is a 2.5 px `--zombie` dot with a 1 px `--surface` ring. The trail covers the last 35% of the path, drawn at 1.25 px as 12 segments with alpha falling from 0.85 to 0.
- Duration: `min(1800, 600 + 0.08·km)` ms, divided by the speed factor.
- Caps: 40 concurrent arcs (12 below 700 px). At speed 3, only `seeded` arcs are drawn.

**Land arrivals** (`seeded`, mode land or link): a chevron from the source centroid to 40% of the way to the target, fading over 1.5 s.

**New-outbreak pulse** at the target centroid, for every `arrival` event: a ring grows from 4 to 22 px over 1.6 s while alpha falls 0.9 → 0, three times. A static thin ring then stays for 7 sim days.

**Zombie flights** (realism package 1; flight records carry `zombies`, `contained` and `count`). Three kinds of arc:
- *Bitten only* (`zombies < 0.5`): as above.
- *Zombies walk off* (`zombies − contained ≥ 0.5`): drawn in `--fx-zombie-flight` (vermilion) at 1.5 px. The dot head becomes a hollow square at the point of the flight where an average E2 passenger turns (`1/x − 1/(eˣ − 1)` of the way, clamped to 0.08–0.85; soon after take-off for a Sprinter, about mid-way for a long-haul Shambler). On landing a square ring bursts outward at the destination airport (650 ms).
- *Held on landing* (zombies aboard, all held): vermilion, ending in a green `--fx-held` × at the airport for about 1.1 s. The arc fades as it flies only when nobody infectious got off (no still-bitten passenger, `count − zombies < 0.5`, and the flight seeded nothing); a held flight that also landed bitten passengers, or that infected the country, is drawn in full.
- Ordering under the arc cap: seeding flights first, then flights whose zombies got through, then held ones, then by count. Marks are 0.75× on a map narrower than 600 px.

**Reduced motion:** no moving heads, pulses or transitions. Static arcs from the last 3 sim days are drawn with alpha by age (halved for a held flight from which nobody infectious got off), each ending in its mark (square or ×), and new outbreaks get static rings.

### 5.6 Components

**Masthead headline** (`#headline`, Newsreader 600, 28 px, 20 px on phone):
- Shows the text of the highest-priority event of the current view day.
- It is replaced when a new event has `pri ≥` the current one, or when the current one has been shown for ≥ 3 s real time and a new event has `pri ≥ 30`.
- On load and on scrub, it shows the highest-priority event in the 10 days up to the view day.
- `#day-label` reads `Day 47 · April`, with the month from `sim.monthOf`.

**Stat tiles** (Archivo 600 at 75% width, 34 px value, 24 px on phone). Numbers use `ZSim.fmtCount` and do not tween under reduced motion.

| Tile | Value | Subline / extra |
|---|---|---|
| Day | `143` | "Began in Brazil · Sprinter" |
| Humans left | `5.21B` | "64.2% of start · −38.4M today". The delta is in ink. |
| Zombies | `1.94B` | "+22.1M today · peak 2.3B on day 188" |
| Countries fallen | `41 / 175` | `#fallen-strip`: 175 cells in order of fall, filled `--st-5` and hatched when fallen. Subline: "133 reached". |

**Timeline** (`#timeline-svg`; 160 px tall on desktop, 120 px on phone):
- A 100% stacked area of W0, bottom to top:
  - `.area-humans` in `--human`, with the bitten band as `.area-bitten` (`--human` plus a 135° hatch),
  - `.area-zombies` in `--zombie`,
  - `.area-dead` in `--removed`.
- Bands have a 2 px `--surface` gap and are labelled directly at the right edge.
- y ticks at 0/50/100%; x ticks every 30 days ("D30"). The domain is `[0, 365]`, extending to 730 with a 400 ms rescale once the day passes 330.
- **Story markers:** numbered 14 px circles on the top edge for events with `pri ≥ 60` (at most 12, highest priority kept). Hover or focus shows the event text.
- **Intervention diamonds:** for `intervention` events.
- **Ghost lines:** `.ghost-line`, dashed `--ink-2`, showing the humans share, labelled "Without {change}".

**Scrubber** (`#scrubber`):
- A vertical rule with a 16 px handle and a 44 px hit area.
- Keyboard: ←/→ moves ±1 day, PageUp/PageDown ±10, Home/End.
- `aria-valuetext` reads, for example, "Day 143: 5.2 billion humans, 1.9 billion zombies".
- Scrubbing pauses playback and sets `viewDay < sim.day`. The map, tiles, tooltips, panel and leaderboard then read `sim.dayView(viewDay)`, and arcs are suppressed. `#btn-live` returns to the live day.

**Dispatch feed** (`#feed`):
- The newest 50 events with day ≤ viewDay, newest first, in Newsreader 15 px. Events with `pri ≥ 60` get `.pri-high`.
- One landing, one line (realism package 1, §9): an air `arrival`, the same day's `zombieFlight` notice for that country (zombies got through) and the `detected` event it caused fold into one dispatch, for example "China confirms its first cases as zombies walk off a flight from São Paulo (GRU)"; with no arrival that day the detection hosts the notice. The line takes the highest priority among them.
- Clicking an item selects its country.
- `#live` announces events with `pri ≥ 60`, at most one every 5 s.

**Country panel** (`#country`, shown on selection, which also adds `.selected` on the map):
- **Stats** come from the view day.
- **`#cp-origin`:** "Patient zero" / "Infected via Spain · flight MAD→BOG · Day 37" / "Infected via Peru · land border · Day 52". The source name is a link button that selects that country, so the player can walk back up the lineage.
- **`#cp-chart`:** 320×120, a 100% stacked area of S+E / Z / D for this country, with a day axis.
- **`#cp-timeline` chips:** Arrived, Detected, Flights grounded, Borders sealed, Martial law, Collapsed, Fallen / Cleared, each with its day.
- **Why it held or fell:**
  - `#cp-why-text` is generated from `sim.explain(key)`. Example: "Each zombie here makes 1.4 more (Rt). Dense cities ×1.32, winter cold ×0.55, martial law ×0.81." It lists the two factors furthest from 1.
  - `#cp-bars` holds four bullet bars (health system, military, state capacity, guns per 100), each with a world-median tick from `world.medians`.
- **Levers:**
  - `#cp-air` and `#cp-border` toggle the overrides between `closed` and `auto`, with `aria-pressed`. They are disabled for uninhabited countries and in demo mode.
  - `#cp-start` starts a new outbreak in this country with the current setup params and seed.

**World response** (`#response-sliders`): one slider row per response META entry.
- **On change:**
  1. If `sim.day > 0` and the sim has no outcome, make a ghost (`const g = sim.clone()`).
  2. Apply the change with `sim.setParams` or `setOverride`.
  3. Run `g.runTo(maxDays)` synchronously (budget ≤ 150 ms) and store `g.history.humans` as a ghost line.
- Keep at most 2 ghost lines; when a third arrives, drop the oldest.
- In demo mode the sliders work: interacting with them ends demo mode but keeps the run.

**Setup drawer** (`#setup`):
- A right-side drawer on desktop and a full-screen sheet on phone.
- `#pz-select` lists inhabited countries A–Z. `#pz-random` picks one at random weighted by `airPaxM`; app.js may use `Math.random`.
- **Presets and sliders:**
  - Preset radios set every strain slider.
  - Moving any strain slider makes the selected radio "Custom".
  - Strain-card bars (0–1) use:
    - Spread = clamp01(0.45·(β0−0.2)/1.3 + 0.35·ln(incub/0.05)/ln(280) + 0.2·stealth)
    - Ferocity = clamp01(0.6·(β0−0.2)/1.3 + 0.4·(tough−0.5)/1.5)
    - Endurance = clamp01(0.5·ln(halfLife/14)/ln(26.07) + 0.3·coldTol + 0.2·reanim/0.2)
- **Seed:** shown as uppercase base 36. `#seed-reroll` draws a new seed.
- **Scenario code:** `#code-input` shows `ZSim.encode(...)`. `#code-copy` copies it with `navigator.clipboard` inside try/catch; if that fails, it selects the text. `#code-load` decodes the code and fills the form.
- **`#btn-start`** builds a new sim, calls `seedOutbreak(pz, 5)`, renders day 0, closes the drawer, clears ghosts, leaves demo mode and autoplays (unless reduced motion is set). Wrap `history.replaceState(null, '', '#' + code)` in try/catch.

**End card** (`#endcard`): shown when `sim.outcome` is set. It adds `body.is-ended`, pauses playback, and becomes a bottom sheet on phone. `ec-kicker` reads "Final edition · Day {day}".

| type | title | sub |
|---|---|---|
| fell | `The world fell. Day {day}.` | `{humansLeft} people remain. The last stronghold is {holdout}.` |
| contained, humansLeftFrac > 0.99 | `Contained. Day {day}.` | `The outbreak never left {pz}.` if reached = 1, else `{reached} countries hit, {dead} dead.` |
| contained, otherwise | `The dead are gone. Day {day}.` | `It burned itself out, taking {dead} people with it.` |
| survived | `The long night. Day {day}.` | `{humansLeft} humans hold the line against {zombies} undead.` |

- **`#ec-stats`:** peak zombies with day, humans lost, countries fallen out of 175, fastest fall ("Bangladesh: 9 days from first case"), toughest holdout.
- **`#ec-chain`:** chips from patient zero to the last country reached, with SVG plane or footprint glyphs for air and land.
- **Buttons:**
  - Replay (same seed, same params).
  - New seed (a new random seed with the same params).
  - Run 20 futures (the Odds panel).
  - Close (×), which keeps the map visible.
- When the demo ends, the card's primary button reads "Start your own" and opens setup.

**Odds** (`#odds`): runs `ZSim.runHeadless` for seeds `seed+1 … seed+20` (8 below 700 px), with the run's current params and patient zero.
- Run one seed per `setTimeout(0)` slice, updating a progress label.
- `#odds-bar` shows 3 segments: Fell (`--zombie`), Long night (`--removed`), Contained (`--cleared`). Each has a text label.
- `#odds-text`, for example: "In 20 futures: fell 65%, long night 20%, contained 15%. Median humans left 31%."

**Leaderboard** (`#board`, at most 2 Hz): the top 8.
- "Hardest hit" ranks by % of humans lost.
- "Holding out" ranks reached countries by % of humans remaining. Its footer reads "37 countries untouched".
- Rows are buttons that select the country. Hovering a row outlines the country on the map.
- Rows move with FLIP over 300 ms, except under reduced motion.

**Table view** (`#btn-table`): swaps the map for a sortable table with columns Country, Status, Humans left %, Zombies, First case. On phone it shows 3 columns, with Country, Status and Humans % visible.

**Callout** (`#callout`, desktop ≥ 1100 only): one Newsreader label with a hairline leader line, pinned to the current headline's country centroid. It is hidden while scrubbing.

### 5.7 Controls, keyboard, accessibility

Speeds:

| Speed | Days per second |
|---|---|
| 1 | 2 |
| 2 | 5 |
| 3 | 15 |

The loop accumulates elapsed time × speed and calls `sim.step(1)` for each whole day, rendering once per frame.

Shortcuts (ignored while focus is in an input, select or textarea):

| Key | Action |
|---|---|
| `Space` | Play or pause |
| `.` | Step one day |
| `←` / `→` | View day −1 / +1 (Shift: ±10) |
| `1` `2` `3` | Speed |
| `R` | Replay (same seed) |
| `N` | New seed |
| `/` | Focus `#country-search` |
| `S` | Open setup |
| `T` | Cycle theme: system → light → dark |
| `Esc` | Close sheet, drawer or popover |
| `?` | Shortcut help |

Accessibility and other rules:
- **Focus:** a visible 2 px `--focus` outline with 2 px offset on every interactive element.
- **Map paths are not focusable.** Keyboard and screen-reader access is through the search box, the feed, the leaderboard and the table.
- **`#map` aria-label** updates every 10 sim days, for example "Day 120: 31 countries infected, 4 fallen".
- **No** `alert`, `confirm`, `prompt`, `print`, downloads, `fetch` or `XHR`.
- **localStorage** (try/catch around every access) holds only these keys:
  - `zed.theme`
  - `zed.speed`
  - `zed.demoDismissed`
- **Theme:** set `document.documentElement.dataset.theme` to `light` or `dark`, or remove it for system.
- **Reduced motion:** no autoplay, arcs or pulses are static, no transitions or FLIP, and the default speed is 1.

---

## 6. Default state on load (app.js)

1. Read `zed.theme` and `zed.speed` from storage.
2. Build the world with `ZSim.createWorld(window.ZDATA)` and set up the map and timeline.
3. If the hash decodes to a valid scenario, create that sim, seed it, and show day 0 paused.
4. Otherwise run the demo:
   1. Use `params = {...DEFAULT_PARAMS, ...PRESETS[DEMO.preset].params}`.
   2. Run `sim = createSim(world, params, DEMO.seed)`, `seedOutbreak(DEMO.patientZero, DEMO.seedCount)` and `runTo(DEMO.startDay)`.
   3. Draw arcs from `flightsSince(startDay − 3)`.
   4. Show the banner (unless `zed.demoDismissed`) and add `body.is-demo`.
   5. Autoplay at speed 2 unless reduced motion is set.
5. The setup form starts populated with the Shambler preset and patient zero Brazil. The demo scenario is never left in the form.

---

## 7. Tests (Builder A): `node --test test/`

`test/zdata.test.mjs`:
1. The geometry order is kept: there are 177 countries and `countries[i].key` equals the key of geometry *i*.
2. 175 countries are inhabited.
3. Neighbors and links are symmetric and valid, and contain no uninhabited countries. GBR–FRA and DNK–SWE are linked.
4. Centroids are in range, and France's centroid is in Europe (lon between −5 and 10).
5. Airport keys and `country` indices are valid, and every inhabited country with `airPaxM > 0` has at least one airport.
0. Shape: `version` 2, `topo`, `builtAt`, JSON-serialisable, and no `air` block (the engine builds the network).
6. The air network built by `createWorld` (realism package 1): 15,000–30,000 edges, the largest out-degree ≥ 150; every edge joins two flying countries, `perDay` is sorted descending and ≥ `AIR_MIN_PER_DAY`, airports and integer `km` are valid, and each source's `perDay` sums to `D_i`. Every flying country (including Cuba, Sri Lanka, Jamaica, Madagascar, New Zealand, Iceland and the Falklands) has inbound flights; Ukraine and Palestine neither send nor receive; no edge is labelled with a `domestic` airport; `top5Air` holds the five largest partners.
   - 6a. `intlShare` is set exactly for the `INTL_SHARE` countries and the area formula applies elsewhere; Japan's `D_i` is 100k–160k a day, Canada's 70k–110k and the United States' 300k–380k.
   - 6b. Every inhabited country is reachable from Brazil over air, land and link edges.
   - 6c. An explicit `zdata.air` edge list (the old format) is honoured as given.
   - 6d. `data/borders.json` names GeoNames and CC BY 4.0, lists every land border pair exactly once (311; the empty ones, such as Finland–Norway and China–Kyrgyzstan, with 0 on both sides) with integer populations, each a land border; ZDATA carries the same pairs; the South Korean side of the DMZ is the more populous; 12–21 closed borders (21 since realism package 2), each a land border with a reason and `0 < mult ≤ 0.1`, including KOR–PRK (≤ 0.05), CHN–IND, IND–PAK, ARM–TUR, ARM–AZE, DZA–MAR, ISR–LBN, ISR–SYR and BTN–CHN.
   - 6d2. `node tools/borders.mjs` rebuilds `data/borders.json` byte for byte from the repo's files.
   - 6d3. Empty borders get the floor on both sides (Finland–Norway, China–Kyrgyzstan, Qatar–Saudi Arabia, Botswana–Namibia), so a populated border couples more strongly than an empty one; on every land edge `B_ij ≤ pop0_i` and `share_ij ≤ 1`.
   - 6e. Every inhabited country has 12 monthly means between −45 and 42 °C; Russia's and Canada's annual means are above 0 °C; seasons flip across the equator (Russia's January is colder than its July, Australia's warmer).
7. Overseas-territory borders: France–Brazil and France–Suriname are detected (> 6000 km) and are not neighbours; France keeps its European borders; every off-main pair is dropped exactly when it is over 1500 km and not allow-listed; USA–Canada, Kaliningrad, Northern Ireland, East Thrace, Cabinda, Papua, West Timor and Malaysia–Thailand stay.
8. Every country has a boolean `the`, true for exactly the `THE_ISO3` list.

`test/sim.test.mjs` (build the world once with `buildZData`):
1. **API shape.**
   - Every static member in §3.1 exists.
   - `PARAM_META` has 13 entries in order, and every preset value is in `steps`.
   - `encode` then `decode` round-trips every preset and 20 random step combinations.
   - `strainOf` recognises each preset.
2. **Determinism.** For Shambler and Sprinter from `076`, seed 7, run 365 days twice. A hash of `history.*`, `hist.*` and `events` must be identical; seed 8 must differ.
3. **Conservation and non-negativity.** For each preset, check after every day for 730 days:
   - `massError() < 1e-9`,
   - all compartments ≥ 0,
   - discrete-mode countries hold integers,
   - no country has `0 < M < 1`.
4. **No atto-zombies.** Shambler from `076`, seeds 1–10: on day 3, the number of countries with M > 0 is at most 3.
5. **Personalities.** Seeds 1–6 × patient zeros [`076`, `356`, `566`, `276`, `392`]. The bands are wider than what the prototype measured on this exact set: Shambler contained 20%; Sprinter fell 100% (median day 140); Lurker median reach 162; Revenant fell 93%.
   - Shambler: contained ≥ 10%, fell ≤ 10%, and the median `humansLeftFrac` of non-contained runs is ≥ 0.65.
   - Sprinter: fell ≥ 60%, with the median fell day ≤ 220.
   - Lurker: the median `countriesReached` is ≥ 120, and contained is ≤ 25%.
   - Revenant: fell ≥ 40%, and the median `humansLeftFrac` of non-contained runs is ≤ 0.5.
6. **Islands.** Shambler from `076`, seeds 1–10 (counting a country that was never reached as +∞):
   - By day 180, New Zealand (`554`) is reached in ≤ 2 runs and Paraguay (`600`) in ≥ 6. (Before realism package 1 the New Zealand band applied to the whole run; it encoded the top-24 network's isolation of New Zealand, §2.12.)
   - Japan's (`392`) median `firstDay` is greater than Paraguay's.
   - In every run that reaches New Zealand, Paraguay was reached first.
7. **Origin matters.** Shambler with `maxDays` 200: patient zero in Iceland (`352`) is contained in ≥ 50% of 20 seeds; Nigeria (`566`) in ≤ 10%.
8. **Levers matter.** Shambler:
   - From `076`, seeds 1–6: mean humans left with `military: 2` exceeds `military: 0.5` by ≥ 0.15.
   - On the §7 set (the five patient zeros of test 5 × seeds 1–6, 30 runs): the contained count with `surveillance: 4` is ≥ the count with `surveillance: 0.25`. (Re-based in package 4, October 2026, with the user's approval; see the note below and §12.6.7.)
   - From `076`, seeds 1–6: mean humans left with `travelPolicy: 3` is ≥ `travelPolicy: 0`.
   - **Note on the surveillance check (re-based after a failure was seen).** Until package 4 it was judged like the other two checks, on Brazil (`076`) with seeds 1–6. On the package-4 engine it gave contained 1 → 0. Seed 2 at surveillance 0.25 dies out by itself on day 11 in São Paulo's pool, before anything travels (5 bitten, at most 4 zombies, then 0). Surveillance 4 contains none of seeds 1–6. No lever in the calibration ladder moved either side. The failure was chance, not the lever: on the §7 set the same lever gave 4 → 7 contained of 30 runs, and over 300 Brazil seeds (contained by day 120) 8 → 16. (On the engine re-calibrated after the approved fixes of §12.17, the §7 set gives 4 → 8, and Brazil's six seeds alone still give 1 → 0.) The user approved judging the check on the §7 set instead, and the change was made **after** the 1 → 0 failure had been seen. The military and travel-policy checks keep their original definition.
9. **Sub-step accuracy.**
   - Setup: each preset, seeded with 1000 in `566` and `050`, with `{travel:false, responses:false}`.
   - The auto sub-step run against `substeps: 64` must agree on peak-Z day within `max(3, 10%)` and on peak Z within 10%.
   - The same check also runs at the infectivity extreme: Shambler `beta0` 1.5 from `566`, Shambler `beta0` 1.5 with `toughness` 2 from `050`, and Lurker `beta0` 1.5 from `566`.
10. **Interventions.**
    - `clone()` then step both copies 100 days: their histories are identical.
    - `setParams({travelPolicy:3})` on one copy emits an `intervention` event and leaves the other copy unchanged.
    - `setOverride(key, {air:'closed'})` sets `AIR_CLOSED|AIR_FORCED` the next day.
    - `setParams({beta0:1})` throws.
11. **explain.**
    - Every field is finite.
    - Sprinter from `566` (responses off) has `Rt > 1` on day 5.
12. **Performance.** For each preset, `createSim` plus 730 steps from `076` with full history takes under 1000 ms (assert). Log the time; the target is under 250 ms. `runHeadless` takes under 200 ms.
13. **Demo.** `DEMO` meets the criteria in §3.1, and the preferences: air arrivals on ≥ 2 continents outside South America on the first frame, no arrival across the French Guiana border, and the run falls between days 100 and 130.
13b. **Names and outcome text.**
    - `nameOf` gives "the United States", "The United States" with `cap`, "United States" with `article: false`, and `""` for an unknown key.
    - Every preset from patient zeros USA, Netherlands, Philippines, UK, DR Congo and Brazil (seeds 1–2, with overrides on USA and the Netherlands): no event text has an article-taking name without "the" ("in United States", "from Netherlands", "^United States"), a lower-case "the" at the start, or a doubled article.
    - The outcome event's text equals the app's end-card title for fell, contained and the long night.
14. **Review regressions.**
    - Fortress, then Lax at alert+1: no flights are grounded afterwards, closures in effect stay, and the run differs from staying on Fortress and tracks Lax-from-start. Fortress → Measured keeps the original date of each closure whose trigger still holds.
    - `cleared`/`fizzled` only after `CLEAR_DAYS` empty days (or a contained end). A martial-law declaration after a clearing needs `Z/P > LOCK_Z` since that clearing. `lockDay` is the first declaration.
    - A country that falls while collapsed keeps `AIR_CLOSED` and has no isolation, capture or military term in `explain`.
    - `detected.lagDays` counts from the latest (re)arrival, and the text says "after the infection returned" after a fizzle.
    - `encode` clamps like `createSim` and throws for an uninhabited patient zero.
    - After the outcome, `setParams`, `setOverride` and `seedOutbreak` change nothing. `holdout` is never patient zero.
15. **Realism package 1** (`R1`–`R5` in `test/sim.test.mjs`):
    - R1 climate: every country's `tMonthly` reaches the world unchanged; each month's mean sits on its middle day; no day-to-day step exceeds the steepest month-to-month slope (including 31 December → 1 January); `T` stays within the monthly range.
    - R2 land borders: `pop0_i · share_ij = pop0_j · share_ji` on every land edge (the same daily capacity both ways) with symmetric `mult`; `borderScale` between 1 and 100; the DMZ and China–India multiply by ≤ 0.05 and USA–Canada by 1; Canadians cross to the United States more often per person than Americans to Canada; Shambler from South Korea reaches North Korea overland in ≤ 2 of 16 runs, and in ≥ 10 without the closed-border list; with flights off, Shambler from India reaches China overland from India in ≤ 2 of 16 runs while China is still reached overland (through Myanmar) in ≥ 12.
    - R3 in-flight turning: `flightTurn` gives 4.25 h and the closed-form p1, p2 for 1000 km; a Sprinter passenger survives bitten with < 0.1% (E2) and < 1% (E1), a Lurker rarely turns; longer flights turn more; the engine's per-edge cache matches `flightTurn`; Sprinter air records on 500–1500 km trips carry < 1% still-bitten passengers.
    - R4 zombie flights (one heavy Brazil → Portugal route): mass conserved, compartments non-negative and integral every day; on every record `count ≥ zombies ≥ contained ≥ 0`, and a fully contained flight never seeds; on the first arrival day Portugal's X, Z and E match the record exactly; the `zombieFlight` event carries the counts and the right text, raises the global alert, and the country detects that day unless all were contained; both outcomes (held, through) occur.
    - R5 zombie flights in normal runs: every record carries numeric `zombies`, `contained` and `km` (0 for land and link); notices have priority 30, 50 or 70 and valid counts; the global alert comes no later than the first notice plus `GLOBAL_ALERT_DELAY`; there are notices, contained notices and detections by flight.

`test/realism.test.mjs` checks the realism harness: the reference files load and carry their source and licence, Spearman's ρ handles ties, and a two-seed run of `tools/realism.mjs` on the frozen baseline returns every metric and row.

Builder B adds `test/build.test.mjs`. It runs the build function on a temp directory (export `build({root, outFile})` from build.mjs and run it only when the file is invoked directly) and asserts:
- every placeholder is replaced,
- there is no stray `</script` inside the inlined content,
- the pinned CDN URLs are present,
- `<title>Zed Atlas</title>` is present,
- the size is under 2 MB.

---

## 8. Acceptance checklist (reviewers)

**Build and contract:**
- [ ] `npm run build` produces `dist/index.html`; `npm test` passes.
- [ ] The only external requests are the two pinned CDN scripts and Google Fonts. There is no fetch or XHR.
- [ ] The title is exactly "Zed Atlas". There are no `alert`/`confirm`/`prompt`/`print` calls and no downloads.

**First load:**
- [ ] The first paint shows the demo mid-outbreak: tinted countries, arcs, a headline and dispatches.
- [ ] The demo autoplays; under reduced motion it is paused.
- [ ] The banner tells the user how to start their own outbreak.
- [ ] A user can start an outbreak from a map click (panel → Start outbreak here) and from setup in at most 2 clicks.

**Simulation behaviour:**
- [ ] Presets feel different. Sprinter usually ends in "The world fell" within about 6 months. Lurker spreads before anyone detects it. Shambler is often contained. Revenant grinds slowly.
- [ ] Moving a response slider mid-run creates a ghost line and an intervention diamond, and the dispatch feed logs it.
- [ ] "Ground flights" and "Seal borders" in the country panel work and show on the map (slashed airport rings, dashed outline).
- [ ] Scrubbing back to any day updates the map, tiles, panel and feed consistently; "Back to live" returns.
- [ ] The end card appears for all three outcome types, with a correct summary and a working spread chain.
- [ ] Odds runs 20 futures without freezing the page, under 3 s on a laptop.
- [ ] Same seed and settings replay identically (Replay button, scenario code).

**Visual and accessibility:**
- [ ] Light and dark themes both follow the system and the toggle. There is no hard-coded colour in app.js, and the canvas recolours when the theme changes.
- [ ] At 375–400 px: no horizontal page scroll, 16 px gutters, sticky transport, bottom-sheet panels, 44 px touch targets, and the map remains usable through the region chips and search.
- [ ] Every control is reachable by keyboard, focus is visible, shortcuts work, and the scrubber is operable by keyboard with meaningful `aria-valuetext`.
- [ ] All numbers use tabular figures. Fonts are Archivo and Newsreader only. There are no emoji, no purple gradients and no acid green.
- [ ] Under `prefers-reduced-motion` nothing animates; static arcs and rings stand in.
- [ ] At speed 3, frame time stays smooth: the DOM is touched only on class changes, and arcs are capped.

## 9. Amendments from the review round (these supersede §5–§8 where they differ)

The engine changes from the review are folded into §2 and §4 above. The UI changes below are not, so this section is authoritative for them. `src/index.html` and `test/build.test.mjs` hold the current DOM skeleton.

**Map and layout**
- The map is a flat chart: `rect.ocean` fills the whole plate, the 30° graticule is clipped to it (`#map-clip`), and no sphere outline is drawn. The projection is `d3.geoEqualEarth().rotate([-11, 0])`, so no country straddles the plate's edges. The map callout swings to the left of its point near the right edge, and below it near the top.
- Region chips are World, N. America, S. America, Europe, Africa, Asia and Oceania (`data-region` = `world`, `n-america`, `s-america`, `europe`, `africa`, `asia`, `oceania`). Each zooms at least 1.6× over World. On phones they sit in two rows of 4 and 3.
- Desktop: the timeline is 200 px tall. Leaderboard and "Was it luck?" sit in `#extras`, a two-column row under the timeline. The rail holds the end card, country panel, response levers and dispatches, and the dispatches fill the rest of the rail and scroll inside it.
- Tablet and phone order: map, map tools, transport, timeline, response, dispatches, leaderboard, odds.
- Phone: `#transport` sits in the page flow inside `#transport-slot`. Once the page scrolls past it, it docks to the bottom of the screen and the page gains bottom padding.
- Short desktops (height ≤ 920 px) get compact tiles and headline.

**Timeline and charts**
- A solid log-scale line for active zombies (`.line-zombies-log`) and a dashed one for bitten (`.line-bitten-log`) sit on a right-hand axis with ticks at 1, 1K, 1M and 1B, with direct labels. The country chart carries the same two lines for that country. (How the direct labels share the right end is under "Polish round" below; tick labels are never hidden.)
- Story markers are HTML buttons in `#story-bar` (`role="toolbar"`, one tab stop, arrow keys and Home/End move between them), placed at their true day. Where two would be closer than 18 px, the higher-priority one stays (ties: the earlier day), at most 12. Hover or focus shows `#story-tip`.
- Hovering an intervention diamond shows "Day N · order". On an intervention day the scrubber's `aria-valuetext` ends with "Orders: …", and a visible tip shows while it has keyboard focus.
- Ghost and projection runs start 250 ms after a change, are cancelled by a newer change, and run in short slices, as do the 20 futures.

**Panels, feed and end card**
- Tiles show 3 significant figures ("8.11B", "189K"); `ZSim.fmtCount` is unchanged elsewhere.
- Dispatches of the same type on the same day, all below priority 60, fold into one line with a link per country and an inline "and N more".
- The country panel's start button reads "Start a {Strain} outbreak here" and leads the panel in demo mode, with a "Change strain" link (`#cp-strain`) that opens setup with that country and strain filled in. "Ground flights" is disabled for a country with no air routes, and "Seal borders" for one with no land borders or links; `#cp-note` gives the reason.
- The holdout on the end card is never patient zero, and reads "None" when there is no candidate.
- For a fallen world the end card, headline and feed read "The world fell. Day N." (the engine's outcome event text is the same since the post-review engine pass; see below), and the subtitle names the rule that ended the run and the country that "has held out longest". The fallen strip on the tile has a tick at the world-falls count. At the natural end the page does not scroll: a "Final edition" pill (`#final-pill`) over the map, or floating at the bottom of the window when the map is out of view, scrolls to the end card and focuses its title.
- After the end the response sliders are disabled with a note. Any intervention clears the odds result. Replay does not keep mid-run changes, and its tooltip says so.
- Scenario-code messages go to their own status line, `#code-status`, not `#live`.

**Focus and keyboard**
- Desktop: closing the country panel or end card returns focus to the control that opened it, or to Play. Starting a run from a control that then disappears moves focus to Play.
- Phone: Tab and Shift+Tab wrap inside an open bottom sheet. Closing a country sheet that replaced the end card brings the end card back.
- Inside the setup drawer or help popover only Esc and "?" act as shortcuts.
- Table rows are updated in place and keep focus while playing. Their order is frozen while a pointer is pressed on a row, for up to 2 s.

**Robustness**
- `frame()` schedules itself once per screen refresh, and playback stops while the tab is hidden.
- If a CDN library fails to load, the headline reads "The atlas could not load" and one notice with a Reload button replaces the tiles, map, rail, masthead tools, banner and day stamp.

**Theme tokens**
- Text-only tokens `--zombie-text`, `--human-text` and `--removed-text` are defined in all three theme blocks for coloured text on the paper; the fill tokens are unchanged.

**Engine and data (post-review pass; folded into §2.8, §2.9, §3.1, §3.5 and §4.1 above)**
- Overseas-territory borders are dropped from `neighbors`: France no longer borders Brazil or Suriname through French Guiana. The builder prints every off-main border it finds and what it did with it.
- Each ZDATA country has a boolean `the`, and `ZSim.nameOf(world, keyOrIndex, {cap, article})` gives "the United States" / "The United States" / "United States". Every engine event text uses it; the UI uses it for running text too.
- The outcome event's text is the end card's title: "The world fell. Day N.", "Contained. Day N.", "The dead are gone. Day N." or "The long night. Day N.", so the headline, the dispatch and the end card agree.
- `ZSim.DEMO` is seed 483, startDay 20 (was 218). Its first frame shows air arrivals in the United States, the United Kingdom, Canada and Japan, and the world falls on day 115. (Superseded by realism package 1, below: seed 401; since realism package 2, seed 441.)

**Polish round (UI; supersedes the bullets above and §5.6 where they differ)**
- *Names in running text* come from `ZSim.nameOf`: "Began in the United States", "Infected via the Dominican Republic", "across the border from the Dominican Republic", "4 countries fall: the Gambia, Oman, …" (the link stays on the bare name), the map callout, `#cp-note`, `#live` and the end card's subtitle and stats ("The United States has held out longest"). A possessive of a plural name takes a bare apostrophe ("Without the United States' flight ban"). Titles, the table, the leaderboard, dropdowns and the end card's chain chips keep the bare name, as does the list-style scenario-code message ("Scenario loaded: Iceland, Shambler strain, seed 5.").
- *End card.* A contained run's last row is "Last to clear: {Name}, on day N" (the last country to declare itself zombie-free, on the day its dispatch says so; ties on that day go to the one whose infection lasted longest), not "Toughest holdout". Subtitles: fell, "Half the world's nations (89 of 175) are gone. 1.9 billion people still hold out in 86 countries. The United States has held out longest." (or "Fewer than one in ten people are left: … still hold out." when that rule ended it); contained, "The outbreak never left {name}." or "{n} countries hit, {dead} dead."; the dead are gone, "The last zombie fell on day N, at a cost of {dead} lives."; long night, "{humans} humans hold the line against {zombies} undead."
- *Timeline after the end.* An ended run's domain closes in on the run over 400 ms (at once under reduced motion): the last day (or the longest ghost line) plus room for the direct labels, rounded up to 10 days when it is at most 180 and to 30 days otherwise, never below 60 or above 365/730. Short charts label every 10 days. Story markers, diamonds, ghosts, log lines and the scrubber follow the new scale. Replay and new runs return to 365.
- *Right-end labels.* Humans/Bitten/Zombies/Dead, the two log-line labels and the ghost labels are placed in one pass. Each takes the free spot nearest the point it names, never on another label, a right-axis tick label, the scrub handle or an order diamond, and always inside the chart; a band label stays inside its band. A label goes into the right-axis column only when nothing else fits, and a label with no free spot is hidden. Tick labels are never hidden. A ghost label that lands over the bands sits on a paper chip (`.ghost-label-bg`).
- *Was it luck?* Before a run: an outlined "20 futures" (8 on phone), one sentence, a dashed placeholder bar and the button. After: a large "N% of futures fell" (or "reached the long night" / "were contained"), with ", like this one" once this run has ended the same way, then the bar, the summary line and the button.
- *Phone sheets* have no grabber or swipe gesture; they close with × or Esc.
- *Setup follows the run on screen.* When a run of the visitor's own starts (including a quick start from the demo) or the demo is left by an intervention, the setup form adopts its patient zero, strain and start month. The panel's start button therefore names the strain on screen ("Start a Sprinter outbreak here" after a quick start from the Sprinter demo).
- *Countries with nothing to close.* For a country with no land borders or links, the tooltip reads "Borders: None", the panel shows no "Borders sealed" chip and the map draws no sealed outline; with no air routes the tooltip reads "Flights: None" and there is no "Flights grounded" chip. The engine sends no "seals its borders" dispatch for such a country (§2.6 step 8).
- *Panel wording.* `#cp-note` says "It has already grounded its flights and sealed its borders on its own." when the country closed without an order. A cleared country's why-text reads "The infection is gone. If it came back today, each zombie would make {Rt} more (Rt)." plus its two strongest factors.

**Realism package 1 (engine and data, October 2026; folded into §2.2, §2.3, §2.5, §2.6, §2.8, §2.9, §2.11, §2.12, §3, §4.1 and §7 above)**

The first package of the realism roadmap. Every change comes with before/after numbers from `tools/realism.mjs` (README, "Realism checks"); the pre-package engine and ZDATA are frozen in `tools/baseline-v2/` as the "before". No preset value or calibration constant changed.
- *Climate (§2.2):* 12 population-weighted monthly normals per country (`data/climate.json`) replace the annual `tempC` with a latitude cosine.
- *Air (§2.8):* a dense gravity network built by `createWorld` from every airport pair (edges under 1 passenger a day dropped), in place of the top-24 network in ZDATA; national international shares for the seven largest outliers; one air random stream per source country (§2.11).
- *Land (§2.8):* crossings scale with the population living near each side of the border (every land pair, floored, capped at the country's population), with the same daily capacity both ways; 17 closed or near-impassable borders multiply crossings by 0.01–0.1 (`data/borders.json`, built by `tools/borders.mjs`).
- *In flight (§2.8):* bitten passengers can turn mid-flight (flight time 3 h + km/800 h) and land as zombies; airport crews hold a share of them; a zombie flight is noticed (`zombieFlight`), raises the global alert if none is set, and makes an undetected country detect the outbreak.
- *Calibration (§2.12):* every §7 band holds without tuning. Two expectations changed with the network: the island test counts New Zealand by day 180 (§7 test 6), and the demo is seed 401 with a fall window of 100–130 (§3.1, §7 test 13).
- *Before → after* (`tools/realism-baseline.json` → `tools/realism-after.json`; 7 → 0 failing rows of 18):

  | Check | Before | After | Target |
  |---|---|---|---|
  | COVID arrival-order ρ (170 countries, 40 seeds; in-sample, §2.12) | 0.552 | 0.739 | ≥ 0.70 |
  | H1N1 arrival-order ρ (128 countries) | 0.664 | 0.714 | ≥ 0.70 |
  | South Korea → North Korea overland (Shambler, 16 seeds; North Korea reached 16 → 4) | 16/16 | 0/16 | ≤ 2/16 |
  | India → China overland, flights off (3/16 without the closed list) | 15/16 | 0/16 | ≤ 2/16 |
  | Russia / Canada annual mean temperature | −5.1 / −5.1 °C | 5.4 / 7.4 °C | > 0 °C |
  | Monthly temperature error, 36 countries × 12 months | 5.07 °C | 1.16 °C | — |
  | Sprinter passengers still bitten after a ~1000 km flight (expected under the turning law) | 100% | 0.4% | < 1% |
  | Median detection lag (Shambler) | 21 days | 13 days | — |
  | Demo | seed 483, falls day 115 | seed 401, falls day 114 | days 100–130 |
  | ZDATA / page size | 594 / 929 KB | 271 / 634 KB | page < 2 MB |

- *Engine facts the UI uses:*
  - Event type `zombieFlight` (§2.9): text "A flight from {city} ({IATA}) lands in {name} with zombies aboard", ending "; airport crews contain them" when all were held; priority 70 (raised the global alert), 50 (zombies got through) or 30 (all held); data `{from, fromAirport, toAirport, zombies, contained, alert}`.
  - `detected` events can carry `data.flight: true` (zombies walked off a plane), usually with a lag of 0 days.
  - Flight records gain `zombies`, `contained` and `km` (§3.3); `count − zombies` landed still bitten.
  - `world` gains `intlShare`, `airDaily`, `tMonthly`, `hasTM`, `landShare`, `landMult`, `landB`, `borderScale` and `tempAt(i, doy)`; `ZSim.flightTurn(incubDays, km)` is new; `CONSTANTS` gains eight entries (§2.3).
  - `history.newDeaths` includes passengers who turned in flight.
  - ZDATA is version 2: no `air` block; countries carry `tMonthly` and, for seven of them, `intlShare`; airports may carry `domestic`; new top-level `borders` and `closedBorders`.
- *How the UI shows it (`src/app.js`, `src/styles.css`, `src/index.html`):*
  - Arcs and legend: §5.4 and §5.5 (a hollow vermilion square when zombies walk off, a green × when crews hold them; tokens `--fx-zombie-flight` and `--fx-held` in every theme block).
  - Dispatches: one line per landing (§5.6). Other same-day zombie flights fold into groups: "Zombies fly into N more countries" (arrivals), "N countries confirm their first cases as zombies walk off flights", "Flights land with zombies aboard in N countries" (notices with no arrival or detection that day) and "Airport crews hold zombies on flights into N countries". The run's first zombie flight leads like a priority-70 event (red bar, headline, story marker, `#live`), unless its line already ranks higher. These lines carry the map's mark under the day stamp (the × has empty CSS alt text, so screen readers do not read it). A detection by flight with no notice that day reads "{Name} confirms its first cases as zombies walk off a plane", not "0 days after arrival". In grouped lines an article shares a no-wrap span with its country's name.
  - The callout beside the headline country reads "Zombies fly into {name}" or "{Name}: zombies held at the airport".
  - Tooltip and panel: the first-case line adds " · arrived as zombies" or " · arrived as zombies and bitten" (the app reads it from each day's flight records as the live run steps).
  - Credits: the help popover (`#help`, named by both of its headings, "Shortcuts" and "About the data"; the "?" button reads "Shortcuts and data sources") has an "About the data" section: Natural Earth (public domain), NOAA PSL GHCN_CAMS 1991–2020 with NOAA's credit line, GeoNames (CC BY 4.0) for the population weights and border populations, the curated closed borders, the estimated country attributes and airport traffic, and the JHU CSSE COVID-19 (CC BY 4.0) and 2009 H1N1 references as test-only data that is not in the page.
- *Data and licences:* temperatures NOAA PSL GHCN_CAMS 1991–2020 normals, with NOAA ETOPO1 elevations and NCEP/NCAR Reanalysis 1 for Antarctica (no restrictions; credit "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov"); population weights and border populations GeoNames cities15000 (CC BY 4.0); border geometry Natural Earth (public domain). Nothing derived from OpenFlights (ODbL) is shipped. The validation references in `data/reference/` (JHU CSSE CC BY 4.0, Wikipedia CC BY-SA 4.0, Open-Meteo/ERA5 CC BY 4.0) and `data/raw/` are never inlined into the page.

**Realism package 2 (engine and data, October 2026; specified in §10, which stays authoritative where it differs from §2–§8)**

The second package of the realism roadmap: survivors who hide, behaviour that adapts and border-crossing volumes. The engine after package 1 and its ZDATA are frozen in `tools/baseline-v3/` as the "before", with every harness metric in `tools/realism-v3-full.json` (`--baseline-v3`, 40 seeds); the "after" is `tools/realism-v4.json`. No preset value changed, and the calibration pass changed no constant (§2.12).
- *Survivors who hide (§10.2):* a compartment R per country of people in hiding, filled once zombies are more than 1 in 1,000 of the crowd, up to 2% + 8% × the rural share of the population; hideouts are breached at 3% of the street bite rate, and hiders come out (5% a day) once zombies fall below 1 in 10,000. Hiders count as humans everywhere but never travel or fight. Bites, kills and breaches divide by `max(P, 0.3·pop0)`. FALLEN now means fewer than 10% of the people are left in the open (`FALL_FRAC` 0.10). A hidden test hook, `runOn`, keeps a run going past its outcome (`sim.endedAt`).
- *Behaviour that adapts (§10.3):* fear from a 7-day average of local attacks, fading over 30 days, worn down by fatigue and scaled by trust in the government, cuts contact by up to 30% (the larger of fear and curfews) and travel demand by up to 40%; the collapse "panic" ×1.15 is gone. Responders learn: α ×0.97 rising towards ×1.35 as a country destroys zombies. A new response lever, internal cordons (Off, Hot zones, Nationwide), at `PARAM_META[12]`; scenario codes are Z2 with 14 digits, and Z1 codes still load with cordons Off. `ZSim.VERSION` is "2".
- *Border-crossing volumes (§10.4):* bitten people cross US–Mexico and US–Canada in proportion to the 2024 BTS inbound volumes, and every other pair by the package-1 border-population proxy × an openness class (49 open pairs ×2: Schengen, the Common Travel Area, the Union State, India–Nepal, India–Bhutan and CA-4; 224 normal; 17 restricted ×0.3; 21 closed, the package-1 list plus Finland–Russia, Russia–Ukraine, Belarus–Ukraine and Cambodia–Thailand at 0.05). Zombies cross by border length and terrain (the Darién Gap 0.2). ZDATA is version 3.
- *Calibration (§2.12):* every §7 band, every package-1 target and the package-2 targets with a threshold hold at the design values. DEMO was re-picked: seed 441 (§3.1, §7 test 13). FALLEN changed meaning (fewer than 10% left in the open; package 1 used 1%), so the rows marked † below are not comparable across the columns: at package 1's line the new dynamics collapse more slowly (Sprinter's world never falls, the demo survives). One approved target is not met: second waves in play (§10.8.4). The user has since decided that the row is report-only (§11.12).
- *Before → after* (`tools/realism-v3-full.json` → `tools/realism-v4.json`; 4 → 0 failing rows of 22; † fall-based):

  | Check | Before (v3) | After | Target |
  |---|---|---|---|
  | Survivor tail, Sprinter from Brazil run on to day 730: Brazil · world · median fallen country † of 50M+ | 0.0007% · 16.9% · 0.01% | 1.93% · 29.1% · 2.4% | 1–5% · 20–35% · 1–5% |
  | Countries fallen † by day 730 in those runs | 104 | 110.5 | keep ≥ 95 |
  | The same runs for Revenant (report only): median fallen country † of 50M+ at day 730 · at the outcome | 0.04% · 0.11% | 0.08% · 1.5% | none (the tail target is Sprinter's) |
  | US land arrivals, Mexico : Canada (BTS 2024: 3.94; data plumbing) | 1.28 | 3.94 | 1.97–7.88 |
  | Bitten people leaving the US by land: share going to Mexico (Lurker from the US, days 1–120) | — | 78.4% (79.8% at equal prevalence) | — |
  | COVID · H1N1 arrival-order ρ (40 seeds) | 0.739 · 0.714 | 0.739 · 0.712 | ≥ 0.70 |
  | South Korea → North Korea · India → China (flights off), first reached overland | 0/16 · 0/16 | 0/16 · 0/16 | ≤ 2/16 |
  | Shambler contained · humans left (non-contained) | 27% · 0.74 | 27% · 0.78 | ≥ 10% · ≥ 0.65 |
  | Sprinter fell † · median fall day † · humans left | 100% · 116 · 0.22 | 100% · 110 · 0.35 | ≥ 60% · ≤ 220 |
  | Lurker reached · contained | 174 · 0% | 174 · 0% | ≥ 120 · ≤ 25% |
  | Revenant fell † · humans left (non-contained) | 90% · 0.40 | 93% · 0.47 | ≥ 40% · ≤ 0.5 |
  | Package 2 at package 1's FALLEN line (`FALL_FRAC` 0.01): Sprinter fell · Revenant fell · demo | 100% · 90% · falls day 114 | 0% · 93% · survives to day 730 | reading aid, not a target |
  | Second waves as played (4 strains × 5 patient zeros × 3 seeds) | 1 in 7,399 | 0 in 7,628 | the approved target is not met; report-only, decided by the user (§11.12) |
  | Epidemic width as played (days at or above half the peak; v3 had it too): Shambler · Sprinter · Lurker · Revenant | 79 · 18 · 86 · 92 | 80 · 17 · 95 · 74 | — |
  | Demo † | seed 401, falls day 114 | seed 441, falls day 106 | days 100–130 |
  | Run with full history: Shambler, Sprinter, Lurker, Revenant | 79, 26, 106, 70 ms | 87, 25, 112, 68 ms | < 250 ms |
  | ZDATA / page size | 271 / 634 KB | 283 / 684 KB | page < 2 MB |

- *Engine facts the UI uses:* §10.6 (API list), §10.9 (UI hooks) and §10.12 (the engine contract).
- *Data and licences:* U.S. Bureau of Transportation Statistics Border Crossing/Entry Data 2024 (public domain; `data/reference/bts-border-crossings.json`, raw responses in `data/raw/`), border lengths from Natural Earth (public domain), border elevation from NOAA ETOPO1 (public domain), border populations from GeoNames (CC BY 4.0); the openness classes are curated in `tools/borders.mjs`, each with its reason. Eurostat is not used (it has no pair-level counts inside Schengen). Nothing derived from OpenStreetMap or OpenFlights (ODbL) is shipped.


**Realism package 3 (engine, data and validation, October 2026; specified in §11, which stays authoritative where it differs from §2–§8)**

The third package, "trust and coverage": held-out validation, announcement delays and cover-ups, sea routes, small countries and an in-app "How it works" guide; second waves stay report-only by the user's decision. The engine after package 2 and its ZDATA are frozen in `tools/baseline-v4/` as the "before", with every package-3 metric, held-out rows included, in `tools/realism-v4-full.json` (`--baseline-v4 --heldout`, 40 seeds); the "after" is `tools/realism-v5.json`, and `tools/heldout-ladder.json` gives the arrival rows stage by stage. No preset value changed, and the calibration pass changed no constant (§2.12, §11.9.5).
- *Held-out validation (§11.2):* SARS 2003 (WHO's summary table of probable cases, date of onset of the first probable case; WHO terms, test-only) and mpox 2022 (WHO's validated series via Our World in Data, CC BY-NC-SA 3.0 IGO, test-only), scored with the COVID/H1N1 instrument and never targeted: off by default in the harness, unreadable to tuning tools (`tools/heldout-guard.mjs`), every computation in an exposure log, the data frozen and hashed before the first measurement on the new engine. Every arrival row now has a 90% country-bootstrap interval and two naive baselines (distance, airport size); `--compare` gives a two-stage paired interval. COVID and H1N1 gain full-set rows (the small countries unfolded).
- *Announcements (§11.3):* detection is not announcement. A government that detects its outbreak plans the announcement after Poisson(`ANN_MEAN`·(1 − govIndex)) days (`ANN_MEAN` 20) and is **Denying** until then (`FLAG.DENYING`, `state.announceDay`); a daily leak (`LEAK_BASE` 0.02 × (1 + log10(1 + Z))), martial law, collapse, a fall or zombies walking off a plane force it out. It fights at home from detection, but the global alert, its own closures and cordons, and its neighbours' and air partners' triggers wait for the announcement. Bitten air passengers can be confirmed after entry as imported cases (`IMPORT_P` 0.3, × `IMPORT_PRE` 0.3 before the alert), announced at once. New events `coverup` and the "never admitted" clearing.
- *Sea routes (§11.4):* `data/sea.json`, 41 curated routes (25 ferry corridors, 16 boat routes, 12 of them one-way), each with its sources, ports and documented daily crossings (flat `SEA_FERRY_VOL` 2,000 or `SEA_BOAT_VOL` 200 where no count is published). Only bitten people sail; from a state whose government is down every route carries max(volume, 200) × `SEA_EXODUS` (10), with an `exodus` dispatch. No route touches New Zealand or Iceland.
- *Small countries (§11.5):* the 27 UN members and Chinese SARs of 30,000+ people that the 110m map does not draw (Singapore, Hong Kong, Macao, Bahrain, Malta and 22 more) are real countries (indices 177–203, `world.point`), with their own data, climate, airports (SIN, HKG and BAH re-keyed from Malaysia, China and Saudi Arabia), land borders (8 pairs) and links, drawn as dots. The world-falls rule keeps v4's set, the 175 countries drawn as shapes (88 to fall); `fastestFall` and the rankings need 1M+ people. ZDATA is version 4, `ZSim.VERSION` "3"; scenario codes stay Z2.
- *Before → after* (`tools/realism-v4-full.json` → `tools/realism-v5.json`, as re-measured after the final review's BHS–USA volume fix; 29 of 29 rows with a target pass, 26 of 29 measured on v4, where the other three are n/a):

  | Check | Before (v4) | After | Target |
  |---|---|---|---|
  | COVID ρ, map set (n=170) · full set | 0.739 [0.654–0.806] · = map set | 0.750 [0.666–0.814] · 0.741 [0.657–0.806] (n=197) | ≥ 0.70 both |
  | H1N1 ρ, map set (n=128) · full set | 0.712 [0.624–0.781] · = map set | 0.733 [0.654–0.793] · 0.752 [0.685–0.807] (n=152) | ≥ 0.70 both |
  | Paired Δ, map sets (two-stage 90%) | — | COVID +0.011 [−0.009, +0.029], H1N1 +0.021 [−0.015, +0.051]: no measurable change | — |
  | Naive baselines, map set: distance · airport size | COVID 0.361 · 0.772, H1N1 0.376 · 0.652 | unchanged | report |
  | Held-out SARS 2003, map set (n=25) · full set · Hong Kong variant | 0.184 [−0.228–0.596] · = map set · n/a | 0.178 [−0.239–0.591] · 0.223 [−0.166–0.574] (n=28) · 0.130 [−0.235–0.504] (n=27) | HELD-OUT (report only) |
  | Held-out mpox 2022, map set (n=85) · full set · Nigeria variant | 0.589 [0.442–0.704] · = map set · 0.507 [0.346–0.650] (n=86) | 0.600 [0.457–0.713] · 0.621 [0.493–0.729] (n=91) · 0.561 [0.411–0.687] (n=92) | HELD-OUT (report only) |
  | Detection → announcement, mean days by govIndex tercile (low · mid · high): Shambler; Lurker | n/a | 7.0 · 2.9 · 1.4; 8.5 · 5.1 · 2.7 | low > high |
  | DENYING bit against its definition (Shambler, §7 set) | n/a | 0 of 3,870,084 country-days | 0 |
  | Global alert, median day: Shambler · Sprinter · Lurker | 14.5 · 7 · 27.5 | 19 · 11.5 · 32 | — |
  | First arrivals by sea: Shambler · Revenant | n/a | 0.66% · 0.58% | — |
  | New Zealand by day 180 (seeds 1–10 · 1–60) · Iceland contained (of 20) | 0/10 · 1/60 · 16 | 1/10 · 1/60 · 17 | ≤ 2 · — · ≥ 10 |
  | World-falls rule: ruleCount · count | n/a | 175 · 88 | 175 · 88 |
  | Shambler contained · humans left (non-contained) | 27% · 0.784 | 23% · 0.780 | ≥ 10% · ≥ 0.65 |
  | Sprinter fell · median fall day | 100% · 110 | 100% · 106.5 | ≥ 60% · ≤ 220 |
  | Lurker mapped countries reached · contained | 174 · 0% | 174 (196 of 202 in all) · 0% | ≥ 120 · ≤ 25% |
  | Revenant fell · humans left (non-contained) | 93% · 0.466 | 90% · 0.466 | ≥ 40% · ≤ 0.5 |
  | Survivor tail: Brazil · world · fallen 50M+ · countries fallen (all · mapped) | 1.93% · 29.1% · 2.40% · 110.5 | 1.93% · 28.7% · 2.38% · 126.5 · 112 | 1–5% · 20–35% · 1–5% · mapped ≥ 95 |
  | Demo (seed 441): first frame · fallen by day 120 (all · mapped) · end | met · 88 · day 106 | met · 98 · 88 · day 103 | days 100–130 |
  | Run with full history: Shambler, Sprinter, Lurker, Revenant | 89.8, 26.2, 116.8, 70.9 ms | 97.7, 26.9, 130.9, 72.4 ms | < 250 ms |

- *Data and licences:* small-country attributes from the World Bank WDI and WGI (CC BY 4.0), the WHO/World Bank UHC index, the CIA World Factbook (public domain; Monaco's area and the land-border lengths), the Small Arms Survey 2017 annex (cited figures) and GeoNames capitals (CC BY 4.0); airport traffic from the airports' published totals (2023 where available; 16 small airports with no published total keep design estimates, marked `src.estimate: true` in `data/airports.json`); sea routes from operators' timetables and agencies' published counts (the project's own curation, each route with its source in `data/sea.json`). The held-out references are test-only and never inlined: WHO's SARS table (WHO terms) and WHO's mpox data via Our World in Data (CC BY-NC-SA 3.0 IGO; the derived first-date file carries the same terms).

---

## 10. Realism package 2

Status: built and calibrated (October 2026). The engine, border data and harness implement this section; the calibration pass (§10.8) changed no constant, and its results are in §2.12, §9 ("Realism package 2") and the README. The final review then re-classed six land borders (Cambodia–Thailand to closed; Azerbaijan–Georgia, Azerbaijan–Iran, Azerbaijan–Russia, Norway–Russia and Djibouti–Eritrea to restricted; §10.4.2) and every built-engine number in this section was re-measured on that data; numbers labelled F5 or F4 are the designer's prototype. One approved target is not met, second waves in play; the user decided to make its row report-only (§11.12). Final design, approved scope (the roadmap's three core upgrades), with the design review applied (§10.13). This section is the contract for the package. Where it conflicts with §2–§9, this section wins; the builders fold it into §2–§7 when the package lands, as package 1 did. The "before" of every comparison is the engine as published after package 1, frozen in `tools/baseline-v3/` (`sim.js`, `zdata.json`; never edited) with its harness numbers in `tools/realism-v3.json` (never edited).

The three upgrades:
1. **Survivors who hide** (§10.2): people shelter in hideouts (a new compartment R) during any serious local outbreak; hideouts are found at a rate set by zombie density; FALLEN is redefined as "fewer than one in ten people are left in the open". In a country that falls, the hiders are what is left of it.
2. **Behaviour that adapts** (§10.3): fear from recent local attacks, with fatigue and trust; it replaces the collapse "panic" ×1.15. Responders learn from their own fight. A new lever, internal cordons.
3. **Border-crossing volumes** (§10.4): bitten people cross land borders in proportion to real or proxied crossing volumes, with openness classes. Zombies cross in proportion to border length and terrain.

Every constant below was checked on a prototype: the v3 engine patched behind switches, run against the real `data/`. The designer's prototype is in the session scratchpad, `scratchpad/realism/package2-design/` (`patch.mjs` builds the patched engine, `F4.json` holds the designer's settings). The design review re-ran it with its amendments in a sandbox that was then deleted. The final settings, called **F5** below, are F4 plus three changes: the room-proportional hiding inflow (§10.2.3), `LEARN_START` 0.97 (§10.3.6), and FIN–RUS, RUS–UKR and BLR–UKR on the closed list (§10.4.2). With every switch off, the patched engine reproduced the published one exactly. Unless a row says otherwise, numbers are F5 on the §7 set (seeds 1–6 × the 5 patient zeros); §10.8 has the tables.

### 10.0 Builders, ownership and interfaces

Three builders work in parallel; a fourth (UI) lands after the engine. Each edits only the files it owns.

| Builder | Owns (edits only these) | Implements | Reads, never edits |
|---|---|---|---|
| **E: Engine** | `src/sim.js`, `tools/zdata.mjs`, `test/sim.test.mjs`, `test/zdata.test.mjs`, `tools/calibrate.mjs`, `tools/pick-demo.mjs`; at the end, `tools/realism-v4.json` and the README text of §10.11 | §10.2, §10.3, §10.4.3–10.4.6, §10.5, §10.6, the E tests of §10.10, the joint calibration (§10.8) | `data/borders.json` (B), `tools/realism.mjs` (H) |
| **B: Border data** | `tools/borders.mjs`, `data/borders.json`, `data/raw/bts-border-crossings.json` (new), `data/reference/bts-border-crossings.json` (new), `test/borders.test.mjs` (new) | §10.4.1, §10.4.2, the B tests of §10.10 | `data/countries-110m.json`, `data/countries.json`, `data/raw/cities15000.txt`, `data/raw/countryInfo.txt`, `data/raw/ghcncams_elev.i16`, and `buildZData` from `tools/zdata.mjs` |
| **H: Harness** | `tools/realism.mjs`, `test/realism.test.mjs`, `tools/realism-v3-full.json` (new) | §10.7 | the engine API (§10.6), `data/reference/*` |
| **U: UI** (after E) | `src/app.js`, `src/styles.css`, `src/index.html`, `tools/smoke.mjs`, `test/build.test.mjs` | §10.9 | the engine API |

Nobody edits `tools/baseline-v2/`, `tools/baseline-v3/`, `tools/realism-v3.json`, `tools/realism-baseline.json` or `tools/realism-after.json`.

**Working in parallel.** E, B and H start together against §10.12 (Builder contracts). Each can finish and test alone:
- **E** builds against the ZDATA that today's `data/borders.json` gives (no new fields, so the §10.4.6 fallbacks apply) and against fixtures that its tests build in memory from that ZDATA with the §10.4.3 fields added (P2-7a). The real-data border tests (P2-7b) are written at once and pass once B's file lands.
- **B** keeps calling `buildZData({root, quiet: true})` from `tools/zdata.mjs`, only for the neighbour list (`countries[].iso3`, `.key`, `.neighbors`). E keeps that export, its options and those fields unchanged, and does not change which pairs are neighbours.
- **H** works on `tools/baseline-v3/` and on whatever `src/sim.js` is checked out. Each new row detects its engine feature (§10.12, H) and prints "n/a" without it.

**Integration, in this order.**
1. B's `data/borders.json` with E's `tools/zdata.mjs` gives ZDATA v3. `npm test` passes, including P2-7b and B's tests.
2. H runs `node tools/realism.mjs --baseline-v3 --json tools/realism-v3-full.json`: the "before" with every new row.
3. E runs the joint calibration (§10.8) with H's harness and saves `tools/realism-v4.json`.
4. U lands, against the calibrated engine.
5. `node tools/realism.mjs --compare tools/realism-v3-full.json tools/realism-v4.json` fills the README results table.

### 10.1 Decisions at a glance

| Topic | Decision | Prototype evidence (F5 unless stated) |
|---|---|---|
| Hiding | A new compartment R per country. People start to hide once zombies are more than 1 in 1,000 of the crowd. At full drive (1 in 100) they fill 10% of the remaining hideout space a day, up to a cap of 2% + 8% × rural share of the population. Hiders are breached at 3% of the street bite rate and come out when zombies fall below 1 in 10,000. They count as humans, never travel and never fight. This is people sheltering during **any** serious local outbreak, not only in falling countries. It overlaps with fear on purpose: people both cut contact and hide. | About 75 countries per run hide ≥ 1% of their people without ever falling. Hiding adds +0.03 to Shambler HLnc and +0.02 to Revenant HLnc. In a fallen country the hiders are its survivors: Sprinter from Brazil, kept running to day 730, leaves Brazil 1.93% of its people (v3: 0.001%), the world 29.1% (16.9%) and the median fallen country of 50M+ people 2.40% (0.01%). This holds for strains whose dead rot fast (Shambler and Lurker keep 1.3–5.2% in such countries); with Revenant the horde outlasts the hiders and the median fallen country of 50M+ keeps 0.08% at day 730 (built engine; a known limit, §10.8.4). |
| Encounters | Bites, kills and hideout breaches divide by `Pd = max(P, 0.3·pop0)` instead of P. Once most people are gone, zombies have to search for the few still hiding: hideouts are found at a rate set by zombie density, not by the zombie share of an almost empty street. | Without the floor, Z/P ≈ 1 in a fallen country and hideouts are breached at 3% of β a day while still hidden: Brazil keeps 0.00% at day 730. With the floor, Brazil's open population still empties, as in v3: on the built engine it falls below one person on days 73–80 (Sprinter from Brazil, seeds 1–6), while 2.1–2.2% of the people hide (2.4–2.5% at the peak, around day 60); the hiders come out from about day 230, once the dead have rotted away, and the day-730 tail is those hiders. The floor moves no band. |
| FALLEN | Fewer than 10% of the people are still in the open (`S+E1+E2 < 0.10·pop0`). Hiders don't count towards that share. The world-fell rules keep their thresholds: humans, now including hiders, below 10% of W0, or half the countries fallen. | With the old 1% line, Sprinter's world never falls (0 of 30; 76 countries fallen at day 730 where 88 are needed). With 10%: 30 of 30, and 110 at day 730. Built engine, final data: the same (0 of 30 and 77 at the 1% line; 30 of 30 and 110.5 at 10%), and at the 1% line the demo survives to day 730 and Revenant falls on day 544 instead of 484. So every package-2 fell share and fall day is on a different scale from package 1's, and the Sprinter band and the demo's fall window hold because of this redefinition. |
| Fear | Fear rises with a 7-day average of local attacks and fades over 30 days. Fatigue wears it down with each day of fear, and trust (0.5 + 0.5·govIndex) scales it. Fear cuts contact by up to 30%. It combines with government curfews by taking the larger cut. It cuts air travel at both ends and land arrivals into frightened countries by up to 40%. | Multiplying fear with curfews instead saves so many countries that Sprinter's world stops falling (0 of 30, 57 fallen countries) and Revenant's too (0 of 30). Taking the larger cut keeps every band. |
| Panic | The collapse ×1.15 is removed. In a collapsed state fear protects only half as much, because nothing coordinates people. | Keeping the ×1.15 changes no band (Sprinter's fall day 108.5 → 106). |
| Learning | The kill rate α is multiplied by a factor that starts at 0.97 and rises towards 1.35 as a country destroys zombies (scale: kills equal to its population). There is no sharing between countries. In practice learning matters only in long fights, mostly after a country has fallen: during the playable epidemic it is close to a flat ×0.97. | The ramp is worth +7 points of world humans at day 730 (flat ×0.97: 21.9%; ramp: 29.1%). Starts of 0.85 and 0.90 fail test 6 (a Shambler reaches New Zealand by day 180 in 6/10 and 3/10 runs; F4); 0.93 does so in 5 of 60, and 0.95 sat on the test's limit (2/10 on its own seeds); 0.97 gives 0/10 (1/60). 1.0 also passes every band. Sharing saturated learning worldwide after the alert, and Sprinter stopped falling. |
| Cordons | A new response lever with three settings: Off, Hot zones and Nationwide. Once an outbreak is confirmed, cordons cut exports of bitten people by 30–60%, cut zombie walk-outs by half that, and cut local mixing by 20% of their strength. The cost: isolation κ falls by 60% of their strength. | Off → Nationwide, mean world humans left, 5 patient zeros × seeds 1–6: Shambler 0.854 → 0.916, Sprinter 0.369 → 0.388 (fell 30 → 23 of 30), Lurker 0.598 → 0.584 (worse), Revenant 0.500 → 0.537. Brazil only, seeds 1–6 (test P2-6): Shambler 0.791 → 0.860, Lurker 0.595 → 0.575. |
| Border volumes | Bitten flow per land edge = a volume / pop_i. The volume comes from data for two pairs (BTS: US–Mexico and US–Canada) and otherwise from the package-1 border-population proxy × an openness class: open ×2 (Schengen, Common Travel Area, Union State, India–Nepal and India–Bhutan, CA-4), normal ×1, restricted ×0.3 (17 pairs), closed (the package-1 list plus FIN–RUS, RUS–UKR, BLR–UKR and KHM–THA: 21 pairs). The open and restricted multipliers are judgment calls, not checked against data. | The Mexico : Canada ratio of US land arrivals is 3.94, against 3.94 in BTS 2024 (v3: 1.28). This is data plumbing, true by construction. Realised in a run (Lurker from the US, responses off, days 1–120), 78.4% of the bitten people leaving the US by land go to Mexico, against 79.8% at equal prevalence. COVID ρ 0.744 and H1N1 0.719 (F5); built engine 0.739 and 0.712. |
| Zombie flow | The package-1 population coupling × √(border length / 414 km), clamped to 0.25–3, × terrain (falling with border elevation above 1,500 m; the Darién Gap 0.2). It is renormalised so that total zombie coupling is unchanged (for the same closed list). | Every band holds. KOR → PRK overland stays at 0/16 (1/64). |
| Waves | Measured as played (up to the outcome) and reported. Second waves do not appear in play, so the approved target is not met; the row is report-only, decided by the user (§11.12). | As played: 0 waves in 5,035 country-epidemics (v3: 1 in 5,030); built engine, 3 seeds: 0 in 7,628 (v3: 1 in 7,399). Epidemic widths as played (days at or above half the peak, which v3 also had, so they do not show plateaus appearing): Lurker 87 → 95 days, Revenant 92 → 73 (narrower, because the world falls earlier at the new FALLEN line). The approved target "plateaus and second waves appear in some countries" is not met; §10.8.4 says why, what would change it, and the decision it needs. |

### 10.2 Survivors who hide (engine)

#### 10.2.1 State

- `sim.state.R`: a new Float64Array(n) of people in hiding. It is live and public, and `clone()` copies it like every other `state` array. It is never negative. It is a float in both modes, like S: it changes by fractions when people hide and come out, and by whole people when breached in discrete mode.
- Derived quantities, amending §2.1:
  - `H = S + E1 + E2 + R` (humans).
  - `Hopen = S + E1 + E2` (humans in the open).
  - `P = Hopen + Z` (the mixing pool; hiders are outside it).
  - `Pd = max(P, DENS_FLOOR · pop0)` (the encounter denominator).
  - `M = E1 + E2 + Z + C` (unchanged; R is not outbreak mass).
- Conservation: `S + E1 + E2 + Z + C + X + R` per country is conserved by local dynamics. `massError()` includes R.
- `world.hideCap: Float64Array(n) = pop0 · (HIDE_BASE + HIDE_RURAL · (1 − urbanPct/100))`, computed in `createWorld`; 0 for uninhabited countries. Examples: Brazil 3.0% (urban 88%), the UK 3.2%, Niger 8.6%.
- **What hiding is for.** People shelter during any serious local outbreak: in F5 about 75 countries per run hide ≥ 1% of their people without ever falling, most of them to the cap, and they come out when the outbreak clears. In a country that falls, the hiders are its survivors: they stay hidden while the horde is large, are found slowly (the density rule), and come out once zombies fall below 1 in 10,000. In a fallen country that happens only after the horde has rotted away (Sprinter from Brazil: about day 250–300 in the prototype, from about day 230 on the built engine, long after the world's outcome). A slow-rotting horde (Revenant) finds most of them first (§10.8.4). So during play, hiders show as humans in every count, in the `hideout` dispatch when a country falls, and on the end card; the day-730 tail is a long-night measure (§10.7, `tail`).

#### 10.2.2 Constants (added to `ZSim.CONSTANTS`)

```
DENS_FLOOR 0.3      // encounters and breaches divide by Pd = max(P, DENS_FLOOR·pop0)
HIDE_RATE 0.1       // share of the empty hideout space (hideCap − R) filled per day at full drive
HIDE_Z_LO 0.001     // zombie share Z/Pd where hiding starts
HIDE_Z_HI 0.01      // ... and where it reaches full drive
HIDE_BASE 0.02, HIDE_RURAL 0.08   // hideout capacity = pop0·(HIDE_BASE + HIDE_RURAL·rural share)
HIDE_EPS 0.03       // hideouts are breached at this share of the street bite rate
HIDE_SAFE 1e-4      // hiders come out when Z/Pd falls below this
HIDE_OUT 0.05       // share of hiders coming out per day while it is safe
FALL_FRAC 0.10      // CHANGED (was 0.01): FALLEN when S+E1+E2 < FALL_FRAC·pop0
```

#### 10.2.3 Equations (local dynamics, §2.7, per inhabited country *i*, once a day)

The steps run in this order. Every rate is frozen for the day, as in §2.7.

1. **Coming out.** Applies to every inhabited country with `R > 0`, whether or not it has an outbreak, before the `M0 === 0` early exit.
   - `zp0 = Z / max(Hopen + Z, DENS_FLOOR·pop0)`.
   - If `zp0 < HIDE_SAFE`: `back = (R < 1) ? R : R·(1 − e^(−HIDE_OUT))`, `R −= back`, `S += back`.
   - Episode flag for the `reemerged` event (§10.2.7): if `back > 0`, `_hideEp[i] === 0`, R before the release is `≥ 0.01·pop0` and `pop0 ≥ 5e6`, then set `_hideEp[i] = 1` and `_relR[i] = R` before the release.
2. If `M0 === 0`, the existing early exit (`mode = 1`) runs, and awareness decays (§10.3.1).
3. Compute β, α, κ and the other rates (§10.3).
4. **Hiding and breaches**, after the mode-exit check (`mode 1 → 0`) and before the sub-steps. `zp = Z/Pd`, from the state after step 1.
   - `drive = clamp((zp − HIDE_Z_LO)/(HIDE_Z_HI − HIDE_Z_LO), 0, 1)`.
   - **Inflow.** If `drive > 0 && R < hideCap && S > 0`:
     ```
     into = min(S, (hideCap − R) · (1 − e^(−HIDE_RATE·drive)))
     S −= into;  R += into
     ```
     This is a fractional amount in both modes, which is fine: S is a float. R can never exceed hideCap (up to rounding: `R ≤ hideCap·(1 + 1e-12)`).
   - **Breaches**, computed after the inflow, with the same zp. Breach rate per hider: `rb = β · HIDE_EPS · zp`, using the day's β from §10.3.4 (all factors). Skip when `R = 0` or `rb = 0`.
     - **Discrete mode:** `kb = min(floor(R), Poisson(R·(1 − e^(−rb))))`, then `kbC = Binomial(kb, φ)`. `R −= kb`, `E1 += kb − kbC`, `C += kbC`. Both draws are on stream *i*, before any sub-step draw.
     - **Continuous mode:** `fb = R·(1 − e^(−rb))`. `R −= fb`, `E1 += fb·(1−φ)`, `C += fb·φ`.
     - Bookkeeping: `history.newBites += kb − kbC` (or `fb·(1−φ)`), `history.newDeaths += kbC` (or `fb·φ`), and `kb` (or `fb`) counts as attacks in the day's awareness (§10.3.1).
5. **Sub-steps.** As §2.7, with Pd as the denominator of both mixing terms, recomputed in every sub-step from the current S, E1, E2 and Z:
   ```
   λS = β · (Z/Pd) · min(1, S/pop0)^q_i          // was Z/P
   kz = α · (S + E1 + E2)/Pd                      // was H/P; hiders do not fight
   ```
   Everything else is unchanged. `P > 0` still guards the sub-step loop.
6. The mode switch and rounding residue are unchanged: the residue goes to S, or to X when S would go negative. R is never rounded.

**Why `max(P, 0.3·pop0)`.** Early in an outbreak P ≈ pop0, so nothing changes. Once most people are gone, zombies have to search for the few still hiding: hideouts are found at a rate set by zombie density (`Z/max(P, 0.3·pop0)`), not by the zombie share of an almost empty street. The floor does not protect the people in the open, whose numbers still crash as in v3. It slows the breaches. A trace of Sprinter from Brazil, seed 1 (F4), giving open share / hidden share / zombies:
- with the floor: day 60, 0.35% / 2.16% / 20.6M; day 200, 0.010% / 1.91% / 22k; day 300, 1.88% / 0.05% / 102; day 730, 1.92% / 0 / 0;
- without it: day 60, 0.14% / 1.69%; day 100, 0.002% / 0.41%; day 200, 0.000% / 0.010%; day 730, 0 / 0.

So `DENS_FLOOR` and `HIDE_EPS` both set the breach rate in a fallen country (§10.8.3). The designer's floors bracket the choice: 0.2 leaves Brazil 1.3–1.5% at day 730, 0.3 leaves 1.8–1.9%, 0.5 leaves 2.5–2.8%, and 1.0 leaves 3.7%. At 1.0, Sprinter's world never falls, even with FALL_FRAC 0.05.

#### 10.2.4 Interactions

| With | Rule |
|---|---|
| S, E, Z | Only S hides. Bitten people do not hide (they would turn inside). Hiders leave the crowd: they are not bitten on the street, do not fight (`kz` uses S+E1+E2) and are not in P. |
| Fear | Both respond to local attacks, by design: fear cuts contact among the people still in the open, hiding takes up to the cap out of the crowd altogether. The overlap is part of the calibration (§10.8.2). |
| Detection | Unchanged: the hazard uses `Z + 0.1(E1+E2)`. |
| Travel | Hiders never travel, by air or land. R is untouched by the travel phase. |
| Martial law, collapse, rebuild | They keep using `Z/P`, with P = Hopen + Z: the share of zombies among the people out on the streets. |
| CLEARED | Unchanged (M-based). Hiders come out through step 1, since Z = 0 < HIDE_SAFE. |
| FALLEN | `status ≠ FALLEN && S + E1 + E2 < FALL_FRAC·pop0`: "fewer than one in ten people are left in the open". FALLEN stays terminal for status. Dynamics continue, and hiders may come out into a fallen country; it stays FALLEN. |
| World end states (§2.10) | `contained`: ΣM === 0 (R is not M). `fell`: humans including hiders `< WORLD_FELL_HUMANS·W0` (unchanged, 10%), or FALLEN ≥ `WORLD_FELL_COUNTRIES` (unchanged, half). Hiders count as humans everywhere: tiles, `humansLeftFrac` and both rules. In the prototype the 10% humans rule never triggered on the §7 set; the countries rule ends every fallen world. `survived`: unchanged. |
| Summary | `outcome.summary` gains `hidden` (world ΣR at the end) and `humansOpen` (world Σ(S+E1+E2)). `humansLeft` and `humansLeftFrac` include hiders. The existing `summary.holdout` (the toughest country) is unchanged and unrelated. |

#### 10.2.5 Hidden test hook `runOn` (keep running after the outcome)

- `DEFAULT_PARAMS.runOn = false`. It is not in PARAM_META, and `clampParams` sets `out.runOn = out.runOn === true`. It is not encoded in scenario codes.
- `sim.endedAt` is `null` on a new sim.
- The daily outcome check computes `type` as today (`contained`, `fell`, or `survived` on day `maxDays`). Then:
  - without runOn: unchanged (`if (type) _finish(type)`);
  - with runOn: `if (type && !endedAt) endedAt = {type, day}`; then `if (day >= maxDays) _finish(endedAt ? endedAt.type : "survived")`. Before `maxDays` there is no `_finish`, no `outcome` event, and `sim.outcome` stays null.
- On `_finish` under runOn, `outcome.endedAt = {type, day}` (a copy of `sim.endedAt`). `outcome.day` is `maxDays`.
- `clone()` copies `endedAt` (a plain object: copy it, don't share it).
- The app never sets runOn; only the harness and tests use it. Contained worlds simply run on with nothing to do.

#### 10.2.6 History and views

- `history.hidden: Float64Array(maxDays+1)`, the world ΣR. It is in `HIST_KEYS`, so `clone()` copies it. `history.humans` now includes R.
- `hist.R: Float32Array((maxDays+1)·n)`, about +0.5 MB per sim at 730 days. `hist.S` stays S only.
- `dayView(day)` gains `R`, and `countryHistory(key)` gains `R`.
- With `opts.history === false`, `hist` is null, as before.

#### 10.2.7 Events (§2.9 additions; text through `nameOf`)

| type | when | pri | data | text |
|---|---|---|---|---|
| `hideout` | Status sweep, right after the country's `fallen` event, if `R ≥ 0.005·pop0` and `pop0 ≥ 2e7` | 45 if pop0 ≥ 5e7, else 30 | `{hidden: R, share: R/pop0}` | `{fmtPop(R)} survivors hold out in hiding in {name}` ("4.1 million survivors hold out in hiding in Brazil") |
| `reemerged` | Status sweep, for each country with `_hideEp[i] === 1` (set in §10.2.3 step 1); then `_hideEp[i] = 2`. The episode ends, and `_hideEp[i]` returns to 0, in the same sweep on the first day `R < 1e-4·pop0`. | 40 | `{hidden: _relR[i]}` (R before release) | `Survivors come out of hiding in {name}` |
| `hiding` (world) | Bookkeeping, after `milestone`, the first day `history.hidden[day] ≥ 1e8`. Once per run (`_hidingSent`). | 60 | `{threshold: 1e8}` | `100 million people are hiding from the dead` |

The `fallen` event gains `data.hidden` (R on the day). Its text is unchanged.

Frequencies in F5, as played (5 patient zeros × 2 seeds, median per run): `reemerged` Shambler 25.5, Sprinter 0.5, Lurker 22.5, Revenant 0; the world `hiding` event fires in 6 of 10 Shambler runs and in every run of the other presets. `hideout` is limited to countries of 20M+ people (65 of the 177 rows).

#### 10.2.8 `explain(key)` additions

- `hiding: {hidden: R, share: R/pop0, cap: hideCap/pop0, drive, inflow: HIDE_RATE·drive, breach: rb, comingOut: boolean, density: Pd/P}`. `inflow` is the daily rate at which the empty hideout space fills; `comingOut` is `zp0 < HIDE_SAFE && R > 0`. The density factor is ≥ 1, and > 1 when the floor binds; it is 1 when P = 0.
- `humansLeftFrac = (S+E1+E2+R)/pop0` and a new `openFrac = (S+E1+E2)/pop0`.
- Rt uses Pd and Hopen:
  ```
  Rt = β·(S/Pd)·min(1,S/pop0)^q·[(1−φ)p_turn + φ·p_rean] / (α·(Hopen/Pd)·(1 − (1−h)p_rean) + μ + capture)
  ```
  β, α and κ are the §10.3 versions.

### 10.3 Behaviour that adapts (engine)

#### 10.3.1 State and update

The new arrays live in `sim.behaviour = {A, D, F, fatigue, learn, K, cordon}`, each a Float64Array(n), live and read-only for callers. `clone()` copies each one explicitly, because it only copies top-level typed arrays: `c.behaviour = {}; for (const k of Object.keys(this.behaviour)) c.behaviour[k] = this.behaviour[k].slice();`.

Initial values: `fatigue` 1, `learn` LEARN_START for inhabited countries (1 for uninhabited), everything else 0.

- **Awareness `A_i`** (attacks per head per day, smoothed). At the end of country *i*'s local dynamics:
  - `a = attacks_i / pop0_i`, where attacks = S leavers in the sub-steps (bitten and killed outright: `fS` or `kS`) plus breaches (`fb` or `kb`). The day's attack count is a local variable of the country's local dynamics; it is not stored.
  - `A += (a − A)/τ`, with `τ = FEAR_RISE (7)` when `a ≥ A`, else `FEAR_MEMORY (30)`.
  - A country skipped by the `M0 === 0` early exit applies the same rule with `a = 0`.
  - A rises over about a week and fades over about a month: people remember danger.
- **Fear**, computed in step 2 of the day (§10.5) for every inhabited country, from A as it stood at the end of the previous day:
  ```
  f_i       = A_i / (A_i + FEAR_A50)                         // 0..1; half at 1 attack per 3,333 people a day
  D_i      += f_i                                            // fear-days, never decays within a run
  fatigue_i = max(FAT_FLOOR, exp(−D_i / FAT_DAYS))           // compliance fatigue
  trust_i   = TRUST_BASE + (1 − TRUST_BASE) · g_i            // institutional trust (govIndex)
  F_i       = f_i · fatigue_i · trust_i                      // the fear level, 0..~0.97
  ```
- Fear, fatigue and learning are people's behaviour: they act even with `params.responses === false`. Cordons are a government measure and need responses.
- `explain(key)` reads the stored `behaviour.F[i]`, `behaviour.learn[i]` and `behaviour.cordon[i]` (the values the latest step used) and never recomputes them from A or K. So `explain` called right after `step()` returns exactly the rates that step used.

#### 10.3.2 Constants (added to `ZSim.CONSTANTS`)

```
FEAR_MAX 0.30      // largest cut in contact from fear alone
FEAR_A50 3e-4      // attacks per head per day (7-day average) for half fear
FEAR_RISE 7, FEAR_MEMORY 30          // awareness time constants (days)
FAT_DAYS 120, FAT_FLOOR 0.4          // fatigue e-folds over 120 fear-days, never below 40%
TRUST_BASE 0.5
FEAR_COLLAPSE 0.5  // in a collapsed state fear protects half as much (no coordination)
FEAR_OVERLAP 0     // 0: fear and curfews take the larger cut; 1: they multiply (§10.8.4)
FEAR_AIR 0.4, FEAR_LAND 0.4          // travel demand cut at full fear
LEARN_START 0.97, LEARN_MAX 1.35, LEARN_SCALE 1.0
CORDON_LEVEL [0, 0.3, 0.6]           // frozen array, by the cordons setting
CORDON_BETA 0.2, CORDON_KAPPA 0.6, CORDON_ZOMBIE 0.5
```

#### 10.3.3 What replaces the collapse "panic"

- The factor `(coll ? 1.15 : 1)` is removed from β.
- In a collapsed (`govDown`) country, fear's protection is multiplied by `FEAR_COLLAPSE` (0.5): frightened people with no shelters, rationing or curfews scatter instead of staying put.
- `C_MAX` stays `1.8·1.15` (the sub-step bound), so sub-step counts do not change. It is now a plain internal bound: no β can exceed `beta0·1.8`.
- `explain().beta.panic` stays in the object, always 1, for compatibility. The UI stops using it (§10.9).

#### 10.3.4 Contact rate β

```
π      = 0.15·g·resp + (lock ? 0.25·g·ramp(lockDay) : 0)            // unchanged (government behaviour orders)
φF     = FEAR_MAX · F_i · (govDown ? FEAR_COLLAPSE : 1)
B      = max(π, φF) + FEAR_OVERLAP · min(π, φF)                     // the behaviour cut actually applied
β      = beta0 · c_i · cold · (1 − B) · (1 − CORDON_BETA · cordon_i)
```

Why the larger cut and not the product: people under curfew cannot stay home twice. With the product (FEAR_OVERLAP 1), Sprinter's world falls in 0 of 30 runs (57 countries fallen at day 730) and Revenant's in 0 of 30. With the larger cut, fear protects where governments have not acted or have gone: undetected countries, the days before martial law, and collapsed states at half strength. People react to attacks they see, before officials confirm them.

#### 10.3.5 Travel demand (§2.8)

- **Air.** The per-destination factor gains `inF[j] ×= (1 − FEAR_AIR·F_j)`, since people avoid going where the dead are. The per-source factor gains `cI ×= (1 − FEAR_AIR·F_i)·(1 − cordon_i)`, since frightened people cancel trips. In the H1N1 alert, traffic to and from Mexico fell about 40% (Bajardi 2011).
- **Land, bitten people:** `rE_ij ×= (1 − FEAR_LAND·F_j)` (destination only; people still flee a frightened source) `× (1 − cordon_i)`.
- **Land, zombies:** `rZ_ij ×= (1 − CORDON_ZOMBIE·cordon_i)`. Zombies do not feel fear.
- **Why travel multiplies while β takes the larger cut.** Airport closures, screening and sealed borders cut the seats and crossings on offer; fear cuts how many people want to travel. They are independent, so each acts on what the other leaves. A closed airport keeps 1–30% of its traffic (2% when collapsed, §2.8) for essential travel, and fear trims that too; the residual is already small, so no cap is applied. Curfews and fear, by contrast, both act on the same people's contacts.

#### 10.3.6 Responder learning

- `K_i` = the cumulative number of zombies destroyed by humans in *i*. Each sub-step adds the α share of the Z leavers: continuous `fz·kz/rz`, discrete `lz·kz/rz` (an expected share, with no extra draw).
- Computed in step 2 of the day, from K at the end of the previous day:
  ```
  learn_i = LEARN_START + (LEARN_MAX − LEARN_START) · (1 − exp(−K_i / (LEARN_SCALE · pop0_i)))
  α       = ALPHA0 · Ffight / toughness · learn_i      // Ffight: §2.7's fighting factor (guns and military, `F` in v3's code), unchanged
  ```
- There is no sharing between countries. Each country learns from its own fight.
- **What it does, plainly.** Learning reaches ×1.15 only after a country has destroyed about 0.64 of its population in zombies (×1.2 at 0.93). Countries that still stand rarely get there: in F5, as played, at most 1 standing country (not FALLEN, not COLLAPSED) per Shambler or Sprinter run, 0 per Lurker run and at most 3 per Revenant run. Counting every status, 10.5 countries per Shambler run reach it, 3 per Sprinter run, 30 per Lurker run and 25 per Revenant run (medians), nearly all of them fallen or collapsed by then. During the playable epidemic, learning is close to a flat ×0.97; its ramp mostly lengthens the survivor tail (+7 points of world humans at day 730; §10.8.2). The roadmap's "the first weeks are the deadliest, then fighting improves" needs faster learning (LEARN_SCALE well below 1), which is left to a later package: 0.5 already cost Sprinter fallen countries in the designer's runs.
- **The start, LEARN_START.** It is bound by test 6 (islands: New Zealand reached by day 180 in ≤ 2 of 10 Shambler runs from Brazil), not by the personality bands:

  | LEARN_START | NZ by day 180 (seeds 1–10; seeds 1–60) | Shambler contained · HLnc | Sprinter fall day | Revenant fell · HLnc | Settings |
  |---|---|---|---|---|---|
  | 0.85 | 6/10 (fail) | 17% · 0.69 | 93 | 100% · 0.44 | F4 (review) |
  | 0.90 | 3/10 (fail) | | | | F4 (review) |
  | 0.93 | 5/60 | 23% · 0.74 | 101 | 93% · 0.48 | F4 + new inflow |
  | 0.95 | 2/10 (at the limit); 3/60 | 17% · 0.76 | 103.5 | 90% · 0.47 | F4 + new inflow |
  | **0.97** | **0/10; 1/60** | **27% · 0.78** | **108.5** | **93% · 0.47** | **F5** |
  | 1.0 | 1/60 | 27% · 0.81 | 116.5 | 90% · 0.47 | F5 with 1.0 (NZ: F4 + new inflow) |

  0.97 keeps a naive start (3% weaker than v3's α at first) with a margin on the island test; 1.0 also passes everything. Never go below 0.95.

#### 10.3.7 Internal cordons (new response lever)

**PARAM_META entry**, inserted after `travelPolicy` and before `startMonth`:
```
meta("cordons","Internal cordons","response",false,"level",[0,1,2],0,
     "Seal infected districts once an outbreak is confirmed: fewer bitten people leave and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten.",
     ["Off","Hot zones","Nationwide"])
```
- Default 0 (Off); `DEFAULT_PARAMS.cordons = 0`. `clampParams` rounds it, like `travelPolicy`.
- Presets do not include it (response group).

**Mechanics.** After the policy pass of the day:
```
cordon_i = CORDON_LEVEL[cordons] · (0.4 + 0.6·g_i)
     if respOn && status ∈ {DETECTED, LOCKDOWN} && (cordons == 2 || status == LOCKDOWN || lockAt_i ≥ 0)
cordon_i = 0 otherwise
```
- Hot zones act only once martial law has been ordered. Nationwide acts from detection.
- There are no cordons in a collapsed, fallen, cleared or undetected country.
- Effects:
  - exports of bitten people by air and land × (1 − cordon);
  - zombies walking out × (1 − 0.5·cordon);
  - β × (1 − 0.2·cordon);
  - **cost:** κ × (1 − 0.6·cordon), because health workers are on the checkpoints.
- F5, mean world humans left, Off → Nationwide. Each figure names its run set:
  - **5 patient zeros × seeds 1–6:** Shambler 0.854 → 0.916; Sprinter 0.369 → 0.388 (fell 30 → 23 of 30); Lurker 0.598 → 0.584; Revenant 0.500 → 0.537.
  - **Brazil, seeds 1–6** (test P2-6): Shambler 0.791 → 0.860; Sprinter 0.386 → 0.387; Lurker 0.595 → 0.575; Revenant 0.484 → 0.497.
  - **Brazil, seeds 7–30:** Shambler 0.790 → 0.863; Sprinter 0.392 → 0.414; Lurker 0.594 → 0.574; Revenant 0.484 → 0.490.
  - A real trade-off: the lever helps against visible strains and hurts against the stealthy Lurker, whose bitten people go unisolated.

**setParams mid-run.** Accepted (response group); it applies from the next step. It emits an `intervention` event:
- text `Internal cordons: {label}`, or `Internal cordons lifted` for 0;
- data `{param: "cordons", value, label}`, pri 45.

Ghost lines need nothing new: `clone()` copies params, state, `behaviour` and the top-level flags (§10.6).

**Scenario codes.**
- `ZSim.VERSION = "2"`.
- `encode` writes `Z2-{iso3}-{seed36}-{14 base-36 digits}`, one digit per PARAM_META entry in the new order.
- `decode` accepts, case-insensitively:
  - `Z2-…` with exactly 14 digits;
  - `Z1-…` with exactly 13 digits: digit k maps, in order, to the 14 META entries with `cordons` skipped, and `cordons = 0`.
- Anything else returns null (a 14-digit Z1 or a 13-digit Z2 too). A Z1 code replays on the new engine, so its run differs from what it gave before the package.

#### 10.3.8 Events

| type | when | pri | data | text |
|---|---|---|---|---|
| `fear` | Status sweep, the first day `behaviour.F[i] ≥ 0.5` in a country with `pop0 ≥ 5e6` and `_fearSent[i] === 0`; then `_fearSent[i] = 1`. `_fearSent[i]` returns to 0 when the country's `cleared` event fires. | 15 | `{level: F}` | `Streets empty in {name} as fear of the dead spreads` |
| `learned` | Status sweep, the first day `behaviour.learn[i] ≥ 1.15` while the country is neither FALLEN nor COLLAPSED and `_learnSent[i] === 0`; then `_learnSent[i] = 1`. Once per run. | 20 | `{factor: learn}` | `Fighters in {name} have learned how to put the dead down` |

`fear` medians per run (F4): Shambler 8, Sprinter 103, Lurker 5, Revenant 35. `learned` is rare by design (§10.3.6): 0–3 per run. Both sit below priority 60, so the feed folds same-day ones (§9).

#### 10.3.9 `explain(key)` additions

- `beta`: `{base, contact, cold, response: 1−π, fear: 1−φF, behaviour: 1−B, source: 'orders'|'fear'|'none', cordon: 1−CORDON_BETA·cordon, panic: 1, total}`. `source` says which term set B: `'none'` when B < 0.005, otherwise `'orders'` if π ≥ φF, else `'fear'`.
- `alpha` gains `learning: learn_i`.
- `fear: {awareness: A, level: f, fatigue, trust, F, travel: 1 − FEAR_AIR·F}`.
- `cordon` (0..0.6).
- `isolation` includes the cordon cost.
- Every field is finite. For an uninhabited country every new number is 0, except the factors `beta.fear`, `beta.behaviour`, `beta.cordon`, `beta.panic`, `alpha.learning`, `fear.fatigue`, `fear.travel` and `hiding.density`, which are 1; `beta.source` is `'none'` and `hiding.comingOut` is false.

### 10.4 Border-crossing volumes

#### 10.4.1 Data and licences

- **US–Mexico and US–Canada volumes:** U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data (https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2). It is public domain (a U.S. federal government work).
  - Measure: inbound persons = `Personal Vehicle Passengers` + `Bus Passengers` + `Pedestrians` + `Train Passengers`, calendar year.
  - 2024: US–Mexico 182,851,245 (499,594 a day over 366 days); US–Canada 46,398,443 (126,772 a day). Ratio 3.94.
  - Other years from the same query: 2019 ratio 3.54 (514,477 and 145,436 a day), 2023 4.20.
  - Query, for provenance: `https://data.bts.gov/resource/keg4-3bc2.json?$select=border,measure,sum(value)&$where=date between '2024-01-01T00:00:00' and '2024-12-31T23:59:59'&$group=border,measure` (the same with 2019 and 2023 dates).
  - **Raw file:** B saves the three query responses, unedited, as `data/raw/bts-border-crossings.json`: `{fetched: "YYYY-MM-DD", query, years: {"2019": [rows], "2023": [rows], "2024": [rows]}}`, each row `{border, measure, sum_value}` as returned. If BTS has revised a total since the design, B uses the new numbers everywhere (reference file, `VOLUMES`) and records the change in the reference file's `note`.
  - **No network:** B writes the reference file from the 2024 totals above, leaves out 2019, 2023 and the raw file, and says so in `note`.
- **Border length and elevation:** the shared Natural Earth 110m arcs (public domain), and the GHCN_CAMS-grid cell-mean elevation already built from NOAA ETOPO1 (public domain) in `data/raw/ghcncams_elev.i16` by `tools/climate/grid.py`.
- **Border populations:** GeoNames (CC BY 4.0), unchanged from package 1.
- **Classes:** curated in `tools/borders.mjs`, each restricted pair, closed pair and override with its reason. The source is public reporting on each border.
- **Not used:** `osm_pair_counts.json` (OpenStreetMap, ODbL). Nothing derived from it is shipped or used to set a class.
- **Eurostat:** no pair-level land-crossing counts exist inside Schengen, where internal borders are not counted, so Eurostat is not used. The open class is a calibration constant, judged against the proxy, not data.
- **Reference file** `data/reference/bts-border-crossings.json`, for validation only; it is never inlined (schema in §10.12, B). The harness takes the US target from it, and a test checks that `tools/borders.mjs` uses the same 2024 numbers.

#### 10.4.2 `data/borders.json` schema additions (built by `tools/borders.mjs`; `--check` stays byte-exact)

Each `pairs[]` row gains these fields, in this order after `a, b, popA, popB` (which are unchanged):

| Field | Type | Rule |
|---|---|---|
| `cls` | `"open"`, `"normal"`, `"restricted"` or `"closed"` | In `CLOSED` → closed. Else in `RESTRICTED` → restricted. Else in an open group → open. Else normal. |
| `bloc` | string or null | The open group's name, else the first `NORMAL_BLOCS` group containing both countries, else null. Information only: the engine ignores it. |
| `lenKm` | integer | Σ haversine length (R = 6371 km) over consecutive points of every 110m arc owned by exactly this pair's two geometries, decoded with the topology transform. All 311 engine pairs have arcs. |
| `elev80` | integer, metres | The 80th percentile (sorted index `floor(0.8·(m−1))`) of the elevation samples along those arcs. Samples: on each arc segment from point k to k+1, `steps = max(1, ceil(hypot(Δlon, Δlat)/0.1))` points at fractions `s/steps`, s = 0…steps−1. Each sample reads the 0.5° cell of `ghcncams_elev.i16` (Int16 LE, 360 rows × 720 columns, index `r·720 + c`, `r = min(359, max(0, floor((90 − lat)/0.5)))`, `c = floor(((lon mod 360) + 360) mod 360 / 0.5) mod 720`; sea = 0). |
| `terrain` | number, 2 decimals | `TERRAIN_OVERRIDE[pair] ?? max(0.2, exp(−max(0, elev80 − 1500)/2000))`. For example Argentina–Chile 0.28, Switzerland–Italy 0.69, China–India 0.2. |
| `vol` | integer persons/day | Data pairs only (CAN–USA and MEX–USA); omitted otherwise. `round(years["2024"][MEX or CAN] / years["2024"].days)` from the reference file (366 days). |
| `volSrc` | string | `"bts2024"`, data pairs only; omitted otherwise. |

Checkpoints from the designer's arcs (B's values should match within 1% for lengths and within 100 m for `elev80`): CAN–USA 7,661 km, MEX–USA 2,429, KAZ–RUS 4,720, NOR–RUS 114, DEU–FRA 316, CHN–IND 1,748 (elev80 4,978), ARG–CHL 4,279 (4,031), CHE–ITA 386 (2,240), COL–PAN 222, KOR–PRK 241. The median over the 313 shared-arc pairs is 414 km, hence `LEN_REF_KM`.

Top-level keys, in this order: `about, source, licence, method, pairs, closed, restricted, openGroups, normalBlocs, terrainOverrides, volumeSources`. The new ones:
- `restricted: [{a, b, reason}]`;
- `openGroups: [{name, members?: [iso3], pairs?: [[a,b]], reason}]`;
- `normalBlocs: [{name, members}]`;
- `terrainOverrides: [{a, b, terrain, reason}]`;
- `volumeSources: [{id: "bts2024", name, url, licence, measure, year: 2024}]`.

Pairs inside every list are iso3, alphabetical within the pair (`a < b`), and lists are sorted by `a` then `b`, as `pairs` and `closed` are today. `about`, `source`, `licence` and `method` name BTS (public domain) and NOAA ETOPO1 (public domain) as well as GeoNames.

Curated lists, as `tools/borders.mjs` constants:
- **Open groups** (no routine border checks):
  - **Schengen** (members as of 2025): AUT BEL BGR HRV CZE DNK EST FIN FRA DEU GRC HUN ISL ITA LVA LIE LTU LUX MLT NLD NOR POL PRT ROU SVK SVN ESP SWE CHE. That makes 41 engine land pairs (Liechtenstein and Malta are not on the 110m map).
  - **Common Travel Area:** GBR–IRL.
  - **Union State:** BLR–RUS.
  - **Open by treaty:** IND–NPL (1950), BTN–IND (1949/2007).
  - **CA-4:** GTM–SLV, GTM–HND, HND–SLV, HND–NIC.
  - That is 49 pairs, 98 directed edges.
- **Normal blocs** (visa-free but with border posts, so class normal; a tag only):
  - ECOWAS: BEN CPV CIV GMB GHA GIN GNB LBR NGA SEN SLE TGO.
  - Alliance of Sahel States: MLI BFA NER.
  - Mercosur: ARG BRA PRY URY BOL.
  - EAEU: RUS BLR KAZ KGZ ARM.
  - GCC: SAU ARE KWT QAT OMN.
  - EAC: KEN UGA TZA RWA BDI SSD COD SOM.
- **Restricted** (×0.3 on bitten crossings only; crossings cut back, few crossing points, or many travellers turned back, as of 2025). Seventeen pairs, each with its reason:
  - EST–RUS, LVA–RUS, LTU–RUS, POL–RUS (Kaliningrad), BLR–POL, BLR–LTU, BLR–LVA (crossings cut back since 2021–2023);
  - SYR–TUR (a few humanitarian crossings);
  - SAU–YEM;
  - EGY–ISR;
  - ISR–PSE and JOR–PSE (permit regime, few crossing points);
  - added in the final review: AZE–GEO, AZE–IRN and AZE–RUS (Azerbaijan has kept its land borders shut to most passenger traffic since March 2020, renewed repeatedly, while freight and a few categories of traveller still cross: an administrative closure holds back travellers but not the dead, so restricted rather than closed); NOR–RUS (Storskog, the only crossing; Norway has barred Russian tourists since May 2023, as its Baltic neighbours do); DJI–ERI (disputed and militarised since the 2008 Ras Doumeira clashes, little regular traffic).
- **Closed** (`CLOSED`, package 1's list plus four; the multiplier applies to every land crossing of the pair, bitten and zombie). The 17 existing pairs keep their multipliers (the DMZ stays 0.01). Added, each at 0.05:
  - FIN–RUS: closed by Finland to all travellers since late 2023;
  - RUS–UKR: war since 2022; a front line and mined border, no civilian crossing;
  - BLR–UKR: closed by Ukraine since February 2022; mined;
  - KHM–THA (final review; it was restricted, with a reason that said the crossings were closed): Thailand shut every land crossing with Cambodia during the 2025 border clashes; a militarised line with landmines and no regular crossing since.
  - That makes 21 closed pairs (package-1 test 6d's range is now 12–21; it was 12–20).
- **Open groups, Schengen reason:** "no routine checks at most internal borders", naming the temporary checks of 2024–2025 (Germany at all its land borders since September 2024, the Netherlands since December 2024, Poland on its German and Lithuanian borders since July 2025). The pairs stay open: the checks are spot checks that slow, not stop, crossings, and the open multiplier is a judgment call anyway.
- **Terrain overrides:** COL–PAN 0.2 ("Darién Gap: roadless rainforest, no road crossing").
- **Volumes:** `VOLUMES = [["CAN","USA",126772,"bts2024"], ["MEX","USA",499594,"bts2024"]]`, with the BTS query in a comment.

Size: about +10 KB in ZDATA, so the page goes from about 634 to about 650 KB.

#### 10.4.3 ZDATA (`tools/zdata.mjs` step 10)

- `borders[]` entries become `{a, b, popA, popB, cls?, lenKm?, terrain?, vol?}` (country keys, `a` before `b` by index, as before). Each new field is copied when the source pair has it and omitted otherwise, so today's `data/borders.json` still builds. `elev80`, `bloc` and `volSrc` stay in `data/borders.json` only.
- `closedBorders` is built as before, from `closed`.
- `version: 3`, always.
- If any pair carries `cls`, the set of pairs with `cls: "closed"` must equal the set in `closedBorders`; the builder throws otherwise.

#### 10.4.4 Engine rule (`createWorld`)

For each land (non-link) edge *e* from *i* to *j*:
- `Bmin = min(B_ij, B_ji)`, with B as in package 1 (border population, floored, scaled, capped).
- `base_e = Bmin · mult_ij`, where mult is the closed-border multiplier or 1. This is today's `landShare·landMult·pop0_i`.

**Bitten people:**
```
PROXY_K = exp(mean over data pairs (unordered) of ln(vol / Bmin))     // persons/day per unit of border population (world.proxyK)
W_e     = vol_ij / PROXY_K                         if the pair has vol
        = base_e · CLASS_E[cls]                    otherwise; CLASS_E = {open: CLASS_OPEN, normal: 1, restricted: CLASS_RESTRICTED, closed: 1}
landShareE[e] = W_e / pop0_i
```
- The closed multiplier is already in `base_e`, so the closed class adds nothing more.
- With the shipped data, `PROXY_K = 5.378e-3`. The data pairs keep their geometric-mean coupling: MEX→USA ×1.75 and CAN→USA ×0.57 against the proxy, so the product of the two is unchanged and their ratio is exactly the data's. The sum is not: the US pairs' bitten coupling rises ×1.235 (MEX–USA 92.9M against a 53.0M proxy, CAN–USA 23.6M against 41.3M, in Σ landShareE·pop0 units per direction).
- Constants: `CLASS_OPEN 2.0` and `CLASS_RESTRICTED 0.3`, in CONSTANTS.
- **Range.** `landShareE` may exceed 1: on proxy pairs it is at most `CLASS_OPEN` (25 open edges exceed 1, for example NPL→IND, BEL→FRA and LUX→DEU at 2.00). Package-1 test 6d3 (a border side never holds more than its country, share ≤ 1) applies to `landShare` only; do not extend it to `landShareE`.

**Zombies:**
```
LZ_e = clamp(sqrt(lenKm / LEN_REF_KM), LEN_MIN, LEN_MAX) · terrain        // LEN_REF_KM 414 (median pair), LEN_MIN 0.25, LEN_MAX 3
zLenNorm = Σ_e base_e / Σ_e base_e·LZ_e        // over land (non-link) edges; world.zLenNorm (0.691 with the shipped data)
landShareZ[e] = base_e / pop0_i · LZ_e · zLenNorm
```
- Zombies wander: on borders with the same number of people near them, the longer and lower border lets more of them through.
- The normalisation keeps total zombie land coupling equal to Σ base_e, package 1's coupling with the same closed list (2.6% below v3, from the four newly closed pairs). Examples:
  - Kazakhstan–Russia ×2.07 (4,720 km);
  - Norway–Russia ×0.36 (114 km);
  - Germany–France ×0.60;
  - Colombia–Panama ×0.10 (the Darién Gap);
  - Korea DMZ ×0.53 (on top of its 0.01).

**Links** (tunnels, bridges, ferries): `landShareE = landShareZ = landShare·landMult`, unchanged.

**Symmetric capacity still holds:** `pop0_i·landShareE[i→j] = pop0_j·landShareE[j→i]`, and the same for Z.

**New `world` fields** (read-only), with all of package 1's kept:
- `landShareE`, `landShareZ`: Float64Array(landFrom[n]);
- `landClass`: Uint8Array (0 normal, 1 open, 2 restricted, 3 closed);
- `landVolume`: Float64Array (persons/day, 0 when there is no data);
- `landLenKm`, `landTerrain`: Float64Array (0 and 1 on links and on pairs without the fields);
- `proxyK`, `zLenNorm`: numbers;
- `hideCap`: Float64Array(n).

Total bitten land coupling (Σ landShareE·pop0 over land edges) is 1.22× the package-1 coupling on the same closed list (1.19× package 1 as shipped, whose closed list had 17 pairs). Against the same-list base it is made of the open class +23.9%, the two US data pairs +2.6% and the restricted class −4.4%. The open ×2 and restricted ×0.3 multipliers are judgment calls, not checked against data: only the two US pairs are data-driven, and every other pair keeps its proxy level apart from its class.

#### 10.4.5 Flows (§2.8, replacing the two lines)

```
rE_ij = LAND_E · landShareE[e] · (govDown_i ? REFUGEE_MULT : 1) · (1 − cordon_i) · (bc_j ? 1 − (0.6 + 0.35 g_j) : 1) · (1 − FEAR_LAND·F_j)
rZ_ij = LAND_Z · mobility · cold_i · landShareZ[e] · (link ? LINK_Z_MULT : 1) · (1 − CORDON_ZOMBIE·cordon_i)
        · (bc_j ? (status_j == LOCKDOWN ? 1 − 0.6 mil_j : 1 − 0.25 mil_j) : 1)
```
- **Sealed borders and classes:** a sealed border (`BORDER_CLOSED`) applies the same reduction to every class, starting from the class-scaled volume. Schengen countries can seal their borders too, as they did in 2020.
- **Closed and restricted pairs:** they stay so whatever the flags say.
- **Refugees:** collapse multiplies bitten outflow by REFUGEE_MULT on every class. A closed pair already carries its multiplier, 0.01–0.1.
- **Flow counter.** `sim.landFlowE: Float64Array(world.landFrom[n])` accumulates, per land or link edge, the bitten persons (E1+E2) moved along it since day 0: `+= k1 + k2` where the edge is drawn, `+= m1 + m2` where both ends are continuous. Zombies are not counted. It is a top-level typed array, so `clone()` copies it. The harness and P2-4/P2-7b read it.

#### 10.4.6 Fallbacks

| Case | Rule |
|---|---|
| A pair without `cls` | normal |
| A pair without `lenKm` or `terrain` | `LZ = 1` |
| A pair missing from `borders` | Floor on both sides (package 1), normal, `LZ = 1` |
| No data pairs at all | `PROXY_K = 1` (unused) |
| ZDATA without any of the new fields (v2, or v3 built from today's `data/borders.json`) | `landShareE = landShareZ = landShare·landMult`, exactly package 1 (`zLenNorm = 1`) |
| ZDATA with no border data at all | The reach-based estimate, as before |

### 10.5 Daily step order (replaces §2.5 steps 2–7 where they differ)

1. `day += 1`.
2. Temperature and readiness, as before. Then **behaviour** for every inhabited country: `f`, `D`, `fatigue`, `F` (§10.3.1) and `learn` (§10.3.6), from the state at the end of the previous day.
3. Policy (§2.6, unchanged), then `cordon_i` (§10.3.7).
4. Local dynamics, per inhabited country in index order: coming out (§10.2.3 step 1, which may set `_hideEp`), the early exit with awareness decay, rates, hiding and breaches, sub-steps (accumulating attacks and kills), mode switch, then updates of A and K.
5. Travel (§2.8, with §10.3.5 and §10.4.5), accumulating `landFlowE`.
6. Status sweep. Each part runs over the countries in index order and completes before the next starts:
   - arrivals;
   - zombie-flight notices;
   - cleared and fizzled (a `cleared` event resets `_fearSent[i]`); fallen, each followed by its `hideout`;
   - `reemerged` (`_hideEp` 1 → 2);
   - `fear`;
   - `learned`;
   - episode ends: `_hideEp` 2 → 0 where `R < 1e-4·pop0` (no event).
7. Bookkeeping: the history rows (including `hidden` and `hist.R`), `milestone`, `hiding`, `crossover`, then the outcome check with the `runOn` hook.

Determinism: the only new draws are the breach Poisson and Binomial on stream *i* in step 4, before the sub-step draws.

Invariants (§2.11), all unchanged in form:
- every compartment, including R, is ≥ 0, and `R ≤ hideCap·(1 + 1e-12)`;
- discrete-mode countries have integer E1, E2, Z and C;
- `massError()` including R is below 1e-9;
- no country has 0 < M < 1.

In F5, with every preset from Brazil and India, cordons Off and Nationwide, runOn to day 730: 0 violations, R never above hideCap, largest mass error 6.0e-15.

### 10.6 API changes (exact list for E; H and U read these)

| Item | Change |
|---|---|
| `ZSim.VERSION` | `"2"` |
| `ZSim.CONSTANTS` | New: §10.2.2, §10.3.2, `CLASS_OPEN 2.0`, `CLASS_RESTRICTED 0.3`, `LEN_REF_KM 414`, `LEN_MIN 0.25`, `LEN_MAX 3`. Changed: `FALL_FRAC 0.10`. Unchanged: everything else. `CORDON_LEVEL` is a frozen array. |
| `ZSim.PARAM_META` | 14 entries; `cordons` after `travelPolicy` |
| `ZSim.DEFAULT_PARAMS` | Adds `cordons: 0`, `runOn: false` |
| `ZSim.encode` / `ZSim.decode` | Z2 written; Z1 and Z2 read (§10.3.7) |
| `world` | `landShareE`, `landShareZ`, `landClass`, `landVolume`, `landLenKm`, `landTerrain`, `proxyK`, `zLenNorm`, `hideCap` |
| `sim.state` | Adds `R` |
| `sim.behaviour` | `{A, D, F, fatigue, learn, K, cordon}`, deep-copied by `clone()` |
| `sim.landFlowE` | Float64Array(landFrom[n]), cumulative bitten land movers per edge |
| `sim.history` | Adds `hidden`; `humans` includes R |
| `sim.hist` | Adds `R` |
| `sim.dayView` / `sim.countryHistory` | Add `R` |
| `sim.endedAt` | `{type, day}` or null (runOn only) |
| Private per-country flags | Top-level typed arrays, copied by `clone()`: `_hideEp` Uint8Array(n) (0 idle, 1 release flagged today, 2 event sent), `_relR` Float64Array(n), `_fearSent` Uint8Array(n), `_learnSent` Uint8Array(n). The world `hiding` milestone is a number, `_hidingSent` (0 or 1), like `_milestones`. No new per-country state may live in a Set, Map, plain array or shared object. |
| `sim.explain(key)` | §10.2.8 and §10.3.9 |
| `sim.setParams` | Accepts `cordons` |
| `outcome.summary` | Adds `hidden`, `humansOpen`; `outcome.endedAt` under runOn |
| Events | New: `hideout`, `reemerged`, `hiding`, `fear`, `learned`; `fallen.data.hidden` |
| `runHeadless` | Unchanged signature; `humansLeftFrac` includes hiders |

### 10.7 Harness additions (`tools/realism.mjs`, Builder H)

The harness stays engine-agnostic: it uses the public API, detects each new feature (§10.12, H) and falls back for `tools/baseline-v3`.
- **Running past the outcome on old engines:** for an engine without `runOn` in `DEFAULT_PARAMS`, the harness replaces `_finish` on the instance with a recorder, `sim._finish = (type) => { if (!ended) ended = {type, day: sim.day}; }`, and calls `sim.runTo(730)`. With runOn it reads `sim.endedAt`. Either way the run's **outcome day** is `E = ended ? ended.day : 730`. This test-only shim is documented in the file header.
- **As played and long night.** "As played" means days 0…E, what the player sees. "Long night" means days 0…730 under runOn, which the player never sees. Every new row says which it is.
- **Counts:** they scale with `--seeds` as today, through `cap(k)`. The counts below are for `--seeds 40`.
- **CLI:** `METRICS` gains `tail`, `waves`, `cordons` and `behaviour`; the US rows join `borders`. A new flag `--baseline-v3` runs `tools/baseline-v3/sim.js` with `tools/baseline-v3/zdata.json`; `--baseline` keeps meaning v2.

1. **`tail`** (survivor tail; long night).
   - Setup: Sprinter, patient zero Brazil (`076`), 5 bitten, seeds 1…cap(6), `{maxDays: 730, runOn: true}` (shim on old engines), history off. Read at day 730. Per-country humans are `S+E1+E2+R` (R = 0 without `state.R`).
   - Rows:
     - `tail.brazil`: the median of Brazil's humans / pop0. Target **1%–5%**. v3: 0.001%; F5: 1.93% (range 1.85–1.97%).
     - `tail.world`: the median of Σ humans / W0. Target **20%–35%**. v3: 16.9%; F5: 29.1%.
     - `tail.bigFallen`: the median over runs of the median humans share among countries with `fallDay ≥ 0` and `pop0 ≥ 5e7`. Target **1%–5%**. v3: 0.01%; F5: 2.40%.
     - Shown without a target: `tail.peakHidden`, the median over runs of the largest daily ΣR / W0 (the harness sums `state.R` each day); `tail.hiddenEnd`, ΣR / W0 at day 730 (F5: 0.00%: the tail is hiders who came out); `tail.fallenN`, countries with `fallDay ≥ 0` at day 730 (F5 110.5, v3 104; it must stay above 88, the world-fell count, with a margin: §10.8.3).
     - Report only (added in the final review), the same runs with Revenant: `tail.revBrazil`, `tail.revWorld`, `tail.revBigFallen` (day 730) and `tail.revBigFallenOutcome` (the same median read on the outcome day, as played). The targets are Sprinter's, as the roadmap set them; these rows show where the tail does not hold. Built engine: Brazil 0.014%, world 32.7%, big fallen 0.08% at day 730 and 1.5% at the outcome (median day 470); v3 0.0003%, 25.0%, 0.04% and 0.11%.
2. **`waves`** (second waves and plateaus; report only, no PASS or FAIL).
   - Setup: each preset × the 5 §7 patient zeros × seeds 1…cap(3), runOn to day 730 (shim on old engines), history on. One run gives both views.
   - Detector, exported as `waveStats(z, T, pop0) → {epidemic, wave, width}`, where `z[d]` is a country's Z on day d:
     - `zs(d)` = the mean of z over days `max(0, d−3)…min(T, d+3)`, for d = 0…T;
     - `mx = max zs`, `thr = max(1000, 1e-4·pop0)`; `epidemic = mx ≥ thr`;
     - `wave`: some d in 1…T−1 has `lo = min(max_{t≤d} zs, max_{d≤t≤T} zs) ≥ max(thr, 0.1·mx)` and `zs(d) < 0.5·lo` (two humps, each at least 10% of the country's peak, with a trough under half the smaller one);
     - `width`: the number of days d in 0…T with `zs(d) ≥ 0.5·mx` (a full width at half maximum: how long the peak lasts; v3 had widths too, so a width cannot show that plateaus "appear");
     - `wave` and `width` are only meaningful when `epidemic` is true.
   - Countries: inhabited, with `0 ≤ firstDay ≤ T`, read from `hist.Z`.
   - Rows, per preset:
     - `waves.<preset>`, as played (T = E): country-epidemics with a wave / country-epidemics, the number of distinct countries with a wave (up to 5 iso3 shown), and the median width of the epidemics;
     - `waves.<preset>Night`, long night (T = 730), the same three numbers.
   - `waves.pooled`: as played, waves / epidemics over all presets.
   - Expected (F5, 2 seeds per patient zero), as played: Shambler 0/722 (width 82 days), Sprinter 0/1605 (17), Lurker 0/1233 (95), Revenant 0/1475 (73). v3 as played: 1/648 (80), 0/1616 (18), 0/1232 (87), 0/1534 (92). Long night F5: 0/722, 2/1635 (20), 0/1233, 6/1545 (200), all from a few countries after the world had ended. Built engine (3 seeds): as played 0/1137 (80), 0/2420 (17), 0/1855 (95), 0/2216 (74); long night Sprinter 3/2459 (all Niger, where hiders come out after fear has faded and the zombies still at large spread again) and Revenant 9/2316 (all Uruguay, a status-switch artefact: §10.8.4).
3. **`borders.usLand`** (US land arrivals, Mexico against Canada): **data plumbing, true by construction**. It reads back the BTS ratio through the engine's arrays, so it checks the data path, not the model.
   - Definition: `ratio = Σ_{e: MEX→USA} share_e·pop0_MEX / Σ_{e: CAN→USA} share_e·pop0_CAN`, with `share_e = world.landShareE[e]`, or `landShare·landMult` when the engine lacks it.
   - Target: within ×2 of the reference file's 2024 ratio (3.94), so **1.97–7.88**; the row is labelled "data plumbing (true by construction)".
   - Rows shown: Mexico's share `ratio/(1+ratio)` (BTS 79.8%), and the package-1 proxy-only ratio from `landShare·landMult` (1.28). v3: 1.28, FAIL. F5: 3.94.
4. **`borders.usLandFlow`** (a dynamic diagnostic, no target). Lurker from the US (`840`), `responses: false`, seeds 1…cap(6), days 1–120: the realised Mexico share of the bitten land movers from the US into Mexico and Canada, pooled over runs, from `sim.landFlowE` (US → MEX edges / US → MEX and CAN edges); shown beside the equal-prevalence share. It measures departures from the US, not arrivals into it; with symmetric crossing capacity the two shares agree at equal prevalence. "n/a" without `landFlowE`. F5: 78.4% (per seed 77.2–79.2%) against 79.8%; fear at the destinations takes the difference (79.7–79.9% with fear off).
5. **`cordons`** (the lever, no target).
   - Setup: each preset from Brazil, seeds 1…cap(6), `cordons` 0 against 2, `runHeadless`. "n/a" when PARAM_META has no `cordons`.
   - Rows: mean humans left, median countries reached and fell count, for each. F5: Shambler 0.791 → 0.860, Lurker 0.595 → 0.575 (the other presets in §10.3.7).
6. **`behaviour`** (information only, from the `waves` runs, as played; the harness makes those runs if `waves` is not selected): per preset, the median over runs of the median `behaviour.learn` at day E over reached countries, and the median over runs of the largest `behaviour.F` over countries and days ≤ E. "n/a" without `sim.behaviour`.
7. **Existing metrics** keep their definitions and targets. Expected on the package, from F5:
   - COVID ρ 0.744 and H1N1 0.719 (fear acts with responses off in the epidemic set-up);
   - KOR → PRK 0/16 (North Korea reached 4; 1/64 over 64 seeds);
   - India → China 0/16 (flights off);
   - climate unchanged;
   - bitten after about 1000 km unchanged (the in-flight law is untouched);
   - personalities (§10.8.1), demo (§10.8.5), perf (§10.10).

`test/realism.test.mjs` adds:
- the BTS reference file loads, names its source and licence, and gives a 2024 ratio of 3.9–4.0 (this needs B's file: it fails until B lands);
- `waveStats` finds a wave in a synthetic two-hump series and none in a one-hump series with a shoulder; a second hump after T is ignored (`T` truncates the series); `width` counts the days at or above half the peak;
- a 2-seed run on `tools/baseline-v3` (`--baseline-v3`) returns every new row, with the shim; `tail.brazil` is below 0.1% and `borders.usLand` is 1.28 ± 0.02 there;
- the CLI accepts `--baseline-v3` and `--only tail,waves,cordons,behaviour`.

### 10.8 Calibration

#### 10.8.1 Result on the prototype (F5; §7 set, seeds 1–6 × 5 patient zeros)

**Built engine.** `src/sim.js` reproduces the prototype bit for bit (48 runs: 4 presets × 3 patient zeros × cordons Off and Nationwide × 2 seeds, to day 730), and `node tools/calibrate.mjs` on it gave this table's F5 column. The calibration pass (§10.8.3's joint procedure) found every band, package-1 target and package-2 target with a threshold passing at the design values, so no constant was changed. The final review then re-classed six land borders (§10.4.2); the last column is the built engine on that data, which is what ships: the harness passes 22 of 22 rows with a target (`tools/realism-v4.json`). Over 200 more runs (seeds 7–46 × 5 patient zeros) it gives Shambler contained 28% with humans left 0.78, Sprinter fell 98.5% on day 110, Lurker contained 1.5%, and Revenant fell 88% with humans left 0.471; New Zealand is reached by day 180 in 1 of 60 runs. Rows marked † are fall-based: FALLEN is "fewer than 10% left in the open" here and "fewer than 1%" in v3, so they are not comparable across the columns (§2.12; at the 1% line Sprinter's world never falls).

| | v3 (before) | Package 2 (F5) | Built engine, final data | Band |
|---|---|---|---|---|
| Shambler fell † · contained · HL non-contained | 0% · 27% · 0.74 | 0% · 27% · 0.78 (200 more runs: 28% · 0.78) | 0% · 27% · 0.78 (28% · 0.78) | ≤ 10% · ≥ 10% · ≥ 0.65 |
| Sprinter fell † · median fall day † · HL | 100% · 116 · 0.22 | 100% · 108.5 · 0.36 | 100% · 110 · 0.35 (98.5%, day 110) | ≥ 60% · ≤ 220 |
| Lurker reached · contained · HL | 174 · 0% · 0.54 | 174 · 0% · 0.59 | 174 · 0% · 0.59 (contained 1.5%) | ≥ 120 · ≤ 25% |
| Revenant fell † · HL non-contained · fall day † | 90% · 0.40 · 513 | 93% · 0.47 · 483 (200 more runs: 88% · 0.47) | 93% · 0.47 (0.466) · 484 (88% · 0.471) | ≥ 40% · ≤ 0.5 |
| Islands (test 6): NZ by day 180 · Paraguay by day 180 | 0/10 · 10/10 | 0/10 (1/60) · 10/10 | 0/10 (1/60) · 10/10 | ≤ 2 · ≥ 6 |
| Origin (test 7): Iceland contained · Nigeria contained | 16/20 · 1/20 | 16/20 · 1/20 | 16/20 · 1/20 | ≥ 10 · ≤ 2 |
| Levers (test 8): military ×0.5 → ×2 · Lax → Fortress | 0.60 → 0.98 · 0.73 → 0.77 | 0.67 → 0.98 · 0.77 → 0.81 | 0.67 → 0.98 · 0.77 → 0.81 | Δ ≥ 0.15 · ≥ |
| Sub-step accuracy (test 9), 11 cases | pass | pass (largest gap 5 days against a limit of 6; peaks within 3%) | pass | |
| Sprinter fallen countries † at day 730 (Brazil, kept running, median of 6) | 104 | 110.5 | 110.5 | above 88, keep ≥ 95 |
| Tail (Brazil · world · big fallen †, day 730) | 0.001% · 16.9% · 0.01% | 1.93% · 29.1% · 2.40% | 1.93% · 29.1% · 2.40% | 1–5% · 20–35% · 1–5% |
| Revenant tail, report only (big fallen † at day 730 · at the outcome) | 0.04% · 0.11% | — | 0.08% · 1.5% | none |
| At package 1's FALLEN line (`FALL_FRAC` 0.01): Sprinter fell · fallen at day 730 · Revenant fell · fall day · demo | (v3 itself) | 0% · 76.5 · — · — · — | 0% · 77 · 93% · 544 · survives to day 730 | reading aid |

Containment on the §7 set is noisy: the same 30 runs gave Shambler 17% under F4 and 27% under F5, and 200 more runs (seeds 7–46) give 25% (F4) and 28% (F5). So the Shambler containment band is not a thin margin. The thin margins are listed in §10.8.3.

#### 10.8.2 One mechanism off at a time (F5)

| Change | Shambler c · HLnc | Sprinter fell · day · fallen countries@730 | Revenant fell · HLnc | Brazil · world · big fallen @730 |
|---|---|---|---|---|
| All on (F5) | 27% · 0.78 | 100% · 108.5 · 110.5 | 93% · 0.47 | 1.93% · 29.1% · 2.40% |
| No hiding | 27% · 0.75 | 100% · 106 · 116 | 93% · 0.45 | 0.22% · 24.3% · 0.34% |
| No density floor | 27% · 0.78 | 100% · 107.5 · 111.5 | 93% · 0.48 | 0.00% · 27.5% · 0.00% |
| FALLEN at 1% (old) | 27% · 0.78 | **0%** · — · 76.5 | 93% · 0.43 | 1.93% · 29.1% · 2.20% |
| ×1.15 panic kept | 27% · 0.78 | 100% · 106 · 112 | 93% · 0.47 | 1.51% · 28.7% · 1.80% |
| No fear | 27% · 0.77 | 100% · 103 · 116.5 | 93% · 0.47 | 1.85% · 27.8% · 2.42% |
| Fear × curfews (product) | 17% · 0.87 | **0%** · — · 56.5 | **0%** · 0.45 | 2.65% · 48.1% · 3.75% |
| No learning (α ×1) | 27% · 0.77 | 100% · 109 · 116 | 90% · 0.49 | 1.84% · 26.7% · 2.23% |
| Learning start only (×0.97 flat) | 23% · 0.74 | 100% · 102.5 · 127 | 93% · 0.49 | 1.80% · 21.9% · 2.24% |
| No border volumes (classes, data and length/terrain off; closed list kept) | 23% · 0.78 | 100% · 108 · 111.5 | 93% · 0.48 | 1.93% · 29.3% · 2.45% |

Attribution of the tail and of humans left (four mechanisms touch the survivors):
- **Hiding:** +0.03 Shambler HLnc, +0.04 Sprinter HL, +0.02 Revenant HLnc; Brazil@730 0.22% → 1.93%; world@730 +4.8 points.
- **Density floor:** tail only (Brazil 0.00% → 1.93%; world +1.6 points); no band moves.
- **Learning ramp:** +7.2 points of world@730 (21.9% → 29.1%) and +0.04 Shambler HLnc against a flat ×0.97. Against α ×1 throughout, the bands barely differ (Shambler HLnc 0.77, Revenant 0.49).
- **FALLEN at 10%:** decides whether Sprinter's world falls at all; it does not move the tail.

#### 10.8.3 Tunable constants, the direction of their effects, and the order to tune them

Presets are never tuned. The package-1 rule (§2.12) still holds, extended by the new constants.

| Constant | Raising it… | Prototype sensitivity (F5 unless stated) |
|---|---|---|
| `FALL_FRAC` | More countries fall, and sooner. Sprinter falls earlier, and Revenant's HLnc rises, because its world falls earlier with more humans left. | 0.01: Sprinter fell 0%, 76.5 fallen at day 730. 0.05: Sprinter day 119, 97.5 fallen, Revenant HLnc 0.45. 0.10: 108.5, 110.5, 0.47. 0.15: 105, 112, 0.49. About +0.02 Revenant HLnc per +0.05. |
| `FEAR_MAX` | Helps humans everywhere. Sprinter's world fall is the binding constraint. | (F4) 0.3 → 111 fallen countries, 0.4 → 99–100, 0.5 → 76–79 (fails) |
| `FEAR_OVERLAP` | Stronger protection; no waves in play. | (F4 + new inflow) 0.3: Sprinter fall day 122.5, Revenant fell 87%, as-played waves 2 in about 5,100. 1: Sprinter and Revenant never fall. Keep 0. |
| `FEAR_A50` | Weak: 1e-4 to 1e-3 gives the same bands | — |
| `LEARN_START` | Helps humans early: more containment, slower spread, fewer island arrivals. | Table in §10.3.6. Bound by test 6: never below 0.95. 0.97–1.0 pass everything. |
| `LEARN_SCALE` | Slows learning, which helps zombies late. | (F4) 0.5 → 1.0: Sprinter fallen 104 → 113 |
| `DENS_FLOOR` | A slower breach rate, so a longer tail. A tail knob: little band effect at 0.2–0.5 (Revenant HLnc 0.47 → 0.48 at 0.5). | Brazil@730: 0.2 → 1.3–1.5% (F4), 0.3 → 1.93%, 0.5 → 2.75% (world 30.1%; Sprinter fall day 113.5, 104 fallen) |
| `HIDE_EPS` | A faster breach rate, so a shorter tail. A tail knob: no measurable band effect. | 0.03 → 1.93%, 0.06 → 1.07% (Revenant HLnc 0.47 both) |
| `HIDE_RATE` | Hideouts fill faster. | (F4 + new inflow) 0.1 → Brazil 1.86%, world 27.8%; 0.3 → 2.14%, 28.8%; every band passes at both |
| `HIDE_BASE`, `HIDE_RURAL` | A bigger hidden share, which counts as humans: raises every HL, including Revenant's HLnc | No hiding at all: Revenant HLnc 0.47 → 0.45 |
| `CORDON_*` | The lever's balance | (F4) β 0.3 with κ 0.5: Nationwide wins every strain (Sprinter fell 30 → 0 of 30). β 0.1 with κ 0.8: it loses everywhere. Chosen: 0.2 and 0.6. |
| `CLASS_OPEN`, `CLASS_RESTRICTED` | Land coupling inside Europe and on the restricted borders | Bands and ρ insensitive, ±0.002 (F4) |
| DMZ multiplier (closed list) | Only if KOR → PRK exceeds 2/16 | (F4) 0.003 gave 2/64 where 0.01 gave 11/64 on a stronger-fear variant. Not needed: 1/64. |

`DENS_FLOOR` and `HIDE_EPS` act as near-substitutes: both set how fast hideouts are found in a fallen country.

**Thin margins** (check these first after any change): Revenant HLnc ≤ 0.5 (0.47 on the §7 set; 0.471 over 200 more runs, which is the true margin); test 6 islands (NZ by day 180: 0/10, but 0.95 already reaches the limit); the Sprinter fallen-country count at day 730 (110.5, keep ≥ 95); `tail.world` (29.1% in 20–35%). Shambler containment is not thin (27–28%).

**Joint procedure** (owned by E, using H's harness):
1. Build with the design values, then run `npm test`, `node tools/calibrate.mjs` and `node tools/realism.mjs --json out.json`.
2. Bands come first, in this order:
   - a. Sprinter's fell share and day: `FALL_FRAC`, then `FEAR_MAX`. Keep the `tail` fallen-country count ≥ 95.
   - b. Shambler's containment and HLnc, and test 6: `LEARN_START` 0.95–1.0, in 0.01 steps (never below 0.95: New Zealand by day 180).
   - c. Revenant's HLnc ≤ 0.5: lower `HIDE_BASE`/`HIDE_RURAL` (hiders count as humans), or lower `FALL_FRAC` within the Sprinter margin of step a (keep the fallen-country count ≥ 95). `HIDE_EPS` and `DENS_FLOOR` do not move it.
   - d. Lurker: no knob needed (wide margins).
3. The tail targets: `DENS_FLOOR` and `HIDE_EPS` (tail-only knobs).
4. The US ratio: exact by construction. A failure there is a plumbing bug, not a calibration problem.
5. Waves are report-only: do not tune for them.
6. Re-pick the demo (§10.8.5), then re-run everything. Record each change, with its reason and the `--compare` rows, in the comment at the top of sim.js and in the README.

**Acceptance:**
- every §7 test, unchanged in its bands;
- every package-1 realism target (COVID and H1N1 ρ ≥ 0.70, DMZ ≤ 2/16, India → China ≤ 2/16, Russia and Canada annual mean > 0 °C, bitten after about 1000 km < 1%);
- the `tail` targets and the US plumbing row of §10.7 (`waves` has no target);
- the demo window of 100–130 days with the §3.1 first frame;
- perf under 250 ms;
- page size under 2 MB.

#### 10.8.4 Known limits: no second waves in play (report-only, decided), a Revenant tail, and a status-switch artefact

**Second waves: the approved target is not met; the row is report-only, decided by the user (October 2026, option 1 below; §11.12).** The approved target was "plateaus and second waves appear in some countries while strain personalities keep their character". The package keeps the personalities; second waves do not appear in play. This section proposed making the waves row report-only; that changed an approved target, so it was the user's decision, and the user chose option 1. The options, kept as the record:
1. **Accept report-only**, with the epidemic widths shown. A width is the number of days at or above half a country's peak (a full width at half maximum). v3 had widths too (79 · 18 · 86 · 92 days as played; package 2: 80 · 17 · 95 · 74), so they say how long peaks last; they do not show plateaus appearing, and as played they are cut off at the outcome day.
2. **Loosen the bands so that fear can carve troughs.** On the built engine and final data, `FEAR_OVERLAP` 0.5 gives 23 waves in 7,465 country-epidemics as played (Saudi Arabia, Niger and Israel), but Sprinter's world never falls (0 of 30, band ≥ 60%), Revenant falls in 37% of runs (band ≥ 40%) and the world keeps 41.7% at day 730 (tail target ≤ 35%); so this needs looser Sprinter and Revenant bands and tail target. `FEAR_OVERLAP` 0.3 gives 5 in 7,506 with every band passing (Sprinter falls on day 132), but the world keeps 35.6% at day 730, just over the tail target. `FEAR_MAX` 0.4 gives 1 in 7,636 and passes everything. The reviewer also found no waves from `HIDE_SAFE` 5e-4, `FEAR_MEMORY` 10 or `FAT_DAYS` 30 with `FAT_FLOOR` 0.2 (0–1 in about 7,600).
3. **Sub-national structure** in a later package (the roadmap's regions, or urban and rural pools), which gives travelling fronts inside a country.

**Measured as played** (up to the outcome, F5, 5 patient zeros × 2 seeds): 0 waves in 5,035 country-epidemics (v3: 1 in 5,030). Built engine, final data, 3 seeds: 0 in 7,628 (v3: 1 in 7,399). Widths: Lurker 87 → 95 days, Revenant 92 → 73 (74 built) because its world falls earlier at the new FALLEN line (day 513 → 484); Shambler 80 → 82, Sprinter 18 → 17. The designer's "waves present" and "plateaus widen" figures counted post-outcome days under runOn: those 20 waves came from three countries (South Sudan, Niger, Uruguay) after the world had ended, and they are now the separate long-night row.

The designer tried seven ways to make second waves common:
- stronger and sharper fear (Hill exponent 2–4, a maximum of 0.4–0.8);
- slower fear (rising over 14–21 days);
- fatigue on curfews as well;
- curfews that ease when attacks fall;
- hiders coming out earlier;
- governments standing down after a clearing;
- fear multiplied with curfews.

**Findings:**
- **Why troughs and character pull apart.** Every variant that carves a trough under half the first peak does so by flipping the bite-versus-kill balance. The same flip saves the countries Sprinter needs to fall. With the product rule, Sprinter's world falls in 0 of 30 runs.
- **Country shapes.** Isolated-country runs show shoulders and plateaus, not oscillations.
- **Waves after a clearing.** Of 69 Shambler epidemics that cleared, 25 were reinfected, and none grew to 10% of the first peak.

**Long-night waves, and a status-switch artefact.** After the outcome (built engine, 3 seeds), Sprinter has 3 waves, all in Niger, and they are behaviour: Niger never falls; around day 230, with its zombies below 1 in 10,000 and fear faded, its hiders (7.5% of its people) come out, and the zombies still at large spread again (a second peak around day 360). Revenant has 9, all in Uruguay, and they are an artefact. Uruguay falls straight from LOCKDOWN without collapsing; on that day `lock` turns false, which removes the curfew term in π, the ×1.5 on κ and σ and the military factor, so the zombie count bottoms out (about 29,000) exactly on the fall day and climbs back to about 100,000. At package 1's 1% line the switch came when nearly nobody was left in the open; at 10% it matters. On a reviewer's engine copy, keeping LOCKDOWN rates for a FALLEN country with no collapse and a lock day removed all 9 and left every as-played row unchanged. The engine was left as calibrated; that fix is a candidate for the next package.

**Survivor tail: it holds for fast-rotting strains only.** The tail targets (§10.7) are Sprinter's, as the roadmap set them. Shambler and Lurker keep 1.3–5.2% of the people of their fallen countries of 50M+ at day 730 (Brazil and India as patient zero, 4 seeds each). Revenant's zombies rot slowly (half-life 365 days), so the horde in a fallen country stays large and keeps breaching the hideouts: the median fallen country of 50M+ keeps 0.08% at day 730 (v3: 0.04%; from India 0.07–0.11%), and 1.5% at the outcome only because most of them fell recently. Revenant from Brazil, seed 1: Brazil falls on day 198, has 1.9% of its people in hiding on day 240, 0.08% at the outcome (day 468) and 0.015% on day 720, while its zombies number 15% and then 6.5% of its former population. The harness shows this in report-only `tail.rev*` rows. Knobs that would lengthen it (a lower `HIDE_EPS`, a higher `DENS_FLOOR`) act on every strain and were not tuned.

#### 10.8.5 Demo

- `DEMO` must be re-checked and re-picked with `tools/pick-demo.mjs` on the final engine and data. The §3.1 criteria, the preferences and the fall window of 100–130 days are unchanged.
- **Seed 401 on F5:** day 20 shows 12 countries in 2 regions, 7 detected and 3 air arrivals in the last 3 days; 89 countries have fallen by day 120, and the world falls on day 117. The continent preference must be re-checked.
- **Other seeds (F4):** 125 of seeds 1–500 met the frame, fallen-by-120 and fell criteria, with fall days of 94–130 (median 109).
- **Records:** record the new seed in `DEMO`, in the sim.js header and in README §3.1.
- **Result (built engine, re-checked on the final review's border data):** `tools/pick-demo.mjs` ranks seed 441, startDay 20 first (412 of seeds 1–500 meet §3.1 and 319 also the preferences; 318 before the border re-class). Its first frame shows 16 countries in 4 regions, 13 detected, and zombie flights into Thailand, the United Kingdom, Nigeria, Mexico and Italy (air arrivals on 4 continents outside South America; 4 of them and 5 arcs in the last 3 days); 88 countries have fallen by day 120 (89 before the re-class) and the world falls on day 106. `DEMO` is now seed 441. Seed 401 still meets the criteria and the preferences (12 countries in 2 regions; the world falls on day 114, where the prototype gave 117) but ranks lower. Both falls are at the new FALLEN line: at package 1's 1% line seed 441 survives to day 730 (63 fallen by day 120), so the demo's fall window holds because of the redefinition (§2.12).

### 10.9 UI hooks (Builder U; Builder U also owns the DOM additions)

Every new read is guarded: `sim.state.R || zeros`, `x.fear && …`, and so on. The page must still work on a v3 engine and on ZDATA v2.

- **Humans everywhere include hiders.** Wherever the app computes per-country humans from a day view (`v.S + v.E`), it becomes `v.S + v.E + (v.R ? v.R[i] : 0)`. That covers:
  - the map's humans metric (`metric-humans`);
  - tooltips;
  - the country panel;
  - the leaderboard, both tabs;
  - the table view's Humans % column;
  - `aria-valuetext`.
  The world tiles already read `history.humans`, which includes R.
- **Tiles.** The Humans tile's sub-line appends ` · {fmtCount(hidden)} in hiding` when `history.hidden[d] ≥ 0.001·W0`. On phones (< 700 px) it does so only when hidden ≥ 1% of humans.
- **Country panel** (`src/index.html`):
  - add `<div id="cp-hidden-row" hidden><dt>In hiding</dt><dd id="cp-hidden"></dd></div>` to `.cp-stats`, shown when R > 0 on the view day, with the share ("4.1M · 1.9%");
  - add `<div id="cp-behaviour" hidden></div>` after `#cp-bars`. Small meters, read from `explain` at the live day and hidden while scrubbing, like the why-text rate note:
    - **Fear**, 0–1 (F), with "fatigue ×0.6" when fatigue < 0.95;
    - **Fighters' experience**, `×{alpha.learning}`, shown only when `alpha.learning ≥ 1.0` (in play that is mostly after a long fight; §10.3.6);
  - a chip "Cordons in force", when `explain().cordon > 0`.
- **Why-text.**
  - The panic factor (`'chaos'`) goes. A `'fear'` factor (`FACTOR.fear = ['Fear', false]`, "Fear cuts bites by N%") is used when `beta.source === 'fear'`, with value `beta.behaviour`. When `source === 'orders'`, the existing curfew or martial-law factor uses `beta.behaviour`.
  - A cordon factor ("Cordons cut bites by N%") is added when `beta.cordon < 0.995`.
  - For a FALLEN country with no fall day, the line becomes "Fewer than 1 in 10 people are left in the open."
  - The FALLEN text appends " {R} people hide." when R ≥ 1, with R read on the view day (final review: while scrubbing it matches the panel's "In hiding" row; the rates stay those of the live day).
- **Timeline.**
  - A new band `.area-hidden`: an **overlay inside** the humans area, never stacked on top of it (`history.humans` already includes R). It spans from `y(humans − hidden)` to `y(humans)` and is drawn from `history.hidden` with `fill: url(#hidden-pattern)`, a dotted pattern defined in the SVG from `--human` and `--surface`. It needs no new colour token.
  - The right-end label "In hiding" joins the one-pass label placement when hidden ≥ 1% of W0.
  - The country chart (`#cp-chart`) does the same from `countryHistory(key).R`.
- **Response sliders.** `cordons` appears automatically, since it is a response META entry, with the labels Off, Hot zones and Nationwide, its help text and `aria-valuetext` ("Internal cordons: Nationwide"). The ghost keeps the old setting. When cordons were Off, the ghost phrase is "Without nationwide cordons" or "Without hot-zone cordons". When they were already on (final review: "Without hot-zone cordons" after a step down from Nationwide read as "no cordons"), the ghost names the setting it kept: "With nationwide cordons kept: {N}% left" or "With hot-zone cordons kept: {N}% left", for a step to another level or to Off; the result sentence then reads "Hot-zone cordons: {M}% of humans left by day 730, against {N}% with nationwide cordons kept ({±k} points)", or "Lifting the cordons: …". Scenario codes are read only through `ZSim.decode`, which accepts Z1 and Z2, so no app regex changes; the setup drawer's Load (button or Enter) rewrites the code field in the current Z2 form, even while the field has focus.
- **Dispatches.**
  - New types fold like the others below priority 60. Fold templates: "Streets empty in N countries", "Survivors hold out in hiding in N fallen countries" (`hideout`), "Survivors come out of hiding in N countries", "Fighters in N countries have learned how to put the dead down".
  - The `hiding` world milestone (pri 60) gets a story marker, the headline and `#live`, like `milestone`.
- **End card.**
  - `#ec-stats` gains "In hiding: {fmtCount(summary.hidden)}" when it is > 0.
  - The subtitles' "{humans} still hold out" already includes hiders. In the half-the-nations variant, "{humans} people still hold out in {N} countries" counts S+E1+E2+R over the N inhabited countries that have not fallen (final review: the world total also holds the survivors hiding in fallen countries, 133 million at the demo's end). "Toughest holdout" (`summary.holdout`) is unchanged.
  - The "Fewer than one in ten people are left" variant is unchanged; WORLD_FELL_HUMANS is unchanged.
- **Help, "About the data":**
  - "US land-border crossings: U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data 2024 (public domain)";
  - "Border elevation: NOAA ETOPO1 (public domain)";
  - "Border openness classes: curated (Schengen and other open-border areas, restricted and closed borders)".
- **`test/build.test.mjs`** checks for the new ids (`cp-hidden`, `cp-hidden-row`, `cp-behaviour`).
- **`tools/smoke.mjs`** adds:
  - the cordons slider has 3 steps with labels and makes a ghost line;
  - a Z1 code and a Z2 code in the hash both load;
  - on the demo, at its end card, a fallen country's panel shows "In hiding" and the timeline draws `.area-hidden` inside the humans area;
  - there are no console errors;
  - final review: a cordons step from Nationwide to Hot zones labels the ghost "With nationwide cordons kept"; Enter in the code field loads a Z1 code and shows it as Z2; the demo's end card counts only the standing countries' people in "still hold out in N countries"; scrubbing a fallen country gives the why-text the view day's hider count.

### 10.10 Performance budget and tests

**Performance** (F5 prototype, Node, full history, median of 5):

| Preset | v3 | F5 | F5 to day 730 (runOn) |
|---|---|---|---|
| Shambler | 81.3 ms | 89.9 ms | 136 ms |
| Sprinter | 27.4 ms | 26.8 ms | 166 ms (test-only) |
| Lurker | 109 ms | 121 ms | 121 ms |
| Revenant | 72.7 ms | 69.2 ms | 134 ms |

- Budget: 730-day runs under 250 ms, with a hard limit of 1000 ms. Each simulated day may cost up to 20% more than v3.
- Memory: `hist.R` adds 0.52 MB per sim at 730 days; `landFlowE` 5 KB.
- Page: about +16 KB (ZDATA and engine code).

**Engine tests (E, `test/sim.test.mjs`).**

- **P2-1 API.**
  - PARAM_META has 14 entries, with `cordons` after `travelPolicy`.
  - `VERSION` is `"2"`.
  - The new CONSTANTS keys exist, `FALL_FRAC` is 0.10 and `LEARN_START` 0.97.
  - `encode` writes Z2, and Z2 round-trips every preset and 20 random step combinations.
  - The Z1 code of the §3.6 example decodes with `cordons: 0` and the old values.
  - A 14-digit Z1 or a 13-digit Z2 returns null.
- **P2-2 Hiding.**
  - Over 730 days for each preset, with runOn: R ≥ 0, `R ≤ hideCap·(1 + 1e-12)`, and `massError()` (including R) < 1e-9.
  - Travel never changes R: two fresh sims with the same seed and params except `travel` (true and false), and the same hand-set state: Brazil with a large outbreak (E1 = 1e6, Z = 1e5), its neighbour Paraguay with R = 0.01·pop0 and no outbreak. After one step, `state.R` is identical in every country (Paraguay's hiders come out by exactly `R·(1 − e^(−HIDE_OUT))` in both).
  - FALLEN fires exactly on the first day S+E1+E2 < 0.10·pop0.
  - Sprinter from Brazil, seeds 1–3, runOn to day 730: Brazil's humans share is 1–5%.
  - `explain().hiding` fields are finite.
  - `dayView(d).R` and `countryHistory(k).R` match `state.R` on the live day.
- **P2-3 Encounters** (the density floor, isolated from hiding). Shambler params with `{travel: false, substeps: 1}`, seed 1, a fresh sim with no `seedOutbreak`. Brazil (`076`), state set directly: E1 = E2 = C = R = 0, `mode = 0`, X holds the rest of pop0.
  - **Floor binds:** S = 0.0998·pop0, Z = 2e-4·pop0, so P = 0.1·pop0 and Pd = 0.3·pop0. Before the step, `explain().hiding.density === 3` (within 1e-12). Step once. Then `S_before − S_after = S·(1 − exp(−β·(Z/(0.3·pop0))·min(1, S/pop0)^q))` within a relative 1e-9, with β = `explain(key).beta.total` read after the step and q = `world.q[i]`; the same formula with P instead of Pd is off by a factor of about 3.
  - **Floor does not bind:** S = 0.5·pop0, Z = 2e-4·pop0, so Pd = P; `density === 1`; the same assertion with P.
  - Why this isolates the floor: R = 0, and Z/Pd (6.7e-4 and 4e-4) is below `HIDE_Z_LO`, so nothing hides, is breached or comes out. In the prototype both cases matched to 2e-13.
- **P2-4 Fear.**
  - `F ∈ [0, 1)` throughout.
  - `fatigue` never increases.
  - With `responses: false`, fear is still > 0 in an outbreak country.
  - `explain().beta.behaviour === 1 − max(π, φF)` (FEAR_OVERLAP 0), and `beta.panic === 1`.
  - `explain().fear.travel === 1 − 0.4·F`.
  - Land demand: Lurker from the US (`840`), `responses: false`, seed 1. Step until the US and Mexico are both in continuous mode and `F_MEX > 0.01` (day 89 in F5; fail if not by day 365). Clone; on the clone set `behaviour.A[MEX] = 0` (so its next F is 0). Step both one day. The day's increment of `landFlowE` on the US → MEX edge in the original equals `(1 − FEAR_LAND·F_MEX)` times the clone's, within a relative 1e-9, with F_MEX the original's `behaviour.F` after the step.
- **P2-5 Learning.** `learn ∈ [LEARN_START, LEARN_MAX]`, never decreases per country, and equals the formula applied to `behaviour.K` as it stood after the previous step (within 1e-12).
- **P2-6 Cordons.**
  - `setParams({cordons: 2})` emits the intervention text and leaves a clone unchanged.
  - A DETECTED country gets `cordon = 0.6·(0.4+0.6g)`.
  - Hot zones only after martial law is ordered.
  - κ in `explain` falls by the factor.
  - Brazil seeds 1–6: Nationwide raises Shambler's mean humans left by ≥ 0.02 (F5: +0.069), and Lurker's by no more than 0.01 (F5: −0.020).
- **P2-7a Borders, engine rule (fixture, always runs).** ZDATA built in the test from `buildZData()` with `cls`, `lenKm`, `terrain` and `vol` added to a handful of pairs (one of each class, one data pair on each side of the US):
  - on every land edge, `pop0_i·landShareE = pop0_j·landShareE` reversed, and the same for Z;
  - `Σ base·LZ·zLenNorm = Σ base` within 1e-9;
  - open edges are ×CLASS_OPEN, restricted ×CLASS_RESTRICTED and closed edges carry only their multiplier;
  - `proxyK` matches the geometric-mean formula;
  - every fallback row of §10.4.6, including: without the new fields `landShareE` and `landShareZ` equal `landShare·landMult` exactly.
- **P2-7b Borders, real data (passes once B's `data/borders.json` lands).**
  - The US ratio is 3.94 ± 0.01; `proxyK` 5.378e-3 ± 1%; `zLenNorm` 0.691 ± 0.01 (0.692 before the final review's border classes).
  - 98 open directed edges, 34 restricted, 42 closed (26 and 40 before the final review); the DMZ keeps 0.01.
  - Lurker from the US, `responses: false`, seed 1, 120 days: Mexico's share of the US's bitten land movers (`landFlowE`) is 0.70–0.85 (F5: 0.787).
  - Shambler from South Korea crosses into North Korea overland in ≤ 2 of 16 runs (R2 unchanged). With flights off, India → China overland ≤ 2 of 16.
- **P2-8 `runOn`.** No outcome event before `maxDays`; `endedAt` matches the first day the outcome check matched (compare with the same seed without runOn: same type and day); the outcome is set on `maxDays` with `endedAt`.
- **P2-9 Events.**
  - For each new type: priorities, data and text as in §10.2.7 and §10.3.8; texts pass the §7 13b article checks.
  - `hiding` fires at most once; `hideout` only right after `fallen` for the same country on the same day; `reemerged` only for pop0 ≥ 5e6, at most once per episode; `learned` never for a FALLEN or COLLAPSED country.
  - `fear` fires again for a country only after its `cleared` event.
- **Test 10 extension (clone).** Sprinter from Brazil, seed 1: run to day 40 (in F5, Brazil then has 4.5M in hiding and F = 0.62), clone, step both to day 140 (or to the outcome). Events (type, key, day, text), every `behaviour` array, `state.R`, `landFlowE`, `_hideEp`, `_fearSent` and `_learnSent` are identical. Then write into the clone's `behaviour.A`, `_hideEp` and `_fearSent`, and check that the original's are unchanged.
- **Existing tests:**
  - test 1 changes from 13 to 14 META entries;
  - tests 5–9 keep their bands;
  - test 12 runs on the new perf numbers;
  - test 13 runs on the new DEMO;
  - tests 14 and 15 change their `explain` field lists; R2 adds the class and length assertions.

**ZDATA tests (E, `test/zdata.test.mjs`).**
- ZDATA is version 3.
- When `data/borders.json` carries the new fields, ZDATA `borders` carry `cls`, `lenKm` and `terrain` on every pair and `vol` on exactly CAN–USA and MEX–USA; without them, the build still passes and the fields are absent.
- The closed-class check throws on a mismatched fixture.
- The existing 6d, 6d2, 6d3 and 7 keep passing (6d counts 21 closed pairs; its range was 12–20 and is 12–21 since the final review added KHM–THA).

**Border-data tests (B, `test/borders.test.mjs`).**
- Every pair carries `cls` (one of the four), `bloc` (string or null), `lenKm` (integer > 0), `elev80` (integer) and `terrain` (0.2–1, 2 decimals), in the field order of §10.4.2.
- Exactly 49 pairs are open: the 41 Schengen pairs and the 8 listed.
- Exactly 17 pairs are restricted, each with a reason in `restricted` (13 before the final review).
- The `cls: "closed"` pairs equal the `closed` list (21 pairs), which includes FIN–RUS, RUS–UKR, BLR–UKR and KHM–THA at 0.05 with reasons.
- `vol` and `volSrc` sit on exactly CAN–USA and MEX–USA, and `vol` equals `round(years["2024"][X] / years["2024"].days)` from the reference file.
- The reference file has `source`, `url`, `licence`, `query`, `measures`, `unit` and `years["2024"]` with `MEX`, `CAN` and `days`; the 2024 ratio is 3.9–4.0.
- CHN–IND terrain is 0.2 and COL–PAN 0.2 (override, with its reason); ARG–CHL 0.28 and CHE–ITA 0.69 (±0.01); the §10.4.2 length checkpoints within 1%.
- `buildBorders()` then `formatBorders()` equals `data/borders.json` byte for byte (`node tools/borders.mjs --check`).

**Harness tests (H, `test/realism.test.mjs`):** the §10.7 additions.

### 10.11 After the package

- Fold §10 into §2–§7: §2.1 (R), §2.3 (constants, META), §2.5 (step order), §2.7, §2.8, §2.9, §2.10, §2.12 (the calibration table), §3 (API), §4.1 step 10, §5 (UI) and §7 (tests). Update the closed-border count from 17 to 20 (21 since the final review) in §2.8, §4.1 and §9. Add a "Realism package 2" entry to §9, as package 1 has.
- Freeze the published engine and ZDATA as `tools/baseline-v4/`, the "before" of the next package.
- Update the README: "The model" items 2, 3, 6, 8 and 10; "Realism checks" (the new metrics, `--baseline-v3`, as played and long night); a "Results of realism package 2" table from `--compare tools/realism-v3-full.json tools/realism-v4.json`; the data sources (BTS, ETOPO1) and the closed-border count (20; 21 since the final review).

Done in the calibration pass (October 2026): §2.12 holds the package-2 calibration table; §3.1 has `VERSION` "2" and the new `DEMO`; §2.8 and §4.1 carry the 20 closed pairs, the package-2 border fields and ZDATA version 3; §9 has the "Realism package 2" entry; §2.1, §2.3, §2.5, §2.7, §2.9, §2.10 and §3.6 open with a pointer to the §10 rules that amend them, and §10 stays the authoritative text for those rules and for §5 and §7 until they are folded in full. The README has every item above. `tools/baseline-v4/` (`sim.js` and `zdata.json`) freezes the engine and ZDATA as calibrated; refresh it if the engine changes before the page is published.

Done in the final review (October 2026): the border classes of six pairs (§10.4.2: KHM–THA closed, so 21 closed pairs in §2.8, §4.1, §7 test 6d and §9; AZE–GEO, AZE–IRN, AZE–RUS, NOR–RUS and DJI–ERI restricted, so 17) and the Schengen reason; every built-engine number re-measured on that data (§2.12, §3.1, §9, §10.1, §10.8, README); a report-only Revenant tail in the harness (§10.7); the fall-based rows marked as such, with the package-1-line reading aid (§2.12, §9); the second-waves decision put to the user (§10.8.4); the UI fixes of §10.9 (end-card standing count, ghost label when cordons step between levels, Z1 codes loaded with Enter, the why-text's hider count while scrubbing). `tools/baseline-v4/zdata.json` was refreshed for the new border data (the engine is unchanged).

### 10.12 Builder contracts

The names below are exact. A builder that needs anything not listed here asks before inventing it.

**E → everyone (engine API, `src/sim.js`).**
- `ZSim.VERSION === "2"`.
- `ZSim.CONSTANTS` adds: `DENS_FLOOR 0.3`, `HIDE_RATE 0.1`, `HIDE_Z_LO 0.001`, `HIDE_Z_HI 0.01`, `HIDE_BASE 0.02`, `HIDE_RURAL 0.08`, `HIDE_EPS 0.03`, `HIDE_SAFE 1e-4`, `HIDE_OUT 0.05`, `FEAR_MAX 0.30`, `FEAR_A50 3e-4`, `FEAR_RISE 7`, `FEAR_MEMORY 30`, `FAT_DAYS 120`, `FAT_FLOOR 0.4`, `TRUST_BASE 0.5`, `FEAR_COLLAPSE 0.5`, `FEAR_OVERLAP 0`, `FEAR_AIR 0.4`, `FEAR_LAND 0.4`, `LEARN_START 0.97`, `LEARN_MAX 1.35`, `LEARN_SCALE 1.0`, `CORDON_LEVEL [0, 0.3, 0.6]`, `CORDON_BETA 0.2`, `CORDON_KAPPA 0.6`, `CORDON_ZOMBIE 0.5`, `CLASS_OPEN 2.0`, `CLASS_RESTRICTED 0.3`, `LEN_REF_KM 414`, `LEN_MIN 0.25`, `LEN_MAX 3`; changes `FALL_FRAC` to 0.10. Strain preset values are unchanged.
- `ZSim.PARAM_META[12]` (after `travelPolicy`, before `startMonth`): `meta("cordons","Internal cordons","response",false,"level",[0,1,2],0,"Seal infected districts once an outbreak is confirmed: fewer bitten people leave and crowds mix less, but health workers on the checkpoints isolate fewer of the bitten.",["Off","Hot zones","Nationwide"])`.
- `ZSim.DEFAULT_PARAMS`: `cordons: 0`, `runOn: false`.
- Scenario codes: `Z2-{ISO3}-{seed base 36}-{14 base-36 digits}`; Z1 with 13 digits still decodes (`cordons` 0).
- `world.hideCap`, `world.landShareE`, `world.landShareZ`, `world.landClass` (Uint8Array: 0 normal, 1 open, 2 restricted, 3 closed), `world.landVolume`, `world.landLenKm`, `world.landTerrain`, `world.proxyK`, `world.zLenNorm`.
- `sim.state.R`; `sim.behaviour.{A, D, F, fatigue, learn, K, cordon}`; `sim.landFlowE`; `sim.history.hidden`; `sim.hist.R`; `dayView(d).R`; `countryHistory(k).R`; `sim.endedAt`.
- Private flags (top-level typed arrays): `_hideEp`, `_relR`, `_fearSent`, `_learnSent`; number `_hidingSent`.
- `explain(key)`: `hiding.{hidden, share, cap, drive, inflow, breach, comingOut, density}`, `humansLeftFrac`, `openFrac`, `beta.{base, contact, cold, response, fear, behaviour, source, cordon, panic, total}`, `alpha.learning`, `fear.{awareness, level, fatigue, trust, F, travel}`, `cordon`.
- `outcome.summary.hidden`, `outcome.summary.humansOpen`; `outcome.endedAt` under runOn.
- Events: `hideout` `{hidden, share}` pri 45/30; `reemerged` `{hidden}` pri 40; `hiding` `{threshold: 1e8}` pri 60; `fear` `{level}` pri 15; `learned` `{factor}` pri 20; `fallen` gains `data.hidden`; `intervention` `{param: "cordons", value, label}` pri 45.

**E ↔ B (`tools/zdata.mjs`).**
- `buildZData({root, quiet})` keeps its signature, its `countries[].{iso3, key, neighbors}` and its neighbour pairs. B calls it from `tools/borders.mjs`.
- ZDATA `version: 3`; `borders[]` = `{a, b, popA, popB, cls?, lenKm?, terrain?, vol?}` (keys, `a` before `b` by index); `closedBorders[]` = `{a, b, mult, reason}` unchanged in form.

**B → E and H (`data/borders.json`).**
- `pairs[]`: `{a, b, popA, popB, cls, bloc, lenKm, elev80, terrain, vol?, volSrc?}`, iso3, `a < b`, sorted.
- Top-level keys in order: `about, source, licence, method, pairs, closed, restricted, openGroups, normalBlocs, terrainOverrides, volumeSources`.
- `closed[]`: `{a, b, mult, reason}` (20 pairs). `restricted[]`: `{a, b, reason}` (13). `openGroups[]`: `{name, members?, pairs?, reason}`. `normalBlocs[]`: `{name, members}`. `terrainOverrides[]`: `{a, b, terrain, reason}`. `volumeSources[]`: `{id: "bts2024", name, url, licence, measure, year: 2024}`.
- Exports of `tools/borders.mjs`: `CLOSED`, `RESTRICTED`, `OPEN_GROUPS`, `NORMAL_BLOCS`, `TERRAIN_OVERRIDES`, `VOLUMES`, `buildBorders`, `formatBorders`.

**B → H (`data/reference/bts-border-crossings.json`).**
```
{
  "source": "U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data",
  "url": "https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2",
  "licence": "Public domain (U.S. federal government work)",
  "query": "<the 2024 SoQL URL of §10.4.1>",
  "measures": ["Personal Vehicle Passengers", "Bus Passengers", "Pedestrians", "Train Passengers"],
  "unit": "inbound persons per calendar year",
  "years": {"2024": {"MEX": 182851245, "CAN": 46398443, "days": 366}, "2023": {…}, "2019": {…}},
  "note": "<optional: revisions, or why 2019/2023 are missing>"
}
```
`MEX` is the US–Mexico border, `CAN` the US–Canada border. `years["2024"]` is required; the others are optional.

**H (`tools/realism.mjs`).**
- `METRICS` = `["covid", "h1n1", "climate", "borders", "flights", "detection", "personalities", "demo", "perf", "tail", "waves", "cordons", "behaviour"]`.
- New exports: `BASELINE_V3 = {engine: "tools/baseline-v3/sim.js", zdata: "tools/baseline-v3/zdata.json"}`, `waveStats(z, T, pop0) → {epidemic, wave, width}`, `loadBts(refDir) → the reference object or null`.
- CLI: `--baseline-v3`; `--only` accepts the new metric names.
- Row ids: `tail.brazil`, `tail.world`, `tail.bigFallen`, `tail.peakHidden`, `tail.hiddenEnd`, `tail.fallenN`; `waves.<preset>`, `waves.<preset>Night`, `waves.pooled`; `borders.usLand`, `borders.usLandShare`, `borders.usLandProxy`, `borders.usLandFlow`; `cordons.<preset>`; `behaviour.<preset>`.
- Feature detection: runOn = `'runOn' in ZSim.DEFAULT_PARAMS`; hiders = `!!sim.state.R`; volumes = `!!world.landShareE`; flows = `!!sim.landFlowE`; cordons = `ZSim.PARAM_META.some((m) => m.key === "cordons")`; behaviour = `!!sim.behaviour`; outcome day = `sim.endedAt` or the shim.
- Files: `tools/realism-v3-full.json` (`--baseline-v3`, every metric, `--seeds 40`). `tools/realism-v4.json` is written by E after calibration.

### 10.13 Design review

The critic's verdict was "build it after three spec fixes". Each amendment, and what this section did with it:

| # | Amendment | Decision | Where |
|---|---|---|---|
| 1 | [must] The hiding inflow overshoots hideCap | **Applied.** `into = min(S, (hideCap − R)·(1 − e^(−HIDE_RATE·drive)))`; HIDE_RATE redefined as the share of the empty space filled per day; `explain.hiding.inflow = HIDE_RATE·drive`. Re-checked: 0 overshoot days (was 5,172 in the invariant set), 0 violations, every band and tail target passes. | §10.2.2, §10.2.3, §10.2.8 |
| 2 | [must] Waves and plateaus only pass on post-outcome days | **Applied.** Measured as played (days 0…E) and as a separate long-night row; distinct countries reported; `waves` is report-only. The claim that waves appear is dropped and the approved target is recorded as not met. | §10.1, §10.7, §10.8.4 |
| 3 | [must] Test P2-3 cannot see the density floor | **Applied, with a different state.** The critic's state (S = Z = 0.05·pop0, R = hideCap) still has breaches adding to E1 on the day; the rewritten test keeps Z/Pd below `HIDE_Z_LO` and R = 0, so hiding is fully out of the way, and asserts the S drop exactly. Prototype: both cases match to 2e-13, and the P-based formula is off ×3. | §10.10 P2-3 |
| 4 | [should] Revenant knobs | **Applied.** HIDE_EPS and DENS_FLOOR marked tail-only; step 2c names HIDE_BASE/HIDE_RURAL and FALL_FRAC; FALL_FRAC row added (re-measured on F5: 0.45 / 0.47 / 0.49 at 0.05 / 0.10 / 0.15); 200-run HLnc (0.471) recorded as the true margin. | §10.8.3 |
| 5 | [should] LEARN_START evidence is stale | **Applied, and changed the value.** On F4 plus the new inflow, 0.95 put test 6 on its limit (NZ 2/10 on the test's own seeds, 3/60). 0.97 gives 0/10 (1/60), keeps every band (Shambler 27%, Sprinter day 108.5, Revenant 0.47) and still starts below v3's α. The table and the "never below 0.95" rule replace the old rows; test 6 is on the thin-margin list. | §10.3.6, §10.8.3 |
| 6 | [should] Hiding is mid-epidemic and overlaps with fear | **Applied, option (a).** The 1-in-1,000 trigger stays; §10.1, §10.2.1 and §10.2.4 now say hiding is sheltering during any serious outbreak, and the overlap with fear is intended and attributed (§10.8.2). Option (b) (0.01/0.05) was re-checked: it still left about 50–70 never-fallen countries hiding per run and cut the tail slightly, so it did not buy the separation it promised. The world `hiding` event fires once, at 1e8; `reemerged` needs pop0 ≥ 5e6. | §10.1, §10.2, §10.2.7 |
| 7 | [should] Learning only matters after a fall | **Applied.** The narrative says so; `learned` is kept but limited to countries that are neither FALLEN nor COLLAPSED (0–3 per run on F5); the meter is "Fighters' experience", shown only at ≥ ×1.0; learning is in the tail attribution. Faster learning is left to a later package. | §10.3.6, §10.3.8, §10.8.2, §10.9 |
| 8 | [should] The density-floor rationale is wrong | **Applied.** Rewritten in §10.1 and §10.2.3 with the Brazil trace; §10.8.3 notes DENS_FLOOR and HIDE_EPS are near-substitute breach knobs; `tail.hiddenEnd` shows that world hidden at day 730 is about 0. | §10.1, §10.2.3, §10.7, §10.8.3 |
| 9 | [should] Where the new flags live | **Applied.** Every per-country flag is a top-level typed array (`_hideEp`, `_relR`, `_fearSent`, `_learnSent`), the milestone a number (`_hidingSent`), `behaviour` deep-copied, the day's attack count a local; test 10 extended with a mid-run clone (hiding and fear active) and a write-isolation check, and P2-6 keeps its clone check. | §10.3.1, §10.6, §10.10 |
| 10 | [should] Restricted pairs whose reasons say closed | **Applied: moved to closed.** FIN–RUS, RUS–UKR and BLR–UKR join the closed list at 0.05 (20 pairs, inside test 6d's 12–20). The final review applied the same rule to KHM–THA, missed here (21 pairs; test 6d's range is now 12–21), and re-classed five pairs as restricted (§10.4.2). Package 1 defines closed as "no regular crossing (militarised, closed by treaty or politics …)", which fits all three, and Ukraine already has no flights. Re-checked: bands and tail unchanged to the shown precision (Revenant fell 90% → 93%, noise). `landShareE > 1` is stated. | §10.4.2, §10.4.4 |
| 11 | [could] The US ratio is true by construction | **Applied.** `borders.usLand` labelled data plumbing; a dynamic diagnostic `borders.usLandFlow` added, which needs a cheap engine counter, `sim.landFlowE` (F5: 78.4% against 79.8%); the open and restricted multipliers are stated to be judgment calls. The counter also gives P2-4 and P2-7b exact checks of the flow loop. | §10.4.4, §10.4.5, §10.7 |
| 12 | [could] Small consistency fixes | **Applied:** cordon figures labelled by run set (re-measured on F5); Shambler containment over 200 runs recorded (28%) and taken off the thin-margin list; the timeline band is an overlay inside the humans area; travel multiplying with closures is explained (supply × demand; closed airports keep 1–30%), with no cap. **Deferred:** moving trust from fear to curfew compliance (a later package). | §10.3.5, §10.3.7, §10.8.1, §10.9 |

Other changes made while finalising:
- **Builders.** Ownership is now E (engine and ZDATA), B (border data), H (harness) in parallel, with U after; the interfaces are in §10.12. B's tests move to a new `test/borders.test.mjs`, so no two builders share a file.
- **Event name.** The designer's `holdout` event is renamed `hideout`, because `outcome.summary.holdout` and the end card's "Toughest holdout" already mean something else.
- **`runOn` and `endedAt`** are specified to the line, including the `survived` case on day `maxDays`, because the harness's as-played views depend on them.
- **Final settings F5** re-measured end to end: the §7 bands, tests 6–9, the tail, waves as played, hiding scope, cordons, ablations, COVID and H1N1 ρ, KOR → PRK, India → China, the demo seed, invariants and perf. Every band, every package-1 target and every tail target passes.

---

## 11. Package 3: trust and coverage

Status: built and calibrated (October 2026). The engine, data, harness and held-out references implement this section. The calibration pass changed no constant or preset: on the shipped data every band and all 29 harness rows with a target pass with the F4 design values (§11.9.5). The held-out rows were measured once on the built engine, after the data freeze and after calibration was frozen (§11.2.7). Before that: design, approved scope, finalised after review. This section is the contract for package 3. Where it conflicts with §2–§10, this section wins; the builders fold it into §2–§7 after the package, as packages 1 and 2 did. The "before" of every comparison is the engine as published after package 2, frozen in `tools/baseline-v4/` (`sim.js`, `zdata.json`; never edited), with its numbers in `tools/realism-v4.json` (never edited). Its held-out and full-set rows, which that file lacks, go in a new `tools/realism-v4-full.json` (§11.8).

The package has six parts:
1. **Held-out validation** (§11.2): arrival-order checks on two outbreaks the model was never tuned on, SARS 2003 and mpox 2022. They are reported and never targeted.
2. **Announcement delays and cover-ups** (§11.3): detecting an outbreak is not announcing it. Announcements come after a delay that is longer where government is weaker. A daily leak can force them out early, and imported cases can be caught at the airport. A country that knows but has not announced is shown as **Denying**.
3. **Sea routes** (§11.4): a third kind of edge, 41 curated ferry corridors and boat routes. Only bitten people use them. Each route carries the crossings its sources document, in the directions they document (a flat stand-in where no count is published), and anyone may flee a collapsed state by boat.
4. **Small countries** (§11.5): the 27 states and Chinese special administrative regions that the 110m map is too coarse to draw become real countries, drawn as dots: Singapore, Hong Kong, Macao, Bahrain, Malta and 22 more. The world-falls rule keeps v4's set, the 175 countries drawn as shapes, so the dots do not count towards it.
5. **How it works** (§11.10.2): an in-app explainer page. Its numbers are read from the engine at runtime and from the harness at build time, and the page says so when the harness scores are older than the engine.
6. **Second waves stay report-only** (§11.12): this was decided by the user.

**Prototype.** Every constant below was checked on a prototype: `src/sim.js` patched behind switches, plus a wrapper around `tools/zdata.mjs` that appended the small countries and the sea list, run against the real `data/`. With every switch off and the v4 ZDATA, the patched engine reproduced `src/sim.js` exactly: every history row and every event text over 24 runs (4 presets × Brazil, India and Nigeria × seeds 1–2, to day 730). The design values are called **F3** below. Unless a row says otherwise, numbers are F3 on the §7 set (seeds 1–6 × patient zeros Brazil, India, Nigeria, Germany and Japan), and arrival-order numbers use 40 seeds. As required, the prototype was deleted from the repository after measurement. A copy stays outside the repository, in the session scratchpad `p3-design/`: `patch.mjs` builds the patched engine, `p3/` holds the small-country data, climate and sea list, and `ref/` holds the prototype references with the OWID snapshot, sha256 `24bd6191…a905`.

**Finalisation (F4).** A design review followed (§11.14). Its changes were measured on a second prototype, `.design2/` (deleted after use; a copy without any held-out reference is in the session scratchpad `p3-final/`). The final design values are called **F4**. F4 is F3 plus:
- DENYING-flag hygiene, the fall-forced announcement, and zombie flights into a restarted denial (§11.3.4);
- six formula numbers moved into `CONSTANTS` (§11.7);
- the revised sea list: 41 routes, one-way boat routes, sourced volumes and port coordinates (§11.4).

F4 was measured on everything except the held-out rows, which were deliberately not computed (§11.2.7). Where F4 differs from F3, both are given.

### 11.0 Builders, ownership and interfaces

Three builders work in parallel. Each edits only the files it owns.

| Builder | Owns (edits only these) | Implements |
|---|---|---|
| **E: Engine** | `src/sim.js`, `tools/zdata.mjs`, `test/sim.test.mjs`, `test/zdata.test.mjs`, `tools/calibrate.mjs`, `tools/pick-demo.mjs`; at the end `tools/realism-v5.json` and `tools/heldout-ladder.json` | §11.3, the engine parts of §11.4 and §11.5, §11.6, §11.7, the E tests of §11.11, the calibration of §11.9 |
| **D: Data and validation** | `data/countries.json`, `data/airports.json`, `data/climate.json`, `tools/climate/build.mjs`, `tools/climate/validate.mjs`, `data/borders.json`, `tools/borders.mjs`, `data/sea.json` (new), `data/reference/*` (two new files, two extended), `tools/heldout-refs.mjs` (new), `tools/heldout-guard.mjs` (new), `tools/check-data.mjs`, `tools/realism.mjs`, `test/borders.test.mjs`, `test/realism.test.mjs`, `test/data.test.mjs` (new), `tools/realism-v4-full.json` (new), `README.md` | §11.2, the data parts of §11.4 and §11.5, §11.8, the D tests of §11.11, the README (§11.13) |
| **U: UI** | `src/app.js`, `src/styles.css`, `src/index.html`, `build.mjs`, `tools/smoke.mjs`, `test/build.test.mjs` | §11.10, the U tests of §11.11 |

Nobody edits `tools/baseline-v2/`, `tools/baseline-v3/`, `tools/baseline-v4/`, `tools/realism-baseline.json`, `tools/realism-after.json`, `tools/realism-v3.json`, `tools/realism-v3-full.json` or `tools/realism-v4.json`. `tools/proto-reference.mjs`, package 1's calibration prototype, also stays as it is: its hard-coded 175 describes the world it reproduces.

**Files that hard-code 177 or 175** move to `world.n`, `inhabitedCount` and `ruleCount` (204, 202 and 175 with the shipped data), each with its owner:
- E: `test/sim.test.mjs` (the iso3 count, `world.n`, `inhabitedCount`, `airFrom[n]`, `top5Air.length`, `sim.n`, `dayView` lengths; `nameOf(world, world.n)` for the out-of-range index, since index 177 is now Andorra) and `test/zdata.test.mjs` tests 1–2 (177 geometries stay; 204 rows, 202 inhabited).
- D: `tools/check-data.mjs` (204 rows; a row with `point: true` is accepted although its key is not in `data/country-ids.txt`, which lists the 177 geometry keys) and `tools/climate/validate.mjs` ("all 204 keys present").
- U: `test/build.test.mjs` (204 ZDATA rows), `tools/smoke.mjs` (U-3) and the standfirst in `src/index.html` (§11.5.8).

**Working in parallel.**
- **E** builds against fixtures that its tests make in memory: today's ZDATA with three point rows (Singapore, Monaco, Hong Kong, with the §11.5 values) and four sea routes (CUB–USA, a boat from CUB at 3 a day; IND–LKA, a ferry at 20 a day each way; ITA–MLT, a ferry at 480; IDN–SGP, a ferry with `vol` null, the flat stand-in). The real-data tests (P3-9b) are written at once and pass once D's data lands.
- **D** works on files that do not depend on E:
  - the small-country rows, airports, climate and sea list are plain data;
  - `tools/borders.mjs` takes point-country land pairs from `data/countries.json` (`landBorders`), not from `buildZData`;
  - the references and the harness run on `tools/baseline-v4/` first.
- **U** writes the explainer, the dots and the new chips against §11.7 and §11.15, with every new read guarded (`world.point || zeros`, `x.announce && …`), so the page keeps working on the v4 engine. U's checks that need the new engine (dots, Denying chip, sea arcs, counts) pass once E and D land.

**Integration, in this order.**
1. D runs `node tools/realism.mjs --baseline-v4 --heldout --seeds 40 --json tools/realism-v4-full.json`. This measures the held-out rows on the v4 baseline; its prototype values are in §11.2.7. D adds the step's entry to the exposure log (§11.2.7).
2. D's data and E's `tools/zdata.mjs` give ZDATA version 4. `npm test` passes, including P3-9b and D's tests.
3. **Freeze.** D declares the data final. From here on, any change to a file in `data/` (other than `data/raw/`) means repeating steps 5 and 7 and logging the new held-out measurement.
4. E runs the calibration (§11.9) with D's harness on its default metric list, which has no held-out rows (§11.2.1).
5. E writes `tools/realism-v5.json` (`--heldout --seeds 40 --json`) and `tools/heldout-ladder.json` (`--ladder --json`, §11.8; it records the sha256 of the data files, the ZDATA and `src/sim.js`). This is the first held-out measurement on the new engine.
6. U integrates against the calibrated engine and builds the page: `npm run build`, `npm run smoke`. The build checks that `tools/realism-v5.json` was measured on this engine and ZDATA (§11.10.2).
7. D writes the README results table from `node tools/realism.mjs --compare tools/realism-v4-full.json tools/realism-v5.json --heldout` and the ladder, and adds the exposure entries for steps 5 and 7.

### 11.1 Decisions at a glance

| Topic | Decision | Prototype evidence (F3, and F4 where it differs) |
|---|---|---|
| Held-out outbreaks | SARS 2003 (WHO's table of probable cases, date of onset of the first probable case) and mpox 2022 (WHO's confirmed cases, CC BY-NC-SA 3.0 IGO, as republished by Our World in Data). They use the same instrument as COVID-19 and H1N1: the same custom strain, no response, Lax travel, 20 bitten, 40 seeds, never reached = day 451. Each row gives n, Spearman's ρ with a 90% country-bootstrap interval, and two naive baselines (distance from the origin, airport size). | v4: SARS ρ 0.18 [−0.23, 0.56] (n=25), mpox 0.59 [0.45, 0.71] (n=85). F3: SARS 0.18 [−0.25, 0.56], mpox 0.60 [0.46, 0.71]. Paired Δ F3 − v4 (countries only): SARS −0.01 [−0.10, 0.09], mpox +0.01 [−0.02, 0.04]. SARS is uninformative: its baselines are near zero too. F4: not computed (§11.2.7). **Built engine** (measured once, after calibration was frozen): SARS 0.178 [−0.24, 0.59] (n=25), mpox 0.600 [0.46, 0.71] (n=85); two-stage paired Δ − v4: SARS −0.006 [−0.11, +0.15], mpox +0.011 [−0.04, +0.05], no measurable change (§11.2.7). |
| Held-out rule | Held-out rows are never targets. No constant, data value, mechanism or variant may be chosen, tuned, kept or dropped because of them. The harness computes them only when asked (`--heldout`, `--only heldout`, `--ladder`), labels them HELD-OUT and gives them no PASS or FAIL. A runtime guard stops tuning tools from reading the reference files, and an exposure log records every computation (§11.2.1, §11.2.7). | The design prototype printed them in 12 of its 35 logged results; nothing was chosen by them (§11.2.7). |
| Origins | SARS: China (Guangdong), November 2002. Sensitivity: Hong Kong, February 2003 (the Metropole Hotel cluster). mpox: the United Kingdom, April 2022 (the first country to confirm a case of the multi-country outbreak). Sensitivity: Nigeria, March 2022 (the source of the outbreak's lineage). | Hong Kong variant 0.15 [−0.23, 0.51]. Nigeria variant 0.55 [0.41, 0.68] (v4: 0.51). |
| COVID and H1N1 sets | The existing rows keep their definition, now stated as the **map set**: the countries of the 110m map, with Singapore folded into Malaysia and Hong Kong and Macao into China, on both sides. A test checks that the new engine scores exactly v4's countries. New **full-set** rows score every reference country the engine has. Both keep the ≥ 0.70 target. | Map set: COVID 0.739 → 0.747 (F4 0.744), H1N1 0.712 → 0.735 (F4 0.732). Full set (n=197 and 151): 0.737 and 0.752 (F4 0.734 and 0.751). Paired Δ F4 − v4 with seed noise included: COVID +0.005 [−0.013, +0.027], H1N1 +0.020 [−0.013, +0.051], so no measurable change. The airport-size baseline still beats the model on COVID (0.772). **Built engine:** map sets COVID 0.750, H1N1 0.732; full sets 0.741 (n=197) and 0.753 (n=152); Δ − v4 +0.011 [−0.009, +0.029] and +0.020 [−0.015, +0.050], no measurable change. |
| Detection vs announcement | A new state, `announceDay`, and a flag, `FLAG.DENYING` (16), rather than a new status code. The flag is set exactly while a country is DETECTED, unannounced and has a planned announcement. On detection the delay is Poisson(`ANN_MEAN`·(1 − govIndex)), with `ANN_MEAN` 20. Every day of denial a leak forces the announcement with probability 1 − e^−`LEAK_BASE`(1 + log10(1 + Z)), with `LEAK_BASE` 0.02. Martial law, collapse, a fall and zombies walking off a plane also force it. The government responds at home from detection. The world, neighbours, air partners, its own travel closures and cordons respond only to the announcement (§11.3.5). | Mean days from detection to announcement by govIndex tercile (low · mid · high): Shambler 7.0 · 3.3 · 1.4, Lurker 8.5 · 5.2 · 2.8. 28–31% of delays of 3 days or more end in a leak. Median global-alert day: Shambler 14.5 → 19, Sprinter 7 → 11.5, Lurker 27.5 → 32. F4: DENYING never disagrees with its definition (F3 had 177 country-days that did, in 36 runs). Every band holds (§11.9). |
| Imported cases | Bitten passengers who land can be caught: per traveller, `IMPORT_P` (0.3) × healthIndex × (1 − stealth) × surveillance, × `IMPORT_PRE` (0.3) before the global alert. All of a country's arrivals that day are combined into one draw. An imported case is announced at once. Airport screening stays what it was: it turns bitten travellers back undiagnosed and alerts nobody (§11.3.5). | About 16 imported-case detections per Shambler run and 15 per Lurker run. Shambler's median detection lag 13 → 10 days. |
| Cover-up news | A `coverup` dispatch only when the planned delay is at least `COVERUP_DAYS` (21). Leaks change the text of the announcement ("Video of attacks in X spreads online; the government admits its outbreak"). | Median 3–6 `coverup` dispatches per run. A delay of 3 days or more happens about 60 times per run, so every delay shows as Denying, but only the long ones become news. |
| Sea routes | A third edge type, `data/sea.json`, with 41 routes: 25 ferry corridors and 16 boat routes (§11.4.2), each with port coordinates. A route carries its documented daily crossings in each documented direction, from its source; with no published count, a ferry carries `SEA_FERRY_VOL` (2,000) and a boat route `SEA_BOAT_VOL` (200). Twelve boat routes are documented in one direction only: the other direction carries nobody unless its government is down. From a state whose government is down, every route carries max(volume, `SEA_BOAT_VOL`) × `SEA_EXODUS` (10). Volumes are turned into the engine's units with the same `proxyK` as the US land volumes. Bitten people only. A sealed destination border, fear at the destination and cordons at the source act as on land. Sea routes never trigger border closures. No route touches New Zealand or Iceland. | F4: 0.8% of first arrivals come by sea (Shambler; 0.6% Revenant). 67–89% of the bitten people who travel by sea leave a collapsed state. With flights off (Revenant, 16 seeds): India → Sri Lanka 15/16, Libya → Italy 16/16, Tanzania → Madagascar 16/16, all by sea; USA → Cuba 0/16 (that route runs from Cuba); v4 0/16 everywhere. |
| Small countries | 27 point countries: every UN member state or Chinese SAR that the 110m map lacks, with at least 30,000 people (§11.5.1). They are real countries (indices 177–203, in key order) with their own data, climate, airports, land borders and links, drawn as dots. **The world-falls rule keeps v4's set: the 175 countries drawn as shapes** (88 to fall). That is a map-coverage rule, not a size rule: the set includes the Falklands (about 3,700 people) and leaves out Hong Kong (7.5 million). The small countries count everywhere else. Adding them changes no coupling between existing countries (§11.5.5). | Air edges 20,070 → 23,861 (23,873 on the F4 prototype). COVID full-set ranks: Singapore 23 (real 9), Hong Kong 4 (10), Macao 24 (6). New Zealand by day 180: 0/10 (1/60, v4 1/60). Iceland contained 17/20 (49/60). Tail: 124 countries fallen by day 730, 112 of them mapped (F4 111.5; keep ≥ 95). |
| Scenario codes | `PARAM_META` is unchanged, so codes stay Z2 (Z1 still decodes). A small country can be patient zero (`Z2-SGP-…`). `ZSim.VERSION` is "3". | — |
| Explainer | A "How it works" page reached from the masthead and from help. Every engine number is read at runtime (`ZSim.CONSTANTS`, `PARAM_META`, `PRESETS`, `DEFAULT_PARAMS`, the world and ZDATA); the few formula ranges that are not constants are checked against the source of `src/sim.js`. The realism scores are inlined at build time from `tools/realism-v5.json` (`window.ZREALISM`), with the hashes of the engine and ZDATA they were measured on; the page says so when they are stale. | — |
| Second waves | Report-only, as decided. The `waves` rows keep no target, and the README and SPEC say so (§11.12). | — |
| Cost | Runs with full history: 89, 26, 115 and 70 → 101, 27, 135 and 78 ms (Shambler, Sprinter, Lurker, Revenant). ZDATA +24 KB. | Within the 250 ms budget. F4 on a slower machine: v4 108, 30, 134, 81 → F4 117, 42, 162, 90 ms. |

### 11.2 Held-out validation (D)

#### 11.2.1 The held-out rule

1. **What is held out.** SARS 2003 and mpox 2022 arrival order, every variant and every set of both (the `heldout.*` rows). The model was not selected on them: the dense air network was picked on COVID-19 and H1N1 (§2.12), packages 1 and 2 never computed them, and package 3's design computed them on its prototype while mechanisms were still changing but chose nothing by them. The exposure log (§11.2.7) lists every computation.
2. **Never targeted.** No constant, data value, curated list entry, mechanism or variant may be chosen, tuned, kept or dropped because of its effect on a held-out row. The origins, start months, strain, seeds, sets and filters in this section were fixed before the first measurement and stay fixed.
3. **Off by default, and unreadable by tuning tools.**
   - The harness computes held-out rows only when asked: `--heldout`, `--only heldout` or `--ladder` (§11.8). Its default metric list has none, so a calibration run never prints them.
   - `tools/calibrate.mjs`, `tools/pick-demo.mjs`, any sweep script, and `tools/realism.mjs` without those flags never open `data/reference/sars-2003*` or `data/reference/mpox-2022*`, nor any file that stores held-out scores. A runtime guard enforces it: `tools/heldout-guard.mjs`, a `node --import` preload that throws on any read of those references and of the harness outputs that hold `heldout.*` rows (`tools/realism-v4-full.json`, `tools/heldout-ladder.json`, `tools/realism-v5.json` and any later `tools/realism-v<N>.json`), and on any `.json` or `.html` file whose bytes carry `"heldOut": true` (the references, those outputs, the built page, or a copy anywhere). It matches the path after resolving it against the working directory and through symbolic links, so `data/reference/../reference/…` and links are caught (final review, issue 1; tests D-6b and D-6f). `build.mjs` is not a tuning tool and reads the page's score slice without the guard.
   - Tests that touch the held-out rows assert structure and agreement only, and never print a held-out value.
4. **Labelled.** The harness prints "HELD-OUT (report only)" in the target column, gives these rows no PASS, WARN or FAIL, and leaves them out of the "N/N rows with a target pass" count. Their JSON rows carry `heldOut: true` and no `target`. `--compare` shows them only with `--heldout`, with Δρ and its two-stage paired interval (§11.2.5), labelled the same way.
5. **Reported at every stage.** The rows are measured on the v4 baseline first (§11.0, step 1) and on the final engine at four stages (`--ladder`, §11.8). The README and §11.2.7 give every stage, good or bad.
6. **A bad score is a finding, not a defect.** It is reported, never fixed in the package that measured it. A later package that proposes a change motivated by a held-out result must justify it with other evidence and must record, in its section and in the exposure log, that the held-out rows have now been seen.
7. **Data are frozen before the first held-out measurement on the new engine** (§11.0, step 3). `tools/heldout-ladder.json` records the sha256 of every data file, the ZDATA and `src/sim.js` it was measured on, and test D-6 fails when a data file has changed since.

#### 11.2.2 SARS 2003 reference (`data/reference/sars-2003-first-onset.json`)

- **Source:** World Health Organization, "Summary of probable SARS cases with onset of illness from 1 November 2002 to 31 July 2003" (data as of 31 December 2003; page revised 24 July 2015). Current URL: https://www.who.int/publications/m/item/summary-of-probable-sars-cases-with-onset-of-illness-from-1-november-2002-to-31-july-2003; legacy URL: https://www.who.int/csr/sars/country/table2004_04_21/en/. The reference records both.
- **Measure:** the column "Date onset first probable case". It is a date of onset, not of report.
- **Licence:** WHO terms of use. The dates are facts, cited. The file is test-only and never inlined into the page.
- **Extraction:** the 29 rows are transcribed as a literal in `tools/heldout-refs.mjs`, each with the table's name for the row. Names map to iso3: China → CHN, "China, Hong Kong SAR" → HKG, "China, Macao SAR" → MAC, "China, Taiwan" → TWN, Republic of Ireland → IRL, Republic of Korea → KOR, Russian Federation → RUS, Viet Nam → VNM. The table's TOTAL row (8,096) is checked against the sum of the rows' totals.
- **Dates** (day-month-year as in the table):

| iso3 | first onset | iso3 | first onset | iso3 | first onset |
|---|---|---|---|---|---|
| CHN | 16-Nov-02 (origin) | IND | 25-Apr-03 | ROU | 19-Mar-03 |
| HKG | 15-Feb-03 | IDN | 06-Apr-03 | RUS | 05-May-03 |
| MAC | 05-May-03 | ITA | 12-Mar-03 | SGP | 25-Feb-03 |
| TWN | 25-Feb-03 | KWT | 09-Apr-03 | ZAF | 03-Apr-03 |
| AUS | 26-Feb-03 | MYS | 14-Mar-03 | ESP | 26-Mar-03 |
| CAN | 23-Feb-03 | MNG | 31-Mar-03 | SWE | 28-Mar-03 |
| FRA | 21-Mar-03 | NZL | 20-Apr-03 | CHE | 09-Mar-03 |
| DEU | 09-Mar-03 | PHL | 25-Feb-03 | THA | 11-Mar-03 |
| IRL | 27-Feb-03 | KOR | 25-Apr-03 | GBR | 01-Mar-03 |
| USA | 24-Feb-03 | VNM | 23-Feb-03 | | |

- **Schema:** `{name, source, url, urlLegacy, asOf: "2003-12-31", revised: "2015-07-24", measure, licence, use, heldOut: true, exposures: [{stage, date, configs, files, note}], origin: "CHN", month: 11, t0: "2002-11-01", originNote, variants: [{id: "hk", origin: "HKG", month: 2, t0: "2003-02-01", exclude: ["CHN","HKG"], note}], fold: {SGP: "MYS", HKG: "CHN", MAC: "CHN"}, dates: {iso3: "YYYY-MM-DD"}, names: {iso3: tableName}, totals: {iso3: cases}, notes}`.

#### 11.2.3 mpox 2022 reference (`data/reference/mpox-2022-first-cases.json`)

- **Source:** World Health Organization, "Mpox confirmed cases and deaths" (the validated daily series, https://xmart-api-public.who.int/MPX/V_MPX_VALIDATED_DAILY), as republished by Our World in Data: https://catalog.ourworldindata.org/explorers/who/latest/monkeypox/monkeypox.csv (repository https://github.com/owid/monkeypox). The OWID repository and CSV URLs are kept as provenance.
- **Licence:** WHO Global Mpox Trends, **CC BY-NC-SA 3.0 IGO**; republished by Our World in Data. OWID's own terms say that data it republishes from third parties keep the original provider's licence, so OWID's CC BY 4.0 does not apply to these rows. (The package's task text said CC BY 4.0; that was wrong.) Credit: "WHO, via Our World in Data". The derived first-date file carries the same non-commercial, share-alike terms. It is test-only and never inlined into the page.
- **Snapshot:** the CSV is saved unedited as `data/raw/owid-mpox.csv` (gitignored, like the other downloads). The reference records `url`, `accessed` and the CSV's `sha256`. The designer's copy was served on 8 October 2026: last modified 20 February 2025, 7,975,197 bytes, sha256 `24bd61917dbb15bb71d55fee8dbdfeb225181c8a3fff1dcd08a4ed65bc04a905`. If the file has changed since, D uses the new one and records the change in `notes`.
- **Extraction** (`node tools/heldout-refs.mjs`; `--check` rebuilds both files byte for byte). It is pre-registered and stays as it is:
  1. Skip aggregate rows (`iso_code` starting with `OWID_`, or empty).
  2. For each `iso_code`, the date is the first `date` with `total_cases > 0`.
  3. Keep dates from 2022-05-01 to 2022-12-31: the multi-country clade IIb outbreak's first year. Later first cases (Pakistan in April 2023 through South Sudan in February 2025, mostly the 2024 clade I spread) are a different outbreak. They are listed in `excluded.afterWindow`.
  4. Drop the 12 countries WHO listed in 2022 as having reported mpox before the outbreak: Benin, Cameroon, the Central African Republic, the Democratic Republic of the Congo, Gabon, Ghana (identified in animals only), Côte d'Ivoire, Liberia, Nigeria, the Republic of the Congo, Sierra Leone and South Sudan. They go in `excluded.endemic`.
  5. Drop CHN. WHO reports China with Taiwan, Hong Kong and Macao included, and the row cannot be split (its 24 June 2022 date is Taiwan's first case). It goes in `excluded.aggregated`. TWN, HKG and MAC have no rows of their own.
  6. Keep the rest, 100 rows. Eight are territories the model does not have (ABW, BMU, CUW, GIB, GLP, GUM, MAF, MTQ); the harness skips them.
- **What the dates mean.** A date is the first day WHO's validated series shows a confirmed case for the country. WHO's series mixes report and onset dating by country: the Americas are often dated earlier than announced, and a few countries later. The series starts on 2022-05-01, so any earlier case sits on that date. Spot checks against public reports:
  - `censoredAtStart: ["CAN"]`: Canada is dated 2022-05-01, the series floor; it announced its first cases on 19 May. (Five endemic countries share the floor date and are excluded anyway: Cameroon, the Central African Republic, the Republic of the Congo, Ghana and Nigeria.)
  - `knownDiscrepancies`:
    - BRA: dated 2022-05-10; first confirmed 8–9 June (the index case's symptom onset was 28 May);
    - MEX: dated 05-17; confirmed 28 May;
    - USA: dated 05-10; first case announced 18 May;
    - ZAF: dated 07-03; NICD confirmation 22–23 June.
  - The UK (05-07), Singapore (06-21), South Korea (06-22), India (07-14), Japan (07-25) and Viet Nam (10-03) match their announcements.
  - This affects how the held-out score is read, not the score.
  - A report-only variant on confirmation dates is not added: it would need a second hand-built date list after the scores had been seen (§11.14).
- **Schema:** `{name, source, url, repo, licence, credit, accessed, sha256, use, heldOut: true, exposures: [{stage, date, configs, files, note}], window: ["2022-05-01","2022-12-31"], origin: "GBR", month: 4, t0: "2022-04-01", originNote, variants: [{id: "nga", origin: "NGA", month: 3, t0: "2022-03-01", note}], fold, excluded: {endemic: [...], aggregated: ["CHN"], afterWindow: {iso3: date}}, censoredAtStart: ["CAN"], knownDiscrepancies: {iso3: note}, dates, notes}`.

#### 11.2.4 Origins and start months

These were chosen before any measurement and are kept whatever they score.

| Outbreak | Primary origin · month | Why | Sensitivity variant | Why |
|---|---|---|---|---|
| SARS 2003 | China · November (t0 2002-11-01) | The first known case had onset in Foshan, Guangdong, on 16 November 2002 (WHO table). | Hong Kong · February (t0 2003-02-01), scored on the full set without CHN and HKG. Needs Hong Kong, so it is n/a on v4. | Most of the international spread came from the Metropole Hotel cluster: a doctor from Guangdong stayed there on 21 February 2003, and guests carried the virus to Viet Nam, Singapore, Canada and Ireland. Seeding Hong Kong tests that route. |
| mpox 2022 | United Kingdom · April (t0 2022-04-01) | The first country to confirm a case of the multi-country outbreak (7 May 2022; WHO Disease Outbreak News, 16 May 2022) and among the earliest in WHO's dated series. It is seeded in April because cases had onsets before the first confirmation. | Nigeria · March (t0 2022-03-01) | The outbreak's lineage (clade IIb, B.1) descends from the one circulating in Nigeria since 2017. Seeding Nigeria tests the ancestral route. Nigeria is endemic, so it is never in the scored set. |

The strain, response settings, seed count and seeding are the COVID/H1N1 instrument, unchanged (`EPI_STRAIN`, `responses: false`, `travelPolicy: 0`, 20 bitten, 450 days, seeds 1–40). There is no per-outbreak strain: choosing one would be tuning.

#### 11.2.5 Metric definitions (all arrival-order rows, old and new)

- **Simulated day.** For country c in seed s, `firstDay`; a country never reached by day 450 counts as day 451 (as COVID and H1N1 already do). The ensemble value is the mean over seeds 1–40.
- **Map set**, the original definition made explicit. Map each reference iso3 through `fold` = {SGP→MYS, HKG→CHN, MAC→CHN}. A target is kept when it is an inhabited country of the engine that is **not** a point country. A target's real date is the earliest date folded into it. Its simulated day, per seed, is the minimum over the target and every folded country the engine has. The origin, and any country excluded by the row, is removed.
  - On v4 this is exactly today's computation. On the new engine it scores the same countries: Singapore's arrival counts for Malaysia, as in the reference, and the other small countries are not scored.
  - The set is computed without running anything, by `arrivalSet(world, ref, {set, exclude})` (§11.8), which `scoreArrival` uses. Test D-8 checks, on the new engine, that every map-set row has exactly the v4 baseline's keys: COVID 170, H1N1 128, SARS 25 and mpox 85 countries.
- **Full set.** Every reference iso3 that is an inhabited country of the engine, unfolded. A reference country the engine lacks folds into its parent when `fold` names one, and is otherwise skipped. On v4 the full set equals the map set.
- **ρ.** Spearman's ρ between the ensemble-mean simulated day and the real date over the set (ties share their mean rank, as today).
- **90% interval.** A country bootstrap:
  - B = 2000 resamples of the set's countries, with replacement;
  - drawn with mulberry32(1), so the interval is reproducible;
  - ρ on each resample (resamples with a constant column dropped);
  - the 5th and 95th percentiles (R type 7, `quantile` in the harness).
  - This measures how much the score depends on which countries happen to be in the reference. The spread over seeds is smaller (about ±0.01 for 40 seeds).
- **Naive baselines**, each with the same bootstrap:
  - **distance**: the great-circle distance from the origin's capital to the country's capital (ZDATA `capital`), nearer first;
  - **airport size**: −Σ `airPaxM` over the target and its folded members, bigger first.
- **Paired Δ** (`--compare`, COVID/H1N1 rows, and held-out rows with `--heldout`). When both JSON files score the same countries, Δρ = ρ_after − ρ_before. Its 90% interval is a **two-stage** bootstrap, because the before and after runs use different random streams (the air stream id `hash32(seed, n + i)` moves when n goes from 177 to 204), so seed noise is not paired:
  - B = 2000, mulberry32(1);
  - in each resample, draw 40 seeds with replacement for the before set and, independently, 40 for the after set, and average each country's simulated day over the drawn seeds;
  - then draw the countries with replacement, the same indices for both, and take ρ_after − ρ_before;
  - the 5th and 95th percentiles.
  - The JSON rows store `keys` (iso3), `sim` (ensemble-mean days), `real` (days since t0) and `simSeeds` (the simulated day of each country in each seed, `[seed][country]`, integers, 451 when never reached), so `--compare` can recompute it.
  - A change is called a change only when this interval excludes zero; otherwise the README and the guide say "no measurable change".
  - F4 against v4, for scale: COVID +0.005, two-stage [−0.013, +0.027] (countries only [−0.006, +0.016]); H1N1 +0.020, two-stage [−0.013, +0.051] (countries only [−0.000, +0.042]). Over five blocks of 8 seeds, H1N1's Δ was +0.015, −0.008, −0.004, +0.028 and +0.027.
- **Rows.**
  - `heldout.sarsMap`, `heldout.sarsFull`, `heldout.sarsHK` (full set);
  - `heldout.mpoxMap`, `heldout.mpoxFull`, `heldout.mpoxNGA` (full set);
  - each displayed as `ρ 0.598 [0.455–0.713] n=85 · distance 0.404 · airport size 0.455`;
  - for COVID and H1N1, `covid.rho` and `h1n1.rho` (the map set, which keep their ids and targets) and `covid.full` and `h1n1.full`, each with the interval in its display and `ci90` in its JSON, and the report-only baselines `covid.baseDist`, `covid.basePax`, `h1n1.baseDist`, `h1n1.basePax`.

#### 11.2.6 COVID-19 and H1N1 full sets (extensions of the existing reference files)

The existing `dates` objects stay byte-identical. D adds:
- `fold`: `{"SGP":"MYS","HKG":"CHN","MAC":"CHN"}`, the rule the existing `dates` already follow.
- `datesFull`: every country with a date, unfolded. It covers the 27 small countries where a date exists, Malaysia's own date, and China's own date where the original folded a special administrative region into it.
- `dateSourceFull`: the source of each `datesFull` entry that is not in `dates`.

Sources:
- **COVID-19:** JHU CSSE `time_series_covid19_confirmed_global.csv`, the same rule as the existing file. It is saved unedited as `data/raw/jhu_confirmed_global.csv`. Hong Kong and Macau are provinces of China in it.
- **H1N1:** the existing Wikipedia table (CC BY-SA 4.0, test-only), plus WHO's Influenza A(H1N1) updates for Hong Kong, Macao and China's own date. A country whose date cannot be sourced is left out and listed in `notesFull`.

The designer's prototype values follow; D re-extracts them and they should match. A difference goes in `notesFull` with its reason.

| iso3 | COVID-19 (JHU) | H1N1 (Wikipedia, WHO) | iso3 | COVID-19 | H1N1 |
|---|---|---|---|---|---|
| MYS (own) | 2020-01-25 | 2009-05-17 (own, same as now) | LCA | 2020-03-14 | 2009-07-01 |
| SGP | 2020-01-23 | 2009-05-27 | GRD | 2020-03-22 | 2009-06-29 |
| HKG | 2020-01-23 | 2009-05-01 | VCT | 2020-03-14 | 2009-07-10 |
| MAC | 2020-01-22 | (WHO update; else left out) | ATG | 2020-03-13 | 2009-06-24 |
| CHN (own) | origin | 2009-05-11 (mainland, WHO) | DMA | 2020-03-22 | 2009-06-08 |
| BHR | 2020-02-24 | 2009-05-27 | KNA | 2020-03-25 | 2009-07-16 |
| MLT | 2020-03-07 | 2009-06-03 | WSM | 2020-11-18 | 2009-06-17 |
| MUS | 2020-03-18 | 2009-07-01 | TON | 2021-10-29 | 2009-07-15 |
| MDV | 2020-03-08 | 2009-06-27 | KIR | 2021-05-18 | 2009-08-09 |
| CPV | 2020-03-20 | 2009-06-24 | FSM | 2021-01-21 | 2009-07-22 |
| COM | 2020-04-30 | — | MHL | 2020-10-28 | 2009-08-09 |
| SYC | 2020-03-15 | 2009-07-08 | AND | 2020-03-02 | 2009-06-29 |
| STP | 2020-04-06 | — | MCO | 2020-02-29 | 2009-06-29 |
| BRB | 2020-03-17 | 2009-06-05 | LIE | 2020-03-04 | 2009-08-09 |
| | | | SMR | 2020-02-29 | — |

**Targets.** `covid.rho` and `h1n1.rho` (map set) keep ≥ 0.70. `covid.full` and `h1n1.full` get ≥ 0.70 too: the package must keep passing on the countries it adds. The full sets are in-sample in the same sense as the map sets. The small countries were chosen by a population rule (§11.5.1), not by their scores. If a full-set row fails, nothing is tuned for it: the package ships with the failure documented in the README and the guide, and the decision goes to the user (§11.9.2).

#### 11.2.7 Measured (prototype, then the built engine)

The **ladder** is the held-out and COVID/H1N1 rows at each stage. The arrival-order instrument has `responses: false`, so announcements and imported-case checks cannot move these rows: stages 3 and 4 are identical, and the harness prints both as a check.

| Row (n) | v4 | + small countries | + sea routes | + announcements (F3) | Distance · airport size (F3) | F4 (final design) |
|---|---|---|---|---|---|---|
| `covid.rho`, map (170) | 0.739 [0.656–0.807] | 0.744 | 0.747 | 0.747 [0.665–0.814] | 0.361 · 0.772 | 0.744 [0.661–0.812] |
| `covid.full` (197) | = map | 0.735 | 0.737 | 0.737 [0.657–0.803] | 0.378 · 0.745 | 0.734 [0.653–0.801] |
| `h1n1.rho`, map (128) | 0.712 [0.627–0.781] | 0.728 | 0.735 | 0.735 [0.657–0.797] | 0.376 · 0.652 | 0.732 [0.655–0.794] |
| `h1n1.full` (151) | = map | 0.748 | 0.752 | 0.752 [0.684–0.806] | 0.249 · 0.690 | 0.751 [0.682–0.805] |
| `heldout.sarsMap` (25) | 0.184 [−0.228–0.563] | 0.184 | 0.177 | 0.177 [−0.249–0.564] | −0.113 · 0.095 | not computed |
| `heldout.sarsFull` (28) | = map (25) | 0.250 | 0.221 | 0.221 [−0.181–0.571] | −0.082 · 0.137 | not computed |
| `heldout.sarsHK` (27) | n/a | 0.123 | 0.150 | 0.150 [−0.230–0.512] | −0.117 · 0.176 | not computed |
| `heldout.mpoxMap` (85) | 0.589 [0.447–0.707] | 0.596 | 0.598 | 0.598 [0.455–0.713] | 0.404 · 0.455 | not computed |
| `heldout.mpoxFull` (91) | = map (85) | 0.619 | 0.622 | 0.622 [0.487–0.729] | 0.333 · 0.491 | not computed |
| `heldout.mpoxNGA` (92; v4 86) | 0.507 [0.348–0.648] | 0.554 | 0.552 | 0.552 [0.413–0.679] | 0.110 · 0.507 | not computed |

Paired Δ, F3 − v4, on the map sets, countries resampled only (the design's method; §11.2.5 now adds seed noise): COVID +0.008 [−0.004, +0.020]; H1N1 +0.023 [+0.003, +0.045]; SARS −0.007 [−0.096, +0.093]; mpox +0.009 [−0.018, +0.035]. With the two-stage interval, F4 − v4 is COVID +0.005 [−0.013, +0.027] and H1N1 +0.020 [−0.013, +0.051].

How to read them:
- **SARS is uninformative.** Its 25–28 countries were seeded by a few superspreading events, and many had a single imported case. Neither naive baseline does better than chance (−0.11, 0.10), and the model's interval spans zero. SARS can catch a gross failure, not grade a network.
- **mpox is informative.** On 85–92 countries the model beats both baselines (0.60 against 0.40 and 0.46). Its interval [0.46, 0.71] is wide, so this package neither helped nor hurt it measurably. WHO's dating is mixed (§11.2.3), which adds noise to the reference, not bias towards the model.
- **COVID is still in-sample, and the airport-size rule still beats the model** (0.772 against 0.744). The explainer and the README say so.
- **Nothing here was tuned, and nothing changed measurably.** Once seed noise is counted, neither COVID's nor H1N1's change excludes zero. The README and the guide say "no measurable change".

**Built engine** (§11.0 step 5: `tools/heldout-ladder.json` and `tools/realism-v5.json`, 40 seeds, measured once on 8 October 2026 after the data freeze and after the calibration of §11.9 was frozen with no change; ρ [90% country bootstrap]):

| Row (n) | v4 | + small countries | + sea routes | + announcements (built, final) | Distance · airport size (final) |
|---|---|---|---|---|---|
| `covid.rho`, map (170) | 0.739 [0.654–0.806] | 0.740 | 0.750 | 0.750 [0.666–0.814] | 0.361 · 0.772 |
| `covid.full` (197) | = map | 0.732 | 0.741 | 0.741 [0.657–0.806] | 0.378 · 0.745 |
| `h1n1.rho`, map (128) | 0.712 [0.625–0.781] | 0.729 | 0.733 | 0.733 [0.654–0.793] | 0.376 · 0.652 |
| `h1n1.full` (152) | = map | 0.750 | 0.752 | 0.752 [0.685–0.807] | 0.249 · 0.689 |
| `heldout.sarsMap` (25) | 0.184 [−0.228–0.596] | 0.177 | 0.178 | 0.178 [−0.239–0.591] | −0.113 · 0.095 |
| `heldout.sarsFull` (28) | = map (25) | 0.236 | 0.223 | 0.223 [−0.166–0.574] | −0.082 · 0.137 |
| `heldout.sarsHK` (27) | n/a | 0.142 | 0.130 | 0.130 [−0.235–0.504] | −0.117 · 0.176 |
| `heldout.mpoxMap` (85) | 0.589 [0.442–0.704] | 0.593 | 0.600 | 0.600 [0.457–0.713] | 0.404 · 0.455 |
| `heldout.mpoxFull` (91) | = map (85) | 0.619 | 0.621 | 0.621 [0.493–0.729] | 0.333 · 0.491 |
| `heldout.mpoxNGA` (92; v4 86) | 0.507 [0.346–0.650] | 0.551 | 0.561 | 0.561 [0.411–0.687] | 0.110 · 0.507 |

Stages 3 and 4 agree on every row, as they must. The built engine reproduces the prototype within 0.02 on every row (H1N1's full set has 152 countries, not 151: D dated Macao from the Macao government's announcement). Paired Δ, final − v4, two-stage 90% interval on the map sets: COVID +0.011 [−0.009, +0.029], H1N1 +0.021 [−0.015, +0.051], SARS −0.006 [−0.110, +0.154], mpox +0.011 [−0.041, +0.054]. None excludes zero: **no measurable change** on any of them.

*Final review re-measurement.* The table is the second measurement on the built engine (8 October 2026, 19:43Z): after the first, the final review replaced BHS–USA's flat ferry volume with its published count (§11.4.2) and fixed `seedOutbreak` (API only), so steps 5 and 7 were repeated and logged. Against the first measurement only H1N1 (0.732 → 0.733 map, 0.753 → 0.752 full) and the Nigeria variant (0.560 → 0.561) moved; SARS, the mpox map and full sets and COVID are identical. Nothing was chosen by these rows: the data fix was decided on its source before the re-measurement.

How to read the built engine's held-out rows (the readings above hold):
- **SARS stays uninformative.** n = 25–28, both naive baselines are near zero (distance −0.11, airport size 0.10 on the map set) and every interval spans zero. Hong Kong as the seed (the Metropole Hotel cluster) does not score better than Guangdong (0.13 against 0.22 on the full set). It rules out nothing but a gross failure.
- **mpox is the informative test, and the model does moderately.** On the map set (85 countries) ρ is 0.600 [0.457, 0.713], above both naive baselines (distance 0.404 [0.239, 0.549], airport size 0.455 [0.290, 0.599]); on the full set (91) 0.621 against 0.333 and 0.491. The margin over airport size (0.13–0.15) is about the width of one interval, so "better than airport size alone" is suggestive, not established. Seeding the ancestral lineage in Nigeria scores lower (0.561) and only just above airport size (0.507).
- **Out of sample it scores below in sample:** 0.60–0.62 on mpox against 0.73–0.75 on COVID and H1N1, which the air network was chosen on. That gap is the expected cost of in-sample selection, and the honest size of the network's skill on an outbreak it never saw.
- **The package neither helped nor hurt the held-out rows measurably.** The small countries and the sea routes move them by up to about 0.05, and only where the scored set changed (full sets, the Nigeria variant); on the unchanged map sets the paired intervals include zero.
- **Nothing was chosen by these rows.** They were computed once, after every constant, data value and route was final; nothing changed afterwards.

**Exposure log.** Every computation of a held-out score, recorded in both reference files' `exposures` (D writes the entries below when it creates the files, and adds one at each later stage):

| Stage | Date | What was computed | Note |
|---|---|---|---|
| Design prototype | 2026-10-08 | 12 of the 35 logged results in `p3-design/results.jsonl` printed held-out rows beside the bands: rows 1 and 19 (v4), 2 and 20 (small countries only; row 2 scored mpox's map set as the full set, n=91), 3 (sea routes alone, in their first form), 4 and 21 (small countries and sea routes), 8 (all of F3 with `COVERUP_DAYS` 3), 18 and 22 (F3 with 21), 34 (F3 after the coupling isolation of §11.5.5) and 35 (F3 final) | Mechanisms changed between these rows. The sea routes went from shares of a land border (row 3: ferry 0.1, boat 0.02, exodus ×5) to fixed daily crossings with exodus ×10 (row 4 on). The reason recorded for that change is not a held-out one: fixed crossings a day, converted with the BTS factor `proxyK`, put sea routes on the same measured scale as the US land volumes, where a share of a land border had no unit and depended on each country's land neighbours. No constant, route or variant was chosen by a held-out row; the largest held-out difference between configurations was about 0.03. |
| Design review | 2026-10-08 | None reported. The critique re-ran F3's bands and invariants, checked the reference dates against WHO's table and the OWID CSV, and quoted the design's logged values. | The critic's prototype files were deleted. |
| Design finalisation | 2026-10-08 | None. F4 was measured on bands, islands, the tail, the demo, COVID and H1N1 only. The held-out references were removed from the finaliser's copy of the prototype first. | §11.14. |
| Step 1: v4 baseline | 2026-10-08 | `tools/realism-v4-full.json` | Before the data freeze; D has also read the prototype values above. A standing entry "Test suite (npm test)" covers the 2-seed held-out rows that tests D-6 and D-8 compute in memory without printing them. |
| Step 5: new engine | 2026-10-08 | `tools/realism-v5.json`, `tools/heldout-ladder.json` | After the freeze and after the calibration was frozen with no change (it ran under the guard and computed no held-out row); with the data hashes. The calibration agent had read the v4 and prototype values above before calibrating; nothing was chosen by them. |
| Step 7: README | 2026-10-08 | `--compare tools/realism-v4-full.json tools/realism-v5.json --heldout` | Reported once in the README and in this section. |

### 11.3 Announcement delays, cover-ups, leaks and imported cases (E)

#### 11.3.1 The idea

Detection (§2.6 rule 1) is when a government learns of its outbreak. Announcement is when the world learns of it. Between the two, the government is **Denying**:
- it fights the outbreak at home (isolation, containment squads, behaviour orders: `resp` keeps ramping from `detectDay`);
- but it takes no public step because of its own outbreak: it does not ground flights or seal its borders for it, impose cordons or declare martial law;
- and the world does not react to it: no global alert, no neighbour seals its border, no air partner grounds flights because of it;
- it still closes its airports and borders, like any other country, when its land or link neighbours, its air partners (L ≥ 2) or the global alert (L = 3) call for it (§11.3.4 rules 3–4 gate only its own trigger). On the §7 Shambler set, 88% of denying country-days at travel policy 1 have their borders sealed this way, and at policy 2 96% also have their flights grounded. The map's dash-dot outline then stands in for the sealed-border dashes; the tooltip, the why-text and the legend say so (final review, issues 2 and 7).

The delay is drawn when the outbreak is detected, longer where government is weaker. Each day a leak can force it out early ("video goes viral"). Some acts cannot be hidden and force the announcement: martial law, collapse, a fall, and zombies walking off a plane. An imported case caught at the airport is announced at once, since governments readily report a case that came from abroad.

#### 11.3.2 State

- `sim.state.announceDay`: Int16Array(n), -1 until announced. It is added to `STATE_I16`, so `clone()` copies it.
- `FLAG.DENYING = 16`, a new bit in `state.flags` (and therefore in `hist.flags`, so scrubbing shows it). **Invariant:** at the end of every step, and so in every history row, the bit is set exactly when `status === DETECTED && announceDay < 0 && _annAt ≥ 0`. Three places keep it so:
  - `startAnnouncement` sets it when it plans a delay;
  - `announce()` and the cleared-while-denying path clear it (`flags[i] &= ~FLAG.DENYING`);
  - §2.6 rule 8 recomputes it every day, as today's flags are.
  - Without the first two, the F3 prototype left the bit on for the day of an announcement made in the status sweep and on countries that cleared or fell: 177 country-days in 36 runs (§11.14).
- **Status codes are unchanged.** A denying country is DETECTED: the government knows. So `STATUS`, `STATUS_LABEL`, every status range test and the scenario codes are untouched. The UI derives "Denying" from the flag.
- Private, top-level typed arrays, copied by `clone()`:
  - `_annAt` Int16Array(n), the planned announcement day, -1 when none is pending;
  - `_orng` Uint32Array(n), the **observation stream** of each country, seeded with `hash32(seed, 2n + i)`.
- Scratch (reallocated by `_allocScratch`, not state): `_impA` Float64Array(n), today's still-bitten air arrivals into each country; `_impEdge` Int32Array(n), the air edge that brought the most of them.

#### 11.3.3 Constants (added to `ZSim.CONSTANTS`)

```
ANN_MEAN 20        // mean days from detection to announcement at govIndex 0: delay ~ Poisson(ANN_MEAN·(1 − govIndex))
LEAK_BASE 0.02     // daily leak hazard while denying, × (1 + log10(1 + Z)): 2%/day with no zombies on the streets, ~8% at 1,000, ~14% at 1 million
COVERUP_DAYS 21    // a planned delay of at least this many days makes a `coverup` dispatch
IMPORT_P 0.3       // chance per still-bitten arriving air passenger that surveillance catches them, × healthIndex × (1 − stealth) × surveillance
IMPORT_PRE 0.3     // ... × this before the global alert is active
```

Where the numbers come from:
- Between 1996 and 2014 the median outbreak took about 20 days to be discovered and 32 to be communicated publicly, a gap of about 12 days (Kluberg et al. 2016). In 2009 the gap was about 6 days, from 13.5 to 19 (Chan et al. 2010, PNAS), and it varied a lot by region. `ANN_MEAN` 20 is the roadmap's value: mean delay 10 days at the median govIndex (0.5), 2 days at Denmark's 0.9 and 17 at 0.15.
- Niehus et al. (2020) estimated that the world detected Wuhan-exported cases at 38% of Singapore's capacity on average, and at 11% in places with weak surveillance. `IMPORT_P` 0.3 gives a Singapore-like country (health 0.90) about 0.22 per Shambler traveller after the alert, and 0.07 before it.
- `LEAK_BASE` and `COVERUP_DAYS` are design values (§11.9).

#### 11.3.4 Rules

`announce(i, cause, info)` is a private method:
1. Set `announceDay[i] = day` and `_annAt[i] = -1`, and clear the DENYING bit: `flags[i] &= ~FLAG.DENYING`.
2. Emit the `detected` event (§11.3.6), with `lagDays = day − latest (re)arrival day` as today.
3. If no global alert is set (and responses are on), set `globalAlertDay = day + GLOBAL_ALERT_DELAY`. This line moves here from rule 1 of §2.6.
4. Mark the first announcement worldwide (`_anyDetected`), which gives priority 60.

`startAnnouncement(i, src)` runs when a country detects:
- If the hook `params.denial === false`, or `src` is `imported` or `flight`: `announce(i, src)` now.
- Otherwise draw `d = Poisson(ANN_MEAN·(1 − g_i))` on the observation stream `_orng[i]`.
  - If `d = 0`: `announce(i, "prompt")`.
  - Else: `_annAt[i] = day + d` and `flags[i] |= FLAG.DENYING`. If `d ≥ COVERUP_DAYS`, emit `coverup`.
  - A Poisson(0) draw (govIndex 1) consumes nothing.

**Policy step** (§2.6), per inhabited country *i* in index order, with responses on. New or changed items are marked ★.
- **0★ Denial.** Only when `params.denial` is on. If `status === DETECTED && announceDay < 0 && _annAt ≥ 0`:
  - if `day ≥ _annAt`: `announce(i, "delay")`;
  - else draw `u` on `_orng[i]`; if `u < 1 − exp(−LEAK_BASE·(1 + log10(1 + Z_i)))`: `announce(i, "leak")`.
  - This runs before rule 1, so a country detected today does not draw a leak today.
- **1. Detection** (the hazard, drawn on stream *i* as today). On success: status DETECTED, `detectDay = day`, then ★`startAnnouncement(i, "local")`. The `detected` event and the global alert are no longer emitted here: they come with the announcement.
- **2. Global alert** event: unchanged.
- **3★ Airports.**
  - L ≥ 1 and (status DETECTED **with `announceDay ≥ 0`**, or LOCKDOWN, or COLLAPSED);
  - L ≥ 2, the alert is active and a top-5 air partner has **`announceDay ≥ 0`** (was `detectDay`);
  - L ≥ 3 and the alert is active (unchanged).
- **4★ Borders.**
  - L ≥ 1 and a land or link neighbour *j* has **`announceDay_j ≥ 0`** and status DETECTED…FALLEN;
  - L ≥ 3 and the alert is active;
  - the LOCKDOWN seal (unchanged).
  - **Sea routes never trigger a border closure** (§11.4.3).
- **5★ Martial law.** `lockAt` is scheduled as today, including while denying (the decision is internal). On the day it takes effect, if `announceDay < 0`: `announce(i, "lockdown")` first, then LOCKDOWN as today.
- **6★ Collapse.** If `announceDay < 0`: `announce(i, "collapse")` first; then COLLAPSED and the `collapse` event. Then, if the country has a sea route and `params.sea` is on, emit `exodus` (§11.4.3).
- **7. Rebuild:** unchanged.
- **8★ Flags:** as today, plus the DENYING bit, set when `status === DETECTED && announceDay < 0 && _annAt ≥ 0`.
- **Cordons★** (§10.3.7) need `status === DETECTED && announceDay ≥ 0`, or LOCKDOWN. A denying government cannot cordon districts without saying why.

**Status sweep** (§2.5 step 6), in this order:
1. **Arrivals.** As today. A CLEARED country that returns to DETECTED (it had detected before) and was never announced (`announceDay < 0`, `_annAt < 0`) runs `startAnnouncement(j, "local")` again, so a cover-up can begin anew.
2. **Zombie flights.** The `watch` set (§2.8) also includes denying countries, so their landings are tallied. For each country *j* with zombies landed today (at least one in all, as today), in index order:
   - ★If *j* is denying **now** (status DETECTED, `announceDay < 0`, `_annAt ≥ 0`) and at least half a zombie got past the crews today: `announce(j, "leak", {flight: true, edge})`. It emits no `zombieFlight` notice: the announcement carries the route. "Now" includes a denial that today's arrivals restarted in step 1: a country that cleared while denying and is reinfected by an uncontained zombie flight cannot deny while zombies walk off the plane.
   - Otherwise, for a country whose status before today's arrivals was CLEAN, HIDDEN or CLEARED: the notices are as today. A detection by flight (zombies got through into an Undetected country) now also sets `announceDay = day`, through `announce(j, "flight")`, with the existing text.
3. ★**Imported-case checks.** These need `params.imports` on, responses on, `IMPORT_P > 0`, and a country *j* whose status is HIDDEN after the arrival bookkeeping, that was CLEAN, HIDDEN or CLEARED before today's arrivals, and with `_impA[j] > 0`:
   ```
   p_j = min(1, IMPORT_P · health_j · (1 − stealth) · surveillance · (alertOn ? 1 : IMPORT_PRE))
   P_j = 1 − (1 − p_j)^(_impA[j])                 // every still-bitten arrival of the day, one draw
   ```
   Draw `u` on `_orng[j]`. If `u < P_j`: status DETECTED, `detectDay = day`, `startAnnouncement(j, "imported")`, which announces at once.
   - `_impA[j]` sums, over today's air moves into *j*, the passengers who landed still bitten (`count − zombies`): integers for drawn moves, real numbers for continuous ones.
   - `_impEdge[j]` is the edge with the largest such count; its source airport names the traveller's city.
   - `alertOn` is `globalAlertDay ≥ 0 && day ≥ globalAlertDay`.
   - Countries are taken in index order.
4. **CLEARED** (unchanged hysteresis). A country cleared while denying (`_annAt ≥ 0`) never announces: `_annAt = -1`, the DENYING bit is cleared, and its event is `cleared` with the text "{Name} ends an outbreak it never admitted" and `data.denied: true`. Otherwise the `cleared` and `fizzled` texts are unchanged.
5. **FALLEN.** ★If the country is denying (status DETECTED, `announceDay < 0`, `_annAt ≥ 0`), `announce(i, "fallen")` comes before the `fallen` event, and clears the bit. An undetected country that falls still announces nothing, as today.
6. The rest of the sweep (`reemerged`, `fear`, `learned`, episode ends) is unchanged.

**Determinism.** The only new draws are:
- the delay Poisson on `_orng[i]` at detection (denial on);
- one leak Bernoulli on `_orng[i]` per denying day before the planned day (denial on);
- one imported-check Bernoulli on `_orng[j]` per candidate country-day (imports on);
- the sea Poisson draws on stream *j* (§11.4.3).

Detection keeps stream *i*. With `denial`, `imports` and `sea` all false, and a ZDATA without point countries or sea routes, the engine reproduces `tools/baseline-v4/sim.js` exactly (test P3-0).

#### 11.3.5 What uses the announced status and what uses the true one

| Consumer | Uses | Note |
|---|---|---|
| Local response `resp`, isolation κ, capture σ, behaviour orders π, tarmac containment | true (`detectDay`) | The government fights quietly. |
| Global alert, and the readiness `r` and airport screening that follow from it | announced (first announcement anywhere, or the first zombie-flight notice as today) | — |
| Airport screening at the destination (§2.8, unchanged) | readiness `r` | Screened bitten travellers are turned back before they enter. Nobody diagnoses them, so screening never alerts the destination: they simply stay at home. The imported-case check is a different act: clinical confirmation, after entry, of a bitten traveller who got through. Only it leads to an announcement. The guide says this in those words. |
| Own airports, travel policy L ≥ 1 | announced (or LOCKDOWN or COLLAPSED) | Grounding flights is public. |
| Air partners, L ≥ 2 | partner's `announceDay` | — |
| Land and link neighbours' borders, L ≥ 1 | neighbour's `announceDay` | — |
| Martial law | scheduled on the true state; forces the announcement when it takes effect | — |
| Collapse, fall | true state; forces the announcement | — |
| Cordons | announced, or LOCKDOWN | — |
| Detection hazard | true (HIDDEN only) | Unchanged. |
| `zombieFlight` notices | true pre-status (CLEAN, HIDDEN, CLEARED) | Denying countries get a leak instead. |
| Fear, hiding, learning | true (local attacks) | People see the attacks whatever officials say. |
| `explain().resp`, the why-text | true | The panel is omniscient, as the map is. |
| History `detected` | `detectDay ≥ 0` | Unchanged meaning. |
| History `announced` (new) | `announceDay ≥ 0` | — |

#### 11.3.6 Events (§2.9 additions; text through `nameOf`)

| type | when | pri | data | text |
|---|---|---|---|---|
| `detected`, prompt | announced with no delay (local hazard, `d = 0`) | 60 for the first announcement worldwide, else 30 | `{lagDays}` | unchanged: `{Name} confirms its first cases, {lag} after arrival` (or "after the infection returned") |
| `detected`, flight | detection by zombie flight (§2.8) | as today | `{lagDays, flight: true}` | unchanged |
| `detected`, imported | imported-case check | 60 / 30 | `{lagDays, imported: true, from: key, fromAirport}` | `{Name} confirms an imported case, a traveller from {city} ({IATA})` (city as in arrival texts; no airport gives `from {fromName}`) |
| `detected`, after a delay | `delay`, `lockdown`, `collapse` or `fallen` cause with `denied ≥ 1` | 60 / 30 | `{lagDays, denied, forced?: "lockdown"\|"collapse"\|"fallen"}` | `{Name} confirms its first cases after {denied} of denial` (`plural(denied, "day")`) |
| `detected`, leak | leak draw | max(60 / 30, 40) | `{lagDays, denied, leak: true}` | `Video of attacks in {name} spreads online; the government admits its outbreak` |
| `detected`, leak by flight | zombies walk off a flight into a denying country | max(60 / 30, 40) | `{lagDays, denied, leak: true, flight: true, fromAirport, toAirport, zombies, contained}` | `Zombies walk off a flight from {city} ({IATA}) in {name}; the government admits its outbreak` |
| `coverup` | at detection, when the planned delay is at least `COVERUP_DAYS` | 40 if pop0 ≥ 5e7, else 20 | `{delay, detectDay}` | `Officials in {name} deny reports of attacks` |
| `cleared`, never admitted | cleared while denying | 35 | `{denied: true}` | `{Name} ends an outbreak it never admitted` |
| `exodus` | right after a `collapse` event, for a country with a sea route and `params.sea` on | 35 | `{routes}` (its number of sea routes) | `Boats crowded with refugees put out from {name}` |

- `denied` is `day − detectDay`. `lagDays` keeps its meaning (days since the latest arrival).
- Every new type is below priority 60, so the feed folds same-day ones (§9).
- Frequencies (F3, §7 set, per run):
  - `coverup`: median 3 (Shambler), 5 (Sprinter), 6 (Lurker, Revenant);
  - leak announcements: about 25 (Shambler), 29 (Sprinter), 50 (Lurker), 38 (Revenant);
  - imported-case announcements: about 16 (Shambler), 15 (Lurker), 27 (Revenant), and almost none for Sprinter, whose passengers turn in flight.

#### 11.3.7 `explain`, history and outcome

- `explain(key).announce = {detectDay, announceDay, denying: boolean, plannedDay: _annAt (-1 when none), leak}`, where `leak` is today's leak probability `1 − exp(−LEAK_BASE·(1 + log10(1 + Z)))` while denying, else 0. Every field is finite; for an uninhabited country it is `{-1, -1, false, -1, 0}`.
- `history.announced` (countries with `announceDay ≥ 0`) and `history.denying` (countries with the DENYING flag), in `HIST_KEYS`.
- `outcome.summary` is unchanged by this part.

#### 11.3.8 Hooks

`DEFAULT_PARAMS.denial = true` and `DEFAULT_PARAMS.imports = true`, both hidden test hooks like `travel` and `responses`: not in `PARAM_META`, not encoded in scenario codes, and normalised by `clampParams` as `x !== false`.
- `denial: false` announces at detection: today's behaviour.
- `imports: false` skips the imported-case checks.
- The harness uses them for the ladder and the ablations. The app never sets them.

#### 11.3.9 Prototype evidence and known limits

- **Every band and target holds** (§11.9, with the one-at-a-time table). On the v4 data, delays alone move Shambler contained 8 → 7 of 30, Sprinter's fall day 110 → 106.5, Revenant HLnc 0.466 → 0.464, and the demo's fall day 106 → 103. Imported-case checks alone move no band (Shambler contained 8 → 7, Revenant HLnc 0.472).
- **Announcement lag by government.** Mean days from detection to announcement, govIndex terciles low · mid · high:
  - Shambler 7.0 · 3.3 · 1.4 (medians 6 · 0 · 0);
  - Lurker 8.5 · 5.2 · 2.8;
  - Sprinter 3.7 · 1.5 · 0.8.
  - They fall short of the draws' means because leaks, martial law, imported cases and zombie flights cut delays short.
- **What ends a delay** (Shambler, 30 runs): 1,091 delays ran their course, 749 leaked, 287 ended with martial law, 1,740 detections came by zombie flight, 507 announcements were prompt and 494 were imported cases. 6 outbreaks cleared while denied.
- **The global alert comes later.** Median day: Shambler 14.5 → 19, Sprinter 7 → 11.5, Lurker 27.5 → 32.
- **Imported-case checks speed up detection** in good health systems. Shambler's median detection lag is 13 → 10 days, Lurker's 37 → 35.
- **Does the observation layer improve the realism scores? No.** It was tested with a diagnostic (the harness's `observe` row, §11.8): the COVID and H1N1 instrument with responses on (Lax), 20 seeds, scoring each country's simulated first arrival, detection and announcement days. Arrival scores best on both, so the arrival-order metrics stay on first arrival:
  - v4: COVID 0.761 · 0.749 · 0.749 and H1N1 0.730 · 0.712 · 0.712;
  - F3: COVID 0.756 · 0.746 · 0.754 and H1N1 0.714 · 0.685 · 0.696.
- **F4** (§11.14) leaves these within noise: Shambler's lag means 7.0 · 3.1 · 1.4, 32% of delays of 3 days or more end in a leak, alert day 19; Sprinter 3.7 · 1.5 · 0.9, alert day 11.5; Lurker 8.1 · 5.4 · 2.7, alert day 32; about 17 imported-case detections per Shambler run. Over the invariant set (4 presets × Brazil, India and Nigeria × seeds 1–3), the DENYING bit matched its definition on every country-day, and 176 announcements were leaks by flight.
- **Known limits.**
  - govIndex measures government effectiveness, not transparency. China (0.72) announces quickly here, which neither 2002–03 (SARS was reported to WHO in February 2003, three months after the first case) nor December 2019 showed. A transparency index would need a source with a clear licence; that is left to a later package.
  - Officials' figures are not modelled: once announced, the world sees the true state (the roadmap's observation layer, core #7, is not in this package).

### 11.4 Sea routes (D: data; E: engine)

#### 11.4.1 `data/sea.json` (new, D)

```
{ "about": "...", "source": "Curated for Zed Atlas; each route cites the operator, agency or study that documents it, and the document behind each volume.",
  "licence": "This project's own curation. The cited sources are references, not data that is copied in.",
  "method": "Short sea crossings, ferry corridors and documented migrant boat routes between two countries of the engine. kind 'ferry': regular passenger services, both directions. kind 'boat': no regular service; informal or irregular crossings, in the directions the sources document. vol: crossings a day by departure country (the latest full year the source reports, divided by 365), or null where no count is published (then SEA_FERRY_VOL or SEA_BOAT_VOL, src/sim.js CONSTANTS). A direction missing from vol carries nobody unless its government is down (SEA_EXODUS).",
  "routes": [ {"a": "ALB", "b": "ITA", "kind": "ferry", "name": "Strait of Otranto", "vol": {"ALB": null, "ITA": null},
               "portA": [19.45, 41.31], "portB": [16.87, 41.13], "portNames": ["Durrës", "Bari"], "source": "..."}, ... ] }
```

- `a < b` (iso3, alphabetical), sorted by `a` then `b`, one row per pair.
- `vol`: an object keyed by the iso3 of each **documented departure side**. A ferry row lists both sides. A boat row lists one side (one-way) or both. A value is a number of persons a day (> 0) or `null` (the flat stand-in).
- `volSource`: required when any `vol` value is a number. It names the document, the year and the arithmetic (for example "Spain, National Security Report 2024: more than 25,000 departures from Mauritania; 25,000 ÷ 365 = 68").
- `portA`, `portB`: `[lon, lat]` of the terminals named in `portNames` (rounded to 0.01°), on the `a` and `b` sides. Arcs, arc durations and the arc layer's hit area use them (§11.10.1).
- `alsoLand: true` marks a route between two countries that already share a land border, when the sea crossing is a separate corridor. Any other route between land or link neighbours is a data error, and `tools/zdata.mjs` throws.
- **ZDATA** gets `sea: [{a, b, kind, name, vol: [ab, ba], portA, portB}]` with country keys, `a` before `b` by index, sorted. When the index order differs from the iso3 order, `vol` and the ports swap with `a` and `b`. `vol[0]` is the `a → b` direction and `vol[1]` the `b → a` direction: a number (documented, persons a day), `null` (documented, flat stand-in) or `0` (not documented). `source`, `volSource`, `portNames` and `alsoLand` stay in `data/sea.json`.
- `node tools/zdata.mjs` prints the number of routes per kind and the number of one-way directions.
- Size: about 4.5 KB in ZDATA.

#### 11.4.2 The routes (41: 25 ferry corridors, 16 boat routes)

Sources are named by organisation and document. D adds a URL for each, from the source's own site, when it builds the file, and drops a route whose source cannot be found (recording the drop in this section's fold-in). **Volumes** are the designer's values from the named documents. D checks each against its source, takes the latest full year the source reports, and replaces a value that differs by more than 30%, recording the change. All of this happens before the data freeze (§11.0, step 3). *As shipped (final review, issues 3 and 4):* five sourced volumes could not be re-checked against a published release (CUB–USA, CYP–LBN, DJI–YEM, IND–LKA, SOM–YEM; the DJI/SOM split of IOM's 2024 total is the designer's). They keep the designer's reading, say so in their `volSource` and carry `estimate: true`; the README lists them as estimates. BHS–USA had a published count the design had missed and now carries it (167 a day each way instead of the flat 2,000); DOM–PRI keeps the flat stand-in, which overstates it (see its row). Both changes came after the first freeze, so steps 5 and 7 were repeated on the corrected data and logged in the exposure log.

**Ferry corridors** (both directions; "flat" = no published count, `SEA_FERRY_VOL`):

| a–b | name: ports (A – B) | crossings a day, each way | source |
|---|---|---|---|
| ALB–ITA | Strait of Otranto: Durrës – Bari | flat | Ferry operators' timetables (Adria Ferries, GNV); the 1991 exodus: the ship Vlora landed about 20,000 Albanians in Bari on 8 August 1991 |
| ARE–IRN | Strait of Hormuz: Dubai (Port Rashid) – Bandar Abbas | flat | Valfajre-8 Shipping Co. passenger lines; the dhow trade |
| BHS–USA | Straits of Florida: Freeport – Fort Lauderdale | 167 | Baleària Caribbean ferries: 122,000 passengers on the Fort Lauderdale–Bahamas runs in 2023 (Florida Trend, "Fast Ferry", 15 May 2024), 122,000 ÷ 2 ÷ 365 = 167 each way; U.S. Coast Guard interdictions of migrant smuggling from the Bahamas. *Final review (issue 3):* it was flat (2,000 each way), which made it the strongest sea coupling in the world (`seaShareE` BHS→USA 0.93). |
| CHN–KOR | Yellow Sea: Weihai – Incheon | flat | Korea–China international car-ferry lines (Weidong Ferry and others) |
| CHN–TWN | Taiwan Strait: Xiamen – Kinmen | flat | The "mini three links" ferries (since 2001) |
| DEU–SWE | Baltic: Rostock – Trelleborg | flat | Stena Line, TT-Line timetables |
| DNK–NOR | Skagerrak: Hirtshals – Kristiansand | flat | Color Line, Fjord Line, Stena Line, DFDS timetables |
| DOM–PRI | Mona Passage: Santo Domingo – San Juan | flat | America Cruise Ferries; U.S. Coast Guard interdictions of yolas in the Mona Passage. *Final review:* press reports put the ferry at roughly 100,000 passengers a year (2013), about 140 a day each way, but the reports could not be retrieved and checked, so the flat stand-in stays and knowingly overstates this corridor about 15-fold. |
| DZA–ESP | Western Mediterranean: Oran – Alicante | flat | Algérie Ferries, Baleària; UNHCR, Western Mediterranean sea arrivals |
| EGY–JOR | Gulf of Aqaba: Nuweiba – Aqaba | flat | AB Maritime (Arab Bridge Maritime) |
| EGY–SAU | Red Sea: Safaga – Duba | flat | Red Sea passenger ferries (pilgrim and worker traffic) |
| EST–SWE | Baltic: Tallinn – Stockholm | flat | Tallink Silja timetables |
| FIN–SWE (`alsoLand`) | Baltic: Turku – Stockholm (and Helsinki – Stockholm) | flat | Viking Line, Tallink Silja timetables. Separate from the Tornio–Haparanda land border. **New in the review.** |
| GBR–NLD | North Sea: Harwich – Hook of Holland | flat | Stena Line, P&O Ferries timetables |
| GRC–ITA | Ionian and Adriatic: Igoumenitsa – Brindisi | flat | Minoan Lines, Superfast Ferries, Anek Lines timetables |
| GRC–TUR (`alsoLand`) | Aegean: Mytilene (Lesvos) – Ayvalık | flat | Ferry operators; UNHCR, Greece sea arrivals (856,723 in 2015, the Eastern Mediterranean route). Separate from the Evros land border. |
| IDN–MYS (`alsoLand`) | Strait of Malacca: Dumai – Melaka | flat | Indomal Express and other operators. Separate from the land border on Borneo. |
| IDN–SGP | Singapore Strait: Batam Centre – HarbourFront | 4,000 | Batam Fast, Majestic Fast Ferry, Bintan Resort Ferries; BP Batam port statistics 2023 (Batam Centre 2.6 million and Harbour Bay 1.3 million international passengers, plus the other terminals and Bintan): about 3 million a year each way |
| IND–LKA | Palk Strait: Nagapattinam – Kankesanthurai | 20 | The passenger ferry restarted in October 2023 and carried more than 25,000 passengers in its first year and a half, with suspensions (Consulate General of India, Jaffna; Tamil Nadu Maritime Board). Sri Lankan Tamil refugees crossed to Tamil Nadu by boat during the civil war (1983–2009) and the 2022 economic crisis: that is the exodus case. *Estimate:* not re-checked against a published release (`estimate: true` in `data/sea.json`; final review, issue 4). |
| ITA–MLT | Strait of Sicily: Pozzallo – Valletta | 480 | Virtu Ferries: about 350,000 passengers a year |
| ITA–TUN | Strait of Sicily: Palermo – La Goulette (Tunis) | flat | Grimaldi Lines, CTN timetables; UNHCR, Central Mediterranean sea arrivals from Tunisia |
| JPN–KOR | Korea Strait: Fukuoka – Busan | flat | JR Kyushu Jet Ferry, Camellia Line |
| MYS–PHL | Sulu Sea: Sandakan – Zamboanga | flat | Aleson Shipping Lines; informal Tawi-Tawi – Sabah crossings |
| POL–SWE | Baltic: Gdynia – Karlskrona | flat | Stena Line, Polferries, Unity Line timetables |
| SAU–SDN | Red Sea: Jeddah – Port Sudan | flat | Red Sea passenger ferries; in 2023 people fleeing the war were evacuated by sea from Port Sudan to Jeddah |

**Boat routes** (documented directions only; "flat" = `SEA_BOAT_VOL`):

| a–b | name: ports (A – B) | crossings a day, by departure | source |
|---|---|---|---|
| AUS–IDN | Timor Sea: Christmas Island – Pelabuhan Ratu (Java) | IDN 0.5 | Parliamentary Library of Australia, "Boat arrivals in Australia since 1976", and Operation Sovereign Borders updates: a handful of boats a year since 2014 |
| AUS–PNG | Torres Strait: Saibai Island – Daru | AUS 75, PNG 75 | Torres Strait Treaty (1985): traditional visits without passports; about 27,300 visits by PNG inhabitants in 2017–18 (Department of Home Affairs), each a same-day return |
| BHS–HTI | Windward Passage: Matthew Town (Inagua) – Cap-Haïtien | HTI 8 | Royal Bahamas Defence Force and U.S. Coast Guard interdictions of Haitian sloops (about 3,000 a year) |
| COM–MDG | Mozambique Channel: Moroni – Mahajanga | COM flat, MDG flat | Boat links between Mahajanga and the Comoros (no published count) |
| COM–TZA | Moroni – Dar es Salaam | COM flat, TZA flat | Cargo-passenger boats between Moroni and Tanzanian ports (no published count) |
| CUB–USA | Florida Straits: Havana – Key West | CUB 3 | U.S. Coast Guard, maritime migrant interdictions, fiscal 2024 (about 1,000 Cubans), plus landings. The 1980 Mariel boatlift (about 125,000 people in six months) and the 1994 rafter crisis (about 35,000) are the exodus case. *Estimate:* not re-checked against a published release (`estimate: true` in `data/sea.json`; final review, issue 4). |
| CYP–LBN | Eastern Mediterranean: Ayia Napa – Tripoli | LBN 7 | Cyprus Ministry of the Interior and UNHCR Cyprus: sea arrivals from Lebanon, 2024 *Estimate:* not re-checked against a published release (`estimate: true` in `data/sea.json`; final review, issue 4). |
| DJI–YEM | Bab-el-Mandeb: Obock – Ras al-Ara (Lahj) | DJI 55, YEM 10 | IOM Displacement Tracking Matrix, Yemen flow monitoring 2024 (more than 60,000 migrant arrivals in Yemen, by departure country; 3,682 migrants left Yemen for Djibouti) *Estimate:* not re-checked against a published release (`estimate: true` in `data/sea.json`; final review, issue 4). |
| ESH–ESP | Atlantic route: Laayoune – Arguineguín (Gran Canaria) | ESH 25 | Spain's Ministry of the Interior (46,843 irregular arrivals in the Canary Islands in 2024) and Spain's National Security Report 2024 (departures by country). The Canaries total less the departures from Mauritania, Senegal, the Gambia and Guinea-Bissau leaves about 10,000 from the Atlantic coast of Morocco and Western Sahara; the designer gives Western Sahara 9,000. Renamed in the review from "Tarfaya and Laayoune": Tarfaya is in Morocco. |
| ESP–MRT | Atlantic route: La Restinga (El Hierro) – Nouadhibou | MRT 68 | Spain's National Security Report 2024 (more than 25,000 departures from Mauritania, the main departure country since 2024); Frontex, Western African route. **New in the review.** |
| ESP–SEN | Atlantic route: Los Cristianos (Tenerife) – Mbour | SEN 25 | Spain's National Security Report 2024 (8,970 departures from Senegal); the 2006 "cayuco crisis" (about 31,000 arrivals) |
| GRC–LBY | Tobruk – Gavdos and Crete | LBY 13 | UNHCR, Greece sea arrivals: 4,847 arrivals from Libya in Crete and Gavdos in 2024. **New in the review.** |
| HTI–JAM | Jamaica Channel: Jérémie – Port Antonio | HTI 1 | Haitian boat arrivals in Jamaica (hundreds a year in 2004 and 2024; Jamaica's Passport, Immigration and Citizenship Agency) |
| ITA–LBY | Central Mediterranean: Lampedusa – Zuwara | LBY 100 | Italy's Ministry of the Interior (66,317 sea arrivals in 2024) and UNHCR Italy (departures by country: Libya first in 2024) |
| LBY–MLT | Central Mediterranean: Zuwara – Valletta | LBY 0.65 | Malta's Ministry for Home Affairs: 238 people on six boats in 2024 |
| SOM–YEM | Gulf of Aden: Bosaso – Bir Ali (Shabwah) | SOM 110 | IOM Displacement Tracking Matrix, Yemen flow monitoring 2024 (arrivals through Shabwah, from Somalia's Bari region) *Estimate:* not re-checked against a published release (`estimate: true` in `data/sea.json`; final review, issue 4). |

Port coordinates, `[lon, lat]` (A, B): ALB–ITA [19.45, 41.31], [16.87, 41.13]; ARE–IRN [55.27, 25.27], [56.28, 27.18]; AUS–IDN [105.67, −10.42], [106.54, −6.99]; AUS–PNG [142.62, −9.38], [143.21, −9.07]; BHS–HTI [−73.68, 20.95], [−72.20, 19.76]; BHS–USA [−78.70, 26.53], [−80.12, 26.09]; CHN–KOR [122.12, 37.51], [126.62, 37.45]; CHN–TWN [118.07, 24.47], [118.32, 24.43]; COM–MDG [43.25, −11.70], [46.32, −15.72]; COM–TZA [43.25, −11.70], [39.29, −6.82]; CUB–USA [−82.36, 23.14], [−81.80, 24.56]; CYP–LBN [33.99, 34.98], [35.83, 34.45]; DEU–SWE [12.10, 54.15], [13.16, 55.37]; DJI–YEM [43.29, 11.96], [43.47, 12.62]; DNK–NOR [9.96, 57.59], [8.00, 58.15]; DOM–PRI [−69.88, 18.47], [−66.11, 18.46]; DZA–ESP [−0.64, 35.71], [−0.48, 38.34]; EGY–JOR [34.66, 29.03], [35.01, 29.45]; EGY–SAU [33.95, 26.75], [35.70, 27.35]; ESH–ESP [−13.42, 27.09], [−15.68, 27.76]; ESP–MRT [−17.98, 27.64], [−17.03, 20.93]; ESP–SEN [−16.73, 28.05], [−16.97, 14.42]; EST–SWE [24.77, 59.45], [18.10, 59.32]; FIN–SWE [22.22, 60.43], [18.10, 59.32]; GBR–NLD [1.25, 51.94], [4.12, 51.98]; GRC–ITA [20.26, 39.50], [17.95, 40.64]; GRC–LBY [24.08, 34.84], [23.98, 32.08]; GRC–TUR [26.56, 39.11], [26.69, 39.32]; HTI–JAM [−74.12, 18.65], [−76.45, 18.18]; IDN–MYS [101.45, 1.68], [102.25, 2.19]; IDN–SGP [104.05, 1.13], [103.82, 1.26]; IND–LKA [79.85, 10.77], [80.05, 9.82]; ITA–LBY [12.61, 35.50], [12.08, 32.93]; ITA–MLT [14.85, 36.72], [14.51, 35.90]; ITA–TUN [13.37, 38.13], [10.31, 36.81]; JPN–KOR [130.40, 33.61], [129.04, 35.10]; LBY–MLT [12.08, 32.93], [14.51, 35.90]; MYS–PHL [118.07, 5.84], [122.07, 6.90]; POL–SWE [18.55, 54.53], [15.59, 56.16]; SAU–SDN [39.17, 21.48], [37.22, 19.61]; SOM–YEM [49.18, 11.28], [48.33, 14.02].

Measured against the 110m shapes (point countries: their capital), every port is within 300 km of its country except five offshore ports the 110m map does not draw: Christmas Island (Australia, 1,551 km from the 110m shape), Matthew Town on Inagua (the Bahamas, 505 km) and the three Canary Islands ports (Spain, 1,293–1,441 km). Test D-3 lists exactly these five as allowed.

**Checked against the existing links**, which are unchanged: FRA–GBR (Channel Tunnel), DNK–SWE (Øresund), EST–FIN, ESP–MAR, CYN–TUR, TTO–VEN. None of the 41 duplicates them.
- **Left as links, though some are ferries** (EST–FIN, ESP–MAR, CYN–TUR, TTO–VEN): they carry millions of passengers a year, and turning them into sea routes would change package 1–2 calibration for no test.
- **Not added:** the Irish Sea, already open land (Common Travel Area); Iceland's weekly ferry to Denmark, too small to model and a risk to the Iceland test; anything touching New Zealand (no passenger ferries cross the Tasman); routes between territories the model lacks (Mayotte, Réunion, the French Antilles); and Dominica – Saint Lucia (L'Express des Îles calls at Martinique in between, which the model lacks, and publishes no count for the leg; the flat stand-in would move 3% of Dominica's people a day).

#### 11.4.3 Engine rule (E)

**World** (`createWorld`, from `zdata.sea`):
- `seaFrom` Int32Array(n+1) (CSR, both directions of every route, each source's edges sorted by destination index), `seaTo` Int32Array, `seaKind` Uint8Array (0 ferry, 1 boat) and `seaRoute` Int32Array (the index into `zdata.sea`).
- `seaVol[e]` (Float64Array): persons a day in direction *e* outside an exodus: the route's `vol` entry for that direction; `null` gives `SEA_FERRY_VOL` (2,000) or `SEA_BOAT_VOL` (200) by kind; `0` gives 0.
- `seaShareE[e] = seaVol[e] / proxyK / pop0_i`, the per-person daily factor before `LAND_E`. `proxyK` is the US land data's factor (5.378e-3 with the shipped data; 1 without data pairs).
- `seaExShareE[e] = max(seaVol[e], SEA_BOAT_VOL) · SEA_EXODUS / proxyK / pop0_i`, the factor when the source's government is down. It applies to every directed edge, documented or not: anyone may flee a collapsed state by boat.
- Validation: both ends inhabited and distinct, `kind` known, no duplicate pair, each `vol` entry `null` or a finite number ≥ 0, and a ferry with both entries non-zero.
- `zdata.sea` absent gives empty arrays. A row without `vol` (ZDATA from the F3 prototype) counts as `[null, null]`.

**Flow** (travel step, §2.8): after the land and link edges of source *i*, when `params.sea` is on:
```
share_e = govDown_i ? seaExShareE[e] : seaShareE[e]           // an edge with share 0 is skipped: no draw
rS_e = LAND_E · share_e · (1 − cordon_i)
       · (BORDER_CLOSED_j ? 1 − (0.6 + 0.35·g_j) : 1) · (1 − FEAR_LAND·F_j)
```
- **Bitten people only** (E2 first, then E1, from what earlier edges left). Zombies and hiders never sail.
- **Draws:** if either end is discrete, `k = min(avail, Poisson(rS·(E1+E2)))` on stream *j*, as on land; otherwise continuous `rS·E1` and `rS·E2`. An edge whose share is 0 draws nothing, so the undocumented direction of a boat route costs no random numbers.
- **Order:** source ascending; air, land, links, then sea edges in CSR order.
- `sim.seaFlowE` (Float64Array per sea edge) accumulates the bitten movers, like `landFlowE`.
- **Flight record:** `mode: "sea"`, `route: seaRoute[e]` (−1 on other records), airports −1, `zombies` 0, `contained` 0, `km` 0 (the UI measures arcs between the route's ports). It is capped and sorted with the others.
- **Arrival:** `via` 5 (`ZSim.VIA[5] = "sea"`), `source = i`. Text: ferry `Infection reaches {name} on a ferry from {fromName}`; boat `Boats from {fromName} bring the infection to {name}`. `data.via` is `"sea"` and `data.route` the route index. Since a boat route's undocumented direction moves people only out of a collapsed state, "Boats from the United States bring the infection to Cuba" can appear only after the United States' government is down.
- **Exodus:** the `exodus` event at collapse (§11.3.6).

**What sea routes do not do:**
- They never trigger a border closure (§2.6 rule 4 counts land and link neighbours only).
- They do not count in `deg_i`.
- They carry no zombies.
- A sealed border at the destination does cut them, as on land.
- A country with sea routes and no land borders now has something to seal: the `borderClosed` dispatch (§2.6 rule 8), the "Seal borders" button, the map's sealed cue and the tooltip's Borders row apply when the country has land, link **or sea** edges.

**Scale.** A flat ferry corridor (2,000 a day; 372,000 persons-equivalent a day in the engine's units) carries about half of a median land border's capacity: 779,000, quartiles 169,000–2.96 million, between two big countries.
- The flat 2,000 a day each way sits inside the range the listed operators report, from a few hundred thousand to a few million passengers a year. The ferries with a published count in the list differ from it (Fort Lauderdale–Freeport, 167 each way, was added in the final review): Singapore–Batam about 4,000, Pozzallo–Valletta 480, Nagapattinam–Kankesanthurai 20.
- The sourced boat volumes run from 0.5 a day (Indonesia to Australia) to 110 (Somalia to Yemen). The flat 200 stands only for the two Comoros routes, which have no published count.
- From a collapsed state, every route carries at least `SEA_BOAT_VOL × SEA_EXODUS` = 2,000 a day, and `SEA_EXODUS` times its normal traffic when that is larger (20,000 on a flat ferry). That is the order of the 1991 Albanian and 1980 Mariel exoduses.

#### 11.4.4 Island safety

- No route touches New Zealand or Iceland, and test D-3 checks it.
- §7 test 6: New Zealand reached by day 180 in 0 of 10 runs (1 of 60 over seeds 1–60; v4 1 of 60), Paraguay 10 of 10. F3 and F4 agree.
- §7 test 7: Iceland contained in 17 of 20 (49 of 60), Nigeria in 1 of 20. F3 and F4 agree.
- Sea routes alone, on the v4 data: New Zealand 0 of 10 and Iceland 15 of 20 (F3's list and F4's list alike).

#### 11.4.5 Prototype evidence (F4)

- **First arrivals by sea:** 34 of 4,409 (0.8%; Shambler, §7 set) and 35 of 5,471 (0.6%; Revenant). F3 had 46 and 58: one-way boats and sourced volumes leave fewer arrivals by sea outside an exodus.
- **Exodus** (seeds 1–4 × the five patient zeros):

  | Strain | Bitten people at sea per run | From collapsed states | Largest exoduses (per run) |
  |---|---|---|---|
  | Sprinter | 2,332 | 2,077 (89%) | Italy 231, Malaysia 174, Singapore 131 |
  | Revenant | 13,545 | 11,804 (87%) | Indonesia 1,098, Sudan 961, Jordan 950 |
  | Shambler | 1,800 | 1,209 (67%) | the Dominican Republic 443, Comoros 315, Haiti 268 |

- **Islands reached with flights off**, by day 365 (16 seeds; v4 0/16 everywhere; every arrival by sea):

  | Pair | Shambler | Revenant |
  |---|---|---|
  | India → Sri Lanka | 1 | 15 (day 208) |
  | Tanzania → Madagascar | 16 | 16 |
  | Lebanon → Cyprus | 16 | 16 |
  | Haiti → Jamaica | 16 | 16 |
  | Libya → Italy | 13 | 16 |
  | Mauritania → Spain | 13 | 16 |
  | Indonesia → Australia | 1 | 16 |
  | Italy → Malta | 0 | 16 |
  | Malaysia → Philippines | 2 | 16 |
  | China → Taiwan | 1 | 12 |
  | South Korea → Japan | 3 | 3 |
  | USA → Cuba | 0 | 0 |

  Lebanon, Haiti and Tanzania collapse early, so their exoduses carry the infection whatever their normal traffic. The United States does not collapse within the year, and its route to Cuba runs only from Cuba. Shambler is usually contained at home in Korea, the US and China.
- **Bands:** sea routes alone, on the v4 data, move no band count (Shambler contained 8 → 8 of 30, Revenant fell 28 → 28 of 30) and little else (Sprinter's fall day 110 → 108, Revenant HLnc 0.466 → 0.469, the demo's fall day 106 → 105).
- **Sensitivity (F3):** ×3 on both flat volumes, or `SEA_EXODUS` 30, changed no band by more than one run in 30 (§11.9).

### 11.5 Small countries (D: data; E: ZDATA and engine; U: map)

#### 11.5.1 Which, and why

**The rule:** every UN member state, and both Chinese special administrative regions, that Natural Earth's 1:110m map does not draw and that has at least 30,000 people (World Bank 2025).
- That is 27 countries, listed below.
- Left out: Palau (17,700), Nauru (12,000) and Tuvalu (9,500), as too small; the Holy See (about 800, an observer, not a member); and non-sovereign territories (Aruba, Curaçao, Réunion, Guadeloupe, Martinique, French Polynesia, Guam and others). The map already has a few territories as polygons, and adding them as points is a later decision.
- In running text these are **"small countries"** (Hong Kong and Macao included, as the app already calls Puerto Rico a country), or "the 27 small countries drawn as dots". In code they are **point countries** (`point: true`).
- The other 175 inhabited countries are **"mapped countries"** or "the 175 countries drawn as shapes". Never "larger countries": the mapped set is defined by map coverage, not size. It includes the Falklands (about 3,700 people), Greenland, Western Sahara, Iceland and Vanuatu, and leaves out Hong Kong (7.5 million) and Singapore (6.1 million).
- They are real countries in every rule except the world-falls rule and the counts that are compared with v4 (§11.5.8).

#### 11.5.2 Data rows (D: appended to `data/countries.json`, sorted by key)

Every row has the existing schema plus:
- `point: true`;
- `landBorders: [keys]`: land neighbours, which the map cannot give;
- `extraLinks: [keys]` as for other rows;
- `src: {field: source}`, which `tools/zdata.mjs` drops.

Keys are ISO 3166-1 numeric codes as strings (none collides with an existing key). Capitals are GeoNames coordinates (CC BY 4.0).

| key | iso3 | name (`the`) | region · subregion | capital (lat, lon) | land borders · links | island |
|---|---|---|---|---|---|---|
| 020 | AND | Andorra | Europe · Southern Europe | Andorra la Vella (42.5063, 1.5218) | FRA, ESP · — | false |
| 028 | ATG | Antigua and Barbuda | Americas · Caribbean | St. John's (17.1274, −61.8468) | — | true |
| 048 | BHR | Bahrain | Asia · Western Asia | Manama (26.2285, 50.5860) | — · SAU | true |
| 052 | BRB | Barbados | Americas · Caribbean | Bridgetown (13.0975, −59.6167) | — | true |
| 132 | CPV | Cabo Verde | Africa · Western Africa | Praia (14.9330, −23.5133) | — | true |
| 174 | COM | Comoros | Africa · Eastern Africa | Moroni (−11.7172, 43.2473) | — | true |
| 212 | DMA | Dominica | Americas · Caribbean | Roseau (15.3010, −61.3881) | — | true |
| 296 | KIR | Kiribati | Oceania · Micronesia | South Tarawa (1.3290, 172.9790) | — | true |
| 308 | GRD | Grenada | Americas · Caribbean | St. George's (12.0561, −61.7488) | — | true |
| 344 | HKG | Hong Kong | Asia · Eastern Asia | Hong Kong (22.2793, 114.1628) | CHN · MAC | false |
| 438 | LIE | Liechtenstein | Europe · Western Europe | Vaduz (47.1410, 9.5209) | AUT, CHE · — | false |
| 446 | MAC | Macao | Asia · Eastern Asia | Macao (22.1987, 113.5439) | CHN · HKG | false |
| 462 | MDV | Maldives (the) | Asia · Southern Asia | Malé (4.1755, 73.5093) | — | true |
| 470 | MLT | Malta | Europe · Southern Europe | Valletta (35.8989, 14.5146) | — | true |
| 480 | MUS | Mauritius | Africa · Eastern Africa | Port Louis (−20.1609, 57.5012) | — | true |
| 492 | MCO | Monaco | Europe · Western Europe | Monaco (43.7384, 7.4246) | FRA · — | false |
| 583 | FSM | Micronesia | Oceania · Micronesia | Palikir (6.9248, 158.1611) | — | true |
| 584 | MHL | Marshall Islands (the) | Oceania · Micronesia | Majuro (7.0897, 171.3803) | — | true |
| 659 | KNA | Saint Kitts and Nevis | Americas · Caribbean | Basseterre (17.3026, −62.7177) | — | true |
| 662 | LCA | Saint Lucia | Americas · Caribbean | Castries (14.0101, −60.9875) | — | true |
| 670 | VCT | Saint Vincent and the Grenadines | Americas · Caribbean | Kingstown (13.1600, −61.2248) | — | true |
| 674 | SMR | San Marino | Europe · Southern Europe | San Marino (43.9356, 12.4473) | ITA · — | false |
| 678 | STP | São Tomé and Príncipe | Africa · Middle Africa | São Tomé (0.3365, 6.7273) | — | true |
| 690 | SYC | Seychelles | Africa · Eastern Africa | Victoria (−4.6191, 55.4513) | — | true |
| 702 | SGP | Singapore | Asia · South-eastern Asia | Singapore (1.2903, 103.8520) | — · MYS | true |
| 776 | TON | Tonga | Oceania · Polynesia | Nuku'alofa (−21.1394, −175.2049) | — | true |
| 882 | WSM | Samoa | Oceania · Polynesia | Apia (−13.8333, −171.7667) | — | true |

`THE_ISO3` gains MDV ("the Maldives") and MHL ("the Marshall Islands"), whose names are plurals like the Bahamas and the Philippines. Comoros and Seychelles take no article, as in UN usage.

| iso3 | pop (2025) | areaKm2 | urbanPct | gdpPcUsd | govIndex | healthIndex | milIndex | gunsPer100 † | airPaxM | annual T °C ‡ |
|---|---|---|---|---|---|---|---|---|---|---|
| AND | 82,904 | 470 | 88.9 | 54,300 | 0.82 | 0.66 | 0.05 | 30 | 0 | 11.1 |
| ATG | 94,209 | 440 | 24.3 | 24,800 | 0.59 | 0.60 | 0.10 | 6.1 | 1.1 | 27.0 |
| BHR | 1,600,366 | 800 | 100 | 30,600 | 0.56 | 0.60 | 0.45 | 4.5 | 8.2 | 27.5 |
| BRB | 282,623 | 430 | 59.7 | 28,400 | 0.62 | 0.60 | 0.15 | 7.9 | 2.2 | 27.5 |
| CPV | 527,326 | 4,030 | 77.6 | 5,800 | 0.61 | 0.50 | 0.12 | 5.0 | 2.6 | 24.2 |
| COM | 882,847 | 1,861 | 33.9 | 2,060 | 0.20 | 0.30 | 0.10 | 0.8 | 0.3 | 25.1 |
| DMA | 65,871 | 750 | 74.0 | 11,000 | 0.50 | 0.32 | 0.05 | 4.0 | 0.15 | 26.4 |
| KIR | 136,488 | 810 | 63.4 | 2,560 | 0.40 | 0.30 | 0.03 | 0.5 | 0.06 | 28.5 |
| GRD | 117,303 | 340 | 36.7 | 12,100 | 0.50 | 0.50 | 0.08 | 5.0 | 0.5 | 26.6 |
| HKG | 7,498,900 | 1,110 | 100 | 57,000 | 0.85 | 0.88 § | 0.35 | 0.4 | 39.5 | 23.2 |
| LIE | 41,024 | 160 | 14.6 | 220,000 | 0.85 | 0.85 § | 0.05 | 20 | 0 | 9.1 |
| MAC | 685,900 | 33 | 100 | 75,900 | 0.75 | 0.85 § | 0.20 | 0.5 | 5.15 | 23.4 |
| MDV | 529,676 | 300 | 42.5 | 14,600 | 0.40 | 0.41 | 0.15 | 1.3 | 5.0 | 29.7 |
| MLT | 579,704 | 320 | 95.7 | 47,900 | 0.65 | 0.85 | 0.20 | 28.3 | 7.8 | 20.1 |
| MUS | 1,243,741 | 2,010 | 39.0 | 13,000 | 0.70 | 0.48 | 0.15 | 3.5 | 3.6 | 22.6 |
| MCO | 38,341 | 2.1 | 100 | 288,000 | 0.85 | 0.85 | 0.10 | 19 | 0 | 14.4 |
| FSM | 113,683 | 700 | 22.5 | 4,410 | 0.45 | 0.30 | 0.03 | 0.4 | 0.1 | 26.9 |
| MHL | 36,282 | 180 | 79.1 | 8,490 | 0.40 | 0.40 | 0.03 | 0.5 | 0.06 | 27.9 |
| KNA | 46,922 | 260 | 31.9 | 25,200 | 0.63 | 0.66 | 0.08 | 4.5 | 0.5 | 26.8 |
| LCA | 180,149 | 620 | 29.1 | 14,700 | 0.55 | 0.60 | 0.08 | 4.8 | 0.9 | 26.8 |
| VCT | 99,924 | 390 | 48.0 | 12,600 | 0.52 | 0.50 | 0.08 | 6.0 | 0.25 | 26.4 |
| SMR | 34,109 | 60 | 97.2 | 59,900 | 0.70 | 0.60 | 0.05 | 30 | 0 | 11.0 |
| STP | 240,254 | 960 | 69.2 | 4,080 | 0.30 | 0.40 | 0.08 | 1.0 | 0.15 | 25.3 |
| SYC | 122,730 | 460 | 45.5 | 19,400 | 0.65 | 0.56 | 0.10 | 3.5 | 1.0 | 26.6 |
| SGP | 6,111,175 | 728 | 100 | 98,800 | 0.93 | 0.90 | 0.60 | 0.3 | 58.9 | 27.7 |
| TON | 103,742 | 750 | 21.2 | 6,550 | 0.45 | 0.40 | 0.08 | 2.1 | 0.2 | 24.4 |
| WSM | 219,306 | 2,840 | 17.5 | 5,870 | 0.51 | 0.38 | 0.05 | 1.3 | 0.4 | 27.3 |

- † **Guns** are the designer's placeholders. D replaces each with the Small Arms Survey 2017 civilian-firearms annex estimate per 100 people (the source of the existing rows) and records the change. They move G (civilian firepower) only modestly.
- ‡ The annual mean of `data/climate.json` (§11.5.6). `tempC` is set to it: the engine uses `tMonthly`, and `tempC` is only a fallback.
- § No UHC value. Judged from comparable systems: Hong Kong and Macao like Singapore and Japan, Liechtenstein like Switzerland.
- **Sources** (D records them in each row's `src`):
  - pop: World Bank WDI SP.POP.TOTL 2025 (CC BY 4.0);
  - areaKm2: WDI AG.SRF.TOTL.K2 2023, except Monaco (2.1 km², CIA World Factbook, public domain: WDI lists 75);
  - urbanPct: WDI SP.URB.TOTL.IN.ZS 2025;
  - gdpPcUsd: WDI NY.GDP.PCAP.CD, latest (unused by the engine);
  - govIndex: WGI Government Effectiveness 2025, the governance score GOV_WGI_GE.SC, quantile-mapped onto the distribution of the 175 existing rows' govIndex (the existing rows track it with ρ 0.96);
  - healthIndex: the UHC service coverage index 2021 (WHO / World Bank SH.UHC.SRVS.CV.XD), quantile-mapped the same way (ρ 0.91 with the existing rows);
  - milIndex: the designer's judgment on the existing scale (Iceland 0.10, Vanuatu 0.08, Luxembourg 0.25, Cyprus 0.35). Singapore 0.6, a large conscript force for its size; Bahrain 0.45, the Bahrain Defence Force; Hong Kong 0.35, a large police force with a garrison but no forces of its own; the rest 0.03–0.20, police or small defence forces (most of these countries have no army);
  - airPaxM: the sum of the country's airports (§11.5.3).
- **Pop changes** affect no parent: the existing China, Malaysia and Saudi Arabia rows already exclude Hong Kong, Macao, Singapore and Bahrain. W0 rises by 21.7 million, to 8.129 billion.

#### 11.5.3 Airports (D: `data/airports.json`)

- **Re-keyed** (unchanged otherwise): SIN `458` → `702`, HKG `156` → `344`, BAH `682` → `048`.
- **Parents' `airPaxM` lose them:** Malaysia 147 → 88.1, China 1,300 → 1,260.5, Saudi Arabia 120 → 111.8. That moves their daily international departures D_i accordingly (Malaysia's falls by 40%), and Singapore, Hong Kong and Bahrain fly on their own.
- **New rows:** 2023 total passengers in millions, from each operator's or national statistics office's report. D cites each in a `src` field, which ZDATA drops, and replaces a figure that differs by more than 20%.

| iata | name | city | key | lat, lon | paxM |
|---|---|---|---|---|---|
| MFM | Macau International | Macao | 446 | 22.1496, 113.5916 | 5.15 |
| MLA | Malta International | Valletta | 470 | 35.8575, 14.4775 | 7.8 |
| MLE | Velana International | Malé | 462 | 4.1918, 73.5291 | 5.0 |
| MRU | Sir Seewoosagur Ramgoolam International | Port Louis | 480 | −20.4302, 57.6836 | 3.6 |
| SID | Amílcar Cabral International | Sal | 132 | 16.7414, −22.9494 | 1.6 |
| RAI | Nelson Mandela International | Praia | 132 | 14.9245, −23.4935 | 1.0 |
| HAH | Prince Said Ibrahim International | Moroni | 174 | −11.5337, 43.2719 | 0.3 |
| SEZ | Seychelles International | Victoria | 690 | −4.6743, 55.5218 | 1.0 |
| TMS | São Tomé International | São Tomé | 678 | 0.3782, 6.7121 | 0.15 |
| BGI | Grantley Adams International | Bridgetown | 052 | 13.0746, −59.4925 | 2.2 |
| UVF | Hewanorra International | Vieux Fort | 662 | 13.7332, −60.9526 | 0.9 |
| GND | Maurice Bishop International | St. George's | 308 | 12.0042, −61.7862 | 0.5 |
| SVD | Argyle International | Kingstown | 670 | 13.1567, −61.1499 | 0.25 |
| ANU | V. C. Bird International | St. John's | 028 | 17.1367, −61.7927 | 1.1 |
| DOM | Douglas–Charles | Marigot | 212 | 15.5470, −61.3000 | 0.15 |
| SKB | Robert L. Bradshaw International | Basseterre | 659 | 17.3112, −62.7187 | 0.5 |
| APW | Faleolo International | Apia | 882 | −13.8300, −172.0083 | 0.4 |
| TBU | Fuaʻamotu International | Nuku'alofa | 776 | −21.2412, −175.1496 | 0.2 |
| TRW | Bonriki International | South Tarawa | 296 | 1.3816, 173.1471 | 0.06 |
| PNI | Pohnpei International | Palikir | 583 | 6.9851, 158.2090 | 0.1 |
| MAJ | Marshall Islands International | Majuro | 584 | 7.0648, 171.2720 | 0.06 |

- Andorra, Liechtenstein, Monaco and San Marino have no airport and `airPaxM` 0 (Monaco's heliport is left out). They travel by land only, like Ukraine and Palestine.
- `INTL_SHARE` gains no rows. The area formula gives about 1.0 for every small country, which overstates the international traffic of the Maldives and Cabo Verde by their domestic island flights; accepted.
- The air network grows from 20,070 to 23,861 edges on the shipped data (23,873 on the F4 prototype). Building it still takes about 14 ms. Every point country with `airPaxM > 0` has inbound flights (Kiribati 6 partners, Tonga 26; Singapore 189).

#### 11.5.4 Land borders and fixed links (D: `data/countries.json`, `tools/borders.mjs`)

| Pair | Kind | Class | lenKm (World Factbook) | Why |
|---|---|---|---|---|
| CHN–HKG | land | normal | 33 | Immigration and customs control at every crossing (Lo Wu, Lok Ma Chau, Shenzhen Bay) |
| CHN–MAC | land | normal | 3 | Immigration control (Gongbei, Hengqin) |
| AND–ESP | land | normal | 63 | Andorra is outside Schengen and the EU customs union: customs posts |
| AND–FRA | land | normal | 55 | The same (Pas de la Casa) |
| FRA–MCO | land | **open** | 6 | No border controls (Franco-Monegasque treaties) |
| ITA–SMR | land | **open** | 37 | No border controls (Italy–San Marino treaty, 1939) |
| AUT–LIE | land | **open** | 34 | Schengen |
| CHE–LIE | land | **open** | 41 | Schengen; customs union with Switzerland |
| HKG–MAC | link | — | — | Hong Kong–Zhuhai–Macao Bridge (2018) and ferries |
| MYS–SGP | link | — | — | Johor–Singapore Causeway (1924) and the Second Link (1998) |
| BHR–SAU | link | — | — | King Fahd Causeway (1986) |

**`tools/borders.mjs`** writes the 8 land pairs with the pairs (319 in all). Point pairs are taken from `data/countries.json` `landBorders`, so the tool does not depend on E's zdata change.
- `popA`, `popB`. The point side is the population of the GeoNames places of 15,000+ assigned to the point country (any distance: none of these countries is more than about 50 km across). The other side is the population of the neighbour's places within 50 km of the point country's capital.
- `lenKm` comes from `POINT_BORDERS`, a new curated constant: CIA World Factbook, "Land boundaries", public domain.
- `elev80` is the elevation of the 0.5° cell that holds the point country's capital (`ghcncams_elev.i16`). `terrain` follows the existing formula; with the shipped grid it is 1.0 for all 8 (Andorra's cell is 1,358 m).
- `cls` and `bloc`: the Schengen group already lists LIE, so AUT–LIE and CHE–LIE become open by the existing rule (43 Schengen pairs). A new open group, "Open by agreement", holds FRA–MCO and ITA–SMR. In all there are 53 open pairs (49 before) and 106 open directed edges.
- `about` and `method` describe the point rule. `--check` stays byte-exact.

#### 11.5.5 Couplings: adding small countries changes no existing edge (E)

Measured on the prototype, adding 8 point pairs and 3 links to the package-1/2 land rules shifted every land coupling in the world. The edges were stable, but the normalisers were not:
- `borderScale` (the geometric median of estB/B) moved, because estB = reach·pop/deg changed with the degree of France, China, Spain and others;
- `proxyK` and `zLenNorm` moved with it;
- the Channel Tunnel's link share (reach/deg) fell, because France's degree grew.

The engine therefore uses three rules:
1. **Polygon degree.** For a polygon country, `deg_i` in the reach estimate and in the link share counts only its land and link edges to other polygon countries. For a point country, it counts all its edges.
2. **`borderScale`, `proxyK` and `zLenNorm`** are computed over edges between two polygon countries only. Point edges use them but do not set them.
3. **Point edges** follow the existing rules with those values. A land pair uses the measured B, and the point side is capped at the point country's population, so in practice every person in a small country lives near its border. A link uses reach/deg, and reach is 1 for every point country.

**Result (prototype):**
- All 634 land and link edges between polygon countries are identical to v4: `borderScale` 11.258, `proxyK` 5.378e-3 and `zLenNorm` 0.6914 are unchanged.
- The new per-person bitten shares are:

  | Edge | Share | Reverse |
  |---|---|---|
  | Singapore → Malaysia (link) | 1.0 | 0.31 |
  | Hong Kong → China (land) | 1.0 | 0.0053 |
  | Macao → China (land) | 1.0 | 0.00049 |
  | Hong Kong ↔ Macao (link) | 0.5 | 0.5 |
  | Bahrain → Saudi Arabia (link) | 1.0 | 0.052 |
  | Andorra → France and Spain | 1.0 | — |
  | Monaco → France, Liechtenstein → Austria and Switzerland, San Marino → Italy (open ×2) | 2.0 | — |

- Zombie length factors are 0.25–0.39 (borders of 3–63 km).
- **Known limit:** Hong Kong–Shenzhen and Singapore–Johor are far busier than this proxy (official counts run to hundreds of thousands of crossings a day). As BTS volume pairs they would make Hong Kong and Macao part of China's epidemic within days. That refinement is left to a later package.

#### 11.5.6 Climate (D: `tools/climate/build.mjs`, `data/climate.json`)

- `FOLD` becomes `{GF: "FRA"}`: GeoNames places in HK, MO, SG and BH now count for their own countries.
- A point country never uses the polygon fallback, since it has no polygon. With no usable place, it takes its capital's cell within 3°, else the NCEP R1 reanalysis point at its capital.
- **Prototype:** 26 of the 27 have usable places; Samoa uses its capital (cell 2.7° away). The annual means are in the table above.
- China's, Malaysia's and Saudi Arabia's monthly normals move by at most 0.1 °C.
- `node tools/climate/build.mjs` rebuilds the file, and `validate.mjs` must still pass.

#### 11.5.7 ZDATA version 4 (E: `tools/zdata.mjs`) and `createWorld`

**Order.** Geometry *i* stays country index *i* (0–176). The rows with `point: true` follow, sorted by key, as indices 177–203: AND, ATG, BHR, BRB, CPV, COM, DMA, KIR, GRD, HKG, LIE, MAC, MDV, MLT, MUS, MCO, FSM, MHL, KNA, LCA, VCT, SMR, STP, SYC, SGP, TON, WSM, in the key order of the table in §11.5.2.
- A `point` row whose key has a geometry throws.
- A row with neither a geometry nor `point: true` is still warned about and ignored.

**Steps (changes to §4.1):**
- 3. Point rows get the same fields as other rows, with `shortName = name` and `point: true`; `src` and `landBorders` are dropped.
- 4. A point country's neighbours are its `landBorders`, which must be inhabited keys. They are symmetrised into the other side's list and sorted by index.
- 5. Links: unchanged, and they include point rows' `extraLinks`.
- 6. A point country's centroid is `[capital.lon, capital.lat]`, rounded to 3 decimals.
- 10. The point pairs pass through like any land pair.
- **11 (new).** `sea`, from `data/sea.json` (§11.4.1).
- **12.** Return `{version: 4, topo, countries, airports, borders, closedBorders, sea, builtAt}`. The topo is unchanged: 177 geometries.
- Older ZDATA versions (1, 2 and 3) still load: no point rows, and no sea list.
- **New export** `zdataHash(zdata)`: the sha256 (hex) of `JSON.stringify` of the ZDATA object with `builtAt` left out. The harness stores it in its JSON, and `build.mjs` compares it (§11.10.2).

**`createWorld`:**
- `world.point` is a Uint8Array set from `countries[i].point === true`.
- `world.ruleCount` is the number of inhabited countries that are not point countries: 175.
- A point country must have a capital with a finite lat and lon; it throws otherwise.
- Everything else works on any n. `world.n` is 204, `inhabitedCount` 202 and `ruleCount` 175.

#### 11.5.8 The world-falls rule and every count

- **Rule.** `fell` when world humans are below `WORLD_FELL_HUMANS`·W0, or when the fallen countries **that are not point countries** reach `WORLD_FELL_COUNTRIES`·`ruleCount` (0.5 × 175: 88, as today). `WORLD_FELL_COUNTRIES` is unchanged.
- **Why.** This keeps v4's world-falls threshold on v4's set of countries: a map-coverage rule, not a size rule. Small countries fall fast: they are dense, all urban and have small containment capacity. Counting them would end Sprinter worlds earlier for reasons of map coverage, not dynamics. The roadmap also said to exclude very small countries. The mapped fallen count in the tail runs is 112 by day 730 (F4 111.5; keep ≥ 95), out of 124 fallen countries in all.
- **Counts compared with v4 use the mapped set too** (amendment 14, §11.14), so their meaning and margins do not drift with the small countries:
  - §3.1's first frame ("8–16 countries reached") and `pick-demo` count mapped countries;
  - the Lurker band's "median reached ≥ 120" counts mapped countries (F4: 174 of 175; all countries 196 of 202);
  - the README and the harness report the demo's and the tail's counts as "all · mapped" (F4 demo, fallen by day 120: 101 · 90; v4: 88).
- **Engine.**
  - `history.fallenRule` is the fallen count that the rule uses; `history.fallen` still counts every country.
  - `outcome.summary` gains `countriesFallenRule`, `countriesReachedRule` (reached countries that are not point countries) and `ruleCount`. `countriesFallen` and `countriesReached` count every country, and `inhabited` is 202.
  - `runHeadless` results gain `countriesReachedRule` and `countriesFallenRule`.
  - `fastestFall` is now taken over countries of 1M+ people, like `holdout`, so a 34,000-person San Marino does not take it every run. Singapore, Hong Kong, Bahrain and Mauritius still qualify.
- **Rankings** (U). Every ranking of shares uses the same 1M+ rule: the end card's toughest holdout and fastest fall (engine), and the leaderboard's "Hardest hit" and "Holding out" tabs (app). Tiny dense states (Monaco, San Marino, Andorra, Liechtenstein, Macao) would otherwise crowd the top 8; small polygons such as Iceland leave the board too, consistently with the end card. The board's footer says so (§11.10.1).
- **Words** (U; the same everywhere):

  | Where | Text |
  |---|---|
  | Standfirst | "A fictional zombie virus, simulated across {inhabitedCount} countries." The number is written at runtime into `<span id="standfirst-n">`. |
  | Tile "Countries fallen" | value `{fallenRule} / {ruleCount}`; the strip has `ruleCount` cells and its tick at `ceil(0.5·ruleCount)`; sub-line "{reached} of {inhabitedCount} reached · world falls at {88} of {175}", plus " · {k} small fallen" when k > 0 small countries have fallen. Title attribute: "{fallenRule} of the {175} countries drawn as shapes have fallen; the world falls at {88}. The {27} small countries drawn as dots don't count towards it." |
  | End card subtitle (countries rule) | "Half the countries on the map ({fallenRule} of {ruleCount}) are gone. …" (was "Half the world's nations"). The rest is unchanged, and "still hold out in N countries" counts every standing country. |
  | End card stats | "Countries fallen: {fallenRule} of the {ruleCount} on the map, and {k} of {27} small countries". |
  | Legend | "● Small country (too small to draw)". |
  | Leaderboard footer | "{reached} countries reached · ranking countries of 1M+ people" (Hardest hit); "{untouched} countries untouched · ranking countries of 1M+ people" (Holding out). |
  | Explainer, help | §11.10.2. |

  "Mapped countries" (or "the countries drawn as shapes", "on the map") means the 175; "small countries" the 27 dots. The words "larger countries" appear nowhere in the app or the guide.

#### 11.5.9 Scenario codes

- `PARAM_META` is unchanged (14 entries), so `encode` still writes Z2 and `decode` reads Z1 and Z2. No version bump.
- Point countries have unique iso3 codes, so `Z2-SGP-…` is a valid code. An old engine rejects it (unknown iso3), which is correct.
- As after every package, a code replays on the new engine and its run differs from before.

#### 11.5.10 Prototype evidence (F3; F4 where stated)

- **COVID full-set ranks**, simulated (real): Singapore 23 (9), Hong Kong 4 (10), Macao 24 (6), Malaysia 19 (12), Bahrain 67 (37), Malta 85 (93). F4: the same except Bahrain 65 and Malta 88. Singapore was a top-10 COVID country, but the gravity network gives it only its airport's share of China's traffic; on v4 the merged Malaysia ranked 10 (7).
- **Small countries alone**, on the v4 engine rules, move no band by more than one run in 30:
  - Shambler contained 8 → 7 of 30;
  - Sprinter's fall day 110 → 111;
  - Lurker reaches 195.5 countries (of 202; F4: 196 in all, 174 of the 175 mapped);
  - Revenant HLnc 0.466 → 0.474;
  - New Zealand by day 180: 1 of 10 (1 of 60).
- **Perf** with all of F3 (Node, full history, median of 5): Shambler 101, Sprinter 27, Lurker 135, Revenant 78 ms.

### 11.6 Daily step order (replaces §10.5 where it differs)

1. `day += 1`.
2. Temperature, readiness, behaviour: unchanged.
3. **Policy**, per inhabited country in index order:
   - 0★ denial: the planned announcement or a leak (§11.3.4);
   - 1 detection, then the delay draw;
   - 2 the global alert event;
   - 3–4★ airports and borders on announced triggers;
   - 5★ martial law, forcing the announcement;
   - 6★ collapse, forcing the announcement, then `collapse` and `exodus`;
   - 7 rebuild;
   - 8★ flags with DENYING (set exactly while DETECTED, unannounced and with a planned day).
   - Then cordons★, which need the announcement.
4. **Local dynamics:** unchanged.
5. **Travel**, per source in index order:
   - air: `watch`★ includes denying countries, and still-bitten arrivals are tallied into `_impA` and `_impEdge`;
   - land, then links: unchanged;
   - ★sea, accumulating `seaFlowE` (the exodus share when the source's government is down; edges with share 0 draw nothing).
6. **Status sweep**, each part over the countries in index order and finished before the next starts:
   - arrivals, including by sea; a reinfection of a never-announced country restarts the announcement (and sets DENYING when it plans a delay);
   - zombie-flight notices, plus leaks by flight into countries denying now, including a denial restarted by today's arrivals;
   - ★imported-case checks;
   - cleared and fizzled (a country cleared while denying gets "never admitted", and loses the DENYING bit); fallen (a denying country is forced to announce first), each followed by its `hideout`;
   - `reemerged`, `fear`, `learned`, episode ends: unchanged.
7. **Bookkeeping:** the history rows (★`announced`, `denying`, `fallenRule`), `milestone`, `hiding`, `crossover`, then the outcome check with ★the rule-set count.

Invariants (§2.11) are unchanged in form, plus the DENYING invariant (§11.3.2). Sea moves only E1 and E2, so mass is conserved. In F3, with every preset from Brazil and India, run on to day 730, there were 0 violations. In F4, over 4 presets × Brazil, India and Nigeria × seeds 1–3, there were no negative compartments and no DENYING mismatch.

### 11.7 API changes (exact list for E; D and U read these)

| Item | Change |
|---|---|
| `ZSim.VERSION` | `"3"` |
| `ZSim.CONSTANTS` | New: `ANN_MEAN 20`, `LEAK_BASE 0.02`, `COVERUP_DAYS 21`, `IMPORT_P 0.3`, `IMPORT_PRE 0.3`, `SEA_FERRY_VOL 2000`, `SEA_BOAT_VOL 200`, `SEA_EXODUS 10`. **Moved from literals into `CONSTANTS`** (values unchanged, so P3-0 still holds; checked on the prototype: 24 runs identical): `CROWD_MIN 0.5` and `CROWD_MAX 1.8` (the clamp of the crowding factor `c_i` in `createWorld`; `C_MAX = CROWD_MAX · 1.15`), `ROT_REF_C 15`, `ROT_STEP_C 10` and `ROT_FLOOR_C -10` (`mu = ln2/halfLife · 2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C)`, in local dynamics and in `explain`), `LOCK_RESP_MULT 1.5` (martial law's multiplier on isolation κ and capture σ, in both places). Unchanged: everything else, including `WORLD_FELL_COUNTRIES` 0.5, which now applies to `world.ruleCount`. |
| `ZSim.FLAG` | Adds `DENYING: 16` |
| `ZSim.VIA` | `["none","origin","air","land","link","sea"]` |
| `ZSim.STATUS`, `STATUS_LABEL`, `PARAM_META`, `PRESETS`, `DEMO` | Unchanged. `DEMO` keeps seed 441 if it still meets §3.1 and the preferences (§11.9.4). |
| `ZSim.DEFAULT_PARAMS` | Adds the hidden hooks `denial: true`, `imports: true`, `sea: true` (not in META or codes; `clampParams` makes each `x !== false`) |
| `encode` / `decode` | Unchanged format (Z2 written, Z1 and Z2 read); point countries are valid patient zeros |
| `world` | Adds `point` (Uint8Array), `ruleCount`, `seaFrom`, `seaTo`, `seaKind` (0 ferry, 1 boat), `seaRoute` (index into `zdata.sea`), `seaVol` (persons a day in the edge's direction; 0 on a boat route's undocumented direction), `seaShareE`, `seaExShareE` (§11.4.3). `n` 204, `inhabitedCount` 202 with the shipped data. The other world fields are unchanged, and their values for edges between polygon countries are identical to v4 (§11.5.5). |
| `sim.state` | Adds `announceDay` (Int16Array, -1) |
| `sim.state.flags` / `hist.flags` | Can carry `FLAG.DENYING`, exactly when `status === DETECTED && announceDay < 0 && _annAt ≥ 0` (§11.3.2) |
| `sim.seaFlowE` | Float64Array(seaFrom[n]), cumulative bitten persons per sea edge |
| `sim.history` | Adds `announced`, `denying`, `fallenRule` |
| `sim.flights` records | `mode` may be `"sea"`; every record gains `route` (the sea route index, else -1) |
| `sim.explain(key)` | Adds `announce: {detectDay, announceDay, denying, plannedDay, leak}` |
| `outcome.summary` | Adds `countriesFallenRule`, `countriesReachedRule`, `ruleCount`. `fastestFall` is now over countries of 1M+ people. |
| `runHeadless(...)` result | Adds `countriesReachedRule`, `countriesFallenRule` |
| Events | New: `coverup`, `exodus`. `detected` gains variant texts and `data.imported`, `denied`, `leak`, `forced`, `from`. `arrival` gains `via: "sea"` and `data.route`. `cleared` gains the never-admitted variant (`data.denied`). |
| Private, copied by `clone()` | `_annAt` Int16Array(n), `_orng` Uint32Array(n). Scratch: `_impA`, `_impEdge`. No new per-country state lives outside a top-level typed array. |
| ZDATA | `version: 4`; countries may carry `point: true`; new top-level `sea: [{a, b, kind, name, vol: [ab, ba], portA, portB}]` |
| `tools/zdata.mjs` | New export `zdataHash(zdata)` (§11.5.7) |

### 11.8 Harness additions (`tools/realism.mjs`, D)

The harness stays engine-agnostic and detects each new feature:
- announcements: `!!probe.state.announceDay`;
- sea routes: `!!world.seaFrom`;
- small countries: `!!world.point`;
- hooks: `'denial' in ZSim.DEFAULT_PARAMS`.

Without a feature, its rows print "n/a".

**CLI.**
- `METRICS`, the default list, gains `denial`, `sea`, `islands`, `micro` and `observe`. **`heldout` is not in it.** It is in `HELD_OUT_METRICS = ["heldout"]`, and `ALL_METRICS = [...METRICS, ...HELD_OUT_METRICS]`. Held-out rows run only with:
  - `--heldout` (adds them to whatever else runs);
  - `--only heldout` (`--only` accepts every name in `ALL_METRICS`);
  - `--ladder`.
- `loadReferences` reads the COVID, H1N1 and climate references only. `loadHeldOut` is called only when held-out rows are wanted, so a default run never opens the held-out files (§11.2.1; the guard of test D-6 proves it).
- `--baseline-v4` runs `tools/baseline-v4/sim.js` with `tools/baseline-v4/zdata.json`.
- `--ladder` prints the COVID, H1N1 and held-out rows on four stages:
  1. `--baseline-v4`;
  2. the current engine and ZDATA with `{sea: false, denial: false, imports: false}` ("+ small countries");
  3. `{denial: false, imports: false}` ("+ sea routes");
  4. the current engine as it is ("+ announcements").
  - Stages 3 and 4 must agree on these rows: the instrument has responses off. A difference is a bug.
  - With `--json`, it writes `{stages: [{name, rows}], generatedAt, frozen}`. `frozen` is `{files: {path: sha256}, zdataSha256, simSha256}`: the sha256 of `data/countries.json`, `data/airports.json`, `data/borders.json`, `data/climate.json`, `data/sea.json`, `data/countries-110m.json` and the four arrival references, and of the ZDATA (`zdataHash`) and `src/sim.js` measured.
- `--compare before.json after.json` gives Δ for every row both files have; arrival rows get the two-stage paired interval (§11.2.5). Held-out rows are shown only with `--heldout`.
- Every JSON the harness writes records `engine.simSha256` (the sha256 of the engine file's bytes), `engine.zdataSha256` (`zdataHash` of the ZDATA used) and `options.heldout` (whether held-out rows were computed).
- Counts scale with `--seeds` through `cap()` as today. The island rows use fixed seed counts, because they mirror §7 tests.

**Rows.** "map" and "full" are the sets of §11.2.5. Every arrival-order row stores `keys`, `sim`, `simSeeds`, `real`, `ci90`, `rhoDist`, `ciDist`, `rhoPax` and `ciPax` in its JSON.

| Row id | Definition | Target |
|---|---|---|
| `covid.rho`, `h1n1.rho` | Map set (unchanged on v4); display `ρ [5–95%] (n)` | ≥ 0.70 |
| `covid.full`, `h1n1.full` | Full set (= map on v4, shown "(= map set)") | ≥ 0.70 |
| `covid.baseDist`, `covid.basePax`, `h1n1.baseDist`, `h1n1.basePax` | Naive baselines on the map set, with intervals | report |
| `covid.rhoMedianDay`, `.rhoPerSeed`, `.top20`, `.reached` | As today, on the map set | report |
| `heldout.sarsMap`, `heldout.sarsFull`, `heldout.sarsHK`, `heldout.mpoxMap`, `heldout.mpoxFull`, `heldout.mpoxNGA` | §11.2.5; only with `--heldout`, `--only heldout` or `--ladder` | **HELD-OUT (report only)**: never PASS or FAIL, not in the pass count, `heldOut: true` |
| `denial.lagGov` | Shambler and Lurker, §7 set: mean days from detection to announcement by govIndex tercile (terciles of the inhabited countries' govIndex), low · mid · high | design check: low > high for both strains |
| `denial.lagRegion` | Shambler: median days from arrival to announcement by region, beside the detection lag | report |
| `denial.causes` | Per run (Shambler), from the `detected` events' data: prompt, after a delay, leak, leak by flight, forced (lockdown, collapse, fallen), flight, imported; plus cleared while never admitted | report |
| `denial.coverups` | `coverup` events per run (median), and the share of delays of 3 days or more that ended in a leak | report |
| `denial.alert` | Median global-alert day for Shambler, Sprinter and Lurker (§7 set) | report |
| `denial.flag` | Over the §7 Shambler set: country-days where the DENYING bit disagrees with its definition (§11.3.2) | data plumbing: 0 |
| `sea.firstBySea` | Shambler and Revenant, §7 set: countries first reached by sea / all first arrivals | report |
| `sea.exodus` | Sprinter and Revenant, §7 set: the share of bitten sea movers who left a state whose government was down (from daily `seaFlowE` increments) | report |
| `sea.reach` | Flights off (empty air list), Revenant, 16 seeds, 365 days: the 12 pairs of §11.4.5, each as reached / reached by sea | report |
| `islands.nz` | Shambler from Brazil, seeds 1–10: New Zealand by day 180, and Paraguay by day 180 | ≤ 2 and ≥ 6 |
| `islands.nz60` | The same, seeds 1–60 | report |
| `islands.origin` | Shambler, `maxDays` 200, 20 seeds: Iceland contained, Nigeria contained | ≥ 10 and ≤ 2 |
| `micro.rule` | `world.ruleCount` · world-falls count · `inhabitedCount` · point count | data plumbing: 175 · 88 · (any) · (any) |
| `micro.ranks` | COVID full set: the simulated and real ranks of SGP, HKG, MAC, BHR, MLT | report |
| `micro.fallen` | Tail runs: small countries fallen by day 730 (median) | report |
| `observe.covid`, `observe.h1n1` | The instrument with `responses: true`, Lax, `cap(20)` seeds, map set: ρ of first arrival · detection · announcement (`detectDay` where there is no `announceDay`) | report |
| `personalities.lurker` | "reached" now counts mapped countries (`countriesReachedRule`, else `countriesReached` on older engines) | unchanged: reached ≥ 120, contained ≤ 25% |
| `demo.frame`, `demo.fallen120` | The first frame's "countries reached" counts mapped countries; `demo.fallen120` is shown as all · mapped (the target, ≥ 6, applies to all) | unchanged |
| `tail.fallenN` | Shown as all fallen · fallen mapped countries (the rule set) | keep the mapped count ≥ 95 (display, as before) |
| `waves.*` | Unchanged | report only (decided, §11.12) |

The harness now has 29 rows with a PASS or FAIL target: the 22 of package 2, plus `covid.full`, `h1n1.full`, `denial.lagGov`, `denial.flag`, `islands.nz`, `islands.origin` and `micro.rule`. A row with two checks passes only when both hold.

**The guard** (`tools/heldout-guard.mjs`, D). A module for `node --import`: it wraps `fs.readFileSync`, `fs.readFile`, `fs.promises.readFile`, `fs.openSync`, `fs.open` and `fs.createReadStream` so that any path matching `/data[\\/]reference[\\/](sars-2003|mpox-2022)/` throws `Error("heldout-guard: <path> is a held-out reference")`, then calls `module.syncBuiltinESMExports()` so later ESM imports of `node:fs` see the wrapped functions. It exports nothing. Usage: `node --import ./tools/heldout-guard.mjs tools/calibrate.mjs --quick`. *Final review (issue 1):* the guard resolves each path (against the working directory, then through symbolic links) before matching, and also refuses the harness outputs that store held-out rows (`tools/realism-v4-full.json`, `tools/heldout-ladder.json`, `tools/realism-v<N>.json` for N ≥ 5, which then throw `"… holds held-out rows"`) and any `.json`, `.html` or `.htm` file whose bytes carry `"heldOut": true`. Test D-6f covers a `..` path, a symbolic link, a copy of a held-out row, the harness outputs and the built page.

**Files.**
- `tools/realism-v4-full.json`: `--baseline-v4 --heldout --seeds 40`, every metric. It is the "before" of package 3, written first.
- `tools/realism-v5.json`: the calibrated engine, `--heldout --seeds 40`.
- `tools/heldout-ladder.json`: `--ladder --json`.

`test/realism.test.mjs` adds tests D-6 to D-8 (§11.11).

### 11.9 Calibration (E, with D's harness)

#### 11.9.1 Result on the prototype, one part at a time (§7 set; † fall-based, as in §10)

| Configuration | Shambler contained · HLnc | Sprinter fell · day † · HL | Lurker reached · contained | Revenant fell † · HLnc | NZ by 180 · Iceland | Tail: Brazil · world · big fallen · fallen (mapped) | Demo fall day |
|---|---|---|---|---|---|---|---|
| v4 | 8/30 · 0.784 | 30/30 · 110 · 0.353 | 174 · 0 | 28/30 · 0.466 | 0/10 · 16/20 | 1.93% · 29.1% · 2.40% · 110.5 | 106 |
| + small countries | 7/30 · 0.778 | 30/30 · 111 · 0.359 | 195.5 · 0 | 27/30 · 0.474 | 1/10 · 16/20 | 1.93% · 29.0% · 2.40% · 121.5 (111) | 110 |
| + sea routes | 5/30 · 0.779 | 30/30 · 109 · 0.355 | 195.5 · 0 | 27/30 · 0.471 | 1/10 · 16/20 | 1.93% · 28.7% · 2.36% · 124 (111.5) | 111 |
| + announcements and imports (F3) | 6/30 · 0.777 | 30/30 · 106 · 0.364 | 196 · 0 | 27/30 · 0.466 | 0/10 · 17/20 | 1.93% · 28.6% · 2.41% · 124 (112) | 106 |
| **Final design (F4)** | **6/30 · 0.777** | **30/30 · 106 · 0.363** | **196 (174 mapped) · 0** | **27/30 · 0.466** | **0/10 · 17/20** | **1.93% · 28.7% · 2.41% · 124 (111.5)** | **106** |
| On the v4 data, F4's sea list only | 8/30 · 0.779 | 30/30 · 108 · 0.356 | 174 · 0 | 28/30 · 0.469 | 0/10 · 15/20 | — | 105 |
| On the v4 data, sea only | 8/30 · 0.782 | 30/30 · 107 · 0.359 | 174 · 0 | 28/30 · 0.467 | 0/10 · 15/20 | 1.93% · 29.0% · 2.37% · 111.5 | 104 |
| On the v4 data, delays only | 7/30 · 0.782 | 30/30 · 106.5 · 0.360 | 174 · 0 | 28/30 · 0.464 | 0/10 · 16/20 | 1.93% · 29.1% · 2.32% · 111 | 103 |
| On the v4 data, imports only | 7/30 · 0.783 | 30/30 · 110 · 0.353 | 174 · 0 | 28/30 · 0.472 | 0/10 · 16/20 | 1.93% · 29.1% · 2.40% · 110.5 | 106 |
| Bands | ≥ 10%, fell ≤ 10% · ≥ 0.65 | ≥ 60% · ≤ 220 | ≥ 120 · ≤ 25% | ≥ 40% · ≤ 0.5 | ≤ 2 · ≥ 10 | 1–5% · 20–35% · 1–5% · keep ≥ 95 | 100–130 |

**Over 200 more runs** (seeds 7–46 × 5 patient zeros), F3 and F4 against v4:

| Strain | F3 | F4 | v4 |
|---|---|---|---|
| Shambler | contained 23.0%, HLnc 0.781 | 23.5%, 0.779 | 28.0%, 0.781 |
| Sprinter | fell 98.5% on day 105 | 98.5%, day 105 | 98.5%, day 110 |
| Lurker | contained 1.0% | 1.0% | 1.5% |
| Revenant | fell 86.0%, HLnc 0.471 | 86.5%, 0.470 | 88.0%, 0.471 |

**Islands:** New Zealand by day 180 in 1 of 60 runs (v4 1/60; F4 1/60); Iceland contained 49/60 (v4 43/60; F4 49/60).

**Other tests and targets, F3 (F4 within 0.004 on every lever):**
- §7 test 8 (levers): military ×0.5 → ×2 gives humans left 0.662 → 0.982 (F4 0.978); Lax → Fortress 0.769 → 0.808 (F4 0.768 → 0.809); surveillance ×4 contains as many as ×0.25.
- DMZ 0/16 (North Korea reached in 5); India → China, flights off, 0/16. F4 the same.
- Climate: CHN, MYS and SAU move by ≤ 0.1 °C. Bitten after a ~1000 km flight: unchanged law.
- US land ratio: 3.94 (the polygon couplings are identical).

**No constant changed in calibration.** The design values pass everything, so the smallest change is none. No preset value changed either. The review's changes (F4) were checked on the same set and pass everything too.

#### 11.9.2 Tunable constants, effects and sensitivity

These were measured with all of F3 on, before the coupling isolation of §11.5.5 (which moved no band by more than one run in 30); each varies one value from F3. The new constants are tuned in this order and only these; existing constants and presets stay.

| Constant | Raising it… | Sensitivity (Shambler contained · HLnc; Sprinter day; Revenant HLnc; demo fall day; other) |
|---|---|---|
| `ANN_MEAN` (20) | Later announcements: later alert and closures, slightly more spread | 10: 6/30 · 0.777; 107; 0.474; 103; leaks 12%, low-tercile lag 4.5 d, alert day 16.5. 30: 6/30 · 0.780; 106; 0.468; 107; leaks 32%, lag 9.4 d. 40: 6/30 · 0.777; 106.5; 0.463; 110; leaks 39%, lag 10.5 d; NZ 1/10. |
| `LEAK_BASE` (0.02) | Shorter cover-ups, more leak stories | 0.005: 7/30 · 0.778; 107; 0.469; 109; leaks 8%, lag 9.3 d. 0.05: 6/30 · 0.778; 107; 0.466; 105; leaks 47%, lag 5.5 d. |
| `IMPORT_P` (0.3) | Earlier detection where health is good; a little more containment | 0.1: 6/30 · 0.779; 107; 0.467; 7 imported per run; detection lag 12 d. 0.6: 5/30 · 0.779; 107; 0.474; 32 imported per run; lag 7 d. |
| `IMPORT_PRE` (0.3) | Imports caught before the alert | Not swept. It acts only before the alert, so it is weaker than `IMPORT_P`. |
| `SEA_FERRY_VOL`, `SEA_BOAT_VOL` (2,000 and 200) | More sea arrivals on the routes without a published count (21 ferries after the final review, 22 before; the two Comoros boat routes); `SEA_BOAT_VOL` also sets the exodus floor | ×3 both (F3, every route flat): 7/30 · 0.778; 106; 0.473; Iceland 17/20. Sourced `vol` values are data, not knobs: they are never tuned. |
| `SEA_EXODUS` (10) | Bigger boat exodus from collapsed states | 30: 6/30 · 0.780; 106.5; 0.469. |
| `COVERUP_DAYS` (21) | Fewer `coverup` dispatches; no effect on dynamics | 3 → about 60 per run; 21 → 3–6 |

**If a check fails** (none did in the prototype):
1. **Shambler contained < 10%:** lower the flat stand-ins `SEA_FERRY_VOL` and `SEA_BOAT_VOL` (sourced volumes are data and are never tuned), then `ANN_MEAN` (not below 10).
2. **Revenant HLnc > 0.5:** lower `IMPORT_P` (imports and small countries both raise it slightly).
3. **The demo falls before day 100:** lower `ANN_MEAN`, or re-pick the seed (§11.9.4).
4. **New Zealand by day 180 > 2 of 10:** no sea knob applies (no route touches it). Report to the designer, since the cause would be the small countries' air links.
5. **Iceland contained < 10 of 20:** lower the flat stand-ins, as in item 1.
6. **COVID or H1N1 full set < 0.70:** report it. Do not tune: the full set is new, and dropping or reshaping small countries to raise it would be fitting the reference. The package then ships with the failure documented in the README and the guide (the row shows FAIL), and the decision goes to the user. That is the one acceptance criterion a builder may not fix.
7. **The held-out rows** play no part in any of this (§11.2.1).

Record each change, with its reason and the `--compare` rows, in the comment at the top of `src/sim.js` and in the README.

#### 11.9.3 Acceptance

1. Every §7 test, with the bands unchanged.
2. Every package-1 and package-2 target:
   - COVID and H1N1 ρ ≥ 0.70 on the map sets and the full sets (a full-set failure is handled by §11.9.2 item 6);
   - DMZ ≤ 2/16 and India → China ≤ 2/16;
   - Russia and Canada annual mean > 0 °C;
   - bitten after about 1000 km < 1%;
   - the tail targets, with the rule-set fallen count kept ≥ 95;
   - the US land ratio 1.97–7.88.
3. The new targets: `denial.lagGov`, `denial.flag`, `islands.nz`, `islands.origin`, `micro.rule`.
4. P3-0: identity with v4 when the hooks are off.
5. The demo: the §3.1 first frame and a fall within days 100–130.
6. Perf < 250 ms; page < 2 MB.
7. The held-out rows reported at every stage of the ladder. They have no criterion.
8. The shipped page's `window.ZREALISM.stale` is `false`: its scores were measured on the shipped engine and ZDATA (§11.10.2).
9. Held-out hygiene: test D-6 passes (the guard, the data hashes) and the exposure log covers every file that holds held-out rows.

**Thin margins**, to check first after any change:
- Revenant HLnc ≤ 0.5: 0.466 on the §7 set, 0.471 over 200 runs;
- Shambler containment ≥ 10%: 20% on the §7 set, 23% over 200 runs;
- the demo's fall day: 106, and delays alone gave 103;
- New Zealand by day 180: 0/10, 1/60.
- H1N1 ρ now has more margin (0.735, was 0.712).

#### 11.9.4 Demo

- Seed 441 on F3 still meets §3.1 and the preferences. Its day-20 frame has 16 countries reached in 4 regions, 12 detected, and air arrivals on 4 continents outside South America (India, Thailand, China, Ethiopia, Russia and the United States); 100 countries have fallen by day 120, and it falls on day 106. Thailand still gets a zombie flight on day 15.
- **F4:** the same frame (16 reached, all 16 of them mapped countries; 12 detected); 101 · 90 fallen by day 120 (all · mapped); it falls on day 106.
- `pick-demo` now ranks seeds 27, 337 and 206 above it (F3: 464 of seeds 1–500 meet §3.1, 419 the preferences).
- **Keep 441** if the built engine confirms it, to avoid churn in the smoke tests and the README. Re-pick with `tools/pick-demo.mjs` only if it fails, and update §3.1, the sim.js header and the smoke texts then.
- `pick-demo` counts **mapped** countries in "8–16 countries reached" (§11.5.8), so a small country reached early neither helps nor breaks the frame; the dots are tinted all the same. Seed 441's frame sits on the upper bound (16), as it did on v4. Small countries reached early no longer count, but a change to their data can still change which mapped countries are reached, so the frame is re-checked once D's data lands.
- `node tools/pick-demo.mjs 3` scans seeds 1–3 only; test D-6 uses it.
- **Built engine, shipped data: seed 441 kept.** It meets §3.1 and the preferences: at day 20, 16 mapped countries reached (no small country) in 4 regions, 12 detected, 2 air arrivals in the last 3 days, 7 arcs, air arrivals on 4 continents outside South America (zombie flights into India on day 14, Thailand 15, China 16, Algeria 17, Russia 19 and the United States 20; crews hold those into the United States on day 18 and Mexico and Spain on day 19); Brazil confirms its cases on day 13 "after 8 days of denial", the day its martial law forces the announcement; 98 · 88 fallen by day 120 (all · mapped); the world falls on day 103. `pick-demo` (seeds 1–500, under the guard): 463 seeds meet §3.1 and 416 the preferences; it ranks seeds 92 (falls day 108), 27 (118), 90, 150, 200, 206, 337 and 430 above 441. Thailand's zombie flight moves from day 17 to day 15, and the first zombie flight is now India's (day 14), so the smoke test's demo texts change (U).

#### 11.9.5 Result on the shipped data (built engine)

The calibration ran on the built engine with D's frozen data (204 countries, 27 point; 319 border pairs; 41 sea routes), on the harness's default metric list and every tool under `tools/heldout-guard.mjs`; no held-out row was computed or read until it was frozen. **No constant and no preset value changed**: everything passes as built, so the smallest change was none. The only integration fix was in `tools/zdata.mjs`: airport rows' `src` (provenance) is now dropped from ZDATA, as §11.15 says (5 KB; no engine effect).

| Check | v4 | Built (final) | Band or target |
|---|---|---|---|
| Shambler contained · humans left, non-contained (§7 set; 200 more runs) | 8/30 · 0.784 (28.0% · 0.781) | 7/30 · 0.780 (23.5% · 0.780) | ≥ 10%, fell ≤ 10% · ≥ 0.65 |
| Sprinter fell · median fall day · humans left | 30/30 · 110 · 0.353 (98.5%, day 110) | 30/30 · 106.5 · 0.363 (98.5%, day 106) | ≥ 60% · ≤ 220 |
| Lurker mapped reached · contained | 174 · 0 (1.5%) | 174 (196 of 202 in all) · 0 (1.0%) | ≥ 120 · ≤ 25% |
| Revenant fell · humans left, non-contained | 28/30 · 0.466 (88.0% · 0.471) | 27/30 · 0.466 (86.5% · 0.471) | ≥ 40% · ≤ 0.5 |
| New Zealand by day 180 (seeds 1–10; 1–60) · Paraguay | 0/10 (1/60) · 10/10 | 1/10 (1/60) · 10/10 | ≤ 2 · ≥ 6 |
| Iceland contained (seeds 1–20; 1–60) · Nigeria | 16/20 (43/60) · 1/20 | 17/20 (49/60) · 1/20 | ≥ 10 · ≤ 2 |
| KOR → PRK overland · India → China, flights off | 0/16 · 0/16 | 0/16 · 0/16 | ≤ 2/16 |
| Levers: military ×0.5 → ×2 · Lax → Fortress (humans left) | 0.67 → 0.98 · 0.77 → 0.81 | 0.663 → 0.981 · 0.766 → 0.803 | — |
| Tail: Brazil · world · fallen 50M+ · countries fallen (all · mapped) | 1.93% · 29.1% · 2.40% · 110.5 | 1.93% · 28.7% · 2.38% · 126.5 · 112 | 1–5% · 20–35% · 1–5% · mapped ≥ 95 |
| COVID ρ map · full; H1N1 ρ map · full | 0.739 · = map; 0.712 · = map | 0.750 · 0.741; 0.733 · 0.752 | ≥ 0.70 each |
| Climate · still bitten after ~1000 km · US land ratio | 1.16 °C · 0.43% · 3.94 | 1.17 °C · 0.41% · 3.94 | Russia, Canada > 0 °C · < 1% · 1.97–7.88 |
| `denial.lagGov` (Shambler; Lurker) · `denial.flag` | n/a | 7.0 · 2.9 · 1.4; 8.5 · 5.1 · 2.7 · 0 of 3.87M country-days | low > high · 0 |
| `micro.rule` | n/a | 175 · 88 · 202 · 27 | 175 · 88 |
| Demo seed 441: frame · fallen by day 120 · end | met · 88 · day 106 | met (16 mapped, 12 detected) · 98 · 88 · day 103 | days 100–130 |
| Perf (730 days, full history): Shambler, Sprinter, Lurker, Revenant | 89.8, 26.2, 116.8, 70.9 ms | 97.7, 26.9, 130.9, 72.4 ms | < 250 ms |

Harness: 29 of 29 rows with a target pass (`tools/realism-v5.json`; on v4, 26 of 29, the other three n/a). The F4 prototype's numbers (§11.9.1) are reproduced within one run in 30 (New Zealand 0 → 1 of 10, Shambler contained 6 → 7) and the demo's fall day within 3 days (106 → 103): the shipped data differ from the prototype's in the small countries' gun figures (Small Arms Survey 2017), Praia's airport (1.0 → 0.67 million), two sea volumes (Singapore–Batam 4,000 → 6,000 a day, Haiti → Jamaica 1 → 0.5) and the capitals' coordinates. Thin margins: Revenant's humans left (0.469, 0.471 over 200 runs; ≤ 0.5), New Zealand (1 of 10; ≤ 2), the demo's fall day (103; ≥ 100).

*Final review (8 October 2026).* The table is on the corrected data: BHS–USA now carries Baleària's published 2023 count (167 a day each way) instead of the flat 2,000 (§11.4.2), five unverified sea volumes carry `estimate: true` (no ZDATA change), and `seedOutbreak` no longer forces a bite where S < 1 or leaves a stale planned announcement (API only; with the old sea volume every non-perf harness row is identical). The default list, run again under the guard, passes 29 of 29; against the calibration's numbers only small rows moved (Revenant humans left 0.469 → 0.466, H1N1 0.732 → 0.733, first arrivals by sea for Revenant 0.55% → 0.58%, second waves 2 in 8,257 → 2 in 8,266). The 200 extra runs per strain (Shambler contained 23.5%, Sprinter 98.5% on day 106, Lurker contained 1.0%, Revenant 0.471), Iceland's 49 of 60 and the demo (day 103) are unchanged. No constant or preset changed. The engine and its ZDATA are frozen in `tools/baseline-v5/` (§11.13).

### 11.10 UI hooks (U)

Every new read is guarded, so the page still works on the v4 engine and ZDATA v3. Examples: `world.point ? world.point[i] : 0`, `x.announce || null`, `world.seaFrom || null`, `ZSim.FLAG.DENYING || 0`, `window.ZREALISM || null`.

#### 11.10.1 Map, panel, feed and counts

**Dots for point countries.**
- `map.features[i]` exists only for i < 177. For `world.countries[i].point === true`, draw a `circle.country.point` in a new group `g.points`, placed after the overlays and before the airports and the patient-zero marker.
- **Size:** radius 2.5 px (1M+ people) or 2 px (under 1M), × `map.ptK` = clamp(map.w/1000·√zoom, 0.8, 1.4). A 1 px `--surface` stroke separates the dot from the land under it. Dots are drawn by population, descending, so the smaller dot lies on top.
- **Position.** At the world view each centre is clamped into the plate, to [r + 1, w − r − 1] × [r + 1, h − r − 1]. Samoa's projected centre is at x = 1,003 on a 1,000 px plate and 1,443 on a 1,440 px one; it moves 6–7 px. In a region view, dots outside the plate are hidden by the map's clip, like the polygons. There is no other displacement: dots that nearly coincide overlap (Hong Kong and Macao are 1.7 px apart at 1,000 px; the Lesser Antilles 2.5–5 px), and the region views separate them.
- **Pointer.** One delegated handler on `#map` serves hover, click and tap. Dots have `pointer-events: none`, and no hit circles are stacked on the map. For a pointer at (x, y) in plate pixels:
  1. among the dots whose centre is within their drawn radius r of the pointer, the nearest centre wins;
  2. otherwise the polygon under the pointer wins (the event's target path, as today);
  3. otherwise (sea or plate background) the nearest dot centre within 8 CSS px wins;
  4. otherwise nothing.
  - Measured with the app's projection (Equal Earth rotated −11°, fitted as `fitTarget('world')` does): at 1,000 px, Bahrain's dot covers 14% of Qatar's polygon, and Liechtenstein's and Monaco's cover 19% of Switzerland's (12% and 18% at 1,440 px). Every polygon's centroid picks that polygon at 1,000 and 1,440 px, and every dot's exact centre picks that dot at every width.
  - The reviewed rule (dots win within r + 2 px, radii 3 and 2.5 px) handed 75% of Qatar to Bahrain at 1,000 px and sent Qatar's, Switzerland's and Italy's centroids to dots. That is why the radii are smaller and rule 1 uses the drawn radius.
  - Keyboard and screen-reader users reach every dot through the table, search and `#pz-select`, as for polygons.
- **Classes** as for paths: stage classes (`st-0`…`st-5`, `cleared`), and `hum-0`…`hum-5` in the humans map mode (`updateMapClasses` gives a dot the same classes as a path). Overlays become rings:
  - `.is-hidden`: a dotted (`1 2`) `--ink-2` ring at r + 2;
  - `.is-denying`: a dash-dot (`4 2 1 2`) `--zombie-text` ring at r + 2;
  - `.is-collapsed`: a 1.5 px `--st-5` stroke;
  - sealed borders: a dashed `--ink` ring at r + 4;
  - grounded flights: the airport slash glyph over the dot;
  - `.selected`: a 2 px `--ink` ring at r + 3.
- Airports of point countries get no airport glyph: the dot stands for them. Flight arcs still start and end at the airport coordinates.
- Tooltip, panel, table, search, `#pz-select` and region chips work as for other countries. The leaderboard follows the 1M+ rule (§11.5.8).
- **Region chips.** `REGION_BOX.oceania` widens to `[[110, -48], [190, 12]]`: east to 170° W, past the antimeridian, and north to 12° N. Kiribati, the Marshall Islands, Micronesia, Samoa and Tonga are then inside it. The projection's cut lies at 169° W, so the box is contiguous on the plate.

**Denying.**
- The chip `chip--denying` reads "Denying". It shows wherever the status chip shows (panel, tooltip, table Status column) when `flags & FLAG.DENYING`. It replaces "Outbreak" on those days. The flag holds only while the country is DETECTED and unannounced (§11.3.2), so a cleared or fallen country never shows it.
- On the map, `.is-denying` is a dash-dot outline (`stroke-dasharray: 4 2 1 2`) in `--zombie-text`. The undetected outline stays dotted (`1 2`) in `--ink-2`, so the two differ in pattern as well as hue, for colour-blind viewers and for 1 px strokes on phones. Both apply to polygons and dot rings.
- The tooltip adds "Officials have known since day {detectDay}".
- Panel timeline chips: "Detected" (`detectDay`), then "Admitted" (`announceDay`) when it differs, and "Imported case" when the announcement's `data.imported`.
- The why-text adds: "The government has known since day {d} but denies it." while denying, and "It admitted the outbreak on day {a}, after video leaked." after a leak.
- Legend row 2 adds "dash-dot outline = denying".

**Sea.**
- Canvas arcs for flight records with `mode === "sea"`: a dashed quadratic curve between the route's ports (`ZDATA.sea[route].portA` and `portB`, starting at the port of the record's `from` country), bowed 15% of its length, in a new token `--fx-sea` defined in all three theme blocks. Pick a blue-green slate that passes the existing colour-vision check against vermilion; no purple. Without ports (a ZDATA from the F3 prototype), the arc falls back to the two countries' centroids.
- Head: a 3 px chevron. Duration `min(1600, 500 + 0.4·km)` ms ÷ speed, with km the great-circle distance between the ports. Under reduced motion, a static dashed curve for 3 sim days. At speed 3 only seeding records are drawn, as with flights. Anything that hit-tests arcs uses the same curve.
- Some ports lie on islands the 110m map does not draw (the Canary Islands, Christmas Island, Inagua, Lesvos, Kinmen). The arc ends at the real port, over the sea.
- Legend: "dashed curve = sea crossing".
- First-case line (tooltip and panel): "Day 52 · by boat from Libya (Central Mediterranean)" or "· by ferry from Italy (Strait of Sicily: Pozzallo – Valletta)", using `zdata.sea[route].name`.
- **Something to seal.** The UI's `landDeg` becomes `sealDeg`: land, link and sea edges together. It drives the tooltip's Borders row ("None" only with none of them, else "Open" or "Sealed"), the map's sealed cue, the "Borders sealed" timeline chip, the "Seal borders" button and `#cp-note`. `#cp-note` for a country with nothing: "No land borders, links or sea routes to seal."

**Dispatch folds** (below priority 60, same type and day, §9):
- `coverup`: "Officials in N countries deny reports of attacks";
- `exodus`: "Refugee boats put out from N countries";
- leak `detected` events fold only with each other: "Leaked videos force N governments to admit their outbreaks";
- imported `detected` events fold with each other: "N countries confirm imported cases";
- sea `arrival` events fold with the day's other arrivals, as land arrivals do.

**Counts and words:** the table of §11.5.8, exactly.
- Tile sub-line and title attribute, standfirst span, strip (`ruleCount` cells, tick at `ceil(0.5·ruleCount)`), end-card subtitle and stats, leaderboard footer.
- **Leaderboard.** "Hardest hit" and "Holding out" rank only countries of 1M+ people (`world.pop0[i] >= 1e6`), the end card's rule.
- `#map` `aria-label` counts every country.
- The table shows `inhabitedCount` rows.

**Help "About the data"** adds:
- "Small countries: World Bank World Development Indicators and Worldwide Governance Indicators (CC BY 4.0), the UHC service coverage index (WHO/World Bank), capitals from GeoNames (CC BY 4.0), land boundaries from the CIA World Factbook (public domain), and airports' 2023 passenger reports."
- "Sea routes: curated from ferry operators and from UNHCR, IOM, the U.S. Coast Guard and national agencies. Each route carries the daily crossings its source reports where one is published."
- The validation note names the held-out references: "SARS 2003 (WHO's table of probable cases) and mpox 2022 (WHO's data, CC BY-NC-SA 3.0 IGO, via Our World in Data) are held out: never used to tune the model, and not in this page."
- The help list gets a link button "How the simulation works" (`#help-guide`), which opens the guide.

#### 11.10.2 The "How it works" page

**DOM** (U adds it to `src/index.html`):
- `<button id="btn-guide" aria-expanded="false" aria-controls="guide">How it works</button>` comes first in `.mast-tools`. On screens under 480 px its visible text is "Guide"; `aria-label="How it works"` always.
- `<div id="guide" class="guide" role="dialog" aria-modal="true" aria-labelledby="guide-title" hidden>` contains:
  - a header: `<h2 id="guide-title">How it works</h2>` and `<button id="guide-close" aria-label="Close">×</button>`;
  - `<nav id="guide-toc" aria-label="Sections">`, with buttons, not `#` links: the app reads the URL hash for scenario codes, so the guide must never change it; each button calls `scrollIntoView` on its section;
  - `<div id="guide-body">`.
- It is a full-viewport sheet that scrolls inside itself. It opens from `#btn-guide`, `#help-guide` and the shortcut `G` (added to `SHORTCUTS`: "How it works"). Esc or × closes it, and focus returns to the opener. Tab is trapped inside, as in the phone sheets.
- Playback pauses while it is open and resumes on close, unless the user had paused.
- The body is built lazily on first open (no load cost), in Newsreader for prose and Archivo for tables and numbers, with the existing tokens. It works in both themes, and at 320 px it has no horizontal scroll (tables scroll inside themselves).

**Numbers.** Every number that exists in the engine or the data is rendered by a helper `gv(src, fmt)` as `<span class="gv" data-src="CONSTANTS.ANN_MEAN" data-fmt="n">20</span>`. Its value is read at runtime from:
- `CONSTANTS.*`, `PARAM_META`, `PRESETS.*.params.*`, `DEFAULT_PARAMS.*` (`maxDays`);
- `world.*`: `inhabitedCount`, `ruleCount`, the point count, `airTo.length`, the land pair count (land edges / 2), the link pair count, the counts per class from `landClass`, `airports.length`;
- `zdata.*`, from `window.ZDATA`: `sea.length` (routes), the documented sea volumes' minimum and maximum by kind (`seaFerryMin`, `seaFerryMax`, `seaBoatMin`, `seaBoatMax`, over the non-null, non-zero `vol` entries), `closedBorders.length`, and the closed borders' `mult` minimum and maximum (`closedMultMin`, `closedMultMax`: 1% and 10% with the shipped data);
- `world.c[i]` for named countries;
- `derived.*`, computed in `app.js` from the sources above by the formulas in a constant `GUIDE_DERIVED`:
  - `annTypical` = `ANN_MEAN`·(1 − the median govIndex of the inhabited countries) and `annBest` = `ANN_MEAN`·(1 − the largest govIndex), formatted as whole days;
  - `worldFallsAt` = ceil(`WORLD_FELL_COUNTRIES`·`ruleCount`);
  - `seaExodusMin` = `SEA_BOAT_VOL`·`SEA_EXODUS`;
  - `kappaLock` = `KAPPA_MAX`·`LOCK_RESP_MULT` and `sigmaLock` = `SIGMA_MAX`·`LOCK_RESP_MULT`.
- formats: `n` (as is), `pct` (×100 with "%"), `x` ("×" prefix), `inv` (1/value with thousands separators), `int`, `days` (rounded to a whole number of days).

Smoke test U-5 checks every `.gv` span against the engine and ZDATA, recomputing the derived values from `ZSim` and `ZDATA` directly.

Only data-source facts may appear as literal numbers: years ("1991–2020", "2024", "2025", "2023"), "50 km", "15,000" (GeoNames places) and "1:110m". The one other kind of literal number is a formula range that is not a constant. Each lives in one constant, `GUIDE_FORMULA_FACTS`, in `app.js`, with the `src/sim.js` expression it is read from:

| id | Text in the guide | Expression that must appear verbatim in `src/sim.js` |
|---|---|---|
| `closeLag` | "after 2–10 days" | `Math.round(2 + 8 * (1 - gov[i]))` |
| `lockLag` | "after 1–5 days" | `Math.round(1 + 4 * (1 - gov[i]))` |
| `airKeep` | "keep 1–30% of their traffic" | `1 - (0.7 + 0.29 * gov[j])` |
| `borderStop` | "stops 60–95% of bitten people" | `1 - (0.6 + 0.35 * gov[j])` |
| `collapseAt` | "3–20% of the crowd" | `zp > 0.03 + 0.12 * g + 0.05 * mil[i]` |
| `substeps` | "four to twenty-four small steps" | `Math.min(24, Math.max(4,` |

Test U-1 reads `src/sim.js` and asserts that every expression still appears. E keeps these six expressions verbatim; a change to one updates `GUIDE_FORMULA_FACTS` and the guide in the same change (§11.13). The design's other literals are gone: the crowding range, the rot rule and martial law's multiplier are now constants (§11.7), the "ten days and two days" example is derived, and the closed-border range comes from ZDATA.

**Sections.** ⟨…⟩ marks a `gv` value.

1. **What this is.** "Zed Atlas simulates a fictional zombie virus spreading through ⟨inhabitedCount⟩ countries: ⟨ruleCount⟩ drawn as shapes on the map and ⟨points⟩ small countries drawn as dots. Each country is one crowd of people, with no regions or cities inside it. Every day, in every country, people are bitten, turn, fight back, hide or die, and some of them travel. The randomness is seeded: the same seed and settings replay exactly, and a scenario code stores both. The virus, the strains and the news are invented. The countries, their people, airports, borders, climate and sea routes are real data."
2. **One day in the simulation** (an ordered list), mirroring §11.6 in plain words:
   1. The calendar moves on, and temperatures follow each country's monthly normals.
   2. People react: fear rises with the past ⟨FEAR_RISE⟩ days' attacks and fades over about ⟨FEAR_MEMORY⟩ days, and fighters learn.
   3. Governments notice, announce or deny, close airports and borders, declare martial law, or collapse.
   4. Each country's outbreak runs in four to twenty-four small steps.
   5. People travel: bitten people fly, cross borders, bridges and tunnels, and take ferries and boats; zombies only walk.
   6. The news is written.
   7. The world is counted, and the end checked.
3. **Seven groups of people.** A table with the timeline's swatches and one plain line each:
   - people in the open;
   - bitten, first stage and second stage ("still human, still fighting, and they can travel");
   - zombies ("walk, never fly or sail");
   - corpses ("may rise again");
   - removed ("destroyed, buried, or isolated for good");
   - in hiding ("out of the crowd; they count as humans but never travel or fight").
4. **The rules**, one short sub-section each, with numbers from the engine:
   - **Bites.** Infectivity, crowding (from ×⟨CROWD_MIN⟩ to ×⟨CROWD_MAX⟩: Bangladesh ×⟨c BGD⟩, Canada ×⟨c CAN⟩), cold, caution (curfews, and fear cutting contact by up to ⟨pct FEAR_MAX⟩), cordons, lethality. "Once fewer than ⟨pct DENS_FLOOR⟩ of the people are on the streets, zombies have to search for them."
   - **Turning and isolation.** The incubation is the strain's, in two stages. Isolation reaches up to ⟨KAPPA_MAX⟩ a day at full response in a strong health system, ×⟨LOCK_RESP_MULT⟩ under martial law (⟨kappaLock⟩), and stealth hides bites.
   - **Fighting, containment and learning.**
     - Kills: ⟨ALPHA0⟩ per zombie a day when surrounded, scaled by guns, the army and toughness. ⟨pct H_PERM⟩ of destroyed zombies are gone for good.
     - Squads capture up to ⟨SIGMA_MAX⟩ a day, ×⟨LOCK_RESP_MULT⟩ under martial law (⟨sigmaLock⟩), until their capacity saturates.
     - Learning runs from ×⟨LEARN_START⟩ to ×⟨LEARN_MAX⟩.
   - **Rot, weather and seasons.** The strain's half-life holds at ⟨ROT_REF_C⟩ °C; it halves for every ⟨ROT_STEP_C⟩ °C warmer and doubles for every ⟨ROT_STEP_C⟩ °C colder, down to ⟨ROT_FLOOR_C⟩ °C. Frost slows zombies of strains that do not tolerate cold. Corpses rise again or are disposed of (⟨OMEGA0⟩ a day at full capacity).
   - **Noticing, telling and covering up** (the §11.3.1 text in plain words):
     - "Noticing is not telling": a mean delay of ⟨ANN_MEAN⟩ × (1 − government effectiveness) days, so "about ⟨annTypical⟩ days for a typical government and ⟨annBest⟩ for the most effective";
     - "Denying": quiet at home, no public step because of its own outbreak and nobody abroad reacts to it; it still closes airports and borders when neighbours, air partners or the global alert call for it (final review), and the dash-dot then stands in for the sealed dashes;
     - leaks: ⟨pct LEAK_BASE⟩ a day, more with zombies on the streets;
     - what forces an announcement: martial law, collapse, a fall, zombies walking off a plane;
     - imported cases: ⟨pct IMPORT_P⟩ per traveller × health, ×⟨IMPORT_PRE⟩ before the alert, announced at once;
     - screening, in these words: "Airport screening turns some bitten travellers back before they enter. Nobody diagnoses them, so screening alerts no one. An imported case is different: a traveller who got in and was confirmed by doctors, which the country announces at once.";
     - the global alert ⟨GLOBAL_ALERT_DELAY⟩ days after the first announcement or the first plane that lands zombies (even contained ones), and readiness 63% of the way after ⟨prepBest⟩, ⟨prepTypical⟩ and ⟨prepWorst⟩ days for the most effective, a typical and the least effective government (PREP_DAYS/(0.2 + govIndex); final review);
     - one line on the limit: "Government effectiveness stands in for honesty; real governments differ."
   - **The government ladder.** The `STATUS_LABEL` names in order, with:
     - martial law above 1 zombie in ⟨inv LOCK_Z⟩ people, after 1–5 days;
     - collapse when zombies reach 3–20% of the crowd (higher for strong governments and armies);
     - refugees ×⟨REFUGEE_MULT⟩;
     - rebuilding after ⟨REBUILD_DAYS⟩ quiet days;
     - fallen below ⟨pct FALL_FRAC⟩ of its people on the streets, the bitten included (hiders don't count; the guide's "people in the open" group excludes the bitten, so the rung names both);
     - cleared after ⟨CLEAR_DAYS⟩ days with no infection.
   - **Travel policy.** The four `PARAM_META.travelPolicy.labels`, each in one sentence (as rules 3–4 of §11.3.4; Lax: "no government closes anything on news alone. Borders are sealed only under martial law, and airports shut when a government collapses", the same text as the slider's help), plus: closures after 2–10 days; closed airports keep 1–30% of their traffic; a sealed border stops 60–95% of bitten people.
   - **Internal cordons.** The three labels; ×(1 − ⟨CORDON_BETA⟩·strength) on mixing; isolation cost ⟨CORDON_KAPPA⟩.
   - **Travel.**
     - Air: ⟨airEdges⟩ routes from ⟨airports⟩ airports; in-flight turning at ⟨FLIGHT_BASE_H⟩ h + 1 h per ⟨FLIGHT_KMH⟩ km; crews hold up to ⟨pct TARMAC_MAX⟩.
     - Land: ⟨landPairs⟩ borders, by the people living within 50 km of each side, the same capacity both ways; open ×⟨CLASS_OPEN⟩, ⟨restricted⟩ restricted ×⟨CLASS_RESTRICTED⟩, ⟨closedBorders⟩ closed, letting through ⟨pct closedMultMin⟩–⟨pct closedMultMax⟩; the US–Mexico and US–Canada volumes are measured.
     - Fixed links: ⟨links⟩.
     - Sea: "⟨seaRoutes⟩ routes. Each carries the crossings a day its source documents, in the directions it documents: ferries ⟨seaFerryMin⟩–⟨seaFerryMax⟩ where operators publish a count, else ⟨SEA_FERRY_VOL⟩ each way; boat routes ⟨seaBoatMin⟩–⟨seaBoatMax⟩, else ⟨SEA_BOAT_VOL⟩. When a government falls apart, at least ⟨seaExodusMin⟩ a day put out on every route, and ⟨SEA_EXODUS⟩ times the usual traffic on a busy ferry. Bitten people only."
   - **Hiding and fear.**
     - Hiding starts above 1 zombie in ⟨inv HIDE_Z_LO⟩, up to ⟨pct HIDE_BASE⟩ + ⟨pct HIDE_RURAL⟩ × the rural share; hideouts are found at ⟨pct HIDE_EPS⟩ of the street rate; people come out below 1 in ⟨inv HIDE_SAFE⟩.
     - Fear cuts travel by up to ⟨pct FEAR_AIR⟩.
   - **How the world ends.**
     - It falls when fewer than ⟨pct WORLD_FELL_HUMANS⟩ of humans are left (hiders count), or when ⟨worldFallsAt⟩ of the ⟨ruleCount⟩ countries drawn as shapes have fallen. "The ⟨points⟩ small countries drawn as dots don't count towards this. The rule keeps the threshold the simulation had before they were added: it is about the map's coverage, not about size."
     - Contained, or "The dead are gone".
     - The long night on day ⟨maxDays⟩.
5. **The strains.** A table: `PRESETS` × the nine strain parameters, with `PARAM_META` labels and units, plus each blurb.
6. **Where the data comes from.** The help credits, in full sentences, plus the small-country and sea-route sources (§11.10.1), and the held-out references with their licences: WHO's SARS table, and WHO's mpox data (CC BY-NC-SA 3.0 IGO) via Our World in Data, both test-only.
7. **How realistic it is**, from `window.ZREALISM` (absent: "The realism scores are not bundled with this build.").
   - If `ZREALISM.stale`: a line first, "These scores were measured on an earlier build of the engine or its data."
   - An explanation: "We let a COVID-like strain spread with no government response and compare the order in which the model reaches countries with the order in which real outbreaks reached them. Spearman's ρ is 1 when the order matches and 0 when there is no relation. The bracket shows how much the score depends on which countries are in the reference."
   - A table of rows `covid.rho`, `covid.full`, `h1n1.rho`, `h1n1.full` with the two baselines.
   - A **held-out** table: the six `heldout.*` rows, marked "never used to tune the model", with a sentence each. SARS (computed from `heldout.sarsMap` since the final review: n, the model's ρ against both baselines, and whether its 90% interval includes zero, "this test cannot tell the model from chance"; the page slice carries `ci90` and `n`). mpox (computed from `heldout.mpoxMap`): "the model beats both naive rules" when its ρ exceeds both baselines' ρ, else "the model does not beat both naive rules". The wording is chosen by the numbers, never by hand.
   - The honest line, also computed: when `covid.basePax`'s ρ exceeds `covid.rho`'s, "On COVID-19, the naive rule 'the country with the bigger airports reports first' (⟨covid.basePax⟩) still beats the model (⟨covid.rho⟩)."; otherwise "On COVID-19, the model (⟨covid.rho⟩) beats the naive rule 'the country with the bigger airports reports first' (⟨covid.basePax⟩)."
   - Changes since the last version are described as "no measurable change" unless their two-stage interval excludes zero (§11.2.5).
   - Then climate (`climate.maeAll`), borders (`borders.korPrk`, `borders.indChn`, `borders.usLand` as data plumbing), in-flight turning (`flights.bitten1000`), the survivor tail (`tail.brazil`, `tail.world`), the strain bands (`personalities.*` headline rows) and the demo (`demo.end`), each as label, value and target.
8. **What is deliberately unrealistic** (fixed text):
   - zombies never fly or sail;
   - strains are sliders, not biology;
   - no age groups or contact matrices;
   - one crowd per country (so no travelling fronts and almost no second waves; §11.12);
   - today's air network for every scenario;
   - small countries are dots, and the 1:110m map is coarse;
   - government effectiveness stands in for honesty;
   - official figures are not modelled: the map always shows the truth;
   - ferries without a published count carry a flat stand-in volume;
   - the demo is chosen so that the world falls on day ⟨demo.end⟩, said in months ("about three and a half months into play"; final review).

**`window.ZREALISM`** (U: `build.mjs`). A new placeholder `<!--@REALISM-->` sits after `<!--@ZDATA-->` and is replaced with `<script>window.ZREALISM=` + JSON + `;</script>`:
- The JSON is `{version: 1, source: "tools/realism-v5.json", zsimVersion, simSha256, zdataSha256, stale, rows: [{id, label, value, display, target, status, heldOut, rhoDist, rhoPax, ci90, n}]}` (`rhoDist`, `rhoPax`, `ci90` and `n` on arrival rows only; `ci90` and `n` added in the final review), built from the rows whose id is in `ZREALISM_ROWS`, a constant in `build.mjs`: `covid.rho`, `covid.full`, `covid.baseDist`, `covid.basePax`, `h1n1.rho`, `h1n1.full`, `h1n1.baseDist`, `h1n1.basePax`, the six `heldout.*` rows, `climate.maeAll`, `borders.korPrk`, `borders.indChn`, `borders.usLand`, `flights.bitten1000`, `tail.brazil`, `tail.world`, `personalities.shambler`, `personalities.sprinter`, `personalities.lurker`, `personalities.revenant` and `demo.end`.
- **Staleness.** `build.mjs` computes the sha256 of `src/sim.js`'s bytes and `zdataHash(ZDATA)` (imported from `tools/zdata.mjs`) and compares them with the file's `engine.simSha256` and `engine.zdataSha256`. `stale` is `true` when either differs or is missing; the build then prints a warning naming the file to regenerate. The page says so (section 7 above). Acceptance requires `stale: false` (§11.9.3).
- If the file is missing, `window.ZREALISM` is `null` and the build warns. The build fails if the JSON is over 16 KB.
- `</` is escaped as for other inlined JSON.
- No reference dates are inlined: only scores.

### 11.11 Performance budget and tests

**Performance** (prototype, Node, full history, median of 5):

| Preset | v4 | F3 | v4 (finaliser's machine) | F4 (finaliser's machine) |
|---|---|---|---|---|
| Shambler | 89 ms | 101 ms | 108 ms | 117 ms |
| Sprinter | 26 ms | 27 ms | 30 ms | 42 ms |
| Lurker | 115 ms | 135 ms | 134 ms | 162 ms |
| Revenant | 70 ms | 78 ms | 81 ms | 90 ms |

- Budget: 730-day runs under 250 ms (hard limit 1000 ms). `createWorld` takes about 14 ms. `runHeadless` stays under 200 ms. The 20 futures take +15% and stay under 3 s.
- Memory: `hist` grows by n (204/177 = +15%), about +0.8 MB per sim at 730 days.
- Page: ZDATA +24 KB, the engine about +6 KB, the app and guide about +25 KB, so about 740 KB in all.

**E tests** (`test/sim.test.mjs`, `test/zdata.test.mjs`):
- **P3-0 Identity.** `tools/baseline-v4/zdata.json` with `{denial: false, imports: false, sea: false}`, 4 presets × Brazil, India, Nigeria × seeds 1–2, to day 730 or the end. `history.*` (the v4 keys), every event (type, key, day, text) and `outcome.type`/`day` equal `tools/baseline-v4/sim.js` exactly. The six constants moved out of literals (§11.7) keep this exact: checked on the prototype, 24 runs identical.
- **P3-1 API.**
  - `VERSION` is "3".
  - The new `CONSTANTS` with their values, including `CROWD_MIN`, `CROWD_MAX`, `ROT_REF_C`, `ROT_STEP_C`, `ROT_FLOOR_C` and `LOCK_RESP_MULT`; `FLAG.DENYING` is 16; `VIA[5]` is "sea".
  - `PARAM_META` still has 14 entries.
  - The hooks are in `DEFAULT_PARAMS` and `clampParams` normalises them.
  - `encode`/`decode` round-trip a Singapore and a Monaco patient zero. The §3.6 Z1 example still decodes.
  - `tools/zdata.mjs` exports `zdataHash`; it ignores `builtAt` and changes with any other field.
- **P3-2 World (real data).**
  - n is 204, inhabited 202, `ruleCount` 175; the point countries are at indices 177–203, in key order, with centroid = capital.
  - Polygon couplings are identical to the v4 world: all 634 land and link edges between polygon countries, exactly, and `borderScale`, `proxyK` and `zLenNorm` equal.
  - On every point land pair, the point side's B is its population.
  - 22,000–26,000 air edges; every flying point country has inbound edges; SIN, HKG and BAH belong to Singapore, Hong Kong and Bahrain.
  - Sea: 82 directed edges (41 routes). For every **ferry** and every two-way boat route, each direction's `pop0_i·seaShareE[i→j]` equals that direction's volume ÷ `proxyK` within 1e-9 (the flat ones `SEA_FERRY_VOL/proxyK` or `SEA_BOAT_VOL/proxyK`, both ways). For each of the 12 **one-way boat routes**, the documented direction carries its volume and the other has `seaVol` 0 and `seaShareE` 0. On every edge, `pop0_i·seaExShareE` equals max(`seaVol`, `SEA_BOAT_VOL`)·`SEA_EXODUS`/`proxyK` within 1e-9. No edge touches New Zealand or Iceland.
- **P3-3 Announcements** (hand-set states and short runs).
  - **Hook off.** `announceDay === detectDay` for every detection, and there is no `coverup` event and no DENYING flag.
  - **The DENYING invariant.** After every step of a Lurker run from Brazil to day 200, for every country: the bit is set ⇔ `status === DETECTED && announceDay < 0 && _annAt ≥ 0`. In particular, on every history day, a set bit implies status DETECTED and `announceDay < 0`. For a country that never clears, the bit is set exactly on days `detectDay … announceDay − 1`.
  - **No reaction to a denying country.** There is no global alert before the first announcement. A Measured neighbour's `borderAt` stays −1 while the land neighbour is denying and is set within its lag after the announcement. Construct this with Brazil seeded and its planned day pushed late: set `_annAt` on a clone.
  - **Forced announcements.** Martial law, collapse and a fall each announce on the day they happen, with `data.forced`, and the history row of that day has no DENYING bit.
  - **Cordons** stay 0 while denying.
  - **Leak probability.** `explain().announce.leak` equals the formula.
  - **Imported cases.** Every `detected` event with `data.imported` belongs to a country that was HIDDEN with `_impA > 0` that day, and has `lagDays` 0 when it came on the arrival day. With `imports: false` there is no imported event.
  - **Cleared while denying.** It gives the "never admitted" text, leaves `announceDay` −1 and clears the bit on the same day.
  - **Reinfection.** A never-announced country that is reinfected gets a new planned day, and the bit on that day.
  - **Zombie flight into a restarted denial.** On a clone, hand-set a country that cleared while denying (CLEARED, `detectDay ≥ 0`, `announceDay` −1, `_annAt` −1) and a source whose flights into it carry bitten passengers and enough second-stage bitten people that at least half a zombie gets past the crews on landing (E chooses the states; a long flight and a low-health destination make in-flight turning likely). On the day both land, the country restarts its announcement in the arrivals step and then announces with `data.leak` and `data.flight`, emits no `zombieFlight` notice, and ends the day without the DENYING bit.
- **P3-4 Events.**
  - `coverup` only when `data.delay ≥ COVERUP_DAYS`.
  - Priorities as in §11.3.6.
  - `exodus` only right after a `collapse` event of a country with sea routes.
  - Sea arrival texts are right for ferry and boat routes.
  - Every new text passes the 13b article checks (with patient zeros the Bahamas and the Maldives added).
- **P3-5 Sea.**
  - With `sea: false`, `seaFlowE` stays all 0 and there are no `"sea"` records.
  - Only E1 and E2 move on sea edges: with a hand-set zombie-only source, no Z crosses.
  - The exodus share is exactly `seaExShareE` (a clone with the source govDown, both ends continuous, within 1e-9), including on a one-way route's undocumented direction, which carries nothing while the source's government stands.
  - An edge with share 0 draws nothing. Fixture A adds a boat route with `vol: [0, 0]` (allowed by the engine's validation; D-3 forbids it in the shipped data) between two countries; fixture B lacks the route. Over a 60-day Shambler run in which neither government goes down, A and B give identical histories and events.
  - The sealed-border and fear factors equal the land ones on one edge, as in P2-4.
  - Records carry `route`; arrivals set `via` 5.
- **P3-6 World-falls rule** (hand-set statuses).
  - 87 mapped countries plus 10 small ones fallen: not fell. 88 mapped: fell.
  - `history.fallenRule`, `summary.countriesFallenRule`, `summary.countriesReachedRule` and `ruleCount` are right; `runHeadless` returns `countriesReachedRule` and `countriesFallenRule`.
  - `fastestFall` is never a country under 1M people.
- **P3-7 explain.** The `announce` fields are finite, with the uninhabited defaults.
- **P3-8 Clone.**
  - Lurker from Brazil, run to day 60 (several countries are denying), cloned, then both stepped to day 160. Events, `announceDay`, `_annAt`, `_orng`, `seaFlowE` and history are identical.
  - Writing to the clone's `_annAt` and `_orng` leaves the original unchanged.
- **P3-9a Fixtures (always run).** ZDATA from `buildZData` with three point rows and four sea routes in memory: the merge order, symmetric neighbours and links, centroids, the `sea` rows (keys in index order, `vol` and ports swapped with `a` and `b` when the index order differs from the iso3 order) and unchanged polygon couplings.
- **P3-9b Real data** (once D lands):
  - 27 point countries; 41 routes (25 ferry, 16 boat; 12 one-way); 319 border pairs (53 open pairs; 106 open, 34 restricted and 42 closed directed edges);
  - §7 tests 5–8 and 13 on the new engine, with the Lurker band and §3.1's frame counting mapped countries.
- **Existing tests.** The hard-coded 177 and 175 become `world.n`, `inhabitedCount` and `ruleCount`, asserted at 204, 202 and 175 (§11.0 lists each line). R2 and P2-7b are unchanged (polygon couplings are identical). Test 12 runs on the new perf numbers.

**D tests:**
- **D-1** (`test/data.test.mjs`) The 27 point rows: keys and iso3 as in §11.5.2, `point: true`, every numeric field finite, valid `landBorders` and `extraLinks`, a `src` on each row. `node tools/check-data.mjs` passes with 204 rows.
- **D-2** Airports: SIN, HKG and BAH re-keyed; 21 new unique IATA codes; every country with `airPaxM > 0` has an airport; the parents' `airPaxM` equal the old value minus the re-keyed airports (±0.05).
- **D-3** `data/sea.json`:
  - schema; 41 routes (25 ferry, 16 boat); `a < b`; sorted; kinds;
  - a `source` on each; no duplicates;
  - `vol`: keys are `a` or `b`; a ferry lists both and a boat at least one; values `null` or finite > 0; `volSource` present when any value is a number; 12 boat routes list one side;
  - `portA` and `portB` finite, each within 300 km of its country's 110m shape (a point country: of its capital), except the five allowed offshore ports, by name: Christmas Island (AUS), Matthew Town, Inagua (BHS), and Arguineguín, La Restinga and Los Cristianos (ESP);
  - `alsoLand` only on land neighbours, and no route duplicating a link;
  - no route touching NZL or ISL.
- **D-4** (`test/borders.test.mjs`)
  - 319 pairs;
  - the point pairs' fields (`lenKm` from `POINT_BORDERS`, terrain 1.0 with the shipped grid);
  - 53 open pairs (the 41 + 2 Schengen pairs, the 8 others, the 2 new);
  - `node tools/borders.mjs --check` byte-exact.
- **D-5** Climate:
  - 204 rows;
  - CHN, MYS and SAU within 0.15 °C of v4's monthly values;
  - point countries have no `basis: "polygon"`;
  - `validate.mjs` passes ("all 204 keys present").
- **D-6** (`test/realism.test.mjs`) Held-out hygiene:
  - `METRICS` does not contain `heldout`; `HELD_OUT_METRICS` does; a 2-seed default run's JSON has no `heldout.*` row and `options.heldout: false`.
  - **The guard.** Each of these exits 0 under `node --import ./tools/heldout-guard.mjs`: `tools/calibrate.mjs --quick`, `tools/pick-demo.mjs 3`, and `tools/realism.mjs --seeds 1` (the default list). Control: `tools/realism.mjs --only heldout --seeds 1` under the guard exits non-zero with "heldout-guard" in its stderr. The test prints no held-out value.
  - Both references carry `heldOut: true` and a non-empty `exposures` list whose entries have `stage`, `date`, `configs`, `files` and `note`; every file in `tools/` that holds `heldout.*` rows (`realism-v4-full.json`, `realism-v5.json`, `heldout-ladder.json`, when present) is named in some entry's `files`.
  - When `tools/heldout-ladder.json` exists, its `frozen.files` hashes equal the current files' sha256: data changed after the held-out measurement fails the test, with a message to repeat §11.0 steps 5 and 7 and log the exposure.
  - The harness JSON of a 2-seed `--heldout` run has `heldOut: true` and no `target` on every `heldout.*` row, and they are not in the pass count.
- **D-7** References:
  - SARS: 29 rows, CHN on 2002-11-16, totals summing to 8,096; `url` and `urlLegacy` both present;
  - mpox: 100 dates in the window, no endemic country, no CHN; `licence` names CC BY-NC-SA 3.0 IGO; `censoredAtStart` is `["CAN"]`; `knownDiscrepancies` has BRA, MEX, USA and ZAF;
  - `tools/heldout-refs.mjs --check`, skipped with a note when `data/raw/owid-mpox.csv` is absent;
  - COVID and H1N1: `dates` unchanged (sha256 of the canonical JSON equals the v4 file's), and `datesFull` contains every `dates` country after unfolding.
- **D-8** Harness:
  - the bootstrap is deterministic, and on a fixed 10-country example its interval matches a hand computation; `bootstrapDelta` on two identical fixed inputs gives [0, 0], and on a hand-built 3-seed × 6-country example its interval matches a hand computation;
  - on `--baseline-v4`, the map-set ρ equals the old computation (2 seeds);
  - **Same countries.** On the new engine and ZDATA v4, `arrivalSet(world, ref, {set: "map"})` returns exactly the v4 baseline's keys for COVID (170), H1N1 (128), SARS (25) and mpox (85), in the same order; no point-country iso3 is in any map set; for Malaysia and for China (where not the origin), the map set's real date equals the earliest of the folded `datesFull` dates and the original `dates` value. This runs no simulation. A 2-seed COVID `scoreArrival` on the new engine returns the same keys as `arrivalSet`.
  - `--ladder` (2 seeds) returns 4 stages, and stages 3 and 4 agree on every arrival row; the test asserts agreement only and prints nothing.
  - `--baseline-v4 --only heldout` returns all six rows, with `sarsHK` n/a.

**U tests:**
- **U-1** (`test/build.test.mjs`)
  - the ids `btn-guide`, `guide`, `guide-title`, `guide-close`, `guide-toc`, `guide-body`, `help-guide` and `standfirst-n` exist;
  - `<!--@REALISM-->` is replaced, and `window.ZREALISM` is valid JSON or null and under 16 KB;
  - `ZREALISM.stale` is `true` exactly when `src/sim.js`'s sha256 or `zdataHash(ZDATA)` differs from the file's `engine` hashes (recomputed in the test);
  - every `GUIDE_FORMULA_FACTS` expression appears verbatim in `src/sim.js`;
  - the help mentions WHO SARS, Our World in Data and CC BY-NC-SA 3.0 IGO;
  - ZDATA has 204 country rows;
  - the page is under 2 MB.
- **U-2** (`tools/smoke.mjs`) Dots:
  - 27 `circle.point` elements, none of them with pointer events, and no `circle.point-hit`;
  - at 1,000 and 1,440 px: hovering Hong Kong's exact dot centre shows Hong Kong's tooltip with its chip; hovering Macao's shows Macao's; hovering Qatar's polygon centroid shows Qatar; hovering Bahrain's centre shows Bahrain; clicking Singapore's centre opens its panel;
  - at the world view, every dot centre lies inside the plate, at every tested width (320, 375, 1,000, 1,440);
  - in the humans map mode, dots carry a `hum-*` class.
- **U-3** Counts:
  - the tile reads "… / 175", and its sub-line "… of 202 reached · world falls at 88 of 175";
  - the standfirst reads 202;
  - the table has `inhabitedCount` rows (replacing the old `=== 175` check);
  - the leaderboard lists no country under 1M people, and its footer says so.
- **U-4** Denying and sea:
  - a scenario code chosen by U (found with the engine) shows a "Denying" chip on a known day, and the `.is-denying` outline with its dash-dot pattern; on the day of its announcement the chip is gone;
  - another shows a sea arc that starts at the route's port, and the "by boat from …" or "by ferry from …" first-case line;
  - a country with only sea routes (Malta) shows "Borders: Open" in its tooltip, not "None".
- **U-5** The guide:
  - it opens from the masthead, from help and with `G`;
  - Esc closes it and focus returns to the opener;
  - every `.gv` span's text equals its formatted engine, ZDATA or derived value;
  - the TOC buttons do not change `location.hash`;
  - no horizontal scroll at 320 px; light and dark; the realism tables are rendered; with a hand-made stale `ZREALISM`, the stale line shows.
- **U-6** The existing checks still pass:
  - the demo dispatch texts, updated if the seed changes;
  - no console errors;
  - performance.

### 11.12 Second waves: report-only (decided)

The user decided (October 2026) to accept option 1 of §10.8.4: second waves are **report-only**. The approved target "plateaus and second waves appear" is withdrawn, not met.
- The `waves.*` rows keep no target. Their label ends "report only (decided)".
- The epidemic widths stay as information.
- No knob is tuned for waves. Options 2 and 3 of §10.8.4 are not taken in this package. Sub-national structure remains on the roadmap, and the explainer lists "one crowd per country" among the deliberate simplifications.
- D's README edit replaces the paragraph "Decision needed: second waves" with "Decided: second waves are report-only (October 2026)", keeping the measured numbers and the option list as history. The fold-in (§11.13) updates §2.12, §9 and §10.1, §10.8.4 and §10.13 the same way: "decision pending" becomes "report-only, decided by the user".

### 11.13 After the package

- **Fold §11 into §2–§7:**
  - §2.1: `announceDay`, DENYING;
  - §2.3: constants and hooks;
  - §2.5: step order;
  - §2.6: rule 0 and the announced triggers;
  - §2.8: sea, imported checks;
  - §2.9: events;
  - §2.10: the rule count;
  - §2.11: the observation stream;
  - §2.12: the calibration table;
  - §3: the API;
  - §4.1: steps 2–12, ZDATA v4;
  - §5: dots, chips, sea arcs, the guide;
  - §7: tests.
  - Add a "Realism package 3" entry to §9, as packages 1 and 2 have.
  - Update every "175 countries" and "177 rows" to the §11.5.8 words ("mapped countries", "the countries drawn as shapes", "small countries"; never "larger countries"). The world-falls count stays 88 of 175.
- **Guide formula facts.** If any engine expression behind `GUIDE_FORMULA_FACTS` (§11.10.2) changes in a later package, that package updates the constant and the guide in the same change; test U-1 fails until it does.
- **Held-out log.** A later package that computes a held-out row adds an `exposures` entry to both reference files.
- **Freeze** the published engine and ZDATA as `tools/baseline-v5/` (`sim.js`, `zdata.json`): the "before" of the next package. *Done in the final review:* `tools/baseline-v5/sim.js` is byte-identical to the shipped `src/sim.js` (sha256 869a0740…) and `tools/baseline-v5/zdata.json` (`node tools/zdata.mjs --json`) has the ZDATA hash `tools/realism-v5.json` records (570ad9c1…); `node tools/realism.mjs --baseline-v5` runs it. Never edit it.
- **README (D):**
  - the opening paragraph ("202 countries");
  - "Test it": the smoke list;
  - "Realism checks": the new metrics, the held-out rule (off by default, `--heldout`, the guard, the exposure log), `--baseline-v4` and `--ladder`;
  - "Results of realism package 3": `--compare tools/realism-v4-full.json tools/realism-v5.json --heldout`, plus the ladder; changes whose two-stage interval includes zero are written "no measurable change"; the demo's and the tail's counts as "all · mapped";
  - "Data sources and licences": World Bank WDI and WGI (CC BY 4.0), the UHC index, the CIA World Factbook (public domain), the airports' 2023 reports, the sea-route and sea-volume sources, WHO's SARS table (WHO terms, test-only) and WHO's mpox data via Our World in Data (CC BY-NC-SA 3.0 IGO, test-only; the derived first-date file carries the same terms);
  - "Layout": the new files;
  - "The model": items for announcements, sea routes and small countries;
  - second waves decided (§11.12).

### 11.14 Design review

The critic's verdict was "approve with amendments": six must-fix problems, six should-level and six could-level changes. The critic re-ran F3 and reproduced its bands and invariants, and checked both held-out references against their sources. Each amendment, and what this section did with it:

| # | Amendment | Decision | Where |
|---|---|---|---|
| 1 | [must] Held-out rows were visible during tuning | **Applied.** `heldout` left out of the default metric list: it runs only with `--heldout`, `--only heldout` or `--ladder`, and the three result files pass it explicitly. D-6's text search is replaced by a runtime guard, a `node --import` preload that throws on any read of the held-out files; the finaliser checked that it blocks both `node:fs` and `node:fs/promises` reads. An exposure log in §11.2.7 and in both reference files lists the 12 prototype results that printed held-out rows and gives the recorded, non-held-out reason for the sea-volume change. §11.2.1 now says "not selected on". The data are frozen before the first held-out measurement on the new engine, and `heldout-ladder.json` records their sha256, which D-6 checks. The finalisation itself computed no held-out row: the references were deleted from its prototype copy first. | §11.0, §11.2.1, §11.2.7, §11.8, §11.11 D-6 |
| 2 | [must] The SARS/mpox country sets could change silently | **Applied, without running the held-out sets.** The set is now computed by `arrivalSet`, which runs no simulation. D-8 checks, on the new engine and ZDATA v4: the exact v4 keys (COVID 170, H1N1 128, SARS 25, mpox 85), no point-country code in any map set, and Malaysia's and China's dates as the earliest folded date. A 2-seed COVID run checks that `scoreArrival` uses those keys. The critic asked for 2-seed runs of every set; running SARS and mpox inside `npm test` would compute held-out scores during calibration, which amendment 1 forbids. | §11.2.5, §11.8, §11.11 D-8 |
| 3 | [must] The mpox licence was wrong | **Applied.** WHO Global Mpox Trends is CC BY-NC-SA 3.0 IGO, republished by Our World in Data, credited "WHO, via Our World in Data". The derived first-date file carries the same terms and stays test-only. Corrected in §11.1, §11.2.3, the help line, the guide's data section, the README licence item and test D-7. **The package's task text said CC BY 4.0; that was wrong, and the user should know.** | §11.1, §11.2.3, §11.10, §11.13 |
| 4 | [must] Dot hit circles broke map clicking | **Applied, with a stricter rule than proposed.** One delegated handler, with no stacked hit circles; the world view clamps Samoa into the plate; dots get `hum-*` classes; U-2 is rewritten. The finaliser measured the critic's rule (dots win within r + 2 px) with the app's projection: it still handed 75% of Qatar to Bahrain at 1,000 px and sent Qatar's, Switzerland's and Italy's centroids to dots. Dots therefore win only within their drawn radius, and the radii drop to 2.5 and 2 px (× `ptK`, floor 0.8). That leaves Qatar 86% of its polygon and Switzerland 81%; every centroid picks its own polygon at 1,000 and 1,440 px. | §11.10.1, §11.11 U-2 |
| 5 | [must] The guide promised numbers the engine did not expose | **Applied, both ways.** (a) `CROWD_MIN`, `CROWD_MAX`, `ROT_REF_C`, `ROT_STEP_C`, `ROT_FLOOR_C` and `LOCK_RESP_MULT` move into `CONSTANTS`; the prototype gave identical runs (24 of 24). (b) The six remaining formula ranges carry the `src/sim.js` expression they come from, and U-1 checks that each still appears. "Ten days and two" is now derived from `ANN_MEAN` and the world's govIndex, and the closed-border range comes from ZDATA. Isolation and capture read "×⟨LOCK_RESP_MULT⟩ under martial law". `realism-v5.json` stores the engine's and ZDATA's sha256. On a mismatch the build warns and sets `stale`, and the guide says the scores come from an earlier build. Acceptance requires `stale: false`. The finaliser chose a warning over a failed build, so that a late review fix can still be built and tested before the 40-seed rerun. | §11.7, §11.10.2, §11.9.3, §11.11 U-1 |
| 6 | [must] The Denying flag outlived the denial | **Applied, as an invariant.** `announce()` and the cleared path clear the bit, and `startAnnouncement` sets it when it plans a delay, so the bit equals its definition at the end of every step. Prototype, over 36 runs: F3 had 177 mismatching country-days (the critic's 167 on announcement days and 5 on non-DETECTED countries among them); F4 has 0. P3-3 checks the invariant on every day. | §11.3.2, §11.3.4, §11.11 P3-3 |
| 7 | [should] Boat routes ran both ways at flat volumes | **Applied, and extended to sourced volumes.** `vol` lists the documented directions. Twelve boat routes are one-way; DJI–YEM has a documented flow each way. Every boat route with a published count, and the three ferries with one, carry the designer's sourced value (D verifies each against its source, within 30%, before the freeze); the rest use the flat stand-ins. When the source's government is down, every directed edge carries max(volume, `SEA_BOAT_VOL`) × `SEA_EXODUS`. That is the critic's "200 × SEA_EXODUS" for a dead direction, and it keeps F3's exodus for flat routes. Measured as F4: no band moved (§11.9.1). | §11.1, §11.4 |
| 8 | [should] Sea arcs ran between country centres | **Applied.** Every route has `portA`, `portB` and `portNames`. ZDATA carries the coordinates (about 3 KB more), and the UI uses them for arcs and durations. The finaliser measured every port against the 110m shapes: all are within 300 km except five offshore ports the map does not draw, which D-3 lists by name. | §11.4.1, §11.4.2, §11.10.1, §11.11 D-3 |
| 9 | [should] The mpox dates mix report and onset dating | **Applied:** the dating text is replaced; `censoredAtStart: ["CAN"]` and `knownDiscrepancies` (BRA, MEX, USA, ZAF) are added, and so is the current WHO SARS URL. The extraction is unchanged (pre-registered). **Declined:** the optional confirmation-date variant, because it would mean building a second date list by hand after the scores had been seen. | §11.2.2, §11.2.3 |
| 10 | [should] The paired intervals ignored seed noise | **Applied.** `--compare` uses a two-stage bootstrap (seeds within each run set, then countries), and the JSON stores `simSeeds`. The wording is "no measurable change" unless the interval excludes zero. Measured on F4: H1N1 +0.020 [−0.013, +0.051] two-stage, against [−0.000, +0.042] for countries only, so the README will not call it an improvement. | §11.2.5, §11.2.7, §11.8 |
| 11 | [should] "Larger countries" was the wrong word | **Applied.** The text says "mapped countries" or "the 175 countries drawn as shapes", and "small countries drawn as dots"; "larger countries" appears nowhere. The guide explains that the world-falls rule keeps v4's threshold as a map-coverage rule. The tile's sub-line reads "{reached} of {inhabitedCount} reached · world falls at {88} of {175}". | §11.5.1, §11.5.8, §11.10 |
| 12 | [should] Small countries in rankings and in the tooltip | **Applied, with the 1M+ rule** rather than "not a point country": one rule for the end card, `fastestFall` and both leaderboard tabs, stated in the board's footer. Small polygons such as Iceland leave the board too, which matches the end card. `landDeg` becomes `sealDeg`, which counts sea routes for the tooltip's Borders row, the sealed cue, the timeline chip and the Seal button. | §11.5.8, §11.10.1, §11.11 U-3, U-4 |
| 13 | [should] Screening, imported checks and the zombie-flight loophole | **Applied, first option:** screening turns bitten travellers back undiagnosed and alerts nobody; the imported check is clinical confirmation after entry. Both §11.3.5 and the guide say so. This changes no dynamics, whereas merging the channels would have. **Loophole closed:** a country that is denying now, including a denial restarted by the day's arrivals, announces when at least half a zombie gets off a plane, and P3-3 has the case. On F3's data, the fix changed no count in the 36-run set: the case is rare. | §11.3.4, §11.3.5, §11.10.2, §11.11 P3-3 |
| 14 | [could] Count the demo and the Lurker band over the 175 | **Applied.** The engine adds `countriesReachedRule`. §3.1's frame, `pick-demo`, the Lurker band and the README count mapped countries, and the demo and tail report "all · mapped". Seed 441's frame has 16 mapped countries, on its upper bound as on v4. | §11.5.8, §11.8, §11.9.4 |
| 15 | [could] Owners for files that hard-code 177 | **Applied.** §11.0 lists every line and its owner, and gives `tools/climate/validate.mjs` to D. `tools/proto-reference.mjs` is left alone on purpose. | §11.0 |
| 16 | [could] Denying vs undetected outlines | **Applied:** Denying is dash-dot (`4 2 1 2`) in `--zombie-text` and undetected stays dotted (`1 2`) in `--ink-2`, on polygons and on dot rings. The legend says "dash-dot outline = denying". | §11.10.1 |
| 17 | [could] What if a full-set row fails | **Applied, first option.** The full-set targets stay. A failure ships documented in the README and the guide, and the decision goes to the user; nothing is tuned for it. | §11.2.6, §11.9.2, §11.9.3 |
| 18 | [could] Sea-route curation | **Applied:** ESH–ESP renamed "Laayoune and Dakhla – Canary Islands" (the table names it by its ports); MRT–ESP (boat, from Mauritania), FIN–SWE (ferry, `alsoLand`) and GRC–LBY (boat, Libya to Crete) added, with sources and volumes, before any held-out measurement on the new engine; Oceania box widened to `[[110, -48], [190, 12]]`. **Declined:** DMA–LCA. L'Express des Îles calls at Martinique in between, which the model lacks; the leg has no published count; and the flat stand-in would move 3% of Dominica's people a day. | §11.4.2, §11.10.1 |

Other changes made while finalising:
- **F4 measured end to end** on the prototype `.design2/` (deleted; copy in the scratchpad `p3-final/`, with no held-out reference). The §7 bands (Shambler 6/30 contained, HLnc 0.777; Sprinter 30/30 on day 106; Lurker 196 reached, 174 mapped; Revenant 27/30, HLnc 0.466), 200 more runs per strain, New Zealand (0/10, 1/60) and Iceland (17/20, 49/60), the levers, KOR → PRK and India → China, the tail, the demo seed (falls on day 106), the announcement statistics, sea use, the exodus, perf, and COVID and H1N1 on both sets (map 0.744 and 0.732; full 0.734 and 0.751). Every band and target passes. No constant changed.
- **A new data-plumbing row, `denial.flag`,** keeps the DENYING invariant visible in the harness: 29 rows now have a target.
- **The guide's verdict sentences** about mpox and about COVID's airport-size baseline are computed from the scores, so they cannot claim what the new engine's numbers do not show.
- **The F3 tables stay** as the design's record; F4 values sit beside them where they differ.

### 11.15 Builder contracts

The names below are exact. A builder that needs anything not listed asks before inventing it.

**E → everyone (`src/sim.js`):**
- `ZSim.VERSION === "3"`.
- `CONSTANTS` adds `ANN_MEAN 20`, `LEAK_BASE 0.02`, `COVERUP_DAYS 21`, `IMPORT_P 0.3`, `IMPORT_PRE 0.3`, `SEA_FERRY_VOL 2000`, `SEA_BOAT_VOL 200`, `SEA_EXODUS 10`, and moves into it `CROWD_MIN 0.5`, `CROWD_MAX 1.8`, `ROT_REF_C 15`, `ROT_STEP_C 10`, `ROT_FLOOR_C -10`, `LOCK_RESP_MULT 1.5` (used by `createWorld`, `C_MAX`, local dynamics and `explain`; runs unchanged).
- These six expressions stay verbatim in `src/sim.js` (the guide checks them): `Math.round(2 + 8 * (1 - gov[i]))`, `Math.round(1 + 4 * (1 - gov[i]))`, `1 - (0.7 + 0.29 * gov[j])`, `1 - (0.6 + 0.35 * gov[j])`, `zp > 0.03 + 0.12 * g + 0.05 * mil[i]`, `Math.min(24, Math.max(4,`.
- `FLAG.DENYING 16`, set exactly when `status === DETECTED && announceDay < 0 && _annAt ≥ 0` at the end of every step; `VIA[5] "sea"`; `DEFAULT_PARAMS` hooks `denial: true`, `imports: true`, `sea: true` (hidden; `clampParams` → `x !== false`).
- `world.point` (Uint8Array), `world.ruleCount`, `world.seaFrom` (Int32Array n+1), `seaTo` (Int32Array), `seaKind` (Uint8Array: 0 ferry, 1 boat), `seaRoute` (Int32Array, index into `zdata.sea`), `seaVol` (Float64Array, persons a day; 0 on an undocumented direction), `seaShareE`, `seaExShareE` (Float64Array).
- `sim.state.announceDay` (Int16Array, −1), `sim.seaFlowE` (Float64Array per sea edge), `history.announced`, `history.denying`, `history.fallenRule` (in `HIST_KEYS`); flight records' `route` (−1 unless `mode === "sea"`).
- `explain(key).announce = {detectDay, announceDay, denying, plannedDay, leak}`.
- `outcome.summary.countriesFallenRule`, `countriesReachedRule`, `ruleCount`; `fastestFall` over countries of 1M+ people. `runHeadless` results add `countriesReachedRule`, `countriesFallenRule`.
- Events: `coverup` `{delay, detectDay}` (pri 20, 40 at pop0 ≥ 5e7); `exodus` `{routes}` (pri 35).
- `detected.data.{lagDays, imported, from, fromAirport, toAirport, denied, leak, forced: "lockdown"|"collapse"|"fallen", flight, zombies, contained}` (each only where §11.3.6 says); `arrival.data.{via: "sea", route}`; `cleared.data.denied`.
- Private, top-level typed arrays copied by `clone()`: `_annAt` (Int16Array), `_orng` (Uint32Array, seeded `hash32(seed, 2n + i)`). Scratch: `_impA` (Float64Array), `_impEdge` (Int32Array).

**E → D and U (`tools/zdata.mjs`):**
- `buildZData({root, quiet})` keeps its signature. D's tools never import E's internals beyond it and `zdataHash`.
- New export `zdataHash(zdata) → string`: sha256 hex of `JSON.stringify` of the ZDATA without `builtAt`.
- ZDATA: `{version: 4, topo, countries, airports, borders, closedBorders, sea, builtAt}`. Point countries are at indices 177+ in key order, with `point: true`, `shortName = name` and `centroid = [capital.lon, capital.lat]` rounded to 3 decimals.
- `sea[]` rows: `{a, b, kind: "ferry"|"boat", name, vol: [ab, ba], portA: [lon, lat], portB: [lon, lat]}`. `a` and `b` are country keys with `a` before `b` by index, and the rows are sorted. `vol[k]` is a number > 0 (documented, persons a day), `null` (documented, flat stand-in) or `0` (not documented). When the index order differs from the iso3 order, `vol` and the ports are swapped with `a` and `b`.
- `tools/calibrate.mjs --quick` (one seed per preset, for D-6); `tools/pick-demo.mjs 3` scans seeds 1–3. Neither reads a held-out file.

**D → E (data that `tools/zdata.mjs` reads):**
- `data/countries.json` point rows: the existing schema plus `point: true`, `landBorders: [keys]` and `src: {}` (dropped by zdata).
- `data/airports.json` rows may carry `src` (dropped by zdata).
- `data/sea.json`: `{about, source, licence, method, routes}`, where each route is `{a, b, kind: "ferry"|"boat", name, vol: {ISO3: number|null}, volSource?, portA: [lon, lat], portB: [lon, lat], portNames: [string, string], source, alsoLand?: true}`, with iso3 `a < b`, sorted. A ferry's `vol` lists both sides, a boat's one or both. The data have 41 routes (25 ferry, 16 boat, 12 of them one-way).
- `data/borders.json`: the 8 point pairs in `pairs`, the open group "Open by agreement" in `openGroups`, and a new top-level `pointBorders: [{a, b, lenKm, source}]` after `volumeSources`.

**D → E and U (`tools/realism.mjs` and its files):**
- `METRICS` (default, no held-out) adds `"denial", "sea", "islands", "micro", "observe"`. `HELD_OUT_METRICS = ["heldout"]`; `ALL_METRICS = [...METRICS, ...HELD_OUT_METRICS]`.
- CLI: `--baseline-v4`, `--heldout`, `--ladder`, and `--only` over `ALL_METRICS`. `--compare a b` shows held-out rows only with `--heldout`.
- New exports:
  - `BASELINE_V4 = {engine: "tools/baseline-v4/sim.js", zdata: "tools/baseline-v4/zdata.json"}`;
  - `bootstrapRho(sim, real, {B: 2000, seed: 1}) → [lo, hi]`;
  - `bootstrapDelta(before, after, {B: 2000, seed: 1}) → [lo, hi]`, where each argument is `{simSeeds, real}` over the same keys (the two-stage bootstrap of §11.2.5);
  - `arrivalSet(world, ref, {set: "map"|"full", exclude}) → {keys, real, members}` (no simulation);
  - `scoreArrival(ctx, runs, ref, {set, exclude}) → {n, rho, ci90, keys, sim, simSeeds, real, rhoDist, ciDist, rhoPax, ciPax}`;
  - `loadHeldOut(refDir) → {sars, mpox}` (called only when held-out rows are wanted);
  - `dataHashes(root) → {path: sha256}` (the ten files of §11.8).
- Row ids: `covid.rho`, `covid.full`, `covid.baseDist`, `covid.basePax`, `h1n1.rho`, `h1n1.full`, `h1n1.baseDist`, `h1n1.basePax`, `heldout.sarsMap`, `heldout.sarsFull`, `heldout.sarsHK`, `heldout.mpoxMap`, `heldout.mpoxFull`, `heldout.mpoxNGA`, `denial.lagGov`, `denial.lagRegion`, `denial.causes`, `denial.coverups`, `denial.alert`, `denial.flag`, `sea.firstBySea`, `sea.exodus`, `sea.reach`, `islands.nz`, `islands.nz60`, `islands.origin`, `micro.rule`, `micro.ranks`, `micro.fallen`, `observe.covid`, `observe.h1n1`; existing ids unchanged.
- Result JSON (`tools/realism-v4-full.json`, `tools/realism-v5.json`): as today, plus `engine.simSha256`, `engine.zdataSha256` and `options.heldout`. Rows are `{id, metric, label, value, display, target, status, heldOut?}`, and arrival rows add `keys, sim, simSeeds, real, ci90, rhoDist, ciDist, rhoPax, ciPax`. Held-out rows have `heldOut: true` and no `target`.
- `tools/heldout-ladder.json`: `{stages: [{name, rows}], generatedAt, frozen: {files: {path: sha256}, zdataSha256, simSha256}}`, with four stages named "v4", "+ small countries", "+ sea routes" and "+ announcements".
- `tools/heldout-guard.mjs`: a `node --import` preload. It throws `Error("heldout-guard: <path> is a held-out reference")` on reads of paths matching `/data[\\/]reference[\\/](sars-2003|mpox-2022)/`, through `readFileSync`, `readFile`, `promises.readFile`, `openSync`, `open` and `createReadStream`, and calls `syncBuiltinESMExports()`. It exports nothing. From the final review it matches resolved paths and also refuses the stored held-out rows (harness outputs and any `.json`/`.html` carrying `"heldOut": true`); see §11.8.

**D (reference files):**
- `data/reference/sars-2003-first-onset.json`: `{name, source, url, urlLegacy, asOf, revised, measure, licence, use, heldOut: true, exposures, origin: "CHN", month: 11, t0: "2002-11-01", originNote, variants: [{id: "hk", origin: "HKG", month: 2, t0: "2003-02-01", exclude: ["CHN","HKG"], note}], fold, dates, names, totals, notes}`.
- `data/reference/mpox-2022-first-cases.json`: `{name, source, url, repo, licence: "WHO Global Mpox Trends, CC BY-NC-SA 3.0 IGO; republished by Our World in Data", credit: "WHO, via Our World in Data", accessed, sha256, use, heldOut: true, exposures, window: ["2022-05-01","2022-12-31"], origin: "GBR", month: 4, t0: "2022-04-01", originNote, variants: [{id: "nga", origin: "NGA", month: 3, t0: "2022-03-01", note}], fold, excluded: {endemic, aggregated: ["CHN"], afterWindow}, censoredAtStart: ["CAN"], knownDiscrepancies: {BRA, MEX, USA, ZAF}, dates, notes}`.
- `exposures[]` entries: `{stage, date: "YYYY-MM-DD", configs: [string], files: [string], note}`, starting with the three design-stage entries of §11.2.7.
- `covid-first-cases.json` and `h1n1-first-cases.json` gain `fold: {SGP: "MYS", HKG: "CHN", MAC: "CHN"}`, `datesFull`, `dateSourceFull` and `notesFull`; their `dates` stay byte-identical.

**D → U (`tools/realism-v5.json`, which `build.mjs` reads):** the harness JSON above. U copies `{id, label, value, display, target, status, heldOut, rhoDist, rhoPax}` for the ids in `ZREALISM_ROWS` (§11.10.2), and `engine.zsimVersion`, `engine.simSha256` and `engine.zdataSha256`.

**U (page hooks):**
- DOM ids: `btn-guide`, `guide`, `guide-title`, `guide-close`, `guide-toc`, `guide-body`, `help-guide`, `standfirst-n`. Shortcut `G`. Placeholder `<!--@REALISM-->` after `<!--@ZDATA-->`.
- `window.ZREALISM = {version: 1, source: "tools/realism-v5.json", zsimVersion, simSha256, zdataSha256, stale, rows}` or `null`, under 16 KB.
- Classes: `circle.country.point` in `g.points`; `.is-denying` (dash-dot `4 2 1 2`, `--zombie-text`); `chip--denying`; `hum-0`…`hum-5` and `st-0`…`st-5` on dots as on paths. Token `--fx-sea` in all three theme blocks.
- Constants in `app.js`: `GUIDE_FORMULA_FACTS` (`closeLag`, `lockLag`, `airKeep`, `borderStop`, `collapseAt`, `substeps`, each `{text, expr}`), `GUIDE_DERIVED` (`annTypical`, `annBest`, `worldFallsAt`, `seaExodusMin`, `kappaLock`, `sigmaLock`), `REGION_BOX.oceania = [[110, -48], [190, 12]]`. In `build.mjs`: `ZREALISM_ROWS`.
- `.gv` spans: `data-src` is one of `CONSTANTS.<K>`, `PARAM_META.<key>.<field>`, `PRESETS.<id>.params.<key>`, `DEFAULT_PARAMS.<key>`, `world.<name>`, `world.c.<ISO3>`, `zdata.<name>` or `derived.<name>`. `data-fmt` is one of `n`, `pct`, `x`, `inv`, `int`, `days`.
- Map pointer rule: the drawn dot radius first, then the polygon, then the nearest dot within 8 CSS px. Dot radius 2.5 or 2 px × `ptK` = clamp(map.w/1000·√zoom, 0.8, 1.4); the world view clamps dots into the plate. `sealDeg` = land + link + sea edges.

---

## 12. Package 4: regions

Status: design, chosen by the judge (October 2026) from three competing prototypes, reviewed by a critic and finalised (October 2026; §12.14); built and calibrated (October 2026; the result is §12.6.7); final review (October 2026, §12.16: fixes to text, reporting and the page, no value changed). The user then approved four items (2026-10-09, §12.17): decision D1 is option (a), the step rows carry the timing target (§12.5.3); §7 test 8's surveillance check is judged on the §7 set (§7, §12.6.7); a country-level patient zero starts in the region holding the country's busiest airport (§12.3.10); and international air routes attach to the regions that own their airports (§12.3.7). The engine was re-calibrated after the two fixes (one constant, `REG_LOCK` 0.5 → 0.6; §12.6.7). A final fix then resolved the verifiers' issues on those items (§12.17, "Final fix"): records corrected, the guide's wording and one robustness fallback for data the package does not ship, with no harness value changed; the held-out rows were then measured once more. The holdout's definition, whose target passes on runs whose last region is never overrun (§12.16 item 1), is unchanged. This section is the contract for package 4. Where it conflicts with §2–§11, this section wins; the builders fold it into §2–§7 after the package, as packages 1–3 did. The "before" of every comparison is the engine as published after package 3, frozen in `tools/baseline-v5/` (`sim.js`, `zdata.json`; never edited). Calibration compares only against `tools/regions-v5.json`, the default metric list on that engine with no held-out row (§12.5.6, written at integration step 1). `tools/realism-v5.json` (never edited) holds held-out rows: it is opened only for the README comparison at integration step 8.

**The problem.** Each country is one well-mixed pool. Isolated, with responses off, a Sprinter outbreak costs China half its people 31 days after 5 bites, against 18 days for the Netherlands; across the 157 mapped countries of 1M+ people, a pooled regression of that day on log10(area) rises only 8.0 days per tenfold area (judge's measurement; a cross-section, §12.5.2). Remote parts of a big country cannot hold out, because there are no parts. National epidemics cannot have second waves (2 in 8,266 country-epidemics as played; report-only, §11.12). Alemi et al. (2015), on a 3 km US census grid with walking zombies, found most of the US falling within about four weeks while remote low-density areas such as the Rockies were still free after four months.

**The package** splits the 37 largest countries into 273 regions (curation moves this by a few; at most 300). Regions are pools of their own, drawn as dots. The status machine, policy, announcements, flags and the country history stay national, run on the sums.

**What the package can claim.** On prototype B (§12.0), regions make a split country lose half its people later than the same country as one pool: a median 19.5 days later with responses off and 27.5 with them on. They let the remote regions of big countries hold out: a median 135 days between the first and the last regional overrun, in runs where the country loses half its people. They do **not** make that delay grow with area within the split countries: 6.7 and 12.9 days per tenfold area, against a pre-registered 15. The timing target therefore fails as defined, and the user decides how to proceed before the engine is built (decision D1, §12.5.3). Pooled cross-country slopes mix the split step with climate and density effects. They are reported, and the README and the guide never describe them as "days per tenfold area".

### 12.0 The choice: admin-1 regions on raster data ("B+")

Three designers built and measured a prototype each: **A** airport catchments (300 regions in 54 countries), **B** groups of first-level administrative units (273 regions in 37 countries) and **C** population-weighted k-means clusters (122 regions in 35 countries). Every prototype reproduced v5 exactly without regions (judge re-run: 24/24 runs identical for each, and 24/24 for B's `regions: false`). The judge re-ran all three, and v5, on one common instrument (the isolated instrument of §12.5.2: isolated countries, Sprinter, March, 5 bitten in the default region, seeds 1–5, the 157 mapped countries of 1M+ people), plus the demo frame, the island test and interleaved timing on a quiet machine:

| | v5 | A catchment (config C1) | B admin-1 (config p6) | C clusters (config B4) |
|---|---|---|---|---|
| Timing slope, responses off, d/decade [90%] (pooled OLS, all 157) | 8.0 [5.5, 10.6] | 13.2 [10.1, 16.6] | **21.0** [16.6, 26.0] | 11.5 [8.7, 14.3] |
| Timing slope, responses on (pooled OLS) | 9.4 [5.9, 12.9] | 19.9 [13.0, 27.5] | **26.3** [19.5, 33.1] | 17.8 [11.5, 25.0] |
| Structural slope (paired minus v5, pooled over all 157), off · on | 0 · 0 | 4.2 · 9.7 | **10.9 · 17.8** | 3.5 · 8.6 |
| Holdout, ≥ 2M km², responses on: median days (runs ≥ 120), judge's definition | — | 73 (18/43) | **143 (34/45)** | 80 (17/43) |
| Holdout, responses off | — | 33 (5/55) | 113.5 (26/60) | 32 (1/52) |
| Second waves as played (designers' harness runs) | 2/8,266 | 11/8,281 | 89/7,652 | 108/7,953 |
| Demo seed 441: day-20 mapped reached · fall day | 16 · 103 | 16 · 109 | 8 · 114 | 13 · 118 |
| New Zealand · Paraguay by day 180 (Shambler, 10 seeds) | 1 · 10 | 1 · 10 | 0 · 8 | 1 · 10 |
| ms per run, Shambler/Sprinter/Lurker/Revenant (×v5) | 97/27/132/73 | 164/54/231/132 (×1.7–2.0) | 166/58/248/152 (×1.7–2.2) | 111/40/172/109 (×1.1–1.5) |
| Default harness (designers', under the guard) | 29/29 | 26 PASS + 3 perf WARN | 26 PASS + 3 perf WARN | 28 PASS + 1 perf WARN |

**Note from the design review.** The three timing rows above are pooled over all 157 countries, 120 of which are one pool and identical to v5 (their paired difference is 0). They therefore measure mostly the step at the split threshold, plus climate and density effects that v5 already shows (v5 gives 24.5 for Shambler and 26.8 for Lurker on the same pooled instrument). On the definitions this section targets (§12.5.2), B measures: paired slope within the split countries 6.7 [1.2, 13.7] off and 12.9 [0.0, 44.7] on; added delay 19.5 and 27.5 days. A and C were not measured on them. The judge's holdout also counted runs whose national epidemic never reached half-loss (Russia and Kazakhstan, contained rather than held at bay). On the amended definition (§12.5.4) B's holdout is 135 days (24 of 35 runs ≥ 120; 10 runs censored).

**What the ablation showed.** The judge switched B's two delay mechanisms off one at a time (same instrument): without the walkers' travel time (`REG_WALK_KMD` 0) the pooled slopes fall to 15.1 and 18.4 and the holdout to 39 and 63 days; without the road-turning law (`REG_ROAD_KMH` 1e9) to 17.3, 24.4, 49.5 and 94; without both to 15.0, 18.2, 39 and 62, which is where A and C sit. So B's gain comes from its **coupling**, not from its partition: each region is still a well-mixed pool, and a front needs travel time between pools. Walking speed is the decisive constant for the holdout (§12.6.1 has the sweep on the amended definitions).

**What the data check showed.** B's regional populations came from Wikidata (P1082). Summed over the same Natural Earth units from GHS-POP R2023A (judge's raster check at 0.1°), the regional split of the national population moves by more than 10% (total variation) in 10 of the 37 countries: DR Congo 28% (Katanga 6.1% → 21.3%), Mongolia 25%, Mali 22%, Peru 16% (Lima double-counted), the Philippines 13%, Colombia 12%, Sudan 12%, Saudi Arabia 10%, Kazakhstan 10%, Iran 8% (stale ISO codes). The large countries agree within 3.5% (USA 1.4%, Brazil 1.5%, China 2.2%, Russia 2.5%, India 3.5%). Wikidata is also live, so its numbers cannot be rebuilt byte-exact.

**The decision: "B+".**
1. **Partition from B:** regions are groups of Natural Earth 10m admin-1 units (states, provinces, oblasts), chosen by B's rule, made deterministic, plus a short curated file of exceptions and names (§12.2.2). Players and news name states and provinces, and cordons follow them. A's catchments are artefacts of the 383-airport list (a 138M-person "hinterland" around Wuhan, whose airport the list lacks), and C's k-means lines cut metros (Dhaka) and carry names like "Jacksonville" for the US Southeast.
2. **Coupling from B, unchanged in form:** bitten people cross between regions by road and by domestic flight, each under the turning law, and zombies walk between regions in a transit ring at `REG_WALK_KMD` km a day, rotting on the way (§12.3.6). It is the only coupling that meets the holdout target and keeps every existing band. It does not make the added delay grow with area (decision D1).
3. **Data from A and C:** every regional number (people, area, urban share, boundary band populations, border attachment weights) comes from GHS-POP R2023A (CC BY 4.0) on one raster, with no Wikidata (§12.2.3).
4. **Engine layout from A and C:** regions are extra nodes after the countries (§12.3.1). From A also: the isolated-region rule. From A and C: the regional climate is shifted month by month so the population-weighted mean equals the country's shipped climate.
5. **Not taken:** regional crowding `c` or heterogeneity `q` (all three designers broke §7 test 6 with it: New Zealand reached in 5–10 of 10 runs), A's density exponent γ (it bought holdouts only by breaking the Sprinter tail and Revenant bands), C's weak coupling multipliers (`DOM_E` 0.03, `DOM_Z` 0.01: calibration devices with no anchor), and splitting the other countries under 1M km² (a later option, §12.12). Eight countries under 1M km² are split anyway, by the 80M-people rule (§12.2.1).

The prototypes are archived outside the repository in the session scratchpad: `explore-admin1-backup/` (B: `sim.js`, `out/zdata.json`, `prep.py`, harness output `out/realism-p6.txt`), `catchment-proto/` (A) and `grid-c/` (C). The judge's instrument scripts and outputs are in `judge-p4/` (`iso.mjs`, `ana.mjs`, `perf.mjs`, `popcheck.py`, `out/`), the critic's in `critic-p4/` and the finaliser's re-checks in `design2-p4/`. None of them is shipped. No held-out row was computed by any designer, by the judge, by the critic or by the finaliser; §12.6.6 records the reads that touched held-out files.

### 12.1 Decisions at a glance

| Topic | Decision | Evidence (B prototype p6 unless stated) |
|---|---|---|
| Which countries | Mapped, inhabited, not a point country, and (area ≥ 1M km² and pop ≥ 1M) or pop ≥ 80M: 37 countries, 8 of them under 1M km² (BGD DEU JPN NGA PAK PHL TUR VNM, by the 80M rule) | 273 regions; Greenland (< 1M people) and every other country stays one pool; Germany (83M) is split, France (68M) is not |
| How many regions | k = clamp(round(√area/300 + √(pop/1e6)/4), 4, 20), capped by the number of substantial units, raised to fit remote and pinned regions; at most 24 per country and 300 in all | China 20, Russia 17, India 16, USA 15, Brazil 13, Canada 12; a 197-region variant lost the holdout target (108 d) and the demo |
| Region units | Natural Earth 10m admin-1 v5.1.1 (public domain), keyed by NE `adm1_code`; units of other engine countries (Hong Kong, Macao, every point country) removed first; assigned to engine countries by where their people live, grouped by a deterministic merge plus `tools/regions/curation.json` | B's merge with NE `region_sub`/`region` preference; B put Hong Kong's 18 districts into China |
| Regional numbers | GHS-POP R2023A, epoch 2020, 30″ WGS84 (JRC, CC BY 4.0), aggregated to 0.05°; scaled exactly to the country rows | Judge's check: Wikidata shares off by > 10% in 10 of 37 countries |
| Crowding, heterogeneity, containment capacity | National (`c_i`, `q_i`, `Zcap_i` saturating on the country's zombies) | Regional `c` broke test 6 in all three prototypes; regional capacity broke it in B and C |
| What is regional | Compartments, monthly temperature (cold, rot), `pop0` (density floor), hideout capacity, airport weight | — |
| Domestic coupling | Road (bitten, open-border rate × band populations, only those still bitten at the boundary), domestic flights (in-flight turning, national tarmac crews; airport closures ground them too), walkers (transit ring, `REG_WALK_KMD` 20 km a day, rot on the way) | Ablation above; decoupling domestic flights from closures failed the tail band (§12.14, amendment 16) |
| International edges | Same national edges and volumes; departures weighted by region (air by airport access, land by border band, sea by port); arrivals to airport, border-facing or port regions; uniform prevalence gives exactly the v5 flows. **Since the approved fix of item 4 (§12.17):** each air route touching a split country is split by the regions that own its airports, so departures leave from the regions owning the route's departure airports and arrivals land in the region owning its arrival airport | 413 of 879 air records into split countries named an airport outside the landing region; after the fix 0 |
| Status, policy, announcements, flags, levers | National, on the sums (walkers in transit count in the country's Z) | — |
| Patient zero | Default: region 0, the country's most populous; **since the approved fix of item 3 (§12.17), the region holding the country's busiest airport** (`world.rDefault`, `ZSim.defaultRegion`). `seedOutbreak(key, n, {region})` picks another. The arrival-order instruments seed the region holding the documented first-case unit: Hubei (COVID), Veracruz (H1N1), Guangdong (SARS); region 0 where none is documented (§12.5.1) | With that rule: COVID 0.790, H1N1 0.731 (region 0: 0.792, 0.743) |
| Timing target | Pre-registered: `regions.timingOff`, `regions.timingOn` = Theil–Sen slope of the paired added delay on log10(area) within split countries, ≥ 15 days per tenfold area. **Decision D1** (the user): keep it (expected to fail) or move the target to the added delay itself, `regions.timingStepOff`, `regions.timingStepOn` ≥ 15 days (§12.5.3). **Recorded 2026-10-09: option (a)**, the step rows carry the target and the slope rows report that the pre-registered target failed | Slope 6.7 · 12.9 (FAIL); added delay 19.5 · 27.5 days |
| Holdout target | `regions.holdout`: median ≥ 120 days over the runs that reach national half-loss (§12.5.4); `REG_WALK_KMD` tuned within 15–25 only, above the cliff | 135 (24 of 35); 157 at 15 km/day, 113 at 25 |
| Second waves | Report-only, as decided (§11.12); now split by split and one-pool countries | 89/7,652 (83 of them Sprinter, all in split countries) |
| Naming | In the engine API and in visible text, "region" means a sub-national region. Continents keep `world.region`/`world.regionNames` (unchanged) and are called "continents" in text; sub-national state is `sim.rstate` | The critic found both meanings in the API, §3.1, the harness and the UI |
| Cost | Target < 300 ms per 730-day run with full history (was < 250); `runHeadless` < 300 ms (test 12, was 200); the Odds panel runs 10 futures with regions (20 without, 8 on phones), so §8's "under 3 s" holds once the page has warmed up (under 5 s the first time, §12.9 as amended at the final review); hard limit 1000 ms unchanged | 166/58/248/152 ms (judge, quiet machine); 10 futures 1.3/0.6/2.4/1.4 s |
| Page | ZDATA +80 KB, engine +35 KB, app +20 KB: about 950 KB (< 2 MB) | B's ZDATA 314 → 393 KB |
| Scenario codes | `PARAM_META` unchanged: Z2 for the default region; new Z3 adds a region digit and two check characters; Z1 and Z2 still decode | — |

### 12.2 Regions: definition and data (R)

#### 12.2.1 Split countries

A country is split when it is mapped (not `point`), inhabited, and `(areaKm2 ≥ 1e6 && pop ≥ 1e6) || pop ≥ 8e7`. With the shipped rows that is 37 countries: AGO ARG AUS BGD BOL BRA CAN CHN COD COL DEU DZA EGY ETH IDN IND IRN JPN KAZ LBY MEX MLI MNG MRT NER NGA PAK PER PHL RUS SAU SDN TCD TUR USA VNM ZAF. The rule lives in `tools/regions/build.py` (`SPLIT_AREA_KM2 = 1e6`, `SPLIT_MIN_POP = 1e6`, `SPLIT_POP = 8e7`); the engine splits whatever `regions` names (a country with fewer than 2 regions is not split).

Eight of them are under 1M km² and are split by the 80M rule: BGD, DEU, JPN, NGA, PAK, PHL, TUR and VNM. The rule exists because a pool of 80M people or more spans several metropolitan areas hundreds of kilometres apart (Lagos and Kano, Tokyo and Fukuoka, the Ruhr and Munich), so its first wave also needs travel between them. It splits Germany (83M people, 357,000 km², 4 regions in B) and leaves France (68M, 552,000 km²) one pool, which changes European hub behaviour. The harness reports the pooled timing rows with and without these eight (§12.5.2).

#### 12.2.2 Units and grouping

1. **Raster.** GHS-POP 30″ cells are summed into a 0.05° grid (6 × 6 blocks; 7,200 × 3,600 cells): people, and urban people (people in 30″ cells whose density is at least `URBAN_DENS` 1,500 per km², the GHSL urban-centre threshold). The 4,596 NE admin-1 polygons are rasterised on the same grid by cell centre (even–odd point-in-polygon in numpy, §12.2.4).
2. **Units of other engine countries.** Every unit whose NE `adm0_a3` maps to an engine country other than the split country being built is removed from it, and its cells (rasterised from its own polygons) are masked out of every split country before rule 3. This covers Hong Kong's 18 districts (`adm0_a3` HKG, about 7.5M people) and Macao (MAC), which lie inside China's 110m polygon, and the units of every other point country (§11.5). `build.py` maps NE `adm0_a3` to the engine's iso3 through `data/countries.json` plus an exception table for the codes that differ, which it prints; a code with no engine country is left to rule 3.
3. **Unit → country.** A unit belongs to the engine country whose 110m polygon holds most of the unit's people (cells assigned to the nearest country polygon within 3 cells). Units whose people mostly lie in another engine country or in none are dropped and listed (so Puerto Rico is not part of the United States, which B's ISO-prefix rule made it). Populated cells of a split country that no unit covers (coastline differences) go to the nearest unit cell of that country within `SNAP_CELLS` 3; what remains is reported per country and must be under 0.5% of its people.
4. **Components.** Two units are adjacent when their cells touch (4-neighbour) or when cells of both lie within `STRAIT_KM` 25 km across water (a strait pair; Honshu–Hokkaido, Java–Sumatra, Sakhalin). The connected groups of units are the country's components; the main component holds most of its people.
5. **Rule C1, remote parts.** A component is **remote** when it is an exclave (cut off by another country's land: Alaska, Kaliningrad, Cabinda) or more than `REMOTE_KM` 500 km from every other component (Hawaii, Okinawa). A remote component with an airport in `data/airports.json`, a sea route in `data/sea.json` or an international land border becomes one region of its own; one with none of these merges into the region whose cells are nearest (the Andaman and Nicobar Islands, which the airport list lacks). Every other non-main component (Tasmania, the islands of Indonesia and the Philippines) takes part in the merge, adjacent to its nearest component through a **sea link** that serves grouping only and carries no movement. After grouping, every region must have a way in: an internal land or strait adjacency, a domestic-air pair, an international land or link attachment, a sea route, or an airport (A's isolated-region rule; Port Blair had none in A's data). A region that has none merges into its sea-link neighbour.
6. **Rule C2, small units.** A unit under `SMALL_UNIT_KM2` 3,000 km² with an in-country land neighbour merges into the unit with which it shares the longest boundary (Moskva into Moskovskaya, Delhi, Berlin, Mexico City, Buenos Aires city, the ACT, Islamabad, Tokyo). Small islands are handled by C1.
7. **Rule C3, mountain frontiers.** A unit with at most 100 people per km² whose international border cells face, for at least half their length, a pair of the closed list (`data/borders.json` `closed`) with `terrain` ≤ 0.5 is pinned: it groups only with pinned units of its country. With the shipped data those borders are the Himalayan and Pamir pairs with China (India, Nepal, Bhutan, Pakistan, Afghanistan, Tajikistan), so the pins are units such as Ladakh, Sikkim, Arunachal Pradesh, Gilgit-Baltistan and Xizang. This keeps closed-border crossings out of dense regions: B's Punjab-with-Ladakh region raised India → China overland to 5/16 in its p1.
8. **Merge.** Units start as singleton clusters (after C2, with the `join` pairs of the curation file merged and each C1 remote region fixed). Until the country has k clusters (§12.1; k is raised to fit the C1 regions and the pinned groups, at most 24), take the cluster with the smallest score `popShare + areaShare` (ties: the lower anchor code, where the anchor is a cluster's most populous unit) and merge it into the adjacent cluster that minimises `(merged score) × m`, with m = 0.6 when both carry the same non-empty NE `region_sub`, 0.8 when they share `region`, else 1. Pinned clusters merge only with pinned clusters. A merge that would put more than 35% of the country's people in one cluster is skipped while another exists.
9. **Curation file** `tools/regions/curation.json`, R's only hand-made input: `join` (unit pairs that must share a region, each with a reason), `pin` (units that stay separate, each with a reason) and `names` (display names keyed by anchor unit code, required for every multi-unit region: "Northeast", "Mountain West", "Siberia", "Far East", "Northeast India"). A single-unit region takes NE `name_en` (else `name`). **Curation is geographic and administrative only. It is written before the first harness run on the new engine, frozen with the data, and never changed because of a harness result.** Each entry carries its reason. Units are named by NE `adm1_code`.
10. **Order.** Regions of a country are sorted by population, descending; region 0 is the most populous. It was the default patient-zero region until the approved fix of item 3 (§12.17): the default is now the region holding the country's busiest airport (`world.rDefault`, computed by the engine from the data; region 0 in 22 of the 37 split countries). A region's id is its anchor unit's NE `adm1_code` (unique in Natural Earth, for example `CHN-1807`), stable while the anchor stays.

#### 12.2.3 Attributes

- **People:** the region's raster people, scaled so the country's regions sum exactly to its `pop` (the last region takes the rounding), as integers.
- **Area:** raster cell area of the region's cells, scaled to `areaKm2`.
- **urbanPct:** urban people / people per region, logit-shifted by one δ per country so the population-weighted mean equals the country's `urbanPct` (bisection, shares clamped to 0.5–99.5% first). Used only for hideout capacity.
- **Centroid (`lat`, `lon`):** population-weighted mean of the cells' unit vectors (correct across the antimeridian), snapped to the region's most populous cell when it falls outside the region. The UI draws the dot there.
- **Airports:** the IATA codes of the country's `data/airports.json` rows whose coordinates fall in the region (nearest region cell within 50 km, else nearest centroid). About half the regions have none (B: 145 of 273).
- **Capital:** true for the region holding the country's capital coordinates.
- **Climate `tMonthly[12]`:** the package-1 pipeline per region (GeoNames places of the region weighted as in §4.1 step 9, GHCN_CAMS 1991–2020 with the ETOPO1 lapse rate; a region without a place uses the cell at its centroid), then shifted month by month by δ_m = national tMonthly[m] − Σ pop_r·T_r[m]/pop, so the population-weighted mean equals the shipped national value. Rounded to 0.1 °C; the build prints max |δ| (must be ≤ 1.5 °C).
- **Internal adjacency** (per region pair): `lenKm` (shared cell edges, for information and tests), `kmCentroid` (great-circle km between the two centroids; sets walking delay and trip length), `bandA`, `bandB` (people within `BAND_KM` 50 km of the shared boundary on each side, from the raster, ≤ the region's people), `kind` (0 land, 1 strait pair).
- **Border attachments** (per split country, land neighbour and region): f = (people of the region within 50 km of that international border + `BORDER_FLOOR_PER_KM` 1,000 × the region's border km) / the same summed over the country's regions. A neighbour pair of the engine with no raster contact attaches to the region nearest the neighbour's centroid (f = 1).
- **Links** (TUR–CYN, SAU–BHR with the shipped data): the region nearest the partner's centroid.
- **Sea ports:** for every `data/sea.json` route touching a split country, the region holding that side's port.
- **Debit bound.** The attachments make a region's per-person export rates larger than the country's (b = f·pop0_i/pop0_r, §12.3.3). R-4 builds the world from the new data with the shipped constants and checks the worst-case daily debit shares of §12.3.8 (< 0.5 for bitten people and for zombies) before the freeze, so a violation surfaces while the data can still change. B's data gave 0.198 for bitten people (Yukon, mostly the land edge to the United States) and 0.473 for zombies (Yukon across the Alaska border, b = 386).

#### 12.2.4 Inputs, licences, sizes and the pipeline

| Input | Licence | Size | Use |
|---|---|---|---|
| GHS-POP R2023A, E2020, 30″ WGS84 (`GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip`, European Commission JRC; Schiavina et al. 2023) | CC BY 4.0 | 482 MB zip (sha256 `579fb747…9636`) holding a 383 MB GeoTIFF of 43,202 × 21,384 cells (its two columns past 180° repeat the first two; `grid.py` wraps them and reports their 1,422 people) | people, urban people, band populations, border weights |
| Natural Earth 10m admin-1 states and provinces v5.1.1 (`ne_10m_admin_1_states_provinces`, five files) | public domain | 14.9 MB zip (sha256 `efc59726…2b05`) | units, names, `region`/`region_sub`, `adm0_a3` |
| GeoNames cities15000, NOAA GHCN_CAMS, ETOPO1 | as already credited (§4.1) | already in `data/raw/` | climate weights |
| `data/countries-110m.json`, `data/countries.json`, `data/airports.json`, `data/sea.json`, `data/borders.json`, `data/climate.json` | shipped | — | countries, airports, ports, closed borders, national climate |

Nothing ODbL-derived and no Wikidata is used. Raw files go to `data/raw/ghs-pop/` and `data/raw/ne_admin1/` (git-ignored, never inlined). Shipped derived numbers from GHS-POP require the credit "Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0" in the page's "About the data" and in the README. The prototypes' leftovers `data/raw/admin1/` (Wikidata), `data/raw/grid-c/` (a second GHS-POP copy) and `data/raw/ne50/` are unused and may be deleted.

Pipeline (R), rebuilt with:
```
sh tools/regions/fetch.sh            # download from version-specific URLs into data/raw/, verify sha256, unzip
python3 -I tools/regions/grid.py     # GHS-POP tiles → data/raw/regions/grid005.npz (people, urban people)
python3 -I tools/regions/build.py    # units, grouping, attributes → data/raw/regions/regions-geo.json
node tools/regions/build.mjs         # climate, rounding, sorting → data/regions.json (committed)
node tools/regions/build.mjs --check # byte-exact against the committed file
```
- **Version-specific URLs.** `fetch.sh` downloads only from URLs that name the release, and checks each file's sha256 before use:
  - GHS-POP: `https://jeodpp.jrc.ec.europa.eu/ftp/jrc-opendata/GHSL/GHS_POP_GLOBE_R2023A/GHS_POP_E2020_GLOBE_R2023A_4326_30ss/V1-0/GHS_POP_E2020_GLOBE_R2023A_4326_30ss_V1_0.zip` (the path names the release, R2023A, and the version, V1-0).
  - Natural Earth: the five files at tag v5.1.1 of `nvkelso/natural-earth-vector`, `https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.1/10m_cultural/ne_10m_admin_1_states_provinces.<shp|shx|dbf|prj|cpg>`, each with its own pinned sha256. The local copies, from a zip whose VERSION file reads 5.1.1, give shp `c6f5c8b4…cbe4`, shx `37a9e2bc…f350`, dbf `445a8a9b…bba1`, prj `a02a27b1…07c4` and cpg `3ad3031f…9824`. Mirror fallback: the NACIS zip `https://naciscdn.org/naturalearth/10m/cultural/ne_10m_admin_1_states_provinces.zip`, accepted only while its sha256 is `efc59726…2b05`. NACIS replaces that file in place at each release, so a mismatch fails with a message that names the tag URL.
  - No URL was fetched at design time (no download was made). R checks them on the first run. If the tag's files differ from the pinned per-file checksums, R pins the tag's bytes before the freeze and says so in the README.
- **Pinned tools.** `tools/regions/requirements.txt` pins exact versions (`==`) of numpy, scipy (distance transforms, labelling), pyshp and tifffile with imagecodecs (the GeoTIFF's compression). Its first line names the Python minor version (3.12), which `grid.py` and `build.py` assert at start. No GDAL and no Pillow: polygons are rasterised by cell centre in numpy (even–odd rule per ring, vectorised over the ring's bounding box).
- **Tiled reading.** `grid.py` unzips the GeoTIFF into `data/raw/ghs-pop/` and reads it one tile or strip at a time (tifffile, segment by segment), never the whole grid (3.7 GB as float32); peak memory stays under 1 GB.
- **Determinism.** Every step is deterministic (index order, no random seeds), and outputs are rounded (people to integers, km to 0.1, shares to 1e-4, °C to 0.1). Byte-exact rebuilds (`--check`) are promised with the pinned versions only.
- `data/regions.json` is committed, about 110 KB.

#### 12.2.5 `data/regions.json`

```
{ about, sources: [{name, url, licence, sha256}], method: {SPLIT_AREA_KM2, SPLIT_MIN_POP, SPLIT_POP, K_MIN: 4, K_MAX: 20,
  K_CAP: 24, MAX_REGIONS: 300, RES_DEG: 0.05, URBAN_DENS: 1500, SMALL_UNIT_KM2: 3000, STRAIT_KM: 25, REMOTE_KM: 500,
  SNAP_CELLS: 3, BAND_KM: 50, BORDER_FLOOR_PER_KM: 1000}, version: 1,
  regions: [{id, iso3, name, units: [NE adm1_code], pop, areaKm2, urbanPct, lat, lon, capital,
             airports: [IATA], tMonthly: [12], ports: ["ISO3-ISO3" route keys]}],   // by iso3, then pop descending
  adj: [[idA, idB, lenKm, kmCentroid, bandA, bandB, kind]],                         // idA < idB
  borders: [[id, neighbourIso3, f]],
  links: [[id, partnerIso3]],
  seaLinks: [[unitA, unitB, km]],                                                   // C1 grouping links (no movement), report
  excluded: {ISO3: [adm1_code]},                                                    // rule 2: units of other engine countries removed, report
  unassigned: {ISO3: people} }                                                       // snapping residue, report
```

#### 12.2.6 Checks (R, `test/regions.test.mjs` and `tools/check-data.mjs`)

37 split countries; 2–24 regions each; ≤ 300 in all; every unit of a split country in exactly one region; no region unit whose `adm0_a3` maps to a point country or to another engine country; region people sum exactly to the country row; names non-empty and unique within a country; every multi-unit region named in the curation file; every region's units connected by land, strait or a listed C1 sea link; the isolated-region rule; f sums to 1 (±1e-4) for every split country and land neighbour; every sea route touching a split country has its port region; every airport of a split country is in exactly one region; `bandA ≤ pop` of its side; the instrument origin units of §12.5.1 (`CHN-1807`, `MEX-2734`, `CHN-1180`) each in exactly one region of their country; the worst-case debit shares < 0.5; climate |δ| ≤ 1.5 °C; `unassigned` < 0.5% per country; `node tools/regions/build.mjs --check` byte-exact (skipped with a note when `data/raw/regions/` is absent).

### 12.3 Engine (E)

#### 12.3.1 State layout: regions as extra nodes

- `N = n + nR`. **Node k < n is country k; node n + r is region r.** All compartments live in node arrays: `S, E1, E2, Z, C, X, R: Float64Array(N)`, `mode: Uint8Array(N)`.
- For a one-pool country, node i is its pool. For a split country, node i is **not** a pool: it holds the sum of its regions plus its zombies in transit, written after every phase that moves people (seeding, local dynamics, domestic movement, international movement, the rounding after travel).
- `sim.state.S` … `sim.state.R` and `sim.state.mode` are `subarray(0, n)` views of the node arrays, so every national reader (policy, harness, UI) works unchanged; **`sim.rstate`** `= {S, E1, E2, Z, C, X, R, mode}` holds `subarray(n, N)` views. `clone()` copies the buffers and rebuilds the views. (`sim.region` is not used: `world.region` already means a country's continent.)
- Local dynamics loop over nodes 0…N−1 in index order and skip the split countries' nodes. A node's country is `world.nodeCountry[k]`; per-node constants (`pop0`, hideout capacity, monthly temperature, air access) are read from node-indexed arrays, so one kernel serves countries and regions.
- With no regions (`nR` 0) N = n. With the hook `regions: false` every node k < n is a pool, the region nodes stay empty, and `hist.rZ`/`rO` are null. Either way the engine is the v5 engine: P4-0 requires identical runs.
- Chosen for speed and simplicity: one kernel and one loop, contiguous arrays, no per-step allocation, and national sums only for the 37 split countries.

#### 12.3.2 Constants (added to `ZSim.CONSTANTS`; values are B's p6 design values)

```
REG_OPEN_E 2.0       // internal boundary multiplier on LAND_E: an open border (CLASS_OPEN)
REG_WALK 1.0         // internal boundary multiplier on LAND_Z
REG_LOCK 0.5         // martial law's multiplier on bitten road movement between regions (0.6 after the re-calibration of §12.6.7)
REG_ROAD_KMH 60      // road speed: a trip is half the centroid distance at this speed
REG_WALK_KMD 20      // walking zombies cover this many km a day between centroids (anchor: a 10–25 km/day front; tuned within 15–25; calibrated to 23, §12.6.7)
REG_DELAY_MAX 120    // ... and arrive after at most this many days (at least 1)
REG_AIR_MIX 0.25     // share of a split country's international air access spread evenly over its people (0–1)
REG_AIR_IN_MIX 0     // share of international air arrivals spread by population (the rest by airport weight)
REG_DOM_AIR 1        // scale on domestic air volume (1 = the data: airPaxM·(1 − intlShare))
REG_OVERRUN 0.5      // a region is overrun when its open people (S+E1+E2) fall below this share of its people
```
No existing constant and no preset value changes. Regional crowding and heterogeneity have no switch: c and q are national. Calibration (§12.6.7) moved one value: `REG_WALK_KMD` 20 → 23; the re-calibration after the approved fixes (§12.6.7, §12.17) moved one more: `REG_LOCK` 0.5 → 0.6; the others ship at their design values.

#### 12.3.3 `createWorld`

Region arrays (all validated; `createWorld` throws with a clear message on unsorted rows, an unknown country or airport, a split country with one region, people not summing to the country row within 0.5 person, a region with no way in, or a worst-case debit share ≥ 0.5 (§12.3.8)):
- `nR`, `N`, `split: Uint8Array(n)`, `splitCount`, `rFirst: Int32Array(n+1)` (CSR: regions of country i are `rFirst[i]…rFirst[i+1]−1`, empty for one-pool countries), `rCountry: Int32Array(nR)`, `nodeCountry: Int32Array(N)`.
- Per region: `rName` (Array), `rId` (Array), `rPop0`, `rArea`, `rUrban`, `rLat`, `rLon`, `rHideCap` (`pop0_r·(HIDE_BASE + HIDE_RURAL·(1 − u_r))`, rescaled so the regions sum to the country's `hideCap`), `rTM` (nR·12), `rAirW` (share of the country's non-virtual airport paxM; population share when the country has none), `rAirAcc` (`a_r = REG_AIR_MIX + (1 − REG_AIR_MIX)·rAirW_r·pop0_i/pop0_r`; population-weighted mean 1), `rAirIn` (`REG_AIR_IN_MIX·pop0_r/pop0_i + (1 − REG_AIR_IN_MIX)·rAirW_r`): Float64Array(nR); `rCapital: Uint8Array(nR)`.
- **Internal edges**, CSR by source region (`riFrom: Int32Array(nR+1)`, `riTo`, and per edge):
  - `riG` (bitten by road, per person per day before daily factors) = `LAND_E · REG_OPEN_E · min(B_rs, B_sr) / pop0_r`, where B is the band population from the data (`bandA`/`bandB`);
  - `riZ` (walkers, per zombie per day before daily factors) = `LAND_Z · REG_WALK · min(B_rs, B_sr) / pop0_r`, × `LINK_Z_MULT` on a strait pair;
  - `riA` (domestic air, per person per day before daily factors) = `REG_DOM_AIR · Ddom_i · K_rs / W_i / pop0_r`, with `Ddom_i = 1e6 · airPaxM_i · (1 − intlShare_i) / 730`, `K_rs = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM)` over airports p in r and q in s, and `W_i` the same sum over every ordered pair p ≠ q of the country's airports (pairs inside one region count in W and carry nobody between regions);
  - `riKm` (centroid km), `riD` = clamp(round(riKm / REG_WALK_KMD), 1, REG_DELAY_MAX) days;
  - an edge exists when any of riG, riZ, riA is > 0.
- **International attachments** (CSR by national edge): land and link edges `lrFrom`, `lrReg`, `lrF` (f, summing to 1 per edge), `lrB` (`b = f·pop0_i/pop0_r`); sea edges `srFrom`, `srReg` (the port region; f = 1, b = pop0_i/pop0_r). Air uses `rAirAcc` and `rAirIn`.
- `world.rDebitMax = {bitten, zombies, rBitten, rZombies}`: the worst-case daily debit shares of §12.3.8 and the regions where they occur (read by R-4 and P4-12).
- Method `world.rTempAt(r, doy)` (the region's temperature on a day of the year).
- **Added by the approved fixes (§12.17):** `rDefault` (Int32Array n: the global index of a split country's default patient-zero region, the region holding its busiest airport; −1 for a one-pool country); the airport groups `agFrom` (Int32Array n+1), `agReg`, `rGroup` (−1 for a region without an airport); per air edge touching a split country the block `arW` (`arOff`), its busiest airport pairs `arP`, `arQ`, its row sums `adW` (`adOff`, split sources) and column sums `aaW` (`aaOff`, split destinations); `aMinor` (Uint8Array per air edge: under `AIR_MINOR_PER_DAY`) and the minor routes' mean shares per group `adBar`, `aaBar` (§12.3.7). `rAirW`, `rAirAcc` and `rAirIn` keep their values as country-level summaries.
- All national world fields (air network, land shares, sea shares, `borderScale`, `proxyK`, `zLenNorm`) are computed exactly as in v5: regions change no national edge or volume.

#### 12.3.4 Daily step order (replaces §11.6 where it differs)

1. `day += 1`. 2. Temperature (per node), readiness, behaviour (national). 3. Policy (national, unchanged, on the sums). 4. **Local dynamics per node** (§12.3.5), then national sums. 5a. **Domestic movement** in split countries (§12.3.6), from the post-local state. 5b. **International travel** (§12.3.7), from the post-local state of the countries (the sums) as in v5, attached to regions. Both 5a and 5b read the post-local state and write deltas, which are then applied together; the whole people a region can still give to 5b exclude what 5a took from it. Apply; round discrete regions holding fractions (§12.3.8); national sums. 6. Status sweep (national, unchanged), then the region stamps and region events (§12.3.11). 7. Bookkeeping, including the region history rows.

#### 12.3.5 Local dynamics per node

For node k of country i, everything in §2.7 and §10.2–§10.3 is unchanged except where it reads these per-node values:
- **Regional:** temperature `T_k` from `rTM` (cold, rot μ), `pop0_k` (the density floor `Pd = max(P_k, DENS_FLOOR·pop0_k)`, the `min(1, S/pop0)^q` factor), hideout capacity `rHideCap`, the node's compartments and `mode` (DISC_ENTER/DISC_EXIT on the node's M).
- **National (country i):** status, `resp`, `r`, π (curfew), cordon, fear F, learning, G, mil, κ, σ, ω, `c_i`, `q_i`, and containment capacity: `cap_k = σ/(1 + Z_i/Zcap_i)` with Z_i the country's zombies (REG_CAP_NATIONAL in B).
- Sub-step count is the global one (§2.7). Attacks, kills, breaches and comings-out are summed over the country's nodes for fear, learning and the hiding events, which stay national.

#### 12.3.6 Domestic movement (5a; split countries only; skipped when `travel` is false)

Daily factors of country i: `fG = (1 − cordon_i)·(1 − FEAR_LAND·F_i)·(LOCKDOWN ? REG_LOCK : 1)·(govDown ? REFUGEE_MULT : 1)`; `fA = aF_i·(1 − FEAR_AIR·F_i)·(1 − cordon_i)` with `aF_i` the country's airport opening (§2.8 `aOut`: policy closures, a forced-closed override and a collapsed government ground domestic flights as they ground international ones; a forced-open override reopens both); `fZ_r = mobility·cold_r·(1 − CORDON_ZOMBIE·cordon_i)`. The design review kept closures on domestic flights (amendment 16 declined, §12.14); the guide and the README say so.

1. **Walkers arriving.** Zombies due today (transit slot `day mod (REG_DELAY_MAX+1)` of each destination region) join that region's Z. They are whole zombies, so a discrete destination needs no rounding.
2. **Bitten by road.** Per edge r→s, per day: E2 at `fG·riG·g2`, E1 at `fG·riG·g1`, where `x = (2/incubDays)·(riKm/2/REG_ROAD_KMH)/24`, `g2 = e^−x`, `g1 = e^−x(1 + x)`: only travellers still bitten at the boundary cross; the others do not leave. They arrive in the same stage.
3. **Bitten by domestic air.** Per edge, E1 and E2 at `fA·riA`; in-flight turning by §2.8's law over `riKm` (p1, p2, q12); the country's tarmac crews hold `pc_i` of those who turned (to X of the destination). No screening, no imported-case check, no flight record, no zombie-flight notice.
4. **Walkers leaving.** Per edge, zombies at `fZ_r·riZ`. The number leaving a region is whole: `Poisson(Σ rate·Z_r)` in a discrete region, the expected number rounded at random in a continuous one, capped at `floor(Z_r)`; split over edges by sequential binomials ∝ rate. Of k walkers on edge r→s, `Bin(k, e^(−μ_r·riD))` survive the walk (μ at r's temperature today); the rest go to X_r today. Survivors enter transit slot `(day + riD) mod (REG_DELAY_MAX+1)` of s.
5. **Draws.** A region pays in integers when it or any destination of its edges is discrete: one Poisson per kind (road E2, road E1, air E2, air E1) per region, capped by the whole people left, split by sequential binomials; continuous otherwise (expected values). Every domestic draw uses the country's domestic stream (§12.3.13).
- **Zombies in transit** (`sim._trZ`, Float64Array(nR·(REG_DELAY_MAX+1)); `sim._trN`, per country) count in the country's Z and M (detection, martial law, collapse, CLEARED, history, world zombies) and in `massError`; they are in no region. When a run ends or `maxDays` comes, they stay in transit.

#### 12.3.7 International movement (5b)

Edges, volumes, rates, closures, screening, classes, BTS volumes, fear, cordons, the exodus and the stream rules of §2.8, §10.4 and §11.4 are unchanged and national. Regions only decide who leaves and where they land.
- **Air routes by airport owner (the approved fix of item 4, §12.17; it replaces the two items below where they differ).** A split country's *airport groups* are its regions that list an airport (`world.agFrom`, `agReg`; `rGroup[r]` is a region's index among them, −1 without an airport); a one-pool country is one group. Every air edge e touching a split country carries a block `arW` (offset `arOff[e]`): the share `s_ab = K_ab / Σ K` of the route's gravity weight between source group a and destination group b, `K_ab = Σ paxM_p·paxM_q/(d_pq + AIR_D0_KM)` over the airports p of a and q of b (the §2.8 weights split by airport owner), with row sums `adW` (`w_ea`, the departure share of group a) and column sums `aaW` (`v_eb`, the arrival share of group b), and the busiest airport pair of each cell (`arP`, `arQ`; airports with international flights preferred). The reverse edge uses the transposed block. ZDATA is unchanged: the blocks are computed in `createWorld`.
  - **Departures** on route e use `ẽ_e = REG_AIR_MIX·E_i + (1 − REG_AIR_MIX)·pop0_i·Σ_a w_ea·E_a/pop0_a`, i.e. region r gives `a_er = REG_AIR_MIX + (1 − REG_AIR_MIX)·w_er·pop0_i/pop0_r` per bitten person (`w_er` = 0 for a region without an airport). Since `Σ_a w_ea = 1`, a uniform prevalence gives exactly the national flow (P4-5, P4-5b). Integer draws take the travellers from the regions ∝ `a_er·E_r` (§12.3.8's capped allocation); continuous debits are ∝ `a_er·E_r`.
  - **Arrivals** in a split destination land in the group holding the route's arrival airport, conditioned on where the travellers took off: continuous `REG_AIR_MIX·E_i·v_eb + (1 − REG_AIR_MIX)·pop0_i·Σ_a s_ab·E_a/pop0_a`, normalised to the route's arrivals; integer: one joint draw of (a, b) for the move's lead departure region, on the allocation stream. `REG_AIR_IN_MIX` (0 as shipped) still sends that share by people.
  - **Records.** A flight record names the busiest airport pair of the cell it used (`fromAirport` in the group flown from, `toAirport` in `toRegion`); `km` stays the route's (the distance of in-flight turning). After the fix no arrival record names an airport outside its landing region (0 of the records checked for four presets from Brazil, India, China and the United States). A departure record can still name an airport outside the travellers' home region: that is the `REG_AIR_MIX` catchment (a quarter of air access is spread evenly over the country's people, so regions without an airport can fly), 2.5–7% of departure records.
  - **Minor routes, a cost device.** A route touching a split country that carries fewer than `AIR_MINOR_PER_DAY` = 50 travellers a day (60% of those routes; 1.9% of the traffic out of split countries and 1.5% into them) moves its continuous flows by the volume-weighted mean shares of its country's minor routes (`adBar`, `aaBar`, still row sums 1, so exactness holds). Its integer draws, and the records of those integer moves, use the route's own block; its continuous moves, and their records, use the minor-route mean shares (the record's `toRegion` is the destination group with the largest mean arrival share `aaBar`, its departure group is chosen by `adBar`, and it names the busiest airport pair between those two groups), so a record still names where those flows land. It is not a model constant (without it the per-route shares cost about 85 ms per Lurker run).
  - **A split country with no airport in any region** (not the case in the shipped data; added by the final fix, §12.17) makes every region an airport group. Its blocks then carry no gravity weight and fall back to `rAirW` and `rAirIn`, which are population shares for such a country, so its air departures and arrivals go by people, uniform prevalence still gives the national flows, and every arrival reaches a region (P4-13c). Before that fallback such a country had no group: its departures shrank to the `REG_AIR_MIX` share and its continuous arrivals reached no region.
- **Air departures from a split country** (before the fix of item 4). The rates use access-weighted bitten counts `Ẽ1 = Σ_r a_r·E1_r`, `Ẽ2 = Σ_r a_r·E2_r` in place of E1_i, E2_i. Integer: v5's single draw over the discrete edges (capped as §12.3.8 says), then the travellers are taken from regions ∝ `a_r·E_r` (§12.3.8's capped allocation, E2 first within a region). Continuous: debits ∝ `a_r·E_r`.
- **Air arrivals into a split country** (before the fix of item 4). Integer: all of one edge's arrivals on one day land in one region drawn ∝ `rAirIn` on the destination's allocation stream. Continuous: pooled per country and spread ∝ `rAirIn` once after travel. Regions without an airport receive no international air arrivals (with `REG_AIR_IN_MIX` 0). The flight record keeps the route's airports as in v5 (`fromAirport`, `toAirport`); its `toRegion` is drawn by airport weight independently of the route, so `toAirport` lies outside `toRegion` in about half of the records into split countries (final review: 413 of 879, Sprinter from Brazil, seeds 1–10, to day 120; a GRU→CAN record can seed Xinjiang). The page draws the arc to the busiest airport of `toRegion` and names that region in the country's first-case line. Drawing the landing region from the route's destination airport would change the dynamics: it is left for a later package, with a re-calibration and the user's decision. (The user approved it as item 4 on 2026-10-09: see the first item above and §12.17.)
- **Land and links.** For edge e from split i: bitten and zombies leave at the edge's national per-person rate applied to `Ẽ_e = Σ_r b_er·E_r` (and `Z̃_e = Σ_r b_er·Z_r`); debits ∝ `b_er·E_r` (`b_er·Z_r`). Arrivals into split j go to the regions of the reverse edge ∝ its f (integer: one region per edge and day on j's allocation stream; continuous: spread ∝ f once after travel).
- **Sea.** Departures and arrivals use the port region.
- **Exactness.** With every region at the country's prevalence (`E_r/pop0_r` equal), every national flow equals v5's (`Σ_r a_r·pop0_r = pop0_i`, and per air route `Σ_r a_er·pop0_r = pop0_i`, `Σ_r b_er·pop0_r = pop0_i`); test P4-5 checks it to 1e-9 on the fixture and P4-5b on the real regions.
- **Land, links and sea had no attachment mismatch** (checked with the fix of item 4 over more than 11,000 records: every record's regions are the edge's attachments), so they are unchanged.
- **`intl: false`** skips 5b entirely (no air, land, link or sea); domestic movement continues. `travel: false` skips 5a and 5b, as before.

#### 12.3.8 Integer and continuous moves

- A split country's national `mode` (`state.mode[i]`) is 1 exactly when all its regions are discrete. International draws treat the country as discrete only then (§2.8's "either endpoint discrete" rule on national modes).
- **The integer cap.** A national integer draw out of a split country (air: per source and stage; land, link, sea: per edge and stage) is capped by `Σ_q floor(avail_q)` over the attached regions with weight > 0, where `avail_q` is the region's E1, E2 or Z after the 5a debits and after the earlier 5b draws of the day. It is never capped by `floor` of the national sum: a continuous region in a country whose other regions are discrete makes `floor(Σ)` exceed `Σ floor`.
- **The capped allocation.** k travellers are taken from the list in list order (region index order) by sequential binomials ∝ `weight_q·floor(avail_q)`, each capped at `floor(avail_q)`, on the source country's allocation stream. **Remainder pass:** what the caps leave goes, in list order, to the regions that still hold whole people, up to `floor(avail_q)` each. Since k ≤ the cap, the remainder is always placed.
- **Continuous sources** are debited ∝ `weight_q·value_q`. The debit bound keeps every such debit below half of what the region holds.
- **Rounding after travel.** Every discrete region holding a fraction in E1, E2, Z or C is rounded at random (`floor + Bernoulli(frac)`), in region index order and in the order E1, E2, Z, C, on its country's **domestic stream** `_drng[i]`. The residue goes to its S, or to X if S would go negative (as in the mode switch). This is what keeps every node free of `0 < M < 1`.
- **Debit bound.** `createWorld` computes, for every region, the worst-case daily share of its bitten people and of its zombies that 5a and 5b can debit, with every daily factor at its maximum (mobility 1, cold 1, no fear, no cordon, open borders, `REFUGEE_MULT` on road and land, the exodus share on sea): bitten `Σ riG·REFUGEE_MULT + Σ riA + a_r·Σ_e airPerDay_e/pop0_i + Σ_land LAND_E·REFUGEE_MULT·landShareE_e·b_er + Σ_sea LAND_E·max(seaShareE_e, seaExShareE_e)·b_er`; zombies `Σ riZ + Σ_land LAND_Z·landShareZ_e·(link ? LINK_Z_MULT : 1)·b_er`. Either at 0.5 or above throws. `world.rDebitMax` reports both maxima.

#### 12.3.9 What stays national, and how levers reach regions

- Detection hazard on the country's Z + 0.1E (transit included); denial, leaks, imported cases and announcements; airport and border closures; martial law and collapse on the country's Z/P; rebuild; FALLEN when the country's open people < `FALL_FRAC`·pop0 (a region holding more than 10% of the people keeps its country standing); CLEARED after `CLEAR_DAYS` sweeps with the country's M = 0 (transit included); the world-falls rule; fear; learning; hiding events; cordons; every event of §2.9, §10, §11.
- **Levers on regions.** `travelPolicy` acts through the national triggers. An airport closure or a forced-closed override grounds international and domestic flights (`aF`); a forced-open override reopens both. A border closure acts on international land edges only: there is no internal border. Martial law multiplies road movement by `REG_LOCK`. Cordons multiply road and domestic-air movement by (1 − cordon) and walkers by (1 − `CORDON_ZOMBIE`·cordon), the cuts §10.3.7 applies to exports, and β and κ as before in every region. "Hot zones" and "Nationwide" keep their national trigger (a regional trigger is a later option).
- `sim.setOverride(key, …)` takes a country key, as before.

#### 12.3.10 Seeding

`sim.seedOutbreak(key, n = 5, opts = {})`. `opts.region` is an index into the country's regions or a region name (exact, case-insensitive); by default (undefined or null) the country's default region `world.rDefault[i]`, the region holding its busiest airport (largest `paxM`; an airport marked `domestic` counts only when the country has no other; ties go to the earlier region; region 0 when no region lists an airport). It was region 0, the most populous, until the approved fix of item 3 (§12.17). On a split country it throws for an unknown name or an index out of range. On a one-pool country (or any country under `regions: false`), `region` 0 or undefined is accepted and ignored, and any other value throws; under `regions: false` a split country also accepts its default region's index (what `decode` returns for a Z1 or Z2 code). It moves n from S to E1 of that region's node; the country's stamps, `via` 1 and the `outbreak` event are as before, and the region's `firstDay`/`via` are set. For a split country the event text is `Patient zero: {n} people bitten in {Region}, {bareName}` ("… in São Paulo, Brazil"); `data.region` is the region index (−1 on a one-pool country).

#### 12.3.11 Region stamps and events

- `sim.rFirstDay`, `sim.rOverDay`, `sim.rFallDay`: Int16Array(nR), −1 until set. First day with outbreak mass (transit excluded); first day open people < `REG_OVERRUN`·pop0_r; first day open people < `FALL_FRAC`·pop0_r. `sim.rVia`: Uint8Array(nR), the way it was first reached, an index into `ZSim.VIA`, which gains `"road"` (6), `"domestic air"` (7) and `"walkers"` (8).
- **Events** (status sweep, regions in index order; text names regions through `regionNameOf` and countries through `nameOf`). `{Region}` below is `regionNameOf(world, r)`: the plain name, or "the …" for the 41 regions whose name takes the article ("the Northeast", "the Urals"; `tools/zdata.mjs` `THE_REGION_IDS`, the 12th element of a ZDATA region row, `world.rThe`; added at the final review), capitalised at the start of a text ("The Urals is the last free region of Russia"):

| type | pri | data | text |
|---|---|---|---|
| `regionReached` | 10; 25 if pop0_r ≥ 10M | `{region, via, from}` (`from`: the source country for integer air, land, link and sea arrivals; −1 for domestic arrivals and for pooled continuous arrivals, whose `via` is the kind that brought the region the most that day) | road: `Infection reaches {Region}, {bareName}, by road`; domestic air: `… on a domestic flight`; walkers: `The dead walk into {Region}, {bareName}`; air: `Infection lands in {Region}, {bareName}, on a flight from {fromName}` (`from` −1: `… on an international flight`); land and link: `Infection crosses into {Region}, {bareName}, from {fromName}` (`from` −1: `… from abroad`); sea: `Infection reaches {Region}, {bareName}, by sea`. Not for the country's first region reached (its `arrival` or `outbreak` event covers it). |
| `regionFallen` | 20; 40 if pop0_r ≥ 20M | `{region, pop}` | `{Region}, {bareName}, home to {popFmt}, falls` |
| `lastRegion` | 45 | `{region, openFrac}` | `{Region} is the last free region of {name}`: the first day on which, in a split country with ≥ 3 regions, exactly one region of ≥ 100,000 people is not overrun and at least one is overrun. Once per country until it is next CLEARED. |

- `arrival` keeps its text and gains `data.region` (−1 for a one-pool country); flight records gain `fromRegion` and `toRegion` (region index or −1).
- **Index convention.** In event data, flight records, `explain(key).regions[].region` and `outcome.summary.lastStand.region`, `region` is the global region index r (into the `world.r*` arrays and `sim.rstate`). `seedOutbreak`'s `opts.region`, the setup select and Z3's digit use the index within the country's list, `r − rFirst[i]` (0 = the most populous).

#### 12.3.12 History, explain, outcome

- `sim.hist` (when history is on) adds `rZ` and `rO`: Float32Array((maxDays+1)·nR), the region's zombies and open people (S+E1+E2) at the end of each day; index `day·nR + r`. `sim.regionView(day)` returns `{Z, O}` subarray views; `sim.regionHistory(r)` copies. About +1.6 MB per sim at 273 regions and 730 days.
- `HIST_KEYS` adds `regionsReached`, `regionsOverrun`, `regionsFallen` (counts over all regions) and `walkers` (zombies in transit, world).
- **`explain(key)` for a split country.** The national-sum formula misleads there: the zombies sit in overrun regions while the open people are elsewhere (B, Brazil, Sprinter, isolated, responses off: on day 39 the national-sum Rt is 1.76 against 0.69 for the zombie-weighted regional value; day 69, 1.15 against 0.19; USA day 52, 1.34 against 0.99). So:
  - **Regional values.** For region r: `Rt_r` is §2.7's Rt with the region's S, open people Ho_r, Z_r, pop0_r and temperature (cold_r in β, μ_r), and the national β factors, α, κ, σ, ω, q and capture (`σ/(1 + Z_i/Zcap_i)`, transit included in Z_i); `drive_r`, `inflow_r` and `breach_r` are §10.2.8's hiding values with `zp_r = Z_r/Pd_r`.
  - **The country's values.** `Rt` is the zombie-weighted mean `Σ Z_r·Rt_r / Σ Z_r` over its regions (walkers in transit left out); with no zombie in any region, region 0's Rt. `hiding.drive` and `hiding.inflow` are weighted by the open people Ho_r, `hiding.breach` by the hidden people R_r, `hiding.comingOut` is true when the R-weighted `zp` is below `HIDE_SAFE` and R > 0, and `hiding.density` is Ho-weighted; with zero weight, region 0's value. `T`, `beta.cold`, `decay` and every other field stay national (the harness reads `explain(key).T` for the climate rows).
  - With `regions: false`, or for a one-pool country, every v5 field of `explain(key)` is v5's value, `regions` is null and `walking` is 0 (P4-11).
- `explain(key).regions`: for a split country, `[{region, name, pop0, open, Z, T, Rt, firstDay, overDay, fallDay}]`; `null` otherwise. `explain(key).walking`: the country's zombies in transit (0 for a one-pool country).
- `outcome.summary.lastStand`: `{key, region, name, openFrac} | null`, the region of ≥ 1M people in a split country, not fallen, with the highest open share at the outcome (ties: more people). `runHeadless` adds `regionsOverrun`, `regionsFallen`.

#### 12.3.13 Determinism, streams, invariants

- Streams (seeded with `hash32(seed>>>0, ·)`, states in Uint32Arrays copied by `clone()`):
  - country stream i, `hash32(seed, i)` (`_rng`; detection and policy draws, local draws of a one-pool country), unchanged;
  - **air stream** of country i, `hash32(seed, n + i)` (`_arng`, v5's name and seeding, unchanged: every air draw), so P4-0 covers the air draws;
  - announcement stream, `hash32(seed, 2n + i)` (`_orng`), unchanged;
  - **region local stream** r, `hash32(seed, 3n + r)` (`_rrng`, Uint32Array(nR));
  - **domestic stream** of country i, `hash32(seed, 3n + nR + i)` (`_drng`): every 5a draw and the rounding after travel;
  - **allocation stream** of country i, `hash32(seed, 4n + nR + i)` (**`_grng`**): which regions pay international departures and which receive arrivals.
  Travel never draws on a region's local stream.
- Private, top-level typed arrays copied by `clone()`: `_trZ`, `_trN`, `_rrng`, `_drng`, `_grng`, `rFirstDay`, `rOverDay`, `rFallDay`, `rVia`, and the `lastRegion` once-flags (`_lastR`, Uint8Array(n)); `_arng` as in v5.
- **Invariants after every step:** every node compartment ≥ 0; discrete nodes hold integer E1, E2, Z, C; no node and no country has `0 < M < 1` (a country's M includes its transit); `massError()` (all nodes that are pools, plus transit, against W0) < 1e-9; `sim.regionError()` (|Σ regions + transit − national| / W0 over split countries) < 1e-9.

#### 12.3.14 Hooks

`DEFAULT_PARAMS` adds the hidden hooks `regions: true` (false: every country one pool, the world ignores `regions`; identical to v5) and `intl: true` (false: no international movement of any kind; domestic movement continues). Neither is in `PARAM_META` or in codes; `clampParams` makes each `x !== false`.

### 12.4 API changes (exact list for E; R, H and U read these)

| Item | Change |
|---|---|
| `ZSim.VERSION` | `"4"` |
| `ZSim.CONSTANTS` | Adds the ten `REG_*` constants of §12.3.2 |
| `ZSim.VIA` | `["none","origin","air","land","link","sea","road","domestic air","walkers"]` |
| `ZSim.DEFAULT_PARAMS` | Adds hooks `regions: true`, `intl: true` |
| `ZSim.regionNameOf(world, r, opts)` | New (final review): a region's name for running text, "the Northeast" where `world.rThe[r]` is 1; `opts.cap`, `opts.article === false` as in `nameOf` |
| `ZSim.STATUS`, `STATUS_LABEL`, `FLAG`, `PARAM_META`, `PRESETS` | Unchanged. `DEMO` may change seed (§12.6.4) |
| `encode` / `decode` | Z2 unchanged; Z3 adds the region and a check (§12.8). Since the fix of item 3, Z2 means the default region and `decode` returns its index for Z1 and Z2 |
| `world` | Adds `nR`, `N`, `split`, `splitCount`, `rFirst`, `rCountry`, `nodeCountry`, `rName`, `rId`, `rPop0`, `rArea`, `rUrban`, `rLat`, `rLon`, `rHideCap`, `rTM`, `rAirW`, `rAirAcc`, `rAirIn`, `rCapital`, `rThe` (final review), `riFrom`, `riTo`, `riG`, `riZ`, `riA`, `riKm`, `riD`, `lrFrom`, `lrReg`, `lrF`, `lrB`, `srFrom`, `srReg`, `rDebitMax`; method `rTempAt(r, doy)`; and (the approved fixes, §12.17) `rDefault`, `agFrom`, `agReg`, `rGroup`, `arOff`, `arW`, `arP`, `arQ`, `adOff`, `adW`, `aaOff`, `aaW`, `aMinor`, `adBar`, `aaBar`. `world.region` and `world.regionNames` (continents) and every other v5 field are unchanged in value |
| `ZSim.defaultRegion(world, key)` | New (the approved fix of item 3): the index within the country of its default patient-zero region (the busiest airport's; 0 for a one-pool country) |
| `sim.state` | Same names, now `subarray(0, n)` views of the node arrays |
| `sim.rstate` | `{S, E1, E2, Z, C, X, R, mode}` views of nodes n…N−1 |
| `sim.rFirstDay`, `rOverDay`, `rFallDay`, `rVia` | §12.3.11 |
| `sim.seedOutbreak(key, n, opts)` | `opts.region` (index or name; 0 or undefined accepted on a one-pool country); without it, the default region (`world.rDefault`, since the fix of item 3) |
| `sim.hist` | Adds `rZ`, `rO`; `sim.regionView(day)`, `sim.regionHistory(r)` |
| `sim.history` | Adds `regionsReached`, `regionsOverrun`, `regionsFallen`, `walkers` |
| `sim.regionError()` | New |
| `sim.explain(key)` | Split countries: `Rt` and `hiding` weighted over regions (§12.3.12); adds `regions` (with `Rt` per row) and `walking` |
| `outcome.summary` | Adds `lastStand` |
| `runHeadless` result | Adds `regionsOverrun`, `regionsFallen` |
| Events | New `regionReached`, `regionFallen`, `lastRegion`; `outbreak` names the region in a split country; `outbreak.data.region`, `arrival.data.region` |
| Flight records | Add `fromRegion`, `toRegion` |
| Streams | New `_rrng`, `_drng`, `_grng`; `_arng` unchanged (§12.3.13) |
| ZDATA | `version: 5`; new top-level `regions` (§12.15, E → everyone) |

### 12.5 Harness additions (`tools/realism.mjs`, H)

The harness stays engine-agnostic. Feature detection: regions `world.nR > 0`; the hooks `'intl' in ZSim.DEFAULT_PARAMS` (otherwise the instrument uses `travel: false`, which is the same thing on a one-pool engine) and `'regions' in ZSim.DEFAULT_PARAMS` (otherwise the paired rows print "n/a"). `METRICS` gains `"regions"`; the held-out rule is unchanged.

#### 12.5.1 Instrument origins (pre-registered)

The arrival-order instruments seed `seedOutbreak(key, 20)` in their origin country. With regions on, a split origin is seeded in **the region whose units include the documented first-case unit** of the reference, else region 0. The rule is fixed here, before step 1 and before any held-out measurement on the new engine, applies identically to the held-out instruments, and is never revisited after a held-out measurement:

| Reference (row ids) | Origin | First-case unit (NE `adm1_code`) | Source of the place |
|---|---|---|---|
| COVID-19 (`covid.*`, and the other instrument runs that model COVID: `micro.ranks`, `observe.covid`) | CHN | `CHN-1807` Hubei (Wuhan) | WHO Situation Report 1 (21 January 2020), the reference's own source for China |
| H1N1 2009 (`h1n1.*`, `observe.h1n1`) | MEX | `MEX-2734` Veracruz (La Gloria) | the La Gloria outbreak of March–April 2009, home of Mexico's earliest confirmed case (Fraser et al. 2009, Science 324:1557) |
| SARS 2003 (`heldout.sarsMap`, `heldout.sarsFull`) | CHN | `CHN-1180` Guangdong (Foshan) | the reference's `originNote` (first known onset, Foshan, 16 November 2002) |
| SARS variant `hk` (`heldout.sarsHK`) | HKG | — (one pool) | — |
| mpox 2022 (`heldout.mpoxMap`, `heldout.mpoxFull`) | GBR | — (one pool) | — |
| mpox variant `nga` (`heldout.mpoxNGA`) | NGA | none documented: region 0 | the reference names no sub-national place |

- `ORIGIN_UNITS = {covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180"}` is a frozen export of `tools/realism.mjs`. The harness reads `data/regions.json` (a data file, not held-out), finds the region whose `units` hold the code, maps its id through `world.rId` to the index within its country, and passes `{region}` only when `world.nR > 0` and the run has regions on. With regions off, or on v5, it seeds the country as before, so the ladder's "v5" and "regions off" stages stay identical.
- H records the rule in both held-out references' `exposures` before step 1 (§12.6.6).
- Re-checked on B, calibration rows only (§12.14): COVID 0.790 (full 0.773) and H1N1 0.731 (0.749) with the rule, against 0.792 (0.775) and 0.743 (0.759) from region 0. In B, Hubei is grouped with Anhui and Veracruz with four northern states; neither group has an airport in the list.

#### 12.5.2 The isolated instrument and the timing rows

**The isolated instrument** (shared by the timing and holdout rows; fixed seeds, not scaled by `--seeds`):
- Countries: every mapped (not `point`), inhabited country with `pop0 ≥ 1e6` (157 with the shipped data).
- Run: Sprinter preset values, `startMonth` 3, `runOn: true`, `maxDays` 730, `intl: false`, `responses` false (the "off" set) or true (the "on" set), `history: false`; `seedOutbreak(key, 5)` (the default region: region 0 as pre-registered, the region holding the busiest airport since the approved fix of item 3, which covers instruments that seed "a country"; §12.17 gives the rows both ways, and the user may restore region 0, §12.17 "Final fix" issue 2); seeds 1–5. A run steps to day 730. **Paired runs:** the split countries again, same seeds, with `regions: false` (for a one-pool country the two runs are identical by P4-0, so the harness reuses them).
- **Half-loss day:** the first day with `S+E1+E2+R < 0.5·pop0` (national); 731 if none. A country's value v is the median over its 5 runs (the 3rd smallest); it is **censored** when that is 731.
- **Added delay** of split country c: Δ_c = v_c(regions on) − v_c(`regions: false`), defined when both are uncensored.
- **Overrun day** of region r: the first day with `S_r+E1_r+E2_r < REG_OVERRUN·pop0_r`; never = none.
- **Statistics.** Theil–Sen: the median of the pairwise slopes over pairs with distinct x (an even count takes the mean of the two middle values). 90% intervals: 1,000 country resamples on the harness's seeded bootstrap generator (seed 1), 5th and 95th percentiles, with the statistic recomputed per resample.

| Row id | Definition | Target |
|---|---|---|
| `regions.timingOff` | Theil–Sen slope of Δ_c on log10(`areaKm2`) over the split countries uncensored in both, "off" set. Display: slope [90%] (n; censored: iso3 list) | **≥ 15 days per tenfold area** (pre-registered; decision D1) |
| `regions.timingOn` | The same, "on" set | **≥ 15 days per tenfold area** (pre-registered; decision D1) |
| `regions.timingStepOff` | Median Δ_c over the same countries, "off" set. Display: median [90%] (n; k of n gain ≥ 15 days) | report; **≥ 15 days** if D1 is (a) |
| `regions.timingStepOn` | The same, "on" set | report; **≥ 15 days** if D1 is (a) |
| `regions.timingPooledOff` | Cross-country association, "off" set, over the 157 countries: OLS slope of v on log10(area) over the uncensored [90%]; the same with a split indicator (slope, step); Theil–Sen; Theil–Sen with censored countries at 731; each also without the eight countries split by the 80M rule; the `regions: false` OLS | report |
| `regions.timingPooledOn` | The same, "on" set | report |
| `regions.timingDetail` | Within-split Theil–Sen over countries ≥ 1M km² only; the censored countries by name for both sets and both engines; v and Δ for China, India, the USA, Russia, Brazil and the Netherlands | report |

The pooled rows' label reads "cross-country association (not growth with area)". The README and the guide never describe a pooled slope as "days per tenfold area" (§12.7, §12.11). B: `timingOff` 6.7 [1.2, 13.7] (n 32; censored SDN TCD RUS NER MNG), `timingOn` 12.9 [0.0, 44.7] (n 26; 11 censored, among them the USA, Russia, Canada, Australia and Kazakhstan); steps 19.5 (25 of 32 gain ≥ 15) and 27.5 (25 of 26); pooled OLS 21.0 and 26.3 (21.1 and 25.3 without the eight), with a split indicator 12.5 (step 22.1) and 16.1 (27.8); Theil–Sen 15.8 and 18.7; with censored at 731, 17.0 and 24.0; within split countries ≥ 1M km², −1.7 and 12.2.

#### 12.5.3 Decision D1: the timing target (the user, before E starts)

The pre-registered target fails on B: the paired slope is 6.7 off and 12.9 on. Across walking speeds of 10–40 km a day it never exceeds 7.6 on the "off" set; on the "on" set it reaches 15.1–16.2 only at 10–15 km a day, inside a 90% interval that reaches 0. Regions add a near-constant delay to every split country, whatever its area, largely because half-loss needs at least one hop beyond region 0, which holds a median 31% of a split country's people (corrected at the final review: rule 8's 35% cap does not bind small-unit merges or single large units, so region 0 holds more than 35% in 8 countries, up to 56% in Pakistan and 54% in Mongolia). The hop is not the whole story: Pakistan, with 56% in region 0, still gains 24 days with responses off and 65 with them on. The options:
- **(a) An honest target (the finaliser's recommendation).** The targets move to the added delay: `regions.timingStepOff` and `regions.timingStepOn` ≥ 15 days (B: 19.5 and 27.5). `regions.timingOff`/`On` stay as report rows, and the README and the guide say that the delay does not grow with area within the split countries. Nothing else in §12 changes.
- **(b) Change the coupling** so the delay grows with area (for example, more regions per area, or inter-region seeding that slows with region size). This is a new design round (prototype, the judge's instrument, a critic) before E builds §12.3.
- **(c) Keep the target and ship it failing** (the conflict rule, §12.6.2): the README and the guide say it fails, and by how much.

R, H and U start at once under any option; E starts once D1 is recorded here. H implements all seven timing rows either way. `TIMING_TARGET` in `tools/realism.mjs` (`"slope"` for (b) and (c), `"step"` for (a)) selects which pair carries the target, so the harness has 34 rows with a target either way. Until the user decides, `TIMING_TARGET` is `"slope"` (the pre-registered definition).

**Decision (recorded 2026-10-09): option (a).** The user approved it with the four items of §12.17. `TIMING_TARGET` is `"step"`: `regions.timingStepOff` and `regions.timingStepOn` carry the target ≥ 15 days. `regions.timingOff` and `regions.timingOn` are report rows: their target column reads "report (pre-registered target ≥ 15 d per tenfold area: failed)" with their values, and their JSON adds `preRegistered: {target: 15, met: false, carriesTarget: false}`. **Reason:** the pre-registered slope fails at every in-range setting of every region lever (below, and §12.6.7), because regions add a near-constant delay to every split country rather than one that grows with area; option (b) would need a new design round, and option (c) would ship two rows that cannot pass. The README and the guide say plainly that the delay does not grow measurably with area within the split countries (the 90% intervals of both slopes reach zero; the guide's sentence says so only while that holds, and otherwise says that it grows far less than targeted) and that the original, pre-registered target failed. On the re-calibrated engine with the fixes of items 3 and 4 (§12.6.7): added delay 17.0 [16.0, 22.0] days off (24 of 32 split countries gain 15 days or more) and 23.0 [21.0, 38.0] on (24 of 25), PASS; slope 4.2 [0.0, 8.8] off and 9.5 [−0.6, 39.0] on, pre-registered target failed. (Seeded in region 0, as the pre-registered text of §12.5.2 says, the same engine gives 17.5 and 29.0 days, and slopes 5.9 and 10.7: the decision does not depend on the seed region.)

**Status before the decision (built engine, October 2026): not yet recorded.** The engine was built and calibrated under `TIMING_TARGET` `"slope"` (option (b) would have needed a new design round, so the engine is the one options (a) and (c) share). Measured on the calibrated engine and the shipped data (§12.6.7): `regions.timingOff` 5.9 [2.1, 11.7] and `regions.timingOn` 11.3 [−6.1, 38.5] days per tenfold area (FAIL against 15; 5.7–6.1 and 10.1–12.5 at every in-range value of the four region levers), `regions.timingStepOff` 17.5 [15.5, 24.0] and `regions.timingStepOn` 29.5 [21.5, 39.0] days (22 of 32 and 25 of 26 split countries gain 15 days or more). So option (a) passes both of its rows and option (c) ships two failing rows. Recording the decision changes only `TIMING_TARGET` and the `target`/`status` fields of the four timing rows in `tools/realism-v6.json` (no value changes, and the engine and data stay frozen); the README and the guide then say which target the package claims.

#### 12.5.4 The holdout rows

| Row id | Definition | Target |
|---|---|---|
| `regions.holdout` | "On" set. For each split country with `areaKm2 ≥ 2e6` and each run that **reaches national half-loss** (≤ 730) and has at least one overrun region: F1 = the first overrun day of any region; Last = the latest overrun day among its regions of ≥ 100,000 people, 730 for one never overrun; H = Last − F1. Median H over those country-runs. Display: median (n; k ≥ 120; censored: runs without half-loss; no overrun: runs without an overrun region) | **median ≥ 120 days** |
| `regions.holdoutDetail` | The same on the "off" set; on split countries ≥ 1M km²; per-country medians, with the USA called out (the country Alemi et al. studied); the share of people in regions not overrun at F1 + 120 (median, and per country) | report |

The row's display (final review) also gives how many of its runs take Last from a region never overrun by day 730 (the day-730 sentinel), the median over the runs in which every region of 100,000+ people is overrun, and, as before, the countries left out (censored, no overrun region); the JSON adds `never`, `neverBy` and `allOverrun`. The definition and the target are unchanged. Runs that never reach national half-loss are left out because their regions are contained, not held at bay. B, "on" set: 135 days (n 35, 24 ≥ 120; 10 censored runs, Russia and Kazakhstan; 15 runs with no overrun region, the USA, Canada and Australia); 4.4% of people still standing at F1 + 120. "Off" set: 113.5 (26 of 60). The USA has no overrun region with responses on and a holdout of 74 days with them off: the pattern Alemi et al. found in the USA does not appear there. The holdout is set by `REG_WALK_KMD` (§12.6.1): the README and the guide say it is calibrated by the walking speed, not validated against Alemi et al.

#### 12.5.5 Other rows

| Row id | Definition | Target |
|---|---|---|
| `regions.world` | From the `waves` runs (4 presets × the 5 §7 patient zeros × 3 seeds, run on to day 730, history on, read from `hist.rO`): H as in §12.5.4 per split country ≥ 2M km² with an overrun region, as played (to the outcome) and long night (to 730), median and count ≥ 120 per preset | report |
| `regions.origins` | Added at the final review. Outbreaks from the biggest split countries (`ORIGIN_ISO`: China, the United States, India, Russia), each preset, default region (region 0 until the fix of item 3, the busiest airport's region since; the row names it), `runHeadless` with seeds 1–15 (scaled by `--seeds`), once as the engine is and once with `{regions: false}` (= v5 by P4-0): % contained · % fallen per cell; value: the largest shift in either share. On v5 only the one-pool side. Not in `tools/regions-v5.json`, which predates it (its one-pool side is the before) | report |
| `regions.data` | `nR` · split countries · max \|Σ rPop0 − pop0\| · regions with no way in · `world.rDebitMax` | data plumbing: 0, 0 and both maxima < 0.5 |
| `waves.split` | The as-played waves split: waves/epidemics in split countries · in one-pool countries | report only (decided) |
| `perf.*` | Unchanged measurement; target text **"< 300 (hard 1000)"**: PASS < 300, WARN < 1000 | < 300 |
| `perf.futures` | The Odds panel's futures from Brazil per preset (`runHeadless`, one thread; 10 when `world.nR > 0`, else 20, as the page runs them): the slowest preset's total ms | **< 3000** (§8): PASS < 3000, WARN otherwise |
| `demo.frame` | Unchanged values; the label reads "mapped countries reached · continents · detected · air ≤ 3 d" | SPEC §3.1 |

The `denial.lagRegion` label reads "by continent"; its id is unchanged.

On v5 (`--baseline-v5`): the paired timing rows, `regions.holdout`, `regions.holdoutDetail`, `regions.world` and `regions.data` print "n/a" (no `regions` hook, no regions); `regions.timingPooledOff`/`On` and `regions.timingDetail`'s v5 parts compute (pooled OLS 8.0 and 9.4); `perf.futures` measures 20 futures (v5 on the finaliser's machine: 2,678 ms, Lurker). With this package the harness has **34 rows with a target**: the 29 of package 3 (perf restated), the two timing rows that `TIMING_TARGET` selects, `regions.holdout`, `regions.data` and `perf.futures`.

#### 12.5.6 Ladder and files

**Ladder.** `--ladder` now has three stages: "v5" (`--baseline-v5`), "regions off" (this engine, `{regions: false}`) and "+ regions" (with the origin rule of §12.5.1). Stages 1 and 2 must agree on every arrival row (identity; a difference is a bug). `dataHashes` adds `data/regions.json`.

**Files.**
- `tools/regions-v5.json`: `node tools/realism.mjs --baseline-v5 --json tools/regions-v5.json`, the full default metric list (with `regions`) and no `--heldout`. It is the only "before" file calibration reads: its name is outside the guard's held-out pattern, and it holds no `"heldOut": true` (finaliser's check with the package-3 harness: `--baseline-v5 --seeds 2 --json` wrote 164 rows, none held-out, and the file opens under the guard while `tools/realism-v5.json` is refused). Do not name it `realism-v5-*`, which the guard refuses.
- `tools/realism-v6.json`: the calibrated engine, `--heldout --seeds 40`. `tools/heldout-ladder.json`: `--ladder --json`.
- During calibration: `--compare tools/regions-v5.json <after>.json`, never with `--heldout`. `tools/realism-v5.json` is opened only at integration step 8, for the README.

Cost: the instrument is 157 × 5 × 2 runs plus 37 × 5 × 2 paired runs, about 50 s on one core.

### 12.6 Calibration (E, with H's harness)

#### 12.6.1 Starting point, lever sensitivity and thin margins

B's p6 on B's data (default harness, 40 seeds, under the guard; every row PASS except perf, measured under load): COVID ρ 0.792 (full 0.775), H1N1 0.743 (0.759); DMZ 0/16, India → China overland 0/16; BTS ratio 3.94; still bitten after ~1000 km 0.37%; Shambler contained 33.3%, fell 0%, HLnc 0.827; Sprinter fell 100% on day 122; Lurker 174 mapped reached, contained 3.3%; **Revenant fell 93.3%, HLnc 0.485**; **demo fell day 114, first frame 8 mapped countries** · 3 continents · 8 detected · 3 air arrivals (§3.1 lower bound 8); tail Brazil 3.04%, world 30.8%, big fallen 3.4%, 107.5 mapped fallen; **New Zealand 0/10, Paraguay 8/10** (nz60: 4/60, v5 1/60); Iceland 18/20, Nigeria 0/20; denial PASS; DENYING mismatches 0; climate rows unchanged. Report-only rows that moved: flights off, India → Sri Lanka by sea 15/16 → 1/16 and Indonesia → Australia 16/16 → 3/16 (boats leave from the port region, which the outbreak reaches late); Sprinter cordons Off → Nationwide: the world fell in 0 of 6 runs instead of 6 (regions hold, so fewer countries fall); Revenant world humans at day 730 38%. On 230 runs per strain (the §7 set plus seeds 7–46): Shambler contained 26.5%, HLnc 0.829; Sprinter fell 100% (day 122); Lurker contained 0.9%, 174 mapped; Revenant fell 91.3%, **HLnc 0.490**.

**Lever sensitivity** (critic, 19 single-constant variants of B p6, 40-seed harness under the guard; finaliser's additions marked †). Every variant keeps New Zealand 0/10, Paraguay 8/10 (9/10 for `ALPHA0` 0.29) and Sprinter fell 100%:

| Variant | In the ladder? | Revenant HLnc (≤ 0.5) | Demo frame (≥ 8) · fall day (100–130) | Tail, Brazil (1–5%) [range] | Shambler contained (≥ 10%) |
|---|---|---|---|---|---|
| B p6 (`REG_WALK_KMD` 20) | — | 0.485 | 8 · 114 | 3.04% [2.59–5.70] | 33.3% |
| `REG_WALK_KMD` 12 | no (below 15) | 0.491 | 8 · 112 | 3.37% [2.72–5.66] | 26.7% |
| `REG_WALK_KMD` 15 | yes | 0.488 | 8 · 112 | 3.35% [2.72–5.57] | 33.3% |
| `REG_WALK_KMD` 25 | yes | 0.485 | 8 · 114 | 2.96% [2.58–3.24] | 23.3% |
| `REG_WALK_KMD` 40 | no | 0.482 | 8 · 112 | 3.06% [2.43–5.09] | 33.3% |
| `REG_OPEN_E` 1 | yes | 0.487 | 8 · 113 | 3.09% [2.57–3.44] | 33.3% |
| `REG_OPEN_E` 3 | no | 0.481 | 8 · 113 | not run | 26.7% |
| `REG_AIR_MIX` 0 | yes (range now 0–1) | 0.486 | 9 · not recorded | not run | not recorded |
| `REG_AIR_MIX` 1 | yes | 0.493 | **5** · **137** | 3.03% [2.59–3.38] | 30% |
| `REG_LOCK` 0.3 | yes | 0.493 | 8 · 114 | 3.09% [2.57–3.44] | 33.3% |
| `REG_LOCK` 1 | yes | 0.489 | 8 · 109 | 2.85% [2.53–3.51] | 30% |
| `ANN_MEAN` 10 | yes (§11.9.2) | 0.489 | **5** · 112 | 4.24% [2.52–5.62] | 30% |
| `IMPORT_P` 0.6 | yes (§11.9.2) | 0.495 | 8 · 114 | 3.04% [2.59–5.70] | 33.3% |
| `HIDE_EPS` × 1.5 | no (package 2) | 0.490 | 8 · 113 | 2.70% [2.22–3.05] | 33.3% |
| `LEARN_MAX` 1.30 | no (package 2) | 0.496 | 8 · 110 | 2.92% [2.57–3.19] | 33.3% |
| `ALPHA0` 0.29 | no | **0.508** | 9 · 102 | 2.52% [2.37–3.35] | 20% |
| `REG_WALK` 2, `REG_DELAY_MAX` 60 | no (not levers) | 0.483, 0.486 | 8 · 117, 8 · 114 | not run, 3.04% | 33.3% |
| Sea volumes halved | the flat stand-ins only (§11.9.2) | 0.484 | 8 · 112 | 3.04% [2.59–5.64] | 33.3% |
| † Domestic air not grounded by closures (amendment 16) | no | 0.484 | 8 · 111 | **5.62%** [2.52–5.68] | 26.7% |

**Walking speed** (the isolated instrument on the amended definitions, from the judge's and critic's runs; † recomputed by the finaliser):

| `REG_WALK_KMD` | 10 | 12 | 15 | 20 | 25 | 40 |
|---|---|---|---|---|---|---|
| † holdout, "on", runs reaching half-loss: median (≥ 120 of 35) | 252 (35) | 193 (34) | 157 (26) | 135 (24) | 113 (14) | 100 (15 of 39) |
| † holdout, "off": median (≥ 120 of 60) | 177.5 (40) | 169 (40) | 135 (37) | 113.5 (26) | 96 (12) | 74 (5) |
| † people standing at F1 + 120, "on" | 13.0% | 13.0% | 10.7% | 4.4% | 0.0% | 0.0% |
| † paired slope, off · on | 7.6 · 16.2 | 7.2 · 15.1 | 7.3 · 15.8 | 6.7 · 12.9 | 6.2 · 13.6 | 5.3 · 10.8 |
| † added delay, off · on (days) | 20 · 32 | 20 · 31.5 | 20 · 30 | 19.5 · 27.5 | 19 · 27.5 | 17.5 · 25 |
| Judge's holdout definition, "on" (censored runs counted) | 654 | 648 | 166 | 143 | 122 | 104 |

The holdout target therefore holds on B for about 15–22 km a day, and nothing else constrains the walking speed in that range: the target is bought by one calibrated constant, and the README says so. Below 15 km a day the judge's definition jumped to censored values (the cliff). That is why the range is 15–25.

**Thin margins on B** (B+ changes the data, so every number moves and is re-measured):
1. **Demo frame:** 8 mapped countries, the lower bound; only `REG_AIR_MIX` 1 and `ANN_MEAN` 10 move it, both to 5 (FAIL). Remedy: the re-pick (§12.6.4). On B, `tools/pick-demo.mjs` finds 393 of 500 seeds meeting §3.1 (369 also the preferences); the best, seed 61, shows 12 mapped countries on 4 continents and falls on day 115.
2. **Revenant humans left (non-contained):** 0.485 on the §7 set and 0.490 on 230 runs, against ≤ 0.5; no lever in the ladder moves it by more than 0.010 (`IMPORT_P` 0.6: 0.495), and the +0.02 over v5 (0.466) comes from the partition itself. Remedy: none in the ladder; the stop-and-report rule (§12.6.2) applies.
3. **The Sprinter tail, Brazil (1–5%), found by the finaliser.** On B it is bimodal: Brazil's humans left at day 730 sit near 2.4–3.1% when its government collapses (around day 70) and near 5.6–5.7% when it does not (it falls around day 130–140 and its fighters learn). v5 is unimodal (1.87–1.97% over seeds 1–12). On B, seeds 1–6 (the row's seeds) put 2 of 6 runs in the high mode (median 3.04%, PASS) and seeds 1–12 put 6 of 12; the amendment-16 variant put 4 of 6 there (5.62%, FAIL). Which mode a seed takes follows no lever monotonically: `REG_WALK_KMD` 25, `REG_LOCK` 0.3 and 1, `REG_OPEN_E` 1, `HIDE_EPS` × 1.5 and `LEARN_MAX` 1.30 put all 6 seeds low, other variants do not. Remedy: E reports the mode count on seeds 1–12 with every tuning step (§12.6.2); the row stays as defined (6 seeds); if it fails at every in-range setting, the stop-and-report rule applies.
4. **Paraguay** 8/10 (≥ 6) and nz60 4/60 (v5 1/60): flat under every variant.
5. **H1N1** 0.743 (0.731 under the origin rule of §12.5.1), against ≥ 0.70.

#### 12.6.2 Procedure

1. R freezes `data/regions.json` and the curation file (§12.11 step 4). From then on, a change to anything in `data/` repeats §12.11 steps 6 and 8 and logs the exposure.
2. E runs the default harness under `tools/heldout-guard.mjs` with the design values of §12.3.2. If every band of §7 and every row with a target passes, the smallest change is none.
3. Otherwise tune in this order, within these ranges, one at a time, recording each step with `--compare tools/regions-v5.json <after>.json` rows, and the tail's mode count on seeds 1–12 (`tools/calibrate.mjs`), in the comment at the top of `src/sim.js`:
   - `REG_WALK_KMD` within **15–25** (the front-speed anchor, above the cliff): holdout; lower is slower and longer-holding;
   - `REG_OPEN_E` within 1–2: Paraguay, timing;
   - `REG_AIR_MIX` within **0–1**: COVID and H1N1 (1 = departures by population). It is not a demo lever;
   - `REG_LOCK` within 0.3–1;
   - then the package-3 tunables of §11.9.2 in their order.
   Never a preset value, never `c`/`q` per region, never a data value or the curation file, never `REG_ROAD_KMH`, `REG_DELAY_MAX` or `REG_DOM_AIR`, never a lever for the demo frame (the re-pick comes first, §12.6.4), and never because of a held-out row. The sensitivity table of §12.6.1 shows which levers are flat: do not spend the ladder on them.
4. **Conflict rule.** Every existing band and package 1–3 target takes priority over the package-4 targets. If the package-4 targets cannot be met inside the ranges above, the package ships at the best setting that keeps every existing band; the README and the guide say which target failed and by how much, and the decision goes to the user (as §11.2.6 did for full-set rows). Decision D1 (§12.5.3) is taken before E starts, not after calibration.
5. **Stop-and-report rule.** If an existing §7 band or a package 1–3 target fails at every in-range setting of the ladder, E stops and reports to the user with the lever table: each lever's in-range values tried and the failing row's value at each. No range is widened, and no row's definition or seed count is changed, without the user's decision.
6. **Larger seed sets before freezing:** the §7 set plus 200 more runs per strain (seeds 7–46, `tools/calibrate.mjs`), nz60, the tail's seeds 1–12 and the package-4 rows. Every §7 band must pass on the §7 set **and** on the 230-run set; Revenant's humans left is judged on both (30-run noise is about the size of its margin).

#### 12.6.3 Acceptance

Every §7 band (Shambler contained ≥ 10%, fell ≤ 10%, HLnc ≥ 0.65; Sprinter fell ≥ 60%, median fall day ≤ 220; Lurker mapped reached ≥ 120, contained ≤ 25%; Revenant fell ≥ 40%, HLnc ≤ 0.5) on the §7 set and on 230 runs, every one of the 34 harness rows with a target (perf < 300 ms, futures < 3000 ms), `stale: false` in the page, the demo §3.1 criteria, P4-0 identity, invariants over the test runs, and a page under 2 MB. A package-4 target that fails is accepted only under the conflict rule, documented, with the user's decision.

#### 12.6.4 Demo

The re-pick is the first remedy for the frame, before any lever. Keep seed 441 only if, on the calibrated engine, it meets §3.1 and its preferences **and** its first frame shows 10–14 mapped countries. Otherwise take the best-ranked seed of `tools/pick-demo.mjs` (seeds 1–500, criteria unchanged) whose frame shows 10–14 mapped countries (B: seed 441 sat on the bound with 8; seed 61 ranks first with 12). Record the frame, the fall day and the dispatches as §3.1 does. `pick-demo` prints "continents" where it printed "regions". **Result:** seed 436, startDay 20 (seed 441's frame showed 8 mapped countries): 12 mapped countries on 4 continents, the world falls on day 117 (§12.6.7). Re-checked after the approved fixes of §12.17: seed 436 still meets §3.1 and its preferences (11 mapped countries on 3 continents, the world falls on day 110), so it is kept.

#### 12.6.5 After freezing

E writes `tools/realism-v6.json` (`--heldout --seeds 40`) and `tools/heldout-ladder.json` (`--ladder --json`): the first held-out measurement on the new engine, made once. H logs both in the reference files' `exposures`. Held-out rows are read as information, never as a reason to change anything; the origin rule of §12.5.1 is not revisited.

#### 12.6.6 Exposure notes from the design stage

- Designer A ran one text search (`pooled|all strains`) over `tools/realism-v5.json`, which the guard treats as a held-out file; it printed only the two `waves.pooled` lines, so no held-out value was seen. H records it as an `exposures` entry: `{stage: "package-4 design", date: "2026-10-09", configs: [], files: ["tools/realism-v5.json"], note: "a text search printed only waves.pooled lines; no held-out value was seen"}`.
- The judge and the critic computed and read no held-out row.
- The finaliser computed no held-out row. To write the origin rule it read the origin metadata of the two held-out references in `tools/heldout-refs.mjs` (origin countries, months and origin notes; no date and no score). H records the rule itself as an `exposures` entry in both held-out references, before step 1: `{stage: "package-4 design: instrument origin rule", date: "2026-10-09", configs: [], files: [], note: "seed region pre-registered (SPEC §12.5.1): SARS in the region holding CHN-1180 (Guangdong), the Nigeria variant in region 0; fixed before any held-out measurement on the package-4 engine"}`.

#### 12.6.7 Result on the shipped data (built engine)

The calibration ran on E's engine and R's frozen `data/regions.json` (273 regions in 37 countries; worst daily debit shares 0.178 for bitten people and 0.429 for zombies, both in Yukon), on the default metric list with every tool under `tools/heldout-guard.mjs`, and compared only with `tools/regions-v5.json`. No held-out row was computed or read until the engine, the data and the demo were frozen. No preset value changed.

**Step 2, the design values.** Every §7 band passed on the §7 set and on the 230-run set, and 31 of the 34 harness rows with a target passed. Three items failed:
- the Sprinter tail (`tail.brazil`, seeds 1–6): 5.61% against 1–5%, with 8 of seeds 1–12 in the high mode (§12.6.1 thin margin 3);
- the two pre-registered timing rows (D1 not recorded): 6.0 and 12.0 days per tenfold area;
- §7 test 8's surveillance check: contained 1 → 0 of 6 (`npm test`; the levers row of `tools/calibrate.mjs`).

**Step 3, the ladder: one change, `REG_WALK_KMD` 20 → 23.** Walking speed is the first lever, and it was swept across its whole range. For each value the table gives the tail (median of seeds 1–6, and how many of seeds 1–12 are high), the holdout (median days, and how many of 35 runs reach 120), the paired timing slopes and steps (responses off · on), Shambler's containment and Revenant's humans left on the §7 set, and New Zealand · Paraguay by day 180:

| `REG_WALK_KMD` | 15 | 17 | 18 | 19 | 20 (design) | 21 | 22 | **23** | 24 | 25 |
|---|---|---|---|---|---|---|---|---|---|---|
| Tail, Brazil: median · high of 12 | 5.63% · 9 | 5.60% · 9 | 5.58% · 10 | 5.34% · 9 | 5.61% · 8 | 4.24% · 6 | 4.13% · 3 | **4.14% · 2** | 5.28% · 4 | 5.06% · 5 |
| Holdout: median (≥ 120 of 35) | 183 (30) | 164 (30) | 148 (28) | 147 (27) | 134 (25) | 128 (22) | 126 (20) | **140 (20)** | 122 (19) | 119 (17) |
| Timing slope, off · on | 6.0 · 11.8 | 5.9 · 12.2 | 5.8 · 12.2 | 5.8 · 12.2 | 6.0 · 12.0 | 6.0 · 11.3 | 6.0 · 11.8 | **5.9 · 11.3** | 6.0 · 11.0 | 6.1 · 10.1 |
| Added delay (step), off · on | 18 · 31 | 18 · 31 | 18 · 30.5 | 18 · 30.5 | 18 · 30.5 | 18 · 30 | 17.5 · 29.5 | **17.5 · 29.5** | 17.5 · 29 | 17.5 · 29.5 |
| Shambler contained · Revenant HLnc | 23.3% · 0.489 | 26.7% · 0.484 | 23.3% · 0.488 | 26.7% · 0.486 | 23.3% · 0.485 | 20.0% · 0.487 | 30.0% · 0.489 | **26.7% · 0.485** | 23.3% · 0.486 | 23.3% · 0.480 |
| New Zealand · Paraguay | 0 · 6 | 0 · 7 | 1 · 8 | 0 · 7 | 0 · 8 | 1 · 8 | 0 · 6 | **0 · 7** | 1 · 7 | 0 · 7 |

Only 21–23 pass the tail band. 21 fails `P2-2` (seed 2 is high), and 22 puts Paraguay on its bound (6 of 10). So 23 is the smallest change that passes everything it can reach. Brazil's tail is trimodal, not bimodal:
- 2.6–3.4% when its government collapses around day 66–76;
- about 4.9–5.0% when it collapses around day 114–125;
- 5.6–5.7% when it never collapses.

At 23, seeds 1–3 (the ones `P2-2` checks) give 2.97%, 4.87% and 4.94%. The 5% bound is therefore one run's noise away; the engine is deterministic, so this does not flicker. The other region levers were tried at the design walking speed and left at their design values:
- `REG_OPEN_E` 1 and 1.5: 9 of 12 high;
- `REG_LOCK` 0.3, 0.75 and 1: 9, 10 and 10 of 12;
- `REG_AIR_MIX` 0, 0.5 and 1: 7, 6 and 6 of 12.

**What the ladder cannot reach (conflict rule and stop-and-report rule, §12.6.2 items 4 and 5; the user decides):**

1. **The timing slope** (a package-4 target; **decided 2026-10-09: option (a)**, §12.5.3, so the step rows carry the target and the slope rows report the failed pre-registered target). At every in-range value of all four region levers it stays at 5.7–6.1 days per tenfold area off and 10.1–12.5 on. At 23 these are `REG_OPEN_E` 1 · 1.5: 6.0 · 12.2 and 5.7 · 11.3; `REG_LOCK` 0.3 · 1: 5.9 · 12.2 and 5.9 · 12.5. `REG_AIR_MIX` does not act on the isolated instrument (`intl: false`). The added delay is 17.5–18 and 29–31 days throughout. At the time, the package shipped at the best setting that kept every existing band, with `regions.timingOff`/`On` failing (5.9 and 11.3), until the user recorded D1 (§12.5.3; recorded 2026-10-09).
2. **§7 test 8, the surveillance check** (an existing §7 test). Seed 2 at surveillance 0.25 dies out by itself on day 11, in São Paulo's discrete pool, before anything travels: 5 bitten → at most 4 zombies → 0, with one corpse left until the run is contained on day 45. Surveillance 4 contains none of seeds 1–6. No lever of the ladder moves either side: every value in the table above, `REG_OPEN_E` 1/1.5, `REG_LOCK` 0.3/1, `REG_AIR_MIX` 0/0.5/1 and the package-3 tunables `ANN_MEAN` 10/30, `LEAK_BASE` 0.005/0.05, `IMPORT_P` 0.1/0.6 and `IMPORT_PRE` 0.1/0.6 all give 1 → 0. It is chance, not the lever:
   - The lever works on larger sets: Brazil seeds 1–46 give 2 → 2; the §7 set (5 patient zeros × seeds 1–6) gives 4/30 → 7/30, against v5's 5/30 → 8/30; 300 seeds from Brazil, contained by day 120, give 8 → 16 (v5 2 → 8).
   - Early extinction is as likely with regions as without. By day 40, 15 of seeds 1–1,000 die out with regions and 13 with `regions: false`. Region 0 simply draws on its own stream (`_rrng`), so different seeds die out.
   - At the time, the test, its seeds and its definition were unchanged, and `npm test` failed this one check until the user decided (for example to judge it on the §7 set or on seeds 1–46).
   - **Decided (2026-10-09, §12.17 item 2):** the user approved judging the check on the §7 set (30 runs). §7 test 8 records the original 6-run definition, the 1 → 0 result, the evidence that it was chance, and that the change was made after the failure was seen.

**Final values** (`node tools/calibrate.mjs`, under the guard). The 230-run set is in brackets:

| Strain | v5 (§7 set) | Package 4 | Band |
|---|---|---|---|
| Shambler | contained 23.3%, fell 0%, HLnc 0.780 | contained 26.7% (21.3%), fell 0% (0%), HLnc 0.834 (0.830) | ≥ 10%, ≤ 10%, ≥ 0.65 |
| Sprinter | fell 100%, day 106.5 | fell 100% (100%), day 118.5 (121) | ≥ 60%, ≤ 220 |
| Lurker | 174 mapped reached, contained 0% | 174 (174), contained 0% (0%) | ≥ 120, ≤ 25% |
| Revenant | fell 90%, HLnc 0.466 | fell 90% (89%), HLnc 0.485 (0.489) | ≥ 40%, ≤ 0.5 |

Islands and origin:
- New Zealand by day 180: 0 of 10 (seeds 1–60: 6 of 60; v5 1 of 60). Paraguay: 7 of 10.
- Iceland contained 18 of 20, Nigeria 0 of 20. Atto-zombies: 1.

Levers:
- Military ×0.5 → ×2: humans left 0.676 → 1.000.
- Travel Lax → Fortress: humans left 0.835 → 0.893.
- Surveillance ×0.25 → ×4: contained 1 → 0 (above).

Tail (Brazil): 4.14% [2.60–5.58%], 2 of 12 seeds high.

**Harness** (`tools/realism-v6.json`, `--heldout --seeds 40`; before is `tools/regions-v5.json`): 32 of 34 rows with a target pass. The two that fail are `regions.timingOff` and `regions.timingOn`.

| Row | v5 | Package 4 | Target |
|---|---|---|---|
| COVID ρ, map · full | 0.750 · 0.741 | 0.797 [0.742, 0.837] · 0.779 | ≥ 0.70 |
| COVID paired change | — | +0.047 [−0.002, +0.105]: no measurable change | — |
| H1N1 ρ, map · full | 0.733 · 0.752 | 0.717 [0.630, 0.785] · 0.740 | ≥ 0.70 |
| H1N1 paired change | — | −0.016 [−0.048, +0.021]: no measurable change | — |
| DMZ · India → China, flights off | 0/16 · 0/16 | 1/16 · 0/16 | ≤ 2/16 |
| US land ratio · still bitten after ~1000 km | 3.94 · 0.41% | 3.94 · 0.37% | 1.97–7.88 · < 1% |
| Tail: Brazil · world · fallen 50M+ | 1.93% · 28.7% · 2.38% | 4.14% · 30.6% · 3.25% | 1–5% · 20–35% · 1–5% |
| Tail: countries fallen, all · mapped | 126.5 · 112 | 121.5 · 108.5 | keep mapped ≥ 95 |
| Denial · DENYING mismatches · `micro.rule` | pass · 0 · 175 · 88 | pass · 0 · 175 · 88 | — |
| `regions.timingOff` · `regions.timingOn` (days per tenfold area) | n/a | 5.9 [2.1, 11.7] (n 32) · 11.3 [−6.1, 38.5] (n 26) | ≥ 15 (FAIL; D1) |
| `regions.timingStepOff` · `regions.timingStepOn` (days) | n/a | 17.5 [15.5, 24.0] · 29.5 [21.5, 39.0] | report (≥ 15 under D1 (a)) |
| Pooled OLS, off · on (cross-country association) | 8.0 · 9.4 | 19.8 · 24.3 | report |
| `regions.holdout` | n/a | 140 days (n 35; 20 ≥ 120; 5 censored, Kazakhstan; 20 with no overrun region: the USA, Canada, Russia, Australia). Final review: 15 of the 35 runs take Last from a region never overrun (the day-730 sentinel: China, India, Saudi Arabia, 5 each); over the 20 runs in which every region is overrun the median is 109 | ≥ 120 |
| `regions.holdoutDetail` | n/a | off 104 (17 of 54 ≥ 120); ≥ 1M km² 109 · 82.5; USA none with responses on, 67 days with them off; people standing at F1 + 120: 0.16% · 0% | report |
| `regions.data` | n/a | 273 · 37 · 0 · 0 · 0.178 · 0.429 | 0 · 0 · < 0.5 |
| Second waves as played (`waves.pooled`; `waves.split`) | 2 in 8,266 (0 in 1,678 split) | 80 in 7,887 (79 in 1,611 split, 1 in 6,276 one-pool) | report only |
| Demo: frame · fallen by day 120 · end | 16 · 4 · 12 · 2; 98 · 88; day 103 (seed 441) | 12 · 4 · 12 · 6; 101 · 89; day 117 (seed 436) | §3.1; ≥ 6; days 100–130 |
| `perf.*`, ms: Shambler, Sprinter, Lurker, Revenant | 100.5, 27.6, 146.8, 83.4 | 163.0, 54.7, 242.7, 153.6 (final review's re-measurement; 165.3, 55.3, 247.0, 155.7 at Step 6) | < 300 |
| `perf.futures` | 2,730 ms (20 futures) | 2,349 ms (10 futures, Lurker; engine time in Node; 2,383 at Step 6) | < 3000 |

Report rows that moved, from the cause the package expects:
- Sprinter's world falls later (day 118.5, was 106.5) and keeps more people alive (0.460, was 0.363): big countries now fall region by region.
- Revenant leaves more people at day 730 (Brazil 0.86%, was 0.015%).
- Flights off, boats leave from the port region, which the outbreak reaches late: India → Sri Lanka by sea 15/16 → 0/16, Indonesia → Australia 16/16 → 4/16, China → Taiwan 12/16 → 0/16.
- More reached countries are never detected (2.1%, was 1.2%).
- Lurker from the USA: Mexico's share of bitten land movers 78.6% → 57.1%, because the Northeast, where the outbreak starts, borders Canada.
- Sprinter with Nationwide cordons: the world falls in 0 of 6 runs, against 6 of 6 with cordons off.

**Held-out rows** (measured once, after the freeze, 2026-10-09T04:41Z; logged in both references' `exposures`, "package-4 Step 6" and "Step 8"). Two-stage paired changes from `--compare tools/realism-v5.json tools/realism-v6.json --heldout`; the ladder's "v5" and "regions off" stages agree on every row:

| Row | v5 | Package 4 | Paired change |
|---|---|---|---|
| SARS 2003, map set (25) | 0.178 [−0.239, 0.591] | 0.253 [−0.126, 0.625] | +0.075 [−0.108, +0.288] |
| SARS 2003, full set (28) | 0.223 | 0.253 [−0.122, 0.576] | +0.030 [−0.175, +0.246] |
| SARS 2003, Hong Kong variant (27) | 0.130 | 0.164 [−0.194, 0.544] | +0.034 [−0.145, +0.111] |
| mpox 2022, map set (85) | 0.600 [0.457, 0.713] | 0.601 [0.458, 0.714] | +0.001 [−0.044, +0.049] |
| mpox 2022, full set (91) | 0.621 | 0.627 [0.501, 0.733] | +0.006 [−0.033, +0.048] |
| mpox 2022, Nigeria variant (92) | 0.561 | 0.567 [0.418, 0.692] | +0.006 [−0.029, +0.044] |

Every paired change is "no measurable change". The naive baselines are unchanged: SARS distance −0.113 and airport size 0.095; mpox 0.404 and 0.455.

**Demo (§12.6.4):** re-picked. Seed 441 still meets §3.1 and the preferences, but its day-20 frame shows 8 mapped countries.
- `tools/pick-demo.mjs` on seeds 1–500: 397 meet §3.1 and 367 also meet the preferences. It ranks **seed 436** (startDay 20) first.
- Seed 436's first frame shows 12 mapped countries on 4 continents, all 12 detected, 6 air arrivals in the last 3 days and 13 arcs.
- Zombie flights from São Paulo reach the United Kingdom (day 12), South Korea (15), France (16), Mexico and Turkey (17), Japan (18), the United States and Kazakhstan (19), and Tunisia, the United Arab Emirates and India (20). Airport crews contain those into France (14), the United States (15), Germany and the Philippines (16), Bangladesh (17), Argentina and China (18), and Panama and Moldova (20).
- Brazil admits its outbreak on day 15, "after video leaked", and declares martial law the same day. Domestic flights carry the infection to Minas Gerais (day 11) and to four more Brazilian regions by day 20.
- By day 120, 101 countries have fallen, 89 of them mapped. The world falls on day 117, while Brazil itself still stands under martial law: its last stand is Pará and Amapá.

**Performance and page.** Times are for a 730-day run with full history from Brazil:
- quiet machine: 163, 55, 243 and 154 ms (v5 101, 28, 147 and 83; final review's re-measurement);
- the parallel `npm test` load: up to 271 ms for Lurker;
- 10 Lurker futures: 2.35 s of engine time in Node; in a browser page 2.5–2.9 s once warmed up and 3.5–4.5 s the first time (§12.9, amended).

`createWorld` takes 10–20 ms. The page is 1,009 KB after the final review (945 KB at Step 6, before the UI landed), with ZDATA 363 KB and the engine 218 KB.

**Thin margins:**
- Revenant's humans left: 0.485, and 0.489 over 230 runs (≤ 0.5);
- the Sprinter tail's seeds 1–3: 4.94% against 5%;
- H1N1: 0.717 (≥ 0.70);
- Lurker's run time: 243 ms against 300, about 270 ms under test load;
- the futures: 2.35 s of engine time against 3 s (and the first batch in a fresh page, §12.9);
- the holdout: 140 days, with 20 of 35 runs at 120 or more;
- New Zealand over seeds 1–60: 6 of 60, from 1 (report).

**Re-calibration after the approved fixes (October 2026).** The fixes of items 3 and 4 (§12.17) change the dynamics, so the calibration was repeated with the same procedure (§12.6.2): the default metric list, every tool under `tools/heldout-guard.mjs`, compared only with `tools/regions-v5.json` and the frozen package-4 engine (`tools/baseline-v6/`, the "package-4 WIP" column below), and no held-out row computed while tuning. With `TIMING_TARGET` `"step"` (D1) and §7 test 8 re-based (item 2):
- **At the calibrated values** (`REG_WALK_KMD` 23, the other region levers at their design values) every §7 band passed on the §7 set and on 230 runs, and every row with a target but one: the Sprinter tail (`tail.brazil`) was 5.10% against 1–5%, and unit test P2-2 (seeds 1–3, each within 1–5%) failed with 2.97%, 5.64% and 5.59%. The fixes moved the coin flip of thin margin 3 (§12.6.1), not the behaviour: over seeds 1–36 the high mode (> 5%) holds 10 of 36 runs, 9 before the fixes, while seeds 1–12 put 6 in it (2 before). The "middle" mode, a collapse around day 118–125, now sits at 5.0–5.2% (it was 4.9–5.0%).
- **The ladder**, one lever at a time from the calibrated setting, judged on the row (median of seeds 1–6) and on P2-2 (seeds 1–3), with the count of seeds 1–12 in the high mode:

| Lever (at `REG_WALK_KMD` 23 unless swept) | Values: tail median, % (high of 12) | P2-2 |
|---|---|---|
| `REG_WALK_KMD` 15 / 16 / 17 / 18 / 19 / 20 / 21 / 22 / **23** / 24 / 25 | 5.62 (9) / 5.60 (8) / 5.62 (10) / 5.61 (8) / 5.58 (9) / 5.60 (9) / 5.41 (8) / 5.59 (6) / **5.10 (6)** / 4.00 (4) / 5.29 (3) | fails at every value (24: seeds 1 and 3 are 5.60% and 5.63%) |
| `REG_OPEN_E` 1 / 1.25 / 1.5 / 1.75 | 3.98 (5) / 4.01 (5) / 3.99 (5) / 4.97 (5) | fails at every value |
| `REG_AIR_MIX` 0 / 0.1 / 0.2 / 0.3 / 0.4 / 0.5 / 0.75 / 1 | 4.13 (5) / 4.50 (4) / 4.16 (4) / 4.21 (2) / 4.06 (3) / 4.43 (5) / 4.45 (4) / 3.10 (5) | fails at every value |
| `REG_LOCK` 0.3 / 0.4 / **0.5** / 0.55 / **0.6** / 0.65 / 0.7 / 0.75 / 0.8 / 0.9 / 1 | 4.01 (5) / 4.00 (5) / **5.10 (6)** / 4.26 (3) / **3.24 (2)** / 3.26 (2) / 3.26 (1) / 3.95 (2) / 4.24 (3) / 4.14 (2) / 4.22 (5) | passes at 0.6, 0.65 and 0.7 only |

- **One change: `REG_LOCK` 0.5 → 0.6** (martial law's multiplier on bitten road movement between regions; range 0.3–1), the smallest step that passes the row and P2-2. 0.65 and 0.7 also pass every band and target (Shambler contained 20%, Paraguay 8 of 10, holdout 126 days at both). At 0.6 the tail is 3.24% (seeds 1–3: 2.93%, 2.86%, 3.55%), with 2 of seeds 1–12 and 7 of seeds 1–36 in the high mode. Like `REG_WALK_KMD` 23 before it, this setting is chosen where the per-seed coin flip lands inside the band: the tail stays one run's noise from its bound, and the README says so.
- **Bands and targets**, package-4 WIP (the engine of §12.16) → with the fixes at the calibrated values → re-calibrated (now). The 230-run set is in brackets; perf is on a quiet machine:

| Row | Package-4 WIP | Fixes, `REG_LOCK` 0.5 | Now (`REG_LOCK` 0.6) | Band or target |
|---|---|---|---|---|
| Shambler contained · humans left (non-contained) | 26.7% (21.3%) · 0.834 (0.830) | 23.3% (22%) · 0.833 (0.830) | 23.3% (23%) · 0.829 (0.828) | ≥ 10% · ≥ 0.65 |
| Sprinter fell · fall day | 100% · 118.5 (121) | 100% · 119.5 (121) | 100% · 119.5 (120) | ≥ 60% · ≤ 220 |
| Lurker mapped reached · contained | 174 · 0% | 174 · 0% | 174 (174) · 0% (0%) | ≥ 120 · ≤ 25% |
| Revenant fell · humans left (non-contained) | 90% (89%) · 0.485 (0.489) | 83% (87%) · 0.480 (0.487) | 83% (87%) · 0.482 (0.486) | ≥ 40% · ≤ 0.5 |
| Tail, Brazil (seeds 1–6) · P2-2 (seeds 1–3) | 4.14% · 2.97, 4.87, 4.94% | **5.10% · 2.97, 5.64, 5.59% (FAIL)** | 3.24% · 2.93, 2.86, 3.55% | 1–5% |
| Tail: world · fallen 50M+ · mapped fallen | 30.6% · 3.25% · 108.5 | 30.8% · 4.04% · 107 | 30.8% · 3.63% · 107.5 | 20–35% · 1–5% · ≥ 95 |
| New Zealand · Paraguay by day 180 (nz60) | 0 · 7 of 10 (6/60) | 0 · 7 (5/60) | 0 · 7 (5/60) | ≤ 2 · ≥ 6 |
| Iceland · Nigeria contained | 18 · 0 of 20 | 18 · 0 | 18 · 0 | ≥ 10 · ≤ 2 |
| Levers: military · travel (Brazil, 6 runs) · surveillance (§7 set, 30 runs) | 0.676 → 1.000 · 0.835 → 0.893 · 4 → 7 | 0.675 → 1.000 · 0.835 → 0.883 · 4 → 7 | 0.674 → 1.000 · 0.833 → 0.886 · 4 → 8 | ≥ +0.15 · ≥ · ≥ |
| COVID ρ (full) · H1N1 ρ (full) | 0.797 (0.779) · 0.717 (0.740) | 0.798 (0.778) · 0.712 (0.734) | 0.798 (0.778) · 0.712 (0.734) | ≥ 0.70 |
| DMZ · India → China, flights off | 1/16 · 0/16 | 0/16 · 0/16 | 0/16 · 1/16 | ≤ 2/16 |
| US land ratio · still bitten after ~1000 km · climate | 3.94 · 0.37% · pass | 3.94 · 0.38% · pass | 3.94 · 0.37% · pass | 1.97–7.88 · < 1% |
| Denial · DENYING mismatches · `micro.rule` | pass · 0 · 175 · 88 | pass · 0 · 175 · 88 | pass · 0 · 175 · 88 | — |
| Demo 436: frame (mapped · continents · detected · air) · fallen by day 120 · end | 12 · 4 · 12 · 6 · 101 · day 117 | 11 · 3 · 11 · 4 · 99 · day 110 | 11 · 3 · 11 · 4 · 100 · day 110 | §3.1 · ≥ 6 · 100–130 |
| `regions.timingStepOff` · `On` (target under D1) | 17.5 · 29.5 | 17.0 · 25.0 | 17.0 [16.0, 22.0] · 23.0 [21.0, 38.0] | ≥ 15 days |
| `regions.timingOff` · `On` (pre-registered, report) | 5.9 · 11.3 | 4.2 · 11.9 | 4.2 [0.0, 8.8] · 9.5 [−0.6, 39.0] | pre-registered ≥ 15: failed |
| `regions.holdout` (runs ≥ 120; at the day-730 sentinel; all-overrun median) | 140 (20 of 35; 15; 109, n 20) | 129 (21; 9; 113, n 26) | 126 (21; 8; 119, n 27) | ≥ 120 days |
| `regions.data` | 273 · 37 · 0 · 0 · 0.178 · 0.429 | same | same | 0 · 0 · < 0.5 |
| Perf, ms: Shambler, Sprinter, Lurker, Revenant · 10 futures | 163, 55, 243, 154 · 2,349 | 178, 78, 274, 171 · 2,572 | 180, 68–77, 269–273, 163 · 2,582–2,596 | < 300 · < 3,000 |

  So 34 of the 34 rows with a target pass. The perf rows are the quiet-machine measurement (`--only perf`, twice): in the full harness run, with `tools/calibrate.mjs` running beside it, Lurker read 310 ms (a WARN), as loaded runs did before (296 ms on the WIP engine, 332 ms with the fixes at `REG_LOCK` 0.5). Report rows that moved: `regions.origins` (§12.17 item 3); Mexico's share of bitten US land movers 57% → 84% (the default US region is now the South Atlantic, which has no land border; equal prevalence gives 79.8%); India → Sri Lanka by sea, flights off, 0/16 → 13/16 (India's default region is now Delhi and the Northwest, whose domestic airport, DEL, lets domestic flights carry the outbreak south toward the port region: with domestic flights off, Delhi gives 0 of 16, and Uttar Pradesh, which has no airport, gives 2 of 16; corrected at the final fix, which first read it as distance to the port, although Delhi's centroid is farther from Southern India than Uttar Pradesh's); the holdout's responses-off detail 104 → 84.5 days; second waves as played 80 in 7,887 → 73 in 7,693 (72 of them in split countries).
- **The demo** (§12.6.4) is kept: seed 436, startDay 20, still meets §3.1 and its preferences (`tools/pick-demo.mjs` on seeds 1–500: 397 meet §3.1 and 363 also the preferences; the scan ranks others first, but the rule is to re-pick only a seed that no longer qualifies). Its first frame shows 11 mapped countries on 3 continents, all detected, 4 air arrivals in the last 3 days and 12 arcs: zombie flights from São Paulo reach the United Kingdom (day 12), South Korea (15), France (16), Mexico (17, from Belo Horizonte), Turkey and Paraguay (17), China (18), and Canada, the United States and Belgium (19). Domestic flights carry the infection to Minas Gerais (day 11) and four more Brazilian regions by day 20. Brazil admits its outbreak on day 15 after a leak and declares martial law the same day, collapses on day 65 and falls on day 102. By day 120, 100 countries have fallen, 89 of them mapped; the world falls on day 110, and the last stand is Bavaria, Germany.
- **Tests:** `npm test` passes the engine, data and region tests (140 of 140, including the re-based test 8: 4 → 8 of 30, and P2-2); the realism and build tests are listed in §12.17.

### 12.7 UI hooks (U)

- **Region dots.** `g.regions` above the country paths and below the point-country dots; one `circle.region` per region of a split country at (`rLon`, `rLat`). Radius per dot: `r_k = min(base_k·ptK, nn_k/2.5)` CSS px, where `base_k = clamp(1.2 + 0.35·√(pop0_r/1e6), 1.5, 4.5)` and `nn_k` is the projected distance to the nearest other visible region dot, so no two region dots overlap. A dot with `r_k < 1` px is not drawn. Class by phase from `hist.rO`, `hist.rZ` and the stamps on the viewed day: `rg-0` untouched, `rg-1` infected, `rg-2` overrun, `rg-3` fallen; `is-pz` on the patient-zero region; `is-last` on a country's last free region. The country fill stays national. A dot whose centroid falls outside its country's 110m polygon is moved to the nearest point inside it (as the world view clamps point-country dots into the plate).
- **When dots show.** The selected country's regions always; every split country's regions when the map is zoomed to ≥ 1.5 (every continent chip) at any width above phone width; none in the plain world view. At phone width (< 600 px) only the selected country's. (Amended at the final review: the first rule also required a map at least 1,000 px wide at zoom 1.5–2, which the map plate, at most 1,008 px, reaches only in windows of about 1,432 px or more, so at 1,024–1,430 px the South America, Africa and Asia chips (zoom 1.65–1.86) showed no dots. The radius rule already rules out overlap and hides dots under 1 px, so the width gate added nothing. U4-2 runs at 1,280 px as well.) (At 368 px, `ptK` is 0.8 and the median spacing of region centroids is 1.5–2 px for Bangladesh, Colombia, Nigeria, Pakistan and Egypt: the radius rule hides such dots until a chip zoom separates them.)
- **Pointer rule** (extends §11.15): point-country dot within its drawn radius, then a visible region dot within its drawn radius, then the polygon, then the nearest point dot within 8 CSS px. A region dot never steals a click outside its radius. **On phones (< 600 px or a coarse pointer), region dots are display-only:** they are never pointer targets (a tap there hits the country), and the Regions list is the way to pick a region.
- **Tooltip** on a region dot: `{Region}, {Country} · {pop} · {open}% in the open · reached day {d}` (or "untouched"), plus "overrun day {d}" / "fell day {d}".
- **Country panel.** A "Regions" list for split countries (`#panel-regions`): rows by population, each with the name, an open-humans bar, and day-reached/overrun/fell chips; the last free region highlighted; clicking a row highlights its dot. A final row "Walking between regions" shows the zombies in transit (`explain(key).walking`), so the rows' zombies sum to the national count. On phones the list shows the 8 largest and a "Show all (N)" button.
- **Why text.** `renderWhy` keeps reading `explain(key).Rt` and `hiding`, which are region-weighted for a split country (§12.3.12).
- **Setup drawer.** A "Start in" select (`#setup-region`) for split countries, default "Most populous: {Region}"; a non-default choice writes a Z3 code. (Since the fix of item 3, §12.17: the default is `ZSim.defaultRegion`, labelled for its airport, for example "Busiest airport: {Region}"; the setup passes the chosen region whenever it seeds a split country.)
- **Feed.** Region events with pri ≥ 25 enter the dispatch feed; all appear in the panel's history.
- **End card.** "Last stand: {Region}, {Country} ({open}% in the open)" from `summary.lastStand`.
- **Odds.** The futures count is `isPhone() ? 8 : (world.nR > 0 ? 10 : 20)`; the buttons and the blurb say the number, as now ("Run 10 futures"). §8's "under 3 s" holds with it once the page has warmed up (B: 10 Lurker futures from Brazil take 2.4 s of engine time); the first batch in a fresh page takes longer (§12.9, amended at the final review).
- **Wording.** "Region" in visible text means a sub-national region only. The chips' group label becomes `aria-label="Zoom to continent"` (ids `#region-chips` and `data-region` are unchanged), and any guide text that says "region" for a continent says "continent". Every element that shows sub-national region text carries the attribute `data-regional`: the region hooks below, region tooltips, region event items in the feed and the history, and the end card's last-stand line.
- **Guide.** A "Regions" section (`#guide-regions`) read from the engine: `world.nR`, `world.splitCount`, the split rule (with the 80M rule and why), what is regional and what is national, the three couplings with `REG_WALK_KMD`, `REG_DELAY_MAX` and `REG_ROAD_KMH`, that airport closures ground domestic flights too, and the region rows from `ZREALISM`:
  - timing in the step's words, over the countries the step rows measure: "In the {nOn} split countries that lose half their people both as regions and as one crowd with responses on ({nOff} with responses off), losing half the people takes a median {stepOn} days longer than it would as one crowd ({stepOff} with responses off)", then (decision D1, option (a), since the approved items of §12.17) "That added delay is what regions claim, and it meets its target (≥ 15 days) with responses on and off" (read from the step rows' status), and, while both slope rows miss their pre-registered 15, "It does not grow measurably with area within the split countries." when both slopes' 90% intervals reach zero (else "It grows far less with area than we set out to show."), "Before building regions we set ourselves a target of 15 days more for every tenfold increase in a split country's area, and that target failed: the delay changes by {slopeOn} days per tenfold area with responses on and {slopeOff} with them off, and the 90% intervals of both reach zero (from {loOn} and {loOff}). Regions add a step, not a slope, so after that failure the added delay itself became the target." (When a slope met 15: "Within those countries the delay grows with area: …".) The slope rows in the table show "Pre-registered: ≥ 15 d per tenfold area (report)" and "Failed". Pooled slopes are never shown as "days per tenfold area". (The template before D1 read "The delay grows only a little with area: … short of the 15 targeted"; the final fix added "measurably … within the split countries" and the last clause, so the guide does not put a flat claim beside positive slopes and says which target replaced the failed one.) (Amended at the final review: the first template said "the {splitCount} split countries", but the step's median covers only those uncensored both ways, and it said the delay "does not grow with area" beside a responses-off slope whose interval excludes 0.);
  - the holdout: "In countries of 2M km² or more, in runs where the country loses half its people, the last region of 100,000 people or more is overrun a median {H} days after the first, or is never overrun by day 730, which then counts as day 730: that is the case in {never} of those {n} runs. Over the {nAll} runs in which every region is overrun, the median is {HAll} days. {Countries with no measured run} never count: none of their regions is overrun, or they never lose half their people. This is set by the walking speed ({REG_WALK_KMD} km a day), which is calibrated, not measured." Then, from `regions.holdoutDetail`: "Alemi et al. found remote areas of the United States holding out; in this model the United States shows {a last stand of {H_USA} days | no last stand} with responses {on|off}." (On B: none with responses on, 74 days with them off.) (Amended at the final review: the first template said the last region "falls", and did not say that runs whose last region is never overrun count as day 730.)
  The simplifications list replaces "one crowd per country" with "regions in the {splitCount} largest countries; one crowd per region elsewhere". "About the data" credits GHS-POP R2023A (CC BY 4.0) and Natural Earth admin-1. `build.mjs` reads `tools/realism-v6.json` (`REALISM_FILE`) and adds the region rows of §12.15 to `ZREALISM_ROWS`.
- Every new read is guarded (`world.nR || 0`, `sim.hist.rO || null`, `sim.rstate || null`), so the page works on the v5 engine.

### 12.8 Scenario codes

`PARAM_META` is unchanged, so `encode` writes Z2 for a scenario with the default region (byte-identical to package 3) and Z1 and Z2 decode as before. Since the approved fix of item 3 (§12.17) the default region is the one holding the country's busiest airport (`ZSim.defaultRegion`), so a Z2 code from a split country now starts there, and region 0, when it is not the default, writes a Z3 code. A non-default region writes `Z3-{ISO3}-{seed36}-{14 digits}-{r36}{cc}`: r36 is the region's index in its country's list in base 36 (one character; at most 24 regions), and cc are two check characters, `fnv1a32(regionId) mod 1296` in base 36, zero-padded and upper-case (FNV-1a, 32-bit, over the id's bytes; ids are ASCII). `decode` reads Z3 and returns `{patientZero, seed, params, region}`. It returns null for a Z3 whose country is not split, whose index is out of range, or whose check characters do not match the region now at that index: a code made on other data then fails instead of starting the outbreak elsewhere. Z1 and Z2 decode with `region: 0` (since the fix of item 3: with the default region's index). Reordering or regrouping regions is a data change and is listed in the README.

### 12.9 Performance budget

- 730-day runs with full history: **target < 300 ms** each (harness `perf`, median of 5, quiet machine); hard limit 1000 ms unchanged. B on a quiet machine: 166/58/248/152 ms against v5's 97/27/132/73 (judge's interleaved run). E aims below 250 ms with: daily factors computed once per country; regions with M = 0 and nothing arriving skipped; one Poisson per kind per region; no allocation inside `step()`; region history written only for split countries' regions.
- **Test 12 is amended explicitly:** a 730-day run with full history < 1000 ms (unchanged), and `runHeadless` < **300 ms** (was 200) per preset from Brazil, seed 1. Finaliser's measurement on this machine: B 161/57/243/149 ms against v5 95/26/127/70. The README states the new budget.
- **Futures.** §8's "Odds runs 20 futures … under 3 s on a laptop" becomes "Odds runs its futures (10 on an engine with regions, 20 without; 8 on phones) without freezing the page, under 3 s on a laptop once the page has warmed up, and under 5 s the first time". Engine time for 20 futures from Brazil would be 2.8/1.1/4.7/2.9 s on B (v5: 2.0/0.6/2.7/1.5); for 10, 1.3/0.6/2.4/1.4 s. Harness row `perf.futures` (engine time in Node, one warm-up run first); smoke check U4-8 times both the first and the second batch. (Amended at the final review. In a fresh page the browser is still optimising the engine: 10 bare `runHeadless` calls of a Lurker outbreak from Brazil take 3.5 s the first time in headless Chrome, the first run alone about 0.7 s, and 2.4 s from the second batch on; the page's sliced futures take 3.6–4.3 s and then 2.5–2.9 s. Warming the engine up in idle time after load was tried and gave back about 0.5 s at a cost of about 0.7 s of CPU, so the budget is restated instead.)
- **Measured after the approved fixes** (final fix, on a quiet machine whose background load average was about 2.5):
  - harness perf rows (median of 5, four runs): Shambler 178–181, Sprinter 60–99, Lurker 268–272, Revenant 161–169 ms; 10 Lurker futures 2,569–2,597 ms of engine time. The fixes and the re-calibration cost a Lurker run about 34 ms (236 → 270 ms warm), almost all of it in international air (the per-route group shares of §12.3.7).
  - test 12 inside `test/sim.test.mjs` (warm, after the file's other tests): Lurker `runHeadless` 267–269 ms in three runs, passing. Under `npm test`'s parallel load the same check read 292, 313 and 320 ms in three runs, failing twice. Run by itself in a fresh process, the first (cold) Shambler `runHeadless` took 262 ms or more and failed in 5 of 6 tries (cold full-history run 867 ms, under the 1000 ms hard limit). Test 12 is therefore load-sensitive: its measurement conditions are not defined, and the README lists the options (§12.17).
  - U4-8 replica (the smoke test's steps, 14 fresh headless-Chrome pages, no scores bundled): first batch 4.25–4.70 s (< 5 s), second 2.73–2.78 s (< 3 s); the engine before the fixes gave 3.41–3.54 s and 2.45–2.50 s on 6 pages on the same machine. The smoke test itself read 4.0 s and 2.7 s.
- `createWorld` < 40 ms.
- Memory: region history +1.6 MB per sim; transit ring and region state about +0.3 MB.
- Page: ZDATA about +80 KB, engine about +35 KB, app and styles about +20 KB: about 950 KB, under the 2 MB limit.

### 12.10 Tests

**E** (`test/sim.test.mjs`, `test/zdata.test.mjs`):
- **P4-0 Identity.** (a) `tools/baseline-v5/zdata.json` (no regions) and (b) the new ZDATA with `{regions: false}`, each against `tools/baseline-v5/sim.js` on its own ZDATA: 4 presets × Brazil, India, Nigeria × seeds 1–2, to the end. `history.*` (v5 keys), `hist.Z`, every event (day, type, key, text), every flight record and `outcome.type`/`day` equal. Air draws are covered because `_arng` keeps v5's seeding. (b) holds because package 4 changes no national field of ZDATA; if a national field must change, (b) moves to a fixture and the README says why.
- **P4-1 API.** `VERSION` "4"; the `REG_*` constants and values; `VIA[6..8]`; hooks normalised; `PARAM_META` 14 entries; Z1 example decodes; Z2 round-trips; Z3 round-trips for a non-default region; decode returns null for a Z3 on a one-pool country, an index out of range, or a wrong check (each of the two check characters altered).
- **P4-2 World (real data).** 37 split countries; `nR` as in `data/regions.json`; `N = n + nR`; Σ rPop0 = pop0 per split country within 0.5; `rAirAcc` population-weighted mean 1 (1e-12); `lrF` sums to 1 per edge; every region has a way in; `world.region` and `world.regionNames` and every v5 world field equal the baseline-v5 world's.
- **P4-3 Invariants.** 4 presets × Brazil, India, China, Russia × seeds 1–2, run on to day 730: §12.3.13 after every step. Plus a **mixed-mode case** on a hand-set clone: one continuous region and discrete neighbours in a split country, with a discrete foreign destination by air and by land; 30 days: the invariants hold, the national integer draws never exceed `Σ floor(avail)`, and the remainder pass places every traveller.
- **P4-4 Domestic.** On hand-set clones: walkers leaving r on day t arrive in s on day t + riD, survivors ~ the rot law (expected value within 3 sd over 200 draws); a Sprinter's road crossing rate equals `fG·riG·g` (g from the formula); airport closure, cordons, fear and martial law multiply domestic rates as §12.3.6 says; `intl: false` moves nothing across a border and still moves between regions; `travel: false` moves nothing.
- **P4-5 Exactness.** A clone with every region of Brazil and of India at the same prevalence, continuous: one day of international movement gives national flows equal to the `regions: false` run's within 1e-9 (air, land, sea). **P4-5b** (the fix of item 4): the same on the shipped regions, into every one-pool country.
- **P4-13 Route blocks** (the fix of item 4): block shares sum to 1, row and column sums, reverse edges transpose, record airports lie in their groups, the minor-route means; every air arrival into a split country names an airport of the region it landed in. **P4-13c** (final fix): on the fixture with India's regions stripped of airports, every region is a group with population shares, uniform prevalence gives the one-pool flows (1e-9) and a 90-day outbreak from India keeps the invariants.
- **P4-6 Determinism and clone.** Same seed, same run. A Revenant run from Russia cloned on day 120 (walkers in transit), both stepped to day 300: identical histories, region histories, stamps and events; writing to the clone's `_trZ`, `_rrng`, `_drng`, `_grng` and `_arng` leaves the original unchanged, and the original's `_arng` still equals a fresh v5-seeded copy stepped alike.
- **P4-7 Seeding.** Default region 0 (since the fix of item 3: the busiest airport's region, and **P4-7b** checks it for all 37 split countries); by index and by name; an unknown region of a split country throws; on a one-pool country `region` 0 and undefined are accepted and any other value throws; outbreak text and `data.region`.
- **P4-8 Events.** `regionReached` never for a country's first region; `from` −1 and the "international flight" and "from abroad" texts for pooled continuous arrivals; `regionFallen` exactly on `rFallDay`; `lastRegion` once per country and only under its rule; texts pass the 13b article checks (patient zeros the United States, the Philippines and the Democratic Republic of the Congo).
- **P4-9a Fixture.** An in-memory ZDATA with three regions for Brazil and two for India (hand-made rows) for every test above that needs no real data. **P4-9b Real data** once R lands: §7 tests 5–8 and 13 and the demo frame on the new engine.
- **P4-10 ZDATA.** `buildZData` writes version 5 with `regions` in engine order; region airport, sea and neighbour references resolve; `zdataHash` changes with the block.
- **P4-11 Explain.** With `regions: false`, every v5 field of `explain(key)` equals the baseline-v5 engine's, `regions` is null and `walking` 0 (Brazil, India, Nigeria on days 30 and 60). On a hand-set clone of Brazil (zombies in one nearly emptied region, the others untouched): `explain("076").Rt` equals the zombie-weighted regional Rt within 1e-12 and is below 1, while the national-sum formula gives above 1; `regions[].Rt` present; with no zombie in any region, region 0's Rt.
- **P4-12 Debit bound.** A fixture whose border attachment gives a region b high enough for a share ≥ 0.5 makes `createWorld` throw; on the real data both `world.rDebitMax` maxima are < 0.5.
- **Existing tests.** Tests that hand-set `sim.state` for a split country set the region nodes instead (or use a one-pool country); P3-0 becomes P4-0; test 12 uses the amended budget (§12.9).

**R** (`test/regions.test.mjs`, `tools/check-data.mjs`): R-1 schema and counts; R-2 sums and units (§12.2.6), including no unit of a point country or another engine country, and the three instrument origin units each in exactly one region; R-3 connectivity, C1 and the isolated-region rule; R-4 attachments, ports and the debit bound (< 0.5, both kinds, on the world built from the new data); R-5 climate shift and `unassigned`; R-6 `--check` byte-exact.

**H** (`test/realism.test.mjs`):
- H-1 `METRICS` contains `regions`; a 1-seed default run under the guard exits 0 and writes no held-out row.
- H-2 the instrument statistics on a hand-built list: the median (3rd of 5), censoring, Δ and its "both uncensored" rule, Theil–Sen with an even pair count, the step, the pooled OLS and split indicator, the holdout with and without half-loss, and the F1 + 120 share, each against a hand computation.
- H-3 `--baseline-v5` prints the pooled rows and "n/a" for the paired and holdout rows.
- H-4 `--ladder` stages "v5" and "regions off" agree on every arrival row (2 seeds; the test asserts agreement only and prints nothing).
- H-5 the `exposures` entries of §12.6.5 and §12.6.6 exist (including the origin-rule entry), and every file holding held-out rows is named.
- H-6 `tools/regions-v5.json` holds every default row id (the `regions.*` ids included), no `"heldOut": true`, its `engine.simSha256` is the baseline-v5 engine's, and it opens under the guard.
- H-7 `ORIGIN_UNITS` equals the §12.5.1 table; with regions on, the COVID instrument seeds the region whose units hold `CHN-1807`; with regions off it seeds the country; `TIMING_TARGET` is `"slope"` or `"step"` and selects which rows carry a target.

**U** (`test/build.test.mjs`, `tools/smoke.mjs`):
- U4-1 the build reads `tools/realism-v6.json`, `stale` false, the region rows of `ZREALISM_ROWS` present, ZDATA version 5, page < 2 MB.
- U4-2 region dots: every split country's dots visible when zoomed (count `world.nR` less those under 1 px), none in the plain world view at 375 px, only the selected country's at 375 px; at the default view and at each chip zoom, at 1,440 px, 1,280 px (added at the final review) and 375 px, no two visible region dots overlap by more than half the smaller radius; no dot outside its country's plate; Qatar's, Switzerland's and Hong Kong's §11.11 U-2 checks still pass.
- U4-3 at 1,440 px, hovering a Russian region dot shows its tooltip, clicking it opens Russia's panel with the row highlighted; at 375 px, a tap on a region dot opens its country's panel (dots are display-only).
- U4-4 the Regions list (the walking row included, rows' zombies summing to the national count), the "Start in" select and a Z3 code that replays from its region.
- U4-5 the guide's region numbers equal the engine's; the GHS-POP credit is present; no horizontal scroll at 320 px; the guide's timing text uses the step's words and never puts a pooled slope next to "per tenfold area".
- U4-6 the demo texts updated, no console errors.
- U4-7 wording: the chips' group label is "Zoom to continent"; every visible text node and `aria-label` matching `/\bregions?\b/i` lies inside a `[data-regional]` element, with Brazil's panel open and with the guide open.
- U4-8 odds: at 1,440 px the buttons read "Run 10 futures"; from a Lurker run in Brazil the futures finish in under 5 s the first time and under 3 s the second (local machine; amended at the final review, §12.9) and give the same counts as 10 `runHeadless` calls with the same seeds.
- Added with the approved items (§12.17): **item 3**, a United States Sprinter start from the setup seeds the busiest airport's region ("Busiest airport: {Region}" first in "Start in", a Z2 code, the outbreak event, the crosshair, the Regions list and the panel line), and the setup keeps that region after the run starts; **item 4**, at the Asia zoom every arc into a split country ends at the dot of the region holding its arrival airport, where the travellers land. U4-4 expects "Busiest airport: São Paulo"; U4-5 checks the new "Where it starts", "Abroad" and timing wording (D1, and the final fix's "measurably" and target sentence); the tablet check "scrubbing a fallen country" picks a country that fell before the run's last day and views `min(fall day + 5, last day − 1)`. The smoke test has 195 checks.

### 12.11 Builders, ownership and integration

| Builder | Owns (edits only these) | Implements |
|---|---|---|
| **R: Region data** | `tools/regions/*` (`fetch.sh`, `requirements.txt`, `grid.py`, `build.py`, `build.mjs`, `curation.json`), `data/regions.json`, `test/regions.test.mjs`, `tools/check-data.mjs` | §12.2, the R tests |
| **E: Engine** | `src/sim.js`, `tools/zdata.mjs`, `test/sim.test.mjs`, `test/zdata.test.mjs`, `tools/calibrate.mjs`, `tools/pick-demo.mjs`; at the end `tools/realism-v6.json`, `tools/heldout-ladder.json` | §12.3, §12.4, §12.8, §12.9, the E tests, the calibration of §12.6 |
| **H: Harness** | `tools/realism.mjs`, `test/realism.test.mjs`, `tools/regions-v5.json`, the `exposures` lists in `data/reference/*.json`, `README.md` | §12.5, the H tests, §12.6.6, the README |
| **U: UI** (second wave, once E's API is in) | `src/app.js`, `src/styles.css`, `src/index.html`, `build.mjs`, `tools/smoke.mjs`, `test/build.test.mjs` | §12.7, the U tests |

Nobody edits `tools/baseline-v2/` … `tools/baseline-v5/`, `tools/realism-v5.json` or earlier result files, `tools/heldout-guard.mjs` (its pattern already covers `realism-v6.json` and not `regions-v5.json`) or `tools/proto-reference.mjs`.

**Working in parallel.** R needs nothing from E or H. E builds against the P4-9a fixture and switches to real data when R lands. H writes the instrument against §12.4's names with feature detection, runs it first on `--baseline-v5` and on B's prototype copy in the scratchpad for a smoke check (never committed).

**Integration, in this order.**
0. **Decision D1** (§12.5.3): the user decides; it is recorded in §12.5.3 and in `TIMING_TARGET`. R, H and U may start before it; E starts after it.
1. H adds the `regions` metric and the origin rule, records the origin-rule exposure entry (§12.6.6), then runs `node tools/realism.mjs --baseline-v5 --json tools/regions-v5.json` (the default metric list, no `--heldout`).
2. R lands `data/regions.json`.
3. E's `tools/zdata.mjs` gives ZDATA version 5; `npm test` passes, including P4-0, P4-9b and P4-12.
4. **Freeze** the data and the curation file.
5. E calibrates (§12.6) under the guard on the default metric list, comparing only against `tools/regions-v5.json`.
6. E writes `tools/realism-v6.json` and `tools/heldout-ladder.json`; H adds the exposure entries.
7. U integrates and builds: `npm run build`, `npm run smoke`; the build checks that `tools/realism-v6.json` matches this engine and ZDATA.
8. H writes the README: results from `--compare tools/realism-v5.json tools/realism-v6.json --heldout` (the first and only read of `realism-v5.json` in the package) and `tools/regions-v5.json`; the licences; the layout; "The model" items for regions; the new budget (test 12, the futures); that airport closures ground domestic flights; the timing wording of §12.7 (never a pooled slope as "days per tenfold area"); the holdout as calibrated by `REG_WALK_KMD`, not validated against Alemi et al.; and decision D1.
9. After the final review: freeze `tools/baseline-v6/` (`sim.js`, `zdata.json`), the "before" of the next package. The fold-in into §2–§7 changes §3.1's "in ≥ 2 regions" to "on ≥ 2 continents (UN regions)", §2.9's "first in its `region`" to "first in its continent (`world.region`)", §8's futures line and test 12 (§12.9).

### 12.12 Known limits and risks

1. **The holdout is set by one constant.** `REG_WALK_KMD` moves B's holdout (on the amended definition) from 252 days at 10 km a day to 100 at 40, responses on; within the allowed 15–25 it runs 157–113 and no other band constrains it. Its value comes from the structural study's reading of Alemi et al. (a walking front of 10–25 km a day), not from data, and walkers rotting over the whole walk penalises fast-rotting strains more than a relayed front would. The guide and the README say it is calibrated, not validated; on B, the USA, the country Alemi et al. studied, shows no last stand with responses on.
2. **Regions add a step, not a slope.** Within the split countries the added delay barely grows with area (B: 6.7 and 12.9 days per tenfold area); pooled cross-country slopes are dominated by the step at the split threshold and by climate and density. Decision D1 decides what the package claims. Splitting 0.5–1M km² countries into 2–3 regions is the next option.
3. **Thin margins** (§12.6.1): the demo frame (re-pick), Revenant's humans left (0.485 and 0.490 against 0.5, no lever), the bimodal Sprinter tail for Brazil (a coin flip per seed between about 2.6% and 5.6% against a 5% bound), Paraguay (8/10, target ≥ 6), nz60 (4/60, v5 1/60) and H1N1 (0.731 under the origin rule).
4. **Behaviour changes players will notice:** cordons can now stop the world falling (regions hold); sea exodus from inland origins arrives later (India → Sri Lanka); big countries fall later and keep "last stands"; Brazil's government sometimes stands until it falls instead of collapsing first. Second waves come almost only from Sprinter. Found at the final review (§12.16, `regions.origins`): outbreaks that start in China or the United States are contained far more often, because a patient zero starts in region 0, and China's (Henan and Shanxi) has no airport in the data while the United States' (the Northeast) is cold in March (4.6 °C against 9.9 for the country). A Shambler outbreak from China is contained in 67% of runs (13% as one pool), a Sprinter outbreak from the United States in 73% (0%), a Revenant one in 100% (40%); India and Russia barely change. The §7 set (Brazil, India, Nigeria, Germany, Japan) does not see it. Adding airports to those regions is a data change (re-freeze, re-calibrate), so it is the user's decision. **Fixed in the engine instead (item 3, approved 2026-10-09, §12.17):** a country-level patient zero now starts in the region holding the country's busiest airport. From China (Guangdong and Hainan) Shambler is contained in 13% of runs (13% as one pool) and Revenant in 0% (0%); from the United States (the South Atlantic) Sprinter in 20% (0%) and Revenant in 87% (40%). The United States gap that remains comes from the default region, not from the region model: the South Atlantic has no land border, while one pool exports overland to Mexico at once, and US regions on the Mexican border behave much more like one pool for Sprinter and Revenant (§12.17, final fix; corrected from "structural").
5. **Airports are coarse.** `data/airports.json` has 383 airports; about half the regions have none, so they get no international or domestic flights (Wuhan's region, many African regions), and 8 of the 37 region-0 regions have none, China's and India's among them (item 4). Adding airports is a data change for a later package. Since the fix of item 3 (§12.17) the default patient-zero region is the one holding the busiest airport, so every default region with an airport in the data has one.
6. **Curation is human input.** It is limited to joins, pins and names, each with a reason, frozen before calibration.
7. **Cost roughly doubles** (×1.7–2.2) and history grows by 1.6 MB per sim; the budget is restated to 300 ms, test 12's `runHeadless` to 300 ms, and the Odds panel runs 10 futures.
8. **Every published number moves.** `tools/realism-v6.json` must be regenerated (the guide shows STALE until it is), the held-out rows measured once after the freeze, and the demo re-checked.
9. **Domestic flights stop with international ones** when a country closes its airports, unlike 2020, when domestic flights mostly continued (amendment 16 declined: the change failed the tail band on B).
10. **The URLs of §12.2.4 were not fetched at design time.** R verifies them and the per-file Natural Earth checksums on the first run.
11. **Phones** (final review): region dots are display-only and show only for the selected country, whose panel then covers most of the map, so on a phone the panel's Regions list is the way to follow the regions. Accepted, and said in the README and the guide.
12. **Flight records keep the route, arrivals land by airport weight** (§12.3.7, final review): about half of the international air records into split countries name a destination airport outside the region where the travellers land. The page draws the arc to the landing region's busiest airport and names the region in the first-case line. **Resolved by the approved fix of item 4 (§12.17):** arrivals land in the region owning the route's arrival airport and every record names the airport pair actually used (0 arrival records outside the landing region); the page's arc workaround is now a no-op.
13. **Region names** (final review): "Saint Petersburg and the North-West" (Russia) and "Delhi and the Northwest" (India) spell the compass point differently; the names are curation, frozen with the data, so the spelling is normalised at the next data change.

### 12.13 The judge's scores

1–10, higher is better (for risk rows, 10 = lowest risk). Measured by the judge where marked †. The realism row used the pooled timing slopes and the judge's holdout definition, which the design review replaced (§12.0 note).

| Criterion | A catchment | B admin-1 | C clusters | Why |
|---|---|---|---|---|
| Realism gain | 4 | **9** | 4 | † Only B passes timing on both instruments (21.0, 26.3) and the holdout (143 d); A 13.2/19.9 and 73 d, C 11.5/17.8 and 80 d. Waves: A 11, B 89, C 108 per ~8,000 |
| Calibration risk | 7 | 5 | **7** | A 26/26, C 28/29 with comfortable demo frames (16, 13); B passes but sits on the demo bound (8) and Paraguay 8/10 †, and its holdout hangs on `REG_WALK_KMD` † |
| Data quality, licence, reproducibility | 6 | 3 | **7** | A and C: GHS-POP (CC BY) rebuilt by script, C byte-exact; A's boundaries follow a coarse airport list, Port Blair isolated. B: Wikidata shares off by > 10% in 10 of 37 countries †, live SPARQL, stale ISO codes, Puerto Rico in the USA |
| Performance and page size | 5 | 5 | **8** | † Lurker 231, 248, 172 ms (v5 132); ZDATA +61–91, +79, +26–51 KB |
| Player legibility (names, dots, phone) | 3 | **7** | 4 | B's states and provinces are known names (once curated); A's airport-city names and 300 dots, C's "Jacksonville" for the US Southeast; C has the fewest dots |
| Implementation risk | 6 | 5 | 6 | B adds about 700 lines with a transit ring and re-rounding; A and C a simpler node layer |

**Choice: B+**, B's partition and coupling on A and C's raster data and node layout (§12.0). It keeps the only measured route to the holdout target, removes B's weakest part (its data), and takes the layout that is cheapest to run and test.

### 12.14 Design review

The critic's verdict was "build B+, after four must-fix amendments": B+ reproduces v5 with regions off, its layout is cheap, and its coupling gives slower big countries and lasting last stands, but the contract would have reported a timing gain the design does not deliver, left the holdout as a free knob that counted containment as holdout, broken P4-0 (the `_arng` name) and held-out integrity (no guard-safe "before" file), and had no rule for an existing band that no allowed lever can save. The critic measured everything on prototype B under the guard and computed no held-out row. The finaliser re-checked the changes on prototype B in `.design2/` (deleted; scripts and outputs archived in the scratchpad `design2-p4/`), with every harness run under the guard. Each amendment, and what this section did with it:

| # | Amendment | Decision | Where |
|---|---|---|---|
| 1 | [must] The timing target measured a split-versus-one-pool step, not growth with area | **Applied.** The targeted rows are the Theil–Sen slope of the paired added delay within split countries; the step rows and the pooled rows (OLS, Theil–Sen, split indicator, censored at 731, with and without the 80M countries) are added as report rows. B's values are stated: 6.7 and 12.9 (FAIL). D1 goes to the user before E starts, with three options; the finaliser recommends (a), the honest "split countries gain ≥ 15 days" target (B: 19.5 and 27.5). The README and the guide never call a pooled slope "days per tenfold area". **Re-checked** from the judge's and critic's runs: the critic's numbers reproduce exactly; across walking speeds of 10–40 km a day the paired slope never exceeds 7.6 with responses off and reaches 15–16 with them on only at 10–15 km a day, with an interval reaching 0. | §12 preamble, §12.0 note, §12.1, §12.5.2, §12.5.3, §12.7, §12.11, §12.12 |
| 2 | [must] `_arng` was already the v5 air stream | **Applied.** The allocation stream is `_grng`, `hash32(seed, 4n + nR + i)`; `_arng` keeps `hash32(seed, n + i)` for every air draw, as at `src/sim.js` 1047–1048 and 1619, so P4-0 also covers the air draws. P4-6 checks both. | §12.3.13, §12.4, §12.10, §12.15 |
| 3 | [must] No guard-safe "before" file | **Applied.** Integration step 1 writes `tools/regions-v5.json` from the full default list (no `--heldout`); calibration compares only against it, and `tools/realism-v5.json` is opened only at step 8. H-6 checks it. **Re-checked** with the package-3 harness: `--baseline-v5 --seeds 2 --json` wrote 164 rows with no held-out row (its only `heldOut` key is `null`); the path is outside the guard's pattern and the file opens under the guard, which refuses `realism-v5.json`. | §12 preamble, §12.5.6, §12.6.2, §12.10 H-6, §12.11 |
| 4 | [must] No lever moves the two thinnest margins, and no rule covered a failing existing band | **Applied, all four parts.** (1) The stop-and-report rule. (2) `REG_AIR_MIX` widened to 0–1 and dropped as a demo lever; the re-pick is the first remedy, and it is required when seed 441's frame sits outside 10–14. **Re-checked on B:** 393 of 500 seeds meet §3.1, and the best, seed 61, shows 12 mapped countries and falls on day 115. (3) The lever table is in §12.6.1. (4) The bands are judged on the §7 set and on 230 runs. **Re-checked on B:** Revenant's humans left 0.485 and 0.490 (seeds 7–46: 0.491). | §12.6.1, §12.6.2, §12.6.3, §12.6.4 |
| 5 | [should] The holdout counted containment, sat on a cliff and was a free knob | **Applied, all four parts:** runs without national half-loss are left out and counted; `REG_WALK_KMD` within 15–25; report rows for the share standing at F1 + 120 and per-country medians with the USA called out; the README says "calibrated by `REG_WALK_KMD`, not validated against Alemi et al.". **Re-checked on B:** 157, 135 and 113 days at 15, 20 and 25 km a day (26, 24 and 14 of 35 runs ≥ 120), so the target holds for about 15–22 km a day. | §12.5.4, §12.6.1, §12.6.2, §12.7, §12.12 |
| 6 | [should] Pre-register the instruments' origin region | **Applied, documented-origin option.** COVID seeds the region holding Hubei, H1N1 Veracruz, SARS Guangdong; mpox's Nigeria variant, which documents no sub-national place, region 0. Region 0 would have seeded COVID and SARS in whatever China's most populous group happens to be (B: Henan with Shanxi), a fact of the grouping rather than of the outbreaks. The rule is fixed before any held-out run, applied to all instruments and logged. **Re-checked on B, calibration rows only:** COVID 0.790 (full 0.773), H1N1 0.731 (0.749), against 0.792 and 0.743 from region 0. | §12.1, §12.5.1, §12.6.6, §12.10 H-7, R-2 |
| 7 | [should] Hong Kong's districts would join China's regions | **Applied:** a new grouping rule 2 removes units of other engine countries and masks their cells; R-2 asserts it; `data/regions.json` lists the removed units in `excluded`. Units are keyed by NE `adm1_code` (Hong Kong's are `HKG-5153`…`HKG-5170`, adm0 HKG; Macao's adm0 is MAC). | §12.2.2, §12.2.5, §12.2.6 |
| 8 | [should] `explain().Rt` used national sums | **Applied.** Rt is zombie-weighted over regions. The finaliser specified the rest of `hiding`: each rate is weighted by the people it applies to (drive and inflow by open people, breach by hidden people), and T and the β factors stay national so the climate rows are unchanged. `regions[]` gains Rt. P4-11 tests the `regions: false` identity and the gap. | §12.3.12, §12.4, §12.10 P4-11 |
| 9 | [should] "Region" already meant continent | **Applied:** `sim.rstate` replaces `sim.region`; `world.regionsOf` is dropped (`rFirst` serves) and `regionTempAt` becomes `rTempAt`; `world.region` and `regionNames` are unchanged; §3.1 (at the fold-in), `pick-demo`, the harness's demo and denial labels and the chips' label say "continent"; `data-regional` and U4-7 check the visible text. The event types (`regionReached`, `regionFallen`, `lastRegion`) and the history keys keep "region" in its sub-national meaning. | §12.1, §12.3.1, §12.4, §12.5.5, §12.6.4, §12.7, §12.10, §12.11 |
| 10 | [should] Integer and continuous edge cases at region boundaries | **Applied:** the cap is `Σ floor(avail)`; a capped sequential allocation with a remainder pass; rounding on the domestic stream; `from` −1 (and its texts) for pooled continuous arrivals; the debit bound (< 0.5) in `createWorld` and, before the freeze, in R-4; P4-3's mixed-mode case and P4-12. **Re-checked on B's data:** the worst bitten share is 0.198 and the worst zombie share 0.473, both in Yukon (b = 386; the 99th percentile of b is 227), so B passes with little room and the check had to run before the freeze. | §12.2.3, §12.3.3, §12.3.7, §12.3.8, §12.3.11, §12.10 |
| 11 | [should] Region dots at phone width | **Applied, with a per-dot radius** `min(base·ptK, nn/2.5)`, which rules out overlap rather than shrinking every radius; dots under 1 px are not drawn; on phones dots are display-only and the Regions list selects; the list gains the walking row; U4-2 checks overlap at every chip zoom. | §12.7, §12.10 U4-2, U4-3, U4-4 |
| 12 | [should] The futures budget broke §8 and test 12 | **Applied, keeping §8's 3 s:** the Odds panel runs 10 futures with regions (B's engine time: Lurker 2.4 s; 12 futures would take 2.8 s, too close once the page's slicing is added; 20 would take 4.7 s); test 12 is amended explicitly to `runHeadless` < 300 ms (B Lurker 243 ms), as the package brief allows ("state the new budget honestly"); `perf.futures` and U4-8 check it. **Declined:** a Web Worker, because the artifact host runs the page in a sandboxed frame whose policy may refuse `blob:` workers, leaving the slow path. | §12.1, §12.5.5, §12.7, §12.9, §12.10 |
| 13 | [could] Make the fetch reproducible | **Applied:** version-specific URLs (the GHSL release path; Natural Earth's v5.1.1 tag with per-file checksums taken from the local 5.1.1 copies; the NACIS zip as a checksum-gated mirror), exact pins and the Python minor version, tiled reading, and a numpy rasteriser in place of Pillow's. Byte-exact rebuilds are promised with the pinned versions only. The URLs were not fetched (no download at design time); R verifies them first. | §12.2.4, §12.12 |
| 14 | [could] Eight countries under 1M km² are split | **Applied:** the wording is fixed, the 80M rule is explained, and the pooled rows are reported with and without the eight (B: 21.0 → 21.1 off, 26.3 → 25.3 on). | §12.0, §12.1, §12.2.1, §12.5.2 |
| 15 | [could] Z3 codes drift; region 0 threw on one-pool countries | **Applied:** two base-36 check characters from FNV-1a of the region id, decode returns null on a mismatch; `region` 0 or undefined is accepted on a one-pool country. | §12.3.10, §12.8, §12.10 P4-1, P4-7 |
| 16 | [could] Airport closures also ground domestic flights | **Declined (the change); applied (the documentation).** **Re-checked on B:** domestic flights driven by fear, cordons and collapse only moved the Sprinter tail for Brazil to 5.62% (FAIL, 1–5%) and Shambler's containment from 33.3% to 26.7%; COVID and H1N1 were unchanged. The failure comes through the tail's bimodality (§12.6.1), but the conflict rule puts the existing band first, and nothing anchors a partial effect. Closures keep grounding domestic flights, and the guide and the README say so. | §12.1, §12.3.6, §12.7, §12.12 |

Other changes made while finalising:
- **A new thin margin: the Sprinter tail.** Re-running B's tail per seed showed it bimodal (government collapse around day 70 or not), with the row's 6 seeds passing by 2 high runs to 4 low. v5 is unimodal. The tail is now in §12.6.1's thin margins with its own procedure (mode count on seeds 1–12 at every tuning step; stop and report if it fails at every in-range setting). The critic's lever table had shown the tail passing in every variant, because each variant's 6 seeds happened to fall mostly low.
- **Rows with a target: 34**, with `perf.futures` added and the two timing rows selected by D1.
- **Row-level detail for H:** the Theil–Sen tie rule, the bootstrap, and the "both uncensored" rule are specified, and H-2 and H-7 test them.
- **Numbering:** "Known limits" is now §12.12 and "The judge's scores" §12.13; the review is §12.14 and the contracts are §12.15. The judge's §12.0 table and scores stay as the record, with a note on what their timing and holdout rows measured.
- **No held-out row** was computed or read by the finaliser; §12.6.6 records the one metadata read.

### 12.15 Builder contracts

The names below are exact. A builder that needs anything not listed asks before inventing it.

**Decision before building:** D1 (§12.5.3). R, H and U start at once; E starts once D1 is recorded. `TIMING_TARGET` defaults to `"slope"`.

**R → E and H (`data/regions.json`; E reads it in `tools/zdata.mjs` step 13, H reads `units` for the origin rule):**
- Schema of §12.2.5: `{about, sources: [{name, url, licence, sha256}], method: {…}, version: 1, regions, adj, borders, links, seaLinks, excluded, unassigned}`.
- `regions[]` rows `{id, iso3, name, units, pop, areaKm2, urbanPct, lat, lon, capital, airports, tMonthly, ports}`, sorted by iso3 then `pop` descending. `id` is the anchor unit's NE `adm1_code`; `units` are NE `adm1_code` values.
- `adj` rows `[idA, idB, lenKm, kmCentroid, bandA, bandB, kind]` with idA < idB (kind 0 land, 1 strait); `borders` rows `[id, neighbourIso3, f]`; `links` rows `[id, partnerIso3]`; `seaLinks` rows `[unitA, unitB, km]`; `excluded` `{ISO3: [adm1_code]}`; `unassigned` `{ISO3: people}`.
- `pop` integers summing exactly to the country's `pop` in `data/countries.json`; `areaKm2` summing to its `areaKm2` within 1 km²; `tMonthly` 12 numbers at 0.1 °C; `airports` IATA codes of that country's rows in `data/airports.json`; `ports` route keys `"{a}-{b}"` of `data/sea.json` (iso3, as that file sorts them).
- 37 countries, 2–24 regions each, ≤ 300 in all; every region has a way in; no unit of another engine country; `CHN-1807`, `MEX-2734` and `CHN-1180` each in exactly one region; worst-case debit shares < 0.5 with the shipped constants.
- `node tools/regions/build.mjs --check` exits 0 when the file is what the pipeline builds with the pinned versions.
- `tools/regions/fetch.sh` uses only the version-specific URLs and checksums of §12.2.4; `requirements.txt` pins exact versions and names Python 3.12.

**R → H and U:** region names are display-ready plain text (no "region" suffix added by code); the GHS-POP and Natural Earth credit lines of §12.2.4.

**E → everyone (`src/sim.js`):**
- `ZSim.VERSION === "4"`. `CONSTANTS` adds `REG_OPEN_E 2.0`, `REG_WALK 1.0`, `REG_LOCK 0.5` (0.6 after the re-calibration of §12.6.7), `REG_ROAD_KMH 60`, `REG_WALK_KMD 20` (23 after calibration, §12.6.7), `REG_DELAY_MAX 120`, `REG_AIR_MIX 0.25`, `REG_AIR_IN_MIX 0`, `REG_DOM_AIR 1`, `REG_OVERRUN 0.5` (values move only by §12.6.2, recorded; ranges `REG_WALK_KMD` 15–25, `REG_OPEN_E` 1–2, `REG_AIR_MIX` 0–1, `REG_LOCK` 0.3–1). `VIA[6] "road"`, `VIA[7] "domestic air"`, `VIA[8] "walkers"`. `DEFAULT_PARAMS` hooks `regions: true`, `intl: true` (hidden; `clampParams` → `x !== false`). `PARAM_META`, `PRESETS`, `STATUS`, `STATUS_LABEL`, `FLAG` unchanged.
- `world`: `nR`, `N`, `split` (Uint8Array n), `splitCount`, `rFirst` (Int32Array n+1), `rCountry` (Int32Array nR), `nodeCountry` (Int32Array N), `rName`, `rId` (Arrays), `rPop0`, `rArea`, `rUrban`, `rLat`, `rLon`, `rHideCap`, `rAirW`, `rAirAcc`, `rAirIn` (Float64Array nR), `rTM` (Float64Array nR·12), `rCapital`, `rThe` (Uint8Array nR; `rThe` added at the final review), `riFrom` (Int32Array nR+1), `riTo` (Int32Array), `riG`, `riZ`, `riA`, `riKm` (Float64Array), `riD` (Int32Array), `lrFrom`, `lrReg` (Int32Array), `lrF`, `lrB` (Float64Array), `srFrom`, `srReg` (Int32Array), `rDebitMax` (`{bitten, zombies, rBitten, rZombies}`); method `rTempAt(r, doy)`. `world.region` (Int16Array) and `world.regionNames` keep their v5 meaning (continents) and values.
- `createWorld` throws on unsorted rows, an unknown country or airport, a split country with one region, people not summing within 0.5, a region with no way in, or a debit share ≥ 0.5.
- `sim.state.*` are views of nodes 0…n−1; **`sim.rstate`** `= {S, E1, E2, Z, C, X, R, mode}` views of nodes n…N−1; `sim.rFirstDay`, `rOverDay`, `rFallDay` (Int16Array nR, −1), `rVia` (Uint8Array nR); `sim.regionError()`; `sim.seedOutbreak(key, n, {region})` (index or name; on a one-pool country 0 or undefined accepted, anything else throws; without `region`, the default region `world.rDefault[i]`, since the fix of item 3).
- `sim.hist.rZ`, `sim.hist.rO` (Float32Array (maxDays+1)·nR, null without regions); `sim.regionView(day) → {Z, O}` views; `sim.regionHistory(r) → {Z, O}` copies; `HIST_KEYS` adds `regionsReached`, `regionsOverrun`, `regionsFallen`, `walkers`.
- `explain(key)`: for a split country `Rt` zombie-weighted and `hiding.{drive, inflow, density}` open-people-weighted, `hiding.breach` and `comingOut` hidden-people-weighted over its regions (region 0's values when the weights are 0); `T` and the other fields national; v5's values exactly with `regions: false` or for a one-pool country. `explain(key).regions`: array or null of `{region, name, pop0, open, Z, T, Rt, firstDay, overDay, fallDay}` (`region` global); `explain(key).walking` (zombies in transit, 0 for a one-pool country).
- `outcome.summary.lastStand` `{key, region, name, openFrac} | null`; `runHeadless` adds `regionsOverrun`, `regionsFallen`.
- `ZSim.regionNameOf(world, r, opts)` (final review): the region's name for running text, with "the" where `world.rThe[r]` is 1 (`opts.cap` capitalises, `opts.article === false` gives the plain name); every region event text uses it. `lastStand.name` and `explain().regions[].name` stay the plain name.
- **Index convention:** `region` in event data, flight records (`fromRegion`, `toRegion`), `explain().regions[]` and `lastStand` is the global index r; `opts.region`, the setup select and Z3's digit are the index within the country (`r − rFirst[i]`).
- **Event types:** `regionReached` `{region, via, from}` (pri 10; 25 if pop0_r ≥ 10M; `from` −1 for domestic and pooled continuous arrivals), `regionFallen` `{region, pop}` (pri 20; 40 if pop0_r ≥ 20M), `lastRegion` `{region, openFrac}` (pri 45), with the texts of §12.3.11; `outbreak.data.region` and `arrival.data.region` (−1 for a one-pool country); flight records `fromRegion`, `toRegion` (index or −1).
- **Streams and private arrays** copied by `clone()`: `_arng` (Uint32Array n, `hash32(seed, n + i)`, unchanged: air), `_orng` (unchanged), `_rrng` (Uint32Array nR, `hash32(seed, 3n + r)`), `_drng` (Uint32Array n, `hash32(seed, 3n + nR + i)`: 5a and the rounding after travel), `_grng` (Uint32Array n, `hash32(seed, 4n + nR + i)`: allocation), `_trZ` (Float64Array nR·(REG_DELAY_MAX+1)), `_trN` (Float64Array n), `_lastR` (Uint8Array n).
- `encode({patientZero, seed, params, region})` writes Z2 when `region` is absent or the default region (0 before the fix of item 3; now `ZSim.defaultRegion`), otherwise `Z3-{ISO3}-{seed36}-{14 digits}-{r36}{cc}` with `cc = (fnv1a32(regionId) % 1296)` in base 36, two characters, upper-case; `decode` returns `{patientZero, seed, params, region}` (`region` the default region's index for Z1/Z2: 0 before the fix of item 3) or null (§12.8).

**E → R, H and U (`tools/zdata.mjs`):**
- `buildZData({root, quiet})` keeps its signature; ZDATA `{version: 5, topo, countries, airports, borders, closedBorders, sea, regions, builtAt}`. Every v4 field is unchanged.
- `regions = {version: 1, rows: [[countryKey, id, name, pop, areaKm2, urbanPct, lon, lat, capital0or1, [airport indices], [12 tMonthly], the0or1]], adj: [[ra, rb, kmCentroid, bandA, bandB, kind]], borders: [[r, neighbourKey, f]], links: [[r, partnerKey]], sea: [[r, seaRouteIndex]]}`, rows in engine order (country index, then population descending), indices into `rows`, `zdata.airports` and `zdata.sea`. Unknown references are dropped with a warning; a split country left with one region is dropped whole with a warning. The row's 12th element (final review) is 1 when the region's id is in `THE_REGION_IDS` (its name takes "the" in running text); the engine reads a missing element as 0.
- `zdataHash` unchanged in definition. `tools/calibrate.mjs --quick` and `tools/pick-demo.mjs 3` still run under the guard. `tools/calibrate.mjs` adds the 230-run bands and the tail's per-seed values and mode count on seeds 1–12; `pick-demo` prints "continents".

**H → E and U (`tools/realism.mjs` and its files):**
- `METRICS` adds `"regions"`. New exports:
  - `ORIGIN_UNITS = Object.freeze({covid: "CHN-1807", h1n1: "MEX-2734", sars: "CHN-1180"})`;
  - `TIMING_TARGET` (`"slope"` | `"step"`, per D1);
  - `isolatedRuns(ctx, {responses, seeds: 5, regions: true}) → [{key, iso3, area, pop, split, half: [5], over: [[overrun day per region, −1 none]] | null, regPop: [people per region] | null}]`;
  - `timingStats(runs, pairedRuns) → {paired: {theilSen, ci90, n, censored, step, stepCi90, ge15, theilSenBig}, pooled: {ols, olsCi90, theilSen, split: {slope, step}, theilSen731, without80M: {ols, theilSen}}}`;
  - `holdoutStats(runs, {minArea: 2e6, minRegionPop: 1e5, needHalf: true}) → {median, n, ge120, censored, noOverrun, byCountry, standing120: {median, byCountry}}`, plus (final review) `never`, `neverBy` (runs whose Last is the day-730 sentinel) and `allOverrun: {median, n, ge120}` (the runs in which every region of 100,000+ people is overrun);
  - `ORIGIN_ISO` (final review) `["CHN", "USA", "IND", "RUS"]`, the origins of `regions.origins`.
- **Row ids and targets:**
  - `regions.timingOff`, `regions.timingOn`: Theil–Sen of the paired added delay on log10(area) within split countries (§12.5.2); ≥ 15 days per tenfold area when `TIMING_TARGET` is `"slope"`, else report.
  - `regions.timingStepOff`, `regions.timingStepOn`: median added delay; ≥ 15 days when `TIMING_TARGET` is `"step"`, else report.
  - `regions.timingPooledOff`, `regions.timingPooledOn`, `regions.timingDetail`: report.
  - `regions.holdout`: median H over runs reaching national half-loss, "on" set, split countries ≥ 2M km² (§12.5.4); ≥ 120 days.
  - `regions.holdoutDetail`, `regions.world`, `waves.split`, `regions.origins` (final review): report.
  - `regions.data`: plumbing; 0 sum error, 0 regions without a way in, both debit maxima < 0.5.
  - `perf.*`: "< 300 (hard 1000)"; `perf.futures`: < 3000 ms.
  - Label changes only: `demo.frame` ("continents"), `denial.lagRegion` ("by continent").
  - 34 rows with a target.
- Result JSON as today. `tools/regions-v5.json` (`--baseline-v5`, the default list, no held-out row) is the calibration "before". The ladder has the three stages of §12.5.6, and `frozen.files` includes `data/regions.json`.

**H (reference files and README):** the `exposures` entries of §12.6.5 and §12.6.6, the origin-rule entry before step 1; README "Data sources and licences" (GHS-POP R2023A, CC BY 4.0, with the credit line; Natural Earth admin-1 v5.1.1, public domain), "Realism checks" (the new rows, the instrument, the origin rule, D1), "Results of package 4", "Layout" (`tools/regions/`, `data/regions.json`, `tools/regions-v5.json`), "The model" (regions; closures ground domestic flights; the holdout as calibrated), the performance budget (300 ms, test 12, 10 futures).

**U (page hooks):**
- DOM ids `panel-regions`, `setup-region`, `guide-regions`; `#region-chips` and `data-region` unchanged, with the group's `aria-label="Zoom to continent"`.
- Classes `g.regions`, `circle.region`, `rg-0`…`rg-3`, `is-pz`, `is-last`; the attribute `data-regional` on every element showing sub-national region text.
- Dot radius `min(clamp(1.2 + 0.35·√(pop0_r/1e6), 1.5, 4.5)·ptK, nn/2.5)`, not drawn under 1 px; the visibility rule and the pointer rule of §12.7; display-only on phones.
- The Regions list with the walking row; the odds count `isPhone() ? 8 : (world.nR > 0 ? 10 : 20)`.
- `build.mjs`: `REALISM_FILE = 'tools/realism-v6.json'`; `ZREALISM_ROWS` adds `regions.timingOff`, `regions.timingOn`, `regions.timingStepOff`, `regions.timingStepOn`, `regions.holdout`, `regions.holdoutDetail`, `regions.data`, `perf.futures` and (final review) `regions.origins`, and copies the holdout's `never`, `allOverrun` and `leftOut` (the countries with no measured run) for the guide (`window.ZREALISM` stays under 16 KB).
- The guide's region text follows §12.7 (step wording; never a pooled slope as "days per tenfold area"; the holdout calibrated by the walking speed; closures ground domestic flights).

### 12.16 Final review (October 2026)

Two verifiers re-checked the calibrated engine and the page, each from scratch: the default harness under the guard (every non-perf row of `tools/realism-v6.json` reproduced), the bands on the §7 set and on 230 runs, P4-0 identity over 540 randomised runs, the invariants over 166 randomised runs with regions on, the region pipeline (rebuilt byte for byte from the cached raw files), held-out integrity, the build (fresh scores), `npm test` (one failure, §7 test 8) and the smoke test (189 of 189). Their claims held. They raised 14 issues. The final fixer re-checked each one before changing anything, and resolved them as follows. **No constant, preset value, data file, curation entry or mechanism changed.** The engine changed only in event text (region names with "the"), the ZDATA gained one flag per region row, and the harness gained report detail, so every harness value is unchanged apart from the timings; because the engine and ZDATA bytes changed, `tools/realism-v6.json` and `tools/heldout-ladder.json` were regenerated (default metrics under the guard first, then the held-out rows once, logged in both references' `exposures`: every held-out row is unchanged), and `tools/baseline-v6/` was frozen from the result.

| # | Issue | Resolution |
|---|---|---|
| 1 | The holdout target passes only because a region never overrun counts as day 730 (15 of 35 runs: China, India, Saudi Arabia; Saudi Arabia's Eastern Province is partly contained, not remote). Over the 20 runs in which every region is overrun the median is 109 | **Reported, definition unchanged** (pre-registered, §12.5.4): the row's display and JSON now give the sentinel count, the all-overrun median and the countries left out; the README and the guide say "is overrun, or is never overrun by day 730, which counts as day 730" with both numbers. Redefining the row (for example, a never-overrun region reached before F1 counts as contained) is the user's decision |
| 2 | Regions change outcomes sharply for China and United States patient zeros, unseen by the §7 bands | **Reported:** new report row `regions.origins` (China, the United States, India, Russia; each strain; 15 seeds; regions on and off), the shifts in the README, the guide ("Where it starts", with live numbers) and §12.12 item 4. Adding airports to the default regions is a data change: the user's decision. **Later fixed** in the engine (item 3, §12.17): the default patient zero starts in the busiest airport's region |
| 3 | Half of the international air records into split countries name an airport outside the landing region | **Documented** (§12.3.7, §12.12 item 12, README, guide). Landing by the route's destination airport would be an engine change for a later package. **Later fixed** (item 4, §12.17): routes attach to the regions owning their airports |
| 4 | SPEC facts: region 0's share in the D1 rationale; the GHS-POP grid size | **Corrected** (§12.5.3, §12.2.4) |
| 5 | The "Step 6" and "Step 8" exposure notes overstated how untouched the held-out data stayed | **Corrected** in both references (the pre-freeze `npm test` runs computed the 2-seed rows in memory; the design-stage search and the builds read `tools/realism-v5.json`) |
| 6 | Region dots never showed at the South America, Africa or Asia chip below about 1,432 px | **Fixed:** every split country's dots at zoom ≥ 1.5 above phone width (§12.7 amended); U4-2 also at 1,280 px, Brazil's dots counted at the South America chip |
| 7 | The guide said regions are crossed at "×2 the rate of an open border" | **Fixed:** "×2 the rate of a normal border with as many people near it, as across an open border" (the clause shown only while `REG_OPEN_E` equals `CLASS_OPEN`) |
| 8 | 10 futures take about 4 s on the first click in a fresh page | **Budget restated** (§12.9): under 3 s once warmed, under 5 s the first time; U4-8 times both batches; the guide labels `perf.futures` as engine time in Node. An idle-time warm-up was measured and not worth its CPU |
| 9 | The guide's timing sentence said "does not grow with area" beside a positive slope, over "the 37 split countries" | **Fixed:** "in the 26 split countries that lose half their people both ways (32 with responses off)", "grows only a little with area: 11.3 … and 5.9 …, short of the 15 targeted"; §12.7's template amended |
| 10 | Untouched regions read ">99%" from Float32 history | **Fixed:** an untouched region is exactly 100%, and noise above 1 − 1e-7 snaps to 1 (panel, tooltip, humans map) |
| 11 | Descriptive region names read without "the" ("Patient zero in Northeast") | **Fixed:** `THE_REGION_IDS` (41 regions) in `tools/zdata.mjs`, the 12th ZDATA region-row element, `world.rThe`, `ZSim.regionNameOf`; every region event text, and the page's origin line, panel summary, callouts and end card. The "North-West"/"Northwest" spelling waits for the next data change (§12.12 item 13) |
| 12 | Other guide imprecisions (departures, road travellers, the fall rule, the last-stand sentence) | **Fixed** as proposed |
| 13 | On phones the region dots are practically never visible | **Accepted and documented** (README, guide, §12.12 item 11): the Regions list is the phone's way |
| 14 | `npm test` fails §7 test 8, and the timing rows FAIL in the guide | **Open:** both are the user's decisions (D1, §12.5.3; the stop-and-report rule, §12.6.7). Nothing was changed for them. **Later decided** (items 1 and 2, §12.17) |

After the fixes: 32 of the 34 harness rows with a target pass (the two pre-registered timing rows fail); `npm test` passes 187 of 188 (all but §7 test 8); the smoke test passes 192 of 192 (U4-8: 3.3 s the first time, 2.5 s the second); the page is 1,009 KB with fresh scores (engine sha256 `955d6d46…`, ZDATA `e125cde4…`, the pair frozen in `tools/baseline-v6/`).

### 12.17 The four items the user approved (October 2026)

On 2026-10-09 the user approved four items, and nothing else. Each is recorded here with its evidence. No preset value, data file, curation entry or ZDATA byte changed. The engine changed in the default patient-zero region (item 3) and in how international air routes attach to regions (item 4), and one constant moved when it was re-calibrated after them (`REG_LOCK` 0.5 → 0.6, §12.6.7). The "before" of every comparison here is the engine of §12.16, frozen in `tools/baseline-v6/` ("package-4 WIP").

**Item 1: decision D1 is option (a).** `TIMING_TARGET` is `"step"` in `tools/realism.mjs`: `regions.timingStepOff` and `regions.timingStepOn` carry the target ≥ 15 days and pass (17.0 and 23.0 days). `regions.timingOff` and `regions.timingOn` are report rows whose target column reads "report (pre-registered target ≥ 15 d per tenfold area: failed)", with their values (4.2 and 9.5). §12.5.3 records the decision, the date and the reason. The README and the guide say plainly that the delay regions add does not grow measurably with area within the split countries (both slopes' 90% intervals reach zero) and that the original target failed. The harness still has 34 rows with a target. `test/realism.test.mjs` H-6 checks `tools/regions-v5.json`, written while the setting was `"slope"`, against the targeted pair that file records (`metrics.regions.timingTarget`).

**Item 2: §7 test 8's surveillance check is judged on the §7 set.** The original definition (Shambler from Brazil, seeds 1–6: contained with surveillance ×4 ≥ contained with ×0.25) gave 1 → 0 on the package-4 engine. It was chance: seed 2 at ×0.25 dies out by itself on day 11, before anything travels, and no lever of the ladder moved either side, while the §7 set (the five patient zeros × seeds 1–6, 30 runs) gave 4 → 7 and 300 Brazil seeds gave 8 → 16. The check now runs on the §7 set: contained(×4) ≥ contained(×0.25) over those 30 runs. It gives 4 → 8 on the re-calibrated engine (Brazil alone still 1 → 0). **The change was made after the failure had been seen.** The military and travel-policy checks are unchanged. Recorded in §7 test 8, §12.6.7 and the README; `tools/calibrate.mjs` prints both counts.

**Item 3: a country-level patient zero starts in the region holding the country's busiest airport.**
- **Diagnosis (engine fixer, seeds 1–15, `regions.origins`).** A one-pool country gets the national climate, the average air access and every land border at once; a region gets only its own, and the cause differed by country. China's region 0 (Henan and Shanxi) has no airport and no international border: Shambler from there was contained in 10 of 15 runs (one pool 2, Guangdong 2). Giving Henan average or Guangdong-level air access only moved it to 9 and 7 of 15, and Guangdong's climate to 8 of 15. The real driver is land exits: as one pool 11 of 15 first exports were overland (8 to Russia), and from Guangdong 10 of 15 go overland to Hong Kong and Macao. In the United States the airport idea did not apply, since region 0 (the Northeast) already holds the most US air traffic. There the cause is the cold: 4.6 °C in March against 9.9 for the country. Sprinter from the Northeast was contained in 11 of 15 runs, 1 of 15 with the national climate in the same region, and 1 of 15 from the South Atlantic (Atlanta, 10.2 °C). India and Russia barely moved.
- **Rule.** `world.rDefault[i]` is the region holding the country's busiest airport (largest `paxM`; an airport marked `domestic` counts only when the country has no other; ties go to the earlier region; region 0 when no region lists one). `ZSim.defaultRegion(world, key)` gives its index within the country. It is used by `seedOutbreak` without `opts.region`, `runHeadless`, `ZSim.DEMO`, Z1 and Z2 codes (`decode` returns the default index; `encode` writes Z2 for the default region and Z3 for any other, region 0 included) and every instrument that seeds "a country". Explicit regions (`opts.region`, Z3 codes, the setup's "Start in") are unchanged. 15 of the 37 split countries change: China → Guangdong and Hainan, the United States → the South Atlantic, India → Delhi and the Northwest, Mexico → the Valley of Mexico, Pakistan → Sindh, Saudi Arabia → Makkah, Iran → Tehran, Kazakhstan → Almaty, DR Congo → Kinshasa and Kongo Central, Sudan → Eastern Sudan, Chad → N'Djamena and the Southwest, Bolivia → Santa Cruz, Algeria → Algiers and Kabylie, Viet Nam → Ho Chi Minh City and the Mekong, Libya → Tripoli. Brazil (and the demo) stays in São Paulo.
- **`regions.origins`** (% contained · % fell; with regions / one pool), package-4 WIP → now (re-calibrated): China, Shambler 67·0 → 13·0 (13·0); China, Revenant 33·53 → 0·100 (0·100); the United States, Sprinter 73·27 → 20·80 (0·100); the United States, Revenant 100·0 → 87·7 (40·60); China, Sprinter 0·100 (13·87). The record first called the remaining United States gap "structural"; the final fix corrected that (next bullet).
- **What the evidence says (final fix; every run under the guard, `runHeadless` with an explicit region on the shipped engine).** Airports are not the mechanism. The rule works for China through Guangdong's land link to Hong Kong and Macao (a Sprinter outbreak first reaches another country on a median day 11, as one pool's does; seeds 1–40) and for a United States Sprinter outbreak through the South Atlantic's warmer March. The United States gap that remains comes from the default region, which has no land border, not from the region model: US start regions differ widely, and those on the Mexican border behave much more like one pool for Sprinter and Revenant. Over seeds 1–60 a Sprinter outbreak from the South Atlantic is contained in 7 runs (one pool 0), first reaches another country on a median day 21 (8) and has reached a median 1 other country by day 30 (10); over seeds 1–40 the world falls in 34 runs, a median 157 days in (one pool: 40 runs, 115 days). Seeds 1–40 by US start region:

| Start region | Contained: Sprinter · Revenant · Shambler (of 40) | Sprinter: first export, median day · world falls, median day (runs) |
|---|---|---|
| One pool (v5 by P4-0) | 0 · 18 · 36 | 7.5 · 115 (40) |
| **The South Atlantic** (default, ATL) | 6 · 32 · 40 | 22 · 157 (34) |
| The Northeast (region 0, JFK; borders Canada) | 20 · 37 · 40 | 10 · 169 (20) |
| South Central (DFW; borders Mexico) | 3 · 12 · 23 | 7 · 129 (37) |
| California (LAX; borders Mexico) | 1 · 11 · 27 | 7 · 130 (39) |
| Southwest (borders Mexico) | 0 · 12 · 30 | 7 · 127 (40) |
| Colorado and New Mexico (borders Mexico) | 1 · 16 · 31 | 8 · 133 (39) |
| Florida | 7 · 31 · 39 | 15 · 148 (33) |
| Great Lakes (borders Canada) | 32 · 38 · 40 | 9 · 175.5 (8) |

  No single region matches one pool on every strain (a border region contains Shambler far less often than one pool does), because one pool exports through every border and airport of the country at once. Four other default rules were measured on `regions.origins`' instrument (seeds 1–15, % contained · % fell for Shambler, Sprinter, Lurker, Revenant; in brackets the largest shift from one pool; the last column counts the split countries whose start differs from the approved rule):

| Rule | China | The United States | Differs from the approved rule in |
|---|---|---|---|
| One pool (v5) | 13·0, 13·87, 0·0, 0·100 | 87·0, 0·100, 33·0, 40·60 | — |
| **The busiest airport's region** (approved, shipped) | Guangdong and Hainan: 13·0, 0·100, 0·0, 0·100 (13) | the South Atlantic: 100·0, 20·80, 20·0, 87·7 (53) | — |
| Region 0, the most populous (on this engine) | Henan and Shanxi: 80·0, 0·100, 7·0, 33·47 (67) | the Northeast: 100·0, 60·40, 33·0, 100·0 (60) | 15 countries |
| The most international air departures (Σ route volume × the region's departure share) | Shanghai and Zhejiang: 20·0, 7·93, 0·0, 0·100 (7) | the Northeast (60) | 4: the United States, China, Mexico (Gulf and Southeast), Pakistan (Punjab and Islamabad) |
| The busiest airport among regions with an international land border | Guangdong and Hainan (13) | South Central: 47·0, 7·93, 7·0, 27·73 (40) | 10: the United States, Indonesia, Russia, South Africa, Mexico, Brazil (Brasília, Goiás and Mato Grosso do Sul: the demo would change), Iran, Saudi Arabia, Egypt, Libya |
| The capital's region | Beijing, Tianjin and Hebei: 53·0, 0·100, 0·0, 7·87 (40) | the South Atlantic (53) | 11 |

  Over seeds 1–40 the approved rule's largest shift is 5 points for China and 38 for the United States; the border rule's is 32 for the United States (Shambler 58% against 90%). India and Russia are within 13 points under every rule. None of the alternatives is better on every strain and country, and the land-border rule would move the demo and need a re-calibration, so the approved rule is kept and the choice is the user's (README, "Choices still open").
- **What each instrument seeds now:**

| Instrument (rows) | Seeds | Changed? |
|---|---|---|
| COVID-19 (`covid.*`, `micro.ranks`, `observe.covid`) | the region holding `CHN-1807` (Hubei and Anhui) | no (pre-registered, §12.5.1) |
| H1N1 (`h1n1.*`, `observe.h1n1`) | the region holding `MEX-2734` (Gulf and Southeast, which is not Mexico's new default) | no (pre-registered) |
| SARS 2003 (`heldout.sarsMap`, `heldout.sarsFull`) | the region holding `CHN-1180` (Guangdong and Hainan) | no (pre-registered; it is also China's new default) |
| SARS variant (`heldout.sarsHK`), mpox (`heldout.mpoxMap`, `heldout.mpoxFull`) | Hong Kong, the United Kingdom: one pool | no |
| mpox variant (`heldout.mpoxNGA`) | `{region: 0}` explicitly: Lagos and the Southwest (also Nigeria's default) | no (pre-registered) |
| §7 set (`personalities`, `detection`, `denial`, `waves`, `behaviour`, `regions.world`; §7 tests 5 and 8) | the default region of Brazil, India, Nigeria, Germany, Japan | India: Uttar Pradesh → Delhi and the Northwest; the others unchanged |
| Brazil-based rows (`tail`, `flights`, `cordons`, `perf`, `perf.futures`, `islands.nz`, `demo`) | São Paulo | no |
| `islands.origin` (Iceland, Nigeria) | one pool; Lagos and the Southwest | no |
| `borders.indChn` (India → China overland), `sea.reach` (12 pairs), the US land diagnostic | the default region | India → Delhi and the Northwest; China → Guangdong and Hainan; the United States → the South Atlantic; Libya → Tripoli; the others unchanged |
| The isolated instrument (`regions.timing*`, `regions.holdout*`) | the default region (`seedOutbreak(key, 5)`) | yes, for the 15 countries above. §12.5.2 wrote "(region 0)", the default at the time; the instrument seeds "a country", so it follows the new default. Seeded in region 0 on the same engine it gives: step 17.5 and 29.0 days, slope 5.9 and 10.7, holdout 129 days (20 of 35 ≥ 120): every target passes either way (§12.5.3) |
| `regions.origins` | the default region; the row now names it | yes (that is the point of the row) |

**Item 4: international air routes attach to the regions that own their airports** (§12.3.7, first item).
- **Before:** 413 of 879 air arrival records into split countries (47%) named an airport outside the landing region (Sprinter from Brazil, seeds 1–10, to day 120). Departures from a split country used one access vector for every route: 10.9% of departure records from Brazil and 64.1% from China named an airport in another region.
- **After:** no arrival record outside its landing region, across the four presets and the origins tested (Brazil, India, China, the United States). Departure records whose airport lies outside the travellers' home region are 2.5–6.8%: the `REG_AIR_MIX` catchment, where a quarter of air access is spread evenly so that people in regions without an airport can fly. Getting that to 0 would need relabelling the record's departure region or `REG_AIR_MIX` 0, neither of which was approved.
- **Kept:** with even prevalence, national flows equal v5's to 1e-9 (P4-5 on the fixture, P4-5b on the shipped regions); conservation, determinism, the discrete-mode rules and the integer cap; P4-0 identity with `regions: false`. The ZDATA is unchanged (363 KB); the blocks are computed in `createWorld` (about 19 ms). The minor-route device (§12.3.7) keeps the cost inside the budget: without it Lurker took about 85 ms more per run.
- **Land, link and sea** attachments had no mismatch before or after (over 11,000 records checked): unchanged.

**Re-calibration** (§12.6.7, "Re-calibration after the approved fixes"). With items 3 and 4 the Sprinter tail failed (5.10%, and P2-2 with seeds 2 and 3 at 5.64% and 5.59%). The ladder found `REG_LOCK` 0.6 as the smallest change that passes: every §7 band on the §7 set and on 230 runs, 34 of 34 rows with a target (perf on a quiet machine: Lurker 269–273 ms, 10 futures 2.58–2.60 s), the demo §3.1 criteria (seed 436 kept; the world falls on day 110), P4-0 identity and the island tests.

**Tests and checks after the four items** (integration, before the final fix):
- `npm test`: 192 tests, 190 pass. The engine, data and region tests pass in full (140 of 140, including the re-based test 8 and P2-2), and so do the realism-harness tests. The failure is U4-1 in `test/build.test.mjs` (with its parent "real build"): `tools/realism-v6.json` no longer matches `src/sim.js`, so the bundled scores are stale until that file and `tools/heldout-ladder.json` are regenerated after the freeze (default metrics under the guard first, then the held-out rows once, logged in both references' `exposures`) and the page is rebuilt.
- `node tools/smoke.mjs` on a scratch build (`dist/` untouched): 190 of 192. U-5 fails for the same stale scores. "[tablet] scrubbing a fallen country" fails because of the demo, not the page: the check views the fallen country with the most hiders at fall day + 5, and with this engine that country is Nigeria, which falls on day 110, the world's last day. The view day is therefore the current day, so the why-text correctly has no "(Rates as of day N.)" suffix. The check needs a view day before the run's end.
- The page builds at 1,062,433 bytes (1,038 KB), under 2 MB.

**Held-out integrity.** No held-out row was computed while anything was changed or tuned: every tuning run used the default metric list under `tools/heldout-guard.mjs`, and `REG_LOCK` was chosen on the tail row and P2-2 alone. Two reads to log, and two computations:
- Reading SPEC §12.6.7 and the README's package-4 results, as instructed, showed the integration agent the held-out table printed there (the values measured on the WIP engine). The engine fixer reported the same for §12.6.7. Nothing was tuned toward them.
- After the constant was frozen, `npm test` computed 2-seed held-out rows in memory without printing them (`test/realism.test.mjs` D-6e and the ladder test), and the scratch build for the smoke test read `tools/realism-v6.json` (the WIP engine's held-out rows) into the page.
- Both references' `exposures` need these entries when the held-out rows are next measured. Until then the README marks its held-out rows as those of the engine before the fixes. (Done at the final fix: both entries are logged and the rows were measured once more; below.)

**Left for other owners** (all done: the UI items by the UI agent, the rest at the final fix below):
- **UI** (`src/app.js`, `build.mjs`, `tools/smoke.mjs`):
  - The setup's "Start in" must default to `ZSim.defaultRegion` and label it for its airport (for example "Busiest airport: {Region}" instead of "Most populous"), and always pass the chosen region when it seeds a split country.
  - The guide's "Where it starts" paragraph still says a patient zero starts in the most populous region, and its pzNote reads region 0. It should read the default region and the new `regions.origins` cells.
  - The guide's "Abroad" item still says arrivals land by airport share, not by the route's destination airport. Since item 4 they land in the region owning the arrival airport, and the arc workaround (`arcEndAirport`) is a no-op.
  - The guide's timing sentence must say plainly, under D1, that the delay does not grow with area and that the pre-registered target failed. The current text, "grows only a little with area", should change.
  - The smoke check "[tablet] scrubbing a fallen country" needs a view day before the run's end (for example `min(fallDay + 5, sim.day − 1)`, or a country with `fallDay + 5 < sim.day`).
  - `build.mjs` may copy the slope rows' new `preRegistered` field for the guide.
- **Final agent:**
  - Regenerate `tools/realism-v6.json` and `tools/heldout-ladder.json` by the documented procedure.
  - Log the exposures above.
  - Rebuild `dist/`.
  - Update the README's held-out rows and paired change.
  - Re-freeze `tools/baseline-v6/`.

**Final fix (October 2026).** Two verifiers re-checked the four items, the re-calibration and the page from scratch (every harness and calibration run under `tools/heldout-guard.mjs`); their confirmed claims held, and they raised 15 issues. The final fixer re-checked each before changing anything. No constant, preset value, data file, curation entry, ZDATA byte or mechanism that the shipped data reach changed: the default-region rule is the approved one, and the default harness under the guard reproduced all 173 non-perf rows of the re-calibration's run exactly.

| # | Issue | Resolution |
|---|---|---|
| 1 | Item 3's record called the remaining United States gap "structural"; airports are not the mechanism; no alternative rule was evaluated | **Corrected** (README item 3, §12.12 item 4, item 3 above, the engine header): the gap comes from the default region; China works through Guangdong's land link, US Sprinter through climate. Four alternative rules measured (table above): none is better on every strain, so the approved rule is kept and the choice goes to the user |
| 2 | The isolated instrument moved off the "region 0" of §12.5.2 without the user's decision | **Kept on the new default and flagged to the user**: item 3 names "the realism instruments that seed 'a country'", the shipped values are the less favourable ones, and both sets of values are recorded (§12.5.3, item 3 above); `{region: 0}` in `isoCountry` restores the pre-registered wording |
| 3 | The tail and P2-2 pass by seed luck | **Reported** (README thin margins and open choices): with 7–10 of 36 seeds in the high mode, P2-2's three seeds all land low with a probability of roughly 0.4–0.5; re-basing it, as test 8 was, is the user's call. No change |
| 4 | Departure records still name another region's airport (the `REG_AIR_MIX` catchment) | **Open choice for the user** (README): accept, relabel the record's departure region, or `REG_AIR_MIX` 0 with a re-calibration. P4-13's cases: 2.7%. No change |
| 5 | A split country with no airport group silently lost air flows | **Fixed**: every region becomes a group with population shares (`buildRegions`), §12.3.7 and test P4-13c (before the fix, flows into one-pool countries differed from one pool by 4e-4 relative on that fixture). The shipped data never reach it |
| 6 | Factual slips | **Corrected**: India → Sri Lanka comes from Delhi's domestic airport (re-measured: Delhi 13 of 16, 0 with domestic flights off; Uttar Pradesh 2); §12.3.7's minor-route records; "contained by day 120" for the 300-run figure in the README |
| 7 | Cold-start margin; test 12 flaky under load | **Re-measured and recorded** (§12.9): the harness perf rows pass on a quiet machine (Lurker 268–272 ms); test 12 passes after the rest of its file (267–269 ms) but failed 2 of 3 `npm test` runs under the parallel load (313 and 320 ms), and a cold first run fails when the test runs by itself. Open for the user (README) |
| 8 | The exposure log was incomplete | **Logged** in both references: "package-4 approved fixes: reads and in-memory computations before the freeze" and "… Steps 6 and 8 repeated" |
| 9 | A United States start still behaves very differently from v5 | **Recorded** with issue 1: first export, countries reached by day 30, the world's fall day and the per-region table (above and README) |
| 10 | U4-8 failed under load; "194/195" did not reproduce | **Re-measured on a quiet machine**: 4.25–4.70 s and 2.73–2.78 s over 14 fresh pages (budgets 5 s and 3 s; margins about 6% and 7%); the smoke test passes 195 of 195 (4.0 s and 2.7 s). Under load it can fail, as the verifier found |
| 11 | "It does not grow with area." beside positive slopes; the wording hinges on a bound at 0.0 | **Fixed**: "It does not grow measurably with area within the split countries.", shown while both intervals reach zero; the README and §12.5.3 carry the same condition |
| 12 | The guide never said the step target replaced the failed one | **Fixed**: "Regions add a step, not a slope, so after that failure the added delay itself became the target." (smoke U4-5 checks it) |
| 13 | The guide's fallback on an engine without `ZSim.defaultRegion` | **Fixed**: "Where it starts" and "Abroad" follow `typeof ZSim.defaultRegion === 'function'` (checked on a page built with the engine before the fixes: "the country's most populous region", Henan and Shanxi, and no airport-landing claim) |
| 14 | Stale record text | **Fixed**: §12.7's template, §12.10 (P4-13c, the new smoke checks, 195 in all), §12.6.7's two "at the time" bullets, the README's smoke list and "at every allowed setting" (before the fixes); also the README's "Martial law halves this traffic" (`REG_LOCK` is 0.6) |
| 15 | The README overstated how closely China matches one crowd | **Fixed** with the guide's wording and every China cell |

**Results after the final fix** (the engine is frozen in `tools/baseline-v6/`: `sim.js` sha256 `351b491d…`, re-frozen; `zdata.json` unchanged, its ZDATA hash `e125cde4…` is the one measured):
- **Harness** (`tools/realism-v6.json`, `--heldout --seeds 40`, written 2026-10-09T22:13Z–22:16Z after a default run under the guard; ladder 22:16Z): 34 of 34 rows with a target pass. Perf as stored: 178, 59.9, 268.1, 161.2 ms; 10 futures 2,570 ms.
- **Held-out rows** (measured once, logged; paired changes from `--compare tools/realism-v5.json tools/realism-v6.json --heldout`; the ladder's "v5" and "regions off" stages agree on every row):

| Row | v5 | Package 4 after the approved fixes | Paired change |
|---|---|---|---|
| SARS 2003, map set (25) | 0.178 [−0.239, 0.591] | 0.249 [−0.134, 0.622] | +0.071 [−0.133, +0.360] |
| SARS 2003, full set (28) | 0.223 | 0.258 [−0.120, 0.574] | +0.035 [−0.176, +0.278] |
| SARS 2003, Hong Kong variant (27) | 0.130 | 0.154 [−0.205, 0.523] | +0.024 [−0.160, +0.103] |
| mpox 2022, map set (85) | 0.600 [0.457, 0.713] | 0.599 [0.457, 0.711] | −0.001 [−0.048, +0.042] |
| mpox 2022, full set (91) | 0.621 | 0.623 [0.500, 0.728] | +0.002 [−0.042, +0.043] |
| mpox 2022, Nigeria variant (92) | 0.561 | 0.560 [0.411, 0.685] | −0.001 [−0.038, +0.037] |

  Every paired change is "no measurable change"; every row moved by at most 0.010 from the engine before the fixes (SARS map 0.253, mpox map 0.601). The naive baselines are unchanged (SARS distance −0.113, airport size 0.095; mpox 0.404 and 0.455). Nothing was changed after they were read.
- **`npm test`**: 193 tests (P4-13c added). The first run after the freeze passed all 193; the next two failed only test 12 (Lurker `runHeadless` 313 and 320 ms under the parallel load; issue 7).
- **`node tools/smoke.mjs`**: 195 of 195.
- **Page**: `npm run build` prints "fresh"; 1,075,837 bytes (1,051 KB), under 2 MB.

### 12.18 Test 12 measurement (October 2026)

§7 test 12's limits are unchanged: a 730-day run with full history < 1000 ms and `runHeadless` < 300 ms per preset (Brazil, seed 1). What changed is how it measures. This was done after the failures recorded in §12.17 had been seen (Lurker `runHeadless` 313 and 320 ms under `npm test`'s parallel load; cold first runs in a fresh process).

1. **Best of three.** Each figure is the fastest of three wall-clock runs. Other load and a cold JIT can only make a run slower, so the fastest run is the closest to the engine's own cost.
2. **Run on its own.** `npm test` runs every other test in parallel (`--test-skip-pattern`), then test 12 alone (`npm run test:perf`, `--test-name-pattern`). On this machine (Apple M4: 4 performance and 6 efficiency cores), with the other test files running, the best-of-three Lurker `runHeadless` read about 300 ms against 267 ms alone.
3. **CPU time was tried and rejected.** Measured as process CPU time (`process.cpuUsage`), the parallel-load figure was still 300.2 ms, because the run lands on slower cores and needs more CPU time there too; for short runs CPU time also counts the JIT's background compile threads (Sprinter full run 154–214 ms CPU against 75–101 ms wall).

Result on a quiet machine: three full `npm test` runs passed (192 tests in parallel, then test 12: Lurker `runHeadless` 265.1–267.8 ms). Test 12 remains a wall-clock test with a margin of about 10%: other heavy programs running at the same time can still make it fail, and a slower machine may need the budget restated.

## 13. Package 5 plan (pre-registered)

Status: **pre-registered on 2026-10-10**, on the branch `package-5`, and committed before any code, data or test changes. The user approved package 5, "pay down the debt", with four parts: **A** spec consolidation, **B** a speed pass, **C** a re-base of the survivor check, **D** near-limit warnings. Package 5 adds almost no new behaviour:
- The engine's results must stay **identical** to `tools/baseline-v6/` (§13.4.1).
- What is measured changes only in two places. C redefines the statistic of `tail.brazil` and of P2-2's tail check. D adds a flag that never changes a status.
- The decisions below are made now, before any engine change. When this section is folded into the consolidated spec, its decisions become decision records (§13.5.1, Appendix A), and its text is kept verbatim in `SPEC-HISTORY.md` (§13.5.2).
- The plan was reviewed by a critic before the commit. §13.7 records every amendment, applied or declined, with its reason.

Wherever this section conflicts with an earlier one, this section wins. The "before" of every comparison is `tools/baseline-v6/` (`sim.js` sha256 `351b491d…`, ZDATA hash `e125cde4…`). It equals the current `src/sim.js` byte for byte, and `buildZData()` gives the same ZDATA hash.

### 13.1 What the planner measured (2026-10-10)

Setting: this machine (Apple M4, 4 performance and 6 efficiency cores), Node v24.14.0, 1-minute load average 1.9–2.4. Every engine run used `tools/baseline-v6/` or the identical `src/sim.js`. The tail measurements ran under `tools/heldout-guard.mjs`. Instrumented copies of the engine lived in the scratchpad only. No project file other than this section changed.
- `npm test`: 192 tests pass in 71.8 s (parallel phase), then §7 test 12 passes in 5.5 s (Lurker: full run 266.9 ms, `runHeadless` 264.3 ms). Wall time is 77.6 s. `test/sim.test.mjs` is the critical path at about 70 s; `test/realism.test.mjs` takes about 61 s and `test/sim-regions.test.mjs` about 34 s.
- The tail values (C, §13.2.4), the near-limit list (D, §13.3.5) and the profile (B, §13.4.4) are given in their sections.
- **The critic re-measured** (scratch only, on `tools/baseline-v6/`, the tail under the guard): the Sprinter-from-Brazil tail on seeds 1–360, the run times of the tail and of Lurker, and how U4-1's freshness check works. The finaliser repeated the 360-seed tail run and got the critic's figures exactly: the count and range of each mode, the block medians, and the pass counts of the old checks (§13.2.4). With `runOn` to day 730, one Sprinter run takes 304–323 ms (median 318 ms over seeds 1–36; 896 ms for the first, cold run), and seeds 1–36 take 12.6 s in all. The planner's earlier figure of about 165 ms per run was wrong.
- **Reads to log as an exposure** (§13.6.3):
  - The planner read SPEC §12.17 and the README's package-4 results, as instructed; both print the package-4 held-out rows. The planner also parsed `tools/realism-v6.json` in memory and printed only its rows with a target.
  - The critic parsed `tools/realism-v6.json` in memory and printed only rows without held-out values (the 34 rows with a target and the report rows). It read `dist/index.html`, which holds held-out rows, for byte counts only. It did not read SPEC §12.17 or the README's results.
  - The finaliser read SPEC §12.18 and this section, and opened no file that holds a held-out row.
  - No held-out row was computed. Nothing in package 5 can be tuned toward a held-out row: the engine's results may not change, and neither the C statistic nor the D rule reads a held-out row.

### 13.2 C: the survivor check, re-based on 72 seeds

#### 13.2.1 The statistic (decided now)

- **Runs.** Sprinter preset (`DEFAULT_PARAMS` + `PRESETS.sprinter.params`), patient zero Brazil (`076`) in its default region (São Paulo), 5 bitten, seeds **1–72** (amendment U1, §13.7; the plan first named 36). Each run uses `runOn: true`, `maxDays: 730` and `{history: false}`, and runs to day 730. This is the harness's existing `runLong`, and it equals P2-2's `run(...)` + `runTo(730)` on every seed; the two were measured equal on seeds 1–36.
- **Per seed:** x_s = (S + E1 + E2 + R)[Brazil] / pop0[Brazil] at day 730. That is Brazil's humans left, hiders included, as today. A seed in which Brazil **never fell** (`fallDay[Brazil]` = −1 at day 730) has x_s = 1 (100%).
- **Pass rule (all three parts):**
  1. The **median** of the 72 values (the mean of the 36th and 37th smallest, never-fell seeds included) lies in **[1%, 5%]**.
  2. **Every seed is ≥ 1%** (the minimum of the 72). This keeps the part of P2-2 that never depended on luck: it guards against hiding failing, as in v3 (0.001%).
  3. **Every seed in which Brazil fell is ≤ 10%** (twice the band's upper bound). This guards the top, which the median alone leaves open: up to 35 of the 72 could sit at any level. Never-fell seeds are excluded; they are 100% by definition, and at least one is in about 55% of 72-seed sets (4 of 360 seeds never fell).
- **Modes, by a fixed rule** (reported, not targeted), from Brazil's `collapseDay` and `fallDay` at day 730:
  - **never fell:** `fallDay` = −1;
  - **high:** fell, `collapseDay` = −1 (the government never collapsed);
  - **low:** `collapseDay` ≤ 100;
  - **middle:** `collapseDay` > 100.

  Over seeds 1–360 no collapse falls on days 91–110 (§13.2.4), so day 100 separates the low and middle modes cleanly.
- **Also reported, not targeted:** the number of seeds above 5%; the minimum; the maximum over the seeds in which Brazil fell.
- **Chance-failure target, and how this rule meets it.** Target: after a change that redraws the random streams, the check should fail by chance in at most 1 re-draw in 40 (2.5%) at the measured share of seeds above 5% (p = 118/360 = 0.328). The 72-seed median fails by chance in about **0.15%** of re-draws: 0.14–0.15% by resampling the 360 measured values (two independent resamplings of 200,000 and 400,000), and 0.08–0.18% by binomial bounds at p = 0.328. At the upper end of p's 95% interval (0.281–0.378) it is 1.3–2.5%, so it meets the target over nearly the whole interval. The plan first named 36 seeds; the user chose 72 on 2026-10-10, before any engine change (amendment U1, §13.7): the 36-seed median would fail by chance about 1.8% of the time at the measured p and 4.8–9.6% at its upper end, which is the kind of chance failure this re-base exists to remove.
- **Why no cap on the share above 5%.** At the measured share above 5% (118 of 360, p = 0.33), a cap such as "at most 12 of 36 above 5%" would fail by chance in about 40% of re-draws (1.5% at the low draw p = 7/36 of seeds 1–36). That is the luck this re-base removes.

#### 13.2.2 Harness row (`tools/realism.mjs`, owner H)

- `tail.brazil` keeps its id.
  - Label: `Sprinter BRA, day 730 (long night, 72 seeds): Brazil humans left, median [range where Brazil fell] · seeds above 5% · modes`.
  - Target: `median 1%–5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10%`.
  - Status: PASS exactly when all three parts hold.
  - Display: `2.97% [2.37%–5.69%] · 19 of 72 above 5% · modes low 50, middle 5, high 17, never fell 0`. The range covers only the seeds in which Brazil fell, so a never-fell seed never turns it into "2.37%–100%"; the never-fell count is always printed, even when 0.
  - JSON adds `n` (72), `perSeed` (72 fractions rounded to 7 decimals), `perSeedMode` (72 of `low`, `middle`, `high`, `never`), `modes` (the four counts), `above5`, `min` (over all seeds) and `maxFallen` (over the seeds in which Brazil fell; `null` when none fell).
- The row always uses seeds 1–72, not `cap()`: the target is defined for 72 seeds, so `--seeds` (default 40) does not shorten it.
- **Every other tail row is unchanged in definition and value.** `tail.world`, `tail.bigFallen`, `tail.peakHidden`, `tail.hiddenEnd`, `tail.fallenN`, the Revenant report rows `tail.rev*` and `micro.fallen` keep seeds 1–6 (`cap(6)`).
  - Each seed's run is computed once and cached per seed, so the 72 runs serve every row. A fault in this caching would move those rows; §13.6.2 step 4.2 checks them against the plan-commit harness.
  - Cost: 66 extra Sprinter runs at about 0.32–0.37 s each, so **about 21–24 s** per harness run on the v6 engine (26.3 s for all 72 runs, measured alone on 2026-10-10).
  - Measured now on seeds 1–36, `tail.world` (30.2–31.2% per seed) and `tail.bigFallen` (1 seed of 36 above 5%) do not depend on luck. Re-basing them is not needed.
- `tools/calibrate.mjs` prints the new statistic in place of the "seeds 1–12, high-mode count" line: the median, the minimum, the maximum where Brazil fell, the count above 5% and the four mode counts over seeds 1–72, PASS or FAIL, and each seed with its mode and its collapse and fall days. With `--quick`, seed 1 only.

#### 13.2.3 Unit test replacing P2-2's tail (owner H)

- In `test/sim.test.mjs`, P2-2 ("FALLEN on the first day fewer than 1 in 10 are left in the open; the tail; explain and views") loses its seeds 1–3 loop and its log line, and "the tail" is dropped from its title. Nothing else in P2-2 changes.
- New file `test/tail.test.mjs`, one test:
  - Title: `P5-2. survivor tail (re-based P2-2 tail, SPEC §13.2): Sprinter from Brazil, seeds 1-72, day 730: median of Brazil's humans left in 1-5%, every seed at least 1%, every seed where Brazil fell at most 10%`.
  - It builds the world with `buildZData`, runs the 72 runs of §13.2.1, asserts all three parts, and logs the median, the minimum, the maximum where Brazil fell, the count above 5%, the four mode counts and the 72 values (two decimals).
- **Runtime budget, from a measurement.** On the v6 engine one run takes about 0.32 s (304–323 ms; median 318 ms), so the 72 runs take about 23–26 s (26.3 s measured alone on 2026-10-10), plus 1–2 s to build the world.
  - Limit: **≤ 40 s when run alone**, `node --test test/tail.test.mjs`. It holds on the v6 engine, so C's acceptance does not depend on B. It should be lower after B.
  - H measures it alone on the v6 engine when the test is first written (step 2) and reports the figure.
  - Because it is its own file, it runs beside `test/sim.test.mjs` in `npm test`'s parallel phase and does not lengthen the critical path. P2-2 itself loses about 0.5 s.
  - `npm test`'s wall-time criterion is in §13.6.4 item 1.

#### 13.2.4 What is known about the distribution (context for the reader)

**Measured now on `tools/baseline-v6/`** (Brazil's humans left at day 730, %, seeds 1–72; values above 5% in bold; seeds 37–72 re-measured and checked against the critic's 360-seed run on 2026-10-10, identical):

| Seeds | Per-seed value (%) |
|---|---|
| 1–6 | 2.927 · 2.863 · 3.545 · **5.585** · 4.963 · 2.729 |
| 7–12 | 3.040 · 3.076 · 2.760 · 2.781 · 3.016 · **5.660** |
| 13–18 | 3.382 · 3.064 · **5.082** · 2.780 · 3.106 · 3.051 |
| 19–24 | 3.564 · **5.561** · 2.628 · 2.907 · 3.099 · 2.552 |
| 25–30 | 2.929 · 2.882 · **5.630** · 2.667 · 2.908 · **5.070** |
| 31–36 | 2.573 · **5.685** · 2.840 · 2.717 · 2.685 · 2.568 |
| 37–42 | 2.702 · 2.728 · **5.691** · **5.659** · 2.686 · 2.689 |
| 43–48 | 3.001 · 2.442 · **5.596** · 4.947 · **5.609** · 2.365 |
| 49–54 | **5.575** · 2.850 · 2.943 · 3.147 · **5.679** · 2.479 |
| 55–60 | 2.519 · 2.930 · 4.885 · **5.533** · 2.600 · 2.785 |
| 61–66 | **5.670** · 2.591 · **5.631** · 2.885 · 2.753 · 3.120 |
| 67–72 | **5.616** · **5.635** · 2.994 · **5.621** · 2.527 · 2.742 |

- **Summary of seeds 1–36.** Median **2.97%** (18th 2.929, 19th 3.016). Minimum 2.55%, maximum 5.69% (Brazil fell in all 36). **7 of 36 above 5%**, none below 1%. The re-based row passes, and so do the old row and the old test: the 6-seed median is 3.24% (range 2.73–5.58%), and seeds 1–3 give 2.93, 2.86 and 3.55%.
- **Summary of seeds 1–72 (the re-based check).** Median **2.97%** (36th 2.943, 37th 2.994). Minimum 2.37%, maximum 5.69% (Brazil fell in all 72). **19 of 72 above 5%**, none below 1%. Modes: low 50, middle 5 (seeds 5, 15, 30, 46, 57), high 17 (4, 12, 20, 27, 32, 39, 40, 45, 47, 49, 53, 58, 61, 63, 67, 68, 70), never fell 0. The re-based check passes.
- **Seeds 1–36 are a low draw.** Over seeds 1–360, 118 seeds (32.8%) are above 5%. The chance of 7 or fewer of 36 at that rate is about 6%. Seeds 37–72 have 12 above 5%, so seeds 1–72 have 19 (26%), still below the 360-seed share.
- **Four modes, set by Brazil's government** (the fixed rule of §13.2.1):

| Mode | Seeds 1–36 (1–72) | Seeds 1–360 | Government collapses | Brazil falls | Humans left (1–360) |
|---|---|---|---|---|---|
| Low (collapse ≤ day 100) | 28 (50) | 217 | days 61–90, 16–41 days before the fall | days 85–114 | 2.35–3.89%, none above 5% |
| Middle (collapse > day 100) | 3 (5) | 33 | days 111–126, 0–4 days before the fall | days 113–127 | 4.71–5.09%, 8 above 5% |
| High (never collapses) | 5 (17) | 106 | never | days 117–148 | 5.50–5.70%, all above 5% |
| Never fell | 0 (0) | 4 (210, 273, 291, 310) | never | never | 100% |

  - The middle mode **straddles the 5% bound**, so "above 5%" alone hides it. The mode counts are printed for that reason.
  - Over the 356 seeds in which Brazil fell, the maximum is 5.70%, so part 3 of the rule (≤ 10%) has a margin of 43%. The minimum over all 360 is 2.35%.
- **Known before (§12.6.1, §12.6.7, §12.17):**
  - Over seeds 1–36, 9 seeds were above 5% before the approved fixes, and 10 with the fixes at `REG_LOCK` 0.5. At 0.6 it is 7.
  - The 6-seed row failed once at 5.10%: the middle mode sits on the bound.
  - P2-2 failed once with 2.97, 5.64 and 5.59%.
  - v5 was unimodal (1.87–1.97%, seeds 1–12).
  - Which mode a seed lands in follows no lever monotonically.
- **How fragile the old checks are, over seeds 1–360.**
  - P2-2's rule (seeds 1–3 each in 1–5%) passes on only 34 of the 120 disjoint triples (28%).
  - The 6-seed median fails on 8 of the 60 disjoint 6-seed blocks (13%; 15% by resampling).
- **How robust the new statistic is.** The 72-seed median fails when 37 or more of the 72 seeds are above 5%. It can also fail when exactly 36 are, if the 36th smallest is a middle-mode value (the mean of the 36th and 37th is then above 5%).
  - **Resampling** 72 seeds with replacement from the 360 values (200,000 resamples, 2026-10-10): the median fails in **0.15%**. It is ≥ 4.5% while passing, and so WARNs under D, in a further 2.8%. Its quantiles are 2.91% (5%), 3.02% (50%), 3.76% (95%) and 4.91% (99%).
  - **For comparison, the 36-seed median** (the plan's first choice):
    - **Resampling** 36 seeds with replacement from the 360 values (400,000 resamples): the median fails in **1.8%**. It is ≥ 4.5% while passing, and so WARNs under D, in a further 6.0%. Its quantiles are 2.87% (5%), 3.02% (50%), 4.90% (95%) and 5.23% (99%).
    - **Binomial bound,** P(18 or more of 36 above 5%): 2.4% at p = 0.328; 0.4% at p = 0.281 and 9.6% at p = 0.378 (the 95% interval of p).
    - **Disjoint 36-seed blocks** of seeds 1–360: 8 of the 10 medians are 2.92–3.03%. Blocks 8 (seeds 253–288, 18 above 5%) and 10 (seeds 325–360, 17 above 5%) give 4.97% and 4.95%: both pass, and both would WARN.
  - The 360-seed figures replace this plan's first estimate (4 × 10⁻⁵, taken from the low draw of seeds 1–36), which was about 400 times too low.
- **What the reader should know:**
  - The statistic was chosen after seeing these values, but while every old and new check passes. It is not a rescue after a failure. The surveillance re-base of §7 test 8 was made after a failure; this one is not.
  - In package 5 the engine's results may not change (B), so the 72 values cannot move. The re-base matters for later packages: after a change that redraws the streams, the check fails by chance about 1 time in 700 (1.3–2.5% at the upper end of p's interval).
  - A pass does not show that the high mode is rare: up to 35 of 72 seeds may be high. The count above 5% and the mode counts are printed, so a reader sees it. A median in 4.5–5% is flagged by D.

### 13.3 D: near-limit warnings

A row that passes, but close to a bound it must not cross, is flagged **"WARN: near limit"**. The flag is information only: it never turns a PASS into anything else, and it never changes a count of PASS, WARN or FAIL.

#### 13.3.1 The rule, by kind of check

Every row with a target lists its checks. A check has a quantity, a value, an operator, a bound and a **quantity type**. Its **kind** follows from the type by the fixed mapping below; neither the row's author nor a later package chooses it. Its **margin** is the distance from the value to the bound on the passing side; for a range, the nearer bound counts. Margins are rounded to 4 decimals before the comparison. A row is near its limit when its status is PASS and **any** of its checks has a margin at or under the threshold of its kind (an inclusive comparison):

| Quantity type → kind | What has this type | Margin | WARN when | Why this threshold |
|---|---|---|---|---|
| `rho` → `rho` | a Spearman ρ (arrival order; target ≥ 0.70) | value − 0.70, absolute, on the stored 3-decimal value | margin ≤ **0.03** | Five 40-seed blocks spread by up to 0.014 (README, package 1), and engine changes moved H1N1 by 0.01–0.02. 0.03 is about twice either |
| `count` → `count` | an integer number of runs out of N, or of items in one run (countries, continents, events) | the number of units between the value and the inclusive integer bound. For "≤ b" with a fractional b, the bound is ⌊b⌋; for "≥ b", ⌈b⌉. A share band over N runs (for example "contained ≥ 10%" over 30) becomes a count bound: ⌈x·N⌉ for ≥ and ⌊x·N⌋ for ≤ | margin ≤ **1** | One unfavourable run or item puts the row on its bound, and a second fails it |
| `real` → `continuous` | every other number: medians, means, shares, days, slopes; an ordering "a > b" | relative: \|value − bound\| / \|bound\|; for an ordering, (a − b) / \|b\| | margin ≤ **0.10** (10%) | The package-4 fixes moved such rows by up to 10% (holdout 140 → 126 days, −10%; demo fall day 117 → 110, −6%; Revenant HLnc 0.485 → 0.482) |
| `ms` → `perf` | a run time: `perf.*` against the target (300 ms; 3,000 ms for `perf.futures`); the hard 1000 ms limit is not used | relative: (target − value) / target | margin ≤ **0.15** (15%) | Ordinary load raises the Lurker figure by 12–16% (300 against 267 ms beside the other test files; 310 against 268 ms beside `tools/calibrate.mjs`), so a row within 15% can fail on a busy machine |
| `exempt` (overrides the type) | every check of a row in the harness's frozen `NEAR_EXEMPT` list, and no other check: `climate.annualRUS`, `climate.annualCAN`, `borders.usLand`, `denial.flag`, `micro.rule`, `regions.data`. They are fixed by data or exact invariants, which no seed can move | — | never | They change only when data or formulas change, which a review sees anyway |

Rules that apply to every row:
- Held-out rows and report rows (no target) get no flag.
- A row that is FAIL, `n/a`, or WARN under the perf rule "over 300 ms, under 1000 ms" gets `near: null`. Only a PASS row can be near its limit.
- **A check whose value or bound is not a finite number** (NaN, ±Infinity, null) has no margin and cannot raise the flag. The harness adds a line to its warnings naming the row and the check. A PASS row whose checks all lack a margin gets `near: null`. The row's status is unchanged.
- **Adding a row to `NEAR_EXEMPT`** needs a decision record in the spec (Appendix A after A). The six rows above form one decision record of their own (§13.5.1).
- At `--seeds` below 40 the flags are computed on the scaled counts and are informational, like the targets.

#### 13.3.2 The checks of each row with a target (34)

| Row | Checks (kind) |
|---|---|
| `covid.rho`, `covid.full`, `h1n1.rho`, `h1n1.full` | ρ ≥ 0.70 (rho) |
| `climate.annualRUS`, `climate.annualCAN`, `borders.usLand`, `denial.flag`, `micro.rule`, `regions.data` | exempt |
| `borders.korPrk`, `borders.indChn` | runs reached overland ≤ 2·N/16 (count) |
| `flights.bitten1000` | share < 1% (continuous) |
| `personalities.shambler` | contained ≥ 10% of N, fell ≤ 10% of N (count); HLnc ≥ 0.65 (continuous) |
| `personalities.sprinter` | fell ≥ 60% of N (count); median fall day ≤ 220 (continuous) |
| `personalities.lurker` | median mapped reached ≥ 120 (continuous); contained ≤ 25% of N (count) |
| `personalities.revenant` | fell ≥ 40% of N (count); HLnc ≤ 0.5 (continuous) |
| `demo.end` | the outcome is "fell" (not graded); fall day in 100–130 (continuous) |
| `demo.frame` | mapped countries reached 8–16, continents ≥ 2, detected ≥ 1, air arrivals in the last 3 days ≥ 1 (count) |
| `demo.fallen120` | fallen events by day 120 ≥ 6 (count) |
| `perf.shambler`, `perf.sprinter`, `perf.lurker`, `perf.revenant`; `perf.futures` | < 300 ms; < 3,000 ms (perf) |
| `tail.brazil` | median in 1–5%, minimum ≥ 1%, maximum over the seeds where Brazil fell ≤ 10% (continuous) |
| `tail.world`, `tail.bigFallen` | in 20–35%; in 1–5% (continuous) |
| `denial.lagGov` | low tercile > high tercile, for Shambler and for Lurker (continuous ordering) |
| `islands.nz` | New Zealand ≤ 2 of 10, Paraguay ≥ 6 of 10 (count) |
| `islands.origin` | Iceland ≥ 10 of 20, Nigeria ≤ 2 of 20 (count) |
| `regions.timingStepOff`, `regions.timingStepOn`, `regions.holdout` | ≥ 15 days; ≥ 15 days; ≥ 120 days (continuous) |

A row added later must declare its checks, each with its quantity type. A row with a target and no declared checks, or a check without a valid type, makes the harness throw. This keeps the rule complete.

#### 13.3.3 Display

- **Harness table.** The status column of a near row reads `PASS (WARN: near limit: <quantity> <value> vs <op> <bound>, margin <m>; WARN at ≤ <threshold>)`. Examples:
  - `PASS (WARN: near limit: ρ 0.712 vs ≥ 0.70, margin 0.012; WARN at ≤ 0.03)`
  - `PASS (WARN: near limit: Paraguay 7 vs ≥ 6, margin 1 run; WARN at ≤ 1)`
- **Summary.** The line `34 PASS, 0 WARN, 0 FAIL of 34 rows with a target` is unchanged. A second line follows: `Near-limit WARN (passing rows within the margin of a bound; never a failure): k rows: <ids>`.
- **JSON.** Each row with a target gets `checks` (a list of `{quantity, type, value, op, bound, kind}`), and `near` = `{warn, kind, quantity, value, op, bound, margin, threshold, text}` for the check with the smallest margin relative to its threshold, or `null` (see §13.3.1). `passCount()` keeps `pass`, `warn`, `fail`, `na`, `withTarget` and `heldOut` exactly, and adds `near`.
- **`--compare`.** The status column shows both sides with the flag, for example `PASS → PASS (near)`.
- **Guide** (`src/app.js`). Beside the "Pass" pill of a bundled row with `near.warn`, a second pill reads "Near limit". It has class `g-status--near`, a warning style taken from theme tokens (light and dark), not the fail style. Its `title` is the margin text. One sentence under the "Other checks" table gives the rule: "Near limit: the check passes, but by less than its margin (0.03 in ρ; one run or one item; 10% of the bound; 15% for run times)." `build.mjs` copies `near` into `window.ZREALISM` as `{warn, text}` only, which must stay under 16 KB.
- **README.** "Realism checks" gains "Near-limit warnings" with the rule and the current list. That list replaces the hand-kept "Thin margins" bullets of the current results; the package histories keep theirs.
  - The list is one line in a fixed form, so a test can read it: `Near-limit rows (from <REALISM_FILE>): ` followed by the row ids in backticks, comma-separated, in the harness's row order.
  - Test **P5-3** (`test/build.test.mjs`, owner U) checks that the README's list equals the ids of the rows with `near.warn` in `REALISM_FILE`, and that the file named in the line is `REALISM_FILE`. It skips while `REALISM_FILE`'s rows carry no `near` field (as `tools/realism-v6.json`), as D-6d skips. So the list cannot drift into another hand-kept list.

#### 13.3.4 It never changes pass/fail

- Each row's `status` is computed exactly as before. The near-limit pass runs after it, reads only each check's value and bound, and writes only `checks` and `near`.
- Test **H-9** (`test/realism.test.mjs`) checks the rule:
  1. On hand-made rows, every kind's boundary cases, including a margin equal to the threshold (which WARNs), strict and inclusive bounds, ranges, fractional count bounds, orderings, exempt rows, non-finite values and bounds, and FAIL, n/a and perf-WARN rows (all `near: null`).
  2. On a 2-seed default run, every row's `status` and `passCount()`'s existing fields are identical with the near pass on and off. Every row with `near.warn` is a PASS row. Every row with a target declares checks.
  3. Recomputing the flags from the JSON alone (`checks`) gives the same `near`.
  4. **The mapping is enforced.** Every check's kind equals the kind of its quantity type in §13.3.1, and every `count` value is an integer. `NEAR_EXEMPT` equals the six ids of §13.3.1, pinned in the test, so changing it changes the test, which a review sees. Every check of an exempt row has kind `exempt`, and no check of another row does.

#### 13.3.5 Rows that WARN today

Computed by hand from the values in `tools/realism-v6.json`, with C's re-based tail value:

| Row | Check | Value vs bound | Margin (threshold) |
|---|---|---|---|
| `h1n1.rho` | ρ | 0.712 vs ≥ 0.70 | 0.012 (0.03) |
| `borders.indChn` | India → China overland, flights off | 1 of 16 vs ≤ 2 | 1 run (1) |
| `islands.nz` | Paraguay by day 180 | 7 of 10 vs ≥ 6 | 1 run (1) |
| `personalities.revenant` | HLnc | 0.482 vs ≤ 0.5 | 3.6% (10%) |
| `demo.end` | fall day | 110 vs 100–130 | 10.0% (10%) |
| `demo.frame` | continents on the first frame | 3 vs ≥ 2 | 1 item (1) |
| `regions.holdout` | median days | 126 vs ≥ 120 | 5.0% (10%) |
| `perf.lurker` | run time | 268.1 vs < 300 ms | 10.6% (15%) |
| `perf.futures` | 10 futures | 2,570 vs < 3,000 ms | 14.3% (15%) |

- **9 of the 34 rows WARN.**
- **The nearest rows that do not:**
  - `h1n1.full` 0.734 (margin 0.034);
  - `tail.world` 30.8% (12.1% from 35%);
  - `regions.timingStepOff` 17.0 days (13.3%);
  - `borders.korPrk`, `islands.nz` New Zealand and `islands.origin` Nigeria (each 2 runs from its bound).
  - The re-based `tail.brazil`: its median is 40.6% from 5%, its minimum 155% above 1%, and its maximum where Brazil fell 43.1% under 10%.
- **`demo.end` WARNs only through the inclusive tie:** its margin is exactly 10.0% (110 against 100), and the threshold is ≤ 10%. One day later (111) it would not WARN.
- **After package 5.** Under the identity rule only the perf rows can move. If B meets its goals, `perf.lurker` and `perf.futures` leave the list and **7 rows WARN**. Any other difference from this table is a bug in the rule or in identity (§13.6.5).

### 13.4 B: the speed pass

#### 13.4.1 The identity criterion (exact)

Let **A** = `tools/baseline-v6/sim.js` and **B** = `src/sim.js`. Run them in the same process on the same ZDATA, two separate `JSON.parse` copies of `buildZData()` output. That output's `zdataHash` must equal that of `tools/baseline-v6/zdata.json` (`e125cde4…`). Give A and B the same sequence of calls. B is identical to A when every observable below is identical under the comparison rules.

**Comparison rules:**
- Numbers by `Object.is`, so −0 differs from +0 and NaN equals NaN.
- Typed arrays: the same constructor and length, and the underlying bytes equal (`Buffer.compare` over each view's byte range).
- Arrays: the same length, element by element.
- Plain objects: `Object.keys` equal *in order*, then values recursively.
- Strings and booleans by `===`; null and undefined by `===`.
- Maps: the same entries in insertion order.

**Observables:**
1. **Static members.**
   - Deep-identical: `VERSION`, `STATUS`, `STATUS_LABEL`, `FLAG`, `VIA`, `CONSTANTS`, `PARAM_META`, `DEFAULT_PARAMS`, `PRESETS`, `PRESET_ORDER` and `DEMO`.
   - Identical outputs on a fixed input list: `strainOf`, `fmtCount`, `fmtPop`, `nameOf`, `regionNameOf`, `encode`, `decode`, `flightTurn`, `defaultRegion` and every `_internal` function (the RNG helpers on seeded state copies).
2. **World.** Every own property of A's world, public and `_`-prefixed alike, exists in B's world and is identical. B may add `_`-prefixed private properties, but no public ones. Methods are compared by behaviour: `indexOf` of every key, and `rTempAt` for every region on days 0, 100 and 200.
3. **A run, compared in lockstep after every call:** `day`, `outcome` (null or deep-identical), `endedAt`, `globalAlertDay`, `flightsSince(d0)` where d0 is the value of `day` just before the call, and the events emitted during the call. After `step(1)` this is every day. After `step(k)` or `runTo(d)`, the days inside the call are covered by the records that carry their day: the events, the flight records and the history rows (observable 4).
4. **A run, at the end and on two random days in lockstep:**
   - `history.*` (Float64Array) and `hist.*` (Float32Array or Uint8Array, including `rZ` and `rO`, or null);
   - every `state.*` and `rstate.*` array, `behaviour.*`, `rFirstDay`, `rOverDay`, `rFallDay`, `rVia`, `landFlowE` and `seaFlowE`;
   - the full `events` array;
   - `flightsSince(0)`, `flightsSince(k)` for a random k in 1…day, and `flightsSince(day − 3)` (as the page's flight layer calls it);
   - every RNG stream state: `_rng`, `_arng`, `_orng`, `_rrng`, `_drng`, `_grng`. Equal states show that the same draws were made;
   - `explain(key)` for every inhabited country;
   - `dayView(d)`, `regionView(d)`, `countryHistory(key)` and `regionHistory(r)` for 3 sampled days, keys and regions;
   - `massError()` and `regionError()`;
   - `overrides` and `params`.
5. **`runHeadless`.** Its result object is deep-identical.
6. **`clone()`.** A clone taken on a random day, in both engines, then run on, is compared like 3, 4 and 7 against its counterpart. The originals are compared too.
7. **Every own property of the instance,** at the end and on the two random days of 4: every own property of A's simulation instance, public and private, exists in B's and is identical (typed arrays bytewise). This covers private state carried across days, such as `_annAt`, `_hideEp`, `_seedDay`, `_relR` and `_nS` … `_nMode`. Functions are compared by presence, and a reference to the world compares as "the world". B may add `_`-prefixed properties. The only exceptions are fields that S restructures: S lists each in the report with its reason and the observable that still covers what it held, and the reviewer of §13.6.2 step 3b checks the list.
8. **Errors.** On a fixed list of invalid calls, both engines throw an error of the same constructor with the same message. The list: `createSim` without a world; `seedOutbreak` and `setOverride` with an unknown key and with an uninhabited key; `seedOutbreak` with a region outside the country; `setOverride` with an invalid `air` or `border` mode; and `createWorld` on each of a fixed list of malformed ZDATA copies (missing countries, a duplicate key, an air edge to an uninhabited country, an invalid border class). No call that succeeds in A may throw in B.

#### 13.4.2 The tests that enforce it (owner S)

**Scenario generator** (`tools/identity.mjs`, also imported by the test). Deterministic from a meta-seed (mulberry32 per scenario index). Each scenario draws:
- **strain:** one of the 4 presets, or a custom strain with each strain key from its `PARAM_META` steps;
- **response levers:** `surveillance`, `military`, `travelPolicy` and `cordons` from their steps, and `startMonth` 1–12;
- **hidden hooks:**
  - `responses`, `travel`, `intl`, `sea`, `imports` and `denial`: each false with probability 0.1;
  - `regions`: false with probability 0.15;
  - `runOn`: true with probability 0.2;
  - `substeps`: 0 (auto) with probability 0.8, otherwise one of 1, 2, 4, 8, 16;
  - `maxDays`: one of 60, 120, 200, 365, 730;
- **patient zero:** any inhabited country, so point countries and split countries are included. A split country gets an explicit `{region}` (uniform) with probability 0.3, otherwise its default region;
- **outbreak:** `seedCount` one of 1, 2, 5, 20, 1000, so small counts start discrete pools; the seed is any uint32;
- **history:** full with probability 0.8, otherwise `{history: false}`;
- **0–4 interventions on random days:**
  - `setParams` on a random subset of the response levers;
  - `setOverride` on a random inhabited key with `air`/`border` each `auto`, `closed` or `open`;
  - a second `seedOutbreak` elsewhere, with or without a region;
  - one `clone()`;
- **stepping:** a random mix of `step(1)`, `step(k)` and `runTo(d)`, the same calls for both engines.

**Fixed set F.** Always run:
- the 4 presets × the 5 patient zeros of the §7 set, seed 1, 730 days, full history;
- §7 test 12's configuration;
- `runHeadless` for every preset × Brazil, India and Nigeria × seeds 1–2;
- `DEMO`, run to its `startDay` and then to its outcome;
- the C configuration, seeds 1–3;
- a Revenant run with `runOn` to day 730;
- **the page's futures path** (`runOdds` in `src/app.js`): `createSim(world, {...params}, seed, {history: false})`, then `seedOutbreak(pz, sc, {region})`, then `step(1)` until the run ends. It runs for Lurker from Brazil, seeds 6–15, 5 bitten (U4-8's futures), and for one split country with an explicit region other than its default;
- the error list of observable 8.

**Tests:**
- **P5-1** (`test/identity.test.mjs`, new): F plus **40** generated scenarios with meta-seed `20261010`. The first difference fails the test with a path such as `scenario 17 (lurker/356/seed 9), day 214, hist.Z[38120]: 1532.25 vs 1532.2501`.
  - Budget: ≤ 30 s alone on a quiet machine. It runs in its own file.
  - S measures it alone with B = A (before the first speed edit) and reports the figure. If it exceeds 30 s, S lowers the number of generated scenarios to fit, never below 20, and states the count. The acceptance runs below are unaffected.
- **Acceptance:** `node tools/identity.mjs --runs 600 --meta-seed 1` and `--meta-seed 2`, each F plus 600 scenarios. Each prints:
  - runs, days stepped, events and flight records compared;
  - coverage counts: discrete pools, split-country patient zeros, explicit regions, `regions: false`, `intl: false`, `runOn`, `substeps` ≠ 0, cordons > 0, overrides, mid-run seeds, clones and sea arrivals;
  - the event types seen.

  Every event type the engine can emit (every `_emit` type in `src/sim.js`) must appear at least once over the two runs. If one does not, S adds a fixed configuration that produces it and documents it.
- **Existing tests stay.** P4-0 (identity with v5 with regions off), P3-1's check that the guide's six formula expressions stay verbatim in `src/sim.js`, and every other test keep passing unchanged.
- **After package 5,** P5-1 stays as a regression test ("src/sim.js has v6's results"). A later package that intends to change results re-points it to that package's frozen baseline, with its own approval.

#### 13.4.3 Allowed, and out of bounds

- **Allowed:** any change after which the identity tests pass, and that keeps every public API member, every private member that `test/`, `tools/` or `src/app.js` read, and every `_internal` export. S records that list at the start by grep; names known now include `_stepOne`, `_arng`, `_orng`, `_rrng`, `_drng`, `_grng`, `_annAt`, `_govDown`, `_trZ`, `_trN`, `_nS` … `_nMode`, `_hideEp`, `_finish`, `_tp`, `_impA`, `_impEdge`, `_sumCountry` and `_seaRouteKind`. The six formula strings of P3-1 must also stay. Examples:
  - splitting `_stepOne` (about 1,250 lines) into phase methods or module functions, with `_stepOne` kept as the coordinator. Tests call it;
  - replacing the 17 closures created per day (`govDown`, `makeRec`, `worse`, `siftDown`, `record`, `notice`, `deliver`, `eff3`, `availOf`, `takeInt`, `topGive`, `takeCont`, `topW`, `pickR`, `giveCont`, `splitK`, `byCount`) with functions on a scratch context allocated once;
  - preallocating per-day arrays (`monthBlend`'s array, `MODES`, the flight-list sort copies);
  - hoisting property loads and loop-invariant reads;
  - reusing a value only where the original computes the same operation on the same operands;
  - private copies of world data in another layout (for example one interleaved array per air edge), with the public arrays kept. They are built lazily, on the first `createSim` for a world (cached in a `WeakMap` or a `_`-prefixed world property), never in `createWorld`. `createWorld` does no new work: it takes 35–36 ms cold against its 40 ms budget;
  - keeping a mulberry32 state in a local variable inside a draw loop and writing it back once (the same integer arithmetic).
- **Out of bounds, unless the identity suite passes bit for bit and S states why the change is exact:**
  - any change of floating-point evaluation order: associativity, a different summation order or grouping, pairwise or compensated sums, factoring (`c1·pdi` where c1 = cI·ae1 must not become `cI·(ae1·pdi)`), fusing or splitting expressions;
  - replacing `Math.pow`, `exp`, `expm1` or `log` with approximations or algebraic equivalents;
  - skipping an addition of zero (`−0 + 0` is `+0`);
  - skipping, adding or reordering an RNG draw;
  - a different order of countries, regions, edges or events;
  - caching a value across days whose inputs can change.

  The suite samples; it proves nothing. Every such change is listed in S's report with its argument. Before the freeze, a reviewer other than S reads S's whole diff of `src/sim.js` against this list (§13.6.2 step 3b).
- **Out of bounds in package 5, whatever the tests say:**
  - any change to constants, presets, data, ZDATA, event texts or the public API;
  - lower precision (Float32 state) or a change of history storage types;
  - Web Workers (declined in package 4: the artifact host's sandbox may refuse `blob:` workers);
  - an idle-time warm-up in the page (measured in package 4: about 0.5 s gained for about 0.7 s of CPU), unless the user asks;
  - a change to test 12's definition or to the harness's perf rows;
  - restating any budget. The budgets stay: test 12 < 1000 ms and < 300 ms, harness < 300 ms, futures < 5 s the first time and < 3 s after, `createWorld` < 40 ms. Tightening them after the pass is the user's decision.

#### 13.4.4 Hot spots (profile of 2026-10-10)

**Phase timers** in a scratch copy of the v6 engine; test 12's run (730 days, full history, Brazil, seed 1); the mean of 5 warm runs after a cold one. Lurker takes 276 ms uninstrumented and 297 ms with the timers:

| Phase of `_stepOne` | Lurker ms | Share |
|---|---|---|
| 5b international air | 130.1 | 43.9% |
| 4 local dynamics (`_pool`) | 71.9 | 24.3% |
| 5a domestic movement | 28.9 | 9.7% |
| 5b land and links | 22.7 | 7.6% |
| 5c apply deltas, pooled air arrivals, rounding | 5.3 | 1.8% |
| flight list (heap, sorts) | 5.3 | 1.8% |
| 3 policy | 5.2 | 1.7% |
| 7 bookkeeping (`_writeRow`, outcome) | 4.9 | 1.7% |
| 5b sea | 4.5 | 1.5% |
| 1–2 temperature and readiness | 4.4 | 1.5% |
| 2b behaviour | 4.3 | 1.5% |
| travel set-up (17 closures, `fill`s) | 3.9 | 1.3% |
| 6 status sweep | 2.8 | 0.9% |
| region sweep | 2.1 | 0.7% |

The other presets have the same shape:
- Shambler 199 ms: air 39%, local 26%, domestic 9%, land 8%.
- Revenant 187 ms (497 days): air 42%, local 24%, domestic 12%, land 7%.
- Sprinter 72 ms (119 days): local 41%, air 36%.

**Counts per Lurker run** (the world has 23,861 air edges):
- 133 air sources a day;
- 9.07M edge iterations from one-pool sources and 3.28M from split sources (about 17,000 a day). Every iteration has `pdi > 0`;
- 200k pool calls (275 a day), 26% of them discrete;
- 1.17M binomial draws, which make 6.54M Bernoulli trials, each a full mulberry32 step through the `Uint32Array` state;
- 0.61M Poisson draws;
- 133k flight-record candidates.

**V8's sampling profile** (`--cpu-prof`, 8 runs), self time:
- `_stepOne` 53%;
- `step` 16% (inlined `_stepOne` code attributed to the call site);
- `_pool` 7.4%, `binom` 5.2%, garbage collection 4.5%, `splitK` 2.2%, `poisson` 2.1%, `_writeRow` 1.2%.

The Bernoulli loop line alone takes 5.8% of the engine's ticks.

**Cold start** (what the page's first click pays):
- The first run in a fresh process takes 1,271–1,815 ms against 276 ms warm.
- In 3 cold Lurker runs, `--trace-opt --trace-deopt` showed `_stepOne` compiled 9 times by TurboFan (1,569 ms of background compile), 3 times by TurboFan OSR (270 ms) and 30 times by Maglev (841 ms). In between came about 60 deoptimisations, mostly "insufficient type feedback" for keyed or named access, binary operations and object literals: code first reached late in a run.
- The fresh-process futures proxy: `createWorld`, the demo to day 20, then 10 Lurker `runHeadless` futures from Brazil (seeds 6–15, 5 bitten, as U4-8). The first batch takes 3,623–3,664 ms (the first future 971–1,009 ms), the second 2,584–2,586 ms. `createWorld` takes 35–36 ms cold, near its 40 ms budget.
- So the giant function's re-compilation churn is the main lever for the first click. The air edge loop and the pool kernel are the main levers warm.

#### 13.4.5 Speed goals

**Hard floor** (acceptance):
- identity, at every level of §13.4.2;
- no preset slower on either workload: paired median ratio B/A ≤ 1.00;
- **Lurker's full-history run at least 20% faster:** ratio ≤ 0.80.

**Goal:** every preset's full-history run **≥ 30% faster** (ratio ≤ 0.70), and `runHeadless` likewise. Stretch: 40% (≤ 0.60).

**Futures:**

| Measure | Now | Goal | Floor |
|---|---|---|---|
| Node fresh-process first batch | 3.6 s | ≤ 0.70 × A's (about 2.5 s) | — |
| Node second batch | 2.6 s | ≤ 0.70 × A's | — |
| Page first click (`smoke --futures`, 10 fresh candidate pages per session, quiet machine) | 4.25–4.70 s (budget 5 s) | ≤ 3.0 s | slowest candidate page < 4.0 s |
| Page second batch | 2.73–2.78 s (budget 3 s) | ≤ 2.0 s | slowest candidate page < 2.4 s |
| Page paired ratio, candidate / v6 page, median over the 10 pairs: first click, and second batch | 1.00 | ≤ 0.70 | ≤ **0.85** for each |

The absolute page floors keep at least 20% under each budget, so the futures would no longer be near-limit rows. They are unpaired, so load can move them either way; the paired ratios are not. Both must hold, except under the fallback of §13.4.6, where only the paired ratios decide.

**`createWorld`** does no new work (§13.4.3): B's cold and warm times have a paired median ratio to A's ≤ 1.05, and B stays < 40 ms cold.

**A shortfall.** If the goal is missed but the floor is met, the result is reported with the bench numbers and a new profile, and it does not block the package. If the floor is missed, see §13.6.5.

#### 13.4.6 Measurement protocol

- **`tools/bench.mjs`** (new, owner S). A and B load in one process, each with its own world from the same ZDATA (hash checked). There are W = 3 warm-up rounds, then R = 15 measured rounds. Each round runs, for each preset in `PRESET_ORDER`:
  - (i) the test-12 full-history run: `createSim(world, P(id), 1)`, `seedOutbreak("076", 5)`, `step(730)`;
  - (ii) `runHeadless(world, P(id), 1, "076")`.

  Each round also runs (iii) the 10 Lurker futures of U4-8. A and B alternate within a round (A then B in odd rounds, B then A in even rounds), timed with `performance.now()`.
  - **Per workload it reports:** A's and B's medians (ms), the per-round paired ratio B/A (median and IQR), and the speed-up 1 − median ratio. Ratios from the same round cancel machine load.
  - `--json` writes the numbers.
  - `--cold N` spawns N fresh `node` children per engine, one at a time, alternating A, B, A, B. Each child builds the world, runs the demo to its `startDay`, then times the first future, the first batch and the second batch. The bench reports medians and ranges. Children are awaited; none is left running.
  - `createWorld` is timed cold (in the children) and warm.
  - `--self` runs the same bench with B = a byte-identical copy of A at another path (so both load as separate modules). It is the **A-against-A gate**: a session counts only when every workload's median paired ratio in its `--self` run is within **0.97–1.03**.
- **Page.** `node tools/smoke.mjs --futures 10 [--compare <dist of the baseline>]` (new mode, owner U). It opens 10 pairs of fresh headless-Chrome pages, 20 pages in all, and follows U4-8's steps on each. Each pair is the candidate page and a page built from the v6 engine (built by `build({root, outFile})` on a scratch copy of the repo with `tools/baseline-v6/sim.js` as `src/sim.js`, outside the repo); the order within a pair alternates. It reports each page's two batch times and each pair's ratios, and closes the browser.
  - With `--compare`, each future's result (outcome type and `humansLeftFrac`) must also be identical between the two pages of a pair. This shows identity in Chrome as well as in Node.
- **Quiet machine.**
  - At the start and end of each session, record `os.loadavg()` and the ten busiest processes from the **second** sample of `top -l 2 -n 10 -o cpu -stats pid,cpu,command`. The first sample of `top`, and `ps`'s %cpu (a decaying average), do not show current load.
  - The measuring process tree is excluded: the bench or smoke process, its children, and the agent session that started it (found by PID ancestry from the bench's own PID).
  - A session counts when the 1-minute load average is ≤ 3.0 at both ends (this Mac idles at about 2–2.5), no other process takes more than 5% CPU in either second sample, and the A-against-A gate passes.
  - Final numbers come from **two counting sessions at least 10 minutes apart**; acceptance uses the worse.
  - **Fallback.** If 3 attempts at least 10 minutes apart fail the load part of the rule, the next session whose A-against-A gate passes counts. Its paired ratios decide; the absolute page floors are reported but do not decide; and the report states the load figures. The A-against-A gate is never waived.
- **Also recorded** (not used for the speed acceptance, which uses the bench):
  - the harness's `--only perf`, twice;
  - `npm run test:perf`;
  - `npm test`'s wall time (used by §13.6.4 item 1).
- **While working,** S runs P5-1 after every change and the bench at milestones. Every run is on the default metric list and under the guard.

### 13.5 A: spec consolidation

#### 13.5.1 Target structure and length

`SPEC.md` becomes one coherent current-state spec. It keeps the old top-level topics §0–§8 at the same numbers, so "§7 test 12", "the §7 set" and "SPEC §3.1" stay valid. It adds only appendices, never a §9–§13. Any old §9.x–§13.x citation therefore fails to resolve and is caught (§13.5.5).

| New | Content (current state only) |
|---|---|
| §0 | 0.1 How to read: the current-state rule, the history file, the decision records, the section map, and the rule that this file holds no held-out value (held-out results are given by pointer only, so reading the current spec is never an exposure). 0.2 Files and ownership by role (engine, data, harness, page, spec). 0.3 Frozen artefacts (`tools/baseline-v2…v7/`, `tools/realism-v*.json`, `tools/regions-v5.json`, `tools/realism-p5-*.json`, `tools/heldout-ladder.json`, `tools/spec-ledger.json`) and the held-out files |
| §1 | 1.1 Concept and tone; 1.2 First 30 seconds |
| §2 | 2.1 Nodes and state; 2.2 World construction (2.2.1 constant factors and climate, 2.2.2 the air network, 2.2.3 land borders, volumes, closed borders and links, 2.2.4 sea routes, 2.2.5 small (point) countries, 2.2.6 regions and airport groups); 2.3 Parameters and constants (`PARAM_META`; `DEFAULT_PARAMS` with every hidden hook; **every** `CONSTANTS` entry with value, unit and meaning, and for a calibrated one its allowed range and anchor); 2.4 Strain presets; 2.5 Daily step order; 2.6 Government response (2.6.1 the status machine, 2.6.2 announcements, denial, cover-ups, leaks and imported cases, 2.6.3 what uses the announced status); 2.7 Local dynamics (2.7.1 the pool kernel and sub-steps, 2.7.2 discrete mode, 2.7.3 hiding, 2.7.4 fear, fatigue and trust, 2.7.5 learning, 2.7.6 cordons); 2.8 Movement (2.8.1 domestic, 2.8.2 international air and in-flight turning, 2.8.3 zombie flights, 2.8.4 land and links, 2.8.5 sea, 2.8.6 integer draws, allocation and rounding); 2.9 Events; 2.10 End states, the world-falls rule and `runOn`; 2.11 Determinism, streams and invariants; 2.12 Calibration (current values, the bands, the demo, and the re-calibration procedure with the guard, the ladder and the stop-and-report rule) |
| §3 | 3.1 Static members and the DEMO criteria; 3.2 World; 3.3 Simulation instance; 3.4 Batch and helpers; 3.5 Formatting and names; 3.6 Scenario codes Z1–Z3; 3.7 Private members relied on by tests and tools |
| §4 | 4.1 ZDATA and `tools/zdata.mjs`; 4.2 `build.mjs` and the page; 4.3 Data files, sources and licences (with every credit line); 4.4 Data pipelines and checks (borders, climate, regions, sea, small countries, `check-data`) |
| §5 | 5.1–5.7 as now, with §9, §10.9, §11.10 and §12.7 folded in; 5.8 The "How it works" guide |
| §6 | Default state on load |
| §7 | 7.1 Unit tests (the numbered tests 1–15 keep their numbers, then by family: R, ENG, P2, P3, P4, P5, B, D, H, R-, U); 7.2 `npm test` and test 12's measurement; 7.3 Identity tests; 7.4 The realism harness (every metric and row, its target, the near-limit rule); 7.5 Held-out validation (the rule, the references, the guard, the exposure procedure, the ladder); 7.6 The smoke test; 7.7 Performance budget and measurement; 7.8 The spec completeness check |
| §8 | Acceptance checklist |
| App. A | Decision records |
| App. B | Known limits and open choices |
| App. C | Section map, old → new |
| App. D | Completeness index (constants, parameters, rows, files, licences → section) |

- **Length.** Target `SPEC.md` ≤ **335 KB** (half of today's 666,689 bytes), ceiling 400 KB. If the ceiling cannot be met without dropping a current rule, the rule stays and the size is reported.
- **Decision records** (Appendix A). Each gives the id, date, who decided, the decision, what it changed, the evidence in brief, whether it was made after a failure was seen, and where the full record is in the history. The records:
  - D1 (option a, 2026-10-09);
  - §7 test 8's surveillance check judged on the §7 set (made after the failure);
  - the four approved items of 2026-10-09: the default patient-zero region and the air routes by airport regions (items 1 and 2 are D1 and test 8);
  - the `REG_LOCK` 0.6 re-calibration;
  - the held-out rule (§11.2.1) and the exposure procedure, with the current list of logged files;
  - the instrument origin rule (§12.5.1);
  - the isolated instrument following the default region, flagged to the user;
  - second waves report-only (§11.12);
  - the holdout definition kept as pre-registered, with its day-730 sentinel;
  - amendment 16 declined (closures ground domestic flights);
  - the Web Worker declined;
  - futures 10 with regions and the 5 s / 3 s budget;
  - test 12's measurement (§12.18: best of three, run alone, CPU time rejected);
  - package 5: C's statistic (with its stated chance-failure rate), D's rule (with the `NEAR_EXEMPT` list as its own record), B's identity criterion and measurement protocol, and A itself.
- **Known limits and open choices** (Appendix B): §12.12 updated to current numbers, the README's "Choices still open", and the still-valid limits of §10.8.4, §11.3.9 and §11.5.10. The thin-margin bullets become a pointer to the near-limit list. The open choice of §13.7 C1 (how many runs would flip a median-of-runs row) is added.

#### 13.5.2 What stays, and what moves to `SPEC-HISTORY.md`

- **New file `SPEC-HISTORY.md`** at the repository root: a short header, then the pre-consolidation `SPEC.md` **whole and byte-identical**. That is the `SPEC.md` of the commit on which A starts: the plan commit, unless the plan is amended and committed again before step 2. Nothing is moved "in part", so nothing can be lost in the move, and every old number (`## 10. Realism package 2`, `#### 12.6.7 Result on the shipped data (built engine)`, this §13, …) resolves as "SPEC-HISTORY §x".
  - The header names that commit's hash (recorded by A with `git rev-parse`). It says the copy is never edited, that later packages append their own history after it, and that the copy prints held-out rows (for example §12.17), so reading it is an exposure to log (§7.5's procedure).
  - spec-check verifies the copy byte for byte against `git show <that commit>:SPEC.md` (§13.5.5 item 17).
- **What the new `SPEC.md` leaves to the history** (it is in the copy, and the current spec does not restate it):
  - per-package designs and the alternatives considered;
  - prototype evidence;
  - the judge's scores;
  - design reviews and amendment tables;
  - calibration sweeps, ladders and intermediate results;
  - old constant values, old demo seeds and old budgets;
  - before/after and "measured" tables;
  - final reviews and their issue tables;
  - past builder ownership, contracts and "after the package" checklists;
  - superseded rules (for example the 1% FALLEN line and the old futures budget);
  - the record of specific reads and exposures (the logs themselves stay in the reference files);
  - **held-out values**: the new `SPEC.md` gives held-out rules, ids and targets, but held-out results only by pointer (to `tools/realism-v7.json` and the history). So future builders who read the current spec are not exposed. spec-check item 15 checks this.
- **What stays, restated as current state:** every rule, formula, constant, parameter, hook, preset, schema, file, data source, licence and credit line; every API member, event type and text rule; every UI rule; every harness metric, row, target and status rule; the held-out rule, guard and exposure procedure; every test and smoke check with its criterion; every budget and how it is measured; every decision record; every known limit and open choice; and the current measured numbers a decision needs (for example D1's values and the tail distribution).
- **Restating is not re-deciding.** Where current text and code disagree (for example §3.1's `ZSim.VERSION = "3"`, while the engine says "4"), A reports the disagreement and states what the code does. A changes no behaviour.

#### 13.5.3 Old → new section map (binding at this level; A refines it to every `####` in Appendix C)

Every old section is also in `SPEC-HISTORY.md` under its own number (§13.5.2). The "History" column names what is history only, which the new `SPEC.md` does not restate.

| Old | New (current state) | History |
|---|---|---|
| §0 | 0.2, 0.3 | — |
| §1, "First 30 seconds" | 1.1, 1.2 | — |
| §2.1 | 2.1 | — |
| §2.2 | 2.2.1 | — |
| §2.3 | 2.3 | — |
| §2.4 | 2.4 | — |
| §2.5 | 2.5 | — |
| §2.6 | 2.6.1 | — |
| §2.7 | 2.7.1, 2.7.2 | — |
| §2.8 | 2.2.2 (network), 2.8.2 (air), 2.8.4 (land, links) | — |
| §2.9 | 2.9 | — |
| §2.10 | 2.10 | — |
| §2.11 | 2.11 | — |
| §2.12 | 2.12 | the prototype calibration record |
| §3.1–§3.6 | 3.1–3.6 | — |
| §4.1 | 4.1 | — |
| §4.2 | 4.2 | — |
| §5.1–§5.7 | 5.1–5.7 | — |
| §6 | 6 | — |
| §7 | 7.1 (tests 1–15, same numbers), 7.6 (build tests) | — |
| §8 | 8 | — |
| §9 (UI amendments, polish round) | 5.1–5.8 by topic | the review-round notes |
| §9 ("Realism package 1" block) | 2.2, 2.3, 2.8, 4.3, 4.4, 7.4 | the package-1 summary |
| §9 (package 2 and 3 blocks) | — | yes |
| §10 intro, 10.0, 10.11, 10.12, 10.13 | — | yes (current names are in §2–§7) |
| §10.1 | decisions in §2; evidence | yes |
| §10.2 (10.2.1 → 2.1; 10.2.2 → 2.3; 10.2.3–10.2.4 → 2.7.3; 10.2.5 → 2.10; 10.2.6, 10.2.8 → 3.3; 10.2.7 → 2.9) | 2.7.3 | — |
| §10.3 (10.3.1 → 2.1, 2.7.4; 10.3.2 → 2.3; 10.3.3 → 2.7.4; 10.3.4 → 2.7.1; 10.3.5 → 2.8.2, 2.8.4; 10.3.6 → 2.7.5; 10.3.7 → 2.7.6; 10.3.8 → 2.9; 10.3.9 → 3.3) | 2.7.4–2.7.6 | — |
| §10.4 (10.4.1 → 4.3; 10.4.2 → 4.4; 10.4.3 → 4.1; 10.4.4, 10.4.6 → 2.2.3; 10.4.5 → 2.8.4) | 2.2.3 | — |
| §10.5 | 2.5 | — |
| §10.6 | 3 | — |
| §10.7 | 7.4 | — |
| §10.8 (10.8.4 → App. B; 10.8.5 → 3.1) | 2.12 | 10.8.1–10.8.3, 10.8.5's old seeds |
| §10.9 | 5 | — |
| §10.10 | 7.1, 7.7 | the measurements |
| §11 intro, 11.0, 11.13, 11.14, 11.15 | — | yes |
| §11.1 | decisions in §2, §4, §7.5 | evidence |
| §11.2 (11.2.1 → 7.5, App. A; 11.2.2–11.2.3 → 4.3, 7.5; 11.2.4 → 7.5; 11.2.5 → 7.4; 11.2.6 → 4.3, 7.4) | 7.5 | 11.2.7 |
| §11.3 (11.3.1, 11.3.4 → 2.6.2, 2.8.3; 11.3.2 → 2.1; 11.3.3, 11.3.8 → 2.3; 11.3.5 → 2.6.3; 11.3.6 → 2.9; 11.3.7 → 3.3; 11.3.9 → App. B) | 2.6.2 | 11.3.9's prototype evidence |
| §11.4 (11.4.1 → 4.3; 11.4.2 → 2.2.4; 11.4.3, 11.4.4 → 2.8.5) | 2.2.4, 2.8.5 | 11.4.5 |
| §11.5 (11.5.1, 11.5.5 → 2.2.5; 11.5.2–11.5.4 → 4.3, 2.2.3; 11.5.6 → 4.4; 11.5.7 → 4.1; 11.5.8 → 2.10; 11.5.9 → 3.6) | 2.2.5 | 11.5.10 |
| §11.6 | 2.5 | — |
| §11.7 | 3 | — |
| §11.8 | 7.4 | — |
| §11.9 (11.9.3 → 2.12) | 2.12 | 11.9.1, 11.9.2, 11.9.4, 11.9.5 |
| §11.10 (11.10.1 → 5.4, 5.6; 11.10.2 → 5.8) | 5 | — |
| §11.11 | 7.1, 7.7 | the measurements |
| §11.12 | App. A | — |
| §12 intro, 12.0, 12.11, 12.13, 12.14, 12.15, 12.16 | — | yes |
| §12.1 | decisions in 2.2.6, 2.8 | evidence |
| §12.2 (12.2.1 → 2.2.6; 12.2.2–12.2.4 → 4.4, 4.3; 12.2.5 → 4.3; 12.2.6 → 4.4, 7.1) | 2.2.6, 4.3, 4.4 | — |
| §12.3 (12.3.1 → 2.1; 12.3.2, 12.3.14 → 2.3; 12.3.3, 12.3.9 → 2.2.6; 12.3.4 → 2.5; 12.3.5 → 2.7.1; 12.3.6 → 2.8.1; 12.3.7 → 2.8.2, also 2.8.4 and 2.8.5 for land and sea attachments; 12.3.8 → 2.8.6; 12.3.10 → 2.1, 3.3; 12.3.11 → 2.9; 12.3.12 → 3.3; 12.3.13 → 2.11) | §2 | — |
| §12.4 | 3 | — |
| §12.5 (12.5.1 → 7.5, App. A; 12.5.2, 12.5.5 → 7.4; 12.5.3 → App. A (D1); 12.5.4 → 7.4, App. A; 12.5.6 → 7.5) | 7.4 | — |
| §12.6 (12.6.2, 12.6.3 → 2.12; 12.6.5 → 7.5; 12.6.1's thin margins → App. B and the near-limit list) | 2.12 | 12.6.1, 12.6.4, 12.6.6, 12.6.7 (the decisions in it → App. A) |
| §12.7 | 5 | — |
| §12.8 | 3.6 | — |
| §12.9 | 7.7 | the measurements |
| §12.10 | 7.1, 7.6 | — |
| §12.12 | App. B | — |
| §12.17 | App. A (items 1–4, `REG_LOCK`) | the evidence tables, the issue tables |
| §12.18 | 7.2, App. A | — |
| §13 | App. A (package-5 decisions), 7.3, 7.4, 7.7 | the measurements, the profile, the review (§13.7) and the build-round ownership and steps |

#### 13.5.4 Updating citations

- **`tools/spec-cite.mjs`** (new, owner A) rewrites citations in **maintained files** from the map. Maintained files are `src/*.js`, `src/*.css`, `src/index.html`, `build.mjs`, `tools/*.mjs` (not the baselines), `tools/regions/*.mjs` and `*.py`, `tools/climate/*.mjs`, `test/*.mjs` and `README.md`.
- **Forms rewritten:** `SPEC §x`, `SPEC.md §x`, a bare `§x` (in these files § always means SPEC), lists (`§10.2.1, §10.3.1`), ranges (`§12.3.7–§12.3.8`) and suffixed forms (`§12.11 step 9`, `§12.6.1 thin margin 3`).
  - The longest old number that matches wins: `####`, then `###`, then `##`.
  - A citation into history becomes `SPEC-HISTORY §x` (same number).
  - **Every citation whose map target is not the same number is rewritten,** old §0–§8 ones included. They would still resolve after the restructure, but to different content. Today there are 22 old §2.x citations in maintained files: §2.8 × 13; §2.2, §2.6 and §2.7 × 2 each; §2.3, §2.11 and §2.12 × 1 each. For example, the air network moves from old §2.8 to 2.2.2, and old §2.2 becomes 2.2.1.
  - `§7 test N`, `§7 set` and `§3.1` map to themselves and stay as written.
- **Ambiguous citations,** where an old section splits across new ones (old §2.8 among them), are listed for manual choice. A makes that choice by reading the comment.
- **Output.** The tool prints a ledger (file, line, old → new) and counts per file, and saves it as `tools/spec-cite-ledger.json`, which spec-check item 8 reads. Today there are about 690 citations: `src/sim.js` 205, `tools/realism.mjs` 101, `README.md` 72, `src/app.js` 46, then the tests and tools.
- **Strings a user or the harness shows.** Citations inside them change only where the target differs, for example `build.mjs`'s "see SPEC §12.6" and the harness line "(SPEC §11.2.1)". A updates any test that matches a string A rewrites, in step 3a, while its owner is idle.
- **Never edited:**
  - files frozen or measured before package 5: `tools/baseline-v2…v6/`, `data/**`, `tools/regions/curation.json`, `tools/realism-v*.json` up to v6, `tools/regions-v5.json`, `tools/heldout-ladder.json`;
  - the held-out references, which A never opens.

  Their old numbers resolve through Appendix C, which is permanent.
- **Timing.** The rewrite runs once, in step 3a of §13.6.2, while no other builder is editing. That is before the final freeze, because comment changes alter `src/sim.js`'s bytes and therefore the freshness of the scores.

#### 13.5.5 The completeness check (`tools/spec-check.mjs` and test S-1 in `test/spec.test.mjs`, owner A)

Each item fails with a list of what is missing:
1. Every key of `ZSim.CONSTANTS` (90 today) appears in §2.3's constants table with its exact current value.
2. Every `PARAM_META` key (14), every `DEFAULT_PARAMS` key (24, hidden hooks included) and every `PRESETS` id with each of its parameter values appear.
3. Every non-hidden row id of `REALISM_FILE` (rows with a target, report rows and the six `heldout.*` ids; ids only, as `build.test.mjs` already reads that file) appears in §7.4 or §7.5, and every target string appears in §7.4.
4. Every file in `data/` and `data/reference/`, every `tools/*.mjs`, `tools/regions/*`, `tools/climate/*`, `test/*.mjs`, `src/*` and `build.mjs` appears in §0.2's file table.
5. Every source and licence appears in §4.3. That covers README's "Data sources and licences" table, and the `source`, `sources`, `licence` and `about` fields of the non-held-out data files. The two held-out references are checked through README's table only; their files are not opened.
6. Every decision record of §13.5.1 has a heading in Appendix A.
7. Every heading of the pre-consolidation `SPEC.md` (taken from `git show <that commit>:SPEC.md`, §13.5.2) has a row in Appendix C. Every target in Appendix C exists as a heading in `SPEC.md` or `SPEC-HISTORY.md`.
8. Every SPEC citation in a maintained file resolves to a heading of the new `SPEC.md`, or of `SPEC-HISTORY.md` when it is prefixed so. Every entry of `tools/spec-cite-ledger.json` points to a mapped target: its new number is one of Appendix C's targets for its old number (or the same number, prefixed `SPEC-HISTORY`), and the file still carries that citation at that place. Resolving to some heading is not enough.
9. Every event type that `src/sim.js` emits appears in §2.9.
10. Every `ZSim` member and every public `Sim.prototype` method appears in §3.
11. Every test id (the leading token of each test title: `P4-0`, `R1`, `ENG-3/4`, `D-6c`, `H-5`, `P5-1`, …) and every smoke check id (`U-5`, `U4-8`, `U5-1`, …) appears in §7.
12. Every item of the old §12.12 and of README's "Choices still open" appears in Appendix B, from a fixed keyword list kept in the tool.
13. `SPEC.md` is under the 400 KB ceiling (the 335 KB target is reported).
14. **Every normative sentence of the pre-consolidation spec has a disposition** in `tools/spec-ledger.json` (§13.5.6). Every `current` and `superseded` target exists as a heading of the new `SPEC.md` or as a decision record of Appendix A, and the ledger carries the reviewer's sign-off.
15. **`SPEC.md` holds no held-out value:** no `display` string of a held-out row of `REALISM_FILE` or of `tools/realism-v6.json` appears in it. On a failure the check prints only the row id, never the value.
16. Every `package.json` script, and every command-line flag of `build.mjs` and of each `tools/*.mjs` (each `--flag` string literal in its argument parser), appears in the spec.
17. `SPEC-HISTORY.md`, after its header, is byte-identical to `git show <that commit>:SPEC.md` (§13.5.2).

#### 13.5.6 The rule ledger (`tools/spec-ledger.json`, owner A)

Items 1–13 check names, values, rows, files and ids. A rule written only in prose could still vanish while they all pass: a UI rule from §9, an event-text rule, a harness status rule, a number outside `CONSTANTS`. The ledger closes that gap.
- **Extraction (mechanical).** `node tools/spec-check.mjs --extract <commit>` reads `git show <commit>:SPEC.md`, the pre-consolidation spec, all of §0–§13. It cuts the text into units: each table row (not header or separator rows), each list item, and each prose sentence (split after `.`, `!` or `?` followed by a space and a capital letter, a backtick, `(`, `*` or `"`). Fenced code is skipped. A unit is **normative** when it matches, case-insensitively, `must`, `never`, `only`, `exactly`, `always`, `at least`, `at most`, `no more than`, `no fewer than`, `required`, `may not` or `cannot`; or contains `≤`, `≥`, `<` or `>`; or a number followed by a unit (`%`, `ms`, `s`, `KB`, `MB`, `byte(s)`, `day(s)`, `seed(s)`, `run(s)`, `px`, `km`, `×`). On this text, the plan included, a trial of the rule finds about 1,600 units, about 1,300 of them in §9–§13. Each unit gets an id: its old section number and a sha256 prefix of its text with whitespace collapsed.
- **Dispositions.** A gives every unit exactly one:
  - `current <new §>`: the rule is stated in that section of the new `SPEC.md`;
  - `superseded <new § or decision id>`: a later rule replaced it, and the target states the rule that holds now;
  - `history <reason>`: it is a record, not a rule (a measurement, a design alternative, a review note).

  A `history` disposition may be given to a whole old section by its heading. It then covers each unit in that section, and the reviewer reads each one.
- **Review.** A reviewer other than A (appointed by the orchestrator; R in §13.6.1) reads every `superseded` and `history` unit, and a seeded random sample of 100 `current` units checked against their targets. A fixes what R finds before step 4. R then records the sign-off in the ledger: reviewer, date, the counts read, and the findings fixed.

### 13.6 Ownership, order and acceptance

#### 13.6.1 Ownership in the build round (exclusive write; everyone may read everything)

| Builder | Owns | Part |
|---|---|---|
| **S** (speed) | `src/sim.js`; new `tools/bench.mjs`, `tools/identity.mjs`, `test/identity.test.mjs` | B |
| **H** (harness) | `tools/realism.mjs`, `tools/calibrate.mjs`, `test/realism.test.mjs`, new `test/tail.test.mjs`, `test/sim.test.mjs` (only P2-2's tail removal); the `exposures` arrays of `data/reference/sars-2003-first-onset.json` and `mpox-2022-first-cases.json`, written by a script that prints nothing else | C, D (rule), exposure log |
| **U** (page) | `src/app.js`, `src/styles.css`, `src/index.html`, `build.mjs`, `test/build.test.mjs`, `tools/smoke.mjs`, except what I changes in step 4.4 | D (display), B (page measurement) |
| **A** (spec) | `SPEC.md`, new `SPEC-HISTORY.md`, new `tools/spec-check.mjs`, `tools/spec-cite.mjs`, `tools/spec-ledger.json`, `tools/spec-cite-ledger.json`, `test/spec.test.mjs`; in step 3 only, citation text in every maintained file, and any test that matches a string A rewrites | A |
| **R** (reviewer; appointed by the orchestrator; neither A nor S) | no files, except the sign-off block of `tools/spec-ledger.json` | review of A's ledger (§13.5.6) and of S's diff (§13.4.3) |
| **I** (integrator) | `README.md`; new `tools/realism-p5-before.json`, `tools/realism-p5-after.json`, `tools/realism-p5-plan.json`, `tools/realism-v7.json`, `tools/baseline-v7/`; `dist/`; in step 4.4 only, `REALISM_FILE` in `build.mjs` and the assertions of `test/build.test.mjs` that name the scores file; after A finishes, the results paragraph of Appendix A's package-5 record | integration |

**Contracts:**
- **S → everyone.** No change to the public API, to the private members listed in §13.4.3, to `_internal`, or to P3-1's six strings. Results identical (§13.4.1).
- **H → U.** Row JSON `checks` and `near` as in §13.3.3. `tail.brazil` gets `n`, `perSeed`, `perSeedMode`, `modes`, `above5`, `min` and `maxFallen` (§13.2.2).
- **H also adds:**
  - `BASELINE_V7` and `--baseline-v7` to the harness;
  - test **H-10**: `tools/baseline-v7/` is the engine and ZDATA that `tools/realism-v7.json` measured. It skips while the files are missing, as D-6d does;
  - `tail.brazil`'s 72-seed shape, checked inside H-9 or H-10.
- **U does not change `REALISM_FILE`.** It stays `tools/realism-v6.json` until I changes it to `tools/realism-v7.json` in step 4.4, after that file exists. Switching earlier would make `window.ZREALISM` null. U tests the near display against the fixture writer of `test/build.test.mjs` (`realismRoot`, with rows that carry `checks` and `near`), or against a scratch JSON from H written outside the repo.
- **U also adds** test **P5-3** (§13.3.3) and two smoke checks:
  - **U5-1:** a "Near limit" pill shows exactly on the bundled rows with `near.warn`, never on a failing row;
  - **U5-2:** the guide's tail row says 72 seeds.

  Both smoke checks can pass only on a build from `tools/realism-v7.json` (step 4.5).
- **A → all.** The spec describes package 5 as this section decides. A builder who needs to deviate asks the orchestrator first, and A is told.

#### 13.6.2 Order of steps

0. **Orchestrator:** commit this plan on `package-5` (the pre-registration) and record the commit hash.
1. **H:** append the exposure entry "package-5 plan: reads" (§13.1) to both held-out references. It names the planner's reads (SPEC §12.17, the README's package-4 results, and `tools/realism-v6.json` parsed in memory) and the critic's (`tools/realism-v6.json` parsed in memory, and `dist/index.html` for byte counts). Run D-6c and D-6d.
2. **In parallel, each builder on its own files** (every harness run on the default list, under the guard):
   - S: the identity tooling first, run with B = A, and P5-1's time alone measured then. Next the bench, checked with `--self`. Then the speed work, with P5-1 after every change.
   - H: C, D and their tests. P5-2's time alone measured on the v6 engine.
   - U: the guide's near display, `build.mjs`'s `near` copy, the smoke modes and checks, and P5-3.
   - A: the consolidation, `SPEC-HISTORY.md`, the ledger's extraction and dispositions, the two tools and S-1.

   **Hand-off rule.** A builder hands off only when `npm test` passes, apart from exactly these expected failures:
   - U4-1's two freshness assertions (`Z.stale === false` and `res.realism.stale === false` in `test/build.test.mjs`). They fail from the first change to `src/sim.js`'s bytes (S's first edit, or A's citation rewrite) until step 4.4.
   - S-1, on items 8 and 14 only, until steps 3 and 3b.

   Any other failure blocks the hand-off. P5-3 and H-10 skip until step 4. A adds `test/spec.test.mjs` only at its own hand-off, so the other builders see S-1 only once it fails on nothing but items 8 and 14. A failure in a file that another builder owns and is still editing is reported to that builder, not fixed.
3. **Rewrite and review, while the other builders are idle:**
   - **3a. A:** the citation rewrite over the maintained files, the ambiguous ones resolved, and the tests that match rewritten strings updated. Then spec-check (all items but 14's sign-off) and `npm test` (with the expected failures above).
   - **3b. R, while S and A stand by:**
     - R reads S's whole diff of `src/sim.js` against §13.4.3's out-of-bounds list, and S's list of restructured fields (§13.4.1 observable 7). A change S cannot argue exact is reverted. S re-runs P5-1 after any fix.
     - R reviews A's ledger (§13.5.6). A fixes the findings, and R signs the ledger.

   After 3b, spec-check passes all 17 items.
4. **I, integration and freeze:**
   1. List the sha256 of every frozen file (§13.6.4 item 7). On a quiet machine (§13.4.6): the identity acceptance (600 × meta-seeds 1 and 2), and the bench in two counting sessions (`--self` gate, warm and `--cold 10`).
   2. Under the guard, on the default list with `--seeds 40`:
      - the new harness with `--baseline-v6` writes `tools/realism-p5-before.json`;
      - the new harness on the current engine writes `tools/realism-p5-after.json`;
      - **the plan-commit harness on v6** writes `tools/realism-p5-plan.json`. It runs from a read-only export of the plan commit, outside the repo: `git archive <plan commit> | tar -x -C <scratch dir>` (no worktree, which would write to `.git`). There it runs `node --import ./tools/heldout-guard.mjs tools/realism.mjs --baseline-v6 --seeds 40 --json <repo>/tools/realism-p5-plan.json`. This catches a change that H's refactor (the per-seed cache, the near pass) made by mistake, which the two new-harness files could not show. `tools/realism-v6.json` is not used for this: the guard blocks it, and it holds held-out rows;
      - compare, by script: (a) `p5-before` and `p5-after` are identical in every row other than `perf.*` (`value`, `display`, `status`, `checks`, `near`); (b) `p5-plan` and `p5-after` are identical in `value`, `display` and `status` in every row other than `tail.brazil` and `perf.*`, and `p5-plan`'s `tail.brazil` is the old 6-seed row, 3.24%, PASS;
      - `tail.brazil`'s 72 per-seed values and its modes must equal §13.2.4's, and the near-limit list must equal §13.3.5's apart from the perf rows.
   3. Once, logged: `--heldout --seeds 40 --json tools/realism-v7.json`, then the exposure entry "package-5: tools/realism-v7.json" in both references. A script compares the held-out rows with `tools/realism-v6.json`'s and prints only "identical" or "different" per row id; this is part of the same logged exposure. Any difference is an identity bug. The ladder (`tools/heldout-ladder.json`) is not re-measured, which saves an exposure that P5-1 makes redundant. Appendix A says it was measured on v6, which the identity tests prove result-identical.
   4. Freeze `tools/baseline-v7/`: `sim.js` = the final `src/sim.js`, and `zdata.json` with hash `e125cde4…`. Set `REALISM_FILE = 'tools/realism-v7.json'` in `build.mjs`, and update the assertions and titles of `test/build.test.mjs` that name the scores file (U-1's `REALISM_FILE` assertion; U4-1's message and title).
   5. Update the README: speed, tail, the near-limit line in its fixed form, file layout, citations. `npm run build` (fresh). `node tools/smoke.mjs` twice. `smoke --futures 10 --compare` in two counting sessions. Then, on a quiet machine, `npm test` three times. In the same session, also run `npm test` once in the plan-commit export of step 4.2, with its `node_modules` a symbolic link to the repo's, for the wall-time baseline of §13.6.4 item 1.
   6. Write the package-5 results into Appendix A. Run spec-check again. List the frozen files' sha256 again. Delete the plan-commit export. Report.

#### 13.6.3 Held-out integrity in package 5

- Every tuning or measuring run uses the default metric list under `tools/heldout-guard.mjs`. The held-out rows are computed exactly once (step 4.3) and logged.
- The reads that this plan instructs or made (SPEC and README print the package-4 held-out rows; the critic parsed `tools/realism-v6.json`) are logged in step 1, for the planner, the critic and every builder.
- Because B may not change results, no held-out row can move. A changed held-out row is a bug, never information.
- The new `SPEC.md` holds no held-out value (§13.5.2, spec-check item 15), so reading the current spec is not an exposure. `SPEC-HISTORY.md` is, and says so.

#### 13.6.4 Final acceptance list

1. **Tests.**
   - `npm test` passes, three consecutive runs on a quiet machine: 192 + the new tests (P5-1, P5-2, P5-3, H-9, H-10, S-1; the count stated), then test 12.
   - Its wall time is at most the plan-commit export's `npm test` wall time in the same session + 5 s (step 4.5).
   - P5-1 alone ≤ 30 s and P5-2 alone ≤ 40 s, in the session of step 4.5.
2. **Identity.**
   - P5-1 passes.
   - `tools/identity.mjs` passes 600 scenarios with meta-seed 1 and 600 with meta-seed 2, with every emitted event type seen. Coverage counts are reported.
   - P4-0 passes.
   - R's review of S's diff and of S's restructured-field list is done, with every finding fixed or the change reverted.
3. **Harness.**
   - 34 of 34 rows with a target PASS.
   - `p5-before` and `p5-after` are identical in every row other than `perf.*`.
   - `p5-plan` (the plan-commit harness on v6) equals `p5-after` in value, display and status in every row other than `tail.brazil` and `perf.*`.
   - Every non-held-out row of `tools/realism-v7.json` other than the perf rows equals `realism-p5-after.json`'s.
   - `tail.brazil` = 2.97% with the 72 values of §13.2.4, modes low 50, middle 5, high 17, never fell 0, and maximum where Brazil fell 5.69%.
   - The near-limit list is §13.3.5's (expected 7 rows if the perf rows recover).
   - The held-out rows are identical to v6's, logged once.
4. **Speed.**
   - The bench, in two counting sessions (each with its A-against-A gate passed), meets the hard floor of §13.4.5. Goals met or not, the numbers are stated. If the fallback of §13.4.6 was used, the load figures are stated.
   - The page: the paired ratios ≤ 0.85 for both batches, the absolute floors (they decide only in a quiet session), and each future's result identical between the two pages of each pair, in each session.
   - `createWorld`: paired ratio ≤ 1.05, and < 40 ms cold.
   - Test 12 and the harness perf rows are recorded.
5. **Page.**
   - `npm run build` prints "fresh" for `tools/realism-v7.json`.
   - The page is < 2 MB and ≤ 1,100,000 bytes (today 1,075,837).
   - `window.ZREALISM` < 16 KB.
   - `node tools/smoke.mjs` passes every check (195 + U5-1, U5-2; the count stated), twice.
6. **Spec.**
   - spec-check passes all 17 items, including the rule ledger with R's sign-off (item 14), no held-out value in `SPEC.md` (item 15), and the byte-identical history copy (item 17).
   - `SPEC.md` ≤ 400 KB (target 335 KB).
   - `SPEC-HISTORY.md` names the commit it copies.
   - Appendix C is complete.
   - Every maintained citation resolves to its mapped target (item 8).
7. **Data and frozen files.**
   - No data file changes except the `exposures` arrays of the two held-out references. D-6d passes; `dataHashes()` excludes `exposures`.
   - The ZDATA hash is `e125cde4…`.
   - Every file under `tools/baseline-v2…v6/`, and every existing results file (`tools/realism-*.json`, `tools/regions-v5.json`, `tools/heldout-ladder.json`), has the same sha256 as before. I lists them at step 4.1 and at the end.
8. **README** states the speed results, the tail re-base with its context paragraph (including the stated chance-failure rate), and the near-limit rule with its list in the fixed form (P5-3 passes). Its file layout lists the new tools, tests and frozen files.
9. **Process hygiene.** No background process is left. Check with `ps -A -o pid,command`, and kill by PID any process a builder started.

#### 13.6.5 Stop-and-report rules

- **An identity difference** that S cannot remove, or a change R finds that S cannot argue exact: revert that change. A results change is never accepted in package 5.
- **The speed hard floor not met** after the identity-safe changes: stop and report the bench numbers and a fresh profile. The user decides. No results-changing shortcut is offered as part of package 5.
- **The tail values, the near-limit list (apart from the perf rows), or a held-out row differ from this plan** on the final engine: it is a bug. Find it; do not re-define.
- **`p5-plan` differs from `p5-after`** in a row other than `tail.brazil` and `perf.*`: it is a bug in the new harness. Find it.
- **A failing test at a hand-off** that is not on the expected list of step 2: that hand-off stops until it is fixed.
- **The consolidation cannot meet the 400 KB ceiling** without dropping a current rule: keep the rule and report the size.
- **Any change to data** other than the exposure logs, or to a frozen file: stop.

### 13.7 Review: the critic's amendments

The critic checked the plan before the commit. It confirmed §13.3.5's nine rows by hand from `tools/realism-v6.json`, and that seeds 1–36 of the tail reproduce exactly on `tools/baseline-v6/`. Every "must" (M) is applied. Each "should" (S) and "could" (C) was decided by the finaliser as below.

| # | Amendment | Decision | Where, and why |
|---|---|---|---|
| M1 | C's chance of a chance failure rested on the low draw of seeds 1–36; re-decide against a stated target | **Applied** | §13.2.1, §13.2.4. The 360-seed figures and the four mode counts were re-measured and are stated. The target is ≤ 2.5% at the measured share, and the rule fails about 2% of the time (9.6% at the top of p's interval), stated openly. **36 seeds are kept**, because the approved package names 36 seeds. 72 seeds (0.14–0.18%) cost about twice as much: P5-2 about 25 s alone on v6, and the harness about 21 s more. The user can choose 72 by amending this section before step 2, when no engine change has happened yet | (Superseded by amendment U1: the user chose 72 seeds.)
| M2 | The runtime figure was wrong (about 0.32 s per run, not 0.165 s) | **Applied** | §13.1, §13.2.2, §13.2.3. P5-2's limit is ≤ 20 s alone, which holds on v6, so C no longer depends on B. The harness grows by about 10 s | (Superseded by amendment U1: 72 seeds, ≤ 40 s alone.)
| M3 | `npm test` could not pass during steps 2–3 (U4-1's freshness check; `REALISM_FILE` switched too early) | **Applied** | §13.6.1, §13.6.2. I switches `REALISM_FILE` in step 4.4. U tests against the fixture writer. The expected failures are listed exactly |
| M4 | The acceptance could not catch a change to the harness | **Applied** | §13.6.2 step 4.2, §13.6.4 item 3, §13.6.5. The plan-commit harness on v6 runs from a `git archive` export, not a worktree, so no git write is needed |
| M5 | The completeness check covered names, not rules | **Applied** | §13.5.5 item 14, §13.5.6. The extraction covers all of old §0–§13, not only §9–§13, because §0–§8 are restated too |
| S1 | Guard the upper extreme; decide how never-fell runs are shown | Applied | §13.2.1 part 3 and §13.2.2: ≤ 10% for every seed where Brazil fell; the range covers only those seeds; the never-fell count is always shown |
| S2 | Fix the cap figure | Applied | §13.2.1: about 40% at the measured p, 1.5% at p = 7/36 |
| S3 | Make D's rule impossible to tune later | Applied | §13.3.1 (kind fixed by quantity type; `NEAR_EXEMPT` needs a decision record), §13.3.4 H-9 item 4, §13.3.5 (`demo.end`'s tie disclosed) |
| S4 | Test the README's near-limit list | Applied | §13.3.3: the list has a fixed form, and P5-3 checks it |
| S5 | Compare more state | Applied | §13.4.1 observables 2 and 7 |
| S6 | Add the page's futures path, `flightsSince(k)` and error messages to F | Applied | §13.4.1 observables 4 and 8, §13.4.2 F |
| S7 | An independent review of S's diff | Applied | §13.4.3, §13.6.2 step 3b (R) |
| S8 | The quiet-machine rule may never be met | Applied | §13.4.6: `top -l 2`, the measuring tree excluded, the A-against-A gate (0.97–1.03), and the fallback after 3 attempts |
| S9 | Pair the page floors | Applied | §13.4.5: median paired ratio ≤ 0.85 for each batch, besides the absolute floors |
| S10 | Keep `createWorld` light | Applied | §13.4.3 (lazy, in `createSim`), §13.4.5 (paired ratio ≤ 1.05) |
| S11 | Rewrite old §2.x citations too, and check mapped targets | Applied | §13.5.4, §13.5.5 item 8 |
| S12 | Move old sections to `SPEC-HISTORY.md` whole | Applied, extended | §13.5.2: the whole pre-consolidation `SPEC.md` (§0–§13) is copied byte for byte, not only §9–§13. Superseded §0–§8 text then needs no "(part)" moves either. Checked by item 17 |
| S13 | No held-out values in the new `SPEC.md` | Applied | §13.5.1 (§0.1), §13.5.2, §13.5.5 item 15, §13.6.3 |
| S14 | A owns edits to tests that match strings it rewrites | Applied | §13.5.4, §13.6.1 |
| S15 | The exposure log names the critic's reads | Applied | §13.1, §13.6.2 step 1, §13.6.3 |
| C1 | For medians of runs, print how many runs would flip the status | **Declined** | It would need the per-run values behind every check, and a second measure beside the pre-registered margin. Recorded for Appendix B as an open choice, with the critic's observation: `regions.holdout` is 3 runs from flipping and `regions.timingStepOff` 8, the reverse of the 10% rule's ranking |
| C2 | Compare at call boundaries for `step(k)`; measure P5-1 and `npm test` early | Applied | §13.4.1 observable 3; §13.4.2 (P5-1 alone with B = A); §13.6.2 steps 2 and 4.5; §13.6.4 item 1 |
| C3 | Compare the futures' results between the paired pages | Applied | §13.4.6: identity in Chrome, by each future's outcome and `humansLeftFrac` |
| C4 | Every `package.json` script and tool flag appears in the spec | Applied | §13.5.5 item 16 |
| C5 | Define a non-finite check value | Applied | §13.3.1, §13.3.4 H-9 item 1 |

#### Amendment U1 (the user's decision, 2026-10-10, before any engine change)

- **Decision.** The survivor check (C) uses **seeds 1–72**, not 36. The rule itself is unchanged: the median of the 72 values in [1%, 5%], every seed ≥ 1%, every seed where Brazil fell ≤ 10%.
- **Why.** The critic's 360-seed run showed that seeds 1–36 were a low draw. At the measured share of seeds above 5% (p = 0.328) the 36-seed median would fail by chance about 1.8% of the time, and 4.8–9.6% at the upper end of p's 95% interval: the same kind of chance failure that §7 test 12 had just been fixed for (§12.18). With 72 seeds the rate is about 0.15% (1.3–2.5% at the upper end). The finaliser had kept 36 only because the approved package named 36.
- **When.** After the plan was finalised and before it was committed, with every old and new check passing on the v6 engine. No engine change had been made.
- **What it costs.** P5-2 takes about 23–26 s alone (limit ≤ 40 s), in `npm test`'s parallel phase; the harness grows by about 21–24 s per run.
- **Values.** Seeds 37–72 were re-measured on `tools/baseline-v6/` on 2026-10-10 and match the critic's 360-seed run exactly (§13.2.4).

<!-- SPEC-HISTORY: copy of SPEC.md at commit 0682db2617e31892eb2196211d883229df745ee4 ends on the previous line -->
