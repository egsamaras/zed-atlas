# Package 12: government-network readiness. The plan

Status: **final: revised on 2026-10-18 after the user dropped Arabic and French, reviewed by two critics and finalised
the same day (§13); ready for Claude's delegated answers (§0.1) and the plan commit**

§0 is to be answered by Claude under the user's delegation; the orchestrator records the answers in §0.1 and commits this
plan as `docs/package-12-plan.md`, with the planning exposure entry (§12.2–§12.4), on a branch `package-12` created from
**package 11's accepted head**, before any code. Only then may any code change.

**What this revision is.** The draft of 2026-10-16 (`/Users/stratos/Documents/package-12-plan-draft.md`, 2,105 lines, 38
decisions K1–K38) planned four parts: no external requests, an offline build, accessibility, and Arabic and French. It was
written before package 11 (pathogen mode) was built. On 2026-10-18 the user decided, in their own words, **"we should drop
arabic and french for now"**. This revision applies that decision. Every localisation part is removed or deferred (§5). The
decisions that only served localisation, or that package 11's build has since settled, are dropped, and the rest are
renumbered in their original order: 21 decisions, K1–K21, with §0.2 mapping old numbers to new. The sizes and the cost are
re-derived without translation tables (§6). The dependency, offline and accessibility work is kept complete. The original
draft stays unchanged, as the starting point of a later localisation package (§5.1, B.2). **The quoted words are the
user's; the conditions for reviving each language (a partner's pilot commitment and a native public-health reviewer for
Arabic; a francophone partner for French) were relayed with the decision by the orchestrator** and are recorded as relayed,
for the orchestrator to confirm at the plan commit (§9 step 0) and for the user's end review (B.2). **Decision numbers
written "first-draft Kn" (and likewise for tests and smoke checks) are the first draft's; bare numbers are this plan's
(§0.2 is the key).**

**Its basis.** The first draft built on four mappers (build and dependencies; strings; layout and accessibility; government
context), two competing designs (**variants**: one source tree, two outputs; **one-page**: one self-contained page for every
viewer) and a judge, whose verdict is followed: the base is **variants** (25 of 30 against 19.5). Two critics then reviewed
it (the first draft's §13; §13.3 below maps their surviving amendments to this plan). Two further critics reviewed this
revision (§13). The judge's corrections 1–3 carry over (K4's hash-and-hide rule, K7's viewer-gated SRI, §2.4's outputs
as build configurations); correction 4 (trilingual static notices) is void, because the notices are now English. Of the
grafts from one-page, request interception on every page carries over; the localisation grafts (the guide's rendered-hash
test, search folding) went with localisation. The critics' amendments carry over wherever they concern what remains: axe's
configuration and pass rule, the `e.code` matcher and `exKey`, the hoverable story tip, the damaged-file notice, the
reproducible `builtAt`, the protected-range hygiene, the probe page for SRI, the hash-and-hide rule, the three identity runs,
the README line rule, the supply-chain wording and the stop rules.

**Its facts.** This revision re-checked what package 11 built (§1.6) and re-located the main anchors by token on the
package-11 working tree (`40f93ea`, 2026-10-18; package 11 is being finished there by other agents, so the tree was read and
never written). Line numbers are that tree's where §12.1 lists them as re-located, and the original draft's (package 10's
working tree) elsewhere. **The tree moved while this revision was reviewed:** package 11's builders edited `src/app.js` from
9,680 to 9,695 lines, so most `src/app.js` citations after about line 1500 are now about 15 lines lower (for example
`guideRealism` 6938 → 6953, `exSaveFile` 9546 → 9561); citations the critics and finaliser re-took are marked as on the
9,695-line tree. **Builders re-locate every citation by its text (or function or selector name) on package 11's accepted
head, and never by a number in this plan.** Nothing in the repository was changed.

**The request (the user's programme).** Zed Atlas becomes a **training and tabletop-exercise tool** that governments and
WHO can use, **never a forecasting tool** (package 10's intended-use statement, `docs/package-10-plan.md:80-88` and §2,
`:648-682`; `ZExercise.USE`, `src/exercise.js:42`). Package 12 is **government-network readiness without localisation**:
1. **No external requests.** Today the page loads d3 7.9.0 from cdnjs, topojson-client 3.1.0 from jsDelivr
   (`CDN_SCRIPTS`, `build.mjs:62-64`; `src/index.html:167-168`) and Google Fonts, Archivo and Newsreader
   (`src/index.html:2-4`). Government networks often block CDNs. They are vendored, verified by published hashes, with
   their licences recorded.
2. **An offline build:** one complete standalone HTML file that works from `file://` on a locked-down Windows machine in
   Edge or Chrome, with its own size limit, downloads and clipboard fallbacks that work offline, its own storage prefix and
   a Content-Security-Policy, while the artifact fragment keeps working.
3. **Accessibility:** a WCAG 2.2 AA audit and its fixes: the countries table as the map's non-visual equivalent, keyboard,
   screen reader, contrast in both themes, reduced motion, reflow and zoom to 200–400%, target size, and an automated
   axe-core scan.
4. **Arabic and French: dropped for now by the user's decision of 2026-10-18** ("we should drop arabic and french for
   now"). **As relayed with that decision** (the orchestrator's brief, not the user's quoted words; confirmed or corrected
   at the plan commit, §9 step 0): Arabic becomes its own later package once a partner commits to a pilot and can supply a
   native public-health reviewer; French likewise if a francophone partner appears. Both stay an open choice for the user
   (§5, B.2).

Package 13 follows (methods write-up, modeller review, licence).

**The delegation** (package 10's, 2026-10-15): "go ahead. finish all steps without asking my feedback. I will review at the
end. I trust you and you know what I want us to achieve."
- §0 lists each decision with its options and a recommendation. The orchestrator answers each, recorded as **"decided by
  Claude under the user's delegation"**, for the user's end review. It takes the conservative recommendation unless this
  plan gives a reason not to.
- Where options differ, the conservative one is preferred:
  - `src/sim.js` and `src/official.js` do not change (frozen; identity tests);
  - **the page in the artifact viewer behaves as at package 11's acceptance**, except for the accessibility fixes listed in
    §1.2 (E1–E17 and E2b);
  - an exercise record replays exactly and is the same bytes in either output;
  - nobody reads held-out material.
- The relayed request is not read as the user's approval of any particular option.
- **The localisation decision is the user's own**, not one of Claude's delegated answers. Its quoted words are recorded
  (§5.1, A36), not re-asked, and nothing in this plan reopens it. The revival conditions are recorded separately, as relayed
  with it, and stay open for the user's end review (B.2).

Contents: 0 decisions · 1 scope and guarantees · 2 dependencies · 3 the offline build · 4 accessibility · 5 localisation:
deferred · 6 cost and size · 7 spec, README and ledger · 8 tests · 9 builders and order · 10 acceptance and stop rules ·
11 later packages and known limits · 12 record · 13 review.

Words used throughout:
- **Fragment:** `dist/index.html`, the artifact fragment (no doctype, head or body), and `dist/preview.html`, which wraps it.
- **Offline file:** `dist/zed-atlas-offline.html`, the complete standalone document.
- **Output:** either of the two. Both come from one source tree and one build run.
- **Protected range:** source text nobody prints or edits (§4.7): the guide's realism builder with its helpers, its call
  lines, and package 11's pathogen "what was checked" body.
- **Held-out preset surfaces:** package 11's SARS-like and mpox-like preset blurbs, sources and caveat, and the mpox-like
  orders pre-selection reason (`docs/package-11-plan.md:1384-1391`; §6.9, `:1499-1504`), and (K4) every other string shown
  only when one of those two presets is selected.
- **S11:** the fragment's size in bytes at package 11's accepted head, measured at G0.

---

## 0. Decisions (to be answered by Claude under the user's delegation)

There are 21 decisions. They are the first draft's K1–K38 less the 17 that only served localisation or that package 11's
build has settled, renumbered in their original order (§0.2 has the mapping and what was removed). Every option and reason
that concerned Arabic or French is gone; the sizes are re-derived (K16, §6). Each decision has options and a
recommendation; the points that standing rules already decide are listed at the end and are not asked.

**K1. What the artifact fragment carries.**
- **(a)** Today's page with package 12's fixes; the two CDN scripts with Subresource Integrity (SRI, K7); the Google Fonts
  link unchanged.
- **(b)** A self-contained fragment: the full d3 inlined (+287 KB) or a d3 subset (+66 KB), plus the fonts inlined
  (+248 KB).

*Recommendation: (a).* The offline file meets requirement (1) for governments; the claude.ai viewer is itself an external
service, so a fragment that still uses two pinned CDNs and Google Fonts costs a locked-down network nothing it had. The
fragment keeps at least 537,152 bytes of headroom for package 13 against its hard limit while it stays under the
1,560,000 ceiling, and at least 497,152 bytes under §10.2's end state for a high S11 (K16). **The plan states plainly,
here and in the README and SPEC: the literal "no external requests" holds for the offline file only.** The fragment's
external requests stay exactly two scripts (now with SRI) and Google Fonts.

**K2. d3 in the offline file.**
- **(a)** The full `d3.min.js` 7.9.0, byte-identical to the CDN file, and `topojson-client.min.js` 3.1.0.
- **(b)** The UMD subset (d3-array 3.2.4, d3-geo 3.1.1, d3-timer 3.0.1, d3-ease 3.0.1, topojson-client; 65,822 bytes),
  after a parity probe against the full file.
- **(c)** A bundler (rollup or esbuild).

*Recommendation: (a).* Same bytes as the CDN, checkable against three published hashes; no behaviour risk and no parity
probe. It costs about 221 KB more than (b), which the offline file's bound absorbs (§6). (b) is the descope step of K16.

**K3. Fonts in the offline file.**
- **(a)** Archivo variable (width and weight axes, latin subset, 90,104 bytes) and Newsreader static 400, 600, 700 and
  400 italic (latin subset, 94,492 bytes together): about 248 KB as base64 `@font-face` rules.
- **(b)** Newsreader as a weight-axis variable font instead of the statics (+37 KB).
- **(c)** System fonts only.

*Recommendation: (a)*, with a **G0 check** (§9): a scratch probe reads the computed `font-weight` and `font-style` of every
element whose font is Newsreader, over the smoke's states in both themes and both modes. If any roman weight other than 400,
600 or 700 (or 700 and above, which clamps to 700 today) or any italic weight other than 400 renders today, take (b).
Facts behind it: Google is asked for italic at weight 400 only (`src/index.html:4`), so the callout's italic 500 (a
`src/styles.css` rule the first draft found at `:774`) already renders as italic 400 (inferred from the CSS font-matching
rules; the G0 probe confirms). The fragment's fonts are unchanged under every option. Without translation tables the offline
file has room for (b) if the probe calls for it (§6). **Honest limit:** the statics have no optical-size axis, so the
offline file's large Newsreader headlines may differ slightly from the fragment's (R-P compares; B.1).

**K4. Package 11's held-out preset surfaces in package 12's captures, probes, scans and reviews** (the judge's correction 1;
the first draft's translation half of this decision went with localisation).
- **(a)** The SARS-like and mpox-like blurbs, sources and caveat, the mpox-like orders pre-selection reason
  (`docs/package-11-plan.md:1384-1391`), and **every other string shown only when one of those two presets is selected**
  are treated like `#g-real` in package 12's own captures, probes, screenshots, scans and reviews: the English-identity
  fixture holds only a sha256 of each such element's text; every probe hides them (`visibility: hidden`, checked by
  `getComputedStyle`) before any screenshot or layout read; axe excludes them and its output stays rule ids and selectors;
  reviewers see them hidden. The four preset **labels** are ordinary text. No check, screenshot or reviewer runs a
  SARS-like or mpox-like world. **One rule for where they appear without being run** (they are rendered whenever their
  container is: the preset group shows every preset's label and blurb at once; the guide lists the presets with their
  sources, package 11 §6.5; exercise strain cards show a strain blurb): this rule applies there too. Revisited in package 13.
- **(b)** As (a), but showing them (never running them) is permitted in package 12's captures and reviews.

*Recommendation: (a).* Package 11 §6.9 bans running those worlds only **before** its held-out measurement, which is now done
(its step 8, gate G7, `7d890c4`), and lets its trainer walk both presets afterwards, so (b) would be defensible. (a) is the
more conservative rule at small cost (a hash and a hiding step) until package 13 revisits the surfaces.

**K5. Storage on `file://`.**
- **(a)** In the offline file every key gets the per-version prefix `zed-offline-12.` (so `zed.exercise` becomes
  `zed-offline-12.exercise`); the page says that the saved record (the report sheet's "Save record", which writes
  `zed-atlas-record-<planHash>.txt`), or the copied record text, is the durable record (there is no `.json` record, §3.6);
  package 10's controls that clear the saved exercise stay as they are: the resume banner's two-press "Discard" and its
  "Leave", which call `exDrop` (located by name), and `docs/offline.md` names them.
- **(b)** A per-path namespace (lost when the file is moved or renamed).
- **(c)** Keys unchanged.

*Recommendation: (a).* Chrome 155 shares one `file://` store between every local HTML file in a profile (build mapper's
probe); MDN calls the behaviour undefined; DISA STIG session-only storage and `ClearBrowsingDataOnExit` can wipe it at exit.
The fragment's keys are unchanged. A later offline version (package 13's would use `zed-offline-13.`) starts with empty
storage; the exported record carries a session across (B.1).

**K6. The offline file's Content-Security-Policy.**
- **(a)** A `<meta http-equiv="Content-Security-Policy">` in `<head>`: `default-src 'none'; script-src` with one `sha256-`
  hash per inline script (10, §2.4); `style-src 'unsafe-inline'; font-src data:; img-src data: blob:; base-uri 'none';
  form-action 'none'`; plus `dist/zed-atlas-offline.headers.txt` with the same policy as an HTTP header (and
  `frame-ancestors 'self'`, which a meta policy cannot carry) for intranet servers.
- **(b)** Also hash the styles (rewriting the four `style="` attributes that `src/app.js` writes, located at G0).
- **(c)** No CSP.

*Recommendation: (a).* A browser-enforced proof that the file makes no request; the mapper's prototype ran with 0
violations.

**K7. SRI on the fragment's CDN tags** (the judge's correction 2).
- **(a)** Add `integrity` and `crossorigin="anonymous"` to both tags, **gated at G1 on a real check inside the claude.ai
  viewer** (sandboxed, origin `null`): a **minimal probe page**, written by the orchestrator as a fragment like the real
  one, holding only the two exact tags (the same `src`, `integrity` and `crossorigin` as the build emits) and a few inline
  lines that write `typeof d3.geoPath`, `typeof topojson.feature`, any `error` event, `document.documentElement.lang`,
  `document.title` and whether the page is framed (`window.self !== window.top`) into the page (the last three support
  §4.2's 3.1.1 and 2.4.2 rows for the viewer, which otherwise rest on `PREVIEW_HEAD`'s comment); published once as
  a private test artifact (artifacts start private; its URL recorded in A36 for the user's end review, never shared,
  never the live artifact); plus the local sandboxed-iframe wrapper around the real scratch build. **No build of the page
  is ever published for this check:** the fragment embeds `window.ZREALISM` and the guide's realism code, and the
  Artifact tool requires reading a whole file before publishing it, which would be a held-out read. If the viewer rejects
  either script, ship today's tags unchanged and record why. If cdnjs's `d3.min.js` bytes differ from npm's, the d3 tag
  moves to `https://cdn.jsdelivr.net/npm/d3@7.9.0/dist/d3.min.js`, whose bytes are npm's.
- **(b)** The local wrapper only; the viewer check left to the user's republish.
- **(c)** Tags unchanged.

*Recommendation: (a).* If the session's policy refuses the private publish, fall back to (b) and record it.

**K8. The accessibility scanner.**
- **(a)** axe-core 4.13.0 (released 5 Aug 2026; MPL-2.0), a tools-only devDependency pinned with its lockfile integrity and
  a recorded sha256 of `axe.min.js`, its tarball verified by `vendor-fetch` and then installed **by registry version**
  (§2.3); run with `runOnly` tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`, and **every rule that carries a
  WCAG A or AA tag but is off by default** (the WCAG 2.2 rules such as `target-size`, and experimental rules such as
  `label-content-name-mismatch` for 2.5.3 and `css-orientation-lock` for 1.3.4) enabled by name from `axe.getRules()`
  at run time and asserted to have run; plus a separate `best-practice` run; the pass rule is **zero violations of any
  WCAG-tagged non-experimental rule at any impact, and zero serious or critical best-practice violations**, outside the
  waiver list (§4.5); violations of experimental rules and `incomplete` results are counted per rule id and each is
  resolved by R-A; its output is limited to rule ids, impacts and selectors; `#g-real` and the held-out preset surfaces
  (K4) are excluded from every scan (§4.6). The matrix is 8 cells, each over §4.5's state list in both modes.
- **(b)** axe-core 4.14.0 (released 5 Oct 2026: 13 days old on this revision's date, so it passes the 14-day rule only from
  19 October).
- **(c)** No scanner.

*Recommendation: (a).* It never enters either output, and nothing package 12 needs is new in 4.14.0.

**K9. Target size.**
- **(a)** Gate on WCAG 2.2 AA 2.5.8 (24 by 24 CSS px, or its spacing and equivalent exceptions); report 44 px as
  information.
- **(b)** Gate on 44 px (that is AAA, 2.5.5).

*Recommendation: (a).*

**K10. Single-key shortcuts (2.1.4, Level A).**
- **(a)** A "Single-key shortcuts" switch in the help popover, on by default, stored per viewer; plus the `e.code` matcher
  of E1 (§4.3), so letters work on Arabic keyboard layouts and digits on AZERTY, with no change on QWERTY. The switch and the
  matcher govern both `onKey` (`src/app.js:6404`) and package 10's `exKey` (`:8324`). Off, the character keys (letters,
  digits, `.`, `/`, `?`) do nothing, and the title hints "(G)", "(?)" and "(F)" and the help's key caps stop advertising
  them; Esc, Space and the arrow keys keep working, since 2.1.4 covers character keys only (`docs/accessibility.md`
  records, with R-A's agreement, why Space is treated as a non-character key, since some auditors count it as one).
- **(b)** The switch only, on by default; the matcher goes to B.2 with the localisation package.
- **(c)** The switch, off by default.

*Recommendation: (a).* On by default keeps today's behaviour; the switch satisfies 2.1.4's "turn off" clause. The matcher
stays although the page is English only: a keyboard layout belongs to the machine, not to the page's language, and
government machines in the Gulf and in francophone countries commonly run Arabic or AZERTY layouts beside English pages.
Today such a layout reaches no letter shortcut (Arabic) or no digit shortcut (AZERTY, whose unshifted digit keys type `&`,
`é`, `"`). It is one small function, tested in U12-5, and changes nothing on QWERTY. **(a) is not the minimal option**
((b) is): it is recommended for the reason above, and §0.1 records it as a reasoned departure from "conservative". **If
(b) is chosen**, these follow: E1 in §1.2 and §4.3 loses the matcher; §4.2's 2.1.1 row needs no package 12 change; U12-5
drops its matcher assertions; §4.5's hand-off matrix drops the AZERTY and Arabic layouts; B.1's "Letter shortcuts" line is
removed; and B.2's matcher entry (§11) applies.

**K11. Light-theme contrast.**
- **(a)** Token changes: `--zombie-text` light `#c4380f` → `#b8340d`; a new `--cleared-text` light `#00745a` for text on
  the cleared wash; `--edge` mix 48% → 52%; input placeholders in `--ink-2`; a 1 px `--edge` **border** (not a box-shadow,
  which forced colours drop) on slider and bar tracks in both themes. Smoke expectations that pin these values change with the fix id (§10.2).
- **(b)** Fix only the failing elements.

*Recommendation: (a).* One place per colour; the dark theme already passed every text check on package 10's tree (R-A
re-checks both themes and both modes on package 11's at G3).

**K12. Forced colours (Windows contrast themes).**
- **(a)** A small `@media (forced-colors: active)` block: pressed and selected states get `Highlight` borders or
  outlines; the map and legend take `forced-color-adjust: none`; the Table is named as the equivalent.
- **(b)** Nothing.

*Recommendation: (a).* Contrast themes are likely on government machines; without rules every pressed state and the
choropleth vanish (`src/styles.css` has no `forced-colors` rule on the package-11 tree).

**K13. Minimum browser.**
- **(a)** Chromium 111 (March 2023: `color-mix()` 22 uses, `:has()` 22, `@container` 4 on the package-11 tree), stated,
  with a CSS-only notice for older browsers and a `<noscript>`, both in English (§3.7).
- **(b)** None stated.

*Recommendation: (a).* Two later features are already in the page and **degrade safely** below their versions: package
11's pathogen tiles use `grid-template-rows: subgrid` (`src/styles.css:493`, Chromium 117), which `#z-legacy`'s gate
does not test, and several scrollers use `scrollbar-width` and `scrollbar-color` (Chromium 121). Both go on B12-11's
allowed list with that reason. R-P checks the pathogen tiles with the `subgrid` declaration disabled, at 1440 and 390 px in
both themes; if they are unusable without it, the stated minimum and `#z-legacy`'s `@supports` gate rise to 117 (adding
`grid-template-rows: subgrid` to the gate), recorded in A36.

**K14. A slow JavaScript engine** (Edge's enhanced security mode turns the JIT off; `node --jitless` ran 10 futures in
33.7 s against 1.5 s).
- **(a)** In the offline file only: a one-off timing of a computation the page already performs at boot (no added engine
  work) and a notice when it is slow; progress for each future only if that needs no engine change. The fragment gains no
  probe and no notice.
- **(b)** Nothing.

*Recommendation: (a).* Confining it to the offline file keeps the fragment's boot work unchanged (G-viewer). The notice is
a `role="status"` line with a named dismiss button, its text keyed in `ZExercise`'s `STRINGS.en` (so U10-13 brackets it
wherever it shows on an exercise surface); its threshold is set from the reference machine's time and from one real
slow-engine boot (`--js-flags=--jitless`, U12-3), not from the debug override alone.

**K15. Tracking the offline output.**
- **(a)** Track `dist/zed-atlas-offline.html`, `dist/SHA256SUMS`, the SBOM and the headers file in git, with
  `docs/offline.md`.
- **(b)** Ignore them and attach them to releases.

*Recommendation: (a)*, as `dist/index.html` is tracked today (`.gitignore:7-8`).

**K16. Size bounds** (re-derived without translation tables; the first draft's K2 descope order folded in).
- **(a)** The fragment at most **S11 + 40,000** bytes and never above **1,560,000**, with one **end state**: if S11 is so
  high that S11 plus the fixes cannot fit under 1,560,000 even after trimming, the bound becomes S11 + 40,000 (still under
  2 MiB), with the measured reason in A36 (§10.2); the offline file under a new hard limit
  `OFFLINE_MAX_BYTES` = 3 MiB (3,145,728) in `build.mjs`, and a package bound of **2,200,000** bytes. **Descope order** if
  the offline file passes its package bound: trim; then the d3 subset (K2 (b)) after its parity probe; never above 3 MiB.
- **(b)** Hard limits only.
- **(c)** As (a), with the offline hard limit lowered to 2.5 MiB (2,621,440).

*Recommendation: (a).* The fragment's hard limit stays 2 MiB (`MAX_BYTES`, `build.mjs:33`). The estimates (§6): the
fragment S11 + 14,000–23,500; the offline file about 2,051,000–2,092,000 bytes (1.96–2.00 MiB) over S11's likely range. The
fragment's ceiling of 1,560,000 is package 11's own ceiling (J30) and leaves 537,152 bytes under 2 MiB for package 13.
**S11 itself may be anywhere up to 1,560,000**, because J30 lets package 11 raise its own bound to that ceiling; above
about 1,536,500, S11 plus the fixes (14,000–23,500) cannot fit under it, which is why the end state exists (then at most
1,600,000, leaving at least 497,152 bytes for package 13). The offline bound follows from the fragment's: a fragment at its
ceiling gives an offline file of about 2,111,000 bytes, so 2,200,000 leaves about 89,000 bytes for errors in the fixed parts
(fonts, notices, head); under the end state, about 49,000. The 3 MiB hard limit is kept
rather than lowered (c): it costs nothing, and the 945,728 bytes above the package bound hold the roughly 462 KB of French
and Arabic tables the first draft estimated, so a later localisation package need not raise a hard limit (§5.2).

**K17. The map tooltip and WCAG 1.4.13.** The tooltip follows the pointer with `pointer-events: none` (`#tooltip`,
`src/styles.css:747-755`), and Esc does not dismiss it or the timeline's story tip (`handleEscape`, `src/app.js:6390`, has
no tip branch).
- **(a)** Esc dismisses both tips, and the map tooltip stays dismissed until the pointer leaves that country. The
  **story tip becomes hoverable** (E2b: it sits in a fixed position, so `pointer-events: auto` on it and closing it only
  when the pointer has left both the marker and the tip is cheap and invisible to anyone not hovering it; today it closes on
  `pointerout`, `src/app.js:2766`, and has `pointer-events: none`, `src/styles.css:1012-1020`). The map tooltip keeps
  following the pointer, so for it `docs/accessibility.md`, B.1 and A36 record 1.4.13 as **"partially supports"**:
  dismissible and persistent are met, hoverable is not, and its content is also in the country panel and the Table.
- **(b)** A pinned tooltip that can be hovered.

*Recommendation: (a).* (b) changes how the map feels; it goes to B.2.

**K18. A text alternative for the charts.** `#timeline-svg` and `#cp-chart` are `aria-hidden`; the country chart has no
history alternative.
- **(a)** A visually hidden weekly table behind each (day, figures), read by screen readers, beside the scrubber's existing
  per-day `aria-valuetext`. In the truth view its column headings reuse the timeline's band labels from package 11's
  `ZTerms` (`tl.band.*`, which are truth labels such as "Humans" and "Zombies"); in the fog view they use the reported
  wording that `ZTerms` already has (`tl.off.1` and the `tl.valuetext.fog` phrasing), so both modes and both views are
  covered without a new string; if a fog heading cannot be built from those keys, §1.1's one-key exception applies and A36
  records it (§5.2). While playing, the new week's row is appended in place (the table is not rebuilt), so a screen-reader
  user keeps their position.
- **(b)** A visible "Show as table" toggle.

*Recommendation: (a).* No visible change.

**K19. The Table on phones.** Phones hide its columns 4–5 (the phone Table rule in `src/styles.css`, located at G0), so the
equivalent loses Zombies and First case at 320 px.
- **(a)** Every column kept, inside the existing horizontally scrolling container `#table-wrap` (already `overflow: auto`),
  which takes focus and gets a name (data tables are exempt from 1.4.10's reflow); no second scroller is nested.
- **(b)** As today.

*Recommendation: (a).*

**K20. Offline-only additions.** The help gains, in the offline file only: the neutral map disclaimer ("This map and its
names exist to run a fictional simulation. They take no position on the status, name or borders of any country or
territory."); "Zed Atlas carries no WHO emblem and claims no endorsement by WHO or any government."; a licences section;
the storage note (§3.5); and **the essential run and verify steps** from `docs/offline.md` (open in Edge or Chrome 111 or
later; compare the file's SHA-256 with the one published with it, with the Windows commands; what to ask IT if scripts or
downloads are blocked), because a recipient may get the HTML file alone. After each Save in a top-level page (Save exists
only in the exercise report sheet: "Save report" and "Save record", §3.6), a visible line in the report sheet, also
announced through `#ex-status`: "If no file appeared, your organisation may block downloads: use Copy instead." Its text
is keyed in `ZExercise`'s `STRINGS.en`, since U10-13 brackets every text on the exercise sheets.
- **(a)** As stated; the fragment in the viewer is unchanged (the Save hint never shows there, since Save is hidden when
  framed).
- **(b)** The disclaimer and the endorsement line in the fragment too.

*Recommendation: (a)*, keeping the viewer's page unchanged; (b) goes to B.2 for the user's review.

**K21. A reproducible `builtAt`.** `tools/zdata.mjs:551` writes `builtAt: new Date().toISOString()` into ZDATA, which
`build.mjs` builds on every run (`loadZData`, `:105-109`, called at `:216`) and inlines through `serializeData`
(`:279`), so today no two builds are byte-identical; this breaks §2.4's reproducibility, B12-7 and K15's stable
`SHA256SUMS`.
- **(a)** `build()` takes `builtAt` and overrides the key in place after ZDATA is loaded (so the key order is unchanged):
  `SOURCE_DATE_EPOCH` (the reproducible-builds convention) when set, otherwise a constant `ZDATA_BUILT_AT` in `build.mjs`,
  set by V at G1 to the plan commit's date and changed only deliberately by a later package. `tools/zdata.mjs` does not
  change.
- **(b)** The HEAD commit's committer time: a tracked output built before its own commit never matches a rebuild at that
  commit.
- **(c)** Keep the wall clock and mask `builtAt` in B12-7: `SHA256SUMS` would change on every rebuild, so an auditor could
  never reproduce it.

*Recommendation: (a).* Nothing in the page reads `builtAt` (no occurrence in `src/app.js`, `src/exercise.js`,
`src/terms.js` or `src/index.html` on the package-11 tree); `zdataHash` ignores it (`build.mjs:113-118`,
`tools/zdata.mjs:134-138`), so ZDATA stays `e125cde4…` and the realism freshness check is unaffected;
`test/zdata.test.mjs`'s date and key-list checks still hold, and they test `buildZData` directly anyway. SPEC §4.1's
description of `builtAt` gains a sentence (§7.1).

**Not asked, because standing rules, the delegation or the user's own decision settle them:**
- **Arabic and French are out of package 12** (the user's decision of 2026-10-18, §5.1). Nothing is translated; no
  language control, right-to-left layout or localised format is built.
- `src/sim.js` and `src/official.js` do not change. A design need for an engine change is a stop (§10.2).
- Held-out handling is unchanged (§4.6, §4.7). Package 12 runs no realism, held-out or identity measurement; the
  identity suite's subject does not change.
- Held-out-adjacent reads are logged as packages 7–11 did: one entry appended to the `exposures` array of each held-out
  reference (`data/reference/sars-2003*`, `data/reference/mpox-2022*`) by an in-memory append that prints only "appended":
  by the orchestrator in the plan commit (§12.2–§12.4) and by I at acceptance (the gate and acceptance builds, the smoke,
  the reviewers' page reads; a read of the built page counts).
- Every timing is judged on a quiet machine (1-minute load 3.0 or less).
- No byte budget for spec text (A33).
- During planning nobody runs `npm test`, `test:perf`, the smoke or `npm run build`, and nothing is downloaded. Builders use
  scratch builds (`build({outFile})`) and single test files until the gates (§9). The one download step, `vendor-fetch`,
  runs once in step 2 with the session's permission for each download (§2.3); it also fetches the axe-core tarball and
  the npm registry's signing keys. Package 12 makes no other web read (the first draft's terminology research went with
  localisation).
- No test artifact is published except K7's private probe page; the live artifact is not republished, and nothing is
  merged or tagged before the user's review (package 10's D22).
- **Every builder and reviewer reports its held-out-adjacent reads** in its report (for example A editing `gTable` beside
  the protected range, §4.7, or anyone reading `build.mjs`'s realism loader); I gathers them for the acceptance exposure
  entry.
- **§5.2's three door-open rules** (new exercise-surface text as `ZExercise` keys, mode-dependent text through `ZTerms`,
  logical properties in new CSS) are **Claude's design choices under the delegation**, neither part of the user's decision
  nor a standing rule. They are not asked because they cost nothing, but they are **flagged for the user's end review**:
  the first is already enforced by U10-13; the logical-property rule is guidance only and gates nothing (§10.1 item 12).

### 0.1 The answers (decided by Claude under the user's delegation of 2026-10-15)

**K1 (a), K2 (a), K3 (a), K4 (a), K5 (a), K6 (a), K7 (a), K8 (a), K9 (a), K10 (a), K11 (a), K12 (a), K13 (a), K14 (a), K15 (a), K16 (a), K17 (a), K18 (a), K19 (a), K20 (a), K21 (a)**: each the recommendation, decided by Claude under the user's delegation of 2026-10-15 ("finish all steps without asking my feedback. I will review at the end."), for the user's end review. K10 (a) is not the minimal option: it adds a key matcher beside the on/off switch, for K10's stated reason (shortcuts keep working on AZERTY and Arabic keyboard layouts, which government machines in the region use, while today's QWERTY behaviour stays exactly as it is). K7 (a) publishes only a minimal private probe page, never a build of Zed Atlas; if the session's policy refuses the private publish, K7 falls back to (b) and the record says so.

**The user's own decision (not delegated), 2026-10-18:** "we should drop arabic and french for now". This plan is the revision that follows it (section 5): package 12 is the offline build and accessibility; Arabic becomes its own package once a partner commits to a pilot and can supply a native public-health reviewer, and French likewise if a francophone partner appears (B.2). The first draft (38 decisions) is kept unchanged outside the repository as that later package's starting point.

Package 11 was accepted at `89d2ead` (2026-10-20); package 12 branches from that commit. Under package 10's D22 (a), package 12 is not merged, tagged or republished before the user's review.

**Step 0's record items (added by the orchestrator in a follow-up commit, 2026-10-20, because the plan commit `0f3627e` preceded them; the plan's text is otherwise unchanged):**
- **(i) The revival conditions.** The user's message of 2026-10-18 was "we should drop arabic and french for now", in reply to the orchestrator's recommendation, which proposed the conditions (Arabic as its own package once a partner commits to a pilot and can supply a native public-health reviewer; French likewise if a francophone partner appears). The user approved the drop; the user did not state the conditions. In B.2 they stay worded as "proposed, for the user's review".
- **(ii) The first run's designers' reads.** Their journal results (workflow `wf_a698ea08-9c1`, `design:variants` and `design:one-page`) carry no read list, and their scratch folders were lost when the session's scratch folder was wiped on 2026-10-18, so their own reads cannot be confirmed beyond section 12.3's list; this is recorded in exposure entry 50.
- **(iii) Section 12.4's two planning exposures** (a protected line of the guide's realism builder printed by critic C, and a 20-character fragment of another printed by the finaliser; no held-out value) are recorded in exposure entry 50, an addendum to the planning entry 49.

### 0.2 Old and new numbers, and what was removed (for the record)

| First draft | This plan | What happened |
|---|---|---|
| K1 | **K1** | Option (b), French and Arabic in the fragment, removed; the old (c) is now (b) |
| K2 | — | Removed: it chose how the offline file carries translation tables; its descope step (the d3 subset) is in K16 |
| K3 | **K2** | Options unchanged; the reason now names (b), the d3 subset, as K16's descope step |
| K4 | **K3** | Unchanged; the extra headroom noted |
| K5 | — | Removed (an Arabic font) |
| K6 | — | Removed (the default language) |
| K7 | — | Removed (the language control) |
| K8 | — | Removed (Arabic digits) |
| K9 | — | Removed (Arabic month names) |
| K10 | — | Removed (localised country names) |
| K11 | — | Removed (region, sea-route and airport names) |
| K12 | — | Removed (the guide's English swap of `#g-real`); the realism section's capture rules moved to §4.6 |
| K13 | **K4** | Rewritten: the translation half removed, the hash-and-hide rule kept; the old (c) is now (b) |
| K14 | — | Removed (event-text templates) |
| K15 | — | Removed (the draft flag) |
| K16 | **K5** | The `zed.lang` key removed; the per-version consequence stated |
| K17 | **K6** | 10 script hashes, not 11 |
| K18 | **K7** | Unchanged |
| K19 | **K8** | The scan matrix is 8 cells, not 16; 4.14.0's age restated |
| K20 | **K9** | Unchanged |
| K21 | **K10** | The matcher's reason restated (keyboard layouts, not page language); a new option (b), the switch only; the old (b), off by default, is now (c); (a) recorded as a reasoned departure from the minimal option |
| K22 | **K11** | Unchanged |
| K23 | **K12** | Unchanged |
| K24 | — | Removed (right-to-left mirroring) |
| K25 | **K13** | The notices are English, not trilingual; feature counts re-taken on the package-11 tree |
| K26 | **K14** | Unchanged |
| K27 | **K15** | Unchanged |
| K28 | **K16** | Bounds re-derived (fragment S11 + 40,000, ceiling 1,560,000, with an end state for a high S11; offline package bound 2,200,000; hard 3 MiB kept); the old K2's descope order folded in; a new option (c) |
| K29 | — | Settled by package 11's build (§1.6). Requests (1)–(3) are moot (logical CSS served localisation; the 9 section ids and the TERMS placeholder landed). Request (4) was **not adopted** for the pathogen "what was checked" body, which has no function of its own: as K29 required, package 12 locates it by token (§4.7) and A36 records the cost (a token-located range that a later edit to `guideHTMLPg` could move, guarded by N-1 and `tools/protected.mjs`). Request (4)'s other parts (one key prefix for the caveat and the orders reason; blurbs and sources only in `PATHOGEN.PRESETS`) are checked at G0 when K4's surfaces are located by name, and A36 records what was found |
| K30 | **K17** | Unchanged (citations re-located) |
| K31 | **K18** | The table headings reuse `ZTerms` band labels |
| K32 | **K19** | Unchanged |
| K33 | — | Removed (default texts in the page's language) |
| K34 | — | Removed (a byte-order mark on French and Arabic downloads) |
| K35 | **K20** | Offline-only additions in English only |
| K36 | — | Settled: package 11 built EF-17's desk decision (`lock`, `src/exercise.js:813-822`), so there is no hand-off to depart from |
| (none) | — | No decision was added by this revision's critics; their amendments refine K1, K5, K7, K8, K10, K11, K13, K14, K16, K18, K19 and K20 within the same recommended option (§13.2) |
| K37 | **K21** | Unchanged (citations re-located) |
| K38 | — | Removed (web reads for WHO terminology) |

**Other renumbering** (left of each arrow, the first draft's numbers). Smoke checks: U12-1 to U12-3 keep their numbers;
first-draft U12-7 → **U12-4** (axe), U12-8 → **U12-5** (keyboard), U12-9 → **U12-6** (Table), U12-10 → **U12-7** (forced
colours), U12-11 → **U12-8** (text spacing and zoom), U12-13 → **U12-9** (rewritten: records across outputs), U12-14 →
**U12-10** (slow engine); first-draft U12-4, -5, -6, -12, -15 and -16 removed. Unit tests: first-draft I-7 → **N-1**, the
storage half of first-draft I-13 → **N-2**, a new **N-3**; first-draft P12-X2 → **P12-X1** (the saved report's CSP only);
the rest of first-draft I-1 to I-16, I-7b, I-7c, P12-X1, X3, X4 and T12-1 removed. Gates: G0–G3 keep their
numbers (G2 now closes the offline runtime, not the keying); the translation gate G4 is removed and the spec gate G5 becomes
**G4**. Builders: K (keying and runtime) becomes **O** (the offline runtime and the baseline); T and the reviewers R-I, R-T2
and R-BT are removed. The E-fixes keep their numbers; E17 is now the SRI attributes only.

**Removed with localisation, in full** (all of it stays in the first draft as the later package's starting point, §5.1):
the localisation architecture (`L()`, `engLabel`, `STATIC_I18N`, `evTextL`, `ZExercise.addLocale`, `ZTerms.addLocale`,
`skey`'s language key); `src/i18n/fr.json` and `ar.json`; `window.ZI18N` and the I18N placeholder (so `INLINE_SCRIPTS` stays
7); ZBOOT's language choice, `?lang=` and the language control; the key catalogue, `docs/i18n/**` (glossary, names review,
review status, review sheets) and the tools `i18n-extract`, `i18n-check`, `i18n-names`, `i18n-sheet` and `i18n-apply`;
localised numbers, dates, plurals, lists, sorting and search folding; event-text templates and the brief items' event data;
country, region, sea-route and month names; right-to-left layout, the conversion of existing CSS to logical properties,
`:lang(ar)` typography and the Arabic font stack; the guide's English swap of the realism section and its rendered-hash
test; the English islands; the draft flag, the draft notices on screen, in print and in exports; the translation process
(glossary, drafts, second pass, blind back-translation, review and apply tools) and its web reads; the byte-order mark;
the default texts in the page's language; the trilingual static notices; the pseudo locales `en-XA` and `ar-XB`; the
smoke's language, completeness, right-to-left, French and Arabic guide, draft-flag and search-folding checks; the hand-off
matrix's Arabic and French display languages and voices.

---

## 1. Scope and guarantees

### 1.1 What changes

- **New files:**
  - `vendor/` (§2.2): the vendored d3, topojson-client and font files with their licence texts, and `vendor/manifest.json`;
  - tools: `tools/vendor-fetch.mjs`, `tools/vendor-verify.mjs`, `tools/sbom.mjs`, `tools/en-identity.mjs`,
    `tools/protected.mjs` (locates the protected ranges by name and hashes them; prints nothing but pass or fail; with
    `--ranges` the ranges' line numbers only; with `--filter` it is **the one shared output filter** of §4.7, reading grep
    or diff output on stdin and re-locating the ranges from the live files on every call);
  - `.gitattributes`: `dist/zed-atlas-offline.*`, `dist/SHA256SUMS`, `dist/index.html` and `vendor/**` marked `-text`, so a
    Git for Windows checkout (`core.autocrlf=true` by default) cannot rewrite line endings and break `SHA256SUMS` or
    `vendor-verify` (`d3.min.js` contains newlines; the CSP hashes themselves survive CRLF, because the HTML parser
    normalises line endings, per the first draft's accessibility critic's probe);
  - tests: `test/vendor.test.mjs`, `test/readiness.test.mjs`, and fixtures `test/fixtures/en-identity.json` (G0's
    baseline) and `test/fixtures/protected.json` (names and sha256 values only);
  - docs: `docs/offline.md`, `docs/accessibility.md`, and this plan, `docs/package-12-plan.md`;
  - outputs: `dist/zed-atlas-offline.html`, `dist/SHA256SUMS`, `dist/zed-atlas-offline.cdx.json` (CycloneDX 1.5 SBOM),
    `dist/zed-atlas-offline.headers.txt`.
- **Edited files:** `build.mjs` (including K21's `builtAt`), `test/build.test.mjs` (new tests; existing ones only as §8
  lists), `src/index.html` (the FONTS and VENDOR placeholders and the E-fixes only), `src/app.js`, `src/styles.css`,
  `src/exercise.js` (additive: the saved report's CSP meta in `aarHTML`; any new text on exercise surfaces as keys in
  `STRINGS.en`, §5.2, among them K20's Save hint and K14's slow-engine notice), `test/exercise.test.mjs`, `tools/smoke.mjs`, `package.json` and `package-lock.json` (the axe-core
  devDependency only), `.gitignore` (the tracked outputs), `README.md`, `SPEC.md`, `tools/spec-check.mjs` (§7's edits
  only), `tools/spec-cite-ledger.json` (re-point only), `dist/index.html` (gate and acceptance builds only).
- **`src/terms.js`:** not edited, as expected. If an E-fix needs a new mode-dependent string after all, one key is added to
  both tables in package 11's pattern (the zombie value also a literal on the page, as `test/terms.test.mjs` requires), by
  the builder whose fix needs it (§9 names the owner) with R-A's agreement, and A36 lists it.
- **The two held-out references:** their `exposures` arrays only (§0, "Not asked"). Nobody opens or prints them.

### 1.2 What stays the same (each is an acceptance item)

- **G-engine.** `src/sim.js` equals `tools/baseline-v9/sim.js` (package 11's frozen copy) byte for byte, checked by `cmp`
  and sha256 at every gate. `src/official.js` keeps sha256 `20917397185cb972b6b24704b5e0fd55e3fe10ba661b07526cc3a089c05faefe`.
  ZDATA stays `e125cde4…` (P6-0); no field enters it (K21 fixes the value of `builtAt`, which `zdataHash` ignores).
- **G-observer and G-data.** No data file changes except the two `exposures` arrays.
- **G-viewer.** The fragment in the artifact viewer (framed) behaves and reads as at package 11's acceptance, in zombie and
  pathogen mode, with fog on or off, inside and outside an exercise, **except these accessibility fixes** (§4.3 gives each
  its WCAG reason):
  - **E1** a "Single-key shortcuts" switch in the help popover, on by default, governing `onKey` and `exKey`; the `e.code`
    matcher (no change on QWERTY); when switched off, the title hints and key caps stop advertising the dead keys;
  - **E2** Esc dismisses the map tooltip and the timeline's story and intervention tip (K17);
  - **E2b** the story tip can be hovered: it stays open while the pointer is on the marker or on the tip (K17);
  - **E3** the light-theme token changes of K11 and a 1 px track border in both themes;
  - **E4** a forced-colours block, active only under a Windows contrast theme (K12);
  - **E5** the Table: row headers (`<th scope="row">`, with the header styling re-scoped so they look as today), a
    Measures column (public orders always; truth-only flags only with fog off), every column on phones in the existing
    `#table-wrap` scroller made focusable and named (K19), rows that keep their order while focus is inside the table, the
    selected row marked with `aria-current` instead of `aria-selected`; and a map name that points to it and names the
    **viewed** day (today `updateMapAria` uses `sim.day` in both its branches and `setViewDay` never refreshes it, so after
    scrubbing back it names the wrong day; checked on the package-11 tree by this revision's critic);
  - **E6** the leaderboard list wrapped in a `div role="tabpanel"` (no visible change);
  - **E7** accessible names that contain the visible label: the masthead guide button (its name becomes its visible text
    at each width) and the continent buttons ("N. America (North America)");
  - **E8** scroll padding so focus is never hidden under the docked transport, the drawer's sticky head and Start button,
    the phone sheets' sticky head or the guide's sticky head;
  - **E9** `#cp-humans` no longer clips under text-spacing overrides;
  - **E10** a visible, announced "No country matches" message in the country search; the same visible `role=status` line
    for an invalid scenario code (today a transient "Invalid" on the Load button and a visually hidden status,
    `#code-status`) and for an invalid seed, stating the format (today the seed field silently sets `aria-invalid`); and
    the scenario-code Copy's outcome ("Copied", or "Selected: press Ctrl+C or ⌘C") announced through `#code-status` (today
    only its button label flashes);
  - **E11** the page behind the open guide becomes `inert` (one shared helper with package 10's halt cover);
  - **E12** the phone sheets get `role="dialog"` and a name (their focus behaviour is unchanged);
  - **E13** `#demo-banner` sits inside a named region;
  - **E14** visually hidden weekly tables behind the timeline and the country chart (K18);
  - **E15** the guide's scrolling table frames take focus and carry their caption as a name (the shared `gTable` helper,
    `src/app.js:6915`, which is outside the protected ranges but beside them, §4.7);
  - **E16** the CSS-generated texts (four `content:` strings on the package-11 tree, `src/styles.css:1203`, `:1779`,
    `:2034`, `:2209`; G0 confirms which carry meaning) become DOM text with the same rendering;
  - **E17** the SRI attributes on the two CDN tags (K7; no visible change).
- **G-top.** In a top-level page (`dist/preview.html` and the offline file) the page additionally shows "Print / Save as
  PDF" in the exercise report sheet, beside its existing print hint (`out.printHint`), and the Save hint of K20 after a
  Save. Save exists only in the report sheet ("Save report", "Save record"; §3.6). These never show framed (Save itself is
  hidden when framed, by the framing check in `exSaveFile`, located by name), so U12-1 compares framed and top-level runs
  separately (§1.4).
- **G-modes.** Every guarantee and every U12 check covers **zombie mode and pathogen mode**: pathogen surfaces are checked
  with the COVID-like and H1N1-like presets only (K4).
- **G-exercise.** Package 10's P10-1 to P10-10 and U10-1 to U10-13, and package 11's P11-X and U11 checks, pass unchanged;
  a record made by package 10 or 11 replays identically; **a record made in the offline file is the same bytes as one made
  in the fragment** for the same acts and the same free text (the storage prefix and the output never reach a record;
  U12-9).
- **G-held-out.** No held-out file, value, results subsection or protected range is printed; no SARS-like or mpox-like
  world is run, and the held-out preset surfaces are hashed and hidden in every capture, screenshot, scan and review (K4);
  the realism section and package 11's "what was checked" body are unchanged in source (N-1) and never captured as text,
  scanned or shown in a screenshot (§4.6).

### 1.3 What package 12 guarantees

- **O-net.** The offline file makes **no network request** from `file://` (or from an intranet server): its CSP forbids
  them, its markup holds no external reference (§3.9's ban list), and every smoke run aborts and counts any request.
  The fragment reaches only the two pinned CDN scripts and Google Fonts.
- **O-file.** The offline file boots from `file://` in Chromium 111 or later with no network; Save, Copy and Print work at
  top level, and so do their fallbacks when the clipboard is missing or refused, downloads are blocked or storage throws;
  its storage is prefixed (K5); it is reproducible (two builds, same bytes) and verifiable (`SHA256SUMS`, the
  SBOM, `tools/vendor-verify.mjs --offline`).
- **O-record.** The output never reaches a scenario code, a hash, an engine call or a record: the same acts and the same
  free text give the same record bytes in the fragment and in the offline file.
- **A-aa.** Tested against WCAG 2.2 AA (§4): every criterion in §4.2 has a result; axe reports zero violations of any
  WCAG-tagged non-experimental rule (at any impact) and zero serious or critical best-practice violations outside the
  waiver list, in both outputs, both themes and both modes, over §4.5's state list; every `incomplete` result and every
  experimental-rule violation is resolved by R-A.

### 1.4 How it is proven

- **Engine bytes.** `cmp src/sim.js tools/baseline-v9/sim.js`; both sha256 values; P6-0, P5-1, P6-1I, P9-x and P11-0 pass
  unchanged in `npm test`. The identity suite is not re-run (its subject did not change).
- **The page.** **U12-1**, the English-identity DOM test (`tools/en-identity.mjs`), captured at G0 on package 11's
  accepted head **before any change**: per surface and state (§8 lists them), every visible text node and every accessible
  name, `title`, `placeholder` and `aria-valuetext`, in both themes at 1440 and 390 px, in both modes; the guide per
  section, with `#g-real` and each held-out preset surface (K4) as a sha256 of its text only. The baseline is captured
  twice: **(a) framed**, the fragment inside a local `<iframe sandbox="allow-scripts">` wrapper (the viewer's condition),
  and **(b) top level**, `dist/preview.html`. Three runs compare against it: **(a)** the framed fragment against baseline
  (a), allow-list E1–E17 (with E2b); **(b)** `preview.html` against baseline (b), the same allow-list plus G-top; **(c)**
  the offline file against baseline (b), the same plus G-top and K20's additions. At G1 the runs show **zero
  differences**; at G2, only their run-specific G-top and K20 items; from G3 on, **exactly** the differences allow-listed
  by fix id, and nothing else. Every pre-package smoke check passes with its printed name equal to package 11's acceptance
  logs (§10.2 for checks that pinned a non-conforming value); U6-2's day-60 history hash is unchanged.
- **Offline.** U12-2 and U12-3 (§8): `file://`, every non-`file:`/`data:`/`blob:` request aborted and counted (zero), no
  CSP violation, boot, Save (both files), Copy, Print, storage keys, and the fallbacks (no `navigator.clipboard`, a
  refused `writeText`, denied downloads, blocked storage, a JIT-less engine); B12-2's body-equivalence; B12-4's ban list;
  B12-7's reproducibility; V-1 to V-5 for the vendored bytes.
- **Accessibility.** U12-4 (axe) and U12-5 to U12-8 (keyboard, Table, forced colours, text spacing, 200% and 400% zoom,
  reduced motion), R-A's review against §4.2, and the hand-off matrix (§4.5) for what headless Chrome cannot show.
- **Records.** U12-9 (the same record bytes in both outputs; a record from one replays in the other) and package 10's and
  11's exercise tests unchanged.

### 1.5 Out of scope

- Any change to the engine, the observer, ZDATA, the realism targets or the record grammar.
- **Localisation:** Arabic, French and every other language; right-to-left layout; localised names, numbers and dates; a
  language control; translation review (the user's decision of 2026-10-18; §5, B.2).
- Package 10's Tier 2 follower devices and sync codes; the Neighbours preset.
- A CSV export of the countries table (B.2; it would need CSV-injection escaping).
- Certification of any kind: the claim is "tested against WCAG 2.2 AA".

### 1.6 What package 11 built that package 12 relies on (checked on the package-11 tree, `40f93ea`, read only)

- **`src/terms.js` (`ZTerms`; 467 lines, 32,723 bytes):** a UMD module with no DOM exporting `VERSION`, `STAMP` ("Illustrative
  scenario: not a forecast"), `STRINGS` (`zombie` and `pathogen`, the same 107 keys and placeholders), `PATHOGEN` (125
  pathogen-only keys), `BAN`, `t(mode, key, params)` and `placeholders`. The zombie values are the page's own literals
  verbatim, and those literals stay in place in `src/app.js` and `src/index.html`; `test/terms.test.mjs` checks that every
  zombie value is still among them. Pathogen mode renders its surfaces from `STRINGS.pathogen` and `PATHOGEN`; `src/app.js`
  calls `ZTerms.t` at a single site. It has no locale argument: the first draft's `ZTerms.addLocale` design is for the
  later localisation package to re-check (§5.1).
- **The build:** `<!--@TERMS-->` between `<!--@OFFICIAL-->` and `<!--@EXERCISE-->` with its order check; `PLACEHOLDERS`
  (`build.mjs:35`) lists STYLES, ZDATA, REALISM, SIM, OFFICIAL, TERMS, EXERCISE and APP; `INLINE_SCRIPTS` is 7 (`:38`);
  `MAX_BYTES` 2 MiB (`:33`); `CDN_SCRIPTS` (`:62-64`); a `trimScript` step for `src/terms.js`, `src/exercise.js` and
  `src/app.js`; `REALISM_FILE` names package 11's realism file (a name only).
- **`ZExercise`:** `STRINGS.en` has 650 keys (package 11 added 25) beside a `pathogen` table; `t()` (`src/exercise.js:957`);
  `pseudo` (`:931`) and U10-13's pseudo-locale check cover every exercise text on the desk, the facilitator panel and the
  sheets (`tools/smoke.mjs:6221-6315`).
- **The guide:** two builders, `guideHTML` (zombie, `src/app.js:7229`) and `guideHTMLPg` (pathogen, `:7361`), with the same
  9 section ids, both calling `gSec('g-real'`… (`:7340`, `:7467`). The pathogen "what was checked" body is written in
  `guideHTMLPg`'s `g-real` call: no `guide*` function of its own holds it (the first draft's request to package 11 for one
  was not adopted), so its protected range is that call and whatever it calls to build the body, located by token at G0
  (§4.7). `guideRealism` (`:6938`; 6953 on the 9,695-line tree) and `guideRegions` (`:7070`; 7085) are where the first
  draft found them, moved down; `gTable` (`const gTable`, 6930 on the 9,695-line tree) closes at 6934 by a numbers-only
  brace count, with no top-level declaration between it and `function guideRealism` (§4.7 defines the range from there).
- **EF-17's desk decision is built:** the home government's stay-at-home override (`lock`) and the International cell's
  `world.orders` are in package 10's `DECISIONS` list (`src/exercise.js:813-822`, `:838`) and the replay applies `lock`
  through `setOverride` (`:1896`). The first draft's K36 (deferring it) is moot.
- **The page's size:** 1,486,437 bytes at package 11's G4/G5 commit (`5490153`, 2026-10-17) against its bound of 1,517,762
  (package 10's acceptance size 1,357,762 + 160,000; J30, which also lets package 11 raise that bound up to 1,560,000, so
  S11 ≤ 1,560,000). Its step 9 and the trainer-review fixes have landed since; S11 is measured at G0.
- **Unchanged facts:** the page sources still contain no `fetch`, XHR, `eval`, `new Function`, `<img>`, worker, beacon or
  socket call (§2.1); `src/index.html` has no inline `on*=` handler and no `style=` attribute; `tools/baseline-v9/sim.js`
  exists; `p11Main` is in `tools/smoke.mjs` (`:7910`).

---

## 2. Dependencies

### 2.1 What the page loads today (complete; build mapper, re-checked on the package-11 tree)

| Where | What |
|---|---|
| `src/index.html:2-3` | `<link rel="preconnect">` to `fonts.googleapis.com` and `fonts.gstatic.com` |
| `src/index.html:4` | `css2?family=Archivo:wdth,wght@62..125,400..800&family=Newsreader:ital,opsz,wght@0,6..72,400..700;1,6..72,400&display=swap` |
| `src/index.html:167-168` (from `CDN_SCRIPTS`, `build.mjs:62-64`) | d3 7.9.0 from cdnjs; topojson-client 3.1.0 from jsDelivr; no `integrity`, no `crossorigin` |

Everything else is inline. Every CSS `url()` is a local `#pattern`; there is no `fetch`, XHR, `eval`, `new Function`,
inline `on*=` handler or `<img>` in `src/*`. The page uses only d3-geo (`geoEqualEarth`, `geoPath` for SVG and canvas,
`geoGraticule`, `geoContains`, `geoDistance`, `geoInterpolate`, the projection's `fitExtent`, `scale`, `translate`),
d3-timer, d3-ease's `easeCubicInOut`, and topojson's `feature` and `mesh`; `src/sim.js`, `src/official.js`,
`src/terms.js` and `src/exercise.js` use neither library.

### 2.2 The vendored set

Repository layout: `vendor/<package>/<version>/<file>` plus each licence text; nothing in `node_modules` is shipped.
Hashes below are the mappers' transcriptions from published sources (web pages read through a summariser): **every one is
re-read from its source and compared byte for byte by `vendor-fetch` in step 2**; none is trusted from this plan.

| File (repo path) | Version | Source URL | Licence | Published hashes to verify (at least two must agree with the downloaded bytes) | Size |
|---|---|---|---|---|---|
| `vendor/d3/7.9.0/d3.min.js` | 7.9.0 | `https://registry.npmjs.org/d3/-/d3-7.9.0.tgz` (`package/dist/d3.min.js`); compared with `https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js` | ISC (the tarball's LICENSE; cdnjs's metadata says BSD-3-Clause, recorded as a discrepancy). The bundle also contains d3-ease (BSD-3-Clause, Bostock and Penner), d3-geo's GeographicLib code (MIT, Karney), internmap (ISC), delaunator (ISC) and robust-predicates (Unlicense): their notices go in `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`, versions read from the bundle at G1 | npm tarball integrity `sha512-e1U46jVP+w7Iut8Jt8ri1YsPOvFpg46k+K8TpCb0P+zjCkjkPnV7WzfDJzMHy1LnA+wj5pLT1wjO901gLXeEhA==`; jsDelivr file sha256 `f2094bbf6141b359722c4fe454eb6c4b0f0e42cc10cc7af921fc158fceb86539` (base64 `8glLv2FBs1lyLE/kVOtsSw8OQswQzHr5IfwVj864ZTk=`); cdnjs SRI `sha512-vc58qvvBdrDR4etbxMdlTt4GBQk1qjvyORR2nrsPsFPyrs+/u5c3+1Ct6upOgdZoIl7eq6k3a1UPDSNAQi/32A==` | 279,706 B |
| `vendor/topojson-client/3.1.0/topojson-client.min.js` | 3.1.0 | `https://registry.npmjs.org/topojson-client/-/topojson-client-3.1.0.tgz` (`package/dist/topojson-client.min.js`) | ISC (LICENSE 734 B) | npm integrity `sha512-605uxS6bcYxGXw9qi62XyrV6Q3xwbndjachmNxu8HWTtVPxZfEJN9fd/SZS1Q54Sn2y0TMyMxFj/cJINqGHrKw==`; jsDelivr sha256 `25cd02ae486cc5063e0215a4e4cfb15de83700c87ac48bac4d57dc6aaf3ebb89`; SRI `sha384-Ukv1p/xTma6P4/2bY5KzWBw+ydSpXmhCMtyciIQVDJ1RmOxtCYNMF1uXT9T63H67`; the local `node_modules` copy already matched jsDelivr on package 10's tree (`package-lock.json`) | 7,169 B |
| `vendor/fonts/archivo/5.3.0/archivo-latin-wdth-normal.woff2` | `@fontsource-variable/archivo` 5.3.0 | npm tarball | SIL OFL 1.1, "Copyright 2020 The Archivo Project Authors", no Reserved Font Name (`OFL.txt` alongside) | npm tarball integrity; jsDelivr per-file sha256 (`data.jsdelivr.com/v1/packages/npm/@fontsource-variable/archivo@5.3.0?structure=flat`) | 90,104 B |
| `vendor/fonts/newsreader/5.2.8/newsreader-latin-{400,600,700}-normal.woff2`, `-400-italic.woff2` | `@fontsource/newsreader` 5.2.8 | npm tarball | SIL OFL 1.1, "Copyright 2020 The Newsreader Project Authors", no RFN | as above | 22,480; 23,876; 23,796; 24,340 B |
| (tools only) `node_modules/axe-core/axe.min.js` | 4.13.0 | npm (devDependency) | MPL-2.0 | lockfile integrity; jsDelivr sha256, recorded under `tools` in the manifest | — |

Under K3 (b), Newsreader's two weight-axis variable files (`@fontsource-variable/newsreader` 5.3.0, wght only, roman
58,084 B and italic 64,520 B) replace the four statics. Under K16's descope step (K2 (b)), the four d3 module files and their
own hashes (d3-geo 3.1.1 `23e574f1…`, d3-array 3.2.4 `80aa70d0…`, d3-timer 3.0.1 `911ceda3…`, d3-ease 3.0.1 `e60a1ed7…`) are
added the same way, and the parity probe of §10.2 runs first.

**Freshness rule.** `vendor-fetch` reads each version's publication time from the npm registry and refuses any version
less than 14 days old (supply-chain hygiene); a refused version is replaced by the newest one that passes, recorded.

### 2.3 `vendor-fetch`, `vendor-verify`, the manifest, the SBOM and `SHA256SUMS`

- **`tools/vendor-fetch.mjs`** (V, run once in step 2; the package's **only network step**, with the session's permission
  for each download; never during planning). For each entry of a pinned list in the script: download the npm tarball into
  a new empty scratch directory, check its `integrity` against the registry's, **verify the registry's ECDSA signature
  (`dist.signatures`, which signs `<name>@<version>:<integrity>` and so binds the tarball's hash) against the registry's
  published keys (`https://registry.npmjs.org/-/npm/v1/keys`)
  where the version carries one** (recorded as "signed" or "unsigned"). **Key validity follows npm's own rule** (as in
  `npm audit signatures`): the keys endpoint lists each key with an `expires` time, and a key is valid for versions
  published before its expiry, so an older version (d3 7.9.0, topojson-client 3.1.0) signed with a since-expired key
  verifies against that key. **A signature that is present and does not verify** against a key valid at the version's
  publication time (or names an unknown key id) is a stop (§10.2), never recorded as "unsigned". Each key id used is
  recorded in the manifest and in A36. Then extract only the named files (no `node`, no
  install scripts), compute sha256, sha384 and sha512, and compare with every published hash listed in §2.2. **At least
  two published hashes from separately operated services** (the npm registry, jsDelivr, cdnjs) must agree with the bytes,
  or the file is not vendored (§10.2). **What "independent" means here:** jsDelivr's and cdnjs's hashes are derived from
  the same npm publication, so the agreement protects against tampering in transport or at a mirror, not against a
  malicious publish; the registry signature and the 14-day freshness rule are the only guards against the latter, and A36
  says so. For d3 it also downloads cdnjs's copy and records whether its bytes equal npm's (K7). It writes `vendor/**` and
  `vendor/manifest.json` and prints only file names, sizes and match results. **axe-core 4.13.0** goes through the same
  steps (tarball, integrity, signature, the jsDelivr hash of `axe.min.js`); then, **by registry version, not from the
  local tarball** (which would write a `file:` spec into `package.json` and a scratch path into the lockfile), `npm install
  --ignore-scripts --save-exact axe-core@4.13.0`, under the same per-download permission. After it, V asserts that
  `package.json` names `"axe-core": "4.13.0"`, that the lockfile's `resolved` is
  `https://registry.npmjs.org/axe-core/-/axe-core-4.13.0.tgz` and that its `integrity` equals the verified sha512, and that
  `node_modules/axe-core/axe.min.js`'s sha256 equals the manifest's; any difference is §10.2's hash stop.
- **`vendor/manifest.json`**, per file: `name`, `package`, `version`, `role` (`page`, `font`, `tool`), `source` URLs,
  `npmIntegrity`, `sha256` (hex), `sha384` and `sha512` (base64, for SRI), `size`, `published` (each published hash and
  where it came from, with its match result), `signature` ("signed" with the key id and that key's `expires`, or
  "unsigned"), `licence` (SPDX id), `licenceFile` and its sha256, `notices` (for d3's
  bundled modules), `escapeRewrites` (filled by the build, §2.4), `fetchedAt` (date only).
- **`tools/vendor-verify.mjs`** (no network). Recomputes every vendored file's and licence's hashes against the manifest;
  `--offline <file>` also extracts each vendored script and each font from a built offline file and checks their sha256
  (an auditor's check that the file carries exactly the published bytes). `build.mjs` calls its check before assembling
  and fails on any mismatch; `test/vendor.test.mjs` runs it.
- **`tools/sbom.mjs`** writes `dist/zed-atlas-offline.cdx.json`, a CycloneDX 1.5 JSON SBOM, from the manifest with no new
  dependency: one component per vendored file (`purl` such as `pkg:npm/d3@7.9.0`, SHA-256 and SHA-512 hashes, SPDX
  licence), and the d3 bundle's sub-components from `notices`. The build calls it; B12-6 checks it.
- **`dist/SHA256SUMS`** (sha256sum format, `<hex>  <name>`) lists the offline file, the SBOM, the headers file and
  `dist/index.html`. `docs/offline.md` shows how to check it on Windows (`Get-FileHash -Algorithm SHA256` or `certutil
  -hashfile <file> SHA256`).

### 2.4 How the build inlines them

**One template, two outputs, each a configuration** (the judge's correction 3). `build()` gains `outputs` (default both):

```
fragment: {vendor: "cdn",    fonts: "link",   doc: false, csp: false, prefix: null}
offline:  {vendor: "inline", fonts: "inline", doc: true,  csp: true,  prefix: "zed-offline-12."}
```

K1 (b) later, or a later package's further field (a `langs` list, for example), is then a configuration change, not a
redesign.

- **Placeholders** (`PLACEHOLDERS`, `build.mjs:35`, gains two): `<!--@FONTS-->` replaces `src/index.html:2-4`;
  `<!--@VENDOR-->` replaces `:167-168` (so it stays before `<!--@ZDATA-->`). The order checks (`build.mjs:234-259` on the
  package-11 tree) gain these, each with a failure test.
- **Expansions:**

| Placeholder | Fragment | Offline file |
|---|---|---|
| FONTS | today's three `<link>` lines, byte for byte | nothing (the fonts go in `<head>` as one `<style>` of `@font-face` rules with `data:font/woff2;base64,` sources, `unicode-range` latin, `font-weight` 400 800 and `font-stretch` 62% 125% for Archivo) |
| VENDOR | the two CDN tags (with SRI per K7) | two inline `<script>`s: `d3.min.js`, then `topojson-client.min.js`, each the vendored bytes through `escapeScript` |

- **Escaping.** `escapeScript` rewrites only `</` and `<!--` (`build.mjs:79`). The build counts its rewrites in each
  vendored file and writes them to `escapeRewrites`; with zero, the inlined script text equals the published file exactly,
  which `vendor-verify --offline` relies on. With more than zero, `vendor-verify --offline` reverses exactly those
  rewrites before hashing, and A36 says so (expected 0: the local d3 modules contain neither sequence; `d3.min.js` is
  counted at G1). With more than zero, the build also confirms that the rewritten script still parses (`new
  vm.Script(text)`) and fails otherwise: the "no-op" reasoning in `escapeScript`'s comment covers strings and comments, not
  regular-expression literals. The vendored scripts are never passed through `trimScript`.
- **Script counts.** `INLINE_SCRIPTS` stays **7** (package 12 adds no inline script to the fragment). The closing-tag check
  (`build.mjs:296-297`) becomes per output: fragment 2 CDN + 7; offline 0 external + 7 + 2 vendor + 1 head script (ZBOOT,
  §3.2) = 10 inline.
- **CSP hashes** are computed over each inline script's final text, in document order, after assembly (§3.2).
- **Sizes.** The fragment keeps `MAX_BYTES` (`build.mjs:33`); the offline file gets `OFFLINE_MAX_BYTES = 3 * 1024 * 1024`;
  both fail the build when passed. The package bounds of K16 are acceptance checks (B12-5), not build failures.
- **Reproducible.** No timestamp or random value enters either output: ZDATA's `builtAt` is fixed by K21 (today it is the
  wall clock, `tools/zdata.mjs:551`); `fetchedAt` stays in the manifest. B12-7 builds twice and compares bytes.
- **Writes.** `dist/index.html`, `dist/preview.html` (still `PREVIEW_HEAD + fragment + PREVIEW_TAIL`, `build.mjs:68-73`),
  `dist/zed-atlas-offline.html`, the SBOM, the headers file and `SHA256SUMS`.

### 2.5 The fragment's tags (K7)

- With SRI: `<script src="…/d3/7.9.0/d3.min.js" integrity="sha384-…" crossorigin="anonymous"></script>` and the same for
  topojson-client, the digests taken from the manifest (sha384, matching jsDelivr's convention; the sha512 is recorded too).
- **G1 viewer check** (orchestrator, K7): the minimal probe page (the two exact tags and a few reporting lines, nothing
  from the build) published once as a private test artifact; the orchestrator opens it, and it must report
  `typeof d3.geoPath === "function"`, `typeof topojson.feature === "function"` and no error, and it reports the viewer's
  `lang`, `title` and framing (recorded in A36 for §4.2's 3.1.1 and 2.4.2 rows). The local wrapper (an
  `<iframe sandbox="allow-scripts">` around the real scratch build's `preview.html` content, built in a temporary
  directory as package 10's R-F did; nothing published) must boot (`window.ZedDebug.sim` present, 176 country paths drawn)
  with no console error. Either failing: today's tags ship unchanged, with the reason in A36. The probe's URL is recorded
  in A36.
- **Google Fonts** keeps its link (Google's CSS varies by browser, so it cannot carry SRI); a network that silently drops
  `fonts.googleapis.com` delays rendering only in the fragment, whose viewer needs the internet anyway (B.1).

### 2.6 The test tool

axe-core 4.13.0 is a devDependency (`package.json`, exact version, lockfile integrity), its tarball verified by
`vendor-fetch` and then installed by registry version with the lockfile checked against the verified sha512 (§2.3), used
only by `tools/smoke.mjs`. It is injected by reading `axe.min.js` from `node_modules` and
evaluating it through the DevTools protocol (`page.evaluate`, which the page's CSP does not govern), never by
`page.addScriptTag`, which K6's hash-only `script-src` would block in the offline file. If that fails, U12-4 alone may use
a separate browser context with `setBypassCSP(true)`; **U12-2 and U12-3, which prove zero requests and zero CSP
violations, never bypass the CSP.** It is never inlined in either output. Its manifest entry (`role: "tool"`) records the
sha256 of `axe.min.js` and the jsDelivr hash it matched.

---

## 3. The offline build

### 3.1 Outputs

| File | What it is | Tracked (K15) |
|---|---|---|
| `dist/zed-atlas-offline.html` | The complete English document, zombie and pathogen modes, exercise mode and the guide, every library and font inline | yes |
| `dist/SHA256SUMS` | sha256 of the files below and `dist/index.html` | yes |
| `dist/zed-atlas-offline.cdx.json` | The CycloneDX 1.5 SBOM | yes |
| `dist/zed-atlas-offline.headers.txt` | The CSP and `X-Content-Type-Options: nosniff` for an intranet server | yes |
| `docs/offline.md` | How to distribute, verify and run it (§3.8) | yes |

`.gitignore` gains a comment that these are tracked, like `dist/index.html`; `.gitattributes` marks them `-text` (§1.1).

### 3.2 The document's shape

```
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">                          (within the first 1,024 bytes: the page's non-ASCII text, "·", "—",
                                                 "→", "×", needs it on file://)
<meta http-equiv="Content-Security-Policy" content="…K6 (a)…">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Zed Atlas</title>
<script>ZBOOT</script>                          (the first script; its hash in the CSP)
<style>host reset (from PREVIEW_HEAD) + the static notices' rules, including
  #z-damaged{display:none} html:not(.zboot) #z-damaged{display:block} html.zdamaged #z-damaged{display:block}</style>
<noscript><style>#z-damaged{display:none!important}</style></noscript>
<style>@font-face … (FONTS)</style>
<style>…src/styles.css, as STYLES…</style>
</head>
<body>
<div id="z-legacy" …>…</div>                   (English; CSS-only, §3.7)
<noscript>…</noscript>                          (English)
<div id="z-damaged" …>…</div>                  (English; no `hidden` attribute: CSS shows it unless ZBOOT ran, §3.7)
…the template body, byte-identical to the fragment's from the skip link on, except VENDOR…
<!-- Third-party notices: … every licence text … -->
</body>
</html>
```

**ZBOOT** (offline only; about 0.5 KB): **first adds the class `zboot` to `<html>`** (which hides `#z-damaged`, §3.7);
defines `window.ZBOOT = {out: "offline", ver: "12", prefix: "zed-offline-12."}`; and registers the damaged-file check
(§3.7). It reads no storage and chooses no language: `lang="en"` is static markup. The fragment has no ZBOOT, and the page
treats its absence as `out: "fragment"` and the `zed.` prefix.

### 3.3 Size limits

The offline file's hard limit is `OFFLINE_MAX_BYTES` (3 MiB); its package bound is 2,200,000 bytes (K16). The estimate is
S11 + about 565,000–574,000 bytes: 2,051,000–2,092,000 bytes (1.96–2.00 MiB) over S11's likely range, so 108,000–149,000
bytes under the package bound (§6). The fragment's limits are K16's.

### 3.4 `file://` behaviour (probed in headless Chrome 155 on macOS; Edge is Chromium and expected to match, untested)

| Fact (probe) | Design response |
|---|---|
| Origin `null`, `isSecureContext` true | Clipboard `writeText` works inside a click; the existing select-text fallbacks stay (`copyCode` for the scenario code and `exClip` for the record and report, located by name). On a plain-`http:` intranet server the page is not a secure context and `navigator.clipboard` is undefined, so the fallback applies; U12-3 tests it (§3.6) |
| `a[download]` with a Blob saved its file | Save works at top level (`exSaveFile`, `src/app.js:9546`, which checks framing) |
| `history.replaceState` with a hash worked | Scenario codes in the hash work |
| `localStorage` is **shared by every local HTML file** in the profile | K5's prefix; the saved `.txt` record (or the copied record text) is the durable record; `docs/offline.md` warns that other local pages can read it |
| A meta CSP with script hashes and `font-src data:` ran with 0 violations; a `data:` font loaded | K6 |
| Module scripts fail from `file://` (origin `null`); other local files cannot be fetched | Everything is inline classic scripts, as today |
| A meta CSP with one altered inline script (hash mismatch) | The script is blocked silently; §3.7's CSS-revealed `#z-damaged` shows with no script running (the first draft's accessibility critic's probe, with the real meta-CSP-plus-hash setup) |

### 3.5 Storage

Every storage access goes through one helper, `skey(k)`, which maps `zed.<name>` to `ZBOOT.prefix + <name>` in the
offline file and returns `k` unchanged in the fragment: the `store` wrapper (`src/app.js:151-153`) and the three direct
`localStorage` calls for `EX_KEY` (`:7690`; the calls at `:7862`, `:7875`, `:7957`). A lint test (N-2) fails on any storage
access outside `store` and `skey` (calls such as `store.set('zed.theme')` go through `store` and pass). New key:
`zed.shortcuts` (E1, both outputs; `zed-offline-12.shortcuts` in the offline file). The offline page's storage note (K20)
says: saved state may be wiped when the browser closes on managed machines, and any other local page can read it; save
or copy the record. Where site data is blocked, storage access throws and the page runs without it (the existing
`desk.storageBlocked` notice, `src/exercise.js:207`; U12-3).

### 3.6 Downloads, print and clipboard

- **Save** exists only in the exercise **report sheet** (`exReportHTML` and `exReportClick`, located by name): "Save
  report" writes `zed-atlas-report-<planHash>.html` and "Save record" writes `zed-atlas-record-<planHash>.txt`. There is
  no `.json` record and no report `.txt`; the **record sheet** (`exRecordHTML`) is the paste-and-open sheet and has no
  Save. Save works wherever the page is top level; framed it stays hidden, as package 10 built it. File names stay ASCII.
  Text downloads are unchanged. **The durable record is the saved `.txt` record, or the copied record text.**
- **The saved report is inert HTML** (`aarHTML`, `src/exercise.js:3224`, with `AAR_CSS`, `:3215`; it writes `lang`
  today): its head gains `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src
  'unsafe-inline'">`.
- **"Print / Save as PDF"** (`window.print()`) appears **in the report sheet only**, beside its existing print hint
  (`out.printHint`), whenever the page is top level (preview and offline). The viewer, where `print()` does nothing, never
  shows it. Package 10's print stylesheet (`src/styles.css:2412-2413`, which hides everything but `#ex-sheet`) is
  unchanged.
- **The Save hint** (K20) after every Save, visible in the report sheet and announced through `#ex-status`, because
  `DownloadRestrictions` blocks downloads silently.
- **Clipboard:** unchanged mechanism. Two cases take the fallback: `navigator.clipboard` undefined (a plain-`http:`
  intranet server is not a secure context) and a rejected `writeText` (`DefaultClipboardSetting` 2). In both, `exClip`
  shows the record or report text selected and `#ex-status` announces "Selected: press Ctrl+C or ⌘C"; the scenario-code
  Copy (`copyCode`) announces the same outcomes through `#code-status` (E10). U12-3 tests both cases.

### 3.7 Static notices, boot failure, slow engines and old browsers

- **Static notices**, in English, readable when no script runs:
  - `#z-legacy`, **CSS-only**: visible by default and hidden by `@supports (color: color-mix(in srgb, red 50%, blue)) and
    selector(:has(a))`. A browser older than Chromium 111, and Internet Explorer (which ignores `@supports`), keeps it: "This
    page needs Microsoft Edge or Google Chrome, version 111 or later."
  - `<noscript>`: "Zed Atlas needs JavaScript. If your organisation blocks scripts in local files, ask IT to allow this
    file, or to serve it from an intranet web server (see the instructions distributed with this file)." The notices name
    no repository file, because a recipient may get the HTML file alone; the essential steps are also in the offline
    help (K20).
  - `#z-damaged`, **shown by CSS unless ZBOOT ran** (head rules of §3.2: `html:not(.zboot) #z-damaged` shows it; ZBOOT's
    first act adds `zboot`; a head `<noscript>` style hides it when JavaScript is off, so then only `<noscript>` shows).
    So it appears with no script running when the inline scripts are blocked: an intranet server's own CSP (§3.8), a
    policy, or any altered script byte (its CSP hash no longer matches, so ZBOOT never runs). ZBOOT also listens for
    `load`; if `window.ZEND` (the last statement of `src/app.js`, N-3) is not set by then, the file is incomplete (a
    gateway or a copy cut it, or a later script was blocked), and ZBOOT adds `zdamaged`. Its text covers both causes: "This
    file is incomplete or damaged, or its scripts were blocked. Download it again and compare its SHA-256 with the one
    published with it; if it matches, ask IT to allow this file's scripts (see the instructions distributed with this
    file)." No CSS animation-delay reveal is used: the reduced-motion block sets `animation: none !important`
    (`src/styles.css:2142`). **ZBOOT is ES5** (it must run in Internet Explorer mode, which ignores a meta CSP and runs
    inline scripts), and it **skips the `zdamaged` flag when `#z-legacy` is visible** (its computed `display` is not
    `none`), so an old browser shows the legacy notice alone, not both.
- **Boot failure.** The boot guard (`src/app.js:20-43`; its message at `:23`) also tests `d3.geoPath` and `d3.timer`. Its
  message stays "…Check the connection and reload." in the fragment and becomes the damaged-file text in the offline file
  (`ZBOOT.out`).
- **Slow engine (K14), offline file only.** After boot, the page times a computation it already performs at boot (no added
  engine work and no engine change); the fragment has no probe. Above a threshold set at G3 from 10× the reference machine's
  time, checked against one real JIT-less boot (U12-3), a dismissible `role="status"` notice with a named dismiss button
  (its texts keyed in `STRINGS.en`, K14) says: "Scripts are running slowly in this browser, perhaps because of a security
  setting. Futures and exercise replays will take longer." Per-future progress is added only if it needs no engine change (the
  futures already run one at a time through `MessageChannel`, `src/app.js:4970`; O checks at G2).
- **Internet Explorer mode** is covered by `#z-legacy`.

### 3.8 Locked-down estates: `docs/offline.md` (I)

What it covers, from the gov mapper's research:
- **Distribution:** an intranet or an approved file transfer, never e-mail. The file has the shape mail gateways flag as
  HTML smuggling (MITRE ATT&CK T1027.006: a Blob, `a[download]`, large base64 blobs); SharePoint Online makes `.html`
  files download rather than open (open the downloaded copy from disk).
- **Verifying:** `SHA256SUMS` on Windows; the SBOM; `node tools/vendor-verify.mjs --offline dist/zed-atlas-offline.html`;
  a note that a Git checkout keeps the files byte-exact through `.gitattributes`, and that a copy re-saved by an editor or
  a gateway with Windows line endings fails the hash check though it may still run.
- **Running:** Edge or Chrome 111+; `file://` or an intranet server with `headers.txt`'s CSP (a server's own stricter CSP,
  such as `script-src 'self'`, breaks the inline scripts); IE mode is unsupported.
- **Policies:** `DownloadRestrictions` (use Copy; values 1 and 4 may also block the saved `.html` report), a plain-`http:`
  intranet server or `DefaultClipboardSetting` (the select-text fallback: press Ctrl+C), DISA STIG session-only site data
  and `ClearBrowsingDataOnExit` (save or copy the record), blocked site data (the page runs without storage), a
  `URLBlocklist` entry for `file://` (serve it from an intranet), Edge's enhanced security mode (slow futures; ask IT for an
  exception for the file's location).
- **Privacy of storage:** other local pages in the same profile can read `zed-offline-12.*`; after a session, clear the
  saved exercise with the resume banner's "Discard" (pressed twice) or "Leave".
- **What it is not:** English only (Arabic and French are dropped for now, §5); Edge's built-in page translation is the
  likely stopgap for other languages, but it sends page text to a cloud service, is often disabled by policy and is
  untested here; not a forecast (the intended-use statement).
- **The essential steps are also in the offline file's help** (K20), for a recipient who has only the HTML file.
- **The hand-off matrix** (§4.5) and what was not tested.

### 3.9 Body-equivalence and the ban list

- **Body-equivalence (B12-2).** Remove from the fragment its title, FONTS and STYLES expansions at the start; remove from
  the offline file everything up to and including `#z-damaged`, and the closing notices comment; replace each output's
  VENDOR expansion by its placeholder. The two remainders must be byte-identical, and the offline head's STYLES `<style>`
  must equal the fragment's. So the two outputs can differ only where the configuration says.
- **The ban list (B12-4)** on the offline file, outside `<script>` bodies: an HTML `src`, `srcset` or `href` attribute
  holding a URL with a scheme, `<link`, `<iframe`, `<object`, `<embed`, `<img`, `<audio`, `<video`, `@import`, `url(http`,
  and any `http:` or `https:` URL in any attribute. Inside the page's own scripts (not the vendored ones, whose bytes are
  verified): `fetch(`, `XMLHttpRequest`, `import(`, `new Worker`, `importScripts`, `sendBeacon`, `WebSocket`,
  `EventSource`. (d3's bundle contains `fetch` in d3-fetch; the app never calls it, and the CSP blocks it anyway.) At run
  time U12-3 asserts no element with `src` or `srcset` exists in any state.

---

## 4. Accessibility

### 4.1 Target and claim

WCAG 2.2 Level AA: it is ISO/IEC 40500:2025 and meets or exceeds every regime the gov mapper checked (EN 301 549 V4.1.1,
whose EU citation is still pending; Section 508's WCAG 2.0 AA; the US DOJ Title II rule's WCAG 2.1 AA; the UN system's WCAG
2.1 AA). **The claim, everywhere (`docs/accessibility.md`, README, SPEC), is "tested against WCAG 2.2 AA", never
"certified" or "compliant".** `docs/accessibility.md` lists every criterion's result, every waiver, every known gap and the
hand-off matrix.

### 4.2 The audit list

The "Result before" column is the first draft's mappers' and critics' probes of package 10's tree (the planner's checks
where marked). Package 11 added pathogen mode's surfaces since, so **R-A re-audits every row in both modes on package 11's
accepted head at G0 and G3**, and any new failure joins the fixes under §10.2's rules.

| SC | Level | Result before | Package 12 |
|---|---|---|---|
| 1.1.1 Non-text content | A | Map `role=img` with a live name; timeline and country chart `aria-hidden` with no history alternative | E5, E14 |
| 1.2.1–1.2.3 Media | A | No audio or video | N/A |
| 1.2.4 Captions (live), 1.2.5 Audio description (prerecorded) | AA | No audio or video | N/A |
| 1.3.1 Info and relationships | A | Table lacks row headers; `<ol role=tabpanel>` orphans its items; CSS-generated texts that may carry meaning (failure F87) | E5, E6, E16 |
| 1.3.2 Meaningful sequence | A | Pass (DOM order) | — |
| 1.3.3 Sensory characteristics | A | Pass | — |
| 1.3.4 Orientation | AA | Pass (no lock) | axe's `css-orientation-lock` now run (K8) |
| 1.3.5 Identify input purpose | AA | N/A (no personal-data inputs) | — |
| 1.4.1 Use of colour | A | Status chips carry text; the map relies on the Table | E5 |
| 1.4.2 Audio control | A | N/A | — |
| 1.4.3 Contrast (minimum) | AA | Dark passes; light fails five texts (3.65–4.49:1) | E3 (K11); `.g-stale` by token only |
| 1.4.4 Resize text | AA | Pass by zoom (font sizes are px) | — |
| 1.4.5 Images of text | AA | Pass | — |
| 1.4.10 Reflow | AA | Pass at 320 px and 400% (320×256) | Re-checked in both outputs (U12-8) |
| 1.4.11 Non-text contrast | AA | Search border 2.997:1 light; tracks 1.22 and 1.19 | E3 |
| 1.4.12 Text spacing | AA | `#cp-humans` clips by 3 px | E9 |
| 1.4.13 Content on hover or focus | AA | Tooltip and story tip not dismissable; the story tip closes when the pointer moves onto it | E2, E2b (K17); the pointer-following map tooltip: **partially supports** (hoverable not met; content also in the panel and the Table) |
| 2.1.1 Keyboard | A | Pass | The `e.code` matcher (E1) for non-QWERTY layouts |
| 2.1.2 No keyboard trap | A | Pass (traps release on Esc) | — |
| 2.1.4 Character key shortcuts | A | **Fail**: 13 global single-key shortcuts, no way off (and package 10's `exKey` answers R, N, S, `.` and F) | E1 (K10); off leaves Space and the arrow keys working (not character keys) |
| 2.2.1 Timing adjustable | A | Pass (package 10's countdown is the facilitator's own) | — |
| 2.2.2 Pause, stop, hide | A | Pass (play/pause, Space) | — |
| 2.3.1 Three flashes | A | Pass | — |
| 2.4.1 Bypass blocks | A | Pass (skip link) | — |
| 2.4.2 Page titled | A | Pass (the viewer's title per `PREVIEW_HEAD`'s comment) | The offline file's own `<title>`; K7's probe page reports the viewer's actual `title` |
| 2.4.3 Focus order | A | Pass | — |
| 2.4.4 Link purpose | A | Pass | — |
| 2.4.5 Multiple ways | AA | N/A (one page) | — |
| 2.4.6 Headings and labels | AA | Pass | — |
| 2.4.7 Focus visible | AA | Pass (2 px `--focus`); under forced colours the scrubber's and story markers' focus rings, drawn as box-shadow with the outline suppressed, would vanish | Forced colours (E4); U12-7 checks every outline-suppressed control |
| 2.4.11 Focus not obscured (minimum) | AA | Fails under the docked transport, sticky drawer parts and phone sheets | E8 |
| 2.5.1 Pointer gestures | A | Pass | — |
| 2.5.2 Pointer cancellation | A | Pass | — |
| 2.5.3 Label in name | A | **Fail**: "Guide" vs "How it works"; "N. America" vs "North America" (`src/index.html:11`, `:38`) | E7; axe's `label-content-name-mismatch` now run (K8) |
| 2.5.4 Motion actuation | A | N/A | — |
| 2.5.7 Dragging movements | AA | Pass: the scrubber sets the day on `pointerdown` (planner, package 10's tree) and by keys; the map has no drag-pan | — |
| 2.5.8 Target size (minimum) | AA | Story markers 18×22 pass by spacing while 24 px apart, and by the Equivalent exception (the scrubber reaches every day); the map's small country paths pass by the Equivalent exception (the Table's rows and the country search reach every country; axe's `target-size` does not test SVG paths, so R-A records this) | Waiver W1 (§4.5) if axe flags the markers |
| 3.1.1 Language of page | A | Pass (host `lang="en"`, per `PREVIEW_HEAD`'s comment) | The offline file declares `<html lang="en">`; K7's probe page reports the viewer's actual `lang` |
| 3.1.2 Language of parts | AA | N/A (English only) | — |
| 3.2.1 On focus, 3.2.2 On input | A | Pass | — |
| 3.2.3 Consistent navigation | AA | N/A (one page) | — |
| 3.2.4 Consistent identification | AA | Pass | — |
| 3.2.6 Consistent help | A | Pass | — |
| 3.3.1 Error identification | A | **Fail**: search no-match only sets `aria-invalid`; an invalid scenario code shows a transient "Invalid" on Load and a visually hidden status (the Load handler and `#code-status`, located by name); the seed field (`#seed-input`, `src/index.html:126`) silently sets `aria-invalid` on invalid input, with no visible message and no `[aria-invalid]` style, and blur silently restores the old seed | E10 (all three) |
| 3.3.2 Labels or instructions | A | **Fail** for the seed field: no format instruction (valid seeds are 1–7 base-36 characters, `parseSeed`); otherwise pass | E10 (the seed line states the format) |
| 3.3.3 Error suggestion | AA | Pass (records' refusals say why), except the seed field, which suggests nothing | E10 |
| 3.3.4 Error prevention (legal, financial, data) | AA | N/A | — |
| 3.3.7 Redundant entry | A | Pass | — |
| 3.3.8 Accessible authentication | AA | N/A | — |
| 4.1.2 Name, role, value | A | Board list; phone sheets lack a dialog role; guide modal without `inert` | E6, E11, E12 |
| 4.1.3 Status messages | AA | **Partly**: `#live` (throttled), `#ex-status` and `#code-status` pass, but the scenario-code Copy (`copyCode`) reports "Copied" or "Selected" only by flashing its button label for 1.6 s (`flashButton`), which is not a programmatic status message and gives no Ctrl+C instruction | E10: its outcomes through `#code-status`; E10's new lines use `role=status`; K20's Save hint through `#ex-status` |
| (4.1.1 Parsing) | — | Removed in 2.2 | — |

Beyond AA, recorded but not gated: reduced motion already passes (the CSS kill at `src/styles.css:2142` and `reduced()`;
package 10's smoke checks, on the preview), and is re-checked in the offline file after package 12's fixes (U12-8's
reduced-motion run; any new scrolling code passes `behavior: reduced() ? 'auto' : 'smooth'`); forced colours (E4, K12); about 28 dispatch tab stops between the sliders and the leaderboard
(B.2: roving focus); px font sizes ignore the browser's text-size setting (zoom works).

### 4.3 The fixes (owner A; each found again by selector or function name)

- **E1 (2.1.4).** `SHORTCUTS` (`src/app.js:6357`), `onKey` (`:6404`) and package 10's `exKey` (`:8324`): a switch
  "Single-key shortcuts: on/off" in the help popover (`initHelp`, `:6363`), stored as `zed.shortcuts` through `skey`,
  default on. **Off:** the character keys (letters, digits, `.`, `/`, `?`, and G closing the guide) do nothing in `onKey`,
  and `exKey` neither blocks nor announces them (no "key off" message for a key that does nothing); Esc, Space (play,
  pause, and `exKey`'s turn rule), the arrow keys and `exKey`'s halted branch keep working. **The matcher** (one function,
  `shortcutKey(e)`, used by both handlers; `onKey` switches on `e.key` today and `exKey` tests `e.key`):
  - **digits:** `e.key` `1`–`3` as today (Numpad digits with NumLock on included); otherwise `e.code` `Digit1`–`Digit3`
    when Shift is not held (AZERTY's unshifted `&`, `é`, `"`; an Arabic layout's digits). Holding Shift on QWERTY (`!`,
    `@`, `#`) still does nothing, as today; Numpad keys with NumLock off keep their navigation meaning;
  - **letters:** `e.key` when it is an ASCII letter; otherwise `e.code` `KeyX` (an Arabic layout's `ق` on `KeyR` is R);
    F's "ignored with Shift" rule is unchanged;
  - **`.`, `/`, `?`:** `e.key`; only when `e.key` is not ASCII, `e.code` `Period` → `.`, `Slash` → `/`, Shift+`Slash` →
    `?`. So AZERTY's `!` (on the US Slash key) never opens search, and an Arabic layout's `ز`, `ظ`, `؟` keys work.
  `exKey`'s "key off" announcement names the matched Latin key (R, not `ق`). The help's key caps say they are those of a
  US layout. Shortcuts stay ignored in inputs and in exercise sheets, as now (`ex.lock` handling in `onKey`). On QWERTY no
  key behaves differently. **When the switch is off**, the title hints "(G)", "(?)" and "(F)" (`src/index.html:11`,
  `:14`, `:42`) are dropped from the titles and the help's key caps are marked as off, so nothing advertises a key that
  does nothing; when on, both are as today. `docs/accessibility.md` records, with R-A's agreement, why Space stays active
  (a non-character key under 2.1.4, although some auditors count it as one).
- **E2 (1.4.13).** `handleEscape` (`:6390`) gains a branch **after package 10's halted branch** (`if (ex.halted) …`, which
  stays first: halted, Esc acts on nothing behind the cover) and before the sheet branch: if the map tooltip or the story or
  intervention tip is shown, hide it and stop. Halting an exercise also hides both tips. The map tooltip then stays hidden
  until the pointer leaves the country (K17).
- **E2b (1.4.13, hoverable).** `#story-tip` (`src/styles.css:1012-1020`) gets `pointer-events: auto`; the story bar's
  `pointerout` (`src/app.js:2766`) and the tip's own `pointerleave` close it only when the pointer is on neither the marker
  nor the tip, after a short grace (about 300 ms) so the pointer can cross the gap between them; focus behaviour is
  unchanged.
- **E3 (1.4.3, 1.4.11).** K11's tokens in the light block (`--zombie-text` is defined at `src/styles.css:52`, `:130` and
  `:165` on the package-11 tree; only its light value changes), `--cleared-text` used by `.chip--cleared` (`:1244`) and `--zombie-text` by
  `.chip--denying` (`:1237`), `.ex-stamp` and `.g-stale` through their tokens; placeholder colour `--ink-2`; a 1 px `--edge`
  **border** on tracks (the range tracks today use an inset box-shadow, `src/styles.css:293-325`, which forced colours
  drop). `.g-stale` is used only inside the realism section, so it is fixed by its token and never by reading the section.
- **E4 (K12).** `@media (forced-colors: active)`: `[aria-pressed="true"], [aria-selected="true"], [aria-checked="true"],
  [aria-current]` get `outline: 2px solid Highlight` (`aria-checked` covers the speed radios, `src/index.html:49`, and E1's
  switch if it uses `role=switch`); `#map, #legend { forced-color-adjust: none }`; focus rings `Highlight`, including an
  explicit `outline` for the two controls that draw focus as a box-shadow with the outline suppressed
  (`#scrubber:focus-visible`, `src/styles.css:929`, and `.story-marker:focus-visible`, `:1010`); the range sliders
  (`appearance: none`, gradient and box-shadow thumbs, `:293-325`) get a `CanvasText` border on the track and a
  `Highlight` thumb so they stay visible in a contrast theme.
- **E5 (1.1.1, 1.3.1, K19).** `makeTableRow` (`src/app.js:3884`): the country cell becomes `<th scope="row">`; a
  **Measures** column lists public orders (borders sealed, flights grounded, martial law or stay at home, the latter from
  package 11's terms in pathogen mode) in every view, and "denying" and "undetected" only with fog off (the U6-9 leak scan
  covers the new column). **Header styling:** before the country cell becomes a `th`, the `#country-table th` rules
  (`src/styles.css:848-868`: sticky `top: 0`, 11 px uppercase, full-width flex sort buttons; and the phone rules at
  `:2010-2012`) are re-scoped to `#country-table thead th`, so the row headers keep today's cell look (U12-1 compares text
  only and would not catch a styling change; R-P checks it). **Phones** keep every column inside the existing scroller
  `#table-wrap` (`overflow: auto`, `:838-846`), which gets `tabindex="0"`, `role="region"` and `aria-labelledby` the
  Table's heading; no second scroller is nested. **The map's name** is set in `updateMapAria` (located by name; two
  `setAttr(map.svg, 'aria-label', …)` calls, one per branch), not beside the strain cards' `'role', 'img'` (that is
  `cardBar`): both branches use `sim.day` today (the fog branch through `officialView(sim.day)` and
  `W.knownFallen[sim.day]`, the truth branch through `H.infected[sim.day]`), and `setViewDay` never calls it (the tick
  calls it only when `sim.day % 10 === 0`). E5 makes both branches use `viewDay()`, calls `updateMapAria` from
  `setViewDay`, and appends "The Table button lists every country." as an `src/app.js` literal, so the `ZTerms`
  `map.aria*` and `map.ariaFog*` keys stay unedited. For a screen-reader user under the virtual cursor: `renderTable` (`:3837`) re-sorts rows live
  with `insertBefore` and only a pointer press holds the order today, so the order is also held **while focus is inside the
  table** (values still update) and re-sorted on blur or on a header press; the selected row's `aria-selected` on a plain
  `<tr>` (`:3870`), which screen readers do not announce outside grids, becomes `aria-current="true"`. A "Change since last
  turn" column in exercise mode goes to B.2.
- **E6 (1.3.1, 4.1.2).** `<ol id="board-list">` keeps its id and list role; `role="tabpanel"` and its ARIA attributes move
  to a wrapping `div` (`src/index.html:102`).
- **E7 (2.5.3).** `#btn-guide` (`src/index.html:11`): drop `aria-label`; both spans stay content, the one not shown at a width
  is `display: none`, so the name is the visible text ("How it works", or "Guide" under 480 px); smoke's "reads Guide"
  check still holds (G0 locates it). Continent buttons (`:38`): `aria-label` "N. America (North America)".
- **E8 (2.4.11).** `scroll-padding-block-end: var(--transport-h)` on the scrolling root for the docked phone transport
  (package 10 has scroll padding in exercise mode only, `src/styles.css:2364`, `:2385`). `--transport-h` **does not exist
  yet**: E8 defines it and keeps it measured with a `ResizeObserver` on `#transport`, as package 10's `ex.pad` does, because
  text-spacing overrides and zoom make the docked transport taller. `scroll-padding-block` on the drawer, the sheets and
  the guide (its sticky `.guide-head`, `:1637`) for their sticky parts.
- **E9 (1.4.12).** `#cp-humans` (`src/styles.css:1342`): wrap instead of `nowrap` + ellipsis under the spacing overrides.
- **E10 (3.3.1, 3.3.2, 3.3.3, 4.1.3).** The country search shows "No country matches" in a visible `role=status` line;
  the scenario-code field shows its refusal ("Not a valid scenario code") in the same kind of visible line (today
  `#code-status` is `sr-only` and the Load button flashes "Invalid"); the **seed field** (`#seed-input`; its `input`
  handler, located by token) shows, while its value is invalid, a visible `role=status` line that states the format
  ("A seed is 1 to 7 letters or digits", per `parseSeed`), with an `[aria-invalid="true"]` style, and says on blur that the
  previous seed was kept; the **scenario-code Copy** (`copyCode`) sends both its outcomes ("Copied"; or "Selected: press
  Ctrl+C or ⌘C") through `#code-status` as well as flashing its label as today.
- **E11 (4.1.2).** One shared `setInert(except)` helper used by the guide and package 10's halt cover (its `inert`
  handling, located by token at G0).
- **E12, E13.** Phone sheets `role="dialog"` with `aria-labelledby`; `#demo-banner` (`src/index.html:18`) in a
  `role="region"` with a name.
- **E14 (K18).** Visually hidden weekly tables (`.sr-only`) after `#timeline-svg` and `#cp-chart`, rebuilt when the run or
  the country changes and when playback pauses or ends; **while playing, the new week's row is appended in place** at most
  once per simulated week, never on every simulated day and never by rebuilding the table (DOM churn, screen-reader noise
  and a lost reading position); fog views use official figures only, with headings in the reported wording (`tl.off.1`,
  the `tl.valuetext.fog` phrasing; K18); truth views use the `tl.band.*` labels.
- **E15.** `gTable`'s wrapper (`src/app.js:6915`) gets `tabindex="0"`, `role="region"` and `aria-labelledby` its caption
  when it has one; axe's `scrollable-region-focusable` passes. This helper also builds the realism section's tables; the
  change is in the helper, never in the section, and `#g-real` stays out of axe (the judge's check: a row-header gap inside
  `#g-real` cannot be fixed without editing the section, so it is a documented exception). `gTable`'s closing line is the
  line just before the guideRealism protected range (§4.7), so it is edited under §4.7 (a), by an in-memory script.
- **E16 (1.3.1, F87).** The `content:` texts (`src/styles.css:1203`, `:1779`, `:2034`, `:2209` on the package-11 tree;
  "Fell · Long night · Contained", "Demo" and "Live" on package 10's; G0 lists which carry meaning and which are
  decorative) move to DOM text (or `attr(data-label)`), rendering identically.
- **E17 (K7).** The SRI attributes; no DOM or visual change.
- **Where A's CSS goes.** U10-B (`test/build.test.mjs`, located at G0) treats everything from the "Exercise mode (package 10"
  comment (`src/styles.css:2227` on the package-11 tree) to the end of `src/styles.css` as the exercise block and requires
  every selector in it (inside `@media` too) to be scoped to `#ex-*`, `#setup-ex`, `.ex-*` or `body.is-exercise`. So every
  new non-exercise rule (forced colours, E-fixes) goes **before** that comment, and every override for an exercise surface
  goes inside the block starting with one of those prefixes. U10-B is never edited. New declarations should use logical
  properties (§5.2; guidance, not an acceptance gate).

### 4.4 The map's non-visual equivalent

The **Table** (`src/index.html`, its button and section; `renderTable`, `makeTableRow`, `src/app.js:3837-3900`) is the
equivalent: 202 rows, sortable, with an `sr-only` caption and `aria-sort`, opening the country panel. E5 completes it (row
headers, Measures, phones, an order held while focus is inside, `aria-current`). The map's `role=img` name points to it
and names the viewed day. Charts get E14. The report's chart already has a table (package 10's AAR, per the mapper).
**U12-6 proves equivalence by tasks, not structure:** from the CDP accessibility tree alone, a probe answers which countries
fell this turn, which measures are in force in a named country, and the official count under fog, and compares each answer
with the page's state; in pathogen mode (COVID-like), the same with pathogen wording.

### 4.5 Automated scan, manual checks and the hand-off matrix

- **axe-core 4.13.0 in the smoke (U12-4),** injected from `node_modules` as §2.6 says. Context: the whole document
  **excluding `#g-real` and the held-out preset surfaces** (§4.6). Matrix: {fragment preview, offline file} × {light,
  dark} × {1440, 390 px}, **8 cells**, each over **the same state list in both modes** (so A-aa's "both modes" rests on
  scans, not on one pathogen state):
  - **Zombie mode (12):** demo; setup open; help open; a country panel; the end card; the Table; fog on; a 2-turn exercise
    (desk, facilitator panel, brief, report sheet); the guide.
  - **Pathogen mode, COVID-like (10), wherever the surface differs:** the main view; setup on the pathogen tab; a country
    panel (with `#cp-hidden-row` and the other pathogen-only rows); the end card; the Table; fog on; the guide
    (`guideHTMLPg`, with `#g-real` and the held-out preset surfaces excluded); a 2-turn COVID-like exercise (desk, brief,
    report sheet).
  - **Error and fallback states, in both modes (8 each):** search no-match; an invalid scenario code; an invalid seed; the
    planner; the halt cover; the resume banner; the Save hint shown; the slow-engine notice (through its debug override).
  - **Once per theme, offline file only:** `#z-damaged` on a truncated copy (2 scans).
  - **Once:** a saved report (`aarHTML`'s standalone output) opened from `file://` (U12-9 checks its CSP at run time).
  About 38 states per cell, about 300 scans in all (§6).
  **Configuration:** `runOnly` tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; then, from `axe.getRules()` at
  run time, **every rule that carries a WCAG A or AA tag but is off by default** (the WCAG 2.2 rules such as `target-size`,
  and experimental rules such as `label-content-name-mismatch` and `css-orientation-lock`) is enabled by name in `rules`,
  and the smoke asserts that **each such rule** appears in the result's `passes`, `violations`, `incomplete` or
  `inapplicable` (so it ran); a second run with the `best-practice` tag is reported separately. **Pass rule:** zero
  violations of any WCAG-tagged non-experimental rule **at any impact** (some WCAG rules are only "moderate", for example
  `form-field-multiple-labels`), and zero serious or critical best-practice violations, outside the waiver list.
  **Incomplete results and experimental-rule violations** are counted per rule id and cell; R-A resolves each (contrast
  over the map and gradients are expected) and `docs/accessibility.md` records how; none is silently ignored. **Output:** rule id, impact and CSS selector per node only, never `html`,
  `failureSummary` text or page text (a held-out-safe report).
- **Waivers** (each with its WCAG reasoning, in `docs/accessibility.md` and A36; R-A must agree; no other):
  - **W1** `target-size` on timeline story markers, if flagged: the Equivalent exception of 2.5.8 (the scrubber and
    its keys reach every day; each marker's story is in the dispatches). With `target-size` now actually run, W1 can
    trigger. (The map's country paths need no waiver: axe does not test SVG paths, and §4.2's 2.5.8 row records their
    Equivalent exception.)
  - New waivers are a stop (§10.2), never added by a builder alone.
- **What axe cannot judge**, checked by U12-5 to U12-8 and R-A: 2.1.4, 1.4.13 dismissal, Table equivalence, focus order,
  live-region volume, reflow at 200% and 400%, forced colours (including focus visibility), reduced motion, the map
  paths' target size (2.5.8's Equivalent exception).
- **Hand-off matrix** (not an acceptance gate; recorded in `docs/accessibility.md` and `docs/offline.md` for the user's
  testers): Windows 10 and 11; Edge Stable and Edge Extended Stable (Chromium 111 or later), Chrome; NVDA, JAWS and
  Narrator; **Windows Voice Access or Dragon** (2.1.4 with the switch on and off; 2.5.3's speakable names); a contrast
  theme; 200% and 400% zoom, and **Windows Magnifier at 200–400% over the map tooltip and the story tip** (1.4.13);
  **AZERTY and Arabic keyboard layouts** (K10's matcher); Edge's enhanced security mode; `DownloadRestrictions` 1, 3 and 4
  (1 and 4 for the saved `.html` report); session-only cookies (and `DefaultCookiesSetting` 2); the offline file opened
  from a SharePoint download and **from a UNC network share**; **Edge's built-in page translation** (the likely stopgap for
  non-English users; it needs the cloud and is often disabled by policy). Headless Chrome on macOS cannot show these.

### 4.6 The realism section and the held-out preset surfaces in the accessibility work

- **`#g-real`** (the guide's realism section in zombie mode; package 11's "what was checked" body in pathogen mode, under
  the same id) is never edited, captured as text, scanned or shown in a screenshot: axe excludes it; the English-identity
  fixture holds only a sha256 of its text; every probe sets `#g-real { display: none !important }`, checked by
  `getComputedStyle`, before any screenshot; a full-page or whole-guide screenshot is never taken. Clipped element
  screenshots of other guide sections are allowed after that hiding (for R-P's presentation check and K3's font
  comparison).
- **`.g-stale`**'s contrast is fixed by its token only (E3). **E15**'s change is in the shared `gTable` helper, never in
  the section; a row-header gap inside `#g-real` is a documented exception in `docs/accessibility.md`.
- **The held-out preset surfaces** (K4): G0 lists their selectors by package 11's names in `test/fixtures/protected.json`
  (names only); they are hashed in the identity fixture, hidden before every screenshot and layout read, excluded from
  axe, and hidden in reviews. No SARS-like or mpox-like world is run by any test, smoke check, screenshot, probe or
  reviewer in package 12.
- **The about-the-data note** (`src/index.html`, `p.about-note`, found by its class; `:147` on the package-11 tree by a
  count-only scan, which also flags `:88`) and **the guide's data line** in the `g-data` section name the held-out
  datasets but hold no held-out data; package 12 does not edit them, so nobody needs to read them. **Builders locate such
  lines by token** (`class="about-note"`, and a count-only scan for `sars|mpox|held` that prints line numbers only),
  **never by a number in this plan** (the planner's ":142" and "lines 142 and 146" were package 10's numbering). Because
  U12-1's fixture captures every visible text node and §8's cross-check forces every text-bearing element into a captured
  state, **`tools/en-identity.mjs` stores as a sha256 only** (reported by selector) every captured text node whose text
  matches that scan, tested in the page and never printed; this covers the note, the guide's data line and anything
  similar, so no fixture or fixture diff prints them.

### 4.7 Protected ranges and diff hygiene

- **Protected**, each defined **by tokens, never by line number**:
  - **the guideRealism range:** from the line after `gTable`'s closing line to the line before `function guideRegions`.
    On the 9,695-line tree that is 6935–7084 (`const gTable` 6930, closing at 6934 by a numbers-only brace count;
    `function guideRealism` 6953 is the first top-level declaration in the range; `function guideRegions` 7085). The phrase
    "from the first helper before it", used before, is dropped: it read two ways, and one reading left earlier realism
    helpers unprotected;
  - the `gSec('g-real'` call lines in `guideHTML`;
  - package 11's pathogen "what was checked" body: the `gSec('g-real'` call in `guideHTMLPg` and whatever it calls to
    build that body (§1.6).

  `tools/protected.mjs` finds them by these names and tokens and prints only pass or fail; `--ranges` prints their line
  numbers only. **G0 records in `test/fixtures/protected.json` the name of the first top-level declaration inside the
  guideRealism range** (expected `guideRealism`). `tools/protected.mjs` and N-1 assert at every gate that each range's
  sha256 is unchanged, that `gTable`, `gSec` and `GUIDE_SECTIONS_ALL` lie wholly outside every range, and that the first
  top-level declaration after `gTable`'s end is the recorded one (so no declaration slips in between `gTable` and the
  range unprotected). **The planner's "never printed: 6916–7069" (§12.2) was a conservative filter window on the
  9,680-line tree, not the range**: it included `gTable`'s own body (6915–6919 there), which E15 edits.
- **No edit inside them; no reading of them.** Edits sit right beside them: E15's `gTable`, whose closing line is the
  line before the guideRealism range. **The `g-unreal` calls right after each `g-real` call are not edited by any package
  12 fix** (they were keying targets, which went with localisation); any edit there falls under (a) below. So **every diff
  of `src/app.js` in package 12 is printed with `-U0`** and through `tools/protected.mjs --filter`, which drops any hunk
  overlapping a protected range; plain `git diff`, `git show` or `git log -p` on `src/app.js` with context is not used.
  The ledger re-point already uses `-U0` (§7.3). A protected line printed by mistake is logged as an exposure and recorded
  in A36 (§10.2).
- **Reads, greps and edits near them.** Tool output would print protected lines: an Edit tool's result snippet, a Read
  window (2,000 lines by default), an ordinary grep. So, for every builder and reviewer:
  - **(a) Edits within 10 lines of a protected range** are made by an in-memory script (read the file, locate the target by
    its token, replace, write) that prints nothing but "done" or the failure; never with the Edit tool.
  - **(b) Every Read of `src/app.js`** uses an explicit offset and limit whose window, checked **immediately before the
    read** against `node tools/protected.mjs --ranges` (line numbers only), stays at least 10 lines clear of every
    protected range.
  - **(c) Every grep of `src/app.js`**, alone or with other files, is piped through **`tools/protected.mjs --filter`**,
    the one shared filter: it reads the output on stdin, **parses both forms** (`NN:` / `NN-` from a single-file grep and
    `path:NN:` / `path-NN-` from a multi-file grep), **re-locates the ranges from the live files on every call**, and drops
    any `src/app.js` line within a protected range ± 10, and any `src/index.html` line that a count-only held-out-name scan
    flags (§4.6), plus any line it cannot parse. The only exception is a `grep -n -o` whose pattern is a **fixed token**
    (no wildcard that can capture neighbouring code), which prints tokens and line numbers only. **Cached line windows
    are forbidden**: a filter or read window with fixed numbers goes stale when anyone edits above the ranges (during
    this revision's review package 11's builders moved them by 15 lines, and a two-file grep through a filter that parsed
    only `NN:` printed one protected line, §12.4). Until `tools/protected.mjs` exists (before G0), anyone who greps
    `src/app.js` uses a scratch filter with the same two properties.
  - The ranges are re-derived by `--ranges` after every edit to `src/app.js`, because edits above them move them.
- **Git history.** Package 11's commit **bodies are never printed** (some describe its held-out measurement): history is
  read by subject only (`git log --format='%h %s'`), and neither `git show` nor `git log -p` is used on `README.md`
  (§12.2 records the planner's earlier grep of commit bodies).
- **README:** lines 64–493 and package 11's held-out results subsection (its line range in A35) are never printed; any
  README edit near them is made by an in-memory script that prints nothing. Package 12 inserts **no line** into README
  before its new final section (§7.2), so neither range moves.
- **Builds** read `REALISM_FILE` internally (package 11's realism file); `window.ZREALISM` is never printed or parsed by
  anyone in package 12.

---

## 5. Localisation: deferred

### 5.1 The user's decision

On 2026-10-18 the user decided, in their own words: **"we should drop arabic and french for now"**. This is the user's own
decision, not one of Claude's delegated answers. Package 12 ships **English only, in both outputs**, and builds no
localisation.

**Relayed with the decision** (in the orchestrator's brief; these are not the user's quoted words, and §0 says relayed
text is not the user's approval): **Arabic** becomes its own later package once a partner commits to a pilot and can
supply a native public-health reviewer; **French** likewise if a francophone partner appears. The orchestrator confirms
at the plan commit whether the user stated or approved these conditions (§9 step 0). They are recorded in B.2 as an
**open choice for the user's end review**, and A36 records the quoted decision and, separately, the relayed conditions
with the orchestrator's confirmation.

The first draft stays unchanged at **`/Users/stratos/Documents/package-12-plan-draft.md`** (2,105 lines; sha256
`23d3ae8ecae15a179cd757c51b16e78c90963acc1a27363bb7c5b5ee5a15163f`, taken by this revision's finaliser on 2026-10-18;
outside the repository; package 12 neither copies nor edits it) as that later package's starting point, which checks the
hash and line count before it starts. Its numbers below are **the first draft's own** (§0.2 is the key; several of them
mean different things in this plan): its §5 (architecture, key catalogue, extraction, formats, event templates, names,
right-to-left layout, fonts, the language control, the guide's English swap of the realism section, the held-out preset
surfaces' English islands, record neutrality, the translation process, the protected ranges); **first-draft decisions
K5–K12, K14, K15, K24, K33, K34 and K38** (and first-draft K1 (b), first-draft K2's table options and first-draft K13's
translation half); its builders and reviewers K (keying), T, R-I, R-T2 and R-BT; **first-draft tests I-1 to I-16, P12-X1,
X3, X4 and T12-1** (first-draft P12-X1 is not this plan's P12-X1); **first-draft smoke checks U12-4 to U12-6, U12-12,
U12-15 and U12-16** (not this plan's U12-4 to U12-6, which are axe, keyboard and the Table); and its §13 review (the
critics' localisation amendments). SPEC's B.2 entry (§7.1) will cite this local path, which lies outside the repository;
it says so, with the hash. It predates package 11's build, so that package re-checks it against the code as it then stands: for example
its `ZTerms.addLocale` and `ZExercise.addLocale` designs against the built modules (§1.6), its string counts (about 2,330
strings before package 12's own additions), its size estimate for the French and Arabic tables (about 462 KB, pseudo
translations) and its line citations, all of which were taken on package 10's tree.

### 5.2 What package 12 still does that keeps the door open (at no extra cost)

These three rules are **Claude's design choices under the delegation**, not part of the user's decision and not a standing
rule; §0 ("Not asked") flags them for the user's end review.

1. **No new hard-coded English in new code where keys already exist.** New text on an exercise surface (the desk, the
   facilitator panel, the sheets; for example K20's Save hint) goes through `ZExercise`'s `t()` as a new key in
   `STRINGS.en`, so U10-13's pseudo-locale check covers it at once (U10-13 already enforces this); new mode-dependent text
   reuses package 11's `ZTerms` keys (E14's table headings use the timeline's band labels and its reported wording).
   Everywhere else new text follows the code around it, as today: no new mechanism is added for it.
2. **Logical CSS properties in new CSS (guidance only):** `margin-inline-start`, `padding-inline-end`,
   `inset-inline-start`, `border-inline-*`, `text-align: start`, and so on, wherever a new declaration would otherwise name
   left or right. Existing declarations are **not** converted (the conversion, with its pixel-identity check, belongs to
   the later package; the first draft's §5.7). This serves only the deferred right-to-left work, so **it gates nothing**:
   R-A greps the `-U0` diff of `src/styles.css` for new physical-direction properties and A36 records the count as
   information (§10.1 item 12).
3. **The offline file's `lang` attribute:** `<html lang="en">` (WCAG 3.1.1 needs it anyway); the saved report keeps its
   own `lang`.

**Nothing more:** no `L()`, `engLabel`, `STATIC_I18N`, `evTextL` or `addLocale`; no `window.ZI18N` stub or I18N
placeholder; no `dir` handling, `:lang()` rule, `Intl` change or bidi isolation; no catalogue, pseudo locale or language
control. Two facts of the design also help the later package without costing anything now: each output is a build
configuration (§2.4), which can take a languages field later without a redesign, and the offline file's 3 MiB hard limit
(K16) leaves room for the tables the first draft estimated.

### 5.3 What the deferral removed from this plan

§0.2 lists it in full, with the old and new decision numbers.

---

## 6. Cost and size

**Baselines.** Package 10 was accepted at 1,357,762 bytes (`dist/index.html`, tracked). Package 11's bound is that +
160,000 = 1,517,762, never above 1,560,000 (J30, `docs/package-11-plan.md:497-500`); its page measured 1,486,437 bytes at
its G4/G5 commit (`5490153`), with its step 9 and the trainer-review fixes landing since. **S11 is re-measured at G0.** No
prototype was rebuilt for this revision: the offline figures are arithmetic from the vendored file sizes of §2.2 (re-verified
in step 2) and the first draft's estimates for the head and the notices, with the trilingual parts and the translation
tables taken out.

| Part | Fragment | Offline file |
|---|---|---|
| Base | S11 (≤ 1,560,000, J30's ceiling; likely 1,486,437–1,517,762) | the same body |
| CDN tags and font links | +~330 B (SRI) | the two tags and the three font lines removed (−~520 B) |
| d3 7.9.0 + topojson-client 3.1.0 (K2 (a)) | — | +286,875 B |
| Fonts (K3 (a): Archivo VF + Newsreader ×4, 184,596 B, base64 with rules) | — (link unchanged) | +~248,000 B |
| Accessibility JS and CSS (E1–E16, forced colours) | +10,000–16,000 B | same |
| Offline runtime shipped in both outputs (`skey`, the ZBOOT reader, `ZEND`, the Print button, the Save hint, K20's offline-only help text, K14's timing and notice, the boot guard's offline text) | +4,000–7,000 B | same |
| Head (charset, CSP with 10 hashes ≈ 550 B, ZBOOT ~0.5 KB, English notices ~0.8 KB, host reset) | — | +~2,500 B |
| Third-party notices | — | +~14,000 B |
| **Total** | **S11 + 14,000–23,500** (bound S11 + 40,000, never above 1,560,000 except under §10.2's end state) | **S11 + ~565,000–574,000: about 2,051,000–2,060,000 B at S11 = 1,486,437 and 2,083,000–2,092,000 B at S11 = 1,517,762 (1.96–2.00 MiB)** |
| Limit | hard 2,097,152 (`build.mjs:33`); headroom for package 13 ≥ 537,152 B at the 1,560,000 ceiling (≥ 497,152 B under the end state) | package bound 2,200,000: **headroom about 108,000–149,000 B at the estimate**; hard 3,145,728 (3 MiB): headroom about 1,054,000 B |

**Against the first draft:** the fragment's estimate falls from S11 + 50,000–74,000 to S11 + 14,000–23,500 (no `L()`
overhead, i18n runtime, `STATIC_I18N` map, English stub or RTL rules), and its bound from S11 + 80,000 (ceiling 1,650,000)
to S11 + 40,000 (ceiling 1,560,000). The offline file's estimate falls from about 2,673,000 bytes (2.55 MiB, with ~462 KB
of French and Arabic tables and a 15% margin) to about 2,092,000 at most, and its package bound from 2,883,584 (2.75 MiB)
to 2,200,000; the 3 MiB hard limit stays (K16).

**Headroom, stated honestly.** Against the offline package bound, which is what B12-5 checks, the headroom at the estimate
is 108,000–149,000 bytes; a fragment at its own ceiling would leave about 89,000, and one under §10.2's end state about
49,000. **For package 13:** each KB of new English
UI text now adds about 1 KB to each output (no translation multiplier), so package 13 has about 537 KB in the fragment
before its hard limit, and the offline bound would need raising only past roughly 100 KB of new code or text.

**Time and other costs.**

| Budget | Value | How measured |
|---|---|---|
| Offline boot | `ZedDebug.sim` ready ≤ 500 ms from `file://` on the reference machine | U12-3, median of 3 |
| Fragment boot | within 5% of package 11's | U12-1's run, median of 3 |
| `test/vendor.test.mjs` | ≤ 5 s | step 2 |
| `test/readiness.test.mjs` | ≤ 5 s | step 3 |
| `npm test` parallel phase | ≤ package 11's acceptance + 15 s, median of 3 paired runs (the first draft allowed + 20 s, which included the 30 s i18n test file) | acceptance |
| Smoke | **+25–45 minutes** (about 300 axe scans, 8 cells × about 38 states in both modes (§4.5), at 2–5 s each with state setup, plus a best-practice run on each state and the `#z-damaged` and saved-report scans; about 360 English-identity captures over three runs; the offline checks with their fallbacks (no clipboard, a refused `writeText`, denied downloads, blocked storage, one JIT-less boot of about a minute); the keyboard, Table, forced-colours, 200%/400% zoom, reduced-motion and records checks). The first estimate (+12–22 minutes) counted about 88 scans with one pathogen state. Measured at G3 and reported, no budget; `--p12-only` runs the U12 checks alone | G3, acceptance |
| Repository | +~2.1 MB per offline-file version in git (K15); vendor ~0.5 MB once | — |

**Work removed with localisation** (for the user's review of the cost): the keying of about 2,330 strings with English
output held identical; two translation tables (~462 KB); the glossary and its logged web research; the names tool and its
review; the conversion of 110 CSS declarations and the right-to-left islands; one builder (T) and the keying half of
another (K), three reviewers (R-I, R-T2, R-BT); 16 of the 18 i18n unit tests (I-1 to I-16, I-7b, I-7c; I-7 and the storage half of
I-13 survive as N-1 and N-2), four exercise and terms tests, six smoke checks, the pseudo locales and one gate.

---

## 7. Spec, README and ledger

There is no byte budget (A33): S writes every rule completely and clearly. Citations into `SPEC.md` are by section;
package 11 edits it before package 12 starts (§4.2 was at line 1436 on the package-11 tree), so S re-locates by text.

### 7.1 `SPEC.md` (S) and `tools/spec-check.mjs` (S)

| Where | Change |
|---|---|
| §0.2 file table | `vendor/`, the new tools and tests, `docs/offline.md`, `docs/accessibility.md`, the four new `dist/` files |
| §1.1 | A bullet: "**Accessibility and the offline file** (§5.12): tested against WCAG 2.2 AA; one standalone English file that makes no network request. Arabic and French are deferred (B.2)." |
| §4.2 | Two outputs as configurations (§2.4); the FONTS and VENDOR placeholders and their order; "2 CDN + 7 inline" (fragment) and "10 inline, no external" (offline); `OFFLINE_MAX_BYTES`; the network rule rewritten: **"The fragment's only external requests are the two pinned CDN scripts, with SRI (A36), and Google Fonts. The offline file makes none, and its CSP forbids them."**; downloads only on the user's click when top level; the size history gains package 12's line |
| §4.1 | `builtAt` is fixed for reproducibility (K21: `SOURCE_DATE_EPOCH`, else `ZDATA_BUILT_AT`); `zdataHash` still ignores it |
| §4.3 | The vendored files, versions, licences and hashes by reference to `vendor/manifest.json`; the freshness rule; what the published-hash agreement and the registry signature do and do not prove (§2.3); the SBOM and `SHA256SUMS` |
| §5 intro | `window.ZBOOT` and `window.ZEND` (offline boot and the damaged-file check) |
| §5.3, §5.6, §5.7, §5.8, §5.10 (existing) | **Updated in place so none becomes false**, each with a pointer to §5.12: §5.3 the DOM skeleton (the E-fix markup changes; the two placeholders); §5.6 the Table (E5); §5.7 keyboard and accessibility (the shortcut switch and matcher, `exKey` included; the tips); §5.8 the guide (E15's focusable table frames); §5.10 the exercise surfaces (the saved report's CSP, Print, the Save hint, the offline storage prefix) |
| §5.12 (new, after package 11's §5.11) | Accessibility as rules: §4.3's fixes, the Table as the map's equivalent, the shortcut switch, the claim "tested against WCAG 2.2 AA"; the offline file: §3; **the door-open rules of §5.2**, marked as Claude's delegated choices for the user's end review: new exercise-surface text as `ZExercise` keys and mode-dependent text through `ZTerms` (rules; U10-13 enforces the first), logical properties in new CSS (guidance, gating nothing); English only, with the deferral |
| §7 | §8's tests written out; §7.6 the U12 checks and the new smoke count |
| §8 acceptance checklist | "The only external requests are the two pinned CDN scripts and Google Fonts" becomes the two-output rule above; "no … downloads" becomes "downloads only on the user's click, when top level" |
| A36 (new), "Package 12: government-network readiness" | decided by Claude under the user's delegation; K1–K21's answers, with K10 (a) marked as a reasoned departure from the minimal option; **the user's own decision of 2026-10-18 to drop Arabic and French for now, quoted; separately, the revival conditions as relayed with it, and the orchestrator's confirmation of whether the user stated or approved them (§9 step 0); and the pointer to the first draft (its path outside the repository, 2,105 lines, its sha256), with its numbers labelled "first-draft" (first-draft K5–K12, K14, K15, K24, K33, K34 and K38; first-draft U12-4 to U12-6, U12-12, U12-15 and U12-16; first-draft I-1 to I-16, P12-X1, X3, X4 and T12-1)**; §5.2's door-open rules as delegated choices; K29's cost (the token-located pathogen body); the old-to-new decision numbers (§0.2); the vendored hashes, which published hashes matched, the registry-signature results with each key id and its expiry, and what they prove (§2.3); the axe-core lockfile check; `escapeRewrites`; K7's probe page (artifact URL, result, the viewer's `lang`, `title` and framing); K3's G0 probe result; K13's `subgrid` check; S11, the fragment bound used (and the end state's reason if it applied), and both outputs' sizes; the waivers; axe's `incomplete` and experimental-rule counts and R-A's resolutions; the map paths' 2.5.8 Equivalent exception; why Space stays active with the switch off; 1.4.13 "partially supports" for the map tooltip (K17); the allow-list of page changes (E1–E17, E2b); every pre-package test or smoke expectation changed and why; R-A's count of new physical-direction properties in new CSS (§5.2, information only); any key added to `src/terms.js` (§1.1); every held-out-adjacent read reported by builders and reviewers, and the planning exposures (§12.4: the protected line printed during this revision's review); deviations; acceptance |
| B.1, B.2 | §11's items |

`tools/spec-check.mjs` gets only: `DECISION_RECORDS` (`tools/spec-check.mjs:218`) gains `["A36", "government-network"]`
(in place). Item 10 checks module members (`ZSim`, `ZOfficial`, `ZExercise`); package 12 adds none, so it is unaffected.
`README_CHOICES` is unchanged; open choices go to B.2 and the README's new section only, never to the list inside README
lines 64–493. Item 15 (no held-out value in SPEC) applies to A36 as to every record.

**spec-check item 16** (`tools/spec-check.mjs:590`) requires every `--flag` literal in `tools/*.mjs`, and every npm script,
to appear in `SPEC.md` or `SPEC-MAP.md`. `SPEC-MAP.md` is not edited (§9), so S lists in `SPEC.md` (§7.6 and §4.3) every
new flag and script: `vendor-verify --offline`, `smoke --p12-only`, `protected --ranges`, `protected --filter`, and every argument of
`vendor-fetch`, `sbom` and `en-identity` (S collects them by `grep -n -o -- '--[a-z-]*'` over the new tool files, which hold
no held-out text).

### 7.2 `README.md` (I)

- **No line is inserted or removed anywhere before the new final section.** The Layout table and the "Data sources and
  licences" table get **no new rows**: an inserted row would move every later line, including package 11's held-out results
  subsection, whose range A35 records by line number, so the in-memory protections would then guard the wrong lines.
- **In place** (the same number of lines): the lines that mention the CDNs and Google Fonts (lines 10, 15 and 498 on
  package 10's tree; I re-locates them on package 11's head with `grep -n` printing line numbers only, and prints a
  candidate line only if it is outside 64–493 and outside package 11's held-out results subsection); an existing licence
  row that already names d3, topojson-client or the fonts (under the same location rule), edited in place to add
  "vendored in the offline file; see the last section"; the test and smoke counts. Before and after each edit an in-memory
  script checks that README's line count is unchanged and re-derives package 11's subsection range by its heading anchor
  (printing numbers only); the numbers are recorded in A36 and included in R-L's dry run.
- **A new final section, "## Accessibility and the offline file (package 12)",** appended at the end (so no earlier line
  moves): the two outputs and why the fragment still uses CDNs; **the new files** (the list of §1.1); **the vendored code
  and font licences** (d3 and its bundled modules, topojson-client, Archivo, Newsreader; axe-core as a tools-only
  dependency); how to verify and run the offline file (pointing to `docs/offline.md`); accessibility "tested against WCAG
  2.2 AA", 1.4.13's "partially supports", the waivers and the hand-off matrix; **languages: English only; Arabic and French
  dropped for now by the user's decision of 2026-10-18** (quoted), with the conditions for reviving each worded as relayed
  with that decision and as confirmed at the plan commit (§5.1), and left as an open choice; the known limits (§11); the
  new open choices. **It does not quote `ZExercise.USE`:** P10-9 requires exactly two occurrences in README; it refers to "the
  intended-use statement" instead.
- Nothing inside README lines 64–493 or package 11's held-out subsection is edited, printed or quoted.

### 7.3 The citation ledger (A28 U3)

`tools/spec-cite-ledger.json` on the package-11 tree still holds package 10's 615 entries (package 11's own re-point is part
of its spec step, not yet done). Per file (this revision's in-process count, line numbers only, package 10's numbering):

| File | Entries | Package 12 |
|---|---|---|
| `src/app.js` | 46 (lines 197–8717); the first draft's build critic counted **4 inside the protected ranges** (handled in memory, never printed) | most move |
| `build.mjs` | 12 (10–252) | most move (new constants and checks) |
| `test/build.test.mjs` | 15 | most move |
| `tools/smoke.mjs` | 20 (10–3227) | header lines may change text; U12 code is appended after package 11's `p11Main` |
| `src/styles.css` | 2 (634, 1749) | move only if A inserts lines above them; with no logical-property conversion their text should not change (hand re-citation if it does) |
| `README.md` | 43: 7 outside 64–493, 36 inside | none moves (in-place edits and an appended section) |
| `tools/spec-check.mjs` | 2 (216, 226) | the `DECISION_RECORDS` edit is in place; none should move |

Package 11 adds and moves entries; R-L's dry run at package 12's plan commit is the reference. **Method** as packages 9–11
(`docs/package-10-plan.md:1620-1650`): entries mapped through `git diff -U0` from the plan commit; text equality required;
only `line` values changed; README lines 64–493, package 11's held-out subsection and the protected ranges handled in memory
without printing. R-L runs it dry after the last edit to each cited file and pre-registers per-file counts of entries
moved and entries on changed lines; S's real run must reproduce them; S re-cites changed lines by hand, listed in A36 and
checked by R-L. **Stop** if a count differs, a changed line is not on S's list, or an entry in a file package 12 did not edit
moves.

---

## 8. Tests

| File (owner) | Tests |
|---|---|
| `test/vendor.test.mjs` (new; V) | **V-1** each vendored file's sha256, sha384, sha512 and size equal the manifest, and each manifest entry records at least two matching published hashes; **V-2** every licence file present and hashed; d3's notices list every bundled module; **V-3** `tools/sbom.mjs`'s output equals `dist/zed-atlas-offline.cdx.json` and is valid CycloneDX 1.5 (schema subset checked by hand-written assertions); **V-4** no vendored version was less than 14 days old at `fetchedAt`; **V-5** `escapeRewrites` equals the build's count; `vendor-verify --offline` passes on a scratch offline build. ≤ 5 s |
| `test/build.test.mjs` (V) | **B12-1** both outputs; `PLACEHOLDERS` gains FONTS and VENDOR; `INLINE_SCRIPTS === 7` (unchanged); per-output script counts (fragment 2 CDN + 7 inline; offline 10 inline, none external); **B12-2** body-equivalence (§3.9); **B12-3** the offline document: doctype, `<html lang="en">`, `<meta charset>` within the first 1,024 bytes, the CSP meta before any script, its hashes equal the inline scripts', no `'unsafe-eval'`, ZBOOT first, the three English notices, the head's `#z-damaged` rules and `<noscript>` style, `#z-damaged` without `hidden`; **B12-4** the ban list; **B12-5** sizes: fragment ≤ the fragment bound recorded at G0 (min(S11 + 40,000, 1,560,000), or S11 + 40,000 under §10.2's end state; S11 a constant recorded at G0), offline ≤ 2,200,000 and the build's 3 MiB failure test; **B12-6** `SHA256SUMS` lines equal the files' hashes; the headers file's policy equals the meta's plus `frame-ancestors`; **B12-7** two builds are byte-identical, and ZDATA's `builtAt` is `SOURCE_DATE_EPOCH`'s date when set, else `ZDATA_BUILT_AT` (K21), with the key order unchanged; **B12-8** the fragment's tags (SRI, or today's under K7's fallback) and its Google Fonts lines are exact; **B12-9** failures: FONTS or VENDOR out of order, a vendor hash mismatch, the offline output over its limit, a vendored script with `escapeRewrites` > 0 that no longer parses (`vm.Script`); **B12-10** each output holds only its configuration's parts: the fragment has no ZBOOT, no `data:font` source, no inline vendored script and no CSP meta; the offline file has no CDN tag, no Google Fonts host and no `<link`; **B12-11** the minimum browser (K13): a deny-list scan of `src/*.js`, `src/index.html` and `src/styles.css` for features newer than Chromium 111, for example `Object.groupBy`, `Map.groupBy`, `Promise.withResolvers`, `Array.fromAsync`, `URL.canParse`, the `Set` methods (`union`, `intersection`, …), iterator helpers, `Promise.try`, `RegExp.escape`, `Uint8Array.fromBase64`, the `popover` attribute and `showPopover`, CSS nesting, `@scope`, `:dir(`; features that degrade safely (`@starting-style`, `text-wrap`, `grid-template-rows: subgrid` (117; package 11's pathogen tiles, subject to R-P's check under K13), `scrollbar-width` and `scrollbar-color` (121)) are listed as allowed with the reason. The existing tests change only where the placeholder list, `CDN_SCRIPTS`, the Google Fonts lines and the script counts require (V locates each at G0; with `INLINE_SCRIPTS` unchanged there are fewer than the first draft listed); **no exact-markup test changes** (U7-B, U10-B, package 11's U11-B and the pinned labels), except that an E-fix that touches a pinned element is listed at G0 and changes that test's expected value only under §10.2's E-fix rule |
| `test/readiness.test.mjs` (new; O) | **N-1** the protected ranges (§4.7): each one's source sha256 equals `test/fixtures/protected.json`; `gTable`, `gSec` and `GUIDE_SECTIONS_ALL` lie wholly outside every range; the first top-level declaration after `gTable`'s end is the name recorded at G0 (prints pass or fail only); **N-2** the storage lint: no `localStorage` or `sessionStorage` access in `src/app.js` outside `store` and `skey`; it skips the protected ranges (located by `tools/protected.mjs`) and prints line numbers only; **N-3** `window.ZEND` is set by the last statement of `src/app.js`, and the boot guard tests `d3.geoPath` and `d3.timer`. ≤ 5 s |
| `test/exercise.test.mjs` (O) | **P12-X1** `aarHTML`'s head carries `default-src 'none'; style-src 'unsafe-inline'` as a CSP meta, its `lang` is unchanged, and the saved report holds no `<script>`. P10-1 to P10-10 and P11-X1 to X6 unchanged |
| `tools/en-identity.mjs` + `test/fixtures/en-identity.json` (O, G0: the capture mode and the compare mode that U12-1 runs) | The baseline of §1.4, framed and top level. **Every captured text node matching the count-only held-out-name scan (§4.6) is stored as a sha256 only**, reported by selector. **States captured, in both modes** (zombie; pathogen with COVID-like and H1N1-like), both themes, 1440 and 390 px, fog off and on where the surface has fog: the demo at fixed days; setup open (every tab and section, the held-out preset surfaces hashed); help open; the country panel (an origin country, a fallen one, a regional one); the Table (each sort); the search (match and no match); the scenario-code field (valid and invalid); the seed field (valid and invalid); the end card; the timeline with a story tip shown; the guide per section (`#g-real` and the held-out preset entries hashed); exercise mode: the planner, the desk, the facilitator panel, a brief, the report sheet, the record sheet, the resume banner and the halt cover. **Cross-check:** every element of `src/index.html` that holds text (by id or a short structural path) is visible in at least one captured state, or is listed in the fixture as not shown in the tested configurations with the reason; and every exercise text that U10-13's pseudo-locale run brackets must appear in some captured state (a bracketed node outside every captured state fails the test) |
| `tools/smoke.mjs` (V, O, A) | `p12Main` after `p11Main`, own browser contexts, flag `--p12-only`; **request interception on every page of every run** (the one-page graft): the fragment preview may reach only the two pinned CDN URLs and `fonts.googleapis.com/css2…` and `fonts.gstatic.com`; the offline file may reach nothing (any attempt fails the check and is aborted). Checks: **U12-1** the page identity (both modes, both themes, 1440 and 390; the allow-list from G3), in its three runs of §1.4: (a) the fragment framed in the local sandboxed wrapper, (b) `preview.html` at top level, (c) the offline file; the runs use `tools/en-identity.mjs`'s compare mode and are wired into `p12Main` by V in step 2 (§9); **U12-2** network per output; **U12-3** offline boot from `file://` (176 paths, Europe zoom, `ZExercise` and `ZTerms` present, pathogen mode reachable through a COVID-like code), in the report sheet **both Saves complete** ("Save report" gives `zed-atlas-report-<planHash>.html`, "Save record" gives `zed-atlas-record-<planHash>.txt`; CDP download events), Copy, the Print button visible in the report sheet only; **the fallbacks**: (a) with `navigator.clipboard` made undefined (as on a plain-`http:` intranet server) and (b) with `writeText` rejecting (as under `DefaultClipboardSetting` 2), `exClip` shows the record or report text selected and `#ex-status` announces "Selected: press Ctrl+C or ⌘C", and the scenario-code Copy announces its outcome through `#code-status`; (c) with downloads denied (CDP `Browser.setDownloadBehavior` `deny`), K20's Save hint is visible and announced; (d) in a temporary profile that blocks site data (so `localStorage` throws), the page boots, an exercise runs and `desk.storageBlocked` shows; (e) one boot under `--js-flags=--jitless` (its own browser, closed in `finally`), whose timing calibrates K14's threshold and shows the slow-engine notice; storage keys all `zed-offline-12.*`, no element with `src`/`srcset`, the static notices hidden after boot, `<noscript>` shown (and `#z-damaged` not) with JavaScript disabled, `#z-damaged` shown for a truncated copy and for **a copy with one altered script byte** (no script runs; the CSP blocks it), and not shown for the normal file; **U12-4** axe with §4.5's configuration (the WCAG tags, every off-by-default WCAG A/AA rule enabled from `axe.getRules()` and asserted to have run, best-practice separately, `incomplete` and experimental-rule results counted) over its 8 cells × §4.5's state list in both modes (including the error and fallback states and the invalid seed), plus `#z-damaged` once per theme and one saved report opened from `file://`; **U12-5** keyboard: the switch (off: `n` and `.` do nothing, Space and the arrows still act, and in an exercise `exKey` announces nothing for R, N, S, `.` and F; on: as before), the matcher (AZERTY unshifted `Digit3` with `e.key` `"` → speed 3; QWERTY Shift+`Digit1` (`!`) → nothing, as today; an Arabic-layout `KeyR` → replay, and in an exercise the "key off" message names R; AZERTY's `!` on the US Slash key → no search; an Arabic-layout `Slash` → search), Esc dismisses both tips (after the halted branch: halted, Esc still acts only on the cover), the story tip stays open while the pointer moves from the marker onto it (E2b), focus not obscured at 390 and at 320×256, including a full Tab pass through the guide (with `#g-real` set to `display: none` first) at both sizes; with the switch off, no title hint or key cap advertises a dead key; **U12-6** Table equivalence, **task-based through the CDP accessibility tree**: from the tree alone, which countries fell this turn, which measures are in force in a named country, and the official count under fog, each compared with the page's state, in zombie and COVID-like pathogen mode; plus the structure (row headers, Measures with the fog rule, all columns on phones in a focusable region, rows holding their order while focus is inside, `aria-current` on the selected row, the map's name with the viewed day after scrubbing back) and the weekly tables (rebuilt on pause, not every day); **U12-7** forced colours (`emulateMediaFeatures` `forced-colors: active`): pressed, selected and checked states (`aria-pressed`, `aria-selected`, `aria-checked`, `aria-current`) have a visible outline; the map and legend keep their colours; **focus is visible** on every control whose CSS suppresses the outline (the list taken at run time from a grep of `outline: none` in `src/styles.css`), and on the range sliders, the scrubber, the speed radios, the timeline's story markers, the country chart and the odds bar; the sliders' tracks and thumbs stay visible; **U12-8** text-spacing overrides clip nothing; 200% zoom (720×450 and 640×400, the 700–1099 px layout that U12-1 never captures) and 400% zoom (320×256) have no horizontal scroll, in both outputs, over U12-4's states in both modes (pathogen mode's longer strings are now the main text-expansion stress test); and an offline-file run with `prefers-reduced-motion: reduce` in which, after the E-fix interactions (tips, sheets, the Table, scrolling to focus), `document.getAnimations()` is empty and every new scroll call honours `reduced()`; **U12-9** records across outputs: a 2-turn zombie exercise and a 2-turn COVID-like exercise, run with the same acts and free text in `preview.html` and in the offline file from `file://`: identical record text, `planHash`, `turnsHash` and report numbers; each record decodes and replays identically in the other output; resume from storage works under each output's prefix; the saved report's CSP meta, and one saved report opened from `file://` raises no CSP violation at run time; **U12-10** the slow-engine notice (offline file only) through a debug override (its `role=status` and named dismiss button checked); the real slow-engine boot is U12-3 (e); the fragment has no probe. Every check fails on page errors. Screenshots never show `#g-real`, a held-out preset surface (hidden first, K4) or a SARS-like or mpox-like world |

Every pre-package test and smoke check is unchanged, with its printed name equal to package 11's acceptance logs, except
the expectations listed in A36 under §10.2's rule. **Not edited:** the engine tests, `test/spec.test.mjs`,
`test/identity.test.mjs`, `test/official.test.mjs`, `test/realism.test.mjs`, `test/pathogen.test.mjs`,
`test/terms.test.mjs` (unless §1.1's exception adds a key, in which case its existing checks cover it unedited),
`tools/identity.mjs`, `tools/bench.mjs`, `tools/realism.mjs`, `tools/heldout-guard.mjs`.

---

## 9. Builders and order

| Builder | Files (one builder per file in a round) |
|---|---|
| **V** (vendor and build) | `vendor/**`, `tools/vendor-fetch.mjs`, `tools/vendor-verify.mjs`, `tools/sbom.mjs`, `test/vendor.test.mjs`, `package.json`, `package-lock.json`, `.gitignore`, `.gitattributes`; `build.mjs` and `test/build.test.mjs` in steps 1–2 (and any later step except for A's two parts in step 4); `src/index.html` and `tools/smoke.mjs` in step 2 only (including wiring U12-1's three runs into `p12Main`) |
| **O** (offline runtime and baseline) | `tools/protected.mjs` (with `--ranges` and `--filter`), `tools/en-identity.mjs` (capture and compare modes), the fixtures (G0); `src/app.js`, `src/exercise.js`, `src/index.html` (K20's help additions, the Print button), `test/readiness.test.mjs`, `test/exercise.test.mjs` and `tools/smoke.mjs` in step 3; `src/terms.js` in step 3 only under §1.1's one-key exception, with R-A's agreement |
| **A** (accessibility) | `src/styles.css`; in step 4: `src/app.js`, `src/index.html`, `tools/smoke.mjs`, `src/exercise.js` (additive `STRINGS.en` keys for new exercise-surface text only), `build.mjs` (the offline head's static-notice rules only, §3.2), `test/build.test.mjs` (expected values of pre-package tests that pin an element an E-fix changes, under §10.2's rule, listed at G0), and `src/terms.js` only under §1.1's one-key exception, with R-A's agreement; `docs/accessibility.md` draft |
| **S** (spec) | `SPEC.md`, `tools/spec-check.mjs` (§7.1's edits only), `tools/spec-cite-ledger.json` (re-point only) |
| **I** (integration) | `README.md`, `docs/offline.md`, `docs/accessibility.md` (final), the acceptance runs, the exposure entry |
| **Reviewers** | **R-V** supply chain: the fetch log, every hash match, licences, notices, SBOM, CSP, ban list. **R-A** accessibility: §4.2 against the page in both modes, axe output (including experimental-rule results), the waivers, the accessibility tree (CDP), keyboard, and §5.2's door-open rules (new exercise-surface text keyed; the CSS diff's physical-direction count, information only). **R-H** the held-out auditor: the protected ranges, N-1, the diff, read, grep and in-memory-edit rules (§4.7), K4's hiding of the held-out preset surfaces, the screenshot list, axe's output, every log. **R-G** a government-network walk-through: the offline file from `file://` with the network blocked, Save, Copy, Print and their fallbacks, storage, the notices, `docs/offline.md`'s instructions and the offline help's steps followed literally. **R-P** presentation (fragment and offline file; K3's font comparison; K13's `subgrid` check; E5's row headers keeping today's cell look). **R-L** the ledger. **A final reviewer**. Every builder and reviewer reports its held-out-adjacent reads (§0, "Not asked") |

**Nobody edits:** `src/sim.js`, `src/official.js`, `src/terms.js` (except §1.1's exception), `data/**` (except the two
`exposures` arrays, appended to by the orchestrator in the plan commit and by I at acceptance), `tools/baseline-*`,
`data/pathogens.json`, every frozen results file, `SPEC-HISTORY.md`, `SPEC-MAP.md`, `tools/spec-ledger.json`,
`test/spec.test.mjs`, `docs/package-10-plan.md`, `docs/package-11-plan.md`, the first draft
(`/Users/stratos/Documents/package-12-plan-draft.md`), and the protected ranges.

**Running things.** Builders use single test files and scratch builds (`build({root, outFile})` into the scratchpad); the
full `npm test`, `test:perf`, smoke and `npm run build` run at the gates and at acceptance, on a quiet machine, one at a
time. Every headless browser is closed in a `finally` and its profile removed.

**The engine check** at every gate (G0–G4) and at acceptance: `cmp src/sim.js tools/baseline-v9/sim.js` identical and both
sha256 values unchanged.

**Order:**
0. **Plan commit.** Package 11 is accepted. The orchestrator records §0.1, creates `package-12` from package 11's accepted
   head, and commits this plan and the planning exposure entry (§12.2–§12.4) and nothing else. **Before that commit** the
   orchestrator also: (i) confirms, from the user's own messages, whether the user stated or approved the revival
   conditions relayed with the localisation decision (§5.1), and records the answer in §0.1 (if not, they stay in B.2
   worded as "proposed, for the user's review"); (ii) confirms the first run's designers' held-out-adjacent reads from
   their own reports (§12.3's open item) and adds them to the entry; (iii) includes §12.4's exposure (a protected line
   printed during this revision's review) in the entry.
1. **G0, the baseline** (owners O and V; no package 12 code yet). V: a scratch build; S11 and the fragment bound recorded
   (K16, with the end state if S11 calls for it); the engine check; R-L's ledger counts. O: `tools/protected.mjs` (with
   `--ranges` and `--filter`) and `test/fixtures/protected.json` (names and hashes: §4.7's ranges, defined by token, with
   the name of the first declaration in the guideRealism range, including the pathogen body located by token in
   `guideHTMLPg`; package 11's held-out preset ids and the selectors of the held-out preset surfaces, located by name, with
   what K29's request (4) found); `tools/en-identity.mjs` and
   `test/fixtures/en-identity.json` captured **before any change**, framed and top level (§1.4), over §8's state list; the
   K3 Newsreader computed-weight probe (a scratch probe, result in A36's draft); the CSS-generated texts for E16, each
   marked as carrying meaning or decorative; R-A's re-audit of §4.2 in both modes. V and A: for each E-fix that changes
   `src/index.html` markup, the pre-package tests that pin the element (a `grep -n` of `test/build.test.mjs` for its id),
   listed for A36. **Gate G0:** the fixtures are committed and the engine check passes.
2. **V: vendor and outputs.** `vendor-fetch` (the download step: the vendored files, the registry keys and the axe-core
   tarball, then its `npm install --ignore-scripts --save-exact`), `vendor-verify`, the manifest, the build configuration,
   K21's `builtAt`, the FONTS and VENDOR placeholders in `src/index.html`, the offline head and notices, `SHA256SUMS`, the
   SBOM, the headers file, `.gitattributes`, the tests V-1 to V-5 and B12-1 to B12-11, and in `tools/smoke.mjs`: the
   interception (U12-2, U12-3's static parts) and **U12-1's three comparison runs** (`tools/en-identity.mjs`'s compare mode,
   built by O at G0, wired into `p12Main`). **Gate G1 (owner V):** those tests pass; the offline file boots from `file://` with zero requests,
   zero errors and zero CSP violations; `#z-damaged` shows for an altered copy and not for the real file; U12-1 shows zero
   differences in its three runs; the fragment equals S11's except E17's attributes and the `builtAt` value (K21); K7's
   probe page is published, checked and recorded; `escapeRewrites` recorded; every pre-package smoke check passes; the
   engine check passes. R-V reviews.
3. **O: the offline runtime.** `skey` and the storage prefix; the ZBOOT reader (`out`, `prefix`) and `ZEND`; the boot
   guard's d3 checks and offline text; "Print / Save as PDF" at top level; the Save hint; K20's offline-only help
   additions; K14's timing and notice; the saved report's CSP meta; N-1 to N-3 and P12-X1; U12-3's runtime parts, U12-9 and
   U12-10. **Gate G2 (owner O):** U12-1 shows zero differences in run (a), only G-top in run (b), and only G-top and K20's
   additions in run (c); U12-2, U12-3, U12-9 and U12-10 pass; N-1 to N-3 pass; every pre-package smoke check passes; sizes
   within bounds; the engine check passes. R-H reviews.
4. **A: accessibility.** E1–E16 with E2b (placed as §4.3's "Where A's CSS goes" requires; new declarations logical where
   practical, §5.2), forced colours, the static notices' presentation (in `build.mjs`'s offline head, A's in this step);
   new exercise-surface text as `STRINGS.en` keys; U12-4 to U12-8. **Gate G3 (owner A):** axe passes in every cell of
   §4.5's matrix; U12-1's differences are exactly the allow-list; U12-4 to U12-8 pass; every pre-package smoke check passes
   (any expectation change listed for A36); sizes within bounds; the engine check passes. R-A and R-P review.
5. **I** writes the README (§7.2) in full, `docs/offline.md` and `docs/accessibility.md`, before the re-point.
6. **S** writes the spec pass (§7.1) and A36, then re-points the ledger last (§7.3), after R-L's dry run.
   **Gate G4 (owner S):** spec-check passes every item; the engine check passes.
7. **I** runs the acceptance (§10.1) on a quiet machine. R-G, R-V, R-A, R-H and the final reviewer review. Last, I appends
   the acceptance exposure entry.

A fix to any cited file after the re-point restores the ledger from the plan commit (`git show <plan
commit>:tools/spec-cite-ledger.json`, a read) and repeats the re-point, spec-check and every acceptance run, as packages
8–11 did. **Package 11 changing after `package-12` branches:** re-capture G0's fixtures on the new package 11 head in a
separate scratch worktree, merge it into `package-12`, then re-run G1–G3 and the acceptance.

---

## 10. Acceptance and stop rules

### 10.1 Acceptance (all must hold)

1. **Hashes.** `src/sim.js` equals `tools/baseline-v9/sim.js`; `src/official.js` is `20917397…`; ZDATA is `e125cde4…`.
   `git diff --stat` against package 11's accepted head shows only §1.1's files; the held-out references differ in
   `exposures` only (an in-memory script prints only "exposures only" or the changed keys' names).
2. **Tests.** `npm test` passes three times, with test 12 and P6-12 run alone; every V, B12, N and P12-X1 test passes,
   none skipped; §6's time budgets hold.
3. **Builds.** Fresh (`stale: false`). The fragment ≤ the bound recorded at G0 (min(S11 + 40,000, 1,560,000), or
   S11 + 40,000 under §10.2's end state with its reason in A36) and < 2 MiB; the offline file ≤
   2,200,000 and < 3 MiB; two builds byte-identical (K21's fixed `builtAt`); `SHA256SUMS`, the SBOM and the headers file
   current; `vendor-verify --offline` passes; `.gitattributes` marks the outputs and `vendor/**` `-text`.
4. **Network.** The fragment preview's requests are exactly the pinned CDN scripts (with SRI unless K7's fallback is
   recorded) and Google Fonts; the offline file attempts none, in every smoke run.
5. **Smoke.** Passes three times at package 11's count plus the U12 checks; every pre-package check's printed name equals
   package 11's acceptance logs; U12-1's differences are exactly the allow-list.
6. **Accessibility.** axe passes in every cell of §4.5's matrix, over its state list in both modes, under its
   configuration (zero violations of WCAG-tagged non-experimental rules at any impact; zero serious or critical
   best-practice violations; every off-by-default WCAG A/AA rule ran); every `incomplete` result and every
   experimental-rule violation is resolved by R-A and recorded; the clipboard, download and storage fallbacks pass
   (U12-3); §4.2's every row has its result in `docs/accessibility.md`, in both modes (1.4.13
   "partially supports" for the map tooltip); the waivers are W1 at most (or as R-A agreed and A36 records).
7. **Exercise and records.** Package 10's and 11's exercise tests and checks pass unchanged; U12-9 passes.
8. **Held-out.** N-1 passes; no capture, screenshot or scan held `#g-real` or a held-out preset surface unhashed or
   unhidden; no SARS-like or mpox-like world was run (R-H).
9. **Spec.** spec-check passes every item; A36 is recorded, with the user's localisation decision quoted and the
   relayed revival conditions recorded separately, as confirmed at the plan commit.
10. **Ledger.** The re-point reproduced R-L's counts; every hand re-citation was checked.
11. **README and docs.** Updated (§7.2), with "tested against WCAG 2.2 AA", the limits and the localisation deferral; no
    line inserted before the new final section (README's line count before that section unchanged); `ZExercise.USE` still
    occurs exactly twice (P10-9); `docs/offline.md` and `docs/accessibility.md` complete.
12. **The door left open (§5.2).** New exercise-surface text is keyed (U10-13 passes). The count of new physical-direction
    properties in new CSS (R-A's grep of the `-U0` diff) is recorded in A36 **as information only; it gates nothing**,
    because the logical-property rule serves only the deferred right-to-left work.
13. **Reviews.** R-V, R-A, R-H, R-G, R-P, R-L and the final reviewer report; each finding is fixed or recorded in A36.
14. **Clean-up.** No background process (`ps -A -o pid,command`); every held-out-adjacent read logged (plan commit and
    acceptance), including each builder's and reviewer's reported reads; no scratch file in the repository.
15. **Release.** Not done: merging, a tag and republishing (including the offline file's distribution) wait for the user's
    end review (package 10's D22).

### 10.2 Stop and report to the orchestrator, with the conservative resolution

Under the delegation the orchestrator resolves each stop by the choice in brackets and records it in A36. None may be
resolved by changing `src/sim.js` or `src/official.js`, by loosening a pre-package check, or by reading held-out material.
- **The engine check fails.** [Find the stray edit and revert it.]
- **The design seems to need an engine change** (a timing or progress hook for K14). [Do it in the page; if impossible,
  drop that part (per-future progress) and record it.]
- **U12-1 shows a difference outside the allow-list.** [Fix the change that caused it; never edit the baseline fixture,
  except to add an allow-list entry for a fix in §1.2, with R-A's agreement.]
- **A pre-package smoke check fails.** [Fix the code. Only where the check pins the very behaviour an E-fix corrects
  (for example a colour of K11, the phone Table's hidden columns, the board list's `role`) may its **expected value**
  change, its printed name unchanged, with the fix id in A36 and R-A's agreement.]
- **R-A's re-audit finds a failure package 11 introduced** (a pathogen surface). [Fix it under a new E-number in the same
  way, with its WCAG reason, listed in §1.2's allow-list and A36; if it cannot be fixed in package 12's scope, record the
  criterion as "partially supports".]
- **A registry signature is present and does not verify** against a key valid at the version's publication time (npm's
  `expires` rule, §2.3), or names an unknown key id. [Do not vendor it, and do not record it as "unsigned"; stop step 2
  for that package; the orchestrator records it. For axe-core, the scanner is not installed and U12-4 waits.]
- **After `npm install axe-core@4.13.0`, the lockfile's `resolved` is not the registry URL, its `integrity` differs from
  the verified sha512, or `axe.min.js`'s sha256 differs from the manifest's.** [The hash stop: undo the install
  (`package.json` and the lockfile restored from git, `node_modules/axe-core` removed), record it, and do not use that
  copy.]
- **Fewer than two published hashes agree with a downloaded file.** [Do not vendor it. d3 or topojson-client: use the
  npm bytes if the npm integrity and jsDelivr agree; if no two agree, stop: the offline file is not built and the
  orchestrator records it. A font: that face falls back to the system stack (K3 (c) for it).]
- **cdnjs's `d3.min.js` differs from npm's.** [Vendor npm's; move the fragment's d3 tag to jsDelivr (K7).]
- **A pinned version is under 14 days old.** [Take the newest version that passes; record it.]
- **K7's probe page fails in the viewer, or the private publish is refused.** [Today's tags unchanged (or K7 (b));
  record. Never publish a build of the page instead.]
- **Two builds differ (B12-7).** [Find the source (a timestamp, an unordered map, a random value) and fix it; never mask
  it in the test; `builtAt` follows K21.]
- **The offline file attempts a request or raises a CSP violation.** [Remove the cause; never loosen K6's policy.]
- **The fragment passes its bound.** [Trim; then raise the bound with the measured reason, never above 1,560,000. Never
  drop an accessibility fix. **End state:** if S11 plus the fixes cannot fit under 1,560,000 after trimming (S11 above
  about 1,536,500, which J30 permits), the bound becomes S11 + 40,000 (at most 1,600,000, still under 2 MiB, leaving at
  least 497,152 bytes for package 13), with the measured reason in A36; B12-5 and §10.1 item 3 use the bound so
  recorded.]
- **The offline file passes its package bound.** [Trim; then K16's descope step: the d3 subset after its parity probe
  (every country's path string at three sizes and samples of `geoContains`, `geoDistance` and `geoInterpolate` equal to the
  full file's). Never above 3 MiB.]
- **axe reports a WCAG-tagged violation (any impact), or a serious or critical best-practice violation, that cannot be
  fixed in package 12's scope; or an `incomplete` result R-A cannot resolve.** [A waiver only where a WCAG exception
  applies and R-A agrees; otherwise record the criterion as "partially supports" in `docs/accessibility.md` and A36, with
  the reason.]
- **A pre-package exact-markup test or U10-B's CSS scope rule blocks a fix.** [Place the CSS as §4.3 says; change a pinned
  expected value only for an E-fix under the rule above; never edit U10-B or loosen it.]
- **A new string seems to need a new i18n mechanism or a new `ZTerms` key.** [Reuse an existing key or follow the code
  around it (§5.2); a `ZTerms` key only under §1.1's exception, recorded.]
- **U12-9 finds a record difference between the outputs.** [Fix it; the storage prefix and the output stay out of
  records; the record grammar never changes.]
- **README: an edit would insert or remove a line before the new final section, or would move package 11's held-out
  subsection.** [Do not make it; put the content in the new final section; re-derive the subsection's range in memory and
  record the numbers.]
- **A protected range changed (N-1).** [Revert the change; never edit or read the section.]
- **A protected line, README 64–493, package 11's held-out subsection, a package 11 commit body or `ZREALISM` was
  printed.** [Log it as an exposure at once; record it in A36; if a filter let it through, fix the filter
  (`tools/protected.mjs --filter`) before the next grep.]
- **A SARS-like or mpox-like world was run, or a held-out preset surface was captured, scanned or shown unhidden.** [Log it
  as an exposure; record it in A36; remove the capture from every fixture, log and screenshot.]
- **Package 11 is not accepted.** [Wait.] **Package 11 changes after branching.** [§9's merge rule.]
- **A heavy run is due on a loaded machine.** [Wait for a quiet one.]
- **A download is refused by the session's permissions.** [Stop step 2; nothing is substituted from an unverified source.]
- **A builder or reviewer reports a held-out-adjacent read.** [Record it for the acceptance exposure entry; if it printed
  held-out material, the rule for printed protected lines above applies.]
- **Anyone proposes adding Arabic, French or another language to package 12.** [Decline: the user's decision of
  2026-10-18 stands; record the proposal under B.2.]

---

## 11. Later packages and known limits

**Package 13 (credibility):** a methods write-up; review by an epidemic modeller; **a licence for Zed Atlas itself** (the
offline file redistributes third-party code under its notices, but the project's own code has no licence yet, which
governments will ask about); how results are shown; K4's capture rule for the held-out preset surfaces revisited.

**A localisation package (Arabic), and later French.** The user dropped both for now ("we should drop arabic and french
for now", 2026-10-18). As relayed with that decision (confirmed or corrected at the plan commit, §9 step 0), it starts from
the first draft (§5.1) when a partner commits to a pilot and can supply a native public-health reviewer (Arabic), or a
francophone partner appears (French).

**New B.2 open choices:**
- **Arabic and French, dropped for now by the user (2026-10-18; the user's quoted words).** **Relayed with the decision,
  for the user to confirm at the end review:** Arabic becomes its own package once a partner commits to a pilot and can
  supply a native public-health reviewer; French likewise if a francophone partner appears. Starting point: the first
  draft, unchanged at `/Users/stratos/Documents/package-12-plan-draft.md` (**a local path outside the repository**; 2,105
  lines; sha256 `23d3ae8ecae15a179cd757c51b16e78c90963acc1a27363bb7c5b5ee5a15163f`, which the later package checks first):
  its §5 and **first-draft decisions K5–K12, K14, K15, K24, K33, K34 and K38**, with its first-draft tests (I-1 to I-16,
  P12-X1, X3, X4, T12-1), smoke checks (U12-4 to U12-6, U12-12, U12-15, U12-16) and builders, numbered as in that draft,
  not as in this plan (§0.2), re-checked against the code as it then stands. Other languages (WHO's other official
  languages, Portuguese for AFRO) would follow the same pattern, each on a partner's commitment. With it go: converting
  the existing CSS to logical properties; the `e.code` matcher if this plan's K10 (b) is chosen; accent-folded country
  search; passing an explicit locale to the five `localeCompare()` calls (below).
- A self-contained fragment (K1 (b)).
- The neutral disclaimer and the no-endorsement line in the fragment too (K20 (b)).
- Newsreader's optical sizes in the offline file (K3).
- A "Change since last turn" column in the Table in exercise mode (E5).
- Roving focus for the dispatches; visible chart tables (K18 (b)); a pinned, hoverable map tooltip (K17 (b)).
- A CSV export of the countries table (with CSV-injection escaping).
- Tier 2 follower devices and sync codes (package 10).

**New B.1 known limits:**
- **English only.** Arabic and French are dropped for now by the user's decision (B.2); no part of the page is translated.
- **Minimum browser:** Chromium 111 is stated (K13); package 11's pathogen tiles use `subgrid` (117) and some scrollers
  `scrollbar-*` (121), which degrade safely below those versions (R-P's check; if not, the minimum rises to 117).
- **The fragment is not "no external requests"**: it loads two pinned CDN scripts and Google Fonts inside the claude.ai
  viewer, itself an external service. The offline file is the government deliverable.
- **Untested:** Windows, Edge, NVDA, JAWS, Narrator, contrast themes on real hardware, non-QWERTY keyboard layouts on real
  hardware, Edge's enhanced security mode, enterprise policies, SharePoint, UNC shares (§4.5's hand-off matrix).
- **The offline file's fonts** are Fontsource's, not Google's served files: tiny metric differences are possible, and
  Newsreader has no optical-size axis there.
- **`file://` storage** is shared by every local page in a Chrome or Edge profile and may be wiped at exit by policy; the
  exported record is the durable copy. **Each offline version has its own storage prefix**, so a later version starts with
  no saved exercise; the exported record carries it across.
- **Slow engines** (JIT off) make futures and replays 14–23 times slower; the page only warns.
- **Mail gateways and EDR** may quarantine the offline file (HTML-smuggling shape); SharePoint downloads rather than opens
  it.
- **Letter shortcuts** follow physical keys on non-Latin layouts (`e.code`); the help's key caps show a US layout.
- **Name order follows the machine's locale:** `localeCompare()` is called without a locale (five page sites, located by
  token, among them the Table's two name sorts; the guide's own sorts, two of them in or next to protected ranges, are not
  touched), so country order can differ on a non-English Windows locale; passing `'en'` would change nothing on English
  machines and is left to the localisation package (B.2).
- **Other languages:** Edge's built-in page translation is the likely stopgap for non-English users, but it needs a cloud
  service, is often disabled by policy and is untested (§4.5's hand-off matrix).
- **Untested assistive and policy cases** besides those above: Windows Voice Access and Dragon; `DownloadRestrictions` 1
  and 4 for the saved `.html` report.
- **WCAG:** "tested against", not certified; 1.4.13 **partially supports** for the pointer-following map tooltip
  (dismissible and persistent met, hoverable not; its content is also in the country panel and the Table; K17); the
  realism section's tables and the held-out preset surfaces are outside the scan (a documented exception).
- **Supply chain:** the published hashes that agree with the vendored bytes (npm, jsDelivr, cdnjs) all derive from the
  same npm publication; they prove the bytes were not altered in transport or at a mirror, not that the publish was
  honest. The registry signature (where present) and the 14-day freshness rule are the only further guards.

---

## 12. Record

### 12.1 Planner of this revision (2026-10-18)

**What I read** (all read-only):
- The first draft, `/Users/stratos/Documents/package-12-plan-draft.md`, in full (2,105 lines; it names held-out files, the
  protected ranges, package 11's held-out preset surfaces and earlier exposures, with no held-out values).
- `docs/package-11-plan.md` (package-11 tree): its headings; §6 and §7 (lines 1372–1519); lines 392–402 (EF-17), 494–503
  (J30), 539–545 (the start of §0.1, cut at 240 characters) and 1764–1775 (§12's start); a `grep -n -i 'package 12'`
  (lines 29, 399, 500, 621, 1402, 1474, 1756, 1766).
- `src/terms.js`: lines 1–60 (the header comment and the first zombie values) and a grep of its declarations and API lines
  (17, 19, 21, 131, 259, 439–466); an in-process `require` printing key counts per table and per prefix, and the key names
  matching `sars|mpox|caveat|checked|held` (two: `caveat.totals`, `caveat.totalsCustom`; no values).
- `src/exercise.js`: an in-process `require` printing `STRINGS`' table names and key counts; `grep -n -o` tokens (`USE`,
  `STRINGS`, `ROLE_LABEL`, `LIMITS`, `pluralCategory`, `pseudo`, `tableOf`, `t`, `CTRL_ONE`, `CTRL_MULTI`, `decode` and its
  BOM strip, `newPlan`, `planner.exTitleDefault`, `AAR_CSS`, `aarHTML`, the decision kinds); grep lines 290–291, 813, 822,
  838, 1896 and 2428 (the `lock` and `world.orders` decision rows, cut at 180 characters).
- `build.mjs`: a grep of constants, placeholders, order checks and the ZDATA and realism plumbing (lines 10, 12, 18, 20,
  33, 35, 38, 41, 42, 62–64, 68, 70, 73, 79, 87, 106–108, 113, 117–118, 129–130, 138, 145, 188, 197, 200, 209, 234, 238,
  243, 246–259, 265–266, 279–285, 296–297, 326), filtered of held-out words; a grep for `loadZData` and `serializeData(data)`
  (105, 216, 279).
- `tools/zdata.mjs`: `grep -n -o builtAt` (2, 134, 137, 138, 551).
- `src/app.js` (9,680 lines): `grep -n -o` of tokens with line numbers only: function and constant names (`evText` 3298,
  `renderTable` 3837, `makeTableRow` 3884, `fmtParam` 4825, `SHORTCUTS` 6357, `initHelp` 6363, `handleEscape` 6390, `onKey`
  6404, `guideWorld` 6795, `guideZdata` 6819, `guideValue` 6832, `gvFormat` 6877, `gv` 6896, `GUIDE_SECTIONS_ALL` 6900,
  `gSec` 6907, `gTable` 6915, `guideRealism` 6938, `guideRegions` 7070, `guideOfficial` 7215, `guideHTML` 7229,
  `guideHTMLPg` 7361, `buildGuide` 7496, `exKey` 8324, `exSaveFile` 9546), the `gSec('g-…'` ids of both guide builders
  (7235–7342 and 7367–7476, tokens only), and storage, clipboard, table, `inert`, `aria-*`, `pointerout`, `ArrowLeft`,
  `scrollLeft`, `MessageChannel`, `viewDay()` and message tokens, every such grep after the first filtered to drop lines
  6880–7100, 7330–7350 and 7455–7480 (or 6916–7069, 7340–7341 and 7467–7475); counts of network calls and `style="`
  writes. No line of `src/app.js` was printed in full.
- `src/styles.css`: `grep -n -o` tokens with line numbers (the exercise comment, print, reduced motion, tokens, chips,
  `#cp-humans`, `#story-tip`, `#tooltip`, `pointer-events`, scroll padding, `content:` strings as tokens, `font-style`,
  physical and logical properties, `color-mix(`, `:has(`, `@container`, `@media (max-width`).
- `src/index.html`: `grep -n -o` of ids, `aria-label` values (cut at 30 characters), `<title>`, the Google Fonts host and
  the placeholders, and of the CDN hosts, `sr-only` and `<noscript`, the last filtered to drop lines 142 and 146 (no line
  printed in full; neither line printed).
- `tools/smoke.mjs`: `grep -n -o` of `p10Main`, `p11Main`; grep lines 4233, 5018, 6221, 6293, 6315 (U10-13's comments and
  titles, cut at 160 characters); `grep -c`.
- `tools/spec-check.mjs`: a grep of item titles, `DECISION_RECORDS` and `README_CHOICES` (lines 218, 231, 273–274, 403,
  474, 494–504, 527, 531, 573, 590, 606) and lines 218–230 cut at 120 characters.
- `tools/spec-cite-ledger.json`: an in-process parse printing per-file entry counts and line ranges only (README: counts
  inside and outside 64–493; `src/app.js`: a count in the package-11 guide-realism windows, which is meaningless before
  package 11's re-point; no entry text).
- `SPEC.md`: heading lines only, filtered to the sections cited.
- `test/exercise.test.mjs` and `tools/smoke.mjs`: a grep for key-count pins (none in the test; U10-13 lines in the smoke).
- `package.json` (script names), `.gitignore` (dist lines), `wc -l` and `wc -c` of the source files and `dist/index.html`
  (size only), `ls` of `docs/`, `test/`, `tools/` and `tools/baseline-v9/`.
- Git (read-only): `git branch --show-current`, `git log --oneline -5`, `git log -12` subjects of `package-11`, a grep of
  the last 40 commit bodies printing only lines that match page sizes, `git log -F --grep` for the 1,486,437-byte line, and `git
  log -1 -- dist/index.html`.

**Re-located anchors (package-11 tree, `40f93ea`)** cited in this plan: `build.mjs:33`, `:35`, `:38`, `:62-64`, `:68-73`,
`:79`, `:105-109`, `:113-118`, `:216`, `:234-259`, `:279`, `:296-297`; `src/index.html:2-4`, `:11`, `:18`, `:38`, `:102`,
`:167-168`; `src/app.js` at the tokens listed above and `:20-43` (`:23`), `:151-153`, `:2766`, `:3870`, `:4970`, `:5147`,
`:5314`, `:5414-5415`, `:5422`, `:7342`, `:7476`, `:7690`, `:7862`, `:7875`, `:7957`, `:8318`; `src/styles.css:52`, `:130`,
`:165`, `:747-755`, `:1012-1020`, `:1203`, `:1237`, `:1244`, `:1342`, `:1779`, `:2034`, `:2142`, `:2209`, `:2227`,
`:2364`, `:2385`, `:2412-2413`; `src/exercise.js:42`, `:813-822`, `:838`, `:931`, `:957`, `:1896`, `:3215`, `:3224`;
`tools/zdata.mjs:134-138`, `:551`; `tools/smoke.mjs:6221-6315`, `:7910`; `tools/spec-check.mjs:218`, `:590`;
`.gitignore:7-8`; `docs/package-11-plan.md:497-500`, `:1384-1391`, `:1499-1504`. Every other line citation is the first
draft's. *(Finaliser's note: `:5314` proved to be in `cardBar`, not the map's name, which `updateMapAria` sets, §13 C-M1;
`:5147`, `:5414-5415` and `:5422` are now cited by function name; the critics' and finaliser's later anchors are on the
9,695-line tree, §12.4.)*

**What I ran:** the read-only commands above (`git`, `wc`, `ls`, `sed`, `grep`, `awk`, `cut`, three `node -e` in-process
reads). **What I did not run:** no `npm` script, no build, no smoke, no spec-check, no realism or identity tool, no browser,
no web read, no download. I wrote no file except this plan, `/Users/stratos/Documents/package-12-plan-v2-draft.md`, and made
no git write.

### 12.2 Held-out-adjacent reads of this revision (all read-only; for the planning exposure entry)

- **The first draft** in full: it names the held-out files, the protected ranges and package 11's held-out preset surfaces,
  and records earlier exposures, with no held-out value.
- **`docs/package-11-plan.md`:** §6.1 (the mpox-like orders reason and the preset caveat, in package 11's page wording; no
  held-out data), §6.5 (the "what was checked" section in words, naming the one-time held-out measurement against SARS 2003
  and mpox 2022; no values), §6.9 (the held-out surfaces in words), and lines 392–402, 494–503, 539–545 and 1764–1775
  (names, no values).
- **Git:** the `package-11` commit subjects, which include "the single held-out measurement (step 8, gate G7)" and "the
  trainer's walk-through of the held-out presets" (subjects only); the last 40 commit bodies were grepped for page sizes and
  printed about 20 lines matching sizes or the word "fragment" (packages 7–11; one begins "by independent skeptics before
  fixing and its fix verified"), no held-out value.
- **`build.mjs`:** line 41 (`REALISM_FILE = 'tools/realism-v9.json'`, a name only), lines 10 and 12 (comments naming
  `<!--@REALISM-->` and `ZREALISM_ROWS`), 129–145 and 188 (the realism loader's warnings and value code; no values), 265
  (`const realismJson = serializeData(realism.value);`, code only). Lines 37–50 (`ZREALISM_ROWS`'s ids) were not printed.
- **`src/app.js`:** `grep -n -o` tokens locating `GUIDE_SECTIONS_ALL` (6900), `gTable` (6915), `guideRealism` (6938),
  `guideRegions` (7070), the `gSec('g-real'` calls (7340, 7467) and the `gSec('g-unreal'` calls (7342, 7476): tokens and
  line numbers only. **Never printed: 6916–7069, 7340–7341 and 7467–7475.**
- **`src/terms.js`:** the key names `caveat.totals` and `caveat.totalsCustom` (names only, no values).
- **Listings:** `tools/` (names `heldout-guard.mjs`, `heldout-ladder.json`, `heldout-refs.mjs` and package 11's realism
  files below v5; the `realism-v5`+ names were filtered out of the printout); the ledger's per-file counts (file names
  including `tools/heldout-refs.mjs` and `tools/heldout-guard.mjs`, counts only); `SPEC.md`'s heading "7.5 Held-out
  validation".
- **`dist/index.html`:** `wc -c` only (it embeds `window.ZREALISM`; never opened).
- **Never opened or printed:** `data/reference/**` (including `sars-2003*` and `mpox-2022*`), `data/raw/owid-mpox*`,
  `tools/heldout-refs.mjs`, any `tools/realism-v<N>.json` with N ≥ 5, `SPEC-HISTORY.md`, README (any line, so neither lines
  64–493 nor package 11's held-out results subsection), `src/index.html` lines 142 and 146, the guide's realism sections in
  `src/app.js`, any `dist/` file's content, `window.ZREALISM`.
- **Correction (from this revision's critics).** On the package-11 tree the `src/index.html` lines that name the held-out
  datasets are **88 and 147** (a count-only scan; 147 is `p.about-note`), not 142 and 146 (package 10's numbering). The
  planner's `src/index.html` greps were token-only (`grep -n -o`), so at most matched tokens of lines 88 and 147 were
  printed (ids, `sr-only`, `<noscript`, `aria-label` values cut at 30 characters), never the lines. Likewise "never
  printed: 6916–7069" above was a conservative window on the 9,680-line tree, not the protected range (§4.7). The planner
  also grepped the last 40 package 11 commit bodies (above); §4.7 now forbids printing commit bodies.

### 12.3 The first planning run (2026-10-16; for the same exposure entry)

The first draft's §12 records that run in full; its held-out-adjacent reads are repeated here so that the committed plan
carries them.

- **The first planner** (read-only): `build.mjs` lines 1–36 (comments on the realism scores and the in-sample
  `regions.holdoutDetail` row; `REALISM_FILE = 'tools/realism-v8.json'`, a name only) and 51–140 (comments naming `holdout`
  fields of the in-sample holdout row; `realismData`, code only); lines 37–50 not printed. `src/app.js` (package 10's tree):
  the contents list at 6242–6246 (`g-real` "How realistic" by title only); `grep -n -o` tokens locating `guideRealism`
  (6280), its call (6682), `guideRegions` (6412) and the `'g-real'` id (6244, 6682); lines 6680–6681 printed as lengths
  and their first 24 characters only (the data line that names the held-out datasets); 6670–6679 and 6684–6697; never
  6262–6411 or 6682–6683. `docs/package-10-plan.md` §9.1–§9.3 (names of held-out files and earlier exposures). The package
  11 plan draft's §1, §6.5, §6.9, §8–§11 and §12 (names, the protocol's steps, literature values; no held-out reference
  data). `SPEC.md` heading lines only. `tools/` listing (names only). The ledger parse (counts only). Never opened:
  `data/reference/**`, any `tools/realism-v*.json`, `SPEC-HISTORY.md`, README, `src/index.html:146`, the realism section,
  any `dist/` content, `window.ZREALISM`.
- **The judge** (read-only): `build.mjs:20-36` and `55-80` (lines 37–50 not read); `src/index.html:1-8`, `160-173`;
  `src/app.js:6200-6260` (including the `'g-real'` label) and `6700-6712`; `grep -n -o` line numbers for guide helper
  names (all outside 6262–6411 and 6682–6683); the package 11 plan draft's headings 1360–1540, §6.5 and §6.9. Never
  opened: `data/reference/*`, README.md, SPEC.md, SPEC-HISTORY.md, `tools/realism-v*.json`.
- **Mapper build and dependencies:** `src/index.html` in full (line 146, the about-the-data note naming SARS 2003 and mpox
  2022 as held out; no data); `build.mjs:37-50` and `SPEC.md:1196` (held-out row ids, no values); `test/build.test.mjs`
  held-out row assertions and credit strings (no scores); **one scratch build that embedded `window.ZREALISM` (held-out
  scores included) in `p12/mapper-build/dist/index.html` and `offline-proto/zed-atlas-offline.html`, never printed or
  parsed**; headless probes loaded those pages without opening the guide; `grep -o` token scans of `src/app.js` and two
  whole-file character and byte inventories with no text printed; README lines 10, 15, 498 only; parts of the package 11
  plan draft.
- **Mapper strings:** `grep -n -o` locating the realism section (6262–6373 and 6682–6683 never printed; one command that
  would have printed filtered tokens of line 6682 was denied and not retried); `src/app.js` 6105–6237, 6399–6438,
  6545–6570 (`demoFallText` reads ZREALISM row `demo.end` at run time; code only), 6571–6681 (including the data line 6680)
  and 6684–6786; `src/index.html` in full (line 146); `build.mjs` in full (`ZREALISM_ROWS` ids such as `heldout.sarsMap`);
  directory listings showing `data/raw/owid-mpox.csv` (not opened); `data/raw/countryInfo.txt` (GeoNames); parts of the
  package 11 plan draft; the package 11 terms proposal's key names only; 112 headless engine runs of the zombie presets
  (no reference data).
- **Mapper layout and accessibility:** `grep -n -o` tokens (292, 6368 `realism-v`; section ids at 6242–6246;
  `guideRealism` at 6280, its call at 6682; `g-stale` at 6285, a class name only); `src/styles.css` §18b (styling only);
  `src/app.js:6700-6786`; one scratch build with the log filtered of "realism"; a guide geometry probe (no text, no
  screenshot); `tools/smoke.mjs:1-50` and check titles; `src/index.html` in full (line 146); `build.mjs:1-80`.
- **Mapper government context:** `grep -o` tokens at 6243–6684 (including `g-real`, `g-unreal`); other `src/app.js` greps
  filtered to exclude 6240–6800; `build.mjs` and `dist/index.html:2-4` lines; `docs/package-10-plan.md` headings,
  648–682, 1410–1446; the package 11 plan draft's headings (held-out protocol headings as headings only), 1372–1436,
  1764–1819; **a WebFetch of WHO's consolidated Arabic IHR PDF, saved automatically to the session's tool-results folder
  and extracted to `p12/mapper-gov/ihr-ar.txt`** (an official WHO legal text; disclosed by the mapper).
- **The designers** (variants and one-page) left their assemblers, probes and outputs in `p12/variants/` and
  `p12/one-page/`; their scratch outputs embed `window.ZREALISM` as any build does; no agent reported printing it. **The
  orchestrator should confirm the designers' held-out-adjacent reads from their own reports** (they were not relayed to the
  first planner); §9 step 0 (ii) makes this an explicit duty before the planning exposure entry is committed.
- **The accessibility and localisation critic** (read-only in the repository): the first proposal in full (names, no
  held-out values); `src/index.html` lines 1–145 and 147–173, cut at 200–220 characters (**line 146 never printed**);
  `src/app.js` ranges and greps all filtered to exclude 6262–6411 and 6682–6683 (none printed a line there); `src/styles.css`
  ranges and greps that printed one guide-styling line (`.g-lede`, styling only; `.g-stale` not printed); outside the
  repository, `p12/mapper-gov/ihr-ar.txt` by grep and `p12/mapper-gov/terms-who-ar-fr.json`; web searches and documentation
  reads (WHO publication pages, a WHO Arabic news page, axe-core's rule descriptions, W3C F37, Material's bidirectionality
  guidance, French IHR terminology). **One WebFetch of an EU Council PDF (ST-15621-2024-ADD-1, the French text of the IHR
  amendments) was saved automatically by the tool** to
  `/Users/stratos/.claude/projects/-Users-stratos-Documents/45cddde2-f9c9-469f-859f-6c733a433ba0/tool-results/webfetch-1792122992859-mmmrnb.pdf`
  (783,691 bytes): an official legal text, not held-out material, not opened afterwards; **disclosed as an unintended
  download during planning.** One headless Chrome 155 probe on three synthetic pages from `file://` (no build, no
  repository page loaded). Never opened or printed: `data/reference/**`, README, `SPEC.md`, `SPEC-HISTORY.md`,
  `tools/realism-v*.json`, any `dist/` file, `src/index.html:146`, `src/app.js` 6262–6411 and 6682–6683.
- **The build and integrity critic** (read-only): `build.mjs` lines 1–80, 100–140 and 180–340 through a filter that drops
  held-out words (lines 40 and 47, held-out `ZREALISM_ROWS` ids, were dropped; in-sample row ids such as `demo.end` and
  `regions.*` were seen); `src/app.js` by `grep -n -o` tokens, lines 6198–6261 (including `GUIDE_SECTIONS_ALL`, which
  names `g-real` "How realistic", title only), 6700–6716, 6660–6669 and 4738–4760; line numbers only for "realism" and
  "ZREALISM"; **lines 6468 and 6546, which read `window.ZREALISM`** (6546 names the in-sample row `demo.end`); 6262–6411 and
  6682–6683 never printed; the ledger parsed in process (counts only); README by `awk`: headings and table lines from lines
  1–63 and 494–820 only, cut at 100–120 characters, nothing in 64–493; `dist/index.html`: one `grep -c builtAt` (a count
  only); the package 11 plan draft's headings and sections (names, the H11 README subsection rule, test names mentioning
  `data/raw/owid-mpox.csv` and `heldout-refs`, no values); `docs/package-10-plan.md` lines naming held-out files and
  earlier exposures; `tools/spec-check.mjs` lines 586–612 (item 17 reads `SPEC-HISTORY.md` in memory; spec-check not run);
  `test/build.test.mjs` lines filtered of held-out words, and grep hits with in-sample `ZREALISM` row ids;
  `test/exercise.test.mjs` lines 1437–1460; file listings of `tools/` (names only) and of the prototypes that embed
  `window.ZREALISM` (sizes only, never opened). Never opened or printed: `data/reference/**`, any
  `tools/realism-v*.json`, `SPEC-HISTORY.md`, README 64–493, `src/app.js` 6262–6411 and 6682–6683, `src/index.html:146`,
  any `dist/` file's content, `window.ZREALISM`.
- **The first finaliser** (read-only in the repository): the first proposal in full; `grep -n -o` function tokens of
  `src/app.js` (including `guideRealism` 6280, `guideRegions` 6412, `gSec('g-real'` 6682) and lines 5841–5935, 7478–7496,
  2598–2612 and 1429–1438; `build.mjs` greps including **line 254, `const realismJson = serializeData(realism.value);`, code
  only**; greps of `tools/zdata.mjs`, `test/zdata.test.mjs` and `test/build.test.mjs` (filtered of held-out words). Never
  opened or printed: `data/reference/**`, README, `SPEC.md`, `SPEC-HISTORY.md`, `tools/realism-v*.json`, any `dist/` file,
  `src/index.html:146`, `src/app.js` 6262–6411 and 6682–6683.
- Every agent of that run reported opening no `data/reference` file, no `tools/realism-v*.json`, no `SPEC-HISTORY.md` and
  no README lines 64–493.

### 12.4 This revision's critics and finaliser (for the same exposure entry)

As reported by each agent (all read-only in the repository; the tree was being edited by package 11's builders at the
same time, so line numbers are of the tree as each agent saw it). **Two planning exposures** are recorded at the end of
this section; neither printed a held-out value.

- **Critic C** (accessibility, exports and held-out hygiene; §13):
  - this plan in full (it names held-out files, the protected ranges, the held-out preset surfaces and earlier exposures;
    no held-out values); the first draft by grep hits and lines 1049–1058 and 1208–1222 (names only);
  - `src/app.js` windows, each at least 10 lines clear of the protected ranges when read: 18–45, 1500–1521, 2745–2790,
    3830–3905, 5124–5150, 5306–5322, 5400–5440, 6145–6195, 6260–6268, 6355–6470, 7780–7800, 7905–7925, 7978–7984,
    8040–8046, 8306–8350, 8962–9000, 9486–9560 and single lines 8496, 9073, 9265; token-only greps locating `guideRealism`,
    `guideRegions` and the `gSec('g-real'`/`'g-unreal'` calls (6938, 7070, 7340, 7342, 7467, 7476, then 6953, 7085, 7355,
    7357, 7482, 7491 after the concurrent edits; `src/app.js` went from 9,680 to 9,695 lines);
  - through a two-file grep family (below): `src/app.js:7452` (a comment in `guideHTMLPg` about R-T, the provenance
    table's verdicts and `data/pathogens.json`'s `unverified` and `transcriptionFixes` fields; outside the protected
    ranges, no values) and `:7163` (`guideRegions` code that sorts left-out country names; in-sample, not protected);
  - `src/index.html`: the first 200 characters of line 147 (`p.about-note`; they name only the in-sample COVID-19 (JHU
    CSSE) and 2009 H1N1 datasets; the rest of the line was not printed); a count-only scan for `sars|mpox|held` printing
    line numbers only (88, 147); lines 5–9, 16–19, 36–44, 48–50, 98–104, 124–128, 133–141, 143–145 and 148–175, cut at
    160–300 characters; lines 88 and 146 not printed (146 as a 12-character prefix only);
  - `build.mjs` lines 55–100 (55–61: the end of `ZREALISM_ROWS` and comments on realism row fields, names only; 37–50 not
    printed) and a grep of `MAX_BYTES`, `PLACEHOLDERS` and `INLINE_SCRIPTS`; `tools/zdata.mjs` `builtAt` tokens only;
  - `src/exercise.js` lines 3210–3250 (`AAR_CSS`, `aarHTML`) and string-key greps; `src/terms.js` lines 40–52 and key
    greps (`tl.*`, `map.aria*`); `src/styles.css` lines 276–330, 745–757, 838–873, 925–935, 1008–1022, 1128–1131,
    1200–1205, 1340–1346, 1693–1702 (`.g-list` and `.g-steps` guide styling only; `.g-stale` not printed), 1776–1781,
    2003–2013, 2031–2036, 2046–2056, 2142–2150 and 2205–2211, and token greps;
  - `node_modules/topojson-client`, `d3-geo` and `d3-array`: `package.json` and sha256/sha384 of the dist files (matching
    §2.2's `25cd02ae…`, the SRI `Ukv1p…`, `23e574f1…` and `80aa70d0…`) and the lockfile integrity for topojson-client
    (matching); d3 itself is not in `node_modules`, so 7.9.0's hashes were not checked (the base64 form of `f2094bbf…`
    matches);
  - one filter script written in the session scratchpad (`scratchpad/flt.sh`); no repository file written; no build,
    test, smoke or web read;
  - never opened or printed: `data/reference/**`, `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`, any
    `tools/realism-v<N>.json`, `SPEC-HISTORY.md`, README (any line), any `dist/` file, `window.ZREALISM`.
- **Critic D** (structure, ownership and records; §13):
  - this plan in full (1,713 lines; it names the realism file `tools/realism-v9.json` as a name only); the first draft,
    lines 1–504, 506–650, 1100–1133, 1326–1477, 1478–1866 and 2030–2105 (held-out files, the protected ranges in package
    10's numbering, its §5.10–§5.11 held-out handling and earlier exposures; no values);
  - git (read only, branch `package-11`): `git branch --show-current`; `git log --oneline -5` (subjects only, including "the
    single held-out measurement (step 8, gate G7)" and "README near-limit line names tools/realism-v9.json (P5-3)"); the
    `git log -1` subject for `dist/index.html`;
  - `dist/index.html`: `stat` size and mtime only (1,357,762 B), never opened; `package.json` scripts and dependency names
    (`node -e`); `build.mjs`: `grep -n -o` of constant and function tokens, line numbers only;
  - `src/app.js`: its line count (9,680); `grep -n -o` of function tokens (including `guideRealism` 6938 and
    `guideRegions` 7070); one `awk` on line 6915 (`gTable`'s first line) printing only its length (46) and brace counts
    (1 open, 0 close), no content; nothing in 6916–7069 or on the `g-real` call lines printed;
  - `src/exercise.js`: `grep -n -o` tokens (`USE` 42, `t` 957, `AAR_CSS` 3215, `aarHTML` 3224), line numbers only;
  - never opened or printed: `data/reference/**`, `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`, any
    `tools/realism-v<N>.json`, `SPEC-HISTORY.md`, README (any line), `docs/package-11-plan.md`, `src/terms.js`,
    `src/index.html`, the guide's realism sections, any `dist/` content, `window.ZREALISM`.
- **The finaliser** (wrote only this plan):
  - this plan in full; the first draft's lines 376–397 (first-draft K29 and K30) and 2030–2105 (its §13), a grep of its
    `## 13` headings and amendment ids, and its sha256 and line count;
  - git: `git branch --show-current` and the head's short hash only (`40f93ea`); `wc -l` of `src/app.js` (9,695),
    `src/styles.css`, `src/index.html` and `src/exercise.js`;
  - `src/app.js`, `grep -n -o` of fixed tokens with line numbers only: `function parseSeed` 178, `updateMapAria` 1510,
    `cardBar` 5321, `copyCode` 5421, `flashButton` 5439, `setViewDay` 6172, `guideRealism` 6953, `guideRegions` 7085,
    `guideHTML` 7244, `guideHTMLPg` 7376, `exDrop` 7890, `exClip` 8331, `exRecordHTML` 8977, `exReportHTML` 9505,
    `exReportClick` 9544, `exSaveFile` 9561; the declarations `guideValue` 6847, `gvFormat` 6892, `gv` 6911,
    `GUIDE_SECTIONS_ALL` 6915, `gSec` 6922, `gTable` 6930; `setAttr(map.svg, 'aria-label'` at 1517 and 1523;
    `updateMapAria(` at 1510, 5522, 6165, 6277 and 6665; `flashButton(` at 5158, 5166, 5423, 5426 and 5439; `codeStatus`
    at 5159, 5168, 5171, 5432 and 7808; `ex-status` at 6022, 7808, 7810, 7816 and 7833; the save-name tokens at 9549–9550
    and `out.saveReport`, `out.saveRecord`, `out.printHint` at 9511–9512;
  - one `awk` over `src/app.js` 6930–6952 counting braces and top-level declarations that printed only "gTable closes at
    6934" and a count (0); lines 6935–6952 lie in the guideRealism range and none of their text was printed;
  - `src/exercise.js` tokens (`out.saveReport`, `out.saveRecord`, `out.printHint` 540–542; `desk.storageBlocked` 207; the
    "Selected: press Ctrl+C" fallback text 488); `src/index.html` tokens (`aria-checked` 49, `id="seed-input"` 126,
    `ex-status` 166); `src/styles.css` tokens (`grid-template-rows: subgrid` 493; `scrollbar-width`/`scrollbar-color` at
    845, 1080, 1473, 1626, 1719, 2274 and 2364; no `--transport-h`) and a count of `outline: none` (5);
  - never opened or printed: `data/reference/**`, `data/raw/owid-mpox*`, `tools/heldout-refs.mjs`, any
    `tools/realism-v<N>.json`, `SPEC-HISTORY.md`, README (any line), `docs/package-11-plan.md`, any `dist/` file,
    `window.ZREALISM`; no build, test, smoke, browser, web read or download; no git write.

**Planning exposures** (each a protected line printed by mistake; for the planning exposure entry and A36):
1. **Critic C:** `src/app.js:7026` (as numbered when printed), inside the guideRealism range, was printed whole by a two-file grep
   (`src/app.js` and `src/exercise.js`, for download-type tokens) through a filter that parsed only `NN:` output and so
   passed the `src/app.js:NN:` form unfiltered. The line is code in the realism section's builder that names a default
   realism file name and the engine version; **no held-out value**. It is not quoted here.
2. **The finaliser:** a `grep -n -o` whose pattern carried a wildcard (a `localeCompare(` call with its argument) printed
   seven short matches, one of them from `src/app.js:7083`, inside the guideRealism range: a sort-call fragment of about 20
   characters of code; **no held-out value**. (Another match, `:7178`, is in `guideRegions`, in-sample and not protected.)
   It is not quoted here.

Both are why §4.7 (c) now requires the shared, two-form, live-relocating `tools/protected.mjs --filter` for every grep of
`src/app.js`, and allows an unfiltered `grep -n -o` only for a fixed token.

---

## 13. Review

Two critics reviewed this revision (1,713 lines) on 2026-10-18: **critic C** (accessibility, exports and held-out
hygiene; 8 MUSTs, 17 SHOULDs) and **critic D** (structure, ownership and records; 4 MUSTs, 12 SHOULDs). Both gave the
verdict **"sound with amendments"**. The finaliser applied **every MUST** (none was shown wrong) and **every SHOULD** (all
were cheap and clear; where a SHOULD offered two forms, the choice is noted). The finaliser re-checked, read-only and by
fixed tokens only (§12.4), the facts the main amendments rest on: the map's name is set in `updateMapAria` by two
`setAttr(map.svg, 'aria-label', …)` calls (`:1517`, `:1523`) and the `'role', 'img'` citation was `cardBar`'s; Save
exists only in the report sheet, writing `zed-atlas-report-<planHash>.html` and `zed-atlas-record-<planHash>.txt`
(`:9549-9550`), beside `out.printHint`; `copyCode` flashes its label (`flashButton`); `#seed-input` and `parseSeed`
exist; `--transport-h` does not exist in `src/styles.css`; `subgrid` is at `:493`; `gTable` closes at 6934 with no
top-level declaration before `guideRealism` (6953). No recommendation changed.

### 13.1 The MUSTs

| Id | Finding | Where applied | Note |
|---|---|---|---|
| C-M1 | E5 cited the wrong code for the map's name (`cardBar`); `updateMapAria` uses `sim.day` in both branches and `setViewDay` never calls it | §1.2 E5, §4.3 E5 | `viewDay()` in both branches; called from `setViewDay`; the appended sentence an `src/app.js` literal, so `ZTerms` `map.aria*` keys stay unedited; U12-6's "after scrubbing back" check kept |
| C-M2 | Export facts wrong: no report `.txt`, no `.json` record, no Save in the record sheet, no "forget this device" control | K5, §1.2 G-top, §3.4, §3.5, §3.6, §3.8, U12-3 | The durable record is the saved `.txt` record or the copied text; Print in the report sheet only; `docs/offline.md` names the resume banner's "Discard" and "Leave" |
| C-M3 | Fallbacks untested; `copyCode` reports only by a flashing label | §1.2 E10, §1.3, §1.4, §3.4, §3.6, §4.2 (4.1.3), §4.3 E10, U12-3 (a)–(c) | 4.1.3 row corrected from Pass to Partly |
| C-M4 | The seed field fails 3.3.1 (and 3.3.2, 3.3.3) silently | §1.2 E10, §4.2, §4.3 E10, §8 (U12-1's states), §4.5 (U12-4's states) | The line states the format from `parseSeed` |
| C-M5 | axe's state list did not support "both modes" | §4.5 (12 + 10 states, 8 error and fallback states per mode, `#z-damaged`, a saved report), K8, §1.3 A-aa, U12-4, §10.1 item 6, §6 | Smoke estimate re-stated: +25–45 minutes |
| C-M6 | The grep filter parsed one output form and used fixed windows; held-out-naming lines cited by stale numbers | §1.1 (`--filter`), §4.6, §4.7 (c), §12.2 correction, §10.2 | One shared filter, both forms, ranges re-located on every call, cached windows forbidden; builders locate the about-note by token |
| C-M7 | The signature check could not fail | §2.3, manifest `signature`, §10.2, §7.1 (A36) | npm's `expires` rule; key ids recorded |
| C-M8 | Installing axe from the local tarball writes `file:` specs | §2.3, §2.6, K8, §10.2 | Install by registry version; lockfile `resolved` and `integrity` asserted |
| D-M1 | U12-1 had no owner or step though G1 requires it | §9 (V's row, step 2), §8 (U12-1, en-identity's compare mode) | Kept at G1: O builds the compare mode at G0, V wires the three runs in step 2 |
| D-M2 | First-draft numbers cited without saying so | Header, §0.2, §5.1, §7.1 (A36), §11 (B.2) | "first-draft" labels throughout; "this plan's K10 (b)" in B.2 |
| D-M3 | The revival conditions were attributed to the user | Header, request item 4, §0, §5.1, §7.1 (A36), §7.2, §9 step 0 (i), §10.1 item 9, §11 | The quoted words are the user's; the conditions are "relayed with the decision", confirmed at the plan commit, open in B.2 |
| D-M4 | The guideRealism range's start was not pinned and the planner's window included `gTable` | §1.6, §4.3 E15, §4.7, §8 (N-1), §9 step 1, §12.2 correction | Defined by token (after `gTable`'s close to before `guideRegions`); the first declaration's name recorded at G0; N-1 asserts `gTable`, `gSec` and `GUIDE_SECTIONS_ALL` lie outside |

### 13.2 The SHOULDs

| Id | Finding | Where applied |
|---|---|---|
| C-S1 | Forced colours miss `aria-checked`, box-shadow focus rings and the sliders | K11, §1.2 E3, §4.2 (2.4.7), §4.3 E3–E4, U12-7 (focus checked on every outline-suppressed control from a grep of `outline: none`, and on the sliders, scrubber, speed radios, markers, country chart and odds bar) |
| C-S2 | axe should enable every off-by-default WCAG A/AA rule | K8, §4.2 (1.3.4, 2.5.3), §4.5, U12-4, §10.1 item 6; experimental-rule violations go to R-A like `incomplete` results |
| C-S3 | The probe page should report `lang`, `title` and framing | K7, §2.5, §4.2 (2.4.2, 3.1.1), A36 |
| C-S4 | Re-scope `#country-table th`; use `#table-wrap` | K19, §1.2 E5, §4.3 E5, R-P |
| C-S5 | `--transport-h` does not exist; the guide's sticky head; a Tab pass through the guide | §1.2 E8, §4.3 E8, U12-5 |
| C-S6 | `subgrid` (117) and `scrollbar-*` (121) | K13, B12-11, R-P, B.1. **Choice:** listed as degrading safely with R-P's check, the minimum rising to 117 only if the tiles are unusable without `subgrid` |
| C-S7 | Fog-view table headings; append rows in place | K18, §4.3 E14, §5.2 item 1 |
| C-S8 | The Save hint's place and announcement; the slow-engine notice's role; keys | K14, K20, §1.1, §3.6, §3.7, U12-10 |
| C-S9 | A 200% case; U12-8 over U12-4's states | U12-8, §1.4, §4.5 |
| C-S10 | Reduced motion in the offline file | §4.2 (beyond AA), U12-8 |
| C-S11 | Blocked storage and a JIT-less boot | §3.5, §3.8, K14, §3.7, U12-3 (d)–(e), U12-10 |
| C-S12 | The map paths under 2.5.8 | §4.2 (2.5.8), §4.5 (W1 note) |
| C-S13 | Dead-key hints when shortcuts are off; why Space stays | K10, §1.2 E1, §4.3 E1, U12-5, A36 |
| C-S14 | The logical-property rule should not gate acceptance | §4.3 ("Where A's CSS goes"), §5.2 item 2, §9 step 4, §10.1 item 12 |
| C-S15 | Notices point to files a recipient may not have; IE mode shows both notices | K20 (the offline help's steps), §3.7 (notice wording; ZBOOT ES5, the damaged flag skipped when `#z-legacy` shows), §3.8 |
| C-S16 | Scan a saved report and check its CSP at run time | §4.5, U12-4, U12-9 |
| C-S17 | Voice Access or Dragon, `DownloadRestrictions` 1 and 4, Edge's page translation, `localeCompare()` without a locale | §3.8, §4.5 (hand-off matrix), B.1, B.2. **Choice:** the locale is recorded, not changed (G-viewer) |
| D-S1 | The fragment bound can deadlock | K1, K16, §1.6, §6, B12-5, §10.1 item 3, §10.2 (the end state: S11 + 40,000, at most 1,600,000) |
| D-S2 | Files with no owner in the round where they change | §1.1, §9 (V, O and A rows; step 4) |
| D-S3 | Commit bodies | §4.7 ("Git history"), §10.2, §12.2 correction |
| D-S4 | The about-note and the guide's data line in U12-1's fixture | §4.6, §8 (en-identity hashes every text matching the held-out-name scan) |
| D-S5 | §0.2's K29, K21→K10 and K3→K2 rows | §0.2, A36 (K29's cost) |
| D-S6 | K10 (a) is not the minimal option; (b)'s consequences | K10, §0.1, §0.2, A36 |
| D-S7 | §5.2's rules are Claude's choices | §0 ("Not asked"), §5.2, §7.1 (SPEC §5.12, A36) |
| D-S8 | The first draft's hash and line count | §5.1, §7.1 (A36), §11 (B.2) |
| D-S9 | Map the first run's amendments to their new homes | §13.3 |
| D-S10 | The designers' reads as a step-0 duty | §9 step 0 (ii), §12.3 |
| D-S11 | The `g-unreal` calls are no longer edit targets | §4.7 |
| D-S12 | The status line | Line 3 |

### 13.3 Where the first run's amendments went (the first draft's §13 ids)

| First-run id | What it was | In this plan |
|---|---|---|
| A-M1 | The language control and `lang` on names | Gone with localisation |
| A-M2 | axe's WCAG 2.2 rules off by default; moderate failures let through | K8, §4.5, §1.3 (A-aa), §10.1 item 6, §10.2, U12-4 (widened by C-S2) |
| A-M3 | Blind back-translation (R-BT) | Gone with localisation |
| A-M4 | The story tip's hoverable clause; "partially supports" for the map tooltip | K17, E2b, §4.2 (1.4.13), §4.3, U12-5, B.1, A36 |
| A-M5 | The `e.code` matcher and `exKey` | K10, E1, §4.2 (2.1.1, 2.1.4), U12-5 |
| A-M6 | A blocked or altered offline file as a silent dead page | §3.2, §3.4, §3.7 (`#z-damaged`), B12-3, U12-3, G1 |
| A-M7 | The draft notice in print | Gone (no draft flag) |
| B-M1 | A reproducible `builtAt` | K21, §2.4, B12-7, §7.1 (SPEC §4.1), §10.2 |
| B-M2 | Keying vs the exact-markup tests | Keying gone; its surviving half, U10-B's CSS scope, is §4.3 "Where A's CSS goes", §8 and §10.2 |
| B-M3 | Tool output printing protected lines | §4.7 (a)–(c) (now `--filter`, C-M6), N-2 |
| B-M4 | No published build for the SRI check | K7, §2.5, §10.2 |
| B-M5 | The held-out preset surfaces shown without being run | K4, §4.6, §8, G0 |
| B-M6 | U12-1's outputs and framing | §1.2 (G-top), §1.4, §8, §9 (D-M1) |
| B-M7 | Record neutrality vs default texts | First-draft K33 gone; record identity across outputs is O-record and U12-9 |
| B-M8 | README insertions and the `ZExercise.USE` count | §7.2, §4.7, §10.1 item 11, §10.2 |
| A-S1 | The Table's order, `aria-current`, the viewed day; task-based equivalence | E5, §4.4, U12-6, B.2 (the change column) |
| A-S2, A-S3, A-S4, A-S5, A-S7 | Mirroring, month names, glossary, native review, Arabic typography | Gone with localisation (the native reviewer survives only as a relayed revival condition, §5.1) |
| A-S6 | `.gitattributes`; ZBOOT's storage read; Edge in the matrix | §1.1 (`.gitattributes`); ZBOOT reads no storage now (§3.2); §4.5 |
| A-S8 | E10 for the scenario code | E10 (widened by C-M3 and C-M4) |
| A-S9 | §4.2's 1.2.4, 1.2.5 and 2.1.4 notes, slider direction, `lang` spans | §4.2 rows; Space in E1; slider direction and `lang` spans gone |
| A-S10 | Voices, Magnifier, UNC shares, Edge Extended Stable | §4.5 (voices gone; the rest kept; widened by C-S17) |
| B-S1, B-S2, B-S3 | axe fetched by `vendor-fetch`; injected by `page.evaluate`; = A-M2 | §2.3, §2.6 (now installed by registry version, C-M8), §4.5 |
| B-S4 | Superseded by A-M5 | — |
| B-S5 | E2 after the halted branch | E2 |
| B-S6 | The storage lint skips the protected ranges | N-2 |
| B-S7 | spec-check item 16; SPEC sections in place; licences in the README's last section | §7.1, §7.2 |
| B-S8 | The slow-engine probe in the offline file only | K14 |
| B-S9 | E14 weekly or on pause | E14 (rows now appended in place, C-S7) |
| B-S10 | Name variants and English islands | Gone with localisation |
| B-S11 | §8's state list and cross-check | §8 (the cross-check now against U10-13's bracketed run) |
| B-S12, B-S13 (budget half) | Fixed-condition guide checks and the French and Arabic guide budget | Gone with localisation |
| B-S13 (screenshot half) | Clipped guide screenshots under strict hiding | §4.6 |
| B-S14 | Independence defined; registry signatures; `vm.Script` parse check | §2.3, §2.4, B.1 (now with a stop rule, C-M7) |
| B-S15 | Headroom against the package bound | K16, §6 |
| B-S16 | The minimum-browser deny-list | B12-11, K13 (widened by C-S6) |
| B-S17 | Stop rules; every agent reports its reads | §10.2, §0 ("Not asked") |
| B-S18 | The smoke estimate; ledger figures; first-draft K36 | §6 (re-estimated, C-M5), §7.3; first-draft K36 moot (§0.2) |

### 13.4 What changed in the decisions

- **No decision added or removed; no recommendation changed** (all 21 remain (a)).
- **Refined within the recommended option:** K1 (headroom conditional on the ceiling), K5 (the export facts; the
  controls that clear storage), K7 (the probe reports `lang`, `title`, framing), K8 (every off-by-default A/AA rule;
  experimental results to R-A; install by registry version), K10 (marked a reasoned departure from the minimal option;
  dead-key hints; what (b) would change), K11 (a border, not a box-shadow), K13 (`subgrid` and `scrollbar-*`), K14
  (`role=status`, keyed, calibrated on a JIT-less boot), K16 (the end state), K18 (fog headings; rows appended in place),
  K19 (`#table-wrap`), K20 (the Save hint's place; the offline help's run and verify steps).

### 13.5 Residual risks the finaliser sees

- **Time.** The smoke grows by an estimated 25–45 minutes (about 300 axe scans); G3 measures it. If it is too slow for
  three acceptance runs, the error and fallback states could run at 1440 px only, but that is a change for R-A to agree
  and A36 to record, not a builder's choice.
- **Over-hashing.** The held-out-name scan (`sars|mpox|held`) also catches ordinary words such as "held"; those nodes are
  compared by hash only in U12-1, which still detects any change but not what changed. Acceptable for safety.
- **A moving tree.** Package 11 was still being edited during this review; every line number here is approximate, and
  builders re-locate by token on the accepted head (§1.6, §4.7).
- **The relayed conditions** await the orchestrator's confirmation at the plan commit (§9 step 0 (i)).
- **K13.** If R-P finds the pathogen tiles unusable without `subgrid`, the stated minimum rises to Chromium 117, which
  narrows the supported estate.
- **Experimental axe rules** are triaged by R-A rather than gated; this is a deliberate, recorded looseness.
- **The fragment's end state** permits up to 1,600,000 bytes when S11 is high, leaving at least 497,152 bytes for package
  13 rather than 537,152.
- **K7** depends on the session allowing one private test publish; otherwise (b) applies and the viewer's SRI goes
  unchecked until the user's republish.
