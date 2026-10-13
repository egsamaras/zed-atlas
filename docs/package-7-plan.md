# Package 7: the route from patient zero. The plan

Status: **final**, the pre-registration. The planner proposed it on 2026-10-13 on branch `package-7` (off `main`, tag
v8, commit `cf6593c`). Two independent critics reviewed it, one for behaviour and one for process, and the finaliser
applied their amendments (§9). The orchestrator commits this file before any code change. Nothing in the repository
was changed while planning or reviewing; this file is the only one written.

The user asked for three things, and approved the design below with **"go ahead"** (2026-10-13):
1. **End card heading.** "How it reached {country}" reads as if the last country reached mattered. It becomes
   "Last country reached: {bare name}", with the route underneath unchanged; a one-country chain stays "Where it began".
2. **The full route in every country's panel**: from patient zero to that country, shown like the end card (country,
   day, and plane / footprints / boat / fixed-link glyph per step), each step clickable and opening its country.
3. **The end card's route steps become clickable** and open their countries.

Contents: 0 decisions needed · 1 scope and guarantees · 2 the A25 move · 3 UI design · 4 spec changes · 5 tests ·
6 builders, ownership, order of work · 7 acceptance and stop-and-report rules · 8 record · 9 review.

---

## 0. Decisions needed from the user

The approved design settles the feature. Six small points remain. Each is a literal deviation from that design, a
visible change it does not cover, or a confirmation of a check or ledger rule. Each has a recommendation, the critics
agree with every one, and none changes the simulation.

| # | Decision | Recommendation | Blocks |
|---|---|---|---|
| D1 | The panel route ends with the open country itself. Read literally, "each step is clickable" makes that last chip a button that re-opens the panel already open, so it does nothing. | **The last chip is not a button.** It carries `aria-current="true"`, like the current item of a breadcrumb trail. Every earlier step is a button. | Step 2 |
| D2 | Patient zero's own panel. Its route is one step, and `#cp-origin` already reads "Patient zero[ in {region}] · Day N" (`src/app.js:4042`). | **No route on patient zero's panel** (the box stays hidden). The alternative is one non-clickable origin chip. | Step 2 |
| D3 | The end card under fog. Package 6 made it "always the truth" (`docs/package-6-truth-reads.md:61`), so `#ec-chain` already shows the true route at the end of a fog run. Read literally, the approved fog rule ("hidden while fog is on … appears with the true map") would hide `#ec-chain` too until "Show the true map". | **Keep the end card as it is**: it is the reveal, and its chips become buttons there too. A country opened from it in fog shows the fog panel, with no route, so nothing new is revealed. The alternative hides `#ec-chain` in fog until the true map, which changes package 6. | Step 2 |
| D4 | A25 names spec-check items 7, 8, 13 and 16 as the ones that read both files. Item 15 (no held-out value, `tools/spec-check.mjs:551`) reads only `SPEC.md`, so the moved text would leave its scan. | **Item 15 also scans `SPEC-MAP.md`.** One line, only stricter; it keeps §0.1's promise for the moved text: reading the spec is never an exposure. | Step 1 (that line only) |
| D5 | A28 U3 let package 6 re-point `tools/spec-cite-ledger.json` line numbers where a cited line moved but its text stayed the same. Package 7 cannot avoid line moves: the ledger cites 46 entries in `src/app.js`, 20 in `tools/smoke.mjs`, 15 in `test/build.test.mjs`, 2 in `src/styles.css` and 43 in `README.md` (41 of them at lines 87–589, below the new smoke bullet). | **U3 applies to package 7, README.md included**, with the method of §4.3, run after the last edit to P's files and the README; recorded in A29. | Step 4 |
| D6 | The tablet "as of" line in fog. At 700–1,099 px `#cp-asof` has no grid area (`src/styles.css:1827`, `1882-1904`) and auto-places: today above the stats in a normal fog run, and below the panel body in the demo (measured at 1,024 px by the behaviour critic). The new route row would move it again. Not covered by the request. | **Pin it under the stats** (§3.6), which fixes today's misplacement; recorded in §1, SPEC §5.9 and A29. | Step 2 |

### 0.1 The user's answers (2026-10-13, after the plan commit and before any code change)

The user answered **"go ahead"** to all six recommendations.

| # | Answer |
|---|---|
| D1 | **As recommended.** The panel route's last chip, the open country, is not a button; its `li` carries `aria-current="true"`. Every earlier step is a button. |
| D2 | **As recommended.** Patient zero's own panel shows no route; the box stays hidden. |
| D3 | **As recommended.** The end card stays the reveal in fog: its true route stays, with clickable chips. A country opened from it in fog shows the fog panel, with no route. |
| D4 | **As recommended.** Spec-check item 15 also scans `SPEC-MAP.md`; the line goes in with step 1. |
| D5 | **As recommended.** A28 U3 applies to package 7, `README.md` included: the citation ledger's line numbers are re-pointed by §4.3's method after the last edit, only where the cited text is unchanged. |
| D6 | **As recommended.** On tablets, `#cp-asof` is pinned under the stats (§3.6), fixing today's misplacement. |

**Not asked:** the page size. The standing limit is the build's 2 MB `MAX_BYTES` (SPEC §4, `SPEC.md:1190`). Each
package sets its own acceptance bound in its plan: package 5 held the page at or under 1,100,000 bytes, package 6 at or
under 1,200,000. Package 7's bound is **1,210,000 bytes**, from 1,194,695. The estimate is +5 to 7 KB: route code and
handlers in `src/app.js` about 4–5 KB with comments, CSS about 1 KB, markup and the guide sentence under 1 KB. P reports
the size after its first draft and stops above the bound (§7).

**Already approved ("go ahead", 2026-10-13):** the heading, and "Where it began" for one country (§3.1); a clickable
route in every panel and clickable end-card steps (§3.3–§3.4); a route only once its country is reached by the viewed
day (§3.3); in fog, the route hidden like the "Infected via" line, shown with "Show the true map" (§3.5); the simulation
untouched (§1); the plan first, then A25's move, which changes no rule (§2); tag v9 on the same artifact link, with
merge, tag and publish only on the user's approval.

---

## 1. Scope and guarantees

**Engine and observer.** `src/sim.js` stays byte-identical to `tools/baseline-v7/sim.js` (sha256 `31d82f467c11…`),
which P6-0 pins (`test/official.test.mjs:119-126`). `src/official.js` stays at `20917397185c…`; no test pins it, so a
gate command does (§7 item 1). The route reads only what `lineage()` already reads (`state.firstDay`, `source` and
`via`, `src/app.js:1736-1739`), and calls no engine function.

**What else stays the same.** The scores turn stale only when the sha256 of `src/sim.js` or the ZDATA hash differs
(`build.mjs:120-130`), so they stay fresh. Scenario codes, the URL hash, outcomes, harness rows, P5-1 and P6-1I are
unaffected.

**Visible changes.** With fog off, every surface is unchanged apart from the three requested changes. With fog on, two
things change: the end card's chips become buttons (D3), and on tablets the "as of" line sits under the stats (D6).

**Out of scope:** region names in route steps; any change to `#cp-origin`, the tooltip or the table; the summary
schema at `SPEC.md:809`, which omits `fromAirport`/`toAirport` (`src/sim.js:3970-3971`), noted but not fixed.

---

## 2. The A25 move (step 1, its own commit, before anything else of package 7)

**Why now.** `SPEC.md` is 448,589 bytes, and item 13 requires `b < 450000` (`tools/spec-check.mjs:518`). That leaves
1,411 bytes, against about 5 KB of package-7 text (§4), so A25's trigger is met (`SPEC.md:2128`).

**What moves.** `SPEC.md` lines 2207–2458, byte for byte (bytes 426,314–448,589, 22,275 bytes): Appendix C, lines
2207–2439 (ending in a blank line and `---`), and Appendix D, lines 2440–2458. Lines 1–2206 (426,314 bytes, ending in
line 2206's `---`) stay.

**`SPEC-MAP.md` (new)** is a header ending in `---\n`, then the 22,275 bytes unchanged. The header is
"# Zed Atlas: spec map" and one paragraph: Appendices C and D of `SPEC.md`, moved unchanged by package 7 under A25; no
rule changed; § numbers and record ids are `SPEC.md`'s; it holds no held-out value. The header has no table row and no
heading that `headings()` (`tools/spec-check.mjs:112-129`) reads as a number, `Appendix X.` or `A<n>.`.

**`SPEC.md` keeps both headings exactly**, as this stub (187 bytes, ending in a newline; `SPEC.md` becomes 426,501 bytes):

```
## Appendix C. Section map, old → new

In `SPEC-MAP.md` (moved by package 7, Appendix A25).

---
## Appendix D. Completeness index

In `SPEC-MAP.md` (moved by package 7, Appendix A25).
```

The keys `App. C` and `App. D` survive for the frozen rule ledger's `13.5.3:ccb437cb` → "current App. C"
(`tools/spec-ledger.json:1621`, item 14) and for the "Appendix C" citations in `tools/spec-check.mjs` (146, 147, 403,
445) and `tools/spec-cite.mjs` (2, 40, 46, 145). Item 14 and the frozen ledger stay untouched.

**Tool changes.** In `tools/spec-check.mjs`, `MAP_FILE = "SPEC-MAP.md"` is exported after line 233 (`EXTRA_CHOICES`),
below the ledger-cited lines 216 and 226. `runItems` reads it with `join(root, MAP_FILE)`, as it reads `SPEC.md` at
line 281. Only the row source changes; targets still resolve against `specHeads`, since the stubs keep both headings
(an `allHeads` would let a deleted stub resolve through `SPEC-MAP.md`'s own headings).
- **Item 7** (403-415): rows from `appendixC(mapText)` (407); targets against `specHeads` (411); fails if the map is missing.
- **Item 8:** the ledger map from `appendixC(mapText)` (441); "Appendix X" still against `specHeads` (430).
- **Item 13** (513-520): the rule is unchanged; the note adds `SPEC-MAP.md`'s bytes, and the failure text says A25's
  trigger is spent, so a further rise needs the user.
- **Items 15 and 16** scan both files (item 15 under D4; item 16 at 568-582).
- **`tools/spec-cite.mjs`** (102-103) builds `citeMap` from `SPEC-MAP.md`; otherwise its report silently marks every
  citation "unknown", and no test runs it. Its comments at lines 2 and 40 say "Appendix C in `SPEC-MAP.md`", edited in
  place. No new flag and no new tool file. **S's step-1 lines add no `§`** (spec-cite counts every `§`,
  `tools/spec-cite.mjs:55`).

**Gate G1** (a scratch script; S runs it, R-S re-runs it):
- **Bytes.** `SPEC.md` is the plan commit's first 426,314 bytes followed by exactly the stub above (426,501 bytes).
  `SPEC-MAP.md` is the header, ending in `---\n`, followed by exactly bytes 426,314–448,589 of
  `git show <plan commit>:SPEC.md` (`Buffer.compare` = 0). `SPEC-MAP.md`'s size is recorded.
- **The map.** `appendixC` (225 rows) and `citeMap` (222 entries) deep-equal the plan commit's; spec-check 17/17, item 7
  still "225 old headings, 225 rows".
- **spec-cite.** The same totals: keep 319, rewrite 76, history 4, manual 301, unknown 0. The `--json` line numbers
  move with the tool edits and are not compared.
- **Scope.** `git status --porcelain` lists only the four files (`SPEC-MAP.md` is untracked until committed, so
  `git diff --stat` would miss it); the hashes are unchanged. C and D stay byte-identical for the rest of the package.

---

## 3. UI design (owner P)

**3.1 Heading** (`src/app.js:5067`):
`` chain.length > 1 && lastI >= 0 ? `Last country reached: ${nameOf(lastI)}` : chain.length ? 'Where it began' : '' ``.
It uses the bare `nameOf` (`:354`) rather than `nameIn` (`:367`), since titles keep the bare name (`SPEC.md:1431`). The
markup (`src/index.html:63`) is unchanged.

**3.2 One step renderer**, after `glyph` (`src/app.js:319`). `stepGlyph(via, k)` maps a via string (`VIA[n]` from
`:196`, or the summary's string) to `origin` (also for step 0, as `:5070` does), `land`, `link`, `sea` or else `air`,
with today's sr-only texts (`:5071`). `chainStepHTML(key, day, g, mode)` gives a *link* step,
`<li class="chain-step"><button type="button" class="chain-link" data-key="{key}">{glyph}<span><span class="sr-only">{how}: </span>{bare name} · D{day}</span></button></li>`,
or a *current* step: today's chip with `aria-current="true"` on the `li`. The `li` stays the list's direct child
(`tools/smoke.mjs:590` counts `#ec-chain > li`). The end card makes every step a link.

**3.3 The panel route.** The markup goes in `src/index.html`, between `#cp-origin` (line 76) and `#cp-chart` (line 77):
`<div id="cp-route-box" class="cp-route" hidden><h3 id="cp-route-title" class="ec-chain-title">Route from patient zero</h3><ol id="cp-route" aria-labelledby="cp-route-title"></ol></div>`.
It cannot go inside `#cp-origin`: that is a `<p>`, and smoke anchors on its whole text (`tools/smoke.mjs:640`, `651`,
`1843`, `2920`).

**Building it.** `routeOf(i)` walks `sim.state.source` from `i` back to −1, guarded by `world.n` steps as
`src/sim.js:3969` is, then reverses. Every walk starts at patient zero: the engine writes source −1 only at seeding,
with via 1 (`src/sim.js:2141`), and every arrival sets a real source (`:3631`). `renderRoute(i, d, fogOn)` runs right
after the `#cp-origin` line (`src/app.js:3846`). It renders only when fog is off, the country is inhabited with
`0 <= firstDay[i] <= d` (`d = viewDay()`), every step has `0 <= firstDay[k] <= d`, and the route has 2 or more steps
(D2). The per-step check is defensive: lineage is written once, at the first arrival (`src/sim.js:3629-3636`).
Otherwise it does `setHTML($('cp-route'), '')` and hides the box. `closePanel` (`src/app.js:3802-3818`) does the same,
after reading `hadFocus`, so a closed panel keeps no route either.

**The steps.** Earlier steps are links, and the open country is `current` (D1); days are `firstDay[k]`, glyphs come
from `VIA[via[k]]`, and names are bare, with no region text. Split and point countries are ordinary steps;
`selectCountry` (`src/app.js:3780-3800`) and `raise` handle points. No route for a country that is uninhabited or not
reached by day d; `#cp-origin` says why (`:4036-4039`).

**When it updates.** `renderPanel` runs on selection, every 250 ms (`panelT`, `:5424`), at once on `setViewDay`
(`:5518`), and on a fog change (`fogRefresh`, `:5882-5899`). The HTML holds no per-frame value, so the `setHTML` memo
(`:73`) keeps the DOM, and with it the focus. A route appears live on its country's first day and disappears when the
view is scrubbed back past it. **Focus rescue:** if the box held focus when it empties, for any reason, `renderRoute`
moves focus to `#cp-name` (tabindex −1, `:3676`). The reasons are a scrub (the arrow keys scrub even from a focused
button, `:5752-5756`), F (`:5765`, `toggleFog` → `setFog`, `:5907-5921`), the reveal toggle (`:5926`) and a new run.

**3.4 Clicking, keyboard, phones.**
- **Panel chips.** A delegated handler beside `#cp-origin`'s (`:3678-3685`) calls `selectCountry(key)`, then focuses the
  new route's last button (the new country's source), or `#cp-name` if there is none: the origin line's "Enter keeps
  walking up the chain". The clicked button has been replaced, so focus must be set.
- **End-card chips.** A delegated handler in `initEndcard` (`:4893`) calls `selectCountry(key, { trigger: b })`, as the
  feed and board do (`:3280`, `:3448`). On desktop the card stays and the chip keeps focus. The panel opens below the
  card in the rail (`src/index.html:61-67`), and `scrollIntoView({ block: 'nearest' })` on it would push the chain
  off-screen: measured on the current build, it scrolls 862 px at 1,440×900 and leaves the chain at y −114.
  So, **on desktop only, and only when the panel's top is below the window**, the handler scrolls `#ec-chain` to the
  top (`block: 'start'`, instant under reduced motion): the chain and the focused chip stay in view, and the panel
  head lands about 137 px below. Tablets keep `selectCountry`'s own scroll (`:3798-3800`) and get no second one. On a
  phone the card closes and the sheet opens with focus on `#cp-close` (`:3792`, `:3750-3756`); closing it brings the
  card back with focus on `#ec-close` (`:3816`), as `tools/smoke.mjs:2746` expects.
- **Keyboard.** Native buttons: Tab reaches them, Enter or Space opens them (`onKey` leaves Space to buttons,
  `:5746-5748`), and the phone Tab trap (`:3765-3776`) includes them. No `title` and no announcement are added.
- **Scrubbing** never re-renders the end card; a country opened while scrubbed back may read "Not reached by day d"
  with no route, as approved.
- **Test hook.** `exposeDebug` (`:6657-6735`) gains `select(key)`, which calls `selectCountry(key)`. It is a test hook,
  not a display surface (the truth-reads row for `exposeDebug` stays as it is).

**3.5 Fog.** The gate is `renderPanel`'s `fogOn = !!v.official` (`:3830`), the origin line's own switch, not `fog.on`.
It turns false after "Show the true map" (`:5926`), with fog off, and after an observer failure (`fogActive`, `:524`);
in all three cases the route shows. In fog the list's HTML is emptied, and `closePanel` empties it too, so no route
name, day, sr-only text or attribute stays in the DOM, with the panel open or closed. The end card stays the truth
(D3). `docs/package-6-truth-reads.md` gains a `routeOf`/`renderRoute` row (a truth read of `source`, `firstDay`, `via`;
emptied in fog and on close; shown with the true map), and its `showEndcard` row (line 61) notes the clickable chips,
which keeps `SPEC.md:1528`'s "lists every other truth read" true.

**3.6 Styles** (`src/styles.css`).
- **Lists and box.** `#ec-chain` (line 1278) becomes `#ec-chain, #cp-route`. The box gets
  `.cp-route:not([hidden]) { display: block; margin: 2px 0 10px }`, guarded like the project's other display rules
  (lines 1327, 1435, 1827).
- **`.chain-link`** resets the base `button` (lines 221-236: a 32 px bordered `nowrap` box): inline-flex, gap 4px,
  `min-height: 0`, padding `2px 7px 2px 5px`, no border or background, inherited font, colour and letter-spacing,
  `white-space: normal`, `text-align: left`, and `var(--surface-2)` on hover. `.chain-step:has(> .chain-link)
  { padding: 0 }` makes the whole chip the target.
- **Tablet** (lines 1882-1904): rows `"asof why"` after `"stats why"` and `"route why"` after `"origin why"`, with
  `#country > #cp-route-box { grid-area: route }` and `#country > #cp-asof { grid-area: asof }` (D6). Today `#cp-asof`
  has no grid area and lands in the first free cell: the hidden `lead` row in a normal fog run, below the panel body
  in the demo; the hidden route row would add another free cell. The pin puts it under the stats, its DOM order and its
  place at other widths. R-P gets screenshots at 1,024 px, fog on and off, before and after.
- **Phone.** `.chain-link { min-height: 44px }` beside line 2020, in both lists (touch targets ≥ 44 px, `SPEC.md:1283`).
  Chips wrap, with no sideways scroll at 320 px.

**3.7 Guide, README, smoke header.** The guide gains one sentence in `guideOfficial`'s "The reveal"
(`src/app.js:6439`): in fog, routes stay hidden, and a country's panel shows its route after "Show the true map". U6-8
reads only that section's values (`tools/smoke.mjs:2050-2080`). The README (owner I, who never opens lines 64–493)
changes at its pre-edit lines 20 (the test count), 52 (a package-7 smoke bullet before it), 54 (the check count), 61
(`--fog-only`: U6-1 to U6-10, U7-12 and U7-13), 547 (Layout: `SPEC-MAP.md` and `docs/package-7-plan.md`) and 601
(fog's "On screen": the route and the true map). P edits `tools/smoke.mjs:22` in place: `--fog-only` also runs U7-12
and U7-13.

**3.8 Cited lines.** P and I add new lines and never edit, delete or relocate a line that
`tools/spec-cite-ledger.json` cites; the shifts that added lines cause are re-pointed (§4.3). Nearest the edits: `src/app.js` 3861 (inside `renderPanel`) and 6750; `test/build.test.mjs` 270 and 272 (inside the
DOM id list: the new ids go on new lines); `tools/smoke.mjs` 17, 639 and 668; `src/styles.css` 634 and 1738;
`README.md` 47 and 49. None of the edits above (`tools/smoke.mjs:22`, `README.md` 20, 54, 61, 547, 601) is a cited line.

---

## 4. Spec changes (owner S, step 4)

**4.1 Sections.** Each change is made in place, or beside the line given.

| Section | Line | Change |
|---|---|---|
| §0.1, §0.2 | 14, 28 | The section map is in `SPEC-MAP.md` (A25); the Spec row lists `SPEC-MAP.md` |
| §4 | 1190 | Package 7's page size |
| §5.3 | 1293 | Rail: `#ec-chain-title`; `#cp-route-box` (`#cp-route-title`, `#cp-route`) after `#cp-origin` |
| §5.6 | after 1392 | A route bullet: by view day; steps as on the end card; link buttons and the current step; none for patient zero (D2); hidden in fog and emptied on close |
| §5.6 | 1420 | `#ec-chain`: the heading "Last country reached: {Name}" or "Where it began"; link-button chips; glyphs for origin, plane, footprints, boat and fixed link. Today's text says "plane or footprint", but the code draws five (`src/app.js:312-318`) |
| §5.6 | 1431 | The route heading and the panel's route steps keep the bare name |
| §5.7, §5.8 | 1461, 1497 | Keyboard paths: the panel route and the end card's chain. The guide's route sentence |
| §5.9 | 1537, 1543 | Panel row: no route in fog; on tablets the "as of" line sits under the stats (D6). The reveal: the true map shows routes |
| §7.1, §7.6 | —, 1809, 1834–1837 | U7-B. `--fog-only` runs the U6 checks and U7-12, U7-13. Each of U7-1, U7-2, … U7-13 named on its own (item 11 matches each id with `idIn`, `tools/spec-check.mjs:497`), and the new count |
| §7.8 | 1862–1881 | Item 6: A25–A29. Items 7, 8, 13, 15 and 16, and §7.8.1, name `SPEC-MAP.md` |
| §8 | 1909, after 1933 | "a spread chain headed by the last country reached, whose steps open their countries"; a "Route (package 7)" block pointing to this plan's §7 and to A29 |
| A25, A29 | 2125–2130, after 2155 | A25: "Applied by package 7 on 2026-10-13". A new A29, "Package 7: the route from patient zero in every country's panel": decided by the user ("go ahead" and D1–D6, 2026-10-13); after a failure: no; the decisions; `src/sim.js` and `src/official.js` unchanged; room from A25; history in this plan |

`DECISION_RECORDS` gains `["A29", "route"]`, appended in place on `tools/spec-check.mjs:224`. Line 217's comment is
extended in place.

**4.2 Size.** About 5–6 KB: the U7 bullet about 1.6 KB, A29 about 1.1 KB, and the rest small. `SPEC.md` lands near
432 KB. **S stops if package 7's own text (beyond the move) exceeds 8,000 bytes.**

**4.3 Ledgers.** The rule ledger stays frozen (A28). Under D5 a scratch script re-points the citation ledger: it maps
each entry's line through `git diff -U0 <plan commit> -- <file>`, requires the new line's text to equal the old one
(`git show <plan commit>:<file>`) and stops if a cited line changed or was deleted, changes only `line` values, and
writes `JSON.stringify(o, null, 1) + "\n"`. It prints only `file:line` pairs, never a line's text; it reads the
README's lines 64–493 only in memory. Never re-point by trial until item 8 passes: item 8 checks only `includes`
(`:452`), so a wrong line carrying the same citation would pass. It runs once P's files and the README are final
(step 4), and again after any later edit to them.

---

## 5. Tests

**Ids.** As in package 6, build tests are named in `test/` and smoke checks are `U7-n`. Item 11 requires every
`U<n>-<n>` id of `tools/smoke.mjs` to appear in SPEC §7 (`tools/spec-check.mjs:485-500`), so S-1 fails on exactly the
new ids until S writes §7.6.

**Build test** (`test/build.test.mjs`, owner P). **U7-B**, a new subtest: the route box's markup is exact and sits
between `#cp-origin` and `#cp-chart`. The DOM id list (lines 252-274) gains `cp-route-box`, `cp-route-title` and
`cp-route`, each exactly once, on new lines. `npm test` goes from 235 to 236 tests in its parallel phase; test 12 is
unchanged.

**Smoke** (`tools/smoke.mjs`, owner P). Fixtures: the demo, the hash page and `Z2-GBR-1-I02130A2045102` (air, land,
sea, fixed link, point and split countries), plus two codes from the UI mapper's scratch run that P confirms:
`Z2-GBR-2-I02130A2045102` (its last country takes "the") and `Z2-ISL-1-75562253245102` (contained in one country).
Every check recomputes its facts from the page. **The one edited existing check:** `'#ec-chain-title'` leaves
`articleChecks`' running-text selector (line 651). The heading is a title, and titles keep the bare name by rule
(`SPEC.md:1431`); U7-1 checks it exactly, so this follows the rule rather than loosening a check.

| Id | Where | Asserts |
|---|---|---|
| U7-1 | `endcardChecks` (desktop, phone, hash: ×3) | The heading reads "Last country reached: {bare name of the chain's last step}" for 2 or more steps, otherwise "Where it began". It never contains "How it reached". |
| U7-2 | `endcardChecks` (×3) | One `#ec-chain > li` per summary step, each with one `button.chain-link[type=button][data-key]`. Its key, its visible text without `.sr-only` ("{name} · D{day}"), its glyph class (origin first) and its sr-only prefix all match `outcome.summary.chain`. |
| U7-3 | Route page (GBR-1, 1,440×900, run to the end) | Every reached country is opened with `ZedDebug.select(key)`. Its route equals the walk of `state.source` (keys, days, glyphs), and the days never decrease. Each step's visible text without `.sr-only` is "{bare name} · D{day}", and its sr-only prefix matches its glyph. Every step but the last is a button; the last has `aria-current` and no button. The last-reached country's route equals `#ec-chain` (keys, days, glyph classes). No route for patient zero (D2), an unreached country or an uninhabited one. It asserts that the run showed all five glyph kinds, a point country and a split country. |
| U7-4 | Route page | Scrub cut on the deepest route (first day f): `view(f−1)` shows no route, an empty list and "Not reached by day f−1", and `view(f)` shows the route. Over sampled days and countries, the route shows exactly when `firstDay ≤ d`. With a chip focused, ← past f leaves focus on `#cp-name`, never on BODY. |
| U7-5 | Route page | A mouse click on a panel chip (step 0, then a middle step) opens that country, whose route is a prefix of the old one. Focus goes to its last route button, or to `#cp-name` at patient zero. |
| U7-6 | Route page, at 1,440×900, 1,280×800 and 1,024×768 | With the panel closed, clicking a middle end-card chip opens its country while the card stays shown; the chip keeps focus, and both the chip's rect and the panel's top are inside the window. Enter on a Tab-focused end-card chip, and Space on a panel chip, open their countries. At 1,440: after walking up by panel chips, Esc closes the panel and focus returns to the end-card chip (`src/app.js:3750-3763`). |
| U7-7 | Fresh GBR-1 page | Live: a country whose first day fy is 2 or later has no route at `runTo(fy−1)`. After `runTo(fy)` and 350 ms, its route shows without re-selecting the country. With one of its route chips focused during live play, `document.activeElement` stays the same node over at least 3 `panelT` ticks (the `setHTML` memo, `src/app.js:73`). |
| U7-8 | GBR-2 and ISL-1 pages (one check) | The heading uses the bare name when the last country takes "the"; a one-country chain reads "Where it began" with one chip button. Each page asserts that it still exercises its case. |
| U7-9 | Phone, 390 px | On a 7-step route (`scenarioCode(page, '840', 'sprinter', 3)`), every `.chain-link` in the sheet and on the card is at least 44 px tall. There is no horizontal overflow at 390, 375 or 320 px. Tapping a route chip opens its country in the sheet. |
| U7-10 | Phone | Tapping an end-card chip hides the card and opens the sheet, with focus on `#cp-close`. Esc brings the card back, with focus on `#ec-close`. |
| U7-11 | Tablet, 1,024 px | The route box sits in column 1, between `#cp-origin` and `#cp-chart`, and does not overlap `#cp-why`. In fog, `#cp-asof` sits between the stats and the origin line, in a normal run and in the demo (D6). |
| U7-12 | `fogMain` (its own context) | On its fog page it picks a silent reached country and an announced one, neither patient zero and each with a route of 2 or more steps (the most populous such, ranked as `leakScan` ranks, `tools/smoke.mjs:2133-2141`), and asserts both were found. Live and scrubbed, the box is hidden and the list empty; at the end with fog on, still hidden. `#ec-reveal-map` shows the route, equal to the walk, and pressing it again empties it. In true-map mode with a route chip focused, F empties the route and focus lands on `#cp-name`. `setFog(false)` mid-run shows the route. End-card chips are buttons in fog, and one opens a panel with no route. After the panel closes, `#cp-route` is empty. |
| U7-13 | `fogMain` | The leak check for U7-12's silent country: `#country`'s text outside `[data-regional]`, and its `title`, `aria-label` and `aria-valuetext` values, hold no `.chain-step`, no "· D<n>" chip text and no name of an earlier step of its route. Every country name is matched longest first and blanked once seen, as `articleChecks` does (`tools/smoke.mjs:650-660`), so Niger is never found inside Nigeria; only earlier-step names count as hits. The open country's own name is not checked (`#cp-name`, `src/app.js:3824`, and `#cp-note`, `:4385`, show it). Any exemption is listed in the detail; none is expected. |

**Count.** U7-1 and U7-2 run three times each; U7-3 to U7-13 run once each (U7-8 is one check over both pages):
17 new checks, 265 → 282, or 264 → 281 without the conditional last-stand check (`tools/smoke.mjs:605-613`). The run
takes about 20–40 s longer.

**Acceptance runs** (§7): `npm test` three times (it includes the identity tests), the smoke twice,
`node tools/spec-check.mjs` (17 of 17) and the hash gates. Never run the smoke, a build or a browser during `npm test`
or `test:perf`: test 12 measures wall-clock time.

---

## 6. Builders, ownership, order of work

| Builder | Files (one builder per file at a time) |
|---|---|
| **S (Spec)** | `SPEC.md`, `SPEC-MAP.md` (new), `tools/spec-check.mjs`, `tools/spec-cite.mjs`, `tools/spec-cite-ledger.json` |
| **P (Page)** | `src/app.js`, `src/styles.css`, `src/index.html`, `test/build.test.mjs`, `tools/smoke.mjs`, `docs/package-6-truth-reads.md` |
| **I (Integration)** | `README.md` (outside lines 64–493), the acceptance runs, the final `npm run build` |
| **Reviewers** | **R-S** re-runs G1 and reviews the tool diff. **R-P** reviews the UI on desktop, tablet and phone, in both themes, with reduced motion, by keyboard only, and in fog. A final reviewer reviews the whole package. |

Nobody edits `src/sim.js`, `src/official.js`, `tools/baseline-v*/`, `data/**`, `SPEC-HISTORY.md`,
`tools/spec-ledger.json`, any engine or observer test, any frozen results file, or any held-out reference, with one
exception: the two held-out references' `exposures`, appended only by the orchestrator with the existing writer
(`tools/heldout-refs.mjs`), as in every recent package. `dist/index.html` is left alone until step 5.

0. **The plan.** The orchestrator commits this plan, and D1–D6 go to the user (answered in §0.1).
1. **S: the A25 move** (§2), and nothing else; D4's line goes in with it if D4 is answered by then, else in step 4.
   Once G1 passes and R-S has reviewed it, the orchestrator commits it on its own. **Nobody else writes a file until
   this commit lands**: P's edits would break G1 (item 8's ledger lines, item 11's ids, the spec-cite totals, the scope check).
2. **P**, after the move commit and the answers to D1–D3 and D6, builds §3, U7-B and U7-1 to U7-13. P cites only
   headings that already exist (A29 has none until step 4). It builds only into a scratch directory with
   `build({ outFile })` (`build.mjs:198`), never `npm run build`, runs the smoke there (`--url file://…/preview.html
   --shots <scratch>`), and reports the page size and smoke time. **G2:** `npm test` passes, except S-1, which may fail
   only on item 8's ledger entries for P's files and item 11's U7 ids; the smoke passes twice; the hashes are
   unchanged; the scratch page is ≤ 1,210,000 bytes; R-P has reviewed. P then freezes its files.
3. **I: the README** (§3.7), with the counts from G2.
4. **S**, after the answer to D5: §4.1, A29 and the tool lines, then the re-point (§4.3) over P's files and the README.
   **G3:** 17/17, with the bytes added reported.
5. **I:** `npm run build` (which rewrites the tracked `dist/index.html`), then the §7 runs and `ps -A -o pid,command`.
   Any later edit to P's files or the README repeats the re-point, G2 and G3.
6. **Only after the user approves:** merge to `main`, tag v9, and republish to the same artifact link.

---

## 7. Acceptance list and stop-and-report rules

**Acceptance (all must hold):**
1. **Hashes and diff.** `shasum -a 256 src/sim.js tools/baseline-v7/sim.js src/official.js` gives `31d82f46…` twice,
   then `20917397…`. `git diff <plan commit> --stat` and `git status --porcelain` list only §6's files, `SPEC-MAP.md`,
   `dist/index.html`, the two references' `exposures` (§6's exception), and `docs/package-7-plan.md` only if the D1–D6
   answers are recorded in it after the plan commit.
2. **The move.** G1 held at the move commit, and `SPEC-MAP.md` has not changed since.
3. **`npm test`** passes three times: 236 tests, then test 12 alone. P6-0, P5-1, P6-1I and S-1 pass.
4. **Spec-check** passes 17/17. `SPEC.md` is under 450,000 bytes (about 432 KB), and `SPEC-MAP.md`'s size is reported.
   A29 is recorded, and A25 is marked applied.
5. **The smoke** passes every check twice (282, or 281 without the last stand). Every pre-package check is unchanged
   except §5's selector.
6. **The build** keeps the scores fresh (`stale: false`). The page is ≤ 1,210,000 bytes (this plan's bound, §0; the build's limit is 2 MB),
   and makes the same external requests.
7. **The README** has the new counts, the package-7 smoke bullet, the `--fog-only` line and the Layout row.
8. **Held-out files.** None was read after the plan commit (reads before it are in §8). Any read is logged in both
   references' `exposures` by the orchestrator, as in package 6 (its §11 item 10). This covers `SPEC-HISTORY.md`, the
   README results sections, `tools/realism-v*.json` from v5 on, `dist/`, and any capture of the guide's held-out rows.
9. **Processes.** No background process is left.

**Stop and report to the user when:**
- `src/sim.js` or `src/official.js` would need to change, or a hash differs;
- the move is not byte-pure, or 17/17 needs a rule change or a check change outside A25's list and D4;
- a pre-package smoke check other than §5's selector would have to be loosened, or fails with fog off;
- route text or a route attribute is in the DOM in fog, with the panel open or closed, or a route step's first day is
  after its country's (§3.3);
- the re-point finds a cited line whose text changed, or an edit would have to touch a cited line (§3.8);
- S's text adds more than 8,000 bytes, or the page exceeds 1,210,000 bytes.

---

## 8. Record

**Verified by reading:** the code lines cited above (the planner; `src/sim.js` read only); `SPEC.md` §0, §4.1,
A25–A28 and the C/D boundaries (bytes measured); the per-file ledger counts; the hashes on 2026-10-13, on a clean tree.
`SPEC-MAP.md` and `docs/` are not maintained files (`tools/spec-check.mjs:167-175`), so item 8 never reads their §
text. The finaliser re-checked the critics' citations it relied on, the ledger's cited line numbers (numbers only),
`README.md` lines 58–62 and the stub's byte count; it opened no held-out file.

**Assumed from the mappers' scratch runs (not re-run):** a source always arrives before its child (0 violations in 4
full runs); routes run 3–4 steps at the median and 5–7 at most; the fixture facts of §5. The checks recompute all of
these, and §7 stops if any fails.

**Exposure notice, for the orchestrator to decide whether to log** (all before the plan commit):
- The planner grepped `tools/realism-v7.json`, a held-out file (`SPEC.md:52`), for `simSha256` and `zdataSha256`;
  only those two hash lines were printed (no row, no held-out value).
- The spec mapper's mis-filtered grep printed 8 non-held-out lines of `SPEC-HISTORY.md` (5, 5400, 5401, 5442, 5527,
  5539, 5540, 5666).
- The behaviour critic ran two scratch puppeteer probes on `dist/preview.html` (`dist/` is listed in §7 item 8). They
  printed only element rectangles and the fog and demo flags: no page text, no guide row. No process was left.

**Git:** read-only commands only, by planner, critics and finaliser (`status`, `log`, `branch`, `tag`, `show --stat`).

**The orchestrator's corrections before the commit** (2026-10-13):
- **Page bound.** §0, §6 G2, §7 item 6 and the stop rule said SPEC caps the page at 1,200,000 bytes. That was package
  6's own acceptance bound; the standing limit is the build's 2 MB. This plan sets 1,210,000 bytes (§0).
- **Exposures.** The notice above was incomplete: the mappers' greps also printed README results-section lines and
  two more `SPEC-HISTORY.md` lines. The orchestrator checked the agents' transcripts in memory (line numbers and
  booleans only): no printed line names SARS or mpox, and the lines that name them carry no decimal, interval or ρ. All
  of these reads are logged in one entry appended to both references' `exposures` (33 → 34) with the writer's format,
  in the plan commit.

---

## 9. Review

Two independent critics reviewed the 346-line draft: behaviour (B) and process (P), both "sound with amendments". The
finaliser applied every must and recorded the rest below. Dropping the unknown-source check renumbered the smoke ids:
the draft's U7-9 to U7-14 are now U7-8 to U7-13.

**Must**
- **B-M1, applied** (§3.4, U7-6): the panel's `block: 'nearest'` scroll put the focused end-card chip off-screen
  (862–885 px, measured); desktop now scrolls `#ec-chain` to the top, only when needed; tablets keep their own scroll.
- **B-M2 / P-M5b, applied** (U7-13): the leak check skips the open country's own name (`src/app.js:3824`, `:4385`)
  and matches earlier-step names whole, longest first (`tools/smoke.mjs:650-660`).
- **P-M5a, applied** (U7-12): `leakScan`'s pick is often patient zero, which has no route (D2); the picks now exclude
  it, need 2+ steps, and are asserted found.
- **P-M1, applied** (§6 steps 1–2): the move runs alone; nobody writes a file until its commit lands
  (`tools/spec-check.mjs:444-452`, `494-499`; `tools/spec-cite.mjs:106-142`).
- **P-M2, applied** (§4.3, §6 steps 3–4, D5): the README is edited before the re-point, which covers it and prints
  only `file:line`.
- **P-M3, applied, then corrected by the orchestrator** (§0, §6 G2, §7): the critic read 1,200,000 bytes as a standing
  SPEC cap. It is package 6's own acceptance bound (`SPEC.md:1190`); the standing limit is 2 MB. Package 7 sets 1,210,000.
- **P-M4, applied** (§6, §7 items 1 and 8): the references' `exposures` are carved out for the orchestrator, as
  `cf6593c`, `b8d8fec` and `003daa1` did; item 8 is scoped to after the plan commit.

**Should**
- **B-S1 / P-S3, applied** (§1, §3.6, §4.1, U7-11, D6): `#cp-asof`'s placement corrected and recorded as a fog change.
- **B-S2, applied** (§3.3, §3.5, U7-12, §7): `closePanel` empties the route.
- **B-S3, applied** (§3.3, U7-12): the focus rescue covers scrub, F, `setFog`, the reveal toggle and a new run.
- **B-S4, applied** through P-M1 (§6).
- **P-S1, applied** (§2): no `allHeads`; items 7 and 8 change only their row source.
- **P-S2, applied** (§3.7, §4.1): `--fog-only` text at `SPEC.md:1809`, `README.md:61`, `tools/smoke.mjs:22`.
- **P-S4, applied** (U7-3): five glyph kinds, point and split countries, visible text and sr-only prefix asserted.
- **P-S5, applied** (U7-7): focus survives 3 `panelT` ticks.
- **P-S6, applied** (§3.8): cited lines listed; P and I never edit them.
- **P-S7, applied** (§2): the stub as an exact literal (187 bytes), `git status --porcelain`, no new `§` in step 1.

**Could**
- **Applied:** B-C1 (the unknown-source chip, its CSS and check dropped: source −1 comes only with via 1,
  `src/sim.js:2141`, `:3631`; it also saves page bytes); B-C2 (`ZedDebug.select` in §3.4); B-C3 (U7-3 compares with
  `#ec-chain`); B-C4 (U7-6's Esc walk); B-C6 (§8); P-C1 (`MAP_FILE` after line 233); P-C2 (§4.1); P-C3 (§6 step 2);
  P-C4 (§5: 17 checks, 282 or 281); P-C5 (§7 item 1); P-C6 (`tools/smoke.mjs:605-613`); P-C7 (§2).
- **Partly applied:** B-C5 / P-C8 (length). §8 and the review are condensed and the unknown-source path is gone, but
  the U7 rows are not merged (one id per behaviour keeps the stop rules and the count traceable), and the critics'
  amendments added lines; the plan is 435 lines, above the 300-line target.

**Decisions.** B backed D1–D3 and raised the tablet pin (now D6). P judged D3 a genuine user decision (it now states
the literal reading) and asked D5 to name the README (done). P's page-budget question is not asked: the plan keeps the
existing cap, and the user decides only if it is exceeded (§0).
