# Package 13: external credibility (documents). The plan

Status: **final draft for Claude's delegated answers; revised on 2026-10-22 to the accepted packages 11 and 12**

§0 is to be answered by Claude under the user's delegation; the orchestrator records the answers in §0.1 and commits
this plan as `docs/package-13-plan.md`, with the planning exposure entry (§12), on a branch `package-13` created from
**package 12's accepted head, `56679e3`** (branch `package-12`, 2026-10-22). Only then may any document be written. §13
is the review of this revision: its two critics and its finaliser (2026-10-22).

**What this revision is.** The first draft (`/Users/stratos/Documents/package-13-plan-draft.md`, 2,544 lines, 20
decisions L1–L20) was written on 2026-10-16, while package 11 (pathogen mode) was being built and package 12's plan was
still a draft, and before the user's localisation decision. Since then:
- **Package 11 was accepted at `89d2ead`** (2026-10-20; plan `docs/package-11-plan.md`; record SPEC Appendix A35). Its
  single held-out measurement ran once, after its freeze (`7d890c4`, 22:11–22:17 UTC on 2026-10-17), and its pathogen
  held-out results are in the README's held-out results subsection, **README lines 969–1009 between the markers
  `<!-- p11-heldout-begin -->` and `<!-- p11-heldout-end -->`** (A35, H11), a protected surface.
- **On 2026-10-18 the user decided, in their own words, "we should drop arabic and french for now".** Package 12's plan
  was revised to follow it (21 decisions, K1–K21; its §0.2 maps the first draft's 38). There are no translations, no
  glossary and no `docs/i18n/`. The conditions for reviving each language were the orchestrator's proposal, which the
  user approved the drop of but did not state; they stay "proposed, for the user's review" (A36, SPEC B.2 item 47).
- **Package 12 was accepted at `56679e3`** (2026-10-22; plan `docs/package-12-plan.md`; record A36): the offline file
  `dist/zed-atlas-offline.html` with vendored d3, topojson-client and fonts, `vendor/manifest.json`, the CycloneDX SBOM
  and `dist/SHA256SUMS`; accessibility tested against WCAG 2.2 AA with `docs/accessibility.md`; `docs/offline.md`; and
  `tools/protected.mjs`, whose `--filter` is the one shared, default-deny output filter.

This revision keeps the first draft's scope (documents only), its 20 decisions in their order and numbering, its rigour
and its structure, and brings every reference up to date with the accepted packages: every `path:line` is re-located on
`56679e3`; package 12 is cited by the K-numbers of its revised plan; nothing is planned in French or Arabic; the
protected ranges and held-out surfaces are those `tools/protected.mjs` defines; package 11's held-out handling is as A35
and the README subsection define it; and the vendored licences come from `vendor/manifest.json`. L14 (the guide's
languages) becomes English only, with the localisation deferral noted. The four decisions the first draft flagged for
the user (L2, L3, L4, L16) stay flagged. **§0.2 records every change, old → new.** The first draft's planning record and
its critics' review are kept in §12.3–§12.7 for the planning exposure entry.

**Citation conventions.**
- Every `path:line` citation is taken on **`56679e3`**, package 12's accepted head and package 13's base (re-located by
  token by this revision's planner, §12.1). Builders re-locate by token on `package-13`'s head, never by a number in
  this plan.
- `SPEC.md` is cited by section, with its line at `56679e3` where that helps (4,028 lines).
- `README.md` is cited by line at `56679e3` (1,191 lines).
- `docs/package-10-plan.md`, `docs/package-11-plan.md` and `docs/package-12-plan.md` are cited by line as committed;
  none has changed since its plan commit (`97033d5`; `37edf92`; `0f3627e` with `de01824`'s step-0 items).
- `src/app.js` is cited only by the protected ranges' names and the line numbers `node tools/protected.mjs --ranges`
  prints; its text is never cited (§1.2, D13-3).

**Nothing in the repository was changed.** No held-out file was opened; README lines 64–493 and 961–1009 were never
printed; `window.ZREALISM` was never printed; `src/app.js` was never read. This revision's planner printed one A35
paragraph that holds 36 characters of a held-out preset surface (K4) and made one fixed-token grep of `src/app.js`
outside the filter that printed three line numbers and no text; both are recorded in §12.2 for the planning exposure
entry.

**The request (the user's programme).** Zed Atlas is a browser outbreak simulator for **training and tabletop
exercises** by governments and international health organisations. It is **never a forecasting tool** (the intended-use
statement: `ZExercise.USE`, `src/exercise.js:42`; SPEC §1.1). The programme so far:
- **Package 10** added exercise mode (accepted at `5227a32`, 2026-10-16).
- **Package 11** added pathogen mode: four illustrative "-like" disease presets from a pre-registered literature table,
  on the same world, governments and official figures (accepted at `89d2ead`, 2026-10-20).
- **Package 12** added government-network readiness: the offline file, vendored and verified dependencies, and an
  accessibility review tested against WCAG 2.2 AA, **in English only** (accepted at `56679e3`, 2026-10-22). Arabic and
  French were dropped for now by the user's own decision of 2026-10-18.

None of the three is merged, tagged or republished: all await the user's end review (package 10's D22).

**Package 13 is external credibility**, and comes after package 12. It has five deliverables:
1. **A methods write-up** for epidemiologists, public-health trainers and WHO staff. It covers:
   - the world data;
   - the zombie engine as an abstract outbreak model;
   - the fog-of-war reporting model and its anchors;
   - government behaviour;
   - exercise mode;
   - pathogen mode and its literature table;
   - determinism and reproducibility, with package 12's supply chain;
   - validation, with its in-sample and held-out discipline and honest results;
   - limitations;
   - the intended use.
2. **An internal modeller-style review.** Agents acting as an independent epidemic modeller and as a public-health
   trainer critique the model and the write-up. Each finding is either fixed in the documents or recorded as a known
   limit. The engine is frozen, so package 13 makes no model change. (Those are the request's words. The agents are the
   same AI system as the writers, so the review is labelled "not independent" and R-M is briefed to take an outside
   modeller's perspective: L12.)
3. **Licences:**
   - a `LICENSE` for the code (the user has not chosen one; MIT is the working assumption);
   - a clear third-party and data licence notice;
   - share-alike handling for anything derived from OpenFlights or OpenStreetMap;
   - the vendored code and font licences that package 12 recorded in `vendor/manifest.json` (d3 7.9.0 with the nine
     notices of the code it bundles, topojson-client 3.1.0, Archivo and Newsreader; axe-core as a tools-only
     dependency);
   - whether any data source restricts use by governments, or redistribution.
4. **A facilitator guide** for a 2–3 hour tabletop with exercise mode, in zombie or disease mode, in English. It
   includes a sample scenario, timings, roles, inject ideas, debrief questions tied to IHR (2005) and WHO's
   simulation-exercise and after-action-review guidance, and printable handouts.
5. **`CITATION.cff` and a changelog** of versions v4–v14.

The repository is private and stays private. Making it public is the user's decision, not delegated. Nothing is sent to
anyone.

**The delegation** (package 10's, 2026-10-15): "go ahead. finish all steps without asking my feedback. I will review at
the end. I trust you and you know what I want us to achieve."
- §0 lists each decision with its options and a recommendation. The orchestrator answers each one. Every answer is
  recorded as **"decided by Claude under the user's delegation"**, for the user's end review. The orchestrator takes the
  conservative recommendation unless this plan gives a reason not to.
- Where options differ, the conservative one is preferred:
  - **No behaviour change.** No change to the engine, the observer, the data, the page, the build, the vendored files,
    the outputs or the existing tests. Package 13 writes documents, plus pointers and documentary corrections in the
    spec, the README and `docs/offline.md`, one new test file with its fixture and an extension of one spec-check item.
  - **No held-out reads.** Nobody reads held-out material, and no new held-out surface is created.
  - **No unsupported claims.** No claim is stronger than its evidence, and every fact carries a source.
  - **No endorsement and no sending.** No document implies endorsement by WHO, the World Bank, NOAA, the European
    Commission or any government. Nothing is sent, published or made public.
  - **Disclosure.** AI authorship and AI review are stated plainly. An internal review is never called peer review.
  - **The user's own decisions stay the user's.** The licence choice, the copyright holder, release and publication, and
    any employer or legal question are prepared and flagged, never settled. **The localisation decision of 2026-10-18 is
    the user's own** and is not reopened (L14).
- The relayed request is not read as the user's approval of any particular option.

Contents: 0 decisions (0.1 the answers, 0.2 what changed from the first draft) · 1 scope and guarantees · 2 the methods
write-up · 3 the review process · 4 licences · 5 the facilitator guide and handouts · 6 `CITATION.cff` and the changelog
· 7 spec, README and ledger · 8 tests · 9 builders and order · 10 acceptance and stop rules · 11 known limits and open
choices · 12 record · 13 review.

**Words used throughout.**
- **v14:** package 12's accepted head, `56679e3` (untagged; package 10's D22). The documents describe it. v13 is package
  11's accepted head (`89d2ead`) and v12 package 10's (`5227a32`), both untagged.
- **The methods write-up:** `docs/methods.md`. **The review record:** `docs/methods-review.md`.
- **The facilitator guide:** `docs/facilitator-guide.md`. **The handouts:** `docs/facilitator/handouts.html`.
- **The notice:** `NOTICE.md`.
- **The outputs:** the artifact fragment `dist/index.html` (with `dist/preview.html`, git-ignored, which wraps it) and
  the offline file `dist/zed-atlas-offline.html` (package 12; English; no network request). Both are held-out files
  (below). Package 13 neither builds nor opens them.
- **In-sample source files.** These are guard-safe: they hold no row with `heldOut: true` (each
  `grep -c '"heldOut": true'` is 0 at `56679e3`), so `tools/heldout-guard.mjs` lets tools read them:
  - `tools/realism-p9-after.json` (185 rows), the default list on the v8 engine. Zombie results are unchanged since then
    (package 11's identity tests; its measurement found the zombie rows identical, A35).
  - `tools/official-p9.json` (7 rows).
  - Package 11's `tools/realism-p11-pathogen.json` (16 rows) and `tools/p11-design-check.json` (6 rows and its report
    rows), the frozen-engine values of its step 7 (A35).
- **Held-out files.** These are the files SPEC §0.3 lists:
  - the two held-out references, `data/reference/sars-2003-first-onset.json` and
    `data/reference/mpox-2022-first-cases.json`;
  - every file that stores held-out rows: `tools/realism-v4-full.json` and `tools/realism-v5.json` to
    `tools/realism-v9.json` (every `tools/realism-v<N>.json` with N ≥ 5; `tools/realism-v9.json` is the current
    `REALISM_FILE`, written once by package 11's measurement), and `tools/heldout-ladder.json`;
  - the built page in every form: `dist/index.html`, `dist/preview.html` and the offline file
    `dist/zed-atlas-offline.html` (each carries the guide's held-out rows in `window.ZREALISM`), and every scratch build
    of them;
  - `SPEC-HISTORY.md`;
  - the README's pathogen held-out results subsection, **lines 969–1009** with its markers (A35, H11); package 12 also
    never printed lines 961–968 (the subsection's heading and the lines before its first marker) and hashed 961–1009 as
    one range (A36), and package 13 does the same;
  - the capture files of package 11's measurement wrapper (deleted unread on 2026-10-18, A35).

  The task's own list adds `data/raw/owid-mpox*` and `tools/heldout-refs.mjs` (package 11's H1). Nobody prints
  `window.ZREALISM`.
- **Protected text.** Text nobody prints, quotes or edits by hand:
  - README lines 64–493 (the zombie realism results, inside "Test it");
  - README lines 961–1009 (above);
  - **the protected ranges of `src/app.js` as `tools/protected.mjs` defines them**, by name and token, never by line
    number: `guideRealism` (from the line after `gTable`'s closing line to the line before `function guideRegions`; its
    first top-level declaration is `dispText`, recorded in `test/fixtures/protected.json`), `guideHTML.g-real` (the
    `gSec('g-real'` call lines in `guideHTML`) and `guideHTMLPg.g-real` (package 11's pathogen "what was checked" body,
    written inline in that call); at `56679e3` `node tools/protected.mjs --ranges` prints 7347–7496, 7767 and 7894–7901
    of 10,218 lines. The filter also withholds every line within 10 of a range.

  **Package 13 never opens `src/app.js`.** A grep of it runs only as
  `grep -n … src/app.js | node tools/protected.mjs --filter src/app.js`, from the repository root. Facts about the page
  come from SPEC §5, the README outside the protected text, `docs/offline.md` and `docs/accessibility.md`.

  **Package 13 opens no built page**, not even for a walk-through: there is no logged exception to "no held-out file is
  opened" (§3.1; R-TR reviews on paper; a live walk-through is a B.2 human-pilot item).
- **K4 surfaces (held-out preset surfaces).** Package 12's K4 (`docs/package-12-plan.md:143-158`) treats package 11's
  SARS-like and mpox-like preset texts as held-out surfaces "until package 13 revisits the surfaces" (K4's own words,
  `:158`; A36 records the rule as standing "until package 13 revisits them", `SPEC.md:3739`; package 12's plan hands
  "K4's capture rule for the held-out preset surfaces revisited" to package 13 at `:1700-1702`), and
  `tools/protected.mjs` defines them (`K4_IDS`, `K4_TERMS`, `k4Texts`, `k4Holds`): the blurb, caveat and source strings
  of those two presets in `ZSim.PATHOGEN.PRESETS` (`PG_PRESETS`, `src/sim.js:4595`, located by name), and the three
  close-contact sentences of `ZTerms.PATHOGEN` (`setup.orders.contact`, `travel.contact`, `lock.contact`, in
  `src/terms.js`); in the page, the nine selectors of `test/fixtures/protected.json`'s `heldOutPresets`. A line "holds"
  a K4 surface when it contains one, or any 24 characters running of one, or a string literal of 12 characters or more
  that is part of one (`k4Holds`). They hold no held-out value, but printing them is logged as an exposure (A36). At
  `56679e3` `k4Holds` over `k4Texts` flags (counted by the finaliser, line numbers only):
  - **25 lines of `SPEC.md`:** 74 (§1.1, which P10-9 and the write-up's front matter rely on); 970, 1004 and 1054–1088
    (§2.14, mostly §2.14.3's literature table: 1054, 1064, 1066, 1068, 1069, 1078, 1083, 1084, 1086, 1088); 1164
    (§2.14.6); 1985 (§5.3); 2430, 2432, 2457 and 2459 (§5.11); 2935 (§7.6); 3693 (A35's step 9); 3878, 3882 and 3911
    (B.1); 3973 (B.2);
  - **4 lines of `README.md`:** 830, 832, 1024 and 1058;
  - **20 lines of `docs/package-11-plan.md`:** 234, 310, 333, 438, 678, 688, 690, 692, 693, 702, 707, 708, 710, 722,
    724, 781, 1051, 1387, 1390 and 1434;
  - none in `docs/package-12-plan.md` or in this plan.

  Some runs are shared with the shown presets' texts, but the check counts them, and package 13 follows the check. **S's
  edits touch K4-bearing sections:** its §1.1 bullet (line 74's section), and any edit in §2.14 or §5.11, are made by an
  in-memory script or through the withholding printer only, and a flagged line is never printed. The four preset
  **labels** are ordinary text. L1 (a) keeps K4 for package 13 (the revisit).
- **K and M.** Package 12's decisions are K1–K21 (its revised plan). Package 11's verification rows, also numbered K1–K9
  and M1–M10 (A35), are always written "package 11's row K2" (or "test K2") in this plan and in every package 13 text,
  so that the two series are never confused.
- **The withholding printer.** Package 13 reads `SPEC.md`, `README.md`, the plans and the docs **by section, through a
  withholding printer**: a scratch script that reads the file in memory and prints the requested lines, withholding
  README lines 64–493 and 961–1009, every line that `k4Holds` flags (over `k4Texts` read in memory from `src/sim.js` and
  `src/terms.js`), and every line naming the realism global. It comes in two strengths:
  - **The strict printer, the default for every agent:** it also withholds every line naming a held-out preset ("SARS"
    or "mpox", any case), as package 12's S's printer did from G4 (A36, `SPEC.md:3815`). L, T, I, F, R-TR, R-LX, R-H
    and R-L use only this one.
  - **The narrow printer, by exception:** W, R-M and R-C need the SARS-like and mpox-like rows of SPEC §2.14.3, the A35
    paragraphs on those presets' natural history and the B.1 items about them (the write-up's §7), so for those
    sections only they may use the printer without the preset-name rule. Each such read is logged in `heldOutReads`,
    by section and line range. The difference from A36's printer is deliberate and limited to those sections.

  Grep of a maintained source file runs through `node tools/protected.mjs --filter <file>`, which applies the same
  content checks and the held-out-name scan. This revision's planner used the narrow printer (§12.1); the critics' and
  the finaliser's reads are listed in §13.
- **Scratch folders.** Agents running in parallel share the session's scratchpad root. Every builder and reviewer works
  only in its own named subfolder (for example `scratchpad/p13-W/`), never writes to or lists the root, and never opens
  another agent's files or the extracts left by earlier packages at the root (`readme_801_968.txt`, which spans
  961–968, `readme_621_800.txt`, `readme_1010_1089.txt`, `a36.txt` and any `wp.mjs` there). A collision (another
  agent's file replacing one's own) is recorded in `heldOutReads`. Scratch files are deleted when the agent finishes.
- **Held-out sources (web).** Some sources are themselves the held-out reference data: WHO's summary table of probable
  SARS cases, and the WHO and Our World in Data mpox 2022 series. No agent fetches them, runs a web search on them, or
  reads any web page or search snippet about the international spread of SARS 2003 or mpox 2022 (dates, counts, country
  lists). They are cited only from the citation text SPEC §4.3 and §7.5 already record, marked "as recorded; not
  re-verified (held-out source)". A barred paper (§2's list) may have its bibliographic record resolved by DOI at
  Crossref or PubMed (title, authors, venue, year, DOI; never an abstract), each read logged. Reviewer reports carry no
  real-world SARS or mpox spread facts written from memory; R-H screens every report before it is pasted (§3.2).
- **Pre-registered.** In this plan and in every package 13 document, "pre-registered" means **pre-specified in package
  plans committed to the project's private git history before the measurement; not externally registered or
  independently time-stamped**. Each document states this qualification at its first use of the word.
- **Package 13 texts.** The eight new documents of §1.1 (`LICENSE`, `NOTICE.md`, `CITATION.cff`, `CHANGELOG.md`, the
  methods write-up, the review record, the guide and the handouts), plus the README's package 13 section (from its
  heading "## Documents, licences and citation (package 13)" to the end of the file), the README and `docs/offline.md`
  lines edited in place (§7.2) and A37. Item 15's extension (§8.1), D13-4 and D13-13 cover all of them.
- **`heldOutReads`.** Every builder's and reviewer's result carries a `heldOutReads` field listing its held-out-adjacent
  reads, a restarted agent's result included (A35's rule for packages 12 and 13; package 12 still had 16 agents without
  it, A36). **Reads made by tools count** (A36's final review): an agent that runs `node tools/spec-check.mjs`, the
  ledger re-point or its dry run, `test/docs.test.mjs`, item 15's README slice or a `vm` load of `src/sim.js` lists the
  tool reads that §8.3 names for it, even though nothing was printed.

---

## 0. Decisions (to be answered by Claude under the user's delegation)

Twenty decisions, L1–L20, numbered as in the first draft. Each has options and a recommendation. L14 now follows the
user's own decision and offers no alternative (it is kept to keep the numbering). Points that the standing rules already
decide are listed at the end and are not asked.

**L1. Scope.**
- **(a) Documents only.** Package 13 delivers:
  - the five deliverables;
  - spec and README pointers, and corrections of documentary text outside the protected text (L11), in `SPEC.md`,
    `README.md` and one sentence of `docs/offline.md`;
  - one new test file, `test/docs.test.mjs`, with its fixture `test/fixtures/p13-readme.json`;
  - the spec-check edits of §8.1 (item 15 extended, item 6 gains A37).

  The engine, observer, data, page, build, vendored files, outputs, smoke, `tools/protected.mjs`, package 12's fixtures
  and the existing tests do not change, and nothing is measured. Earlier plans handed package 13 items that would change
  the observer or the page. Package 11's final review already moved two of them to B.2 (A35, Later packages), and
  package 13 confirms them there:
  - per-disease reporting factors in the observer (`docs/package-11-plan.md:365-372`, J20 (b); **B.2 item 37**);
  - where pathogen results show in the page (J29 (b), `:487-495`; **B.2 item 46**).

  Package 12 handed package 13 two more (`docs/package-12-plan.md:1700-1702`):
  - **K4's capture rule for the held-out preset surfaces, revisited** (K4, `:143-158`). Package 13 keeps K4 (a) for its
    own work and texts: no package 13 text holds a K4 surface (D13-13); the guide names the SARS-like and mpox-like
    presets by their labels only and never uses them (L13); F's rehearsals never run them (§5.3); nobody captures, scans
    or screenshots them. Whether to relax the rule later (package 11's §6.9 allowed showing them after its measurement,
    `docs/package-11-plan.md:1499-1505`) is a new B.2 item for the user (§11.2). The write-up's literature table gives
    those presets' parameters in a form that passes the check (§2's §7).
  - **A licence for the project's own code** (`:1700-1702`): this package's L2.

  And one that the first draft also moved to B.2, which package 12 has since recorded:
  - the licence links, the neutral map disclaimer and the no-endorsement line in the fragment's help: package 12 gave
    the two lines and a Licences line for the vendored code to the offline file's help only (K20 (a), `:349-362`); the
    fragment is **B.2 item 51** (K20 (b)). Package 13 adds to it, as a new B.2 item, **the project's own licence and
    notice in both outputs** (the help, and the offline file's closing notices comment and SBOM), which a page and build
    change would need (§4.5).
- **(b)** (a), and the outputs also gain, in English, the project's licence notice, the licence links and modification
  statements for the data, and (in the fragment) K20's two lines. That is a page and build change:
  - it needs a build, and the smoke, which reads the built page (an exposure, SPEC §7.5);
  - package 12's English-identity fixture and its allow-list (`test/fixtures/en-identity.json`, U12-1) must be amended,
    and the offline file's body changes, so `SHA256SUMS` and the SBOM change;
  - a rebuilt offline file is a new offline version: under K5 it would take the prefix `zed-offline-13.` and start with
    no saved exercise (B.1 item 94).
- **(c)** (a), plus new analyses on the frozen engine that reviewers ask for, such as sensitivity runs. That is
  measurement work, with guarded runs and new results files.

*Recommendation: (a).* The brief freezes the engine, and (b) and (c) are each a package of their own. Both are recorded
in B.2 for the user (§11).

**L2. The code licence.**
- **(a) MIT** (SPDX `MIT`), the working assumption. The standard text is used verbatim (§4.1), with the copyright line
  of L3. It is permissive, short and OSI-approved, and it meets the Digital Public Goods Standard's licence requirement
  for software. It is the licence the UK Government Digital Service and the Home Office expect for their own code (GDS
  Way, "Licensing"; Home Office engineering standards, "Open source licensing"; both from search summaries, [V]). It is
  compatible with everything package 12 vendors, as `vendor/manifest.json` records it: d3 7.9.0 is ISC, and the code it
  bundles carries nine notices (d3-ease 3.0.1 BSD-3-Clause; d3-geo 3.1.1's GeographicLib code MIT; internmap 2.0.3,
  d3-delaunay 6.0.4, delaunator 5.0.1 and quickselect ISC; robust-predicates 3.0.2 Unlicense; d3-scale-chromatic 3.1.0's
  ColorBrewer schemes Apache-2.0; d3-array's port of CPython's `math.fsum` PSF-2.0), all carried in
  `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt` and the offline file's closing comment; topojson-client 3.1.0 is ISC;
  Archivo 5.3.0 and Newsreader 5.2.8 are OFL-1.1 with no Reserved Font Name; axe-core 4.13.0 (MPL-2.0) is a tools-only
  devDependency in neither output. MIT adds no condition that conflicts with these. Its "AS IS" disclaimer supports the
  intended-use statement. MIT cannot restrict use, so `ZExercise.USE` stays a notice, not a licence condition (§4.7).
- **(b) Apache-2.0.** It adds an express patent grant and a NOTICE mechanism, and is longer. Zed Atlas has no patent
  exposure. It is incompatible with GPLv2.
- **(c) MPL-2.0.** A file-level reciprocal licence: changes to Zed Atlas's own files must be shared, while combining
  with other code stays free. Some governments list it among the licences their administrations may use ([V]), but it is
  less familiar for a single-page tool.
- **(d) EUPL-1.2.** The EU's own copyleft licence. Its compatibility list includes MPL-2.0 and the GPLs. Of the options,
  it carries the most obligations.
- **(e) No licence yet ("all rights reserved").** The texts are prepared outside the repository and the user chooses at
  release.

Not offered: AGPL-3.0, which many organisations' policies restrict, and which adds nothing for a single page that
already ships its source to every browser; and any custom licence that restricts use, which would not be open source,
while government open-source policies require an OSI licence.

*Recommendation: (a), **flagged** for the user's end review.* The file sits on an unmerged branch of a private
repository and grants nothing to anyone until the user shares or publishes. Switching to (b), (c) or (d) before release
costs one file. A37 and the README's package 13 section say plainly that `LICENSE`, `CITATION.cff` and the CC BY 4.0
grant (L4) are **proposals**, and that merging `package-13` is what adopts them.

**L3. The copyright holder, authorship and AI disclosure.**
- **(a)** The copyright line is "Copyright (c) 2026 Stratos Samaras", matching the author of every commit (78 at
  `56679e3`, each authored "Stratos Samaras"). `CITATION.cff` lists the user as the only author.

  Every package 13 document carries a "How this was made" note. It says that the code, the data estimates, the
  specification, the documents and every internal review were produced by Claude agents (Anthropic's AI system) directed
  by the author, and that no external or independent review has taken place.

  Two questions are flagged for the user and not delegated:
  - **Other rights holders.** Whether any employer or other party holds rights in the work is the user's question.
  - **AI-generated material.** Its copyright status is uncertain in some jurisdictions. The US Copyright Office's report
    "Copyright and Artificial Intelligence, Part 2: Copyrightability" (January 2025) is one source, [V]. MIT still gives
    users clear permission and the disclaimer.
- **(b)** Also list "Claude (Anthropic)" as an author entity in `CITATION.cff`. Against it: COPE's position statement on
  authorship and AI tools (2023, [V]) and most journals do not accept AI systems as authors, and listing one misstates
  who is responsible.
- **(c)** Name "Zed Atlas contributors" as the copyright holder.

*Recommendation: (a), **flagged**.*

**L4. The licence for the documents and for the project's own data.**
- **(a) CC BY 4.0**, for two kinds of material:
  - **The documents:** the methods write-up, the review record, the facilitator guide, the handouts, the changelog, the
    README, SPEC, `docs/offline.md`, `docs/accessibility.md` and the plan texts.
  - **The project's own contributions to data:**
    - the curated border classes;
    - the sea-route curation;
    - the country estimates;
    - the region curation;
    - `data/pathogens.json`'s provenance table.

  Values derived from upstream data keep their upstream terms and attribution:
  - CC BY 4.0: GeoNames, the World Bank, GHS-POP;
  - public domain: Natural Earth, NOAA, BTS, the CIA World Factbook.

  Three exceptions, stated in `NOTICE.md`'s scope map:
  - **`data/airports.json` gets no grant.** Its origin is unrecorded for 359 of 383 rows, and offering a possibly
    ODbL-derived database under CC BY would breach ODbL §4.4 on publication. Its terms are "not asserted; origin
    unrecorded (B.1)", for the file and for its copies inside ZDATA, the `tools/baseline-v*/zdata.json` files and the
    outputs.
  - **Figures derived from OpenFlights or OpenStreetMap** that existing documents may hold (README, `SPEC*.md`, `tools/`
    results files) are excepted from the CC BY grant and stay under ODbL's Produced Work terms (§4.4).
  - **`vendor/`** keeps each file's own licence (§4.6); nothing in it is the project's.

  The handouts are written in the project's own words, not adapted from WHO templates. WHO's publications are CC
  BY-NC-SA 3.0 IGO, so an adaptation would have to carry NC-SA and WHO's adaptation disclaimer.
- **(b)** MIT for everything original (code, documents and own data): one licence, but an unusual one for prose and
  data, and no attribution standard that data users recognise.
- **(c)** CC0 for the project's own data. Its files mix in CC BY upstream values, which cannot be dedicated to the
  public domain.
- **(d)** ODbL for the project's own data. It is share-alike for databases and mismatched with the CC BY upstream.

*Recommendation: (a), **flagged**.* CC BY 4.0 is what WHO's own data terms and the Digital Public Goods Standard
(content and data) accept. Its attribution duty matches the upstream licences.

**L5. The form of the licence notice.**
- **(a)** One root file, `NOTICE.md` (§4.2), with seven sections:
  1. What each licence covers, path by path.
  2. Every data source: its licence with the licence's URI, its attribution line and a modification statement (CC BY 4.0
     §3(a)).
  3. The test-only references, carved out by path.
  4. The vendored and runtime code and fonts, by reference to package 12's `vendor/manifest.json`,
     `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`, the licence files beside each vendored file, the SBOM
     `dist/zed-atlas-offline.cdx.json` and `dist/SHA256SUMS` (each named by path; none opened by package 13 except the
     manifest and the notices file), and the fact that neither output yet carries the project's own licence notice
     (B.2).
  5. The ODbL notices for OpenFlights and OpenStreetMap, carried unconditionally, with the ODbL §4.6 offer, and what was
     used but not shipped (§4.4).
  6. The no-endorsement statement and the map disclaimer.
  7. A privacy note, and the intended use as a notice.

  The README gains a pointer (§7.2). SPEC §4.3 gains the code and documents licence rows and points to the notice.
- **(b)** Split files: `NOTICE` (short, plain text), `DATA-LICENCES.md` and `THIRD-PARTY-NOTICES.md`.
- **(c)** (a), plus a machine-readable `REUSE.toml` (path annotations, REUSE specification 3.x) and a `LICENSES/`
  directory with each licence's text:
  - Annotations by path need no header in any source file. A header in `src/sim.js` would change frozen engine bytes, so
    headers are impossible there anyway.
  - The checker, `reuse lint`, is a Python download.

*Recommendation: (a).* One file is easiest for a government reviewer to read. (c) goes to B.2 for publication.

**L6. `package.json`.**
- **(a)** Add `"license": "MIT"` in place after `"version"` (one new line). `"private": true`, the name `zombie-sim`,
  the description, `"version": "0.1.0"`, the scripts and the devDependencies stay. The mismatch between that version,
  the v-tags, `ZSim.VERSION` "5" and `ZSim.PATHOGEN.VERSION` "1" becomes a known limit, because changing it is a release
  decision. No test pins `package.json`'s key list: spec-check item 16 reads only its scripts
  (`tools/spec-check.mjs:610-614`), and `test/vendor.test.mjs:128-130` reads only the axe-core pin and the absence of
  runtime dependencies. `package-lock.json` is not edited (npm adds the field to its root entry at the next install;
  harmless, recorded).
- **(b)** (a), and also `"version": "14.0.0"`: a release-like change.
- **(c)** No change.

*Recommendation: (a).* Under L2 (e) it is (c).

**L7. Where the methods write-up lives, and its format.**
- **(a)** `docs/methods.md`, in GitHub-flavoured Markdown:
  - Equations go in GitHub math blocks. Each is followed by a plain-text form and by its SPEC section and code anchor,
    so a viewer that does not render math still shows it.
  - A one-page "At a glance" section opens the document, for trainers and WHO staff.
  - The review record is a separate file, `docs/methods-review.md`.
  - Package 13 builds no PDF and no print stylesheet. A print or PDF edition is a B.2 choice for publication.
- **(b)** (a), plus an HTML rendering with a print stylesheet made by a new tool. That needs a Markdown renderer: either
  a new dependency (a download) or a hand-written converter.
- **(c)** (a), plus a PDF made with pandoc and LaTeX: tools outside the repository, which need downloads and cannot be
  rebuilt with the project's own toolchain.
- **(d)** A claude.ai artifact. It sits outside the repository, and publishing it is a send, which the brief rules out.

*Recommendation: (a).*

**L8. The structure of the methods write-up.**
- **(a)** The brief's sections, in its order (§2):
  - The model sections are organised by the ODD protocol's elements (Grimm et al. 2020, [V]): purpose; entities and
    state variables; process overview and scheduling; design concepts; initialisation; input data; submodels. An
    appendix gives an ODD cross-reference table.
  - The validation section uses the ISPOR–SMDM vocabulary (Eddy et al. 2012, [V]) in full: verification, face validity,
    cross validity, external validation (**dependent**, on data used in building or choosing the model, and
    **independent**, on data not used), and predictive validation. Each check is then named for what it is, and a test
    of the code is never called validation. Cross validity (comparison with another model) and predictive (prospective)
    validation were not done, and the write-up says so.
  - The record of model development and testing is mapped to TRACE (Grimm et al. 2014, Ecological Modelling 280:129–139,
    doi 10.1016/j.ecolmodel.2014.01.018, [V]): where SPEC, the plans and the A-records document each TRACE element. A
    STRESS-ABS map (Monks et al. 2019, Journal of Simulation 13(1):55–67, doi 10.1080/17477778.2018.1442155, [V]) is
    optional for W.
  - Appendices:
    - an EPIFORGE 2020 map (Pollett et al. 2021), used **only as a map of what is not claimed**: EPIFORGE is the
      reporting guideline for epidemic forecasting and prediction studies, and a reader from that field will look for
      its items. The map gives where the document answers each item, or why the item does not apply, since Zed Atlas
      makes no forecast;
    - a parameter classification: every constant in one class (data; literature, value taken from a source; literature,
      value only bracketed by a source; calibrated; design, meaning no recorded calibration), with its source (§2,
      §3.5);
    - a bibliography.
- **(b)** A free, engineering-led structure, like SPEC.
- **(c)** A journal-article format (introduction, methods, results, discussion).

*Recommendation: (a).* Modellers recognise ODD, and TRACE is ODD's companion for the development and testing record.
Eddy's vocabulary keeps verification apart from validation, and dependent apart from independent validation. The
EPIFORGE map shows what has not been done instead of implying that it has.

**L9. How the held-out results are reported, with nobody reading held-out material** (the brief's required solution).
- **(a) Pointer only.** The write-up states the method in full:
  - the instrument, the sets, origins, months, t0s, folds, exclusions and seeds;
  - the bootstrap, the baselines and the paired Δ;
  - SPEC §7.5's rule and its clauses, package 11's H1–H11 and EF-18, the guard with its extensions, the interlock and
    the exposure log, with its disclosed exposures (A6's prototype; entry 47's Δρ exposure of the zombie rows; the
    further exposures A35 records, §2's §9.5);
  - package 11's pre-registered expectations, verbatim (`docs/package-11-plan.md:1350-1356`; no line of them holds a K4
    surface), and the operational readings fixed before the README subsection was written (A35, H11: what "includes 0",
    "the weakest" and "fails" mean, and "report only" for rows with no expectation);
  - the fixed sentence rules by which the page turns the zombie numbers into verdicts (SPEC §5.8 item 8);
  - every held-out row id (SPEC §7.5).

  It then says where the results are:
  - **The zombie rows:** the README's realism results, protected text inside the "Test it" section (which starts at line
    17; the protected lines are 64–493, after the run instructions of lines 17–63), before "Publish it" (line 495). The
    write-up locates them by those two headings, never by printing them, and links only to the "Test it" heading.
  - **The pathogen rows:** the README's held-out results subsection, lines 969–1009 between the markers
    `<!-- p11-heldout-begin -->` and `<!-- p11-heldout-end -->`, inside "Pathogen mode (package 11)" (line 828), as A35
    records it. The write-up links only to the "Pathogen mode (package 11)" heading.
  - **Also:** `REALISM_FILE` (package 11's `tools/realism-v9.json`, `build.mjs:54`), and the measurement's date and
    commit (2026-10-17 UTC, `7d890c4`; A35).

  The write-up states that the results are reported there "good or bad" (SPEC §7.5). It holds no held-out value and no
  held-out verdict. It also states three things that limit what the pointer can vouch for:
  - **The held-out set has been re-used.** Zombie held-out rows were computed at every data freeze (SPEC §0.3's files:
    `realism-v4-full`, `-v5` to `-v8`, and the held-out ladder; A6's prototype also printed them), each on a changed
    model and each published in the README, where the project's director saw it before directing the next package.
    Package 11's measurement (`-v9`) found the zombie rows identical to v8's and measured the pathogen held-out rows
    once, after a freeze. It is a test set reported repeatedly, not a single untouched one, even though no agent tuned
    on it. W counts the measurements from SPEC §0.3's file list and the A-records, never from the files.
  - **No package 13 reviewer assesses the held-out results,** their interpretation, or whether the write-up's §9.5
    agrees with the README's protected text. That text may still carry the stale airport-baseline claim (L11). The
    write-up names the package that last reviewed it, from the A-records (or "not recorded").
  - **In-sample agreement is partly by construction** (A20), so the held-out pointer gets equal prominence wherever
    in-sample numbers appear (§2's §0 and §9).

  So:
  - every reviewer can read it, and it is not a held-out surface;
  - writing it needs no exposure, and no file gains held-out rows;
  - the user reads the results at the end review, in the README, where they already are.

  A release copy with the numbers inserted is a B.2 choice for publication, made by the script of (b) when the user
  decides.
- **(b) Pointer plus a protected appendix.** An in-memory script, `tools/methods-heldout.mjs`, reads `REALISM_FILE` and
  writes `docs/methods-heldout.md`: each held-out row's `display` verbatim, with its verdict by the fixed rules. It
  prints only pass or fail, is tested on a synthetic in-memory reference only (package 11 H7's pattern), and logs one
  exposure entry. Reviewers never read the output. Its costs:
  - **A duplicate surface.** It creates a new held-out surface that repeats values the README already holds.
  - **Registration.** The new file must be registered in SPEC §0.3 and in spec-check; `tools/protected.mjs`'s filter
    already treats every document as unknown and prints none, but N-1's fixture and the README rules would not cover it.
  - **The guard.** Its byte rule covers only `.json`, `.html` and `.htm` (SPEC §7.5), so a `.md` file is caught only by
    path. Adding the path means editing `tools/heldout-guard.mjs`, which is in package 11's freeze
    (`tools/pathogen-freeze.json`, sha256 prefix `9cf7efdd`; P11-F) and its held-out dependency set (H10, SPEC
    §2.14.15). After package 11's measurement that change is forbidden.
- **(c) Values inline in `docs/methods.md`.** The document would itself become a held-out surface: the modeller, trainer
  and citation reviewers could not read it, and every later reader would be exposed. Rejected.

*Recommendation: (a).* It is the only option that adds no exposure, no new held-out surface and no change to a frozen
instrument, and it is one of the brief's own suggested solutions. The held-out section stays complete on method,
expectations and where to look, and §2's §9.6 explains to readers why the numbers are not repeated.

**L10. How in-sample numbers enter the documents.**
- **(a)** Verbatim from the in-sample source files:
  - Each value is quoted as its row's `display` string, with the row id beside it.
  - The files are read only under the guard (`node --import ./tools/heldout-guard.mjs`), which refuses any file whose
    bytes hold `"heldOut": true`.
  - Test D13-4 re-reads the files under the guard and checks every quoted display against its row (§8.2).
  - Values never come from `REALISM_FILE` (a held-out file), the built page, protected README text, `SPEC-HISTORY.md` or
    a commit body.
  - Pathogen values come from `tools/realism-p11-pathogen.json` and `tools/p11-design-check.json` and, for the report
    rows those files hold without a `display`, from A35's predictions-against-results table, which holds in-sample
    values only (cited as "A35", checked by R-C).
  - The same form and the same check (D13-4) apply to in-sample numbers in the README's package 13 section and in A37.
- **(b)** Typed by hand from SPEC and the A-records.

*Recommendation: (a).*

**L11. Correcting existing text that the mappers found stale or overstated.**
- **(a) Fix what is outside the protected text, record the rest.** Three groups of corrections, in place (no line added
  or removed), each checked by S or I against its source:
  - **SPEC B.1 #19, its COVID clause only** (`SPEC.md:3840`, still present at `56679e3`). Its first sentence reads, as
    this revision's planner printed it through the filter below: "**In-sample arrival order.** The air network was
    chosen on the COVID and H1N1 references, so those scores are in-sample, and on COVID the airport-size baseline beats
    the model;". The clause is stale. It becomes what the zombie in-sample rows show, with no inference the rows do not
    support: "`covid.rho` 0.798 [0.742–0.839] (n=170) against the airport-size baseline's `covid.basePax` 0.772
    [0.712–0.817]; no paired comparison is computed for the zombie instrument in-sample, so the model is not shown to
    beat this baseline, nor the baseline the model, and arrival order largely reflects hub size"
    (`docs/package-11-plan.md:814-824`; the displays re-read under the guard by this revision's planner). Two
    overlapping 90% intervals of correlated statistics on the same countries do not show that the data cannot separate
    them, so that wording is not used; `tools/realism-p9-after.json` has no paired model-minus-baseline row for COVID-19
    or H1N1. (Pathogen mode's in-sample rows do compute a paired Δ against the airport-size baseline,
    `pathogen.covid.map` and its siblings; the write-up reports them, §2's §9.3, and B.1 #19 points there.)
    - S re-reads every value under the guard.
    - S edits only that clause. S finds it by an in-memory search for the stale phrase and prints only the sentence that
      holds it, through a filter that prints nothing (only a count) if the sentence contains "held", "sars", "mpox",
      "out-of-sample" or a three-decimal number that is not an in-sample display. Any other clause of #19 stays
      untouched and unread, and A37 records that.
    - If the sentence is suppressed or not found, S stops (§10.2) and the correction is recorded in A37 and B.1 instead.
    - **The page's own guide sentence is not corrected, and is not right either** (finaliser, critic 2's S4). SPEC §5.8
      (`SPEC.md:2239`) shows that the page computes it from the point estimates only: when `covid.basePax`'s ρ exceeds
      `covid.rho`'s it says the naive rule "still beats the model", otherwise that the model "beats the naive rule".
      With `covid.rho` above `covid.basePax` it therefore tells every reader that the model beats the airport-size
      rule, which is the over-reading this correction removes from B.1 #19: no paired comparison is computed. The page
      is frozen, so this becomes a new B.1 limit and a new B.2 item (a page change, §11), and a sentence in the
      write-up's section 9.3.
  - **The airports and OpenFlights statements** (reworded by the finaliser, critic 2's M1: **"ODbL" stays in both SPEC
    lines and in README:523**, because spec-check item 5 matches `LICENCE_RES`'s `/ODbL/` in the data files' `source`,
    `licence` and `about` fields against the text of SPEC §4.3 (`tools/spec-check.mjs:382-407`), and
    `data/borders.json`'s `source` field names ODbL; at `56679e3` "ODbL" occurs in §4.3 only on these two lines, 1874
    and 1886):
    - SPEC §4.3's airports row (`SPEC.md:1874`): "facts, cited in the file" and "Nothing derived from OpenFlights (ODbL)
      is shipped" become: 24 rows carry a source (8 operators' published totals and 16 design estimates, `src.estimate:
      true`); the other 359 rows were compiled before version control and record none, so it cannot be shown from the
      repository that none derives from OpenFlights (ODbL) (B.1).
    - SPEC §4.3's bullet "Nothing derived from OpenFlights or OpenStreetMap (both ODbL) is shipped" (`SPEC.md:1886`) and
      the README's same first sentence (README:523) become: "No OpenFlights or OpenStreetMap (both ODbL) file is shipped
      or read by any build pipeline; the 359 airport rows compiled before version control record no source, so it
      cannot be shown from the repository that none derives from OpenFlights (ODbL) (`NOTICE.md`)." The rest of each
      line is unchanged. The first draft's "no OpenFlights file was used to build the shipped data" is not used: it
      would contradict this plan's §4.4 ("cannot be ruled out from the repository") for those rows. README line 523
      also names the held-out references' sources (no data), so I edits it by an in-memory script that prints nothing.
    - The README's small-airports row (README:517) is accurate and stays.
  - **"No licence yet" statements,** which become stale once `LICENSE` exists on the branch: SPEC §4.3's last sentence
    (`SPEC.md:1908`), B.1 item 106 (`SPEC.md:3936`), README:1128's last sentence, README:1175, and `docs/offline.md`'s
    sentence in §1 ("Zed Atlas's own code has no licence yet; one is planned (package 13)"). Each says instead that a
    licence is **proposed** in package 13 (MIT in `LICENSE`; CC BY 4.0 for documents and own data in `NOTICE.md`),
    adopted only when the user merges `package-13`, and that neither output yet carries the project's own notice, so
    `LICENSE` and `NOTICE.md` must travel with a distributed offline file (B.2). B.1 item 106 is reworded to that limit.

  What cannot be edited is recorded, not edited, in B.1 and A37:
  - protected README text, which may carry the same stale airport-baseline claim (for the user's end review);
  - the comment in `tools/heldout-guard.mjs` that names `tools/realism-v5.json` (`:54`), a frozen instrument (P11-F,
    H10);
  - the `src/sim.js` header's "orders martial law on day 27 on its report of day 23" (`src/sim.js:438-439`) against the
    README's "orders martial law on day 24, on its report of day 23, in force from day 27" (README:660) (frozen engine);
  - the `src/sim.js` header record's DC-2 attack rates, "15.3% · 0.35%" (`src/sim.js:465`), against the design-check
    file's 15.2% · 0.34%: a misrounding A35 records ("misrounds DC-2's first two attack rates", `SPEC.md:3459`), frozen
    with the engine (package 11's freeze and its held-out dependency set, H10);
  - the page's guide sentence on the airport-size rule (SPEC §5.8, `SPEC.md:2239`; above), frozen with the page;
  - the missing per-row sources (data frozen);
  - the help of the already-published v11 artifact, which lacks CC BY licence URIs and modification statements: a live
    attribution gap for the user to decide on. Nothing is republished (B.2);
  - both outputs' help and the offline file's closing notices comment, which name only third-party licences
    (`src/index.html:164` for the offline help's Licences line): the project's own notice needs a page and build change
    (L1 (b), B.2);
  - package 11's and A35's descriptions of package 13 as "Claude's draft plan (2026-10-16, awaiting the user's review)"
    (README:1089, A35's Later packages, B.2 items 37 and 46): historical and still true in substance; the package 13
    section of the README says what was committed.
- **(b)** Record everything as known limits and edit nothing.
- **(c)** (a), and also fix protected README text by an in-memory script. That means editing text nobody may read, which
  cannot be checked.

*Recommendation: (a).*

**L12. The review agents and how their findings are handled** (§3).
- **(a)** Two reviewers with fixed briefs:
  - **R-M**, briefed to take the perspective of an epidemic modeller from outside the project (metapopulation and
    air-travel spread models, outbreak-response modelling, model-validation practice). The brief never calls R-M
    "independent", because the review record's label says "not independent";
  - **R-TR**, briefed as a public-health emergency trainer (WHO simulation-exercise and after-action-review practice,
    IHR (2005)).

  Three checkers:
  - **R-C**, every citation and fact;
  - **R-LX**, licences, attribution and endorsement wording;
  - **R-H**, the held-out auditor.

  How the review runs:
  - **Rounds.** There are two rounds. Each reviewer is a fresh agent that wrote nothing it reviews, and R-M and R-TR do
    not see each other's first-round reports. R-H screens every report for held-out material and K4 surfaces before W
    pastes it (§3.2). R-H and R-LX also review the README's package 13 section and A37 before G4 (§9). Every reviewer's
    result carries `heldOutReads`.
  - **Dispositions.** Every finding gets exactly one: fixed in the documents; recorded as a known limit (the write-up's
    §10 and SPEC B.1); recorded as an open choice (B.2: anything that needs a change to the model, data or page, or a
    new analysis); or declined with a reason.
  - **Disagreements** are recorded side by side in `docs/methods-review.md`. The orchestrator resolves each by the
    conservative rule: the weaker claim, or the added limit.
  - **Labelling.** Every review is labelled "internal review by Claude agents; not independent; not external peer
    review". The record also says that every reviewer is the same AI system as the writers, working under the same
    project rules and framing, so blind spots are likely shared, and that no reviewer assessed the held-out results
    (§3.3).
  - **Preparation for an external review.** `docs/methods-review.md` ends with an external review brief: the questions,
    materials and exclusions a human modeller, a trainer and counsel would receive under B.2. The internal review is
    preparation for an external review, not a substitute for one.
  - **The engine stays frozen.** A finding that the model is wrong becomes a limit or an open choice, never a change.
- **(b)** One combined reviewer.
- **(c)** (a), plus a human external review. That sends material to someone, which is not delegated. It goes to B.2,
  with the external review brief of (a) ready for it.

*Recommendation: (a).*

**L13. The facilitator guide's scope** (§5).
- **(a)** A guide for running a 2–3 hour tabletop with exercise mode, in zombie or pathogen mode. It contains:
  - **The scenarios.** One fully worked sample (zombie mode, International cell, six weeks, one week per turn) and one
    variant (pathogen mode, Country cell), with the COVID-19-like preset recommended and the 2009 H1N1-like preset
    offered only with a stated warning that its official figures are far clearer and faster than in 2009 (§5.1 item
    8 (b)).
  - **Running the session.** Agendas for 150 and 180 minutes, each with 10 minutes of contingency, plus a variant with
    fewer, longer turns; roles; a preparation checklist, with package 12's offline file for locked-down networks; the
    room and projector safety; accessibility.
  - **Content.** Inject ideas mapped to the seven inject kinds, in a table in the style of a master scenario events list
    (MSEL), plus injects the facilitator voices; debrief questions tied to IHR (2005) articles and to WHO's
    simulation-exercise and AAR guidance (cited, not adapted).
  - **Outcome bias.** Decisions are judged on process (the information used, timing, rationale, notification), never on
    the simulated result. Each counterfactual is one stochastic run, and the size of every intervention's effect is a
    design value, so simulated outcomes are not evidence for or against travel restrictions or coercive measures (§5.1
    item 10).
  - **Practicalities.** Evaluation; the limits; data protection.

  The guide's own examples never use the SARS-like or mpox-like presets, and it names them only by their labels: their
  texts are K4 surfaces (`docs/package-11-plan.md:1499-1505`; package 12 K4; L1). Every sample is checked by a headless
  rehearsal under the guard (§5.3).
- **(b)** A short quick-start only.
- **(c)** (a), plus a full exercise programme (design workshops, a master scenario events list (MSEL) tool, multi-day
  exercises). That is beyond the tool.

*Recommendation: (a).*

**L14. The facilitator guide's languages.**
- **(a) English only.** The guide, the handouts and every package 13 text are in English, as both outputs are. The guide
  says so plainly and notes the deferral: Arabic and French were dropped for now by the user's own decision of
  2026-10-18 ("we should drop arabic and french for now"); the conditions for reviving each (Arabic as its own package
  once a partner commits to a pilot and can supply a native public-health reviewer, French likewise if a francophone
  partner appears) were the orchestrator's proposal, which the user did not state, and stay proposed, for the user's
  review (A36, B.2 item 47). It names Edge's built-in page translation only as package 12 does: an untested stopgap that
  sends page text to a cloud service and is often disabled by policy (`docs/offline.md` §8). Editions of the guide and
  the handouts in other languages belong to that later localisation package (B.2 item 47, extended, §11.2).

The first draft's options (b) (English with draft French and Arabic handouts) and (c) (the whole guide in three
languages) are **withdrawn**: they rested on package 12's draft translations, glossary and review process, none of which
exists, and offering them would reopen the user's decision.

*Recommendation: (a).* This is not a delegated choice: it follows the user's own decision of 2026-10-18, and A37 records
it as such.

**L15. The handouts' format.**
- **(a)** One static HTML file, `docs/facilitator/handouts.html`, readable on screen as well as in print:
  - no script and no external request; system fonts only;
  - an inline print stylesheet for A4 (Letter noted), one handout per printed page, light colours only;
  - blank fields to fill in by hand;
  - `lang="en"`, headings in order, and table headers, so it reads in a screen reader.

  Test D13-8 checks it.
- **(b)** Markdown handouts. They print poorly, with no page breaks.
- **(c)** PDFs. They need a toolchain, and binary files are hard to review or compare.

*Recommendation: (a).*

**L16. `CITATION.cff`** (§6.1).
- **(a)** CFF 1.2.0 at the root, with these fields:
  - `type: software`, `title: "Zed Atlas"`, `version: "v14"` (package 12's accepted head, `56679e3`);
  - `authors`: the user (L3);
  - `license: MIT`, one id only, because a list means "or";
  - `message` and `abstract`, which carry the intended use and the AI disclosure;
  - `keywords`;
  - `references`: the data sources that need attribution.

  It omits `date-released` (unreleased; the user sets it at release, with the tag), `repository-code` and `url` (a
  private repository) and any DOI.
- **(b)** (a), with `date-released` set to package 13's acceptance date and `repository-code` set to the private URL.
- **(c)** No `CITATION.cff` until release.

*Recommendation: (a), **flagged*** (the version naming and the author line).

**L17. The changelog** (§6.2).
- **(a)** `CHANGELOG.md` in the "Keep a Changelog" 1.1.0 style, newest first:
  - **The entries:** "Unreleased: documents (package 13)"; v14, v13 and v12 (packages 12, 11 and 10, accepted at
    `56679e3`, `89d2ead` and `5227a32`, unreleased); then v11 back to v4, each with its tag's date. v1–v3 were never in
    git (§6.2).
  - **Each entry** says what changed for users, for the model (whether results changed: the engine and ZDATA hashes),
    for data and for validation. For validation it states which measurements ran and whether held-out rows were
    measured, yes or no, never a value. It names the A-records.
  - **The sources:** tag annotations, SPEC Appendix A and the plans' scope sections.
  - **Commit bodies are never printed.** The first draft's model mapper found 21 commit messages that mention held-out
    terms, one of them (`58cacb7`) with numbers, and package 11's later bodies describe its held-out measurement
    (package 12's plan §4.7, its "Git history" rule, `docs/package-12-plan.md:1283`). Commit subjects and tag
    annotations are read only through one filter that drops any line containing "held", "sars", "mpox",
    "out-of-sample" or any three-decimal number, and prints only the count of lines
    it dropped.
- **(b)** A changelog generated from `git log` subjects.

*Recommendation: (a).*

**L18. Tests and checks** (§8).
- **(a)** spec-check stays at 17 items:
  - item 15 extends to the package 13 texts (the README's package 13 section and the in-place lines included), with the
    same rule plus one suppression that applies to those texts only, never to `SPEC.md` or `SPEC-MAP.md` (§8.1);
  - item 6 gains A37;
  - item 4 sees `test/docs.test.mjs` through §0.2.

  A new `test/docs.test.mjs` adds D13-1 to D13-13 (D13-13, new in this revision, applies `tools/protected.mjs`'s K4 and
  protected-text checks to the package 13 texts). `test/spec.test.mjs` is unchanged and still asserts 17 items.
- **(b)** A new item 18. `test/spec.test.mjs`'s pinned count would then change.

*Recommendation: (a).*

**L19. WHO and IHR citations and wording.**
- **(a)** Five rules:
  - **Verification.** R-C checks every WHO or IHR reference against WHO's own page or WHO IRIS: title, document code,
    year, ISBN and licence, with the URL and access date. A reference not verified is marked "[unverified]" or dropped.
    The held-out sources ("Words used throughout") are the exception: they are cited as SPEC §4.3 and §7.5 record them,
    marked "as recorded; not re-verified (held-out source)", and nobody fetches or searches them.
  - **IHR text.** IHR articles are cited from the third edition (2016, ISBN 978-92-4-158049-6). Where an article
    changed, the 2024 amendments are named: WHA77.17, adopted 1 June 2024, in force from 19 September 2025 for most
    States Parties, [V]. The amendments apply differently by State: some States rejected them or entered reservations,
    and for some the date is 19 September 2026 (a date now past), [V]. "As amended" is used only where verified. Debrief
    questions refer to "your country's obligations" and never claim that a provision applies to every State.
  - **Wording.** The guide says it "draws on WHO guidance (cited)". It never says "WHO-endorsed", "WHO-compliant",
    "aligned with WHO" or "validated". No WHO emblem or logo is used. Quotations are short and cited.
  - **In-world texts** in the handouts never name real organisations (SPEC §1.1): they say "the international health
    body" and "health authorities". The guide's references and debrief questions may name WHO.
  - **Logged reads.** Reading the IHR text touches Annex 2's list of always-notifiable diseases, which includes SARS.
    Each such read is logged as trivially SARS-adjacent.
- **(b)** Cite from the mappers' search summaries without checking.

*Recommendation: (a).*

**L20. Release and the repository's privacy.**
- **(a)** Package 13 is committed on `package-13` and pushed to the private remote as a backup, as packages 10–12 were
  (`origin/package-10` to `origin/package-12` exist). Before each push, a read-only `gh repo view --json visibility`
  confirms that the remote is still private; if it is not, or if the check cannot run (`gh` missing or not
  authenticated), nothing is pushed (§10.2). No pull request is opened. The
  repository has no `.github` workflows (checked by the first draft's critic; `git ls-files` at `56679e3` lists none),
  so a push triggers nothing. The following are not done, and each is the user's decision (B.2):
  - merging, tagging or republishing (including distributing the offline file);
  - making the repository public;
  - minting a DOI, depositing in Zenodo or applying to the Digital Public Goods registry;
  - commissioning an external review;
  - sending anything to anyone.
- **(b)** Merge and tag under the delegation. Package 10's D22 already decided otherwise, so this is not offered as a
  real choice.

*Recommendation: (a).*

**Not asked, because standing rules, the delegation or the user's own decision decide them:**
- **Frozen files.** `src/**` (`src/sim.js` equal to `tools/baseline-v9/sim.js`; `src/official.js`; `src/terms.js`;
  `src/exercise.js`; `src/app.js`; `src/index.html`; `src/styles.css`), ZDATA, `data/**` (except the two `exposures`
  arrays), `data/pathogens.json`, `build.mjs`, `vendor/**`, `dist/**`, `.gitattributes`, `tools/protected.mjs`,
  `tools/en-identity.mjs`, `tools/pathogen-freeze.json`, package 12's fixtures, and every frozen results file do not
  change. A need to change any of them is a stop (§10.2), never an edit.
- **Held-out rules.** No held-out file is opened. README lines 64–493 and 961–1009 are never printed, `window.ZREALISM`
  is never printed, and package 13 never opens `src/app.js` (greps only through
  `node tools/protected.mjs --filter src/app.js`, from the repository root). No K4 surface is printed, quoted or written
  into a package 13 text. Every held-out-adjacent read is logged in both references' `exposures`, by an in-memory append
  that prints only "appended": the orchestrator writes one entry for the planning reads (§12) in the plan commit, and I
  writes one at acceptance.
- **How files are read** (lessons of A35 and A36, binding on every builder and reviewer):
  - `SPEC.md`, `README.md`, the plans and the docs only by section, through the strict withholding printer (the narrow
    one only by the exception "Words used throughout" states);
  - no grep over a whole file that holds a protected range, unless it runs through the printer: even a fixed-token
    `grep -n -o` over the whole README prints line numbers inside 64–493 and 961–1009, which tells the reader that a
    protected line holds the token (the finaliser's own lapse, §13);
  - every agent's scratch files only in its own named subfolder ("Words used throughout");
  - a maintained source file (`src/*.js`, `src/index.html`, `build.mjs`, `tools/*.mjs`, `test/*.mjs`) only by a grep
    through `node tools/protected.mjs --filter <file>`, or by a fixed-token `grep -n -o` that prints tokens and line
    numbers only, or by a Read window checked just before it (counts only) to hold no K4 surface, no held-out-name line
    and no protected line; `src/sim.js`'s `PG_PRESETS` block (`:4595`, located by name) and its header record's
    held-out-handling lines are never printed;
  - no recursive grep, and no glob that reaches a held-out file (`tools/*.mjs` includes `tools/heldout-refs.mjs`;
    `tools/*.json` the realism files; even `wc -l` over such a glob is a read);
  - README hunk headers only through `node tools/protected.mjs --filter` or with the `@@` tail cut inside the pipeline
    (git's function-context heading printed the opening of README line 493 at package 12's G4, A36);
  - no `git archive` or worktree of a tree that holds the held-out files;
  - git history by subject only (`git log --format='%h %s'`), never `git show` or `git log -p` on `README.md`, never a
    commit body.
- **The statement.** `ZExercise.USE` appears exactly twice in the README (lines 3 and 673; P10-9,
  `test/exercise.test.mjs:1468-1469`), so no README edit quotes it. The new documents may quote it, verbatim only
  (D13-10).
- **No inserted README lines.** No line is inserted or removed in the README before package 13's appended section (after
  line 1191). Protected ranges are compared by hash in memory (package 12 §4.7, §7.2; A36's G4 and acceptance).
- **No byte budget** for spec text (A33).
- **No heavy runs while planning.** Nobody runs `npm test`, the smoke or `npm run build` during planning. During the
  package nobody runs the build, the smoke, the realism harness, the identity suite or `tools/en-identity.mjs`: package
  13 changes none of their inputs (§1.2).
- **Quiet machine.** Timings are judged on a quiet machine with a 1-minute load of 3.0 or less (SPEC §7.7).
- **The user's localisation decision** (2026-10-18) stands: nothing is translated, and a proposal to add a language is
  declined and recorded under B.2 (§10.2), as package 12 did.

### 0.1 The answers (to be recorded by the orchestrator before the plan commit)

**L1 (a), L2 (a), L3 (a), L4 (a), L5 (a), L6 (a), L7 (a), L8 (a), L9 (a), L10 (a), L11 (a), L12 (a), L13 (a), L14 (a), L15 (a), L16 (a), L17 (a), L18 (a), L19 (a), L20 (a)**: each the recommendation, decided by Claude under the user's delegation of 2026-10-15 ("finish all steps without asking my feedback. I will review at the end."), for the user's end review, except L14, which follows the user's own decision of 2026-10-18 ("we should drop arabic and french for now"). **Flagged for the user's review:** L2 (the MIT licence for the code), L3 (the copyright line "Copyright (c) 2026 Stratos Samaras" and the AI-assistance disclosure), L4 (CC BY 4.0 for the documents and the project's own data, with the stated exceptions) and L16 (CITATION.cff). Adopting the licences is the user's act: they take effect only if the user merges package 13; until then they are proposals. The repository stays private (L20); nothing is published, released or sent. Package 12 was accepted at `56679e3` (2026-10-22); package 13 branches from that commit, and under package 10's D22 (a) it is not merged, tagged or published before the user's review.

### 0.2 What changed from the first draft (old → new), for the record

The first draft is `/Users/stratos/Documents/package-13-plan-draft.md` (2026-10-16, 2,544 lines; unchanged; outside the
repository). Its section and decision numbers are kept. Left of each arrow, the first draft; right, this revision.
Rows 1–54 are the planner's; **rows 55–77 are the finaliser's amendments of 2026-10-22** (§13): their "Old" column is
the planner's revision of the same day (which kept the first draft's text there unless rows 1–54 say otherwise), and
each names the critic's finding (C1 = critic 1, C2 = critic 2).

| # | Where | Old (first draft, 2026-10-16) | New (this revision, 2026-10-22) |
|---|---|---|---|
| 1 | Status and base | "final draft of 2026-10-16"; branch from package 12's head while package 11 was being built (`58cacb7`) | "final draft for Claude's delegated answers; revised on 2026-10-22 to the accepted packages 11 and 12"; branch `package-13` from `56679e3` |
| 2 | Citation conventions | README cited at `58cacb7`; SPEC by section because others were editing it; the package 12 **draft** cited by line in its scratch copy | Every `path:line` re-located on `56679e3`; SPEC by section with lines at `56679e3`; the package 10–12 plans by line as committed (unchanged since their plan commits); `src/app.js` only through `--ranges` |
| 3 | The request | Package 11 "is adding" pathogen mode; package 12 "adds … draft Arabic and French" | Packages 10–12 accepted (`5227a32`, `89d2ead`, `56679e3`), none merged; package 12 English only by the user's decision of 2026-10-18; deliverable 3 names the vendored set from `vendor/manifest.json`; deliverable 4 "in English" |
| 4 | Words: held-out files | Two references, v4-full and v5–v9, the ladder, the built page with "package 12's offline file" anticipated, `SPEC-HISTORY.md`; package 11's subsection "its line range is in A35" | SPEC §0.3's list as it stands: the offline file confirmed, README **969–1009** with markers (A35), 961–968 never printed (A36), the wrapper's deleted captures; `window.ZREALISM` never printed |
| 5 | Words: protected text | "the guide's realism builder and package 11's pathogen builder (package 12 §5.14)" | The three ranges as `tools/protected.mjs` defines them (`guideRealism` with first declaration `dispText`, `guideHTML.g-real`, `guideHTMLPg.g-real`; 7347–7496, 7767, 7894–7901 at `56679e3`), ± 10 withheld by the filter; greps only through `--filter src/app.js` |
| 6 | Words: new terms | — | **K4 surfaces** (defined by `tools/protected.mjs`), **the withholding printer**, **`heldOutReads`**, **the outputs** |
| 7 | Words: in-sample files | Named, flag counts from the mappers | Row counts and 0 flag counts re-checked at `56679e3`; package 11's two files now exist (16 and 6 rows) |
| 8 | L1 (a) | Four items "move to B.2 by name": J20 (b), J29 (b), translating the held-out preset surfaces (draft K13), the fragment's licence links and K35 lines (draft K35 (b)) | J20 (b) and J29 (b) are already B.2 items 37 and 46 (A35); translation is gone; **K4's capture rule revisited: kept** for package 13 (relaxing it a new B.2 item); the fragment's K20 lines are B.2 item 51; **new B.2: the project's own licence and notice in both outputs** |
| 9 | L1 (b) | Costs: a build, the smoke's exposure, the English-identity fixture and allow-list | Same, plus `SHA256SUMS` and the SBOM change, and a rebuilt offline file takes a new storage prefix (`zed-offline-13.`, K5) |
| 10 | L2 (a) | Compatibility: "d3 is ISC with BSD-3-Clause, MIT and Unlicense sub-notices, topojson-client ISC, fonts OFL 1.1" | From `vendor/manifest.json`: nine bundled notices (BSD-3-Clause, MIT, ISC ×4, Unlicense, Apache-2.0, PSF-2.0), versions named; axe-core MPL-2.0 tools only |
| 11 | L2 (c), (d) | MPL-2.0 "authorised for French administrations"; EUPL "official texts in every EU language, French included (none in Arabic)" | The language note removed (no translations are planned); MPL's government-list note kept as a [V] fact without naming a language |
| 12 | L3 | "45 commits at `58cacb7`" | 78 commits at `56679e3`, each authored "Stratos Samaras" |
| 13 | L4 | Documents list; two exceptions | `docs/offline.md` and `docs/accessibility.md` named; a third exception, `vendor/`; the airports caveat extends to the outputs |
| 14 | L5 (a) section 4 | "package 12's notices, SBOM" | The manifest, `THIRD-PARTY-NOTICES.txt`, the licence files, the SBOM and `SHA256SUMS` by path; the outputs' missing project notice |
| 15 | L6 | Item 16 at `tools/spec-check.mjs:590-592` | Item 16 at `:608-622` (scripts `:610-614`); `test/vendor.test.mjs:128-130` also reads `package.json`; `package-lock.json` untouched |
| 16 | L9 | Package 11's subsection "located by its heading as A35 records it"; disclosed exposures A6 and H9 | Lines 969–1009 with markers; links only to "Test it" and "Pathogen mode (package 11)"; `REALISM_FILE` at `build.mjs:54`; the measurement's date and commit; A35's operational readings; H1–H11, EF-18 and the interlock; A35's further exposures; (b)'s freeze cited by `tools/pathogen-freeze.json` |
| 17 | L10 | Pathogen values from the two package 11 files and A35's table | The same, now existing; report rows without `display` from A35, checked by R-C; A37 covered |
| 18 | L11 | Two SPEC corrections (B.1 #19's COVID clause; §4.3's airports row and OpenFlights sentence); unfixable list of five | #19 confirmed still present at `SPEC.md:3840` and its first sentence quoted; the correction made zombie-specific with a pointer to pathogen mode's paired Δ; **README:523** added; **a third group: the "no licence yet" statements** (SPEC §4.3, B.1 #106, README:1128 and 1175, `docs/offline.md` §1); unfixable list re-located (`tools/heldout-guard.mjs:54`, `src/sim.js:438-439` against README:660) and extended (the outputs' notices; README:1089 and A35's description of this package) |
| 19 | L12 | Rounds, screen, labels | Plus `heldOutReads` in every result; R-H also screens for K4 surfaces |
| 20 | L13 | SARS-like and mpox-like presets' "page surfaces are held-out surfaces (package 12 K13)" | Package 12 **K4**; labels only; the offline file in the preparation; accessibility in the room |
| 21 | L14 | (a) English only, with French and Arabic editions to B.2 "drafted from `docs/i18n/glossary.tsv`" after native review (draft K15); (b), (c) translated handouts or guide | **English only, following the user's decision of 2026-10-18**; the deferral and the proposed (not stated) revival conditions noted; (b) and (c) withdrawn; no glossary file exists |
| 22 | L15 | Static HTML handouts | Plus `lang="en"`, heading order and table headers |
| 23 | L16 | `version: "v14"` | v14 defined as `56679e3`; the abstract names the offline file and the WCAG review (§6.1) |
| 24 | L17 | v14 "accepted at (its head)", "draft French and Arabic" | v14 at `56679e3`, English only; v13 at `89d2ead`; v12 at `5227a32`; package 11's bodies added to the never-printed rule |
| 25 | L18 | D13-1 to D13-12 | **D13-1 to D13-13** (D13-13: K4 and protected-text content checks, from `tools/protected.mjs`) |
| 26 | L19 | 2024 IHR amendments' second date "19 September 2026" | Marked "a date now past"; still [V] |
| 27 | L20 | Push to the private remote | Unchanged; remotes for packages 10–12 noted; "distributing the offline file" added to the release list |
| 28 | Not asked | Frozen files; held-out rules; statement; README lines; no budget; no heavy runs; quiet machine | Frozen list widened to package 12's files; README 961–1009, `ZREALISM` and K4 added; **"How files are read"** (A35/A36 lessons); `ZExercise.USE` at README 3 and 673, P10-9 at `:1468-1469`; README appended after line 1191; the localisation decision |
| 29 | §1.1 | New files; edited SPEC, spec-check, ledger, README, `package.json` | Plus `docs/offline.md` (one sentence, I); the fixture also records the in-place lines of `docs/offline.md` and hashes 961–1009 |
| 30 | §1.2 | G-engine, G-page, G-tests, G-readme, G-held-out, G-claims | Plus `data/pathogens.json` `7229fbee…` and `tools/pathogen-freeze.json`; **G-protected** (`node tools/protected.mjs` passes; N-0 to N-9); G-page names package 12's files and outputs; G-held-out adds K4 |
| 31 | §2 front matter and §1 | `src/exercise.js:32`; README:667 and :790; J26's claim "verbatim (`:434-447`)" | `src/exercise.js:42`; README:673 and :796; **J26's claim cited and summarised, never quoted where `k4Holds` flags it** (`docs/package-11-plan.md:438` and README:832 hold a 36-character run the check flags) |
| 32 | §2's §2 | Mapper counts at `58cacb7` | Re-counted at `56679e3` where stated (204/177/27/202; 383; 273 in 37; 319 pairs; 41 routes; `airEdges` 23,861 recorded in `tools/realism-p9-after.json`'s engine block) |
| 33 | §2's §3.4–§3.5 | Spot-check `src/sim.js` by line; "25 parameters with 11 hidden hooks, and 90 constants" | Same counts confirmed at `56679e3` (`DEFAULT_PARAMS` 25, `PARAM_META` 14, `CONSTANTS` 90; `ZOfficial.CONSTANTS` 19; `ZSim.PATHOGEN.CONSTANTS` 12 and its `PARAM_META` 15); `src/sim.js` read only by the rules above, never the `PG_PRESETS` block |
| 34 | §2's §7 | "SPEC §2.14 and A35, once package 11 is accepted"; the model from the plan's §3.3–§3.9; the literature table "reproduced from SPEC §2.14" | Cited to SPEC §2.14.1–§2.14.15 (now written); **the table for the COVID-19-like and H1N1-like presets reproduced, the SARS-like and mpox-like presets' rows given cell by cell through a cell-level withholding printer, K4 cells replaced by their SPEC reference** |
| 35 | §2's §8 | Package 12's supply chain "(A36; K37)" | A36 and **K21** (reproducible `builtAt`); `vendor-verify --offline`; the SBOM; `SHA256SUMS` |
| 36 | §2's §9 | Package 11's rows "(A35)"; the airport-baseline sentence for zombie only | Plus pathogen mode's in-sample paired Δ airport and `deltaZombie`, `originSkill` rows (displays from `tools/realism-p11-pathogen.json`); §9.5 adds the single measurement after the freeze, the operational readings and A35's recorded exposures; §9.8 adds M1, the missed design-check bands and the outside rows |
| 37 | §2's §10 | B.1 sources: SPEC B.1, package 11's `:1782-1816`, the package 12 **draft** `:1825-1859` | SPEC B.1 items 1–114 (package 10: 21–46; package 11: 47–87; package 12: 88–114) and `docs/package-12-plan.md:1729-1759` |
| 38 | §2 Appendix E | "consistent with the English column of package 12's `docs/i18n/glossary.tsv`" | Consistent with the page's own English terms (`ZTerms`, `ZExercise` `STRINGS.en`, read through the filter) and README "Words used here" (README:677); no glossary file |
| 39 | §3 | R-TR reads README 663–820 at `58cacb7` | README 669–827 at `56679e3`, through the withholding printer; every brief adds K4 and the reading rules; `heldOutReads` |
| 40 | §4.2–§4.3 | Scope map without `vendor/` or the offline outputs; privacy without storage prefix | Rows for `vendor/` and the outputs; the offline file's `zed-offline-12.` keys; no SRI on the fragment's tags (K7's resolution) |
| 41 | §4.5 | "K35 (a) gives the offline file a licences section; the fragment is B.2" | **K20 (a)**: the offline help's own section (map disclaimer, no-endorsement line, third-party licences); the fragment is B.2 item 51; the project's own notice is in neither output (new B.2) |
| 42 | §4.6 | Versions and licences from the package 12 draft's §2.2 | From `vendor/manifest.json` and SPEC §4.3, with notices, sizes and the tools-only devDependencies from `package-lock.json` |
| 43 | §5.1 | Sources: README 663–820, package 12 §3 and **§5.13**; item 12 "Package 12's additions: draft translations; the fragment's network requests" | Sources: README 669–827, `docs/package-12-plan.md` §3, `docs/offline.md`, `docs/accessibility.md`, SPEC §5.12; item 12 lists package 12's B.1 items 88–114 that a facilitator needs (English only; the fragment's requests; Chromium 111; untested platforms; `file://` storage; slow engines; mail gateways; 1.4.13); items 5, 6 and 13 updated for the offline file and accessibility |
| 44 | §5.4 | WHO Simulation Exercise Manual: "French and Arabic editions exist (package 12 draft §5.13)" | Removed |
| 45 | §6 | CITATION abstract; changelog rows for v12–v14 with placeholders | Abstract names the offline file and the WCAG review; rows with acceptance commits and dates |
| 46 | §7.1 | `DECISION_RECORDS` at `tools/spec-check.mjs:218-230`, item 15 at `:573-588` (at `58cacb7`) | `DECISION_RECORDS` at `:218-225`, its entries on line `:224`, its comment `:216-217`; item 15 at `:591-606` (with A35's "ρ = " form); cited lines still 216 and 226; SPEC rows given with lines at `56679e3` |
| 47 | §7.2 | README lines 5, 20, 507 and the Layout row "about line 548" at `58cacb7` | Lines 5, 20, 507, 523, 553, 1128 and 1175 at `56679e3`; the new section after line 1191 |
| 48 | §7.3 | Ledger counts from package 10 | 615 entries; README 43 (outside the protected text at 47, 49, 521 ×3, 592, 596); spec-check 2 (216, 226); package 12's re-point method (`repoint.mjs`, A36) |
| 49 | §8 | Item 15's rule; D13-1 to D13-12; D13-11 hashes 64–493 and package 11's subsection by heading | Item 15 with "ρ = "; **D13-13**; D13-11 hashes 64–493 and 961–1009 and checks the markers at 969 and 1009; D13-3 also refuses a citation into a K4 line; D13-9 also bans accessibility over-claims ("WCAG-compliant", "certified") |
| 50 | §9 | Builders, nobody-edits list, reading rules, order with "Package 12 is accepted" as a precondition | Nobody-edits list adds package 12's files; reading rules from A35/A36; step 0 dates both planning runs; `node tools/protected.mjs` in the engine check |
| 51 | §10 | Acceptance and stops | Acceptance adds `node tools/protected.mjs`, N-0 to N-9, D13-13 and 961–1009; stops add a K4 print, a filter that lets text through, a proposal to add a language, and package 12's acceptance reopened (replacing "Package 12 is not accepted") |
| 52 | §11 | New B.1 and B.2 lists, French and Arabic as open choices | B.1 from item 115 and B.2 from item 58 (S assigns); B.1 #106 reworded; "French and Arabic editions" → other-language editions with B.2 item 47 |
| 53 | §12 | The first planning run's record (2026-10-16) | §12.1–§12.2: this revision's reads (2026-10-22), with its two procedural events; §12.3–§12.6: the first run's record, kept; §12.7: the first draft's review, kept as history |
| 54 | §13 | The first draft's review | Left empty by the planner for the finaliser of this revision (filled: row 77) |
| 55 | Words: K4 surfaces | The quote "until package 13 revisits them" credited to `docs/package-12-plan.md:1700-1702`; "23 lines of `docs/package-11-plan.md`"; SPEC's K4 lines as "the literature table, some B.1 and B.2 items and one A35 paragraph" | K4's own words at `:158`, A36's at `SPEC.md:3739`, the hand-over at `:1700-1702`; the lists counted at `56679e3`: 25 SPEC lines (§1.1's line 74, §2.14, §2.14.6, §5.3, §5.11, §7.6, A35, B.1, B.2), 4 README lines, 20 lines of the package 11 plan; S's edits in K4-bearing sections by script or printer only (C2 M2 (b), (c)) |
| 56 | Words: printer, scratch, tools, K and M | One printer, said to match package 12's | The strict printer (A36's rule, `SPEC.md:3815`) is the default; the narrow one only for W, R-M and R-C on the SARS-like and mpox-like rows; own scratch subfolders; tool reads count in `heldOutReads`; package 11's rows K and M kept apart from package 12's K-decisions (C2 S1, S7, M3) |
| 57 | L11 | The airports row and OpenFlights bullet reworded without "ODbL", with "no OpenFlights file was used to build the shipped data"; "so the page is right"; item 5 "unaffected" | "ODbL" kept in both SPEC lines and README:523 (item 5 would otherwise fail); the conservative wording "it cannot be shown from the repository that none derives from OpenFlights (ODbL)"; the airports row as 8 + 16 + 359; the page's guide sentence over-reads (a new B.1 limit and B.2 item); the `src/sim.js:465` DC-2 erratum added to what cannot be edited (C2 M1, S4, S10 (a); C1 S11) |
| 58 | L13; §5.1 items 1, 3, 7, 8, 10, 12 | The variant "COVID-19-like or 2009 H1N1-like"; two agendas of 15-minute turns; the rehearsal's facts from Node only; IHR rows 7, 10–12, 15–18 and 44 without questions; package 11's limits without the observer's disease-independence; "R-TR's internal review" | COVID-19-like recommended, H1N1-like only with a box on its unrealistic reporting (about 2× infections, 2.5× deaths, compressed spread); a third agenda of three two-week turns, with "News this week" noted; the facts confirmed with Rehearse in the session's browser; a question and a "Cell" column for every IHR row, and a note on the travel posture and the recorded-only declaration (README:720–722); limits add the observer and single runs; "not independent; of the text only" (C1 M3, S2, S5, S6, S9) |
| 59 | L17; §6.2 | "A36's 'Git history' rule"; "v1–v3 … their engines survive only as `tools/baseline-v2…v4`"; v13 and v14 "Results unchanged" only | Package 12's plan §4.7 (`docs/package-12-plan.md:1283`); SPEC §0.3's mapping, nothing of v1 surviving; v13 adds the overshoot found after the measurement, P11-perf's move, the +78.6 s miss and the machine that was not quiet; v14 the readiness miss (C2 M2 (a), S11; C1 M1, M2) |
| 60 | L20; §10.2 | Push after a visibility check; item 8's stop for plan sections | No push when the check cannot run; stops for an exposed agent's held-out texts and for scratch leftovers; the item 8 and D13-5 stop widened to every non-SPEC "§" and "Appendix A–D" (C2 S8, S3) |
| 61 | §2's rules for W | — | Study settings allowed, spread facts still banned; "§" means SPEC only in every package 13 text (C2 S12, S3) |
| 62 | §2's §0 | "Independent (held-out) external validation"; eight limits | "Held-out (out-of-sample) external validation, intended as independent in Eddy's sense", with its qualifications; single runs below the airport-size ranking; ten limits, adding the observer's disease-independence and the held-out presets' missing verification with the SARS-like overshoot (C1 S1, S2, M1, M3) |
| 63 | §2's §4 | `pathogen.rep.covidCases` and `.covidDeaths` "within their anchored ranges"; the H1N1 failures unquantified | Classed as consistency checks against the observer's own anchors (`docs/package-11-plan.md:1262`; range 1.8–176.7); the H1N1 shortfalls quantified; not disease-specific (C1 S3, M3) |
| 64 | §2's §7 | A K or M row for every preset value; "the values left unverified, carried forward from A35"; R-E and R-E2 unlabelled | The SARS-like and mpox-like cells "none run"; the two unverified values named, marked "[unverified]", with what each feeds; R-E and R-E2 labelled internal; severity acting on transmission and the SARS-like overshoot (C1 M1, S4) |
| 65 | §2's §9 | §9.1–§9.2 silent on which presets are verified; no single-run sentence; §9.4's prototype "0.748–0.790"; §9.5 "independent external validation in Eddy's sense"; §9.8 without the budgets | Two of four presets verified; single runs; the page's sentence; the reporting rows classed; the `fear` hook; `originSkill`'s displays (wrong origins 0.74–0.791; H1N1 +0.146); the qualified wording; §9.8 adds the overshoot, P11-perf's move, +78.6 s, the machine that was not quiet, readiness 5.70–6.40 s and the DC-2 erratum (C1 M1, M2, S1–S3, S8, S11; C2 S4) |
| 66 | §2's §11 and Appendix B | — | The page never seen; the held-out wording; `fear` and `model` classified; package 11's R-E and R-E2 (C1 S1, S4, S6, S11) |
| 67 | §3 | "independently"; R-TR's label | "Separately"; the text-only label in §3.1, §3.3, §5.1 item 1 and §11.1; the strict printer and scratch rules in every brief; tool reads in `heldOutReads` (C1 S6, S7; C2 S1, S7, M3) |
| 68 | §4.2–§4.4 | No scope-map row for the project's records; "24 rows from operators' published totals (16 of them design estimates)"; "Nothing ODbL is shipped or tracked" | A row for `vendor/manifest.json`, the notices file, `package.json`, `package-lock.json`, `.gitignore`, `.gitattributes` and `.claude/launch.json`; 383 rows = 8 + 16 + 359; "No ODbL file is shipped or tracked"; licence clauses in words (C2 S10 (a), (b), S3) |
| 69 | §5.2–§5.3 | — | The handouts follow B.2 item 56's guidance; F's notes in its own subfolder (C2 S2, S7) |
| 70 | §6.1 | "202 linked country models built on real-world data" | "… built on real-world geography and travel data … with estimated country attributes" (C1 S10) |
| 71 | §7.1–§7.3 | The §1.1 bullet; "item 5 is unaffected"; item 8's plan-section rule; A37 without its acceptance paragraph's checks; the ledger runs' reads unlogged | The §1.1 bullet by script (K4 line 74); item 5 unaffected only with "ODbL" kept; item 8's rule widened; item 15's matcher an exported pure function below line 226; A37 records the tool reads and its acceptance paragraph's checks; the re-point's reads of `tools/heldout-refs.mjs` and `tools/heldout-guard.mjs` logged (C2 M1, M3, M4, S3, S9) |
| 72 | §8 | D13-9 without the review over-claims; D13-12 by `readdirSync`; the fixture refresh without D13-11 and D13-2; the acceptance entry naming only items 8, 15 and 17's reads | D13-9 bans five review phrases; D13-12 by `git ls-files data`; D13-5's "§" rule; D13-7's pathogen-only hooks; D13-11 and D13-2 refreshable; every tool read listed (items 3, 5, 7, 8, 14, 15, 16, 17, item 15's slice, D13-2, D13-7, the ledger runs); item 15's real-tree pass and the empty slice before step 5 (C1 S7, S11; C2 M3, S5, S9, S10 (c)) |
| 73 | §9 step 8 | "Acceptance … The final reviewer reviews. Last, I appends the acceptance exposure entry" | Final review, fixes, the acceptance runs, A37's acceptance paragraph, spec-check with item 15 and D13-13, R-H's sign-off, then the exposure entry (C2 M4) |
| 74 | §10.1 | — | Item 2: the readiness miss predates package 13; item 3: spec-check after A37's paragraph; item 9: scratch subfolders deleted (C1 M2; C2 M4, S7) |
| 75 | §11 | — | B.1: the text-only trainer review; the held-out wording; single runs; the held-out presets unverified; the page's sentence; the observer not disease-specific; the DC-2 erratum. B.2: the page's sentence; item 56 left open (C1 M1, M3, S1, S2, S6, S11; C2 S2, S4) |
| 76 | §12 | §12.4: SPEC §7.5's schema details (a count and country codes); "23 lines flagged" in §12.1–§12.2 | A pointer to SPEC §7.5; 20 lines (C2 S6, M2 (c)) |
| 77 | §13 | Empty | The finaliser's review of this revision (2026-10-22) |

---

## 1. Scope and guarantees

### 1.1 What changes

**New files:**

| File | Owner | What it is |
|---|---|---|
| `LICENSE` | L | the MIT text (§4.1) |
| `NOTICE.md` | L | the licence and attribution notice (§4.2–§4.7) |
| `CITATION.cff` | L | the citation file (§6.1) |
| `CHANGELOG.md` | L | v4–v14 and package 13's documents (§6.2) |
| `docs/methods.md` | W | the methods write-up (§2) |
| `docs/methods-review.md` | W | the review record: findings verbatim (after R-H's screen), dispositions, disagreements, the external review brief (§3) |
| `docs/facilitator-guide.md` | F | the facilitator guide (§5.1) |
| `docs/facilitator/handouts.html` | F | the printable handouts (§5.2) |
| `test/docs.test.mjs` | T | D13-1 to D13-13 (§8.2) |
| `test/fixtures/p13-readme.json` | T | sha256s and line counts of the README's protected ranges (64–493 and 961–1009) and of its text before package 13's section, the marker lines 969 and 1009, and the line numbers of every in-place edit in `README.md` and `docs/offline.md` (numbers and hashes only, no text) |
| `docs/package-13-plan.md` | orchestrator | this plan (the plan commit) |

**Edited files:**
- `SPEC.md` (S): §7.1's list of places.
- `tools/spec-check.mjs` (S): §8.1's edits only.
- `tools/spec-cite-ledger.json` (S): the re-point only. No moves are expected.
- `README.md` (I): in-place edits and an appended final section (§7.2).
- `docs/offline.md` (I): one sentence in §1, in place (L11).
- `package.json` (L): the `license` field only (L6).

**The two held-out references** (`data/reference/sars-2003*`, `data/reference/mpox-2022*`): their `exposures` arrays
only, one entry each in the plan commit and one each at acceptance. Nobody opens or prints them.

### 1.2 What stays the same (each is an acceptance item)
- **G-engine.**
  - `src/sim.js` equals `tools/baseline-v9/sim.js` byte for byte (sha256 `5bc81557…f2b4`; package 11's freeze).
  - `src/official.js` keeps sha256 `20917397185cb972b6b24704b5e0fd55e3fe10ba661b07526cc3a089c05faefe`.
  - ZDATA stays `e125cde4…` (P6-0).
  - `data/pathogens.json` equals package 11's table-commit bytes (`7229fbee…`), and P11-F passes against
    `tools/pathogen-freeze.json` (the held-out dependency set unchanged).
- **G-page.** `git diff --stat 56679e3` shows no change to `src/`, `build.mjs`, `vendor/`, `data/` (except the
  `exposures` arrays), `dist/`, `.gitattributes`, `package-lock.json`, or any test or tool except
  `tools/spec-check.mjs`, `tools/spec-cite-ledger.json` and the new test and fixture. So the fragment, the offline file,
  its SBOM and headers file and `SHA256SUMS` are package 12's, byte for byte. This is proven by the diff, not by a
  rebuild. A rebuild would read `REALISM_FILE`, and checking the built page is a read of a held-out file, so nothing is
  written to `dist/` and no built page is opened. `npm test` imports `build()` and `REALISM_FILE`
  (`test/build.test.mjs`) and builds in memory; that is covered by the standing "Test suite" exposure entry (§8.3).
- **G-protected.** `node tools/protected.mjs` passes (its three ranges' sha256 equal `test/fixtures/protected.json`, the
  guarded syntax pre-check passes), and N-0 to N-9 pass inside `npm test`. `test/fixtures/protected.json` and
  `test/fixtures/en-identity.json` are unchanged.
- **G-tests.** Every pre-package test passes unchanged inside `npm test` (414 in the parallel phase and 3 in `test:perf`
  at package 12's acceptance). S-1 passes with item 15 extended. `test/spec.test.mjs` still asserts 17 items.
- **G-readme.**
  - The README's lines before package 13's appended section (lines 1–1191) keep their number and their text, except the
    in-place edits listed in §7.2.
  - The protected ranges (64–493 and 961–1009) are byte-identical: an in-memory sha256 against the G0 fixture, printing
    only pass or fail; the markers are still on lines 969 and 1009.
  - `ZExercise.USE` occurs exactly twice (P10-9).
- **G-held-out.**
  - No held-out file is opened, with no exception: no built page is opened, not even for a walk-through (§3.1). No new
    held-out surface is created.
  - No package 13 text, the README's package 13 section and A37 included, holds a held-out value or verdict (item 15
    extended, D13-4, R-H), or a K4 surface or a protected line (D13-13, R-H).
  - No agent reads a held-out source on the web ("Words used throughout").
  - Every held-out-adjacent read is logged, from every agent's `heldOutReads`.
- **G-claims.** No package 13 document claims any of the following (D13-9 checks wording; R-M, R-TR and R-LX check
  substance):
  - forecasting ability;
  - endorsement by WHO, a government or a data provider;
  - external or peer review;
  - validation beyond what the rows show;
  - accessibility beyond package 12's "tested against WCAG 2.2 AA" (never "certified" or "compliant").

### 1.3 Why documents are enough
The brief's five deliverables are documents. The handed-over items that are not documents stay in B.2 (L1). Earlier
packages already left precise, sourced material:
- SPEC §2–§7 and its decision records (A1–A36);
- the plans' designs;
- the evidence table of SPEC §2.13;
- package 11's literature table (SPEC §2.14.3) and its predictions-against-results table (A35);
- the in-sample results files;
- package 12's `vendor/manifest.json`, `docs/offline.md` and `docs/accessibility.md`.

What is missing is a consolidated, honest account for outside readers: an equation set, a parameter classification, the
validation vocabulary, the limits in one place, the licences, the citation and the training material. That is what
package 13 writes.

### 1.4 How it is proven
- **The diffs:** G-engine, G-page and G-protected, shown by `cmp`, sha256, `git diff --stat` and
  `node tools/protected.mjs`.
- **The tests:** spec-check 17 of 17, with item 15 extended; D13-1 to D13-13; N-0 to N-9 and P11-F unchanged.
- **The README:** the protected-range hashes against the G0 fixture.
- **The reviews:** R-M, R-TR, R-C, R-LX, R-H and R-L, each finding disposed in `docs/methods-review.md`; R-H's and
  R-LX's review of the README's package 13 section and A37; then the final reviewer.

### 1.5 Out of scope
- **Model, data and page changes:** any change to the model, the observer, the data, the page, the build or the outputs,
  and every item that L1 leaves in B.2.
- **New work:** new measurements or analyses, translations (the user's decision of 2026-10-18), and a print or PDF
  edition.
- **Relaxing K4:** package 13 keeps package 12's rule for the held-out preset surfaces (L1).
- **The user's decisions:** a human external review, legal advice, publication, a DOI and a Digital Public Goods
  application.
- **The concept note** (claude.ai artifact `8xKaopYfdegfKD9au7qS2s`). Its claim "checked against COVID-19, H1N1, SARS
  and mpox arrival data" was reworded by package 11 J26 for the user's review (A35). Package 13 uses J26's rewording
  (§2's §1) and does not edit the note.

---

## 2. The methods write-up (`docs/methods.md`), section by section

**Rules for the writer W.**
- **Every fact carries a source:**
  - a SPEC section or decision record;
  - `path:line` with the token on that line, in the form `` `src/sim.js:2658` (`stepLocal`) `` (D13-3 checks it);
  - an in-sample source file and row id (D13-4);
  - a plan section;
  - an external reference with its DOI.
- **Never a source:**
  - `src/app.js`, protected README text, `SPEC-HISTORY.md` or a commit body;
  - `data/pathogens.json`. Preset values come from SPEC §2.14.3 and A35. The file's bytes hold `"heldOut": true` twice,
    so the guard refuses it, and a read is logged as held-out-adjacent;
  - `src/sim.js`'s `PG_PRESETS` block (`:4595`, located by name) and any other K4 surface.
- **How W reads.** `SPEC.md`, the README, the plans and the docs through the withholding printer, by section;
  `src/sim.js`, `src/official.js`, `src/exercise.js` and `src/terms.js` by greps through
  `node tools/protected.mjs --filter <file>`, or by Read windows checked just before (counts only) to hold no K4 surface
  and no held-out-name line ("Not asked").
- **Every count** (constants, rows, tests, countries) is re-counted by W at v14 by a script over the code or the data,
  never over a held-out file. The counts below were re-checked by this revision's planner at `56679e3` where they say
  so.
- **Related work** is cited from bibliographic records only (title, venue and DOI from Crossref or PubMed). Papers that
  tabulate, or were fitted to, the international spread of SARS 2003 or mpox 2022 are cited without being opened, and
  any metadata read is logged (package 11 §2.6, `docs/package-11-plan.md:788-798`): Hufnagel 2004, Colizza 2006 and
  2007, Brockmann & Helbing 2013, Endo 2022, Thornhill 2022, Laurenson-Schafer 2023, WHO's SARS summary table, and the
  WHO and Our World in Data mpox series. The last three are held-out sources: no metadata read at all, only the citation
  text SPEC §4.3 and §7.5 record, marked "as recorded; not re-verified (held-out source)" ("Words used throughout").
- **No real-world SARS or mpox spread facts from memory.** W writes no date, country list or count about the
  international spread of SARS 2003 or mpox 2022, from memory or otherwise. **Study settings are allowed** where SPEC
  §2.14.3 records them for a literature value (for example Hong Kong, Singapore, the UK or Italy as the setting of a
  natural-history study): they are a source's population, not a spread fact. The ban on SARS and mpox country lists,
  dates and counts stays. Every reviewer who reads the write-up's section 7 logs that read in `heldOutReads`.
- **"§" means SPEC only** (finaliser, critic 2's S3). In every package 13 text a bare "§" followed by a number is read
  as a SPEC citation: spec-check item 8 reads every "§n.n" and every "Appendix A"–"Appendix D" in `README.md` and
  `test/*.mjs` as one (`tools/spec-check.mjs:187-199`), and D13-5 checks them in the documents. So the write-up's own
  sections are written "section 9.5" (or "this document's section 9.5"); where the README or a test names one of the
  write-up's appendices A–D it names it by subject ("the write-up's parameter-classification appendix"), since
  "Appendix B" there would silently resolve to SPEC's; plan sections are "plan section x.y"; licence clauses are "ODbL
  section 4.6" and "CC BY 4.0 section 3(a)". "ODbL §4.6" would fail (SPEC has no §4.6), and "§3(a)" would silently
  resolve to SPEC §3. This plan keeps "§" for its own sections; the rule binds the package 13 texts.
- **No K4 surface.** No sentence, table cell or bibliography entry holds a K4 surface (D13-13); where a source string of
  the SARS-like or mpox-like preset would, W cites it by author, year and DOI in its own format, or by its SPEC row.
- **ODbL.** No number derived from OpenFlights or OpenStreetMap is quoted (§4.4).
- **In-sample or held-out, every time.** No sentence summarises performance without saying whether it is in-sample or
  held-out (R-M checks).

**Front matter.**
- The title "Zed Atlas: methods", with the version v14 (`56679e3`), the date, the author (L3) and the licence (CC BY
  4.0).
- A status box: "Internal document. Not peer reviewed. Internal review by Claude agents, not independent:
  `docs/methods-review.md`."
- `ZExercise.USE`, verbatim (`src/exercise.js:42`; D13-10).
- "How this was made" (L3): pre-registered package plans (`docs/package-*-plan.md`), the delegation of 2026-10-15, the
  user's own decisions (the four item 8 exemptions of 2026-10-19, A35; the localisation decision of 2026-10-18, A36),
  and AI-built, AI-reviewed work.

**§0 At a glance** (one page).
- **What it is:** a stochastic metapopulation outbreak simulator on real-world geography and travel data. It carries a
  fictional zombie virus and four illustrative disease presets, a model of how governments report (official figures),
  and an exercise mode. It runs in a browser, in the claude.ai artifact viewer or as one offline English file that makes
  no network request.
- **What it is for and not for:** the statement.
- **What was checked**, in Eddy et al. 2012's terms:
  - **Verification:** tests and identity suites.
  - **Face validity:** the calibration bands, which are design targets for each strain's character, and the
    "deliberately unrealistic" list.
  - **Dependent (in-sample) external validation:** arrival order against COVID-19 and H1N1, in zombie and in pathogen
    mode. The air network was chosen on these data (A20), so agreement is partly by construction. **A single run
    scores below the airport-size ranking:** the mean single-run ρ (`covid.rhoPerSeed`: 0.7 ± 0.027; `h1n1.rhoPerSeed`:
    0.601 ± 0.043) is below the airport-size baseline (`covid.basePax`: 0.772 [0.712–0.817]; `h1n1.basePax`: 0.652
    [0.555–0.725]), and for H1N1 also below the 0.70 target, which passes only as an ensemble mean. So the arrival
    order of the one run an exercise shows is no better evidence than ranking countries by hub size (section 9.3).
  - **Held-out (out-of-sample) external validation, intended as independent in Eddy's sense:** arrival order against
    SARS 2003 and mpox 2022. Its independence is qualified (section 9.5): the set was re-used and its results seen by
    the project's director; agents carry general knowledge of SARS and mpox spread; the observer has a SARS 2003
    anchor; one present-day network stands in for 2003. Zombie held-out rows were measured once per data freeze, N
    times in all (W gives N, counted from SPEC §0.3's file list and the A-records); package 11's pathogen held-out rows
    were measured once, after a freeze. The set has been reported repeatedly, not kept untouched. The results are in
    the README's protected text, reported good or bad, and no package 13 reviewer assessed them. The SARS-like and
    mpox-like presets have no verification row (section 7).

  The held-out pointer has the same prominence as the in-sample numbers: same level, same box, next to them.
- **What was not checked:** predictive (prospective) validation; cross validity (comparison with another model); any
  epidemic curve (by design); a global sensitivity or uncertainty analysis; the size of any intervention's effect.
- **How the inputs were set** (a separate line, not a check): the reporting model's constants were set from, or
  bracketed by, the literature of SPEC §2.13's evidence table; the disease presets from package 11's literature table
  (SPEC §2.14.3).
- **The ten limits a reader must know first** (§10; eight in the planner's draft, two added by the finaliser).

**§1 Intended use and scope.**
- The statement (SPEC §1.1), and in disease mode the sentence `use.disease` that follows it (A35, step 9).
- **Audience:** "governments and international health organisations running training sessions and tabletop exercises"
  (README:673; `docs/package-10-plan.md:14-18`).
- **Pathogen mode's framing:** the stamp "Illustrative scenario: not a forecast" on every pathogen surface
  (`ZTerms.STAMP`; README:532), and J26's reworded claim (`docs/package-11-plan.md:434-447`; README:832), cited and
  summarised in W's words. It is quoted only where the quotation passes D13-13: line 438 of the plan and README:832 each
  hold a 36-character run that `k4Holds` flags (a run the shown presets' texts also carry; the check is followed as it
  stands).
- **Real countries:** "Countries are real; their simulated behaviour is not a judgement of any real government or its
  people." (README:796; `docs/package-10-plan.md` D17). In-simulation text never names real organisations (SPEC §1.1).
- **Languages:** English only; Arabic and French dropped for now by the user's decision of 2026-10-18 (A36, B.2 item
  47).

**§2 The world (ODD: input data and initialisation).**
- **The nodes** (SPEC §0.2, §1.1, §2.1, §2.2.5):
  - 204 country rows: 177 geometry rows and 27 point rows;
  - 202 inhabited countries: 175 drawn as shapes, 27 as dots.
- **Regions:** 37 countries split into 273 regions, with the grouping rules C1–C3 and the merge rule (SPEC §2.2.6,
  §4.4).
- **Air** (SPEC §2.2.2): 383 airports, and a gravity air network of about 24,000 routes. W gives the exact edge count
  from `world.airTo`, computed by script (`tools/realism-p9-after.json` records `airEdges` 23,861 in its engine block).
- **Land** (SPEC §2.2.3, §4.4): 319 pairs, by class:

  | Class | Pairs |
  |---|---|
  | Open | 53 |
  | Normal | 228 |
  | Restricted | 17 |
  | Closed | 21 |

  Each class carries its curated reason. The US land volumes come from BTS 2024.
- **Links and sea** (SPEC §2.2.4): fixed links, and 41 sea routes (25 ferry, 16 boat) with `volSource`.
- **Climate:** 1991–2020 normals, population-weighted (SPEC §2.2.1, §4.4).
- **A table of every source** with its vintage and licence (SPEC §4.3; L4; §4.3 of this plan). It states the temporal
  mismatch openly:
  - airports' totals are from about 2023;
  - GHS-POP is epoch 2020;
  - WDI and WGI are the 2025 releases;
  - one present-day network is used for scenarios set in 2002–2022 (SPEC §5.8 item 9: "today's air network for every
    scenario").
- **Provenance gaps**, stated plainly and repeated in §10:
  - **The 177 mapped-country rows** (population, area, urban share, GDP per head, govIndex, healthIndex, military and
    guns indices, `airPaxM`) are "the project's estimates" (SPEC §4.3) with no per-row source.
  - **The airports:** 359 of 383 rows have none (L11).
  - **Why it matters:** govIndex and healthIndex drive detection, announcement and cover-up delays and the reporting
    shares (SPEC §2.6, §2.13), for named real countries.
- **Reproducible pipelines:** borders, climate and regions, each with pinned inputs, sha256 checks and byte-exact
  `--check` modes (SPEC §4.4).

**§3 The zombie engine as an abstract outbreak model.**
- **3.1 Purpose and design concepts.** The pathogen is fictional, with strain sliders, so the tool claims no real
  disease.
  - **Structure:** a stochastic metapopulation compartment model, with one pool per country or region coupled by air,
    land, fixed links and sea.
  - **Positioning:**
    - pedagogical zombie models: Munz et al. 2009 [V]; Alemi et al. 2015, already the anchor of `REG_WALK_KMD` (SPEC
      §2.3);
    - air-network metapopulation models: Rvachev & Longini 1985 [V]; Colizza et al. 2006 and Balcan et al. 2009, cited
      without opening (see the rules above);
    - gravity mobility: Viboud et al. 2006 [V].
  - **What is deliberately unrealistic:** SPEC §5.8 item 9's list, quoted.
  - **Structural assumptions,** listed explicitly (each from SPEC by section, and repeated in §10):
    - homogeneous mixing within each pool;
    - no age, household or contact structure;
    - no individual transmission heterogeneity (overdispersion), which matters for early extinction and arrival timing,
      above all for presets prone to superspreading;
    - an Erlang-2 incubation period;
    - one present-day travel network for every scenario;
    - whatever SPEC says about health-system capacity, or "not modelled" where SPEC says nothing;
    - in pathogen mode, the hospitalised and the dead leave the mixing pool, so severity acts on transmission (section
      7; SPEC §2.14.3 and §2.14.5).
  - **The reproduction number.** W either defines a reproduction number for each strain from SPEC, or explains why R0 is
    not well defined here (the density floor, the crowding exponent, the fear feedback), and gives early growth rates or
    doubling times where SPEC or an in-sample results file states them. Otherwise it is recorded as a limit.
- **3.2 Entities and state variables.**
  - **Compartments:** S, E1 and E2 (Erlang-2 incubation), Z, C, X, and R (hiding) per pool (SPEC §2.1, §2.7).
  - **Per government:** the status machine (SPEC §2.6.1).
  - **Behaviour:** fear, fatigue and trust (SPEC §2.7.4); learning (SPEC §2.7.5).
- **3.3 Process overview and scheduling.** The daily step order (SPEC §2.5), and 4–24 sub-steps a day (SPEC §2.7.1;
  `GUIDE_FORMULA_FACTS` `substeps`, SPEC §5.8).
- **3.4 Submodels, with equations.** Each equation is transcribed from SPEC, not from a paraphrase, and spot-checked
  against `src/sim.js` by line, under the reading rules above:
  - **Local dynamics:** the force of infection with its density floor and crowding exponent, and the rate table (SPEC
    §2.7.1; `src/sim.js:2658`, `stepLocal`); the discrete mode and its switching thresholds (SPEC §2.7.2); hiding
    (§2.7.3); fear, fatigue and trust (§2.7.4); learning (§2.7.5); cordons (§2.7.6).
  - **Movement:**
    - domestic movement (SPEC §2.8.1);
    - air, with the gravity kernel, the departure volume and in-flight turning (SPEC §2.2.2, §2.8.2);
    - zombie flights (SPEC §2.8.3);
    - land and links (SPEC §2.2.3, §2.8.4);
    - sea (SPEC §2.2.4, §2.8.5);
    - integer draws and allocation (SPEC §2.8.6).
  - **Events and end states:** events (SPEC §2.9); end states and the world-falls rule (SPEC §2.10).
- **3.5 Parameters.**
  - The 14 user parameters (SPEC §2.3; `PARAM_META`); `DEFAULT_PARAMS` (25 keys) and its 11 hidden hooks;
    `ZSim.CONSTANTS` (90) with value, unit and meaning (SPEC §2.3); the four strain presets (SPEC §2.4). Counted at
    `56679e3` by this revision's planner, in memory.
  - A summary table here, with every constant classified in **Appendix B**, each with one of five classes:
    - **data:** read from input data;
    - **literature (source value):** the value is taken from a named source, for example `ANN_MEAN` on Kluberg et al.
      2016 or `IMPORT_P` on Niehus et al. 2020, where SPEC says the value comes from the source;
    - **literature (bracketed):** a source only brackets the value or motivates its form. The observer's share and power
      constants (`A_LO`, `A_HI`, `A_POW`, `D_LO`, `D_HI`, `D_POW`) and its ramps are design functional forms that SPEC
      §2.13's evidence table only brackets ("between COVID-19 and Ebola"); they are not estimates. `FEAR_AIR` on Bajardi
      et al. 2011 and `REG_WALK_KMD` on Alemi et al. 2015 go in whichever literature class SPEC's words support;
    - **calibrated:** on SPEC §2.12's tunable list and tuned under its procedure;
    - **design:** no recorded calibration. Constants set in v1–v3, before version control, may have been tuned
      informally, and the write-up says so.

    The class comes from SPEC's own words only. A constant whose class SPEC does not state is "design (not stated)" and
    is flagged to R-M. The counts per class are reported.
- **3.6 Calibration** (SPEC §2.12; A5, A15, A32).
  - **The sets:** the §7 set (seeds 1–6 × Brazil, India, Nigeria, Germany, Japan; 30 runs per strain) and the 230-run
    set.
  - **The bands are design targets** that give each strain its character, not empirical facts. The current values are
    quoted from SPEC §2.12's table (package 9's).
  - **The procedure:** the tuning order, the ranges, the never-tune list, and the conflict and stop rules.
  - **What has been tuned:** since realism package 1, two constants (A5: `REG_WALK_KMD` 20 → 23, `REG_LOCK` 0.5 → 0.6).
  - **The survivor tail** is a 72-seed statistic (A15).

**§4 The fog-of-war reporting model** (SPEC §2.13; `src/official.js`; A26, A27, A28).
- **A separate observer** that never writes to the simulation (A26). Its bytes are unchanged since package 6 (sha256
  `20917397…`; G-engine).
- **The constants:** 19 (`ZOfficial.CONSTANTS`, counted at `56679e3`), pre-registered (A27). They give:
  - the reporting cadence;
  - the case and death reporting lags;
  - the case and death reporting shares, as functions of the health and government indices;
  - the ramps, the noise and the cap.

  Each is transcribed exactly from SPEC §2.13's constants table.
- **The rules:** publication rules (a)–(d), the freezes, invariants I1–I9, and hash-based jitter with no random stream.
  U1: reported cases are never below reported deaths (A28).
- **The anchors:** SPEC §2.13's evidence table, row by row, with each source and DOI as R-E verified them on 2026-10-12
  (CDC's Ebola pages are cited from archived copies). R-E was an internal Claude agent, so the verification is internal,
  not independent. The anchors are how inputs were set or bracketed (§3.5's literature classes), not a check of the
  model.
- **A dependence the held-out rows inherit.** The evidence table includes a SARS 2003 reporting event, so the held-out
  row `pathogen.rep.sars` is not independent of the observer's design anchors. The write-up says so here and in §9.5,
  naming the row of the table only, with no figure from it.
- **Report-only official rows:** the in-sample rows of `tools/official-p9.json`, quoted as displays beside the
  real-world benchmarks they are compared with (README "Fog of war", lines 598–637, outside the protected text).
- **In pathogen mode** the observer is byte-identical (J20 (a)); its reporting rows against the literature are package
  11's L5 rows (A35's table), in-sample, quoted from A35 since the design-check file holds them as report rows:
  - `pathogen.rep.covidCases` and `.covidDeaths` within their anchored ranges. **These are consistency (face-validity)
    checks, not external validation:** their comparators, Bergeri 2022 and Msemburi 2023, are the observer's own
    anchors (`docs/package-11-plan.md:1262`: "in-sample: the observer's own anchors"), and the anchored range for cases
    is very wide (1.8–176.7 infections per confirmed case across regions, A35). §9.3's table classes them so;
  - `pathogen.rep.h1n1Us` and `.h1n1Deaths` failing, as predicted, and by how much: about 2.0–2.1 infections per
    reported US case against Reed 2009's 79 (47–148), and about 2.5 deaths per reported death worldwide against about
    10–15× (Dawood 2012, Simonsen 2013) (A35; `tools/p11-design-check.json`'s report rows);
  - `pathogen.rep.importCheck` within the screening literature.
- **Limits:**
  - The model is anchored on COVID-19, Ebola, cholera and death registration, and **it is not disease-specific**: the
    same shares and lags apply to every preset (J20 (a); per-disease factors are B.2 item 37). This limit is also one
    of §0's first ten.
  - For the H1N1-like preset the reporting rows were predicted to fail and do (above): its official figures under-count
    infections about 2× and deaths about 2.5×, so a room sees a far clearer picture than in 2009, and its international
    spread is compressed (`pathogen.h1n1.timing`'s display begins "map -53.4 d · span ratio 0.31 (13.4 d / 42.8 d)":
    the simulated arrivals span about a third of the real span; W states the timing offset as SPEC §7.4 defines it).
    The guide says so beside its H1N1-like variant (§5.1 item 8 (b)).
  - For the SARS-like preset only the pre-registered prediction is given ("fails: the observer under-reports about
    1.5–3×", `docs/package-11-plan.md:1266`). Its result, `pathogen.rep.sars`, is reported with the held-out rows (L9).
  - Per-disease reporting factors are not built (J20 (b), B.2 item 37).

**§5 Government behaviour** (SPEC §2.5, §2.6; A32).
- **Readiness and response.**
- **The status machine** (SPEC §2.6.1), with the formula ranges of `GUIDE_FORMULA_FACTS` (SPEC §5.8):
  - closures after 2–10 days;
  - martial law after 1–5 days, on the government's own count (A32);
  - collapse at 3–20% of the crowd.
- **Announcements, denial, cover-ups, leaks and imported cases** (SPEC §2.6.2): `ANN_MEAN` on Kluberg et al. 2016;
  `IMPORT_P` on Niehus et al. 2020.
- **What reads the announced status and what reads the truth** (SPEC §2.6.3).
- **Each government's own count** since package 9 (A32; README "Governments act on their own figures (package 9)", lines
  638–668).
- **Travel-policy levels and the global alert.**
- **In pathogen mode** (SPEC §2.14.7): the same machine on the government's own count of severe cases, the orders lever
  (Never, Late, On the count, Early) with its PSI pre-selection called a design choice (J8), and lifting after 21 days
  below a quarter of the threshold (J9).
- **Limit:** government effectiveness stands in for transparency (B.1 #17).

**§6 Exercise mode** (SPEC §3.9, §5.10; A34; README "Exercise mode (package 10)", lines 669–827;
`docs/package-10-plan.md`).
- **It changes nothing in the engine:**
  - the engine contract, and one gated private sequence (A34 D4; P10-7);
  - turns of `CADENCE` days;
  - simulated and recorded-only decisions (the README's decision table, "Cells, teams and decisions", README:704);
  - the seven inject kinds;
  - the record, and exact replay on the same browser engine (D24);
  - the leak guards (U10-7).
- **In pathogen mode** (A35, J22, J28): the pathogen adapter, the record extended additively (`engine.mode` "pathogen"),
  and the desk's two added decision kinds (`world.orders`, `lock`).
- **In both outputs** (A36): a record made in the offline file is the same bytes as one made in the fragment and replays
  in the other (U12-9); at top level the report sheet adds Print / Save as PDF and the Save hint.
- **The after-action report,** and its counterfactuals: single runs, labelled "Decisions interact; this is one run, not
  a forecast". The size of every intervention's effect (border closures, travel policy, cordons, martial law,
  stay-at-home orders) is a design value, not evidence, so a counterfactual's difference is not evidence for or against
  any measure (§10 limit 5; the guide's outcome-bias guidance, §5.1 item 10).
- **As a training instrument:** built to the concept note's 2–3 hour tabletop (`docs/package-10-plan.md:14-24`). Not
  evaluated with real trainers or participants (§10).

**§7 Pathogen mode** (SPEC §2.14 and §5.11; A35; `docs/package-11-plan.md`).
- **The model**, cited to SPEC: compartments (§2.14.1), parameters with `clamp` and `check` (§2.14.2), the literature
  table (§2.14.3), `derive()` (§2.14.4), the kernel `stepLocalP` and `poolP` (§2.14.5), responses inside the kernel and
  the response constants (§2.14.6), government behaviour (§2.14.7), travel (§2.14.8), the rules switched off (§2.14.9),
  history, views, `explainP` and the outcome (§2.14.10), events (§2.14.11), the observer contract (§2.14.12), the edit
  manifest on shared code (§2.14.13), determinism and identity (§2.14.14) and the held-out dependency set (§2.14.15).
  The plan's §3 (`docs/package-11-plan.md:826-1127`) is cited as the design record.
- **The four "-like" presets** (COVID-19-like (2020), 2009 H1N1-like, SARS-like, mpox-like (2022); J17, flagged with J18
  for the user):
  - **The literature table.** For each preset value it gives: the value; the estimand; the setting or population of the
    source; the source's uncertainty interval, not only its point value (or "not stated in SPEC §2.14.3"); the mapping
    through `derive()`; the source and DOI; and the verification row (package 11's row K or M) that checks the realised
    quantity. **For the SARS-like and mpox-like presets that cell reads "none run (held-out preset; package 12's K4)"**:
    A35's predictions-against-results table covers "COVID-19-like, H1N1-like and synthetic diseases only; no SARS-like
    or mpox-like world run" (`SPEC.md:3459`), so no row K or M and no design-check run verifies those two presets
    (finaliser, critic 1's M1 (b)).
    - The COVID-19-like and H1N1-like rows are reproduced from SPEC §2.14.3.
    - **The SARS-like and mpox-like rows** are reproduced **cell by cell through a cell-level withholding printer**: a
      cell that `k4Holds` flags is replaced by "see SPEC §2.14.3" and never printed. Their sources are cited by author,
      year and DOI from SPEC §4.3's disease-presets row (Lipsitch 2003, Donnelly 2003, Leung 2006, Leung 2004, Guzzetta
      2022, Ward 2022, Riser 2023, Patel 2022, Mercer 2013 (Natsal-3)) and from Crossref metadata (logged), in a format
      that passes D13-13. Their values are literature natural history, not arrival-order results; reading them is
      held-out-adjacent and logged (package 11 §2.6).
  - The value rules (`docs/package-11-plan.md:628-652`) and the transcription rule (J19).
  - The transcription fixes, the citation fixes and the values left unverified, carried forward from A35 (never from
    `data/pathogens.json`): package 11's R-E, an internal Claude agent (so the check is internal, not independent),
    checked 42 values, 36 confirmed, two transcription fixes, two citation fixes, two unverified (A35, the table
    commit). **The two unverified values are named**, and each table cell carries "[unverified]": the 2009 H1N1-like
    onset to death, 12 d (Louie 2009), and the SARS-like deaths per infection, 0.17 (Leung 2004). Both full texts were
    paywalled, so package 11 kept the plan values within its bracket (A35; B.1 item 65). What each feeds: the H1N1-like
    value feeds package 11's row K5 (12.00 d) and the death timing behind `pathogen.rep.h1n1Deaths`; the SARS-like
    value feeds only the held-out preset.
  - The values package 13 could not re-verify because their sources are barred or SARS- or mpox-adjacent, listed by
    name.
  - The structural assumptions of §3.1 as they apply to each preset (no age structure, no hospital capacity, no
    seasonality, no prior immunity: J13–J15, B.1 item 48), and each preset's R0 or early growth as SPEC §2.14 states it
    (or recorded as a limit), with the early-growth bias of exponential stages (B.1 item 49).
  - **Severity acts on transmission** (finaliser, critic 1's M1 (a)). IHR, IFR and onset to death act on the force of
    infection, because the hospitalised (H) and the dead (X) leave the mixing pool (SPEC §2.14.3, "Which values reach a
    held-out row", `SPEC.md:1090`; §2.14.5). For the in-sample presets the effect is slight: package 11's row K2 gives
    final sizes 0.8465 against z(2.2) = 0.8437 (COVID-19-like) and 0.5838 against 0.5828 (H1N1-like). **For the
    SARS-like preset it is not:** on one pool its final size overshoots the final-size relation by about 5–6 points, so
    its totals are partly a model artefact. This was found only at package 11's final review, after the held-out
    measurement (A35, final-review defect (1), `SPEC.md:3711`; B.1 item 63; README:1032). W states it here, in section
    9.5's qualifications, in section 9.8 and in the limits, from those three places only.
  - Each preset's caveats in B.1 items 47–87, by item number; for the SARS-like and mpox-like presets W writes them in
    its own words where the item's text is withheld by the printer, or cites the item number only.
- **The response constants** (SPEC §2.14.6; `docs/package-11-plan.md:756-775`; A35): `ORDER_SCALE` (2.250130901…,
  anchored on Salje 2020's whole French reduction, in-sample and circular for the COVID-19 rows), `ORDER_CAP` 0.9,
  `ISO_DELAY` (2.7 days, Bi et al. 2020), `PSI_CFR` (CDC 2007) and `PG_CLEAR_DAYS` (28).
- **Admissibility** and the barred sources (`docs/package-11-plan.md:628-652`, `:788-798`), with R-E2's admissibility
  check of the SARS-like R0 (A35). R-E2, like R-E, was an internal Claude agent, and the write-up labels both so.
- **The framing:** the stamp, J26 (§1) and `use.disease`.
- **The validation layers L0–L5** are summarised in §9 of the write-up.

**§8 Determinism and reproducibility** (SPEC §2.11, §3.6, §4.1, §4.2, §7.3; A24; `docs/v8-maglev-fault.md`).
- **The randomness:** `mulberry32` and `hash32` as copied code; six stream families; the Poisson and binomial
  approximations; the invariants.
- **Across browsers:** bit-equality is best effort only (last-ulp `Math.exp`, `log` and `cos`); exercise replay is exact
  only on the same browser engine (B.1 item 28, D24).
- **The identity suite** runs against frozen baselines under `--no-maglev-escape-analysis` (A24). The frozen engines and
  their hashes are listed in SPEC §0.3 (`tools/baseline-v2/` to `tools/baseline-v9/`). Harness JSON records the engine
  and ZDATA hashes (SPEC §7.4). Scenario codes are in SPEC §3.6 (Z1–Z3, P1, P2), and the build's freshness rule in SPEC
  §4.2.
- **Package 11's freeze:** `tools/pathogen-freeze.json` (16 files' sha256, the wrapper's sha256 and the held-out
  dependency set; P11-F) and `tools/baseline-v9/` (A35).
- **Package 12's supply chain** (A36; SPEC §4.3; K21): vendored and hashed dependencies, each matched by at least two
  published hashes from separately operated services and a registry signature, with a 14-day freshness rule
  (`vendor/manifest.json`); the CycloneDX 1.5 SBOM; `SHA256SUMS`; `node tools/vendor-verify.mjs --offline`; a
  reproducible `builtAt` (`SOURCE_DATE_EPOCH`, else `ZDATA_BUILT_AT`), so two builds are byte-identical (B12-7). What
  the agreement proves and does not (B.1 item 100) is stated.
- **Every results file quoted** gets a row: its commit, its engine and ZDATA hashes (recorded in the file), and the
  Node.js and V8 versions and flags it ran under. `tools/realism-p9-after.json`'s top-level keys show no runtime-version
  field (re-checked at `56679e3`); A35 records Node v24.14.0 for package 11's step 7 and measurement. Where the version
  is not recorded, the table says so and §10 records it as a limit, since cross-engine last-ulp differences are
  acknowledged.
- **Appendix D** gives the commands to reproduce each in-sample check, taken only from README lines 17–63 (the run
  instructions at the top of "Test it") and SPEC §7, never from "Test it" as a whole. Commands that compute held-out
  rows (the realism harness's held-out, ladder and `--pathogen --heldout` modes, SPEC §7.5) are named and marked
  "computes held-out rows: refused without the authorisation of SPEC §7.5's interlock, and running it is an exposure",
  never given as steps. Package 13 re-ran nothing, so Appendix D says its commands were not exercised by package 13.

**§9 Validation** (Eddy et al. 2012's taxonomy).
- **9.1 Verification:**
  - the unit tests with their ids and counts (SPEC §7.1, §7.2: 414 in the parallel phase and 3 timing tests at package
    12's acceptance);
  - the identity suites (§7.3), and package 11's zombie identity (P11-0, P11-0b, P11-1, P11-S; the four L0b runs);
  - the observer invariants (P6);
  - exercise determinism (P10-4, P10-8) and record identity across outputs (U12-9);
  - package 11's rows K1–K9 and M1–M10, P11-A and P11-O (A35). **They verify two of the four presets** (the
    COVID-19-like and H1N1-like ones, plus synthetic diseases); no row runs the SARS-like or mpox-like preset (A35's
    predictions table, `SPEC.md:3459`);
  - the smoke (§7.6) and the spec check (§7.8).
- **9.2 Face validity.**
  - The calibration bands are design targets for strain behaviour (SPEC §2.12): face validity only.
  - The guide's "deliberately unrealistic" list (SPEC §5.8 item 9).
  - Package 11's design check (DC-1 to DC-6; `tools/p11-design-check.json`), whose bands are design expectations: three
    missed and reported (A35; B.1 item 60). Like the rows K and M, it ran the COVID-19-like and H1N1-like presets only.
- **9.3 Dependent (in-sample) external validation, and the classification of every target.**
  - **The target classification.** SPEC §7.4's 34 targeted rows are not 34 validations, so "32 of 34 targets pass" is
    never presented as external validation. A table gives each targeted row id, what it measures, exactly one class from
    Eddy et al. 2012, and pass or fail. The classes come from SPEC's own words, and R-M checks every assignment:
    - **verification:** rows that SPEC calls data plumbing, "true by construction" (for example `borders.usLand`,
      `micro.rule`, `regions.data`, `denial.flag`), and the run-time timings (`perf.*`);
    - **calibration target:** rows the calibration procedure tunes towards (for example the `personalities.*` bands and
      `tail.*`);
    - **face validity:** rows that check plausible behaviour against design expectations (for example `demo.*` and
      `islands.*`, as SPEC words them);
    - **dependent external validation:** `covid.*` and `h1n1.*`, the only zombie rows that compare the model's output
      with outside outbreak data. `climate.*` compares the climate inputs with a reanalysis; W classes it as input-data
      verification or dependent external validation, with the reason, and R-M checks.

    The pass count is reported per class. `borders.korPrk` and `borders.indChn` fail at 3 of 16 against ≤ 2 of 16, a
    failure accepted in advance (`docs/package-9-plan.md:219`, D10 (a); SPEC §2.12), and the table gives their class.
    Package 11's in-sample rows (below) get the same classification.
  - **The arrival-order instrument,** in full (SPEC §7.4): `EPI_STRAIN`, responses off, Lax, 20 bitten, 450 days, seeds
    1–40; Spearman ρ of the ensemble-mean first-arrival day against the real date; a 90% country bootstrap (B = 2000);
    the distance and airport-size baselines; the two-stage paired Δ. In pathogen mode the same instrument with the
    disease presets (`--only pathogen`, SPEC §7.4; `docs/package-11-plan.md:1225-1251`).
    - The 90% interval is a country bootstrap of the ensemble mean. It covers neither run-to-run variability nor
      parameter uncertainty, and the write-up says so.
    - How countries the simulation never reaches are handled (censoring) in the in-sample rows, from SPEC §7.4, not only
      in the held-out method.
  - **What is compared, and how that was chosen.** The arrival-order rows compare the simulated **true** first arrival
    with the real first **reported** case. SPEC §7.4 records the choice (`SPEC.md:2811`): "Arrival scores best, so the
    arrival-order rows stay on first arrival". That is a choice among arrival, detection and announcement made on
    in-sample scores, and the write-up says so. It quotes the in-sample rows `observe.covid` and `observe.h1n1`, with
    their `.detection` and `.announcement` sub-rows (ρ of arrival, detection and announcement, responses on), beside
    `covid.rho` and `h1n1.rho`, since announcement is the like-for-like quantity; and package 11's
    `pathogen.covid.firstReport` and `pathogen.h1n1.firstReport` (responses on, the official first report) beside its
    main rows.
  - **Why COVID-19 and H1N1 are dependent (in-sample) validation:** the air network was chosen on them (A20; B.1 #19),
    so agreement is partly by construction.
  - **The zombie values**, as displays from `tools/realism-p9-after.json` (re-read under the guard by this revision's
    planner):
    - COVID-19: `covid.rho`, `covid.rhoPerSeed`, `covid.full`, `covid.basePax`, `covid.baseDist`;
    - H1N1: `h1n1.rho`, `h1n1.rhoPerSeed`, `h1n1.full`, `h1n1.basePax`, `h1n1.baseDist`;
    - climate: `climate.maeAll`.

    `rhoPerSeed` (the mean per-run ρ) stands beside the ensemble-mean ρ, because an exercise shows one run. H1N1's
    baselines are quoted the same way as COVID-19's. For example `covid.rho` "0.798 [0.742–0.839] (n=170)",
    `covid.basePax` "0.772 [0.712–0.817]", `covid.baseDist` "0.361 [0.24–0.47]", `covid.rhoPerSeed` "0.7 ± 0.027";
    `h1n1.rho` "0.712 [0.626–0.782] (n=128)", `h1n1.basePax` "0.652 [0.555–0.725]", `h1n1.rhoPerSeed` "0.601 ± 0.043".
    W and S re-read every value under the guard (D13-4).
  - **What a single run shows** (finaliser, critic 1's S2). W states it in words: the mean single-run ρ is below the
    airport-size baseline for COVID-19 (0.7 against 0.772) and for H1N1 (0.601 against 0.652), and for H1N1 it is also
    below the 0.70 target, which passes only as an ensemble mean. So the arrival order of the one run an exercise shows
    is no better evidence than ranking countries by hub size. The same sentence goes into section 0 and the guide's
    limits (§5.1 item 12).
  - **The honest sentence on the airport-size baseline.** For the zombie instrument, in L11's wording: no paired
    comparison is computed in-sample, so the model is not shown to beat the baseline, and arrival order largely reflects
    hub size. Never "the data cannot separate them". **For pathogen mode a paired comparison exists in-sample:**
    `pathogen.covid.map`, `pathogen.covid.full`, `pathogen.h1n1.map` and `pathogen.h1n1.full` each carry "Δ airport"
    with its 90% paired-bootstrap interval (`pgPairBoot`, A35), quoted as displays; the write-up states which intervals
    include 0 (COVID-19 map, both H1N1 sets) and which do not (COVID-19 full), with no inference beyond them.
  - **The page's own sentence over-reads** (finaliser, critic 2's S4). The page's guide prints that the model "beats the
    naive rule" whenever `covid.rho`'s point estimate exceeds `covid.basePax`'s (SPEC §5.8, `SPEC.md:2239`), with no
    paired comparison behind it. W says so here, in one sentence, and that the page is frozen in package 13 (a new B.1
    limit and B.2 item, §11).
  - **What the disease adds, in-sample:** `pathogen.covid.deltaZombie` and `pathogen.h1n1.deltaZombie` (each interval
    includes 0: "no measurable change" against the zombie instrument) and `pathogen.*.originSkill` (the true origin
    against the median of five wrong origins), quoted as displays: arrival order on this network barely depends on the
    disease (§9.4).
  - **A within-data hold-out, kept apart.** `regions.holdout` and `regions.holdoutDetail` are in-sample rows: a hold-out
    inside the regions data, as SPEC words it. They are classified separately and named so that they are not confused
    with the SARS and mpox held-out set.
  - **The official-figures rows** (`tools/official-p9.json`, 7 rows).
  - **Pathogen in-sample rows** (A35 and `tools/realism-p11-pathogen.json`, 16 rows):
    - the non-inferiority line (J23: `pathogen.covid.ni`, `pathogen.h1n1.ni`, each "PASS (near the limit)");
    - ρ ≥ 0.70 (`pathogen.*.rho70`; H1N1 near the limit, B.1 item 78);
    - `deltaZombie`, `originSkill`, `timing` (COVID-19 outside its expectation, H1N1 as expected) and `firstReport`;
    - the natural-history and reporting rows, with their predictions and results, including the predicted failures and
      the outside row (`pathogen.nh.h1n1Attack`). Its explanation names the `fear` hook (finaliser, critic 1's S11):
      the H1N1-like attack rate is 39.6% with the behavioural fear response and 58.4% without it (A35), so a design
      behaviour with a large effect, not the natural history alone, brings it towards Van Kerkhove 2013's 24%;
    - **the reporting rows by class:** `pathogen.rep.covidCases` and `.covidDeaths` are consistency (face-validity)
      checks against the observer's own anchors, not external validation (§4 of the write-up; critic 1's S3), and the
      table classes them so; `pathogen.rep.h1n1Us` and `.h1n1Deaths` are comparisons with outside data that fail, as
      predicted;
    - the design check.
- **9.4 What arrival order can and cannot show** (`docs/package-11-plan.md:814-824`):
  - it barely depends on the disease's tempo (and in-sample `deltaZombie` finds no measurable change);
  - for COVID-19, the origin barely matters either: `pathogen.covid.originSkill`'s display gives the five wrong origins
    0.74–0.791 on the map set (against the true origin's 0.797 and the airport baseline's `covid.basePax` 0.772), quoted
    as the display with its row id;
  - for H1N1 the origin does matter: `pathogen.h1n1.originSkill`'s map set gives the true origin +0.146 over the median
    wrong one.

  So on COVID-19 it tests the network more than the origin or the disease parameters, and on H1N1 the network and the
  origin. Brockmann and Helbing make the same point (cited, not read). The first draft's "wrong-origin COVID-19 scores
  0.748–0.790" is a planning-prototype figure on the zombie instrument (`docs/package-11-plan.md:817`), not a measured
  row, so D13-4 could not check it; W never uses it, and labels any prototype figure as such (critic 1's S8).
- **9.5 Held-out (out-of-sample) external validation, and its discipline.**
  - **What is held out:** SARS 2003 and mpox 2022 arrival order. The six zombie `heldout.*` ids, and package 11's 31
    pathogen held-out rows (`pathogen.heldout.*`, six ids with four sub-rows each, and `pathogen.rep.sars`; A35), every
    id from SPEC §7.5. **This is held-out (out-of-sample) external validation, intended as independent in Eddy's sense;
    its independence is qualified by** the re-use of the set and the director's sight of its results, the agents'
    general knowledge of SARS and mpox spread, the observer's SARS 2003 anchor and one present-day network standing in
    for 2003 (below). The write-up never calls it simply "independent validation" (finaliser, critic 1's S1; §0 and
    section 11 of the write-up say the same).
  - **The rule:** SPEC §7.5's rule and clauses, package 11's H1–H11 and EF-18, the guard with its J25 extensions, and
    the held-out interlock (SPEC §7.5; A35).
  - **Fixed choices:** the fixed origins and months, and the reference schemas without dates (SPEC §7.5).
  - **The log:** every read and computation logged (SPEC §7.5; A6); entries 47 to 50 and package 12's acceptance entry
    (A35, A36).
  - **Measured once per data freeze, then once after a freeze.** Zombie held-out rows were computed at every data
    freeze: SPEC §0.3's files (`realism-v4-full`, `-v5` to `-v8`) and the held-out ladder, with A6's prototype as well.
    W states the total number of measurements, counted from SPEC §0.3's file list and the A-records, never from the
    files. Each run was on a changed model, and each result was published in the README, where the project's director
    saw it before directing the next package, so later versions were designed after earlier held-out results existed.
    The set is a test set reported repeatedly, not a single untouched one, even though no agent tuned on it. **Package
    11's measurement** (`tools/realism-v9.json`, `7d890c4`, 22:11–22:17 UTC on 2026-10-17) ran once, after the freeze
    (`6ae68e6`) and through the frozen wrapper's interlock; the zombie rows were "identical" to v8's, and the 31
    pathogen held-out rows were written unread (A35; `docs/package-11-plan.md:1320-1348`).
  - **Package 11's pre-registered expectations,** verbatim (`docs/package-11-plan.md:1350-1356`), with "pre-registered"
    qualified at its first use ("Words used throughout"), and **the operational readings** fixed before the README
    writer read the file (A35, H11): "includes 0" means lower ≤ 0 ≤ upper; "mpox-like is the weakest" means the row with
    the lowest point Δρ, met only if every row at that minimum is mpox-like, "does not arise" if no Δρ is below 0;
    `pathogen.rep.sars` "fails" when its median is above 1/0.9 true infections per reported case; rows with no
    expectation read "report only", with a mechanical comparison labelled as not a verdict.
  - **The honesty qualifications, stated in full:**
    - A6: package 3's design prototype printed held-out rows in 12 of its 35 logged results while mechanisms were still
      changing, and nothing was chosen on them. "Never used to tune" therefore needs that qualification.
    - The repeated measurement above.
    - Agents carry general knowledge of where SARS and mpox went (`docs/package-11-plan.md:796-798`).
    - SPEC §2.13's evidence table, from which the observer's constants were set or bracketed, includes a SARS 2003
      reporting event, so `pathogen.rep.sars` is not independent of the observer's design anchors (§4).
    - The Δρ sub-rows expose the zombie held-out ρ (H9; entry 47).
    - **A35's recorded exposures around the measurement**, each without a held-out value: the README writer's verifier
      first printed counts of verdict phrases, from which the verdicts can be partly inferred (removed; nothing
      changed); before fixing the `pathogen.rep.sars` threshold the writer had read a trainer's approximate observation
      of reporting in a SARS-like run (the threshold sits far from it and from the predicted band; logged); and after
      the measurement trainer agents and their skeptics ran SARS-like and mpox-like worlds for the page's wording
      review, which changed wording only, with the held-out dependency set unchanged (A35, step 9 and Held-out
      handling). W cites them from A35 by name, never quoting figures.
    - The held-out preset surfaces were shown to agents before the measurement (selected, never started) and run after
      it (A35).
    - One present-day air network stands in for 2003 and 2022 alike (SPEC §5.8 item 9).
    - **No verification row covers the held-out presets**, and the SARS-like preset's final size overshoots on one
      pool, an artefact of severity acting on transmission found only after the measurement (section 7; B.1 item 63).
      The held-out SARS-like rows were computed on that preset. W states this as a limit of method, with no held-out
      value and no verdict.
  - **What the pointer cannot vouch for.** No package 13 reviewer assessed the held-out results, how they are
    interpreted, or whether this section agrees with the README's protected results text. That text may still carry the
    stale airport-baseline claim (L11). The write-up names the package that last reviewed that text, from the A-records
    (or "not recorded"), and says that it points readers to text it cannot vouch for.
  - **The results (L9 (a)).** A table of row ids, what each measures, the pre-registered expectation where one exists,
    and the column "Result: README (protected), reported good or bad". Then the sentence: "The held-out results are in
    `README.md`: the zombie rows in the realism results between 'Test it' and 'Publish it', and the pathogen rows in the
    held-out results subsection of 'Pathogen mode (package 11)'. They are not repeated here (§9.6)."
- **9.6 Why this document carries no held-out value.** One paragraph: L9's reasoning, written for outside readers.
- **9.7 What has not been validated or done:**
  - predictive (prospective) validation: none;
  - cross validity (comparison with another model): none;
  - epidemic curves (by design: the virus is fictional, and the presets are illustrative);
  - sensitivity and uncertainty beyond seeds, lever checks and calibration ladders (no global analysis);
  - many design constants, and the size of every intervention's effect;
  - the structural assumptions of §3.1;
  - exercise mode with trainers;
  - the temporal mismatch.
- **9.8 Post-hoc changes and failures,** disclosed:
  - A1: the regions' timing target moved after the pre-registered slope failed (4.2 and 9.5 days per tenfold area,
    against 15);
  - A2: the surveillance check was re-based after it failed;
  - A5: `REG_LOCK` was re-calibrated after the survivor tail failed;
  - A15: the survivor check was re-based to 72 seeds;
  - package 9 shipped two failing targets;
  - package 11 (A35): M1 (Fraser's ordering) fails as worded with a correct kernel and holds with tracing saturated;
    three design-check bands were missed (DC-1, DC-5, DC-6); `pathogen.nh.h1n1Attack` fell outside its prediction; the
    predicted failures (`pathogen.nh.h1n1HospFatality`, `pathogen.rep.h1n1Us`, `pathogen.rep.h1n1Deaths`) failed;
    `pgCheck`'s refusal was widened after the table commit (no preset's feasibility changed); and the four item 8
    exemptions were added after G9 failed, on the user's own instruction of 2026-10-19;
  - package 11's final review found, after the held-out measurement, that the SARS-like preset's final size overshoots
    the final-size relation by about 5–6 points on one pool (A35, final-review defect (1); B.1 item 63; section 7);
  - **missed time budgets and a post-hoc move** (finaliser, critic 1's M2), each from the A-records:
    - package 11's P11-perf failed on time in `npm test`'s parallel phase and was then moved to `npm run test:perf`, a
      change made after a failure (A35, the acceptance's first stop; its limits unchanged);
    - package 11's `npm test` parallel phase took +78.6 s against a +20 s budget, about 1.8 times the plan commit's;
      the one optimisation tried was slower and was reverted (A35, the acceptance's second stop; B.1 item 87; B.2
      item 48);
    - package 11's acceptance ran on a machine that was not quiet by SPEC §7.7's rule (the 1-minute load 2.6–11.5 at
      the runs' starts, A35);
    - package 12's `test/readiness.test.mjs` took 5.70–6.40 s alone against its ≤ 5 s budget (5.865–5.950 s at
      acceptance), and the budget was left unchanged for the user (A36; B.1 item 114);
  - a frozen erratum: the `src/sim.js` header record gives DC-2's first two attack rates as 15.3% · 0.35%, against the
    design-check file's 15.2% · 0.34% (`src/sim.js:465`; A35 records the misrounding; frozen under H10).

**§10 Limitations.**
- **Sources:** SPEC Appendix B.1 items 1–114, by reference and in full (package 10's items 21–46, package 11's 47–87,
  package 12's 88–114), and package 12's plan §11 (`docs/package-12-plan.md:1729-1759`). Items that the withholding
  printer withholds (K4 or held-out names) are cited by number only.
- **Written out first** (the ten of §0):
  1. Fictional virus and illustrative presets: never a forecast.
  2. Estimated, unsourced country attributes and airports, and govIndex standing in for transparency.
  3. Arrival order tests the network, not the disease, and in-sample agreement is partly by construction; the arrival
     order of a single run, which is what an exercise shows, scores below a ranking by airport size.
  4. Calibration targets are design choices, many constants are design values, the structural assumptions are simple
     (§3.1), and there is no sensitivity analysis.
  5. The size of every intervention's effect is a design value, and each counterfactual is one run: simulated outcomes
     are not evidence for or against any measure.
  6. The held-out set has been measured at every data freeze (and once after package 11's freeze); its results are in
     the README, not here; and no package 13 reviewer assessed them.
  7. Exercise mode has not been evaluated with real trainers or participants.
  8. Everything was built and reviewed by AI agents of the same system, with no external review.
  9. The reporting model (official figures) is anchored on COVID-19, Ebola, cholera and death registration and is not
     disease-specific: with the H1N1-like preset, official figures are far more complete than they were in 2009, and
     its international spread is compressed (section 4).
  10. The SARS-like and mpox-like presets have no verification row, and the SARS-like preset's totals are partly a
      model artefact (its final size overshoots on one pool, found after the held-out measurement; section 7).
- **Also:** every finding that the review recorded as a limit (§3), the runtime versions where §8 finds them not
  recorded, and that both outputs and every document are in English only (B.1 item 88).

**§11 How this was made, and its review.**
- The AI disclosure (L3).
- The pre-registered plans (qualified as "Words used throughout" says), the delegation, and the user's own decisions
  (A35's four exemptions; A36's localisation decision).
- The review record (`docs/methods-review.md`), labelled as L12 requires.
- Every reviewer is the same AI system as the writers, under the same project rules and framing, so blind spots are
  likely shared.
- The reviewers did not see the held-out results, by design. That is also a limit on the review: no reviewer assessed
  the held-out results, their interpretation, or whether §9.5 agrees with the README's protected text.
- **The page was never seen.** R-TR reviewed on paper only, and no agent opened the page (a built page is a held-out
  file), so the guide has no screenshots and no walk-through informed it (critic 1's S6).
- The held-out validation is described as "held-out (out-of-sample) external validation, intended as independent in
  Eddy's sense", with its qualifications, never as independent validation without them (§9.5).

**Appendices.**
- **A.** The ODD cross-reference, and the TRACE map (L8): where SPEC, the plans and the A-records document each TRACE
  element. A STRESS-ABS map is optional for W.
- **B.** The parameter classification (D13-7). It lists every key of `ZSim.CONSTANTS` (90), `ZOfficial.CONSTANTS` (19),
  `ZSim.PARAM_META` (14), the hidden `ZSim.DEFAULT_PARAMS` hooks, `ZSim.PATHOGEN.CONSTANTS` (12) and
  `ZSim.PATHOGEN.PARAM_META` (15 entries), and the **pathogen-only hidden hooks of `ZSim.PATHOGEN.DEFAULT_PARAMS`**
  (`fear` and `model`: the two keys of its 37 that are in neither `ZSim.DEFAULT_PARAMS` nor `ZSim.PATHOGEN.PARAM_META`,
  counted by the finaliser in memory), each with one of §3.5's five classes and its source (counts at `56679e3`).
  `fear` is a design behaviour with a large effect (the H1N1-like attack rate 39.6% with it, 58.4% without, A35). It
  says that the evidence table was verified by an internal agent (package 6's R-E), and package 11's literature table
  by package 11's R-E and R-E2, all internal Claude agents, not independently.
- **C.** The EPIFORGE 2020 map, with a sentence on why a guideline for forecasting studies is used (L8).
- **D.** Reproduction commands, as §8 limits them.
- **E.** A glossary of the terms the page and the documents use (official figures, lag, under-count, announced, denying,
  cover-up, own count, recorded only, illustrative scenario, the cells and teams), consistent with the page's own
  English wording (`ZTerms` `STRINGS` and `PATHOGEN` and `ZExercise` `STRINGS.en`, read through the filter) and README
  "Words used here" (README:677). There is no glossary file in the repository (package 12's localisation work, which
  would have made one, was dropped).
- **F.** The bibliography: every reference with its DOI or WHO code. "[V]" marks are resolved by R-C or the reference is
  marked "[unverified]". Held-out sources are marked "as recorded; not re-verified (held-out source)".

---

## 3. The review process

**3.1 The reviewers and their briefs.** Each reviewer is a fresh agent and receives:
- the held-out list, the protected text and the K4 surfaces of this plan's "Words used throughout";
- the rule "never open `src/app.js` (grep it only through `node tools/protected.mjs --filter src/app.js`, from the
  repository root); never print README lines 64–493 or 961–1009 or `window.ZREALISM`; never print a K4 surface; never
  open a barred paper";
- the reading rules of §0's "Not asked" (the strict withholding printer, and the narrow one only for R-M's and R-C's
  reads of the SARS-like and mpox-like rows; the filter; no recursive grep; no glob that reaches a held-out file; no
  whole-file grep of the README outside the printer; README hunk headers only through the filter; its own scratch
  subfolder, never the scratchpad root);
- the instruction to log every held-out-adjacent read in a `heldOutReads` field of its result, the reads made by tools
  it runs included (§8.3), and that a restarted agent's result carries it too;
- the held-out sources rule ("Words used throughout"): no web reading of any kind on the international spread of SARS
  2003 or mpox 2022, and no real-world SARS or mpox spread facts (dates, country lists, counts) written from memory in a
  report.

No reviewer runs the build, the smoke, the realism harness, `npm test`, `tools/en-identity.mjs` or any SARS-like or
mpox-like world, and no reviewer opens a built page.

- **R-M, the epidemic modeller.**
  - **Brief:** "Take the perspective of an epidemic modeller from outside the project, experienced in metapopulation and
    air-travel spread models, outbreak-response modelling and model-validation practice. Review `docs/methods.md`
    against SPEC and the code." (The brief never says "independent": L12.)
  - **What R-M assesses:**
    - **Reproducibility:** can each model element be re-implemented from the text (ODD)?
    - **The equations:** spot-check at least 12 against `src/sim.js` and `src/official.js` by line (zombie and pathogen
      kernels both), under the reading rules.
    - **The parameter classes:** is each one honest (source value against bracketed, design meaning no recorded
      calibration)?
    - **The vocabulary:** is calibration kept apart from validation, verification from validation, and dependent from
      independent validation? Is every assignment in §9.3's target classification right?
    - **Honesty:** are the in-sample results, the held-out discipline (including its repeated measurement and A35's
      recorded exposures) and the post-hoc changes described honestly? Is what is compared (true arrival against
      reported first case) disclosed? Is the pathogen paired Δ against the airport baseline reported without
      over-reading?
    - **Balance:** does any sentence summarise performance without saying whether it is in-sample or held-out? Does the
      held-out pointer have the same prominence as the in-sample numbers?
    - **Structure:** are the structural assumptions and the reproduction-number treatment of §3.1 adequate?
    - **Over-claiming:** does any sentence over-claim?
    - **Credibility:** what would a WHO or academic modeller reject?
    - **Limits:** which limits are missing?
  - **Each finding:** MUST, SHOULD or COULD, with its location and a proposed fix.
  - **No new runs:** R-M may propose analyses, which become B.2 items, but may not run or request runs.
- **R-TR, the public-health trainer.**
  - **Brief:** "You design and run tabletop exercises using WHO's Simulation Exercise Manual, WHO's after-action review
    guidance and IHR (2005)."
  - **What R-TR reads, all on paper:** the facilitator guide; the handouts, printed to PDF in a headless browser from
    the handouts file itself (never a built page); the README's exercise-mode text (lines 669–827 at `56679e3`, through
    the withholding printer); `docs/offline.md` and `docs/accessibility.md` §1, §2 and §7; F's headless rehearsal output
    for the zombie sample and the pathogen variant (§5.3); and §0, §1, §6 and §10 of the write-up.
  - **No page walk-through.** The built page is a held-out file ("Words used throughout"), so R-TR opens no page. Seeing
    the live page in a session is a B.2 item: a human pilot. R-TR's review is therefore of text only, the guide has no
    screenshots, and every label of the review says so (§3.3, §5.1 item 1, §11.1).
  - **What R-TR assesses:**
    - can a trainer run the session from the guide alone in 2–3 hours, and are the timings realistic, with the
      contingency and the interpretation note;
    - are the roles clear;
    - are the injects plausible and safe, and does the MSEL-style table work;
    - are the debrief questions tied correctly to the IHR articles, the SPAR and JEE capacities and WHO guidance (verify
      each);
    - does the outcome-bias guidance stop the debrief from treating simulated outcomes as evidence for or against travel
      restrictions or coercive measures;
    - is anything a ministry participant would misread as a forecast or as a judgement of their government, above all in
      a Country cell;
    - when does the zombie framing help, and when might officials find it unserious or culturally inappropriate;
    - can a facilitator on a locked-down network follow the offline file's steps (verify, run, keep the record) from the
      guide and `docs/offline.md`;
    - do the handouts print legibly, and are they accessible;
    - is data protection covered.
- **R-C, the citation and fact checker.**
  - **Code anchors:** every `path:line` token, as D13-3 does, plus a reading check that the text says what the code
    does.
  - **SPEC citations:** every SPEC section (D13-5).
  - **Values:** every in-sample value (D13-4), and the values cited from A35's table.
  - **External references:** each one's title, authors, year, venue and DOI against Crossref, PubMed or WHO IRIS. For
    the barred papers: metadata only (title, venue, DOI), never an abstract or full text, each read logged. For the
    held-out sources: nothing is fetched or searched; they are checked only against SPEC §4.3 and §7.5's recorded text.
  - **WHO documents** (L19).
  - **Output:** every unresolved [V] is reported.
- **R-LX, the licences reviewer.**
  - **Licence terms:** each source's terms against `NOTICE.md` (§4): CC BY 4.0 §3(a)'s elements; the World Bank, WHO,
    NOAA and European Commission additional terms (no endorsement).
  - **Special cases:** the ODbL notices and the ODbL §4.6 offer (§4.4), including that OpenFlights' individual contents
    are under the Database Contents License (DbCL), checked on OpenFlights' own data page; the carve-outs for the NC-SA
    and BY-SA references; the channel the UHC index values came from and that channel's exact terms; WHO's publication
    terms against its dataset terms, applied row by row (§4.3).
  - **The vendored set:** `NOTICE.md`'s §4 against `vendor/manifest.json` and `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`
    (every package, version, SPDX id and bundled notice), and the statement that neither output carries the project's
    own notice.
  - **Our own files:** that `LICENSE` is exactly the MIT template; `CITATION.cff` against the CFF 1.2.0 schema.
  - **Wording:** the endorsement wording in every package 13 text, including the README's package 13 section, the
    in-place lines and A37's licence summary (reviewed before G4, §9).
  - **The label:** R-LX's sign-off reads "by an AI agent; not legal advice". A review by counsel before publication is a
    B.2 choice for the user.
- **R-H, the held-out auditor.**
  - **The logs:** every builder's and reviewer's `heldOutReads`, and that every result has the field.
  - **The checks:** the item 15 extension, D13-4 and D13-13; the protected-range checks (D13-11);
    `node tools/protected.mjs`.
  - **The documents:** no held-out value or verdict, and no K4 surface, in any package 13 text, the README's package 13
    section and A37 included (reviewed before G4, §9).
  - **The screen:** every reviewer report, before W pastes it into `docs/methods-review.md`. R-H looks for held-out
    values or verdicts, K4 surfaces and real-world SARS or mpox spread facts (dates, country lists, counts). Any such
    text is removed by §10.2's "[removed]" procedure, the paste notes the removal, and the event is logged as an
    exposure.
  - **Sources:** related-work reading; no web read of a held-out source; the changelog's sources; that `src/app.js` was
    never opened and every grep of it went through the filter; that no built page was opened; that L9 (a)'s pointers
    name headings and line ranges only.
- **R-L, the ledger reviewer.** The re-point's dry run (§7.3).
- **The final reviewer.** The whole package against §10.1, before the acceptance runs (§9 step 8).

**3.2 Rounds.**
- **Round 1** (after G1): R-M, R-TR, R-C, R-LX and R-H review separately, in parallel. Each writes a report with ids
  M-n, T-n, C-n, L-n and H-n. ("Separately", never "independently", since this wording may reach the review record;
  critic 1's S7.)
- **The screen.** R-H screens each report (§3.1) before it is pasted. Round 2's replies are screened the same way.
- **Responses.** W pastes the screened reports verbatim into `docs/methods-review.md`. Each writer then proposes a
  disposition and the change for each finding addressed to their files.
- **Round 2** (after G2): the same reviewers read the dispositions and the changed text. Each writes "accepted" or a
  rejoinder.
- **Resolution.** The orchestrator resolves each remaining disagreement by the conservative rule (the weaker claim, or
  the added limit) and records the resolution.
- **MUST findings.** A MUST may be declined only with the orchestrator's recorded reason. A MUST that needs a change to
  the model, data, page or analysis becomes three things: a B.2 item, a B.1 limit, and a sentence in the write-up's §10.

**3.3 The review record (`docs/methods-review.md`).**
- **The header:** "Internal review by Claude agents briefed to take the perspective of an epidemic modeller and of a
  public-health trainer, with citation, licence and held-out checkers. Not independent. Not external peer review. Every
  reviewer is the same AI system as the writers, working under the same project rules and framing, so blind spots are
  likely shared. The reviewers did not see the held-out results: no reviewer assessed those results, how they are
  interpreted, or whether the methods write-up's section 9.5 agrees with the README's protected results text, which was
  last reviewed in [the package named from the A-records, or 'not recorded']. The trainer review was of text only: no
  agent opened the page, so no reviewer saw it in use."
- **Then:** the briefs, verbatim; the reports, verbatim after R-H's screen (removals marked); and a table of findings
  with these columns:

  | Column | Content |
  |---|---|
  | id | the finding's id (M-n, T-n, C-n, L-n, H-n) |
  | severity | MUST, SHOULD or COULD |
  | location | where the finding points |
  | finding | the reviewer's text |
  | disposition | fixed, limit, open choice or declined |
  | change or reason | what changed, or why not |
  | round-2 reply | "accepted" or the rejoinder |
  | resolution | the orchestrator's decision, where needed |

- **Then:** the counts per disposition.
- **Last: the external review brief** (L12). For each of a human epidemic modeller, a public-health trainer and counsel:
  the questions to answer (R-M's, R-TR's and R-LX's lists, plus the open findings); the materials (the package 13 texts,
  SPEC, the code, the in-sample results files and, for the modeller only and at the user's choice, the README's held-out
  results); and the exclusions (no forecasting use; the held-out rules for anyone who will later measure). It is ready
  for B.2 and sends nothing.

---

## 4. Licences

### 4.1 `LICENSE`
The SPDX `MIT` text exactly, as GitHub's licence picker and choosealicense.com give it. D13-1 holds it as a fixture and
compares byte for byte.

```
MIT License

Copyright (c) 2026 Stratos Samaras

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The text is kept unmodified so that licence detectors recognise it. MIT's grant speaks of "associated documentation
files". `NOTICE.md`'s scope map therefore says which paths MIT covers and that documents and data are under §4.2's terms
instead, so a reader is never left to guess.

**The outputs and MIT's notice condition.** MIT requires its notice in "all copies or substantial portions of the
Software". The fragment and the offline file are copies of the software, and package 12 built them before any licence
existed: neither carries the project's notice (the offline help's Licences line names only the third-party code,
`src/index.html:164`; its closing comment holds only third-party texts). Package 13 changes neither output (L1 (a)), so
`NOTICE.md`, the README's package 13 section and `docs/offline.md`'s corrected sentence (L11) say that **`LICENSE` and
`NOTICE.md` must accompany a distributed copy of either output** until a later package adds the notice to both (B.2).
The licensor is not bound by its own licence, so nothing distributed so far breaches it; the condition binds later
redistributors.

### 4.2 `NOTICE.md`, section by section
In `NOTICE.md` (as in every package 13 text) licence clauses are written in words, "CC BY 4.0 section 3(a)" and "ODbL
section 4.6", never with "§" (§2's rule "'§' means SPEC only"); this plan's "§" in licence clauses below is shorthand.

1. **Scope map:**

   | Paths | Terms |
   |---|---|
   | Code: `src/`, `tools/` (except data and results files), `test/`, `build.mjs` | MIT |
   | Documents: `README.md`, `SPEC*.md`, `docs/` (the plans, `docs/offline.md`, `docs/accessibility.md` and package 13's documents), `CHANGELOG.md`, `NOTICE.md`'s own text | CC BY 4.0 (L4), except figures derived from OpenFlights or OpenStreetMap, which stay under ODbL's Produced Work terms (§4.4) |
   | `data/` | per file, §4.3; `data/airports.json` and its copies in ZDATA, `tools/baseline-v*/zdata.json` and the outputs: terms not asserted, origin unrecorded (B.1) |
   | `tools/` results files | as their parts; any OpenFlights- or OpenStreetMap-derived figure under ODbL (§4.4) |
   | `vendor/` | each vendored file's own licence, per `vendor/manifest.json` and the licence files beside each file (§4.6), except the project's own records in the next row |
   | The project's records and configuration: `vendor/manifest.json`, `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt` (as a compilation; each notice inside it keeps its own licensor's terms), `package.json`, `package-lock.json` (its entries name third-party packages, which keep their own licences), `.gitignore`, `.gitattributes`, `.claude/launch.json` | MIT (R-LX confirms; all seven are tracked at `56679e3`) |
   | `dist/` (the outputs) | as their parts: the project's code MIT; the vendored code and fonts inside the offline file under their own licences (§4.6); ZDATA under the data terms of §4.3, its airports part not asserted; the SBOM, the headers file and `SHA256SUMS` are generated records under MIT. Neither output yet carries the project's notice (§4.1) |

   Then: "As far as determined (this is not legal advice), no licence here restricts use for training by governments or
   international organisations. The restrictions that exist are listed below: attribution, no endorsement, and
   non-commercial and share-alike terms on test-only and cited-only material, which matter for commercial contractors."
2. **Data sources** (§4.3): one row per file, plus the attribution lines verbatim from SPEC §4.3. Each CC BY row carries
   the material's URI or DOI and keeps the licensor's copyright and disclaimer notices where the licensor supplies them
   (CC BY 4.0 §3(a)(1)(A)), with the licence's URI and a modification statement.
3. **Test-only references:** carve-outs by path (§4.3).
4. **Code and fonts** (§4.6), by reference to `vendor/manifest.json`, `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`, the
   SBOM and `SHA256SUMS`.
5. **ODbL notices, and what was used but not shipped** (§4.4): both ODbL notices verbatim and unconditionally, the ODbL
   §4.6 offer, and the OpenFlights and OpenStreetMap material used only for checks.
6. **No endorsement, and the map:**
   - the neutral map disclaimer, verbatim from package 12's K20 (SPEC §5.12, the offline help's own section): "This map
     and its names exist to run a fictional simulation. They take no position on the status, name or borders of any
     country or territory.";
   - "Zed Atlas carries no WHO emblem and claims no endorsement by WHO or any government." (K20);
   - "Zed Atlas is not affiliated with or endorsed by any data provider named here, including the World Bank, NOAA and
     the European Commission's Joint Research Centre." (from each provider's terms, §4.5).
7. **Privacy, and the intended use:**
   - The page collects no personal data and makes no fetch or XHR calls (SPEC §4.2).
   - `localStorage` holds only the keys the README's "Publish it" lists (README:501): the theme, the speed, a dismissed
     demo banner, `zed.fog`, `zed.exercise` and `zed.shortcuts`; the offline file keeps the same keys under
     `zed-offline-12.`, where any other local page in the same browser profile can read them and a policy may wipe them
     at exit (K5; B.1 item 94).
   - The fragment loads two pinned CDN scripts (cdnjs, jsDelivr; without Subresource Integrity, K7's resolution) and
     Google Fonts, which receive the viewer's IP address. The offline file makes no request (package 12; its CSP forbids
     them).
   - Exercise records hold whatever teams type: use role names, not people's names.
   - The intended use, as a notice (§4.7).

### 4.3 Data and references (rows of the notice; the source of each fact is SPEC §4.3 unless stated)

| Path | Source | Terms | Attribution and modification |
|---|---|---|---|
| `data/countries-110m.json` | Natural Earth 110m admin-0, as TopoJSON | public domain; as a precaution, topojson/world-atlas's ISC notice is carried in full, since the file probably derives from it | "Made with Natural Earth" (courtesy). The conversion source and the Natural Earth version are not recorded; the structure matches topojson/world-atlas (ISC; Natural Earth 4.1.0), unconfirmed without a download (B.1, B.2) |
| `data/countries.json` (177 geometry rows), `data/country-ids.txt` | the project's estimates | CC BY 4.0 (L4) | no per-row source (B.1) |
| `data/countries.json` (27 point rows) | World Bank WDI 2025; WGI 2025 Government Effectiveness; the WHO/World Bank UHC service coverage index 2021; the Small Arms Survey 2017 annex; the CIA World Factbook; GeoNames | World Bank: CC BY 4.0 with its dataset terms. The UHC index: the terms of the channel its values came from, named exactly (the WDI page labels it CC BY 4.0 with WHO as the source; WHO's data.who.int datasets are CC BY 4.0 with a mandatory, binding dispute-resolution addition; older GHO records show CC BY-NC-SA 3.0 IGO; WHO's separate data-compilation terms include a termination clause); R-LX verifies which applies. CIA: public domain (the Factbook ended on 4 February 2026, confirmed; cite the edition year). GeoNames: CC BY 4.0. Small Arms Survey: cited facts (© the Survey) | the WGI and UHC values are **modified** (quantile-mapped onto the project's indices) |
| `data/airports.json` | 383 rows: 24 carry `src` (8 operators' published totals and 16 design estimates, `src.estimate: true`); 359 rows compiled before version control carry no `src` (counted by the finaliser at `56679e3`) | **terms not asserted; origin unrecorded (B.1).** No CC BY grant: offering a possibly ODbL-derived database under CC BY would breach ODbL §4.4 on publication (L4) | L11; B.1 |
| `data/climate.json` | NOAA PSL GHCN_CAMS 1991–2020 normals; NOAA ETOPO1; NCEP/NCAR Reanalysis 1; GeoNames weights | NOAA: no restrictions on use, credit "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov", no implied endorsement (NOAA PSL disclaimer page). GeoNames: CC BY 4.0 | **modified**: sampled, elevation-corrected and population-weighted. Attribution line verbatim from SPEC §4.3 |
| `data/borders.json` | GeoNames populations within 50 km; Natural Earth arcs; ETOPO1; CIA Factbook lengths; BTS 2024 volumes; curated classes | GeoNames CC BY 4.0; the rest public domain; the classes CC BY 4.0 (L4) | **modified**: GeoNames places aggregated per border side |
| `data/sea.json` | the project's curation; operators' and agencies' figures cited as facts | CC BY 4.0 (L4) | IOM DTM publications are CC BY-NC-ND 3.0 IGO: single counts are used as facts, no text or table is copied |
| `data/regions.json`, `tools/regions/curation.json` | GHS-POP R2023A (dataset doi 10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE, [V]); Natural Earth admin-1 v5.1.1 | GHS-POP: CC BY 4.0, under the European Commission's reuse notice. Natural Earth: public domain | GHS-POP's credit line verbatim (SPEC §4.3); **derived** |
| `data/pathogens.json` | 22 preset sources and 7 comparators (journal facts with DOIs; SPEC §4.3's disease-presets row) plus stated design values | CC BY 4.0 for the table (L4); the cited values are facts | no text copied. Never opened by package 13: its terms come from SPEC §4.3 and A35 |
| `data/reference/covid-first-cases.json` | JHU CSSE; WHO situation reports | CC BY 4.0; WHO dates cited as facts | test-only, never shipped |
| `data/reference/h1n1-first-cases.json` | Wikipedia, "2009 swine flu pandemic tables"; the DataHub country codes (PDDL) | **CC BY-SA 4.0**: share-alike applies to this file and its adaptations | carved out by path |
| `data/reference/climate-check.json` | Open-Meteo (ERA5) | CC BY 4.0; "Contains modified Copernicus Climate Change Service information" (Copernicus moved to CC BY 4.0 on 2 July 2025, [V]) | test-only. Open-Meteo's free API is non-commercial, which matters only for a re-fetch |
| `data/reference/bts-border-crossings.json` | BTS | public domain | |
| `data/reference/sars-2003-first-onset.json` | WHO's summary table of probable SARS cases | WHO terms of use; the dates are cited facts. As recorded in SPEC §4.3; not re-verified (held-out source) | held-out; never opened by package 13 |
| `data/reference/mpox-2022-first-cases.json` | WHO, via Our World in Data | **CC BY-NC-SA 3.0 IGO** (non-commercial, share-alike). As recorded in SPEC §4.3; not re-verified (held-out source) | held-out; never opened. NonCommercial matters only if a commercial party redistributes the repository |
| `tools/baseline-v2/` … `tools/baseline-v9/` (`zdata.json`) | frozen copies of ZDATA | the data terms above; the airports part: terms not asserted | |
| Files that store held-out rows, and the outputs | `tools/realism-v4-full.json`, `-v5`…`-v9.json`, `tools/heldout-ladder.json`, `dist/index.html`, `dist/zed-atlas-offline.html` (and the git-ignored `dist/preview.html`) | as their parts | "may contain scores computed from the held-out references; those references' terms are noted above". Not opened. SPEC §4.2: the page carries "only scores, never reference dates" |

### 4.4 ODbL handling (OpenFlights, OpenStreetMap)
- **No ODbL file is shipped or tracked.** `git ls-files` lists no OpenFlights, OpenStreetMap, OWID or Wikipedia download
  (the first draft's licences mapper checked; re-listed at `56679e3`), and `data/raw/` is git-ignored. OpenFlights
  routes were used only to validate the gravity network; OpenStreetMap border-crossing counts (`osm_pair_counts.json`)
  only as a reference (SPEC §4.3).
- **Package 13's new texts quote no OpenFlights- or OpenStreetMap-derived number.** The write-up states the method.
- **Existing texts probably do, and nobody can check them.** Protected README text (lines 64–493), `SPEC-HISTORY.md`,
  possibly `SPEC.md`, and `tools/` results files probably hold figures derived from OpenFlights routes or OpenStreetMap
  border-crossing counts. Nobody may read the protected texts to find out, and L4 licenses those documents under CC BY
  4.0. Once published, such figures are publicly used ODbL "Produced Works", which ODbL §4.3 requires to carry a notice.
  So the obligations are met unconditionally, not dismissed:
  - **The notices.** `NOTICE.md` §5 carries both, verbatim and unconditionally, covering `README.md`, `SPEC*.md` and the
    `tools/` results files: "Contains information from OpenFlights, which is made available here under the Open Database
    License (ODbL) v1.0 (https://opendatacommons.org/licenses/odbl/1-0/)" and "© OpenStreetMap contributors, available
    under the Open Database License (ODbL) (https://www.openstreetmap.org/copyright)". R-LX verifies the exact forms on
    OpenFlights' data page and OSMF's attribution guidance ([V]).
  - **The CC BY carve-out.** The CC BY 4.0 grant over documents excepts these figures (§4.2's scope map; L4).
  - **The ODbL §4.6 offer.** If a figure came from a filtered or processed table (a Derivative Database), ODbL §4.6
    requires, on Public Use of the derivative database or of a Produced Work from it, an offer of that database or of
    the alterations or method used to make it. That is due on public use, not "on request". `NOTICE.md` §5 makes the
    offer by pointing to the validation method (SPEC §2.2.2, §4.3) and the scripts in `tools/` that made the figures,
    effective when the material is used publicly. Whether the method alone suffices, given that `data/raw/` is
    git-ignored, is recorded for counsel (B.2).
  - **OpenFlights' contents.** R-LX verifies that OpenFlights' individual contents are under the Database Contents
    License (DbCL), and `NOTICE.md` names it.
- **The airports caveat** (§4.5) is the one place where ODbL exposure of shipped data cannot be ruled out from the
  repository. `data/airports.json` therefore carries no CC BY grant (L4), and L11 corrects SPEC's and the README's
  "nothing derived from OpenFlights is shipped".

### 4.5 Do any terms restrict use by governments, or redistribution?
- **Use by governments:** as far as determined (not legal advice), no licence here restricts use for training by
  governments or international organisations. The restrictions that exist are the ones listed in this section.
- **Duties that apply:**
  - **Attribution:** CC BY 4.0's §3(a) elements, met by the notice in the repository and by the page's help credits "in
    any reasonable manner". Neither output's help gives the data's licence URIs and modification statements; package
    12's K20 (a) gave the offline file's help its own section (the map disclaimer, the no-endorsement line, the run and
    verify steps, and a Licences line for the vendored code and fonts), and the fragment's equivalent is B.2 item 51.
    The help of the already-published v11 artifact has the same data gap: a live attribution gap, flagged in A37 and the
    README for the user; nothing is republished (B.2).
  - **The project's own notice:** in neither output (§4.1); `LICENSE` and `NOTICE.md` travel with a distributed copy
    until a later package adds it (B.2).
  - **ODbL:** the notices and the §4.6 offer of §4.4.
  - **No implied endorsement:** the World Bank dataset terms, WHO's data and publication terms (no use of WHO's name or
    emblem), the NOAA PSL disclaimer and the European Commission's reuse notice.
  - **WHO's terms differ by channel:** WHO publications are CC BY-NC-SA 3.0 IGO; data.who.int datasets default to CC BY
    4.0 with a mandatory dispute-resolution addition; WHO's separate data-compilation terms include a termination
    clause. Each WHO-sourced row names the one that applies (R-LX).
  - **The vendored code and fonts:** their own notices, which the offline file carries in its closing comment and
    `vendor/` beside each file (§4.6); Apache-2.0's and PSF-2.0's notice conditions for d3's bundled ColorBrewer schemes
    and `math.fsum` port are met there (A36 kept PSF's as the conservative reading).
- **Commercial contractors:** the non-commercial terms below (and Open-Meteo's for a re-fetch) matter to a commercial
  party that redistributes the repository, not to a government's own training use.
- **Test-only restrictions:**
  - **Non-commercial, share-alike:** the tracked mpox reference.
  - **Share-alike:** the tracked H1N1 reference.
  - **WHO terms:** the SARS reference, used as cited facts.
  - Removing these files is not an option: data is frozen and they are held-out references. They are carved out by path.
    Whether to keep them in a public repository is the user's decision (B.2).
- **Cited-only sources:**
  - **IOM DTM** (CC BY-NC-ND 3.0 IGO) and the **Small Arms Survey** (©): single figures used as facts.
  - **Open-Meteo's API terms:** non-commercial, which matters only for a re-fetch.
- **The airports:**
  - Their origin cannot be shown in the repository, so no licence terms are asserted for them ("terms not asserted;
    origin unrecorded").
  - Weak evidence of an independent origin: ATL's coordinates differ from OpenFlights' and OurAirports'.
  - Re-sourcing them, for example from OurAirports (public domain) or the operators, is a data change and so a B.2 item.
- **The map** draws de facto entities as countries: N. Cyprus, Somaliland, Kosovo, W. Sahara, Taiwan and Palestine. The
  neutral map disclaimer (§4.2) is carried by the notice, the methods write-up, the facilitator guide and, since package
  12, the offline file's help.
- **Not legal advice.** R-LX's review is by an AI agent. Counsel's review before publication is the user's choice (B.2).

### 4.6 Code and fonts
- **Runtime and vendored** (package 12, A36; recorded in `vendor/manifest.json` with SPDX ids, sizes, hashes, registry
  signatures and fetch dates, 2026-10-20; SPEC §4.3):

  | Package | Version | Licence | Vendored file |
  |---|---|---|---|
  | d3 | 7.9.0 | ISC (`vendor/d3/7.9.0/LICENSE`; cdnjs's metadata says BSD-3-Clause, recorded as a discrepancy) | `vendor/d3/7.9.0/d3.min.js`, 279,706 B |
  | d3's bundled code under notices of its own (`vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`; each checked word for word against a verified source, A36) | — | d3-ease 3.0.1 BSD-3-Clause (Robert Penner's easing equations); d3-geo 3.1.1's GeographicLib code MIT (Charles Karney); internmap 2.0.3, d3-delaunay 6.0.4, delaunator 5.0.1 and quickselect ISC; robust-predicates 3.0.2 Unlicense; d3-scale-chromatic 3.1.0's ColorBrewer schemes Apache-2.0 (with the full Apache License 2.0); d3-array's Adder, a port of CPython's `math.fsum`, PSF-2.0 | inside `d3.min.js` |
  | topojson-client | 3.1.0 | ISC (`LICENSE`) | `vendor/topojson-client/3.1.0/topojson-client.min.js`, 7,169 B |
  | Archivo (`@fontsource-variable/archivo`) | 5.3.0 | OFL-1.1, "Copyright 2020 The Archivo Project Authors", no Reserved Font Name (`OFL.txt`) | `archivo-latin-wdth-normal.woff2`, 90,104 B |
  | Newsreader (`@fontsource/newsreader`) | 5.2.8 | OFL-1.1 (`OFL.txt`, whose own first line names only "Google Inc."; the files' name-table notice "Copyright 2020 The Newsreader Project Authors"), no Reserved Font Name | four statics (400, 600, 700, italic 400), 22,480–24,340 B |

  The notice summarises these and points to the manifest, the notices file, the SBOM (`dist/zed-atlas-offline.cdx.json`,
  CycloneDX 1.5) and `SHA256SUMS`. The offline file inlines them with every licence text in a closing comment; the
  fragment links the same libraries from CDNs and the fonts from Google Fonts without redistributing them. What the hash
  agreement and the registry signatures prove, and do not, is stated as A36 and B.1 item 100 state it.
- **Tools only, not shipped** (`package.json` devDependencies; `package-lock.json`):
  - axe-core 4.13.0 (MPL-2.0; recorded in the manifest with role `tool`), d3-geo 3.1.1 (ISC), topojson-client 3.1.0
    (ISC), puppeteer-core 23.11.1 (Apache-2.0);
  - the Python pins in `tools/regions/requirements.txt` (numpy, scipy, pyshp, tifffile, imagecodecs; BSD-style and MIT,
    R-LX verifies each).

### 4.7 What the licences cannot do
- **MIT cannot forbid forecasting use.** `ZExercise.USE` is a notice and a description of fitness for purpose, carried
  in the README, the page, the offline file and the documents. A use restriction would make the code non-open-source and
  unusable under government open-source policies.
- **What enforces the intended use:** the framing (the statement, the stamp, the illustrative presets) and the
  disclaimer, not the law.
- **The notice says so in one sentence.**

---

## 5. The facilitator guide and the handouts

### 5.1 `docs/facilitator-guide.md`, section by section
Sources: README "Exercise mode (package 10)" (lines 669–827 at `56679e3`, through the withholding printer), SPEC §3.9,
§5.10, §5.11 and §5.12, A34, A35 and A36, package 11 §6.7 (`docs/package-11-plan.md:1460-1493`), package 12 §3
(`docs/package-12-plan.md:812-978`), `docs/offline.md`, `docs/accessibility.md`, and the WHO documents of §5.4. Facts
about the page never come from `src/app.js` or a built page.

1. **Before you start.**
   - What Zed Atlas is and is not: `ZExercise.USE` verbatim.
   - What exercise mode does.
   - Who the guide is for.
   - How it was made: the AI disclosure; R-TR's internal review (not independent; of the text only: no agent opened the
     page, so the guide has no screenshots); not yet field-tested.
   - The neutral map disclaimer (K20's wording, §4.2) and the sentence on real countries.
   - **Languages:** the page, the offline file, this guide and the handouts are in English only; Arabic and French were
     dropped for now by the user's decision of 2026-10-18 (L14).
2. **Exercise design in brief.**
   - A tabletop exercise among WHO's exercise types: orientation, drill, tabletop, functional and full-scale (WHO
     Simulation Exercise Manual, 2017).
   - The exercise cycle: design, development, conduct, evaluation.
   - Objectives the tool supports, written as SMART objectives:
     - decisions on late, incomplete and withheld figures;
     - notification and information sharing;
     - travel measures and their trade-offs;
     - risk communication;
     - coordination between ministries;
     - the role of an international health body.
   - The same objectives mapped to the capacities WHO trainers know, without claiming that a session counts towards
     either instrument:
     - the SPAR second edition (2021, [V]): C2 IHR coordination and National IHR Focal Point functions, C5 surveillance,
       C7 health emergency management, C10 risk communication and community engagement, C11 points of entry and border
       health;
     - the JEE third edition's technical areas that correspond (R-TR verifies each).
   - Objectives it does not support: clinical care, logistics, laboratory work and live operations.
3. **Choosing the mode and the scenario.**
   - **The modes.** Zombie mode has no real-disease baggage and avoids arguments about parameters. Pathogen mode is
     familiar and carries the stamp "Illustrative scenario: not a forecast"; in an exercise it uses the COVID-19-like
     preset (recommended) or the 2009 H1N1-like preset with item 8 (b)'s warning in this guide's examples (the
     SARS-like and mpox-like presets are named by label only: L1, L13).
   - **A note on the zombie framing.** When it helps: it sets aside arguments about disease parameters, and there is
     public-health precedent, such as CDC's 2011 zombie preparedness campaign ([V]). When it may not: some officials may
     find it unserious, or culturally inappropriate in some settings. Pathogen mode is then the alternative.
   - **The cells.** A Country cell is played for one government, usually the participants' own. An International cell
     plays the international health body.
   - **A Country cell is sensitive.** The government index (govIndex), which for the 177 mapped countries is an
     unsourced project estimate, drives detection, denial and cover-up. The participants' own government may therefore
     be simulated as covering up. The guide explains why (a governance index, not a judgement of any real government),
     requires the facilitator to check this in rehearsal, and offers three options: brief the participants beforehand,
     pick another seed, or use the International cell. Before the tool is used with audiences from named countries, the
     first B.2 data item is an audit or re-sourcing of those rows' govIndex and healthIndex (§11.2).
   - **The plan:** the start rule; the weeks, one week per turn (8 by default; 5–6 turns fit the agendas of item 7); the
     disclosure flags; Rehearse; "Find a scenario"; the run sheet.
   - **Make your own seed for a real session.** The worked sample in this guide is public, so participants could read
     its outcome.
4. **Roles.**
   - **Facilitator:** runs the clock, issues injects and answers requests.
   - **Co-facilitator or controller:** operates the page, keeps the run sheet, and blanks the projector.
   - **Evaluators and note-takers:** observe against the objectives.
   - **Players by team:** in a Country cell, Health ministry, Border and aviation authority, and Foreign affairs; in an
     International cell, Health emergencies, Travel advice, and External relations.
   - **Optional:** a subject-matter expert, and observers.
   - What each role sees and decides comes from the README's decision table ("Cells, teams and decisions", README:704):
     simulated or recorded only. In pathogen mode the desk adds the stay-at-home decision (`lock`) and the International
     cell's orders policy (`world.orders`) (A35).
5. **Preparation checklist.** Each step has a timing.
   - **Four weeks before:** objectives, participants and invitations; decide which output to use.
   - **Two weeks before:** prepare the plan in the planner (off the projector), rehearse, schedule the injects, print
     the run sheet and the handouts.
   - **One week before:** a dry run with the co-facilitator, and an equipment check:
     - one browser for every cell (D24);
     - the projector;
     - **on a locked-down network, the offline file** and `docs/offline.md`: obtain it through an intranet or an
       approved transfer, never e-mail; check its SHA-256 against `SHA256SUMS`; open it in Edge or Chrome 111 or later
       (`docs/offline.md` §2–§4);
     - in the claude.ai viewer, Copy works and Save does not; in a page opened directly (the offline file), Save report,
       Save record and Print / Save as PDF work, and a line after each Save says what to do if downloads are blocked
       (SPEC §5.10, §5.12).
   - **On the day:** set up the room, practise blanking the projector, load the plan, and copy the plan as text as a
     backup. **In the offline file, copy the record at the end of each week:** saved data on `file://` may be wiped when
     the browser closes, by policy (B.1 item 94).
6. **The room.**
   - One screen per cell.
   - Projector safety: blank the projector before any two-press view (Truth now, the run sheet).
   - Seating by team, with paper decision logs as a backup.
   - **Accessibility** (package 12, tested against WCAG 2.2 AA in headless Chrome; `docs/accessibility.md`): the
     countries table is the map's non-visual equivalent; the "Single-key shortcuts" switch in the help turns letter
     shortcuts off for speech-input users; zoom to 200% and 400% and Windows contrast themes are supported by design;
     the map tooltip is only partially supported under 1.4.13. Nothing was tested on Windows, with a screen reader or on
     real contrast themes (the hand-off matrix, `docs/accessibility.md` §7): ask participants who use assistive
     technology to try it before the day.
   - Breaks.
7. **Running the session.**
   - **The two agendas,** with minute-by-minute tables:

     | Part | 150 minutes | 180 minutes |
     |---|---|---|
     | Welcome, objectives, ground rules, roles | 10 | 15 |
     | Briefing cards 1–4 and orientation to the desk | 10 | 10 |
     | Turns of about 15 minutes (one simulated week each), with a break | 5 turns, break 5 | 6 turns, break 10 |
     | Reveal | 10 | 10 |
     | Debrief, using the after-action report | 25 | 30 |
     | Close: feedback forms, copy the report and the record, Leave | 5 | 5 |
     | Contingency | 10 | 10 |

     The ground rules: no fault; the intended-use statement; "countries are real; their behaviour is not a judgement".

     The arithmetic, which R-TR checks against a real turn's pace:
     - 150 minutes: 10 + 10 + 5 × 15 + 5 + 10 + 25 + 5 = 140, plus 10 minutes of contingency;
     - 180 minutes: 15 + 10 + 6 × 15 + 10 + 10 + 30 + 5 = 170, plus 10 minutes of contingency.

     **With interpretation.** Interpreted discussion runs slower. With simultaneous interpretation, plan one turn fewer
     than the table and keep the contingency; with consecutive interpretation, plan about half the turns or a longer
     session. The page itself stays in English (L14). R-TR checks this note.

     **Fewer, longer turns** (finaliser, critic 1's S9 (b)). Fifteen-minute turns with 8 minutes of discussion across
     three teams of ministries are tight. The guide therefore offers a third agenda: 3 turns of two simulated weeks each
     (the tool lets the facilitator play up to 4 weeks in one turn, README:694), so the six-week sample is played whole
     in both lengths:
     - 150 minutes: 10 + 10 + 3 × 25 + 5 + 10 + 25 + 5 = 140, plus 10 minutes of contingency;
     - 180 minutes: 15 + 10 + 3 × 30 + 10 + 10 + 30 + 5 = 170, plus 10 minutes of contingency.

     The scheduled injects then arrive two to a turn, and the news panel still says "News this week" in a multi-week
     turn (B.1 item 46): the facilitator reads it as "news since the last turn". R-TR says which agenda the guide should
     lead with.
   - **Inside a turn:** about 2 minutes for the week's news and injects, 8 for team discussion with decisions staged
     with reasons, 2 to commit, and 1–2 to play.
   - **Tips:**
     - Live injects.
     - Holding over a scheduled inject.
     - Reopen is lost once an inject follows the commit.
     - End now acts only at a boundary.
     - Keep the clock.
     - On a slow machine (Edge's enhanced security mode turns the JIT off), the offline file warns that futures and
       replays run slowly (B.1 item 95): rehearse on the session's machine.
8. **The worked sample scenario.**
   - **(a) Zombie mode, International cell, 6 weeks, one week per turn.** An International cell keeps the example from
     putting one real government in the spotlight. The 180-minute agenda plays all six turns; the 150-minute agenda
     plays five and uses End now at the boundary after turn 5. F finds the scenario headlessly (§5.3), with these
     criteria:
     - the run lasts the planned 6 weeks;
     - at least one government covers up by week 5;
     - a "share your figures" request can come back "no cases to report" from a country that is in fact covering up;
     - the world's reported figures lag the truth visibly by week 3.

     The guide gives:
     - the scenario code, the strain, the start and the weeks;
     - the scheduled injects, every core inject inside the 150-minute run (weeks 1–5), in a table in the style of a
       master scenario events list (MSEL; WHO's Simulation Exercise Manual uses the format), with the columns time (week
       and minute of the turn), inject, from, to, expected action and objective. The schedule:

       | Week | Inject |
       |---|---|
       | 1 | news |
       | 2 | silence spotlight |
       | 3 | leaked report |
       | 4 | imported cases |
       | 5 | cover-up exposed |
       | 6 (180 minutes only) | another government's order |

     - the learning point and the expected discussion for each inject;
     - a box marked **"Facilitator only: do not share"** with the rehearsal's facts: the first official report, where
       the outbreak goes, and who covers up when. These facts come from F's headless rehearsal in Node, and replay is
       exact only on the same engine (B.1 item 28), so the box tells the facilitator to **confirm them with Rehearse on
       the session's own machine and browser** before the day, and to trust the browser's rehearsal where they differ
       (critic 1's S9 (a)).
   - **(b) Variant: pathogen mode, a Country cell for the participants' own country, with the COVID-19-like preset
     recommended.** The guide gives the planner settings and a method instead of an outcome: each country's run
     differs, so the facilitator rehearses their own. It names the stay-at-home decision and the orders policy, and the
     pathogen record's stamp line. **If the 2009 H1N1-like preset is used, a box beside it says how unrealistic its
     reporting is** (finaliser, critic 1's M3): the official-figures model is not specific to any disease (J20 (a);
     per-disease factors are B.2 item 37), so with this preset official figures under-count infections only about 2×
     (`pathogen.rep.h1n1Us`: about 2.0–2.1 infections per reported US case, against Reed 2009's 79 (47–148)) and deaths
     about 2.5× (against about 10–15× in 2009), and its international spread is compressed (`pathogen.h1n1.timing`: the
     simulated arrivals span about a third of the real span). The room therefore sees a far clearer and faster picture
     than officials had in 2009, which undercuts the guide's first objective (decisions on late, incomplete and
     withheld figures); the box says so in plain words.
9. **Inject ideas.**
   - **The tool's seven kinds,** each with: its purpose, a good week to use it, its audience, and announced or silent.
   - **Injects the facilitator voices,** never entered in the tool:
     - a journalist's question;
     - a minister who wants a number for a press conference;
     - the international health body asking the government to verify a report within 24 hours (an in-world analogue of
       IHR art. 10, named generically, SPEC §1.1);
     - an airline asking whether to suspend flights;
     - a neighbouring ministry asking for figures;
     - a rumour on social media (risk communication);
     - a hospital-surge report.
10. **Debrief and review.**
    - **Terms.** A hot wash comes straight after the exercise, then the debrief and the exercise evaluation report.
      WHO's after-action review is a review of a real response, so the tool's "after-action report" is described as the
      exercise's debrief record, not a WHO AAR (R-TR to confirm against WHO/WHE/CPI/2019.4).
    - **The debrief's structure** follows the AAR guidance's questions:
      1. What was expected?
      2. What happened?
      3. What went well, and why?
      4. What could be improved, and why?
      5. What will we do next?

      It is walked through the tool's report sections: the reveal, week by week, decisions examined, the baseline,
      injects, requests, and the comparison between cells.
    - **Outcome bias: judge the process, never the simulated result.** A box the facilitator reads before the debrief,
      repeated on H7:
      - Each counterfactual in the after-action report is a single stochastic run, and another run could differ.
      - The size of every intervention's effect (border closures, travel policy, cordons, martial law, stay-at-home
        orders) is a design value of the tool, not evidence.
      - So simulated outcomes are not evidence for or against travel restrictions or coercive measures, and the debrief
        never says that a measure "worked" or "failed" because of what the simulation showed.
      - Decisions are judged on process: the information used, its timing, the rationale recorded, and notification and
        information sharing.
    - **Debrief questions tied to IHR (2005),** each worded neutrally. They never presume that a closure was right
      (`docs/package-10-plan.md` D17). Each article is verified (L19). The 2024 amendments apply differently by State
      (L19), so Country-cell questions say "your country's obligations". **Every row has a question, and a column says
      which cell it fits** (finaliser, critic 1's S5): the worked sample is an International cell, and the articles an
      international health body acts under (arts 10–12, 15–18, 44) need questions of their own. F writes the final
      wording from the rows below; R-TR checks each against the article:

      | IHR article | Subject | Cell | Debrief question (draft) |
      |---|---|---|---|
      | art. 3 | principles: full respect for the dignity, human rights and fundamental freedoms of persons | both | the tool has cordons, stay-at-home orders and martial law: how were rights and proportionality weighed in your decisions or recommendations? |
      | art. 4 | the National IHR Focal Point, and the National IHR Authority added by the 2024 amendments, [V] | Country | who in your team played the focal point's role, and was it clear who could notify? |
      | art. 6 | notification within 24 hours of assessment, Annex 2 | Country | when did your government "know"? What did the ministry's own count say against the public figures? |
      | art. 7 | information sharing during unexpected events | Country | what did you share with the international health body about events you could not yet explain, and when? |
      | art. 9 | other reports | both | how should unofficial reports, the leaked report and the silence spotlight, be treated? |
      | art. 10 | verification | International | when you asked a government to share or verify its figures and got silence or "no cases to report", what did you do next, and when? |
      | art. 11 | information provided by WHO | International | what did you tell all governments, when, and on what information? |
      | art. 12 | determining a PHEIC; the 2024 "pandemic emergency", [V] | International | what would you have needed to see to declare an international emergency, and who would you have consulted? (In the tool the declaration is recorded only.) |
      | arts 15–18 | temporary and standing recommendations; measures on travellers | International | was the travel posture you recommended the least restrictive that met your aim, and how did you explain it? |
      | art. 43 | additional health measures: no more restrictive than reasonable alternatives, based on evidence; WHO to be told the public-health rationale within 48 hours of significant interference with travel, [V] | Country | what evidence and rationale did you have **at the time of the decision**, and did you share it? The simulated outcome is not evidence for or against the measure (the outcome-bias box) |
      | art. 44 | collaboration and assistance | both | what assistance did you ask for or offer, and what stood in the way? |

      **Where the tool differs from the IHR** (a note under the table): in this simulation every government follows the
      International cell's recommended travel posture, and "Declare an international emergency" is recorded only, since
      the simulation's global alert cannot be set by hand (README:720–722). Real States Parties decide their own
      measures, and a real declaration has effects the tool does not model, so the debrief treats both as discussion
      points, not as how the IHR works.

      Risk communication draws on WHO's 2017 risk-communication guideline.
    - **Optional: an Annex 2 exercise.** The facilitator may walk a team through IHR Annex 2's decision instrument for
      the week's events. Reading Annex 2 touches its list of always-notifiable diseases, which names SARS, so F's read
      is logged as trivially SARS-adjacent (L19), and the guide refers to "Annex 2's list" without naming SARS.
11. **Evaluation.**
    - Whether the objectives were met.
    - The evaluator's form; the participants' feedback.
    - The exercise report and the improvement plan.
    - IHR MEF: simulation exercises and AARs are voluntary components. Whether a Zed Atlas session counts towards a
      country's reporting is for its national IHR focal point to judge; the guide claims nothing.
12. **Limits a facilitator must know.** Package 10's B.1 list, written out (`docs/package-10-plan.md:1819-1837`; SPEC
    B.1 items 21–46):
    - developer tools show the truth;
    - one screen per cell;
    - world levers are global;
    - recorded-only decisions;
    - a sealed border cuts only inbound crossings;
    - the standing rules keep acting;
    - imported cases enter in the default region;
    - the record's check;
    - replay across browsers;
    - storage;
    - the viewer blocks Save;
    - the engine's texts are in English.

    Package 13's additions: intervention effects are design values and each counterfactual is one run (item 10); a
    Country cell may show the participants' own government covering up (item 3); the guide has not been piloted with
    trainers.

    Package 11's additions (SPEC B.1 items 47–87, those a facilitator needs, in W's and F's words where the printer
    withholds an item):
    - the stamp;
    - illustrative presets, with no age structure, no bed limit and no prior immunity;
    - orders act on every route;
    - **the official figures are not disease-specific** (J20 (a); B.2 item 37): with the H1N1-like preset they are far
      more complete than in 2009, and its spread is compressed (item 8 (b)).

    And from the validation (the write-up's section 9.3): the arrival order of the one run a session shows scores below
    a ranking of countries by airport size, so "where it went next" in a run is not evidence about real spread.

    Package 12's additions (SPEC B.1 items 88–114, those a facilitator needs):
    - English only (item 88);
    - the fragment's network requests (two pinned CDN scripts without Subresource Integrity, and Google Fonts) against
      the offline file's none (item 90);
    - Chromium 111 or later (item 89);
    - untested on Windows, Edge, screen readers, contrast themes and enterprise policies (item 92);
    - saved data on `file://` shared with other local pages and wipeable at exit (item 94);
    - slow engines (item 95);
    - mail gateways and SharePoint (item 96);
    - the map tooltip partially supported under WCAG 1.4.13 (A36).
13. **Data protection.**
    - The page collects nothing.
    - Free text in records (team names, reasons, notes) can hold personal data: use role names.
    - The record stays on the device until Leave, under `zed.exercise` in the fragment and `zed-offline-12.exercise` in
      the offline file, where any other local page in the same browser profile can read it: clear it after the session
      with the resume banner's Discard (pressed twice) or Leave (`docs/offline.md` §5.1).
    - The fragment's requests reach the CDNs and Google Fonts; the offline file makes none.
14. **References** (§5.4), with codes, URLs, access dates and licences.

**Annex: the handouts,** with how to print them: A4, the browser's Print command, margins as set, colour optional.

### 5.2 `docs/facilitator/handouts.html`
One page each:

| Handout | Content |
|---|---|
| **H1, participant briefing** | the intended use; ground rules; what you see (official figures only: late, incomplete, missing where governments are silent; news; your ministry's own count if you play a government); what you do not see; how a turn works |
| **H2, role cards** (six) | one for each team (Health ministry, Border and aviation authority, Foreign affairs, Health emergencies, Travel advice, External relations): your mandate in the exercise; the decisions available, marked "simulated" or "recorded only"; what you see; the questions to ask each week |
| **H3, decision log** (paper backup) | week; decision; reason; confidence; what the figures said |
| **H4, inject cards** (facilitator only, marked) | a blank template, plus the sample scenario's six cards, and the MSEL-style table (time, inject, from, to, expected action, objective) |
| **H5, facilitator run sheet** | a template: timings with the contingency, checkpoints, the MSEL-style table, the projector reminder, holding over an inject, End now after turn 5 in the 150-minute agenda, copying the record each week in the offline file, end-of-session steps |
| **H6, evaluator observation form** | by objective and capability (detection and notification, information sharing, travel measures, risk communication, coordination); observations, not scores |
| **H7, debrief questions card** | the outcome-bias box and the IHR-linked questions of §5.1 item 10 |
| **H8, participant feedback form** | |
| **H9, glossary card** | official figures, lag, under-count, announced, denying, cover-up, own count, recorded only (Appendix E's wording) |

Every handout:
- is written in the project's own words (L4), in English;
- carries the footer "Zed Atlas · for training, not forecasting · v14 · CC BY 4.0";
- uses no real organisation in any in-world text (SPEC §1.1). Every in-world text sits in an element with the class
  `in-world`, which is what D13-8 checks;
- is built only from the README's decision and inject tables, so no handout gives players the truth;
- holds no K4 surface (D13-13);
- follows package 12's door-open guidance for later languages (B.2 item 56, `docs/package-12-plan.md` §5.2): logical
  CSS properties (`margin-inline-start`, not `margin-left`) in its inline stylesheet, `lang` on the root and on any
  quoted text in another language, and no text inside images (it has none). This is guidance, gating nothing, and B.2
  item 56 stays open (critic 2's S2).

### 5.3 How F checks the sample scenarios
F writes a scratch script in the scratchpad and runs it under the guard, from the repository root:
`node --import ./tools/heldout-guard.mjs <scratch>/rehearse.mjs`.
- **Inputs:** it loads `src/sim.js`, `src/official.js`, `src/terms.js` (if the adapter needs it) and `src/exercise.js`,
  and ZDATA through `tools/zdata.mjs`. Loading `src/sim.js` and `src/terms.js` puts the K4 texts in memory; the script
  never prints a preset's blurb, caveat, sources or a contact sentence, and F logs the in-memory load in `heldOutReads`.
- **What it does:** it calls `ZExercise`'s rehearsal and "Find a scenario" logic (SPEC §3.9), headless, for the zombie
  sample and the COVID-19-like or H1N1-like variant **only**. It never runs a SARS-like or mpox-like world: package 13
  keeps package 12's K4 (a) (L1).
- **What it records:** the scenario code, the rehearsal's facts and each inject's applicability, in F's notes (in F's
  own scratch subfolder), which are not committed. The facts are Node's: the guide tells facilitators to confirm them
  with Rehearse in the session's browser (§5.1 item 8 (a)). The guide quotes only what a facilitator would see in the
  planner. It also checks that every core inject falls in weeks 1–5, and, for the Country-cell variant, whether the
  chosen government is simulated as covering up (§5.1 item 3).
- **If the rehearsal disagrees with the guide's text:** F changes the scenario (another seed), never the claims about
  the tool.
- **If the guard refuses the pathogen variant's rehearsal.** The guard refuses any `.json` whose bytes hold
  `"heldOut": true` (`HELD_OUT_FLAG`), and `data/pathogens.json` holds it twice. The engine carries the preset values
  and never reads that file (SPEC §4.3; A35), and `tools/zdata.mjs` does not load it, so no refusal is expected. If the
  guard refuses anyway, F stops, never runs unguarded and never works around the guard, and the variant stays described
  by method only (the planner settings and the facilitator's own rehearsal). F records the refusal for A37.

### 5.4 WHO and other references
Titles and codes come from the first draft's licences mapper's search summaries. Each is verified by R-C under L19
before it is printed.
- **WHO Simulation Exercise Manual.** Geneva: WHO; 2017 (WHO/WHE/CPI/2017.10). CC BY-NC-SA 3.0 IGO.
- **Guidance for after action review (AAR).** WHO; 2019 (WHO/WHE/CPI/2019.4). The AAR toolkits (four formats: debrief,
  working group, key-informant interview, mixed method).
- **The global practice of after action review: a systematic review of literature.** WHO; 2019 (WHO/WHE/CPI/2019.9).
- **Country implementation guidance: after action reviews and simulation exercises under the IHR Monitoring and
  Evaluation Framework.** WHO; 2018 (WHO/WHE/CPI/2018.48). A 2021 revision was reported, [V].
- **IHR (2005) Monitoring and Evaluation Framework.** WHO; 2018 (WHO/WHE/CPI/2018.51).
- **International Health Regulations (2005), third edition.** WHO; 2016. ISBN 978-92-4-158049-6.
- **The 2024 amendments** (WHA77.17), [V].
- **Joint external evaluation tool, third edition.** WHO; 2022. ISBN 978-92-4-005198-0.
- **Communicating risk in public health emergencies** (WHO guideline). 2017. ISBN 978-92-4-155020-8.
- **A practical guide for developing and conducting simulation exercises to test and validate pandemic influenza
  preparedness plans.** WHO; 2018. ISBN 978-92-4-151450-7.
- **Handbook for developing a public health emergency operations centre, Part C.** WHO; 2018 (ISBN [V]; found only on a
  third-party PDF).
- **Guidance for conducting a country COVID-19 intra-action review.** WHO; 2020 (code form [V]).
- **State Party self-assessment annual reporting tool (SPAR), second edition.** WHO; 2021 (code and ISBN [V]).
- **Optional, non-WHO:**
  - ECDC, Handbook on simulation exercises in EU public health settings. 2014. doi 10.2900/35657.
  - Stoto MA et al., Globalization and Health 2019 (AAR practice).
  - CDC, the 2011 zombie preparedness campaign ("Preparedness 101: Zombie Apocalypse"), [V].

Every one is cited, never adapted (L4). Editions in other languages are not cited (L14).

---

## 6. `CITATION.cff` and `CHANGELOG.md`

### 6.1 `CITATION.cff` (L16 (a))
```yaml
cff-version: 1.2.0
message: "If you use Zed Atlas in training material, teaching or research, please cite it as below. Zed Atlas is a training and tabletop-exercise tool, not a forecasting tool."
type: software
title: "Zed Atlas"
abstract: "A browser simulator of a fictional outbreak spreading through 202 linked country models built on real-world geography and travel data (air, land and sea travel, climate, sub-national regions) with estimated country attributes, with a model of how governments report outbreaks (late, incomplete and sometimes withheld official figures), an exercise mode for facilitated tabletop exercises, illustrative disease presets drawn from the published literature, and a standalone offline file for locked-down networks, tested against WCAG 2.2 AA. It is for training, tabletop exercises and public communication; it does not forecast. Its code, data estimates, specification and documents were produced with Claude, an AI system by Anthropic, directed by the author."
authors:
  - family-names: "Samaras"
    given-names: "Stratos"
version: "v14"
license: MIT
keywords:
  - "tabletop exercise"
  - "outbreak simulation"
  - "metapopulation model"
  - "official reporting"
  - "public health training"
  - "International Health Regulations"
references:
  # type: data entries for the sources needing attribution, each with authors, title and type
  # (the CFF schema requires them): Natural Earth; GeoNames; GHS-POP R2023A (Schiavina et al. 2023, its DOI);
  # World Bank WDI and WGI 2025; the WHO/World Bank UHC service coverage index; NOAA PSL GHCN_CAMS; NOAA ETOPO1;
  # NCEP/NCAR Reanalysis 1; BTS Border Crossing/Entry Data 2024.
```

Fields left out:
- `date-released`, `repository-code`, `url`, `doi` and `contact`: the user adds them at release (B.2).
- ORCID: not delegated.
- An e-mail address, for privacy.

The abstract says "estimated country attributes" because 177 rows' attributes and 359 of 383 airports have no source
(§2's §2; critic 1's S10). Every date is a quoted string, there are no tabs, and the licence is a single id (D13-6).
If the user chooses another licence under L2, the `license` field changes with it. The vendored code is not listed in
`references` (it is not cited material; `NOTICE.md` and the SBOM name it).

### 6.2 `CHANGELOG.md` (L17 (a))
**The header** cites "Keep a Changelog" 1.1.0 and states the numbering:
- The versions are the published artifact's versions, and they are git tags from v4 to v11. v12, v13 and v14 are the
  accepted heads of packages 10, 11 and 12, untagged and unreleased (package 10's D22). v1–v3 predate the repository
  (its root commit, `bb4af36`, is v4). L states what survives from SPEC §0.3's frozen-engines table only:
  `tools/baseline-v2/` is the engine before realism package 1, `tools/baseline-v3/` the engine after it, and
  `tools/baseline-v4/` the engine after realism package 2, that is, v4's own; nothing of v1 survives (critic 2's S11,
  replacing the planner's "their engines survive only as `tools/baseline-v2…v4`").
- `package.json`'s 0.1.0, `ZSim.VERSION` "5" and `ZSim.PATHOGEN.VERSION` "1" are separate numbers (B.1).

**The entries**, newest first. Every entry is written from its tag annotation (filtered), SPEC Appendix A and the plans'
scope sections:

| Entry | Release | What it brings |
|---|---|---|
| **Unreleased: documents (package 13)** | | this plan's files; A37 |
| **v14, unreleased** | package 12, accepted at `56679e3` (2026-10-22) | the offline file (English, no network request, CSP), vendored and verified d3, topojson-client and fonts with `vendor/manifest.json`, the SBOM and `SHA256SUMS`, a reproducible build; accessibility fixes tested against WCAG 2.2 AA (`docs/accessibility.md`); `docs/offline.md`; the protected-range tool and filter; English only (Arabic and French dropped for now by the user's decision of 2026-10-18); A36. Results unchanged (engine bytes unchanged; no measurement). A time budget missed: `test/readiness.test.mjs` alone took about 5.7–6.4 s against ≤ 5 s, and the budget was left unchanged for the user (B.1 item 114) |
| **v13, unreleased** | package 11, accepted at `89d2ead` (2026-10-20) | pathogen mode, four illustrative presets, the literature table; in-sample rows measured; held-out rows measured once, after the freeze: yes (no values; the zombie rows identical to v8's); A35. Zombie results unchanged (identity). Found after the measurement: the SARS-like preset's final size overshoots on one pool (B.1 item 63). Time budgets: `npm test`'s parallel phase +78.6 s against +20 s, missed and reported after one reverted optimisation (B.1 item 87; B.2 item 48); P11-perf moved to `npm run test:perf` after failing on time in the parallel phase; the acceptance ran on a machine that was not quiet by SPEC §7.7's rule |
| **v12, unreleased** | package 10, accepted at `5227a32` (2026-10-16) | exercise mode and the intended-use statement; A34. Results unchanged |
| **v11** (2026-10-15) | `4f42850`, package 9 | governments act on their own figures; A32; results changed (ZSim.VERSION "5"); held-out rows measured at this freeze: yes (no values). Then `main` at `1a31243`: A33, the spec without a size ceiling |
| **v10** (2026-10-14) | `7617635`, package 8 | polish: the fog panel's as-of line, tablet end-card clicks, a new run empties the hidden end card, the domain check; A31 |
| **v9** (2026-10-13) | `d839574`, package 7 | the route from patient zero; A29, A30 |
| **v8** (2026-10-13) | `cf6593c`, package 6 | fog of war, the official-figures observer; A25–A28 |
| **v7** (2026-10-11) | `b8d8fec`, package 5 | a speed pass identical to v6, the 72-seed survivor check, near-limit warnings, the consolidated spec; A13–A19, A22–A24 |
| **v6** (2026-10-10) | `b2db1c1`, realism package 4 | sub-national regions; A1–A5, A7, A8, A10, A11 |
| **v5** (2026-10-09) | `79e0659`, realism package 3 | small countries, sea routes, the held-out rule and references; A6, A9, A20 as applicable |
| **v4** (2026-10-08) | `bb4af36`, realism package 2 | the first commit |

**For v4 to v6**, L checks each line against the A-records only. README lines 64–493 hold those packages' results and
are protected, so where an A-record is silent the entry says "see SPEC Appendix A" instead of guessing.

**Sources and their limits:**
- **Tags:** `git for-each-ref refs/tags`. This revision's planner listed the eight tags with their commits and dates
  only (v4–v11; §12.1). L reads tag annotations only through the same filter as commit subjects (next item).
- **Commit bodies:** never printed (package 12's plan §4.7, its "Git history" rule, `docs/package-12-plan.md:1283`;
  package 11's bodies describe its held-out measurement). A
  builder that needs a subject or a tag annotation uses one filter that drops any line containing "held", "sars",
  "mpox", "out-of-sample" or any three-decimal number, and prints only the count of lines dropped (L17).
- **Held-out measurements:** each entry says only whether held-out rows were measured at that freeze, from SPEC §0.3's
  file list and the A-records, never from the files.
- **Check:** the held-out scan (§8.1) and D13-13 cover the changelog.

---

## 7. Spec, README and ledger

There is no byte budget (A33). Citations into `SPEC.md` are by section, with lines at `56679e3`; S re-locates by text on
`package-13`'s head and reads `SPEC.md` only by section through the withholding printer.

### 7.1 `SPEC.md` (S) and `tools/spec-check.mjs` (S)

| Where | Change |
|---|---|
| §0.2, the file table | A new row "Documents (package 13, A37)": `LICENSE`, `NOTICE.md`, `CITATION.cff`, `CHANGELOG.md`, `docs/methods.md`, `docs/methods-review.md`, `docs/facilitator-guide.md`, `docs/facilitator/handouts.html`; test `test/docs.test.mjs` (D13-1 to D13-13) and its fixture `test/fixtures/p13-readme.json` (item 4 lists every `test/*.mjs`). The Integration row's `docs/` entry names the new documents |
| §0.3 | Unchanged under L9 (a): no new held-out file. Under L9 (b), `docs/methods-heldout.md` would join the held-out files |
| §1.1's list | A bullet: "**Documents** (A37): the methods write-up (`docs/methods.md`), the facilitator guide and handouts, the licences (`LICENSE`, `NOTICE.md`), `CITATION.cff` and `CHANGELOG.md`; English only, like both outputs." §1.1 holds a K4-flagged line (74), so S inserts the bullet by an in-memory script that prints nothing, or through the printer, which withholds line 74 ("Words used throughout") |
| §4.3 (`SPEC.md:1865`) | Two rows: "Code: MIT (`LICENSE`); copyright line as there" and "Documents and the project's own data: CC BY 4.0 (`NOTICE.md`)", both marked **proposed; adopted when the user merges package 13** (L2). The airports row (`:1874`) corrected (L11). The OpenFlights bullet (`:1886`) reworded (L11). The last sentence of the vendored-code paragraph (`:1908`, "Zed Atlas's own code has no licence yet (B.2)") reworded (L11). A closing line: "`NOTICE.md` is the full notice: every licence with its URI, attribution and modification statement, the carve-outs by path, the vendored set, the no-endorsement statement and the map disclaimer." **Item 5 is unaffected only because "ODbL" stays in both reworded lines** (1874 and 1886, its only places in §4.3 at `56679e3`): item 5 matches `/ODbL/` in `data/borders.json`'s `source` field against §4.3's text (`tools/spec-check.mjs:382-407`), so a rewording without it fails item 5 at G1 and G4 (critic 2's M1; the planner's draft wrongly said the rewording left item 5 unaffected). Every other source name and licence id already in §4.3 stays. S runs item 5 alone after the edit |
| §7.1 | `test/docs.test.mjs`: D13-1 to D13-13, written out (§8.2) |
| §7.2 | The test count (package 12's acceptance count, 414 in the parallel phase, + 13) |
| §7.8 item 6 (`SPEC.md:2979`) | "A1–A19, A25–A37" and "(A37: "credibility")" |
| §7.8 item 15 | "no held-out value in SPEC.md, SPEC-MAP.md or the package 13 texts", the list, and the suppression rule, which applies to the package 13 texts only (§8.1) |
| §8 | A block "**Documents (package 13)**": §10.1's acceptance list, and the rule that the documents carry no held-out value and no K4 surface |
| A37 (new, after A36), "Package 13: external credibility (documents)" | A stub at step 2 (with the `DECISION_RECORDS` entry), completed at step 6 (§9). Decided by Claude under the user's delegation; L1–L20's answers, with L2, L3, L4 and L16 flagged; **L14 recorded as following the user's own decision of 2026-10-18, not a delegated choice**; K4 revisited and kept (L1); that `LICENSE`, `CITATION.cff` and the CC BY 4.0 grant are proposals and that merging `package-13` adopts them (L2); the corrections of L11 with before and after (the COVID clause of B.1 #19 only, any other clause of #19 untouched and unread; the airports and OpenFlights statements; the "no licence yet" statements); what could not be corrected and why; the v11 artifact's attribution gap and the outputs' missing project notice (L11, §4.1, §4.5); the review's counts per disposition and every MUST; the held-out handling (L9 (a), with no held-out value: A37 says so), the number of held-out measurements, and the package that last reviewed the README's protected text; that the planning reads of 2026-10-16 preceded package 11's single held-out measurement and are not listed in A35 (A35 is not edited); every held-out-adjacent read reported by builders and reviewers in `heldOutReads`, and every exposure event (the planning exposures of §12.2 among them); that SPEC-MAP's Appendix D licence index predates the code licence and §4.3 is authoritative; the fixture-refresh rule for successors (§8.2); deviations; the standing tool reads of held-out and protected material (§8.3) and every procedural lapse; **the acceptance paragraph, written by S after the acceptance runs and checked as §9 step 8 orders**; history: this plan, both drafts |
| B.1 | #19's COVID clause corrected in place (L11), at step 2; item 106 reworded in place (L11); §11's limits added from item 115 (including the page's guide sentence on the airport-size rule, and the held-out presets without verification rows, cross-referencing item 63 rather than repeating it) |
| B.2 | §11's open choices added from item 58; items 37, 46 and 51 annotated in place that package 13 confirmed them open; item 47 extended to the guide's and handouts' editions in other languages. The heading is unchanged (it already allows "Claude's under a recorded delegation (A34, A35, A36)"; S adds A37 to that list in place) |

**`tools/spec-check.mjs`** gets only these edits:
- `DECISION_RECORDS` (`tools/spec-check.mjs:218-225`) gains `["A37", "credibility"]`, appended to the entries on line
  `:224` in place, as packages 10–12 appended A34–A36. The comment above it (`:217`, "… package 10 its own (A34);
  package 11 its own (A35).") gains "package 12 its own (A36); package 13 its own (A37)" in place (package 12 left the
  comment unextended).
- Item 15 (`:591-606` at `56679e3`): its scanned text adds the package 13 texts, and the suppression of §8.1 is added
  for those texts only. Its matcher is factored into **an exported pure function** (texts and rows in, the matching row
  ids out, with the suppression applied only to texts marked as package 13's), inserted below line 226, which item 15
  calls for `SPEC.md` and `SPEC-MAP.md` exactly as before; the module's main guard (`:680`) already keeps an import from
  running the checks, so §8.1's synthetic test can import it (critic 2's S9). This code sits below the ledger's cited
  lines (216 and 226), so no ledger entry moves; added lines are inserted below 226 only.

**Unchanged:** `README_CHOICES`, `SOURCE_NAMES`, `LICENCE_RES` and `OLD_LIMITS`. `SPEC-MAP.md` is not edited, as in
packages 10–12.

**spec-check items affected:**
- 4: through §0.2.
- 6: A37.
- 8: any SPEC citation in a README edit or in `test/docs.test.mjs` must resolve. Item 8 reads every "§n.n", every
  "SPEC n.n" and every "Appendix A"–"Appendix D" in `README.md` and `test/*.mjs` as a SPEC citation
  (`tools/spec-check.mjs:187-199`), so **every non-SPEC "§" is written out** there: a plan section as "plan section
  x.y", a write-up section as "the write-up's section x.y", a licence clause as "ODbL section 4.6" or "CC BY 4.0
  section 3(a)", and a write-up appendix by its subject (§2's rule "'§' means SPEC only"). Packages 10, 11 and 12 each
  hit the plan-section form of this stop (A34, A35, A36).
- 11: D13 ids in §7.1.
- 15: extended.
- 13: the size, reported.

Unaffected: 1–3, 5 (only because "ODbL" stays in §4.3, above), 7, 9, 10, 12, 14, 16 (no new tool or script, so no new
flag) and 17.

### 7.2 `README.md` (I)
**General rule:**
- No line is inserted or removed anywhere before package 13's appended section (the README has 1,191 lines at
  `56679e3`).
- Nothing in lines 64–493 or 961–1009 is edited, printed or quoted.
- Every edit is checked by an in-memory script before and after, which prints numbers only and records them for A37 and
  R-L:
  - the README's line count;
  - the sha256 of each protected range against `test/fixtures/p13-readme.json`;
  - the marker lines of package 11's subsection, re-derived in memory (969 and 1009).
- Lines that the held-out-name scan or `k4Holds` flags are edited only by an in-memory script that prints nothing.

**In place** (same line count; line numbers at `56679e3`, re-located by text):
- **Line 5,** whose last sentence is "`SPEC.md` is the authoritative design document." (line 7 is "## Run it"; checked
  at `56679e3`), appends: " `docs/methods.md` sets out the methods for modellers and trainers,
  `docs/facilitator-guide.md` how to run a tabletop exercise, and `LICENSE` and `NOTICE.md` the proposed licences."
- **Line 20,** the test-count line (today "(414 tests; 352 before package 12, …)"): "(package 13) docs" in the list, and
  the new count.
- **Line 507** ("The page inlines ZDATA, built from the files in `data/` by `tools/zdata.mjs`:") appends: " (every
  licence, attribution and carve-out in full: `NOTICE.md`)".
- **Line 523,** its first sentence only ("Nothing derived from OpenFlights or OpenStreetMap (both ODbL) is shipped: …"),
  as L11 words it; by an in-memory script, since the line names the held-out references' sources.
- **The Layout table's `SPEC.md`, `SPEC-MAP.md`, `SPEC-HISTORY.md`, `docs/` row** (line 553): add the four new documents
  to its `docs/` list, in the same row, with no new row.
- **Line 1128,** its last sentence ("Zed Atlas's own code has no licence yet (package 13).") and **line 1175** (the
  known limit "No licence for Zed Atlas's own code yet"), as L11 words them.
- **The data sources table** gets no new row (packages 11 and 12 rule).
- Not edited: line 1089 (package 11's "Later packages", which describes this package as Claude's draft awaiting the
  user's review; still true; L11).

**A new final section**, appended after package 12's (after line 1191 and one blank line): "## Documents, licences and
citation (package 13)". It holds:
- the new files, and what each is for;
- the licences in brief: MIT for code; CC BY 4.0 for documents and the project's own data, except ODbL-derived figures
  and the airports file (terms not asserted); third-party terms, the vendored set, the ODbL notices and the test-only
  carve-outs in `NOTICE.md`; nothing ODbL shipped;
- that `LICENSE`, `CITATION.cff` and the CC BY 4.0 grant are proposals, and merging `package-13` adopts them (L2); that
  neither output yet carries the project's notice, so `LICENSE` and `NOTICE.md` travel with a distributed copy (§4.1);
- how to cite (`CITATION.cff`), and the changelog;
- the review, with its label, including that the reviewers are the same AI system as the writers, did not assess the
  held-out results, and reviewed the guide as text only (no agent opened the page);
- how held-out results are reported (the pointer, no values), and that the held-out set has been measured at every data
  freeze and once after package 11's freeze;
- the corrections made (L11), and the v11 artifact's attribution gap for the user (§4.5);
- languages: English only, following the user's decision of 2026-10-18 (L14);
- the known limits and the new open choices (§11), here and in B.2, never in "Choices still open".

It does not quote `ZExercise.USE` (P10-9). It says "the intended-use statement" instead. Its in-sample numbers, if any,
are quoted as `row.id`: display (D13-4). Its SPEC citations resolve (item 8). Item 15's extension and D13-13 scan it and
its in-place lines (§8.1), and R-H and R-LX review it with A37 before G4 (§9).

**`docs/offline.md` (I), in place:** the sentence of §1 "Zed Atlas's own code has no licence yet; one is planned
(package 13)." becomes L11's wording (proposed in package 13; adopted on merge; `LICENSE` and `NOTICE.md` to accompany a
distributed copy). Same line count; no other line changes. `docs/offline.md` holds no ledger entry and no protected
text.

### 7.3 The citation ledger (A28 U3)
`tools/spec-cite-ledger.json` is re-pointed by package 7's method, as packages 9–12 used it
(`docs/package-10-plan.md:1620-1650`; package 12's `repoint.mjs` record, A36):
- entries are mapped through `git diff -U0` from the plan commit;
- text equality is required, and only `line` values change;
- README lines 64–493 and 961–1009 and the protected ranges of `src/app.js` are handled in memory, never printed.

At `56679e3` the ledger holds 615 entries in 31 cited files. The files package 13 edits that hold cited entries:
- `README.md`: 43 entries, 7 outside the protected text (lines 47, 49, 521 (three), 592 and 596) and 36 inside 64–493;
  none in 961–1009. Package 13's edits are in place on lines 5, 20, 507, 523, 553, 1128 and 1175 (none cited) and an
  appended section, so **0 moves are expected**. An in-place edit of a cited line would be re-cited by hand; none is
  planned.
- `tools/spec-check.mjs`: 2 entries (lines 216 and 226); in-place edits on 217 and 224 and inserted lines below 226, so
  **0 moves**.

`package.json`, `docs/offline.md` and the new files hold no entries.

R-L runs the script dry after the last edit to each file and pre-registers the counts per file (moved; on changed
lines). S's real run must reproduce them exactly, and S re-cites changed lines by hand (listed in A37, checked by R-L).

**The re-point and the dry run read held-out-adjacent files** (critic 2's M3). They read all 31 cited files in memory,
hash them and compare their cited lines. Among them are `tools/heldout-refs.mjs` (9 ledger entries; a file this
package otherwise never opens) and `tools/heldout-guard.mjs` (3), besides README's protected ranges and `src/app.js`.
Nothing of them is printed, but each run is logged: R-L and S list it in `heldOutReads`, and the acceptance entry names
it (§8.3). `SPEC.md` holds no ledger entry, so A37's text never moves one.

**Stop** if a count differs, if a changed line is not on S's list, or if an entry moves in a file package 13 did not
edit.

---

## 8. Tests

### 8.1 spec-check item 15, extended (S)
**What it scans.** The text it checks becomes `SPEC.md`, `SPEC-MAP.md` and the package 13 texts:
- `LICENSE`, `NOTICE.md`, `CITATION.cff`, `CHANGELOG.md`;
- `docs/methods.md`, `docs/methods-review.md`, `docs/facilitator-guide.md`, `docs/facilitator/handouts.html`;
- the README's package 13 section, from its heading "## Documents, licences and citation (package 13)" to the end of the
  file, plus the in-place edited lines that `test/fixtures/p13-readme.json` lists (README and `docs/offline.md`). The
  README is read in memory; the slice is cut by the heading anchor and the listed line numbers, and nothing in lines
  64–493 or 961–1009 is touched, compared or printed.

**The rule** is unchanged (`tools/spec-check.mjs:591-606`). For each row with `heldOut: true` in `REALISM_FILE`
(`tools/realism-v9.json`) and in `tools/realism-v6.json`, the scanned text must contain neither:
- the row's `display` string;
- nor its three-decimal ρ in the form "`0.xyz [`", "`ρ 0.xyz`" or "`ρ = 0.xyz`" (the last added by package 11's final
  review, A35).

Package 11's pathogen held-out rows are included through `REALISM_FILE`. A failure prints only the file and the row id.
Both files are read in memory, as item 15 does today.

**The new suppression,** narrow. A match is neither a failure nor reported only when all three hold:
- it is in a package 13 text (never in `SPEC.md` or `SPEC-MAP.md`, whose check stays exactly as before, since §10.2
  forbids loosening a pre-package check);
- it sits inside a `` `row.id`: display `` quotation (or a table row whose first column is the row id) that D13-4
  verifies;
- the matched string occurs in that in-sample row's `display`.

Such a number came from in-sample data, and D13-4 enforces where it came from. A report would also tell its reader that
a held-out row shares that value, which is itself an exposure.

**Testing the extension.** S tests the new scope and the suppression with a scratch script in its own scratch
subfolder, only on synthetic in-memory fixtures (package 11 H7's pattern): a fake held-out row and fake texts built in
memory, passed to the exported pure function of §7.1 by import. No real held-out value is ever planted in a text to see
the check fail. **The real tree** proves that `SPEC.md` and `SPEC-MAP.md` are checked exactly as before: item 15 passes
on the real tree before the change and after it, with the same note (counts only). **Before step 5** the README has no
package 13 heading, so the README slice is empty: that is expected and is not a failure (item 15 then scans the
in-place lines only, once I has made them).

**Why there is no wider scan.** A scan for bare numbers near the words "SARS", "mpox" or "held-out" would match innocent
literature values. Any report it printed would reveal that some held-out value equals that number, so the check itself
would become an exposure.

**What the scan relies on instead:**
- construction: every number comes from a named non-held-out source (D13-4);
- display-string matching (this item);
- D13-13's K4 and protected-text checks;
- R-H's review of every writer's sources.

### 8.2 `test/docs.test.mjs` (T; run alone in 10 s or less)

| Id | Check |
|---|---|
| **D13-1** | Every §1.1 file exists. `LICENSE` equals the fixture of §4.1 byte for byte. `package.json` has `license` "MIT" and `private` true |
| **D13-2** | Every relative link (Markdown and HTML `href`) in a package 13 document resolves to a tracked file. Every `#anchor` resolves to a heading of its target (GitHub's slug rules). Links to README headings are resolved in memory, and a link into the README's protected ranges (64–493, 961–1009) fails with a fixed message. Failure messages print the link, never README text |
| **D13-3** | Every `` `path:line` (`token`) `` citation in a package 13 document names a line that contains its token. Citing `src/app.js` fails with a fixed message, and so does citing a held-out file by line, or a line that `k4Holds` flags. The cited line is read in memory and never printed |
| **D13-4** | Every in-sample value quoted as `` `row.id`: display `` (or in a table whose first column is the row id) equals that row's `display` in its in-sample source file. Each file is read in a child process under `node --import ./tools/heldout-guard.mjs`, so a file holding held-out rows throws instead of being read. A row id that is in no in-sample file fails, and the message names the id only |
| **D13-5** | Every SPEC citation in a package 13 document resolves to a heading of `SPEC.md` (section numbers, `Appendix A<n>`, `B.1`, `B.2`). A SPEC citation is a bare "§n…" or "SPEC …"; the documents write their own sections and licence clauses in words (§2's rule "'§' means SPEC only"), so a "§" that does not resolve fails with the file and line. Never `SPEC-HISTORY` |
| **D13-6** | `CITATION.cff`, checked line by line (no YAML dependency): `cff-version: 1.2.0`, `message`, `title`, `authors` (each with `family-names` and `given-names`, or `name`), `type: software`, `license:` a single SPDX id equal to `package.json`'s, `version` quoted, any date quoted as `YYYY-MM-DD`, no tab. Full schema validation (`cffconvert --validate`, a download) is B.2 |
| **D13-7** | Appendix B of `docs/methods.md` lists every key of `ZSim.CONSTANTS`, `ZOfficial.CONSTANTS`, `ZSim.PARAM_META`, the hidden `ZSim.DEFAULT_PARAMS` hooks, `ZSim.PATHOGEN.CONSTANTS`, `ZSim.PATHOGEN.PARAM_META` and the pathogen-only hidden hooks of `ZSim.PATHOGEN.DEFAULT_PARAMS` (its keys in neither `ZSim.DEFAULT_PARAMS` nor `ZSim.PATHOGEN.PARAM_META`: `fear` and `model` at `56679e3`). Each has exactly one class from {data, literature (source value), literature (bracketed), calibrated, design} and a non-empty source. The test loads `src/sim.js` and `src/official.js` in a `vm` context, as the existing tests do, and reads only those keys (never `PATHOGEN.PRESETS`); no held-out file is involved |
| **D13-8** | `docs/facilitator/handouts.html`: no `<script`; no `on…=` attribute; no `src`, `href`, `url(` or `@import` pointing to `http:`, `https:` or `//`; `lang="en"`; an `@media print` rule; one `<h1>` and no skipped heading level; every `<table>` has a `<th>`; every handout section carries the footer; at least one element with the class `in-world`, and the text inside every `in-world` element names no organisation from a fixed list (WHO, World Health Organization, World Bank, UN, CDC, ECDC, Red Cross, MSF) |
| **D13-9** | Wording. Case-insensitive, no package 13 text contains: "WHO-endorsed", "endorsed by WHO", "WHO-approved", "WHO-compliant", "WHO compliant", "aligned with WHO", "validated model", "model is validated", "peer-reviewed", "WCAG-compliant", "WCAG compliant", "compliant with WCAG", "WCAG certified", "certified accessible", and, for the review itself (critic 1's S7; A35 records a README rewrite that once named "a review in the role of an epidemic modeller" with no record), "independent review", "independently reviewed", "reviewed by an epidemic modeller", "expert-reviewed" and "externally reviewed", each allowed only inside the fixed allow-list (for example "not independent", "no independent review", "not externally reviewed"). "peer review", "certified" and any form of "forecast" are allowed only inside a fixed allow-list of sentences, such as "not peer reviewed", "not external peer review", "not a forecast", "not a forecasting tool", "Illustrative scenario: not a forecast", "never \"certified\" or \"compliant\"", the EPIFORGE appendix's heading and the intended-use statement, plus the exact titles of cited works in the bibliography and the references (for example EPIFORGE's title, which speaks of "epidemic forecasting and prediction research"). Failures print the file, the line and the phrase |
| **D13-10** | Wherever a package 13 document contains the statement's first 40 characters, the full `ZExercise.USE` follows verbatim (read from `src/exercise.js`). The README's count is P10-9's, unchanged |
| **D13-11** | The README's protected ranges (lines 64–493 and 961–1009) have the sha256s recorded in `test/fixtures/p13-readme.json` at G0, and the markers `<!-- p11-heldout-begin -->` and `<!-- p11-heldout-end -->` are on lines 969 and 1009 (found in memory). So do its lines before package 13's section (1–1191), except the in-place edit lines listed in the fixture. Only pass or fail and line numbers outside the ranges are printed |
| **D13-12** | `NOTICE.md` names every tracked file under `data/` (`git ls-files data`, names only, never opened; not `readdirSync`, which would also see the git-ignored `data/raw/`; critic 2's S10 (c)), every source name of spec-check's `SOURCE_NAMES` that occurs in SPEC §4.3, every licence id that §4.3 names, every package in `vendor/manifest.json`, and every SPDX id of its files and notices (ISC, BSD-3-Clause, MIT, Unlicense, Apache-2.0, PSF-2.0, OFL-1.1, MPL-2.0) |
| **D13-13** | **The content checks of `tools/protected.mjs`, applied to every package 13 text** (new in this revision): no line holds a K4 surface (`k4Holds` over `k4Texts`, read in memory from `src/sim.js` and `src/terms.js`), a line of a protected range ± 10 of `src/app.js` (`protectedTexts`), or an assignment of `window.ZDATA` or `window.ZREALISM`. The held-out-name scan is not applied (the documents name SARS and mpox by design). A failure prints the file and the line number only, never the text |

**Inside `npm test`.** `npm test`'s glob (`test/*.test.mjs`, `package.json`) picks the file up after
`node tools/protected.mjs` has run. It reads no held-out file except as spec-check already does (§8.3 lists those
reads); D13-7 and D13-13 read `src/sim.js` (and D13-13 `src/terms.js`) in memory, as N-9 does.

**Fixture refresh.** A later package that legitimately changes a cited line, an in-sample file or a K4 surface must
re-point D13-3, D13-4 or D13-13. **D13-11 and D13-2 are covered too** (critic 2's S5): D13-11 pins the hashes of README
lines 1–1191 less the in-place lines, so the next package's routine README edits would fail it, and D13-2's anchors
follow README headings. A successor refreshes `test/fixtures/p13-readme.json` by an in-memory script that re-hashes the
ranges and prints numbers only (line counts, marker lines, pass or fail), never README text, and records the refresh in
its own A-record. Package 13 states this rule for its successors in A37.

### 8.3 What is not run
- **Not run:** the build, the smoke, `tools/realism.mjs`, the identity suite, `tools/en-identity.mjs` and
  `tools/bench.mjs`, because package 13 changes none of their inputs (G-page).
- **Run at G4 and at acceptance:** `npm test` (`node tools/protected.mjs` first, then the parallel phase with the spec
  test and D13, then `test:perf`). The standing "Test suite" exposure entry covers its in-memory held-out computations,
  its in-memory build included.
- **The acceptance exposure entry names every in-memory touch of held-out or protected material,** not only the item 15
  scans (package 11 H11 requires every such read to be logged):
  - T's G0 fixture capture (protected README ranges hashed in memory);
  - every D13-11 and D13-13 run (protected README text, K4 texts and protected ranges read in memory);
  - I's in-memory README and `docs/offline.md` checks (§7.2);
  - the ledger re-point's and R-L's dry runs: all 31 cited files read, hashed and compared in memory, among them
    `tools/heldout-refs.mjs`, `tools/heldout-guard.mjs`, protected README text and `src/app.js` (§7.3);
  - the builders' standalone `node tools/spec-check.mjs` runs, item by item (critic 2's M3, from
    `tools/spec-check.mjs` at `56679e3`): items 3 and 15 read `REALISM_FILE` (`tools/realism-v9.json`, a held-out file:
    item 3 its row ids, item 15 its displays), and item 15 also `tools/realism-v6.json`; item 5 reads every
    `data/*.json`, `data/pathogens.json` among them; items 7, 14 and 17 read the pre-consolidation `SPEC.md` through
    `git show` (the same content as `SPEC-HISTORY.md`), and items 7, 8 and 17 read `SPEC-HISTORY.md` itself (its
    headings, and item 17 its bytes); item 8 reads every maintained file (`tools/*.mjs`, `tools/heldout-refs.mjs`
    among them, `test/*.mjs` and the README) and both ledger files; item 16 reads every `tools/*.mjs`, again
    `tools/heldout-refs.mjs` among them;
  - item 15's README slice, which reads the whole README in memory to cut the slice;
  - D13-2, which resolves README heading slugs in memory, the headings inside 64–493 and 961–1009 included (duplicate
    headings need them);
  - D13-7, which loads `src/sim.js` in a `vm` context, putting the K4 texts in memory;
  - S's synthetic tests of the extension (§8.1), which read nothing real;
  - F's guarded rehearsals (zombie and in-sample presets only; K4 texts in memory);
  - every withholding-printer read and its withheld counts;
  - every reviewer's and builder's `heldOutReads`, and every exposure event of §10.2.

---

## 9. Builders and order

| Builder | Files (one builder per file in a round) |
|---|---|
| **W** (methods) | `docs/methods.md`, `docs/methods-review.md` (reports pasted verbatim) |
| **F** (facilitator) | `docs/facilitator-guide.md`, `docs/facilitator/handouts.html`; scratch rehearsal scripts in the scratchpad only |
| **L** (licences and records) | `LICENSE`, `NOTICE.md`, `CITATION.cff`, `CHANGELOG.md`, `package.json` (the `license` field only) |
| **T** (tests) | `test/docs.test.mjs`, `test/fixtures/p13-readme.json` |
| **S** (spec) | `SPEC.md`, `tools/spec-check.mjs` (§7.1's edits only), `tools/spec-cite-ledger.json` (the re-point only) |
| **I** (integration) | `README.md` (§7.2), `docs/offline.md` (one sentence), the acceptance runs, the acceptance exposure entry |
| **Reviewers** | R-M, R-TR, R-C, R-LX, R-H (§3.1); R-L (the ledger); the final reviewer |

**Nobody edits:**
- engine, page, data and outputs: `src/**`, `build.mjs`, `vendor/**`, `data/**` (except the two `exposures` arrays,
  appended to by the orchestrator in the plan commit and by I at acceptance), `dist/**`, `.gitattributes`,
  `package-lock.json`;
- tools and tests: every `tools/**` file except spec-check and the ledger (so never `tools/protected.mjs`,
  `tools/en-identity.mjs`, `tools/heldout-guard.mjs`, `tools/pathogen-freeze.json`), and every `test/**` file except T's
  two (so never `test/fixtures/protected.json`, `test/fixtures/en-identity.json`, `test/readiness.test.mjs` or
  `test/spec.test.mjs`);
- history and records: `SPEC-HISTORY.md`, `SPEC-MAP.md`, `tools/spec-ledger.json`;
- other documents: `docs/package-*-plan.md` (other than this plan's commit), `docs/accessibility.md`, `docs/offline.md`
  (except I's one sentence), `docs/package-6-truth-reads.md`, `docs/v8-maglev-fault.md`; the first drafts outside the
  repository.

**Reading rules for every builder and reviewer** (§0's "Not asked", in full):
- **Never open:**
  - the held-out files of "Words used throughout";
  - `data/raw/owid-mpox*` and `tools/heldout-refs.mjs`;
  - `src/app.js` (grep only through `node tools/protected.mjs --filter src/app.js`, from the repository root);
  - `data/pathogens.json`: use SPEC §2.14.3 and A35, and log any read;
  - any built page.
- **Never print:** README lines 64–493 or 961–1009; `window.ZREALISM`; a K4 surface; a line of a protected range ± 10.
- **How to read:** `SPEC.md`, the README, the plans and the docs by section through the strict withholding printer (the
  narrow one only by "Words used throughout"'s exception for W, R-M and R-C); maintained sources through the filter or
  by fixed-token `grep -n -o`; no recursive grep; no glob reaching a held-out file; no whole-file grep of the README
  outside the printer; README hunk headers only through the filter.
- **Where to work:** each agent in its own named scratch subfolder, never at the scratchpad root, never in another
  agent's files or earlier packages' extracts ("Words used throughout").
- **Commit messages:** never print commit bodies; history by subject only.
- **Logging:** report every held-out-adjacent read in `heldOutReads`, including web reads of IHR Annex 2, bibliographic
  metadata of barred papers, in-memory loads of `src/sim.js` and `src/terms.js`, reads of the SARS-like and mpox-like
  presets' natural-history values, and the reads made by the tools the agent ran (§8.3: spec-check item by item, the
  ledger re-point and its dry run, item 15's README slice, D13-2, D13-7, D13-11 and D13-13).

**Running things:**
- Builders run single test files from the repository root: `node --test test/docs.test.mjs`, `node tools/spec-check.mjs`
  and `node tools/protected.mjs`.
- F's rehearsal scripts run under the guard (§5.3).
- `npm test` runs at G4 and at acceptance, on a quiet machine.
- The one headless browser (R-TR's print-to-PDF of the handouts file; no page is opened) is closed in a `finally` block
  and its profile removed.
- **No web read of a held-out source** ("Words used throughout"), by anyone.

**The engine check** runs at every gate and at acceptance:
- `cmp src/sim.js tools/baseline-v9/sim.js` reports identical, and `src/official.js`'s sha256 is unchanged;
- `node tools/protected.mjs` passes;
- `git diff --stat 56679e3 -- src build.mjs vendor dist .gitattributes package-lock.json tools/protected.mjs tools/en-identity.mjs tools/pathogen-freeze.json test/fixtures/protected.json test/fixtures/en-identity.json`
  is empty;
- the data diff is the `exposures` arrays only. An in-memory comparison prints "exposures only".

**Order:**
0. **Plan commit.** Package 12 is accepted (`56679e3`). The orchestrator records §0.1, creates `package-13` from
   `56679e3`, and commits this plan with the planning exposure entry and nothing else. The entry covers **both planning
   runs, each with its true date**: the first draft's reads of 2026-10-16 (§12.3–§12.6) and this revision's of
   2026-10-22 (§12.1–§12.2, with its two procedural events), plus this revision's critics and finaliser (§13, as they
   report). It is the next entry of both references' `exposures` arrays (after package 12's acceptance entry, appended
   in `56679e3`), written by an in-memory append that prints only "appended" and the new count. The entry says that the
   2026-10-16 reads preceded package 11's single held-out measurement (2026-10-17 UTC) and are not listed in A35's
   held-out handling; A37 records the same, and A35 is not edited. Every later push is preceded by L20's visibility
   check.
1. **G0, the baseline** (T, I, S).
   - T writes `test/fixtures/p13-readme.json`: the README's line count, the sha256s of 64–493 and 961–1009, the marker
     lines, and the sha256 of lines 1–1191 (later checked except the in-place lines), numbers only.
   - S confirms that A35 and A36 are in SPEC and reads their non-held-out content through the withholding printer.
   - T confirms each in-sample source file opens under the guard and holds no held-out flag.
   - R-L runs the ledger dry.
   - Then the engine check. **Gate G0:** the fixture is committed.
2. **Drafting,** in parallel:
   - W writes the methods write-up;
   - F writes the guide and handouts, after the rehearsals of §5.3;
   - L writes `LICENSE`, `NOTICE.md`, `CITATION.cff`, `CHANGELOG.md` and the `package.json` field;
   - T writes D13-1 to D13-13;
   - S extends item 15 (with §8.1's synthetic tests) and, together, adds `["A37", "credibility"]` to `DECISION_RECORDS`
     and its comment, an A37 stub in SPEC (so item 6 and D13-5 resolve), and L11's SPEC corrections (B.1 #19's COVID
     clause; §4.3's airports row, OpenFlights bullet and licence sentence; B.1 item 106). The scan protects the drafts
     from the start, and R-M reviews against a corrected SPEC.

   **Gate G1:** D13-1 to D13-13 and item 15 pass on the drafts; every [V] is listed; the engine check passes.
3. **Review round 1** (§3.2): R-M, R-TR, R-C, R-LX and R-H, separately. The writers dispose of the findings and fix
   their files. **Gate G2:** every finding has a proposed disposition, every MUST is addressed, the D13 tests and item
   15 pass, and the engine check passes.
4. **Review round 2.** The reviewers reply. The orchestrator resolves the disagreements, recorded in
   `docs/methods-review.md`. **Gate G3:** every finding is closed, and every [V] is resolved or marked "[unverified]".
5. **I** writes the README (§7.2), in full, and `docs/offline.md`'s sentence.
6. **S** writes the rest of the SPEC pass and completes A37.
7. **README and A37 review.** R-H (held-out content and K4) and R-LX (the licence summary and endorsement wording)
   review the README's package 13 section, its in-place lines, `docs/offline.md`'s sentence and A37, and I and S fix
   what they find. Item 15 (extended), D13-4 and D13-13 run on the README slice. Then R-L's dry run, and S re-points the
   ledger last. **Gate G4:** spec-check passes 17 of 17; `npm test` passes; the engine check passes.
8. **Final review and acceptance**, in this order (finaliser, critic 2's M4; package 12 re-ran spec-check "again after
   this record", A36):
   1. The final reviewer reviews the whole package against §10.1, before any acceptance run.
   2. Fixes from that review, under "Fixes after the re-point" below.
   3. The acceptance runs (I, §10.1), on a quiet machine.
   4. S writes A37's acceptance paragraph from those runs' results (counts, timings, pass or fail; no held-out value).
   5. spec-check passes 17 of 17 again, with item 15 (extended) and D13-13 run on `SPEC.md`, and D13-4 on any in-sample
      value the paragraph quotes. `SPEC.md` holds no ledger entry (§7.3), so the paragraph moves none.
   6. R-H signs off on the added paragraph (held-out content and K4).
   7. Last, I appends the acceptance exposure entry, with everything §8.3 lists.

   If step 5 or 6 finds a problem, S fixes the paragraph and steps 5 and 6 repeat; no acceptance run is repeated
   unless the fix touches a file other than `SPEC.md`.

**Fixes after the re-point.** A fix to any cited file after the re-point restores the ledger from the plan commit
(`git show <plan commit>:tools/spec-cite-ledger.json`, a read), and repeats the re-point, spec-check and the acceptance,
as packages 8–12 did.

**Package 12 (or 10 or 11) changing after `package-13` branches** (a late fix, or the user's review):
1. Merge the change into `package-13`.
2. Re-run G0's fixture capture and D13-3, D13-4, D13-11 and D13-13.
3. Re-check every count, number and line citation in the documents.
4. Re-run G4 and the acceptance.

---

## 10. Acceptance and stop rules

### 10.1 Acceptance (all must hold)
1. **Hashes and diff.**
   - G-engine holds (`src/sim.js` equals `tools/baseline-v9/sim.js`; `src/official.js` `20917397…`; ZDATA `e125cde4…`;
     `data/pathogens.json` `7229fbee…`; P11-F passes).
   - G-protected holds: `node tools/protected.mjs` passes, and N-0 to N-9 pass inside `npm test`.
   - `git diff --stat 56679e3` lists only §1.1's files.
   - The held-out references differ in `exposures` only, checked by an in-memory script that prints "exposures only" or
     the changed keys' names.
2. **Tests.**
   - `npm test` passes three times, with test 12, P6-12 and P11-perf run alone (`test:perf`).
   - D13-1 to D13-13 pass, none skipped, and `test/docs.test.mjs` takes 10 s or less alone.
   - Every pre-package test is unchanged, and the parallel phase counts package 12's 414 plus D13's 13.
   - Package 12's missed budget for `test/readiness.test.mjs` (about 5.7–6.4 s alone against ≤ 5 s) predates package
     13 (B.1 item 114). It is reported again if it recurs, and is not re-judged as a package 13 failure; package 13
     changes neither the file nor its budget.
3. **Spec.** spec-check passes 17 of 17, item 15 extended and item 6 with A37, including after A37's acceptance
   paragraph is written (§9 step 8), with D13-13 on `SPEC.md` and R-H's sign-off on that paragraph. A37 is recorded
   with the answers, the flags, L14's basis in the user's decision and the review's counts.
4. **Ledger.** The re-point reproduced R-L's pre-registered counts, and every hand re-citation was checked.
5. **README and docs.**
   - Updated as §7.2 says; `docs/offline.md` changed on its one sentence only.
   - The line count before package 13's section is unchanged (1,191).
   - D13-11 passes, and P10-9 passes.
6. **Documents.**
   - All five deliverables are present, in English.
   - The methods write-up has every section of §2.
   - The guide and the handouts have every section of §5.
   - Every [V] is resolved or marked.
   - Every review finding is disposed of in `docs/methods-review.md`, with its label, the same-system sentence, the
     held-out limit on the review, and the external review brief.
   - No "32 of 34" or other pooled pass count is presented as validation; the target classification is present (§2's
     §9.3).
7. **Held-out.**
   - No held-out file was opened, with no exception: no built page was opened. `src/app.js` was never opened, and every
     grep of it went through `node tools/protected.mjs --filter src/app.js`.
   - No agent read a held-out source on the web.
   - No package 13 text, the README's package 13 section and A37 included, holds a held-out value or verdict (item 15,
     D13-4, R-H's sign-off on the documents, on every pasted report and on the README section and A37), or a K4 surface
     or a protected line (D13-13, R-H).
   - No SARS-like or mpox-like world was run.
   - Every adjacent read is logged, in the acceptance entry as §8.3 lists (the tools' reads included), and every
     agent's result carried `heldOutReads`.
8. **Licences.**
   - `LICENSE` is exactly the MIT text (D13-1), and D13-12 passes.
   - `NOTICE.md` carries both ODbL notices and the §4.6 offer unconditionally, asserts no terms for the airports file,
     states that neither output carries the project's notice, and words the government-use sentence as §4.2 does.
   - R-LX signed off, "by an AI agent; not legal advice".
   - L2, L3, L4 and L16 are flagged in A37 and the README, as proposals.
9. **Clean-up.** No background process is left (`ps -A -o pid,command`), no headless browser profile is left, no
   scratch file is inside the repository, and every agent's scratch subfolder is deleted.
10. **Release.** Not done: L20. Every push was preceded by the visibility check, and no pull request was opened.

### 10.2 Stop and report to the orchestrator, with the conservative resolution
Under the delegation, the orchestrator resolves each stop by the choice in brackets and records it in A37. No stop may
be resolved by any of these:
- changing the engine, the observer, data, the page, the build, an output or a frozen instrument;
- loosening a pre-package check;
- reading held-out material;
- reopening the user's localisation decision.

The stops:
- **A reviewer finds a model defect, or a model claim the code contradicts.** [Change nothing in the model. The write-up
  states the defect, and B.1 records it. If it changes how a published result should be read, the README's package 13
  section says so, and A37 flags it for the user.]
- **Protected README text appears to be wrong** (for example the airport-baseline claim). [Do not read further and do
  not edit. Record it in A37 and B.1 for the user's review.]
- **A document needs a number that only a held-out file or protected text holds.** [Never read it. State the method and
  point (L9 (a)).]
- **Item 15 or D13-4 fails** (a held-out value or verdict, or an unsourced number, in a package 13 file).
  1. An in-memory script finds the line by the reported row id and prints only its line number.
  2. It replaces the whole line with "[removed]", unseen.
  3. The writer rewrites the sentence from a named non-held-out source.

  [The event is logged as an exposure in A37 and in the acceptance entry, and R-H reviews that writer's other text.]
- **D13-13 fails** (a K4 surface or a protected line in a package 13 file). [The same "[removed]" procedure by line
  number; the writer rewrites the sentence in its own words or cites by reference; logged as an exposure (K4, package
  12's §10.2 rule); R-H reviews that writer's other text.]
- **A held-out file is opened, protected text or `window.ZREALISM` printed, or a K4 surface printed, by mistake.** [Log
  it at once as an exposure and record it in A37. Nothing is chosen on it, in a documents package. R-H reviews the
  affected agent's text. If a filter or the withholding printer let it through, fix that before the next read. **If a
  held-out file was opened or protected held-out text printed,** the exposed agent is also taken off every text that
  describes held-out results (the write-up's section 9.5, the README section's held-out lines, A37's held-out
  paragraph), and a fresh agent and R-H re-check those texts (critic 2's S8 (b)).]
- **A K4 surface or a held-out-adjacent leftover is found in a scratch folder** (another agent's or an earlier
  package's extract). [Do not open it; record its name in `heldOutReads` and A37; the orchestrator removes it unread
  at the end (critic 2's S8 (c)).]
- **A grep of `src/app.js` ran outside the filter, or a recursive grep or a glob reached a held-out file.** [Log it in
  `heldOutReads` and A37 (a procedural breach, as A36 recorded package 12's); if anything protected was printed, the
  rule above applies.]
- **An external source cannot be verified** (a WHO page, a DOI, an IHR article's wording). [Mark it "[unverified]" with
  what was checked, or drop the claim. Never present memory as verification.]
- **A licence question needs legal judgement.** Examples: whether the airport compilation infringes; non-commercial
  terms for contractors; AI-generated copyright; whether MIT's notice condition is met by distributing `LICENSE` beside
  an output. [State the facts and the conservative reading in `NOTICE.md` and B.1, and flag it for the user and counsel.
  Never delete or alter tracked data or the held-out references.]
- **A repository-wide licence would conflict with the NC-SA or BY-SA references.** [Carve them out by path (§4.3). Never
  remove them.]
- **The sample scenario does not behave as the guide says.** [Choose another seed with "Find a scenario". Never change
  the guide's claims about the tool to fit.]
- **A trainer finding needs a page change** (a missing role, the page's print layout, a string). [B.2. The guide works
  around it in words.]
- **The `package.json` field breaks a test or a tool.** [Revert it (L6 (c)) and record it.]
- **spec-check fails, or the ledger re-point departs from §7.3.** [Restore the ledger from the plan commit, fix the
  cause, then redo R-L's dry run, the re-point and spec-check.]
- **spec-check item 8 (or D13-5) reads a non-SPEC `§` or "Appendix A"–"Appendix D" in `test/docs.test.mjs`, the
  README or a package 13 document as a SPEC citation** (a plan section, a write-up section or appendix, a licence clause
  such as "ODbL §4.6"). [Rewrite it in place in words ("plan section x.y", "the write-up's section x.y", "ODbL section
  4.6") before R-L's dry run (A34, A35, A36's resolution, widened by critic 2's S3).]
- **Reviewers and writers still disagree after round 2.** [Record both positions and take the weaker claim or the added
  limit.]
- **Package 12's acceptance is reopened, or package 10, 11 or 12 changes after branching** (the user's review). [§9's
  procedure.]
- **`npm test` is due on a loaded machine.** [Wait for a quiet one.]
- **A time budget is missed** (`test/docs.test.mjs` alone over 10 s). [Optimise once; then report, as package 11 did
  (A35); never loosen the budget.]
- **An in-sample source file is missing at G0, or the guard refuses it.** [Do not open it by other means. Quote the
  value from A35 or SPEC, or omit it, and record that in A37.]
- **The README's markers are not on lines 969 and 1009 at G0.** [Find them by an in-memory search that prints line
  numbers only, and protect from the subsection's heading (961 at `56679e3`) to the end marker; record the numbers in
  A37.]
- **D13-11 fails.** [Restore `README.md` from the G0 commit, without printing or diffing the protected ranges, then redo
  I's edits.]
- **A reviewer asks for the held-out results, the live page or a SARS-like or mpox-like run.** [Refuse, and record the
  request as a B.2 item (the external review brief, the human pilot, or relaxing K4).]
- **Web content returns held-out data** (a search snippet with SARS 2003 or mpox 2022 spread facts, for example). [Log
  it at once as an exposure; R-H reviews that agent's text.]
- **R-H's screen finds held-out material, a K4 surface or real-world SARS or mpox spread facts in a reviewer report.**
  [Remove it by the "[removed]" procedure before pasting, log it as an exposure, and have R-H review that reviewer's
  other text.]
- **The guard refuses F's pathogen rehearsal.** [Stop; never run unguarded; describe the variant by method only (§5.3).]
- **B.1 #19's stale COVID sentence is suppressed by S's filter, or not found.** [Leave #19 unedited and unread; record
  the correction in A37 and B.1 (L11).]
- **Anyone proposes adding Arabic, French or another language to package 13.** [Decline: the user's decision of
  2026-10-18 stands; record the proposal under B.2 item 47.]
- **An agent's result lacks `heldOutReads`.** [R-H compiles its reads from its summary and transcript for the acceptance
  entry, as package 12's final review did (A36).]
- **The remote is not private at a push.** [Push nothing; record it and flag it for the user.]
- **The visibility check cannot run** (`gh` is missing or not authenticated). [Push nothing; record it; the branch stays
  local until the check runs (critic 2's S8 (a)).]

---

## 11. Known limits and open choices

### 11.1 New B.1 known limits (from item 115; S assigns the numbers)
- **The documents describe v14.**
  - A later package that moves a cited line, an in-sample row or a K4 surface must re-point the documents: D13-3, D13-4
    and D13-13 fail until it does.
  - Counts and numbers are as of package 12's accepted head, `56679e3`.
- **Internal review only.** The review was by Claude agents briefed to take the perspective of a modeller and a trainer.
  It is not independent: every reviewer is the same AI system as the writers, under the same rules and framing, so blind
  spots are likely shared. There has been no external peer review or field test. The trainer review was of text only:
  no agent opened the page, so the guide has no screenshots and no reviewer saw the page in use.
- **The review did not cover the held-out results.** No reviewer assessed them, their interpretation, or whether the
  write-up's §9.5 agrees with the README's protected results text, which may still carry the stale airport-baseline
  claim. A37 names the package that last reviewed that text (or "not recorded").
- **Held-out results are not in the methods write-up.** They are in the README (L9 (a)), so the write-up alone does not
  show them.
- **The held-out set has been re-used.** The zombie rows were measured once per data freeze, N times in all (A37 gives
  N), each result published in the README before the next package was directed; package 11 measured its pathogen rows
  once, after a freeze. It is a test set reported repeatedly, not a single untouched one. "Pre-registered" means
  pre-specified in privately committed plans, not externally registered.
- **`pathogen.rep.sars` is not independent** of the observer's design anchors: SPEC §2.13's evidence table includes a
  SARS 2003 reporting event.
- **Validation scope:** the only external validation is arrival order, dependent (COVID-19, H1N1, in zombie and pathogen
  mode) and held-out (SARS 2003, mpox 2022: out-of-sample, intended as independent in Eddy's sense, with its
  independence qualified as the write-up's section 9.5 states). It compares true simulated arrival with the real first
  reported case, a choice made on in-sample scores. Its interval is a country bootstrap of the ensemble mean, covering
  neither run-to-run nor parameter uncertainty; the mean single-run ρ is below the airport-size baseline for COVID-19
  and H1N1 alike, so the one run an exercise shows is no better evidence of arrival order than ranking countries by hub
  size. The zombie instrument has no paired comparison with the airport-size baseline; pathogen mode's has one, whose
  COVID-19 map and both H1N1 intervals include 0. No predictive validation and no cross validity.
- **The held-out presets are unverified:** no row K or M of package 11 and no design-check run covers the SARS-like or
  mpox-like preset (A35's predictions table covers the COVID-19-like, H1N1-like and synthetic diseases only), and the
  SARS-like preset's final size overshoots on one pool (B.1 item 63, cross-referenced, not repeated).
- **The page's guide sentence on the airport-size rule over-reads:** it tells the reader the model "beats the naive
  rule" whenever `covid.rho`'s point estimate exceeds `covid.basePax`'s (SPEC §5.8), with no paired comparison behind
  it; the page is frozen in package 13 (B.2).
- **The official figures are not disease-specific** (J20 (a); B.2 item 37): with the H1N1-like preset they under-count
  infections about 2× and deaths about 2.5×, far less than in 2009, so a room sees a clearer picture than officials
  had; S cross-references any existing B.1 item on J20 instead of repeating it.
- **Structural assumptions:** homogeneous mixing in each pool; no age, household or contact structure; no
  overdispersion; Erlang-2 incubation in zombie mode; one present-day network; and the reproduction-number treatment of
  the write-up's §3.1.
- **Intervention effects are design values.** The size of every intervention's effect is a design choice, and each
  after-action counterfactual is one run, so no simulated outcome is evidence for or against a measure.
- **Country-cell sensitivity:** govIndex, an unsourced estimate for the 177 mapped countries, can make a participant's
  own government cover up in the simulation.
- **Reproducibility records:** results files may not record the Node.js and V8 versions (`tools/realism-p9-after.json`
  does not); package 13 re-ran nothing, so the reproduction commands were not exercised by it.
- **Data provenance:**
  - the 177 mapped countries' attributes are estimates without per-row sources;
  - 359 of 383 airports have no per-row source and predate version control, and their freedom from OpenFlights-derived
    material cannot be shown in the repository;
  - the map file's conversion source and Natural Earth version are not recorded.
- **Evidence gaps:**
  - there is no global sensitivity or uncertainty analysis;
  - the calibration bands are design targets;
  - many constants are design values;
  - no epidemic curve is validated (by design).
- **Training gaps:**
  - exercise mode, the facilitator guide and the handouts are untested with trainers or participants;
  - the guide, the handouts and both outputs are in English only (Arabic and French dropped for now by the user's
    decision of 2026-10-18; B.2 item 47);
  - the handouts are not part of package 12's WCAG claim (D13-8 checks their structure only).
- **The SARS-like and mpox-like presets in the documents:** under K4 (kept, L1) the write-up gives their literature rows
  cell by cell, with any cell that holds a K4 surface replaced by its SPEC reference, and the guide names them by label
  only.
- **The user's decisions:** the licence, the copyright holder and the treatment of AI-generated material are prepared,
  not decided. The licence review was by an AI agent, not counsel.
- **Data vintages:** one present-day network, data from 2020 to 2025 releases, and normals for 1991–2020.
- **Version numbers differ** between `package.json` (0.1.0), the v-tags, `ZSim.VERSION` ("5") and
  `ZSim.PATHOGEN.VERSION` ("1").
- **WHO references are verified as of their access dates.** WHO pages move.
- **The outputs' notices** (item 106, reworded in place): neither output carries the project's own licence notice, the
  fragment's help has no licence links and no map disclaimer (K20 (b), B.2 item 51), and neither help gives the data's
  CC BY licence URIs and modification statements; `LICENSE` and `NOTICE.md` must accompany a distributed copy. The help
  of the already-published v11 artifact lacks CC BY licence URIs and modification statements, a live attribution gap.
- **ODbL:** existing texts probably hold OpenFlights- or OpenStreetMap-derived figures that nobody may read to check;
  the notices and the §4.6 offer are carried unconditionally, and whether the offer by method suffices is for counsel.
- **Text package 13 could not correct:**
  - protected README text, which may repeat B.1 #19's old claim;
  - the comment in `tools/heldout-guard.mjs` naming `tools/realism-v5.json` (`:54`);
  - the `src/sim.js` header's martial-law day for Brazil (`src/sim.js:438-439`: "orders martial law on day 27", against
    README:660's "orders martial law on day 24, on its report of day 23, in force from day 27");
  - the `src/sim.js` header record's DC-2 attack rates (`src/sim.js:465`: "15.3% · 0.35%", against the design-check
    file's 15.2% · 0.34%; A35 records the misrounding; frozen under H10).

### 11.2 New B.2 open choices (from item 58; S assigns the numbers)
- **Confirmed open, already recorded:** per-disease reporting factors in the observer (J20 (b), item 37); where pathogen
  results show in the page (J29 (b), item 46); the map disclaimer and no-endorsement line in the fragment (K20 (b), item
  51). Each is annotated in place that package 13 kept it open. Item 56 (the door-open rules for later languages) also
  stays open: the handouts follow its guidance (§5.2), which covers new page text and CSS, and package 13 adds no page
  text.
- **The page's guide sentence on the airport-size rule** (SPEC §5.8, `SPEC.md:2239`): reword it so that it reports the
  two point estimates without saying which "beats" the other, unless a paired comparison is computed. A page change
  (critic 2's S4).
- **Relaxing K4** for later packages (package 12's K4 (b): showing, never running, the SARS-like and mpox-like preset
  surfaces in captures and reviews; package 11's §6.9 allowed it after its measurement), and with it reproducing their
  literature rows whole in the methods write-up. The user's decision.
- **The project's licence in the outputs:** the MIT notice and `NOTICE.md`'s pointer in both outputs' help and in the
  offline file's closing comment and SBOM, with the data's licence URIs and modification statements (L1 (b)); a page and
  build change, a new offline version (`zed-offline-13.`).
- **Publication editions:** a release copy of the methods write-up with the held-out values, assembled by script at
  publication (L9 (b)); a print or PDF edition of the methods write-up and the guide (L7 (b), (c)).
- **Other languages** for the guide and the handouts belong with the localisation package (item 47, extended): proposed,
  not stated by the user, once a partner commits.
- **`REUSE.toml` and `LICENSES/`** (L5 (c)); full CFF validation (D13-6).
- **External review and evidence:**
  - a human external review by a modeller, a trainer and counsel, using the external review brief in
    `docs/methods-review.md`;
  - a sensitivity and uncertainty analysis package;
  - cross validity (comparison with another model) and any predictive validation;
  - a pilot session with trainers to evaluate exercise mode, including the live page walk-through that package 13 did
    not do (no agent opened a built page), on the target platforms of package 12's hand-off matrix.
- **Data changes:**
  - **First, before the tool is used with audiences from named countries:** an audit or re-sourcing of the 177 mapped
    countries' govIndex and healthIndex.
  - Re-sourcing the other country attributes and the airports. That is a data change: a re-freeze, re-calibration and a
    new held-out measurement.
  - Confirming the map's world-atlas origin by hash, which needs a download.
- **Licence follow-ups:** counsel's view on the ODbL §4.6 offer by method, and on MIT's notice condition for distributed
  outputs; the v11 artifact's attribution gap (a republish, the user's decision).
- **Release decisions:**
  - making the repository public (and whether the NC-SA and BY-SA references stay in it);
  - a DOI through Zenodo;
  - a Digital Public Goods application;
  - a security contact (`SECURITY.md`);
  - a privacy-statement page;
  - aligning `package.json`'s version with the v-tags.

---

## 12. Record

§12.1–§12.2 are this revision's record (2026-10-22). §12.3–§12.7 carry the first draft's record and review (2026-10-16)
unchanged for the planning exposure entry, under new numbers; **section numbers inside them are the first draft's own**
(its §12.1–§12.4 are this plan's §12.3–§12.6, and its §13 is §12.7), **package 12's K-numbers inside them are package
12's first draft's** (package 12's §0.2 maps them: first-draft K13 is K4, K35 is K20, K37 is K21), and their line
citations are at `58cacb7`.

### 12.1 Planner of this revision (2026-10-22)
**What I read** (all read-only; `56679e3`, branch `package-12`, working tree clean):
- **The task text,** as relayed by the workflow (not the user's words).
- **The first draft,** `/Users/stratos/Documents/package-13-plan-draft.md`, in full (2,544 lines; it names held-out
  files and quotes package 11's natural-history planning values; two lines name the realism global; no held-out value).
- **`docs/package-12-plan.md`:** lines 1–1770 and 2040–2172 (the header, §0 with §0.1 and §0.2, §1–§11, §13). A
  counts-only check found no K4 surface in them; three lines name the realism global.
- **`SPEC.md`** (4,028 lines):
  - the heading list (`grep -n '^#'`);
  - §0.1–§0.3 (lines 1–60), in full;
  - **A35 (lines 3423–3728) and A36 (3729–3817), in full**, from a folded scratch copy: the decisions, the
    predictions-against-results table (in-sample values only; the held-out row reads "no value here"), the measurement
    wrapper's frozen text, the held-out handling and exposure records, the ledger and acceptance records. A35 names the
    SARS-like and mpox-like presets' natural-history values and sources (onset to death, R0 setting, θ, the unverified
    values); see §12.2;
  - through the withholding printer: §4.3–§4.4 (1865–1928; 4 lines withheld), §5.12 (2471–2540; 6 withheld), §7.2's head
    (2714–2718; 1 withheld), §7.8 (2971–3006; 5 withheld), B.1 and B.2 (3820–4020; 18 and 6 withheld, each cut to about
    210–330 characters);
  - one sentence each of lines 2239 and 3840, through the stale-phrase filter of L11 (both printed; neither held a
    filtered term);
  - windows of ±100 characters around every "no licence", "licence yet" and "package 13" in SPEC, each checked by
    `k4Holds` and the held-out-name scan before printing (one window withheld);
  - fixed-token line numbers (`Arrival scores best` at 2811; `GUIDE_FORMULA_FACTS` at 2199; `beats the model` at 2239
    and 3840).
- **`README.md`** (1,191 lines), through the withholding printer: lines 1–63; 494–557; 660, 671, 796, 1074, 1089, 1128
  and 1175; 1091–1191 (3 lines withheld); the last 420 characters of lines 5, 15, 20 and 55; the headings outside 64–493
  and 961–1009; line numbers of phrases outside those ranges; counts-only K4 and held-out-name checks over 558–960,
  669–827, 1010–1073 and 1–1191 (the printer reads the file whole in memory, protected ranges included, and withholds
  them).
- **`docs/offline.md`:** lines 1–41 and 198–228; the heading list. **`docs/accessibility.md`:** the heading list.
- **`docs/package-11-plan.md`:** the heading list (K4-checked); lines 365–372 and 487–495, cut to 90 characters, with
  held-out-name lines dropped; fixed-token line numbers (J20, J26, J29, `pathogen.rep.sars`); counts-only K4 checks over
  434–447, 628–729, 1350–1356, 1499–1507, 1764–1819 and the whole file (the planner reported 23 lines flagged; the
  check at `56679e3` flags 20, corrected by the finaliser from critic 2's M2 (c); none printed).
- **`docs/package-10-plan.md`:** lines 12–24, 1618–1622 and 1819–1842, through the strict printer (1 line withheld).
- **`docs/package-9-plan.md`:** line 219's first 160 characters.
- **`tools/protected.mjs`:** lines 1–140, 286–300 and 340–420 (its header, the known-file rule and the K4 locator code;
  a counts-only check found no K4 surface, five lines name the realism global); `node tools/protected.mjs --ranges`.
  **`test/fixtures/protected.json`:** its key structure and descriptive strings (names and selectors; no hash printed in
  full, no K4 text).
- **`tools/spec-check.mjs`,** through `node tools/protected.mjs --filter tools/spec-check.mjs`: lines 212–232, 293–300
  and 585–640 (three lines withheld by the held-out-name scan); fixed-token line numbers.
- **Other sources, through the filter or by fixed tokens:** `test/spec.test.mjs` (the lines without held-out names; one
  line not printed); `test/vendor.test.mjs:126-134`; `test/readiness.test.mjs` (12 lines requested, all withheld by the
  filter as a build output); `tools/vendor-fetch.mjs` (grep hits for `package.json`); `src/index.html` and `build.mjs`
  (grep for "licen"; `src/index.html:164` printed); `src/app.js` (grep for "licen" through `--filter src/app.js`:
  nothing printed); `src/exercise.js` (`USE` at 42); `test/exercise.test.mjs` (P10-9 at 1468–1469); `src/sim.js`
  (`stepLocal` at 2658; `PG_PRESETS` at 4595, 4625, 4690, 4696 and 5066–5067; `PRESETS` at 694 and 5066; lines 436–439
  through the filter; the line numbers of every `sars` or `mpox` token: 201, 449, 484–485, 4606, 4611 and 4618).
- **In-sample files, under the guard:** `tools/realism-p9-after.json` (top keys; 185 rows; the 13 zombie arrival and
  climate rows and the six `observe.*` rows with their displays; the engine block, `airEdges` 23,861, no runtime field);
  `tools/realism-p11-pathogen.json` (16 row ids with the first 90 characters of each display);
  `tools/p11-design-check.json` and `tools/official-p9.json` (top keys and row counts); `grep -c '"heldOut": true'` on
  all four (0 each).
- **Package and vendor records:** `vendor/manifest.json` (each file's package, version, role, licence, licence file,
  size, signature status and fetch date, and each d3 notice's text summary and SPDX id); `package.json`; four packages'
  version and licence from `package-lock.json`; `tools/regions/requirements.txt`; `tools/spec-cite-ledger.json`
  (per-file entry counts and the cited line numbers of `README.md` and `tools/spec-check.mjs`, in memory).
- **Module members, in memory:** `src/sim.js` and `src/official.js` loaded in a `vm` context for key counts only (`ZSim`
  25 members, `CONSTANTS` 90, `PARAM_META` 14, `DEFAULT_PARAMS` 25, `PRESETS` 4, `VERSION` "5"; `PATHOGEN`'s 15 members,
  its `CONSTANTS` 12, `PARAM_META` 15, `DEFAULT_PARAMS` 37; `ZOfficial.CONSTANTS` 19).
- **Git metadata:** `git log --oneline -5`; the branch list; `git status --short` (clean); the tags with their commits
  and dates; the commit count (78) and author names; `git log --format='%h %ad %s'` for the three plan files and
  `docs/package-9-plan.md` (subjects only); `git diff --stat 58cacb7 56679e3` for three plan files (empty);
  `git show --stat` of `56679e3`, `0da78fd` and `37ea7c0` filtered to the reference files' names and the totals;
  `git ls-files` (names only, the held-out files' names among them).

**Checks of this draft before handing it on** (counts only): no line holds a K4 surface (`k4Holds`), a line of a
protected range ± 10 (`protectedTexts`) or an assignment of `window.ZDATA` or `window.ZREALISM`; every mention of French
or Arabic concerns the user's decision, the change table or France as a setting of a source (Salje 2020).

**What I wrote:** this file only (`/Users/stratos/Documents/package-13-plan-v2-draft.md`), assembled from parts in the
scratch folder `scratchpad/p13v2/`, where the withholding printer (`wp.mjs`) and the folded copies of A35 and A36 were
kept and are removed after writing. Nothing in the repository; no git write; no `npm test`, smoke or build; no recursive
grep; no web read.

### 12.2 Held-out-adjacent reads of this revision (for the planning exposure entry, dated 2026-10-22)
- **A K4 print (an exposure under package 12's §10.2 rule; no held-out value, reference date or result).** A35's step-9
  paragraph (`SPEC.md:3693`), read in full from the folded copy before the withholding printer was built, holds a
  36-character run of one of `ZTerms.PATHOGEN`'s close-contact sentences (a K4 surface of the mpox-like preset); a later
  counts-only check located it by position and length only (columns 2626–2661, a run that `src/terms.js` holds and the
  shown presets do not). Everything read after that went through the printer or a counts-only check first.
- **A procedural breach (no text printed).** One `grep -n -o -F 'GUIDE_FORMULA_FACTS' SPEC.md src/app.js`, not through
  `node tools/protected.mjs --filter src/app.js`, printed three line numbers of `src/app.js` (7163, 7171, 7174), outside
  every protected range ± 10 (7337–7506, 7757–7777, 7884–7911); its output was cut to file and line, so no token or text
  of `src/app.js` was printed.
- **SPEC A35 in full:** the held-out protocol and its records (H1–H11, EF-18, the interlock, the wrapper's frozen text,
  entry 47, the README subsection's operational readings, the exposures of step 9 and the final review), the SARS-like
  and mpox-like presets' natural-history values and sources, and the in-sample predictions-against-results table. No
  held-out value.
- **SPEC A36 in full:** package 12's exposure records (the protected-line and K4 prints, the tool reads of held-out
  files, the G4 print of README line 493's opening, described, not quoted). No held-out value.
- **`docs/package-12-plan.md`:** K4, §4.6 and §4.7 (the held-out preset surfaces and the protected ranges, by name),
  §12's records of its own planning exposures. No held-out value; no K4 text (checked).
- **README:** line 523's first 600 characters (it names the held-out references' sources and licences, as SPEC §4.3
  does; no data); the in-memory whole-file reads of the withholding printer (lines 64–493 and 961–1009 read in memory
  and withheld, never printed).
- **`docs/package-11-plan.md`:** counts-only K4 checks (20 lines flagged by `k4Holds` at `56679e3`, none printed; the
  planner's draft said 23, corrected by the finaliser); headings, which
  name §5.7–§5.9's held-out protocol and expectations.
- **In memory:** `src/sim.js` and `src/terms.js` read whole by `k4Texts` for every check and by the `vm` key count (the
  K4 texts in memory, never printed); the K4 runs' booleans (whether a flagged run also occurs in the shown presets'
  texts or in `src/terms.js`); `src/app.js` read whole by `tools/protected.mjs` itself, for `--ranges` and for one
  counts-only check of this draft with `locateProtected` and `protectedTexts` (178 protected texts; only the range
  numbers and counts printed).
- **Line numbers only:** the `sars` and `mpox` tokens of `src/sim.js`; the K4-flagged lines of README (830, 832, 1024,
  1058), of SPEC and of the package 11 plan.
- **`tools/heldout-guard.mjs`:** fixed-token line numbers (`realism-v5.json` at 54; `HELD_OUT_PATHS` and
  `HELD_OUT_FLAG`); one attempt to print its lines 50–56 through the filter was refused (not a known file) and printed
  nothing.
- **Git:** the two held-out references' names and line counts in `git show --stat` (14 lines added to each by `56679e3`,
  package 12's acceptance entry); `git ls-files` names.
- **Not opened at all:** `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, `tools/heldout-ladder.json`, any `tools/realism-v*.json`, `SPEC-HISTORY.md`, `dist/*`,
  `src/app.js` (never read; one unfiltered line-number grep, above), `data/pathogens.json`, README lines 64–493 and
  961–1009 (in memory only), `window.ZREALISM` (never printed), and nothing else in the session's scratch folder (it was
  neither listed nor opened, outside `scratchpad/p13v2/`).

### 12.3 The first draft's planner (2026-10-16; the first draft's §12.1)
**What I read** (all read-only):
- **The task text,** with both mappers' reports, as relayed.
- **`docs/package-10-plan.md`:** lines 1–700 and 1546–1850 (the structure followed here; decisions, scope, the
  intended-use statement, spec and README handling, the ledger, builders, acceptance and known limits). Not read: §9.2,
  §9.4 or §10.
- **`docs/package-11-plan.md`** (at `58cacb7`): headings; lines 1–69, 346–380, 425–450, 487–626, 626–654, 777–826,
  1153–1172, 1225–1372 and 1499–1830.
- **`/Users/stratos/Documents/package-12-plan-draft.md`:** headings; lines 1–60, 192–250, 431–442, 664–716, 784–800,
  1396–1478, 1526–1702 and 1805–1861.
- **`SPEC.md`:**
  - headings;
  - §0.1–§1.2, §2.3 (start), §2.12, §2.13's evidence-table rows (cut to 330 characters), §4.2–§4.4, §5.8, §7.4 (start),
    §7.5 and §7.8;
  - A1–A7, and A34's start;
  - B.1 items 1–20, cut to 260 characters.
- **`README.md`:** lines 1–63, 494–560 and 663–820, and the heading lines from 494 on, through an `awk` filter that
  excludes 64–493.
- **`tools/spec-check.mjs`:** lines 200–232, 355–400 and 570–590, and a `grep -n` of item anchors.
- **Smaller reads:**
  - `package.json`;
  - `git log --oneline -5`; `git branch`;
  - the tag list (filtered);
  - single-file `grep -n -o` of `src/exercise.js` (the `USE` token, line 32) and of `test/exercise.test.mjs` (P10-9 at
    1461–1462);
  - a `grep -n` for `package.json` in `build.mjs`, `test/*.mjs` and `tools/spec-check.mjs`;
  - `docs/package-9-plan.md`: one `grep -n` for "D10".

**What I wrote:** this file only, in `scratchpad/p13/`. Nothing in the repository; no git write; no `npm test`, smoke or
build; no recursive grep; no web read.

### 12.4 The first draft's held-out-adjacent reads (planner; all read-only; the first draft's §12.2)
- **SPEC §7.5**, which SPEC §0.1 says is never an exposure:
  - the held-out rule; the guard's patterns;
  - the reference schemas and extraction rules, by structure only. Their details are in SPEC §7.5 and are not
    repeated here: the counts and country codes this record first listed were replaced by this pointer (the finaliser
    of 2026-10-22, critic 2's S6);
  - the fixed origins and months.

  No date and no score.
- **SPEC §5.8 item 8:** the held-out sentence rules, with no values. **A6, A7:** with no held-out values (A7's in-sample
  prototype ρ: COVID 0.790, H1N1 0.731). **B.1 #19's first 260 characters,** which mention WHO's mpox dating with no
  value.
- **`docs/package-11-plan.md`:**
  - J17, J18 and J32's answers, which name the mpox-like at-risk share 0.013 and θ 0.53;
  - §2.1 rule 2's fixed SARS-like R0 2.9 and mpox-like θ 0.53;
  - §2.6's barred-source list;
  - §5.6's `pathogen.rep.sars` prediction (under-reports about 1.5–3×);
  - H1–H11; the held-out dependency set; §5.8–§5.9's measurement procedure and pre-registered expectations;
  - §6.9's held-out surfaces;
  - §12's limits, which name the SARS-like and mpox-like assumptions, ε 1.79, the at-risk 1.3%, and the WHO clearing
    rule
    of about 20 days for SARS and 42 for mpox.

  These are natural-history and procedure, not arrival-order results.
- **Package 12 draft:** K12 and K13 (the realism section and the held-out preset surfaces); §5.14 (protected ranges);
  §5.13's mention of SARS-free WHO glossary sources.
- **`tools/spec-check.mjs:570-590`:** item 15's code, which reads `REALISM_FILE` and v6 by function name. Neither was
  run
  or opened.
- **The tag annotation list,** printed through a filter dropping held-out terms. All eight tags printed, so nothing was
  hidden from view and nothing held-out appeared.
- **Not opened at all:**
  - `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/owid-mpox*`;
  - `tools/heldout-refs.mjs`, `tools/heldout-ladder.json`, `tools/realism-v*.json`;
  - `SPEC-HISTORY.md`, `dist/*`, `src/app.js`, `data/pathogens.json`;
  - README lines 64–493.

### 12.5 The first planning run's other agents (as they reported; the first draft's §12.3)
- **The model and evidence mapper:**
  - **SPEC §7.5 and the held-out paragraphs** of §0.3, A6, A7, A20, A32 and A34.
  - **The `src/sim.js` header,** lines 1–440, including its held-out-handling mentions.
  - **Listings and git metadata:**
    - directory listings of `data/reference` and `data/raw` (names, sizes and mtimes only);
    - `git log --oneline` for the two held-out references and `data/pathogens.json`;
    - `git show --stat 58cacb7`;
    - an in-memory scan of commit bodies that printed only ids and counts (21 commits; `58cacb7` with numbers).
  - **`data/pathogens.json`:**
    - its structure and metadata;
    - the `unverified` list, which printed the SARS-like IFR 0.17;
    - `grep -c '"heldOut": true'` counts on it (2) and on five guard-safe files (0 each).
  - **In-sample files:** `tools/realism-p9-after.json` (options, engine, and the COVID-19, H1N1 and climate rows).
  - **`tools/heldout-guard.mjs`:** its pattern lines.
  - **`docs/package-11-plan.md`:** §1.1–§1.4, §2.1, §2.3–§2.8, §5.1, §5.5–§5.9, §6.4, §6.9, §8.2, §12, and J20, J25, J26
    and J29.
  - **The package 12 draft:** §5.10, §5.11 and §5.14.
  - **`README.md`:** lines 1–63 and 494–820. It saved lines 601–820 to `scratchpad/p13/mapper/readme-601-820.txt`.
- **The licences and documents mapper:**
  - **Held-out files:** none opened. Licences were taken from SPEC §0.3 and §4.3. `git ls-files` printed the two
    held-out
    references' file names.
  - **`README.md`:** lines 1–63 and 494–551, with headings through a filter that excludes 64–493.
  - **`data/pathogens.json`:**
    - `about`, `rules` and `heldOutNote`;
    - the first ~800 characters of `reads`: a logged Europe PMC abstract read of Fraser et al. 2004, SARS-adjacent;
    - the `unverified` list, with the SARS-like IFR 0.17;
    - the COVID-19 preset's provenance;
    - the list of 29 citations, which includes the SARS-like and mpox-like sources by name.
  - **Web searches:** one on OWID mpox licensing (search summaries only; mpox-adjacent), and one on IHR article 6 (whose
    summary listed SARS among the always-notifiable diseases; trivially SARS-adjacent).
  - **In-sample references:** the key names and the source, licence and url fields of the four in-sample reference
    files.
  - **`src/app.js`:**
    - line numbers of grep matches only, for realism, heldout, held-out, About the data, Natural Earth and GeoNames;
    - function-header lines 6560–6700 (`guideHTML` starts at 6571, `buildGuide` at 6700);
    - the data credits at 6672–6679 were not printed.
  - **`src/index.html`'s "About the data":** printed with lines containing "held" filtered out.
  - **The plans:**
    - `docs/package-11-plan.md` lines 1295–1305, 1549–1572 and 1768–1775, and grep hits naming Lipsitch 2003, Donnelly
      2003 and Leung 2004 as sources;
    - `docs/package-10-plan.md` line 1897 (B.1 item 19 "mentions WHO's mpox dating").
  - **git log:** commit subjects through a filter dropping held, sars or mpox (1 subject suppressed, unseen).
  - **`tools/spec-check.mjs`:** lines 195–240 and 365–400.

### 12.6 The first draft's critics and finaliser (as they reported; dated 2026-10-16; the first draft's §12.4)
- **Critic 1 (validation, review and training):**
  - this plan in full, including §12.2–§12.3's held-out-adjacent planning content (natural history and procedure; no
    held-out arrival-order value or verdict);
  - `SPEC.md`'s heading list (`grep '^#'`), which includes the headings of §0.3, §7.5 and A6 only;
  - `SPEC.md` §2.12–§2.13 (each line cut to 600 characters). The §2.13 evidence table includes a SARS 2003 reporting row
    with Beijing's reported counts: SARS-adjacent reporting history, not arrival order;
  - `SPEC.md` §7.4, printed through a filter that dropped every line containing held, sars or mpox (6 lines suppressed
    unseen; only the count printed);
  - `tools/realism-p9-after.json` under the guard (held-out flag count 0): the top-level key names, the row count
    (185), the `covid.*` and `h1n1.*` row ids, and the engine and options objects (`options.heldout` false; engine
    hashes; `airEdges` 23861). No held-out row exists in the file. A second guarded read of the arrival rows' display
    strings was denied by the permission classifier and did not run; the critic did not work around it;
  - `tools/official-p9.json`: the held-out flag count only (0);
  - `tools/heldout-guard.mjs`: `grep -n` lines matching pathogen, allow, except or heldOut (header comments,
    `HELD_OUT_PATHS`, `HELD_OUT_FLAG`);
  - `tools/zdata.mjs` and `src/exercise.js`: a single-file grep for "pathogen" (no matches);
  - web searches, summaries only: WHO GHO and WDI UHC licensing, the CIA World Factbook's end, TRACE, STRESS, the SPAR
    capacities, the 2024 IHR amendments. None touched IHR Annex 2 or a barred SARS or mpox paper.
- **Critic 2 (held-out discipline, licences and process):**
  - this plan in full, including §12.2–§12.3 (the summary of SPEC §7.5's reference schemas and the preset values; no
    arrival dates and no scores);
  - `docs/package-11-plan.md` lines 1288–1320 (H9–H11 and the held-out dependency set), 555–560 and 1358–1366, and a
    single-file grep for `pathogens.json`, `realism-p11-pathogen`, `p11-design-check` and `rep.sars`, which showed line
    1266's `pathogen.rep.sars` prediction (procedure and prediction only, no results);
  - `ls tools`: file names only, including the held-out results files' names; none opened;
  - the held-out flag counts of `tools/realism-p9-after.json` and `tools/official-p9.json` (0 each), then the row ids
    of `tools/realism-p9-after.json` (ids only, no values; they include `regions.holdout` and
    `regions.holdoutDetail`);
  - `tools/spec-check.mjs` lines 566–592 (item 15's code, which reads `realismFile()` and `realism-v6.json` by name; not
    run);
  - `test/build.test.mjs`: grep lines only (`REALISM_FILE` = `tools/realism-v8.json`, and the ZREALISM assertions; no
    values);
  - `README.md` at `58cacb7`, not adjacent: the headings outside lines 64–493, the boundary lines 62, 63, 494 and 495,
    lines 1–20, 505–512 and 544–551, and the line number of "authoritative" found by a search restricted to outside the
    protected range. No line of 64–493 was printed;
  - `src/exercise.js` line 32 and a single-file grep for rehearsal and findScenario (not adjacent);
  - web: the ODbL 1.0 and CC BY 4.0 legal codes; a general search on WHO's data licence (not mpox-specific); the CIA
    World Factbook's closure; the 2024 IHR amendments (WHA77.17). No SARS 2003 or mpox 2022 data was read.
- **The finaliser (this run):**
  - this plan in full, including §12.2–§12.3;
  - `tools/realism-p9-after.json` (in-sample): the held-out flag count (0), then a single-file grep that printed only
    the row ids matching observe, holdout, PerSeed, basePax or baseDist (14 ids: the six `observe.covid*` and
    `observe.h1n1*` ids, `covid.` and `h1n1.` `rhoPerSeed`, `basePax` and `baseDist`, `regions.holdout`,
    `regions.holdoutDetail`). No value was printed;
  - `README.md` at `58cacb7` through `git show`, with an `awk` filter limited to lines 1–63 that printed only lines
    holding "authoritative" or a level-2 heading (lines 5, 7 and 17): not adjacent;
  - `git rev-parse --short HEAD` (`58cacb7`);
  - no web read.
  - An earlier finaliser run, interrupted before this one resumed, had already applied part of the amendments (the
    status line, "Words used throughout", L2, L4, L5, L8 and L9). Its reads were not reported to this run; the
    orchestrator adds them to the planning entry from that run's report, if one exists.
- **Not opened by any critic or the finaliser:** `data/reference/sars-2003*`, `data/reference/mpox-2022*`,
  `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`, `tools/heldout-ladder.json`, `tools/realism-v*.json`,
  `SPEC-HISTORY.md`, `dist/*`, `src/app.js`, `data/pathogens.json`, and README lines 64–493 (critic 1 did not open the
  README at all). Critic 2 and the finaliser also did not open the mapper's `readme-601-820.txt`. No repository write,
  no git write, no `npm test`, smoke or build.

### 12.7 The first draft's review (2026-10-16; the first draft's §13, kept as history)

Its "Status" paragraph is left out (it described the first draft). Its finding ids and section numbers are the first
draft's; where each amendment stands in this revision is in §0.2 and the sections themselves.

**Critics.** Two critics read the proposal: critic 1 (validation, the review and training) and critic 2 (held-out
discipline, licences and process). Both returned **"sound with amendments"**: 14 MUSTs (10 and 4), with the two
critics' first MUSTs the same finding, and 27 SHOULDs (15 and 12). The finaliser applied **every MUST and every
SHOULD**. None was shown wrong; where a fix had to be chosen, the conservative one was taken and is noted below. An
earlier finaliser run, interrupted, had already applied part of them (the status line, "Words used throughout", L2, L4,
L5, L8, L9); this run checked those against the critics' text, kept them, and applied the rest.

**The finaliser's own checks** (§12.4): the six `observe.*` row ids that critic 1's M4 names exist in
`tools/realism-p9-after.json` (ids only), as do `rhoPerSeed`, `basePax`, `baseDist`, `regions.holdout` and
`regions.holdoutDetail`; and README line 5 at `58cacb7` holds "`SPEC.md` is the authoritative design document." (critic
2's S8).

**The MUSTs and where they were applied:**

| Id | Finding | Applied in |
|---|---|---|
| C1 M1 = C2 M1 | R-TR's walk-through of `dist/preview.html` contradicts "no held-out file is opened" | Conservative fix: the walk-through is dropped. "Words used throughout"; G-held-out; §3.1 (R-TR reviews on paper: the guide, the handouts printed from their own file, README 663–820, F's rehearsal output); §9 (headless browser, step 8); §10.1 item 7; B.2 human pilot (§11.2) |
| C1 M2 | "32 of 34 targets pass" presented as validation | §2's §9.3: a target-classification table, one Eddy class per targeted row, pass count per class; only `covid.*` and `h1n1.*` (and, if W so classes it with a reason, `climate.*`) compare with outside data; §10.1 item 6 |
| C1 M3 | Eddy's distinctions in full | L8; §2's §0 (verification, face validity, dependent and independent external validation; predictive validation and cross validity not done; literature anchors moved to "How the inputs were set"); §9.3, §9.5, §9.7 |
| C1 M4 | Disclose that true arrival is compared with the first reported case, a choice made on in-sample scores | §2's §9.3: SPEC §7.4's sentence quoted; `observe.covid` and `observe.h1n1` with their detection and announcement sub-rows beside `covid.rho` and `h1n1.rho`; B.1 (§11.1) |
| C1 M5 | Wrong statistics in L11's B.1 #19 rewrite and §9.3 | L11 (the critic's wording; no paired comparison in-sample; neither shown to beat the other), with critic 2's S3 (COVID clause only, located and printed through a filter); §9.3 quotes H1N1's baselines too; S re-reads all values under the guard |
| C1 M6 | The held-out set has been re-used; "pre-registered" overstated | "Words used throughout" (pre-registered qualified); L9; §2's §0 and §9.5 ("measured once per data freeze", N counted from SPEC §0.3 and the A-records); CHANGELOG entries; B.1 |
| C1 M7 | Reviewers' blindness to held-out results is a limit on the review | L9; §2's §9.5 and §11; §3.3's header names the package that last reviewed the protected text; B.1 |
| C1 M8 | R-M's "independent" brief against the "not independent" label | L12 and §3.1 (an outside modeller's perspective); §3.3's header and §2's §11 (same AI system, shared blind spots); the request's wording annotated in the preamble |
| C1 M9 | Honest parameter classes | L8; §2's §3.5 (five classes; design means no recorded calibration; v1–v3 informal tuning; the observer's share and power constants and ramps bracketed, not estimated); §4 and Appendix B (R-E internal); D13-7 |
| C1 M10 | Outcome bias in the facilitator guide | L13; §2's §6; §5.1 item 10 (an outcome-bias box; judged on process; the art. 43 row), item 12; H7; B.1 |
| C2 M2 | Sources that are themselves held-out data | "Words used throughout" ("Held-out sources (web)"); §2's rules for W; L19; §3.1 (every brief); R-C and R-H; §3.2 (R-H screens every report before pasting); §10.2 stops; G-held-out |
| C2 M3 | The README's package 13 text is never scanned or reviewed | "Package 13 texts"; L18; §7.2; §8.1 (the README slice, read in memory, never touching protected ranges); §9 step 7 (R-H and R-LX review the README section and A37 before G4); §10.1 item 7 |
| C2 M4 | ODbL obligations dismissed | L4, L5; §4.2 (scope map carve-outs); §4.4 rewritten (both notices verbatim and unconditional; the §4.6 offer on public use; DbCL checked by R-LX); §4.3 airports row; §10.1 item 8; B.1, B.2 |

**The SHOULDs and where they were applied:**
- **Critic 1:** S1 (`rhoPerSeed`; the bootstrap's scope; censoring) §9.3. S2 (`pathogen.rep.sars` not independent of the
  observer's anchors) §2's §4 and §9.5, B.1. S3 (structural assumptions; R0) §2's §3.1 and §7, §10, B.1. S4 (the
  literature table's estimands, settings, intervals, mappings and K/M rows; A35's unverified list verbatim; values not
  re-verifiable) §2's §7. S5 (runtime versions; nothing re-run; held-out commands marked) §2's §8 and Appendix D, B.1.
  S6 (equal prominence; R-M's balance check) §2's §0 and rules for W, §3.1. S7 (the guard may refuse the pathogen
  rehearsal) §5.3, §10.2. S8 (= C2 S1, the suppression limited) L18, §7.1, §8.1. S9 (= C2 S10, the agenda) L13, §5.1
  items 3, 7 and 8: a 6-week sample, one week per turn, the 150-minute agenda ending with End now after turn 5, every
  core inject in weeks 1–5, 10 minutes of contingency in both agendas (the arithmetic allows 10, the low end of the
  critic's 10–15), and an interpretation note. S10 (Country-cell sensitivity; govIndex audit first in B.2) §5.1 item 3,
  §5.3, §11.1, §11.2. S11 (SPAR and JEE mapping; arts 3 and 4; amendments by State; optional Annex 2 exercise, logged)
  L19, §5.1 items 2 and 10, §5.4. S12 (MSEL-style tables; the zombie framing note) L13, §5.1 items 3 and 8, §5.2,
  §5.4. S13 (UHC channel; world-atlas ISC; ODbL notices; the narrowed government-use sentence; the Factbook's end) §4.2,
  §4.3, §4.4, §4.5. S14 (TRACE, STRESS-ABS; why EPIFORGE) L8, Appendices A and C. S15 (an external review brief) L12,
  §3.3, §11.2.
- **Critic 2:** S1 (synthetic-only tests of item 15's extension; suppression only inside D13-4-verified quotations)
  §8.1. S2 (L11 corrections, an A37 stub and `DECISION_RECORDS` at step 2) §7.1, §9 step 2. S3 (B.1 #19: COVID clause
  only) L11, §10.2. S4 (the measurement count; `regions.holdout` as a within-data hold-out) §2's §0, §9.3, §9.5. S5
  (five
  new stops) §10.2. S6 (complete exposure entries; "nothing is written to `dist/`"; the planning date and package 11's
  record) status line, §1.2, §8.3, §9 steps 0 and 8, §12.4. S7 (licence-notice corrections (a)–(f)) L4, L11, §4.2–§4.5,
  §7.1 (A37), §7.2, §11. S8 (README line 5; App D only from lines 17–63 and SPEC §7) §2's §8, §7.2. S9 (one filter for
  subjects and tag annotations, with "out-of-sample" and three-decimal numbers) L17, §6.2. S11 (proposals; the
  visibility check; no pull request) L2, L20, §9 step 0, §10.1 item 10, §10.2. S12 (D13-9's bibliography allow-list;
  D13-8's `in-world` class) §5.2, §8.2.

**Recorded as [V] for R-C or R-LX, not settled by the finaliser:** which States the 2024 IHR amendments bind only from
19 September 2026 (critic 1's date), and which rejected them or entered reservations; art. 4's National IHR Authority;
the SPAR second edition's code; the
CDC 2011 campaign; the exact ODbL notice forms and OpenFlights' DbCL.

**The §0 recommendations are unchanged:** L1 (a); L2 (a), flagged; L3 (a), flagged; L4 (a), flagged; L5 (a); L6 (a);
L7 (a); L8 (a); L9 (a); L10 (a); L11 (a); L12 (a); L13 (a); L14 (a); L15 (a); L16 (a), flagged; L17 (a); L18 (a);
L19 (a); L20 (a). The amendments sharpen what each (a) delivers; none changes a choice.

---

## 13. Review

**Status.** Reviewed on 2026-10-22 by two critics and finalised by the finaliser (all Claude agents, under the user's
delegation; not the user's review). The finaliser applied every MUST and every SHOULD to this file, the only file it
edited; none was shown wrong. Where a fix had to be chosen, the conservative one was taken and is noted below. Rows
55–77 of §0.2 record each change, old → new. Nothing in the repository was changed, and there was no git write.

**Critics.** Critic 1 (validation, review and training) and critic 2 (held-out discipline, licences and process) both
returned **"sound with amendments"**: 7 MUSTs (3 and 4) and 23 SHOULDs (11 and 12).

**The finaliser's own checks** (at `56679e3`, by fixed tokens, counts, the strict printer or the guard; §13's reads
below). Each finding was checked against the repository before it was applied, and each held:
- C2 M1: `tools/spec-check.mjs:382-407` (item 5) matches `/ODbL/` in the data files' fields against §4.3's text;
  "ODbL" stands in §4.3 only at `SPEC.md:1874` and `:1886`; `data/borders.json` holds it (1 line), the other five data
  files read do not.
- C2 M2: "Git history" stands at `docs/package-12-plan.md:1283` (in its §4.7) and `:2093`, nowhere in SPEC; "until
  package 13 revisits them" at `SPEC.md:3739` only; K4's own "until package 13 revisits the surfaces" at
  `docs/package-12-plan.md:158`; `k4Holds` flags 25 SPEC lines, 4 README lines and 20 package 11 plan lines, as critic 2
  listed them, and none in this plan.
- C2 M3: spec-check items 3 and 15 call `realismFile()`, item 5 reads every `data/*.json`, items 7, 14 and 17 call
  `gitShow` on the pre-consolidation commit, items 7, 8 and 17 read `SPEC-HISTORY.md`, items 8 and 16 read every
  `tools/*.mjs`; the ledger holds 9 entries in `tools/heldout-refs.mjs`, 3 in `tools/heldout-guard.mjs` and none in
  `SPEC.md`; `tools/spec-check.mjs` already has a main guard (`:680`) and exports its helpers.
- C1 M1: `SPEC.md:1090` (K2's 0.8465 against 0.8437 and 0.5838 against 0.5828; "IHR, IFR and OD too"), `:3459` (the
  predictions table covers the COVID-19-like, H1N1-like and synthetic diseases only), `:3711` (final-review defect
  (1)), B.1 item 63 at `:3890`, README:1032; the design check's six runs are all COVID-19-like or H1N1-like.
- C1 M2: A35 at `SPEC.md:3701` (load 2.6–11.5, "not a quiet machine"), `:3703` (P11-perf moved), `:3704` (+78.6 s,
  the reverted optimisation, about 1.8 times); A36 at `:3806` and B.1 item 114 at `:3944` (5.702–6.403 s; 5.865–5.950 s
  at acceptance); B.1 item 87 at `:3914`, B.2 item 48 at `:3995`.
- C1 M3 and S2: under the guard, `pathogen.rep.h1n1Us` about 2.02–2.08 against Reed 2009's 79 (47–148);
  `pathogen.rep.h1n1Deaths` about 2.5× against about 10–15×; `pathogen.h1n1.timing` "map -53.4 d · span ratio 0.31 …";
  `covid.rhoPerSeed` "0.7 ± 0.027", `h1n1.rhoPerSeed` "0.601 ± 0.043", `covid.basePax` "0.772 [0.712–0.817]",
  `h1n1.basePax` "0.652 [0.555–0.725]".
- C1 S3, S4, S5, S8, S9, S11; C2 S4, S10, S11: `docs/package-11-plan.md:1262` and `:817`; `SPEC.md:3445` (the two
  unverified values); README:720–722 and README:694 ("up to 4 weeks in one turn"); `pathogen.covid.originSkill`'s
  wrong origins 0.74–0.791 and `pathogen.h1n1.originSkill`'s +0.146; `SPEC.md:3492` (39.6%, and 58.4% with
  `fear: false`); the pathogen-only hidden hooks `fear` and `model` (in memory, key names only); `src/sim.js:465` holds
  "15.3% · 0.35%"; `SPEC.md:3709` (the README rewrite's "in the role of an epidemic modeller"); `SPEC.md:2239` (the
  page's sentence); `SPEC.md:41-48` (the frozen engines); `data/airports.json` 383 rows, 24 with `src`, 16 of them
  estimates, 359 without; the seven project records are tracked; B.1 item 46's "News this week" (`:3870`), B.2 item
  56 (`:4006`), A36's printer rule (`:3815`).

**The MUSTs and where they were applied:**

| Id | Finding | Applied in |
|---|---|---|
| C1 M1 | Name the SARS-like overshoot; the held-out presets have no verification rows | §2's §3.1 (severity acts on transmission), §7 (the K2 figures; the overshoot; the cells "none run (held-out preset; package 12's K4)", disambiguating package 12's K4 from package 11's row K4), §9.1, §9.2, §9.5's qualifications, §9.8; §0's limit 10 and §10; §11.1; CHANGELOG v13 (§6.2); §0.2 rows 62, 64, 65 |
| C1 M2 | Disclose the missed time budgets of packages 11 and 12 | §2's §9.8 (P11-perf's move, +78.6 s, the machine that was not quiet, readiness 5.70–6.40 s); CHANGELOG v13 and v14 (§6.2); §10.1 item 2 (the readiness miss predates package 13 and is not re-judged); §0.2 rows 59, 65, 74 |
| C1 M3 | State how unrealistic the reporting is in the H1N1-like variant | Conservative fix, both options: L13 and §5.1 items 3 and 8 (b) recommend COVID-19-like and put a box beside the H1N1-like variant (about 2× infections, 2.5× deaths, compressed spread); §5.1 item 12; §2's §4 (quantified; not disease-specific) and §0's limit 9; §11.1; §0.2 rows 58, 62, 63 |
| C2 M1 | The SPEC rewording would break spec-check item 5; the OpenFlights sentence over-claims | L11 ("ODbL" kept in both SPEC lines and README:523; "it cannot be shown from the repository that none derives from OpenFlights (ODbL)"); §7.1's §4.3 row and "Unaffected" list corrected; §0.2 rows 57, 71 |
| C2 M2 | Wrong citations and counts | L17 and §6.2 cite package 12's plan §4.7 (`:1283`); "Words used throughout" quotes K4 (`:158`) and A36 (`SPEC.md:3739`) correctly and gives the counted K4 lists (25, 4, 20) with S's K4-bearing edits by script or printer; §7.1's §1.1 row; §12.1–§12.2 corrected (20, not 23); §0.2 rows 55, 59, 76 |
| C2 M3 | Held-out reads by tools, not logged | "Words used throughout" (`heldOutReads`: tools' reads count); §3.1's briefs; §7.3 (the re-point's and dry run's reads); §8.2 ("Inside `npm test`"); §8.3 (every tool read, item by item); §9's logging rule; §10.1 item 7; A37's row (§7.1); §0.2 rows 56, 71, 72 |
| C2 M4 | Order at the end of the package | §9 step 8 (final review, fixes, acceptance runs, A37's acceptance paragraph, spec-check with item 15 and D13-13 on SPEC, R-H's sign-off, then the exposure entry); §3.1's final reviewer; §7.1's A37 row; §10.1 item 3; §0.2 row 73 |

**The SHOULDs and where they were applied:**
- **Critic 1:** S1 (the held-out validation "intended as independent in Eddy's sense", qualified) §2's §0, §9.5 and
  §11, §11.1. S2 (single runs below the airport-size baseline) §2's §0, §9.3 and §10 (limit 3), §5.1 item 12, §11.1.
  S3 (the circular reporting checks classed as consistency checks; the wide range) §2's §4 and §9.3. S4 (the two
  unverified values named, "[unverified]", what each feeds; R-E and R-E2 labelled) §2's §7 and Appendix B. S5 (a
  question and a "Cell" column for every IHR row; the travel-posture and declaration note) §5.1 item 10. S6 (the page
  never seen) §2's §11, §3.1, §3.3, §5.1 item 1, §7.2's README section, §11.1. S7 (five review phrases banned;
  "separately") §3.2, §8.2 (D13-9), §9 step 3. S8 (no prototype figure; `originSkill`'s displays; H1N1's origin
  matters) §2's §9.4. S9 ((a) confirm with Rehearse in the session's browser; (b) a third agenda: three turns of two
  weeks, 25 or 30 minutes each, within the critic's 3–4 turns of 25–30 minutes, with "News this week" noted) L13,
  §5.1 items 7 and 8, §5.3. S10 (the abstract qualified) §6.1. S11 (`fear` and `model` classified; `fear` explains
  `pathogen.nh.h1n1Attack`; the DC-2 erratum) L11, §2's §9.3, §9.8 and Appendix B, §8.2 (D13-7), §11.1.
- **Critic 2:** S1 (A36's printer rule as the default, the narrow printer by a stated exception for W, R-M and R-C)
  "Words used throughout", "Not asked", §3.1, §9. S2 (B.2 item 56's guidance for the handouts; the item left open)
  §5.2, §11.2. S3 ("§" means SPEC only; licence clauses in words; item 8's rule and stop widened; the write-up's
  appendices named by subject in the README and tests, since "the methods write-up's Appendix B" would still resolve
  silently to SPEC's) §2's rules for W, §4.2, §7.1, §8.2 (D13-5), §10.2. S4 (the page's sentence over-reads) L11, §2's
  §9.3, §11.1, §11.2. S5 (D13-11 and D13-2 in the fixture-refresh rule) §8.2. S6 (§12.4's schema details replaced by a
  pointer, now rather than at the plan commit) §12.4. S7 (own scratch subfolders; no root; earlier extracts unopened)
  "Words used throughout", "Not asked", §3.1, §5.3, §9, §10.1 item 9. S8 ((a) no push when the check cannot run; (b)
  the exposed agent taken off held-out texts; (c) scratch leftovers unopened) L20, §10.2. S9 (an exported pure matcher
  below line 226; the real-tree pass; the empty slice before step 5) §7.1, §8.1. S10 ((a) 8 + 16 + 359; (b) a scope-map
  row for the project's records and configuration, proposed as MIT for R-LX to confirm; (c) `git ls-files data`)
  §4.2, §4.3, §8.2 (D13-12). S11 (the changelog header from SPEC §0.3) §6.2. S12 (study settings allowed; reads of the
  write-up's section 7 logged) §2's rules for W.

**The §0 recommendations are unchanged:** L1 (a); L2 (a), **flagged** (MIT); L3 (a), **flagged** (the copyright
line); L4 (a), **flagged** (CC BY 4.0 for documents and own data); L5 (a); L6 (a); L7 (a); L8 (a); L9 (a); L10 (a);
L11 (a), amended (ODbL kept; the page's sentence recorded, not called right); L12 (a); L13 (a), amended (COVID-19-like
recommended for the variant; a third agenda); L14 (a), English only, which follows the user's own decision of
2026-10-18 and is not a delegated choice; L15 (a); L16 (a), **flagged** (the abstract qualified); L17 (a); L18 (a)
(spec-check stays at 17 items; D13-1 to D13-13 amended); L19 (a); L20 (a), amended (no push when the visibility check
cannot run). The amendments sharpen what each (a) delivers; none changes a choice.

**Held-out-adjacent reads of this review** (for the planning exposure entry, dated 2026-10-22; as each agent reported,
with SPEC §7.5's reference-schema details, the SARS 2003 reporting counts and any country list replaced by pointers,
by critic 2's S6 rule):
- **Critic 1:** no held-out file opened (none of `data/reference/sars-2003*`, `data/reference/mpox-2022*`,
  `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`, any `tools/realism-v<N>.json` with N ≥ 5,
  `tools/realism-v4-full.json`, `tools/heldout-ladder.json`, `SPEC-HISTORY.md` or `dist/*`); `src/app.js` never opened or grepped; `window.ZREALISM`
  never printed (its printer and the filter withheld lines naming it). Its withholding printer (`wp.mjs`, at the
  scratchpad root) withheld README 64–493 and 961–1009, `k4Holds` lines and realism-global lines, with the K4 texts in
  memory. Through it: SPEC A35 (3423–3728; 1 line withheld), which printed the SARS-like natural-history values (among
  them the unverified deaths per infection and an abstract's arithmetic), the predictions table with its held-out row
  ("no value here" and the pre-registered expectations), the held-out handling and guard records naming
  `data/raw/owid-mpox` and `tools/heldout-refs.mjs`, and final-review defect (1) (the harness saved part of that output
  to a tool-results file, of which only a 2 KB preview was seen); A36 (3729–3817) by grep (output likewise saved,
  preview and extracts seen); B.1 and B.2 by grep (items 28, 63, 65, 73, 88–114; B.2 item 48; lines 1030 and 3892); §2.13 by
  grep (line 962, the evidence-table row on the SARS 2003 reporting event, details not repeated here; line 951); §7.5
  by ±200-character windows (lines 21, 27, 38, 46, 51 of its range: the H9 rule, the pathogen held-out rows' structure,
  the pre-registered expectations, and the mpox reference's extraction method and schema, method text with no
  per-country date or value, details in SPEC §7.5 and not repeated; the exposure entries' schema); line 2811 and the
  heading list; README (headings with 7 withheld; single lines 3, 532, 598, 638, 669, 673, 677, 704, 796, 828, 1089,
  1128, 1175, 1191, with 830 and 832 withheld; 687–760; grep of 1019–1067, which printed 1032 and 1033, the SARS-like
  overshoot and the unverified values; 1159–1191); `docs/package-11-plan.md` 1262–1268 (`pathogen.rep.sars`'s
  prediction and a real-world characterisation of SARS reporting in 2003), 1348–1357 (the expectations), 812–826;
  `docs/package-12-plan.md`'s headings and K list; `docs/accessibility.md` by grep; `docs/v8-maglev-fault.md` 1–30;
  `tools/protected.mjs` 262–420 through its own filter (17 withheld) and its export signatures (line 93,
  `HELD_OUT_SCAN`); `src/sim.js` in a `vm` context for `ZSim.PATHOGEN`'s member and key names (the presets' texts in
  memory, never printed); under the guard, `tools/realism-p9-after.json` (covid, h1n1, observe and climate rows; the
  47 targeted rows' ids, statuses and displays) and `tools/realism-p11-pathogen.json` (16 displays), with 0
  `"heldOut": true` in each of the four in-sample files; this plan in part (1–1637, 1847–2476, 2587–2916,
  3190–3196 of the version it read); `git rev-parse`, branch and status. No repository write, no git write.
- **Critic 2:** both plan drafts read in full (counts-only `k4Holds`: 0 lines in each; the first draft's §12.2, this
  plan's §12.4, then held SPEC §7.5 schema details, now replaced). README read whole in memory many times by its
  printer and its K4 and `USE` counts, with 64–493, 961–1009 and the K4 lines 830, 832, 1024 and 1058 withheld; printed
  1–63 (parts), 494–557, 592, 596, 637–676, 704, 796, 827, 1089–1191 and the headings outside the ranges. Once it ran
  another agent's printer (the shared root `wp.mjs`, which had replaced its own) on README 1–1191, output saved to a
  tool-results file; it verified that all 479 protected lines and the 4 K4 lines printed as "[withheld]"; its `sed -i`
  touched that file without changing it. SPEC through its printer: headings; §0.3 (line 56 with the global masked);
  §4.3; windows at 2199, 2239 and 2811; §7.2's head; §7.8; A36 (each line cut to 260 characters; 3 withheld); B.1 and
  B.2 cut (K4 lines withheld); B.2 items 47 and 56; A35 windows on 3426, 3441, 3484, 3501, 3508, 3509, 3692, 3693 (one
  window of that K4-flagged line, itself holding no K4 run), 3696, 3701, 3709, 3720 and 3727 (the README subsection's
  definition, the operational readings, in-sample `deltaZombie` values; no held-out value). `docs/package-11-plan.md`
  (headings with 20 K4 and 3 global lines withheld; 363–373, 485–496, 795–799; fixed tokens; K4 counts);
  `docs/package-12-plan.md` (headings; 141–173, 185–202, 347–364, 974–981, 1698–1762; windows on "Git history" and
  "commit bodies", the one at 1683 withheld); `docs/package-10-plan.md`, `docs/package-9-plan.md`, `docs/offline.md`
  and `docs/accessibility.md` in parts (no K4 lines). Through `node tools/protected.mjs --filter`: `tools/protected.mjs`
  1–120 and 300–440 (24 withheld); `tools/spec-check.mjs` 150–300, 367–420, 435–475, 525–562, 585–625;
  `test/exercise.test.mjs` 1462–1484; `test/vendor.test.mjs` 124–136; `src/sim.js` 436–439 and lines matching mulberry
  or licence; `src/index.html:164`; `build.mjs`; fixed tokens of `test/spec.test.mjs`. In memory: `src/sim.js` and
  `src/terms.js` (K4 texts), `src/exercise.js` (`USE`; counts and lines 3 and 673), `src/app.js` through
  `node tools/protected.mjs --ranges` (line numbers only). `tools/heldout-guard.mjs`: one fixed-token grep
  (`realism-v5.json` at 54) and a sha256 prefix; `tools/pathogen-freeze.json`: one `grep -c`. `data/pathogens.json`
  read in memory by a loop over `data/*.json` testing three fields for ODbL, OpenFlights and OpenStreetMap; nothing of
  it printed. `data/borders.json` (the source field's ODbL window; class counts) and `data/sea.json`,
  `data/airports.json`, `data/regions.json` (counts and keys). Under the guard with 0 flags: the four in-sample files
  (keys, counts, ids, six in-sample displays, engine keys, `airEdges`). `vendor/manifest.json`;
  `test/fixtures/protected.json` (keys and the nine selectors; no hash or text); `tools/spec-cite-ledger.json` (counts
  and line numbers in memory; it cites `tools/heldout-refs.mjs`, not opened). Git, read-only: commit count and
  authors; tags with commits and dates; tag subjects through the held-out filter (0 suppressed); subjects of cited
  commits; `git diff --stat` of three plan files; `git ls-files` names. Names only: `ls dist/`, `ls data/` (not
  `data/raw`), the scratchpad root and `scratchpad/p13v2` (the earlier extracts `readme_*.txt` and `a36.txt` unopened).
  Never opened: the held-out references, `data/raw/*`, `tools/heldout-refs.mjs`, `tools/heldout-ladder.json`, any
  `tools/realism-v*.json`, `SPEC-HISTORY.md`, any `dist/*` content, and `src/app.js` beyond the tool's in-memory read.
  No repository write and no git write.
- **The finaliser** (working only in `scratchpad/finaliser/`; the scratchpad root never listed; its scratch files
  deleted at the end):
  - **A procedural lapse (an exposure; no text printed).** One fixed-token `grep -n -o -F` of 22 tokens over the whole
    README (with SPEC and the package 11 plan) printed README line numbers inside the protected ranges: 218 (the token
    "2.02") and 317 ("test:perf") inside 64–493, and 977 ("+0.146") and 982 ("0.31") inside 961–1009. No README text was
    printed, but each number tells that a protected line holds the searched token. Nothing was chosen on it: every
    figure the plan uses was fixed by the critics' findings and re-read from in-sample files under the guard. Every
    later README read went through the printer, and "Not asked" now forbids such a grep.
  - **This plan:** read in full except the two §12.4 lines that held SPEC §7.5's schema details, which were printed
    only with every three-letter capital code and every number masked, then replaced by line number, unprinted. It
    names held-out files, A35's figures, the SARS-like and mpox-like natural-history planning values of §12.4 and,
    in its rules, the realism global (no value). A backup copy in the scratch folder was deleted unread. The first
    draft was not opened.
  - **K4 counts** (`k4Holds` over `k4Texts`, `src/sim.js` and `src/terms.js` read whole in memory): `SPEC.md`,
    `README.md` (whole file in memory, protected ranges included), `docs/package-11-plan.md`,
    `docs/package-12-plan.md` and this plan; line numbers and counts only.
  - **Through the printer** (README 64–493 and 961–1009, K4 lines and global lines withheld; "strict" also withholding
    preset names): the SPEC heading list (not strict); SPEC 3700–3707 and 3806 (strict; 1 line withheld for the
    global), 41–48 (strict), B.1 items 28, 46, 60, 78, 94 and 106 (strict; 1 withheld) and B.2 items 37, 46, 47, 51 and
    56, and the first 14 characters of 3459, 3711, 3801, 3875, 3881, 3890, 3914, 3944 and 3995; README 669–827 (one
    grep hit, 694) and 704–724; `docs/package-12-plan.md` 156–159 and 1283.
  - **SPEC windows** (each of about ±250 characters, on lines `k4Holds` does not flag, and withheld if it named a
    held-out preset where noted): 3701 (the load), 3806 and 3944 (the readiness times), 2239 (the page's sentence),
    3464 and 1090 (K2; the 1090 window began SPEC §2.14.3's "Which values reach a held-out row" and ended in the
    SARS-adjacent model sentence on admitted cases, no value), 3459 and 3801 ("no SARS-like or mpox-like world run";
    the 3801 window, A36's final-review record, names lines 969–1009 and 493 read in memory by that review), 3445 (the
    two unverified values, the SARS-like deaths per infection among them) and 3492 (the `fear: false` diagnostic).
  - **Fixed-token line numbers** in `SPEC.md`, `docs/package-11-plan.md` (line 781, K4-flagged, printed as a number
    only) and `docs/package-12-plan.md`: ODbL, "Git history", the K4 quotes, "overshoot", the K2 values, the budget
    figures, the H1N1 reporting figures, "Louie 2009", "Leung 2004", "naming a held-out preset", "in the role of an
    epidemic modeller", "News this week", `baseline-v2`–`v4`; `src/sim.js`: "15.3% · 0.35%" at 465 (the header
    record; token and number only).
  - **Through `node tools/protected.mjs --filter`:** `tools/protected.mjs` 351–440 (10 withheld), 175–182, 255–268 and
    331–350 (3 withheld), and its export signatures by fixed tokens; `tools/spec-check.mjs` 370–410 (1 withheld), a
    token grep (3 withheld), 36–50, 170–212, 420–440, 562–570 and 608–630, and its module structure.
  - **Under the guard** (0 `"heldOut": true` in each of the four in-sample files): `tools/realism-p11-pathogen.json`
    (row ids; the displays of `pathogen.covid.originSkill`, `pathogen.h1n1.originSkill`, `pathogen.covid.timing` and
    `pathogen.h1n1.timing`); `tools/realism-p9-after.json` (the displays of `covid.rho`, `h1n1.rho`, `*.rhoPerSeed` and
    `*.basePax`); `tools/p11-design-check.json` (keys, row ids, every report row but one, which named a held-out term
    and was withheld unprinted, the DC-2 row, and the six runs' descriptions).
  - **In memory:** `src/sim.js` in a `vm` context for the key names of `ZSim.PATHOGEN.DEFAULT_PARAMS` and `PARAM_META`
    and a count of `ZSim`'s hidden hooks (the presets' texts in memory, never printed); `src/app.js` read whole by
    `tools/protected.mjs`'s `locateProtected` and `protectedTexts` for one counts-only check of this plan (178
    protected texts; 0 hits, 0 assignments of `window.ZDATA` or `window.ZREALISM`, 0 K4 lines); `src/app.js` was never
    opened or grepped otherwise. `tools/spec-cite-ledger.json` (entry, file and per-file counts, entry keys; `grep -c`
    for `heldout-refs`, 9, and `heldout-guard`, 3).
  - **Data and git:** `data/airports.json` (counts); `grep -c ODbL` on six data files (not `data/pathogens.json`, not
    the references); `git ls-files` for `data` (counts only: 2 names matching the held-out presets were counted, not
    printed) and for seven project records; `git rev-parse`, the branch and the length of `git status --short` (clean).
  - **Never opened:** `data/reference/sars-2003*`, `data/reference/mpox-2022*`, `data/raw/*`, `tools/heldout-refs.mjs`,
    `tools/heldout-ladder.json`, any `tools/realism-v*.json`, `SPEC-HISTORY.md`, `dist/*`, `data/pathogens.json`, the
    first draft, the critics' tool-results files and the scratchpad root's extracts. README lines 64–493 and 961–1009
    were never printed (only the four line numbers above); `window.ZREALISM` was never printed; no K4 surface was
    printed. No repository write, no git write, no `npm test`, smoke or build, no web read.
