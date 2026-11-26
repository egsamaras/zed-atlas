# Zed Atlas: accessibility

Status: **final for package 12** (plan §4, §9 step 5). Builder A wrote it at step 4 (gate G3) and kept it current
through the G3 review's fix rounds; builder I completed it after the review's third round, which found no MUST or SHOULD
accessibility defect (R-A) and left the presentation items of §8 open. The final review (2026-10-22) then found one
failure, of 2.4.11 (focus going from the setup drawer or the help onto controls hidden under them), and smaller defects;
each was reproduced by a skeptic panel and fixed with a check that fails before the fix and passes after it (E29 to E33,
and additions to E5, E10, E23 and K20 below), and the third round's open items were fixed with them (§8). Results are those
of G3's last run (the tree committed as `7256ead`) with the final review's runs; the acceptance runs (plan §10.1) repeat
them: three on `0da78fd` (2026-10-22), each passing, with the node counts of §5 that differed given beside G3's.

**Package 14** (the UX package; SPEC A39) added states and controls and changed three of package 12's fixes. After its
gate G6 it also changed the page so that, on a phone-width view, a control that takes the focus no longer lies wholly
under the open end card or an open country sheet in the states measured (stage 7). What was tested for them, how, and
what was found is in section 10. Sections 1 to 9 are package 12's record, kept as written apart from four notes that
point to section 10.

**The claim, here and everywhere: tested against WCAG 2.2 AA** (ISO/IEC 40500:2025). It is not a certification and not
a statement of compliance. Every criterion of WCAG 2.2 Level A and AA has a result below, in both outbreak modes (zombie,
and pathogen mode with the COVID-19-like and H1N1-like presets), in both outputs (the artifact fragment, `dist/index.html`
with `dist/preview.html` around it, and the offline file, `dist/zed-atlas-offline.html`), in both colour themes. One
criterion is **partially supported** (1.4.13, for the map tooltip); one waiver applies (W1, §4); everything else is
supported or not applicable.

Package 11's SARS-like and mpox-like presets are never run, scanned, captured or shown in this work (plan K4): their
surfaces are hidden before every scan and screenshot and left out of every axe run, as is the guide's realism section
(`#g-real`, plan §4.6). Their results are inferred from the shared markup they use (the same preset cards, the same guide
list), and recorded as such.

## 1. How it was tested

- **axe-core 4.13.0** (`tools/smoke.mjs`, U12-4), injected from `node_modules` after its sha256 is checked against
  `vendor/manifest.json`, over the matrix {fragment preview, offline file} × {light, dark} × {1,440, 390 px}: 8 cells, each
  over the same state list in both modes (plan §4.5): zombie mode (the demo, setup, help, a country panel, the Table, fog
  of war, the guide, the end card, an exercise's desk, facilitator panel, brief and report), pathogen mode with the
  COVID-19-like preset (the main view, setup on the pathogen tab, a reached country's panel, the Table, fog, the guide,
  the end card, an exercise's desk, facilitator panel, brief and report), and in both modes the error and fallback states (a search with no
  match, an invalid scenario code, an invalid seed, the planner, the halt cover, the resume banner, the Save hint, and in
  the offline file the slow-engine notice). Plus `#z-damaged` on a truncated offline file in each theme, and a saved report
  opened from `file://`.
  - Configuration: `runOnly` tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa` and `best-practice` (one axe call
    per state; a rule's result does not depend on the rules run beside it, and the best-practice results are classified
    and reported apart from the WCAG ones); the context is the whole document less the guide's realism section and the
    held-out preset surfaces (plan §4.5), for every call, the one that lists the rules included. K4's screenshot guard also
    hides, by text, whatever names a held-out dataset or says "held" (the count-only scan) and the about-the-data note;
    each scan lifts that hiding again unless a held-out preset's own string shows there, since none of it is a preset
    surface and axe's output holds no page text (a selector that holds a held-out name is withheld as a hash). The note is
    asserted to have been judged by the colour-contrast rule in the scans' own context (the whole document, the same
    exclusions) in the help state of every cell, with no violation (G3 review; before, it was left out with no recorded
    reason). Every rule that carries a WCAG A or AA tag but is off by default is found at run time (the tagged rules a
    plain tag run leaves out) and enabled by name, and each is asserted to have run in every scan: `aria-roledescription`, `audio-caption`,
    `css-orientation-lock`, `label-content-name-mismatch`, `p-as-heading`, `table-fake-caption`, `target-size`,
    `td-has-header`.
  - **Every scroller at every scroll place** (G3 review): axe judges contrast and target size only for what is on screen,
    so one scan per state never reached most of the guide, the setup drawer or an exercise sheet (in the guide, none of
    its 401 text elements below its first screen). Each state's scrollers (the document, the guide, the setup drawer, the
    help, the Table's region, the exercise desk and sheets, a phone's country panel and end card, and any other element
    that scrolls) are moved through their height and width, 80% of their view at a time and their end included, and
    scanned at each place with the same rules; a node found only there joins the state's result. A target that fails
    `target-size` only at some place is checked again brought to the middle of its scroller: one that passes there was
    only half under a sticky head or foot at that place (counted in the check's detail, not reported).
  - Pass rule: no violation of a WCAG rule that is not experimental, at any impact, and no serious or critical
    best-practice violation, outside the waiver list (§4).
  - Output: rule ids, impacts, selectors and the reason keys of `incomplete` results; never markup or page text.
- **Checks axe cannot make** (U12-5 to U12-8): the keyboard (the single-key shortcuts switch and its key matcher, Esc on
  the tips, the hoverable story tip, focus never hidden at 390 px and at 320 × 256 through the page, the setup drawer and
  the guide; and going backwards (Shift+Tab) up through the Table from its last row at 1,440 × 900, 1,024 × 768, 720 × 450,
  390 × 844 and 320 × 256, and into the page's end on a phone while the transport is still in the flow); the Table as the
  map's equivalent, by tasks answered from the accessibility tree (CDP); forced colours
  (Windows contrast themes, emulated); WCAG 1.4.12's text-spacing overrides (no text clipped) at 1,440, 1,024 and 390 px,
  over U12-4's states including the halt cover, with the surfaces G0's re-audit found clipping checked by name wherever they show
  (`#ts-humans`, `#ts-fallen`, `#ts-zombies`, `#transport-status`, the leaderboard's names, `#cp-humans`, `#cp-hidden`);
  200% (720 × 450, 640 × 400) and 400% (320 × 256) zoom (no horizontal scroll of the page, nor of any scroller in it, a
  dialog's or a sheet's own included, but a data table's); reduced motion (no animation, no smooth scroll). The G3 review's
  own checks: the map's name on the day on screen wherever the run stops, the Regions rows' names against what they show,
  the fields' status lines (the seed's format as its description before any input; its error said once, in words, and
  marked on the field by its shape as well as its colour, under forced colours too; its "kept" message gone once the seed
  or the scenario is set from elsewhere; a refused code's line and field in step; the search's line under its field), the
  setup drawer's end on short screens, the tiles' row at one height through a run, the phone Table's first view at 360,
  375, 384, 390 and 412 px, the masthead's standfirst never moving the page when fog of war is switched, the offline help's
  heading and its verify commands kept whole, the strain card's gauges, the guide's text over gradients from its computed
  colours (E27), and every custom property that `src/app.js` sets being read by a rule; each failed on the tree before its
  fix and passes after it. Builder A also tabbed backwards (Shift+Tab) through the setup drawer, the guide, a phone's
  country sheet and the exercise report at 390 and 1,440 px: no stop was hidden under a sticky part. Those passes missed two
  backward cases that the G3 review's second round found (the Table's row headers under its sticky column heads; a phone
  page's last control under the transport that the scroll docks): both are fixed (E28, E8) and in U12-5 now. They also
  stopped at the drawer's end and never tabbed out of an open drawer or help: the final review did, and found the stops
  hidden under them (E29), now in U12-5 at 1,440 and 390 px in both outputs. The final review's other checks: the Table's
  order after a mouse click on a head or a row while the run plays, each country's stage in the Table against the map's
  colour (a U12-6 task), the scenario code's line (a second Load, a stale message), a search that finds a country, the
  skip link and the address, the sort arrow under forced colours, a long country name in the dispatch feed, a zombie
  exercise's leaderboard under the text-spacing overrides at 390 px, and the third round's items (the standfirst beside the
  widest day stamp, the phone Table's row headers and Measures head, the verify commands under the overrides).
- **The English-identity test** (U12-1) shows that the page's text and accessible names are package 11's except where a
  fix below changes them (its allow-list names each fix). The Table's cells are compared under the keys E5's row headers
  moved them to, so a changed or lost cell is a difference; only the new cells (Measures, the columns phones now show) are
  allowed, and only as additions (G3 review).
- **R-A's review** (the accessibility reviewer) against §2's table, the axe output, the accessibility tree (CDP) and the
  keyboard, with real key presses, in three rounds at G3: 11 findings in round 1 (4 MUST) and 4 in round 2 (2 MUST), each
  reproduced by a skeptic and then fixed with a check that fails before the fix and passes after it; round 3 found one
  COULD (§8) and re-ran its own checks on the final tree (axe at every scroll place in both outputs and modes, text
  spacing at 14 widths, reflow at 320 × 256 and 320 × 568, backward and forward focus passes in normal and forced
  colours, the map's name at every stop, the Table in an exercise, the weekly tables, reduced motion, live-region
  writes). **R-P's review** (presentation) in the same three rounds compared package 11's page with both outputs by
  pixel, at 320 × 256 to 1,440 px, both themes, zombie, COVID-19-like and H1N1-like: 7 findings in round 1 and 6 in
  round 2, fixed; round 3's 5 are open (§8).
- **The hand-off matrix** (§7) lists what headless Chrome on macOS cannot show, for testers on the target machines.

## 2. Results by criterion

"Fix" names the change of §3. Both modes behave the same unless a mode is named.

| SC | Level | Result | Fix and notes |
|---|---|---|---|
| 1.1.1 Non-text content | A | Supports | The map (`role=img`) is named for the day on screen (after scrubbing back, and wherever the run stops: a pause, a step, an exercise turn's end) and points to the Table (E5), whose Status cells name each country's stage on the map in the legend's words (E5, final review: before, every case stage read "Outbreak", so the map's main encoding could not be recovered from the Table); the timeline and the country chart, `aria-hidden`, have weekly tables for screen readers (E14) |
| 1.2.1–1.2.5 Media | A, AA | Not applicable | No audio or video |
| 1.3.1 Info and relationships | A | Supports | Table row headers (E5); the sorted column shown in order under its `aria-sort` (E5, final review: the order held while focus, a mouse's included, was anywhere in the table); the leaderboard's tabpanel (E6); CSS-generated texts (E16); the Regions rows' names hold the population and the days their chips show (E22) |
| 1.3.2 Meaningful sequence | A | Supports | |
| 1.3.3 Sensory characteristics | A | Supports | |
| 1.3.4 Orientation | AA | Supports | axe's `css-orientation-lock` run in every scan |
| 1.3.5 Identify input purpose | AA | Not applicable | No personal-data inputs |
| 1.4.1 Use of colour | A | Supports | Status chips carry words; the map's equivalent is the Table, which names each country's stage in words (E5); the sorted column's arrow keeps its shape under forced colours (E32); a field in error (the seed, the scenario code, the search) is marked by its shape (a 2 px border with a 6 px bar at its start) as well as its colour, which forced colours keep, and its line says so in words (E10) |
| 1.4.2 Audio control | A | Not applicable | |
| 1.4.3 Contrast (minimum) | AA | Supports | Light-theme tokens (E3, K11), the cleared chip's 4.82:1 on the guide's background included, and the guide's Pass pill (E27); the dark theme passed already. Scanned at every scroll place of every scroller (§1). Text over the map, gradients and the hazard tape is axe-`incomplete` (§5); the guide's text over its table frames' scroll shadows and its striped chips are measured from their computed colours (E27's check) |
| 1.4.4 Resize text | AA | Supports | By browser zoom (font sizes are px) |
| 1.4.5 Images of text | AA | Supports | |
| 1.4.10 Reflow | AA | Supports | No horizontal scroll at 320 × 256 in either output, both modes, of the page or of any scroller in it (U12-8): the setup drawer's fog line (E24) and the exercise's role tabs (E25) no longer scroll sideways; the Table and the report's and the guide's table frames scroll inside their own regions (data tables). U12-8's states are fixed ones, so the final review also looked at content: a long country name in the dispatch feed had scrolled it sideways at 720 × 450 (E31), and with the text-spacing overrides also applied at 320 px the offline help's verify commands had scrolled the help sideways (K20, final review); both fixed |
| 1.4.11 Non-text contrast | AA | Supports | `--edge` 52% in light: the text fields' and selects' borders, the exercise's inject fields (`#ex-i-kind`, `#ex-i-aud`, `#ex-i-lib`, `#ex-i-truth`, `#ex-i-text`) and paste box (`#ex-paste`) included, measured at 3.38:1 or more against the colour around them (2.99:1 before; dark 4.55:1 or more); a 1 px `--edge` border on slider and bar tracks (E3) |
| 1.4.12 Text spacing | AA | Supports | `#cp-humans` (E9), `#cp-hidden` (E18, pathogen mode), the tiles' sub-lines, the transport status and the leaderboard's names (E19), the masthead's standfirst (E23), zombie mode's leaderboard values (E30), a long name in the dispatch feed (E31) and the offline help's verify commands (K20) wrap under the overrides; U12-8 finds no clipped text at 1,440, 1,024 and 390 px, and (final review) no sideways scroll of a phone's page in a zombie exercise |
| 1.4.13 Content on hover or focus | AA | **Partially supports** | Esc dismisses the map tooltip and the timeline's tips (E2); the story tip can be hovered (E2b). The map tooltip follows the pointer, so it cannot be hovered; its content is also in the country panel and the Table (K17) |
| 2.1.1 Keyboard | A | Supports | The key matcher (E1) makes the shortcuts work on AZERTY and Arabic layouts; the report's scrolling tables take focus (E20) |
| 2.1.2 No keyboard trap | A | Supports | |
| 2.1.4 Character key shortcuts | A | Supports | The "Single-key shortcuts" switch in the help (E1); see §6 on Space |
| 2.2.1 Timing adjustable | A | Supports | |
| 2.2.2 Pause, stop, hide | A | Supports | |
| 2.3.1 Three flashes | A | Supports | |
| 2.4.1 Bypass blocks | A | Supports | Skip link; it moves focus to the simulation without writing over the address's scenario code (E33) |
| 2.4.2 Page titled | A | Supports | The offline file's own `<title>`; in the claude.ai viewer the host's title (K7's probe page was not published, so the viewer was not checked: plan K7's fallback) |
| 2.4.3 Focus order | A | Supports | |
| 2.4.4 Link purpose | A | Supports | |
| 2.4.5 Multiple ways | AA | Not applicable | One page |
| 2.4.6 Headings and labels | AA | Supports | |
| 2.4.7 Focus visible | AA | Supports | Under forced colours every focus ring is a Highlight outline, the two drawn as a box-shadow included (E4, U12-7) |
| 2.4.11 Focus not obscured (minimum) | AA | Supports | Scroll padding for the docked transport (measured) and the sticky heads and feet of the drawer, the phone sheets and the guide (E8, E21), and for the Table's sticky column heads (E28); on a phone, a control that took focus just before the transport docks is brought clear of it (E8); the setup drawer and the help close when keyboard focus leaves them (E29, final review: before, Tab past the drawer's last control or Shift+Tab past its first stopped on controls entirely under the drawer or the help, which Esc could not reveal in place; at 37ea7c0 this criterion was not met there); U12-5's Tab passes, forwards and backwards, out of the open drawer and help too; since package 14's stage 7 a phone's open end card closes when keyboard focus lands outside it (E29's test), and the open end card and an open country sheet give the page's end room, so that in the states measured no focused control lies wholly under either (U14-28, U14-29; section 10.4 says what remains); since acceptance the focus is no longer left outside the window or on the page's body when keyboard focus leaves New outbreak on a phone, by Tab or Shift+Tab or by Esc or × back to a sheet's quick start, after "/", after the futures buttons of the end card and of the "Was it luck?" panel, or on leaving the true map's strip on a phone (U14-28, U14-29; section 10.4), and from 1,100 px wide, outside an exercise and the reload cover (section 10.4 gives what is left in an exercise), a code link, opened fresh or reached by a change of the code on a loaded page, Back and Forward included, leaves no focused control outside the window unless the reader scrolls by a wheel or a finger's move meanwhile or, on a fresh link, scrolls, presses or types before the layout has settled: its scroll to Play and Ready's cue is skipped while another focused control stands in the view, and a focused control that is then not wholly in the view comes into it by the least scroll, with its focus ring (U14-31) |
| 2.5.1 Pointer gestures | A | Supports | |
| 2.5.2 Pointer cancellation | A | Supports | |
| 2.5.3 Label in name | A | Supports | "How it works" / "Guide" and the continent buttons (E7; since package 14 the one name "How it works" at every width, section 10); the Regions rows' names start with the region's name and hold every figure the row shows, in order (E22: pathogen mode's names had dropped the population, and the fog's rows in both modes the population and the chips' days). axe's experimental `label-content-name-mismatch` flags names that word figures in full (§5) |
| 2.5.4 Motion actuation | A | Not applicable | |
| 2.5.7 Dragging movements | AA | Supports | The scrubber sets the day on press and by keys |
| 2.5.8 Target size (minimum) | AA | Supports | Waiver W1 for the story markers (§4); the map's small countries pass by the Equivalent exception (the Table and the search reach every country; axe does not test SVG paths); the setup drawer's Start stands on a cover (E21); the Table's sort buttons are 24 px tall (E26); scanned at every scroll place (§1) |
| 3.1.1 Language of page | A | Supports | The offline file's `<html lang="en">`; in the viewer the host's (not checked in the viewer: K7's fallback) |
| 3.1.2 Language of parts | AA | Not applicable | English only |
| 3.2.1, 3.2.2 On focus, on input | A | Supports | |
| 3.2.3 Consistent navigation | AA | Not applicable | One page |
| 3.2.4 Consistent identification | AA | Supports | |
| 3.2.6 Consistent help | A | Supports | |
| 3.3.1 Error identification | A | Supports | Visible status lines that say the error in words: "No country matches." for the search, "That scenario code is not valid." and "That seed is not valid: use 1 to 7 letters or digits." (E10) |
| 3.3.2 Labels or instructions | A | Supports | The seed's format is stated before anything is typed, as the field's visible description in the drawer's help look; its status line's "kept" message goes as soon as the seed or the scenario is set from elsewhere, so the description never names a seed the field does not hold; the scenario code's "Scenario loaded" and "Copied." go when the code changes or the drawer is opened again (E10) |
| 3.3.3 Error suggestion | AA | Supports | (E10) |
| 3.3.4 Error prevention | AA | Not applicable | |
| 3.3.7 Redundant entry | A | Supports | |
| 3.3.8 Accessible authentication | AA | Not applicable | |
| 4.1.2 Name, role, value | A | Supports | The leaderboard's tabpanel (E6), the page behind the guide inert (E11), the phone sheets as dialogs (E12), the Table's selected row as `aria-current` (E5) |
| 4.1.3 Status messages | AA | Supports | The scenario code's Copy says its outcome in `#code-status` (E10); a field's line is written when its message changes, not on every keystroke, and again on a deliberate repeat (a second Load of the same code, final review) (E10); a search that finds a country says which one it opened (E10, final review); the Save hint through `#ex-status` (K20) |

Beyond AA, recorded and not gated: reduced motion (the stylesheet's reduced-motion block and `reduced()`; U12-8 finds no
animation and no smooth scroll after the fixes); forced colours (E4); about 28 dispatch tab stops between the sliders and
the leaderboard (a roving focus is for a later package); px font sizes ignore the browser's text-size setting (zoom works).

## 3. The fixes (package 12)

| Fix | Criteria | What changed |
|---|---|---|
| E1 | 2.1.4, 2.1.1 | "Single-key shortcuts" switch (a checkbox with `role="switch"`) in the help, on by default, stored as `zed.shortcuts` (`zed-offline-12.shortcuts` in the offline file). Off, the character keys do nothing (letters, digits, ".", "/", "?", G closing the guide), in an exercise too, where they are neither blocked nor announced; the title hints lose "(G)", "(?)", "(F)" and the theme button's "(T)", and the help marks those keys "Off" (U12-5 checks every title on the page). Esc, Space and the arrows keep working. The key matcher (K10): `e.key` as before when it is ASCII; the digits 1 to 3 also by their physical keys without Shift (AZERTY); a key that types a non-ASCII character by its physical key (Arabic layouts; "." and "/" and "?" on the US Period and Slash keys); no QWERTY key reads differently. The help says its key caps are a US layout's |
| E2 | 1.4.13 | Esc dismisses the map tooltip (it stays away until the pointer leaves that country) and the story or order tip, after package 10's halted branch; a halt hides both tips |
| E2b | 1.4.13 | The story tip takes the pointer and stays while the pointer is on its marker or on the tip, closing 300 ms after it left both |
| E3 | 1.4.3, 1.4.11 | Light `--zombie-text` #b8340d; `--cleared-text` (light #006e56, 4.82:1 on the chip's tint over the guide's `--bg` and 5.10:1 over `--surface`; dark the dark `--cleared`) for the cleared chip (G3 review: #00745a gave 4.45:1 on the guide's); light `--edge` 52% (dark 48% as before); placeholders in `--ink-2`; a 1 px `--edge` border on the range, strain-card and behaviour-meter tracks in both themes; the strain card's gauge ticks at 25, 50 and 75% only (its repeating fourth gap had shown as a stripe inside the new border) |
| E4 | 2.4.7, 1.4.11 (forced colours) | `@media (forced-colors: active)`: Highlight outlines on pressed, selected, checked and current states and on every focus ring; the map, its key and the charts keep their colours; the sliders keep a CanvasText track and a Highlight thumb |
| E5 | 1.1.1, 1.3.1, 4.1.2 | The Table: row headers, a Measures column (public orders in every view; "Denying" and "Undetected" with fog off), every column on phones inside `#table-wrap`, a focusable region named "Countries", the rows' order held while keyboard focus is on a row (final review: not while a column head has focus, nor after a mouse click or a tap, which had left the sorted column out of order under its `aria-sort` while the run played), the selected row `aria-current`, and (final review) each country's stage on the map in the legend's words after its status chip ("Outbreak Spreading"; on a phone on a line of its own under the chip); on phones Measures keeps to one line, and the row headers are as wide as the view leaves beside the next two columns (measured, at most 8.5em, pathogen mode 7.35em, which keeps "Turkmenistan" whole; the cells and the Measures head keep 6 px at each side under 380 px), so the first view holds the first three columns whole at 360, 375, 384, 390 and 412 px in both modes and both outputs, as package 11's did where it could (G3 review round 2: a fixed width had cut the third column under 390 px in pathogen mode and under 375 px in zombie mode); where even the narrowest row header leaves the third column's head cut (zombie mode's fog heads, wider than a phone's view before package 12 too), the row header stays at its narrowest, so that column's figures come back into the first view where package 11 showed them (final review, P-3-2: whole at 412 px with only the head's sort arrow past the view, in part at 375–390 px; at 320 px in zombie mode without fog, whole); the map's name names the day on screen (refreshed at a pause, a step and an exercise turn's end as well as on scrubbing) and points to the Table |
| E6 | 1.3.1, 4.1.2 | The leaderboard's `role="tabpanel"` on a wrapper, `#board-list` a list again |
| E7 | 2.5.3 | The guide button's name is its visible text ("How it works", "Guide" under 480 px; since package 14 "How it works" at every width, section 10); the continent buttons are "N. America (North America)" and "S. America (South America)" |
| E8 | 2.4.11 | The page's scroll padding by the docked transport's measured height (`--transport-h`); the guide's and a phone sheet's sticky heads pad their scrollers. On a phone, focus that reaches the page's end while the transport is still in the flow (Shift+Tab from the page's first stop wraps there; entering the page backwards from the browser's toolbar does the same) scrolls the page before the transport docks: a control that took focus within the last 0.6 s and is under the transport once it docks is brought clear of it, by the end padding the dock adds (G3 review round 2; before, `#odds-run` was left under it at 390 × 844 and 320 × 256) |
| E9 | 1.4.12 | `#cp-humans` wraps instead of an ellipsis |
| E10 | 3.3.1, 3.3.2, 3.3.3, 4.1.3 | Visible `role=status` lines: "No country matches." for the search, starting under its field at every width; the scenario code's refusal and its Copy's outcome ("Copied." or "Selected: press Ctrl+C or ⌘C") in `#code-status`, now visible, a Copy on a refused code saying both and the refusal going when the field is valid again; the seed's "A seed is 1 to 7 letters or digits." before anything is typed, as the field's visible description in the drawer's help look (`#seed-rule`); its status line (`#seed-status`) has words only for a message: "That seed is not valid: use 1 to 7 letters or digits." while the value is not (error style), gone when it is valid again, and on leaving the field that the previous seed was kept, a message that goes as soon as the seed or the scenario is set from anywhere else (a code loaded, the drawer reopened, a preset, a setting, New seed); a line is written when its message changes (said once), or again on a deliberate repeat (Load, Copy, Enter in the search; final review: a second Load of the same code had not been said again); the scenario code's message about a code ("Scenario loaded", "Copied.") goes when the code changes (New seed, a preset, a setting) or the drawer is opened again (final review: since `#code-status` became visible it had kept naming a scenario the form no longer held); a search that finds a country says "Showing France." (final review: Enter had been silent); an `[aria-invalid="true"]` style that marks the field by its shape as well as its colour (a 2 px border with a 6 px bar at its start, hovered and focused too), which forced colours keep (G3 review round 2: the seed's error had been its colour alone, and nothing under forced colours) |
| E11 | 4.1.2 | One `setInert(except)` helper: the page behind the open guide is inert (and `aria-hidden`), as behind package 10's halt cover |
| E12 | 4.1.2 | On phones the country panel and the end card (bottom sheets) are `role="dialog"`, named by their headings |
| E13 | 1.3.1 | The demo banner inside a region named "Demo notice" (shown only with the banner) |
| E14 | 1.1.1 | Visually hidden weekly tables after the timeline and the country chart: the chart's own labels and figures, appended in place while playing, the last day added on pause. In fog the timeline's table holds the official lines (humans reported, zombies or active cases reported, cases reported) and the country's its reported cases alone: a country's past reported active count can be the very report its government ordered martial law on, which package 9 keeps out of the page's text in fog (U6-9's leak scan), and the chart's humans line is derived, not reported |
| E15 | 2.1.1 | The guide's table frames (`gTable`) take focus as regions named by their caption; a frame without one is named after its section's heading when the guide is built, numbered when the section has more than one ("The diseases: table 2"), so no two share a name. The change is in the shared helper and the guide's builder, never in the realism section (whose frames keep the helper's "Table"; it is never scanned) |
| E16 | 1.3.1 (F87) | The "Demo" stamp and the phone's "Live" label are DOM text. The odds bar's empty-state words stay CSS-generated (test/terms.test.mjs, frozen, holds them in the stylesheet) inside an `aria-hidden` bar; the same words are also in the page as visually hidden text (`#odds-ph`), so assistive technology and a page without its styles have them |
| E17 | — | Not applied: K7's fallback keeps the fragment's CDN tags as they are (no SRI) |
| E18 | 1.4.12 | `#cp-hidden` (pathogen mode) wraps, as E9 (found by G0's re-audit; package 11's) |
| E19 | 1.4.12 | The tiles' sub-lines at 1,100 px and wider, the transport status and the leaderboard's names wrap (found by G0's re-audit); at 1,100–1,439 px, where a long sub-line (the zombie demo's "Countries fallen") wraps at the page's own spacing too, the sub-lines keep two lines' room, as under 1,100 px, so the tiles' row keeps one height (111 px there) and nothing below it moves mid-run (G3 review) |
| E20 | 2.1.1 | An exercise report's table sections, which scroll sideways on a phone, take focus as regions named by their headings (found by axe at G3; package 10's) |
| E21 | 2.5.8, 2.4.11 | The setup drawer's sticky Start stands on a cover of the drawer's colour over the strip between the stuck button and the drawer's foot, so a control scrolled under it is hidden and cannot be pressed through that strip (found by axe at G3). The cover is exactly the drawer's own bottom padding (package 11's), so at the form's end it covers nothing and Start keeps package 11's place in the flow (G3 review: a taller cover with a taller padding had lifted Start over the sticky head at 320 × 256 and 480 × 270, hiding the title and Close) |
| E22 | 2.5.3, 1.3.1 | A Regions row's name keeps what the row shows: pathogen mode's names add the population after the region's name (in `src/app.js`; `ZTerms`' `rg.aria` unedited), and the fog's rows in both modes add the population and each chip's day (G3 review; package 11's in pathogen mode) |
| E23 | 1.4.12 | The masthead's standfirst wraps instead of an ellipsis (at 1,000–1,240 px under the overrides it had lost its end) (G3 review). At the page's own spacing zombie mode's standfirst keeps to one line, as package 11's did: where the brand row cannot hold it beside a stamp it is dropped, as under 1,000 px, so switching fog of war or an exercise's week never changes the row's height and moves the page: beside the fog's stamp under 1,240 px, the demo's under 1,080 px and an exercise's under 1,300 px (measured: one line from 1,220, 1,065 and 1,290 px), and in zombie mode under 1,050 px whatever the stamps (final review, P-3-1: in a zombie run with fog of war off at 1,000–1,040 px it had wrapped whenever the day stamp was wide, "Day 184 · September", so the map moved 6 px as the months changed; one line from 1,052 px beside the widest stamp, "Day 730 · September", in both outputs). Where it shows it still wraps under the overrides (G3 review round 2: wrapping beside the fog's stamp, it had moved the map down by up to 36 px at each fog toggle) |
| E24 | 1.4.10 | The setup drawer's fog-of-war line is as wide as its row less its indent (it was 28 px wider, so the drawer scrolled sideways at 320 and 390 px) (G3 review) |
| E25 | 1.4.10 | The exercise desk's role tabs wrap at every width (package 10 scrolled them sideways under 700 px, two of them off the strip at 320 px) (G3 review) |
| E26 | 2.5.8 | The Table's sort buttons are 24 px tall at 700 px and wider, their cells' padding as much less, so the head looks as before: at 15.9 px, the "Country" button met the row headers' links scrolling under the sticky head (found by the scroll-place scans, G3 review; earlier packages') |
| E27 | 1.4.3 | The guide's "Pass" status pill (`.g-status--pass`, 10 px) takes `--cleared-text`, as the cleared chip does (E3): `--cleared` was 4.44:1 on the guide's `--bg` in the light theme (now 5.64:1; dark unchanged, 5.55:1). axe had left it `incomplete` (the table frame's scroll shadows are a gradient), so the smoke now measures the guide's table cells, status pills and chips from their computed colours, in both modes and themes; the closest to its threshold is the striped "Collapsed" chip, 4.54:1 light and 4.78:1 dark (G3 review; package 5's pill). The same rule styles the realism section's pills, changed by the stylesheet only (plan §4.6) |
| E29 | 2.4.11 | The setup drawer and the help, non-modal layers fixed over the page, close when keyboard focus moves to an element outside them (Tab past the last control, Shift+Tab past the first, or back in from the browser's own controls), focus staying where it went; the page's own focus moves leave them open, and so did a pointer's focus (a click beside the drawer) until package 14, where a click or tap beside them lands on a cover and closes them (section 10); since package 14's stage 7 the same test also closes a phone's open end card (section 10.4) (final review: at 1,440 × 900 Tab past Start stopped on the masthead's buttons, the response sliders and the dispatches under the drawer, and Shift+Tab from the help on `#odds-run` under it; 390 × 844 likewise) |
| E30 | 1.4.12 | Zombie mode's leaderboard values wrap inside their column, as pathogen mode's do, so under the overrides at 390 px "<0.00001% cases" no longer runs past the board and scrolls the page sideways (which also widened the docked transport past the view); at the page's own spacing every value keeps to one line (final review) |
| E31 | 1.4.10, 1.4.12 | A grouped dispatch's article and country name ("the Democratic Republic of the Congo") are one box that moves to the next line as a unit and wraps inside only when it is wider than a line, so it never scrolls the feed sideways (final review: at 720 × 450 with the Table open, and at 1,440 px under the overrides) |
| E32 | 1.4.1 (forced colours) | The sorted column's arrow, drawn with borders, keeps its transparent sides under forced colours (`forced-color-adjust: none` on it), so ascending and descending still differ in a contrast theme (final review) |
| E33 | 2.4.1 | The skip link moves focus to the simulation (`#main`, focusable for that move only; its focus ring shows where focus went) without writing "#main" over the address's scenario code, so a reload still opens the visitor's run (final review; the skip link predates package 12) |
| E28 | 2.4.11 | The Table's sticky column heads pad its region's scroller (`#table-wrap`, measured, as the guide's head pads the guide), so a row header that takes focus going backwards (Shift+Tab) is scrolled clear of them; before, the browser brought each to the region's top edge, under the heads: of 201 stops, 21 hidden at 1,440 × 900 and at 1,024 × 768, 36 and 28 at 720 × 450 (zombie, COVID-19-like), and in R-A's count 32 at 390 × 844 and 71 at 320 × 256 (found by R-A, G3 review round 2) |

## 4. Waivers

- **W1, `target-size` on the timeline's story markers** (18 × 22 px at 1,440 px and 18 × 20 px at 390 px; their centres from about 18 px apart, measured at the final review): WCAG 2.5.8's Equivalent exception. The
  scrubber and its keys reach every day; each marker's story is also in the dispatches. No other waiver. R-A agreed with
  W1 (G3 review rounds 1 and 2); it covered 272 nodes in G3's last run, all on the story markers.
- **Not waivers, but exceptions WCAG itself makes:** the map's small country paths under 2.5.8's Equivalent exception
  (the Table's rows and the country search reach every country; axe does not test SVG paths), and the Table and the
  report's and guide's table frames scrolling sideways under 1.4.10's exception for data tables.

## 5. axe's `incomplete` results and experimental-rule violations, and their resolution

Counted per rule id and reason key in every cell (the smoke's U12-4 details). `P12_AXE_OUT` writes the record of every cell
(rule ids, reason keys, counts, selectors and element families only, never markup or page text). The table gives every
rule, reason and element family of the final gate run after the G3 review's second round (8 cells, 37 or 39 states each, both
themes, every scroller at every scroll place; node counts summed over the cells), with its resolution. Builder A proposed
each; R-A agreed with every one (G3 review round 2) and found the same families, and no other, on the final tree (round
3). None is silently ignored. Since the scans reach every scroll place, most contrast results that axe leaves `incomplete` were checked
again: in a development run of the fragment's four cells that also recorded axe's colour-contrast passes per node, and by
two probes of builder A's (a node brought to the middle of its scroller and checked alone; E27's computed-colour check).

| Rule (reason) | Where (nodes, all cells) | Resolution |
|---|---|---|
| `color-contrast` (`elmPartiallyObscured`) | 17,270 (acceptance: 17,218 in each run) in 148 element families: the text of each scroller at the scroll places where it sits partly under a sticky part or at the scroller's edge: the Table's cells, row-header links, chips and Measures under its sticky head (`#country-table`); the guide's sections under its sticky head (`#g-rules`, `#g-official`, `#g-data`, `#guide-regions`, `#g-what`, `#g-day`, `#g-strains`, `#g-people`, `#g-unreal`, the index); the exercise report's and brief's text under the sheet's head (`#ex-sheet-body`, `#ex-brief`); the setup drawer's sliders, legends and lines under its head or the cover of its Start button (`#strain-sliders`, `#pg-sliders`, `#pg-setup`, `#pg-orders`, `#outbreak-group`, `#preset-group`, `#setup`); the help; the end card; the country panel's Regions rows and lines; the exercise desk's tabs and lines; and the leaderboard's values (`span.val`) | Where the box is covered at one scroll place, not the text's contrast. In the development run, 8,424 of these 8,580 nodes passed colour contrast at another scroll place. The 156 others are the leaderboard's values (88: a bar overlaps the box, not the text; G0's composited probe) and guide and report text that every scroll place met at an edge: brought to the middle of its scroller and checked alone, each passes (the guide and the report, both modes, both themes, 1,440 and 390 px). The texts are tokens on `--surface` or `--bg`, measured by G0's probe. Supports |
| `color-contrast` (`pseudoContent`) | 11,146 (acceptance: 10,734, 10,692 and 10,734): the dispatch feed (`time.stamp`, `.dispatch-text`, its country links, `.nw`), the legend's rows, heads, toggle and "No data" entry, the dispatches' heading `#disp-title`, the patient-zero label on the map (`text` in `#map`), the map's callout `#callout`, one guide figure (`.gv` in `#g-day`) | axe stops where a `::before` or `::after` mark (a square, swatch, dot or rule) sits on the text's box. The text and its backdrop are tokens (`--ink`, `--ink-2` on `--surface` or `--bg`), measured by G0's composited probe in both themes and both modes: pass (E3 fixed the light failures). The map's label has a 2.5 px `--surface` halo (`paint-order: stroke`); the callout is `--ink` on `--glass` (90% `--surface`), at least 13.8:1 light and 12.3:1 dark over any backdrop. Supports |
| `color-contrast` (`bgOverlap`) | 6,330 (acceptance: 6,330, 6,328 and 6,332): text in `#timeline-svg` (4,958); the continent buttons in `#region-chips` and the map tools (`#country-search`, its label, `#btn-metric`, `#btn-table`, `#btn-fog`); at single scroll places, a guide line (`strong` in `#guide-regions`) and a leaderboard row's name and value | The timeline's labels carry a 3 px `--surface` halo over the bands; the chart is `aria-hidden`, its figures in E14's table and the scrubber's value text. The map tools sit below the map, each on its own opaque `--surface` (17.3:1 light, 16.2:1 dark; the search's label `--ink-2` on `--bg`, 6.8:1 and 9.2:1); axe meets an overlay over them in the states that open one (the setup drawer, the help, a phone's sheet). Those passed at another scroll place. Supports |
| `color-contrast` (`shortTextContent`) | 3,699 (acceptance: 3,701, 3,700 and 3,702): the Table's one- and two-character cells (`td` in `#country-table`, 2,954); the axis text of `#timeline-svg` and `#cp-chart`; the demo banner's "×"; single figures in the guide (`span.gv`, `span.g-unit`, `span.zr` in `#g-strains`, `#g-rules`, `#g-official`, `#guide-regions`), the brief (`span.ex-v`), the report's cells (`th`, `td` in `#ex-sheet-body`) a Regions row (`span.rg-meta`) and a leaderboard rank | axe does not judge a text of one or two characters. In the development run, 1,596 of these 1,844 nodes passed at another scroll place; the rest are chart text (`aria-hidden` charts with E14's tables and a `--surface` halo), the "×" (white on `--ink`) and the guide's figures in its strain table, which E27's check measures (11.6:1 or more light). Supports |
| `color-contrast` (`bgGradient`) | 2,412: the guide's table cells, figures, units and status pills over the scroll shadows of their frames (`th`, `td`, `span.gv`, `span.g-unit`, `span.g-status` in `#g-strains`, `#g-people`, `#guide-regions`) and its striped chips (`span.chip` in `#g-rules`); the demo banner's text; the selects of the setup, the planner and the exercise desk (`#pz-select`, `#setup-region`, `#month-select`, `#ex-pl-home`, `#ex-f-kind`, `#ex-f-conf`, `#ex-f-value`, `#ex-weeks`) | The guide's: E27's check measures them from their computed colours in both modes and themes (each text over its own background down to the first opaque one; a striped chip over each of its stripes): all meet 4.5:1, the lowest the striped "Collapsed" chip, 4.54:1 light and 4.78:1 dark; the Pass pill was 4.44:1 before E27. A frame's scroll shadow (10 px, 16% ink in light, 55% black in dark) shows only at an edge that has more to show; text under it comes clear by scrolling. The banner's hazard tape is a 30 px gradient strip at its left edge; the text sits on `--ink` (white on ink, over 15:1). A select's gradient is its arrow; its text is `--ink` on `--surface`. Supports |
| `color-contrast` (`elmPartiallyObscuring`) | 72: `#transport-status`, `#ex-halt-text`, `#ex-sheet-stamp`, paragraphs of the exercise report | The text's box overlaps a neighbour's; tokens on `--surface` or `--bg`. The report's paragraphs pass when brought to the middle of the sheet. Supports |
| `color-contrast` (no reason given) | 14: header cells of the guide's strain table (`th` in `#g-strains`) and headings of the exercise report (`h3` in `#ex-sheet-body`), at single scroll places | Elsewhere the report's headings pass (also when brought to the middle of the sheet), and the strain table's headers are `bgGradient`, measured by E27's check. Supports |
| `color-contrast` (`equalRatio`) | 192: `#odds-num`, the empty state's outlined "10" | Inside `aria-hidden` `#odds-figure`: a decorative placeholder drawn as a 1.2 px `--ink-2` outline (`-webkit-text-stroke`) on a transparent fill; the words beside it say the same. Not applicable (decorative) |
| `color-contrast` (`imgNode`, `nonBmp`) | 120: the axis text of `#cp-chart`; the arrow key caps in the help (`kbd`) | Chart text is in an `aria-hidden` chart with a table equivalent (E14) and a `--surface` halo; the key caps' arrows are `--ink` on `--surface`. Supports |
| `label-content-name-mismatch` (incomplete) | 540: `#btn-help` ("?"), the close buttons ("×": `#demo-dismiss`, `#setup-close`, `#cp-close`, `#ec-close`, `#guide-close`, `#ex-sheet-close`) | A symbol is not a text label (2.5.3 applies to text); their names say what they do. Not applicable |
| `target-size` (incomplete; and violations waived as W1) | 258 incomplete and 272 waived: the timeline's story markers only. (A target that fails only at a scroll place where it is half under a sticky head or foot, and passes brought to the middle of its scroller, is counted in the check's detail, not reported: 30 to 35 per cell) | W1 (§4) |
| `label-content-name-mismatch` (experimental, violation) | 1,530 (acceptance: 1,530, 1,528 and 1,531): the leaderboard's rows (`button.board-row`, "1. Brazil: <1% of humans lost" for "1 Brazil <1%") and the country panel's Regions rows (`button.rg-row`) | The name starts with the visible label (the rank and country; the region's name) and holds every figure the row shows in its order, with punctuation, the figure's meaning in words and a chip's "D12" as "day 12"; WCAG 2.5.3's Understanding treats punctuation as insignificant and allows added words. G0 judged these pass, but pathogen mode's Regions rows, and the fog's rows in both modes, had dropped the population (and the fog's rows the chips' days): E22 restored them (G3 review), and the smoke's E22 check compares every row's name with what it shows, in both modes, fog off and on. Supports |
| `p-as-heading` (experimental, violation) | 56: `#ex-desk-week` (the exercise desk's week and day line, under its `h2`) and `.ex-card-title` (the exercise's title as the value of the brief's first card, under the card's own heading) | Neither is a heading: a status line and a value set large. Supports (package 10's markup, unchanged) |
| best practice, moderate: `landmark-no-duplicate-banner`, `landmark-unique` | 352: `header#masthead` beside the `<header>` of the guide's and the exercise sheet's frames (earlier packages); during G3, also E15's untitled guide tables, which shared the helper's name "Table" (and, in pathogen mode, two in one section): each is now named after its section's heading and numbered when its section has more than one ("The diseases: table 1") | Not gated (moderate). The headers are recorded for a later package |
| best practice, moderate: `region`, `landmark-one-main`, `page-has-heading-one` | 33: the resume banner's text (`#ex-resume`); the saved report's sections; the damaged-file notice (no `main`, no `h1`) | Not gated (moderate). Recorded for a later package |

In one earlier development run (not G3's) `css-orientation-lock` came back incomplete once: axe could not read the Google
Fonts stylesheet, which is cross-origin. The page's own stylesheet has no orientation lock (G0), and that stylesheet holds
only `@font-face` rules. Supports.

## 6. Notes

- **Space under 2.1.4.** Space plays and pauses while the switch is off. It is treated as a non-character key (it types no
  printable character that names a command, and it is the standard play/pause key of media players); some auditors count
  it as a character key. R-A agreed (G3 review rounds 1 to 3: it is not a letter, punctuation, number or symbol
  character). The arrow keys and Esc also keep working; in an exercise, `exKey` neither blocks nor announces a switched-off
  key.
- **The map tooltip (1.4.13, partially supports).** It follows the pointer, so it cannot be hovered; Esc dismisses it and
  it stays dismissed until the pointer leaves the country; its content is also in the country panel and the Table.
- **The held-out presets** (K4): never scanned or shown; their option cards share the scanned presets' markup.
- **The offline file's help** (K20): its own section shows its heading, "This offline file", styled as "About the data", so
  its run and verify steps never read as part of the data list (G3 review; before, the heading was visually hidden). Its
  verify commands break only at their spaces: each cmdlet, option and the file name is kept whole (they broke after their
  hyphens, "certutil -" then "hashfile"), set at 11 px under 360 px so the file name and its full stop fit the column at 320
  px; no non-breaking hyphen, so a copied command still runs (G3 review round 2). Each token is one box that moves whole to
  the next line and breaks inside only when it is wider than the column, so under the text-spacing overrides at 320 px the
  file name wraps instead of scrolling the help sideways (final review, A-3-1 and P-3-4).
- **Pre-package checks whose expected value changed** (plan §10.2's E-fix rule, each name unchanged): the smoke's
  `[fog] U6-4` (E5: the Table's columns gain Measures) and `test/build.test.mjs`'s U-1 (E7: `#btn-guide` loses its
  `aria-label`). Every other pre-package test and smoke check passes unchanged, under its package-11 name.
- **The English-identity allow-list** (`test/fixtures/en-identity.json`) names each fix whose text differs from package
  11's. R-A asked for the E5 entry to be narrowed (round 1), confirmed the narrowed entries and E22's (round 2), and
  reviewed all 17 entries, E10's widened one (`#seed-rule`) included, without a finding (round 3). The final review added an
  18th, E5's stage word in the Status cell, added only, as its own fix's entry (plan §10.2).
- **The door left open for later languages** (plan §5.2; Claude's design choices, for the user's review): new text on
  exercise surfaces is a `ZExercise` key (U10-13 passes, and R-A found no new unkeyed exercise text); mode-dependent text
  reuses `ZTerms` keys (no key was added to `src/terms.js`); new CSS uses logical properties where practical (guidance
  only; SPEC A36 records the count of new physical-direction properties, as information, gating nothing).
- **Known limits.** Headless Chrome on macOS only; no screen reader was run; Edge was not tested (§7, §9).

## 7. Hand-off matrix (not tested here; for the user's testers)

Not an acceptance gate: what headless Chrome on macOS cannot show, for testers on the target machines (also in
`docs/offline.md` §8).

| Area | What to try |
|---|---|
| Platforms | Windows 10 and 11; Edge Stable and Edge Extended Stable (Chromium 111 or later) and Chrome |
| Screen readers | NVDA, JAWS and Narrator: the Table as the map's equivalent, the weekly tables, the status lines, the exercise desk and sheets |
| Speech input | Windows Voice Access or Dragon: 2.1.4 with the single-key shortcuts on and off; 2.5.3's speakable names ("How it works", "N. America") |
| Vision | A Windows contrast theme (forced colours); 200% and 400% zoom; Windows Magnifier at 200–400% over the map tooltip and the story tip (1.4.13) |
| Keyboards | AZERTY and Arabic layouts (the key matcher, E1) |
| Policies | Edge's enhanced security mode; `DownloadRestrictions` 1, 3 and 4 (1 and 4 for the saved `.html` report); session-only cookies and `DefaultCookiesSetting` 2 |
| Distribution | The offline file opened from a SharePoint download and from a UNC network share |
| Languages | Edge's built-in page translation (the likely stopgap for other languages; it needs the cloud and is often disabled by policy) |

## 8. Items from the G3 review's third round (fixed in the final review)

Found on the G3 tree and verified by the reviewers; none is a WCAG failure at the criteria's own test conditions. The final
review fixed each, with a check that fails on `37ea7c0` and passes after the fix (SPEC A36): A-3-1 and P-3-4 as suggested
(`max-inline-size` for `max-width`); P-3-1 under 1,050 px; P-3-2 by keeping the narrowest row header (under zombie mode's fog
heads the third column still runs past the first view, as package 11's did: by its head's sort arrow at 412 px, by part of
each figure at 375–390 px); P-3-3 as suggested;
P-3-5's comments brought in line. The table keeps what each was.

| Id | Severity | What | Suggested fix |
|---|---|---|---|
| A-3-1 (R-A) | COULD | 1.4.12 with 1.4.10 at 400% zoom: round 2's fix keeps the offline help's verify commands whole (`.nw`, `white-space: nowrap`), so under the text-spacing overrides `zed-atlas-offline.html` runs past its column (4 px at 1,440, 6 px at 360, 22 px at 320 px) and at 320 px `#help` scrolls sideways (scroll width 292 against 286); the full stop drops to a line of its own. WCAG's own 1.4.12 test does not require 320 px; it contradicts 1.4.10's row only for a user who zooms 400% with spacing overrides | `#help-offline code .nw { display: inline-block; max-width: 100%; white-space: normal }` in place of `nowrap` (tried in memory: whole at the page's own spacing, breaking at a hyphen only under the overrides; a copied command still runs) |
| P-3-1 (R-P) | SHOULD | E23: in a zombie run with fog of war off at 1,000–1,040 px, the masthead's standfirst wraps when the day stamp is wide, so the map jumps 6 px as the months change (9 jumps a run at 1,000 px, 4 at 1,024 and 1,040 px; the offline file 4 at 1,000 and 1,024 px); package 11's never moved. The smoke's E23 check measures day 40 only | Drop the standfirst in zombie mode under about 1,050 px at the page's own spacing, checked with the widest stamp ("Day 730 · September") in both outputs |
| P-3-2 (R-P) | SHOULD | E5 on phones: where the fitted row header still leaves the third column's head cut, the fitter removes `--th-fit` and the full stylesheet width returns, so that column's figures leave the first view where package 11 showed them: zombie mode with fog of war at 412 px (none readable; package 11's whole) and at 375 and 390 px, zombie mode at 320 px (cut 47 px; package 11 18), pathogen mode at 320 and 344 px (62 and 38 px; package 11 50 and 26). WCAG 1.4.10 is met (data tables) | Keep the narrowest row header in the fallback, or fit against the third column's figures rather than its head; add zombie fog of war and 320 px to the smoke's E5 check |
| P-3-3 (R-P) | COULD | (a) Pathogen mode's row header (7.25em, 94 px) is 1 px narrower than "Turkmenistan", which breaks as "Turkmenista / n" at 390–699 px (row 63 px tall instead of 44); (b) under 380 px the Measures head keeps 8 px of padding while its cells take 6, so it sits 2 px off them | (a) 7.35em, re-checking the 360–390 px fit; (b) add `th.measures` to the 379 px rule |
| P-3-4 (R-P) | COULD | The same overflow as A-3-1, seen from the presentation side: both commands read "zed-atlas-offline.ht" at the popover's edge until it is scrolled sideways | As A-3-1 |
| P-3-5 (R-P) | COULD | Three code comments no longer describe the code (the standfirst's in `src/styles.css`, the phone row header's in `src/styles.css` and `src/app.js`) | Bring them in line with the code |

## 9. What was not tested

- **Platforms and assistive technology:** everything in the hand-off matrix (§7). Only headless Chrome (Chromium) on
  macOS was used, through puppeteer and the DevTools protocol; forced colours, reduced motion and text spacing were
  emulated; no screen reader, speech input or magnifier was run; Firefox and Safari were not tried.
- **The claude.ai viewer itself:** its page title and language (2.4.2, 3.1.1) rest on the host skeleton that
  `dist/preview.html` copies, not on a check inside the viewer (K7's probe page was not published); the fragment was
  checked framed in a local `<iframe sandbox="allow-scripts">` wrapper, the viewer's condition.
- **The guide's realism section** (`#g-real`; in pathogen mode package 11's "what was checked" body) is never scanned,
  captured or shown (plan §4.6). Its tables use the shared `gTable` helper, so they gained E15's focusable frames, and the
  stylesheet's token changes (E3, E27) reach its chips and pills; but a row-header gap inside its own tables could not be
  fixed without editing the section, which package 12 does not do. A documented exception.
- **The SARS-like and mpox-like presets** (K4): never run, scanned or shown; their option cards, guide entries and
  exercise strain cards share the scanned presets' markup, so their results are inferred from it.
- **States outside §1's list** were covered by R-A's own runs (the map tooltip, the story tip, the legend open, the
  futures' results, fog of war's country panel and end card, the record sheet empty and refused, the reveal desk, the
  live inject and truth sheets), not by the gated scans.
- **Best-practice results that are not gated** (moderate impact; §5): duplicate banner landmarks (the masthead beside the
  guide's and the exercise sheet's headers) and the missing `main` and `h1` of the resume banner, the saved report and the
  damaged-file notice, recorded for a later package.

## 10. Package 14 (the UX package): the new states and controls

Package 14 (SPEC A39) changed how a simulation is chosen and set up, how a run's results are reported, and how an
exercise is planned and run. It changed no model. This section says what was tested for the states and controls it
added, how, and what was found, limits included. Sections 1 to 9 stay as package 12's record; four of their rows carry
a note that points here.

The claim is the one at the top of this document and no more: tested against WCAG 2.2 AA, in headless Chrome on macOS.
**No criterion of section 2 changes its result.** The one that gate G6 put to the user, 2.4.11's, led to a change of the
page after G6 (stage 7, in 10.4). The results for the page before stage 7 are those of gate G5's last run on the page as
it then stood (10 November 2026, the tree committed as `af5c4ef`): the whole smoke passed 504 of 504 checks, and a first
whole run 503 of 503, because one end-card check runs only when the desktop run ends with a last-stand row. The notes on
stage 7 rest on U14-28 to U14-31, the build's verification and gate G7. Stage 7 added those four checks, so a whole
smoke now counts 507 or 508: its builder's whole run passed 508 of 508, each of the build's four fix rounds then passed
package 14's group (122 of 122), as did gate G7's fix round of the page, and gate G7 ran the whole smoke again
(plan 5.4's record of G7 gives its figures). The notes on acceptance's two page fixes (20 and 21 November 2026; 10.4)
rest on the steps they added to U14-28, U14-29 and U14-31 (no check was added), on their verification, and on
acceptance's own runs, which plan 5.4's record of acceptance gives. As in package 12, no screen reader, speech input,
real touch device or Windows contrast theme was used: section 7's hand-off matrix stands, and touch, forced colours and
reduced motion were emulated.

### 10.1 What is new

- **New outbreak.** A chooser headed "Simulation: choose 1 of 5": one group holding the zombie option with its strain
  chips and the four disease cards, each option named with its place ("…, simulation 1 of 5"). On phones "Description"
  is a disclosure button (`aria-expanded`, `aria-controls`) for the chosen strain's or the checked card's description
  (U14-1). "World response at the start", one row per lever, with Reset (named "Reset to defaults") and the folds "Why
  this level?", "Adjust strain settings" and "About this disease and its settings". A click or tap outside the open
  drawer, or outside the open help, lands on a transparent cover and only closes it. Two new buttons open the drawer
  with focus on the checked simulation: "Choose a simulation" on the demo's banner and "All five" on the run label
  (U14-8).
- **Stay-at-home's four levels.** In a disease form the lever's row shows its four levels as tick labels, and the run's
  panel shows them again with their thresholds ("1 in N"). Both strips are for the eye only (`aria-hidden="true"`). The
  same content reaches assistive technology as text: the slider's value text names the level, and the four meanings,
  with the same thresholds, are a list in the fold "Why this level?" (the drawer) and "What each level means" (the
  panel). The drawer's start levers carry no help paragraph and no `aria-describedby` (SPEC §5.6). U14-25 reads the
  labels each at its stop, apart and clear of the thumb, at 1,440 × 900 and with touch at 768 × 1,024, 375 × 760 and
  320 × 568.
- **An impossible disease value** is flagged at its slider: the message is an alert that stands right after the slider
  at fault, and that slider carries `aria-invalid` and names the message (U14-25).
- **Ready.** A run of your own opens paused at day 0 with focus on Play, a run label ("Simulation 2 of 5: …") and a line
  under the transport that gives the starting levels, with Set and "Plan an exercise with this outbreak".
- **During a run.** While a country is open, World response folds to one line with Adjust, and the country's Ground
  flights and Seal borders stand under its name; a phone's country sheet has a pause button in its head. After a change,
  the result sentence under the levers has "Check against luck" or Cancel after it, and a "See the result" pointer on
  the changed lever while the sentence is below the view.
- **How the result sentence is announced** (U14-9). The result arrives some seconds after the change. It is said once
  through the page's polite live region (`#live`) when the futures end, whether it is the verdict, the one future's
  sentence or the "took too long" line; after a pressed check, focus moves to the sentence, which reads it instead. The
  waiting line ("…: checking against luck (k of 5 futures)…") is shown and not said; a pressed check says once that it
  started. Cancel is described by the sentence (`aria-describedby`). When Check or Cancel hides while it holds the
  focus, focus goes to the first of Cancel, Check and the sentence that shows. Under fog the sentence says that the
  effect shows when the truth comes out.
- **The timeline and the map.** "−1 day" and "+1 day" buttons while a past day is viewed, at every width and with every
  pointer, which give touch a route to every day; the speeds with their unit; a legend that folds; Collapsed with a fill
  of its own beside its hatch; and the map's colouring button, whose label says what a press will do ("Show humans
  left", "Show stages"), with no `aria-pressed`.
- **Fog of war.** A country whose reports have stopped says so in its tooltip and panel, and its Table cell is dimmed
  and marked as the last report. A note shows under the map when fog is switched on; the masthead's "Official figures"
  stamp is a disclosure button for it (`aria-controls`, `aria-expanded`), and the note's close button sends focus to Fog
  of war (U14-11). At a run's end a summary line carries the true-map toggle: a plain button with two labels ("Show the
  true map", "Back to official figures") and no `aria-pressed`; 10.4 records a third label in an exercise. In the
  reveal's lists each country's name is a button that opens its panel, and more than three names fold behind "Show
  which", a disclosure with a name of its own, such as "Show which countries never reported" (U14-24).
- **Exercises.** In the planner a field's problem is marked on the field (`aria-invalid`) with its message, the
  rehearsal's warnings stand in a block of their own, and the close button of a changed plan asks "Discard this plan?".
  The planner has a Save plan button, and "Open a plan or record" a labelled file field, "Or open a saved file"; both
  are among the controls U14-26 measures by name on touch.
  On the desk: a turn strip (an ordered list whose current step carries `aria-current="step"`), each tab's count of
  staged decisions, a Briefing button and, on narrow screens, a link to the facilitator panel. On the facilitator panel:
  the "Large text (projector)" switch and, after the reveal, a debrief bar. A two-press button takes its armed words as
  its name ("Blank the projector, then press again to show the truth"). After a reload, a full-page cover stands in
  place of package 12's resume banner: a dialog named by its text, with focus on Resume, Tab kept inside it and the page
  behind it inert.
- **The help.** On touch it opens with the guide and the data sources first, the shortcuts folded and a 44 px close
  button. The guide button has one name, "How it works", at every width.
- **What is said.** A preset choice is said (U14-1). A change at day 0 is said as "Starting setting: …", with focus kept
  on its slider (U14-4). The speed is said on keys 1 to 3, and the day on the arrow keys and on the "−1 day" and "+1
  day" buttons (U14-21). The fog switches and the true-map toggle are said within a second (U14-11), and a press on the
  colouring button is said at once.
- **After gate G6 (stage 7).** No control, string or announcement was added. On a phone-width view the end card closes
  when keyboard focus lands outside it, and both phone sheets give the page's end room (10.4; U14-28, U14-29). In a
  disease run the row of figure tiles keeps one height through the run: each sub-line keeps a measured room from day 0
  (U14-30). After Start, on a desktop at least 1,100 px wide and at most 800 px high, the spacing under the map is 30 px
  tighter where the map's tools wrap onto two rows and 26 px where they stand on one row (from about 1,391 px wide in a
  zombie run, and from about 1,419 px with fog of war off and 1,430 px with it on in a disease run), outside an
  exercise, and the page goes back up to the run label when it can do so with Play and the cue's Set whole, aiming at
  4 px over the label's button for its focus ring (U14-31; where the label still does not show after Start: SPEC §5.7,
  and the README's "Package 14's known limits").
- **At acceptance.** No control, string, key or announcement was added. On a phone-width view: the control that takes
  the keyboard focus as it leaves New outbreak opened from a country sheet's quick start is brought into view above the
  sheet; "/" brings the Find field into view with no sheet open too; the end card's own futures button closes the card
  as a keyboard move away from it does, with the Final edition pill, and gives the focus to the "Was it luck?" panel;
  and an end card shown again opens at the top of its own scroll. From 700 px "/" moves the page only as far as the Find
  field and its focus ring need, and the card's futures button gives the focus to the panel only where the page's scroll
  would leave the button not wholly in the view. At any width the panel's run button gives its focus to the panel while
  its futures run. The panel (`#odds`, a region named by its heading) is focusable only while it holds the focus (10.4;
  U14-28, U14-29).
- **After acceptance's final reviews** (fix round 1, 22 November 2026). One visible text was added, by the user's answer
  of 22 November: at a fog run's end, where the zombie strain hides, the timeline's In hiding band reads "In hiding
  (true)", as the other true bands carry their true labels; no control, key or announcement was added. On a phone-width
  view, Esc or × back from New outbreak to a country sheet's quick start leaves that button, which takes the focus back,
  whole inside the sheet, where it lay outside the window at 320 × 256 and 667 × 375; and leaving the true map's strip
  by Fog of war or F puts a focus that stood outside the card on the card's toggle, not under the card. From 700 px the
  "Was it luck?" panel that takes the focus from its run button comes into view by the least scroll where it fits the
  view. Where the map's tools stood in the view, Fog of war's note no longer moves the button, the transport or Ready's
  cue as it opens. On touch, a swipe whose first move leans a little sideways (under about 16 px), which the page takes
  for a scroll, no longer moves a lever; a sideways lead of 16 px or more is still a drag that sets it. Under 370 px
  wide Stay-at-home's row puts the lever's name on its own line, so that its four tick labels stand at their stops
  (10.4; U14-12, U14-25 to U14-29, U14-31).
- **After the reviews of fix round 1** (fix round 2, 23 November 2026). No control, string, key or announcement was
  added. A scenario code in a link opened fresh on a desktop at least 1,100 px wide brings Play and the Ready cue's Set
  into view only once the page's layout has settled (the fonts loaded, then Set still for two frames), and only if the
  reader has not moved the page meanwhile; a leaning swipe on a lever of New outbreak's disease form, Stay-at-home's row
  among them, leaves the form's source line and settings as they were (10.4; U14-26, U14-28, U14-31).
- **After the reviews of fix round 2** (fix round 3, 24 November 2026). No control, string, key or announcement was
  added. A scenario code in a link opened fresh no longer scrolls out of the view a control that took the keyboard focus
  meanwhile with no key (from assistive technology, the browser's own controls or a script); and U14-26 now sees that a
  leaning swipe in New outbreak's disease form leaves the form's message as it was (10.4; U14-26, U14-31).
- **After the reviews of fix round 3** (fix round 4, the bounded last round, 24 November 2026). No control, string, key
  or announcement was added. The page's own scroll for a code link no longer moves a focused control out of the view on
  a change of the code on a loaded page either (the address bar, or Back and Forward between two code links) (10.4;
  U14-31).
- **After the reviews of fix round 4** (fix round 5, the extra round by the user's answer of 25 November 2026). No
  control, string, key or announcement was added. From 1,100 px wide Ready's scroll for a code link, opened fresh or
  reached by a change of the code on a loaded page, is skipped only while a focused control other than Play and the
  cue's Set stands in the view, so that it runs again with Play focused or with a control focused that the new run
  hides; and, outside an exercise, a focused control that a code link, a change of the code, or Back or Forward between
  code links leaves not wholly in the view is then brought into it by the least scroll, with its focus ring, unless the
  reader scrolls by a wheel or a finger's move meanwhile or, on a fresh link, scrolls, presses or types before the
  layout has settled (10.4; U14-31).

### 10.2 How it was tested

- **Section 1's gated scans, with their method unchanged** (U12-4): axe-core 4.13.0 over the same matrix and states, on
  the page as package 14 built it. U12-4's nine checks passed at G5: the matrix's eight cells, and the check of the
  damaged file and a saved report. Its setup state is now the new drawer and its resume state the reload cover.
- **Package 14's own scans** (plan 4.1), axe as U12-4 runs it (the held-out surfaces hidden first, every scroll place;
  rule ids, impacts and selectors only), under section 1's pass rule:
  - Ready, the folded World response bar (from 700 px) or the country sheet (390 px) in your own run, and New outbreak
    over your paused run after a mid-run change, in zombie and disease mode (COVID-19-like), light and dark, at 1,440,
    1,280, 768 (touch) and 390 px;
  - the open help with its fold open, an impossible value in New outbreak, and the run's panel with the four
    Stay-at-home meanings open, light and dark, at 1,440, 768 (touch) and 375 (touch) px;
  - the planner with its field marks and flagged rows, zombie and COVID-19-like, light and dark;
  - the projector switch on (the desk at 1,280 × 720), the ready phase with the switch off, and the reload cover, in a
    zombie and a COVID-19-like exercise, light and dark.
- **What these scans do not classify.** They gate on violations, by section 1's pass rule. Their `incomplete` results
  and experimental-rule violations are counted in each check's detail, but section 5's table is package 12's and was
  not extended: this document classifies none of them for the new states. The best-practice results that sections 5
  and 9 record for the resume banner and do not gate (`region`, `landmark-one-main`, `page-has-heading-one`) were not
  assessed again for the reload cover (SPEC B.1 item 107).
- **Focus not obscured (2.4.11), by real Tab presses**, every stop at least partly visible: New outbreak to Start
  (zombie and disease at 390 × 844 with touch, zombie at 320 × 256); your own run from Play through the folded World
  response bar to the country's orders at 1,280 × 720; the country sheet to its pause button at 390 px; from Play into
  the open country sheet at 390 × 844 with touch and 320 × 256; and in an exercise the desk to Commit, the turn bar to
  Play, and after the reveal the debrief bar to Leave, at 1,280 × 720, 1,280 × 500, 1,280 × 560 with the projector
  switch on, and 390 × 844 with touch.
- **Focus under a phone's sheets (stage 7)**, by real Tab and Shift+Tab presses and by focus set by script on every
  stop, each stop shown, which means that a point of it takes the pointer (the smoke's own test; U14-28, U14-29): with
  the end card open at the end of the zombie demo, and with a country's sheet open in the demo paused at day 40, at
  375 × 760 and 390 × 844 with touch, 320 × 256 and 699 × 760, from the page's top in page order and from its end in
  reverse; the end card also at 375 × 760 with reduced motion and at the end of a COVID-19-like run, and in the true
  map's strip at 320 × 256; the country's sheet also in a running exercise at 375 × 760. 10.4 says what the two checks
  do and what they leave out.
- **Forced colours** (emulated): in New outbreak the checked simulation, strain chip and disease card each keep a solid
  outline of 2 px or more. The dimmed Table cell of a frozen report passes axe's colour-contrast rule in light, dark and
  forced colours (U14-11).
- **Touch sizes** (U14-26, under `pointer: coarse`): at 768 × 1,024 with touch every control is at least 44 px in the
  demo, fog, the help, the drawer, the guide, a past day, a country's panel, the Table, the reveal, the true map, the
  desk, its sheets, the reload cover and the planner, apart from the three kinds named in 10.4. By mouse at 1,280 × 720
  the small controls are at least 24 px. By raw touch events, a vertical swipe that starts on a lever's track moves the
  page and changes nothing.
- **Colours**: the stage colours are distinct and pass the smoke's colour-vision check in three themes (U14-22); the
  timeline's Bitten and Incubating lines are checked for contrast (U14-21).
- **Reflow, spacing and reduced motion**: U12-8 (all 14 of its lines at G5) and E21 (its one check, and the four U14-2
  checks that cite it) pass on the new page; the guide's one name holds at 320, 375, 768 and 1,440 px with nothing
  scrolling sideways (U14-26). Start gives Ready with and without reduced motion at the four sizes (U14-3), and the
  first load with reduced motion at 375 × 760 and 1,024 × 768 with touch is paused, with focus on Play, the page not
  scrolled and the banner whole (U14-8).
- **The English-identity test** (U12-1: its four checks passed at G5, the allow-list's key mapping and runs (a), (b) and
  (c); U12-2's request check, which covers those runs too, passed with them): its allow-list held 249 entries at G5 and
  held 247 from stage 6's step, which removed two entries that matched nothing and narrowed a third, and holds 248 since
  acceptance's fix round 1 added one, by the user's answer of 22 November, for the In hiding band's true label; it names
  each package 14 change. The held-out reviewer's count over 7,560 probes at G5 found no entry that newly allows a
  change or an addition on a held-out preset surface or in the guide's realism section, and neither did the step's own
  count (3,780 probes) or the reviewer's at G6 (7,560). Stage 7 added no entry: after its build and after each of its
  four fix rounds the identity group passed with the list as it stood, with the same allowed counts (189,874, 191,706
  and 192,006 in runs (a), (b) and (c)). In one run of the package 12 group during the build, run (c) failed once with
  six differences outside the list and passed in every run after it; its rows were not kept, and plan 5.4 and SPEC A39
  record it: the cause was not determined from its rows, and the class inferred is the page as it stood before stage 7,
  most likely through a timing race between its 3-second headline rule and the identity walk's fixed waits under a
  slowed browser. Acceptance's two page steps added no entry either: after each step's build and after each of its fix
  rounds (five runs in all) the identity group passed with the list as it stood, no row outside it and the same allowed
  counts.
- **R-A's reviews** (the accessibility reviewer) at gates G1 to G5, against section 2's table, the axe output, the
  accessibility tree and the keyboard. From 7 November R-A pressed keys only through a helper of its own that refuses
  unless focus is on the element meant, and R-A's own walks of the preset group moved only between the two in-sample
  presets (SPEC A39 records the one walk of the package that went past them, by a checker's keys on 7 November; no run
  started). R-A's must-fix findings were each fixed with a check that fails without the fix: at G1 a 2.4.11 regression
  (on a phone, Tab from the timeline reached World response's levers behind the open country sheet); at G2 the true-map
  toggle's state; at G4, with the other reviewers, 13 items over three rounds; at G5's first review six, among them four
  places where focus was lost or left off screen, and two more in the round after it. At G3, where it reviewed the
  reload cover, the turn bar and the planner, R-A passed the last two of five fix rounds with none open, and what it
  left went to stages 4 and 5. At G5's last round R-A passed with none open. What it left as should-fix is in 10.4.
- **Stage 7's verification** (after gate G6, before G7). Three verifiers checked the build in five rounds (0 to 4), one
  of them for accessibility. Their one must-fix item (round 1: a fix of the build that no step failed without) was fixed
  with such a step, and the last round passed with none open. The accessibility verifier pressed keys only through a
  helper of its own that refuses unless focus is on the element meant. Its last probe drove the built offline file at
  375 × 760, 390 × 844 and 667 × 375 with touch, at 320 × 256, at 699 × 760 and at 400% zoom (320 × 256 at scale 4), at
  the demo's end with the whole card and in the true map's strip, and at 375 × 760 also at a COVID-19-like run's end and
  with reduced motion: 122 keys, with 0 console messages and 0 page errors. What the verifiers left that bears on
  accessibility is in 10.4; SPEC A39 records the rest. Gate G7's accessibility review follows them; plan 5.4's record of
  G7 gives its result. G7's round 1 review by R-I, the gate's independent reviewer, found one fault of the page in
  stage 7's rule for the docked transport, which G7's fix round of the page fixed (10.4).
- **Acceptance's verification of its page fixes.** Each of acceptance's two page steps was checked by two verifiers, one
  for the code and the checks and one for accessibility, and the identity group ran after every round. In the first
  step, round 0 found two must-fix items: back from the pill, the card's focused close button could lie outside the
  card's own visible box, and a return to the window took the futures panel's focus to the page's body; both were fixed
  with steps that fail without the fix, and rounds 1 and 2 passed with none open. In the second step, rounds 0 and 1
  passed with none open. The orchestrator ruled a fix round for should-fix items in each step: in the first after
  round 1, for an end card shown again with its close button outside its box after Replay and after a country's sheet,
  and for the checks; in the second after round 0, for the places where the step had changed the page from 700 px though
  the focus had not been lost there, for "/" with the card open, and for the checks. Each verifier pressed keys only
  through a helper of its own that refuses unless focus is on the element meant. The first step's last accessibility
  probe compared the built offline file with the page as built at G7 at 375 × 760, 390 × 844 and 667 × 375 with touch,
  at 320 × 256, at 699 × 760 and at 400% zoom: 421 keys (Tab, Enter, Esc and "/"), 0 console messages and 0 page errors,
  and from 700 px 28 records byte-identical to G7's at 700 × 760, 768 × 1,024 with touch, 1,280 × 720 and 1,440 × 900.
  The second step's last one compared it with the first step's page: 3,323 keys, 0 console messages and 0 page errors;
  the card's futures button followed the rule in all 592 cells by key (74 widths from 700 to 1,920 px, four heights,
  from the page's top and from its end), 224 at the band's edges by key and by mouse, 16 with touch at 1,024 px high,
  244 under reduced motion and 110 on fresh pages; and on phones 120 of 120 records of "/" and 24 of 24 of the card's
  futures button were as the first step left them. What they left that bears on accessibility is in 10.4.

### 10.3 Results by criterion

Section 2's results stand as written. The one for 2.4.11, which gate G6 put to the user, led to stage 7's change of the
page (its row below, and 10.4). The notes say what package 14's checks add under each criterion they touch.

| SC | Result | Package 14's note |
| --- | --- | --- |
| 1.3.1 Info and relationships | Supports | The chooser is one named group with the disease cards as a group inside it, and its screen order is its order in the page (U14-1); the turn strip is an ordered list with its current step marked. Stay-at-home's tick labels are `aria-hidden`: the slider's value text names the level, and the two folds give the four meanings as text (10.1) |
| 1.4.1 Use of colour | Supports | A frozen report is dimmed and also marked in the Table and named in the leaderboard row's name ("last report"); Collapsed keeps its hatch beside its own fill; under forced colours the checked simulation, strain chip and disease card keep a solid outline of 2 px or more, which marks the checked state (`[p14-a11y]`) |
| 1.4.3 Contrast (minimum) | Supports | The dimmed frozen cell in light, dark and forced colours (U14-11); package 14's scans of the new states found no violation |
| 1.4.10 Reflow | Supports | U12-8 unchanged; the page tools keep to one row and nothing scrolls sideways at 320 px with the guide's one name (U14-26) |
| 1.4.12 Text spacing | Supports | U12-8 unchanged. Since stage 7 the disease tiles' sub-lines keep a measured room (10.1), which grows with the text under the overrides: stage 7's accessibility verifier ran a COVID-19-like run to day 730 under them at 16 widths from 320 to 1,440 px, fog off and on, and found the row at one height, no sub-line clipped or over its room and nothing scrolling sideways. At about 375 px with fog off the row is then a line taller than that run needs (268.3 px against 251; 10.4). Under the overrides Stay-at-home's four tick labels in New outbreak can overlap on a phone, as before acceptance; the slider's value text and its output name the level (10.4) |
| 2.4.3 Focus order | Supports | The chooser's order (U14-1). One difference by mouse is recorded in 10.4 |
| 2.4.7 Focus visible | Supports | By keyboard a planner field at fault and a disease slider at fault show the focus ring, not the problem's mark (U14-16, U14-25). No package 14 check reads a focus ring under forced colours: the forced-colours outline of 10.2 marks the checked state, and is noted under 1.4.1 |
| 2.4.11 Focus not obscured (minimum) | Supports | The Tab passes of 10.2 through the new drawer, the folded bar, the phone sheet, the turn bar and the debrief bar. Before stage 7, on a phone-width view, a control that took the focus could lie wholly under the open end card (most of the controls outside it, taken in page order; older than the package) or under an open country sheet (the page's last focus stops, the docked transport's three controls, and in a running exercise up to 8 of 63 stops, by size). Stage 7 closes the card when keyboard focus lands outside it, gives the page's end room under either sheet and brings a docked transport control into view: in every state measured since, no focused control lies wholly under a sheet, and U14-28 and U14-29 check it at four sizes, by real keys and by focus set by script. What the two checks leave out, the places where a focused control is partly cut, and E29's edges, which the closing rule shares, are recorded in 10.4. At acceptance the page was fixed where the keyboard's focus was left outside the window or on the page's body: after New outbreak from a phone sheet's quick start, after "/", and after the futures buttons of the end card and of the "Was it luck?" panel, and, after its final reviews, after Esc or × back to a phone sheet's quick start and after leaving the true map's strip; U14-28 and U14-29 check each; from 1,100 px wide, outside an exercise and the reload cover, a code link, opened fresh or reached by a change of the code on a loaded page, Back and Forward included, leaves no focused control outside the window unless the reader scrolls by a wheel or a finger's move meanwhile or, on a fresh link, scrolls, presses or types before the layout has settled (U14-31); and 10.4 gives what was left, in an exercise too |
| 2.5.3 Label in name | Supports | The guide button's one name; an armed button's visible words are its name |
| 2.5.8 Target size (minimum) | Supports | W1 as before. The page's own rule for touch is 44 px (beyond this criterion's 24 px), with the three kinds of 10.4 left out |
| 3.2.1 On focus | Supports | Since stage 7 a phone's open end card closes when keyboard focus lands outside it, as E29 closes the drawer and the help: the focus stays where it landed, nothing opens, and the Final edition pill brings the card back (10.4) |
| 3.3.1, 3.3.3 Error identification and suggestion | Supports | In the planner each problem is on its field, in words, and step 7 lists every problem as a link to its field (U14-16); a disease value that cannot be run is an alert right after its slider, which carries `aria-invalid` and names the message (U14-25) |
| 4.1.2 Name, role, value | Supports | The reload cover is a dialog named by its text; the true-map toggle and the map's colouring button are buttons whose labels say what a press will do; on phones "Description" is a disclosure of the chosen strain's or the checked card's description (U14-1), and the fog stamp is a disclosure button for the fog note (U14-11) |
| 4.1.3 Status messages | Supports | Fog switched by F or by its button, and the true-map toggle, are said within a second (U14-11); the result sentence is said once through the live region when the futures end, or read by focus on the sentence after a pressed check, while the waiting line is not said and a pressed check says that it started (U14-9); a preset choice (U14-1), a day-0 change ("Starting setting: …", with focus kept on its slider, U14-4), the speed and the day (U14-21) are said; an armed button's words are said. Two repeats, and a status line that a swipe changing nothing changes twice, are recorded in 10.4 |

### 10.4 Known limits

None changes a result in section 2. Before stage 7 two of them, both on a phone-width view, put the result for 2.4.11 to
the user: the controls outside an open end card, and the page's last focus stops under an open country sheet, the
futures button among them in both. The user chose to fix the page (11 November 2026), and stage 7 did; the items on the
phone's sheets below say what it changed, what was measured before and after, how it is checked and what still stands.
At acceptance the page was fixed twice more, at the user's requests of 20 and 21 November 2026, for six faults that left
the keyboard's focus outside the window or on the page's body and one more that the verification found; the item "At
acceptance: the focus fixes" says what changed, the items "After the final reviews: acceptance's fix round 1", "After
the reviews of fix round 1: acceptance's fix round 2", "After the reviews of fix round 2: acceptance's fix round 3",
"After the reviews of fix round 3: acceptance's fix round 4, the bounded last round" and "After the reviews of fix
round 4: acceptance's fix round 5, the extra round" what the five fix rounds after the final reviews changed (22 to 25
November, rounds 3 and 4 on the same day), and the item "What acceptance's focus fixes left" what was left. SPEC A39
records what package 14 left, with its reasons; the ids are the reviews'.

- **Touch targets.** The page's 44 px rule for touch (U14-26) leaves out three kinds: the skip link, the timeline's
  story markers, and a link inside a sentence. A Table row's link is not left out: it is measured by its row, which a
  tap selects. The 44 px links that DM-14's third point asked for on touch were not made. The "See the result"
  pointer's 44 px touch box lies inside its slider's row (U6R-1).
- **The story markers on touch** are 18 × 22 px (18 × 20 px on phones), as before the package: in R-A's own scan at G4,
  axe's `target-size` found them in 64 of 128 states on both outputs (RA-G4R0-10). W1 stands, and the "−1 day" and
  "+1 day" buttons add a route to every day on touch.
- **Stay-at-home's tick labels on a phone.** At 375 px the gaps between the tick labels are 3 to 5 px (rcU2-1, in part).
  They do not meet and do not leave their row at 350 and 360 px (U14-25). Under 370 px wide the lever's name takes its
  own line (acceptance's fix round 1), so that the labels stand at their stops; the row is then 59.6 px tall with touch
  and 53.6 px with a mouse, against 44, which takes 15.6 px of New outbreak's room with touch: at 360 × 740 with touch,
  from the demo, the lowest lever's slack falls from 19.5 px to 3.9 px, and the worst case was not measured under 370 px
  (SK1-A1-2). Under WCAG 1.4.12's text-spacing overrides, in a COVID-19-like run's New outbreak, the four labels overlap
  at 375 × 760 with touch (gaps of -6.3 and -8.7 px) and at 390 × 844 with touch (-1.3 and -3.6 px), as on the page as
  built at G7, and at every width measured from 320 to 699 px they reach 1.5 to 3 px below their row's box; under 370 px
  the new layout keeps them apart. The labels are `aria-hidden`: the slider's value text and its output name the level,
  and the folds give the four meanings (RA-A1-3).
- **The phone's sheets (stage 7; WCAG 2.4.11).** On a phone-width view (under 700 px wide, which a desktop window at
  400% zoom also gives) two sheets are fixed over the lower part of the view: a country's sheet while it is open, and
  the end card at a run's end (about 70% of the view's height in each measurement below; a strip of 106 px while the
  true map is on, 80 px at 699 × 760). Each takes the focus when it opens and wraps Tab inside it. A country's sheet and
  the end card are never open together on a phone, and an exercise has no end card. After gate G6 the user chose to fix
  the page, and stage 7 changed four things:
  - **The end card closes when keyboard focus lands outside it**, by E29's test: the control that takes the focus shows
    its focus ring (`:focus-visible`), and a Tab key was pressed in the last second or the window was left since the
    last change of focus. Focus inside New outbreak or the help, which stand over the card, or inside the guide does not
    count. The focus stays where it landed and is scrolled into view, nothing is said, and the Final edition pill stays
    at the window's foot, as after the card's close button. The pill is the page's last focus stop: a press on it brings
    the card back with the focus inside it (in the true map's strip, on the strip's toggle), and Esc in that card gives
    the focus back to the pill.
  - **Both sheets give the page's end room.** While either is open, the page pads its scroll by the sheet's height and
    8 px, as package 14 already did for the country's sheet, and gives the end of the page the same room, so that its
    last controls can scroll above the sheet: 540, 599, 187 and 540 px at 375 × 760 and 390 × 844 with touch, 320 × 256
    and 699 × 760 (538 px for the card at 699 × 760 at the zombie demo's end, and 540 px at the end of a COVID-19-like,
    a 2009 H1N1-like or a fog run, as G7's accessibility review measured). The room goes with the sheet, before the
    focus returns. A running exercise's country sheet gets it too.
  - **"/"** still moves the focus to the Find field, and now also closes an open end card on a phone and brings the
    field clear of an open sheet.
  - **The docked transport.** When Play, Step or a speed takes the focus while the transport is docked at the window's
    foot under an open sheet, where no scroll can move it, the page goes to the transport's own place a frame later, the
    transport leaves the dock and the control stands above the sheet. That last scroll acts only when the page itself
    asked for the transport's place in the last 0.6 s, so a reader who scrolls the page with the focus kept on the
    control is left where the reader scrolled. As stage 7 first built it, the scroll acted whenever the transport left
    the dock under an open sheet, and the page then moved on by itself after the reader's own scroll back up: by 47 px
    after a scroll by script, at each size measured, and after a real wheel scroll of 423 px by 47 px more (470 px in
    all, where the page before stage 7 moved the 423 px). It was a regression against the page before stage 7 that gate
    G7's round 1 review (R-I) found and its fix round of the page fixed (RI-G7R1-1).
- **The routes since stage 7.** Tab or Shift+Tab inside a sheet wraps inside it, as before. With the end card open, a
  click or tap on a control outside it leaves the card open (a press by a pointer is not keyboard focus); the next Tab
  or Shift+Tab closes it, and so do an entry from the browser's own controls, forwards or backwards, and "/". Focus
  moved with no key, as assistive technology outside the Tab order or a script moves it, leaves the card open, and the
  browser's own scroll brings the control above the card, because the page's scroll is padded for the card and its end
  has room. With a country's sheet open, a click or tap on a dispatch link or a board row above it shows that country
  and leaves the focus there, as before, and each later stop of a Tab or Shift+Tab pass scrolls above the sheet. Esc and
  each sheet's close button behave as before. After a country opened from an end card's route step or a board row is
  closed on a phone, focus goes to the card's close button, not to the step or row that was pressed (since acceptance
  the card then opens at the top of its own scroll, so that the button shows inside it); only a name in the reveal's
  list gets focus back (RA-G2R1-4, in part: U7-10 and a phone end-card check pin the close button).
- **Before stage 7: the end card** (the page as built at `89cf0e7`, G6's commit; kept as history). At the end of the
  zombie demo 39 focus stops stand outside the card. R-A measured them at G6 with focus set by script on each stop and
  no key pressed, a stop counting as wholly under the card when at least 99% of its area lay under it and none of five
  points on it showed: 33 of them in page order at 375 × 760 with touch, 32 at 390 × 844 with touch and 31 at 320 × 256,
  and 8, 8 and 9 in reverse order. Among them, at 375 × 760, were the banner's "Choose a simulation", the map's tools,
  Play, the scrubber and the futures button ("Run 8 futures" on a phone, under "Was it luck?", the page's last focus
  stop), where a tap landed on the card. G6's fix round 3, by script and with no key pressed, gave the same counts at
  the two phone sizes, and at 320 × 256 counted 25 stops wholly under the card and six more with 99% of their area under
  it and none of five points on them showing. U14-28 on that page, by its own test (a stop is shown when a point of it
  takes the pointer), found 33, 32, 31 and 32 stops not shown in page order at those three sizes and at 699 × 760, and
  7, 8, 9 and 8 in reverse order; 9 of 40 in the true map's strip at 320 × 256; and 28 of 33 at the end of a
  COVID-19-like run at 375 × 760. The build's probe found 24 of 29 at the end of a 2009 H1N1-like run. The fault is
  older than package 14: on the page as built at `b299815` R-A counted 32 of 38 stops at 375 × 760 and 390 × 844 with
  touch and 28 of 38 at 320 × 256, in page order (9, 12 and 6 in reverse order), and package 14 added one control to the
  set, "Choose a simulation".
- **Before stage 7: the country's sheet.** R-A measured it at G6 with the zombie demo paused mid-run, a board row's
  country opened by a script click, focus set by script on each of the 49 focus stops outside the sheet and no key
  pressed: 2 lay wholly under the sheet at 375 × 760 with touch (the last board row and the futures button), 1 at
  320 × 256 (the futures button) and 3 at 699 × 760 (the last two board rows and the futures button), the same in both
  orders. G6's fix round 4, by the same method at day 40 (52 stops), found the same stops, and at each size one more
  partly under the sheet. U14-29 on that page, by its own test, found 1, 3, 1 and 3 of the 52 not shown in both orders
  at 375 × 760, 390 × 844, 320 × 256 and 699 × 760, and in its real Tab pass from a board row above the sheet to the
  futures button 2, 4, 1 and 4 of 7 stops not shown or meeting the sheet. G6's account, the page's last one to three
  focus stops, left out two groups: the docked transport's three controls (Play, Step, the speed), wholly under either
  sheet at the four sizes when they took the focus with the page at its end, and reached by one Shift+Tab from the stop
  after the transport; and in a running exercise 7 of the 63 stops outside the sheet at 375 × 760 (two feed buttons, a
  dispatch, the board's tab and three board rows), 8 at 390 × 844 and at 699 × 760, 3 at 667 × 375, and 1 at 320 × 256
  and at 400% zoom (G7's accessibility review, focus by script in both orders; RA-G7R3-1). Before package 14 the page
  did not pad its scroll for the sheet: on a copy of the page as built at `b299815` R-A counted 42, 35 and 42 of 48
  stops wholly under it in page order (14, 9 and 14 in reverse order), and G6's fix round 4 counted 45, 37 and 45 of 51
  (16, 7 and 14). With no sheet open, when the focus reached the futures button from the page's top, the floating pill
  covered 18 of its 104 px once the transport docked, its centre showing (RA-G5R3-1).
- **Since stage 7.** U14-28 and U14-29 pass on the page as stage 7 left it, and with them and the build's probes no stop
  is hidden: none of the 39 outside the end card in either order at the four sizes, of the 40 in the true map's strip,
  of the 33 and 29 at the ends of a COVID-19-like and a 2009 H1N1-like run at 375 × 760, of the 52 outside the country's
  sheet in either order at the four sizes, or of the 63 in a running exercise at 375 × 760. Play, Step and the speed are
  shown under both sheets at the four sizes, focused from the page's end and by one Shift+Tab. No stop of U14-29's Tab
  pass meets the sheet, and no stop of U14-28's pass after the card has closed meets the floating pill or, outside the
  transport, the docked transport: the dock's rule now also scrolls a control clear of the pill that the dock lifts
  (RA-G5R3-1, fixed).
- **How it is checked.** U14-28 (`[p14-a11y]`) opens the end card at the end of the zombie demo at 375 × 760 and
  390 × 844 with touch, 320 × 256 and 699 × 760. It presses Tab ten times inside the card; focuses every stop outside
  the card by script from the page's top and from its end, the card staying open and every stop shown; focuses the
  docked transport's controls from the page's end; in the four demo cells, with Play focused while the transport is in
  the page's flow, scrolls the page down until the transport docks and back up, and checks that the page then moves no
  further by itself, the card staying open; reads that the futures button's centre takes the pointer; presses the help
  button where it shows above the card, and leaves the card open by the help's slow path (and by New outbreak's at
  375 × 760); presses Tab from the help button, which closes the card with the pill shown and floating and the next stop
  shown, and goes on to the page's last stop and the pill, each stop clear of the pill and of the docked transport;
  brings the card back by Enter on the pill; goes back by Shift+Tab; enters backwards after a blur of the window; and
  presses "/" on the card. It runs the focus by script, the transport's controls and the close by Tab again at 375 × 760
  with reduced motion, at a COVID-19-like run's end at 375 × 760, and in the true map's strip at 320 × 256, where it
  also checks that the pill gives the focus to the strip's toggle with its focus ring drawn, that Esc gives the focus
  back to the pill, floating, shown and with its ring drawn, and that a real press on the pill brings the strip back;
  and at 320 × 256 it checks that Replay keeps Play's place. U14-29 (`[p14-a11y]`) opens a country's sheet by a real
  press on a board row, in the demo paused at day 40 at the same four sizes: the room equals the sheet's height and
  8 px; a second press, on a row above the sheet, leaves the focus there; a real Tab pass to the futures button and a
  Shift+Tab pass back keep every stop shown and clear of the sheet; every stop is shown when focused by script in both
  orders; the docked transport's controls are shown by script and by one Shift+Tab; the page moves no further by itself
  after the reader's own scroll down to the dock and back up, as in U14-28; "/" brings the Find field clear of the
  sheet; and Esc leaves no room and the focus on a shown control. It also checks that 768 × 1,024 gets no room, that a
  running exercise's sheet gets the room with every stop shown at 375 × 760, and that the sheet's quick start keeps the
  page's place at 375 × 760 and 699 × 760. Both checks fail on the page as built at `89cf0e7`, and each rule of the
  change has a step that fails without it, shown on changed copies of the page (two lines that back up another, which no
  state can show missing while the line they back up stands, excepted). Acceptance's two page steps added steps to both
  checks and to U14-31, and no check. In U14-28, S18 presses the end card's futures button at the four sizes, by Enter
  after a real Tab walk to it inside the card and by a press, and requires the card closed with the pill floating and
  shown, the focus on the futures panel, shown, with its top inside the view after Enter, and the page settled where its
  own scroll to the panel puts it; after Enter, a real return to the window, with the page's loss of the focus required
  while another page is in front, and Tab from the panel to its run button; after a press, a focus moved off the panel
  while the window is away, which takes the panel's tabindex with it; and by either way the pill bringing the card back
  with the focused control inside the card's own box and the view (a test of the box, not of a point). S19 presses Esc
  in the help within a second of a Tab, with the help button scrolled out of the view, and requires the card closed and
  the button in view. S20, at 768 × 1,024 with touch, 1,440 × 900, 700 × 760, 1,024 × 768 and 1,280 × 720, requires Tab
  from the card's last stop and "/" to leave the card open, and "/" to move the page the least that shows the Find field
  with its ring, or not at all where the field stood whole, also with the card closed and the pill floating. S21 and S22
  show the card again, after Replay and the run's next end and after a route step's way back, from a card scrolled to
  its end, and require its close button focused inside its box. S23 presses the card's futures button from 700 px, from
  the page's top, inside the band (700 × 760, 768 × 1,024 with touch, 1,024 × 768), where the panel takes the focus, and
  outside it (1,280 × 720, 1,440 × 900, 1,100 × 1,024), where the button keeps it, whole and shown. S24 presses the
  panel's run button at the four sizes and those six, by Enter and by a press, and requires the focus on the panel from
  the press until the futures end and Tab to reach the button after Enter, while a click by script with the focus on
  Play moves no focus. In U14-29, S14 takes New outbreak's route from the sheet's quick start in your own run, by Enter
  and by a press, and requires the stop that Shift+Tab takes out of the drawer to be shown, whole in the view and clear
  of the sheet; S15 presses "/" with no sheet open at the four sizes, and from 700 px at 700 × 760, 1,280 × 720 and
  1,440 × 900 from the page's top, mid-page and end, and requires the least scroll that shows the field (from 700 px
  with its ring), or none where it stood whole. U14-31's S9 adds a cell at 1,280 × 712, where the six elements the check
  reads must stand whole and the label's button not above the view. Each new step fails on the page before the step that
  added it, or on a copy of the page changed to remove the rule it checks.
  After the final reviews, acceptance's fix round 1 added more steps. In U14-28, S25 presses the panel's run button at
  1,280 × 720, brought near the view's top with the panel's top above it, by Enter and by a press, and requires the
  panel's top inside the view, and since fix round 2 within 1 px of the view's top (the least scroll), 900 ms later and
  once its futures end; S26 leaves the true map's strip by Fog of war at the four phone sizes, by Enter and by a press,
  and requires the focus on the card's toggle inside the card's box and the view. In U14-29, S16 closes New outbreak by
  Esc and by a press on its × back to a sheet's quick start at 320 × 256 and 667 × 375 with touch, and requires the
  quick start whole inside the sheet's box and the view. U14-26 adds a swipe that leans 10 px sideways before it turns
  up, and since fix round 2 the same lean on New outbreak's Stay-at-home row in its disease form, from its thumb and
  from 90 px away at 768 × 1,024 and 375 × 760, after which preset 1's card must give its pre-selection, and since fix
  round 3, with that card's message standing, the same two leans again, which must leave New outbreak's source line as
  it was (its length and a hash), and then preset 0's own pre-selection; U14-25 reads the tick labels' stops at every
  width from 320 px. U14-31 adds Fog of war's first press in Ready (S10) and a code link opened fresh (S11, at
  1,280 × 720, 1,366 × 768 and 1,100 × 720, and, since fix round 2, 1,100 × 768 and, on the offline file, 1,366 × 768,
  1,100 × 768 and 1,366 × 740; since fix round 3 each of those seven cells opens the link a second time with its first
  stop focused by script at the load, and the page must not move and the focus must stay on that stop, shown and whole
  in view; and since fix round 4, in its four cells on the page, a hash change, each code decoded first: from the demo
  at its top to the step's own zombie code, with the focus on the page's body it must show Play and the cue's Set whole
  and leave the focus on the body, and after one Tab to the skip link it must leave the page where it stands and the
  focus on that link, shown and whole; and from that code opened fresh, put back at its top, to a second zombie code
  (the smoke's route code), with the guide button focused by script and then another page in front, the same for that
  button; and since fix round 5, in those four cells, eight more ways: a real Back, made after one Tab to the skip link
  on a page put back at its top, to a code link's entry opened fresh or made by a hash change, to an entry of the run's
  own code and to the demo's address with no code, must leave that link focused, shown and whole, with the page at the
  least scroll that shows it with its ring; a hash change with Play pressed and the page wheeled to its top must show
  Play and the cue's Set whole with the focus on Play, with the end card's close button focused, which the new run
  hides, the same with the focus on the page's body, and after the skip link's press the same with the focus on the main
  region; and the code link opened fresh with the futures panel's run button, below the view, focused by script at the
  load must leave that button focused, shown and whole), and to its S4 after the quick start, changed by the user's
  answer, fix round 2 adds a cell at 900 × 620 with touch, where Play, Set and the orders do not fit and Play and Set
  must stand whole. Each fails on the page before the round, or on a copy of the page changed to remove its fix.
- **What the two checks leave out.** "Shown" is the smoke's own hit test (`P12_OBSCURED`): a point of the control takes
  the pointer. A control partly under a sheet passes it, and so would one that could not be seen but still took the
  pointer, such as a transparent pill (V1R4-3, V2R4-1). The pill's focus ring is read only in the true map's strip, and
  there only for a drawn outline of 2 px or more in a colour that is not wholly transparent, not for its contrast or for
  being whole. Stage 7's accessibility verifier measured it on the page at six sizes: a solid 2 px outline with a 2 px
  offset, at 16.22:1 in light and 17.1:1 in dark against the page (17.26:1 and 16.16:1 on the control the pill gives the
  focus to), none of it cut or outside the view (V2R3-1, V2R4-2). A real press on the pill in the strip is made at
  320 × 256 only; the verifier found the page right at 375 × 760, 390 × 844 and 667 × 375. The futures button's centre
  is read by a point test and not pressed, since a press starts a batch of futures. Of E29's edges (next item), the card
  staying open when the focus moves with no key is U14-28's step 2 (focus set by script more than 1.6 s after the last
  Tab, after a wait of 1,300 ms), and the help's slow path is its step 5 (Esc about 1.45 s after a Tab inside it); the
  closing within a second of a Tab by a press in the Find field has no step (the page's own return of the focus within a
  second of a Tab has one since acceptance: S19, by the help's Esc); nor have an entry forwards from the browser's own
  controls (U14-28 enters backwards only) or, with a country's sheet open, a press on a dispatch link above the sheet
  and an entry backwards. G7's round 2 review (R-I) found each of these right on the page at 375 × 760 with touch and at
  320 × 256 (RI-G7R2-2). U14-28's return to the window is a blur event sent by script: with a real switch of windows
  (another page brought to the front, then this one), the browser first puts the focus back inside the card, and a later
  focus outside it by script then leaves the card open, the room keeping the control clear, as G7's accessibility review
  measured at 375 and 320 px wide and at 400% zoom; the card closes only once the focus has been cleared, as by an entry
  from the browser's own controls, or after the synthetic blur (V2R0-1, RA-G7R0-3). S18 makes a real switch of windows,
  for the futures panel and on phones only. Of acceptance's fixes, no step sees: the room that New outbreak's route sets
  before its scroll; the docked transport's rule in the page's first 0.6 s; that the card's futures button from 700 px
  moves the focus only when the button held it, and whether the trial scroll that decides it is undone; a band cell
  where the button ends only cut or covered; that "/" from 700 px leaves a field whose box stands whole in place when
  only its ring is cut, and the move's rounding to a whole pixel; that on a phone with the card already closed the
  button moves no focus; a return to the window from 700 px or after the run button; and whether the panel is shown in
  S24. At 699 × 760 S21 and S22 see only the focus, since the card does not scroll there. `P12_OBSCURED` counts a point
  that lands on an element holding the control as the control's, so a control clipped out of a scrolling sheet can pass
  it; S18, S21 and S22 add the test of the box (V2R0-5).
  Nor is the first step's least scroll for New outbreak's keyboard cancel: a copy whose scroll aligns the control's top,
  not its nearest edge, passes U14-29 and scrolls 15 px further on the checked route (RF-A0-4). Of the fix round's
  steps, S25 runs at 1,280 × 720 only; and of fix round 2's, no step sees the code link's test that nobody has moved the
  page, or the leaning swipe's test that the value had moved before it is said again; S11 sees only that the code link
  is not measured at once, so neither its wait for the fonts nor its count of still frames alone (a copy of the page
  without the wait for the fonts, the wait for stillness kept, passes it, offline cells included; RF-A2-2); and of fix
  round 3's, no step sees a focus that leaves the page's body during the settle and comes back to it before Ready
  measures; and of fix round 4's, S11's hash change runs only at the widths of its cells, 1,100 to 1,366 px, though
  Ready's scroll for a code link acts at every width from 1,100 px where Play or the cue's Set stands below the view (by
  104 px at 1,440 × 720 and by 48 px at 1,920 × 800, for example), its way with another page in front uses the guide
  button only, and its way with the focus on the page's body sees only that Play and Set are whole; and of fix
  round 5's, no step sees Forward, a width above 1,366 px, the stop at the reader's own scroll, the bound of 30 frames,
  a control taller than the view, the rounding outward to a whole pixel, a hash change in an exercise, the part of the
  scroll's test that reads whether the focused control is rendered (`checkVisibility`), or the part that reads whether
  it meets the view, for which no difference was found in the final place; and copies of the page without the wait for
  two still frames, without the main region's exemption in the rule for the focused control, or without the exemption of
  the cue's Set in the scroll's test pass U14-31 (RF-A5-5).
- **What still stands.** The closing rule is E29's test, so it shares E29's edges: with no Tab key in the last second
  and no return to the window, the card stays open when focus moves outside it, and the room then keeps the control in
  view; a click or tap in the Find field (a text field always shows its focus ring) within a second of a Tab, or as the
  first focus after a return to the window, closes the card; and so does the page's own return of the focus to a control
  outside it within a second of a Tab, as when Esc is pressed in the help right after a Tab inside it. Each leaves the
  focused control in view. The docked transport's rule moves the page: a control of it that takes the focus under an
  open sheet, by assistive technology or a script, brings the page to the transport's own place. On a phone-width view
  under about 450 px high (a landscape phone, or a desktop window at 200% or 400% zoom) the scrubber, 136 px tall, is
  taller than the room above an open sheet, so when it takes the focus there only part of it shows: about 77 px at
  320 × 256 (76.8 px measured with a country's sheet open; V2R0-3), and, by G7's accessibility review, 82.5% of it at
  667 × 375, 79.4% at 640 × 360 (a 1,280 × 720 window at 200%), 59.6% at 480 × 270 (1,920 × 1,080 at 400%) and 42% at
  341 × 192 (1,366 × 768 at 400%), as under a country's sheet on the page as built (RA-G7R0-2). Under the end card the
  page as built showed less of it, down to none: from the page's top 0% at 667 × 375 and 640 × 360, 10.1% at 480 × 270,
  21.5% at 341 × 192 and 12.1% at 320 × 256, and from the page's end 22.9% to 42.4%, where it now shows 82.7%, 79.4%,
  59.6%, 42.4% and 56.5% at those five sizes (RA-G7R1-1). At 341 × 192 the room above a country's sheet is about 58 px:
  no control is wholly hidden there (one was as built), but in a Tab pass the sheet's top cuts the focus ring of 15 of
  21 stops, and a few stops show only 87% to 96% of their area (RA-G7R0-5). At 341 × 192 with the end card open, focused
  by script in reverse order, four stops show 88% to 96% of their area above the card; after the card closes by Tab the
  floating pill covers 12% of the scrubber's box (5.4% after Shift+Tab); and after the close Shift+Tab cuts the focus
  ring of 13 of 39 stops at 667 × 375 and 10 at 341 × 192, none wholly hidden (RA-G7R3-2). In a running exercise at
  699 × 760 with a country's sheet open, a decision's **Reason** field on the desk (52 px) shows 31 px, with 20 px under
  the sheet, when it takes the focus by Tab or by script, since the browser scrolls a text field only as far as its
  caret; the same as built (RA-G7R0-2). At 320 × 256 the help button shows 18 of its 44 px above the open card, where a
  press opens the help. Two focus stops, the timeline's story markers and the scrubber, draw their focus ring as a
  box-shadow on an inner element (the marker's dot, the scrubber's handle), not as the 2 px outline, and by Tab the ring
  shows; on Shift+Tab rings can be cut at the view's top edge: in G7's round 2 accessibility review, in Shift+Tab passes
  after the card's close, at 5 of 39 stops at 375 × 760 and 699 × 760, 1 at 390 × 844 and 11 to 12 of 38 or 39 at
  320 × 256 and at 400% zoom, each control staying at least 96.6% shown (RA-G7R2-3). Both are older than stage 7
  (V2R0-5, as G7's accessibility review corrected it: RA-G7R0-1). No real phone and no screen reader was used: whether a
  screen reader's focus move counts as a keyboard move for E29's test, and whether its own scroll honours the page's
  scroll padding, was not tested; the room does not depend on the first.
- **Outside stage 7's changes** (the design's own findings, not built in stage 7). Three were faults of the page, which
  acceptance's first page step fixed (next item): on a phone the end card's own "Run 8 futures" button closed the card
  with no pill and left the focus on the page's body, so the card came back only with Replay; "/" with no sheet open on
  a phone left the Find field out of the view (at 837 px in a view of 760 px with the page at its top); and in your own
  run on a phone, keyboard focus that left New outbreak opened from a country sheet's quick start closed the drawer
  (E29), the sheet came back, the page scrolled to the map and the focus stayed on a control outside the window (SK1-7).
  The card's closing by keyboard is silent and the pill has no description: either would need a new string (SK2-9).
- **At acceptance: the focus fixes** (20 and 21 November 2026). At the user's request of 20 November acceptance's first
  page step fixed the three faults of the item above, and at the user's request of 21 November its second page step
  fixed three of the same kind that the first step's verifiers had found from 700 px wide, each also on the page as
  built at G7: "/" could leave the Find field outside the window (720.2 to 752.2 px in a 720 px view at 1,280 × 720 from
  the page's top, 803.9 to 835.9 of 760 at 700 × 760, and above the view from the page's end); at about 700 px wide the
  card's own futures button left the focus on itself, scrolled out of the window (-275.9 to -243.9 px at 700 × 760); and
  at any width the "Was it luck?" panel's run button, pressed from the keyboard, gave its focus to the page's body while
  its futures ran, because it is disabled meanwhile. The verification of the first step found one more fault, which that
  step fixed: on a phone an end card shown again kept its own scroll, so its focused close button could lie outside the
  card's visible box (at -526.2 to -482.2 px against a box from 82.8 to 255.8 px at 320 × 256). No control, string, key,
  announcement or allow-list entry was added. As the page now stands:
  - **New outbreak from a phone sheet's quick start.** When keyboard focus leaves the drawer and the sheet comes back,
    the control that took the focus keeps it and is scrolled into view by the least scroll, above the sheet, whose room
    is set first; in this one route the page leaves the map's top above the view. On the page as built at G7 the focused
    control stood at 2,571 to 2,615 px in the 760 px view at 375 × 760 (2,705 to 2,749 px in the 256 px view at
    320 × 256); it now stands at 176 to 220 px (25 to 69 px at 320 × 256), about 8 px clear of the sheet (7.4 px at
    320 × 256).
  - **"/" on a phone** brings the Find field into view by the least scroll with no sheet open too, as it already brought
    it clear of an open sheet. On the page as built at G7, with the page at its top, the field stood at 836.9 px in the
    760 px view at 375 × 760 and at 942 px at 699 × 760; the page now moves 121 and 226 px there. With a sheet or the
    card open it moves as before.
  - **"/" from 700 px.** With no sheet open, the end card open or not, the page stays where it is when the field's box
    already stands whole in the view and clear of the floating Final edition pill; otherwise it moves by the least
    scroll that puts the field with its 2 px focus ring whole in the view and clear of the pill, rounded outward to a
    whole pixel, so that the page's scroll padding for the pill adds nothing. From the page's top with no card it moves
    78 px at 700 × 760, 35 px at 1,280 × 720 and none at 1,440 × 900. With the card open it moves 94 px at 700 × 760 and
    98 at 1,024 × 768, where the card stays below the view, 35 at 1,280 × 720, where the card's top stays in the view,
    and none at 768 × 1,024 and 1,440 × 900; the card stays open with its own scroll at 0. With the card closed and the
    pill floating, a field whole and clear of the pill does not move (at 1,024 × 768 and 1,280 × 720 the field and the
    pill never overlap across), and at 700 × 760 a field 12 px under the pill's top moves 14 px.
  - **The end card's futures button on a phone** ("Run 8 futures", "Run 8 replays" in a disease run) closes the card as
    a keyboard move away from it does: the Final edition pill floats, with no arrow, and brings the card back. The
    futures run and the page makes its scroll to them as before, which ends lower by the floating pill's room (2,382 px
    against 2,314 at 375 × 760), and the focus goes to the futures panel, "Was it luck?", a region named by its heading,
    since the panel's own button is disabled while its futures run and a disabled control's focus falls to the page's
    body. The panel takes `tabindex="-1"` while it holds the focus and keeps it through a return to the window from
    another app or tab, which gives it the focus back; any other blur removes it, and so does that return when the focus
    was moved elsewhere meanwhile. Tab from the panel reaches its run button. On the page as built at G7 the card closed
    with no pill and the focus fell to the page's body.
  - **The end card's futures button from 700 px** keeps the focus, the card staying open, wherever the page's scroll to
    the futures leaves the button wholly in the view and shown (the smoke's point test); only where it would not does
    the panel take the focus by the same rule as on a phone, the card still open. The page decides at the press, from
    where its own scroll will leave the button: it makes the same scroll at once and undoes it before any frame, so
    nothing moves, and it decides only when the button held the focus, so a click on it by script with the focus
    elsewhere moves no focus. The futures and the page's scroll are as before. In the scan of the second step's fix
    round (one page per height at the zombie demo's end, widths walked upward, the page at its top and then at its end,
    by Enter and by a press) the panel took the focus in exactly the 456 cells where the button ended not wholly in the
    view on the page before that step: every width from 700 to 1,099 px on views 720, 760 and 900 px high (wholly above
    the view, as at -275.9 to -243.9 px at 700 × 760, apart from widths from about 960 px at 900 px high, where only its
    top was cut, by about 10 to 26 px), 700 to 716 px wide at 1,024 px high (its top cut by 1.5 to 11.9 px), and
    768 × 1,024 with touch (-128 to -84 px); from 1,100 px wide, none. That is the usual case, not a fixed band: where
    the page stood before counts, so a button focused from the page's end with no scroll, as assistive technology may
    focus it, also ended out of the view at 1,280 × 720 and 1,366 × 768 (its top at -113.9 and -123.9 px), and the rule
    gives the panel the focus there too; so it does at short heights from 1,100 px wide when the button is pressed from
    the page's end (at 1,100 × 600, 1,280 × 600, 1,366 × 650 and 1,440 × 700 it ended at -77.4, -114.4, -187.4 and
    -154.2 px), with the panel's top in view (SK1-A0-2).
  - **The panel's run button** ("Run 10 futures", "Run 8 futures" on a phone; in a disease run "Run 10 replays", "Run 8
    replays" on a phone), pressed by key or by a pointer at any width, gives its focus to the panel by the same rule
    while its futures run; once they end, Tab reaches the button and then the next stop. On the page as built at G7 the
    focus fell to the page's body for the whole run, and Tab from there went past the button.
  - **The end card shown again on a phone.** When the card comes back with no first control to focus (by the pill, at
    the run's next end after Replay, or after a country opened from a route step or a board row is closed), it opens at
    the top of its own scroll, where its close button stands, so that the button that takes the focus shows inside it:
    at 242 to 286 px in a card box from 234 to 760 px at 375 × 760, and at 90.8 to 134.8 px in 82.8 to 255.8 at
    320 × 256. Not in the true map's strip, which does not scroll, nor where a first control is given (the reveal list's
    button under fog). Nothing changes from 700 px, and at 699 × 760 the card does not scroll.
  - **The docked transport in the page's first 0.6 s.** The rule that brings a focused transport control above an open
    phone sheet now acts only after the page itself asked for the transport's place, in the first 0.6 s after the page
    loads too, so it no longer moves the page by itself then (47 px on the page as built at G7, with the page's clock
    shifted to read 100 ms) (RI-G7R3-1).
- **After the final reviews: acceptance's fix round 1** (22 November 2026). As the page now stands:
  - **Esc or × back to a phone sheet's quick start.** When New outbreak, opened from a country sheet's quick start,
    closes by Esc or ×, the focus goes back to the quick start, which is now scrolled into view by the least scroll
    inside the returned sheet's own scroll: at 320 × 256 it stood at 363.7 to 407.7 px in the 256 px view and now stands
    at 211.7 to 255.7 px, inside the sheet's box (79.8 to 255.8 px), and at 667 × 375 with touch at 399.4 to 443.4 px
    and now at 331.4 to 375.4 px. The page's own scroll is unchanged (SK1-A0-1).
  - **Leaving the true map's strip on a phone.** Fog of war or F from the strip brings the official figures and the card
    back over the page; a focus that stood outside the card, as on Fog of war itself, now goes to the card's toggle, as
    the banner's Show official figures does: 3 of 3 probe points shown at the four phone sizes, where the focus had
    stayed under the card (U3A-2).
  - **The panel near the view's top.** From 700 px, when the panel's run button hands the focus to the panel, the panel
    now comes into view by the least scroll where it fits the view: in a COVID-19-like run loaded from a scenario code
    (decoded first), at 1,280 × 720 its top moved from -249.1 to -0.1 px, at 1,100 × 720 from -286.2 to -0.2 px and at
    1,440 × 900 from -6.5 to -0.5 px, and at the zombie demo's end from -57.8 to 0.2 px at 1,280 × 720 and from -94.3 to
    -0.3 px at 1,100 × 720 (U2A-1, RID-A1-7). The scroll counts the floating Final edition pill's scroll padding, so
    with the pill floating it moves a panel that already stood whole: by 28 px at 768 × 1,024 with touch and by 38 px at
    700 × 760, where the grown panel's foot then meets the pill again (SK1-A1-4).
  - **Fog of war's note** opens above the map's tools, and where they stood in the view the page now scrolls by what the
    note adds, so that the Fog of war button, the transport and Ready's cue keep their place: on the page before the
    round the button moved, in Ready and mid-run, 64.2 px at 1,280, 1,366 and 1,440 px wide, 82.4 px at 1,100 × 720 and
    700 × 760, 130.1 to 145.7 px at 768 × 1,024 with touch and 169.2 px at 375 × 760 with touch, and it now moves 0.1 to
    0.7 px (-0.6 px with the tools' top above the view), so a second press lands on the same button (U3A-1; R-A's
    figures, RA-A1-4). That second press, which switches fog off, closes the note, and the button then moves up by the
    note's height (64.2, 100.1 to 115.7 and 138.2 px), as on the page before; the focus stays on it with its ring whole.
  - **A swipe that leans sideways first.** On touch, a swipe whose first move leans sideways past 8 px, which the page
    then takes for a scroll, no longer moves a lever: the value goes back before the change (rcU6-1's last part). A
    sideways lead of 16 px is still a drag that sets the lever. As fix round 1 built it, the put-back on New outbreak's
    Stay-at-home row in its disease form marked the form as changed (its source line said so); since fix round 2 the
    value is said again only where it had moved, and on New outbreak's start and disease levers the form's source line,
    its message and its record of set orders go back to where they stood at the touch's start (RIS-A1-1, RR1-1); on the
    way that line, a status region, changes twice, as "Announcements" below records (RA-A2-2).
  - **Stay-at-home's row under 370 px.** The lever's name takes its own line above the slider, so that the four tick
    labels stand at their stops, apart and inside the row, where they stood up to 38.2 px off; the row is 59.6 px tall
    with touch and 53.6 px with a mouse, where it was 44 (rcU6-7's last part).
  - **The timeline's In hiding band** at a fog run's end, where the zombie strain hides, reads "In hiding (true)", as
    the other true bands do, by the user's answer of 22 November; during fog play it is hidden and plain, and with fog
    switched off at the end it reads "In hiding" (FW-4).
  - Two levers changed within a moment of each other at day 0 now both keep their change (C1A-1), a code link on a
    desktop at least 1,100 px wide brings Play and the Ready cue's Set into view (U2A-2; since fix round 2 once the
    page's layout has settled, and only if the reader has not moved the page; fix round 5, below, gives the rule for a
    focused control), and a plan back from New outbreak is checked again (C4A-1). No control, key or announcement was
    added.
- **After the reviews of fix round 1: acceptance's fix round 2** (23 November 2026). As the page now stands:
  - **A code link opened fresh.** On a desktop from 1,100 px wide, Ready's scroll for a code link now waits until the
    page's layout has settled (the fonts loaded, then the cue's Set still for two frames, at most 30), and acts only if
    the page is still in Ready and the reader has not moved it (no wheel, touch, press or key, even one that moves
    nothing, and the page's scroll unchanged); a hash change on a loaded page acts at once; and fix rounds 3 to 5,
    below, give the rule for a focused control. Before, it measured the page while its fonts loaded: at 1,366 × 768 it
    left Set at 756.5 to 780.5 px of 768, at 1,366 × 740 at 727.5 to 751.5 px of 740, and at 1,100 × 768 it did not
    scroll (Set at 757.6 to 781.6 px of 768); now Set stands at 720.5 to 744.5, 710.5 to 734.5 and 741.6 to 765.6 px, on
    the offline file and the fragment alike. With the focus on the page's body it stays there (SK1-A1-1).
  - **A leaning swipe on Stay-at-home.** In New outbreak's disease form, a swipe on a lever, Stay-at-home's row among
    them, that leans sideways first and that the page takes for a scroll now leaves the form's source line and settings
    as they were, so that preset 1's card, chosen afterwards, still gives its own Stay-at-home level (RIS-A1-1, RR1-1).
  - U14-26, U14-28 and U14-31 took the steps given under "How it is checked", and U14-20 waits for New outbreak's own
    first focus before its Esc, with no assertion changed. No control, key or announcement was added.
- **After the reviews of fix round 2: acceptance's fix round 3** (24 November 2026). As the page now stands:
  - **A code link and the focus.** As fix round 3 left it, Ready's scroll for a code link opened fresh also acted only
    while the keyboard focus was still on the page's body (fix round 5, below, narrowed the test to a focused control
    that stands in the view), so a control that took the focus during the settle with no key (from assistive technology,
    an entry from the browser's own controls or a script) kept its place. With the first stop, the skip link, focused by
    script at the load, the page had scrolled to 94, 104, 101, 64 and 16 px at 1,366 × 768, 1,366 × 740, 1,280 × 720,
    1,100 × 720 and 1,100 × 768, which left the link above the view or, at 1,100 × 768, cut at its top (its box at -8 to
    32.3 px), a regression of fix round 2 against the page as built at G7; now the page stays at 0 and the link stands
    whole at 8 to 48.3 px at all five, on the offline file and the fragment alike, and a plain load is unchanged
    (RA-A2-1).
  - U14-26 and U14-31 took the steps given under "How it is checked". No control, key or announcement was added.
- **After the reviews of fix round 3: acceptance's fix round 4, the bounded last round** (24 November 2026). As the page
  now stands:
  - **A hash change and the focus.** A hash change on a loaded page, as the address bar, Back and Forward between two
    code links or assistive technology make it, took, as fix round 4 left it, Ready's scroll only while the keyboard
    focus was on the page's body or on no element, as a code link opened fresh did from fix round 3: the test stands in
    the one function that both use (RF-A3-1, SK1-A3-1, SK2-A3-1, RA-A3-1), and fix round 5, below, narrowed it. From fix
    round 1 on, a hash change had scrolled the page whatever held the focus, a regression against the page as built at
    G7: after one Tab to the skip link and a hash change, the page moved 94, 101, 16 and 64 px at 1,366 × 768,
    1,280 × 720, 1,100 × 768 and 1,100 × 720 and left the link at -86 to -45.7, -93 to -52.7, -8 to 32.3 (cut) and -56
    to -15.7 px, wholly above the view at three of the four, so that on a return to the window a screen reader named a
    control that could not be seen; with the guide button focused, another page in front, a hash change and the return,
    the button ended at -72 to -40, -79 to -47, 6 to 38 and -42 to -10 px. Now the page stays at 0, the link at 8 to
    48.3 px and the button at 22 to 54 px at all four sizes, as on the page as built at G7; with the focus on the page's
    body a hash change still brings Play and the cue's Set into view, and fresh loads, 1,440 × 900 and 1,920 × 1,080 are
    unchanged.
  - U14-31 took the step given under "How it is checked". No control, key or announcement was added.
- **After the reviews of fix round 4: acceptance's fix round 5, the extra round** (25 November 2026, by the user's
  answer of that day). As the page now stands:
  - **Ready's scroll for a code link.** From 1,100 px wide, where Play or the cue's Set stands below the view, a code
    link opened fresh and a hash change on a loaded page (the address bar, Back and Forward between two code links, or
    assistive technology) take Ready's scroll unless a focused control other than Play and the cue's Set is rendered and
    stands in the view, if only in part; a control that the new run hides, one out of the view, the page's body and the
    main region, where the skip link's press puts the focus, do not stop it (SK1-A4-1, RF-A4-5, RA-A4-5). So a hash
    change with Play focused and the page at its top, which on the page before the round left the page at 0, with Play
    at 778.7 to 810.7 px at 1,366 × 768, 737.7 to 769.7 px at 1,280 × 720 and 700.6 to 732.6 px at 1,100 × 768 and
    1,100 × 720, and Set below the view or cut, now takes it to 94, 101, 16 and 64 px with the focus on Play, Play at
    684.7 to 716.7, 636.7 to 668.7, 684.6 to 716.6 and 636.6 to 668.6 px and Set at 720.5 to 744.5, 672.5 to 696.5,
    741.6 to 765.6 and 693.6 to 717.6 px, whole. So does one with the end card's close button or its futures button
    focused, which the new run hides, so that the focus falls to the page's body, and one after the skip link's press,
    with the focus on the main region.
  - **The focused control.** From 1,100 px wide, outside an exercise and the reload cover, after a code link opened
    fresh that nobody has moved, and after a hash change to a code or to the address with no code, Back and Forward
    included, the page waits until the focused control has stood still for two frames (at most 30) and, where its box is
    not wholly in the view, brings it into view by the least scroll, with its focus ring; this comes last (RF-A4-1,
    SK2-A4-2). The browser restores an entry's place itself, and Ready's scroll had set that place for an entry that a
    code link opened fresh, or that a hash change made with the focus on the page's body, a regression of fix round 1
    against the page as built at G7: after Back, made after one Tab to the skip link from the page's top, the page had
    stood at 94, 101, 16 and 64 px at 1,366 × 768, 1,280 × 720, 1,100 × 768 and 1,100 × 720, with the link at -86 to
    -45.7, -93 to -52.7 and -56 to -15.7 px, wholly above the view, its focus hidden, at the first, second and fourth,
    and at -8 to 32.3 px, cut, at the third. Now the page stands at 4 px and the link whole and shown at 4 to 44.3 px at
    all four. The link stands whole, too, after Back to an entry of the run's own code, after Back to the address with
    no code left 500 px down (where it had stood at -492 to -451.7 px), and after Forward. The futures panel's run
    button, focused below the view at a hash change or by script at the load, now stands whole (at 731.4 to 763.4, 683.3
    to 715.3, 731.9 to 763.9 and 683.9 to 715.9 px), and the guide button, focused with the page at 600 px, at 4 to
    36 px after a hash change. It does nothing with the focus on the page's body or on the main region, or once the
    reader has scrolled meanwhile (a wheel up or down or a finger's move). At 1,440 × 900 and 1,920 × 1,080, with fog of
    war's note closed and the Table off, a fresh link, a hash change from the page's top and Back to a code's entry left
    at its top leave the page at 0 as before where the focused control, if there is one, stands whole in the view; one
    that does not is brought in at those two sizes too (after Back to the address with no code left 500 px down, at
    1,440 × 900, the page now stands at 4 px, where it had stood at 500). 1,024 × 768 and 768 × 1,024 are unchanged.
  - U14-31 took the steps given under "How it is checked". No control, key or announcement was added.
- **What acceptance's focus fixes left** (by the verifiers' measurements; SPEC A39 records the rest, and "What the two
  checks leave out" names what no step sees):
  - After the card's futures button on a phone the focused panel (about 436 px tall at 375 × 760) shows with its
    heading, and its lower part lies under the floating pill and the docked transport at the four sizes: 2.4.11 is met,
    but not stage 7's stricter test of a box clear of the pill and the dock (V1R0-4). Under reduced motion the page then
    jumps twice, both instantly, to 2,382 px and then 2,443 px at 375 × 760 (2,314 on the page as built at G7), because
    the dock's 0.6 s rule acts once the futures' scroll docks the transport (V2R0-4). By a press from the place where
    U14-28's Enter route leaves the page, at 320 × 256 the panel (474.2 px tall) stands with its top 279.4 px above the
    view, which the page does not scroll since the panel already meets the view, as on the page before the second step.
  - After the panel's run button on a phone with no card open, the focused panel's lower part lies under the docked
    transport (13.7% of its box at 375 × 760 and 390 × 844, 13.9% at 699 × 760, its foot 9 px under the view at 375 and
    390 px), and at 320 × 256 and at 400% zoom it stands at -208.2 to 266 px, its heading above the view and 1 of 5
    points shown, on the route the reviewer measured: 2.4.11 is met (RA-A0-2). By another route (the card closed by ×,
    the run button focused, which scrolls it into view, and pressed by Enter) the docked transport covers 3.8% and 3.9%
    of the panel at 375 × 760 and 390 × 844, its foot 43 px inside the view, and 11.8% at 699 × 760, and at 320 × 256
    the panel stands at -261.4 to 212.8 px with 2 of 5 points shown (RID-A1-6).
  - From 700 px, inside the band, the panel grows after the page's scroll while its futures run, so its foot and its
    focus ring end under the view in every band cell without touch, by up to 39.7 px; its top is always inside the view
    (311.9 to 626.3 px) (V1R0-5). Outside the band the button keeps the focus as before.
  - Focus rings cut at the view's edge, each control shown: on a phone "/" with no sheet open leaves the Find field's
    2 px outline cut at the view's edge (in all 18 cases measured at six sizes); after New outbreak's route by Tab
    forwards the skip link's ring is cut 4 px at the top; and the panel's ring is cut at all six phone sizes (it is
    taller than the view at 320 × 256 and at 400% zoom, and elsewhere meets the pill or the docked transport). From
    700 px a move of "/" keeps the field's ring whole, but a field whose box already stands whole stays put with its
    ring cut (V2R0-3). After Esc or × back to a phone sheet's quick start the button's box is whole inside the sheet,
    but its 2 px outline, 2 px out, is cut at its foot by the sheet's own scroll box (211.7 to 255.7 px against the
    sheet's end at 256 at 320 × 256 and at 400% zoom; 331.4 to 375.4 px of 375 at 667 × 375 with touch), the focus shown
    on three sides (RA-A1-1). From 700 px the panel's least scroll brings its top to the view's top (0.2 px at
    1,280 × 720, -0.3 px at 1,100 × 720), so its ring is cut there on the Enter route, the panel whole (RA-A1-2). After
    a code link opened fresh at 1,100 × 768, where the page settles at 16 px (36 px with a disease code), the first Tab
    from the page's body puts the page at 8 px and the skip link at 0 to 40.3 px, so its 2 px outline, 2 px out, is cut
    4 px at the top, the ring shown on three sides, where on the page as built at G7 and after fix round 1 the page
    stood at 0 there and the ring was whole (RA-A2-3). After Ready's scroll for a code link the cue's Set at 1,100 × 768
    (741.6 to 765.6 px of 768) and the cue's next control, its exercise link, at 1,280 × 720 (693.7 to 717.7 px of 720)
    are whole, the 2 px ring of each, 2 px out, cut at the view's foot when it takes the focus (RA-A5-4).
  - On a phone the end card now always comes back at the top of its own scroll, so a reader who had scrolled it loses
    that place; the card can scroll 192 px at 375 × 760, 95 at 390 × 844, 617 at 320 × 256 and 267 at 667 × 375. That is
    the cost of keeping the close button, which U7-10 pins, as the control that takes the focus on the card's return
    (V2R2-1).
  - With the card still open on a phone, the panel's run button can be pressed above the card, by a tap or by a focus
    from assistive technology and Enter (with no Tab the card stays): the panel then takes the focus with its top above
    the view and its foot under the card, shown in part only (-130.9 to 266.5 px, the card's top at 228, at 375 × 760;
    -319.4 to 115.6 px at 320 × 256 and at 400% zoom), where the page before the second step gave the body (V2R1-1).
  - From 700 px, in the band, the focus rests outside the card, on the panel or on its run button, and Esc closes the
    card without moving it, as Esc always did for a focus outside the card. In 30 fresh runs at 700 × 760, 768 × 1,024
    with touch, 1,024 × 768 and 880 × 900 the focus stayed shown, held by the browser's scroll anchoring; once, in a
    rare end state seen in 2 of about 250 fresh pages, Tab and then Esc at 700 × 760 left the run button out of the view
    (V2R1-2). In the band, too, Tab from the panel reaches its run button and then leaves the page with the card still
    open, where on the page before the focus stayed on the card's button and Tab went on to the card's close button;
    Shift+Tab leads back (RA-A0-1).
  - Left by the fix round after the final reviews: on a phone-width view under about 420 px high, a tapped country's
    Ground flights and Seal borders can lie below the sheet's visible part until the sheet is scrolled (368 to 412 px
    against a 375 px view at 667 × 375 in a disease run; 279 to 323 px in a zombie run and 363 to 407 px in a disease
    run against 256 px at 320 × 256 and at 400% zoom; and in the zombie demo, the page's first view, where the sheet's
    own quick start stands above them, at 418.2 to 462.2 px against 375 at 667 × 375 with touch for the countries
    tested, one of them at 451.4 to 495.4, and at 382.5 to 459.7 px against 256 at 320 × 256), since a fix needs a new
    layout rule (C6A-1, RID-A1-5).
  - Left by the reviews of fix round 1: after the demo's quick start from 700 to 1,099 px wide on short views the
    focused Play was measured cut at the view's top (-22.9 to 9.1 px at 820 × 640, as on the page as built at G7; -5.8
    to 26.2 px at 1,000 × 600, where G7's page left it wholly above the view; -2 to 42 px at 900 × 700 with touch),
    though after a plain Start it is whole (548.1 to 580.1 px at 820 × 640); no check covers these sizes (RF-A1-5). A
    later review could not reproduce those figures: by a press and by Enter, for ten countries, with the demo paused at
    load or after 6 to 15 s, from the page's top or its end, Play's box was whole every time (its top at 0.1 to 48.1 px
    at 820 × 640, 0.2 and 7.2 px at 1,000 × 600, and 1 and 4 px at 900 × 700 with touch), though at 820 × 640, for some
    countries, it stands at the view's very top with its ring cut (RID-A2-3). Left by fix round 2: a code link's Ready
    scroll waits until the layout has settled, so if the reader scrolls, presses or types before then (even a wheel
    event or a press that moves nothing), the page stays where it is, and Play and the cue's Set can stand wholly below
    the view, as on the page as built at G7 (Play at 778.7 to 810.7 px and Set at 814.5 to 838.5 px of 768 at
    1,366 × 768, and likewise at 1,366 × 740 and 1,280 × 720), or Set cut (757.6 to 781.6 px of 768 at 1,100 × 768)
    (RID-A2-2, RA-A2-4). Left by fix round 3: a focus that leaves the page's body during that settle and comes back to
    it before Ready measures does not stop the scroll, which then hides no focused control. The two limits that fix
    round 4 left, a control focused near the top above the view or cut after Back or Forward to an entry whose place
    Ready's scroll had set, and Play and Set below the view after a hash change with Play focused or with a control
    focused that the new run hides, were fixed by fix round 5 outside an exercise (above). Left by fix round 5, from
    1,100 px wide: where the focused control and Play and the cue's Set cannot all stand whole in the view, the control
    does and Play and Set may stand below it, which is the rule and not a fault (after Back with the skip link focused,
    Play at 774.7 to 806.7 and Set at 810.5 to 834.5 px of 768 at 1,366 × 768, at 733.7 to 765.7 and 769.5 to 793.5 px
    of 720 at 1,280 × 720, and at 696.6 to 728.6 and 753.6 to 777.6 px at 1,100 × 768 and 1,100 × 720; and a hash change
    from the page's top after one Tab to the skip link leaves the page at 0, as on the page as built at G7, with Play
    and Set where they stood there); while another focused control stands in the view Ready's scroll is skipped, so Play
    and Set may stand below the view even where all would fit, as on the page as built at G7 (RF-A5-2, RIS-A5-3); a
    reader's own scroll, by a wheel up or down or a finger's move, while the page waits for the focused control to stand
    still stops it, and a scroll by a key, by the scroll bar or by a script in that wait is not seen as the reader's and
    may be undone, as a script's scroll was when measured (SK2-A5-4, RA-A5-2, RID-A5-4); a focused control that stands
    whole in the view with only its focus ring cut does not move, and one taller than the view needs only to meet it; a
    heading or region that the page itself focuses counts as a focused control, so after a press on the futures panel's
    run button, which gives the panel the focus, a hash change or Back may bring the panel into view and take the map
    wholly or partly out of it, which the page before that round and the page as built at G7 did not do, and with the
    focus on the country's name, in the view, Ready's scroll is skipped, so that Play and Set can stand below the view
    as on the page as built at G7 (SK1-A5-3); an address whose hash is no scenario code is outside the rule, as on the
    page as built at G7 (RF-A5-4, RA-A5-3); and under 1,100 px wide neither this nor Ready's scroll for a code link
    acts. Of the reviews after fix round 4, RA-A4-4, an older fault that the package did not change, and RA-A4-6, whose
    rule for the whole page is not taken, go to the record as they are.
  - Left in an exercise, by the user's answer of 25 November 2026: there, as under the reload cover, the handler of a
    hash change returns first, so neither Ready's scroll nor the rule for the focused control acts. From 1,100 px wide,
    with a code link opened, a hash change to a second code, an exercise started, the page at its top and the skip link
    focused, Back lets the browser restore the first entry's place, and the link can end wholly above the view (at -86
    to -45.7, -93 to -52.7 and -56 to -15.7 px at 1,366 × 768, 1,280 × 720 and 1,100 × 720, the page at 94, 101 and
    64 px); at these sizes the page as built at G7 stays at its top with the link whole, so this is a regression against
    G7 (SK2-A5-2, RID-A5-2, RID-A5-3).
- **New outbreak at 375 × 667.** Its last lever needs one scroll.
- **The tiles' row under text spacing.** Since stage 7 the disease tiles' sub-lines keep a room sized on the widest
  figures the page can print at the present width. Under WCAG 1.4.12's text-spacing overrides the room grows with the
  text and nothing is clipped, but at about 375 px with fog off the row is a line taller than a COVID-19-like run needs
  there (268.3 px against 251; V2R4-3). U14-30 checks the row without the overrides; under them the gated check is
  U12-8, which passes, and the figures above are the verifier's probe. SPEC A39 gives the row's other figures.
- **Focus partly cut.** Find by Enter leaves the Find field partly above the view at 1,099 × 700 (5 of 32 px) and at
  1,024 × 768 with touch (22 of 44 px) (RA-G5R2-2, RA-G5R3-2; before the package the field left the view). After Esc on
  a country opened from a Table row, the row stands flush with the view's top edge and its focus ring is cut
  (RI-G5R3-2).
- **Order by mouse.** From 700 px, "Random by air traffic" is drawn above the patient-zero list while Tab reaches it
  after the list (RA-G5R1-4).
- **Announcements.** A choice of a disease card, by click or by arrow key, updates two polite live regions at once, so
  the preset's name can be said twice, or one line lost on some screen readers (RA-G5R0-7, RA-G5R1-7). A Ready lever
  moved by key says its new level twice (RA-G5R0-12). Under 4.1.3 (status messages), too: since acceptance's fix round 2
  a leaning swipe on one of New outbreak's levers that changes nothing changes New outbreak's source line, a status
  region, twice, first to "Your changes." and then back to the line it held, so a screen reader that follows the region
  may say both; the final state is right (on the page as built at G7 it changed once and left the form marked as
  changed), and screen readers' own touch modes do not send such raw swipes (RA-A2-2).
- **The timeline's text table at a fog run's end.** The chart then shows the true series, while the weekly table (E14)
  holds the official figures only; the end card's "In truth" totals give the final figures (RA-G5R0-9; the gap is older
  than package 14).
- **Trace against untouched land on the map.** Its contrast fell from 1.71:1 to 1.38:1 in light and from 1.72:1 to
  1.42:1 in dark, the cost of the wider step between Trace and Spreading (1.42:1 to 1.75:1). It was under 3:1 against
  land before and after; a country's stage is also in the Table, the tooltip and the panel (RA-G4R0-5).
- **"All five"**, the button on the run label, has no description (RA-G1R4-4, in part).
- **The true-map toggle in an exercise.** Once the true map is on, the exercise reveal sheet's button still reads "Hide
  the true map", where the debrief bar and a fog run's toggle read "Back to official figures": one function under two
  names, which R-A notes under 3.2.4 (consistent identification). U10-4 pins that label, so the fix round left it
  (rcU6-2, in part).
- **The saved report's chart.** The chart's size on a phone was fixed in the page's own report sheet only. In a saved
  report file it is as before, because its styles sit in the report's header, which P11-X6 pins (RA-G3R3-4, in part).
  The table above the chart gives the same figures.
- **The report under Large text.** With its figures at 32 px the report's week-by-week table can be wider than its
  880 px column (up to 940 px at 1,280 × 720 and 1,440 × 900), so its last column, Decisions, is cut until the table is
  scrolled sideways, with no scroll bar shown on many systems. Its fix needs the exercise's own file, so acceptance's
  fix round left it (U5A-2).
- **Not tested**: everything in section 7's matrix, as before. For package 14's states its testers should add a real
  phone and tablet (the 44 px targets, a swipe that starts on a lever, the country sheet and the end card) and a screen
  reader on the chooser's names, the reload cover, the turn strip, the result sentence's announcements, the end card's
  close by keyboard, the futures panel taking the focus and the repeats above. Package 14's states with a held-out
  disease preset checked were not scanned: the accessibility checks choose only the two in-sample presets, and those
  cards share the scanned presets' markup.

### 10.5 What package 14 changed in package 12's fixes

- **E7.** The guide button's name is "How it works" at every width (no "Guide" under 480 px), on the button, in the
  help's link and for shortcut G; its tooltip is "How it works (G)". U-1 and U-5 were re-pinned to it.
- **E29.** The drawer and the help still close when keyboard focus leaves them. A click or tap outside them now closes
  them too, on a cover (U14-8, U14-26). Since stage 7 the same test also closes a phone's open end card, with the focus
  left where it landed and the Final edition pill as the way back (U14-28, 10.4).
- **The resume banner** of sections 1, 5 and 9 is now the reload cover of 10.1. U12-4's resume state and U12-9 changed
  with it. The best-practice results that sections 5 and 9 record for the banner were not assessed again for the cover
  (10.2).
- **E23.** The masthead's line was reworded for the five simulations; E23's and U12-8's checks follow it.
- **The true-map toggle.** U6-6's and U8-3's checks read its state from its label and require that it carries no
  `aria-pressed`.

Every changed check is named in SPEC A39.
