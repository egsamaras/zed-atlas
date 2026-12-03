# Zed Atlas: licences and notices

> **Status: adopted by the author on 2026-10-23 (A38).** The code licence (MIT, in `LICENSE`), the copyright line, the
> CC BY 4.0 grant for the documents and the project's own data, and the citation file (`CITATION.cff`), prepared in
> package 13 for the author's review, were adopted unchanged by the author, Stratos Samaras, on 2026-10-23, and the
> `package-13` branch was merged into `main` that day. v12, v13 and v14 were tagged and the artifact was republished
> with v14's page the same day. The repository stayed private until the author made it public on 2026-11-30.
> Every line that described these licences as pending was updated in the same change (SPEC B.2).
>
> **Carried unconditionally.** The third-party terms, the attributions, the two ODbL notices and the ODbL limitation note in this
> file describe obligations that exist whatever the project's own licences are, and they apply as they stand.
>
> **Not legal advice.** This notice was written by an AI agent and reviewed by an AI agent; no lawyer has reviewed it.
> Questions that need legal judgement are named where they arise and recorded in SPEC B.1 and SPEC B.2 for the author
> and counsel.

**How this was made.** The code, the data estimates, the specification, the documents (this notice included) and every
internal review of them were produced by Claude agents (Anthropic's AI system) directed by the author. There has been
no external review and no independent review of the work. The author checked the rights in the work on 2026-11-27 and
found no issues: no employer or other party has a claim on the work. The copyright status of AI-generated material
(uncertain in some jurisdictions) is the author's question; it is flagged, not settled here (SPEC B.2).

**Version.** This notice describes v15 (package 14's accepted head, commit `a7669db`, tagged and released on 2026-11-26); its licences and attributions are those of v14 (package 12's accepted head, commit `56679e3`, tagged and released on 2026-10-23) with
package 13's documents. The tags v4 to v14 point at commits made before `LICENSE` and this notice existed, so a copy taken from one of them carries neither. As the author's grant, the `LICENSE` and this `NOTICE.md` on the `main` branch apply to a copy taken from any tag from v4 to v14, and they must accompany any distributed copy of it. Facts about the data sources come from SPEC §4.3 unless stated. Where a fact was checked
against its source, the URL and the access date are given. A fact that could not be verified would be marked
"[unverified]"; none is so marked at gate G3 (2026-10-22), and the limits that remain are stated where they arise.

Contents:
1. What each licence covers, path by path
2. Data sources
3. Test-only references
4. Code and fonts
5. ODbL notices, and what was used but not shipped
6. No endorsement, and the map
7. Privacy, and the intended use

---

## 1. What each licence covers, path by path

| Paths | Terms |
|---|---|
| Code: `src/`, `tools/` (except the data and results files named below), `test/`, `build.mjs` | MIT (`LICENSE`) |
| Documents: `README.md`, `SPEC.md`, `SPEC-MAP.md`, `SPEC-HISTORY.md`, `docs/` (the package plans, `docs/offline.md`, `docs/accessibility.md`, the other notes there, package 13's documents and the screenshot `docs/images/zed-atlas-map.png`, an image of the offline file on day 22 of its demo; the airports and the flight arcs it shows are drawn from `data/airports.json`, for which no terms are asserted (section 2), and any part of it derived from OpenFlights stays under ODbL's Produced Work terms (section 5)), `CHANGELOG.md`, `CONTRIBUTING.md`, `SECURITY.md`, `CITATION.cff` and the text of this notice | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/), except figures derived from OpenFlights or OpenStreetMap, which stay under ODbL's Produced Work terms (section 5 of this notice). Third-party material reproduced or quoted in the documents (licence texts and notices, such as the MIT text in `LICENSE` and world-atlas's ISC notice below, attribution lines, titles and quotations) keeps its owners' terms and is not covered by this grant |
| `data/` | per file, in section 2 and section 3 of this notice; `data/airports.json` and its copies (inside ZDATA, in `tools/baseline-v*/zdata.json` and in the outputs): **terms not asserted; origin unrecorded** (SPEC B.1) |
| `tools/` results and data files: the `tools/realism-*.json`, `tools/regions-v5.json`, `tools/official-p6.json`, `tools/official-p9.json`, `tools/p11-design-check.json`, `tools/heldout-ladder.json` and `tools/pathogen-freeze.json` results and records, `tools/baseline-v*/zdata.json`, `tools/regions/curation.json` | as their parts: the project's own figures and curation under CC BY 4.0, upstream values under their upstream terms (section 2), the airports part not asserted, and any figure derived from OpenFlights or OpenStreetMap under ODbL (section 5) |
| `vendor/` | each vendored file's own licence, per `vendor/manifest.json` and the licence file beside each file (section 4), except the project's own records in the next row |
| The project's records and configuration: `vendor/manifest.json`, `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt` (as a compilation; each notice inside it keeps its own licensor's terms), `package.json`, `package-lock.json` (its entries name third-party packages, which keep their own licences), `.gitignore`, `.gitattributes`, `.nvmrc`, `.github/workflows/pages.yml`, `.claude/launch.json`, `tools/spec-ledger.json`, `tools/spec-cite-ledger.json`, `tools/regions/requirements.txt` | MIT |
| `dist/` (the outputs: the artifact fragment `dist/index.html` and the offline file `dist/zed-atlas-offline.html`) | as their parts: the project's code under MIT; the vendored code and fonts inside the offline file under their own licences (section 4); ZDATA under the data terms of section 2, its airports part not asserted; the realism scores the build inlines, on the terms of the `tools/` results file they come from, except that any figure among them derived from OpenFlights or OpenStreetMap stays under ODbL's Produced Work terms (section 5). Neither output carries the project's own notice (below) or the precautionary world-atlas notice (section 2), so both travel with this `NOTICE.md`. The SBOM `dist/zed-atlas-offline.cdx.json`, the headers file `dist/zed-atlas-offline.headers.txt` and `dist/SHA256SUMS` are generated records under MIT |

**Attributing the documents** (adopted 2026-10-23, A38, like the grant): attribute them to "Zed Atlas (Stratos Samaras), CC BY 4.0, https://creativecommons.org/licenses/by/4.0/", with a link to the source file where possible and a note of any changes you made.

`LICENSE` holds the standard MIT text unmodified, so that licence detectors recognise it. MIT's grant speaks of
"associated documentation files"; the table above says which paths it covers, and that the documents and data are under
the terms named instead.

**The government-use question.** As far as determined (this is not legal advice), no licence here restricts use for
training by governments or international organisations. The restrictions that exist are listed below: attribution, no
endorsement, and non-commercial and share-alike terms on test-only and cited-only material, which matter for commercial
contractors.

The duties, in one place:
- **Attribution:** CC BY 4.0 section 3(a): the creator and attribution parties, any copyright, licence and disclaimer
  notices the licensor supplies, a link to the material, an indication of any modification, and the licence's link.
  Section 2 of this notice gives them for each source. The page's help credits the sources "in any reasonable manner",
  but neither output's help gives the licence links and modification statements; this notice does.
- **No implied endorsement:** the World Bank's dataset terms, WHO's data and publication terms (no use of WHO's name or
  emblem), the NOAA PSL disclaimer and the European Commission's reuse notice (section 6).
- **Additional terms:** the World Bank's dataset licences add mandatory dispute-resolution terms (mediation, then
  arbitration), which a user accepts by using the data, and WHO's dataset terms add their own (conciliation, then
  arbitration) where they apply (section 2). A government or international organisation may wish counsel to note them
  (SPEC B.2).
- **ODbL:** the two notices and the ODbL section 4.6 limitation note, which makes no offer (section 5).
- **The vendored code and fonts:** their own notices, which travel with them (section 4).
- **Non-commercial and share-alike terms** on test-only references (section 3) and cited-only sources (IOM's
  Displacement Tracking Matrix, CC BY-NC-ND 3.0 IGO; Open-Meteo's free API, non-commercial, which matters only for a
  re-fetch). They matter to a commercial party that redistributes the repository, not to a government's own training
  use.

**The outputs and MIT's notice condition.** MIT requires its copyright and permission notice in "all copies or
substantial portions of the Software". The fragment and the offline file are copies of the software, and package 12
built them before any licence existed: neither carries the project's own licence notice (the offline help's Licences
line names only the third-party code and fonts, and the offline file's closing comment holds only third-party texts).
Package 13 changes neither output. So **`LICENSE` and this `NOTICE.md` must accompany any distributed copy of either
output**, until a later package adds the project's notice to both (SPEC B.2). The licensor is not bound by its own
licence, so nothing distributed so far breaches it; the condition binds later redistributors. Whether distributing
`LICENSE` beside an output meets MIT's condition is recorded for counsel (SPEC B.2).

**The published artifact.** Republished with v14's page on 2026-10-23 (A38), in place of v11's. Its help, like v11's,
lacks the data's CC BY licence links and modification statements: a live attribution gap, flagged for the author (SPEC B.2).

---

## 2. Data sources

Licence links used below:
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- CC BY-SA 4.0: https://creativecommons.org/licenses/by-sa/4.0/
- CC BY-NC-SA 3.0 IGO: https://creativecommons.org/licenses/by-nc-sa/3.0/igo/
- CC BY-NC-ND 3.0 IGO: https://creativecommons.org/licenses/by-nc-nd/3.0/igo/
- ODbL 1.0: https://opendatacommons.org/licenses/odbl/1-0/
- PDDL 1.0: https://opendatacommons.org/licenses/pddl/1-0/

ZDATA, the data inlined into both outputs, is built from the files in `data/` by `tools/zdata.mjs`; the validation
references and the downloads are never inlined. The project's own estimates and curation (the 177 mapped countries'
attributes, the border classes, the sea-route curation, the region curation and the provenance table of the disease
presets) are offered under **CC BY 4.0** (adopted 2026-10-23, A38): attribute them to "Zed Atlas (Stratos Samaras), CC BY 4.0, https://creativecommons.org/licenses/by/4.0/", with a link to the source file where possible and a note of any changes you made.
Values derived from upstream data keep their upstream terms and attribution, as below.

| Path | Source | Terms | Attribution and modification |
|---|---|---|---|
| `data/countries-110m.json` | Natural Earth 110m admin-0 countries (https://www.naturalearthdata.com/), as TopoJSON | Natural Earth: public domain. As a precaution, since the file probably derives from topojson/world-atlas, that project's ISC notice is carried in full below | "Made with Natural Earth" (a courtesy, not a condition). **Modified:** converted to TopoJSON. The conversion source and the Natural Earth version are not recorded; the structure matches topojson/world-atlas (ISC; Natural Earth 4.1.0), unconfirmed without a download (SPEC B.1, SPEC B.2) |
| `data/countries.json` (177 geometry rows) and `data/country-ids.txt` | the project's estimates (population, area, urban share, GDP per head, governance, health, military and guns indices, air passengers); `data/country-ids.txt` lists the 177 geometry keys | CC BY 4.0, the project's own (adopted 2026-10-23, A38) | No per-row source (SPEC B.1). The page's help credits them as estimates |
| `data/countries.json` (27 point rows, `point: true`; each row's `src` names its sources) | World Bank WDI 2025 (population, area, urban share, GDP per head); World Bank WGI 2025 Government Effectiveness; the WHO/World Bank UHC service coverage index 2021 (`SH.UHC.SRVS.CV.XD`); the Small Arms Survey 2017 annex ("Estimating Global Civilian-Held Firearms Numbers"); the CIA World Factbook (Monaco's area; land boundaries); GeoNames cities15000 (capitals); the military index by design judgement | **World Bank** (WDI, WGI): CC BY 4.0, with the World Bank's mandatory terms that every user accepts: no implied endorsement, and disputes go to non-binding mediation, after which either party may elect arbitration after 45 days (https://datacatalog.worldbank.org/public-licenses#cc-by, accessed 2026-10-22); source: The World Bank, World Development Indicators and Worldwide Governance Indicators (https://data.worldbank.org/). **The UHC index:** the values came through the WDI: each point row's `healthIndex` source names the series SH.UHC.SRVS.CV.XD, whose WDI metadata gives the licence CC BY 4.0 (the URL above) and the source "Global Health Observatory, World Health Organization (WHO)" (https://api.worldbank.org/v2/sources/2/series/SH.UHC.SRVS.CV.XD/metadata?format=json, accessed 2026-10-22; the WDI Database Archives' series metadata, source 57, gives the same licence). Credit: "WHO Global Health Observatory, via the World Bank's World Development Indicators"; terms: CC BY 4.0 with the World Bank's mandatory terms. A question for counsel: whether WHO's own dataset terms also attach to values the WDI redistributes (data.who.int's datasets are CC BY 4.0 with conciliation, then arbitration; older Global Health Observatory records show CC BY-NC-SA 3.0 IGO; as the internal licence review read them on 2026-10-22) (SPEC B.2). **CIA World Factbook:** public domain (U.S. government work); the Factbook ceased publication on 4 February 2026, and the edition year consulted is not recorded. **GeoNames:** CC BY 4.0 (https://www.geonames.org/). **Small Arms Survey:** © Small Arms Survey; single figures used as cited facts, no text or table copied | **Modified:** the WGI and UHC values are quantile-mapped onto the project's govIndex and healthIndex scales. The other values are used as published, rounded |
| `data/airports.json` | 383 rows: 24 carry `src` (8 with their operators' published passenger totals, 16 small airports with a design estimate, `src.estimate: true`); the other 359 rows were compiled before version control and carry no `src` | **Terms not asserted; origin unrecorded** (SPEC B.1). This file receives **no CC BY grant**: if any of it derived from an ODbL database, offering it under CC BY would breach ODbL section 4.4 on publication. The same holds for its copies inside ZDATA, `tools/baseline-v*/zdata.json` and the outputs | It cannot be shown from the repository that none of it derives from OpenFlights (ODbL). Weak evidence of an independent origin: ATL's coordinates differ from OpenFlights' and OurAirports'. Re-sourcing the rows (for example from OurAirports, public domain, or from the operators) is a data change (SPEC B.2). The question whether the compilation infringes is recorded for counsel |
| `data/climate.json` | NOAA PSL GHCN_CAMS 0.5° gridded 2 m air temperature, 1991–2020 normals; NOAA ETOPO1 relief (elevation correction); NCEP/NCAR Reanalysis 1 (Antarctica); weighted by GeoNames places of 15,000 or more people (cities15000, countryInfo) | **NOAA:** SPEC §4.3 records "no restrictions on use"; NOAA PSL's disclaimer (https://psl.noaa.gov/disclaimer/, accessed 2026-10-22) says the data are public domain and free to use on three conditions: do not claim them as your own, do not use them in a way that implies NOAA's endorsement or affiliation, and do not present modified data as official government material. It asks for the acknowledgement "Data/image provided by the NOAA/OAR/PSL, Boulder, Colorado, USA, from their Web site at https://psl.noaa.gov/", and the GHCN_CAMS page (https://psl.noaa.gov/data/gridded/data.ghcncams.html, accessed 2026-10-22) asks for a similar one; SPEC §4.3's credit "NOAA PSL, Boulder, Colorado, USA, https://psl.noaa.gov" is kept. The values here are modified and are the project's, not official NOAA material. NCEP/NCAR Reanalysis 1: NOAA data, on the same disclaimer's conditions. NOAA ETOPO1: public domain. **GeoNames:** CC BY 4.0 | Attribution line, verbatim from SPEC §4.3: "Temperature: NOAA PSL GHCN_CAMS 1991–2020 normals. Population weights: GeoNames (CC BY 4.0)." **Modified:** sampled at places, elevation-corrected and population-weighted |
| `data/borders.json` | populations within 50 km of each side: GeoNames cities15000; lengths: Natural Earth 110m arcs (the small countries' 8 pairs: CIA World Factbook, "Land boundaries"); elevation and terrain: NOAA ETOPO1; US land-border volumes: U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data 2024; openness classes curated by the project, each with a reason | GeoNames: CC BY 4.0. Natural Earth, the CIA World Factbook, NOAA ETOPO1 and the Bureau of Transportation Statistics: public domain. The classes: CC BY 4.0, the project's own (adopted 2026-10-23, A38) | **Modified:** GeoNames places aggregated per border side; elevations summarised per border (80th percentile) |
| `data/sea.json` | the project's curation from ferry operators' timetables and the agencies that publish crossing counts: BP Batam, Virtu Ferries, the Consulate General of India in Jaffna, the U.S. Coast Guard, the Royal Bahamas Defence Force, UNHCR, IOM's Displacement Tracking Matrix, Spain's, Italy's, Malta's and Cyprus's interior ministries, Australia's Operation Sovereign Borders and Department of Home Affairs, and Baleària's 2023 count (Florida Trend) | CC BY 4.0, the project's own curation (adopted 2026-10-23, A38). The cited figures are facts; no text or table is copied in | IOM's Displacement Tracking Matrix publications are CC BY-NC-ND 3.0 IGO: single counts are used as facts, and no text or table is copied. Each route names its sources with URLs |
| `data/regions.json`, `tools/regions/curation.json` | GHS-POP R2023A, epoch 2020, 30 arc-second (European Commission, Joint Research Centre; Schiavina et al. 2023; dataset DOI 10.2905/2FF68A52-5B5B-4A22-8F40-C41DA8332CFE, which resolves at DataCite to "GHS-POP R2023A - GHS population grid multitemporal (1975-2030)" by Schiavina M, Freire S and MacManus K, published by the European Commission, Joint Research Centre, 2023, checked 2026-10-22); Natural Earth 10m admin-1 states and provinces v5.1.1; regional temperatures from the climate pipeline above (NOAA PSL, GeoNames) | **GHS-POP:** CC BY 4.0, under the European Commission's reuse notice (no endorsement implied). **Natural Earth admin-1:** public domain. The groupings and `tools/regions/curation.json`: CC BY 4.0, the project's own (adopted 2026-10-23, A38) | Credit lines, verbatim from SPEC §4.3: "Regional populations derived from GHS-POP R2023A (European Commission, Joint Research Centre; Schiavina et al. 2023), CC BY 4.0" and "Administrative units: Natural Earth admin-1 states and provinces v5.1.1, public domain". **Derived:** units grouped, people scaled exactly to the country rows, temperatures shifted to the country's mean. No OpenStreetMap or Wikidata data is used |
| `data/pathogens.json` | the provenance table of the four disease presets: 22 preset sources and 7 comparators (journal articles, each with its DOI; SPEC §2.14.3 and SPEC §4.3's disease-presets row), plus stated design values | CC BY 4.0 for the table, the project's own (adopted 2026-10-23, A38); the cited values are facts | No text or table is copied from the sources. Never opened in package 13: its terms come from SPEC §4.3 and SPEC Appendix A (A35). Never inlined: the engine carries the values |
| `INTL_SHARE` in `tools/zdata.mjs` (code, not a data file) | national statistics for 2019: the Bureau of Transportation Statistics (USA), Statistics Canada, MLIT (Japan), Rosaviatsia, ANAC (Brazil), BITRE (Australia), Airports Authority of India | facts, cited in the code | — |

`data/reference/` holds the validation references, test-only and never shipped: section 3 of this notice.

**topojson/world-atlas's ISC notice** (carried as a precaution for `data/countries-110m.json`; the copyright line and
the text match world-atlas 2.0.2's `LICENSE` word for word, https://unpkg.com/world-atlas@2.0.2/LICENSE, accessed
2026-10-22). Neither output carries it, so it travels with this notice:

```
Copyright 2013-2019 Michael Bostock

Permission to use, copy, modify, and/or distribute this software for any purpose
with or without fee is hereby granted, provided that the above copyright notice
and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH
REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND
FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT,
INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS
OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER
TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF
THIS SOFTWARE.
```

---

## 3. Test-only references

These files are used only by the tests and the validation harness. They are never inlined in ZDATA and never shipped in
either output. Each is **carved out by path** from the project's own licences: it keeps its source's terms, and any
share-alike or non-commercial term applies to that file and its adaptations only, never to the rest of the repository.
Removing them is not an option (the data are frozen, and two of them are the held-out references); whether they stay in
a public repository is the author's decision (SPEC B.2).

| Path | Source | Terms | Notes |
|---|---|---|---|
| `data/reference/covid-first-cases.json` | JHU CSSE COVID-19 Data Repository (`time_series_covid19_confirmed_global.csv`, https://github.com/CSSEGISandData/COVID-19; the URL resolves, checked 2026-10-22); dates before 22 January 2020 from WHO Situation Report 1, four countries from WHO's daily table | JHU CSSE: CC BY 4.0, "Copyright Johns Hopkins University 2020" (the repository's Terms of Use, accessed 2026-10-22). WHO: WHO terms of use; the dates are cited as facts | test-only, never shipped. Attribution, as the Terms of Use ask: "COVID-19 Data Repository by the Center for Systems Science and Engineering (CSSE) at Johns Hopkins University", https://github.com/CSSEGISandData/COVID-19. **Modified:** one first-case date per country extracted, names matched to ISO3 |
| `data/reference/h1n1-first-cases.json` | Wikipedia, "2009 swine flu pandemic tables" (compiled from WHO and ECDC updates), matched to ISO3 with the DataHub country-codes table; WHO's Influenza A(H1N1) updates for Hong Kong, Macao and China | Wikipedia: **CC BY-SA 4.0**, so share-alike applies to this file and its adaptations. The DataHub country codes: PDDL 1.0. WHO: dates cited as facts | **Carved out by path.** Attribution: "2009 swine flu pandemic tables", Wikipedia contributors, https://en.wikipedia.org/wiki/2009_swine_flu_pandemic_tables (the file's own `url`), with its history at https://en.wikipedia.org/w/index.php?title=2009_swine_flu_pandemic_tables&action=history. **Modified:** one first-case date per country extracted, names matched to ISO3 |
| `data/reference/climate-check.json` | Open-Meteo Historical Weather API (ERA5 reanalysis) city normals | CC BY 4.0, with "Contains modified Copernicus Climate Change Service information (ERA5)" (verbatim from SPEC §4.3; the Copernicus licence's own form adds the year, here the year of the fetch, which the file does not record) and, as a precaution, the licence's disclaimer: neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains. Copernicus data moved to CC BY 4.0 on 2 July 2025, as ECMWF's forum announcement says (a secondary source, checked 2026-10-22) | test-only. Credit, as Open-Meteo's licence page asks: "Weather data by Open-Meteo.com", linking https://open-meteo.com/ (https://open-meteo.com/en/licence, accessed 2026-10-22). **Modified:** daily means averaged into monthly normals and weighted by population. Open-Meteo's free API is for non-commercial use, which matters only for a re-fetch |
| `data/reference/bts-border-crossings.json` | U.S. Bureau of Transportation Statistics, Border Crossing/Entry Data (https://data.bts.gov/Research-and-Statistics/Border-Crossing-Entry-Data/keg4-3bc2) | public domain (U.S. federal government work) | the totals behind `data/borders.json`'s `vol` |
| `data/reference/sars-2003-first-onset.json`, `data/reference/mpox-2022-first-cases.json` | the two held-out references (SPEC §0.3). The sources SPEC §4.3 records for them are the World Health Organization (WHO) and Our World in Data | the licence terms SPEC §4.3 records for them are CC BY 4.0, CC BY-NC-SA 3.0 IGO and WHO terms of use, as recorded; not re-verified (held-out source). Non-commercial and share-alike terms apply to the material they cover and its adaptations | **Carved out by path.** Held-out files: never opened, and their sources never fetched or searched, in package 13; their citations are as SPEC §4.3 and SPEC §7.5 record them |

---

## 4. Code and fonts

**Runtime and vendored** (package 12, SPEC Appendix A (A36), SPEC §4.3). `vendor/manifest.json` is the record: per file
the package, version, SPDX licence id, licence file, sizes, hashes, registry signatures and fetch date (2026-10-20).
Every licence text sits beside its file under `vendor/`. The offline file inlines these files and carries every licence
text and notice once each in a closing comment; the fragment loads the same two libraries from cdnjs and jsDelivr and
the fonts from Google Fonts, without redistributing them.

| Package | Version | Licence (SPDX) | Vendored file and licence text |
|---|---|---|---|
| d3 | 7.9.0 | ISC (cdnjs's metadata says BSD-3-Clause, recorded as a discrepancy) | `vendor/d3/7.9.0/d3.min.js`, 279,706 bytes; `vendor/d3/7.9.0/LICENSE` |
| d3's bundled code under notices of its own | as recorded | d3-ease 3.0.1 BSD-3-Clause (Robert Penner's easing equations); d3-geo 3.1.1's GeographicLib code MIT (Charles Karney); internmap 2.0.3, d3-delaunay 6.0.4, delaunator 5.0.1 and quickselect ISC; robust-predicates 3.0.2 Unlicense; d3-scale-chromatic 3.1.0's ColorBrewer schemes Apache-2.0 (with the full Apache License 2.0); d3-array's Adder, a port of CPython's `math.fsum`, PSF-2.0 | inside `d3.min.js`; every notice in `vendor/d3/7.9.0/THIRD-PARTY-NOTICES.txt`, each checked word for word against a verified source (A36) |
| topojson-client | 3.1.0 | ISC | `vendor/topojson-client/3.1.0/topojson-client.min.js`, 7,169 bytes; `vendor/topojson-client/3.1.0/LICENSE` |
| Archivo (`@fontsource-variable/archivo`) | 5.3.0 | OFL-1.1, "Copyright 2020 The Archivo Project Authors", no Reserved Font Name | `vendor/fonts/archivo/5.3.0/archivo-latin-wdth-normal.woff2`, 90,104 bytes; `vendor/fonts/archivo/5.3.0/OFL.txt` |
| Newsreader (`@fontsource/newsreader`) | 5.2.8 | OFL-1.1; the files' own name-table notice "Copyright 2020 The Newsreader Project Authors" (the `OFL.txt` first line names only "Google Inc."); no Reserved Font Name | four static files (400, 600, 700 and italic 400), 22,480 to 24,340 bytes each; `vendor/fonts/newsreader/5.2.8/OFL.txt` |

The notice conditions of Apache-2.0 (d3's bundled ColorBrewer schemes) and PSF-2.0 (the `math.fsum` port; kept as the
conservative reading, A36) are met by the notices file and the offline file's closing comment. d3-dsv's command-line
dependencies (`commander`, `iconv-lite`, `rw`) are not in the bundle (`vendor/manifest.json`, `notBundled`).

**Records for checking what is shipped:** the CycloneDX 1.5 SBOM `dist/zed-atlas-offline.cdx.json` (one component per
vendored file, with its purl, hashes and SPDX licence), `dist/SHA256SUMS` (the offline file, its SBOM, its headers file
and `dist/index.html`), and `node tools/vendor-verify.mjs`. What the hash agreement and the registry signatures prove,
and what they do not, is stated in SPEC §4.3 and SPEC B.1.

**Tools only, not shipped** (`package.json` devDependencies, pinned in `package-lock.json`): axe-core 4.13.0 (MPL-2.0;
recorded in the manifest with role `tool`; in neither output), d3-geo 3.1.1 (ISC), topojson-client 3.1.0 (ISC) and
puppeteer-core 23.11.1 (Apache-2.0). The Python pins in `tools/regions/requirements.txt`, used only to rebuild
`data/regions.json`, with the licences PyPI gives for the exact pins (accessed 2026-10-22): numpy 2.5.3
(BSD-3-Clause AND 0BSD AND MIT AND Zlib AND CC0-1.0), scipy 1.18.1 (BSD-3-Clause; its binary wheels also bundle
OpenBLAS, BSD-3-Clause, LAPACK, BSD-3-Clause-Open-MPI, the GCC runtime, GPL-3.0-or-later WITH GCC-exception-3.1, and
libquadmath, LGPL-2.1-or-later), tifffile 2026.9.20 (BSD-3-Clause), imagecodecs 2026.8.16 (BSD-3-Clause) and pyshp
3.1.6 (MIT). The wheels a user installs bundle further components under their own licences; none is shipped, and the
repository only names the pins. Nothing in `node_modules` is shipped.

---

## 5. ODbL notices, and what was used but not shipped

**No ODbL file is shipped or tracked.** The repository tracks no OpenFlights, OpenStreetMap, Our World in Data or
Wikipedia download, and the download folder `data/raw/` is git-ignored. OpenFlights routes were used only to validate
the gravity air network, and OpenStreetMap border-crossing counts (`osm_pair_counts.json`, untracked) only as a reference
(SPEC §4.3). Eurostat is not used. Package 13's documents quote no OpenFlights- or OpenStreetMap-derived
number.

**Existing texts probably hold such figures, and nobody may read them to check.** Protected README text, `SPEC-HISTORY.md`,
possibly `SPEC.md`, and the `tools/` results files probably hold figures derived from OpenFlights routes or OpenStreetMap
border-crossing counts. Once published, such figures are publicly used ODbL Produced Works. So the notice obligations are met
unconditionally, for `README.md`, `SPEC.md`, `SPEC-MAP.md`, `SPEC-HISTORY.md`, the screenshot `docs/images/zed-atlas-map.png` and the `tools/` results files:

- **OpenFlights:** "Contains information from OpenFlights (https://openflights.org/data.php), which is made available
  here under the Open Database License (ODbL) v1.0 (https://opendatacommons.org/licenses/odbl/1-0/)". OpenFlights'
  data page says that its databases are made available under the ODbL and that any rights in individual contents are
  licensed under the Database Contents License (DbCL) v1.0 (https://opendatacommons.org/licenses/dbcl/1-0/); the page
  prescribes no notice form, so the notice follows ODbL section 4.3's example (https://openflights.org/data.php,
  accessed 2026-10-22).
- **OpenStreetMap:** "© OpenStreetMap contributors, available under the Open Database License (ODbL)
  (https://www.openstreetmap.org/copyright)", a form the OpenStreetMap Foundation's attribution guidelines accept, with
  the URL printed in full on paper (https://osmfoundation.org/wiki/Licence/Attribution_Guidelines, accessed 2026-10-22).

**The CC BY carve-out.** The CC BY 4.0 grant over the documents excepts these figures: they stay under ODbL's Produced
Work terms (section 1).

**The outputs.** Both outputs inline realism scores from one of the `tools/` results files above, the one the README's
row for `build.mjs` names. Whether any of them derives from OpenFlights or OpenStreetMap data cannot be checked under
the reading rules, and neither output carries the two notices. The artifact was republished with v14's page on
2026-10-23 (A38), as v11's page had been published before it. Whether that is a Public Use under ODbL, so that the
notices and the offer were due then, is an open question; no legal view has been sought (SPEC B.1 item 134, B.2 item 69).

**The ODbL section 4.6 limitation.** Where such a figure came from a filtered or processed table (a Derivative Database),
ODbL section 4.6 may call, on Public Use of that database or of a Produced Work from it, for an offer of the database or
of the alterations or method used to make it. The realism study used OpenFlights route data (the database under the ODbL
v1.0, its contents under the DbCL v1.0) only to check the model's air-travel network. The method, the filtered table and
the scripts were not kept: they were never tracked (a search of the tracked `tools/` scripts for the names openflights,
routes.dat, openstreetmap and osm_pair, leaving out the files package 13 may not open, found no script that reads or
processes such data: the names occur only in `tools/borders.mjs`, which states that OpenStreetMap and OpenFlights data
are not used, and in `tools/spec-check.mjs`'s list of source names; and no file of such a name appears in the
repository's history, as the internal licence review found on 2026-10-22), and the download folder `data/raw/` is git-ignored. No record open
under the reading rules shows which figures here, if any, derive from the OpenFlights data. OpenFlights is credited above, as the ODbL requires. On 2026-11-27
the author chose to state this limitation instead of seeking a legal view or recovering the method, so the offer that section 4.6 may call for
is not made. The same holds for OpenStreetMap's border-crossing counts (`osm_pair_counts.json`, used only as a reference; also credited
above). If anyone shows that a figure here derives from either source, the author will publish the method if it can be recovered, or remove or
replace the figure (report it as `CONTRIBUTING.md` says). This is not legal advice and has not been reviewed by a lawyer (SPEC B.1 item 126).

**The airports.** `data/airports.json` is the one place where an ODbL origin of shipped data cannot be ruled out from the
repository. It therefore receives no CC BY grant, and no terms are asserted for it (section 2). The screenshot `docs/images/zed-atlas-map.png` draws this table's airports and stands under the same reservation.

---

## 6. No endorsement, and the map

- "This map and its names exist to run a fictional simulation. They take no position on the status, name or borders of
  any country or territory." (The neutral map disclaimer, verbatim from the offline file's help, SPEC §5.12.) The map
  draws some de facto entities as countries: N. Cyprus, Somaliland, Kosovo, W. Sahara, Taiwan and Palestine.
- "Zed Atlas carries no WHO emblem and claims no endorsement by WHO or any government." (Verbatim from the offline
  file's help, SPEC §5.12.)
- "Zed Atlas is not affiliated with or endorsed by any data provider named here, including the World Bank, NOAA and the
  European Commission's Joint Research Centre."

Since 2026-12-03 the help of both outputs, the fragment's too, carries the first two lines (SPEC B.2 item 51); so do this notice, `README.md` (under its screenshot), the methods write-up and the
facilitator guide.

---

## 7. Privacy, and the intended use

- **No personal data.** The page collects no personal data and makes no fetch or XHR calls (SPEC §4.2).
- **Browser storage.** `localStorage` holds only the keys the README's "Publish it" section lists: the theme, the speed,
  a dismissed demo banner, the fog-of-war choice (`zed.fog`), the current exercise (`zed.exercise`) and the single-key
  shortcuts switch (`zed.shortcuts`). The offline file keeps the same keys under its own prefix, `zed-offline-12.`,
  where any other local page in the same browser profile can read them and a policy may wipe them at exit (SPEC B.1).
- **Network requests.** The fragment loads two pinned scripts from cdnjs and jsDelivr (without Subresource Integrity,
  as package 12 resolved) and its fonts from Google Fonts; those services receive the viewer's IP address. The offline
  file makes no network request (its content security policy forbids them).
- **Exercise records** hold whatever teams type into them. Use role names, not people's names.
- **The intended use is a notice, not a licence condition.** The intended-use statement (`src/exercise.js:42`
  (`USE`), carried in the README, the page, the offline file and the documents) puts training, tabletop exercises and
  public communication in scope; Zed Atlas is not a forecasting tool. MIT cannot restrict how the code is used, and a use
  restriction would make the code non-open-source and unusable under government open-source policies; what supports the
  intended use is the framing (the statement, the stamp, the illustrative presets) and the "AS IS" disclaimer, not the
  law.
