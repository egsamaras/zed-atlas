# Package 6: fog of war (official figures). The plan

Status: **final**, the pre-registration. The planner proposed it on 2026-10-11 on branch `package-6` (off `main`, tag
v7). An independent critic reviewed it, and the finaliser applied the critic's amendments (§14). The orchestrator
commits this file before any code changes. Nothing in the repository was changed while planning or reviewing. The
prototype lived in `.p6plan/` and the critic's scratch work in `.p6crit/`; both were deleted afterwards.

The user asked: **"build fog of war"**.

Contents: 0 decisions needed · 1 scope and guarantees · 2 evidence · 3 the observation model · 4 the identity guarantee and
invariants · 5 cost · 6 UI · 7 harness rows · 8 spec handling · 9 tests · 10 builders, ownership, order of work ·
11 acceptance and stop-and-report rules · 12 later packages and new known limits · 13 planner's record · 14 review.

---

## 0. Decisions needed from the user

| # | Decision | Proposal | Blocks |
|---|---|---|---|
| D1 | How SPEC.md gets room for package 6 (§8). It is at 399,995 bytes, and spec-check item 13 requires `b < 400000`. The 400 KB ceiling is **the user's own decision** (A19), so only the user can change it. | **Option 1:** raise the ceiling to 450,000 bytes with decision record A25, and keep reporting the 335 KB target. There is no per-package cap. Instead, A25 sets a trigger: the first package whose draft would take SPEC.md past 450,000 bytes must first move Appendices C and D out to `SPEC-MAP.md`. Builder S stops if package 6's addition measures over 30,000 bytes. | Step 4 (spec) only |
| D2 | Where the official figures are computed (§3.1). | In a new engine-side module, `src/official.js` (`ZOfficial`). It is UMD with no DOM, testable in Node like `sim.js`. It reads the simulation, never writes to it, and runs no engine function. **`src/sim.js` stays byte-identical** to `tools/baseline-v7/sim.js`. Recorded as decision A26. | Step 1 |
| D3 | The official-figures constants and rows (§3.4, §7). | Pre-registered here, from the evidence in §2 and checked once on the prototype (§3.10). Every harness row is report-only. Changing a constant later needs a decision record. Recorded as A27. | Nothing (informational) |
| D4 | Toggle placement (§6.1). | A setup checkbox, a "Fog of war" button in the map tools, and the shortcut `F` (ignored with any modifier key). It is saved as a per-viewer preference (`zed.fog`) and is **not part of scenario codes**. | Step 2 |

---

### 0.1 The user's answers (2026-10-11, before the plan commit and before any code change)

| # | Answer |
|---|---|
| D1 | **Option 1.** Raise spec-check item 13's ceiling from 400,000 to 450,000 bytes with decision record A25; keep reporting the 335 KB target; no per-package cap, but A25's trigger applies (the first package whose draft would take SPEC.md past 450,000 bytes first moves Appendices C and D out to `SPEC-MAP.md`); builder S stops if package 6 adds more than 30,000 bytes. |
| D2 | **Yes.** The observer is the separate module `src/official.js` (`ZOfficial`); `src/sim.js` stays byte-identical to `tools/baseline-v7/sim.js`. |
| D3 | **Accepted as planned.** The constants of §3.4 and the report-only rows of §7 are fixed by this commit; any change needs the user. |
| D4 | **As planned.** A setup checkbox, a "Fog of war" button in the map tools and the `F` key; saved per viewer as `zed.fog`; off by default; switchable mid-run; not part of scenario codes. |

### 0.2 The user's decisions after the build (2026-10-12, before the changes they allow)

| # | Decision |
|---|---|
| U1 | **Reported cases are never below reported deaths.** The frozen §3.3–§3.5 definitions let a country report more dead than cases (37 of 40 harness runs ended with the world's reported dead above its reported cases). Every reported death is also a reported case: after each report, a country's reported cases become max(reported cases, reported deaths). Truth is unaffected; invariants still hold (reported deaths ≤ true dead ≤ true victims). The report-only rows of §7 are re-measured. This is a change to a D3-fixed definition, made after seeing the result, and is recorded as such. |
| U2 | **The spec addition may exceed the 30,000-byte stop limit** (the draft adds about 44,000 bytes), recorded by decision record; SPEC.md must still pass spec-check item 13 under the 450,000-byte ceiling of D1/A25. |
| U3 | **The citation ledger may be re-pointed** for line moves (about 128 line numbers) where the cited text is unchanged, verified by the tool; acceptance item 1's "ledgers unchanged" is read as "no cited text changed". |
| U4 | **The 5 ms observer budget is judged on the median of the bench rounds**, as every other speed result in the project is. |
| U5 | **No change** to the tercile statistic (§7's ratio of sums stays the only one) or to the documented late-attach reveal edge path (§3.9). |

**Correction note to U1 (2026-10-13; the row above stays as decided).** U1's premise "reported deaths ≤ true dead ≤
true victims" holds for the world, not for each country. A country's dead include zombies and travellers from abroad
who die there, so its true dead can exceed its own victims (23% of country-days in 64 runs), and its published cases,
now never below its reported dead, can exceed its own victims too (5.2% of reports in the 40-run set, by up to 63,361
people). The world's reported cases never exceeded its true victims on any day. The user confirmed the resolution on
2026-10-13: I3's bounds on the published cases and on humans left become `max(1, V_i(asOf_i), deaths_i)`, which is
realistic because countries report deaths where they occur; U1 is a max recomputed at each read and never stored, so
the counted cases stay a clean under-count of the truth. SPEC Appendix A28 records both.

## 1. Scope and guarantees

**What gets built.** An optional **viewing mode**, off by default. In it the player sees only what governments officially
report:
- figures arrive late and under-counted;
- nothing shows before a country announces its outbreak, so cover-ups are invisible until they leak or are admitted;
- figures freeze when contact with a government is lost, and after a country falls;
- the truth is revealed on the end card: official against real, the biggest gaps, and the cover-ups.

**What stays the same: observation only.** The true dynamics stay bit-identical to `tools/baseline-v7` whether fog is
on or off:
- no new draws from any existing random stream;
- no change to any state, history row, event, flight record, scenario code, outcome or harness row with a target.

Governments still react to the true state (§2.6.3 of SPEC is unchanged).

**Out of scope** (recorded in §12 as a possible later package): governments, neighbours or the global alert reacting
to *official* numbers. That would change results and would need both a re-calibration and a new frozen baseline.

**What "fog off" means.** Every existing surface renders exactly as it does today. Every existing smoke check passes
unchanged with fog off, and no fog element is visible. **No failure of the observer can reach a fog-off user** (§6.2).

---

## 2. Evidence: how much official figures miss, and how late

The summary is in my own words. Each row gives the number used as an anchor and its source. **Reviewer R-E checks every
row against its source again before builder S writes §2.13 (§10).** The guide quotes only rows R-E has verified.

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

**How the evidence maps to zombies.** COVID-19's infection ratios are a lower bound on how much gets counted, because
most infections were mild. Ebola's are an upper bound: a severe, visible disease with a concentrated international
response. A zombie bite is hidden (the strain's stealth hides it), but a zombie is not. So the plan's cases curve sits
between the two:
- about 5% counted in the weakest health systems;
- about 29% at the median;
- about 60–67% in the strongest.

Deaths follow state capacity, which is what registration measures: from about 10% to about 89%. The curve was
checked against the 2.74× global COVID-19 gap (§3.10).

---

## 3. The observation model

### 3.1 Where it is computed (decision D2)

**`src/official.js`**: a new UMD module exporting `ZOfficial`, with no DOM and no d3. It is loaded in the page after
`sim.js`, and in Node with `createRequire`, exactly as `sim.js` is. It reads a simulation, never writes to it, and
**calls no engine function** (§3.7).

Why not inside `src/sim.js`? That would be testable too, but it has four costs that the module avoids:

1. Any byte change to `src/sim.js` makes `window.ZREALISM` stale (`simSha256`; U4-1 fails). That forces regenerating
   the scores file with `--heldout --seeds 40`, which is a held-out measurement with exposure logging.
2. It would also need a new frozen `tools/baseline-v8/`.
3. The identity tool would need exemptions: it compares `Object.keys(ZSim)`, the keys of `sim.history` and `sim.hist`,
   and `ZSim.CONSTANTS` deep.
4. `runHeadless`, test 12 and the futures would carry the per-day cost unless it were gated.

With the module, `src/sim.js` keeps sha256 `31d82f46…`, and observation-only holds by construction. `build.mjs` marks
the scores stale only on `simSha256` or `zdataSha256`.

**The trade-off:** the observer must be sampled once per simulated day.
- The page already funnels every live step through one function, `stepLive` in `src/app.js`, which today calls
  `noteArrivals` and `noteSea` the same way.
- Gaps are filled from `sim.hist` (§3.8).

### 3.2 Inputs (read-only)

The observer reads only these members, by property access and array index (it calls no method on them):
- `sim`: `day`, `seed`, `params` (`stealth` and `surveillance`, read on each report day; `maxDays`), `_govDown` (a
  contract member, SPEC §3.7), `outcome.day`, `endedAt.day`, and `hist` (`S`, `E`, `Z`, `D`, `R`, `status`) for the
  gap path only;
- `world`: `n`, `W0`, `countries[i].key`, `inhabited`, `point`, `pop0`, `health`, `gov`, `split`, `rFirst`;
- `state`: `S`, `E1`, `E2`, `Z`, `C`, `X`, `R`, `status`, `flags`, `firstDay`, `detectDay`, `announceDay`, `fallDay`.

P6-2b enforces this list with a Proxy (§9).

### 3.3 The quantities

For each inhabited country *i*, on each day *t*, sampled after the day's step:

| Truth (held by the observer) | Definition | Why it is exact |
|---|---|---|
| Victims `V_i(t)` | `max(V_i(t−1), pop0_i − S_i − R_i)`, with `V_i(−1) = 0` | Everyone of country *i* ever attacked, bitten or killed outright. S and R never travel, so this is local. The running max absorbs the discrete rounding residual that §2.7.1 adds to S. That residual is small but has no stated bound: the prototype saw up to 0.52 person on the §7 set, and the critic saw up to 3.5 people on generated scenarios. |
| Dead `Dt_i(t)` | `max(Dt_i(t−1), C_i + X_i)` | Never decreases, so a corpse that rises again stays counted. |
| Active `A_i(t)` | `E1_i + E2_i + Z_i` | Includes zombies in transit, as in §2.1. |

These are held in a 32-day ring (`RING`). The observer also keeps two truth series for the reveal: the world's true
victims `ΣV` and true dead `Σ(C + X)` per day. On the day of the outcome (*E*, §3.9) it snapshots every country's `V`
and `Dt`.

**What is officially reported.** All values are national; a split country reports its national sums:

| Official (per country) | Meaning |
|---|---|
| `cases_i` | Cumulative reported cases (people attacked) |
| `deaths_i` | Cumulative reported dead |
| `active_i` | Reported active cases ("zombies at large and bitten under watch"). It can fall. |
| `humans_i` | `max(0, pop0_i − cases_i)`: the government's estimate of humans left |
| `asOf_i`, `pub_i` | The data day and the publication day of the latest report (−1 before the first) |
| `ostatus_i` | The public status (§3.5) |

### 3.4 Constants (`ZOfficial.CONSTANTS`, frozen; pre-registered, D3)

| Constant | Value | Meaning; anchor (§2) |
|---|---|---|
| `CADENCE` | 7 | Days between regular reports: weekly, on a per-country weekday. Anchor: weekly updates (CDC since October 2022, WHO); weekend gaps. |
| `LAG_MIN`, `LAG_MAX` | 3, 14 | Case data lag `lagC_i = round(LAG_MIN + (LAG_MAX − LAG_MIN)·(1 − g_i))` days, 4–13 on the shipped data. Anchor: 3.2 days (Korea) to 12 (8–18) days (China, early). |
| `LAG_DEATH` | 7 | Deaths lag a further week: `lagD_i = lagC_i + 7`, so 11–20 days. Anchor: US daily death counts trailed by about 8–14 days in the 2020 surges, and certificate-based provisional counts by weeks more. |
| `A_LO`, `A_HI`, `A_POW` | 0.03, 0.75, 1.5 | Case ascertainment curve on healthIndex: `A_LO + (A_HI − A_LO)·h^A_POW`. This gives 0.046 at h 0.08, 0.285 at the median 0.5 and 0.665 at h 0.92. Anchor: between COVID-19 (0.6–55.6% reported) and Ebola (40–67%). |
| `STEALTH_K` | 0.5 | Shares are multiplied by `(1 − STEALTH_K·stealth)`, because bites go unnoticed: Shambler ×0.9, Sprinter ×1, Lurker ×0.55, Revenant ×0.85. |
| `SURV_POW` | 0.5 | Shares are multiplied by `surveillance^SURV_POW`: ×0.5 at ×0.25 and ×2 at ×4. It reads the live lever, which can change mid-run. |
| `A_CAP` | 0.95 | No share above 95% of the truth. |
| `D_LO`, `D_HI`, `D_POW` | 0.05, 0.95, 1 | Death ascertainment on govIndex: `D_LO + (D_HI − D_LO)·g^D_POW`. This gives 0.095 at g 0.05, 0.50 at 0.5 and 0.887 at 0.93. Anchor: registration 10–98%; COVID-19 deaths 2.74× globally. |
| `RAMP0_C`, `RAMP0_D`, `RAMP_DAYS` | 0.3, 0.7, 30 | Counting ramps up after a government starts reporting: `ramp = 1 − (1 − RAMP0)·exp(−(t − t0_i)/RAMP_DAYS)`. Cases start at 30% of capacity (a rise of ×3.3 to full), and deaths at 70% (counting bodies needs no tests). Anchor: from Q3 2020 to Q3 2021, the global ratio fell about ×4.9 (51.3 → 10.5) and the high-income Americas' about ×1.9 (3.4 → 1.8). China's lag fell from 12 to 3 days within weeks. |
| `NOISE` | 0.2 | Each report's increments, and its active count, are multiplied by `exp(NOISE·(2u − 1))`, i.e. ×0.82–1.22, then capped (§3.5). |
| `RING` | 32 | Truth ring length. It must exceed the largest `lagD` (21). |
| `SALT` | `0x0FF1C1A1` | Salt for the observer's own hashes (§3.7). |

Example values, from the shipped data:

| Country | Cases share (Shambler) | Cases share (Lurker) | Deaths share | Case lag (days) |
|---|---|---|---|---|
| United States | 0.535 | 0.327 | 0.770 | 5 |
| Germany | 0.562 | — | 0.788 | 5 |
| China | 0.390 | — | 0.698 | 6 |
| Brazil | 0.328 | — | 0.455 | 9 |
| India | 0.242 | — | 0.518 | 8 |
| Nigeria | 0.133 | — | 0.275 | 11 |
| DR Congo | 0.085 | — | 0.158 | 13 |
| Yemen | 0.065 | — | 0.122 | 13 |

These shares apply at full ramp and surveillance ×1. The death lag adds 7 days.

### 3.5 Public status, reporting state and publications

**Announced:** `announced_i(t) = announceDay_i ≥ 0 && announceDay_i ≤ t`.

**Contact lost (`down`)** is exactly the engine's govDown (SPEC §2.6.1), read on each sampled day:

```
down_i(t) = status_i === COLLAPSED || (status_i === FALLEN && sim._govDown[i] === 1)
```

It is read, not inferred from day-sampled statuses. Inference would get three engine sequences wrong:
- COLLAPSED → CLEARED (the clearing sweep accepts COLLAPSED);
- a collapse and a fall on the same day (the engine sets `_govDown` 1);
- a rebuild or a clearing, then a fall, on the same day (the engine sets `_govDown` 0).

**Down ended** on day *t* when the country was down at the previous day's sample and is not down now. That happens
through a rebuild, a clearing, or a rebuild and a fall on the same day. `seedOutbreak` never changes `down`.

**Public status `ostatus_i(t)`** (`ZOfficial.OSTATUS`, labels in parentheses). The first matching row wins:

| Order | Code | Name (label) | When |
|---|---|---|---|
| 1 | 6 | `UNINHABITED` | Not inhabited |
| 2 | 0 | `NONE` ("No reports") | Not announced. This covers truly untouched, undetected, denying, cleared-while-denying and silently fallen countries (§2.6.1: "an undetected country that falls announces nothing"). |
| 3 | 3 | `NODATA` ("No data") | Status COLLAPSED (that is, down and not FALLEN) |
| 4 | 4 | `FALLEN` ("Fallen") | Status FALLEN. A fall while collapsed is FALLEN; its figures stay frozen from before the collapse. |
| 5 | 2 | `LOCKDOWN` ("Martial law") | Status LOCKDOWN |
| 6 | 5 | `CLEARED` ("Cleared") | Status CLEARED |
| 7 | 1 | `OUTBREAK` ("Outbreak") | Status DETECTED |

Rows 3–7 apply only to announced countries, because row 2 comes first. **An announced country is never CLEAN or
HIDDEN.** `seedOutbreak` and the arrival sweep set DETECTED at once when `detectDay ≥ 0`, and announcing needs
`detectDay ≥ 0` (0 cases in the critic's 270 runs). This is asserted as invariant I7, so it needs no status row of its
own. A violation is a stop-and-report (§11). An announced country that is re-infected goes from CLEARED to DETECTED at
once, so to OUTBREAK, as in the engine.

The flags `AIR_CLOSED`, `BORDER_CLOSED`, `AIR_FORCED` and `BORDER_FORCED` are public, because grounding flights and
sealing borders are public acts (§2.6.3). `DENYING` is never public.

**Reporting:** `reporting_i(t) = announced ∧ ¬down ∧ ¬(status FALLEN ∧ fallDay_i < t)`.

**Publications.** At most one per country per day. When several rules apply on the same day, the first in the order
**(a) > (d) > (c) > (b)** wins, and the winner's data days apply.
- **(a) First report:** the first sampled day on which the country is announced, **whatever its status**. This
  includes a day on which it is down (an announcement forced at collapse; 1 in 270 runs), a day on which it is FALLEN
  (forced at the fall), and a day that ends CLEARED (the announcement delay ends and the clearing sweep runs on the
  same day; 3 in 270 runs). It is the only publication ever made while down.
- **(d) Resumption:** a day on which down ended (a rebuild or a clearing) and the country is reporting.
- **(c) Final report:** status FALLEN, `fallDay_i = t`, and not down.
- **(b) Regular report:** reporting, and `t mod CADENCE = off_i`.

**Report *k*** of country *i* (k = 0, 1, …):
- **Data days.** For (a) and (d), `dd = ddD = t`, because the government reports what it knows now. For (b) and (c),
  `dd = max(prevDD_i, t − lagC_i)` and `ddD = max(prevDDd_i, t − lagD_i)`. Both are non-decreasing.
- **Ramp start.** `t0_i = t` for (a) and (d).
- **Shares:**
  ```
  a_c = min(A_CAP, (A_LO + (A_HI − A_LO)·h_i^A_POW) · (1 − STEALTH_K·stealth) · surveillance^SURV_POW
                   · (1 − (1 − RAMP0_C)·exp(−(t − t0_i)/RAMP_DAYS)))
  a_d = min(A_CAP, (D_LO + (D_HI − D_LO)·g_i^D_POW) · (1 − (1 − RAMP0_D)·exp(−(t − t0_i)/RAMP_DAYS)))
  ```
- **Increments:**
  ```
  ΔV = max(0, V_i(dd) − Vrep_i)      ΔD = max(0, Dt_i(ddD) − Drep_i)
  ```
  Vrep and Drep are the truth values the previous report was based on. They are kept per country, not in the ring,
  so a long freeze is still exact.
- **Updates:**
  ```
  casesRaw_i += min(ΔV, a_c·ΔV·j(i, 3k))       deaths_i += min(ΔD, a_d·ΔD·j(i, 3k+1))
  active_i    = min(A_CAP·A_i(dd), a_c·A_i(dd)·j(i, 3k+2))
  Vrep_i = max(Vrep_i, V_i(dd))                Drep_i = max(Drep_i, Dt_i(ddD))
  cases_i = max(1, casesRaw_i)                 humans_i = max(0, pop0_i − cases_i)
  ```
  An announced country has confirmed at least the one case it announced. That is the only over-report allowed (§4.2).
  The jitter on `active` keeps a reader of the guide from inverting it exactly.

Reported cumulative counts apply the *current* ascertainment to *new* cases only. Missed cases stay missed, and counting
improves going forward, as real confirmed-case series do. Between publications the values stand. A country that is not
reporting keeps its last report, which is how frozen figures arise. NONE means every value is 0.

**A re-sample** (§3.8, after a mid-run `seedOutbreak`) runs the publication pass too, for the countries that have not
yet published that day. This matters when `seedOutbreak` re-infects a CLEARED country that detected an outbreak but
never announced it: `_startAnnouncement` can announce it at once, and its first report (a) is then published in the
re-sample.

### 3.6 Collapse, rebuild, falls, small countries and regions

**Collapse.** No report while `down`, except a forced first report (a). The figures freeze at the last report, and the
map shows "No data". The tooltip reads "No data since day {downDay} · last report day {pub}", where `downDay` is the
first sampled day of the current down period.

**Rebuild or clearing.** On the day down ends, a resumption report (d) with `dd = t`. It covers the whole dark period
at a freshly ramped share, which produces the realistic catch-up jump. It is not a dispatch.

**Falls.**
- A fall the country had announced, while its government stands: one final report (c) on `fallDay`, then frozen.
  FALLEN is public.
- A fall while collapsed, including a collapse and a fall on the same day: no final report; frozen since the last
  report; FALLEN is public.
- A rebuild or clearing and a fall on the same day: not down, so (d) wins over (c), with `dd = t`. Then frozen.
- An unannounced fall: NONE throughout. It is revealed at the end.

**Small countries** follow the same rules with their own `health` and `gov` (WGI/UHC-mapped, §4.3). Their dots take
the official classes.

**Regions.**
- Figures are national, because governments report national totals.
- In fog mode, region dots show each region's phase on the country's latest data day, `rPhase(r, asOf_i)`, from the
  engine's stamps. A NONE country gets no dots.
- The panel's Regions list shows the reported phases with their day, and no bars or counts, because those would be
  truth. Every region surface is listed in §6.3b, and the region dispatches follow §6.4.

**The world (daily series).** `cases`, `deaths`, `active` and `humans` (= `W0 − Σ cases_i`) are sums over countries.
The series also count:
- `reporting`;
- `noData` (announced and down, or frozen after a fall);
- `knownFallen` and `knownFallenRule` (publicly fallen; all countries, and mapped countries only).

A truth-only count, `silent` (reached, `firstDay ≥ 0`, and not announced), is **used only for the end-card reveal and
the harness, never shown during play**.

### 3.7 Determinism, and no shared engine code

There is **no stateful stream and no draw on any engine stream.**
- `base = hash32(seed >>> 0, SALT)`.
- `seed_i = hash32(base, i)`.
- `off_i = seed_i mod CADENCE`.
- `u(i, m) = hash32(seed_i, m) / 2^32`.
- `j(i, m) = exp(NOISE·(2u(i, m) − 1))`.

The result is a pure function of the seed, the country and the report number. It does not depend on sampling order
or on anything else, so there is nothing to clone or serialise. The same seed, parameters and engine give
byte-identical official arrays.

**`official.js` runs no engine code.**
- It has its own copy of `hash32`: the one line of SPEC §2.11, byte-identical.
- It has its own copies of the status and flag codes.
- P6-1 checks all three against `ZSim._internal.hash32`, `ZSim.STATUS` and `ZSim.FLAG`. The test may call the engine;
  the observer may not.

The reason: calling an engine function shares its V8 compiled-code state with the live engine. The A24 fault shows
that this state can change engine results under V8's default flags, and the page, the harness and the P6 tests all
run with default flags. For the same reason, **all of the observer's changing numbers live in typed arrays**, with no
per-report or per-day object literals. Objects are built only for returned results (`view`, `reports`, `reveal`).

### 3.8 Sampling, gaps, clones

**`obs.sample()`** depends on how the simulation's day compares with the observer's last day:
- `sim.day === lastDay + 1`: the normal path.
- `sim.day === lastDay`: a re-sample after a mid-run `seedOutbreak`. It refreshes that day's truth sample, status row
  and world sums, and runs the publication pass for the countries that have not yet published that day (§3.5).
- `sim.day > lastDay + 1`: a gap. If `sim.hist` exists, the observer fills each missing day from the Float32 rows
  (`V = pop0 − S − R`, `Dt` from `D`, `A = E + Z`, the status from `hist.status`) and sets `obs.approx = true`.
  - `down` on a filled FALLEN day reads the current `_govDown[i]`. This is exact, because FALLEN is terminal and
    `_govDown` is written only at the fall.
  - The measured error is up to 52 people in China's V at day 730.
  - Without history, the record jumps: no reports for the missing days, and `approx = true`.
- `sim.day < lastDay`: throws. The page catches it (§6.2).

**`ZOfficial.observe(sim)`** attaches and samples the current day. A late attach fills the gap from day 0, as above.

**`obs.clone(sim2)`** deep-copies the observer for a clone taken on the same day; otherwise it throws.

**In the page**, `startRun` attaches an observer to every live run before the demo's `preDays` loop. The page samples it
in `stepLive` and after every `seedOutbreak`. It is always running, so toggling fog mid-run has the full record.

**Storage** (typed arrays only):

| Data | Shape | Size at 730 days |
|---|---|---|
| Report log per country (`pub`, `asOf` Int16; `cases`, `deaths`, `active` Float64) | Capacity `ceil(T/CADENCE) + ceil(T/30) + 2` per country, about 132. This is valid because a rebuild cycle lasts at least 31 days (`REBUILD_DAYS` 30). | About 0.75 MB |
| `ostatus` per day | Uint8Array(T·n) | 150 KB |
| World series | 8 × Float64Array(T) | 47 KB |
| Truth series and outcome snapshot | 2 × Float64Array(T) + 2 × Float64Array(n) | 15 KB |
| Truth ring | 3 × 32 × n × Float64 | 157 KB |

The total is about 1.1 MB, against a budget of 1.5 MB. A Lurker run publishes about 11,700 reports, at most 99 per
country.

### 3.9 API (`ZOfficial`; recorded in SPEC §3.8 by the spec builder)

```
ZOfficial.VERSION = "1"
ZOfficial.CONSTANTS = {…§3.4}                                   // frozen
ZOfficial.OSTATUS = {NONE:0, OUTBREAK:1, LOCKDOWN:2, NODATA:3, FALLEN:4, CLEARED:5, UNINHABITED:6}
ZOfficial.OSTATUS_LABEL = ["No reports","Outbreak","Martial law","No data","Fallen","Cleared","Uninhabited"]
ZOfficial.observe(sim) → obs
ZOfficial.lagOf(world, i) → {cases, deaths}                      // days
ZOfficial.caseShare(world, i, params, sinceStart = Infinity) → a_c   // pure helpers for the guide and tooltips
ZOfficial.deathShare(world, i, sinceStart = Infinity) → a_d
obs.sim, obs.firstDay, obs.lastDay, obs.approx
obs.sample()
obs.view(day) → {cases, deaths, active, humans: Float64Array(n), status: Uint8Array(n) /* OSTATUS */,
                 flags: Uint8Array(n) /* public bits only */, asOf, pub: Int16Array(n)}   // latest report with pub ≤ day; cached per day
obs.reports(key) → {pub, asOf: Int16Array, cases, deaths, active: Float64Array}           // copies, in order
obs.world → {cases, deaths, active, humans, reporting, noData, knownFallen, knownFallenRule: Float64Array(maxDays+1)}
obs.reveal() → {day /* E */,
                world: {cases:[official, true victims], deaths:[official, true dead], fallen:[known, true], fallenRule:[known, true]},
                gaps: [{key, cases, victims, ratio}],
                coverups: [{key, detectDay, announceDay, days, victims /* V at announceDay */, firstReport}],
                silent: {count, victims, fell, coveredUp}, frozen: {count, cases, victims}}
obs.clone(sim2) → obs2
```

**Reveal definitions:**
- **The outcome day *E*:** `sim.endedAt.day` under `runOn`, otherwise `sim.outcome.day`, otherwise `sim.day` for a run
  still going. Everything "at the outcome", in the reveal and in the harness (§7), is on day *E*.
- **True dead** is `Σ(C + X)` on day *E*. When *E* = `outcome.day`, this equals `outcome.summary.dead`, the figure the
  end card shows.
- **`gaps`:** up to 5 announced countries of `pop0 ≥ 1M` (§2.2.5's ranking rule), ranked by `victims − cases` on day
  *E*, with `ratio = victims / cases`. Silent countries never enter the top 5; the `silent` line covers them. If a
  country's only report is the 1-case floor (`casesRaw < 1`), its `ratio` is `null`, and the end card says "only its
  first case reported".
- **`coverups`:** only countries with `announceDay > detectDay`.
- **`silent`:** reached by *E* and never announced. `coveredUp` counts those with `detectDay ≥ 0`: the government
  knew and kept quiet (it was still denying, or the outbreak cleared while it was denying).

**Backward compatibility:**
- `ZSim` is unchanged, and the identity tool's static check holds.
- `app.js` reads `window.ZOfficial` at each `startRun` and guards every use (`typeof ZOfficial === 'object'`). The fog
  toggle is hidden without the module, so an older build still works.
- Nothing is stored on `sim` or `world`.

### 3.10 Prototype check (scratch module on `tools/baseline-v7/sim.js`; the §7 set, 30 runs per strain)

These were measured in two iterations, which A27 records honestly:
1. The first curve had `D_POW` 1.5 and no separate death ramp. It gave death gaps in standing countries of
   4.0 / 3.5 / 3.2 / 2.9 (Shambler / Sprinter / Lurker / Revenant), above the 2.74 benchmark. I moved to `D_POW` 1 and
   added `RAMP0_D` 0.7.
2. Separately, an over-report check made me cap each increment at the true increment and keep the 1-case floor
   outside the running sum.

No held-out row was involved; only the §2 benchmarks were compared. The final numbers are below. The review's
amendments change the jitter indexes and add jitter to `active` (§3.5), and correct `down` in rare same-day cases. So
these medians are the prototype's; harness builder H's 40-seed measurement (`tools/official-p6.json`) is the record.

| | Shambler | Sprinter | Lurker | Revenant |
|---|---|---|---|---|
| **True / reported dead, world, all countries** | **3.09** | **6.10** | **3.09** | **3.44** |
| True / reported dead, standing countries only (this leaves out exactly the collapses) | 2.78 | 2.91 | 2.26 | 2.14 |
| True / reported dead by gov tercile | 5.6 · 2.2 · 1.5 | 1,535 · 2,490 · 190 (collapse freezes) | 8.4 · 2.1 · 1.4 | 43 · 5.1 · 1.8 |
| True / reported cases at the outcome, by health tercile (low · mid · high) | 11.6 · 4.0 · 2.4 | 472 · 206 · 31 | 25 · 6.3 · 3.7 | 65 · 8.3 · 2.7 |
| Reported / true cases, world, days 30 · 60 · 120 · outcome (median) | 0.046 · 0.10 · 0.21 · 0.185 | 0.008 · 0.066 · 0.14 · 0.13 | 0 · 0.042 · 0.11 · 0.109 | 0.06 · 0.083 · 0.13 · 0.143 |
| Days from first true case to first report, by gov tercile (the engine's detection plus announcement) | 25 · 14 · 9 | 7 · 0 · 0 | 46 · 42 · 39 | 26 · 18 · 14 |
| Reached countries with no figures at the true world peak (of which silent) | 11% (4%) | 51% (2%) | 20% (1%) | 51% (0.5%) |
| Days the reported world peak trails the true peak | 6 | 14.5 | 30 | 6 |

The checks: official counts never decreased (0 violations), never exceeded the truth (0, after the fixes), and 120
of 120 runs were bit-identical with and without the observer.

**The demo in fog mode** (seed 436):
- Day 20: 11 countries reporting, 6,946 reported cases against 731K true.
- Day 90: 85 reporting, 88 with no data.
- Day 110 (the world falls): 437M reported against 3.73B true, and 110 countries with no data.
- Brazil: 19.7M reported cases against 204M victims, and 16.8M reported dead against 191M.

**Against the benchmarks**, stated plainly:
- **Deaths, all countries** (the COVID-19 figures also cover all countries): 3.09, 3.09 and 3.44 for Shambler, Lurker
  and Revenant, against 2.74 (WHO) and 3.07 (IHME). Sprinter's 6.10 is about twice that, because its collapses freeze
  reporting. The standing-country subset (2.1–2.9) is shown only as a diagnostic.
- **Cases, high-health tercile:** 2.4 (Shambler), 3.7 (Lurker), 2.7 (Revenant), and **31 (Sprinter)**, against
  COVID-19's 1.8 (high-income Americas) and about 2 (high-income Americas and Europe) in Q3 2021. The zombie values
  are higher because stealth hides bites, and Sprinter's speed outruns both the counting ramp and the lag.

---

## 4. The identity guarantee and the new data's invariants

### 4.1 Proof that the true dynamics stay bit-identical to `tools/baseline-v7`

| Layer | What proves it |
|---|---|
| **L1 bytes** | New test P6-0: the sha256 of `src/sim.js` equals that of `tools/baseline-v7/sim.js` (`31d82f46…`), and `buildZData()`'s `zdataHash` equals `tools/baseline-v7/zdata.json`'s (`e125cde4…`). No builder may edit `src/sim.js` (a stop rule). P6-0 pins the engine **for package 6**. After the package it stays as a regression check that fog did not touch the engine. A later package that intends to change `src/sim.js` re-points or retires P6-0, with its own approval, as P5-1's header says. |
| **L2 structure** | `src/official.js` reads only the members of §3.2, writes nothing and calls no engine function (§3.7). P6-2b enforces this with a Proxy. It adds nothing to `ZSim`, `sim` or `world`. `tools/identity.mjs` keeps its strict checks: `Object.keys(ZSim)` equal; no public property added to `sim` or `world`. A new export, `FOG_ADDED = Object.freeze({zsim: [], world: [], sim: []})`, is the explicit list of fields fog may add. It is **empty** and pinned by P6-1I; a non-empty list needs a decision record. |
| **L3 behaviour** | `tools/identity.mjs --observer src/official.js --a <engine>`. **`--observer` requires an explicit `--a`. The tool's default `--a` stays `tools/baseline-v6/sim.js`, so P5-1 is unchanged.** In observer mode, the ZDATA check is against `tools/baseline-v7/zdata.json`. B is `src/sim.js` with a `ZOfficial` observer attached to every B simulation and every B clone (`obs.clone`). **On both sides**, the driver expands `step(k)` and `runTo(d)` into consecutive `step(1)` calls, reproducing their argument handling and return values exactly (`step`: `Math.floor`, ≤ 0 → false, true when a day ran; `runTo` returns the simulation). `step(k)` is exactly k calls of `_stepOne`. So both sides make the same sequence of calls (§7.3), and any difference can come only from the observer. B calls `obs.sample()` after each `step(1)` and after every `seedOutbreak`. After each B run, the tool asserts §4.2's invariants on its observer and prints coverage counts (§9). **Acceptance:** `--a tools/baseline-v7/sim.js`, F + 600 scenarios × meta-seeds 1 and 2, every event type seen. **In `npm test`:** P6-1I with A = a byte copy of `src/sim.js`, so it tests purity alone and never needs re-pointing. |
| **L4 purity** | P6-2: deep snapshots of every own property of the simulation **and of the world** (typed arrays bytewise, events as JSON, the streams) are taken before and after `obs.sample()`, and must be identical. This covers 20 random days of runs for each preset (a split-country patient zero, `regions: false`, `runOn`, history off). A simulation stepped with an observer also equals one stepped without at days 50, 200 and the end. P6-2b is the Proxy test (§9). |
| **L5 page** | U6-2: with fog on and with fog off, the same scenario code run to day 60 in the page gives the same sha256 of `sim.history` and `sim.hist`, and the same `#code-input` value. Both also equal a simulation built in the page from the same scenario code **with no observer attached**, stepped with `step(1)` to day 60. The toggle never changes a scenario code or the URL hash. U4-8's futures still match `runHeadless`. U6-10: an observer that throws changes nothing a fog-off user sees (§6.2). |
| **L6 harness** | The 34 rows with a target are unchanged: a default-list run at 40 seeds with `--compare tools/realism-p5-after.json` is identical on every non-perf row present in both files (`official` is new). `REALISM_FILE` stays `tools/realism-v7.json` with `stale: false`. **No held-out row is computed in this package.** |

P5-1 stays as it is (A = v6, the tool's default; "src/sim.js has v6's results"). `test/identity.test.mjs` is not
edited.

### 4.2 Invariants of the official data (P6-3 to P6-6, and the identity tool on every generated scenario)

- **I1 Nothing before the announcement.** On every day before `announceDay_i`, or on every day for a country that never
  announces: `ostatus = NONE`, no report, and every official value 0. This covers a country cleared while denying, an
  undetected fall, and `responses: false`.
- **I2 Cumulative counts never decrease.** `cases_i` and `deaths_i` (per country and world) are non-decreasing in
  *t*, and so are `asOf` and the death data day.
- **I3 No over-reporting of counts.**
  - `casesRaw_i ≤ V_i(asOf_i)`, and the displayed `cases_i ≤ max(1, V_i(asOf_i))`. The one case an announcing country
    confirms is the only over-report allowed, for example an imported case whose local V is 0.
  - `deaths_i ≤ Dt_i(asOfD_i)`.
  - `active_i ≤ A_CAP·A_i(asOf_i)`. `active` may exceed *today's* truth after a decline; that is the lag, not an
    over-report.
  - `humans_i ≥ pop0_i − max(1, V_i(asOf_i))`.
- **I4 Frozen when contact is lost or a country falls.** On a day with `down_i`, and on every day after `fallDay_i`,
  there is no publication **except a first report (a)**, and otherwise the values equal the last report's. On the day
  down ends, the publication is (d), or (a) if it is the first, with `t0 = dd = t`.
- **I5 Cadence and lags.** Publications happen only under (a)–(d), at most one per country per day, with the
  precedence of §3.5. `t − asOf ≤ lagC_i`, except when clamped to the previous `asOf`. (a) and (d) have `asOf = t`.
- **I6 Determinism.** The same seed gives identical logs and arrays. Two observers on one simulation agree. Different
  seeds give different weekday offset vectors (`off_i` over all countries).
- **I7 Consistency.**
  - The world series equal the sums over countries every day.
  - All values are finite and ≥ 0.
  - `ostatus` follows §3.5's ordered table.
  - `down_i` equals the engine's govDown (`status === COLLAPSED || (status === FALLEN && _govDown === 1)`) every sampled day.
  - **An announced country is never CLEAN or HIDDEN.**
- **I8** Clone continuity: `obs.clone` on day *d*, with both runs continued, equals an uncloned observer.

---

## 5. Cost

| Budget | Value | How measured |
|---|---|---|
| Observer self-time | ≤ 3% of the same run's engine time, and ≤ 5 ms per 730-day full-history run, for every preset (Brazil, seed 1) | New `tools/bench.mjs --only official` workload. **The budget metric is timed directly:** the sum of `performance.now()` intervals around each `sample()`, against the sum around each `step(1)` of the same run. The cross-check is the paired difference of wall times (A = the run alone, B = the run plus `sample()` each day, alternating, on a quiet machine with §7.7's A-against-A gate). It is reported beside the metric, and a cross-check above 5% is reported to the user. Prototype (unoptimised, machine not quiet): Shambler 3.57 ms (2.7%, only 0.3 points under the budget), Sprinter 0.56 (1.1%), Lurker 3.58 (1.8%), Revenant 2.33 (1.9%). The live path must stay ≤ 1.03 × the plain run. |
| Test 12 | Unchanged: < 1000 ms full history, `runHeadless` < 300 ms | Guaranteed by L1. Test 12, `runHeadless` and the futures never run an observer. |
| Page frame | One frame per refresh at speed 3 with fog on; no long task (> 50 ms) while playing or on toggling fog | U6-8 (U-6 rerun in fog mode) |
| Page size | ≤ **1,200,000 bytes** (from 1,098,433; an estimated +60 KB: `official.js` about 20 KB, `app.js` about 30 KB, CSS and template about 5 KB, guide text about 5 KB). The 2 MB ceiling is unchanged. P measures the page after its first draft and reports it. | `npm run build` |
| Memory | Observer ≤ 1.5 MB per simulation at 730 days | P6-12 (array sizes) |
| Test time | `npm test` parallel phase ≤ the plan commit's wall time + 10 s, in the same session; `test/official.test.mjs` ≤ 20 s alone; `test/identity-official.test.mjs` ≤ 20 s alone; smoke ≤ +60 s; harness `official` metric ≤ 30 s at 40 seeds | Step 5 |

---

## 6. UI

### 6.1 The toggle (D4)

- **Setup drawer:** checkbox `#setup-fog`, "Fog of war: show only what governments report", with the help line:
  "Figures arrive late and under-counted, and stop when a government falls. The truth is revealed at the end.
  The outbreak itself is the same, so scenario codes don't change."
- **Map tools:** `#btn-fog`, with visible text "Fog of war", `aria-pressed`, and the title "Show only official figures
  (F)". It sits next to `#btn-metric` and is ≥ 44 px on phones.
- **Masthead:** `#fog-stamp`, "Official figures", in the stamp style beside `#day-label`. It is hidden when fog is off
  and is not a control.
- **Shortcut `F`:** "Fog of war on or off", added to `SHORTCUTS` and the help. It is ignored when Ctrl, Alt, Meta or
  Shift is held.
- **Storage:** `zed.fog` (`'1'`/`'0'`) in localStorage, wrapped in try/catch; §5.7's key list grows to four. It is
  not in scenario codes, the URL hash or `encode`. When saved on, it applies to the demo too.
- **Toggling** works at any time, mid-run included; turning fog off shows the truth at once. Within one frame it
  re-renders the map, tiles, timeline, feed (`rebuildFeed`), story bar, board, table, panel, tooltip, legend and the
  fallen strip. `#live` says "Fog of war on: you see only what governments report, as of their last report." or "Fog of
  war off: you see the true state."

### 6.2 Implementation shape

`viewData()` returns, when fog is on, an **official view** of the same shape `{S, E, Z, D, R, status, flags}`, built
from `obs.view(day)`:

| Field | Official value |
|---|---|
| `S` | `humans` |
| `E` | 0 (never displayed as a figure: `#cp-bitten` is hidden in fog, §6.3b) |
| `Z` | `active` |
| `D` | `deaths` |
| `R` | 0 |
| `status` | OSTATUS mapped to `ST`: NONE→CLEAN, OUTBREAK→DETECTED, LOCKDOWN→LOCKDOWN, NODATA→COLLAPSED, FALLEN→FALLEN, CLEARED→CLEARED |
| `flags` | Public bits only |

So `stageClass`, `humClass`, `leftFrac`, the overlays and the board work unchanged, and never see HIDDEN or DENYING.
Only the text and labels below change. The official view is cached per day, like `viewData`.

**`regionData()` is the second switch point.** In fog it returns `null`, and every region surface uses the reported
phases instead (§6.3b).

**Fault isolation.** Every page call into the observer goes through one guard: `observe`, `sample`, `view`, `reveal`
and `world` reads. On any exception, the guard:
- detaches the observer for the rest of that run;
- switches the view to the truth if fog was on;
- disables the fog button and checkbox for that run, with the title "Fog of war is unavailable for this run";
- says so once in `#live`, and logs one `console.error`.

`stepLive`, the frame loop and every fog-off surface go on exactly as without fog. The next `startRun` attaches a fresh
observer. U6-10 checks this.

### 6.3 Each surface in fog mode

| Surface | With fog on |
|---|---|
| **Map fill** | The stage comes from `active/pop0`, with the same thresholds. "No reports" countries are `st-0`, which includes truly infected silent ones: that is the fog. A new class `.fog-nodata` (fill `--nodata`, plus the collapse hatch) marks NODATA. FALLEN and CLEARED are shown as public. The humans metric uses `humans/pop0`. Dots work the same way; a no-data dot is filled `--nodata`. **Empty state:** until the first report, the map shows the caption "No government has reported a case yet." |
| **Overlays** | `.is-hidden` and `.is-denying` are never drawn (truth). Sealed borders, grounded flights, the collapse hatch and the patient-zero crosshair stay: they are public, or the player's own action. |
| **Canvas** | Draw only public flights: the "zombies walk off" and "held on landing" arcs (each is a public `zombieFlight` notice). No bitten-only arcs, sea crossings or land chevrons. Outbreak pulses fire at `detected` events (announcements) instead of `arrival`. Under reduced motion: static rings at announcements. |
| **Region dots** | Only for countries with a report, by `rPhase(r, asOf_i)`. None for NONE. |
| **Legend** | Stage swatches labelled "Reported cases per person"; "No reports" (the untouched swatch); a new "No data" swatch (`#legend-nodata`). The dotted and dash-dot items are hidden. |
| **Tiles** | **Humans left (reported):** `W0 − Σcases`, sub "{x}% of start · {Δ} this week". **Zombies (reported):** Σactive, sub "{Δ} this week · reported peak {P} on day {d}". **Countries fallen (known):** `knownFallenRule / 175`, sub "{announced} of 202 have reported cases · world falls at 88 of 175". The title adds "Countries that fell without telling anyone are not counted until the end." Hidden survivors stay out of the tiles. Weekly deltas come from the world series at d − 7. **Empty state:** before the first report, the subs read "No government has reported a case yet." |
| **Fallen strip** | `#fallen-strip` fills from `obs.world.knownFallenRule[d]`. |
| **Timeline** | No truth areas. A solid `--official` step line shows the reported humans share, plus right-axis log lines for reported zombies (solid) and reported cases (dashed), labelled "Humans (reported)", "Zombies (reported)" and "Cases (reported)". Story markers appear only for events visible in fog (§6.4); intervention diamonds stay. **Ghost lines and the response result sentence are hidden until the end** ("The effect of this change shows when the truth comes out."), because a projection to day 730 would reveal the truth. At the end they appear with the reveal. The scrubber's `aria-valuetext` reads "Day 143: 5.2 billion humans reported, 1.9 million zombies reported". **Empty state:** "No government has reported a case yet." in the plot area until the first report. |
| **Tooltip** | Name; official chip ("No reports", "Outbreak", "Martial law", "No data", "Fallen", "Cleared"); "Reported cases", "Reported dead", "Reported zombies"; then "As of day {asOf} (report of day {pub})", "No data since day {downDay} · last report day {pub}" or "No reported cases". "First case" becomes "First reported: day {announceDay}". The Regions row shows reported phases, with no last-free note. The Borders and Flights rows are unchanged. The sparkline shows reported cases and zombies as steps. |
| **Country panel** | Stats come from the official view, plus an "As of" line. `#cp-origin` becomes "First reported on day N", with the public cause (imported case from {city}, video leaked, or forced by martial law, collapse or fall). `#cp-chart` shows the reported-humans line plus the two reported log lines. The `#cp-timeline` chips are public only: Admitted, Imported case, Flights grounded, Borders sealed, Martial law, Contact lost, Restored, Fallen, Cleared; no Arrived or Detected. `#cp-why` reads "Officials report {cases} cases and {dead} dead as of day {asOf}. Reports come about every 7 days, {lag} days behind." `#cp-behaviour`, `#cp-bars` and the bitten stat (`#cp-bitten`) are hidden. Regions: §6.3b. Levers and start buttons are unchanged. In fog, the surveillance lever's help adds "Higher surveillance also raises the reported figures." |
| **Dispatches, headline, `#live`** | Filtered by §6.4; the headline and callout come from visible events. Generated official milestones: "Reported zombie count passes {1 thousand / 1 million / 100 million / 1 billion}" (pri 60, from `obs.world.active`; deterministic and scrub-safe). Text rules as today (names through `nameOf`; no real organisations named). |
| **Leaderboard** | Hardest hit: reported cases per head. Holding out: reporting countries, by reported humans share. A no-data row shows "(no data)". Footer: "{n} countries have reported cases · ranking countries of 1M+ people". |
| **Table** | Columns: Country, Status (official chip), Humans left % (reported), Reported zombies, Last report. On a phone: Country, Status, Humans %. |
| **End card** (always the truth, as today) | **The reveal is shown when fog was on at any point during the run** (a per-run flag, reset by `startRun`). `#ec-reveal`, "What the reports missed", shows: <ul><li>official against true totals (cases against victims, dead, known against true fallen);</li><li>the biggest gaps ("India: 2.1M reported, 41M in truth (19×)"; for a floor-only country, "{Name}: only its first case reported, {V} in truth");</li><li>"The cover-up in {name} hid {N} victims for {D} days": the largest by victims at announcement, among countries with `announceDay > detectDay`;</li><li>"{k} countries were hit but never reported a case ({c} of them knew and kept quiet); {j} of them fell";</li><li>"{m} countries stopped reporting when their governments fell".</li></ul>Figures follow §3.9's definitions on day *E*. If fog is on at the end, the timeline's truth areas fade in under the official lines (400 ms; instant under reduced motion). `#ec-reveal-map`, "Show the true map" (aria-pressed), switches the map to the truth for the rest of the run; Replay and New seed reset it. On a phone the reveal is in the bottom sheet, with the top 3 gaps. |
| **Odds** | Unchanged: its futures replay the run from day 0 with different seeds, so they reveal nothing hidden. |
| **Guide** | A new sub-section of "4. The rules", right after "Noticing, telling and covering up": **"Official figures (fog of war)"**. <ul><li>Numbers come through `gv`, with a new source kind `OFFICIAL.<K>` (`ZOfficial.CONSTANTS`).</li><li>Derived values (`obsLagTypical`, `obsCaseTypical`, `obsCaseBest`, `obsCaseWorst`, `obsDeathTypical`) come from `ZOfficial` helpers, never re-derived in `app.js`.</li><li>Evidence facts appear as literals only from a frozen `GUIDE_EVIDENCE` table (`{text, source}`), built from R-E's verified rows; each is matched by a build test against SPEC §2.13's evidence table.</li><li>One line says that raising surveillance raises the reported figures (`surveillance^SURV_POW`).</li><li>Section 9's line "official figures are not modelled (the map always shows the truth)" becomes "governments act on the true state, not on their own figures; fog of war changes only what you see".</li></ul> |
| **Help, accessibility, themes** | Help gains the `F` shortcut. In fog, `#map`'s aria-label reads "Day 120 (official figures): 31 countries reporting cases, 4 known fallen". New tokens `--nodata`, `--official` and `--fog-stamp` are defined in all three theme blocks (§5.1). They pass the colour-vision check against vermilion and blue and use no purple, and `app.js` hard-codes no colour. On phones nothing scrolls horizontally at 320 px, the reveal sits in the bottom sheet, and touch targets are ≥ 44 px. Under reduced motion the reveal does not fade, and there are no pulses. |

### 6.3b Truth read outside `viewData()`, and its fog treatment

These surfaces read the truth directly, so the official view alone does not cover them. The list is the minimum.
**Builder P writes a complete table of every truth read in `app.js`** (`sim.state`, `sim.history`, `sim.hist`,
`sim.events`, `sim.rstate`, `sim.flights`, `explain`, `dayView`, `regionView`, and the region stamps), each with its fog
treatment, in `docs/package-6-truth-reads.md`. Reviewer R-P reviews it before gate G2.

| Surface or helper | Truth it reads | In fog |
|---|---|---|
| `regionData()` | Region open people and zombies (history or live) | Returns `null`. Region surfaces use `rPhase(r, asOf_i)` and nothing for a NONE country. |
| `#cp-regions-sum` | Phases on the view day; `lastFree` | "{total} regions: {hit} reached, {o} overrun, {f} fallen, as of day {asOf}", from the reported phases; no last-free sentence. "No reports" for a NONE country. |
| `lastFree` (the "Last free" tag, the row's `is-last`, the tooltip's last-free note) | Region open people | Not computed (−1) |
| `walkersOf` (`explain().walking`, `hist.Z`) | Zombies between regions | Hidden |
| Region rows: meta, chips and `aria-label` | Open share, zombie count, stamps | Phase as of `asOf_i` and the stamps ≤ `asOf_i` only: "{Region}: {phase} as of day {asOf}". No open share, no zombie count, no last-free. The patient-zero tag stays (it is the player's own act). |
| `#cp-bars` (`explain()` rates) | Rates | Hidden |
| `#cp-bitten` | `E` | Hidden; it never prints the official view's 0 |
| `#cp-regions-news` | Region events | §6.4's release rule |
| `#fallen-strip` | `history.fallenRule` | `obs.world.knownFallenRule` |
| `firstRegionOf`, `seaRouteOf` (arrival lineage) | `arrival` events | Not used in fog: no arrival lineage on any surface |
| `#cp-behaviour` | Behaviour | Hidden |

**Held-out safety.** The guide renders the held-out SARS and mpox rows. Builder P and reviewer R-P take guide
screenshots and text dumps only of the fog sub-section, by its selector. The leak scan U6-9 runs with the guide closed.
Any accidental capture of the held-out rows is logged in both references' `exposures` with the existing writer.

### 6.4 Which events are visible in fog mode

Event **E** for country *i* on day *d* is visible on screen as follows:

| Type | Visible |
|---|---|
| `outbreak` | Yes (the player's own seeding) |
| `arrival`, `fizzled`, `coverup`, `hideout`, `milestone`, `hiding`, `crossover` | Never (truth; the reveal covers them) |
| `detected` | Yes. Text: "{Name} confirms its first cases", or the leak, imported or flight text. Never the denial length or lag: those are revealed at the end. |
| `zombieFlight`, `globalAlert`, `airClosed`, `borderClosed`, `lockdown`, `collapse`, `exodus`, `rebuilt`, `intervention`, `outcome` | Yes (public) |
| `fallen`, `cleared`, `reinfected`, `reemerged`, `fear`, `learned` | Only when *i* had announced by day *d* |
| `regionReached`, `regionFallen`, `lastRegion` | **Released late.** Released on the first publication day *p* of country *i* whose report covers the event (`asOf_i(p) ≥ E.day`), and shown on day *p*. Never released while the country is frozen. `regionReached` loses its source: "{Region}, {Country}: first cases reported", never "from {fromName}" or "on a flight from {fromName}". The other two keep the engine's text, which names no source. The same rule applies to `#cp-regions-news`. |

The fold and "one landing, one line" rules apply to the visible set. Story markers, `#live` and the headline use the
same filter. The release day is a function of the observer's log, so it is deterministic and safe to scrub.

---

## 7. Harness rows (report-only, metric `official`)

The metric is added to `METRICS` and to the default list, with no target. It does not change the "34 rows with a
target" count.

**Runs.** Each preset × the §7 set's patient zeros × seeds 1…cap(6): `createSim(world, P(id), seed, {history:
false})`, `seedOutbreak(pz, 5)`, `ZOfficial.observe`, then `step(1)` and `sample()` to the outcome. "At the outcome"
means day *E* (§3.9). The observer is loaded from `src/official.js`.

**Engines without announcements.** Every row reads n/a on an engine without `state.announceDay` (baseline-v2/v3).

**Measurement output.** `node tools/realism.mjs --only official --json tools/official-p6.json`. The file is guard-safe
(it has no held-out row, and its name is outside the guard's pattern). It is frozen after step 5 and quoted in the
README.

| Row | Definition | Benchmark printed in the label |
|---|---|---|
| `official.ascertainment` | World Σcases / ΣV on days 30, 60 and 120 and at the outcome, median [IQR] per preset | COVID-19: about 1.9% (Q3 2020) → about 9.5% (Q3 2021) |
| `official.caseGap` | Per preset, ΣV / Σcases at the outcome by healthIndex tercile, over countries with V ≥ 100 | COVID-19 Q3 2021: high-income Americas 1.8, African region 176.7; Ebola 1.5–2.5 |
| `official.deathGap` | Per preset, ΣDt / Σdeaths at the outcome: **world (all countries) first**; then standing countries (announced, never down, not fallen) as a diagnostic; then by govIndex tercile | COVID-19, all countries: 2.74 (WHO), 3.07 (IHME); India about 10 |
| `official.lag` | Per preset, the median days from true `firstDay` to the first report, by govIndex tercile; and the days the world's reported-active peak trails the true peak | Outbreak start to public communication: 32 days (1996–2014) |
| `official.noData` | Per preset, the share of reached countries that are silent, down or frozen on the day of the true world zombie peak (silent shown separately) | — |
| `official.coverup` | Per run: countries with `announceDay > detectDay` (and those with a planned delay ≥ `COVERUP_DAYS`), and the median true victims at announcement against the first report | Beijing SARS 2003: 37 shown against 339 |
| `official.invariants` | Invariant violations (I1–I5, I7) over every run: data plumbing, expected 0. It stays report-only, so the target count is unchanged; the unit tests enforce it. | — |

If R-E corrects a benchmark figure, the label follows R-E's verified wording. No constant changes with it.

---

## 8. Spec handling (decision D1)

**Where SPEC.md stands.** It is 399,995 bytes, and item 13 requires `b < 400000`, so at most 4 more bytes fit. The user
set the 400 KB ceiling in A19. Package 6 adds about 30,000 bytes:

| Section | Addition |
|---|---|
| §2.13 Official figures | Formulas, constants with anchors, the verified evidence table: about 8 KB |
| §3.8 `ZOfficial` API | About 2.5 KB |
| §5.9 Fog of war UI, plus §5.7 / §5.8 / §6 lines | About 7.5 KB |
| §7 P6 and U6 tests, identity, harness rows, budgets | About 7 KB |
| A25–A27 | About 3.5 KB |
| B.1 #17 rewritten, B.2 new choice, §0.2 / §0.3 / §1.1 / §4.2 lines | About 1.5 KB |

The new headings §2.13, §3.8 and §5.9 collide with no old number in Appendix C: the old spec had §2.1–2.12, §3.1–3.6
and §5.1–5.8. No §9–§13 heading may be added, because those resolve to history.

| Option | What it does | Cost and risk |
|---|---|---|
| **1. Raise the ceiling** (recommended) | `SIZE_CEILING` 400,000 → 450,000 by decision record A25. The 335 KB target stays reported. There is no per-package cap. Instead, A25 records a trigger: the first package whose draft would take SPEC.md past 450,000 bytes moves Appendices C and D to `SPEC-MAP.md` (about 22 KB) before adding its own text. | One constant and one record. The signed ledger, Appendix C, the citation machinery and items 7, 8 and 14 are untouched. Package 6 would land at about 430 KB, about 20 KB below the trigger. |
| 2. Split out reference appendices | Move Appendix C (section map, 16,468 bytes) and D (completeness index, 5,620) to `SPEC-MAP.md`. Items 7, 8, 13 and 16 then read both files, and `SPEC-MAP.md` gets its own ceiling. As first drafted, this option also moved A21's results (8,279 bytes) into an appended package-5 section of `SPEC-HISTORY.md`. **But this plan freezes `SPEC-HISTORY.md` (§10, acceptance 1), and opening it counts as a held-out exposure.** That part needs the user to lift the freeze and accept a logged exposure. | Without the A21 move, it frees about 22 KB, less than package 6's ~30 KB, so it does not make room on its own. It also changes the code paths of items 7 and 8, and how "Appendix C/D" citations in maintained files resolve. |
| 3. Condense | Rewrite §7.1 and §7.4's long test and row prose (about 30 KB), with a reviewer's line-by-line "no rule dropped" check | The most review work. It risks dropping a current rule, which is never allowed for size. The ledger's `current` targets stay valid only if every rule stays in its section. |

**Recommendation: option 1.** Option 2 is the right structural move at the trigger; option 3 risks rules for size.
**Builder S measures its draft. If package 6's addition exceeds 30,000 bytes, S stops and reports.**

**What the spec builder changes, after D1:**
- `tools/spec-check.mjs` items:
  - item 1 also checks every `ZOfficial.CONSTANTS` key, with its exact value, in §2.13's table;
  - item 10 also checks every `ZOfficial` member and every public observer method in §3.8;
  - item 6's list gains A25–A27;
  - item 12's `README_CHOICES` gains the keyword "official figures";
  - item 13's ceiling changes per D1.
- These items are covered automatically by the new text: 4 (new files in §0.2), 11 (P6-* and U6-* ids in §7) and 16
  (the `--observer` flag).
- S-1 stays "all 17 items".

---

## 9. Tests

**`test/official.test.mjs`** (new; owner O). The world is built once with `buildZData`.

| Id | What it checks |
|---|---|
| P6-0 | L1: the sha256 of `src/sim.js` and the ZDATA hash equal `tools/baseline-v7/`'s. Its header carries the re-pointing wording of §4.1 L1. |
| P6-1 | API shape: members; `CONSTANTS` frozen and equal to §3.4's values; `OSTATUS` and labels; the helpers. The observer's own `hash32` matches `ZSim._internal.hash32` on a fixed input list, and its status and flag codes match `ZSim.STATUS` and `ZSim.FLAG`. |
| P6-2 | Purity (L4), with `world` in the snapshots |
| P6-2b | Access: the observer runs on a Proxy of `sim` (and, through it, `world`, `state`, `params`, `hist` and the arrays). The get trap allows only §3.2's members, and throws when a get would return a function. The set, defineProperty and deleteProperty traps throw. A run to day 200 on one preset completes, and its official arrays equal an unproxied observer's. |
| P6-3 | I1, including a hand-set clone with cleared-while-denying, an undetected fall, and `responses: false` |
| P6-4 | I2, I3, I7 over every preset × Brazil, India, Nigeria × seeds 1–2, run on to 730 |
| P6-5 | I5: publication rules and their precedence, weekday offsets, data days and lags |
| P6-6 | I4 and `down`, on a fixture simulation object (as in P6-7) or a hand-set clone (§7's hand-set rule): collapse freeze; rebuild resumption; **COLLAPSED → CLEARED resumption**; **collapse and fall on the same day** (down, no final report, FALLEN public); **rebuild and fall on the same day** (not down; (d) wins over (c)); the fall's final report; **a first report (a) while down**; **a first report on a day that ends CLEARED**; **a re-sample after `seedOutbreak` that announces a cleared-while-denying country**; unannounced falls |
| P6-7 | The formulas: on a fixture simulation object, each report's shares, ramps, jitters (indexes 3k, 3k+1, 3k+2), caps and increments equal §3.5 to 1e-12 |
| P6-8 | I6, determinism |
| P6-9 | `view(d)`, `reports(key)` and the world series agree with the log; a scrubbed view equals the live view of that day |
| P6-10 | I8, clone continuity |
| P6-11 | The gap path: a late attach with history (`approx`, invariants hold, `down` on filled FALLEN days) and without history |
| P6-12 | Cost and memory: observer self-time per 730-day run, best of 3, < 15 ms per preset (a loose regression guard; the bench measures the budget); arrays ≤ 1.5 MB |
| P6-13 | `reveal()`: §3.9's definitions. *E* under `runOn` is `endedAt.day`. True dead equals `outcome.summary.dead` (relative 1e-9) when *E* = `outcome.day`. The sums equal the arrays. Gaps rank only announced countries of 1M+, and never silent ones; a floor-only country has `ratio: null`. Cover-ups only where `announceDay > detectDay`. `silent.coveredUp` counts `detectDay ≥ 0`. |

**`test/identity-official.test.mjs`** (new; owner O). P6-1I copies `src/sim.js` byte for byte into a fresh temporary
directory, then runs `node --no-maglev-escape-analysis tools/identity.mjs --observer src/official.js --a <copy>
--no-fixed --runs 60 --meta-seed 20261012 --quiet --json` in a child, like P5-1 (A24). It removes the copy afterwards.
It checks no difference, the invariants on every run, and that `FOG_ADDED` is empty. Limit ≤ 20 s alone.

**`tools/identity.mjs`** (owner O):
- the default `--a` **stays** `tools/baseline-v6/sim.js`, so P5-1 is unchanged;
- new `--observer <path>`, which requires `--a` and checks ZDATA against `tools/baseline-v7/zdata.json`;
- `FOG_ADDED`;
- in observer mode, the step(1) driver on both sides and B's sampling (§4.1 L3);
- observer coverage in the print-out and in `--json`: reports; freezes; rebuild and clearing resumptions; collapse and
  fall on the same day; rebuild and fall on the same day; first reports while down and on CLEARED days; re-sample
  announcements; unannounced falls; cover-ups; gap fills.

**`tools/bench.mjs`** (owner O): `--only official`, the observer workload of §5 (directly timed self-time, plus the
paired cross-check).

**`test/build.test.mjs`** (owner P):
- placeholders become `STYLES, ZDATA, REALISM, SIM, OFFICIAL, APP`, with `INLINE_SCRIPTS` 5;
- the order check;
- U-1's id list gains `btn-fog`, `setup-fog`, `fog-stamp`, `ec-reveal`, `ec-reveal-map` and `legend-nodata`;
- new U6-B: every `GUIDE_EVIDENCE` text appears in SPEC §2.13's evidence table, which R-E has verified.

**`tools/smoke.mjs`** (owner P; 197 checks → about 212):

| Id | What it checks |
|---|---|
| U6-1 | Toggle: the button, the checkbox and `F` agree; `F` with a modifier does nothing. `zed.fog` persists across a reload. `#code-input` and `location.hash` are unchanged by toggling. Off by default. |
| U6-2 | Fog off is unchanged: with fog off, no fog element shows. L5: the same history hash with fog on, with fog off, and in an observer-free simulation built in the page from the same scenario code, at day 60. Every existing check runs with fog off. |
| U6-3 | Map: on a scenario code where the engine (queried in the page) has a country infected and unannounced on day *d*, its class is `st-0`, with no `.is-hidden` or `.is-denying`. An announced country's stage equals the one computed from `obs.view(d)`. A collapsed country carries `.fog-nodata`. Dots likewise. The legend shows "No data". |
| U6-4 | Tiles, tooltip, panel and table: labels read "reported" or "known"; the tooltip has "As of day …" or "No data since …"; the panel has no rates, no bitten figure and no arrival lineage; the table's columns. The empty state: on a Lurker before any announcement, "No government has reported a case yet." appears on the map, the tiles and the timeline. |
| U6-5 | Dispatches: no hidden-type text (§6.4); no country named before its announcement day; no region event before a report covers it, and no source in its text; official milestone lines present; story markers filtered. The same for `#cp-regions-news`. |
| U6-6 | The reveal, at an end where the world fell and at a contained end: `#ec-reveal`'s numbers equal `obs.reveal()` recomputed in the page; the cover-up line when there is one; "Show the true map" toggles; the truth areas appear; ghost lines appear only after the end; instant under reduced motion. Fog on and then off before the end still shows the reveal. A run with fog never on shows none. |
| U6-7 | Widths 1440, 390, 375 and 320 with no horizontal overflow; a 44 px toggle; the reveal in the bottom sheet; light and dark themes (tokens resolved, canvas recoloured). |
| U6-8 | The guide's fog sub-section, captured by its selector only: `.gv` `OFFICIAL.*` values equal `ZOfficial`'s, formatted; the surveillance line; section 9's new line. U-6's frame and long-task checks rerun with fog on at speed 3; toggling causes no long task. |
| U6-9 | **Leak scan.** With the guide closed, with fog on, on a Lurker before any announcement and on a Sprinter with many collapses, at several days. It collects all visible text, `title`s, `aria-label`s, `aria-valuetext`s, and the tooltip text of a silent reached country and of an announced one. It asserts that no true-only figure appears: the formatted true world humans, zombies and dead, the true reached and detected counts, and the selected country's true humans, zombies, dead and bitten. A figure counts as true-only when its formatted string differs from every official figure of that day. Strings shorter than 3 characters are skipped, and the skipped ones are listed. |
| U6-10 | **Observer fault.** Before a run starts, the smoke replaces `window.ZOfficial` with a wrapper whose observers throw from `sample()` on day 10. A fog-off run to day 60 then matches an uninjected run in the history hash, `#code-input`, the map classes, the tile texts, the feed text at days 30 and 60, and the end card. That is the DOM the pre-existing checks read, so they are unchanged. The frame loop keeps advancing, no uncaught error is raised, the fog controls are disabled with their title, and a fog-on run falls back to the truth. |

**`test/realism.test.mjs`** (owner H). H-11: a 2-seed `--only official` run returns the seven rows, with
`official.invariants` 0. On `--baseline-v3` the rows are n/a. The default list contains `official` and no held-out
row.

**`npm test`** gains about 18 tests (216 → about 234 in the parallel phase). Test 12 is unchanged.

---

## 10. Builders, ownership, order of work

| Builder | Files (one builder per file during a round) |
|---|---|
| **O (observer, Engine role)** | `src/official.js` (new), `test/official.test.mjs` (new), `test/identity-official.test.mjs` (new), `tools/identity.mjs`, `tools/bench.mjs` |
| **P (Page)** | `src/app.js`, `src/styles.css`, `src/index.html`, `build.mjs`, `test/build.test.mjs`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` (new: the truth-read table, §6.3b) |
| **H (Harness)** | `tools/realism.mjs`, `test/realism.test.mjs`, `tools/official-p6.json` (output, then frozen) |
| **S (Spec)** | `SPEC.md`, `tools/spec-check.mjs`, `test/spec.test.mjs` |
| **I (Integration)** | `README.md` (a "Fog of war" section with the model, the evidence and the `official-p6.json` numbers, leading with the all-country death gaps; "Publish it"'s localStorage line; Layout; Test it; "Choices still open"), and `docs/` except P's file |
| **Reviewers** | **R-E (evidence)**, independent of the planner: re-verifies every row of §2 against its source, fetching each link. It corrects wording to what the source says, records dead links and archived copies, and hands the verified table to S (for §2.13) and P (for `GUIDE_EVIDENCE`). **R-O**, independent of O: reads `official.js` against §3 and this plan, the purity, the Proxy test and the B driver, and re-runs both identity acceptance runs. **R-P**: reviews the truth-read table; the UI in both themes, on a phone, and under reduced motion; screenshots under §6.3b's held-out safety rule. A final reviewer for the whole. |

Nobody edits `src/sim.js`, `tools/baseline-v*/`, `data/**`, `SPEC-HISTORY.md`, `tools/spec-ledger.json`,
`test/identity.test.mjs`, any frozen results file, or a held-out reference.

**Order of work:**

0. **The plan is committed** by the orchestrator, before any code change; this pre-registers §3.4 and §7. D1–D4 go to
   the user. D1 blocks only step 4. **R-E** starts at once, in parallel with steps 1–3.
1. **O** builds `src/official.js` to the API of §3.9, which this plan freezes so P can start at once. Then
   P6-0…P6-13 and P6-2b, the identity observer mode, P6-1I and the bench workload.
   **Gate G1:** the P6 tests pass. `identity --observer --a tools/baseline-v7/sim.js`, F + 600 × meta-seeds 1 and 2,
   is identical, with all event types seen and every invariant held. The bench budgets are met.
2. **P**, in parallel, from the frozen API (against a local copy of the API until O lands): the official view adapter,
   the fault guard, the toggle, the surfaces and §6.3b, the reveal, the guide, the build placeholder, the truth-read
   table, and U6-1…U6-10 and U6-B. P reports the page size after its first draft.
   **Gate G2:** `npm run build` stays under the size bound; the smoke passes fully three times; R-P has reviewed the
   truth-read table.
3. **H**, after G1, builds the `official` metric and H-11, then measures `tools/official-p6.json` at 40 seeds.
   **Gate G3.**
4. **S**, after G1–G3, D1 and R-E's verified table, writes §0.2, §0.3, §1.1, §2.13, §3.8, §4.2, §5.7–§5.9, §6, §7
   (tests, identity, harness, budgets), §8, A25–A27, B.1 #17 and B.2 #9. Then it updates spec-check. S measures its
   draft (stop at > 30,000 bytes added).
   **Gate G4:** spec-check passes all 17 items.
5. **I** takes the measurements:
   - `npm test` twice (recording the parallel phase against the plan commit's wall time, in the same session);
   - smoke three times;
   - both identity acceptance runs;
   - two bench sessions under §7.7's quiet-machine rule and A-against-A gate;
   - a default-list harness run at 40 seeds with `--compare tools/realism-p5-after.json` (identical on every non-perf
     row present in both files);
   - `ps -A -o pid,command` after each.

   Then the README. The reviews follow, then a final fixer if needed.

---

## 11. Acceptance list and stop-and-report rules

**Acceptance (all must hold):**

1. The sha256 of `src/sim.js` equals `tools/baseline-v7/sim.js`'s (`31d82f46…`). The ZDATA hash is `e125cde4…`. No
   file under `tools/baseline-v*/`, `data/**`, the frozen results files, `SPEC-HISTORY.md`, `test/identity.test.mjs` or
   the ledgers changed.
2. `npm run build` reports the scores fresh (`REALISM_FILE` = `tools/realism-v7.json`, `stale: false`). The page is
   ≤ 1,200,000 bytes. The only external requests are the same as before.
3. `npm test` passes (every test, then test 12 unchanged), including P6-0…P6-13, P6-2b, P6-1I, H-11, U6-B and S-1. P5-1
   passes unchanged, with the tool's default `--a`.
4. `node tools/identity.mjs --observer src/official.js --a tools/baseline-v7/sim.js --runs 600 --meta-seed 1`, and the
   same with `--meta-seed 2`: identical, every engine event type seen, zero invariant violations, `FOG_ADDED` empty.
5. Smoke passes every check three times (about 212), with every pre-package check unchanged, which proves fog off is
   unchanged. U6-9 finds no leak, and U6-10 holds.
6. Cost (§5): the directly timed observer self-time is ≤ 3% and ≤ 5 ms per preset, in both counting sessions. The
   paired cross-check is reported. The A-against-A gate passes. Test 12 is unchanged. U6-8's frame checks pass.
7. Harness: 34 of 34 rows with a target pass, identical to `tools/realism-p5-after.json` on every non-perf row present
   in both files. The `official` rows are in `tools/official-p6.json` and quoted in the README. `official.invariants`
   is 0.
8. spec-check passes all 17 items under D1's outcome. SPEC states §2.13 and §3.8 exactly as built, with §2.13's
   evidence table as R-E verified it. A25–A27 are recorded.
9. The README covers the fog-of-war section, the localStorage keys, the "Choices still open" item and the test
   counts.
10. No held-out row was computed. Any read of a held-out file (`SPEC-HISTORY.md`, README results sections,
    `tools/realism-v*.json` from v5 on, `dist/`, or a capture of the guide's held-out rows) is logged in both
    references' `exposures` with the existing writer. Builders should need none.
11. No background process is left (`ps -A -o pid,command`; killed by PID).

**Stop and report to the user when:**

- **Any identity difference with the observer attached:** the observer wrote to, or perturbed, the simulation. Fix the
  observer, never `src/sim.js`. If a builder believes `src/sim.js` must change, stop: that is out of scope (D2).
- **An invariant fails** on a generated scenario in a way that shows a §3.5 definition does not cover an engine state
  (for example, an announced country that is CLEAN or HIDDEN). Stop with the scenario. No definition changes without a
  decision record.
- **An observer exception** occurs in any acceptance run or smoke check, other than U6-10's injected one.
- **A cost budget is missed** after one optimisation round. Report with a profile; no budget is restated without the
  user.
- **The page exceeds 1,200,000 bytes.** Report; no feature is silently dropped.
- **The spec does not fit** under the decided ceiling, or S's draft adds more than 30,000 bytes. Stop; no rule is
  dropped for size.
- **An evidence row fails R-E's check** in a way that leaves a §3.4 constant without an anchor. Stop and report.
  Wording corrections and dropped dead links are applied without stopping, and no constant changes because of them.
- **A constant of §3.4 is changed** after the plan commit, or a target is added to an `official` row. That needs a
  decision record and the user's approval. The constants were set before any harness measurement, and the guide
  quotes them.
- **A pre-package smoke check fails with fog off.** That is a regression. Fix it, and never weaken the check.

---

## 12. Later packages and new known limits

**Proposed open choice (Appendix B.2 #9): governments reacting to official figures.**
- What it would do: neighbours' closures, air partners and the global alert would act on *reported* numbers, and
  surveillance would act on reports.
- What it would cost: moving the observer into the engine, changed results, a re-calibration of §2.12's bands, a new
  frozen baseline, regenerated scores and a held-out measurement.
- What it would need: its own package and the user's approval.

**Known limits** (B.1; #17 rewritten):
- Official figures are modelled for the player's view only. Governments and the world still react to the true state.
- One ascertainment curve per health or governance index stands in for every country's statistics. It is anchored on
  COVID-19, Ebola, cholera and registration data, not on zombies.
- Reports are national. Regions show reported phases only, and region news arrives with the report that covers it.
- Weekly cadence is uniform.
- Official figures never over-count, except the first confirmed case. Real counts sometimes did (negative excess
  deaths).
- Denials are silent: a government's public denial of rumours is not shown during play (§14, C4).

---

## 13. Planner's record

**What I read:**
- `README.md`, outside the results sections (lines 1–58 and 488–582; headings only elsewhere);
- `SPEC.md` §0–§8, Appendix A, B, the head of C and D (SPEC.md holds no held-out value, §0.1);
- `src/sim.js`: header, `createSim` and streams, `_announce` and `_startAnnouncement`, `step` and `runTo`,
  `_stepOne`, `_writeRow`, `_finish`, views, `clone`, the export;
- `src/app.js`: view data, map classes, `stepLive`, tiles, tooltip, ghosts and `intervene`, `startRun` and the demo,
  the frame loop;
- `tools/identity.mjs` (comparison, static, world, error and deep checks), `test/identity.test.mjs`;
- `tools/spec-check.mjs` (size item, lists);
- `tools/realism.mjs` (run orchestration, the `denial` metric);
- `build.mjs` (header).

**No held-out file was opened** (not `SPEC-HISTORY.md`, the README results sections, `tools/realism-v*.json` or
`dist/`), so there is no exposure to log.

**The prototype** lived in `.p6plan/`:
- a scratch observer implementing §3 on `tools/baseline-v7/sim.js` and `src/sim.js` (identical bytes);
- drivers for plausibility (the §7 set, 30 runs per strain), purity (120 of 120 runs bit-identical), cost (paired,
  9 rounds), the demo in fog mode, the report-log lookup (0.01 ms per `view(d)`) and the Float32 gap error;
- two design iterations, listed in §3.10.

It was deleted after planning. Only foreground `node` processes ran, and none is left (checked with
`ps -A -o pid,command`).

**Git:** no git write command was run.

---

## 14. Review

An independent critic reviewed the proposal. Its verdict was to adopt it after 7 required amendments. Its scratch work
ran on `tools/baseline-v7/sim.js` under `tools/heldout-guard.mjs`: 270 runs (the 120 §7-set runs plus 150 `genScenario`
runs at meta-seed 7) checked status transitions and `down` against `_govDown`, and 24 runs checked the dead totals. It
opened no held-out file. The finaliser applied every **must**, and applied or declined the others as recorded below.

### Must (all applied)

| # | Amendment | Where |
|---|---|---|
| M1 | Keep `tools/identity.mjs`'s default `--a` (v6), so P5-1 still compares v6 with `src/sim.js`. `--observer` requires an explicit `--a`; the acceptance runs pass `tools/baseline-v7/sim.js`. | §4.1 L3, §9, §10, §11 items 1, 3 and 4 |
| M2 | `down` is the engine's govDown, read from `_govDown`; "reads no private member" dropped; (d) also fires after clearing | §3.2, §3.5, §3.6, §3.8 gap path, I7, P6-6 |
| M3 | Ordered public-status table; publication precedence (a) > (d) > (c) > (b); I4 exempts (a); first report on a CLEARED day; "announced ⇒ never CLEAN or HIDDEN" as an invariant, not a row; the re-sample runs the publication pass | §3.5, §3.8, I4, I5, I7, P6-5, P6-6 |
| M4 | A fault guard around every page call into the observer: detach, fall back to the truth, disable fog for the run; smoke U6-10 | §1, §6.2, §9, §11 |
| M5 | Every truth surface outside `viewData()` listed (§6.3b), with `regionData()` as the second switch point; P's complete truth-read table, reviewed by R-P; leak scan U6-9 | §6.2, §6.3, §6.3b, §9, §10 |
| M6 | Region dispatches released only when a report covers them, without the source; the same for `#cp-regions-news` | §6.4, U6-5 |
| M7 | The death-delay row is re-cited: COVID Tracking Project for the surge lags; Rosenbaum et al. 2021 (medRxiv) for the 5.6 weeks. The dead CDC Ebola link is flagged, with a fallback. R-E re-verifies every row before §2.13. `LAG_DEATH` is unchanged, since 11–20 days still fits the surge lags. | §2, §3.4, §10, §11 |

The finaliser checked M7 itself:
- The COVID Tracking article gives about 8 days, none, and about 2 weeks, and finds no clear CDC figure.
- The medRxiv record gives 5.6 weeks for provisional all-cause mortality counts in April–December 2020.
- Both CDC Ebola pages (the December 2014 update and its Q&A) return 404. The MMWR supplement returns 200.

### Should

| # | Outcome |
|---|---|
| S1 | Applied. Own `hash32` and status and flag codes; typed arrays only; P6-2b Proxy test; `world` in P6-2's snapshots (§3.7, §9). |
| S2 | Applied. step(1) loops on both sides; P6-1I compares a byte copy of `src/sim.js`; P6-0 carries re-pointing wording (§4.1, §9). |
| S3 | Applied. U6-2 also compares against an observer-free simulation built in the page (§4.1 L5). |
| S4 | Applied. The directly timed self-time is the budget metric; the paired difference is the cross-check (§5, §11 item 6). |
| S5 | Applied. All-country death gaps lead; Sprinter's high-health case gap of 31 is stated; the README leads the same way (§3.10, §7, §10). |
| S6 | Applied. Bergeri figures now come from the text, by quarter (Q3 2020 and Q3 2021). "4.6–8.1" and "80–185" are removed, and the harness labels follow. The finaliser re-read the text and confirmed 51.3, 10.5, 3.4 (29.4%), 1.8 (55.6%) and 176.7 (0.6%). |
| S7 | Applied. A19 is named as the user's decision. The per-package cap is replaced by a 450 KB trigger. Option 2's `SPEC-HISTORY.md` conflict is stated. S stops above 30 KB (§0, §8). |
| S8 | Applied. Day *E*; true dead = Σ(C + X) on *E* (= `summary.dead`); floor-only gaps; silent countries excluded from the top 5 (§3.9, P6-13). |
| S9 | Applied. Guide captures by selector only; leak scan with the guide closed; accidental captures logged (§6.3b, U6-8, U6-9). |
| S10 | Applied. The empty-state line on the map, the tiles and the timeline, checked in U6-4. |
| S11 | Applied. The bound is now 1,200,000 bytes, and P reports the size after its first draft. |

### Could

| # | Outcome |
|---|---|
| C1 | Applied. `active` is jittered with its own index (3k+2) and capped at `A_CAP·A`. Cases and deaths use 3k and 3k+1. |
| C2 | Applied. `silent.coveredUp` and its end-card clause. |
| C3 | Applied. The reveal shows if fog was on at any point; the truth-area fade happens only if fog is on at the end. |
| C4 | **Declined.** Showing `coverup` as a rumour would tell the player which country has a hidden outbreak, which is the fact fog exists to hide. It is recorded as a known limit (§12) and could return in a later package. |
| C5 | Applied, in the guide and in the surveillance lever's help in fog. |
| C6 | Applied (I6 wording). |
| C7 | Applied (L6 and §11 item 7). |
| C8 | Applied (§6.1, U6-1). |
| C9 | Applied (§3.3: the residual is not quoted as a bound). |

**Finaliser's record.**
- **What I read:** this plan; `tools/identity.mjs` (`loadEngines`); the header of `test/identity.test.mjs`; in
  `src/sim.js`, the status codes, `_startAnnouncement`, `seedOutbreak`, the clearing and fall sweep, `_finish`'s
  summary and `endedAt`; in `src/app.js`, `viewData`, `regionData`, `lastFree`, `walkersOf`, `stepLive`, the region
  rows and the fallen strip; in `SPEC.md`, A19, §2.11's `hash32` line, §3.7 and §7.3's opening.
- **What I fetched:** the web sources named under M7 and S6.
- **No held-out file was opened:** not the README, `SPEC-HISTORY.md`, `dist/`, `tools/realism-v*.json`, or the guide's
  part of `app.js`. Nothing needs logging.
- **Nothing else was changed:** no code, data, test or `SPEC.md`. No git command was run and no process was started
  in the background.

### Evidence review (R-E, 2026-10-12)

R-E is independent of the planner and the finaliser. It re-checked every row of §2 against its source, opening each
link. Where a publisher refuses automated fetches (MDPI, medRxiv, BMJ, LSHTM, JHU Hub and PubMed answer 403 or a cookie
wall; none of these links is dead), it read the same text through Europe PMC, the bioRxiv API or a Wayback Machine
capture. The wording and citations of §2 were corrected as listed. **No constant of §3.4, no §7 row or label figure, and
no target changed.** §2 as amended is the verified table that S copies into §2.13 and P into `GUIDE_EVIDENCE`.

| Row of §2 | What R-E found | Correction in §2 |
|---|---|---|
| COVID-19 infections (Bergeri) | All figures are in the text: 51.3:1 (about 1.9%) in Q3 2020 and 10.5:1 (about 9.5%) in Q3 2021; AMR high-income 3.4:1 (29.4%) and 1.8:1 (55.6%), each the low end of its quarter's range; AFR 176.7:1 (0.6%). "Around 2:1 in the Americas and Europe HICs" in Q3 2021 is in the abstract. The citation is correct. | None |
| Ebola | MMWR: "the reported cases are multiplied by 2.5", derived from beds in use in Liberia; 40% is 1/2.5. Both CDC pages return 404 today. Wayback copies exist (10 and 8 August 2022) and give 2.0 for Sierra Leone and Guinea and 1.5 for Liberia, set with the three countries' experts. The Q&A dates the report 8 January 2015; the report page itself reads "January 8, 2014". | Archived links added; the misdating and how each factor was set are stated. **The January 2015 factors stay** in §2.13 and `GUIDE_EVIDENCE`. |
| Cholera | 2.86M (1.3–4.0M) cases and 95,000 (21,000–143,000) deaths are right. "In Africa in 2015, about 71,000 reported against about 1.76M estimated" is **not in Ali et al.** The 71,176 is WHO's count for 16 African countries in 2015 (*WER* 91(38), 2016). The 1.76M is Ali et al.'s annual estimate (2008–2012 data) for Africa's endemic countries: the AFR region's 1,700,582 plus Sudan, Somalia and Djibouti (1,756,702 in Table 2). "A tenth or less": Ali et al. give 11.6% reported over 2008–2012, and WHO's estimate of 5–10%. | WER cited for 71,176; the 1.76M's make-up and the year mismatch stated; 11.6% and 5–10% given |
| COVID-19 deaths | WHO's 14.83M, 5.42M and 2.74×, and India's 4.74M, are right. The 0.48M is not in the paper; WHO's COVID-19 data give India 479,682 deaths by 26 December 2021 and 481,770 by 2 January 2022, so about 10× holds (9.9). IHME's 18.2M, 5.94M and 3.07× are right; its negative excess is in five locations (Iceland, Australia, Singapore, New Zealand, Taiwan), not five countries. IHME's India ratio is 8.33. | Source of the 0.48M, the five locations, IHME's India ratio and IHME's DOI added |
| Death registration | SCORE, 164 countries: 98, 91, 82, 61, 55 and 10%. "Nearly 40%" unregistered. The fact sheet is "Civil registration and vital statistics", 27 February 2024. | Title, date and "nearly" |
| Conflict and collapse | Damascus 1.25% (1.00–3.00%) by 2 September 2020 is right. Aden: 2,120 excess burials to 19 September and a peak weekly increase of 230% over the counterfactual are the paper's (*BMJ Glob Health* 2021); the cited LSHTM release (28 October 2020) gives "about 2,100" and "about 250%" of baseline. "Official counts were tiny" had no figure in the source except Yemen's national 600 deaths by 25 October 2020. | Paper cited; Yemen's 600 deaths and McCabe et al. 2023's 0.8–8.0% of Aden's COVID-19 deaths reported added |
| Frozen reports | The GGA page is titled "Tanzania – Zero facts get in the way of the real Covid story" (Buguzi, 15 March 2021; "Tanzania: the Covid data void" is its sub-heading). It gives WHO's 509 cases and 21 deaths but dates the stop to 8 May, and has neither 29 April nor the declaration. BBC News (8 June 2020) gives 29 April as the last release (509 and 21) and Magufuli's "coronavirus-free" declaration. | BBC added; GGA title corrected; 8 May stated |
| Cover-up, then a jump | WHO's DON of 21 April 2003 (Update 35) and CIDRAP give the 339 announced on 20 April, "more than 10 times the number previously reported", and the removal of the health minister **and** the Beijing mayor from their party posts. Neither gives 37 or 402. The Irish Times (20 April 2003) gives 37, 339 and 402 suspected (as of 18 April); Fewsmith (*China Leadership Monitor* 7) gives 37 to 339. AFP gives 346 confirmed and 402 suspected against an earlier 44; AP gives 37 to 346. | Two sources added; the mayor added; the variant figures stated. §7's `official.coverup` label ("37 shown against 339") stands. |
| From outbreak to the world knowing | Medians of 20 days (95% CI 16–25) to discovery and 32 days (29–38) to public communication, 1996–2014; longest in Africa and the Eastern Mediterranean. | DOI added |
| Case reporting delay | Korea: a mean onset-to-report interval of 3.2 days (2.9–4.0 by region), 19 January 2020 to 10 January 2022. Japan: the median onset-to-confirmation delay fell from 10 days (calendar week 4, 2020) to 6 (week 8). China: the median onset to **laboratory confirmation** fell from 12 days (8–18) in early January to 3 (1–7) by early February 2020. | The three measures and the authors named |
| Death reporting delay | COVID Tracking Project (Schechtman, 19 May 2021): about 8 days, none and about 2 weeks, and no clear CDC figure, comparing CDC's date-of-report series with date-of-death data from 18 states (about 48% of US deaths). Rosenbaum et al. was published (*J Public Health Policy* 42(4):536–549, 2021): deaths of 3 April–5 September 2020, on average 5.6 weeks to completion (median 5, IQR 4–7), and states without electronic death registration 4.8 weeks slower. The plan's "April–December 2020" and "about 4 weeks" are from preprint version 1 (8 January 2021). | Published version cited, with its period and 4.8 weeks |
| Reporting cadence | JHU Hub (17 August 2021): in June 2021, 21 states had stopped weekend reporting; in August, 36 did not update every day. CDC's dataset notes (data.cdc.gov, `pwn4-m3yp`): the daily series "was updated twice daily up to October 20, 2022", weekly after that. The plan's "CDC announcement" was not a citable source. WHO: case and death data "updated weekly"; daily reporting has not been required since August 2023. | CDC and WHO citations made concrete; JHU's two figures dated |

**The constants of §3.4 against their anchors:**

| Constant | Verdict |
|---|---|
| `CADENCE` 7 | Supported (cadence row). |
| `LAG_MIN`, `LAG_MAX` 3, 14 | Supported (case-delay row): `lagC` 4–13 lies within 3.2 days (Korea) to 12 (8–18) days (China, onset to laboratory confirmation). |
| `LAG_DEATH` 7 | Supported (death-delay row): `lagD` 11–20 lies between the surge lags and the 5.6-week provisional delay, and the United States gets 12. **Wording for S:** §3.4's "about 8–14 days in the 2020 surges" leaves out the summer of 2020, which had no lag. §2.13 should say "about 8 days in spring 2020, none in summer 2020 and about 2 weeks in winter 2020–21". R-E edits only §2, so §3.4's text is left as committed. |
| `A_LO`, `A_HI`, `A_POW` | Supported: COVID-19's 0.6–55.6% and Ebola's 40–67% (the 50–67% confirmed from the archived copies). Recomputed: 0.0463, 0.2846, 0.6653. |
| `D_LO`, `D_HI`, `D_POW` | Supported: registration 10–98% and COVID-19's 2.74×. Recomputed: 0.095, 0.500, 0.887. |
| `RAMP0_C`, `RAMP0_D`, `RAMP_DAYS` | Supported as the plan states it: 51.3/10.5 = 4.89 and 3.4/1.8 = 1.89, with the ×3.3 ramp between them. Note: Bergeri's changes span a year. The 30-day time scale rests only on China's onset-to-confirmation delay (a lag, not a share), which fell between early January and early February 2020. `RAMP0_D` rests on the plan's rationale and §3.10's check against 2.74×, which the plan already says. |
| `STEALTH_K`, `SURV_POW`, `A_CAP`, `NOISE`, `RING`, `SALT` | The plan claims no §2 anchor for these (design choices and plumbing). Nothing to verify. |

**Outcome: no stop rule applies.** Every constant that the plan anchors on §2 keeps a verified anchor. Nothing was
dropped. Every benchmark figure in §7's labels is verified as written: 1.9% → 9.5%; 1.8 and 176.7; Ebola 1.5–2.5;
2.74, 3.07 and India about 10; 32 days; 37 against 339.

**R-E's record.**
- **What I read in the repository:** this plan, and the lines of `SPEC.md` that define the held-out rule (to confirm,
  before reading any SARS source, that the held-out rows are SARS 2003 and mpox 2022 arrival order by country).
- **What I fetched:** every source in §2 above, the two archived CDC pages, WHO's *WER* 91(38) (archived PDF), WHO's
  COVID-19 data file (India's rows only), and the data.cdc.gov dataset notes.
- **Held-out safety:** the SARS sources were read only for Beijing's figures. The WHO DON and CIDRAP were read through a
  Beijing-only extraction, and the Irish Times text through a search for Beijing's three figures (it also gives China's
  national total). No per-country onset date or table, no mpox data, and no held-out file of SPEC §0.3 was opened, so
  there is nothing to log.
- **Nothing else was changed:** only §2's rows and this record. Downloads stayed in the session scratchpad. No git
  write command was run, and no background process was started.
