# Package 11: pathogen mode. The plan

Status: **final draft of 2026-10-15, the pre-registration: the planner's proposal with two critics' amendments applied
by the finaliser (§14). §0 is answered by Claude under the user's delegation and the answers are added as §0.1 by the
orchestrator; then the plan is committed on branch `package-11` (off package 10's accepted head) before any code.** It
was written in the session scratchpad while package 10
(exercise mode) is built on branch `package-10` in the same working tree (`main` = tag v11 + A33 at `1a31243`; package
10's plan commit `97033d5`). It builds on three mappers (engine; observer and UI; validation), three competing designs
(**reuse**, **epi-faithful**, **validation-first**) and a judge. The judge's verdict, followed here: the engine base is
reuse's, the validation spine is validation-first's, and five mechanisms are grafted from epi-faithful (the hospital
stage H, delay-based isolation, the lifting rule, EF-18 and the natural-history and mechanism checks). Every claim about
`src/sim.js` and `src/official.js` was re-checked at the cited line on `97033d5`, where `src/sim.js` equals
`tools/baseline-v8/sim.js` byte for byte (sha256 `8e56f9cd1f5758d4…`, `src/official.js` `20917397185cb972…`, both
re-computed by the planner on 2026-10-15). Citations into `src/app.js`, `src/index.html` and `tools/smoke.mjs` are to
`main` (`1a31243`), as the UI mapper checked them; package 10 is changing those files now, so builders re-locate them by
their text. Citations into `docs/package-10-plan.md` are to its plan commit. **Nothing in the repository was changed.**

Under the delegation the orchestrator answers §0, records the answers in §0.1, and commits this plan as
`docs/package-11-plan.md` with the planning exposure entry (§13.2–§13.4) on a branch `package-11` created from package 10's
accepted head (J31). Only then may any code change. Step 1 (§10), the literature table commit, comes before any engine
code.

**The request (the user's programme).** Zed Atlas becomes a **training and tabletop-exercise tool** that governments and
WHO can use, **not a forecasting tool** (package 10's intended-use statement, `docs/package-10-plan.md:14-36`). Package
11 is **pathogen mode**: a realistic infectious-disease model beside the zombie model, on the **same world** (202
inhabited countries, 273 regions, air, land, sea and climate data), with the **same government behaviour** (detection,
denial, announcement, closures, curfews, cordons, and since v11 the stay-at-home or martial-law order on each
government's own count) and the **same fog-of-war reporting model**, so that exercise mode (package 10) works in either
mode. Package 12 (government-network readiness) and package 13 (credibility: methods write-up, review, licence) follow.
The concept note says pathogen mode is "checked against COVID-19, H1N1, SARS and mpox arrival data"; §2.7 and J26 say
exactly what such a check can and cannot show.

**The delegation** (package 10's, 2026-10-15): "go ahead. finish all steps without asking my feedback. I will review at
the end. I trust you and you know what I want us to achieve."
- §0 lists each decision with its options and a recommendation. The orchestrator answers each, recorded as **"decided
  by Claude under the user's delegation"**, for the user's end review. It takes the recommendation unless this plan gives
  a reason not to.
- Where options differ, the conservative one is preferred:
  - the zombie engine's results do not change (bit-identical to `tools/baseline-v8`);
  - `src/official.js` does not change;
  - the held-out rows are measured once, after a freeze, and nothing is chosen on them;
  - exercises replay exactly from their records;
  - every pathogen surface says it is an illustrative scenario, not a forecast.
- Every stop in §11 names its conservative resolution, because the user is not consulted until the end.

Contents: 0 decisions · 1 scope and guarantees · 2 evidence and literature parameters · 3 the model · 4 determinism and
identity · 5 validation protocol · 6 the UI and exercise-mode integration · 7 cost · 8 spec, README and ledger · 9 tests ·
10 builders and order · 11 acceptance and stop rules · 12 later packages and known limits · 13 record · 14 review.

**Words used throughout:**
- **Zombie mode, pathogen mode.** The engine's two models. A simulation is in pathogen mode exactly when its params carry
  `model: "pathogen"` (J1).
- **Preset.** One of four illustrative diseases: COVID-19-like (2020), 2009 H1N1-like, SARS-like, mpox-like (J17).
- **Literature table.** §2.2: every disease value with its source, estimand and mapping. **Table commit:** the commit of
  `data/pathogens.json` in step 1 (§10), after which no literature value changes in this package.
- **derive().** The frozen function that turns literature quantities into the model's rates (§3.4).
- **Zombie instrument.** The frozen arrival instrument of `tools/realism.mjs` (`EPI_STRAIN`, `tools/realism.mjs:133`),
  which the zombie rows use.
- **In-sample.** COVID-19 and H1N1 arrival rows, which earlier packages used to choose the network. **Held-out.** SARS 2003
  and mpox 2022 arrival rows (`SPEC.md:1797`), never used to choose anything.
- **Freeze.** Step 7 (§10): the engine, presets, observer, ZDATA, every data file and the instrument code
  (`tools/realism.mjs`, `tools/heldout-guard.mjs`, the measurement wrapper) hashed before the held-out measurement.
- **Held-out dependency set.** Everything the primary held-out rows depend on (§5.7); after the measurement nothing in
  it changes in package 11 (H10).
- **H.** The hidden hospital (severe) sub-compartment inside Z (J2).

---

## 0. Decisions (to be answered by Claude under the user's delegation)

There are 32 decisions. J1–J27 follow the judge's numbering and carry its corrections (the judge's checked line numbers
and constants, integrated where they apply). The planner refined three of them, each marked: **J3** (the onset lead P
and the death delay), **J8** (the full PSI mapping) and **J19** (the transcription rule). J28–J31 are new from the
planner. **J32** (the mpox-like θ) is new from the critics' review, which also amended J1, J6, J7, J8, J9, J16, J18,
J19, J22, J28 and J29 (§14). Each has options and a recommendation. Points that standing rules already decide are listed
at the end and are not asked.

**J1. Placement and mode selection.**
- **(a)** One engine file. The mode is chosen by `params.model === "pathogen"` at `createSim` (`src/sim.js:1731`):
  `s.params = params && params.model === "pathogen" ? PATHOGEN.clamp(params) : clampParams(params)`.
  - `DEFAULT_PARAMS`, `PARAM_META`, `PRESETS`, `CONSTANTS`, `DEMO` and `VERSION` stay byte-identical. Zombie params never
    carry `model`, so **no `--hook` is needed** for identity (reuse's T1: 8 stepped runs identical, and zombie runs add no
    world key).
  - One static member is added, `ZSim.PATHOGEN` (§3.2). The identity tool's new list is `P11_ADDED = ["PATHOGEN"]`.
  - **No new own member on a zombie simulation.** The mode flag lives on the prototype:
    `Object.defineProperty(Sim.prototype, "_pg", {value: 0, writable: true})` (not enumerable), and only pathogen
    `createSim` sets an own `s._pg = 1`, which `clone` copies with every other own key (`src/sim.js:4444-4450`). The
    reason: in observer mode the identity tool fails on any own member a simulation adds, `_`-prefixed ones included,
    unless it is listed in `FOG_ADDED.sim` (`tools/identity.mjs:396`), and that list stays empty (`:703`; pinned by
    `test/identity-official.test.mjs:46-47`; acceptance item 2). Package 9 avoided the same trap by creating its `_kn*`
    members only when its option is on. A zombie simulation's `Object.keys` equals v8's, before and after a clone (P11-0
    asserts it). The new methods (`pathogenView`, `pathogenSeries`) are prototype methods, which the tool's own-key
    comparison does not see (`:393-396`).
  - Pathogen world caches are separate: `world._pgTurn`, `world._pgAir`, `world._pgRT`, created only by pathogen runs,
    so a zombie run adds no world key (an added `_` world key also fails in observer mode, `tools/identity.mjs:268`).
    Pathogen mode adds nothing to `world._turnCache`, `_airData` or `_rTurnCache` (§3.8).
  - Zombie callers never pass `model`: `clampParams` keeps unknown keys (`src/sim.js:728`), so a page or adapter that
    passed `model: "zombie"` would add a key to zombie params. P11-X1 and U11-1 assert that zombie simulations' params
    have no `model` key.
  - `PATHOGEN.clamp` throws on a missing or non-finite disease key, and on an infeasible combination (J3), and sets the
    neutral carrier keys that shared code reads (§3.2). A test asserts that every carrier is finite and in range.
- **(b)** A hidden `DEFAULT_PARAMS.model` key plus `--hook model="zombie"`, as the engine mapper and epi-faithful did.
  It changes a frozen static and needs the hook in every identity run.
- **(c)** A forked engine file. No identity work, but about 290 KB more page and two copies of every shared rule.

*Recommendation: (a).* It is the only option proven identical with no hook.

**J2. Compartments.**
- **(a)** reuse's mapping R1, plus a hidden hospital array `_pgH` counted inside Z:
  - S susceptible; E1 latent (not infectious); E2 infectious before symptoms, at relative infectiousness ε, and it
    travels like the bitten;
  - Z = community cases with symptoms (Zc, infectious) plus H (hospitalised or severe: not infectious, never travels);
  - X deaths, which come only from H, after a mean stay Dh;
  - `_nQ`, a new node array, holds the recovered;
  - R holds the people outside the transmission network (J18), constant through the run; C = 0.
- **(b)** R1 without H. Deaths then come at the end of the infectious period, about 9 days after infection for
  COVID-like against about 23 in reality, and there is no hospital signal.
- **(c)** epi-faithful's EF-1 in full (presymptomatic and asymptomatic sub-compartments, a re-split after every travel
  step). Its measured effect on ρ is at most 0.004 (`p11/epi-faithful/theta-out.txt`, V1 against V0).

*Recommendation: (a).* The case-to-death lag and the hospital load drive exercise reporting. H costs one hidden array
and no change to travel. epi-faithful's prototype kept identity and IFR exactness with H.

**J3. Parameters and derive()** (planner-refined).
- **(a)** Literature quantities are the pathogen keys, and one frozen function, `derive()`, maps them to the model (§3.4):
  - inputs: R0; incubation I; generation interval G (or the serial interval, as its proxy); presymptomatic share of
    transmission θ; subclinical share a; IFR; IHR; onset-to-death interval OD; at-risk share;
  - **G comes from the same source as R0**, because an R0 estimated from growth depends on the interval assumed with it;
  - **P = L = I/2 for every preset** (the presymptomatic infectious stage E2 and the latent stage E1 each last half the
    incubation period), which is the zombie engine's own Erlang-2 incubation (`src/sim.js:2616`);
  - derive() computes the latent and presymptomatic stages L and P, the symptomatic community stage D, the
    presymptomatic weight ε, the contact rate β, the severe share hs, the fatality share among the severe fc, and the
    hospital stay Dh; the formulas include a, in reuse's form;
  - G ≤ I, IFR > IHR, IHR > 1 − a or Dh < 1 make the combination infeasible: `PATHOGEN.check` refuses it (the page says
    why), and for a preset it is stop-and-report;
  - a duration is the source's mean if it reports one, otherwise its median (stated per value); a range without a
    central estimate gives its midpoint (arithmetic for durations, shares and R0; geometric for risks);
  - the model matches R0 and the mean G. Its exponential stages make the generation interval more dispersed than the
    sources', so the early doubling is faster than a source's: COVID-like doubles in 5.4 days against Li 2020's 7.4
    (§2.3). This is stated, not corrected;
  - A7 is the round-trip test (R0, G and θ recomputed from the derived rates equal the inputs to 1e-12).
- **(a′)** As (a), but P from the θ source when it reports an onset lead (the judge's wording). For COVID that is He 2020's
  2.3 days, which the authors' correction (Nat Med 2020;26:1491–1493) and Ashcroft et al. (Swiss Med Wkly 2020) revised:
  infectiousness starts earlier than reported, while the presymptomatic share stays near 44–45%. An onset lead is not a
  stable published quantity, so (a) uses one rule for all.
- **(b)** reuse's model-internal keys (`eps`, `infDays`). Trainers would set numbers no paper reports.
- **(c)** Match the early growth rate instead of R0. That needs each source's interval dispersion, changes final sizes,
  and adds a key per preset.

*Recommendation: (a).* Trainers set the numbers they read in papers, and the mapping is hashed code in the freeze.

**J4. Kernel discretisation.**
- **(a)** Geometric exits `p = dt/T` from each stage, with `nSub = min(48, max(8, ceil(4 × the fastest rate)))` sub-steps
  a day, the fastest rate being the largest of 1/L, 1/P, 1/D, 1/Dh and β·max(1, ε). The A6 convergence check (§5.2)
  compares nSub with 2·nSub. All four presets give nSub 8 (§2.3).
- **(b)** Exponential exits with a β correction (epi-faithful).
- **(c)** Exponential exits, uncorrected.

*Recommendation: (a).* The designers found that (c) biases the realised R0 upward (the judge: by 4–9%). validation-first
measured, at 4 sub-steps, +0.4% (COVID) and +8.6% (H1N1) in the early growth rate and +1.8 and +7.9 points in the final
size, against −1.7%, −2.2%, +0.1 and 0.0 with geometric exits (`p11/validation-first/vf-pm-out.txt`).

**J5. Subclinical infections.**
- **(a)** reuse's D7: `params.stealth = a`, and a subclinical person leaves E2 for Q without a symptomatic stage. Their
  infectiousness is εP, against εP + D for a clinical case. The observer's ascertainment, airport screening, the
  imported-case check and tracing read `stealth` unchanged.
- **(b)** epi-faithful's separate asymptomatic split, re-derived after travel.
- **(c)** validation-first's grounded subclinical cases with the same dynamics.

*Recommendation: (a).*

**J6. Isolation and tracing.**
- **(a)**
  - **Isolation** of symptomatic cases is delay-based and does not saturate (epi-faithful EF-6). A country's isolation
    rate is `σ = health·(0.3 + 0.7g)·resp / ISO_DELAY` per day, and it removes the share `qZ = σ/(σ + 1/D)` of a community
    case's infectiousness. `ISO_DELAY = 2.7` days, derived from Shenzhen (Bi Q et al., Lancet Infect Dis
    2020;20:911–919): the mean onset-to-isolation delay of all cases, 4.6 days, less the 1.9 days by which contact
    tracing shortened it, the best case in that source (a derived value, not a reported mean). The capacity factor (at
    most 1) lengthens it for weaker systems. It is fixed here, before any responses-on run.
  - **Tracing and quarantine** use the zombie κ structure (`src/sim.js:2674`), saturating on the zombie capacity formula
    (`:2676`): `κ_eff = κ / (1 + (Zc + zO)/Zcap)`, removing the share `qE = κ_eff/(κ_eff + 2/I)` of E2's infectiousness.
    `military` is relabelled **"Public-health capacity"** in pathogen mode.
  - Both are shares of infectiousness removed, never removal flows, so natural history and the timing of deaths stay
    correct.
- **(b)** reuse's D3a unchanged: σ saturates. epi-faithful measured that this erases Fraser's ordering (attack 84.1%
  against 84.4% for presymptomatic-heavy and post-onset diseases; `p11/epi-faithful/theta-out.txt`).
- **(c)** validation-first's removal flows. They bring deaths forward and cut the active count.

*Recommendation: (a).* It reproduces the most-taught result: a disease whose transmission comes after symptoms (SARS-like)
is far more controllable by isolation than one with much presymptomatic transmission (COVID-like). It is tested as an
ordering on synthetic diseases (M1, §5.3), never on a held-out preset.

**J7. Strength of orders and guidance.**
- **(a)** validation-first's D9, anchored on the whole response stack (amended after review). One pathogen constant,
  `ORDER_SCALE`, scales the zombie response term `π = 0.15·g·resp + 0.25·g·ramp(lockDay)` (`src/sim.js:2666`, copied in
  `explain` at `:4317`), in the pathogen kernel and in `explainP` only.
  - **The anchor.** Salje's reduction in R from 2.90 to 0.67 under France's 2020 lockdown (Salje H et al., Science
    2020;369:208–211, doi:10.1126/science.abc3517; 77%, 95% CrI 76–78%) is France's *whole* reduction, isolation and
    behaviour included. So the whole stack is anchored, not π alone: at France's values (`gov` 0.75 and `health` 0.85 in
    ZDATA, from `tools/baseline-v8/zdata.json`), `resp` 1, a fully ramped order, the COVID-like preset's D, tracing taken
    as saturated (qE = 0) and fear below π,
    `(1 − π_full)·(θ + (1 − θ)·(1 − qZ_FRA)) = 0.67/2.90 = 0.2310`, with `qZ_FRA = 0.5161` (J6). That gives
    `π_full = 0.6750` and **`ORDER_SCALE = π_full/(0.4 × 0.75) = 2.2501`** (2.250130901…; `p11/finaliser/arith.cjs`).
  - The planner's per-term anchor (`0.77/(0.4 × 0.75) = 2.5667`) double-counted: with isolation on top it gave Rt/R0 =
    0.164 with tracing saturated and 0.109 unsaturated (an 84–89% cut against Salje's 77%). With 2.2501 and tracing
    unsaturated the stack gives 0.154: stated, not corrected.
  - `ORDER_SCALE` is defined by this formula, evaluated at the table commit's COVID-like values (if R-E's transcription
    check changes θ, I or G, the same formula is re-evaluated before any responses-on run, and A35 records it).
  - The cut is capped at `ORDER_CAP = 0.9`, which the anchored scale reaches only at `gov` ≥ 0.99994 under a full
    order; the cap is kept as a bound and M2 tests it with a hand-set `gov` of 1.
  - Guidance and isolation alone, before any order, already give Rt/R0 = 0.531 at France (tracing saturated), far
    stronger than France before its lockdown: DC-6 reports it, the guide says so, and B.1 records it.
  - The anchor is labelled in-sample and circular for the COVID rows.
- **(b)** Zombie strengths: π at most 0.4·g. reuse's COVID-like run with every response on still infected 56% of the world
  and was still spreading on day 730 (`p11/reuse/out.txt`, T3).
- **(c)** epi-faithful's separate guidance and order constants (`NPI_G` 0.2, `NPI_L` 0.5), with no published anchor.

*Recommendation: (a).*

**J8. The orders lever** (planner-refined: the full PSI mapping).
- **(a)** A pathogen response key `orders` with four levels, each a multiple of the zombie threshold `K.LOCK_Z` (1e-5
  reported active cases per head, `src/sim.js:519`): **Never** (no order), **Late** (10 × LOCK_Z), **On the count**
  (LOCK_Z, the engine default and the zombie rule), **Early** (LOCK_Z/10). The threshold sits in a ternary at
  `src/sim.js:2529` that leaves `K.LOCK_Z` in the zombie branch.
  - The page's setup and the exercise planner **pre-select** a level. For a respiratory preset or a custom disease it
    comes from the case fatality ratio (CFR = IFR/(1 − a)) through the CDC's 2007 Pandemic Severity Index (CDC,
    *Interim pre-pandemic planning guidance: community strategy for pandemic influenza mitigation in the United States*,
    February 2007): category 1 (CFR below 0.1%) → Never, where the guidance calls community distancing "generally not
    recommended"; categories 2–3 (0.1% to under 1%) → Late ("consider"); categories 4–5 (1% or more) → On the count
    ("recommend"). Early is never pre-selected. The index is pandemic-influenza guidance on school dismissal and adult
    social distancing, not stay-at-home orders, and CDC's 2017 community mitigation guidelines superseded it: the
    mapping to orders is **this tool's design choice**, and the page and guide say so.
  - A **close-contact preset** (`route: "contact"` in `PATHOGEN.PRESETS`; mpox-like only) pre-selects **Never**, with the
    stated reason "This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it",
    because applying an influenza index there would teach the wrong lesson.
  - The pre-selection is shown, with its reason, and the facilitator or player can change it.
  - Presets carry disease keys (and the `route` label) only; the level is a response setting.
  - The four presets pre-select: COVID-like Late (CFR 0.83%, category 3), H1N1-like Never (0.0047%, category 1),
    SARS-like On the count (17%, category 5), mpox-like Never (close contact; CFR 0.13%, category 2).
  - On entering pathogen mode the page selects the COVID-like preset and so its pre-selection (Late);
    `PATHOGEN.DEFAULT_PARAMS.orders` stays 2 (On the count), `clamp`'s default for a caller that passes no `orders`.
    Codes always carry the level.
- **(b)** reuse's two levels (on, off).
- **(c)** validation-first's automatic gate with no lever.
- **(d)** epi-faithful's per-preset thresholds.

*Recommendation: (a).* It is the strongest training lever: epi-faithful measured a COVID-like attack rate of 77.5% with
orders never against 17.3% with them (`p11/epi-faithful/world-B4.txt`, V7 against V0). The pre-selection keeps the
H1N1-like preset from ordering 157–184 national stay-at-home orders for a mild disease (`world-B4.txt` V0;
`p11/reuse/out.txt` T3). The Late and Early multipliers are illustrative design values; they affect only responses-on
rows.

**J9. Lifting stay-at-home orders.**
- **(a)** epi-faithful's rule, in pathogen mode only. When a government's own count (package 9's `_knAct`/`pop0`; the true
  Z/`pop0` with `ownFigures` off) stays below a quarter of its orders threshold for 21 consecutive days, the status returns to
  DETECTED, `lockAt` resets to −1, and a new public event `lifted` is emitted. A later order ramps from its own start day
  (`_pgLS`), because `src/sim.js:2536` keeps the first declaration in `lockDay`. With orders set to Never, a current order
  lifts at the next policy pass. Land borders sealed by the order stay sealed (as in zombie mode; B.1).
  - Z/`pop0`, not the zombie rule's Z/P: P = S + E1 + E2 + Z (`src/sim.js:2527-2528`) leaves out Q and R in pathogen
    mode, so Z/P would inflate late in an epidemic (about 77-fold for the mpox-like preset). The same count drives the
    orders threshold (J8, §3.7).
- **(b)** None: orders end only at CLEARED (`src/sim.js:3815-3819`).

*Recommendation: (a).* With J7's strength, orders that last until elimination teach the wrong lesson. epi-faithful's
prototype had about 65 lifts a run and 0 observer violations. LIFT_FRAC 0.25 and LIFT_DAYS 21 are design values, never
tuned.

**J10. What detection and leaks read.**
- **(a)** The detection hazard (`src/sim.js:2491`) and the leak hazard (`:2487`) read H with weight 1, in place of Z and
  0.1(E1 + E2): `THETA0·(0.15 + health)·(1 + 3r)·surveillance·H` and `LEAK_BASE·(1 + log10(1 + H))`. The zombie factor
  (1 − 0.8·stealth) is dropped, because subclinical people never reach H. The assumption, that a severe case is as
  noticeable as a zombie, is stated in the guide and the spec.
- **(b)** IHR·Z, needed only if J2 (b) were chosen.

*Recommendation: (a).*

**J11. Imported-case checks and airport screening.**
- **(a)** reuse: the formulas stay as they are (`src/sim.js:3784`; screening in the air inflow, `:2908-2922`), reading
  `stealth = a`. A report row compares the model's per-arrival confirmation chance with the entry-screening literature
  (Gostic K et al., eLife 2020;9:e55570).
- **(b)** validation-first's new constants (`PG_IMPORT_P`, `PG_SCREEN`), with no source.

*Recommendation: (a).*

**J12. What drives fear.**
- **(a)** Awareness is new symptomatic onsets per head (the flow E2 → Zc), with `FEAR_A50` unchanged (`src/sim.js:539`),
  and a report row of the cut fear makes. People's behaviour acts without responses (`src/sim.js:2449-2461`), so this
  rule and the fear, fatigue and trust constants reach the primary held-out rows; they are fixed here (§5.7).
- **(b)** Deaths per head with a new half-fear constant `D50`. Recorded as a B.2 item.

*Recommendation: (a).*

**J13. Seasonality.** **(a)** None in package 11; B.2. **(b)** epi-faithful's amplitude per preset, with no source for
the amplitudes. *Recommendation: (a).*

**J14. Crowding.** **(a)** γ = 0: β does not use the zombie crowding factor `c_i` (0.5–1.8, `src/sim.js:562`), which would
vary local R0 3.6-fold for no published reason. **(b)** epi-faithful's damped `CROWD_POW` 0.5. *Recommendation: (a).*

**J15. Age-adjusted IFR, hospital beds and strain on hospitals.**
- **(a)** Deferred to B.2 or package 13: no new data file and no download. H is shown as a truth-view output with no
  capacity feedback, and the limit is stated on screen.
- **(b)** epi-faithful's EF-3 and EF-4, which need a World Bank download (a permission) and about six illustrative
  constants.

*Recommendation: (a).*

**J16. Days before an outbreak is declared over.**
- **(a)** 28 days in pathogen mode, through a ternary at `src/sim.js:3815` (`CLEAR_DAYS` stays 14 for zombies). WHO's
  practice is twice the maximum incubation period with no new case (42 days for Ebola); with COVID's 14-day maximum
  (the usual monitoring period, Lauer SA et al., Ann Intern Med 2020;172:577–582) that is 28. **28 is a COVID-derived
  design value applied to every disease**: the same rule would give about 20 days for SARS and 42 for mpox. Per-disease
  clearing days are a B.2 open choice, and the guide says the value is COVID's.
- **(b)** Keep 14.

*Recommendation: (a).*

**J17. Presets.**
- **(a)** Four: **COVID-19-like (2020)**, **2009 H1N1-like**, **SARS-like** and **mpox-like (2022)**.
  - They carry disease keys only, mechanically from §2.2's table and derive().
  - The G ≤ I trap is avoided by the same-source rule: mpox's serial interval (Ward 2022: 8.0–9.5 days) is shorter than
    its incubation (about 9 days), which this model cannot represent; Guzzetta 2022 gives R, the incubation period and
    the generation time together (12.5 days), so the rule takes all three from it. Their estimands, stated truthfully:
    Guzzetta's R is a net reproduction number for the first week of June 2022, early in the outbreak, used as R0 within
    the at-risk group; its generation time was estimated assuming no presymptomatic transmission (θ = 0). Which θ goes
    with it is J32.
- **(b)** Two in-sample presets only (no SARS-like or mpox-like). There would then be no pathogen held-out measurement.

*Recommendation: (a).*

**J18. mpox's structure.**
- **(a)** The at-risk share comes from a pre-2022 sexual-behaviour survey and is fixed in the table commit: 0.5 (men's
  share of the population) × the share of men reporting a male sexual partner in the past five years in Britain's third
  National Survey of Sexual Attitudes and Lifestyles (Natsal-3; Mercer CH et al., Lancet 2013;382:1781–1794,
  doi:10.1016/S0140-6736(13)62035-8). **The measure, named now:** Table 2 ("Sexual partners, practices, behaviours, and
  attitudes reported by men in Natsal-3, by age group"), row "At least one male sexual partner in past 5 years", men
  aged 16–74: 2.6% (95% CI 2.1–3.0%), so the share is 0.5 × 0.026 = **0.013** (the finaliser's check of a fetch summary
  of PMC3899021; R-E confirms it against the table). The lifetime row ("any sexual experience with genital contact with
  another man") is not the estimand. Everyone else is in R and never infected. epi-faithful's 0.5% placeholder does
  not carry over.
  - The mapping is a simplification, stated: it treats every man in every country as a British man aged 16–74.
- **(b)** A sexual-network mechanism. That would be new structure added after the mapper predicted mpox would score
  worst, which is too close to held-out tuning.

*Recommendation: (a).*

**J19. Where parameters are stored, and the transcription rule** (planner-refined).
- **(a)**
  - A provenance table, `data/pathogens.json`, is committed **before any engine code** (step 1, §10). For every value it
    records the value, the range, the citation and DOI, the setting and population, the estimand, the mapping step, the
    admissibility note, the source location (table, page or quoted sentence) and who read the source and when.
  - Where a source offers more than one estimate, §2.1 rule 2's mechanical tie-break chooses; nobody chooses by
    judgement.
  - `ZSim.PATHOGEN.PRESETS` in `src/sim.js` holds the same values and their short citations; a test (P11-D1) asserts they
    equal the table. Both are in the freeze.
  - **The transcription rule.** §2.2's values are final, except that the literature reviewer R-E checks each against its
    cited source before the table commit. Where the source states a different value for the same estimand, the source's
    value replaces the plan's (a transcription fix), and the fix is listed in A35 with both values. No value changes for
    any other reason, and **nothing changes after the table commit**: a later-found transcription error is recorded as a
    known limit and left until a later package. Step grids (§3.12) gain any corrected value.
- **(b)** The page and the harness read the JSON at run time. The engine would no longer be self-contained.
- **(c)** Values only in `src/sim.js`, with no provenance record.

*Recommendation: (a).*

**J20. The observer.**
- **(a)** `src/official.js` stays byte-identical. The engine exposes exactly what it reads, with pathogen meanings (§3.13).
  The H1N1-like and SARS-like reporting-gap rows are predicted to fail (§5.6) and are recorded as known limits.
  Per-disease reporting factors go to package 13.
- **(b)** `official.js` reads one case factor and one death factor per disease (the validation mapper's V6 (b)). It
  reopens package 6's frozen observer, its P6 tests and A27.

*Recommendation: (a).*

**J21. Versions and codes.**
- **(a)** `ZSim.VERSION` stays "5" (zombie results do not change). `ZSim.PATHOGEN.VERSION` is "1". Pathogen scenario
  codes use the prefixes **P1** (the default region) and **P2** (another region, with check characters), mirroring Z2 and
  Z3 (`src/sim.js:4504-4527`). `ZSim.decode`'s pattern `/^Z([123])-/` (`:4538`) already refuses them. Package 10's engine
  contract (`docs/package-10-plan.md:747-756`, item 1, and A34's §3.7 text) is amended to include `ZSim.PATHOGEN`
  (`PARAM_META`, `encode`, `decode`, `VERSION`).
- **(b)** A new `ZSim.VERSION`. It would make every zombie code "replay differently" for no change.

*Recommendation: (a).*

**J22. The exercise adapter.**
- **(a)** A pathogen adapter with package 10's shape (`docs/package-10-plan.md:727-744`):
  - levers: surveillance, travel policy, cordons and orders, from `PATHOGEN.PARAM_META`'s response group (military
    excluded, as in package 10);
  - imported cases enter as E1 (`seedOutbreak`, `src/sim.js:2195-2200`);
  - `adapter.terms` supplies the pathogen wording (§6.7), from `ZExercise.STRINGS` keyed by mode: `src/exercise.js`
    does not read `ZTerms`, so it keeps no load-order or Node-test dependency on `src/terms.js`.
- **New decision kinds are conditional.** Both `world.orders` ("Stay-at-home policy", `setParams({orders})`) and EF-17's
  `lock` are kinds that package 10's frozen catalogue lacks (`docs/package-10-plan.md:1015-1021`; an unknown kind is
  refused as `schema`, `:1174-1177`). Each is exposed on the desk only if package 10's final `DECISIONS` list and record
  grammar accept an additive engine decision kind, tested in P10-4's style. **Fallback for `world.orders`:** the
  orders level is set by the plan's scenario params and by the `posture` inject, which already takes any response key
  (`:1045`).
- **EF-17, the home government's stay-at-home order.** (a) The engine supports a pathogen-only
  `setOverride(key, {lock: "auto" | "on" | "off"})` now (§3.7). The desk exposes it under the condition above; otherwise
  the desk exposure moves to package 12 and the engine support stays, tested. (b) No engine support in package 11.

*Recommendation: (a) and EF-17 (a).*

**J23. The in-sample pass line.**
- **(a)**
  - The pathogen verdict is **non-inferiority**: the 90% lower bound of the paired Δρ (pathogen preset minus zombie
    instrument, on the same countries) is −0.05 or more, on the map set and on the full set, for COVID and H1N1.
  - ρ ≥ 0.70 is a separate registered row with a near-limit flag.
  - If ρ < 0.70 while non-inferiority holds, it is reported as a limit of the inherited network (the zombie instrument's
    H1N1 map ρ is 0.712), never as a reason for any change.
- **(b)** validation-first's AND rule (both must pass). Seed noise around 0.716 could then block the package.
- **(c)** ρ ≥ 0.70 only. COVID passes it from the wrong origin (0.748–0.790, the validation mapper's controls).

*Recommendation: (a).*

**J24. The held-out protocol.**
- **(a)** validation-first's rules H1–H10 plus H11, the README's held-out surface (§5.7), reuse's table-first order
  (step 1 before any code), and EF-18: no
  SARS-like or mpox-like world run before the held-out measurement; tests on those presets assert invariants only and
  print nothing; smoke tests and screenshots use only the COVID-like and H1N1-like presets. Two exposures that no design
  logged are logged: the zombie held-out ρ that the Δρ sub-rows reveal, and every read of a 2003 SARS or 2022 mpox paper.
- **(b)** Logging only, with no EF-18.

*Recommendation: (a).*

**J25. Guard extensions.**
- **(a)** validation-first's D21: `tools/heldout-guard.mjs` also refuses `data/raw/owid-mpox*` (the raw series behind the
  mpox reference, `SPEC.md:1809`), and refuses any ESM import of `tools/heldout-refs.mjs` (which holds `SARS_TABLE`,
  `SPEC.md:1808`) through a module-resolution hook. Nothing run under the guard imports it today; `test/realism.test.mjs`
  imports it and does not run under the guard.
- **(b)** A standing written rule only.

*Recommendation: (a).*

**J26. Framing.**
- **(a)**
  - An **"Illustrative scenario: not a forecast"** stamp on every pathogen surface (masthead, setup, end card, guide,
    exercise briefs, copied texts).
  - Preset names end in "-like"; each blurb says "Modelled on published estimates for …".
  - "Run 10 futures" becomes "Run 10 replays"; "old future" and "projection" become "course" (§6.3).
  - validation-first's D22 rewording of the concept note's claim, carried in the README and the spec: "Arrival order is
    checked against COVID-19 and H1N1 (in-sample) and once against held-out SARS 2003 and mpox 2022 arrival data. Arrival
    order mostly tests the air network and the origin, not the disease parameters, which are illustrative values from the
    published literature." The concept note itself is a claude.ai artifact outside the repository; the orchestrator lists
    the rewording for the user's review and does not edit it.
- **(b)** The stamp on the setup and end card only.

*Recommendation: (a).*

**J27. The page.**
- **(a)** The UI mapper's D-U1 to D-U10 except D-U7 (§6):
  - D-U1 a runtime mode in the same page; D-U2 a keyed per-mode table for mode-dependent strings, in a DOM-free module;
    D-U3 surfaces with no pathogen meaning are hidden; D-U4 five timeline bands; D-U5 descriptive preset names with
    "modelled on" blurbs; D-U6 framing everywhere; D-U8 guide bodies per mode; D-U9 package 10's D23 disclosure with
    "disease" wording; D-U10 `adapter.terms` and a wider ban list.
  - D-U7 (a fog allow-list) is not adopted: the page's fog rule is a deny-list (`FOG_NEVER`, `FOG_IF_ANNOUNCED`, `src/app.js:656-657`)
    and `ZExercise.visibleEvents` mirrors it (`docs/package-10-plan.md:1375-1376`), so a new public event type is visible
    by construction. `lifted` needs only a classification test and wording.
  - H occupancy appears in the truth view only (fog off, or after an exercise's reveal).
- **(b)** A separate pathogen page build.

*Recommendation: (a).*

**J28. The exercise record and versions** (new).
- **(a)** Package 10's record grammar is extended additively, `ZExercise.VERSION` stays "1", and zombie records stay
  byte-identical. The grammar does change, so decode changes with it:
  - A pathogen record has `engine.mode: "pathogen"` and `engine.sim: "5/P1"` (`ZSim.VERSION` + "/P" +
    `PATHOGEN.VERSION`), so a later change to either version refuses it with the existing `engine` code.
  - `scenario.params` holds the mode's `PARAM_META` keys in order (15 in pathogen mode), and `scenario.code` must equal the
    mode's `encode`.
  - **(1) The engine block first.** After the structural checks (`header`, `check`, `json`, `canonical`), package 11's
    `ZExercise.decode` reads and validates the `engine` block before any per-mode key check, so a record whose mode or
    versions this build or adapter does not support is refused with `engine`, not `schema`. A package-10 build, which
    knows no pathogen kind, may refuse a pathogen record as `schema`; either refusal is safe, and X3 records which.
  - **(2) Per-mode validation.** `scenario.params` keys and decision kinds are validated against the record's mode: a
    zombie record carrying `world.orders` or `lock`, or pathogen keys, is refused (`schema`), and so is a pathogen record
    carrying zombie keys.
  - **(3) Where the code is checked.** `ZExercise.decode` takes no `ZSim` (`docs/package-10-plan.md:713`), so, as for
    zombie records (`:1138`), the check that `scenario.code` equals `PATHOGEN.encode` of the scenario is made where the
    engine is at hand, in the adapter's replay, with package 10's refusal for a code mismatch.
  - A pathogen record is refused by a zombie replay and the reverse (`engine` code).
  - P11-X3 tests each of (1)–(3) and the cross-mode refusals; package 10's refusal tests pass unchanged (X6).
- **(b)** A schema version 2 with a separate `pathogen` version field. Every package-10 record would need a migration
  rule.

*Recommendation: (a).*

**J29. Where the pathogen scores are shown** (new).
- **(a)** In the README (in-sample and held-out; the held-out results in a protected subsection, H11) and in the spec's
  A35 (in-sample only: the spec carries no held-out value, spec-check item 15). The pathogen guide says what was checked
  and how (§6.5), with no scores, and points to the README. A build test asserts that the bundled `ZREALISM` slice
  holds no `pathogen.*` row (`build.mjs:139` slices by an id list).
- **(b)** A pathogen block in the guide's realism section, read from the bundled score file. It adds a held-out exposure
  surface to the page and moves `build.mjs`'s score slice and its pins.

*Recommendation: (a).* Package 13 (credibility) owns how results are presented.

**J30. The page's size bound** (new).
- **(a)** Package 10's measured acceptance size plus 160,000 bytes, and never above 1,560,000 bytes. The hard limit stays 2
  MB (`build.mjs:28`). If the bound is passed, §11's descope order applies.
- **(b)** No package bound; the 2 MB limit only. Package 12's offline build then has no known headroom.

*Recommendation: (a).*

**J31. Branching and order** (new).
- **(a)** Branch `package-11` from package 10's accepted head (package 10's D22 (a): it is not merged before the user's
  review, and the programme's packages branch in turn). If package 10's acceptance is not complete, package 11 waits;
  nothing here is built on a moving `package-10`.
- **(b)** Start now in a separate worktree and rebase over package 10.

*Recommendation: (a).* Package 10 is rewriting `src/app.js`, `src/index.html`, `src/styles.css`, `build.mjs` and the smoke now.

**J32. The mpox-like θ** (new, from the review).
- **(a)** Keep Ward 2022's within-setting θ = 0.53 with Guzzetta's G and I. Guzzetta estimated G assuming no
  presymptomatic transmission, so the pairing is inconsistent: it gives ε = 1.79, a presymptomatic stage 1.8 times as
  infectious per day as the symptomatic one, an artefact of the mismatch. The inconsistency is recorded in the
  admissibility note, `data/pathogens.json` and B.1.
- **(b)** Extend the same-source rule to θ: θ = 0, Guzzetta's own assumption. derive() would then give D 3.4, ε 0, β
  0.7147, Dh 26.6, nSub 8: no transmission before symptoms, which contradicts the within-setting contact-tracing
  evidence.

*Recommendation: (a).* Ward's θ is a direct within-setting estimate of the estimand; (b) would replace a measurement
with an assumption made for another purpose. Either way it is decided now, before the table commit, and never after a
run.

**Not asked, because standing rules decide them:**
- during planning, nobody runs `npm test`, `test:perf`, the smoke or `npm run build`; builders use single test files and
  scratch builds until the gates (§10);
- every timing is judged on a quiet machine, at a 1-minute load of 3.0 or less (`SPEC.md` §7.7);
- no byte budget for spec text (A33); the spec pass is complete and clear;
- merging, a tag and republishing wait for the user's end review (package 10's D22);
- the held-out rule (`SPEC.md:1796-1803`): nothing is chosen on a held-out row, and every held-out read or computation is
  logged in both references' `exposures` by an in-memory append that prints only "appended";
- the standing rule "never run `tools/realism.mjs --heldout`" has exactly one exception in package 11: the single
  measurement command of §5.8, authorised by the orchestrator at G6 and run by I;
- identity runs that compare engines run under `--no-maglev-escape-analysis` (A24; `test/identity.test.mjs:16`);
- package 10's rules for `src/exercise.js` (no DOM, no `Math.random`, strings through `STRINGS`) apply to its pathogen
  adapter.

### 0.1 The answers (decided by Claude under the user's delegation of 2026-10-15)

**J3 (a), J8 (a), J19 (a), J32 (a), J1 (a), J2 (a), J4 (a), J5 (a), J6 (a), J7 (a), J9 (a), J10 (a), J11 (a), J12 (a), J13 (a), J14 (a), J15 (a), J16 (a), J17 (a), J18 (a), J20 (a), J21 (a), J22 (a), J23 (a), J24 (a), J25 (a), J26 (a), J27 (a), J28 (a), J29 (a), J30 (a), J31 (a)**: each the recommendation, decided by Claude under the user's delegation of 2026-10-15 ("finish all steps without asking my feedback. I will review at the end."), for the user's end review. None departs from a recommendation; the plan gives no reason to. Flagged for the review: J17/J18 (the four presets, including mpox-like with an at-risk share of 0.013 from Natsal-3), J26 ("Illustrative scenario: not a forecast" on every pathogen surface), J29 (held-out pathogen results only in a protected README subsection) and J32 (mpox-like θ 0.53 kept, its mismatch a known limit). Under package 10's D22 (a), package 11 branches from package 10's accepted head and is not merged, tagged or republished before the user's review.

---

## 1. Scope and guarantees

### 1.1 What changes
- **`src/sim.js`** gains pathogen mode: `ZSim.PATHOGEN` (§3.2), one block of new functions inserted before the batch
  section (`src/sim.js:4475`), and the anchored edits on shared code listed in §3.14 (guards, ternaries and whole-function
  dispatches, each inert in zombie mode).
- **New files:**
  - `data/pathogens.json`, the provenance table (J19), committed in step 1;
  - `src/terms.js` (`ZTerms`, UMD, no DOM), the keyed per-mode strings (J27, D-U2);
  - `test/pathogen.test.mjs` (the engine's tests) and `test/terms.test.mjs` (the strings' tests);
  - `tools/baseline-v9/sim.js` and `zdata.json`, the frozen copies (step 7);
  - `tools/pathogen-freeze.json`, the freeze record (hashes only; §5.8);
  - `tools/p11-design-check.json` (§5.4) and `tools/realism-p11-pathogen.json`, the in-sample pathogen rows (§5.5), both
    guard-safe; and `tools/realism-v9.json`, written once by the held-out measurement (§5.8);
  - this plan, `docs/package-11-plan.md`.
- **Edited files:** `src/exercise.js` (the pathogen adapter, J22, J28), `src/app.js`, `src/index.html`, `src/styles.css`,
  `build.mjs` (the TERMS placeholder), `tools/realism.mjs` (the pathogen metrics), `tools/heldout-guard.mjs` (J25),
  `tools/identity.mjs` (`P11_ADDED`), `tools/smoke.mjs`, the tests of §9, `docs/package-6-truth-reads.md`, `README.md`,
  `SPEC.md`, `tools/spec-check.mjs` (§8's edits only), `tools/spec-cite-ledger.json` (re-point only), `dist/index.html`
  (gate and acceptance builds only).
- **The two held-out references**, `data/reference/sars-2003*` and `data/reference/mpox-2022*`: their `exposures` arrays
  only, appended by the orchestrator (plan commit), by R-E (step 1) and by I (the measurement and acceptance). Nobody opens
  or prints them.

### 1.2 What stays the same (each is an acceptance item)
- **G-zombie.** With zombie params (no `model` key), `src/sim.js` gives `tools/baseline-v8/sim.js`'s results bit for bit:
  outcomes, flight lists, events and their data, every history and `hist` array, every top-level typed array including
  all random-stream states, behaviour, `explain`, `massError`, `runHeadless`, clones and scenario codes. No hook is needed
  (J1). A zombie simulation has exactly v8's own members (`Object.keys`), before and after a clone, and a zombie run adds
  no world key, so the identity runs pass with `--observer` and an empty `FOG_ADDED`.
- **G-static.** `ZSim.VERSION`, `DEFAULT_PARAMS`, `PARAM_META`, `PRESETS`, `PRESET_ORDER`, `CONSTANTS`, `DEMO`,
  `STATUS_LABEL` and `_internal` are deep-identical to v8's; `ZSim` gains exactly `PATHOGEN`.
- **G-observer.** `src/official.js` keeps sha256 `20917397185cb972b6b24704b5e0fd55e3fe10ba661b07526cc3a089c05faefe`.
- **G-data.** ZDATA stays `e125cde4…` (P6-0's precondition) and no existing data file changes. `data/pathogens.json` is new
  and is not part of ZDATA.
- **G-rng.** Zombie mode has no new random stream and no new draw. Pathogen mode draws only on the existing streams, in its
  own kernel (§3.5).
- **G-page-zombie.** In zombie mode the page behaves and reads exactly as at package 10's acceptance: every pre-package
  smoke check passes with its printed name unchanged, U6-2's day-60 history hash is unchanged, and the page loads in
  zombie mode with the demo, whatever was chosen before (the mode is not persisted).
- **G-exercise-zombie.** Package 10's tests P10-1 to P10-10 and smoke checks U10-1 to U10-13 pass on zombie exercises,
  unchanged except P10-7's member list (the contract amendment, J21), and a zombie record made by package 10 replays
  identically.
- **G-held-out-zombie.** The zombie held-out rows, re-measured once at the measurement, are "identical" per row to
  `tools/realism-v8.json`.

### 1.3 What pathogen mode guarantees
- **P-det.** A pathogen run is fully determined by its world, params and seed: two runs, a clone continued, `runHeadless`
  and a replayed exercise agree bit for bit on the same browser engine.
- **P-mass.** People are conserved: `massError()`, with the recovered included, stays below 1e-12.
- **P-observer.** The unchanged observer reads the engine through the contract of §3.13: its truth equals the engine's
  cumulative infections and deaths on every sample, with 0 invariant violations.
- **P-frame.** Every pathogen surface carries the illustrative-scenario stamp (J26).
- **P-held-out.** No SARS-like or mpox-like world run, and no held-out read beyond the logged literature reads, happens
  before the measurement (J24).

### 1.4 How it is proven
- **Identity (L0, §4):** P11-0 (zombie params against `tools/baseline-v8/sim.js`, in a flagged child), the identity
  acceptance runs (F + 600 × meta-seeds 1 and 2, with and without `--observer src/official.js`), P11-1 (statics), P11-S
  (the edit manifest), P11-D4 (one world shared by both modes), and the existing P5-1, P9-0, P6-1I and P4-0 with
  `P11_ADDED`.
- **Implementation (L1, §5.2):** kernel checks against analytic values on isolated pools.
- **Observer (L2):** P11-O, the contract test.
- **Mechanisms (L3, §5.3):** M1–M10 on synthetic diseases and hand-set clones.
- **In-sample arrival (L4, §5.5)** and **natural history and reporting (L5, §5.6):** report rows with pre-registered
  expectations; the non-inferiority line.
- **Held-out (§5.8):** once, after the freeze.
- **Page and exercise (§6, §9):** U11 smoke checks, P11-X tests, and every package 10 check unchanged.

### 1.5 Out of scope
- Seasonality, crowding, age structure, age-adjusted fatality, hospital capacity and strain (J13–J15; B.2).
- Vaccination, antivirals, prior immunity and waning immunity (R is reserved for vaccination later; B.2).
- Per-disease reporting factors in the observer (J20 (b); package 13).
- Per-disease weights on how far orders act (orders act on every route equally; B.1).
- Reopening land borders after an order lifts (B.2, as in zombie mode).
- A sexual-network structure for mpox beyond the at-risk share (J18 (b)).
- Localised engine texts and an offline build (package 12).
- Any change to the zombie model, `src/official.js`, ZDATA or the realism targets.

---

## 2. Evidence and literature parameters

### 2.1 Rules for every value (fixed here, before any measurement)
1. **One estimand per key.** Each value is the source's estimate of the quantity the key names (column "estimand"),
   mapped to the model only by derive() (§3.4) or by the mapping step stated in the row.
2. **The central estimate.** The source's mean if it reports one, else its median; a range with no central estimate
   gives its midpoint, arithmetic for durations, shares and R0 and geometric for risks; an upper bound b alone gives b/2.
   Each use of these rules is stated in the row.
   - **Tie-break (mechanical).** Where a source reports more than one estimate of the estimand, the one stated in the
     abstract; if the abstract states several or none, the first or primary model's (as the paper designates it, else the
     first in its main results table). A rounded verbal statement ("about three") is not an estimate.
   - **Subclinical share.** a is the source's estimate of the share of infections that stayed subclinical (seropositive
     people without symptoms among all seropositive people), by the tie-break, if it states one; a seroprevalence without
     that denominator is not the estimand; "rare" with no such share gives 0.
   - **Fixed by name** in §2.2, not re-opened by these rules: SARS-like R0 2.9; mpox-like θ by J32 (0.53, the figure in
     Ward 2022's abstract, under J32 (a)); the Natsal-3 row (J18).
3. **The same-source rule.** G comes from the source of R0 (J3).
4. **Per case to per infection.** A ratio per clinical case is multiplied by (1 − a) to give a ratio per infection.
5. **Admissibility** (§2.6). For the SARS-like and mpox-like presets, only within-setting natural-history estimates
   (outbreak investigations, case series, contact tracing, serosurveys, surveys) are allowed. A source fitted to,
   validated on or tabulating the international spread, the world totals or the countries reached of SARS 2003 or mpox
   2022 is barred.
6. **Transcription** (J19). "[V]" marks a value or citation detail the planner gives from the literature as recalled or
   from a search summary, not from the source's own text. R-E checks every row against its source before the table
   commit, and a "[V]" row is final only after that check; the transcription rule of J19 applies to every row.
7. **No measurement chooses a value.** No value in this section was, or may be, chosen by looking at any model output,
   in-sample or held-out. The response constants of §2.4 are fixed here, before any responses-on world run.

### 2.2 The literature table

**COVID-19-like (2020, wild type)** — in-sample.

| Key | Value | Source | Setting · estimand | Mapping |
|---|---|---|---|---|
| R0 | 2.2 (95% CI 1.4–3.9) | Li Q et al., N Engl J Med 2020;382:1199–1207, doi:10.1056/NEJMoa2001316 | Wuhan, first 425 cases · basic reproduction number | R0 |
| G | 7.5 d (SD 3.4; 95% CI 5.3–19) | Li 2020 (same source) | mean serial interval, used for the generation interval | G |
| I | 5.2 d (95% CI 4.1–7.0) | Li 2020 | mean incubation period | I; P = L = 2.6 |
| θ | 0.44 (95% CI 0.30–0.57, the correction's interval) | He X et al., Nat Med 2020;26:672–675, doi:10.1038/s41591-020-0869-5, with the authors' correction, Nat Med 2020;26:1491–1493, doi:10.1038/s41591-020-1016-z [V] | Guangzhou transmission pairs · share of secondary cases infected before the index case's onset, among symptomatic infector–infectee pairs (the correction's reanalysis keeps it near 44–45%) | θ, taken as the share of *all* transmission, subclinical included (Fraser 2004's definition, which derive() uses): an approximation for this preset, stated; a clinical case's own presymptomatic share is then 0.386, not 0.44 (in-sample) |
| a | 0.20 (95% CI 0.17–0.25) | Buitrago-Garcia D et al., PLoS Med 2020;17:e1003346, doi:10.1371/journal.pmed.1003346 | living systematic review, 2020 version · share of infections that stay asymptomatic | a = stealth |
| IFR | 0.0066 (95% CrI 0.0039–0.0133) | Verity R et al., Lancet Infect Dis 2020;20:669–677, doi:10.1016/S1473-3099(20)30243-7 | mainland China, age-adjusted · infection fatality ratio | fc = IFR/IHR |
| IHR | 0.029 (95% CrI 0.017–0.048) | Salje H et al., Science 2020;369:208–211, doi:10.1126/science.abc3517 (PMC7223792) | France · probability of hospitalisation given infection, the published version (the preprint's 2.6%, 1.4–4.4%, is not used: a transcription fix made at review, listed in A35) | hs = IHR/(1 − a) |
| OD | 17.8 d (95% CrI 16.9–19.2) | Verity 2020 | mean onset to death | Dh = OD − D |
| at-risk share | 1 | — | everyone mixes | R = 0 |

**2009 H1N1-like** — in-sample.

| Key | Value | Source | Setting · estimand | Mapping |
|---|---|---|---|---|
| R0 | 1.5 (three analyses 1.4–1.6; midpoint, rule 2) | Fraser C et al., Science 2009;324:1557–1561, doi:10.1126/science.1176062 | Mexico, early 2009 · basic reproduction number. Partly fitted to exported cases: in-sample and partly circular | R0 |
| G | 1.91 d [V] | Fraser 2009 (same source) | the La Gloria serial interval (1.91 d, 1.3–2.7, by secondary sources), tied in the paper to that analysis's R rather than to the three-analysis midpoint: a mixed pairing, kept and recorded (with I from Lessler it gives D = 0.85 d; report row `pathogen.nh.h1n1Stages`, B.1) | G |
| I | 1.4 d (95% CI 1.0–1.8) | Lessler J et al., N Engl J Med 2009;361:2628–2636 [V] | New York City school outbreak · median incubation period (rule 2) | I; P = L = 0.7 |
| θ | 0.40 (range 0.3–0.5; midpoint) [V] | Fraser C et al., Proc Natl Acad Sci USA 2004;101:6146–6151, doi:10.1073/pnas.0307506101 | pandemic influenza · plausible range of the share of transmission before symptoms (not specific to 2009) | θ |
| a | 0.331 (66.9% symptomatic) [V] | Carrat F et al., Am J Epidemiol 2008;167:775–785 [V] | pooled volunteer-challenge studies, influenza A · share of infections without symptoms | a = stealth |
| IFR | 3.16 × 10⁻⁵ (1 to 10 per 100,000; geometric midpoint) | Wong JY et al., Epidemiology 2013;24:830–841 [V] | systematic review of 2009 H1N1 severity · deaths per infection | fc = IFR/IHR |
| IHR | 0.0064 (0.47–0.87% at ages 5–59; geometric midpoint) [V] | Wu JT et al., Clin Infect Dis 2010;51:1184–1191 [V] | Hong Kong serosurvey, where admission was liberal · hospitalisations per infection (R-E confirms the denominator). Mixed with Wong's all-age IFR it gives a hospital fatality of 0.49%, against about 11% among hospitalised or fatal California cases (Louie 2009): report row `pathogen.nh.h1n1HospFatality`, B.1 | hs = IHR/(1 − a) |
| OD | 12 d | Louie JK et al., JAMA 2009;302:1896–1902 [V] | California, fatal cases · median onset to death (rule 2) | Dh = OD − D |
| at-risk share | 1 | — | everyone mixes (no prior immunity: B.1) | R = 0 |

**SARS-like (2003)** — a held-out preset: within-setting natural-history sources only.

| Key | Value | Source | Setting · estimand | Mapping |
|---|---|---|---|---|
| R0 | 2.9 (range 2.2–3.6; midpoint, rule 2; fixed: the abstract's "about three" is a rounded statement, not an estimate) [V] | Lipsitch M et al., Science 2003;300:1966–1970 [V] | Singapore · reproduction number from the local epidemic | R0 |
| G | 8.4 d (SD 3.8) | Lipsitch 2003 (same source) | Singapore · mean serial interval | G |
| I | 6.4 d (95% CI 5.2–7.7) | Donnelly CA et al., Lancet 2003;361:1761–1766 [V] | Hong Kong · mean incubation period | I; P = L = 3.2 |
| θ | 0.055 (an upper bound of 0.11 halved, rule 2) [V] | Fraser 2004 | SARS · share of transmission before symptoms | θ |
| a | 0 (rule 2's subclinical-share rule: "rare") [V] | Leung GM et al., Epidemiol Infect 2006;134:211–221 [V] | Hong Kong serosurveys · subclinical infection rare; if the source states a share of seropositive people without symptoms among all seropositive people, that share replaces 0 by the rule, nothing else does | a = stealth |
| IFR | 0.17 [V] | Leung GM et al., Ann Intern Med 2004;141:662–673 [V] | all 1,755 Hong Kong patients · case fatality ratio × (1 − a) | fc = IFR/IHR |
| IHR | 1.0 (assumption: every clinical case admitted) | Donnelly 2003 (patients were admitted) | hs = 1, stated | hs = 1 |
| OD | 35.9 d [V] | Donnelly 2003 | the time to death (R-E confirms whether from onset or from admission; from admission, OD = the source's mean onset-to-admission + the stated value) | Dh = OD − D |
| at-risk share | 1 | — | everyone mixes | R = 0 |

**mpox-like (2022, clade IIb)** — a held-out preset: within-setting natural-history sources only.

| Key | Value | Source | Setting · estimand | Mapping |
|---|---|---|---|---|
| R0 | 2.43 (95% CrI 1.82–3.26) | Guzzetta G et al., Emerg Infect Dis 2022;28:2078–2081 [V] | Italy · net reproduction number in the first week of June 2022, early in the outbreak, among men who have sex with men | used as R0 within the at-risk group (an approximation, stated) |
| G | 12.5 d (95% CrI 7.5–17.3) | Guzzetta 2022 (same source) | mean generation time, estimated assuming no presymptomatic transmission (θ = 0); paired with Ward's θ by J32 (a), an inconsistency recorded here and in B.1 | G |
| I | 9.1 d (95% CrI 6.5–10.9) | Guzzetta 2022 (same source) | mean incubation period | I; P = L = 4.55 |
| θ | 0.53 (95% CI 0.43–0.62) [V] | Ward T et al., BMJ 2022;379:e073153, doi:10.1136/bmj-2022-073153 | UK contact tracing · share of transmission before symptom onset: the figure stated in the abstract (rule 2's tie-break decides the model); it rests on the authors' independence assumption | θ (J32 (a); under J32 (b), 0) |
| a | 0 (no within-setting estimate; assumption) | — | stated | a = stealth |
| IFR | 0.0013 (1.3 deaths per 1,000 cases) [V] | Riser AP et al., MMWR 2023;72:404–410 [V] | United States · deaths per case × (1 − a) | fc = IFR/IHR |
| IHR | 0.10 (20 of 197 admitted) [V] | Patel A et al., BMJ 2022;378:e072410 [V] | London case series · admissions per case × (1 − a) | hs = IHR/(1 − a) |
| OD | 30 d [V] | Riser 2023 | median onset to death among deaths (if the source gives none: OD = D + the IHR source's median stay) | Dh = OD − D |
| at-risk share | 0.013 = 0.5 × 0.026 [V: checked by the finaliser against a fetch summary; R-E confirms against the table] | Mercer CH et al., Lancet 2013;382:1781–1794, doi:10.1016/S0140-6736(13)62035-8 (Natsal-3) | Britain, 2010–2012 (pre-2022) · Table 2, "At least one male sexual partner in past 5 years", men aged 16–74: 2.6% (95% CI 2.1–3.0%) (J18) | R = (1 − share)·pop; 0.5 × the men's share treats every man as aged 16–74 (a simplification, stated) |

Notes:
- **The DOIs and page ranges marked [V]** are given from memory or a search summary and are verified by R-E with the
  values.
- **Contamination.** Reading Riser 2023, Patel 2022, Ward 2022 and Guzzetta 2022 exposes facts about the 2022 outbreak
  (case counts in one country, an early travel link), and reading Lipsitch 2003, Donnelly 2003 and the Leung papers
  exposes 2003 case series. None is an arrival date or a country list, and every read is logged (§2.6). The values that
  can affect a held-out arrival row are R0, G, I, θ, a and the at-risk share directly, and IHR, IFR and OD slightly:
  the mixing pool N excludes H and X (§3.5), so they change the force of infection a little; their main effect is on
  deaths and hospital load, which no held-out row reads. The awareness rule (J12) and the fear constants reach the
  primary rows too (§5.7). The spec's and README's copies of this note say the same.
- **mpox at-risk.** Applying Guzzetta's R inside a homogeneous at-risk group of 1.3% of every country is the model's
  simplification, not a claim about who was infected (B.1). Homogeneous mixing inside the group makes a run's totals
  reflect that simplification, not a real outbreak's size (a trainer would rightly question them): the page shows a
  preset caveat that states no held-out fact (§6.1), and R-T walks through the preset after the measurement (§10,
  step 9). No final size of a held-out preset is computed or printed before the measurement (EF-18).
- **mpox G and θ.** Guzzetta's G assumes θ = 0 and Ward's θ is 0.53; J32 decides the pairing, and the inconsistency
  (ε = 1.79 under J32 (a)) is recorded in `data/pathogens.json`'s admissibility note and B.1.

### 2.3 Derived values (derive() applied by the planner; arithmetic only, no simulation)

derive() (§3.4) gives these, which the code must reproduce to 1e-12 (P11-D2). Early growth, doubling and final size are
shown only for the in-sample presets; for the held-out presets the tests assert invariants and print nothing (EF-18).

| Preset | L = P | D | ε | β (per day) | hs | fc | Dh | CFR · PSI · pre-selected orders | nSub |
|---|---|---|---|---|---|---|---|---|---|
| COVID-19-like | 2.6 | 4.107 | 0.9929 | 0.3750 | 0.03625 | 0.2276 | 13.69 | 0.83% · 3 · Late | 8 |
| 2009 H1N1-like | 0.7 | 0.850 | 0.5416 | 1.583 | 0.009567 | 0.004938 | 11.15 | 0.0047% · 1 · Never | 8 |
| SARS-like | 3.2 | 2.116 | 0.03849 | 1.295 | 1 | 0.17 | 33.78 | 17% · 5 · On the count | 8 |
| mpox-like (J32 (a)) | 4.55 | 7.234 | 1.793 | 0.1579 | 0.10 | 0.013 | 22.77 | 0.13% · 2 · Never (close contact, J8) | 8 |

Under J32 (b) the mpox-like row would be D 3.4, ε 0, β 0.7147, Dh 26.6, nSub 8. The COVID-like hs and fc follow Salje's
published IHR (0.029; `p11/finaliser/arith.cjs`); the PSI category is unchanged.

In-sample presets, with fear, responses and travel off, everyone susceptible:

| Preset | Early growth r (Euler–Lotka of the stage chain) | Doubling | Final size z = 1 − e^(−R0·z) | Source doubling | Subclinical relative infectiousness εP/(εP + D) |
|---|---|---|---|---|---|
| COVID-19-like | 0.1279 per day | 5.42 d | 0.8437 | 7.4 d (Li 2020) | 0.386 (Buitrago-Garcia 2020: 0.35) |
| 2009 H1N1-like | 0.2323 per day | 2.98 d | 0.5828 | — | 0.308 |

These are the targets of the kernel checks K1–K2 (§5.2). The gaps from the sources (doubling, relative infectiousness)
are report rows, not targets. The last column is also a clinical case's own presymptomatic share (0.386 against He
2020's 0.44 among symptomatic pairs; the θ row's stated approximation).

### 2.4 Response-side constants (fixed here; never tuned)

| Constant | Value | Source or status |
|---|---|---|
| `ORDER_SCALE` | π_full/(0.4 × 0.75) = 2.2501, with π_full = 1 − (0.67/2.90)/(θ + (1 − θ)(1 − qZ_FRA)) = 0.6750 | Salje 2020 (R 2.90 → 0.67 under France's lockdown, the whole stack's cut); France's `gov` 0.75 and `health` 0.85 from ZDATA; the COVID-like θ and D; `ISO_DELAY`; tracing saturated, fear below π (J7). Re-evaluated by the same formula if the table commit changes θ, I or G. In-sample, circular for COVID rows |
| `ORDER_CAP` | 0.9 | design value, a bound: reached only at `gov` ≥ 0.99994 under a full order (M2 tests it at a hand-set `gov` of 1) |
| `ISO_DELAY` | 2.7 d | Bi Q et al., Lancet Infect Dis 2020;20:911–919 [V]: Shenzhen; derived as the all-case mean onset-to-isolation delay (4.6 d) less the 1.9 d by which contact tracing shortened it |
| `ORDER_LEVELS` | Never ∞ · Late 10 · On the count 1 · Early 0.1 (× `K.LOCK_Z`) | design values (J8) |
| `PSI_CFR` | 0.001, 0.005, 0.01, 0.02 | CDC 2007 Pandemic Severity Index category bounds (J8); used for respiratory presets and custom diseases; the mapping to orders is a design choice (the index is superseded pandemic-influenza guidance) |
| `ROUTE_PRESELECT` | close-contact preset → Never | design value with its stated reason (J8; mpox-like) |
| `LIFT_FRAC`, `LIFT_DAYS` | 0.25, 21 | design values (J9) |
| `PG_CLEAR_DAYS` | 28 | a COVID-derived design value applied to every disease: WHO's rule of twice the maximum incubation, with COVID's 14 days (J16) |
| `CONTAINED_FRAC` | 0.01 | design value: the outcome "Contained" when people ever infected are ≤ 1% of W0 (§3.11) |
| `maxDays` | 730 | the zombie default, unchanged, through `clampParams` (`src/sim.js:656`, `:737-738`); the hidden hook as in zombie mode |
| `DEFAULT_PARAMS.orders` | 2 (On the count) | `clamp`'s default for a caller that passes none; the page uses the preset's pre-selection (COVID-like: Late) on entering pathogen mode (J8) |

Reused unchanged from `CONSTANTS` (`src/sim.js:515-577`): `THETA0`, `PREP_WEIGHT`, `PREP_DAYS`, `GLOBAL_ALERT_DELAY`,
`KAPPA_MAX`, `CAP_COEF`, `LOCK_Z`, `LOCK_RESP_MULT`, the fear, fatigue and trust constants, the cordon constants,
`ANN_MEAN`, `LEAK_BASE`, `COVERUP_DAYS`, `IMPORT_P`, `IMPORT_PRE`, `DISC_ENTER`, `DISC_EXIT`, the travel and region
constants, and the 13 reporting constants copied from the observer in package 9.

### 2.5 Comparators for the report rows (read only for §5.6; never targets)
- COVID-19 reporting: Bergeri I et al., PLoS Med 2022;19:e1004107 [V] (seroprevalence against reported cases); Msemburi W
  et al., Nature 2023;613:130–137 [V] (excess against reported deaths). Both are among `src/official.js`'s own anchors,
  so these rows are in-sample.
- 2009 H1N1: Reed C et al., Emerg Infect Dis 2009;15:2004–2007 [V] (US infections per reported case 79, 47–148); Dawood FS et
  al., Lancet Infect Dis 2012;12:687–695 [V] (about 284,500 deaths against 18,449 confirmed); Simonsen L et al., PLoS Med
  2013;10:e1001558 (about ten times WHO's count); Van Kerkhove MD et al., Influenza Other Respir Viruses 2013;7:872–886
  (cumulative incidence 24%, 20–27%).
- Entry screening: Gostic K et al., eLife 2020;9:e55570 [V].
- Natural history: Buitrago-Garcia 2020 (relative transmission of asymptomatic cases 0.35); the sources' doubling times.

### 2.6 Admissibility and exposure
- **Barred as sources of any value** (they were fitted to, validated on or tabulate the international spread, the world
  totals or the countries reached of SARS 2003 or mpox 2022): Hufnagel L et al. PNAS 2004; Colizza V et al. BMC Med 2007;
  Brockmann D & Helbing D, Science 2013; WHO's summary table of probable SARS cases (the held-out source); the WHO and Our
  World in Data mpox series; Laurenson-Schafer H et al. 2023; Endo A et al. Science 2022 for R0 (fitted to the global
  outbreak size); Thornhill JP et al. NEJM 2022 (a 16-country series). No admissible substitute may be looked up in them.
- **Logged reads.** Every read of a 2003 SARS or 2022 mpox source (planner, R-E, any builder or reviewer) is logged with
  the reader, the date, what was read and why, in the exposure entry of its step. The planner's are in §13.2.
- **General knowledge.** Agents carry general knowledge of where SARS and mpox went. The defence is that every value that
  can reach a held-out row is fixed in this plan and the table commit, from a named within-setting source and a
  mechanical rule, before any engine code exists.

### 2.7 What the prototypes showed (scratch engines; in-sample only; no held-out read)

| Finding | Evidence |
|---|---|
| The zombie path stays bit-identical with the mode dispatched on `params.model`, with no hook | reuse T1: 8 stepped runs (4,064 days, 14,640 events) and 8 `runHeadless` identical; zombie runs add no world key (`p11/reuse/out.txt`); epi-faithful and validation-first the same with their variants (`p11/epi-faithful/ident-out.txt`) |
| The unchanged observer reads a pathogen engine exactly | observer truth = engine truth, 0 violations, in every prototype (reuse T2–T3; validation-first C; the UI mapper's mock: 109,843,391 infections, 479,688 deaths). Recovered stored in R gives an 8× silent under-count; a missing `stealth` pins ascertainment at 0.95 |
| Geometric exits keep R0 and the final size | validation-first: COVID growth −1.7%, final size +0.1 point; exponential exits +0.4% and +1.8 points, H1N1 +8.6% and +7.9 points (`vf-pm-out.txt`) |
| Zombie order strength is too weak for a disease | reuse T3: COVID-like with every response on: 56% infected, still spreading on day 730, 199 orders |
| Literature-strength orders, a hospital stage and lifting give 2020-like courses | epi-faithful V0: 17.3% infected, about 196 orders, 65 lifts, 0 violations; orders never: 77.5% (`world-B4.txt`) |
| A mild disease still triggers orders everywhere without the PSI pre-selection | epi-faithful flu V0: 1.45% infected, 157 orders; reuse flu T3: 184 orders |
| Saturating isolation erases Fraser's ordering; delay-based isolation restores it | epi-faithful: 84.1% against 84.4% (saturating); 80.2% against 46.7% (delay-based, 1 day) (`theta-out.txt`) |
| Arrival order is about the same as the zombie instrument's | COVID map ρ 0.795 against 0.798, Δρ −0.003 [−0.022, 0.017]; H1N1 0.716 against 0.712, Δρ +0.004 [−0.026, 0.030] (validation-first, 40 seeds); reuse 0.791 and 0.721 (20 seeds) |
| Herd-immunity depletion trips zombie collapse rules unless guarded | the engine mapper: 9–10 countries FALLEN and 149–177 regions overrun in pathogen runs |

### 2.8 What arrival order can and cannot show (the validation mapper's prototypes, 40 seeds, in-sample)
- **It barely depends on the disease's tempo.** Varying `beta0` from 0.4 to 1.4 and `incubDays` from 1 to 14 moved the
  median arrival day from 18 to 233, while COVID ρ stayed between 0.789 and 0.804 and H1N1 ρ between 0.709 and 0.746.
- **It is mostly the size of air hubs.** COVID seeded in the wrong country scores 0.748–0.790 (true origin 0.798); the
  airport-size baseline scores 0.772. H1N1 from the wrong country scores 0.486–0.684 (true origin 0.712).
- **So:** arrival order cannot validate disease parameters taken from the literature (Brockmann and Helbing make the
  same point). A pathogen held-out measurement mostly re-measures the shared air network. The new information is in the
  paired Δρ against the zombie instrument, the origin skill and the timing rows (§5.5, §5.8). The claim "checked against
  COVID-19, H1N1, SARS and mpox arrival data" is reworded accordingly (J26).

---

## 3. The model

### 3.1 Where it lives
- **One engine file.** Pathogen mode lives in `src/sim.js`: one new block, "pathogen mode (package 11, SPEC §2.14)",
  inserted before the batch section (`src/sim.js:4475`), and the anchored edits of §3.14 on shared code. `PATHOGEN` joins
  the export object (`:4567-4574`).
- **Whole-phase dispatch, not branches in hot loops.** The local phase is replaced outright (`stepLocalP` for
  `stepLocal`, `src/sim.js:2385`), and `explain`, `setParams` and `setOverride` dispatch on their first line. Elsewhere a
  zombie expression is kept verbatim as the else-branch of a ternary on `s._pg`, or a zombie-only rule gains a
  `!s._pg &&` guard. No edit changes a zombie expression's operands or order.
- **No pathogen data file is read at run time.** `data/pathogens.json` is the provenance record; the engine carries the
  values (J19).

### 3.2 `ZSim.PATHOGEN`

```
PATHOGEN.VERSION = "1"
PATHOGEN.PARAM_META        // 15 frozen entries, meta() shape (src/sim.js:618-622): 9 "disease", 5 "response", 1 "scenario" (§3.12)
PATHOGEN.PRESETS           // {covid, h1n1, sars, mpox}: {id, label, blurb, route: "respiratory" | "contact", caveat (or null), sources: [short citations], params: {9 disease keys}}
PATHOGEN.PRESET_ORDER      // ["covid", "h1n1", "sars", "mpox"]
PATHOGEN.DEFAULT_PARAMS    // clamp(COVID-19-like + {surveillance 1, military 1, travelPolicy 1, cordons 0, orders 2, startMonth 3})
PATHOGEN.CONSTANTS         // §2.4, frozen
PATHOGEN.STATUS_LABEL      // ["Untouched","Undetected","Outbreak","Stay at home","Collapsed","Fallen","Cleared","Uninhabited"]
PATHOGEN.derive(params)    // → frozen {L, P, D, eps, beta, hs, fc, Dh, cfr, psi, nSub} (§3.4)
PATHOGEN.check(params)     // → {ok: true} | {ok: false, code, key}; codes: missing, range, gen, ifr, ihr, death
PATHOGEN.clamp(params)     // → frozen params; throws Error("ZSim.PATHOGEN: <code> <key>") when check fails
PATHOGEN.psi(cfr)          // → 1 … 5 (CDC 2007 bounds, §2.4)
PATHOGEN.ordersFor(params) // → {level, reason}: 0 for a preset with route "contact"; else from psi(IFR/(1 − a)) (J8)
PATHOGEN.presetOf(params)  // → preset id, or "custom"
PATHOGEN.encode(scn, world), PATHOGEN.decode(code, world)   // P1 and P2 codes (§3.12)
```

**Keys.** Disease: `R0`, `incubation` (I), `generation` (G), `presym` (θ), `subclinical` (a), `ifr`, `ihr`, `onsetDeath`
(OD), `atRisk`. Response: `surveillance`, `military` (labelled "Public-health capacity"), `travelPolicy`, `cordons`,
`orders`. Scenario: `startMonth`.

**`clamp`**, in order:
1. Every disease key must be present and finite; otherwise it throws (`missing`).
2. Each pathogen key is clamped to its `PARAM_META` range; `orders` defaults to 2 (On the count) and is rounded.
3. The carriers are set, overriding anything the caller passed: `beta0 0.55, incubDays 6, toughness 1, halfLife 365,
   coldTol 1, mobility 0, lethality 0, reanim 0`, and `stealth = subclinical`. Shared code reads these (§3.8, §3.9):
   `mobility 0` keeps Z off land borders and roads, `coldTol 1` makes the cold factor 1, and `halfLife` keeps the
   walker formula finite (`src/sim.js:2972`).
4. `model: "pathogen"` is set and the object goes through `clampParams` (`src/sim.js:727-757`), which clamps the shared
   response keys and the hidden hooks exactly as for zombies and keeps the pathogen keys.
5. `check` runs on the result; an infeasible combination throws (`gen`: G ≤ I; `ifr`: IFR > IHR; `ihr`: IHR > 1 − a;
   `death`: OD − D < 1).

A test (P11-D5) asserts every carrier is finite and in its zombie range, and that the frozen result is shallow (no nested
object), so clones may share it.

### 3.3 Compartments

| Array | Pathogen meaning | Moves between places | Observer reads it as |
|---|---|---|---|
| `_nS` (S) | susceptible, at risk | never | S |
| `_nE1` (E1) | latent: infected, not yet infectious | air, land, sea, roads, domestic air (as the bitten) | part of active |
| `_nE2` (E2) | infectious before symptoms, at weight ε; subclinical people stay here until they recover | as E1 | part of active |
| `_nZ` (Z) | ill: community cases Zc (infectious) plus H | never (`mobility 0`; air and sea move E only) | Z |
| `_pgH` (new, hidden) | hospitalised or severe, inside Z; not infectious | never | (inside Z) |
| `_nC` (C) | 0 | — | dead = C + X |
| `_nX` (X) | deaths | never | dead |
| `_nR` (R) | outside the transmission network, (1 − atRisk) of each node's people, set at creation; constant | never | removed from V |
| `_nQ` (new) | recovered and immune | never | not read |

`_nQ` and `_pgH` are top-level typed arrays over all N nodes, created only in pathogen mode (`src/sim.js:1739`), summed
for split countries in `_sumCountry` (`:2225-2235`) and counted in `_writeRow`'s living people and in `massError`
(§3.14). Recovered people must never be stored in R or X (the UI mapper's prototype: recovered in R gives an 8× silent
under-count of infections).

### 3.4 derive()

From the literature keys (J3):
- `P = L = I/2` (E1 and E2 each exit at rate 2/I).
- `D = (G − I)/(1 − θ)`. With exponential stages the mean generation interval is `I + (1 − θ)·D`, θ being the share of
  transmission before symptoms, subclinical people's included.
- `ε = θ·(1 − a)·D / ((1 − θ)·P)`, so that `εP/(εP + (1 − a)D) = θ`.
- `β = R0 / (εP + (1 − a)·D)`, per day per infectious person, over the at-risk mixing pool.
- `hs = IHR/(1 − a)` (the share of clinical cases that become severe); `fc = IFR/IHR` (the share of the severe who die);
  `Dh = OD − D` (the mean stay in H).
- `cfr = IFR/(1 − a)`; `psi = PATHOGEN.psi(cfr)`.
- `nSub = min(48, max(8, ceil(4 × max(1/L, 1/P, 1/D, 1/Dh, β·max(1, ε)))))`, unless the hidden hook `substeps` is set.

derive() runs once in `createSim` and its frozen result is kept as `s._pgC` (disease keys cannot change mid-run:
`setParams` takes response keys only). The A7 round trip (P11-D3) recomputes `R0 = β(εP + (1 − a)D)`, `θ` and `G` from
the result and requires equality to 1e-12.

### 3.5 The kernel: `stepLocalP` and `poolP`

**Per country i** (inhabited), in index order, as `stepLocal` does (`src/sim.js:2626-2704`):
1. If E1 + E2 + Z = 0: every pool of i is discrete, awareness decays as in `:2656-2660`, and i is skipped.
2. National rates (§3.6): `resp`, the guidance-and-orders cut π, fear φF, the combined cut Bc, the cordon factor, the
   isolation share qZ, the tracing rate κ and the capacity Zcap; then `β_i = β·(1 − Bc)·(1 − CORDON_BETA·cord)`.
3. A one-pool country runs `poolP(i)` on stream `_rng[i]`. A split country runs `poolP` for each region with mass, on
   `_rrng[r]`, with `zO` = the country's community cases at the start of the day less the region's own (as `:2689-2696`),
   then `_sumCountry(i)`.
4. Awareness: `a = onsets/pop0`, then `A += (a − A)/(a ≥ A ? FEAR_RISE : FEAR_MEMORY)` (as `:2701-2702`).

**Per pool k, per sub-step** (dt = 1/nSub; pE = dt·2/I, pD = dt/D, pH = dt/Dh, computed once a day):
- mixing pool `N = S + E1 + E2 + Zc + Q` (H, X and R do not mix);
- tracing `κ_eff = κ/(1 + (Zc + zO)/Zcap)`, `qE = κ_eff/(κ_eff + 2/I)`;
- force of infection `λ = β_i·(ε·(1 − qE)·E2 + (1 − qZ)·Zc)/N`;
- **continuous mode:** infections `fS = S·(1 − e^(−λ·dt))`; `f1 = E1·pE`; `f2 = E2·pE`, of which `a·f2` recover and the
  rest fall ill; `fz = Zc·pD`, of which `hs·fz` enter H and the rest recover; `fh = H·pH`, of which `fc·fh` die and the
  rest recover;
- **discrete mode**, in this draw order on the pool's stream: infections `min(⌊S⌋, Poisson(S·(1 − e^(−λ·dt))))`;
  `Binom(E1, pE)`; `Binom(E2, pE)` then `Binom(·, a)` subclinical; `Binom(Zc, pD)` then `Binom(·, hs)` to H;
  `Binom(H, pH)` then `Binom(·, fc)` deaths;
- day sums: new infections into `_nb`, deaths into `_nd`, onsets (E2 → Zc) into the country's awareness.

**Mode switch** (`DISC_ENTER` 30, `DISC_EXIT` 100, as `:2264`, `:2350-2358`): a pool goes discrete when E1 + E2 + Zc + H
falls below 30, rounding E1, E2, Zc and H in that order with one draw each, the residue going to S (or to Q if S would go
negative); it goes continuous when the mass passes 100 at the start of a day. Z is written back as Zc + H and `_pgH` as H.

### 3.6 Responses inside the kernel (each the zombie structure where one exists)
- **Readiness and response** as zombies: `resp = max(PREP_WEIGHT·r, ramp(detectDay))` (`src/sim.js:2665`); before
  detection and before the global alert, `resp` is 0 and no response acts.
- **Guidance and orders (J7):** `π = min(ORDER_CAP, ORDER_SCALE·(0.15·g·resp + 0.25·g·ramp(_pgLS)))` while the status is
  LOCKDOWN (the order term is 0 otherwise). `_pgLS` is the latest order's start day (J9).
- **Fear (J12):** `φF = FEAR_MAX·F` (no collapse factor: COLLAPSED never occurs); `Bc = max(π, φF)` (`FEAR_OVERLAP` 0).
- **Cordons** as zombies: β × (1 − `CORDON_BETA`·cord); κ × (1 − `CORDON_KAPPA`·cord); `cord` from `stepPolicy`
  (`:2593-2599`).
- **Isolation (J6):** `σ = health·(0.3 + 0.7g)·resp/ISO_DELAY`; `qZ = σ/(σ + 1/D)`. It does not saturate.
- **Tracing (J6):** `κ = KAPPA_MAX·health·(0.3 + 0.7g)·resp·lockM·(1 − 0.7·a)·(1 − CORDON_KAPPA·cord)` with
  `lockM = LOCK_RESP_MULT` under an order (`:2673-2674`); `Zcap = CAP_COEF·pop0·(0.2 + g)·(0.2 + health)·military`
  (`:2676`), `military` being public-health capacity.
- **No crowding, cold or seasonality** (J13, J14).

### 3.7 Government behaviour
Unchanged except where listed. Package 9's own count (`_knowStep`, `src/sim.js:3919-3975`) counts E1 + E2 + Z as active
cases, which in pathogen mode is everyone infected now, H included; package 10's gated sequence (`_denying`,
`_announce`, `_writeRow`) is unchanged.
- **Detection (J10):** hazard `THETA0·(0.15 + health)·(1 + 3r)·surveillance·H` (`:2491`). A country with ill people but
  nobody in H cannot detect its outbreak by itself; imports and the leaks of others still reach it.
- **Denial and leaks:** the planned announcement as today (`:2073-2083`); leak hazard `LEAK_BASE·(1 + log10(1 + H))`
  (`:2487`).
- **Imported-case checks and screening (J11):** unchanged formulas with `stealth = a` (`:3782-3800`).
- **Airports and borders:** unchanged (`:2500-2523`).
- **Orders (J8):** scheduled when `s_ === DETECTED`, `lockAt < 0` and the government's count per head (`_knAct/pop0`, or
  the true Z/`pop0` with `ownFigures` off, never the zombie rule's Z/P: J9) passes `ORDER_LEVELS[orders]·K.LOCK_Z`;
  Never schedules nothing. The declaration
  (`:2533-2540`) is unchanged, including the forced announcement ("an order cannot be hidden") and the land-border seal
  (`:2539`); its text is the pathogen text (§3.11); `_pgLS[i] = day` is recorded.
- **Lifting (J9):** after the order block and before collapse, for a country under an order: if `orders` is Never, the
  order lifts now; else if the count per head is below `LIFT_FRAC` × the threshold, `_pgLow[i]` counts up and the order
  lifts at `LIFT_DAYS`; any day at or above resets it. Lifting sets the status to DETECTED, `lockAt` to −1 and `_pgLow`
  to 0, and emits `lifted` (§3.11). Hot-zone cordons stop with it (they need LOCKDOWN or `lockAt ≥ 0`, `:2597`).
- **Collapse and rebuild** are off (`!s._pg &&` at `:2542`; rebuild needs COLLAPSED). `_govDown` stays 0.
- **Cleared (J16):** after `PG_CLEAR_DAYS` (28) zero sweeps, with package 9's report condition unchanged (`:3815-3816`).
  At clearing `lockAt` resets (`:3819`) and `_pgLow[i]` resets too.
- **The home stay-at-home override (EF-17, pathogen only).** `setOverride(key, {lock})` with "auto", "on" or "off",
  stored in `_ovLock` (a new `Uint8Array`) and in the overrides map entry as `lock`. **On:** while the status is DETECTED,
  the order is scheduled on the next policy pass with no `lockLag`; under an order, it never lifts by the count. **Off:**
  no order is scheduled, and a current order lifts at the next pass (the `lifted` event carries `data.byOrder: true`).
  **Auto:** the standing rules. Text: "{Country}: stay-at-home ordered by decision", "… barred by decision", "… back under
  normal policy". In zombie mode `setOverride` is unchanged and ignores a `lock` field, as today (`:4268`).

### 3.8 Travel
- **What moves:** E1 and E2 only, by every route the bitten use (air `:3125-3500`, land `:3519-3576`, sea `:3585-3631`,
  roads and domestic air `:2963-3095`), with every existing factor (fear `FEAR_AIR`, cordons, closures, screening, border
  classes). Z and H never move: the air and sea loops move E only, land Z moves are multiplied by `mobility` 0 (`:3532`),
  and zombie walkers need `mobility` (`:2995`).
- **No change of stage in transit.** The in-flight and on-road tables are pathogen identity tables with every turning
  probability 0 (`world._pgTurn`, `_pgAir`, `_pgRT`), so E1 lands as E1 and E2 as E2; with p = 0 the existing loops draw
  nothing extra (`binom` returns at once for p ≤ 0, `:480`; `poisson` for λ ≤ 0, `:461`). Tarmac containment is skipped
  (`!s._pg` at `:2923`).
- **Integer travellers come from E2 first** (`:3446`; sea `:3580`). In pathogen mode this sends people who are already
  infectious first; it is kept and stated (B.1).
- **At-risk share:** travellers come from E, which is all at-risk people; the per-person travel rate is the zombie one
  (per head of `pop0`), so at-risk people travel as much as anyone (B.1).

### 3.9 Rules switched off in pathogen mode
Collapse and rebuild (`:2542`); FALLEN (`:3835`); region overrun, region fall and the last free region (`:4015`, `:4016`,
`:4025`); the hiding milestone and the crossover (`:2403`, `:2407`); hiding and breaches, kills, learning, rot, cold,
reanimation, burial and lethality (zombie `_pool`, not called); tarmac containment and zombie-flight notices (no Z flies).
Without these guards herd-immunity depletion marks 9–10 countries FALLEN and 149–177 regions overrun (the engine mapper).
`hideout`, `reemerged`, `learned`, `exodus`, `collapse`, `rebuilt`, `fallen`, `regionFallen`, `lastRegion`,
`crossover`, `hiding` and `zombieFlight` are never emitted (P11-M8).

### 3.10 History, views and `explainP`
- **History keys are unchanged**, with pathogen meanings: `humans` = S + E1 + E2 + R + Q (the living); `bitten` = E1 + E2
  (infected, not yet ill); `zombies` = Z (ill, H included); `dead` = X; `hidden` = ΣR (outside the network); `newBites` =
  new infections; `newDeaths` = deaths. `hist` keeps S, E, Z, D, R per country-day.
- **New, pathogen only**, top-level typed arrays (so `clone`, `src/sim.js:4444-4473`, copies them): `_pgHQ`, `_pgHH`,
  `_pgHV` (world recovered, in H, and ever infected = Σ(pop0 − S − R), per day), and with `hist` on `_pgHistQ` and
  `_pgHistH` (per country-day). Two accessors: `sim.pathogenView(day)` → `{Q, H}` country views or null, and
  `sim.pathogenSeries()` → `{recovered, hospital, everInfected}` copies to today.
- **`outcome.summary`** keeps its keys and gains `pathogen: {everInfected, deaths, peakIll, peakIllDay, peakHospital,
  peakHospitalDay}` in pathogen mode only.
- **`explainP(key)`**, through `explain`'s first line: `{key, day, status, mode: "pathogen", attrs, resp, readiness,
  beta: {base, guidance, orders, fear, cordon, total}, isolation: qZ, tracing: qE, susceptibleShare, Rt, hospital,
  fear: {…}, cordon, announce: {…}, orders: {level, threshold, count, lowDays}, regions}`, with
  `Rt = β_i·(ε(1 − qE)P + (1 − a)(1 − qZ)D)·S/N`. Its π uses the same formula and constants as the kernel, the
  pathogen copy of `:2666` and `:4317`; P11-M10 checks that `explainP` right after a step returns the rates that step used.

### 3.11 Events and their texts
Event types stay those of the zombie engine, plus one new public type, `lifted`. Every text below is chosen by a ternary
on `s._pg` at its emit site, with the zombie text verbatim in the else-branch.

| Type (site) | Zombie text | Pathogen text |
|---|---|---|
| `outbreak` (`:2217`) | "Patient zero: {k} people bitten in {where}" | "First infections: {k} people infected in {where}" |
| `detected`, leak (`:2057`) | "Video of attacks in {X} spreads online; the government admits its outbreak" | "Reports from hospitals in {X} spread online; the government admits its outbreak" |
| `coverup` (`:2081`) | "Officials in {X} deny reports of attacks" | "Officials in {X} deny reports of an unusual illness" |
| `milestone` (`:2401`) | "World zombie count passes {label}" | "People ill worldwide pass {label}" |
| `lockdown` (`:2537`) | "Martial law declared in {X}" | "{X} orders people to stay at home" |
| `lifted` (new) | — | "{X} lifts its stay-at-home order" |
| `cleared` (`:3829`) | "{X} declares itself zombie-free" | "{X} declares its outbreak over" |
| `fear` (`:3858`) | "Streets empty in {X} as fear of the dead spreads" | "Streets empty in {X} as fear of the disease spreads" |
| `outcome` (`:4142-4144`) | "The long night." / "Contained." / "The dead are gone." | "Still spreading. Day {d}." / "Contained. Day {d}." (ever infected ≤ `CONTAINED_FRAC` 0.01 of W0) / "The epidemic is over. Day {d}." |

Every other text that can occur in pathogen mode is already neutral ("Infection lands in …", `:3723-3727`; "Infection
returns to …", `:3736`; "… confirms its first cases …", `:2031`, `:2060`; the global alert, closures and interventions).
P11-T1 scans every event of COVID-like and H1N1-like runs for zombie words. Package 10's fog classification is a
deny-list (`src/app.js:656-657`), so `lifted` is visible in fog and in exercise briefs, which is right: only an announced
government can be under an order (`:2534`).

### 3.12 `PATHOGEN.PARAM_META` and scenario codes

| Key | Group | Label | Unit | Steps (every preset value is a step; P11-D4) |
|---|---|---|---|---|
| `R0` | disease | Basic reproduction number | people | 0.8, 0.9, 1.0, 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.8, 2.0, 2.2, 2.4, 2.43, 2.5, 2.7, 2.9, 3.0, 3.3, 3.6, 4.0, 4.5, 5.0, 6.0 |
| `incubation` | disease | Incubation period | days | 1, 1.4, 2, 2.5, 3, 4, 5, 5.2, 6, 6.4, 7, 8, 9, 9.1, 10, 12, 14, 21 |
| `generation` | disease | Generation interval | days | 1.5, 1.91, 2, 2.5, 3, 4, 5, 6, 7, 7.5, 8, 8.4, 9, 10, 11, 12, 12.5, 14, 16, 18, 21, 25, 30 |
| `presym` | disease | Spread before symptoms | share | 0, 0.055, 0.1, 0.2, 0.3, 0.4, 0.44, 0.5, 0.53, 0.6, 0.7, 0.8 |
| `subclinical` | disease | Infections without symptoms | share | 0, 0.1, 0.2, 0.3, 0.331, 0.4, 0.5, 0.6, 0.7, 0.8 |
| `ifr` | disease | Deaths per infection | share | 0, 3.16e-5, 1e-4, 3e-4, 0.001, 0.0013, 0.003, 0.0066, 0.01, 0.03, 0.1, 0.17, 0.3, 0.5 |
| `ihr` | disease | Severe or hospitalised per infection | share | 0.001, 0.003, 0.0064, 0.01, 0.026, 0.029, 0.05, 0.1, 0.2, 0.5, 1 |
| `onsetDeath` | disease | Symptom onset to death | days | 5, 7, 10, 12, 14, 17.8, 21, 25, 30, 35.9, 45, 60 |
| `atRisk` | disease | Share of people at risk | share | 0.001, 0.003, 0.005, 0.01, 0.013, 0.02, 0.05, 0.1, 0.2, 0.5, 1 |
| `surveillance` | response | Surveillance | × | as zombie (`src/sim.js:633`) |
| `military` | response | Public-health capacity | × | as zombie (`:634`) |
| `travelPolicy` | response | Travel policy | level | as zombie (`:635`) |
| `cordons` | response | Internal cordons | level | as zombie (`:636`) |
| `orders` | response | Stay-at-home orders | level | 0, 1, 2, 3: Never, Late, On the count, Early |
| `startMonth` | scenario | Start month | month | as zombie (`:637`) |

A transcription fix at the table commit (J19) adds its value to the grid. Help texts are written by P with R-E's review;
each disease help names the estimand in plain words ("the average time from infection to the first symptoms").

**Codes.** `P1-{ISO3}-{seed36}-{15 digits}` for the default region and `P2-{ISO3}-{seed36}-{15 digits}-{r36}{cc}` for
another region, built exactly as Z2 and Z3 (`src/sim.js:4504-4527`: base-36 nearest-step digits in `PARAM_META` order,
`regionCheck`). `PATHOGEN.decode` refuses anything else, including Z codes, and `ZSim.decode` refuses P codes (`:4538`).
A decoded P code must pass `check`; one that does not (an infeasible step combination typed by hand) decodes to null.

### 3.13 The observer contract (what `src/official.js` reads, with pathogen meanings)
`src/official.js` reads only the members listed at its lines 10–16 (the UI mapper checked each against the code):
- `sim.day`, `seed`, `params.stealth` (= a, a number in [0, 1]), `params.surveillance` (> 0), `params.maxDays`,
  `_govDown` (all 0), `outcome.day`, `endedAt.day`;
- `state` S, E1, E2, Z, C (0), X, R; statuses and flags with ZSim's codes; `firstDay`, `detectDay`, `announceDay`,
  `fallDay` (−1);
- `hist` S, E (E1 + E2), Z, D, R and status, or null;
- the world from `ZSim.createWorld`.

Its truth is then exact: **V** = running max of pop0 − S − R = people ever infected in the country; **Dt** = running max
of C + X = deaths; **A** = E1 + E2 + Z = people infected now (`src/official.js:228-231`). Only infected people travel, so
S changes only by local infection. Its published figures are cases, deaths and active cases; it never publishes
recoveries, tests or hospital figures (B.1). `world.fallen`, `fallenRule` and the frozen count are always 0 and the page
hides them. P11-O tests the contract (§9).

### 3.14 The edit manifest on shared code (P11-S pins exactly this list)

| # | Where | Edit |
|---|---|---|
| 1 | `createSim`, `:1731` | `s.params = params && params.model === "pathogen" ? PATHOGEN.clamp(params) : clampParams(params);` |
| 2 | after `:1738` | `if (s.params.model === "pathogen") s._pg = 1;` The default lives in the pathogen block, at module level so it runs at load: `Object.defineProperty(Sim.prototype, "_pg", {value: 0, writable: true});` (not enumerable; a zombie simulation gets no own `_pg`, J1) |
| 3 | after `:1739` | `if (s._pg) pgAlloc(s, world, opts);` (`_nQ`, `_pgH`, `_pgLS`, `_pgLow`, `_ovLock`, `_pgC`, the history arrays of §3.10) |
| 4 | after `:1742` | `if (s._pg) pgAtRisk(s);` (moves (1 − atRisk) of each node's S into R) |
| 5 | `:1784-1785` | `s._tp = s._pg ? pgTurn(world) : turnProbs(…)`; `s._air = s._pg ? pgAir(world) : airData(…)` |
| 6 | `_sumCountry`, after `:2234` | `if (this._pg) pgSumCountry(this, i, r0, r1);` (Q and H) |
| 7 | `_stepOne`, `:2385` | `if (this._pg) stepLocalP(this, P, day); else stepLocal(this, P, day);` |
| 8 | `:2401` | milestone text ternary |
| 9 | `:2403`, `:2407` | `!this._pg &&` guards (hiding, crossover) |
| 10 | `:2487` | `1 + Math.log10(1 + (s._pg ? s._pgH[i] : Z[i]))` |
| 11 | `:2491` | `const haz = s._pg ? <pathogen hazard> : <zombie expression verbatim>;` |
| 12 | `:2529` | `(s._pg ? pgWantsOrder(s, P, i, kOn, knAct, pop0) : (kOn ? knAct[i] / pop0[i] > K.LOCK_Z : zp > K.LOCK_Z))` (the pathogen count is `knAct/pop0`, or Z/`pop0` with `ownFigures` off: J9), and `lockAt[i] = day + (s._pg && s._ovLock[i] === 1 ? 0 : w.lockLag[i])` at `:2530` |
| 13 | after `:2536`; `:2537` | `if (s._pg) s._pgLS[i] = day;`; lockdown text ternary |
| 14 | before `:2541` | `if (s._pg && s_ === LOCKDOWN) s_ = pgLift(s, P, i, day, kOn, knAct, pop0);` |
| 15 | `:2542` | `!s._pg &&` guard (collapse) |
| 16 | `:2923` | `if (respOn && !down && !s._pg) {` (tarmac) |
| 17 | `:2973` | `const rt = s._pg ? pgRegionTurn(w) : regionTurn(w, P.incubDays), …` |
| 18 | `:2057`, `:2081`, `:2217` | leak, coverup and outbreak text ternaries |
| 19 | `:3815`; `:3819` | `(s._pg ? PGK.PG_CLEAR_DAYS : K.CLEAR_DAYS)`; `if (s._pg) s._pgLow[i] = 0;` |
| 20 | `:3829`, `:3858` | cleared and fear text ternaries |
| 21 | `:3835` | `!s._pg &&` guard (FALLEN) |
| 22 | `:4015`, `:4016`, `:4025` | `!this._pg &&` guards (region overrun, fall, last region) |
| 23 | `_writeRow`, `:4054`; before `:4092` | `if (this._pg) hum += this._nQ[i];`; `if (this._pg) pgWriteRow(this, d);` |
| 24 | `_finish`, `:4142-4144`; before `:4139` | outcome text ternary; `if (this._pg) summary.pathogen = pgSummary(this, sums);` |
| 25 | `massError`, `:4417`, `:4420` | `if (this._pg) sum += this._nQ[i];` and the same for region nodes |
| 26 | `regionError`, before `:4441` | `if (this._pg) err += pgRegionError(this);` (Q and H) |
| 27 | first lines of `setParams` (`:4219`), `setOverride` (`:4263`), `explain` (`:4290`) | `if (this._pg) return pgSetParams(this, partial);` and the like |
| 28 | the export, `:4568-4573` | `PATHOGEN` added |

Line numbers are those of `97033d5`. E may move a guard by a line when the code needs it; any edit not in this table, or
any change to a zombie operand, is a P11-S failure. If P11-0b's stop (§11.2) turns an affected function's edits into a
whole-function dispatch, this manifest and P11-S's frozen text change accordingly: the amendment is recorded in A35 and
re-reviewed by R-O before G1 passes. `pgSetParams` accepts `PATHOGEN.PARAM_META`'s response keys only
(so `orders` changes mid-run, with an `intervention` dispatch "Stay-at-home orders: {level}"), clamps through
`PATHOGEN.clamp`, and cancels pending closures on a lower travel policy exactly as `:4231` does.

---

## 4. Determinism and identity

| Layer | Proof |
|---|---|
| **L0a zombie path** | **P11-0** (a child process under `--no-maglev-escape-analysis` that states its flags on its first line, as P5-1's does, `test/identity.test.mjs:16-26`; and under `tools/heldout-guard.mjs`): for each zombie preset × `076`, `356`, `566` × seeds 1–2, `src/sim.js` against `tools/baseline-v8/sim.js` gives the same outcome, flight lists every day, events and their data, every `history` and `hist` array, every top-level typed array (all six random-stream states included), behaviour, `explain` for three countries and `massError`; plus 8 `runHeadless` calls. No params carry `model`, and no hook is passed. A zombie simulation's `Object.keys` equals v8's on day 0, after stepping and after a clone, and has no `_pg` own key; a pathogen clone keeps its own `_pg` 1. |
| **L0b identity acceptance** | `tools/identity.mjs --a tools/baseline-v8/sim.js`, F + 600 × meta-seeds 1 and 2, with and without `--observer src/official.js`: identical. The tool's first lines report that no scenario's params carry `model`. With the observer, any own member a zombie simulation or world added would fail (`tools/identity.mjs:268`, `:396`; `FOG_ADDED` empty), which J1's prototype default prevents. |
| **L0c statics** | **P11-1:** `ZSim.VERSION` "5"; `DEFAULT_PARAMS`, `PARAM_META`, `PRESETS`, `PRESET_ORDER`, `CONSTANTS`, `DEMO`, `STATUS_LABEL`, `FLAG`, `VIA` and `_internal` deep-equal v8's; `Object.keys(ZSim)` is v8's plus `PATHOGEN`; `P11_ADDED` is exactly `["PATHOGEN"]`. |
| **L0d edit manifest** | **P11-S:** a line diff of `src/sim.js` against `tools/baseline-v8/sim.js`, outside the marked pathogen block, consists exactly of §3.14's edits (old and new text frozen in the test). |
| **L0e one world, two modes** | **P11-D4:** on one world, a COVID-like run of 200 days and then the four zombie presets × 2 seeds give zombie results identical to the same runs on a fresh world; the zombie caches (`_turnCache`, `_airData`, `_rTurnCache`) gain no entry from pathogen runs; the cold-table entry for `coldTol` 1 (shared, `src/sim.js:2117-2118`) equals a fresh world's rows bit for bit. Also alternating `createSim` calls of both modes on one world. |
| **L0f existing tests** | P5-1 (v6, `--hook ownFigures=false`), P9-0 and P9-1 (v7), P6-1I and P4-0 pass with `P11_ADDED` in the identity tool. P6-0 (`test/official.test.mjs:119-126`) pins v8's bytes and is expected to fail until the freeze re-points it to `tools/baseline-v9/` (step 7). |
| **L1 pathogen determinism** | **P11-C:** the same seed twice; a clone on day 120 continued (with `_nQ`, `_pgH`, `_pgLS`, `_pgLow`, `_ovLock` and the history arrays); `runHeadless` against `createSim` with `step(1)`; `setParams({orders})` and `setOverride({lock})` mid-run, replayed; P1 and P2 codes round-trip. **P11-X2** replays pathogen exercises (§6.7). |

- **Randomness.** Zombie mode: no new stream, no new draw (P11-0 compares every stream state). Pathogen mode: the kernel
  draws on `_rng[i]` and `_rrng[r]` only in discrete pools, in §3.5's fixed order; travel draws as for zombies; no
  `Math.random`.
- **The V8 flag.** P11-0 compares engines, so it runs flagged (A24). Every other test keeps V8's defaults. The ternaries
  add branches to `stepPolicy`, `stepSweep` and `_writeRow`, the A24 fault's territory, so P11-0b repeats P11-0's
  Shambler and Lurker runs in-process at V8's defaults: if it differs only at the defaults, the fault has reached the
  shipped engine, which is stop-and-report, never masked with the flag.
- **The identity tool** gains `P11_ADDED` next to `P9_ADDED` (`tools/identity.mjs:178`), exempting the static member
  `PATHOGEN` from the ZSim member comparison (`:192`); `FOG_ADDED` stays empty (`:703`). Its default `--a` stays v6.
- **Across browsers** exactness holds on the same browser engine only, as package 10's D24 states (`SPEC.md:842`).

---

## 5. Validation protocol

### 5.1 Frozen before measuring
Fixed by this plan and the table commit, before any engine code: §2.2's values (after R-E's transcription), derive(),
§2.4's constants, every row definition below with its seeds, sets, origins, months and t0s, the pass line (J23), the
design-check bands (§5.4) and the expectations (§5.5, §5.6, §5.9). After the table commit nothing in this list changes in
package 11. The only engine changes after G1 are bug fixes; each is listed in A35 with the gate re-run.

**The responses-on rows' settings, registered now.** Every `firstReport` row (in-sample §5.5 and held-out §5.8) and the
SARS reporting row run with responses on at the orders level `PATHOGEN.ordersFor(preset)`, the level the page
pre-selects: COVID-like Late, H1N1-like Never, SARS-like On the count, mpox-like Never. Every other lever is the zombie
instrument's own responses-on setting, unchanged; `ownFigures` stays at its default (on). No other level is run for
these rows.

**Which values are authoritative.** C's step-4 values (§5.10) are measured before X, P and any later engine bug fix.
At the freeze (step 7) C re-runs §5.10 on the final engine; those frozen-engine values are the ones J23's verdict, the
README, A35 and the `src/sim.js` header record use, and any difference from step 4's is reported. The measurement (step
8) recomputes the in-sample pathogen rows on the frozen engine; they must equal step 7's (the wrapper prints only
"identical" or "different" per id), and a difference is reported as a determinism fault.

### 5.2 L1: implementation checks (targets; isolated pools; COVID-like and H1N1-like only)
Setting: China (`156`) as one pool (travel, `intl`, regions and responses off; fear off through a hidden pathogen-only
test hook `fear: false`), 1,000 seeded, continuous mode, maxDays 2,000.

| Id | Check | Target |
|---|---|---|
| K1 | early growth: the log-linear slope of ever-infected between 10⁴ and 1% of the pool | within ±5% of §2.3's r (0.1279; 0.2323) |
| K2 | final size | within ±1 point of 0.8437 and 0.5828 |
| K3, K4 | deaths per infection; H entries per infection | within ±2% (relative) of IFR and IHR |
| K5 | mean death day − mean onset day | within ±5% of D + Dh = OD |
| K6 | `massError()` every day; `regionError()` with regions on (India) | ≤ 1e-12 |
| K7 (A6) | r and final size at nSub against 2·nSub (the `substeps` hook) | within 1% (relative) and 0.5 point |
| K8 | a small discrete pool (Iceland, 10 seeded) | integer compartments, none negative, mass exact |
| K9 | a synthetic at-risk disease (share 0.02, R0 2.0; not a preset) | attack inside the at-risk group within ±1 point of z(2.0); R constant; the observer's V equals infections |

For the SARS-like and mpox-like presets the tests assert invariants only (derive feasibility and round trip, finite
carriers, `massError` ≤ 1e-12 on a 100-day isolated-pool run, no NaN) and print nothing (EF-18). Because node's test
runner prints the values of a failing comparison, these tests use only `assert.ok(condition, "label")` with labels that
carry no value, never `assert.equal` or `deepEqual` on a held-out preset's quantities.

### 5.3 L3: mechanism tests (synthetic diseases and hand-set clones; never a held-out preset)

| Id | Mechanism | Pass condition |
|---|---|---|
| M1 | Fraser's ordering (J6) | two synthetic diseases with R0 2.5, I 5, G 8, a 0 and θ 0.05 or 0.45, on one pool with responses at full strength (hand-set detection, health 1, g 1): the post-onset disease has the lower Rt and the lower final attack under isolation; and qZ equals σ/(σ + 1/D) |
| M2 | order strength (J7) | France (`gov` 0.75, `health` 0.85) on a hand-set clone with `resp` 1, a fully ramped order, S/N = 1, fear below π and tracing saturated (qE = 0): `explainP`'s π is 0.6750 and its Rt/R0 = (1 − π)(θ + (1 − θ)(1 − qZ)) equals 0.67/2.90 = 0.2310 to 1e-9; with `gov` hand-set to 1 the cut is capped at 0.9 |
| M3 | lifting (J9) | a hand-set count below a quarter of the threshold lifts on the 21st day (not the 20th); status DETECTED, `lockAt` −1, one `lifted` event; a later order ramps from its own `_pgLS`; hot-zone cordons stop |
| M4 | the orders lever (J8) | Never gives no `lockdown` event; on a fixed COVID-like scenario (China, seed 1) the origin's order day is Early ≤ On the count ≤ Late; `setParams({orders})` acts at the next policy pass; Never under an order lifts at the next pass |
| M5 | clearing (J16) | 28 zero sweeps in pathogen mode, 14 in zombie mode |
| M6 | H and travel | X rises only as H falls; no Z or H crosses a border or flies; an E1 traveller lands as E1 |
| M7 | detection reads H (J10) | a hand-set country with Zc > 0 and H = 0 has hazard 0; it detects once H > 0; the leak hazard reads H |
| M8 | rules off (§3.9) | in COVID-like and H1N1-like world runs, responses on and off: no FALLEN or COLLAPSED status, no region overrun or fall, none of the never-emitted types, no outcome `fell` |
| M9 | the home override (EF-17) | "on" orders at the next pass with no `lockLag` and blocks lifting by the count; "off" blocks orders and lifts the current one (`byOrder`); "auto" restores the standing rules; in zombie mode a `lock` field is ignored as today |
| M10 | `explainP` parity | the kernel and `explainP` call one rate function; on a hand-set clone, one sub-step's infections equal λ·S·dt computed from `explainP`'s fields to 1e-9 |

### 5.4 The design check (the judge's prototype of the combined design; on E's build, before the freeze)
In-sample world runs only, responses on, standard levers (travel policy Measured, cordons Off, surveillance 1,
public-health capacity 1), `ownFigures` on, 730 days, under the guard. Bands registered now; report-only except the rows
marked "bug".

| Id | Run | Band |
|---|---|---|
| DC-1 | COVID-like from China (Hubei, the default region), orders On the count, seeds 1–4 | ≥ 150 of 202 countries order people to stay at home; ≥ 1 lift a run; observer violations 0 (bug); `massError` ≤ 1e-12 (bug) |
| DC-2 | as DC-1 at the PSI pre-selection (Late) | reported: orders, lifts, attack rate, deaths |
| DC-3 | H1N1-like from Mexico (Veracruz) at the PSI pre-selection (Never), seeds 1–4 | 0 orders by construction (the judge's ≤ 10; any order is a bug) |
| DC-4 | H1N1-like from Mexico, orders On the count | reported: orders and attack (the cost of over-reaction) |
| DC-5 | COVID-like from China, orders Never against On the count, seeds 1–4 | the attack rate with orders is lower in every seed |
| DC-6 | DC-1's runs | reported: the origin's detection, announcement and order days; the world attack rate (expected 10–60%); the reported share of cases and deaths; countries reached by days 60, 120 and 180; and France's `explainP` Rt/R0 under guidance and isolation before its order (predicted 0.531 × S/N with tracing saturated, J7: far stronger than France before its 2020 lockdown, a stated limit) |

A band missed (not a bug row) is reported to the orchestrator with the rows; its conservative resolution is §11's: no
constant is changed, and the miss is recorded as a known limit.

### 5.5 L4: in-sample arrival rows (COVID and H1N1; metric `pathogen`, `--only pathogen`, not in the default list)
**The instrument.** Every fixed element is the zombie instrument's, unchanged (`tools/realism.mjs:392-423`): origins
and months (COVID China in December from Hubei, `CHN-1807`; H1N1 Mexico in April from Veracruz, `MEX-2734`;
`tools/realism.mjs:110`), t0s, 20 seeded people, 450 days, seeds 1–40, responses off, travel policy Lax, the map and full
sets, the fold, the exclusions, never-reached as day 451, and the bootstrap (B = 2000). Only the strain changes: each
reference is run with its own disease's preset. The primary quantity is the true first-arrival day.

**Rows** (`pathogen.covid.*`, `pathogen.h1n1.*`):
- `map` and `full`: ρ with its 90% interval, the distance and airport-size baselines, Δρ against the airport baseline;
- `deltaZombie`: paired Δρ against the zombie instrument row on the same countries (`bootstrapDelta`,
  `tools/realism.mjs:216`), read as "no measurable change" when its interval includes 0;
- `originSkill`: ρ from the true origin minus the median ρ from the control origins Brazil, India, Nigeria, Germany and
  Japan (each in its default region; the control and the true origin removed from the scored set);
- `timing`: the median over scored countries of (simulated mean day − real day), and the ratio of interquartile spans;
- `firstReport` (secondary, responses on, `ZOfficial`): ρ of the first official report day, at the settings registered
  in §5.1 (orders at `PATHOGEN.ordersFor(preset)`: COVID-like Late, H1N1-like Never).

**The pass line (J23)**, with its own pass count so the zombie count of 34 is unchanged:
- `pathogen.covid.ni`, `pathogen.h1n1.ni`: the 90% lower bound of `deltaZombie` ≥ −0.05 on the map set and on the full set;
- `pathogen.covid.rho70`, `pathogen.h1n1.rho70`: ρ ≥ 0.70 on both sets, near-limit flagged; a miss with `ni` passing is a
  stated limit of the inherited network.

**Pre-registered expectations** (from §2.7, §2.8): COVID map ρ 0.78–0.81 and H1N1 0.69–0.74 (near the limit); both
`deltaZombie` intervals include 0; COVID origin skill about 0 (−0.02 to +0.04), H1N1 above 0 (+0.08 to +0.20); simulated
introductions come before the real first confirmations (negative timing medians), more so for H1N1, whose preset
doubles every 3 days. A result outside an expectation is reported, never a reason to change anything.

### 5.6 L5: natural-history and reporting rows (report only; predictions registered now)

| Row | Run | Comparator | Prediction |
|---|---|---|---|
| `pathogen.nh.covidDoubling` | K1 | Li 2020: 7.4 d | model 5.42 d: faster (stated, J3) |
| `pathogen.nh.covidSubclin` | derive | Buitrago-Garcia 2020: 0.35 | 0.386 |
| `pathogen.nh.h1n1Attack` | H1N1-like, responses off, world | Van Kerkhove 2013: 24% (20–27%) | the model overshoots (no age structure, no prior immunity): about 50–58% |
| `pathogen.nh.covidOnsetToH` | derive (D) | onset to admission in the literature (about a week) | 4.1 d: earlier |
| `pathogen.nh.h1n1Stages` | derive (D, qZ) | Lessler 2009's own generation time (about 2.7 d by the critic's reading; R-E confirms) and onset to admission in the literature | D 0.85 d: onset to hospital 0.85 d, and isolation reaches at most qZ 0.24 (health 1, gov 1) against 0.60 for COVID-like: an artefact of pairing Fraser's G with Lessler's I (B.1) |
| `pathogen.nh.h1n1HospFatality` | derive (fc) | Louie 2009: about 11% of hospitalised or fatal California cases died | fc 0.49%: **fails** (an all-age IFR mixed with a liberal-admission IHR; B.1) |
| `pathogen.rep.covidCases`, `.covidDeaths` | DC-1 | Bergeri 2022; Msemburi 2023 (in-sample: the observer's own anchors) | within the observer's anchored ranges |
| `pathogen.rep.h1n1Us` | H1N1-like, responses on | Reed 2009: 79 (47–148) infections per reported US case | **fails**: the observer caps a high-health country's gap near 6× (B.1, J20) |
| `pathogen.rep.h1n1Deaths` | H1N1-like, responses on | Dawood 2012 (about 15×), Simonsen 2013 (about 10×) | **fails**: the observer's death share comes from death registration (0.095–0.887) |
| `pathogen.rep.importCheck` | DC-1 | Gostic 2020 | the per-arrival confirmation chance against the screening literature's ranges |
| `pathogen.rep.sars` | SARS-like, after the freeze only (§5.8) | near-complete ascertainment in 2003 | **fails**: the observer under-reports about 1.5–3× |

### 5.7 The held-out protocol (J24: H1–H11 and EF-18)
- **H1. Unread.** `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, `tools/heldout-ladder.json`, `tools/realism-v4-full.json` and every `tools/realism-v<N>.json`
  with N ≥ 5 are never opened, imported or printed by any agent, except by the single measurement command of §5.8 with
  its wrapper, I's in-memory README script (H11), and the existing in-memory scripts that append exposure entries.
- **H2. No early run.** No SARS-like or mpox-like world run (any run with travel on) happens before the measurement:
  not in tests, tools, the smoke, scratch probes, screenshots or reviewers' page walk-throughs (EF-18). Isolated-pool tests
  on those presets assert invariants only and print nothing.
- **H3. Table first.** The values that can reach a held-out row (R0, G, I, θ, a and the at-risk share directly; IHR, IFR
  and OD slightly, through the mixing pool), derive(), the awareness rule (J12) and the fear, fatigue and trust
  constants are fixed in this plan and the table commit before any engine code; nothing changes after the table commit
  (J19).
- **H4. Admissible sources only** (§2.1 rule 5, §2.6).
- **H5. Every read logged.** Each read of a 2003 SARS or 2022 mpox source is logged with reader, date, what and why.
- **H6. The guard.** Every tool that may touch a reference runs under `tools/heldout-guard.mjs`, extended by J25. A test
  (H-15) proves both extensions.
- **H7. Synthetic plumbing.** The code of the pathogen held-out rows is tested only on a synthetic in-memory reference
  (made-up countries and dates). `npm test` computes no pathogen held-out row: the standing "Test suite" exposure entry
  (`SPEC.md:1814`) covers the zombie rows only and is not extended.
- **H8. Freeze first** (§5.8).
- **H9. Once, logged, reported.** One command; the exposure logged in both references, naming `tools/realism-v9.json`;
  every pathogen held-out row reported in the README, good or bad; the zombie held-out rows printed only as "identical"
  or "different" per row against `tools/realism-v8.json` (`SPEC.md:1803`). The Δρ sub-rows reveal the zombie held-out ρ on
  the pathogen rows' countries: that is logged as an exposure of the zombie rows too.
- **H10. Nothing after.** After the measurement (G7), nothing in the held-out dependency set below changes in package 11.
  `src/sim.js`, `data/pathogens.json`, the presets and the harness (`tools/realism.mjs`, `tools/heldout-guard.mjs`)
  change only outside that set, shown by a manifest diff that R-O and R-H check; anything else is deferred to a later
  package as a known limit. Once anyone has read a pathogen held-out row there is **no second pathogen held-out
  measurement in package 11** (the only re-run allowed is §5.8 step 6's, before any pathogen row is read). A change in a
  later package needs its own justification from non-held-out evidence, a new logged measurement and a record. A bad
  score is a finding, not a defect fixed here (`SPEC.md:1801`).
- **H11. The README's held-out surface.** The held-out results subsection of the README's new section (§8.2) is a
  held-out surface, as README lines 64–493 are: I writes it with an in-memory script that prints nothing; reviewers,
  R-L and later agents never print it (they check it by in-memory scripts that print only counts or pass and fail); the
  ledger re-point handles it in memory (§8.3); every read of it is logged in the acceptance exposure; and A35 records
  its line range, so that the standing rule for packages 12 and 13 extends to it.

**What the held-out rows depend on (the held-out dependency set).** The primary rows run with responses off, so they
depend on:
- the kernel and derive();
- the presets: all nine disease keys (R0, G, I, θ, a and the at-risk share directly; IHR, IFR and OD slightly, because
  the mixing pool N excludes H and X);
- travel by E1 and E2, and the at-risk rule;
- **people's behaviour**, which acts without responses (`src/sim.js:2449-2461`): the J12 awareness rule and the
  `FEAR_*`, `FAT_*` and `TRUST` constants, through β (`:2667-2668`), air arrivals (`1 − FEAR_AIR·F`, `:2921`), land
  crossings (`1 − FEAR_LAND·F`, `:3536`) and roads (`:2993`);
- the harness's row code (`tools/realism.mjs`: sets, origins, `deltaZombie`, `originSkill`, timing) and the guard.

Every response-side choice (J6–J10, J16, EF-17) and the registered orders level of §5.1 reach only the secondary
first-report rows and the SARS reporting row. R-H confirms this list against the frozen code at G6, and any shared
code the primary rows read that is missing from it is added to the set before the measurement.

### 5.8 The single held-out measurement (I, with the writer; step 8)
1. **Freeze** (step 7): `tools/baseline-v9/sim.js` and `zdata.json` are byte copies; `tools/pathogen-freeze.json`
   records the sha256 of `src/sim.js`, `src/official.js`, ZDATA, `data/pathogens.json`, every file of `DATA_FILES`
   (`tools/realism.mjs:104`, which gains `data/pathogens.json`), **the instrument code `tools/realism.mjs` and
   `tools/heldout-guard.mjs`**, and the measurement wrapper's text (fixed in A35's draft and reviewed by R-H at G6).
   **P11-F** asserts the current files equal it; the measurement refuses to run unless P11-F passes, P11-0 passes, the
   harness non-regression test H-17 passes and the orchestrator has confirmed G6.
2. **One command**, under no guard (it is the measurement), run by I as **the single orchestrator-authorised exception**
   to the standing rule "never run `tools/realism.mjs --heldout`":
   `node tools/realism.mjs --heldout --pathogen --seeds 40 --json tools/realism-v9.json`, launched by the wrapper, which
   captures the tool's stdout without printing it. It computes the default list, the zombie held-out rows, the pathogen
   in-sample rows and the pathogen held-out rows.
3. **Pathogen held-out rows**, `pathogen.heldout.{sarsMap, sarsFull, sarsHK, mpoxMap, mpoxFull, mpoxNGA}`: the same sets,
   origins, months, t0s and exclusions as the zombie rows of the same name (`SPEC.md:1797`, `:1810`), each with its own
   disease's preset, plus their `deltaZombie`, `originSkill` (Nigeria dropped from the controls for the Nigeria variant),
   `timing` and `firstReport` sub-rows (the `firstReport` rows at §5.1's registered settings: SARS-like On the count,
   mpox-like Never). All are "HELD-OUT (report only)", `heldOut: true`, outside every pass count, each with a `display`
   string (spec-check item 15 covers them). The SARS reporting row of §5.6 is computed in the same run.
4. **Prints.** The wrapper prints only "identical" or "different" per id: for the zombie rows against
   `tools/realism-v8.json`, and for the in-sample pathogen rows against step 7's values (§5.1). The pathogen held-out
   rows go to the file only. I's in-memory script then writes the README's held-out results subsection from the file
   (each row's value, interval and §5.9 verdict, computed mechanically), printing nothing (H11). The user reads the
   results at the end review; any agent's read of them is logged.
5. **Log.** The existing writer appends one entry to each reference's `exposures`, naming the file, the configs and the
   Δρ exposure of the zombie rows.
6. **A "different" zombie row** is an identity bug. `tools/realism-v9.json` is then set aside unread (nobody opens it;
   it is never committed, and its path and hash are recorded); the identity fault is fixed, the freeze (step 7) and G6
   are redone, and the one measurement is re-run, logged in both references as an aborted first attempt. This re-run is
   allowed only because no pathogen held-out row has been read (H10).

### 5.9 Pre-registered held-out expectations (written before anyone reads an earlier held-out result)
- Each pathogen held-out row's `deltaZombie` interval includes 0: arrival order follows the network more than the
  disease (§2.8).
- mpox-like is the weakest of the six relative to its zombie row, if any is: its spread ran through sexual networks the
  model represents only as an at-risk share.
- The SARS reporting row fails as §5.6 predicts.
These are expectations, not targets; the README states them beside the results.

### 5.10 C's steps (every tool under the guard)
0. After G1, C runs K1–K9 and M1–M10 as built (they are E's tests; C records the values).
1. **Design check** (§5.4) into `tools/p11-design-check.json`.
2. **In-sample rows**: `node --import ./tools/heldout-guard.mjs tools/realism.mjs --only pathogen --seeds 40 --json
   tools/realism-p11-pathogen.json`.
3. **Natural-history and reporting rows** (§5.6), except the SARS row.
4. **The predictions-against-results table** (every row of §5.2–§5.6 with its expectation, value and verdict), drafted
   for A35 and written into the `src/sim.js` header record (at the end of the header comment) at step 7.
5. Gate G3 (§10).
6. **At the freeze (step 7)**, C re-runs steps 0–3 on the final engine; the table of step 4 is rebuilt from these
   frozen-engine values, which are authoritative (§5.1), and any difference from the step-4 values is reported in A35.

---

## 6. The UI and exercise-mode integration

Citations into the page are to `main` (`1a31243`) as the UI mapper checked them; P re-locates each by its text on
package 10's accepted head.

### 6.1 The mode and the default state (D-U1)
- **Setup** gains an "Outbreak" fieldset, `#outbreak-group`, just before `#preset-group`: two radio buttons, "Zombie
  outbreak" and "Disease outbreak (illustrative)". The drawer's first focus stays `#pz-select`.
- **In pathogen mode** the preset group shows the four disease presets, the sliders show the nine disease keys (with a
  derived-values line: latent and presymptomatic days, symptomatic days, severe share, CFR and its PSI category), and the
  World response shows the pathogen levers, "Public-health capacity" and "Stay-at-home orders" included. An infeasible
  combination shows `PATHOGEN.check`'s reason in words and disables Start.
- **Orders pre-selection (J8):** choosing a preset sets the orders lever from `PATHOGEN.ordersFor` and shows its reason:
  "Pre-selected for a case fatality ratio of {cfr} (Pandemic Severity Index category {k}, CDC 2007; this tool's mapping
  from the index to orders is a design choice). You can change it."; for the mpox-like preset, "Pre-selected: Never.
  This disease spreads by close, mostly sexual, contact; stay-at-home orders are not a measure for it. You can change
  it."
- **Preset caveat (mpox-like).** Under its blurb: "This preset spreads the disease evenly within a fixed group of 1.3% of
  every country's people. Its totals reflect that simplification, not the size of a real outbreak." It states no
  held-out fact (R-H checks the wording).
- **Exercise locks.** Under an exercise's strain lock (package 10's D23, `ex.lock`), the PSI and CFR note, the
  derived-values line and the preset caveat never show (U11-10 checks it).
- **Load:** with no hash the page opens in zombie mode with the demo, as today. A P code in the hash or in `#code-input`
  opens pathogen mode with that scenario. The mode is never written to `localStorage`.
- **Leaving pathogen mode** restores every zombie text and surface exactly (G-page-zombie).

### 6.2 Keyed strings (D-U2): `src/terms.js` (`ZTerms`)
- A UMD module with no DOM (like `src/official.js`): `ZTerms.STRINGS = {zombie: {…}, pathogen: {…}}`, frozen, the same key
  set and the same named placeholders in both modes (`.one`/`.other` plurals as `ZExercise.STRINGS`), and
  `ZTerms.t(mode, key, params)`.
- **Only mode-dependent strings** move into it; neutral strings stay where they are (package 12 extracts the rest).
- **Zombie values are today's literals verbatim**, so zombie mode renders exactly as before. Static `src/index.html` text
  stays zombie; pathogen text is applied at run time and restored exactly, by the pattern of `fogLabelEls`
  (`src/app.js:5904-5911`).
- **The starting table** is the UI mapper's `p11/mapper-ui/terms-proposal.json` (146 keys in 25 groups, each zombie value
  with its source line, each pathogen value a proposal, `null` where a surface is hidden). P re-derives it from package
  10's head if the scratch file is gone, and R-P reviews every pathogen value.
- **Build:** a placeholder `<!--@TERMS-->` between `<!--@OFFICIAL-->` and `<!--@EXERCISE-->`; `INLINE_SCRIPTS` 7; a failure
  test for the order.

### 6.3 The surfaces in pathogen mode (D-U3, D-U4, D-U5)

| Surface (main) | Pathogen mode |
|---|---|
| Masthead standfirst and headline (`src/index.html:8-9`) | A pathogen standfirst line, and the stamp "Illustrative scenario: not a forecast" beside the day label |
| Tiles (`:20-22`; fog tiles `src/app.js:2370-2393`) | Day · Infected so far · Infected now · Deaths; the fallen strip hidden |
| Map metric (`src/index.html:41`) | "Show share ever infected", reusing the classes `hum-1` … `hum-5` (`src/app.js:1242-1246`); the stage classes (`:1227-1231`) read E + Z unchanged |
| Legend | stages Trace, Spreading, Epidemic, Widespread; no Collapsed or Fallen keys; no zombie-flight marks |
| Timeline (`stackPaths`, `src/app.js:1888-1908`) | five bands, Susceptible, Infected (incubating), Ill, Recovered (`var(--cleared)`, no new token; `src/styles.css:34-37`) and Died; the fifth band exists only in pathogen mode, so zombie path strings stay byte-identical; a hospital line (H) in the truth view only (J27) |
| Ghost lines and the odds (`src/index.html:65`, `:106`, `:108`; `src/app.js:4568`, `:4672`) | "Run 10 replays"; "course" for "old future" and "projection" |
| Feed, callouts, headline | the engine's pathogen texts (§3.11); the feed's group texts from `ZTerms` |
| Country panel (`src/index.html:69-87`) | infected so far, ill now, recovered, deaths, and "In hospital" (truth view only); "Why it grows or shrinks" from `explainP`; chips "Stay at home since day {d}" and "Order lifted on day {d}"; the order's basis line ("ordered on its own count of {n} active cases as of day {d}", fog off; words only in fog), as package 9's |
| Regions | as today (regions are the same world); overrun and fall marks never occur |
| World response help, units, status labels | from `ZTerms` and `PATHOGEN.STATUS_LABEL` ("Stay at home" for index 3); the official status labels from the mode table, never from `ZOfficial` (`src/app.js:518-522`) |
| End card | titles Contained · The epidemic is over · Still spreading; stats Peak ill, Infected in all, Deaths, Countries reached, Hardest hit; the reveal "hid {n} infections"; footer: the stamp |
| Fog labels and the official milestone (`src/app.js:658`, `:698`) | "Reported active cases pass {label}" |
| Setup (`src/index.html:115`, `:117`, `:125`) | "First infections" for "Patient zero", "Disease" for "Strain" |

### 6.4 Framing (J26, D-U6)
- The stamp shows on the masthead, the setup's disease block, the end card, the guide's first section, every exercise
  brief and AAR, and every copied or saved pathogen text.
- Preset labels: "COVID-19-like (2020)", "2009 H1N1-like", "SARS-like", "Mpox-like (2022)"; blurbs begin "Modelled on
  published estimates for …" and name the sources (from `PATHOGEN.PRESETS[id].sources`).
- No pathogen surface says "forecast", "prediction" or "projection" (U11-6 scans for them).

### 6.5 The guide (D-U8, J29)
- The same 9 section ids, with pathogen bodies shown in pathogen mode; the section count stays 9 (the smoke's pin,
  `tools/smoke.mjs:851-853`).
- Contents: what pathogen mode is (with package 10's intended-use statement); the model (compartments, derive(), the
  presets with their sources and the transcription rule); what governments do (detection by severe cases, denial,
  announcements, closures, orders with the PSI pre-selection, called a design choice, and the close-contact rule;
  how strong guidance and isolation already are before any order, J7; lifting; clearing after 28 days, a COVID-derived
  value); the official figures
  (the unchanged observer and its known gaps for H1N1 and SARS); regions; **what was checked**, in words and without
  scores (the kernel checks, the arrival rows against COVID-19 and H1N1, the one-time held-out measurement against SARS
  2003 and mpox 2022, and what arrival order can and cannot show; "results are in the README"); the controls; the limits.
- Values come from `PATHOGEN.CONSTANTS` and the presets through helpers, never as literals.
- **No held-out fact:** the guide states no SARS 2003 or mpox 2022 world total, country list, arrival date or score. R-H
  reviews every pathogen guide sentence for it.

### 6.6 Fog and event classification
- The page's fog rule and `ZExercise.visibleEvents` are unchanged (deny-lists, `src/app.js:656-657`;
  `docs/package-10-plan.md:1375-1376`). `lifted` is not listed, so it is visible (it is public: only an announced
  government can be under an order). `milestone` stays hidden (in `FOG_NEVER`); `fear` and `cleared` stay
  announced-only.
- **Classification test** (P11-X5 and U11-5): every event type a pathogen run can emit has a fog class, a callout and a
  feed group, and the page's `fogEvents()` and `visibleEvents` agree on `lifted`.

### 6.7 Exercise mode in pathogen mode (J22, J28, D-U9, D-U10)
- **The adapter.** `ZExercise.adapter(ZSim, ZOfficial, {mode: "pathogen"})` returns package 10's shape
  (`docs/package-10-plan.md:727-744`) with `mode: "pathogen"` and `versions: {sim: "5/P1", official: ZOfficial.VERSION}`.
  `start` builds `createSim` with pathogen params and `seedOutbreak` (E1); `levers` reads `PATHOGEN.PARAM_META`'s response
  group, military excluded; `sum` reads the same history keys (`docs/package-10-plan.md:1149-1153`), which keep their
  meanings by position.
- **The engine contract** (`docs/package-10-plan.md:747-756`) gains, under item 1, `ZSim.PATHOGEN` (`PARAM_META`,
  `encode`, `decode`, `VERSION`), and under item 4 `pathogenView` and `pathogenSeries` for the truth view and the AAR.
  P10-7's Proxy list follows the amended contract.
- **Decisions** (both conditional, J22). The International cell's Health emergencies role gains "Stay-at-home policy"
  (`world.orders`, `setParams({orders})`, engine) beside surveillance and cordons, and the Country cell's Health
  ministry gains "Home stay-at-home order" (`lock`: Standing policy · Order now · Bar orders; its help says what each
  does, §3.7), each only if package 10's final `DECISIONS` list and record grammar accept an additive engine decision
  kind. If not, `world.orders` falls back to the plan's scenario params and the `posture` inject, and `lock` moves to
  package 12.
- **Injects** are unchanged in kind. Their pathogen wording comes from `adapter.terms`: the cover-up's neutral line
  "Reports of an unreported outbreak in {X}; the government denies them"; the leak's field estimate "about {fig} people
  infected"; the import "Unconfirmed reports of infected travellers arriving in {T}". `posture` may set `orders`.
- **The record (J28).** `engine: {mode: "pathogen", sim: "5/P1", official, exercise: "1", world}`; `scenario.params`
  the 15 pathogen keys in order; `scenario.code` a P code equal to `PATHOGEN.encode`, checked in the adapter's replay.
  Decode validates the engine block first and the params keys and decision kinds per mode (J28 (1)–(3)). A pathogen
  record is refused by the zombie adapter and the reverse (`engine`).
- **Strings (D-U10).** The pathogen exercise strings live in `ZExercise.STRINGS`, keyed by mode; `src/exercise.js` does
  not read `ZTerms`. `adapter.terms` supplies "active cases" ("people infected now, ill or not"), "people infected" for
  "victims", "disease" for "strain", "first infections" for "patient zero", "Stay at home" for "Martial law", and "imported
  cases enter as infected people". P10-2's ban list gains, for every string a pathogen session can show: zombie, bite,
  bitten, undead, attack, martial law, patient zero, strain, humans left, in hiding.
- **D23's disclosure (D-U9)** uses "disease" wording and never shows numbers. D23 conceals the strain, so a pathogen
  exercise's leak scan (U11-10, beside package 10's U10-7, which stays unchanged) also bans the four preset labels and
  their disease names (COVID-19, H1N1, influenza, SARS, mpox) in the desk's, briefs' and injects' strings before the
  reveal (the static about-the-data note, which names the reference outbreaks, is outside the scan, as in U10-7).
- **The planner and rehearsal** offer all four presets to facilitators; tests and smoke use COVID-like and H1N1-like only
  (EF-18), and nobody runs a SARS-like or mpox-like exercise before the held-out measurement (H2).

### 6.8 The truth-reads inventory (`docs/package-6-truth-reads.md`, P)
New rows: H occupancy and the hospital line (truth view only); `explainP` (as `explain`); `pathogenView` and
`pathogenSeries` (truth view and AAR); the order basis line (as package 9's); the derived-values line in setup (static,
not truth); the PSI pre-selection (static).

### 6.9 Held-out surfaces in the page
The SARS-like and mpox-like presets' blurbs, sources and the mpox-like caveat, and the guide's "what was checked"
section. Screenshots never include the guide's realism section, and no automated check or reviewer runs a SARS-like or
mpox-like world before the measurement (H2). After the measurement, R-T walks through both presets as a trainer would
(§10, step 9); a finding there may change page wording only, never anything in the held-out dependency set (H10). The about-the-data note (`src/index.html:142`) and the guide's data line stay true: no held-out arrival
data is in the page.

---

## 7. Cost

| Budget | Value | How measured |
|---|---|---|
| Zombie run time | within 2% of v8 per preset (the ternaries) | a scratch script times `runHeadless` for the four presets from Brazil, seed 1, against `tools/baseline-v8/sim.js` in one process, median of rounds, quiet machine; quoted in A35. `perf.*` rows keep their targets |
| Pathogen run time | COVID-like, 730 days: `runHeadless` ≤ 300 ms, full history ≤ 1,000 ms (test 12's budgets) | P11-perf, run alone; prototypes took 110–260 ms with full history |
| Memory | pathogen extras ≤ 1.5 MB a simulation with history (the per-country Q and H rows: 2 × 731 × 204 × 4 bytes ≈ 1.2 MB) | P11-C sums the bytes |
| Engine bytes | `src/sim.js` +30–40 KB (290,220 today) | `wc -c` at G1 |
| Page | J30: package 10's acceptance size + 160,000 bytes, never above 1,560,000 | `npm run build` at G5 and acceptance. Estimate +105–155 KB: engine 30–40, `ZTerms` 25–40, page branches 25–40, guide 15–20, the exercise adapter and its strings 8–12, CSS 2–4 |
| Tests | `test/pathogen.test.mjs` ≤ 40 s alone; `npm test`'s parallel phase ≤ the plan commit's + 20 s, by the median of 3 paired runs in one quiet session | step 11 |
| Smoke and harness | the smoke gains about 2–3 minutes; the measurement run gains the pathogen rows (10 rows × 40 seeds, plus origin controls) | reported, no budget |

---

## 8. Spec, README and ledger

There is no byte budget (A33): S writes every rule completely and clearly.

### 8.1 `SPEC.md` (S) and `tools/spec-check.mjs` (S)

| Where | Change |
|---|---|
| §0.2 file table | `src/terms.js`, `data/pathogens.json`, `test/pathogen.test.mjs`, `test/terms.test.mjs`, `tools/baseline-v9/`, `tools/pathogen-freeze.json`, `tools/realism-p11-pathogen.json`, `tools/p11-design-check.json`, `tools/realism-v9.json` |
| CLI flags (spec-check item 16, `tools/spec-check.mjs:576-588`) | `tools/realism.mjs --pathogen` (and `--only pathogen`), the smoke's `--pathogen-only`, each written out where the tool's other flags are |
| §1.1 | A bullet: "**Pathogen mode** (§2.14): an illustrative infectious-disease model on the same world, governments and official figures; illustrative scenarios, not forecasts." The reworded claim of J26 |
| §2.14 (new, after §2.13) | Pathogen mode in full, as rules: §3.3–§3.11 of this plan, the literature table's values with sources, derive(), the response constants, the rules switched off, and the held-out dependency set of §5.7 (people's behaviour and the slight effect of IHR, IFR and OD through the mixing pool included) |
| §3.3, §3.7 | `createSim`'s mode; `PATHOGEN`; the history keys' pathogen meanings; `pathogenView`, `pathogenSeries`, `explainP`; the engine contract amended (J21) with package 10's list quoted once, word for word as P10-7 tests it |
| §3.6 | P1 and P2 codes |
| §3.9 (package 10's `ZExercise`) | the pathogen adapter, the amended contract, the record of J28 |
| §3.10 (new) | `ZTerms` |
| §4.2 | the TERMS placeholder (after OFFICIAL, before EXERCISE, or the build fails); "2 CDN + 7 inline"; "package 11's at or under {bound}: {n}" |
| §5 (new §5.11) | pathogen mode in the page: §6.1–§6.6 and §6.9 as rules; §5.9 gains `lifted`'s classification |
| §7 | §9's tests written out; §7.4 the `pathogen` metric and its rows; §7.5 the pathogen held-out rows (ids and `display` strings, no values), H1–H11, the guard's extensions, the Δρ exposure, EF-18; §7.6 the U11 checks and the new count |
| A35 (new), "Package 11: pathogen mode" | decided by Claude under the user's delegation; J1–J32's answers; the table commit's hash and every transcription fix (the review's: Salje IHR 0.026 → 0.029, He 2020's interval); `ORDER_SCALE`'s evaluation; the predictions-against-results table (in-sample, frozen-engine values); the design check; the held-out measurement's date, file, configs and exposure, **with no held-out value** (A35 says so); the README held-out subsection's line range (H11); any manifest amendment (P11-0b); deviations; acceptance; history: this plan |
| B.1, B.2 | §12's items |

`tools/spec-check.mjs` gets only: `DECISION_RECORDS` gains `["A35", "pathogen"]` (in place); its comment names package 11;
item 10's member check covers `ZSim.PATHOGEN` and `ZTerms` (new code below the cited lines, so no ledger entry moves).
`README_CHOICES` is unchanged; new open choices go to B.2 and the README's new section only, never to the "Choices still
open" list inside README lines 64–493.

### 8.2 `README.md` (I)
- In-place edits before the final sections: the test count; the smoke count line; the file table's `src/sim.js` row
  and new rows; the intended-use paragraph gains "in zombie or pathogen mode". Lines 1–495 do not move; the file table's
  new rows (after line 495) move the lines below them, and the re-point maps those moves (§8.3).
- **A new final section, "## Pathogen mode (package 11)"**: what it is and the stamp; the four presets with their sources
  and the transcription rule; how governments and the official figures behave; what was checked and the reworded claim
  (J26); **the results**: the kernel checks, the design check, the in-sample rows with the non-inferiority verdict, the
  natural-history and reporting rows with their predictions, and the held-out rows reported good or bad beside §5.9's
  expectations, in their own **held-out results subsection** (H11: written by an in-memory script that prints nothing,
  never printed by a reviewer or later agent, its line range recorded in A35); the known limits (§12); the new open
  choices.
- Nothing inside README lines 64–493 is edited, printed or quoted; any edit there is made by an in-memory script that
  prints nothing.

### 8.3 The citation ledger (A28 U3)
- `tools/spec-cite-ledger.json` is re-pointed by package 7's script as packages 9 and 10 used it
  (`docs/package-9-plan.md:864-885`; `docs/package-10-plan.md:1620-1650`): entries mapped through `git diff -U0` from the
  plan commit, text equality required, only `line` values changed, README lines 64–493, the README's pathogen held-out
  results subsection (H11) and the guide's realism section handled in memory without printing.
- Files with cited entries that package 11 edits: `src/sim.js` (186 entries, most moved by §3.14's inserted lines),
  `tools/realism.mjs`, `src/app.js`, `README.md` (in-place only), the tests, `tools/smoke.mjs`, `build.mjs`,
  `test/build.test.mjs`, `tools/identity.mjs`, `tools/spec-check.mjs`. R-L runs the script dry after the last edit to each
  and pre-registers per file the entries moved and the entries on changed lines; S's real run reproduces them exactly; S
  re-cites changed lines by hand, listed in A35 and checked by R-L.
- **Stop** if a count differs, a changed line is not on S's list, or an entry in a file this package did not edit moves.

---

## 9. Tests

| File (owner) | Change |
|---|---|
| `test/pathogen.test.mjs` (new; E) | **P11-0** (flagged child, under the guard; including the own-key assertion of §4 L0a: a zombie simulation's `Object.keys` equals v8's before and after a clone), **P11-0b** (in-process, V8 defaults), **P11-1**, **P11-S**, **P11-D4**, **P11-C** (§4). **P11-D1** the presets equal `data/pathogens.json`; **D2** derive() equals a frozen literal object (checked by R-O against §2.3's rounded values); **D3** the round trip to 1e-12; **D4** every preset value is a step of its key; **D5** `clamp` and `check` (each refusal code on a hand-made case; every carrier finite and in range; no nested object). **K1–K9** (§5.2) and **M1–M10** (§5.3). **P11-O** (the observer contract: every member of §3.13 present with its type and length; `stealth` and `surveillance` numeric; the observer's V, Dt and A equal the running maximum of the engine's pop0 − S − R, the running maximum of C + X, and E1 + E2 + Z, on every sample; `_viol` 0; codes equal `ZOfficial._internal`'s; on COVID-like and H1N1-like runs from China and Mexico, seeds 1–2, 400 days). **P11-T1** no event text of those runs contains a zombie word; **T2** their event types are the zombie engine's plus `lifted`. **P11-F** (after the freeze) the files equal `tools/pathogen-freeze.json`, `tools/realism.mjs`, `tools/heldout-guard.mjs` and the wrapper text included. The SARS-like and mpox-like presets appear only in D1–D5 and the invariant checks, which print nothing and use `assert.ok` with value-free labels (§5.2). Run alone in 40 s or less |
| `test/terms.test.mjs` (new; P) | `ZTerms` loads in a bare `vm` context; `STRINGS` frozen; the two modes have the same keys and placeholders; the zombie values equal a frozen fixture of package 10's literals; no pathogen value contains a banned word (§6.7) |
| `test/exercise.test.mjs` (X) | **P11-X1** the pathogen adapter's shape, P10-7's Proxy test on the amended contract, and zombie simulations' params with no `model` key; **X2** replay exactness, P10-4's style, for COVID-like and H1N1-like × 2 seeds, with every engine decision kind (`world.orders` included, and `lock` if exposed) and every engine inject kind; **X3** the record of J28: (1) the engine block validated first (`engine`, not `schema`, for an unsupported mode or version), (2) per-mode params keys and decision kinds (a zombie record carrying `world.orders`, `lock` or pathogen keys is refused), (3) the P-code check in the adapter's replay, and the cross-mode refusals; **X4** `adapter.terms` and the extended ban list; **X5** `visibleEvents` classifies `lifted` as visible; **X6** P10-1 to P10-10 pass, unchanged except P10-7's member list (the contract amendment of §6.7) |
| `test/realism.test.mjs` (H) | **H-13** a 2-seed `--only pathogen` run gives the in-sample rows and pass-line rows with their ids (no value pinned); **H-14** the pathogen held-out rows on a synthetic in-memory reference: labels, `heldOut: true`, no target, outside every pass count; **H-15** under the guard, reading `data/raw/owid-mpox.csv` throws and importing `tools/heldout-refs.mjs` throws; **H-16** `METRICS` and its last member unchanged (`:187`, `:1058`, as package 9 cited them), `ALL_METRICS` gains `pathogen`, `HELD_OUT_METRICS` gains `pathogenHeldout` (the pin at `:255` edited), `DATA_FILES` gains `data/pathogens.json`; D-6d unchanged; **H-17** harness non-regression: (a) under the guard, the edited harness's default-list rows equal the guard-safe default-list rows of engine v8 (the procedure of `SPEC.md:870`); (b) on H-14's synthetic in-memory reference, the zombie held-out row code gives byte-identical rows from the plan commit's `tools/realism.mjs` (read with `git show` into the scratchpad) and from the edited one, so the step-8 "identical" check cannot fail for a harness reason |
| `test/build.test.mjs` (P) | `INLINE_SCRIPTS === 7`; `PLACEHOLDERS` gains `TERMS` between OFFICIAL and EXERCISE; an order-failure test; the TERMS body evaluates to `ZTerms`; the DOM id list gains `#outbreak-group`; **U11-B** the fieldset's static markup; the bundled `ZREALISM` slice holds no `pathogen.*` row (J29) |
| `test/official.test.mjs` (E) | P6-0 re-pointed to `tools/baseline-v9/` at the freeze; nothing else |
| `tools/identity.mjs` (E) | `P11_ADDED`; the first lines report that no params carry `model` |
| `tools/smoke.mjs` (P) | `p11Main` after `p10Main`, its own browser context, a flag `--pathogen-only`, one check per id, each failing on page errors; screenshots never show the guide's realism section or a SARS-like or mpox-like run: **U11-1** the mode switch and the default state (zombie demo on load; first focus; restoring every zombie text; U6-2's day-60 hash; nothing persisted; the zombie simulation's params carry no `model` key after a round trip through pathogen mode); **U11-2** setup (the derived-values line, the PSI pre-selection and its words, an infeasible combination refused with its reason); **U11-3** a COVID-like run from China (tiles, five bands, legend, feed, the stamp; no zombie word in text, `title` or `aria-label`; the hospital line only with fog off); **U11-4** fog on (official figures, "Stay at home" labels, the official milestone text, `lifted` visible, the leak scan with H and Q as truth-only figures); **U11-5** every type emitted in a 400-day COVID-like run has a callout and a feed group, and `fogEvents()` agrees with `visibleEvents` on `lifted`; **U11-6** the framing scan (the stamp on the masthead, setup, end card and guide; no "forecast", "prediction", "projection" or "futures" in pathogen text); **U11-7** the end card and "Run 10 replays"; **U11-8** the guide (9 sections, pathogen bodies, values equal `PATHOGEN.CONSTANTS`); **U11-9** P codes (copy, paste, hash; Z codes unchanged); **U11-10** a 2-turn COVID-like exercise (the desk's strings pass the ban list, `world.orders` if exposed (else the `posture` fallback), the import wording, the record's engine block, the copied record replays identically, leaving restores zombie mode; under the strain lock, the extended leak scan of §6.7 passes and the PSI and CFR note, the derived-values line and the preset caveat never show); **U11-11** layout at 1440, 1024, 390 and 320 px in both themes, no horizontal scroll with the disease sliders open |
| `docs/package-6-truth-reads.md` (P) | §6.8's rows |

Every pre-package smoke check is unchanged, and its printed name equals package 10's acceptance logs. Not edited:
`test/spec.test.mjs`, `test/identity.test.mjs`, `test/knowledge.test.mjs`, `test/sim.test.mjs`,
`test/sim-regions.test.mjs`, `test/regions.test.mjs` (`ZSim.VERSION` stays "5"), `tools/bench.mjs`.

**Expected failures between gates:** P6-0 (until step 7) and U4-1's freshness (`test/build.test.mjs`, until step 9), as in
package 9; nothing else.

---

## 10. Builders and order

| Builder | Files (one builder per file in a round) |
|---|---|
| **R-E** (literature) | none directly: checks §2.2 against each source, fills the provenance fields for D, reviews help texts |
| **D** (data) | `data/pathogens.json` |
| **E** (engine) | `src/sim.js`, `test/pathogen.test.mjs`, `tools/identity.mjs`, `test/official.test.mjs` (at the freeze), `tools/baseline-v9/`, `tools/pathogen-freeze.json` |
| **C** (measurement) | runs the tools; `tools/p11-design-check.json`, `tools/realism-p11-pathogen.json`; the header record and the predictions table (the `src/sim.js` header comment only, in step 7) |
| **H** (harness) | `tools/realism.mjs`, `tools/heldout-guard.mjs`, `test/realism.test.mjs` |
| **X** (exercise) | `src/exercise.js`, `test/exercise.test.mjs` |
| **P** (page) | `src/terms.js`, `test/terms.test.mjs`, `src/app.js`, `src/index.html`, `src/styles.css`, `build.mjs`, `test/build.test.mjs`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` |
| **S** (spec) | `SPEC.md`, `tools/spec-check.mjs` (§8.1's edits only), `tools/spec-cite-ledger.json` (re-point only) |
| **I** (integration) | `README.md`, the measurement (with the existing writer), the exposure entries of steps 8 and 12, the acceptance runs |
| **Reviewers** | **R-O**, independent of E: §3 against the code, the manifest, identity, the kernel against derive(). **R-H**, the held-out auditor: every step against H1–H11, the logs, the guide's text, the preset caveat, the table's admissibility notes, the held-out dependency set at G6. **R-X:** the adapter and records. **R-P:** the page in both themes, on a phone, by keyboard; the framing. **R-T:** a public-health trainer's walk-through of a COVID-like and an H1N1-like tabletop (terms, help texts, the PSI note) at G5, and, after the measurement (step 9), of the SARS-like and mpox-like presets (the caveat, the close-contact pre-selection, what a trainer would dismiss), reporting anything a trainer would misread. **R-L:** the ledger. A final reviewer |

**Nobody edits:** `src/official.js`; `data/**` other than the new `data/pathogens.json` and the two `exposures` arrays;
`tools/baseline-v2…v8/`; `SPEC-HISTORY.md`, `SPEC-MAP.md`, `tools/spec-ledger.json`; `tools/bench.mjs`; any frozen results
file (`tools/realism-v8.json` and earlier, the `-p*` files of earlier packages); `test/spec.test.mjs`;
`docs/package-10-plan.md` (its contract amendment lives in the spec and A35).

**Running things.** Builders use single test files and scratch builds (`build({root, outFile})` into the scratchpad). The
full `npm test`, `test:perf`, smoke and `npm run build` run only at the gates below and at acceptance, on a quiet machine,
one at a time.

**Order:**
0. **Plan commit.** Package 10 is accepted (J31). The orchestrator records §0.1, creates `package-11` from package 10's
   accepted head, and commits this plan and the planning exposure entry (§13.2, §13.3 and §13.4) and nothing else.
1. **Table commit.** R-E checks every row of §2.2 against its source, logging each 2003 or 2022 read and recording each
   value's source location; D writes `data/pathogens.json`; the orchestrator commits it with R-E's exposure entry.
   **Gate G0:** every "[V]" resolved (or marked unverified by §11's rule); the table's sha256 recorded in A35's draft;
   derive() feasible for the four presets (R-O's hand computation against §2.3); `ORDER_SCALE` evaluated by J7's
   formula at the committed COVID-like values; and `git log` shows no change to `src/sim.js` on `package-11` before the
   table commit.
2. **E** builds §3, §4's and §5.2–§5.3's tests, and `P11_ADDED`. **Gate G1:** P11-0, P11-0b, P11-1, P11-S, P11-D4, P11-C,
   P11-D1–D5, K1–K9, M1–M10, P11-O and P11-T pass; P5-1, P9-0, P9-1, P6-1I and P4-0 pass; the identity acceptance runs
   (§4, L0b) are identical; the engine within §7's bytes. R-O reviews.
3. **H** builds the `pathogen` and `pathogenHeldout` metrics on synthetic plumbing, the guard's extensions and H-13–H-17.
   **Gate G2:** those pass, H-17's harness non-regression included; under the guard a 2-seed `--only pathogen` run reads
   no held-out file. R-H reviews.
4. **C** measures (§5.10). **Gate G3:** every "bug" row passes; every other row is recorded with its expectation; any stop
   of §11 is resolved as stated.
5. **X** builds the adapter (J22, J28) and P11-X1–X6. **Gate G4:** they pass, and P10-1–P10-10 pass (P10-7 with the amended member list). R-X reviews.
6. **P** builds the page (§6) and U11, on scratch builds. **Gate G5:** U11 and every pre-package smoke check pass on a
   scratch build; the page is within J30's bound. R-P and R-T review.
7. **Freeze** (E, C). C re-runs §5.10 on the final engine (its step 6); the header record; then `tools/baseline-v9/`,
   `tools/pathogen-freeze.json` (the engine, observer, data, `tools/realism.mjs`, `tools/heldout-guard.mjs` and the
   wrapper text) and P6-0's re-point; every gate re-run on the frozen engine, H-17 included. **Gate G6.** R-O and R-H
   confirm, R-H the held-out dependency set (§5.7) and the wrapper.
8. **Held-out, once** (I, §5.8): the single orchestrator-authorised run of `tools/realism.mjs --heldout`. **Gate G7:**
   the zombie rows identical; the in-sample pathogen rows identical to step 7's; the exposure logged. From here on H10
   governs: `src/sim.js`, `data/pathogens.json`, the presets and the harness change only outside the held-out
   dependency set, shown by a manifest diff; anything else is stop-and-report and is deferred to a later package.
9. **P** finishes with `tools/realism-v9.json` bundled (`REALISM_FILE`). **R-T** walks through the SARS-like and
   mpox-like presets (findings may change page wording only). **Gate G8:** the build is fresh and within its bound; the
   smoke passes three times.
10. **I** writes the README (§8.2), all of it, before the re-point.
11. **S** writes the spec and A35, extends item 10, then re-points the ledger last (§8.3). **Gate G9:** spec-check passes
    every item.
12. **I** runs the acceptance (§11) on a quiet machine. The final reviews follow. Last, I appends the acceptance exposure
    entry (the gate and acceptance builds, the smoke, every reviewer's page reads, R-T's walk-through of the held-out
    presets, and every read of the results or of the README's held-out subsection).

A fix to any cited file after the re-point restores the ledger from the plan commit (`git show <plan
commit>:tools/spec-cite-ledger.json`, a read) and repeats the re-point, spec-check and every acceptance run, as packages 8–10
did.

**Package 10 changing after `package-11` branches** (a late fix, or the user's end review): the change is merged into
`package-11`, then G1's identity runs, G4, G5 and the acceptance are re-run. Package 10 does not change `src/sim.js`,
the presets, ZDATA or the frozen harness; if a merge after G7 would change any of them, it is stop-and-report under H10
(the pathogen held-out result stands as measured on the frozen engine, the discrepancy is recorded, and there is no
second pathogen held-out measurement in package 11).

---

## 11. Acceptance and stop rules

### 11.1 Acceptance (all must hold)
1. **Hashes.** `src/sim.js` equals `tools/baseline-v9/sim.js`; `src/official.js` is `20917397…`; ZDATA is `e125cde4…`;
   `data/pathogens.json` equals the table commit's bytes and `tools/pathogen-freeze.json`. `git diff --stat` against
   package 10's accepted head shows only §1.1's files; the held-out references differ in `exposures` only (an in-memory
   script prints only "exposures only" or the changed keys' names); `git log` shows the table commit before any change to
   `src/sim.js` on `package-11`, and no change after G7 inside the held-out dependency set (H10).
2. **Identity.** G1's identity acceptance runs identical, with and without the observer; P11-0 (own keys included),
   P11-0b, P11-1, P11-S, P11-D4, P5-1, P9-0, P9-1 and P6-1I pass; `P11_ADDED` is exactly `["PATHOGEN"]`; `FOG_ADDED` is
   empty.
3. **Tests.** `npm test` passes three times, with test 12 and P6-12 run alone. Every P11, K, M, X and H test and the terms
   tests pass, none skipped. §7's time budgets hold.
4. **Validation.** K1–K9 and M1–M10 pass; the design check's bug rows pass; the in-sample rows, the non-inferiority
   verdict and the natural-history and reporting rows are recorded; the predictions-against-results table is in the
   header record and A35.
5. **Held-out.** Measured once after the freeze (or once more only under §5.8 step 6, logged as an aborted first
   attempt); the zombie rows identical to v8; the pathogen rows reported in the README's held-out subsection beside
   §5.9's expectations, under H11 (its line range in A35); every exposure logged, the Δρ exposure included.
6. **Cost.** §7's budgets on a quiet machine.
7. **Build.** Fresh with `tools/realism-v9.json`; the page within J30's bound; the smoke passes three times at package
   10's count + 11; every pre-package check's printed name equals package 10's acceptance logs.
8. **Exercise.** Package 10's checks pass unchanged; P11-X and U11-10 pass.
9. **Spec.** spec-check passes every item; A35 is recorded.
10. **Ledger.** The re-point reproduced R-L's counts; every hand re-citation was checked.
11. **README.** Updated with the framing, the results good or bad, and the limits.
12. **Reviews.** R-O, R-E, R-H, R-X, R-P, R-T, R-L and the final reviewer report; each finding is fixed or recorded in A35.
13. **Clean-up.** No background process; every held-out-adjacent read logged (plan commit, table commit, measurement,
    acceptance); no scratch file in the repository.
14. **Release.** Not done: merging, a tag and republishing wait for the user's end review (package 10's D22).

### 11.2 Stop and report to the orchestrator, with the conservative resolution
Under the delegation the orchestrator resolves each stop by the choice in brackets and records it in A35. None may be
resolved by changing a zombie expression, `src/official.js`, a literature value after the table commit or a §2.4
constant; by loosening a pre-package check; or by reading held-out material.
- **A "[V]" value cannot be verified** (source unavailable, or the estimand absent). [Where the row itself names a
  fallback (SARS-like OD, mpox-like OD), use it; otherwise keep the plan's value, mark it "unverified" in
  `data/pathogens.json`, A35 and B.1. Never take a substitute from a barred source, or one chosen for its effect.]
- **A transcription fix makes a preset infeasible.** [G ≤ I: take I from the R0 source if it reports one; else drop that
  preset from package 11 (its held-out rows are then not measured), recorded. Dh < 1: Dh = 1, stated. IFR > IHR: IHR =
  IFR, stated.]
- **A literature value would need to change after the table commit.** [Keep the committed value; record the discrepancy
  for a later package.]
- **Any zombie difference** (P11-0, the acceptance runs, P5-1, P9-0, P11-S, P11-D4). [Find the edit and restore the
  zombie expression; never re-base a baseline or a test; never measure held-out rows before it is fixed.]
- **P11-0b differs only at V8's defaults.** [Restructure the pathogen edits of the affected function as a whole-function
  dispatch (a pathogen copy of that function) and re-run G1; never mask it with the flag. The §3.14 manifest and P11-S's
  frozen text change with it: recorded in A35 and re-reviewed by R-O.]
- **The identity runs fail only with `--observer`** (an own member added to a zombie simulation or world). [Remove the
  member from the zombie path (J1's prototype default); never fill `FOG_ADDED`.]
- **P11-O fails.** [Fix the engine's side of the contract; never edit `src/official.js`.]
- **A K or M test fails.** [A bug: fix the kernel against §3. If §2.3's target itself is wrong, R-O re-derives it and A35
  records it; no literature value or constant changes.]
- **M1 fails with a correct kernel.** [Record that isolation with `ISO_DELAY` 2.7 d does not reproduce Fraser's ordering;
  keep the constants; B.1; the guide does not claim it.]
- **A design-check band is missed** (not a bug row). [Report; change nothing; B.1.]
- **In-sample non-inferiority fails.** [R-O compares the build with the scratch engines and §3 for a wiring or travel bug;
  if none, record the failure as a finding and continue. Never tune anything.]
- **ρ < 0.70 while non-inferiority holds.** [A limit of the inherited network, recorded; continue.]
- **A held-out file or value would have to be read before step 8.** [Never read it.] **A SARS-like or mpox-like world run
  happened before step 8.** [Log it as an exposure at once and record it in A35; the values were fixed at the table
  commit, so the measurement still goes ahead, with the exposure reported beside its result.]
- **A zombie held-out row is "different".** [An identity bug: set `tools/realism-v9.json` aside unread, fix the fault,
  redo the freeze and G6, and re-run the one measurement, logged as an aborted first attempt (§5.8 step 6). Allowed only
  while no pathogen held-out row has been read.]
- **An in-sample pathogen row at step 8 differs from step 7's.** [A determinism fault: report it in A35 and B.1; the
  held-out rows are not re-measured.]
- **`src/sim.js`, `data/pathogens.json`, a preset or the harness would change after G7.** [Allowed only outside the
  held-out dependency set (§5.7), shown by a manifest diff that R-O and R-H check. A change inside it, even a bug fix, is
  deferred to a later package and recorded as a known limit; there is no second pathogen held-out measurement in package
  11 once a pathogen held-out row has been read (H10).]
- **The page passes J30's bound.** [Trim duplicated code and strings first. Then descope in this order, each recorded in
  A35 and B.2: (1) the hospital line in the truth view; (2) EF-17's desk exposure (the engine support stays); (3) the
  disease sliders (presets only; codes still accept every step); (4) "Why it grows or shrinks" in pathogen mode. Never
  drop the stamp, the observer contract, zombie identity, the held-out discipline or the exercise adapter.]
- **A pre-package smoke check or a package 10 test fails or changes its name.** [Fix the guard or the branch, never the
  check; package 10's tests change only by the contract amendment of §6.7.]
- **A time budget is missed.** [Optimise once; then report. A pathogen run-time miss makes the per-country Q and H rows
  optional (on request).]
- **spec-check fails or the ledger re-point departs.** [Restore the ledger from the plan commit, fix the cause, redo R-L's
  dry run, the re-point and spec-check.]
- **Package 10's final `DECISIONS` list takes no additive engine kind.** [`world.orders` falls back to the plan's
  scenario params and the `posture` inject; EF-17's desk exposure moves to package 12; the engine support and M9 stay.]
- **Package 10 is not yet accepted.** [Wait (J31).]
- **Package 10 changes after `package-11` branches.** [Merge it; re-run G1's identity runs, G4, G5 and the acceptance; a
  change after G7 inside the held-out dependency set is handled as above (§10).]
- **A heavy run is due on a loaded machine.** [Wait for a quiet one.]

---

## 12. Later packages and known limits

**Package 12 (government-network readiness):** the offline build with pathogen mode in it, with its own size limit;
`ZTerms` in Arabic and French with right-to-left layout; localised engine texts for both modes; the home stay-at-home
desk decision if EF-17's exposure moved; an accessibility review.

**Package 13 (credibility):** a methods write-up of pathogen mode (derive(), the presets, the kernel, the validation and
the held-out result); review by an epidemic modeller; per-disease reporting factors in the observer (J20 (b)); how
results are shown in the page (J29 (b)); an open licence.

**New B.2 open choices:** seasonality (J13); crowding (J14); age structure, age-adjusted fatality, hospital capacity and
strain (J15 (b)); deaths-driven fear (J12 (b)); per-disease weights on how far orders act; per-disease clearing days;
vaccination and prior immunity through R; reopening borders after an order lifts; matching early growth as well as R0
(J3 (c)); a sexual-network structure for mpox (J18 (b)); an automatic order gate (J8 (c)); per-disease reporting
factors; H1N1-like stage durations from one source (R0 and G from one analysis, or G and I from Lessler 2009); θ
derived from the clinical-only definition for presets whose source measured it among symptomatic pairs; a modern
orders guideline in place of the 2007 PSI mapping.

**New B.1 known limits:**
- Pathogen parameters are illustrative values from the published literature; runs are scenarios for training, not
  forecasts.
- Mixing is homogeneous within each country or region; there is no age structure and no prior immunity, so the
  H1N1-like preset over-infects (about 50–58% against serology's 24%).
- Exponential stages make the early growth faster than the sources' doubling (COVID-like 5.4 days against 7.4); P = I/2
  for every disease.
- Isolation and tracing remove shares of infectiousness; nobody is moved into isolation.
- Orders act on every route of transmission equally, which overstates them for a sexually transmitted disease.
- Detection reads severe cases at the weight of a zombie (an assumption).
- Ill and hospitalised people never travel; whole travellers come from the presymptomatic stage first; at-risk people
  travel at the population's rate.
- Borders sealed with an order stay sealed after it lifts.
- The observer's reporting model was anchored on COVID-19, Ebola, cholera and death registration: the H1N1-like and
  SARS-like reporting gaps are wrong (predicted), and no recoveries, tests or hospital figures are published.
- Arrival order tests the air network and the origin, not the disease.
- The mpox-like at-risk group is a homogeneous 1.3% of every country (0.5 × Britain's 2.6% of men aged 16–74, applied to
  every man everywhere), so run totals reflect the simplification, not a real outbreak's size.
- mpox-like G (Guzzetta, which assumed θ = 0) is paired with Ward's θ 0.53 (J32 (a)): ε = 1.79 is an artefact of the
  mismatch; Guzzetta's R is a net reproduction number early in the outbreak, used as R0.
- COVID-like θ (He 2020, among symptomatic pairs) is used as the share of all transmission; a clinical case's own
  presymptomatic share is 0.386.
- H1N1-like: G (Fraser's La Gloria interval) and I (Lessler) come from different analyses, giving D = 0.85 days: onset
  to hospital in under a day, and isolation nearly powerless (qZ at most 0.24); the hospital fatality (0.49%) mixes an
  all-age IFR with a liberal-admission IHR and is far below California's.
- Orders: `ORDER_SCALE` is anchored on France's whole 2020 reduction with tracing taken as saturated; with unsaturated
  tracing the stack cuts more (Rt/R0 0.154 against 0.231). Guidance and isolation alone already give Rt/R0 0.53 at France
  before any order, far stronger than France before its lockdown.
- The order pre-selection maps CDC's 2007 influenza severity index (superseded in 2017) to stay-at-home orders, a design
  choice; close-contact presets pre-select Never.
- One clearing rule (28 days, COVID-derived) for every disease; the same WHO rule would give about 20 days for SARS and
  42 for mpox.
- IHR, IFR and OD touch the force of infection slightly, because the hospitalised and the dead leave the mixing pool.
- Assumptions: SARS-like a = 0 and every case admitted; mpox-like a = 0; any value left "unverified" (§11.2).
- Engine texts are English.

---

## 13. Record

### 13.1 Planner
**What I read** (all read-only):
- This run's judge verdict and the three mapper reports (in the task text).
- `docs/package-9-plan.md` lines 1–400 and 577–957 (the structure followed here).
- `docs/package-10-plan.md` lines 1–70, 530–810, 994–1214 and 1328–1842 (scope, the code placement and engine contract,
  roles and decisions, injects, requests, the record, locks, fog, strings, tests, spec, builders, acceptance, later
  packages). Not read: §9.2 and §9.4 (its held-out-adjacent read lists), §10.
- `src/sim.js` lines 444–780, 1690–1900, 1940–2260, 2370–2720, 3778–3870 and 4010–4575, plus single-file greps for
  travel and screening anchors (lines 990, 1279, 2621, 2903–2922, 2923, 2972–2973, 2995, 3154, 3237, 3446, 3532, 3580,
  4312, 4370). The header (lines 1–440) was not read; the screening grep printed one header line, 170, on imported-case
  screening, with no held-out content.
- `tools/identity.mjs` (grep: lines 5, 27–35, 178–194, 268, 396, 696); `test/identity.test.mjs` (grep: lines 1–26);
  `test/knowledge.test.mjs` (grep: lines 2–5); `tools/realism.mjs` (grep of named exports only: lines 84, 88, 104, 110,
  133, 216, 265, 485, 522); `SPEC.md` (grep of headings; lines 1794–1816, truncated to 400 characters a line);
  `tools/heldout-guard.mjs` lines 1–30.
- The designers' and mappers' scratch files: `p11/reuse/make-reuse.mjs`, `run.mjs` (lines 1–80) and `out.txt`;
  `p11/epi-faithful/make-epi.mjs`, `presets.mjs`, `ident-out.txt`, `clone-out.txt`, `theta-out.txt`, `world-C.txt`,
  `world-B4.txt`, `pool-final.txt`; `p11/validation-first/make-proto.mjs`, `vf-check.mjs` (lines 1–70), `vf-out-pm.txt`,
  `vf-pm-out.txt`; `p11/mapper-ui/app-main.js` lines 650–730 and the key groups of `terms-proposal.json`.
- **Correction (review).** The planner's draft said here that grep counts of "sars" and "mpox" in every designer output
  were 0. That was wrong: counts over both spellings (critic and finaliser, counts only, no text) give
  `epi-faithful/pool-final.txt` 4, `pool-out.txt` 6, `pool-out2.txt` 4, `presets.mjs` 4, `make-epi.mjs` 1,
  `run-world.mjs` 1, `validation-first/vf-check.mjs` 1 and `mapper-ui/smoke-main.mjs` 2. Of these the planner read
  `pool-final.txt` (epi-faithful's SARS-like and mpox-like isolated-pool outputs), `presets.mjs` (its parameter sets),
  `make-epi.mjs` and `vf-check.mjs` lines 1–70; they are logged as held-out-adjacent in §13.2.

**What I ran** (scratch only, in `p11/planner/`; nothing in the repository):
- `facts.cjs`, under `tools/heldout-guard.mjs`: loads `tools/baseline-v8/sim.js` and `zdata.json` and prints France's
  `gov` (0.75) and `health`, and the governance and health distributions. It reads no reference file.
- `derive.cjs`: §2.3's arithmetic (derive(), the Euler–Lotka rates for the in-sample presets, the PSI categories,
  `ORDER_SCALE`). No simulation.
- Re-computed sha256 of `src/sim.js`, `tools/baseline-v8/sim.js` and `src/official.js`; `git log` and `git branch`
  (reads).
- Web searches, all for in-sample (COVID-19 and 2009 H1N1) natural-history values, plus one for Fraser 2004's table
  (§13.2).

**What I wrote:** this file, and the two scratch scripts above.

**Where this plan departs from the judge's verdict, and why:**
- J3: P = I/2 for every preset (not "from the θ source"), because He 2020's onset lead was revised by its author
  correction; the death delay enters as onset-to-death (OD) with Dh = OD − D, because sources report OD, not a hospital
  stay.
- J8: the full PSI mapping (categories 2–3 → Late; 4–5 → On the count), which the judge left open.
- J19: the transcription rule, because many values are given here from recollection or search summaries.
- DC-3: "= 0 by construction" in place of "≤ 10", because Never schedules no order.
- New: J28 (record versions), J29 (where scores show), J30 (the page bound), J31 (branching); `ISO_DELAY` set to the
  traced-case delay (2.7 d, derived as the all-case mean 4.6 d less tracing's 1.9 d) rather than the all-case mean,
  because the capacity factor only lengthens it; EF-17's semantics (§3.7).

### 13.2 Held-out-adjacent reads (all read-only; for the planning exposure entry)
- `SPEC.md:1794-1816` (§7.5), printed with each line cut at 400 characters: the held-out rule, the row ids
  (`heldout.sarsMap` … `heldout.mpoxNGA`), the references' sources (WHO's SARS summary table, 29 rows; the WHO series via
  Our World in Data for mpox), the origins and start months (SARS from China in November with t0 2002-11-01 and its first
  known onset in Foshan, Guangdong, on 16 November 2002; the Hong Kong variant in February with the Metropole Hotel
  cluster; mpox from the United Kingdom in April with t0 2022-04-01), and the instrument origin units. No arrival date of
  any scored country and no score.
- `tools/realism.mjs:110` (by grep): `ORIGIN_UNITS`, which names the SARS origin unit `CHN-1180`.
- `tools/heldout-guard.mjs:1-30`: the guarded paths and patterns.
- `docs/package-10-plan.md` lines read as listed in §13.1, which mention the held-out references and the exposure
  procedure; §9.2 and §9.4 were not read.
- Web search summaries (no page opened): one search for Fraser C et al. PNAS 2004 ("Factors that make an infectious
  disease outbreak controllable"), whose results name SARS among its four diseases and gave no value; the other searches
  (He 2020 and its correction; Fraser 2009; presymptomatic H1N1 transmission; Presanis 2009; Wu 2010; Louie 2009) were for
  in-sample diseases, and none of their results showed a SARS or mpox fact.
- **Designer outputs on the held-out presets** (logged at review; §13.1's correction): the planner read
  `p11/epi-faithful/pool-final.txt` (SARS-like and mpox-like parameter sets run on one isolated pool: no travel, no
  arrival data, no country), `p11/epi-faithful/presets.mjs` (those parameter sets), `make-epi.mjs`, and
  `p11/validation-first/vf-check.mjs` lines 1–70. **No §2.2 value was taken from, or adjusted after, these outputs**:
  every SARS-like and mpox-like value comes from its named within-setting source by §2.1's rules; for example the
  mpox-like at-risk share 0.013 comes mechanically from Natsal-3's Table 2, not from epi-faithful's 0.5% runs. The
  judge reported reading only in-sample designer outputs (§13.3).
- **General knowledge.** The SARS-like and mpox-like values of §2.2 marked "[V]" come from the planner's recollection of
  within-setting natural-history papers (Lipsitch 2003, Donnelly 2003, Leung 2004 and 2006, Fraser 2004, Guzzetta 2022,
  Ward 2022, Riser 2023, Patel 2022, Natsal-3) and from the validation mapper's logged search summaries. No arrival date,
  country list or world total of either outbreak was recalled or used.
- Not opened or run: `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, `tools/realism-v*.json`, `tools/heldout-ladder.json`, `SPEC-HISTORY.md`, README.md (no
  line), `tools/realism.mjs` with any held-out flag, spec-check's `--extract`, `--show` or `--list`. No `npm test`, smoke,
  build or identity suite; no git write; no recursive grep over the repository.

### 13.3 The planning run's other agents (as they reported; for the same exposure entry)
- **The judge:** `docs/package-10-plan.md` (two single-file greps; lines 700–760); `src/sim.js` lines 2524–2545 and
  2655–2680 and greps; `src/official.js:225-232`; the designers' in-sample outputs. No held-out-adjacent read.
- **The engine mapper:** `src/sim.js` header lines 1–440 (it mentions that the held-out rows were neither computed nor read
  in earlier calibrations, `src/sim.js:200-202`); `tools/heldout-guard.mjs:1-60`; `docs/package-10-plan.md` (a count-only
  grep and lines 1–66, 683–810, 994–1092, 1369–1390, 1789–1840); `tools/identity.mjs`; prototype processes under the
  guard reading `tools/baseline-v8/zdata.json` and `src/official.js` only.
- **The observer and UI mapper:** `src/index.html` on main in full (line 142 names the held-out sources); `src/app.js` on
  main lines 6502–6643 (the guide's data line names them), line 6311 to 160 characters (the realism table's header), lines
  6448–6464 (the ids `regions.holdout` and `regions.holdoutDetail`); grep counts in lines 6050–6730; `tools/zdata.mjs`
  (paths); `docs/package-10-plan.md` lines 1–1828.
- **The validation mapper:** `tools/realism.mjs` code (header, instrument, sets, the held-out row construction; comments
  naming the SARS and mpox origins and variants), `tools/heldout-guard.mjs`, `SPEC.md` sections 0.3, 2.12–2.13 (including
  the SARS 2003 Beijing reporting figures 37 → 339), 7.3–7.5 and Appendices A and B, `docs/package-10-plan.md`,
  `test/realism.test.mjs` (grep only), `tools/realism-p9-after.json` (in-sample rows, under the guard), `ls data/raw`, and
  web search summaries for SARS and mpox natural-history papers plus one fetch of Lipsitch 2003 (PMC2760158) restricted to
  the serial interval and R. It saw no arrival date.
- **The designers** (reuse, epi-faithful, validation-first): their prototypes read `tools/baseline-v8`, `src/official.js`
  and, through `loadReferences`, the COVID-19 and H1N1 references only, under the guard; epi-faithful ran SARS-like and
  mpox-like parameter sets on one isolated pool (`pool-final.txt`; no travel, no arrival data); no designer ran a
  SARS-like or mpox-like world. Their own reports, which the planner did not see, are the record of their other reads.

### 13.4 The review's agents (as they reported; for the same exposure entry)
- **Critic A (epidemiology and engine).** Held-out-adjacent: web search summaries of Ward T et al. BMJ 2022 (UK
  contact tracing: 2,746 PCR-confirmed UK cases from 6 May to 1 August 2022; incubation 7.6 and 7.8 days; serial
  interval 8.0 and 9.5 days; 53% (43–62%) presymptomatic; 10 of 13 linked pairs; no arrival date or country list) and of
  Guzzetta G et al. EID 2022 (the first 255 PCR-confirmed Italian cases; 9.1, 12.5 and 2.43); a WebFetch of
  wwwnc.cdc.gov/eid/article/28/10/22-1126 restricted to methods and estimates (16 infector–infectee pairs; "assumed no
  presymptomatic transmission"; a net reproduction number for the first week of June; no travel, country or arrival
  content); a WebFetch of Fraser C et al. PNAS 2004 (PMC395937) restricted to parameter values (SARS R0 "2–4" from a
  Hong Kong fit and "just in excess of 1–7" citing Lipsitch; θ "< 11%"; time to symptoms 4.25 days; influenza θ 30–50%);
  a web search for Natsal-3 (no value found; no mpox content). Local reads with no held-out content: `src/sim.js` lines
  455–490, 505–640, 720–760, 1725–1790, 2220–2270, 2427–2465, 2470–2560, 2600–2710, 2900–2930, 3526–3540, 3776–3802,
  3825–3870, 4440–4475, 4534–4545, 4560–4575, and single-file greps that printed header lines 22, 177, 198, 235–236, 308
  and 410 (none held-out); `src/official.js` lines 1–40 and greps; `tools/identity.mjs` lines 170–200, 385–405, 685–705
  and greps; `test/identity-official.test.mjs` lines 1–50; `test/knowledge.test.mjs` greps; `docs/package-9-plan.md`
  lines 838–850 and greps. It ran `p11/critic-epi/stack.cjs` once under `tools/heldout-guard.mjs`, reading only
  `tools/baseline-v8/sim.js` and `zdata.json` (France's `gov` and `health`, and the response-stack arithmetic). In-sample
  web reads: Salje 2020 (PMC7223792), Fraser 2009, White 2009 (NIHMS150495), Wu 2010, Bi 2020, CDC 2007 PSI, Carrat 2008,
  Lessler 2009, Wong 2013 (PMC3809029), Louie 2009, He 2020's correction. Not read: any reference file,
  `tools/realism-v*.json`, README lines 64–493, `SPEC-HISTORY.md`, `SPEC.md`; Lipsitch 2003, Donnelly 2003, Leung 2004
  and 2006, Riser 2023 and Patel 2022. No SARS-like or mpox-like run.
- **Critic B (protocol, identity and integration).** Held-out-adjacent: this plan in full (the SARS-like and mpox-like
  literature values, the admissibility list, the held-out protocol and expectations, and §13.2's instrument settings: SARS
  from China, t0 2002-11-01, first onset in Foshan; the Hong Kong variant and the Metropole cluster; mpox from the UK, t0
  2022-04-01; no arrival date of a scored country and no score); `p11/planner/derive.cjs` in full (arithmetic on the same
  literature parameters); grep COUNTS only, no text, of "sars|mpox" in `p11/*/*.txt` (pool-final.txt 4, pool-out.txt 6,
  pool-out2.txt 4; presets.mjs 4) and awk field counts of pool-final.txt (8 lines, 1 field each); a grep of
  `tools/heldout-guard.mjs` path and pattern lines (5–66: the guarded references, `HELD_OUT_REF`, `HELD_OUT_PATHS`; no
  values); `SPEC.md` grep for "realism-v8|--heldout" printing lines 49, 51, 53 (line 53 names
  `data/reference/sars-2003-first-onset.json` and `mpox-2022-first-cases.json`), 870, 1195, 1650, 1655, 1662, 1712 and
  1792, each cut to 200 characters (rules, flags and file names; no values); `test/realism.test.mjs` grep printing line 28
  (the import of `foldDates`, `SARS_TABLE`, `MPOX_ENDEMIC` from `tools/heldout-refs.mjs`) and lines 446–447 (D-7c);
  `tools/spec-check.mjs:555-600` (item 15; names `tools/realism-v6.json`); `tools/realism.mjs` greps (lines 60, 121–122,
  1122, 1128, 1525, 1598, 1901, 2524, 2568; no held-out content); README.md line NUMBERS only of its `## ` headings (7,
  17, 65, 495, 505, 525, 552, 592, 632) and of the `src/sim.js` file-table row (529), via awk, no text;
  `docs/package-10-plan.md` lines 14–21, 700–810, 990–1060, 1110–1215, 1340–1400 and 1785–1800 and greps (not §9.2 or
  §9.4). Not opened: `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, `tools/realism-v*.json`, `tools/heldout-ladder.json`, `SPEC-HISTORY.md`. Not run:
  `tools/realism.mjs` (any mode), spec-check, `npm test`, the smoke or the build. No git write; no repository write.
- **The finaliser.** Held-out-adjacent: this plan in full (as critic B); grep counts only, no text, of
  "sars|SARS|mpox|Mpox|MPOX" in `p11/*/*.{txt,mjs,json}` (the counts of §13.1's correction); a WebFetch of Natsal-3
  (PMC3899021, a 2013 survey, the source of the mpox-like at-risk share) restricted to the same-sex partner rows of its
  tables, which returned the citation, Table 2's row "At least one male sexual partner in past 5 years" for men aged
  16–74 (2.6%, 95% CI 2.1–3.0%), the lifetime genital-contact row (5.5%) and that the abstract gives no men's figure (no
  mpox, SARS or arrival content). Local reads with no held-out content: `tools/identity.mjs` lines 170–200, 385–405 and
  690–710 and a grep of its `FOG_ADDED`, `P9_ADDED` and observer lines; `src/sim.js` lines 1725–1745 and 4444–4452 and
  greps (filtered to lines after 440, so no header line) for `prototype` and `maxDays`; `docs/package-10-plan.md` at
  `97033d5` (by `git show`, a read) lines 708–716, 1012–1024, 1040–1048, 1134–1142 and 1168–1180; `p11/critic-epi/stack.cjs`
  (read, then run once under `tools/heldout-guard.mjs`, as critic A ran it); `p11/finaliser/arith.cjs` (written and run;
  COVID-like arithmetic only, no file read). Not opened: any reference file, `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, `tools/realism-v*.json`, `tools/heldout-ladder.json`, README.md, `SPEC.md`,
  `SPEC-HISTORY.md`, the designers' output files' text. Not run: `tools/realism.mjs`, spec-check, `npm test`, the smoke,
  the build or the identity suite. No git write; no repository write. No SARS-like or mpox-like value was computed beyond
  derive()'s arithmetic for J32 (b) (D, ε, β, Dh, nSub; no growth or final size).

---

## 14. Review

### 14.1 Verdicts
Two critics reviewed the planner's proposal: **critic A** (epidemiology and engine) and **critic B** (protocol, identity
and integration). Both returned **"sound with amendments"**. The finaliser applied every MUST (none was shown wrong; two
details were corrected, §14.4), the cheap and clear SHOULDs, and recorded the rest with reasons (§14.3). One new
decision, J32, came out of the review.

### 14.2 MUSTs (all applied)

| MUST | Finding | Where applied |
|---|---|---|
| A-M1, B-M1 | `s._pg` as an own member of every simulation fails the observer-mode identity runs (`tools/identity.mjs:396`; `FOG_ADDED.sim` empty and pinned) | J1 (the prototype default, `Object.defineProperty`, own `_pg` only in pathogen mode); §1.2 G-zombie; §3.14 row 2; §4 L0a and L0b; P11-0's own-key assertion (§9); acceptance item 2; a new §11.2 stop ("never fill `FOG_ADDED`") |
| A-M2 | The held-out dependency statement left out people's behaviour (fear acts without responses) and the slight effect of IHR, IFR and OD through the mixing pool | J12; §2.2 notes; H3; §5.7's dependency set (rewritten, with R-H's confirmation at G6); §8.1 §2.14 row; B.1 |
| A-M3 | The held-out secondary rows' orders level was implicit | §5.1 registers `ordersFor(preset)` for every `firstReport` row and the SARS reporting row (COVID-like Late, H1N1-like Never, SARS-like On the count, mpox-like Never), every other lever the zombie instrument's; §5.5; §5.8 step 3 |
| A-M4 | Salje's IHR was the preprint's (2.6%); He 2020's interval | §2.2 (IHR 0.029, 1.7–4.8%; θ interval 0.30–0.57); §2.3 (hs 0.03625, fc 0.2276); the `ihr` grid gains 0.029; A35 lists both as transcription fixes |
| A-M5, B-S (J7) | `ORDER_SCALE` double-counted its anchor | J7 rewritten: the whole stack anchored, `ORDER_SCALE` = 2.2501 (π_full 0.6750); §2.4; M2 rewritten (Rt/R0 = 0.2310; the cap tested at a hand-set `gov` of 1); DC-6; G0 evaluates the formula; B.1 |
| A-M6 | mpox-like estimands mislabelled; Guzzetta's G assumes θ = 0 | §2.2 rows state the estimands truthfully; **J32** (new decision: (a) keep Ward's θ, recommended; (b) θ = 0); §2.2 notes; §2.3 gives both rows; B.1 |
| A-M7 | Discretion left in transcription | §2.1 rule 2: a mechanical tie-break (the abstract's estimate, else the first or primary model; verbal roundings are not estimates) and a subclinical-share rule; SARS-like R0 fixed at 2.9 without the clause; Ward's θ by the abstract; the Natsal-3 table, row, age range and value named (J18, §2.2) |
| B-M2 | Post-measurement changes contradicted H10 | H10 rewritten (changes after G7 only outside the dependency set, by manifest diff; no second pathogen held-out measurement once a row is read); §5.8 step 6 (a "different" zombie row: the file set aside unread, the fault fixed, one logged re-run as an aborted first attempt); §5.8 step 2 and §0's standing list (the single authorised `--heldout` exception, run by I, stdout captured by the wrapper); §10 step 8; §11.2 |
| B-M3 | The freeze omitted the instrument code | §5.8 step 1 and P11-F hash `tools/realism.mjs`, `tools/heldout-guard.mjs` and the wrapper text; **H-17** (harness non-regression on v8's default-list rows and on the synthetic reference) at G2 and G6 |
| B-M4 | §13.1's "0 in each" was wrong | §13.1 corrected with the counts; §13.2 logs the planner's reads of `pool-final.txt`, `presets.mjs`, `make-epi.mjs` and `vf-check.mjs` and states that no §2.2 value came from them; §13.4 for the plan-commit exposure entry (step 0) |
| B-M5 | `world.orders` is also a new kind; J28's "schema unchanged" was inaccurate | J22 (both kinds conditional; the `world.orders` fallback to scenario params and `posture`); J28 rewritten ((1) engine block first, (2) per-mode validation, (3) the P-code check in the adapter's replay); §6.7; X3; §11.2 |
| B-M6 | The README's new section would hold held-out scores unprotected | **H11** (the held-out results subsection is a held-out surface: written by an in-memory script that prints nothing, never printed, re-pointed in memory, reads logged, line range in A35); J24, J29, §5.8 step 4, §8.2, §8.3, acceptance items 5 and 12 |

### 14.3 SHOULDs
**Applied:**
- A-S1, B-S (θ estimand): stated as the COVID-like θ row's mapping step (the approximation; a clinical case's share
  0.386) and in B.1; the clinical-only derivation is a B.2 choice.
- A-S2 (H1N1-like D 0.85): recorded, not changed: the G row states the mixed pairing; a report row
  (`pathogen.nh.h1n1Stages`); B.1; B.2 (stage durations from one source).
- A-S3 (H1N1-like fc 0.49%): a report row (`pathogen.nh.h1n1HospFatality`, predicted to fail); B.1.
- A-S4 (PSI): the PSI pre-selection is limited to respiratory presets and custom diseases; mpox-like pre-selects Never
  with a stated reason; the mapping is called a design choice on the page and in the guide (J8, §2.4, §6.1, §6.5).
- A-S5 (J16): 28 days labelled a COVID-derived design value (J16, §2.4, the guide, B.1).
- A-S6 (Bi 2020): the derivation of 2.7 days recorded (J6, §2.4, §13.1).
- A-S7 (mpox-like scale): an on-screen preset caveat with no held-out fact (§6.1); R-T walks through the SARS-like and
  mpox-like presets after the measurement (§10 step 9). The critic's final-size arithmetic for the mpox-like preset is
  not carried into the plan (EF-18: no held-out preset's final size is printed before the measurement).
- A-S8 (Z/P): the pathogen count is Z/`pop0` with `ownFigures` off (J9, §3.7, §3.14 rows 12 and 14).
- A-S9 (Natsal mapping): stated as a simplification (J18, §2.2, B.1).
- A-S10 (pre-order strength): DC-6 reports it; the guide says so; B.1.
- B-S (authoritative rows): §5.1 and §5.10 step 6 (frozen-engine values are authoritative; step 8's in-sample rows must
  equal them).
- B-S (fallbacks, provenance, git log): §11.2's first stop names only the rows' own fallbacks; J19 records each value's
  source location; G0 and acceptance item 1 check that no `src/sim.js` change precedes the table commit.
- B-S (`model` key): J1; P11-X1 and U11-1.
- B-S (`ZREALISM` slice): a build test (J29, §9).
- B-S (exercise strings and locks): pathogen exercise strings in `ZExercise.STRINGS` keyed by mode, no `ZTerms`
  dependency (J22, §6.7); the leak scan extended with the preset labels and disease names in U11-10, leaving package 10's
  U10-7 unchanged (pre-package checks do not change); the PSI and CFR note, derived-values line and caveat hidden under
  the lock.
- B-S (package-10 changes): a rule in §10 and a stop in §11.2.
- B-S (spec completeness): §8.1 (the three JSON files in §0.2; the CLI flags for item 16; `display` strings for item 15;
  A35 carries no held-out value).
- B-S (README line moves): §8.2.
- B-S (outcome constants, default orders): §2.4 registers `CONTAINED_FRAC`, `maxDays` and `DEFAULT_PARAMS.orders`; J8
  says which level the page uses.
- B-S (EF-18 messages): §5.2 and §9 (`assert.ok` with value-free labels).
- B-S (P11-0b's manifest): §3.14 and §11.2.

**Not applied, with reasons:**
- A-S1's alternative (derive θ from the clinical-only definition): it changes derive(), ε and `ORDER_SCALE`'s input for
  an in-sample preset at the last moment; stating the approximation is the conservative choice (B.2).
- A-S2's alternatives (re-pairing H1N1 R0, G and I): each needs a source judgement the plan cannot verify now and would
  bend the same-source rule; the limit is recorded and reported instead. R-E's transcription check still applies.
- A-S3's alternative (a severity-based IHR source): no verified source in hand; a report row instead.
- B-S (a named fallback per "[V]" row): deleting the clause was the simpler, safer option (no new source chosen now).
- A-S11 needs no change: it confirms Li 2020, Verity 2020, Buitrago-Garcia 2020, Carrat 2008, Lessler 2009, Wong 2013,
  Louie 2009, Fraser 2004, Guzzetta's values, Ward's 53%, derive(), the Euler–Lotka rates (0.1279, 0.2323), the final
  sizes and nSub 8.

### 14.4 The finaliser's checks and corrections to the critics
- **Identity tool** (read-only): the own-key check at `tools/identity.mjs:396` and the world check at `:268` fail on any
  added `_` member in observer mode unless listed in `FOG_ADDED` (empty, `:703`); the ZSim member comparison is at
  `:192`, so `P11_ADDED` must exempt `PATHOGEN` there. `createSim` uses `new Sim()` (`src/sim.js:1728`) and `clone` copies
  own keys (`:4444-4450`), so the prototype default works as J1 says. The plan's citation `:696` for `FOG_ADDED` was
  corrected to `:703`.
- **Arithmetic** (`p11/finaliser/arith.cjs`; critic A's `stack.cjs` re-run under the guard): France `gov` 0.75 and
  `health` 0.85; qZ_FRA 0.5161; π_full 0.67504; `ORDER_SCALE` 2.250131; guidance and isolation alone 0.5310; full order
  with unsaturated tracing 0.1538; hs 0.03625, fc 0.227586. **Correction:** the cap 0.9 is reached at `gov` ≥ 0.99994,
  not the critic's 0.99996.
- **Natsal-3** (a fetch summary of PMC3899021): Table 2, "At least one male sexual partner in past 5 years", men 16–74,
  2.6% (2.1–3.0%), so 0.013 holds; the abstract states no men's figure, so the tie-break goes to the main results table.
- **Package 10's record grammar** (its plan commit): the refusal codes (`schema` before `engine` in its table,
  `:1168-1180`), "`scenario.code` … must equal `ZSim.encode`" (`:1138`), the catalogue (`:1012-1024`) and `posture`
  (`:1045`) confirm critic B's reading. **Correction of scope:** package 11 cannot change how a package-10 build refuses a
  pathogen record; J28 (1) applies to package 11's decode, and X3 records the package-10 build's refusal code.

### 14.5 For the orchestrator
- §0 now has **32 decisions**; the recommendations are J1 (a), J2 (a), J3 (a), J4 (a), J5 (a), J6 (a), J7 (a), J8 (a),
  J9 (a), J10 (a), J11 (a), J12 (a), J13 (a), J14 (a), J15 (a), J16 (a), J17 (a), J18 (a), J19 (a), J20 (a), J21 (a),
  J22 (a) with EF-17 (a), J23 (a), J24 (a), J25 (a), J26 (a), J27 (a), J28 (a), J29 (a), J30 (a), J31 (a), J32 (a).
  The plan gives no reason to depart from any of them.
- §0.1 is left for the orchestrator. The plan commit (step 0) carries §13.2, §13.3 and §13.4 as the planning exposure
  entry, appended to both held-out references by an in-memory script that prints only "appended".
