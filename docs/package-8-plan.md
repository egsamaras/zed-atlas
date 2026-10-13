# Package 8: polish. The plan

Status: **final**, the pre-registration: planner 2026-10-13, two critics, finalised; committed by the orchestrator before
any code change. Branch `package-8` off `main` at `ed7c2f8` (tag v9, A30's fix, V8 notes); nothing else was changed.

The user asked for four fixes and three clean-ups, all approved in principle ("do all of them"). **P1:** in fog, a
country with no report reads "No reported cases" twice (`#cp-asof` and `#cp-origin`). **P2:** on short tablets a click
on an end-card route chip lifts the chip above the window. **P3:** after Replay or New seed the hidden end card still
holds the finished run. **P4:** the smoke's "timeline domain fits the finished run" ignores longer ghost lines (A30's
open gap). **Clean-ups:** the `#ec-chain` handler's comment, `.chain-link`'s redundant `font-stretch`, and SPEC §7.2's
list of package 6's tests, which omits one build test.

## 0. Decisions needed from the user

| # | Decision | Recommendation | Blocks |
|---|---|---|---|
| D1 | **P1's scope.** The request names tablets, but the duplicate shows at every width, since package 6 (1,440×900: y 402–418 and 426–445; 390 px: 462–478 and 486–506), from one code path (`src/app.js:3851`), and for patient zero before its announcement, beside "Patient zero began here. No reported cases yet." (`:4085`). | **Every width**, patient zero included, by §2.1's one rule. A tablet-only fix needs a width test in `renderPanel` and leaves desktop and phones duplicated. Critic 1 checked 204 countries × 7 days: only the no-report pairs change. | P |
| D2 | **P2's mechanism.** Widening desktop's rule (`:4951`) to tablets alone fails: `selectCountry`'s tablet scroll (`:3815-3817`) moves the chip first. **A:** end-card chips skip that scroll; the handler runs it unless it would lift the chip out, and then sends the chain heading to the top. **B:** tablets take desktop's rule; with fog off tall tablets change too (1,024×768: nothing scrolls, the panel stays at y 480–1,069). **In fog** today's click lifts the chip on tall tablets as well (1,024×768: −161..−139), so A changes those clicks (chip 31–53); at 844×390 in fog A keeps the chip in view but the panel's head lands below the window (480–506 of 390), as desktop's rule does, where today the head shows and the chip is lost. | **A** (§2.2): every click that keeps its chip in view today is unchanged (critic 1: 10 sizes × 3 chips × 4 starts, both motions, both fog modes). The 844×390 fog case is accepted: the clicked chip and its focus stay in view, and the panel is one scroll away. | P |
| D3 | **Line moves in `src/app.js`.** §2.2–§2.4 add 13 lines before the last cited line (`:6795`), moving 14 entries of `tools/spec-cite-ledger.json` by 7, 12 and 13 (§4). A28 U3 covered package 6; A29 D5 extended it to package 7 only. | **A28 U3 applies to package 8** (`src/app.js` only), by package 7's method (§4), so the code stays beside its callers. If not: two helpers (the chain click's scroll, the card's clearing) declared after `init` (hoisted in the IIFE, `src/app.js:10-6846`) and called in place from `:4944-4954` and `:5623`, the getter packed onto `:6705`: line-neutral, no rule, but section 19 and 23 code in section 27. | P, S |
| D4 | **P4's bound.** §2.4's envelope is `domainWant`'s exact range at its 0.45 label cap (`:3016-3031`). Against today's bound (`tools/smoke.mjs:621`), with no ghost, it is looser on 139 of 730 run lengths by up to 20 days (day 100: 190 → 210), tighter on 100, and drops the full-year escape on 264; today's bound fails 338 no-ghost cases the app can produce (wide labels). **1:** the envelope everywhere. **2:** today's assertion unless a ghost outlives the run, the envelope only then. | **1**: it is the rule the app follows ("the way `domainWant` does"), it ends today's false failures on wide labels, and it no longer passes a full-year domain on a short run. | P |
| D5 | **P3's reach** (raised by critic 1). After Replay or New seed the hidden `#resp-result` still holds the finished run's response result (measured: "The United Kingdom's flight ban: 47% of humans left by day 115, …"): `startRun` hides it but keeps its text (`src/app.js:5612-5613`). It is outside the end card that P3 names. | **Empty it too**, in place on `:5613`: `setHidden($('resp-result'), true); setText($('resp-result'), '');`. Line-neutral, and safe: `renderRespResult` writes only while `respText` is set (`:4620-4625`). If declined, P3's claims name the end card only (§2.5). | P |

### 0.1 The user's answers (2026-10-13, after the plan commit and before any code change)

The user answered **"go ahead"** to all five recommendations: **D1** every width, patient zero included; **D2** option A; **D3** A28 U3 applies to package 8 (`src/app.js` only), by package 7's method; **D4** option 1, `domainWant`'s envelope everywhere; **D5** `#resp-result` is emptied too.

**Approved, not asked again:** P1–P4, the clean-ups; "empty it" covers the whole card (§2.3); U7-11's fog half moves to
a reporting country (§5); merge, tag v10 and republishing follow the user's approval. **Page size:** limit 2 MB
(`build.mjs:28`); bound **1,203,000 bytes**, from 1,198,763 (`SPEC.md:1190`); estimate about 1,199,900.

## 1. Scope and guarantees

**Engine and observer untouched.** `src/sim.js` = `tools/baseline-v7/sim.js`, sha256
`31d82f467c11d941d1aa8cdcf5ec7c3b3c5daf37a251526c12e45c3c092daee6` (P6-0, `test/official.test.mjs:119-126`);
`src/official.js` = `20917397185cb972b6b24704b5e0fd55e3fe10ba661b07526cc3a089c05faefe`; both checked 2026-10-13. Scores
turn stale only if the `src/sim.js` or ZDATA hash changes (`build.mjs:128-130`). No new engine field is read.
**Fog off** changes only in P2's failing clicks: P1 sits inside `renderPanel`'s `if (fogOn)` (`src/app.js:3851`),
`#cp-asof` is hidden with fog off (`:5912`), P3 and D5 touch only hidden elements, P4 is test-only. **Visible:** D1's
empty line in fog; D2's changed clicks at 700–1,099 px (844×390 included, a tablet here, `src/app.js:156-164`).
**Out of scope:** `src/styles.css:251` (`button.link`, older); `#cp-why-text`'s "No reported cases. Reports come…"
(`src/app.js:4286`); `fogAsOf` (`:608-614`) and its tooltip (`:1699`, `SPEC.md:1537`); `--fog-only`.

## 2. Design (owner P)

**2.1 P1.** `src/app.js:3851`, in place:
`if (fogOn) setText($('cp-asof'), inh && v.ost[i] !== OST.NONE && v.pub[i] >= 0 ? fogAsOf(i, v, d) : '');`
It negates `fogAsOf`'s and `renderWhy`'s no-report test (`:611`, `:4286`): empty exactly when it would read "No reported
cases", as `fogOriginHTML` then does (`:4085-4086`; NONE is "not announced", `src/official.js:26`); the empty `<p>`
stays displayed (`src/styles.css:1838`), as for uninhabited countries. Measured (Z2-GBR-1, fog, day 60, 1,024, 1,440,
390 px): silent Cameroon, unreached Angola and patient zero on day 8 show an empty as-of line; India's is unchanged.

**2.2 P2.** `:3815` in place: `if (!isPhone() && !isDesktop() && !opts.fromCard) {` (`opts` defaulted at `:3800`; no
other caller passes it). The handler (`:4944-4954`) becomes, its comment rewritten as the clean-up asks (it said "not
wholly in the window" while `:4951` tests only the bottom; the new wording matches `SPEC.md:1421`):

```js
    // Route steps open their countries (packages 7 and 8). The panel opens below the card. On desktop, when the bottom of
    // its head (#cp-name) is below the window, the chain's heading goes to the top. On tablets the panel's own 'nearest'
    // scroll runs unless it would lift the chip above the window; then the heading goes to the top. Phones swap sheets.
    $('ec-chain').addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button[data-key]') : null;
      if (!b) return;
      selectCountry(b.getAttribute('data-key'), { trigger: b, fromCard: true });
      let toTitle = isDesktop() && $('cp-name').getBoundingClientRect().bottom > window.innerHeight;
      if (!isPhone() && !isDesktop()) {
        // How far scrollIntoView({ block: 'nearest' }) would scroll the window down (the panel sits below the chip).
        const p = $('country').getBoundingClientRect(), dy = Math.max(0, Math.min(p.bottom - window.innerHeight, p.top));
        toTitle = b.getBoundingClientRect().top - dy < 0;
        if (!toTitle) { try { $('country').scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' }); } catch (err) { /* ignore */ } }
      }
      if (toTitle) {
        try { $('ec-chain-title').scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); } catch (err) { /* ignore */ }
      }
    });
```

`dy` is what `nearest` would scroll: the window is the tablets' only scroller (`src/styles.css:507`, `:1882`), the panel
follows the card (`src/index.html:61-67`); desktop's test is today's; phones swap at `:3809`. **Fog off** (Z2-GBR-1 at
its end; smooth and reduced): unchanged at 1,024×768 (middle chip 72–94, panel 179–768), 1,024×700's middle chip,
1,100×600, 768×1,024, 1,024×1,366; fixed (chip 31–53, `#cp-name` 156–182) at 1,024/900/700/1,099×600, 844×390 (today
−107 to −42) and 1,024×700's last chip. **Fog on** (critics; `#ec-reveal` sits above the panel, `src/index.html:64`):
today the chip is lifted at every tablet height tried (1,024×600 −329..−307, 1,024×768 −161..−139, 1,024×900 −29..−7);
with A, chip 31–53, `#cp-name` 480–505 (844×390: below the window, D2); 1,100×600, 768×1,024, 1,024×1,366 unchanged.

**2.3 P3.** In `startRun`, after `closeEndcard(false);` (`:5623`):

```js
    // The hidden end card keeps nothing of the finished run (package 8): showEndcard rewrites all of it at the next end.
    ['ec-kicker', 'ec-title', 'ec-sub', 'ec-chain-title'].forEach((id) => setText($(id), ''));
    ['ec-stats', 'ec-chain', 'ec-reveal-list'].forEach((id) => setHTML($(id), ''));
    setHidden($('ec-reveal'), true);
    setAttr($('ec-reveal-map'), 'aria-pressed', false);
```

With D5, `:5613` also empties `#resp-result`. Only a started run gets here (the catch returns at `:5601-5605`); every
start passes: Replay (`:5674`), New seed (`:5678`), R and N (`:5802-5803`), setup, demo, hash. Only `showEndcard` shows
the card (`:5122`), after rewriting all of these (`:5083-5118`, `:5131-5164`); the phone back-path needs `endShownFor
=== sim` (`:3824`, reset at `:5622`). **`setHTML`/`setText` only:** `setHTML` caches its HTML (`:73`), so a raw
`innerHTML` clear would leave a replay's identical chain empty. `#ec-new`, `#ec-odds` and Replay's title are not
run-derived (`:5117`, `:4932`); focus on a removed chip goes to Play (`keepFocus`, `:3757-3762`). **Measured** (fog,
desktop): after Replay and New seed every field empty, `#ec-reveal` hidden; the replay's chain and stats equal the first.

**2.4 P4.** **Getter**, a new line after `get timelineMax()` (`src/app.js:6705`):
`get ghostEnds() { return ghosts.map((g) => g.endDay); },` (read-only, a fresh array; `ghosts`: `:350`, filled at
`:4659-4660`). **Check**, `tools/smoke.mjs:618-622` rewritten in place, five lines for five:
`const { xMax, ends } = await settledTimeline(page);`, `E = max(s.day, ...ends)`, `need = max(E + 5, E / (1 − 0.45))`,
`step = need ≤ 180 ? 10 : 30`; pass when `xMax ≥ min(full, s.day + 5)` and `xMax ≤ min(full, max(60, ceil(need / step) ·
step))`: `domainWant`'s (`src/app.js:3016-3031`) exact upper envelope at its 0.45 label cap, the rounding being monotone
(D4 option 1; with option 2, today's assertion when `max(ends) ≤ s.day`). The lower bound stays run-only, so A30's
mid-ease read still passes. The comment (`:618`) says the chart fits the run "and any ghost line that ran longer, as
`domainWant` does (§5.6)"; the detail prints the ghosts' ends; the name stays (`SPEC.md:2184`). **Settle helper:**
`settledTimelineMax` (`tools/smoke.mjs:3736-3749`, its only caller `:619`) becomes `settledTimeline`, reading
`{ xMax, ends }` in one `evaluate`, settled when the key `` `${xMax}|${ends.join(',')}` `` is unchanged for 500 ms (every
50 ms, at most 3 s): a by-value test, as `evaluate` returns a fresh array each read. **Verified** (planner, 674,520
cases: run days 1–730, ghosts ending up to 380 days later, label share 0.02–0.45): the envelope holds in all; today's
bound fails 67,119, 338 without a ghost. No smoke page has a ghost outliving its run; G-P probes one (§6).

**2.5 Clean-ups.** `src/styles.css:1301` in place: `font: inherit; letter-spacing: inherit;` (`font: inherit` resets
`font-stretch`), the edit anchored to the `.chain-link` rule (`:1299`), since `:251` carries the same triple; computed
styles of every `.chain-link` identical without it at 1,440, 1,024 and 390 px (mapper; critic 1). The comment: §2.2.
SPEC §7.2: §3. `docs/package-6-truth-reads.md:62` (`showEndcard`) gains, in place: "A new run empties the hidden end
card (package 8), so it keeps none of the finished run's truth." With D5 it adds "nor does the hidden response result
(`#resp-result`)"; no wider claim (critic 1's scan found `#resp-result` the only other holder).

## 3. Spec and README (owner S)

| Section | Line | Change (in place unless noted) |
|---|---|---|
| §4 | 1190 | "; package 8's at or under 1,203,000: {n}" |
| §5.6 | 1410 | One sentence: a new run empties the hidden end card's kicker, title, subtitle, stats, chain heading, chain and reveal (with D5, also `#resp-result`) (package 8) |
| §5.6 | 1421 | "On desktop … Tablets keep the panel's own scroll;" becomes desktop as now, and on tablets the panel's own scroll unless it would lift the chip above the window, then `#ec-chain-title` to the top (package 8) |
| §5.9 | 1538 | Panel row: `#cp-asof` empty while the country has no report, `#cp-origin` then saying "No reported cases" (package 8) |
| §7.2 | 1667 | Package 6's list gains "failure: <!--@OFFICIAL--> outside SIM … APP fails the build" (`test/build.test.mjs:386`); the totals 236/235 are already right |
| §7.6 | 1819 | "the domain fitted to the run and to any ghost line that ran longer" |
| §7.6 | 1837 | U7-11: "in fog `#cp-asof` of a reporting country between the stats and the origin line" |
| §7.6 | new after 1837 | U8-1, U8-2 and U8-3, each named on its own (item 11, `tools/spec-check.mjs:493-509`), with §5's assertions |
| §7.6 | 1840 | "284 or 285 checks (281 or 282 before package 8, 264 or 265 before package 7)" |
| §7.8 | 1865 | Item 6: "A25–A31" |
| §8 | new after 1938 | "**Polish (package 8):**" two checkboxes: the fixes (U8-1 to U8-3, the domain check); the acceptance list is §7 of `docs/package-8-plan.md`, the decisions Appendix A31 |
| A30 | 2185 | "Closed by package 8 (A31)." |
| A31 | new after 2185 | "### A31. Package 8: polish of the fog panel, the end card and the domain check": decided by the user on 2026-10-13 ("do all of them"), D1–D5 listed with their answers as A29 lists its own (`SPEC.md:2168-2174`); after a failure: no; P1–P4 and the clean-ups per §2; the domain check's new assertion stated in full (per D4), since A30 says it kept its assertion (`SPEC.md:2184`); engine and observer unchanged; history: this plan. Decisions only, no run results |

`tools/spec-check.mjs`: `["A31", "polish"]` appended on `:224`, `:217`'s comment extended, in place. **Size:** about
4 KB; `SPEC.md` near 440 KB (435,855 now, ceiling 450,000); **S stops above 5,000 bytes** (item 13's move trigger is
spent, `tools/spec-check.mjs:521-530`). **README** (never opening 64–493), in place: `:41` as §7.6's 1819; `:52`
(package 7's bullet) gains before its ";" "; and package 8 (U8-1 to U8-3): no as-of line without a report, end-card
chips on short tablets, an emptied end card on a new run"; `:55` as §7.6's 1840; `:548` "; and `package-8-plan.md`".

## 4. The citation ledger

**Line-neutral (no re-point):** `src/styles.css` (1301 between cited 634 and 1749); `tools/smoke.mjs` (in place at 26,
618–622, 2848–2851, 2860, 2872, 2878, 2885–2887, among cited lines up to 3206; new code only after 3206: the helper from
3736, one call line after `:3720`); `README.md` (41, 52, 55, 548 in place; cited 47 and 49 stay; 548 sits between cited
521 and 586); `tools/spec-check.mjs` (217, 224; cited 216 and 226 stay); `test/build.test.mjs` untouched.

**`src/app.js` (D3).** P1, `:3815`, D5's `:5613` and the comment are in place. The handler replaces `:4944-4954` (11
lines) with 18 (5052, 5211, 5219 ×2 move by 7); §2.3 adds 5 after `:5623` (6019, 6164, 6182, 6251, 6286, 6309, 6336,
6347, 6387 move by 12); the getter adds 1 after `:6705` (6795 moves by 13): 13 lines, 14 entries (critic 2's diff of
the planner's `patch.mjs`: `-4950,2 +4950,9`, `-5623,0 +5631,5`, `-6705,0 +6718`). **Method:** package 7's
(`docs/package-7-plan.md:263-269`, script `scratchpad/p7/s345/s4/repoint.mjs`, `PLAN` = this plan's commit): entries
mapped through `git diff -U0`, text equality required, nothing written on a changed or vanished line, only `line`
values changed and `file:old->new` printed, README 64–493 in memory; run once P's files and the README are final. Before
any re-run S restores the ledger by writing `git show <plan commit>:tools/spec-cite-ledger.json` to it (a read): the
script stops on a ledger that differs from the plan commit (`repoint.mjs:20`). **S stops if any entry outside
`src/app.js` moves or the count is not 14.** Never re-point by trial (item 8 checks only `includes`).

## 5. Tests

**Build tests:** none; no markup or id changes, so `npm test` stays at 235 in its parallel phase, then test 12 and P6-12.
**Smoke** (owner P): a block after `settledTimeline`, headed `// ---- Package 8 (SPEC §7.6): U8-1, U8-2, U8-3`;
`p8Main(browser)` on a new line after `await routeMain(browser);` (`:3720`), fog staying last (`:3723`); line 26 gains
"Package 8 (SPEC §7.6): U8-1 to U8-3 after the route checks." Every pick is asserted found. Each U8 is one `check()`;
U8 pages add no `reportLog` (two checks a page, `tools/smoke.mjs:140-144`); errors fail their U8 check (`:2344-2345`).

| Id | Page | Asserts |
|---|---|---|
| U8-1 | Fog on, own browser context; `ROUTE_CODE` (`tools/smoke.mjs:2346`) at `runTo(60)`; 1,024×800, 1,440×900, 390 px (D1) | Picks from engine state as `leakScan` (`:2153-2162`): the most populous reached-but-silent, unreached inhabited and announced countries. Silent and unreached: `#cp-asof` "", `#cp-origin` "No reported cases". Patient zero, viewed with `ZedDebug.view(announceDay − 1)` (`src/app.js:6736`): `#cp-asof` "", origin "Patient zero began here. No reported cases yet.". Announced: `#cp-asof` visible and matching U6-4's regex (`:1862`), origin starting "First reported on day". At 1,440, hovering at `ZedDebug.mapXY` (`src/app.js:6758`), the silent country's tooltip still reads "No reported cases" (`:1699`). |
| U8-2 | Fog off: `ROUTE_CODE` at its end; 1,024×600, 900×600, 700×600, 844×390, 1,024×700 (last chip), 1,024×768, 1,100×600. Fog on (U8-1's context): 1,024×768, 1,024×600, 844×390 | Fog off, two clicks per size on the middle chip: `page.click` after closing the panel and `scrollTo(0,0)`, as U7-6 (`:2593-2611`), and `page.mouse.click` at its centre with the chip 10 px above the window's bottom. After `settleScroll` (`:2434`): the panel shows its country, the card is shown, the chip has focus, and the chip and `#cp-name` are wholly in the window; at 1,024×768 (today's path) the panel's bottom too; at 1,024×600 also under reduced motion (`emulateMediaFeatures`) and by Enter on a focused chip; at 1,100×600 desktop's branch. Fog on, by mouse on the middle chip: the panel, card and focus as above; the chip wholly in the window; `#cp-name` too at 1,024×768 and 1,024×600 (measured 480–505), not at 844×390 (D2). |
| U8-3 | Fog on, U8-1's context; a fresh 1,440×900 `ROUTE_CODE` page | `runToEnd`, keep `#ec-chain`'s and `#ec-stats`' HTML, press "Show the true map", click Replay, wait 300 ms: the card hidden; kicker, title, subtitle and `#ec-chain-title` ""; `#ec-stats`, `#ec-chain`, `#ec-reveal-list` childless; no `.chain-link` in `#endcard`; `#ec-reveal` hidden, `aria-pressed="false"`. `runToEnd` again: the card shown, chain and stats HTML equal to the first run's (the `setHTML` cache, `src/app.js:73`), the reveal list non-empty. New seed: the same empty-card assertions. With D5, on the new seed's run: a response change on day 20 (as critic 1's `p3resp.mjs`), `runToEnd`, `#resp-result` non-empty; Replay: `#resp-result` "". |

**Edited checks.** The domain check (×3: desktop, phone, hash) is replaced by `domainWant`'s exact envelope (§2.4, D4),
same name: tighter where today's passed any full-year domain, wider where its `1.8 · day + 10` sat below `domainWant`.
**U7-11**'s fog half, not loosened: `await selectReporting(p)` appended on `:2872`, `:2878` replaced by
`await selectReporting(q)` (in the package-8 block: the most populous announced country, not patient zero nor a point);
`routeTabletRects` also returns `#cp-asof`'s text (`:2860`), which `okAsof` checks against U6-4's regex (`:2885-2886`);
comment (`:2848-2851`) and name (`:2887`) say "for a reporting country". **Count:** 281 → 284, or 282 → 285 (`:605-613`).

## 6. Builders and order

| Builder | Files (one builder per file) |
|---|---|
| **P (Page)** | `src/app.js`, `src/styles.css`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` |
| **S (Spec)** | `SPEC.md`, `tools/spec-check.mjs`, `README.md` (outside 64–493), `tools/spec-cite-ledger.json` (re-point only) |
| **I (Integration)** | `npm run build` (the tracked `dist/index.html`), the acceptance runs |
| **R (Review)** | The diff, and the UI at 1,024×600, 1,024×768, 1,440×900 and 390 px, in and out of fog, by keyboard, reduced motion |

Nobody edits `src/sim.js`, `src/official.js`, `tools/baseline-v*/`, `data/**`, `SPEC-MAP.md`, `SPEC-HISTORY.md`,
`tools/spec-ledger.json` or `src/index.html`. **While the background experiment runs, nobody runs `npm test`,
`test:perf` or the smoke** (the user's rule): builders use `build({ outFile: <scratch>/index.html })` and headless probes.

0. The orchestrator commits this plan; D1–D5 go to the user.
1. **P**, once D1–D5 are answered: §2 and §5. **G-P:** `node --check tools/smoke.mjs`; scratch probes repeating §2's
   figures (P2 smooth and reduced, fog off and on); a ghost outliving its run (late response change, `src/app.js:4659`):
   `ghostEnds` shown, the settled `xMax` inside the new bound and outside today's; copies of U8-1 to U8-3, the domain
   check and U7-11 in a scratch harness on the scratch build (never `tools/smoke.mjs`); page size; hashes; R. P freezes.
2. **S**: §3, then the re-point if D3 is accepted (§4). **G3:** `node tools/spec-check.mjs` 17/17, bytes added reported.
3. **I**, once the orchestrator confirms the experiment has finished: `npm run build`, then §7's runs. A failing new
   check is fixed by P; the ledger is restored, and the re-point, G3 and every run are repeated from the first.
4. **Only on the user's approval:** merge to `main`, tag v10, republish to the same artifact link.

## 7. Acceptance and stop rules

**Acceptance (all must hold):**
1. `shasum -a 256 src/sim.js tools/baseline-v7/sim.js src/official.js`: `31d82f46…` twice, then `20917397…`; `git diff
   <plan commit> --stat` and `git status --porcelain` list only §6's files, `dist/index.html` and (answers) this plan.
2. `npm test` passes three times (235 tests, then test 12 and P6-12 alone; P6-0 and S-1 pass).
3. The smoke passes twice (284 of 284, or 285 of 285). Pre-package checks unchanged but §5's two: `git diff <plan
   commit> -- tools/smoke.mjs` touches only §4's lines and code after `:3206`, and the printed check names equal package
   7's G2 run but for U7-11's name and the three U8 checks.
4. Spec-check 17/17; `SPEC.md` < 450,000 bytes (about 440 KB); A31 recorded.
5. Exactly the 14 `src/app.js` ledger entries moved (none if D3 is declined), no cited text changed.
6. The build: scores fresh (`stale: false`), page ≤ 1,203,000 bytes, the same external requests.
7. No held-out file read after the plan commit (any read reported for `exposures`); no background process left.

**Stop and report to the user when:** `src/sim.js` or `src/official.js` would change or a hash differs; with fog off a
probe shows P2 changing a click that keeps its chip in view today (1,024×768, 1,024×700's middle chip, 1,100×600,
768×1,024), or in fog any click but those that lift the chip today (1,024×768 and 1,024×600 do); any fog-off surface
but P2's failing clicks changes; an end card shown after a Replay or New seed has an empty field, or a replay's end
differs from the first run's; a pre-package smoke check other than §5's two needs editing, or U7-11 would be loosened;
the edited domain check fails at acceptance (never widen it); the re-point meets a changed cited line or moves an entry
outside `src/app.js`; S's text exceeds 5,000 bytes or the page 1,203,000; a held-out file would have to be read.

## 8. Record

**Read** (at `ed7c2f8`): every cited line by the planner; the finaliser re-read those the amendments touch (`src/app.js`
3798–3830, 4615–4630, 4940–4956, 5595–5626, 6695–6715; `tools/smoke.mjs` 138–146, 610–625, 2343–2347, 3714–3752;
`SPEC.md` 1667, 2176–2186); README only below 64 and at 548; the ledger's numbers only. **Re-run:** `node tools/spec-check.mjs --item 6,11,13` (pass; 181 ids; 435,855 bytes); the
scratch probes in `scratchpad/p8/` (planner: `patch.mjs`, `p2b.mjs`, `p2n1.mjs`, `p2n4.mjs`, `p13.mjs`, `p4math.mjs`;
critics: `p3resp.mjs`, `p3scan.mjs`, `p2-b8-fog.txt`, `css.mjs`, `p2fog.mjs`, `bound.mjs`); no page errors.
**Exposures: none.** No held-out file opened, no recursive grep, no spec-check `--extract`/`--show`/`--list`, no guide.
Critic 2's `git diff --stat d839574 ed7c2f8` listed two `data/reference/` held-out names with line counts only; scratch
pages carry `window.ZREALISM`, of which nothing was printed. **Git:** read-only.

## 9. Review

Two critics, both "sound with amendments". **Musts, all applied:** (1, critic 1) the truth-reads sentence, the §5.6 row
and A31 name the end card only (§2.5, §3), `#resp-result` going to the user as D5; (2, critic 1) §2.2 and the stop rule
say fog off, the fog-on result recorded in §2.2 and D2; (3, critic 2) line figures: 13 lines, shifts 7, 12, 13, still
14 entries (D3, §4); (4, critic 2) "neither loosened" was false: by the critic's option (b) D4 carries the figures, §5
says "replaced by `domainWant`'s exact envelope", a stop rule forbids widening it, A31 states it; (5, critic 2) P2 in
fog: claims qualified, U8-2 fog rows (1,024×768 and 1,024×600 with `#cp-name`, 480–505 by both critics; 844×390 chip
only, critic 1's "no `#cp-name` in fog" kept there), the 844×390 trade-off in D2; (6, critic 2) D3 blocks P and S, step
1 waits for every answer. **Shoulds, all applied:** the by-value settle key (§2.4); `:5601-5605` (§2.3); the
`.chain-link` anchor (§2.5); the trim; D3's helpers-after-`init` fallback in place of packing (recommendation kept);
the explicit count (§5); G-P's ghost probe and scratch harness (§6); the ledger restore (§4); acceptance 3's basis;
U8-1's `view` and `mapXY`; README `:52` and the 521/586 note; A31's assertion and answers; U8-2's 1,100×600 row.
**Critics' user decisions:** D1 and D2 supported with evidence; D3's third option, D4 and D5 asked; 844×390 in fog
folded into D2. **Not applied:** none.
