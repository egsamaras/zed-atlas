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

The constants and presets were set on a calibration prototype of this model (real data, seeds 1–4, ten patient zeros). The table below is the engine on the §7 test set (seeds 1–6 × patient zeros Brazil, India, Nigeria, Germany and Japan; `node tools/calibrate.mjs`) after realism package 2, with the engine after package 1 (`tools/baseline-v3/`) in brackets. No constant or preset value was changed in the calibration pass after package 2: every band of §7, every package-1 realism target and every package-2 target with a threshold holds with the design values of §10.12 (the F5 settings of §10.8), so the smallest change was none. The final review re-classed six land borders (§10.4.2) and re-measured everything below on that data.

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
- **Not reached: second waves in play** (§10.8.4). As played there are 0 waves in 7,628 country-epidemics (1 in 7,399 on v3). The knobs that could make troughs, re-checked on the final engine and data: `FEAR_OVERLAP` 0.3 gives 5 in 7,506 but the world keeps 35.6% at day 730 (target ≤ 35%) and Sprinter falls on day 132; `FEAR_OVERLAP` 0.5 gives 23 in 7,465 but Sprinter's world never falls (band ≥ 60%), Revenant falls in 37% of runs (band ≥ 40%) and the world keeps 41.7%; `FEAR_MAX` 0.4 gives 1 in 7,636. Whether to accept the waves row as report-only is the user's decision (§10.8.4 lists the options).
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
ZSim.VERSION = "2"                        // "1" before realism package 2
ZSim.STATUS = {CLEAN:0,HIDDEN:1,DETECTED:2,LOCKDOWN:3,COLLAPSED:4,FALLEN:5,CLEARED:6,UNINHABITED:7}
ZSim.STATUS_LABEL = ["Untouched","Undetected","Outbreak","Martial law","Collapsed","Fallen","Cleared","Uninhabited"]
ZSim.FLAG = {AIR_CLOSED:1,BORDER_CLOSED:2,AIR_FORCED:4,BORDER_FORCED:8}
ZSim.VIA = ["none","origin","air","land","link"]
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
- At `startDay`: 8–16 countries reached, in ≥ 2 regions, ≥ 1 detected, and ≥ 1 air arrival within the last 3 days.
- By day 120: ≥ 6 `fallen` events.
- The run ends `fell`.

Among those, prefer a seed whose first frame (startDay about 20) shows air arrivals on ≥ 2 continents outside South America (continent = UN region, with the Americas split at South America), and whose run ends `fell` between days 100 and 130 (100–160 before realism package 1). `tools/pick-demo.mjs` ranks the candidates (startDay near 20, more continents and arcs, about 12 countries tinted, fall day near 115). The current choice (re-picked after realism package 2, top-ranked) is seed 441, startDay 20: 16 countries reached in 4 regions, 13 detected; zombie flights into Thailand (day 17), the United Kingdom, Nigeria, Mexico and Italy (Asia, Europe, Africa and North America), 4 air arrivals within the last 3 days and 5 arcs to draw; every one of them a flight with zombies aboard (airport crews hold the zombies on two more, into Colombia and Japan); 88 `fallen` events by day 120 (a fall at FALLEN's package-2 line, fewer than 10% left in the open; at package 1's 1% line this run would not fall by day 730); the world falls on day 106. 412 of seeds 1–500 meet the criteria and 319 the preferences (re-checked on the final border data). (Seed 401 was the demo after realism package 1, falling on day 114; on the package-2 engine it still meets the criteria, with 12 countries in 2 regions and a fall on day 114, but ranks lower. Seed 483 was the demo until realism package 1; on the new engine it reaches only South America by day 20. Before it, seed 218 was the demo until the overseas-border cut of §4.1; its only case outside the Americas on the first frame came "across the Brazil border" into France.)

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
8. **Levers matter.** Shambler from `076`, seeds 1–6:
   - Mean humans left with `military: 2` exceeds `military: 0.5` by ≥ 0.15.
   - Contained count with `surveillance: 4` is ≥ the count with `surveillance: 0.25`.
   - Mean humans left with `travelPolicy: 3` is ≥ `travelPolicy: 0`.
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
- *Calibration (§2.12):* every §7 band, every package-1 target and the package-2 targets with a threshold hold at the design values. DEMO was re-picked: seed 441 (§3.1, §7 test 13). FALLEN changed meaning (fewer than 10% left in the open; package 1 used 1%), so the rows marked † below are not comparable across the columns: at package 1's line the new dynamics collapse more slowly (Sprinter's world never falls, the demo survives). One approved target is not met: second waves in play (§10.8.4; the user decides whether the row becomes report-only).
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
  | Second waves as played (4 strains × 5 patient zeros × 3 seeds) | 1 in 7,399 | 0 in 7,628 | the approved target is not met; report-only is proposed, pending the user's decision (§10.8.4) |
  | Epidemic width as played (days at or above half the peak; v3 had it too): Shambler · Sprinter · Lurker · Revenant | 79 · 18 · 86 · 92 | 80 · 17 · 95 · 74 | — |
  | Demo † | seed 401, falls day 114 | seed 441, falls day 106 | days 100–130 |
  | Run with full history: Shambler, Sprinter, Lurker, Revenant | 79, 26, 106, 70 ms | 87, 25, 112, 68 ms | < 250 ms |
  | ZDATA / page size | 271 / 634 KB | 283 / 684 KB | page < 2 MB |

- *Engine facts the UI uses:* §10.6 (API list), §10.9 (UI hooks) and §10.12 (the engine contract).
- *Data and licences:* U.S. Bureau of Transportation Statistics Border Crossing/Entry Data 2024 (public domain; `data/reference/bts-border-crossings.json`, raw responses in `data/raw/`), border lengths from Natural Earth (public domain), border elevation from NOAA ETOPO1 (public domain), border populations from GeoNames (CC BY 4.0); the openness classes are curated in `tools/borders.mjs`, each with its reason. Eurostat is not used (it has no pair-level counts inside Schengen). Nothing derived from OpenStreetMap or OpenFlights (ODbL) is shipped.

---

## 10. Realism package 2

Status: built and calibrated (October 2026). The engine, border data and harness implement this section; the calibration pass (§10.8) changed no constant, and its results are in §2.12, §9 ("Realism package 2") and the README. The final review then re-classed six land borders (Cambodia–Thailand to closed; Azerbaijan–Georgia, Azerbaijan–Iran, Azerbaijan–Russia, Norway–Russia and Djibouti–Eritrea to restricted; §10.4.2) and every built-engine number in this section was re-measured on that data; numbers labelled F5 or F4 are the designer's prototype. One approved target is not met, second waves in play; making its row report-only awaits the user's decision (§10.8.4). Final design, approved scope (the roadmap's three core upgrades), with the design review applied (§10.13). This section is the contract for the package. Where it conflicts with §2–§9, this section wins; the builders fold it into §2–§7 when the package lands, as package 1 did. The "before" of every comparison is the engine as published after package 1, frozen in `tools/baseline-v3/` (`sim.js`, `zdata.json`; never edited) with its harness numbers in `tools/realism-v3.json` (never edited).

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
| Waves | Measured as played (up to the outcome) and reported. Second waves do not appear in play, so the approved target is not met; report-only is proposed and awaits the user's decision (§10.8.4). | As played: 0 waves in 5,035 country-epidemics (v3: 1 in 5,030); built engine, 3 seeds: 0 in 7,628 (v3: 1 in 7,399). Epidemic widths as played (days at or above half the peak, which v3 also had, so they do not show plateaus appearing): Lurker 87 → 95 days, Revenant 92 → 73 (narrower, because the world falls earlier at the new FALLEN line). The approved target "plateaus and second waves appear in some countries" is not met; §10.8.4 says why, what would change it, and the decision it needs. |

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

#### 10.8.4 Known limits: no second waves in play (decision needed), a Revenant tail, and a status-switch artefact

**Second waves: the approved target is not met, and the user must decide what replaces it.** The approved target was "plateaus and second waves appear in some countries while strain personalities keep their character". The package keeps the personalities; second waves do not appear in play. This section proposes making the waves row report-only, but that changes an approved target, so it stands as a proposal until the user decides. The options:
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
