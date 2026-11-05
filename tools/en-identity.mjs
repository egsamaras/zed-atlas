#!/usr/bin/env node
// tools/en-identity.mjs (package 12, plan section 1.4 and §8; U12-1): the English-identity DOM test.
//
//   node tools/en-identity.mjs --capture [--page <preview.html>] [--out <fixture.json>] [--only <prefix>]
//       captures the baseline: every visible text node, every accessible name, title, placeholder, aria-valuetext and
//       alt, the CSS-generated texts and the visible form values, per surface and state (runStates below), in both themes
//       at 1440 and 390 px, in zombie mode and in pathogen mode (COVID-like and H1N1-like), twice: (a) framed, the page
//       inside a local <iframe sandbox="allow-scripts"> wrapper (the viewer's condition), and (b) at top level. The
//       default page is dist/preview.html and the default output test/fixtures/en-identity.json (taken at G0 on package
//       11's accepted head, before any package 12 change).
//   node tools/en-identity.mjs --compare <a|b|c> --page <file> [--fixture <fixture.json>] [--only <prefix>]
//       U12-1's three runs: (a) the page framed against baseline (a); (b) dist/preview.html at top level against
//       baseline (b); (c) the offline file at top level against baseline (b). Every difference is printed (state,
//       selector, kind, and the old and new text, or their sha256 where the text is held-out-adjacent); a difference is
//       allowed only by an entry of the fixture's `allow` list (a fix id of plan §1.2 with R-A's agreement, or the run's
//       G-top and K20 items). Exit 0 when nothing else differs.
//
// Held-out rules (plan section 4.6, K4): `#g-real` is never captured as text (one sha256 of its text, computed in the page, and
// it is set to display: none before anything is read); package 11's SARS-like and mpox-like preset surfaces (their
// blurbs, caveat and sources, the mpox-like orders reason, and any element whose text holds one of those strings) are
// marked in the page, set to visibility: hidden and stored as sha256 only; every captured text matching the count-only
// held-out-name scan (/sars|mpox|held/i) is stored as a sha256 only. Hashes are computed in the page; no such text is
// returned to this process or printed. No SARS-like or mpox-like world is ever run: only the COVID-like and H1N1-like
// presets are loaded or selected. Screenshots (this tool takes none): every screenshot in package 12 goes through
// k4Screenshot below (K4's screenshot guard; review G2 round 1).
// Network (U12-2, plan §8 "request interception on every page of every run"; review round 1): every session's page
// intercepts its requests and build.mjs's netVerdict decides by the page under test: the offline file may reach nothing, the
// fragment only the two pinned CDN scripts and Google Fonts; anything else is aborted and counted. Each run prints one line
// (netLine) with the count, every refused request is a difference, and tools/smoke.mjs fails U12-1 without that line or on
// any refused request.
// Errors and CSP violations (plan §8, "Every check fails on page errors"; review round 2): a load that the offline file's CSP
// blocks never reaches request interception, so every document of every session (the frame's too) reports its
// securitypolicyviolation events to this process through an exposed binding, before any of the page's scripts. Each
// session's log (<width>/<session>/_log, and _plog for its pseudo-locale pass) keeps them with its console and page
// errors. Compare mode makes every CSP violation a difference, and every console or page error that the baseline's log of
// the same session does not hold (the halt cover's session holds two deliberate ones); the pseudo-locale logs have no
// baseline, so each of their errors is one. Each run prints one more line (logLine) with the two counts, which
// tools/smoke.mjs also requires.
// Run-specific additions (package 12, step 3; plan §1.2 G-top, plan section 1.4, K20): RUN_ADDS allows, only in its runs and only as new
// entries, what a top-level page adds to the report sheet (G-top: "Print / Save as PDF"; the Save hint shows only after a
// Save, which no state presses) and what the offline file adds to the help (K20's section); each is also expected there,
// so a run in which it never appears fails. RUN_NOT_SHOWN lists the template elements only the offline file shows (K20's
// section), for the cross-check of runs (a) and (b). Each run prints one line with these counts (addsLine). The fixture's
// own `allow` list is for the fix ids of plan §1.2 (E1–E17, E2b), with R-A's agreement.
// Determinism: Math.random is replaced by a seeded generator before the page's scripts run (the same seed in every
// run), the offline file's slow-engine probe (K14) is held off (window.ZedSlowOverride = false: its notice is a
// timing-driven surface, tested by U12-3 (e) and U12-10; the fragment has no probe), the demo is paused before its
// first frame, and every state is read three times (twice in the light theme, 400 ms
// apart, and once in the dark); an entry that differs between the reads, or a timing-driven surface (VOLATILE: a ticking
// clock, the throttled live region), is stored as volatile (its key only) and compared by presence.
// The states (runStates): per session, the demo or a disease run at fixed days, a past day viewed, the story tip, the
// country panel (patient zero, a fallen country, a regional one, a calm one), the Table and each sort (re-sorted states
// keep the row order only), the search (a match, no match), fog on, help, the guide (every section, from one capture),
// the setup (Advanced open, the pathogen tab or the session's preset), the seed and scenario-code fields (valid and
// invalid), the end card (fog off and on), and exercise mode (the planner, the briefing, the desk and its tabs, the
// facilitator panel, a brief, the inject, run and truth sheets, a staged order, two turns, the reveal, the report, the
// record, the resume banner) and the halt cover. Cross-checks: every text-bearing element of src/index.html is shown in
// some state or listed in NOT_SHOWN with its reason, and every exercise text U10-13's pseudo locale brackets is captured.

import puppeteer from 'puppeteer-core';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { netVerdict } from '../build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const FIXTURE = 'test/fixtures/en-identity.json';
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
export const VIEWS = Object.freeze({
  1440: { width: 1440, height: 1000, deviceScaleFactor: 1 },
  390: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
});
// The sessions of one framing: a mode (and its preset), a width. `halt` is the exercise halt cover's own session.
export const SESSIONS = Object.freeze([
  { id: 'zombie', mode: 'zombie' },
  { id: 'covid', mode: 'pathogen', preset: 'covid', pz: '156', seed: 1 },
  { id: 'h1n1', mode: 'pathogen', preset: 'h1n1', pz: '484', seed: 1 },
  { id: 'halt', mode: 'zombie', halt: true },
]);
// Surfaces whose text depends on timing: the throttled live region, the exercise's clock and the facilitator's countdown.
// Their entries are compared by presence only.
export const VOLATILE = Object.freeze([/^#live\|/, /^#ex-clock\|/, /^#ex-cd-v\|/, /^#ex-cd\|/]);
// Template elements that hold text but are shown in none of the tested states, each with the reason (the cross-check of
// plan §8). Filled at G0 from the first capture.
const PILL = 'shown only when the end card opens while it is scrolled out of view on a wide layout (showFinalPill, called as ' +
  'the card opens); opening the card brings it into view, so no scripted state reaches it; its label is set by showFinalPill';
export const NOT_SHOWN = Object.freeze({ '#final-pill': PILL, '#final-pill span.pill-arrow': PILL });
// Only these pathogen presets are ever loaded, selected or run (K4; package 11's P11_RUN).
const RUN_OK = new Set(['covid', 'h1n1']);
// The binding each document reports its CSP violations through, and how many errors and violations a stored log keeps.
export const CSP_BINDING = '__p12CspReport';
const LOG_KEEP = 50;
const isLog = (key) => /\/_p?log$/.test(key);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- in-page code (passed as strings into the page and its frame) ---------------------------------------------------
// A small synchronous SHA-256 over UTF-8, so held-out-adjacent text is hashed where it lives.
const SHA = `(function () {
  const K = new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,
    0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,
    0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,
    0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,
    0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,
    0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
  return function sha256(str) {
    const b = new TextEncoder().encode(str), l = b.length, n = ((l + 9 + 63) >> 6) << 6, m = new Uint8Array(n);
    m.set(b); m[l] = 0x80;
    const dv = new DataView(m.buffer); dv.setUint32(n - 4, l * 8 >>> 0); dv.setUint32(n - 8, Math.floor(l / 0x20000000));
    const H = new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]), W = new Uint32Array(64);
    const r = (x, k) => (x >>> k) | (x << (32 - k));
    for (let o = 0; o < n; o += 64) {
      for (let i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (let i = 16; i < 64; i++) { const s0 = r(W[i-15],7) ^ r(W[i-15],18) ^ (W[i-15] >>> 3), s1 = r(W[i-2],17) ^ r(W[i-2],19) ^ (W[i-2] >>> 10); W[i] = (W[i-16] + s0 + W[i-7] + s1) >>> 0; }
      let [a, bb, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 = (h + (r(e,6) ^ r(e,11) ^ r(e,25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) >>> 0, t2 = ((r(a,2) ^ r(a,13) ^ r(a,22)) + ((a & bb) ^ (a & c) ^ (bb & c))) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = bb; bb = a; a = (t1 + t2) >>> 0;
      }
      H[0] += a; H[1] += bb; H[2] += c; H[3] += d; H[4] += e; H[5] += f; H[6] += g; H[7] += h;
    }
    return Array.from(H, (x) => x.toString(16).padStart(8, '0')).join('');
  };
})()`;

// Before the page's scripts: a seeded Math.random (mulberry32), the same in every run.
function seedRandom() {
  let a = 0x2f6b9a1d;
  Math.random = function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
// Before the page's scripts: the demo, which starts playing during the page's init, is paused before its first frame
// (a microtask queued when the page exposes window.ZedDebug runs once init returns), so every run starts on the same day.
function pauseAtBoot() {
  let real;
  Object.defineProperty(window, 'ZedDebug', { configurable: true, enumerable: true, get() { return real; }, set(v) {
    real = v;
    queueMicrotask(() => { try { if (real && real.sim) real.pause(); } catch (e) { /* not ready */ } });
  } });
}
// Before the page's scripts, in every document (the frame's too): each CSP violation is reported to this process through
// the exposed binding (review round 2).
function cspReporter(binding) {
  document.addEventListener('securitypolicyviolation', (e) => {
    try { window[binding](`${e.violatedDirective} ${e.blockedURI || ''}`.trim()); } catch (x) { /* the binding is missing */ }
  });
}
// The exercise halt cover's session (package 10's U10-11 injection): the observer fails after window.__failAfter.
function haltInit() {
  let real;
  window.__failAfter = 1e9;
  Object.defineProperty(window, 'ZOfficial', { configurable: true, get() { return real; }, set(v) {
    real = Object.assign({}, v, { observe(sim) {
      return new Proxy(v.observe(sim), { get(t, k) {
        if (k === 'sample') return function () { if (t.sim.day > window.__failAfter) throw new Error('injected observer fault (en-identity halt state)'); return t.sample(); };
        const x = Reflect.get(t, k, t);
        return typeof x === 'function' ? x.bind(t) : x;
      } });
    } });
  } });
}

// Marks and hides the held-out preset surfaces and #g-real (K4, plan section 4.6). Returns the count of marked elements.
// The held-out strings are read from the page's own data and never leave it.
const HIDE = `(function () {
  const doc = document;
  if (!doc.getElementById('p12-hide')) {
    const st = doc.createElement('style'); st.id = 'p12-hide';
    st.textContent = '#g-real{display:none!important}[data-p12-ho]{visibility:hidden!important}';
    (doc.head || doc.documentElement).appendChild(st);
  }
  const P = window.ZSim && window.ZSim.PATHOGEN && window.ZSim.PATHOGEN.PRESETS;
  const strs = [], shared = new Set();
  const held = (id) => !!(P[id] && (P[id].heldOut || id === 'sars' || id === 'mpox'));
  // a string the shown presets also carry (a citation shared with the H1N1-like preset, say) is ordinary text
  if (P) for (const id of Object.keys(P)) if (!held(id)) for (const s of [P[id].blurb, P[id].caveat].concat(P[id].sources || [])) if (typeof s === 'string') shared.add(s.trim());
  if (P) for (const id of Object.keys(P)) {
    if (!held(id)) continue;
    const p = P[id];
    for (const s of [p.blurb, p.caveat].concat(p.sources || [])) if (typeof s === 'string' && s.trim().length >= 12 && !shared.has(s.trim())) strs.push(s.trim());
  }
  try { const c = window.ZTerms && window.ZTerms.PATHOGEN && window.ZTerms.PATHOGEN['setup.orders.contact']; if (typeof c === 'string') strs.push(c.trim().slice(0, 40)); } catch (e) { /* none */ }
  const SEL = ['#pg-preset-options label:has(input[value="sars"]) .preset-blurb', '#pg-preset-options label:has(input[value="mpox"]) .preset-blurb'];
  let n = 0;
  for (const s of SEL) for (const el of doc.querySelectorAll(s)) { if (!el.hasAttribute('data-p12-ho')) { el.setAttribute('data-p12-ho', ''); n++; } }
  const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let t = tw.nextNode(); t; t = tw.nextNode()) {
    const v = t.textContent;
    if (!v || v.length < 12) continue;
    if (strs.some((s) => v.includes(s) || (v.length >= 24 && s.includes(v.trim())))) {
      const el = t.parentElement;
      if (el && !el.hasAttribute('data-p12-ho') && !el.closest('script, style')) { el.setAttribute('data-p12-ho', ''); n++; }
    }
  }
  // the attributes: an element whose title or aria-label holds one of the strings
  for (const el of doc.querySelectorAll('[title], [aria-label]')) {
    const v = (el.getAttribute('title') || '') + ' ' + (el.getAttribute('aria-label') || '');
    if (strs.some((s) => v.includes(s)) && !el.hasAttribute('data-p12-ho')) { el.setAttribute('data-p12-ho', ''); n++; }
  }
  const gr = doc.getElementById('g-real');
  return { marked: n, strings: strs.length, gReal: !!gr, gRealHidden: gr ? getComputedStyle(gr).display === 'none' : true };
})()`;

// The capture: [key, kind, text] entries, where key is a short selector path and text is the text, or '#' + its
// sha256 where held-out-adjacent.
const SNAP = `(function (opt) {
  const sha256 = ${SHA};
  const HO = /sars|mpox|held/i;
  const doc = document, out = [], seen = new Map();
  const norm = (s) => String(s).replace(/\\s+/g, ' ').trim();
  const pathOf = (el) => {
    const parts = [];
    for (let e = el; e && e !== doc.documentElement; e = e.parentElement) {
      if (e.id && !/^p12-/.test(e.id)) { parts.unshift('#' + e.id); break; }
      const tag = e.tagName.toLowerCase();
      if (tag === 'body') { parts.unshift('body'); break; }
      let k = 1; for (let s = e.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === e.tagName) k++;
      parts.unshift(tag + ':' + k);
    }
    return parts.join('>');
  };
  const add = (el, kind, text, forceHash) => {
    const t = norm(text);
    if (!t) return;
    let key = pathOf(el) + '|' + kind;
    const c = seen.get(key) || 0; seen.set(key, c + 1);
    if (c) key += '~' + c;
    const ho = forceHash || HO.test(t) || !!el.closest('[data-p12-ho]');
    out.push([key, ho ? '#' + sha256(t) : t]);
  };
  const shown = (el) => !el.closest('[hidden], script, style, #g-real, template') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  // #g-real: one sha256 of its text, never its text
  const gr = doc.getElementById('g-real');
  if (gr) out.push(['#g-real|section', '#' + sha256(norm(gr.textContent))]);
  // the held-out preset surfaces: one sha256 each (they are hidden, so the text walk skips them)
  for (const el of doc.querySelectorAll('[data-p12-ho]')) if (!el.closest('[hidden], #g-real') && !el.parentElement.closest('[data-p12-ho]')) add(el, 'heldout', el.textContent, true);
  // visible text nodes
  const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const el = n.parentElement;
    if (!el || !n.textContent.trim()) continue;
    const tag = el.tagName.toLowerCase();
    if (tag === 'title' && el.parentElement && el.parentElement.closest('svg')) {
      if (!el.closest('[hidden], #g-real') && el.parentElement.getClientRects().length > 0 && !el.closest('[data-p12-ho]')) add(el, 'svgtitle', n.textContent);
      continue;
    }
    if (tag === 'option' || el.closest('datalist, select')) continue;
    if (el.closest('[data-p12-ho]')) continue;
    if (!shown(el)) continue;
    add(el, 't', n.textContent);
  }
  // attributes and form values of rendered elements
  const exposed = (el) => !el.closest('[aria-hidden="true"]');
  for (const el of doc.body.querySelectorAll('*')) {
    if (el.closest('[hidden], script, style, #g-real, [data-p12-ho]')) continue;
    const r = el.getClientRects().length > 0;
    if (!r) continue;
    for (const a of ['aria-label', 'title', 'placeholder', 'aria-valuetext', 'alt', 'aria-description', 'aria-roledescription']) if (el.hasAttribute(a)) add(el, a, el.getAttribute(a));
    const tag = el.tagName.toLowerCase();
    if ((tag === 'input' && !/^(checkbox|radio|range|hidden|button|submit)$/.test(el.type)) || tag === 'textarea') add(el, 'value', el.value);
    if (tag === 'select' && el.selectedIndex >= 0 && el.options[el.selectedIndex]) add(el, 'selected', el.options[el.selectedIndex].textContent);
    if ((tag === 'input' && /^(checkbox|radio)$/.test(el.type))) out.push([pathOf(el) + '|checked', el.checked ? '1' : '0']);
    for (const ps of ['::before', '::after']) {
      const cs = getComputedStyle(el, ps), c = cs.content;
      if (!c || c === 'none' || c === 'normal' || cs.display === 'none') continue;
      const q = [...c.matchAll(/"((?:[^"\\\\]|\\\\.)*)"/g)].map((m) => m[1]).join('').trim();
      if (/[A-Za-z]/.test(q)) add(el, 'css' + ps, q);
    }
    // the accessible name of what a reader can reach (a simple computation: labelledby, label, aria-label, content, title)
    if (!exposed(el)) continue;
    const role = el.getAttribute('role');
    if (!(/^(button|a|input|select|textarea|summary|table|dialog)$/.test(tag) || role || el.hasAttribute('tabindex') || (tag === 'svg' && role))) continue;
    if (tag === 'a' && !el.hasAttribute('href')) continue;
    let name = '';
    if (el.hasAttribute('aria-labelledby')) name = el.getAttribute('aria-labelledby').split(/\\s+/).map((id) => { const x = doc.getElementById(id); return x ? x.textContent : ''; }).join(' ');
    else if (el.hasAttribute('aria-label')) name = el.getAttribute('aria-label');
    else if (/^(input|select|textarea)$/.test(tag)) { const lb = (el.id && doc.querySelector('label[for="' + el.id + '"]')) || el.closest('label'); name = lb ? lb.textContent : ''; }
    else if (tag === 'table') { const cap = el.querySelector('caption'); name = cap ? cap.textContent : ''; }
    else if (/^(button|a|summary)$/.test(tag) || /^(button|tab|radio|option|link|checkbox|switch|menuitem)$/.test(role || '')) name = el.textContent;
    if (!norm(name) && el.hasAttribute('title')) name = el.getAttribute('title');
    add(el, 'name' + (role ? '[' + role + ']' : ''), name);
  }
  // a re-sorted Table (opt.order): its rows' text is the unsorted capture's; here only the order of the rows' keys
  if (opt && opt.order) {
    const tb = doc.querySelector('#country-table tbody');
    const keep = out.filter(([k]) => !k.startsWith('#country-table>tbody'));
    keep.push(['#country-table>tbody|order', tb ? [...tb.querySelectorAll('tr[data-key]')].map((r) => r.getAttribute('data-key')).join(',') : '']);
    return keep;
  }
  return out;
})`;

// The template's text-bearing elements that a capture state must show (the cross-check of plan §8): by id, or a path
// from the nearest id. Reads src/index.html (no line is printed).
export function templateElements(root = ROOT) {
  const html = readFileSync(path.join(root, 'src', 'index.html'), 'utf8');
  const VOID = new Set(['input', 'br', 'img', 'meta', 'link', 'hr', 'source', 'col', 'area', 'base', 'wbr', 'track', 'embed', 'param']);
  const stack = [], els = [];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[^\s=>]+(?:="[^"]*")?)*)\s*\/?>|([^<]+)/g;
  let m;
  while ((m = re.exec(html))) {
    if (m[0].startsWith('<!--')) continue;
    if (m[1]) { const t = m[1].toLowerCase(); while (stack.length && stack[stack.length - 1].tag !== t) stack.pop(); stack.pop(); continue; }
    if (m[2]) {
      const tag = m[2].toLowerCase();
      if (/^(title|script|style|link|svg)$/.test(tag) && tag !== 'svg') { if (tag === 'script' || tag === 'title') { const end = html.indexOf('</' + tag, re.lastIndex); re.lastIndex = html.indexOf('>', end) + 1; } continue; }
      const attrs = {};
      for (const a of m[3].matchAll(/([^\s=>]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] == null ? '' : a[2];
      const parent = stack[stack.length - 1] || null;
      const el = { tag, attrs, parent, kids: 0, text: false, sameTag: 0 };
      if (parent) { parent.kids++; el.sameTag = (parent.tagCount = parent.tagCount || {}, parent.tagCount[tag] = (parent.tagCount[tag] || 0) + 1); }
      if (attrs['aria-label'] || attrs.title || attrs.placeholder) el.text = true;
      els.push(el);
      if (!VOID.has(tag)) stack.push(el);
      continue;
    }
    if (m[4] && m[4].trim() && stack.length) stack[stack.length - 1].text = true;
  }
  const under = (anc) => els.filter((e) => { for (let x = e.parent; x; x = x.parent) if (x === anc) return true; return false; });
  const keyOf = (el) => {
    if (el.attrs.id) return '#' + el.attrs.id;
    if (el.tag === 'label' && el.attrs.for) return `label[for="${el.attrs.for}"]`;
    let anc = el.parent;
    while (anc && !anc.attrs.id) anc = anc.parent;
    if (anc && el.attrs.class) {
      const c = el.attrs.class.split(/\s+/)[0];
      const same = under(anc).filter((e) => e.tag === el.tag && (e.attrs.class || '').split(/\s+/).includes(c));
      if (same.length === 1) return `#${anc.attrs.id} ${el.tag}.${c}`;
    }
    const parts = [];
    for (let e = el; e; e = e.parent) {
      if (e.attrs.id) { parts.unshift('#' + e.attrs.id); return parts.join(' > '); }
      if (!e.parent) { parts.unshift(e.tag + (e.attrs.class ? '.' + e.attrs.class.split(/\s+/)[0] : '')); break; }
      parts.unshift(`${e.tag}:nth-of-type(${e.sameTag})`);
    }
    return parts.join(' > ');
  };
  return els.filter((e) => e.text).map((e) => keyOf(e));
}

// ---- the network (U12-2 on every page of a run) ------------------------------------------------------------------------
// The run's count over every session's page; refused holds one line per aborted request.
export const NET = { pages: 0, requests: 0, external: 0, refused: [] };
/** The run's interception line, which tools/smoke.mjs reads (parseNetLine). */
export const netLine = (run) => `en-identity ${run === 'capture' ? 'capture' : `run (${run})`}: request interception on ${NET.pages} page${NET.pages === 1 ? '' : 's'}: ` +
  `${NET.requests} request${NET.requests === 1 ? '' : 's'}, ${NET.external} to the CDNs and Google Fonts, ${NET.refused.length} refused`;
/** A session's log as the fixture stores it: its console and page errors and its CSP violations (each the first LOG_KEEP,
 * with their counts), its http(s) requests (no query) and its refused requests. */
export function logEntry(log) {
  const csp = log.csp || [];
  return { errors: log.errors.slice(0, LOG_KEEP), errorCount: log.errors.length, csp: csp.slice(0, LOG_KEEP), cspCount: csp.length,
    requests: [...new Set(log.requests.map((u) => u.replace(/\?.*$/, '')))].sort(), refused: log.refused.slice(0, 20) };
}
/** A run's session log against the baseline's log of the same session (null when it has none): one line per difference.
 * Every CSP violation is one; a console or page error is one unless the baseline holds it (counted, so a second copy of a
 * baseline error is one too). Fewer errors than the baseline is not a difference. */
export function logDiffs(want, got) {
  const out = [];
  const csp = got.csp || [], cspN = Math.max(got.cspCount || 0, csp.length);
  for (const v of csp) out.push(`CSP violation: ${v}`);
  for (let k = csp.length; k < cspN; k++) out.push(`CSP violation (one of ${cspN - csp.length} past the stored list)`);
  const left = new Map();
  for (const e of (want && want.errors) || []) left.set(e, (left.get(e) || 0) + 1);
  const errs = got.errors || [], errN = Math.max(got.errorCount || 0, errs.length);
  for (const e of errs) {
    const c = left.get(e) || 0;
    if (c) left.set(e, c - 1); else out.push(`console or page error not in the baseline: ${e}`);
  }
  for (let k = errs.length; k < errN; k++) out.push(`console or page error (one of ${errN - errs.length} past the stored list)`);
  return out;
}
/** The run's error line, which tools/smoke.mjs reads (parseLogLine). */
export const logLine = (run, t) => `en-identity run (${run}): ${t.csp} CSP violation${t.csp === 1 ? '' : 's'} and ${t.errors} console or page error${t.errors === 1 ? '' : 's'} not in the baseline`;
/** logLine's numbers from a run's output, or null when it has no such line. */
export function parseLogLine(text) {
  const m = /^en-identity run \(([abc])\): (\d+) CSP violations? and (\d+) console or page errors? not in the baseline$/m.exec(String(text));
  return m ? { run: m[1], csp: Number(m[2]), errors: Number(m[3]) } : null;
}
/** netLine's numbers from a run's output, or null when it has no such line. */
export function parseNetLine(text) {
  const m = /^en-identity run \(([abc])\): request interception on (\d+) pages?: (\d+) requests?, (\d+) to the CDNs and Google Fonts, (\d+) refused$/m.exec(String(text));
  return m ? { run: m[1], pages: Number(m[2]), requests: Number(m[3]), external: Number(m[4]), refused: Number(m[5]) } : null;
}

// ---- sessions ----------------------------------------------------------------------------------------------------
export async function openSession(browser, { pageFile, framed, width, halt }) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  const log = { errors: [], requests: [], refused: [], csp: [] };
  // U12-2: interception is on before anything loads; the verdict follows the page under test (the wrapper of run (a) is
  // a local file, and the fragment inside it is the page under test)
  const underTest = pathToFileURL(pageFile).href;
  NET.pages++;
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (/^https?:/.test(u)) log.requests.push(u);
    NET.requests++;
    const v = netVerdict(u, { doc: underTest });
    if (v === 'local' || v === 'allowed') {
      if (v === 'allowed') NET.external++;
      r.continue().catch(() => {});
      return;
    }
    const what = `${path.basename(pageFile)} ${framed ? 'framed' : 'top level'} ${width}: ${u.slice(0, 120)}`;
    log.refused.push(what);
    NET.refused.push(what);
    r.abort().catch(() => {});
  });
  page.on('console', (m) => { if (m.type() === 'error') log.errors.push(`console.error: ${m.text().slice(0, 200)}`); });
  page.on('pageerror', (e) => log.errors.push(`pageerror: ${String(e.message).slice(0, 200)}`));
  // review round 2: CSP violations, which request interception never sees, from every document of the session
  await page.exposeFunction(CSP_BINDING, (v) => { log.csp.push(String(v).slice(0, 200)); });
  await page.evaluateOnNewDocument(cspReporter, CSP_BINDING);
  await page.evaluateOnNewDocument(seedRandom);
  await page.evaluateOnNewDocument(() => { window.ZedSlowOverride = false; });
  await page.evaluateOnNewDocument(pauseAtBoot);
  if (halt) await page.evaluateOnNewDocument(haltInit);
  await page.setViewport(VIEWS[width]);
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }, { name: 'prefers-reduced-motion', value: 'no-preference' }]);
  let dir = null, url = pathToFileURL(pageFile).href;
  if (framed) {
    dir = await mkdtemp(path.join(os.tmpdir(), 'en-identity-'));
    const wrap = path.join(dir, 'framed.html');
    await writeFile(wrap, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>framed</title>` +
      `<style>html,body{margin:0;height:100%;overflow:hidden}iframe{position:fixed;inset:0;width:100%;height:100%;border:0}</style></head>` +
      `<body><iframe id="f" sandbox="allow-scripts" src="${url}"></iframe></body></html>`);
    url = pathToFileURL(wrap).href;
  }
  await page.goto(url, { waitUntil: 'load', timeout: 90000 });
  let target = page;
  if (framed) {
    for (let k = 0; k < 100 && target === page; k++) { const f = page.frames().find((x) => x !== page.mainFrame()); if (f) target = f; else await sleep(100); }
    if (target === page) throw new Error('the framed page did not load');
  }
  await target.waitForFunction(() => window.ZedDebug && window.ZedDebug.sim, { timeout: 60000 });
  const s = {
    page, target, log, framed, width, ctx, dir,
    ev: (fn, ...a) => target.evaluate(fn, ...a),
    // (package 14, ER-1; plan 5.4, G3's allow-list stop: a page reloaded over a saved exercise is ready when its cover shows,
    // with no run built until Resume or Discard; ex/resume is its session's last state, so nothing presses Resume)
    ready: () => target.waitForFunction(() => window.ZedDebug && (window.ZedDebug.sim || !document.getElementById('ex-resume').hidden), { timeout: 60000 }),
    click: (sel) => target.evaluate((q) => { const el = document.querySelector(q); if (!el) throw new Error('no element ' + q); el.click(); }, sel),
    wait: async (fn, arg, timeout = 8000) => { try { await target.waitForFunction(fn, { timeout, polling: 50 }, arg); return true; } catch (e) { return false; } },
    // a key on the focused element (or `sel`), dispatched in the page's own document, so it reaches a framed page too
    press: (key, sel) => target.evaluate((k, q) => { const el = (q && document.querySelector(q)) || document.activeElement || document.body;
      el.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: k, bubbles: true, cancelable: true })); }, key, sel || null),
    set: (sel, v) => target.evaluate((q, x) => { const el = document.querySelector(q); el.focus(); el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); }, sel, v),
    key: (sel, k) => target.evaluate((q, kk) => { const el = document.querySelector(q); el.dispatchEvent(new KeyboardEvent('keydown', { key: kk, bubbles: true, cancelable: true })); }, sel, k),
    async reload() {
      await page.reload({ waitUntil: 'load', timeout: 90000 });
      if (framed) { target = page.frames().find((x) => x !== page.mainFrame()); s.target = target; }
      await s.ready();
    },
    async close() { await ctx.close(); if (dir) await rm(dir, { recursive: true, force: true }); },
  };
  return s;
}

// One state's capture, in both themes, each read twice 400 ms apart. Returns {light, dark, volatile, hide}.
export async function captureState(s, opt) {
  const hide = await s.target.evaluate(HIDE);
  const read = () => s.target.evaluate(SNAP + '(' + JSON.stringify(opt || {}) + ')');
  const a = await read();
  await sleep(400);
  const b = await read();
  await s.page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);
  await sleep(250);
  await s.target.evaluate(HIDE);
  const d = await read();
  await s.page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'light' }]);
  await sleep(150);
  // volatile: a key that changed between the three reads, or a timing-driven surface (VOLATILE)
  const vol = new Set();
  const ma = new Map(a), mb = new Map(b), md = new Map(d);
  for (const k of new Set([...ma.keys(), ...mb.keys(), ...md.keys()])) {
    if (VOLATILE.some((re) => re.test(k)) || ma.get(k) !== mb.get(k) || mb.get(k) !== md.get(k)) vol.add(k);
  }
  return { light: b, dark: d, volatile: [...vol], hide };
}

// The states, in order, for one session. visit(key) is called once a state is set up (capture, or a probe).
export async function runStates(s, sess, visit, only, mode = {}) {
  const want = (key) => !only || key.startsWith(only);
  const at = async (key, setup, after) => {
    if (!want(key)) return;
    try {
      if (setup) await setup();
      await sleep(350);
      await visit(key);
    } catch (e) {
      await visit(key, String(e && e.message ? e.message : e).split('\n')[0]);
    }
    if (after) { try { await after(); } catch (e) { /* the next state sets itself up */ } }
  };
  const esc = async () => { await s.press('Escape'); await sleep(150); };
  const pause = () => s.ev(() => window.ZedDebug.pause());
  const P = sess.mode === 'pathogen';
  const pre = P ? `${sess.id}/` : 'zombie/';
  if (mode.exOnly) { await pause(); await exerciseStates(s, sess, at, pre, mode); return; }

  if (sess.halt) {
    // the exercise halt cover: a Country cell; the observer fails on the turn's fourth day
    await pause();
    await at('halt/cover', async () => {
      await exStart(s, false);
      await s.click('#ex-begin');
      await s.wait(() => window.ZedDebug.exercise.state.phase === 'decide');
      await s.ev(() => { window.__failAfter = window.ZedDebug.sim.day + 3; const X = window.ZedDebug.exercise; X.stage({ role: 'health', kind: 'none', reason: 'Watching the figures' }); X.commit(); });
      await s.click('#ex-play');
      // (package 14, D14; plan 5.4, G3's allow-list stop: with the week-1 inject due, the first press arms Play; a second plays)
      if (await s.ev(() => window.ZedDebug.exercise.state.phase === 'ready' && document.getElementById('ex-play').classList.contains('ex-armed'))) await s.click('#ex-play');
      if (!await s.wait(() => window.ZedDebug.exercise.state.halted, null, 30000)) throw new Error('no halt');
      await sleep(600);
    });
    return;
  }

  if (P) {
    if (!RUN_OK.has(sess.preset)) throw new Error('a held-out preset is never run');
    const code = await s.ev((id, pz, seed) => {
      const G = window.ZSim.PATHOGEN, pr = G.PRESETS[id].params;
      return G.encode({ patientZero: pz, seed, params: Object.assign({}, pr, { surveillance: 1, military: 1, travelPolicy: 1, cordons: 0, orders: G.ordersFor(pr).level, startMonth: 3 }) });
    }, sess.preset, sess.pz, sess.seed);
    // through the setup's scenario code and Start (a framed page cannot navigate its own hash), paused at once on day 0
    await s.click('#btn-setup');
    await s.wait(() => !document.getElementById('setup').hidden);
    await s.set('#code-input', code);
    await s.click('#code-load');
    await s.ev(() => { document.getElementById('btn-start').click(); window.ZedDebug.pause(); });
    if (!await s.wait(() => window.ZedDebug.mode === 'pathogen' && window.ZedDebug.sim.day === 0 && !document.body.classList.contains('is-demo') && document.getElementById('setup').hidden, null, 20000)) throw new Error('the pathogen code did not load');
    await pause();
    await at(pre + 'main@0');
    // fog on before any government has reported (the map's empty-fog note)
    if (await s.ev(() => { const b = document.getElementById('btn-fog'); return !!b && !b.hidden; })) await at(pre + 'fog/early', () => s.click('#btn-fog'), () => s.click('#btn-fog'));
  } else {
    await pause();
    await at(pre + 'demo@start');
  }
  const day1 = P ? 60 : 90, day2 = P ? 120 : 160;
  await at(pre + `main@${day1}`, () => s.ev((d) => window.ZedDebug.runTo(d), day1));
  // the timeline: a past day viewed (scrubbing), then the story tip on an event day through the scrubber's keys
  await at(pre + 'scrub', () => s.ev((d) => window.ZedDebug.view(d), day1 - 30), () => s.ev(() => { const b = document.getElementById('btn-live'); if (b && !b.hidden) b.click(); }));
  await at(pre + 'storytip', async () => {
    const iday = await s.ev(() => { const e = window.ZedDebug.sim.events.find((x) => x.type === 'intervention' || x.type === 'outbreak'); return e ? e.day : -1; });
    if (iday < 0) throw new Error('no event day');
    await s.ev(() => document.getElementById('scrubber').focus());
    await s.press('Home', '#scrubber');
    for (let k = 0; k < iday; k++) await s.press('ArrowRight', '#scrubber');
    await sleep(200);
  }, async () => { await s.target.evaluate(() => document.activeElement && document.activeElement.blur()); await s.ev(() => { const b = document.getElementById('btn-live'); if (b && !b.hidden) b.click(); }); });
  await at(pre + `main@${day2}`, () => s.ev((d) => window.ZedDebug.runTo(d), day2));

  // country panels: patient zero, a fallen (or overrun) one, a regional one, a calm one
  const picks = await s.ev(() => {
    const D = window.ZedDebug, w = D.world, st = D.sim.state, ev = D.sim.events.find((x) => x.type === 'outbreak');
    const pz = ev ? ev.key : null;
    let fallen = null, regional = null, calm = null, best = -1;
    const fd = st.fallDay || st.fallenDay || st.overrunDay || null;
    for (let i = 0; i < w.n; i++) {
      if (!w.inhabited[i] || w.countries[i].key === pz) continue;
      if (fd && fd[i] >= 0 && fd[i] <= D.sim.day && (!fallen || +w.countries[i].pop > best)) { fallen = w.countries[i].key; best = +w.countries[i].pop; }
      if (!regional && w.split && w.split[i] === 1 && w.countries[i].key === '840') regional = '840';
      if (!calm && st.firstDay[i] < 0) calm = w.countries[i].key;
    }
    if (!regional && w.split) for (let i = 0; i < w.n; i++) if (w.inhabited[i] && w.split[i] === 1) { regional = w.countries[i].key; break; }
    if (!fallen) { let k = -1; for (let i = 0; i < w.n; i++) if (w.inhabited[i] && w.countries[i].key !== pz && st.firstDay[i] >= 0 && (k < 0 || st.firstDay[i] < st.firstDay[k])) k = i; fallen = k >= 0 ? w.countries[k].key : null; }
    return { pz, fallen, regional, calm, keys: Object.keys(st).join(',') };
  });
  const closePanel = () => s.ev(() => { const b = document.getElementById('cp-close'); if (b && !document.getElementById('country').hidden) b.click(); });
  for (const [name, key] of [['origin', picks.pz], ['fallen', picks.fallen], ['regional', picks.regional], ['calm', picks.calm]]) {
    if (!key) continue;
    await at(pre + `country/${name}`, () => s.ev((k) => window.ZedDebug.select(k), key), closePanel);
  }
  // the Table: opened, then each sort
  await at(pre + 'table', () => s.click('#btn-table'));
  const sorts = await s.ev(() => document.querySelectorAll('#country-table thead th button').length);
  for (let k = 0; k < sorts; k++) {
    await at(pre + `table/sort${k + 1}`, () => s.ev((i) => document.querySelectorAll('#country-table thead th button')[i].click(), k));
  }
  await at(pre + 'table/row', () => s.ev(() => { const b = document.querySelector('#country-table tbody tr button'); if (b) b.click(); }), closePanel);
  await s.click('#btn-table');
  // the country search: a match (Enter opens the country) and no match
  await at(pre + 'search/match', async () => { await s.set('#country-search', 'Brazil'); await s.key('#country-search', 'Enter'); }, closePanel);
  await at(pre + 'search/nomatch', async () => { await s.set('#country-search', 'Xyzzyq'); await s.key('#country-search', 'Enter'); },
    () => s.set('#country-search', ''));
  // fog on: the main view, a panel, the Table
  const fogAvail = await s.ev(() => { const b = document.getElementById('btn-fog'); return !!b && !b.hidden; });
  if (fogAvail) {
    await at(pre + 'fog/main', () => s.click('#btn-fog'));
    if (picks.pz) await at(pre + 'fog/country', () => s.ev((k) => window.ZedDebug.select(k), picks.pz), closePanel);
    if (picks.fallen) await at(pre + 'fog/country-other', () => s.ev((k) => window.ZedDebug.select(k), picks.fallen), closePanel);
    await at(pre + 'fog/table', () => s.click('#btn-table'), () => s.click('#btn-table'));
    await s.click('#btn-fog');
  }
  // help, the guide (per section, from one capture)
  await at(pre + 'help', () => s.click('#btn-help'), esc);
  await at(pre + 'guide', async () => { await s.click('#btn-guide'); await s.wait(() => !document.getElementById('guide').hidden); }, esc);
  // the setup drawer: open; Advanced open; the pathogen tab (pathogen sessions: their own preset selected); the seed and
  // scenario-code fields, valid and invalid
  const openSetup = async () => { if (await s.ev(() => document.getElementById('setup').hidden)) { await s.click('#btn-setup'); await s.wait(() => !document.getElementById('setup').hidden); } };
  await at(pre + 'setup', openSetup);
  await at(pre + 'setup/advanced', async () => { await openSetup(); await s.ev(() => { document.querySelectorAll('#setup details').forEach((d) => { d.open = true; }); }); },
    () => s.ev(() => { document.querySelectorAll('#setup details').forEach((d) => { d.open = false; }); }));
  if (P) {
    await at(pre + 'setup/preset', async () => {
      await openSetup();
      await s.ev((id) => { const r = document.querySelector(`#pg-preset-options input[value="${id}"]`); if (!r) throw new Error('no preset radio'); r.click(); }, sess.preset);
    });
  } else {
    const hasPg = await s.ev(() => !!document.querySelector('#outbreak-group input[value="pathogen"]') && !document.getElementById('outbreak-group').hidden);
    if (hasPg) {
      await at(pre + 'setup/pathogen-tab', async () => { await openSetup(); await s.ev(() => document.querySelector('#outbreak-group input[value="pathogen"]').click()); },
        () => s.ev(() => document.querySelector('#outbreak-group input[value="zombie"]').click()));
    }
  }
  await at(pre + 'seed/valid', async () => { await openSetup(); await s.set('#seed-input', 'k3x9'); });
  await at(pre + 'seed/invalid', async () => { await openSetup(); await s.set('#seed-input', 'no way!'); });
  await at(pre + 'seed/invalid-blur', async () => { await s.ev(() => document.getElementById('seed-input').blur()); });
  await at(pre + 'code/invalid', async () => { await openSetup(); await s.set('#code-input', 'not-a-code'); await s.click('#code-load'); });
  await at(pre + 'code/valid', async () => {
    await openSetup();
    const code = await s.ev(() => document.getElementById('code-input').value);
    await s.set('#code-input', 'x');
    await s.set('#code-input', code);
    await s.click('#code-load');
  });
  await s.ev(() => { if (!document.getElementById('setup').hidden) document.getElementById('setup-close').click(); });
  await sleep(200);
  // back to the run of this session (the valid code reloaded it at day 0), then its end card, truth and fog
  await pause();
  await at(pre + 'endcard', async () => { await s.ev(() => window.ZedDebug.runToEnd()); await sleep(600); });
  if (fogAvail) await at(pre + 'fog/endcard', () => s.click('#btn-fog'), () => s.click('#btn-fog'));
  // exercise mode
  if (sess.id === 'zombie' || sess.id === 'covid') await exerciseStates(s, sess, at, pre, mode);
}

async function exStart(s, pathogen) {
  const r = await s.ev((pg) => {
    if (pg) {
      const G = window.ZSim.PATHOGEN, params = {};
      const base = Object.assign({}, G.DEFAULT_PARAMS, G.PRESETS.covid.params, { orders: G.ordersFor(G.PRESETS.covid.params).level });
      for (const m of G.PARAM_META) params[m.key] = base[m.key];
      return window.ZedDebug.exercise.start({ title: 'Identity exercise', scenario: { pz: '156', seed: 2, params }, cell: { kind: 'international' }, start: { rule: 'chosen', day: 50 }, weeks: 2, injects: [] });
    }
    const Z = window.ZSim, P = Object.assign({}, Z.DEFAULT_PARAMS, Z.PRESETS.lurker.params), params = {};
    for (const m of Z.PARAM_META) params[m.key] = P[m.key];
    return window.ZedDebug.exercise.start({ title: 'Identity exercise', scenario: { pz: '356', seed: 3, params }, cell: { kind: 'country', home: '784' },
      start: { rule: 'chosen', day: 98 }, weeks: 2, injects: [{ week: 1, kind: 'leak', key: '586' }] });
  }, !!pathogen);
  if (!r || !r.ok) throw new Error('the exercise did not start: ' + JSON.stringify(r));
}

async function exerciseStates(s, sess, at, pre, mode = {}) {
  const P = sess.mode === 'pathogen';
  const st = () => s.ev(() => window.ZedDebug.exercise.state);
  if (!(await st()).avail) return;
  // U10-13's pseudo locale (mode.pseudo): the same states, every exercise text bracketed
  if (mode.pseudo) await s.ev(() => window.ZedDebug.exercise.locale('pseudo'));
  const closeSheet = () => s.ev(() => { const b = document.getElementById('ex-sheet-close'); if (b && !document.getElementById('ex-sheet').hidden) b.click(); });
  // the planner (from the setup's exercise block)
  await at(pre + 'ex/planner', async () => {
    await s.click('#btn-setup');
    await s.wait(() => !document.getElementById('setup').hidden);
    await s.click('#ex-plan');
    if (!await s.wait(() => window.ZedDebug.exercise.state.sheet === 'plan')) throw new Error('no planner');
  }, async () => { await closeSheet(); await sleep(150);
    await s.ev(() => { if (!document.getElementById('setup').hidden) document.getElementById('setup-close').click(); }); });
  await s.ev(() => window.ZedDebug.pause());
  await at(pre + 'ex/briefing', () => exStart(s, P));
  await at(pre + 'ex/desk', async () => {
    await s.click('#ex-begin');
    if (!await s.wait(() => window.ZedDebug.exercise.state.phase === 'decide')) throw new Error('week 1 did not begin');
  });
  for (const role of ['health', 'border', 'foreign', 'log', 'emergencies', 'ministry']) {
    const has = await s.ev((r) => !!document.getElementById('ex-tab-' + r), role);
    if (has) await at(pre + `ex/desk/${role}`, () => s.click('#ex-tab-' + role));
  }
  const sheet = async (m) => { await s.ev((x) => window.ZedDebug.exercise.sheet(x), m); await sleep(150); };
  await at(pre + 'ex/brief', () => sheet('brief'), closeSheet);
  for (const [name, id, twice] of [['inject', '#ex-new-inject', false], ['runsheet', '#ex-runsheet', true], ['truth', '#ex-truth', true]]) {
    const has = await s.ev((q) => !!document.querySelector(q), id);
    if (has) await at(pre + `ex/${name}`, async () => { await s.click(id); if (twice) await s.click(id); }, closeSheet);
  }
  // week 1 as U10-13 plays it: every inject issued, an order staged and committed; week 2: no change
  await s.ev(() => window.ZedDebug.pause());
  const issueAll = await s.ev(() => !!document.getElementById('ex-issue-all'));
  if (issueAll) await at(pre + 'ex/issued', () => s.click('#ex-issue-all'));
  await at(pre + 'ex/staged', () => s.ev((pg) => {
    const X = window.ZedDebug.exercise, kind = X.recordObj.plan.cell.kind;
    const r = !pg && kind === 'country' ? X.stage({ role: 'border', kind: 'air', value: 'closed', reason: 'r' })
      : X.stage({ role: kind === 'country' ? 'health' : 'emergencies', kind: 'none', reason: 'Watching the figures' });
    if (!r || !r.ok) throw new Error('nothing staged: ' + JSON.stringify(r));
  }, P));
  await s.ev(() => window.ZedDebug.exercise.commit());
  await s.wait(() => window.ZedDebug.exercise.state.phase === 'ready');
  await at(pre + 'ex/ready');
  await s.ev(() => window.ZedDebug.exercise.play(1));
  await s.wait(() => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000);
  await at(pre + 'ex/week2');
  if ((await st()).phase === 'decide') {
    await s.ev(() => { const X = window.ZedDebug.exercise, kind = X.recordObj.plan.cell.kind; X.stage({ role: kind === 'country' ? 'health' : 'emergencies', kind: 'none', reason: 'Watching the figures' }); X.commit(); });
    await s.wait(() => window.ZedDebug.exercise.state.phase === 'ready');
    await s.ev(() => window.ZedDebug.exercise.play(1));
    await s.wait(() => /^(decide|reveal)$/.test(window.ZedDebug.exercise.state.phase), null, 60000);
  }
  await at(pre + 'ex/reveal', async () => { if ((await st()).phase !== 'reveal') throw new Error('no reveal: ' + (await st()).phase); await sleep(300); });
  await at(pre + 'ex/report', async () => {
    await s.click('#ex-rv-aar');
    if (!await s.wait(() => { const a = window.ZedDebug.exercise.aar(); return !!a && a.base && !a.busy && window.ZedDebug.exercise.state.sheet === 'report'; }, null, 60000)) throw new Error('no report');
  });
  await at(pre + 'ex/record', () => sheet('record'), closeSheet);
  // the resume banner (top level only: a framed page has no storage; the pseudo pass stops before it)
  if (!s.framed && !mode.pseudo) {
    await at(pre + 'ex/resume', async () => {
      await s.reload();
      await s.ev(() => window.ZedDebug.pause());
      if (!await s.wait(() => !document.getElementById('ex-resume').hidden, null, 8000)) throw new Error('no resume banner');
    });
  }
}

// U10-13's roots: in the pseudo locale, the element paths of every visible bracketed text node (paths only).
const BRACKETED = `(function () {
  const doc = document, out = [];
  const pathOf = (el) => {
    const parts = [];
    for (let e = el; e && e !== doc.documentElement; e = e.parentElement) {
      if (e.id && !/^p12-/.test(e.id)) { parts.unshift('#' + e.id); break; }
      const tag = e.tagName.toLowerCase();
      if (tag === 'body') { parts.unshift('body'); break; }
      let k = 1; for (let x = e.previousElementSibling; x; x = x.previousElementSibling) if (x.tagName === e.tagName) k++;
      parts.unshift(tag + ':' + k);
    }
    return parts.join('>');
  };
  for (const sel of ['#ex-desk', '#ex-fac', '#ex-sheet-title', '#ex-sheet-stamp', '#ex-sheet-body', '#ex-resume', '#ex-halt', '#setup-ex']) {
    const root = doc.querySelector(sel);
    if (!root) continue;
    const tw = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = tw.nextNode(); n; n = tw.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest('[hidden], option, script, style, #g-real, [data-p12-ho]') || !el.getClientRects().length) continue;
      if (/\u27e6/.test(n.textContent)) out.push(pathOf(el));
    }
  }
  return [...new Set(out)];
})()`;

// Every session of one framing on one page: {stateKey: {light, dark, volatile, hide} or {error}}, the template elements
// seen in some state, and the cross-check of the pseudo locale (plan §8): every element path holding a bracketed
// exercise text in U10-13's locale must hold captured text in the English run of the same session.
export async function captureAll(browser, pageFile, framed, only, onState, pick = {}) {
  const out = {};
  const tmpl = templateElements();
  const seenEls = new Set(), pseudoMissing = [], pseudoChecked = { n: 0 };
  for (const width of pick.widths || [1440, 390]) {
    for (const sess of SESSIONS.filter((x) => !pick.sessions || pick.sessions.includes(x.id))) {
      const textPaths = new Set();
      const s = await openSession(browser, { pageFile, framed, width, halt: sess.halt });
      try {
        const visit = async (key, error) => {
          const k = `${width}/${key}`;
          if (error) { out[k] = { error }; if (onState) onState(k, null, error); return; }
          const c = await captureState(s, { order: /\/table\/sort\d+$/.test(key) });
          out[k] = c;
          for (const [ek] of c.light) if (/\|(t|heldout)(~\d+)?$/.test(ek)) textPaths.add(ek.split('|')[0]);
          const vis = await s.target.evaluate((list) => list.filter((q) => { try { const el = document.querySelector(q); return !!el && !el.closest('[hidden]') && el.getClientRects().length > 0; } catch (e) { return false; } }), tmpl);
          for (const q of vis) seenEls.add(q);
          if (onState) onState(k, c, null);
        };
        await runStates(s, sess, visit, only);
        out[`${width}/${sess.id}/_log`] = logEntry(s.log);
      } finally {
        await s.close();
      }
      if (sess.id !== 'zombie' && sess.id !== 'covid') continue;
      if (only && !(sess.id + '/ex').startsWith(only.slice(0, (sess.id + '/ex').length)) && !only.startsWith(sess.id + '/ex')) continue;
      // the pseudo pass: the same exercise states in U10-13's locale, bracketed paths only
      const q = await openSession(browser, { pageFile, framed, width });
      try {
        const visit = async (key, error) => {
          if (error) { pseudoMissing.push(`${width}/${key}: the pseudo state failed: ${error}`); return; }
          await q.target.evaluate(HIDE);
          const got = await q.target.evaluate(BRACKETED);
          pseudoChecked.n += got.length;
          for (const p of got) if (!textPaths.has(p)) pseudoMissing.push(`${width}/${key}: ${p}`);
        };
        await runStates(q, sess, visit, only, { pseudo: true, exOnly: true });
        out[`${width}/${sess.id}/_plog`] = logEntry(q.log);
      } finally {
        await q.close();
      }
    }
  }
  return { states: out, seenEls: [...seenEls], tmpl, pseudoMissing, pseudoChecked: pseudoChecked.n };
}

// ---- the fixture's compact form: a string table and, per state, indices (the dark theme stored as `same` when equal)
function pack(runs) {
  const table = [], idx = new Map();
  const id = (s) => { let k = idx.get(s); if (k == null) { k = table.length; table.push(s); idx.set(s, k); } return k; };
  const enc = (entries) => entries.map(([k, v]) => id(k + '\u0001' + v));
  const out = {};
  for (const [run, states] of Object.entries(runs)) {
    out[run] = {};
    for (const [key, c] of Object.entries(states)) {
      if (isLog(key)) { out[run][key] = c; continue; }
      if (c.error) { out[run][key] = { error: c.error }; continue; }
      const vol = new Set(c.volatile);
      const light = c.light.map(([k, v]) => [k, vol.has(k) ? '\u0002volatile' : v]);
      const dark = c.dark.map(([k, v]) => [k, vol.has(k) ? '\u0002volatile' : v]);
      const same = JSON.stringify(light) === JSON.stringify(dark);
      out[run][key] = { e: enc(light), dark: same ? 'same' : enc(dark), hide: c.hide };
    }
  }
  return { strings: table, runs: out };
}
export function unpack(fx, run, key) {
  const st = fx.runs[run] && fx.runs[run][key];
  if (!st || st.error || isLog(key)) return st || null;
  const dec = (a) => a.map((i) => { const s = fx.strings[i], j = s.indexOf('\u0001'); return [s.slice(0, j), s.slice(j + 1)]; });
  const light = dec(st.e);
  return { light, dark: st.dark === 'same' ? light : dec(st.dark) };
}

// ---- compare --------------------------------------------------------------------------------------------------------
export function diffEntries(want, got) {
  const W = new Map(want), G = new Map(got), out = [];
  for (const [k, v] of W) {
    if (!G.has(k)) out.push({ k, old: v, new: null });
    else if (v !== '\u0002volatile' && G.get(k) !== '\u0002volatile' && G.get(k) !== v) out.push({ k, old: v, new: G.get(k) });   // volatile on either side: presence only
  }
  for (const [k, v] of G) if (!W.has(k)) out.push({ k, old: null, new: v });
  return out;
}
// Package 12, step 3: the run-specific additions and the template elements only the offline file shows (header above).
export const RUN_ADDS = Object.freeze([
  Object.freeze({ id: 'G-top', runs: ['b', 'c'], state: /\/ex\/report$/, key: /^#ex-aar-print\|/ }),
  Object.freeze({ id: 'K20', runs: ['c'], state: /\/help$/, key: /^#(?:help-offline|offline-title)[|>]/ }),
]);
export const RUN_NOT_SHOWN = Object.freeze([
  Object.freeze({ id: 'K20', runs: ['a', 'b'], key: /^#(?:help-offline|offline-title)\b/,
    reason: 'K20: the offline file\'s own help section, revealed only in the offline file (ZBOOT); never shown in the fragment' }),
]);
/** The run-specific addition a difference is, or null: only a new entry (never a changed or a lost one) in its run and state. */
export const runAdd = (run, state, d) => (d.old == null && d.new != null ? RUN_ADDS.find((a) => a.runs.includes(run) && a.state.test(state) && a.key.test(d.k)) || null : null);
/** The run's line of run-specific additions, which tools/smoke.mjs prints in U12-1's detail. */
export const addsLine = (run, counts) => `en-identity run (${run}): run-specific additions: ${RUN_ADDS.map((a) => `${a.id} ${a.runs.includes(run) ? counts[a.id] || 0 : 'n/a'}`).join(', ')}`;
// (package 12, G3 review: an entry may allow only new entries (`only: "added"`) or only changed texts (`only: "changed"`), so a
// fix that adds a column or rewords one name never also hides a lost or changed text elsewhere under the same keys; an entry
// with `remap` is no allow entry: it asks remapBaseline below to move the baseline's keys first)
const ONLY = { added: (d) => d.old == null && d.new != null, changed: (d) => d.old != null && d.new != null, removed: (d) => d.old != null && d.new == null };
export const allowed = (allow, run, state, d) => (allow || []).some((a) => !a.remap && (!a.runs || a.runs.includes(run)) && (!a.state || new RegExp(a.state).test(state)) &&
  (!a.key || new RegExp(a.key).test(d.k)) && (!a.only || (ONLY[a.only] ? ONLY[a.only](d) : false)));
// Package 12, G3 review (E5): the Table's country cell became a row header (th scope="row"), so every row cell's key moved
// (td:1 to th:1, td:k to td:k-1) and the caption took an id (#table-caption). With the fixture's `{ remap: "e5-table" }` entry,
// the baseline's keys are moved first and each old cell is compared by its text under its new key, so a changed or a lost
// cell is a difference; only the new cells (Measures, the columns phones now show) need an allow entry, as additions.
const E5_ROW = /^(#country-table>tbody:\d+>tr:\d+>)td:(\d+)(.*)$/;
export function remapBaseline(allow, entries) {
  if (!(allow || []).some((a) => a.remap === 'e5-table')) return entries;
  return entries.map(([k, v]) => {
    const m = k.match(E5_ROW);
    if (m) return [`${m[1]}${+m[2] === 1 ? 'th:1' : 'td:' + (+m[2] - 1)}${m[3]}`, v];
    if (k.startsWith('#country-table>caption:1|')) return ['#table-caption|' + k.slice('#country-table>caption:1|'.length), v];
    return [k, v];
  });
}

// ---- the screenshot guard (K4, plan section 4.6; review G2 round 1, finding 2) ------------------------------------------------
// Every screenshot taken in package 12 goes through k4Screenshot: tools/smoke.mjs's shot(), R-P's presentation shots, K3's
// font comparison and any scratch script (import it from this file). In every frame of the page it first hides `#g-real`
// (display: none), every held-out preset surface by test/fixtures/protected.json's selectors (visibility: hidden), and, by
// text, every element that shows one of the SARS-like or mpox-like presets' strings (blurb, caveat, sources: the exercise
// strain card too), the close-contact sentences (ZTerms PATHOGEN setup.orders.contact, travel.contact, lock.contact), a
// held-out name (the count-only scan, /sars|mpox|held/i) or the about-the-data note; then it checks every one of them with
// getComputedStyle (the element and each descendant), and takes the screenshot only when none is showing. A full-page
// screenshot is refused while the guide is open (plan section 4.6: never a whole-guide screenshot; clipped element screenshots of
// other sections are allowed). Afterwards the page is restored (k4Unhide), so a check that runs after a shot sees the page
// as before. Only counts leave the page; `#g-real`'s text is never walked.
/** The CSS selectors of the fixture's held-out preset surfaces (a surface given by text only, the exercise strain card and
 * the ZTerms sentences, is matched by text in the page). '#g-strains li (the … entries)' becomes '#g-strains li': every
 * entry of the guide's preset list is hidden, the conservative reading. */
export function k4Selectors(root = ROOT) {
  const fx = JSON.parse(readFileSync(path.join(root, 'test', 'fixtures', 'protected.json'), 'utf8'));
  const out = [];
  for (const s of (fx.heldOutPresets && fx.heldOutPresets.surfaces) || []) {
    const head = String(s.selector || '').replace(/\s+\(.*$/, '').trim();   // drop a trailing "(…)" note, keep ':has(…)'
    if (!/^[#.]/.test(head)) continue;
    for (const part of head.split(/,\s*/)) if (part && !out.includes(part)) out.push(part);
  }
  return out;
}
let k4Sel = null;
const K4_SEL = () => (k4Sel ||= Object.freeze(k4Selectors()));
// In the page: the held-out strings (from the page's own data; they never leave it) and the test a text node is held-out by.
const K4_STRINGS = `function () {
  const P = window.ZSim && window.ZSim.PATHOGEN && window.ZSim.PATHOGEN.PRESETS, strs = [], shared = new Set();
  const held = (id) => !!(P && P[id] && (P[id].heldOut || id === 'sars' || id === 'mpox'));
  if (P) for (const id of Object.keys(P)) if (!held(id)) for (const s of [P[id].blurb, P[id].caveat].concat(P[id].sources || [])) if (typeof s === 'string') shared.add(s.trim());
  if (P) for (const id of Object.keys(P)) if (held(id)) for (const s of [P[id].blurb, P[id].caveat].concat(P[id].sources || [])) if (typeof s === 'string' && s.trim().length >= 12 && !shared.has(s.trim())) strs.push(s.trim());
  try { const T = window.ZTerms && window.ZTerms.PATHOGEN; if (T) for (const k of ['setup.orders.contact', 'travel.contact', 'lock.contact']) if (typeof T[k] === 'string' && T[k].trim().length >= 12) strs.push(T[k].trim().slice(0, 40)); } catch (e) { /* none */ }
  const HO = /sars|mpox|held/i;
  const preset = (v) => v.length >= 12 && strs.some((s) => v.includes(s) || (v.trim().length >= 24 && s.includes(v.trim())));
  const f = (v) => HO.test(v) || preset(v);
  f.preset = preset;   // (a held-out preset's own string, without the held-out-name scan: k4Release below)
  return f;
}`;
const K4_HIDE = `(function (SEL) {
  const doc = document, isHeld = (${K4_STRINGS})();
  if (!doc.getElementById('p12-k4')) {
    const st = doc.createElement('style'); st.id = 'p12-k4';
    st.textContent = '#g-real{display:none!important}.about-note{visibility:hidden!important}[data-p12-k4]{visibility:hidden!important}' +
      SEL.map((s) => s + '{visibility:hidden!important}').join('');
    (doc.head || doc.documentElement).appendChild(st);
  }
  let n = 0;
  if (doc.body) {
    const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest('#g-real, script, style, template') || !isHeld(t.textContent)) continue;
      const target = el.closest('#g-strains li') || el;
      if (!target.hasAttribute('data-p12-k4')) { target.setAttribute('data-p12-k4', ''); n++; }
    }
  }
  return n;
})`;
const K4_VERIFY = `(function (SEL) {
  const doc = document, isHeld = (${K4_STRINGS})();
  const showing = (el) => { const cs = getComputedStyle(el); return cs.display !== 'none' && cs.visibility === 'visible' && el.getClientRects().length > 0; };
  let matched = 0, unhidden = 0, invalid = 0, textHits = 0;
  for (const s of SEL) {
    let els = [];
    try { els = doc.querySelectorAll(s); } catch (e) { invalid++; continue; }
    for (const el of els) { matched++; if (showing(el) || [...el.querySelectorAll('*')].some(showing)) unhidden++; }
  }
  const gr = doc.getElementById('g-real');
  const gReal = !gr ? 'absent' : getComputedStyle(gr).display === 'none' ? 'hidden' : 'shown';
  if (doc.body) {
    const tw = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    for (let t = tw.nextNode(); t; t = tw.nextNode()) {
      const el = t.parentElement;
      if (!el || el.closest('#g-real, script, style, template, title') || !t.textContent.trim() || !showing(el)) continue;
      if (isHeld(t.textContent)) textHits++;
    }
  }
  for (const el of doc.querySelectorAll('.about-note')) if (showing(el)) textHits++;
  return { matched, unhidden, invalid, gReal, textHits, marked: doc.querySelectorAll('[data-p12-k4]').length, styled: !!doc.getElementById('p12-k4') };
})`;
// Package 12, G3 review (builder A): the axe scans (U12-4) and U12-8's clipping probe leave out only #g-real and the held-out
// preset surfaces (plan section 4.5): after k4Guard, k4Release lifts the hiding of what the guard hid by text only because it names
// a held-out dataset or says "held" (the count-only scan) and of the about-the-data note, which hold no held-out data (plan
// section 4.6), unless a held-out preset's own string (blurb, caveat, sources, the close-contact sentences) shows in it; #g-real
// and the fixture's selectors stay hidden by the guard's style. Counts leave the page, never text. k4Unhide restores all.
const K4_RELEASE = `(function () {
  const doc = document, isHeld = (${K4_STRINGS})();
  const presetIn = (el) => { const tw = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT); for (let t = tw.nextNode(); t; t = tw.nextNode()) if (isHeld.preset(t.textContent)) return true; return false; };
  let released = 0, kept = 0;
  for (const el of doc.querySelectorAll('[data-p12-k4]')) { if (el.closest('#g-real') || presetIn(el)) { kept++; continue; } el.removeAttribute('data-p12-k4'); released++; }
  const notes = [...doc.querySelectorAll('.about-note')], noteHeld = notes.some(presetIn);
  if (notes.length && !noteHeld && !doc.getElementById('p12-k4-release')) {
    const st = doc.createElement('style'); st.id = 'p12-k4-release'; st.textContent = '.about-note{visibility:visible!important}';
    (doc.head || doc.documentElement).appendChild(st);
  }
  return { released, kept, about: !notes.length ? 'absent' : noteHeld ? 'kept' : 'released' };
})`;
const K4_UNHIDE = `(function () {
  const st = document.getElementById('p12-k4'); if (st) st.remove();
  const rl = document.getElementById('p12-k4-release'); if (rl) rl.remove();
  for (const el of document.querySelectorAll('[data-p12-k4]')) el.removeAttribute('data-p12-k4');
  return true;
})`;
const k4Frames = (page) => (typeof page.frames === 'function' ? page.frames() : [page]);
/** The check alone, in every frame (no hiding): totals of counts. ok when nothing held-out is showing. */
export async function k4Check(page) {
  const SEL = K4_SEL(), t = { frames: 0, selectors: SEL.length, matched: 0, unhidden: 0, invalid: 0, textHits: 0, gRealShown: 0, marked: 0, styled: 0, errors: 0 };
  for (const f of k4Frames(page)) {
    let r;
    try { r = await f.evaluate(`${K4_VERIFY}(${JSON.stringify(SEL)})`); } catch (e) { t.errors++; continue; }
    t.frames++;
    for (const k of ['matched', 'unhidden', 'invalid', 'textHits', 'marked']) t[k] += r[k];
    if (r.gReal === 'shown') t.gRealShown++;
    if (r.styled) t.styled++;
  }
  t.ok = t.frames > 0 && t.unhidden === 0 && t.textHits === 0 && t.gRealShown === 0 && t.invalid === 0 && t.errors === 0;
  return t;
}
/** Hides (in every frame), then checks. */
export async function k4Guard(page) {
  const SEL = K4_SEL();
  let marked = 0, errors = 0;
  for (const f of k4Frames(page)) { try { marked += await f.evaluate(`${K4_HIDE}(${JSON.stringify(SEL)})`); } catch (e) { errors++; } }
  const t = await k4Check(page);
  t.errors += errors;
  t.ok = t.ok && errors === 0;
  t.newlyMarked = marked;
  return t;
}
/** After k4Guard: lifts the hiding of the text-only marks that are no preset surface, and of the about-the-data note (axe
 * and U12-8's clipping probe; K4_RELEASE above). Returns counts: released, kept, and the note's state. */
export async function k4Release(page) {
  const t = { released: 0, kept: 0, about: 'absent' };
  for (const f of k4Frames(page)) {
    try { const r = await f.evaluate(K4_RELEASE + '()'); t.released += r.released; t.kept += r.kept; if (r.about !== 'absent') t.about = r.about; } catch (e) { /* a frame that went away */ }
  }
  return t;
}
/** Restores the page: the guard's style and marks removed, in every frame. */
export async function k4Unhide(page) {
  for (const f of k4Frames(page)) { try { await f.evaluate(K4_UNHIDE + '()'); } catch (e) { /* a frame that went away */ } }
}
export const k4Note = (t) => `${t.frames} frame${t.frames === 1 ? '' : 's'}, ${t.matched} surface element${t.matched === 1 ? '' : 's'} by ${t.selectors} selectors, ` +
  `${t.unhidden} showing, ${t.textHits} held-out text${t.textHits === 1 ? '' : 's'} showing, #g-real shown in ${t.gRealShown}, ${t.invalid} invalid selectors, ${t.errors} errors`;
/** The one way to take a screenshot in package 12. Throws (and takes none) if anything held-out is still showing after the
 * hiding, or for a full-page shot while the guide is open. The page is restored afterwards unless `keepHidden` is true. */
export async function k4Screenshot(page, opts = {}) {
  const { keepHidden = false, ...shot } = opts;
  try {
    const g = await k4Guard(page);
    if (!g.ok) throw new Error(`K4: not hidden (${k4Note(g)}); no screenshot taken`);
    if (shot.fullPage) {
      let open = false;
      for (const f of k4Frames(page)) { try { open = open || await f.evaluate(() => { const gd = document.getElementById('guide'); return !!gd && !gd.hidden && gd.getClientRects().length > 0; }); } catch (e) { open = true; } }
      if (open) throw new Error('K4 (plan section 4.6): no full-page screenshot while the guide is open; clip to a section instead');
    }
    return await page.screenshot(shot);
  } finally {
    if (!keepHidden) await k4Unhide(page);
  }
}

// ---- CLI -------------------------------------------------------------------------------------------------------------
const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const args = process.argv.slice(2), opt = { page: path.join(ROOT, 'dist', 'preview.html'), out: path.join(ROOT, FIXTURE), fixture: path.join(ROOT, FIXTURE) };
  for (let k = 0; k < args.length; k++) {
    const a = args[k];
    if (a === '--capture') opt.capture = true;
    else if (a === '--compare') opt.compare = args[++k];
    else if (a === '--page') opt.page = path.resolve(args[++k]);
    else if (a === '--out') opt.out = path.resolve(args[++k]);
    else if (a === '--fixture') opt.fixture = path.resolve(args[++k]);
    else if (a === '--only') opt.only = args[++k];
    else { console.error('usage: node tools/en-identity.mjs --capture [--page <html>] [--out <json>] [--only <state prefix>] | --compare <a|b|c> --page <html> [--fixture <json>] [--only <state prefix>]'); process.exit(2); }
  }
  if (!opt.capture && !/^[abc]$/.test(opt.compare || '')) { console.error('give --capture, or --compare a, b or c'); process.exit(2); }
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--no-default-browser-check', '--hide-scrollbars'] });
  let code = 0;
  try {
    if (opt.capture) {
      const t0 = Date.now(), runs = {}, seen = new Set(), pseudoMissing = [];
      let tmpl = [];
      for (const [run, framed] of [['framed', true], ['top', false]]) {
        const r = await captureAll(browser, opt.page, framed, opt.only, (k, c, err) => console.log(`${run} ${k}: ${err ? 'ERROR ' + err : c.light.length + ' entries' + (c.volatile.length ? ', ' + c.volatile.length + ' volatile' : '') + (c.hide.marked ? ', ' + c.hide.marked + ' held-out surfaces hashed' : '')}`));
        runs[run] = r.states;
        r.seenEls.forEach((q) => seen.add(q));
        tmpl = r.tmpl;
        for (const m of r.pseudoMissing) pseudoMissing.push(`${run} ${m}`);
      }
      const packed = pack(runs);
      const notSeen = tmpl.filter((q) => !seen.has(q));
      const page = readFileSync(opt.page);
      const fixture = {
        about: 'Package 12 G0 baseline of the English-identity DOM test (U12-1; plan section 1.4, §8): every visible text node, accessible name, title, placeholder, aria-valuetext and alt, CSS-generated text and visible form value, per state, captured by tools/en-identity.mjs on package 11\'s accepted head before any package 12 change. Keys: <width>/<session>/<state>. Held-out-adjacent text is a sha256 only ("#" + hex); #g-real is one sha256; volatile entries keep their key only.',
        page: { file: path.relative(ROOT, opt.page), sha256: createHash('sha256').update(page).digest('hex'), bytes: page.length },
        capturedAt: new Date().toISOString().slice(0, 10),
        runs: { a: 'framed: <iframe sandbox="allow-scripts"> around the page', b: 'top level' },
        allow: [],
        notShown: Object.fromEntries(notSeen.map((q) => [q, NOT_SHOWN[q] || 'no reason recorded'])),
        ...packed,
      };
      await writeFile(opt.out, JSON.stringify(fixture) + '\n');
      const errs = Object.entries(runs).flatMap(([r, st]) => Object.entries(st).filter(([, c]) => c && c.error).map(([k, c]) => `${r} ${k}: ${c.error}`));
      console.log(`wrote ${path.relative(process.cwd(), opt.out)} (${Buffer.byteLength(JSON.stringify(fixture))} bytes, ${packed.strings.length} strings) in ${Math.round((Date.now() - t0) / 1000)} s`);
      const unexplained = notSeen.filter((q) => !NOT_SHOWN[q]);
      console.log(`template elements not shown in any state: ${notSeen.length} (${unexplained.length} without a recorded reason${unexplained.length ? ': ' + unexplained.join(' ; ') : ''})`);
      console.log(`pseudo-locale cross-check: ${pseudoMissing.length} bracketed node${pseudoMissing.length === 1 ? '' : 's'} outside every captured state${pseudoMissing.length ? ': ' + pseudoMissing.slice(0, 30).join(' ; ') : ''}`);
      if (unexplained.length || pseudoMissing.length) code = 1;
      if (errs.length) { console.log(`states that failed: ${errs.length}`); for (const e of errs) console.log('  ' + e); code = 1; }
      for (const x of NET.refused) console.log(`request refused (U12-2): ${x}`);
      console.log(netLine('capture'));
      if (NET.refused.length) code = 1;
    } else {
      const fx = JSON.parse(await readFile(opt.fixture, 'utf8'));
      const base = opt.compare === 'a' ? 'framed' : 'top';
      const r = await captureAll(browser, opt.page, opt.compare === 'a', opt.only, null);
      const now = pack({ [base]: r.states });
      const fxNow = { strings: now.strings, runs: now.runs };
      let n = 0, allowedN = 0;
      const adds = {};
      const keys = new Set([...Object.keys(fx.runs[base] || {}), ...Object.keys(fxNow.runs[base])].filter((k) => !isLog(k) && (!opt.only || k.split('/').slice(1).join('/').startsWith(opt.only))));
      for (const key of [...keys].sort()) {
        const w = unpack(fx, base, key), g = unpack(fxNow, base, key);
        if (!w || !g || w.error || g.error) { console.log(`DIFF ${key}: state ${!w ? 'not in the fixture' : !g ? 'not captured' : w.error ? 'failed in the fixture' : 'failed: ' + g.error}`); n++; continue; }
        for (const th of ['light', 'dark']) {
          for (const d of diffEntries(remapBaseline(fx.allow, w[th]), g[th])) {
            const add = runAdd(opt.compare, key, d);
            if (add) { adds[add.id] = (adds[add.id] || 0) + 1; allowedN++; continue; }
            if (allowed(fx.allow, opt.compare, key, d)) { allowedN++; continue; }
            n++;
            console.log(`DIFF ${key} [${th}] ${d.k}: ${d.old == null ? '(absent)' : JSON.stringify(d.old.slice(0, 160))} -> ${d.new == null ? '(absent)' : JSON.stringify(d.new.slice(0, 160))}`);
          }
        }
      }
      // a run-specific addition that applies to this run must appear in it (the whole run only: --only may skip its states)
      if (!opt.only) for (const a of RUN_ADDS) if (a.runs.includes(opt.compare) && !adds[a.id]) { n++; console.log(`DIFF ${a.id}: expected in run (${opt.compare}) and never seen`); }
      const seenNow = new Set(r.seenEls), notSeenNow = r.tmpl.filter((q) => !seenNow.has(q) && !(fx.notShown && fx.notShown[q]) &&
        !RUN_NOT_SHOWN.some((x) => x.runs.includes(opt.compare) && x.key.test(q)));
      for (const q of notSeenNow) { n++; console.log(`DIFF template element not shown in any state and not listed in the fixture: ${q}`); }
      for (const m of r.pseudoMissing) { n++; console.log(`DIFF pseudo-locale cross-check: ${m}`); }
      // U12-2: a refused request is a difference (never allow-listed)
      for (const x of NET.refused) { n++; console.log(`DIFF request refused (U12-2): ${x}`); }
      // review round 2: every session's CSP violations, and its console and page errors that the baseline's log of the same
      // session does not hold (never allow-listed; every session that ran, whatever --only chose)
      const tally = { csp: 0, errors: 0 };
      for (const key of Object.keys(fxNow.runs[base]).filter(isLog).sort()) {
        for (const d of logDiffs((fx.runs[base] || {})[key] || null, fxNow.runs[base][key])) {
          n++;
          if (d.startsWith('CSP violation')) tally.csp++; else tally.errors++;
          console.log(`DIFF ${key}: ${d.slice(0, 240)}`);
        }
      }
      console.log(netLine(opt.compare));
      console.log(logLine(opt.compare, tally));
      console.log(addsLine(opt.compare, adds));
      console.log(`en-identity run (${opt.compare}): ${n} difference${n === 1 ? '' : 's'} outside the allow-list, ${allowedN} allowed`);
      code = n ? 1 : 0;
    }
  } finally {
    await browser.close();
  }
  process.exit(code);
}
