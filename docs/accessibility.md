# Zed Atlas: accessibility

Status: **final for package 12** (plan §4, §9 step 5). Builder A wrote it at step 4 (gate G3) and kept it current
through the G3 review's fix rounds; builder I completed it after the review's third round, which found no MUST or SHOULD
accessibility defect (R-A) and left the presentation items of §8 open. The final review (2026-10-22) then found one
failure, of 2.4.11 (focus going from the setup drawer or the help onto controls hidden under them), and smaller defects;
each was reproduced by a skeptic panel and fixed with a check that fails before the fix and passes after it (E29 to E33,
and additions to E5, E10, E23 and K20 below), and the third round's open items were fixed with them (§8). Results are those
of G3's last run (the tree committed as `7256ead`) with the final review's runs; the acceptance runs (plan §10.1) repeat
them: three on `0da78fd` (2026-10-22), each passing, with the node counts of §5 that differed given beside G3's.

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
| 2.4.11 Focus not obscured (minimum) | AA | Supports | Scroll padding for the docked transport (measured) and the sticky heads and feet of the drawer, the phone sheets and the guide (E8, E21), and for the Table's sticky column heads (E28); on a phone, a control that took focus just before the transport docks is brought clear of it (E8); the setup drawer and the help close when keyboard focus leaves them (E29, final review: before, Tab past the drawer's last control or Shift+Tab past its first stopped on controls entirely under the drawer or the help, which Esc could not reveal in place; at 37ea7c0 this criterion was not met there); U12-5's Tab passes, forwards and backwards, out of the open drawer and help too |
| 2.5.1 Pointer gestures | A | Supports | |
| 2.5.2 Pointer cancellation | A | Supports | |
| 2.5.3 Label in name | A | Supports | "How it works" / "Guide" and the continent buttons (E7); the Regions rows' names start with the region's name and hold every figure the row shows, in order (E22: pathogen mode's names had dropped the population, and the fog's rows in both modes the population and the chips' days). axe's experimental `label-content-name-mismatch` flags names that word figures in full (§5) |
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
| E7 | 2.5.3 | The guide button's name is its visible text ("How it works", "Guide" under 480 px); the continent buttons are "N. America (North America)" and "S. America (South America)" |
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
| E29 | 2.4.11 | The setup drawer and the help, non-modal layers fixed over the page, close when keyboard focus moves to an element outside them (Tab past the last control, Shift+Tab past the first, or back in from the browser's own controls), focus staying where it went; a pointer's focus (a click beside the drawer) and the page's own focus moves leave them open (final review: at 1,440 × 900 Tab past Start stopped on the masthead's buttons, the response sliders and the dispatches under the drawer, and Shift+Tab from the help on `#odds-run` under it; 390 × 844 likewise) |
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
