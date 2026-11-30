# Zed Atlas: the offline file

For the IT staff and the facilitators who run Zed Atlas on a locked-down network, such as a government estate of managed
Windows machines. It covers what the file is, how to check it, how to run it, what to ask IT, where an exercise is saved,
how to print and save, and what the page says when something is blocked. The essential steps are also in the file's own
help (the "?" button, section "This offline file"), for anyone who receives the HTML file alone.

Package 12 (`docs/package-12-plan.md`, §3.8) wrote this guide. Nothing in it was tested on Windows or in Edge: the
checks ran in headless Chrome on macOS (see "What was not tested" at the end).

## 1. What the file is

`zed-atlas-offline.html` is the whole of Zed Atlas in one English HTML file of 2,254,063 bytes: the zombie and the disease
(pathogen) models, fog of war, exercise mode and the guide, with its two libraries (d3 7.9.0 and topojson-client 3.1.0)
and its two fonts (Archivo and Newsreader) inside it.

- **It makes no network request.** A Content-Security-Policy in the file's head forbids every request
  (`default-src 'none'`), allows only the file's own 10 inline scripts (each by its SHA-256 hash), and allows fonts and
  images only from inside the file. It needs no internet connection, no server and no installation.
- **It is a training and tabletop-exercise tool, not a forecast.** Its virus is fictional, the disease mode's values are
  illustrative, and nothing it shows may be used to plan, predict or justify real decisions. The page states its intended
  use on the planner, the briefings, the after-action report and every copied or saved text.
- **It is the same page** as the viewer version (`dist/index.html`, built for a framed viewer), apart from the additions listed in §7: every
  run, scenario code and exercise record is the same. A record made in this file replays in the viewer's version and the
  reverse, in the same browser engine.
- **It is in English only.** Arabic and French were dropped for now by the user's decision of 2026-10-18.

Distributed with it:

| File | What it is |
|---|---|
| `zed-atlas-offline.html` | The page |
| `SHA256SUMS` | The SHA-256 of the page, of the two files below and of the viewer's version (`index.html`), one line each: 64 hexadecimal characters, two spaces, the file name |
| `zed-atlas-offline.cdx.json` | Its software bill of materials (CycloneDX 1.5 JSON): each vendored file as a component, with its package URL and version, SHA-256 and SHA-512 and licence, and, as d3's sub-components, the nine pieces of code it bundles under notices of their own (without versions; d3's other bundled modules, under d3's own licence, are not listed) |
| `zed-atlas-offline.headers.txt` | Two HTTP headers for an intranet web server (§3.2) |
| `docs/offline.md` | This guide |

The file's third-party code keeps its own licences: d3 and topojson-client under ISC (with the notices of the modules d3
bundles), Archivo and Newsreader under the SIL Open Font License 1.1. Their full texts are in a comment at the end of the
file. Zed Atlas's own licence, adopted by the author on 2026-10-23, is MIT for the code (`LICENSE`) and CC BY 4.0 for the documents and the project's own data, with the exceptions `NOTICE.md` states (no terms are asserted for `data/airports.json`, which ZDATA carries). Neither output yet carries the project's own notice, so `LICENSE` and `NOTICE.md` must accompany a distributed copy of either output.

## 2. Distributing and verifying it

### 2.1 Distribute it through an intranet or an approved file transfer, never by e-mail

The file has the shape that mail gateways and endpoint protection flag as HTML smuggling (MITRE ATT&CK T1027.006): one
large HTML file that holds large encoded blocks and can write downloads from a script (its Save buttons). A gateway may
quarantine it, strip it or rewrite it. Use an intranet page, a managed file share or an approved transfer service.

SharePoint Online downloads an `.html` file instead of opening it. That is fine: open the downloaded copy from disk.

### 2.2 Check its SHA-256 before use

Get `SHA256SUMS` by a route other than the file itself if you can (for example from the repository or from the person
who built it), so that one interception cannot change both. Then compute the file's hash and compare it with the line for
`zed-atlas-offline.html`.

In PowerShell:

```powershell
Get-FileHash -Algorithm SHA256 zed-atlas-offline.html
```

In Command Prompt:

```bat
certutil -hashfile zed-atlas-offline.html SHA256
```

PowerShell prints the hash in capitals; case does not matter. Older versions of `certutil` put spaces between the bytes;
ignore them. On macOS or Linux: `shasum -a 256 zed-atlas-offline.html`, or, where GNU coreutils is installed and in the
folder that holds the files, `sha256sum -c --ignore-missing SHA256SUMS`.

**If the hash differs, do not use the file.** A copy that an editor, a gateway or a transfer tool re-saved with Windows
line endings (CRLF) fails the check even though it may still run: fetch a fresh copy. Git keeps the files byte for byte
on every checkout, Git for Windows included, because `.gitattributes` marks them `-text` (no line-ending conversion).

### 2.3 For auditors: check what is inside it

From a checkout of the repository, at the commit the file was built from:

```sh
node tools/vendor-verify.mjs --offline dist/zed-atlas-offline.html
```

This extracts each library and font from the file and checks that they are exactly the vendored bytes recorded in
`vendor/manifest.json`. Those bytes were fetched once from the npm registry; each matched at least two published hashes
from separately operated services (the npm registry and jsDelivr, and cdnjs for d3), carried a valid npm registry
signature, and was at least 14 days old when fetched. That proves the bytes were not changed in transport or at a mirror;
it cannot prove that the original publication was honest (the registry signature and the 14-day rule are the only guards
against that). `npm run build` at the same commit gives the same bytes again, with `SOURCE_DATE_EPOCH` unset: the build takes no clock
or random input (a test builds twice on one machine and compares the bytes; a rebuild on another machine was not tried).
When `SOURCE_DATE_EPOCH` is set, as reproducible-build environments often do, the build uses it as the data's build time,
so the bytes, and every hash in `SHA256SUMS`, differ from the published ones: unset it to reproduce them.

## 3. Running it

### 3.1 From the local disk

Open the file in **Microsoft Edge or Google Chrome, version 111 or later** (from March 2023): double-click it, or drag it
onto the browser. The address bar shows a `file://` address, and the page opens on its demo outbreak.

- **Internet Explorer mode is not supported.** The file then shows "This page needs Microsoft Edge or Google Chrome,
  version 111 or later." at the top, and the page below it will not work. The same notice shows in any browser older
  than Chromium 111.
- **Other browsers** (Firefox, Safari) were not tested. Exercise records replay exactly only in the same browser engine:
  use one browser for every cell of an exercise.

### 3.2 From an intranet web server

Serve the file as `text/html; charset=utf-8`, and add the two headers in `zed-atlas-offline.headers.txt` to its response:
the same Content-Security-Policy as the file's own, plus `frame-ancestors 'self'` (which only a header can carry), and
`X-Content-Type-Options: nosniff`.

- **Do not add a stricter policy of the server's own**, such as `script-src 'self'`: it blocks the file's inline scripts,
  and the page shows its damaged-file notice (§6).
- **Serve it over HTTPS if you can.** On plain HTTP the page is not a secure context, so the browser's clipboard interface
  is missing and Copy selects the text for you to copy by hand instead (§5.2).

## 4. What to ask IT

The settings below are Chrome and Edge enterprise policies, or common hardening baselines such as the DISA STIG. Each
row says what the page does under it, and what to ask for.

| If this is set | What happens | What to do or ask IT |
|---|---|---|
| Scripts in local files are blocked | The damaged-file notice (§6), or with JavaScript off for all pages the JavaScript notice | Ask IT to allow this file's scripts, or to serve it from an intranet web server (§3.2) |
| `file://` addresses are on the `URLBlocklist` | The browser refuses to open the file | Ask IT to serve it from an intranet web server (§3.2) |
| The server sends its own Content-Security-Policy | The damaged-file notice | Serve it with the headers file's policy instead (§3.2) |
| `DownloadRestrictions` 3 (all downloads blocked) | Save report and Save record leave no file, silently; the page then says "If no file appeared, your organisation may block downloads: use Copy instead." | Use **Copy the record** and **Copy the report**, and paste into a document; or ask IT to allow downloads from this file |
| `DownloadRestrictions` 1 or 4 (dangerous or malicious files blocked) | The saved report (`.html`) may be blocked (untested) | Copy the report, or print it to PDF (§5.3) |
| `DefaultClipboardSetting` 2 (clipboard blocked), or a plain-HTTP intranet server | Copy cannot write to the clipboard: the page selects the text and says "Selected: press Ctrl+C or ⌘C" | Press Ctrl+C |
| Session-only site data (`DefaultCookiesSetting` 4, as some hardening baselines such as the DISA STIG set it) or `ClearBrowsingDataOnExit` | A saved exercise may be wiped when the browser closes | Copy the record at the end of each week (§5.1) |
| Site data blocked (`DefaultCookiesSetting` 2) | The page runs without storage; the exercise desk says "This browser blocks saving: copy the record at the end of each week." | As above |
| Edge's enhanced security mode (it turns the JavaScript JIT off) | Everything works, but the "Was it luck?" futures and exercise replays run 14 to 23 times slower, and the page shows the slow-engine notice. After a change during a run it reports one future, and checks the change against luck only when its button is pressed (§6) | Ask IT for an exception for this file's location, or accept the wait |
| Mail gateway or endpoint protection | The file is quarantined or altered in transit | Distribute it as §2.1 says, and check its hash (§2.2) |

## 5. Saved data, printing and saving

### 5.1 Where an exercise is saved, and who can read it

The page keeps a few settings and the current exercise in the browser's local storage, each key prefixed
`zed-offline-12.`: the theme, the speed, a dismissed demo banner, the fog-of-war choice, the single-key shortcuts switch,
and the exercise in progress (`zed-offline-12.exercise`, which holds its record). The exercise is written after every act
the room sees, so a reload or a tab closed by mistake loses nothing; the next time the file opens, a cover that fills
the window offers **Resume** or **Discard**; nothing shows through it, and no run is built under it.

- **Any other local HTML page in the same browser profile can read it.** Chrome and Edge give every `file://` page the
  same storage. After a session, clear it with the cover's **Discard** (pressed twice) or the exercise's **Leave**.
- **A policy may wipe it when the browser closes** (§4), and it lives in one browser on one machine.
- **The durable copy is the record**, not the storage: **Copy the record** (at any time) copies it, and **Save record**
  in the report sheet (after the reveal) writes it as `zed-atlas-record-<plan hash>.txt`. To continue from it later, or in
  another copy of the page, use **Open a plan or record** in New outbreak and paste it.
- **A later version of the offline file uses its own prefix** (package 13's would be `zed-offline-13.`), so it starts with
  no saved exercise: carry a session across with the record.

### 5.2 Copy

**Copy the record** works at any time, and **Copy the report** after the reveal. When the clipboard is refused or missing
(§3.2, §4), the page selects the text and says "Selected: press Ctrl+C or ⌘C". The scenario code's Copy in New outbreak
behaves the same way and announces its outcome.

### 5.3 Save and print

Save and Print are in the exercise **report sheet** (after the reveal), **Save plan** in the planner; they appear only when the page is
opened directly (as this file always is):

- **Save report** writes `zed-atlas-report-<plan hash>.html`: a static page that holds no script and makes no request
  (its own Content-Security-Policy is `default-src 'none'; style-src 'unsafe-inline'`). It opens from disk in a browser, with
  no network.
- **Save record** writes `zed-atlas-record-<plan hash>.txt`, the exercise's record (§5.1).
- After each Save the sheet says "If no file appeared, your organisation may block downloads: use Copy instead.", because
  a download blocked by policy fails without a message.
- **Print / Save as PDF** opens the browser's print dialog; the print stylesheet prints only the open sheet. Choose "Save
  as PDF" or "Microsoft Print to PDF" as the printer to keep a PDF. The browser's own Print command (Ctrl+P) does the same
  for any open sheet (the report, a briefing or the run sheet).

File names are plain ASCII. The record sheet (for pasting a record in) has no Save.

## 6. What the page says when something is wrong

These notices are in English and need no script, so they show even when the file's scripts cannot run.

| Notice | When | What to do |
|---|---|---|
| "This page needs Microsoft Edge or Google Chrome, version 111 or later." | An older browser, or Internet Explorer mode | Open the file in a current Edge or Chrome |
| "Zed Atlas needs JavaScript. If your organisation blocks scripts in local files, ask IT to allow this file, or to serve it from an intranet web server (see the instructions distributed with this file)." | JavaScript is turned off | Ask IT (§4) |
| "This file is incomplete or damaged, or its scripts were blocked. Download it again and compare its SHA-256 with the one published with it; if it matches, ask IT to allow this file's scripts (see the instructions distributed with this file)." | The file was cut short or altered (one changed byte in a script is enough: its hash no longer matches the policy, so the browser refuses to run it; the file's first script checks, once loading ends, that every later script ran, and writes this notice itself when the copy was cut before it), or a policy or a server blocked its scripts | Check the hash (§2.2); if it matches, ask IT (§4) |

**The slow-engine notice.** After it starts, the page times one piece of work it always does at start-up. When that takes
much longer than usual (as when Edge's enhanced security mode has turned the JIT off), a dismissible line at the top of
the side rail says: "Scripts are running slowly in this browser, perhaps because of a security setting. Futures and exercise replays will take longer." (in disease mode, "Replays and exercise replays will take longer."). Nothing is wrong with the file; the "Was it luck?" futures (replays in disease mode) and exercise replays will take longer (in a JIT-less test, ten futures took about 34 s instead of 1.5 s).
That start-up timing also decides how the page checks a change against luck. When you move a World response lever or give a country an order after day 0 of a run of your own (not in an exercise), the page normally runs five pairs of futures from that day (replays in disease mode), each pair with and without the change on the same luck, and the result sentence in the World response panel reports all five. When the start-up timing was slow, the page does not start the pairs on its own, whether or not the notice has been dismissed: the sentence reports one future, and a **Check against luck** button after the sentence runs the five pairs when pressed; **Cancel** takes its place while they run.
Two limits apply to the pairs in both versions of the page, and the viewer's version, which does not time its start-up, relies on them alone. Pairs that the page started on its own stop once they have used 8 s of computing time (time while the tab is hidden is not counted), or right after the first pair when five at that pace would use more; the sentence then reports one future, ends "Not checked against luck: this took too long." and offers the same button. Pairs started by the button stop in the same way at 90 s.
The start-up timing can also come out slow on a slow or busy machine, which then shows the notice too. **Dismiss notice**
closes it. Only the offline file has this check.

## 7. What the offline file adds to the page

- The three notices of §6 and the slow-engine notice.
- A section of the help, **This offline file**: a neutral map disclaimer ("This map and its names exist to run a fictional
  simulation. They take no position on the status, name or borders of any country or territory."); "Zed Atlas carries no
  WHO emblem and claims no endorsement by WHO or any government."; how to run and verify the file; what to do if it is
  blocked; the note on saved data; and the licences.
- Its own storage prefix, `zed-offline-12.` (§5.1).
- In the report sheet, as in any page opened directly: **Print / Save as PDF** and the line after a Save (§5.3).

Everything else, including every accessibility fix of package 12 (`docs/accessibility.md`), is the same in the viewer's
version.

## 8. What was not tested

The checks ran in headless Chrome on macOS: the file opened from `file://` with every network request blocked and
counted (none), Save, Copy and Print and their fallbacks (no clipboard, a refused clipboard, downloads denied, storage
blocked, the JIT turned off), the notices, and records that replay identically across the two versions. **None of the
following was tested**; they are the hand-off list for testers on the target machines:

- Windows 10 and 11; Edge Stable and Edge Extended Stable (Chromium 111 or later), and Chrome, on Windows;
- NVDA, JAWS and Narrator; Windows Voice Access or Dragon (with the single-key shortcuts on and off);
- a Windows contrast theme; 200% and 400% zoom, and Windows Magnifier at 200–400% over the map tooltip and the story tip;
- AZERTY and Arabic keyboard layouts on real keyboards (the shortcuts follow the physical keys; the help shows a US
  layout);
- Edge's enhanced security mode;
- `DownloadRestrictions` 1, 3 and 4 (1 and 4 for the saved `.html` report); session-only cookies and
  `DefaultCookiesSetting` 2;
- the file opened from a SharePoint download and from a UNC network share (`\\server\share\…`);
- Edge's built-in page translation, the likely stopgap for readers of other languages: it sends the page's text to a
  cloud service, is often disabled by policy, and was not tried.
