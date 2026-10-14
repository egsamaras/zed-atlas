# Package 9: governments act on their own figures. The plan

Status: **final, the user's decisions recorded in §0.1.** The planner's proposal of 2026-10-13, reviewed by two critics (both "sound
with amendments") and finalised (§15). It was written in the session scratchpad while package 8 is built on branch
`package-8` in the same working tree (main = `ed7c2f8`, tag v9; package 8's plan is committed and answered, `b646581`
and `0c10c5c`). Nothing in the repository was changed. The orchestrator commits this plan as `docs/package-9-plan.md` on
branch `package-9` after package 8 merges (D9), before any code change, and the user answers §0 first. It builds on three
mappers, three competing designs (Minimal, Faithful, Risk-first) and a judge, whose verdict was Risk-first with parts of
the other two. Every claim about the code was re-checked at the cited line.

**Committed after package 8 merged** (2026-10-14; `main` at `5fe9caa`, tag v10), as D9 asks. Package 8 changed only the page (`src/sim.js` and `src/official.js` are unchanged, so every engine citation holds). Its edits moved `src/app.js` lines after about `:3815` by up to 13 and added to `tools/smoke.mjs` and `SPEC.md` (now 440,668 bytes, 9,332 below the ceiling); citations to those files are as of `ed7c2f8`, and builders re-locate them by their text.

The user asked for **"governments reacting to their own official (under-reported) numbers"**: governments in the
simulated world decide on the figures they actually know, not the truth.

Contents: 0 decisions · 1 scope and guarantees · 2 evidence · 3 the model · 4 determinism and identity ·
5 calibration protocol · 6 held-out handling · 7 cost · 8 UI and fog-view consistency · 9 spec handling · 10 tests ·
11 builders and order · 12 acceptance and stop rules · 13 later packages and known limits · 14 record · 15 review.

"The exact design" below means §3 with D3a as amended. Two scratch engines implement it: critic 1's
`p9/critic-engine/sim-cc.js` (D3a in the draft's form) and the finaliser's `p9/finaliser/sim-s5.js` (D3a as amended).
Both are fully determined, so a faithful build should reproduce their rows exactly (§5.2).

---

## 0. Decisions needed from the user (before any code change)

Fourteen decisions. Each has options and a recommendation. D10 to D14 are new from the review. D5 is split into three
parts, and its ledger part is now D13. Points that standing rules already decide are listed at the end and are not
asked.

**D1. Scope: which government choices read the government's own figures.** Today exactly one government choice
compares a true number with a threshold: martial law, `Z/P > LOCK_Z` (`src/sim.js:2451-2453`). Airports, air partners
and borders already act on announcements (`src/sim.js:2427-2449`), and an announcement is a published first report
(`src/official.js:25`, `:314-317`). Collapse, fall and rebuild are physical events (`src/sim.js:2462-2481`, `3749`).
Detection and leaks are how a government finds out (`src/sim.js:2411-2424`). B.2 #9 (`SPEC.md:2223`) named closures,
air partners, the global alert and surveillance instead, which today have no number to replace.
- **(a)** Martial law, plus the Cleared declaration (D3). B.2 #9 is rewritten to say what was done and what was not.
  Number thresholds on neighbours' figures become a new B.2 item.
- **(b)** (a), plus new number thresholds on neighbours' published figures for closures, air partners and the alert.
  This brings new constants with no evidence behind them, its own prototype and more moving rows.

*Recommendation: (a).*

**D2. What a government's own decisions read.**
- **(a)** Its own count, kept from the day it detects its outbreak under the published figures' rules (§2.13: weekly,
  lagged, under-counted, jittered). The fog view is unchanged. For a country that covered up before announcing, the
  count started before the public series, whose ramp restarts at 0.3 on the announcement (`src/official.js:355`,
  `360-361`). So the two differ for those countries, about half of all announcers (406 of 773 in the Faithful
  design's check runs), and the guide says so.
- **(b)** (a), and `src/official.js` is redefined so that the fog view is the public part of each government's count.
  This amends package 6's frozen definitions (A27, `SPEC.md:2147-2152`), changes the independent check (§4) in the
  same package as the code it checks, and re-measures every `official.*` row.
- **(c)** Published figures only. A government that is covering up can never order martial law. "Martial law cannot
  be hidden" (`src/sim.js:2455`, `SPEC.md:489`) then never fires.

On the prototypes all three give the same calibration results within noise (§2.3). *Recommendation: (a).* (b) is the
most literal reading, but it doubles the code touched; it can be a later package.

**D3. Declaring a country Cleared.** Clearing is decided on the truth: 14 sweeps with `M = 0` (`src/sim.js:3729-3733`),
which also resets the martial-law schedule (`:3733`). At that moment the country's last report can still show active
cases (106 of 1,819 Shambler clearings in mapper A's probe). A reinfected country goes straight back to DETECTED
(`src/sim.js:3652-3658`) and could then order martial law on that stale report. A report published after clearing can
also read data from before the zero streak, because a data day only has to be at or after the previous one
(`src/official.js:357`).
- **(a)** Keep the truth rule. In addition, a government that knows its outbreak (status DETECTED or LOCKDOWN) clears
  only when its latest report shows 0 active **and** that report's data day lies inside the current zero streak:
  `_knAsOf_i ≥ t − zeroDays_i + 1` (`zeroDays`: `src/sim.js:1761`, counted at `:3730`). Every later report then reads
  data from inside the streak or after it. COLLAPSED and HIDDEN countries, and an empty world (`:3730`), clear as
  today. Cleared still means no infection, so arrival seeding (`:3652-3659`) is unaffected.
- **(b)** Truth only, with the stale-report case recorded as a known limit.

*Recommendation: (a).* It changes no band (§2.3). The draft asked for "two latest reports showing 0". That left the
stale case open: both zero reports could carry data days from before a blip just ahead of the streak (critic 1). The
amended rule needs one report rather than two, so it usually clears sooner (more clearings on the §7 set), but it
waits whenever the latest data predate the streak. That closes the case.

**D4. Fixed values, and the freeze.**
- `LOCK_Z` stays `1e-5` (`src/sim.js:485`), now read as the government's reported active cases per head of census
  population (`pop0`): 10 per million. `lockLag` is unchanged.
- **What that means (both critics; measured on the §7 set).** The quantity behind martial law changes in three ways,
  not only from true to reported:
  - today's rule counts true **zombies** over the people still **in the open**, `Z/(S+E1+E2+Z)`
    (`src/sim.js:2451-2453`, `SPEC.md:489`);
  - the new rule counts **active cases**, which include the bitten (`E1+E2+Z`: `SPEC.md:881`, `src/official.js:231`),
    over **census** population;
  - and then counts them late and under-counted, as reported.

  The first two changes make martial law **earlier**, the third makes it later. The switch alone, with the true
  `(E1+E2+Z)/pop0` and no reporting, schedules martial law before today's rule would in 88–93% of schedulings for
  Shambler, Lurker and Revenant (Sprinter 18.5%). Median days from detection to martial law:

  | Strain | Today | Switch alone | Planned (reported) |
  |---|---|---|---|
  | Shambler | 59 | 57 | 86 |
  | Sprinter | 11 | 10 | 26 |
  | Lurker | 46 | 27 | 67 |
  | Revenant | 43 | 39 | 67 |

  Under the planned rule, 10.3% of Lurker schedulings still come while the true `Z/P` is at or below `LOCK_Z`
  (Shambler and Revenant 0.1%, Sprinter 0%): its long incubation fills the count with the bitten. So "`LOCK_Z`
  unchanged" is not neutral. The value was set for a different quantity, and it is kept as a design value. A32
  records this breakdown.
- The 13 constants of `ZOfficial.CONSTANTS` that the count uses are copied into the engine (`src/official.js:53-66`):
  `CADENCE`, `LAG_MIN`, `LAG_MAX`, `A_LO`, `A_HI`, `A_POW`, `STEALTH_K`, `SURV_POW`, `A_CAP`, `RAMP0_C`, `RAMP_DAYS`,
  `NOISE` and `SALT`. A new record, **A32** (package 8 takes A31, `docs/package-8-plan.md:141`), extends A27's freeze
  to the copies. The engine's 16-day ring is plumbing.
- The options:
  - **(a)** None of these values, the clearing rule or "count from detection" is ever tuned.
  - **(b)** `LOCK_Z`, or a new threshold, may be tuned. That lets tuning cancel the feature: for example,
    `LOCK_Z` divided by a typical case share.

*Recommendation: (a)*, approving `1e-5` with the breakdown above stated in A32, the guide's "active cases" (§8) and B.1.

**D5. Hidden option, version and identity** (split into three parts; each is answered on its own).
- **D5a. The option and the version.**
  - A hidden hook `ownFigures`, on by default, like `denial` (`src/sim.js:712`). It is not in `PARAM_META`, scenario
    codes or `setParams` (`:4071-4072`). It is placed last in `DEFAULT_PARAMS`, and its normalising line goes after
    `:718`. Off reproduces v7 exactly.
  - `ZSim.VERSION` goes from "4" to "5" (`:4416`). Scenario codes keep their format and replay differently
    (`SPEC.md:1109`).

  *Recommendation: yes.*
- **D5b. P5-1's reference.** P5-1's own comment says that a package that changes results re-points it to its own
  frozen baseline, with its own approval (`test/identity.test.mjs:3-4`).
  - **(a)** Keep P5-1 on v6, through a new `--hook ownFigures=false` of `tools/identity.mjs`. It then asserts that,
    with the option off, `src/sim.js` gives v6's results on F plus 20 scenarios.
  - **(b)** The documented path: re-point P5-1 to `tools/baseline-v8/sim.js` after the freeze.

  *Recommendation: (a).* After the freeze `src/sim.js` equals `tools/baseline-v8/sim.js` byte for byte (§12 item 1,
  and P6-0). So (b) would compare a file with its own copy until a later package changes the engine. (a) keeps testing
  G-off, a property that can break.
- **D5c. The re-pointed pins and the exemption list.**
  - P6-0 (`test/official.test.mjs:119-126`): the bytes of `tools/baseline-v8/sim.js`, after the freeze.
  - P4-0 (`test/sim-regions.test.mjs:58-87`) gains `ownFigures: false`.
  - The `VERSION` assertions: `test/sim.test.mjs:33` and `:1728`, `test/sim-regions.test.mjs:91`,
    `test/build.test.mjs:76`.
  - `test/regions.test.mjs:268`'s gate `Z.VERSION === "4"`, which would otherwise **silently skip** its check.
  - ENG-3/4's martial-law assertion (`test/sim.test.mjs:999`, `1007`) reads the government's count.
  - `REALISM_FILE` and U4-1 (`test/build.test.mjs:104`, `162-168`), and P5-3 (`:495`), follow
    `tools/realism-v8.json`.
  - H-10 (`test/realism.test.mjs:1033`) stays, and a new H-12 covers `--baseline-v8`.
  - **The identity tool** gets a frozen exemption list, `P9_ADDED`, next to `FOG_ADDED` (`tools/identity.mjs:678`).
    It names exactly `VERSION`, `DEFAULT_PARAMS.ownFigures` and `_internal.REPORT`, plus **`DEMO` if the demo is
    re-picked**. On the exact design the re-pick is certain: seed 436 falls on day 96, outside 100–130 (§2.3). The tool
    compares `DEMO` and the members of `_internal` among its static members (`tools/identity.mjs:161`, `:168-169`), so
    without this entry P5-1 and G1's and G3's identity runs fail. A longer list needs a record.

  *Recommendation: yes.*

**D6. The islands row and the failure path, decided before measuring.**
- New Zealand's rate by day 180 over seeds 1–60 rises from 5/60 to 18–21/60 in all three prototypes (21/60 on the
  exact design), and to 26/60 in a cruder stand-in.
- **On the exact design, seeds 1–10 give 2/10**, at the limit of 2 (`tools/realism.mjs:2143`) with no slack: seeds 3
  and 4 reach New Zealand on days 180 and 173 (critic 1, re-measured by the finaliser). So a faithful build passes by
  one day in one run.
- Any engine change can reshuffle which runs reach it: one prototype against another, with nearly identical code, gave
  0, 1 and 2 of 10 (§2.3). At 0.32–0.35 per seed, a fresh 10-seed draw gives 2 or fewer about 26–33% of the time,
  exactly 3 about 25%, and 4 or more about 40–49%. So option (a)'s allowance is itself exceeded about 40% of the time
  after any change that reshuffles the runs, such as a bug fix.
- The standing rules say an existing target outranks a new package (`SPEC.md:871`), and the package must stop if the
  ladder cannot fix it (`:872`). `ANN_MEAN` at its floor gives 3/10 on mapper C's stand-in and on the exact design
  (critic 1).
- The options:
  - **(a)** Never change the harness row's definition. Report the 60-seed rate in the README and the guide as a known
    loss of realism. If `islands.nz` fails **by one run** (3/10) while every band passes on both sets, ship without
    tuning, with the failure stated:
    - the harness row keeps its `≤ 2` target and shows FAIL;
    - test 6's New Zealand clause allows 3 and cites A32. This is a change to a §7 target. §12 names it as the one
      exception to the stop rule on targets.

    Any other failure (4/10 or more, another clause of test 6, or any band) goes to D11's path. Every `islands.nz`
    measurement, including those after bug fixes, is recorded in order in the `src/sim.js` header and A32. There are
    no silent re-runs.
  - **(b)** No allowance: any failure goes to D11's path.
  - **(c)** Re-base the row now, for example on 60 seeds. This changes a definition after seeing prototypes. Not
    recommended.

  Turning the option off by default is not offered: it would ship the feature unused. Switching between D2's variants
  does not help either, because the bands do not move.

*Recommendation: (a)*, decided together with D10. With both allowances, package 9 could ship with up to three targets
failing by one run each: New Zealand and the two border races.

**D7. The held-out measurement.**
- The held-out rows cannot move by construction. Their instrument runs with responses off (`tools/realism.mjs:389`,
  `398`, `590`), and package 9 changes only runs with responses on (§4). So the held-out rows **cannot validate this
  package**. They are measured only because the engine's bytes change and the bundled scores must be regenerated.
- **(a)** Measure once, after the freeze and after P9-1 passes, into `tools/realism-v8.json`.
  - Compare the `heldout.*` rows with `tools/realism-v7.json`, printing only "identical" or "different" per row id. This
    is §7.5 item 7's form (`SPEC.md:1794`), defined for packages whose results may not change, which holds for these
    rows here.
  - Log the exposure. The README gets a value-free note: "re-measured on v8, identical per row to v7" (§6).
  - A "different" result is a gating bug: stop and report. A second measurement needs the user's approval, and is
    logged as such.
- **(b)** The standard printed measurement, with values (§7.5 item 5, `SPEC.md:1792`). This becomes necessary if D11
  allows a physical ladder step (D11c).

*Recommendation: (a).*

**D8. UI.**
- **(a)** The guide's rules are updated (§8). The country panel names the report that martial law was ordered on: its
  day, data day and count with fog off, and words only in fog.
- **(b)** Guide only.
- **(c)** (a), plus an end-card line on what each covering-up government privately knew, and how many days after the
  true threshold its martial law came.

*Recommendation: (a).* (c) can be a later package.

**D9. Order.** Package 8 is being built in the same working tree. It edits `src/app.js`, `src/styles.css`, the smoke,
`docs/package-6-truth-reads.md`, `SPEC.md`, `tools/spec-check.mjs`, the README and the ledger, but not `src/sim.js`
(`docs/package-8-plan.md:192-198`).
- **(a)** Merge package 8 first, then branch `package-9` from the merged main, so those files' line numbers move
  once.
- **(b)** Start now in a separate worktree, and rebase over package 8.

*Recommendation: (a).*

**D10. Two border races fail on the planned engine** (new; critic 1, measured on the exact design).
- `borders.korPrk` (Shambler from South Korea: North Korea first reached overland from South Korea) and
  `borders.indChn` (Shambler from India, flights off: China first reached overland from India) both give **3/16**,
  against a target of ≤ 2/16 (`tools/realism.mjs:712-716`, `:2187`). v7 gives 0/16 and 1/16.
- They are realism package 1's targets (`borders` is in `PACKAGE1`, `test/realism.test.mjs:33`), and those outrank a
  later package (`SPEC.md:871`).
- The likely mechanism: martial law now comes later. So do its land-border seal (`src/sim.js:2459`) and the
  announcement it forces (`:2455`). Neighbours close their borders on announcements (`:2440-2445`), so they close later
  too.
- The ladder does not fix it. `ANN_MEAN` at its floor of 10 (`SPEC.md:869`), the one lever that acts on announcements,
  gives korPrk 2/16 but indChn 5/16, and New Zealand 3/10.
- The options:
  - **(a)** Accept both as stated losses, allowed in advance as in D6a.
    - Each harness row keeps its ≤ 2/16 target and shows FAIL.
    - A failure by one run each (3/16) ships. The README, the guide and A32 state it with v7's values.
    - 4/16 or more in either row is stop-and-report.
    - No test pins these rows' values, only their presence (`test/realism.test.mjs:121`, `:215-216`).
  - **(b)** Widen the scope: a government seals its land borders on its own count or on its announcement. This is new
    behaviour with constants. It needs its own prototype and plan section, and it lies outside D1a.
  - **(c)** Stop package 9.

*Recommendation: (a)*, decided together with D6. Both misses are one run in 16, and they follow from the feature's own
mechanism. (b) would add an unmeasured rule to fix a side effect.

**D11. The tuning ladder** (new; both critics).
- Every constant on §2.12's ladder is also read by the code that runs with the option off:
  - `REG_WALK_KMD`, `REG_OPEN_E`, `REG_AIR_MIX`, `SEA_FERRY_VOL` and `SEA_BOAT_VOL` are read when the world is built,
    with responses off too (`src/sim.js:929`, `:952`, `:990`, `:1236-1239`, `:1575`, `:1593`);
  - `REG_LOCK`, `ANN_MEAN` and `IMPORT_P` act only with responses on (`:2913`, `:2006`, `:3702`).
- So any ladder step breaks:
  - G-off, P9-0, P5-1 and P4-0, which compares responses-on runs with v5 (`test/sim-regions.test.mjs:58-87`);
  - the constant pins P3-1 and P4-1 (`test/sim.test.mjs:1727-1731`, `test/sim-regions.test.mjs:93-96`);
  - the identity tool's static comparison of `CONSTANTS` (`tools/identity.mjs:161`, `:169`).

  A physical step also breaks G-resp, P9-1, the COVID and H1N1 rows and the held-out identity. D7a would then print
  "different" for a legitimate reason.
- The options:
  - **(a)** Package 9 takes no ladder step. Any band or target failure beyond D6a's and D10a's allowances is
    stop-and-report, with the measured rows. G-off, G-resp, P9-0, P9-1, P5-1 and D7a hold as written.
  - **(b)** Only the response-only levers (`REG_LOCK`, `ANN_MEAN`, `IMPORT_P`), an exception to §2.12 item 3's order.
    - G-resp, P9-1 and D7a survive.
    - G-off, P9-0, P5-1 and P4-0 are re-based on a frozen v7 copy with that one constant changed.
    - P3-1 or P4-1 is edited, and `P9_ADDED` gains that constant.
    - Each change goes under A32.
  - **(c)** The full ladder: as (b), but a physical step also moves the COVID, H1N1 and held-out rows, so D7 becomes
    D7b.

*Recommendation: (a).* On the exact design every band passes (§2.3). The only failures are D6's boundary row and
D10's two rows, which the ladder does not fix.

**D12. If package 9's spec text does not fit** (new; critic 2).
- Package 8 adds about 4 KB to `SPEC.md` and stops at 5,000 bytes (`docs/package-8-plan.md:143-144`). So `SPEC.md`
  lands near 440 KB, leaving about 9,100–10,100 bytes under the 450,000 ceiling (`tools/spec-check.mjs:25`). The draft
  estimated about 10 KB for package 9. A25's trigger is spent, so a rise needs the user
  (`tools/spec-check.mjs:521-529`).
- S re-measures `SPEC.md` after package 8 merges. S's budget is the smaller of 8,000 bytes and
  (449,000 − that size) (§9).
- If the text still does not fit:
  - **(a)** Trim: the evidence stays in this plan and A32 cites it. No rule is dropped. If the rules alone do not fit,
    stop and report.
  - **(b)** Move a named block, for example §2.12's evidence paragraphs, to `SPEC-MAP.md` under a new record.
  - **(c)** Raise the ceiling, with a new record.

*Recommendation: (a).*

**D13. Re-pointing the citation ledger** (new; was inside D5).
- The ledger holds 615 entries (`tools/spec-cite-ledger.json`). The files package 9 edits carry most of them:
  `src/sim.js` 186, `tools/realism.mjs` 111, `src/app.js` 46, `README.md` 43, `test/realism.test.mjs` 39,
  `tools/smoke.mjs` 20, `test/sim.test.mjs` 18, `test/build.test.mjs` 15, `test/sim-regions.test.mjs` 13,
  `build.mjs` 12, `tools/identity.mjs` 9, `test/regions.test.mjs` 5 and `test/identity.test.mjs` 4.
- Package 8 asked the same question for one file, and it stops at anything but 14 moved entries
  (`docs/package-8-plan.md:19`, `:165`).
- The options:
  - **(a)** Extend A28 U3's method to every file package 9 edits, with a per-file expected count and hand
    re-citation of entries whose cited text changes (§11.1).
  - **(b)** Narrower: re-point only `src/sim.js`, `tools/realism.mjs` and the test files. The edits to `src/app.js`,
    the smoke and the README must then be line-neutral.

*Recommendation: (a).*

**D14. Smoke fixtures that depend on outcomes** (new; critic 2).
- `ROUTE_CODE` was chosen because its run reaches air, land, sea, fixed-link, point and split countries
  (`tools/smoke.mjs:2346`). Package 8's U8-1 to U8-3 use it. `ICELAND` is "the contained Shambler" of the hash checks
  (`tools/smoke.mjs:1549`).
- On the exact design both keep their stated property (the finaliser's probe):
  - `ROUTE_CODE` falls on day 94 (v7: day 115). First arrivals: by air 117, over land 65, by sea 4 and by fixed link 2.
    It reaches 18 point and 37 split countries.
  - `ICELAND` is contained on day 73, as on v7.

  Finer facts, such as a chain's chips or a day-60 pick, may still move.
- In step 1, P probes every fixture on E's G1 engine in a scratch build.
- If a fixture loses its stated property:
  - **(a)** re-pick it under the same stated criteria, recorded in A32 with the old and new codes;
  - **(b)** stop and report.

*Recommendation: (a).*

**Not asked, because standing rules decide them:**
- every band must pass on the §7 set **and** the 230-run set (`SPEC.md:851`), and the 60-seed New Zealand figure is
  already a report row (`tools/realism.mjs:2146`);
- the demo is re-picked if seed 436 fails §3.1's criteria or preferences (`SPEC.md:874`), with no setting tuned for
  the demo. On the exact design it does (§2.3). D5c covers what that does to identity;
- every timing is judged on a quiet machine, at a 1-minute load of 3.0 or less (`SPEC.md:1854`);
- the user's machine-sharing rule: no `npm test`, `test:perf` or smoke while the background experiment runs (§11);
- merging, tag v11 and republishing need the user's approval.

The tuning ladder and the spec ceiling are now asked as D11 and D12. The relayed requests of these planning runs ("do
all of them please") are not read as answers to §0.

---

### 0.1 The user's answers (2026-10-13, before the plan commit and before any code change)

After a summary of the decisions and the cost (martial law weeks later; outbreaks worse within their bands; `borders.korPrk` and `borders.indChn` at 3/16 against ≤ 2/16; `islands.nz` at its limit), the user answered **"go ahead with the recommendations"**: D1 (a), D2 (a), D3 (a) as amended, D4 as recommended (`LOCK_Z` 1e-5 on reported active cases over `pop0`, never tuned, the copied reporting constants frozen), D5a yes, D5b (a), D5c yes, D6 (a), D7 (a), D8 (a), D9 (a), D10 (a), D11 (a), D12 (a), D13 (a), D14 (a). The three stated losses (D6a's one-run allowance for `islands.nz`, D10a's for the two border races) are accepted in advance; anything beyond them stops the package.

### 0.2 The user's decisions after stage A (2026-10-14, before the changes they allow; U4 after the final review)

R-O's round-3 review of E's engine (G1 identical: P9-0, P9-1, P5-1, P6-1I, P4-0 and the 1,280-run identity acceptance with and without the observer) found three gaps in this plan. The user answered **"go ahead"** to each recommendation:

| # | Decision |
|---|---|
| U1 | **D10a extends to `test/sim.test.mjs` R2.** D10a's "no test pins these rows' values" was wrong: R2 asserts both border races at ≤ 2/16 (`closed <= 2`, `hk <= 2`). Its two clauses allow 3 and cite A32, as D6a does for test 6's New Zealand clause; 4 or more still fails. |
| U2 | **D14a extends to outcome-dependent test fixtures in `test/`:** P3-10 (Uruguay cleared after announcing by day 400; Shambler from Brazil, seed 2), P6-2 (every run beyond day 100; Sprinter from Brazil, seed 3) and P6-3 (a country cleared while denying; Shambler from Brazil, seed 3) are re-picked under each test's own stated criteria, recorded in A32. The user was told that a government covering up now rarely clears while denying (Brazil origins, seeds 1–30 of three strains: 0 in 90 runs, against 13 in 12 of 90 with the option off; still seen from India). |
| U3 | **ROUTE_CODE's re-pick counts as a D14 re-pick.** It keeps its stated property, but its chain's middle step is now India, whose taller panel fails U8-2's fog-off 1,024×768 row; it is re-picked to a code on which every check that uses it passes. |
| U4 | **P4-11 compares with `ownFigures: false`, as P4-0 does (D5c's reasoning).** Found by the final review (2026-10-14): E had narrowed P4-11 (`test/sim-regions.test.mjs`, the new engine against baseline v5's `explain()` with regions off) to the option off without approval or record; with the option on its comparison cannot hold, because martial law's timing changes. The user approved it after the fact ("go ahead"); it is recorded as a deviation in A32, with SPEC's P4-11 line and the README updated. |

Not asked (covered by D14a): U7-8's "the" page and U7-9/U7-10's US Sprinter seed lost their stated properties and are re-picked. Test-only strengthening from R-O (a lag-13 country in P9-5 (v)'s first block; a P9-5 (i) control that tells the recorded basis from the latest report) is E's work under this plan.

## 1. Scope and guarantees

**What changes (if D1–D3 are answered (a)).**
- Only `src/sim.js` changes behaviour. It keeps a **government's count** for every country that has detected its
  outbreak: the reported active figure, computed by §2.13's publication rules from the detection day.
- Martial law is scheduled when that count, divided by `pop0`, passes `LOCK_Z`.
- A government that knows its outbreak declares Cleared only when its latest report, with data from inside the zero
  streak, shows none.

**What stays the same:**
- every other government choice and every physical rule (§3.5);
- `src/official.js` (sha256 `20917397…`);
- the fog toggle, which only changes what is displayed;
- scenario codes, ZDATA (`e125cde4…`), data and curation.

**Guarantees, each tested (§4). G-off and G-resp hold because D11a takes no ladder step:**
- **G-off.** With `ownFigures: false` the engine is bit-identical to `tools/baseline-v7/sim.js`.
- **G-resp.** With responses off it is bit-identical to v7 even with the option on. This is why the COVID, H1N1 and
  held-out rows cannot move.
- **G-rng.** No new random stream and no new draw.
- **G-clone.** Clones, live stepping, `runHeadless`, futures and ghosts give the same results.
- **G-view.** With fog on or off, the simulation is identical (U6-2, unchanged).

**Out of scope:**
- number thresholds on neighbours' figures (D1b);
- sealing land borders on a government's own count (D10b);
- reading neighbours' status from the previous evening;
- reopening closures when figures fall;
- collapse or rebuild on reported figures, which never reach today's collapse threshold (mapper A: at most 0.41 of
  it);
- surveillance acting on reports;
- redefining the observer (D2b).

---

## 2. Evidence

### 2.1 Where governments read the truth today (all verified, critic 1 included)

| Choice | Reads | Lines | Package 9 |
|---|---|---|---|
| Martial law | true `Z/(S+E1+E2+Z) > LOCK_Z` | `src/sim.js:2451-2453` | **reads the government's count** |
| Cleared | true `M = 0` for 14 sweeps | `:3729-3733` | **plus a zero report from inside the streak (D3a)** |
| Airports, air partners, borders | announcements (`announceDay`) | `:2427-2449` | unchanged: already public |
| Global alert | the first announcement or zombie flight | `:1996`; `SPEC.md:525` | unchanged: already public |
| Cordons | announced or LOCKDOWN, and `lockAt` for hot zones | `:2513-2519` | follows martial law automatically |
| `resp`, κ, σ, π, tarmac | the true `detectDay` | `SPEC.md:524` | unchanged ("fights quietly") |
| Collapse, rebuild, fall | true `Z/P`, open people | `:2462-2481`, `:3749-3759` | unchanged: physical |
| Detection, leaks | true Z and E | `:2411-2424` | unchanged: how a government finds out |
| Fear, hiding, learning | true attacks | `SPEC.md:533` | unchanged: people, not governments |

### 2.2 Why the change matters (mapper probes on scratch copies; in-sample)

- When martial law was truly scheduled, the published active count was a median 0.2–7.4% of the true one. A
  published-figure trigger at `LOCK_Z` crossed a median 13–31 days later, or never (mapper A). Mapper B found a median
  21 days, and never in 7% of cases.
- 6–31% of schedulings came while a government was denying, with nothing published (mapper A). That is why D2
  matters for cover-ups.
- Under the change, the median days from detection to martial law (Faithful) are below. On the exact design the
  figures are close: D4's table, which also separates the quantity switch from the reporting delay.

  | Strain | Before | After |
  |---|---|---|
  | Shambler | 55 | 83 |
  | Sprinter | 11 | 24 |
  | Lurker | 44 | 66 |
  | Revenant | 42 | 67 |

- The share of martial-law declarations that forced an announcement falls (Faithful):

  | Strain | Before | After |
  |---|---|---|
  | Shambler | 9.4% | 0.7% |
  | Sprinter | 23% | 2.7% |
  | Lurker | 16% | 4.3% |
  | Revenant | 12.8% | 1.6% |

  Cover-ups now usually end by delay or leak before the count crosses. Fewer forced announcements also means later
  border closures by neighbours: D10.
- Surveillance gains a second channel: a higher case share means earlier martial law. On the §7 set, surveillance
  ×0.25 → ×4 contains 2 → 6 of 30, against 4 → 8 today. §7 test 8 still holds (`SPEC.md:1600`).

### 2.3 The prototypes and the exact design (in-sample planning reads, recorded as package 6 recorded its §3.10)

All three designs build the same engine core: martial law on the reported active count over `pop0`, `LOCK_Z`
unchanged, no new draws. "Prototypes" gives the range across them. "Exact" is critic 1's re-measurement of §3 with
D3a, confirmed by the finaliser with D3a as amended. The amendment changed only Shambler's HLnc in the third decimal
(§7 set 0.804 → 0.803, 230-run set 0.801 → 0.802) and one report-only `denial` detail. The shipped values are from
`SPEC.md:857-862` and `:991`.

| Row | Shipped (v7) | Prototypes | Exact | Band or target |
|---|---|---|---|---|
| Shambler contained, §7 set | 7/30 | 4/30 (all three; stand-in 3/30) | 4/30 | ≥ 3/30 |
| Shambler contained, 230-run set | 23% | 16.1–17.0% | 16.5% (38/230) | ≥ 10% |
| Shambler HLnc, §7 · 230 | 0.829 | 0.802–0.804 | 0.803 · 0.802 | ≥ 0.65 |
| Sprinter median fall day, §7 · 230 | 119.5 · 120 | 102–104.5 · 104–105 | 102 · not run | ≤ 220 |
| Lurker reached · contained | 174 · 0% | 174 · 0.4–0.9% (230) | 174 · 0/30 (§7) | ≥ 120 · ≤ 25% |
| Revenant fell, §7 · 230 | 83% · 87% | 97–100% · 97.8–98.7% | 29/30 · 98.3% | ≥ 40% |
| Revenant HLnc, §7 · 230 | 0.482 · 0.486 | 0.458–0.467 · 0.466–0.467 | 0.463 · 0.467 | ≤ 0.5 |
| New Zealand by day 180, seeds 1–10 · 1–60 | 0/10 · 5/60 | 0–2/10 · 18–21/60 (stand-in 5/10 · 26/60) | 2/10 (days 180, 173) · 21/60 | ≤ 2 · report |
| Paraguay · Iceland · Nigeria | 7/10 · 18/20 · 0/20 | 8/10 · 17–18/20 · 0/20 | 8/10 · 17/20 · 0/20 | ≥ 6 · ≥ 10 · ≤ 2 |
| `borders.korPrk` · `borders.indChn` | 0/16 · 1/16 | not measured | **3/16 · 3/16** | ≤ 2/16 each |
| `regions.holdout` | 126 | not measured | 125 | ≥ 120 |
| `tail.brazil` median (modes low/mid/high/never) | 2.97% (50/5/17/0) | 2.93–2.95% (47–48/4–6/18–21/0) | 2.88% (52/4/16/0) | PASS |
| Demo 436: mapped countries on day 20 · fall day | 11 · 110 | 15 · 96–103 | 15 · 96 | 8–16 (re-pick 10–14) · 100–130 |

Rows measured only on the exact design, all passing: `tail.world` 29.7% (20–35%); `tail.bigFallen` 3.07% (1–5%);
`denial.lagGov`; `flights.bitten1000` 0.38% (< 1%). Test 6's other clauses hold: Japan's median first day (176.5) is
after Paraguay's (118), and New Zealand comes after Paraguay in 8 of 8 runs. The v7 values of `regions.holdout` and the
border races were re-measured on `tools/baseline-v7/sim.js` with the harness's own functions (critic 1).

**Variants.** Faithful's published-only variant (D2c) and Minimal's strict variant gave the same rows. Faithful
without its clearing rule (D3b) gave the same Shambler and New Zealand rows. On the exact design, D3a in either form
moves no band.

**Single seeds are unstable.** One prototype engine against another, with nearly identical code, gave New Zealand 0,
1 and 2 of 10, and demo fall days 97, 103 and 96. A one-day shift in one country's martial law reshuffles the world.
So §5.2 gives both a range and the exact value, and the demo re-pick is certain.

**Machine load.** The prototypes ran at a load of about 45–55; critic 1 and the finaliser at about 2–3. Timings are
usable only as ratios within one process.

### 2.4 A real-world anchor for 10 per million (to be checked by R-E; never gating)

The candidate is: 2020 national lockdowns were ordered at about 0.4 confirmed cases per million (India, 24 March) to
about 150 (Italy, 9 March). These are cumulative confirmed cases, not active ones. **Nobody has verified this yet.**
A32 quotes it only after R-E checks the sources. `LOCK_Z` keeps its value whatever R-E finds, because it is a fixed
design value (D4), so R-E's check gates nothing.

---

## 3. The model

### 3.1 Where it lives

The count lives inside `src/sim.js`, for three reasons:
- the scores' fresh-or-stale fingerprint covers only `src/sim.js` and ZDATA (`build.mjs:18-19`, `127-130`);
- futures, ghosts and `runHeadless` run engine clones with no observer (`src/app.js:4606-4610`;
  `src/sim.js:4324-4330`);
- calling `ZOfficial` from the engine would reverse A24 and A26 (`SPEC.md:2126-2145`).

### 3.2 State (created only when `params.responses && params.ownFigures`; call this `kOn`)

`kOn` is fixed at creation: `setParams` accepts only `PARAM_META`'s response levers (`src/sim.js:4071-4072`), and
neither flag is one. So with the option off, or with responses off, no new member exists. This keeps identity in
observer mode (`tools/identity.mjs:371`) with `FOG_ADDED` empty.

The arrays are top-level typed arrays, which `clone()` copies (`src/sim.js:4294-4297`):
- `_knRing` (Float64, 16·n);
- `_knN` (Int32; reports so far);
- `_knPub`, `_knAsOf`, `_knT0` (Int16, −1);
- `_knAct` (Float64; the latest reported active);
- `_knDown`, `_knDownPrev` (Uint8);
- `_knSeed` (Uint32), `_knOff` (Uint8), `_knLag` (Int16), `_knBase` (Float64);
- `_knLockPub`, `_knLockAsOf` (Int16) and `_knLockAct` (Float64): the report martial law was scheduled on (D8);
- `_knLast` (number, −1).

The draft's `_knZero` counter is gone: D3a as amended reads `_knAct`, `_knAsOf` and the existing `zeroDays`. The arrays
take about 36 KB per simulation. The copied constants are one frozen object, `REPORT` (13 values plus `RING: 16`,
which must exceed the largest case lag, 14), exposed as `ZSim._internal.REPORT` (`src/sim.js:4421`).

### 3.3 The count: `Sim.prototype._knowStep(t)`

**When it runs.**
- Each day after `stepFlightList` (`src/sim.js:2320`), before `_writeRow`.
- Again, as a re-sample, after `seedOutbreak` writes its row (`:2148`).
- It is a no-op unless `kOn`. It may return at once while no country has `detectDay ≥ 0`, since the ring is never
  read before then.

**What it does.** It is `src/official.js:299-381` restricted to the active figure, with `announceDay` replaced by
`detectDay`, and with the same order of floating-point operations so the results are bitwise equal (§4, L3):

- **Setup.** At creation:
  - `seed_i = hash32(hash32(seed >>> 0, SALT), i)`, using the engine's `hash32` (`:411`);
  - `off_i = seed_i mod CADENCE`;
  - `lag_i = round(LAG_MIN + (LAG_MAX − LAG_MIN)(1 − g_i))`;
  - `base_i = A_LO + (A_HI − A_LO)·h_i^A_POW`.
- **The ring.** On day *t*, `ring[t mod 16][i] = E1_i + E2_i + Z_i`.
- **Government down.** `down_i` is `govDownOf` (`:2301`).
- **Known.** A government knows its outbreak when `detectDay_i ≥ 0` and `detectDay_i ≤ t`.
- **Reporting.** `reporting = ¬down ∧ ¬(FALLEN ∧ fallDay_i < t)`.
- **Which report.** At most one report a day (none if `_knPub_i = t` already). The first rule that applies wins:
  - (a) the first report, when `N = 0`, whatever the status;
  - (d) a resumption, when the government was down at the previous sample and is not now, and is reporting;
  - (c) the final report, when FALLEN, `fallDay = t` and not down;
  - (b) the weekly report, when reporting and `t mod 7 = off_i`.
- **Data day.**
  - For (a) and (d), the data day is `dd = t`, and the ramp restarts: `t0 = t`.
  - For (b) and (c), the data day is `dd = max(asOf, t − lag_i)`.
- **Case share.** `a_c = min(A_CAP, base_i·(1 − STEALTH_K·stealth)·surveillance^SURV_POW·(1 − (1 − RAMP0_C)·e^(−(t − t0)/RAMP_DAYS)))`.
  Stealth and surveillance are read live on the report day.
- **The reported figure.** Report *k* sets
  `act = min(A_CAP·A(dd), a_c·A(dd)·exp(NOISE·(2·hash32(seed_i, 3k+2)/2^32 − 1)))`.
- **Bookkeeping.** `N++`.

### 3.4 The decisions that read it

- **Rule 5** (`src/sim.js:2453`). When `kOn`, the condition `zp > LOCK_Z` becomes `_knAct_i / pop0_i > LOCK_Z`.
  - On scheduling, the report it used is recorded in `_knLockPub`, `_knLockAsOf` and `_knLockAct`.
  - The rest is unchanged: the forced announcement, LOCKDOWN, `lockDay`, the seal (`:2454-2459`), and hot-zone
    cordons (`:2517`).
  - The true `zp` stays computed for collapse and rebuild (`:2462`, `:2473`).
  - The count is the end of the previous day's (or older), so a detection made today orders martial law tomorrow at
    the earliest.
- **Clearing** (`:3729-3730`, D3a). When `kOn`, a country in DETECTED or LOCKDOWN clears only if, in addition,
  `_knAct_i === 0` and `_knAsOf_i ≥ t − zeroDays_i + 1` (with `zeroDays_i` already counting today, `:3730`), or the
  world is empty. P9-5 (v) pins the phase between the ring's write and the status sweep. The resets at `:3733-3735` are
  unchanged; E rewrites the comment at `:3733`, "(Z/P > LOCK_Z)", to name the government's count.
- **The `lockdown` event** (`:2458`). When `kOn`, its data gains `basis: {pub, asOf, active}`. With the option off,
  the event data is byte-identical. An event-data literal holding a double is the V8 fault's pattern
  (`docs/v8-maglev-fault.md:13-15`), so §4 tests it under both flag settings.

### 3.5 What still reads the truth, and why

Everything else in §2.1's table. Closures and the alert already act on public announcements. Collapse, rebuild and
fall are what physically happens; a collapsed government's figures are frozen, so rebuild has no reported input.
Detection, leaks, imported cases and zombie flights are the process by which a government learns. People's fear,
hiding and learning follow the attacks they see.

### 3.6 The government's count and the fog view

- The fog view publishes from the announcement day; the government's count runs from the detection day.
- For a country that announces on its detection day, the two are **identical**: every report, data day and active
  value. P9-2b checks this.
- For a country that covered up first, the count ran ahead of the public series: the government knew, the world did
  not. This is the intent of D2a, and the guide says so (§8).
- A country cleared while denying has a count but no public series.

---

## 4. Determinism and identity

| Layer | Proof |
|---|---|
| **L1 option off** | **P9-0** (a child process under the V8 flag, below): for each preset × `076`, `356`, `566` × seeds 1–2, `ownFigures: false` against `tools/baseline-v7/sim.js` gives the same outcome, flight records, `history`, `hist`, events and event data, and air streams. P5-1 is kept on v6 through the hook (D5b): the same property over the identity suite, F plus 20 scenarios. P9-0 largely overlaps P5-1; it stays because it compares with v7 directly. |
| **L2 responses off** | **P9-1** (the same child): with `ownFigures: true` and responses off, the engine equals v7 on the COVID and H1N1 instrument settings (`EPI_STRAIN`, `travelPolicy: 0`, 20 bitten, Hubei and Veracruz regions, seeds 1–3) and on every preset from `076`. It never uses a held-out origin. **P9-1b** (in-process, structural, no held-out read): with responses off, for every inhabited origin, no `_kn*` own property exists and `_knowStep` returns at once. Both must pass before any held-out read. |
| **L3 independent check** | **P9-2a:** the engine's count equals `ZOfficial` run on a façade whose `state.announceDay` is `state.detectDay`: `N`, `pub`, `asOf` and `active` bitwise, on every country-day. Risk-first found 0 mismatches in 275,124 country-days. **P9-2b:** for countries with `announceDay = detectDay`, the count equals the unmodified fog view (Risk-first: 0 in 46,023). Runs: each preset × Brazil, India × seeds 1–2, plus a mid-run `seedOutbreak` and a re-seeded CLEARED country. |
| **L4 constants** | **P9-3:** `_internal.REPORT`'s 13 copied keys equal `ZOfficial.CONSTANTS`, and `REPORT.RING > LAG_MAX`. |
| **L5 clones and paths** | **P9-4:** a clone on day 40 continues identically, its `_kn*` arrays included. `runHeadless` equals `createSim` with `step(1)`. A future in the page still equals `runHeadless` (U4-8). Its option-on event comparison runs both at V8's defaults and in the flagged child. |
| **L6 purity of the count** | **P9-6:** deep snapshots of every own property except `_kn*` are identical before and after a same-day `_knowStep(t)`. |

- **No new randomness.** The jitter is a hash of the seed, the country and the report index. Nothing draws on any
  stream.
- **The V8 flag.**
  - P9-0 and P9-1 compare against v7, so they run in a child process under `--no-maglev-escape-analysis` that states
    its flags on its first line, as P5-1 does (`test/identity.test.mjs:8-9`, `:16-25`). `NODE_OPTIONS` cannot carry
    the flag (`docs/v8-maglev-fault.md:23`).
  - Every other test keeps V8's defaults (A24, `SPEC.md:2129`).
  - The fault was never seen in engine B (`SPEC.md:2130`). But `basis` adds the fault's pattern to B. So if P9-4's
    event comparison differs only at the defaults, that is the fault reaching the shipped engine: stop and report,
    never mask it with the flag.
  - The identity acceptance runs (§11) use the tool, which runs under the flag.
- **The identity tool.**
  - It gains `--hook name=value`, merged into every `createSim` and `runHeadless` call on both sides. The value is
    parsed as JSON, so `false` is a boolean: the string "false" would read as on (`src/sim.js:712-718`'s `!== false`
    pattern). An old engine keeps an unknown param as is (`src/sim.js:694`), so the two sides' `params` stay equal.
  - Its first lines print the effective `sim.params.ownFigures` on both sides, and P5-1 asserts that line.
  - It gains `P9_ADDED` (D5c).
  - Its default `--a` stays v6 (`tools/identity.mjs:148`).
- **P6-1I** compares a byte copy of `src/sim.js` and is unchanged.

---

## 5. Calibration protocol

### 5.1 Frozen before measuring

These do not change: ZDATA, data and curation; presets; the 34 targets, seeds and row definitions; D4's values; and,
under D11a, every ladder constant. The only engine changes after G1 are bug fixes and the demo re-pick (a static,
covered by D5c's `P9_ADDED`).

### 5.2 Pre-registered predictions

"Range" comes from §2.3's prototypes. "Exact" is what a faithful build of §3 with D3a as amended should reproduce. At
G2, a result outside a range is reported, and is not a stop by itself. A result that differs from "Exact" means the
build or the scratch reference deviates from §3; R-O finds which before C goes on. The finaliser's reference is
`p9/finaliser/sim-s5.js` (sha256 `b6e7fdc6…`), kept in the session scratchpad.

| Row | Range | Exact | Risk |
|---|---|---|---|
| Shambler contained, §7 set · 230 | 3–5/30 · 14–19% | 4/30 · 16.5% | §7 set near-limit (count margin 1) |
| Shambler fell · HLnc, §7 · 230 | 0 · 0.79–0.82 | 0 · 0.803 · 0.802 | low |
| Sprinter fell · fall day (§7) | 100% · 100–108 | 30/30 · 102 | low |
| Lurker reached · contained (§7) | 172–175 · ≤ 1% | 174 · 0/30 | low |
| Revenant fell · HLnc, §7 · 230 | 95–100% · 0.45–0.47 | 29/30 · 98.3% · 0.463 · 0.467 | HLnc stays near-limit; margin improves |
| `islands.nz`, seeds 1–10 · 1–60 | 0–3/10 · 15–27/60 | 2/10 · 21/60 | **high** (D6): at the limit |
| Paraguay · Iceland · Nigeria | 7–9/10 · 16–19/20 · 0–1/20 | 8/10 · 17/20 · 0/20 | low |
| `borders.korPrk` · `borders.indChn` | — | 3/16 · 3/16, FAIL | **certain** (D10) |
| `regions.holdout` | — | 125 | near-limit (≥ 120) |
| `tail.brazil` | median 2.8–3.1%, PASS | 2.88%; modes 52/4/16/0; 16 of 72 above 5% | modes can redistribute |
| `tail.world` · `tail.bigFallen` | — | 29.7% · 3.07% | low |
| `denial.lagGov` · `flights.bitten1000` | — | PASS · 0.38% | low |
| Demo 436 | fall day 94–106, 14–16 mapped countries | fell day 96, 15 mapped: `demo.end` FAIL | **re-pick certain** (fall window 100–130, re-pick frame 10–14) |
| Surveillance ×0.25 → ×4 (§7 set) | contained count rises | not re-measured | low |

- **Not measured at planning, so no prediction:** `regions.timingStepOn` and `perf.*`.
- **Identical by construction** (responses off): `covid.rho`, `covid.full`, `h1n1.rho`, `h1n1.full`, the two
  `climate.annual*` rows, `borders.usLand`, `micro.rule`, `regions.data` and `regions.timingStepOff`, plus the
  held-out rows.
- **Moving, with no target:** `observe.covid` and `observe.h1n1` (responses on, `tools/realism.mjs:1512`), and every
  `official.*` row.

### 5.3 Steps (C = the calibration builder; every tool runs under `tools/heldout-guard.mjs`)

Every heavy run below (`npm test`, `test:perf`, the smoke, `tools/calibrate.mjs`, `tools/pick-demo.mjs`, the 40-seed
harness, the identity acceptance) waits until the orchestrator confirms the background experiment has finished (§11).

0. **Before file.** Run `tools/realism.mjs --baseline-v7 --seeds 40 --json tools/realism-p9-before.json`: the default
   list, `official` included. It replaces the pair `tools/realism-p5-after.json` + `tools/official-p6.json` for
   comparison.
1. **Gates.** P9-0 to P9-6, P5-1, P6-1I and P4-0 pass (§4).
2. **Measure as built.** Run `npm test`, `tools/calibrate.mjs` (both sets), and the default list at 40 seeds with
   `--compare` against the before file. Until their step, these failures are expected and are not G2 results: P6-0
   (pins v7's bytes, `test/official.test.mjs:119-126`, until step 5); U4-1's freshness (`test/build.test.mjs:168`,
   until step 7); test 13 (the demo, until step 4).
3. **If every band passes and every target passes, or fails only within D6a's and D10a's allowances,** the smallest
   change is none. **Any other failure** is stop-and-report under D11a, with the `--compare` rows and the tail's mode
   counts. (With D11b or D11c, the allowed ladder first, each step recorded the same way.)
4. **Demo:** §2.12 item 8 (`tools/pick-demo.mjs`, seeds 1–500). Then update `DEMO`, add it to `P9_ADDED`, and update
   the header and §3.1's story, whose "declares martial law the same day" (`SPEC.md:991`) will change. Re-run G1's
   identity with the new `DEMO`. D14's fixture re-picks, if any, are made here too.
5. **Freeze.**
   - Write the header record before the final scores (§2.12 item 9), at the end of the header comment (before
     `src/sim.js:406`).
   - Create `tools/baseline-v8/` (`sim.js`, `zdata.json`), with `BASELINE_V8` and `--baseline-v8`
     (`tools/realism.mjs:96`, `2772`).
   - Re-point P6-0.
   - Re-run every gate on the frozen engine.
6. **Held-out, once** (§6).
7. **Final files.**
   - `tools/realism-v8.json` is bundled (`build.mjs:35`).
   - `tools/realism-p9-after.json` is the guard-safe default list on the frozen engine.
   - `tools/official-p9.json` (`--only official`) is what the README's fog section quotes; `tools/official-p6.json`
     stays as package 6's record.
   - The README's near-limit line (P5-3).
8. **Acceptance** on a quiet machine (§12).

### 5.4 New report-only rows (metric `knowledge`; `--only knowledge`, not in the default list; no target)

Runs: the §7 set, with the option on and off, history off.

| Row | Definition |
|---|---|
| `knowledge.delay` | Per preset: median and 90th percentile of days from `detectDay` to the martial-law order, each measured within its own run; on (off) |
| `knowledge.forced` | Per preset: share of martial-law declarations that forced the announcement; on (off) |
| `knowledge.coverup` | Per preset: share of announcing countries that detected earlier, i.e. whose government's count differs from the fog view |

- **Why it is not in the default list.** Adding it there would break `test/realism.test.mjs:187` and `:1058`, which pin
  `METRICS` and its last member, and would change the before/after comparison.
- **How `--only` takes it.** `ALL_METRICS` gains it after `heldout`, so `test/realism.test.mjs:255`'s pin is edited
  (H).
- **No `knowledge.oracle` row.** The draft's oracle row duplicated P9-2a, which enforces it.
- Calendar days are never compared between on and off runs, because the runs diverge.

---

## 6. Held-out handling

- **Nothing in this plan opened, computed or printed a held-out value** (§14). No calibration, before, after, sweep or
  demo file contains a held-out row; the guard enforces this.
- **What the rows can show.** The held-out rows are identical by construction (G-resp), so they cannot validate this
  package. Its validation is the in-sample bands, the mechanism tests and the `knowledge` rows.
- **The measurement.** It happens once, after the freeze and after P9-1 and P9-1b pass, as D7 decides:
  `node tools/realism.mjs --heldout --seeds 40 --json tools/realism-v8.json`. A script that prints nothing else then
  gives "identical" or "different" per `heldout.*` row id against `tools/realism-v7.json`.
- **The log.** The existing writer logs the exposure in both references, naming `tools/realism-v8.json` (the harness
  test D-6c, `SPEC.md:1646`; not this plan's D6).
- **The ladder file** is not re-run, because the data are unchanged (the harness test D-6d, `SPEC.md:1647`, `:1793`).
- **The README** gets a value-free note: "the held-out rows were re-measured on v8 (`tools/realism-v8.json`):
  identical per row to v7". It goes outside lines 64–493 if a fitting place exists. Otherwise it is inserted by an
  in-memory script that prints nothing, as package 8 handles README lines (`docs/package-8-plan.md:162`). No agent
  reads a held-out value.
- **A second measurement** (after a "different") needs the user's approval.

---

## 7. Cost

| Budget | Value | How measured |
|---|---|---|
| The count's own time | ≤ 3% of the same run's `_stepOne` time, per preset (Brazil, seed 1, `runHeadless`) | A scratch script, not a permanent bench workload: it wraps `_knowStep` and times it against `_stepOne` in one process; median of rounds, quiet machine (`SPEC.md:1849-1854`); its output is quoted in A32. Prototype at load ~50: 0.40–1.09%; critic 1: about 1%. |
| Trajectory cost (predicted; it follows from the new outcomes and cannot be optimised away) | Shambler §7 set: mean simulated days 598 → 653 (+9%), wall time 2.7 → 3.6 s (+33%). Test 12's `runHeadless`: Shambler 134 → 165 ms, Lurker 203 → 210 ms, Sprinter 50 → 43 ms, Revenant 125 → 117 ms | critic 1, load about 2.3; re-measured at acceptance |
| Test 12 | Unchanged: < 1000 ms full history, `runHeadless` < 300 ms | run alone |
| `perf.*` rows | Unchanged targets | harness, quiet machine |
| Memory | ≤ 40 KB per simulation (about 36 KB planned) | P9-4 sums the `_kn*` bytes |
| Page | ≤ 1,215,000 bytes (package 8's bound is 1,203,000 and its estimate about 1,199,900, `docs/package-8-plan.md:29`; +6–8 KB for engine code and header record, +2 KB for UI) | `npm run build`; P reports after the first draft |
| Test time | `test/knowledge.test.mjs` ≤ 25 s alone; the `npm test` parallel phase ≤ the plan commit's time + 20 s, measured in the same session | step 8 |

---

## 8. UI and fog-view consistency

**The guide** (owner P; values through `K_` and `gv` only):
- The ladder line (`src/app.js:6545`): "Declared once the government's own count of active cases passes one in
  {LOCK_Z inv} people, {lockLag}." "Active cases" is the right word: the count includes the bitten (D4).
- The Cleared line (`:6548`): "After {CLEAR_DAYS} days with no infection. A government that knows its outbreak also
  waits for a report covering those days that shows none."
- A new item after "What cannot be hidden" (`:6535`), **"What a government knows"**: from the day it notices, a
  government counts its outbreak the way it would report it (weekly, days behind, only the share of cases its health
  system finds), and orders martial law on that count. A government covering up counts too; only the world sees
  nothing.
- In the fog sub-section: the figures shown start at the announcement, so a government that covered up acted on more
  than the fog view shows.
- Section 9's fixed line (`:6605`, `SPEC.md:1519`) becomes: "Governments order martial law on their own under-counted
  figures; every other choice follows announcements or events. Fog of war changes only what you see."
- If D6a or D10a applies, the guide's scores say which target failed and by how much (`SPEC.md:871`).

**The panel (D8a).** For a country with a `lockdown` event carrying `basis`:
- with fog off: "Martial law ordered on day {d}: its own count showed {active} active cases as of day {asOf} (report
  of day {pub})";
- in fog: "Martial law was ordered on the government's own count", with no figures.

Placement is P's choice, reviewed by R-P. There is no new control, shortcut, storage key or scenario-code field.

**The truth-reads inventory.** The panel line reads `sim.events`' lockdown `basis`, the government's private count. P
adds it to `docs/package-6-truth-reads.md` (P's file in package 8, `docs/package-8-plan.md:192`), and the smoke's
fog leak scan (`tools/smoke.mjs:2150`) checks that no figure from it shows in fog.

**What stays.**
- The fog toggle stays view-only: U6-2's history hash is the same with fog on, off, and with no observer.
- Futures and ghosts run the same engine, so the Odds panel matches the live run.
- The observer's reads (P6-2b) are unchanged.

---

## 9. Spec handling (450,000-byte ceiling)

`SPEC.md` is 435,855 bytes today, against `SIZE_CEILING` 450,000 (`tools/spec-check.mjs:25`). Package 8 adds about
4 KB first (`docs/package-8-plan.md:143-144`). A25's trigger is spent (`SPEC.md:2137`). Evidence tables stay in this
plan. S writes these changes:

| Where | Change | Estimate |
|---|---|---|
| §2.6.1 rule 5 (`:489`) and §2.6.3's martial-law row (`:528`) | The government's count; the quantity change (D4); the reset at clearing | 0.6 KB |
| §2.12 (`:857-862`, `:864`) | The new values, both sets, and D6's and D10's outcomes if they apply | 0.8 KB net |
| §2.13 (`:879-882`) | A paragraph on the government's count (§3.3), the clearing rule, and that the fog view differs after cover-ups | 1.5 KB |
| §3.1, §3.7 (`:979`, `:991`, `:1113`) | `VERSION` "5", `ownFigures`, `_internal.REPORT`, `_kn*`; the demo story | 0.8 KB |
| §4 (`:1190`) | "; package 9's at or under 1,215,000: {n}" | 0.05 KB |
| §5.8 item 9 (`:1519`) | The fixed text | 0.1 KB |
| §7 | P9-0 to P9-6 and P9-1b, ENG-3/4, test 6 (if D6a applies), P5-1, P6-0, H-12, the `knowledge` rows. U9-1 and U9-2 are each named in §7.6, for spec-check item 11 (`tools/spec-check.mjs:493-509`). The smoke count line (today's `SPEC.md:1840`, which package 8 sets to 284 or 285) becomes "286 or 287 checks (284 or 285 before package 9, …)" | 2 KB |
| §7.8 item 6 (`:1865`) | "A25–A32" | 0.01 KB |
| A32, "Package 9: governments act on their own figures" | The rule; the freeze of the copies; D4's breakdown; D1–D14's answers; the anchor if verified; the prediction-against-result line | 1.5 KB |
| B.1 #17 (`:2208`) and B.2 #9 (`:2223`) | Rewritten, keeping the phrase "official figures" (item 12); a new B.2 item for D1b, D2b, D8c and D10b | 0.6 KB |

- **The total is about 8 KB.** S's budget is the smaller of 8,000 bytes and (449,000 − `SPEC.md`'s size after package
  8). If S passes it, or item 13 would fail, D12 applies. No rule is dropped for size.
- **`tools/spec-check.mjs` (S), only these edits:**
  - `DECISION_RECORDS` gains `["A32", "own figures"]` after package 8's `["A31", "polish"]` (today's line `:224`);
  - its comment (`:217-218`) names package 9.
- **Item 12 needs no tool edit.** `README_CHOICES` keeps "official figures" (`tools/spec-check.mjs:231-232`), and item
  12 counts the README's "Choices still open" items (`:512-518`). So I rewrites that bullet in place rather than
  removing it: the count stays 7. B.2 keeps the phrase.

---

## 10. Tests

| File (owner) | Change |
|---|---|
| `test/knowledge.test.mjs` (new; E) | P9-1b, P9-2 to P9-6 in-process; P9-0, P9-1 and P9-4's flagged event comparison in a child process under the V8 flag that states its flags (§4). **P9-5**, the mechanisms on hand-set clones: (i) true `Z/P` above `LOCK_Z` with the count below gives no order; (ii) a denying government whose count crosses orders martial law, and the announcement is forced; (iii) collapse still fires on the truth; (iv) the stale-report case: after reinfection there is no re-order until the count crosses again, including the blip case, a positive day just before the zero streak that no report after clearing may read; (v) clearing waits for a zero report whose data day is inside the streak, with the phase of the ring's write against the sweep pinned; an empty world, COLLAPSED and HIDDEN clear as before; (vi) COLLAPSED → CLEARED → reinfected: the resumption report (rule d) zeroes `_knAct`, so no martial law follows on a pre-collapse report. Run alone in ≤ 25 s. |
| `test/sim.test.mjs` (E) | `VERSION` (`:33`, `:1728`); ENG-3/4 (`:999`, `:1007`) asserts against the count when `kOn`; test 6 per D6 |
| `test/sim-regions.test.mjs` (E) | P4-0 gains `ownFigures: false`; P4-1 `VERSION` |
| `test/regions.test.mjs` (E) | The `:268` gate accepts "4" and "5" |
| `test/identity.test.mjs`, `test/official.test.mjs` (E) | P5-1 with `--hook ownFigures=false`, asserting the tool's line on the effective `ownFigures`; P6-0 re-pointed to `tools/baseline-v8/` after the freeze |
| `tools/identity.mjs` (E) | `--hook` (values parsed as JSON; effective params printed) and `P9_ADDED` |
| `test/realism.test.mjs` (H) | H-12: `--baseline-v8`; `ALL_METRICS`' pin (`:255`) gains `knowledge`; a 2-seed `--only knowledge` run gives the three rows. `:187` and `:1058` are unchanged. |
| `test/build.test.mjs` (P) | `VERSION` (`:76`), `REALISM_FILE` (`:104`), U4-1 and P5-3 follow `tools/realism-v8.json` |
| `tools/smoke.mjs` (P) | **U9-1:** the panel line equals the event's `basis` with fog off, and shows no figure in fog. **U9-2:** the guide's new and changed lines, with values equal to `ZSim`'s. The fog leak scan covers `basis`. Every existing check is unchanged, except demo-specific facts that the re-pick moves and D14's fixture re-picks; each is listed in the record. The count becomes 286 or 287. |
| `docs/package-6-truth-reads.md` (P) | The panel's `basis` line (§8) |

The calibration-sensitive tests (tests 5–8 and 13, P2-6, P4-9b, P5-2, test 12) are not edited, except test 6's New
Zealand clause under D6a. They pass by calibration or follow D6. `tools/bench.mjs` is not edited (§7).

---

## 11. Builders and order

| Builder | Files (one builder per file in a round) |
|---|---|
| **E (engine)** | `src/sim.js` (until step 3, and again at the freeze), the engine tests of §10, `tools/identity.mjs` |
| **C (calibration)** | Runs the tools; owns `src/sim.js` in step 4 for `DEMO` only; the predictions-against-results table |
| **H (harness)** | `tools/realism.mjs` (`knowledge`, `BASELINE_V8`), `test/realism.test.mjs`, the output files of §5.3 |
| **P (page)** | `src/app.js`, `build.mjs`, `test/build.test.mjs`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` |
| **S (spec)** | `SPEC.md`, `tools/spec-check.mjs` (§9's two edits only), `tools/spec-cite-ledger.json` (re-point only), `test/spec.test.mjs` |
| **I (integration)** | `README.md` (the choices bullet in place, the fog section `:596` and `:630`, the calibration record, the near-limit line, the held-out note, the test counts; inside lines 64–493 only by an in-memory script that prints nothing), the exposure entry, the acceptance runs |
| **Reviewers** | **R-O**, independent of E: the count against §3, the gating, the oracle's independence. **R-C:** the calibration record against §5's pre-registration. **R-E:** §2.4's anchor (non-gating). **R-L:** the ledger's dry-run counts and hand re-citations (§11.1). **R-P:** the UI in both themes and on a phone. A final reviewer. |

Nobody edits `src/official.js` (D2a), `data/**`, `tools/baseline-v2…v7/`, `SPEC-HISTORY.md`, `SPEC-MAP.md`,
`tools/spec-ledger.json`, `tools/bench.mjs`, or any frozen results file.

**The machine-sharing rule (the user's; `docs/package-8-plan.md:198-199`, `:207`).** While the background experiment
runs, nobody runs `npm test`, `test:perf` or the smoke. Builders use single test files and scratch probes, one or two
processes at a time. Every heavy run in §5.3 waits until the orchestrator confirms the experiment has finished.

**Order:**
0. Package 8 is merged (D9). The plan is committed on `package-9`, and D1–D14 are answered. R-E starts. C makes the
   before file once the experiment has finished.
1. **E** builds §3 and §4's tests. **Gate G1:** P9-0 to P9-6, P5-1, P4-0 and P6-1I pass. The identity acceptance
   (`--hook ownFigures=false --a tools/baseline-v7/sim.js`, F + 600 × meta-seeds 1 and 2, with and without
   `--observer src/official.js`) is identical. R-O reviews. In the same step P probes D14's fixtures on E's engine in a
   scratch build.
2. **H** builds the `knowledge` metric and H-12, after G1.
3. **C** measures, applies D6a and D10a where they apply, and re-picks the demo (and any D14 fixture). **Gate G2:**
   every band passes on both sets, and every target passes or fails only within D6a's and D10a's allowances.
4. **Freeze:** E and C. **Gate G3:** every gate re-run on the frozen engine; R-C reviews.
5. **Held-out, once** (I, with the writer). **Gate G4:** identical per row. From here on, any change to `src/sim.js`
   is stop-and-report.
6. **P**, drafting from step 1 and finishing after step 4: guide, panel, truth-reads entry, `REALISM_FILE`, smoke.
   **Gate G5:** the build is fresh and within its size bound, and the smoke passes three times.
7. **I** writes the README, all of it, before the re-point.
8. **S** writes the spec after G4, G5 and step 7, then re-points the ledger last (§11.1). **Gate G6:** spec-check
   passes.
9. **I** runs the acceptance on a quiet machine. Reviews follow. A fix to any cited file after the re-point restores
   the ledger from the plan commit (`git show <plan commit>:tools/spec-cite-ledger.json`, a read), then repeats the
   re-point, spec-check and every acceptance run from the first (package 8's loop, `docs/package-8-plan.md:163-164`,
   `:207-208`).

### 11.1 The ledger re-point (D13a)

- **Method.** Package 7's script (`docs/package-7-plan.md:263-269`), as package 8 uses it
  (`docs/package-8-plan.md:159-165`): entries mapped through `git diff -U0` from the plan commit; text equality
  required; nothing written on a changed or vanished line; only `line` values changed; `file:old->new` printed; README
  lines 64–493 handled in memory.
- **Pre-registered counts.** After the last edit to each cited file, and before S's real run, R-L runs the script dry
  on a copy and records per file: entries moved, and entries on changed lines. S's real run must reproduce these
  counts exactly.
- **Changed cited lines.** S re-cites each by hand to the line that now carries the same claim. A32's record lists
  old and new lines, with the text except for README lines 64–493 (line numbers only), and R-L checks each. Known now
  from the ledger's line numbers (no cited text printed):
  - likely to change text: `test/identity.test.mjs:1`, `:2`, `:5` and `:15` (P5-1's header and title name v6's
    results; under D5b they gain "with the option off"), and `test/build.test.mjs:162` (U4-1's header names
    `tools/realism-v7.json`);
  - unchanged and unmoved if the hook is added after `:718`: `src/sim.js:709`, `:711` and `:715`;
  - unmoved if the header record goes at the header's end: the header entries `src/sim.js:3`–`:404`;
  - not cited: the comment E rewrites at `src/sim.js:3733`, "(Z/P > LOCK_Z)". The cited `:3737` is the next comment,
    "cleared while denying", which only moves.
- **Stop** if a count differs, a changed line is not on S's hand list, or an entry in a file this package did not edit
  moves.

---

## 12. Acceptance and stop rules

**Acceptance (all must hold):**
1. **Hashes.** `src/sim.js` equals `tools/baseline-v8/sim.js`. ZDATA is `e125cde4…`. `src/official.js` is
   `20917397…`. No forbidden file of §11 changed.
2. **Identity.** G1's identity acceptance runs are identical; P9-0, P9-1, P9-1b, P5-1 and P6-1I pass; `FOG_ADDED` is
   empty; `P9_ADDED` is exactly D5c's list.
3. **Tests.** `npm test` passes, with test 12 run alone.
4. **Calibration.** Every §2.12 band passes on both sets. The 34 rows pass, except as D6a and D10a allow. The
   `--compare` record, every `islands.nz` measurement in order, and the predictions-against-results table (both the
   range and the exact column) are in the `src/sim.js` header and A32.
5. **Held-out.** Measured once and identical per row, or handled by D7's path, and logged.
6. **Cost.** §7's budgets are met on a quiet machine.
7. **Build.** Fresh with `tools/realism-v8.json`; the page is ≤ 1,215,000 bytes; the smoke passes three times.
8. **Spec.** spec-check passes every item; `SPEC.md` is < 450,000 bytes; A32 is recorded.
9. **Ledger.** The re-point reproduced §11.1's pre-registered counts, and every hand re-citation was checked.
10. **README.** The README is updated, codes made before package 9 replay differently, and the New Zealand rate (and
    the border races, if D10a applies) are stated.
11. **Clean-up.** No background process is left, and every exposure is logged.

**Stop and report to the user when:**
- the option off or responses off differs from v7 (P9-0, P9-1, P9-1b, P5-1). Never measure the held-out rows before
  this is fixed;
- P9-2 finds a mismatch. Fix the engine, never `src/official.js`;
- any band fails, or any target fails beyond D6a's and D10a's allowances (D11a; with D11b or D11c, after the allowed
  ladder);
- any value of D4 would need to change, or a target or row definition would. The one exception is test 6's New
  Zealand clause under D6a;
- a held-out row is "different" (D7); a second measurement needs the user's approval;
- `src/sim.js` would change after G4, the final fixer included: it would force a second held-out measurement;
- P9-4's event comparison differs only at V8's defaults (§4);
- the count's own time misses its budget after one round of optimisation; or a trajectory cost (test 12, `perf.*`, the
  test time) misses its budget, which goes to the user at once because it cannot be optimised without changing results;
- the spec addition passes D12's budget or item 13 would fail, or the page passes its bound;
- the ledger re-point departs from §11.1;
- an existing smoke check regresses with fog off, other than demo facts and D14's re-picks;
- a heavy run is due while the background experiment is still running: wait, do not run.

A timing taken on a loaded machine does not count; wait for a quiet one.

---

## 13. Later packages and known limits

**New B.2 items:**
- number thresholds on neighbours' published figures, and reading neighbours' status from the previous evening (D1b);
- the fog view as the public part of each government's count (D2b);
- the end-card line on private knowledge (D8c);
- sealing land borders on a government's own count (D10b);
- reopening closures when reported figures fall.

**Known limits (B.1 #17, rewritten):**
- Governments count from detection with the same under-count, lag and cadence as their published figures.
- After a cover-up, the fog view shows less than the government acted on.
- Only martial law and Cleared read the count.
- `LOCK_Z`'s value was set for true zombies over people in the open. It is kept as a design value for reported active
  cases, the bitten included, over census population (D4).
- New Zealand is reached by day 180 in about a third of Shambler runs from Brazil, against about a twelfth before.
- If D10a applies: North Korea and China are first reached overland from South Korea and India in 3 of 16 runs each,
  against 0 and 1 before, because martial law and its border seal come later.

---

## 14. Record

### 14.1 Planner

**What I read:**
- this run's judge synthesis and mapper reports;
- the prototypes' outputs: `risk-first/out.txt` and `risk-first/patch.cjs`, `faithful/main.txt`, `faithful/extraC.txt`,
  `faithful/extraD.txt` and `faithful/check.txt`, and `minimal/out*.txt`;
- `docs/package-6-plan.md` in full, and `docs/package-7-plan.md` (header, §0–§2, the exposure note);
- `docs/package-8-plan.md`'s header and scope (lines 1–40);
- `SPEC.md`: 476–492, 518–536, 846–882, 960–994, 1100–1118, 1593–1606, 1708–1745, 1785–1810, 1849 and 1854,
  2120–2160, 2208 and 2218–2244;
- `src/sim.js`: 405–415, 476–490, 515–522, 600–640, 690–722, 1985–2020, 2108–2152, 2296–2355, 2393–2522, 3640–3662,
  3720–3762, 4060–4100, 4138–4200 (grepped), 4288–4335 and 4410–4423;
- `src/official.js`: 1–160 and 200–390;
- `tools/identity.mjs`: 140–175, 355–380 and 660–685;
- `test/identity.test.mjs`: 1–30;
- `test/official.test.mjs`: 110–130;
- `test/sim-regions.test.mjs`: 57–92;
- `test/sim.test.mjs`: 28–36, 976–1012 and 1722–1730;
- `test/regions.test.mjs`: 262–272;
- `test/build.test.mjs`: 100–106, 160–170 and 490–498;
- `test/realism.test.mjs`: 1028–1036;
- `build.mjs`: 14–42 and 112–132;
- `tools/realism.mjs`: 84–97, 121–125, 386–399, 585–592, 1508–1514, 2138–2166 and 2763–2774;
- `tools/heldout-guard.mjs`: 20–27, the patterns only;
- `tools/calibrate.mjs:15` and `tools/pick-demo.mjs:18`;
- `tools/spec-check.mjs`: the `SIZE_CEILING` grep;
- `src/app.js`: 4598–4615 and 6530–6548, plus greps for martial law, `LOCK_Z` and "true state".

**What I ran:** `shasum`, `git status`, `git rev-parse` and `git log` (read-only), `wc`, and `sed`, `awk` and `grep` on
named files. **I ran no simulation**; every number in §2 came from the mappers' and designers' scratch runs. Every
search was a grep of named files. No `npm` script, spec-check, realism or held-out command was run.

**One rule breach to log.** A `grep -n` over `README.md` for "true state" phrases printed part of **line 320**, inside
lines 64–493. It was the opening of the "Choices still open" bullet on governments acting on official figures, cut at
260 characters. It contained no SARS or mpox name and no value. It also printed parts of lines 596 and 630, outside
the range. I recommend the orchestrator log it with the mappers' reads, as package 7's orchestrator did.

**The planning runs' disclosures** (other agents'; I opened no held-out file myself):
- Mapper B's `src/app.js` grep printed guide lines 6050–6058, 6272 and 6469, with no held-out value.
- Mapper C's `git show --stat` printed the held-out files' names and line counts.
- Mapper C read `tools/realism-p5-after.json` and `tools/official-p6.json` under the guard.
- The judge read SPEC lines only.

### 14.2 Critics

**Critic 1 (engine).**
- Opened no `data/reference/sars-2003*` or `mpox-2022*` file, no `tools/realism-v*.json`, no README lines 64–493 and
  not `SPEC-HISTORY.md`. Ran spec-check with no option. Computed no held-out score.
- `ls tools/` printed the names, not the contents, of `realism-v4-full.json`, `realism-v5..v7.json`,
  `heldout-ladder.json` and `heldout-refs.mjs`.
- Read the source of `tools/realism.mjs` at 380–400 and 583–594, which name the held-out origins and variant handling
  with no values, and at 84–125, 1522–1600, 1707–1900, 2130–2170, 2354–2372, 2441–2452 and 2755–2800.
- Ran `tools/realism.mjs` under the guard, on scratch engines (`--engine`) and on `--baseline-v7`, `--only` in-sample
  metrics; never `--heldout`.
- Imported the harness's `loadEngine`, `context`, `isolatedRuns` and `holdoutStats` (in-sample `regions.holdout`) and
  `tools/zdata.mjs`'s `buildZData` under the guard.
- Read `SPEC.md` 846–882, 1593–1606, 2126–2135, 489, 524–528, 2208 and 2223.
- About 5.5 minutes of compute, one process at a time. Outputs are in `p9/critic-engine/`.
- Saw commit `b646581` ("Package 8 plan") appear on `package-8` between two `git status` reads; did not make it.

**Critic 2 (process).**
- Opened none of the forbidden material: no held-out file, no `tools/realism-v*.json` content, no `SPEC-HISTORY.md`,
  and no README line (it did not open the README). No spec-check, realism, held-out or simulation run; no recursive
  grep.
- Printed `SPEC.md` 1785–1800 (§7.5, the held-out rule). It describes the held-out references (sources, schema, row and
  variant names, and the SARS table's total case count) with no score. Disclosed for the exposure log.
- Read the source of `tools/realism.mjs` at 80–130 (`HELD_OUT_FILES` names, the `EPI_STRAIN` comment), 384–400,
  583–593 (`heldoutRows`), 1506–1516 and 2136–2168.
- `ls tools/` printed the names of `tools/realism-v3..v7.json`, `heldout-ladder.json` and `heldout-refs.mjs`.
- Parsed `tools/spec-cite-ledger.json` in-process and printed only its top-level keys, per-file counts and some
  `src/sim.js` line numbers. Its README entries may hold text from lines 64–493; none was printed.
- Read `docs/package-8-plan.md` in full, whose record mentions held-out reference files with no content.

### 14.3 Finaliser

**Read:** both critics' reports and `p9/critic-engine/` outputs (`borders-v7.txt`, `harness-cc.txt`,
`harness-rest-cc.txt`, `harness-tail-cc.txt`, `borders-islands-ann10.txt`, `islands.txt`, `set230.txt`,
`probe-shambler.txt`, `probe-others.txt`, `holdout-v7.txt`, `holdout-cc.txt`, `t12.txt`; the scripts `patch2.cjs`,
`probe.mjs`, `islands.mjs`, `set230.mjs`, `holdout.mjs`); `docs/package-8-plan.md` in full (as committed in
`0c10c5c`); `src/sim.js` 483–487, 624–628, 688–720, 1758–1763, 1998–2008, 2425–2482, 3726–3740, and greps for the ladder
constants, `DEMO`, `clampParams`, `VERSION`, `respOn` and `_startAnnouncement`; `src/official.js` 79, 262, 313–318, 353–362, 371–376 and two greps;
`tools/identity.mjs` 144–172, 444–455, 672–684; `tools/spec-check.mjs` 20–27, 210–233, 488–532;
`tools/realism.mjs` 83–92, 2138–2150 and greps (row ids, metric lists, `--baseline-v7`); `tools/heldout-guard.mjs`
1–19 (the guard's description, which names the held-out path patterns); `tools/smoke.mjs` 1547–1551, 2344–2348 and
greps; `test/realism.test.mjs` 119–123, 185–189, 213–217, 760–776, 1055–1060 and greps; `test/sim.test.mjs` 50–57,
659–667, 1449–1453, 1725–1732; `test/sim-regions.test.mjs` 88–97; `test/identity.test.mjs` 1–30;
`test/official.test.mjs` 117–127; `test/build.test.mjs` 160–182; `test/borders.test.mjs` 114–118 and 179–183;
`docs/v8-maglev-fault.md` 8–22; `SPEC.md` 489 (excerpt), 851, 855–856, 864–875, 876–884 (excerpts), 1190 and
2126–2131. `tools/spec-cite-ledger.json` was parsed for per-file counts and per-file line numbers only, never README's.

**Ran** (in-sample, under `tools/heldout-guard.mjs`, one process at a time, about 2.5 minutes in all; outputs in
`p9/finaliser/`): a fixture probe (`fixtures.mjs`) of `ROUTE_CODE` and `ICELAND` on v7 and `sim-cc.js`; a scratch engine
`sim-s5.js` = `sim-cc.js` + D3a as amended (`mk.cjs`); on it the §7-set probe, the islands probe, the 230-run set with
the origin and demo rows, `tools/realism.mjs --engine … --only borders,denial,flights,demo,islands` and `--only tail`,
and `regions.holdout` through the harness's exported functions. No held-out file, metric or score; no `--heldout`; no
README line; no spec-check. A `grep` of `src/sim.js` for held-out words printed line numbers only (95, 131, 132, 201),
not text. A timer process left by one run was stopped; none is left.

**Git and files.** Read-only `git status` and `git log`. The working tree shows package 8's builder's uncommitted edits
(`docs/package-6-truth-reads.md`, `src/app.js`, `src/styles.css`, `tools/smoke.mjs`), not made here. The only plan file
written is this one; the finaliser's probe files are in `p9/finaliser/`.

---

## 15. Review

Two critics, both **"sound with amendments"**: critic 1 (engine), who re-implemented the exact design and measured it,
and critic 2 (process), who checked the plan against package 8, the identity tool, the ledger and the spec budget.

**MUSTs, all applied.**
- **C1-M1** (border races fail): §2.3 and §5.2 carry the measured rows; new decision **D10**; §13's known limit.
- **C1-M2 / C2-M3** (the ladder breaks the identity guarantees): new decision **D11**, which merges both critics'
  options; §1, §5.1, §5.3 step 3 and §12 now follow D11a.
- **C1-M3 / C2-M3** (`DEMO` and the static comparison): **D5c** adds `DEMO` to `P9_ADDED` on the re-pick; §5.3 step 4
  re-runs G1's identity.
- **C1-M4 / C2-S5** (the quantity behind martial law): **D4** states the three-way change with the measured breakdown;
  §2.2, §8 and §13 follow; A32 records it.
- **C2-M1** (A31 is package 8's): renamed **A32** throughout; §9 lists the `DECISION_RECORDS` edit and item 6.
- **C2-M2** (spec budget): §9 re-measures after package 8, sets the budget, and new decision **D12** decides what
  happens if the text does not fit.
- **C2-M4** (README after the re-point): I now writes the README at step 7, before S's re-point at step 8; package 8's
  restore-and-repeat loop is step 9.
- **C2-M5** (re-point scope): new decision **D13**; §11.1 gives the method, the dry-run counts, the hand re-citations
  and the stop.
- **C2-M6** (the machine-sharing rule): §0, §5.3, §11 and §12.

**SHOULDs applied.**
- C1-S1: the exact values (§2.3, §5.2).
- C1-S2: D6 at the boundary; the harness row only; §12's exception.
- C1-S3: trajectory cost in §7, and a split stop rule.
- C1-S4 / C2-S2: the V8 flag in §4 and §10.
- C1-S5: **D3a tightened** and measured: it moves no band. Exact rows are unchanged except Shambler's HLnc by 0.001
  each way and one `denial` report detail (Lurker's low tercile 8.8 → 8.9 days).
- C1-S6: `--hook` values parsed as JSON; the tool prints the effective option.
- C2-S1: the fixture probe and **D14**.
- C2-S3: `knowledge` out of the default list.
- C2-S4: expected failures in §5.3.
- C2-S6: D5 split into D5a–D5c, with the ledger in D13.
- C2-S7: D6's odds and the measurement record.
- C2-S8: D7 value-free, with a second measurement needing approval.
- C2-S9: the G4 stop.
- C2-S10: P9-1b.
- C2-S11: the truth-reads entry and leak scan.
- C2-S12: §9's rows.
- C2-S13: R-E non-gating, no `knowledge.oracle`, a scratch cost script and no bench edit, the P9-0 overlap noted.
- C2-S14: P9-5 (vi).
- C2-S15: citations fixed (`src/official.js:25`, `:314-317`; D-6c and D-6d named as harness tests).
- C1-S7 (claims verified, no change): recorded here. The truth-reads inventory of §2.1, `detectDay` on every path, the
  fixed `kOn`, clone copying, the held-out instrument with responses off, §3.3 against the observer, the 36 KB and
  §2.2's 406 of 773 all checked out.

**Corrections to the critics' evidence** (no amendment withdrawn):
- `DEMO` is at `src/sim.js:625`, not `:626`.
- `ANN_MEAN`'s place on the ladder is `SPEC.md:869` (item 3), not `:870`.
- "Active includes the bitten" is `src/official.js:24` and `:231` (`:376` computes the report), not `:262`.
- The "(Z/P > LOCK_Z)" comment is at `src/sim.js:3733` and is not cited. The cited `:3737` is another comment, which
  only moves (C2-M5).
- The identity tool compares `_internal`'s members at `tools/identity.mjs:168` and the static members, `DEMO` and
  `CONSTANTS` among them, at `:169` (listed at `:161`).
- In `docs/v8-maglev-fault.md`, the fault's pattern is at `:13-15` and the `NODE_OPTIONS` refusal at `:23`, not
  `:12-14` and `:20`.
- Critic 2's `docs/package-8-plan.md` line numbers predate the answers commit `0c10c5c`. They are re-cited here
  (`:141`, `:143-144`, `:159-165`, `:198-199`, `:207-208`).

**The finaliser's own additions**, each verified:
- spec-check item 12 counts the README's "Choices still open" items (`tools/spec-check.mjs:512-518`), so the official
  figures bullet is rewritten, not removed (§9);
- moving `knowledge` out of the default list needs the `ALL_METRICS` pin at `test/realism.test.mjs:255` edited
  (§5.4);
- U4-1's freshness fails until the new scores exist (`test/build.test.mjs:168`, §5.3);
- the fixture probe (D14);
- the measurement of the tightened D3a (§2.3).

**Critics' user decisions → §0:**
- C1's D10 → **D10**.
- C1's ladder policy and C2's ladder options → **D11**.
- C2's spec option → **D12**.
- C2's ledger extension → **D13**.
- C2's fixture re-pick → **D14**.
- Both critics' D4 wording → **D4**.
- C2's D5 split → **D5a–D5c**.
- C1's "D6 with D10" and C2's D6 odds → **D6**.
- C2's D7 → **D7**.

**Not applied:** none.
