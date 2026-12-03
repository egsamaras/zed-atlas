# Changelog

All notable changes to Zed Atlas, newest first, in the style of "Keep a Changelog" 1.1.0
(https://keepachangelog.com/en/1.1.0/).

**Status.** This changelog is one of package 13's documents. With the licences its Package 13 entry describes, it was
adopted by the author, Stratos Samaras, on 2026-10-23 (A38), when `package-13` was merged into `main`; v12, v13 and v14
were tagged and the artifact was republished with v14's page the same day. The repository stayed private until the author made it public on 2026-11-30.

**How this was made.** The code, the data estimates, the specification, the documents (this changelog included) and
every internal review of them were produced by Claude agents (Anthropic's AI system) directed by the author. There has
been no external review and no independent review of the work.

**How the versions are numbered.**
- The versions are the published artifact's versions. v4 to v15 are git tags. v12, v13 and v14 are the accepted heads of
  packages 10, 11 and 12, tagged on 2026-10-23 after the author's review (package 10's decision D22, SPEC Appendix A,
  records A34 and A38). v12 and v13 were not published separately: the artifact went from v11 to v14 on 2026-10-23, and
  v15 was not republished. Since 2026-11-30 v15 is a GitHub release, and the artifact only points to the GitHub Pages
  site.
- v1 to v3 predate the repository: its root commit, `bb4af36`, is v4. What survives of the earlier engines is what SPEC
  §0.3's frozen-engines table records: `tools/baseline-v2/` is the engine before realism package 1, `tools/baseline-v3/`
  the engine after it, and `tools/baseline-v4/` the engine after realism package 2, that is, v4's own. Nothing of v1
  survives.
- `package.json`'s version (0.1.0), `ZSim.VERSION` ("5") and `ZSim.PATHOGEN.VERSION` ("1") are separate numbers from
  these versions (SPEC B.1).

**How each entry is written.** Each entry says what changed for users, for the model (whether results changed, with the
engine's and ZDATA's hashes where SPEC §0.3 records them), for the data, and for validation. For validation it says
which measurements ran and whether the held-out rows were measured, yes or no, and never gives a held-out value or
verdict: held-out results are reported only in the README. The A-numbers are the decision records of SPEC Appendix A.
The sources are the tags' annotations (read through a filter that drops any line about held-out results), SPEC
Appendix A and the package plans' scope sections; commit messages' bodies were not used. Where a record is silent, the
entry says "see SPEC Appendix A" instead of guessing. "Pre-registered" here means pre-specified in package plans
committed to the project's private git history before the measurement; not externally registered or independently
time-stamped.

---

## [Unreleased] - changes on `main` after v15

Built on v15 (`a7669db`), on `main`. Not tagged.

- **For users:**
  - On 2026-11-30 the author made the repository public on GitHub (`3d37b90` changed the lines that said it stays
    private).
  - On 2026-11-30 v15 was published as a GitHub release with six assets: the offline page, `SHA256SUMS`, the bill of
    materials, the hosting headers, and `main`'s `LICENSE` and `NOTICE.md`. Zenodo archived the `v15` tag (concept DOI
    10.5281/zenodo.24683519, v15's DOI 10.5281/zenodo.24683520). `CITATION.cff` gained its date-released, doi,
    identifiers and repository-code fields (`f5f9433`).
  - On 2026-11-30 GitHub Pages began to serve `dist/zed-atlas-offline.html` at https://egsamaras.github.io/zed-atlas/,
    published by `.github/workflows/pages.yml` whenever that file changes on `main` (`c863745`). Pages cannot set the
    headers in `dist/zed-atlas-offline.headers.txt`; the page's own Content-Security-Policy meta tag applies.
  - On 2026-11-30 the claude.ai artifact, which had shown v14, was replaced by a short page that points to the Pages
    site, the v15 release, the source and the DOI, and the documents no longer say that the page runs in the artifact
    viewer (`72b6154`).
  - On 2026-11-30 the README gained a screenshot of the offline file on day 22 of its demo, linked to the Pages site,
    with the neutral map disclaimer under it (`63e1c07`).
  - On 2026-12-03, on the author's "do the map lines and CHANGELOG", the neutral map disclaimer and the no-endorsement
    line moved, word for word, from the offline file's own help section into the help's "About the data" list: the
    disclaimer after the Map row's source, and the no-endorsement line as a new last row, Endorsement. Both outputs'
    help now shows each line once; before, the fragment's help showed neither (SPEC B.2 item 51, now done). This
    entry was added the same day.
  - The page changed: yes, in the help's text only. `dist/index.html`, the offline file and `dist/SHA256SUMS` were
    rebuilt.
- **Model:** no change. `src/sim.js` is byte-identical to `tools/baseline-v9/sim.js` (`5bc81557…`), `src/official.js`
  keeps its sha256 (`20917397…`) and ZDATA is unchanged (`e125cde4…`). Results are bit-identical to v15's; scenario
  codes, exercise plans and records keep their formats.
- **Data:** unchanged.
- **Validation:** no realism or held-out measurement was run; held-out rows measured: no. The English-identity
  fixture gained two allow entries for the moved lines, and two smoke checks now also require both lines once each in
  the help's visible text (the fragment's, and the offline file's, outside its own section).
- **Records:** A39 (its record of the release, which records these steps); SPEC B.1 item 106 and B.2 item 51.
- **Documents:** `docs/offline.md` §7 (lines 201 to 204) and README line 1102 were reworded in place to say that the
  two lines now stand in "About the data"; D13-11's fixture (`test/fixtures/p13-readme.json`) was refreshed for README
  line 1102, with those `docs/offline.md` lines added to its in-place lines.

## [v15] - 2026-11-26 (tag on `a7669db`, not republished as the artifact; package 14, UX, accepted on 2026-11-26)

Built on v14 and package 13 (`main` at `b299815`), on the branch `package-14`. Released on the author's approval: `main`
was fast-forwarded to `a7669db` and pushed with the tag after the private check; not republished.

- **For users:**
  - **Five simulations to choose from.** The page now shows that it holds the zombie outbreak and four illustrative
    disease presets: a chooser of five in New outbreak ("Simulation: choose 1 of 5"), the demo banner's "1 of 5" with a
    **Choose a simulation** button, a run label that names the simulation on screen, and a new masthead line.
  - **The World response can be set before a run starts.** New outbreak has "World response at the start", and its
    chooser, levers and Start are in view without scrolling at 1440×900, 1280×720, 768×1024 and 375×760. Start opens
    the run **Ready**, paused at day 0, until Play. A change at day 0 is a starting setting: the run is rebuilt from
    day 0 and its scenario code follows. A country's Ground flights and Seal borders can be ordered at day 0 too;
    Replay and New seed keep those orders while the page stays open, and scenario codes do not carry them.
  - **The result sentence is checked against luck.** After a mid-run change the page runs five pairs of futures that
    share their luck and differ only in the change, compares them on one common day, and calls the effect clear only
    when all five agree. On a slow engine, or when the five would take too long, it reports one future and offers
    **Check against luck**.
  - **"Was it luck?"** replays the run's own changes and orders on their days, and counts its futures in the end
    card's outcomes.
  - **Fog of war:** figures that have stopped are marked as such; when fog was on, the end card opens with the
    reveal; **Show the true map** has a way back, "Back to official figures".
  - **Exercise mode:** a reload opens on a cover, with no demo and no run under it; the planner keeps a draft, checks
    each field, and saves and opens plan files; the desk shows the turn's steps, and Play needs a second press while a
    scheduled inject is not issued; a large-text view for projectors; the report's chart is labelled, and each
    "without this order" answer says that one replay also differs by luck.
  - Smaller fixes to the timeline, the map and its legend, the leaderboard, the disease set-up, touch sizes and the
    help.
  - **A page fix after gate G6**, which the author asked for on 2026-11-11 (stage 7 of the plan). On a phone-width view,
    which a desktop window at 400% zoom also gives, the end card now closes when the keyboard's focus moves to a control
    outside it, and the **Final edition** pill brings it back; while the end card or a country's sheet is open, the page
    keeps room at its end, so in the states measured a control that takes the focus is no longer wholly hidden under the
    sheet. In a disease run the row of figure tiles keeps one height from day 0, so what stands under it no longer moves
    when a figure's line wraps. After Start the page brings the run label into view when it can do so with Play and the
    Ready cue's **Set** whole, with 30 px less spacing under the map where its tools wrap onto two rows, and 26 px less
    where they stand on one row (from about 1,391 px wide in a zombie run, and from about 1,419 px with fog of war off
    and 1,430 px with it on in a disease run), on desktops at least 1,100 px wide and at most 800 px high, outside an
    exercise. The model, the data and the scenario codes are unchanged by this fix (the hashes under **Model** stand),
    and no realism or held-out measurement was run for it.
  - **Focus fixes at acceptance**, which the author asked for on 2026-11-20 and 2026-11-21. Six places where the
    keyboard's focus could be left outside the window or on the page's body are fixed, and one more that the checks of
    the fixes found. On a phone-width view: New outbreak opened from a country's sheet and closed by the keyboard leaves
    the focused control in view above the sheet; "/" brings **Find country** into view; the end card's own futures
    button closes the card with the **Final edition** pill to bring it back, and puts the focus on the "Was it luck?"
    panel; and an end card that comes back opens at the top of its own scroll, with its focused close button in view.
    From 700 px wide "/" moves the page only when **Find country** is not wholly in view or lies under the pill, and
    then by the least scroll that shows it with its focus ring; and the end card's futures button gives the focus to the
    panel only where the page's scroll would leave the button not wholly in view. At any width the panel's run button
    gives its focus to the panel, not to the page's body, while its futures run. No text, key or check was added:
    U14-28, U14-29 and U14-31 took new steps. The model, the data and the scenario codes are unchanged by these fixes,
    and no realism or held-out measurement was run for them.
  - **Fixes after the final reviews** (2026-11-22). At a fog run's end, where the zombie strain hides, the timeline's In
    hiding band now reads "In hiding (true)", as the other true lines do, by the author's answer of 2026-11-22; and, by
    a second answer, from 700 to 1,099 px wide after the demo's quick start with a country open the page brings that
    country's **Ground flights** and **Seal borders** into view as far as Play and **Set** stay whole, so that the run
    label may stay above the view there. Where the map's tools stood in view, Fog of war's note no longer pushes the
    button, the transport and the Ready cue down as it opens; a scenario code in a link opened on a desktop at least
    1,100 px wide brings Play and **Set** into view; two quick changes on two levers at day 0 are both kept; on touch a
    swipe that leans a little sideways first, which the page takes for a scroll, no longer moves a lever (a lead of
    about 16 px or more sideways is still a drag that sets it); Stay-at-home's four labels stand at their stops under
    370 px wide; and a plan that comes back from New outbreak is checked again, so that a text typed just before is not
    marked as missing. On a phone, Esc or × back from New outbreak leaves the sheet's own start button in view, and
    leaving the true map's strip by Fog of war puts the focus on the card's toggle; from 700 px the "Was it luck?" panel
    comes into view, where it fits the view, when its run button hands it the focus. U14-4, U14-12, U14-16, U14-25 to
    U14-29 and U14-31 took new steps (one step of U14-31 asks, by the author's answer, for the orders in place of the
    run label at 768×1024); no check was added. The model, the data and the scenario codes are unchanged by these fixes,
    and no realism or held-out measurement was run for them.
  - **A second round of fixes** (2026-11-23), after the reviews of the first. A scenario code in a link opened fresh on
    a desktop at least 1,100 px wide now waits for the page to finish laying out before it brings Play and **Set** into
    view, so that **Set** is no longer left cut at 1366×768, and if you scroll, press or type before then it leaves the
    page where it is, so that Play and **Set** can stand below the view, as before; and in New outbreak's disease form a
    leaning swipe on a lever, Stay-at-home orders among them, no longer marks the form as changed. U14-26, U14-28 and
    U14-31 took new or stricter steps, and U14-12 and U14-20 small changes that assert nothing new; no check was added.
    The model, the data and the scenario codes are unchanged by these fixes, and no realism or held-out measurement was
    run for them.
  - **A third round of fixes** (2026-11-24), after the reviews of the second. A scenario code in a link opened fresh no
    longer scrolls out of the view a control that has taken the keyboard focus before the page finished laying out (by
    assistive technology, for example). U14-26 and U14-31 took new or stricter steps; no check was added. The model, the
    data and the scenario codes are unchanged by these fixes, and no realism or held-out measurement was run for them.
  - **A fourth and a fifth round of fixes** (2026-11-24, and 2026-11-25 by the author's answer of that day), after the
    reviews of the third and of the fourth. Outside an exercise, on a desktop at least 1,100 px wide, a scenario code in
    a link, whether the link is opened fresh or the code changes on a loaded page (the address bar, or Back and Forward
    between two such links), brings Play and **Set** into view where one of them stands below it, unless another control
    that holds the keyboard focus already stands in the view; a control that holds the focus and is then not whole in
    the view is brought into it, even where Play and **Set** stay below it, unless you scroll by the wheel or a finger
    meanwhile or, after a link opened fresh, scroll, press or type before the page has finished laying out. U14-31 took
    stricter steps; no check was added. The model, the data and the scenario codes are unchanged by these fixes, and no
    realism or held-out measurement was run for them.
  - Known limits, listed in the README's last section and in A39: among them, phones less than about 760 px tall
    need one scroll to the last lever, and nothing was tested outside headless Chrome.
- **Model:** no change. `src/sim.js` is byte-identical to `tools/baseline-v9/sim.js` (`5bc81557…`), `src/official.js`
  keeps its sha256 (`20917397…`) and ZDATA is unchanged (`e125cde4…`). Results unchanged: a scenario code gives the
  same run as in v14, and scenario codes, exercise plans and records keep their formats.
  - **Two reports read differently although the engine's results are unchanged.** The result sentence now rests on
    five paired futures compared on a common day, where v14 compared two single futures, each at its own last day.
    "Was it luck?" now replays the run's changes and orders, where v14 replayed its latest levels from day 0 with no
    orders, and it no longer counts a run that ended with the dead gone as contained. So both can say something
    different from v14 about the same run.
  - An exercise's after-action report differs from v14's in the sections that P11-X6 lists; its record is byte for
    byte the same.
- **Data:** unchanged. The two held-out references' exposure logs gain entries (the logs are excluded from the data
  hashes).
- **Validation:** no realism or held-out measurement was run; held-out rows measured: no. No number in package 14 was
  chosen with reference to such results, and the two held-out presets were never run. New checks:
  `test/p14.test.mjs` (P14-1 to P14-6) and the smoke's U14-1 to U14-31 (`node tools/smoke.mjs --p14-only`); a whole
  smoke run now prints 507 or 508 checks.
- **Records:** A39; the plan `docs/package-14-plan.md`.

## [Package 13]: documents, merged into `main` on 2026-10-23, untagged (no page change)

Built on v14 (`56679e3`), on the branch `package-13`; documents only.

- **For users:**
  - `docs/methods.md`, the methods write-up for modellers, trainers and public-health staff, and
    `docs/methods-review.md`, the record of its internal review (by Claude agents; not independent; not peer reviewed).
  - `docs/facilitator-guide.md`, a guide to running a 2–3 hour tabletop exercise with exercise mode, and
    `docs/facilitator/handouts.html`, its printable handouts. English only, following the author's decision of
    2026-10-18 to drop Arabic and French for now.
  - **Proposed licences**, which take effect only if the author merges `package-13`: `LICENSE` (MIT for the code,
    "Copyright (c) 2026 Stratos Samaras"); CC BY 4.0 for the documents and the project's own data, except figures
    derived from OpenFlights or OpenStreetMap (ODbL) and `data/airports.json` (terms not asserted); and
    `CITATION.cff`. `NOTICE.md` gives every licence, attribution and carve-out, the two ODbL notices and the ODbL
    offer (carried unconditionally; it cannot be met from the repository today, SPEC B.1 and B.2), the vendored code and fonts by reference to `vendor/manifest.json`, the
    no-endorsement statement and the map disclaimer. Neither output carries the project's own notice yet, so `LICENSE`
    and `NOTICE.md` must accompany a distributed copy of either.
    - Adopted by the author on 2026-10-23 (A38).
  - `package.json` gains `"license": "MIT"`; this changelog.
  - The README gains a final section on these documents and pointers to them; one sentence of `docs/offline.md` and
    some documentary statements in SPEC and the README (that the code had no licence yet, and about OpenFlights and the
    airports) are corrected in place (A37).
- **Model:** no change. `src/sim.js` is byte-identical to `tools/baseline-v9/sim.js` and `src/official.js` keeps its
  sha256 (`20917397…`); ZDATA is unchanged (`e125cde4…`). Results unchanged.
- **Data:** no data value changes. The two held-out references' exposure logs gain entries (the logs are excluded from
  the data hashes).
- **Validation:** nothing is measured; held-out rows measured: no. New checks: `test/docs.test.mjs` (D13-1 to D13-13)
  with its fixture `test/fixtures/p13-readme.json`, and spec-check item 15 extended to these documents.
- **Records:** A37; the plan `docs/package-13-plan.md`.

## [v14] - 2026-10-23 (tag on `56679e3`, published as the artifact; package 12, accepted on 2026-10-22)

- **For users:** government-network readiness. The offline file `dist/zed-atlas-offline.html` (English; no network
  request; a content security policy), with d3 7.9.0, topojson-client 3.1.0 and the Archivo and Newsreader fonts
  vendored and verified (`vendor/manifest.json`), a CycloneDX SBOM, `dist/SHA256SUMS` and a reproducible build;
  `docs/offline.md` on running it on a locked-down estate. Accessibility fixes, tested against WCAG 2.2 AA
  (`docs/accessibility.md`). The protected-range tool and output filter (`tools/protected.mjs`). English only: Arabic
  and French were dropped for now by the author's decision of 2026-10-18.
- **Model:** results unchanged; the engine's bytes are unchanged (`src/sim.js` `5bc81557…`, ZDATA `e125cde4…`).
- **Data:** unchanged.
- **Validation:** no measurement; held-out rows measured: no. A time budget missed: `test/readiness.test.mjs` alone
  took about 5.7–6.4 s against its 5 s budget, and the budget was left unchanged for the author (SPEC B.1, item 114).
- **Records:** A36; the plan `docs/package-12-plan.md`.

## [v13] - 2026-10-23 (tag on `89d2ead`, not published separately; package 11, accepted on 2026-10-20)

- **For users:** pathogen mode (disease mode in the page): an illustrative infectious-disease model on the same world,
  governments and official figures, with four illustrative disease presets (COVID-19-like, H1N1-like, SARS-like and
  mpox-like) drawn from a pre-registered literature table (SPEC §2.14.3; the table commit `58cacb7` came before any
  engine code); the keyed per-mode strings `ZTerms` (`src/terms.js`); exercise mode in disease mode; the P1 and P2
  scenario codes.
- **Model:** the engine gains `ZSim.PATHOGEN` (`ZSim.PATHOGEN.VERSION` "1"; `ZSim.VERSION` stays "5"). Zombie-mode
  results are unchanged: zombie parameters give `tools/baseline-v8/sim.js`'s results bit for bit. `src/official.js` is
  unchanged. The new frozen engine is `tools/baseline-v9/` (`sim.js` `5bc81557…`, ZDATA `e125cde4…`), made at the
  freeze.
- **Data:** a new provenance table of the four presets, `data/pathogens.json` (never inlined: the engine carries the
  values).
- **Validation:** in-sample pathogen rows measured (`tools/realism-p11-pathogen.json`, `tools/p11-design-check.json`).
  Held-out rows measured: yes, once, in package 11's single held-out measurement after its freeze (commit `7d890c4`);
  the zombie held-out rows were only compared with the previous file, row by row (SPEC §7.5). No value here: the
  results are in the README's held-out results subsection. Found after the measurement, and recorded as a known limit
  with nothing changed: a model artefact in one disease preset (its final size overshoots on one pool).
- **Budgets and runs:** `npm test`'s parallel phase took 78.6 s more than at the plan commit, against a budget of 20 s
  more: missed and reported (SPEC B.1, item 87). P11-perf failed on time in the parallel phase and now runs alone in
  `npm run test:perf`, as test 12 and P6-12 do. One run at the freeze was made on a machine that was not quiet (P11-perf
  failed on time there and passed when re-run on a quiet one), and package 11's acceptance runs were themselves not on a
  quiet machine by SPEC §7.7's rule: the 1-minute load average stood at 2.6–11.5 at the runs' starts (A35).
- **Records:** A35; the plan `docs/package-11-plan.md`.

## [v12] - 2026-10-23 (tag on `5227a32`, not published separately; package 10, accepted on 2026-10-16)

- **For users:** exercise mode, for facilitated tabletop exercises (country and international cells, turns, injects,
  decisions with reasons, an after-action review and a saved record), and the intended-use statement
  (`src/exercise.js:42` (`USE`)): Zed Atlas is a training and tabletop-exercise tool, not a forecasting tool.
- **Model:** results unchanged: `src/sim.js` equals `tools/baseline-v8/sim.js` (`8e56f9cd…`) and `src/official.js`
  keeps `20917397…`; ZDATA `e125cde4…`.
- **Data:** unchanged.
- **Validation:** no realism, held-out or identity measurement ran; held-out rows measured: no.
- **Records:** A34; the plan `docs/package-10-plan.md`. Built on `main` at `1a31243` (A33, below v11).

## [v11] - 2026-10-15

Tag on `4f42850` (package 9).

- **For users:** governments act on their own figures: martial law and Cleared follow each government's own count.
- **Model:** results changed (`ZSim.VERSION` "5"; the hidden option `ownFigures: false` gives v7's results). The engine
  is frozen as `tools/baseline-v8/` (`sim.js` `8e56f9cd…`, ZDATA `e125cde4…`).
- **Data:** unchanged.
- **Validation:** held-out rows measured at this freeze: yes, once (commit `0216525`); no value here.
- **Records:** A32; the plan `docs/package-9-plan.md`. Then, on `main` at `1a31243`: A33, the spec without a size
  ceiling.

## [v10] - 2026-10-14

Tag on `7617635` (package 8).

- **For users:** UI polish: the fog panel's as-of line, tablet end-card clicks, a new run empties the hidden end card,
  and the domain check.
- **Model:** the engine is unchanged (A31); ZDATA `e125cde4…`.
- **Data:** unchanged.
- **Validation:** no measurement; held-out rows measured: no. Two timing checks were made reliable (P6-12 runs alone; the
  end card's domain is read once settled; A30): decided at package 7's acceptance, they landed after the v9 tag, so
  they are in this release.
- **Records:** A30, A31; the plan `docs/package-8-plan.md`.

## [v9] - 2026-10-13

Tag on `d839574` (package 7).

- **For users:** the route from patient zero: the end card's heading, a route in every country's panel, and clickable
  steps.
- **Model:** the engine is unchanged (A29); ZDATA `e125cde4…`.
- **Data:** unchanged.
- **Validation:** no measurement; held-out rows measured: no.
- **Records:** A29; the plan `docs/package-7-plan.md`. Appendices C and D of the spec moved to `SPEC-MAP.md` (A25's
  trigger).

## [v8] - 2026-10-13

Tag on `cf6593c` (package 6).

- **For users:** fog of war: the official-figures observer (`src/official.js`, `ZOfficial`), each government's weekly
  reports, lagged and under-counted, and the end card's reveal.
- **Model:** the simulation's results are unchanged: the observer reads the simulation and never writes to it (A26);
  ZDATA `e125cde4…`.
- **Data:** unchanged.
- **Validation:** the official-figures rows are report-only and were fixed before any measurement (A27); held-out rows
  measured: no.
- **Records:** A25–A28; the plan `docs/package-6-plan.md`.

## [v7] - 2026-10-11

Tag on `b8d8fec` (package 5).

- **For users:** a speed pass whose results are identical to v6's, the survivor check re-based on 72 seeds, near-limit
  warnings, and the consolidated spec (`SPEC.md` states the current state; its history is in `SPEC-HISTORY.md`).
- **Model:** results identical to v6's (A18). The engine is frozen as `tools/baseline-v7/` (ZDATA `e125cde4…`).
- **Data:** unchanged.
- **Validation:** held-out rows measured: yes, once (package 5's single measurement, A6); no value here.
- **Records:** A14–A19, A21–A24.

## [v6] - 2026-10-10

Tag on `b2db1c1` (realism package 4).

- **For users and the model:** sub-national regions in the larger countries (now 273 regions in 37 countries), with
  the package's design decisions, a re-calibration of two constants (A5) and rules for where the measurement
  instruments seed their outbreaks (A7, A8). Results changed. The engine is frozen as `tools/baseline-v6/` (`sim.js`
  `351b491d…`, ZDATA `e125cde4…`).
- **Data:** `data/regions.json` and `tools/regions/curation.json`, from GHS-POP R2023A and Natural Earth admin-1.
- **Validation:** held-out rows measured: yes (package 4's measurement, SPEC §7.5); no value here. The regions' timing
  target moved to the added delay (A1); test 8's surveillance check judged on the §7 set (A2); the holdout definition
  kept as pre-registered (A10).
- **Records:** A1–A5, A7, A8, A10–A13; for anything else, see SPEC Appendix A.

## [v5] - 2026-10-09

Tag on `79e0659` (realism package 3).

- **For users and the model:** the small countries (27 point rows, with their land borders) and sea routes (the third
  kind of edge after air and land; `data/sea.json` names package 3's design section). Results changed.
- **Validation:** the held-out rule and the held-out references (A6). Held-out rows measured: yes (package 3's
  measurement, SPEC §7.5); no value here. Second waves are report-only (A9).
- **Records:** A6, A9, and A20 as applicable; for anything else, see SPEC Appendix A.

## [v4] - 2026-10-08

Tag on `bb4af36` (realism package 2), the repository's first commit.

- **For users and the model:** the state after realism packages 1 and 2. Its engine is `tools/baseline-v4/`. A20
  records the standing design decisions of packages 1 to 4, among them those of these two packages; for which belongs
  to which, see SPEC Appendix A.
- **Validation:** held-out rows measured: no; the held-out rule came with package 3 (A6), and SPEC §7.5's exposure log
  lists every measurement since.
- **Records:** A20 as applicable; for anything else, see SPEC Appendix A.
