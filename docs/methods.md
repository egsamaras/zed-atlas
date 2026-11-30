# Zed Atlas: methods

**Version:** v15, package 14's accepted head `a7669db`, tagged v15 and released on 2026-11-26 (A39; `CHANGELOG.md`); its engine, observer and data are those of v14, package 12's accepted head `56679e3`, tagged v14 and released on 2026-10-23 (A38).
**Date:** 2026-10-22; status lines updated on 2026-10-23 (A38) and 2026-11-26 (A39). **Author:** Stratos Samaras (plan section 0.1, L3; adopted by the author on 2026-10-23, A38).
**Licence of this document:** CC BY 4.0, adopted by the author on 2026-10-23 (A38; plan section 0.1, L4;
`NOTICE.md`); third-party material quoted in it keeps its owners' terms.

> **Status.** Internal document. Not peer reviewed. Internal review by Claude agents, not independent:
> [`docs/methods-review.md`](methods-review.md).

**The map, and no endorsement.** Two sentences, verbatim from the offline file's help (SPEC §5.12), apply to everything
in this document: "This map and its names exist to run a fictional simulation. They take no position on the status, name
or borders of any country or territory." and "Zed Atlas carries no WHO emblem and claims no endorsement by WHO or any
government." And, as `NOTICE.md` says: "Zed Atlas is not affiliated with or endorsed by any data provider named here,
including the World Bank, NOAA and the European Commission's Joint Research Centre."

**The intended use** (`ZExercise.USE`, `src/exercise.js:42` (`USE`); SPEC §1.1), verbatim:

> Zed Atlas is for training, tabletop exercises and public communication: practising decisions made on late, incomplete and sometimes withheld official figures, and showing why acting on imperfect information matters. It is not a forecasting tool. Its virus is fictional and its settings are illustrative; it does not predict any real outbreak and must not be used to plan, predict or justify real decisions or live responses.

In disease mode the page and every exercise text follow this statement with a second sentence, `use.disease`, which
says what disease mode adds (A35, step 9; `src/exercise.js:1604` (`use.disease`)). It is not quoted here: it carries
wording that this package's held-out preset rule (K4, "Words used throughout" of `docs/package-13-plan.md`) keeps out of
the package's documents.

**How this was made.** The code, the data estimates, the specification (`SPEC.md`), this document and every internal
review were produced by Claude agents (Anthropic's AI system) directed by the author. No external review has taken
place, and none of the internal reviews is independent. The work followed package plans written and committed before each package's build
(`docs/package-*-plan.md`). In this document **"pre-registered" means pre-specified in package plans committed to the
project's private git history before the measurement; not externally registered or independently time-stamped.** Since
2026-10-15 the agents have worked under the author's delegation ("go ahead. finish all steps without asking my feedback.
I will review at the end. I trust you and you know what I want us to achieve.", A34), and every decision taken under it
is recorded as Claude's, for the author's end review, which the author gave on 2026-10-23 (A38). The author's own decisions are marked as such where they occur: the
four item 8 exemptions of 2026-10-19 (A35) and the decision of 2026-10-18 to drop Arabic and French for now ("we should
drop arabic and french for now", A36), and the release and licence decisions of 2026-10-23 (A38).

**How to read the citations.**
- "SPEC §x.y" (or a bare "§x.y") is a section of `SPEC.md`, the authoritative current-state specification. "A35",
  "A36" and so on are its decision records (Appendix A of `SPEC.md`), and "B.1 item n" and "B.2 item n" its known limits
  and open choices. This document's own parts are written "section 9.5" or "this document's Appendix B", never with "§".
- A code anchor is written `` `path:line` (`token`) ``: the line, at `56679e3`, holds the token. `src/app.js` is never
  cited by line (its protected ranges are handled only by `tools/protected.mjs`).
- An in-sample result is quoted as its row id followed by the row's `display` string, verbatim, from one of four
  in-sample files read under the held-out guard (`tools/realism-p9-after.json`, `tools/official-p9.json`,
  `tools/realism-p11-pathogen.json`, `tools/p11-design-check.json`; section 9). In a table whose first column is a row
  id, the second column is that row's `display`.
- "[unverified]" marks a fact this document could not verify from the repository or a bibliographic record; the list is at the
  end. Held-out sources are marked "as recorded; not re-verified (held-out source)".
- Every count in this document was re-counted at `56679e3` by a script over the code or the data (never over a held-out
  file) unless it says otherwise.

## Contents

0. At a glance
1. Intended use and scope
2. The world (ODD: input data and initialisation)
3. The zombie engine as an abstract outbreak model
4. The fog-of-war reporting model
5. Government behaviour
6. Exercise mode
7. Pathogen mode
8. Determinism and reproducibility
9. Validation
10. Limitations
11. How this was made, and its review

Appendices: A, ODD cross-reference and TRACE map · B, parameter classification · C, EPIFORGE 2020 map · D,
reproduction commands · E, glossary · F, bibliography · the list of unverified items.

---

## 0. At a glance

**What it is.** Zed Atlas is a stochastic metapopulation outbreak simulator on real-world geography and travel data
(SPEC §2). It carries a fictional zombie virus (four strain presets and sliders, SPEC §2.4) and four illustrative disease
presets (SPEC §2.14), a model of how governments report (official figures, SPEC §2.13) and an exercise mode for tabletop
training (SPEC §3.9, §5.10). It runs in a browser: as a web page at https://egsamaras.github.io/zed-atlas/, or as one offline English
file, `dist/zed-atlas-offline.html`, that makes no network request (SPEC §4.2, §5.12).

**What it is for and not for.** It is for training and tabletop exercises; it is not a forecasting tool (the statement
above). Every disease run is stamped "Illustrative scenario: not a forecast" (SPEC §3.9).

**What was checked**, in the terms of Eddy et al. (2012):
- **Verification:** unit tests, identity suites against frozen engines, the observer's invariants and exact replay of
  exercise records (section 9.1).
- **Face validity:** not obtained. No human expert has judged the model's structure, inputs or behaviour (a brief for
  an external review is an open choice, SPEC B.2). What this document has instead are the harness's design-expectation
  checks, internal plausibility checks of the face-validity type, and the guide's list of what is deliberately
  unrealistic (section 9.2). The strain calibration bands are not among them: the constants were tuned until the bands
  passed (SPEC §2.12; A5), so meeting them is calibration, not validity (section 3.6).
- **Dependent (in-sample) external validation:** the order in which countries are first reached, against COVID-19
  (2020) and the 2009 H1N1 pandemic, in zombie mode and in pathogen mode (section 9.3). It compares each country's
  simulated true first arrival with the real first reported case, a choice made on in-sample scores (section 9.3). The
  air network was chosen on these data (A20), so agreement is partly by construction. **A single run is no better evidence than a ranking by
  airport size** (unpaired: a mean of per-seed ρ against one ensemble ρ, over country sets that can differ; section
  9.3): the mean single-run ρ (`covid.rhoPerSeed`: 0.7 ± 0.027 for COVID-19; `h1n1.rhoPerSeed`: 0.601 ± 0.043 for H1N1) is numerically below the airport-size
  baseline (`covid.basePax`: 0.772 [0.712–0.817]; `h1n1.basePax`: 0.652 [0.555–0.725]), and for H1N1 also below the 0.70 target, which passes only as an
  ensemble mean. Being unpaired, this does not show that a single run is worse than that ranking (section 9.3).
- **Held-out (out-of-sample) external validation, intended as independent in Eddy's sense:** arrival order against two
  outbreaks kept out of every modelling choice, the international spread of SARS in 2003 and of mpox in 2022 [unverified],
  measured with the same instrument and one present-day travel network standing in for both years (section 9.5). Its
  independence is qualified: zombie held-out rows were computed at every data freeze, in at least nine recorded
  computations held in seven files, and 2-seed zombie held-out rows are computed in memory at every `npm test` run
  (section 9.5); each freeze's result was published in the README before the next package was directed, and package 11's pathogen
  held-out rows were measured once, after a freeze. The set has been reported repeatedly, not kept untouched. **The
  results are in the README, not here:** the zombie rows in the realism results inside "Test it", the pathogen rows in
  the held-out results subsection of "Pathogen mode (package 11)" (section 9.5). Its independence is further qualified
  by the agents' general knowledge of where the held-out outbreaks went and by the observer's design anchors (sections 4
  and 9.5). Neither held-out preset has a verification row (section 7).
- The held-out pointer stands at the same level as the in-sample numbers above: both are external validation of arrival
  order only. In-sample, arrival order mostly tests the network and the origin, not the disease parameters (section
  9.4); whether this holds on the held-out rows is not assessed in this document.

**What was not checked:** predictive (prospective) validation; cross validity (comparison with another model); face
validity by outside experts; any epidemic curve (by design); a global sensitivity or uncertainty analysis; the size of
any intervention's effect (section 9.7).

**How the inputs were set** (not a check): the reporting model's constants were set from, or bracketed by, the
literature of SPEC §2.13's evidence table, two of them after one prototype check against an anchor (A27); the disease
presets from package 11's literature table (SPEC §2.14.3). SPEC marks 27 of the zombie engine's 90 constants
"tunable", its label for a calibrated constant, but a tuning or calibration step is recorded for only 7 of those 27; with
`FEAR_OVERLAP`, which SPEC §2.12 names as calibrated earlier, 8 are classed calibrated. 78 are design values, 18 of
them tunable with no tuning recorded, and 4 are tied to data or the literature (section 3.5; this document's Appendix
B). Packages 1–3 may also have tuned informally; their record is `SPEC-HISTORY.md`, which package 13 does not read.
The strain calibration bands are design targets that the constants were tuned to meet (section 3.6).

**The eleven limits a reader must know first** (section 10 gives them in full):
1. The virus is fictional and the disease presets are illustrative: a run is not a forecast.
2. The country attributes of the 177 geometry rows and 359 of the 383 airports have no per-row source, and
   government effectiveness stands in for transparency.
3. In-sample, arrival order mostly tests the network and the origin, not the disease (whether this holds on the
   held-out rows is not assessed here), and in-sample agreement is partly by construction; the arrival order of a single
   run, which is what an exercise shows, is no better evidence than a ranking by airport size (an unpaired comparison,
   section 9.3).
4. Calibration targets are design choices, many constants are design values, the structural assumptions are simple, and
   there is no sensitivity analysis.
5. The size of every intervention's effect is a design value, and each counterfactual is one run: simulated outcomes
   are not evidence for or against any measure.
6. The held-out set has been measured at every data freeze (and once after package 11's freeze); its results are in the
   README, not here; and no package 13 reviewer assessed them.
7. Exercise mode has not been evaluated with real trainers or participants.
8. Everything was built and reviewed by AI agents of the same system, with no external review.
9. The reporting model is anchored on COVID-19, Ebola, cholera and death registration and is not disease-specific: with
   the H1N1-like preset, official figures are far more complete than they were in 2009 (section 4).
10. The two held-out presets have no verification row (section 9.1), and the SARS-like preset's totals are partly a
    model artefact: severity acts on transmission, and its final size
    overshoots the final-size relation on one pool, found after the held-out measurement (section 7).
11. Arrival order is scored by rank only, and the simulated arrival tempo is not reproduced: in-sample, the interquartile
    span of the simulated first arrivals is 1.56 times the real one for the COVID-19-like preset and 0.31 times for the
    H1N1-like (sections 4 and 9.3).

---

## 1. Intended use and scope

**The statement.** The intended use is the statement quoted at the top of this document (SPEC §1.1; P10-9 pins its two
README copies, at README lines 3 and 673). In disease mode it is followed by `use.disease` (A35, step 9).

**Audience.** Exercise mode is "for governments and international health organisations running training sessions and
tabletop exercises, in zombie or pathogen mode" (README line 673; `docs/package-10-plan.md`, lines 14–18, the concept
note).

**Pathogen mode's framing.** Every pathogen surface carries the stamp "Illustrative scenario: not a forecast"
(`ZTerms.STAMP` and `ZExercise.STAMP`; README line 532; SPEC §3.9). Package 11's decision J26 also reworded the claim
carried over from the concept note: in-sample, arrival order mostly tests the air network and the origin, not the
disease parameters, which are illustrative values from the published literature (`docs/package-11-plan.md`, lines
434–447, in this document's words; SPEC B.1 item 47); whether that holds on the held-out rows is not assessed here. Every run is a scenario for training, and run totals come from the model's
simplifications (well-mixed populations, no bed limit, the same government rules), not from the outbreak a preset is
modelled on (SPEC B.1 item 66).

**Real countries.** "Countries are real; their simulated behaviour is not a judgement of any real government or its
people." (README line 796; `docs/package-10-plan.md`, decision D17.) Text inside the simulation never names real
organisations (SPEC §1.1).

**Languages.** English only. Arabic and French were dropped for now by the author's decision of 2026-10-18 (A36; SPEC
B.2 item 47; B.1 item 88).

**Scope of this document.** It describes v15, whose engine, observer and data are those of v14 (`56679e3`). Counts and numbers are as of that commit; a later package
that moves a cited line, an in-sample row or a K4 surface must re-point this document (`test/docs.test.mjs`, D13-3,
D13-4 and D13-13).
Package 14 (A39) came after v14. It left the engine, the observer and the data as they were, and changed how the page
reports what a change did. Three passages describe the page as package 14 built it, and say so: the after-action
report's label in section 6, "How the page compares a change" with the two paragraphs after it in section 8, and the
last sentence of limit 5 in section 10.

---

## 2. The world (ODD: input data and initialisation)

**Nodes** (SPEC §0.2, §1.1, §2.1, §2.2.5):
- 204 country rows in `data/countries.json`: 177 geometry rows (the 110m Natural Earth map) and 27 point rows (small
  countries drawn as dots);
- 202 inhabited countries (Antarctica and the French Southern and Antarctic Lands are uninhabited): 175 drawn as shapes
  and 27 as dots; with Antarctica and the French Southern and Antarctic Lands the map draws 177 geometry rows, the
  "177 mapped countries" of the other documents.

**Regions** (SPEC §2.2.6, §4.4): 37 countries are split into 273 sub-national regions, 4–20 per country, each a group
of Natural Earth admin-1 units. A country is split when it is mapped, inhabited and has `areaKm2 ≥ 1e6` with
`pop ≥ 1e6`, or `pop ≥ 8e7`. The grouping follows rules C1 (remote components), C2 (small units merge) and C3 (pinned
Himalayan and Pamir units) and a scored merge; the only hand-made input is `tools/regions/curation.json` (joins, pins and
names, each with a reason, frozen with the data).

**Air** (SPEC §2.2.2): 383 airports (`data/airports.json`). `createWorld` builds a gravity network over every pair of
flying countries; edges carrying fewer than `AIR_MIN_PER_DAY` passengers a day are dropped. With the shipped data the
network has exactly 23,861 directed edges (`world.airTo.length`, counted at `56679e3`; `tools/realism-p9-after.json`
records `airEdges` 23861 in its engine block). **The network is a gravity construction, not observed traffic:** it is
built from airport passenger totals (359 of the 383 airport rows unsourced, section 2's provenance gaps) and, where
national statistics are missing, a design formula for the international share (SPEC §2.2.2). It has never been compared
with route-level traffic data (seat capacity or origin–destination passenger counts). SPEC §4.3 records that the
realism study used OpenFlights' route list to validate it, but no method or script of that check survives in the
repository, and whether any figure from it survives cannot be checked: protected README text, `SPEC-HISTORY.md`,
possibly `SPEC.md`, and the `tools/` results files may hold such figures, and nobody may read them (`NOTICE.md`,
section 5, whose limitation note says what this means for the ODbL offer); the only check whose method and result are recorded is the in-sample arrival order it was chosen on (A20).
A comparison with an openly licensed route-level dataset is an open choice (SPEC B.2; licence permitting, see
`NOTICE.md` on ODbL).

**Land** (SPEC §2.2.3, §4.4): 319 land-border pairs, each with a curated class and reason:

| Class | Pairs | Bitten volume multiplier |
| --- | --- | --- |
| Open | 53 | `CLASS_OPEN` 2 |
| Normal | 228 | 1 |
| Restricted | 17 | `CLASS_RESTRICTED` 0.3 |
| Closed | 21 | 1, then the closed-pair multiplier 0.01–0.1 |

The US–Mexico and US–Canada pairs carry measured volumes (U.S. Bureau of Transportation Statistics, Border
Crossing/Entry Data 2024: 499,594 and 126,772 inbound persons a day, ratio 3.94; SPEC §4.3). Every other pair is scaled
by its border populations (GeoNames places of 15,000+ within 50 km of each side). The full construction (`B_ij` with
`borderScale` and `BORDER_POP_FLOOR`, `PROXY_K`, the class multipliers, and the zombie length factor `LZ_e` with
`zLenNorm`) is not repeated here: SPEC §2.2.3 is the authoritative ODD detail. Counts re-counted at `56679e3`: 638
directed land edges (456 normal, 106 open, 34 restricted, 42 closed) and 18 directed link edges.

**Links and sea** (SPEC §2.2.4): fixed links (tunnels, bridges and ferries listed as links; 9 pairs) and 41 sea routes,
25 ferry corridors and 16 boat routes, each with its sources and, where a count is published, the document behind it
(`volSource`). A ferry without a published count carries `SEA_FERRY_VOL` (2,000 a day) and a boat route `SEA_BOAT_VOL`
(200). SPEC §2.2.4 records that the Dominican Republic–Puerto Rico flat stand-in overstates that ferry about 15-fold.

**Climate** (SPEC §2.2.1, §4.4): 12 monthly normals per country for 1991–2020 (NOAA PSL GHCN_CAMS), corrected for
elevation and weighted by where people live (GeoNames places of 15,000+); regions get their own shifted normals.

**Sources, vintages and licences** (SPEC §4.3, which gives the exact credit lines; `NOTICE.md`, package 13's licence
notice, adopted by the author on 2026-10-23 (A38), gives the terms of each file):

| Data | Source | Vintage | Licence (as SPEC §4.3 records it) |
| --- | --- | --- | --- |
| Map (`countries-110m.json`) | Natural Earth 110m admin-0 countries, as TopoJSON | Natural Earth version not recorded | public domain |
| Country attributes (177 geometry rows of `countries.json`) | the project's estimates | not recorded | estimated figures, credited as estimates |
| Small countries (27 point rows) | World Bank WDI and WGI; WHO/World Bank UHC service coverage index; Small Arms Survey annex; CIA World Factbook; GeoNames | WDI and WGI 2025; UHC 2021; Small Arms Survey 2017 | World Bank CC BY 4.0; CIA World Factbook public domain; GeoNames CC BY 4.0; Small Arms Survey figures cited facts |
| Airports (`airports.json`, 383) | operators' published totals for the small countries' airports; design estimates for 16 small airports; no recorded source for 359 rows | 2023 where a source is recorded | terms not asserted; origin unrecorded: 24 rows carry a source, 359 record none, so it cannot be shown that none derives from OpenFlights (ODbL); no CC BY grant (SPEC §4.3; `NOTICE.md`) |
| International shares (`INTL_SHARE`) | national statistics (BTS, Statistics Canada, MLIT, Rosaviatsia, ANAC, BITRE, Airports Authority of India) | 2019 | facts, cited in the code |
| Monthly temperatures (`climate.json`) | NOAA PSL GHCN_CAMS; NOAA ETOPO1; NCEP/NCAR Reanalysis 1; GeoNames weights | 1991–2020 normals | NOAA data, no restrictions on use; GeoNames CC BY 4.0 |
| Land borders (`borders.json`, 319 pairs) | GeoNames cities15000; Natural Earth 110m arcs; CIA World Factbook (8 pairs); NOAA ETOPO1; curated classes | not recorded | GeoNames CC BY 4.0; Natural Earth, CIA World Factbook and NOAA public domain; classes the project's own |
| US land-border volumes | U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data | 2024 | public domain |
| Sea routes (`sea.json`, 41) | ferry operators' timetables and the agencies that publish crossing counts | each count's year is in its `volSource` | the project's own curation; cited figures are facts |
| Regions (`regions.json`, 273) | Natural Earth 10m admin-1 v5.1.1; GHS-POP R2023A (European Commission, Joint Research Centre) | GHS-POP epoch 2020 | GHS-POP CC BY 4.0; Natural Earth public domain |
| Disease presets (`data/pathogens.json`) | the published sources of SPEC §2.14.3 | as published | cited facts; the page never reads this file |
| Validation references (`data/reference/`, test-only, never inlined) | JHU CSSE COVID-19 repository; Wikipedia's 2009 pandemic tables; WHO updates; Open-Meteo (ERA5); the BTS file; the held-out references (SPEC §4.3) | as recorded | JHU CSSE CC BY 4.0; Wikipedia CC BY-SA 4.0; Open-Meteo CC BY 4.0; WHO data cited as fact |

The temporal mismatch is stated openly:
- the airports' passenger totals are 2023 figures where a source is recorded (SPEC §4.3); the 359 rows without a
  source record no year;
- GHS-POP, behind every regional number, is epoch 2020;
- the World Bank's WDI and WGI used for the small countries are the 2025 releases;
- one present-day network is used for scenarios set from 2002 to 2022: the guide's own list of what is deliberately
  unrealistic says "today's air network for every scenario" (SPEC §5.8, item 9).

**Provenance gaps,** stated plainly here and again in section 10:
- **The 177 geometry rows** of `data/countries.json` (the countries the map draws; population, area, urban share, GDP per head, govIndex, healthIndex, military and guns
  indices, `airPaxM`) are "the project's estimates" (SPEC §4.3) with no per-row source.
- **The airports:** 24 of the 383 rows carry a source (8 operators' published totals and 16 design estimates marked
  `src.estimate: true`); the other 359 were compiled before version control and record none (SPEC §4.3, as corrected in
  package 13; plan section 0, L11).
- **Why it matters:** govIndex and healthIndex drive detection, the announcement delay and cover-ups, and the reporting
  shares (SPEC §2.6, §2.13), for named real countries.

**Reproducible pipelines** (SPEC §4.4): the land borders (`node tools/borders.mjs --check`), the climate pipeline
(`tools/climate/`) and the regions (`tools/regions/`, pinned inputs with sha256 checks, Python 3.12 with exact pins,
`node tools/regions/build.mjs --check` byte-exact) rebuild their committed files. ZDATA, the engine's input, is built by
`tools/zdata.mjs`; its hash `e125cde4…` has been unchanged since package 4 (SPEC §0.3).

**Initialisation** (SPEC §1.2, §3.3, §3.6): a run starts from a world built by `ZSim.createWorld(zdata)`, a parameter
set, a seed and a first case. In a split country the first case goes to the region the user picks or, if none is
picked, to the region of the country's largest airport (`rDefault`, SPEC §2.2.6; A3). Every pool starts in discrete mode with its whole population susceptible (in pathogen mode, less the share
outside the network, section 7). A scenario code (Z1–Z3 for zombie runs, P1 and P2 for disease runs) stores the patient
zero, the seed, every parameter and the region, and replays on the current engine and data (SPEC §3.6).

---

## 3. The zombie engine as an abstract outbreak model

### 3.1 Purpose and design concepts

**Purpose.** The pathogen is fictional, with strain sliders, so the tool claims no real disease (SPEC §1.1, §2.4). The
zombie engine exists to give trainers a world in which outbreak decisions on late and incomplete official figures can be
practised, not to represent a real infection.

**Structure.** A stochastic metapopulation compartment model: one pool per country, or per region of a split country,
coupled between countries by air (a gravity network), land borders, fixed links and sea routes, and inside a split
country by road, domestic flights and walking zombies (SPEC §2). Time steps are one day with 4–24 sub-steps (SPEC
§2.7.1); small outbreaks are simulated in whole people with seeded draws and large ones as continuous flows (SPEC
§2.7.2).

**Positioning** (bibliographic records only; see the bibliography):
- pedagogical zombie models: Munz et al. (2009); Alemi et al. (2015), already the anchor of `REG_WALK_KMD` (SPEC
  §2.3);
- air-network metapopulation models: Rvachev and Longini (1985); Colizza et al. (2006) and Balcan et al. (2009), cited
  from their bibliographic records without opening them, as a precaution (plan section 2). The project's barred list
  is SPEC §2.14.3's, which names neither of these two papers but does name Brockmann and Helbing (2013), cited below
  (`docs/package-11-plan.md`, lines 788–798);
- gravity-type coupling of spread between places: Viboud et al. (2006).

**What is deliberately unrealistic** (the guide's fixed list, SPEC §5.8 item 9, quoted): "zombies never fly or sail;
strains are sliders, not biology; no age groups or contact matrices; regions in the ⟨splitCount⟩ largest countries, one
crowd per region elsewhere (so few second waves); today's air network for every scenario; small countries are dots, and
the 1:110m map is coarse; government effectiveness stands in for honesty; governments order martial law on their own
under-counted figures, and every other choice follows announcements or events; fog of war changes only what you see;
ferries without a published count carry a flat stand-in volume; on phones the panel's Regions list is the way to follow
the regions; the demo is chosen so that the world falls on day ⟨demo.end⟩, said in months." (⟨…⟩ are values the page
reads from the engine: 37 split countries; the demo's fall day.)

**Structural assumptions,** each from SPEC and repeated in section 10:
- homogeneous mixing within each pool (one crowd per country or region; SPEC §2.7.1, B.1 item 48);
- no age, household or contact structure (SPEC §5.8 item 9);
- no individual heterogeneity in transmission (no overdispersion): every infectious person transmits at the pool's mean
  rate. Overdispersion matters for early extinction and arrival timing, above all for diseases prone to superspreading;
  the model has none (not modelled; SPEC is silent);
- an Erlang-2 incubation period: two exponential stages E1 and E2 (SPEC §2.1);
- one present-day travel network for every scenario (SPEC §5.8 item 9);
- **the travel structure:** only infected people move: E1, E2 and walking zombies in zombie mode (zombies never fly or
  sail), E1 and E2 in pathogen mode (SPEC §2.1, §2.8, §2.14.8). Susceptible people never travel, and there are no
  return trips and no commuting: a traveller is an infected person who does not come back. Whole travellers are taken
  from E2 first (SPEC §2.8.2, §2.8.4; SPEC B.1 item 53 for pathogen mode), and a flight's duration is added to the
  incubation clock (SPEC §2.8.2; SPEC B.1 item 20). These choices shape arrival timing and differ from the
  Rvachev–Longini type of model cited above for positioning;
- health-system capacity: in zombie mode, containment capacity saturates (`Zcap`, SPEC §2.7.1), but there is no hospital
  or bed limit; in pathogen mode there is no hospital capacity (J15, SPEC B.1 item 48);
- in pathogen mode, the hospitalised and the dead leave the mixing pool, so severity acts on transmission (section 7;
  SPEC §2.14.3, §2.14.5).

**The reproduction number.** A basic reproduction number is defined for the zombie engine at invasion, per pool and
month, though no results file reports one. The engine computes an effective reproduction number, `Rt`, in
`explain()` (SPEC §3.3; `src/sim.js:4404` (`pRean`)), and each country's panel on the page reads it ("Each zombie
here makes … more (Rt)", SPEC §5.6). At a pool's disease-free state, before detection and the global alert, the
density floor does not bind (P = pop0), the susceptible factor `min(1, S/pop0)^q_i` is 1, fear is 0, and resp, r, κ
and σ are 0 (SPEC §2.5, §2.7.1), so no bitten person is removed before turning and `Rt` reduces to the
next-generation count:

```math
R_0 = \frac{\beta\,[(1-\varphi) + \varphi\,p_C]}{\alpha\,(1 - (1-h)\,p_C) + \mu},\qquad p_C = \frac{\zeta}{\zeta+\omega}
```

Plain text: R0 = β·((1 − φ) + φ·pC)/(α·(1 − (1 − h)·pC) + μ), the same as β·((1 − φ) + φ·pC)/(α + μ) divided by
(1 − (1 − h)·α·pC/(α + μ)): a zombie bites β people a day for a mean active life of 1/(α + μ); a bitten person becomes a
zombie after incubation (E1, then E2) with chance 1 − φ, since at this state no bitten person is removed before
turning, or dies and rises with chance φ·pC; and a destroyed zombie becomes a corpse that rises
again with chance (1 − h)·pC. Here β = beta0·c_i·cold(T), α = ALPHA0·Ffight/toughness·LEARN_START with Ffight at
m = 0.3 (no readiness yet), μ is the rot rate at T, pC = ζ/(ζ + ω) with ω = OMEGA0·(0.3 + 0.7g), and h = H_PERM
(SPEC §2.7.1; SPEC §3.3 gives `Rt`'s general form). R0 therefore varies by country (c_i, G_i, mil_i, g_i and the
military lever) and by month (T), so no single R0 belongs to a strain. No results file or SPEC table states its values;
computing them for each strain is an open choice (SPEC B.2). The effective number then changes over a run:
- a zombie's bite rate depends on the share of zombies in the crowd and is divided by `Pd = max(P, DENS_FLOOR·pop0)`, so
  it changes once the crowd thins below the density floor (SPEC §2.7.1);
- the susceptible factor `min(1, S/pop0)^q_i` (the heterogeneity exponent) makes the last survivors harder to reach;
- people's fear cuts contact with a delay, from the attacks they see (SPEC §2.7.4), and readiness and response ramp in
  from the global alert and detection (SPEC §2.5);
- cold and rot vary with each country's monthly temperature.

No in-sample results file states an early growth rate or a doubling time for a zombie strain. This is recorded as a
limit (section 10). For the disease presets, R0 is an input and the early growth is stated (section 7).

### 3.2 Entities and state variables

**Compartments per pool** (SPEC §2.1): S (susceptible humans in the open), E1 and E2 (bitten and incubating; two stages
give an Erlang-2 incubation with mean `incubDays`; still human, still fighting, and able to travel), Z (active zombies;
they walk across land and between regions and never board aircraft or boats), C (corpses that may reanimate), X
(permanently removed) and R (people in hiding; outside the mixing pool, never travelling or fighting). Derived per node:
H = S + E1 + E2 + R, P = S + E1 + E2 + Z (the mixing pool), Pd = max(P, `DENS_FLOOR`·pop0), M = E1 + E2 + Z + C (the
outbreak mass) and D = C + X.

**Per government** (national; a split country runs it on its sums): the status machine of SPEC §2.6.1 (Untouched,
Undetected, Outbreak, Martial law, Collapsed, Fallen, Cleared, Uninhabited), the flags (airports and borders closed,
forced overrides, Denying), the day stamps and the planned announcement day (SPEC §2.1, §2.6.2), and since package 9 the
government's own count of its outbreak (SPEC §2.13; A32).

**Behaviour per country** (SPEC §2.7.4, §2.7.5, §2.7.6): awareness A, fear-days D, fatigue, the fear level F, the
learning factor and kills K, and the cordon strength.

### 3.3 Process overview and scheduling

One day (`sim.step()`, SPEC §2.5): (1) the day advances; (2) temperature, readiness and behaviour (fear, fatigue,
learning) from the previous day's state; (3) policy per inhabited country in index order (denial, detection, the global
alert, airport and border closures, martial law, collapse, rebuild, flags), then cordons; (4) local dynamics per pool
(SPEC §2.7); (5) movement: domestic movement in split countries, then international travel by air, land, links and sea,
all reading the post-local state and applied together, then rounding (SPEC §2.8); (6) the status sweep (arrivals,
zombie-flight notices, imported-case checks, cleared, fallen, events); (7) bookkeeping and the outcome check (SPEC
§2.10). Local dynamics use 4–24 sub-steps a day (SPEC §2.7.1; the guide's formula fact `substeps`, SPEC §5.8).

### 3.4 Submodels, with equations

Each equation is transcribed from SPEC, not from a paraphrase, and its code anchor was located at `56679e3` under this
package's reading rules (code read only through `node tools/protected.mjs --filter` greps). Symbols: g = govIndex, H_i
= healthIndex, mil = military index, G = the civilian firepower factor, r = readiness, resp = response level.

**Readiness and response** (SPEC §2.5; `src/sim.js:2490` (`K.PREP_DAYS`), `src/sim.js:2717` (`K.PREP_WEIGHT`)):

```math
r_i = 1 - e^{-(t - t_{alert})(0.2 + g_i)/\mathrm{PREP\_DAYS}}, \quad
\mathrm{ramp}(t_0) = 1 - e^{-(t - t_0)/3}, \quad
\mathrm{resp}_i = \max(\mathrm{PREP\_WEIGHT}\cdot r_i,\ \mathrm{ramp}(\mathrm{detectDay}_i))
```

Plain text: r_i = 1 − exp(−(day − globalAlertDay)(0.2 + g_i)/PREP_DAYS) after the global alert, else 0; ramp(t0) =
1 − exp(−(day − t0)/3) from day t0; resp_i = max(PREP_WEIGHT·r_i, ramp(detectDay_i)).

**The day's rates in a pool** (SPEC §2.7.1; `src/sim.js:2721` (`K.CORDON_BETA`), `src/sim.js:2724` (`K.ALPHA0`),
`src/sim.js:2726` (`K.KAPPA_MAX`), `src/sim.js:2727` (`K.SIGMA_MAX`), `src/sim.js:2728` (`K.CAP_COEF`),
`src/sim.js:2729` (`K.OMEGA0`), `src/sim.js:2163` (`K.ROT_STEP_C`)):

```math
\begin{aligned}
\rho_2 &= 2/\mathrm{incubDays}, \qquad \mathrm{cold} = 1 - 0.85(1-\mathrm{coldTol})\,\frac{1}{1+e^{T/3}}\\
\mu &= \frac{\ln 2}{\mathrm{halfLife}}\; 2^{(\max(T,\,\mathrm{ROT\_FLOOR\_C}) - \mathrm{ROT\_REF\_C})/\mathrm{ROT\_STEP\_C}}\\
\pi &= 0.15\,g\,\mathrm{resp} + [\mathrm{lock}]\;0.25\,g\,\mathrm{ramp}(\mathrm{lockDay}), \qquad
\varphi_F = \mathrm{FEAR\_MAX}\cdot F_i\cdot(\mathrm{coll}\ ?\ \mathrm{FEAR\_COLLAPSE} : 1)\\
B &= \max(\pi, \varphi_F) + \mathrm{FEAR\_OVERLAP}\cdot\min(\pi, \varphi_F)\\
\beta &= \mathrm{beta0}\cdot c_i\cdot \mathrm{cold}\cdot(1-B)\cdot(1-\mathrm{CORDON\_BETA}\cdot \mathrm{cordon}_i)\\
\alpha &= \mathrm{ALPHA0}\cdot F_{\mathrm{fight}}/\mathrm{toughness}\cdot \mathrm{learn}_i\\
\kappa &= \mathrm{KAPPA\_MAX}\,H_i(0.3+0.7g)\,\mathrm{resp}\,(\mathrm{lock}\ ?\ \mathrm{LOCK\_RESP\_MULT}:1)(1-0.7\,\mathrm{stealth})(1-\mathrm{CORDON\_KAPPA}\cdot \mathrm{cordon}_i)\\
\sigma &= \mathrm{SIGMA\_MAX}(0.3+0.7g)\,\mathrm{resp}\,(\mathrm{lock}\ ?\ \mathrm{LOCK\_RESP\_MULT}:1), \qquad
Z_{cap} = \mathrm{CAP\_COEF}\cdot \mathrm{pop0}_i(0.2+g)(0.2+H_i)\cdot\mathrm{military}\\
\omega &= \mathrm{OMEGA0}\,(\mathrm{coll}\ ?\ 0.15 : 0.3+0.7g)
\end{aligned}
```

Plain text (SPEC §2.7.1, verbatim forms): ρ2 = 2/incubDays; freeze = 1/(1 + exp(T/3)); cold = 1 − 0.85(1 − coldTol)·freeze;
μ = ln2/halfLife · 2^((max(T, ROT_FLOOR_C) − ROT_REF_C)/ROT_STEP_C); π = 0.15 g·resp + (lock ? 0.25 g·ramp(lockDay) : 0);
φF = FEAR_MAX·F_i·(coll ? FEAR_COLLAPSE : 1); B = max(π, φF) + FEAR_OVERLAP·min(π, φF); β = beta0·c_i·cold·(1 − B)·
(1 − CORDON_BETA·cordon_i); m = lock ? 1 : 0.3 + 0.3 r_i; Ffight = coll ? 0.5 + 0.5 G_i : 0.8 + 0.45 G_i + 0.5 mil_i·m·
military; α = ALPHA0·Ffight/toughness·learn_i; κ = coll ? 0 : KAPPA_MAX·H_i·(0.3 + 0.7g)·resp·(lock ? LOCK_RESP_MULT : 1)·
(1 − 0.7 stealth)·(1 − CORDON_KAPPA·cordon_i); σ = coll ? 0 : SIGMA_MAX·(0.3 + 0.7g)·resp·(lock ? LOCK_RESP_MULT : 1);
Zcap = CAP_COEF·pop0_i·(0.2 + g)(0.2 + H_i)·military; ω = OMEGA0·(coll ? 0.15 : 0.3 + 0.7g); ζ = reanim; φ = lethality;
h = H_PERM. The crowding factor is c_i = clamp((0.55 + 0.9u)·(dens/60)^0.12, CROWD_MIN, CROWD_MAX) and the heterogeneity
exponent q_i = 0.3 + 0.7(1 − u), with u the urban share (SPEC §2.2.1).

**Per-person outflow rates in a sub-step** (SPEC §2.7.1; the force of infection at `src/sim.js:2348` (`lamS`)):

```math
\lambda_S = \beta\,\frac{Z}{P_d}\,\min\!\left(1, \frac{S}{\mathrm{pop0}}\right)^{q_i},\qquad
k_z = \alpha\,\frac{S+E_1+E_2}{P_d},\qquad \mathrm{cap} = \frac{\sigma}{1 + Z/Z_{cap}}
```

| From | Total rate | Destinations (share of leavers) |
| --- | --- | --- |
| S | λS | E1: (1 − φ); C: φ |
| E1 | ρ2 + κ | E2: ρ2/(ρ2 + κ); X: κ/(ρ2 + κ) |
| E2 | ρ2 + κ | Z: ρ2/(ρ2 + κ); X: κ/(ρ2 + κ) |
| Z | kz + μ + cap | C: (1 − h)·kz/total; X: the rest |
| C | ζ + ω | Z: ζ/(ζ + ω); X: ω/(ζ + ω) |

Plain text: λS = β·(Z/Pd)·min(1, S/pop0)^q_i; kz = α·(S + E1 + E2)/Pd (hiders do not fight); cap = σ/(1 + Z/Zcap), with
the country's zombies in the saturation. In continuous mode each compartment loses N·(1 − exp(−rate·dt)), split by the
shares (the Euler-multinomial mean); in discrete mode the leavers are drawn (S: a Poisson capped by S, then a binomial
for φ; the others binomial), and a pool switches to continuous above `DISC_EXIT` (100) outbreak mass and back below
`DISC_ENTER` (30), rounding at random with the residue going to S (SPEC §2.7.2).

**Sub-steps** (SPEC §2.7.1; `src/sim.js:2670` (`Math.min(24, Math.max(4,`)): n = clamp(ceil(max((2/incubDays)/2,
2·beta0·C_MAX)), 4, 24) with C_MAX = CROWD_MAX·1.15; dt = 1/n.

**Hiding** (SPEC §2.7.3): with zp = Z/Pd and drive = clamp((zp − HIDE_Z_LO)/(HIDE_Z_HI − HIDE_Z_LO), 0, 1), S moves into
hiding at (hideCap − R)·(1 − exp(−HIDE_RATE·drive)) a day, up to the capacity hideCap = pop0·(HIDE_BASE + HIDE_RURAL·
(1 − u)); hideouts are breached at rb = β·HIDE_EPS·zp per hider; hiders come out at HIDE_OUT a day once zp0 < HIDE_SAFE.

**Fear, fatigue and trust** (SPEC §2.7.4; `src/sim.js:2506` (`K.FEAR_A50`)):

```math
f_i = \frac{A_i}{A_i + \mathrm{FEAR\_A50}},\quad D_i \mathrel{+}= f_i,\quad
\mathrm{fatigue}_i = \max(\mathrm{FAT\_FLOOR}, e^{-D_i/\mathrm{FAT\_DAYS}}),\quad
F_i = f_i\cdot\mathrm{fatigue}_i\cdot(\mathrm{TRUST\_BASE} + (1-\mathrm{TRUST\_BASE})\,g_i)
```

Plain text: awareness A (attacks per head per day) follows a = attacks/pop0 with time constant FEAR_RISE (7 days) when
rising and FEAR_MEMORY (30 days) when falling; f_i = A_i/(A_i + FEAR_A50); D_i accumulates f_i; fatigue_i =
max(FAT_FLOOR, exp(−D_i/FAT_DAYS)); trust_i = TRUST_BASE + (1 − TRUST_BASE)·g_i; F_i = f_i·fatigue_i·trust_i. Fear cuts
contact through B, air travel at both ends by FEAR_AIR·F and land and sea arrivals by FEAR_LAND·F (SPEC §2.7.4, §2.8).
People's behaviour acts even with responses off.

**Learning** (SPEC §2.7.5; `src/sim.js:2511` (`K.LEARN_START`)): learn_i = LEARN_START + (LEARN_MAX − LEARN_START)·
(1 − exp(−K_i/(LEARN_SCALE·pop0_i))), with K_i the zombies destroyed; it never decreases, and in play it is close to a
flat ×0.97.

**Cordons** (SPEC §2.7.6): cordon_i = CORDON_LEVEL[cordons]·(0.4 + 0.6 g_i) when responses are on, the country has
announced (or is under martial law) and the setting applies; exports of bitten people × (1 − cordon), zombies walking
out × (1 − CORDON_ZOMBIE·cordon), β × (1 − CORDON_BETA·cordon), and the cost κ × (1 − CORDON_KAPPA·cordon).

**Government status rules** (SPEC §2.6.1; `src/sim.js:1442` (`lag[i]`), `src/sim.js:1443` (`lockLag[i]`),
`src/sim.js:2541` (`K.THETA0`), `src/sim.js:2537` (`K.LEAK_BASE`), `src/sim.js:2594` (`0.03 + 0.12 * g`)):
- closure lag lag_i = round(2 + 8(1 − g_i)) days (2–10); martial-law lag round(1 + 4(1 − g_i)) days (1–5);
- detection (while undetected): haz = THETA0·(0.15 + H_i)·(1 + 3 r_i)·(1 − 0.8·stealth)·surveillance·(Z + 0.1(E1 + E2)),
  detected when u < 1 − exp(−haz);
- the leak hazard while denying: 1 − exp(−LEAK_BASE·(1 + log10(1 + Z_i)));
- martial law once the government's own count of active cases per head passes `LOCK_Z` (SPEC §2.13; A32);
- collapse when Z/P > 0.03 + 0.12 g_i + 0.05 mil_i (3–20% of the crowd);
- fallen when S + E1 + E2 < `FALL_FRAC`·pop0; cleared after `CLEAR_DAYS` sweeps with no infection (and, since package 9,
  a report showing none).

**Movement** (SPEC §2.8):
- *Domestic movement* in split countries (SPEC §2.8.1): bitten people by road at `LAND_E·REG_OPEN_E·min(B_rs, B_sr)/pop0_r`
  scaled by fear, cordons, martial law (`REG_LOCK`) and collapse, only those still bitten at the boundary crossing; by
  domestic air at `REG_DOM_AIR` times the data's domestic traffic; walkers at `LAND_Z·REG_WALK` scaled by mobility and
  cold, arriving after riD = clamp(round(riKm/REG_WALK_KMD), 1, REG_DELAY_MAX) days and rotting on the way. The domestic
  road and air rates (`riG`, `riA`, with the band populations and the airport-pair weights) and a split country's air
  allocation (`REG_AIR_MIX`, the route blocks and the conditioning of arrivals on where travellers took off) are given in
  full in SPEC §2.2.6, §2.8.1 and §2.8.2, the authoritative ODD details, not here.
- *Air* (SPEC §2.2.2, §2.8.2; the gravity weight at `src/sim.js:880` (`K.AIR_D0_KM`), the closure factor at
  `src/sim.js:2971` (`0.7 + 0.29 * gov[j]`), fear at `src/sim.js:2974` (`K.FEAR_AIR`)):

```math
K_{pq} = \frac{\mathrm{paxM}_p\,\mathrm{paxM}_q}{d_{pq} + \mathrm{AIR\_D0\_KM}},\quad
D_i = 10^6\,\frac{\mathrm{airPaxM}_i}{730}\,\mathrm{intlShare}_i,\quad
\mathrm{perDay}_{ij} = D_i\,\frac{K_{ij}}{\sum_k K_{ik}}
```

```math
\mathrm{rate}_{ij} = \frac{\mathrm{perDay}_{ij}}{\mathrm{pop0}_i}\, a^{out}_i\, a^{in}_j\,(1-\mathrm{FEAR\_AIR}\,F_i)(1-\mathrm{cordon}_i)(1-\mathrm{FEAR\_AIR}\,F_j)(1-\mathrm{screen}_j)
```

  Plain text: K_pq = paxM_p·paxM_q/(d_pq + AIR_D0_KM); D_i = 1e6·airPaxM_i/730·intlShare_i; perDay_ij = D_i·K_ij/Σ_k K_ik
  over kept edges; aOut_i = govDown ? 0.02 : (AIR_CLOSED ? 1 − (0.7 + 0.29 g_i) : 1), and aIn_j the same for j;
  screen_j = r_j·(travelPolicy ≥ 2 ? SCREEN_AGGRESSIVE : SCREEN_MEASURED)·H_j·(1 − stealth); cI_i = (1 − FEAR_AIR·F_i)·
  (1 − cordon_i); inF_j = (1 − FEAR_AIR·F_j); rate_ij = perDay_ij/pop0_i·aOut_i·aIn_j·cI_i·inF_j·(1 − screen_j) per bitten
  person per day (SPEC §2.8.2). The code's variables of the same names fold in more factors, each counted once: its
  `inF[j]` is aIn_j·(1 − screen_j)·(1 − FEAR_AIR·F_j) (`src/sim.js:2974` (`K.FEAR_AIR`)), and its `cI` is
  aOut_i·(1 − FEAR_AIR·F_i)·(1 − cordon_i)/pop0_i (`src/sim.js:3206` (`const cI`)).
- *In-flight turning* (SPEC §2.8.2; `src/sim.js:2042` (`flightTurn`)): a flight lasts τ = FLIGHT_BASE_H + km/FLIGHT_KMH
  hours; with x = (2/incubDays)·τ/24 a passenger boarding in E2 lands as a zombie with p2 = 1 − e^(−x) and one boarding in
  E1 with p1 = 1 − e^(−x)(1 + x). Tarmac crews hold pc_j = clamp((TARMAC_BASE + TARMAC_HEALTH·H_j)·(0.5 + 0.5·max(r_j,
  resp_j)), 0, TARMAC_MAX) of those who turned (SPEC §2.8.2; `src/sim.js:2977` (`K.TARMAC_BASE`)). SPEC §2.8.2 states the
  approximation that flight time is extra time.
- *Zombie flights* (SPEC §2.8.3): a country that receives zombies by air raises a notice (and the global alert if none),
  and detects at once unless the crews held them all.
- *Land and links* (SPEC §2.2.3, §2.8.4; `src/sim.js:3588` (`landShareE[e]`)): rE_ij = LAND_E·landShareE[e]·(govDown_i ?
  REFUGEE_MULT : 1)·(1 − cordon_i)·(bc_j ? 1 − (0.6 + 0.35 g_j) : 1)·(1 − FEAR_LAND·F_j) for bitten people, and rZ_ij =
  LAND_Z·mobility·cold_i·landShareZ[e]·(link ? LINK_Z_MULT : 1)·(1 − CORDON_ZOMBIE·cordon_i)·(bc_j ? (j under martial
  law ? 1 − 0.6 mil_j : 1 − 0.25 mil_j) : 1) for zombies, with bc_j true when j's borders are closed (SPEC §2.8.4).
- *Sea* (SPEC §2.2.4, §2.8.5; `src/sim.js:3655` (`share`)): bitten people only, at LAND_E·share_e·(1 − cordon_i)·
  (bc_j ? 1 − (0.6 + 0.35 g_j) : 1)·(1 − FEAR_LAND·F_j), with the exodus share when the source's government is down.
- *Integer draws and allocation* (SPEC §2.8.6): when either end is discrete, travellers are drawn as whole people
  (Poisson, then sequential binomials) from streams that never touch a country's local draws.

**Events and end states** (SPEC §2.9, §2.10): every event carries a day, a type, a country, an English text and a
priority. A run ends `contained` when no outbreak mass is left anywhere, `fell` when world humans drop below
`WORLD_FELL_HUMANS` of the start or 88 of the 175 inhabited mapped countries have fallen, and `survived` ("the long
night") on day `maxDays` (730).

### 3.5 Parameters

**The counts** (re-counted at `56679e3` by loading `src/sim.js` in memory):
- 14 user parameters (`ZSim.PARAM_META`; SPEC §2.3): nine strain parameters, four response levers and the start month;
- `ZSim.DEFAULT_PARAMS`: 25 keys, of which 11 are hidden hooks (`maxDays`, `substeps`, `travel`, `responses`, `runOn`,
  `denial`, `imports`, `sea`, `regions`, `intl`, `ownFigures`) that the page never sets;
- `ZSim.CONSTANTS`: 90 internal constants, each with its value, unit and meaning in SPEC §2.3;
- the four strain presets (`ZSim.PRESETS`; SPEC §2.4): Shambler, Sprinter, Lurker and Revenant. Preset values are never
  tuned (SPEC §2.4).

**Classification.** This document's Appendix B classifies every constant into one of five classes, from SPEC's own
words only:
- **data:** read from, or computed from, input data;
- **literature (source value):** the value is taken from a named source;
- **literature (bracketed):** a source only brackets the value or motivates its form, including a tunable constant
  with a literature anchor and no recorded tuning;
- **calibrated:** a tuning or fitting step is recorded: under SPEC §2.12's procedure or named by SPEC §2.12 as
  calibrated by an earlier package (A5, A20), an analytic fit to a literature target (SPEC §2.14.6), or a setting
  changed after a prototype check against an anchor (A27);
- **design:** no recorded calibration. This includes the constants SPEC §2.3 marks "tunable" (its label for a
  calibrated constant: "'Tunable' marks a calibrated constant") for which no tuning is recorded; Appendix B flags each
  of them "tunable; no tuning recorded". SPEC §2.3 calls every constant it does not mark a design value. Constants set
  in v1–v3, before version control, may have been tuned informally; their record would be `SPEC-HISTORY.md`, which
  package 13 does not read.

Counts per class (the full lists are in this document's Appendix B):

| Group | Keys | data | literature (source value) | literature (bracketed) | calibrated | design |
| --- | --- | --- | --- | --- | --- | --- |
| Engine constants (ZSim.CONSTANTS) | 90 | 1 | 1 | 2 | 8 | 78 |
| Observer constants (ZOfficial.CONSTANTS) | 19 | 0 | 1 | 10 | 2 | 6 |
| User parameters (ZSim.PARAM_META; default values) | 14 | 0 | 0 | 0 | 0 | 14 |
| Hidden hooks (ZSim.DEFAULT_PARAMS) | 11 | 0 | 0 | 0 | 0 | 11 |
| Pathogen constants (ZSim.PATHOGEN.CONSTANTS) | 12 | 0 | 3 | 0 | 1 | 8 |
| Pathogen parameters (ZSim.PATHOGEN.PARAM_META; default values) | 15 | 0 | 8 | 0 | 0 | 7 |
| Pathogen-only hidden hooks (ZSim.PATHOGEN.DEFAULT_PARAMS) | 2 | 0 | 0 | 0 | 0 | 2 |
| All | 163 | 1 | 13 | 12 | 11 | 126 |

Of the 78 engine design values, 18 are tunable with no tuning recorded.

**Tunable is not tuned.** SPEC §2.3 marks 27 engine constants "tunable", but SPEC §2.12 and the A-records record a tuning
or calibration step for only 7 of them: `REG_LOCK` and `REG_WALK_KMD` (A5: 0.5 → 0.6 and 20 → 23), `FALL_FRAC` and
`AIR_MIN_PER_DAY` (A20: the fall line moved from 0.01 to 0.10, and the dense "allMin1" network, with routes under one
passenger a day dropped, was chosen on the COVID-19 and H1N1 references), and `LEARN_START`, `DENS_FLOOR` and
`HIDE_EPS` (SPEC §2.12 step 3, which also names `FEAR_OVERLAP`, a constant SPEC does not mark tunable). These eight
are classed calibrated; `REG_WALK_KMD` keeps its literature bracket (a walking front of 10–25 km a day, Alemi et al.
2015) in its source column. The other 20 tunable constants have no tuning on record: `ANN_MEAN` and `IMPORT_P`,
anchored on Kluberg et al. (2016) and Niehus et al. (2020), are classed literature (bracketed), and the remaining 18 are
design values (`ALPHA0`, `SIGMA_MAX`, `CAP_COEF`, `PREP_DAYS`, `AIR_D0_KM`, the `FLIGHT_*` and `TARMAC_*`
constants, `BORDER_POP_FLOOR`, `HIDE_BASE`, `HIDE_RURAL`, `FEAR_MAX`, the `SEA_*_VOL` constants, `REG_OPEN_E` and
`REG_AIR_MIX`). `AIR_D0_KM` belongs to the gravity network that A20 chose, but A20 names the pair rule and the
one-passenger cut, not this offset. Packages 5 and 9 tuned nothing (SPEC §2.12). Outside the engine, three constants are
classed calibrated: the observer's `D_POW` (1.5 → 1) and `RAMP0_D` (added), set after one prototype check of the
death gaps against the 2.74 anchor (A27), and pathogen mode's `ORDER_SCALE`, fitted analytically to Salje et al.
(2020)'s French reduction in R (SPEC §2.14.6). `ANCHOR`, `ORDER_SCALE`'s inputs, mixes literature values (R before and
after) with France's ZDATA indices, which are the project's unsourced estimates; its source column says so.

### 3.6 Calibration

**Two sets of runs** (SPEC §2.12). The §7 set has 30 runs for each strain: seeds 1 to 6 from each of five origins,
Brazil, India, Nigeria, Germany and Japan, every run starting in the origin's default region. The 230-run set uses the
same five origins with seeds 1 to 46.

**The bands are design targets** that give each strain its character, not empirical facts (SPEC §2.12, §7 test 5). The
constants were tuned until every band passed (SPEC §2.12 steps 2 and 3; A5), so meeting a band is calibration by
construction, not evidence of validity, and this document never counts the bands as face validity (section 9):

| Strain | Band | Current value (package 9; the 230-run set in brackets) |
| --- | --- | --- |
| Shambler | contained ≥ 10%, fell ≤ 10%, median humans left of non-contained runs (HLnc) ≥ 0.65 | contained 13.3% (16.5%), fell 0%, HLnc 0.803 (0.802) |
| Sprinter | fell ≥ 60%, median fall day ≤ 220 | fell 100%, median fall day 102 (104) |
| Lurker | median mapped countries reached ≥ 120, contained ≤ 25% | 174 (174) reached, contained 0% (0.9%) |
| Revenant | fell ≥ 40%, HLnc ≤ 0.5 | fell 97% (98%), HLnc 0.463 (0.467) |

(Values quoted from SPEC §2.12's table; every band must pass on both sets.)

**The procedure** (SPEC §2.12): freeze the data first; run `npm test`, `node tools/calibrate.mjs` and the harness's
default list under the held-out guard; if every band and every row with a target passes, change nothing; otherwise tune
in a fixed order within fixed ranges, one constant at a time (`REG_WALK_KMD` 15–25, `REG_OPEN_E` 1–2, `REG_AIR_MIX` 0–1,
`REG_LOCK` 0.3–1, then `SEA_FERRY_VOL`, `SEA_BOAT_VOL`, `ANN_MEAN` (not below 10) and `IMPORT_P`). Never tuned: a preset
value, a data value or the curation file, `REG_ROAD_KMH`, `REG_DELAY_MAX`, `REG_DOM_AIR`, a lever for the demo frame,
or anything because of a held-out row. The conflict rule puts every existing band first, and the stop rule sends a
failing band to the author with the lever table instead of widening a range.

**What has been tuned** under SPEC §2.12's procedure (package 4; A5): two constants, `REG_WALK_KMD` 20 → 23 and
`REG_LOCK` 0.5 → 0.6, the latter after the Sprinter tail failed. Before it, earlier packages set `FALL_FRAC` (0.01 →
0.10) and `LEARN_START` (0.97) in package 2's joint procedure and chose the dense air network (`AIR_MIN_PER_DAY`;
A20), and calibrated `DENS_FLOOR`, `HIDE_EPS` and `FEAR_OVERLAP` (SPEC §2.12 step 3, which does not say in which
package); section 3.5 classes all eight calibrated. Packages 5 and 9 tuned nothing (A21, A32).

**The survivor tail** is a 72-seed statistic (A15): Sprinter from Brazil, seeds 1–72, run on to day 730; the check
passes when the median of Brazil's humans left lies in 1–5%, every seed is at least 1% and every seed in which Brazil fell
is at most 10%. Its stated chance-failure rate is about 0.15% of re-draws (A15). `tail.brazil`: 2.88% [2.19%–5.65%] · 16 of 72 above 5% · modes low 52, middle 4, high 16, never fell 0.

---

## 4. The fog-of-war reporting model

**A separate observer** (SPEC §2.13, §3.8; A26). The official figures come from `ZOfficial` (`src/official.js`), which
reads the simulation once per simulated day by property access and never writes to it or calls an engine function, so
attaching it changes no result. Its bytes are unchanged since package 6 (sha256 `20917397…`, checked at every gate of
packages 10 to 13).

**The constants:** 19 (`ZOfficial.CONSTANTS`, counted at `56679e3`), pre-registered before any harness measurement
(A27). Transcribed from SPEC §2.13's constants table:

| Constant | Value | Meaning (anchor) |
| --- | --- | --- |
| `CADENCE` | 7 | days between regular reports, on each country's own weekday (cadence) |
| `LAG_MIN`, `LAG_MAX` | 3, 14 | case lag lagC_i = round(LAG_MIN + (LAG_MAX − LAG_MIN)·(1 − g_i)), 4–13 days (case delay) |
| `LAG_DEATH` | 7 | death lag lagD_i = lagC_i + LAG_DEATH (death delay) |
| `A_LO`, `A_HI`, `A_POW` | 0.03, 0.75, 1.5 | case share A_LO + (A_HI − A_LO)·h^A_POW: 0.046, 0.285, 0.665 at healthIndex 0.08, 0.5, 0.92 (between COVID-19 and Ebola) |
| `STEALTH_K` | 0.5 | × (1 − STEALTH_K·stealth) |
| `SURV_POW` | 0.5 | × surveillance^SURV_POW, the live lever |
| `A_CAP` | 0.95 | cap on every share |
| `D_LO`, `D_HI`, `D_POW` | 0.05, 0.95, 1 | death share D_LO + (D_HI − D_LO)·g^D_POW: 0.095, 0.50, 0.887 at govIndex 0.05, 0.5, 0.93 (registration; COVID-19 deaths) |
| `RAMP0_C`, `RAMP0_D`, `RAMP_DAYS` | 0.3, 0.7, 30 | ramp 1 − (1 − RAMP0)·exp(−(t − t0_i)/RAMP_DAYS) after reporting (re)starts (infections missed; case delay) |
| `NOISE` | 0.2 | jitter exp(NOISE·(2u − 1)) |
| `RING` | 32 | truth ring (longer than the largest death lag, 20) |
| `SALT` | 0x0FF1C1A1 | salt of the observer's hashes |

**The report** (SPEC §2.13; `src/official.js:82` (`caseBase`), `src/official.js:83` (`deathBase`),
`src/official.js:84` (`lagCases`), `src/official.js:361` (`RAMP0_C`)):

```math
\begin{aligned}
a_c &= \min\!\big(A_{CAP},\ (A_{LO} + (A_{HI}-A_{LO})\,h_i^{A_{POW}})(1 - \mathrm{STEALTH\_K}\cdot\mathrm{stealth})\,\mathrm{surveillance}^{\mathrm{SURV\_POW}}\,(1-(1-\mathrm{RAMP0\_C})e^{-(t-t_{0,i})/\mathrm{RAMP\_DAYS}})\big)\\
a_d &= \min\!\big(A_{CAP},\ (D_{LO} + (D_{HI}-D_{LO})\,g_i^{D_{POW}})(1-(1-\mathrm{RAMP0\_D})e^{-(t-t_{0,i})/\mathrm{RAMP\_DAYS}})\big)\\
\mathrm{cases}_i &= \max(1,\ \mathrm{casesRaw}_i,\ \mathrm{deaths}_i)
\end{aligned}
```

Plain text: each report adds min(ΔV, a_c·ΔV·j) to the counted cases and min(ΔD, a_d·ΔD·j) to the deaths, where ΔV and
ΔD are the true new victims and dead since the last report on the report's data day, and j = exp(NOISE·(2·hash/2^32 − 1))
is a hash-based jitter; published cases are max(1, casesRaw_i, deaths_i) (U1, A28).

**The rules** (SPEC §2.13): publication rules (a) first report, (d) resumption, (c) final report and (b) regular report,
in that precedence, at most one a country and day; the freezes (a collapse freezes the figures at the last report; a
fall while standing gets one final report); invariants I1–I9; and hash-based jitter with no random stream, so the
observer has no state to clone and two observers on one simulation agree. **U1:** reported cases are never below
reported deaths, the author's decision after the build (A28).

**The anchors** (SPEC §2.13's evidence table, as the internal literature reviewer R-E verified it on 2026-10-12). R-E was
an internal Claude agent, so this verification is internal, not independent; the README's "Fog of war" section describes
that reviewer as independent (README line 610), which this document does not repeat. The anchors are how inputs were set
or bracketed (this document's Appendix B), not a check of the model:

| Topic | What the evidence says (in brief) | Source |
| --- | --- | --- |
| Infections missed (mild disease, COVID-19) | about 51 infections per confirmed case worldwide in Q3 2020, 10.5 in Q3 2021; 1.8 in high-income Americas and 176.7 in the African region by Q3 2021 | Bergeri et al. 2022, PLOS Medicine 19(11):e1004107, doi:10.1371/journal.pmed.1004107 |
| Infections missed (severe, visible disease, Ebola) | CDC multiplied reported cases by 2.5 (September 2014), then by 1.5–2.0 (January 2015) | Meltzer et al. 2014, MMWR 63(Suppl 3); CDC's January 2015 update and its Q&A, cited from archived copies (both CDC pages return 404, checked 2026-10-12) |
| Infections missed (cholera) | about 2.86M cases a year estimated, 11.6% reported over 2008–2012; WHO puts reporting at 5–10% | Ali et al. 2015, PLoS NTD 9(6):e0003832, doi:10.1371/journal.pntd.0003832 (PubMed 26043000); WHO, Weekly Epidemiological Record 91(38), 2016 |
| Deaths missed (COVID-19, 2020–21) | 14.83M excess deaths against 5.42M reported (2.74×); IHME 3.07×; India about 10× | Msemburi et al. 2023, Nature 613:130, doi:10.1038/s41586-022-05522-2; COVID-19 Excess Mortality Collaborators 2022, Lancet 399:1513, doi:10.1016/S0140-6736(21)02796-3; WHO COVID-19 data |
| Death registration capacity | registered share of deaths by WHO region, from 98% (Europe) to 10% (Africa) | WHO SCORE assessment, WHO fact sheet "Civil registration and vital statistics" (27 February 2024) |
| Conflict and collapse | Damascus about 1.25% of COVID-19 deaths reported; Aden's excess burials; Aden's reported share 0.8–8.0% | Watson et al. 2021, Nat Commun 12:2394, doi:10.1038/s41467-021-22474-9; Koum Besson et al. 2021, BMJ Glob Health 6(3):e004564, doi:10.1136/bmjgh-2020-004564; McCabe et al. 2023, Sci Adv 9(23):eadg7676, doi:10.1126/sciadv.adg7676 |
| Frozen reports | Tanzania stopped publishing at 509 cases and 21 deaths in 2020 | BBC News, 8 June 2020; Buguzi, Good Governance Africa, 15 March 2021 |
| (one row) | concerns the reporting history of a held-out outbreak; named here by position only, with no figure (SPEC §2.13, the row after "Frozen reports") | as recorded; not re-verified (held-out source) |
| From outbreak to the world knowing | over 1996–2014 the median outbreak took 20 days to discovery and 32 to public communication | Kluberg et al. 2016, Emerging Infectious Diseases 22(10), doi:10.3201/eid2210.151956 |
| Case reporting delay | onset to report 3.2 days in Korea; 12 days early on in China, falling to 3 | Shim et al. 2022, J Clin Med 11(12):3269, doi:10.3390/jcm11123269; WHO–China Joint Mission report (February 2020); Gloeckner, Krause and Höhle 2020, medRxiv doi:10.1101/2020.03.18.20037473 (a preprint) |
| Death reporting delay | US daily death counts trailed date-of-death data by about 8 days (spring 2020), none (summer) and about 2 weeks (winter 2020–21) | COVID Tracking Project (Schechtman, 19 May 2021); Rosenbaum et al. 2021, J Public Health Policy 42(4):536–549, doi:10.1057/s41271-021-00309-7 |
| Reporting cadence | many US states stopped daily reporting in 2021; CDC and WHO report weekly | JHU Hub (17 August 2021); CDC's weekly dataset notes; WHO COVID-19 data |

**A dependence the held-out rows inherit.** The evidence table above includes a reporting event of one held-out
outbreak (the row after "Frozen reports"), so that outbreak's held-out reporting row (SPEC §7.5) is not independent of
the observer's design anchors (section 9.5). Its prediction was pre-registered in package 11's plan
(`docs/package-11-plan.md`, line 1266), and its result is reported with the held-out rows in the README, not here. No
figure from that row of the table is given.

**Report-only official rows** (`tools/official-p9.json`, 7 rows, package 9's engine, 30 runs per strain): no target, outside
the pass count of 34 (SPEC §7.4). They are quoted as their displays beside the real-world benchmarks they are compared
with (README "Fog of war", lines 598–637):

| Row | Display (verbatim) | Benchmark (SPEC §2.13) |
| --- | --- | --- |
| `official.ascertainment` | Shambler 8.17% [3.7%–13.3%] · 14.9% [7.13%–33.4%] (n=29) · 20.9% [16%–45.7%] (n=29) · 34% [31.7%–34.6%]; Sprinter 0.54% [0.12%–9.91%] · 6.88% [5.55%–8.07%] · 21.7% [21.2%–22.2%] (n=2) · 13.9% [12.7%–17.1%]; Lurker 0% [0%–0.11%] · 6.6% [3.58%–17.4%] · 14% [7.74%–36.6%] · 32.2% [31.9%–32.5%]; Revenant 10.1% [6.45%–15.1%] · 9.83% [5.39%–26.4%] · 12.4% [8.72%–45.1%] · 26.6% [24.6%–28.1%] | COVID-19: about 1.9% reported (Q3 2020), about 9.5% (Q3 2021) |
| `official.caseGap` | Shambler 4.21 · 2.21 · 1.72; Sprinter 44.7 · 6.77 · 4.86; Lurker 6.39 · 2.07 · 1.92; Revenant 13.6 · 2.93 · 1.90 | COVID-19 Q3 2021: high-income Americas 1.8, African region 176.7; Ebola 1.5–2.5 |
| `official.deathGap` | Shambler 2.94 (standing 2.68) · 4.21 · 2.14 · 1.42; Sprinter 7.03 (standing 3.28) · 70.6 · 6.43 · 4.54; Lurker 3.09 (standing 2.24) · 6.39 · 2.05 · 1.57; Revenant 3.24 (standing 2.08) · 10.9 · 2.60 · 1.66 | COVID-19: 2.74 (WHO), 3.07 (IHME); India about 10 |
| `official.lag` | Shambler 24 · 15 · 9 d · peak +18 d; Sprinter 5 · 0 · 0 d · peak +13 d; Lurker 46 · 42 · 39 d · peak +32.5 d; Revenant 26 · 18 · 14 d · peak +1.5 d | outbreak start to public communication: 32 days (1996–2014) |
| `official.noData` | Shambler 10.5% (silent 3.34%); Sprinter 54.6% (silent 3.31%); Lurker 20% (silent 1.28%); Revenant 51.7% (silent 1.01%) | none |
| `official.coverup` | Shambler 86.5 (4) · 57 vs 13; Sprinter 56 (3) · 2,637 vs 408; Lurker 150 (6) · 133 vs 23; Revenant 111.5 (4.5) · 61 vs 13 | none |
| `official.invariants` | 0 in 79,038,266 checks over 120 runs (I1 0 · I2 0 · I3 0 · I4 0 · I5 0 · I7 0) | expected 0 (data plumbing) |

These are in-sample and report only. Read row by row against their benchmarks:
- **within the anchors, partly by construction** (A27's prototype check of the death gaps set `D_POW` and `RAMP0_D`;
  section 3.5): the overall death gaps of all four strains (2.94, 7.03, 3.09 and 3.24) lie between the worldwide 2.74
  and India's about 10, a loose band that joins a worldwide ratio and one country's estimate;
- **shorter than the anchor:** the median time from a country's first arrival to its first report is shorter than the
  32-day benchmark in every tercile for Shambler, Sprinter and Revenant (0–26 days); only Lurker's (39–46 days) is longer;
- **far outside:** Sprinter's low-tercile death gap (70.6), because collapses freeze reporting;
- **uninformative:** the case gap, because its benchmark range (1.8–176.7 infections per confirmed case) is so wide that
  almost any value falls inside it.

This is a consistency check of the reporting model against the anchors it was set from, not an external validation
(section 9.2).

**In pathogen mode** the observer is byte-identical (J20 (a); SPEC §2.14.12), and its reporting rows against the
literature are package 11's L5 rows, in-sample, quoted from A35's predictions-against-results table because the
design-check file holds them as report rows without a display:
- `pathogen.rep.covidCases` and `pathogen.rep.covidDeaths` fall within their anchored ranges (8.4 · 6.0 · 9.2 · 2.9
  infections per reported case, median 7.2; 4.4 · 2.4 · 5.2 · 1.4 deaths per reported death, median 3.4; A35). **These
  are consistency (face-validity) checks, not external validation:** their comparators, Bergeri et al. (2022) and
  Msemburi et al. (2023), are the observer's own anchors (`docs/package-11-plan.md`, line 1262: "in-sample: the
  observer's own anchors"), and the anchored range for cases is very wide (1.8–176.7 infections per confirmed case across
  regions). Section 9.3's table classes them so.
- `pathogen.rep.h1n1Us` and `pathogen.rep.h1n1Deaths` fail, as predicted: about 2.02–2.08 infections per reported US
  case against Reed et al. (2009)'s 79 (47–148), and about 2.48–2.51 deaths per reported death worldwide against about
  10–15× (Dawood et al. 2012; Simonsen et al. 2013) (A35).
- `pathogen.rep.importCheck` (at most 0.24 per arrival after the global alert; A35) was compared with a figure recalled
  from Gostic et al. (2020), not re-read; a recalled figure supports no verdict, so none is drawn.

**Limits of the reporting model:**
- It is anchored on COVID-19, Ebola, cholera and death registration, and **it is not disease-specific**: the same shares
  and lags apply to every preset (J20 (a); per-disease factors are an open choice, SPEC B.2 item 37). This is one of the
  eleven limits of section 0.
- For the H1N1-like preset the reporting rows were predicted to fail and do: its official figures under-count infections
  about 2× and deaths about 2.5×, far less than in 2009, so a room sees a far clearer picture than officials had (SPEC B.1
  item 54).
- **Not an effect of the model's official figures: the arrival tempo.** The H1N1-like preset's international spread
  is compressed. The row measures the simulated true first arrival, so the model's official figures play no part on
  the simulated side: `pathogen.h1n1.timing`: map -53.4 d · span ratio 0.31 (13.4 d / 42.8 d) · full -54.6 d · span ratio 0.34 (14.7 d / 43 d); the timing offset is the median over
  scored countries of (simulated mean first-arrival day − real day), and the span ratio is the ratio of interquartile
  spans, simulated over real (SPEC §7.4), so the middle half of the simulated first arrivals spans about a third of
  the interquartile span of the real first reported cases. A likely contributor is the preset's fast early growth (a
  1.91-day generation interval with exponential stages, doubling in 2.98 days; SPEC B.1 items 49 and 58). Another is
  that the real dates are first reported cases, whose varying reporting delays in 2009 widen the real span (section
  10's validation scope). Neither has been analysed; an analysis is an open choice (SPEC B.2). The tempo problem runs
  both ways: the interquartile span of the COVID-19-like arrivals is 1.56 times the real one (section 9.3), and
  Spearman's ρ tests rank only (section 10, limit 11). The facilitator guide says so beside its H1N1-like variant (plan
  section 5.1, item 8 (b)).
- A severe disease whose every symptomatic case is admitted is still under-reported in fog; the observer publishes no
  recoveries, tests or hospital figures (SPEC B.1 item 54).
- Per-disease reporting factors are not built (J20 (b), SPEC B.2 item 37).

---

## 5. Government behaviour

**Readiness and response** (SPEC §2.5; section 3.4 above): the global alert starts readiness everywhere, and a
government's own detection ramps its response.

**The status machine** (SPEC §2.6.1), with the formula ranges the guide reads from the engine (`GUIDE_FORMULA_FACTS`,
SPEC §5.8):
- airports and borders close after 2–10 days (`Math.round(2 + 8 * (1 - gov[i]))`), on announced triggers at the chosen
  travel policy (Lax, Measured, Aggressive, Fortress);
- martial law after 1–5 days (`Math.round(1 + 4 * (1 - gov[i]))`), once the government's own count passes `LOCK_Z`
  (A32);
- collapse when zombies reach 3–20% of the crowd (`zp > 0.03 + 0.12 * g + 0.05 * mil[i]`);
- rebuild after `REBUILD_DAYS` quiet days; fallen below `FALL_FRAC` of the people in the open; cleared after `CLEAR_DAYS`.

**Announcements, denial, cover-ups, leaks and imported cases** (SPEC §2.6.2). Detection is when a government learns of its
outbreak; announcement is when the world learns of it. In between the country is Denying: it fights at home but takes no
public step, and nobody abroad reacts. The planned delay is Poisson(`ANN_MEAN`·(1 − g_i)) days; `ANN_MEAN` (20) is
anchored on Kluberg et al. (2016): over 1996–2014 the median outbreak took 20 days from its start to discovery and 32 to
public communication, about 12 days apart, a difference of two medians rather than a median delay (SPEC §2.3, §2.13).
In-sample, the model's own mean delays from detection to announcement, by govIndex tercile (low · mid · high), are
shorter: `denial.lagGov`: Shambler 6.9 · 3.3 · 1.5; Lurker 8.9 · 5.9 · 3.1 (a consistency note, not a check). Each day of denial a leak can force the truth out; martial law, collapse, a fall and zombies walking off a
plane force it too. A traveller who lands still bitten can be confirmed as an imported case with probability
min(1, `IMPORT_P`·health_j·(1 − stealth)·surveillance·(alertOn ? 1 : `IMPORT_PRE`)) per traveller, one draw for the day's
arrivals; `IMPORT_P` (0.3) is anchored on Niehus et al. (2020), who estimated that the world detected Wuhan-exported
cases at 38% of Singapore's capacity (SPEC §2.3). Airport screening turns some bitten travellers back undiagnosed and
alerts nobody.

**What reads the announced status and what reads the truth** (SPEC §2.6.3): local response, isolation, capture,
government orders and tarmac containment read the true state ("the government fights quietly"); the global alert,
readiness and screening follow the first announcement anywhere or the first zombie-flight notice; a country's own airports
(at policy level 1 and above) and its neighbours' and air partners' closures read announcements; martial law reads the
government's own count; collapse and fall read the truth; fear, hiding and learning read the attacks people see.

**Each government's own count** (since package 9; A32; README "Governments act on their own figures (package 9)",
lines 638–668). From detection each government counts its active cases by the published figures' rules (weekly, days
behind, only the share its health system finds), with copies of 13 of the observer's constants; martial law follows
once that count passes one in 100,000 of the census population (`LOCK_Z`, kept as a design value, never tuned), and
Cleared also waits for a report showing none. Only those two choices read the count (A32 D1a). Measured on the §7 set
(the report-only `knowledge` rows), the median days from detection to the martial-law order went from 52 to 81 for
Shambler, 8 to 23 for Sprinter, 40 to 62 for Lurker and 39 to 63 for Revenant (A32).

**Travel-policy levels and the global alert** (SPEC §2.6.1 rules 3 and 4): at Lax nothing closes on news alone; Measured
closes a country's own airports once it announces and its borders when a neighbour announces; Aggressive also closes
airports when any of the five largest air partners announces after the global alert; Fortress closes everything once the
global alert is active. The global alert comes `GLOBAL_ALERT_DELAY` (2) days after the first announcement or the first
zombie-flight notice.

**In pathogen mode** (SPEC §2.14.7): the same machine, with detection reading the hidden hospital stage H at the weight a
zombie has (an assumption, SPEC B.1 item 52) and the leak hazard reading H; martial law becomes a stay-at-home order on
the government's own count per head of population, with the orders lever (Never, Late, On the count, Early) and its
pre-selection from CDC's 2007 Pandemic Severity Index, called a design choice (J8; SPEC B.1 item 61); an order lifts
after 21 days below a quarter of its threshold (J9); collapse, rebuild and fallen are off.

**Limit:** government effectiveness (govIndex, an unsourced estimate for the 177 geometry rows) stands in for
transparency (SPEC B.1 item 17). It can make a participant's own government cover up in the simulation.

---

## 6. Exercise mode

Sources: SPEC §3.9 and §5.10; A34; README "Exercise mode (package 10)", lines 669–827; `docs/package-10-plan.md`.

**It changes nothing in the engine** (A34, D4):
- the module `ZExercise` (`src/exercise.js`) touches the engine only through the engine contract of SPEC §3.7, with one
  gated private sequence for going public and for a cover-up exposed (P10-7 checks every access);
- turns of `CADENCE` (7) days, the official figures' weekly cadence, 1–4 weeks per turn;
- decisions are either simulated (they change the run) or recorded only (logged with a "Recorded only" chip, because the
  simulation has no lever for them); the README's decision table lists each ("Cells, teams and decisions", README line
  704);
- seven inject kinds: news, a leaked report, a silence spotlight, another government's order, a world posture change,
  imported cases and a cover-up exposed (README "Injects");
- the record (`ZED-EXERCISE 1`, the statement, canonical JSON and a check line) replays exactly on the same browser
  engine (D24; P10-4, P10-8);
- the leak guards keep the truth from the room before the reveal (U10-7).

**In pathogen mode** (A35, J22, J28): a pathogen adapter of `ZExercise`; the record is extended additively (the engine
block `mode: "pathogen"`); the desk gains two decision kinds (the world's stay-at-home policy, `world.orders`, and the
home stay-at-home order, `lock`).

**In both outputs** (A36): a record made in the offline file is the same text as one made in the artifact fragment and
replays in the other (U12-9); a page opened directly also offers Print / Save as PDF and a hint when a download is
blocked.

**The after-action report** (README "The after-action report"): the reveal (reported against true), week by week,
decisions examined, a baseline with none of the cell's decisions, injects and their truth, requests, a comparison of
cells and neutral debrief prompts. Its counterfactuals are single replays. The replay that leaves out one order is
labelled "One replay differs by luck as well as by the order, so this alone does not show what the order did."
(package 14's wording, A39; at v14 the label was "Decisions interact; this is one run, not a forecast"), and a
continuation is labelled
"The simulation's own story, not a forecast." The size of every intervention's effect (border closures, travel policy, cordons, martial law and, in disease mode, stay-at-home orders) is a design value,
not evidence, and in disease mode much of the response effect sits before any order (SPEC B.1 item 59; section 7), so a
counterfactual's difference, an order's effect in either direction included, is not evidence for or against any measure (section 10, limit 5; the
facilitator guide's outcome-bias guidance, plan section 5.1 item 10). The debrief prompts never presume that closing
borders or grounding flights was right: IHR (2005) article 43 limits travel measures (README line 765).

**As a training instrument:** built to the concept note's 2–3 hour tabletop (`docs/package-10-plan.md`, lines 14–24).
It has not been evaluated with real trainers or participants (section 10), and no agent in package 13 opened the page
(section 11).

---

## 7. Pathogen mode

Sources: SPEC §2.14 and §5.11; A35; `docs/package-11-plan.md` (its section 3, lines 826–1127, is the design record).

**The model**, cited to SPEC: compartments (SPEC §2.14.1); parameters with `clamp` and `check` (SPEC §2.14.2); the
literature table (SPEC §2.14.3); `derive()` (SPEC §2.14.4); the kernel `stepLocalP` and `poolP` (SPEC §2.14.5);
responses inside the kernel and the response constants (SPEC §2.14.6); government behaviour (SPEC §2.14.7); travel (SPEC
§2.14.8); the rules switched off (SPEC §2.14.9); history, views, `explainP` and the outcome (SPEC §2.14.10); events
(SPEC §2.14.11); the observer contract (SPEC §2.14.12); the edit manifest on shared code (SPEC §2.14.13); determinism and
identity (SPEC §2.14.14); and the held-out dependency set (SPEC §2.14.15).

**Compartments** (SPEC §2.14.1): S susceptible; E1 latent; E2 infectious before symptoms at weight ε (subclinical people
stay here until they recover); Z ill, the community cases Zc plus a hospital stage H that does not infect; X deaths, which
come only from H; Q recovered and immune; R outside the transmission network, (1 − `atRisk`) of each pool, constant.
Only E1 and E2 travel (SPEC §2.14.8).

**derive()** (SPEC §2.14.4; `src/sim.js:4643` (`D = (G - I) / (1 - th)`), `src/sim.js:4644` (`eps`),
`src/sim.js:4646` (`Math.min(48`)), with I the incubation period, G the generation interval, θ the share of transmission
before symptoms and a the subclinical share:

```math
P = L = \frac{I}{2},\quad D = \frac{G - I}{1-\theta},\quad
\varepsilon = \frac{\theta(1-a)D}{(1-\theta)P},\quad
\beta = \frac{R_0}{\varepsilon P + (1-a)D},\quad
h_s = \frac{\mathrm{IHR}}{1-a},\quad f_c = \frac{\mathrm{IFR}}{\mathrm{IHR}},\quad D_h = \mathrm{OD} - D
```

Plain text: P = L = I/2; D = (G − I)/(1 − θ); ε = θ(1 − a)D/((1 − θ)P), so that εP/(εP + (1 − a)D) = θ; β = R0/(εP +
(1 − a)D) per day per infectious person over the at-risk mixing pool; hs = IHR/(1 − a); fc = IFR/IHR; Dh = OD − D (OD the
mean onset to death); nSub = min(48, max(8, ceil(4·max(1/L, 1/P, 1/D, 1/Dh, β·max(1, ε))))) sub-steps a day. The model
matches R0 and the mean G; its exponential stages make the generation interval more dispersed than the sources', so the
early doubling is faster (stated, not corrected; SPEC B.1 item 49).

**The kernel** (SPEC §2.14.5; `src/sim.js:4835` (`stepLocalP`), `src/sim.js:4879` (`qE`), `src/sim.js:4880`
(`const lam`)):

```math
N = S + E_1 + E_2 + Z_c + Q,\quad
\kappa_{eff} = \frac{\kappa}{1 + (Z_c + z_O)/Z_{cap}},\quad
q_E = \frac{\kappa_{eff}}{\kappa_{eff} + 2/I},\quad
\lambda = \beta_i\,\frac{\varepsilon(1-q_E)E_2 + (1-q_Z)Z_c}{N}
```

Plain text: the mixing pool N = S + E1 + E2 + Zc + Q (H, X and R do not mix); tracing κ_eff = κ/(1 + (Zc + zO)/Zcap) and
the share of E2's infectiousness it removes qE = κ_eff/(κ_eff + 2/I); λ = β_i·(ε·(1 − qE)·E2 + (1 − qZ)·Zc)/N. Per
sub-step: infections S·(1 − e^(−λ·dt)); stage exits at 2/I; of those leaving E2 a share a recovers and the rest fall ill;
of the ill a share hs enter H and the rest recover after D; of H a share fc die after Dh. There is no crowding factor, no
cold factor, no seasonality, and no zombie rule (SPEC §2.14.5, §2.14.9).

**Responses inside the kernel** (SPEC §2.14.6; `src/sim.js:4822` (`ORDER_SCALE`), `src/sim.js:4825` (`ISO_DELAY`),
`src/sim.js:4828` (`P.subclinical`)): guidance and orders π = min(ORDER_CAP, ORDER_SCALE·(0.15·g·resp + 0.25·g·
ramp(orderStart))) with the order term only under an order; fear φF = FEAR_MAX·F; the combined cut max(π, φF); β_i =
β·(1 − cut)·(1 − CORDON_BETA·cord); isolation σ = health·(0.3 + 0.7g)·resp/ISO_DELAY and qZ = σ/(σ + 1/D), which does not
saturate; tracing κ = KAPPA_MAX·health·(0.3 + 0.7g)·resp·(LOCKDOWN ? LOCK_RESP_MULT : 1)·(1 − 0.7·a)·(1 − CORDON_KAPPA·
cord), which saturates through κ_eff. Isolation and tracing remove shares of infectiousness, never people.

**The response constants** (SPEC §2.14.6; `docs/package-11-plan.md`, lines 756–775; A35):
- `ORDER_SCALE` 2.250130901357998, computed at load from the COVID-19-like preset so that a fully ramped order at
  France's government and health indices (0.75 and 0.85) reproduces Salje et al. (2020)'s whole French reduction in R,
  from 2.90 to 0.67, with tracing taken as saturated. It is in-sample and circular for the COVID-19 rows (SPEC §2.14.6;
  A35). With tracing unsaturated the stack cuts more (SPEC B.1 item 59). The item's main point is earlier in the stack:
  guidance and isolation alone, before any order, are predicted to cut Rt/R0 to 0.531 at France (0.387 measured on
  France's last pre-order day), far stronger than France before its lockdown. The model therefore puts much of the
  response effect before any order, which is also why the COVID-19-like run from Hubei smoulders at Rt 0.96–0.99 with no
  order (section 9.2; SPEC B.1 item 60). For anyone reading an orders counterfactual, an order's effect, in either
  direction, is not evidence (section 10, limit 5).
- `ORDER_CAP` 0.9, a bound on π.
- `ISO_DELAY` 2.7 days, from Bi et al. (2020) (Shenzhen): the all-case mean onset-to-isolation delay, 4.6 days, less the
  1.9 days by which contact tracing shortened it (a derived value; R-E confirmed it).
- `PSI_CFR` 0.001, 0.005, 0.01, 0.02: CDC's 2007 Pandemic Severity Index bounds on the case fatality ratio, which
  pre-select the orders level (a design choice; the index is superseded guidance, SPEC B.1 item 61).
- `PG_CLEAR_DAYS` 28, a COVID-derived design value applied to every disease (J16; SPEC B.1 item 62).

**The presets and the literature table** (SPEC §2.14.3; plan section 2, as amended by package 13's critics). Four
presets: COVID-19-like (2020) and 2009 H1N1-like, in-sample; SARS-like and Mpox-like (2022), held out (their values come
only from within-setting natural-history sources). For each value the table gives the value, the source's setting and
estimand, the source's interval (or "not stated in SPEC §2.14.3"), the mapping through `derive()`, the source, and the
verification row that checks the realised value in the engine. **Package 11's rows K1–K9 and M1–M10 ran only the
COVID-19-like and H1N1-like presets and synthetic diseases** (README lines 883 and 891; A35); for the two held-out
presets no design-check run was made (section 9.2) and only `derive()`'s arithmetic is checked (P11-D2 freezes its
output for all four presets and P11-D3 recomputes R0, θ and G from it, SPEC §2.14.4). Each DOI is in the bibliography.

*COVID-19-like (2020, wild type)*, route respiratory, in-sample (SPEC §2.14.3):

| Key | Value (interval) | Setting · estimand | Mapping | Source | Checked by |
| --- | --- | --- | --- | --- | --- |
| R0 | 2.2 (95% CI 1.4–3.9) | Wuhan, first 425 cases · basic reproduction number | R0 | Li et al. 2020 | K1 (growth), K2 (final size), P11-D3 |
| generation | 7.5 d (SD 3.4; 95% CI 5.3–19) | mean serial interval, used for the generation interval | G | Li et al. 2020 (same source) | P11-D3 |
| incubation | 5.2 d (95% CI 4.1–7.0) | mean incubation period | I; P = L = 2.6 | Li et al. 2020 | K5 (onset taken as infection + I) |
| presym | 0.44 (95% CI 0.30–0.57, the correction's) | Guangzhou infector–infectee pairs · share of secondary cases infected before the index case's onset | θ, taken as the share of all transmission (approximation: a clinical case's own presymptomatic share is then 0.386) | He et al. 2020, with the authors' correction | P11-D3; `pathogen.nh.covidSubclin` |
| subclinical | 0.20 (95% CI 0.17–0.25) | living systematic review · share of infections that stay asymptomatic | a | Buitrago-Garcia et al. 2020 | `pathogen.nh.covidSubclin` |
| ifr | 0.0066 (95% CrI 0.0039–0.0133) | mainland China, age-adjusted · infection fatality ratio | fc = IFR/IHR | Verity et al. 2020 | K3 |
| ihr | 0.029 (95% CrI 0.017–0.048) | France · hospitalisation given infection (the published version) | hs = IHR/(1 − a) | Salje et al. 2020 | K4 |
| onsetDeath | 17.8 d (95% CrI 16.9–19.2) | mean onset to death | Dh = OD − D | Verity et al. 2020 | K5 |
| atRisk | 1 | everyone mixes | R = 0 | none (assumption) | K9 (a synthetic at-risk disease) |

*2009 H1N1-like*, route respiratory, in-sample (SPEC §2.14.3; the subclinical row from README line 851, because SPEC's
row for that key is withheld by this package's K4 rule):

| Key | Value (interval) | Setting · estimand | Mapping | Source | Checked by |
| --- | --- | --- | --- | --- | --- |
| R0 | 1.5 (three analyses 1.4–1.6; midpoint) | Mexico, early 2009 · basic reproduction number (partly fitted to exported cases: in-sample and partly circular) | R0 | Fraser et al. 2009 | K1, K2, P11-D3 |
| generation | 1.91 d (95% CI 1.30–2.71) | the La Gloria analysis's mean generation time (paired with the three-analysis R0, recorded) | G | Fraser et al. 2009 (same source) | P11-D3 |
| incubation | 1.4 d (95% CI 1.0–1.8) | New York City school outbreak · median incubation period | I; P = L = 0.7 | Lessler et al. 2009 | K5 |
| presym | 0.40 (range 0.3–0.5; midpoint) | pandemic influenza · share of transmission before symptoms (not specific to 2009) | θ | Fraser et al. 2004 | P11-D3 |
| subclinical | 0.331 (interval: see SPEC §2.14.3) | volunteer challenge studies of human influenza (Carrat et al. 2008, by its title; published in 2008, so not 2009 pandemic data) · share of infected volunteers with no symptoms | a | Carrat et al. 2008 | P11-D3 |
| ifr | 3.16 × 10⁻⁵ (1 to 10 per 100,000; geometric midpoint) | systematic review · deaths per infection | fc = IFR/IHR | Wong et al. 2013 | K3 |
| ihr | 0.0064 (0.47–0.87% at ages 5–59; geometric midpoint) | Hong Kong serosurvey · hospitalisations per infection | hs = IHR/(1 − a) | Wu et al. 2010 | K4 |
| onsetDeath | 12 d **[unverified]** (the full text could not be reached) | California, fatal cases · median onset to death | Dh = OD − D | Louie et al. 2009 | K5 |
| atRisk | 1 | everyone mixes (no prior immunity) | R = 0 | none (assumption) | K9 |

*SARS-like (2003)*, route respiratory, held out. Reading these rows is held-out-adjacent and is logged (package 11's
section 2.6; plan section 2). They are literature natural history, not arrival-order results. A cell whose SPEC text this
package's K4 rule withholds reads "see SPEC §2.14.3" (plan section 2):

| Key | Value (interval) | Setting · estimand | Mapping | Source | Checked by |
| --- | --- | --- | --- | --- | --- |
| R0 | 2.9, fixed by name: the midpoint of Lipsitch et al. (2003)'s 2.2–3.6, which comes from Hong Kong's cumulative reported cases with the serial interval from Singapore (a citation fix, A35; admissible as within-setting outbreak data, R-E2) | see SPEC §2.14.3 | R0 | Lipsitch et al. 2003 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| generation | 8.4 d (SD 3.8) | Singapore · mean serial interval | G | Lipsitch et al. 2003 (same source) | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| incubation | see SPEC §2.14.3 | see SPEC §2.14.3 | I | see SPEC §2.14.3 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| presym | 0.055 (an upper bound of 0.11 halved) | share of transmission before symptoms | θ | Fraser et al. 2004 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| subclinical | 0, an assumption (SPEC B.1 item 65) | see SPEC §2.14.3 | a | see SPEC §2.14.3 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| ifr | 0.17 **[unverified]** (the full text could not be reached; A35) | see SPEC §2.14.3 | fc = IFR/IHR | Leung et al. 2004 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| ihr | 1 (assumption: every clinical case admitted) | hospital-based case series | hs = 1, stated | Donnelly et al. 2003 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| onsetDeath | 40.75 d (a transcription fix; the plan had 35.9) | the mean onset to admission (4.85 d) plus the mean admission to death (35.9 d) | Dh = OD − D | Donnelly et al. 2003 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| atRisk | 1 | everyone mixes | R = 0 | none (assumption) | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |

*Mpox-like (2022, clade IIb)*, route contact, held out (logged as above):

| Key | Value (interval) | Setting · estimand | Mapping | Source | Checked by |
| --- | --- | --- | --- | --- | --- |
| R0 | see SPEC §2.14.3 (Guzzetta et al. 2022's early net reproduction number, used as R0; SPEC B.1 item 56) | see SPEC §2.14.3 | R0 | Guzzetta et al. 2022 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| generation | 12.5 d (95% CI 7.5–17.3) | mean generation time, estimated assuming no presymptomatic transmission (θ = 0) | G (paired with Ward's θ by J32 (a); the mismatch is a known limit) | Guzzetta et al. 2022 (same source) | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| incubation | 9.1 d (95% CI 6.5–10.9) | mean incubation period | I; P = L = 4.55 | Guzzetta et al. 2022 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| presym | 0.53 (95% credible interval 0.43–0.62) | UK contact tracing · share of transmission before symptom onset (in the Results and Discussion, not the abstract; resting on the authors' independence assumption) | θ (J32 (a)) | Ward et al. 2022 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D3) |
| subclinical | 0 (no within-setting estimate; assumption) | stated | a | none | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| ifr | see SPEC §2.14.3 | see SPEC §2.14.3 | fc = IFR/IHR | see SPEC §2.14.3 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| ihr | see SPEC §2.14.3 | see SPEC §2.14.3 | hs = IHR/(1 − a) | see SPEC §2.14.3 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| onsetDeath | 68 d (IQR 50–86; a transcription fix; the plan had 30) | median onset to death among deaths | Dh = OD − D | Riser et al. 2023 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |
| atRisk | see SPEC §2.14.3 | see SPEC §2.14.3 | R = (1 − atRisk) of each pool | see SPEC §2.14.3 | none run (held-out preset; package 12's K4); `derive()` arithmetic only (P11-D2) |

The held-out presets' sources, as SPEC §4.3's disease-presets row lists them: Lipsitch 2003, Donnelly 2003, Leung 2006,
Leung 2004, Guzzetta 2022, Ward 2022, Riser 2023, Patel 2022 and Mercer 2013 (Natsal-3). The row each supports, where
this document does not show it, is in SPEC §2.14.3. Their bibliographic records were resolved at Crossref (metadata
only, logged). Package 13 re-verified none of the held-out presets' values, because their sources are held-out-adjacent
and only their bibliographic records were read: every value in the two held-out presets' tables above (R0, generation,
incubation, presym, subclinical, ifr, ihr, onsetDeath and atRisk) stands as SPEC §2.14.3 and A35 record it.

**The value rules** (`docs/package-11-plan.md`, lines 628–652; SPEC §2.14.3): one estimand per key; the central estimate is
the source's mean, else its median; a range without one gives its midpoint (arithmetic for durations, shares and R0,
geometric for risks) and an upper bound b alone gives b/2; a mechanical tie-break picks among several estimates; G comes
from the source of R0 (the same-source rule); a ratio per clinical case is multiplied by (1 − a); for the held-out presets
only within-setting natural-history sources are admissible, and sources fitted to, validated on or tabulating the
international spread of the held-out outbreaks are barred; no value was chosen by looking at any model output. **The
transcription rule** (J19): the literature reviewer R-E checked every value against its source before the table commit
(`58cacb7`, 2026-10-16), the source's value replaced the plan's where they differed, and nothing changes after the table
commit.

**What R-E's check found** (A35, the table commit; never from `data/pathogens.json`): package 11's R-E, an internal
Claude agent (so the check is internal, not independent), checked 42 values and confirmed 36, with two transcription
fixes (the SARS-like onset to death, 35.9 → 40.75 days; the mpox-like onset to death, 30 → 68 days), two citation fixes
(the SARS-like R0's setting; the mpox-like θ's location in Ward et al. 2022) and **two values left unverified**, each
marked "[unverified]" in the tables above: the 2009 H1N1-like onset to death (12 days, Louie et al. 2009) and the
SARS-like deaths per infection (0.17, Leung et al. 2004), whose full texts could not be reached; package 11 kept the plan
values (A35; SPEC B.1 item 65). What each feeds: the H1N1-like value feeds only an in-sample preset's hospital stay and
deaths; the SARS-like value feeds only the held-out preset (A35). R-E2, also an internal agent, checked the SARS-like
R0's admissibility (A35).

**Structural assumptions for each preset** (SPEC §2.14.5; J13–J15; SPEC B.1 item 48): no age structure, no
age-adjusted fatality, no prior immunity, no hospital capacity and no seasonality, for every preset; one well-mixed crowd
per country or region. Several estimands therefore come from one setting or age band and are applied to every country's
whole population: the H1N1-like IHR from a Hong Kong serosurvey at ages 5–59, the COVID-19-like IFR age-adjusted for
mainland China, and its IHR from France; the H1N1-like subclinical share comes from experimental infections in
volunteer challenge studies published before 2009 (Carrat et al. 2008), and its θ from pandemic influenza generally
(Fraser et al. 2004) (the tables above). The in-sample early growth, with fear, responses and travel off and
everyone susceptible (SPEC
§2.14.4): COVID-19-like r = 0.1279 a day (doubling 5.42 days, against Li et al. (2020)'s 7.4 days), final size 0.8437;
2009 H1N1-like r = 0.2323 a day (doubling 2.98 days), final size 0.5828. These are faster than the sources' because of
the exponential stages (SPEC B.1 item 49). For the held-out presets no growth, doubling or final size was computed before
the measurement (EF-18; SPEC §2.14.4); none is given here except the one-pool final sizes of the overshoot below, found
later, at package 11's final review (A35).

**Severity acts on transmission.** IHR, IFR and the onset-to-death delay act on the force of infection, because the
hospitalised (H) and the dead (X) leave the mixing pool (SPEC §2.14.3, "Which values reach a held-out row", `SPEC.md`
line 1090; SPEC §2.14.5). For the in-sample presets the effect is slight: package 11's row K2 gives final sizes 0.8465
against z(2.2) = 0.8437 for COVID-19-like and 0.5838 against 0.5828 for H1N1-like. **For the SARS-like preset it is
large:** one SARS-like pool (IHR 1, hospital stay 38.6 days; China alone, 1,000 seeded, seed 1, travel, regions and
responses off) infects 0.9848 of the pool with fear on and 0.9956 with it off, against z(2.9) = 0.9332, and 0.9333 with
IHR = IFR = 0.001, because 58–63% of the pool is in H at the peak; so the preset overshoots the final-size relation by
about 5–6 points and its totals are partly a model artefact (SPEC §2.14.3; SPEC B.1 item 63). This was found only at
package 11's final review, after the held-out measurement (A35, final-review defect (1)). It is stated again in section
9.5's qualifications, in section 9.8 and in section 10. The hospital outbreaks central to SARS are absent: admitted
patients pass nothing on (SPEC B.1 item 64).

**The mpox-like stages** pair Guzzetta et al. (2022)'s generation time, estimated assuming no presymptomatic
transmission, with Ward et al. (2022)'s θ of 0.53, which makes the presymptomatic stage 1.8 times as infectious per day
as the ill one: an artefact of the pairing (SPEC B.1 item 56). The H1N1-like stages pair Fraser's La Gloria G with
Lessler's I, so D is 0.85 days and isolation reaches at most 0.24 of the ill (SPEC B.1 item 58).

**Admissibility and the barred sources** (`docs/package-11-plan.md`, lines 628–652 and 788–798; SPEC §2.14.3): a source
fitted to, validated on or tabulating the international spread, the world totals or the countries reached of the held-out
outbreaks is barred (SPEC §2.14.3 names them), and no admissible substitute may be looked up in them. R-E2's
admissibility check of the SARS-like R0 is recorded in A35. Reading the held-out presets' sources exposed case-series
facts, never an arrival date or a country list, and every read is logged (SPEC §2.14.3).

**The framing:** the stamp, J26 (section 1) and `use.disease` (A35, step 9).

**The validation layers L0–L5** (package 11's layers: zombie identity, implementation, mechanisms, the design check,
in-sample arrival rows, natural-history and reporting rows) are summarised in section 9.

---

## 8. Determinism and reproducibility

Sources: SPEC §2.11, §3.6, §4.1, §4.2, §7.3; A24; `docs/v8-maglev-fault.md`.

**The randomness** (SPEC §2.11; `src/sim.js:490` (`mulberry32`), `src/sim.js:491` (`hash32`), `src/sim.js:506`
(`poisson`), `src/sim.js:525` (`binom`)): `mulberry32` and `hash32` are copied code; six stream families per run
(country, air, observation, region, domestic and allocation streams), each seeded with `hash32(seed, ·)`, so travel never
draws on a country's local stream and an intervention in one country does not reshuffle another's local draws; Poisson
draws use Knuth multiplication below λ = 30 and a normal approximation above it, and binomial draws sum Bernoulli trials
below n = 64 and use a normal approximation above it. There is no `Math.random` in the engine. The invariants after every
step include non-negative compartments, integer discrete pools, no fractional outbreak mass below one person, and a
conserved world total (`massError()` below 1e-9).

**How the page compares a change (package 14, after v14; A39).** The engine is as it was; this is how the page uses it.
When a World response lever or a country's order changes after day 0, in a run outside an exercise, the page runs five
pairs of futures from that day ("replays" in disease mode). Each pair starts from a copy of the run as it stood just
before the change, with the six stream families rewritten, element by element, from a hash of the run's seed, the
change's place in the run's log, the pair and the stream. One future of the pair then gets the change. So the two
futures of a pair share their luck, each pair has luck of its own, and the live run's streams are never written. Two
per-country arrays are not rewritten: the seed of the noise in each government's own count, and its weekly report day
(`src/sim.js:1916` (`_knSeed`) and `src/sim.js:1917` (`_knOff`); section 5). Both were set from the run's seed when the
run began, so all ten futures share them, and the spread across the five pairs is slightly understated.

**What the page's sentence claims.** The ten futures are compared on one common day: the first day on which any of them
fell (the outcome that stops a run while its losses would go on) or, if none fell, the latest day on which one ended,
with a future that ended sooner held at its final figure. The measure is humans left in zombie mode and the share ever
infected in disease mode (deaths and peaks are not compared), each as the rounded percentage the page shows. The
sentence calls the effect clear only when all five pairs moved the same way, each by at least one point or else by a
change in how the run ended. It says "no difference seen" when no pair moved, and "not clear" otherwise. When the five
pairs are not run (the offline file's slow-engine verdict, a cap on computing time, or a check the user cancelled;
`docs/offline.md`, "The slow-engine notice"), the sentence reports one pair on the run's own luck, says "in this one
future" ("in this one replay" in disease mode) and offers the five pairs as a button, **Check against luck**. The dashed
ghost line on the timeline is that one pair's future without the change. The rule (five pairs, one point) is a design
choice, set in package 14's plan from zombie-mode experiments and from no realism or held-out result (A39), and five
pairs are a small sample of one model: none of this is evidence for or against any measure (section 10, limit 5).

**"Was it luck?" and scenario codes.** Since package 14 "Was it luck?" replays the run from day 0 on other seeds and
makes the run's lever changes and country orders on the days they were made. A scenario code (SPEC §3.6) carries the
levels a run started with, a World response set before the first day included, but no country order and no later change:
a code alone does not reproduce a run that had either.

**Across browsers** (SPEC §2.11; SPEC B.1 item 28; D24): the same seed, parameters and engine give identical results on
one browser engine; bit-equality across engines is best effort only, because `Math.exp`, `Math.log` and `Math.cos` may
differ in the last digit, so exercise replay is exact only on the same browser engine.

**The identity suite** (SPEC §7.3; A24) compares `src/sim.js` with frozen baselines on a fixed set and 600 generated
scenarios per meta-seed, every observable by `Object.is` or bytewise, under V8's `--no-maglev-escape-analysis` because of
a V8 fault in Node v24.14.0 (`docs/v8-maglev-fault.md`). The frozen engines and their hashes are listed in SPEC §0.3
(`tools/baseline-v2/` to `tools/baseline-v9/`). Harness JSON records the engine and ZDATA hashes (SPEC §7.4). Scenario
codes are in SPEC §3.6 (Z1–Z3, P1, P2), and the build's freshness rule in SPEC §4.2.

**Package 11's freeze** (A35; P11-F): `tools/pathogen-freeze.json` records the sha256 of 16 files, the measurement
wrapper's sha256 and the held-out dependency set; `tools/baseline-v9/` is a byte copy of the frozen engine (`src/sim.js`
sha256 `5bc81557…`) with its ZDATA (`e125cde4…`).

**Package 12's supply chain** (A36; SPEC §4.3; K21): the offline file inlines vendored d3 7.9.0, topojson-client 3.1.0 and
the Archivo and Newsreader fonts, each file checked against **at least two published hashes from separately operated
services** (the npm registry's integrity, jsDelivr's per-file hashes and, for d3, cdnjs) and the registry's signature,
with a 14-day freshness rule (`vendor/manifest.json`); a CycloneDX 1.5 SBOM (`dist/zed-atlas-offline.cdx.json`);
`dist/SHA256SUMS`; `node tools/vendor-verify.mjs --offline <file>`, which checks that a built offline file carries exactly
the vendored bytes; and a reproducible `builtAt` (`SOURCE_DATE_EPOCH`, else `ZDATA_BUILT_AT`), so two builds give the same
bytes (B12-7). **What the agreement proves and does not** (SPEC B.1 item 100): the published hashes all derive from one
npm publication, so they show the bytes were not altered in transport or at a mirror, not that the publish was honest;
the registry signature and the 14-day rule are the only further guards.

**The results files this document quotes:**

| File | Commit | Engine (`src/sim.js` sha256) | ZDATA | Node.js and V8 |
| --- | --- | --- | --- | --- |
| `tools/realism-p9-after.json` (185 rows) | `1d6d285` (2026-10-14) | `8e56f9cd…` (v8) | `e125cde4…` | not recorded in the file |
| `tools/official-p9.json` (7 rows) | `1d6d285` (2026-10-14) | `8e56f9cd…` (v8) | `e125cde4…` | not recorded in the file |
| `tools/realism-p11-pathogen.json` (16 rows) | `6ae68e6` (2026-10-17, the freeze) | `5bc81557…` (v9) | `e125cde4…` | not recorded in the file; A35 records Node v24.14.0 for step 7 |
| `tools/p11-design-check.json` (6 rows and 12 report rows) | `6ae68e6` (2026-10-17, the freeze) | `5bc81557…` (v9; observer `20917397…`) | `e125cde4…` | not recorded in the file; A35 records Node v24.14.0 for step 7 |

No results file records its runtime version or flags; since cross-engine last-digit differences are acknowledged, this
is recorded as a limit (section 10). The zombie results of v8 and v9 are identical (P11-0, the identity runs; A35), so
package 9's zombie rows describe v14's zombie engine.

**This document's Appendix D** gives the commands to reproduce each in-sample check, taken only from README lines 17–63
(the run instructions at the top of "Test it") and SPEC §7. Commands that compute held-out rows are named and marked,
never given as steps. Package 13 re-computed no results file and, of these commands, ran only `npm test` (with
spec-check and its own test) as its gate and acceptance checks (A37).

---

## 9. Validation

This section uses the vocabulary of Eddy et al. (2012), the ISPOR–SMDM report on model transparency and validation:
**verification** (does the code do what the model says), **face validity** (do experts find the structure, inputs and
behaviour plausible), **cross validity** (comparison with other models), **external validation** (comparison with
outside data), split into **dependent** (on data used in building or choosing the model) and **independent** (on data not
used), and **predictive validation** (comparison with events that happen after the prediction). A test of the code is
never called validation here, and calibration is kept apart from validation. (The five types are those the report's
abstract lists, PubMed 22990088, checked by the internal citation checker on 2026-10-22; the split of external
validation into dependent and independent comes from the report's body, which was not re-read [unverified].)

### 9.1 Verification

- **Unit tests** (SPEC §7.1, §7.2): at package 12's acceptance `npm test` ran 414 tests in its parallel phase and 3 timing
  tests alone (test 12, P6-12 and P11-perf) (README line 20; A36). Every test id is listed in SPEC §7 (spec-check item 11).
- **Identity suites** (SPEC §7.3): the engine compared with frozen baselines on a fixed set and 600 generated scenarios
  per meta-seed; package 11's zombie identity (P11-0, P11-0b, P11-1, P11-S and the four L0b identity runs, with and
  without the observer): zombie results identical to `tools/baseline-v8/sim.js` (A35; README line 882).
- **The observer's invariants** (SPEC §2.13 states nine, I1–I9). The harness's row re-derives I1–I5 and I7 on every
  day of its 120 runs (SPEC §7.4): `official.invariants`: 0 in 79,038,266 checks over 120 runs (I1 0 · I2 0 · I3 0 · I4 0 · I5 0 · I7 0). I6 (the same seed gives identical
  records, and two observers on one simulation agree) and I8 (a cloned observer equals an uncloned one) are checked by
  the P6 tests and the identity tool, and I9 (reported cases never below reported deaths) by P6-4, P6-7 and the
  identity tool (SPEC §2.13).
- **Exercise determinism** (P10-4, P10-8): a record replays bit for bit in the same browser engine; record identity across
  the two outputs (U12-9, A36).
- **Package 11's rows K1–K9 and M1–M10, P11-A and P11-O** (A35): kernel checks against analytic values on isolated pools,
  mechanism tests on synthetic diseases and hand-set clones, and the observer contract. **They verify two of the four
  presets** (COVID-19-like and H1N1-like) and synthetic diseases, never a held-out preset (README lines 883 and 891); the
  values are in A35's predictions-against-results table (`SPEC.md` line 3460 onwards). For example K1 checks the early
  growth (0.1276 and 0.2321 a day against 0.1279 and 0.2323), K2 the final size, K3–K5 the deaths, admissions and onset to
  death, K6 conservation (`massError` 3.5e-16), K7 sub-step convergence, K8 a small discrete pool and K9 an at-risk
  disease (A35). M1 (Fraser's ordering) fails as worded with a correct kernel (section 9.8).
- **The smoke** (SPEC §7.6; 388 checks of the built page at package 12's acceptance, A36) and **the spec check** (SPEC
  §7.8; 17 items).

### 9.2 Face validity: not obtained; design-expectation checks instead

- **Face validity by outside experts has not been obtained.** Face validity in Eddy et al.'s sense is an expert
  judgement, and no human expert has judged this model's structure, inputs or behaviour. A brief for an external review
  is at the end of `docs/methods-review.md`; commissioning one is an open choice (SPEC B.2).
- **What there is instead: design-expectation checks,** internal plausibility checks of the face-validity type, which
  no human expert has judged: the harness rows classed so in section 9.3, and the following.
- **Not here: the calibration bands.** The constants were tuned until the bands passed (SPEC §2.12; A5), so the bands
  are calibration targets (section 3.6), not evidence of validity.
- **The guide's "deliberately unrealistic" list** (SPEC §5.8 item 9; quoted in section 3.1) states what the model does
  not try to represent.
- **Package 11's design check** (DC-1 to DC-6; `tools/p11-design-check.json`; A35): the combined design on in-sample world
  runs, before the freeze, whose bands are design expectations. Its bug rows pass; three bands were missed and reported,
  not fixed (DC-1, DC-5, DC-6; SPEC B.1 item 60): a COVID-19-like outbreak from Hubei at "On the count" smoulders in China
  (its guidance, isolation and tracing hold its Rt at 0.96–0.99 with no order), so whether and when it escapes varies by
  seed. Like the rows K and M, the design check ran the COVID-19-like and H1N1-like presets only.
- **The official-figures rows** (section 4) are a consistency check of the reporting model against its own anchors, a
  design-expectation check.

### 9.3 Dependent (in-sample) external validation, and the classification of every target

**The target classification.** SPEC §7.4's 34 rows with a target are not 34 validations, so their pass count is never
presented here as external validation. Each targeted row has exactly one class, assigned from SPEC's own words (and
checked by the internal modeller reviewer):
- **verification:** data plumbing, "true by construction";
- **run-time budget:** a software requirement, not a check that the code implements the model (the `perf.*` timings
  are one machine's);
- **calibration target:** rows the calibration procedure tunes towards;
- **selection criterion:** rows the demo seed was picked to meet (`tools/pick-demo.mjs` ranks seeds against them, SPEC
  §2.12 step 8 and §3.1), so they pass by selection, not as checks of behaviour;
- **design-expectation check** (face-validity type; no human expert has judged them): plausible behaviour against the
  project's own design expectations;
- **dependent external validation:** the only rows that compare the model's output with outside outbreak data.

**Every row below also constrains re-calibration.** SPEC §2.12's procedure changes nothing only if every band and every
row with a target passes, and otherwise tunes (step 2); its conflict and stop rules protect every existing target (steps
5 and 6); and A5 accepted the re-calibration because "every §7 band and all 34 rows with a target passed". So all 34
rows, the four arrival rows included, were pass conditions when constants were tuned: the arrival rows constrained the
tuning (A5) as well as the choice of network (A20). The column is not repeated in the table, since it would read "yes"
in every row. The display is quoted verbatim from `tools/realism-p9-after.json` (package 9's v8 engine, whose zombie
results v14 reproduces).

| Row | Display (verbatim) | Target | What it checks | Class | Status |
| --- | --- | --- | --- | --- | --- |
| `covid.rho` | 0.798 [0.742–0.839] (n=170) | ≥ 0.70 | ρ, COVID-19 map set | dependent external validation | PASS |
| `covid.full` | 0.778 [0.714–0.827] (n=197) | ≥ 0.70 | ρ, COVID-19 full set | dependent external validation | PASS |
| `h1n1.rho` | 0.712 [0.626–0.782] (n=128) | ≥ 0.70 | ρ, H1N1 map set | dependent external validation | PASS (near the limit) |
| `h1n1.full` | 0.734 [0.66–0.796] (n=152) | ≥ 0.70 | ρ, H1N1 full set | dependent external validation | PASS |
| `climate.annualRUS` | 5.4 | > 0 °C | input data: Russia's annual mean temperature against ERA5 normals | verification | PASS |
| `climate.annualCAN` | 7.4 | > 0 °C | input data: Canada's annual mean temperature against ERA5 normals | verification | PASS |
| `borders.korPrk` | 3/16 | ≤ 2/16 | a closed border holds: North Korea first reached overland from South Korea | design-expectation check | FAIL |
| `borders.indChn` | 3/16 | ≤ 2/16 | a closed border holds: China first reached overland from India, flights off | design-expectation check | FAIL |
| `borders.usLand` | 3.94 · BTS 2024 3.94 | 1.97–7.88 (BTS ×2) | data plumbing: how the land-border volume into the United States from Mexico compares with that from Canada, against the BTS crossing counts | verification | PASS |
| `flights.bitten1000` | 0.38% (expected; E1 0.68%, E2 0.09%) | < 1% | a strain design expectation: Sprinter passengers turn in flight | design-expectation check | PASS |
| `personalities.shambler` | 0%/13.3%/86.7% · n/a · 171 · 0.806 · 0.803 | cont ≥ 10%, fell ≤ 10%, HLnc ≥ 0.65 | Shambler band (SPEC §2.12) | calibration target | PASS |
| `personalities.sprinter` | 100%/0%/0% · 102 · 169 · 0.492 · 0.492 | fell ≥ 60%, fellDay ≤ 220 | Sprinter band (SPEC §2.12) | calibration target | PASS |
| `personalities.lurker` | 0%/0%/100% · n/a · 174 · 0.597 · 0.597 | reached ≥ 120, cont ≤ 25% | Lurker band (SPEC §2.12) | calibration target | PASS |
| `personalities.revenant` | 96.7%/3.3%/0% · 484 · 174 · 0.463 · 0.463 | fell ≥ 40%, HLnc ≤ 0.5 | Revenant band (SPEC §2.12) | calibration target | PASS |
| `demo.end` | fell day 108 | fell, day 100–130 | the demo's criteria (SPEC §3.1): its end | selection criterion | PASS (near the limit) |
| `demo.frame` | 12 · 4 · 12 · 3 | SPEC §3.1 | the demo's criteria: its first frame | selection criterion | PASS |
| `demo.fallen120` | 101 · 89 | ≥ 6 (all) | the demo's criteria: falls by day 120 | selection criterion | PASS |
| `perf.shambler` | 170.6 ms (730 d) | < 300 (hard 1000) | run-time budget | run-time budget | PASS |
| `perf.sprinter` | 43.6 ms (101 d) | < 300 (hard 1000) | run-time budget | run-time budget | PASS |
| `perf.lurker` | 214.8 ms (730 d) | < 300 (hard 1000) | run-time budget | run-time budget | PASS |
| `perf.revenant` | 118.7 ms (452 d) | < 300 (hard 1000) | run-time budget | run-time budget | PASS |
| `perf.futures` | 2082 ms lurker (1296 · 457 · 2082 · 1203) | < 3000 | run-time budget (engine time in Node) | run-time budget | PASS |
| `tail.brazil` | 2.88% [2.19%–5.65%] · 16 of 72 above 5% · modes low 52, middle 4, high 16, never fell 0 | median 1%–5%, every seed ≥ 1%, every seed where Brazil fell ≤ 10% | the survivor tail, 72 seeds (A15) | calibration target | PASS |
| `tail.world` | 29.7% [29.3%–30.1%] | 20%–35% | the survivor tail: world humans left | calibration target | PASS |
| `tail.bigFallen` | 3.07% [2.56%–3.38%] | 1%–5% | the survivor tail: fallen countries of 50M+ | calibration target | PASS |
| `denial.lagGov` | Shambler 6.9 · 3.3 · 1.5; Lurker 8.9 · 5.9 · 3.1 | low > high, both | a design check: weaker governments announce later | design-expectation check | PASS |
| `denial.flag` | 0 of 3993708 | data plumbing: 0 | data plumbing: the Denying flag equals its definition | verification | PASS |
| `islands.nz` | 2/10 · 8/10 | ≤ 2 · ≥ 6 | island and inland reach | design-expectation check | PASS (near the limit) |
| `islands.origin` | 17/20 · 0/20 | ≥ 10 · ≤ 2 | containment depends on the origin | design-expectation check | PASS |
| `micro.rule` | 175 · 88 · 202 · 27 | data plumbing: 175 · 88 | data plumbing: the world-falls rule's counts | verification | PASS |
| `regions.timingStepOff` | 17.0 [16.0–22.0] (n 32; 24 of 32 gain ≥ 15 d) | ≥ 15 days | regions add a delay, responses off (target moved after a failure, A1) | design-expectation check | PASS |
| `regions.timingStepOn` | 24.0 [22.0–45.0] (n 25; 23 of 25 gain ≥ 15 d) | ≥ 15 days | regions add a delay, responses on (target moved after a failure, A1) | design-expectation check | PASS |
| `regions.holdout` | 125.0 (n 35; 21 ≥ 120; last never overrun, counted as day 730: 7: IND ×2 SAU ×5; all overrun: 120.0 (n 28); censored 6: KAZ ×5 USA; no overrun 19: AUS ×5 CAN ×5 RUS ×5 USA ×4) | ≥ 120 days | the last region's holdout, set by the calibrated walking speed (SPEC §2.3) | calibration target | PASS |
| `regions.data` | 273 · 37 · 0 · 0 · 0.178 (Yukon) · 0.429 (Yukon) | data plumbing: 0 · 0 · both < 0.5 | data plumbing: the region data | verification | PASS |

**Pass count by class:** verification 6 of 6 pass; run-time budget 5 of 5 pass; calibration target 8 of 8 pass;
selection criterion 3 of 3 pass (true by the demo pick); design-expectation check 6 of 8 pass, two of the six
(`regions.timingStepOff` and `regions.timingStepOn`) against a target moved after the pre-registered slope failed
(A1); dependent external validation 4 of 4 pass. No count is pooled. Six of the passing rows are near-limit warnings
under SPEC §7.4's rule (A16): `h1n1.rho` (margin 0.012 above the 0.70 target), `islands.nz` (exactly at its bound),
`demo.end`, `regions.holdout`, `personalities.revenant` and `personalities.shambler`. A row passes on its point value,
not on its interval: `h1n1.rho`'s 90% interval, in the display above, reaches well below 0.70, so the H1N1
arrival-order pass is a point-estimate pass. `borders.korPrk` and `borders.indChn` fail at 3 of 16 against at most 2 of
16, a failure accepted by the author in package 9's plan, after a critic's measurement on the planned engine showed both
failing, and before the package's own measurement (`docs/package-9-plan.md`, line 219, D10 (a); A32; SPEC §2.12). The climate
rows are classed as verification of the input data, not as external validation: they compare the model's temperature
inputs, built from NOAA normals, with ERA5 city normals, so they test the data pipeline, not model behaviour (SPEC §7.4;
A17's exempt list); `climate.maeAll`: 1.17 is a report row of the same kind.

**The arrival-order instrument** (SPEC §7.4). The COVID-19, H1N1 and held-out rows share one instrument: the custom
COVID-like zombie strain `EPI_STRAIN`, with responses off and the Lax travel policy, 20 bitten people in the real
origin, run for 450 days with seeds 1 to 40. For each country the simulated day is its first-arrival day averaged over
the 40 seeds, and a seed that never reaches the country counts day 451. **ρ** is Spearman's rank correlation between that
ensemble-mean day and the real date of the first reported case, on the **map set** (countries the map draws, with
Singapore folded into Malaysia and Hong Kong and Macao into China; 170 countries for COVID-19, 128 for H1N1) and the
**full set** (every reference country the engine has). Its **90% interval** is a country bootstrap (B = 2000, the 5th
and 95th percentiles). Two naive baselines get the same interval: distance from the origin (nearer first) and airport
size (bigger first). A paired Δ between two engines or instruments uses a two-stage bootstrap (seeds, then countries);
"no measurable change" unless its interval excludes zero. In pathogen mode the same instrument runs with the disease
presets (`--only pathogen`, SPEC §7.4; `docs/package-11-plan.md`, lines 1225–1251).
- **The 90% interval** is a country bootstrap of the ensemble mean. It covers neither run-to-run variability nor
  parameter uncertainty.
- **Three statistical caveats.** (a) The bootstrap resamples countries as if they were exchangeable and independent,
  but arrival days are correlated through shared hubs and neighbours, so the interval probably understates the
  uncertainty even of the quantity it covers. (b) The map and full sets share most of their countries, so agreement on
  both is not two pieces of evidence. (c) Of the four paired 90% Δ-airport intervals below, one excluding 0 is
  compatible with chance. A network-aware (block) bootstrap, and a two-stage seed-and-country interval for the main ρ
  like the one the paired Δ already uses, are open choices (SPEC B.2).
- **Censoring.** A country the simulation never reaches within 450 days counts as day 451 in every row, in-sample and
  held out, and the origin and any excluded country are removed from the set (SPEC §7.4); reached counts are reported
  (`covid.reached`: 175; `h1n1.reached`: 175).

**What is compared, and how that was chosen.** The arrival-order rows compare the simulated **true** first arrival with
the real first **reported** case. SPEC §7.4 records the choice (`SPEC.md` line 2811): "Arrival scores best, so the
arrival-order rows stay on first arrival". That is a choice among arrival, detection and announcement made on in-sample
scores. The like-for-like quantity, announcement, scores almost the same in-sample (responses on, Lax, 20 seeds, map set):

| Row | Display (verbatim) | What it measures |
| --- | --- | --- |
| `observe.covid` | 0.803 · 0.794 · 0.796 (n=170) | ρ of first arrival · detection · announcement, COVID-19 |
| `observe.covid.detection` | 0.794 | ρ of detection, COVID-19 |
| `observe.covid.announcement` | 0.796 | ρ of announcement, COVID-19 |
| `observe.h1n1` | 0.716 · 0.695 · 0.71 (n=128) | ρ of first arrival · detection · announcement, H1N1 |
| `observe.h1n1.detection` | 0.695 | ρ of detection, H1N1 |
| `observe.h1n1.announcement` | 0.71 | ρ of announcement, H1N1 |
| `pathogen.covid.firstReport` | map ρ 0.804 [0.752–0.843] n=170, 57.8% reported · full ρ 0.78 [0.717–0.828] n=197, 54.9% reported | ρ of the official first report, COVID-19-like (responses on, orders Late) |
| `pathogen.h1n1.firstReport` | map ρ 0.762 [0.693–0.818] n=128, 99.2% reported · full ρ 0.777 [0.714–0.825] n=152, 96.4% reported | ρ of the official first report, H1N1-like (responses on, orders Never) |

**Why COVID-19 and H1N1 are dependent (in-sample) validation:** the dense gravity air network was chosen on these two
references (A20; SPEC B.1 item 19), so agreement is partly by construction.

**The zombie values** (`tools/realism-p9-after.json`, re-read under the guard):

| Row | Display (verbatim) | What it measures |
| --- | --- | --- |
| `covid.rho` | 0.798 [0.742–0.839] (n=170) | ρ, COVID-19 map set (target ≥ 0.70) |
| `covid.rhoPerSeed` | 0.7 ± 0.027 | the mean ρ of a single run, over the 40 seeds |
| `covid.full` | 0.778 [0.714–0.827] (n=197) | ρ, COVID-19 full set (target ≥ 0.70) |
| `covid.basePax` | 0.772 [0.712–0.817] | airport-size baseline, map set |
| `covid.baseDist` | 0.361 [0.24–0.47] | distance baseline, map set |
| `h1n1.rho` | 0.712 [0.626–0.782] (n=128) | ρ, H1N1 map set (target ≥ 0.70) |
| `h1n1.rhoPerSeed` | 0.601 ± 0.043 | the mean ρ of a single run, over the 40 seeds |
| `h1n1.full` | 0.734 [0.66–0.796] (n=152) | ρ, H1N1 full set (target ≥ 0.70) |
| `h1n1.basePax` | 0.652 [0.555–0.725] | airport-size baseline, map set |
| `h1n1.baseDist` | 0.376 [0.249–0.494] | distance baseline, map set |

**What a single run shows.** `rhoPerSeed` is the mean of per-seed ρ, each computed over the countries reached in both
that run and the reference, while `basePax` is one ρ over the whole map set (SPEC §7.4): the comparison is unpaired,
and the two country sets can differ. SPEC §7.4 does not say what the "±" is (a standard deviation over the seeds or a
standard error), and package 13 did not read the harness's code, so it is left undefined here [unverified]. A paired per-seed
comparison with the airport-size ranking on the same countries is an open choice (SPEC B.2). With that basis stated,
the mean single-run ρ is below the airport-size baseline for COVID-19
(`covid.rhoPerSeed`: 0.7 ± 0.027 against `covid.basePax`: 0.772 [0.712–0.817]) and for H1N1 (`h1n1.rhoPerSeed`: 0.601 ± 0.043 against `h1n1.basePax`: 0.652 [0.555–0.725]),
and for H1N1 it is also below the 0.70 target, which passes only as an ensemble mean. So the arrival order of the one run
an exercise shows is no better evidence than ranking countries by the size of their airports; the reading is "no better
evidence than", never "worse than". The same sentence is in section 0 and in the facilitator guide's limits.

**The honest sentence on the airport-size baseline.** For the zombie instrument no paired comparison with the
airport-size baseline is computed in-sample, so the model is not shown to beat this baseline, nor the baseline the model,
and arrival order largely reflects hub size (L11's wording; `docs/package-11-plan.md`, lines 814–824). **For pathogen mode a
paired comparison exists in-sample:** each of the following carries "Δ airport" with its 90% paired-bootstrap interval
(`pgPairBoot`, A35):

| Row | Display (verbatim) | Δ airport interval includes 0? |
| --- | --- | --- |
| `pathogen.covid.map` | ρ 0.797 [0.738–0.838] n=170 · distance 0.361 · airport size 0.772 · Δ airport +0.025 [-0.006, +0.055] | yes |
| `pathogen.covid.full` | ρ 0.778 [0.713–0.828] n=197 · distance 0.378 · airport size 0.745 · Δ airport +0.033 [+0.004, +0.062] | no (the only one of the four) |
| `pathogen.h1n1.map` | ρ 0.712 [0.625–0.781] n=128 · distance 0.376 · airport size 0.652 · Δ airport +0.059 [-0.016, +0.136] | yes |
| `pathogen.h1n1.full` | ρ 0.737 [0.663–0.796] n=152 · distance 0.249 · airport size 0.689 · Δ airport +0.048 [-0.011, +0.103] | yes |

No inference is drawn beyond these intervals.

**The page's own sentence over-reads.** The page's guide prints that the model "beats the naive rule" whenever the
point estimate of `covid.rho` exceeds that of `covid.basePax` (SPEC §5.8, `SPEC.md` line 2239), with no paired comparison
behind it. The page is frozen in package 13, so this is recorded as a known limit and an open choice (plan section 11).

**What the disease adds, in-sample:** arrival order on this network barely depends on the disease (section 9.4):

| Row | Display (verbatim) | Reading |
| --- | --- | --- |
| `pathogen.covid.deltaZombie` | map -0.001 [-0.022, +0.018] no measurable change · full +0 [-0.018, +0.017] no measurable change | each interval includes 0 |
| `pathogen.h1n1.deltaZombie` | map +0 [-0.028, +0.029] no measurable change · full +0.003 [-0.021, +0.026] no measurable change | each interval includes 0 |
| `pathogen.covid.originSkill` | map +0.016 (ρ 0.797 − median 0.781 of 5: BRA 0.757 · IND 0.781 · NGA 0.74 · DEU 0.784 · JPN 0.791) · full +0.018 (ρ 0.778 − median 0.761 of 5: BRA 0.738 · IND 0.761 · NGA 0.736 · DEU 0.782 · JPN 0.768) | true origin against the median of five wrong origins |
| `pathogen.h1n1.originSkill` | map +0.146 (ρ 0.712 − median 0.566 of 5: BRA 0.682 · IND 0.49 · NGA 0.566 · DEU 0.562 · JPN 0.598) · full +0.118 (ρ 0.737 − median 0.619 of 5: BRA 0.717 · IND 0.568 · NGA 0.619 · DEU 0.611 · JPN 0.651) | true origin against the median of five wrong origins |

**A within-data hold-out, kept apart.** `regions.holdout` and `regions.holdoutDetail` are in-sample rows: a hold-out inside
the regions data (how long the last region holds out), set by the walking speed, which is calibrated, not measured or
validated (SPEC §2.3; SPEC B.1 item 1). They are classed separately and are not the held-out validation of section 9.5.
`regions.holdout`: 125.0 (n 35; 21 ≥ 120; last never overrun, counted as day 730: 7: IND ×2 SAU ×5; all overrun: 120.0 (n 28); censored 6: KAZ ×5 USA; no overrun 19: AUS ×5 CAN ×5 RUS ×5 USA ×4).

**Pathogen in-sample rows** (`tools/realism-p11-pathogen.json`, 16 rows; A35), with their class:

| Row | Display (verbatim) | Class | Pre-registered expectation and verdict (A35) |
| --- | --- | --- | --- |
| `pathogen.covid.ni` | map -0.022 · full -0.018 | dependent external validation | ≥ −0.05 on both sets: PASS (near the limit) |
| `pathogen.h1n1.ni` | map -0.028 · full -0.021 | dependent external validation | ≥ −0.05 on both sets: PASS (near the limit) |
| `pathogen.covid.rho70` | map 0.797 · full 0.778 | dependent external validation | ρ ≥ 0.70 on both sets: PASS |
| `pathogen.h1n1.rho70` | map 0.712 · full 0.737 | dependent external validation | ρ ≥ 0.70 on both sets: PASS (near the limit; SPEC B.1 item 78) |
| `pathogen.covid.timing` | map +0.6 d · span ratio 1.56 (29.7 d / 19 d) · full +0.8 d · span ratio 1.58 (31.5 d / 20 d) | dependent external validation | negative medians expected: **not as expected** |
| `pathogen.h1n1.timing` | map -53.4 d · span ratio 0.31 (13.4 d / 42.8 d) · full -54.6 d · span ratio 0.34 (14.7 d / 43 d) | dependent external validation | negative, more so than COVID-19: as expected |

Every pathogen arrival row (map, full, `deltaZombie`, origin skill, timing, first report, and the pass line) is
dependent external validation, like the zombie arrival rows. The non-inferiority line (J23) holds, 4 of 4, with its own pass count, so the zombie count of 34 is unchanged.

**The natural-history and reporting rows** (package 11's L5; report only; predictions registered in the plan before the
measurement; values from A35's table and `tools/p11-design-check.json`'s report rows, which carry no display):

| Quantity | Row | Comparator | Prediction | Result (A35) | Class |
| --- | --- | --- | --- | --- | --- |
| COVID-19-like doubling | `pathogen.nh.covidDoubling` | Li et al. 2020: 7.4 days | 5.42 days (faster: exponential stages) | 5.43 days; as predicted | verification (of derive() and the kernel); against the literature, a gap |
| subclinical relative infectiousness | `pathogen.nh.covidSubclin` | Buitrago-Garcia et al. 2020: 0.35 | 0.386 | 0.386; as predicted | verification (of derive() and the kernel); against the literature, a gap |
| H1N1-like attack rate | `pathogen.nh.h1n1Attack` | Van Kerkhove et al. 2013: 24% (20–27%) | about 50–58% | 39.6% (39.5–39.8%); **outside the prediction** | dependent external validation |
| COVID-19-like onset to admission | `pathogen.nh.covidOnsetToH` | about a week in the literature | 4.1 days (earlier) | 4.107 days; as predicted | verification (of derive() and the kernel); against the literature, a gap |
| H1N1-like stages | `pathogen.nh.h1n1Stages` | Lessler et al. 2009's generation time; onset to admission | D 0.85 days; isolation at most 0.24 | 0.850 days; 0.239; as predicted (a known limit) | verification (of derive() and the kernel); against the literature, a gap |
| H1N1-like hospital fatality | `pathogen.nh.h1n1HospFatality` | Louie et al. 2009: about 11% | 0.49%: fails | 0.494%; fails, as predicted | verification (of derive() and the kernel); against the literature, a gap |
| COVID-19-like infections per reported case | `pathogen.rep.covidCases` | Bergeri et al. 2022 (the observer's own anchor) | within 1.8–176.7 | 8.4 · 6.0 · 9.2 · 2.9; as predicted | design-expectation check (consistency with the observer's own anchors) |
| COVID-19-like deaths per reported death | `pathogen.rep.covidDeaths` | Msemburi et al. 2023 (the observer's own anchor) | within 1–10 | 4.4 · 2.4 · 5.2 · 1.4; as predicted | design-expectation check (consistency with the observer's own anchors) |
| H1N1-like US infections per reported case | `pathogen.rep.h1n1Us` | Reed et al. 2009: 79 (47–148) | fails | 2.02–2.08; fails, as predicted | dependent external validation |
| H1N1-like deaths per reported death | `pathogen.rep.h1n1Deaths` | Dawood et al. 2012 (about 15×), Simonsen et al. 2013 (about 10×) | fails | 2.48–2.51 worldwide; fails, as predicted | dependent external validation |
| imported cases caught | `pathogen.rep.importCheck` | Gostic et al. 2020 (as recalled, not re-read) | below one half per arrival | at most 0.24 per arrival after the global alert; no verdict (the comparator was recalled, not re-read) | design-expectation check |

For the five rows classed verification, the prediction is the model's own analytic value (for the hospital fatality,
derive()'s share of admitted patients who die, IFR/IHR), so a match verifies derive() and the kernel, as package 11's
rows K1 and P11-D3 do; the comparison with the literature is the plausibility finding, and each shows a gap: doubling
5.43 against 7.4 days, subclinical relative infectiousness 0.386 against 0.35, onset to admission 4.1 days against
about a week, the H1N1-like stages' short ill stage (D 0.85 days, isolation at most 0.24 of the ill; SPEC B.1 item
58), and hospital fatality 0.49% against about 11% (an all-age IFR paired with a liberal-admission IHR; SPEC B.1 item
58). None of the five is a test of the model's output against outside outbreak data.

The comparisons with outside data that were not used to set the presets (the attack rate and the H1N1 reporting rows)
are classed as dependent rather than independent external validation, the weaker claim, because the
presets, the observer's anchors and these comparisons were chosen in the same package with the comparisons in view.
**The attack rate's explanation names the `fear` hook:** the H1N1-like attack rate is 39.6% with people's behavioural fear
response and 58.4% with it switched off by a test hook (A35), so a design behaviour with a large effect, not the natural
history alone, brings it towards Van Kerkhove et al. (2013)'s 24%. **The design check** (section 9.2) is a
design-expectation check.

### 9.4 What arrival order can and cannot show

From `docs/package-11-plan.md`, lines 814–824, and the in-sample rows above:
- it barely depends on the disease's tempo, and in-sample `deltaZombie` finds no measurable change between the zombie
  instrument and either disease preset;
- for COVID-19 the origin seems to matter little: the five wrong origins score close to the true origin and to the
  airport-size baseline (`pathogen.covid.originSkill`: map +0.016 (ρ 0.797 − median 0.781 of 5: BRA 0.757 · IND 0.781 · NGA 0.74 · DEU 0.784 · JPN 0.791) · full +0.018 (ρ 0.778 − median 0.761 of 5: BRA 0.738 · IND 0.761 · NGA 0.736 · DEU 0.782 · JPN 0.768); against `covid.basePax`: 0.772 [0.712–0.817]);
- for H1N1 the true origin scores above the median wrong one (`pathogen.h1n1.originSkill`: map +0.146 (ρ 0.712 − median 0.566 of 5: BRA 0.682 · IND 0.49 · NGA 0.566 · DEU 0.562 · JPN 0.598) · full +0.118 (ρ 0.737 − median 0.619 of 5: BRA 0.717 · IND 0.568 · NGA 0.619 · DEU 0.611 · JPN 0.651)).

No interval is computed for origin skill, so these are point differences, described here, not findings. Read that way,
on COVID-19 the instrument tests the network more than the origin or the disease parameters, and on H1N1 the network and
the origin. See also Brockmann and Helbing (2013) on network-driven arrival times, cited from its bibliographic record
only and not read. Package 11's plan also gives
prototype figures for wrong-origin runs on the zombie instrument (`docs/package-11-plan.md`, line 817); they are planning
prototypes, not measured rows, and are not used here.

### 9.5 Held-out (out-of-sample) external validation, and its discipline

**What it is.** The same arrival-order instrument, run against reference data that, under the held-out rule (SPEC §7.5),
no modelling choice was based on, with the qualifications below: the
international spread of SARS in 2003 and of mpox in 2022 [unverified], from fixed origins and months, with pre-registered references built by
`tools/heldout-refs.mjs` whose dates are not in SPEC (SPEC §7.5). Package 11 added pathogen held-out rows with the SARS-like and Mpox-like
presets. Every held-out row id is listed in SPEC §7.5: six zombie rows (the `heldout.*` ids, SPEC §7.8 item 3) and
package 11's 31 pathogen held-out rows (A35). This document does not reproduce the id list (section 9.6 and the list of
unverified items). **This is held-out (out-of-sample) external validation, intended as independent in Eddy's sense;
its independence is qualified by** the re-use of the set and the project director's sight of its results, the agents'
exposures that the log records and their general knowledge of where the held-out outbreaks went, the observer's design
anchors, one of which is a reporting event of a held-out outbreak (section 4), and one present-day network standing in
for 2003 and 2022 (all below). This document never calls it simply independent validation.

**The rule** (SPEC §7.5; A6): held-out rows are never targets; no constant, data value, list entry, mechanism or variant
is to be picked, adjusted, kept or removed for what it does to them; the harness computes them only when asked by flag,
and the tools that tune or pick run under the guard, which keeps those files closed to them; they are
labelled "HELD-OUT (report only)", outside every pass count; reported at every measurement, good or bad, in the README;
computed only after the data are frozen; measured once per package, a package whose engine results may not change
printing only "identical" or "different" per row. **Package 11's protocol** H1–H11 and EF-18 (SPEC §7.5; A35) adds,
among others: the table first (H3), the guard extended by J25 (H6), synthetic plumbing only for the rows' code (H7),
the freeze before measuring (H8), one logged measurement reported whatever its outcome (H9), no later change in package
11 to anything a held-out row depends on (H10, SPEC §2.14.15) and the README's held-out subsection as a held-out surface (H11). **The held-out interlock**
(`heldOutInterlock` in `tools/realism.mjs`, SPEC §7.5) refuses, before anything is read, any command line that would
compute held-out rows without the one authorisation of package 11's measurement. It covers command lines only: the
in-process API (`runRealism`, `runLadder`, `loadHeldOut`) is not interlocked, because the standing test-suite checks
call it in memory (SPEC §7.5).

**Fixed choices** (SPEC §7.5; A7): the origins, start months, strain, seeds, sets and filters are fixed and stay fixed;
the instrument origin rule was pre-registered before any held-out measurement on that engine (A7).

**The log** (SPEC §7.5; A6): every computation or read of a held-out score is logged in both held-out references'
`exposures`, by a script that prints nothing else; entries 47 to 50 (A35), package 12's entries (A36) and package 13's
planning entries continue it.

**Measured once per data freeze, then once after a freeze.** Zombie held-out rows were computed at every data freeze. The
files that store them (SPEC §0.3; A6; `docs/package-13-plan.md`, "Words used throughout") are seven:
`tools/realism-v4-full.json` and `tools/realism-v5.json` (package 3), `tools/realism-v6.json` and `tools/heldout-ladder.json`
(package 4; the ladder computes them on three stages), `tools/realism-v7.json` (package 5; A21's harness entry records each held-out row identical to `tools/realism-v6.json`'s),
`tools/realism-v8.json` (package 9, identical to v7's, A32) and `tools/realism-v9.json` (package 11, identical to v8's,
A35): seven files, holding at least nine recorded computations, since the ladder file holds three stages. Package 3's
design prototype also printed held-out rows in 12 of its 35 logged results (A6); SPEC §7.5 mentions repeats of the
package-3 and package-4 measurements that the A-records do not count; and every `npm test` run computes 2-seed zombie
held-out rows in memory, unprinted, under the standing exposure entry "Test suite (npm test)" (SPEC §7.5). Nine is
therefore a lower bound [unverified]. Each
of the first four was on a changed model; each result was published in the README, where the project's director saw it
before directing the next package, so later versions were designed after earlier held-out results existed. The set is a
test set reported repeatedly, not a single untouched one, even though no agent tuned on it. **Package 11's measurement**
(`tools/realism-v9.json`, `7d890c4`, 22:11–22:17 UTC on 2026-10-17) ran once, after the freeze (`6ae68e6`) and through the
frozen wrapper's interlock; the zombie rows were "identical" to v8's, and the 31 pathogen held-out rows were written
unread (A35; `docs/package-11-plan.md`, lines 1320–1348).

**Package 11's pre-registered expectations** (`docs/package-11-plan.md`, section 5.9, lines 1350–1356; "pre-registered" as
qualified at the top of this document), verbatim where this package's reading rule lets them be printed:

> - Each pathogen held-out row's `deltaZombie` interval includes 0: arrival order follows the network more than the
>   disease (§2.8).

> These are expectations, not targets; the README states them beside the results.

(The "§2.8" in the quotation is package 11's plan section 2.8, not SPEC's.) The other expectations, between these lines
(lines 1353–1355), name a held-out preset and are not printed by this package's strict reading rule; they are in the plan.
**The operational readings** (what "includes 0", "the weakest" and "fails" mean, and "report only" for rows with no
expectation, with a mechanical comparison labelled as not a verdict) were fixed before the README subsection was written
(A35, H11); they are in A35 and beside the results in the README.

**The honesty qualifications, stated in full:**
- A6: package 3's design prototype printed held-out rows in 12 of its 35 logged results while mechanisms were still
  changing, and nothing was chosen on them. "Never used to tune" therefore needs that qualification.
- The repeated measurement above.
- Agents carry general knowledge of where the held-out outbreaks went (`docs/package-11-plan.md`, lines 796–798).
- SPEC §2.13's evidence table includes a reporting event of one held-out outbreak, so that outbreak's held-out reporting
  row is not independent of the observer's design anchors (section 4).
- The Δρ sub-rows of package 11's pathogen held-out rows (`deltaZombie`) carry the zombie held-out ρ on their countries,
  an exposure of the zombie rows (H9; entry 47).
- **A35's recorded exposures around the measurement**, each without a held-out value: among them, the README writer's
  verifier first printed counts of verdict phrases, from which the verdicts can be partly inferred (removed); before the
  held-out reporting row's threshold was fixed, the writer had read a trainer's approximate observation of reporting in
  a run of one held-out preset (the threshold sits far from it and from the predicted band; logged); and after the
  measurement, trainer agents and their skeptics ran both held-out presets for the page's wording (A35's step 9 and
  held-out handling records, cited by name, never by figure).
- The held-out preset surfaces were shown to agents before the measurement (selected in the page, never started) and run
  after it (A35).
- One present-day air network stands in for 2003 and 2022 alike (SPEC §5.8 item 9).
- The SARS-like preset's totals are partly a model artefact (severity acts on transmission; its final size overshoots on
  one pool), found only after the measurement (section 7; SPEC B.1 item 63).
- **No verification row covers the held-out presets** (section 9.1): no row K or M of package 11 and no design-check run
  ran either of them, and the held-out rows of one outbreak were computed on the preset whose totals are partly a model
  artefact (section 10, limit 10). This is a limit of method; it implies no held-out value or verdict.
- No held-out value and no verdict is given in this document.

**What the pointer cannot vouch for.** No package 13 reviewer assessed the held-out results, how they are interpreted, or
whether this section agrees with the README's protected results text. That text may still carry the stale airport-baseline
claim that package 13 corrected in SPEC B.1 item 19 (plan section 0, L11). The A-records this document could read do not
name the package that last reviewed the README's protected zombie results text: not recorded. This document points
readers to text it cannot vouch for.

**The results** (pointer only, L9 (a)):

| Rows | Count | What they measure | Pre-registered expectation | Result |
| --- | --- | --- | --- | --- |
| Zombie held-out rows (SPEC §7.5) | 6 | arrival order of the zombie instrument against the held-out references | none beyond SPEC §7.5's rule | README (protected), reported good or bad |
| Pathogen held-out rows (SPEC §7.5, A35) | 31 | arrival order with the SARS-like and Mpox-like presets, their `deltaZombie`, origin skill and timing sub-rows | `docs/package-11-plan.md`, section 5.9 | README (protected), reported good or bad |

The held-out results are in `README.md`: the zombie rows in the realism results between "Test it" and "Publish it"
([Test it](../README.md#test-it)), and the pathogen rows in the held-out results subsection of "Pathogen mode (package
11)" ([Pathogen mode (package 11)](../README.md#pathogen-mode-package-11)). They are not repeated here (section 9.6).

### 9.6 Why this document carries no held-out value

The project keeps its held-out results in one place, the README (package 11 wrote its pathogen results there by a script
that prints nothing, H11), and no agent of package 13 reads them; the author reads them at the end review. Repeating them here would make this document a held-out surface: the agents who wrote
and reviewed it could no longer read it, and every later reader would be exposed, which would weaken the next held-out
measurement. So this document states the method, the rules, the expectations, the exposures and the limits in full, and
points to where the numbers are. A copy with the values inserted could be made by script at publication, if the author
decides (an open choice, plan section 11.2).

### 9.7 What has not been validated or done

- **Predictive (prospective) validation:** none.
- **Cross validity** (comparison with another model): none.
- **Face validity by outside experts:** none; no human expert has judged the model (section 9.2; the external review
  brief in `docs/methods-review.md` is an open choice, SPEC B.2).
- **Epidemic curves:** none, by design (the virus is fictional, and the disease presets are illustrative).
- **Sensitivity and uncertainty** beyond seeds, lever checks (SPEC §2.12) and calibration ladders: no global sensitivity
  or uncertainty analysis.
- **Many design constants**, and the size of every intervention's effect.
- **The structural assumptions** of section 3.1.
- **Exercise mode with trainers.**
- **The temporal mismatch** between data vintages and scenario years (section 2).

### 9.8 Post-hoc changes and failures, disclosed

- **A1:** the regions' timing target moved to the added delay after the pre-registered slope failed (4.2 and 9.5 days per
  tenfold area, against 15).
- **A2:** the surveillance check was re-based on the §7 set after it failed.
- **A5:** `REG_LOCK` was re-calibrated (0.5 → 0.6) after the survivor tail failed.
- **A9:** second waves in play, an approved target, were not reached (`src/sim.js:281` (`second waves in play`)):
  "every knob that made troughs broke a band or the tail target" (A9), and the `waves.pooled` and `waves.split` rows are
  report only, by decision.
- **Realism package 1:** an islands expectation of SPEC §7.1's unit tests (then test 6, in `test/sim.test.mjs`) was
  redefined: New Zealand used to count if it was reached at any point in the run, and now counts only if it is reached
  by day 180, a change made when the dense air network replaced the top-24 network, which never flew there
  (`src/sim.js:369` (`islands (test 6)`)).
- **A15:** the survivor check was re-based on 72 seeds (chosen before any engine change, A15).
- **A20:** the dense gravity air network ("allMin1") was chosen on the COVID-19 and H1N1 references: model selection on
  the data that section 9.3 then uses for dependent validation.
- **A27:** in the observer, `D_POW` was changed from 1.5 to 1 and `RAMP0_D` was added after a prototype check of the
  death gaps against the 2.74 anchor, before any harness measurement.
- **Package 9** shipped two failing targets (`borders.korPrk`, `borders.indChn`), accepted by the author in package 9's
  plan, after a critic's measurement on the planned engine showed both failing, and before the package's own measurement
  (A32).
- **Package 11** (A35): M1 (Fraser's ordering) fails as worded with a correct kernel and holds with tracing saturated;
  three design-check bands were missed (DC-1, DC-5, DC-6); `pathogen.nh.h1n1Attack` fell outside its prediction; the
  predicted failures (`pathogen.nh.h1n1HospFatality`, `pathogen.rep.h1n1Us`, `pathogen.rep.h1n1Deaths`) failed; the
  refusal in `PATHOGEN.check` was widened after the table commit (no preset's feasibility changed); and the four item 8
  exemptions were added after the spec gate G9 failed, on the author's own instruction of 2026-10-19.
- **The SARS-like overshoot:** severity acting on transmission makes the SARS-like preset overshoot the final-size
  relation by about 5–6 points on one pool, found at package 11's final review, after the held-out measurement (A35,
  final-review defect (1); SPEC B.1 item 63; section 7).
- **Missed time budgets and a post-hoc move**, each from the A-records:
  - package 11's P11-perf failed on time in `npm test`'s parallel phase and was then moved to `npm run test:perf`, a
    change made after a failure (A35, the acceptance's first stop; its limits unchanged);
  - package 11's `npm test` parallel phase took +78.6 s against a +20 s budget, about 1.8 times the plan commit's; the
    one optimisation tried was slower and was reverted (A35, the acceptance's second stop; SPEC B.1 item 87; B.2 item 48);
  - package 11's acceptance ran on a machine that was not quiet by SPEC §7.7's rule (a 1-minute load of 2.6–11.5 at the
    runs' starts, A35);
  - package 12's `test/readiness.test.mjs` took 5.70–6.40 s alone against its 5 s budget (5.865–5.950 s at acceptance),
    and the budget was left unchanged for the author (A36; SPEC B.1 item 114).
- **Test procedures changed after a failure** (each recorded "After a failure: yes"): A22 (spec-check item 8's
  exemptions), A24 (the identity suite's V8 flag, after P5-1 failed under heavy parallel load) and A30 (P6-12 run alone;
  the end card's domain read once settled).
- **A frozen erratum:** the `src/sim.js` header record gives DC-2's first two attack rates as "15.3% · 0.35%"
  (`src/sim.js:465` (`15.3%`)), against the design-check file's 15.2% · 0.34%; A35 records the misrounding, and the engine
  is frozen under H10.

---

## 10. Limitations

**Sources.** SPEC B.1 items 1–114, by reference and in full (package 10's items 21–46, package 11's 47–87, package 12's
88–114), and package 12's plan section 11 (`docs/package-12-plan.md`, lines 1729–1759). Items whose text this package's
reading rules withhold are cited by number only: SPEC B.1 items 19, 51, 55, 84, 99, 108 and 109.

**The eleven limits a reader must know first** (also in section 0):
1. **Fictional virus and illustrative presets: a run is not a forecast.** Every disease run is a training scenario,
   not a forecast (SPEC B.1 items 47 and 66).
2. **Estimated, unsourced country attributes and airports, and govIndex standing in for transparency.** The 177
   geometry rows of `data/countries.json` and 359 of the 383 airports have no per-row source (section 2; SPEC §4.3), and government
   effectiveness stands in for honesty (SPEC B.1 item 17). Before the tool is used with audiences from named countries,
   an audit or re-sourcing of the 177 countries' govIndex and healthIndex is an open choice (plan section 11.2).
3. **In-sample, arrival order mostly tests the network and the origin, not the disease (whether this holds on the
   held-out rows is not assessed in this document), and in-sample agreement is partly by construction; the arrival order
   of a single run, which is what an exercise shows, is no better evidence than a ranking by airport size** (an unpaired
   comparison; sections 9.3 and 9.4).
4. **Calibration targets are design choices, many constants are design values, the structural assumptions are simple
   (section 3.1), and there is no sensitivity analysis** (sections 3.5, 3.6, 9.7).
5. **The size of every intervention's effect is a design value, and each counterfactual is one run:** simulated
   outcomes are not evidence for or against any measure (section 6). In disease mode much of the response effect sits
   before any order (SPEC B.1 item 59), so an order's effect in a counterfactual, in either direction, is not evidence.
   The page's five-pair check of a change (section 8) samples the same model five times and is no evidence either.
6. **The held-out set has been measured at every data freeze (and once after package 11's freeze); its results are in
   the README, not here; and no package 13 reviewer assessed them** (section 9.5).
7. **Exercise mode has not been evaluated with real trainers or participants** (section 6).
8. **Everything was built and reviewed by AI agents of the same system, with no external review** (section 11).
9. **The reporting model (official figures) is anchored on COVID-19, Ebola, cholera and death registration and is not
   disease-specific:** with the H1N1-like preset, official figures are far more complete than they were in 2009 (section
   4; SPEC B.1 item 54).
10. **The two held-out presets have no verification row (section 9.1), and the SARS-like preset's totals are partly a
    model artefact:** its final size overshoots the final-size relation on
    one pool, found after the held-out measurement (section 7; SPEC B.1 item 63).
11. **Arrival order is scored by rank only, and the simulated arrival tempo is not reproduced:** in-sample, the
    interquartile span of the simulated first arrivals is 1.56 times the real one for the COVID-19-like preset and 0.31
    times for the H1N1-like (`pathogen.covid.timing` and `pathogen.h1n1.timing`, section 9.3). The tempo is not caused
    by the model's official figures; its causes are not analysed (section 4; SPEC B.1 items 49 and 58).

**Also:**
- **Structural assumptions:** homogeneous mixing in each pool; no age, household or contact structure; no
  overdispersion; an Erlang-2 incubation in zombie mode; one present-day network; only infected people travel (no
  susceptible travel, return trips or commuting; whole travellers from E2 first; flight time added to the incubation
  clock; SPEC B.1 items 20 and 53); a zombie strain's R0 at invasion is defined per pool and month but reported nowhere,
  and no early growth is stated for the strains (section 3.1).
- **The validation scope:** the only external validation is arrival order: dependent (COVID-19 and H1N1, in zombie and
  pathogen mode) and held-out (with the qualifications of section 9.5). It compares the true simulated arrival with the
  real first reported case, a choice made on in-sample scores; its interval covers neither run-to-run nor parameter
  uncertainty, and it treats countries as independent although hubs and neighbours tie their arrival days together;
  the map and full sets share most countries, so agreement on both is not two pieces of evidence; the zombie instrument
  has no paired comparison with the airport-size baseline, and pathogen mode's has one whose COVID-19 map and both H1N1
  intervals include 0 (one of four excluding 0 is compatible with chance). The configuration validated (the custom
  COVID-like zombie strain `EPI_STRAIN`, responses off, Lax, 20 bitten; SPEC §7.4) differs from what an exercise runs
  (a preset, responses on, the room's travel policy); only the `observe.*` rows (responses on, Lax) and the pathogen
  `firstReport` rows come close. The real first-reported-case dates partly reflect each country's surveillance and
  reporting capacity, which correlates with hub size and income, so the real order, the model's ρ and the airport-size
  baseline's ρ may share a detection component. No predictive validation, no cross validity and no face validity by
  outside experts.
- **The page's guide sentence on the airport-size rule over-reads** (section 9.3; SPEC §5.8): the page is frozen in
  package 13.
- **The disease presets:** no age structure, prior immunity, hospital capacity or seasonality (SPEC B.1 item 48), so
  the H1N1-like preset over-infects in-sample (attack rate 39.6% with people's fear response and 58.4% without, against
  serology's 24%; section 9.3), and estimands taken from one setting or age band are applied to every country's whole population (section 7); faster
  early growth than the sources' (item 49); Fraser's ordering holds only with tracing saturated (item 50); one clearing
  rule for every disease (item 62); hospital figures are the model's occupancy and admitted patients pass nothing on
  (item 64); assumptions and two unverified values (item 65); the mpox-like G and θ mismatch (item 56); the world-falls
  rule can stop an extreme custom disease (item 68); the official figures are the same for every disease (item 54).
- **Reproducibility records:** no results file records its Node.js and V8 versions (section 8); package 13 re-computed
  no results file and, of the reproduction commands, ran only `npm test` (with spec-check and its own test) as its gate
  and acceptance checks (A37).
- **Data provenance:** the 177 geometry rows' attributes are estimates without per-row sources; 359 of 383 airports
  have no per-row source and predate version control, so their freedom from OpenFlights-derived material cannot be shown
  in the repository (SPEC §4.3); the map file's conversion source and Natural Earth version are not recorded (plan
  section 11.1).
- **Data vintages:** one present-day network, data from the 2020 to 2025 releases, and climate normals for 1991–2020.
- **The air network is a gravity construction, not observed traffic:** it has never been compared with route-level
  traffic data; SPEC §4.3 records a check against OpenFlights' route list of which no method or script survives (whether
  any figure from it survives in protected or frozen text cannot be checked), so the only check whose method and result
  are recorded is the in-sample arrival order it was chosen on (section 2; A20). `NOTICE.md` section 5's limitation note says what this means for the ODbL offer.
- **The review:** internal, by agents of the same system; it did not cover the held-out results, and no agent saw the
  page in use (section 11).
- **Training:** exercise mode, the facilitator guide and the handouts are untested with trainers or participants; every
  output and document is in English only (SPEC B.1 item 88).
- **Text package 13 could not correct** (each recorded for the author): protected README text, which may repeat SPEC B.1
  item 19's old airport-baseline claim; the comment in `tools/heldout-guard.mjs` that names `tools/realism-v5.json`
  (`tools/heldout-guard.mjs:54` (`realism-v5`)), a frozen instrument; the `src/sim.js` header's martial-law day for
  Brazil (`src/sim.js:439` (`report of day 23`): "orders martial law on day 27 on its report of day 23", against the
  README's "orders martial law on day 24, on its report of day 23, in force from day 27", README line 660); the header
  record's DC-2 attack rates (`src/sim.js:465` (`15.3%`); section 9.8); and the README's "Fog of war" section, which
  calls package 6's evidence reviewer independent (README line 610), though it was an internal Claude agent (section 4).
- **Every finding that the review records as a limit** is added to this section and to SPEC B.1 (section 11;
  `docs/methods-review.md`).

---

## 11. How this was made, and its review

**AI disclosure** (plan section 0, L3). The code, the data estimates, the specification, this document and every
internal review were produced by Claude agents (Anthropic's AI system) directed by the author. No external review has
taken place, and none of the internal reviews is independent. Whether any other party holds rights in the work, and the copyright status of AI-generated
material, are questions for the author (plan section 0, L3; `NOTICE.md`).

**Pre-registered plans** ("pre-registered" as qualified at the top of this document): every package since package 6 was
built from a plan committed before its code (`docs/package-6-plan.md` to `docs/package-13-plan.md`), and earlier
packages' designs are in `SPEC-HISTORY.md`. Since 2026-10-15 the agents have worked under the author's delegation (A34),
and the author's own decisions are recorded as such: the four item 8 exemptions of 2026-10-19 (A35) and the decision of
2026-10-18 to drop Arabic and French for now (A36), and the release and licence decisions of 2026-10-23 (A38).

**The review record** (`docs/methods-review.md`; plan section 3; L12): internal review by Claude agents briefed to take
the perspective of an epidemic modeller (R-M) and of a public-health trainer (R-TR), with citation (R-C), licence (R-LX)
and held-out (R-H) checkers. It is labelled "internal review by Claude agents; not independent; not external peer
review". Every finding is fixed in the documents, recorded as a known limit, recorded as an open choice, or declined with
a reason, and the record ends with a brief for a human external review, which is an open choice for the author.

**Its limits:**
- Every reviewer is the same AI system as the writers, working under the same project rules and framing, so blind spots
  are likely shared.
- The reviewers did not see the held-out results, by design. That is also a limit on the review: no reviewer assessed
  the held-out results, their interpretation, or whether section 9.5 agrees with the README's protected text.
- **The page was never seen in package 13.** The trainer review was of text only, and no agent opened the page (a built
  page is a held-out file for this package), so the facilitator guide has no screenshots and no walk-through informed it.
- The held-out validation is described as "held-out (out-of-sample) external validation, intended as independent in
  Eddy's sense", with its qualifications, never as independent validation without them (section 9.5).

---

## Appendix A. ODD cross-reference and TRACE map

**ODD** (the Overview, Design concepts and Details protocol, second update: Grimm et al. 2020). The element names were
checked against the protocol (https://www.jasss.org/23/2/7.html) by the internal citation checker on 2026-10-22:

| ODD element | Where it is answered |
| --- | --- |
| Purpose and patterns | section 1 (intended use); section 3.1 (purpose); section 9.3 (the patterns compared: arrival order, the calibration bands) |
| Entities, state variables and scales | section 3.2; section 2 (nodes, regions, edges); SPEC §2.1; one day with 4–24 sub-steps (SPEC §2.7.1); the world map's countries and 273 regions |
| Process overview and scheduling | section 3.3; SPEC §2.5 |
| Design concepts: basic principles | section 3.1 (metapopulation compartment model on a gravity air network) |
| Design concepts: emergence | arrival order, collapses and falls emerge from coupled pools (SPEC §2.9, §2.10); second waves are rare, an approved target that was not reached (A9: 2 in 8,266 country-epidemics after package 3; 72 in 1,565 split-country epidemics after package 4, almost all Sprinter), as the guide's list says ("so few second waves", SPEC §5.8 item 9) |
| Design concepts: adaptation, objectives, learning | governments follow fixed rules, not objectives (section 5); fighters' learning (SPEC §2.7.5) |
| Design concepts: prediction, sensing | governments act on announcements and on their own lagged, under-counted count (section 5; A32); no agent predicts |
| Design concepts: interaction | travel, border closures, announcements and the global alert couple countries (SPEC §2.6, §2.8) |
| Design concepts: stochasticity | seeded streams, discrete and continuous modes (SPEC §2.7.2, §2.11; section 8) |
| Design concepts: collectives | countries, regions and the world; cells and teams in exercise mode (section 6) |
| Design concepts: observation | the official figures observer (section 4); the harness's rows (section 9) |
| Initialisation | section 2, "Initialisation"; SPEC §1.2, §3.6 |
| Input data | section 2; SPEC §4.3; `NOTICE.md` |
| Submodels | sections 3.4, 4, 5 and 7 |

**TRACE** (Grimm et al. 2014): where SPEC, the plans and the A-records document each element (the element names
[unverified]; unverified item 4):

| TRACE element | Where it is documented |
| --- | --- |
| Problem formulation | SPEC §1.1; A34 (the intended use); `docs/package-10-plan.md` (the concept note's tabletop) |
| Model description | SPEC §2 and §2.14; sections 2–7 of this document |
| Data evaluation | SPEC §4.3 and §4.4 (sources, pipelines, checks); SPEC §2.13's evidence table; package 11's literature table and R-E's verification (A35) |
| Conceptual model evaluation | the design reviews recorded in `SPEC-HISTORY.md` and the package plans' critics' amendments (A20, A34, A35, A36); the guide's "deliberately unrealistic" list (SPEC §5.8) |
| Implementation verification | SPEC §7.1–§7.3 and §7.6 (unit tests, identity suites, smoke); section 9.1 |
| Model output verification | SPEC §7.4 (the harness, near-limit flags), §2.12 (calibration report); sections 3.6 and 9.2 |
| Model analysis | the lever checks of SPEC §2.12 and the calibration ladders (A5); no global sensitivity analysis (section 9.7) |
| Model output corroboration | section 9.3 (in-sample external validation) and section 9.5 (held-out, pointer only) |

A STRESS-ABS map (Monks et al. 2019) was optional and is not given.

**Re-implementation depends on SPEC.** Where this document summarises a construction (the land volumes, the domestic
rates, a split country's air allocation), SPEC is the authoritative ODD Details, so an outside re-implementation depends
on SPEC being published with the code; the repository is private, and making it public is the author's decision (not taken at the release of 2026-10-23, A38).

---

## Appendix B. Parameter classification

Every key of `ZSim.CONSTANTS`, `ZOfficial.CONSTANTS`, `ZSim.PARAM_META`, the hidden `ZSim.DEFAULT_PARAMS` hooks, `ZSim.PATHOGEN.CONSTANTS`, `ZSim.PATHOGEN.PARAM_META` and the pathogen-only hidden hooks of `ZSim.PATHOGEN.DEFAULT_PARAMS` (its keys in neither `ZSim.DEFAULT_PARAMS` nor `ZSim.PATHOGEN.PARAM_META`), read from the engine at `56679e3` (never `PATHOGEN.PRESETS`), each with exactly one of section 3.5's five classes and its source. The class comes from SPEC's own words; where SPEC states none, the entry says so and is flagged to the internal reviewer. For a user parameter the value is its default. SPEC §2.13's evidence table was verified by an internal agent (package 6's R-E), and package 11's literature table by package 11's R-E and R-E2, all internal Claude agents, not independently.

**Engine constants (ZSim.CONSTANTS)** (90)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `ALPHA0` | 0.3 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `H_PERM` | 0.6 | design | SPEC §2.3: not tunable ("the others are design values") |
| `OMEGA0` | 0.15 | design | SPEC §2.3: not tunable ("the others are design values") |
| `KAPPA_MAX` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `SIGMA_MAX` | 0.12 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `CAP_COEF` | 0.00002 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `THETA0` | 0.01 | design | SPEC §2.3: not tunable ("the others are design values") |
| `PREP_DAYS` | 20 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `PREP_WEIGHT` | 0.6 | design | SPEC §2.3: not tunable ("the others are design values") |
| `GLOBAL_ALERT_DELAY` | 2 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LAND_E` | 0.002 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LAND_Z` | 0.004 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LINK_Z_MULT` | 0.25 | design | SPEC §2.3: not tunable ("the others are design values") |
| `REFUGEE_MULT` | 3 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LOCK_Z` | 0.00001 | design | SPEC §2.3: not tunable ("the others are design values"); A32: never tuned, kept as a design value |
| `REBUILD_Z` | 0.001 | design | SPEC §2.3: not tunable ("the others are design values") |
| `REBUILD_DAYS` | 30 | design | SPEC §2.3: not tunable ("the others are design values") |
| `DISC_ENTER` | 30 | design | SPEC §2.3: not tunable ("the others are design values") |
| `DISC_EXIT` | 100 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FALL_FRAC` | 0.1 | calibrated | SPEC §2.3: tunable (package 2's joint procedure); A20: 0.01 → 0.10 |
| `WORLD_FELL_HUMANS` | 0.1 | design | SPEC §2.3: not tunable ("the others are design values") |
| `WORLD_FELL_COUNTRIES` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `SCREEN_MEASURED` | 0.35 | design | SPEC §2.3: not tunable ("the others are design values") |
| `SCREEN_AGGRESSIVE` | 0.6 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FLIGHTS_PER_DAY_CAP` | 80 | design | SPEC §2.3: not tunable ("the others are design values") |
| `CLEAR_DAYS` | 14 | design | SPEC §2.3: not tunable ("the others are design values") |
| `AIR_D0_KM` | 300 | design | SPEC §2.3: tunable; no tuning recorded: the gravity network it belongs to was chosen on the COVID and H1N1 references (A20), but A20 names the pair rule and the one-passenger cut, not this offset |
| `AIR_MIN_PER_DAY` | 1 | calibrated | SPEC §2.3: tunable; it drops any air edge carrying less than a single traveller per day, and A20 records that this network choice was made with the in-sample COVID-19 and H1N1 arrival scores in view |
| `FLIGHT_BASE_H` | 3 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `FLIGHT_KMH` | 800 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `TARMAC_BASE` | 0.3 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `TARMAC_HEALTH` | 0.6 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `TARMAC_MAX` | 0.95 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `BORDER_POP_FLOOR` | 15000 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `DENS_FLOOR` | 0.3 | calibrated | SPEC §2.3: tunable, a tail knob; calibrated by an earlier package (SPEC §2.12 step 3) |
| `HIDE_RATE` | 0.1 | design | SPEC §2.3: not tunable ("the others are design values") |
| `HIDE_Z_LO` | 0.001 | design | SPEC §2.3: not tunable ("the others are design values") |
| `HIDE_Z_HI` | 0.01 | design | SPEC §2.3: not tunable ("the others are design values") |
| `HIDE_BASE` | 0.02 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `HIDE_RURAL` | 0.08 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `HIDE_EPS` | 0.03 | calibrated | SPEC §2.3: tunable, a tail knob; calibrated by an earlier package (SPEC §2.12 step 3) |
| `HIDE_SAFE` | 0.0001 | design | SPEC §2.3: not tunable ("the others are design values") |
| `HIDE_OUT` | 0.05 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FEAR_MAX` | 0.3 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records) |
| `FEAR_A50` | 0.0003 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FEAR_RISE` | 7 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FEAR_MEMORY` | 30 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FAT_DAYS` | 120 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FAT_FLOOR` | 0.4 | design | SPEC §2.3: not tunable ("the others are design values") |
| `TRUST_BASE` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FEAR_COLLAPSE` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `FEAR_OVERLAP` | 0 | calibrated | SPEC §2.12 step 3: calibrated by an earlier package, kept 0; A20 |
| `FEAR_AIR` | 0.4 | literature (source value) | SPEC §2.3: traffic to and from Mexico fell about 40% in 2009 (Bajardi et al. 2011) |
| `FEAR_LAND` | 0.4 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LEARN_START` | 0.97 | calibrated | SPEC §2.3: tunable, never below 0.95 (§7 test 6); calibrated by an earlier package (SPEC §2.12 step 3); A20 |
| `LEARN_MAX` | 1.35 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LEARN_SCALE` | 1 | design | SPEC §2.3: not tunable ("the others are design values") |
| `CORDON_LEVEL` | [0, 0.3, 0.6] | design | SPEC §2.3: not tunable ("the others are design values") |
| `CORDON_BETA` | 0.2 | design | SPEC §2.3: not tunable ("the others are design values"); the cordons balance (A20) |
| `CORDON_KAPPA` | 0.6 | design | SPEC §2.3: not tunable ("the others are design values"); the cordons balance (A20) |
| `CORDON_ZOMBIE` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `CLASS_OPEN` | 2 | design | SPEC §2.3: "a judgment call"; A20 |
| `CLASS_RESTRICTED` | 0.3 | design | SPEC §2.3: "a judgment call"; A20 |
| `LEN_REF_KM` | 414 | data | SPEC §2.3: the median border length (from `data/borders.json`) |
| `LEN_MIN` | 0.25 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LEN_MAX` | 3 | design | SPEC §2.3: not tunable ("the others are design values") |
| `ANN_MEAN` | 20 | literature (bracketed) | SPEC §2.3: tunable, not below 10; no tuning recorded; anchor Kluberg et al. 2016 (SPEC §2.13) |
| `LEAK_BASE` | 0.02 | design | SPEC §2.3: not tunable ("the others are design values") |
| `COVERUP_DAYS` | 21 | design | SPEC §2.3: not tunable ("the others are design values") |
| `IMPORT_P` | 0.3 | literature (bracketed) | SPEC §2.3: tunable; no tuning recorded; anchor Niehus et al. 2020 |
| `IMPORT_PRE` | 0.3 | design | SPEC §2.3: not tunable ("the others are design values") |
| `SEA_FERRY_VOL` | 2000 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records); sourced volumes are data and never tuned |
| `SEA_BOAT_VOL` | 200 | design | SPEC §2.3: tunable; no tuning recorded (SPEC §2.12; the A-records); sourced volumes are data and never tuned |
| `SEA_EXODUS` | 10 | design | SPEC §2.3: not tunable ("the others are design values"); SPEC §2.2.4 compares its effect with the 1991 Albanian and 1980 Mariel exoduses (no cited source) |
| `CROWD_MIN` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `CROWD_MAX` | 1.8 | design | SPEC §2.3: not tunable ("the others are design values") |
| `ROT_REF_C` | 15 | design | SPEC §2.3: not tunable ("the others are design values") |
| `ROT_STEP_C` | 10 | design | SPEC §2.3: not tunable ("the others are design values") |
| `ROT_FLOOR_C` | -10 | design | SPEC §2.3: not tunable ("the others are design values") |
| `LOCK_RESP_MULT` | 1.5 | design | SPEC §2.3: not tunable ("the others are design values") |
| `REG_OPEN_E` | 2 | design | SPEC §2.3: tunable 1–2; no tuning recorded (SPEC §2.12; the A-records) |
| `REG_WALK` | 1 | design | SPEC §2.3: not tunable ("the others are design values") |
| `REG_LOCK` | 0.6 | calibrated | SPEC §2.3: tunable 0.3–1; tuned 0.5 → 0.6 (A5) |
| `REG_ROAD_KMH` | 60 | design | SPEC §2.3: not tunable ("the others are design values"); never tuned (SPEC §2.12 step 4) |
| `REG_WALK_KMD` | 23 | calibrated | SPEC §2.3: tunable 15–25; tuned 20 → 23 (A5); bracket: a walking front of 10–25 km a day, the structural reading of Alemi et al. 2015 |
| `REG_DELAY_MAX` | 120 | design | SPEC §2.3: not tunable ("the others are design values"); never tuned (SPEC §2.12 step 4) |
| `REG_AIR_MIX` | 0.25 | design | SPEC §2.3: tunable 0–1; no tuning recorded (SPEC §2.12; the A-records) |
| `REG_AIR_IN_MIX` | 0 | design | SPEC §2.3: not tunable ("the others are design values") |
| `REG_DOM_AIR` | 1 | design | SPEC §2.3: not tunable ("the others are design values"); 1 = the data; never tuned (SPEC §2.12 step 4) |
| `REG_OVERRUN` | 0.5 | design | SPEC §2.3: not tunable ("the others are design values") |

**Observer constants (ZOfficial.CONSTANTS)** (19)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `CADENCE` | 7 | literature (source value) | SPEC §2.13: anchor "cadence" (WHO and CDC data are weekly) |
| `LAG_MIN` | 3 | literature (bracketed) | SPEC §2.13: anchor "case delay" (3.2 to 12 days from onset to report) |
| `LAG_MAX` | 14 | literature (bracketed) | SPEC §2.13: anchor "case delay" |
| `LAG_DEATH` | 7 | literature (bracketed) | SPEC §2.13: anchor "death delay" (none to about 2 weeks) |
| `A_LO` | 0.03 | literature (bracketed) | SPEC §2.13: a design form bracketed "between COVID-19 and Ebola" |
| `A_HI` | 0.75 | literature (bracketed) | SPEC §2.13: a design form bracketed "between COVID-19 and Ebola" |
| `A_POW` | 1.5 | literature (bracketed) | SPEC §2.13: a design form bracketed "between COVID-19 and Ebola" |
| `STEALTH_K` | 0.5 | design | SPEC §2.13: no anchor; class not stated in SPEC (flagged to the internal reviewer) |
| `SURV_POW` | 0.5 | design | SPEC §2.13: no anchor; class not stated in SPEC (flagged to the internal reviewer) |
| `A_CAP` | 0.95 | design | SPEC §2.13: no anchor; class not stated in SPEC (flagged to the internal reviewer) |
| `D_LO` | 0.05 | literature (bracketed) | SPEC §2.13: anchor death registration and COVID-19 deaths |
| `D_HI` | 0.95 | literature (bracketed) | SPEC §2.13: anchor death registration and COVID-19 deaths |
| `D_POW` | 1 | calibrated | SPEC §2.13; A27: 1.5 → 1 after one prototype check of the death gaps against the 2.74 anchor (not under SPEC §2.12's procedure) |
| `RAMP0_C` | 0.3 | literature (bracketed) | SPEC §2.13: anchor "infections missed; case delay" |
| `RAMP0_D` | 0.7 | calibrated | SPEC §2.13; A27: added after the same prototype check against the 2.74 anchor |
| `RAMP_DAYS` | 30 | literature (bracketed) | SPEC §2.13: anchor "infections missed; case delay" |
| `NOISE` | 0.2 | design | SPEC §2.13: no anchor; class not stated in SPEC (flagged to the internal reviewer) |
| `RING` | 32 | design | SPEC §2.13: technical (the truth ring's length) |
| `SALT` | 267501985 | design | SPEC §2.13: technical (the observer's hash salt, 0x0FF1C1A1) |

**User parameters (ZSim.PARAM_META; default values)** (14)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `beta0` | 0.55 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `incubDays` | 1 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `toughness` | 1 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `halfLife` | 120 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `coldTol` | 0.2 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `stealth` | 0.2 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `mobility` | 0.5 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `lethality` | 0.15 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `reanim` | 0.02 | design | SPEC §2.3, §2.4: a strain slider; default the Shambler preset; preset values are never tuned |
| `surveillance` | 1 | design | SPEC §2.3: a response lever, set by the user |
| `military` | 1 | design | SPEC §2.3: a response lever, set by the user |
| `travelPolicy` | 1 | design | SPEC §2.3: a response lever, set by the user |
| `cordons` | 0 | design | SPEC §2.3: a response lever, set by the user |
| `startMonth` | 3 | design | SPEC §2.3: a scenario setting, set by the user |

**Hidden hooks (ZSim.DEFAULT_PARAMS)** (11)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `maxDays` | 730 | design | SPEC §2.3: a hidden hook, never set by the page |
| `substeps` | 0 | design | SPEC §2.3: a hidden hook, never set by the page |
| `travel` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `responses` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `runOn` | false | design | SPEC §2.3: a hidden hook, never set by the page |
| `denial` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `imports` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `sea` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `regions` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `intl` | true | design | SPEC §2.3: a hidden hook, never set by the page |
| `ownFigures` | true | design | SPEC §2.3: a hidden hook, never set by the page |

**Pathogen constants (ZSim.PATHOGEN.CONSTANTS)** (12)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `ORDER_SCALE` | 2.250130901357998 | calibrated | SPEC §2.14.6: fitted analytically, at load, so that the model's own response form reproduces Salje et al. 2020's whole French reduction in R (2.90 → 0.67) at the COVID-19-like preset (tracing taken as saturated, fear below π): a calibration to a literature target, in-sample and circular for the COVID-19 rows |
| `ORDER_CAP` | 0.9 | design | SPEC §2.14.6: a bound on π; class not stated in SPEC (flagged to the internal reviewer) |
| `ISO_DELAY` | 2.7 | literature (source value) | SPEC §2.14.6: Bi et al. 2020 (Shenzhen), 4.6 − 1.9 days, a derived value |
| `ORDER_LEVELS` | [Infinity, 10, 1, 0.1] | design | SPEC §2.14.6: "design values (J8)" |
| `PSI_CFR` | [0.001, 0.005, 0.01, 0.02] | literature (source value) | SPEC §2.14.6: CDC 2007 Pandemic Severity Index bounds |
| `PSI_ORDERS` | [0, 1, 1, 2, 2] | design | SPEC §2.14.6: "a design choice" |
| `ROUTE_PRESELECT` | {contact: 0} | design | SPEC §2.14.6: a close-contact preset pre-selects Never (J8) |
| `LIFT_FRAC` | 0.25 | design | SPEC §2.14.6: "design values (J9)" |
| `LIFT_DAYS` | 21 | design | SPEC §2.14.6: "design values (J9)" |
| `PG_CLEAR_DAYS` | 28 | design | SPEC §2.14.6: "a COVID-derived design value for every disease" (J16) |
| `CONTAINED_FRAC` | 0.01 | design | SPEC §2.14.6: the outcome threshold; class not stated in SPEC (flagged to the internal reviewer) |
| `ANCHOR` | {R_BEFORE: 2.9, R_AFTER: 0.67, GOV: 0.75, HEALTH: 0.85} | literature (source value) | SPEC §2.14.6: `ORDER_SCALE`'s inputs; mixed: R_BEFORE and R_AFTER are Salje et al. 2020's (literature), while GOV and HEALTH are France's ZDATA indices, the project's unsourced estimates (section 2) |

**Pathogen parameters (ZSim.PATHOGEN.PARAM_META; default values)** (15)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `R0` | 2.2 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `incubation` | 5.2 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `generation` | 7.5 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `presym` | 0.44 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `subclinical` | 0.2 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `ifr` | 0.0066 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `ihr` | 0.029 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `onsetDeath` | 17.8 | literature (source value) | SPEC §2.14.2, §2.14.3: default the COVID-19-like preset's value (section 7) |
| `atRisk` | 1 | design | SPEC §2.14.3: default 1, an assumption ("everyone mixes") |
| `surveillance` | 1 | design | SPEC §2.14.2: a response lever, set by the user |
| `military` | 1 | design | SPEC §2.14.2: a response lever, set by the user |
| `travelPolicy` | 1 | design | SPEC §2.14.2: a response lever, set by the user |
| `cordons` | 0 | design | SPEC §2.14.2: a response lever, set by the user |
| `orders` | 2 | design | SPEC §2.14.2: the orders lever; default On the count for a caller that passes none |
| `startMonth` | 3 | design | SPEC §2.14.2: a scenario setting |

**Pathogen-only hidden hooks (ZSim.PATHOGEN.DEFAULT_PARAMS)** (2)

| Key | Value | Class | Source |
| --- | --- | --- | --- |
| `fear` | true | design | SPEC §2.14.2: a hidden test hook (true by default); a design behaviour with a large effect: the H1N1-like attack rate is 39.6% with it and 58.4% without (A35) |
| `model` | "pathogen" | design | SPEC §2.14: the mode switch ("pathogen") |

**Counts per class**

| Group | Keys | data | literature (source value) | literature (bracketed) | calibrated | design |
| --- | --- | --- | --- | --- | --- | --- |
| Engine constants (ZSim.CONSTANTS) | 90 | 1 | 1 | 2 | 8 | 78 |
| Observer constants (ZOfficial.CONSTANTS) | 19 | 0 | 1 | 10 | 2 | 6 |
| User parameters (ZSim.PARAM_META; default values) | 14 | 0 | 0 | 0 | 0 | 14 |
| Hidden hooks (ZSim.DEFAULT_PARAMS) | 11 | 0 | 0 | 0 | 0 | 11 |
| Pathogen constants (ZSim.PATHOGEN.CONSTANTS) | 12 | 0 | 3 | 0 | 1 | 8 |
| Pathogen parameters (ZSim.PATHOGEN.PARAM_META; default values) | 15 | 0 | 8 | 0 | 0 | 7 |
| Pathogen-only hidden hooks (ZSim.PATHOGEN.DEFAULT_PARAMS) | 2 | 0 | 0 | 0 | 0 | 2 |
| All | 163 | 1 | 13 | 12 | 11 | 126 |

---

## Appendix C. EPIFORGE 2020 map: what is not claimed

EPIFORGE 2020 (Pollett et al. 2021) is the reporting guideline for epidemic prediction research; its full title is in
the bibliography. A reader from that field will look for its items, so this map shows where this document answers each
theme of the checklist, or why it does not apply. Zed Atlas is not a forecasting tool: most of the guideline's items
about a prediction target, horizon and real-time use do not apply, and the map says so rather than implying that they
were done. The grouping below follows the checklist's themes, not its item numbers, which were not re-read for this
document [unverified].

| EPIFORGE theme | Applies? | Where, or why not |
| --- | --- | --- |
| Identify the study's type in the title and abstract | partly | this document is a methods description, and the statement at its top says what the tool is not |
| Background, rationale and the research question | yes | section 1 (intended use and audience) |
| The target being predicted, its time horizon, and real-time or retrospective use | no | no target is predicted; the closest analogue is arrival order, scored retrospectively on past outbreaks (sections 9.3, 9.5) |
| Data sources, versions and access | yes | section 2; SPEC §4.3; the data are in the (private) repository |
| Model description, assumptions and parameterisation | yes | sections 3–7; this document's Appendix B |
| Code availability | partly | the repository is private; the code is under the MIT licence (`LICENSE`), adopted by the author on 2026-10-23 (A38), and publication is the author's decision |
| Evaluation methods and metrics | yes | section 9.3 (Spearman ρ, country bootstrap, paired Δ) |
| Uncertainty in the outputs | partly | a country bootstrap only; no run-to-run or parameter uncertainty interval (sections 9.3, 9.7) |
| Comparison with baseline or null models | yes | distance and airport-size baselines (section 9.3) |
| Performance on data not used to build the model | yes, with qualifications | held-out rows, results in the README (section 9.5) |
| Limitations | yes | section 10 |
| Generalisability and intended use of the results | yes | section 1; the results describe arrival order on one present-day network, not any real outbreak |
| Funding, ethics and conflicts of interest | not recorded | the repository records the author and the AI authorship (section 11), not funding or ethics review |

---

## Appendix D. Reproduction commands

Taken from README lines 17–63 (the run instructions at the top of "Test it") and SPEC §7 (with §2.12 and §4.3 where
they hold a command). **Package 13 re-computed no results file. Of these commands it ran only `npm test` and
`node tools/spec-check.mjs`, as its gate and acceptance checks, with its own test (A37); `npm test` ends with
`npm run test:perf`, and its test files run the identity tool in their own configurations, not as the rows below give
it. The other commands listed here were not exercised by package 13.** Paths that
the README writes to a committed results file are given here as a scratch path, so that a reproduction does not change
the record; `--compare` then shows the differences (SPEC §7.4).

| What | Command | Source |
| --- | --- | --- |
| The test suite (protected ranges first, then the parallel phase, then the timing tests). **Computes held-out material in memory:** 2-seed zombie held-out rows, unprinted, under SPEC §7.5's standing "Test suite (npm test)" exposure entry | `npm test` | README line 20; SPEC §7.2, §7.5 |
| The three timing tests alone | `npm run test:perf` | README line 21 |
| The spec completeness check. **Reads held-out material in memory:** `tools/realism-v9.json`, a file that stores held-out rows, as well as `data/pathogens.json` and `SPEC-HISTORY.md` (plan section 8.3) | `node tools/spec-check.mjs` | README line 30; SPEC §7.8 |
| The identity suite against v6 (package 9's option off) | `node tools/identity.mjs --hook ownFigures=false --runs 600 --meta-seed 1` | README line 25; SPEC §7.3 |
| The same with the observer, against v7 | `node tools/identity.mjs --hook ownFigures=false --observer src/official.js --a tools/baseline-v7/sim.js --runs 600 --meta-seed 1` | README line 27; SPEC §7.3 |
| Package 11's identity runs against v8 (repeat with `--meta-seed 2`, and each with `--observer src/official.js`) | `node --no-maglev-escape-analysis tools/identity.mjs --a tools/baseline-v8/sim.js --runs 600 --meta-seed 1` | SPEC §7.3 |
| The calibration report (bands, islands, origin, levers, the survivor tail) | `node --import ./tools/heldout-guard.mjs tools/calibrate.mjs` | SPEC §2.12 |
| The default list of zombie rows (40 seeds), into a scratch file, then compared with the record | `node tools/realism.mjs --json <scratch file>`; then the harness's `--compare` of that file against `tools/realism-p9-after.json` (the exact options are in SPEC §7.4) | SPEC §7.4 (`npm run realism`, `--json`, `--compare` without `--heldout`) |
| The official-figures rows | `node --import ./tools/heldout-guard.mjs tools/realism.mjs --only official --json <scratch>/official.json` | README line 29 (which writes `tools/official-p9.json`); SPEC §7.4 |
| Package 11's in-sample pathogen rows | `node --import ./tools/heldout-guard.mjs tools/realism.mjs --only pathogen --seeds 40 --json <scratch>/pathogen.json` | SPEC §7.4 (C's command, with a scratch path) |
| Package 11's design check | no repository command: it was produced by package 11's builder C with a scratch script under the guard (A35) | A35 |
| The vendored files, and a built offline file's vendored bytes | `node tools/vendor-verify.mjs`; `node tools/vendor-verify.mjs --offline <file>` | SPEC §4.3 |
| The smoke test of a built page (build first). **Opens held-out material:** the build inlines the page's realism results, and the built page carries scores computed from the held-out references (plan section 4.3) | `npm run smoke` | README line 22; SPEC §7.6 |

**Commands that compute held-out rows** are named here and never given as steps:
`node tools/realism.mjs --heldout`, `--only heldout`, `--only pathogenHeldout`, `--heldout --pathogen` and `--ladder`.
Each **computes held-out rows: refused without the authorisation of SPEC §7.5's interlock, and running it is an
exposure** (SPEC §7.5). `node tools/spec-check.mjs --list` reads the history file, which prints held-out rows, so it is an
exposure too (SPEC §7.8). **Anyone who may later measure or review held-out rows** should not run `npm test`, the spec
check or the smoke test either, or should log each run as an exposure (SPEC §7.5).

---

## Appendix E. Glossary

Consistent with the page's English wording (`ZTerms` and `ZExercise` strings) and the README's "Words used here" (README
line 677). There is no glossary file in the repository.

| Term | Meaning |
| --- | --- |
| Official figures | what a government publishes: reported cases, reported dead and reported active cases, late and under-counted (SPEC §2.13) |
| Lag | the days between the data a report covers and its publication: 4–13 days for cases, a week more for deaths (SPEC §2.13) |
| Under-count | the share of true cases or deaths a report does not count (SPEC §2.13) |
| Announced | a government has told the world of its outbreak (SPEC §2.6.2) |
| Denying | a government knows of its outbreak and has not yet announced it (SPEC §2.6.2) |
| Cover-up | the time a government knows of its outbreak and has not announced it: the reveal lists as cover-ups the countries that announced after detecting (SPEC §2.13), and the "Cover-up exposed" inject acts on a country denying now (SPEC §3.9); the engine's news reports a cover-up, as a `coverup` dispatch, only if the delay a government plans before announcing is at least `COVERUP_DAYS` (21) days (SPEC §2.6.2) |
| Own count | a government's count of its outbreak from detection, by the rules of its published figures (SPEC §2.13; A32) |
| Recorded only | an exercise decision logged in the record and the report but not simulated (README line 708) |
| Illustrative scenario | the stamp on every disease-mode surface: "Illustrative scenario: not a forecast" (SPEC §3.9) |
| Cell | the group playing one side on one shared screen; a Country cell plays one government, an International cell a health body with world reach (README lines 679 and 706) |
| Team | a role within a cell (README line 680) |
| Facilitator | the person who runs the session (README line 681) |
| Boundary | the simulated day on which a turn starts (README line 682) |
| Inject | an event the facilitator adds (README line 683) |
| Record | the session in text form, which can be copied, pasted and replayed (README line 684) |
| Truth | the simulation's own state, which the official figures report late, incompletely and sometimes not at all (README line 685) |
| Mapped countries | the 175 inhabited countries drawn as shapes; the 27 small countries are drawn as dots (SPEC §2.2.5) |
| Split country, region | one of the 37 countries divided into 273 sub-national regions, each its own pool (SPEC §2.2.6) |
| Martial law; stay-at-home order | the zombie mode's government order and its disease-mode counterpart, both on the government's own count (SPEC §2.6.1, §2.14.7) |
| Fallen; Collapsed; Cleared | fewer than a tenth of the people left in the open; the government has fallen; the infection is gone after it arrived (SPEC §2.6.1) |
| In-sample | used in building or choosing the model, or measured on data that were (section 9.3) |
| Held out | reference data that, under SPEC §7.5's rule, no modelling choice was based on, with the qualifications of section 9.5 |
| Pre-registered | pre-specified in package plans committed to the project's private git history before the measurement; not externally registered or independently time-stamped |

---

## Appendix F. Bibliography

DOIs were resolved at Crossref on 2026-10-22 (bibliographic metadata only) unless an entry says otherwise. Entries marked
"as SPEC records" are cited as SPEC §2.13 or §2.14.3 records them, as verified by package 6's or package 11's literature
reviewer (internal agents; A27, A35), and were not re-read by package 13. Papers on the international spread of the
held-out outbreaks are cited from their bibliographic records only, never opened. No held-out source is cited.

**Methods, reporting and validation**
- Eddy DM, Hollingworth W, Caro JJ, Tsevat J, McDonald KM, Wong JB (2012). Model transparency and validation: a report
  of the ISPOR-SMDM Modeling Good Research Practices Task Force-7. *Medical Decision Making* 32(5):733–743,
  https://doi.org/10.1177/0272989X12454579; also *Value in Health* 15(6):843–850,
  https://doi.org/10.1016/j.jval.2012.04.012.
- Grimm V, Railsback SF, Vincenot CE, et al. (2020). The ODD protocol for describing agent-based and other simulation
  models: a second update to improve clarity, replication, and structural realism. *Journal of Artificial Societies and
  Social Simulation* 23(2):7, https://doi.org/10.18564/jasss.4259.
- Grimm V, Augusiak J, Focks A, et al. (2014). Towards better modelling and decision support: documenting model
  development, testing, and analysis using TRACE. *Ecological Modelling* 280:129–139,
  https://doi.org/10.1016/j.ecolmodel.2014.01.018.
- Monks T, Currie CSM, Onggo BS, et al. (2019; online 2018). Strengthening the reporting of empirical simulation studies:
  introducing the STRESS guidelines. *Journal of Simulation* 13(1):55–67, https://doi.org/10.1080/17477778.2018.1442155.
- Pollett S, Johansson MA, Reich NG, et al. (2021).
  Recommended reporting items for epidemic forecasting and prediction research: The EPIFORGE 2020 guidelines.
  *PLOS Medicine* 18(10):e1003793, https://doi.org/10.1371/journal.pmed.1003793.

**Related models**
- Alemi AA, Bierbaum M, Myers CR, Sethna JP (2015). You can run, you can hide: the epidemiology and statistical mechanics
  of zombies. *Physical Review E* 92(5):052801, https://doi.org/10.1103/PhysRevE.92.052801.
- Balcan D, Colizza V, Gonçalves B, et al. (2009). Multiscale mobility networks and the spatial spreading of infectious
  diseases. *PNAS* 106(51):21484–21489, https://doi.org/10.1073/pnas.0906910106 (bibliographic record only).
- Brockmann D, Helbing D (2013). The hidden geometry of complex, network-driven contagion phenomena. *Science*
  342(6164):1337–1342, https://doi.org/10.1126/science.1245200 (bibliographic record only).
- Colizza V, Barrat A, Barthélemy M, Vespignani A (2006). The role of the airline transportation network in the
  prediction and predictability of global epidemics. *PNAS* 103(7):2015–2020, https://doi.org/10.1073/pnas.0510525103
  (bibliographic record only).
- Munz P, Hudea I, Imad J, Smith? RJ (2009). When zombies attack!: mathematical modelling of an outbreak of zombie
  infection. In: Tchuenche JM, Chiyaka C (eds), *Infectious Disease Modelling Research Progress*, Nova Science
  Publishers, Hauppauge NY, pp. 133–150, ISBN 978-1-60741-347-9 (no DOI; title, chapter pages and
  ISBN checked against secondary listings by the internal citation checker, 2026-10-22) [unverified: from secondary
  listings, not the book].
- Rvachev LA, Longini IM (1985). A mathematical model for the global spread of influenza. *Mathematical Biosciences*
  75(1):3–22, https://doi.org/10.1016/0025-5564(85)90064-1.
- Viboud C, Bjørnstad ON, Smith DL, Simonsen L, Miller MA, Grenfell BT (2006). Synchrony, waves, and spatial hierarchies
  in the spread of influenza. *Science* 312(5772):447–451, https://doi.org/10.1126/science.1125237.

**Anchors of the zombie engine's constants**
- Bajardi P, Poletto C, Ramasco JJ, et al. (2011). Human mobility networks, travel restrictions, and the global spread of
  2009 H1N1 pandemic. *PLoS ONE* 6(1):e16591, https://doi.org/10.1371/journal.pone.0016591.
- Kluberg SA, Mekaru SR, McIver DJ, et al. (2016). Global capacity for emerging infectious disease detection, 1996–2014.
  *Emerging Infectious Diseases* 22(10), https://doi.org/10.3201/eid2210.151956.
- Niehus R, De Salazar PM, Taylor AR, Lipsitch M (2020). Using observational data to quantify bias of traveller-derived
  COVID-19 prevalence estimates in Wuhan, China. *The Lancet Infectious Diseases* 20(7):803–808,
  https://doi.org/10.1016/S1473-3099(20)30229-2.

**The reporting model's evidence table** (as SPEC §2.13 records, verified by R-E on 2026-10-12): Bergeri et al. 2022
(PLOS Medicine 19(11):e1004107, https://doi.org/10.1371/journal.pmed.1004107); Meltzer et al. 2014 (MMWR 63(Suppl 3))
and CDC's January 2015 update and Q&A (archived copies); Ali et al. 2015 (PLoS NTD 9(6):e0003832,
https://doi.org/10.1371/journal.pntd.0003832, PubMed 26043000); WHO,
Weekly Epidemiological Record 91(38):433–440, 2016; Msemburi et al. 2023 (Nature 613:130,
https://doi.org/10.1038/s41586-022-05522-2); COVID-19 Excess Mortality Collaborators 2022 (Lancet 399:1513,
https://doi.org/10.1016/S0140-6736(21)02796-3); WHO COVID-19 data; WHO fact sheet "Civil registration and vital
statistics" (27 February 2024); Watson et al. 2021 (Nat Commun 12:2394, https://doi.org/10.1038/s41467-021-22474-9); Koum
Besson et al. 2021 (BMJ Glob Health 6(3):e004564, https://doi.org/10.1136/bmjgh-2020-004564); McCabe et al. 2023 (Sci Adv
9(23):eadg7676, https://doi.org/10.1126/sciadv.adg7676); BBC News, 8 June 2020; Buguzi, Good Governance Africa, 15 March
2021; Kluberg et al. 2016 (above); Shim et al. 2022 (J Clin Med 11(12):3269, https://doi.org/10.3390/jcm11123269); Report of the WHO–China Joint Mission on
COVID-19 (February 2020); Gloeckner, Krause and Höhle 2020 (medRxiv, https://doi.org/10.1101/2020.03.18.20037473); COVID
Tracking Project (19 May 2021); Rosenbaum et al. 2021 (J Public Health Policy 42(4):536–549,
https://doi.org/10.1057/s41271-021-00309-7); JHU Hub (17 August 2021); CDC's weekly cases and deaths dataset.

**Pathogen mode: the in-sample presets** (as SPEC §2.14.3 records; R-E verified, A35)
- Li Q, et al. (2020). *N Engl J Med* 382:1199–1207, https://doi.org/10.1056/NEJMoa2001316.
- He X, et al. (2020). *Nat Med* 26:672–675, https://doi.org/10.1038/s41591-020-0869-5; the authors' correction, *Nat
  Med* 26:1491–1493, https://doi.org/10.1038/s41591-020-1016-z.
- Buitrago-Garcia D, et al. (2020). *PLoS Med* 17:e1003346, https://doi.org/10.1371/journal.pmed.1003346.
- Verity R, et al. (2020). *Lancet Infect Dis* 20:669–677, https://doi.org/10.1016/S1473-3099(20)30243-7.
- Salje H, et al. (2020). *Science* 369:208–211, https://doi.org/10.1126/science.abc3517.
- Fraser C, et al. (2009). *Science* 324:1557–1561, https://doi.org/10.1126/science.1176062.
- Lessler J, et al. (2009). *N Engl J Med* 361:2628–2636, https://doi.org/10.1056/NEJMoa0906089.
- Fraser C, Riley S, Anderson RM, Ferguson NM (2004). *Proc Natl Acad Sci USA* 101:6146–6151,
  https://doi.org/10.1073/pnas.0307506101.
- Carrat F, Vergu E, Ferguson NM, et al. (2008). Time lines of infection and disease in human influenza: a review of
  volunteer challenge studies. *American Journal of Epidemiology* 167(7):775–785, https://doi.org/10.1093/aje/kwm375
  (resolved at Crossref; cited in SPEC §4.3 and README line 851).
- Wong JY, et al. (2013). *Epidemiology* 24:830–841, https://doi.org/10.1097/EDE.0b013e3182a67448.
- Wu JT, et al. (2010). *Clin Infect Dis* 51:1184–1191, https://doi.org/10.1086/656740.
- Louie JK, et al. (2009). *JAMA* 302:1896–1902, https://doi.org/10.1001/jama.2009.1583 (the value it supports is
  unverified, A35).
- Bi Q, et al. (2020). *Lancet Infect Dis* 20:911–919, https://doi.org/10.1016/S1473-3099(20)30287-5 (`ISO_DELAY`).

**Pathogen mode: the held-out presets' natural-history sources** (bibliographic records resolved at Crossref, a logged
read; each identified with SPEC §4.3's author-year name by author, year and topic [unverified]):
- Lipsitch M, Cohen T, Cooper B, et al. (2003). Transmission dynamics and control of severe acute respiratory syndrome.
  *Science* 300(5627):1966–1970, https://doi.org/10.1126/science.1086616.
- Donnelly CA, Ghani AC, Leung GM, et al. (2003). Epidemiological determinants of spread of causal agent of severe acute
  respiratory syndrome in Hong Kong. *The Lancet* 361(9371):1761–1766, https://doi.org/10.1016/S0140-6736(03)13410-1.
- Leung GM, Hedley AJ, Ho LM, et al. (2004). The epidemiology of severe acute respiratory syndrome in the 2003 Hong Kong
  epidemic: an analysis of all 1755 patients. *Annals of Internal Medicine* 141(9):662–673,
  https://doi.org/10.7326/0003-4819-141-9-200411020-00006 (the value it supports is unverified, A35).
- Leung GM, Lim WW, Ho LM, et al. (2006; online 2005). Seroprevalence of IgG antibodies to SARS-coronavirus in
  asymptomatic or subclinical population groups. *Epidemiology and Infection* 134(2):211–221,
  https://doi.org/10.1017/S0950268805004826.
- Guzzetta G, Mammone A, Ferraro F, et al. (2022). Early estimates of monkeypox incubation period, generation time, and
  reproduction number, Italy, May–June 2022. *Emerging Infectious Diseases* 28(10):2078–2081,
  https://doi.org/10.3201/eid2810.221126.
- Ward T, Christie R, Paton RS, et al. (2022). Transmission dynamics of monkeypox in the United Kingdom: contact tracing
  study. *BMJ* 379:e073153, https://doi.org/10.1136/bmj-2022-073153.
- Riser AP, Hanley A, Cima M, et al. (2023). Epidemiologic and clinical features of mpox-associated deaths, United
  States, May 10, 2022–March 7, 2023. *MMWR* 72(15):404–410, https://doi.org/10.15585/mmwr.mm7215a5.
- Patel A, Bilinska J, Tam JCH, et al. (2022). Clinical features and novel presentations of human monkeypox in a central
  London centre during the 2022 outbreak: descriptive case series. *BMJ* 378:e072410,
  https://doi.org/10.1136/bmj-2022-072410.
- Mercer CH, Tanton C, Prah P, et al. (2013). Changes in sexual attitudes and lifestyles in Britain through the life
  course and over time: findings from the National Surveys of Sexual Attitudes and Lifestyles (Natsal). *The Lancet*
  382(9907):1781–1794, https://doi.org/10.1016/S0140-6736(13)62035-8.

**Pathogen mode: the report rows' comparators**
- Reed C, Angulo FJ, Swerdlow DL, et al. (2009). Estimates of the prevalence of pandemic (H1N1) 2009, United States,
  April–July 2009. *Emerging Infectious Diseases* 15(12):2004–2007, https://doi.org/10.3201/eid1512.091413.
- Dawood FS, Iuliano AD, Reed C, et al. (2012). Estimated global mortality associated with the first 12 months of 2009
  pandemic influenza A H1N1 virus circulation: a modelling study. *The Lancet Infectious Diseases* 12(9):687–695,
  https://doi.org/10.1016/S1473-3099(12)70121-4.
- Simonsen L, Spreeuwenberg P, Lustig R, et al. (2013). Global mortality estimates for the 2009 influenza pandemic from
  the GLaMOR project: a modeling study. *PLoS Medicine* 10(11):e1001558, https://doi.org/10.1371/journal.pmed.1001558.
- Van Kerkhove MD, Hirve S, Koukounari A, et al. (2013). Estimating age-specific cumulative incidence for the 2009
  influenza pandemic: a meta-analysis of A(H1N1)pdm09 serological studies from 19 countries. *Influenza and Other
  Respiratory Viruses* 7(5):872–886, https://doi.org/10.1111/irv.12074.
- Gostic K, Gomez AC, Mummah RO, et al. (2020). Estimated effectiveness of symptom and risk screening to prevent the
  spread of COVID-19. *eLife* 9:e55570, https://doi.org/10.7554/eLife.55570 (the comparator was used as recalled, not
  re-read, A35).

**Guidance documents**
- Centers for Disease Control and Prevention, U.S. Department of Health and Human Services (February 2007). Interim
  Pre-pandemic Planning Guidance: Community Strategy for Pandemic Influenza Mitigation in the United States — Early,
  Targeted, Layered Use of Nonpharmaceutical Interventions [unverified: the title is from secondary listings; the
  document was not opened]. It introduced the Pandemic Severity Index.
- World Health Organization (2016). International Health Regulations (2005), third edition. 1 January 2016. ISBN
  978-92-4-158049-6. https://www.who.int/publications/i/item/9789241580496 (WHO's page, read by the internal citation
  checker on 2026-10-22; it states no licence). Article 43 is cited from README line 765.

---

## Unverified items

Each item below is marked "[unverified]" where it occurs. Item 8 was resolved; items 11 and 12 are package 11's own
unverified values, carried forward. The internal citation checker could not resolve the others by gate G3 (2026-10-22)
(item 3 was relabelled at the final review: secondary listings are not the book), so each stands as unverified, with
what was checked.
1. The held-out outbreaks: that the held-out rows compare arrival order with the international spread of SARS in 2003
   and of mpox in 2022 is inferred from SPEC §2.14.3's admissibility rule and A35; SPEC §7.5's list of references is
   withheld by this package's strict reading rule (sections 0 and 9.5).
2. The number of zombie held-out computations: nine recorded computations in seven files is a lower bound; the repeats
   SPEC §7.5 mentions are not counted in the A-records (section 9.5).
3. Munz et al. (2009): no DOI; title, chapter pages and ISBN from secondary listings, not the book.
4. The TRACE element names (Grimm et al. 2014), as listed in Appendix A, were written from the protocol as this document
   reads it, not re-read. (The ODD element names were checked against Grimm et al. 2020.)
5. The EPIFORGE 2020 checklist's item numbers and wording (Appendix C): written from the checklist as this document
   reads it, not re-read against its published text.
6. The identity of five held-out-preset sources with SPEC §4.3's author-year names (Leung 2006, Guzzetta 2022, Riser
   2023, Patel 2022, Mercer 2013), matched by author, year and topic; their DOIs resolve at Crossref.
7. The CDC 2007 guidance's full title, from secondary listings: marked "[unverified]" in the bibliography.
8. Resolved: the IHR (2005) third edition's ISBN and date, from WHO's page.
9. Eddy et al. (2012): the five types are checked against the abstract; the split of external validation into
   dependent and independent, from the report's body, was not re-read.
10. What the "±" of the `rhoPerSeed` rows is (a standard deviation over the seeds or a standard error): SPEC §7.4 does
    not say, and the harness's code was not read (section 9.3): `node tools/protected.mjs --filter tools/realism.mjs`
    refuses the file, and the README's protected results text is not read in package 13.
11. The 2009 H1N1-like onset to death, 12 days (Louie et al. 2009): unverified in package 11 because the full text could
    not be reached (A35; SPEC §2.14.3); it sets an in-sample preset's hospital stay (section 7).
12. A held-out preset's infection fatality ratio from Leung et al. (2004): unverified in package 11 for the same reason
    (A35); section 7's table marks it.
