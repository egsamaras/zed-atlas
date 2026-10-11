#!/usr/bin/env node
// tools/heldout-refs.mjs: builds the arrival-order reference files of realism package 3 (SPEC §7.5).
//
//   node tools/heldout-refs.mjs           writes the four files below
//   node tools/heldout-refs.mjs --check   rebuilds them in memory and compares byte for byte (exit 1 on a difference)
//
// Held out (SPEC §7.5: reported, never targeted; tuning tools may not read them, see tools/heldout-guard.mjs):
//  - data/reference/sars-2003-first-onset.json: WHO's "Summary of probable SARS cases with onset of illness from
//    1 November 2002 to 31 July 2003", column "Date onset first probable case", transcribed below (SARS_TABLE).
//  - data/reference/mpox-2022-first-cases.json: WHO's validated mpox series as republished by Our World in Data,
//    data/raw/owid-mpox.csv (unedited; gitignored), extracted by the pre-registered rule of SPEC §7.5.
// In-sample (package 1), extended with the countries the map lacks (SPEC §4.3): `fold`, `datesFull`,
// `dateSourceFull` and `notesFull` are added to data/reference/covid-first-cases.json (from
// data/raw/jhu_confirmed_global.csv, unedited; gitignored) and h1n1-first-cases.json (H1N1_FULL below). Their existing
// keys, `dates` among them, are written back byte for byte.
//
// The `exposures` log of each held-out file (SPEC-HISTORY §11.2.7) is a record of who computed held-out scores and when, not
// derived data: a rebuild keeps the entries already in the file (the three design-stage entries when it is new).
// This tool reads the reference files but never computes a score.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const FILES = Object.freeze({
  sars: "data/reference/sars-2003-first-onset.json",
  mpox: "data/reference/mpox-2022-first-cases.json",
  covid: "data/reference/covid-first-cases.json",
  h1n1: "data/reference/h1n1-first-cases.json",
});
export const RAW = Object.freeze({ mpox: "data/raw/owid-mpox.csv", jhu: "data/raw/jhu_confirmed_global.csv" });
export const FOLD = Object.freeze({ SGP: "MYS", HKG: "CHN", MAC: "CHN" });
// The 27 small countries of SPEC §2.2.5 (point countries), by iso3.
export const SMALL = Object.freeze(["AND", "ATG", "BHR", "BRB", "CPV", "COM", "DMA", "KIR", "GRD", "HKG", "LIE", "MAC", "MDV",
  "MLT", "MUS", "MCO", "FSM", "MHL", "KNA", "LCA", "VCT", "SMR", "STP", "SYC", "SGP", "TON", "WSM"]);

// ------------------------------------------------------------------ exposure log (SPEC-HISTORY §11.2.7)
const DESIGN_EXPOSURES = [
  { stage: "Design prototype", date: "2026-10-08",
    configs: ["row 1: v4", "row 19: v4", "row 2: small countries only (scored mpox's map set as the full set, n=91)",
      "row 20: small countries only", "row 3: sea routes alone, first form (shares of a land border: ferry 0.1, boat 0.02, exodus x5)",
      "row 4: small countries and sea routes", "row 21: small countries and sea routes", "row 8: all of F3 with COVERUP_DAYS 3",
      "row 18: F3 with COVERUP_DAYS 21", "row 22: F3 with COVERUP_DAYS 21",
      "row 34: F3 after the coupling isolation of SPEC §11.5.5", "row 35: F3 final"],
    files: ["p3-design/results.jsonl (session scratchpad, outside the repository)"],
    note: "12 of the 35 logged results printed held-out rows beside the bands. Mechanisms changed between these rows: the " +
      "sea routes went from shares of a land border (row 3) to fixed daily crossings with exodus x10 (row 4 on). The reason " +
      "recorded for that change is not a held-out one: fixed crossings a day, converted with the BTS factor proxyK, put sea " +
      "routes on the same measured scale as the US land volumes. No constant, route or variant was chosen by a held-out row; " +
      "the largest held-out difference between configurations was about 0.03." },
  { stage: "Design review", date: "2026-10-08", configs: [], files: [],
    note: "None reported. The critique re-ran F3's bands and invariants, checked the reference dates against WHO's table and " +
      "the OWID CSV, and quoted the design's logged values. The critic's prototype files were deleted." },
  { stage: "Design finalisation", date: "2026-10-08", configs: [], files: [],
    note: "None. F4 was measured on bands, islands, the tail, the demo, COVID and H1N1 only; the held-out references were " +
      "removed from the finaliser's copy of the prototype first (SPEC §11.14)." },
];

// ------------------------------------------------------------------ SARS 2003 (WHO table, transcribed)
// [name in the table, iso3, female, male, total, deaths, imported ("NA" = not applicable), first onset, last onset]
export const SARS_TABLE = Object.freeze([
  ["Australia", "AUS", 4, 2, 6, 0, 6, "26-Feb-03", "1-Apr-03"],
  ["Canada", "CAN", 151, 100, 251, 43, 5, "23-Feb-03", "12-Jun-03"],
  ["China", "CHN", 2674, 2607, 5327, 349, "NA", "16-Nov-02", "3-Jun-03"],
  ["China, Hong Kong SAR", "HKG", 977, 778, 1755, 299, "NA", "15-Feb-03", "31-May-03"],
  ["China, Macao SAR", "MAC", 0, 1, 1, 0, 1, "5-May-03", "5-May-03"],
  ["China, Taiwan", "TWN", 218, 128, 346, 37, 21, "25-Feb-03", "15-Jun-03"],
  ["France", "FRA", 1, 6, 7, 1, 7, "21-Mar-03", "3-May-03"],
  ["Germany", "DEU", 4, 5, 9, 0, 9, "9-Mar-03", "6-May-03"],
  ["India", "IND", 0, 3, 3, 0, 3, "25-Apr-03", "6-May-03"],
  ["Indonesia", "IDN", 0, 2, 2, 0, 2, "6-Apr-03", "17-Apr-03"],
  ["Italy", "ITA", 1, 3, 4, 0, 4, "12-Mar-03", "20-Apr-03"],
  ["Kuwait", "KWT", 1, 0, 1, 0, 1, "9-Apr-03", "9-Apr-03"],
  ["Malaysia", "MYS", 1, 4, 5, 2, 5, "14-Mar-03", "22-Apr-03"],
  ["Mongolia", "MNG", 8, 1, 9, 0, 8, "31-Mar-03", "6-May-03"],
  ["New Zealand", "NZL", 1, 0, 1, 0, 1, "20-Apr-03", "20-Apr-03"],
  ["Philippines", "PHL", 8, 6, 14, 2, 7, "25-Feb-03", "5-May-03"],
  ["Republic of Ireland", "IRL", 0, 1, 1, 0, 1, "27-Feb-03", "27-Feb-03"],
  ["Republic of Korea", "KOR", 0, 3, 3, 0, 3, "25-Apr-03", "10-May-03"],
  ["Romania", "ROU", 0, 1, 1, 0, 1, "19-Mar-03", "19-Mar-03"],
  ["Russian Federation", "RUS", 0, 1, 1, 0, "NA", "5-May-03", "5-May-03"],
  ["Singapore", "SGP", 161, 77, 238, 33, 8, "25-Feb-03", "5-May-03"],
  ["South Africa", "ZAF", 0, 1, 1, 1, 1, "3-Apr-03", "3-Apr-03"],
  ["Spain", "ESP", 0, 1, 1, 0, 1, "26-Mar-03", "26-Mar-03"],
  ["Sweden", "SWE", 3, 2, 5, 0, 5, "28-Mar-03", "23-Apr-03"],
  ["Switzerland", "CHE", 0, 1, 1, 0, 1, "9-Mar-03", "9-Mar-03"],
  ["Thailand", "THA", 5, 4, 9, 2, 9, "11-Mar-03", "27-May-03"],
  ["United Kingdom", "GBR", 2, 2, 4, 0, 4, "1-Mar-03", "1-Apr-03"],
  ["United States", "USA", 13, 14, 27, 0, 27, "24-Feb-03", "13-Jul-03"],
  ["Viet Nam", "VNM", 39, 24, 63, 5, 1, "23-Feb-03", "14-Apr-03"],
]);
export const SARS_TOTAL = 8096; // the table's TOTAL row (cases); deaths 774

const MON = { Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06", Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12" };
export function whoDate(s) {
  const m = /^(\d{1,2})-([A-Z][a-z]{2})-(\d{2})$/.exec(s);
  if (!m || !MON[m[2]]) throw new Error(`heldout-refs: bad WHO date ${s}`);
  return `20${m[3]}-${MON[m[2]]}-${m[1].padStart(2, "0")}`;
}

export function buildSars(exposures) {
  const dates = {}, names = {}, totals = {};
  let sum = 0;
  for (const [name, iso, , , total, , , first] of SARS_TABLE) {
    if (dates[iso]) throw new Error(`heldout-refs: SARS ${iso} twice`);
    dates[iso] = whoDate(first); names[iso] = name; totals[iso] = total; sum += total;
  }
  if (sum !== SARS_TOTAL) throw new Error(`heldout-refs: SARS rows sum to ${sum}, the table's TOTAL is ${SARS_TOTAL}`);
  if (dates.CHN !== "2002-11-16") throw new Error("heldout-refs: SARS CHN first onset");
  return {
    name: "SARS 2003: date of onset of the first probable case per country (held out)",
    source: "World Health Organization, \"Summary of probable SARS cases with onset of illness from 1 November 2002 to " +
      "31 July 2003\" (based on data as of 31 December 2003; page revised 24 July 2015).",
    url: "https://www.who.int/publications/m/item/summary-of-probable-sars-cases-with-onset-of-illness-from-1-november-2002-to-31-july-2003",
    urlLegacy: "https://www.who.int/csr/sars/country/table2004_04_21/en/",
    asOf: "2003-12-31",
    revised: "2015-07-24",
    measure: "The table's column \"Date onset first probable case\": a date of illness onset, not of report. 29 rows, " +
      "transcribed in tools/heldout-refs.mjs (SARS_TABLE) with each row's name in the table; their totals sum to the TOTAL " +
      "row's 8,096 cases.",
    licence: "WHO terms of use (https://www.who.int/about/policies/publishing/copyright). The dates are facts, cited. " +
      "Test-only: the file is never inlined into the page.",
    use: "HELD-OUT validation reference for tools/realism.mjs (the heldout.sars* rows): reported, never targeted, computed " +
      "only with --heldout, --only heldout or --ladder. Tuning tools may not read it (tools/heldout-guard.mjs). Every " +
      "computation of a held-out score is logged in `exposures` (SPEC §11.2.1, §11.2.7).",
    heldOut: true,
    exposures,
    origin: "CHN",
    month: 11,
    t0: "2002-11-01",
    originNote: "The first known case had onset in Foshan, Guangdong, on 16 November 2002 (this table). The outbreak is " +
      "seeded in China at the start of November 2002, the start of WHO's onset window. Chosen before any measurement and " +
      "kept whatever it scores (SPEC §11.2.4).",
    variants: [{ id: "hk", origin: "HKG", month: 2, t0: "2003-02-01", exclude: ["CHN", "HKG"],
      note: "Sensitivity variant: most of the international spread came from the Metropole Hotel cluster in Hong Kong (a " +
        "doctor from Guangdong stayed there on 21 February 2003; guests carried the virus to Viet Nam, Singapore, Canada " +
        "and Ireland). Seeded in Hong Kong in February 2003 and scored on the full set without China and Hong Kong. It " +
        "needs Hong Kong as a country of the engine, so it is n/a on v4." }],
    fold: { ...FOLD },
    dates, names, totals,
    notes: "Dates are YYYY-MM-DD from the table's day-month-year. Names map to iso3 as China -> CHN, \"China, Hong Kong " +
      "SAR\" -> HKG, \"China, Macao SAR\" -> MAC, \"China, Taiwan\" -> TWN, Republic of Ireland -> IRL, Republic of Korea -> " +
      "KOR, Russian Federation -> RUS, Viet Nam -> VNM. The map set (SPEC §11.2.5) folds SGP into MYS and HKG and MAC into " +
      "CHN, the origin, leaving 25 scored countries; the full set scores every country of the engine (28 with Hong Kong, " +
      "Macao and Singapore, Taiwan included). The table's footnotes (Taiwan's discarded cases since 11 July 2003, the " +
      "United States' case definitions) concern totals, not first-onset dates.",
  };
}

// ------------------------------------------------------------------ CSV
export function parseCsv(text) {
  const rows = [];
  let row = [], f = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === "\"") { if (text[i + 1] === "\"") { f += "\""; i++; } else q = false; } else f += c;
    } else if (c === "\"") q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(f); f = ""; rows.push(row); row = [];
    } else f += c;
  }
  if (f !== "" || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.length > 1 || r[0] !== "");
}
const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

// ------------------------------------------------------------------ mpox 2022 (WHO via OWID)
export const MPOX_WINDOW = Object.freeze(["2022-05-01", "2022-12-31"]);
// WHO's 2022 list of countries that had reported mpox before the multi-country outbreak (Ghana: animals only).
export const MPOX_ENDEMIC = Object.freeze(["BEN", "CAF", "CIV", "CMR", "COD", "COG", "GAB", "GHA", "LBR", "NGA", "SLE", "SSD"]);
const MPOX_DISCREPANCIES = {
  BRA: "Dated 2022-05-10; first confirmed 8-9 June 2022 (the index case's symptom onset was 28 May).",
  MEX: "Dated 2022-05-17; confirmed 28 May 2022.",
  USA: "Dated 2022-05-10; first case announced 18 May 2022.",
  ZAF: "Dated 2022-07-03; NICD confirmation 22-23 June 2022.",
};

export function buildMpox(csvBuf, exposures, accessed = "2026-10-08") {
  const rows = parseCsv(csvBuf.toString("utf8"));
  const h = rows[0], iIso = h.indexOf("iso_code"), iDate = h.indexOf("date"), iTot = h.indexOf("total_cases");
  if (iIso < 0 || iDate < 0 || iTot < 0) throw new Error("heldout-refs: the OWID CSV lacks iso_code, date or total_cases");
  const first = {};
  for (const r of rows.slice(1)) {
    const iso = r[iIso];
    if (!iso || iso.startsWith("OWID_")) continue; // step 1: aggregates
    if (!(parseFloat(r[iTot]) > 0)) continue;
    if (!first[iso] || r[iDate] < first[iso]) first[iso] = r[iDate]; // step 2: the first date with total_cases > 0
  }
  const endemic = new Set(MPOX_ENDEMIC), afterWindow = {}, dates = {};
  for (const iso of Object.keys(first).sort()) {
    const d = first[iso];
    if (endemic.has(iso) || iso === "CHN") continue; // steps 4 and 5
    if (d < MPOX_WINDOW[0] || d > MPOX_WINDOW[1]) { afterWindow[iso] = d; continue; } // step 3
    dates[iso] = d; // step 6
  }
  if (Object.keys(dates).length !== 100) throw new Error(`heldout-refs: mpox has ${Object.keys(dates).length} dates in the window, not 100`);
  if (dates.CAN !== MPOX_WINDOW[0]) throw new Error("heldout-refs: Canada is no longer dated at the series start");
  if (dates.GBR !== "2022-05-07") throw new Error(`heldout-refs: the United Kingdom is dated ${dates.GBR}`);
  for (const k of Object.keys(MPOX_DISCREPANCIES)) if (!dates[k]) throw new Error(`heldout-refs: mpox lacks ${k}`);
  return {
    name: "mpox 2022: first confirmed case per country, multi-country outbreak (held out)",
    source: "World Health Organization, \"Mpox confirmed cases and deaths\", the validated daily series " +
      "(https://xmart-api-public.who.int/MPX/V_MPX_VALIDATED_DAILY), as republished by Our World in Data.",
    url: "https://catalog.ourworldindata.org/explorers/who/latest/monkeypox/monkeypox.csv",
    repo: "https://github.com/owid/monkeypox",
    licence: "WHO Global Mpox Trends, CC BY-NC-SA 3.0 IGO; republished by Our World in Data",
    credit: "WHO, via Our World in Data",
    accessed,
    sha256: sha256(csvBuf),
    use: "HELD-OUT validation reference for tools/realism.mjs (the heldout.mpox* rows): reported, never targeted, computed " +
      "only with --heldout, --only heldout or --ladder. Tuning tools may not read it (tools/heldout-guard.mjs). Every " +
      "computation of a held-out score is logged in `exposures` (SPEC §11.2.1, §11.2.7). Test-only: never inlined into the " +
      "page. OWID's own CC BY 4.0 does not apply: data it republishes from third parties keep the provider's licence, and " +
      "this derived first-date file carries WHO's non-commercial, share-alike terms.",
    heldOut: true,
    exposures,
    window: [...MPOX_WINDOW],
    origin: "GBR",
    month: 4,
    t0: "2022-04-01",
    originNote: "The United Kingdom was the first country to confirm a case of the multi-country outbreak (7 May 2022; WHO " +
      "Disease Outbreak News, 16 May 2022) and is among the earliest in WHO's dated series. It is seeded in April 2022 " +
      "because cases had onsets before the first confirmation. Chosen before any measurement and kept whatever it scores " +
      "(SPEC §11.2.4).",
    variants: [{ id: "nga", origin: "NGA", month: 3, t0: "2022-03-01",
      note: "Sensitivity variant: the outbreak's lineage (clade IIb, B.1) descends from the one circulating in Nigeria since " +
        "2017. Seeded in Nigeria in March 2022 and scored on the full set. Nigeria is endemic, so it is never a scored " +
        "country." }],
    fold: { ...FOLD },
    excluded: { endemic: [...MPOX_ENDEMIC], aggregated: ["CHN"], afterWindow },
    censoredAtStart: ["CAN"],
    knownDiscrepancies: MPOX_DISCREPANCIES,
    dates,
    notes: "Extraction (pre-registered, SPEC §11.2.3; `node tools/heldout-refs.mjs --check` rebuilds this file from the " +
      "unedited CSV, data/raw/owid-mpox.csv): (1) skip aggregate rows (iso_code starting with OWID_, or empty); (2) for each " +
      "iso_code, the first date with total_cases > 0; (3) keep dates from 2022-05-01 to 2022-12-31, the first year of the " +
      "multi-country clade IIb outbreak (later first cases, mostly the 2024 clade I spread, are listed in " +
      "excluded.afterWindow); (4) drop the 12 countries WHO listed in 2022 as having reported mpox before the outbreak " +
      "(excluded.endemic); (5) drop CHN: WHO reports China with Taiwan, Hong Kong and Macao included and the row cannot be " +
      "split (its 24 June 2022 date is Taiwan's first case), and TWN, HKG and MAC have no rows of their own; (6) keep the " +
      "rest, 100 rows. Eight are territories the model does not have (ABW, BMU, CUW, GIB, GLP, GUM, MAF, MTQ); the harness " +
      "skips them. What the dates mean: the first day WHO's validated series shows a confirmed case for the country. WHO's " +
      "series mixes report and onset dating by country: the Americas are often dated earlier than announced, and a few " +
      "countries later. The series starts on 2022-05-01, so any earlier case sits on that date (censoredAtStart: Canada, " +
      "which announced its first cases on 19 May 2022). Spot checks: the UK (05-07), Singapore (06-21), South Korea " +
      "(06-22), India (07-14), Japan (07-25) and Viet Nam (10-03) match their announcements; knownDiscrepancies lists four " +
      "that do not. This affects how the held-out score is read, not the score. No confirmation-date variant is added: it " +
      "would need a second hand-built date list after the scores had been seen (SPEC §11.14). The CSV served on 8 October " +
      "2026 was last modified on 20 February 2025 (7,975,197 bytes), the designer's snapshot; sha256 above.",
  };
}

// ------------------------------------------------------------------ COVID-19 full set (JHU CSSE)
// JHU's Country/Region name for each small country; Hong Kong and Macau are provinces of China in the JHU file.
const JHU_SMALL = {
  Andorra: "AND", "Antigua and Barbuda": "ATG", Bahrain: "BHR", Barbados: "BRB", "Cabo Verde": "CPV", Comoros: "COM",
  Dominica: "DMA", Kiribati: "KIR", Grenada: "GRD", Liechtenstein: "LIE", Maldives: "MDV", Malta: "MLT", Mauritius: "MUS",
  Monaco: "MCO", Micronesia: "FSM", "Marshall Islands": "MHL", "Saint Kitts and Nevis": "KNA", "Saint Lucia": "LCA",
  "Saint Vincent and the Grenadines": "VCT", "San Marino": "SMR", "Sao Tome and Principe": "STP", Seychelles: "SYC",
  Singapore: "SGP", Tonga: "TON", Samoa: "WSM", Malaysia: "MYS",
};
const JHU_PROVINCES = { "China|Hong Kong": "HKG", "China|Macau": "MAC" };

export function jhuFirstDates(csvBuf) {
  const rows = parseCsv(csvBuf.toString("utf8"));
  const h = rows[0], cols = h.slice(4).map((s) => {
    const [m, d, y] = s.split("/").map(Number);
    return `20${String(y).padStart(2, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  });
  const out = {};
  for (const r of rows.slice(1)) {
    const prov = r[0], country = r[1];
    const iso = prov ? JHU_PROVINCES[`${country}|${prov}`] : JHU_SMALL[country];
    if (!iso) continue;
    const k = r.slice(4).findIndex((v) => parseFloat(v) > 0);
    if (k < 0) continue;
    if (!out[iso] || cols[k] < out[iso]) out[iso] = cols[k];
  }
  return out;
}

// ------------------------------------------------------------------ H1N1 full set (Wikipedia, plus official sources)
// The small countries' rows of Wikipedia's "2009 swine flu pandemic tables" (table "Confirmed cases", the same revision
// as `dates`), Malaysia's own row, and the three Chinese dates the table cannot give: its "China" row (2009-05-01) is
// Hong Kong's case, which `dates` already folds into CHN.
const WP = "Wikipedia, 2009 swine flu pandemic tables (Confirmed cases)";
export const H1N1_FULL = Object.freeze({
  MYS: ["2009-05-17", `${WP}: Malaysia (own row)`],
  SGP: ["2009-05-27", `${WP}: Singapore`],
  HKG: ["2009-05-01", `${WP}: China (Hong Kong's case: a traveller from Mexico confirmed by the Department of Health on 1 May 2009)`],
  CHN: ["2009-05-11", "China Ministry of Health, first mainland case (Chengdu, Sichuan), announced and reported to WHO on 11 May 2009 (China Daily, https://www.chinadaily.com.cn/china/2009-05/11/content_7763643.htm)"],
  MAC: ["2009-06-18", "Macao SAR Government Information Bureau, \"Visitor from Manila confirmed as first imported Influenza A (H1N1) case\", 18 June 2009 (https://www.gcs.gov.mo/detail/en/N09FRInNz4)"],
  BHR: ["2009-05-27", `${WP}: Bahrain`],
  MLT: ["2009-06-03", `${WP}: Malta`],
  MUS: ["2009-07-01", `${WP}: Mauritius`],
  MDV: ["2009-06-27", `${WP}: Maldives`],
  CPV: ["2009-06-24", `${WP}: Cape Verde`],
  SYC: ["2009-07-08", `${WP}: Seychelles`],
  BRB: ["2009-06-05", `${WP}: Barbados`],
  LCA: ["2009-07-01", `${WP}: Saint Lucia`],
  GRD: ["2009-06-29", `${WP}: Grenada`],
  VCT: ["2009-07-10", `${WP}: Saint Vincent and the Grenadines`],
  ATG: ["2009-06-24", `${WP}: Antigua and Barbuda`],
  DMA: ["2009-06-08", `${WP}: Dominica`],
  KNA: ["2009-07-16", `${WP}: Saint Kitts and Nevis`],
  WSM: ["2009-06-17", `${WP}: Samoa`],
  TON: ["2009-07-15", `${WP}: Tonga`],
  KIR: ["2009-08-09", `${WP}: Kiribati`],
  FSM: ["2009-07-22", `${WP}: Federated States of Micronesia`],
  MHL: ["2009-08-09", `${WP}: Marshall Islands`],
  AND: ["2009-06-29", `${WP}: Andorra`],
  MCO: ["2009-06-29", `${WP}: Monaco`],
  LIE: ["2009-08-09", `${WP}: Liechtenstein`],
});

// Map set of a full date list: fold, then the earliest date per target (SPEC §7.4).
export function foldDates(dates, fold = FOLD) {
  const out = {};
  for (const [iso, d] of Object.entries(dates)) {
    const t = fold[iso] || iso;
    if (!out[t] || d < out[t]) out[t] = d;
  }
  return out;
}

function sortObj(o) { return Object.fromEntries(Object.keys(o).sort().map((k) => [k, o[k]])); }

function extend(ref, own, sourceOf, notesFull) {
  // datesFull: `dates` unfolded (Malaysia's and China's own dates where they differ) plus the small countries
  const full = { ...ref.dates };
  const src = {};
  for (const [iso, d] of Object.entries(own)) {
    if (full[iso] === d) continue;
    full[iso] = d; src[iso] = sourceOf(iso);
  }
  // the map set of datesFull must give `dates` back on every key of `dates`
  const folded = foldDates(full);
  for (const [iso, d] of Object.entries(ref.dates)) {
    if (folded[iso] !== d) throw new Error(`heldout-refs: ${ref.name}: folding datesFull gives ${iso} ${folded[iso]}, dates has ${d}`);
  }
  const out = { ...ref };
  delete out.fold; delete out.datesFull; delete out.dateSourceFull; delete out.notesFull;
  return { ...out, fold: { ...FOLD }, datesFull: sortObj(full), dateSourceFull: sortObj(src), notesFull };
}

export function buildCovid(ref, jhuBuf) {
  const jhu = jhuFirstDates(jhuBuf), own = {};
  for (const iso of [...SMALL, "MYS"]) if (jhu[iso]) own[iso] = jhu[iso];
  const missing = SMALL.filter((k) => !own[k]);
  return extend(ref, own, (iso) => (iso === "HKG" || iso === "MAC" ? "JHU (province of China)" : iso === "MYS" ? "JHU (Malaysia's own row)" : "JHU"),
    "datesFull adds the small countries of SPEC §11.5.1 and Malaysia's own date from the same JHU file and rule as `dates` " +
    "(data/raw/jhu_confirmed_global.csv, unedited; Hong Kong and Macau are provinces of China in it). `dates` folds them " +
    "(fold: SGP -> MYS, HKG and MAC -> CHN) and is unchanged; folding datesFull gives it back. China keeps WHO Situation " +
    "Report 1's date: it is the origin, never scored." + (missing.length ? ` No JHU date: ${missing.join(", ")}.` : " Every small country has a JHU date."));
}

export function buildH1n1(ref) {
  const own = Object.fromEntries(Object.entries(H1N1_FULL).map(([k, v]) => [k, v[0]]));
  const missing = SMALL.filter((k) => !own[k]);
  return extend(ref, own, (iso) => H1N1_FULL[iso][1],
    "datesFull adds the small countries of SPEC §11.5.1 that have a row in the same Wikipedia table as `dates`, " +
    "Malaysia's own row, Hong Kong (the table's \"China\" row, 2009-05-01, is Hong Kong's case, which `dates` folds into " +
    "CHN), mainland China's own first case (11 May 2009, China's Ministry of Health) and Macao (18 June 2009, the Macao " +
    "SAR government). WHO's Influenza A(H1N1) updates list China in one row with Hong Kong and Macao (for example update " +
    "51, 19 June 2009), so they cannot date Macao or the mainland; the official announcements are used instead. Difference " +
    "from the design's prototype values (SPEC §11.2.6): the prototype left Macao out for want of a WHO date (full set " +
    "n=151); this file dates it from the Macao government's announcement, the best documented source (n=152 without the " +
    "origin). It was added for its source, before any full-set score was computed with it. No date could be sourced for " +
    `${missing.join(", ")} (no row in the table): they are left out. Folding datesFull gives \`dates\` back.`);
}

// ------------------------------------------------------------------ main
const json1 = (o) => JSON.stringify(o, null, 1) + "\n";
function existing(root, f) {
  const p = resolve(root, f);
  return existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null;
}
function exposuresOf(prev) {
  if (!prev || !Array.isArray(prev.exposures)) return DESIGN_EXPOSURES;
  const head = prev.exposures.slice(0, DESIGN_EXPOSURES.length).map((e) => e.stage);
  if (head.join("|") !== DESIGN_EXPOSURES.map((e) => e.stage).join("|")) throw new Error("heldout-refs: the exposure log does not start with the design entries");
  return prev.exposures;
}

export function buildAll(root = ROOT, { need = ["sars", "mpox", "covid", "h1n1"] } = {}) {
  const out = {};
  if (need.includes("sars")) out.sars = json1(buildSars(exposuresOf(existing(root, FILES.sars))));
  if (need.includes("mpox")) out.mpox = json1(buildMpox(readFileSync(resolve(root, RAW.mpox)), exposuresOf(existing(root, FILES.mpox))));
  if (need.includes("covid")) out.covid = json1(buildCovid(existing(root, FILES.covid), readFileSync(resolve(root, RAW.jhu))));
  if (need.includes("h1n1")) out.h1n1 = json1(buildH1n1(existing(root, FILES.h1n1)));
  return out;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const need = ["sars", "h1n1"];
  const skipped = [];
  if (existsSync(resolve(ROOT, RAW.mpox))) need.push("mpox"); else skipped.push(`mpox (no ${RAW.mpox})`);
  if (existsSync(resolve(ROOT, RAW.jhu))) need.push("covid"); else skipped.push(`covid (no ${RAW.jhu})`);
  const built = buildAll(ROOT, { need });
  let bad = 0;
  for (const [k, text] of Object.entries(built)) {
    const p = resolve(ROOT, FILES[k]);
    if (check) {
      const cur = existsSync(p) ? readFileSync(p, "utf8") : null;
      const ok = cur === text;
      if (!ok) bad++;
      console.log(`${ok ? "ok  " : "DIFF"} ${FILES[k]}`);
    } else {
      writeFileSync(p, text);
      console.log(`wrote ${FILES[k]} (${text.length} bytes)`);
    }
  }
  for (const s of skipped) console.log(`skipped ${s}`);
  if (bad) process.exit(1);
}
